'use client';

import mapboxgl, { type GeoJSONSource, type Map as MapboxMap } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useEffect, useRef, useState } from 'react';

import { DESKTOP_QUERY, REDUCED_MOTION_QUERY, useMediaQuery } from '@/hooks/useMediaQuery';
import { displayCallsign } from '@/lib/aircraft-meta';
import {
  buildAircraftFeatures,
  buildAirportFeatures,
  buildTrackFeature,
  displayPosition,
  ICONS,
  type SnapshotTiming,
} from '@/lib/map-features';
import type { Preferences } from '@/lib/preferences';
import type { Aircraft, Airport, BBox, FlightTrack } from '@/lib/types';
import { altitude, speed, withUnit } from '@/lib/units';

import {
  addDataLayers,
  applyAtmosphere,
  applyIceTint,
  LAYERS,
  MAP_STYLE_URL,
  registerMarkerImages,
  setLayerVisible,
  SOURCES,
} from './map-style';

export interface FlightMapProps {
  /** Mapbox public access token (pk.*). */
  token: string;
  /** False while the map is hidden behind the list view. */
  active: boolean;
  aircraft: readonly Aircraft[];
  byId: ReadonlyMap<string, Aircraft>;
  timing: SnapshotTiming | null;
  selectedId: string | null;
  /** The selected aircraft, which may be outside the loaded area. */
  selectedAircraft: Aircraft | null;
  track: FlightTrack | null;
  airports: readonly Airport[];
  showAirports: boolean;
  /** An airport to fly the view to (from an "open on map" link). */
  focusAirport: Airport | null;
  preferences: Preferences;
  onSelect: (icao24: string) => void;
  /** Reports the area in view; null when the whole world is visible. */
  onViewportChange: (bbox: BBox | null) => void;
}

/** Below this zoom the view is treated as "the whole world". */
const GLOBAL_ZOOM = 3.2;
const VIEWPORT_PADDING = 0.15;
/**
 * How often markers are advanced between data updates. Phones re-tick the
 * full aircraft feature collection less often than desktop (same data, just
 * less CPU spent redrawing it) since this runs continuously in the
 * background for as long as the map is open.
 */
const MOTION_INTERVAL_MS = 1000;
const MOTION_INTERVAL_MOBILE_MS = 2500;
const SELECT_ZOOM = 6.5;
const AIRPORT_ZOOM = 8.5;

/**
 * A gentle cinematic tilt while the globe is zoomed all the way out, easing
 * flat to a top-down view by the time the camera reaches a selected
 * aircraft's zoom level (where accurate, undistorted reading matters more
 * than the 3D look). Only applies in globe projection: a tilted flat
 * (mercator) map would just look skewed, not three-dimensional.
 */
const GLOBE_MAX_PITCH = 28;

