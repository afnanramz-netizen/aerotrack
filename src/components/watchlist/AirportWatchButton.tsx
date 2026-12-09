'use client';

import { useState } from 'react';

import { cn } from '@/lib/cn';

import { useAuth } from '../providers/AuthProvider';
import { useToast } from '../providers/ToastProvider';
import { useWatchAlerts } from '../providers/WatchAlertsProvider';
import { Button } from '../ui/Button';
import { BellIcon } from '../ui/icons';

interface AirportWatchButtonProps {
  airportCode: string;
  airportName: string;
  className?: string;
}

/** Adds or removes an airport from the signed-in user's watch alerts. */
export function AirportWatchButton({ airportCode, airportName, className }: AirportWatchButtonProps) {
  const { configured } = useAuth();
  const { isWatched, toggleAirport } = useWatchAlerts();
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);

  const watched = isWatched('airport', airportCode);

  const onClick = async () => {
    if (!configured) {
      notify('info', 'Watch alerts need accounts, which are not set up on this deployment yet.');
      return;
    }
    setBusy(true);
    try {
      const result = await toggleAirport(airportCode, airportName);
      if (result === 'needs-sign-in') {
        notify('info', 'Sign in to watch airports.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      size="sm"
      variant={watched ? 'primary' : 'secondary'}
      disabled={busy}
      onClick={() => void onClick()}
      className={cn(className)}
    >
      <BellIcon size={16} filled={watched} />
      {watched ? 'Watching airport' : 'Watch airport'}
    </Button>
  );
}
