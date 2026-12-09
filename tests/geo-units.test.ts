import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  bboxAround,
  bboxAreaSquareDegrees,
  cardinalDirection,
  destinationPoint,
  extrapolatePosition,
  haversineMeters,
  initialBearing,
  interpolateGreatCircle,
  isValidBBox,
  normalizeLongitude,
} from '../src/lib/geo';
import { bboxKey, normalizeQueryBBox, stateCreditCost } from '../src/lib/opensky/credits';
import {
  altitude,
  formatAge,
  formatCompact,
  formatDuration,
  formatHeading,
  formatLatitude,
  formatLongitude,
  formatZulu,
  speed,
  verticalRate,
  withUnit,
} from '../src/lib/units';

function near(actual: number, expected: number, tolerance: number, message?: string): void {
  assert.ok(Math.abs(actual - expected) <= tolerance, message ?? `${actual} is not within ${tolerance} of ${expected}`);
}

describe('geo', () => {
  it('measures a known great-circle distance (London Heathrow to New York JFK)', () => {
    const d = haversineMeters(51.4706, -0.4619, 40.6398, -73.7789);
    near(d / 1000, 5540, 25);
  });

  it('computes bearings', () => {
    near(initialBearing(0, 0, 10, 0), 0, 1e-6);
    near(initialBearing(0, 0, 0, 10), 90, 1e-6);
    near(initialBearing(0, 0, -10, 0), 180, 1e-6);
    near(initialBearing(0, 0, 0, -10), 270, 1e-6);
  });

  it('destinationPoint is consistent with haversine', () => {
    const p = destinationPoint(47.46, 8.55, 63, 120_000);
    near(haversineMeters(47.46, 8.55, p.latitude, p.longitude), 120_000, 1);
    near(initialBearing(47.46, 8.55, p.latitude, p.longitude), 63, 0.01);
  });

  it('wraps longitudes across the antimeridian', () => {
    near(normalizeLongitude(190), -170, 1e-9);
    near(normalizeLongitude(-190), 170, 1e-9);
    const p = destinationPoint(0, 179.9, 90, 50_000);
    assert.ok(p.longitude < -179, `expected wrap, got ${p.longitude}`);
  });

  it('interpolates along the great circle', () => {
    const mid = interpolateGreatCircle(0, 0, 0, 90, 0.5);
    near(mid.latitude, 0, 1e-6);
    near(mid.longitude, 45, 1e-6);
    assert.deepEqual(interpolateGreatCircle(10, 20, 10, 20, 0.3), { latitude: 10, longitude: 20 });
  });

  it('extrapolates airborne aircraft along their track', () => {
    const base = { latitude: 50, longitude: 10, velocity: 250, trueTrack: 90, onGround: false };
    const p = extrapolatePosition(base, 10);
    assert.ok(p);
    near(haversineMeters(50, 10, p.latitude, p.longitude), 2500, 1);
    assert.ok(p.longitude > 10);
  });

  it('does not extrapolate when it would be a guess', () => {
    const base = { latitude: 50, longitude: 10, velocity: 250, trueTrack: 90, onGround: false };
    assert.deepEqual(extrapolatePosition({ ...base, onGround: true }, 10), { latitude: 50, longitude: 10 });
    assert.deepEqual(extrapolatePosition({ ...base, velocity: null }, 10), { latitude: 50, longitude: 10 });
    assert.deepEqual(extrapolatePosition({ ...base, trueTrack: null }, 10), { latitude: 50, longitude: 10 });
    assert.deepEqual(extrapolatePosition(base, 600), { latitude: 50, longitude: 10 }, 'stale positions stay put');
    assert.deepEqual(extrapolatePosition(base, -5), { latitude: 50, longitude: 10 });
    assert.equal(extrapolatePosition({ ...base, latitude: null }, 10), null);
  });

  it('validates boxes and names directions', () => {
    assert.equal(isValidBBox({ lamin: 40, lomin: 0, lamax: 50, lomax: 10 }), true);
    assert.equal(isValidBBox({ lamin: 50, lomin: 0, lamax: 40, lomax: 10 }), false);
    assert.equal(isValidBBox({ lamin: 40, lomin: 170, lamax: 50, lomax: -170 }), false);
    assert.equal(isValidBBox({ lamin: Number.NaN, lomin: 0, lamax: 50, lomax: 10 }), false);
    assert.equal(cardinalDirection(0), 'N');
    assert.equal(cardinalDirection(44), 'NE');
    assert.equal(cardinalDirection(359), 'N');
    assert.equal(cardinalDirection(225), 'SW');
  });

  it('builds a box around a point', () => {
    const box = bboxAround(51.47, -0.46, 60);
    assert.ok(isValidBBox(box));
    near(box.lamax - box.lamin, 1.078, 0.01);
    assert.ok(box.lomax - box.lomin > box.lamax - box.lamin, 'longitude span widens away from the equator');
  });
});

