import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  generatorFault,
  inputPolicy,
  legFault,
  poolsFault,
} from '../tools/layout-budget/input.mjs';
import { holds } from './support/property';

const period = 16.66699981689453;
const minimumRate = 1800 / period;
const window = (moves: number, ticks: number, span: number, rate: number, maxGap: number) => ({
  moves,
  ticks,
  span,
  rate,
  maxGap,
});
const lockOut = { moves: 64, span: 522.588, rate: 120.554 };
const lockIn = { moves: 60, span: 484.172, rate: 121.858 };
const locked = Array.from({ length: 12 }, (_, i) => (i < 6 ? lockOut : lockIn));
const lateZoom = [
  window(63, 63, 516.844, 119.9588, 13.477),
  window(65, 65, 526.306, 121.6023, 12.202),
  window(65, 65, 527.003, 121.4414, 12.15),
  window(63, 63, 516.989, 119.9252, 12.139),
  window(57, 57, 527.118, 106.2381, 18.444),
  window(64, 64, 525.627, 119.8569, 12.225),
  window(60, 60, 487.947, 120.9148, 12.226),
  window(60, 60, 489.6, 120.5065, 12.277),
  window(54, 54, 489.783, 108.2112, 18.535),
  window(59, 59, 487.701, 118.9253, 15.281),
  window(60, 60, 486.289, 121.327, 12.403),
  window(60, 60, 487.013, 121.1467, 12.386),
];
const candidate = window(60, 60, 500, 120, 10);

// The gate's per-leg pass precedes pooling, including for short spans and long gaps.
const zoomFault = (legs: typeof lateZoom, expected = locked, t = period) => {
  for (const [i, leg] of legs.entries()) {
    const want = expected[i];
    if (!want) throw new Error('leg fixture has no lock');
    const fault = legFault(leg, want, t, i, { pooled: true });
    if (fault !== null) return fault;
  }
  return poolsFault(legs, expected, t);
};

describe('T5 input route and individual legs', () => {
  it.each(['linux', 'darwin'] as const)('M15 %s pools C2 zoom alone', (platform) => {
    for (const c2 of [true, false]) {
      for (const scenario of ['pan', 'zoom'] as const) {
        const expected = platform === 'darwin' && c2 && scenario === 'zoom' ? 'pooled' : 'per-leg';
        expect(inputPolicy({ platform, c2, scenario })).toBe(expected);
      }
    }
  });
  it('M15 disable only rate while pooling, never the tick and gap guards', () => {
    const slow = window(55, 55, 525, 102, 12);
    expect(generatorFault(slow, period, { rate: true })).toBe('generated 102.0 ticks/s < 108.0');
    expect(generatorFault(slow, period, { rate: false })).toBeNull();
    expect(generatorFault({ ...slow, ticks: 1 }, period, { rate: false })).toBe(
      '1 generated ticks',
    );
    expect(generatorFault({ ...slow, maxGap: 40 }, period, { rate: false })).toBe(
      'a 40.0 ms generator gap > 33.3',
    );
  });
  it.each([0, -1, NaN, Infinity])('M15 invalid rate %s cannot enter a pool', (rate) => {
    expect(generatorFault({ ...candidate, rate }, period, { rate: false })).not.toBeNull();
  });
  it('M15 preserves per-leg predicate order and moves/span refusal texts', () => {
    expect(
      legFault({ ...candidate, ticks: 1, moves: 20, span: 200 }, lockIn, period, 3, {
        pooled: false,
      }),
    ).toBe('leg 3 1 generated ticks');
    expect(
      legFault({ ...candidate, moves: 20, span: 200 }, lockIn, period, 3, { pooled: false }),
    ).toBe('20 generated moves for 60');
    expect(
      legFault({ ...candidate, moves: 20, span: 200 }, lockIn, period, 3, { pooled: true }),
    ).toBe('leg 3 generated over 200 ms for 484');
  });
  it('M15 and g4 Input: inclusive generator and span/moves boundaries', () => {
    const t = 20;
    const want = { moves: 100, span: 500, rate: 100 };
    const leg = window(90, 2, 450, 90, 40);
    expect(legFault(leg, want, t, 0, { pooled: false })).toBeNull();
    expect(legFault({ ...leg, moves: 89 }, want, t, 0, { pooled: false })).not.toBeNull();
    expect(legFault({ ...leg, span: 449 }, want, t, 0, { pooled: true })).not.toBeNull();
    expect(generatorFault({ ...leg, rate: 89.999 }, t, { rate: true })).not.toBeNull();
    expect(generatorFault({ ...leg, maxGap: 40.001 }, t, { rate: false })).not.toBeNull();
  });
});

