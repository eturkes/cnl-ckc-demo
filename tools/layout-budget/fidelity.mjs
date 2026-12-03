// g4d K3 C0 fidelity maths (`.agent/contracts/g4d.md` K3, `g4d-appraisal.md` Q2). Pure. The gold is
// the IDEAL primitive's exact coverage (8 × 8 samples per device pixel) from the harness's own
// expectation — never a renderer's pixels; Canvas 2D is the positive control that must pass it.

export const SAMPLES = 8;

/**
 * A synthetic scene the adapter can show (g4d K3's isolated primitives): bare concepts, recommendation
 * lines, no labels (each reveals past the maximum zoom), the two envelopes in agreement.
 *
 * @param {readonly { id: string, x: number, y: number }[]} nodes
 * @param {readonly (readonly [string, string])[]} lines
 */
export const syntheticScene = (nodes, lines) => {
  const envelope = { synthetic: 'g4d-k3' };
  return {
    network: {
      schemaVersion: /** @type {const} */ (1),
      envelope,
      classes: [],
      concepts: nodes.map((n) => ({ id: n.id, label: n.id, class: null })),
      lines: lines.map(([source, target], k) => ({
        id: `l${String(k)}`,
        source,
        target,
        reading: 'r',
        kind: /** @type {const} */ ('recommendation'),
        superseded: false,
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
 *   | { kind: 'curve', a: Point, c: Point, b: Point, h: number, pieces: { a: Point, b: Point, h: number }[] }
 *   | { kind: 'polygon', p: Point[] }
 *   | { kind: 'disk', c: Point, r: number }} Primitive
 * @typedef {{ colour: readonly number[], prims: Primitive[] }} Group  one paint colour, union of its primitives
 */

/** @param {Point} a @param {Point} c @param {Point} b @param {number} t */
const bezier = (a, c, b, t) => ({
  x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
});

/** A quadratic stroke; N pieces keep each chord within ‖a − 2c + b‖ / (4N²) ≤ 0.01 device px. @param {Point} a @param {Point} c @param {Point} b @param {number} h @returns {Primitive} */
export const curve = (a, c, b, h) => {
  const bend = Math.hypot(a.x - 2 * c.x + b.x, a.y - 2 * c.y + b.y);
  const n = Math.max(1, Math.ceil(Math.sqrt(bend / 0.04)));
  const at = Array.from({ length: n + 1 }, (_, k) => bezier(a, c, b, k / n));
  return {
    kind: 'curve',
    a,
    c,
    b,
    h,
    pieces: at.slice(1).map((q, k) => ({ a: /** @type {Point} */ (at[k]), b: q, h })),
  };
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
      for (const piece of p.pieces) d = Math.min(d, boxSdf(piece, x, y));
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

/** The union's signed distance over primitives whose bounds lie within `reach` of the point. @param {readonly { p: Primitive, box: ReturnType<typeof bounds> }[]} prims @param {number} x @param {number} y @param {number} reach */
const unionSdf = (prims, x, y, reach) => {
  let d = Infinity;
  for (const { p, box } of prims) {
    if (
      x < box.left - reach ||
      x > box.right + reach ||
      y < box.top - reach ||
      y > box.bottom + reach
    )
      continue;
    d = Math.min(d, sdf(p, x, y));
  }
  return d;
};

/** Exact coverage of device pixel (px, py) by a union of primitives, SAMPLES² sample centres. @param {readonly Primitive[]} prims @param {number} px @param {number} py */
export const unionCoverage = (prims, px, py) => {
  let inside = 0;
  for (let i = 0; i < SAMPLES; i++)
    for (let j = 0; j < SAMPLES; j++) {
      const x = px + (i + 0.5) / SAMPLES;
      const y = py + (j + 0.5) / SAMPLES;
      if (prims.some((p) => sdf(p, x, y) <= 0)) inside += 1;
    }
  return inside / (SAMPLES * SAMPLES);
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
 */
export const bandCheck = (image, offset, groups, bg) => {
  const layers = [...groups]
    .reverse()
    .map((g) => ({ colour: g.colour, prims: g.prims.map((p) => ({ p, box: bounds(p) })) }));
  let worst = 0;
  let over = 0;
  let solid = 0;
  /** @type {{ x: number, y: number, want: string } | null} */
  let first = null;
  for (let py = 0; py < image.height; py++)
    for (let px = 0; px < image.width; px++) {
      const x = px + offset.x + 0.5;
      const y = py + offset.y + 0.5;
      /** @type {readonly number[] | null} */
      let want = bg;
      let label = 'background';
      for (const [k, layer] of layers.entries()) {
        const d = unionSdf(layer.prims, x, y, 1);
        if (Math.abs(d) <= 1) {
          want = null;
          break;
        }
        if (d < 0) {
          want = layer.colour;
          label = `group ${String(layers.length - 1 - k)}`;
          break;
        }
      }
      if (want === null) continue;
      solid += 1;
      const i = 4 * (py * image.width + px);
      let error = 0;
      for (let c = 0; c < 3; c++)
        error = Math.max(error, Math.abs((image.rgba[i + c] ?? 0) - (want[c] ?? 0)));
      worst = Math.max(worst, error);
      if (error > BOUNDS.band) {
        over += 1;
        first ??= { x: px + offset.x, y: py + offset.y, want: label };
      }
    }
  return { worst, over, solid, first };
};

/**
 * Q2's mass + centroid of one isolated primitive: inside the window, capture coverage (recovered
 * between solid fg and bg) against the gold union's exact coverage; pixels within 1 device px of an
 * `exclude` primitive leave both sums.
 *
 * @param {Image} image
 * @param {Offset} offset
 * @param {{ window: (x: number, y: number) => boolean, gold: readonly Primitive[], exclude?: readonly Primitive[], fg: readonly number[], bg: readonly number[] }} at
 */
export const massOf = (image, offset, { window, gold, exclude = [], fg, bg }) => {
  const sums = { got: 0, gold: 0, gx: 0, gy: 0, ox: 0, oy: 0, pixels: 0 };
  for (let py = 0; py < image.height; py++)
    for (let px = 0; px < image.width; px++) {
      const x = px + offset.x;
      const y = py + offset.y;
      if (!window(x + 0.5, y + 0.5)) continue;
      if (exclude.some((p) => sdf(p, x + 0.5, y + 0.5) <= 1)) continue;
      const i = 4 * (py * image.width + px);
      const got = alphaOf(
        [image.rgba[i] ?? 0, image.rgba[i + 1] ?? 0, image.rgba[i + 2] ?? 0],
        fg,
        bg,
      );
      const want = unionCoverage(gold, x, y);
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
