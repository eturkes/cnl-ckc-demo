import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  cadence,
  clusterBootstrap,
  combine,
  lowerBound,
  missedFraction,
  quantile,
  quantileClaim,
  upperBound,
} from '../tools/layout-budget/stats.mjs';
import {
  clockMap,
  CLOCK_MAP,
  eventLatencies,
  firstPresented,
  FRAME_TOLERANCE,
  presentedDraws,
  TraceError,
} from '../tools/layout-budget/trace.mjs';
import {
  exactBounds,
  nearestRank,
  referenceCadence,
  referenceClaim,
  referenceCombine,
  referenceMissed,
} from './support/layout-budget-oracle';
import type { Verdict } from './support/layout-budget-oracle';
import {
  COMPOSITOR,
  frame,
  latency,
  mark,
  OTHER_PROCESS,
  reporter,
  simpleTrace,
  clockAnchor,
  translate,
} from './support/layout-budget-traces';
import type { Draw, TraceEvent } from './support/layout-budget-traces';
import { gestureWindows, TOLERANCE } from '../tools/layout-budget/windows.mjs';
import { drawEvents, legMarks, makeDraw, windowOracle } from './support/layout-budget-windows';
import type { Effective, GestureWindow, Reporter } from './support/layout-budget-windows';
import { holds } from './support/property';

const samples = fc.array(
  fc.integer({ min: -20000, max: 20000 }).map((n) => n / 4),
  { minLength: 1, maxLength: 100 },
);
const probability = fc.oneof(
  fc.integer({ min: 1, max: 100 }).map((n) => n / 100),
  fc.double({ min: 0.000001, max: 1, noNaN: true, noDefaultInfinity: true }),
);
const confidence = fc.constantFrom(0.01, 0.1, 0.25, 0.49, 0.5, 0.51, 0.8, 0.9, 0.95, 0.99);
const invalidP = [0, -1, 1.0001, Infinity, -Infinity, NaN];
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const mean = (values: number[]) => sum(values) / values.length;
const shuffle = <T>(values: T[]) => fc.shuffledSubarray(values, { minLength: values.length });
const expectedError = (run: () => unknown, text: string) => {
  expect(run).toThrow(TraceError);
  expect(run).toThrow(text);
};

