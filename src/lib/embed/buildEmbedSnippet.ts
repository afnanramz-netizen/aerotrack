import { isIcao24 } from '../aircraft-meta';

/**
 * Builds the exact <iframe> markup users copy into their own site. Kept
 * pure and framework-free so it can be unit tested without a DOM.
 */

export type EmbedTheme = 'dark' | 'light';
export type EmbedSize = 'compact' | 'standard' | 'expanded';

export interface EmbedSnippetOptions {
  icao24: string;
  theme: EmbedTheme;
  size: EmbedSize;
  refreshSeconds: number;
  /** Resolved deployment origin, no trailing slash (may be ''). */
  siteUrl: string;
}

export const EMBED_SIZES: Record<EmbedSize, { width: number; height: number }> = {
  compact: { width: 320, height: 180 },
  standard: { width: 400, height: 280 },
  expanded: { width: 600, height: 400 },
};

export const EMBED_REFRESH_CHOICES: readonly number[] = [15, 30, 60];
export const EMBED_MIN_REFRESH_SECONDS = 15;
export const EMBED_MAX_REFRESH_SECONDS = 300;
export const EMBED_DEFAULT_REFRESH_SECONDS = 30;

/** Builds the embed page path+query, without a scheme/host. */
export function buildEmbedPath(options: Omit<EmbedSnippetOptions, 'siteUrl'>): string {
  if (!isIcao24(options.icao24)) {
    throw new Error('buildEmbedPath requires a valid ICAO 24-bit address.');
  }
  const params = new URLSearchParams({
    theme: options.theme,
    size: options.size,
    refresh: String(Math.round(options.refreshSeconds)),
  });
  return `/embed/aircraft/${encodeURIComponent(options.icao24)}?${params.toString()}`;
}

/** Full absolute embed URL, given a resolved site origin (may be ''). */
export function buildEmbedUrl(options: EmbedSnippetOptions): string {
  const path = buildEmbedPath(options);
  return `${options.siteUrl.replace(/\/+$/, '')}${path}`;
}

/**
 * The exact <iframe> snippet shown to the user, ready to paste. Throws if
 * `icao24` is not a valid ICAO 24-bit address — callers should validate
 * before offering this function, this is a last-resort guard against ever
 * emitting a snippet for a bad identifier.
 */
export function buildEmbedSnippet(options: EmbedSnippetOptions): string {
  const url = buildEmbedUrl(options);
  const { width, height } = EMBED_SIZES[options.size];
  return `<iframe src="${url}" width="${width}" height="${height}" loading="lazy" style="border:0;border-radius:16px;" title="ARCTIC GLASS aircraft tracker"></iframe>`;
}
