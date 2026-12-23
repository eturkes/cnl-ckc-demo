// g4d K3 C0 fidelity maths (`.agent/contracts/g4d.md` K3, `g4d-appraisal.md` Q2). Pure. The gold is
// the IDEAL primitive's exact coverage (8 × 8 samples per device pixel) from the harness's own
// expectation — never a renderer's pixels; Canvas 2D is the positive control that must pass it.

export const SAMPLES = 8;

/**
 * A synthetic scene the adapter can show (g4d K3's isolated primitives): bare concepts, lines (a recommendation
 * unless a third element names the kind and the strike, k3st), no labels (each reveals past the maximum zoom), the two
 * envelopes in agreement.
 *
 * @param {readonly { id: string, x: number, y: number }[]} nodes
 * @param {readonly (readonly [string, string] | readonly [string, string, { kind: 'recommendation' | 'implementation' | 'supporting', superseded: boolean }])[]} lines
 */
export const syntheticScene = (nodes, lines) => {
  const envelope = { synthetic: 'g4d-k3' };
  return {
    network: {
      schemaVersion: /** @type {const} */ (1),
      envelope,
      classes: [],
      concepts: nodes.map((n) => ({ id: n.id, label: n.id, class: null })),
      lines: lines.map(([source, target, style], k) => ({
        id: `l${String(k)}`,
        source,
        target,
        reading: 'r',
        kind: style?.kind ?? /** @type {const} */ ('recommendation'),
        superseded: style?.superseded ?? false,
        guarded: false,
        occurrences: [],
      })),
      loops: [],
    },
    layout: {
      schemaVersion: /** @type {const} */ (1),
      envelope: { digest: 'synthetic', parts: {}, network: envelope },
      nodes: nodes.map((n) => ({
        id: n.id,
        x: n.x,
        y: n.y,
        label: [],
        W: 0,
        H: 0,
        reveal: 99,
        degree: 1,
        component: 0,
      })),
      blocks: [],
      focus: {},
    },
  };
};
/** Q2 bounds, device px (width, centre, caps) and codes (outside the 1-px boundary band). */
export const BOUNDS = { width: 0.35, centre: 0.45, cap: 0.45, band: 1 };

/** @typedef {{ x: number, y: number }} Point */
/** A butt-capped stroke: centreline from `a` to `b` (device px), half width `h`. */
/** @typedef {{ a: Point, b: Point, h: number }} Stroke */

/** @param {Stroke} s */
const frame = (s) => {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const length = Math.hypot(dx, dy);
  if (!(length > 0)) throw new RangeError('a stroke needs two distinct ends');
  return { ux: dx / length, uy: dy / length, length };
};

/** Tangential + normal coordinates of a device point in the stroke's frame. @param {Stroke} s @param {number} x @param {number} y */
export const along = (s, x, y) => {
  const { ux, uy } = frame(s);
  const X = x - s.a.x;
  const Y = y - s.a.y;
  return { t: X * ux + Y * uy, n: -X * uy + Y * ux };
};

/** Exact coverage of device pixel (px, py) by the stroke, from SAMPLES² sample centres. @param {Stroke} s @param {number} px @param {number} py */
export const coverage = (s, px, py) => {
  const { length } = frame(s);
  let inside = 0;
  for (let i = 0; i < SAMPLES; i++)
    for (let j = 0; j < SAMPLES; j++) {
      const { t, n } = along(s, px + (i + 0.5) / SAMPLES, py + (j + 0.5) / SAMPLES);
      if (t >= 0 && t <= length && Math.abs(n) <= s.h) inside += 1;
    }
  return inside / (SAMPLES * SAMPLES);
};

/** A pixel's colour read as coverage between solid endpoints (sRGB codes). @param {readonly number[]} rgb @param {readonly number[]} fg @param {readonly number[]} bg */
export const alphaOf = (rgb, fg, bg) => {
  let num = 0;
  let den = 0;
  for (let k = 0; k < 3; k++) {
    const d = (fg[k] ?? 0) - (bg[k] ?? 0);
    num += ((rgb[k] ?? 0) - (bg[k] ?? 0)) * d;
    den += d * d;
  }
  if (den === 0) throw new RangeError('foreground and background are the same colour');
  return Math.min(1, Math.max(0, num / den));
};

/**
 * @typedef {{ width: number, height: number, rgba: ArrayLike<number> }} Image
 * @typedef {{ x: number, y: number }} Offset  device px of the image's (0, 0) in the stroke's frame
 */

/**
 * Q2's slab metrics over [t0, t1] of a stroke: per slab of `slab` device px, width = Σa / slab and
 * normal centre = Σ a·n / Σ a, for the capture and for the gold, inside the tube |n| ≤ h + 3.
 *
 * @param {Image} image
 * @param {Offset} offset
 * @param {Stroke} s
 * @param {{ t0: number, t1: number, slab: number, fg: readonly number[], bg: readonly number[] }} at
 */
export const slabs = (image, offset, s, { t0, t1, slab, fg, bg }) => {
  const count = Math.floor((t1 - t0) / slab);
  if (count < 1) throw new RangeError('no whole slab between t0 and t1');
  const sums = Array.from({ length: count }, () => ({ got: 0, gold: 0, gotN: 0, goldN: 0 }));
  for (let py = 0; py < image.height; py++)
    for (let px = 0; px < image.width; px++) {
      const x = px + offset.x;
      const y = py + offset.y;
      const { t, n } = along(s, x + 0.5, y + 0.5);
      if (t < t0 || t >= t0 + count * slab) continue;
      const i = 4 * (py * image.width + px);
      const rgb = [image.rgba[i] ?? 0, image.rgba[i + 1] ?? 0, image.rgba[i + 2] ?? 0];
      if (Math.abs(n) > s.h + 3) continue;
      const cell = /** @type {(typeof sums)[number]} */ (sums[Math.floor((t - t0) / slab)]);
      const got = alphaOf(rgb, fg, bg);
      const gold = coverage(s, x, y);
      cell.got += got;
      cell.gold += gold;
      cell.gotN += got * n;
      cell.goldN += gold * n;
    }
  return {
    slabs: sums.map((c) => ({
      width: Math.abs(c.got - c.gold) / slab,
      centre: c.got > 0 && c.gold > 0 ? Math.abs(c.gotN / c.got - c.goldN / c.gold) : Infinity,
    })),
  };
};

/** Q2's verdict over slab metrics: every slab within width + centre. @param {ReturnType<typeof slabs>} m */
export const strokeFaults = (m) => [
  ...m.slabs.flatMap((s, k) => [
    ...(s.width > BOUNDS.width ? [`slab ${String(k)} width off ${s.width.toFixed(3)} px`] : []),
    ...(s.centre > BOUNDS.centre ? [`slab ${String(k)} centre off ${s.centre.toFixed(3)} px`] : []),
  ]),
];

/** R6's numbers (`.agent/contracts/g4.md` R6), CSS px: the gap past the target's rim, the fan step, the head. */
export const R6 = Object.freeze({ rimGap: 1, step: 10, arrowLength: 7, arrowHalfWidth: 3 });

/**
 * A device-px primitive: a butt-capped straight stroke, a quadratic stroke (held as short butt pieces,
 * each its own centreline chord within 0.01 device px), a polygon, a disk.
 *
 * @typedef {{ kind: 'stroke', a: Point, b: Point, h: number }
 *   | { kind: 'curve', a: Point, c: Point, b: Point, h: number, pieces: Piece[] }
 *   | { kind: 'polygon', p: Point[] }
 *   | { kind: 'disk', c: Point, r: number }} Primitive
 * @typedef {{ x: number, y: number, ux: number, uy: number }} Cut  a curve's butt end: its point and the unit tangent out of the stroke there
 * @typedef {{ a: Point, b: Point, h: number, cuts: Cut[], quad?: Point[] }} Piece  a curve piece under its curve's butt ends;
 *   with `quad`, the region P's normal segments sweep over the piece instead (k3st `runPrimitive`)
 * @typedef {{ colour: readonly number[], prims: Primitive[], name?: string }} Group  one paint colour, union of its primitives; `name` = what a band miss there is filed under (default `group <k>`)
 */

/** @param {Point} a @param {Point} c @param {Point} b @param {number} t */
const bezier = (a, c, b, t) => ({
  x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
});

/** How far a curve piece's chord may stray from the quadratic it stands for, device px (`curve`). */
export const CHORD = 0.01;

/**
 * A quadratic stroke = the union of the normal segments ±h along the curve, butt-capped at its two ends.
 * Held as equal parametric pieces, each chord within ‖a − 2c + b‖ / (4N²) ≤ 0.01 device px of the
 * curve: round at the joints between pieces (a capsule) — so a bend tighter than h leaves no wedge gap
 * on its outer side — and every piece cut by both ends' planes (through the end point, across the true
 * end tangent): a joint's round reaches h, so on pieces shorter than h it would otherwise pass the cap.
 * Limit: ink that crosses an end's plane reads as outside; R6's lines hold none but where the chord is
 * shorter than the line is wide, under the two dots.
 *
 * @param {Point} a @param {Point} c @param {Point} b @param {number} h @returns {Primitive}
 */
