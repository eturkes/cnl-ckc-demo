// The generator's input checks (`.agent/contracts/g4.md` Input, scientist-2 r5 E3; `.agent/contracts/c2m.md` M15): a fault
// is the input's, never the renderer's. Pure over B2's gesture windows (`windows.mjs`) and the lock's records.

/** @typedef {{ moves: number, ticks: number, span: number, rate: number | null, maxGap: number | null }} Input */

/**
 * The generator delivered the intended input: at least two distinct ticks, at ≥ 90 % of its nominal rate (two moves per
 * display period) and no gap over two periods. Applied to the calibration lock and to every measured leg alike; `rate:
 * false` leaves the rate bar to a pool (M15), the rest kept.
 *
 * @param {{ ticks: number, rate: number | null, maxGap: number | null }} w
 * @param {number} period
 * @param {{ rate?: boolean }} [options]
 * @returns {string | null}
 */
export const generatorFault = (w, period, { rate = true } = {}) => {
  const nominal = 2000 / period;
  if (w.ticks < 2 || w.rate === null || w.maxGap === null)
    return `${String(w.ticks)} generated ticks`;
  if (!rate && !(Number.isFinite(w.rate) && w.rate > 0))
    return `generated ${String(w.rate)} ticks/s`;
  if (rate && w.rate < 0.9 * nominal)
    return `generated ${w.rate.toFixed(1)} ticks/s < ${(0.9 * nominal).toFixed(1)}`;
  if (w.maxGap > 2 * period)
    return `a ${w.maxGap.toFixed(1)} ms generator gap > ${(2 * period).toFixed(1)}`;
  return null;
};

/**
 * One leg against its locked record, in the order `intervalsOf` refuses: the generator, the move count, the span. The
 * text follows `input: `. `pooled` (M15) leaves the rate and move-count bars to `poolsFault`: a macOS generator that
 * drops a tick moves the gesture as far in the same span, so a slow leg is short of both.
 *
 * @param {Input} w
 * @param {Input} want
 * @param {number} period
 * @param {number} i
 * @param {{ pooled?: boolean }} [options]
 * @returns {string | null}
 */
export const legFault = (w, want, period, i, { pooled = false } = {}) => {
  const fault = generatorFault(w, period, { rate: !pooled });
  if (fault !== null) return `leg ${String(i)} ${fault}`;
  if (!pooled && w.moves < 0.9 * want.moves)
    return `${String(w.moves)} generated moves for ${String(want.moves)}`;
  if (w.span < 0.9 * want.span)
    return `leg ${String(i)} generated over ${w.span.toFixed(0)} ms for ${want.span.toFixed(0)}`;
  return null;
};

/**
 * M15: one run's rate and move-count bars over each direction's legs pooled — legs sharing one locked record — the
 * rate as distinct-tick intervals over the legs' own tick spans, `Σ (ticks − 1) / Σ ((ticks − 1) / rate)`, the moves
 * as `Σ moves ≥ 0.9 · Σ locked moves`; the first direction short of either named, else null. Every leg must already
 * have passed `legFault` pooled.
 *
 * @param {readonly Input[]} windows
 * @param {readonly Input[]} expected
 * @param {number} period
 * @returns {string | null}
 */
export const poolsFault = (windows, expected, period) => {
  if (windows.length !== expected.length || windows.length === 0)
    return `${String(windows.length)} windows for ${String(expected.length)}`;
  const bar = 0.9 * (2000 / period);
  /** @type {Map<Input, number[]>} */
  const groups = new Map();
  for (const [i, want] of expected.entries()) groups.set(want, [...(groups.get(want) ?? []), i]);
  for (const legs of groups.values()) {
    let intervals = 0;
    let seconds = 0;
    let moves = 0;
    let locked = 0;
    for (const i of legs) {
      const w = /** @type {Input} */ (windows[i]);
      if (w.ticks < 2 || w.rate === null || !(Number.isFinite(w.rate) && w.rate > 0))
        return `leg ${String(i)} has no rate to pool`;
      intervals += w.ticks - 1;
      seconds += (w.ticks - 1) / w.rate;
      moves += w.moves;
      locked += /** @type {Input} */ (expected[i]).moves;
    }
    const pooled = intervals / seconds;
    if (!(pooled >= bar))
      return `legs ${legs.join(', ')} generated ${pooled.toFixed(1)} ticks/s pooled < ${bar.toFixed(1)}`;
    if (moves < 0.9 * locked)
      return `legs ${legs.join(', ')} generated ${String(moves)} moves pooled for ${String(locked)}`;
  }
  return null;
};

/**
 * M15's scope: the rate bar pools on a darwin C2 `path:<arm>` zoom run alone; every other run reads it per leg.
 *
 * @param {{ platform: 'linux' | 'darwin', c2: boolean, scenario: string }} run
 * @returns {'pooled' | 'per-leg'}
 */
export const inputPolicy = ({ platform, c2, scenario }) =>
  platform === 'darwin' && c2 && scenario === 'zoom' ? 'pooled' : 'per-leg';

/**
 * c2m M16: how many measurements C2's lock may take per host — on macOS the generator drops ticks now and then, so a
 * refused lock is measured again (a fresh page in the same batch) rather than ending the experiment.
 */
export const LOCK_TRIES = /** @type {const} */ ({ linux: 1, darwin: 4 });

/**
 * c2m M16: the first measurement that passes the generator floor, at most `tries`; `onRefused(t, tries)` after each
 * refused one. `value` null = every measurement refused.
 *
 * @template T
 * @param {number} tries
 * @param {() => Promise<T | null>} measure
 * @param {(t: number, tries: number) => void} onRefused
 * @returns {Promise<{ value: T | null, tries: number }>}
 */
export const firstLock = async (tries, measure, onRefused) => {
  if (!Number.isInteger(tries) || tries < 1)
    throw new TypeError(`${String(tries)} lock measurements: not a positive integer`);
  for (let t = 1; t <= tries; t++) {
    const value = await measure();
    if (value !== null) return { value, tries: t };
    onRefused(t, tries);
  }
  return { value: null, tries };
};
