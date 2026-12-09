'use client';

import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { getBrowserSupabase } from '@/lib/supabase/client';
import type { SessionUser } from '@/lib/supabase/config';

interface AuthContextValue {
  /** The signed-in user, or null for a guest. */
  user: SessionUser | null;
  /** False when Supabase env vars are missing: accounts are unavailable. */
  configured: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  /** User resolved on the server for the first render. */
  initialUser: SessionUser | null;
  configured: boolean;
  children: ReactNode;
}

export function AuthProvider({ initialUser, configured, children }: AuthProviderProps) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(initialUser);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (supabase === null) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const next: SessionUser | null = session?.user
        ? { id: session.user.id, email: session.user.email ?? null }
        : null;
      setUser((previous) => (previous?.id === next?.id && previous?.email === next?.email ? previous : next));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getBrowserSupabase();
    if (supabase !== null) await supabase.auth.signOut();
    setUser(null);
    // Re-render server components (and re-run proxy.ts) without the session.
    router.refresh();
  }, [router]);

  const value = useMemo(() => ({ user, configured, signOut }), [user, configured, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
