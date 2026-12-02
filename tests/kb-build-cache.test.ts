// kb:build's cache rule (`tools/kb/build-cache.mjs`): a cached build stands only while every input
// it was built from does. Regression (kbc): a lockfile-only change moved the layout's input closure
// and the cache still held, leaving a stale layout that kb:asset-check refused.
import { describe, expect, it } from 'vitest';

import { cacheMisses } from '../tools/kb/build-cache.mjs';

const KEY = {
  manifestVersion: 10,
  input: 'a'.repeat(64),
  source: 'b'.repeat(64),
  swiplWasm: '7.0.0',
  catalog: 'c'.repeat(64),
  graphSchema: 3,
  layoutClosure: 'd'.repeat(64),
};
type Key = typeof KEY;
const FIELDS = Object.keys(KEY) as (keyof Key)[];
const moved = (field: keyof Key): Key => ({
  ...KEY,
  [field]: typeof KEY[field] === 'number' ? (KEY[field] as number) + 1 : 'e'.repeat(64),
});

describe('kb:build cache rule', () => {
  it('C1 holds when every input matches and the assets are intact', () => {
    expect(cacheMisses(KEY, { ...KEY }, true)).toEqual([]);
  });

  it.each(FIELDS)('C2 a change of %s alone misses, by that input alone', (field) => {
    const misses = cacheMisses(KEY, moved(field), true);
    expect(misses).toHaveLength(1);
  });

  it('C3 an asset missing or changed on disk misses', () => {
    expect(cacheMisses(KEY, { ...KEY }, false)).toEqual(['an asset is missing or changed on disk']);
  });

  it('C4 a layout closure moved by a lockfile-only change misses by name (kbc)', () => {
    expect(cacheMisses(KEY, { ...KEY, layoutClosure: 'f'.repeat(64) }, true)).toEqual([
      `layout closure ${'d'.repeat(64)} → ${'f'.repeat(64)}`,
    ]);
  });

  it('C5 a build that recorded no layout closure misses', () => {
    expect(cacheMisses({ ...KEY, layoutClosure: null }, KEY, true)).toHaveLength(1);
  });
});
