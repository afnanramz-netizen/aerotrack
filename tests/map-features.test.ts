import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  aircraftIcon,
  buildAircraftFeatures,
  buildAirportFeatures,
  buildTrackFeature,
  displayPosition,
  ICONS,
  secondsSincePosition,
  unwrapLongitudes,
} from '../src/lib/map-features';
import {
  DEFAULT_PREFERENCES,
  preferencesFromRow,
  preferencesToRow,
  sanitizePreferences,
} from '../src/lib/preferences';
import {
  parseAirportIcao,
  parseBBoxParams,
  parseIcao24,
  parseIcao24List,
  parseSearchQuery,
  safeRedirectPath,
} from '../src/lib/validation';
import { makeAircraft } from './helpers';

const TIMING = { snapshotTime: 1_700_000_010, snapshotClientMs: 5_000_000 };
const OPTIONS = { colorMode: 'altitude', showGroundTraffic: true, smoothMotion: true } as const;

describe('map features', () => {
  it('picks marker icons from flight state', () => {
    assert.equal(aircraftIcon(makeAircraft({ baroAltitude: 10_972.8 }), 'altitude'), ICONS.band(3));
    assert.equal(aircraftIcon(makeAircraft({ baroAltitude: 10_972.8 }), 'uniform'), ICONS.uniform);
    assert.equal(aircraftIcon(makeAircraft({ onGround: true }), 'uniform'), ICONS.ground);
    assert.equal(aircraftIcon(makeAircraft({ baroAltitude: null, geoAltitude: null }), 'altitude'), ICONS.unknown);
    assert.equal(aircraftIcon(makeAircraft({ trueTrack: null }), 'altitude'), ICONS.noHeading);
    assert.equal(aircraftIcon(makeAircraft({ simulated: true }), 'altitude'), ICONS.simulated);
  });

  it('measures time since the last position report on the local clock', () => {
    const a = makeAircraft({ timePosition: 1_700_000_000 });
    assert.equal(secondsSincePosition(a, TIMING, 5_000_000), 10);
    assert.equal(secondsSincePosition(a, TIMING, 5_004_000), 14);
    assert.equal(secondsSincePosition(a, null, 5_004_000), null);
    assert.equal(secondsSincePosition(makeAircraft({ timePosition: null }), TIMING, 5_000_000), null);
  });

  it('extrapolates only when smooth motion is on', () => {
    const a = makeAircraft({ latitude: 50, longitude: 10, velocity: 250, trueTrack: 90, timePosition: 1_700_000_000 });
    const moved = displayPosition(a, TIMING, 5_000_000, true);
    assert.ok(moved && moved[0] > 10, 'moved east');
    assert.deepEqual(displayPosition(a, TIMING, 5_000_000, false), [10, 50]);
    assert.deepEqual(displayPosition({ ...a, simulated: true }, TIMING, 5_000_000, true), [10, 50]);
    assert.equal(displayPosition(makeAircraft({ latitude: null, longitude: null }), TIMING, 5_000_000, true), null);
  });

  it('builds point features and applies the ground filter', () => {
    const fleet = [
      makeAircraft({ icao24: 'aaaaaa', callsign: 'DLH400', baroAltitude: 11_000, trueTrack: 271 }),
      makeAircraft({ icao24: 'bbbbbb', callsign: null, onGround: true, trueTrack: 90 }),
      makeAircraft({ icao24: 'cccccc', latitude: null, longitude: null }),
    ];
    const all = buildAircraftFeatures(fleet, OPTIONS, null, 0);
    assert.equal(all.features.length, 2, 'aircraft without a position are not drawn');
    assert.deepEqual(all.features[0]?.properties, {
      id: 'aaaaaa',
      label: 'DLH400',
      heading: 271,
      icon: ICONS.band(3),
      sort: 11_000,
    });
    assert.equal(all.features[1]?.properties.label, 'BBBBBB');
    assert.equal(all.features[1]?.properties.sort, -1);

    const airborne = buildAircraftFeatures(fleet, { ...OPTIONS, showGroundTraffic: false }, null, 0);
    assert.deepEqual(
      airborne.features.map((f) => f.properties.id),
      ['aaaaaa'],
    );
  });

  it('keeps track lines continuous across the antimeridian', () => {
    assert.deepEqual(
      unwrapLongitudes([
        [178, 10],
        [-179, 11],
        [-177, 12],
      ]),
      [
        [178, 10],
        [181, 11],
        [183, 12],
      ],
    );
    assert.deepEqual(
      unwrapLongitudes([
        [-178, 0],
        [179, 0],
      ]),
      [
        [-178, 0],
        [-181, 0],
      ],
    );
  });

  it('builds a track line ending at the current position', () => {
    const track = {
      icao24: 'aaaaaa',
      callsign: 'DLH400',
      startTime: 1,
      endTime: 3,
      path: [
        { time: 1, latitude: 50, longitude: 8, baroAltitude: 0, trueTrack: 90, onGround: true },
        { time: 2, latitude: 50.5, longitude: 9, baroAltitude: 3000, trueTrack: 90, onGround: false },
      ],
    };
    const line = buildTrackFeature(track, [10, 51]);
    assert.deepEqual(line.features[0]?.geometry.coordinates, [
      [8, 50],
      [9, 50.5],
      [10, 51],
    ]);
    assert.equal(buildTrackFeature(null, [10, 51]).features.length, 0);
    assert.equal(buildTrackFeature({ ...track, path: track.path.slice(0, 1) }, null).features.length, 0);
  });

  it('labels airports with their IATA code when they have one', () => {
    const features = buildAirportFeatures([
      { icao: 'EGLL', iata: 'LHR', name: 'Heathrow', city: 'London', country: 'GB', latitude: 51.47, longitude: -0.46, elevationFt: 83, type: 'large_airport' },
      { icao: 'EGXX', iata: null, name: 'No IATA', city: null, country: 'GB', latitude: 52, longitude: -1, elevationFt: null, type: 'small_airport' },
    ]);
    assert.deepEqual(
      features.features.map((f) => f.properties.label),
      ['LHR', 'EGXX'],
    );
    assert.deepEqual(features.features[0]?.geometry.coordinates, [-0.46, 51.47]);
  });
});