export const curve = (a, c, b, h) => {
  const bend = Math.hypot(a.x - 2 * c.x + b.x, a.y - 2 * c.y + b.y);
  const n = Math.max(1, Math.ceil(Math.sqrt(bend / (4 * CHORD))));
  const at = Array.from({ length: n + 1 }, (_, k) => bezier(a, c, b, k / n));
  const cuts = [cutAt(a, c, b), cutAt(b, c, a)].filter((cut) => cut !== null);
  return {
    kind: 'curve',
    a,
    c,
    b,
    h,
    pieces: at.slice(1).map((q, k) => ({ a: /** @type {Point} */ (at[k]), b: q, h, cuts })),
  };
};

/**
 * The butt end at `tip`: the tangent out of the stroke runs from the control point to the tip — from
 * the far end where the control point sits on the tip. Null for a curve of no length.
 *
 * @param {Point} tip @param {Point} control @param {Point} far @returns {Cut | null}
 */
const cutAt = (tip, control, far) => {
  const from = control.x === tip.x && control.y === tip.y ? far : control;
  const length = Math.hypot(tip.x - from.x, tip.y - from.y);
  return length === 0
    ? null
    : { x: tip.x, y: tip.y, ux: (tip.x - from.x) / length, uy: (tip.y - from.y) / length };
};

/**
 * R6's expectation for one line, device px: from the source's point to R_target + 1 from the target's,
 * its midpoint `bend × 10` off the chord (control point twice that), one 7 × 6 head along the last
 * tangent, tip at the end. `side` = ±1, the reflection R6 leaves open.
 *
 * @param {{ a: Point, b: Point, radius: number, bend: number, side?: number, dpr: number, lineWidth: number }} line
 */
export const expectLine = ({ a, b, radius, bend, side = 1, dpr, lineWidth }) => {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (!(length > 0)) throw new RangeError('a line needs two distinct points');
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  const rim = radius + R6.rimGap;
  const e = { x: b.x - ux * rim, y: b.y - uy * rim };
  const offset = 2 * bend * side * R6.step;
  const c = { x: (a.x + e.x) / 2 - uy * offset, y: (a.y + e.y) / 2 + ux * offset };
  const tl = bend === 0 ? 0 : Math.hypot(e.x - c.x, e.y - c.y);
  const tx = tl > 0 ? (e.x - c.x) / tl : ux;
  const ty = tl > 0 ? (e.y - c.y) / tl : uy;
  const { arrowLength: L, arrowHalfWidth: W } = R6;
  /** @param {Point} p */
  const d = (p) => ({ x: p.x * dpr, y: p.y * dpr });
  const h = (lineWidth / 2) * dpr;
  const head = [
    e,
    { x: e.x - tx * L - ty * W, y: e.y - ty * L + tx * W },
    { x: e.x - tx * L + ty * W, y: e.y - ty * L - tx * W },
  ];
  return {
    stroke: /** @type {Primitive} */ (
      bend === 0 ? { kind: 'stroke', a: d(a), b: d(e), h } : curve(d(a), d(c), d(e), h)
    ),
    head: /** @type {Primitive} */ ({ kind: 'polygon', p: head.map(d) }),
    tip: d(e),
    tangent: { x: tx, y: ty },
  };
};

/**
 * R6's legal fans for one unordered pair (`.agent/contracts/g4.md` R6): its n lines draw as n distinct
 * paths whose midpoint offsets form the multiset |k − (n − 1)/2| steps; reflection is free and which
 * line takes which offset is unobserved. A path = its direction + its signed offset in the pair's frame,
 * so two lines of one direction never share a signed offset, while a forward and a reverse line may.
 * Each fan = the signed offsets (steps, pair frame) its forward lines take and those its reverse lines
 * take; a one-way pair has exactly one.
 *
 * @param {number} forward @param {number} reverse
 * @returns {{ forward: number[], reverse: number[] }[]}
 */
export const legalFans = (forward, reverse) => {
  const n = forward + reverse;
  /** Each distinct magnitude with how many lines take it (1 at the middle of an odd fan, else 2). @type {[number, number][]} */
  const magnitudes = [];
  for (let k = 0; k < n; k++) {
    const m = Math.abs(k - (n - 1) / 2);
    const row = magnitudes.find(([v]) => v === m);
    if (row === undefined) magnitudes.push([m, 1]);
    else row[1] += 1;
  }
  /** The signed sets `count` lines of one direction can take at magnitude m. @param {number} m @param {number} count @returns {number[][]} */
  const signed = (m, count) =>
    count === 0 ? [[]] : m === 0 ? [[0]] : count === 1 ? [[m], [-m]] : [[-m, m]];
  /** @param {number} i @param {number[]} f @param {number[]} r @returns {{ forward: number[], reverse: number[] }[]} */
  const walk = (i, f, r) => {
    const row = magnitudes[i];
    if (row === undefined)
      return f.length === forward && r.length === reverse
        ? [{ forward: [...f].sort((a, b) => a - b), reverse: [...r].sort((a, b) => a - b) }]
        : [];
    const [m, count] = row;
    const out = [];
    for (let toForward = 0; toForward <= count; toForward++) {
      const toReverse = count - toForward;
      // The middle offset (0) is one path per direction at most; so is each signed side.
      if (m === 0 && (toForward > 1 || toReverse > 1)) continue;
      if (f.length + toForward > forward || r.length + toReverse > reverse) continue;
      for (const a of signed(m, toForward))
        for (const b of signed(m, toReverse)) out.push(...walk(i + 1, [...f, ...a], [...r, ...b]));
    }
    return out;
  };
  return walk(0, [], []);
};

/** Signed distance to a butt-capped box from a to b, half width h. @param {{ a: Point, b: Point, h: number }} s @param {number} x @param {number} y */
const boxSdf = (s, x, y) => {
  const length = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
  const ux = (s.b.x - s.a.x) / length;
  const uy = (s.b.y - s.a.y) / length;
  const X = x - s.a.x;
  const Y = y - s.a.y;
  const qx = Math.abs(X * ux + Y * uy - length / 2) - length / 2;
  const qy = Math.abs(-X * uy + Y * ux) - s.h;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
};

/**
 * A curve piece: a capsule (round at the joints), intersected with the half-plane behind each of its curve's
 * butt ends. The intersection's max reads at most the true distance outside a corner, so the band only widens.
 * A normal quad (`quad`) reads its own polygon's distance.
 *
 * @param {Piece} s @param {number} x @param {number} y
 */
const pieceSdf = (s, x, y) => {
  if (s.quad !== undefined) return polygonSdf(s.quad, x, y);
  const ex = s.b.x - s.a.x;
  const ey = s.b.y - s.a.y;
  const length = Math.hypot(ex, ey);
  if (length === 0) return Math.hypot(x - s.a.x, y - s.a.y) - s.h;
  const ux = ex / length;
  const uy = ey / length;
  const t = (x - s.a.x) * ux + (y - s.a.y) * uy;
  const clamped = Math.min(length, Math.max(0, t));
  let d = Math.hypot(x - s.a.x - ux * clamped, y - s.a.y - uy * clamped) - s.h;
  for (const cut of s.cuts) d = Math.max(d, (x - cut.x) * cut.ux + (y - cut.y) * cut.uy);
  return d;
};

/** Signed distance to a simple polygon. @param {Point[]} p @param {number} x @param {number} y */
const polygonSdf = (p, x, y) => {
  let d = Infinity;
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = /** @type {Point} */ (p[j]);
    const b = /** @type {Point} */ (p[i]);
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const wx = x - a.x;
    const wy = y - a.y;
    const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside ? -d : d;
};

/**
 * Signed device-px distance from (x, y) to a primitive's contour, negative inside. A curve's pieces join
 * as a union (exact outside; inside it reads at most the true depth, so the band can only widen).
 *
 * @param {Primitive} p @param {number} x @param {number} y
 * @returns {number}
 */
export const sdf = (p, x, y) => {
  switch (p.kind) {
    case 'stroke':
      return boxSdf(p, x, y);
    case 'curve': {
      let d = Infinity;
      for (const piece of p.pieces) d = Math.min(d, pieceSdf(piece, x, y));
      return d;
    }
    case 'polygon':
      return polygonSdf(p.p, x, y);
    case 'disk':
      return Math.hypot(x - p.c.x, y - p.c.y) - p.r;
  }
};

/** Axis-aligned bounds of a primitive, device px. @param {Primitive} p */
export const bounds = (p) => {
  const points =
    p.kind === 'polygon'
      ? p.p
      : p.kind === 'disk'
        ? [
            { x: p.c.x - p.r, y: p.c.y - p.r },
            { x: p.c.x + p.r, y: p.c.y + p.r },
          ]
        : p.kind === 'stroke'
          ? [p.a, p.b]
          : [p.a, p.c, p.b];
  const pad = p.kind === 'stroke' || p.kind === 'curve' ? p.h : 0;
  return {
    left: Math.min(...points.map((q) => q.x)) - pad,
    right: Math.max(...points.map((q) => q.x)) + pad,
    top: Math.min(...points.map((q) => q.y)) - pad,
    bottom: Math.max(...points.map((q) => q.y)) + pad,
  };
};

