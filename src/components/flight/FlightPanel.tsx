'use client';

import Link from 'next/link';
import { useId, useState, type ReactNode } from 'react';

import type { ApiResource } from '@/hooks/useApiResource';
import { useApiResource } from '@/hooks/useApiResource';
import { useNow } from '@/hooks/useNow';
import { categoryLabel, displayCallsign, isIcao24, squawkMeaning } from '@/lib/aircraft-meta';
import type { ApiFailure } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { secondsSincePosition, type SnapshotTiming } from '@/lib/map-features';
import type { Aircraft, AircraftIdentity, FlightsWindowPayload, FlightTrack, GeoPlace } from '@/lib/types';
import {
  altitude,
  convertAltitude,
  formatAge,
  formatDuration,
  formatHeading,
  formatInteger,
  formatLatitude,
  formatLongitude,
  formatUtcDayMonth,
  formatZulu,
  formatZuluShort,
  speed,
  verticalRate,
  withUnit,
  type UnitSystem,
} from '@/lib/units';

import { WatchButton } from '../watchlist/WatchButton';
import { LineChart } from '../dashboard/charts';
import { Button, IconButton } from '../ui/Button';
import { Tabs } from '../ui/controls';
import { Chip, EmptyState, ErrorState, LoadingBlock } from '../ui/feedback';
import { AircraftIcon, ChevronIcon, CloseIcon, EmbedIcon, ShareIcon } from '../ui/icons';
import { EmbedModal } from './EmbedModal';
import { FavoriteButton } from './FavoriteButton';
import { FlightCardModal } from './FlightCardModal';
import { InstrumentCluster } from './Instruments';

type PanelTab = 'live' | 'track' | 'history';

export interface FlightPanelProps {
  /** The id from the URL, even when no data has been found for it yet. */
  selectedId: string;
  aircraft: Aircraft | null;
  /** True while the aircraft is being looked up across the network. */
  lookupLoading: boolean;
  lookupError: ApiFailure | null;
  timing: SnapshotTiming | null;
  track: ApiResource<FlightTrack | null>;
  units: UnitSystem;
  onClose: () => void;
}

/**
 * Details for the selected aircraft. A side panel on desktop; on phones a
 * bottom sheet that starts compact (key readings) and expands.
 */
