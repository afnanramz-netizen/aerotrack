'use client';

import { useEffect, useRef, useState } from 'react';

import { useAuth } from '@/components/providers/AuthProvider';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { upsertUserLocation } from '@/lib/supabase/notifications';

/** Only bother writing a new location if we've moved at least this far. */
const MIN_MOVE_METERS = 500;
/** ...or if it's just been a while, so a stationary user still looks "recently seen". */
const MIN_RESEND_INTERVAL_MS = 5 * 60 * 1000;

function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusM = 6_371_000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadiusM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Keeps the server's record of "where this user last was" fresh, so the
 * scheduled monitoring job can evaluate proximity alerts even when ARCTIC GLASS
 * itself isn't open (there is no true background location access from a
 * website — this is a best-effort "last known location", refreshed whenever
 * the app happens to be open in the foreground with permission granted).
 */
export function useLocationTracking(enabled: boolean): { supported: boolean; error: string | null } {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const supported = typeof window !== 'undefined' && 'geolocation' in navigator;
  const [error, setError] = useState<string | null>(null);
  const lastSentRef = useRef<{ lat: number; lon: number; atMs: number } | null>(null);

  useEffect(() => {
    if (!enabled || !supported || userId === null) return;
    const supabase = getBrowserSupabase();
    if (supabase === null) return;

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const last = lastSentRef.current;
        const now = Date.now();
        const moved = last === null || distanceMeters(last.lat, last.lon, latitude, longitude) >= MIN_MOVE_METERS;
        const stale = last === null || now - last.atMs >= MIN_RESEND_INTERVAL_MS;
        if (!moved && !stale) return;

        lastSentRef.current = { lat: latitude, lon: longitude, atMs: now };
        upsertUserLocation(supabase, userId, {
          latitude,
          longitude,
          accuracyMeters: Number.isFinite(accuracy) ? accuracy : null,
        }).catch(() => {
          // Non-fatal: the next position update will just retry.
        });
        setError(null);
      },
      (geoError) => {
        setError(geoError.message || 'Could not get your location.');
      },
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 20_000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [enabled, supported, userId]);

  return { supported, error };
}
