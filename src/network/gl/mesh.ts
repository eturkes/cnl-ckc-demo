// The WebGL backend's line triangles (`.agent/contracts/g4.md` `### Geometry backends` W9, U1–U2).
// The ideal stroke is the union of the centreline's normal segments (half-width 0.75 CSS px, butt
// ends). Between two exact normal segments the mesh emits the convex hull of the pair: it holds the
// whole sweep between them up to the sag of its end curves, and neighbouring hulls share their
// segment's two endpoints exactly, so float32 rounding opens no crack. Where the two segments cross
// (a fold: the curve turns tighter than the half-width) the hull also holds two thin triangles
// beside the crossing, which bound the interval's turn. An interval splits until its midpoint
// segment and those triangles lie within tolerance; a centreline that stands still while its normal
// turns (a turnaround) is a fan of normals about it.

import { METRICS } from '../geometry.ts';

/** The stroke's half-width, CSS px: each exported entry sets its own before it meshes. */
let half = METRICS.lineWidth / 2;
/** Device px the end curves may sag from a hull's edges: a fifth of the contract's 0.25 bound. */
const SAG = 0.05;
/** Device px a fold's hull may reach past the sweep, beside SAG still within the 0.25 bound. */
const FOLD = 0.1;
/** Radians an accepted interval may turn: small enough that its midpoint is its worst sample. */
const COS_TURN = Math.cos(0.35);
/** A safety net: a centreline at this depth already moves less than any tolerance. */
const MAX_DEPTH = 48;

export interface MeshBuffer {
  xy: Float32Array;
  used: number;
  /** The scalars it may hold; none = no bound. */
  readonly limit?: number;
}

/** A buffer past its `limit`. */
export class MeshFull extends Error {}

/** Room for `scalars` more, grown by doubling within the limit. */
export const reserve = (out: MeshBuffer, scalars: number): Float32Array => {
  const needed = out.used + scalars;
  if (needed > out.xy.length) {
    const limit = out.limit ?? Infinity;
    if (needed > limit) throw new MeshFull(`a mesh of more than ${String(limit)} scalars`);
    const next = new Float32Array(Math.min(limit, Math.max(2 * out.xy.length, needed, 1024)));
    next.set(out.xy.subarray(0, out.used));
    out.xy = next;
  }
  return out.xy;
};

const triangle = (
  out: MeshBuffer,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
): void => {
  const xy = reserve(out, 6);
  const i = out.used;
  xy[i] = ax;
  xy[i + 1] = ay;
  xy[i + 2] = bx;
  xy[i + 3] = by;
  xy[i + 4] = cx;
  xy[i + 5] = cy;
  out.used = i + 6;
};

const cross = (ox: number, oy: number, ax: number, ay: number, bx: number, by: number): number =>
  (ax - ox) * (by - oy) - (ay - oy) * (bx - ox);

const corners = new Float64Array(8);
const order = [0, 1, 2, 3];
const ring: number[] = [];

/** The convex hull of four corners, as a fan: the rare band that is no convex quad. */
const hullOf = (out: MeshBuffer): void => {
  const x = (i: number) => corners[2 * i] as number;
  const y = (i: number) => corners[2 * i + 1] as number;
  order.sort((a, b) => x(a) - x(b) || y(a) - y(b));
  // Andrew's monotone chain; collinear corners leave the ring.
  ring.length = 0;
  for (const pass of [0, 1]) {
    const floor = ring.length;
    for (let k = 0; k < 4; k += 1) {
      const i = order[pass === 0 ? k : 3 - k] as number;
      while (ring.length >= floor + 2) {
        const a = ring[ring.length - 2] as number;
        const b = ring[ring.length - 1] as number;
        if (cross(x(a), y(a), x(b), y(b), x(i), y(i)) > 0) break;
        ring.pop();
      }
      ring.push(i);
    }
    ring.pop();
  }
  for (let k = 1; k + 1 < ring.length; k += 1) {
    const a = ring[0] as number;
    const b = ring[k] as number;
    const c = ring[k + 1] as number;
    triangle(out, x(a), y(a), x(b), y(b), x(c), y(c));
  }
};

