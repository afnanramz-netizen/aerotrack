'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';

import { displayCallsign, squawkMeaning } from '@/lib/aircraft-meta';
import { formatShare } from '@/lib/chart-math';
import { usePreferences } from '@/lib/preferences-store';
import { computeTrafficStats, type HistogramBin } from '@/lib/stats';
import { SERIES_COLORS } from '@/lib/theme';
import type { Aircraft } from '@/lib/types';
import {
  altitude,
  formatInteger,
  formatZulu,
  KMH_PER_MPS,
  KNOTS_PER_MPS,
  METERS_PER_FOOT,
  MPH_PER_MPS,
  speed,
  withUnit,
  type UnitSystem,
} from '@/lib/units';

import { useFlightData } from '../providers/FlightDataProvider';
import { TrafficUnavailable } from '../shell/TrafficUnavailable';
import { Chip, EmptyState, Skeleton } from '../ui/feedback';
import { Reveal } from '../ui/motion';
import {
  ChartCard,
  Histogram,
  LineChart,
  RankedBars,
  SegmentedBar,
  StatTile,
  type HistogramDatum,
} from './charts';

const [BLUE, ORANGE, AQUA, YELLOW] = SERIES_COLORS;

/** Altitude bins are defined in feet; show them in the chosen unit. */
function altitudeData(bins: readonly HistogramBin[], units: UnitSystem): { data: HistogramDatum[]; caption: string } {
  const metric = units === 'metric';
  const edge = (feet: number) =>
    metric ? ((feet * METERS_PER_FOOT) / 1000).toFixed(1) : formatInteger(feet / 1000);
  const unit = metric ? 'km' : 'thousand ft';
  return {
    caption: `Barometric altitude (${unit})`,
    data: bins.map((bin) => ({
      tick: edge(bin.from),
      label: bin.to === null ? `${edge(bin.from)} ${unit} and above` : `${edge(bin.from)} to ${edge(bin.to)} ${unit}`,
      count: bin.count,
    })),
  };
}

/** Speed bins are defined in knots; show them in the chosen unit. */
function speedData(bins: readonly HistogramBin[], units: UnitSystem): { data: HistogramDatum[]; caption: string } {
  const factor = units === 'metric' ? KMH_PER_MPS / KNOTS_PER_MPS : units === 'imperial' ? MPH_PER_MPS / KNOTS_PER_MPS : 1;
  const unit = speed(null, units).unit;
  const edge = (knots: number) => formatInteger(Math.round(knots * factor));
  return {
    caption: `Ground speed (${unit})`,
    data: bins.map((bin) => ({
      tick: edge(bin.from),
      label: bin.to === null ? `${edge(bin.from)} ${unit} and above` : `${edge(bin.from)} to ${edge(bin.to)} ${unit}`,
      count: bin.count,
    })),
  };
}

function countTable(nameColumn: string, items: ReadonlyArray<{ label: string; count: number }>, total: number) {
  return {
    columns: [nameColumn, 'Aircraft', 'Share'],
    rows: items.map((item) => [item.label, formatInteger(item.count), formatShare(item.count, total)]),
  };
}

