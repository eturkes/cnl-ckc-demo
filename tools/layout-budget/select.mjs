// g4d K5: the spike selection rule, fixed before any C2 data (`.agent/contracts/g4d.md` K5,
// `g4d-appraisal.md` Q5). Pure. C2 = complete balanced blocks, one full-fit pan per arm each; an arm's
// statistic = Σ missed display slots / Σ slots over its blocks; contrasts = paired differences in
// percentage points, from a paired block bootstrap stratified by each block's arm order.
import { generator, quantile } from './stats.mjs';

export const SEED = 20261117;
export const RESAMPLES = 10000;
/** One fewer miss per 100 display slots: the smallest difference that counts as a win. */
export const MARGIN = 1;

/** @typedef {{ order: string, counts: Readonly<Record<string, { missed: number, slots: number }>> }} Block */
/**
 * @typedef {{ i: string, j: string, estimate: number, lower: number, upper: number,
 *   dominant: string | null, withinMargin: boolean }} Contrast
 */

/** Two-sided percentile tails for m simultaneous contrasts (Bonferroni over a 95 % family). @param {number} m */
export const tails = (m) => {
  if (!Number.isInteger(m) || m < 1)
    throw new RangeError(`tails need m >= 1 contrasts, got ${String(m)}`);
  const tail = Number((0.025 / m).toPrecision(12));
  return /** @type {const} */ ([tail, Number((1 - tail).toPrecision(12))]);
};

/** @param {readonly Block[]} blocks @param {string} arm */
const ratio = (blocks, arm) => {
  let missed = 0;
  let slots = 0;
  for (const b of blocks) {
    const c = /** @type {{ missed: number, slots: number }} */ (b.counts[arm]);
    missed += c.missed;
    slots += c.slots;
  }
  if (slots <= 0) throw new RangeError(`arm ${arm} holds no display slots`);
  return missed / slots;
};

/**
 * Every paired contrast among `arms` (fixed before timing; k never shrinks after it).
 *
 * @param {readonly Block[]} blocks
 * @param {readonly string[]} arms
 * @param {{ seed?: number, resamples?: number, margin?: number }} [options]
 * @returns {{ ratios: Record<string, number>, contrasts: Contrast[] }}
 */
export const pairedContrasts = (
  blocks,
  arms,
  { seed = SEED, resamples = RESAMPLES, margin = MARGIN } = {},
) => {
  if (blocks.length === 0) throw new RangeError('C2 needs at least one complete block');
  blocks.forEach((b, n) => {
    for (const arm of arms)
      if (b.counts[arm] === undefined) throw new RangeError(`block ${String(n)} lacks arm ${arm}`);
  });
  const ratios = Object.fromEntries(arms.map((a) => [a, ratio(blocks, a)]));
  /** @type {[string, string][]} */
  const pairs = arms.flatMap((i, x) =>
    arms.slice(x + 1).map((j) => /** @type {[string, string]} */ ([i, j])),
  );
  if (pairs.length === 0) return { ratios, contrasts: [] };
  /** @type {Map<string, Block[]>} */
  const strata = new Map();
  for (const b of blocks) strata.set(b.order, [...(strata.get(b.order) ?? []), b]);
  const random = generator(seed);
  /** @type {number[][]} */
  const draws = pairs.map(() => []);
  for (let r = 0; r < resamples; r++) {
    /** @type {Block[]} */
    const sample = [];
    // Whole blocks, within each arm-order stratum, at its own size: never frames, never arms apart.
    for (const group of strata.values())
      for (let n = 0; n < group.length; n++)
        sample.push(/** @type {Block} */ (group[Math.floor(random() * group.length)]));
    pairs.forEach(([i, j], p) => draws[p]?.push(100 * (ratio(sample, i) - ratio(sample, j))));
  }
  const [low, high] = tails(pairs.length);
  const contrasts = pairs.map(([i, j], p) => {
    const values = /** @type {number[]} */ (draws[p]);
    const lower = quantile(values, low);
    const upper = quantile(values, high);
    const estimate = 100 * (ratio(blocks, i) - ratio(blocks, j));
    return {
      i,
      j,
      estimate,
      lower,
      upper,
      dominant: upper < -margin ? i : lower > margin ? j : null,
      withinMargin: lower >= -margin && upper <= margin,
    };
  });
  return { ratios, contrasts };
};

/** K5's registered stack order (`.agent/contracts/g4d.md` K5): the own WebGL2 two-layer arm, then sigma.js. */
export const K5_ORDER = Object.freeze(['gl2', 'sigma']);

/**
 * @param {readonly string[]} c2Arms
 * @returns {string[]} the two-layer preference K5 reads: its registered order filtered to the C2 arms,
 *   never the order the command named them in (k3u P8)
 */
export const k5Prefer = (c2Arms) => K5_ORDER.filter((arm) => c2Arms.includes(arm));

/**
 * The K5 choice among arms that passed every required budget (`qualifiers`). `prefer` orders the
 * two-layer arms (own WebGL2 before sigma.js); `oneSurface` names arms that composite the label sheet
 * in GL, chosen over a viable two-layer arm only on demonstrated superiority (user ruling).
 *
 * @param {readonly Contrast[]} contrasts
 * @param {readonly string[]} qualifiers
 * @param {{ prefer: readonly string[], oneSurface: readonly string[] }} order
 * @returns {{ choice: string | null, winner: string | null, undominated: string[], reason: string }}
 */
export const selectArm = (contrasts, qualifiers, { prefer, oneSurface }) => {
  if (qualifiers.length === 0)
    return { choice: null, winner: null, undominated: [], reason: 'no arm qualified: no choice' };
  /** @param {string} a @param {string} b */
  const contrast = (a, b) => {
    const c = contrasts.find((x) => (x.i === a && x.j === b) || (x.i === b && x.j === a));
    if (c === undefined) throw new RangeError(`unresolved: no planned comparison ${a}–${b}`);
    return c;
  };
  /** @param {string} a @param {string} b */
  const dominates = (a, b) => contrast(a, b).dominant === a;
  if (qualifiers.length === 1) {
    const only = /** @type {string} */ (qualifiers[0]);
    return {
      choice: oneSurface.includes(only) ? null : only,
      winner: null,
      undominated: [only],
      reason: oneSurface.includes(only)
        ? 'only the one-surface arm qualified: a topology ruling, not a speed result'
        : 'the only qualifier: provisional by capability, no comparative win',
    };
  }
  const winner =
    qualifiers.find((a) => qualifiers.every((b) => b === a || dominates(a, b))) ?? null;
  if (winner !== null)
    return {
      choice: winner,
      winner,
      undominated: [winner],
      reason: 'dominates every other qualifier',
    };
  const undominated = qualifiers.filter((a) => !qualifiers.some((b) => b !== a && dominates(b, a)));
  const twoLayer = prefer.find((a) => undominated.includes(a) && !oneSurface.includes(a));
  return {
    choice: twoLayer ?? null,
    winner: null,
    undominated,
    reason:
      twoLayer === undefined
        ? 'no demonstrated speed winner and no undominated two-layer arm: a topology ruling'
        : 'no demonstrated speed winner: the first undominated two-layer arm',
  };
};
