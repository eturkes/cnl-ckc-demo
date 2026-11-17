// Independent reference over trace events; the suite's oracle uses modeled timelines instead.
import { eventLatencies, presentedDraws, TraceError } from './trace.mjs';
/**
 * @typedef {import('./trace.mjs').TraceEvent} TraceEvent
 * @typedef {{first?: number | null, last?: number | null} | null} Effective
 * @typedef {{moves: number, span: number, draws: number, presented: number[], initial: number | null,
 * recognition: number | null, final: number | null, freeze: number | null, agreement: number,
 * unmatched: number[]}} GestureWindow
 */
export const TOLERANCE = 500;

/** @param {TraceEvent[]} events @param {string} name */
function anchor(events, name) {
  const event = events.find((event) => event.name === name);
  if (!event) throw new TraceError(`no ${name} mark`);
  return event.ts;
}

/** @param {TraceEvent[]} events @param {number} legs @param {Effective[]} [effective] @param {Set<number> | null} [changed] @returns {GestureWindow[]} */
export function gestureWindows(events, legs, effective = [], changed = null) {
  if (legs === 0) return [];
  const marks = Array.from({ length: legs }, (_, i) => ({
    begin: anchor(events, `budget:leg:${i}`),
    end: anchor(events, `budget:legend:${i}`),
  }));
  const draws = presentedDraws(events).filter(
    (draw) =>
      draw.gen >= 0 && draw.presented !== null && (changed === null || changed.has(draw.seq)),
  );
  const moves = eventLatencies(events, 'TOUCH_MOVED');
  return marks.map(({ begin, end }, i) => {
    const ownMoves = moves.filter((move) => begin <= move.begin && move.begin <= end);
    const firstMove = ownMoves[0]?.begin ?? 0;
    const lastMove = ownMoves.at(-1)?.begin ?? firstMove;
    const next = marks[i + 1]?.begin ?? Infinity;
    const candidates = draws.filter((draw) => draw.mark < next);
    /** @param {import('./trace.mjs').Draw} draw */
    const agrees = (draw) =>
      ownMoves.some((move) => Math.abs((draw.presented ?? Infinity) - move.end) <= TOLERANCE);
    const start = candidates.find(agrees)?.presented;
    const selected =
      start == null ? [] : candidates.filter((draw) => (draw.presented ?? -Infinity) >= start);
    const first = selected[0]?.presented;
    const last = selected.at(-1)?.presented;
    const presented = [
      ...new Set(selected.map((draw) => /** @type {number} */ (draw.presented) / 1000)),
    ].sort((a, b) => a - b);
    const unmatched = selected.filter((draw) => !agrees(draw)).map((draw) => draw.seq);
    return {
      moves: ownMoves.length,
      span: (lastMove - firstMove) / 1000,
      draws: selected.length,
      presented,
      initial: first == null ? null : (first - firstMove) / 1000,
      recognition:
        first == null || effective[i]?.first == null ? null : (first - effective[i].first) / 1000,
      final: last == null || effective[i]?.last == null ? null : (last - effective[i].last) / 1000,
      freeze: ownMoves.length && presented.length < 2 ? (end - firstMove) / 1000 : null,
      agreement: selected.length ? (selected.length - unmatched.length) / selected.length : 0,
      unmatched,
    };
  });
}
