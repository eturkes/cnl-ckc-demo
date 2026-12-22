// The generator's input checks (`.agent/contracts/g4.md` Input, scientist-2 r5 E3): a fault is the input's, never the
// renderer's. Pure over B2's gesture windows (`windows.mjs`) and the lock's records. Per leg on every run of both hosts:
// c2m M15's pooled zoom reading and M16's repeated lock answered Chrome's skipped ticks alone and retired with them at c2i
// (`.agent/contracts/c2i.md` G5).

/** @typedef {{ moves: number, ticks: number, span: number, rate: number | null, maxGap: number | null }} Input */

/**
 * The generator delivered the intended input: at least two distinct ticks, at >= 90 % of its nominal rate (two moves per
 * display period) and no gap over two periods. Applied to the calibration lock and to every measured leg alike. A period
 * that is not a positive finite number reads as a fault before any bar (c2i G11): a NaN period passed every bar.
 *
 * @param {{ ticks: number, rate: number | null, maxGap: number | null }} w
 * @param {number} period
 * @returns {string | null}
 */
export const generatorFault = (w, period) => {
  if (!(Number.isFinite(period) && period > 0))
    return `period ${String(period)} ms: not a positive finite number`;
  const nominal = 2000 / period;
  if (w.ticks < 2 || w.rate === null || w.maxGap === null)
    return `${String(w.ticks)} generated ticks`;
  if (!(w.rate >= 0.9 * nominal))
    return `generated ${w.rate.toFixed(1)} ticks/s < ${(0.9 * nominal).toFixed(1)}`;
  if (!(w.maxGap <= 2 * period))
    return `a ${w.maxGap.toFixed(1)} ms generator gap > ${(2 * period).toFixed(1)}`;
  return null;
};

/**
 * One leg against its locked record, in the order `intervalsOf` refuses: the generator, the move count, the span. The
 * text follows `input: `.
 *
 * @param {Input} w
 * @param {Input} want
 * @param {number} period
 * @param {number} i
 * @returns {string | null}
 */
export const legFault = (w, want, period, i) => {
  const fault = generatorFault(w, period);
  if (fault !== null) return `leg ${String(i)} ${fault}`;
  if (w.moves < 0.9 * want.moves)
    return `${String(w.moves)} generated moves for ${String(want.moves)}`;
  if (w.span < 0.9 * want.span)
    return `leg ${String(i)} generated over ${w.span.toFixed(0)} ms for ${want.span.toFixed(0)}`;
  return null;
};
