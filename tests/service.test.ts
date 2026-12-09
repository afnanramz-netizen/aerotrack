import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RequestBudget, TtlCache } from '../src/lib/cache';
import type { BucketState, OpenSkyClient } from '../src/lib/opensky/client';
import { OpenSkyError } from '../src/lib/opensky/errors';
import { createTrafficService, startOfUtcDay, toSnapshotPayload } from '../src/lib/opensky/service';
import type { BBox } from '../src/lib/types';
import { decodeAircraft } from '../src/lib/wire';
import { fakeClock, makeAircraft } from './helpers';

describe('TtlCache', () => {
  it('serves from cache inside the TTL and reloads after it', async () => {
    const clock = fakeClock();
    const cache = new TtlCache<number>({ now: clock.now });
    let loads = 0;
    const load = async () => ++loads;

    const a = await cache.get('k', { ttlMs: 1000 }, load);
    assert.deepEqual([a.value, a.fromCache, a.stale], [1, false, false]);
    const b = await cache.get('k', { ttlMs: 1000 }, load);
    assert.deepEqual([b.value, b.fromCache], [1, true]);
    clock.advance(1001);
    const c = await cache.get('k', { ttlMs: 1000 }, load);
    assert.deepEqual([c.value, c.fromCache], [2, false]);
  });

  it('shares one in-flight load between concurrent callers', async () => {
    const cache = new TtlCache<string>();
    let loads = 0;
    const load = async () => {
      loads += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return 'value';
    };
    const results = await Promise.all([
      cache.get('k', { ttlMs: 1000 }, load),
      cache.get('k', { ttlMs: 1000 }, load),
      cache.get('k', { ttlMs: 1000 }, load),
    ]);
    assert.equal(loads, 1);
    assert.deepEqual(
      results.map((r) => r.value),
      ['value', 'value', 'value'],
    );
  });

  it('serves the last good value as stale when the loader fails', async () => {
    const clock = fakeClock();
    const cache = new TtlCache<number>({ now: clock.now });
    await cache.get('k', { ttlMs: 1000 }, async () => 7);
    clock.advance(2000);
    const failure = new Error('upstream down');
    const result = await cache.get('k', { ttlMs: 1000, staleIfErrorMs: 60_000 }, async () => {
      throw failure;
    });
    assert.deepEqual([result.value, result.stale, result.error], [7, true, failure]);
  });

  it('rethrows when there is nothing usable to fall back on', async () => {
    const clock = fakeClock();
    const cache = new TtlCache<number>({ now: clock.now });
    await assert.rejects(cache.get('k', { ttlMs: 1000, staleIfErrorMs: 60_000 }, async () => Promise.reject(new Error('down'))));
    await cache.get('other', { ttlMs: 1000 }, async () => 1);
    clock.advance(120_000);
    await assert.rejects(
      cache.get('other', { ttlMs: 1000, staleIfErrorMs: 60_000 }, async () => Promise.reject(new Error('down'))),
      /down/,
      'too old to serve as stale',
    );
  });

  it('does not hammer a failing loader during the cooldown', async () => {
    const clock = fakeClock();
    const cache = new TtlCache<number>({ now: clock.now });
    let loads = 0;
    const load = async () => {
      loads += 1;
      throw new Error('down');
    };
    await assert.rejects(cache.get('k', { ttlMs: 1000, failureCooldownMs: 5000 }, load));
    await assert.rejects(cache.get('k', { ttlMs: 1000, failureCooldownMs: 5000 }, load));
    assert.equal(loads, 1);
    clock.advance(5001);
    await assert.rejects(cache.get('k', { ttlMs: 1000, failureCooldownMs: 5000 }, load));
    assert.equal(loads, 2);
  });

  it('evicts the oldest entries beyond its size limit', async () => {
    const cache = new TtlCache<number>({ maxEntries: 2 });
    await cache.get('a', { ttlMs: 1000 }, async () => 1);
    await cache.get('b', { ttlMs: 1000 }, async () => 2);
    await cache.get('c', { ttlMs: 1000 }, async () => 3);
    assert.equal(cache.peek('a'), undefined);
    assert.equal(cache.peek('c')?.value, 3);
  });
});

