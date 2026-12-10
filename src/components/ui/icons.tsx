import type { ReactNode, SVGProps } from 'react';

/**
 * Icon set drawn for ARCTIC GLASS: 24px grid, 1.6px strokes, round joins.
 * Icons are decorative by default (aria-hidden); pass `title` to give one
 * an accessible name.
 */

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  size?: number;
  title?: string;
}

function Svg({ size = 20, title, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      focusable="false"
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

export function GlobeIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.8 2.5 4.2 5.5 4.2 9s-1.4 6.5-4.2 9c-2.8-2.5-4.2-5.5-4.2-9S9.2 5.500 12 3Z" />
    </Svg>
  );
}

export function ChartIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </Svg>
  );
}

export function TowerIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 4h8l1.500 5h-11L8 4ZM10 9v11M14 9v11M7 20h10M12 4V2" />
    </Svg>
  );
}

export function StarIcon({ filled = false, ...props }: IconProps & { filled?: boolean }) {
  return (
    <Svg {...props} fill={filled ? 'currentColor' : 'none'}>
      <path d="m12 3.500 2.600 5.400 5.900.800-4.300 4.100 1.050 5.850L12 16.900l-5.250 2.750L7.800 13.800 3.500 9.700l5.900-.800L12 3.500Z" />
    </Svg>
  );
}

export function GearIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.500v3M12 18.500v3M21.500 12h-3M5.500 12h-3M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100M18.700 18.700l-2.100-2.100M7.400 7.400 5.300 5.300" />
    </Svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="6.500" />
      <path d="m20 20-4.300-4.300" />
    </Svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  );
}

export function RefreshIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M20 12a8 8 0 1 1-2.650-5.950M20 4v4.500h-4.500" />
    </Svg>
  );
}

export function UserIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="8.500" r="3.500" />
      <path d="M5 20c.700-3.400 3.400-5.500 7-5.500s6.300 2.100 7 5.500" />
    </Svg>
  );
}

export function LayersIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m12 3 9 5-9 5-9-5 9-5ZM3 13l9 5 9-5" />
    </Svg>
  );
}

export function ListIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 6h12M8 12h12M8 18h12M4 6h.010M4 12h.010M4 18h.010" />
    </Svg>
  );
}

export function TargetIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="6" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </Svg>
  );
}

export function WarningIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 4 2.500 20h19L12 4ZM12 10v4.500M12 17.300v.200" />
    </Svg>
  );
}

export function InfoIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.500M12 7.500v.200" />
    </Svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="m5 12.500 4.500 4.500L19 7.500" />
    </Svg>
  );
}

export function ChevronIcon({ direction = 'right', ...props }: IconProps & { direction?: 'up' | 'down' | 'left' | 'right' }) {
  const rotation = { right: 0, down: 90, left: 180, up: 270 }[direction];
  return (
    <Svg {...props} style={{ transform: `rotate(${rotation}deg)`, ...props.style }}>
      <path d="m9 5 7 7-7 7" />
    </Svg>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 7h16M9 7V4.500h6V7M6.500 7l1 12.500h9l1-12.500M10 11v5M14 11v5" />
    </Svg>
  );
}

export function TableIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18M3 14.500h18M9 5v14" />
    </Svg>
  );
}

export function SignOutIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M14 4h4.500v16H14M10 8l-4 4 4 4M6 12h9" />
    </Svg>
  );
}

/** Top-view aircraft silhouette, nose up. Used for the brand mark and lists. */
export function AircraftIcon(props: IconProps) {
  return (
    <Svg {...props} fill="currentColor" stroke="none">
      <path d="M12 2c.800 0 1.300.900 1.300 2.200v4.600l7.700 4.700v1.800l-7.700-2.300v4.300l2.700 1.900v1.300L12 19.400l-4 1.100v-1.300l2.700-1.900V13l-7.700 2.300v-1.800l7.700-4.700V4.200C10.700 2.900 11.200 2 12 2Z" />
    </Svg>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="4.200" />
      <path d="M12 2.200v2.400M12 19.400v2.400M4.930 4.930l1.700 1.700M17.370 17.370l1.700 1.700M2.200 12h2.400M19.400 12h2.400M4.930 19.070l1.700-1.700M17.370 6.630l1.700-1.700" />
    </Svg>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <Svg {...props} fill="currentColor" stroke="none">
      <path d="M20.700 14.800A9 9 0 1 1 9.200 3.300a7.200 7.200 0 0 0 11.500 11.500Z" />
    </Svg>
  );
}

export function ShareIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 15V3M8 7l4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </Svg>
  );
}

export function DownloadIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3v12M8 11l4 4 4-4M5 19h14" />
    </Svg>
  );
}

export function SpeakerIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 10v4h4l5 4V6L8 10H4Z" />
      <path d="M16.500 9a4.500 4.500 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11" />
    </Svg>
  );
}

export function SpeakerMuteIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 10v4h4l5 4V6L8 10H4Z" />
      <path d="m17 10 4.500 4.500M21.500 10 17 14.500" />
    </Svg>
  );
}

export function MedalIcon({ filled = false, ...props }: IconProps & { filled?: boolean }) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="14" r="7" fill={filled ? 'currentColor' : 'none'} />
      <path d="M9 7.500 7 2h3l2 4 2-4h3l-2 5.500" />
      {filled ? <circle cx="12" cy="14" r="3" className="text-night-900" fill="currentColor" stroke="none" /> : null}
    </Svg>
  );
}

/** Code brackets, used for the public embed-widget action. */
export function EmbedIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 7 3 12l5 5M16 7l5 5-5 5" />
    </Svg>
  );
}

export function BellIcon({ filled = false, ...props }: IconProps & { filled?: boolean }) {
  return (
    <Svg {...props} fill={filled ? 'currentColor' : 'none'}>
      <path d="M6 10a6 6 0 1 1 12 0v4.500l1.700 2.550a.800.800 0 0 1-.670 1.250H4.970a.800.800 0 0 1-.670-1.250L6 14.500V10Z" />
      <path d="M9.500 19.500a2.500 2.500 0 0 0 5 0" />
    </Svg>
  );
}

/** Horizontal three-dot "more" trigger, used for the mobile nav overflow sheet. */
export function MoreIcon(props: IconProps) {
  return (
    <Svg {...props} fill="currentColor" stroke="none">
      <circle cx="5" cy="12" r="1.600" />
      <circle cx="12" cy="12" r="1.600" />
      <circle cx="19" cy="12" r="1.600" />
    </Svg>
  );
}

export function EyeIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </Svg>
  );
}

export function EyeOffIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 3l18 18" />
      <path d="M10.580 5.170A9.900 9.900 0 0 1 12 5c6.400 0 10 7 10 7a17.900 17.900 0 0 1-3.220 4.340M6.610 6.610C3.760 8.440 2 12 2 12s3.600 7 10 7a9.900 9.900 0 0 0 4.390-1" />
      <path d="M9.880 9.880a3 3 0 0 0 4.240 4.240" />
    </Svg>
  );
}
