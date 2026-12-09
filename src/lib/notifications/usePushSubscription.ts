'use client';

import { useCallback, useEffect, useState } from 'react';

import { useToast } from '@/components/providers/ToastProvider';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { addPushSubscription, removePushSubscription } from '@/lib/supabase/notifications';

interface PushSubscriptionState {
  supported: boolean;
  subscribed: boolean;
  busy: boolean;
  subscribe: () => Promise<void>;
  unsubscribe: () => Promise<void>;
}

/** Converts a URL-safe base64 VAPID public key into the Uint8Array PushManager expects. */
function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(normalized);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function arrayBufferToBase64(buffer: ArrayBuffer | null): string {
  if (buffer === null) return '';
  return window.btoa(String.fromCharCode(...new Uint8Array(buffer)));
}

/** Browser push subscribe/unsubscribe flow. Degrades gracefully when unsupported or unconfigured. */
export function usePushSubscription(): PushSubscriptionState {
  const { notify } = useToast();
  const supported =
    typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supported) return;
    let cancelled = false;
    navigator.serviceWorker
      .getRegistration('/sw.js')
      .then((registration) => registration?.pushManager.getSubscription() ?? null)
      .then((subscription) => {
        if (!cancelled) setSubscribed(subscription !== null);
      })
      .catch(() => {
        if (!cancelled) setSubscribed(false);
      });
    return () => {
      cancelled = true;
    };
  }, [supported]);

  const subscribe = useCallback(async () => {
    if (!supported) {
      notify('info', 'Browser push notifications are not supported in this browser.');
      return;
    }
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
    if (!publicKey) {
      notify('info', 'Browser push is not configured on this deployment yet.');
      return;
    }
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        notify('info', 'Notification permission was not granted.');
        return;
      }
      const registration = await navigator.serviceWorker.register('/sw.js');
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });
      const supabase = getBrowserSupabase();
      if (supabase === null) {
        notify('info', 'Accounts are not set up on this deployment yet.');
        return;
      }
      await addPushSubscription(supabase, {
        endpoint: subscription.endpoint,
        p256dh: arrayBufferToBase64(subscription.getKey('p256dh')),
        auth: arrayBufferToBase64(subscription.getKey('auth')),
      });
      setSubscribed(true);
      notify('success', 'Browser push notifications are on.');
    } catch {
      notify('error', 'Could not enable browser push notifications.');
    } finally {
      setBusy(false);
    }
  }, [notify, supported]);

  const unsubscribe = useCallback(async () => {
    if (!supported) return;
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration('/sw.js');
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const supabase = getBrowserSupabase();
        if (supabase !== null) await removePushSubscription(supabase, subscription.endpoint);
        await subscription.unsubscribe();
      }
      setSubscribed(false);
      notify('success', 'Browser push notifications are off.');
    } catch {
      notify('error', 'Could not disable browser push notifications.');
    } finally {
      setBusy(false);
    }
  }, [notify, supported]);

  return { supported, subscribed, busy, subscribe, unsubscribe };
}
