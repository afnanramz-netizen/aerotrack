'use client';

import { useState } from 'react';

import { normalizeBearing } from '@/lib/geo';
import type { Aircraft } from '@/lib/types';
import {
  altitude,
  altitudeUnit,
  formatHeadingDegrees,
  formatInteger,
  speed,
  speedUnit,
  verticalRate,
  withUnit,
  type UnitSystem,
} from '@/lib/units';

/**
 * The instrument cluster: the selected aircraft's reported track, speed,
 * altitude and vertical rate drawn the way a flight deck shows them, with a
 * compass card and moving tapes. Every reading comes straight from the state
 * vector; a value OpenSky did not report shows as a dash, never a guess.
 */

const VIEW_W = 348;
const VIEW_H = 184;

const TAPE_TOP = 18;
const TAPE_H = 152;
const TAPE_MID = TAPE_TOP + TAPE_H / 2;

const ROSE_CX = 154;
const ROSE_CY = TAPE_MID;
const ROSE_R = 68;

const INK = 'var(--color-ink)';
const INK_2 = 'var(--color-ink-2)';
const INK_3 = 'var(--color-ink-3)';
const SURFACE = 'var(--color-night-950)';
const FRAME = 'var(--color-line-strong)';

interface TapeScale {
  /** Half of the visible range, in display units. */
  range: number;
  minor: number;
  major: number;
}

const ALTITUDE_SCALE: Record<UnitSystem, TapeScale> = {
  aviation: { range: 1500, minor: 250, major: 1000 },
  imperial: { range: 1500, minor: 250, major: 1000 },
  metric: { range: 500, minor: 100, major: 500 },
};

const SPEED_SCALE: Record<UnitSystem, TapeScale> = {
  aviation: { range: 60, minor: 10, major: 20 },
  imperial: { range: 80, minor: 10, major: 20 },
  metric: { range: 120, minor: 20, major: 40 },
};

/** Full-scale deflection of the vertical speed bar, in metres per second. */
const VSI_MAX_MPS = 15.24; // 3,000 ft/min

interface TapeProps {
  x: number;
  width: number;
  value: number | null;
  scale: TapeScale;
  /** Which edge carries the tick marks. */
  ticksOn: 'left' | 'right';
  clipId: string;
}

function Tape({ x, width, value, scale, ticksOn, clipId }: TapeProps) {
  const pxPerUnit = TAPE_H / 2 / scale.range;
  const edge = ticksOn === 'right' ? x + width : x;
  const direction = ticksOn === 'right' ? -1 : 1;

  const ticks: Array<{ value: number; y: number; major: boolean }> = [];
  if (value !== null) {
    const first = Math.ceil((value - scale.range) / scale.minor) * scale.minor;
    for (let v = first; v <= value + scale.range; v += scale.minor) {
      if (v < 0) continue;
      ticks.push({ value: v, y: TAPE_MID - (v - value) * pxPerUnit, major: v % scale.major === 0 });
    }
  }

  const labelX = ticksOn === 'right' ? x + width - 14 : x + 14;
  const boxX = ticksOn === 'right' ? x + 2 : x + 8;
  const boxW = width - 10;

  return (
    <g>
      <clipPath id={clipId}>
        <rect x={x} y={TAPE_TOP} width={width} height={TAPE_H} rx={4} />
      </clipPath>
      <rect x={x} y={TAPE_TOP} width={width} height={TAPE_H} rx={4} fill={SURFACE} stroke={FRAME} />
      <g clipPath={`url(#${clipId})`}>
        {ticks.map((tick) => (
          <g key={tick.value}>
            <line
              x1={edge}
              x2={edge + direction * (tick.major ? 9 : 5)}
              y1={tick.y}
              y2={tick.y}
              stroke={tick.major ? INK_2 : INK_3}
              strokeWidth={1}
            />
            {tick.major && Math.abs(tick.y - TAPE_MID) > 17 ? (
              <text
                x={labelX}
                y={tick.y}
                textAnchor={ticksOn === 'right' ? 'end' : 'start'}
                dominantBaseline="central"
                fontSize={9.5}
                fill={INK_3}
                className="tabular font-mono"
              >
                {formatInteger(tick.value)}
              </text>
            ) : null}
          </g>
        ))}
      </g>
      {/* Current-value window */}
      <rect x={boxX} y={TAPE_MID - 12} width={boxW} height={24} rx={3} fill={SURFACE} stroke={INK_2} />
      <path
        d={
          ticksOn === 'right'
            ? `M${boxX + boxW} ${TAPE_MID - 4} l5 4 l-5 4 Z`
            : `M${boxX} ${TAPE_MID - 4} l-5 4 l5 4 Z`
        }
        fill={INK_2}
      />
      <text
        x={boxX + boxW / 2}
        y={TAPE_MID}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={12.5}
        fontWeight={700}
        fill={INK}
        className="tabular font-mono"
      >
        {value !== null ? formatInteger(value) : '—'}
      </text>
    </g>
  );
}

