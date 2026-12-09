import { badRequest, failFromError, ok } from '@/lib/server/api';
import { getTrafficService } from '@/lib/server/opensky';
import type { FlightsWindowPayload } from '@/lib/types';
import { parseIcao24 } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/**
 * GET /api/flights/:icao24/history
 * Completed flights of one aircraft since the start of yesterday (UTC).
 * Departure and arrival airports are OpenSky's estimates.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ icao24: string }> },
): Promise<Response> {
  const { icao24: raw } = await context.params;
  const icao24 = parseIcao24(raw);
  if (!icao24.ok) return badRequest(icao24.message);

  try {
    const payload: FlightsWindowPayload = await getTrafficService().getAircraftFlights(icao24.value);
    return ok(payload);
  } catch (error) {
    return failFromError(error, 'GET /api/flights/[icao24]/history');
  }
}