/** A device-px rectangle: the only part of the plane a grid is asked about. @typedef {{ left: number, top: number, right: number, bottom: number }} Region */

const CELL = 16;
/** The longest stretch of a straight run one grid entry files: a long diagonal's own bounds would file it under every cell of a huge box. */
const CHUNK = 4 * CELL;

/**
 * The bounds (grown by h) of a straight run a → b, cut into stretches no longer than CHUNK and, given a
 * region, to the stretch within `pad` of it (Liang–Barsky): the boxes a long run is filed or scanned by.
 *
 * @param {Point} a @param {Point} b @param {number} h @param {Region | undefined} region @param {number} pad
 * @returns {Region[]}
 */
const runBoxes = (a, b, h, region, pad) => {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  let t0 = 0;
  let t1 = 1;
  if (region !== undefined)
    for (const [p, q] of [
      [-ex, a.x - (region.left - pad)],
      [ex, region.right + pad - a.x],
      [-ey, a.y - (region.top - pad)],
      [ey, region.bottom + pad - a.y],
    ]) {
      if (p === undefined || q === undefined) continue;
      if (p === 0) {
        if (q < 0) return [];
      } else if (p < 0) t0 = Math.max(t0, q / p);
      else t1 = Math.min(t1, q / p);
    }
  if (t0 > t1) return [];
  const n = Math.max(1, Math.ceil(((t1 - t0) * Math.hypot(ex, ey)) / CHUNK));
  /** @type {Region[]} */
  const out = [];
  for (let k = 0; k < n; k++) {
    const u0 = t0 + ((t1 - t0) * k) / n;
    const u1 = t0 + ((t1 - t0) * (k + 1)) / n;
    out.push({
      left: Math.min(a.x + ex * u0, a.x + ex * u1) - h,
      right: Math.max(a.x + ex * u0, a.x + ex * u1) + h,
      top: Math.min(a.y + ey * u0, a.y + ey * u1) - h,
      bottom: Math.max(a.y + ey * u0, a.y + ey * u1) + h,
    });
  }
  return out;
};

/**
 * A primitive's atoms: each straight stroke, curve piece, polygon or disk under the boxes it is filed
 * by — a run's stretches, so a long line costs only the cells it passes; the distance is always the
 * whole primitive's (or piece's), so the cut changes no value.
 *
 * @param {Primitive} p @param {number} reach @param {Region} [region]
 * @returns {{ p: Primitive | { kind: 'piece', s: Piece, of: Primitive }, box: Region }[]}
 */
const atomsOf = (p, reach, region) => {
  if (p.kind === 'stroke')
    return runBoxes(p.a, p.b, p.h, region, p.h + reach).map((box) => ({ p, box }));
  if (p.kind === 'curve')
    return p.pieces.flatMap((s) => {
      const piece = /** @type {const} */ ({ kind: 'piece', s, of: p });
      return runBoxes(s.a, s.b, s.h, region, s.h + reach).map((box) => ({ p: piece, box }));
    });
  const box = bounds(p);
  return region !== undefined &&
    (box.right < region.left - reach ||
      box.left > region.right + reach ||
      box.bottom < region.top - reach ||
      box.top > region.bottom + reach)
    ? []
    : [{ p, box }];
};

/** @param {ReturnType<typeof atomsOf>[number]['p']} a @param {number} x @param {number} y */
const atomSdf = (a, x, y) => (a.kind === 'piece' ? pieceSdf(a.s, x, y) : sdf(a, x, y));

/**
 * A uniform grid over atoms, each filed under every cell its box + `reach` meets: a query returns
 * every atom whose signed distance at a point of that cell can be ≤ reach. With a `region`, only what
 * can reach it is filed, and a query outside it is undefined.
 *
 * @param {readonly Primitive[]} prims @param {number} reach @param {Region} [region]
 */
export const gridOf = (prims, reach, region) => {
  /** @type {Map<number, ReturnType<typeof atomsOf>>} */
  const cells = new Map();
  /** The atom that covered the last covered point, by its cell's list: the next point is mostly inside it too. */
  /** @type {{ list: ReturnType<typeof atomsOf>, at: number } | null} */
  let last = null;
  /** @param {ReturnType<typeof atomsOf>[number]} atom @param {number} x @param {number} y */
  const beyond = ({ box }, x, y) =>
    x < box.left - reach || x > box.right + reach || y < box.top - reach || y > box.bottom + reach;
  for (const p of prims)
    for (const atom of atomsOf(p, reach, region)) {
      const x0 = Math.floor((atom.box.left - reach) / CELL);
      const x1 = Math.floor((atom.box.right + reach) / CELL);
      const y0 = Math.floor((atom.box.top - reach) / CELL);
      const y1 = Math.floor((atom.box.bottom + reach) / CELL);
      for (let cy = y0; cy <= y1; cy++)
        for (let cx = x0; cx <= x1; cx++) {
          const key = cy * 65536 + cx;
          const list = cells.get(key);
          if (list === undefined) cells.set(key, [atom]);
          else list.push(atom);
        }
    }
  return {
    /** The union's signed distance at (x, y), exact up to `reach`; Infinity past it. @param {number} x @param {number} y */
    sdf: (x, y) => {
      const list = cells.get(Math.floor(y / CELL) * 65536 + Math.floor(x / CELL));
      if (list === undefined) return Infinity;
      let d = Infinity;
      /** One primitive's stretches sit together in a cell's list: its distance is read once. @type {unknown} */
      let read = null;
      for (const atom of list) {
        if (atom.p === read || beyond(atom, x, y)) continue;
        read = atom.p;
        d = Math.min(d, atomSdf(atom.p, x, y));
      }
      return d;
    },
    /** `!(sdf(x, y) > 0)`: whether the union covers the point, read off one atom that does. @param {number} x @param {number} y */
    covers: (x, y) => {
      const list = cells.get(Math.floor(y / CELL) * 65536 + Math.floor(x / CELL));
      if (list === undefined) return false;
      const again = last?.list === list ? list[last.at] : undefined;
      if (again !== undefined && !beyond(again, x, y) && !(atomSdf(again.p, x, y) > 0)) return true;
      /** @type {unknown} */
      let read = null;
      for (const [at, atom] of list.entries()) {
        if (atom === again || atom.p === read || beyond(atom, x, y)) continue;
        read = atom.p;
        if (atomSdf(atom.p, x, y) > 0) continue;
        last = { list, at };
        return true;
      }
      return false;
    },
    /** The primitives filed within the grid's reach of (x, y) — a curve for its pieces. @param {number} x @param {number} y @returns {Primitive[]} */
    near: (x, y) => {
      /** @type {Set<Primitive>} */
      const out = new Set();
      for (const atom of cells.get(Math.floor(y / CELL) * 65536 + Math.floor(x / CELL)) ?? [])
        if (!beyond(atom, x, y)) out.add(atom.p.kind === 'piece' ? atom.p.of : atom.p);
      return [...out];
    },
  };
};

/**
 * Box-filter coverage on a 16 × 16 lattice — finer than, and offset from, the grader's (k3st's CPU raster: the tier I
 * manifest, `k3-plants.mjs`, and the state manifest, `k3-scene.mjs`).
 *
 * @param {readonly Primitive[]} prims @param {{ left: number, top: number, right: number, bottom: number }} r
 */
export const latticeCoverage = (prims, r) => {
  const grid = gridOf(prims, 1, r);
  /** @param {number} px @param {number} py */
  return (px, py) => {
    const d = grid.sdf(px + 0.5, py + 0.5);
    if (d > 0.75) return 0;
    if (d < -0.75) return 1;
    let n = 0;
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++)
        if (grid.sdf(px + (i + 0.5) / 16, py + (j + 0.5) / 16) <= 0) n += 1;
    return n / 256;
  };
};

/** Exact coverage of device pixel (px, py) by a grid's union, SAMPLES² sample centres. @param {ReturnType<typeof gridOf>} grid @param {number} px @param {number} py */
export const gridCoverage = (grid, px, py) => {
  let inside = 0;
  for (let i = 0; i < SAMPLES; i++)
    for (let j = 0; j < SAMPLES; j++)
      if (grid.sdf(px + (i + 0.5) / SAMPLES, py + (j + 0.5) / SAMPLES) <= 0) inside += 1;
  return inside / (SAMPLES * SAMPLES);
};

/**
 * How far from a pixel centre the band looks for a sample outside a union: 1 px plus the gold lattice's
 * covering radius, so a straight contour 1 px away in any direction meets a sample (the nearest lies at
 * √290 / 16 = ~1.064 px). The band can only widen, by under 0.09 px.
 */
export const BAND_REACH = BOUNDS.band + Math.SQRT2 / (2 * SAMPLES);

/** Past this distance from a pixel's centre a primitive changes nothing `solidsOf` reads there (`BAND_REACH` and a margin). */
const STILL = 2;

/**
 * Past this distance, device px, a line's primitive changes no verdict on a missed pixel either: a gap or a seam is sought
 * within √2 px of the centre, and a drawn dot of a line (its radius under 5 px) counts by its box, grown 1 px.
 */