describe('RequestBudget', () => {
  it('caps requests per sliding minute', () => {
    const clock = fakeClock();
    const budget = new RequestBudget(2, { now: clock.now });
    assert.equal(budget.tryAcquire(), true);
    clock.advance(10_000);
    assert.equal(budget.tryAcquire(), true);
    assert.equal(budget.tryAcquire(), false);
    assert.equal(budget.secondsUntilAvailable(), 50);
    clock.advance(50_001);
    assert.equal(budget.secondsUntilAvailable(), 0);
    assert.equal(budget.tryAcquire(), true);
  });
});

interface FakeClient extends OpenSkyClient {
  stateCalls: Array<BBox | null>;
  flightCalls: Array<{ kind: string; id: string; begin: number; end: number }>;
  failStates: OpenSkyError | null;
}

function fakeClient(): FakeClient {
  const bucket: BucketState = { creditsRemaining: 3990, blockedUntil: null };
  const aircraft = [
    makeAircraft({ icao24: 'aaaaaa', latitude: 47.5, longitude: 8.5 }),
    makeAircraft({ icao24: 'bbbbbb', latitude: 10, longitude: 100 }),
    makeAircraft({ icao24: 'cccccc', latitude: null, longitude: null }),
  ];
  const client: FakeClient = {
    authMode: 'oauth',
    stateCalls: [],
    flightCalls: [],
    failStates: null,
    async getStates(bbox) {
      client.stateCalls.push(bbox);
      if (client.failStates) throw client.failStates;
      return { time: 1_700_000_000, aircraft, rejected: 0, creditsRemaining: bucket.creditsRemaining };
    },
    async getTrack() {
      return null;
    },
    async getFlightsByAircraft(id, begin, end) {
      client.flightCalls.push({ kind: 'aircraft', id, begin, end });
      return [
        { icao24: id, callsign: 'A', firstSeen: 10, lastSeen: 20, estDepartureAirport: null, estArrivalAirport: null },
        { icao24: id, callsign: 'B', firstSeen: 30, lastSeen: 40, estDepartureAirport: null, estArrivalAirport: null },
      ];
    },
    async getArrivals(id, begin, end) {
      client.flightCalls.push({ kind: 'arrival', id, begin, end });
      return [];
    },
    async getDepartures(id, begin, end) {
      client.flightCalls.push({ kind: 'departure', id, begin, end });
      return [];
    },
    getBucketState() {
      return { ...bucket };
    },
  };
  return client;
}

