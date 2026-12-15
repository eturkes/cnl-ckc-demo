import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { presentedDraws, TraceError } from '../tools/layout-budget/trace.mjs';
import { COMPOSITOR, frame, mark, RENDERER } from './support/layout-budget-traces';
import type { TraceEvent } from './support/layout-budget-traces';
import { holds } from './support/property';

// c2r R9 (.agent/contracts/c2r.md): Chrome's JSON export can swap a PipelineReporter's end with its first
// stage's end when that stage began before the reporter's frame time; the extractor repairs the witnessed shape.

const FRAME = 'cc,benchmark,disabled-by-default-devtools.timeline.frame';
const BIF = 'BeginImplFrameToSendBeginMainFrame';
const STAGES = [
  'SendBeginMainFrameToCommit',
  'Commit',
  'EndCommitToActivation',
  'Activation',
  'EndActivateToSubmitCompositorFrame',
  'SubmitCompositorFrameToPresentationCompositorFrame',
];
const load = (name: string) =>
  JSON.parse(
    readFileSync(new URL(`./fixtures/layout-budget/${name}`, import.meta.url), 'utf8'),
  ) as TraceEvent[];
const refuses = (run: () => unknown, text: string) => {
  expect(run).toThrow(TraceError);
  expect(run).toThrow(text);
};
const ev = (
  name: string,
  ph: 'b' | 'e',
  ts: number,
  id: string,
  args?: TraceEvent['args'],
): TraceEvent => ({
  name,
  cat: FRAME,
  ph,
  pid: RENDERER,
  tid: COMPOSITOR,
  ts,
  id2: { local: id },
  ...(args === undefined ? {} : { args }),
});
const begin = (n: number, state: string) => ({
  frame_reporter: { frame_sequence: n, frame_source: 4294967296, layer_tree_host_id: 1, state },
});

interface Spec {
  id: string;
  n: number;
  state: string;
  frameTime: number;
  /** The first stage's start and the stage boundaries after it: [s0, s1, …, end]. */
  cuts: number[];
}
/** The export of a sound nesting: reporter from frame time to the last cut, stages inside. */
const wellNested = ({ id, n, state, frameTime, cuts }: Spec): TraceEvent[] => {
  const end = cuts[cuts.length - 1] as number;
  return [
    ev('PipelineReporter', 'b', frameTime, id, begin(n, state)),
    ...stagesOf(id, cuts),
    ev('PipelineReporter', 'e', end, id),
  ];
};
/** The swapped export (the first stage began before the frame time): the end names trade places. */
const inverted = ({ id, n, state, frameTime, cuts }: Spec): TraceEvent[] => {
  const [s0 = 0, s1 = 0] = cuts;
  const end = cuts[cuts.length - 1] as number;
  return [
    ev(BIF, 'b', s0, id),
    ev('PipelineReporter', 'b', frameTime, id, begin(n, state)),
    ev('PipelineReporter', 'e', s1, id),
    ...chainOf(cuts.length - 2).flatMap((name, i) => [
      ev(name, 'b', cuts[i + 1] as number, id),
      ev(name, 'e', cuts[i + 2] as number, id),
    ]),
    ev(BIF, 'e', end, id),
  ];
};
/** The last k stages of the pinned order: every chain ends on the submit-to-presentation stage. */
const chainOf = (k: number) => STAGES.slice(STAGES.length - k);
const stagesOf = (id: string, cuts: number[]) =>
  [BIF, ...chainOf(cuts.length - 2)].flatMap((name, i) => [
    ev(name, 'b', cuts[i] as number, id),
    ev(name, 'e', cuts[i + 1] as number, id),
  ]);
/** One draw in main frame n whose own reporter is given; mark at 100 µs into a 1000 µs main frame. */
const scene = (n: number, reporterEvents: TraceEvent[], mainStart = 5000) => [
  mark(1, 7, mainStart + 100),
  frame(n, mainStart, 1000),
  ...reporterEvents,
];