const SETTLED = 8;

/**
 * `exempt` with every pixel farther than `SETTLED` from all of `moved` added: what `missSplit` may leave out when it only
 * ranks scenes that differ in `moved`, since each such pixel counts alike in all of them.
 *
 * @param {number} width @param {number} height @param {Offset} offset @param {readonly Primitive[]} moved @param {Uint8Array} exempt
 */
export const beyondMoved = (width, height, offset, moved, exempt) => {
  const grid = gridOf(moved, SETTLED, {
    left: offset.x,
    top: offset.y,
    right: offset.x + width,
    bottom: offset.y + height,
  });
  return exempt.map((v, p) =>
    v === 1 ||
    grid.sdf((p % width) + offset.x + 0.5, Math.floor(p / width) + offset.y + 0.5) > SETTLED
      ? 1
      : 0,
  );
};

/** The gold samples (`gridCoverage`'s lattice) within `BAND_REACH` of a pixel centre, farthest first. */
const RIM = (() => {
  /** @type {{ x: number, y: number, r: number }[]} */
  const out = [];
  for (let i = -2 * SAMPLES; i < 3 * SAMPLES; i++)
    for (let j = -2 * SAMPLES; j < 3 * SAMPLES; j++) {
      const x = (i + 0.5) / SAMPLES - 0.5;
      const y = (j + 0.5) / SAMPLES - 0.5;
      const r = Math.hypot(x, y);
      if (r <= BAND_REACH) out.push({ x, y, r });
    }
  // Farthest first; within one radius, directions spread by bit-reversed angle, so an outside sample
  // (one side of the centre) turns up within a few reads.
  /** @param {{ x: number, y: number }} o */
  const spread = (o) => {
    const k = Math.floor(((Math.atan2(o.y, o.x) + Math.PI) / (2 * Math.PI)) * 256) & 255;
    let r = 0;
    for (let b = 0; b < 8; b++) r |= ((k >> b) & 1) << (7 - b);
    return r;
  };
  return out.sort((a, b) => b.r - a.r || spread(a) - spread(b));
})();

/**
 * Every gold sample within `BAND_REACH` of (x, y) lies inside the grid's union. `depth` = a lower bound
 * on the union's depth at (x, y): a sample nearer than it is inside, since a distance moves 1 px a px.
 *
 * @param {ReturnType<typeof gridOf>} grid @param {number} x @param {number} y @param {number} depth
 */
const coversRim = (grid, x, y, depth) => {
  for (const o of RIM) {
    if (o.r < depth) return true;
    if (!grid.covers(x + o.x, y + o.y)) return false;
  }
  return true;
};

/**
 * The solid expectation of every pixel of a width × height image at `offset`: −1 where the centre lies
 * within 1 device px of a VISIBLE contour (the band, ungraded), 0 = background, k + 1 = `groups[k]`
 * (paint order, bottom first; a group covering the centre by more than 1 px hides those beneath).
 * A group's contour is its union's: a seam where two of its primitives touch or cross is no contour.
 * Outside a union its distance is exact (at a curve's cut corners up to 0.22 px short); inside, the
 * primitives' own distances read a lower bound on its depth, so a centre within 1 px of one inside is solid
 * exactly when every gold sample within `BAND_REACH` of it lies inside the union.
 *
 * `known` = the map of the same pixels for the same groups but the primitives `moved`, which holds both the ones only
 * that scene draws and the ones only this one does. A pixel reads primitives within `BAND_REACH` of its centre alone, so
 * one farther than `STILL` from all of `moved` keeps its value unread.
 *
 * @param {number} width @param {number} height @param {Offset} offset @param {readonly Group[]} groups
 * @param {{ map: Int16Array, moved: readonly Primitive[] }} [known]
 * @returns {Int16Array}
 */
export const solidsOf = (width, height, offset, groups, known) => {
  const region = {
    left: offset.x,
    top: offset.y,
    right: offset.x + width,
    bottom: offset.y + height,
  };
  const layers = groups
    .map((g, k) => ({ grid: gridOf(g.prims, 1, region), index: k + 1 }))
    .reverse();
  const out = known === undefined ? new Int16Array(width * height) : Int16Array.from(known.map);
  const moved = known === undefined ? null : gridOf(known.moved, STILL, region);
  for (let py = 0; py < height; py++)
    for (let px = 0; px < width; px++) {
      const x = px + offset.x + 0.5;
      const y = py + offset.y + 0.5;
      if (moved !== null && moved.sdf(x, y) > STILL) continue;
      let want = 0;
      for (const layer of layers) {
        const d = layer.grid.sdf(x, y);
        if (d > 1) continue;
        want = d < -1 || (d <= 0 && coversRim(layer.grid, x, y, -d)) ? layer.index : -1;
        break;
      }
      out[py * width + px] = want;
    }
  return out;
};

/** The net solid pixels by which a capture must favour one expectation before it refutes another (`standing`). */
export const FAN_EVIDENCE = 4;

/**
 * Whether pixel p reads its expected solid colour within `BOUNDS.band` codes. A solid whose index the
 * colour table lacks never matches (`!(NaN <= band)`): an expectation nothing can confirm is a miss.
 *
 * @param {Image} image @param {readonly (readonly number[])[]} colours @param {number} p @param {number} want
 */
const solidMatch = (image, colours, p, want) => {
  const colour = colours[want] ?? [];
  for (let c = 0; c < 3; c++)
    if (!(Math.abs((image.rgba[4 * p + c] ?? 0) - (colour[c] ?? NaN)) <= BOUNDS.band)) return false;
  return true;
};

/** Pixel p's RGB. @param {Image} image @param {number} p */
const rgbAt = (image, p) => [0, 1, 2].map((c) => image.rgba[4 * p + c] ?? NaN);

/**
 * The solid pixels of one expectation the capture misses (the band check's count, on a `solidsOf` map
 * already made), split as `bandCheck` files them: what ranks the expectations left `standing`, where none
 * refutes another. With `rescue`, a missed group solid on a gap of R6 within 1 px (k3u GI-10: else a fan whose
 * one-sample slit the lattice reads solid ties with the one the capture shows) or on a seam (k3e S2–S4) is waived,
 * as `bandCheck` reads it, and one no decision settles is `unresolved`; every other miss is `kept`.
 *
 * @param {Image} image
 * @param {readonly (readonly number[])[]} colours  by solid index: background, then each group
 * @param {Int16Array} solid
 * @param {Uint8Array} [exempt]
 * @param {{ offset: Offset, groups: readonly Group[] }} [rescue]  the expectation `solid` was made from
 * @returns {{ kept: number, unresolved: number }}
 */
export const missSplit = (image, colours, solid, exempt, rescue) => {
  const at = rescue?.offset ?? { x: 0, y: 0 };
  const missAt =
    rescue === undefined
      ? null
      : missReader(
          rescue.groups,
          { left: at.x, top: at.y, right: at.x + image.width, bottom: at.y + image.height },
          colours[0] ?? [],
        );
  let kept = 0;
  let unresolved = 0;
  for (let p = 0; p < solid.length; p++) {
    const want = solid[p] ?? -1;
    if (want < 0 || exempt?.[p] === 1 || solidMatch(image, colours, p, want)) continue;
    const x = (p % image.width) + at.x + 0.5;
    const y = Math.floor(p / image.width) + at.y + 0.5;
    const read = missAt !== null && want > 0 ? missAt(want - 1, x, y, rgbAt(image, p)) : 'none';
    if (read === 'gap' || read === 'seam') continue;
    if (read === 'floor') unresolved += 1;
    else kept += 1;
  }
  return { kept, unresolved };
};

/**
 * Every miss `missSplit` does not waive, kept or unresolved.
 *
 * @param {Image} image @param {readonly (readonly number[])[]} colours @param {Int16Array} solid
 * @param {Uint8Array} [exempt] @param {{ offset: Offset, groups: readonly Group[] }} [rescue]
 */
export const solidMisses = (image, colours, solid, exempt, rescue) => {
  const { kept, unresolved } = missSplit(image, colours, solid, exempt, rescue);
  return kept + unresolved;
};

/**
 * Which of several expectations of one capture stand (R6 leaves a mixed pair's slots open, so the grader
 * infers them). Two expectations are compared only on the pixels where both are solid and differ: one
 * falls when the capture matches the other on FAN_EVIDENCE more of those pixels than it matches it. A
 * pixel solid in one and in the other's band decides nothing — two fans whose golds lie within the band
 * of each other at this camera both stand. None standing (a cycle) = all stand.
 *
 * @param {Image} image
 * @param {readonly (readonly number[])[]} colours  by solid index: background, then each group
 * @param {readonly Int16Array[]} solids  one `solidsOf` map per expectation, the image's size
 * @param {Uint8Array} [exempt]
 * @returns {number[]} the indices standing, ascending
 */
