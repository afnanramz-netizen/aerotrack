'use client';

import { useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/cn';
import { LOCALES } from '@/lib/i18n/locales';
import { useLocale } from '@/lib/i18n/useLocale';

import { GlobeIcon } from '../ui/icons';

/** Dropdown language picker. Each entry shows its own name, never translated. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useLocale();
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

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        type="button"
        aria-label={t('language.label')}
        title={t('language.label')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-ink-2 transition-all active:translate-y-px hover:bg-night-700 hover:text-ink hover:shadow-[0_2px_6px_-2px_rgba(0,0,0,0.2)]"
      >
        <GlobeIcon size={18} />
      </button>
      {open ? (
        <div role="menu" className="glass absolute top-11 right-0 z-50 w-44 animate-rise rounded-lg p-1.5 shadow-xl">
          {LOCALES.map((entry) => (
            <button
              key={entry.code}
              type="button"
              role="menuitemradio"
              aria-checked={entry.code === locale}
              onClick={() => {
                setLocale(entry.code);
                setOpen(false);
              }}
              className={cn(
                'flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm',
                entry.code === locale ? 'bg-accent/10 font-bold text-accent' : 'text-ink hover:bg-night-700',
              )}
            >
              {entry.nativeName}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
