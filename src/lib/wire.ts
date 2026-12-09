import { positionSourceFromCode, positionSourceToCode } from './opensky/parse';
import type { Aircraft, WireRow } from './types';

/**
 * Compact wire format for traffic snapshots. A global snapshot can hold
 * 10,000+ aircraft, so rows travel as positional arrays (about half the
 * size of keyed objects) and are expanded again in the browser.
 */

function round(value: number | null, decimals: number): number | null {
  if (value === null) return null;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function encodeAircraft(a: Aircraft): WireRow {
  return [
    a.icao24,
    a.callsign,
    a.originCountry,
    a.timePosition,
    a.lastContact,
    round(a.longitude, 5),
    round(a.latitude, 5),
    round(a.baroAltitude, 1),
    a.onGround ? 1 : 0,
    round(a.velocity, 2),
    round(a.trueTrack, 1),
    round(a.verticalRate, 2),
    round(a.geoAltitude, 1),
    a.squawk,
    a.spi ? 1 : 0,
    positionSourceToCode(a.positionSource),
    a.category,
  ];
}

export function decodeAircraft(row: WireRow): Aircraft {
  return {
    icao24: row[0],
    callsign: row[1],
    originCountry: row[2],
    timePosition: row[3],
    lastContact: row[4],
    longitude: row[5],
    latitude: row[6],
    baroAltitude: row[7],
    onGround: row[8] === 1,
    velocity: row[9],
    trueTrack: row[10],
    verticalRate: row[11],
    geoAltitude: row[12],
    squawk: row[13],
    spi: row[14] === 1,
    positionSource: positionSourceFromCode(row[15]),
    category: row[16],
    simulated: false,
  };
}

/** Light structural check before trusting a row that came over the network. */
export function isWireRow(value: unknown): value is WireRow {
  return (
    Array.isArray(value) &&
    value.length === 17 &&
    typeof value[0] === 'string' &&
    typeof value[2] === 'string' &&
    typeof value[4] === 'number'
  );
}
