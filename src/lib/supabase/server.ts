import 'server-only';

import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

import { getSupabaseConfig, type SessionUser } from './config';

/**
 * Supabase client for Server Components and Route Handlers. A new client is
 * created per request because it is bound to that request's cookies.
 */
export async function createServerSupabase(): Promise<SupabaseClient | null> {
  const config = getSupabaseConfig();
  if (config === null) return null;

  const cookieStore = await cookies();

  return createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot write cookies. That is fine here:
          // proxy.ts refreshes the session cookies on every navigation.
        }
      },
    },
  });
}

/**
 * The signed-in user for this request, or null. Uses getClaims(), which
 * verifies the session token instead of trusting the cookie contents.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createServerSupabase();
  if (supabase === null) return null;
  try {
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims as { sub?: unknown; email?: unknown } | undefined;
    if (typeof claims?.sub !== 'string' || claims.sub.length === 0) return null;
    return { id: claims.sub, email: typeof claims.email === 'string' ? claims.email : null };
  } catch {
    return null;
  }
}
