// g4d K5 (`.agent/contracts/g4d.md`, `g4d-appraisal.md` Q5): paired block-bootstrap contrasts over
// complete C2 blocks, simultaneous tails, a −1.00 pp dominance margin and the two-layer preference.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { pairedContrasts, selectArm, tails } from '../tools/layout-budget/select.mjs';
import { holds } from './support/property';

type Counts = Record<string, { missed: number; slots: number }>;
const block = (order: string, counts: Counts) => ({ order, counts });
const fast = { resamples: 400 };

describe('g4d K5 contrasts', () => {
  it('S1 simultaneous tails = .025/m and 1 − .025/m; m < 1 or fractional refuses', () => {
    expect(tails(1)).toEqual([0.025, 0.975]);
    expect(tails(3)).toEqual([0.00833333333333, 0.991666666667]);
    expect(() => tails(0)).toThrow('tails need m ≥ 1 contrasts, got 0');
    expect(() => tails(1.5)).toThrow('tails need m ≥ 1 contrasts, got 1.5');
  });

  it('S2 an arm statistic = Σ missed / Σ slots over its blocks', () => {
    holds(
      fc.property(
        fc.array(
          fc.tuple(
            fc.nat(50),
            fc.integer({ min: 1, max: 100 }),
            fc.nat(50),
            fc.integer({ min: 1, max: 100 }),
          ),
          {
            minLength: 1,
            maxLength: 8,
          },
        ),
        (rows) => {
          const blocks = rows.map(([am, as, bm, bs]) =>
            block('AB', { A: { missed: am, slots: as }, B: { missed: bm, slots: bs } }),
          );
          const { ratios } = pairedContrasts(blocks, ['A', 'B'], { resamples: 10 });
          const sum = (k: number) => rows.reduce((s, r) => s + (r[k] ?? 0), 0);
          return ratios['A'] === sum(0) / sum(1) && ratios['B'] === sum(2) / sum(3);
        },
      ),
    );
  });

  it('S3 a constant paired difference collapses the interval onto the estimate', () => {
    const blocks = Array.from({ length: 30 }, (_, n) =>
      block(n % 2 === 0 ? 'AB' : 'BA', {
        A: { missed: n, slots: 100 },
        B: { missed: n + 2, slots: 100 },
      }),
    );
    const [c] = pairedContrasts(blocks, ['A', 'B'], fast).contrasts;
    for (const v of [c?.estimate, c?.lower, c?.upper]) expect(v).toBeCloseTo(-2, 9);
    expect(c?.dominant).toBe('A');
  });

  it('S4 dominance needs the whole interval strictly below −1.00 pp', () => {
    const at = (diff: number) =>
      pairedContrasts(
        Array.from({ length: 6 }, () =>
          block('AB', { A: { missed: 0, slots: 10000 }, B: { missed: diff * 100, slots: 10000 } }),
        ),
        ['A', 'B'],
        fast,
      ).contrasts[0];
    expect([at(1)?.dominant, at(1)?.withinMargin]).toEqual([null, true]);
    expect([at(-1)?.dominant, at(-1)?.withinMargin]).toEqual([null, true]);
    expect([at(1.01)?.dominant, at(1.01)?.withinMargin]).toEqual(['A', false]);
    expect([at(-1.01)?.dominant, at(-1.01)?.withinMargin]).toEqual(['B', false]);
  });

  it('S5 resampling keeps each arm-order stratum at its own size', () => {
    const heavy = block('BA', { A: { missed: 90, slots: 100 }, B: { missed: 0, slots: 100 } });
    const plain = Array.from({ length: 29 }, () =>
      block('AB', { A: { missed: 0, slots: 100 }, B: { missed: 0, slots: 100 } }),
    );
    const [c] = pairedContrasts([heavy, ...plain], ['A', 'B'], fast).contrasts;
    // The lone BA block enters every draw exactly once, so no draw moves the estimate.
    expect([c?.lower, c?.upper]).toEqual([c?.estimate, c?.estimate]);
  });

  it('S6 the same seed gives the same contrasts; another seed moves a noisy interval', () => {
    const blocks = Array.from({ length: 30 }, (_, n) =>
      block('AB', {
        A: { missed: (n * 7) % 13, slots: 100 },
        B: { missed: (n * 5) % 11, slots: 100 },
      }),
    );
    const a = pairedContrasts(blocks, ['A', 'B'], { ...fast, seed: 1 });
    expect(pairedContrasts(blocks, ['A', 'B'], { ...fast, seed: 1 })).toEqual(a);
    expect(pairedContrasts(blocks, ['A', 'B'], { ...fast, seed: 2 })).not.toEqual(a);
  });

  it('S13 one resample = one draw: both tails read it', () => {
    const noisy = Array.from({ length: 30 }, (_, n) =>
      block('AB', {
        A: { missed: (n * 7) % 13, slots: 100 },
        B: { missed: (n * 5) % 11, slots: 100 },
      }),
    );
    for (const seed of [1, 2, 3]) {
      const [c] = pairedContrasts(noisy, ['A', 'B'], { resamples: 1, seed }).contrasts;
      expect(typeof c?.lower).toBe('number');
      expect(c?.lower).toBe(c?.upper);
    }
  });

  it('S7 k arms give k(k−1)/2 contrasts on .025/m tails; a block missing an arm refuses', () => {
    const blocks = Array.from({ length: 6 }, (_, n) =>
      block('ABC', {
        A: { missed: n, slots: 100 },
        B: { missed: 2 * n, slots: 100 },
        C: { missed: 3, slots: 100 },
      }),
    );
    expect(pairedContrasts(blocks, ['A', 'B', 'C'], fast).contrasts.map((c) => c.i + c.j)).toEqual([
      'AB',
      'AC',
      'BC',
    ]);
    expect(() =>
      pairedContrasts([...blocks, block('ABC', { A: { missed: 0, slots: 1 } })], ['A', 'B'], fast),
    ).toThrow('block 6 lacks arm B');
    expect(() => pairedContrasts([], ['A', 'B'], fast)).toThrow(
      'C2 needs at least one complete block',
    );
    expect(() =>
      pairedContrasts(
        [block('AB', { A: { missed: 0, slots: 0 }, B: { missed: 0, slots: 5 } })],
        ['A', 'B'],
        fast,
      ),
    ).toThrow('arm A holds no display slots');
    expect(pairedContrasts(blocks, ['A'], fast)).toEqual({
      ratios: { A: 15 / 600 },
      contrasts: [],
    });
  });
});

