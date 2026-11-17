/**
 * @typedef {import('./trace.mjs').TraceEvent} TraceEvent
 * @typedef {{first?: number | null, last?: number | null} | null} Effective
 * @typedef {{moves: number, ticks: number, rate: number | null, maxGap: number | null,
 * span: number, draws: number, presented: number[], initial: number | null,
 * recognition: number | null, final: number | null, freeze: number | null, agreement: number,
 * unmatched: number[], tail: number[], coreAgreement: number | null, coreUnmatched: number[]}} GestureWindow
 * @typedef {{owners: Map<number, number | null>, period: number, effective?: Effective[]}} WindowOptions
 */
export const TOLERANCE = 0;
/** @param {TraceEvent[]} _events @param {number} _legs @param {WindowOptions} _options @returns {GestureWindow[]} */
export function gestureWindows(_events, _legs, _options) {
  return [];
}
