import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_COOLDOWN_MS,
  evaluateAircraftAlert,
  evaluateAirportAlert,
  evaluateProximityAlert,
} from '../src/lib/notifications/evaluateAlerts';
import type { Aircraft } from '../src/lib/types';
import type { UserLocation, WatchAlert } from '../src/lib/notifications/types';

const NOW = Date.parse('2026-06-01T12:00:00.000Z');

function aircraft(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    icao24: 'abc123',
    callsign: 'TEST123',
    originCountry: 'Testland',
    timePosition: NOW / 1000,
    lastContact: NOW / 1000,
    longitude: 10,
    latitude: 50,
    baroAltitude: 1000,
    geoAltitude: 1000,
    onGround: false,
    velocity: 200,
    trueTrack: 90,
    verticalRate: 0,
    squawk: null,
    spi: false,
    positionSource: 'ADS-B',
    category: null,
    simulated: false,
    ...overrides,
  };
}

function aircraftAlert(overrides: Partial<WatchAlert> = {}): WatchAlert {
  return {
    id: 'alert-1',
    userId: 'user-1',
    targetType: 'aircraft',
    targetIdentifier: 'abc123',
    targetName: null,
    enabled: true,
    alertConditions: { becomesActive: true },
    lastTriggeredAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('evaluateAircraftAlert', () => {
  it('fires becomesActive when the aircraft is present in the snapshot', () => {
    const map = new Map([['abc123', aircraft()]]);
    const decision = evaluateAircraftAlert(aircraftAlert({ alertConditions: { becomesActive: true } }), map, NOW);
    assert.equal(decision?.notificationType, 'aircraft_active');
  });

  it('does not fire becomesActive when the aircraft is absent', () => {
    const decision = evaluateAircraftAlert(aircraftAlert({ alertConditions: { becomesActive: true } }), new Map(), NOW);
    assert.equal(decision, null);
  });

  it('fires becomesInactive when the aircraft is absent', () => {
    const decision = evaluateAircraftAlert(aircraftAlert({ alertConditions: { becomesInactive: true } }), new Map(), NOW);
    assert.equal(decision?.notificationType, 'aircraft_inactive');
  });

  it('does not fire within the cooldown window even when the condition matches', () => {
    const map = new Map([['abc123', aircraft()]]);
    const recentlyTriggered = new Date(NOW - DEFAULT_COOLDOWN_MS / 2).toISOString();
    const decision = evaluateAircraftAlert(
      aircraftAlert({ alertConditions: { becomesActive: true }, lastTriggeredAt: recentlyTriggered }),
      map,
      NOW,
    );
    assert.equal(decision, null);
  });

  it('fires again once the cooldown window has passed', () => {
    const map = new Map([['abc123', aircraft()]]);
    const longAgo = new Date(NOW - DEFAULT_COOLDOWN_MS - 1000).toISOString();
    const decision = evaluateAircraftAlert(
      aircraftAlert({ alertConditions: { becomesActive: true }, lastTriggeredAt: longAgo }),
      map,
      NOW,
    );
    assert.equal(decision?.notificationType, 'aircraft_active');
  });
});

function airportAlert(overrides: Partial<WatchAlert> = {}): WatchAlert {
  return {
    id: 'alert-2',
    userId: 'user-1',
    targetType: 'airport',
    targetIdentifier: 'EGLL',
    targetName: 'Heathrow',
    enabled: true,
    alertConditions: { activityNearby: true },
    lastTriggeredAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const HEATHROW = { lat: 51.47, lon: -0.4543 };

describe('evaluateAirportAlert', () => {
  it('fires activityNearby when an aircraft is within range', () => {
    const nearby = aircraft({ latitude: 51.47, longitude: -0.46 });
    const decision = evaluateAirportAlert(airportAlert(), [nearby], () => HEATHROW, NOW);
    assert.equal(decision?.notificationType, 'airport_activity');
  });

  it('does not fire when every aircraft is out of range', () => {
    const farAway = aircraft({ latitude: 10, longitude: 10 });
    const decision = evaluateAirportAlert(airportAlert(), [farAway], () => HEATHROW, NOW);
    assert.equal(decision, null);
  });

  it('does not fire when the airport has no known coordinates', () => {
    const nearby = aircraft({ latitude: 51.47, longitude: -0.46 });
    const decision = evaluateAirportAlert(airportAlert(), [nearby], () => null, NOW);
    assert.equal(decision, null);
  });

  it('never fires departuresArrivals (no reliable signal available)', () => {
    const nearby = aircraft({ latitude: 51.47, longitude: -0.46, onGround: true });
    const decision = evaluateAirportAlert(
      airportAlert({ alertConditions: { departuresArrivals: true } }),
      [nearby],
      () => HEATHROW,
      NOW,
    );
    assert.equal(decision, null);
  });
});

function userLocation(overrides: Partial<UserLocation> = {}): UserLocation {
  return {
    userId: 'user-1',
    latitude: 51.47,
    longitude: -0.4543,
    accuracyMeters: 50,
    lastTriggeredAt: null,
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('evaluateProximityAlert', () => {
  it('fires when an aircraft is within 10km of the last known location', () => {
    const nearby = aircraft({ latitude: 51.47, longitude: -0.46 });
    const decision = evaluateProximityAlert(userLocation(), [nearby], NOW);
    assert.equal(decision?.notificationType, 'proximity_activity');
  });

  it('does not fire when every aircraft is more than 10km away', () => {
    const farAway = aircraft({ latitude: 10, longitude: 10 });
    const decision = evaluateProximityAlert(userLocation(), [farAway], NOW);
    assert.equal(decision, null);
  });

  it('ignores simulated aircraft', () => {
    const nearby = aircraft({ latitude: 51.47, longitude: -0.46, simulated: true });
    const decision = evaluateProximityAlert(userLocation(), [nearby], NOW);
    assert.equal(decision, null);
  });

  it('does not fire within the cooldown window', () => {
    const nearby = aircraft({ latitude: 51.47, longitude: -0.46 });
    const recentlyTriggered = new Date(NOW - DEFAULT_COOLDOWN_MS / 2).toISOString();
    const decision = evaluateProximityAlert(userLocation({ lastTriggeredAt: recentlyTriggered }), [nearby], NOW);
    assert.equal(decision, null);
  });

  it('fires again once the cooldown window has passed', () => {
    const nearby = aircraft({ latitude: 51.47, longitude: -0.46 });
    const longAgo = new Date(NOW - DEFAULT_COOLDOWN_MS - 1000).toISOString();
    const decision = evaluateProximityAlert(userLocation({ lastTriggeredAt: longAgo }), [nearby], NOW);
    assert.equal(decision?.notificationType, 'proximity_activity');
  });
});
