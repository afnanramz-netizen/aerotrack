import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md';

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-md font-bold whitespace-nowrap transition-colors disabled:opacity-50 disabled:pointer-events-none disabled:translate-y-0 disabled:shadow-none';

const VARIANTS: Record<Variant, string> = {
  primary: 'btn-3d-primary bg-accent text-ink-inverse hover:bg-accent-strong',
  secondary: 'btn-3d-secondary border border-line-strong bg-night-700 text-ink hover:bg-night-600',
  ghost: 'text-ink-2 transition-transform active:translate-y-px hover:bg-night-700 hover:text-ink',
  danger: 'btn-3d-danger border border-alert/50 text-alert hover:bg-alert/10',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
};

export function buttonClass(variant: Variant = 'secondary', size: Size = 'md', className?: string): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant = 'secondary', size = 'md', className, type = 'button', ...rest }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, size, className)} {...rest} />;
}

interface ButtonLinkProps {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}

export function ButtonLink({ href, variant = 'secondary', size = 'md', className, children }: ButtonLinkProps) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name; also shown as the tooltip. */
  label: string;
  active?: boolean;
}

export function IconButton({ label, active = false, className, type = 'button', children, ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md transition-all active:translate-y-px disabled:translate-y-0 disabled:opacity-50',
        active
          ? 'bg-accent/15 text-accent shadow-[inset_0_1px_3px_rgba(0,0,0,0.2)]'
          : 'text-ink-2 hover:bg-night-700 hover:text-ink hover:shadow-[0_2px_6px_-2px_rgba(0,0,0,0.2)]',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
