import { badRequest, failFromError, ok } from '@/lib/server/api';
import { lookupPlace } from '@/lib/server/geocode';
import { parseLatLon } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/**
 * GET /api/geocode?lat=&lon=
 * The readable place (city, region, country, or ocean) at a position. Null
 * data means nothing could be resolved, which is a normal, expected answer.
 */
export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const parsed = parseLatLon(searchParams);
  if (!parsed.ok) return badRequest(parsed.message);

  try {
    return ok(await lookupPlace(parsed.value.latitude, parsed.value.longitude));
  } catch (error) {
    return failFromError(error, 'GET /api/geocode');
  }
}
