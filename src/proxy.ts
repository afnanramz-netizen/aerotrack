import type { NextRequest } from 'next/server';

import { guardAdminPath } from '@/lib/admin/proxy';
import { updateSession } from '@/lib/supabase/proxy';

/**
 * Next.js 16 proxy (formerly middleware). Keeps the Supabase session fresh
 * and redirects signed-out visitors away from protected pages. The admin
 * panel is a separate, unrelated auth domain, so it is guarded first and
 * independently of the Supabase session logic.
 */
export async function proxy(request: NextRequest) {
  const adminRedirect = await guardAdminPath(request);
  if (adminRedirect !== null) return adminRedirect;
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except static assets and the API routes (the API does not
    // use the session, and skipping it keeps traffic polling cheap).
    '/((?!_next/static|_next/image|favicon.ico|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
