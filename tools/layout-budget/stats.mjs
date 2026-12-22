// Budget statistics (`.agent/contracts/g4.md` `## Budgets (g4c)` `Statistics`): nearest-rank
// quantiles, one-sided order-statistic bounds from Binomial(n, p), presented-frame cadence and a
// seeded cluster bootstrap. Pure; every verdict of `pnpm layout:budget` comes from here.

/** @typedef {'pass' | 'fail' | 'inconclusive'} Verdict */

/** @param {readonly number[]} sample */
const sorted = (sample) => [...sample].sort((a, b) => a - b);

/** @param {readonly number[]} sample @param {number} p */
const guard = (sample, p) => {
  if (sample.length === 0) throw new RangeError('an empty sample has no quantile');
  if (!(p > 0 && p <= 1)) throw new RangeError(`p must lie in (0, 1]; got ${String(p)}`);
};

/**
 * Nearest rank: the ⌈p·n⌉-th smallest value.
 *
 * @param {readonly number[]} sample
 * @param {number} p
 * @returns {number}
 */
export const quantile = (sample, p) => {
  guard(sample, p);
  return /** @type {number} */ (sorted(sample)[Math.ceil(p * sample.length) - 1]);
};

/**
 * P(Bin(n, p) ≤ k) for every k in 0…n, summed in log space so n in the hundreds stays exact to
 * double precision.
 *
 * @param {number} n
 * @param {number} p
 * @returns {number[]}
 */
const binomialCdf = (n, p) => {
  /** @type {number[]} */
  const pmf = [];
  let logChoose = 0;
  for (let k = 0; k <= n; k++) {
    if (k > 0) logChoose += Math.log(n - k + 1) - Math.log(k);
    const logP =
      p === 0
        ? k === 0
          ? 0
          : -Infinity
        : p === 1
          ? k === n
            ? 0
            : -Infinity
          : logChoose + k * Math.log(p) + (n - k) * Math.log(1 - p);
    pmf.push(Math.exp(logP));
  }
  /** @type {number[]} */
  const cdf = [];
  let total = 0;
  for (const mass of pmf) cdf.push((total += mass));
  return cdf;
};

/**
 * The one-sided upper confidence bound of the population `p`-quantile: x₍k₎ with k the smallest
 * rank such that P(Bin(n, p) <= k − 1) >= confidence; null when no rank <= n reaches it.
 *
 * @param {readonly number[]} sample
 * @param {number} p
 * @param {number} [confidence]
 * @returns {number | null}
 */
export const upperBound = (sample, p, confidence = 0.95) => {
  guard(sample, p);
  const n = sample.length;
  const cdf = binomialCdf(n, p);
  for (let k = 1; k <= n; k++)
    if (/** @type {number} */ (cdf[k - 1]) >= confidence)
      return /** @type {number} */ (sorted(sample)[k - 1]);
  return null;
};

/**
 * The one-sided lower confidence bound: x₍k₎ with k the largest rank such that
 * P(Bin(n, p) >= k) >= confidence; null when no rank >= 1 reaches it.
 *
 * @param {readonly number[]} sample
 * @param {number} p
 * @param {number} [confidence]
 * @returns {number | null}
 */
export const lowerBound = (sample, p, confidence = 0.95) => {
  guard(sample, p);
  const n = sample.length;
  const cdf = binomialCdf(n, p);
  for (let k = n; k >= 1; k--) {
    const atLeast = 1 - /** @type {number} */ (cdf[k - 1]);
    if (atLeast >= confidence) return /** @type {number} */ (sorted(sample)[k - 1]);
  }
  return null;
};

/**
 * @param {{ lower: number | null, upper: number | null }} bounds
 * @param {number} threshold
 * @returns {Verdict}
 */
const verdictOf = ({ lower, upper }, threshold) =>
  upper !== null && upper <= threshold
    ? 'pass'
    : lower !== null && lower > threshold
      ? 'fail'
      : 'inconclusive';

/**
 * One quantile clause: its estimate, both bounds and its verdict against `threshold`.
 *
 * @param {readonly number[]} sample
 * @param {number} p
 * @param {number} threshold
 */
