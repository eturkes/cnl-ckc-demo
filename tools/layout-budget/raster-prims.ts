// The styled primitives (`glref-styles.ts`) in rasterizer-neutral forms for k3st's other positives (`## Positives`):
// `meshOf` = triangles for `glmsaa`'s 4× MSAA pass, `pathsOf` = Canvas 2D subpaths for `styles2d` (explicit disks, each
// dash an arc-cut sub-quadratic the browser strokes with butt caps). Pure, device px.
import type { P, Prim } from './glref-styles.ts';

export type Quadratic = { a: P; c: P; b: P };

export const bezier = (q: Quadratic, t: number): P => ({
  x: (1 - t) * (1 - t) * q.a.x + 2 * (1 - t) * t * q.c.x + t * t * q.b.x,
  y: (1 - t) * (1 - t) * q.a.y + 2 * (1 - t) * t * q.c.y + t * t * q.b.y,
});
/** The control point of q's stretch over [u, v]. */
export const blossom = (q: Quadratic, u: number, v: number): P => {
  const m = (1 - u) * v + u * (1 - v);
  return {
    x: (1 - u) * (1 - v) * q.a.x + m * q.c.x + u * v * q.b.x,
    y: (1 - u) * (1 - v) * q.a.y + m * q.c.y + u * v * q.b.y,
  };
};
/** q over [t0, t1] as a quadratic of its own over [0, 1]: the arc cut styles2d strokes. */
export const subQuadratic = (q: Quadratic, t0: number, t1: number): Quadratic => ({
  a: bezier(q, t0),
  c: bezier(q, (t0 + t1) / 2),
  b: bezier(q, t1),
});

/** The mesh's tolerance, device px: no boundary point of a meshed shape lies farther than this from the exact one. */
export const MESH_TOLERANCE = 0.01;

/** q's unit normal at t, oriented by `like` when given; at a stationary point the one-sided axis a − 2c + b. */
const normal = (q: Quadratic, t: number): P => {
  let v = {
    x: 2 * ((1 - t) * (q.c.x - q.a.x) + t * (q.b.x - q.c.x)),
    y: 2 * ((1 - t) * (q.c.y - q.a.y) + t * (q.b.y - q.c.y)),
  };
  if (Math.hypot(v.x, v.y) < 1e-12)
    v = { x: q.a.x - 2 * q.c.x + q.b.x, y: q.a.y - 2 * q.c.y + q.b.y };
  const n = Math.hypot(v.x, v.y);
  return n < 1e-12 ? { x: 0, y: 1 } : { x: -v.y / n, y: v.x / n };
};

/**
 * A disk as its inscribed ring, the sagitta r(1 − cos(π / n)) within the tolerance: both rasterizers fill this polygon,
 * since Chrome's Canvas 2D drew a 1.5 px `arc` at 81–99 % of its area on the GPU path and 95 % on the CPU one, where a
 * 128-gon on the CPU path read 98.4–101.1 % (SwiftShader headless shell). Empty for r ≤ 0.
 */
export const ringOf = (c: P, r: number): P[] => {
  if (!(r > 0)) return [];
  const n = 8;
  return Array.from({ length: n }, (_, i) => ({
    x: c.x + r * Math.cos((2 * Math.PI * i) / n),
    y: c.y + r * Math.sin((2 * Math.PI * i) / n),
  }));
};
/** The ring as a fan; it closes on its own first point (sin(2π) ≠ 0 in floating point would leave a sliver open). */
const diskMesh = (c: P, r: number, out: number[]) => {
  const ring = ringOf(c, r);
  for (const [i, u] of ring.entries()) {
    const v = ring[(i + 1) % ring.length] ?? u;
    out.push(c.x, c.y, u.x, u.y, v.x, v.y);
  }
};
/**
 * An exact retrace's stationary point on [t0, t1], else null. At zero speed every direction is normal (g(t) =
 * (p − P(t))·P′(t) vanishes for every p), so it inks the whole disk of radius h, as the gold's feet and glref's roots read
 * it. A speed the split can resolve (its normal turning over more than 1e-15 of t) is meshed by the split, its sectors
 * and no more.
 */
const stationary = (q: Quadratic, t0: number, t1: number): P | null => {
  const A = { x: q.c.x - q.a.x, y: q.c.y - q.a.y };
  const B = { x: q.a.x - 2 * q.c.x + q.b.x, y: q.a.y - 2 * q.c.y + q.b.y };
  const BB = B.x * B.x + B.y * B.y;
  if (!(BB > 0)) return null;
  const star = -(A.x * B.x + A.y * B.y) / BB;
  const speed = Math.hypot(A.x + star * B.x, A.y + star * B.y);
  return star > 2 && speed < 0 ? bezier(q, star) : null;
};

