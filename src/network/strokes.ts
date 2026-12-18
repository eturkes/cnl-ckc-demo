export const PARALLEL_STEP = 10;
export const ARROW_LENGTH = 7;
export const ARROW_HALF_WIDTH = 3;

export function fanOffsets(lines: readonly { source: number; target: number }[]): Float64Array {
  const groups = new Map<string, number[]>();
  lines.forEach(({ source, target }, i) => {
    const key = [Math.min(source, target), Math.max(source, target)].join(':');
    const group = groups.get(key);
    if (group === undefined) groups.set(key, [i]);
    else group.push(i);
  });
  const offsets = new Float64Array(lines.length);
  for (const group of groups.values()) {
    group.forEach((i, k) => {
      const pair = lines[i];
      if (pair === undefined) throw new Error('missing line');
      offsets[i] = (k - (group.length - 1) / 2) * (pair.source < pair.target ? 1 : -1);
    });
  }
  return offsets;
}

export function lineShape(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  rim: number,
  bent: number,
  out: Float64Array,
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.hypot(dx, dy);
  if (length === 0) return false;
  const hx = dx / length;
  const hy = dy / length;
  const ex = bx - hx * rim;
  const ey = by - hy * rim;
  const offset = 2 * bent * PARALLEL_STEP;
  const cx = (ax + ex) / 2 - hy * offset;
  const cy = (ay + ey) / 2 + hx * offset;
  const tl = bent === 0 ? 0 : Math.hypot(ex - cx, ey - cy);
  const ux = tl > 0 ? (ex - cx) / tl : hx;
  const uy = tl > 0 ? (ey - cy) / tl : hy;
  const hx0 = ex - ux * ARROW_LENGTH;
  const hy0 = ey - uy * ARROW_LENGTH;
  out.set([
    ax,
    ay,
    ex,
    ey,
    bent === 0 ? NaN : cx,
    bent === 0 ? NaN : cy,
    hx0 - uy * ARROW_HALF_WIDTH,
    hy0 + ux * ARROW_HALF_WIDTH,
    hx0 + uy * ARROW_HALF_WIDTH,
    hy0 - ux * ARROW_HALF_WIDTH,
  ]);
  return true;
}
