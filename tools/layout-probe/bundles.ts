// k3st `## layout:check`: ONE classification of a frame's line ink, read by R3 + R6 (geometry) and Y1–Y4 (styles).
// Every stroked subpath, filled polygon and line disk is assigned to the centreline it lies on — a candidate = one
// line direction × one legal fan slot × one reflection (R6 leaves both open) — so a native dashed stroke of the whole
// path and a renderer's own runs, disks and bars land in one bundle per drawn path. Pure, CSS px.
import { arcLength, feet, pointAt, strikeBars } from '../layout-budget/styles.mjs';
import { dashInk, ringDisk, type Ink } from './pieces.js';
import type { State } from './observe.js';

export interface Point {
  x: number;
  y: number;
}
export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
/** A centreline: straight (c = null) or quadratic, from the source's point to the tip. */
export interface Path {
  a: Point;
  c: Point | null;
  b: Point;
}
export interface LineIn {
  id: string;
  source: string;
  target: string;
  kind?: string;
  superseded?: boolean;
}
export interface Candidate {
  key: string;
  pair: string;
  source: string;
  target: string;
  /** The signed midpoint offset in the line's own frame, CSS px. */
  o: number;
  p: Path;
  readonly length: number;
  /** The source → target unit direction (Y2's strike axis at |P| = 0). */
  axis: Point;
  readonly pieces: Pieces;
  /** R6's head: tip, then its two base corners. */
  readonly head: [Point, Point, Point];
  readonly box: Rect;
}
/** What the lines of one direction may draw besides one whole stroke: dash runs, line disks, strike bars (Y1–Y2). */
export interface Pieces {
  readonly run: boolean;
  readonly disk: boolean;
  readonly bar: boolean;
}
const SOLID: Pieces = { run: false, disk: false, bar: false };
/** One stroked subpath, in CSS px, with the state it is stroked under. */
export interface Sub {
  p: Path;
  length: number;
  state: State;
  /** Width in CSS px (the transform's scale applied). */
  width: number;
  order: number;
}
export interface Disk {
  c: Point;
  r: number;
  colour: string;
  order: number;
}
export interface Poly {
  v: Point[];
  colour: string;
  order: number;
}
/** Ink along a bundle's centreline: [s0, s1] of P's arc length, CSS px; a disk has s0 = s1 and its radius. */
export interface PathInk {
  s0: number;
  s1: number;
  cap: CanvasLineCap | 'disk';
  r: number;
  colour: string;
  width: number;
  order: number;
}
export interface Bar {
  /** A stroked bar's painted ink along its own axis (from its end a), or a filled bar's corners. */
  a: Point;
  b: Point;
  ink: Ink[] | null;
  corners: Point[] | null;
  width: number;
  colour: string;
  order: number;
}
export interface Bundle {
  cand: Candidate;
  ink: PathInk[];
  bars: Bar[];
  heads: Poly[];
  order: number;
}
/** A piece lying on several centrelines and fitting the pattern of more than one: its ink as each would read it. */
export interface Shared {
  inks: Map<string, PathInk[]>;
  /** The centrelines `inks` names. */
  cands?: readonly Candidate[];
}
export interface Classified {
  bundles: Map<string, Bundle>;
  /** Pieces on no candidate, each with what it is and where. */
  stray: { what: string; at: Point; order: number; piece: Sub | Poly | Disk }[];
  /** Pieces several candidates hold alike (collinear lines, a shared source point), shared out at grading. */
  pool: Shared[];
}

/** A run end, disk centre or bar end within this many CSS px of the gold's (a renderer's own arc length). */
export const RUN_TOL = 0.01;
/** A point on a centreline: absolute CSS px, as R6's other identities (`oracle.ts` TOL). */
export const ON_TOL = 1e-6;
/** A bar-like piece whose centre lies within this many CSS px of P's middle is that path's strike (Y2 grades it). */
export const STRIKE_NEAR = 5;
/** A filled arc or ring under this radius is a line's disk; at or over it, a concept's dot. */
export const LINE_DISK_MAX = 3;
/** Radians and CSS px within which two straight centrelines read as one line of the plane (over-wide costs a test). */
const COLUMN_TURN = 1e-6;
const COLUMN_OFF = 1e-2;
const STEP = 10;
const ARROW = { length: 7, half: 3 };
const CELL = 24;
/** CSS px off a centreline a point may lie and still belong to it: past a strike bar's reach (`box`). */
const REACH = 6;

