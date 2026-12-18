// Contract g4.md W9 / U1–U2. This oracle knows triangles and the ideal normal sweep,
// not a tessellator's sections, indices, vertex order, flattening tolerance or algorithm.
import { METRICS } from '../../src/network/geometry';
import {
  add,
  boundary,
  dot,
  expand,
  hull,
  mix,
  norm,
  octagon,
  scale,
  sub,
  uncovered,
  type Convex,
  type Point,
} from './network-stroke-polygons';

const HALF = METRICS.lineWidth / 2;
const PROXY = 1 / 128;
const GUARD = 1e-7;
const square = (r: number): Point[] => [
  [-r, -r],
  [-r, r],
  [r, -r],
  [r, r],
];
const normal = ([x, y]: Point): Point => scale([-y, x], 1 / Math.hypot(x, y));

export const at = (shape: Float64Array | Float32Array, i: number): Point => [
  shape[i] ?? NaN,
  shape[i + 1] ?? NaN,
];

function rectangle(a: Point, b: Point): Convex[] {
  if (norm(sub(b, a)) === 0) return [];
  const n = scale(normal(sub(b, a)), HALF);
  return [hull([add(a, n), sub(a, n), add(b, n), sub(b, n)])];
}

export function proxy(shape: Float64Array, eps = PROXY): Convex[] {
  const a = at(shape, 0);
  const b = at(shape, 2);
  const c = at(shape, 4);
  if (Number.isNaN(c[0])) return rectangle(a, b);
  if (a[0] === b[0] && a[1] === b[1]) return rectangle(a, mix(a, c, 0.5));
  const u = sub(c, a);
  const v = sub(b, c);
  const accel = sub(v, u);
  const point = (t: number): Point => mix(mix(a, c, t), mix(c, b, t), t);
  const direction = (t: number): Point => normal(mix(u, v, t));
  const parts: Convex[] = [];
  function subdivide(lo: number, hi: number, depth: number): void {
    const n0 = direction(lo);
    const n1 = direction(hi);
    const turn = norm(sub(n1, n0));
    // Q differs from its chord by at most |v-u|·dt²/4. The normal turns monotonically
    // through <π on a regular quadratic, so it stays within |n1-n0| of its interpolant.
    // Replacing bilinear interpolation by the parameter square's two triangles costs
    // another HALF·|n1-n0|/2 (the mixed term times at most 1/4).
    const bound = (norm(accel) * (hi - lo) ** 2) / 4 + 1.5 * HALF * turn;
    if (!(bound <= eps)) {
      const middle = (lo + hi) / 2;
      if (depth === 52 || middle === lo || middle === hi)
        throw new Error('U2 undecided normal sweep');
      subdivide(lo, middle, depth + 1);
      subdivide(middle, hi, depth + 1);
      return;
    }
    const p0 = point(lo);
    const p1 = point(hi);
    const x = add(p0, scale(n0, HALF));
    const y = sub(p0, scale(n0, HALF));
    const z = add(p1, scale(n1, HALF));
    const w = sub(p1, scale(n1, HALF));
    parts.push(hull([x, y, z]), hull([y, z, w]));
  }
  subdivide(0, 1, 0);
  return parts;
}

export function shaft(xy: Float32Array, start: number, used: number): Convex[] {
  const parts: Convex[] = [];
  for (let i = start; i < used - 6; i += 6)
    parts.push(hull([at(xy, i), at(xy, i + 2), at(xy, i + 4)]));
  return parts;
}

export function capFault(
  shape: Float64Array,
  mesh: readonly Convex[],
  dpr: number,
): string | undefined {
  const a = at(shape, 0);
  const b = at(shape, 2);
  const c = at(shape, 4);
  const straight = Number.isNaN(c[0]);
  if (straight && norm(sub(b, a)) === 0) return undefined;
  const caps = [
    [a, sub(a, straight ? b : c)],
    [b, sub(b, straight ? a : c)],
  ] as const;
  const curves = straight ? [] : proxy(shape);
  for (const [index, [end, out]] of caps.entries()) {
    const unit = scale(out, 1 / norm(out));
    const distance = (p: Point): number => dot(sub(p, end), unit);
    // A folded stroke can legitimately cross a different branch's plane. Do not reject
    // legitimate overlapping ink; the full union is still checked by R7 and R8.
    if (curves.some((piece) => piece.points.some((p) => distance(p) > PROXY + GUARD))) continue;
    if (mesh.some((piece) => piece.points.some((p) => distance(p) * dpr > 0.25 + GUARD))) {
      return 'U1 caps: ' + (index === 0 ? 'start' : 'end');
    }
  }
  return undefined;
}

export function outerFault(
  shape: Float64Array,
  mesh: readonly Convex[],
  dpr: number,
): string | undefined {
  const eps = Number.isNaN(shape[4]) ? 0 : PROXY;
  const allowed = proxy(shape).map((part) => expand(part, octagon(0.25 / dpr - eps - GUARD)));
  for (const tri of mesh) {
    const target = tri.points.length < 3 ? expand(tri, square(GUARD)) : tri;
    const gap = uncovered(target, allowed);
    if (gap !== undefined) return 'U2 outer: no containment certificate at ' + gap.join(',');
  }
  return undefined;
}

export function innerFault(
  shape: Float64Array,
  mesh: readonly Convex[],
  dpr: number,
): string | undefined {
  const eps = Number.isNaN(shape[4]) ? GUARD : PROXY + GUARD;
  const enclosure = proxy(shape).map((part) => expand(part, square(eps)));
  const band = boundary(enclosure).map((edge) => expand(edge, octagon(0.25 / dpr - GUARD)));
  // P ⊆ enclosure; points within the boundary band are NOT in erode(P,δ).
  // Certify the entire enclosure against mesh ∪ band, not just the vertices or centerline.
  const covers = [...mesh.filter((tri) => tri.points.length === 3), ...band];
  for (const piece of enclosure) {
    const gap = uncovered(piece, covers);
    if (gap !== undefined) return 'U2 inner: no containment certificate at ' + gap.join(',');
  }
  return undefined;
}
