import { NextResponse, type NextRequest } from 'next/server';

import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from './session';

export function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

/**
 * Redirects to the regular sign-in page when an /admin page is requested
 * without a valid, unexpired admin session cookie. There is no separate
 * admin login page: signing in with the admin email and password on the
 * regular /login form is what issues this cookie (see AuthForm). No `next`
 * is attached here — a non-admin who then signs into their own account
 * should land on the normal home page, not bounce back to /admin.
 */
export async function guardAdminPath(request: NextRequest): Promise<NextResponse | null> {
  const { pathname } = request.nextUrl;
  if (!isAdminPath(pathname)) return null;

  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const session = await verifyAdminSessionToken(token);
  if (session !== null) return null;

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = '/login';
  loginUrl.search = '';
  return NextResponse.redirect(loginUrl);
}
