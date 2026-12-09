'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

import { cn } from '@/lib/cn';
import type { Aircraft } from '@/lib/types';

import { useAuth } from '../providers/AuthProvider';
import { useFavorites } from '../providers/FavoritesProvider';
import { useToast } from '../providers/ToastProvider';
import { StarIcon } from '../ui/icons';

interface FavoriteButtonProps {
  aircraft: Pick<Aircraft, 'icao24' | 'callsign' | 'originCountry' | 'simulated'>;
  className?: string;
}

/** Saves or removes an aircraft from the signed-in user's saved flights. */
export function FavoriteButton({ aircraft, className }: FavoriteButtonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { configured } = useAuth();
  const { isSaved, toggle } = useFavorites();
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);

  const saved = isSaved(aircraft.icao24);
  const label = saved ? 'Remove from saved flights' : 'Save this flight';

  const onClick = async () => {
    if (aircraft.simulated) {
      notify('info', 'Simulated aircraft cannot be saved.');
      return;
    }
    if (!configured) {
      notify('info', 'Saving flights needs accounts, which are not set up on this deployment yet.');
      return;
    }
    setBusy(true);
    try {
      const result = await toggle(aircraft);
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
      aria-pressed={saved}
      title={label}
      disabled={busy}
      onClick={() => void onClick()}
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md transition-colors disabled:opacity-60',
        saved ? 'text-caution hover:bg-caution/10' : 'text-ink-2 hover:bg-night-700 hover:text-ink',
        className,
      )}
    >
      <StarIcon size={20} filled={saved} />
    </button>
  );
}
