import { NextResponse } from 'next/server';

import { createServerSupabase } from '@/lib/supabase/server';
import { safeRedirectPath } from '@/lib/validation';

const OTP_TYPES = ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email'] as const;
type OtpType = (typeof OTP_TYPES)[number];

function isOtpType(value: string | null): value is OtpType {
  return value !== null && (OTP_TYPES as readonly string[]).includes(value);
}

/**
 * GET /auth/confirm?token_hash=...&type=signup&next=/path
 * Target of Supabase email links that carry a token hash (the format
 * Supabase recommends for server-rendered apps).
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  const next = safeRedirectPath(url.searchParams.get('next'));

  if (tokenHash && isOtpType(type)) {
    const supabase = await createServerSupabase();
    if (supabase !== null) {
      const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      if (!error) return NextResponse.redirect(new URL(next, url.origin));
    }
  }

  return NextResponse.redirect(new URL('/login?error=link', url.origin));
}
