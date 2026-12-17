import { describe, expect, it } from 'vitest';
import { generatorFault, legFault } from '../tools/layout-budget/input.mjs';

// tester-18's blind input cases (c2m, blind from `## Interface`); its M15 pool cases retired with M15 at c2i
// (`.agent/contracts/c2i.md` G5), its per-leg cases kept.

const period = 16.66699981689453;
const window = (moves: number, ticks: number, span: number, rate: number, maxGap: number) => ({
  moves,
  ticks,
  span,
  rate,
  maxGap,
});
const lockOut = window(64, 64, 522.588, 120.554, 13);
const lockIn = window(60, 60, 484.172, 121.858, 13);
const lateZoom = [
  window(63, 63, 516.844, 119.9588, 13.477),
  window(57, 57, 527.118, 106.2381, 18.444),
];
const candidate = window(60, 60, 500, 120, 10);

describe('T5 individual legs', () => {
  it.each([0, -1, NaN])('an invalid rate %s is refused', (rate) => {
    expect(generatorFault({ ...candidate, rate }, period)).not.toBeNull();
  });
  it('per-leg predicate order and moves/span refusal texts', () => {
    expect(legFault({ ...candidate, ticks: 1, moves: 20, span: 200 }, lockIn, period, 3)).toBe(
      'leg 3 1 generated ticks',
    );
    expect(legFault({ ...candidate, moves: 20, span: 200 }, lockIn, period, 3)).toBe(
      '20 generated moves for 60',
    );
    expect(legFault({ ...candidate, span: 200 }, lockIn, period, 3)).toBe(
      'leg 3 generated over 200 ms for 484',
    );
  });
  it('g4 Input: inclusive generator and span/moves boundaries', () => {
    const t = 20;
    const want = window(100, 51, 500, 100, 10);
    const leg = window(90, 2, 450, 90, 40);
    expect(legFault(leg, want, t, 0)).toBeNull();
    expect(legFault({ ...leg, moves: 89 }, want, t, 0)).not.toBeNull();
    expect(legFault({ ...leg, span: 449 }, want, t, 0)).not.toBeNull();
    expect(generatorFault({ ...leg, rate: 89.999 }, t)).not.toBeNull();
    expect(generatorFault({ ...leg, maxGap: 40.001 }, t)).not.toBeNull();
  });
});

describe('T6 recorded zoom legs', () => {
  it('the recorded sigma late zoom leg is refused by the per-leg rate bar', () => {
    const slow = lateZoom[1];
    if (!slow) throw new Error('missing leg');
    expect(legFault(slow, lockOut, period, 4)).toBe('leg 4 generated 106.2 ticks/s < 108.0');
  });
  it.each([
    ['one long gap', { maxGap: 2 * period + 0.01 }],
    ['one truncated leg', { span: 0.9 * lockOut.span - 0.01 }],
    ['one zero span', { span: 0 }],
    ['one missing tick pair', { ticks: 1 }],
  ] as const)('refuses %s', (_name, invalid) => {
    const leg = lateZoom[0];
    if (!leg) throw new Error('missing leg');
    expect(legFault(leg, lockOut, period, 0)).toBeNull();
    expect(legFault({ ...leg, ...invalid }, lockOut, period, 0)).not.toBeNull();
  });
});
