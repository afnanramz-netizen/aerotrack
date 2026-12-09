import type { Map as MapboxMap } from 'mapbox-gl';

import { ICONS } from '@/lib/map-features';
import { ALTITUDE_RAMP, COLORS, MAP_COLORS, MARKER_COLORS } from '@/lib/theme';

/**
 * Everything that defines how the map looks: the navy tint over the Mapbox
 * dark style, the canvas-drawn aircraft markers, and the data layers.
 */

export const MAP_STYLE_URL = 'mapbox://styles/mapbox/light-v11';

export const SOURCES = {
  aircraft: 'aerotrack-aircraft',
  selected: 'aerotrack-selected',
  track: 'aerotrack-track',
  airports: 'aerotrack-airports',
} as const;

export const LAYERS = {
  track: 'aerotrack-track-line',
  airportDots: 'aerotrack-airport-dots',
  airportLabels: 'aerotrack-airport-labels',
  aircraft: 'aerotrack-aircraft-symbols',
  aircraftLabels: 'aerotrack-aircraft-labels',
  selectedHalo: 'aerotrack-selected-halo',
  selected: 'aerotrack-selected-symbol',
} as const;

// Layer and source specs are written as plain objects and cast once, so this
// file does not depend on the exact style-spec type names of the installed
// mapbox-gl version.
type LayerSpec = Parameters<MapboxMap['addLayer']>[0];
type SourceSpec = Parameters<MapboxMap['addSource']>[1];

/** A version-tolerant view of the few style setters used here. */
interface StyleSetters {
  setPaintProperty(layerId: string, name: string, value: unknown): unknown;
  setLayoutProperty(layerId: string, name: string, value: unknown): unknown;
  setFog(fog: Record<string, unknown>): unknown;
}

function styleSetters(map: MapboxMap): StyleSetters {
  return map as unknown as StyleSetters;
}

interface StyleLayerSummary {
  id: string;
  type: string;
  'source-layer'?: string;
}

const EMPTY_COLLECTION = { type: 'FeatureCollection', features: [] } as const;

const LABEL_FONT = ['DIN Pro Medium', 'Arial Unicode MS Regular'];

const ICON_SIZE_PX = 48;
/** Icons are drawn at 2x so they stay sharp on high-density screens. */
const ICON_PIXEL_RATIO = 2;

function createCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const canvas = document.createElement('canvas');
  canvas.width = ICON_SIZE_PX;
  canvas.height = ICON_SIZE_PX;
  const ctx = canvas.getContext('2d');
  return ctx === null ? null : { canvas, ctx };
}

/** Top-view aircraft silhouette, nose pointing up (north). */
function drawAircraft(color: string): ImageData | null {
  const surface = createCanvas();
  if (surface === null) return null;
  const { ctx } = surface;
  ctx.translate(ICON_SIZE_PX / 2, ICON_SIZE_PX / 2);

  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.quadraticCurveTo(2.8, -19, 2.8, -13);
  ctx.lineTo(2.8, -5);
  ctx.lineTo(20, 6.5);
  ctx.lineTo(20, 10);
  ctx.lineTo(2.8, 5);
  ctx.lineTo(2.4, 13.5);
  ctx.lineTo(8.5, 18.5);
  ctx.lineTo(8.5, 21);
  ctx.lineTo(0, 18.6);
  ctx.lineTo(-8.5, 21);
  ctx.lineTo(-8.5, 18.5);
  ctx.lineTo(-2.4, 13.5);
  ctx.lineTo(-2.8, 5);
  ctx.lineTo(-20, 10);
  ctx.lineTo(-20, 6.5);
  ctx.lineTo(-2.8, -5);
  ctx.lineTo(-2.8, -13);
  ctx.quadraticCurveTo(-2.8, -19, 0, -21);
  ctx.closePath();

  // A dark outline keeps overlapping markers apart without adding colour.
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = 'rgba(5, 11, 22, 0.92)';
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();

  return ctx.getImageData(0, 0, ICON_SIZE_PX, ICON_SIZE_PX);
}

/** A diamond, for aircraft that report a position but no track. */
function drawDiamond(color: string): ImageData | null {
  const surface = createCanvas();
  if (surface === null) return null;
  const { ctx } = surface;
  ctx.translate(ICON_SIZE_PX / 2, ICON_SIZE_PX / 2);
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(11, 0);
  ctx.lineTo(0, 11);
  ctx.lineTo(-11, 0);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = 'rgba(5, 11, 22, 0.92)';
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  return ctx.getImageData(0, 0, ICON_SIZE_PX, ICON_SIZE_PX);
}

export function registerMarkerImages(map: MapboxMap): void {
  const images: Array<[string, ImageData | null]> = [
    [ICONS.ground, drawAircraft(MARKER_COLORS.ground)],
    [ICONS.unknown, drawAircraft(MARKER_COLORS.unknown)],
    [ICONS.uniform, drawAircraft(MARKER_COLORS.uniform)],
    [ICONS.simulated, drawAircraft(MARKER_COLORS.simulated)],
    [ICONS.selected, drawAircraft(MARKER_COLORS.selected)],
    [ICONS.noHeading, drawDiamond(MARKER_COLORS.unknown)],
    ...ALTITUDE_RAMP.map((color, index): [string, ImageData | null] => [ICONS.band(index), drawAircraft(color)]),
  ];
  for (const [name, image] of images) {
    if (image === null || map.hasImage(name)) continue;
    map.addImage(name, image, { pixelRatio: ICON_PIXEL_RATIO });
  }
}

