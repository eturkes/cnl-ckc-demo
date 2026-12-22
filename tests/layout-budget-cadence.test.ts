// b2r (`.agent/contracts/b2r.md`): B2's grade reads frame gaps and missed frames alone; the touch delays are reported.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  bindingFaults,
  cadenceGrade,
  delayReport,
  finalsShown,
  lateFaults,
  pilotReasons,
  reportedFaults,
  runReadings,
  secondFaults,
} from '../tools/layout-budget/cadence.mjs';
import { holds } from './support/property.ts';

const T = 1000 / 60;
const SEED = 20261117;

type Win = {
  presented: number[];
  freeze: number | null;
  initial: number | null;
  recognition: number | null;
  final: number | null;
};

/** `n` frames one period apart from `start` (ms), with each listed gap (index → ms) in place of a period. */
const frames = (n: number, start = 100, gaps: Record<number, number> = {}) => {
  const out = [start];
  for (let k = 1; k < n; k++) out.push((out[k - 1] as number) + (gaps[k] ?? T));
  return out;
};
const leg = (presented: number[], delays: Partial<Win> = {}): Win => ({
  presented,
  freeze: null,
  initial: 30,
  recognition: 20,
  final: 18,
  ...delays,
});
const frozenLeg = (span = 400): Win => ({
  presented: [100],
  freeze: span,
  initial: 40,
  recognition: 35,
  final: null,
});
const readings = (windows: Win[], confirmed = windows.map(() => true)) =>
  runReadings(windows, confirmed);
const grade = (runs: ReturnType<typeof readings>[], planned = runs.length, resamples?: number) =>
  cadenceGrade(runs, T, planned, SEED, resamples === undefined ? undefined : { resamples });

describe('cadenceGrade (b2r R1)', () => {
  it('C1 a 60 ms recognition delay or a 91 ms final delay alone never fails B2', () => {
    const g = grade([
      readings([leg(frames(30), { recognition: 60 }), leg(frames(30), { final: 91 })]),
    ]);
    expect([g.verdict, g.clauses]).toEqual([
      'pass',
      { p95: 'pass', missed: 'pass', freeze: 'pass' },
    ]);
  });

  it('C2 the grade is invariant under the delays alone (property)', () => {
    const delay = fc.option(fc.double({ min: 0, max: 400, noNaN: true }), { nil: null });
    const legArb = fc.record({
      gaps: fc.array(fc.double({ min: 10, max: 80, noNaN: true }), { minLength: 1, maxLength: 30 }),
      frozen: fc.boolean(),
    });
    holds(
      fc.property(
        fc.array(fc.array(legArb, { minLength: 1, maxLength: 4 }), { minLength: 1, maxLength: 3 }),
        fc.array(fc.tuple(delay, delay, delay), { minLength: 12, maxLength: 12 }),
        fc.array(fc.tuple(delay, delay, delay), { minLength: 12, maxLength: 12 }),
        (shape, a, b) => {
          const build = (ds: [number | null, number | null, number | null][]) => {
            let k = 0;
            return shape.map((legs) =>
              readings(
                legs.map((l) => {
                  const [initial, recognition, final] = ds[k++ % ds.length] ?? [null, null, null];
                  const presented = [100];
                  for (const gap of l.gaps) presented.push((presented.at(-1) as number) + gap);
                  return l.frozen
                    ? { presented: [100], freeze: 300, initial, recognition, final }
                    : { presented, freeze: null, initial, recognition, final };
                }),
              ),
            );
          };
          const [x, y] = [grade(build(a), 2, 50), grade(build(b), 2, 50)];
          const strip = (g: typeof x) => ({ ...g, delays: undefined, summary: undefined });
          expect(strip(y)).toEqual(strip(x));
        },
      ),
    );
  });

  it('C3 one interval of 50 ms passes the freeze clause; 50 + 1e-6 fails it alone', () => {
    const at = (gap: number) => grade([readings([leg(frames(120, 100, { 60: gap }))])]);
    expect(at(50).clauses).toEqual({ p95: 'pass', missed: 'pass', freeze: 'pass' });
    expect(at(50 + 1e-6).clauses).toEqual({ p95: 'pass', missed: 'pass', freeze: 'fail' });
    expect(at(51).verdict).toBe('fail');
  });

  it('C4 a frozen leg fails by its own count; the worst interval stays a measured one', () => {
    const g = grade([readings([leg(frames(40)), frozenLeg(400), leg(frames(40))])]);
    expect([g.verdict, g.clauses?.freeze, g.frozen]).toEqual(['fail', 'fail', 1]);
    expect(g.worst).toBeCloseTo(T, 9);
    expect(g.summary).toMatch(/worst interval 16\.7 ms ≤ 50, frozen legs 1;/u);
  });

  it('C5 an all-frozen run is valid and fails; it has no measured interval', () => {
    const g = grade([readings([frozenLeg(300), frozenLeg(500)])]);
    expect([g.n, g.verdict, g.clauses?.freeze, g.frozen, g.worst]).toEqual([
      1,
      'fail',
      'fail',
      2,
      null,
    ]);
  });

  it('C6 no valid run reads inconclusive', () => {
    expect(grade([readings([])], 1).verdict).toBe('inconclusive');
  });
});