const ROSE_LABELS: Readonly<Record<number, string>> = {
  0: 'N',
  30: '3',
  60: '6',
  90: 'E',
  120: '12',
  150: '15',
  180: 'S',
  210: '21',
  240: '24',
  270: 'W',
  300: '30',
  330: '33',
};

const ROSE_TICKS = Array.from({ length: 36 }, (_, i) => i * 10);

/** Shortest signed turn (degrees) from one bearing to another. */
function shortestTurn(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180;
}

function HeadingRose({ track }: { track: number | null }) {
  // Keep a cumulative rotation so the card turns the short way through north
  // (350° to 010° is a 20° turn, not 340°).
  const target = track !== null ? normalizeBearing(track) : 0;
  const [rotation, setRotation] = useState(target);
  // Adjust state during render when the track changes. The tolerance keeps
  // floating-point residue from triggering another pass.
  const turn = shortestTurn(normalizeBearing(rotation), target);
  if (Math.abs(turn) > 0.05) {
    setRotation(rotation + turn);
  }

  const dim = track === null;

  return (
    <g opacity={dim ? 0.45 : 1}>
      <circle cx={ROSE_CX} cy={ROSE_CY} r={ROSE_R} fill={SURFACE} stroke={FRAME} />
      <g
        style={{
          transform: `rotate(${-rotation}deg)`,
          transformBox: 'view-box',
          transformOrigin: `${ROSE_CX}px ${ROSE_CY}px`,
          transition: 'transform 700ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {ROSE_TICKS.map((degrees) => {
          const major = degrees % 30 === 0;
          const label = ROSE_LABELS[degrees];
          return (
            <g key={degrees} transform={`rotate(${degrees} ${ROSE_CX} ${ROSE_CY})`}>
              <line
                x1={ROSE_CX}
                x2={ROSE_CX}
                y1={ROSE_CY - ROSE_R + 2}
                y2={ROSE_CY - ROSE_R + (major ? 10 : 6)}
                stroke={major ? INK_2 : INK_3}
                strokeWidth={major ? 1.4 : 1}
              />
              {label !== undefined ? (
                <text
                  x={ROSE_CX}
                  y={ROSE_CY - ROSE_R + 20}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={degrees % 90 === 0 ? 11.5 : 9.5}
                  fontWeight={degrees % 90 === 0 ? 700 : 400}
                  fill={degrees % 90 === 0 ? INK : INK_2}
                >
                  {label}
                </text>
              ) : null}
            </g>
          );
        })}
      </g>

      {/* Fixed index at the top of the card and the aircraft symbol. */}
      <path
        d={`M${ROSE_CX - 6} ${ROSE_CY - ROSE_R - 5} h12 l-6 9 Z`}
        fill="var(--color-active)"
        stroke={SURFACE}
        strokeWidth={1}
      />
      <path
        d="M0 -15 c1.6 0 2.2 1.8 2.2 3.6 v5 l11.8 7.2 v2.6 l-11.8 -3.4 v6.4 l3.8 2.7 v1.9 l-6 -1.6 l-6 1.6 v-1.9 l3.8 -2.7 v-6.4 l-11.8 3.4 v-2.6 l11.8 -7.2 v-5 c0 -1.8 0.6 -3.6 2.2 -3.6 Z"
        transform={`translate(${ROSE_CX} ${ROSE_CY - 12})`}
        fill={INK}
      />
      <text
        x={ROSE_CX}
        y={ROSE_CY + 21}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={15}
        fontWeight={700}
        fill={INK}
        className="tabular font-mono"
      >
        {formatHeadingDegrees(track)}
      </text>
    </g>
  );
}