/** Recolours the stock light style into ARCTIC GLASS's ice blue and white. */
export function applyIceTint(map: MapboxMap): void {
  const layers = (map.getStyle()?.layers ?? []) as unknown as readonly StyleLayerSummary[];
  const setters = styleSetters(map);
  for (const layer of layers) {
    try {
      if (layer.type === 'background') {
        setters.setPaintProperty(layer.id, 'background-color', MAP_COLORS.land);
      } else if (layer.type === 'fill' && layer['source-layer'] === 'water') {
        setters.setPaintProperty(layer.id, 'fill-color', MAP_COLORS.water);
      }
    } catch {
      // A style revision may rename layers; the tint is cosmetic, so skip.
    }
  }
}

export function applyAtmosphere(map: MapboxMap): void {
  try {
    styleSetters(map).setFog({
      color: MAP_COLORS.space,
      'high-color': MAP_COLORS.horizon,
      // A wide blend gives the globe a visible atmospheric glow at its rim,
      // the main thing that reads as "a lit sphere" rather than a flat disc.
      'horizon-blend': 0.32,
      'space-color': '#0b1420',
      'star-intensity': 0.1,
    });
  } catch {
    // Fog is decorative.
  }
}

/** Adds ARCTIC GLASS's sources and layers. Safe to call once per style load. */
export function addDataLayers(map: MapboxMap): void {
  const geojson = (extra: Record<string, unknown> = {}): SourceSpec =>
    ({ type: 'geojson', data: EMPTY_COLLECTION, ...extra }) as unknown as SourceSpec;

  if (!map.getSource(SOURCES.airports)) map.addSource(SOURCES.airports, geojson());
  if (!map.getSource(SOURCES.track)) map.addSource(SOURCES.track, geojson());
  if (!map.getSource(SOURCES.aircraft)) map.addSource(SOURCES.aircraft, geojson());
  if (!map.getSource(SOURCES.selected)) map.addSource(SOURCES.selected, geojson());

  const iconSize = ['interpolate', ['linear'], ['zoom'], 1, 0.42, 4, 0.58, 7, 0.82, 10, 1.05];

  const layers: Array<Record<string, unknown>> = [
    {
      id: LAYERS.airportDots,
      type: 'circle',
      source: SOURCES.airports,
      minzoom: 3.5,
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 3.5, 1.5, 8, 4],
        'circle-color': COLORS.night950,
        'circle-stroke-color': MAP_COLORS.halo,
        'circle-stroke-width': 1.2,
      },
    },
    {
      id: LAYERS.airportLabels,
      type: 'symbol',
      source: SOURCES.airports,
      minzoom: 5,
      layout: {
        'text-field': ['get', 'label'],
        'text-font': LABEL_FONT,
        'text-size': 10.5,
        'text-offset': [0, 0.9],
        'text-anchor': 'top',
        'text-letter-spacing': 0.06,
      },
      paint: {
        'text-color': COLORS.ink3,
        'text-halo-color': MAP_COLORS.halo,
        'text-halo-width': 1.2,
      },
    },
    {
      id: LAYERS.track,
      type: 'line',
      source: SOURCES.track,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      // The dasharray is animated (see FlightMap's "marching ants" effect) to
      // read as a flowing route rather than a static line.
      paint: {
        'line-color': COLORS.accent,
        'line-width': 2.5,
        'line-opacity': 0.9,
        'line-dasharray': [0, 4, 3],
      },
    },
    {
      id: LAYERS.aircraft,
      type: 'symbol',
      source: SOURCES.aircraft,
      layout: {
        'icon-image': ['get', 'icon'],
        'icon-size': iconSize,
        'icon-rotate': ['get', 'heading'],
        'icon-rotation-alignment': 'map',
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'symbol-sort-key': ['get', 'sort'],
      },
    },
    {
      id: LAYERS.aircraftLabels,
      type: 'symbol',
      source: SOURCES.aircraft,
      minzoom: 7,
      layout: {
        'text-field': ['get', 'label'],
        'text-font': LABEL_FONT,
        'text-size': 11,
        'text-offset': [0, 1.25],
        'text-anchor': 'top',
        'text-optional': true,
      },
      paint: {
        'text-color': COLORS.ink2,
        'text-halo-color': MAP_COLORS.halo,
        'text-halo-width': 1.4,
      },
    },
    {
      id: LAYERS.selectedHalo,
      type: 'circle',
      source: SOURCES.selected,
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 11, 7, 17, 10, 21],
        'circle-color': COLORS.active,
        'circle-opacity': 0.14,
        'circle-stroke-color': COLORS.active,
        'circle-stroke-width': 1.5,
        'circle-stroke-opacity': 0.9,
      },
    },
    {
      id: LAYERS.selected,
      type: 'symbol',
      source: SOURCES.selected,
      layout: {
        'icon-image': ['get', 'icon'],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 1, 0.6, 4, 0.75, 7, 1, 10, 1.2],
        'icon-rotate': ['get', 'heading'],
        'icon-rotation-alignment': 'map',
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'text-field': ['get', 'label'],
        'text-font': LABEL_FONT,
        'text-size': 12,
        'text-offset': [0, 1.5],
        'text-anchor': 'top',
        'text-allow-overlap': true,
        'text-ignore-placement': true,
      },
      paint: {
        'text-color': COLORS.ink,
        'text-halo-color': MAP_COLORS.halo,
        'text-halo-width': 1.6,
      },
    },
  ];

  for (const layer of layers) {
    if (!map.getLayer(layer.id as string)) map.addLayer(layer as unknown as LayerSpec);
  }
}

export function setLayerVisible(map: MapboxMap, layerId: string, visible: boolean): void {
  if (!map.getLayer(layerId)) return;
  styleSetters(map).setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none');
}