describe('request validation', () => {
  const params = (query: string) => new URLSearchParams(query);

  it('parses bounding boxes', () => {
    assert.deepEqual(parseBBoxParams(params('')), { ok: true, value: null });
    assert.deepEqual(parseBBoxParams(params('lamin=45&lomin=5&lamax=48&lomax=10')), {
      ok: true,
      value: { lamin: 45, lomin: 5, lamax: 48, lomax: 10 },
    });
    assert.equal(parseBBoxParams(params('lamin=45&lomin=5')).ok, false, 'partial box');
    assert.equal(parseBBoxParams(params('lamin=48&lomin=5&lamax=45&lomax=10')).ok, false, 'inverted');
    assert.equal(parseBBoxParams(params('lamin=abc&lomin=5&lamax=48&lomax=10')).ok, false, 'not a number');
    assert.equal(parseBBoxParams(params('lamin=&lomin=5&lamax=48&lomax=10')).ok, false, 'empty value');
    assert.equal(parseBBoxParams(params('lamin=45&lomin=5&lamax=148&lomax=10')).ok, false, 'out of range');
  });

  it('parses identifiers', () => {
    assert.deepEqual(parseIcao24(' 4B1814 '), { ok: true, value: '4b1814' });
    assert.equal(parseIcao24('sim001').ok, false);
    assert.equal(parseIcao24("4b1814'; drop table").ok, false);
    assert.deepEqual(parseIcao24List('4b1814, 3C6444,4b1814'), { ok: true, value: ['4b1814', '3c6444'] });
    assert.equal(parseIcao24List('').ok, false);
    assert.equal(parseIcao24List('4b1814,nope').ok, false);
    assert.equal(parseIcao24List(Array.from({ length: 51 }, () => '4b1814').join(',')).ok, false);
    assert.deepEqual(parseAirportIcao('egll'), { ok: true, value: 'EGLL' });
    assert.equal(parseAirportIcao('../x').ok, false);
    assert.deepEqual(parseSearchQuery('  dlh  '), { ok: true, value: 'dlh' });
    assert.equal(parseSearchQuery('   ').ok, false);
    assert.equal(parseSearchQuery('x'.repeat(41)).ok, false);
  });

  it('only allows same-site redirect targets', () => {
    assert.equal(safeRedirectPath('/saved'), '/saved');
    assert.equal(safeRedirectPath('/?flight=4b1814'), '/?flight=4b1814');
    assert.equal(safeRedirectPath('https://evil.example'), '/');
    assert.equal(safeRedirectPath('//evil.example'), '/');
    assert.equal(safeRedirectPath('/\\evil.example'), '/');
    assert.equal(safeRedirectPath('/go?to=https://evil.example'), '/');
    assert.equal(safeRedirectPath(null, '/saved'), '/saved');
  });
});

describe('preferences', () => {
  it('falls back to defaults for missing or invalid fields', () => {
    assert.deepEqual(sanitizePreferences(null), DEFAULT_PREFERENCES);
    assert.deepEqual(
      sanitizePreferences({ units: 'furlongs', refreshSeconds: 7, showGroundTraffic: 'yes', projection: 'mercator' }),
      { ...DEFAULT_PREFERENCES, projection: 'mercator' },
    );
    assert.equal(sanitizePreferences({ refreshSeconds: 0 }).refreshSeconds, 0);
  });

  it('round-trips through the database row shape', () => {
    const prefs = { ...DEFAULT_PREFERENCES, units: 'metric', refreshSeconds: 60, showLabels: false } as const;
    const row = preferencesToRow(prefs);
    assert.equal(row.refresh_seconds, 60);
    assert.equal(row.show_labels, false);
    assert.deepEqual(preferencesFromRow(row), prefs);
    assert.deepEqual(preferencesFromRow({ units: 'nonsense' }), DEFAULT_PREFERENCES);
  });
});
