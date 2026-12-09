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
    // Everything except static assets, the API routes (the API does not use
    // the session, and skipping it keeps traffic polling cheap), and the
    // public embed widget (cookie-free and session-independent by design).
    '/((?!_next/static|_next/image|favicon.ico|api/|embed/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
