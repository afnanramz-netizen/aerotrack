import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseFlightsResponse,
  parseStateVector,
  parseStatesResponse,
  parseTrackResponse,
} from '../src/lib/opensky/parse';
import { decodeAircraft, encodeAircraft, isWireRow } from '../src/lib/wire';
import { stateRow } from './helpers';

describe('parseStateVector', () => {
  it('maps the documented field order', () => {
    const a = parseStateVector(stateRow());
    assert.ok(a);
    assert.equal(a.icao24, '4b1814');
    assert.equal(a.callsign, 'SWR8LX', 'callsign padding is trimmed');
    assert.equal(a.originCountry, 'Switzerland');
    assert.equal(a.longitude, 8.5492);
    assert.equal(a.latitude, 47.4647);
    assert.equal(a.baroAltitude, 10_972.8);
    assert.equal(a.geoAltitude, 11_200.1);
    assert.equal(a.onGround, false);
    assert.equal(a.velocity, 231.5);
    assert.equal(a.trueTrack, 274.2);
    assert.equal(a.squawk, '1000');
    assert.equal(a.positionSource, 'ADS-B');
    assert.equal(a.category, 4);
    assert.equal(a.simulated, false);
  });

  it('keeps missing values as null instead of inventing them', () => {
    const a = parseStateVector(stateRow({ 1: '        ', 5: null, 6: null, 7: null, 9: null, 10: null, 14: null }));
    assert.ok(a);
    assert.equal(a.callsign, null);
    assert.equal(a.longitude, null);
    assert.equal(a.latitude, null);
    assert.equal(a.baroAltitude, null);
    assert.equal(a.velocity, null);
    assert.equal(a.trueTrack, null);
    assert.equal(a.squawk, null);
  });

  it('drops a position when only one coordinate is usable', () => {
    const a = parseStateVector(stateRow({ 6: 123 }));
    assert.ok(a);
    assert.equal(a.latitude, null);
    assert.equal(a.longitude, null);
  });

  it('rejects rows without a valid ICAO address or contact time', () => {
    assert.equal(parseStateVector(stateRow({ 0: 'not-hex' })), null);
    assert.equal(parseStateVector(stateRow({ 0: null })), null);
    assert.equal(parseStateVector(stateRow({ 4: null })), null);
    assert.equal(parseStateVector(['4b1814']), null);
    assert.equal(parseStateVector('nope'), null);
  });

  it('normalises the address to lowercase and the track into 0..360', () => {
    const a = parseStateVector(stateRow({ 0: '4B1814', 10: -90 }));
    assert.ok(a);
    assert.equal(a.icao24, '4b1814');
    assert.equal(a.trueTrack, 270);
  });
});

describe('parseStatesResponse', () => {
  it('handles "states: null" as an empty sky', () => {
    assert.deepEqual(parseStatesResponse({ time: 1_700_000_000, states: null }), {
      time: 1_700_000_000,
      aircraft: [],
      rejected: 0,
    });
  });

  it('counts malformed and duplicate rows as rejected', () => {
    const parsed = parseStatesResponse({
      time: 1_700_000_000,
      states: [stateRow(), stateRow(), stateRow({ 0: 'zzzzzz' }), stateRow({ 0: 'a0b1c2' })],
    });
    assert.equal(parsed.aircraft.length, 2);
    assert.equal(parsed.rejected, 2);
  });

  it('throws on a body that is not a states response', () => {
    assert.throws(() => parseStatesResponse(null));
    assert.throws(() => parseStatesResponse({ states: [] }));
    assert.throws(() => parseStatesResponse({ time: 1, states: 'x' }));
  });
});

describe('parseTrackResponse', () => {
  it('parses and orders waypoints', () => {
    const track = parseTrackResponse({
      icao24: '4B1814',
      callsign: 'SWR8LX ',
      startTime: 100,
      endTime: 300,
      path: [
        [300, 47.5, 8.6, 9000, 270, false],
        [100, 47.4, 8.5, 0, 280, true],
        ['bad'],
        [200, 999, 8.5, 5000, 275, false],
      ],
    });
    assert.ok(track);
    assert.equal(track.icao24, '4b1814');
    assert.equal(track.callsign, 'SWR8LX');
    assert.equal(track.path.length, 2);
    assert.deepEqual(
      track.path.map((p) => p.time),
      [100, 300],
    );
    assert.equal(track.path[0]?.onGround, true);
  });

  it('returns null when there is no usable path', () => {
    assert.equal(parseTrackResponse({ icao24: '4b1814', path: [] }), null);
    assert.equal(parseTrackResponse(null), null);
  });
});

describe('parseFlightsResponse', () => {
  it('keeps valid flights and tolerates missing airports', () => {
    const flights = parseFlightsResponse([
      { icao24: '4b1814', firstSeen: 1, lastSeen: 2, estDepartureAirport: 'lszh', estArrivalAirport: null, callsign: 'SWR8LX ' },
      { icao24: '4b1814' },
      'junk',
    ]);
    assert.equal(flights.length, 1);
    assert.equal(flights[0]?.estDepartureAirport, 'LSZH');
    assert.equal(flights[0]?.estArrivalAirport, null);
    assert.equal(flights[0]?.callsign, 'SWR8LX');
  });

  it('treats a non-array body as no flights', () => {
    assert.deepEqual(parseFlightsResponse({}), []);
  });
});

describe('wire format', () => {
  it('round-trips an aircraft', () => {
    const original = parseStateVector(stateRow());
    assert.ok(original);
    const row = encodeAircraft(original);
    assert.ok(isWireRow(row));
    const decoded = decodeAircraft(JSON.parse(JSON.stringify(row)));
    assert.deepEqual(decoded, { ...original, velocity: 231.5, baroAltitude: 10_972.8 });
  });

  it('rejects rows of the wrong shape', () => {
    assert.equal(isWireRow(['abc']), false);
    assert.equal(isWireRow(null), false);
  });
});
