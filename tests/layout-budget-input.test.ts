import { describe, expect, it } from 'vitest';
import {
  generatorFault,
  inputPolicy,
  legFault,
  poolsFault,
  firstLock,
  LOCK_TRIES,
  type Input,
} from '../tools/layout-budget/input.mjs';

// g4.md Input (scientist-2 r5 E3) and c2m (.agent/contracts/c2m.md) M15: the generator checks per leg, and on a darwin
// C2 path zoom run the rate and move-count bars pooled per run and direction, every other leg check kept.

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
const perLeg = (windows: readonly Input[], expected: readonly Input[], pooled = false) =>
  windows
    .map((w, i) => legFault(w, expected[i] as Input, T, i, { pooled }))
    .find((f) => f !== null) ?? null;
const withLeg = (i: number, w: Input) => WITNESS.map((x, k) => (k === i ? w : x));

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
  it('the original per-leg reading refuses the Mac witness run at its leg 4 (the grader-change evidence)', () => {
    expect(perLeg(WITNESS, ZOOM)).toBe('leg 4 generated 106.2 ticks/s < 108.0');
  });
});

describe('c2m M15 pooled per run and direction', () => {
  it('admits the Mac witness run: each leg pooled passes, each direction pools above both bars', () => {
    expect(perLeg(WITNESS, ZOOM, true)).toBeNull();
    expect(poolsFault(WITNESS, ZOOM, T)).toBeNull();
  });
  it('keeps every leg guard but the two pooled bars', () => {
    expect(perLeg(withLeg(4, leg(57, 527, 106, 40)), ZOOM, true)).toBe(
      'leg 4 a 40.0 ms generator gap > 33.3',
    );
    expect(perLeg(withLeg(4, leg(57, 400, 106, 18)), ZOOM, true)).toBe(
      'leg 4 generated over 400 ms for 523',
    );
    expect(
      perLeg(withLeg(4, { ticks: 1, moves: 1, span: 0, rate: null, maxGap: null }), ZOOM, true),
    ).toBe('leg 4 1 generated ticks');
    expect(perLeg(withLeg(4, leg(57, 527, Number.NaN, 18)), ZOOM, true)).toBe(
      'leg 4 generated NaN ticks/s',
    );
    expect(perLeg(withLeg(4, leg(57, 527, 0, 18)), ZOOM, true)).toBe('leg 4 generated 0 ticks/s');
  });
  it('refuses a direction whose pool runs short of the rate or of the moves', () => {
    const slow = WITNESS.map((w, i) => (i < 6 ? leg(56, 523, 100, 18) : w));
    expect(poolsFault(slow, ZOOM, T)).toBe(
      'legs 0, 1, 2, 3, 4, 5 generated 100.0 ticks/s pooled < 108.0',
    );
    const sparse = WITNESS.map((w, i) => (i >= 6 ? leg(50, 486, 110, 18) : w));
    expect(poolsFault(sparse, ZOOM, T)).toBe(
      'legs 6, 7, 8, 9, 10, 11 generated 300 moves pooled for 360',
    );
  });
  it('pools each direction apart: a fast direction never covers a slow one', () => {
    const mixed = [
      ...Array.from({ length: 6 }, () => leg(60, 523, 100, 18)),
      ...Array.from({ length: 6 }, () => leg(70, 484, 140, 9)),
    ];
    expect(poolsFault(mixed, ZOOM, T)).toBe(
      'legs 0, 1, 2, 3, 4, 5 generated 100.0 ticks/s pooled < 108.0',
    );
  });
  it('pools distinct-tick intervals over the legs own spans, not leg means', () => {
    // 11 intervals at 100 Hz + 99 at 125 Hz: 110 intervals over 0.902 s → 121.95 Hz; a mean of rates would read 112.5.
    const out = leg(12, 523, 100, 12);
    const wide = leg(100, 523, 125, 12);
    const run = [out, wide, ...WITNESS.slice(2)];
    expect(poolsFault(run, ZOOM, T)).toBeNull();
    const short = [leg(12, 523, 100, 12), leg(12, 523, 125, 12), ...WITNESS.slice(2)];
    expect(poolsFault(short, ZOOM, T)).toMatch(
      /^legs 0, 1, 2, 3, 4, 5 generated \d+ moves pooled for 384$/u,
    );
  });
  it('names the lost guarantee: one slow leg passes while its direction pools above both bars', () => {
    const one = withLeg(0, leg(58, 523, 87.5, 18));
    expect(perLeg(one, ZOOM)).toBe('leg 0 generated 87.5 ticks/s < 108.0');
    expect(poolsFault(one, ZOOM, T)).toBeNull();
  });
  it('reads a run of the wrong shape or a leg with no rate as a fault, never a pass', () => {
    expect(poolsFault(WITNESS.slice(1), ZOOM, T)).toBe('11 windows for 12');
    expect(poolsFault([], [], T)).toBe('0 windows for 0');
    expect(poolsFault(withLeg(3, leg(63, 517, Number.NaN, 12)), ZOOM, T)).toBe(
      'leg 3 has no rate to pool',
    );
  });
});

