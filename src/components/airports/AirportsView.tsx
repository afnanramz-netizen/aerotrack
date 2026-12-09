'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useId, useMemo, useState } from 'react';

import { useApiResource } from '@/hooks/useApiResource';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { displayCallsign, isAirportIcao } from '@/lib/aircraft-meta';
import { cn } from '@/lib/cn';
import { bboxAround, haversineMeters } from '@/lib/geo';
import { usePreferences } from '@/lib/preferences-store';
import type { Aircraft, Airport, AirportsPayload, FlightsWindowPayload, SnapshotPayload } from '@/lib/types';
import {
  altitude,
  distance,
  formatInteger,
  formatLatitude,
  formatLongitude,
  formatUtcDate,
  formatZuluShort,
  speed,
  withUnit,
  type UnitSystem,
} from '@/lib/units';
import { decodeAircraft, isWireRow } from '@/lib/wire';

import { AirportWatchButton } from '../watchlist/AirportWatchButton';
import { Button, ButtonLink } from '../ui/Button';
import { Tabs } from '../ui/controls';
import { Chip, EmptyState, ErrorState, LoadingBlock, Spinner } from '../ui/feedback';
import { ChevronIcon, RefreshIcon, SearchIcon } from '../ui/icons';

const NEARBY_RADIUS_KM = 60;

type AirportTab = 'nearby' | 'arrival' | 'departure';

export function AirportsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawIcao = (searchParams.get('icao') ?? '').trim().toUpperCase();
  const selectedIcao = isAirportIcao(rawIcao) ? rawIcao : null;

  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query.trim(), 250);
  const list = useApiResource<AirportsPayload>(
    debounced.length > 0 ? `/api/airports?q=${encodeURIComponent(debounced)}` : '/api/airports',
  );
  const detail = useApiResource<AirportsPayload>(selectedIcao !== null ? `/api/airports?icao=${selectedIcao}` : null);

  const airports = list.data?.airports ?? [];
  const index = list.data?.index ?? null;
  const shown = debounced.length > 0 ? airports : airports.slice(0, 40);
  const selected = detail.data?.airports[0] ?? null;

  return (
    <div className="flex h-full flex-col lg:flex-row">
      {/* Search column. On phones it is replaced by the detail when one is open. */}
      <section
        aria-label="Find an airport"
        className={cn(
          'min-h-0 flex-col border-line lg:flex lg:w-[380px] lg:flex-none lg:border-r',
          selectedIcao !== null ? 'hidden' : 'flex flex-1',
        )}
      >
        <div className="border-b border-line px-4 pt-6 pb-4">
          <h1 className="font-display text-2xl font-bold text-ink">Airports</h1>
          <label className="relative mt-4 block">
            <span className="sr-only">Search airports</span>
            <SearchIcon size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
            <input
              type="search"
              value={query}
              maxLength={40}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Name, city, or code such as DEL or EGLL"
              className="h-10 w-full rounded-md border border-line-strong bg-night-900 pr-9 pl-9 text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none"
            />
            {list.loading ? <Spinner size={14} className="absolute top-1/2 right-3 -translate-y-1/2" /> : null}
          </label>
          {index !== null ? (
            <p className="mt-2 text-xs text-ink-3">
              {index.source === 'seed'
                ? `Built-in list of ${formatInteger(index.count)} major airports. Run "npm run airports:build" for the full database.`
                : `${formatInteger(index.count)} airports from OurAirports.`}
            </p>
          ) : null}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {list.error !== null && list.data === null ? (
            <ErrorState failure={list.error} onRetry={list.reload} compact className="m-2" />
          ) : list.data === null ? (
            <LoadingBlock label="Loading airports" />
          ) : shown.length === 0 ? (
            <EmptyState title="No airport matches" className="m-2">
              Try a city name or a three-letter IATA code.
            </EmptyState>
          ) : (
            <ul>
              {shown.map((airport) => {
                const active = airport.icao === selectedIcao;
                return (
                  <li key={airport.icao}>
                    <Link
                      href={`/airports?icao=${airport.icao}`}
                      scroll={false}
                      aria-current={active ? 'true' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-md px-3 py-2.5',
                        active ? 'bg-night-600' : 'hover:bg-night-800',
                      )}
                    >
                      <span className="w-11 shrink-0 font-mono text-sm font-bold text-accent">
                        {airport.iata ?? airport.icao}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-ink">{airport.name}</span>
                        <span className="block truncate text-xs text-ink-3">
                          {[airport.city, airport.country].filter(Boolean).join(', ')}
                        </span>
                      </span>
                      <ChevronIcon size={16} className="shrink-0 text-ink-3" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Detail column */}
      <section
        aria-label="Airport details"
        className={cn('min-h-0 min-w-0 flex-1 overflow-y-auto', selectedIcao === null && 'hidden lg:block')}
      >
        {selectedIcao === null ? (
          <div className="flex h-full items-center justify-center p-8">
            <EmptyState title="Choose an airport" className="max-w-sm">
              Pick one from the list to see aircraft nearby and yesterday&apos;s arrivals and departures.
            </EmptyState>
          </div>
        ) : detail.error !== null && selected === null ? (
          <div className="p-6">
            <BackLink onBack={() => router.push('/airports', { scroll: false })} />
            <ErrorState failure={detail.error} onRetry={detail.reload} className="mt-4 max-w-xl" />
          </div>
        ) : selected === null ? (
          <div className="p-6">
            <LoadingBlock label={`Loading ${selectedIcao}`} />
          </div>
        ) : (
          <AirportDetail key={selected.icao} airport={selected} onBack={() => router.push('/airports', { scroll: false })} />
        )}
      </section>
    </div>
  );
}

function BackLink({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" onClick={onBack} className="flex items-center gap-1 text-xs font-bold text-ink-2 hover:text-ink lg:hidden">
      <ChevronIcon size={14} direction="left" />
      All airports
    </button>
  );
}

function AirportDetail({ airport, onBack }: { airport: Airport; onBack: () => void }) {
  const { units } = usePreferences();
  const [tab, setTab] = useState<AirportTab>('nearby');
  const idPrefix = useId();

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 md:px-6">
      <BackLink onBack={onBack} />
      <header className="mt-3 lg:mt-0">
        <div className="flex flex-wrap items-center gap-2">
          {airport.iata ? <Chip tone="accent">IATA {airport.iata}</Chip> : null}
          <Chip>ICAO {airport.icao}</Chip>
        </div>
        <h2 className="mt-3 text-2xl leading-tight font-bold text-ink">{airport.name}</h2>
        <p className="mt-1 text-sm text-ink-2">{[airport.city, airport.country].filter(Boolean).join(', ')}</p>
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div>
            <dt className="text-2xs text-ink-3">Latitude</dt>
            <dd className="tabular text-ink">{formatLatitude(airport.latitude)}</dd>
          </div>
          <div>
            <dt className="text-2xs text-ink-3">Longitude</dt>
            <dd className="tabular text-ink">{formatLongitude(airport.longitude)}</dd>
          </div>
          {airport.elevationFt !== null ? (
            <div>
              <dt className="text-2xs text-ink-3">Elevation</dt>
              <dd className="tabular text-ink">{withUnit(altitude(airport.elevationFt * 0.3048, units))}</dd>
            </div>
          ) : null}
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          <ButtonLink href={`/?airport=${airport.icao}`} variant="primary" size="sm">
            Open on the map
          </ButtonLink>
          <AirportWatchButton airportCode={airport.icao} airportName={airport.name} />
        </div>
      </header>

      <div className="mt-6">
        <Tabs<AirportTab>
          label="Airport traffic"
          idPrefix={idPrefix}
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'nearby', label: 'Nearby now' },
            { value: 'arrival', label: 'Arrivals' },
            { value: 'departure', label: 'Departures' },
          ]}
        />
        <div role="tabpanel" id={`${idPrefix}-panel-${tab}`} aria-labelledby={`${idPrefix}-tab-${tab}`} className="pt-4">
          {tab === 'nearby' ? (
            <NearbyTraffic airport={airport} units={units} />
          ) : (
            <AirportSchedule key={tab} airport={airport} direction={tab} />
          )}
        </div>
      </div>
    </div>
  );
}