/**
 * The convex hull of two normal segments (centre + unit normal each): where they cross, the two
 * triangles on the first segment; a convex band as its two triangles; anything else by its hull.
 */
const hull = (
  out: MeshBuffer,
  p0x: number,
  p0y: number,
  n0x: number,
  n0y: number,
  p1x: number,
  p1y: number,
  n1x: number,
  n1y: number,
): void => {
  const a0x = p0x - half * n0x;
  const a0y = p0y - half * n0y;
  const b0x = p0x + half * n0x;
  const b0y = p0y + half * n0y;
  const b1x = p1x + half * n1x;
  const b1y = p1y + half * n1y;
  const a1x = p1x - half * n1x;
  const a1y = p1y - half * n1y;
  const c0 = cross(a0x, a0y, b0x, b0y, b1x, b1y);
  const c1 = cross(b0x, b0y, b1x, b1y, a1x, a1y);
  const c2 = cross(b1x, b1y, a1x, a1y, a0x, a0y);
  const c3 = cross(a1x, a1y, a0x, a0y, b0x, b0y);
  if ((c0 >= 0 && c1 >= 0 && c2 >= 0 && c3 >= 0) || (c0 <= 0 && c1 <= 0 && c2 <= 0 && c3 <= 0)) {
    triangle(out, a0x, a0y, b0x, b0y, b1x, b1y);
    triangle(out, a0x, a0y, b1x, b1y, a1x, a1y);
    return;
  }
  // Crossing segments: the second's ends lie on either side of the first, whose two triangles then
  // make the convex quad A0 B1 B0 A1.
  const s1 = cross(a0x, a0y, b0x, b0y, a1x, a1y);
  const s2 = cross(a0x, a0y, b0x, b0y, b1x, b1y);
  const t1 = cross(a1x, a1y, b1x, b1y, a0x, a0y);
  const t2 = cross(a1x, a1y, b1x, b1y, b0x, b0y);
  if (s1 * s2 <= 0 && t1 * t2 <= 0) {
    triangle(out, a0x, a0y, b0x, b0y, a1x, a1y);
    triangle(out, a0x, a0y, b0x, b0y, b1x, b1y);
    return;
  }
  corners[0] = a0x;
  corners[1] = a0y;
  corners[2] = b0x;
  corners[3] = b0y;
  corners[4] = b1x;
  corners[5] = b1y;
  corners[6] = a1x;
  corners[7] = a1y;
  hullOf(out);
};

