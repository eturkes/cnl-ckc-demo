// k3st's styled gold (`.agent/contracts/k3st.md` `## Gold` + `## Grading`): pure, float64, device px throughout.
import { CHORD, alphaOf } from './fidelity.mjs';

/**
 * @typedef {{ x: number, y: number }} Point
 * @typedef {{ a: Point, c: Point | null, b: Point }} Path  a line's centreline P: straight (c = null) or quadratic
 * @typedef {{ width: number, height: number, rgba: ArrayLike<number> }} Image
 * @typedef {{ mass: number, x: number, y: number }} Moment  Σα and the α-weighted centroid
 * @typedef {import('./fidelity.mjs').Primitive} Primitive
 * @typedef {import('./fidelity.mjs').Group} Group
 */

/** A run end or dot centre within TIE device px of the true |P| is a tie, inclusive (k3st Y1, S5). */
export const TIE = 1e-6;
/** Y3's highlighted line width, CSS px. */
export const HIGHLIGHT_WIDTH = 2.5;

/** @param {Path} p @param {number} t @returns {Point} */
export const pointAt = (p, t) =>
  p.c === null
    ? { x: p.a.x + (p.b.x - p.a.x) * t, y: p.a.y + (p.b.y - p.a.y) * t }
    : {
        x: (1 - t) ** 2 * p.a.x + 2 * (1 - t) * t * p.c.x + t * t * p.b.x,
        y: (1 - t) ** 2 * p.a.y + 2 * (1 - t) * t * p.c.y + t * t * p.b.y,
      };

/** B'(t). @param {Path} p @param {number} t @returns {Point} */
const velocity = (p, t) =>
  p.c === null
    ? { x: p.b.x - p.a.x, y: p.b.y - p.a.y }
    : {
        x: 2 * (p.c.x - p.a.x + t * (p.a.x - 2 * p.c.x + p.b.x)),
        y: 2 * (p.c.y - p.a.y + t * (p.a.y - 2 * p.c.y + p.b.y)),
      };

/**
 * The unit tangent at t; at a stationary point (a retrace's turn) the one-sided tangent leaving it, along
 * a − 2c + b (Y2's axis there); at a path of no length, a → b, which throws when a = b.
 *
 * @param {Path} p @param {number} t @returns {Point}
 */
export const tangentAt = (p, t) => {
  let v = velocity(p, t);
  if (Math.hypot(v.x, v.y) < 1e-12 && p.c !== null)
    v = { x: p.a.x - 2 * p.c.x + p.b.x, y: p.a.y - 2 * p.c.y + p.b.y };
  if (Math.hypot(v.x, v.y) < 1e-12) v = { x: p.b.x - p.a.x, y: p.b.y - p.a.y };
  const n = Math.hypot(v.x, v.y);
  if (!(n > 0)) throw new RangeError('a path of no length and no direction');
  return { x: v.x / n, y: v.y / n };
};

/** ∫ √(x² + k) dx, k >= 0, from 0. @param {number} x @param {number} k */
const primitive = (x, k) =>
  k === 0
    ? (x * Math.abs(x)) / 2
    : (x * Math.sqrt(x * x + k) + k * Math.asinh(x / Math.sqrt(k))) / 2;

/** 64-panel 16-point Gauss–Legendre: the fallback where the closed form cancels (|x| ≫ √k). */
/** @type {[number, number][]} */
const GL16 = [
  [0.0950125098376374, 0.1894506104550685],
  [0.2816035507792589, 0.1826034150449236],
  [0.4580167776572274, 0.1691565193950025],
  [0.6178762444026438, 0.1495959888165767],
  [0.755404408355003, 0.1246289712555339],
  [0.8656312023878318, 0.0951585116824928],
  [0.9445750230732326, 0.0622535239386479],
  [0.9894009349916499, 0.0271524594117541],
];
/** @param {(u: number) => number} f @param {number} t */
const gauss = (f, t) => {
  const panels = 64;
  let sum = 0;
  for (let i = 0; i < panels; i++) {
    const lo = (t * i) / panels;
    const half = t / panels / 2;
    for (const [x, w] of GL16)
      sum += w * half * (f(lo + half - half * x) + f(lo + half + half * x));
  }
  return sum;
};