function NearbyTraffic({ airport, units }: { airport: Airport; units: UnitSystem }) {
  const url = useMemo(() => {
    const box = bboxAround(airport.latitude, airport.longitude, NEARBY_RADIUS_KM);
    const params = new URLSearchParams({
      lamin: box.lamin.toFixed(4),
      lomin: box.lomin.toFixed(4),
      lamax: box.lamax.toFixed(4),
      lomax: box.lomax.toFixed(4),
    });
    return `/api/flights?${params.toString()}`;
  }, [airport]);
  const snapshot = useApiResource<SnapshotPayload>(url);

  const nearby = useMemo(() => {
    if (snapshot.data === null) return [];
    const result: Array<{ aircraft: Aircraft; meters: number }> = [];
    for (const row of snapshot.data.rows) {
      if (!isWireRow(row)) continue;
      const aircraft = decodeAircraft(row);
      if (aircraft.latitude === null || aircraft.longitude === null) continue;
      const meters = haversineMeters(airport.latitude, airport.longitude, aircraft.latitude, aircraft.longitude);
      if (meters <= NEARBY_RADIUS_KM * 1000) result.push({ aircraft, meters });
    }
    return result.sort((a, b) => a.meters - b.meters);
  }, [snapshot.data, airport]);

  const radius = withUnit(distance(NEARBY_RADIUS_KM * 1000, units));

  if (snapshot.error !== null && snapshot.data === null) {
    return <ErrorState failure={snapshot.error} onRetry={snapshot.reload} compact />;
  }
  if (snapshot.data === null) return <LoadingBlock label="Looking for aircraft near the airport" />;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-2">
          <span className="font-bold text-ink">{formatInteger(nearby.length)}</span> aircraft within {radius}
          {snapshot.data.meta.stale ? ' (last good update, OpenSky is not answering)' : ''}
        </p>
        <Button size="sm" variant="ghost" onClick={snapshot.reload} disabled={snapshot.loading}>
          <RefreshIcon size={14} />
          Update
        </Button>
      </div>

      {nearby.length === 0 ? (
        <EmptyState title="No aircraft nearby right now" className="mt-4">
          OpenSky is not receiving any aircraft within {radius} of this airport. Receiver coverage varies by
          region.
        </EmptyState>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[28rem] border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs text-ink-3">
                <th scope="col" className="pb-1.5 font-normal">
                  Flight
                </th>
                <th scope="col" className="pb-1.5 text-right font-normal">
                  Distance
                </th>
                <th scope="col" className="pb-1.5 text-right font-normal">
                  Altitude
                </th>
                <th scope="col" className="pb-1.5 text-right font-normal">
                  Speed
                </th>
              </tr>
            </thead>
            <tbody>
              {nearby.slice(0, 60).map(({ aircraft, meters }) => (
                <tr key={aircraft.icao24} className="border-t border-line/60">
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    <Link href={`/?flight=${aircraft.icao24}`} className="font-bold text-accent hover:underline">
                      {displayCallsign(aircraft)}
                    </Link>
                    <span className="ml-2 font-mono text-xs text-ink-3">{aircraft.icao24.toUpperCase()}</span>
                  </th>
                  <td className="tabular py-2 text-right text-ink-2">{withUnit(distance(meters, units))}</td>
                  <td className="tabular py-2 text-right text-ink">
                    {aircraft.onGround ? 'Ground' : withUnit(altitude(aircraft.baroAltitude ?? aircraft.geoAltitude, units))}
                  </td>
                  <td className="tabular py-2 text-right text-ink">{withUnit(speed(aircraft.velocity, units))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AirportSchedule({ airport, direction }: { airport: Airport; direction: 'arrival' | 'departure' }) {
  const [requested, setRequested] = useState(false);
  const schedule = useApiResource<FlightsWindowPayload>(
    requested ? `/api/airports/${airport.icao}/flights?direction=${direction}` : null,
  );
  const noun = direction === 'arrival' ? 'arrivals' : 'departures';

  if (!requested) {
    return (
      <div>
        <p className="text-sm text-ink-2">
          OpenSky publishes {noun} in a nightly batch, so the most recent complete day is yesterday (UTC).
        </p>
        <p className="mt-2 text-xs text-ink-3">
          These requests use more of the OpenSky credit allowance than live data, so they load on request.
        </p>
        <Button className="mt-4" onClick={() => setRequested(true)}>
          Load yesterday&apos;s {noun}
        </Button>
      </div>
    );
  }

  if (schedule.error !== null && schedule.data === null) {
    return <ErrorState failure={schedule.error} onRetry={schedule.reload} compact />;
  }
  if (schedule.data === null) return <LoadingBlock label={`Loading ${noun}`} />;

  const { flights, begin } = schedule.data;
  if (flights.length === 0) {
    return (
      <EmptyState title={`No ${noun} listed for ${formatUtcDate(begin)}`}>
        OpenSky has no {noun} on record for this airport on that day. Smaller airports and regions with few
        receivers are often missing.
      </EmptyState>
    );
  }

  return (
    <div>
      <p className="text-sm text-ink-2">
        <span className="font-bold text-ink">{formatInteger(flights.length)}</span> {noun} on {formatUtcDate(begin)} (UTC)
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[28rem] border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-3">
              <th scope="col" className="pb-1.5 font-normal">
                Flight
              </th>
              <th scope="col" className="pb-1.5 font-normal">
                {direction === 'arrival' ? 'From (estimated)' : 'To (estimated)'}
              </th>
              <th scope="col" className="pb-1.5 text-right font-normal">
                {direction === 'arrival' ? 'Last seen' : 'First seen'}
              </th>
            </tr>
          </thead>
          <tbody>
            {flights.slice(0, 200).map((flight) => {
              const other = direction === 'arrival' ? flight.estDepartureAirport : flight.estArrivalAirport;
              return (
                <tr key={`${flight.icao24}-${flight.firstSeen}`} className="border-t border-line/60">
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    <Link href={`/?flight=${flight.icao24}`} className="font-bold text-accent hover:underline">
                      {flight.callsign ?? flight.icao24.toUpperCase()}
                    </Link>
                    <span className="ml-2 font-mono text-xs text-ink-3">{flight.icao24.toUpperCase()}</span>
                  </th>
                  <td className="py-2 pr-3">
                    {other !== null ? (
                      <Link href={`/airports?icao=${other}`} className="font-mono text-ink hover:text-accent hover:underline">
                        {other}
                      </Link>
                    ) : (
                      <span className="text-ink-3">Not estimated</span>
                    )}
                  </td>
                  <td className="tabular py-2 text-right text-ink">
                    {formatZuluShort(direction === 'arrival' ? flight.lastSeen : flight.firstSeen)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {flights.length > 200 ? (
        <p className="mt-2 text-xs text-ink-3">Showing the 200 most recent of {formatInteger(flights.length)}.</p>
      ) : null}
    </div>
  );
}
