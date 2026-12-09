'use client';

import type { ReactNode } from 'react';

import type { SessionUser } from '@/lib/supabase/config';

import { AuthProvider } from './AuthProvider';
import { FavoritesProvider } from './FavoritesProvider';
import { FlightDataProvider } from './FlightDataProvider';
import { PreferencesSync } from './PreferencesSync';
import { ToastProvider } from './ToastProvider';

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
          <FlightDataProvider>
            <PreferencesSync />
            {children}
          </FlightDataProvider>
        </FavoritesProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
