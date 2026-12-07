// g4d K4 C2 (`.agent/contracts/g4d.md` K4, `g4d-appraisal.md` Q4): the direct comparison of the C0-eligible
// arms on one primary — 375 × 812 @ 3, B2(a) full-fit pan, missed slots / total slots — in 30 complete
// balanced blocks. Pure: the block schedule, the common-endpoint rule and the reading over the planned
// blocks; `select.mjs` holds the statistics (K5).
import { SEED } from './select.mjs';

/** The planned blocks: fixed before any data, no interim cut, no replacement. */
export const BLOCKS = 30;

/** @typedef {{ zoom: number, pan: { x: number, y: number } }} Camera */
/**
 * @typedef {{ order: readonly string[], admitted: boolean,
 *   runs: Readonly<Record<string, { missed: number, slots: number } | { refused: string }>> }} BlockRecord
 */

/** @param {readonly string[]} _arms @param {number} [_seed] @returns {string[][]} */
export const blockOrders = (_arms, _seed = SEED) => [];

/** @param {readonly (Camera | null)[]} _ends @param {readonly Camera[]} _reference @param {number} _dpr @returns {string | null} */
export const endpointFault = (_ends, _reference, _dpr) => null;

/**
 * @param {readonly BlockRecord[]} _records @param {readonly string[]} _arms
 * @param {{ planned?: number, seed?: number, resamples?: number, margin?: number }} [_options]
 * @returns {{ planned: number, whole: number, conclusion: string | null,
 *   blocks: import('./select.mjs').Block[], ratios: Record<string, number> | null,
 *   contrasts: import('./select.mjs').Contrast[], positions: Record<string, number[]> | null,
 *   halves: Record<string, [number, number]> | null }}
 */
export const c2Reading = (_records, _arms, _options = {}) => ({
  planned: 0,
  whole: 0,
  conclusion: null,
  blocks: [],
  ratios: null,
  contrasts: [],
  positions: null,
  halves: null,
});