describe('delayReport (b2r R2)', () => {
  it('D1 three delays by name, raw per leg, null for no reading or an unconfirmed final', () => {
    const r1 = readings(
      [
        leg(frames(10), { initial: 40, recognition: 60, final: 91 }),
        leg(frames(10), { initial: null }),
      ],
      [true, false],
    );
    const r2 = readings([frozenLeg(300)], [true]);
    const d = delayReport([r1, r2]);
    expect(d.recognition.values).toEqual([[60, 20], [35]]);
    expect(d.final.values).toEqual([[91, null], [null]]);
    expect(d.initial.values).toEqual([[40, null], [40]]);
    expect([d.final.n, d.final.legs, d.final.unconfirmed, d.initial.n]).toEqual([1, 3, 1, 2]);
    expect(d.frozen).toEqual([[false, false], [true]]);
    expect(d.recognition.pooled).toEqual({ p50: 35, p95: 60, max: 60 });
    expect(
      delayReport([readings([leg(frames(3), { recognition: null })])]).recognition.pooled,
    ).toBeNull();
  });

  it('D2 the claim carries the delays and names them in its summary, never in a clause', () => {
    const g = grade([readings([leg(frames(30), { recognition: 88.8, final: 91 })])]);
    expect(g.summary).toMatch(
      /delays measured, never graded: recognition 88\.8 \/ 88\.8 \/ 88\.8 ms \(1 of 1 legs\), final 91\.0/u,
    );
    expect(Object.keys(g.clauses ?? {})).toEqual(['p95', 'missed', 'freeze']);
  });
});

describe('pilotReasons (b2r R5)', () => {
  const ci = { p95: { lower: 16.6 }, missed: { lower: 0 } };
  const selection = { p95: { lower: 80 }, p50: { lower: 40 } };
  const of = (r: ReturnType<typeof readings>[], whole = 6) =>
    pilotReasons({ readings: r, ci, selection, whole, planned: 6 });
  it('P1 a 91 ms final delay beside 33.3 ms intervals proceeds', () => {
    expect(
      of([readings([leg(frames(30, 100, { 5: 33.3 }), { recognition: 88.8, final: 91 })])]),
    ).toEqual([]);
  });
  it('P2 a frame gap over 50 ms, a frozen leg and short pairs each stop it', () => {
    expect(of([readings([leg(frames(30, 100, { 5: 51 }))])])).toEqual(['a 51.0 ms frame gap']);
    expect(of([readings([leg(frames(30)), frozenLeg()])])).toEqual(['1 frozen legs']);
    expect(of([readings([leg(frames(30))])], 5)).toEqual(['5 of 6 whole pairs']);
  });
});

