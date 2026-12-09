'use client';

import { useMemo, useState } from 'react';

import { displayCallsign } from '@/lib/aircraft-meta';
import { cn } from '@/lib/cn';
import type { Preferences } from '@/lib/preferences';
import { searchAircraft } from '@/lib/search';
import type { Aircraft } from '@/lib/types';
import { altitude, formatHeadingDegrees, formatInteger, speed } from '@/lib/units';

import { SegmentedControl } from '../ui/controls';
import { EmptyState } from '../ui/feedback';
import { SearchIcon } from '../ui/icons';

type SortKey = 'altitude' | 'speed' | 'callsign';

const MAX_ROWS = 250;

interface TrafficListProps {
  aircraft: readonly Aircraft[];
  selectedId: string | null;
  preferences: Preferences;
  onSelect: (icao24: string) => void;
}

function sortValue(a: Aircraft, key: SortKey): number {
  if (key === 'altitude') return a.onGround ? -1 : (a.baroAltitude ?? a.geoAltitude ?? -1);
  return a.velocity ?? -1;
}

/**
 * The traffic in view as a table: a keyboard and screen reader friendly
 * alternative to the map, and the fallback when no map token is configured.
 */
export function TrafficList({ aircraft, selectedId, preferences, onSelect }: TrafficListProps) {
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState<SortKey>('altitude');
  const { units, showGroundTraffic } = preferences;

  const rows = useMemo(() => {
    const visible = showGroundTraffic ? aircraft : aircraft.filter((a) => !a.onGround);
    const trimmed = filter.trim();
    const matched = trimmed.length > 0 ? searchAircraft(visible, trimmed, visible.length) : [...visible];
    if (sort === 'callsign') {
      matched.sort((a, b) => displayCallsign(a).localeCompare(displayCallsign(b)));
    } else {
      matched.sort((a, b) => sortValue(b, sort) - sortValue(a, sort));
    }
    return matched;
  }, [aircraft, filter, sort, showGroundTraffic]);

  const shown = rows.slice(0, MAX_ROWS);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <label className="relative min-w-0 flex-1 basis-56">
          <span className="sr-only">Filter aircraft in view</span>
          <SearchIcon size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
          <input
            type="search"
            value={filter}
            maxLength={40}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Filter by callsign, address or country"
            className="h-9 w-full rounded-md border border-line-strong bg-night-900 pr-3 pl-9 text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none"
          />
        </label>
        <SegmentedControl<SortKey>
          label="Sort by"
          size="sm"
          value={sort}
          onChange={setSort}
          options={[
            { value: 'altitude', label: 'Altitude' },
            { value: 'speed', label: 'Speed' },
            { value: 'callsign', label: 'Callsign' },
          ]}
        />
        <p className="tabular text-xs text-ink-3" aria-live="polite">
          {rows.length > MAX_ROWS
            ? `Showing ${formatInteger(MAX_ROWS)} of ${formatInteger(rows.length)}`
            : `${formatInteger(rows.length)} aircraft`}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {shown.length === 0 ? (
          <EmptyState title="No aircraft to list" className="m-4">
            {filter.trim().length > 0
              ? 'Nothing in this area matches the filter.'
              : 'No aircraft are being received in this area right now.'}
          </EmptyState>
        ) : (
          <table className="w-full min-w-[34rem] border-collapse text-sm">
            <thead className="sticky top-0 z-10 bg-night-800 text-left text-xs text-ink-3">
              <tr>
                <th scope="col" className="px-4 py-2 font-normal">
                  Callsign
                </th>
                <th scope="col" className="px-3 py-2 font-normal">
                  Registered in
                </th>
                <th scope="col" className="px-3 py-2 text-right font-normal">
                  Altitude ({altitude(null, units).unit})
                </th>
                <th scope="col" className="px-3 py-2 text-right font-normal">
                  Speed ({speed(null, units).unit})
                </th>
                <th scope="col" className="px-4 py-2 text-right font-normal">
                  Track
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((a) => {
                const selected = a.icao24 === selectedId;
                return (
                  <tr
                    key={a.icao24}
                    aria-current={selected ? 'true' : undefined}
                    className={cn('border-t border-line/60', selected ? 'bg-active/10' : 'hover:bg-night-800')}
                  >
                    <th scope="row" className="px-4 py-0 text-left font-normal">
                      <button
                        type="button"
                        onClick={() => onSelect(a.icao24)}
                        className="flex w-full items-baseline gap-2 py-2 text-left"
                      >
                        <span className={cn('font-bold', selected ? 'text-active' : a.simulated ? 'text-caution' : 'text-ink')}>
                          {displayCallsign(a)}
                        </span>
                        <span className="font-mono text-xs text-ink-3">{a.icao24.toUpperCase()}</span>
                      </button>
                    </th>
                    <td className="max-w-[12rem] truncate px-3 py-2 text-ink-2">{a.originCountry}</td>
                    <td className="tabular px-3 py-2 text-right text-ink">
                      {a.onGround ? 'Ground' : altitude(a.baroAltitude ?? a.geoAltitude, units).text}
                    </td>
                    <td className="tabular px-3 py-2 text-right text-ink">{speed(a.velocity, units).text}</td>
                    <td className="tabular px-4 py-2 text-right text-ink-2">{formatHeadingDegrees(a.trueTrack)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
