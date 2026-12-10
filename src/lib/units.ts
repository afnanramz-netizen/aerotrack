import { cardinalDirection, normalizeBearing } from './geo';

export type UnitSystem = 'aviation' | 'metric' | 'imperial';

export const UNIT_SYSTEMS: readonly UnitSystem[] = ['aviation', 'metric', 'imperial'];

export const METERS_PER_FOOT = 0.3048;
export const KNOTS_PER_MPS = 1.943_844_49;
export const KMH_PER_MPS = 3.6;
export const MPH_PER_MPS = 2.236_936_29;
export const FPM_PER_MPS = 196.850_394;

/** Placeholder for values OpenSky did not report. */
export const NOT_REPORTED = '—';

export interface Quantity {
  /** Number in the display unit, or null when not reported. */
  value: number | null;
  /** Formatted number without the unit, e.g. "36,000". */
  text: string;
  unit: string;
}

const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatInteger(value: number): string {
  return integer.format(Math.round(value));
}

/** 1,284 / 12.9K / 4.2M, for stat tiles and axis ticks. */
export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs < 10_000) return formatInteger(value);
  if (abs < 1_000_000) return `${oneDecimal.format(value / 1_000).replace(/\.0$/, '')}K`;
  return `${oneDecimal.format(value / 1_000_000).replace(/\.0$/, '')}M`;
}

function quantity(value: number | null, unit: string, round = 1): Quantity {
  if (value === null || !Number.isFinite(value)) return { value: null, text: NOT_REPORTED, unit };
  const rounded = Math.round(value / round) * round;
  // Avoid "-0".
  const safe = Object.is(rounded, -0) ? 0 : rounded;
  return { value: safe, text: formatInteger(safe), unit };
}

export function altitudeUnit(system: UnitSystem): string {
  return system === 'metric' ? 'm' : 'ft';
}

export function speedUnit(system: UnitSystem): string {
  if (system === 'metric') return 'km/h';
  if (system === 'imperial') return 'mph';
  return 'kt';
}

export function verticalRateUnit(system: UnitSystem): string {
  return system === 'metric' ? 'm/s' : 'ft/min';
}

/** Converts metres to the display altitude unit (number only). */
export function convertAltitude(meters: number, system: UnitSystem): number {
  return system === 'metric' ? meters : meters / METERS_PER_FOOT;
}

/** Converts metres per second to the display speed unit (number only). */
export function convertSpeed(mps: number, system: UnitSystem): number {
  if (system === 'metric') return mps * KMH_PER_MPS;
  if (system === 'imperial') return mps * MPH_PER_MPS;
  return mps * KNOTS_PER_MPS;
}

export function convertVerticalRate(mps: number, system: UnitSystem): number {
  return system === 'metric' ? mps : mps * FPM_PER_MPS;
}

export function altitude(meters: number | null, system: UnitSystem): Quantity {
  if (meters === null) return quantity(null, altitudeUnit(system));
  // Altitudes are reported in 25 ft steps at best; round to a readable step.
  return quantity(convertAltitude(meters, system), altitudeUnit(system), system === 'metric' ? 5 : 25);
}

export function speed(mps: number | null, system: UnitSystem): Quantity {
  if (mps === null) return quantity(null, speedUnit(system));
  return quantity(convertSpeed(mps, system), speedUnit(system));
}

export function verticalRate(mps: number | null, system: UnitSystem): Quantity {
  const unit = verticalRateUnit(system);
  if (mps === null || !Number.isFinite(mps)) return { value: null, text: NOT_REPORTED, unit };
  if (system === 'metric') {
    const v = Math.round(mps * 10) / 10;
    const safe = Object.is(v, -0) ? 0 : v;
    const sign = safe > 0 ? '+' : '';
    return { value: safe, text: `${sign}${oneDecimal.format(safe)}`, unit };
  }
  const fpm = Math.round((mps * FPM_PER_MPS) / 50) * 50;
  const safe = Object.is(fpm, -0) ? 0 : fpm;
  const sign = safe > 0 ? '+' : '';
  return { value: safe, text: `${sign}${formatInteger(safe)}`, unit };
}

export function withUnit(q: Quantity): string {
  return q.value === null ? NOT_REPORTED : `${q.text} ${q.unit}`;
}

/** "274° W" style heading text, zero-padded to three digits like a compass. */
export function formatHeading(deg: number | null): string {
  if (deg === null || !Number.isFinite(deg)) return NOT_REPORTED;
  const rounded = Math.round(normalizeBearing(deg)) % 360;
  return `${String(rounded).padStart(3, '0')}° ${cardinalDirection(rounded)}`;
}

export function formatHeadingDegrees(deg: number | null): string {
  if (deg === null || !Number.isFinite(deg)) return NOT_REPORTED;
  const rounded = Math.round(normalizeBearing(deg)) % 360;
  return `${String(rounded).padStart(3, '0')}°`;
}

export function formatLatitude(lat: number | null): string {
  if (lat === null || !Number.isFinite(lat)) return NOT_REPORTED;
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}`;
}

export function formatLongitude(lon: number | null): string {
  if (lon === null || !Number.isFinite(lon)) return NOT_REPORTED;
  return `${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
}

/** Distance for "nearby" lists: nautical miles for aviation, else km / mi. */
export function distance(meters: number, system: UnitSystem): Quantity {
  if (system === 'metric') return quantity(meters / 1000, 'km');
  if (system === 'imperial') return quantity(meters / 1609.344, 'mi');
  return quantity(meters / 1852, 'NM');
}

/** "12 s ago", "4 min ago", "3 h ago". Input is a duration in seconds. */
export function formatAge(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return NOT_REPORTED;
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86_400)} d ago`;
}

/** "1 h 42 min" for flight durations. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds / 60));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return `${h} h ${String(m).padStart(2, '0')} min`;
}

const utcTime = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
  timeZone: 'UTC',
});

const utcShortTime = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'UTC',
});

const utcDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const utcDayMonth = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** "14:32:07Z": Zulu time, as aviation writes UTC. Input is unix seconds. */
export function formatZulu(unixSeconds: number): string {
  return `${utcTime.format(new Date(unixSeconds * 1000))}Z`;
}

export function formatZuluShort(unixSeconds: number): string {
  return `${utcShortTime.format(new Date(unixSeconds * 1000))}Z`;
}

// No `timeZone` option: resolves to the browser's own timezone, which is a
// more reliable (and privacy-friendlier) way to show "local time" than an
// IP-geolocation lookup — it needs no external service, works instantly, and
// isn't thrown off by VPNs or imprecise IP-to-location databases.
const localTime = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** The visitor's own local time, e.g. "9:32:07 PM" in their system locale/timezone. */
export function formatLocalTime(unixSeconds: number): string {
  return localTime.format(new Date(unixSeconds * 1000));
}

export function formatUtcDate(unixSeconds: number): string {
  return utcDate.format(new Date(unixSeconds * 1000));
}

export function formatUtcDayMonth(unixSeconds: number): string {
  return utcDayMonth.format(new Date(unixSeconds * 1000));
}
