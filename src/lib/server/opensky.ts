import 'server-only';

import { createOpenSkyClient } from '../opensky/client';
import { createTrafficService, type TrafficService } from '../opensky/service';
import { createTokenManager } from '../opensky/token';

/**
 * Server-side wiring for OpenSky. This is the ONLY place the OpenSky client
 * id and secret are read. `server-only` makes the build fail if this module
 * is ever imported from browser code.
 */

const DEFAULT_TTL_WITH_CREDENTIALS_S = 15;
const DEFAULT_TTL_ANONYMOUS_S = 30;
/** OpenSky updates state vectors at most every 5 s (10 s anonymously). */
const MIN_TTL_WITH_CREDENTIALS_S = 5;
const MIN_TTL_ANONYMOUS_S = 10;
const DEFAULT_MAX_REQUESTS_PER_MINUTE = 20;

function readPositiveInt(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : null;
}

function buildService(): TrafficService {
  const tokens = createTokenManager({
    clientId: process.env.OPENSKY_CLIENT_ID,
    clientSecret: process.env.OPENSKY_CLIENT_SECRET,
  });
  const client = createOpenSkyClient({ tokens });

  const configuredTtl = readPositiveInt(process.env.OPENSKY_CACHE_TTL_SECONDS);
  const ttlSeconds = tokens.hasCredentials
    ? Math.max(MIN_TTL_WITH_CREDENTIALS_S, configuredTtl ?? DEFAULT_TTL_WITH_CREDENTIALS_S)
    : Math.max(MIN_TTL_ANONYMOUS_S, configuredTtl ?? DEFAULT_TTL_ANONYMOUS_S);

  return createTrafficService({
    client,
    statesTtlMs: ttlSeconds * 1000,
    maxStateRequestsPerMinute:
      readPositiveInt(process.env.OPENSKY_MAX_REQUESTS_PER_MINUTE) ?? DEFAULT_MAX_REQUESTS_PER_MINUTE,
  });
}

// Keep one instance per server process, including across dev hot reloads,
// so the token and caches are not thrown away on every code change.
const globalStore = globalThis as typeof globalThis & { __aerotrackTraffic?: TrafficService };

export function getTrafficService(): TrafficService {
  globalStore.__aerotrackTraffic ??= buildService();
  return globalStore.__aerotrackTraffic;
}
