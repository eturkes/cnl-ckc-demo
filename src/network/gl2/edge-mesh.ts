import { METRICS } from '../geometry.ts';

export type Edge = readonly [
  ax: number,
  ay: number,
  bx: number,
  by: number,
  rim: number,
  bend: number,
];

type Point = readonly [x: number, y: number];
const HALF_WIDTH = METRICS.lineWidth / 2;
const CURVE_ERROR = 0.025; // device px each for centreline chords and round joins
const offset = ([x, y]: Point, [dx, dy]: Point, k: number): Point => [x + dx * k, y + dy * k];
const normal = ([x, y]: Point): Point => [-y, x];
const unit = (x: number, y: number): Point => {
  const d = Math.hypot(x, y);
  return d > 0 ? [x / d, y / d] : [1, 0];
};
const clip = (poly: readonly Point[], plane: Point, limit: number): readonly Point[] => {
  const depth = ([x, y]: Point) => x * plane[0] + y * plane[1] - limit;
  if (poly.every((p) => depth(p) >= 0)) return poly;
  const out: Point[] = [];
  for (const [i, a] of poly.entries()) {
    const b = poly[(i + 1) % poly.length] as Point;
    const f = depth(a);
    const g = depth(b);
    if (f >= 0) out.push(a);
    if (f < 0 !== g < 0) out.push(offset(a, [b[0] - a[0], b[1] - a[1]], f / (f - g)));
  }
  return out;
};
const quad = (a: Point, b: Point, n: Point): Point[] => [
  offset(a, n, HALF_WIDTH),
  offset(b, n, HALF_WIDTH),
  offset(b, n, -HALF_WIDTH),
  offset(a, n, -HALF_WIDTH),
];

export const edgeMesh = (edges: readonly Edge[], zoom: number, dpr: number): Float32Array => {
  const vertices: number[] = [];
  const maxArcStep = 2 * Math.acos(1 - Math.min(1, CURVE_ERROR / (HALF_WIDTH * dpr)));
  const diskSides = Math.ceil((2 * Math.PI) / maxArcStep);
  const ring = Array.from({ length: diskSides }, (_, i): Point => {
    const a = (i * 2 * Math.PI) / diskSides;
    return [HALF_WIDTH * Math.cos(a), HALF_WIDTH * Math.sin(a)];
  });
  for (const [ax, ay, bx, by, rim, bend] of edges) {
    const axis = unit(bx - ax, by - ay);
    const [ux, uy] = axis;
    const chord = Math.hypot(bx - ax, by - ay) * zoom - (rim + 1);
    const start = [0, 0] as const;
    const end = [chord, 0] as const;
    const vertex = ([x, y]: Point) =>
      vertices.push(ax * zoom + x * ux - y * uy, ay * zoom + x * uy + y * ux);
    const fan = (polygon: readonly Point[]) => {
      const first = polygon[0];
      if (first === undefined) return;
      for (let i = 2; i < polygon.length; i++) {
        vertex(first);
        vertex(polygon[i - 1] as Point);
        vertex(polygon[i] as Point);
      }
    };
    const tangent = bend === 0 ? ([1, 0] as const) : unit(chord, -2 * bend);
    const back = offset(end, tangent, -7);
    const side = normal(tangent);
    fan([end, offset(back, side, -3), offset(back, side, 3)]);
    if (bend === 0) {
      if (chord !== 0) fan(quad(start, end, [0, 1]));
      continue;
    }
    const cap1 = unit(chord, 2 * bend);
    const cap2 = unit(-chord, 2 * bend);
    const stroke = (polygon: readonly Point[]) =>
      fan(clip(clip(polygon, cap1, 0), cap2, cap2[0] * chord));
    const arc = (p: Point, angle: number, sweep: number, from?: Point, to?: Point) => {
      const n = Math.ceil(Math.abs(sweep) / maxArcStep);
      const poly = [p];
      for (let j = 0; j <= n; j++) {
        const a = angle + sweep * (j / n);
        const v = (j === 0 ? from : j === n ? to : undefined) ?? [Math.cos(a), Math.sin(a)];
        poly.push(offset(p, v, HALF_WIDTH));
      }
      stroke(poly);
    };
    // |q''|/8N² = |bend|/2N². Dilation by the half width preserves the centreline error bound.
    // Clip after dilation: short pieces and round joins can otherwise reach past a true butt plane.
    const n = Math.ceil(Math.sqrt((Math.abs(bend) * dpr) / (2 * CURVE_ERROR)));
    let a: Point = start;
    let prev: Point | null = null;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const b: Point = [t * chord, 2 * bend * t * (1 - t)];
      if (a[0] === b[0] && a[1] === b[1]) continue;
      const dir = unit(b[0] - a[0], b[1] - a[1]);
      const next = normal(dir);
      // Join sectors share the stroke centre at each end. Split the cross-sections at that
      // vertex too: a T-junction on an unsplit edge can crack after subpixel raster snapping.
      stroke([a, b, offset(b, next, HALF_WIDTH), offset(a, next, HALF_WIDTH)]);
      stroke([b, a, offset(a, next, -HALF_WIDTH), offset(b, next, -HALF_WIDTH)]);
      if (prev !== null) {
        const turn = Math.atan2(
          prev[0] * next[1] - prev[1] * next[0],
          prev[0] * next[0] + prev[1] * next[1],
        );
        if (turn !== 0) {
          const k = turn > 0 ? -1 : 1;
          const from: Point = [k * prev[0], k * prev[1]];
          arc(a, Math.atan2(from[1], from[0]), turn, from, [k * next[0], k * next[1]]);
        }
      }
      prev = next;
      a = b;
    }
    // The chord normals and the true cap normals differ. End disks, clipped at the actual cap
    // planes, fill the wedges between them without changing the shape outside the curve's tube.
    for (const p of [start, end]) stroke(ring.map((q) => offset(p, q, 1)));
  }
  return Float32Array.from(vertices);
};
