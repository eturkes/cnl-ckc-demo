import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { presentedDraws } from '../tools/layout-budget/trace.mjs';
import { frame, mark, OTHER_PROCESS, reporter, translate } from './support/layout-budget-traces';
import type { TraceEvent } from './support/layout-budget-traces';
import { holds } from './support/property';

const FIRST = 'BeginImplFrameToSendBeginMainFrame';
const STAGES = [
  'SendBeginMainFrameToCommit',
  'Commit',
  'EndCommitToActivation',
  'Activation',
  'EndActivateToSubmitCompositorFrame',
  'SubmitCompositorFrameToPresentationCompositorFrame',
];
const ALL = 'STATE_PRESENTED_ALL';
const PARTIAL = 'STATE_PRESENTED_PARTIAL';
const SELECTED = '0x3';
const CAT = 'cc,benchmark,disabled-by-default-devtools.timeline.frame';
const seq = 7;
const n = 137;
const gen = 2;
const markAt = 435;
const expected = { seq, gen, mark: markAt, beginFrame: n, presented: 720 };

function stage(name: string, begin: number, end: number, id = SELECTED): TraceEvent[] {
  // Reuse only the trace envelope; stage events do not carry frame_reporter args.
  return reporter(id, n, '', begin, end).map((event) => ({ ...event, cat: CAT, name, args: {} }));
}

const example = (inverted: boolean, state = ALL): TraceEvent[] => [
  mark(seq, gen, markAt),
  frame(n, 400, 130),
  ...reporter(SELECTED, n, state, 230, inverted ? 310 : expected.presented),
  ...stage(FIRST, inverted ? 210 : 240, inverted ? expected.presented : 310),
  ...STAGES.flatMap((name, i) =>
    stage(name, 310 + i * 60, i === STAGES.length - 1 ? expected.presented : 370 + i * 60),
  ),
];

interface Change {
  name: string;
  at: number;
  patch: Partial<TraceEvent>;
}
const alter = (events: TraceEvent[], ...changes: Change[]) =>
  events.map((event) => {
    const change = changes.find(({ name, at }) => name === event.name && at === event.ts);
    return change ? { ...event, ...change.patch } : event;
  });
const without = (events: TraceEvent[], name: string) =>
  events.filter((event) => event.name !== name);
const withheld = (events: TraceEvent[]) => {
  expect(() => presentedDraws(events)).toThrow(
    `frame ${n} reporter inverted without its stage chain`,
  );
};

