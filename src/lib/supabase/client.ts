import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

import { getSupabaseConfig } from './config';

let browserClient: SupabaseClient | null = null;

/**
 * Supabase client for Client Components. Returns null when Supabase is not
 * configured, so the rest of the app can keep working in guest mode.
 */
export function getBrowserSupabase(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (config === null) return null;
  browserClient ??= createBrowserClient(config.url, config.key);
  return browserClient;
}
