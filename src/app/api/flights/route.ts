import { toSnapshotPayload } from '@/lib/opensky/service';
import { badRequest, failFromError, ok } from '@/lib/server/api';
import { getTrafficService } from '@/lib/server/opensky';
import { parseBBoxParams } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/**
 * GET /api/flights
 * Live state vectors, globally or for a bounding box
 * (?lamin=&lomin=&lamax=&lomax=). The browser only ever talks to this route;
 * OpenSky credentials stay on the server.
 */
export async function GET(request: Request): Promise<Response> {
  const bbox = parseBBoxParams(new URL(request.url).searchParams);
  if (!bbox.ok) return badRequest(bbox.message);

  const service = getTrafficService();
  try {
    const result = await service.getSnapshot(bbox.value);
    return ok(
      toSnapshotPayload(result, {
        nowMs: Date.now(),
        authMode: service.authMode,
        ttlSeconds: Math.round(service.statesTtlMs / 1000),
      }),
    );
  } catch (error) {
    return failFromError(error, 'GET /api/flights');
  }
}