const toSegment = (
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number => {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  const ex = px - ax - t * dx;
  const ey = py - ay - t * dy;
  return Math.sqrt(ex * ex + ey * ey);
};

const toLine = (px: number, py: number, ax: number, ay: number, bx: number, by: number): number => {
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.sqrt(dx * dx + dy * dy);
  return length > 0
    ? Math.abs(cross(ax, ay, bx, by, px, py)) / length
    : Math.sqrt((px - ax) * (px - ax) + (py - ay) * (py - ay));
};

/**
 * Where two normal segments cross: the position along the first (−half … half), or NaN where
 * they miss or run parallel.
 */
const crossing = (
  p0x: number,
  p0y: number,
  n0x: number,
  n0y: number,
  p1x: number,
  p1y: number,
  n1x: number,
  n1y: number,
): number => {
  const denominator = n0x * n1y - n0y * n1x;
  if (denominator === 0) return NaN;
  const dx = p1x - p0x;
  const dy = p1y - p0y;
  const s0 = (dx * n1y - dy * n1x) / denominator;
  const s1 = (dx * n0y - dy * n0x) / denominator;
  return Math.abs(s0) <= half && Math.abs(s1) <= half ? s0 : NaN;
};

/** One quadratic's stroke, `P(t) = A + 2t(C − A) + t²(A − 2C + E)`. */
const curve = (
  out: MeshBuffer,
  sx: number,
  sy: number,
  cx: number,
  cy: number,
  ex: number,
  ey: number,
  dpr: number,
): void => {
  const sag = SAG / dpr;
  const fold = FOLD / dpr;
  // P'(t) = 2(d + t·w): the tangent is linear in t, so its norm peaks at an interval's ends.
  const dx = cx - sx;
  const dy = cy - sy;
  const wx = sx - 2 * cx + ex;
  const wy = sy - 2 * cy + ey;
  // A quadratic's tangent turns one way throughout.
  const turn = dx * wy - dy * wx < 0 ? -1 : 1;
  // A fan step's hull reaches half·sin(step/2) past its two sectors.
  const fanStep = 2 * Math.asin(Math.min(1, fold / half));

  /** A turnaround at `p`: normals about it join the two exact end segments. */
  const fan = (
    p0x: number,
    p0y: number,
    n0x: number,
    n0y: number,
    px: number,
    py: number,
    p1x: number,
    p1y: number,
    n1x: number,
    n1y: number,
    angle: number,
  ): void => {
    const steps = Math.max(1, Math.ceil(angle / fanStep));
    let qx = p0x;
    let qy = p0y;
    let ux = n0x;
    let uy = n0y;
    for (let k = 1; k < steps; k += 1) {
      const phi = (turn * angle * k) / steps;
      const vx = n0x * Math.cos(phi) - n0y * Math.sin(phi);
      const vy = n0x * Math.sin(phi) + n0y * Math.cos(phi);
      hull(out, qx, qy, ux, uy, px, py, vx, vy);
      qx = px;
      qy = py;
      ux = vx;
      uy = vy;
    }
    hull(out, qx, qy, ux, uy, p1x, p1y, n1x, n1y);
  };

  const span = (
    t0: number,
    p0x: number,
    p0y: number,
    n0x: number,
    n0y: number,
    t1: number,
    p1x: number,
    p1y: number,
    n1x: number,
    n1y: number,
    depth: number,
  ): void => {
    const dot = n0x * n1x + n0y * n1y;
    const tm = (t0 + t1) / 2;
    const pmx = sx + tm * (2 * dx + tm * wx);
    const pmy = sy + tm * (2 * dy + tm * wy);
    const tx = dx + tm * wx;
    const ty = dy + tm * wy;
    const length = Math.sqrt(tx * tx + ty * ty);
    const u0x = dx + t0 * wx;
    const u0y = dy + t0 * wy;
    const u1x = dx + t1 * wx;
    const u1y = dy + t1 * wy;
    const speed = 2 * Math.sqrt(Math.max(u0x * u0x + u0y * u0y, u1x * u1x + u1y * u1y));
    if (speed * (t1 - t0) <= sag / 16 || length === 0 || depth >= MAX_DEPTH) {
      fan(
        p0x,
        p0y,
        n0x,
        n0y,
        pmx,
        pmy,
        p1x,
        p1y,
        n1x,
        n1y,
        Math.acos(Math.min(1, Math.max(-1, dot))),
      );
      return;
    }
    const nmx = -ty / length;
    const nmy = tx / length;
    if (dot >= COS_TURN) {
      const a0x = p0x - half * n0x;
      const a0y = p0y - half * n0y;
      const b0x = p0x + half * n0x;
      const b0y = p0y + half * n0y;
      const a1x = p1x - half * n1x;
      const a1y = p1y - half * n1y;
      const b1x = p1x + half * n1x;
      const b1y = p1y + half * n1y;
      if (
        toSegment(pmx - half * nmx, pmy - half * nmy, a0x, a0y, a1x, a1y) <= sag &&
        toSegment(pmx + half * nmx, pmy + half * nmy, b0x, b0y, b1x, b1y) <= sag
      ) {
        const s = crossing(p0x, p0y, n0x, n0y, p1x, p1y, n1x, n1y);
        let reach = 0;
        if (Number.isNaN(s)) {
          // The band's hull is the band itself while it stays convex.
          const c0 = cross(a0x, a0y, b0x, b0y, b1x, b1y);
          const c1 = cross(b0x, b0y, b1x, b1y, a1x, a1y);
          const c2 = cross(b1x, b1y, a1x, a1y, a0x, a0y);
          const c3 = cross(a1x, a1y, a0x, a0y, b0x, b0y);
          if (!(
            (c0 >= 0 && c1 >= 0 && c2 >= 0 && c3 >= 0) ||
            (c0 <= 0 && c1 <= 0 && c2 <= 0 && c3 <= 0)
          ))
            reach = Infinity;
        } else {
          // The hull beyond the two wedges a turn about the crossing sweeps.
          const kx = p0x + s * n0x;
          const ky = p0y + s * n0y;
          reach = Math.max(toLine(kx, ky, a0x, a0y, b1x, b1y), toLine(kx, ky, b0x, b0y, a1x, a1y));
        }
        if (reach <= fold) {
          hull(out, p0x, p0y, n0x, n0y, p1x, p1y, n1x, n1y);
          return;
        }
      }
    }
    span(t0, p0x, p0y, n0x, n0y, tm, pmx, pmy, nmx, nmy, depth + 1);
    span(tm, pmx, pmy, nmx, nmy, t1, p1x, p1y, n1x, n1y, depth + 1);
  };

  const l0 = Math.sqrt(dx * dx + dy * dy);
  const l1 = Math.sqrt((ex - cx) * (ex - cx) + (ey - cy) * (ey - cy));
  span(0, sx, sy, -dy / l0, dx / l0, 1, ex, ey, -(ey - cy) / l1, (ex - cx) / l1, 0);
};

/** A straight band from `p0` to `p1` under one normal: two triangles. */
const band = (
  out: MeshBuffer,
  p0x: number,
  p0y: number,
  p1x: number,
  p1y: number,
  nx: number,
  ny: number,
): void => {
  const a0x = p0x - half * nx;
  const a0y = p0y - half * ny;
  const b1x = p1x + half * nx;
  const b1y = p1y + half * ny;
  triangle(out, a0x, a0y, p0x + half * nx, p0y + half * ny, b1x, b1y);
  triangle(out, a0x, a0y, b1x, b1y, p1x - half * nx, p1y - half * ny);
};

/** A straight butt stroke from `a` to `b`: none for no length. */
const bar = (out: MeshBuffer, ax: number, ay: number, bx: number, by: number): void => {
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (length > 0) band(out, ax, ay, bx, by, -dy / length, dx / length);
};

/**
 * Appends the butt stroke, `halfWidth` to each side, of one run of a line: straight where `cx` is NaN, else its own
 * quadratic. `retrace`: the line runs out and back on one ray (its ends meet), so the run holds no normal but the
 * ray's: the band out to its farthest point.
 */
export const meshRun = (
  out: MeshBuffer,
  dpr: number,
  halfWidth: number,
  retrace: boolean,
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  bx: number,
  by: number,
): void => {
  half = halfWidth;
  if (Number.isNaN(cx)) bar(out, ax, ay, bx, by);
  else if (!retrace) curve(out, ax, ay, cx, cy, bx, by, dpr);
  else {
    const wx = ax - 2 * cx + bx;
    const wy = ay - 2 * cy + by;
    const w2 = wx * wx + wy * wy;
    const u = w2 > 0 ? ((ax - cx) * wx + (ay - cy) * wy) / w2 : 0;
    if (u > 0 && u < 1) {
      const tx = ax + u * (2 * (cx - ax) + u * wx);
      const ty = ay + u * (2 * (cy - ay) + u * wy);
      bar(out, ax, ay, tx, ty);
      bar(out, tx, ty, bx, by);
    } else bar(out, ax, ay, bx, by);
  }
};

/** Appends a `lineShape`'s head. */
export const meshHead = (out: MeshBuffer, shape: Float64Array): void => {
  triangle(
    out,
    shape[2] as number,
    shape[3] as number,
    shape[6] as number,
    shape[7] as number,
    shape[8] as number,
    shape[9] as number,
  );
};

/**
 * Appends one `lineShape` (`true`) as whole triangles after `out`'s used prefix: the solid stroke's, then the head as
 * the final 6 scalars. CSS px, pan excluded; `dpr` sets the tolerance.
 */
export const meshLine = (
  shape: Float64Array,
  dpr: number,
  out: MeshBuffer,
  halfWidth = METRICS.lineWidth / 2,
): void => {
  const sx = shape[0] as number;
  const sy = shape[1] as number;
  const ex = shape[2] as number;
  const ey = shape[3] as number;
  const retrace = ex === sx && ey === sy;
  meshRun(out, dpr, halfWidth, retrace, sx, sy, shape[4] as number, shape[5] as number, ex, ey);
  meshHead(out, shape);
};
