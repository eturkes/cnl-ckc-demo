/**
 * @typedef {import('./trace.mjs').TraceEvent} TraceEvent
 * @typedef {{first?: number | null, last?: number | null} | null} Effective
 * @typedef {{moves: number, span: number, draws: number, presented: number[], initial: number | null,
 * recognition: number | null, final: number | null, freeze: number | null, agreement: number,
 * unmatched: number[]}} GestureWindow
 */
export const TOLERANCE = 0;
/** @param {TraceEvent[]} _events @param {number} _legs @param {Effective[]} [_effective] @param {Set<number> | null} [_changed] @returns {GestureWindow[]} */
export function gestureWindows(_events, _legs, _effective = [], _changed = null) {
  return [];
}
