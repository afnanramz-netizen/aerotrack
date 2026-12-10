'use client';

import { useEffect, useRef, type ReactNode } from 'react';

import { useLocale } from '@/lib/i18n/useLocale';

import { useAuth } from '../providers/AuthProvider';
import { useToast } from '../providers/ToastProvider';
import { AircraftScene } from './AircraftScene';
import { GatePanel } from './GatePanel';

/**
 * Wraps the whole app shell. While a visitor is anonymous (and Supabase is
 * actually configured), the real page keeps rendering live behind a dimmed
 * glass scrim: `inert` disables pointer/keyboard/a11y-tree interaction with
 * it directly rather than just covering it visually. There is no proxy
 * redirect for this — a redirect would serve a different page entirely,
 * which would hide the very dashboard this is meant to show off. See
 * src/proxy.ts for the (separate, still-active) hard redirect used by
 * /saved, /alerts and /notifications, which have nothing to show an
 * anonymous visitor anyway.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { user, configured } = useAuth();
  const { notify } = useToast();
  const { t } = useLocale();
  const locked = configured && user === null;
  const panelRef = useRef<HTMLDivElement>(null);
  const wasLocked = useRef(locked);

  useEffect(() => {
    if (locked && !wasLocked.current) {
      const firstField = panelRef.current?.querySelector<HTMLElement>('input, button');
      firstField?.focus();
    }
    wasLocked.current = locked;
  }, [locked]);

  const onBackdropClick = () => {
    notify('info', t('auth.gateWelcomeMessage'));
  };

  return (
    <>
      <div inert={locked ? true : undefined}>{children}</div>
      {locked ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('auth.gateSubtitle')}
          className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[#050B18]/80 p-4 backdrop-blur-xl"
          onClick={onBackdropClick}
        >
          <AircraftScene />
          <div ref={panelRef} onClick={(event) => event.stopPropagation()}>
            <GatePanel />
          </div>
        </div>
      ) : null}
    </>
  );
}
