import { badRequest, failFromError, ok } from '@/lib/server/api';
import { lookupAircraftIdentity } from '@/lib/server/registry';
import { parseIcao24 } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/**
 * GET /api/aircraft/:icao24
 * Basic airframe identity (registration, type, operator) from a public
 * aircraft registry, unrelated to OpenSky. Null data means the registry has
 * no record for this address, which is a normal, expected answer.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ icao24: string }> },
): Promise<Response> {
  const { icao24: raw } = await context.params;
  const icao24 = parseIcao24(raw);
  if (!icao24.ok) return badRequest(icao24.message);

  try {
    return ok(await lookupAircraftIdentity(icao24.value));
  } catch (error) {
    return failFromError(error, 'GET /api/aircraft/[icao24]');
  }
}
