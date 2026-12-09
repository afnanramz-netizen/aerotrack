import 'server-only';

import { TtlCache } from '../cache';
import { fetchAircraftIdentity } from '../registry/client';
import type { AircraftIdentity } from '../types';

/**
 * Server-side wiring for the aircraft registry lookup. Identity data
 * (registration, type, operator) almost never changes, so it is cached far
 * longer than live traffic data, and served stale for a long time if the
 * upstream registry is unreachable.
 */

const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const STALE_IF_ERROR_MS = 30 * 24 * 60 * 60 * 1000;

// One cache per server process, including across dev hot reloads.
const globalStore = globalThis as typeof globalThis & {
  __aerotrackRegistryCache?: TtlCache<AircraftIdentity | null>;
};

function getCache(): TtlCache<AircraftIdentity | null> {
  globalStore.__aerotrackRegistryCache ??= new TtlCache<AircraftIdentity | null>({ maxEntries: 5_000 });
  return globalStore.__aerotrackRegistryCache;
}

/** Null means the registry has no record for this address — a normal answer, not an error. */
export async function lookupAircraftIdentity(icao24: string): Promise<AircraftIdentity | null> {
  const result = await getCache().get(icao24, { ttlMs: TTL_MS, staleIfErrorMs: STALE_IF_ERROR_MS }, () =>
    fetchAircraftIdentity(icao24),
  );
  return result.value;
}
