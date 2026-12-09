import rawIndex from '../data/airports.json';
import type { Airport, AirportIndexInfo, AirportType } from './types';

/**
 * Airport reference data. The repository ships a small seed list of major
 * hubs; `npm run airports:build` replaces it with the full OurAirports
 * database (public domain). Both use the same compact row format.
 *
 * Row: [icao, iata, name, city, country, latitude, longitude, elevationFt, type]
 */

const TYPE_CODES: Readonly<Record<string, AirportType>> = {
  L: 'large_airport',
  M: 'medium_airport',
  S: 'small_airport',
};

const ICAO_PATTERN = /^[A-Z0-9]{4}$/;

function parseRow(row: unknown): Airport | null {
  if (!Array.isArray(row) || row.length < 9) return null;
  const [icao, iata, name, city, country, latitude, longitude, elevationFt, typeCode] = row as unknown[];
  if (typeof icao !== 'string' || !ICAO_PATTERN.test(icao)) return null;
  if (typeof name !== 'string' || name.length === 0) return null;
  if (typeof latitude !== 'number' || latitude < -90 || latitude > 90) return null;
  if (typeof longitude !== 'number' || longitude < -180 || longitude > 180) return null;
  const type = typeof typeCode === 'string' ? TYPE_CODES[typeCode] : undefined;
  if (type === undefined) return null;
  return {
    icao,
    iata: typeof iata === 'string' && iata.length > 0 ? iata : null,
    name,
    city: typeof city === 'string' && city.length > 0 ? city : null,
    country: typeof country === 'string' ? country : '',
    latitude,
    longitude,
    elevationFt: typeof elevationFt === 'number' ? elevationFt : null,
    type,
  };
}

interface AirportIndex {
  airports: Airport[];
  byIcao: Map<string, Airport>;
  info: AirportIndexInfo;
  /** Pre-normalised text for searching, parallel to `airports`. */
  searchText: Array<{ name: string; city: string }>;
}

function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export function buildAirportIndex(raw: unknown): AirportIndex {
  const source = (raw ?? {}) as { source?: unknown; generatedAt?: unknown; airports?: unknown };
  const rows = Array.isArray(source.airports) ? source.airports : [];
  const airports: Airport[] = [];
  const byIcao = new Map<string, Airport>();
  for (const row of rows) {
    const airport = parseRow(row);
    if (airport === null || byIcao.has(airport.icao)) continue;
    airports.push(airport);
    byIcao.set(airport.icao, airport);
  }
  return {
    airports,
    byIcao,
    info: {
      count: airports.length,
      source: source.source === 'ourairports' ? 'ourairports' : 'seed',
      generatedAt: typeof source.generatedAt === 'string' ? source.generatedAt : null,
    },
    searchText: airports.map((a) => ({ name: fold(a.name), city: fold(a.city ?? '') })),
  };
}

let cachedIndex: AirportIndex | null = null;

function getIndex(): AirportIndex {
  cachedIndex ??= buildAirportIndex(rawIndex);
  return cachedIndex;
}

export function getAirportIndexInfo(): AirportIndexInfo {
  return getIndex().info;
}

export function getAirportByIcao(icao: string): Airport | null {
  return getIndex().byIcao.get(icao.trim().toUpperCase()) ?? null;
}

/** Large airports, for the map layer and the default list. */
export function getMajorAirports(limit?: number): Airport[] {
  const major = getIndex().airports.filter((a) => a.type === 'large_airport');
  return limit === undefined ? major : major.slice(0, limit);
}

function wordStartsWith(text: string, query: string): boolean {
  if (text.startsWith(query)) return true;
  return text.includes(` ${query}`) || text.includes(`-${query}`);
}

export function searchAirportsIn(index: AirportIndex, rawQuery: string, limit = 12): Airport[] {
  const query = fold(rawQuery);
  if (query.length === 0) return [];
  const upper = query.toUpperCase();

  const scored: Array<{ airport: Airport; score: number }> = [];
  index.airports.forEach((airport, i) => {
    const text = index.searchText[i];
    if (text === undefined) return;
    let score = 0;
    if (airport.iata === upper) score = 100;
    else if (airport.icao === upper) score = 95;
    else if (text.city === query) score = 85;
    else if (query.length >= 2 && airport.icao.startsWith(upper)) score = 70;
    else if (query.length >= 2 && wordStartsWith(text.city, query)) score = 65;
    else if (query.length >= 2 && wordStartsWith(text.name, query)) score = 60;
    else if (query.length >= 3 && (text.name.includes(query) || text.city.includes(query))) score = 30;
    if (score === 0) return;
    // Bigger airports first among equal matches.
    if (airport.type === 'large_airport') score += 4;
    else if (airport.type === 'medium_airport') score += 2;
    scored.push({ airport, score });
  });

  scored.sort((a, b) => b.score - a.score || a.airport.name.localeCompare(b.airport.name));
  return scored.slice(0, limit).map((s) => s.airport);
}

export function searchAirports(query: string, limit = 12): Airport[] {
  return searchAirportsIn(getIndex(), query, limit);
}
