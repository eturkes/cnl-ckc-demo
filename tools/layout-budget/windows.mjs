// B2's gesture windows (`.agent/contracts/g4.md` `## Budgets (g4c)` B2 + P2a), pure over one trace.
import { eventLatencies, presentedDraws, TraceError } from './trace.mjs';

/** @typedef {import('./trace.mjs').TraceEvent} TraceEvent */

/** A presentation agrees with a move's `EventLatency` end within this many µs (P2a). */
export const TOLERANCE = 500;

/**
 * Windows of one traced gesture, one per leg. A leg's moves = the `TOUCH_MOVED` slices begun
 * between its `budget:leg:<i>` and `budget:legend:<i>` marks. Its window = the presented graph
 * draws the leg OWNS: the page records each camera change with the leg whose input (or control)
 * made it, and a state-changing draw belongs to the leg of the change it shows — whenever it
 * presents, however long its frame (scientist-2 r5 E4). `EventLatency` agreement is a secondary
 * diagnostic, raw and split at the leg's last move: an architecture that draws from its own rAF
 * loop (Cytoscape) presents input effects no move's slice ends at.
 *
 * @param {TraceEvent[]} events
 * @param {number} legs
 * @param {{ owners: ReadonlyMap<number, number | null>, period: number,
 *   effective?: readonly ({ first?: number | null, last?: number | null } | null | undefined)[] }} options
 *   `owners` = per state-changing graph draw (`seq`), the leg owning the change it showed (a draw
 *   outside it never enters a window); `period` = the batch's `T` (ms); `effective[i]` = leg `i`'s
 *   first and last camera-changing input (µs, trace clock): recognition and the final update
 */
export const gestureWindows = (events, legs, { owners, period, effective = [] }) => {
  const draws = presentedDraws(events);
  const moves = eventLatencies(events, 'TOUCH_MOVED');
  /** @param {string} name */
  const markTs = (name) => {
    const mark = events.find((e) => e.name === name);
    if (mark === undefined) throw new TraceError(`no ${name} mark`);
    return mark.ts;
  };
  return Array.from({ length: legs }, (_, i) => {
    const from = markTs(`budget:leg:${String(i)}`);
    const to = markTs(`budget:legend:${String(i)}`);
    const group = moves.filter((m) => m.begin >= from && m.begin <= to);
    // A pinch generates two slices per tick (one per finger), sharing their timestamp: the
    // generator's rate counts distinct times.
    const ticks = [...new Set(group.map((m) => m.begin))].sort((a, b) => a - b);
    let maxGap = null;
    let longGaps = 0;
    for (let k = 1; k < ticks.length; k++) {
      const gap = /** @type {number} */ (ticks[k]) - /** @type {number} */ (ticks[k - 1]);
      maxGap = Math.max(maxGap ?? 0, gap);
      if (gap >= period * 1000) longGaps++;
    }
    const tickSpan =
      ticks.length < 2
        ? 0
        : /** @type {number} */ (ticks.at(-1)) - /** @type {number} */ (ticks[0]);
    const ends = (/** @type {number} */ t) => group.some((m) => Math.abs(m.end - t) <= TOLERANCE);
    // Graph draws alone: a calibration tick (generation -1) never belongs to a gesture.
    const inside = draws.filter(
      (d) => d.presented !== null && d.gen >= 0 && owners.get(d.seq) === i,
    );
    const presented = [...new Set(inside.map((d) => /** @type {number} */ (d.presented)))].sort(
      (a, b) => a - b,
    );
    // Presented later than one period past the leg's last move presented: no move's slice can end
    // there (a deferred update; scientist-2 r5 E1). Still a frame of the leg.
    const latest = group.length === 0 ? -Infinity : Math.max(...group.map((m) => m.end));
    const late = (/** @type {{ presented: number | null }} */ d) =>
      /** @type {number} */ (d.presented) > latest + period * 1000;
    const core = inside.filter((d) => !late(d));
    const agreeing = (/** @type {{ presented: number | null }} */ d) =>
      ends(/** @type {number} */ (d.presented));
    const firstMove = group[0];
    const lastMove = group.at(-1);
    const firstFrame = presented[0];
    const lastFrame = presented.at(-1);
    const recognized = effective[i]?.first ?? null;
    const settled = effective[i]?.last ?? null;
    return {
      moves: group.length,
      /** Distinct generated move times. */
      ticks: ticks.length,
      /** Distinct ticks per second over their own span (Hz); null under two. */
      rate: ticks.length < 2 ? null : (1e6 * (ticks.length - 1)) / tickSpan,
      /** Largest gap between consecutive distinct ticks (ms); null under two. */
      maxGap: maxGap === null ? null : maxGap / 1000,
      /** Distinct-tick gaps of at least one period T (c2i G9): recorded for the declared sensitivity, never graded. */
      longGaps,
      /** Generated span of the leg's moves (ms). */
      span:
        firstMove === undefined || lastMove === undefined
          ? 0
          : (lastMove.begin - firstMove.begin) / 1000,
      draws: inside.length,
      /** Distinct presentation times (ms), ascending. */
      presented: presented.map((t) => t / 1000),
      /** First move → first presented frame (ms): tap slop plus response, reported. */
      initial:
        firstFrame === undefined || firstMove === undefined
          ? null
          : (firstFrame - firstMove.begin) / 1000,
      /** The first camera-changing input → the first presented frame (ms): reported, never graded (b2r R2). */
      recognition:
        firstFrame === undefined || recognized === null ? null : (firstFrame - recognized) / 1000,
      /** The last camera-changing input → the window's last frame (ms): reported, never graded (b2r R2). */
      final: lastFrame === undefined || settled === null ? null : (lastFrame - settled) / 1000,
      /**
       * A leg whose moves presented fewer than two frames froze: one failure span from its first
       * move to its end mark or its owned frame, whichever is later — a lower bound, graded, never
       * dropped, never a measured frame interval (scientist-2 r5 F3).
       */
      freeze:
        group.length > 0 && presented.length < 2
          ? (Math.max(to, lastFrame ?? -Infinity) - (firstMove?.begin ?? from)) / 1000
          : null,
      /** Raw: the share of the window's draws presented at one of THAT leg's moves' ends. */
      agreement: inside.length === 0 ? 0 : inside.filter(agreeing).length / inside.length,
      unmatched: inside.filter((d) => !agreeing(d)).map((d) => d.seq),
      /** Draws presented after the leg's last move end + one period, by seq. */
      tail: inside.filter(late).map((d) => d.seq),
      /** The share over the rest; null when no draw is left. */
      coreAgreement: core.length === 0 ? null : core.filter(agreeing).length / core.length,
      coreUnmatched: core.filter((d) => !agreeing(d)).map((d) => d.seq),
    };
  });
};
