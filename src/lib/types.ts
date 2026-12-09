/**
 * Shared domain types. Everything here is plain data so it can cross the
 * server/client boundary as JSON.
 */

export type PositionSource = 'ADS-B' | 'ASTERIX' | 'MLAT' | 'FLARM' | 'UNKNOWN';

/** One aircraft state vector, normalised from the OpenSky array format. */
export interface Aircraft {
  /** 24-bit ICAO transponder address as lowercase hex. Unique per airframe. */
  icao24: string;
  callsign: string | null;
  originCountry: string;
  /** Unix seconds of the last position report, or null if none in the last 15 s. */
  timePosition: number | null;
  /** Unix seconds of the last message of any kind. */
  lastContact: number;
  longitude: number | null;
  latitude: number | null;
  /** Barometric altitude in metres. */
  baroAltitude: number | null;
  /** Geometric (GNSS) altitude in metres. */
  geoAltitude: number | null;
  onGround: boolean;
  /** Ground speed in metres per second. */
  velocity: number | null;
  /** Track over ground in degrees clockwise from true north. */
  trueTrack: number | null;
  /** Vertical rate in metres per second; positive is climbing. */
  verticalRate: number | null;
  squawk: string | null;
  /** Special purpose indicator. */
  spi: boolean;
  positionSource: PositionSource;
  /** ADS-B emitter category code (0-20), when OpenSky provides it. */
  category: number | null;
  /** True only for generated demo aircraft. Never set on OpenSky data. */
  simulated: boolean;
}

/** Geographic bounding box in WGS-84 degrees, as OpenSky names the edges. */
export interface BBox {
  lamin: number;
  lomin: number;
  lamax: number;
  lomax: number;
}

export type OpenSkyAuthMode = 'oauth' | 'anonymous';

export interface SnapshotMeta {
  authMode: OpenSkyAuthMode;
  /** Value of X-Rate-Limit-Remaining from the last upstream answer, if sent. */
  creditsRemaining: number | null;
  /** Credits the upstream request for this snapshot cost. */
  creditCost: number;
  /** True when the server answered from its cache without calling OpenSky. */
  cached: boolean;
  /** True when OpenSky failed and this is the last good answer. */
  stale: boolean;
  staleReason: string | null;
  /** Server cache lifetime in seconds, so the client can pace itself. */
  ttlSeconds: number;
}

/** Wire format for a traffic snapshot (rows are compact arrays, see wire.ts). */
export interface SnapshotPayload {
  /** OpenSky's timestamp for the state vectors (unix seconds). */
  time: number;
  /** Milliseconds between the upstream fetch and this response being sent. */
  ageMs: number;
  /** The box actually queried upstream, or null for a global query. */
  bbox: BBox | null;
  rows: WireRow[];
  meta: SnapshotMeta;
}

export type WireRow = [
  icao24: string,
  callsign: string | null,
  originCountry: string,
  timePosition: number | null,
  lastContact: number,
  longitude: number | null,
  latitude: number | null,
  baroAltitude: number | null,
  onGround: 0 | 1,
  velocity: number | null,
  trueTrack: number | null,
  verticalRate: number | null,
  geoAltitude: number | null,
  squawk: string | null,
  spi: 0 | 1,
  positionSource: number,
  category: number | null,
];

export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'AUTH_FAILED'
  | 'UPSTREAM_ERROR'
  | 'UPSTREAM_TIMEOUT'
  | 'NETWORK_ERROR'
  | 'BUDGET_EXCEEDED'
  | 'INTERNAL';

export interface ApiErrorBody {
  code: ApiErrorCode;
  message: string;
  retryAfterSeconds?: number;
}

export type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: ApiErrorBody };

/** One waypoint of an aircraft track. */
export interface TrackPoint {
  time: number;
  latitude: number;
  longitude: number;
  baroAltitude: number | null;
  trueTrack: number | null;
  onGround: boolean;
}

