'use client';

import { useMemo } from 'react';

import { useApiResource } from '@/hooks/useApiResource';
import { usePreferences } from '@/lib/preferences-store';
import type { Aircraft, AircraftSearchPayload } from '@/lib/types';
import { altitude, speed, withUnit, type UnitSystem } from '@/lib/units';
import { MAX_ICAO24_LIST } from '@/lib/validation';
import { decodeAircraft, isWireRow } from '@/lib/wire';

import { useAuth } from '../providers/AuthProvider';
import { useFlightData } from '../providers/FlightDataProvider';
import { useWatchAlerts } from '../providers/WatchAlertsProvider';
import { Button, ButtonLink, IconButton } from '../ui/Button';
import { Chip, EmptyState, LoadingBlock } from '../ui/feedback';
import { BellIcon, TrashIcon } from '../ui/icons';

function NotificationToggle({ enabled, onChange }: { enabled: boolean; onChange: (value: boolean) => void }) {
  const label = enabled ? 'Turn off notifications for this watch' : 'Turn on notifications for this watch';
  return (
    <IconButton label={label} active={enabled} aria-pressed={enabled} onClick={() => onChange(!enabled)} className="h-8 w-8">
      <BellIcon size={16} filled={enabled} />
    </IconButton>
  );
}

const watchedDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function formatWatchedDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : watchedDate.format(date);
}

