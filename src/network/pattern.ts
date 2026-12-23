// A line's styled shaft and strike (`.agent/contracts/g4.md` `### Line styles` Y1–Y2), pure and shared by both
// geometry backends, CSS px. A fan line's control point sits on the perpendicular bisector of its own ends
// (`strokes.ts` `lineShape`), so its centreline is a parabola about its middle and arc length measured from there
// has one closed form that never cancels. Only the pieces that meet a region are emitted, each at its phase from the
// source's end.

import type { DocumentKind } from './asset.ts';

/** Y1: implementation runs `[10k, 10k + 6]`; supporting disks at `4k`. */
export const DASH_PERIOD = 10;
export const DASH_ON = 6;
export const DOT_STEP = 4;
/** Y2: a strike bar's length, and its turn off the strike axis. */
export const STRIKE_LENGTH = 8;
const STRIKE_COS = Math.cos(Math.PI / 3);
const STRIKE_SIN = Math.sin(Math.PI / 3);
/** A dot this close past the tip is a dot on the tip (Y1's equality): float residue of an exact multiple. */
const TIE = 5e-7;
/** CSS px along the line the interpolated parameter may stray between two exact inversions. */
const STRAY = 1e-3;

export interface Region {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface PieceSink {
  /** A butt-ended stroke from `a` to `b`: straight where `cx` is NaN, else the quadratic with control `c`. */
  run(ax: number, ay: number, cx: number, cy: number, bx: number, by: number): void;
  /** A disk of the line's width. */
  dot(x: number, y: number): void;
}

/** Signed arc length from the middle at `v` = the derivative's part along the axis, for half-chord speed `L`. */
const arcAt = (v: number, L: number, g: number): number =>
  L === 0
    ? (v * Math.abs(v)) / (2 * g)
    : (v * Math.sqrt(L * L + v * v) + L * L * Math.asinh(v / L)) / (2 * g);

/** The `v` at signed arc length `s` from the middle: Newton from an upper bound, monotone on a convex arc. */
const axisAt = (s: number, L: number, g: number): number => {
  const target = Math.abs(s);
  if (target === 0) return 0;
  let v = Math.sqrt(2 * g * target);
  if (L > 0) v = Math.min(v, (g * target) / L);
  for (let i = 0; i < 64; i += 1) {
    const slope = Math.sqrt(L * L + v * v) / g;
    const step = (arcAt(v, L, g) - target) / slope;
    v -= step;
    if (Math.abs(step) <= 1e-13 * v) break;
  }
  return s < 0 ? -v : v;
};

const spans = new Float64Array(16);

/** The parameter stretches of `p(t) = a + t·d + t²·w` inside `region`, as pairs in `spans`; returns their count. */
const inside = (
  ax: number,
  ay: number,
  dx: number,
  dy: number,
  wx: number,
  wy: number,
  region: Region,
): number => {
  const cuts = [0, 1];
  const cut = (a: number, d: number, w: number, edge: number) => {
    const c = a - edge;
    if (Math.abs(w) < 1e-12) {
      if (d !== 0) cuts.push(-c / d);
      return;
    }
    const root = d * d - 4 * w * c;
    if (root < 0) return;
    // The stable pair: the root whose numerator never cancels, then the product rule.
    const q = -(d + (d < 0 ? -1 : 1) * Math.sqrt(root)) / 2;
    cuts.push(q / w);
    if (q !== 0) cuts.push(c / q);
  };
  cut(ax, dx, wx, region.left);
  cut(ax, dx, wx, region.right);
  cut(ay, dy, wy, region.top);
  cut(ay, dy, wy, region.bottom);
  const sorted = cuts.filter((t) => t >= 0 && t <= 1).sort((m, n) => m - n);
  let count = 0;
  for (let i = 1; i < sorted.length; i += 1) {
    const t0 = sorted[i - 1] as number;
    const t1 = sorted[i] as number;
    if (t1 <= t0) continue;
    const t = (t0 + t1) / 2;
    const x = ax + t * (dx + t * wx);
    const y = ay + t * (dy + t * wy);
    if (x < region.left || x > region.right || y < region.top || y > region.bottom) continue;
    if (count > 0 && spans[2 * count - 1] === t0) spans[2 * count - 1] = t1;
    else {
      spans[2 * count] = t0;
      spans[2 * count + 1] = t1;
      count += 1;
    }
  }
  return count;
};

/**
 * Emits one `lineShape`'s shaft (Y1) into `sink`: every piece that meets `region`, whole, and perhaps a few beside it.
 * A solid shaft is one run.
 */
export const shaftPieces = (
  shape: Float64Array,
  kind: DocumentKind,
  region: Region,
  sink: PieceSink,
): void => {
  const ax = shape[0] as number;
  const ay = shape[1] as number;
  const bx = shape[2] as number;
  const by = shape[3] as number;
  const cx = shape[4] as number;
  const cy = shape[5] as number;
  const curved = !Number.isNaN(cx);
  // The hull of the ends and control holds the curve.
  const left = curved ? Math.min(ax, bx, cx) : Math.min(ax, bx);
  const right = curved ? Math.max(ax, bx, cx) : Math.max(ax, bx);
  const top = curved ? Math.min(ay, by, cy) : Math.min(ay, by);
  const bottom = curved ? Math.max(ay, by, cy) : Math.max(ay, by);
  if (left > region.right || right < region.left || top > region.bottom || bottom < region.top)
    return;
  if (kind === 'recommendation') {
    sink.run(ax, ay, cx, cy, bx, by);
    return;
  }
  const ex = bx - ax;
  const ey = by - ay;
  // P(τ) = m + τ·e + τ²·w for τ = t − ½: `w` is perpendicular to `e`, so |P'| = √(L² + (gτ)²).
  const wx = curved ? ax - 2 * cx + bx : 0;
  const wy = curved ? ay - 2 * cy + by : 0;
  const L = Math.sqrt(ex * ex + ey * ey);
  const g = 2 * Math.sqrt(wx * wx + wy * wy);
  const mx = (ax + bx) / 2 - wx / 4;
  const my = (ay + by) / 2 - wy / 4;
  const half = g === 0 ? L / 2 : arcAt(g / 2, L, g);
  const length = 2 * half;
  const dashed = kind === 'implementation';
  const step = dashed ? DASH_PERIOD : DOT_STEP;

  let count = 1;
  spans[0] = 0;
  spans[1] = 1;
  if (left < region.left || right > region.right || top < region.top || bottom > region.bottom)
    count = curved
      ? inside(ax, ay, 2 * (cx - ax), 2 * (cy - ay), wx, wy, region)
      : inside(ax, ay, ex, ey, 0, 0, region);

  /** τ at arc length `s` from the source's end. */
  const at = (s: number): number =>
    s <= 0 ? -0.5 : s >= length ? 0.5 : g === 0 ? s / length - 0.5 : axisAt(s - half, L, g) / g;
  const arc = (t: number): number =>
    t <= 0 ? 0 : t >= 1 ? length : g === 0 ? t * length : half + arcAt((t - 0.5) * g, L, g);

  // Between two exact inversions τ(s) is read off a cubic Hermite: its error stays under STRAY while the stretch is
  // short against the tightest radius, L² / 2|w|.
  const bend = L === 0 ? Infinity : g / (L * L);
  let stride = 1;
  while (g > 0 && stride < 16) {
    const reach = 2 * stride * step;
    if ((reach * reach * reach * reach * bend * bend * bend) / 96 > STRAY) break;
    stride *= 2;
  }

  let last = -1;
  for (let i = 0; i < count; i += 1) {
    const s0 = arc(spans[2 * i] as number);
    const s1 = arc(spans[2 * i + 1] as number);
    const first = Math.max(last + 1, Math.ceil((s0 - (dashed ? DASH_ON : 0)) / step - 1e-6), 0);
    let end = Math.floor((s1 + TIE) / step);
    if (dashed && end * step >= length - TIE) end = Math.ceil((length - TIE) / step) - 1;
    if (end < first) continue;
    last = end;
    if (g === 0) {
      if (length === 0) {
        if (!dashed) sink.dot(ax, ay);
        continue;
      }
      const ux = ex / length;
      const uy = ey / length;
      for (let k = first; k <= end; k += 1) {
        const s = k * step;
        if (dashed) {
          const to = Math.min(s + DASH_ON, length);
          sink.run(ax + ux * s, ay + uy * s, NaN, NaN, ax + ux * to, ay + uy * to);
        } else sink.dot(ax + ux * Math.min(s, length), ay + uy * Math.min(s, length));
      }
      continue;
    }
    // One stretch of `stride` periods at a time, exact at both ends and counted from the source's end: a piece reads the
    // same numbers whatever region it is cut for.
    let from = first - (first % stride);
    let sa = Math.min(from * step, length);
    let ta = at(sa);
    let ra = 1 / Math.sqrt(L * L + g * ta * (g * ta));
    while (from <= end) {
      const sb = Math.min(from * step + stride * step, length);
      const tb = at(sb);
      const rb = 1 / Math.sqrt(L * L + g * tb * (g * tb));
      const width = sb - sa;
      const tau = (s: number): number => {
        if (s <= sa) return ta;
        if (s >= sb) return tb;
        if (stride === 1) return at(s);
        const u = (s - sa) / width;
        const v = 1 - u;
        return (
          v * v * ((1 + 2 * u) * ta + u * width * ra) + u * u * ((1 + 2 * v) * tb - v * width * rb)
        );
      };
      const to = Math.min(end, from + stride - 1);
      for (let k = Math.max(from, first); k <= to; k += 1) {
        const s = k * step;
        const t0 = tau(Math.min(s, length));
        const x0 = mx + t0 * (ex + t0 * wx);
        const y0 = my + t0 * (ey + t0 * wy);
        if (!dashed) {
          sink.dot(x0, y0);
          continue;
        }
        const t1 = tau(Math.min(s + DASH_ON, length));
        // The stretch's own control point: P's blossom at its two ends.
        const mid = (t0 + t1) / 2;
        const product = t0 * t1;
        sink.run(
          x0,
          y0,
          mx + mid * ex + product * wx,
          my + mid * ey + product * wy,
          mx + t1 * (ex + t1 * wx),
          my + t1 * (ey + t1 * wy),
        );
      }
      from = to + 1;
      sa = sb;
      ta = tb;
      ra = rb;
    }
  }
};

/**
 * Y2's two bars on a `lineShape` → `out[0..7]` = each bar's axis, start then end: centred on the shaft's middle by arc
 * length, turned ±60° off its tangent there.
 */
export const strikeAxes = (shape: Float64Array, out: Float64Array): void => {
  const ax = shape[0] as number;
  const ay = shape[1] as number;
  const bx = shape[2] as number;
  const by = shape[3] as number;
  const cx = shape[4] as number;
  const cy = shape[5] as number;
  const curved = !Number.isNaN(cx);
  const wx = curved ? ax - 2 * cx + bx : 0;
  const wy = curved ? ay - 2 * cy + by : 0;
  const mx = (ax + bx) / 2 - wx / 4;
  const my = (ay + by) / 2 - wy / 4;
  // A retrace turns at its middle, where its tangent axis is `w`'s; a shaft of no length takes its head's heading.
  let ux = bx - ax;
  let uy = by - ay;
  if (ux === 0 && uy === 0) {
    ux = curved ? wx : bx - ((shape[6] as number) + (shape[8] as number)) / 2;
    uy = curved ? wy : by - ((shape[7] as number) + (shape[9] as number)) / 2;
  }
  const n = Math.hypot(ux, uy);
  ux /= n;
  uy /= n;
  for (const [i, sin] of [STRIKE_SIN, -STRIKE_SIN].entries()) {
    const vx = ((ux * STRIKE_COS - uy * sin) * STRIKE_LENGTH) / 2;
    const vy = ((ux * sin + uy * STRIKE_COS) * STRIKE_LENGTH) / 2;
    out[4 * i] = mx - vx;
    out[4 * i + 1] = my - vy;
    out[4 * i + 2] = mx + vx;
    out[4 * i + 3] = my + vy;
  }
};
