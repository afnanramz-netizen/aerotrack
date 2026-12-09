import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatShare, nearestIndex, niceRange, niceScale } from '../src/lib/chart-math';

describe('chart math', () => {
  it('picks round axis bounds and ticks', () => {
    assert.deepEqual(niceScale(348), { max: 400, ticks: [0, 100, 200, 300, 400] });
    assert.deepEqual(niceScale(9), { max: 9, ticks: [0, 3, 6, 9] }, 'counts never get fractional ticks');
    assert.deepEqual(niceScale(3).ticks, [0, 1, 2, 3]);
    assert.deepEqual(niceScale(0.9).ticks, [0, 0.25, 0.5, 0.75, 1], 'measurements may');
    assert.deepEqual(niceScale(0), { max: 1, ticks: [0, 1] });
    assert.deepEqual(niceScale(Number.NaN), { max: 1, ticks: [0, 1] });
    assert.equal(niceScale(12_345).max, 15_000);
  });

  it('covers the data for every size of maximum', () => {
    for (const max of [1, 2, 7, 13, 99, 101, 450, 999, 1001, 8_412, 12_000]) {
      const scale = niceScale(max);
      assert.ok(scale.max >= max, `${scale.max} covers ${max}`);
      assert.ok(scale.ticks.length >= 2 && scale.ticks.length <= 7, `${scale.ticks.length} ticks for ${max}`);
      assert.equal(scale.ticks[0], 0);
      assert.equal(scale.ticks.at(-1), scale.max);
    }
  });

  it('builds ranges that do not start at zero', () => {
    const range = niceRange(8_420, 8_790);
    assert.ok(range.min <= 8_420 && range.max >= 8_790);
    assert.equal(range.ticks[0], range.min);
    assert.equal(range.ticks.at(-1), range.max);
    const flat = niceRange(500, 500);
    assert.ok(flat.min < 500 && flat.max > 500, 'a flat series still gets a visible range');
  });

  it('finds the nearest point for the crosshair', () => {
    const xs = [10, 20, 30, 40];
    assert.equal(nearestIndex(xs, 0), 0);
    assert.equal(nearestIndex(xs, 24), 1);
    assert.equal(nearestIndex(xs, 26), 2);
    assert.equal(nearestIndex(xs, 99), 3);
    assert.equal(nearestIndex([], 5), -1);
    assert.equal(nearestIndex([7], 5), 0);
  });

  it('formats shares', () => {
    assert.equal(formatShare(46, 100), '46%');
    assert.equal(formatShare(1, 900), '<1%');
    assert.equal(formatShare(0, 900), '0%');
    assert.equal(formatShare(5, 0), '0%');
  });
});