export function WatchAlertsView() {
  const { user, configured } = useAuth();
  const { items, loading, error, reload, remove, setEnabled } = useWatchAlerts();
  const { demoMode } = useFlightData();
  const { units } = usePreferences();

  const aircraftWatches = useMemo(() => items.filter((item) => item.targetType === 'aircraft'), [items]);
  const airportWatches = useMemo(() => items.filter((item) => item.targetType === 'airport'), [items]);

  const ids = useMemo(() => aircraftWatches.slice(0, MAX_ICAO24_LIST).map((item) => item.targetIdentifier), [aircraftWatches]);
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
            <h1 className="font-display text-2xl font-bold text-ink">Watch alerts</h1>
            <p className="mt-1 text-sm text-ink-2">Aircraft and airports you follow, with notifications when activity happens.</p>
          </div>
          {user !== null && items.length > 0 ? (
            <ButtonLink href="/alerts/settings" size="sm">
              Alert settings
            </ButtonLink>
          ) : null}
        </header>

        <div className="mt-6">
          {!configured ? (
            <EmptyState title="Accounts are not set up yet">
              Watch alerts need a Supabase project. Add NEXT_PUBLIC_SUPABASE_URL and
              NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local and run the SQL in supabase/migrations.
            </EmptyState>
          ) : user === null ? (
            <EmptyState
              title="Sign in to use watch alerts"
              action={
                <>
                  <ButtonLink href="/login?next=/alerts" variant="primary" size="sm">
                    Sign in
                  </ButtonLink>
                  <ButtonLink href="/signup?next=/alerts" size="sm">
                    Create an account
                  </ButtonLink>
                </>
              }
            >
              Watch alerts are kept in your account so they follow you across devices.
            </EmptyState>
          ) : loading ? (
            <LoadingBlock label="Loading your watch alerts" />
          ) : error !== null ? (
            <EmptyState title="Could not load your watch alerts" action={<Button size="sm" onClick={reload}>Try again</Button>}>
              {error}
            </EmptyState>
          ) : items.length === 0 ? (
            <EmptyState
              title="Nothing watched yet"
              action={
                <ButtonLink href="/" variant="primary" size="sm">
                  Open the map
                </ButtonLink>
              }
            >
              Select an aircraft on the map, or an airport, and use the watch bell to follow it here.
            </EmptyState>
          ) : (
            <>
              {aircraftWatches.length > 0 ? (
                <section className="mb-6">
                  <h2 className="mb-3 text-sm font-bold text-ink">Watched aircraft</h2>
                  {demoMode ? (
                    <p className="mb-3 text-xs text-ink-3">Live positions are not looked up while simulated traffic is on.</p>
                  ) : live.error !== null ? (
                    <p className="mb-3 text-xs text-caution">Live positions are unavailable: {live.error.message}</p>
                  ) : null}
                  <ul className="space-y-3">
                    {aircraftWatches.map((item) => (
                      <WatchAircraftRow
                        key={item.id}
                        id={item.id}
                        identifier={item.targetIdentifier}
                        name={item.targetName}
                        enabled={item.enabled}
                        createdAt={item.createdAt}
                        live={liveById.get(item.targetIdentifier) ?? null}
                        liveKnown={live.data !== null}
                        units={units}
                        onRemove={remove}
                        onSetEnabled={setEnabled}
                      />
                    ))}
                  </ul>
                </section>
              ) : null}

              {airportWatches.length > 0 ? (
                <section>
                  <h2 className="mb-3 text-sm font-bold text-ink">Watched airports</h2>
                  <ul className="space-y-3">
                    {airportWatches.map((item) => (
                      <WatchAirportRow
                        key={item.id}
                        id={item.id}
                        code={item.targetIdentifier}
                        name={item.targetName}
                        enabled={item.enabled}
                        createdAt={item.createdAt}
                        onRemove={remove}
                        onSetEnabled={setEnabled}
                      />
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface WatchAircraftRowProps {
  id: string;
  identifier: string;
  name: string | null;
  enabled: boolean;
  createdAt: string;
  live: Aircraft | null;
  liveKnown: boolean;
  units: UnitSystem;
  onRemove: (id: string) => Promise<void>;
  onSetEnabled: (id: string, enabled: boolean) => Promise<void>;
}

function WatchAircraftRow({ id, identifier, name, enabled, createdAt, live, liveKnown, units, onRemove, onSetEnabled }: WatchAircraftRowProps) {
  const title = live?.callsign ?? name ?? identifier.toUpperCase();

  return (
    <li className="card p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h3 className="text-lg leading-tight font-bold text-ink">{title}</h3>
            {!liveKnown ? null : live === null ? (
              <Chip>No live position</Chip>
            ) : live.onGround ? (
              <Chip>On the ground</Chip>
            ) : (
              <Chip tone="live">Airborne</Chip>
            )}
            {!enabled ? <Chip tone="caution">Notifications off</Chip> : null}
          </div>
          <p className="mt-1 text-xs text-ink-3">
            <span className="font-mono">{identifier.toUpperCase()}</span>
            {createdAt ? `, watching since ${formatWatchedDate(createdAt)}` : ''}
          </p>
          {live !== null && !live.onGround ? (
            <p className="tabular mt-2 text-sm text-ink-2">
              {withUnit(altitude(live.baroAltitude ?? live.geoAltitude, units))}, {withUnit(speed(live.velocity, units))}
            </p>
          ) : null}
        </div>
        <NotificationToggle enabled={enabled} onChange={(value) => void onSetEnabled(id, value)} />
        <ButtonLink href={`/?flight=${identifier}`} size="sm" variant={live !== null ? 'primary' : 'secondary'}>
          Open on map
        </ButtonLink>
        <IconButton label={`Remove ${title} from watch alerts`} onClick={() => void onRemove(id)} className="h-8 w-8">
          <TrashIcon size={18} />
        </IconButton>
      </div>
    </li>
  );
}

interface WatchAirportRowProps {
  id: string;
  code: string;
  name: string | null;
  enabled: boolean;
  createdAt: string;
  onRemove: (id: string) => Promise<void>;
  onSetEnabled: (id: string, enabled: boolean) => Promise<void>;
}

function WatchAirportRow({ id, code, name, enabled, createdAt, onRemove, onSetEnabled }: WatchAirportRowProps) {
  return (
    <li className="card p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h3 className="text-lg leading-tight font-bold text-ink">{name ?? code}</h3>
            {!enabled ? <Chip tone="caution">Notifications off</Chip> : null}
          </div>
          <p className="mt-1 text-xs text-ink-3">
            <span className="font-mono">{code}</span>
            {createdAt ? `, watching since ${formatWatchedDate(createdAt)}` : ''}
          </p>
        </div>
        <NotificationToggle enabled={enabled} onChange={(value) => void onSetEnabled(id, value)} />
        <ButtonLink href={`/airports?icao=${code}`} size="sm">
          Open airport
        </ButtonLink>
        <IconButton label={`Remove ${name ?? code} from watch alerts`} onClick={() => void onRemove(id)} className="h-8 w-8">
          <TrashIcon size={18} />
        </IconButton>
      </div>
    </li>
  );
}
