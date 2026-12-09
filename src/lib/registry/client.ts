import 'server-only';

import type { AircraftIdentity } from '../types';
import { parseAircraftIdentityResponse } from './parse';

/**
 * Client for adsbdb.com's free, keyless aircraft registry: registration,
 * manufacturer, type and operator by ICAO 24-bit address. No OpenSky
 * credentials are involved; this is a separate, unrelated data source.
 */

export const REGISTRY_API_BASE = 'https://api.adsbdb.com/v0/aircraft/';

const DEFAULT_TIMEOUT_MS = 6_000;

export interface RegistryClientOptions {
  fetch?: typeof fetch;
  timeoutMs?: number;
  baseUrl?: string;
}

/** Looks up one aircraft. Returns null when the registry has no record for it. */
export async function fetchAircraftIdentity(
  icao24: string,
  options: RegistryClientOptions = {},
): Promise<AircraftIdentity | null> {
  const doFetch = options.fetch ?? fetch;
  const baseUrl = options.baseUrl ?? REGISTRY_API_BASE;

  const response = await doFetch(`${baseUrl}${icao24}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  });

  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Aircraft registry responded with HTTP ${response.status}`);

  const body: unknown = await response.json();
  return parseAircraftIdentityResponse(icao24, body);
}