/**
 * Arc length from B(0) to B(t): closed form for a quadratic — speed 2√α · √(u² + k) with u = t + β/2α —
 * Gauss–Legendre where that form would cancel; exact for a straight path.
 *
 * @param {Path} p @param {number} [t]
 */
export const arcLength = (p, t = 1) => {
  if (p.c === null) return Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y) * t;
  const A = { x: p.c.x - p.a.x, y: p.c.y - p.a.y };
  const B = { x: p.a.x - 2 * p.c.x + p.b.x, y: p.a.y - 2 * p.c.y + p.b.y };
  const alpha = B.x * B.x + B.y * B.y;
  const beta = 2 * (A.x * B.x + A.y * B.y);
  const gamma = A.x * A.x + A.y * A.y;
  if (alpha <= 1e-24 * Math.max(gamma, 1)) return 2 * Math.sqrt(gamma) * t;
  const shift = beta / (2 * alpha);
  const k = Math.max(0, gamma / alpha - shift * shift);
  if (Math.abs(shift) + Math.abs(t + shift) > 1e4 * Math.max(Math.sqrt(k), 1e-300))
    return gauss((u) => 2 * Math.sqrt(Math.max(0, alpha * u * u + beta * u + gamma)), t);
  return 2 * Math.sqrt(alpha) * (primitive(t + shift, k) - primitive(shift, k));
};

/** The parameter at arc length s (clamped to the path), bisection to 1e-10 device px. @param {Path} p @param {number} s */
export const atLength = (p, s) => {
  const total = arcLength(p);
  if (s <= 0) return 0;
  if (s >= total) return 1;
  if (p.c === null) return s / total;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 200 && hi - lo > 1e-16; i++) {
    const mid = (lo + hi) / 2;
    const at = arcLength(p, mid);
    if (Math.abs(at - s) <= 1e-10) return mid;
    if (at < s) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
};

/**
 * Y1 implementation: butt-ended runs over s ∈ [10k, 10k + 6] CSS ∩ [0, |P|] for each integer k >= 0, source-fixed;
 * an empty or zero-length intersection draws nothing.
 *
 * @param {Path} p @param {number} dpr @returns {{ s0: number, s1: number, t0: number, t1: number }[]}
 */
export const dashRuns = (p, dpr) => {
  const total = arcLength(p);
  const runs = [];
  for (let k = 0; 10 * k * dpr <= total + TIE; k++) {
    const s0 = 10 * k * dpr;
    const s1 = Math.min((10 * k + 6) * dpr, total);
    if (s1 - s0 > TIE) runs.push({ s0, s1, t0: atLength(p, s0), t1: atLength(p, s1) });
  }
  return runs;
};

/**
 * Y1 supporting: a disk centred on P(4k) CSS for each integer k >= 0 with 4k <= |P|, a tie inclusive.
 *
 * @param {Path} p @param {number} dpr @returns {{ s: number, t: number, c: Point }[]}
 */
export const dotCentres = (p, dpr) => {
  const total = arcLength(p);
  const dots = [];
  for (let k = 0; 4 * k * dpr <= total + TIE; k++) {
    const s = Math.min(4 * k * dpr, total);
    const t = atLength(p, s);
    dots.push({ s, t, c: pointAt(p, t) });
  }
  return dots;
};

/**
 * Y2: two butt-capped bars, length 8 CSS and width w CSS, centred on P(|P|/2), turned ±60° from the tangent there
 * (at |P| = 0: `axis`, the source → target unit direction; without it such a path throws by name).
 *
 * @param {Path} p @param {number} w CSS @param {number} dpr @param {Point} [axis]
 * @returns {{ centre: Point, tangent: Point, bars: Point[][] }}
 */
export const strikeBars = (p, w, dpr, axis) => {
  const total = arcLength(p);
  const t = total === 0 ? 0 : atLength(p, total / 2);
  const centre = pointAt(p, t);
  const tangent =
    total === 0 ? (axis ?? tangentAt({ a: p.a, c: null, b: p.b }, 0)) : tangentAt(p, t);
  const bars = [Math.PI / 3, -Math.PI / 3].map((turn) => {
    const ux = tangent.x * Math.cos(turn) - tangent.y * Math.sin(turn);
    const uy = tangent.x * Math.sin(turn) + tangent.y * Math.cos(turn);
    const [l, h] = [4 * dpr, (w / 2) * dpr];
    return [
      { x: centre.x - ux * l - uy * h, y: centre.y - uy * l + ux * h },
      { x: centre.x + ux * l - uy * h, y: centre.y + uy * l + ux * h },
      { x: centre.x + ux * l + uy * h, y: centre.y + uy * l - ux * h },
      { x: centre.x - ux * l + uy * h, y: centre.y - uy * l - ux * h },
    ];
  });
  return { centre, tangent, bars };
};