// Pure predicates from g4.md Statistics + Module interface. No renderer or harness imports.
describe('g4c statistics', () => {
  it('S1 nearest rank differs from interpolation and numeric order differs from lexical order', () => {
    expect(quantile([100, 2, 10, 2], 0.5)).toBe(2);
    expect(quantile([8, 1, 5, 3], 0.95)).toBe(8);
    expect(quantile([7], Number.MIN_VALUE)).toBe(7);
    expect(quantile([-3, 4, -8], 1)).toBe(4);
  });

  it('S1 nearest rank agrees with the independent sorted oracle over finite samples', () => {
    holds(
      fc.property(samples, probability, (xs, p) => {
        expect(quantile(xs, p)).toBe(nearestRank(xs, p));
      }),
    );
  });

  it('S1 arbitrary finite floating samples retain rank across signs and exponents', () => {
    holds(
      fc.property(
        fc.array(fc.double({ noNaN: true, noDefaultInfinity: true }), {
          minLength: 1,
          maxLength: 80,
        }),
        probability,
        (xs, p) => {
          expect(quantile(xs, p)).toBe(nearestRank(xs, p));
        },
      ),
    );
    expect(quantile([0], 0.01)).toBe(0);
  });

  it('S1 rank jumps exactly at multiples of 1/n; the input order stays unchanged', () => {
    holds(
      fc.property(fc.integer({ min: 1, max: 6 }), (exponent) => {
        const n = 2 ** exponent;
        const xs = Array.from({ length: n }, (_, i) => n - i);
        const before = [...xs];
        const rank = Math.floor(n / 2);
        expect(quantile(xs, rank / n)).toBe(rank);
        expect(quantile(xs, (rank + 0.0001) / n)).toBe(rank + 1);
        expect(xs).toEqual(before);
      }),
    );
  });

  it('S1 empty samples and every out-of-domain p refuse with RangeError', () => {
    expect(() => quantile([], 0.5)).toThrow(RangeError);
    for (const p of invalidP) expect(() => quantile([1, 2], p)).toThrow(RangeError);
  });

  it('S2 both bounds agree with exact rational Binomial tail sums, including confidence changes', () => {
    holds(
      fc.property(samples, probability, confidence, (xs, p, c) => {
        const expected = exactBounds(xs, p, c);
        expect(upperBound(xs, p, c)).toBe(expected.upper);
        expect(lowerBound(xs, p, c)).toBe(expected.lower);
      }),
    );
  });

  it('S2 n=60 and n=59, p=.95 have upper=max, while n=58 is unbounded above', () => {
    const sixty = Array.from({ length: 60 }, (_, i) => 60 - i);
    expect(upperBound(sixty, 0.95)).toBe(60);
    expect(upperBound(sixty.slice(1), 0.95)).toBe(59);
    expect(upperBound(sixty.slice(2), 0.95)).toBeNull();
    expect(lowerBound(sixty, 0.95)).toBe(exactBounds(sixty, 0.95).lower);
  });

  it('S2 inclusive Binomial tails retain exact-equality ranks and p=1 has no finite upper', () => {
    expect(upperBound([30, 10, 20], 0.5, 0.5)).toBe(20);
    expect(lowerBound([30, 10, 20], 0.5, 0.5)).toBe(20);
    expect(upperBound([3, 1, 2], 1)).toBeNull();
    expect(lowerBound([3, 1, 2], 1)).toBe(3);
  });

  it('S2 small extreme quantiles can be unbounded on opposite sides', () => {
    expect(lowerBound([2], 0.01)).toBeNull();
    expect(upperBound([2], 0.99)).toBeNull();
    expect(upperBound([2], 0.01)).toBe(2);
    expect(lowerBound([2], 0.99)).toBe(2);
  });

  it('S2 one-sided bounds remain meaningful at the smallest positive p and just below one', () => {
    expect(upperBound([42], Number.MIN_VALUE)).toBe(42);
    expect(lowerBound([42], Number.MIN_VALUE)).toBeNull();
    expect(upperBound([42], 1 - Number.EPSILON / 2)).toBeNull();
    expect(lowerBound([42], 1 - Number.EPSILON / 2)).toBe(42);
  });

  it('S2 bounds refuse empty samples and invalid p rather than returning unbounded', () => {
    for (const bound of [upperBound, lowerBound]) {
      expect(() => bound([], 0.5)).toThrow(RangeError);
      for (const p of invalidP) expect(() => bound([1, 2], p)).toThrow(RangeError);
    }
  });

  it('S3 claims equal independent n, rank, bounds and three-way verdict over generated thresholds', () => {
    holds(
      fc.property(
        samples,
        probability,
        fc.integer({ min: -6000, max: 6000 }),
        (xs, p, threshold) => {
          expect(quantileClaim(xs, p, threshold)).toEqual(referenceClaim(xs, p, threshold));
        },
      ),
    );
  });

  it('S3 equality at upper passes; equality at lower is inconclusive; strict lower exceedance fails', () => {
    const xs = Array.from({ length: 60 }, (_, i) => i + 1);
    const { lower, upper } = exactBounds(xs, 0.95);
    if (lower === null || upper === null) throw new Error('bounded reference fixture');
    for (const threshold of [upper, lower, lower - 0.001]) {
      expect(quantileClaim(xs, 0.95, threshold)).toEqual(referenceClaim(xs, 0.95, threshold));
    }
    expect(quantileClaim(xs, 0.95, upper).verdict).toBe('pass');
    expect(quantileClaim(xs, 0.95, lower).verdict).toBe('inconclusive');
    expect(quantileClaim(xs, 0.95, lower - 0.001).verdict).toBe('fail');
  });

  it('S3 an unbounded side never masquerades as zero, and a small sample can still decide', () => {
    for (const [xs, p, threshold] of [
      [[-5], 0.99, -6],
      [[-5], 0.99, 0],
      [[-5], 0.01, -5],
      [[5], 0.5, 100],
    ] as const) {
      expect(quantileClaim([...xs], p, threshold)).toEqual(referenceClaim([...xs], p, threshold));
    }
  });

  it('S3 quantileClaim shares quantile RangeErrors', () => {
    expect(() => quantileClaim([], 0.5, 10)).toThrow(RangeError);
    for (const p of invalidP) expect(() => quantileClaim([1, 2], p, 10)).toThrow(RangeError);
  });

  it('S4 cadence computes consecutive differences, ranks, max and weighted missed ticks', () => {
    expect(cadence([100, 110, 130, 160], 10)).toEqual({
      intervals: [10, 20, 30],
      p50: 20,
      p95: 30,
      max: 30,
      missed: 3 / 6,
    });
    expect(missedFraction([10, 20, 30], 10)).toBe(3 / 6);
    expect(missedFraction([10, 10, 10], 10)).toBe(0);
  });

  it('S4 generated cadence equals the reference and does not depend on the absolute clock origin', () => {
    holds(
      fc.property(
        fc.array(fc.integer({ min: 10, max: 1000 }), { minLength: 1, maxLength: 80 }),
        fc.integer({ min: -100000, max: 100000 }),
        (deltas, start) => {
          const times = [start];
          for (const delta of deltas) times.push((times.at(-1) ?? 0) + delta);
          expect(cadence(times, 10)).toEqual(referenceCadence(times, 10));
          expect(
            cadence(
              times.map((x) => x + 500000),
              10,
            ),
          ).toEqual(referenceCadence(times, 10));
        },
      ),
    );
  });

  it('S4 missedFraction rounds each interval before summing, not the mean or fractions', () => {
    holds(
      fc.property(
        fc.array(fc.integer({ min: 6, max: 500 }), { minLength: 1, maxLength: 80 }),
        (intervals) => {
          expect(missedFraction(intervals, 10)).toBe(referenceMissed(intervals, 10));
        },
      ),
    );
    expect(missedFraction([14.999, 15, 24.999, 25], 10)).toBe(4 / 8);
  });

  it('S4 each sub-half-period interval still holds a frame, and an empty interval list misses none', () => {
    holds(
      fc.property(fc.integer({ min: 1, max: 49 }), (small) => {
        expect(missedFraction([small, 100], 100)).toBe(0);
        expect(missedFraction([small], 100)).toBe(0);
      }),
    );
    expect(missedFraction([], 100)).toBe(0);
    expect(cadence([0, 1, 101], 100)).toEqual({
      intervals: [1, 100],
      p50: 1,
      p95: 100,
      max: 100,
      missed: 0,
    });
  });

  it('S4 cadence collapses duplicate presentations and requires two distinct frames', () => {
    holds(
      fc.property(fc.integer({ min: 2, max: 20 }), (copies) => {
        const timestamps = [
          Array<number>(copies).fill(100),
          Array<number>(copies).fill(110),
          [130],
        ].flat();
        expect(cadence(timestamps, 10)).toEqual({
          intervals: [10, 20],
          p50: 10,
          p95: 20,
          max: 20,
          missed: 1 / 3,
        });
        expect(() => cadence(Array<number>(copies).fill(100), 10)).toThrow(RangeError);
      }),
    );
  });

  it('S4 cadence refuses fewer than two presentations and permits exactly two', () => {
    expect(() => cadence([], 16.667)).toThrow(RangeError);
    expect(() => cadence([5], 16.667)).toThrow(RangeError);
    expect(cadence([5, 15], 10)).toEqual({ intervals: [10], p50: 10, p95: 10, max: 10, missed: 0 });
  });

  it('S5 same seed reproduces a valid percentile interval despite ambient Math.random activity', () => {
    holds(
      fc.property(fc.integer(), (seed) => {
        const runs = [
          [2, 4],
          [20, 40],
          [200, 400],
        ];
        const first = clusterBootstrap(runs, mean, { resamples: 11, seed });
        Math.random();
        const second = clusterBootstrap(runs, mean, { resamples: 11, seed });
        expect(first.lower).not.toBeNull();
        expect(first.upper).not.toBeNull();
        expect(first.lower).toBeLessThanOrEqual(first.upper ?? -Infinity);
        expect(first).toEqual(second);
      }),
    );
  });

  it('S5 every bootstrap replicate resamples whole unequal-length runs, not individual values', () => {
    holds(
      fc.property(fc.integer({ min: 2, max: 10 }), fc.integer(), (width, seed) => {
        const runs = [Array<number>(width).fill(10), [20, 21, 21], [30, 31, 32, 32]];
        const pooledInputs: number[][] = [];
        const result = clusterBootstrap(
          runs,
          (pooled) => {
            pooledInputs.push([...pooled]);
            return mean(pooled);
          },
          { resamples: 5, seed },
        );
        expect(pooledInputs).toHaveLength(5);
        for (const pooled of pooledInputs) {
          const count = (value: number) => pooled.filter((x) => x === value).length;
          expect(count(10) % width).toBe(0);
          expect(count(21)).toBe(2 * count(20));
          expect(count(31)).toBe(count(30));
          expect(count(32)).toBe(2 * count(30));
          expect(count(10) / width + count(20) + count(30)).toBe(runs.length);
          expect(pooled.every((x) => [10, 20, 21, 30, 31, 32].includes(x))).toBe(true);
        }
        expect(result.lower).toBe(nearestRank(pooledInputs.map(mean), 0.025));
        expect(result.upper).toBe(nearestRank(pooledInputs.map(mean), 0.975));
      }),
    );
  });

  it('S5 percentile bounds use the requested confidence on the observed bootstrap statistics', () => {
    holds(
      fc.property(confidence, fc.integer(), (c, seed) => {
        const statistics: number[] = [];
        const result = clusterBootstrap(
          [[1], [5, 9], [40]],
          (xs) => {
            const value = mean(xs);
            statistics.push(value);
            return value;
          },
          { resamples: 13, seed, confidence: c },
        );
        expect(statistics).toHaveLength(13);
        expect(result).toEqual({
          lower: nearestRank(statistics, Number(((1 - c) / 2).toPrecision(12))),
          upper: nearestRank(statistics, Number((1 - (1 - c) / 2).toPrecision(12))),
        });
      }),
    );
  });

  it('S5 identical runs contain the pooled rank statistic and a one-run interval collapses', () => {
    holds(
      fc.property(samples, probability, (xs, p) => {
        const expected = nearestRank(xs.concat(xs, xs), p);
        const result = clusterBootstrap([xs, xs, xs], (pooled) => nearestRank(pooled, p), {
          resamples: 5,
          seed: 77,
        });
        expect(result).toEqual({ lower: expected, upper: expected });
        const one = clusterBootstrap([xs], mean, { resamples: 5, seed: 22 });
        expect(one.lower).toBeCloseTo(mean(xs), 10);
        expect(one.upper).toBeCloseTo(mean(xs), 10);
      }),
    );
  });

  it('S5 default bootstrap performs 10000 replicates and defaults to the 95% percentile interval', () => {
    const values: number[] = [];
    const result = clusterBootstrap(
      [[1], [10]],
      (xs) => {
        const value = mean(xs);
        values.push(value);
        return value;
      },
      { seed: 11 },
    );
    expect(values).toHaveLength(10000);
    expect(new Set(values)).toEqual(new Set([1, 5.5, 10]));
    expect(result).toEqual({
      lower: nearestRank(values, 0.025),
      upper: nearestRank(values, 0.975),
    });
  });

  it('S5 a 95% interval uses literal .025 and .975 ranks at a 40-replicate boundary', () => {
    holds(
      fc.property(fc.integer(), (seed) => {
        const values: number[] = [];
        const result = clusterBootstrap(
          Array.from({ length: 9 }, (_, i) => [5 ** i]),
          (xs) => {
            const value = mean(xs);
            values.push(value);
            return value;
          },
          { resamples: 40, seed },
        );
        expect(values).toHaveLength(40);
        expect(result).toEqual({
          lower: nearestRank(values, 0.025),
          upper: nearestRank(values, 0.975),
        });
      }),
    );
  });

  it('S6 combine implements fail dominance, all-pass conjunction and the empty inconclusive claim', () => {
    holds(
      fc.property(
        fc.array(fc.constantFrom<Verdict>('pass', 'fail', 'inconclusive'), { maxLength: 12 }),
        (verdicts) => {
          expect(combine(verdicts)).toBe(referenceCombine(verdicts));
        },
      ),
    );
    expect(combine(['pass', 'pass'])).toBe('pass');
    expect(combine([])).toBe('inconclusive');
  });

  it('S6 every combination of B2 and B3 clauses agrees with the truth table', () => {
    const verdicts: Verdict[] = ['pass', 'fail', 'inconclusive'];
    for (const a of verdicts)
      for (const b of verdicts)
        for (const c of verdicts) {
          expect(combine([a, b])).toBe(referenceCombine([a, b]));
          expect(combine([a, b, c])).toBe(referenceCombine([a, b, c]));
        }
  });
});

