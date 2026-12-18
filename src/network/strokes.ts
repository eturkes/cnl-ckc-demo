// The g4b line ideal both geometry backends draw (`.agent/contracts/g4.md` `### Geometry backends`,
// `Shared pure modules`). Expressions and their operation order are g4b's: `layout:check` compares
// the 2D route's paths at 1e-6, so a reordered expression moves it.

/** Screen px between parallel lines of one concept pair, at their middle. */
export const PARALLEL_STEP = 10;
export const ARROW_LENGTH = 7;
export const ARROW_HALF_WIDTH = 3;

/**
 * A view's drawn lines (node indices, view order) → each line's offset in parallel steps: the
 * `k`-th of an unordered pair's `n` lines sits `k − (n − 1)/2` steps out, a pair drawing one line
 * draws it straight.
 */
export const fanOffsets = (
  lines: readonly { readonly source: number; readonly target: number }[],
): Float64Array => {
  const pairs = new Map<string, number[]>();
  for (const [i, { source, target }] of lines.entries()) {
    const key =
      source < target
        ? `${String(source)} ${String(target)}`
        : `${String(target)} ${String(source)}`;
    const members = pairs.get(key);
    if (members === undefined) pairs.set(key, [i]);
    else members.push(i);
  }
  const bend = new Float64Array(lines.length);
  for (const members of pairs.values())
    for (const [k, i] of members.entries()) {
      const { source, target } = lines[i] as { source: number; target: number };
      // Each line's normal turns with its direction; the sign undoes that, so one pair's offsets
      // share one side convention whichever way each line points.
      bend[i] = (k - (members.length - 1) / 2) * (source < target ? 1 : -1);
    }
  return bend;
};

/**
 * One line's shape from its source point `a`, target point `b`, the target's `rim` (radius + 1)
 * and its fan offset → `out[0..9]` = start, end, control (`NaN` when straight), head left, head
 * right; the head's tip is the end. `false`, `out` untouched, where `a` = `b`.
 */
export const lineShape = (
  ax: number,
  ay: number,
  bx: number,
  by: number,
  rim: number,
  bent: number,
  out: Float64Array,
): boolean => {
  const length = Math.hypot(bx - ax, by - ay);
  if (length === 0) return false;
  // The line stops `rim` short of the target's point, on the straight line between the points.
  const ex = bx - ((bx - ax) / length) * rim;
  const ey = by - ((by - ay) / length) * rim;
  // A bent line's control point sits twice its offset out from the middle of its own ends, so the
  // curve's middle sits at the offset from the line it draws (measured from the points' centres
  // instead, a short line's bend read 3.0 px for 5).
  const offset = 2 * bent * PARALLEL_STEP;
  const cx = (ax + ex) / 2 - ((by - ay) / length) * offset;
  const cy = (ay + ey) / 2 + ((bx - ax) / length) * offset;
  // The head follows a curve's last tangent, a straight line's source → target heading (whose own
  // length is 0 where the source touches the target's rim).
  const tl = bent === 0 ? 0 : Math.hypot(ex - cx, ey - cy);
  const ux = tl > 0 ? (ex - cx) / tl : (bx - ax) / length;
  const uy = tl > 0 ? (ey - cy) / tl : (by - ay) / length;
  out[0] = ax;
  out[1] = ay;
  out[2] = ex;
  out[3] = ey;
  out[4] = bent === 0 ? NaN : cx;
  out[5] = bent === 0 ? NaN : cy;
  out[6] = ex - ux * ARROW_LENGTH - uy * ARROW_HALF_WIDTH;
  out[7] = ey - uy * ARROW_LENGTH + ux * ARROW_HALF_WIDTH;
  out[8] = ex - ux * ARROW_LENGTH + uy * ARROW_HALF_WIDTH;
  out[9] = ey - uy * ARROW_LENGTH - ux * ARROW_HALF_WIDTH;
  return true;
};
