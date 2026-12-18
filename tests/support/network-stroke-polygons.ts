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

// Only all-positive-area coverage matters: closed covers then also contain the limit points.
// Shaft meshes may have collapsed triangles; the outer predicate handles those separately.
function subtract(input: Convex, cover: Convex): Convex[] {
  if (!overlaps(input, cover)) return [input];
  let inside = input.points;
  const rest: Convex[] = [];
  for (const [a, b] of edges(cover.points)) {
    const left: Point[] = [];
    const right: Point[] = [];
    for (const [p, q] of edges(inside)) {
      const x = turn(a, b, p);
      const y = turn(a, b, q);
      if ((x < 0 && y > 0) || (x > 0 && y < 0)) {
        // Compute the intersection from the endpoint nearer the cut to avoid rounding onto the far edge.
        const cut = Math.abs(x) < Math.abs(y) ? mix(p, q, x / (x - y)) : mix(q, p, y / (y - x));
        left.push(cut);
        right.push(cut);
      }
      if (y <= 0) right.push(q);
      if (y >= 0) left.push(q);
    }
    const outside = hull(right);
    if (outside.points.length > 2) rest.push(outside);
    inside = left;
    if (inside.length < 3) break;
  }
  return rest;
}

export function uncovered(target: Convex, covers: readonly Convex[]): Point | undefined {
  let todo = [target];
  for (const cover of covers) {
    if (!overlaps(target, cover)) continue;
    todo = todo.flatMap((piece) => subtract(piece, cover));
    if (todo.length === 0) return undefined;
  }
  const gap = todo[0]?.points;
  return gap === undefined ? undefined : scale(gap.reduce(add, [0, 0] as Point), 1 / gap.length);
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
    for (const [a, b] of edges(poly.points)) {
      const span = hull([a, b]);
      const cuts = polys
        .flatMap((other) => {
          if (poly === other || !overlaps(span, other)) return [];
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
