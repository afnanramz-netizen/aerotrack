import { categoryShortLabel, hasCategoryInfo, isEmergencySquawk } from './aircraft-meta';
import type { Aircraft, PositionSource } from './types';
import { FPM_PER_MPS, KNOTS_PER_MPS, METERS_PER_FOOT } from './units';

/**
 * Traffic statistics computed from one snapshot of state vectors. Every
 * number here is derived from the aircraft passed in; nothing is estimated.
 */

export interface CountItem {
  label: string;
  count: number;
}

export interface HistogramBin {
  /** Inclusive lower edge in the bin's unit. */
  from: number;
  /** Exclusive upper edge, or null for the open-ended last bin. */
  to: number | null;
  count: number;
}

export interface TrafficStats {
  total: number;
  airborne: number;
  onGround: number;
  /** Aircraft with no usable position in this snapshot. */
  withoutPosition: number;
  countries: number;
  topCountries: CountItem[];
  /** Airborne aircraft by barometric altitude, 5,000 ft bins. */
  altitudeBinsFt: HistogramBin[];
  /** Airborne aircraft by ground speed, 50 kt bins. */
  speedBinsKt: HistogramBin[];
  verticalState: { climbing: number; level: number; descending: number; unknown: number };
  positionSources: CountItem[];
  categories: CountItem[];
  /** Aircraft whose state vector carries no emitter category. */
  uncategorized: number;
  medianAltitudeM: number | null;
  medianSpeedMps: number | null;
  highest: Aircraft[];
  fastest: Aircraft[];
  emergencies: Aircraft[];
}

/** Vertical rates within this band (about 200 ft/min) count as level flight. */
export const LEVEL_FLIGHT_THRESHOLD_MPS = 200 / FPM_PER_MPS;

const ALTITUDE_BIN_FT = 5_000;
const ALTITUDE_BIN_COUNT = 10; // last bin is 45,000 ft and above
const SPEED_BIN_KT = 50;
const SPEED_BIN_COUNT = 13; // last bin is 600 kt and above

function makeBins(size: number, count: number): HistogramBin[] {
  return Array.from({ length: count }, (_, i) => ({
    from: i * size,
    to: i === count - 1 ? null : (i + 1) * size,
    count: 0,
  }));
}

function addToBins(bins: HistogramBin[], size: number, value: number): void {
  const index = Math.min(bins.length - 1, Math.max(0, Math.floor(value / size)));
  const bin = bins[index];
  if (bin !== undefined) bin.count += 1;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const upper = sorted[mid];
  if (upper === undefined) return null;
  if (sorted.length % 2 === 1) return upper;
  const lower = sorted[mid - 1];
  return lower === undefined ? upper : (lower + upper) / 2;
}

function toSortedCounts(counts: Map<string, number>): CountItem[] {
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function increment(counts: Map<string, number>, key: string): void {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

function topBy(aircraft: Aircraft[], value: (a: Aircraft) => number | null, limit: number): Aircraft[] {
  return aircraft
    .filter((a) => value(a) !== null)
    .sort((a, b) => (value(b) ?? 0) - (value(a) ?? 0))
    .slice(0, limit);
}

export function computeTrafficStats(
  aircraft: readonly Aircraft[],
  options: { topCountries?: number; topList?: number } = {},
): TrafficStats {
  const topCountriesLimit = options.topCountries ?? 12;
  const topListLimit = options.topList ?? 5;

  const countryCounts = new Map<string, number>();
  const sourceCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();
  const altitudeBinsFt = makeBins(ALTITUDE_BIN_FT, ALTITUDE_BIN_COUNT);
  const speedBinsKt = makeBins(SPEED_BIN_KT, SPEED_BIN_COUNT);
  const verticalState = { climbing: 0, level: 0, descending: 0, unknown: 0 };
  const altitudes: number[] = [];
  const speeds: number[] = [];
  const airborneList: Aircraft[] = [];
  const emergencies: Aircraft[] = [];

  let onGround = 0;
  let withoutPosition = 0;
  let uncategorized = 0;

  for (const a of aircraft) {
    increment(countryCounts, a.originCountry);
    increment(sourceCounts, a.positionSource satisfies PositionSource);

    if (hasCategoryInfo(a.category)) {
      increment(categoryCounts, categoryShortLabel(a.category) ?? 'Other');
    } else {
      uncategorized += 1;
    }

    if (a.latitude === null || a.longitude === null) withoutPosition += 1;
    if (isEmergencySquawk(a.squawk)) emergencies.push(a);

    if (a.onGround) {
      onGround += 1;
      continue;
    }

    airborneList.push(a);

    if (a.baroAltitude !== null) {
      altitudes.push(a.baroAltitude);
      addToBins(altitudeBinsFt, ALTITUDE_BIN_FT, a.baroAltitude / METERS_PER_FOOT);
    }
    if (a.velocity !== null) {
      speeds.push(a.velocity);
      addToBins(speedBinsKt, SPEED_BIN_KT, a.velocity * KNOTS_PER_MPS);
    }
    if (a.verticalRate === null) verticalState.unknown += 1;
    else if (a.verticalRate > LEVEL_FLIGHT_THRESHOLD_MPS) verticalState.climbing += 1;
    else if (a.verticalRate < -LEVEL_FLIGHT_THRESHOLD_MPS) verticalState.descending += 1;
    else verticalState.level += 1;
  }

  const allCountries = toSortedCounts(countryCounts);

  return {
    total: aircraft.length,
    airborne: airborneList.length,
    onGround,
    withoutPosition,
    countries: allCountries.length,
    topCountries: allCountries.slice(0, topCountriesLimit),
    altitudeBinsFt,
    speedBinsKt,
    verticalState,
    positionSources: toSortedCounts(sourceCounts),
    categories: toSortedCounts(categoryCounts),
    uncategorized,
    medianAltitudeM: median(altitudes),
    medianSpeedMps: median(speeds),
    highest: topBy(airborneList, (a) => a.baroAltitude, topListLimit),
    fastest: topBy(airborneList, (a) => a.velocity, topListLimit),
    emergencies,
  };
}