export const pairKey = (a: string, b: string) => [a, b].sort().join('\0');
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** R6's centreline for one direction at signed offset o (`path.ts` reflectedPathHits' frame). */
export const candidateOf = (
  source: string,
  target: string,
  a: Point,
  b: Point,
  rim: number,
  o: number,
  pieces: Pieces = SOLID,
): Candidate | null => {
  const chord = Math.hypot(b.x - a.x, b.y - a.y);
  if (chord === 0) return null;
  const ux = (b.x - a.x) / chord;
  const uy = (b.y - a.y) / chord;
  const e = { x: b.x - rim * ux, y: b.y - rim * uy };
  const c = o === 0 ? null : { x: (a.x + e.x) / 2 - uy * o * 2, y: (a.y + e.y) / 2 + ux * o * 2 };
  const p: Path = { a, c, b: e };
  // A frame builds a candidate per line, slot and side: the head, box and length are read on demand.
  let head: [Point, Point, Point] | undefined;
  const headOf = (): [Point, Point, Point] => {
    if (head) return head;
    const tl = c === null ? 0 : dist(e, c);
    const tx = tl > 0 && c ? (e.x - c.x) / tl : ux;
    const ty = tl > 0 && c ? (e.y - c.y) / tl : uy;
    return (head = [
      e,
      {
        x: e.x - tx * ARROW.length - ty * ARROW.half,
        y: e.y - ty * ARROW.length + tx * ARROW.half,
      },
      {
        x: e.x - tx * ARROW.length + ty * ARROW.half,
        y: e.y - ty * ARROW.length - tx * ARROW.half,
      },
    ]);
  };
  let box: Rect | undefined;
  const boxOf = (): Rect => {
    if (box) return box;
    const h = headOf();
    const xs = [a.x, e.x, ...(c ? [c.x] : []), ...h.map((q) => q.x)];
    const ys = [a.y, e.y, ...(c ? [c.y] : []), ...h.map((q) => q.y)];
    // A strike bar reaches 4 CSS px + half its width past the centreline.
    return (box = {
      left: Math.min(...xs) - REACH,
      right: Math.max(...xs) + REACH,
      top: Math.min(...ys) - REACH,
      bottom: Math.max(...ys) + REACH,
    });
  };
  let length: number | undefined;
  return {
    key: `${source}\0${target}\0${String(o)}`,
    pair: pairKey(source, target),
    source,
    target,
    o,
    p,
    // Arc length costs a closed form or a 1024-point quadrature: read only by the style rows.
    get length() {
      return (length ??= arcLength(p));
    },
    axis: { x: ux, y: uy },
    pieces,
    get head() {
      return headOf();
    },
    get box() {
      return boxOf();
    },
  };
};

/** Each pair's slot magnitudes: |k − (n − 1)/2| steps over the n lines the view draws for it (R6, Y4 re-spread). */
export const slots = (n: number) =>
  Array.from({ length: n }, (_, k) => Math.abs((k - (n - 1) / 2) * STEP));

