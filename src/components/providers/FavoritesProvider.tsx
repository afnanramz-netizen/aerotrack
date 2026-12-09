'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { isIcao24 } from '@/lib/aircraft-meta';
import { getBrowserSupabase } from '@/lib/supabase/client';
import {
  DataError,
  listSavedFlights,
  removeSavedFlight,
  saveFlight,
  updateSavedFlightNote,
  type SavedFlight,
} from '@/lib/supabase/data';
import type { Aircraft } from '@/lib/types';

import { useAuth } from './AuthProvider';
import { useToast } from './ToastProvider';

export type ToggleResult = 'saved' | 'removed' | 'needs-sign-in' | 'unavailable' | 'failed';

interface FavoritesContextValue {
  items: SavedFlight[];
  /** True until the first load for the current user has finished. */
  loading: boolean;
  error: string | null;
  isSaved: (icao24: string) => boolean;
  toggle: (aircraft: Pick<Aircraft, 'icao24' | 'callsign' | 'originCountry' | 'simulated'>) => Promise<ToggleResult>;
  remove: (id: string) => Promise<void>;
  updateNote: (id: string, note: string) => Promise<boolean>;
  reload: () => void;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

interface Loaded {
  userId: string;
  nonce: number;
  items: SavedFlight[];
  error: string | null;
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof DataError ? error.message : fallback;
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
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
    listSavedFlights(supabase).then(
      (items) => {
        if (!cancelled) setLoaded({ userId, nonce, items, error: null });
      },
      (error: unknown) => {
        if (!cancelled) {
          setLoaded({ userId, nonce, items: [], error: messageOf(error, 'Could not load your saved flights.') });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [userId, nonce]);

  const current = loaded !== null && loaded.userId === userId ? loaded : null;
  const items = useMemo(() => current?.items ?? [], [current]);
  const savedIds = useMemo(() => new Set(items.map((item) => item.icao24)), [items]);

  const setItems = useCallback(
    (update: (items: SavedFlight[]) => SavedFlight[]) => {
      setLoaded((previous) =>
        previous !== null && previous.userId === userId ? { ...previous, items: update(previous.items) } : previous,
      );
    },
    [userId],
  );

  const isSaved = useCallback((icao24: string) => savedIds.has(icao24), [savedIds]);

  const remove = useCallback(
    async (id: string) => {
      const supabase = getBrowserSupabase();
      if (supabase === null) return;
      const before = items;
      setItems((list) => list.filter((item) => item.id !== id));
      try {
        await removeSavedFlight(supabase, id);
      } catch (error) {
        setItems(() => before);
        notify('error', messageOf(error, 'Could not remove this flight.'));
      }
    },
    [items, notify, setItems],
  );

  const toggle = useCallback<FavoritesContextValue['toggle']>(
    async (aircraft) => {
      if (aircraft.simulated || !isIcao24(aircraft.icao24)) {
        notify('info', 'Simulated aircraft cannot be saved.');
        return 'unavailable';
      }
      const supabase = getBrowserSupabase();
      if (supabase === null) return 'unavailable';
      if (userId === null) return 'needs-sign-in';

      const existing = items.find((item) => item.icao24 === aircraft.icao24);
      if (existing) {
        await remove(existing.id);
        return 'removed';
      }
      try {
        const saved = await saveFlight(supabase, {
          icao24: aircraft.icao24,
          callsign: aircraft.callsign,
          originCountry: aircraft.originCountry,
        });
        setItems((list) => [saved, ...list.filter((item) => item.id !== saved.id)]);
        notify('success', `Saved ${aircraft.callsign ?? aircraft.icao24.toUpperCase()}.`);
        return 'saved';
      } catch (error) {
        notify('error', messageOf(error, 'Could not save this flight.'));
        return 'failed';
      }
    },
    [items, notify, remove, setItems, userId],
  );

  const updateNote = useCallback(
    async (id: string, note: string) => {
      const supabase = getBrowserSupabase();
      if (supabase === null) return false;
      try {
        const updated = await updateSavedFlightNote(supabase, id, note);
        setItems((list) => list.map((item) => (item.id === id ? updated : item)));
        return true;
      } catch (error) {
        notify('error', messageOf(error, 'Could not update the note.'));
        return false;
      }
    },
    [notify, setItems],
  );

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  const value = useMemo<FavoritesContextValue>(
    () => ({
      items,
      loading: userId !== null && (current === null || current.nonce !== nonce),
      error: current?.error ?? null,
      isSaved,
      toggle,
      remove,
      updateNote,
      reload,
    }),
    [items, userId, current, nonce, isSaved, toggle, remove, updateNote, reload],
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites(): FavoritesContextValue {
  const context = useContext(FavoritesContext);
  if (context === null) throw new Error('useFavorites must be used inside <FavoritesProvider>');
  return context;
}
