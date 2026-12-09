import 'server-only';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Service-role Supabase client: bypasses row-level security entirely. Used
 * ONLY by the admin stats route to read aggregate data across all users
 * (every other part of ARCTIC GLASS deliberately avoids this key — see
 * supabase/config.ts). Never import this from client code; `server-only`
 * makes the build fail if that happens. The key itself must never be
 * prefixed with NEXT_PUBLIC_ or sent to the browser in any response.
 */
export function createAdminSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function isServiceRoleConfigured(): boolean {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}
