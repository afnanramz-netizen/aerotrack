import { cn } from '@/lib/cn';

/**
 * Static, hand-authored backdrop shown while the 3D scene's chunk streams
 * in, and permanently in place of it for prefers-reduced-motion or no-WebGL.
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
        <radialGradient id="gate-glow" cx="50%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#00D9FF" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#00D9FF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gate-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#050B18" />
          <stop offset="100%" stopColor="#0A1628" />
        </linearGradient>
      </defs>
      <rect width="400" height="400" fill="url(#gate-sky)" />
      <circle cx="200" cy="150" r="140" fill="url(#gate-glow)" />
      <g opacity="0.5" fill="#1677FF">
        <ellipse cx="90" cy="260" rx="70" ry="18" />
        <ellipse cx="150" cy="275" rx="90" ry="22" />
        <ellipse cx="300" cy="250" rx="80" ry="20" />
      </g>
      <g transform="translate(200 190) rotate(-18)">
        <path
          d="M0 -70 C10 -70 16 -40 16 10 L70 40 L70 54 L16 36 L16 70 L38 88 L38 100 L0 88 L-38 100 L-38 88 L-16 70 L-16 36 L-70 54 L-70 40 L-16 10 C-16 -40 -10 -70 0 -70Z"
          fill="#F5FAFF"
        />
        <rect x="-2" y="-55" width="4" height="120" rx="2" fill="#00D9FF" opacity="0.8" />
      </g>
    </svg>
  );
}