export const standing = (image, colours, solids, exempt) => {
  /** @param {number} p @param {number} want */
  const matches = (p, want) => solidMatch(image, colours, p, want);
  /** @type {Set<number>} */
  const fallen = new Set();
  for (let i = 0; i < solids.length; i++)
    for (let j = i + 1; j < solids.length; j++) {
      const a = /** @type {Int16Array} */ (solids[i]);
      const b = /** @type {Int16Array} */ (solids[j]);
      let net = 0;
      for (let p = 0; p < a.length; p++) {
        const wa = a[p] ?? -1;
        const wb = b[p] ?? -1;
        if (wa < 0 || wb < 0 || wa === wb || exempt?.[p] === 1) continue;
        net += (matches(p, wa) ? 1 : 0) - (matches(p, wb) ? 1 : 0);
      }
      if (net >= FAN_EVIDENCE) fallen.add(j);
      else if (net <= -FAN_EVIDENCE) fallen.add(i);
    }
  const all = solids.map((_, k) => k);
  const left = all.filter((k) => !fallen.has(k));
  return left.length > 0 ? left : all;
};

/** Within this many device px of deciding, a point reads neither inside nor outside a shape. */
const EDGE = 1e-9;

/**
 * A quadratic stroke's stationary points for (x, y): the roots t ∈ [0, 1] of g(t) = (p − B(t))·B′(t) / 2,
 * where |p − B(t)| is extreme. R6's curves are regular — a bent line's control point sits off its chord —
 * so B′ never vanishes and each root is a normal through p. g is a cubic, so each root sits in one interval between the roots of g′
 * (a sign change, bisected) or touches zero at one of them (`touch`: within `EDGE` of the tangent there).
 *
 * @param {{ a: Point, c: Point, b: Point }} q @param {number} x @param {number} y
 * @returns {{ roots: number[], touch: number[], off: (t: number) => number }}
 */
const stationary = (q, x, y) => {
  const ax = q.c.x - q.a.x;
  const ay = q.c.y - q.a.y;
  const bx = q.a.x - 2 * q.c.x + q.b.x;
  const by = q.a.y - 2 * q.c.y + q.b.y;
  const mx = x - q.a.x;
  const my = y - q.a.y;
  const k0 = mx * ax + my * ay;
  const k1 = mx * bx + my * by - 2 * (ax * ax + ay * ay);
  const k2 = -3 * (ax * bx + ay * by);
  const k3 = -(bx * bx + by * by);
  /** @param {number} t */
  const g = (t) => k0 + t * (k1 + t * (k2 + t * k3));
  /** @param {number} t */
  const off = (t) => Math.hypot(mx - 2 * t * ax - t * t * bx, my - 2 * t * ay - t * t * by);
  const cuts = [0, 1];
  // k3 = −|B″/2|² vanishes only with B″, and k2 with it: a straight curve's g is linear.
  if (k3 !== 0) {
    const disc = k2 * k2 - 3 * k1 * k3;
    if (disc >= 0)
      for (const t of [(-k2 - Math.sqrt(disc)) / (3 * k3), (-k2 + Math.sqrt(disc)) / (3 * k3)])
        if (t > 0 && t < 1) cuts.push(t);
  }
  cuts.sort((u, v) => u - v);
  /** @type {number[]} */
  const roots = [];
  /** @type {number[]} */
  const touch = [];
  for (const t of cuts) {
    if (g(t) === 0) roots.push(t);
    else {
      // g / |B′/2| is p's offset along the tangent at t.
      const speed = Math.hypot(ax + t * bx, ay + t * by);
      if ((speed === 0 ? off(t) : Math.abs(g(t)) / speed) <= EDGE) touch.push(t);
    }
  }
  for (let i = 0; i + 1 < cuts.length; i++) {
    let lo = /** @type {number} */ (cuts[i]);
    let hi = /** @type {number} */ (cuts[i + 1]);
    const below = g(lo) < 0;
    if (below === g(hi) < 0 || g(lo) === 0 || g(hi) === 0) continue;
    for (let k = 0; k < 100; k++) {
      const mid = (lo + hi) / 2;
      if (g(mid) < 0 === below) lo = mid;
      else hi = mid;
    }
    roots.push((lo + hi) / 2);
  }
  return { roots, touch, off };
};

/**
 * Whether (x, y) lies in a quadratic stroke as R6 defines it — the union of the normal segments ±h along
 * B(t), t ∈ [0, 1], butt at both ends — read from the quadratic itself, never its chords: inside exactly
 * when a stationary point has |p − B(t)| ≤ h. `edge` = within `EDGE` of deciding.
 *
 * @param {{ a: Point, c: Point, b: Point, h: number }} q @param {number} x @param {number} y
 * @returns {'in' | 'out' | 'edge'}
 */
export const quadraticHolds = (q, x, y) => {
  const { roots, touch, off } = stationary(q, x, y);
  let edge = touch.some((t) => off(t) <= q.h + EDGE);
  for (const t of roots) {
    const d = off(t) - q.h;
    if (d < -EDGE) return 'in';
    if (d <= EDGE) edge = true;
  }
  return edge ? 'edge' : 'out';
};

/**
 * A lower bound on (x, y)'s depth in a quadratic stroke as R6 defines it: within min(h − its distance to
 * B, its depth inside both ends' planes) every point keeps an interior nearest point within h, so lies
 * inside. ≤ 0 = no depth shown.
 *
 * @param {{ a: Point, c: Point, b: Point, h: number }} q @param {number} x @param {number} y
 */
export const quadraticDepth = (q, x, y) => {
  const { roots, touch, off } = stationary(q, x, y);
  const near = Math.min(off(0), off(1), ...roots.map(off), ...touch.map(off));
  let depth = q.h - near;
  for (const [tip, control, far] of /** @type {const} */ ([
    [q.a, q.c, q.b],
    [q.b, q.c, q.a],
  ])) {
    const cut = cutAt(tip, control, far);
    if (cut !== null) depth = Math.min(depth, -((x - cut.x) * cut.ux + (y - cut.y) * cut.uy));
  }
  return depth;
};

/**
 * (x, y) lies outside every primitive the grid files near it, each read as R6 defines it: a curve by
 * `quadraticHolds`, the rest by their exact distance; a point within `EDGE` of any of them is no witness.
 *
 * @param {ReturnType<typeof gridOf>} grid @param {number} x @param {number} y
 */
const exactOutside = (grid, x, y) =>
  grid
    .near(x, y)
    .every((p) => (p.kind === 'curve' ? quadraticHolds(p, x, y) === 'out' : sdf(p, x, y) > EDGE));

/**
 * A lower bound on (x, y)'s depth in the union of R6's own shapes near it: a curve by `quadraticDepth`,
 * the rest by their exact distance.
 *
 * @param {ReturnType<typeof gridOf>} grid @param {number} x @param {number} y
 */
const exactDepth = (grid, x, y) =>
  Math.max(
    -Infinity,
    ...grid.near(x, y).map((p) => (p.kind === 'curve' ? quadraticDepth(p, x, y) : -sdf(p, x, y))),
  );

/**
 * The gap search's smallest cell, half-size in device px: below it a cell is left undecided.
 */
export const GAP_FLOOR = 2 ** -20;

/**
 * The cells one miss's gap search may examine. Primitives that only touch leave a seam no depth bound
 * certifies, about 2 cells a px of seam per level: past the budget the rest is undecided.
 */
export const GAP_BUDGET = 2 ** 16;

/**
 * Whether a point outside the union of R6's own shapes lies within `BOUNDS.band` of (x, y) — the band's
 * rule, which the gold lattice reads only to its 1 / SAMPLES spacing and through the curves' chords (k3u
 * GI-10). Asked of a solid centre the capture misses alone: a miss there is a fault exactly when no such
 * point exists — in the closed disc, so a contour exactly 1 px off, whose outside opens beyond it, leaves
 * the miss standing. A quadtree over the disc's square, breadth first, so a budget cut leaves every coarser
 * cell examined: a cell centre within the disc whose chordal distance reads within `CHORD` of outside is
 * tried against the exact shapes (`exactOutside`: `gap` on success); a cell whose centre's depth — the
 * chordal one less `CHORD`, else `exactDepth` — covers its half-diagonal, or that lies within the
 * centre's own depth, is inside; `GAP_FLOOR` or `GAP_BUDGET` leaves the rest `floor` (undecided),
 * `none` = every cell decided inside.
 *
 * @param {ReturnType<typeof gridOf>} grid @param {number} x @param {number} y
 * @returns {'gap' | 'none' | 'floor'}
 */
export const gapWithin = (grid, x, y) => {
  const R = BOUNDS.band;
  const depth = Math.max(-grid.sdf(x, y) - CHORD, exactDepth(grid, x, y));
  if (depth >= R) return 'none';
  let floor = false;
  const queue = [x, y, R];
  for (let i = 0; i < queue.length; i += 3) {
    if (i >= 3 * GAP_BUDGET) return 'floor';
    const cx = /** @type {number} */ (queue[i]);
    const cy = /** @type {number} */ (queue[i + 1]);
    const s = /** @type {number} */ (queue[i + 2]);
    const ax = Math.abs(cx - x);
    const ay = Math.abs(cy - y);
    if (Math.hypot(Math.max(ax - s, 0), Math.max(ay - s, 0)) > R) continue;
    if (Math.hypot(ax + s, ay + s) < depth) continue;
    const d = grid.sdf(cx, cy);
    if (d > -CHORD && Math.hypot(ax, ay) <= R && exactOutside(grid, cx, cy)) return 'gap';
    const reach = s * Math.SQRT2;
    if (-d - CHORD >= reach || exactDepth(grid, cx, cy) >= reach) continue;
    if (s <= GAP_FLOOR) {
      floor = true;
      continue;
    }
    const h = s / 2;
    queue.push(cx - h, cy - h, h, cx + h, cy - h, h, cx - h, cy + h, h, cx + h, cy + h, h);
  }
  return floor ? 'floor' : 'none';
};

