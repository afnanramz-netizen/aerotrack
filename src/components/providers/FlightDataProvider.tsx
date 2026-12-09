'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { ApiClientError, fetchApi, isAbortError, toFailure, type ApiFailure } from '@/lib/api-client';
import type { SnapshotTiming } from '@/lib/map-features';
import { bboxKey, normalizeQueryBBox } from '@/lib/opensky/credits';
import { usePreferences } from '@/lib/preferences-store';
import { generateSimulatedAircraft } from '@/lib/simulation';
import type { Aircraft, BBox, SnapshotMeta, SnapshotPayload } from '@/lib/types';
import { decodeAircraft, isWireRow } from '@/lib/wire';

/**
 * Holds the traffic currently on screen and keeps it up to date.
 *
 * One polling loop serves the whole app. Pages say which area they need
 * (`requestScope`): the map asks for its viewport, the statistics page for
 * the whole network. Polling pauses while the tab is hidden, backs off when
 * the server reports a rate limit, and keeps the last good data on screen
 * (marked stale) when an update fails.
 *
 * Demo mode replaces live data with generated aircraft and is always
 * reported as `status: 'simulated'` so the UI can label it.
 */

export type TrafficStatus = 'loading' | 'live' | 'stale' | 'error' | 'simulated';

/** One point of the "aircraft tracked this session" series. */
export interface TrafficSample {
  /** OpenSky snapshot time, unix seconds. */
  time: number;
  total: number;
  airborne: number;
}

interface TrafficState {
  aircraft: Aircraft[];
  status: TrafficStatus;
  /** The most recent failure. Also set while showing stale data. */
  error: ApiFailure | null;
  timing: SnapshotTiming | null;
  meta: SnapshotMeta | null;
  /** Area the current data covers; null means the whole network. */
  coverage: BBox | null;
  /** Epoch ms of the next automatic attempt, while waiting out a failure. */
  retryAt: number | null;
}

interface FlightDataContextValue extends TrafficState {
  byId: ReadonlyMap<string, Aircraft>;
  /** Whole-network samples collected while this tab has been open. */
  samples: readonly TrafficSample[];
  demoMode: boolean;
  setDemoMode: (enabled: boolean) => void;
  /** Ask for traffic in an area (null = whole network). Debounced. */
  requestScope: (bbox: BBox | null) => void;
  /** Fetch now, regardless of the refresh interval. */
  refresh: () => void;
}

const FlightDataContext = createContext<FlightDataContextValue | null>(null);

const INITIAL_STATE: TrafficState = {
  aircraft: [],
  status: 'loading',
  error: null,
  timing: null,
  meta: null,
  coverage: null,
  retryAt: null,
};

const SCOPE_DEBOUNCE_MS = 450;
const MIN_RETRY_MS = 15_000;
const MAX_RETRY_MS = 5 * 60_000;
const SIMULATION_TICK_MS = 2_000;
const MAX_SAMPLES = 180;

function snapshotUrl(scope: BBox | null): string {
  if (scope === null) return '/api/flights';
  const params = new URLSearchParams({
    lamin: String(scope.lamin),
    lomin: String(scope.lomin),
    lamax: String(scope.lamax),
    lomax: String(scope.lomax),
  });
  return `/api/flights?${params.toString()}`;
}

