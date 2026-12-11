'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { isIcao24 } from '@/lib/aircraft-meta';
import {
  buildEmbedSnippet,
  buildEmbedUrl,
  EMBED_REFRESH_CHOICES,
  EMBED_SIZES,
  type EmbedSize,
  type EmbedTheme,
} from '@/lib/embed/buildEmbedSnippet';
import type { Aircraft } from '@/lib/types';

import { Button, IconButton } from '../ui/Button';
import { CloseIcon } from '../ui/icons';

/** Next.js inlines NEXT_PUBLIC_ vars at build time via static analysis, so
 * this must stay a literal expression (see src/lib/supabase/config.ts). */
function resolveSiteUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL ?? '').trim();
  if (configured.length > 0) return configured.replace(/\/+$/, '');
  return typeof window !== 'undefined' ? window.location.origin : '';
}

export function EmbedModal({ aircraft, onClose }: { aircraft: Aircraft; onClose: () => void }) {
  const [theme, setTheme] = useState<EmbedTheme>('dark');
  const [size, setSize] = useState<EmbedSize>('standard');
  const [refreshSeconds, setRefreshSeconds] = useState(30);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const siteUrl = useMemo(() => resolveSiteUrl(), []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const canEmbed = isIcao24(aircraft.icao24);
  const options = { icao24: aircraft.icao24, theme, size, refreshSeconds, siteUrl };
  const snippet = canEmbed ? buildEmbedSnippet(options) : null;
  const previewUrl = canEmbed ? buildEmbedUrl({ ...options, refreshSeconds: 15 }) : null;
  const dimensions = EMBED_SIZES[size];

  const copySnippet = async () => {
    if (snippet === null) return;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 2000);
    } catch {
      setCopyState('failed');
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Embed flight"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-night-950/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="glass w-full max-w-3xl rounded-xl p-5" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Embed flight</h2>
            <p className="mt-0.5 text-xs text-ink-2">
              A live, self-updating tracker for anyone&apos;s site. Data from the OpenSky Network.
            </p>
          </div>
          <IconButton label="Close" onClick={onClose}>
            <CloseIcon size={20} />
          </IconButton>
        </div>

        {!canEmbed ? (
          <p className="mt-4 rounded-lg border border-caution/40 bg-caution/5 px-4 py-3 text-sm text-ink-2">
            This aircraft has no real ICAO 24-bit address (simulated traffic), so it cannot be embedded.
          </p>
        ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div
            className="flex items-center justify-center overflow-hidden rounded-lg border border-line bg-night-950 p-3"
            style={{ minHeight: Math.min(dimensions.height + 24, 340) }}
          >
            <iframe
              key={previewUrl}
              src={previewUrl ?? undefined}
              width={dimensions.width}
              height={dimensions.height}
              loading="lazy"
              style={{ border: 0, borderRadius: 16, maxWidth: '100%' }}
              title="ARCTIC GLASS aircraft tracker preview"
            />
          </div>

          <div className="space-y-3">
            <Field label="Theme">
              <SegmentGroup
                value={theme}
                onChange={setTheme}
                options={[
                  { value: 'dark', label: 'Arctic Dark' },
                  { value: 'light', label: 'Arctic Light' },
                ]}
              />
            </Field>
            <Field label="Size">
              <SegmentGroup
                value={size}
                onChange={setSize}
                options={[
                  { value: 'compact', label: 'Compact' },
                  { value: 'standard', label: 'Standard' },
                  { value: 'expanded', label: 'Expanded' },
                ]}
              />
            </Field>
            <Field label="Auto-refresh">
              <SegmentGroup
                value={refreshSeconds}
                onChange={setRefreshSeconds}
                options={EMBED_REFRESH_CHOICES.map((seconds) => ({ value: seconds, label: `${seconds}s` }))}
              />
            </Field>
          </div>
        </div>
        )}

        {canEmbed && snippet !== null ? (
          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-bold text-ink-2">Embed code</label>
            <textarea
              readOnly
              value={snippet}
              rows={3}
              onFocus={(event) => event.currentTarget.select()}
              className="w-full resize-none rounded-md border border-line-strong bg-night-900 p-2.5 font-mono text-xs text-ink"
            />
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {canEmbed ? (
            <>
              <Button variant="primary" onClick={() => void copySnippet()}>
                {copyState === 'copied' ? 'Copied!' : copyState === 'failed' ? 'Could not copy' : 'Copy embed code'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => window.open(buildEmbedUrl(options), '_blank', 'noopener,noreferrer')}
              >
                Preview in new tab
              </Button>
            </>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-bold text-ink-2">{label}</p>
      {children}
    </div>
  );
}

function SegmentGroup<T extends string | number>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={
            option.value === value
              ? 'rounded-md bg-accent/15 px-2.5 py-1.5 text-xs font-bold text-accent'
              : 'rounded-md border border-line-strong px-2.5 py-1.5 text-xs text-ink-2 hover:bg-night-700 hover:text-ink'
          }
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
