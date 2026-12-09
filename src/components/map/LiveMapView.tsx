'use client';

import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useApiResource } from '@/hooks/useApiResource';
import { isAirportIcao, isIcao24 } from '@/lib/aircraft-meta';
import { playSelectionChime } from '@/lib/audio/sound-store';
import { usePreferences } from '@/lib/preferences-store';
import { isSimulatedId } from '@/lib/simulation';
import type { AircraftSearchPayload, Airport, AirportsPayload, BBox, FlightTrack } from '@/lib/types';
import { formatInteger } from '@/lib/units';
import { decodeAircraft, isWireRow } from '@/lib/wire';

import { FlightPanel } from '../flight/FlightPanel';
import { useFlightData } from '../providers/FlightDataProvider';
import { TrafficUnavailable } from '../shell/TrafficUnavailable';
import { Spinner } from '../ui/feedback';
import { InfoIcon } from '../ui/icons';
import { MapLegend } from './MapLegend';
import { MapToolbar, type MapViewMode } from './MapToolbar';
import { TrafficList } from './TrafficList';

// Mapbox GL needs the browser (WebGL, window), so it is never rendered on
// the server and its code is only downloaded when the map is shown.
const FlightMap = dynamic(() => import('./FlightMap'), {
  ssr: false,
  loading: () => <MapPlaceholder label="Loading the map" />,
});

const TRACK_REFRESH_MS = 60_000;
const NO_AIRPORTS: readonly Airport[] = [];

function MapPlaceholder({ label }: { label: string }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-night-900">
      <div className="flex items-center gap-3 text-sm text-ink-2">
        <Spinner />
        {label}
      </div>
    </div>
  );
}

function readSelection(raw: string | null): string | null {
  if (raw === null) return null;
  const value = raw.trim().toLowerCase();
  return isIcao24(value) || (isSimulatedId(value) && value.length <= 12) ? value : null;
}

