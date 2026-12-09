/**
 * Colours that have to exist as plain values in JavaScript (map layers and
 * canvas-drawn icons cannot read CSS variables). Keep in sync with the
 * @theme block in app/globals.css.
 *
 * ARCTIC GLASS: a light, airy palette over soft ice-blue and white. The
 * altitude ramp stays one hue (blue) with monotone lightness, but values are
 * chosen so every step still reads clearly against a pale basemap — unlike a
 * dark theme, washing out toward white is not an option here.
 */

export const COLORS = {
  night950: '#10243d',
  night900: '#f2f7fc',
  night800: '#ffffff',
  night700: '#eaf2fc',
  line: '#e3e9f3',
  ink: '#10243d',
  ink2: '#71839b',
  ink3: '#9aa9bd',
  /** Primary blue: things you can select. */
  accent: '#1769ff',
  /** Dark navy: the selected aircraft and its track. */
  active: '#10243d',
  live: '#12b886',
  caution: '#f59e0b',
  alert: '#e5484d',
} as const;

/** Map basemap tint applied on top of the Mapbox light style. */
export const MAP_COLORS = {
  land: '#eef4fb',
  water: '#bcebff',
  space: '#f7fbff',
  horizon: '#cfe8ff',
  /** Halo behind map labels and airport dots, so dark text/strokes read on any tile colour. */
  halo: '#ffffff',
} as const;

/**
 * Marker colour by altitude band, low to high: one blue hue getting
 * lighter with height, but never pale enough to wash out against the ice
 * basemap. Index matches `markerBand()`.
 */
export const ALTITUDE_RAMP = ['#0b3fae', '#1757d1', '#1769ff', '#3b8cff', '#6fb2ff'] as const;

export const MARKER_COLORS = {
  ground: '#5b6b82',
  unknown: '#6b7a91',
  uniform: '#1769ff',
  simulated: COLORS.caution,
  selected: COLORS.active,
} as const;

/** Chart series colours, in fixed order. Never cycle past the end. */
export const SERIES_COLORS = ['#1769ff', '#12b886', '#f59e0b', '#71839b'] as const;
