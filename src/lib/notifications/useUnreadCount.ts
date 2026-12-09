'use client';

import { useEffect, useState } from 'react';

import { useAuth } from '@/components/providers/AuthProvider';
import { getBrowserSupabase } from '@/lib/supabase/client';

const POLL_INTERVAL_MS = 45_000;

/**
 * Self-contained unread-notification count, deliberately independent of
 * <NotificationsProvider>'s context: this hook is used from the nav shell,
 * which must never crash if it ends up rendered outside that provider.
 * Returns 0 whenever signed out, Supabase is not configured, or the query
 * fails — never throws.
 */
export function useUnreadNotificationsCount(): number {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [count, setCount] = useState(0);

  useEffect(() => {
    // Nothing to poll when signed out or unconfigured; the hook already
    // returns 0 in that case below, so there's no state to reset here.
    if (userId === null) return;
    const supabase = getBrowserSupabase();
    if (supabase === null) return;
    let cancelled = false;

    const check = () => {
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .is('read_at', null)
        .then(({ count: result, error }) => {
          if (cancelled) return;
          setCount(error || result === null ? 0 : result);
        });
    };
    check();

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      check();
    }, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [userId]);

  return userId === null ? 0 : count;
}
