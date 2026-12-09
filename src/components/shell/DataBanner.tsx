'use client';

import { useNow } from '@/hooks/useNow';
import { formatZulu } from '@/lib/units';

import { useFlightData } from '../providers/FlightDataProvider';
import { Button } from '../ui/Button';
import { formatWait } from '../ui/feedback';
import { WarningIcon } from '../ui/icons';

/**
 * A strip under the top bar that appears whenever the traffic on screen is
 * not live OpenSky data: simulated (demo mode) or stale (last good update).
 * It stays visible on every page for as long as that is the case.
 */
export function DataBanner() {
  const { status, timing, error, retryAt, refresh, setDemoMode } = useFlightData();
  const now = useNow(1000);

  if (status === 'simulated') {
    return (
      <div
        role="status"
        className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-caution/50 bg-caution/10 px-4 py-2 text-sm"
      >
        <WarningIcon size={16} className="shrink-0 text-caution" />
        <p className="min-w-0 flex-1 text-ink">
          <strong className="text-caution">Simulated traffic.</strong> These aircraft are generated for
          demonstration. They are not real flights.
        </p>
        <Button size="sm" onClick={() => setDemoMode(false)}>
          Return to live data
        </Button>
      </div>
    );
  }

  if (status === 'stale') {
    const retryIn = retryAt !== null && now !== null ? Math.max(0, (retryAt - now) / 1000) : null;
    return (
      <div
        role="status"
        className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-caution/50 bg-caution/10 px-4 py-2 text-sm"
      >
        <WarningIcon size={16} className="shrink-0 text-caution" />
        <p className="min-w-0 flex-1 text-ink">
          <strong className="text-caution">Not updating.</strong> Showing the last good data
          {timing !== null ? ` from ${formatZulu(timing.snapshotTime)}` : ''}.{' '}
          <span className="text-ink-2">
            {error?.message}
            {retryIn !== null && retryIn > 0 ? ` Next attempt in ${formatWait(retryIn)}.` : ''}
          </span>
        </p>
        <Button size="sm" onClick={refresh}>
          Try now
        </Button>
      </div>
    );
  }

  return null;
}
