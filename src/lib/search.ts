import type { Aircraft } from './types';

/**
 * Text search over a set of live state vectors. Matches callsign, the ICAO
 * 24-bit address and the country of registration, best matches first.
 */

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '');
}

function score(aircraft: Aircraft, query: string): number {
  const callsign = aircraft.callsign !== null ? normalize(aircraft.callsign) : '';
  const hex = aircraft.icao24;
  if (callsign === query || hex === query) return 100;
  if (callsign.startsWith(query)) return 80;
  if (hex.startsWith(query)) return 70;
  if (callsign.includes(query)) return 50;
  if (query.length >= 3 && normalize(aircraft.originCountry).includes(query)) return 20;
  return 0;
}

export function searchAircraft(aircraft: readonly Aircraft[], rawQuery: string, limit = 20): Aircraft[] {
  const query = normalize(rawQuery);
  if (query.length === 0) return [];

  const matches: Array<{ aircraft: Aircraft; score: number }> = [];
  for (const a of aircraft) {
    const s = score(a, query);
    if (s > 0) matches.push({ aircraft: a, score: s });
  }

  matches.sort((x, y) => {
    if (y.score !== x.score) return y.score - x.score;
    // Prefer aircraft that are flying and have a position to show.
    const xLive = Number(!x.aircraft.onGround && x.aircraft.latitude !== null);
    const yLive = Number(!y.aircraft.onGround && y.aircraft.latitude !== null);
    if (yLive !== xLive) return yLive - xLive;
    return (x.aircraft.callsign ?? x.aircraft.icao24).localeCompare(y.aircraft.callsign ?? y.aircraft.icao24);
  });

  return matches.slice(0, limit).map((m) => m.aircraft);
}

/** Merges result lists, keeping the first occurrence of each aircraft. */
export function mergeAircraftResults(lists: ReadonlyArray<readonly Aircraft[]>, limit = 20): Aircraft[] {
  const seen = new Set<string>();
  const merged: Aircraft[] = [];
  for (const list of lists) {
    for (const a of list) {
      if (seen.has(a.icao24)) continue;
      seen.add(a.icao24);
      merged.push(a);
      if (merged.length >= limit) return merged;
    }
  }
  return merged;
}
