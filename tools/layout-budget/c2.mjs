// g4d K4 C2 (`.agent/contracts/g4d.md` K4, `g4d-appraisal.md` Q4): the direct comparison of the C0-eligible
// arms on one primary — 375 × 812 @ 3, B2(a) full-fit pan, missed slots / total slots — in 30 complete
// balanced blocks. Pure: the block schedule, the common-endpoint rule and the reading over the planned
// blocks; `select.mjs` holds the statistics (K5).
import { SEED, pairedContrasts } from './select.mjs';
import { generator } from './stats.mjs';

/** The planned blocks: fixed before any data, no interim cut, no replacement. */
export const BLOCKS = 30;

/** @typedef {{ zoom: number, pan: { x: number, y: number } }} Camera */
/**
 * One planned block as run: its arm order, whether its batch was admitted before and after, and each
 * arm's counts or the refusal of its run.
 *
 * @typedef {{ order: readonly string[], admitted: boolean,
 *   runs: Readonly<Record<string, { missed: number, slots: number } | { refused: string }>> }} BlockRecord
 */

/** Every order of the arms. @param {readonly string[]} arms @returns {string[][]} */
const permutations = (arms) =>
  arms.length <= 1
    ? [[...arms]]
    : arms.flatMap((a, i) =>
        permutations([...arms.slice(0, i), ...arms.slice(i + 1)]).map((rest) => [a, ...rest]),
      );

/**
 * The planned arm orders: rounds of every permutation once (three arms: five rounds of six; two:
 * fifteen of two), each round shuffled by the seeded generator — every arm runs equally often at every
 * place, and no round's order is the experimenter's.
 *
 * @param {readonly string[]} arms
 * @param {number} [seed]
 * @returns {string[][]}
 */
export const blockOrders = (arms, seed = SEED) => {
  if (arms.length < 2 || arms.length > 3 || new Set(arms).size !== arms.length)
    throw new RangeError(`C2 compares two or three distinct arms, got ${arms.join(', ')}`);
  const orders = permutations(arms);
  const random = generator(seed);
  /** @type {string[][]} */
  const schedule = [];
  for (let round = 0; round < BLOCKS / orders.length; round++) {
    const deck = [...orders];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const held = /** @type {string[]} */ (deck[i]);
      deck[i] = /** @type {string[]} */ (deck[j]);
      deck[j] = held;
    }
    schedule.push(...deck);
  }
  return schedule;
};

/**
 * A run's leg ends against the common commanded endpoints (Q4: the same displacement, zoom and view,
 * ≤ 0.5 device px): the first leg that ends elsewhere, by name; null when every leg ends there.
 *
 * @param {readonly (Camera | null)[]} ends
 * @param {readonly Camera[]} reference
 * @param {number} dpr
 * @returns {string | null}
 */
export const endpointFault = (ends, reference, dpr) => {
  if (ends.length !== reference.length)
    return `${String(ends.length)} leg ends for ${String(reference.length)}`;
  for (const [i, end] of ends.entries()) {
    const want = /** @type {Camera} */ (reference[i]);
    if (end === null) return `leg ${String(i)} holds no end camera`;
    if (Math.abs(end.zoom / want.zoom - 1) > 1e-9)
      return `leg ${String(i)} ends at zoom ${String(end.zoom)} for ${String(want.zoom)}`;
    const off = Math.hypot(end.pan.x - want.pan.x, end.pan.y - want.pan.y) * dpr;
    if (off > 0.5)
      return `leg ${String(i)} ends ${off.toFixed(2)} device px off the common endpoint`;
  }
  return null;
};

/**
 * The C2 reading over the planned blocks. A block counts only whole — its batch admitted, every arm's
 * run counted — and fewer whole blocks than planned give no speed conclusion: no ratio, contrast or
 * order reading is computed (no interim cut). Beside the contrasts, two readings for the appraisal of an
 * order or thermal effect: each arm's pooled missed share at each place of the order, and over the
 * first and the second half of the blocks.
 *
 * @param {readonly BlockRecord[]} records
 * @param {readonly string[]} arms
 * @param {{ planned?: number, seed?: number, resamples?: number, margin?: number }} [options]
 * @returns {{ planned: number, whole: number, conclusion: string | null,
 *   blocks: import('./select.mjs').Block[], ratios: Record<string, number> | null,
 *   contrasts: import('./select.mjs').Contrast[], positions: Record<string, number[]> | null,
 *   halves: Record<string, [number, number]> | null }}
 */
export const c2Reading = (records, arms, { planned = BLOCKS, ...options } = {}) => {
  if (records.length > planned)
    throw new RangeError(`C2 planned ${String(planned)} blocks, got ${String(records.length)}`);
  /** @type {{ index: number, order: readonly string[], counts: Record<string, { missed: number, slots: number }> }[]} */
  const whole = [];
  for (const [index, r] of records.entries()) {
    /** @type {Record<string, { missed: number, slots: number }>} */
    const counts = {};
    for (const arm of arms) {
      const run = r.runs[arm];
      if (run !== undefined && !('refused' in run)) counts[arm] = run;
    }
    if (r.admitted && Object.keys(counts).length === arms.length)
      whole.push({ index, order: r.order, counts });
  }
  const blocks = whole.map((b) => ({ order: b.order.join('>'), counts: b.counts }));
  if (whole.length < planned)
    return {
      planned,
      whole: whole.length,
      conclusion: `no speed conclusion: ${String(whole.length)} of ${String(planned)} whole blocks`,
      blocks,
      ratios: null,
      contrasts: [],
      positions: null,
      halves: null,
    };
  /** @param {typeof whole} set @param {string} arm */
  const share = (set, arm) => {
    let missed = 0;
    let slots = 0;
    for (const b of set) {
      missed += b.counts[arm]?.missed ?? 0;
      slots += b.counts[arm]?.slots ?? 0;
    }
    return slots === 0 ? NaN : missed / slots;
  };
  const { ratios, contrasts } = pairedContrasts(blocks, arms, options);
  return {
    planned,
    whole: whole.length,
    conclusion: null,
    blocks,
    ratios,
    contrasts,
    positions: Object.fromEntries(
      arms.map((arm) => [
        arm,
        arms.map((_, place) =>
          share(
            whole.filter((b) => b.order[place] === arm),
            arm,
          ),
        ),
      ]),
    ),
    halves: Object.fromEntries(
      arms.map((arm) => [
        arm,
        /** @type {[number, number]} */ ([
          share(
            whole.filter((b) => b.index < planned / 2),
            arm,
          ),
          share(
            whole.filter((b) => b.index >= planned / 2),
            arm,
          ),
        ]),
      ]),
    ),
  };
};
