import { RequestBudget, TtlCache } from '../cache';
import { bboxContains } from '../geo';
import type {
  Aircraft,
  BBox,
  FlightRecord,
  FlightTrack,
  OpenSkyAuthMode,
  SnapshotPayload,
} from '../types';
import { encodeAircraft } from '../wire';
import type { OpenSkyClient } from './client';
import { bboxKey, normalizeQueryBBox, stateCreditCost } from './credits';
import { OpenSkyError, isOpenSkyError } from './errors';

/**
 * The traffic service sits between our API routes and the OpenSky client.
 * It decides what to ask upstream and how often, so that API credits are
 * spent carefully:
 *
 * - answers are cached and shared between all visitors;
 * - a viewport query is answered from a fresh global snapshot when one is
 *   already cached (no extra credits);
 * - a per-minute budget caps upstream calls no matter how many people (or
 *   scripts) call our own API;
 * - when OpenSky fails, the last good snapshot is served and flagged stale.
 */

export interface TrafficSnapshot {
  /** OpenSky's timestamp for the state vectors (unix seconds). */
  time: number;
  aircraft: Aircraft[];
  /** Box that was queried upstream, or null for a global query. */
  bbox: BBox | null;
  creditCost: number;
  creditsRemaining: number | null;
}

export interface TrafficResult {
  snapshot: TrafficSnapshot;
  /** Epoch ms when the snapshot was fetched from OpenSky. */
  storedAt: number;
  cached: boolean;
  stale: boolean;
  staleReason: string | null;
}

export interface FlightsWindow {
  flights: FlightRecord[];
  /** Unix seconds, inclusive start of the queried window. */
  begin: number;
  /** Unix seconds, end of the queried window. */
  end: number;
}

export type AirportDirection = 'arrival' | 'departure';

export interface TrafficServiceOptions {
  client: OpenSkyClient;
  now?: () => number;
  /** Lifetime of a cached state snapshot. */
  statesTtlMs: number;
  maxStateRequestsPerMinute: number;
  maxTrackRequestsPerMinute?: number;
  maxFlightRequestsPerMinute?: number;
}

export interface TrafficService {
  readonly authMode: OpenSkyAuthMode;
  readonly statesTtlMs: number;
  getSnapshot(requested: BBox | null, options?: { maxAgeMs?: number }): Promise<TrafficResult>;
  getTrack(icao24: string): Promise<FlightTrack | null>;
  getAircraftFlights(icao24: string): Promise<FlightsWindow>;
  getAirportFlights(airport: string, direction: AirportDirection): Promise<FlightsWindow>;
  getStatus(): { creditsRemaining: number | null; rateLimitedUntil: number | null };
}

const STATES_STALE_IF_ERROR_MS = 5 * 60_000;
const TRACK_TTL_MS = 30_000;
const TRACK_STALE_IF_ERROR_MS = 2 * 60_000;
const FLIGHTS_TTL_MS = 3 * 60 * 60_000;
const FLIGHTS_STALE_IF_ERROR_MS = 24 * 60 * 60_000;
const DAY_SECONDS = 86_400;

export function startOfUtcDay(unixSeconds: number): number {
  return Math.floor(unixSeconds / DAY_SECONDS) * DAY_SECONDS;
}

function describeFailure(error: unknown): string {
  if (isOpenSkyError(error)) return error.message;
  return 'OpenSky could not be reached.';
}

