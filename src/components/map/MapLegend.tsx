'use client';

import { useState } from 'react';

import { ALTITUDE_BAND_LIMITS_FT } from '@/lib/aircraft-meta';
import type { Preferences } from '@/lib/preferences';
import { ALTITUDE_RAMP, MARKER_COLORS } from '@/lib/theme';
import { formatInteger, METERS_PER_FOOT } from '@/lib/units';

import { ChevronIcon } from '../ui/icons';

function Swatch({ color }: { color: string }) {
  return <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color }} />;
}

function bandLabels(units: Preferences['units']): string[] {
  const format = (feet: number) =>
    units === 'metric' ? formatInteger(Math.round((feet * METERS_PER_FOOT) / 100) * 100) : formatInteger(feet);
  const limits = ALTITUDE_BAND_LIMITS_FT;
  const labels: string[] = [];
  limits.forEach((limit, index) => {
    const previous = limits[index - 1];
    labels.push(previous === undefined ? `Below ${format(limit)}` : `${format(previous)} to ${format(limit)}`);
  });
  const last = limits[limits.length - 1];
  if (last !== undefined) labels.push(`${format(last)} and above`);
  return labels;
}

interface MapLegendProps {
  preferences: Preferences;
  hasSimulated: boolean;
  hasSelection: boolean;
}

/** Explains marker colours. Collapsible so it stays out of the way on phones. */
export function MapLegend({ preferences, hasSimulated, hasSelection }: MapLegendProps) {
  const [open, setOpen] = useState(false);
  const unit = preferences.units === 'metric' ? 'm' : 'ft';
  const labels = bandLabels(preferences.units);

  return (
    <div className="glass w-fit max-w-[15rem] rounded-lg text-xs">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 w-full items-center gap-2 rounded-lg px-3 font-bold text-ink-2 hover:text-ink"
      >
        <span className="flex items-center gap-0.5" aria-hidden="true">
          {(preferences.colorMode === 'altitude' ? ALTITUDE_RAMP : [MARKER_COLORS.uniform]).map((color) => (
            <span key={color} className="h-2.5 w-2 first:rounded-l-sm last:rounded-r-sm" style={{ background: color }} />
          ))}
        </span>
        Legend
        <ChevronIcon size={14} direction={open ? 'down' : 'up'} className="ml-auto" />
      </button>

      {open ? (
        <div className="border-t border-line px-3 pt-2.5 pb-3">
          {preferences.colorMode === 'altitude' ? (
            <>
              <p className="mb-1.5 text-ink-3">Barometric altitude ({unit})</p>
              <ul className="space-y-1">
                {labels.map((label, index) => (
                  <li key={label} className="flex items-center gap-2 text-ink-2">
                    <Swatch color={ALTITUDE_RAMP[index] ?? MARKER_COLORS.uniform} />
                    <span className="tabular">{label}</span>
                  </li>
                ))}
                <li className="flex items-center gap-2 text-ink-2">
                  <Swatch color={MARKER_COLORS.unknown} />
                  Altitude not reported
                </li>
              </ul>
            </>
          ) : (
            <p className="flex items-center gap-2 text-ink-2">
              <Swatch color={MARKER_COLORS.uniform} />
              Airborne
            </p>
          )}
          <ul className="mt-2 space-y-1 border-t border-line pt-2">
            <li className="flex items-center gap-2 text-ink-2">
              <Swatch color={MARKER_COLORS.ground} />
              On the ground
            </li>
            {hasSelection ? (
              <li className="flex items-center gap-2 text-ink-2">
                <Swatch color={MARKER_COLORS.selected} />
                Selected aircraft and its track
              </li>
            ) : null}
            {hasSimulated ? (
              <li className="flex items-center gap-2 text-ink-2">
                <Swatch color={MARKER_COLORS.simulated} />
                Simulated (not real)
              </li>
            ) : null}
          </ul>
          <p className="mt-2 border-t border-line pt-2 text-ink-3">
            A diamond marks an aircraft that reports no track.
            {preferences.smoothMotion
              ? ' Between updates, markers move on an estimate from the last reported speed and track.'
              : ''}
          </p>
        </div>
      ) : null}
    </div>
  );
}
