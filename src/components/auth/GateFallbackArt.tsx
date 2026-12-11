import { cn } from '@/lib/cn';

/**
 * Static, hand-authored backdrop shown while the 3D scene's chunk streams
 * in, and permanently in place of it for prefers-reduced-motion, no-WebGL,
 * or touch devices (see AircraftScene.tsx) — a flat-vector echo of the 3D
 * Earth-from-space scene in AircraftCanvas.tsx, not a downloaded image.
 */
export function GateFallbackArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 400"
      className={cn('absolute inset-0 h-full w-full', className)}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="gate-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#030611" />
          <stop offset="100%" stopColor="#060f22" />
        </linearGradient>
        <radialGradient id="gate-earth-body" cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#0f1e38" />
          <stop offset="100%" stopColor="#050c1c" />
        </radialGradient>
        <radialGradient id="gate-rim" cx="50%" cy="0%" r="75%">
          <stop offset="0%" stopColor="#5FD3FF" stopOpacity="0.9" />
          <stop offset="55%" stopColor="#1677FF" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#1677FF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="400" height="400" fill="url(#gate-sky)" />

      <g fill="#F5FAFF">
        <circle cx="42" cy="48" r="1.1" opacity="0.8" />
        <circle cx="96" cy="30" r="0.8" opacity="0.6" />
        <circle cx="150" cy="60" r="1" opacity="0.7" />
        <circle cx="210" cy="36" r="0.9" opacity="0.6" />
        <circle cx="260" cy="70" r="1.2" opacity="0.8" />
        <circle cx="320" cy="42" r="0.8" opacity="0.5" />
        <circle cx="360" cy="90" r="1" opacity="0.7" />
        <circle cx="70" cy="110" r="0.8" opacity="0.5" />
        <circle cx="300" cy="120" r="0.9" opacity="0.6" />
      </g>

      {/* Horizon glow, then the planet body, so the rim reads as light
          wrapping the sphere's edge rather than a flat halo behind it. */}
      <circle cx="200" cy="430" r="230" fill="url(#gate-rim)" />
      <circle cx="200" cy="430" r="205" fill="url(#gate-earth-body)" />
      <circle cx="200" cy="430" r="205" fill="none" stroke="#5FD3FF" strokeOpacity="0.55" strokeWidth="2" />

      {/* City-light clusters along the visible cap of the globe. */}
      <g fill="#FFE3A8">
        <circle cx="120" cy="250" r="1.4" opacity="0.8" />
        <circle cx="131" cy="258" r="1" opacity="0.6" />
        <circle cx="142" cy="247" r="1.2" opacity="0.7" />
        <circle cx="200" cy="232" r="1.5" opacity="0.85" />
        <circle cx="212" cy="244" r="1" opacity="0.6" />
        <circle cx="225" cy="228" r="1.1" opacity="0.7" />
        <circle cx="268" cy="258" r="1.3" opacity="0.75" />
        <circle cx="280" cy="268" r="1" opacity="0.6" />
        <circle cx="160" cy="275" r="1" opacity="0.55" />
        <circle cx="245" cy="280" r="1.1" opacity="0.6" />
      </g>

      {/* The tracked aircraft and its contrail, passing above the globe. */}
      <g transform="translate(275 120) rotate(-24)">
        <rect x="-46" y="-1" width="92" height="2" rx="1" fill="#00D9FF" opacity="0.7" />
        <path
          d="M46 -9 C50 -9 53 -5 53 1 L68 6 L68 10 L53 7 L53 15 L60 20 L60 23 L46 18 L32 23 L32 20 L39 15 L39 7 L24 10 L24 6 L39 1 C39 -5 42 -9 46 -9Z"
          fill="#F5FAFF"
          transform="scale(0.55)"
        />
      </g>
    </svg>
  );
}