describe('g4c trace endpoints', () => {
  it('T1 joins numeric seq to its own main frame and reports frame id, not its timestamp', () => {
    const { events, expected } = simpleTrace();
    expect(presentedDraws(events)).toEqual(expected);
  });

  it('T1 generated frame durations, ids, generations and reporter states preserve the complete join', () => {
    holds(
      fc.property(
        fc.array(
          fc.record({
            gen: fc.nat({ max: 100 }),
            offset: fc.integer({ min: 0, max: 100 }),
            dur: fc.integer({ min: 101, max: 500 }),
            lag: fc.integer({ min: 1000, max: 5000 }),
            state: fc.constantFrom(
              'STATE_PRESENTED_ALL',
              'STATE_DROPPED',
              'STATE_PRESENTED_PARTIAL',
            ),
          }),
          { minLength: 1, maxLength: 20 },
        ),
        (specs) => {
          const events: TraceEvent[] = [];
          const expected: Draw[] = [];
          specs.forEach((spec, i) => {
            const start = 1000 + i * 10000;
            const seq = 2 + i * 13;
            const n = 50 + i * 7;
            events.push(
              mark(seq, spec.gen, start + spec.offset),
              frame(n, start, spec.dur),
              ...reporter('0x1', n, spec.state, start - 50, start + spec.lag),
            );
            expected.push({
              seq,
              gen: spec.gen,
              mark: start + spec.offset,
              beginFrame: n,
              presented: spec.state === 'STATE_PRESENTED_ALL' ? start + spec.lag : null,
            });
          });
          expect(presentedDraws(events.reverse())).toEqual(expected);
        },
      ),
    );
  });

  it('T1 event array permutations preserve the linkage and numeric seq order', () => {
    const { events, expected } = simpleTrace();
    holds(
      fc.property(shuffle(events), (permuted) => {
        expect(presentedDraws(permuted)).toEqual(expected);
      }),
    );
  });

  it('T1 time translation preserves ids, generations and all relative endpoints', () => {
    holds(
      fc.property(fc.integer({ min: -100000, max: 100000 }), (delta) => {
        const { events, expected } = simpleTrace();
        expect(presentedDraws(translate(events, delta))).toEqual(
          expected.map((draw) => ({
            ...draw,
            mark: draw.mark + delta,
            presented: (draw.presented ?? 0) + delta,
          })),
        );
      }),
    );
  });

  it('T1 own pid/tid containment ignores same-time frames elsewhere and reporter ids are process-local', () => {
    const { events, expected } = simpleTrace();
    const noise: TraceEvent[] = [
      { ...frame(999, 1000, 200), pid: OTHER_PROCESS },
      { ...frame(998, 1000, 200), tid: COMPOSITOR },
      ...reporter('0x1', 67, 'STATE_PRESENTED_ALL', 800, 1300, OTHER_PROCESS),
      ...reporter('0x1', 68, 'STATE_PRESENTED_ALL', 1900, 2300, OTHER_PROCESS),
    ];
    expect(presentedDraws([...events, ...noise])).toEqual(expected);
  });

  it('T1 reused async ids pair FIFO across threads; partial/dropped siblings never present the draw', () => {
    const events = [
      mark(1, 3, 150),
      frame(42, 100, 100),
      mark(2, 3, 350),
      frame(54, 300, 100),
      ...reporter('0xaa', 42, 'STATE_PRESENTED_ALL', 90, 5000),
      ...reporter('0xaa', 54, 'STATE_PRESENTED_ALL', 290, 7000),
      ...reporter('0xbb', 42, 'STATE_PRESENTED_PARTIAL', 90, 180),
      ...reporter('0xbb', 54, 'STATE_DROPPED', 290, 380),
    ];
    holds(
      fc.property(shuffle(events), (permuted) => {
        expect(presentedDraws(permuted)).toEqual([
          { seq: 1, gen: 3, mark: 150, beginFrame: 42, presented: 5000 },
          { seq: 2, gen: 3, mark: 350, beginFrame: 54, presented: 7000 },
        ]);
      }),
    );
  });

  it('T1 containment is closed at both main-frame endpoints', () => {
    for (const ts of [100, 200]) {
      const events = [
        mark(1, 1, ts),
        frame(7, 100, 100),
        ...reporter('0x1', 7, 'STATE_PRESENTED_ALL', 90, 400),
      ];
      expect(presentedDraws(events)).toEqual([
        { seq: 1, gen: 1, mark: ts, beginFrame: 7, presented: 400 },
      ]);
    }
  });

  it('T1 real delayed-draw fixture links to later ALL, not earlier partial/dropped siblings', () => {
    const events = JSON.parse(
      readFileSync(
        new URL('./fixtures/layout-budget/trace-200-trimmed.json', import.meta.url),
        'utf8',
      ),
    ) as TraceEvent[];
    // Each row: seq, draw ts, containing frame N, FIFO ALL end. Fixture retains both processes.
    const rows = [
      [2, 1088518467298, 42, 1088518481981],
      [3, 1088518670567, 54, 1088518681975],
      [4, 1088518873932, 66, 1088518881978],
      [5, 1088519077889, 78, 1088519098645],
      [6, 1088519282849, 90, 1088519298647],
      [7, 1088519486371, 103, 1088519498650],
      [8, 1088519690532, 115, 1088519698651],
    ];
    expect(presentedDraws(events)).toEqual(
      rows.map(([seq, ts, n, end]) => ({
        seq,
        gen: 0,
        mark: ts,
        beginFrame: n,
        presented: end,
      })),
    );
    const moves = eventLatencies(events, 'TOUCH_MOVED');
    for (const row of rows.slice(0, 6))
      expect(moves.some((move) => move.end === row[3])).toBe(true);
  });

  it('T2 partial/dropped-only frames are never-presented draws, and do not vanish from seq order', () => {
    for (const state of ['STATE_PRESENTED_PARTIAL', 'STATE_DROPPED']) {
      const events = [mark(1, 2, 150), frame(8, 100, 100), ...reporter('0x1', 8, state, 90, 180)];
      expect(presentedDraws(events)).toEqual([
        { seq: 1, gen: 2, mark: 150, beginFrame: 8, presented: null },
      ]);
    }
  });

  it('T2 no draw mark refuses by TraceError and names no draw mark', () => {
    expectedError(() => presentedDraws([frame(7, 100, 100)]), 'no draw mark');
  });

  it('T2 a draw in zero main frames refuses with its seq and count', () => {
    expectedError(() => presentedDraws([mark(17, 1, 150)]), 'draw 17 lies in 0 main frames');
  });

  it('T2 a draw in several main frames includes closed-boundary collisions in the refusal', () => {
    const events = [mark(19, 1, 200), frame(1, 100, 100), frame(2, 200, 100)];
    expectedError(() => presentedDraws(events), 'draw 19 lies in 2 main frames');
  });

  it('T2 generated containment multiplicities refuse exactly zero and more than one frame', () => {
    holds(
      fc.property(fc.nat({ max: 8 }), fc.nat({ max: 10000 }), (count, seq) => {
        const frames = Array.from({ length: count }, (_, i) => frame(i + 1, 100, 200));
        const events = [
          mark(seq, 1, 150),
          ...frames,
          ...reporter('0x1', 1, 'STATE_PRESENTED_ALL', 90, 500),
        ];
        if (count === 1)
          expect(presentedDraws(events)).toEqual([
            { seq, gen: 1, mark: 150, beginFrame: 1, presented: 500 },
          ]);
        else
          expectedError(() => presentedDraws(events), `draw ${seq} lies in ${count} main frames`);
      }),
    );
  });

  it('T2 no reporter on the renderer refuses; an other-process reporter cannot rescue it', () => {
    const events = [
      mark(1, 1, 150),
      frame(42, 100, 100),
      ...reporter('0x1', 42, 'STATE_PRESENTED_ALL', 90, 500, OTHER_PROCESS),
    ];
    expectedError(() => presentedDraws(events), 'main frame 42 has no frame reporter');
  });

  it('T2 several ALL reporters for one frame refuse even when their end times agree', () => {
    holds(
      fc.property(fc.integer({ min: 2, max: 6 }), (count) => {
        for (const tied of [false, true]) {
          const events = [
            mark(1, 1, 150),
            frame(42, 100, 100),
            ...Array.from({ length: count }, (_, i) =>
              reporter(`0x${i}`, 42, 'STATE_PRESENTED_ALL', 90 + i, tied ? 500 : 500 + i * 10),
            ).flat(),
          ];
          expectedError(
            () => presentedDraws(events),
            'main frame 42 has several presented reporters',
          );
        }
      }),
    );
  });

  it('T2 several frame sources refuse without mistaking same-source partial siblings for ambiguity', () => {
    holds(
      fc.property(
        fc.uniqueArray(fc.nat({ max: 100000 }), { minLength: 2, maxLength: 5 }),
        (sources) => {
          const events = [
            mark(1, 1, 150),
            frame(42, 100, 100),
            ...sources.flatMap((source, i) =>
              reporter(
                `0x${i}`,
                42,
                i === 0 ? 'STATE_PRESENTED_ALL' : 'STATE_PRESENTED_PARTIAL',
                90 + i,
                500 + i * 10,
                undefined,
                source,
              ),
            ),
          ];
          expectedError(
            () => presentedDraws(events),
            'main frame 42 reporters span several frame sources',
          );
          const sameSource = events.map((event) =>
            event.args?.frame_reporter
              ? {
                  ...event,
                  args: { frame_reporter: { ...event.args.frame_reporter, frame_source: 7 } },
                }
              : event,
          );
          expect(presentedDraws(sameSource)).toEqual([
            { seq: 1, gen: 1, mark: 150, beginFrame: 42, presented: 500 },
          ]);
        },
      ),
    );
  });

  it('T3 clockMap returns the two explicit anchors midpoint and absolute spread in trace microseconds', () => {
    holds(
      fc.property(
        fc.integer({ min: 1000000, max: 1000000000 }),
        fc.integer({ min: 0, max: 100000 }),
        fc.integer({ min: -2000, max: 2000 }),
        (offset, pageQuarterMs, drift) => {
          const pageMs = pageQuarterMs / 4;
          const events = [
            clockAnchor('start', offset + pageMs * 1000, pageMs),
            clockAnchor('end', offset + (pageMs + 100) * 1000 + drift, pageMs + 100),
            mark(1, 1, offset + 1000000),
          ];
          const expected = { offset: offset + drift / 2, spread: Math.abs(drift) };
          expect(clockMap(events)).toEqual(expected);
          expect(clockMap([...events].reverse())).toEqual(expected);
        },
      ),
    );
  });

  it('T3 clock-map names and zero values are exact; trace translation moves offset alone', () => {
    expect(CLOCK_MAP).toEqual(['budget:clock-map:start', 'budget:clock-map:end']);
    const anchors = [clockAnchor('start', 0, 0), clockAnchor('end', 100000, 100)];
    expect(clockMap(anchors)).toEqual({ offset: 0, spread: 0 });
    holds(
      fc.property(fc.integer({ min: -10000000, max: 10000000 }), (delta) => {
        expect(clockMap(translate(anchors, delta))).toEqual({ offset: delta, spread: 0 });
      }),
    );
  });

  it('T3 every missing anchor refuses its exact name instead of accepting another budget mark', () => {
    for (const anchor of ['start', 'end'] as const) {
      const other = anchor === 'start' ? 'end' : 'start';
      expectedError(
        () => clockMap([clockAnchor(other, 100000, 10), mark(1, 1, 150)]),
        `no budget:clock-map:${anchor} mark`,
      );
    }
  });

  it('T3 duplicate anchor counts refuse, even with identical timestamps and values', () => {
    holds(
      fc.property(fc.integer({ min: 2, max: 6 }), (count) => {
        for (const anchor of ['start', 'end'] as const) {
          const other = anchor === 'start' ? 'end' : 'start';
          expectedError(
            () =>
              clockMap([
                ...Array.from({ length: count }, () => clockAnchor(anchor, 100000, 10)),
                clockAnchor(other, 200000, 110),
              ]),
            `${count} budget:clock-map:${anchor} marks`,
          );
        }
      }),
    );
  });

  it('T3 absent or nonfinite startTime refuses each anchor while finite negatives remain valid', () => {
    for (const anchor of ['start', 'end'] as const) {
      const other = anchor === 'start' ? 'end' : 'start';
      for (const bad of [undefined, NaN, Infinity, -Infinity]) {
        const event = clockAnchor(anchor, 100000, 10);
        event.args = bad === undefined ? {} : { data: { startTime: bad } };
        expectedError(
          () => clockMap([event, clockAnchor(other, 200000, 110)]),
          `budget:clock-map:${anchor} carries no startTime`,
        );
      }
    }
    expect(clockMap([clockAnchor('start', 1000, -1), clockAnchor('end', 2000, 0)])).toEqual({
      offset: 2000,
      spread: 0,
    });
  });

  it('T3 anchors in distinct processes refuse independently of renderer draw noise', () => {
    holds(
      fc.property(fc.integer({ min: 1000, max: 1000000 }), (pid) => {
        expectedError(
          () =>
            clockMap([
              clockAnchor('start', 100000, 10),
              clockAnchor('end', 200000, 110, pid),
              mark(1, 1, 150),
            ]),
          'clock-map marks in several processes',
        );
      }),
    );
  });

  it('T3 eventLatencies pair reused ids FIFO per process, select type from begin, and sort by begin', () => {
    const events = [
      mark(1, 1, 150),
      ...latency('0x1', 'TOUCH_MOVED', 100, 500),
      ...latency('0x1', 'TOUCH_RELEASED', 200, 700),
      ...latency('0x1', 'TOUCH_MOVED', 300, 800),
      ...latency('0x1', 'TOUCH_MOVED', 50, 250, OTHER_PROCESS),
      ...reporter('0x1', 9, 'STATE_PRESENTED_ALL', 10, 600),
    ];
    holds(
      fc.property(shuffle(events), (permuted) => {
        expect(eventLatencies(permuted, 'TOUCH_MOVED')).toEqual([
          { begin: 100, end: 500 },
          { begin: 300, end: 800 },
        ]);
        expect(eventLatencies(permuted, 'TOUCH_RELEASED')).toEqual([{ begin: 200, end: 700 }]);
        expect(eventLatencies(permuted, 'WHEEL')).toEqual([]);
      }),
    );
  });

  it('T3 eventLatencies prefer draw pid, fall back to clock-map start, and never use the end anchor', () => {
    const events = [...latency('0x1', 'TOUCH_RELEASED', 100, 900)];
    expect(eventLatencies([...events, clockAnchor('start', 50, 0)], 'TOUCH_RELEASED')).toEqual([
      { begin: 100, end: 900 },
    ]);
    expect(
      eventLatencies(
        [...events, mark(1, 1, 150), clockAnchor('start', 10, 0, OTHER_PROCESS)],
        'TOUCH_RELEASED',
      ),
    ).toEqual([{ begin: 100, end: 900 }]);
    expectedError(() => eventLatencies(events, 'TOUCH_RELEASED'), 'no draw mark');
    expectedError(
      () => eventLatencies([...events, clockAnchor('end', 10, 0)], 'TOUCH_RELEASED'),
      'no draw mark',
    );
  });

  it('T4 firstPresented skips never-presented and other generations, then chooses first numeric seq', () => {
    const draws: Draw[] = [
      { seq: 9, gen: 4, mark: 90, beginFrame: 9, presented: 900 },
      { seq: 2, gen: 3, mark: 20, beginFrame: 2, presented: 200 },
      { seq: 1, gen: 4, mark: 10, beginFrame: 1, presented: null },
      { seq: 3, gen: 4, mark: 30, beginFrame: 3, presented: 1000 },
    ];
    holds(
      fc.property(shuffle(draws), (permuted) => {
        expect(firstPresented(permuted, 4)).toEqual(draws[3]);
      }),
    );
  });

  it('T4 missing and entirely unpresented generations refuse by generation name', () => {
    expectedError(() => firstPresented([], 7), 'generation 7 never presented');
    expectedError(
      () => firstPresented([{ seq: 1, gen: 7, mark: 20, beginFrame: 10, presented: null }], 7),
      'generation 7 never presented',
    );
  });

  it('T4 zero presentation is set, and a skipped draw leaves one interval spanning the gap', () => {
    const zero: Draw = { seq: 0, gen: 0, mark: -1, beginFrame: 1, presented: 0 };
    expect(firstPresented([zero], 0)).toEqual(zero);
    const events = [
      mark(1, 1, 150),
      frame(1, 100, 100),
      ...reporter('0x1', 1, 'STATE_PRESENTED_ALL', 90, 1000),
      mark(2, 1, 350),
      frame(2, 300, 100),
      ...reporter('0x2', 2, 'STATE_DROPPED', 290, 400),
      mark(3, 1, 550),
      frame(3, 500, 100),
      ...reporter('0x3', 3, 'STATE_PRESENTED_ALL', 490, 31000),
    ];
    const presentations = presentedDraws(events).flatMap((draw) =>
      draw.presented === null ? [] : [draw.presented / 1000],
    );
    expect(cadence(presentations, 10)).toEqual({
      intervals: [30],
      p50: 30,
      p95: 30,
      max: 30,
      missed: 2 / 3,
    });
  });
});

