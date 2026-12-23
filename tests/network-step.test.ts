// U7's reader (`tools/network-step/grade.mjs`, `.agent/contracts/g4d.md` `### U7 as graded`): a run counts once it is
// whole, a control once its own plant and nothing else fails its readings, and each reading is the run's own order statistic.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  FOCI,
  MOVES,
  controlFaults,
  grade,
  incomplete,
  quantile,
  quarterOf,
} from '../tools/network-step/grade.mjs';
import { holds } from './support/property.ts';

type Drive = Parameters<typeof incomplete>[0];
type Frame = Drive['frames'][number];

/** The contract's sweep: 125 steps, cut into quarters of 32, 31, 31 and 31. */
const STEPS = 125;
const SIZES = [32, 31, 31, 31];
const REFRESH = 1000 / 60;
const FIVE = { rounds: 5, foci: FOCI, styled: true };

interface Cost {
  readonly rebuild?: number;
  readonly rest?: number;
}

/** A run as the contract drives it, each frame at its phase's cost, 1 ms of rebuild and 1 ms of the rest unless said. */
const drive = (
  { rounds, foci, styled }: typeof FIVE,
  cost: (phase: string, nth: number) => Cost = () => ({}),
): Drive => {
  const frames: Frame[] = [];
  const nth = new Map<string, number>();
  let clock = 0;
  const frame = (phase: string, round: number, motion = { gen: 0, p: 1, route: 'gl' }) => {
    const n = nth.get(phase) ?? 0;
    nth.set(phase, n + 1);
    const { rebuild = 1, rest = 1 } = cost(phase, n);
    const at = clock;
    const gl = at + rebuild;
    const sent = gl + rest / 2;
    const end = gl + rest;
    clock = end + 1;
    frames.push({ phase, round, at, gl, sent, end, bytes: 1, vertices: 3, spins: [], motion });
  };
  const quarters = SIZES.flatMap((size, q) => Array.from({ length: size }, () => q + 1));
  for (let round = 1; round <= rounds; round++)
    for (const focus of foci) {
      frame('reset', round);
      for (const q of quarters) frame(`zoom ${focus} in Q${String(q)}`, round);
      for (const q of [...quarters].reverse()) frame(`zoom ${focus} out Q${String(q)}`, round);
    }
  const moves: Drive['moves'] = [];
  for (let round = 1; styled && round <= rounds; round++) {
    for (let i = 0; i < 3; i++)
      for (const phase of [
        'reset',
        'style highlight',
        'style highlight',
        'style kinds',
        'style kinds',
      ])
        frame(phase, round);
    for (const id of MOVES) {
      const gen = moves.length + 1;
      moves.push({ id, gen });
      for (const p of [0, 0.4, 0.8, 1]) frame(`move ${id}`, round, { gen, p, route: 'gl' });
    }
  }
  return { frames, draws: frames.length, steps: STEPS, moves, upheavals: [] };
};

const failing = (frames: readonly Frame[], foci?: readonly string[]) =>
  grade(frames, foci).flatMap((r) => (r.holds ? [] : [r.name]));

const phases = FOCI.flatMap((focus) =>
  ['in', 'out'].flatMap((way) => [1, 2, 3, 4].map((q) => `zoom ${focus} ${way} Q${String(q)}`)),
);

/** `own` with frame `i` replaced by `frames`. */
const spliced = (own: Drive, i: number, ...frames: Frame[]): Drive => ({
  ...own,
  frames: [...own.frames.slice(0, i), ...frames, ...own.frames.slice(i + 1)],
});