describe('c2r R9 late main frames', () => {
  it('R9 the kept trace: draw 655 is presented at its frame display, the other draws as before', () => {
    const events = load('trace-inverted-reporter.json');
    const before = [
      [652, 4, 1051190659043, 919, 1051190681090],
      [653, 4, 1051190682886, 920, 1051190697740],
      [654, 4, 1051190704218, 922, 1051190714406],
      // Viz stamps Display::FrameDisplayed at 1051190747725 (88.682 ms), the inverted first stage's end.
      [655, 4, 1051190724134, 923, 1051190747725],
      [656, 4, 1051190745235, 924, 1051190764391],
      [657, 4, 1051190764923, 925, 1051190781056],
      [658, 4, 1051190784867, 927, 1051190797714],
      [659, 4, 1051190805585, 928, 1051190831042],
      [660, 4, 1051190825706, 929, 1051190847695],
    ];
    expect(presentedDraws(events)).toEqual(
      before.map(([seq, gen, m, beginFrame, presented]) => ({
        seq,
        gen,
        mark: m,
        beginFrame,
        presented,
      })),
    );
  });

  it('R9 a clean late-frame trace reads exactly as before', () => {
    const rows = [
      [651, 4, 1050166683535, 924, 1050166697483],
      [652, 4, 1050166705823, 925, 1050166730800],
      [653, 4, 1050166726389, 926, 1050166747461],
      [654, 4, 1050166747364, 927, 1050166764124],
      [655, 4, 1050166766900, 929, 1050166780783],
      [656, 4, 1050166787077, 930, 1050166797446],
      [657, 4, 1050166806675, 931, 1050166830766],
      [658, 4, 1050166827851, 932, 1050166847426],
      [659, 4, 1050166847465, 933, 1050166864087],
      [660, 4, 1050166867966, 935, 1050166880749],
    ];
    expect(presentedDraws(load('trace-late-frames-clean.json'))).toEqual(
      rows.map(([seq, gen, m, beginFrame, presented]) => ({
        seq,
        gen,
        mark: m,
        beginFrame,
        presented,
      })),
    );
  });

  it('R9 inverting a well-nested reporter changes no presentation, under any event order', () => {
    holds(
      fc.property(
        fc.integer({ min: 1, max: 400 }),
        fc.array(fc.integer({ min: 1, max: 3000 }), { minLength: 0, maxLength: 5 }),
        fc.integer({ min: 1, max: 500 }),
        fc.boolean(),
        fc.nat(),
        fc.boolean(),
        (lead, gaps, early, sibling, rotate, reverse) => {
          const s0 = 4800;
          const cuts = gaps.reduce(
            (acc, g) => [...acc, (acc[acc.length - 1] as number) + g],
            [s0, s0 + 1300 + lead],
          );
          const end = cuts[cuts.length - 1] as number;
          const spec = { id: '0x1', n: 42, state: 'STATE_PRESENTED_ALL', cuts };
          const sib = sibling
            ? inverted({
                id: '0x2',
                n: 42,
                state: 'STATE_PRESENTED_PARTIAL',
                frameTime: s0 + early,
                cuts: [s0, s0 + 50, s0 + 60],
              })
            : [];
          const sound = presentedDraws(
            scene(42, [...wellNested({ ...spec, frameTime: s0 - early }), ...sib]),
          );
          const swapped = scene(42, [...inverted({ ...spec, frameTime: s0 + early }), ...sib]);
          expect(sound).toEqual([{ seq: 1, gen: 7, mark: 5100, beginFrame: 42, presented: end }]);
          const k = rotate % swapped.length;
          const order = [...swapped.slice(k), ...swapped.slice(0, k)];
          expect(presentedDraws(reverse ? order.reverse() : order)).toEqual(sound);
        },
      ),
    );
  });

  it('R9 a single-stage reporter whose two ends share a µs is read as exported', () => {
    const events = scene(42, [
      ev(BIF, 'b', 4800, '0x1'),
      ev('PipelineReporter', 'b', 4900, '0x1', begin(42, 'STATE_PRESENTED_ALL')),
      ev('PipelineReporter', 'e', 7000, '0x1'),
      ev(BIF, 'e', 7000, '0x1'),
    ]);
    expect(presentedDraws(events)).toEqual([
      { seq: 1, gen: 7, mark: 5100, beginFrame: 42, presented: 7000 },
    ]);
  });

  const cuts = [4800, 6200, 6300, 6400, 9000];
  const spec = { id: '0x1', n: 42, state: 'STATE_PRESENTED_ALL', frameTime: 4900, cuts };
  const broken: [string, (events: TraceEvent[]) => TraceEvent[]][] = [
    [
      'no stage begins at the reporter end',
      (es) =>
        es.map((e) =>
          e.ph === 'b' && e.ts === 6200 && e.name !== BIF ? { ...e, ts: e.ts + 1 } : e,
        ),
    ],
    [
      'the stages leave a gap',
      (es) => es.map((e) => (e.ph === 'b' && e.ts === 6300 ? { ...e, ts: e.ts + 5 } : e)),
    ],
    [
      'the stages run out of the pinned order',
      (es) =>
        es.map((e) =>
          e.name === 'Activation'
            ? { ...e, name: 'Commit' }
            : e.name === 'EndActivateToSubmitCompositorFrame'
              ? { ...e, name: 'SendBeginMainFrameToCommit' }
              : e,
        ),
    ],
    [
      'the chain ends before the submit-to-presentation stage',
      (es) => es.map((e) => (e.name === STAGES[5] ? { ...e, name: 'Swap' } : e)),
    ],
    [
      'the enclosing stage ends after the last stage',
      (es) => es.map((e) => (e.name === BIF && e.ph === 'e' ? { ...e, ts: e.ts + 5 } : e)),
    ],
    [
      'the enclosing stage ends before the last stage',
      (es) => es.map((e) => (e.name === BIF && e.ph === 'e' ? { ...e, ts: 8000 } : e)),
    ],
    [
      'another reporter of that id lies inside',
      (es) => [
        ...es,
        ...wellNested({
          id: '0x1',
          n: 43,
          state: 'STATE_DROPPED',
          frameTime: 6500,
          cuts: [6500, 6600, 6700],
        }),
      ],
    ],
    [
      'two stages enclose the reporter',
      (es) => [ev(BIF, 'b', 4700, '0x1'), ...es, ev(BIF, 'e', 9500, '0x1')],
    ],
  ];
  for (const [what, breakIt] of broken)
    it(`R9 an inverted presented reporter is refused when ${what}`, () => {
      refuses(
        () => presentedDraws(scene(42, breakIt(inverted(spec)))),
        'frame 42 reporter inverted without its stage chain',
      );
    });

  it('R9 a broken inverted sibling never refuses the draw its sound reporter presents', () => {
    const events = scene(42, [
      ...wellNested({ ...spec, frameTime: 4700 }),
      ...inverted({
        id: '0x2',
        n: 42,
        state: 'STATE_PRESENTED_PARTIAL',
        frameTime: 4900,
        cuts: [4800, 5000, 5100],
      }).map((e) => (e.name === BIF && e.ph === 'e' ? { ...e, ts: 5200 } : e)),
    ]);
    expect(presentedDraws(events)).toEqual([
      { seq: 1, gen: 7, mark: 5100, beginFrame: 42, presented: 9000 },
    ]);
  });

  it('R9 two reporter begins of one id at one µs make the presented reporter ambiguous', () => {
    const events = scene(42, [
      ...wellNested({ ...spec, frameTime: 4700 }),
      ev('PipelineReporter', 'b', 4700, '0x1', begin(43, 'STATE_DROPPED')),
      ev('PipelineReporter', 'e', 9500, '0x1'),
    ]);
    refuses(() => presentedDraws(events), 'frame 42 reporter pairing is ambiguous');
  });

  it('R9 a tie on the same id outside the presented reporter refuses nothing', () => {
    const events = scene(42, [
      ...wellNested({ ...spec, frameTime: 4700 }),
      ...wellNested({
        id: '0x1',
        n: 40,
        state: 'STATE_DROPPED',
        frameTime: 1000,
        cuts: [1000, 1100, 1200],
      }),
      ev('PipelineReporter', 'b', 1000, '0x1', begin(41, 'STATE_DROPPED')),
      ev('PipelineReporter', 'e', 1300, '0x1'),
    ]);
    expect(presentedDraws(events)).toEqual([
      { seq: 1, gen: 7, mark: 5100, beginFrame: 42, presented: 9000 },
    ]);
  });
});

