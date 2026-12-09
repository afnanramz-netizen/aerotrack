'use client';

import { useNow } from '@/hooks/useNow';

import { useFlightData } from '../providers/FlightDataProvider';
import { Button } from '../ui/Button';
import { ErrorState, formatWait } from '../ui/feedback';

/**
 * Shown when there is no traffic data at all (first load failed). Explains
 * the failure and offers the two ways forward: retry, or look at clearly
 * labelled simulated traffic instead.
 */
export function TrafficUnavailable({ className }: { className?: string }) {
  const { error, retryAt, refresh, setDemoMode } = useFlightData();
  const now = useNow(1000);
  if (error === null) return null;

  const retryIn = retryAt !== null && now !== null ? Math.max(0, (retryAt - now) / 1000) : null;

  return (
    <div className={className}>
      <ErrorState
        failure={error}
        onRetry={refresh}
        action={
          <Button size="sm" variant="ghost" onClick={() => setDemoMode(true)}>
            Show simulated traffic
          </Button>
        }
      />
      <p className="mt-2 px-1 text-xs text-ink-3">
        {retryIn !== null && retryIn > 0
          ? `ARCTIC GLASS will try again automatically in ${formatWait(retryIn)}. `
          : ''}
        Simulated traffic is generated on this device and is always labelled as simulated.
      </p>
    </div>
  );
}
