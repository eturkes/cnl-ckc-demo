import { describe, expect, it } from 'vitest';
import { generatorFault, legFault, type Input } from '../tools/layout-budget/input.mjs';

// g4.md Input (scientist-2 r5 E3): the generator checks per leg, on every run of both hosts. c2i (.agent/contracts/c2i.md)
// G5 retired c2m M15's pooled zoom reading and M16's repeated lock with Chrome's skipped ticks; G11 refuses a period that
// is not a positive finite number.

const T = 16.66699981689453;
const leg = (moves: number, span: number, rate: number, maxGap: number): Input => ({
  moves,
  ticks: moves,
  span,
  rate,
  maxGap,
});
/** The lock of the Mac session that logged WITNESS (`.scratch/g4c/c2m/legs.jsonl`, legs1). */
const OUT = leg(64, 522.588, 120.55385887161589, 12.2);
const IN = leg(60, 484.172, 121.85752170716192, 12.2);
const ZOOM = [...Array.from({ length: 6 }, () => OUT), ...Array.from({ length: 6 }, () => IN)];
/** A real `path:sigma` late-final run on the M3 (legs1, session 1): leg 4 is the refusal that ended it. */
const WITNESS = [
  leg(63, 516.844, 119.9588, 13.477),
  leg(65, 526.306, 121.6023, 12.202),
  leg(65, 527.003, 121.4414, 12.15),
  leg(63, 516.989, 119.9252, 12.139),
  leg(57, 527.118, 106.2381, 18.444),
  leg(64, 525.627, 119.8569, 12.225),
  leg(60, 487.947, 120.9148, 12.226),
  leg(60, 489.6, 120.5065, 12.277),
  leg(54, 489.783, 108.2112, 18.535),
  leg(59, 487.701, 118.9253, 15.281),
  leg(60, 486.289, 121.327, 12.403),
  leg(60, 487.013, 121.1467, 12.386),
];
const perLeg = (windows: readonly Input[], expected: readonly Input[]) =>
  windows.map((w, i) => legFault(w, expected[i] as Input, T, i)).find((f) => f !== null) ?? null;
/** The retired option bags, passed as a caller of the c2m interface would: no option may lift a bar now. */
const looseGenerator = generatorFault as unknown as (...args: unknown[]) => string | null;
const looseLeg = legFault as unknown as (...args: unknown[]) => string | null;

describe('g4.md Input per leg (unchanged)', () => {
  it('reads the generator floor, the move count and the span in order, by the original texts', () => {
    expect(generatorFault({ ticks: 1, rate: null, maxGap: null }, T)).toBe('1 generated ticks');
    expect(generatorFault(leg(57, 527.118, 106.2381, 18.444), T)).toBe(
      'generated 106.2 ticks/s < 108.0',
    );
    expect(generatorFault(leg(64, 520, 120, 40), T)).toBe('a 40.0 ms generator gap > 33.3');
    expect(generatorFault(leg(64, 520, 120, 12), T)).toBeNull();
    expect(legFault(leg(57, 527.118, 106.2381, 18.444), OUT, T, 4)).toBe(
      'leg 4 generated 106.2 ticks/s < 108.0',
    );
    expect(legFault(leg(57, 527, 110, 12), OUT, T, 4)).toBe('57 generated moves for 64');
    expect(legFault(leg(64, 400, 120, 12), OUT, T, 2)).toBe('leg 2 generated over 400 ms for 523');
  });
  it('the per-leg reading refuses the Mac witness run at its leg 4', () => {
    expect(perLeg(WITNESS, ZOOM)).toBe('leg 4 generated 106.2 ticks/s < 108.0');
  });
});

describe('c2i G5 M15 + M16 retired', () => {
  it('the module exports the per-leg checks alone: no pool, no policy, no repeated lock', async () => {
    expect(Object.keys(await import('../tools/layout-budget/input.mjs')).sort()).toEqual([
      'generatorFault',
      'legFault',
    ]);
  });
  it("no option lifts the rate or move bar: M15's admitted Mac witness leg stays refused", () => {
    const slow = WITNESS[4] as Input;
    expect(looseGenerator(slow, T, { rate: false })).toBe('generated 106.2 ticks/s < 108.0');
    expect(looseLeg(slow, OUT, T, 4, { pooled: true })).toBe(
      'leg 4 generated 106.2 ticks/s < 108.0',
    );
    expect(looseLeg(leg(57, 527, 110, 12), OUT, T, 4, { pooled: true })).toBe(
      '57 generated moves for 64',
    );
    expect(WITNESS.map((w, i) => looseLeg(w, ZOOM[i], T, i, { pooled: true }))).toEqual(
      WITNESS.map((w, i) => legFault(w, ZOOM[i] as Input, T, i)),
    );
  });
});

describe('c2i G11 the period guard', () => {
  it.each([Number.NaN, 0, -T, Number.POSITIVE_INFINITY])(
    'refuses a period of %s ms by name, before any bar reads it',
    (period) => {
      const text = `period ${String(period)} ms: not a positive finite number`;
      expect(generatorFault(leg(64, 520, 120, 12), period)).toBe(text);
      expect(generatorFault({ ticks: 1, rate: null, maxGap: null }, period)).toBe(text);
      expect(legFault(leg(64, 520, 120, 12), OUT, period, 3)).toBe(`leg 3 ${text}`);
    },
  );
  it('reads a NaN rate or gap as a fault, never as a pass', () => {
    expect(generatorFault({ ticks: 5, rate: Number.NaN, maxGap: 12 }, T)).toBe(
      'generated NaN ticks/s < 108.0',
    );
    expect(generatorFault({ ticks: 5, rate: 120, maxGap: Number.NaN }, T)).toBe(
      'a NaN ms generator gap > 33.3',
    );
  });
  it('reads the smallest positive period through the bars', () => {
    expect(generatorFault(leg(64, 520, 120, 12), Number.MIN_VALUE)).toMatch(/^generated /u);
  });
});