/** Every legal centreline of the drawn lines: each direction × each slot magnitude of its pair × both reflections. */
export const candidatesOf = (
  lines: readonly LineIn[],
  points: ReadonlyMap<string, Point>,
  rimOf: (id: string) => number,
): Candidate[] => {
  const counts = new Map<string, number>();
  for (const l of lines) {
    const k = pairKey(l.source, l.target);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const held = new Map<string, Pieces>();
  for (const l of lines) {
    const direction = `${l.source}\0${l.target}`;
    const p = held.get(direction) ?? SOLID;
    held.set(direction, {
      run: p.run || l.kind === 'implementation',
      disk: p.disk || l.kind === 'supporting',
      bar: p.bar || l.superseded === true,
    });
  }
  const magnitudes = new Map<number, number[]>();
  const done = new Set<string>();
  const out: Candidate[] = [];
  for (const l of lines) {
    const direction = `${l.source}\0${l.target}`;
    if (done.has(direction)) continue;
    done.add(direction);
    const a = points.get(l.source);
    const b = points.get(l.target);
    if (!a || !b) continue;
    const n = counts.get(pairKey(l.source, l.target)) ?? 1;
    let ms = magnitudes.get(n);
    if (!ms) magnitudes.set(n, (ms = [...new Set(slots(n))]));
    for (const m of ms)
      for (const o of m === 0 ? [0] : [m, -m]) {
        const c = candidateOf(l.source, l.target, a, b, rimOf(l.target), o, held.get(direction));
        if (c) out.push(c);
      }
  }
  return out;
};

/**
 * A candidate index: the candidates whose centreline passes within REACH of a point, and perhaps some beside it, by the
 * cells each one crosses. `within` bounds the cells filled (a full view at zoom 1 spans thousands of px round a phone
 * canvas); a point past them reads every candidate.
 */
export const indexOf = (
  cands: readonly Candidate[],
  within: Rect = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity },
) => {
  const cells = new Map<number, Candidate[]>();
  const cell = (v: number) => Math.floor(v / CELL);
  const [x0, y0, x1, y1] = [within.left, within.top, within.right, within.bottom].map(cell) as [
    number,
    number,
    number,
    number,
  ];
  // Samples stand at most CELL / 2 apart, so every point within REACH of P lies within `side` of one.
  const side = REACH + CELL / 4;
  const bounds = {
    left: x0 * CELL - side,
    top: y0 * CELL - side,
    right: (x1 + 1) * CELL + side,
    bottom: (y1 + 1) * CELL + side,
  };
  for (const cand of cands) {
    const { box, p } = cand;
    if (
      box.right < bounds.left ||
      box.left > bounds.right ||
      box.bottom < bounds.top ||
      box.top > bounds.bottom
    )
      continue;
    const { a, b, c } = p;
    // |P'| peaks at an end of a quadratic.
    const speed = c === null ? dist(a, b) : 2 * Math.max(dist(a, c), dist(c, b));
    const n = Math.max(1, Math.ceil(speed / (CELL / 2)));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      const qx = c === null ? a.x + (b.x - a.x) * t : u * u * a.x + 2 * u * t * c.x + t * t * b.x;
      const qy = c === null ? a.y + (b.y - a.y) * t : u * u * a.y + 2 * u * t * c.y + t * t * b.y;
      if (qx < bounds.left || qx > bounds.right || qy < bounds.top || qy > bounds.bottom) continue;
      const right = Math.min(x1, cell(qx + side));
      const bottom = Math.min(y1, cell(qy + side));
      for (let y = Math.max(y0, cell(qy - side)); y <= bottom; y++)
        for (let x = Math.max(x0, cell(qx - side)); x <= right; x++) {
          const k = y * 1048576 + x;
          const list = cells.get(k);
          if (!list) cells.set(k, [cand]);
          else if (list[list.length - 1] !== cand) list.push(cand);
        }
    }
  }
  return (q: Point) => {
    const [x, y] = [cell(q.x), cell(q.y)];
    const near =
      x >= x0 && x <= x1 && y >= y0 && y <= y1 ? (cells.get(y * 1048576 + x) ?? []) : cands;
    return near.filter(
      (c) => q.x >= c.box.left && q.x <= c.box.right && q.y >= c.box.top && q.y <= c.box.bottom,
    );
  };
};

/**
 * The straight centrelines that share a line of the plane, each with the others on its own (the shipped layout holds
 * exact columns): two of them may hold one piece. Two at a wider angle share no piece a tolerance could blur.
 */
