export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'arcticglass-theme';

/** The explicit choice the user made, or null if they have never chosen (follows the OS setting until they do). */
export function getStoredThemeMode(): ThemeMode | null {
  if (typeof window === 'undefined') return null;
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  return stored === 'light' || stored === 'dark' ? stored : null;
}

export function applyThemeMode(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', mode === 'dark');
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Private browsing or a full storage quota: the toggle still works for this page load.
  }
}

/**
 * Inline script source, run from the root layout before the page paints, so
 * there is no flash of the wrong theme while React hydrates. Must stay
 * plain, old-style JS: it runs before any bundle loads and before any
 * polyfill. Keep it in sync with getStoredThemeMode()/applyThemeMode() above.
 */
export const NO_FLASH_THEME_SCRIPT = `(function(){try{var m=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});var dark=m?m==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(dark)document.documentElement.classList.add('dark');}catch(e){}})();`;
