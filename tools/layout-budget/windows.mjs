// Independent reference consumes trace events. Test oracle consumes authored Draw/Move timelines.
import { eventLatencies, presentedDraws, TraceError } from './trace.mjs';
/**
 * @typedef {import('./trace.mjs').TraceEvent} TraceEvent
 * @typedef {import('./trace.mjs').Draw} Draw
 * @typedef {{first?: number | null, last?: number | null} | null} Effective
 * @typedef {{moves: number, ticks: number, rate: number | null, maxGap: number | null,
 * span: number, draws: number, presented: number[], initial: number | null,
 * recognition: number | null, final: number | null, freeze: number | null, agreement: number,
 * unmatched: number[], tail: number[], coreAgreement: number | null, coreUnmatched: number[]}} GestureWindow
 * @typedef {{owners: Map<number, number | null>, period: number, effective?: Effective[]}} WindowOptions
 */
export const TOLERANCE = 500;

/** @param {TraceEvent[]} events @param {string} name */
function anchor(events, name) {
  const mark = events.find((event) => event.name === name);
  if (!mark) throw new TraceError(`no ${name} mark`);
  return mark.ts;
}

/** @param {TraceEvent[]} events @param {number} legs @param {WindowOptions} options @returns {GestureWindow[]} */
export function gestureWindows(events, legs, { owners, period, effective = [] }) {
  if (!legs) return [];
  const boundaries = Array.from({ length: legs }, (_, leg) => ({
    begin: anchor(events, `budget:leg:${leg}`),
    end: anchor(events, `budget:legend:${leg}`),
  }));
  const draws = presentedDraws(events);
  const moves = eventLatencies(events, 'TOUCH_MOVED');
  return boundaries.map(({ begin, end }, leg) => {
    const ownMoves = moves.filter((move) => move.begin >= begin && move.begin <= end);
    const ticks = [...new Set(ownMoves.map((move) => move.begin))].sort((a, b) => a - b);
    const firstMove = ticks[0];
    const lastMove = ticks.at(-1);
    const span =
      firstMove === undefined || lastMove === undefined ? 0 : (lastMove - firstMove) / 1000;
    const selected = draws.filter(
      (draw) => draw.gen >= 0 && draw.presented !== null && owners.get(draw.seq) === leg,
    );
    const presented = [
      ...new Set(selected.map((draw) => /** @type {number} */ (draw.presented) / 1000)),
    ].sort((a, b) => a - b);
    const first = presented[0];
    const last = presented.at(-1);
    /** @param {Draw} draw */
    const agrees = (draw) =>
      ownMoves.some(
        (move) => Math.abs(/** @type {number} */ (draw.presented) - move.end) <= TOLERANCE,
      );
    const latestEnd = Math.max(...ownMoves.map((move) => move.end));
    const tail = selected.filter(
      (draw) =>
        ownMoves.length > 0 && /** @type {number} */ (draw.presented) > latestEnd + period * 1000,
    );
    const lateSeqs = new Set(tail.map((draw) => draw.seq));
    const core = selected.filter((draw) => !lateSeqs.has(draw.seq));
    const unmatched = selected.filter((draw) => !agrees(draw)).map((draw) => draw.seq);
    return {
      moves: ownMoves.length,
      ticks: ticks.length,
      rate: ticks.length < 2 ? null : ((ticks.length - 1) * 1000) / span,
      maxGap:
        ticks.length < 2
          ? null
          : Math.max(
              ...ticks.slice(1).map((time, i) => (time - /** @type {number} */ (ticks[i])) / 1000),
            ),
      span,
      draws: selected.length,
      presented,
      initial: first === undefined || firstMove === undefined ? null : first - firstMove / 1000,
      recognition:
        first === undefined || effective[leg]?.first == null
          ? null
          : first - effective[leg].first / 1000,
      final:
        last === undefined || effective[leg]?.last == null
          ? null
          : last - effective[leg].last / 1000,
      freeze:
        firstMove !== undefined && presented.length < 2
          ? Math.max(end / 1000, last ?? -Infinity) - firstMove / 1000
          : null,
      agreement: selected.length ? (selected.length - unmatched.length) / selected.length : 0,
      unmatched,
      tail: tail.map((draw) => draw.seq),
      coreAgreement: core.length ? core.filter(agrees).length / core.length : null,
      coreUnmatched: core.filter((draw) => !agrees(draw)).map((draw) => draw.seq),
    };
  });
}
