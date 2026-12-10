'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { useNow } from '@/hooks/useNow';
import { useLocale } from '@/lib/i18n/useLocale';
import { formatLocalTime, formatZulu } from '@/lib/units';

import { useAuth } from '../providers/AuthProvider';
import { buttonClass } from '../ui/Button';
import { AircraftIcon, GearIcon, SearchIcon, SignOutIcon, StarIcon, UserIcon } from '../ui/icons';
import { LanguageSwitcher } from './LanguageSwitcher';
import { SoundToggle } from './SoundToggle';
import { StatusPill } from './StatusPill';
import { ThemeToggle } from './ThemeToggle';

function ZuluClock() {
  const now = useNow(1000);
  return (
    <div
      className="hidden items-baseline gap-1.5 lg:flex"
      title="Coordinated Universal Time. Aviation writes it with a Z, for Zulu."
    >
      <span className="text-2xs text-ink-3">UTC</span>
      <time className="tabular font-mono text-sm text-ink" suppressHydrationWarning>
        {now !== null ? formatZulu(Math.floor(now / 1000)) : '--:--:--Z'}
      </time>
    </div>
  );
}

function LocalClock() {
  const now = useNow(30_000);
  return (
    <div className="flex items-baseline gap-1.5 lg:hidden" title="Your local time">
      <time className="tabular font-mono text-sm text-ink" suppressHydrationWarning>
        {now !== null ? formatLocalTime(Math.floor(now / 1000)) : '--:--'}
      </time>
    </div>
  );
}

function UserMenu() {
  const { user, signOut } = useAuth();
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (user === null) {
    return (
      <Link href="/login" className={buttonClass('secondary', 'sm', 'h-9')}>
        <UserIcon size={16} />
        <span className="hidden sm:inline">{t('topbar.signIn')}</span>
      </Link>
    );
  }

  const initial = (user.email ?? 'A').charAt(0).toUpperCase();

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 w-9 items-center justify-center rounded-full border border-accent/50 bg-accent/10 text-sm font-bold text-accent hover:bg-accent/20"
      >
        {initial}
      </button>
      {open ? (
        <div role="menu" className="glass absolute top-11 right-0 z-50 w-60 animate-rise rounded-lg p-1.5 shadow-xl">
          <p className="truncate px-2.5 py-2 text-xs text-ink-3" title={user.email ?? undefined}>
            {user.email ?? 'Signed in'}
          </p>
          <Link
            role="menuitem"
            href="/saved"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-night-700"
          >
            <StarIcon size={16} className="text-ink-3" />
            {t('userMenu.savedFlights')}
          </Link>
          <Link
            role="menuitem"
            href="/settings"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink hover:bg-night-700"
          >
            <GearIcon size={16} className="text-ink-3" />
            {t('userMenu.settings')}
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void signOut();
            }}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-ink hover:bg-night-700"
          >
            <SignOutIcon size={16} className="text-ink-3" />
            {t('userMenu.signOut')}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Brand() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-md" aria-label="ARCTIC GLASS home">
      <span className="flex h-8 w-8 items-center justify-center rounded-md border border-accent/40 bg-accent/10 text-accent">
        <AircraftIcon size={18} className="rotate-45" />
      </span>
      <span className="hidden text-[15px] font-bold tracking-[0.14em] text-ink sm:inline">ARCTIC GLASS</span>
    </Link>
  );
}

export function TopBar({ onOpenSearch }: { onOpenSearch: () => void }) {
  const { t } = useLocale();
  return (
    <header className="relative z-40 flex h-16 shrink-0 items-center gap-3 bg-night-900 px-4 shadow-[0_1px_0_rgba(16,36,61,0.06)] md:px-5">
      <Brand />

      <button
        type="button"
        onClick={onOpenSearch}
        aria-label={t('topbar.searchPlaceholder')}
        aria-keyshortcuts="Meta+K Control+K"
        className="ml-1 flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-md border border-line bg-night-800 px-3 text-left text-sm text-ink-3 transition-colors hover:border-line-strong hover:text-ink-2 md:max-w-md"
      >
        <SearchIcon size={16} className="shrink-0" />
        <span className="truncate">{t('topbar.searchPlaceholder')}</span>
        <kbd className="ml-auto hidden shrink-0 rounded border border-line-strong px-1.5 py-0.5 font-mono text-2xs text-ink-3 md:inline">
          Ctrl K
        </kbd>
      </button>

      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-3">
        <LocalClock />
        <ZuluClock />
        <StatusPill />
        <LanguageSwitcher />
        <div className="hidden sm:block">
          <SoundToggle />
        </div>
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
