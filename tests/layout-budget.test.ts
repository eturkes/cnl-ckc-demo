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
  clockOffset,
  eventLatencies,
  firstPresented,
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
  sync,
  translate,
} from './support/layout-budget-traces';
import type { Draw, TraceEvent } from './support/layout-budget-traces';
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
        const first = clusterBootstrap(runs, mean, { resamples: 101, seed });
        Math.random();
        const second = clusterBootstrap(runs, mean, { resamples: 101, seed });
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
          { resamples: 37, seed },
        );
        expect(pooledInputs).toHaveLength(37);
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
          { resamples: 53, seed, confidence: c },
        );
        expect(statistics).toHaveLength(53);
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
          resamples: 19,
          seed: 77,
        });
        expect(result).toEqual({ lower: expected, upper: expected });
        const one = clusterBootstrap([xs], mean, { resamples: 19, seed: 22 });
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
      ...reporter('0xaa', 42, 'STATE_PRESENTED_ALL', 90, 500),
      ...reporter('0xaa', 54, 'STATE_PRESENTED_ALL', 290, 700),
      ...reporter('0xbb', 42, 'STATE_PRESENTED_PARTIAL', 90, 180),
      ...reporter('0xbb', 54, 'STATE_DROPPED', 290, 380),
    ];
    holds(
      fc.property(shuffle(events), (permuted) => {
        expect(presentedDraws(permuted)).toEqual([
          { seq: 1, gen: 3, mark: 150, beginFrame: 42, presented: 500 },
          { seq: 2, gen: 3, mark: 350, beginFrame: 54, presented: 700 },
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

  it('T3 clockOffset uses earliest sync startTime in ms to map the trace clock in microseconds', () => {
    holds(
      fc.property(
        fc.integer({ min: 1000000, max: 1000000000 }),
        fc.integer({ min: 1, max: 100000 }),
        (traceUs, pageQuarterMs) => {
          const pageMs = pageQuarterMs / 4;
          const events = [sync(traceUs + 100, pageMs + 10), sync(traceUs, pageMs)];
          expect(clockOffset(events)).toBe(traceUs - pageMs * 1000);
          expect(clockOffset([...events].reverse())).toBe(traceUs - pageMs * 1000);
        },
      ),
    );
  });

  it('T3 missing sync refuses with TraceError no sync mark', () => {
    expectedError(() => clockOffset([mark(1, 1, 150)]), 'no sync mark');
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

  it('T3 eventLatencies choose draw pid before sync pid, use sync without draws, and refuse without either', () => {
    const events = [...latency('0x1', 'TOUCH_RELEASED', 100, 900)];
    expect(eventLatencies([...events, sync(50, 0)], 'TOUCH_RELEASED')).toEqual([
      { begin: 100, end: 900 },
    ]);
    expect(
      eventLatencies([...events, mark(1, 1, 150), sync(10, 0, OTHER_PROCESS)], 'TOUCH_RELEASED'),
    ).toEqual([{ begin: 100, end: 900 }]);
    expectedError(() => eventLatencies(events, 'TOUCH_RELEASED'), 'no draw mark');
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
