import { getAirportIndexInfo } from '@/lib/airports';
import { ok } from '@/lib/server/api';
import { getTrafficService } from '@/lib/server/opensky';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import type { SystemStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * GET /api/status
 * Which integrations are configured. Reports modes and counters only;
 * never any credential values.
 */
export async function GET(): Promise<Response> {
  const service = getTrafficService();
  const { creditsRemaining, rateLimitedUntil } = service.getStatus();
  const status: SystemStatus = {
    opensky: {
      authMode: service.authMode,
      cacheTtlSeconds: Math.round(service.statesTtlMs / 1000),
      creditsRemaining,
      rateLimitedUntil,
    },
    supabaseConfigured: isSupabaseConfigured(),
    airportIndex: getAirportIndexInfo(),
  };
  return ok(status);
}
