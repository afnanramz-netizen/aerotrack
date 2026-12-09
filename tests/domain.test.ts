import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  categoryLabel,
  displayCallsign,
  hasCategoryInfo,
  isAirportIcao,
  isIcao24,
  markerBand,
  squawkMeaning,
} from '../src/lib/aircraft-meta';
import { buildAirportIndex, getAirportByIcao, getAirportIndexInfo, getMajorAirports, searchAirports } from '../src/lib/airports';
import { mergeAircraftResults, searchAircraft } from '../src/lib/search';
import { generateSimulatedAircraft, isSimulatedId } from '../src/lib/simulation';
import { computeTrafficStats, median } from '../src/lib/stats';
import rawAirports from '../src/data/airports.json';
import { makeAircraft } from './helpers';

describe('aircraft metadata', () => {
  it('labels emitter categories and ignores "no information" codes', () => {
    assert.equal(categoryLabel(6), 'Heavy (over 300,000 lb)');
    assert.equal(hasCategoryInfo(0), false);
    assert.equal(hasCategoryInfo(1), false);
    assert.equal(hasCategoryInfo(13), false);
    assert.equal(hasCategoryInfo(null), false);
    assert.equal(hasCategoryInfo(8), true);
  });

  it('recognises only the reserved emergency transponder codes', () => {
    assert.equal(squawkMeaning('7700')?.label, 'General emergency');
    assert.equal(squawkMeaning('7600')?.emergency, true);
    assert.equal(squawkMeaning('1200'), null);
    assert.equal(squawkMeaning(null), null);
  });

  it('validates identifiers', () => {
    assert.equal(isIcao24('4b1814'), true);
    assert.equal(isIcao24('4B1814'), false);
    assert.equal(isIcao24('sim001'), false);
    assert.equal(isAirportIcao('EGLL'), true);
    assert.equal(isAirportIcao('egll'), false);
    assert.equal(displayCallsign({ callsign: null, icao24: '4b1814' }), '4B1814');
  });

  it('assigns altitude bands in feet', () => {
    assert.equal(markerBand({ onGround: true, baroAltitude: 5000, geoAltitude: null }), 'ground');
    assert.equal(markerBand({ onGround: false, baroAltitude: null, geoAltitude: null }), 'unknown');
    assert.equal(markerBand({ onGround: false, baroAltitude: 1500, geoAltitude: null }), 0);
    assert.equal(markerBand({ onGround: false, baroAltitude: 3048, geoAltitude: null }), 1);
    assert.equal(markerBand({ onGround: false, baroAltitude: null, geoAltitude: 10_972.8 }), 3);
    assert.equal(markerBand({ onGround: false, baroAltitude: 13_000, geoAltitude: null }), 4);
  });
});

