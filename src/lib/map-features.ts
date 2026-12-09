import type { Feature, FeatureCollection, LineString, Point } from 'geojson';

import { displayCallsign, markerBand } from './aircraft-meta';
import { extrapolatePosition } from './geo';
import type { ColorMode } from './preferences';
import type { Aircraft, Airport, FlightTrack } from './types';

/**
 * Pure conversion of traffic data into GeoJSON for the map layers. Kept free
 * of any Mapbox import so it can be unit tested.
 */

/** Names of the marker images registered with the map. */
export const ICONS = {
  ground: 'ac-ground',
  unknown: 'ac-unknown',
  uniform: 'ac-uniform',
  simulated: 'ac-sim',
  selected: 'ac-selected',
  noHeading: 'ac-no-heading',
  band: (index: number) => `ac-band-${index}`,
} as const;

export interface AircraftFeatureProps {
  id: string;
  /** Label shown next to the marker. */
  label: string;
  /** Rotation of the icon in degrees from north. */
  heading: number;
  icon: string;
  /** Draw order: higher aircraft are drawn on top. */
  sort: number;
}

/** Links a snapshot's OpenSky timestamp to this device's clock. */
export interface SnapshotTiming {
  /** OpenSky time of the snapshot, unix seconds. */
  snapshotTime: number;
  /** Local clock reading (epoch ms) that corresponds to `snapshotTime`. */
  snapshotClientMs: number;
}

export interface AircraftFeatureOptions {
  colorMode: ColorMode;
  showGroundTraffic: boolean;
  /** Extrapolate positions to `nowMs` using reported speed and track. */
  smoothMotion: boolean;
}

export function aircraftIcon(aircraft: Aircraft, colorMode: ColorMode): string {
  if (aircraft.simulated) return ICONS.simulated;
  if (aircraft.trueTrack === null) return ICONS.noHeading;
  const band = markerBand(aircraft);
  if (band === 'ground') return ICONS.ground;
  if (colorMode === 'uniform') return ICONS.uniform;
  if (band === 'unknown') return ICONS.unknown;
  return ICONS.band(band);
}

/** Seconds elapsed since an aircraft's last position report, or null. */
export function secondsSincePosition(
  aircraft: Pick<Aircraft, 'timePosition'>,
  timing: SnapshotTiming | null,
  nowMs: number,
): number | null {
  if (timing === null || aircraft.timePosition === null) return null;
  return timing.snapshotTime - aircraft.timePosition + (nowMs - timing.snapshotClientMs) / 1000;
}

/** Where to draw an aircraft right now: [longitude, latitude], or null. */
export function displayPosition(
  aircraft: Aircraft,
  timing: SnapshotTiming | null,
  nowMs: number,
  smoothMotion: boolean,
): [number, number] | null {
  if (aircraft.latitude === null || aircraft.longitude === null) return null;
  if (!smoothMotion || aircraft.simulated) return [aircraft.longitude, aircraft.latitude];
  const elapsed = secondsSincePosition(aircraft, timing, nowMs);
  if (elapsed === null) return [aircraft.longitude, aircraft.latitude];
  const estimate = extrapolatePosition(aircraft, elapsed);
  return estimate === null ? null : [estimate.longitude, estimate.latitude];
}

export function buildAircraftFeatures(
  aircraft: readonly Aircraft[],
  options: AircraftFeatureOptions,
  timing: SnapshotTiming | null,
  nowMs: number,
): FeatureCollection<Point, AircraftFeatureProps> {
  const features: Array<Feature<Point, AircraftFeatureProps>> = [];
  for (const a of aircraft) {
    if (a.onGround && !options.showGroundTraffic) continue;
    const coordinates = displayPosition(a, timing, nowMs, options.smoothMotion);
    if (coordinates === null) continue;
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates },
      properties: {
        id: a.icao24,
        label: displayCallsign(a),
        heading: a.trueTrack ?? 0,
        icon: aircraftIcon(a, options.colorMode),
        sort: a.onGround ? -1 : (a.baroAltitude ?? a.geoAltitude ?? 0),
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

/**
 * Makes a run of longitudes continuous so a line crossing the antimeridian
 * is drawn the short way instead of wrapping around the whole map.
 */
export function unwrapLongitudes(coordinates: ReadonlyArray<readonly [number, number]>): Array<[number, number]> {
  const result: Array<[number, number]> = [];
  let offset = 0;
  let previous: number | null = null;
  for (const [lon, lat] of coordinates) {
    if (previous !== null) {
      const delta = lon - previous;
      if (delta > 180) offset -= 360;
      else if (delta < -180) offset += 360;
    }
    previous = lon;
    result.push([lon + offset, lat]);
  }
  return result;
}

/** The flown track as a line, optionally extended to the current position. */
export function buildTrackFeature(
  track: FlightTrack | null,
  currentPosition: [number, number] | null,
): FeatureCollection<LineString> {
  if (track === null || track.path.length === 0) return { type: 'FeatureCollection', features: [] };
  const coordinates: Array<[number, number]> = track.path.map((p) => [p.longitude, p.latitude]);
  if (currentPosition !== null) coordinates.push(currentPosition);
  if (coordinates.length < 2) return { type: 'FeatureCollection', features: [] };
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: unwrapLongitudes(coordinates) },
        properties: { id: track.icao24 },
      },
    ],
  };
}

export interface AirportFeatureProps {
  icao: string;
  label: string;
  name: string;
}

export function buildAirportFeatures(airports: readonly Airport[]): FeatureCollection<Point, AirportFeatureProps> {
  return {
    type: 'FeatureCollection',
    features: airports.map((airport) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [airport.longitude, airport.latitude] },
      properties: { icao: airport.icao, label: airport.iata ?? airport.icao, name: airport.name },
    })),
  };
}
