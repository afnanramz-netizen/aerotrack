'use client';

import { useSyncExternalStore } from 'react';

import { DEFAULT_PREFERENCES, preferencesEqual, sanitizePreferences, type Preferences } from './preferences';

/**
 * Preferences live in a tiny external store backed by localStorage, read
 * through useSyncExternalStore. That gives every component the same values,
 * keeps tabs in sync, and avoids hydration mismatches: the server and the
 * first client render both use the defaults, then the stored values apply.
 */

const STORAGE_KEY = 'aerotrack:preferences:v1';

let current: Preferences = DEFAULT_PREFERENCES;
let loaded = false;
const listeners = new Set<() => void>();

function readStorage(): Preferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === null ? DEFAULT_PREFERENCES : sanitizePreferences(JSON.parse(raw));
  } catch {
    // Storage can be unavailable (private mode, blocked): use defaults.
    return DEFAULT_PREFERENCES;
  }
}

function ensureLoaded(): void {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  current = readStorage();
}

function emit(): void {
  for (const listener of listeners) listener();
}

function persist(): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Not being able to persist is not an error worth surfacing.
  }
}

function onStorage(event: StorageEvent): void {
  if (event.key !== STORAGE_KEY) return;
  const next = readStorage();
  if (preferencesEqual(next, current)) return;
  current = next;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', onStorage);
  };
}

function getSnapshot(): Preferences {
  ensureLoaded();
  return current;
}

function getServerSnapshot(): Preferences {
  return DEFAULT_PREFERENCES;
}

export function getPreferences(): Preferences {
  return getSnapshot();
}

/** Applies a partial change, persists it and notifies subscribers. */
export function updatePreferences(patch: Partial<Preferences>): void {
  ensureLoaded();
  const next = sanitizePreferences({ ...current, ...patch }, current);
  if (preferencesEqual(next, current)) return;
  current = next;
  persist();
  emit();
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