describe('order statistics', () => {
  it('S1 quantile = the least value with at least q of the sample at or under it', () => {
    holds(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 20 }), { minLength: 1, maxLength: 60 }),
        fc.constantFrom(0.5, 0.9, 0.99),
        (xs, q) => {
          const x = quantile(xs, q);
          expect(xs).toContain(x);
          // Counted in hundredths: 0.99 is no binary fraction.
          const enough = (count: number) => 100 * count >= Math.round(100 * q) * xs.length;
          expect(enough(xs.filter((v) => v <= x).length)).toBe(true);
          expect(enough(xs.filter((v) => v < x).length)).toBe(false);
        },
      ),
    );
    expect(quantile([], 0.5)).toBeNaN();
  });

  it('S2 the sweep splits into quarters of 32, 31, 31 and 31 steps, nearest the fit first', () => {
    const quarters = Array.from({ length: STEPS }, (_, i) => quarterOf(i, STEPS));
    expect([1, 2, 3, 4].map((q) => quarters.filter((x) => x === q).length)).toEqual(SIZES);
    expect(quarters).toEqual([...quarters].sort((a, b) => a - b));
  });
});

describe('a whole run', () => {
  it('S3 the contract’s own drive is whole and passes 24 rebuild and 3 callback readings', () => {
    const own = drive(FIVE);
    expect(incomplete(own, FIVE)).toEqual([]);
    expect(grade(own.frames).map((r) => r.name)).toEqual([
      ...phases.map((phase) => `rebuild ${phase}`),
      'callback zoom',
      'callback style',
      'callback move',
    ]);
    expect(failing(own.frames)).toEqual([]);
  });

  it('S4 a graded frame lost or drawn twice is refused by its phase and its count', () => {
    const own = drive({ ...FIVE, rounds: 1 });
    const graded = own.frames.flatMap((f, i) => (/^(?:zoom|style) /u.test(f.phase) ? [i] : []));
    holds(
      fc.property(fc.constantFrom(...graded), fc.boolean(), (i, twice) => {
        const f = own.frames[i] as Frame;
        const due = own.frames.filter((g) => g.phase === f.phase).length;
        // The second frame starts as the first ends.
        const again = { ...f, at: f.end, gl: f.end, sent: f.end, end: f.end };
        const cut = twice ? spliced(own, i, f, again) : spliced(own, i);
        expect(incomplete({ ...cut, draws: cut.frames.length }, { ...FIVE, rounds: 1 })).toEqual([
          `${f.phase}: ${String(due + (twice ? 1 : -1))} of ${String(due)} frames`,
        ]);
      }),
    );
  });

  it('S5 a phase no plan holds is refused by its name', () => {
    const own = drive({ ...FIVE, rounds: 1 });
    const { length } = own.frames.filter((f) => f.phase.startsWith('style '));
    expect(incomplete(own, { rounds: 1, foci: FOCI, styled: false })).toEqual(
      expect.arrayContaining(['style highlight: 6 of 0 frames', 'style kinds: 6 of 0 frames']),
    );
    expect(length).toBe(12);
  });

  it('S6 a clock out of order, a draw the timer missed, another route and an upheaval each refuse', () => {
    const own = drive(FIVE);
    const f = own.frames[7] as Frame;
    const read = (changed: Drive) => incomplete(changed, FIVE);
    for (const torn of [
      { ...f, gl: f.at - 1 },
      { ...f, sent: f.gl - 0.1 },
      { ...f, end: f.sent - 0.1 },
      { ...f, at: (own.frames[6] as Frame).end - 0.1 },
    ])
      expect(read(spliced(own, 7, torn))).toEqual(['1 frames with a clock out of order']);
    expect(read({ ...own, draws: own.draws + 1 })).toEqual([
      `P1 counted ${String(own.draws + 1)} draws, the timer ${String(own.draws)}`,
    ]);
    for (const motion of [null, { gen: 0, p: 1, route: '2d' }])
      expect(read(spliced(own, 7, { ...f, motion }))).toEqual(['1 frames off the WebGL route']);
    expect(read({ ...own, upheavals: ['reset: a buffer allocated'] })).toEqual([
      'reset: a buffer allocated',
    ]);
  });

  it('S7 a move counts only when a frame shows it between its ends and its last frame finishes it', () => {
    const own = drive(FIVE);
    const gen = 2;
    const of = (ps: readonly number[]): Drive => {
      const first = own.frames.findIndex((f) => f.motion?.gen === gen);
      const frames = own.frames.filter((f) => f.motion?.gen !== gen);
      const { length } = own.frames.filter((f) => f.motion?.gen === gen);
      const kept = own.frames.slice(first, first + length);
      const shown = ps.map((p, i) => ({
        ...(kept[i] as Frame),
        motion: { gen, p, route: 'gl' },
      }));
      frames.splice(first, 0, ...shown);
      return { ...own, frames, draws: frames.length };
    };
    const refused = (ps: readonly number[], text: string) => {
      expect(incomplete(of(ps), FIVE)).toEqual([`move chronic-pain (generation 2): ${text}`]);
    };
    expect(incomplete(of([0, 0.5, 1]), FIVE)).toEqual([]);
    refused([0, 1], '0.00, 1.00');
    refused([1, 1], '1.00, 1.00');
    refused([0, 0.5], '0.00, 0.50');
    refused([], 'no frame');
  });

  it('S8 a move not asked for, or asked for in part, is refused', () => {
    const own = drive(FIVE);
    const last = own.moves.at(-1);
    expect(last).toEqual({ id: 'opioid-therapy', gen: 15 });
    expect(incomplete({ ...own, moves: own.moves.slice(0, -1) }, FIVE)).toEqual([
      '14 of 15 moves',
      '4 move frames of no move asked for',
    ]);
    const i = own.frames.findIndex((f) => f.phase === 'move acute-pain');
    expect(
      incomplete(spliced(own, i, { ...(own.frames[i] as Frame), phase: 'reset' }), FIVE),
    ).toEqual(['move acute-pain (generation 1): 0.00, 0.40, 0.80, 1.00']);
  });
});

