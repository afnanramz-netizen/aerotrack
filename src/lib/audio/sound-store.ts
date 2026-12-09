import { playChime } from './engine';

/**
 * Whether ambient cockpit sound is on, persisted like theme-mode.ts and
 * locale-store.ts: a module-singleton store read through
 * useSyncExternalStore, off by default so nothing ever plays without the
 * user opting in first.
 */

export const SOUND_STORAGE_KEY = 'arcticglass-sound';

let cachedEnabled: boolean | null = null;
const listeners = new Set<() => void>();

function readStored(): boolean {
  try {
    return window.localStorage.getItem(SOUND_STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

export function getSoundEnabledSnapshot(): boolean {
  cachedEnabled ??= readStored();
  return cachedEnabled;
}

export function getServerSoundEnabledSnapshot(): boolean {
  return false;
}

export function setSoundEnabled(enabled: boolean): void {
  cachedEnabled = enabled;
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // Private browsing or a full storage quota: the toggle still applies to this page load.
  }
  for (const listener of listeners) listener();
}

export function subscribeSoundEnabled(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Plays the selection chime only if the user has turned ambient sound on. */
export function playSelectionChime(): void {
  if (getSoundEnabledSnapshot()) playChime();
}
