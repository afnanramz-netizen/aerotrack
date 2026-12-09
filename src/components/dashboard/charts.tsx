'use client';

import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

import { useElementWidth } from '@/hooks/useElementWidth';
import { formatShare, nearestIndex, niceRange, niceScale } from '@/lib/chart-math';
import { cn } from '@/lib/cn';
import { formatCompact, formatInteger } from '@/lib/units';

import { TableIcon } from '../ui/icons';
import { AnimatedNumber, TiltCard } from '../ui/motion';

/**
 * Chart primitives for ARCTIC GLASS. Conventions:
 * - one hue for a single series; categorical colours only for identity;
 * - thin marks, solid hairline grid, values on direct labels or the axis;
 * - every chart has hover and keyboard focus details and a table view;
 * - text always uses the ink colours, never the series colour.
 */

const SURFACE = 'var(--color-night-800)';
const GRID = 'var(--color-line)';
const BASELINE = 'var(--color-line-strong)';
const AXIS_TEXT = 'var(--color-ink-3)';
const SERIES = 'var(--color-series-1)';

// ---------------------------------------------------------------------------
// Card with a chart / table switch
// ---------------------------------------------------------------------------

export interface ChartTable {
  columns: string[];
  rows: string[][];
}

interface ChartCardProps {
  title: string;
  description?: string;
  /** The same data as a table, for people who prefer or need one. */
  table?: ChartTable;
  children: ReactNode;
  className?: string;
}

export function ChartCard({ title, description, table, children, className }: ChartCardProps) {
  const [showTable, setShowTable] = useState(false);
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={cn('card tilt-hover tilt-hover-active p-4', className)}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={headingId} className="text-sm font-bold text-ink">
            {title}
          </h3>
          {description ? <p className="mt-0.5 text-xs text-ink-3">{description}</p> : null}
        </div>
        {table ? (
          <button
            type="button"
            aria-pressed={showTable}
            onClick={() => setShowTable((value) => !value)}
            className={cn(
              'flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 text-2xs font-bold transition-colors',
              showTable ? 'border-accent/50 text-accent' : 'border-line text-ink-3 hover:text-ink',
            )}
          >
            <TableIcon size={14} />
            Table
          </button>
        ) : null}
      </div>
      {table && showTable ? <DataTable table={table} /> : children}
    </section>
  );
}

