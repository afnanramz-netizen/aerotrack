import { searchAircraft } from '@/lib/search';
import { badRequest, failFromError, ok } from '@/lib/server/api';
import { getTrafficService } from '@/lib/server/opensky';
import type { AircraftSearchPayload } from '@/lib/types';
import { parseIcao24List, parseSearchQuery } from '@/lib/validation';
import { encodeAircraft } from '@/lib/wire';

export const dynamic = 'force-dynamic';

/** A global snapshot up to this old is good enough to search in. */
const SEARCH_MAX_AGE_MS = 60_000;

/**
 * GET /api/flights/search
 *   ?q=text            callsign, ICAO 24-bit address or country
 *   ?icao24=a,b,c      exact lookup of up to 50 aircraft
 * Searches the whole network, not just the area on screen.
 */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const service = getTrafficService();

  let ids: Set<string> | null = null;
  let query: string | null = null;

  if (params.has('icao24')) {
    const parsed = parseIcao24List(params.get('icao24'));
    if (!parsed.ok) return badRequest(parsed.message);
    ids = new Set(parsed.value);
  } else {
    const parsed = parseSearchQuery(params.get('q'));
    if (!parsed.ok) return badRequest(parsed.message);
    query = parsed.value;
  }

  try {
    const result = await service.getSnapshot(null, { maxAgeMs: SEARCH_MAX_AGE_MS });
    const all = result.snapshot.aircraft;
    const wanted = ids;
    const matches =
      wanted !== null ? all.filter((a) => wanted.has(a.icao24)) : searchAircraft(all, query ?? '', 20);
    const payload: AircraftSearchPayload = {
      time: result.snapshot.time,
      ageMs: Math.max(0, Date.now() - result.storedAt),
      rows: matches.map(encodeAircraft),
    };
    return ok(payload);
  } catch (error) {
    return failFromError(error, 'GET /api/flights/search');
  }
}
