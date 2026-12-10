'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { NotificationPreferences, NotificationRow } from '@/lib/notifications/types';
import { useLocationTracking } from '@/lib/notifications/useLocationTracking';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { DataError } from '@/lib/supabase/data';
import {
  deleteNotification,
  getNotificationPreferences,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  saveNotificationPreferences,
} from '@/lib/supabase/notifications';

import { useAuth } from './AuthProvider';
import { useToast } from './ToastProvider';

const POLL_INTERVAL_MS = 45_000;

interface NotificationsContextValue {
  items: NotificationRow[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  preferences: NotificationPreferences | null;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  remove: (id: string) => Promise<void>;
  savePreferences: (
    prefs: Pick<NotificationPreferences, 'emailEnabled' | 'pushEnabled' | 'inAppEnabled' | 'proximityAlertsEnabled'>,
  ) => Promise<boolean>;
  reload: () => void;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

interface Loaded {
  userId: string;
  nonce: number;
  items: NotificationRow[];
  preferences: NotificationPreferences | null;
  error: string | null;
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof DataError ? error.message : fallback;
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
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

    const load = () => {
      Promise.all([listNotifications(supabase), getNotificationPreferences(supabase, userId)]).then(
        ([items, preferences]) => {
          if (!cancelled) setLoaded({ userId, nonce, items, preferences, error: null });
        },
        (error: unknown) => {
          if (!cancelled) {
            setLoaded({
              userId,
              nonce,
              items: [],
              preferences: null,
              error: messageOf(error, 'Could not load your notifications.'),
            });
          }
        },
      );
    };
    load();

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      load();
    }, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [userId, nonce]);

  const current = loaded !== null && loaded.userId === userId ? loaded : null;
  const items = useMemo(() => current?.items ?? [], [current]);
  const unreadCount = useMemo(() => items.filter((item) => item.readAt === null).length, [items]);

  const setItems = useCallback(
    (update: (items: NotificationRow[]) => NotificationRow[]) => {
      setLoaded((previous) =>
        previous !== null && previous.userId === userId ? { ...previous, items: update(previous.items) } : previous,
      );
    },
    [userId],
  );

  const markRead = useCallback(
    async (id: string) => {
      const supabase = getBrowserSupabase();
      if (supabase === null) return;
      const before = items;
      setItems((list) => list.map((item) => (item.id === id ? { ...item, readAt: new Date().toISOString() } : item)));
      try {
        await markNotificationRead(supabase, id);
      } catch (error) {
        setItems(() => before);
        notify('error', messageOf(error, 'Could not mark this notification as read.'));
      }
    },
    [items, notify, setItems],
  );

  const markAllRead = useCallback(async () => {
    const supabase = getBrowserSupabase();
    if (supabase === null) return;
    const before = items;
    const now = new Date().toISOString();
    setItems((list) => list.map((item) => (item.readAt === null ? { ...item, readAt: now } : item)));
    try {
      await markAllNotificationsRead(supabase);
    } catch (error) {
      setItems(() => before);
      notify('error', messageOf(error, 'Could not mark all notifications as read.'));
    }
  }, [items, notify, setItems]);

  const remove = useCallback(
    async (id: string) => {
      const supabase = getBrowserSupabase();
      if (supabase === null) return;
      const before = items;
      setItems((list) => list.filter((item) => item.id !== id));
      try {
        await deleteNotification(supabase, id);
      } catch (error) {
        setItems(() => before);
        notify('error', messageOf(error, 'Could not delete this notification.'));
      }
    },
    [items, notify, setItems],
  );

  const savePreferences = useCallback(
    async (
      prefs: Pick<NotificationPreferences, 'emailEnabled' | 'pushEnabled' | 'inAppEnabled' | 'proximityAlertsEnabled'>,
    ) => {
      const supabase = getBrowserSupabase();
      if (supabase === null || userId === null) return false;
      const before = current?.preferences ?? null;
      setLoaded((previous) =>
        previous !== null && previous.userId === userId
          ? { ...previous, preferences: { userId, updatedAt: new Date().toISOString(), ...prefs } }
          : previous,
      );
      try {
        await saveNotificationPreferences(supabase, userId, prefs);
        notify('success', 'Notification preferences saved.');
        return true;
      } catch (error) {
        setLoaded((previous) =>
          previous !== null && previous.userId === userId ? { ...previous, preferences: before } : previous,
        );
        notify('error', messageOf(error, 'Could not save your notification preferences.'));
        return false;
      }
    },
    [current, notify, userId],
  );

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  // Kept fresh in the background (of this tab) whenever the user has opted
  // in, so the scheduled job has a recent "last known location" to check
  // proximity alerts against even when the app is next closed.
  useLocationTracking(current?.preferences?.proximityAlertsEnabled ?? false);

  const value = useMemo<NotificationsContextValue>(
    () => ({
      items,
      unreadCount,
      loading: userId !== null && (current === null || current.nonce !== nonce),
      error: current?.error ?? null,
      preferences: current?.preferences ?? null,
      markRead,
      markAllRead,
      remove,
      savePreferences,
      reload,
    }),
    [items, unreadCount, userId, current, nonce, markRead, markAllRead, remove, savePreferences, reload],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): NotificationsContextValue {
  const context = useContext(NotificationsContext);
  if (context === null) throw new Error('useNotifications must be used inside <NotificationsProvider>');
  return context;
}
