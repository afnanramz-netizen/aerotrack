'use client';

import { useMemo, useState } from 'react';

import { useApiResource } from '@/hooks/useApiResource';
import { usePreferences } from '@/lib/preferences-store';
import { MAX_NOTE_LENGTH, type SavedFlight } from '@/lib/supabase/data';
import type { Aircraft, AircraftSearchPayload } from '@/lib/types';
import { altitude, speed, withUnit, type UnitSystem } from '@/lib/units';
import { MAX_ICAO24_LIST } from '@/lib/validation';
import { decodeAircraft, isWireRow } from '@/lib/wire';

import { useAuth } from '../providers/AuthProvider';
import { useFavorites } from '../providers/FavoritesProvider';
import { useFlightData } from '../providers/FlightDataProvider';
import { Button, ButtonLink, IconButton } from '../ui/Button';
import { Chip, EmptyState, LoadingBlock } from '../ui/feedback';
import { TrashIcon } from '../ui/icons';
import { BadgeBoard } from './BadgeBoard';

const savedDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function formatSavedDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : savedDate.format(date);
}

export function SavedView() {
  const { user, configured } = useAuth();
  const { items, loading, error, reload } = useFavorites();
  const { demoMode } = useFlightData();
  const { units } = usePreferences();

  // Look every saved aircraft up in the whole-network snapshot.
  const ids = useMemo(() => items.slice(0, MAX_ICAO24_LIST).map((item) => item.icao24), [items]);
  const live = useApiResource<AircraftSearchPayload>(
    ids.length > 0 && !demoMode ? `/api/flights/search?icao24=${ids.join(',')}` : null,
  );
  const liveById = useMemo(() => {
    const map = new Map<string, Aircraft>();
    for (const row of live.data?.rows ?? []) {
      if (isWireRow(row)) {
        const aircraft = decodeAircraft(row);
        map.set(aircraft.icao24, aircraft);
      }
    }
    return map;
  }, [live.data]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-6 md:py-8">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">Saved flights</h1>
            <p className="mt-1 text-sm text-ink-2">Aircraft you have saved, with where they are right now.</p>
          </div>
          {user !== null && items.length > 0 ? (
            <Button size="sm" variant="ghost" onClick={live.reload} disabled={live.loading || demoMode}>
              Update positions
            </Button>
          ) : null}
        </header>

        <div className="mt-6">
          {!configured ? (
            <EmptyState title="Accounts are not set up yet">
              Saving flights needs a Supabase project. Add NEXT_PUBLIC_SUPABASE_URL and
              NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local and run the SQL in supabase/migrations. The
              README walks through it.
            </EmptyState>
          ) : user === null ? (
            <EmptyState
              title="Sign in to save flights"
              action={
                <>
                  <ButtonLink href="/login?next=/saved" variant="primary" size="sm">
                    Sign in
                  </ButtonLink>
                  <ButtonLink href="/signup?next=/saved" size="sm">
                    Create an account
                  </ButtonLink>
                </>
              }
            >
              Saved flights are kept in your account so they follow you across devices.
            </EmptyState>
          ) : loading ? (
            <LoadingBlock label="Loading your saved flights" />
          ) : error !== null ? (
            <EmptyState title="Could not load your saved flights" action={<Button size="sm" onClick={reload}>Try again</Button>}>
              {error}
            </EmptyState>
          ) : items.length === 0 ? (
            <EmptyState
              title="Nothing saved yet"
              action={
                <ButtonLink href="/" variant="primary" size="sm">
                  Open the map
                </ButtonLink>
              }
            >
              Select an aircraft on the map and use the star to save it here.
            </EmptyState>
          ) : (
            <>
              <BadgeBoard items={items} />
              {demoMode ? (
                <p className="mb-3 text-xs text-ink-3">Live positions are not looked up while simulated traffic is on.</p>
              ) : live.error !== null ? (
                <p className="mb-3 text-xs text-caution">Live positions are unavailable: {live.error.message}</p>
              ) : null}
              <ul className="space-y-3">
                {items.map((item) => (
                  <SavedRow
                    key={item.id}
                    item={item}
                    live={liveById.get(item.icao24) ?? null}
                    liveKnown={live.data !== null}
                    units={units}
                  />
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface SavedRowProps {
  item: SavedFlight;
  live: Aircraft | null;
  /** False until the live lookup has answered at least once. */
  liveKnown: boolean;
  units: UnitSystem;
}

function SavedRow({ item, live, liveKnown, units }: SavedRowProps) {
  const { remove, updateNote } = useFavorites();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.note ?? '');
  const [saving, setSaving] = useState(false);

  const title = live?.callsign ?? item.callsign ?? item.icao24.toUpperCase();

  const saveNote = async () => {
    setSaving(true);
    const ok = await updateNote(item.id, draft);
    setSaving(false);
    if (ok) setEditing(false);
  };

  return (
    <li className="card p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h2 className="text-lg leading-tight font-bold text-ink">{title}</h2>
            {!liveKnown ? null : live === null ? (
              <Chip>No live position</Chip>
            ) : live.onGround ? (
              <Chip>On the ground</Chip>
            ) : (
              <Chip tone="live">Airborne</Chip>
            )}
          </div>
          <p className="mt-1 text-xs text-ink-3">
            <span className="font-mono">{item.icao24.toUpperCase()}</span>
            {item.originCountry ? `, registered in ${item.originCountry}` : ''}
            {item.createdAt ? `, saved ${formatSavedDate(item.createdAt)}` : ''}
            {item.callsign && live?.callsign && item.callsign !== live.callsign ? `, saved as ${item.callsign}` : ''}
          </p>
          {live !== null && !live.onGround ? (
            <p className="tabular mt-2 text-sm text-ink-2">
              {withUnit(altitude(live.baroAltitude ?? live.geoAltitude, units))}, {withUnit(speed(live.velocity, units))}
            </p>
          ) : null}
        </div>
        <ButtonLink href={`/?flight=${item.icao24}`} size="sm" variant={live !== null ? 'primary' : 'secondary'}>
          Open on map
        </ButtonLink>
        <IconButton label={`Remove ${title} from saved flights`} onClick={() => void remove(item.id)} className="h-8 w-8">
          <TrashIcon size={18} />
        </IconButton>
      </div>

      <div className="mt-3 border-t border-line pt-3">
        {editing ? (
          <div>
            <label className="block text-xs font-bold text-ink-2" htmlFor={`note-${item.id}`}>
              Note
            </label>
            <textarea
              id={`note-${item.id}`}
              value={draft}
              maxLength={MAX_NOTE_LENGTH}
              rows={2}
              onChange={(event) => setDraft(event.target.value)}
              className="mt-1.5 w-full resize-none rounded-md border border-line-strong bg-night-900 px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
            />
            <div className="mt-2 flex items-center gap-2">
              <Button size="sm" variant="primary" onClick={() => void saveNote()} disabled={saving}>
                Save note
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setDraft(item.note ?? '');
                  setEditing(false);
                }}
              >
                Cancel
              </Button>
              <span className="tabular ml-auto text-2xs text-ink-3">
                {draft.length} of {MAX_NOTE_LENGTH}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <p className={item.note ? 'text-sm whitespace-pre-wrap text-ink-2' : 'text-sm text-ink-3'}>
              {item.note ?? 'No note.'}
            </p>
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              {item.note ? 'Edit note' : 'Add note'}
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}
