// `src/network/pattern.ts` against k3st's gold (`tools/layout-budget/styles.mjs`, its own arc length): Y1's runs and
// disks, Y2's bars, and the region clause (`.agent/contracts/g4.md` `### Line styles`): a region drops pieces, and
// never moves, cuts or re-phases one.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { DocumentKind } from '../src/network/asset';
import { shaftPieces, strikeAxes, type Region } from '../src/network/pattern';
import { lineShape } from '../src/network/strokes';
import {
  dashRuns,
  dotCentres,
  pointAt,
  runContains,
  strikeBars,
} from '../tools/layout-budget/styles.mjs';
import { holds } from './support/property';

interface Point {
  x: number;
  y: number;
}
interface Run {
  a: Point;
  c: Point | null;
  b: Point;
}
type Args = [number, number, number, number, number, number];

const EVERYWHERE: Region = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };

const shapeOf = (args: Args): Float64Array => {
  const out = new Float64Array(10);
  if (!lineShape(...args, out)) throw new Error('no line between coincident points');
  return out;
};
const pathOf = (s: Float64Array) => ({
  a: { x: s[0] ?? NaN, y: s[1] ?? NaN },
  b: { x: s[2] ?? NaN, y: s[3] ?? NaN },
  c: Number.isNaN(s[4]) ? null : { x: s[4] ?? NaN, y: s[5] ?? NaN },
});
const pieces = (shape: Float64Array, kind: DocumentKind, region = EVERYWHERE) => {
  const runs: Run[] = [];
  const dots: Point[] = [];
  shaftPieces(shape, kind, region, {
    run: (ax, ay, cx, cy, bx, by) =>
      runs.push({
        a: { x: ax, y: ay },
        c: Number.isNaN(cx) ? null : { x: cx, y: cy },
        b: { x: bx, y: by },
      }),
    dot: (x, y) => dots.push({ x, y }),
  });
  return { runs, dots };
};
const apart = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);

/** Integers scaled, so a draw spreads evenly over its range. */
const coordinate = fc.integer({ min: -250_000, max: 250_000 }).map((n) => n / 100);
const near = fc.integer({ min: -3000, max: 3000 }).map((n) => n / 100);
const rim = fc.constantFrom(6, 10);
const bent = fc.integer({ min: -25, max: 25 }).map((n) => n / 2);
const long = fc.tuple(coordinate, coordinate, coordinate, coordinate, rim, bent);
/** Ends within 30 px: short, folded and retracing shafts. */
const short = fc
  .tuple(coordinate, coordinate, near, near, rim, bent)
  .map(([x, y, dx, dy, r, b]): Args => [x, y, x + dx, y + dy, r, b]);
const lines = fc
  .oneof({ weight: 3, arbitrary: long }, { weight: 2, arbitrary: short })
  .filter(([ax, ay, bx, by]) => Math.hypot(bx - ax, by - ay) > 0);
/** An exact retrace (|a − b| = rim), a shaft of no length, exact ties at a dot and at a run's end. */
const edges: Args[] = [
  [0, 0, 6, 0, 6, 3],
  [10, 10, 10, 16, 6, -0.5],
  [0, 0, 6, 0, 6, 0],
  [0, 0, 110, 0, 6, 0],
  [0, 0, 106, 0, 6, 0],
  [3, 0, 3, 116, 10, 0],
  [0, 0, 2, 0, 6, 12],
  [0, 0, 1000, 0, 6, 0.5],
];
const eachLine = (check: (shape: Float64Array) => void) => {
  holds(fc.property(lines, (args) => check(shapeOf(args))));
  for (const args of edges) check(shapeOf(args));
};