export function createTrafficService(options: TrafficServiceOptions): TrafficService {
  const { client, statesTtlMs } = options;
  const now = options.now ?? Date.now;

  const statesCache = new TtlCache<TrafficSnapshot>({ now, maxEntries: 120 });
  const trackCache = new TtlCache<FlightTrack | null>({ now, maxEntries: 300 });
  const flightsCache = new TtlCache<FlightsWindow>({ now, maxEntries: 300 });

  const statesBudget = new RequestBudget(options.maxStateRequestsPerMinute, { now });
  const trackBudget = new RequestBudget(options.maxTrackRequestsPerMinute ?? 20, { now });
  const flightsBudget = new RequestBudget(options.maxFlightRequestsPerMinute ?? 6, { now });

  function spend(budget: RequestBudget, what: string): void {
    if (budget.tryAcquire()) return;
    throw new OpenSkyError(
      'BUDGET_EXCEEDED',
      `ARCTIC GLASS is pacing its ${what} requests to protect the OpenSky credit allowance. Try again shortly.`,
      { retryAfterSeconds: budget.secondsUntilAvailable() },
    );
  }

  async function loadStates(bbox: BBox | null): Promise<TrafficSnapshot> {
    spend(statesBudget, 'traffic');
    const result = await client.getStates(bbox);
    return {
      time: result.time,
      aircraft: result.aircraft,
      bbox,
      creditCost: stateCreditCost(bbox),
      creditsRemaining: result.creditsRemaining,
    };
  }

  return {
    get authMode() {
      return client.authMode;
    },
    statesTtlMs,

    async getSnapshot(requested, { maxAgeMs } = {}) {
      const bbox = normalizeQueryBBox(requested);
      const ttlMs = Math.max(statesTtlMs, maxAgeMs ?? 0);

      // A fresh global snapshot already contains every viewport: reuse it.
      if (bbox !== null) {
        const global = statesCache.peek(bboxKey(null));
        if (global !== undefined && now() - global.storedAt < statesTtlMs) {
          const inside = global.value.aircraft.filter(
            (a) => a.latitude !== null && a.longitude !== null && bboxContains(bbox, a.latitude, a.longitude),
          );
          return {
            snapshot: { ...global.value, aircraft: inside, bbox, creditCost: 0 },
            storedAt: global.storedAt,
            cached: true,
            stale: false,
            staleReason: null,
          };
        }
      }

      const result = await statesCache.get(
        bboxKey(bbox),
        { ttlMs, staleIfErrorMs: STATES_STALE_IF_ERROR_MS },
        () => loadStates(bbox),
      );
      return {
        snapshot: result.value,
        storedAt: result.storedAt,
        cached: result.fromCache,
        stale: result.stale,
        staleReason: result.stale ? describeFailure(result.error) : null,
      };
    },

    async getTrack(icao24) {
      const result = await trackCache.get(
        icao24,
        { ttlMs: TRACK_TTL_MS, staleIfErrorMs: TRACK_STALE_IF_ERROR_MS },
        () => {
          spend(trackBudget, 'track');
          return client.getTrack(icao24);
        },
      );
      return result.value;
    },

    async getAircraftFlights(icao24) {
      // OpenSky publishes completed flights in a nightly batch and prices the
      // query by UTC calendar day, so ask for exactly yesterday plus today.
      const nowSeconds = Math.floor(now() / 1000);
      const begin = startOfUtcDay(nowSeconds) - DAY_SECONDS;
      const key = `aircraft:${icao24}:${begin}`;
      const result = await flightsCache.get(
        key,
        { ttlMs: FLIGHTS_TTL_MS, staleIfErrorMs: FLIGHTS_STALE_IF_ERROR_MS },
        async () => {
          spend(flightsBudget, 'flight history');
          const end = Math.floor(now() / 1000);
          const flights = await client.getFlightsByAircraft(icao24, begin, end);
          flights.sort((a, b) => b.firstSeen - a.firstSeen);
          return { flights, begin, end };
        },
      );
      return result.value;
    },

    async getAirportFlights(airport, direction) {
      // The most recent complete UTC day: yesterday.
      const nowSeconds = Math.floor(now() / 1000);
      const end = startOfUtcDay(nowSeconds);
      const begin = end - DAY_SECONDS;
      const key = `airport:${airport}:${direction}:${begin}`;
      const result = await flightsCache.get(
        key,
        { ttlMs: FLIGHTS_TTL_MS, staleIfErrorMs: FLIGHTS_STALE_IF_ERROR_MS },
        async () => {
          spend(flightsBudget, 'airport schedule');
          const flights =
            direction === 'arrival'
              ? await client.getArrivals(airport, begin, end)
              : await client.getDepartures(airport, begin, end);
          flights.sort((a, b) =>
            direction === 'arrival' ? b.lastSeen - a.lastSeen : b.firstSeen - a.firstSeen,
          );
          return { flights, begin, end };
        },
      );
      return result.value;
    },

    getStatus() {
      const states = client.getBucketState('states');
      return { creditsRemaining: states.creditsRemaining, rateLimitedUntil: states.blockedUntil };
    },
  };
}

/** Converts a service result into the compact JSON payload sent to browsers. */
export function toSnapshotPayload(
  result: TrafficResult,
  context: { nowMs: number; authMode: OpenSkyAuthMode; ttlSeconds: number },
): SnapshotPayload {
  const { snapshot } = result;
  return {
    time: snapshot.time,
    ageMs: Math.max(0, context.nowMs - result.storedAt),
    bbox: snapshot.bbox,
    rows: snapshot.aircraft.map(encodeAircraft),
    meta: {
      authMode: context.authMode,
      creditsRemaining: snapshot.creditsRemaining,
      creditCost: snapshot.creditCost,
      cached: result.cached,
      stale: result.stale,
      staleReason: result.staleReason,
      ttlSeconds: context.ttlSeconds,
    },
  };
}
