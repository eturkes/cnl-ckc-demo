import { frame, mark, reporter, sync } from './layout-budget-traces';
import type { Draw, TraceEvent } from './layout-budget-traces';

export type Reporter = NonNullable<NonNullable<TraceEvent['args']>['frame_reporter']>;
export type Effective = { first?: number | null; last?: number | null } | null;
export interface GestureWindow {
  moves: number;
  span: number;
  draws: number;
  presented: number[];
  initial: number | null;
  recognition: number | null;
  final: number | null;
  freeze: number | null;
  agreement: number;
  unmatched: number[];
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
  ...sync(ts, ts / 1000 - 123),
  name,
});
export const legMarks = (index: number, begin: number, end: number): TraceEvent[] => [
  namedMark(`budget:leg:${index}`, begin),
  namedMark(`budget:legend:${index}`, end),
];

// This oracle sees the generated timeline, not parsed trace output or the modules under test.
export const windowOracle = (
  allDraws: Draw[],
  allMoves: Move[],
  begin: number,
  end: number,
  next = Infinity,
  effective?: Effective,
  changed: Set<number> | null = null,
): GestureWindow => {
  const moves = allMoves.filter((move) => move.begin >= begin && move.begin <= end);
  const candidates = allDraws.filter(
    (draw) =>
      draw.gen >= 0 &&
      draw.presented !== null &&
      draw.mark < next &&
      (changed === null || changed.has(draw.seq)),
  );
  const agreeing = (draw: Draw) =>
    moves.some((move) => Math.abs((draw.presented ?? Infinity) - move.end) <= 500);
  const firstMatch = Math.min(
    ...candidates.filter(agreeing).map((draw) => draw.presented ?? Infinity),
  );
  const selected = candidates
    .filter((draw) => (draw.presented ?? -Infinity) >= firstMatch)
    .sort((a, b) => a.seq - b.seq);
  const times = [...new Set(selected.map((draw) => (draw.presented ?? NaN) / 1000))].sort(
    (a, b) => a - b,
  );
  const first = selected[0]?.presented ?? undefined;
  const last = selected.at(-1)?.presented ?? undefined;
  const firstMove = Math.min(...moves.map((move) => move.begin));
  const lastMove = Math.max(...moves.map((move) => move.begin));
  return {
    moves: moves.length,
    span: moves.length ? (lastMove - firstMove) / 1000 : 0,
    draws: selected.length,
    presented: times,
    initial: first === undefined ? null : (first - firstMove) / 1000,
    recognition:
      first === undefined || effective?.first == null ? null : (first - effective.first) / 1000,
    final: last === undefined || effective?.last == null ? null : (last - effective.last) / 1000,
    freeze: moves.length && times.length < 2 ? (end - firstMove) / 1000 : null,
    agreement: selected.length ? selected.filter(agreeing).length / selected.length : 0,
    unmatched: selected.filter((draw) => !agreeing(draw)).map((draw) => draw.seq),
  };
};