describe('pattern', () => {
  it("P1 an implementation shaft is the gold's runs, each on its own stretch of the centreline", () => {
    eachLine((shape) => {
      const p = pathOf(shape);
      const gold = dashRuns(p, 1);
      const { runs, dots } = pieces(shape, 'implementation');
      expect(dots).toEqual([]);
      expect(runs.length).toBe(gold.length);
      for (const [k, run] of runs.entries()) {
        const g = gold[k];
        if (g === undefined) throw new Error('no gold run');
        expect(apart(run.a, pointAt(p, g.t0))).toBeLessThan(5e-3);
        expect(apart(run.b, pointAt(p, g.t1))).toBeLessThan(5e-3);
        // Its inside lies on P between its ends: P's own points, never a chord's.
        const middle = pointAt(run, 0.5);
        expect(runContains(p, { t0: g.t0 - 1e-6, t1: g.t1 + 1e-6 }, 1e-6, middle)).toBe(true);
      }
    });
  });

  it("P2 a supporting shaft is the gold's disks, the one on the tip included", () => {
    eachLine((shape) => {
      const gold = dotCentres(pathOf(shape), 1);
      const { runs, dots } = pieces(shape, 'supporting');
      expect(runs).toEqual([]);
      expect(dots.length).toBe(gold.length);
      for (const [k, dot] of dots.entries())
        expect(apart(dot, gold[k]?.c ?? { x: NaN, y: NaN })).toBeLessThan(5e-3);
    });
    expect(pieces(shapeOf([0, 0, 106, 0, 6, 0]), 'supporting').dots.at(-1)).toEqual({
      x: 100,
      y: 0,
    });
    expect(pieces(shapeOf([0, 0, 6, 0, 6, 0]), 'supporting').dots).toEqual([{ x: 0, y: 0 }]);
  });

  it('P3 a recommendation shaft is one whole run', () => {
    eachLine((shape) => {
      const { a, b, c } = pathOf(shape);
      expect(pieces(shape, 'recommendation')).toEqual({ runs: [{ a, b, c }], dots: [] });
    });
  });

  it("P4 a strike's axes are the gold's bars", () => {
    const out = new Float64Array(8);
    holds(
      fc.property(lines, (args) => {
        const shape = shapeOf(args);
        strikeAxes(shape, out);
        const axis = Math.hypot(args[2] - args[0], args[3] - args[1]);
        const gold = strikeBars(pathOf(shape), 1.5, 1, {
          x: (args[2] - args[0]) / axis,
          y: (args[3] - args[1]) / axis,
        }).bars;
        for (const [i, bar] of gold.entries()) {
          const end = (m: number, n: number): Point => ({
            x: ((bar[m]?.x ?? NaN) + (bar[n]?.x ?? NaN)) / 2,
            y: ((bar[m]?.y ?? NaN) + (bar[n]?.y ?? NaN)) / 2,
          });
          const ours = [0, 2].map((j) => ({
            x: out[4 * i + j] ?? NaN,
            y: out[4 * i + j + 1] ?? NaN,
          })) as [Point, Point];
          expect(apart(ours[0], end(0, 3))).toBeLessThan(1e-6);
          expect(apart(ours[1], end(1, 2))).toBeLessThan(1e-6);
        }
      }),
    );
  });

  it('P5 a region drops pieces it does not meet and keeps every other one unmoved', () => {
    const window = fc
      .tuple(
        coordinate,
        coordinate,
        fc.integer({ min: 1, max: 900 }),
        fc.integer({ min: 1, max: 900 }),
      )
      .map(([left, top, w, h]): Region => ({ left, top, right: left + w, bottom: top + h }));
    let kept = 0;
    let dropped = 0;
    const check = (args: Args, region: Region) => {
      const shape = shapeOf(args);
      const holdsPoint = (q: Point) =>
        q.x >= region.left && q.x <= region.right && q.y >= region.top && q.y <= region.bottom;
      for (const kind of ['implementation', 'supporting', 'recommendation'] as const) {
        const all = pieces(shape, kind);
        const some = pieces(shape, kind, region);
        const key = (v: unknown) =>
          JSON.stringify(v, (_, x: unknown) => (typeof x === 'number' ? Math.round(x * 500) : x));
        const whole = new Set([...all.runs, ...all.dots].map(key));
        // The interpolation's knots move with the region, by far less than the rounding here except on its edge.
        const strays = [...some.runs, ...some.dots].filter((v) => !whole.has(key(v)));
        for (const stray of strays) {
          const at = 'a' in stray ? stray.a : stray;
          const twin = [...all.runs.map((r) => r.a), ...all.dots].some((q) => apart(q, at) < 5e-3);
          expect(twin).toBe(true);
        }
        const starts = [...some.runs.map((r) => r.a), ...some.dots];
        for (const run of all.runs)
          if ([0, 0.25, 0.5, 0.75, 1].some((t) => holdsPoint(pointAt(run, t)))) {
            kept += 1;
            expect(starts.some((q) => apart(q, run.a) < 5e-3)).toBe(true);
          }
        for (const dot of all.dots)
          if (holdsPoint(dot)) {
            kept += 1;
            expect(starts.some((q) => apart(q, dot) < 5e-3)).toBe(true);
          }
        dropped += all.runs.length + all.dots.length - some.runs.length - some.dots.length;
      }
    };
    // Windows centred on the line's own ends and middle meet it far more often than free ones.
    holds(
      fc.property(lines, window, fc.constantFrom(0, 1, 2), (args, free, where) => {
        const x = where === 0 ? args[0] : where === 1 ? args[2] : (args[0] + args[2]) / 2;
        const y = where === 0 ? args[1] : where === 1 ? args[3] : (args[1] + args[3]) / 2;
        const w = free.right - free.left;
        const h = free.bottom - free.top;
        check(args, { left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 });
        check(args, free);
      }),
    );
    expect(kept).toBeGreaterThan(1000);
    expect(dropped).toBeGreaterThan(1000);
  });
});
