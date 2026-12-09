import type { Aircraft } from '../src/lib/types';

/** A raw OpenSky state vector row with sensible defaults. */
export function stateRow(overrides: Partial<Record<number, unknown>> = {}): unknown[] {
  const row: unknown[] = [
    '4b1814', // 0 icao24
    'SWR8LX  ', // 1 callsign (padded, as OpenSky sends it)
    'Switzerland', // 2 origin_country
    1_700_000_000, // 3 time_position
    1_700_000_001, // 4 last_contact
    8.5492, // 5 longitude
    47.4647, // 6 latitude
    10_972.8, // 7 baro_altitude (m)
    false, // 8 on_ground
    231.5, // 9 velocity (m/s)
    274.2, // 10 true_track
    0, // 11 vertical_rate
    null, // 12 sensors
    11_200.1, // 13 geo_altitude
    '1000', // 14 squawk
    false, // 15 spi
    0, // 16 position_source
    4, // 17 category
  ];
  for (const [index, value] of Object.entries(overrides)) {
    row[Number(index)] = value;
  }
  return row;
}

export function makeAircraft(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    icao24: 'abc123',
    callsign: 'TEST123',
    originCountry: 'Testland',
    timePosition: 1_700_000_000,
    lastContact: 1_700_000_000,
    longitude: 10,
    latitude: 50,
    baroAltitude: 10_000,
    geoAltitude: 10_100,
    onGround: false,
    velocity: 230,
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

export interface RecordedCall {
  url: string;
  init: RequestInit | undefined;
}

export type MockHandler = (url: string, init: RequestInit | undefined) => Response | Promise<Response>;

/** A fetch stand-in that records calls and answers from a handler. */
export function mockFetch(handler: MockHandler): { fetch: typeof fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fn = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, init });
    return handler(url, init);
  };
  return { fetch: fn as typeof fetch, calls };
}

export function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers as Record<string, string> | undefined) },
  });
}

/** A controllable clock. */
export function fakeClock(start = 1_700_000_000_000): { now: () => number; advance: (ms: number) => void } {
  let current = start;
  return {
    now: () => current,
    advance: (ms: number) => {
      current += ms;
    },
  };
}
