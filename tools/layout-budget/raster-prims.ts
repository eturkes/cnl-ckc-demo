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
  c: blossom(q, t0, t1),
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
  const n = Math.max(8, Math.ceil(Math.PI / Math.acos(Math.max(-1, 1 - MESH_TOLERANCE / r))));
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
  return star >= t0 && star <= t1 && speed <= 1e-14 * Math.sqrt(BB) ? bezier(q, star) : null;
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
    if (depth < 64 && v - u > 1e-15 && (bent || depth < 2)) {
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
    if (prev !== null && n.x * prev.n.x + n.y * prev.n.y < 0) n = { x: -n.x, y: -n.y };
    const cur = {
      l: { x: p.x - h * n.x, y: p.y - h * n.y },
      r: { x: p.x + h * n.x, y: p.y + h * n.y },
      n,
    };
    if (prev !== null) {
      const x = crossing(prev.l, prev.r, cur.l, cur.r);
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

/** One Canvas 2D path command, device px. */
export type Op =
  | { op: 'moveTo' | 'lineTo'; args: [number, number] }
  | { op: 'quadraticCurveTo'; args: [number, number, number, number] }
  | { op: 'closePath'; args: [] };

/**
 * A paint group as Canvas 2D subpaths: one fill (heads, strike bars, dots as explicit disks — `ringOf` — and an exact
 * retrace's stationary disk) and one stroke per line width (each straight dash or shaft a segment, each curved one its own
 * arc cut of P), both with butt caps; a zero-length stroke adds nothing, as its butt-capped ink is empty.
 */
export const pathsOf = (prims: readonly Prim[]) => {
  const fill: Op[] = [];
  const strokes = new Map<number, Op[]>();
  const stroke = (width: number) => {
    let ops = strokes.get(width);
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
    const [first, ...rest] = area < 0 ? [...points].reverse() : points;
    if (first === undefined) return;
    fill.push({ op: 'moveTo', args: [first.x, first.y] });
    for (const v of rest) fill.push({ op: 'lineTo', args: [v.x, v.y] });
    fill.push({ op: 'closePath', args: [] });
  };
  for (const p of prims)
    switch (p.kind) {
      case 'stroke':
        if (p.a.x !== p.b.x || p.a.y !== p.b.y)
          stroke(2 * p.h).push(
            { op: 'moveTo', args: [p.a.x, p.a.y] },
            { op: 'lineTo', args: [p.b.x, p.b.y] },
          );
        break;
      case 'curve':
      case 'sweep': {
        const [t0, t1] = p.kind === 'curve' ? [0, 1] : [p.t0, p.t1];
        const q = p.kind === 'curve' ? p : subQuadratic(p, t0, t1);
        stroke(2 * p.h).push(
          { op: 'moveTo', args: [q.a.x, q.a.y] },
          { op: 'quadraticCurveTo', args: [q.c.x, q.c.y, q.b.x, q.b.y] },
        );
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

/**
 * k3st `## Controls` forced 2D (part 4c): Canvas 2D state defects planted on styles2d's native route, each fixed per line
 * so a cell's ink never depends on the line drawn before it — every patterned line inheriting a 2 CSS px
 * `lineDashOffset` set once for the frame; each strike bar stroked under its line's dash list and cap; every
 * recommendation stroked under the implementation dash list; every dash keeping the dots' round cap; every dotted line
 * keeping the dashes' butt cap (its zero-length dashes draw nothing); each line clipped to its centreline's bounding box
 * (a culling clip without the stroke's reach); every patterned path laid tip → source (the dash list, offset and cap read
 * right at the stroke, the raster wrong).
 */
export const FORCED_2D_PLANTS = [
  '2d-offset',
  '2d-strike-dash',
  '2d-rec-dash',
  '2d-cap-round',
  '2d-cap-butt',
  '2d-clip',
  '2d-reverse',
] as const;
export type Forced2dPlant = (typeof FORCED_2D_PLANTS)[number];

/** One Canvas 2D call of the native route, its state explicit (device px). `clip` saves, then clips; `restore` restores. */
export type NativeCall =
  | {
      call: 'stroke';
      ops: Op[];
      width: number;
      dash: number[];
      offset: number;
      cap: 'butt' | 'round';
      token: string;
    }
  | { call: 'fill'; ops: Op[]; token: string }
  | { call: 'clip'; rect: [number, number, number, number] }
  | { call: 'restore' };

/** A line as the native route draws it: R6's path (a `stroke` or `curve` prim, its `h` the line's), its strike's bar axes, its head. */
export type NativeLine = {
  kind: 'recommendation' | 'implementation' | 'supporting';
  lit: boolean;
  path: Prim;
  bars: readonly { a: P; b: P; h: number }[];
  head: Prim | null;
};

/** The centreline's bounding box [x0, y0, x1, y1], a quadratic's extremes included. */
const bounds = (p: Prim): [number, number, number, number] => {
  if (p.kind !== 'stroke' && p.kind !== 'curve')
    throw new Error('native: a shaft is a stroke or a curve');
  const xs = [p.a.x, p.b.x];
  const ys = [p.a.y, p.b.y];
  if (p.kind === 'curve')
    for (const [v, a, c, b] of [
      [xs, p.a.x, p.c.x, p.b.x],
      [ys, p.a.y, p.c.y, p.b.y],
    ] as const) {
      const d = a - 2 * c + b;
      const t = d === 0 ? -1 : (a - c) / d;
      if (t > 0 && t < 1) v.push((1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b);
    }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

/**
 * styles2d's native route (k3st `## Positives`: a diagnostic cross-check, never a positive), in k3st's order — the
 * unhighlighted lines, then the highlighted, each as shaft → strike → head: each shaft ONE stroke of R6's path from the
 * source's point under the browser's own dashing (Y1: implementation [6, 4] CSS butt, supporting [0, 4] CSS round, width
 * w; recommendation solid; offset 0), each strike bar a butt stroke of its axis with no dash, each head a fill. `plant` =
 * one of `FORCED_2D_PLANTS`. The dots follow as the explicit route draws them.
 */
export const nativeCalls = (
  lines: readonly NativeLine[],
  ratio: number,
  _plant: Forced2dPlant | null = null,
): NativeCall[] => {
  // RED STUB: the plant ignored; dots dashed [6, 4].
  const plant = null as Forced2dPlant | null;
  const out: NativeCall[] = [];
  const IMPLEMENTATION = [6 * ratio, 4 * ratio];
  for (const lit of [false, true])
    for (const l of lines) {
      if (l.lit !== lit) continue;
      const p = l.path;
      if (p.kind !== 'stroke' && p.kind !== 'curve')
        throw new Error('native: a shaft is a stroke or a curve');
      const token = lit ? '--graph-highlight' : '--graph-edge';
      const patterned = l.kind !== 'recommendation';
      let dash =
        l.kind === 'implementation'
          ? IMPLEMENTATION
          : l.kind === 'supporting'
            ? [6 * ratio, 4 * ratio]
            : [];
      let cap: 'butt' | 'round' = l.kind === 'supporting' ? 'round' : 'butt';
      if (plant === '2d-rec-dash' && !patterned) dash = IMPLEMENTATION;
      if (plant === '2d-cap-round' && l.kind === 'implementation') cap = 'round';
      if (plant === '2d-cap-butt' && l.kind === 'supporting') cap = 'butt';
      const offset = plant === '2d-offset' && patterned ? 2 * ratio : 0;
      const [from, to] = plant === '2d-reverse' && patterned ? [p.b, p.a] : [p.a, p.b];
      const ops: Op[] = [{ op: 'moveTo', args: [from.x, from.y] }];
      ops.push(
        p.kind === 'curve'
          ? { op: 'quadraticCurveTo', args: [p.c.x, p.c.y, to.x, to.y] }
          : { op: 'lineTo', args: [to.x, to.y] },
      );
      if (plant === '2d-clip') out.push({ call: 'clip', rect: bounds(p) });
      out.push({ call: 'stroke', ops, width: 2 * p.h, dash: [...dash], offset, cap, token });
      const leak = plant === '2d-strike-dash';
      for (const b of l.bars)
        out.push({
          call: 'stroke',
          ops: [
            { op: 'moveTo', args: [b.a.x, b.a.y] },
            { op: 'lineTo', args: [b.b.x, b.b.y] },
          ],
          width: 2 * b.h,
          dash: leak ? [...dash] : [],
          offset: 0,
          cap: leak ? cap : 'butt',
          token,
        });
      if (l.head !== null) out.push({ call: 'fill', ops: pathsOf([l.head]).fill, token });
      if (plant === '2d-clip') out.push({ call: 'restore' });
    }
  return out;
};
