import { UNIT_SYSTEMS, type UnitSystem } from './units';

export const REFRESH_OPTIONS = [15, 30, 60, 120, 0] as const;
export type RefreshSeconds = (typeof REFRESH_OPTIONS)[number];

export type ColorMode = 'altitude' | 'uniform';
export type MapProjection = 'globe' | 'mercator';

export interface Preferences {
  units: UnitSystem;
  /** Seconds between traffic updates; 0 means update only on request. */
  refreshSeconds: RefreshSeconds;
  showGroundTraffic: boolean;
  /** Move markers between updates using reported speed and track. */
  smoothMotion: boolean;
  colorMode: ColorMode;
  projection: MapProjection;
  showLabels: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  units: 'aviation',
  refreshSeconds: 30,
  showGroundTraffic: true,
  smoothMotion: true,
  colorMode: 'altitude',
  projection: 'globe',
  showLabels: true,
};

function pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly unknown[]).includes(value) ? (value as T) : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/**
 * Builds valid preferences from untrusted input (localStorage, a database
 * row). Unknown or invalid fields fall back to `base`.
 */
export function sanitizePreferences(input: unknown, base: Preferences = DEFAULT_PREFERENCES): Preferences {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  return {
    units: pick(raw.units, UNIT_SYSTEMS, base.units),
    refreshSeconds: pick(raw.refreshSeconds, REFRESH_OPTIONS, base.refreshSeconds),
    showGroundTraffic: bool(raw.showGroundTraffic, base.showGroundTraffic),
    smoothMotion: bool(raw.smoothMotion, base.smoothMotion),
    colorMode: pick<ColorMode>(raw.colorMode, ['altitude', 'uniform'], base.colorMode),
    projection: pick<MapProjection>(raw.projection, ['globe', 'mercator'], base.projection),
    showLabels: bool(raw.showLabels, base.showLabels),
  };
}

export function preferencesEqual(a: Preferences, b: Preferences): boolean {
  return (
    a.units === b.units &&
    a.refreshSeconds === b.refreshSeconds &&
    a.showGroundTraffic === b.showGroundTraffic &&
    a.smoothMotion === b.smoothMotion &&
    a.colorMode === b.colorMode &&
    a.projection === b.projection &&
    a.showLabels === b.showLabels
  );
}

/** Column mapping for the `user_preferences` table. */
export function preferencesToRow(prefs: Preferences): Record<string, unknown> {
  return {
    units: prefs.units,
    refresh_seconds: prefs.refreshSeconds,
    show_ground_traffic: prefs.showGroundTraffic,
    smooth_motion: prefs.smoothMotion,
    color_mode: prefs.colorMode,
    projection: prefs.projection,
    show_labels: prefs.showLabels,
  };
}

export function preferencesFromRow(row: unknown, base: Preferences = DEFAULT_PREFERENCES): Preferences {
  const raw = (typeof row === 'object' && row !== null ? row : {}) as Record<string, unknown>;
  return sanitizePreferences(
    {
      units: raw.units,
      refreshSeconds: raw.refresh_seconds,
      showGroundTraffic: raw.show_ground_traffic,
      smoothMotion: raw.smooth_motion,
      colorMode: raw.color_mode,
      projection: raw.projection,
      showLabels: raw.show_labels,
    },
    base,
  );
}
