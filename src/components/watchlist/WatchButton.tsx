'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

import { cn } from '@/lib/cn';
import type { Aircraft } from '@/lib/types';

import { useAuth } from '../providers/AuthProvider';
import { useToast } from '../providers/ToastProvider';
import { useWatchAlerts } from '../providers/WatchAlertsProvider';
import { BellIcon } from '../ui/icons';

interface WatchButtonProps {
  aircraft: Pick<Aircraft, 'icao24' | 'callsign' | 'originCountry' | 'simulated'>;
  className?: string;
}

/** Adds or removes an aircraft from the signed-in user's watch alerts. */
export function WatchButton({ aircraft, className }: WatchButtonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { configured } = useAuth();
  const { isWatched, toggleAircraft } = useWatchAlerts();
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);

  const watched = isWatched('aircraft', aircraft.icao24);
  const label = watched ? 'Remove from watch alerts' : 'Add to watchlist';

  const onClick = async () => {
    if (aircraft.simulated) {
      notify('info', 'Simulated aircraft cannot be watched.');
      return;
    }
    if (!configured) {
      notify('info', 'Watch alerts need accounts, which are not set up on this deployment yet.');
      return;
    }
    setBusy(true);
    try {
      const result = await toggleAircraft(aircraft);
      if (result === 'needs-sign-in') {
        const back = `${pathname}?flight=${encodeURIComponent(aircraft.icao24)}`;
        router.push(`/login?next=${encodeURIComponent(back)}`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={watched}
      title={label}
      disabled={busy}
      onClick={() => void onClick()}
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md transition-colors disabled:opacity-60',
        watched ? 'text-accent hover:bg-accent/10' : 'text-ink-2 hover:bg-night-700 hover:text-ink',
        className,
      )}
    >
      <BellIcon size={20} filled={watched} />
    </button>
  );
}
