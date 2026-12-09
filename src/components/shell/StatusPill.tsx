'use client';

import { useEffect, useRef, useState } from 'react';

import { useNow } from '@/hooks/useNow';
import { cn } from '@/lib/cn';
import { formatAge, formatInteger, formatZulu } from '@/lib/units';

import { useFlightData, type TrafficStatus } from '../providers/FlightDataProvider';
import { Button } from '../ui/Button';
import { RefreshIcon } from '../ui/icons';

const STATUS_LABEL: Record<TrafficStatus, string> = {
  loading: 'Connecting',
  live: 'Live',
  stale: 'Stale',
  error: 'No data',
  simulated: 'Simulated',
};

const STATUS_COLOR: Record<TrafficStatus, { dot: string; text: string; border: string }> = {
  loading: { dot: 'bg-ink-3', text: 'text-ink-2', border: 'border-line-strong' },
  live: { dot: 'bg-live', text: 'text-live', border: 'border-live/40' },
  stale: { dot: 'bg-caution', text: 'text-caution', border: 'border-caution/50' },
  error: { dot: 'bg-alert', text: 'text-alert', border: 'border-alert/50' },
  simulated: { dot: 'bg-caution', text: 'text-caution', border: 'border-caution/50' },
};

/**
 * The data-state indicator in the top bar. Always says in words whether the
 * traffic on screen is live, stale or simulated; opening it shows where the
 * data comes from and how fresh it is.
 */
export function StatusPill() {
  const { status, aircraft, timing, meta, coverage, error, refresh, demoMode } = useFlightData();
  const now = useNow(1000);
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

  const colors = STATUS_COLOR[status];
  const ageSeconds = timing !== null && now !== null ? (now - timing.snapshotClientMs) / 1000 : null;
  const hasData = status === 'live' || status === 'stale' || status === 'simulated';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
        className={cn(
          'flex h-9 items-center gap-2 rounded-full border bg-night-800 px-3 text-xs transition-colors hover:bg-night-700',
          colors.border,
        )}
      >
        <span className="relative flex h-2 w-2">
          {status === 'live' ? (
            <span aria-hidden="true" className={cn('absolute inset-0 animate-pulse-ring rounded-full', colors.dot)} />
          ) : null}
          <span aria-hidden="true" className={cn('relative h-2 w-2 rounded-full', colors.dot)} />
        </span>
        <span className={cn('font-bold', colors.text)}>{STATUS_LABEL[status]}</span>
        {hasData ? (
          <span className="tabular hidden text-ink-2 sm:inline">{formatInteger(aircraft.length)} aircraft</span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Data source"
          className="glass absolute top-11 right-0 z-50 w-72 animate-rise rounded-lg p-4 text-xs shadow-xl"
        >
          <p className="text-sm font-bold text-ink">
            {demoMode ? 'Simulated traffic' : 'The OpenSky Network'}
          </p>
          <p className="mt-1 text-ink-2">
            {demoMode
              ? 'Generated aircraft for demonstration. None of this is real traffic.'
              : 'Live ADS-B and MLAT reports collected by volunteer receivers. Coverage depends on where receivers are.'}
          </p>

          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            <dt className="text-ink-3">State</dt>
            <dd className={cn('text-right font-bold', colors.text)}>{STATUS_LABEL[status]}</dd>

            <dt className="text-ink-3">Aircraft</dt>
            <dd className="tabular text-right text-ink">{hasData ? formatInteger(aircraft.length) : '—'}</dd>

            <dt className="text-ink-3">Area</dt>
            <dd className="text-right text-ink">
              {demoMode ? 'Demo routes' : coverage === null ? 'Whole network' : 'Current map view'}
            </dd>

            <dt className="text-ink-3">Data time</dt>
            <dd className="tabular text-right text-ink">
              {timing !== null ? formatZulu(timing.snapshotTime) : '—'}
              {ageSeconds !== null ? <span className="text-ink-3"> ({formatAge(ageSeconds)})</span> : null}
            </dd>

            {!demoMode && meta !== null ? (
              <>
                <dt className="text-ink-3">Access</dt>
                <dd className="text-right text-ink">
                  {meta.authMode === 'oauth' ? 'API client (OAuth2)' : 'Anonymous'}
                </dd>
                <dt className="text-ink-3">Credits left</dt>
                <dd className="tabular text-right text-ink">
                  {meta.creditsRemaining !== null ? formatInteger(meta.creditsRemaining) : 'Not reported'}
                </dd>
              </>
            ) : null}
          </dl>

          {error !== null && status !== 'simulated' ? (
            <p className="mt-3 rounded-md border border-caution/40 bg-caution/5 px-2.5 py-2 text-ink-2">
              {error.message}
            </p>
          ) : null}

          {!demoMode ? (
            <Button
              size="sm"
              className="mt-3 w-full"
              onClick={() => {
                refresh();
                setOpen(false);
              }}
            >
              <RefreshIcon size={14} />
              Update now
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
