import type { ReactNode } from 'react';

import { Providers } from '@/components/providers/Providers';
import { AppShell } from '@/components/shell/AppShell';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getSessionUser } from '@/lib/supabase/server';

/**
 * Layout for the application pages. Resolves the signed-in user on the
 * server so the first render already knows who is looking at it.
 *
 * Anonymous visitors can browse freely here (map, dashboard, airports);
 * nothing gates the app shell itself. Only the specific actions and pages
 * that actually need an account (saving a flight, watch alerts,
 * notifications, settings sync) ask for sign-in, each at the point it's
 * needed: see FavoriteButton's "needs-sign-in" redirect, the
 * sign-in-to-continue states in WatchAlertSettingsView/NotificationsView,
 * and the proxy's redirect for /saved, /alerts and /notifications.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  return (
    <Providers initialUser={user} supabaseConfigured={isSupabaseConfigured()}>
      <AppShell>{children}</AppShell>
    </Providers>
  );
}
