import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin/session';
import { getAirportIndexInfo } from '@/lib/airports';
import { fail, failFromError, ok } from '@/lib/server/api';
import { getTrafficService } from '@/lib/server/opensky';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import type { AdminStats, AdminUsageCounts, AdminUserSummary, SystemStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';

// Supabase's admin listUsers call is paginated; this is a generous single
// page for a small admin panel. Past this, the dashboard says "truncated".
const MAX_USERS_FETCHED = 1000;
const RECENT_USERS_SHOWN = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

async function requireAdminSession(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return (await verifyAdminSessionToken(token)) !== null;
}

function buildSystemStatus(): SystemStatus {
  const service = getTrafficService();
  const { creditsRemaining, rateLimitedUntil } = service.getStatus();
  return {
    opensky: {
      authMode: service.authMode,
      cacheTtlSeconds: Math.round(service.statesTtlMs / 1000),
      creditsRemaining,
      rateLimitedUntil,
    },
    supabaseConfigured: isSupabaseConfigured(),
    airportIndex: getAirportIndexInfo(),
  };
}

/** Null means the table could not be read, e.g. its migration has not been run yet. */
async function countRows(client: SupabaseClient, table: string): Promise<number | null> {
  const { count, error } = await client.from(table).select('*', { count: 'exact', head: true });
  return error ? null : (count ?? 0);
}

const EMPTY_USAGE: AdminUsageCounts = {
  savedFlights: null,
  favoriteAircraft: null,
  favoriteAirports: null,
  savedSearches: null,
};

/**
 * GET /api/admin/stats
 * Aggregate, read-only view of real Supabase accounts (via the service-role
 * key) plus this server's own health. Never returns anything that could
 * identify a user beyond their account email and timestamps.
 */
export async function GET(): Promise<Response> {
  if (!(await requireAdminSession())) {
    return fail('AUTH_FAILED', 'Sign in as an admin to view this.');
  }

  try {
    const system = buildSystemStatus();
    const admin = createAdminSupabase();

    if (admin === null) {
      const stats: AdminStats = {
        serviceRoleConfigured: false,
        totalUsers: null,
        truncated: false,
        newUsersToday: null,
        newUsersThisWeek: null,
        activeLast24h: null,
        activeLast7d: null,
        recentUsers: [],
        usage: EMPTY_USAGE,
        system,
      };
      return ok(stats);
    }

    const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: MAX_USERS_FETCHED });
    if (error) throw error;
    const users = data.users;

    const now = Date.now();
    const startOfTodayUtc = new Date();
    startOfTodayUtc.setUTCHours(0, 0, 0, 0);

    let newUsersToday = 0;
    let newUsersThisWeek = 0;
    let activeLast24h = 0;
    let activeLast7d = 0;

    for (const user of users) {
      const createdAt = new Date(user.created_at).getTime();
      if (createdAt >= startOfTodayUtc.getTime()) newUsersToday += 1;
      if (now - createdAt <= 7 * DAY_MS) newUsersThisWeek += 1;
      if (user.last_sign_in_at !== undefined && user.last_sign_in_at !== null) {
        const lastSignIn = new Date(user.last_sign_in_at).getTime();
        if (now - lastSignIn <= DAY_MS) activeLast24h += 1;
        if (now - lastSignIn <= 7 * DAY_MS) activeLast7d += 1;
      }
    }

    const recentUsers: AdminUserSummary[] = [...users]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, RECENT_USERS_SHOWN)
      .map((user) => ({
        id: user.id,
        email: user.email ?? null,
        createdAt: user.created_at,
        lastSignInAt: user.last_sign_in_at ?? null,
      }));

    const usage: AdminUsageCounts = {
      savedFlights: await countRows(admin, 'saved_flights'),
      favoriteAircraft: await countRows(admin, 'favorite_aircraft'),
      favoriteAirports: await countRows(admin, 'favorite_airports'),
      savedSearches: await countRows(admin, 'saved_searches'),
    };

    const stats: AdminStats = {
      serviceRoleConfigured: true,
      totalUsers: users.length,
      truncated: users.length >= MAX_USERS_FETCHED,
      newUsersToday,
      newUsersThisWeek,
      activeLast24h,
      activeLast7d,
      recentUsers,
      usage,
      system,
    };
    return ok(stats);
  } catch (error) {
    return failFromError(error, 'GET /api/admin/stats');
  }
}
