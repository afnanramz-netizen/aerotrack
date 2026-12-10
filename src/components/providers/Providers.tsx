'use client';

import type { ReactNode } from 'react';

import type { SessionUser } from '@/lib/supabase/config';

import { AuthProvider } from './AuthProvider';
import { FavoritesProvider } from './FavoritesProvider';
import { FlightDataProvider } from './FlightDataProvider';
import { NotificationsProvider } from './NotificationsProvider';
import { PreferencesSync } from './PreferencesSync';
import { ServiceWorkerRegistration } from './ServiceWorkerRegistration';
import { ToastProvider } from './ToastProvider';
import { WatchAlertsProvider } from './WatchAlertsProvider';

interface ProvidersProps {
  initialUser: SessionUser | null;
  supabaseConfigured: boolean;
  children: ReactNode;
}

export function Providers({ initialUser, supabaseConfigured, children }: ProvidersProps) {
  return (
    <ToastProvider>
      <AuthProvider initialUser={initialUser} configured={supabaseConfigured}>
        <FavoritesProvider>
          <WatchAlertsProvider>
            <NotificationsProvider>
              <FlightDataProvider>
                <PreferencesSync />
                <ServiceWorkerRegistration />
                {children}
              </FlightDataProvider>
            </NotificationsProvider>
          </WatchAlertsProvider>
        </FavoritesProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
