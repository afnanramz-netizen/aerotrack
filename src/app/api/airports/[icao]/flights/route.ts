import { badRequest, failFromError, ok } from '@/lib/server/api';
import { getTrafficService } from '@/lib/server/opensky';
import type { FlightsWindowPayload } from '@/lib/types';
import { parseAirportIcao } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/**
 * GET /api/airports/:icao/flights?direction=arrival|departure
 * Arrivals or departures for the most recent complete UTC day (yesterday).
 * OpenSky publishes these lists in a nightly batch.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ icao: string }> },
): Promise<Response> {
  const { icao: raw } = await context.params;
  const icao = parseAirportIcao(raw);
  if (!icao.ok) return badRequest(icao.message);

  const direction = new URL(request.url).searchParams.get('direction');
  if (direction !== 'arrival' && direction !== 'departure') {
    return badRequest('direction must be "arrival" or "departure".');
  }

  try {
    const payload: FlightsWindowPayload = await getTrafficService().getAirportFlights(icao.value, direction);
    return ok(payload);
  } catch (error) {
    return failFromError(error, 'GET /api/airports/[icao]/flights');
  }
}
