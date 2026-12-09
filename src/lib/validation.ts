import { isAirportIcao, isIcao24 } from './aircraft-meta';
import { isValidBBox } from './geo';
import type { BBox } from './types';

/** Input validation shared by the API routes. Pure functions, no I/O. */

export type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };

const BBOX_KEYS = ['lamin', 'lomin', 'lamax', 'lomax'] as const;

/**
 * Reads an optional bounding box from query parameters. No box parameters
 * means a global query; a partial or invalid box is an error.
 */
export function parseBBoxParams(params: URLSearchParams): Parsed<BBox | null> {
  const present = BBOX_KEYS.filter((key) => params.has(key));
  if (present.length === 0) return { ok: true, value: null };
  if (present.length !== BBOX_KEYS.length) {
    return { ok: false, message: 'Provide all of lamin, lomin, lamax and lomax, or none of them.' };
  }
  const values = BBOX_KEYS.map((key) => {
    const raw = params.get(key);
    return raw === null || raw.trim() === '' ? Number.NaN : Number(raw);
  });
  const [lamin, lomin, lamax, lomax] = values as [number, number, number, number];
  const bbox: BBox = { lamin, lomin, lamax, lomax };
  if (!isValidBBox(bbox)) {
    return {
      ok: false,
      message: 'The bounding box is not valid. Latitudes must be within -90..90, longitudes within -180..180, and min must be below max.',
    };
  }
  return { ok: true, value: bbox };
}

/** Normalises and validates a path/query ICAO 24-bit address. */
export function parseIcao24(raw: string | null | undefined): Parsed<string> {
  const value = (raw ?? '').trim().toLowerCase();
  if (!isIcao24(value)) {
    return { ok: false, message: 'An ICAO 24-bit address is six hexadecimal characters, for example 4b1814.' };
  }
  return { ok: true, value };
}

export const MAX_ICAO24_LIST = 50;

export function parseIcao24List(raw: string | null | undefined): Parsed<string[]> {
  const parts = (raw ?? '')
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part.length > 0);
  if (parts.length === 0) return { ok: false, message: 'Provide at least one ICAO 24-bit address.' };
  if (parts.length > MAX_ICAO24_LIST) {
    return { ok: false, message: `Provide at most ${MAX_ICAO24_LIST} addresses per request.` };
  }
  if (!parts.every(isIcao24)) {
    return { ok: false, message: 'Every address must be six hexadecimal characters.' };
  }
  return { ok: true, value: [...new Set(parts)] };
}

export function parseAirportIcao(raw: string | null | undefined): Parsed<string> {
  const value = (raw ?? '').trim().toUpperCase();
  if (!isAirportIcao(value)) {
    return { ok: false, message: 'An airport ICAO code is four letters or digits, for example EGLL.' };
  }
  return { ok: true, value };
}

/** Reads a single lat/lon pair from query parameters, e.g. for reverse geocoding. */
export function parseLatLon(params: URLSearchParams): Parsed<{ latitude: number; longitude: number }> {
  const latRaw = params.get('lat');
  const lonRaw = params.get('lon');
  if (latRaw === null || lonRaw === null) return { ok: false, message: 'Provide both lat and lon.' };
  const latitude = Number(latRaw);
  const longitude = Number(lonRaw);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return { ok: false, message: 'lat must be a number between -90 and 90.' };
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { ok: false, message: 'lon must be a number between -180 and 180.' };
  }
  return { ok: true, value: { latitude, longitude } };
}

export const MAX_QUERY_LENGTH = 40;

export function parseSearchQuery(raw: string | null | undefined): Parsed<string> {
  const value = (raw ?? '').trim();
  if (value.length === 0) return { ok: false, message: 'Type something to search for.' };
  if (value.length > MAX_QUERY_LENGTH) {
    return { ok: false, message: `Search text can be at most ${MAX_QUERY_LENGTH} characters.` };
  }
  return { ok: true, value };
}

/**
 * Only allow same-site relative paths as post-login redirect targets, so a
 * crafted link cannot bounce someone to another site after signing in.
 */
export function safeRedirectPath(raw: string | null | undefined, fallback = '/'): string {
  if (typeof raw !== 'string') return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || raw.includes('://')) return fallback;
  return raw;
}
