// k3st `## layout:check` (consultant-32 C7): the ink a Canvas 2D stroke PAINTS, never which API drew it — the dash
// list, offset and cap applied as the HTML spec traces a dashed path (the phase restarting on every subpath, a
// zero-length "on" dash kept as a point the cap paints), so a native setLineDash stroke and a renderer's own runs
// and disks reduce to the same ink. Pure, CSS px.
import type { Point } from './oracle.js';

/** Ink one stroke lays along one subpath: [from, to] of the subpath's own arc length, with the stroke's cap. */
export interface Ink {
  from: number;
  to: number;
  cap: CanvasLineCap;
}

/**
 * The spec's dash trace over a subpath of arc length `length`: the "on" stretches of the pattern started `offset`
 * before the subpath's start, clipped to it; an empty or all-zero list paints the whole subpath. A zero-length on
 * dash at a position inside [0, length] — the end included, as the spec places its point — is kept as a point; a
 * point or a zero-length subpath under a butt cap paints nothing.
 */
export const dashInk = (
  length: number,
  dash: readonly number[],
  offset: number,
  cap: CanvasLineCap,
): Ink[] => {
  const keep = (ink: Ink[]) => ink.filter((i) => i.to > i.from || cap !== 'butt');
  const total = dash.reduce((sum, d) => sum + d, 0);
  if (dash.length === 0 || !(total > 0)) return keep([{ from: 0, to: length, cap }]);
  let o = offset % total;
  if (o < 0) o += total;
  const ink: Ink[] = [];
  let p = 0 - o;
  for (let i = 0; p <= length; i++) {
    const seg = dash[i % dash.length] ?? 0;
    if (i % 2 === 0) {
      if (seg === 0) {
        if (p >= 0) ink.push({ from: p, to: p, cap });
      } else {
        const from = Math.max(p, 0);
        const to = Math.min(p + seg, length);
        if (to > from) ink.push({ from, to, cap });
      }
    }
    p += seg;
  }
  return keep(ink);
};

/** A filled subpath's polygon read as a disk: every vertex within [r, r / cos(π / n)] of the centroid. */
export const ringDisk = (vertices: readonly Point[]): { c: Point; r: number } | null => {
  const n = vertices.length;
  if (n < 8) return null;
  const c = {
    x: vertices.reduce((s, v) => s + v.x, 0) / n,
    y: vertices.reduce((s, v) => s + v.y, 0) / n,
  };
  const d = vertices.map((v) => Math.hypot(v.x - c.x, v.y - c.y));
  const r = Math.min(...d);
  if (!(r > 0) || Math.max(...d) > r / Math.cos(Math.PI / n) + 1e-9) return null;
  return { c, r };
};