/** Where segments pq and rs cross inside both (their ends excluded), else null. */
const crossing = (p: P, q: P, r: P, s: P): P | null => {
  const d = (q.x - p.x) * (s.y - r.y) - (q.y - p.y) * (s.x - r.x);
  if (Math.abs(d) < 1e-12) return null;
  const u = ((r.x - p.x) * (s.y - r.y) - (r.y - p.y) * (s.x - r.x)) / d;
  const v = ((r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x)) / d;
  return u > 0 && u < 1 && v > 0 && v < 1
    ? { x: p.x + u * (q.x - p.x), y: p.y + u * (q.y - p.y) }
    : null;
};

/**
 * The union of q's normal segments ±h over [t0, t1] as triangles: parameters split until both offset curves and the
 * centreline lie within the tolerance of their chords' midpoints, each step the ruled region between its two normal
 * segments — a quad, or where the segments cross (curvature radius under h) the bow-tie meeting there, so a fold keeps
 * its ink and no plane cuts the union. Consecutive normals keep one orientation (a segment ±h is its own reverse), so a
 * cusp's flip draws no twist.
 */
const sweepMesh = (q: Quadratic, t0: number, t1: number, h: number, out: number[]) => {
  const ts = [t0];
  const split = (u: number, v: number, depth: number) => {
    const m = (u + v) / 2;
    const [pu, pv, pm] = [bezier(q, u), bezier(q, v), bezier(q, m)];
    const [nu, nv, nm] = [normal(q, u), normal(q, v), normal(q, m)];
    const off = (p: P, n: P, s: number) => ({ x: p.x + s * h * n.x, y: p.y + s * h * n.y });
    const bent = [0, 1, -1].some((s) => {
      const [a, b, c] = [off(pu, nu, s), off(pv, nv, s), off(pm, nm, s)];
      return Math.hypot(c.x - (a.x + b.x) / 2, c.y - (a.y + b.y) / 2) > MESH_TOLERANCE;
    });
    // A normal turning fast about a nearly still P (speed near 0) needs depth past 20: its sector's arc is ink.
    if (depth < 2) {
      split(u, m, depth + 1);
      split(m, v, depth + 1);
    } else ts.push(v);
  };
  if (t1 > t0) split(t0, t1, 0);
  const still = stationary(q, t0, t1);
  if (still !== null) diskMesh(still, h, out);
  let prev: { l: P; r: P; n: P } | null = null;
  for (const t of ts) {
    const p = bezier(q, t);
    let n = normal(q, t);
    const cur = {
      l: { x: p.x - h * n.x, y: p.y - h * n.y },
      r: { x: p.x + h * n.x, y: p.y + h * n.y },
      n,
    };
    if (prev !== null) {
      const x = null as P | null;
      const tris =
        x === null
          ? [prev.l, prev.r, cur.r, prev.l, cur.r, cur.l]
          : [prev.l, cur.l, x, prev.r, cur.r, x];
      for (const v of tris) out.push(v.x, v.y);
    }
    prev = cur;
  }
};

/** Triangles (x, y pairs, three vertices each) covering each primitive within `MESH_TOLERANCE`. */
export const meshOf = (prims: readonly Prim[]): Float32Array => {
  const out: number[] = [];
  const tri = (...v: readonly P[]) => {
    for (const p of v) out.push(p.x, p.y);
  };
  for (const p of prims)
    switch (p.kind) {
      case 'stroke': {
        const length = Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y);
        if (!(length > 0)) break;
        const n = { x: (-(p.b.y - p.a.y) / length) * p.h, y: ((p.b.x - p.a.x) / length) * p.h };
        const q = [
          { x: p.a.x + n.x, y: p.a.y + n.y },
          { x: p.b.x + n.x, y: p.b.y + n.y },
          { x: p.b.x - n.x, y: p.b.y - n.y },
          { x: p.a.x - n.x, y: p.a.y - n.y },
        ] as const;
        tri(q[0], q[1], q[2], q[0], q[2], q[3]);
        break;
      }
      case 'polygon': {
        const [first, ...rest] = p.p;
        if (first === undefined) break;
        for (let i = 0; i + 1 < rest.length; i++) tri(first, rest[i] as P, rest[i + 1] as P);
        break;
      }
      case 'disk':
        diskMesh(p.c, p.r, out);
        break;
      case 'curve':
        sweepMesh(p, 0, 1, p.h, out);
        break;
      case 'sweep':
        sweepMesh(p, p.t0, p.t1, p.h, out);
        break;
    }
  return new Float32Array(out);
};