type Run = Parameters<typeof lateFaults>[0];
/** One leg: owned draws `seqs` showing revisions `revs`, presented at `times` (null = never). */
const runOf = (
  seqs: number[],
  revs: number[],
  times: (number | null)[],
  extra: Partial<Run['witness']> = {},
): Run => {
  const presented = [...new Set(times.filter((t): t is number => t !== null))].sort(
    (a, b) => a - b,
  );
  return {
    windows: [leg(presented)],
    witness: {
      owners: seqs.map((s, k) => [s, 0, revs[k] as number]),
      shown: seqs.map((s, k) => [s, times[k] ?? null]),
      applied: [],
      late: [],
      ...extra,
    },
  };
};
const graded = (run: Run) => readings(run.windows);

describe('secondFaults (b2r R3)', () => {
  const spun = (
    applied: [number, number, boolean][],
    times: (number | null)[] = [100, 316.7, 333.3, 350],
  ) => runOf([5, 6, 7, 8], [0, 1, 2, 3], times, { applied });
  it('S1 the span on owned draw 2 with a graded bracket over 50 ms holds', () => {
    const r = spun([[6, 201, true]]);
    expect(secondFaults(r, graded(r), 200)).toEqual([]);
  });
  it('S2 a span on draw 1, a missing bracket, a short bracket and an ungraded gap are refused by name', () => {
    const first = spun([[5, 201, true]]);
    expect(secondFaults(first, graded(first), 200)).toEqual([
      'leg 0: the span hit [[5,201,true]], not owned draw 6',
    ]);
    const dropped = spun([[6, 201, true]], [null, 316.7, 333.3, 350]);
    expect(secondFaults(dropped, graded(dropped), 200)).toEqual([
      'leg 0: no presentation brackets draw 6',
    ]);
    const short = spun([[6, 201, true]], [100, 140, 156.7, 173.3]);
    expect(secondFaults(short, graded(short), 200)).toEqual([
      'leg 0: the gap around draw 6 is 40.0 ms',
    ]);
    const r = spun([[6, 201, true]]);
    const cut = { ...graded(r), byLeg: [[]] };
    expect(secondFaults(r, cut, 200)).toEqual([
      'leg 0: the gap around draw 6 is no graded interval',
    ]);
    const weak = spun([[6, 120, true]]);
    expect(secondFaults(weak, graded(weak), 200)).toEqual([
      'leg 0: the span hit [[6,120,true]], not owned draw 6',
    ]);
  });
});

describe('lateFaults (b2r R3)', () => {
  const late = { leg: 0, from: 1, to: 1.001, revision: 2, scheduled: 1000, mutated: 1210 };
  it('L1 the exact revision, presented last after a graded gap over 50 ms, holds', () => {
    const r = runOf([1, 2, 3], [0, 1, 2], [100, 116.7, 333.3], { late: [late] });
    expect(lateFaults(r, graded(r))).toEqual([]);
  });
  it('L2 a >=-only match, a later presentation, a short gap and an ungraded gap are refused by name', () => {
    const skipped = runOf([1, 2, 3], [0, 1, 3], [100, 116.7, 333.3], { late: [late] });
    expect(lateFaults(skipped, graded(skipped))).toEqual([
      'leg 0: the late update never presented',
    ]);
    const after = runOf([1, 2, 3, 4], [0, 1, 2, 3], [100, 116.7, 333.3, 350], { late: [late] });
    expect(lateFaults(after, graded(after))).toEqual([
      "leg 0: the late update is not the leg's last presentation",
    ]);
    const short = runOf([1, 2, 3], [0, 1, 2], [100, 116.7, 150], { late: [late] });
    expect(lateFaults(short, graded(short))).toEqual([
      'leg 0: the gap before the late update is 33.3 ms',
    ]);
    const r = runOf([1, 2, 3], [0, 1, 2], [100, 116.7, 333.3], { late: [late] });
    const cut = { ...graded(r), byLeg: [[16.7]] };
    expect(lateFaults(r, cut)).toEqual([
      'leg 0: the gap before the late update is no graded interval',
    ]);
    const still = runOf([1, 2, 3], [0, 1, 2], [100, 116.7, 333.3], { late: [{ ...late, to: 1 }] });
    expect(lateFaults(still, graded(still))).toEqual(['leg 0: the late update moved no camera']);
    const soon = runOf([1, 2, 3], [0, 1, 2], [100, 116.7, 333.3], {
      late: [{ ...late, mutated: 1005 }],
    });
    expect(lateFaults(soon, graded(soon), 200)).toEqual([
      'leg 0: the late update came 5 ms after its release, under 200',
    ]);
  });
  it('L3 the post-release interval is graded: a run whose only long gap is that one fails by freeze', () => {
    const r = runOf([1, 2, 3], [0, 1, 2], [100, 116.7, 333.3], { late: [late] });
    const g = graded(r);
    expect(g.byLeg[0]?.at(-1)).toBeCloseTo(216.6, 9);
    expect(grade([g]).clauses?.freeze).toBe('fail');
  });
});

