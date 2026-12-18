export type Point = readonly [number, number];
export interface Convex {
  readonly points: readonly Point[];
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}
export const add = ([x, y]: Point, [u, v]: Point): Point => [x + u, y + v];
export const sub = ([x, y]: Point, [u, v]: Point): Point => [x - u, y - v];
export const scale = ([x, y]: Point, a: number): Point => [x * a, y * a];
export const dot = ([x, y]: Point, [u, v]: Point): number => x * u + y * v;
export const norm = ([x, y]: Point): number => Math.hypot(x, y);
export const mix = (a: Point, b: Point, t: number): Point => add(a, scale(sub(b, a), t));
export const cross = ([x, y]: Point, [u, v]: Point): number => x * v - y * u;
const turn = (a: Point, b: Point, c: Point): number => cross(sub(b, a), sub(c, a));

export function hull(points: readonly Point[]): Convex {
  const sorted = [...points].sort(([x, y], [u, v]) => x - u || y - v);
  const chain = (xs: Point[]): Point[] => {
    const side: Point[] = [];
    for (const p of xs) {
      for (;;) {
        const a = side.at(-2);
        const b = side.at(-1);
        if (a === undefined || b === undefined || turn(a, b, p) > 0) break;
        side.pop();
      }
      side.push(p);
    }
    return side.slice(0, -1);
  };
  return {
    points: [...chain(sorted), ...chain(sorted.reverse())],
    minX: Math.min(...points.map(([x]) => x)),
    maxX: Math.max(...points.map(([x]) => x)),
    minY: Math.min(...points.map(([, y]) => y)),
    maxY: Math.max(...points.map(([, y]) => y)),
  };
}

export const expand = (poly: Convex, offsets: readonly Point[]): Convex =>
  hull(poly.points.flatMap((p) => offsets.map((offset) => add(p, offset))));

export const octagon = (r: number): Point[] =>
  Array.from({ length: 8 }, (_, i) => [
    r * Math.cos((i * Math.PI) / 4),
    r * Math.sin((i * Math.PI) / 4),
  ]);

function* edges(points: readonly Point[]): Generator<readonly [Point, Point]> {
  let prev = points.at(-1);
  if (prev === undefined) return;
  for (const p of points) {
    yield [prev, p];
    prev = p;
  }
}

const overlaps = (a: Convex, b: Convex): boolean =>
  a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY;

type Segment = readonly [Point, Point];
const fromLeft = ([a, b]: Segment): Segment => (a[0] <= b[0] ? [a, b] : [b, a]);
const yAt = ([[x, y], [u, v]]: Segment, at: number): number => y + ((at - x) / (u - x)) * (v - y);

function interval(segments: readonly Segment[], x: number): [number, number] | undefined {
  let lo = Infinity;
  let hi = -Infinity;
  for (const edge of segments) {
    const [a, b] = edge;
    if (a[0] <= x && x < b[0]) {
      const y = yAt(edge, x);
      lo = Math.min(y, lo);
      hi = Math.max(y, hi);
    }
  }
  return lo === Infinity ? undefined : [lo, hi];
}

// Between consecutive vertex/edge-crossing x values, all vertical interval endpoints are
// affine and retain their order. A midpoint certifies the open slab; closed covers then
// also contain its limit points. No area cutoff (a thin open slit still fails).
function slabGap(target: Convex, covers: readonly Convex[]): Point | undefined {
  const relevant = covers.filter((c) => overlaps(target, c));
  if (relevant.some((c) => target.points.every((p) => contains(c, p)))) return undefined;
  const centre = scale(target.points.reduce(add, [0, 0] as Point), 1 / target.points.length);
  if (!relevant.some((c) => contains(c, centre))) return centre;
  const cut = [...edges(target.points)].map(fromLeft);
  const take = relevant.map((p) => [...edges(p.points)].map(fromLeft));
  const all = [...cut, ...take.flat()];
  const xs = new Set([target.minX, target.maxX]);
  const addEvent = (x: number): void => {
    if (x > target.minX && x < target.maxX) xs.add(x);
  };
  for (const [i, seg] of all.entries()) {
    const [a, b] = seg;
    addEvent(a[0]);
    addEvent(b[0]);
    if (a[0] === b[0]) continue;
    const d = sub(b, a);
    for (let j = 0; j < i; j++) {
      const e = all[j];
      if (e === undefined) continue;
      const [u, v] = e;
      const lo = Math.max(a[0], u[0]);
      const hi = Math.min(b[0], v[0]);
      if (lo >= hi) continue;
      if (
        Math.min(a[1], b[1]) > Math.max(u[1], v[1]) ||
        Math.min(u[1], v[1]) > Math.max(a[1], b[1])
      )
        continue;
      const m = cross(d, sub(v, u));
      if (m === 0) continue;
      const meet = a[0] + (cross(sub(u, a), sub(v, u)) / m) * d[0];
      if (meet > lo && meet < hi) addEvent(meet);
    }
  }
  const events = [...xs].sort((a, b) => a - b);
  let last = target.minX;
  for (const next of events) {
    const x = last + (next - last) / 2;
    last = next;
    if (!(x < next)) continue;
    const needed = interval(cut, x);
    if (needed === undefined || needed[0] === needed[1]) continue;
    const spans = take
      .flatMap((part) => {
        const span = interval(part, x);
        return span === undefined ? [] : [span];
      })
      .sort(([a], [b]) => a - b);
    let y = needed[0];
    for (const [lo, hi] of spans) {
      if (lo > y) return [x, (y + Math.min(lo, needed[1])) / 2];
      y = Math.max(y, hi);
      if (y >= needed[1]) break;
    }
    if (y < needed[1]) return [x, (y + needed[1]) / 2];
  }
  return undefined;
}