const columnsOf = (cands: readonly Candidate[]): ReadonlyMap<string, readonly Candidate[]> => {
  const angled = cands
    .filter((c) => c.p.c === null)
    .map((c) => ({ c, angle: Math.atan2(c.axis.y, c.axis.x) }))
    .map(({ c, angle }) => ({ c, angle: angle < 0 ? angle + Math.PI : angle }));
  // An axis at either end of the half turn meets the one at the other end.
  const wrapped = angled
    .filter(({ angle }) => angle < COLUMN_TURN)
    .map(({ c, angle }) => ({ c, angle: angle + Math.PI }));
  const all = [...angled, ...wrapped].sort((u, v) => u.angle - v.angle);
  const out = new Map<string, Candidate[]>();
  const join = (u: Candidate, v: Candidate) => {
    const list = out.get(u.key);
    if (list) list.push(v);
    else out.set(u.key, [v]);
  };
  for (const [i, u] of all.entries())
    for (let j = i + 1; j < all.length; j++) {
      const v = all[j];
      if (!v || v.angle - u.angle > COLUMN_TURN) break;
      const off = (q: Point) =>
        Math.abs((q.x - u.c.p.a.x) * u.c.axis.y - (q.y - u.c.p.a.y) * u.c.axis.x);
      if (v.c === u.c || Math.min(off(v.c.p.a), off(v.c.p.b)) > COLUMN_OFF) continue;
      join(u.c, v.c);
      join(v.c, u.c);
    }
  return out;
};

/** The parameter of q on P within tol, or null. */
export const onPath = (p: Path, q: Point, tol = ON_TOL): number | null => {
  if (dist(q, p.a) <= tol) return 0;
  if (dist(q, p.b) <= tol) return 1;
  let best: number | null = null;
  let bestD = tol;
  for (const f of feet(p, q, -1e-9, 1 + 1e-9))
    if (f.d <= bestD) {
      bestD = f.d;
      best = Math.min(1, Math.max(0, f.t));
    }
  return best;
};

/** Every parameter of q on P within tol, the nearest first: a retrace's ray holds a point twice, out and back. */
export const feetOn = (p: Path, q: Point, tol = ON_TOL): number[] => {
  const out: number[] = [];
  const add = (t: number) => {
    if (!out.some((u) => Math.abs(u - t) <= 1e-9)) out.push(t);
  };
  if (dist(q, p.a) <= tol) add(0);
  if (dist(q, p.b) <= tol) add(1);
  for (const f of feet(p, q, -1e-9, 1 + 1e-9).sort((u, v) => u.d - v.d))
    if (f.d <= tol) add(Math.min(1, Math.max(0, f.t)));
  return out;
};

/** P's control point over [t0, t1] (its blossom): a piece of a quadratic P is the quadratic it spans there. */
export const blossom = (p: Path & { c: Point }, t0: number, t1: number): Point => ({
  x: (1 - t0) * (1 - t1) * p.a.x + ((1 - t0) * t1 + t0 * (1 - t1)) * p.c.x + t0 * t1 * p.b.x,
  y: (1 - t0) * (1 - t1) * p.a.y + ((1 - t0) * t1 + t0 * (1 - t1)) * p.c.y + t0 * t1 * p.b.y,
});

/**
 * Whether a stroked subpath lies along P; its end parameters on P when it does. A subpath spanning P's two ends is P
 * itself only with P's control (every path of one direction shares both ends; at a contact zoom a fan's paths are
 * retraces along one ray); a shorter one must hold P's points and, curved, P's blossom.
 */
/** A subpath that IS P: its two ends (either way round) and its control P's. */
export const wholeOn = (p: Path, s: Path): { t0: number; t1: number } | null => {
  const forward = dist(s.a, p.a) <= ON_TOL && dist(s.b, p.b) <= ON_TOL;
  const backward = dist(s.a, p.b) <= ON_TOL && dist(s.b, p.a) <= ON_TOL;
  const same = p.c === null ? s.c === null : s.c !== null && dist(s.c, p.c) <= ON_TOL;
  if (!same || !(forward || backward)) return null;
  return forward ? { t0: 0, t1: 1 } : { t0: 1, t1: 0 };
};

export const subOn = (p: Path, s: Path): { t0: number; t1: number } | null => {
  const whole = wholeOn(p, s);
  if (whole) return whole;
  // A span of P's two ends with another control is another path of this direction; at a contact zoom P is a point.
  const spans =
    (dist(s.a, p.a) <= ON_TOL && dist(s.b, p.b) <= ON_TOL) ||
    (dist(s.a, p.b) <= ON_TOL && dist(s.b, p.a) <= ON_TOL);
  if (spans && dist(p.a, p.b) <= ON_TOL) return null;
  const t0 = onPath(p, s.a);
  const t1 = onPath(p, s.b);
  if (t0 === null || t1 === null) return null;
  for (const u of [0.25, 0.5, 0.75]) if (onPath(p, pointAt(s, u)) === null) return null;
  if (p.c !== null && s.c !== null && dist(s.c, blossom({ ...p, c: p.c }, t0, t1)) > ON_TOL * 1e3)
    return null;
  return { t0, t1 };
};