describe('reportedFaults (b2r R4)', () => {
  const runs = [
    [
      leg(frames(10), { recognition: 250, initial: 380 }),
      leg(frames(10), { recognition: 230, initial: 360 }),
    ],
    [
      leg(frames(10), { recognition: 210, initial: 340 }),
      leg(frames(10), { recognition: 200, initial: 330 }),
    ],
  ];
  const claimOf = (windows: Win[][]) => ({ delays: delayReport(windows.map((w) => readings(w))) });
  it('R1 every leg of every valid run at or past the span, matching its window, holds', () => {
    expect(reportedFaults(claimOf(runs), runs, 200)).toEqual([]);
  });
  it('R2 no valid run, a missing reading and one short leg among long ones are refused', () => {
    expect(reportedFaults({ delays: delayReport([]) }, [], 200)).toEqual([
      'no valid run reported a delay',
    ]);
    expect(reportedFaults({}, runs, 200)).toEqual(['no valid run reported a delay']);
    const missing = [
      [leg(frames(10), { recognition: 250 }), leg(frames(10), { recognition: null })],
    ];
    expect(reportedFaults(claimOf(missing), missing, 200)).toEqual([
      'run 0 leg 1: no recognition delay',
    ]);
    const short = [
      runs[0] as Win[],
      [leg(frames(10), { recognition: 199.9 }), leg(frames(10), { recognition: 260 })],
    ];
    expect(reportedFaults(claimOf(short), short, 200)).toEqual([
      'run 1 leg 0: recognition 199.9 ms < 200',
    ]);
  });
  it('R3 a record read off another clock or another cohort is refused, however long its values (scientist-24 r2 B5)', () => {
    const swapped = runs.map((legs) =>
      legs.map((w) => ({ ...w, recognition: w.initial, initial: w.recognition })),
    );
    expect(reportedFaults(claimOf(swapped), runs, 200)).toEqual([
      'run 0 leg 0: recorded 380 ms, its window 250',
      'run 0 leg 1: recorded 360 ms, its window 230',
      'run 1 leg 0: recorded 340 ms, its window 210',
      'run 1 leg 1: recorded 330 ms, its window 200',
      'the pooled recognition {"p50":340,"p95":380,"max":380} is not the windows\' {"p50":210,"p95":250,"max":250}',
    ]);
    expect(reportedFaults(claimOf(runs.slice(1)), runs, 200)).toEqual([
      'the record holds 1 runs, the windows 2',
    ]);
    const claim = claimOf(runs);
    const tampered = {
      delays: { ...claim.delays, recognition: { ...claim.delays.recognition, pooled: null } },
    };
    expect(reportedFaults(tampered, runs, 200)).toEqual([
      'the pooled recognition null is not the windows\' {"p50":210,"p95":250,"max":250}',
    ]);
  });
});