/** Real roots of c3 t³ + c2 t² + c1 t + c0, each polished by Newton steps. @param {number[]} cs */
const cubicRoots = ([c3 = 0, c2 = 0, c1 = 0, c0 = 0]) => {
  const scale = Math.max(Math.abs(c3), Math.abs(c2), Math.abs(c1), Math.abs(c0));
  /** @type {number[]} */
  let roots = [];
  if (Math.abs(c3) <= 1e-14 * scale) {
    if (Math.abs(c2) <= 1e-14 * scale) roots = Math.abs(c1) > 0 ? [-c0 / c1] : [];
    else {
      const disc = c1 * c1 - 4 * c2 * c0;
      if (disc >= 0)
        roots = [(-c1 - Math.sqrt(disc)) / (2 * c2), (-c1 + Math.sqrt(disc)) / (2 * c2)];
    }
  } else {
    const [a, b, c] = [c2 / c3, c1 / c3, c0 / c3];
    const q = (a * a - 3 * b) / 9;
    const r = (2 * a * a * a - 9 * a * b + 27 * c) / 54;
    if (r * r < q * q * q) {
      const th = Math.acos(Math.max(-1, Math.min(1, r / Math.sqrt(q * q * q))));
      const m = -2 * Math.sqrt(q);
      roots = [th, th + 2 * Math.PI, th - 2 * Math.PI].map((x) => m * Math.cos(x / 3) - a / 3);
    } else {
      const A = -Math.sign(r) * Math.cbrt(Math.abs(r) + Math.sqrt(r * r - q * q * q));
      const B = A === 0 ? 0 : q / A;
      roots = [A + B - a / 3];
      // a double root where the two complex ones meet the real axis
      if (Math.abs(A - B) < 1e-9 * Math.max(1, Math.abs(A))) roots.push(-(A + B) / 2 - a / 3);
    }
  }
  return roots.map((t) => {
    let x = t;
    for (let i = 0; i < 4; i++) {
      const f = ((c3 * x + c2) * x + c1) * x + c0;
      const df = (3 * c3 * x + 2 * c2) * x + c1;
      if (df === 0) break;
      x -= f / df;
    }
    return x;
  });
};

/**
 * The feet of q on P: every t ∈ [t0, t1] where q − B(t) ⟂ B'(t), with the distance there.
 *
 * @param {Path} p @param {Point} q @param {number} t0 @param {number} t1 @returns {{ t: number, d: number }[]}
 */
export const feet = (p, q, t0 = 0, t1 = 1) => {
  const ts =
    p.c === null
      ? [
          ((q.x - p.a.x) * (p.b.x - p.a.x) + (q.y - p.a.y) * (p.b.y - p.a.y)) /
            ((p.b.x - p.a.x) ** 2 + (p.b.y - p.a.y) ** 2),
        ]
      : (() => {
          const A = { x: p.c.x - p.a.x, y: p.c.y - p.a.y };
          const B = { x: p.a.x - 2 * p.c.x + p.b.x, y: p.a.y - 2 * p.c.y + p.b.y };
          const r = { x: q.x - p.a.x, y: q.y - p.a.y };
          return cubicRoots([
            -(B.x * B.x + B.y * B.y),
            -3 * (A.x * B.x + A.y * B.y),
            r.x * B.x + r.y * B.y - 2 * (A.x * A.x + A.y * A.y),
            r.x * A.x + r.y * A.y,
          ]);
        })();
  const eps = 1e-12;
  return ts
    .filter((t) => Number.isFinite(t) && t >= t0 - eps && t <= t1 + eps)
    .map((t) => {
      const at = pointAt(p, Math.min(t1, Math.max(t0, t)));
      return { t, d: Math.hypot(q.x - at.x, q.y - at.y) };
    });
};