describe('the readings', () => {
  it('S9 a rebuild median past 4 ms fails its own quarter alone, and 4 ms holds', () => {
    const plan = { ...FIVE, rounds: 1 };
    // ⌈32/2⌉ = ⌈31/2⌉: the rank of a quarter's median, whichever its size.
    const rank = 16;
    for (const slow of phases) {
      const at = drive(plan, (phase, n) => (phase === slow ? { rebuild: n < rank ? 4 : 9 } : {}));
      expect(failing(at.frames)).toEqual([]);
      const over = drive(plan, (phase, n) =>
        phase === slow ? { rebuild: n < rank - 1 ? 1 : 4.01 } : {},
      );
      expect(failing(over.frames)).toEqual([`rebuild ${slow}`]);
    }
  });

  it('S10 the callback’s 99th percentile fails its own kind alone, past one frame in a hundred', () => {
    for (const [kind, frames] of [
      ['zoom', 3750],
      ['style', 60],
      ['move', 60],
    ] as const) {
      const late = (count: number, end: number) => {
        let left = count;
        return failing(
          drive(FIVE, (phase) =>
            phase.startsWith(`${kind} `) && left-- > 0 ? { rest: end - 1 } : {},
          ).frames,
        );
      };
      const allowed = Math.floor(frames / 100);
      expect(late(allowed, 40)).toEqual([]);
      expect(late(allowed + 1, 40)).toEqual([`callback ${kind}`]);
      expect(late(frames, REFRESH - 0.01)).toEqual([]);
      expect(late(frames, REFRESH + 0.01)).toEqual([`callback ${kind}`]);
    }
  });

  it('S11 a reading whose frames are absent fails, and each reading prints its rounds and its overruns', () => {
    const own = drive(FIVE, (phase, n) => ({ rebuild: phase === phases[0] && n < 32 ? 5 : 2 }));
    const kept = own.frames.filter((f) => f.phase !== phases[23] && !f.phase.startsWith('style '));
    const readings = grade(kept);
    expect(failing(kept)).toEqual([`rebuild ${String(phases[23])}`, 'callback style']);
    expect(readings.at(-2)?.detail).toBe('no frame');
    expect(readings[0]?.detail).toBe(
      'median 2.00 ms, bound 4.00; median 2.00 (by round 5.0, 2.0, 2.0, 2.0, 2.0), p90 5.00, max 5.00, 32 of 160 frames over the bound',
    );
    expect(readings.at(-3)?.detail).toMatch(/^p99 3\.00 ms, bound 16\.67; /u);
  });
});