/**
 * Every stretch of P a shorter subpath may draw, for the geometry reading: one, but on a retrace, where each end lies on
 * the way out and on the way back. A curve's control tells the stretches apart; a straight stretch holds no turnaround.
 */
export const stretchesOn = (p: Path, s: Path): { t0: number; t1: number }[] => {
  const starts = feetOn(p, s.a);
  const ends = starts.length ? feetOn(p, s.b) : [];
  if (!ends.length || [0.25, 0.5, 0.75].some((u) => onPath(p, pointAt(s, u)) === null)) return [];
  const all = starts.flatMap((t0) => ends.map((t1) => ({ t0, t1 })));
  const { c } = p;
  if (c === null) return s.c === null ? all : [];
  return all.filter(({ t0, t1 }) => {
    const bend = blossom({ ...p, c }, t0, t1);
    return s.c === null
      ? dist(bend, s.a) + dist(bend, s.b) - dist(s.a, s.b) <= ON_TOL * 1e3
      : dist(s.c, bend) <= ON_TOL * 1e3;
  });
};

/** The two bars Y2 places on P at width w: their axis ends and corners. */
export const goldBars = (cand: Candidate, w: number) =>
  strikeBars(cand.p, w, 1, cand.axis).bars.map((q: Point[]) => ({
    a: { x: ((q[0]?.x ?? 0) + (q[3]?.x ?? 0)) / 2, y: ((q[0]?.y ?? 0) + (q[3]?.y ?? 0)) / 2 },
    b: { x: ((q[1]?.x ?? 0) + (q[2]?.x ?? 0)) / 2, y: ((q[1]?.y ?? 0) + (q[2]?.y ?? 0)) / 2 },
    corners: q,
  }));

/** P's point at half its length (Y2's strike centre). */
export const midOf = (cand: Candidate) => strikeBars(cand.p, 1.5, 1, cand.axis).centre;

export const sameSet = (u: readonly Point[], v: readonly Point[], tol: number) =>
  u.length === v.length && u.every((p) => v.some((q) => dist(p, q) <= tol));

/**
 * Assign every stroked subpath, filled polygon and line disk of a frame to the candidates it lies on: a subpath along
 * P is a shaft piece (its ink by the paint semantics), a straight 8 px subpath or a 4-corner fill centred on P's
 * middle a strike bar, a triangle R6's head; a disk on one candidate joins it, on several the pool.
 */