export function FlightPanel(props: FlightPanelProps) {
  const { selectedId, aircraft, lookupLoading, lookupError, timing, track, units, onClose } = props;
  const [tab, setTab] = useState<PanelTab>('live');
  const [expanded, setExpanded] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [showEmbed, setShowEmbed] = useState(false);
  const idPrefix = useId();

  const title = aircraft !== null ? displayCallsign(aircraft) : selectedId.toUpperCase();
  const squawk = aircraft !== null ? squawkMeaning(aircraft.squawk) : null;

  return (
    <aside
      aria-label={`Flight details for ${title}`}
      className={cn(
        'glass absolute z-20 flex flex-col overflow-hidden shadow-2xl',
        // Phone: bottom sheet. Desktop: right-hand panel.
        'inset-x-0 bottom-0 rounded-t-xl border-b-0',
        expanded ? 'max-h-[78%]' : 'max-h-[46%]',
        'lg:inset-x-auto lg:top-3 lg:right-3 lg:bottom-3 lg:max-h-none lg:w-[380px] lg:rounded-xl lg:border-b',
      )}
    >
      <header className="shrink-0 border-b border-line px-4 pt-3 pb-3">
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={expanded ? 'Show less' : 'Show more'}
          onClick={() => setExpanded((value) => !value)}
          className="mx-auto mb-2 flex h-5 w-16 items-center justify-center rounded-full text-ink-3 hover:text-ink lg:hidden"
        >
          <ChevronIcon size={18} direction={expanded ? 'down' : 'up'} />
        </button>

        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl leading-tight font-bold text-ink">{title}</h2>
            <p className="mt-0.5 truncate text-xs text-ink-2">
              <span className="font-mono">{selectedId.toUpperCase()}</span>
              {aircraft !== null ? <span>, registered in {aircraft.originCountry}</span> : null}
            </p>
          </div>
          {aircraft !== null ? <FavoriteButton aircraft={aircraft} /> : null}
          {aircraft !== null ? <WatchButton aircraft={aircraft} /> : null}
          {aircraft !== null ? (
            <IconButton label="Export flight card" onClick={() => setShowCard(true)}>
              <ShareIcon size={18} />
            </IconButton>
          ) : null}
          {aircraft !== null ? (
            <IconButton label="Embed flight" onClick={() => setShowEmbed(true)}>
              <EmbedIcon size={18} />
            </IconButton>
          ) : null}
          <IconButton label="Close flight details" onClick={onClose}>
            <CloseIcon size={20} />
          </IconButton>
        </div>

        {aircraft !== null ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {aircraft.simulated ? <Chip tone="caution">Simulated, not a real flight</Chip> : null}
            <Chip tone={aircraft.onGround ? 'neutral' : 'accent'}>{aircraft.onGround ? 'On the ground' : 'Airborne'}</Chip>
            {squawk !== null ? (
              <Chip tone="alert">
                Squawk {squawk.code}: {squawk.label}
              </Chip>
            ) : null}
            {!aircraft.simulated ? <Chip>{aircraft.positionSource}</Chip> : null}
          </div>
        ) : null}

        {aircraft !== null ? <AircraftIdentityCard icao24={aircraft.icao24} simulated={aircraft.simulated} /> : null}
        {aircraft !== null ? <CurrentRouteSummary icao24={aircraft.icao24} simulated={aircraft.simulated} /> : null}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {aircraft === null ? (
          <div className="p-4">
            {lookupLoading ? (
              <LoadingBlock label={`Looking for ${selectedId.toUpperCase()} across the network`} />
            ) : lookupError !== null ? (
              <ErrorState failure={lookupError} compact />
            ) : (
              <EmptyState title="No live position right now">
                OpenSky is not receiving {selectedId.toUpperCase()} at the moment. It may be parked with its
                transponder off, or flying outside receiver coverage.
              </EmptyState>
            )}
          </div>
        ) : (
          <>
            <div className="px-4 pt-3">
              <Tabs<PanelTab>
                label="Flight details"
                idPrefix={idPrefix}
                value={tab}
                onChange={setTab}
                tabs={[
                  { value: 'live', label: 'Live' },
                  { value: 'track', label: 'Track' },
                  { value: 'history', label: 'History' },
                ]}
              />
            </div>
            <div
              role="tabpanel"
              id={`${idPrefix}-panel-${tab}`}
              aria-labelledby={`${idPrefix}-tab-${tab}`}
              className="px-4 pt-4 pb-5"
            >
              {tab === 'live' ? (
                <LiveTab aircraft={aircraft} timing={timing} units={units} idPrefix={idPrefix} />
              ) : tab === 'track' ? (
                <TrackTab aircraft={aircraft} track={track} units={units} />
              ) : (
                <HistoryTab key={aircraft.icao24} aircraft={aircraft} />
              )}
            </div>
          </>
        )}
      </div>

      <footer className="shrink-0 border-t border-line px-4 py-2 text-2xs text-ink-3">
        {aircraft?.simulated
          ? 'Simulated data generated by ARCTIC GLASS.'
          : 'Data: The OpenSky Network, opensky-network.org'}
      </footer>

      {showCard && aircraft !== null ? (
        <FlightCardModal aircraft={aircraft} units={units} onClose={() => setShowCard(false)} />
      ) : null}
      {showEmbed && aircraft !== null ? <EmbedModal aircraft={aircraft} onClose={() => setShowEmbed(false)} /> : null}
    </aside>
  );
}

// ---------------------------------------------------------------------------