describe('T6 pooled zoom path', () => {
  it('M15 recorded sigma late zoom passes pooled but fails the original per-leg rate bar', () => {
    expect(zoomFault(lateZoom)).toBeNull();
    const slow = lateZoom[4];
    if (!slow) throw new Error('missing leg 4');
    expect(legFault(slow, lockOut, period, 4, { pooled: false })).toBe(
      'leg 4 generated 106.2 ticks/s < 108.0',
    );
  });
  it.each([
    ['sustained rate shortfall in one direction', { rate: 102 }, null],
    ['cross-direction rate masking', { rate: 96 }, { rate: 150 }],
    ['cross-direction moves masking', { moves: 47 }, { moves: 78 }],
  ] as const)('M15 refuses %s', (_name, out, inward) => {
    const legs = Array.from({ length: 12 }, (_, i) => ({
      ...candidate,
      ...(i < 6 ? out : inward),
    }));
    expect(poolsFault(legs, locked, period)).not.toBeNull();
  });
  it.each([
    ['one long gap', { maxGap: 2 * period + 0.01 }],
    ['one truncated leg', { span: 0.9 * lockOut.span - 0.01 }],
    ['one zero span', { span: 0 }],
    ['one missing tick pair', { ticks: 1 }],
  ] as const)('M15 a legal pool cannot hide %s', (_name, invalid) => {
    const legs = lateZoom.map((leg, i) => (i === 0 ? { ...leg, ...invalid } : leg));
    expect(zoomFault(legs)).not.toBeNull();
  });
  it('M15 pool exactly on both inclusive bars passes', () => {
    const want = { moves: 100, span: 500, rate: 100 };
    const legs = [window(88, 43, 500, 90, 18), window(92, 43, 500, 90, 18)];
    expect(poolsFault(legs, [want, want], 20)).toBeNull();
    expect(poolsFault([{ ...legs[0]!, moves: 87 }, legs[1]!], [want, want], 20)).not.toBeNull();
  });
  it('M15 matches an independent temporal exposure oracle with interleaved directions', () => {
    // Generate each leg from elapsed generator time and transitions. The public
    // rate is reconstructed from those; the oracle sums the original exposures.
    const sample = fc.record({
      time: fc.integer({ min: 490, max: 530 }),
      steps: fc.integer({ min: 40, max: 80 }),
      moves: fc.integer({ min: 47, max: 70 }),
    });
    const direction = fc.array(sample, { minLength: 6, maxLength: 6 });
    holds(
      fc.property(direction, direction, (out, inward) => {
        const outputs = [out, inward];
        const locks = [lockOut, lockIn];
        const legs = out.flatMap((a, i) => {
          const b = inward[i];
          if (!b) throw new Error('direction length mismatch');
          return [a, b].map(({ moves, steps, time }) =>
            window(moves, steps + 1, time, (1000 * steps) / time, 20),
          );
        });
        const admitted = outputs.every((samples, i) => {
          const sum = (key: keyof (typeof samples)[number]) =>
            samples.reduce((n, s) => n + s[key], 0);
          return (
            1000 * sum('steps') >= minimumRate * sum('time') &&
            sum('moves') >= 0.9 * samples.length * (locks[i]?.moves ?? Infinity)
          );
        });
        const actual = poolsFault(
          legs,
          out.flatMap(() => locks),
          period,
        );
        expect(actual === null).toBe(admitted);
      }),
    );
  });
});
