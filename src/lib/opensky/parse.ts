import type { Aircraft, FlightRecord, FlightTrack, PositionSource, TrackPoint } from '../types';

/**
 * Parsers for OpenSky REST responses. OpenSky returns state vectors as
 * positional arrays, so every field is validated before it is trusted:
 * a malformed row is dropped rather than rendered as a wrong aircraft.
 *
 * Field order follows the OpenSky REST documentation for /states/all.
 */

const POSITION_SOURCES: readonly PositionSource[] = ['ADS-B', 'ASTERIX', 'MLAT', 'FLARM'];

const ICAO24_PATTERN = /^[0-9a-f]{6}$/;

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function str(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function inRange(value: number | null, min: number, max: number): number | null {
  return value !== null && value >= min && value <= max ? value : null;
}

/** Brings a track into [0, 360) without disturbing values already in range. */
function normalizeTrack(track: number | null): number | null {
  if (track === null) return null;
  if (track >= 0 && track < 360) return track;
  return ((track % 360) + 360) % 360;
}

export function positionSourceFromCode(code: unknown): PositionSource {
  return typeof code === 'number' ? (POSITION_SOURCES[code] ?? 'UNKNOWN') : 'UNKNOWN';
}

export function positionSourceToCode(source: PositionSource): number {
  const index = POSITION_SOURCES.indexOf(source);
  return index === -1 ? -1 : index;
}

/** Parses one state vector row. Returns null when the row is unusable. */
export function parseStateVector(row: unknown): Aircraft | null {
  if (!Array.isArray(row) || row.length < 17) return null;

  const icao24 = str(row[0])?.toLowerCase() ?? null;
  if (icao24 === null || !ICAO24_PATTERN.test(icao24)) return null;

  const lastContact = num(row[4]);
  if (lastContact === null) return null;

  const longitude = inRange(num(row[5]), -180, 180);
  const latitude = inRange(num(row[6]), -90, 90);
  // A position is only meaningful with both coordinates.
  const hasPosition = longitude !== null && latitude !== null;

  const trueTrack = num(row[10]);
  const velocity = num(row[9]);
  const category = num(row[17]);

  return {
    icao24,
    callsign: str(row[1]),
    originCountry: str(row[2]) ?? 'Unknown',
    timePosition: num(row[3]),
    lastContact,
    longitude: hasPosition ? longitude : null,
    latitude: hasPosition ? latitude : null,
    baroAltitude: num(row[7]),
    onGround: row[8] === true,
    velocity: velocity !== null && velocity >= 0 ? velocity : null,
    trueTrack: normalizeTrack(trueTrack),
    verticalRate: num(row[11]),
    geoAltitude: num(row[13]),
    squawk: str(row[14]),
    spi: row[15] === true,
    positionSource: positionSourceFromCode(row[16]),
    category: category !== null && Number.isInteger(category) && category >= 0 ? category : null,
    simulated: false,
  };
}

export interface ParsedStates {
  time: number;
  aircraft: Aircraft[];
  /** Rows OpenSky sent that failed validation. */
  rejected: number;
}

/** Parses a /states/all body. `states` is null when no aircraft matched. */
export function parseStatesResponse(body: unknown): ParsedStates {
  if (typeof body !== 'object' || body === null) {
    throw new TypeError('OpenSky states response is not an object');
  }
  const { time, states } = body as { time?: unknown; states?: unknown };
  const parsedTime = num(time);
  if (parsedTime === null) {
    throw new TypeError('OpenSky states response has no valid "time"');
  }
  if (states === null || states === undefined) {
    return { time: parsedTime, aircraft: [], rejected: 0 };
  }
  if (!Array.isArray(states)) {
    throw new TypeError('OpenSky states response has an invalid "states" field');
  }

  const aircraft: Aircraft[] = [];
  const seen = new Set<string>();
  let rejected = 0;
  for (const row of states) {
    const parsed = parseStateVector(row);
    if (parsed === null || seen.has(parsed.icao24)) {
      rejected += 1;
      continue;
    }
    seen.add(parsed.icao24);
    aircraft.push(parsed);
  }
  return { time: parsedTime, aircraft, rejected };
}

/** Parses a /tracks/all body. Waypoints: [time, lat, lon, baro_alt, track, on_ground]. */
export function parseTrackResponse(body: unknown): FlightTrack | null {
  if (typeof body !== 'object' || body === null) return null;
  const raw = body as Record<string, unknown>;
  const icao24 = str(raw.icao24)?.toLowerCase() ?? null;
  if (icao24 === null || !Array.isArray(raw.path)) return null;

  const path: TrackPoint[] = [];
  for (const waypoint of raw.path) {
    if (!Array.isArray(waypoint)) continue;
    const time = num(waypoint[0]);
    const latitude = inRange(num(waypoint[1]), -90, 90);
    const longitude = inRange(num(waypoint[2]), -180, 180);
    if (time === null || latitude === null || longitude === null) continue;
    path.push({
      time,
      latitude,
      longitude,
      baroAltitude: num(waypoint[3]),
      trueTrack: num(waypoint[4]),
      onGround: waypoint[5] === true,
    });
  }
  if (path.length === 0) return null;
  path.sort((a, b) => a.time - b.time);

  const first = path[0];
  const last = path[path.length - 1];
  if (first === undefined || last === undefined) return null;

  return {
    icao24,
    // OpenSky has served this field under a misspelt key; accept both.
    callsign: str(raw.callsign) ?? str(raw.calllsign),
    startTime: num(raw.startTime) ?? first.time,
    endTime: num(raw.endTime) ?? last.time,
    path,
  };
}

/** Parses a /flights/* body (array of flight objects). */
export function parseFlightsResponse(body: unknown): FlightRecord[] {
  if (!Array.isArray(body)) return [];
  const flights: FlightRecord[] = [];
  for (const item of body) {
    if (typeof item !== 'object' || item === null) continue;
    const raw = item as Record<string, unknown>;
    const icao24 = str(raw.icao24)?.toLowerCase() ?? null;
    const firstSeen = num(raw.firstSeen);
    const lastSeen = num(raw.lastSeen);
    if (icao24 === null || firstSeen === null || lastSeen === null) continue;
    flights.push({
      icao24,
      callsign: str(raw.callsign),
      firstSeen,
      lastSeen,
      estDepartureAirport: str(raw.estDepartureAirport)?.toUpperCase() ?? null,
      estArrivalAirport: str(raw.estArrivalAirport)?.toUpperCase() ?? null,
    });
  }
  return flights;
}
