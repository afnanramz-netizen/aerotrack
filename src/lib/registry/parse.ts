import type { AircraftIdentity } from '../types';

/**
 * Parses the response of https://api.adsbdb.com/v0/aircraft/:icao24. Unknown
 * addresses come back as `{ "response": "unknown aircraft" }`, which this
 * reads as null (a normal, expected answer, not an error).
 */
export function parseAircraftIdentityResponse(icao24: string, body: unknown): AircraftIdentity | null {
  if (typeof body !== 'object' || body === null) return null;
  const response = (body as { response?: unknown }).response;
  if (typeof response !== 'object' || response === null) return null;
  const aircraft = (response as { aircraft?: unknown }).aircraft;
  if (typeof aircraft !== 'object' || aircraft === null) return null;

  const row = aircraft as Record<string, unknown>;
  const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null);

  return {
    icao24,
    registration: text(row.registration),
    manufacturer: text(row.manufacturer),
    model: text(row.type),
    typeCode: text(row.icao_type),
    operator: text(row.registered_owner),
    operatorCountry: text(row.registered_owner_country_name),
    photoUrl: text(row.url_photo_thumbnail) ?? text(row.url_photo),
  };
}