describe('c2r A2 survivor cases (consultant-22 rulings)', () => {
  const cuts = [4800, 6200, 6300, 6400, 9000];
  const spec = { id: '0x1', n: 42, state: 'STATE_PRESENTED_ALL', frameTime: 4900, cuts };
  const presents = (events: TraceEvent[], at = 9000, mainStart = 5000) => {
    expect(presentedDraws(scene(42, events, mainStart))).toEqual([
      { seq: 1, gen: 7, mark: mainStart + 100, beginFrame: 42, presented: at },
    ]);
  };
  const refusesChain = (events: TraceEvent[]) => {
    refuses(
      () => presentedDraws(scene(42, events)),
      'frame 42 reporter inverted without its stage chain',
    );
  };
  const both = (extra: TraceEvent[], check: (events: TraceEvent[]) => void) => {
    check([...inverted(spec), ...extra]);
    check([...extra, ...inverted(spec)]);
  };
  it('T001–T008 ties count on the frame category, the pid and async begins and ends alone', () => {
    presents([...inverted(spec), { ...ev('Activation', 'b', 6200, '0x1'), cat: 'other' }]);
    presents([...inverted(spec), { ...ev('Activation', 'b', 6200, '0x1'), pid: RENDERER + 1 }]);
    presents([
      ...inverted(spec),
      { ...ev('Activation', 'b', 6200, '0x1'), ph: 'n' },
      { ...ev('Activation', 'b', 6200, '0x1'), ph: 'n' },
    ]);
  });
  it('T013 T014 a foreign-category stage never shortens the chain', () => {
    presents([
      ...inverted(spec),
      { ...ev('Activation', 'b', 6201, '0x1'), cat: 'other' },
      { ...ev('Activation', 'e', 6250, '0x1'), cat: 'other' },
    ]);
  });
  it('T016 only the named first stage marks a reporter inverted', () => {
    presents([
      ...wellNested({ ...spec, frameTime: 4700 }),
      ev('Unrelated', 'b', 4600, '0x1'),
      ev('Unrelated', 'e', 9500, '0x1'),
    ]);
  });
  it('T020 T021 T024 any other reporter event of the id inside the repaired span refuses, paired or not', () => {
    refusesChain([
      ...inverted(spec),
      ev('PipelineReporter', 'b', 7000, '0x1', begin(43, 'STATE_DROPPED')),
      ev('PipelineReporter', 'e', 9500, '0x1'),
    ]);
    refusesChain([
      ...inverted(spec),
      ev('PipelineReporter', 'b', 7000, '0x1', begin(43, 'STATE_DROPPED')),
    ]);
    refusesChain([...inverted(spec), ev('PipelineReporter', 'e', 7000, '0x1')]);
    refusesChain([
      ev('PipelineReporter', 'b', 4500, '0x1', begin(41, 'STATE_DROPPED')),
      ev('PipelineReporter', 'e', 5000, '0x1'),
      ...inverted(spec),
    ]);
  });
  it('T023 T025 a reporter handing over at either end of the span refuses nothing', () => {
    presents([
      ...inverted(spec),
      ev('PipelineReporter', 'b', 9000, '0x1', begin(43, 'STATE_DROPPED')),
      ev('PipelineReporter', 'e', 9500, '0x1'),
    ]);
    presents([
      ev('PipelineReporter', 'b', 4500, '0x1', begin(41, 'STATE_DROPPED')),
      ev('PipelineReporter', 'e', 4900, '0x1'),
      ...inverted(spec),
    ]);
  });
  it('T029–T031 a stage nested inside a chain stage is no top-level stage, in either order', () => {
    both([ev('Commit', 'b', 6400, '0x1'), ev('Commit', 'e', 6450, '0x1')], (es) => {
      presents(es);
    });
  });
  it('T032 a second top-level stage spanning a chain stage refuses, in either order', () => {
    both([ev('Commit', 'b', 6400, '0x1'), ev('Commit', 'e', 9000, '0x1')], refusesChain);
  });
  it('T032 a stage crossing two chain stages refuses', () => {
    both([ev('Commit', 'b', 6350, '0x1'), ev('Commit', 'e', 6500, '0x1')], refusesChain);
  });
  it('T035 a stage split in two breaks the pinned order', () => {
    refusesChain(
      inverted(spec).flatMap((e) =>
        e.name === STAGES[4] && e.ph === 'e'
          ? [{ ...e, ts: 6350 }, ev(STAGES[4], 'b', 6350, '0x1'), e]
          : [e],
      ),
    );
  });
  it('T038 T039 the ambiguity window is the repaired span: a tie at its end refuses, one after it does not', () => {
    presents([
      ...inverted(spec),
      ev('Activation', 'b', 9600, '0x1'),
      ev('Activation', 'b', 9600, '0x1'),
    ]);
    refuses(
      () =>
        presentedDraws(scene(42, [...inverted(spec), ev(STAGES[5] as string, 'e', 9000, '0x1')])),
      'frame 42 reporter pairing is ambiguous',
    );
  });
  it('T040–T044 a main frame with no presented-all reporter is drawn, never presented', () => {
    expect(
      presentedDraws(
        scene(42, wellNested({ ...spec, state: 'STATE_PRESENTED_PARTIAL', frameTime: 4700 })),
      ),
    ).toEqual([{ seq: 1, gen: 7, mark: 5100, beginFrame: 42, presented: null }]);
  });
  it('T043 T045 T046 the repaired end meets the mark: a mark after it refuses, a mark at it presents', () => {
    refuses(
      () => presentedDraws(scene(42, inverted(spec), 8901)),
      'draw 1 presented before its mark',
    );
    presents(inverted(spec), 9000, 8900);
  });
});

