'use client';

import { useSyncExternalStore } from 'react';

import { useLocale } from '@/lib/i18n/useLocale';
import { applyThemeMode, type ThemeMode } from '@/lib/theme-mode';

import { IconButton } from '../ui/Button';
import { MoonIcon, SunIcon } from '../ui/icons';

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

function getSnapshot(): ThemeMode {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function getServerSnapshot(): ThemeMode {
  return 'light';
}

/**
 * Light/dark toggle. Reads the <html> class directly (set by an inline
 * script before hydration — see theme-mode.ts) instead of keeping its own
 * state, so it can never disagree with the theme that is actually applied.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { t } = useLocale();
  const mode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const next: ThemeMode = mode === 'dark' ? 'light' : 'dark';
  return (
    <IconButton
      label={mode === 'dark' ? t('theme.switchToLight') : t('theme.switchToDark')}
      className={className}
      onClick={() => applyThemeMode(next)}
    >
      {mode === 'dark' ? <SunIcon size={18} /> : <MoonIcon size={18} />}
    </IconButton>
  );
}