/**
 * U2's admitted contour bound, device px (`.agent/contracts/g4d.md` U2): a shaft drawn within it covers its ideal
 * eroded by `CORE` — its guaranteed core (k3e S1). A head's and a dot's core = the exact shape.
 */
export const CORE = 0.25;

/**
 * k3e: a certified lower bound on (x, y)'s depth inside p's guaranteed core (S1). ≤ 0 = no depth shown.
 *
 * @param {Primitive} p @param {number} x @param {number} y
 */
const coreDepth = (p, x, y) =>
  p.kind === 'stroke'
    ? -boxSdf(p, x, y) - CORE
    : p.kind === 'curve'
      ? quadraticDepth(p, x, y) - CORE
      : -sdf(p, x, y);

/**
 * k3e: p's core is convex (a straight shaft's, a head's, a dot's) and holds the four corners of the cell of
 * half-size s about (x, y), so the whole cell.
 *
 * @param {Primitive} p @param {number} x @param {number} y @param {number} s
 */
const cornersInCore = (p, x, y, s) =>
  p.kind !== 'curve' &&
  [-s, s].every((dx) =>
    [-s, s].every((dy) =>
      p.kind === 'stroke' ? -boxSdf(p, x + dx, y + dy) >= CORE : sdf(p, x + dx, y + dy) <= 0,
    ),
  );

/**
 * k3e: (x, y) lies strictly outside p's guaranteed core, certified — a straight shaft by its exact depth, a head or a
 * dot by its exact shape, a curve by `quadraticHolds` `out` at (x, y) or at a point outside its ideal closer than
 * `CORE`: along the normal through a nearest centreline point, or across a butt end. `false` = inside or undecided.
 *
 * @param {Primitive} p @param {number} x @param {number} y
 */
const outsideCore = (p, x, y) => {
  if (p.kind === 'stroke') return -boxSdf(p, x, y) < CORE - EDGE;
  if (p.kind !== 'curve') return sdf(p, x, y) > EDGE;
  if (quadraticHolds(p, x, y) === 'out') return true;
  const STEP = 1e-6;
  /** @param {number} wx @param {number} wy */
  const witness = (wx, wy) =>
    Math.hypot(wx - x, wy - y) < CORE - EDGE && quadraticHolds(p, wx, wy) === 'out';
  const { roots, touch, off } = stationary(p, x, y);
  const ts = [0, 1, ...roots, ...touch];
  const nearest = Math.min(...ts.map(off));
  for (const t of ts) {
    const d = off(t);
    if (d > nearest + EDGE || !(d > 0)) continue;
    const o = bezier(p.a, p.c, p.b, t);
    const k = (p.h + STEP) / d;
    if (witness(o.x + (x - o.x) * k, o.y + (y - o.y) * k)) return true;
  }
  for (const cut of [cutAt(p.a, p.c, p.b), cutAt(p.b, p.c, p.a)]) {
    if (cut === null) continue;
    const depth = -((x - cut.x) * cut.ux + (y - cut.y) * cut.uy);
    if (witness(x + cut.ux * (depth + STEP), y + cut.uy * (depth + STEP))) return true;
  }
  return false;
};

/**
 * k3e S2 (scientist-21 E1, E5): whether the pixel square centred on (x, y) holds a point strictly outside every
 * guaranteed core of `prims` — a point U2-admitted geometry may leave bare. A quadtree over the square, breadth
 * first: a cell one core holds (a certified depth of `CORE` + its half-diagonal, or a convex core holding its four
 * corners) is safe; a cell centre outside every core is the witness (`seam`); `GAP_FLOOR` or `GAP_BUDGET` leaves the
 * rest `floor` (undecided); `none` = every cell safe. A solid centre of one lone shaft lies >= 1 px deep, so its whole
 * square >= 1 − √0.5 > `CORE`: never a seam.
 *
 * @param {readonly Primitive[]} prims @param {number} x @param {number} y
 * @returns {'seam' | 'none' | 'floor'}
 */
export const seamWithin = (prims, x, y) => {
  let floor = false;
  const queue = [x, y, 0.5];
  for (let i = 0; i < queue.length; i += 3) {
    if (i >= 3 * GAP_BUDGET) return 'floor';
    const cx = /** @type {number} */ (queue[i]);
    const cy = /** @type {number} */ (queue[i + 1]);
    const s = /** @type {number} */ (queue[i + 2]);
    const reach = s * Math.SQRT2;
    if (prims.some((p) => coreDepth(p, cx, cy) >= reach || cornersInCore(p, cx, cy, s))) continue;
    if (prims.every((p) => outsideCore(p, cx, cy))) return 'seam';
    if (s <= GAP_FLOOR) {
      floor = true;
      continue;
    }
    const h = s / 2;
    queue.push(cx - h, cy - h, h, cx + h, cy - h, h, cx - h, cy + h, h, cx + h, cy + h, h);
  }
  return floor ? 'floor' : 'none';
};

/**
 * k3e S4: `rgb` reads `fg` over `under` one 4× sample short — each channel within 1 code of (3·fg + under) / 4.
 *
 * @param {ArrayLike<number>} rgb @param {readonly number[]} fg @param {readonly number[]} under
 */
export const oneSampleShort = (rgb, fg, under) =>
  [0, 1, 2].every(
    (c) => Math.abs((rgb[c] ?? NaN) - (3 * (fg[c] ?? NaN) + (under[c] ?? NaN)) / 4) <= 1,
  );

/**
 * Why a missed solid of group k at pixel centre (x, y) reading `rgb` is waived or stands — one verdict for
 * `bandCheck` and `missSplit` alike (k3e S5): `gap` (k3u GI-10: a gap of R6's own shapes within 1 px), `seam` (k3e
 * S2–S4: a point of its pixel square outside every guaranteed core of a group of shafts and heads with no lower paint
 * within 1 px, read one 4× sample short), `floor` (undecided: unresolved), `none` (kept). Each group's grid is built
 * at its first question.
 *
 * @param {readonly Group[]} groups @param {Region} region @param {readonly number[]} bg
 */
const missReader = (groups, region, bg) => {
  /** @type {Map<number, ReturnType<typeof gridOf>>} */
  const grids = new Map();
  /** @param {number} k */
  const gridAt = (k) => {
    let grid = grids.get(k);
    if (grid === undefined) {
      grid = gridOf(groups[k]?.prims ?? [], 1, region);
      grids.set(k, grid);
    }
    return grid;
  };
  /** @param {number} k @param {number} x @param {number} y @param {ArrayLike<number>} rgb @returns {'gap' | 'seam' | 'floor' | 'none'} */
  return (k, x, y, rgb) => {
    const grid = gridAt(k);
    const gap = gapWithin(grid, x, y);
    if (gap !== 'none') return gap;
    const prims = grid.near(x, y);
    if (prims.some((p) => p.kind === 'disk')) return 'none';
    for (let j = 0; j < k; j++) if (gridAt(j).sdf(x, y) <= BOUNDS.band) return 'none';
    if (!oneSampleShort(rgb, groups[k]?.colour ?? bg, bg)) return 'none';
    return seamWithin(prims, x, y);
  };
};

/**
 * Q2's solid check over a whole capture: every pixel whose centre lies farther than 1 device px from
 * each VISIBLE contour (groups in paint order, bottom first; a group covering the centre by more than
 * 1 px hides those beneath) must equal its expected solid colour within `BOUNDS.band` codes.
 *
 * @param {Image} image
 * @param {Offset} offset
 * @param {readonly Group[]} groups  paint order, bottom first
 * @param {readonly number[]} bg
 * @param {Uint8Array} [exempt]  1 per image pixel graded elsewhere (label ink, unordered dot overlaps)
 */