describe('finalsShown (b2r R2)', () => {
  it('F1 a leg confirms only when its last camera revision presented last', () => {
    const witness = {
      owners: [
        [1, 0, 0],
        [2, 0, 1],
        [3, 1, 2],
        [4, 1, 3],
      ] as [number, number | null, number][],
      shown: [
        [1, 100],
        [2, 116.7],
        [3, 200],
        [4, null],
      ] as [number, number | null][],
      applied: [],
      late: [],
    };
    expect(finalsShown(witness, [0, 0, 1, 1], 3)).toEqual([true, false, false]);
  });
});

describe('cadence witnesses, every branch (b2r R3–R5)', () => {
  const late = { leg: 0, from: 1, to: 1.001, revision: 2, scheduled: 1000, mutated: 1210 };
  it('W1 bindingFaults: the once span on owned draw 1, every owned draw spun, else by name', () => {
    const base = runOf([5, 6, 7], [0, 1, 2], [100, 116.7, 133.3]);
    const at = (applied: [number, number, boolean][]) => ({
      ...base,
      witness: { ...base.witness, applied },
    });
    expect(bindingFaults(at([[5, 201, true]]), { once: 200 })).toEqual([]);
    expect(bindingFaults(at([[6, 201, true]]), { once: 200 })).toEqual([
      'leg 0: the once span hit [[6,201,true]], not owned draw 5',
    ]);
    expect(bindingFaults(at([[5, 198.9, true]]), { once: 200 })).toEqual([
      'leg 0: the once span hit [[5,198.9,true]], not owned draw 5',
    ]);
    expect(bindingFaults(at([[5, 199, true]]), { once: 200 })).toEqual([]);
    expect(
      bindingFaults(
        at([
          [5, 201, true],
          [6, 201, true],
        ]),
        { once: 200 },
      ),
    ).toHaveLength(1);
    expect(
      bindingFaults(
        at([
          [5, 41, false],
          [6, 41, false],
          [7, 39, false],
        ]),
        { every: 40 },
      ),
    ).toEqual([]);
    expect(
      bindingFaults(
        at([
          [5, 41, false],
          [7, 41, false],
        ]),
        { every: 40 },
      ),
    ).toEqual(['leg 0: 1 owned draws without the span']);
    expect(
      bindingFaults(
        at([
          [5, 241, true],
          [6, 41, false],
          [7, 41, false],
        ]),
        { once: 200, every: 40 },
      ),
    ).toEqual([]);
    expect(bindingFaults(at([[5, 230, true]]), { once: 200, every: 40 })).toHaveLength(2);
    const none = {
      ...base,
      witness: { ...base.witness, owners: [] as [number, number | null, number][] },
    };
    expect(bindingFaults(none, { once: 200 })).toEqual(['leg 0: no owned draw']);
    expect(bindingFaults(at([]), {})).toEqual([]);
  });
  it('W2 secondFaults: no second owned draw, records that disagree, a tight gap at the bound', () => {
    const one = runOf([5], [0], [100], { applied: [[5, 201, true]] });
    expect(secondFaults(one, graded(one), 200)).toEqual(['leg 0: no second owned draw']);
    const r = runOf([5, 6, 7], [0, 1, 2], [100, 316.7, 333.3], { applied: [[6, 201, true]] });
    const split = { ...r, windows: [leg([100, 200, 316.7, 333.3])] };
    expect(secondFaults(split, graded(split), 200)).toEqual([
      'leg 0: the presentations around draw 6 are not adjacent',
    ]);
    const atBound = runOf([5, 6, 7], [0, 1, 2], [100, 150, 166.7], { applied: [[6, 199, true]] });
    expect(secondFaults(atBound, graded(atBound), 200)).toEqual([
      'leg 0: the gap around draw 6 is 50.0 ms',
    ]);
    const other = runOf([5, 6, 7], [0, 1, 2], [100, 316.7, 333.3], { applied: [[6, 201, true]] });
    const twoLegs = {
      ...other,
      witness: {
        ...other.witness,
        owners: other.witness.owners.map(([s, , v]) => [s, 1, v]) as [
          number,
          number | null,
          number,
        ][],
      },
    };
    expect(secondFaults(twoLegs, graded(twoLegs), 200)).toEqual(['leg 0: no second owned draw']);
  });
  it('W3 lateFaults: update counts, no revision, a lone presentation, a missing camera', () => {
    const r = runOf([1, 2, 3], [0, 1, 2], [100, 116.7, 333.3]);
    const w = (l: object[]) => ({
      ...r,
      witness: { ...r.witness, late: l as typeof r.witness.late },
    });
    expect(lateFaults(w([]), graded(r))).toEqual(['leg 0: 0 late updates']);
    expect(lateFaults(w([late, late]), graded(r))).toEqual(['leg 0: 2 late updates']);
    expect(lateFaults(w([{ ...late, leg: 1 }]), graded(r))).toEqual(['leg 0: 0 late updates']);
    expect(lateFaults(w([{ ...late, revision: null }]), graded(r))).toEqual([
      'leg 0: the late update made no revision',
    ]);
    expect(lateFaults(w([{ ...late, from: null }]), graded(r))).toEqual([
      'leg 0: the late update moved no camera',
    ]);
    expect(lateFaults(w([{ ...late, to: null }]), graded(r))).toEqual([
      'leg 0: the late update moved no camera',
    ]);
    expect(lateFaults(w([{ ...late, to: 1 + 1e-10 }]), graded(r))).toEqual([
      'leg 0: the late update moved no camera',
    ]);
    expect(lateFaults(w([{ ...late, to: 0.999 }]), graded(r))).toEqual([]);
    expect(lateFaults(w([{ ...late, mutated: 1200 }]), graded(r), 200)).toEqual([]);
    expect(lateFaults(w([{ ...late, mutated: Number.NaN }]), graded(r), 200)).toEqual([
      'leg 0: the late update came NaN ms after its release, under 200',
    ]);
    const lone = runOf([3], [2], [333.3], { late: [late] });
    expect(lateFaults(lone, graded(lone))).toEqual([
      'leg 0: no presentation precedes the late update',
    ]);
    const otherLeg = {
      ...w([late]),
      witness: {
        ...w([late]).witness,
        owners: [
          [1, 0, 0],
          [2, 0, 1],
          [3, 1, 2],
        ] as [number, number | null, number][],
      },
    };
    expect(lateFaults(otherLeg, graded(r))).toEqual(['leg 0: the late update never presented']);
  });
  it('W4 pilotReasons: each limit strictly past its target, nothing at it, nothing unread', () => {
    const r = [readings([leg(frames(30))])];
    const of = (
      ci: { p95: { lower: number }; missed: { lower: number } } | null,
      selection: { p95: { lower: number | null }; p50: { lower: number | null } } | null,
    ) => pilotReasons({ readings: r, ci, selection, whole: 6, planned: 6 });
    expect(
      of(
        { p95: { lower: 20 }, missed: { lower: 0.05 } },
        { p95: { lower: 200 }, p50: { lower: 100 } },
      ),
    ).toEqual([]);
    expect(
      of(
        { p95: { lower: 20.04 }, missed: { lower: 0.0501 } },
        { p95: { lower: 200.1 }, p50: { lower: 100.1 } },
      ),
    ).toEqual([
      'B2 p95 lower limit 20.0 ms > 20',
      'B2 missed lower limit 5.0 % > 5',
      'B3 p95 lower limit > 200',
      'B3 p50 lower limit > 100',
    ]);
    expect(of(null, null)).toEqual([]);
    expect(of(null, { p95: { lower: null }, p50: { lower: null } })).toEqual([]);
    expect(
      pilotReasons({
        readings: [readings([leg(frames(30, 100, { 3: 50 }))])],
        ci: null,
        selection: null,
        whole: 6,
        planned: 6,
      }),
    ).toEqual([]);
  });
  it('W5 reportedFaults: a record without windows, a leg-count mismatch, a window without a reading', () => {
    const runs = [[leg(frames(10), { recognition: 250 }), leg(frames(10), { recognition: 230 })]];
    const claim = { delays: delayReport(runs.map((w) => readings(w))) };
    expect(reportedFaults(claim, [], 200)).toEqual(['no valid run reported a delay']);
    const fewer = [[leg(frames(10), { recognition: 250 })]];
    expect(reportedFaults(claim, fewer, 200)).toEqual([
      'run 0: the record holds 2 legs, the windows 1',
      'the pooled recognition {"p50":230,"p95":250,"max":250} is not the windows\' {"p50":250,"p95":250,"max":250}',
    ]);
    const blank = [[leg(frames(10), { recognition: 250 }), leg(frames(10), { recognition: null })]];
    expect(reportedFaults(claim, blank, 200)[0]).toBe('run 0 leg 1: no recognition delay');
  });
  it('W6 cadenceGrade: per-run readings, the summary, a straddling interval reads inconclusive', () => {
    const g = grade([
      readings([leg(frames(3)), frozenLeg(400)]),
      readings([leg(frames(40, 100, { 9: 33.3 }))]),
    ]);
    expect(g.perRun?.map((p) => [p.worst === null ? null : +p.worst.toFixed(1), p.frozen])).toEqual(
      [
        [16.7, 1],
        [33.3, 0],
      ],
    );
    expect(g.perRun?.[0]?.p95).toBe(400);
    expect(g.delays?.unit).toBe('ms');
    expect(g.summary).toMatch(
      /^runs 2\/2, p95 \d+\.\d\d ms \[[\d.]+, [\d.]+\] ≤ 20, missed [\d.]+ % \[[\d.]+, [\d.]+\] ≤ 5, worst interval 33\.3 ms ≤ 50, frozen legs 1; delays measured, never graded: recognition 20\.0 \/ 35\.0 \/ 35\.0 ms \(3 of 3 legs\), final 18\.0 \/ 18\.0 \/ 18\.0 ms \(2 of 3 legs\), initial 30\.0 \/ 40\.0 \/ 40\.0 ms \(3 of 3 legs\)$/u,
    );
    const unconfirmed = grade([readings([leg(frames(30))], [false])]);
    expect(unconfirmed.summary).toMatch(/final - \(0 of 1 legs\) \(1 unconfirmed\), initial/u);
    const mixed = grade([
      readings([leg(frames(40))]),
      readings([
        leg(
          frames(20, 100, Object.fromEntries(Array.from({ length: 19 }, (_, k) => [k + 1, 33.3]))),
        ),
      ]),
    ]);
    expect([mixed.clauses?.p95, mixed.verdict]).toEqual(['inconclusive', 'inconclusive']);
    expect(grade([readings([leg(frames(40))])], 2).verdict).toBe('inconclusive');
  });
  it('W7 finalsShown: the latest presented owned draw decides, a tie goes to the later record', () => {
    const witness = {
      owners: [
        [1, 0, 0],
        [2, 0, 1],
        [3, 0, 2],
      ] as [number, number | null, number][],
      shown: [
        [1, 100],
        [2, 116.7],
        [3, 116.7],
      ] as [number, number | null][],
      applied: [],
      late: [],
    };
    expect(finalsShown(witness, [0, 0, 0], 1)).toEqual([true]);
    expect(
      finalsShown(
        {
          ...witness,
          shown: [
            [1, 100],
            [2, 116.7],
            [3, 110],
          ],
        },
        [0, 0, 0],
        1,
      ),
    ).toEqual([false]);
    expect(finalsShown(witness, [null, null, null], 1)).toEqual([false]);
  });
});

