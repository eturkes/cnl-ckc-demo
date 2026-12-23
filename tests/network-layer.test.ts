// `src/network/gl/layer.ts` + `mesh.ts` `meshRun`: what one layer's mesh paints, read point by point against k3st's gold
// (`tools/layout-budget/styles.mjs`, its own arc length), and the build policy of `.agent/contracts/g4.md` `### Styled
// generation` (region, pad, pooled buffers, 64 MiB).
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { DocumentKind, NetworkScene } from '../src/network/asset';
import { layerMesher, type LayerMesh, type Range } from '../src/network/gl/layer';
import { MeshFull, meshRun, reserve, type MeshBuffer } from '../src/network/gl/mesh';
import type { Region } from '../src/network/pattern';
import { lineShape } from '../src/network/strokes';
import { DOCUMENT_KINDS, modelOf, stateOf, stillShape, type LayerShape } from '../src/network/view';
import { dashRuns, dotCentres, runContains, strikeBars } from '../tools/layout-budget/styles.mjs';
import { scene } from './support/network-scene';
import { holds } from './support/property';

interface Point {
  x: number;
  y: number;
}
interface LineSpec {
  source: number;
  target: number;
  kind: DocumentKind;
  superseded: boolean;
}

const base = scene();
const every = new Set(DOCUMENT_KINDS);
/** A full view of `places` (dot 0 an anchor) and `lines`, the lines of `lit` highlighted. */
const shapeOf = (
  places: readonly Point[],
  lines: readonly LineSpec[],
  lit: ReadonlySet<number>,
  zoom: number,
): LayerShape => {
  const id = (i: number) => (i === 0 ? 'acute-pain' : `n${String(i)}`);
  const template = base.layout.nodes[1];
  const line = base.network.lines[0];
  if (template === undefined || line === undefined) throw new Error('no template');
  const made: NetworkScene = {
    network: {
      ...base.network,
      concepts: places.map((_, i) => ({ id: id(i), label: id(i), class: null })),
      lines: lines.map((l, i) => ({
        ...line,
        ...{ id: `l${String(i)}`, source: id(l.source), target: id(l.target) },
        ...{ kind: l.kind, superseded: l.superseded },
      })),
    },
    layout: {
      ...base.layout,
      nodes: places.map((p, i) => ({ ...template, ...p, id: id(i) })),
      blocks: [],
    },
  };
  return stillShape(stateOf({ kind: 'full', scene: made }, modelOf(made), every), lit, zoom);
};