function VerticalSpeedBar({ x, rateMps }: { x: number; rateMps: number | null }) {
  const width = 16;
  const half = TAPE_H / 2 - 4;
  const clamped = rateMps !== null ? Math.max(-VSI_MAX_MPS, Math.min(VSI_MAX_MPS, rateMps)) : 0;
  const length = (Math.abs(clamped) / VSI_MAX_MPS) * half;
  const marks = [-1, -2 / 3, -1 / 3, 1 / 3, 2 / 3, 1];

  return (
    <g opacity={rateMps === null ? 0.45 : 1}>
      <rect x={x} y={TAPE_TOP} width={width} height={TAPE_H} rx={4} fill={SURFACE} stroke={FRAME} />
      {marks.map((fraction) => (
        <line
          key={fraction}
          x1={x + width - 5}
          x2={x + width}
          y1={TAPE_MID - fraction * half}
          y2={TAPE_MID - fraction * half}
          stroke={INK_3}
          strokeWidth={1}
        />
      ))}
      {length > 0.5 ? (
        <rect
          x={x + 3}
          y={clamped > 0 ? TAPE_MID - length : TAPE_MID}
          width={width - 9}
          height={length}
          rx={1.5}
          fill={INK}
        />
      ) : null}
      <line x1={x} x2={x + width} y1={TAPE_MID} y2={TAPE_MID} stroke={INK_2} strokeWidth={1.4} />
    </g>
  );
}

interface InstrumentClusterProps {
  aircraft: Aircraft;
  units: UnitSystem;
  /** Unique prefix for SVG ids when several clusters are on a page. */
  idPrefix: string;
}

export function InstrumentCluster({ aircraft, units, idPrefix }: InstrumentClusterProps) {
  const altitudeM = aircraft.baroAltitude ?? aircraft.geoAltitude;
  const altitudeReading = altitude(altitudeM, units).value;
  const altitudeValue = altitudeReading !== null ? Math.max(0, altitudeReading) : null;
  const speedValue = speed(aircraft.velocity, units).value;
  const rateReading = verticalRate(aircraft.verticalRate, units);

  const summary = [
    `Track ${formatHeadingDegrees(aircraft.trueTrack)}`,
    `speed ${withUnit(speed(aircraft.velocity, units))}`,
    `altitude ${withUnit(altitude(altitudeM, units))}`,
    `vertical rate ${withUnit(verticalRate(aircraft.verticalRate, units))}`,
  ].join(', ');

  const header = (x: number, label: string, unit: string, anchor: 'start' | 'middle' | 'end' = 'start') => (
    <text x={x} y={8} textAnchor={anchor} dominantBaseline="central" fontSize={9.5} fill={INK_3}>
      <tspan fontWeight={700} fill={INK_2}>
        {label}
      </tspan>
      {unit ? ` ${unit}` : ''}
    </text>
  );

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={`Instruments. ${summary}.`}
      className="block h-auto w-full select-none"
    >
      {header(0, 'SPD', speedUnit(units))}
      {header(ROSE_CX, 'TRK', 'true', 'middle')}
      {header(244, 'ALT', altitudeUnit(units))}
      {header(VIEW_W, 'V/S', '', 'end')}

      <Tape
        x={0}
        width={62}
        value={speedValue}
        scale={SPEED_SCALE[units]}
        ticksOn="right"
        clipId={`${idPrefix}-spd`}
      />
      <HeadingRose track={aircraft.trueTrack} />
      <Tape
        x={244}
        width={76}
        value={altitudeValue}
        scale={ALTITUDE_SCALE[units]}
        ticksOn="left"
        clipId={`${idPrefix}-alt`}
      />
      <VerticalSpeedBar x={VIEW_W - 17} rateMps={aircraft.verticalRate} />

      <text
        x={VIEW_W}
        y={VIEW_H - 5}
        textAnchor="end"
        dominantBaseline="central"
        fontSize={9.5}
        fill={INK_2}
        className="tabular font-mono"
      >
        {rateReading.value !== null ? `${rateReading.text} ${rateReading.unit}` : 'not reported'}
      </text>
    </svg>
  );
}
