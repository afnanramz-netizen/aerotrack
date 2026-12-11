import { haversineMeters } from '../geo';
import type { Aircraft } from '../types';
import type { AircraftAlertConditions, AirportAlertConditions, UserLocation, WatchAlert } from './types';

/**
 * Pure evaluation logic for the watch-alert monitoring job. No I/O here —
 * everything needed is passed in, so this is trivially unit-testable and
 * never has to guess at "now".
 */

/** Minimum time between two notifications for the same watch. */
export const DEFAULT_COOLDOWN_MS = 30 * 60 * 1000;

/** Radius used for airport "activity nearby" detection. */
const AIRPORT_ACTIVITY_RADIUS_M = 20_000;

/** Radius used for "notify me when a flight is near me" proximity alerts. */
export const PROXIMITY_ALERT_RADIUS_M = 10_000;

export interface AlertDecision {
  notificationType: string;
  title: string;
  message: string;
  relatedIdentifier: string;
}

function inCooldown(lastTriggeredAt: string | null, nowMs: number): boolean {
  if (lastTriggeredAt === null) return false;
  const last = Date.parse(lastTriggeredAt);
  if (!Number.isFinite(last)) return false;
  return nowMs - last < DEFAULT_COOLDOWN_MS;
}

function targetLabel(alert: WatchAlert): string {
  return alert.targetName ?? alert.targetIdentifier.toUpperCase();
}

/**
 * Evaluates one aircraft watch against the current snapshot.
 *
 * `becomesInactive` is only meaningful when the caller is evaluating a
 * fresh (non-stale) snapshot — an upstream OpenSky failure must never be
 * read as "the aircraft went quiet". The cron route is responsible for
 * skipping evaluation entirely when the snapshot is stale; this function
 * assumes that has already been done.
 */
export function evaluateAircraftAlert(
  alert: WatchAlert,
  aircraftByIcao24: Map<string, Aircraft>,
  nowMs: number,
): AlertDecision | null {
  if (inCooldown(alert.lastTriggeredAt, nowMs)) return null;

  const conditions = alert.alertConditions as AircraftAlertConditions;
  const present = aircraftByIcao24.has(alert.targetIdentifier);
  const label = targetLabel(alert);

  // Fixed priority so one watch produces at most one notification per run.
  if (conditions.becomesActive && present) {
    return {
      notificationType: 'aircraft_active',
      title: 'Aircraft activity detected',
      message: `Your watched aircraft ${label} is now transmitting tracking data.`,
      relatedIdentifier: alert.targetIdentifier,
    };
  }
  if (conditions.appearsInArea && present) {
    // We only have global tracking today, not a geofenced "area" concept,
    // so this is the same presence signal as becomesActive, under a
    // different label, until per-area tracking exists.
    return {
      notificationType: 'aircraft_in_area',
      title: 'Aircraft activity detected',
      message: `Your watched aircraft ${label} appeared in the available tracking area.`,
      relatedIdentifier: alert.targetIdentifier,
    };
  }
  if (conditions.becomesInactive && !present) {
    return {
      notificationType: 'aircraft_inactive',
      title: 'Aircraft went quiet',
      message: `Your watched aircraft ${label} has stopped transmitting tracking data.`,
      relatedIdentifier: alert.targetIdentifier,
    };
  }
  return null;
}

/**
 * Evaluates one airport watch against the current snapshot.
 *
 * `departuresArrivals` is accepted in the UI for forward-compatibility but
 * never fires: OpenSky state vectors give no ground-truth departure or
 * arrival event, only aircraft positions, so we refuse to fabricate one.
 * Only proximity-based "activity nearby" detection is implemented.
 */
export function evaluateAirportAlert(
  alert: WatchAlert,
  aircraftList: Aircraft[],
  airportCoords: (code: string) => { lat: number; lon: number } | null,
  nowMs: number,
): AlertDecision | null {
  if (inCooldown(alert.lastTriggeredAt, nowMs)) return null;

  const conditions = alert.alertConditions as AirportAlertConditions;
  if (!conditions.activityNearby) return null;

  const coords = airportCoords(alert.targetIdentifier);
  if (coords === null) return null;

  const nearby = aircraftList.some(
    (aircraft) =>
      !aircraft.simulated &&
      aircraft.latitude !== null &&
      aircraft.longitude !== null &&
      haversineMeters(coords.lat, coords.lon, aircraft.latitude, aircraft.longitude) <= AIRPORT_ACTIVITY_RADIUS_M,
  );
  if (!nearby) return null;

  return {
    notificationType: 'airport_activity',
    title: 'Airport activity detected',
    message: `New aircraft activity was detected near your watched airport ${targetLabel(alert)}.`,
    relatedIdentifier: alert.targetIdentifier,
  };
}

/**
 * Evaluates "notify me when a flight is near me" against the user's last
 * known device location. There is no true background location access from a
 * website, so `location` may be stale if the user hasn't had ARCTIC GLASS open
 * recently — that is an accepted, documented limitation, not a bug.
 */
export function evaluateProximityAlert(location: UserLocation, aircraftList: Aircraft[], nowMs: number): AlertDecision | null {
  if (inCooldown(location.lastTriggeredAt, nowMs)) return null;

  const nearby = aircraftList.find(
    (aircraft) =>
      !aircraft.simulated &&
      aircraft.latitude !== null &&
      aircraft.longitude !== null &&
      haversineMeters(location.latitude, location.longitude, aircraft.latitude, aircraft.longitude) <=
        PROXIMITY_ALERT_RADIUS_M,
  );
  if (nearby === undefined) return null;

  const label = nearby.callsign?.trim() || nearby.icao24.toUpperCase();
  return {
    notificationType: 'proximity_activity',
    title: 'Aircraft nearby',
    message: `${label} is within ${Math.round(PROXIMITY_ALERT_RADIUS_M / 1000)} km of your last known location.`,
    relatedIdentifier: nearby.icao24,
  };
}
