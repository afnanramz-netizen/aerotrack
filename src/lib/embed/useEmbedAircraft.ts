import { useEffect, useRef, useState } from 'react';

import { fetchApi, isAbortError } from '../api-client';
import type { Aircraft, AircraftIdentity, AircraftSearchPayload } from '../types';
import { decodeAircraft, isWireRow } from '../wire';

/**
 * Dedicated poller for the public embed widget. Deliberately NOT built on
 * `FlightDataProvider`/`useApiResource` (those pull in demo-mode and
 * dashboard-only machinery) — this is a minimal, standalone loop for a
 * single aircraft, safe to run on a page with no other providers mounted.
 *
 * `icao24` is expected to stay constant for the life of the component (the
 * embed page mounts one widget per route param), so this hook does not
 * handle re-pointing itself at a different aircraft mid-life.
 */

export type EmbedAircraftStatus = 'loading' | 'ready' | 'error' | 'offline';

export interface EmbedAircraftState {
  aircraft: Aircraft | null;
  identity: AircraftIdentity | null;
  status: EmbedAircraftStatus;
  lastUpdatedMs: number | null;
}

/** OpenSky updates state at best every 5-10s; this is the floor regardless of what a caller asks for. */
export const EMBED_MIN_REFRESH_SECONDS = 15;

export function useEmbedAircraft(icao24: string, refreshSeconds: number): EmbedAircraftState {
  const [state, setState] = useState<EmbedAircraftState>({
    aircraft: null,
    identity: null,
    status: 'loading',
    lastUpdatedMs: null,
  });
  const hadDataRef = useRef(false);
  const identityFetchedRef = useRef(false);

  const intervalMs = Math.max(EMBED_MIN_REFRESH_SECONDS, refreshSeconds) * 1000;

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const poll = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const payload = await fetchApi<AircraftSearchPayload>(
          `/api/flights/search?icao24=${encodeURIComponent(icao24)}`,
          controller.signal,
        );
        if (cancelled) return;
        const row = payload.rows.find(isWireRow);
        const aircraft = row !== undefined ? decodeAircraft(row) : null;
        if (aircraft !== null) hadDataRef.current = true;
        setState((previous) => ({
          aircraft: aircraft ?? previous.aircraft,
          identity: previous.identity,
          status: aircraft !== null ? 'ready' : hadDataRef.current ? 'offline' : 'error',
          lastUpdatedMs: aircraft !== null ? Date.now() : previous.lastUpdatedMs,
        }));
      } catch (error) {
        if (isAbortError(error) || cancelled) return;
        setState((previous) => ({
          ...previous,
          status: hadDataRef.current ? 'offline' : 'error',
        }));
      }

      if (!identityFetchedRef.current) {
        identityFetchedRef.current = true;
        try {
          const identity = await fetchApi<AircraftIdentity | null>(
            `/api/aircraft/${encodeURIComponent(icao24)}`,
            controller.signal,
          );
          if (!cancelled) setState((previous) => ({ ...previous, identity }));
        } catch (error) {
          if (!isAbortError(error)) {
            // Registry identity is a nice-to-have; failing it should never
            // take down the live state the widget already has.
            identityFetchedRef.current = false;
          }
        }
      }
    };

    void poll();
    const interval = window.setInterval(() => void poll(), intervalMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void poll();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [icao24, intervalMs]);

  return state;
}