export interface FlightTrack {
  icao24: string;
  callsign: string | null;
  startTime: number;
  endTime: number;
  path: TrackPoint[];
}

/** A completed flight as reported by OpenSky's flights endpoints. */
export interface FlightRecord {
  icao24: string;
  callsign: string | null;
  firstSeen: number;
  lastSeen: number;
  /** ICAO code OpenSky estimates as the departure airport; may be null. */
  estDepartureAirport: string | null;
  /** ICAO code OpenSky estimates as the arrival airport; may be null. */
  estArrivalAirport: string | null;
}

export type AirportType = 'large_airport' | 'medium_airport' | 'small_airport';

export interface Airport {
  icao: string;
  iata: string | null;
  name: string;
  city: string | null;
  /** ISO 3166-1 alpha-2 country code. */
  country: string;
  latitude: number;
  longitude: number;
  elevationFt: number | null;
  type: AirportType;
}

/** Identity of an airframe from a public aircraft registry, by ICAO 24-bit address. */
export interface AircraftIdentity {
  icao24: string;
  /** Tail number, e.g. "N346DN". */
  registration: string | null;
  manufacturer: string | null;
  /** Full model/variant name, e.g. "A321 211SL". */
  model: string | null;
  /** ICAO type designator, e.g. "A321". */
  typeCode: string | null;
  operator: string | null;
  operatorCountry: string | null;
  photoUrl: string | null;
}

/** A human-readable place for a position, from reverse geocoding. */
export interface GeoPlace {
  /** Best display label, e.g. "Atlanta, Georgia, United States of America" or "Atlantic Ocean". */
  label: string;
  city: string | null;
  subdivision: string | null;
  country: string | null;
}

export interface AirportIndexInfo {
  count: number;
  /** "seed" = the small list shipped in the repo; "ourairports" = generated. */
  source: 'seed' | 'ourairports';
  generatedAt: string | null;
}

/** Response of GET /api/flights/search. */
export interface AircraftSearchPayload {
  /** OpenSky timestamp of the global snapshot that was searched. */
  time: number;
  ageMs: number;
  rows: WireRow[];
}

/** Response of the flight history and airport schedule routes. */
export interface FlightsWindowPayload {
  flights: FlightRecord[];
  /** Unix seconds: start of the queried window. */
  begin: number;
  /** Unix seconds: end of the queried window. */
  end: number;
}

/** Response of GET /api/airports. */
export interface AirportsPayload {
  airports: Airport[];
  index: AirportIndexInfo;
}

/** One row in the admin dashboard's recent-users table. */
export interface AdminUserSummary {
  id: string;
  email: string | null;
  createdAt: string;
  lastSignInAt: string | null;
}

/** Row counts from the app's own tables, for a sense of real usage. Null means that table could not be read (for example, its migration has not been run yet). */
export interface AdminUsageCounts {
  savedFlights: number | null;
  favoriteAircraft: number | null;
  favoriteAirports: number | null;
  savedSearches: number | null;
}

export interface AdminStats {
  /** False when SUPABASE_SERVICE_ROLE_KEY is not set; user data below is then all null/empty. */
  serviceRoleConfigured: boolean;
  totalUsers: number | null;
  /** True when more users exist than this dashboard fetched (see the route for the cap). */
  truncated: boolean;
  newUsersToday: number | null;
  newUsersThisWeek: number | null;
  activeLast24h: number | null;
  activeLast7d: number | null;
  recentUsers: AdminUserSummary[];
  usage: AdminUsageCounts;
  system: SystemStatus;
}

export interface SystemStatus {
  opensky: {
    authMode: OpenSkyAuthMode;
    cacheTtlSeconds: number;
    creditsRemaining: number | null;
    rateLimitedUntil: number | null;
  };
  supabaseConfigured: boolean;
  airportIndex: AirportIndexInfo;
}
