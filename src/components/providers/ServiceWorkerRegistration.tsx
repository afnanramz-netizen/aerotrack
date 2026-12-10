'use client';

import { useEffect } from 'react';

/**
 * Registers public/sw.js unconditionally (not just for users who opt into
 * push). "Add to Home Screen" installability needs a controlling service
 * worker present regardless of push subscription state.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Non-fatal: the app works the same without an installable PWA.
    });
  }, []);

  return null;
}