describe('OpenSky credit pricing', () => {
  it('prices by bounding-box area', () => {
    assert.equal(stateCreditCost(null), 4);
    assert.equal(stateCreditCost({ lamin: 0, lomin: 0, lamax: 5, lomax: 5 }), 1);
    assert.equal(stateCreditCost({ lamin: 0, lomin: 0, lamax: 10, lomax: 10 }), 2);
    assert.equal(stateCreditCost({ lamin: 0, lomin: 0, lamax: 20, lomax: 20 }), 3);
    assert.equal(stateCreditCost({ lamin: 0, lomin: 0, lamax: 21, lomax: 20 }), 4);
  });

  it('snaps viewports outward to a shared grid', () => {
    const snapped = normalizeQueryBBox({ lamin: 47.2, lomin: 8.1, lamax: 48.6, lomax: 10.9 });
    assert.deepEqual(snapped, { lamin: 47, lomin: 8, lamax: 49, lomax: 11 });
    assert.equal(bboxKey(snapped), '47,8,49,11');
    const again = normalizeQueryBBox({ lamin: 47.4, lomin: 8.3, lamax: 48.9, lomax: 10.2 });
    assert.equal(bboxKey(again), bboxKey(snapped), 'nearby viewports share one cache entry');
  });

  it('uses a coarser grid for wide views', () => {
    const snapped = normalizeQueryBBox({ lamin: 36.2, lomin: -9.7, lamax: 51.3, lomax: 12.4 });
    assert.deepEqual(snapped, { lamin: 35, lomin: -10, lamax: 55, lomax: 15 });
  });

  it('falls back to a global query for huge, invalid or wrapped views', () => {
    assert.equal(normalizeQueryBBox(null), null);
    assert.equal(normalizeQueryBBox({ lamin: -60, lomin: -170, lamax: 70, lomax: 170 }), null);
    assert.equal(normalizeQueryBBox({ lamin: 10, lomin: 170, lamax: 20, lomax: -170 }), null);
    assert.equal(bboxKey(null), 'global');
    assert.ok(bboxAreaSquareDegrees({ lamin: 0, lomin: 0, lamax: 2, lomax: 3 }) === 6);
  });

  it('clamps snapped boxes to valid coordinates', () => {
    const snapped = normalizeQueryBBox({ lamin: 84.2, lomin: 170.5, lamax: 89.9, lomax: 179.8 });
    assert.deepEqual(snapped, { lamin: 84, lomin: 170, lamax: 90, lomax: 180 });
  });
});

describe('units', () => {
  it('converts altitude', () => {
    assert.equal(withUnit(altitude(10_972.8, 'aviation')), '36,000 ft');
    assert.equal(withUnit(altitude(10_972.8, 'metric')), '10,975 m');
    assert.equal(withUnit(altitude(null, 'aviation')), '—');
  });

  it('converts speed', () => {
    assert.equal(withUnit(speed(231.5, 'aviation')), '450 kt');
    assert.equal(withUnit(speed(231.5, 'metric')), '833 km/h');
    assert.equal(withUnit(speed(231.5, 'imperial')), '518 mph');
  });

  it('formats vertical rate with a sign', () => {
    assert.equal(withUnit(verticalRate(5.08, 'aviation')), '+1,000 ft/min');
    assert.equal(withUnit(verticalRate(-7.62, 'aviation')), '-1,500 ft/min');
    assert.equal(withUnit(verticalRate(0, 'aviation')), '0 ft/min');
    assert.equal(withUnit(verticalRate(-0.01, 'aviation')), '0 ft/min');
    assert.equal(withUnit(verticalRate(2.54, 'metric')), '+2.5 m/s');
    assert.equal(withUnit(verticalRate(null, 'metric')), '—');
  });

  it('formats headings, coordinates and time', () => {
    assert.equal(formatHeading(4.4), '004° N');
    assert.equal(formatHeading(359.7), '000° N');
    assert.equal(formatHeading(null), '—');
    assert.equal(formatLatitude(-33.9461), '33.9461° S');
    assert.equal(formatLongitude(151.1772), '151.1772° E');
    assert.equal(formatZulu(1_700_000_000), '22:13:20Z');
    assert.equal(formatAge(42), '42 s ago');
    assert.equal(formatAge(600), '10 min ago');
    assert.equal(formatDuration(6_120), '1 h 42 min');
    assert.equal(formatDuration(1_500), '25 min');
  });

  it('compacts large numbers', () => {
    assert.equal(formatCompact(1_284), '1,284');
    assert.equal(formatCompact(12_900), '12.9K');
    assert.equal(formatCompact(20_000), '20K');
    assert.equal(formatCompact(4_200_000), '4.2M');
  });
});
