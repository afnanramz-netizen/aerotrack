'use client';

import dynamic from 'next/dynamic';
import { useMemo, type CSSProperties } from 'react';

import { useNow } from '@/hooks/useNow';
import { displayCallsign } from '@/lib/aircraft-meta';
import type { EmbedSize, EmbedTheme } from '@/lib/embed/buildEmbedSnippet';
import { useEmbedAircraft } from '@/lib/embed/useEmbedAircraft';
import { altitude, formatAge, formatHeading, speed, withUnit } from '@/lib/units';

// Mapbox GL needs the browser (WebGL, window); never render it on the
// server, and only download it when the widget actually has a token.
const EmbedMap = dynamic(() => import('../map/EmbedMap'), { ssr: false });

export interface EmbedWidgetProps {
  icao24: string;
  theme: EmbedTheme;
  size: EmbedSize;
  refreshSeconds: number;
  mapboxToken: string | null;
  /** Resolved deployment origin, no trailing slash (may be '' for a relative link). */
  siteUrl: string;
}

/**
 * The widget's own fixed palette (the Phase 2 brief's exact hex values),
 * deliberately independent of the app's `--color-night-*` tokens and the
 * `.dark` class on <html>: those flip with the VISITOR's OS colour scheme
 * (and the app's light/dark default is inverted from what you'd expect),
 * which would make the embed ignore the `theme` query param an embedding
 * site explicitly chose. Applied as CSS custom properties on the root, so
 * it stays correct regardless of the embedding page's own theme.
 */
const PALETTE: Record<EmbedTheme, Record<string, string>> = {
  dark: {
    '--ew-bg': '#050b16',
    '--ew-bg2': '#0c1728',
    '--ew-card': '#101f35',
    '--ew-text': '#eaf4ff',
    '--ew-text2': '#91a6c0',
    '--ew-accent': '#00d9ff',
    '--ew-accent2': '#328bff',
    '--ew-border': 'rgba(234,244,255,0.12)',
  },
  light: {
    '--ew-bg': '#ffffff',
    '--ew-bg2': '#f2f7fc',
    '--ew-card': '#eaf2fc',
    '--ew-text': '#10243d',
    '--ew-text2': '#5b6b82',
    '--ew-accent': '#1769ff',
    '--ew-accent2': '#328bff',
    '--ew-border': 'rgba(16,36,61,0.12)',
  },
};

function backLink(siteUrl: string, icao24: string): string {
  return `${siteUrl.replace(/\/+$/, '')}/?flight=${encodeURIComponent(icao24)}`;
}

export function EmbedWidget({ icao24, theme, size, refreshSeconds, mapboxToken, siteUrl }: EmbedWidgetProps) {
  const { aircraft, identity, status, lastUpdatedMs } = useEmbedAircraft(icao24, refreshSeconds);
  const now = useNow(1000);

  const ageSeconds = useMemo(() => {
    if (lastUpdatedMs === null || now === null) return null;
    return (now - lastUpdatedMs) / 1000;
  }, [lastUpdatedMs, now]);

  const aircraftType = identity
    ? [identity.manufacturer, identity.model].filter((part): part is string => part !== null).join(' ') || null
    : null;

  const statusLabel =
    aircraft === null ? null : status === 'offline' ? 'Offline' : aircraft.onGround ? 'On ground' : 'Airborne';

  return (
    <div
      data-embed-theme={theme}
      data-embed-size={size}
      style={PALETTE[theme] as unknown as CSSProperties}
      className="flex h-full w-full flex-col overflow-hidden rounded-2xl border p-3 font-sans"
    >
      <style>{`
        [data-embed-theme] { background: var(--ew-bg); color: var(--ew-text); border-color: var(--ew-border); }
      `}</style>
      <header className="flex shrink-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{aircraft !== null ? displayCallsign(aircraft) : icao24.toUpperCase()}</p>
          <p className="truncate text-[11px]" style={{ color: 'var(--ew-text2)' }}>
            <span className="font-mono">{icao24.toUpperCase()}</span>
            {aircraftType !== null ? <span> · {aircraftType}</span> : null}
            {identity?.registration ? <span> · {identity.registration}</span> : null}
          </p>
        </div>
        {statusLabel !== null ? (
          <span
            className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap"
            style={{ borderColor: 'var(--ew-accent2)', color: 'var(--ew-accent2)' }}
          >
            {statusLabel}
          </span>
        ) : null}
      </header>

      <div
        className="relative mt-2 min-h-0 flex-1 overflow-hidden rounded-xl"
        style={{ background: 'var(--ew-bg2)' }}
      >
        {status === 'loading' ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <span
              className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-t-transparent"
              style={{ borderColor: 'var(--ew-accent)', borderTopColor: 'transparent' }}
            />
          </div>
        ) : status === 'error' ? (
          <div
            className="absolute inset-0 flex items-center justify-center p-3 text-center text-[11px]"
            style={{ color: 'var(--ew-text2)' }}
          >
            Could not load live data for this aircraft right now.
          </div>
        ) : aircraft === null ? (
          <div
            className="absolute inset-0 flex items-center justify-center p-3 text-center text-[11px]"
            style={{ color: 'var(--ew-text2)' }}
          >
            No live data for this aircraft.
          </div>
        ) : (
          <>
            {mapboxToken !== null ? <EmbedMap token={mapboxToken} aircraft={aircraft} theme={theme} /> : null}
            <dl
              className="absolute inset-x-0 bottom-0 grid grid-cols-3 gap-1.5 p-1.5 text-[11px] backdrop-blur-sm"
              style={{ background: 'rgba(5,11,22,0.55)', color: '#eaf4ff' }}
            >
              <Stat label="Alt" value={withUnit(altitude(aircraft.baroAltitude ?? aircraft.geoAltitude, 'aviation'))} />
              <Stat label="Spd" value={withUnit(speed(aircraft.velocity, 'aviation'))} />
              <Stat label="Hdg" value={formatHeading(aircraft.trueTrack)} />
            </dl>
          </>
        )}
      </div>

      <footer className="mt-2 flex shrink-0 items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--ew-text2)' }}>
        <span>{ageSeconds !== null ? `Updated ${formatAge(ageSeconds)}` : 'Waiting for data'}</span>
        <a
          href={backLink(siteUrl, icao24)}
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold hover:underline"
          style={{ color: 'var(--ew-accent)' }}
        >
          ARCTIC GLASS
        </a>
      </footer>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center">
      <p className="opacity-60">{label}</p>
      <p className="font-bold" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </p>
    </div>
  );
}