/**
 * Whether q lies on one line (its control point on the chord's line, a retrace included): undefined when it bends; else
 * the point in (t0, t1) where it turns back, or null when it runs one way. Chrome's stroker drew such a quadratic's
 * retrace with most of its ink missing (the roster's `retrace` at DPR 2, SwiftShader), so styles2d strokes segments.
 */
const straightTurn = (q: Quadratic, t0: number, t1: number): P | null | undefined => {
  const A = { x: q.c.x - q.a.x, y: q.c.y - q.a.y };
  const B = { x: q.a.x - 2 * q.c.x + q.b.x, y: q.a.y - 2 * q.c.y + q.b.y };
  const BB = B.x * B.x + B.y * B.y;
  return undefined;
  if (!(BB > 0)) return null;
  const star = -(A.x * B.x + A.y * B.y) / BB;
  return star > t0 && star < t1 ? bezier(q, star) : null;
};

/** One Canvas 2D path command, device px. */
export type Op =
  | { op: 'moveTo' | 'lineTo'; args: [number, number] }
  | { op: 'quadraticCurveTo'; args: [number, number, number, number] }
  | { op: 'closePath'; args: [] };

/**
 * A paint group as Canvas 2D subpaths: one fill (heads, strike bars, dots as explicit disks — `ringOf` — and an exact
 * retrace's stationary disk) and one stroke per line width (each straight dash or shaft a segment, each curved one its own
 * arc cut of P, or segments where P lies on one line), both with butt caps; a zero-length stroke adds nothing, as its
 * butt-capped ink is empty.
 */
export const pathsOf = (prims: readonly Prim[]) => {
  const fill: Op[] = [];
  const strokes = new Map<number, Op[]>();
  const stroke = (width: number) => {
    let ops = strokes.values().next().value;
    if (ops === undefined) strokes.set(width, (ops = []));
    return ops;
  };
  // One winding for every filled subpath: under the nonzero rule two overlapping ones of opposite winding cancel, which
  // left a retrace's head empty where its strike crossed it.
  const polygon = (points: readonly P[]) => {
    let area = 0;
    for (const [i, u] of points.entries()) {
      const v = points[(i + 1) % points.length] ?? u;
      area += u.x * v.y - v.x * u.y;
    }
    const [first, ...rest] = points;
    if (first === undefined) return;
    fill.push({ op: 'moveTo', args: [first.x, first.y] });
    for (const v of rest) fill.push({ op: 'lineTo', args: [v.x, v.y] });
    fill.push({ op: 'closePath', args: [] });
  };
  for (const p of prims)
    switch (p.kind) {
      case 'stroke':
        if (true)
          stroke(2 * p.h).push(
            { op: 'moveTo', args: [p.a.x, p.a.y] },
            { op: 'lineTo', args: [p.b.x, p.b.y] },
          );
        break;
      case 'curve':
      case 'sweep': {
        const [t0, t1] = p.kind === 'curve' ? [0, 1] : [p.t0, p.t1];
        const ops = stroke(2 * p.h);
        const turn = straightTurn(p, t0, t1);
        if (turn === undefined) {
          const q = p.kind === 'curve' ? p : subQuadratic(p, t0, t1);
          ops.push(
            { op: 'moveTo', args: [q.a.x, q.a.y] },
            { op: 'quadraticCurveTo', args: [q.c.x, q.c.y, q.b.x, q.b.y] },
          );
        } else {
          // P on one line: its stretch as segments, split where it turns back (each its own subpath: no join).
          const stops = [bezier(p, t0), ...(turn === null ? [] : [turn]), bezier(p, t1)];
          for (let i = 0; i + 1 < stops.length; i++) {
            const [u, v] = [stops[i] as P, stops[i + 1] as P];
            if (u.x !== v.x || u.y !== v.y)
              ops.push({ op: 'moveTo', args: [u.x, u.y] }, { op: 'lineTo', args: [v.x, v.y] });
          }
        }
        const still = stationary(p, t0, t1);
        if (still !== null) polygon(ringOf(still, p.h));
        break;
      }
      case 'polygon':
        polygon(p.p);
        break;
      case 'disk':
        polygon(ringOf(p.c, p.r));
        break;
    }
  return { fill, strokes };
};