function DataTable({ table }: { table: ChartTable }) {
  return (
    <div className="max-h-72 overflow-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="text-left text-ink-3">
            {table.columns.map((column, index) => (
              <th key={column} scope="col" className={cn('pb-1.5 font-normal', index > 0 && 'text-right')}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-t border-line/60">
              {row.map((cell, index) =>
                index === 0 ? (
                  <th key={index} scope="row" className="py-1.5 pr-3 text-left font-normal text-ink-2">
                    {cell}
                  </th>
                ) : (
                  <td key={index} className="tabular py-1.5 text-right text-ink">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stat tile
// ---------------------------------------------------------------------------

interface StatTileProps {
  label: string;
  value: string;
  /** When set, the tile counts up to this number instead of showing `value` as static text. */
  animateValue?: number;
  detail?: string;
  /** The one number the page leads with. Use once per view. */
  hero?: boolean;
  className?: string;
}

export function StatTile({ label, value, animateValue, detail, hero = false, className }: StatTileProps) {
  const sizeClass = hero ? 'text-5xl leading-none' : 'text-2xl leading-tight';
  return (
    <TiltCard className={cn('p-4', className)} maxTilt={4}>
      <p className="text-xs text-ink-2">{label}</p>
      <p className={cn('font-display mt-1 font-bold text-ink', sizeClass)}>
        {animateValue !== undefined ? <AnimatedNumber value={animateValue} format={formatInteger} /> : value}
      </p>
      {detail ? <p className="mt-1.5 text-xs text-ink-3">{detail}</p> : null}
    </TiltCard>
  );
}

// ---------------------------------------------------------------------------
// Ranked horizontal bars
// ---------------------------------------------------------------------------

interface RankedBarsProps {
  items: ReadonlyArray<{ label: string; value: number }>;
  /** What the numbers count, for assistive text ("aircraft"). */
  unit: string;
  emptyMessage?: string;
}

/** Parts compared on one baseline, largest first, one hue. */
export function RankedBars({ items, unit, emptyMessage = 'Nothing to show yet.' }: RankedBarsProps) {
  const max = items.reduce((m, item) => Math.max(m, item.value), 0);
  if (items.length === 0 || max === 0) return <p className="py-4 text-sm text-ink-3">{emptyMessage}</p>;

  return (
    <ul className="space-y-1.5">
      {items.map((item) => (
        <li
          key={item.label}
          className="group grid grid-cols-[minmax(5.5rem,34%)_1fr_auto] items-center gap-3 rounded px-1 py-0.5 hover:bg-night-700/60"
        >
          <span className="truncate text-xs text-ink-2" title={item.label}>
            {item.label}
          </span>
          <span className="h-2.5" aria-hidden="true">
            <span
              className="block h-full rounded-r-[4px] group-hover:brightness-125"
              style={{ width: `${Math.max(1, (item.value / max) * 100)}%`, background: SERIES }}
            />
          </span>
          <span className="tabular min-w-[2.75rem] text-right text-xs text-ink">
            {formatInteger(item.value)}
            <span className="sr-only"> {unit}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Histogram (columns over ordered bins)
// ---------------------------------------------------------------------------

export interface HistogramDatum {
  /** Axis label, e.g. "30". */
  tick: string;
  /** Full description for the tooltip and assistive text. */
  label: string;
  count: number;
}

interface HistogramProps {
  data: readonly HistogramDatum[];
  /** Caption under the x axis, e.g. "Altitude (thousand ft)". */
  xCaption: string;
  unit: string;
  height?: number;
}

export function Histogram({ data, xCaption, unit, height = 208 }: HistogramProps) {
  const [containerRef, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const margin = { top: 10, right: 6, bottom: 40, left: 40 };
  const plotW = Math.max(0, width - margin.left - margin.right);
  const plotH = height - margin.top - margin.bottom;
  const max = data.reduce((m, d) => Math.max(m, d.count), 0);
  const scale = niceScale(max, 4);
  const band = data.length > 0 ? plotW / data.length : 0;
  const columnW = Math.max(2, Math.min(24, band - 2));
  const labelEvery = band > 0 ? Math.max(1, Math.ceil(30 / band)) : 1;
  const y = (count: number) => margin.top + plotH - (count / scale.max) * plotH;
  const activeDatum = active !== null ? data[active] : undefined;

  return (
    <div ref={containerRef} className="relative" style={{ height }}>
      {width > 0 ? (
        <svg width={width} height={height} role="group" aria-label={`${xCaption}: column chart`}>
          {scale.ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={margin.left}
                x2={width - margin.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke={tick === 0 ? BASELINE : GRID}
                strokeWidth={1}
              />
              <text
                x={margin.left - 8}
                y={y(tick)}
                textAnchor="end"
                dominantBaseline="central"
                fontSize={10}
                fill={AXIS_TEXT}
                className="tabular"
              >
                {formatCompact(tick)}
              </text>
            </g>
          ))}

          {data.map((datum, index) => {
            const x = margin.left + index * band + (band - columnW) / 2;
            const top = y(datum.count);
            const barH = margin.top + plotH - top;
            const radius = Math.min(4, columnW / 2, barH);
            return (
              <g key={datum.label}>
                {barH > 0 ? (
                  <path
                    d={`M${x} ${top + barH} V${top + radius} Q${x} ${top} ${x + radius} ${top} H${x + columnW - radius} Q${x + columnW} ${top} ${x + columnW} ${top + radius} V${top + barH} Z`}
                    fill={SERIES}
                    opacity={active === null || active === index ? 1 : 0.55}
                  />
                ) : null}
                {index % labelEvery === 0 ? (
                  <text
                    x={margin.left + index * band + band / 2}
                    y={margin.top + plotH + 13}
                    textAnchor="middle"
                    fontSize={10}
                    fill={AXIS_TEXT}
                    className="tabular"
                  >
                    {datum.tick}
                  </text>
                ) : null}
                {/* Hit target: the whole band, larger than the column. */}
                <rect
                  x={margin.left + index * band}
                  y={margin.top}
                  width={band}
                  height={plotH}
                  fill="transparent"
                  tabIndex={0}
                  role="img"
                  aria-label={`${datum.label}: ${formatInteger(datum.count)} ${unit}`}
                  onPointerEnter={() => setActive(index)}
                  onPointerLeave={() => setActive((current) => (current === index ? null : current))}
                  onFocus={() => setActive(index)}
                  onBlur={() => setActive((current) => (current === index ? null : current))}
                  style={{ outlineOffset: -2 }}
                />
              </g>
            );
          })}

          <text
            x={margin.left + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            fontSize={10.5}
            fill={AXIS_TEXT}
          >
            {xCaption}
          </text>
        </svg>
      ) : null}

      {activeDatum !== undefined && active !== null ? (
        <ChartTooltip
          left={margin.left + active * band + band / 2}
          top={Math.max(0, y(activeDatum.count) - 8)}
          containerWidth={width}
          value={`${formatInteger(activeDatum.count)} ${unit}`}
          label={activeDatum.label}
        />
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Line chart (change over time, single series)
// ---------------------------------------------------------------------------

export interface LinePoint {
  x: number;
  y: number;
}

const LINE_MARGIN = { top: 12, right: 14, bottom: 26, left: 48 } as const;

interface LineChartProps {
  points: readonly LinePoint[];
  formatX: (x: number) => string;
  formatY: (y: number) => string;
  ariaLabel: string;
  height?: number;
  /** Start the y axis at zero (use for counts). */
  zeroBased?: boolean;
  emptyMessage?: string;
}

export function LineChart({
  points,
  formatX,
  formatY,
  ariaLabel,
  height = 180,
  zeroBased = false,
  emptyMessage = 'Not enough data to draw a line yet.',
}: LineChartProps) {
  const [containerRef, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const plotW = Math.max(0, width - LINE_MARGIN.left - LINE_MARGIN.right);
  const plotH = height - LINE_MARGIN.top - LINE_MARGIN.bottom;

  const geometry = useMemo(() => {
    if (points.length < 2 || plotW <= 0) return null;
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const xMin = xs[0] ?? 0;
    const xMax = xs[xs.length - 1] ?? 1;
    const yMaxData = Math.max(...ys);
    const yMinData = Math.min(...ys);
    const yAxis = zeroBased
      ? { min: 0, ...niceScale(yMaxData, 4) }
      : niceRange(yMinData, yMaxData, 4);
    const xSpan = xMax - xMin || 1;
    const ySpan = yAxis.max - yAxis.min || 1;
    const px = (x: number) => LINE_MARGIN.left + ((x - xMin) / xSpan) * plotW;
    const py = (y: number) => LINE_MARGIN.top + plotH - ((y - yAxis.min) / ySpan) * plotH;
    const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join(' ');
    const area = `${line} L${px(xMax).toFixed(1)} ${LINE_MARGIN.top + plotH} L${px(xMin).toFixed(1)} ${LINE_MARGIN.top + plotH} Z`;
    return { xs, xMin, xMax, yAxis, px, py, line, area };
  }, [points, plotW, plotH, zeroBased]);

  const onPointerMove = (event: PointerEvent<SVGRectElement>) => {
    if (geometry === null) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - bounds.left) / Math.max(1, bounds.width);
    const x = geometry.xMin + ratio * (geometry.xMax - geometry.xMin);
    setActive(nearestIndex(geometry.xs, x));
  };

  const onKeyDown = (event: KeyboardEvent<SVGRectElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const last = points.length - 1;
    const current = active ?? last;
    setActive(Math.max(0, Math.min(last, current + (event.key === 'ArrowRight' ? 1 : -1))));
  };

  const activePoint = active !== null ? points[active] : undefined;
  const lastPoint = points[points.length - 1];

  return (
    <div ref={containerRef} className="relative" style={{ height }}>
      {width > 0 && geometry === null ? (
        <p className="flex h-full items-center justify-center px-4 text-center text-sm text-ink-3">{emptyMessage}</p>
      ) : null}

      {width > 0 && geometry !== null ? (
        <svg width={width} height={height}>
          {geometry.yAxis.ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={LINE_MARGIN.left}
                x2={width - LINE_MARGIN.right}
                y1={geometry.py(tick)}
                y2={geometry.py(tick)}
                stroke={tick === geometry.yAxis.min ? BASELINE : GRID}
                strokeWidth={1}
              />
              <text
                x={LINE_MARGIN.left - 8}
                y={geometry.py(tick)}
                textAnchor="end"
                dominantBaseline="central"
                fontSize={10}
                fill={AXIS_TEXT}
                className="tabular"
              >
                {formatCompact(tick)}
              </text>
            </g>
          ))}

          <text x={LINE_MARGIN.left} y={height - 6} fontSize={10} fill={AXIS_TEXT} className="tabular">
            {formatX(geometry.xMin)}
          </text>
          <text x={width - LINE_MARGIN.right} y={height - 6} textAnchor="end" fontSize={10} fill={AXIS_TEXT} className="tabular">
            {formatX(geometry.xMax)}
          </text>

          <path d={geometry.area} fill={SERIES} opacity={0.1} />
          <path d={geometry.line} fill="none" stroke={SERIES} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

          {activePoint !== undefined ? (
            <>
              <line
                x1={geometry.px(activePoint.x)}
                x2={geometry.px(activePoint.x)}
                y1={LINE_MARGIN.top}
                y2={LINE_MARGIN.top + plotH}
                stroke={BASELINE}
                strokeWidth={1}
              />
              <circle
                cx={geometry.px(activePoint.x)}
                cy={geometry.py(activePoint.y)}
                r={4.5}
                fill={SERIES}
                stroke={SURFACE}
                strokeWidth={2}
              />
            </>
          ) : lastPoint !== undefined ? (
            <circle
              cx={geometry.px(lastPoint.x)}
              cy={geometry.py(lastPoint.y)}
              r={4.5}
              fill={SERIES}
              stroke={SURFACE}
              strokeWidth={2}
            />
          ) : null}

          <rect
            x={LINE_MARGIN.left}
            y={LINE_MARGIN.top}
            width={plotW}
            height={plotH}
            fill="transparent"
            tabIndex={0}
            role="img"
            aria-label={`${ariaLabel}. Use the left and right arrow keys to read values.`}
            onPointerMove={onPointerMove}
            onPointerLeave={() => setActive(null)}
            onKeyDown={onKeyDown}
            onBlur={() => setActive(null)}
            style={{ outlineOffset: -2, touchAction: 'pan-y' }}
          />
        </svg>
      ) : null}

      {geometry !== null && activePoint !== undefined ? (
        <ChartTooltip
          left={geometry.px(activePoint.x)}
          top={Math.max(0, geometry.py(activePoint.y) - 10)}
          containerWidth={width}
          value={formatY(activePoint.y)}
          label={formatX(activePoint.x)}
        />
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tall segmented bar (one whole split into a few parts)
// ---------------------------------------------------------------------------

export interface SegmentPart {
  label: string;
  value: number;
  color: string;
  /** Use dark text inside this segment (for light fills such as yellow). */
  darkText?: boolean;
}

interface SegmentedBarProps {
  parts: readonly SegmentPart[];
  unit: string;
  ariaLabel: string;
}

const SEGMENT_LABEL_MIN_PX = 44;
const SEGMENT_GAP_PX = 2;

export function SegmentedBar({ parts, unit, ariaLabel }: SegmentedBarProps) {
  const [containerRef, width] = useElementWidth<HTMLDivElement>();
  const visible = parts.filter((part) => part.value > 0);
  const total = visible.reduce((sum, part) => sum + part.value, 0);

  if (total === 0) return <p className="py-4 text-sm text-ink-3">Nothing to show yet.</p>;

  const usable = Math.max(0, width - SEGMENT_GAP_PX * (visible.length - 1));
  const summary = visible
    .map((part) => `${part.label} ${formatInteger(part.value)} ${unit} (${formatShare(part.value, total)})`)
    .join(', ');

  return (
    <div>
      <div
        ref={containerRef}
        role="img"
        aria-label={`${ariaLabel}: ${summary}`}
        className="flex h-7"
        style={{ gap: SEGMENT_GAP_PX }}
      >
        {visible.map((part) => {
          const share = part.value / total;
          const fits = usable * share >= SEGMENT_LABEL_MIN_PX;
          return (
            <div
              key={part.label}
              title={`${part.label}: ${formatInteger(part.value)} ${unit} (${formatShare(part.value, total)})`}
              className="flex min-w-[3px] items-center rounded-[4px] px-2 text-xs font-bold"
              style={{
                flexGrow: part.value,
                flexBasis: 0,
                background: part.color,
                color: part.darkText ? '#0b0b0b' : '#ffffff',
              }}
            >
              {fits ? <span className="tabular truncate">{formatShare(part.value, total)}</span> : null}
            </div>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
        {visible.map((part) => (
          <li key={part.label} className="flex items-center gap-2 text-xs text-ink-2">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: part.color }} />
            {part.label}
            <span className="tabular text-ink">{formatInteger(part.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tooltip
// ---------------------------------------------------------------------------

interface ChartTooltipProps {
  left: number;
  top: number;
  containerWidth: number;
  /** The number: the strong element. */
  value: string;
  /** What it belongs to: secondary. */
  label: string;
}

function ChartTooltip({ left, top, containerWidth, value, label }: ChartTooltipProps) {
  // Keep the tooltip inside the chart on narrow screens.
  const clamped = Math.max(64, Math.min(containerWidth - 64, left));
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md bg-night-950 px-2.5 py-1.5 text-center whitespace-nowrap shadow-lg"
      style={{ left: clamped, top }}
    >
      <p className="tabular text-xs font-bold text-ink-inverse">{value}</p>
      <p className="text-2xs text-ink-inverse/60">{label}</p>
    </div>
  );
}
