import type { BBox, FlightRecord, FlightTrack, OpenSkyAuthMode } from '../types';
import { OpenSkyError } from './errors';
import { parseFlightsResponse, parseStatesResponse, parseTrackResponse, type ParsedStates } from './parse';
import type { TokenManager } from './token';

/**
 * Typed client for the OpenSky Network REST API. Server-side only: it sends
 * the bearer token obtained from the OAuth2 client-credentials flow.
 *
 * Failure handling:
 * - 401 with a token: the token is dropped, refreshed once, and the request
 *   retried. A second 401 is reported as AUTH_FAILED.
 * - 429: the retry delay OpenSky sends is remembered per credit bucket and
 *   no further requests are sent for that bucket until it has passed.
 * - 404 on flights/tracks means "nothing found" and is returned as empty.
 * - Timeouts, network failures and 5xx answers map to distinct error codes.
 */

export const OPENSKY_API_BASE = 'https://opensky-network.org/api';

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_RETRY_AFTER_SECONDS = 60;

/** OpenSky keeps a separate credit balance for each of these. */
export type CreditBucket = 'states' | 'tracks' | 'flights';

export interface BucketState {
  /** Last X-Rate-Limit-Remaining value seen, if any. */
  creditsRemaining: number | null;
  /** Epoch ms until which the bucket is exhausted, or null. */
  blockedUntil: number | null;
}

export interface OpenSkyClientOptions {
  tokens: TokenManager;
  fetch?: typeof fetch;
  now?: () => number;
  timeoutMs?: number;
  baseUrl?: string;
}

export interface StatesResult extends ParsedStates {
  creditsRemaining: number | null;
}

export interface OpenSkyClient {
  readonly authMode: OpenSkyAuthMode;
  getStates(bbox: BBox | null): Promise<StatesResult>;
  getTrack(icao24: string): Promise<FlightTrack | null>;
  getFlightsByAircraft(icao24: string, begin: number, end: number): Promise<FlightRecord[]>;
  getArrivals(airport: string, begin: number, end: number): Promise<FlightRecord[]>;
  getDepartures(airport: string, begin: number, end: number): Promise<FlightRecord[]>;
  getBucketState(bucket: CreditBucket): BucketState;
}

type QueryValue = string | number | undefined;