export function DashboardView() {
  const { aircraft, status, timing, coverage, samples, demoMode, requestScope } = useFlightData();
  const { units } = usePreferences();

  // Statistics describe the whole network, not the last map view.
  useEffect(() => {
    requestScope(null);
  }, [requestScope]);

  const hasData = status === 'live' || status === 'stale' || status === 'simulated';
  const ready = hasData && (coverage === null || demoMode);
  const stats = useMemo(() => (ready ? computeTrafficStats(aircraft) : null), [ready, aircraft]);

  const trendPoints = useMemo(() => samples.map((sample) => ({ x: sample.time, y: sample.total })), [samples]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 py-6 md:px-6 md:py-8">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">Traffic statistics</h1>
            <p className="mt-1 text-sm text-ink-2">
              {demoMode
                ? 'Computed from simulated traffic. These numbers do not describe real air traffic.'
                : 'Every aircraft the OpenSky Network is receiving, worldwide.'}
            </p>
          </div>
          {ready && timing !== null ? (
            <div className="flex items-center gap-2">
              <Chip tone={status === 'live' ? 'live' : 'caution'}>
                {status === 'live' ? 'Live' : status === 'simulated' ? 'Simulated' : 'Stale'}
              </Chip>
              <span className="tabular text-xs text-ink-3">Data time {formatZulu(timing.snapshotTime)}</span>
            </div>
          ) : null}
        </header>

        {status === 'error' ? (
          <TrafficUnavailable className="mt-6 max-w-xl" />
        ) : stats === null ? (
          <DashboardSkeleton />
        ) : stats.total === 0 ? (
          <EmptyState title="No aircraft in the latest update" className="mt-6">
            OpenSky returned an empty snapshot. This usually resolves on the next update.
          </EmptyState>
        ) : (
          <div className="mt-6 space-y-4">
            {/* Headline numbers */}
            <Reveal className="grid grid-cols-2 gap-4 lg:grid-cols-6">
              <Reveal.Item className="col-span-2 lg:row-span-2">
                <StatTile
                  hero
                  className="h-full lg:flex lg:flex-col lg:justify-center"
                  label="Aircraft tracked"
                  value={formatInteger(stats.total)}
                  animateValue={stats.total}
                  detail={`${formatInteger(stats.withoutPosition)} of them without a current position`}
                />
              </Reveal.Item>
              <Reveal.Item className="lg:col-span-2">
                <StatTile
                  label="Airborne"
                  value={formatInteger(stats.airborne)}
                  animateValue={stats.airborne}
                  detail={`${formatShare(stats.airborne, stats.total)} of tracked aircraft`}
                />
              </Reveal.Item>
              <Reveal.Item className="lg:col-span-2">
                <StatTile
                  label="On the ground"
                  value={formatInteger(stats.onGround)}
                  animateValue={stats.onGround}
                  detail={`${formatShare(stats.onGround, stats.total)} of tracked aircraft`}
                />
              </Reveal.Item>
              <Reveal.Item className="lg:col-span-2">
                <StatTile
                  label="Median altitude, airborne"
                  value={withUnit(altitude(stats.medianAltitudeM, units))}
                  detail="Barometric"
                />
              </Reveal.Item>
              <Reveal.Item className="lg:col-span-2">
                <StatTile
                  label="Median ground speed, airborne"
                  value={withUnit(speed(stats.medianSpeedMps, units))}
                  detail={`${formatInteger(stats.countries)} ${stats.countries === 1 ? 'country' : 'countries'} of registration`}
                />
              </Reveal.Item>
            </Reveal>

            {stats.emergencies.length > 0 && !demoMode ? <EmergencyCodes aircraft={stats.emergencies} /> : null}

            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard
                title="Climbing, level, descending"
                description="Airborne aircraft by reported vertical rate. Within 200 ft/min counts as level."
                table={countTable(
                  'Vertical movement',
                  [
                    { label: 'Climbing', count: stats.verticalState.climbing },
                    { label: 'Level', count: stats.verticalState.level },
                    { label: 'Descending', count: stats.verticalState.descending },
                    { label: 'Not reported', count: stats.verticalState.unknown },
                  ],
                  stats.airborne,
                )}
              >
                <SegmentedBar
                  ariaLabel="Vertical movement of airborne aircraft"
                  unit="aircraft"
                  parts={[
                    { label: 'Climbing', value: stats.verticalState.climbing, color: BLUE },
                    { label: 'Level', value: stats.verticalState.level, color: ORANGE },
                    { label: 'Descending', value: stats.verticalState.descending, color: AQUA },
                    { label: 'Not reported', value: stats.verticalState.unknown, color: YELLOW, darkText: true },
                  ]}
                />
              </ChartCard>

              <ChartCard
                title="Aircraft tracked this session"
                description="One point per whole-network update received while this tab has been open."
                table={{
                  columns: ['Time (UTC)', 'Tracked', 'Airborne'],
                  rows: samples
                    .slice(-40)
                    .reverse()
                    .map((sample) => [formatZulu(sample.time), formatInteger(sample.total), formatInteger(sample.airborne)]),
                }}
              >
                <LineChart
                  points={trendPoints}
                  height={150}
                  ariaLabel="Aircraft tracked over this session"
                  formatX={(time) => formatZulu(time)}
                  formatY={(value) => `${formatInteger(value)} aircraft`}
                  emptyMessage={
                    demoMode
                      ? 'Session history is recorded for live data only.'
                      : 'The line appears after the second update. Leave this page open to build it up.'
                  }
                />
              </ChartCard>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <AltitudeCard bins={stats.altitudeBinsFt} units={units} />
              <SpeedCard bins={stats.speedBinsKt} units={units} />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <ChartCard
                className="lg:col-span-1"
                title="Countries of registration"
                description={`Top ${stats.topCountries.length} of ${formatInteger(stats.countries)}, by aircraft tracked.`}
                table={countTable('Country', stats.topCountries, stats.total)}
              >
                <RankedBars items={stats.topCountries.map((c) => ({ label: c.label, value: c.count }))} unit="aircraft" />
              </ChartCard>

              <ChartCard
                title="How positions are determined"
                description="ADS-B is broadcast by the aircraft. MLAT is computed from several receivers."
                table={countTable('Source', stats.positionSources, stats.total)}
              >
                <RankedBars
                  items={stats.positionSources.map((s) => ({ label: s.label === 'UNKNOWN' ? 'Not reported' : s.label, value: s.count }))}
                  unit="aircraft"
                />
              </ChartCard>

              <ChartCard
                title="Aircraft categories"
                description={`${formatInteger(stats.uncategorized)} aircraft do not broadcast a category and are left out.`}
                table={countTable('Category', stats.categories, stats.total - stats.uncategorized)}
              >
                <RankedBars
                  items={stats.categories.slice(0, 10).map((c) => ({ label: c.label, value: c.count }))}
                  unit="aircraft"
                  emptyMessage="No aircraft in this update broadcast a category."
                />
              </ChartCard>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <TopList
                title="Highest right now"
                aircraft={stats.highest}
                value={(a) => withUnit(altitude(a.baroAltitude, units))}
                valueHeading="Altitude"
              />
              <TopList
                title="Fastest right now"
                aircraft={stats.fastest}
                value={(a) => withUnit(speed(a.velocity, units))}
                valueHeading="Ground speed"
              />
            </div>

            <p className="pt-2 text-xs text-ink-3">
              {demoMode
                ? 'Simulated data generated by ARCTIC GLASS.'
                : 'Data: The OpenSky Network, opensky-network.org. Coverage depends on volunteer receivers, so regions without receivers are under-counted.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function AltitudeCard({ bins, units }: { bins: readonly HistogramBin[]; units: UnitSystem }) {
  const { data, caption } = altitudeData(bins, units);
  return (
    <ChartCard
      title="Altitude of airborne aircraft"
      description="Aircraft per altitude band."
      table={{ columns: ['Band', 'Aircraft'], rows: data.map((d) => [d.label, formatInteger(d.count)]) }}
    >
      <Histogram data={data} xCaption={caption} unit="aircraft" />
    </ChartCard>
  );
}

function SpeedCard({ bins, units }: { bins: readonly HistogramBin[]; units: UnitSystem }) {
  const { data, caption } = speedData(bins, units);
  return (
    <ChartCard
      title="Ground speed of airborne aircraft"
      description="Aircraft per speed band."
      table={{ columns: ['Band', 'Aircraft'], rows: data.map((d) => [d.label, formatInteger(d.count)]) }}
    >
      <Histogram data={data} xCaption={caption} unit="aircraft" />
    </ChartCard>
  );
}

function TopList({
  title,
  aircraft,
  value,
  valueHeading,
}: {
  title: string;
  aircraft: readonly Aircraft[];
  value: (aircraft: Aircraft) => string;
  valueHeading: string;
}) {
  return (
    <section className="card p-4">
      <h3 className="text-sm font-bold text-ink">{title}</h3>
      {aircraft.length === 0 ? (
        <p className="py-4 text-sm text-ink-3">No aircraft reported this value in the latest update.</p>
      ) : (
        <table className="mt-2 w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-3">
              <th scope="col" className="pb-1.5 font-normal">
                Flight
              </th>
              <th scope="col" className="pb-1.5 font-normal">
                Registered in
              </th>
              <th scope="col" className="pb-1.5 text-right font-normal">
                {valueHeading}
              </th>
            </tr>
          </thead>
          <tbody>
            {aircraft.map((a) => (
              <tr key={a.icao24} className="border-t border-line/60">
                <th scope="row" className="py-2 pr-3 text-left font-normal">
                  <Link href={`/?flight=${encodeURIComponent(a.icao24)}`} className="font-bold text-accent hover:underline">
                    {displayCallsign(a)}
                  </Link>
                </th>
                <td className="max-w-[9rem] truncate py-2 pr-3 text-ink-2">{a.originCountry}</td>
                <td className="tabular py-2 text-right text-ink">{value(a)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function EmergencyCodes({ aircraft }: { aircraft: readonly Aircraft[] }) {
  return (
    <section className="rounded-lg border border-alert/40 bg-alert/5 p-4">
      <h3 className="text-sm font-bold text-ink">Emergency transponder codes in use</h3>
      <p className="mt-0.5 text-xs text-ink-2">
        These aircraft are transmitting a reserved code. A code can also be set by mistake or during testing.
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {aircraft.slice(0, 12).map((a) => {
          const meaning = squawkMeaning(a.squawk);
          return (
            <li key={a.icao24}>
              <Link
                href={`/?flight=${encodeURIComponent(a.icao24)}`}
                className="flex items-center gap-2 rounded-md border border-alert/40 px-2.5 py-1.5 text-xs text-ink hover:bg-alert/10"
              >
                <span className="font-bold">{displayCallsign(a)}</span>
                <span className="text-ink-2">
                  {a.squawk}: {meaning?.label ?? 'Reserved code'}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div className="mt-6 space-y-4" role="status" aria-label="Loading statistics">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        <Skeleton className="col-span-2 h-32 lg:row-span-2 lg:h-auto" />
        <Skeleton className="h-24 lg:col-span-2" />
        <Skeleton className="h-24 lg:col-span-2" />
        <Skeleton className="h-24 lg:col-span-2" />
        <Skeleton className="h-24 lg:col-span-2" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}
