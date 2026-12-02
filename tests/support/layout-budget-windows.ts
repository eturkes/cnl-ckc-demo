import { clockAnchor, frame, mark, reporter } from './layout-budget-traces';
import type { Draw, TraceEvent } from './layout-budget-traces';

export type Reporter = NonNullable<NonNullable<TraceEvent['args']>['frame_reporter']>;
export type Effective = { first?: number | null; last?: number | null } | null;
export interface GestureWindow {
  moves: number;
  ticks: number;
  rate: number | null;
  maxGap: number | null;
  span: number;
  draws: number;
  presented: number[];
  initial: number | null;
  recognition: number | null;
  final: number | null;
  freeze: number | null;
  agreement: number;
  unmatched: number[];
  tail: number[];
  coreAgreement: number | null;
  coreUnmatched: number[];
}
export interface Move {
  begin: number;
  end: number;
}

export const makeDraw = (seq: number, gen: number, at: number, presented: number | null): Draw => ({
  seq,
  gen,
  mark: at,
  beginFrame: 1000 + seq,
  presented,
});

export const drawEvents = (
  draw: Draw,
  patch: Partial<Reporter> = {},
  absent: ('frame_source' | 'layer_tree_host_id')[] = [],
): TraceEvent[] => [
  mark(draw.seq, draw.gen, draw.mark),
  frame(draw.beginFrame, draw.mark - 1, 2),
  ...reporter(
    `0xd${draw.seq}`,
    draw.beginFrame,
    draw.presented === null ? 'STATE_DROPPED' : 'STATE_PRESENTED_ALL',
    draw.mark - 10,
    draw.presented ?? draw.mark + 50,
  ).map((event) => {
    if (!event.args?.frame_reporter) return event;
    const metadata = { ...event.args.frame_reporter, ...patch };
    for (const key of absent) delete metadata[key];
    return { ...event, args: { frame_reporter: metadata } };
  }),
];

export const namedMark = (name: string, ts: number): TraceEvent => ({
  ...clockAnchor('start', ts, ts / 1000 - 123),
  name,
});
export const legMarks = (index: number, begin: number, end: number): TraceEvent[] => [
  namedMark(`budget:leg:${index}`, begin),
  namedMark(`budget:legend:${index}`, end),
];

// Oracle inputs = authored timeline + ownership, never SUT parser output. Draws here already
// carry post-overwrite presentation states; the trace-chain cases grade that preceding step.
export const windowOracle = (
  allDraws: Draw[],
  allMoves: Move[],
  begin: number,
  end: number,
  leg: number,
  owners: Map<number, number | null>,
  period: number,
  effective?: Effective,
): GestureWindow => {
  const moves = allMoves.filter((move) => move.begin >= begin && move.begin <= end);
  const ticks = [...new Set(moves.map((move) => move.begin))].sort((a, b) => a - b);
  const selected = allDraws
    .filter((draw) => draw.gen >= 0 && draw.presented !== null && owners.get(draw.seq) === leg)
    .sort((a, b) => a.seq - b.seq);
  const times = [...new Set(selected.map((draw) => (draw.presented ?? NaN) / 1000))].sort(
    (a, b) => a - b,
  );
  const first = times[0];
  const last = times.at(-1);
  const firstMove = ticks[0];
  const spanUs = ticks.length ? (ticks.at(-1) ?? 0) - (firstMove ?? 0) : 0;
  const latestEnd = Math.max(...moves.map((move) => move.end));
  const agrees = (draw: Draw) =>
    moves.some((move) => Math.abs((draw.presented ?? Infinity) - move.end) <= 500);
  const tail = selected.filter(
    (draw) => moves.length && (draw.presented ?? -Infinity) > latestEnd + period * 1000,
  );
  const tailSeqs = new Set(tail.map((draw) => draw.seq));
  const core = selected.filter((draw) => !tailSeqs.has(draw.seq));
  return {
    moves: moves.length,
    ticks: ticks.length,
    rate: ticks.length < 2 ? null : ((ticks.length - 1) * 1000000) / spanUs,
    maxGap:
      ticks.length < 2
        ? null
        : Math.max(...ticks.slice(1).map((tick, i) => tick - (ticks[i] ?? 0))) / 1000,
    span: spanUs / 1000,
    draws: selected.length,
    presented: times,
    initial: first === undefined || firstMove === undefined ? null : first - firstMove / 1000,
    recognition:
      first === undefined || effective?.first == null ? null : first - effective.first / 1000,
    final: last === undefined || effective?.last == null ? null : last - effective.last / 1000,
    freeze:
      firstMove !== undefined && times.length < 2
        ? Math.max(end / 1000, last ?? -Infinity) - firstMove / 1000
        : null,
    agreement: selected.length ? selected.filter(agrees).length / selected.length : 0,
    unmatched: selected.filter((draw) => !agrees(draw)).map((draw) => draw.seq),
    tail: tail.map((draw) => draw.seq),
    coreAgreement: core.length ? core.filter(agrees).length / core.length : null,
    coreUnmatched: core.filter((draw) => !agrees(draw)).map((draw) => draw.seq),
  };
};
