import { NextResponse } from 'next/server';

import { createServerSupabase } from '@/lib/supabase/server';
import { safeRedirectPath } from '@/lib/validation';

/**
 * GET /auth/callback?code=...&next=/path
 * Target of Supabase confirmation and sign-in links that use the PKCE flow.
 * Exchanges the one-time code for a session cookie, then continues to
 * `next` (same-site paths only).
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const next = safeRedirectPath(url.searchParams.get('next'));

  if (code) {
    const supabase = await createServerSupabase();
    if (supabase !== null) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL(next, url.origin));
    }
  }

  return NextResponse.redirect(new URL('/login?error=link', url.origin));
}