describe('traffic statistics', () => {
  const fleet = [
    makeAircraft({ icao24: 'a00001', originCountry: 'Germany', baroAltitude: 10_972.8, velocity: 240, verticalRate: 0 }),
    makeAircraft({ icao24: 'a00002', originCountry: 'Germany', baroAltitude: 1_524, velocity: 100, verticalRate: 8, category: 4 }),
    makeAircraft({ icao24: 'a00003', originCountry: 'France', baroAltitude: 6_096, velocity: 200, verticalRate: -6, squawk: '7700' }),
    makeAircraft({ icao24: 'a00004', originCountry: 'France', onGround: true, velocity: 5, baroAltitude: null }),
    makeAircraft({ icao24: 'a00005', originCountry: 'India', baroAltitude: null, velocity: null, verticalRate: null, latitude: null, longitude: null, positionSource: 'MLAT' }),
  ];
  const stats = computeTrafficStats(fleet);

  it('counts totals and flight phases', () => {
    assert.equal(stats.total, 5);
    assert.equal(stats.airborne, 4);
    assert.equal(stats.onGround, 1);
    assert.equal(stats.withoutPosition, 1);
    assert.equal(stats.countries, 3);
    assert.deepEqual(stats.verticalState, { climbing: 1, level: 1, descending: 1, unknown: 1 });
  });

  it('ranks countries and sources', () => {
    assert.deepEqual(stats.topCountries.slice(0, 2), [
      { label: 'France', count: 2 },
      { label: 'Germany', count: 2 },
    ]);
    assert.deepEqual(stats.positionSources, [
      { label: 'ADS-B', count: 4 },
      { label: 'MLAT', count: 1 },
    ]);
    assert.deepEqual(stats.categories, [{ label: 'Large', count: 1 }]);
    assert.equal(stats.uncategorized, 4);
  });

  it('bins altitude and speed for airborne aircraft only', () => {
    assert.equal(stats.altitudeBinsFt.reduce((sum, b) => sum + b.count, 0), 3);
    assert.equal(stats.altitudeBinsFt[1]?.count, 1, '5,000 ft lands in the 5,000-10,000 bin');
    assert.equal(stats.altitudeBinsFt[4]?.count, 1, '20,000 ft');
    assert.equal(stats.altitudeBinsFt[7]?.count, 1, '36,000 ft');
    assert.equal(stats.altitudeBinsFt.at(-1)?.to, null, 'last bin is open-ended');
    assert.equal(stats.speedBinsKt.reduce((sum, b) => sum + b.count, 0), 3);
  });

  it('reports medians, extremes and emergency codes', () => {
    assert.equal(stats.medianAltitudeM, 6_096);
    assert.equal(stats.medianSpeedMps, 200);
    assert.equal(stats.highest[0]?.icao24, 'a00001');
    assert.equal(stats.fastest[0]?.icao24, 'a00001');
    assert.deepEqual(
      stats.emergencies.map((a) => a.icao24),
      ['a00003'],
    );
  });

  it('handles an empty sky', () => {
    const empty = computeTrafficStats([]);
    assert.equal(empty.total, 0);
    assert.equal(empty.medianAltitudeM, null);
    assert.deepEqual(empty.highest, []);
    assert.equal(median([]), null);
    assert.equal(median([1, 3]), 2);
  });
});

describe('flight search', () => {
  const fleet = [
    makeAircraft({ icao24: '4b1814', callsign: 'SWR8LX', originCountry: 'Switzerland' }),
    makeAircraft({ icao24: '3c6444', callsign: 'DLH400', originCountry: 'Germany' }),
    makeAircraft({ icao24: '3c6445', callsign: 'DLH40', originCountry: 'Germany', onGround: true }),
    makeAircraft({ icao24: 'a0dlh1', callsign: null, originCountry: 'United States' }),
  ];

  it('ranks exact and prefix matches first', () => {
    assert.deepEqual(
      searchAircraft(fleet, 'dlh40').map((a) => a.icao24),
      ['3c6445', '3c6444'],
    );
    assert.deepEqual(
      searchAircraft(fleet, ' DLH 400 ').map((a) => a.icao24),
      ['3c6444'],
    );
  });

  it('matches hex addresses and countries', () => {
    assert.deepEqual(
      searchAircraft(fleet, '4b18').map((a) => a.icao24),
      ['4b1814'],
    );
    assert.deepEqual(
      searchAircraft(fleet, 'germany').map((a) => a.icao24),
      ['3c6444', '3c6445'],
      'airborne aircraft first',
    );
    assert.deepEqual(searchAircraft(fleet, ''), []);
    assert.deepEqual(searchAircraft(fleet, 'zzz'), []);
  });

  it('merges result lists without duplicates', () => {
    const merged = mergeAircraftResults([[fleet[0]!, fleet[1]!], [fleet[1]!, fleet[2]!]], 10);
    assert.deepEqual(
      merged.map((a) => a.icao24),
      ['4b1814', '3c6444', '3c6445'],
    );
  });
});