export const classify = (
  input: { subs: readonly Sub[]; polys: readonly Poly[]; disks: readonly Disk[] },
  cands: readonly Candidate[],
  /**
   * Read each piece's place on its pattern, right or wrong (the style rows). Without it the frame reads as R3 + R6 read
   * it (the geometry leg): a path is one whole stroke of its centreline, or — where its direction holds a patterned or a
   * superseded line — the runs, disks and bars such a line paints, each at its place; any other fragment, bar or disk is
   * a stray, and which line of the direction paints which pattern stays Y1's.
   */
  measure = true,
  /** Where the frame's pieces lie: bounds the index. */
  within?: Rect,
): Classified => {
  let index: ((q: Point) => Candidate[]) | undefined;
  const grid = (q: Point) => (index ??= indexOf(cands, within))(q);
  // Whole paths and heads meet R6's points exactly: looked up by their ends rounded to 1e-3, the grid past that.
  const keyOf = (q: Point) => Math.round(q.x * 1000) * 1e8 + Math.round(q.y * 1000);
  const byStart = new Map<number, Candidate[]>();
  const byTip = new Map<number, Candidate[]>();
  for (const c of cands)
    for (const [map, q] of [
      [byStart, c.p.a],
      [byTip, c.p.b],
    ] as const) {
      const list = map.get(keyOf(q));
      if (list) list.push(c);
      else map.set(keyOf(q), [c]);
    }
  const near = grid;
  /** The candidates with an end at q: a point ON_TOL off one may round to the next key. */
  const ending = (map: ReadonlyMap<number, Candidate[]>, q: Point): Candidate[] => {
    const e = 2 * ON_TOL;
    const keys = new Set(
      [q.x - e, q.x + e].flatMap((x) => [q.y - e, q.y + e].map((y) => keyOf({ x, y }))),
    );
    return [...keys].flatMap((k) => map.get(k) ?? []);
  };
  /**
   * Candidates a subpath from u to v can lie on: a whole path's (either way round) by its ends, else, where pieces are
   * measured, the grid's. The geometry reading takes a whole path alone here (`place` reads its pieces).
   */
  const along = (u: Point, v: Point) => {
    const tips = new Set([...ending(byTip, v), ...ending(byTip, u)]);
    const whole =
      tips.size === 0
        ? []
        : [...new Set([...ending(byStart, u), ...ending(byStart, v)])].filter((c) => tips.has(c));
    if (whole.length || !measure) return whole;
    const ends = new Set(grid(v));
    return grid(u).filter((c) => ends.has(c));
  };
  const bundles = new Map<string, Bundle>();
  const bundle = (c: Candidate, order: number) => {
    let b = bundles.get(c.key);
    if (!b) bundles.set(c.key, (b = { cand: c, ink: [], bars: [], heads: [], order }));
    b.order = Math.min(b.order, order);
    return b;
  };
  const stray: Classified['stray'] = [];
  const pool: Shared[] = [];
  /**
   * Whether ink fits a pattern some line on c could paint: an implementation run 10k + [0, 6], a supporting dot at 4k,
   * a solid run over all of P. Collinear lines overlap exactly, so a piece on several centrelines goes to the one whose
   * pattern it fits; one that fits several is shared.
   */
  const fits = (c: Candidate, ink: readonly PathInk[]) =>
    ink.every((i) => {
      const L = c.length;
      if (i.cap === 'disk' || i.s1 <= i.s0) {
        const k = Math.round(i.s0 / 4);
        return Math.abs(i.s0 - 4 * k) <= RUN_TOL || Math.abs(i.s0 - L) <= RUN_TOL;
      }
      const k = Math.round(i.s0 / 10);
      const dash =
        Math.abs(i.s0 - 10 * k) <= RUN_TOL && Math.abs(i.s1 - Math.min(10 * k + 6, L)) <= RUN_TOL;
      return dash || (i.s0 <= RUN_TOL && Math.abs(i.s1 - L) <= RUN_TOL);
    });
  /** Files ink found on several centrelines: on the one it fits, else shared, else the first (its fault shows). */
  const file = (ons: { c: Candidate; ink: PathInk[] }[], order: number) => {
    const fit = ons.filter((o) => fits(o.c, o.ink));
    const one = fit.length === 1 ? fit[0] : fit.length === 0 ? ons[0] : undefined;
    if (one) bundle(one.c, order).ink.push(...one.ink);
    else pool.push({ inks: new Map(fit.map((o) => [o.c.key, o.ink])), cands: fit.map((o) => o.c) });
  };
  let columns: ReadonlyMap<string, readonly Candidate[]> | undefined;
  let last: Candidate | undefined;
  /**
   * The geometry reading of a piece: on the centrelines whose direction paints such a piece there. The last path is
   * tried first, since a renderer paints a path's pieces in a row, but beside every centreline on its own line of the
   * plane, which may hold the same piece.
   */
  const place = (at: Point, on: (c: Candidate) => PathInk | null, order: number): boolean => {
    const inkOn = (cs: readonly Candidate[]) =>
      cs.flatMap((c) => {
        const ink = on(c);
        return ink !== null && fits(c, [ink]) ? [{ c, ink }] : [];
      });
    columns ??= columnsOf(cands);
    let ons = last === undefined ? [] : inkOn([last]);
    if (last !== undefined && ons.length) ons.push(...inkOn(columns.get(last.key) ?? []));
    else ons = inkOn(grid(at));
    const [one] = ons;
    if (!one) return false;
    if (ons.length === 1) {
      last = one.c;
      bundle(one.c, order).ink.push(one.ink);
    } else
      pool.push({ inks: new Map(ons.map((o) => [o.c.key, [o.ink]])), cands: ons.map((o) => o.c) });
    return true;
  };
  const mids = new Map<string, Point>();
  const midOfCached = (c: Candidate) => {
    let m = mids.get(c.key);
    if (!m) mids.set(c.key, (m = midOf(c)));
    return m;
  };
  const golds = new Map<string, ReturnType<typeof goldBars>>();
  const goldOf = (c: Candidate, w: number) => {
    const k = `${c.key}\0${String(w)}`;
    let g = golds.get(k);
    if (!g) golds.set(k, (g = goldBars(c, w)));
    return g;
  };
  /**
   * The path a strike piece belongs to: the one whose Y2 bars it matches exactly (at either width), else the one whose
   * middle lies nearest within STRIKE_NEAR — a fit view's short lines crowd their middles together. The geometry
   * reading takes an exact bar alone.
   */
  const strikeOwner = (
    centre: Point,
    exact: (g: ReturnType<typeof goldBars>[number]) => boolean,
  ) => {
    const near_ = near(centre).filter(
      (c) => (measure || c.pieces.bar) && dist(midOfCached(c), centre) <= STRIKE_NEAR,
    );
    const own = near_.find((c) => [1.5, 2.5].some((w) => goldOf(c, w).some(exact)));
    return measure
      ? (own ??
          near_.sort((u, v) => dist(midOfCached(u), centre) - dist(midOfCached(v), centre))[0])
      : own;
  };
  for (const s of input.subs) {
    const ons = along(s.p.a, s.p.b).flatMap((c) => {
      const on = measure ? subOn(c.p, s.p) : wholeOn(c.p, s.p);
      if (!on) return [];
      if (!measure)
        return [
          {
            c,
            ink: [
              {
                s0: NaN,
                s1: NaN,
                cap: s.state.cap,
                r: s.width / 2,
                colour: s.state.stroke,
                width: s.width,
                order: s.order,
              },
            ],
          },
        ];
      const at = (t: number) => (t === 0 ? 0 : t === 1 ? c.length : arcLength(c.p, t));
      const from = at(Math.min(on.t0, on.t1));
      const to = at(Math.max(on.t0, on.t1));
      const forward = on.t1 >= on.t0;
      const solid = !s.state.dash.some((d) => d > 0);
      const span = Number.isNaN(s.length)
        ? solid
          ? Math.abs(to - from)
          : arcLength(s.p)
        : s.length;
      const painted = dashInk(span, s.state.dash, s.state.offset, s.state.cap);
      const ink = painted.map((i): PathInk => {
        const [u, v] = forward ? [from + i.from, from + i.to] : [to - i.to, to - i.from];
        return {
          s0: Math.max(from, Math.min(u, to)),
          s1: Math.max(from, Math.min(v, to)),
          cap: i.cap,
          r: s.width / 2,
          colour: s.state.stroke,
          width: s.width,
          order: s.order,
        };
      });
      return [{ c, ink }];
    });
    if (ons.length) {
      if (ons.length === 1 || !measure) {
        const [o] = ons;
        if (o) bundle(o.c, s.order).ink.push(...o.ink);
      } else file(ons, s.order);
      continue;
    }
    if (!measure && !s.state.dash.some((d) => d > 0)) {
      const run = (c: Candidate): PathInk | null => {
        const inks = (c.pieces.run ? stretchesOn(c.p, s.p) : []).map((t): PathInk => {
          const [t0, t1] = [Math.min(t.t0, t.t1), Math.max(t.t0, t.t1)];
          return {
            s0: arcLength(c.p, t0),
            s1: t1 === 1 ? c.length : arcLength(c.p, t1),
            cap: s.state.cap,
            r: s.width / 2,
            colour: s.state.stroke,
            width: s.width,
            order: s.order,
          };
        });
        return inks.find((ink) => fits(c, [ink])) ?? null;
      };
      if (place(s.p.a, run, s.order)) continue;
    }
    const straight = s.p.c === null ? dist(s.p.a, s.p.b) : NaN;
    if (straight >= 6 && straight <= 10) {
      const centre = { x: (s.p.a.x + s.p.b.x) / 2, y: (s.p.a.y + s.p.b.y) / 2 };
      const c = strikeOwner(
        centre,
        (g) =>
          (dist(g.a, s.p.a) <= RUN_TOL && dist(g.b, s.p.b) <= RUN_TOL) ||
          (dist(g.a, s.p.b) <= RUN_TOL && dist(g.b, s.p.a) <= RUN_TOL),
      );
      if (c) {
        bundle(c, s.order).bars.push({
          a: s.p.a,
          b: s.p.b,
          ink: dashInk(straight, s.state.dash, s.state.offset, s.state.cap),
          corners: null,
          width: s.width,
          colour: s.state.stroke,
          order: s.order,
        });
        continue;
      }
    }
    stray.push({ what: 'stroked subpath', at: s.p.a, order: s.order, piece: s });
  }
  const later: { poly: Poly; heads: Candidate[] }[] = [];
  for (const poly of input.polys) {
    const tips = (v: Point) =>
      (byTip.get(keyOf(v)) ?? near(v)).filter((c) => dist(c.head[0], v) <= ON_TOL);
    const tip = poly.v.length === 3 ? poly.v.find((v) => tips(v).length > 0) : undefined;
    const heads = tip ? tips(tip).filter((c) => sameSet(c.head, poly.v, ON_TOL)) : [];
    if (heads.length) {
      later.push({ poly, heads });
      continue;
    }
    // A strike bar fills as one quad or as two triangles: a 3- or 4-corner fill near P's middle, graded by Y2.
    if (poly.v.length === 3 || poly.v.length === 4) {
      const centre = {
        x: poly.v.reduce((s, v) => s + v.x, 0) / poly.v.length,
        y: poly.v.reduce((s, v) => s + v.y, 0) / poly.v.length,
      };
      const c = strikeOwner(centre, (g) =>
        poly.v.every((v) => g.corners.some((d: Point) => dist(v, d) <= RUN_TOL)),
      );
      if (c) {
        bundle(c, poly.order).bars.push({
          a: centre,
          b: centre,
          ink: null,
          corners: poly.v,
          width: NaN,
          colour: poly.colour,
          order: poly.order,
        });
        continue;
      }
    }
    if (tip) {
      stray.push({ what: 'arrowhead off R6', at: tip, order: poly.order, piece: poly });
      continue;
    }
    const ring = ringDisk(poly.v);
    if (ring && ring.r < LINE_DISK_MAX) {
      placeDisk({ c: ring.c, r: ring.r, colour: poly.colour, order: poly.order });
      continue;
    }
    stray.push({
      what: 'filled shape',
      at: poly.v[0] ?? { x: NaN, y: NaN },
      order: poly.order,
      piece: poly,
    });
  }
  for (const d of input.disks) placeDisk(d);
  // A head joins every drawn path it fits: a retrace fan's paths share one tip and one last tangent (R6 never asked a
  // head to be a path's alone); it founds a path only where none it fits is drawn.
  for (const { poly, heads } of later) {
    const drawn = heads.filter((c) => bundles.has(c.key));
    for (const c of drawn.length ? drawn : heads.slice(0, 1))
      bundle(c, poly.order).heads.push(poly);
  }
  return { bundles, stray, pool };

  function placeDisk(d: Disk) {
    const disk = (c: Candidate): PathInk | null => {
      const inks = feetOn(c.p, d.c).map((t): PathInk => {
        const s = arcLength(c.p, t);
        return {
          s0: s,
          s1: s,
          cap: 'disk',
          r: d.r,
          colour: d.colour,
          width: 2 * d.r,
          order: d.order,
        };
      });
      return inks.find((ink) => fits(c, [ink])) ?? inks[0] ?? null;
    };
    if (measure) {
      const ons = near(d.c).flatMap((c) => {
        const ink = disk(c);
        return ink === null ? [] : [{ c, ink: [ink] }];
      });
      const [o] = ons;
      if (ons.length === 1 && o) bundle(o.c, d.order).ink.push(...o.ink);
      else if (ons.length > 1) file(ons, d.order);
      else stray.push({ what: 'line disk', at: d.c, order: d.order, piece: d });
    } else if (!place(d.c, (c) => (c.pieces.disk ? disk(c) : null), d.order))
      stray.push({ what: 'line disk', at: d.c, order: d.order, piece: d });
  }
};
