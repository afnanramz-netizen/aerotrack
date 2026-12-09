import type { GeoPlace } from '../types';

/**
 * Parses the response of BigDataCloud's free reverse-geocode-client API.
 * Over open ocean, `city`/`countryName` are empty but `locality` names the
 * body of water (e.g. "Atlantic Ocean"), which this reads as the place.
 */
export function parseReverseGeocodeResponse(body: unknown): GeoPlace | null {
  if (typeof body !== 'object' || body === null) return null;
  const row = body as Record<string, unknown>;
  const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null);

  const city = text(row.city);
  const locality = text(row.locality);
  const subdivision = text(row.principalSubdivision);
  const country = text(row.countryName);
  const place = city ?? locality;

  if (place === null && country === null) return null;

  const candidates = [place, country !== null ? subdivision : null, country].filter(
    (part): part is string => part !== null,
  );
  const parts = candidates.filter((part, index) => candidates.indexOf(part) === index);

  return { label: parts.join(', '), city, subdivision, country };
}