/**
 * k3st S10: a run's ink = the union of P's normal segments ±h over the run's own [t0, t1] — no end plane cuts
 * the ink elsewhere, so a run that turns back past one of its own ends keeps it.
 *
 * @param {Path} p @param {{ t0: number, t1: number }} run @param {number} h @param {Point} q
 */
export const runContains = (p, run, h, q) =>
  feet(p, q, run.t0, run.t1).some((f) => f.d <= h + 1e-12);

/** P's control point over [t0, t1] (its blossom): with B(t0) and B(t1) it spans that stretch of P. @param {Path & { c: Point }} p @param {number} t0 @param {number} t1 @returns {Point} */
const blossom = (p, t0, t1) => {
  const [u0, u1] = [1 - t0, 1 - t1];
  const m = u0 * t1 + t0 * u1;
  return {
    x: u0 * u1 * p.a.x + m * p.c.x + t0 * t1 * p.b.x,
    y: u0 * u1 * p.a.y + m * p.c.y + t0 * t1 * p.b.y,
  };
};

/** P's unit normal at t (the tangent turned +90°). @param {Path} p @param {number} t @returns {Point} */
const normalAt = (p, t) => {
  const u = tangentAt(p, t);
  return { x: -u.y, y: u.x };
};

/** Distance from q to the segment a → b. @param {Point} q @param {Point} a @param {Point} b */
const toSegment = (q, a, b) => {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const ll = ex * ex + ey * ey;
  const t = ll === 0 ? 0 : Math.min(1, Math.max(0, ((q.x - a.x) * ex + (q.y - a.y) * ey) / ll));
  return Math.hypot(q.x - a.x - ex * t, q.y - a.y - ey * t);
};

/**
 * k3st `## Gold`: a dash run as a band-rule primitive. Straight: its butt box. Curved: its own quadratic (P over
 * [t0, t1], blossom control point, read exactly by `quadraticHolds`, as `runContains` reads it) held as normal quads:
 * piece k = the four ends of P's normal segments ±h at t_k and t_k+1 (a bow-tie where those normals cross inside h),
 * so the union is the run's restricted-normal ink with no plane cut anywhere — a run turning back past its own end
 * keeps that ink (S10), and a curvature radius under h needs no exception. The pieces halve until each one's two
 * offset edges lie within CHORD of the offset curves at its middle parameter.
 *
 * @param {Path} p @param {{ t0: number, t1: number }} run @param {number} h @returns {Primitive}
 */
export const runPrimitive = (p, { t0, t1 }, h) => {
  const a = pointAt(p, t0);
  const b = pointAt(p, t1);
  if (p.c === null) return { kind: 'stroke', a, b, h };
  const c = blossom(/** @type {Path & { c: Point }} */ (p), t0, t1);
  /** @param {number} t @param {number} side */
  const end = (t, side) => {
    const [q, n] = [pointAt(p, t), normalAt(p, t)];
    return { x: q.x + side * h * n.x, y: q.y + side * h * n.y };
  };
  const bend = Math.hypot(a.x - 2 * c.x + b.x, a.y - 2 * c.y + b.y);
  for (let n = Math.max(1, Math.ceil(Math.sqrt(bend / (4 * CHORD)))); ; n *= 2) {
    const ts = Array.from({ length: n + 1 }, (_, k) => t0 + ((t1 - t0) * k) / n);
    const fine =
      n >= 1 << 16 ||
      ts.slice(1).every((tb, k) => {
        const ta = /** @type {number} */ (ts[k]);
        const tm = (ta + tb) / 2;
        return [1, -1].every(
          (side) => toSegment(end(tm, side), end(ta, side), end(tb, side)) <= CHORD,
        );
      });
    if (!fine) continue;
    return {
      kind: 'curve',
      a,
      c,
      b,
      h,
      pieces: ts.slice(1).map((tb, k) => {
        const ta = /** @type {number} */ (ts[k]);
        return {
          a: pointAt(p, ta),
          b: pointAt(p, tb),
          h,
          cuts: [],
          quad: [end(ta, 1), end(tb, 1), end(tb, -1), end(ta, -1)],
        };
      }),
    };
  }
};