export const bandCheck = (image, offset, groups, bg, exempt) => {
  const solids = solidsOf(image.width, image.height, offset, groups);
  const names = groups.map((g, k) => g.name ?? `group ${String(k)}`);
  const region = {
    left: offset.x,
    top: offset.y,
    right: offset.x + image.width,
    bottom: offset.y + image.height,
  };
  const missAt = missReader(groups, region, bg);
  let gaps = 0;
  let seams = 0;
  /** k3e S5: each seam waiver's pixel centre and RGB, device px (the first 4096), for the record. @type {{ x: number, y: number, rgb: number[] }[]} */
  const seamAt = [];
  let worst = 0;
  /** @type {{ x: number, y: number, want: string } | null} */
  let worstAt = null;
  let over = 0;
  let solid = 0;
  /** @type {{ x: number, y: number, want: string } | null} */
  let first = null;
  /** Pixel centres off their solid colour, device px (the first 4096), so a caller can localize them. @type {{ x: number, y: number }[]} */
  const off = [];
  /** Every off pixel's image index (py × width + px) with what it should have shown: a control's misses compare with its clean case's pixel by pixel. @type {Map<number, string>} */
  const keys = new Map();
  /** Per expected solid (`background` or a group's name): its off pixels, their worst error, the first. @type {Record<string, { n: number, worst: number, first: { x: number, y: number } }>} */
  const by = {};
  for (let py = 0; py < image.height; py++)
    for (let px = 0; px < image.width; px++) {
      if (exempt?.[py * image.width + px] === 1) continue;
      const x = px + offset.x + 0.5;
      const y = py + offset.y + 0.5;
      const index = solids[py * image.width + px] ?? -1;
      if (index < 0) continue;
      const want = index === 0 ? bg : (groups[index - 1]?.colour ?? bg);
      const i = 4 * (py * image.width + px);
      let error = 0;
      for (let c = 0; c < 3; c++)
        error = Math.max(error, Math.abs((image.rgba[i + c] ?? 0) - (want[c] ?? 0)));
      // k3u GI-10 + k3e S5: a group's missed solid stands only where no gap of R6's own shapes opens within 1 px
      // and no seam thinner than U2 admits shows (`missReader`); one it cannot decide is filed `unresolved`.
      const read =
        error > BOUNDS.band && index > 0
          ? missAt(index - 1, x, y, rgbAt(image, py * image.width + px))
          : 'none';
      if (read === 'gap') {
        gaps += 1;
        continue;
      }
      if (read === 'seam') {
        seams += 1;
        if (seamAt.length < 4096) seamAt.push({ x, y, rgb: rgbAt(image, py * image.width + px) });
        continue;
      }
      const label = read === 'floor' ? 'unresolved' : (names[index - 1] ?? 'background');
      solid += 1;
      if (error > worst) {
        worst = error;
        worstAt = { x: px + offset.x, y: py + offset.y, want: label };
      }
      if (error > BOUNDS.band) {
        over += 1;
        first ??= { x: px + offset.x, y: py + offset.y, want: label };
        if (off.length < 4096) off.push({ x, y });
        keys.set(py * image.width + px, label);
        const row = (by[label] ??= {
          n: 0,
          worst: 0,
          first: { x: px + offset.x, y: py + offset.y },
        });
        row.n += 1;
        row.worst = Math.max(row.worst, error);
      }
    }
  return {
    worst,
    worstAt,
    over,
    solid,
    gaps,
    seams,
    seamAt,
    unresolved: by.unresolved?.n ?? 0,
    first,
    off,
    keys,
    by,
  };
};

/**
 * A band read's off pixels without those filed `unresolved`: the misses a tip's reach may claim.
 *
 * @param {ReturnType<typeof bandCheck>} band
 */
export const resolvedKeys = (band) =>
  [...band.keys].filter(([, want]) => want !== 'unresolved').map(([key]) => key);

/**
 * k3u P12 (scientist-8 D9b): an unordered overlap of differently filled dots admits any of its dots'
 * fills, since the renderer may draw them in either order, but never a third colour or the background. A
 * pixel of `pixels` (the overlaps the band leaves open) is graded only where its centre lies deeper than
 * `BAND_REACH` inside every dot reaching it, where no draw order leaves a contour; it must then read one of
 * those dots' colours within `BOUNDS.band` codes.
 *
 * @param {Image} image
 * @param {Iterable<number>} pixels  image indices (py × width + px)
 * @param {readonly { c: { x: number, y: number }, r: number, colour: readonly number[] }[]} dots  device px
 * @returns {{ graded: number, keys: number[], worst: number, first: { x: number, y: number } | null }}
 */
export const overlapCheck = (image, pixels, dots) => {
  /** Dots by 32-px cells, each in every cell its reach touches. @type {Map<string, typeof dots[number][]>} */
  const cells = new Map();
  for (const d of dots) {
    const reach = d.r + BAND_REACH;
    for (let cy = Math.floor((d.c.y - reach) / 32); cy <= Math.floor((d.c.y + reach) / 32); cy++)
      for (
        let cx = Math.floor((d.c.x - reach) / 32);
        cx <= Math.floor((d.c.x + reach) / 32);
        cx++
      ) {
        const key = `${String(cx)},${String(cy)}`;
        cells.set(key, [...(cells.get(key) ?? []), d]);
      }
  }
  let graded = 0;
  let worst = 0;
  /** @type {{ x: number, y: number } | null} */
  let first = null;
  /** @type {number[]} */
  const keys = [];
  for (const key of pixels) {
    const px = key % image.width;
    const py = Math.floor(key / image.width);
    const x = px + 0.5;
    const y = py + 0.5;
    const here = (
      cells.get(`${String(Math.floor(x / 32))},${String(Math.floor(y / 32))}`) ?? []
    ).filter((d) => Math.hypot(x - d.c.x, y - d.c.y) <= d.r + BAND_REACH);
    if (here.length === 0 || here.some((d) => Math.hypot(x - d.c.x, y - d.c.y) >= d.r - BAND_REACH))
      continue;
    graded += 1;
    const error = Math.min(
      ...here.map((d) => {
        let e = 0;
        for (let c = 0; c < 3; c++)
          e = Math.max(e, Math.abs((image.rgba[4 * key + c] ?? 0) - (d.colour[c] ?? 0)));
        return e;
      }),
    );
    if (error > BOUNDS.band) {
      keys.push(key);
      worst = Math.max(worst, error);
      first ??= { x: px, y: py };
    }
  }
  return { graded, keys, worst, first };
};

/**
 * A band reading's faults, one per expected solid — `band edge: …`, `band background: …` — each with
 * the image indices of its off pixels (`marks`), so a control's misses compare with its clean case's
 * pixel by pixel and a planted colour is refused where it was planted.
 *
 * @param {ReturnType<typeof bandCheck>} band
 */
export const bandFaults = (band) => {
  /** @type {Map<string, number[]>} */
  const marks = new Map();
  for (const [label, row] of Object.entries(band.by))
    marks.set(
      `band ${label}: ${String(row.n)} solid pixels off by up to ${String(row.worst)} codes, first at ${JSON.stringify(row.first)}`,
      [...band.keys].filter(([, want]) => want === label).map(([key]) => key),
    );
  return marks;
};

/**
 * A fault's predicate and place without its measured value — `curve 0 slab 11 width`, `head: mass`,
 * `band edge: solid pixels`, `heads: solid pixels`, `labels sheet`, `premise in motion` — so a control's faults compare with its
 * clean case's.
 *
 * @param {string} fault
 */
export const faultKey = (fault) =>
  (fault.split(' off ')[0] ?? fault)
    .replace(/^(band [^:]+|[^:]*tip(?: [pq])?|heads): \d+ solid pixels.*$/u, '$1: solid pixels')
    .replace(/^(repeat|capture): \d+ .*$/u, '$1')
    .replace(/^(labels(?: (?:sheet|calls|composite|input))?|premise(?: in motion)?): .*$/u, '$1')
    .replace(/^(gesture: the frame drawn at the last pointer move (?:differs|is)) .*$/u, '$1');

/**
 * The faults a control case reports BEYOND its clean case (scientist-7 S4) — same fixture, phase and
 * cell, the plant its only difference. A metric fault counts under a key the clean case lacks; a pixel
 * fault (a band or tip-reach miss, listed in `marks`) counts only through an off pixel the clean
 * capture shows right, so a miss the reference already makes, or one elsewhere in the image, vouches
 * for nothing. A control without its clean case fires nothing.
 *
 * @param {{ faults: readonly string[], marks: ReadonlyMap<string, readonly number[]> }} control
 * @param {{ faults: readonly string[], off: ReadonlySet<number> } | undefined} clean
 */
export const beyondClean = (control, clean) => {
  if (clean === undefined) return [];
  const keys = new Set(clean.faults.map(faultKey));
  return control.faults.filter((f) => {
    const pixels = control.marks.get(f);
    return pixels === undefined ? !keys.has(faultKey(f)) : pixels.some((k) => !clean.off.has(k));
  });
};

/**
 * Q2's local slabs along a curve (K3b): pixels within h + 3 of its centreline, each placed by its
 * nearest piece at arc length s and signed normal n; per slab of `slab` device px of arc from `from`
 * to `to`, width = Σa / slab and centre = Σa·n / Σa for the capture and for the gold (this curve
 * alone). A slab meeting another primitive within 1 device px, or an `exempt` pixel (label ink), is
 * occluded; one whose radius of curvature falls below h + 3 is irregular; one whose tube leaves the
 * image is clipped — none is measured (K3b: unmeasurable ≠ zero deviation).
 *
 * @param {Image} image
 * @param {Offset} offset
 * @param {Primitive} curve  a 'curve' or 'stroke' primitive
 * @param {readonly Primitive[]} others
 * @param {{ from: number, to: number, slab: number, fg: readonly number[], bg: readonly number[], exempt?: Uint8Array }} at  `exempt`: 1 per image pixel another check grades
 */