describe('T8 R9 sampled reporter shapes', () => {
  it('repairs an inverted result to its final presentation; never returns the first stage boundary', () => {
    expect(presentedDraws(example(true))).toEqual([expected]);
  });

  it('does not require every possible stage, stable under reverse event order', () => {
    const minimal = without(example(true), FIRST).filter((event) => !STAGES.includes(event.name));
    expect(
      presentedDraws(
        [...minimal, ...stage(STAGES[5] ?? '', 310, 720), ...stage(FIRST, 230, 720)].reverse(),
      ),
    ).toEqual([expected]);
  });

  it('allows nested breakdown events without making them links in the top-level chain', () => {
    const events = [...example(true), ...stage('StartDrawToSwapStart', 650, 660)];
    expect(presentedDraws(events.reverse())).toEqual([expected]);
  });

  it('leaves the sound, well-nested reporter unchanged', () => {
    expect(presentedDraws(example(false))).toEqual([expected]);
  });

  it('leaves a same-microsecond single-stage end unchanged, despite inverted begin order', () => {
    const single = example(false).filter(
      (event) => !STAGES.includes(event.name) && event.name !== FIRST,
    );
    expect(presentedDraws([...single, ...stage(FIRST, 210, 720)].reverse())).toEqual([expected]);
  });

  const badShapes: [string, (events: TraceEvent[]) => TraceEvent[]][] = [
    ['two enclosing slices on the selected id', (events) => [...events, ...stage(FIRST, 200, 730)]],
    ['no stage starts at the reporter end', (events) => without(events, STAGES[0] ?? '')],
    [
      'gap inside the chain',
      (events) => alter(events, { name: STAGES[2] ?? '', at: 430, patch: { ts: 431 } }),
    ],
    [
      'an unsupported top-level stage',
      (events) => events.map((e) => (e.name === STAGES[1] ? { ...e, name: 'OtherStage' } : e)),
    ],
    [
      'closed contiguous stages out of order',
      (events) =>
        events.map((e) =>
          e.name === STAGES[1]
            ? { ...e, name: STAGES[2] ?? '' }
            : e.name === STAGES[2]
              ? { ...e, name: STAGES[1] ?? '' }
              : e,
        ),
    ],
    [
      'last stage not submit-to-presentation',
      (events) =>
        alter(without(events, STAGES[5] ?? ''), {
          name: STAGES[4] ?? '',
          at: 610,
          patch: { ts: 720 },
        }),
    ],
    [
      'terminal stage and enclosing stage end at different times',
      (events) => alter(events, { name: STAGES[5] ?? '', at: 720, patch: { ts: 719 } }),
    ],
    [
      'stage begin at the cutoff has the wrong async id',
      (events) => events.map((e) => (e.name === STAGES[0] ? { ...e, id2: { local: 'other' } } : e)),
    ],
    [
      'stage begin at the cutoff has the wrong pid',
      (events) => events.map((e) => (e.name === STAGES[0] ? { ...e, pid: OTHER_PROCESS } : e)),
    ],
    [
      'stage begin at the cutoff has the wrong category',
      (events) => events.map((e) => (e.name === STAGES[0] ? { ...e, cat: 'cc' } : e)),
    ],
    [
      'another PipelineReporter event inside the chain',
      (events) => [...events, ...reporter(SELECTED, n + 30, PARTIAL, 560, 580)],
    ],
  ];
  it.each(badShapes)('refuses an inverted selected reporter: %s', (_name, change) => {
    const trace = change(example(true));
    withheld(trace);
    withheld([...trace].reverse());
  });

  it.each([
    ['begin', STAGES[1], 370],
    ['end', STAGES[1], 430],
    ['root begin', 'PipelineReporter', 230],
  ] as const)('refuses a same-name same-phase tie: %s', (_label, name, ts) => {
    const trace = example(true);
    const copy = trace.find((event) => event.name === name && event.ts === ts);
    if (!copy) throw new Error('missing tie input');
    trace.push(structuredClone(copy));
    for (const order of [trace, [...trace].reverse()]) {
      expect(() => presentedDraws(order)).toThrow(`frame ${n} reporter pairing is ambiguous`);
    }
  });

  it('never refuses same-sequence PARTIAL and other-sequence ALL siblings, even on the reused selected id', () => {
    const siblings = [
      ...reporter(SELECTED, n, PARTIAL, 1340, 1420),
      ...stage(FIRST, 1320, 1630),
      ...reporter('0x4', n + 1, ALL, 150, 190),
      ...stage(FIRST, 120, 290, '0x4'),
    ];
    expect(presentedDraws([...example(false), ...siblings].reverse())).toEqual([expected]);
    expect(presentedDraws([...example(true), ...siblings].reverse())).toEqual([expected]);
  });

  it('agrees with the construction oracle for well-nested and inverted forms under arbitrary permutations', () => {
    const finite = fc.integer({ min: 1, max: 50 });
    holds(
      fc.property(
        fc.integer({ min: 1000, max: 100000 }),
        finite,
        finite,
        fc.subarray(STAGES.slice(0, -1)),
        fc.array(fc.nat(), { minLength: 20, maxLength: 20 }),
        (origin, offset, stride, middle, order) => {
          const boundary = origin + 4 * stride;
          const chain = [...middle, STAGES[5] ?? ''];
          const end = boundary + chain.length * stride;
          const markTime = origin + 5 * stride - 1;
          const root = origin + stride;
          const common = [
            mark(seq, gen, markTime),
            frame(n, boundary, Math.max(1, stride)),
            ...chain.flatMap((name, i) =>
              stage(name, boundary + stride * i, boundary + stride * (i + 1)),
            ),
          ];
          const clean = [
            ...common,
            ...reporter(SELECTED, n, ALL, root, end),
            ...stage(FIRST, root + 1, boundary),
          ];
          const inverted = [
            ...common,
            ...reporter(SELECTED, n, ALL, root, boundary),
            ...stage(FIRST, root - offset, end),
          ];
          const permute = (es: TraceEvent[]) =>
            es
              .map((event, i) => ({ event, rank: order[i] ?? i }))
              .sort((a, b) => a.rank - b.rank)
              .map(({ event }) => event);
          const gold = [
            { seq, gen, mark: markTime + offset, beginFrame: n, presented: end + offset },
          ];
          expect(presentedDraws(permute(translate(clean, offset)))).toEqual(gold);
          expect(presentedDraws(permute(translate(inverted, offset)))).toEqual(gold);
        },
      ),
    );
  });
});
