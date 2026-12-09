'use client';

import mapboxgl from 'mapbox-gl';
import { useEffect, useRef } from 'react';

import type { Aircraft } from '@/lib/types';

import 'mapbox-gl/dist/mapbox-gl.css';

/**
 * Minimal single-aircraft map for the public embed widget. Deliberately NOT
 * `FlightMap.tsx` — no airports layer, no idle rotation, no track line, no
 * `Preferences` dependency, just a marker on a plain Mapbox style. Keeps the
 * embed bundle light, since it is downloaded on third-party pages.
 */

export interface EmbedMapProps {
  token: string;
  aircraft: Aircraft | null;
  theme: 'dark' | 'light';
}

const STYLE_URL: Record<'dark' | 'light', string> = {
  dark: 'mapbox://styles/mapbox/dark-v11',
  light: 'mapbox://styles/mapbox/light-v11',
};

const MARKER_COLOR: Record<'dark' | 'light', string> = {
  dark: '#00d9ff',
  light: '#1769ff',
};

export default function EmbedMap({ token, aircraft, theme }: EmbedMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return;

    mapboxgl.accessToken = token;
    const map = new mapboxgl.Map({
      container,
      style: STYLE_URL[theme],
      center: [aircraft?.longitude ?? 0, aircraft?.latitude ?? 20],
      zoom: aircraft?.latitude != null && aircraft?.longitude != null ? 5 : 1,
      attributionControl: false,
      interactive: false,
    });
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right');
    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // Theme/token changes recreate the map; aircraft position is handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, theme]);

  useEffect(() => {
    const map = mapRef.current;
    if (map === null) return;

    if (aircraft?.latitude == null || aircraft?.longitude == null) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    if (markerRef.current === null) {
      const el = document.createElement('div');
      el.style.width = '16px';
      el.style.height = '16px';
      el.style.borderRadius = '50%';
      el.style.background = MARKER_COLOR[theme];
      el.style.border = '2px solid rgba(255,255,255,0.85)';
      el.style.boxShadow = `0 0 0 4px ${MARKER_COLOR[theme]}33`;
      markerRef.current = new mapboxgl.Marker({ element: el });
    }
    markerRef.current.setLngLat([aircraft.longitude, aircraft.latitude]).addTo(map);
    map.easeTo({ center: [aircraft.longitude, aircraft.latitude], duration: 600 });
  }, [aircraft?.latitude, aircraft?.longitude, theme]);

  return <div ref={containerRef} className="absolute inset-0" />;
}
