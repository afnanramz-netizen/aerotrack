'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';

import { useApiResource } from '@/hooks/useApiResource';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { displayCallsign } from '@/lib/aircraft-meta';
import { cn } from '@/lib/cn';
import { usePreferences } from '@/lib/preferences-store';
import { mergeAircraftResults, searchAircraft } from '@/lib/search';
import type { Aircraft, AircraftSearchPayload, Airport, AirportsPayload } from '@/lib/types';
import { altitude, withUnit } from '@/lib/units';
import { decodeAircraft, isWireRow } from '@/lib/wire';

import { useFlightData } from '../providers/FlightDataProvider';
import { Spinner } from '../ui/feedback';
import { AircraftIcon, SearchIcon, TowerIcon } from '../ui/icons';

type Result =
  | { kind: 'flight'; key: string; aircraft: Aircraft }
  | { kind: 'airport'; key: string; airport: Airport };

const MIN_REMOTE_QUERY = 2;
const MAX_FLIGHTS = 6;

interface CommandSearchProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Search dialog for flights, aircraft and airports (Ctrl/Cmd+K).
 * Aircraft on screen match instantly; the whole network and the airport
 * index are searched on the server after a short pause in typing.
 */
export function CommandSearch({ open, onClose }: CommandSearchProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-label="Search"
      onClose={onClose}
      onClick={(event) => {
        // A click on the backdrop lands on the dialog element itself.
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-0 mx-auto mt-[8vh] w-[min(40rem,calc(100vw-1.5rem))] max-w-none rounded-xl border border-line-strong bg-night-800 p-0 text-ink shadow-2xl backdrop:bg-night-950/70 backdrop:backdrop-blur-sm"
    >
      {open ? <SearchBody onClose={onClose} /> : null}
    </dialog>
  );
}

function SearchBody({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const listId = useId();
  const { aircraft, demoMode } = useFlightData();
  const { units } = usePreferences();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const trimmed = query.trim();
  const debounced = useDebouncedValue(trimmed, 280);
  const remoteQuery = debounced.length >= MIN_REMOTE_QUERY ? encodeURIComponent(debounced) : null;

  const remoteFlights = useApiResource<AircraftSearchPayload>(
    remoteQuery !== null && !demoMode ? `/api/flights/search?q=${remoteQuery}` : null,
  );
  const remoteAirports = useApiResource<AirportsPayload>(
    remoteQuery !== null ? `/api/airports?q=${remoteQuery}` : null,
  );

  const localFlights = useMemo(() => searchAircraft(aircraft, trimmed, MAX_FLIGHTS), [aircraft, trimmed]);

  const results = useMemo<Result[]>(() => {
    if (trimmed.length === 0) return [];
    const remote =
      debounced === trimmed && remoteFlights.data !== null
        ? remoteFlights.data.rows.filter(isWireRow).map(decodeAircraft)
        : [];
    const flights = mergeAircraftResults([localFlights, remote], MAX_FLIGHTS);
    const airports = debounced === trimmed ? (remoteAirports.data?.airports ?? []) : [];
    return [
      ...flights.map((a): Result => ({ kind: 'flight', key: `f-${a.icao24}`, aircraft: a })),
      ...airports.slice(0, 5).map((a): Result => ({ kind: 'airport', key: `a-${a.icao}`, airport: a })),
    ];
  }, [trimmed, debounced, localFlights, remoteFlights.data, remoteAirports.data]);

  const searching =
    trimmed.length >= MIN_REMOTE_QUERY && (debounced !== trimmed || remoteFlights.loading || remoteAirports.loading);
  const active = Math.min(activeIndex, Math.max(0, results.length - 1));

  const choose = (result: Result) => {
    onClose();
    if (result.kind === 'flight') {
      router.push(`/?flight=${encodeURIComponent(result.aircraft.icao24)}`);
    } else {
      router.push(`/airports?icao=${encodeURIComponent(result.airport.icao)}`);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex(results.length === 0 ? 0 : (active + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex(results.length === 0 ? 0 : (active - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      const result = results[active];
      if (result) {
        event.preventDefault();
        choose(result);
      }
    }
  };

  const firstAirportIndex = results.findIndex((r) => r.kind === 'airport');
  const activeResult = results[active];

  return (
    <div>
      <div className="flex items-center gap-3 border-b border-line px-4">
        <SearchIcon size={18} className="shrink-0 text-ink-3" />
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-activedescendant={activeResult ? `${listId}-${activeResult.key}` : undefined}
          aria-autocomplete="list"
          aria-label="Search flights, aircraft and airports"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={40}
          placeholder="Callsign, ICAO address, country or airport"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={onKeyDown}
          className="h-14 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-3 focus:outline-none focus-visible:outline-none"
        />
        {searching ? <Spinner size={16} /> : null}
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded border border-line-strong px-1.5 py-0.5 font-mono text-2xs text-ink-3 hover:text-ink"
        >
          Esc
        </button>
      </div>

      <div className="max-h-[min(60vh,28rem)] overflow-y-auto p-2">
        {trimmed.length === 0 ? (
          <div className="px-3 py-5 text-sm text-ink-2">
            <p>Try a callsign such as DLH400, an ICAO address such as 3c6444, a country, or an airport such as DEL or Heathrow.</p>
            <p className="mt-2 text-xs text-ink-3">
              Flight search covers every aircraft OpenSky is receiving right now, not only the area on the map.
            </p>
          </div>
        ) : results.length === 0 && !searching ? (
          <div className="px-3 py-5 text-sm text-ink-2">
            <p>
              Nothing matches <span className="font-bold text-ink">{trimmed}</span>.
            </p>
            <p className="mt-2 text-xs text-ink-3">
              {demoMode
                ? 'Demo mode only searches the simulated aircraft.'
                : remoteFlights.error !== null
                  ? `The network-wide search is unavailable: ${remoteFlights.error.message}`
                  : 'An aircraft only appears while a receiver in the OpenSky network can hear it.'}
            </p>
          </div>
        ) : (
          <ul id={listId} role="listbox" aria-label="Results">
            {results.map((result, index) => {
              const selected = index === active;
              const heading =
                index === 0 && result.kind === 'flight' ? 'Flights' : index === firstAirportIndex ? 'Airports' : null;
              return (
                <li key={result.key} role="presentation">
                  {heading ? <p className="px-3 pt-2 pb-1 text-2xs font-bold text-ink-3">{heading}</p> : null}
                  <div
                    id={`${listId}-${result.key}`}
                    role="option"
                    aria-selected={selected}
                    onClick={() => choose(result)}
                    onMouseMove={() => setActiveIndex(index)}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5',
                      selected ? 'bg-night-600' : 'hover:bg-night-700',
                    )}
                  >
                    {result.kind === 'flight' ? (
                      <FlightRow aircraft={result.aircraft} units={units} />
                    ) : (
                      <AirportRow airport={result.airport} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function FlightRow({ aircraft, units }: { aircraft: Aircraft; units: ReturnType<typeof usePreferences>['units'] }) {
  return (
    <>
      <AircraftIcon size={18} className={cn('shrink-0', aircraft.simulated ? 'text-caution' : 'text-accent')} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-ink">{displayCallsign(aircraft)}</p>
        <p className="truncate text-xs text-ink-3">
          <span className="font-mono">{aircraft.icao24.toUpperCase()}</span>, {aircraft.originCountry}
        </p>
      </div>
      <p className="tabular shrink-0 text-right text-xs text-ink-2">
        {aircraft.onGround ? 'On ground' : withUnit(altitude(aircraft.baroAltitude ?? aircraft.geoAltitude, units))}
      </p>
    </>
  );
}

function AirportRow({ airport }: { airport: Airport }) {
  return (
    <>
      <TowerIcon size={18} className="shrink-0 text-ink-2" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-ink">{airport.name}</p>
        <p className="truncate text-xs text-ink-3">
          {[airport.city, airport.country].filter(Boolean).join(', ')}
        </p>
      </div>
      <p className="shrink-0 text-right font-mono text-xs text-ink-2">
        {airport.iata ? `${airport.iata} / ${airport.icao}` : airport.icao}
      </p>
    </>
  );
}
