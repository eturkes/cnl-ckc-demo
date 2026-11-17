// Independent test-branch reference; MAIN's implementation is not derived from this file.
/** @typedef {'pass' | 'fail' | 'inconclusive'} Verdict */
/** @typedef {{lower: number, upper: number}} Interval */
/** @typedef {{resamples?: number, seed: number, confidence?: number}} BootstrapOptions */

/** @param {number[]} sample @param {number} p */
function validate(sample, p) {
  if (!sample.length || !(p > 0 && p <= 1)) throw new RangeError('sample or quantile');
}

/** @param {number[]} sample @param {number} p */
export function quantile(sample, p) {
  validate(sample, p);
  return /** @type {number} */ (
    [...sample].sort((a, b) => a - b)[Math.ceil(p * sample.length) - 1]
  );
}

// Direct PMF summation differs from the suite's exact integer arithmetic.
/** @param {number} n @param {number} p */
function masses(n, p) {
  const terms = [];
  let coefficient = 1;
  for (let i = 0; i <= n; i++) {
    terms.push(coefficient * p ** i * (1 - p) ** (n - i));
    coefficient *= (n - i) / (i + 1);
  }
  return terms;
}

/** @param {number[]} sample @param {number} p @param {number} [confidence] @returns {number | null} */
export function upperBound(sample, p, confidence = 0.95) {
  validate(sample, p);
  const ordered = [...sample].sort((a, b) => a - b);
  const terms = masses(sample.length, p);
  let cdf = 0;
  for (let k = 1; k <= sample.length; k++) {
    cdf += terms[k - 1] ?? 0;
    if (cdf >= confidence) return ordered[k - 1] ?? null;
  }
  return null;
}

/** @param {number[]} sample @param {number} p @param {number} [confidence] @returns {number | null} */
export function lowerBound(sample, p, confidence = 0.95) {
  validate(sample, p);
  const ordered = [...sample].sort((a, b) => a - b);
  const terms = masses(sample.length, p);
  let tail = 0;
  for (let k = sample.length; k >= 1; k--) {
    tail += terms[k] ?? 0;
    if (tail >= confidence) return ordered[k - 1] ?? null;
  }
  return null;
}

/** @param {number[]} sample @param {number} p @param {number} threshold */
export function quantileClaim(sample, p, threshold) {
  const estimate = quantile(sample, p);
  const lower = lowerBound(sample, p);
  const upper = upperBound(sample, p);
  const verdict = /** @type {Verdict} */ (
    upper !== null && upper <= threshold
      ? 'pass'
      : lower !== null && lower > threshold
        ? 'fail'
        : 'inconclusive'
  );
  return { n: sample.length, estimate, lower, upper, verdict };
}

/** @param {number[]} intervals @param {number} period */
export function missedFraction(intervals, period) {
  if (!intervals.length) return 0;
  let missed = 0;
  let total = 0;
  for (const delta of intervals) {
    const frames = Math.max(1, Math.round(delta / period));
    total += frames;
    missed += frames - 1;
  }
  return missed / total;
}

/** @param {number[]} presented @param {number} period */
export function cadence(presented, period) {
  const unique = [...new Set(presented)];
  if (unique.length < 2) throw new RangeError('two distinct presentations required');
  const intervals = unique.slice(1).map((time, i) => time - /** @type {number} */ (unique[i]));
  return {
    intervals,
    p50: quantile(intervals, 0.5),
    p95: quantile(intervals, 0.95),
    max: Math.max(...intervals),
    missed: missedFraction(intervals, period),
  };
}

/** @param {number} seed */
function generator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let word = Math.imul(state ^ (state >>> 15), state | 1);
    word ^= word + Math.imul(word ^ (word >>> 7), word | 61);
    return ((word ^ (word >>> 14)) >>> 0) / 4294967296;
  };
}

/** @param {number[][]} runs @param {(pooled: number[]) => number} statistic @param {BootstrapOptions} options @returns {Interval} */
export function clusterBootstrap(runs, statistic, { resamples = 10000, seed, confidence = 0.95 }) {
  const random = generator(seed);
  const statistics = [];
  for (let r = 0; r < resamples; r++) {
    const pooled = [];
    for (let i = 0; i < runs.length; i++) {
      pooled.push(...(runs[Math.floor(random() * runs.length)] ?? []));
    }
    statistics.push(statistic(pooled));
  }
  const alpha = Number(((1 - confidence) / 2).toPrecision(12));
  const high = Number((1 - (1 - confidence) / 2).toPrecision(12));
  return { lower: quantile(statistics, alpha), upper: quantile(statistics, high) };
}

/** @param {Verdict[]} verdicts @returns {Verdict} */
export function combine(verdicts) {
  if (verdicts.some((value) => value === 'fail')) return 'fail';
  if (verdicts.length && verdicts.every((value) => value === 'pass')) return 'pass';
  return 'inconclusive';
}
