'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { isIcao24 } from '@/lib/aircraft-meta';
import type { AlertConditions, WatchAlert, WatchTargetType } from '@/lib/notifications/types';
import { getBrowserSupabase } from '@/lib/supabase/client';
import {
  addWatchAlert,
  listWatchAlerts,
  removeWatchAlert,
  setWatchAlertEnabled,
  updateWatchAlertConditions,
} from '@/lib/supabase/watchAlerts';
import { DataError } from '@/lib/supabase/data';
import type { Aircraft } from '@/lib/types';

import { useAuth } from './AuthProvider';
import { useToast } from './ToastProvider';

export type WatchToggleResult = 'added' | 'removed' | 'needs-sign-in' | 'unavailable' | 'failed';

interface WatchAlertsContextValue {
  items: WatchAlert[];
  loading: boolean;
  error: string | null;
  isWatched: (targetType: WatchTargetType, targetIdentifier: string) => boolean;
  toggleAircraft: (
    aircraft: Pick<Aircraft, 'icao24' | 'callsign' | 'originCountry' | 'simulated'>,
  ) => Promise<WatchToggleResult>;
  toggleAirport: (code: string, name: string) => Promise<WatchToggleResult>;
  remove: (id: string) => Promise<void>;
  setEnabled: (id: string, enabled: boolean) => Promise<void>;
  updateConditions: (id: string, conditions: AlertConditions) => Promise<void>;
  reload: () => void;
}

const WatchAlertsContext = createContext<WatchAlertsContextValue | null>(null);

interface Loaded {
  userId: string;
  nonce: number;
  items: WatchAlert[];
  error: string | null;
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof DataError ? error.message : fallback;
}

export function WatchAlertsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { notify } = useToast();
  const userId = user?.id ?? null;

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (userId === null) return;
    const supabase = getBrowserSupabase();
    if (supabase === null) return;
    let cancelled = false;
    listWatchAlerts(supabase).then(
      (items) => {
        if (!cancelled) setLoaded({ userId, nonce, items, error: null });
      },
      (error: unknown) => {
        if (!cancelled) {
          setLoaded({ userId, nonce, items: [], error: messageOf(error, 'Could not load your watch alerts.') });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [userId, nonce]);

  const current = loaded !== null && loaded.userId === userId ? loaded : null;
  const items = useMemo(() => current?.items ?? [], [current]);
  const watchedKeys = useMemo(
    () => new Set(items.map((item) => `${item.targetType}:${item.targetIdentifier}`)),
    [items],
  );

  const setItems = useCallback(
    (update: (items: WatchAlert[]) => WatchAlert[]) => {
      setLoaded((previous) =>
        previous !== null && previous.userId === userId ? { ...previous, items: update(previous.items) } : previous,
      );
    },
    [userId],
  );

  const isWatched = useCallback(
    (targetType: WatchTargetType, targetIdentifier: string) => watchedKeys.has(`${targetType}:${targetIdentifier}`),
    [watchedKeys],
  );

  const remove = useCallback(
    async (id: string) => {
      const supabase = getBrowserSupabase();
      if (supabase === null) return;
      const before = items;
      setItems((list) => list.filter((item) => item.id !== id));
      try {
        await removeWatchAlert(supabase, id);
      } catch (error) {
        setItems(() => before);
        notify('error', messageOf(error, 'Could not remove this watch alert.'));
      }
    },
    [items, notify, setItems],
  );

  const addTarget = useCallback(
    async (
      targetType: WatchTargetType,
      targetIdentifier: string,
      targetName: string | null,
      alertConditions: AlertConditions,
    ): Promise<WatchToggleResult> => {
      const supabase = getBrowserSupabase();
      if (supabase === null) return 'unavailable';
      if (userId === null) return 'needs-sign-in';

      const existing = items.find((item) => item.targetType === targetType && item.targetIdentifier === targetIdentifier);
      if (existing) {
        await remove(existing.id);
        return 'removed';
      }
      try {
        const added = await addWatchAlert(supabase, { targetType, targetIdentifier, targetName, alertConditions });
        setItems((list) => [added, ...list.filter((item) => item.id !== added.id)]);
        notify('success', `Watching ${targetName ?? targetIdentifier.toUpperCase()}.`);
        return 'added';
      } catch (error) {
        notify('error', messageOf(error, 'Could not add this watch alert.'));
        return 'failed';
      }
    },
    [items, notify, remove, setItems, userId],
  );

  const toggleAircraft = useCallback<WatchAlertsContextValue['toggleAircraft']>(
    async (aircraft) => {
      if (aircraft.simulated || !isIcao24(aircraft.icao24)) {
        notify('info', 'Simulated aircraft cannot be watched.');
        return 'unavailable';
      }
      return addTarget('aircraft', aircraft.icao24, aircraft.callsign, { becomesActive: true });
    },
    [addTarget, notify],
  );

  const toggleAirport = useCallback<WatchAlertsContextValue['toggleAirport']>(
    async (code, name) => addTarget('airport', code, name, { activityNearby: true }),
    [addTarget],
  );

  const setEnabled = useCallback(
    async (id: string, enabled: boolean) => {
      const supabase = getBrowserSupabase();
      if (supabase === null) return;
      const before = items;
      setItems((list) => list.map((item) => (item.id === id ? { ...item, enabled } : item)));
      try {
        await setWatchAlertEnabled(supabase, id, enabled);
      } catch (error) {
        setItems(() => before);
        notify('error', messageOf(error, 'Could not update this watch alert.'));
      }
    },
    [items, notify, setItems],
  );

  const updateConditions = useCallback(
    async (id: string, conditions: AlertConditions) => {
      const supabase = getBrowserSupabase();
      if (supabase === null) return;
      const before = items;
      setItems((list) => list.map((item) => (item.id === id ? { ...item, alertConditions: conditions } : item)));
      try {
        await updateWatchAlertConditions(supabase, id, conditions);
      } catch (error) {
        setItems(() => before);
        notify('error', messageOf(error, 'Could not update this watch alert.'));
      }
    },
    [items, notify, setItems],
  );

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  const value = useMemo<WatchAlertsContextValue>(
    () => ({
      items,
      loading: userId !== null && (current === null || current.nonce !== nonce),
      error: current?.error ?? null,
      isWatched,
      toggleAircraft,
      toggleAirport,
      remove,
      setEnabled,
      updateConditions,
      reload,
    }),
    [items, userId, current, nonce, isWatched, toggleAircraft, toggleAirport, remove, setEnabled, updateConditions, reload],
  );

  return <WatchAlertsContext.Provider value={value}>{children}</WatchAlertsContext.Provider>;
}

export function useWatchAlerts(): WatchAlertsContextValue {
  const context = useContext(WatchAlertsContext);
  if (context === null) throw new Error('useWatchAlerts must be used inside <WatchAlertsProvider>');
  return context;
}