describe('simulated traffic', () => {
  it('is deterministic and unmistakably labelled', () => {
    const a = generateSimulatedAircraft(1_700_000_000_000);
    const b = generateSimulatedAircraft(1_700_000_000_000);
    assert.deepEqual(a, b);
    assert.equal(a.length, 140);
    for (const aircraft of a) {
      assert.equal(aircraft.simulated, true);
      assert.equal(aircraft.originCountry, 'Simulated');
      assert.match(aircraft.callsign ?? '', /^SIM\d{3}$/);
      assert.equal(isIcao24(aircraft.icao24), false, 'can never collide with a real ICAO address');
      assert.equal(isSimulatedId(aircraft.icao24), true);
      assert.ok(aircraft.latitude !== null && Math.abs(aircraft.latitude) <= 90);
      assert.ok(aircraft.longitude !== null && Math.abs(aircraft.longitude) <= 180);
      assert.ok(aircraft.trueTrack !== null && aircraft.trueTrack >= 0 && aircraft.trueTrack < 360);
      assert.ok((aircraft.baroAltitude ?? -1) >= 0);
    }
    assert.equal(new Set(a.map((x) => x.icao24)).size, a.length);
  });

  it('moves aircraft over time', () => {
    const before = generateSimulatedAircraft(1_700_000_000_000)[0];
    const after = generateSimulatedAircraft(1_700_000_060_000)[0];
    assert.ok(before && after);
    assert.notDeepEqual([before.latitude, before.longitude], [after.latitude, after.longitude]);
  });
});

describe('airport index', () => {
  it('ships a valid seed list', () => {
    const index = buildAirportIndex(rawAirports);
    assert.equal(index.airports.length, (rawAirports.airports as unknown[]).length, 'every seed row passes validation');
    assert.ok(index.airports.length >= 90);
    assert.equal(index.info.source, 'seed');
    assert.equal(new Set(index.airports.map((a) => a.icao)).size, index.airports.length);
    const iata = index.airports.map((a) => a.iata).filter((code) => code !== null);
    assert.equal(new Set(iata).size, iata.length, 'IATA codes are unique');
    assert.equal(getAirportIndexInfo().count, index.airports.length);
  });

  it('finds airports by code, city and name', () => {
    assert.equal(searchAirports('del')[0]?.icao, 'VIDP');
    assert.equal(searchAirports('EGLL')[0]?.iata, 'LHR');
    assert.equal(searchAirports('london').length, 2);
    assert.equal(searchAirports('heathrow')[0]?.icao, 'EGLL');
    assert.equal(searchAirports('são paulo')[0]?.icao, 'SBGR', 'accents are folded');
    assert.deepEqual(searchAirports(''), []);
    assert.deepEqual(searchAirports('qqqqqq'), []);
  });

  it('looks up by ICAO code case-insensitively', () => {
    assert.equal(getAirportByIcao('vidp')?.city, 'Delhi');
    assert.equal(getAirportByIcao('XXXX'), null);
    assert.ok(getMajorAirports(5).length === 5);
  });

  it('skips malformed rows', () => {
    const index = buildAirportIndex({
      source: 'ourairports',
      generatedAt: '2026-01-01T00:00:00.000Z',
      airports: [
        ['EGLL', 'LHR', 'Heathrow', 'London', 'GB', 51.47, -0.46, 83, 'L'],
        ['EGLL', 'LHR', 'Duplicate', 'London', 'GB', 51.47, -0.46, 83, 'L'],
        ['BAD', null, 'Bad code', null, 'GB', 1, 1, null, 'L'],
        ['EGKK', 'LGW', 'Gatwick', 'London', 'GB', 951, -0.19, null, 'L'],
        ['EGCC', 'MAN', 'Manchester', 'Manchester', 'GB', 53.35, -2.27, null, 'X'],
      ],
    });
    assert.equal(index.airports.length, 1);
    assert.deepEqual(index.info, { count: 1, source: 'ourairports', generatedAt: '2026-01-01T00:00:00.000Z' });
    assert.equal(index.airports[0]?.elevationFt, 83);
  });
});