describe('cadence boundaries (b2r Stryker pass)', () => {
  it('X1 the clause bounds read pass at, inconclusive across, fail past their target', () => {
    const flat = (gap: number, n = 40) =>
      readings([
        leg(
          frames(n, 100, Object.fromEntries(Array.from({ length: n - 1 }, (_, k) => [k + 1, gap]))),
        ),
      ]);
    expect(grade([flat(20)]).clauses?.p95).toBe('pass');
    expect(grade([flat(20), flat(25)], 2, 2000).clauses?.p95).toBe('inconclusive');
    const slow = grade([flat(33.3)]);
    expect([slow.clauses?.p95, slow.clauses?.missed, slow.verdict]).toEqual([
      'fail',
      'fail',
      'fail',
    ]);
    const steady = grade([readings([leg(frames(40))])]);
    expect(steady.summary).toMatch(/missed 0\.0 % \[0\.0, 0\.0\] ≤ 5/u);
    expect(steady.p95).toEqual({
      estimate: expect.closeTo(T, 9) as number,
      lower: expect.closeTo(T, 9) as number,
      upper: expect.closeTo(T, 9) as number,
    });
    expect(Object.keys(steady.missed ?? {})).toEqual(['estimate', 'lower', 'upper']);
    expect(grade([readings([])], 1).summary).toBe('no valid run');
    const frozenOnly = grade([readings([frozenLeg(300)])]);
    expect(frozenOnly.perRun?.[0]?.worst).toBeNull();
    expect(frozenOnly.summary).toMatch(/worst interval - ≤ 50, frozen legs 1;/u);
  });
  it('X2 finalsShown: nothing presented, the first revision, an unpresented later record', () => {
    const w = (owners: [number, number | null, number][], shown: [number, number | null][]) => ({
      owners,
      shown,
      applied: [],
      late: [],
    });
    expect(finalsShown(w([[1, 0, 1]], [[1, null]]), [null, 0], 1)).toEqual([false]);
    expect(finalsShown(w([[1, 0, 0]], [[1, null]]), [0], 1)).toEqual([false]);
    expect(finalsShown(w([[1, 0, 0]], [[1, 100]]), [0], 1)).toEqual([true]);
  });
  it('X3 secondFaults: a second once span, a span on another leg, no later presentation, records out of step', () => {
    const r = (
      applied: [number, number, boolean][],
      times: (number | null)[] = [100, 316.7, 333.3],
    ) => runOf([5, 6, 7], [0, 1, 2], times, { applied });
    const two = r([
      [6, 201, true],
      [7, 201, true],
    ]);
    expect(secondFaults(two, graded(two), 200)).toEqual([
      'leg 0: the span hit [[6,201,true],[7,201,true]], not owned draw 6',
    ]);
    const busy = r([
      [6, 201, true],
      [5, 41, false],
      [7, 41, false],
      [99, 201, true],
    ]);
    expect(secondFaults(busy, graded(busy), 200)).toEqual([]);
    const after = r([[6, 201, true]], [100, null, null]);
    expect(secondFaults(after, graded(after), 200)).toEqual([
      'leg 0: no presentation brackets draw 6',
    ]);
    const base = r([[6, 201, true]]);
    const lost = { ...base, windows: [leg([316.7, 333.3])] };
    expect(secondFaults(lost, graded(lost), 200)).toEqual([
      'leg 0: the presentations around draw 6 are not adjacent',
    ]);
    expect(secondFaults(base, { ...graded(base), byLeg: [] }, 200)).toEqual([
      'leg 0: the gap around draw 6 is no graded interval',
    ]);
  });
  it('X4 lateFaults reads the zoom step relative to the zoom; reportedFaults names a null record against a window', () => {
    const r = runOf([1, 2, 3], [0, 1, 2], [100, 116.7, 333.3]);
    const late = { leg: 0, from: 2, to: 2 + 1.5e-9, revision: 2, scheduled: 1000, mutated: 1210 };
    expect(lateFaults({ ...r, witness: { ...r.witness, late: [late] } }, graded(r))).toEqual([
      'leg 0: the late update moved no camera',
    ]);
    const windows = [[leg(frames(10), { recognition: 250 })]];
    const claim = {
      delays: { recognition: { values: [[null]], pooled: { p50: 250, p95: 250, max: 250 } } },
    };
    expect(reportedFaults(claim, windows, 200)).toEqual(['run 0 leg 0: no recognition delay']);
  });
});
