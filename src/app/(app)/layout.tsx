import type { ReactNode } from 'react';

import { AuthGate } from '@/components/auth/AuthGate';
import { Providers } from '@/components/providers/Providers';
import { AppShell } from '@/components/shell/AppShell';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getSessionUser } from '@/lib/supabase/server';

/**
 * Layout for the application pages. Resolves the signed-in user on the
 * server so the first render already knows who is looking at it.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  return (
    <Providers initialUser={user} supabaseConfigured={isSupabaseConfigured()}>
      <AuthGate>
        <AppShell>{children}</AppShell>
      </AuthGate>
    </Providers>
  );
}
