import { haversineMeters, initialBearing, interpolateGreatCircle } from './geo';
import type { Aircraft } from './types';

/**
 * SIMULATED TRAFFIC. Not real aircraft.
 *
 * Used only when the person explicitly turns on demo mode (for example
 * because OpenSky is unreachable). Every generated aircraft is marked
 * `simulated: true`, carries a "SIM" callsign and a non-hex id that can never
 * collide with a real ICAO 24-bit address, and reports "Simulated" as its
 * country. The UI shows a persistent banner whenever this data is on screen.
 *
 * The generator is deterministic: positions are a pure function of time, so
 * the demo looks continuous without storing any state.
 */

export const SIMULATED_ORIGIN = 'Simulated';
export const SIMULATED_ID_PREFIX = 'sim';

/** [latitude, longitude] of points the demo routes run between. */
const HUBS: ReadonlyArray<readonly [number, number]> = [
  [40.64, -73.78],
  [33.94, -118.41],
  [41.98, -87.9],
  [29.98, -95.34],
  [43.68, -79.63],
  [19.44, -99.07],
  [-23.44, -46.47],
  [-34.82, -58.54],
  [51.47, -0.46],
  [49.01, 2.55],
  [50.03, 8.57],
  [40.47, -3.56],
  [41.8, 12.24],
  [41.28, 28.75],
  [55.97, 37.41],
  [25.25, 55.36],
  [30.12, 31.41],
  [-26.14, 28.25],
  [28.57, 77.1],
  [19.09, 72.87],
  [13.68, 100.75],
  [1.35, 103.99],
  [22.31, 113.91],
  [40.08, 116.58],
  [35.55, 139.78],
  [37.47, 126.45],
  [-33.95, 151.18],
  [-37.01, 174.79],
];

interface SimRoute {
  id: string;
  callsign: string;
  from: readonly [number, number];
  to: readonly [number, number];
  cruiseSpeedMps: number;
  cruiseAltitudeM: number;
  durationS: number;
  offsetS: number;
}

/** Small deterministic PRNG (mulberry32). */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const MIN_ROUTE_METERS = 900_000;
const CLIMB_FRACTION = 0.08;

function buildRoutes(count: number): SimRoute[] {
  const random = createRandom(0x41455230);
  const routes: SimRoute[] = [];
  let guard = 0;
  while (routes.length < count && guard < count * 50) {
    guard += 1;
    const from = HUBS[Math.floor(random() * HUBS.length)];
    const to = HUBS[Math.floor(random() * HUBS.length)];
    if (from === undefined || to === undefined || from === to) continue;
    const distance = haversineMeters(from[0], from[1], to[0], to[1]);
    if (distance < MIN_ROUTE_METERS) continue;
    const cruiseSpeedMps = 220 + random() * 35;
    const durationS = distance / cruiseSpeedMps;
    const index = routes.length + 1;
    routes.push({
      id: `${SIMULATED_ID_PREFIX}${String(index).padStart(3, '0')}`,
      callsign: `SIM${String(index).padStart(3, '0')}`,
      from,
      to,
      cruiseSpeedMps,
      cruiseAltitudeM: 9_400 + Math.round(random() * 9) * 300,
      durationS,
      offsetS: random() * durationS,
    });
  }
  return routes;
}

const routeCache = new Map<number, SimRoute[]>();

function getRoutes(count: number): SimRoute[] {
  let routes = routeCache.get(count);
  if (routes === undefined) {
    routes = buildRoutes(count);
    routeCache.set(count, routes);
  }
  return routes;
}

export const DEFAULT_SIMULATED_COUNT = 140;

/** Generates the demo fleet as it would be at `nowMs`. */
export function generateSimulatedAircraft(nowMs: number, count = DEFAULT_SIMULATED_COUNT): Aircraft[] {
  const nowS = nowMs / 1000;
  const stamp = Math.floor(nowS);

  return getRoutes(count).map((route): Aircraft => {
    const elapsed = (nowS + route.offsetS) % route.durationS;
    const progress = elapsed / route.durationS;
    const position = interpolateGreatCircle(route.from[0], route.from[1], route.to[0], route.to[1], progress);
    const ahead = interpolateGreatCircle(
      route.from[0],
      route.from[1],
      route.to[0],
      route.to[1],
      Math.min(1, progress + 0.002),
    );
    const track =
      progress < 0.998
        ? initialBearing(position.latitude, position.longitude, ahead.latitude, ahead.longitude)
        : initialBearing(route.from[0], route.from[1], route.to[0], route.to[1]);

    const climbSeconds = route.durationS * CLIMB_FRACTION;
    const climbRate = route.cruiseAltitudeM / climbSeconds;
    let altitude = route.cruiseAltitudeM;
    let verticalRate = 0;
    let speedFactor = 1;
    if (progress < CLIMB_FRACTION) {
      altitude = route.cruiseAltitudeM * (progress / CLIMB_FRACTION);
      verticalRate = climbRate;
      speedFactor = 0.6 + 0.4 * (progress / CLIMB_FRACTION);
    } else if (progress > 1 - CLIMB_FRACTION) {
      const remaining = (1 - progress) / CLIMB_FRACTION;
      altitude = route.cruiseAltitudeM * remaining;
      verticalRate = -climbRate;
      speedFactor = 0.6 + 0.4 * remaining;
    }

    return {
      icao24: route.id,
      callsign: route.callsign,
      originCountry: SIMULATED_ORIGIN,
      timePosition: stamp,
      lastContact: stamp,
      longitude: position.longitude,
      latitude: position.latitude,
      baroAltitude: Math.round(altitude),
      geoAltitude: Math.round(altitude),
      onGround: false,
      velocity: route.cruiseSpeedMps * speedFactor,
      trueTrack: track,
      verticalRate,
      squawk: null,
      spi: false,
      positionSource: 'UNKNOWN',
      category: null,
      simulated: true,
    };
  });
}

export function isSimulatedId(id: string): boolean {
  return id.startsWith(SIMULATED_ID_PREFIX);
}
