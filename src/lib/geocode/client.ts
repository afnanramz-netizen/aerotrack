import 'server-only';

import type { GeoPlace } from '../types';
import { parseReverseGeocodeResponse } from './parse';

/**
 * Client for BigDataCloud's free, keyless client-side reverse-geocoding API:
 * turns a position into a readable place (city, region, country, or ocean).
 * A separate, unrelated data source from OpenSky and the aircraft registry.
 */

export const GEOCODE_API_BASE = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

const DEFAULT_TIMEOUT_MS = 6_000;

export interface GeocodeClientOptions {
  fetch?: typeof fetch;
  timeoutMs?: number;
  baseUrl?: string;
}

/** Looks up the place at a position. Returns null when nothing could be resolved. */
export async function fetchPlace(
  latitude: number,
  longitude: number,
  options: GeocodeClientOptions = {},
): Promise<GeoPlace | null> {
  const doFetch = options.fetch ?? fetch;
  const baseUrl = options.baseUrl ?? GEOCODE_API_BASE;
  const url = `${baseUrl}?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`;

  const response = await doFetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Reverse geocoder responded with HTTP ${response.status}`);

  const body: unknown = await response.json();
  return parseReverseGeocodeResponse(body);
}
