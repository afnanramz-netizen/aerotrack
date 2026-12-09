import type { Aircraft, BBox } from './types';

const EARTH_RADIUS_M = 6_371_008.8;
const DEG = Math.PI / 180;

export function toRadians(deg: number): number {
  return deg * DEG;
}

export function toDegrees(rad: number): number {
  return rad / DEG;
}

/** Wraps a longitude into [-180, 180). */
export function normalizeLongitude(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

/** Wraps a bearing into [0, 360). */
export function normalizeBearing(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** Great-circle distance in metres between two WGS-84 points. */
export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const p1 = toRadians(lat1);
  const p2 = toRadians(lat2);
  const dp = p2 - p1;
  const dl = toRadians(lon2 - lon1);
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Initial bearing (degrees from true north) from point 1 towards point 2. */
export function initialBearing(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const p1 = toRadians(lat1);
  const p2 = toRadians(lat2);
  const dl = toRadians(lon2 - lon1);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return normalizeBearing(toDegrees(Math.atan2(y, x)));
}

/** Point reached by travelling `distanceM` metres from a start on a bearing. */
export function destinationPoint(
  lat: number,
  lon: number,
  bearingDeg: number,
  distanceM: number,
): { latitude: number; longitude: number } {
  const d = distanceM / EARTH_RADIUS_M;
  const b = toRadians(bearingDeg);
  const p1 = toRadians(lat);
  const l1 = toRadians(lon);
  const sinP2 = Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b);
  const p2 = Math.asin(Math.max(-1, Math.min(1, sinP2)));
  const y = Math.sin(b) * Math.sin(d) * Math.cos(p1);
  const x = Math.cos(d) - Math.sin(p1) * Math.sin(p2);
  const l2 = l1 + Math.atan2(y, x);
  return { latitude: toDegrees(p2), longitude: normalizeLongitude(toDegrees(l2)) };
}

/** Intermediate point at fraction `f` (0..1) along the great circle a -> b. */
export function interpolateGreatCircle(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  f: number,
): { latitude: number; longitude: number } {
  const p1 = toRadians(lat1);
  const l1 = toRadians(lon1);
  const p2 = toRadians(lat2);
  const l2 = toRadians(lon2);
  const delta = haversineMeters(lat1, lon1, lat2, lon2) / EARTH_RADIUS_M;
  if (delta < 1e-9) return { latitude: lat1, longitude: lon1 };
  const a = Math.sin((1 - f) * delta) / Math.sin(delta);
  const b = Math.sin(f * delta) / Math.sin(delta);
  const x = a * Math.cos(p1) * Math.cos(l1) + b * Math.cos(p2) * Math.cos(l2);
  const y = a * Math.cos(p1) * Math.sin(l1) + b * Math.cos(p2) * Math.sin(l2);
  const z = a * Math.sin(p1) + b * Math.sin(p2);
  return {
    latitude: toDegrees(Math.atan2(z, Math.sqrt(x * x + y * y))),
    longitude: normalizeLongitude(toDegrees(Math.atan2(y, x))),
  };
}

/** Longest stretch (seconds) we are willing to extrapolate a position for. */
export const MAX_EXTRAPOLATION_SECONDS = 90;

/**
 * Estimates where an aircraft is `secondsSincePosition` seconds after its last
 * reported position, assuming it held its reported ground speed and track.
 *
 * This is an estimate for smooth display between updates, not a measurement.
 * Aircraft on the ground, without speed/track, or with a position older than
 * MAX_EXTRAPOLATION_SECONDS are returned unchanged.
 */
export function extrapolatePosition(
  aircraft: Pick<Aircraft, 'latitude' | 'longitude' | 'velocity' | 'trueTrack' | 'onGround'>,
  secondsSincePosition: number,
): { latitude: number; longitude: number } | null {
  const { latitude, longitude, velocity, trueTrack, onGround } = aircraft;
  if (latitude === null || longitude === null) return null;
  if (
    onGround ||
    velocity === null ||
    trueTrack === null ||
    velocity <= 0 ||
    !Number.isFinite(secondsSincePosition) ||
    secondsSincePosition <= 0 ||
    secondsSincePosition > MAX_EXTRAPOLATION_SECONDS
  ) {
    return { latitude, longitude };
  }
  return destinationPoint(latitude, longitude, trueTrack, velocity * secondsSincePosition);
}

export function isValidBBox(b: BBox): boolean {
  return (
    [b.lamin, b.lamax, b.lomin, b.lomax].every(Number.isFinite) &&
    b.lamin >= -90 &&
    b.lamax <= 90 &&
    b.lamin < b.lamax &&
    b.lomin >= -180 &&
    b.lomax <= 180 &&
    b.lomin < b.lomax
  );
}

/** Area in square degrees, the unit OpenSky prices state queries in. */
export function bboxAreaSquareDegrees(b: BBox): number {
  return (b.lamax - b.lamin) * (b.lomax - b.lomin);
}

export function bboxContains(b: BBox, latitude: number, longitude: number): boolean {
  return latitude >= b.lamin && latitude <= b.lamax && longitude >= b.lomin && longitude <= b.lomax;
}

/** A box of roughly `radiusKm` around a point, clamped to valid coordinates. */
export function bboxAround(latitude: number, longitude: number, radiusKm: number): BBox {
  const dLat = radiusKm / 111.32;
  const cos = Math.max(0.01, Math.cos(toRadians(latitude)));
  const dLon = radiusKm / (111.32 * cos);
  return {
    lamin: Math.max(-90, latitude - dLat),
    lamax: Math.min(90, latitude + dLat),
    lomin: Math.max(-180, longitude - dLon),
    lomax: Math.min(180, longitude + dLon),
  };
}

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export function cardinalDirection(bearingDeg: number): (typeof CARDINALS)[number] {
  const index = Math.round(normalizeBearing(bearingDeg) / 45) % 8;
  return CARDINALS[index] ?? 'N';
}
