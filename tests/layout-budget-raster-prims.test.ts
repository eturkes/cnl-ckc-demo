// k3st `## Positives`: the styled primitives in the forms glmsaa and styles2d rasterize (`raster-prims.ts`). The mesh
// must cover each primitive's exact ink within its tolerance — read against the gold's own membership (`runContains`,
// feet of the point on P) — and styles2d's subpaths must hold each piece where glref-styles placed it.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Prim } from '../tools/layout-budget/glref-styles.ts';
import {
  MESH_TOLERANCE,
  type Op,
  bezier,
  meshOf,
  pathsOf,
  ringOf,
  subQuadratic,
} from '../tools/layout-budget/raster-prims.ts';
import { runContains } from '../tools/layout-budget/styles.mjs';
import { holds } from './support/property.ts';

type Point = { x: number; y: number };

/** Whether q lies in a triangle of the mesh (either winding, edges included). */
const inMesh = (mesh: Float32Array, q: Point) => {
  for (let i = 0; i + 5 < mesh.length; i += 6) {
    const ax = mesh[i] ?? 0;
    const ay = mesh[i + 1] ?? 0;
    const bx = mesh[i + 2] ?? 0;
    const by = mesh[i + 3] ?? 0;
    const cx = mesh[i + 4] ?? 0;
    const cy = mesh[i + 5] ?? 0;
    if (
      q.x < Math.min(ax, bx, cx) ||
      q.x > Math.max(ax, bx, cx) ||
      q.y < Math.min(ay, by, cy) ||
      q.y > Math.max(ay, by, cy)
    )
      continue;
    // A zero-area triangle covers nothing, though every point on its line reads on all three edges.
    if (Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) < 1e-12) continue;
    const d1 = (bx - ax) * (q.y - ay) - (by - ay) * (q.x - ax);
    const d2 = (cx - bx) * (q.y - by) - (cy - by) * (q.x - bx);
    const d3 = (ax - cx) * (q.y - cy) - (ay - cy) * (q.x - cx);
    if ((d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0)) return true;
  }
  return false;
};

/**
 * The mesh against an exact membership over a grid: a grid point whose eight neighbours at twice the tolerance agree with
 * it is decided — inside the shape → inside the mesh, outside → outside; a point nearer the boundary than that is left
 * open. Returns the decided disagreements and how many decided points lay inside.
 */
const grade = (
  mesh: Float32Array,
  inside: (q: Point) => boolean,
  box: { x0: number; y0: number; x1: number; y1: number },
  n = 48,
) => {
  const bad: string[] = [];
  let decidedInside = 0;
  const r = 2 * MESH_TOLERANCE;
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n; j++) {
      const q = {
        x: box.x0 + ((box.x1 - box.x0) * i) / n,
        y: box.y0 + ((box.y1 - box.y0) * j) / n,
      };
      const truth = inside(q);
      let open = false;
      for (let k = 0; k < 8 && !open; k++) {
        const a = (k * Math.PI) / 4;
        open = inside({ x: q.x + r * Math.cos(a), y: q.y + r * Math.sin(a) }) !== truth;
      }
      if (open) continue;
      if (truth) decidedInside += 1;
      if (inMesh(mesh, q) !== truth)
        bad.push(`(${q.x.toFixed(3)}, ${q.y.toFixed(3)}) ${truth ? 'missed' : 'extra'}`);
    }
  return { bad, decidedInside };
};
const around = (points: readonly Point[], pad: number) => ({
  x0: Math.min(...points.map((p) => p.x)) - pad,
  y0: Math.min(...points.map((p) => p.y)) - pad,
  x1: Math.max(...points.map((p) => p.x)) + pad,
  y1: Math.max(...points.map((p) => p.y)) + pad,
});

// fast-check's doubles spread over the float bit patterns, so most land near 0 and an absolute bound reads them as
// equal: coordinates and parameters come from integers, spread evenly.
const coordinate = fc.integer({ min: -40_000, max: 40_000 }).map((n) => n / 1000);
const point = fc.record({ x: coordinate, y: coordinate });
const unit = fc.integer({ min: 0, max: 1_000_000 }).map((n) => n / 1_000_000);

