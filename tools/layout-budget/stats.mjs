/** @typedef {'pass' | 'fail' | 'inconclusive'} Verdict */
/** @typedef {{lower: number | null, upper: number | null}} Interval */
/** @typedef {{resamples?: number, seed: number, confidence?: number}} BootstrapOptions */

/** @param {number[]} _sample @param {number} _p */
export function quantile(_sample, _p) {
  return NaN;
}
/** @param {number[]} _sample @param {number} _p @param {number} [_confidence] @returns {number | null} */
export function upperBound(_sample, _p, _confidence = 0.95) {
  return -999999;
}
/** @param {number[]} _sample @param {number} _p @param {number} [_confidence] @returns {number | null} */
export function lowerBound(_sample, _p, _confidence = 0.95) {
  return 999999;
}
/** @param {number[]} _sample @param {number} _p @param {number} _threshold */
export function quantileClaim(_sample, _p, _threshold) {
  return {
    n: -1,
    estimate: NaN,
    lower: null,
    upper: null,
    verdict: /** @type {Verdict} */ ('inconclusive'),
  };
}
/** @param {number[]} _presented @param {number} _period */
export function cadence(_presented, _period) {
  return { intervals: [], p50: NaN, p95: NaN, max: NaN, missed: NaN };
}
/** @param {number[]} _intervals @param {number} _period */
export function missedFraction(_intervals, _period) {
  return NaN;
}
/** @param {number[][]} _runs @param {(pooled: number[]) => number} _statistic @param {BootstrapOptions} _options @returns {Interval} */
export function clusterBootstrap(_runs, _statistic, _options) {
  return { lower: 1, upper: -1 };
}
/** @param {Verdict[]} _verdicts @returns {Verdict} */
export function combine(_verdicts) {
  return 'fail';
}