function pitchForZoom(zoom: number): number {
  if (zoom <= GLOBAL_ZOOM) return GLOBE_MAX_PITCH;
  if (zoom >= SELECT_ZOOM) return 0;
  const t = (zoom - GLOBAL_ZOOM) / (SELECT_ZOOM - GLOBAL_ZOOM);
  return GLOBE_MAX_PITCH * (1 - t);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function viewportOf(map: MapboxMap): BBox | null {
  const bounds = map.getBounds();
  if (!bounds || map.getZoom() < GLOBAL_ZOOM) return null;
  const west = bounds.getWest();
  const east = bounds.getEast();
  const south = bounds.getSouth();
  const north = bounds.getNorth();
  // Views that wrap the antimeridian are served by a global query.
  if (west < -180 || east > 180 || east - west >= 360) return null;
  const padLat = (north - south) * VIEWPORT_PADDING;
  const padLon = (east - west) * VIEWPORT_PADDING;
  return {
    lamin: clamp(south - padLat, -90, 90),
    lamax: clamp(north + padLat, -90, 90),
    lomin: clamp(west - padLon, -180, 180),
    lomax: clamp(east + padLon, -180, 180),
  };
}

function setSourceData(map: MapboxMap, sourceId: string, data: unknown): void {
  const source = map.getSource(sourceId) as GeoJSONSource | undefined;
  source?.setData(data as Parameters<GeoJSONSource['setData']>[0]);
}

export default function FlightMap(props: FlightMapProps) {
  const {
    token,
    active,
    aircraft,
    timing,
    selectedId,
    selectedAircraft,
    track,
    airports,
    showAirports,
    focusAirport,
    preferences,
  } = props;

  const containerRef = useRef<HTMLDivElement>(null);
  const [readyMap, setReadyMap] = useState<MapboxMap | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);

  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const smoothMotion = preferences.smoothMotion && !reducedMotion;

  // Latest props for map event handlers and timers, which outlive renders.
  const latest = useRef({ ...props, isDesktop, reducedMotion, smoothMotion });
  useEffect(() => {
    latest.current = { ...props, isDesktop, reducedMotion, smoothMotion };
  });

  /** Selection that the view has already moved to. */
  const focusedSelection = useRef<string | null>(null);
  /** Aircraft picked by clicking the map: the view should not jump for it. */
  const clickedSelection = useRef<string | null>(null);
  const focusedAirport = useRef<string | null>(null);

  // --- Create the map once ---------------------------------------------------
  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return;

    let map: MapboxMap;
    try {
      mapboxgl.accessToken = token;
      map = new mapboxgl.Map({
        container,
        style: MAP_STYLE_URL,
        center: [18, 28],
        zoom: 1.7,
        pitch: latest.current.preferences.projection === 'globe' ? GLOBE_MAX_PITCH : 0,
        minZoom: 1,
        maxZoom: 14,
        projection: latest.current.preferences.projection,
        attributionControl: false,
        // North stays up so marker headings read directly as compass tracks.
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
      });
    } catch {
      window.setTimeout(
        () => setMapError('The map could not start. This browser may not support WebGL. The list view still works.'),
        0,
      );
      return;
    }

    map.touchZoomRotate.disableRotation();
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right');
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'bottom-right');

    const popup = new mapboxgl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 16,
      className: 'aerotrack-popup',
    });

    const reportViewport = () => {
      // A hidden map has no meaningful viewport: leave the loaded area alone.
      if (latest.current.active) latest.current.onViewportChange(viewportOf(map));
    };

    const idOf = (event: { features?: Array<{ properties?: Record<string, unknown> | null }> }): string | null => {
      const id = event.features?.[0]?.properties?.id;
      return typeof id === 'string' ? id : null;
    };

    const onAircraftClick = (event: { features?: Array<{ properties?: Record<string, unknown> | null }> }) => {
      const id = idOf(event);
      if (id === null) return;
      clickedSelection.current = id;
      latest.current.onSelect(id);
    };

    const showPopup = (event: {
      features?: Array<{ properties?: Record<string, unknown> | null; geometry?: unknown }>;
    }) => {
      const id = idOf(event);
      const hovered = id !== null ? latest.current.byId.get(id) : undefined;
      const geometry = event.features?.[0]?.geometry as { coordinates?: [number, number] } | undefined;
      if (hovered === undefined || !geometry?.coordinates) return;
      map.getCanvas().style.cursor = 'pointer';

      const units = latest.current.preferences.units;
      const content = document.createElement('div');
      const title = document.createElement('p');
      title.className = 'text-sm font-bold';
      // Callsigns come from the network: always insert them as text.
      title.textContent = displayCallsign(hovered);
      const detail = document.createElement('p');
      detail.className = 'tabular mt-0.5 text-xs text-ink-2';
      detail.textContent = hovered.onGround
        ? 'On ground'
        : `${withUnit(altitude(hovered.baroAltitude ?? hovered.geoAltitude, units))}, ${withUnit(speed(hovered.velocity, units))}`;
      content.append(title, detail);
      if (hovered.simulated) {
        const sim = document.createElement('p');
        sim.className = 'mt-0.5 text-xs font-bold text-caution';
        sim.textContent = 'Simulated';
        content.append(sim);
      }
      popup.setLngLat(geometry.coordinates).setDOMContent(content).addTo(map);
    };

    const hidePopup = () => {
      map.getCanvas().style.cursor = '';
      popup.remove();
    };

    map.on('load', () => {
      applyIceTint(map);
      applyAtmosphere(map);
      registerMarkerImages(map);
      addDataLayers(map);
      setReadyMap(map);
      reportViewport();
    });

    map.on('error', (event) => {
      const status = (event.error as { status?: number } | undefined)?.status;
      if (status === 401 || status === 403) {
        setMapError(
          'Mapbox did not accept the access token. Check NEXT_PUBLIC_MAPBOX_TOKEN and the URL restrictions on the token.',
        );
      }
    });

    // Keep the canvas in step with its container (for example when the map
    // comes back from being hidden behind the list view).
    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(container);

    map.on('moveend', reportViewport);
    map.on('click', LAYERS.aircraft, onAircraftClick);
    map.on('click', LAYERS.selected, onAircraftClick);
    map.on('mousemove', LAYERS.aircraft, showPopup);
    map.on('mouseleave', LAYERS.aircraft, hidePopup);

    return () => {
      resizeObserver.disconnect();
      popup.remove();
      map.remove();
      setReadyMap(null);
    };
  }, [token]);

  // --- Idle globe rotation ----------------------------------------------------
  // A slow drift in longitude only, while zoomed out and untouched for a few
  // seconds. Bearing is never touched: markers must stay north-up to read as
  // compass headings (see the comment on dragRotate above).
  useEffect(() => {
    const map = readyMap;
    if (map === null) return;
    const IDLE_MS = 3000;
    const DEG_PER_SECOND = 1.6;
    let lastInteraction = Date.now();
    let lastFrameTime: number | null = null;
    let frame: number;

    const markInteraction = () => {
      lastInteraction = Date.now();
    };

    const tick = (time: number) => {
      const dt = lastFrameTime === null ? 0 : (time - lastFrameTime) / 1000;
      lastFrameTime = time;
      const idle = Date.now() - lastInteraction > IDLE_MS;
      if (idle && !latest.current.reducedMotion && !map.isMoving() && map.getZoom() < GLOBAL_ZOOM) {
        const center = map.getCenter();
        map.setCenter([center.lng + DEG_PER_SECOND * dt, center.lat]);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    map.on('dragstart', markInteraction);
    map.on('zoomstart', markInteraction);
    map.on('wheel', markInteraction);
    const canvas = map.getCanvas();
    canvas.addEventListener('pointerdown', markInteraction);

    return () => {
      cancelAnimationFrame(frame);
      map.off('dragstart', markInteraction);
      map.off('zoomstart', markInteraction);
      map.off('wheel', markInteraction);
      canvas.removeEventListener('pointerdown', markInteraction);
    };
  }, [readyMap]);

  // --- Aircraft, selection and track ---------------------------------------
  useEffect(() => {
    const map = readyMap;
    if (map === null) return;

    const render = () => {
      const current = latest.current;
      const now = Date.now();

      setSourceData(
        map,
        SOURCES.aircraft,
        buildAircraftFeatures(
          current.aircraft,
          {
            colorMode: current.preferences.colorMode,
            showGroundTraffic: current.preferences.showGroundTraffic,
            smoothMotion: current.smoothMotion,
          },
          current.timing,
          now,
        ),
      );

      const selected = current.selectedAircraft;
      const position =
        selected !== null ? displayPosition(selected, current.timing, now, current.smoothMotion) : null;

      setSourceData(map, SOURCES.selected, {
        type: 'FeatureCollection',
        features:
          selected !== null && position !== null
            ? [
                {
                  type: 'Feature',
                  geometry: { type: 'Point', coordinates: position },
                  properties: {
                    id: selected.icao24,
                    label: displayCallsign(selected),
                    heading: selected.trueTrack ?? 0,
                    icon: ICONS.selected,
                  },
                },
              ]
            : [],
      });

      const ownTrack = selected !== null && current.track?.icao24 === selected.icao24 ? current.track : null;
      setSourceData(map, SOURCES.track, buildTrackFeature(ownTrack, position));
    };

    render();
    if (!smoothMotion) return;
    const interval = window.setInterval(render, isDesktop ? MOTION_INTERVAL_MS : MOTION_INTERVAL_MOBILE_MS);
    return () => window.clearInterval(interval);
  }, [
    readyMap,
    aircraft,
    timing,
    isDesktop,
    selectedAircraft,
    track,
    smoothMotion,
    preferences.colorMode,
    preferences.showGroundTraffic,
  ]);

  // --- Animated flight path ("marching ants" along the flown track) --------
  useEffect(() => {
    const map = readyMap;
    if (map === null || latest.current.reducedMotion) return;
    const DASH_SEQUENCE: Array<[number, number, number]> = [
      [0, 4, 3],
      [1, 4, 3],
      [2, 4, 3],
      [3, 4, 3],
    ];
    let step = 0;
    const interval = window.setInterval(() => {
      if (!map.getLayer(LAYERS.track)) return;
      step = (step + 1) % DASH_SEQUENCE.length;
      map.setPaintProperty(LAYERS.track, 'line-dasharray', DASH_SEQUENCE[step]);
    }, 120);
    return () => window.clearInterval(interval);
  }, [readyMap, reducedMotion]);

  // --- Airports -------------------------------------------------------------
  useEffect(() => {
    if (readyMap === null) return;
    setSourceData(readyMap, SOURCES.airports, buildAirportFeatures(airports));
  }, [readyMap, airports]);

  // --- Layer visibility and projection ---------------------------------------
  useEffect(() => {
    if (readyMap === null) return;
    setLayerVisible(readyMap, LAYERS.aircraftLabels, preferences.showLabels);
    setLayerVisible(readyMap, LAYERS.airportDots, showAirports);
    setLayerVisible(readyMap, LAYERS.airportLabels, showAirports);
  }, [readyMap, preferences.showLabels, showAirports]);

  useEffect(() => {
    if (readyMap === null) return;
    readyMap.setProjection(preferences.projection);
    applyAtmosphere(readyMap);
  }, [readyMap, preferences.projection]);

  // --- Cinematic tilt, flattening as the view zooms toward a selection ------
  useEffect(() => {
    const map = readyMap;
    if (map === null) return;
    const isGlobe = () => latest.current.preferences.projection === 'globe';
    const updatePitch = () => map.setPitch(isGlobe() ? pitchForZoom(map.getZoom()) : 0);
    updatePitch();
    map.on('zoom', updatePitch);
    return () => {
      map.off('zoom', updatePitch);
    };
  }, [readyMap, preferences.projection]);

  // --- Move the view to a selection made outside the map ---------------------
  useEffect(() => {
    const map = readyMap;
    if (map === null) return;
    if (selectedId === null) {
      focusedSelection.current = null;
      clickedSelection.current = null;
      return;
    }
    // While the list is showing, wait: the view moves when the map returns.
    if (!active) return;
    if (focusedSelection.current === selectedId) return;
    if (selectedAircraft === null || selectedAircraft.icao24 !== selectedId) return;
    if (selectedAircraft.latitude === null || selectedAircraft.longitude === null) return;

    focusedSelection.current = selectedId;
    if (clickedSelection.current === selectedId) return;

    const current = latest.current;
    const fallback: [number, number] = [selectedAircraft.longitude, selectedAircraft.latitude];
    const center: [number, number] =
      displayPosition(selectedAircraft, current.timing, Date.now(), current.smoothMotion) ?? fallback;
    // Keep the aircraft clear of the flight panel.
    const offset: [number, number] = current.isDesktop ? [-190, 0] : [0, -110];
    const camera = { center, zoom: Math.max(map.getZoom(), SELECT_ZOOM), offset };
    if (current.reducedMotion) map.jumpTo(camera);
    else map.easeTo({ ...camera, duration: 1400 });
  }, [readyMap, active, selectedId, selectedAircraft]);

  // Coming back from the list view: the container was hidden, so re-measure
  // it and report the area that is now on screen.
  useEffect(() => {
    if (readyMap === null || !active) return;
    readyMap.resize();
    latest.current.onViewportChange(viewportOf(readyMap));
  }, [readyMap, active]);

  useEffect(() => {
    const map = readyMap;
    if (map === null || focusAirport === null) return;
    if (focusedAirport.current === focusAirport.icao) return;
    focusedAirport.current = focusAirport.icao;
    const camera = {
      center: [focusAirport.longitude, focusAirport.latitude] as [number, number],
      zoom: AIRPORT_ZOOM,
    };
    if (latest.current.reducedMotion) map.jumpTo(camera);
    else map.easeTo({ ...camera, duration: 1400 });
  }, [readyMap, focusAirport]);

  return (
    <div className="absolute inset-0">
      <div
        ref={containerRef}
        className="absolute inset-0"
        // mapbox-gl.css adds its own `.mapboxgl-map { position: relative }` rule to
        // this element once the map is created, which can win the cascade over the
        // Tailwind classes above depending on stylesheet order and collapse this
        // container (and the canvas inside it) to zero height. An inline style
        // always wins the cascade, so it keeps the container filling its parent.
        style={{ position: 'absolute', inset: 0 }}
        role="application"
        aria-label="Map of live air traffic. Use the list view for a keyboard and screen reader friendly alternative."
      />
      {mapError !== null ? (
        <div className="glass absolute top-16 left-1/2 z-10 w-[min(28rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-lg border-alert/50 px-4 py-3 text-sm text-ink">
          {mapError}
        </div>
      ) : null}
    </div>
  );
}