/** The live map page: map or list, overlays, and the flight panel. */
export function LiveMapView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preferences = usePreferences();
  const { aircraft, byId, timing, status, demoMode, requestScope } = useFlightData();

  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN?.trim() || null;
  const [view, setView] = useState<MapViewMode>('map');
  const [showAirports, setShowAirports] = useState(true);
  const activeView: MapViewMode = token === null ? 'list' : view;

  // --- Selection (kept in the URL so it can be linked and shared) -----------
  const selectedId = readSelection(searchParams.get('flight'));
  const inView = selectedId !== null ? (byId.get(selectedId) ?? null) : null;
  const needsLookup = selectedId !== null && inView === null && isIcao24(selectedId) && !demoMode;
  const lookup = useApiResource<AircraftSearchPayload>(
    needsLookup ? `/api/flights/search?icao24=${selectedId}` : null,
  );
  const lookedUp = useMemo(() => {
    const row = lookup.data?.rows.find(isWireRow);
    return row !== undefined ? decodeAircraft(row) : null;
  }, [lookup.data]);
  const selectedAircraft = inView ?? (lookedUp !== null && lookedUp.icao24 === selectedId ? lookedUp : null);

  const select = useCallback(
    (icao24: string) => {
      playSelectionChime();
      router.replace(`/?flight=${encodeURIComponent(icao24)}`, { scroll: false });
    },
    [router],
  );
  const clearSelection = useCallback(() => router.replace('/', { scroll: false }), [router]);

  // --- Track of the selected aircraft -----------------------------------------
  const trackUrl =
    selectedAircraft !== null && isIcao24(selectedAircraft.icao24)
      ? `/api/flights/${selectedAircraft.icao24}/track`
      : null;
  const track = useApiResource<FlightTrack | null>(trackUrl);
  const reloadTrack = track.reload;
  useEffect(() => {
    if (trackUrl === null) return;
    const interval = window.setInterval(reloadTrack, TRACK_REFRESH_MS);
    return () => window.clearInterval(interval);
  }, [trackUrl, reloadTrack]);

  // --- Airports ---------------------------------------------------------------
  const majorAirports = useApiResource<AirportsPayload>(token !== null ? '/api/airports' : null);
  const airportParam = (searchParams.get('airport') ?? '').trim().toUpperCase();
  const focusLookup = useApiResource<AirportsPayload>(
    token !== null && isAirportIcao(airportParam) ? `/api/airports?icao=${airportParam}` : null,
  );
  const focusAirport = focusLookup.data?.airports[0] ?? null;

  // --- Which area to load -----------------------------------------------------
  const onViewportChange = useCallback((bbox: BBox | null) => requestScope(bbox), [requestScope]);
  useEffect(() => {
    // Without a map there is no viewport: list the whole network.
    if (token === null) requestScope(null);
  }, [token, requestScope]);

  const visibleCount = useMemo(
    () => (preferences.showGroundTraffic ? aircraft.length : aircraft.filter((a) => !a.onGround).length),
    [aircraft, preferences.showGroundTraffic],
  );
  const hasData = status === 'live' || status === 'stale' || status === 'simulated';

  return (
    <div className="absolute inset-0 overflow-hidden bg-night-900">
      {token !== null ? (
        <div className={activeView === 'map' ? 'absolute inset-0' : 'hidden'}>
          <FlightMap
            token={token}
            active={activeView === 'map'}
            aircraft={aircraft}
            byId={byId}
            timing={timing}
            selectedId={selectedId}
            selectedAircraft={selectedAircraft}
            track={track.data}
            airports={majorAirports.data?.airports ?? NO_AIRPORTS}
            showAirports={showAirports}
            focusAirport={focusAirport}
            preferences={preferences}
            onSelect={select}
            onViewportChange={onViewportChange}
          />
        </div>
      ) : null}

      {activeView === 'list' ? (
        <div className="absolute inset-0 flex flex-col bg-night-900 pt-16 lg:pr-[396px]">
          {token === null ? <MapSetupNotice /> : null}
          <div className="min-h-0 flex-1">
            <TrafficList aircraft={aircraft} selectedId={selectedId} preferences={preferences} onSelect={select} />
          </div>
        </div>
      ) : null}

      {/* Controls over the map */}
      <div className="pointer-events-none absolute top-3 left-3 z-20 flex flex-wrap items-start gap-2">
        <div className="pointer-events-auto">
          <MapToolbar
            view={activeView}
            onViewChange={setView}
            mapAvailable={token !== null}
            preferences={preferences}
            showAirports={showAirports}
            onShowAirportsChange={setShowAirports}
          />
        </div>
        {hasData ? (
          <p className="glass tabular pointer-events-auto flex h-10 items-center rounded-lg px-3 text-xs text-ink-2" aria-live="polite">
            <span className="mr-1.5 font-bold text-ink">{formatInteger(visibleCount)}</span>
            aircraft {activeView === 'map' ? 'in view' : 'listed'}
          </p>
        ) : null}
        {status === 'loading' ? (
          <p className="glass pointer-events-auto flex h-10 items-center gap-2.5 rounded-lg px-3 text-xs text-ink-2" role="status">
            <Spinner size={14} />
            Contacting OpenSky
          </p>
        ) : null}
      </div>

      {activeView === 'map' && token !== null ? (
        <div className={selectedId !== null ? 'absolute bottom-10 left-3 z-10 hidden lg:block' : 'absolute bottom-10 left-3 z-10'}>
          <MapLegend
            preferences={preferences}
            hasSimulated={status === 'simulated'}
            hasSelection={selectedId !== null}
          />
        </div>
      ) : null}

      {status === 'error' ? (
        <div className="absolute inset-x-3 top-20 z-20 mx-auto max-w-md">
          <div className="glass rounded-xl p-3">
            <TrafficUnavailable />
          </div>
        </div>
      ) : null}

      {selectedId !== null ? (
        <FlightPanel
          selectedId={selectedId}
          aircraft={selectedAircraft}
          lookupLoading={needsLookup && lookup.loading}
          lookupError={needsLookup ? lookup.error : null}
          timing={timing}
          track={track}
          units={preferences.units}
          onClose={clearSelection}
        />
      ) : null}
    </div>
  );
}

function MapSetupNotice() {
  return (
    <div className="mx-4 mb-3 rounded-lg border border-accent/40 bg-accent/5 p-4">
      <div className="flex items-start gap-3">
        <InfoIcon size={18} className="mt-0.5 shrink-0 text-accent" />
        <div className="min-w-0 text-sm">
          <p className="font-bold text-ink">The map needs a Mapbox access token</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink-2">
            <li>Create a free Mapbox account and copy your default public token. It starts with pk.</li>
            <li>
              Add <code className="rounded bg-night-700 px-1 py-0.5 font-mono text-xs text-ink">NEXT_PUBLIC_MAPBOX_TOKEN=your-token</code> to
              the file <code className="rounded bg-night-700 px-1 py-0.5 font-mono text-xs text-ink">.env.local</code>.
            </li>
            <li>Restart the development server.</li>
          </ol>
          <p className="mt-2 text-xs text-ink-3">Until then, live traffic is shown as a list.</p>
        </div>
      </div>
    </div>
  );
}