export const curveSlabs = (image, offset, curve, others, { from, to, slab, fg, bg, exempt }) => {
  const pieces =
    curve.kind === 'curve'
      ? curve.pieces
      : curve.kind === 'stroke'
        ? [{ a: curve.a, b: curve.b, h: curve.h, start: true, end: true }]
        : [];
  if (pieces.length === 0) throw new RangeError('curveSlabs takes a stroke or a curve');
  const h = /** @type {Piece} */ (pieces[0]).h;
  const reach = h + 3;
  /** @type {number[]} */
  const arc = [0];
  for (const p of pieces) arc.push((arc.at(-1) ?? 0) + Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y));
  const count = Math.floor((to - from) / slab);
  if (count < 1) return [];
  const region = {
    left: offset.x,
    top: offset.y,
    right: offset.x + image.width,
    bottom: offset.y + image.height,
  };
  const own = gridOf([curve], 0, region);
  const near = gridOf(others, 1, region);
  /** @type {Map<number, { d: number, s: number, n: number }>} */
  const best = new Map();
  for (const [k, p] of pieces.entries()) {
    const ex = p.b.x - p.a.x;
    const ey = p.b.y - p.a.y;
    const length = Math.hypot(ex, ey);
    if (length === 0) continue;
    const ux = ex / length;
    const uy = ey / length;
    // The piece's tube, scanned by its stretches on the image: a long piece's own bounds hold the whole image.
    for (const box of runBoxes(p.a, p.b, reach, region, reach)) {
      const x0 = Math.max(0, Math.floor(box.left - offset.x));
      const x1 = Math.min(image.width - 1, Math.ceil(box.right - offset.x));
      const y0 = Math.max(0, Math.floor(box.top - offset.y));
      const y1 = Math.min(image.height - 1, Math.ceil(box.bottom - offset.y));
      for (let py = y0; py <= y1; py++)
        for (let px = x0; px <= x1; px++) {
          const X = px + offset.x + 0.5 - p.a.x;
          const Y = py + offset.y + 0.5 - p.a.y;
          const t = Math.min(length, Math.max(0, X * ux + Y * uy));
          const n = -X * uy + Y * ux;
          const d = Math.hypot(X - ux * t, Y - uy * t);
          const key = py * image.width + px;
          const prior = best.get(key);
          if (prior === undefined || d < prior.d) best.set(key, { d, s: (arc[k] ?? 0) + t, n });
        }
    }
  }
  /** The centreline point at arc length s. @param {number} s */
  const pointAt = (s) => {
    let k = 0;
    while (k < pieces.length - 1 && (arc[k + 1] ?? 0) < s) k += 1;
    const p = /** @type {Piece} */ (pieces[k]);
    const span = (arc[k + 1] ?? 0) - (arc[k] ?? 0);
    const t = span === 0 ? 0 : (s - (arc[k] ?? 0)) / span;
    return { x: p.a.x + (p.b.x - p.a.x) * t, y: p.a.y + (p.b.y - p.a.y) * t };
  };
  /** A slab is clipped by its own stretch alone: the tube around it leaves the image. @param {number} s0 @param {number} s1 */
  const clipped = (s0, s1) =>
    [
      pointAt(s0),
      pointAt(s1),
      ...pieces.flatMap((p, k) => ((arc[k] ?? 0) > s0 && (arc[k] ?? 0) < s1 ? [p.a] : [])),
    ].some(
      (q) =>
        q.x - reach < region.left ||
        q.x + reach > region.right ||
        q.y - reach < region.top ||
        q.y + reach > region.bottom,
    );
  // Radius of curvature per slab, from the curve's own control polygon (a stroke never bends).
  /** @param {number} s0 @param {number} s1 */
  const irregular = (s0, s1) => {
    if (curve.kind !== 'curve') return false;
    const { a, c, b } = curve;
    const ddx = 2 * (a.x - 2 * c.x + b.x);
    const ddy = 2 * (a.y - 2 * c.y + b.y);
    const total = arc.at(-1) ?? 0;
    for (let i = 0; i <= 8; i++) {
      const t = (s0 + ((s1 - s0) * i) / 8) / total;
      const dx = 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x);
      const dy = 2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y);
      const speed = Math.hypot(dx, dy);
      const cross = Math.abs(dx * ddy - dy * ddx);
      if (cross > 0 && speed ** 3 / cross < reach) return true;
    }
    return false;
  };
  const sums = Array.from({ length: count }, (_, i) => ({
    got: 0,
    gold: 0,
    gotN: 0,
    goldN: 0,
    occluded: false,
    irregular: irregular(from + i * slab, from + (i + 1) * slab),
    clipped: clipped(from + i * slab, from + (i + 1) * slab),
  }));
  for (const [key, { d, s, n }] of best) {
    if (d > reach || s < from || s >= from + count * slab) continue;
    const cell = /** @type {(typeof sums)[number]} */ (sums[Math.floor((s - from) / slab)]);
    const px = key % image.width;
    const py = Math.floor(key / image.width);
    const x = px + offset.x;
    const y = py + offset.y;
    if (near.sdf(x + 0.5, y + 0.5) <= 1 || exempt?.[key] === 1) {
      cell.occluded = true;
      continue;
    }
    const i = 4 * key;
    const got = alphaOf(
      [image.rgba[i] ?? 0, image.rgba[i + 1] ?? 0, image.rgba[i + 2] ?? 0],
      fg,
      bg,
    );
    const gold = gridCoverage(own, x, y);
    cell.got += got;
    cell.gold += gold;
    cell.gotN += got * n;
    cell.goldN += gold * n;
  }
  return sums.map((c) => ({
    measured: !c.occluded && !c.irregular && !c.clipped,
    occluded: c.occluded,
    irregular: c.irregular,
    clipped: c.clipped,
    width: Math.abs(c.got - c.gold) / slab,
    centre: c.got > 0 && c.gold > 0 ? Math.abs(c.gotN / c.got - c.goldN / c.gold) : Infinity,
  }));
};

/**
 * Q2's mass + centroid of one isolated primitive: inside the window, capture coverage (recovered
 * between solid fg and bg) against the gold union's exact coverage; pixels within 1 device px of an
 * `exclude` primitive leave both sums.
 *
 * @param {Image} image
 * @param {Offset} offset
 * @param {{ window: (x: number, y: number) => boolean, gold: readonly Primitive[], exclude?: readonly Primitive[], fg: readonly number[], bg: readonly number[], box?: { left: number, right: number, top: number, bottom: number } }} at  `box` = the window's device-px bounds, when known
 */
export const massOf = (image, offset, { window, gold, exclude = [], fg, bg, box }) => {
  const region = {
    left: offset.x,
    top: offset.y,
    right: offset.x + image.width,
    bottom: offset.y + image.height,
  };
  const goldGrid = gridOf(gold, 0, region);
  const excludeGrid = gridOf(exclude, 1, region);
  const sums = { got: 0, gold: 0, gx: 0, gy: 0, ox: 0, oy: 0, pixels: 0 };
  const x0 = Math.max(0, Math.floor((box?.left ?? -Infinity) - offset.x));
  const x1 = Math.min(image.width - 1, Math.ceil((box?.right ?? Infinity) - offset.x));
  const y0 = Math.max(0, Math.floor((box?.top ?? -Infinity) - offset.y));
  const y1 = Math.min(image.height - 1, Math.ceil((box?.bottom ?? Infinity) - offset.y));
  for (let py = y0; py <= y1; py++)
    for (let px = x0; px <= x1; px++) {
      const x = px + offset.x;
      const y = py + offset.y;
      if (!window(x + 0.5, y + 0.5)) continue;
      if (excludeGrid.sdf(x + 0.5, y + 0.5) <= 1) continue;
      const i = 4 * (py * image.width + px);
      const got = alphaOf(
        [image.rgba[i] ?? 0, image.rgba[i + 1] ?? 0, image.rgba[i + 2] ?? 0],
        fg,
        bg,
      );
      const want = gridCoverage(goldGrid, x, y);
      sums.pixels += 1;
      sums.got += got;
      sums.gold += want;
      sums.gx += got * (x + 0.5);
      sums.gy += got * (y + 0.5);
      sums.ox += want * (x + 0.5);
      sums.oy += want * (y + 0.5);
    }
  const centroid =
    sums.got > 0 && sums.gold > 0
      ? Math.hypot(
          sums.gx / sums.got - sums.ox / sums.gold,
          sums.gy / sums.got - sums.oy / sums.gold,
        )
      : Infinity;
  return {
    pixels: sums.pixels,
    mass: sums.got,
    gold: sums.gold,
    error: Math.abs(sums.got - sums.gold),
    limit: Math.max(1, 0.1 * sums.gold),
    centroid,
  };
};

/** Q2's verdict over one mass reading. @param {string} name @param {ReturnType<typeof massOf>} m */
export const massFaults = (name, m) => [
  ...(m.pixels === 0 || !(m.gold > 0) ? [`${name}: empty window`] : []),
  ...(m.error > m.limit
    ? [`${name}: mass off ${m.error.toFixed(2)} px² (limit ${m.limit.toFixed(2)})`]
    : []),
  ...(m.centroid > BOUNDS.centre ? [`${name}: centroid off ${m.centroid.toFixed(3)} px`] : []),
];
