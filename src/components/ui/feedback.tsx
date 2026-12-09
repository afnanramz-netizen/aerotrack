import type { ReactNode } from 'react';

import type { ApiFailure } from '@/lib/api-client';
import { cn } from '@/lib/cn';

import { Button } from './Button';
import { InfoIcon, WarningIcon } from './icons';

export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn('inline-block animate-sweep rounded-full border-2 border-line-strong border-t-accent', className)}
      style={{ width: size, height: size }}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-md bg-night-700', className)} />;
}

export function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 px-1 py-6 text-sm text-ink-2">
      <Spinner />
      <span>{label}</span>
    </div>
  );
}

interface StateProps {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Nothing to show yet: says why and what to do next. */
export function EmptyState({ title, children, action, className }: StateProps) {
  return (
    <div className={cn('rounded-lg border border-dashed border-line-strong px-5 py-8 text-center', className)}>
      <InfoIcon size={22} className="mx-auto text-ink-3" />
      <p className="mt-3 text-sm font-bold text-ink">{title}</p>
      {children ? <div className="mx-auto mt-1.5 max-w-md text-sm text-ink-2">{children}</div> : null}
      {action ? <div className="mt-4 flex justify-center gap-2">{action}</div> : null}
    </div>
  );
}

function failureTitle(failure: ApiFailure): string {
  switch (failure.code) {
    case 'RATE_LIMITED':
      return 'OpenSky credit allowance used up';
    case 'BUDGET_EXCEEDED':
      return 'Too many requests right now';
    case 'AUTH_FAILED':
      return 'OpenSky sign-in problem';
    case 'UPSTREAM_TIMEOUT':
      return 'OpenSky took too long to answer';
    case 'UPSTREAM_ERROR':
    case 'NETWORK_ERROR':
      return 'OpenSky is not answering';
    case 'OFFLINE':
      return 'No connection to ARCTIC GLASS';
    case 'NOT_FOUND':
      return 'Not found';
    default:
      return 'Could not load this';
  }
}

interface ErrorStateProps {
  failure: ApiFailure;
  onRetry?: () => void;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

/** A failed request: what went wrong and how to continue. */
export function ErrorState({ failure, onRetry, action, className, compact = false }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-lg border border-alert/40 bg-alert/5',
        compact ? 'px-3 py-3' : 'px-5 py-6',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <WarningIcon size={18} className="mt-0.5 shrink-0 text-alert" />
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink">{failureTitle(failure)}</p>
          <p className="mt-1 text-sm text-ink-2">{failure.message}</p>
          {failure.retryAfterSeconds !== null ? (
            <p className="mt-1 text-xs text-ink-3">
              Suggested wait: about {formatWait(failure.retryAfterSeconds)}.
            </p>
          ) : null}
          {onRetry || action ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {onRetry ? (
                <Button size="sm" onClick={onRetry}>
                  Try again
                </Button>
              ) : null}
              {action}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function formatWait(seconds: number): string {
  if (seconds < 90) return `${Math.max(1, Math.round(seconds))} seconds`;
  if (seconds < 5400) return `${Math.round(seconds / 60)} minutes`;
  return `${Math.round(seconds / 3600)} hours`;
}

type Tone = 'neutral' | 'live' | 'caution' | 'alert' | 'accent' | 'active';

const TONES: Record<Tone, string> = {
  neutral: 'border-line-strong text-ink-2',
  live: 'border-live/50 text-live',
  caution: 'border-caution/60 text-caution',
  alert: 'border-alert/60 text-alert',
  accent: 'border-accent/50 text-accent',
  active: 'border-active/60 text-active',
};

/** A small status label. Colour is always paired with the text itself. */
export function Chip({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-2xs font-bold whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
