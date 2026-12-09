'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { useApiResource } from '@/hooks/useApiResource';
import { displayCallsign, isIcao24 } from '@/lib/aircraft-meta';
import { renderFlightCard, FLIGHT_CARD_HEIGHT, FLIGHT_CARD_WIDTH, type FlightCardData } from '@/lib/card/flightCard';
import type { Aircraft, AircraftIdentity, GeoPlace } from '@/lib/types';
import { altitude, formatHeading, speed, withUnit, type UnitSystem } from '@/lib/units';

import { Button, IconButton } from '../ui/Button';
import { LoadingBlock } from '../ui/feedback';
import { CloseIcon, DownloadIcon } from '../ui/icons';

const TIMESTAMP_FORMAT = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});

function fileSafe(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'flight';
}

export function FlightCardModal({ aircraft, units, onClose }: { aircraft: Aircraft; units: UnitSystem; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const identity = useApiResource<AircraftIdentity | null>(
    !aircraft.simulated && isIcao24(aircraft.icao24) ? `/api/aircraft/${aircraft.icao24}` : null,
  );
  const place = useApiResource<GeoPlace | null>(
    aircraft.latitude !== null && aircraft.longitude !== null
      ? `/api/geocode?lat=${aircraft.latitude.toFixed(1)}&lon=${aircraft.longitude.toFixed(1)}`
      : null,
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (identity.loading || place.loading) return;
    const canvas = canvasRef.current;
    if (canvas === null) return;

    const aircraftTitle = identity.data
      ? [identity.data.manufacturer, identity.data.model].filter((part) => part !== null).join(' ') || null
      : null;

    const data: FlightCardData = {
      callsign: displayCallsign(aircraft),
      icao24: aircraft.icao24,
      originCountry: aircraft.originCountry,
      aircraftTitle,
      registration: identity.data?.registration ?? null,
      operator: identity.data?.operator ?? null,
      statusLabel: aircraft.simulated ? 'Simulated' : aircraft.onGround ? 'On the ground' : 'Airborne',
      statusTone: aircraft.simulated ? 'simulated' : aircraft.onGround ? 'ground' : 'live',
      altitudeText: withUnit(altitude(aircraft.baroAltitude ?? aircraft.geoAltitude, units)),
      speedText: withUnit(speed(aircraft.velocity, units)),
      headingText: formatHeading(aircraft.trueTrack),
      squawkText: aircraft.squawk ?? '—',
      locationText:
        place.data?.label ??
        (aircraft.latitude !== null && aircraft.longitude !== null
          ? `${aircraft.latitude.toFixed(2)}, ${aircraft.longitude.toFixed(2)}`
          : 'Position unknown'),
      generatedLabel: `${TIMESTAMP_FORMAT.format(new Date())}Z`,
      attributionText: aircraft.simulated ? 'Simulated data · ARCTIC GLASS' : 'Data: The OpenSky Network',
    };

    let cancelled = false;
    void renderFlightCard(canvas, data).then(() => {
      if (cancelled) return;
      setReady(true);
      canvas.toBlob((blob) => {
        if (cancelled || blob === null) return;
        setDownloadUrl((previous) => {
          if (previous !== null) URL.revokeObjectURL(previous);
          return URL.createObjectURL(blob);
        });
      });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `aircraft` is a fresh object each poll; depend on the fields that actually change the card.
  }, [
    aircraft.icao24,
    aircraft.callsign,
    aircraft.originCountry,
    aircraft.simulated,
    aircraft.onGround,
    aircraft.baroAltitude,
    aircraft.geoAltitude,
    aircraft.velocity,
    aircraft.trueTrack,
    aircraft.squawk,
    aircraft.latitude,
    aircraft.longitude,
    identity.data,
    identity.loading,
    place.data,
    place.loading,
    units,
  ]);

  useEffect(
    () => () => {
      setDownloadUrl((previous) => {
        if (previous !== null) URL.revokeObjectURL(previous);
        return previous;
      });
    },
    [],
  );

  const canCopy = typeof window !== 'undefined' && 'clipboard' in navigator && typeof window.ClipboardItem === 'function';

  const copyImage = () => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    canvas.toBlob(async (blob) => {
      if (blob === null) return;
      try {
        await navigator.clipboard.write([new window.ClipboardItem({ [blob.type]: blob })]);
        setCopyState('copied');
        setTimeout(() => setCopyState('idle'), 2000);
      } catch {
        setCopyState('failed');
      }
    });
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Flight card"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-night-950/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass w-full max-w-2xl rounded-xl p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Flight card</h2>
            <p className="mt-0.5 text-xs text-ink-2">A shareable snapshot of {displayCallsign(aircraft)}, ready to download.</p>
          </div>
          <IconButton label="Close" onClick={onClose}>
            <CloseIcon size={20} />
          </IconButton>
        </div>

        <div className="relative mt-4 overflow-hidden rounded-lg border border-line bg-night-950">
          <canvas
            ref={canvasRef}
            width={FLIGHT_CARD_WIDTH}
            height={FLIGHT_CARD_HEIGHT}
            className="block h-auto w-full"
          />
          {!ready ? (
            <div className="absolute inset-0 flex items-center justify-center bg-night-950/80">
              <LoadingBlock label="Composing the card" />
            </div>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <Button
            variant="primary"
            disabled={downloadUrl === null}
            onClick={() => {
              if (downloadUrl === null) return;
              const anchor = document.createElement('a');
              anchor.href = downloadUrl;
              anchor.download = `arcticglass-${fileSafe(displayCallsign(aircraft))}.png`;
              anchor.click();
            }}
          >
            <DownloadIcon size={16} />
            Download PNG
          </Button>
          {canCopy ? (
            <Button variant="secondary" disabled={!ready} onClick={copyImage}>
              {copyState === 'copied' ? 'Copied!' : copyState === 'failed' ? 'Could not copy' : 'Copy image'}
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