/**
 * k3st `## Gold`: one line's styled primitives, device px, which replace its one stroke in its paint group — Y1's shaft
 * by kind, Y2's two bars when superseded, the 7 × 6 head as R6 places it.
 *
 * @param {{ stroke: Primitive, head: Primitive }} line  `expectLine`'s, at the line's own width (Y3: 2.5 CSS highlighted)
 * @param {{ kind: string, superseded: boolean, dpr: number, axis: Point }} style  `axis` = the source → target unit
 *   direction, Y2's strike axis at |P| = 0
 * @returns {Primitive[]}
 */
export const styledPrimitives = (line, { kind, superseded, dpr, axis }) => {
  const { stroke } = line;
  if (stroke.kind !== 'stroke' && stroke.kind !== 'curve')
    throw new TypeError(`a line's shaft is a stroke or a curve, not a ${stroke.kind}`);
  /** @type {Path} */
  const p = { a: stroke.a, c: stroke.kind === 'curve' ? stroke.c : null, b: stroke.b };
  const { h } = stroke;
  /** @type {Primitive[]} */
  let shaft;
  if (kind === 'recommendation') shaft = [stroke];
  else if (kind === 'implementation')
    shaft = dashRuns(p, dpr).map((run) => runPrimitive(p, run, h));
  else if (kind === 'supporting')
    shaft = dotCentres(p, dpr).map(
      (d) => /** @type {Primitive} */ ({ kind: 'disk', c: d.c, r: h }),
    );
  else throw new RangeError(`unknown line kind ${kind}`);
  /** @type {Primitive[]} */
  const strike = superseded
    ? strikeBars(p, (2 * h) / dpr, dpr, axis).bars.map((q) => ({ kind: 'polygon', p: q }))
    : [];
  return [...shaft, ...strike, line.head];
};

/**
 * k3st `## Gold` order: the unhighlighted lines' styled primitives as one `edge` group, the highlighted lines' as one
 * `highlight` group painted after it (Y3); the caller appends the dot groups.
 *
 * @param {readonly { prims: readonly Primitive[], highlighted: boolean }[]} lines
 * @param {{ edge: readonly number[], highlight: readonly number[] }} colours
 * @returns {Group[]}
 */
export const lineGroups = (lines, { edge, highlight }) => [
  {
    name: 'edge',
    colour: edge,
    prims: lines.filter((l) => !l.highlighted).flatMap((l) => [...l.prims]),
  },
  {
    name: 'highlight',
    colour: highlight,
    prims: lines.filter((l) => l.highlighted).flatMap((l) => [...l.prims]),
  },
];

/** A pixel's α at image index i. @param {Image} image @param {number} i @param {readonly number[]} fg @param {readonly number[]} bg */
const alphaAt = (image, i, fg, bg) =>
  alphaOf([image.rgba[4 * i] ?? 0, image.rgba[4 * i + 1] ?? 0, image.rgba[4 * i + 2] ?? 0], fg, bg);

/**
 * k3st tier I, dots: each disk's ink mass + centroid over its exclusive cell (pixels nearer it than any other disk,
 * within r + 1.5), against the gold's πr² and centre: mass within max(1, 10 %), centroid ≤ .45.
 *
 * @param {Image} image @param {Point} offset device px of the image's (0, 0)
 * @param {{ c: Point, r: number }[]} disks
 * @param {{ fg: readonly number[], bg: readonly number[] }} paint
 */
export const diskInventory = (image, offset, disks, { fg, bg }) => {
  const sums = disks.map(() => ({ mass: 0, mx: 0, my: 0 }));
  for (let py = 0; py < image.height; py++)
    for (let px = 0; px < image.width; px++) {
      const x = px + offset.x + 0.5;
      const y = py + offset.y + 0.5;
      let best = -1;
      let bestD = Infinity;
      disks.forEach((disk, j) => {
        const d = Math.hypot(x - disk.c.x, y - disk.c.y);
        if (d < bestD) [best, bestD] = [j, d];
      });
      const disk = disks[best];
      const sum = sums[best];
      if (disk === undefined || sum === undefined || bestD > disk.r + 1.5) continue;
      const alpha = alphaAt(image, py * image.width + px, fg, bg);
      sum.mass += alpha;
      sum.mx += alpha * x;
      sum.my += alpha * y;
    }
  return disks.map((disk, j) => {
    const { mass, mx, my } = /** @type {{ mass: number, mx: number, my: number }} */ (sums[j]);
    const gold = Math.PI * disk.r * disk.r;
    const off = mass > 0 ? Math.hypot(mx / mass - disk.c.x, my / mass - disk.c.y) : Infinity;
    return { mass, gold, off, ok: Math.abs(mass - gold) <= Math.max(1, 0.1 * gold) && off <= 0.45 };
  });
};

