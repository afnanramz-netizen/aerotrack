'use client';

import dynamic from 'next/dynamic';
import { useSyncExternalStore } from 'react';

import { GateFallbackArt } from './GateFallbackArt';

const AircraftCanvas = dynamic(() => import('./AircraftCanvas').then((mod) => mod.AircraftCanvas), {
  ssr: false,
});

function subscribe(): () => void {
  // Feature/preference support doesn't change after mount; no real store to
  // subscribe to, just a one-shot synchronous read (see getSnapshot).
  return () => {};
}

function getSnapshot(): boolean {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  // Touch devices skip the continuous WebGL animation: it would run right
  // alongside the live map's own WebGL context (also animating underneath
  // the gate), which is real, ongoing CPU/GPU cost on weaker mobile
  // hardware for a purely decorative backdrop. The static art below already
  // covers this case well.
  if (window.matchMedia('(pointer: coarse)').matches) return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl') ?? canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * Always server-rendered (only `AircraftCanvas` itself is `ssr: false`), so
 * the static fallback paints immediately with no loading gap. The
 * WebGL/reduced-motion decision uses `useSyncExternalStore` — the same
 * SSR-safe pattern as `useMediaQuery` (src/hooks/useMediaQuery.ts) — rather
 * than a `useEffect` + `useState`: that hook intentionally reports `false`
 * during SSR/hydration and corrects after mount with no extra render-phase
 * state update, so reduced-motion/no-WebGL visitors never trigger the
 * Three.js chunk download in the first place.
 */
export function AircraftScene() {
  const showCanvas = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <GateFallbackArt
        className={showCanvas ? 'opacity-0 transition-opacity duration-700' : 'opacity-100 transition-opacity duration-700'}
      />
      {showCanvas ? (
        <div className="animate-rise absolute inset-0">
          <AircraftCanvas />
        </div>
      ) : null}
    </div>
  );
}
