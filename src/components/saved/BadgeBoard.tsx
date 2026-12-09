import { useMemo } from 'react';

import { evaluateBadges } from '@/lib/badges';
import type { SavedFlight } from '@/lib/supabase/data';

import { MedalIcon } from '../ui/icons';

/** Spotter badges, computed on the fly from the saved flights already loaded for this page. */
export function BadgeBoard({ items }: { items: readonly SavedFlight[] }) {
  const badges = useMemo(() => evaluateBadges(items), [items]);
  const earnedCount = badges.filter((badge) => badge.earned).length;

  return (
    <section aria-labelledby="spotter-badges-heading" className="mb-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="spotter-badges-heading" className="text-sm font-bold text-ink">
          Spotter badges
        </h2>
        <p className="tabular text-xs text-ink-3">
          {earnedCount} of {badges.length} earned
        </p>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {badges.map((badge) => (
          <li
            key={badge.id}
            title={badge.earned ? badge.description : `${badge.description} (${badge.value}/${badge.target})`}
            className={
              badge.earned
                ? 'tilt-hover tilt-hover-active card flex flex-col items-center gap-1.5 border border-accent/30 bg-accent/5 p-3 text-center'
                : 'card flex flex-col items-center gap-1.5 p-3 text-center opacity-60'
            }
          >
            <MedalIcon size={26} filled={badge.earned} className={badge.earned ? 'text-accent' : 'text-ink-3'} />
            <p className={badge.earned ? 'text-xs font-bold text-ink' : 'text-xs font-bold text-ink-2'}>{badge.title}</p>
            {!badge.earned ? (
              <div className="h-1 w-full overflow-hidden rounded-full bg-night-700">
                <div className="h-full rounded-full bg-accent/50" style={{ width: `${Math.round(badge.progress * 100)}%` }} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
