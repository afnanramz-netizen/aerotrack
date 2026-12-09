/**
 * Supabase connection settings. Both values are public by design: the URL
 * and the publishable key are meant to ship to browsers, and data access is
 * enforced by row-level security policies in the database.
 *
 * The secret / service_role key is never used for regular app traffic.
 * The one exception is the admin panel's stats route (see
 * src/lib/supabase/admin.ts), which reads it from a server-only env var to
 * report real signup/login data; it is never sent to the browser.
 */

export interface SupabaseConfig {
  url: string;
  key: string;
}

export function getSupabaseConfig(): SupabaseConfig | null {
  // These must be read as literal process.env.NEXT_PUBLIC_* expressions so
  // Next.js can inline them into the browser bundle.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();
  if (!url || !key || !/^https?:\/\//.test(url)) return null;
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

/** Pages that require a signed-in user. Enforced in proxy.ts. */
export const PROTECTED_PATHS: readonly string[] = ['/saved', '/alerts', '/notifications'];

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export interface SessionUser {
  id: string;
  email: string | null;
}