function parseHeaderNumber(headers: Headers, name: string): number | null {
  const raw = headers.get(name);
  if (raw === null) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

export function createOpenSkyClient(options: OpenSkyClientOptions): OpenSkyClient {
  const { tokens } = options;
  const doFetch = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const baseUrl = options.baseUrl ?? OPENSKY_API_BASE;

  const buckets: Record<CreditBucket, BucketState> = {
    states: { creditsRemaining: null, blockedUntil: null },
    tracks: { creditsRemaining: null, blockedUntil: null },
    flights: { creditsRemaining: null, blockedUntil: null },
  };

  function buildUrl(path: string, query: Record<string, QueryValue>): string {
    const url = new URL(`${baseUrl}${path}`);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  async function send(url: string, token: string | null): Promise<Response> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token !== null) headers.Authorization = `Bearer ${token}`;
    try {
      return await doFetch(url, {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (cause) {
      const timedOut =
        cause instanceof Error && (cause.name === 'TimeoutError' || cause.name === 'AbortError');
      throw new OpenSkyError(
        timedOut ? 'UPSTREAM_TIMEOUT' : 'NETWORK_ERROR',
        timedOut
          ? 'OpenSky did not answer in time.'
          : 'Could not reach the OpenSky Network API.',
        { cause },
      );
    }
  }

  /** Performs a GET and returns the parsed JSON body, or null on 404. */
  async function request(
    bucket: CreditBucket,
    path: string,
    query: Record<string, QueryValue>,
  ): Promise<unknown> {
    const state = buckets[bucket];
    if (state.blockedUntil !== null) {
      const remainingMs = state.blockedUntil - now();
      if (remainingMs > 0) {
        throw new OpenSkyError(
          'RATE_LIMITED',
          'OpenSky API credits are used up for now. Live data resumes when the allowance refills.',
          { status: 429, retryAfterSeconds: Math.ceil(remainingMs / 1000) },
        );
      }
      state.blockedUntil = null;
    }

    const url = buildUrl(path, query);
    let token = await tokens.getToken();
    let response = await send(url, token);

    if (response.status === 401 && token !== null) {
      // The token most likely expired early: refresh once and retry.
      tokens.invalidate();
      token = await tokens.getToken({ forceRefresh: true });
      response = await send(url, token);
    }

    const remaining = parseHeaderNumber(response.headers, 'X-Rate-Limit-Remaining');
    if (remaining !== null) state.creditsRemaining = remaining;

    if (response.status === 429) {
      const retryAfter =
        parseHeaderNumber(response.headers, 'X-Rate-Limit-Retry-After-Seconds') ??
        DEFAULT_RETRY_AFTER_SECONDS;
      const seconds = Math.max(1, Math.ceil(retryAfter));
      state.blockedUntil = now() + seconds * 1000;
      state.creditsRemaining = 0;
      throw new OpenSkyError(
        'RATE_LIMITED',
        'OpenSky API credits are used up for now. Live data resumes when the allowance refills.',
        { status: 429, retryAfterSeconds: seconds },
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new OpenSkyError(
        'AUTH_FAILED',
        token === null
          ? 'OpenSky requires API client credentials for this data. Add OPENSKY_CLIENT_ID and OPENSKY_CLIENT_SECRET on the server.'
          : 'OpenSky did not accept the access token. Check the API client credentials.',
        { status: response.status },
      );
    }

    if (response.status === 404) return null;

    if (response.status === 400) {
      throw new OpenSkyError('BAD_REQUEST', 'OpenSky rejected the request parameters.', {
        status: 400,
      });
    }

    if (!response.ok) {
      throw new OpenSkyError(
        'UPSTREAM_ERROR',
        `OpenSky answered with HTTP ${response.status}.`,
        { status: response.status },
      );
    }

    try {
      return await response.json();
    } catch (cause) {
      throw new OpenSkyError('UPSTREAM_ERROR', 'OpenSky sent an answer that could not be read.', {
        status: response.status,
        cause,
      });
    }
  }

  function flightsQuery(begin: number, end: number): { begin: number; end: number } {
    return { begin: Math.floor(begin), end: Math.floor(end) };
  }

  return {
    get authMode(): OpenSkyAuthMode {
      return tokens.hasCredentials ? 'oauth' : 'anonymous';
    },

    async getStates(bbox) {
      const query: Record<string, QueryValue> = { extended: 1 };
      if (bbox !== null) {
        query.lamin = bbox.lamin;
        query.lomin = bbox.lomin;
        query.lamax = bbox.lamax;
        query.lomax = bbox.lomax;
      }
      const body = await request('states', '/states/all', query);
      if (body === null) {
        throw new OpenSkyError('UPSTREAM_ERROR', 'OpenSky answered with HTTP 404.', { status: 404 });
      }
      let parsed: ParsedStates;
      try {
        parsed = parseStatesResponse(body);
      } catch (cause) {
        throw new OpenSkyError('UPSTREAM_ERROR', 'OpenSky sent state data in an unexpected format.', {
          cause,
        });
      }
      return { ...parsed, creditsRemaining: buckets.states.creditsRemaining };
    },

    async getTrack(icao24) {
      // time=0 asks for the live track of the aircraft.
      const body = await request('tracks', '/tracks/all', { icao24, time: 0 });
      return body === null ? null : parseTrackResponse(body);
    },

    async getFlightsByAircraft(icao24, begin, end) {
      const body = await request('flights', '/flights/aircraft', {
        icao24,
        ...flightsQuery(begin, end),
      });
      return body === null ? [] : parseFlightsResponse(body);
    },

    async getArrivals(airport, begin, end) {
      const body = await request('flights', '/flights/arrival', {
        airport,
        ...flightsQuery(begin, end),
      });
      return body === null ? [] : parseFlightsResponse(body);
    },

    async getDepartures(airport, begin, end) {
      const body = await request('flights', '/flights/departure', {
        airport,
        ...flightsQuery(begin, end),
      });
      return body === null ? [] : parseFlightsResponse(body);
    },

    getBucketState(bucket) {
      return { ...buckets[bucket] };
    },
  };
}
