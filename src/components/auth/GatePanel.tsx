'use client';

import { useState, type CSSProperties } from 'react';

import { useLocale } from '@/lib/i18n/useLocale';

import { AircraftIcon } from '../ui/icons';
import { AuthForm } from './AuthForm';

/**
 * Scoped overrides for the design-system's CSS custom properties (see
 * src/app/globals.css), so every existing class AuthForm/TextField/Button
 * already use (text-ink, bg-night-900, accent-accent, …) resolves to this
 * dramatic navy/cyan palette regardless of the app's own light/dark toggle,
 * with zero changes to those shared components.
 */
const GATE_THEME_VARS = {
  '--color-night-950': '#02060d',
  '--color-night-900': '#050B18',
  '--color-night-800': '#0A1628',
  '--color-night-700': '#13223a',
  '--color-line': '#1a2a40',
  '--color-line-strong': '#24354f',
  '--color-ink': '#F5FAFF',
  '--color-ink-2': '#9fc3ec',
  '--color-ink-3': '#6f8bb0',
  '--color-accent': '#00D9FF',
  '--color-accent-strong': '#33e8ff',
} as CSSProperties;

export function GatePanel() {
  const { t } = useLocale();
  const [mode, setMode] = useState<'login' | 'signup'>('signup');

  return (
    <div
      style={GATE_THEME_VARS}
      className="relative z-10 w-full max-w-md rounded-2xl border border-[#00D9FF]/20 bg-[#0A1628]/90 p-6 shadow-[0_24px_64px_-16px_rgba(0,217,255,0.25)] backdrop-blur-2xl sm:p-8"
    >
      <div className="mb-5 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-md border border-accent/40 bg-accent/10 text-accent">
          <AircraftIcon size={18} className="rotate-45" />
        </span>
        <span className="text-[15px] font-bold tracking-[0.14em] text-ink">ARCTIC GLASS</span>
      </div>
      <p className="mb-5 text-sm text-ink-2">{t('auth.gateSubtitle')}</p>
      <AuthForm
        key={mode}
        mode={mode}
        onSwitchMode={() => setMode((value) => (value === 'login' ? 'signup' : 'login'))}
        onAuthenticated={() => {
          // AuthProvider's onAuthStateChange flips `user` reactively, which
          // flips AuthGate's `locked` and unmounts this panel — no
          // navigation needed here.
        }}
      />
    </div>
  );
}
