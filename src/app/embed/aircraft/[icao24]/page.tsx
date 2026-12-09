import type { Metadata } from 'next';

import { isIcao24 } from '@/lib/aircraft-meta';
import {
  EMBED_DEFAULT_REFRESH_SECONDS,
  EMBED_MAX_REFRESH_SECONDS,
  EMBED_MIN_REFRESH_SECONDS,
  type EmbedSize,
  type EmbedTheme,
} from '@/lib/embed/buildEmbedSnippet';

import { EmbedWidget } from '../../../../components/embed/EmbedWidget';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Aircraft tracker',
  robots: { index: false, follow: false },
};

interface EmbedPageProps {
  params: Promise<{ icao24: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function readParam(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function resolveTheme(raw: string | null): EmbedTheme {
  return raw === 'light' ? 'light' : 'dark';
}

function resolveSize(raw: string | null): EmbedSize {
  return raw === 'compact' || raw === 'expanded' ? raw : 'standard';
}

function resolveRefresh(raw: string | null): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return EMBED_DEFAULT_REFRESH_SECONDS;
  return Math.min(EMBED_MAX_REFRESH_SECONDS, Math.max(EMBED_MIN_REFRESH_SECONDS, Math.round(parsed)));
}

/** Reads a NEXT_PUBLIC_ var as a literal expression: Next.js inlines these
 * at build time via static analysis, so a dynamic process.env[key] lookup
 * would resolve to undefined. See src/lib/supabase/config.ts for the same
 * note next to the Supabase vars. */
function resolveSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? '').trim().replace(/\/+$/, '');
}

function resolveMapboxToken(): string | null {
  const token = (process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '').trim();
  return token.length > 0 ? token : null;
}

export default async function EmbedAircraftPage({ params, searchParams }: EmbedPageProps) {
  const { icao24: rawIcao24 } = await params;
  const query = await searchParams;
  const icao24 = rawIcao24.trim().toLowerCase();

  if (!isIcao24(icao24)) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#050b16] p-6 text-center text-sm text-[#91a6c0]">
        <p>
          <span className="font-bold text-[#eaf4ff]">Invalid aircraft identifier.</span>
          <br />
          Expected a 6-character ICAO 24-bit address, e.g. 4b1814.
        </p>
      </div>
    );
  }

  return (
    <EmbedWidget
      icao24={icao24}
      theme={resolveTheme(readParam(query.theme))}
      size={resolveSize(readParam(query.size))}
      refreshSeconds={resolveRefresh(readParam(query.refresh))}
      mapboxToken={resolveMapboxToken()}
      siteUrl={resolveSiteUrl()}
    />
  );
}
