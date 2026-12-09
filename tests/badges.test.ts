import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { computeSpotterStats, evaluateBadges, SPOTTER_BADGES } from '../src/lib/badges';

function flight(overrides: { originCountry?: string | null; note?: string | null; createdAt?: string }) {
  return {
    originCountry: overrides.originCountry ?? null,
    note: overrides.note ?? null,
    createdAt: overrides.createdAt ?? '2026-06-01T12:00:00.000Z',
  };
}

describe('spotter badges', () => {
  it('reports zeroed stats for no saved flights', () => {
    assert.deepEqual(computeSpotterStats([]), { total: 0, countries: 0, notes: 0, nightOwl: 0 });
  });

  it('counts distinct countries, non-empty notes and night saves', () => {
    const stats = computeSpotterStats([
      flight({ originCountry: 'United States' }),
      flight({ originCountry: 'United States' }),
      flight({ originCountry: 'France', note: 'Spotted at sunset' }),
      flight({ originCountry: null, note: '   ' }),
      flight({ createdAt: '2026-06-01T23:30:00.000Z' }),
      flight({ createdAt: '2026-06-01T03:00:00.000Z' }),
      flight({ createdAt: '2026-06-01T12:00:00.000Z' }),
    ]);
    assert.equal(stats.total, 7);
    assert.equal(stats.countries, 2, 'blank note does not count, but distinct non-null countries do');
    assert.equal(stats.notes, 1, 'whitespace-only notes do not count');
    assert.equal(stats.nightOwl, 1, 'at least one night save caps the flag at 1');
  });

  it('unlocks badges once their target metric is reached, and no earlier', () => {
    const items = Array.from({ length: 5 }, () => flight({}));
    const badges = evaluateBadges(items);
    const byId = new Map(badges.map((badge) => [badge.id, badge]));

    assert.equal(byId.get('first-contact')?.earned, true);
    assert.equal(byId.get('logbook')?.earned, true, '5 saves meets the Logbook target exactly');
    assert.equal(byId.get('frequent-flyer')?.earned, false, '5 saves is short of 15');
    assert.ok((byId.get('frequent-flyer')?.progress ?? 0) < 1);
  });

  it('every badge definition has a positive target', () => {
    for (const badge of SPOTTER_BADGES) {
      assert.ok(badge.target > 0, `${badge.id} needs a positive target`);
    }
  });
});