/**
 * Which aircraft this actually is: registration, manufacturer, type and
 * operator, from a public aircraft registry (a different data source than
 * OpenSky's live positions), plus its photo when the registry has one. The
 * registry does not cover every airframe, so a generic silhouette fills in
 * for the photo and the text falls back to "Aircraft type unknown" rather
 * than hiding the card entirely — every selected aircraft gets this card.
 */
function AircraftIdentityCard({ icao24, simulated }: { icao24: string; simulated: boolean }) {
  const identity = useApiResource<AircraftIdentity | null>(!simulated && isIcao24(icao24) ? `/api/aircraft/${icao24}` : null);
  if (simulated || !isIcao24(icao24) || identity.loading) return null;

  const data = identity.data;
  const title = [data?.manufacturer, data?.model].filter((part) => part !== null && part !== undefined).join(' ');
  const subtitle = [data?.registration, data?.operator].filter((part) => part !== null && part !== undefined).join(' · ');

  return (
    <div className="mt-2.5 flex items-center gap-2.5 rounded-lg bg-night-900 px-2.5 py-2">
      {data?.photoUrl != null ? (
        // eslint-disable-next-line @next/next/no-img-element -- third-party photo, not a local asset
        <img
          src={data.photoUrl}
          alt=""
          className="h-12 w-16 shrink-0 rounded-md bg-night-800 object-cover"
          onError={(event) => {
            event.currentTarget.style.display = 'none';
          }}
        />
      ) : (
        <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-md bg-night-800">
          <AircraftIcon size={22} className="text-ink-3" />
        </div>
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-ink">{title || 'Aircraft type unknown'}</p>
        {subtitle !== '' ? <p className="truncate text-2xs text-ink-3">{subtitle}</p> : null}
      </div>
    </div>
  );
}

/**
 * Departure and arrival of this aircraft's most recent completed flight
 * (OpenSky's estimate), shown without the extra click the full History tab
 * requires. Silent when there is nothing to show (simulated aircraft, no
 * completed flights yet today, or neither airport could be estimated).
 */
function CurrentRouteSummary({ icao24, simulated }: { icao24: string; simulated: boolean }) {
  const history = useApiResource<FlightsWindowPayload>(
    !simulated && isIcao24(icao24) ? `/api/flights/${icao24}/history` : null,
  );
  const flight = history.data?.flights[0] ?? null;
  if (history.loading || flight === null) return null;
  if (flight.estDepartureAirport === null && flight.estArrivalAirport === null) return null;

  return (
    <div className="mt-2 flex items-center gap-2 rounded-lg bg-night-900 px-2.5 py-2 text-sm">
      <AirportCode icao={flight.estDepartureAirport} />
      <span aria-hidden="true" className="text-ink-3">
        →
      </span>
      <AirportCode icao={flight.estArrivalAirport} />
      <span className="ml-auto truncate text-2xs text-ink-3">Most recent flight</span>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-2xs text-ink-3">{label}</dt>
      <dd className="tabular truncate text-sm text-ink">{children}</dd>
    </div>
  );
}

/**
 * Reverse-geocodes a position into a readable place (city, region, country,
 * or ocean), falling back to the raw coordinates while loading or when
 * nothing resolves. The exact coordinates stay visible underneath once a
 * place is found, so nothing is lost by making the name primary.
 */
function LocationField({ latitude, longitude }: { latitude: number | null; longitude: number | null }) {
  const url =
    latitude !== null && longitude !== null ? `/api/geocode?lat=${latitude.toFixed(1)}&lon=${longitude.toFixed(1)}` : null;
  const place = useApiResource<GeoPlace | null>(url);
  const coords = latitude !== null && longitude !== null ? `${formatLatitude(latitude)}, ${formatLongitude(longitude)}` : '—';
  const resolved = !place.loading ? (place.data?.label ?? null) : null;

  return (
    <div className="col-span-2 min-w-0">
      <dt className="text-2xs text-ink-3">Location</dt>
      <dd className="tabular truncate text-sm text-ink">{resolved ?? coords}</dd>
      {resolved !== null ? <dd className="tabular truncate text-2xs text-ink-3">{coords}</dd> : null}
    </div>
  );
}

function LiveTab({
  aircraft,
  timing,
  units,
  idPrefix,
}: {
  aircraft: Aircraft;
  timing: SnapshotTiming | null;
  units: UnitSystem;
  idPrefix: string;
}) {
  const now = useNow(1000);
  const positionAge = now !== null ? secondsSincePosition(aircraft, timing, now) : null;
  const contactAge =
    now !== null && timing !== null
      ? timing.snapshotTime - aircraft.lastContact + (now - timing.snapshotClientMs) / 1000
      : null;
  const category = categoryLabel(aircraft.category);

  return (
    <div>
      <InstrumentCluster aircraft={aircraft} units={units} idPrefix={idPrefix} />

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4">
        <Field label="Barometric altitude">{withUnit(altitude(aircraft.baroAltitude, units))}</Field>
        <Field label="GNSS altitude">{withUnit(altitude(aircraft.geoAltitude, units))}</Field>
        <Field label="Ground speed">{withUnit(speed(aircraft.velocity, units))}</Field>
        <Field label="Vertical rate">{withUnit(verticalRate(aircraft.verticalRate, units))}</Field>
        <Field label="Track over ground">{formatHeading(aircraft.trueTrack)}</Field>
        <Field label="Squawk">{aircraft.squawk ?? '—'}</Field>
        <LocationField latitude={aircraft.latitude} longitude={aircraft.longitude} />
        <Field label="Position reported">{aircraft.simulated ? 'Simulated' : formatAge(positionAge)}</Field>
        <Field label="Last contact">{aircraft.simulated ? 'Simulated' : formatAge(contactAge)}</Field>
        <Field label="Position source">{aircraft.simulated ? 'Simulated' : aircraft.positionSource}</Field>
        <Field label="Emitter category">{category ?? 'Not reported'}</Field>
      </dl>

      {aircraft.latitude === null ? (
        <p className="mt-4 rounded-md border border-caution/40 bg-caution/5 px-3 py-2 text-xs text-ink-2">
          This aircraft is in contact but has not reported a position in the latest update, so it is not
          drawn on the map.
        </p>
      ) : null}
    </div>
  );
}

function TrackTab({
  aircraft,
  track,
  units,
}: {
  aircraft: Aircraft;
  track: ApiResource<FlightTrack | null>;
  units: UnitSystem;
}) {
  if (aircraft.simulated || !isIcao24(aircraft.icao24)) {
    return <EmptyState title="No track for simulated aircraft">Tracks come from OpenSky and exist only for real flights.</EmptyState>;
  }
  if (track.loading && track.data === null) return <LoadingBlock label="Loading the flown track" />;
  if (track.error !== null && track.data === null) {
    return <ErrorState failure={track.error} onRetry={track.reload} compact />;
  }
  const data = track.data;
  if (data === null || data.path.length < 2) {
    return (
      <EmptyState title="No track available">
        OpenSky has no track for this aircraft right now. Tracks are an experimental OpenSky feature and are
        not available for every flight.
      </EmptyState>
    );
  }

  const points = data.path
    .filter((p) => p.baroAltitude !== null)
    .map((p) => ({ x: p.time, y: Math.max(0, convertAltitude(p.baroAltitude ?? 0, units)) }));
  const first = data.path[0];
  const last = data.path[data.path.length - 1];
  const unit = altitude(null, units).unit;

  return (
    <div>
      <p className="text-xs text-ink-2">Barometric altitude along the track ({unit})</p>
      <div className="mt-2">
        <LineChart
          points={points}
          zeroBased
          height={170}
          ariaLabel={`Altitude profile of ${displayCallsign(aircraft)}`}
          formatX={(time) => formatZuluShort(time)}
          formatY={(value) => `${formatInteger(Math.round(value))} ${unit}`}
          emptyMessage="This track has no altitude readings."
        />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4">
        <Field label="Track starts">{first ? formatZulu(first.time) : '—'}</Field>
        <Field label="Latest waypoint">{last ? formatZulu(last.time) : '—'}</Field>
        <Field label="Duration so far">{first && last ? formatDuration(last.time - first.time) : '—'}</Field>
        <Field label="Waypoints">{formatInteger(data.path.length)}</Field>
      </dl>
      <p className="mt-3 text-xs text-ink-3">
        The blue line on the map is this track. OpenSky records a waypoint when the aircraft changes
        course or altitude, so straight segments have few points.
      </p>
    </div>
  );
}

function HistoryTab({ aircraft }: { aircraft: Aircraft }) {
  const [requested, setRequested] = useState(false);
  const real = !aircraft.simulated && isIcao24(aircraft.icao24);
  const history = useApiResource<FlightsWindowPayload>(
    requested && real ? `/api/flights/${aircraft.icao24}/history` : null,
  );

  if (!real) {
    return <EmptyState title="No history for simulated aircraft">Flight history exists only for real aircraft.</EmptyState>;
  }

  if (!requested) {
    return (
      <div>
        <p className="text-sm text-ink-2">
          Completed flights of this aircraft since the start of yesterday (UTC), with the airports OpenSky
          estimates it used.
        </p>
        <p className="mt-2 text-xs text-ink-3">
          History requests use more of the OpenSky credit allowance than live data, so they load on request.
        </p>
        <Button className="mt-4" onClick={() => setRequested(true)}>
          Load recent flights
        </Button>
      </div>
    );
  }

  if (history.loading && history.data === null) return <LoadingBlock label="Loading recent flights" />;
  if (history.error !== null && history.data === null) {
    return <ErrorState failure={history.error} onRetry={history.reload} compact />;
  }
  const data = history.data;
  if (data === null || data.flights.length === 0) {
    return (
      <EmptyState title="No completed flights found">
        OpenSky lists no completed flights for this aircraft since{' '}
        {data !== null ? formatUtcDayMonth(data.begin) : 'yesterday'} (UTC). Flights are added in a nightly
        batch, so today&apos;s flights may not appear yet.
      </EmptyState>
    );
  }

  return (
    <div>
      <ul className="space-y-2">
        {data.flights.map((flight) => (
          <li key={`${flight.firstSeen}-${flight.lastSeen}`} className="rounded-md border border-line bg-night-900/60 px-3 py-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-bold text-ink">{flight.callsign ?? 'No callsign'}</p>
              <p className="tabular text-xs text-ink-3">{formatUtcDayMonth(flight.firstSeen)}</p>
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-sm">
              <AirportCode icao={flight.estDepartureAirport} />
              <span aria-hidden="true" className="h-px flex-1 bg-line-strong" />
              <span className="tabular text-xs text-ink-3">{formatDuration(flight.lastSeen - flight.firstSeen)}</span>
              <span aria-hidden="true" className="h-px flex-1 bg-line-strong" />
              <AirportCode icao={flight.estArrivalAirport} />
            </div>
            <p className="tabular mt-1 flex justify-between text-xs text-ink-3">
              <span>First seen {formatZuluShort(flight.firstSeen)}</span>
              <span>Last seen {formatZuluShort(flight.lastSeen)}</span>
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-ink-3">
        Airports are OpenSky&apos;s estimates from where the aircraft was first and last seen. They can be
        missing or wrong.
      </p>
    </div>
  );
}

function AirportCode({ icao }: { icao: string | null }) {
  if (icao === null) return <span className="font-mono text-ink-3" title="OpenSky could not estimate this airport">----</span>;
  return (
    <Link href={`/airports?icao=${encodeURIComponent(icao)}`} className="font-mono font-bold text-accent hover:underline">
      {icao}
    </Link>
  );
}