export function FlightDataProvider({ children }: { children: ReactNode }) {
  const { refreshSeconds } = usePreferences();

  const [state, setState] = useState<TrafficState>(INITIAL_STATE);
  const [samples, setSamples] = useState<TrafficSample[]>([]);
  const [demoMode, setDemoModeState] = useState(false);
  const [scope, setScope] = useState<{ key: string; bbox: BBox | null }>({ key: bboxKey(null), bbox: null });
  const [refreshNonce, setRefreshNonce] = useState(0);

  const scopeTimer = useRef<number | undefined>(undefined);

  const requestScope = useCallback((bbox: BBox | null) => {
    const normalized = normalizeQueryBBox(bbox);
    const key = bboxKey(normalized);
    window.clearTimeout(scopeTimer.current);
    scopeTimer.current = window.setTimeout(() => {
      setScope((current) => (current.key === key ? current : { key, bbox: normalized }));
    }, SCOPE_DEBOUNCE_MS);
  }, []);

  useEffect(() => () => window.clearTimeout(scopeTimer.current), []);

  const refresh = useCallback(() => setRefreshNonce((n) => n + 1), []);

  const setDemoMode = useCallback((enabled: boolean) => {
    setDemoModeState(enabled);
    // Never leave data from the other mode on screen under the wrong label.
    setState(INITIAL_STATE);
  }, []);

  // --- Live polling ---------------------------------------------------------
  useEffect(() => {
    if (demoMode) return;

    let cancelled = false;
    let timer: number | undefined;
    let controller: AbortController | null = null;
    const intervalMs = refreshSeconds > 0 ? refreshSeconds * 1000 : null;

    const schedule = (delayMs: number | null) => {
      window.clearTimeout(timer);
      if (delayMs !== null && !cancelled) timer = window.setTimeout(tick, delayMs);
    };

    const tick = async () => {
      if (cancelled || document.visibilityState === 'hidden') return;
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;

      try {
        const payload = await fetchApi<SnapshotPayload>(snapshotUrl(scope.bbox), signal);
        if (cancelled || signal.aborted) return;

        const aircraft = payload.rows.filter(isWireRow).map(decodeAircraft);
        const stale = payload.meta.stale;
        setState({
          aircraft,
          status: stale ? 'stale' : 'live',
          error: stale
            ? {
                code: 'UPSTREAM_ERROR',
                message: payload.meta.staleReason ?? 'OpenSky could not be reached.',
                retryAfterSeconds: null,
              }
            : null,
          timing: { snapshotTime: payload.time, snapshotClientMs: Date.now() - payload.ageMs },
          meta: payload.meta,
          coverage: payload.bbox,
          retryAt: null,
        });

        if (payload.bbox === null && !stale) {
          const sample: TrafficSample = {
            time: payload.time,
            total: aircraft.length,
            airborne: aircraft.reduce((count, a) => count + (a.onGround ? 0 : 1), 0),
          };
          setSamples((current) =>
            current.at(-1)?.time === sample.time ? current : [...current.slice(-(MAX_SAMPLES - 1)), sample],
          );
        }

        schedule(intervalMs);
      } catch (error) {
        if (cancelled || isAbortError(error) || signal.aborted) return;
        const failure = toFailure(error);
        const waitMs =
          error instanceof ApiClientError && failure.retryAfterSeconds !== null
            ? Math.min(MAX_RETRY_MS, Math.max(MIN_RETRY_MS, failure.retryAfterSeconds * 1000))
            : Math.max(MIN_RETRY_MS, intervalMs ?? MIN_RETRY_MS);
        // A bad request will not fix itself: do not retry automatically.
        const retry = failure.code === 'BAD_REQUEST' ? null : waitMs;
        setState((previous) => ({
          ...previous,
          status: previous.aircraft.length > 0 && previous.status !== 'simulated' ? 'stale' : 'error',
          error: failure,
          retryAt: retry === null ? null : Date.now() + retry,
        }));
        schedule(retry);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void tick();
      else window.clearTimeout(timer);
    };

    void tick();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller?.abort();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [demoMode, scope, refreshSeconds, refreshNonce]);

  // --- Demo mode (simulated traffic) ---------------------------------------
  useEffect(() => {
    if (!demoMode) return;

    const update = () => {
      const now = Date.now();
      setState({
        aircraft: generateSimulatedAircraft(now),
        status: 'simulated',
        error: null,
        timing: { snapshotTime: Math.floor(now / 1000), snapshotClientMs: now },
        meta: null,
        coverage: null,
        retryAt: null,
      });
    };

    const first = window.setTimeout(update, 0);
    const interval = window.setInterval(update, SIMULATION_TICK_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
    };
  }, [demoMode]);

  const byId = useMemo(() => new Map(state.aircraft.map((a) => [a.icao24, a])), [state.aircraft]);

  const value = useMemo<FlightDataContextValue>(
    () => ({ ...state, byId, samples, demoMode, setDemoMode, requestScope, refresh }),
    [state, byId, samples, demoMode, setDemoMode, requestScope, refresh],
  );

  return <FlightDataContext.Provider value={value}>{children}</FlightDataContext.Provider>;
}

export function useFlightData(): FlightDataContextValue {
  const context = useContext(FlightDataContext);
  if (context === null) throw new Error('useFlightData must be used inside <FlightDataProvider>');
  return context;
}
