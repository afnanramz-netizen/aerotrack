import { getAirportByIcao, getAirportIndexInfo, getMajorAirports, searchAirports } from '@/lib/airports';
import { badRequest, notFound, ok } from '@/lib/server/api';
import type { AirportsPayload } from '@/lib/types';
import { parseAirportIcao, parseSearchQuery } from '@/lib/validation';

export const dynamic = 'force-dynamic';

const MAJOR_LIMIT = 600;

/**
 * GET /api/airports
 *   ?q=text      search by name, city, IATA or ICAO code
 *   ?icao=EGLL   one airport
 *   (no params)  the large airports, for the map layer and default list
 * Served from the bundled airport index; no OpenSky credits involved.
 */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const index = getAirportIndexInfo();

  if (params.has('icao')) {
    const icao = parseAirportIcao(params.get('icao'));
    if (!icao.ok) return badRequest(icao.message);
    const airport = getAirportByIcao(icao.value);
    if (airport === null) return notFound(`No airport with ICAO code ${icao.value} in the airport index.`);
    const payload: AirportsPayload = { airports: [airport], index };
    return ok(payload);
  }

  if (params.has('q')) {
    const query = parseSearchQuery(params.get('q'));
    if (!query.ok) return badRequest(query.message);
    const payload: AirportsPayload = { airports: searchAirports(query.value, 12), index };
    return ok(payload);
  }

  const payload: AirportsPayload = { airports: getMajorAirports(MAJOR_LIMIT), index };
  return ok(payload);
}