// Most of a folded strip's many triangles are redundant for one target. A passing
// subset certifies coverage by the full union; a missed point asks for one more cover.
export function uncovered(target: Convex, covers: readonly Convex[], depth = 0): Point | undefined {
  const relevant = covers.filter((c) => overlaps(target, c));
  if (relevant.some((c) => target.points.every((p) => contains(c, p)))) return undefined;
  let gap = scale(target.points.reduce(add, [0, 0] as Point), 1 / target.points.length);
  const picked = new Set<Convex>();
  for (let i = 0; i < 8; i++) {
    let best: Convex | undefined;
    let far = -Infinity;
    for (const c of relevant) {
      if (picked.has(c) || !contains(c, gap)) continue;
      let min = Infinity;
      for (const [a, b] of edges(c.points)) min = Math.min(min, turn(a, b, gap) / norm(sub(b, a)));
      if (min > far) {
        far = min;
        best = c;
      }
    }
    if (best === undefined) return gap;
    picked.add(best);
    const next = slabGap(target, [...picked]);
    if (next === undefined) return undefined;
    gap = next;
  }
  if (depth === 20) return gap;
  const axis = target.maxX - target.minX >= target.maxY - target.minY ? 0 : 1;
  const mid = axis === 0 ? (target.minX + target.maxX) / 2 : (target.minY + target.maxY) / 2;
  const halves: Point[][] = [[], []];
  for (const [a, b] of edges(target.points)) {
    const l = a[axis] - mid;
    const r = b[axis] - mid;
    if ((l < 0 && r > 0) || (l > 0 && r < 0)) {
      const xy = mix(a, b, l / (l - r));
      const q: Point = axis === 0 ? [mid, xy[1]] : [xy[0], mid];
      halves[0]?.push(q);
      halves[1]?.push(q);
    }
    if (r <= 0) halves[0]?.push(b);
    if (r >= 0) halves[1]?.push(b);
  }
  for (const half of halves) {
    const result = uncovered(hull(half), relevant, depth + 1);
    if (result !== undefined) return result;
  }
  return undefined;
}

export function contains(poly: Convex, p: Point): boolean {
  if (p[0] < poly.minX || p[0] > poly.maxX || p[1] < poly.minY || p[1] > poly.maxY) return false;
  for (const [a, b] of edges(poly.points)) if (turn(a, b, p) < 0) return false;
  return true;
}

// Intervals of edge [a,b] at which poly covers a point immediately on its RIGHT.
// Those intervals are hidden inside the union and cannot witness its exterior.
function hidden(a: Point, b: Point, poly: Convex): [number, number] | null {
  let lo = 0;
  let hi = 1;
  for (const [u, v] of edges(poly.points)) {
    const x = turn(u, v, a);
    const y = turn(u, v, b);
    if (x === 0 && y === 0) {
      if (dot(sub(b, a), sub(v, u)) > 0) return null;
    } else if (x <= 0 && y <= 0) return null;
    else if (x < 0) lo = Math.max(lo, x / (x - y));
    else if (y < 0) hi = Math.min(hi, x / (x - y));
    if (lo >= hi) return null;
  }
  return [lo, hi];
}

// Cut each supporting edge at every neighbour. The surviving segments are the union boundary,
// including hole boundaries, not every input polygon's boundary (which could hide a mesh hole).
export function boundary(polys: readonly Convex[]): Convex[] {
  const result: Convex[] = [];
  for (const poly of polys) {
    const neighbours = polys.filter((other) => poly !== other && overlaps(poly, other));
    for (const [a, b] of edges(poly.points)) {
      const span = hull([a, b]);
      const cuts = neighbours
        .flatMap((other) => {
          if (!overlaps(span, other)) return [];
          const interval = hidden(a, b, other);
          return interval === null ? [] : [interval];
        })
        .sort(([a0], [b0]) => a0 - b0);
      let start = 0;
      for (const [lo, hi] of cuts) {
        if (start < lo) result.push(hull([mix(a, b, start), mix(a, b, lo)]));
        start = Math.max(start, hi);
      }
      if (start < 1) result.push(hull([mix(a, b, start), b]));
    }
  }
  return result;
}
