import { badRequest, failFromError, ok } from '@/lib/server/api';
import { getTrafficService } from '@/lib/server/opensky';
import { parseIcao24 } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/**
 * GET /api/flights/:icao24/track
 * The live track (waypoints since take-off) of one aircraft, or null when
 * OpenSky has none. OpenSky labels this endpoint experimental.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ icao24: string }> },
): Promise<Response> {
  const { icao24: raw } = await context.params;
  const icao24 = parseIcao24(raw);
  if (!icao24.ok) return badRequest(icao24.message);

  try {
    return ok(await getTrafficService().getTrack(icao24.value));
  } catch (error) {
    return failFromError(error, 'GET /api/flights/[icao24]/track');
  }
}
