import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildEmbedSnippet, EMBED_SIZES } from '../src/lib/embed/buildEmbedSnippet';

const BASE = { icao24: '4b1814', siteUrl: 'https://aerotrack.example', refreshSeconds: 30 } as const;

describe('buildEmbedSnippet', () => {
  it('builds the dark/standard snippet with the exact expected shape', () => {
    const snippet = buildEmbedSnippet({ ...BASE, theme: 'dark', size: 'standard' });
    assert.equal(
      snippet,
      '<iframe src="https://aerotrack.example/embed/aircraft/4b1814?theme=dark&size=standard&refresh=30" width="400" height="280" loading="lazy" style="border:0;border-radius:16px;" title="ARCTIC GLASS aircraft tracker"></iframe>',
    );
  });

  for (const theme of ['dark', 'light'] as const) {
    for (const size of ['compact', 'standard', 'expanded'] as const) {
      it(`includes the correct width/height for theme=${theme} size=${size}`, () => {
        const snippet = buildEmbedSnippet({ ...BASE, theme, size });
        const { width, height } = EMBED_SIZES[size];
        assert.match(snippet, new RegExp(`width="${width}" height="${height}"`));
        assert.match(snippet, new RegExp(`theme=${theme}&size=${size}`));
      });
    }
  }

  it('rejects a malformed icao24', () => {
    assert.throws(() => buildEmbedSnippet({ ...BASE, icao24: 'not-an-id', theme: 'dark', size: 'standard' }));
  });

  it('rejects an icao24 that is the wrong length', () => {
    assert.throws(() => buildEmbedSnippet({ ...BASE, icao24: '4b18', theme: 'dark', size: 'standard' }));
  });

  it('rejects an uppercase icao24 (addresses are always lowercase hex)', () => {
    assert.throws(() => buildEmbedSnippet({ ...BASE, icao24: '4B1814', theme: 'dark', size: 'standard' }));
  });
});