describe('c2r A2 survivor cases, round 2 (the full-chain repair)', () => {
  const cuts = [4800, 6200, 6300, 6400, 9000];
  const spec = { id: '0x1', n: 42, state: 'STATE_PRESENTED_ALL', frameTime: 4900, cuts };
  const at = (events: TraceEvent[]) => presentedDraws(scene(42, events));
  it('another reporter beginning at the exported end refuses, whatever the event order', () => {
    const other = ev('PipelineReporter', 'b', 6200, '0x1', begin(43, 'STATE_DROPPED'));
    for (const events of [
      [...inverted(spec), other],
      [other, ...inverted(spec)],
    ])
      refuses(() => at(events), 'frame 42 reporter inverted without its stage chain');
  });
  it('a stage outside the repaired span, ending at its start or beginning at its end, takes no part', () => {
    const sound = [{ seq: 1, gen: 7, mark: 5100, beginFrame: 42, presented: 9000 }];
    expect(
      at([...inverted(spec), ev('Commit', 'b', 5000, '0x1'), ev('Commit', 'e', 6200, '0x1')]),
    ).toEqual(sound);
    expect(
      at([...inverted(spec), ev('Commit', 'b', 9000, '0x1'), ev('Commit', 'e', 9400, '0x1')]),
    ).toEqual(sound);
  });
  it('a stage crossing the start or the end of the repaired span refuses', () => {
    for (const [b, e] of [
      [6100, 6250],
      [8000, 9500],
      [6100, 9000],
    ] as const)
      refuses(
        () => at([...inverted(spec), ev('Commit', 'b', b, '0x1'), ev('Commit', 'e', e, '0x1')]),
        'frame 42 reporter inverted without its stage chain',
      );
  });
});

describe('c2r A2 survivor cases, round 3 (consultant-22 r2 rulings)', () => {
  const cuts = [4800, 6200, 6300, 6400, 9000];
  const spec = { id: '0x1', n: 42, state: 'STATE_PRESENTED_ALL', frameTime: 4900, cuts };
  const refusesChain = (events: TraceEvent[]) => {
    refuses(
      () => presentedDraws(scene(42, events)),
      'frame 42 reporter inverted without its stage chain',
    );
  };
  it('V008 a top-level stage of no pinned name, coextensive with a chain stage, refuses', () => {
    refusesChain([...inverted(spec), ev('', 'b', 6400, '0x1'), ev('', 'e', 9000, '0x1')]);
  });
  it('V010–V012 two differently named stages of one extent crossing a cut refuse, in either order', () => {
    const twins = [
      ev('Commit', 'b', 6350, '0x1'),
      ev('Commit', 'e', 6500, '0x1'),
      ev('EndCommitToActivation', 'b', 6350, '0x1'),
      ev('EndCommitToActivation', 'e', 6500, '0x1'),
    ];
    refusesChain([...inverted(spec), ...twins]);
    refusesChain([...twins, ...inverted(spec)]);
  });
});
