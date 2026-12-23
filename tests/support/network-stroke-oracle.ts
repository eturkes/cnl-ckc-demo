// Contract g4.md W9 / U1–U2. This oracle knows triangles and the ideal normal sweep,
// not a tessellator's sections, indices, vertex order, flattening tolerance or algorithm.
import { METRICS } from '../../src/network/geometry';
import {
  add,
  boundary,
  contains,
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
const PROXY = 1 / 48;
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

function rectangle(a: Point, b: Point, half: number): Convex[] {
  if (norm(sub(b, a)) === 0) return [];
  const n = scale(normal(sub(b, a)), half);
  return [hull([add(a, n), sub(a, n), add(b, n), sub(b, n)])];
}

/** `half` = the ideal's half-width: 1.5 px strokes, or Y3's 2.5 px. */
export function proxy(shape: Float64Array, eps = PROXY, upper = false, half = HALF): Convex[] {
  const a = at(shape, 0);
  const b = at(shape, 2);
  const c = at(shape, 4);
  if (Number.isNaN(c[0])) return rectangle(a, b, half);
  if (a[0] === b[0] && a[1] === b[1]) return rectangle(a, mix(a, c, 0.5), half);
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
    // another half·|n1-n0|/2 (the mixed term times at most 1/4).
    const dt = hi - lo;
    const qSag = (norm(accel) * dt ** 2) / 4;
    let bound = qSag + 1.5 * half * turn;
    if (upper) {
      const p = mix(u, v, lo);
      const delta = scale(accel, dt);
      const speed = norm(
        add(p, scale(delta, Math.max(0, Math.min(1, -dot(p, delta) / dot(delta, delta))))),
      );
      // (w/|w|)'' is bounded by 3|w'|²/min|w|². The enclosure needs no bilinear
      // triangulation margin: the entire bilinear image is in the four-corner hull.
      const normalSag = (3 * (norm(delta) / speed) ** 2) / 8;
      bound = qSag + half * Math.min(turn, Number.isNaN(normalSag) ? Infinity : normalSag);
    }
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
    const x = add(p0, scale(n0, half));
    const y = sub(p0, scale(n0, half));
    const z = add(p1, scale(n1, half));
    const w = sub(p1, scale(n1, half));
    if (upper) parts.push(expand(hull([x, y, z, w]), square(bound + GUARD)));
    else parts.push(hull([x, y, z]), hull([y, z, w]));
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
  half = HALF,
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
  const curves = straight ? [] : proxy(shape, PROXY, false, half);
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
  half = HALF,
): string | undefined {
  const eps = Number.isNaN(shape[4]) ? 0 : PROXY;
  const disk = octagon(0.25 / dpr - eps - GUARD);
  const allowed = proxy(shape, PROXY, false, half).map((part) => expand(part, disk));
  for (const tri of mesh) {
    const target = tri.points.length < 3 ? expand(tri, square(GUARD)) : tri;
    const gap = uncovered(target, allowed);
    if (gap !== undefined) return 'U2 outer: no containment certificate at ' + gap.join(',');
  }
  return undefined;
}

const distance = (p: Point, segment: Convex): number => {
  const a = segment.points[0];
  const b = segment.points[1];
  if (a === undefined || b === undefined) return Infinity;
  const ab = sub(b, a);
  const t = dot(sub(p, a), ab) / dot(ab, ab);
  return norm(sub(p, mix(a, b, Math.max(0, Math.min(1, t)))));
};

const near = (p: Point, radius: number, segments: readonly Convex[]): boolean =>
  segments.some(
    (s) =>
      p[0] + radius >= s.minX &&
      p[0] - radius <= s.maxX &&
      p[1] + radius >= s.minY &&
      p[1] - radius <= s.maxY &&
      distance(p, s) <= radius,
  );

// On folds many triangles intersect one spatial tile. Instead of grading every pair, use
// the 1-Lipschitz boundary distances at each tile centre with margin equal to its radius.
function foldedGap(
  enclosure: readonly Convex[],
  mesh: readonly Convex[],
  tol: number,
): Point | undefined {
  const idealBoundary = boundary(enclosure);
  const meshBoundary = boundary(mesh);
  const disk = octagon(tol);
  const band = idealBoundary.map((edge) => expand(edge, disk));
  function visit(
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    ideal: readonly Convex[],
    cover: readonly Convex[],
    depth: number,
  ): Point | undefined {
    const intersects = (p: Convex): boolean =>
      p.minX <= x1 && p.maxX >= x0 && p.minY <= y1 && p.maxY >= y0;
    const possible = ideal.filter(intersects);
    if (possible.length === 0) return undefined;
    const here: Point = [(x0 + x1) / 2, (y0 + y1) / 2];
    const radius = Math.hypot((x1 - x0) / 2, (y1 - y0) / 2) + GUARD;
    if (radius < tol && near(here, tol - radius, idealBoundary)) return undefined;
    const actual = cover.filter(intersects);
    if (actual.some((c) => contains(c, here)) && !near(here, radius, meshBoundary))
      return undefined;
    // A tile wholly outside the envelope is irrelevant, even when a candidate's AABB meets it.
    const within = possible.some((c) => contains(c, here));
    if (!within && !near(here, radius, idealBoundary)) return undefined;
    if (within && !actual.some((c) => contains(c, here)) && !near(here, tol, idealBoundary))
      return here;
    if (depth === 22) {
      // Shared mesh seams can make distance-to-boundary conservative. Decide the tile
      // against the exact triangle union and the inner band; never waive an undecided gap.
      const tile = hull([
        [x0, y0],
        [x0, y1],
        [x1, y0],
        [x1, y1],
      ]);
      return uncovered(tile, [...actual, ...band.filter(intersects)]);
    }
    if (x1 - x0 >= y1 - y0)
      return (
        visit(x0, here[0], y0, y1, possible, actual, depth + 1) ??
        visit(here[0], x1, y0, y1, possible, actual, depth + 1)
      );
    return (
      visit(x0, x1, y0, here[1], possible, actual, depth + 1) ??
      visit(x0, x1, here[1], y1, possible, actual, depth + 1)
    );
  }
  const xs = enclosure.flatMap((p) => [p.minX, p.maxX]);
  const ys = enclosure.flatMap((p) => [p.minY, p.maxY]);
  return visit(
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
    enclosure,
    mesh,
    0,
  );
}

export function innerFault(
  shape: Float64Array,
  mesh: readonly Convex[],
  dpr: number,
  half = HALF,
): string | undefined {
  const tol = 0.25 / dpr - GUARD;
  const visible = mesh.filter((tri) => tri.points.length === 3);
  const c = at(shape, 4);
  if (Number.isNaN(c[0])) {
    // Erosion of a butt-ended rectangle is a rectangle inset on all four sides.
    const a = at(shape, 0);
    const b = at(shape, 2);
    const span = sub(b, a);
    const len = norm(span);
    if (len < 2 * tol) return undefined;
    const advance = scale(span, tol / len);
    const side = scale(normal(span), half - tol);
    const p = add(a, advance);
    const q = sub(b, advance);
    const gap = uncovered(hull([add(p, side), sub(p, side), add(q, side), sub(q, side)]), visible);
    return gap === undefined
      ? undefined
      : 'U2 inner: no containment certificate at ' + gap.join(',');
  }
  const enclosure = proxy(shape, tol / 3, true, half);
  if (enclosure.length === 0) return undefined;
  if (dot(sub(c, at(shape, 0)), sub(at(shape, 2), c)) < 0 && enclosure.length > 1) {
    const gap = foldedGap(enclosure, visible, tol);
    return gap === undefined
      ? undefined
      : 'U2 inner: no containment certificate at ' + gap.join(',');
  }
  const disk = octagon(tol);
  const band = boundary(enclosure).map((edge) => expand(edge, disk));
  // I ⊆ enclosure; points within the boundary band are NOT in erode(I,δ).
  // Certify the entire enclosure against mesh ∪ band, not just the vertices or centerline.
  const covers = [...visible, ...band];
  for (const piece of enclosure) {
    const gap = uncovered(piece, covers);
    if (gap !== undefined) return 'U2 inner: no containment certificate at ' + gap.join(',');
  }
  return undefined;
}