/**
 * k3st tier I, dot phase: the signed first harmonic Σα cos(2π s / 4d) / Σα, s = the foot's arc length in device px
 * (period 4 CSS = 4d device px), over pixels whose foot lies in [from, to] within h + 1 of P.
 *
 * @param {Image} image @param {Point} offset @param {Path} p
 * @param {{ fg: readonly number[], bg: readonly number[], dpr: number, from: number, to: number, h: number }} at
 */
export const harmonic = (image, offset, p, { fg, bg, dpr, from, to, h }) => {
  let num = 0;
  let den = 0;
  for (let py = 0; py < image.height; py++)
    for (let px = 0; px < image.width; px++) {
      const q = { x: px + offset.x + 0.5, y: py + offset.y + 0.5 };
      const foot = feet(p, q).sort((m, n) => m.d - n.d)[0];
      if (foot === undefined || foot.d > h + 1) continue;
      const s = arcLength(p, foot.t);
      if (s < from || s > to) continue;
      const alpha = alphaAt(image, py * image.width + px, fg, bg);
      num += alpha * Math.cos((2 * Math.PI * s) / (4 * dpr));
      den += alpha;
    }
  return den > 0 ? num / den : 0;
};

/**
 * k3st tier I, strike: four lobe windows in the local tangent frame (0 < |x| ≤ 5d, h + 1 < |y| ≤ 5d) — mass and
 * centroid (local coordinates) per window, ordered (+x +y, +x −y, −x +y, −x −y). `coverage(x, y)` gives α at a point.
 *
 * @param {(x: number, y: number) => number} coverage α at a device-px pixel centre
 * @param {{ centre: Point, tangent: Point, dpr: number, h: number, step?: number }} frame
 * @returns {Moment[]}
 */
export const lobes = (coverage, { centre, tangent, dpr, h, step = 1 }) => {
  const reach = 5 * dpr;
  const windows = [0, 1, 2, 3].map(() => ({ mass: 0, mx: 0, my: 0 }));
  const span = Math.ceil(reach * Math.SQRT2) + 2;
  for (let gy = -span; gy <= span; gy += step)
    for (let gx = -span; gx <= span; gx += step) {
      const x = Math.floor(centre.x) + gx + (step === 1 ? 0.5 : 0);
      const y = Math.floor(centre.y) + gy + (step === 1 ? 0.5 : 0);
      const lx = (x - centre.x) * tangent.x + (y - centre.y) * tangent.y;
      const ly = -(x - centre.x) * tangent.y + (y - centre.y) * tangent.x;
      if (lx === 0 || Math.abs(lx) > reach || Math.abs(ly) <= h + 1 || Math.abs(ly) > reach)
        continue;
      const w = windows[(lx > 0 ? 0 : 2) + (ly > 0 ? 0 : 1)];
      if (w === undefined) continue;
      const alpha = coverage(x, y) * step * step;
      w.mass += alpha;
      w.mx += alpha * lx;
      w.my += alpha * ly;
    }
  return windows.map((w) => ({
    mass: w.mass,
    x: w.mass > 0 ? w.mx / w.mass : NaN,
    y: w.mass > 0 ? w.my / w.mass : NaN,
  }));
};

/**
 * k3st Y3 clear: two decoded frames compared pixel by pixel.
 *
 * @param {Image} a @param {Image} b @returns {{ equal: boolean, diff: number, first: number }}
 */
export const matchedFrames = (a, b) => {
  if (a.width !== b.width || a.height !== b.height)
    return { equal: false, diff: Infinity, first: 0 };
  let diff = 0;
  let first = -1;
  for (let i = 0; i < a.width * a.height; i++) {
    let same = true;
    for (let c = 0; c < 4; c++) if (a.rgba[4 * i + c] !== b.rgba[4 * i + c]) same = false;
    if (!same) {
      diff += 1;
      if (first < 0) first = i;
    }
  }
  return { equal: diff === 0, diff, first };
};
