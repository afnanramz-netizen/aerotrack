import { DEFAULT_LOCALE, isLocale, type Locale } from './locales';

/**
 * A tiny module-singleton store instead of React context: the same pattern
 * as theme-mode.ts. Keeps every consumer in sync via useSyncExternalStore
 * without needing a provider, and sidesteps the "setState in an effect on
 * mount" hydration problem entirely (see ThemeToggle.tsx for the same
 * reasoning applied to the colour theme).
 */

export const LOCALE_STORAGE_KEY = 'arcticglass-locale';

let cachedLocale: Locale | null = null;
const listeners = new Set<() => void>();

function detectLocale(): Locale {
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (stored !== null && isLocale(stored)) return stored;
  } catch {
    // Private browsing or a full storage quota: fall through to detection.
  }
  const browserLanguage = window.navigator.language.slice(0, 2).toLowerCase();
  return isLocale(browserLanguage) ? browserLanguage : DEFAULT_LOCALE;
}

/** The real, client-detected locale. Only valid in the browser. */
export function getLocaleSnapshot(): Locale {
  cachedLocale ??= detectLocale();
  return cachedLocale;
}

/** Always English: what the server rendered, so the first client render matches it exactly. */
export function getServerLocaleSnapshot(): Locale {
  return DEFAULT_LOCALE;
}

export function setLocale(next: Locale): void {
  cachedLocale = next;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    // Private browsing or a full storage quota: the choice still applies to this page load.
  }
  for (const listener of listeners) listener();
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
