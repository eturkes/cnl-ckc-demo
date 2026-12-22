// g4d K5 (`.agent/contracts/g4d.md`, `g4d-appraisal.md` Q5): paired block-bootstrap contrasts over
// complete C2 blocks, simultaneous tails, a −1.00 pp dominance margin and the two-layer preference.
// K4 (Q4): the block schedule, the slot counts, the common-endpoint rule and the reading over the
// planned blocks.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { BLOCKS, blockOrders, c2Reading, endpointFault } from '../tools/layout-budget/c2.mjs';
import { k5Prefer, pairedContrasts, selectArm, tails } from '../tools/layout-budget/select.mjs';
import { missedFraction, slotCounts } from '../tools/layout-budget/stats.mjs';
import { holds } from './support/property';

type Counts = Record<string, { missed: number; slots: number }>;
const block = (order: string, counts: Counts) => ({ order, counts });
const fast = { resamples: 400 };

describe('g4d K5 contrasts', () => {
  it('S1 simultaneous tails = .025/m and 1 − .025/m; m < 1 or fractional refuses', () => {
    expect(tails(1)).toEqual([0.025, 0.975]);
    expect(tails(3)).toEqual([0.00833333333333, 0.991666666667]);
    expect(() => tails(0)).toThrow('tails need m >= 1 contrasts, got 0');
    expect(() => tails(1.5)).toThrow('tails need m >= 1 contrasts, got 1.5');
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

describe('g4d K4 C2 blocks', () => {
  const perms = (arms: readonly string[]): string[] =>
    arms.length <= 1
      ? [arms.join('>')]
      : arms.flatMap((a, i) =>
          perms([...arms.slice(0, i), ...arms.slice(i + 1)]).map((rest) => `${a}>${rest}`),
        );

  it('S14 the schedule = 30 orders in rounds of every permutation once (three arms: five rounds of six; two: fifteen of two), each arm equally often at each place, shuffled by the published seed; one arm, four, or a repeated arm refuse', () => {
    expect(BLOCKS).toBe(30);
    for (const arms of [
      ['A', 'B'],
      ['A', 'B', 'C'],
    ]) {
      const orders = blockOrders(arms);
      expect(orders.length).toBe(30);
      const all = perms(arms).sort();
      for (let round = 0; round < 30 / all.length; round++)
        expect(
          orders
            .slice(round * all.length, (round + 1) * all.length)
            .map((o) => o.join('>'))
            .sort(),
        ).toEqual(all);
      for (const arm of arms)
        for (let place = 0; place < arms.length; place++)
          expect([arm, place, orders.filter((o) => o[place] === arm).length]).toEqual([
            arm,
            place,
            30 / arms.length,
          ]);
      // The published seed is the default; the same seed gives the same schedule, another a different one.
      expect(blockOrders(arms, 20261117)).toEqual(orders);
      expect(blockOrders(arms, 7)).not.toEqual(orders);
      // Shuffled: the rounds do not all run in one order.
      const rounds = new Set(
        Array.from({ length: 30 / all.length }, (_, r) =>
          orders
            .slice(r * all.length, (r + 1) * all.length)
            .map((o) => o.join('>'))
            .join(' '),
        ),
      );
      expect(rounds.size).toBeGreaterThan(1);
    }
    for (const bad of [['A'], ['A', 'B', 'C', 'D'], ['A', 'A'], ['A', 'B', 'A']])
      expect(() => blockOrders(bad)).toThrow(
        `C2 compares two or three distinct arms, got ${bad.join(', ')}`,
      );
  });

  it('S15 slot counts: each interval spans round(Δ/T) display slots, at least one, and misses all but one; their ratio is the missed fraction', () => {
    expect(slotCounts([10, 20, 30], 10)).toEqual({ missed: 3, slots: 6 });
    expect(slotCounts([4, 14.999, 15], 10)).toEqual({ missed: 1, slots: 4 });
    expect(slotCounts([], 10)).toEqual({ missed: 0, slots: 0 });
    holds(
      fc.property(
        fc.array(fc.double({ min: 0.1, max: 400, noNaN: true }), { minLength: 1, maxLength: 40 }),
        fc.double({ min: 5, max: 40, noNaN: true }),
        (intervals, period) => {
          const { missed, slots } = slotCounts(intervals, period);
          expect(slots).toBe(
            intervals.reduce((s, d) => s + Math.max(1, Math.round(d / period)), 0),
          );
          expect(slots - missed).toBe(intervals.length);
          expect(missed / slots).toBe(missedFraction(intervals, period));
        },
      ),
    );
  });

  it('S16 a run ends each leg within 0.5 device px of the common endpoint, at its zoom: a leg farther off, at another zoom, without a camera, or a run of another leg count refuses by name', () => {
    const reference = [
      { zoom: 0.02421, pan: { x: 171.5, y: 220 } },
      { zoom: 0.02421, pan: { x: 11.5, y: 220 } },
    ];
    const moved = (dx: number, dy: number) =>
      reference.map((c, i) => (i === 1 ? { ...c, pan: { x: c.pan.x + dx, y: c.pan.y + dy } } : c));
    expect(endpointFault(reference, reference, 3)).toBeNull();
    // 0.16 CSS px at DPR 3 = 0.48 device px: inside; 0.17 = 0.51: outside; the distance is Euclidean.
    expect(endpointFault(moved(0.16, 0), reference, 3)).toBeNull();
    expect(endpointFault(moved(0.17, 0), reference, 3)).toBe(
      'leg 1 ends 0.51 device px off the common endpoint',
    );
    expect(endpointFault(moved(0.12, 0.12), reference, 3)).toBe(
      'leg 1 ends 0.51 device px off the common endpoint',
    );
    expect(endpointFault(moved(0.17, 0), reference, 2)).toBeNull();
    // The bound is inclusive: exactly 0.5 device px (0.25 CSS px at DPR 2) still ends there.
    expect(endpointFault(moved(0.25, 0), reference, 2)).toBeNull();
    expect(endpointFault(moved(0, -0.25), reference, 2)).toBeNull();
    expect(
      endpointFault(
        reference.map((c, i) => (i === 0 ? { ...c, zoom: 0.02422 } : c)),
        reference,
        3,
      ),
    ).toBe('leg 0 ends at zoom 0.02422 for 0.02421');
    expect(endpointFault([reference[0] ?? null, null], reference, 3)).toBe(
      'leg 1 holds no end camera',
    );
    expect(endpointFault(reference.slice(0, 1), reference, 3)).toBe('1 leg ends for 2');
  });

  const run = (missed: number, slots = 100) => ({ missed, slots });
  const planned = (arms: string[], counts: (n: number, arm: string) => number) =>
    blockOrders(arms).map((order, n) => ({
      order,
      admitted: true,
      runs: Object.fromEntries(arms.map((a) => [a, run(counts(n, a))])),
    }));

  it('S17 the reading: 30 whole blocks give the ratios, every paired contrast, each arm by its place in the order and by half of the run; a block counts only whole — admitted, every arm counted — and fewer than the planned whole blocks give no speed conclusion and no statistic', () => {
    const arms = ['A', 'B', 'C'];
    const records = planned(arms, (n, a) => (a === 'A' ? 10 : a === 'B' ? 14 : 10 + (n % 3)));
    const reading = c2Reading(records, arms, { resamples: 400 });
    expect([reading.planned, reading.whole, reading.conclusion]).toEqual([30, 30, null]);
    expect(reading.blocks).toEqual(
      records.map((r) => ({ order: r.order.join('>'), counts: r.runs })),
    );
    const direct = pairedContrasts(reading.blocks, arms, { resamples: 400 });
    expect(reading.ratios).toEqual(direct.ratios);
    expect(reading.contrasts).toEqual(direct.contrasts);
    expect(reading.contrasts.find((c) => c.i === 'A' && c.j === 'B')?.dominant).toBe('A');
    // Order and drift readings, for the appraisal of an order or thermal effect: an arm's pooled missed
    // share at each place of the order, and over the first and the second half of the blocks.
    expect(reading.positions?.['A']).toEqual([0.1, 0.1, 0.1]);
    expect(reading.halves?.['B']).toEqual([0.14, 0.14]);
    const late = planned(arms, (n, a) => (a === 'C' && n >= 15 ? 30 : 10));
    expect(c2Reading(late, arms, { resamples: 50 }).halves?.['C']).toEqual([0.1, 0.3]);
    // The middle block opens the second half: block 15 of 30 alone off its level moves that half alone.
    const middle = planned(arms, (n, a) => (a === 'C' && n === 15 ? 40 : 10));
    expect(c2Reading(middle, arms, { resamples: 50 }).halves?.['C']).toEqual([0.1, 0.12]);
    const placed = blockOrders(arms).map((order) => ({
      order,
      admitted: true,
      runs: Object.fromEntries(arms.map((a) => [a, run(10 * (1 + order.indexOf(a)))])),
    }));
    expect(c2Reading(placed, arms, { resamples: 50 }).positions?.['B']).toEqual([0.1, 0.2, 0.3]);

    // One block short — refused, unadmitted, or never run — is no speed conclusion: nothing is computed.
    const none = {
      conclusion: 'no speed conclusion: 29 of 30 whole blocks',
      whole: 29,
      ratios: null,
      contrasts: [],
      positions: null,
      halves: null,
    };
    const refused = records.map((r, n) =>
      n === 4 ? { ...r, runs: { ...r.runs, B: { refused: 'input: no camera change' } } } : r,
    );
    expect(c2Reading(refused, arms, { resamples: 50 })).toMatchObject(none);
    const unadmitted = records.map((r, n) => (n === 29 ? { ...r, admitted: false } : r));
    expect(c2Reading(unadmitted, arms, { resamples: 50 })).toMatchObject(none);
    const lacking = records.map((r, n) =>
      n === 0 ? { ...r, runs: { A: r.runs['A'] ?? run(0), B: r.runs['B'] ?? run(0) } } : r,
    );
    expect(c2Reading(lacking, arms, { resamples: 50 })).toMatchObject(none);
    expect(c2Reading(records.slice(0, 29), arms, { resamples: 50 })).toMatchObject(none);
    // A development plan: fewer planned blocks, the same rule.
    expect(c2Reading(records.slice(0, 6), arms, { planned: 6, resamples: 50 })).toMatchObject({
      planned: 6,
      whole: 6,
      conclusion: null,
    });
    // More blocks than planned would be an optional replacement: refused outright.
    expect(() => c2Reading([...records, ...records.slice(0, 1)], arms)).toThrow(
      'C2 planned 30 blocks, got 31',
    );
  });
});

describe('k3u P8 K5 reads its registered order', () => {
  it('P8 prefer = the own WebGL2 arm, then sigma.js, whatever order the C2 arms were named in', () => {
    expect(k5Prefer(['sigma', 'gl2'])).toEqual(['gl2', 'sigma']);
    expect(k5Prefer(['gl2', 'sigma'])).toEqual(['gl2', 'sigma']);
    expect(k5Prefer(['sigma'])).toEqual(['sigma']);
    expect(k5Prefer(['canvas', 'sigma', 'gl2'])).toEqual(['gl2', 'sigma']);
  });
});