export const quantileClaim = (sample, p, threshold) => {
  const bounds = { lower: lowerBound(sample, p), upper: upperBound(sample, p) };
  return {
    n: sample.length,
    estimate: quantile(sample, p),
    ...bounds,
    verdict: verdictOf(bounds, threshold),
  };
};

/**
 * The display slots a run's intervals span, and those that showed no new graph frame (C2's counts):
 * an interval spans round(Δ/T) slots and misses all but its last.
 *
 * @param {readonly number[]} intervals
 * @param {number} period
 * @returns {{ missed: number, slots: number }}
 */
export const slotCounts = (intervals, period) => {
  let slots = 0;
  let missed = 0;
  for (const delta of intervals) {
    // An interval under half a period still occupies its own slot: a frame was presented.
    const n = Math.max(1, Math.round(delta / period));
    slots += n;
    missed += n - 1;
  }
  return { missed, slots };
};

/**
 * Σ(round(Δ/T) − 1) / Σ round(Δ/T): the share of display periods that showed no new graph frame.
 *
 * @param {readonly number[]} intervals
 * @param {number} period
 * @returns {number}
 */
export const missedFraction = (intervals, period) => {
  const { missed, slots } = slotCounts(intervals, period);
  return slots === 0 ? 0 : missed / slots;
};

/**
 * Intervals between consecutive presentations and their summary.
 *
 * @param {readonly number[]} presented ascending presentation times
 * @param {number} period
 */
export const cadence = (presented, period) => {
  // Equal times are one presented frame (two draws in one vsync show as one).
  const distinct = presented.filter((t, i) => i === 0 || t !== presented[i - 1]);
  if (distinct.length < 2)
    throw new RangeError('cadence needs at least two distinct presentations');
  const intervals = distinct.slice(1).map((t, i) => t - /** @type {number} */ (distinct[i]));
  return {
    intervals,
    p50: quantile(intervals, 0.5),
    p95: quantile(intervals, 0.95),
    max: Math.max(...intervals),
    missed: missedFraction(intervals, period),
  };
};

/** mulberry32: a seeded 32-bit generator, so one seed gives one bootstrap interval. */
/** @param {number} seed */
export const generator = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * Percentile interval of `statistic` over resamples of whole runs (the run is the independent
 * unit; its frames are not).
 *
 * @param {readonly (readonly number[])[]} runs
 * @param {(pooled: number[]) => number} statistic
 * @param {{ resamples?: number, seed: number, confidence?: number }} options
 * @returns {{ lower: number, upper: number }}
 */
export const clusterBootstrap = (
  runs,
  statistic,
  { resamples = 10000, seed, confidence = 0.95 },
) => {
  if (runs.length === 0) throw new RangeError('a bootstrap needs at least one run');
  const random = generator(seed);
  /** @type {number[]} */
  const values = [];
  for (let r = 0; r < resamples; r++) {
    /** @type {number[]} */
    const pooled = [];
    for (let i = 0; i < runs.length; i++)
      pooled.push(.../** @type {readonly number[]} */ (runs[Math.floor(random() * runs.length)]));
    values.push(statistic(pooled));
  }
  // Decimal tails: (1 − 0.95) / 2 is 0.025000000000000022 in binary, which ranks 251 of 10,000.
  const tail = Number(((1 - confidence) / 2).toPrecision(12));
  const head = Number((1 - tail).toPrecision(12));
  return { lower: quantile(values, Math.max(tail, 1 / resamples)), upper: quantile(values, head) };
};

/**
 * A claim of several clauses passes when every clause passes and fails when any fails.
 *
 * @param {readonly Verdict[]} verdicts
 * @returns {Verdict}
 */
export const combine = (verdicts) =>
  verdicts.some((v) => v === 'fail')
    ? 'fail'
    : verdicts.length > 0 && verdicts.every((v) => v === 'pass')
      ? 'pass'
      : 'inconclusive';

/**
 * Fixed n (D8): a claim short of its planned valid samples cannot pass; it may still fail.
 *
 * @param {number} got
 * @param {number} planned
 * @param {Verdict} verdict
 * @returns {Verdict}
 */
export const nVerdict = (got, planned, verdict) =>
  verdict === 'pass' && got < planned ? 'inconclusive' : verdict;

export { verdictOf };