describe('a control', () => {
  const CENTRE = { rounds: 1, foci: ['centre'], styled: false };
  const BEFORE = { before: 5, after: 0 };
  const AFTER = { before: 0, after: 17 };
  /** A planted sweep on a page whose own costs are `cost`. */
  const planted = (
    { before, after }: typeof BEFORE,
    cost?: Parameters<typeof drive>[1],
    { length = before + after }: { length?: number } = {},
  ): Drive => {
    const own = drive(CENTRE, cost);
    let late = 0;
    return {
      ...own,
      frames: own.frames.map((f) => {
        const at = f.at + late;
        const gl = f.gl + late + (before > 0 ? length : 0);
        const sent = f.sent + late + (before > 0 ? length : 0);
        const end = f.end + late + length;
        late += length;
        const from = before > 0 ? at : sent;
        return { ...f, at, gl, sent, end, spins: [{ from, to: from + length }] };
      }),
    };
  };
  const slow = (phase: string) => (phase === 'zoom centre in Q1' ? { rebuild: 4.5 } : {});

  it('S12 each plant fires on a fast page and on one whose own quarter misses', () => {
    for (const cost of [undefined, slow])
      for (const plant of [BEFORE, AFTER])
        expect(controlFaults(planted(plant, cost), plant, ['centre'])).toEqual([]);
    // The page's own miss is there to be read, and is no fault of the control.
    expect(failing(planted(AFTER, slow).frames, ['centre'])).toContain('rebuild zoom centre in Q1');
  });

  it('S13 a page slow by itself, a short plant, one on the other side and a second one never fire', () => {
    const bad = (own: Drive, plant: typeof BEFORE) => controlFaults(own, plant, ['centre']);
    const wrong = ['the plant sits wrong in 250 of 250 frames'];
    const heavy = drive(CENTRE, () => ({ rebuild: 6, rest: 20 }));
    expect(bad(heavy, BEFORE)).toEqual(wrong);
    expect(bad(heavy, AFTER)).toEqual(wrong);
    expect(bad(planted(BEFORE, undefined, { length: 4.9 }), BEFORE)).toEqual(wrong);
    expect(bad(planted(AFTER, undefined, { length: 16.9 }), AFTER)).toEqual(wrong);
    expect(bad(planted(AFTER), { before: 5, after: 0 })).toEqual(wrong);
    expect(bad(planted(BEFORE, undefined, { length: 17 }), AFTER)).toEqual(wrong);
    const own = planted(BEFORE);
    const twice = own.frames.map((f) => ({ ...f, spins: [...f.spins, ...f.spins] }));
    expect(bad({ ...own, frames: twice }, BEFORE)).toEqual(wrong);
  });

  it('S14 a sweep that lost a quarter earns nothing', () => {
    const own = planted(BEFORE);
    const frames = own.frames.filter((f) => f.phase !== 'zoom centre in Q1');
    expect(controlFaults({ ...own, frames, draws: frames.length }, BEFORE, ['centre'])).toEqual([
      'zoom centre in Q1: 0 of 32 frames',
    ]);
  });

  it('S15 a reader that refuses nothing, or refuses what the plant never reached, stops the control', () => {
    const blind: typeof grade = (frames, foci) =>
      grade(frames, foci).map((r) => ({ ...r, holds: true }));
    const crossed: typeof grade = (frames, foci) =>
      grade(frames, foci).map((r) => ({ ...r, holds: false }));
    expect(controlFaults(planted(AFTER), AFTER, ['centre'], blind)).toEqual([
      'callback zoom passed',
      'callback zoom passed on the plant alone',
    ]);
    expect(controlFaults(planted(AFTER), AFTER, ['centre'], crossed)).toEqual(
      [1, 2, 3, 4]
        .flatMap((q) => [`rebuild zoom centre in Q${String(q)} failed on the plant alone`])
        .concat(
          [1, 2, 3, 4].map(
            (q) => `rebuild zoom centre out Q${String(q)} failed on the plant alone`,
          ),
        ),
    );
  });
});