const expectWindows = (actual: GestureWindow[], expected: GestureWindow[]) => {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((window, i) => {
    const reference = expected[i];
    if (!reference) throw new Error('window reference missing');
    for (const field of [
      'moves',
      'ticks',
      'draws',
      'presented',
      'unmatched',
      'tail',
      'coreUnmatched',
    ] as const) {
      expect(window[field]).toEqual(reference[field]);
    }
    for (const field of [
      'span',
      'rate',
      'maxGap',
      'initial',
      'recognition',
      'final',
      'freeze',
      'agreement',
      'coreAgreement',
    ] as const) {
      const value = reference[field];
      if (value === null) expect(window[field]).toBeNull();
      else expect(window[field]).toBeCloseTo(value, 9);
    }
  });
};

// Model timelines are authored independently of trace parsing and window extraction.
const twoLegs = () => {
  const draws = [
    makeDraw(1, -1, 11000, 15000),
    makeDraw(2, 0, 15000, 20000),
    makeDraw(3, 1, 24000, 40000),
    makeDraw(4, 1, 45000, 70000),
    makeDraw(5, 1, 80000, 90000),
    makeDraw(6, 1, 100000, 120000),
    makeDraw(7, 1, 130000, 140000),
  ];
  const moves = [
    { begin: 12000, end: 20000 },
    { begin: 25000, end: 40000 },
    { begin: 80000, end: 90000 },
    { begin: 100000, end: 120000 },
  ];
  const events = [
    ...legMarks(0, 10000, 30000),
    ...legMarks(1, 80000, 100000),
    ...draws.flatMap((draw) => drawEvents(draw)),
    ...moves.flatMap((move, i) => latency(`0xm${i}`, 'TOUCH_MOVED', move.begin, move.end)),
  ];
  const owners = new Map<number, number | null>([
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0],
    [5, 1],
    [6, 1],
    [7, 1],
  ]);
  return { draws, moves, events, owners, period: 10 };
};

