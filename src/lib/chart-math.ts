/** Small numeric helpers for the SVG charts. Pure functions. */

export interface AxisScale {
  /** Upper bound of the axis (>= the data maximum, a round number). */
  max: number;
  ticks: number[];
}

/**
 * Picks a round upper bound and evenly spaced ticks for an axis that
 * starts at zero. Tick steps are 1, 2, 2.5 or 5 times a power of ten.
 */
export function niceScale(dataMax: number, targetTicks = 4): AxisScale {
  if (!Number.isFinite(dataMax) || dataMax <= 0) return { max: 1, ticks: [0, 1] };
  const rawStep = dataMax / Math.max(1, targetTicks);
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;
  const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  // Whole-number data (counts) never gets fractional ticks.
  const rawNiceStep = factor * magnitude;
  const step = Number.isInteger(dataMax) ? Math.max(1, Math.ceil(rawNiceStep)) : rawNiceStep;
  const max = Math.ceil(dataMax / step) * step;
  const ticks: number[] = [];
  for (let value = 0; value <= max + step / 1000; value += step) {
    ticks.push(Math.round(value * 1e6) / 1e6);
  }
  return { max, ticks };
}

/** Like niceScale, but for a range that does not have to start at zero. */
export function niceRange(dataMin: number, dataMax: number, targetTicks = 4): { min: number; max: number; ticks: number[] } {
  if (!Number.isFinite(dataMin) || !Number.isFinite(dataMax)) return { min: 0, max: 1, ticks: [0, 1] };
  if (dataMin === dataMax) {
    const pad = Math.max(1, Math.abs(dataMin) * 0.1);
    return niceRange(dataMin - pad, dataMax + pad, targetTicks);
  }
  const { ticks: zeroTicks } = niceScale(dataMax - dataMin, targetTicks);
  const step = (zeroTicks[1] ?? 1) - (zeroTicks[0] ?? 0);
  const min = Math.floor(dataMin / step) * step;
  const max = Math.ceil(dataMax / step) * step;
  const ticks: number[] = [];
  for (let value = min; value <= max + step / 1000; value += step) {
    ticks.push(Math.round(value * 1e6) / 1e6);
  }
  return { min, max, ticks };
}

/** Index of the point whose x is closest to `x`. Points must be sorted by x. */
export function nearestIndex(xs: readonly number[], x: number): number {
  if (xs.length === 0) return -1;
  let low = 0;
  let high = xs.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if ((xs[mid] ?? 0) <= x) low = mid;
    else high = mid;
  }
  return Math.abs((xs[low] ?? 0) - x) <= Math.abs((xs[high] ?? 0) - x) ? low : high;
}

/** Share of a total as a whole-number percentage string, e.g. "46%". */
export function formatShare(value: number, total: number): string {
  if (total <= 0) return '0%';
  const share = (value / total) * 100;
  if (share > 0 && share < 1) return '<1%';
  return `${Math.round(share)}%`;
}
