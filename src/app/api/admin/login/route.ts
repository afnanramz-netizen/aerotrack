import { cookies } from 'next/headers';

import { isAdminEmail, secondsUntilLoginAllowed, tryAcquireLoginAttempt, verifyAdminCredentials } from '@/lib/admin/auth';
import { ADMIN_COOKIE_NAME, ADMIN_SESSION_TTL_MS, createAdminSessionToken } from '@/lib/admin/session';
import { fail, failFromError, ok } from '@/lib/server/api';

export const dynamic = 'force-dynamic';

interface LoginBody {
  email?: unknown;
  password?: unknown;
}

/**
 * POST /api/admin/login — the only way an admin session cookie is issued.
 * The regular site sign-in form tries this first on every login (see
 * AuthForm), so a mismatched email returns immediately without touching the
 * rate limiter or comparing the password — that budget is reserved for
 * actual attempts against the admin's own email.
 */
export async function POST(request: Request): Promise<Response> {
  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return fail('BAD_REQUEST', 'Send email and password as JSON.');
  }

  const email = typeof body.email === 'string' ? body.email : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (email === '' || password === '') {
    return fail('BAD_REQUEST', 'Email and password are both required.');
  }

  if (!isAdminEmail(email)) {
    return fail('AUTH_FAILED', 'Incorrect email or password.');
  }

  if (!tryAcquireLoginAttempt()) {
    return fail('RATE_LIMITED', 'Too many login attempts. Try again shortly.', {
      retryAfterSeconds: secondsUntilLoginAllowed(),
    });
  }

  if (!verifyAdminCredentials(email, password)) {
    return fail('AUTH_FAILED', 'Incorrect email or password.');
  }

  try {
    const token = await createAdminSessionToken(email.trim().toLowerCase());
    const cookieStore = await cookies();
    cookieStore.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: Math.round(ADMIN_SESSION_TTL_MS / 1000),
    });
    return ok(null);
  } catch (error) {
    return failFromError(error, 'POST /api/admin/login');
  }
}
