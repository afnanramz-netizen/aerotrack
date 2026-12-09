import type { Aircraft } from './types';

/** ADS-B emitter category labels, as documented by OpenSky. */
const CATEGORY_LABELS: Readonly<Record<number, string>> = {
  2: 'Light (under 15,500 lb)',
  3: 'Small (15,500 to 75,000 lb)',
  4: 'Large (75,000 to 300,000 lb)',
  5: 'High vortex large',
  6: 'Heavy (over 300,000 lb)',
  7: 'High performance',
  8: 'Rotorcraft',
  9: 'Glider or sailplane',
  10: 'Lighter than air',
  11: 'Parachutist or skydiver',
  12: 'Ultralight or paraglider',
  14: 'Unmanned aerial vehicle',
  15: 'Space or trans-atmospheric vehicle',
  16: 'Surface vehicle: emergency',
  17: 'Surface vehicle: service',
  18: 'Point obstacle',
  19: 'Cluster obstacle',
  20: 'Line obstacle',
};

const CATEGORY_SHORT: Readonly<Record<number, string>> = {
  2: 'Light',
  3: 'Small',
  4: 'Large',
  5: 'High vortex large',
  6: 'Heavy',
  7: 'High performance',
  8: 'Rotorcraft',
  9: 'Glider',
  10: 'Lighter than air',
  11: 'Parachutist',
  12: 'Ultralight',
  14: 'UAV',
  15: 'Space vehicle',
  16: 'Emergency vehicle',
  17: 'Service vehicle',
  18: 'Point obstacle',
  19: 'Cluster obstacle',
  20: 'Line obstacle',
};

/** Codes 0, 1 and 13 carry no category information. */
export function hasCategoryInfo(category: number | null): category is number {
  return category !== null && CATEGORY_LABELS[category] !== undefined;
}

export function categoryLabel(category: number | null): string | null {
  return category !== null ? (CATEGORY_LABELS[category] ?? null) : null;
}

export function categoryShortLabel(category: number | null): string | null {
  return category !== null ? (CATEGORY_SHORT[category] ?? null) : null;
}

export interface SquawkMeaning {
  code: string;
  label: string;
  /** True for the three internationally reserved emergency codes. */
  emergency: boolean;
}

const SPECIAL_SQUAWKS: Readonly<Record<string, SquawkMeaning>> = {
  '7500': { code: '7500', label: 'Unlawful interference', emergency: true },
  '7600': { code: '7600', label: 'Radio failure', emergency: true },
  '7700': { code: '7700', label: 'General emergency', emergency: true },
};

/** Meaning of a transponder code, for the reserved codes only. */
export function squawkMeaning(squawk: string | null): SquawkMeaning | null {
  return squawk !== null ? (SPECIAL_SQUAWKS[squawk] ?? null) : null;
}

export function isEmergencySquawk(squawk: string | null): boolean {
  return squawkMeaning(squawk)?.emergency === true;
}

const ICAO24_PATTERN = /^[0-9a-f]{6}$/;
const AIRPORT_ICAO_PATTERN = /^[A-Z0-9]{4}$/;

/** True for a real 24-bit ICAO address. Demo aircraft ids never match. */
export function isIcao24(value: string): boolean {
  return ICAO24_PATTERN.test(value);
}

export function isAirportIcao(value: string): boolean {
  return AIRPORT_ICAO_PATTERN.test(value);
}

/** Display name: the callsign when broadcast, otherwise the hex address. */
export function displayCallsign(aircraft: Pick<Aircraft, 'callsign' | 'icao24'>): string {
  return aircraft.callsign ?? aircraft.icao24.toUpperCase();
}

export function hasPosition(
  aircraft: Pick<Aircraft, 'latitude' | 'longitude'>,
): aircraft is Pick<Aircraft, 'latitude' | 'longitude'> & { latitude: number; longitude: number } {
  return aircraft.latitude !== null && aircraft.longitude !== null;
}

/**
 * Altitude bands used for map marker colour. Boundaries are in feet because
 * that is how flight levels are spoken about; index 0 is the lowest band.
 */
export const ALTITUDE_BAND_LIMITS_FT = [10_000, 20_000, 30_000, 40_000] as const;

export type MarkerBand = 'ground' | 'unknown' | 0 | 1 | 2 | 3 | 4;

const METERS_PER_FOOT = 0.3048;

export function markerBand(aircraft: Pick<Aircraft, 'onGround' | 'baroAltitude' | 'geoAltitude'>): MarkerBand {
  if (aircraft.onGround) return 'ground';
  const meters = aircraft.baroAltitude ?? aircraft.geoAltitude;
  if (meters === null) return 'unknown';
  const feet = meters / METERS_PER_FOOT;
  let band = 0;
  for (const limit of ALTITUDE_BAND_LIMITS_FT) {
    if (feet >= limit) band += 1;
  }
  return band as 0 | 1 | 2 | 3 | 4;
}
