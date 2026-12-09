import { cookies } from 'next/headers';

import { ADMIN_COOKIE_NAME } from '@/lib/admin/session';
import { ok } from '@/lib/server/api';

export const dynamic = 'force-dynamic';

/** POST /api/admin/logout — clears the admin session cookie. */
export async function POST(): Promise<Response> {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE_NAME);
  return ok(null);
}