describe('raster-prims (k3st positives)', () => {
  it('R1 a sub-quadratic is P over its own stretch', () => {
    holds(
      fc.property(point, point, point, unit, unit, unit, (a, c, b, u, v, s) => {
        const [t0, t1] = u <= v ? [u, v] : [v, u];
        const q = { a, c, b };
        const got = bezier(subQuadratic(q, t0, t1), s);
        const want = bezier(q, t0 + s * (t1 - t0));
        return Math.hypot(got.x - want.x, got.y - want.y) < 1e-9;
      }),
    );
  });

  it.each([0.75, 1.125, 1.5, 2.25, 3.75, 6])(
    'R2 a disk of radius %s meshes within the tolerance',
    (r) => {
      const c = { x: 3.3, y: -1.7 };
      const mesh = meshOf([{ kind: 'disk', c, r }]);
      const { bad, decidedInside } = grade(
        mesh,
        (q) => Math.hypot(q.x - c.x, q.y - c.y) <= r,
        around([c], r + 0.5),
      );
      expect(bad).toEqual([]);
      expect(decidedInside).toBeGreaterThan(100);
    },
  );

  it('R3 a butt box and a triangle mesh exactly', () => {
    const a = { x: -3, y: 1 };
    const b = { x: 9, y: 5 };
    const h = 1.2;
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    const u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L };
    const box = (q: Point) => {
      const t = (q.x - a.x) * u.x + (q.y - a.y) * u.y;
      const n = -(q.x - a.x) * u.y + (q.y - a.y) * u.x;
      return t >= 0 && t <= L && Math.abs(n) <= h;
    };
    const stroke = grade(meshOf([{ kind: 'stroke', a, b, h }]), box, around([a, b], 2));
    expect(stroke.bad).toEqual([]);
    expect(stroke.decidedInside).toBeGreaterThan(100);
    const p = [
      { x: 0, y: 0 },
      { x: 7, y: 2 },
      { x: 1, y: 6 },
    ];
    const side = (o: Point, d: Point, q: Point) =>
      (d.x - o.x) * (q.y - o.y) - (d.y - o.y) * (q.x - o.x);
    const tri = (q: Point) =>
      [0, 1, 2].every((i) => side(p[i] as Point, p[(i + 1) % 3] as Point, q) >= 0);
    const polygon = grade(meshOf([{ kind: 'polygon', p }]), tri, around(p, 1));
    expect(polygon.bad).toEqual([]);
    expect(polygon.decidedInside).toBeGreaterThan(100);
    expect(meshOf([{ kind: 'stroke', a, b: a, h }])).toHaveLength(0);
  });

  it("R4 a curved run meshes the union of its normal segments (the gold's own membership)", () => {
    holds(
      fc.property(
        point,
        point,
        point,
        unit,
        unit,
        fc.integer({ min: 400, max: 4000 }).map((n) => n / 1000),
        (a, c, b, u, v, h) => {
          const [t0, t1] = u <= v ? [u, v] : [v, u];
          const B = { x: a.x - 2 * c.x + b.x, y: a.y - 2 * c.y + b.y };
          fc.pre(t1 - t0 > 0.05 && Math.hypot(B.x, B.y) > 1);
          // An exact retrace's stationary point within 1e-6 of a run end is a tie the gold's own root decides.
          const star = -((c.x - a.x) * B.x + (c.y - a.y) * B.y) / (B.x * B.x + B.y * B.y);
          const still = Math.abs((c.x - a.x) * B.y - (c.y - a.y) * B.x) < 1e-9;
          fc.pre(!still || (Math.abs(star - t0) > 1e-6 && Math.abs(star - t1) > 1e-6));
          const path = { a, c, b };
          const mesh = meshOf([{ kind: 'sweep', a, c, b, h, t0, t1 }]);
          const ends = [0, 0.25, 0.5, 0.75, 1].map((s) => bezier(path, t0 + s * (t1 - t0)));
          const { bad } = grade(
            mesh,
            (q) => runContains(path, { t0, t1 }, h, q),
            around(ends, h + 1),
            16,
          );
          return bad.length === 0;
        },
      ),
    );
  });

  it.each([
    // A curvature radius of 5 at the vertex under h = 6: the inner side folds.
    ['fold', { a: { x: 0, y: 0 }, c: { x: 10, y: 20 }, b: { x: 20, y: 0 } }, 6, 0, 1],
    // P runs out to (15, 0) and back: its speed is 0 at t = .5, where the normal flips.
    ['retrace', { a: { x: 0, y: 0 }, c: { x: 30, y: 0 }, b: { x: 0, y: 0 } }, 1.5, 0, 1],
    // A run that turns back past its own end (k3st S10).
    ['turn-back', { a: { x: 0, y: 0 }, c: { x: 40, y: 2 }, b: { x: 0, y: 4 } }, 2, 0.3, 0.8],
  ] as const)('R5 the %s case keeps its ink', (_, path, h, t0, t1) => {
    const prims: Prim[] =
      t0 === 0 && t1 === 1
        ? [{ kind: 'curve', ...path, h }]
        : [{ kind: 'sweep', ...path, h, t0, t1 }];
    const ends = [0, 0.25, 0.5, 0.75, 1].map((s) => bezier(path, t0 + s * (t1 - t0)));
    const { bad, decidedInside } = grade(
      meshOf(prims),
      (q) => runContains(path, { t0, t1 }, h, q),
      around(ends, h + 1),
      64,
    );
    expect(bad).toEqual([]);
    expect(decidedInside).toBeGreaterThan(200);
  });

  it('R6 styles2d subpaths: explicit disks, each curved run its own arc cut, one stroke a width', () => {
    const q = { a: { x: 0, y: 0 }, c: { x: 20, y: 12 }, b: { x: 40, y: 0 } };
    const prims: Prim[] = [
      { kind: 'disk', c: { x: 5, y: 6 }, r: 1.5 },
      { kind: 'sweep', ...q, h: 1.5, t0: 0.2, t1: 0.35 },
      { kind: 'stroke', a: { x: 1, y: 2 }, b: { x: 4, y: 2 }, h: 1.5 },
      { kind: 'stroke', a: { x: 1, y: 2 }, b: { x: 1, y: 2 }, h: 1.5 },
      { kind: 'curve', ...q, h: 2.5 },
      {
        kind: 'polygon',
        p: [
          { x: 0, y: 0 },
          { x: 2, y: 0 },
          { x: 1, y: 2 },
        ],
      },
    ];
    const { fill, strokes } = pathsOf(prims);
    const ring = (points: readonly Point[]): Op[] => [
      ...points.map((v, i): Op => ({ op: i === 0 ? 'moveTo' : 'lineTo', args: [v.x, v.y] })),
      { op: 'closePath', args: [] },
    ];
    const dot = ringOf({ x: 5, y: 6 }, 1.5);
    // Within the tolerance of the circle, every vertex on it.
    expect(dot.length).toBeGreaterThanOrEqual(Math.PI / Math.acos(1 - MESH_TOLERANCE / 1.5));
    for (const v of dot) expect(Math.abs(Math.hypot(v.x - 5, v.y - 6) - 1.5)).toBeLessThan(1e-12);
    expect(fill).toEqual([
      ...ring(dot),
      ...ring([
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 1, y: 2 },
      ]),
    ]);
    expect([...strokes.keys()]).toEqual([3, 5]);
    const cut = subQuadratic(q, 0.2, 0.35);
    expect(strokes.get(3)).toEqual([
      { op: 'moveTo', args: [cut.a.x, cut.a.y] },
      { op: 'quadraticCurveTo', args: [cut.c.x, cut.c.y, cut.b.x, cut.b.y] },
      { op: 'moveTo', args: [1, 2] },
      { op: 'lineTo', args: [4, 2] },
    ]);
    expect(strokes.get(5)).toEqual([
      { op: 'moveTo', args: [0, 0] },
      { op: 'quadraticCurveTo', args: [20, 12, 40, 0] },
    ]);
    // An exact retrace fills the disk at its stationary point, P(.5) = (15, 0), beside its stroked arc.
    const retrace = pathsOf([
      { kind: 'curve', a: { x: 0, y: 0 }, c: { x: 30, y: 0 }, b: { x: 0, y: 0 }, h: 1.5 },
    ]);
    expect(retrace.fill).toEqual(ring(ringOf({ x: 15, y: 0 }, 1.5)));
    expect(pathsOf([{ kind: 'curve', ...q, h: 1.5 }]).fill).toEqual([]);
    // Every filled subpath winds one way, so an overlap never cancels under the nonzero rule.
    const winding = (ops: readonly Op[]) => {
      const points = ops.flatMap((o) =>
        o.op === 'closePath' ? [] : [{ x: o.args[0], y: o.args[1] }],
      );
      return Math.sign(
        points.reduce((s, u, i) => {
          const v = points[(i + 1) % points.length] ?? u;
          return s + u.x * v.y - v.x * u.y;
        }, 0),
      );
    };
    // The second triangle is given clockwise (negative shoelace area): it must come out reversed.
    const crossed = pathsOf([
      {
        kind: 'polygon',
        p: [
          { x: 0, y: 0 },
          { x: 4, y: 0 },
          { x: 0, y: 4 },
        ],
      },
      {
        kind: 'polygon',
        p: [
          { x: 1, y: 1 },
          { x: 5, y: 1 },
          { x: 1, y: -3 },
        ],
      },
      { kind: 'disk', c: { x: 1, y: 1 }, r: 2 },
    ]).fill;
    expect([crossed.slice(0, 4), crossed.slice(4, 8), crossed.slice(8)].map(winding)).toEqual([
      1, 1, 1,
    ]);
  });
  it('R7 a stroke meshes as its four butt-box corners; an empty polygon and a disk of radius ≤ 0 mesh nothing', () => {
    const [a, b, h] = [{ x: -3, y: 1 }, { x: 9, y: 5 }, 1.2];
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    const n = { x: (-(b.y - a.y) / L) * h, y: ((b.x - a.x) / L) * h };
    const corners = [
      { x: a.x + n.x, y: a.y + n.y },
      { x: b.x + n.x, y: b.y + n.y },
      { x: b.x - n.x, y: b.y - n.y },
      { x: a.x - n.x, y: a.y - n.y },
    ];
    const mesh = [...meshOf([{ kind: 'stroke', a, b, h }])];
    const vertices = Array.from({ length: mesh.length / 2 }, (_, i) => ({
      x: mesh[2 * i] ?? NaN,
      y: mesh[2 * i + 1] ?? NaN,
    }));
    expect(vertices).toHaveLength(6);
    for (const v of vertices)
      expect(Math.min(...corners.map((c) => Math.hypot(c.x - v.x, c.y - v.y)))).toBeLessThan(1e-5);
    for (const c of corners)
      expect(Math.min(...vertices.map((v) => Math.hypot(c.x - v.x, c.y - v.y)))).toBeLessThan(1e-5);
    expect(ringOf({ x: 1, y: 1 }, 0)).toEqual([]);
    expect(ringOf({ x: 1, y: 1 }, -2)).toEqual([]);
    expect(meshOf([{ kind: 'polygon', p: [] }])).toHaveLength(0);
    expect(meshOf([{ kind: 'disk', c: { x: 1, y: 1 }, r: 0 }])).toHaveLength(0);
  });

  it("R8 styles2d subpaths: a retrace's disk only on a run holding its turn; one winding off the origin; a vertical stroke", () => {
    // P runs from (1, 2) out along (2, 1) and back to (3, 3): its speed vanishes at t = 5/9.
    const q = { a: { x: 1, y: 2 }, c: { x: 11, y: 7 }, b: { x: 3, y: 3 } };
    const ring = (points: readonly Point[]): Op[] => [
      ...points.map((v, i): Op => ({ op: i === 0 ? 'moveTo' : 'lineTo', args: [v.x, v.y] })),
      { op: 'closePath', args: [] },
    ];
    // t* = −(A·B)/|B|² = 225/405, rounded once as 5/9 is: the disk sits at P(5/9) exactly.
    const disk = ring(ringOf(bezier(q, 5 / 9), 1.5));
    const fillOf = (t0: number, t1: number) =>
      pathsOf([{ kind: 'sweep', ...q, h: 1.5, t0, t1 }]).fill;
    expect(fillOf(0.5, 0.6)).toEqual(disk);
    expect(pathsOf([{ kind: 'curve', ...q, h: 1.5 }]).fill).toEqual(disk);
    expect([fillOf(0.6, 0.9), fillOf(0.2, 0.5)]).toEqual([[], []]);
    // A clockwise triangle away from the origin comes out reversed; a counter-clockwise one as given.
    const cw = [
      { x: 10, y: 10 },
      { x: 10, y: 14 },
      { x: 14, y: 10 },
    ];
    expect(pathsOf([{ kind: 'polygon', p: cw }]).fill).toEqual(ring([...cw].reverse()));
    const ccw = [...cw].reverse();
    expect(pathsOf([{ kind: 'polygon', p: ccw }]).fill).toEqual(ring(ccw));
    expect(pathsOf([{ kind: 'polygon', p: [] }]).fill).toEqual([]);
    expect(pathsOf([{ kind: 'disk', c: { x: 3, y: 3 }, r: 0 }]).fill).toEqual([]);
    expect(
      pathsOf([{ kind: 'stroke', a: { x: 4, y: 1 }, b: { x: 4, y: 9 }, h: 1 }]).strokes.get(2),
    ).toEqual([
      { op: 'moveTo', args: [4, 1] },
      { op: 'lineTo', args: [4, 9] },
    ]);
  });
});
