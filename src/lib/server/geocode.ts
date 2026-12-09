import 'server-only';

import { fetchPlace } from '../geocode/client';
import { TtlCache } from '../cache';
import type { GeoPlace } from '../types';

/**
 * Server-side wiring for reverse geocoding. Positions are snapped to a
 * coarse grid before both the cache key and the upstream query: aircraft
 * move continuously, but a place name only needs city-level precision, and
 * this keeps nearby requests sharing one cache entry and one upstream call.
 */

const TTL_MS = 30 * 24 * 60 * 60 * 1000; // geography does not change
const STALE_IF_ERROR_MS = 90 * 24 * 60 * 60 * 1000;
const GRID_DEGREES = 0.2;

function snap(value: number): number {
  return Math.round(value / GRID_DEGREES) * GRID_DEGREES;
}

const globalStore = globalThis as typeof globalThis & {
  __aerotrackGeocodeCache?: TtlCache<GeoPlace | null>;
};

function getCache(): TtlCache<GeoPlace | null> {
  globalStore.__aerotrackGeocodeCache ??= new TtlCache<GeoPlace | null>({ maxEntries: 10_000 });
  return globalStore.__aerotrackGeocodeCache;
}

/** Null means no place could be resolved for this position; callers should fall back to raw coordinates. */
export async function lookupPlace(latitude: number, longitude: number): Promise<GeoPlace | null> {
  const lat = snap(latitude);
  const lon = snap(longitude);
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const result = await getCache().get(key, { ttlMs: TTL_MS, staleIfErrorMs: STALE_IF_ERROR_MS }, () =>
    fetchPlace(lat, lon),
  );
  return result.value;
}
