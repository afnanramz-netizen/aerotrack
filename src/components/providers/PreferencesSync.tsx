'use client';

import { useEffect, useRef } from 'react';

import { preferencesEqual, type Preferences } from '@/lib/preferences';
import { getPreferences, updatePreferences, usePreferences } from '@/lib/preferences-store';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { loadPreferences, storePreferences } from '@/lib/supabase/data';

import { useAuth } from './AuthProvider';
import { useToast } from './ToastProvider';

const SAVE_DEBOUNCE_MS = 800;

/**
 * Keeps preferences in sync with the signed-in user's `user_preferences`
 * row: loads them once after sign-in (the account's values win), then saves
 * local changes back, debounced. Renders nothing. Guests keep using
 * localStorage only.
 */
export function PreferencesSync() {
  const { user } = useAuth();
  const { notify } = useToast();
  const preferences = usePreferences();
  const userId = user?.id ?? null;

  /** User whose stored preferences have been loaded in this session. */
  const loadedFor = useRef<string | null>(null);
  const lastStored = useRef<Preferences | null>(null);

  useEffect(() => {
    loadedFor.current = null;
    lastStored.current = null;
    if (userId === null) return;
    const supabase = getBrowserSupabase();
    if (supabase === null) return;

    let cancelled = false;
    loadPreferences(supabase, userId, getPreferences()).then(
      (remote) => {
        if (cancelled) return;
        if (remote !== null) {
          lastStored.current = remote;
          updatePreferences(remote);
        }
        loadedFor.current = userId;
      },
      () => {
        // Loading failed: keep local preferences and do not overwrite the
        // account's stored values with them.
      },
    );
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (userId === null || loadedFor.current !== userId) return;
    if (lastStored.current !== null && preferencesEqual(lastStored.current, preferences)) return;
    const supabase = getBrowserSupabase();
    if (supabase === null) return;

    const timer = window.setTimeout(() => {
      storePreferences(supabase, userId, preferences).then(
        () => {
          lastStored.current = preferences;
        },
        () => notify('error', 'Could not save your preferences to your account. They are kept on this device.'),
      );
    }, SAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [preferences, userId, notify]);

  return null;
}