describe('g4d K5 margin', () => {
  it('S12 an interval reaching past the margin on one side is neither a win nor within the margin', () => {
    const blocks = Array.from({ length: 30 }, (_, n) =>
      block('AB', {
        A: { missed: n % 3 === 0 ? 10 : 0, slots: 100 },
        B: { missed: 1, slots: 100 },
      }),
    );
    const [c] = pairedContrasts(blocks, ['A', 'B'], fast).contrasts;
    // Paired differences +9 or −1 pp: the interval straddles the +1.00 bound.
    expect(c !== undefined && c.lower < 1 && c.upper > 1).toBe(true);
    expect([c?.dominant, c?.withinMargin]).toEqual([null, false]);
  });
});

describe('g4d K5 selection', () => {
  const order = { prefer: ['A', 'B'], oneSurface: ['C'] };
  const c = (i: string, j: string, dominant: string | null) => ({
    i,
    j,
    estimate: 0,
    lower: 0,
    upper: 0,
    dominant,
    withinMargin: false,
  });

  it('S8 none, one two-layer, and one one-surface qualifier', () => {
    expect(selectArm([], [], order)).toEqual({
      choice: null,
      winner: null,
      undominated: [],
      reason: 'no arm qualified: no choice',
    });
    expect(selectArm([], ['B'], order)).toEqual({
      choice: 'B',
      winner: null,
      undominated: ['B'],
      reason: 'the only qualifier: provisional by capability, no comparative win',
    });
    expect(selectArm([], ['C'], order)).toEqual({
      choice: null,
      winner: null,
      undominated: ['C'],
      reason: 'only the one-surface arm qualified: a topology ruling, not a speed result',
    });
  });

  it('S9 a unique winner dominates every other qualifier, the one-surface arm included', () => {
    const all = [c('A', 'B', 'A'), c('A', 'C', 'A'), c('B', 'C', null)];
    expect(selectArm(all, ['A', 'B', 'C'], order)).toEqual({
      choice: 'A',
      winner: 'A',
      undominated: ['A'],
      reason: 'dominates every other qualifier',
    });
    // Each lookup must find its own pair, in either order: a neighbouring contrast would flip it.
    const decoys = [c('A', 'B', null), c('B', 'C', null), c('C', 'B', null), c('A', 'C', 'A')];
    expect(selectArm(decoys, ['A', 'C'], order)).toMatchObject({ winner: 'A' });
    expect(
      selectArm([c('A', 'C', 'C'), c('B', 'C', 'C'), c('A', 'B', null)], ['A', 'B', 'C'], order),
    ).toMatchObject({
      choice: 'C',
      winner: 'C',
    });
  });

  it('S10 no demonstrated winner: the first undominated two-layer arm, never the one-surface arm', () => {
    const none = [c('A', 'B', null), c('A', 'C', null), c('B', 'C', null)];
    expect(selectArm(none, ['A', 'B', 'C'], order)).toMatchObject({
      choice: 'A',
      winner: null,
      undominated: ['A', 'B', 'C'],
    });
    const bOverA = [c('A', 'B', 'B'), c('A', 'C', null), c('B', 'C', null)];
    expect(selectArm(bOverA, ['A', 'B', 'C'], order)).toEqual({
      choice: 'B',
      winner: null,
      undominated: ['B', 'C'],
      reason: 'no demonstrated speed winner: the first undominated two-layer arm',
    });
    const surfaces = { prefer: ['A', 'B'], oneSurface: ['C', 'D'] };
    const onlySheets = [c('B', 'C', 'C'), c('B', 'D', null), c('C', 'D', null)];
    expect(selectArm(onlySheets, ['B', 'C', 'D'], surfaces)).toEqual({
      choice: null,
      winner: null,
      undominated: ['C', 'D'],
      reason: 'no demonstrated speed winner and no undominated two-layer arm: a topology ruling',
    });
  });

  it('S11 a missing planned comparison is unresolved, never a tie', () => {
    expect(() => selectArm([c('A', 'B', null)], ['A', 'B', 'C'], order)).toThrow(
      'unresolved: no planned comparison',
    );
  });
});