describe('c2m M15 scope', () => {
  it('pools on a darwin C2 path zoom run alone', () => {
    expect(inputPolicy({ platform: 'darwin', c2: true, scenario: 'zoom' })).toBe('pooled');
    expect(inputPolicy({ platform: 'darwin', c2: true, scenario: 'pan' })).toBe('per-leg');
    expect(inputPolicy({ platform: 'darwin', c2: false, scenario: 'zoom' })).toBe('per-leg');
    expect(inputPolicy({ platform: 'linux', c2: true, scenario: 'zoom' })).toBe('per-leg');
    expect(inputPolicy({ platform: 'linux', c2: false, scenario: 'pan' })).toBe('per-leg');
  });
});

describe('c2m M15 survivor cases (consultant-25 rulings I006, I008, I009)', () => {
  // T = 20 ms: the pooled bar is 0.9 · 2000 / 20 = 90 ticks/s; both legs share one locked record (one direction).
  const lock = { moves: 2, ticks: 2, span: 10, rate: 100, maxGap: 10 };
  const two = (rate: number): Input => ({ moves: 2, ticks: 2, span: 10, rate, maxGap: 10 });
  it('I006: pools legs of exactly two distinct ticks', () => {
    expect(poolsFault([two(100), two(100)], [lock, lock], 20)).toBeNull();
  });
  it('I008: refuses a leg whose rate is not finite rather than pooling it', () => {
    expect(poolsFault([two(50), two(Number.POSITIVE_INFINITY)], [lock, lock], 20)).not.toBeNull();
  });
  it('I009: refuses a leg whose rate is negative rather than pooling it', () => {
    expect(poolsFault([two(100), two(-300)], [lock, lock], 20)).not.toBeNull();
  });
});

describe('c2m M16 the C2 lock measured again on macOS', () => {
  const run = async (tries: number, results: (string | null)[]) => {
    let calls = 0;
    const refused: [number, number][] = [];
    const r = await firstLock(
      tries,
      () => Promise.resolve(results[calls++] ?? null),
      (t, n) => refused.push([t, n]),
    );
    return { r, calls, refused };
  };
  it('takes up to four measurements on macOS and one on Linux', () => {
    expect(LOCK_TRIES).toEqual({ linux: 1, darwin: 4 });
  });
  it('keeps the first clean measurement, each refused one reported', async () => {
    expect(await run(4, [null, null, 'S', 'T'])).toEqual({
      r: { value: 'S', tries: 3 },
      calls: 3,
      refused: [
        [1, 4],
        [2, 4],
      ],
    });
    expect(await run(4, ['S'])).toEqual({ r: { value: 'S', tries: 1 }, calls: 1, refused: [] });
  });
  it('refuses after the last refused measurement, never measuring past it', async () => {
    expect(await run(4, [null, null, null, null, 'S'])).toEqual({
      r: { value: null, tries: 4 },
      calls: 4,
      refused: [
        [1, 4],
        [2, 4],
        [3, 4],
        [4, 4],
      ],
    });
    expect(await run(1, [null, 'S'])).toEqual({
      r: { value: null, tries: 1 },
      calls: 1,
      refused: [[1, 1]],
    });
  });
  it('refuses a count of measurements that is not a positive integer', async () => {
    for (const tries of [0, -1, 1.5, Number.NaN])
      await expect(run(tries, ['S']), String(tries)).rejects.toThrow(TypeError);
  });
});