describe('g4c amended presentation chains', () => {
  it('T5 trial-wide source or layer-tree changes refuse, including absent versus present metadata', () => {
    holds(
      fc.property(fc.integer({ min: 2, max: 10000 }), (other) => {
        const a = makeDraw(2, 1, 1000, 5000);
        const b = makeDraw(10, 1, 2000, 8000);
        for (const field of ['frame_source', 'layer_tree_host_id'] as const) {
          const patch: Partial<Reporter> = { [field]: other };
          const firstPatch: Partial<Reporter> = { [field]: 1 };
          expectedError(
            () => presentedDraws([...drawEvents(a, firstPatch), ...drawEvents(b, patch)]),
            'draws join several frame sources or layer trees',
          );
          expectedError(
            () => presentedDraws([...drawEvents(a, {}, [field]), ...drawEvents(b, patch)]),
            'draws join several frame sources or layer trees',
          );
        }
      }),
    );
  });

  it('T5 all-absent metadata is one legal pair, and foreign-process chains cannot split it', () => {
    const draws = [makeDraw(2, 1, 1000, 5000), makeDraw(10, 1, 2000, 8000)];
    const events = draws.flatMap((draw) =>
      drawEvents(draw, {}, ['frame_source', 'layer_tree_host_id']),
    );
    const noise = reporter(
      '0xalien',
      draws[0]?.beginFrame ?? 0,
      'STATE_PRESENTED_ALL',
      990,
      6000,
      OTHER_PROCESS,
      22,
    );
    expect(presentedDraws([...noise, ...events])).toEqual(draws);
  });

  for (const flag of [
    'has_missing_content',
    'checkerboarded_needs_raster',
    'checkerboarded_needs_record',
  ] as const) {
    it(`T5 presented ${flag} refuses by main-frame name; false remains usable`, () => {
      holds(
        fc.property(fc.nat({ max: 1000 }), (seq) => {
          const draw = makeDraw(seq, 1, 1000, 5000);
          expectedError(
            () => presentedDraws(drawEvents(draw, { [flag]: true })),
            `main frame ${draw.beginFrame} presented with missing content`,
          );
          expect(presentedDraws(drawEvents(draw, { [flag]: false }))).toEqual([draw]);
        }),
      );
    });
  }

  it('T5 bad content on a partial sibling never invalidates a complete presented reporter', () => {
    const draw = makeDraw(1, 1, 1000, 5000);
    const partial = reporter(
      '0xpartial',
      draw.beginFrame,
      'STATE_PRESENTED_PARTIAL',
      990,
      1100,
    ).map((event) =>
      event.args?.frame_reporter
        ? {
            ...event,
            args: {
              frame_reporter: {
                ...event.args.frame_reporter,
                has_missing_content: true,
                checkerboarded_needs_raster: true,
                checkerboarded_needs_record: true,
              },
            },
          }
        : event,
    );
    expect(presentedDraws([...drawEvents(draw), ...partial])).toEqual([draw]);
  });

  it('T5 presentation before its own mark refuses rather than yielding negative latency', () => {
    holds(
      fc.property(fc.integer({ min: 1, max: 9 }), (early) => {
        expectedError(
          () => presentedDraws(drawEvents(makeDraw(7, 1, 1000, 1000 - early))),
          'draw 7 presented before its mark',
        );
      }),
    );
  });

  it('T5 seq order must match mark order even when the event array is shuffled', () => {
    const events = [
      ...drawEvents(makeDraw(2, 1, 2000, 5000)),
      ...drawEvents(makeDraw(10, 1, 1000, 8000)),
    ];
    holds(
      fc.property(shuffle(events), (permuted) => {
        expectedError(() => presentedDraws(permuted), 'draw 2 marked after draw 10');
      }),
    );
  });

  it('T5 remaining presentations cannot go backwards in draw order, across dropped draws too', () => {
    const events = [
      ...drawEvents(makeDraw(2, 1, 1000, 8000)),
      ...drawEvents(makeDraw(5, 1, 1500, null)),
      ...drawEvents(makeDraw(10, 1, 2000, 5000)),
    ];
    holds(
      fc.property(shuffle(events), (permuted) => {
        expectedError(() => presentedDraws(permuted), 'presentations out of order at draw 10');
      }),
    );
  });

  it('T6 FRAME_TOLERANCE is 500us and a 1us vsync split overwrites the earlier generation', () => {
    expect(FRAME_TOLERANCE).toBe(500);
    const draws = [makeDraw(2, 7, 1000, 5000), makeDraw(10, 8, 2000, 5001)];
    const result = presentedDraws(draws.flatMap((draw) => drawEvents(draw)));
    expect(result).toEqual([{ ...draws[0], presented: null }, draws[1]]);
    expectedError(() => firstPresented(result, 7), 'generation 7 never presented');
    expect(firstPresented(result, 8)).toEqual(draws[1]);
  });

  it('T6 same-vsync jitter through either inclusive 500us boundary keeps highest seq, not latest end', () => {
    holds(
      fc.property(fc.integer({ min: -500, max: 500 }), (jitter) => {
        const draws = [makeDraw(2, 7, 1000, 5000), makeDraw(10, 8, 2000, 5000 + jitter)];
        expect(presentedDraws(draws.flatMap((draw) => drawEvents(draw)))).toEqual([
          { ...draws[0], presented: null },
          draws[1],
        ]);
      }),
    );
    for (const jitter of [-500, 0, 500]) {
      const draws = [makeDraw(2, 7, 1000, 5000), makeDraw(10, 8, 2000, 5000 + jitter)];
      expect(presentedDraws(draws.flatMap((draw) => drawEvents(draw)))[0]?.presented).toBeNull();
    }
  });

  it('T6 more than 500us separates frames; groups anchor at earliest time rather than chaining', () => {
    const apart = [makeDraw(2, 1, 100, 1000), makeDraw(10, 2, 200, 1501)];
    expect(presentedDraws(apart.flatMap((draw) => drawEvents(draw)))).toEqual(apart);
    const chain = [
      makeDraw(2, 1, 100, 1000),
      makeDraw(10, 2, 200, 1400),
      makeDraw(11, 3, 300, 1800),
    ];
    expect(presentedDraws(chain.flatMap((draw) => drawEvents(draw)))).toEqual([
      { ...chain[0], presented: null },
      chain[1],
      chain[2],
    ]);
  });

  it('T6 presentation-time grouping then highest-seq selection precedes the backwards check', () => {
    const draws = [
      makeDraw(2, 1, 100, 1400),
      makeDraw(10, 2, 200, 1000),
      makeDraw(11, 3, 300, 1800),
    ];
    holds(
      fc.property(shuffle(draws.flatMap((draw) => drawEvents(draw))), (events) => {
        expect(presentedDraws(events)).toEqual([
          { ...draws[0], presented: null },
          draws[1],
          draws[2],
        ]);
      }),
    );
  });

  it('T6 calibration generation -1 parses as a draw while dropped states stay null', () => {
    const draws = [makeDraw(2, -1, 1000, 5000), makeDraw(10, 3, 2000, null)];
    expect(presentedDraws(draws.flatMap((draw) => drawEvents(draw)))).toEqual(draws);
  });
});

