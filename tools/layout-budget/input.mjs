// c2m red witness: the original per-leg generator check (moved), the new seams stubbed.
export const generatorFault = (w, period) => {
  const nominal = 2000 / period;
  if (w.ticks < 2 || w.rate === null || w.maxGap === null) return `${String(w.ticks)} generated ticks`;
  if (w.rate < 0.9 * nominal) return `generated ${w.rate.toFixed(1)} ticks/s < ${(0.9 * nominal).toFixed(1)}`;
  if (w.maxGap > 2 * period) return `a ${w.maxGap.toFixed(1)} ms generator gap > ${(2 * period).toFixed(1)}`;
  return null;
};
export const legFault = (w, want, period, i) => {
  const fault = generatorFault(w, period);
  if (fault !== null) return `leg ${String(i)} ${fault}`;
  if (w.moves < 0.9 * want.moves) return `${String(w.moves)} generated moves for ${String(want.moves)}`;
  if (w.span < 0.9 * want.span) return `leg ${String(i)} generated over ${w.span.toFixed(0)} ms for ${want.span.toFixed(0)}`;
  return null;
};
export const poolsFault = () => null;
export const inputPolicy = () => 'per-leg';