const cross = (o: Point, a: Point, b: Point) =>
  (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const inPolygon = (ring: readonly Point[], q: Point): boolean => {
  const signs = ring.map((a, i) => cross(a, ring[(i + 1) % ring.length] as Point, q));
  return signs.every((s) => s >= -1e-9) || signs.every((s) => s <= 1e-9);
};
const apart = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
const vertex = ({ xy }: MeshBuffer, i: number): Point => ({
  x: xy[2 * i] ?? NaN,
  y: xy[2 * i + 1] ?? NaN,
});

/** Whether a stretch of the mesh paints `q`. */
const paints = (
  mesh: LayerMesh,
  { triangles, disks }: { triangles?: Range; disks: Range },
  q: Point,
): boolean => {
  for (
    let i = triangles?.first ?? 0;
    i < (triangles ? triangles.first + triangles.count : 0);
    i += 3
  )
    if (
      inPolygon(
        [0, 1, 2].map((k) => vertex(mesh.triangles, i + k)),
        q,
      )
    )
      return true;
  for (let i = disks.first; i < disks.first + disks.count; i += 1) {
    const [x, y, r] = mesh.disks.xy.subarray(3 * i, 3 * i + 3);
    if (Math.hypot(q.x - (x ?? NaN), q.y - (y ?? NaN)) <= (r ?? NaN)) return true;
  }
  return false;
};

/** The contract's ink of one line, in the shape's own coordinates. */
const goldOf = (shape: LayerShape, k: number, h: number): ((q: Point) => boolean) => {
  const l = shape.model.lines[shape.lines[k] ?? -1];
  if (l === undefined) throw new Error('no line');
  const at = (i: number): Point => ({
    x: (shape.x[i] ?? NaN) * shape.scale,
    y: (shape.y[i] ?? NaN) * shape.scale,
  });
  const [a, b] = [at(l.source), at(l.target)];
  const s = new Float64Array(10);
  if (
    !lineShape(
      a.x,
      a.y,
      b.x,
      b.y,
      (shape.model.radius[l.target] ?? NaN) + 1,
      shape.bend[k] ?? NaN,
      s,
    )
  )
    return () => false;
  const point = (i: number): Point => ({ x: s[i] ?? NaN, y: s[i + 1] ?? NaN });
  const p = { a: point(0), b: point(2), c: Number.isNaN(s[4]) ? null : point(4) };
  const long = apart(p.a, p.b) > 0 || p.c !== null;
  const runs =
    l.kind === 'implementation'
      ? dashRuns(p, 1)
      : l.kind === 'recommendation' && long
        ? [{ t0: 0, t1: 1 }]
        : [];
  const dots = l.kind === 'supporting' ? dotCentres(p, 1) : [];
  const length = apart(a, b);
  const bars = l.superseded
    ? strikeBars(p, 2 * h, 1, { x: (b.x - a.x) / length, y: (b.y - a.y) / length }).bars
    : [];
  return (q) =>
    runs.some((run) => runContains(p, run, h, q)) ||
    dots.some(({ c }) => apart(c, q) <= h) ||
    bars.some((ring) => inPolygon(ring, q)) ||
    inPolygon([point(2), point(6), point(8)], q);
};

/** `q` and 16 points around it, `reach` and half of it out. */
const around = (q: Point, reach: number): Point[] => [
  q,
  ...Array.from({ length: 16 }, (_, k) => ({
    x: q.x + (k % 2 === 0 ? reach : reach / 2) * Math.cos((k * Math.PI) / 8),
    y: q.y + (k % 2 === 0 ? reach : reach / 2) * Math.sin((k * Math.PI) / 8),
  })),
];

const coordinate = fc.integer({ min: -9000, max: 9000 }).map((n) => n / 10);
const place = fc.record({ x: coordinate, y: coordinate });
const spec = fc.record({
  source: fc.constantFrom(0, 1, 2),
  target: fc.constantFrom(0, 1, 2),
  kind: fc.constantFrom<DocumentKind>(...DOCUMENT_KINDS),
  superseded: fc.boolean(),
});
const world = fc.record({
  places: fc.tuple(place, place, place),
  lines: fc
    .array(
      spec.filter((l) => l.source !== l.target),
      { minLength: 1, maxLength: 8 },
    )
    .map((all) => all.map((l) => ({ ...l }))),
  lit: fc.uniqueArray(fc.integer({ min: 0, max: 7 }), { maxLength: 4 }),
  zoom: fc.constantFrom(0.05, 0.3, 0.75, 1),
  dpr: fc.constantFrom(1, 1.5, 2, 3),
});
const whole: Region = { left: -1e5, top: -1e5, right: 1e5, bottom: 1e5 };

/** Points of a layer worth asking about: on and beside its lines, inside `view`. */
const probes = (shape: LayerShape, view: Region, seed: number): Point[] => {
  let state = seed;
  const next = () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
  const out: Point[] = [];
  const s = new Float64Array(10);
  for (const [k, i] of shape.lines.entries()) {
    const l = shape.model.lines[i];
    if (l === undefined) continue;
    const x = (n: number) => (shape.x[n] ?? NaN) * shape.scale;
    const y = (n: number) => (shape.y[n] ?? NaN) * shape.scale;
    const rim = (shape.model.radius[l.target] ?? NaN) + 1;
    if (
      !lineShape(x(l.source), y(l.source), x(l.target), y(l.target), rim, shape.bend[k] ?? NaN, s)
    )
      continue;
    const [ax, ay, bx, by, cx, cy] = s as unknown as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    for (let n = 0; n < 24; n += 1) {
      const t = n < 4 ? 1 - next() * 0.02 : n < 8 ? 0.5 + (next() - 0.5) * 0.02 : next();
      const p = Number.isNaN(cx)
        ? { x: ax + (bx - ax) * t, y: ay + (by - ay) * t }
        : {
            x: (1 - t) ** 2 * ax + 2 * t * (1 - t) * cx + t * t * bx,
            y: (1 - t) ** 2 * ay + 2 * t * (1 - t) * cy + t * t * by,
          };
      out.push({ x: p.x + (next() - 0.5) * 6, y: p.y + (next() - 0.5) * 6 });
    }
  }
  return out.filter(
    (q) => q.x >= view.left && q.x <= view.right && q.y >= view.top && q.y <= view.bottom,
  );
};

describe('layer', () => {
  it("L1 each strand paints the gold's ink of its own lines at its own width, within 0.25 device px", () => {
    let painted = 0;
    let clear = 0;
    holds(
      fc.property(
        world,
        fc.integer({ min: 1, max: 1e6 }),
        ({ places, lines, lit, zoom, dpr }, seed) => {
          const shape = shapeOf(places, lines, new Set(lit), zoom);
          const centre = places[seed % 3] ?? { x: 0, y: 0 };
          const [x, y] = [centre.x * zoom, centre.y * zoom];
          const view = { left: x - 150, top: y - 200, right: x + 225, bottom: y + 250 };
          const mesh = layerMesher()(shape, dpr, view);
          expect(mesh.strands.length).toBe(2);
          for (const [n, strand] of shape.strands.entries()) {
            const golds = strand.members.map((k) => goldOf(shape, k, n === 0 ? 0.75 : 1.25));
            const inked = (q: Point) => golds.some((gold) => gold(q));
            const range = mesh.strands[n];
            if (range === undefined) throw new Error('no strand');
            for (const q of probes(shape, view, seed)) {
              const ring = around(q, 0.27 / dpr);
              if (ring.every(inked)) {
                painted += 1;
                expect(
                  paints(mesh, range, q),
                  `unpainted ink at ${String(q.x)},${String(q.y)}`,
                ).toBe(true);
              } else if (!ring.some(inked)) {
                clear += 1;
                expect(paints(mesh, range, q), `stray ink at ${String(q.x)},${String(q.y)}`).toBe(
                  false,
                );
              }
            }
          }
        },
      ),
    );
    expect(painted).toBeGreaterThan(500);
    expect(clear).toBeGreaterThan(500);
  }, 60_000);

  it('L2 the ranges cut both buffers strand after strand, then the dots at their own places and radii', () => {
    holds(
      fc.property(world, ({ places, lines, lit, zoom, dpr }) => {
        const shape = shapeOf(places, lines, new Set(lit), zoom);
        const mesh = layerMesher()(shape, dpr, whole);
        let triangle = 0;
        let disk = 0;
        for (const [n, { triangles, disks }] of mesh.strands.entries()) {
          expect(triangles.first).toBe(triangle);
          expect(disks.first).toBe(disk);
          expect(triangles.count % 3).toBe(0);
          triangle += triangles.count;
          disk += disks.count;
          for (let i = disks.first; i < disk; i += 1)
            expect(mesh.disks.xy[3 * i + 2]).toBe(n === 0 ? 0.75 : 1.25);
        }
        expect(mesh.triangles.used).toBe(2 * triangle);
        expect(mesh.dots.map(({ count }) => count)).toEqual(
          shape.dots.map(({ nodes }) => nodes.length),
        );
        for (const [n, { nodes }] of shape.dots.entries())
          for (const [k, i] of nodes.entries()) {
            const at = 3 * ((mesh.dots[n]?.first ?? NaN) + k);
            expect([...mesh.disks.xy.subarray(at, at + 3)]).toEqual([
              Math.fround((shape.x[i] ?? NaN) * zoom),
              Math.fround((shape.y[i] ?? NaN) * zoom),
              i === 0 ? 9 : 5,
            ]);
          }
        expect(mesh.disks.used).toBe(
          3 * (disk + shape.dots.reduce((sum, d) => sum + d.nodes.length, 0)),
        );
      }),
    );
  });

  it('L3 a mesh holds 48 px round a new view and half a view round a pan; one that holds all is kept for every view', () => {
    // 4,000 px of dots along a row: a mesh's own disks tell which stretch it was built for.
    const row = shapeOf(
      [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
      ],
      [{ source: 0, target: 1, kind: 'supporting', superseded: false }],
      new Set(),
      1,
    );
    const at = (left: number): Region => ({ left, top: -100, right: left + 400, bottom: 100 });
    const span = (mesh: LayerMesh) => {
      const { first, count } = mesh.strands[0]?.disks ?? { first: 0, count: 0 };
      return [mesh.disks.xy[3 * first] ?? NaN, mesh.disks.xy[3 * (first + count - 1)] ?? NaN];
    };
    const meshOf = layerMesher();
    const first = meshOf(row, 2, at(1000));
    const [from, to] = span(first);
    expect(from).toBeGreaterThan(1000 - 48 - 4);
    expect(from).toBeLessThanOrEqual(1000 - 44);
    expect(to).toBeLessThan(1400 + 48 + 4);
    expect(to).toBeGreaterThanOrEqual(1400 + 44);
    expect(meshOf(row, 2, at(1048))).toBe(first);
    expect(meshOf(row, 2, at(952))).toBe(first);
    const panned = meshOf(row, 2, at(1049));
    expect(panned).not.toBe(first);
    expect(span(panned)[0]).toBeLessThanOrEqual(1049 - 196);
    expect(span(panned)[0]).toBeGreaterThan(1049 - 204);
    expect(span(panned)[1]).toBeGreaterThanOrEqual(1449 + 196);
    expect(meshOf(row, 2, at(1249))).toBe(panned);
    expect(meshOf(row, 3, at(1249))).not.toBe(panned);
    // The same line a tenth as long: the pad round this view holds all of it, wherever the view goes.
    const small = { ...row, scale: 0.05 };
    const all = meshOf(small, 2, at(0));
    expect(span(all)).toEqual([0, 192]);
    expect(meshOf(small, 2, at(5000))).toBe(all);
    expect(meshOf({ ...small }, 2, at(0))).not.toBe(all);
  });

  it('L4 a layer past 64 MiB is built for the viewport alone, and one still past it is refused', () => {
    // Rows of 2,500 disks: 700 of them (21 M scalars) pass the disk buffer's 4 Mi scalars, 100 stay under it.
    const rows = (inside: number, outside: number) => {
      const places = [
        { x: 0, y: 0 },
        ...Array.from({ length: 2 * (inside + outside) }, (_, i) => ({
          x: i % 2 === 0 ? 0 : 10_000,
          // Beyond the view's bottom by 10 to 40 px: inside the pad alone.
          y: i < 2 * inside ? 0 : 110 + ((i >> 1) % 30),
        })),
      ];
      const lines = Array.from({ length: inside + outside }, (_, i) => ({
        ...{ source: 2 * i + 1, target: 2 * i + 2, superseded: false },
        kind: 'supporting' as const,
      }));
      return shapeOf(places, lines, new Set(), 1);
    };
    const view = { left: 0, top: -100, right: 10_000, bottom: 100 };
    const meshOf = layerMesher();
    const crowded = rows(100, 600);
    const mesh = meshOf(crowded, 1, view);
    expect(mesh.strands[0]?.disks.count).toBe(100 * 2499);
    expect(meshOf(crowded, 1, view)).toBe(mesh);
    expect(() => meshOf(rows(700, 0), 1, view)).toThrow(MeshFull);
    // The refusal leaves the pool usable.
    expect(meshOf(rows(1, 0), 1, view).strands[0]?.disks.count).toBe(2499);
  }, 30_000);

  it('L5 a buffer grows by copy, doubling, up to its limit', () => {
    const out: MeshBuffer = { xy: Float32Array.of(1, 2, 3), used: 3, limit: 5000 };
    expect([...reserve(out, 6).subarray(0, 3)]).toEqual([1, 2, 3]);
    expect(out.xy.length).toBe(1024);
    out.used = 1020;
    expect(reserve(out, 4)).toBe(out.xy);
    expect(reserve(out, 5).length).toBe(2048);
    out.used = 2048;
    expect(reserve(out, 6).length).toBe(4096);
    out.used = 4094;
    expect(reserve(out, 6).length).toBe(5000);
    out.used = 4995;
    expect(() => reserve(out, 6)).toThrow(MeshFull);
    expect(out.used).toBe(4995);
  });

  it('L6 a run of a retrace paints the ray it covers, out to its farthest point, and no more', () => {
    // Out along +y from (0, 0) to the turnaround at 15 and back: control at (0, 30).
    const out: MeshBuffer = { xy: new Float32Array(0), used: 0 };
    meshRun(out, 1, 1.25, true, 0, 0, 0, 30, 0, 0);
    const corners = Array.from({ length: out.used / 2 }, (_, i) => vertex(out, i));
    expect(Math.max(...corners.map((q) => q.y))).toBeCloseTo(15, 5);
    expect(Math.min(...corners.map((q) => q.y))).toBeCloseTo(0, 5);
    expect(new Set(corners.map((q) => Math.abs(q.x)))).toEqual(new Set([1.25]));
    // A run short of the turnaround covers its own stretch alone.
    out.used = 0;
    meshRun(out, 1, 0.75, true, 0, 2, 0, 5, 0, 8);
    const short = Array.from({ length: out.used / 2 }, (_, i) => vertex(out, i).y);
    expect([Math.min(...short), Math.max(...short)]).toEqual([2, 8]);
  });
});