describe('g4c gesture windows', () => {
  it('W1 ownership keeps every new graph state, independently of move agreement or leg marks', () => {
    const { events, owners, period } = twoLegs();
    const windows = gestureWindows(events, 2, { owners, period });
    expectWindows(windows, [
      {
        moves: 2,
        ticks: 2,
        rate: 1000 / 13,
        maxGap: 13,
        span: 13,
        draws: 3,
        presented: [20, 40, 70],
        initial: 8,
        recognition: null,
        final: null,
        freeze: null,
        agreement: 2 / 3,
        unmatched: [4],
        tail: [4],
        coreAgreement: 1,
        coreUnmatched: [],
      },
      {
        moves: 2,
        ticks: 2,
        rate: 50,
        maxGap: 20,
        span: 20,
        draws: 3,
        presented: [90, 120, 140],
        initial: 10,
        recognition: null,
        final: null,
        freeze: null,
        agreement: 2 / 3,
        unmatched: [7],
        tail: [7],
        coreAgreement: 1,
        coreUnmatched: [],
      },
    ]);
    expect(windows.flatMap((window) => cadence(window.presented, period).intervals)).toEqual([
      20, 30, 30, 20,
    ]);
  });

  it('W1 input event permutations preserve ownership windows, reused ids and foreign noise', () => {
    const { events, draws, moves, owners, period } = twoLegs();
    const noise = [
      ...latency('0xm0', 'TOUCH_MOVED', 15000, 25000, OTHER_PROCESS),
      ...latency('0xm0', 'TOUCH_RELEASED', 15000, 25000),
    ];
    const expected = [
      windowOracle(draws, moves, 10000, 30000, 0, owners, period),
      windowOracle(draws, moves, 80000, 100000, 1, owners, period),
    ];
    holds(
      fc.property(shuffle([...events, ...noise]), (permuted) => {
        expectWindows(gestureWindows(permuted, 2, { owners, period }), expected);
      }),
    );
  });

  it('W1 generated timelines differentially grade graph-only owned draws, ticks and tails', () => {
    holds(
      fc.property(
        fc.array(
          fc.record({
            jitter: fc.integer({ min: -600, max: 600 }),
            gen: fc.constantFrom(-1, 0, 2),
            owner: fc.constantFrom(-1, 0, 1, 2),
          }),
          { minLength: 2, maxLength: 12 },
        ),
        fc.integer({ min: 1, max: 30 }),
        (specs, period) => {
          const begin = 1000000;
          const draws = specs.map((spec, i) =>
            makeDraw(i + 1, spec.gen, begin + 9000 + i * 10000, begin + 10000 + i * 10000),
          );
          const moves = specs.map((spec, i) => ({
            begin: begin + 8000 + i * 10000,
            end: begin + 10000 + i * 10000 + spec.jitter,
          }));
          const end = begin + specs.length * 10000;
          draws.push(makeDraw(specs.length + 1, 1, end + 9000, end + 10000));
          const owners = new Map<number, number | null>([[specs.length + 1, 0]]);
          specs.forEach((spec, i) => {
            if (spec.owner >= 0) owners.set(i + 1, spec.owner === 2 ? null : spec.owner);
          });
          const events = [
            ...legMarks(0, begin, end),
            ...draws.flatMap((draw) => drawEvents(draw)),
            ...moves.flatMap((move, i) => latency(`0xm${i}`, 'TOUCH_MOVED', move.begin, move.end)),
          ];
          expectWindows(gestureWindows(events.reverse(), 1, { owners, period }), [
            windowOracle(draws, moves, begin, end, 0, owners, period),
          ]);
        },
      ),
    );
  });

  it('W1 an old leg retains slow and late updates drawn at or after the next leg begins', () => {
    const draws = [
      makeDraw(1, 1, 15000, 70000),
      makeDraw(2, 1, 40000, 90000),
      makeDraw(3, 1, 50000, 110000),
    ];
    const owners = new Map<number, number | null>([
      [1, 0],
      [2, 0],
      [3, 1],
    ]);
    const moves = [
      { begin: 12000, end: 70000 },
      { begin: 45000, end: 110000 },
    ];
    const events = [
      ...legMarks(0, 10000, 30000),
      ...legMarks(1, 40000, 60000),
      ...draws.flatMap((draw) => drawEvents(draw)),
      ...moves.flatMap((move, i) => latency(`0xm${i}`, 'TOUCH_MOVED', move.begin, move.end)),
    ];
    const result = gestureWindows(events, 2, { owners, period: 10 });
    expect(result.map((window) => window.presented)).toEqual([[70, 90], [110]]);
    expect(result.map((window) => window.draws)).toEqual([2, 1]);
    expect(result[0]?.unmatched).toEqual([2]);
    expect(result[1]?.freeze).toBe(65);
  });

  it('W1 null, absent and other-leg owners never enter a leg, even when their frames match its moves', () => {
    const { events, owners, period } = twoLegs();
    const only = new Map<number, number | null>([
      [1, 0],
      [2, null],
      [3, 1],
      [5, 1],
      [6, 1],
    ]);
    const windows = gestureWindows(events, 2, { owners: only, period });
    expect(windows.map(({ presented, freeze }) => ({ presented, freeze }))).toEqual([
      { presented: [], freeze: 18 },
      { presented: [40, 90, 120], freeze: null },
    ]);
    expect(
      gestureWindows(events, 2, { owners: new Map(), period }).map((window) => window.presented),
    ).toEqual([[], []]);
    expect(gestureWindows(events, 2, { owners, period })[0]?.presented).toEqual([20, 40, 70]);
  });

  it('W1 generated owner maps agree with the independent state-update timeline', () => {
    const { events, draws, moves, period } = twoLegs();
    holds(
      fc.property(
        fc.array(fc.constantFrom<number | null | undefined>(0, 1, null, undefined), {
          minLength: 7,
          maxLength: 7,
        }),
        (assigned) => {
          const owners = new Map<number, number | null>();
          assigned.forEach((owner, i) => {
            if (owner !== undefined) owners.set(i + 1, owner);
          });
          expectWindows(gestureWindows(events, 2, { owners, period }), [
            windowOracle(draws, moves, 10000, 30000, 0, owners, period),
            windowOracle(draws, moves, 80000, 100000, 1, owners, period),
          ]);
        },
      ),
    );
  });

  it('W1 leg moves include both boundary begins while outside moves never contribute diagnostics', () => {
    const draw = makeDraw(1, 1, 25000, 40000);
    const moves = [
      { begin: 9999, end: 40000 },
      { begin: 10000, end: 20000 },
      { begin: 30000, end: 35000 },
      { begin: 30001, end: 40000 },
    ];
    const owners = new Map<number, number | null>([[1, 0]]);
    const events = [
      ...legMarks(0, 10000, 30000),
      ...drawEvents(draw),
      ...moves.flatMap((move, i) => latency(`0xm${i}`, 'TOUCH_MOVED', move.begin, move.end)),
    ];
    const window = gestureWindows(events, 1, { owners, period: 10 })[0];
    expect(window?.moves).toBe(2);
    expect(window?.ticks).toBe(2);
    expect(window?.span).toBe(20);
    expect(window?.agreement).toBe(0);
    expect(window?.unmatched).toEqual([1]);
  });

  it('W2 stalls use independent effective times and retain null, absent and zero-valued fields', () => {
    const { events, owners, period } = twoLegs();
    const effective: Effective[] = [
      { first: 14000, last: 26000 },
      { first: 80500, last: 100000 },
    ];
    const result = gestureWindows(events, 2, { owners, period, effective });
    expect(
      result.map(({ initial, recognition, final }) => ({ initial, recognition, final })),
    ).toEqual([
      { initial: 8, recognition: 6, final: 44 },
      { initial: 10, recognition: 9.5, final: 40 },
    ]);
    expect(
      gestureWindows(events, 2, { owners, period }).map(({ recognition, final }) => ({
        recognition,
        final,
      })),
    ).toEqual([
      { recognition: null, final: null },
      { recognition: null, final: null },
    ]);
    expect(
      gestureWindows(events, 2, {
        owners,
        period,
        effective: [{ first: null, last: 26000 }, { first: 80500 }],
      }).map(({ recognition, final }) => ({ recognition, final })),
    ).toEqual([
      { recognition: null, final: 44 },
      { recognition: 9.5, final: null },
    ]);
    expect(
      gestureWindows(events, 2, { owners, period, effective: [null] })[0]?.recognition,
    ).toBeNull();
    expect(
      gestureWindows(events, 2, { owners, period, effective: [{ first: 0, last: 0 }] })[0],
    ).toMatchObject({ recognition: 20, final: 70 });
  });

  it('W2 clock translation preserves all durations, ticks, owners and diagnostics', () => {
    holds(
      fc.property(fc.integer({ min: -5000, max: 5000000 }), (delta) => {
        const { events, draws, moves, owners, period } = twoLegs();
        const effective = [
          { first: 14000, last: 26000 },
          { first: 80500, last: 100000 },
        ];
        const expected = [
          windowOracle(draws, moves, 10000, 30000, 0, owners, period, effective[0]),
          windowOracle(draws, moves, 80000, 100000, 1, owners, period, effective[1]),
        ].map((window) => ({
          ...window,
          presented: window.presented.map((time) => (time * 1000 + delta) / 1000),
        }));
        expectWindows(
          gestureWindows(translate(events, delta), 2, {
            owners,
            period,
            effective: effective.map(({ first, last }) => ({
              first: first + delta,
              last: last + delta,
            })),
          }),
          expected,
        );
      }),
    );
  });

  it('W3 no-move, unowned and one-frame windows keep freeze and null endpoints explicit', () => {
    const draw = makeDraw(1, 1, 15000, 20000);
    const base = [...legMarks(0, 10000, 30000), ...drawEvents(draw)];
    const owners = new Map<number, number | null>();
    const period = 10;
    expectWindows(
      gestureWindows(base, 1, { owners, period, effective: [{ first: 12000, last: 25000 }] }),
      [
        {
          moves: 0,
          ticks: 0,
          rate: null,
          maxGap: null,
          span: 0,
          draws: 0,
          presented: [],
          initial: null,
          recognition: null,
          final: null,
          freeze: null,
          agreement: 0,
          unmatched: [],
          tail: [],
          coreAgreement: null,
          coreUnmatched: [],
        },
      ],
    );
    const events = [...base, ...latency('0xa', 'TOUCH_MOVED', 12000, 25000)];
    expectWindows(
      gestureWindows(events, 1, { owners, period, effective: [{ first: 12000, last: 25000 }] }),
      [
        {
          moves: 1,
          ticks: 1,
          rate: null,
          maxGap: null,
          span: 0,
          draws: 0,
          presented: [],
          initial: null,
          recognition: null,
          final: null,
          freeze: 18,
          agreement: 0,
          unmatched: [],
          tail: [],
          coreAgreement: null,
          coreUnmatched: [],
        },
      ],
    );
    owners.set(1, 0);
    expectWindows(gestureWindows(events, 1, { owners, period }), [
      {
        moves: 1,
        ticks: 1,
        rate: null,
        maxGap: null,
        span: 0,
        draws: 1,
        presented: [20],
        initial: 8,
        recognition: null,
        final: null,
        freeze: 18,
        agreement: 0,
        unmatched: [1],
        tail: [],
        coreAgreement: 0,
        coreUnmatched: [1],
      },
    ]);
  });

  it('W3 tolerance is exactly 500us inclusive and raw agreement uses only the owning leg moves', () => {
    expect(TOLERANCE).toBe(500);
    for (const offset of [-501, -500, 500, 501]) {
      const draws = [makeDraw(1, 1, 15000, 20000), makeDraw(2, 1, 25000, 30000)];
      const owners = new Map<number, number | null>([
        [1, 0],
        [2, 0],
      ]);
      const events = [
        ...legMarks(0, 10000, 40000),
        ...draws.flatMap((draw) => drawEvents(draw)),
        ...latency('0xa', 'TOUCH_MOVED', 12000, 20000),
        ...latency('0xb', 'TOUCH_MOVED', 22000, 30000 + offset),
      ];
      const result = gestureWindows(events, 1, { owners, period: 10 })[0];
      expect(result?.agreement).toBe(Math.abs(offset) <= 500 ? 1 : 0.5);
      expect(result?.unmatched).toEqual(Math.abs(offset) <= 500 ? [] : [2]);
    }
    const { events, owners, period } = twoLegs();
    const withEarlierLegMatch = [...events, ...latency('0xother', 'TOUCH_MOVED', 22000, 140000)];
    expect(gestureWindows(withEarlierLegMatch, 2, { owners, period })[1]?.unmatched).toEqual([7]);
  });

  it('W3 overwrite leaves one frame and freeze extends past the end mark to its owned presentation', () => {
    const draws = [makeDraw(1, 1, 15000, 80000), makeDraw(2, 2, 17000, 80001)];
    const events = [
      ...legMarks(0, 10000, 40000),
      ...draws.flatMap((draw) => drawEvents(draw)),
      ...latency('0xa', 'TOUCH_MOVED', 12000, 80000),
      ...latency('0xb', 'TOUCH_MOVED', 14000, 80001),
    ];
    const result = gestureWindows(events, 1, {
      owners: new Map([
        [1, 0],
        [2, 0],
      ]),
      period: 10,
    })[0];
    expect(result?.presented).toEqual([80.001]);
    expect(result?.draws).toBe(1);
    expect(result?.freeze).toBe(68.001);
    expect(result?.agreement).toBe(1);
  });

  it('W3 missing begin/end marks refuse exact leg names and zero legs produce no windows', () => {
    const { events, owners, period } = twoLegs();
    for (const name of ['budget:leg:0', 'budget:legend:0', 'budget:leg:1', 'budget:legend:1']) {
      expectedError(
        () =>
          gestureWindows(
            events.filter((event) => event.name !== name),
            2,
            { owners, period },
          ),
        `no ${name} mark`,
      );
    }
    expect(gestureWindows(events, 0, { owners, period })).toEqual([]);
  });

  it('W4 pinch fingers share a tick: raw slices double, rate and gaps do not', () => {
    const { events, owners, period } = twoLegs();
    const pinch = [
      ...events,
      ...latency('0xfinger2a', 'TOUCH_MOVED', 12000, 20000),
      ...latency('0xfinger2b', 'TOUCH_MOVED', 25000, 40000),
    ];
    const [pan] = gestureWindows(events, 2, { owners, period });
    const [zoom] = gestureWindows(pinch, 2, { owners, period });
    expect(pan?.moves).toBe(2);
    expect(zoom?.moves).toBe(4);
    expect(zoom).toMatchObject({ ticks: 2, span: 13, rate: 1000 / 13, maxGap: 13 });
  });

  it('W4 generated tick multiplicities leave rate and maximum gap independent of finger count', () => {
    holds(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 50000 }), { minLength: 1, maxLength: 12 }),
        fc.integer({ min: 1, max: 4 }),
        (gaps, fingers) => {
          const begins = [10000];
          for (const gap of gaps) begins.push((begins.at(-1) ?? 0) + gap);
          const last = begins.at(-1) ?? 0;
          const draw = makeDraw(1, 1, last + 1000, last + 5000);
          const moves = begins.flatMap((begin) =>
            Array.from({ length: fingers }, () => ({ begin, end: last + 5000 })),
          );
          const events = [
            ...legMarks(0, 10000, last),
            ...drawEvents(draw),
            ...moves.flatMap((move, i) => latency(`0xm${i}`, 'TOUCH_MOVED', move.begin, move.end)),
          ];
          const result = gestureWindows(events, 1, { owners: new Map([[1, 0]]), period: 10 })[0];
          expect(result?.moves).toBe(begins.length * fingers);
          expect(result?.ticks).toBe(begins.length);
          expect(result?.span).toBe((last - 10000) / 1000);
          expect(result?.rate).toBeCloseTo((gaps.length * 1000000) / (last - 10000), 9);
          expect(result?.maxGap).toBe(Math.max(...gaps) / 1000);
          // c2i G9: distinct-tick gaps of at least one period (10 ms = 10,000 µs here).
          expect(result?.longGaps).toBe(gaps.filter((gap) => gap >= 10000).length);
        },
      ),
    );
  });

  it('W4 c2i G9 longGaps counts a gap of exactly T, never one 1 µs under, and none under two ticks', () => {
    const at = (gaps: number[]) => {
      const begins = [10000];
      for (const gap of gaps) begins.push((begins.at(-1) ?? 0) + gap);
      const last = begins.at(-1) ?? 0;
      const events = [
        ...legMarks(0, 10000, last),
        ...drawEvents(makeDraw(1, 1, last + 1000, last + 5000)),
        ...begins.flatMap((begin, i) => latency(`0xg${i}`, 'TOUCH_MOVED', begin, last + 5000)),
      ];
      return gestureWindows(events, 1, { owners: new Map([[1, 0]]), period: 10 })[0]?.longGaps;
    };
    expect(at([10000, 9999, 10001, 4000])).toBe(2);
    expect(at([])).toBe(0);
  });

  it('W5 tail excludes exactly T but includes T plus 1us, using latest move END not begin', () => {
    const owners = new Map<number, number | null>([[1, 0]]);
    for (const extra of [0, 1]) {
      const draw = makeDraw(1, 1, 25000, 40000 + extra);
      const moves = [
        { begin: 12000, end: 30000 },
        { begin: 22000, end: 25000 },
      ];
      const events = [
        ...legMarks(0, 10000, 30000),
        ...drawEvents(draw),
        ...moves.flatMap((move, i) => latency(`0xm${i}`, 'TOUCH_MOVED', move.begin, move.end)),
      ];
      const result = gestureWindows(events, 1, { owners, period: 10 })[0];
      expect(result?.tail).toEqual(extra ? [1] : []);
      expect(result?.agreement).toBe(0);
      expect(result?.unmatched).toEqual([1]);
      expect(result?.coreAgreement).toBe(extra ? null : 0);
      expect(result?.coreUnmatched).toEqual(extra ? [] : [1]);
    }
  });

  it('W5 core diagnostics omit only tail frames while raw agreement retains every owned frame', () => {
    const draws = [
      makeDraw(1, 1, 15000, 20000),
      makeDraw(2, 1, 25000, 30000),
      makeDraw(3, 1, 35000, 45000),
    ];
    const events = [
      ...legMarks(0, 10000, 40000),
      ...draws.flatMap((draw) => drawEvents(draw)),
      ...latency('0xm', 'TOUCH_MOVED', 12000, 20000),
    ];
    const result = gestureWindows(events, 1, {
      owners: new Map([
        [1, 0],
        [2, 0],
        [3, 0],
      ]),
      period: 10,
    })[0];
    expect(result).toMatchObject({
      draws: 3,
      agreement: 1 / 3,
      unmatched: [2, 3],
      tail: [3],
      coreAgreement: 0.5,
      coreUnmatched: [2],
      presented: [20, 30, 45],
    });
  });
});