describe('traffic service', () => {
  const EUROPE: BBox = { lamin: 47.2, lomin: 8.1, lamax: 48.6, lomax: 10.9 };

  it('caches snapshots and reports credit cost', async () => {
    const clock = fakeClock();
    const client = fakeClient();
    const service = createTrafficService({ client, now: clock.now, statesTtlMs: 15_000, maxStateRequestsPerMinute: 20 });

    const first = await service.getSnapshot(EUROPE);
    assert.equal(first.cached, false);
    assert.equal(first.snapshot.creditCost, 1);
    assert.deepEqual(first.snapshot.bbox, { lamin: 47, lomin: 8, lamax: 49, lomax: 11 });

    const second = await service.getSnapshot({ ...EUROPE, lamin: 47.4 });
    assert.equal(second.cached, true);
    assert.equal(client.stateCalls.length, 1, 'nearby viewport reused the cache entry');

    clock.advance(15_001);
    await service.getSnapshot(EUROPE);
    assert.equal(client.stateCalls.length, 2);
  });

  it('answers a viewport from a fresh global snapshot without spending credits', async () => {
    const clock = fakeClock();
    const client = fakeClient();
    const service = createTrafficService({ client, now: clock.now, statesTtlMs: 15_000, maxStateRequestsPerMinute: 20 });

    await service.getSnapshot(null);
    const viewport = await service.getSnapshot(EUROPE);
    assert.equal(client.stateCalls.length, 1);
    assert.equal(viewport.snapshot.creditCost, 0);
    assert.deepEqual(
      viewport.snapshot.aircraft.map((a) => a.icao24),
      ['aaaaaa'],
      'only aircraft inside the box, and none without a position',
    );
  });

  it('serves the last good snapshot, flagged stale, when OpenSky fails', async () => {
    const clock = fakeClock();
    const client = fakeClient();
    const service = createTrafficService({ client, now: clock.now, statesTtlMs: 15_000, maxStateRequestsPerMinute: 20 });

    await service.getSnapshot(null);
    clock.advance(20_000);
    client.failStates = new OpenSkyError('UPSTREAM_ERROR', 'OpenSky answered with HTTP 503.', { status: 503 });
    const stale = await service.getSnapshot(null);
    assert.equal(stale.stale, true);
    assert.equal(stale.staleReason, 'OpenSky answered with HTTP 503.');
    assert.equal(stale.snapshot.aircraft.length, 3);

    clock.advance(6 * 60_000);
    await assert.rejects(service.getSnapshot(null), /503/, 'too old to keep showing');
  });

  it('enforces the per-minute upstream budget', async () => {
    const clock = fakeClock();
    const client = fakeClient();
    const service = createTrafficService({ client, now: clock.now, statesTtlMs: 1_000, maxStateRequestsPerMinute: 2 });

    await service.getSnapshot({ lamin: 0, lomin: 0, lamax: 2, lomax: 2 });
    await service.getSnapshot({ lamin: 20, lomin: 20, lamax: 22, lomax: 22 });
    await assert.rejects(
      service.getSnapshot({ lamin: 40, lomin: 40, lamax: 42, lomax: 42 }),
      (error: unknown) => error instanceof OpenSkyError && error.code === 'BUDGET_EXCEEDED' && (error.retryAfterSeconds ?? 0) > 0,
    );
    assert.equal(client.stateCalls.length, 2);
  });

  it('aligns flight history windows to UTC days and caches them', async () => {
    // 2023-11-14 22:13:20 UTC
    const clock = fakeClock(1_700_000_000_000);
    const client = fakeClient();
    const service = createTrafficService({ client, now: clock.now, statesTtlMs: 15_000, maxStateRequestsPerMinute: 20 });
    const today = startOfUtcDay(1_700_000_000);
    assert.equal(today, 1_699_920_000);

    const history = await service.getAircraftFlights('4b1814');
    assert.equal(history.begin, today - 86_400, 'starts at yesterday 00:00 UTC');
    assert.equal(history.end, 1_700_000_000);
    assert.deepEqual(
      history.flights.map((f) => f.callsign),
      ['B', 'A'],
      'newest first',
    );
    await service.getAircraftFlights('4b1814');
    assert.equal(client.flightCalls.length, 1);

    const arrivals = await service.getAirportFlights('EGLL', 'arrival');
    assert.deepEqual([arrivals.begin, arrivals.end], [today - 86_400, today], 'exactly yesterday');
    await service.getAirportFlights('EGLL', 'departure');
    assert.deepEqual(
      client.flightCalls.map((c) => c.kind),
      ['aircraft', 'arrival', 'departure'],
    );
  });

  it('builds a compact payload that decodes back to the same aircraft', async () => {
    const clock = fakeClock();
    const client = fakeClient();
    const service = createTrafficService({ client, now: clock.now, statesTtlMs: 15_000, maxStateRequestsPerMinute: 20 });
    const result = await service.getSnapshot(null);
    clock.advance(4_000);
    const payload = toSnapshotPayload(result, { nowMs: clock.now(), authMode: 'oauth', ttlSeconds: 15 });

    assert.equal(payload.ageMs, 4_000);
    assert.equal(payload.meta.creditCost, 4);
    assert.equal(payload.meta.creditsRemaining, 3990);
    assert.equal(payload.meta.stale, false);
    assert.equal(payload.rows.length, 3);
    const first = payload.rows[0];
    assert.ok(first);
    assert.equal(decodeAircraft(first).icao24, 'aaaaaa');
    assert.deepEqual(service.getStatus(), { creditsRemaining: 3990, rateLimitedUntil: null });
  });
});
