import fc from 'fast-check';
import { expect, it } from 'vitest';
import { meshLine } from '../src/network/gl/mesh';
import {
  dpr,
  idealShape,
  strokeEdges,
  meshStrokes,
  type StrokeArgs,
} from './support/network-stroke-cases';
import {
  at,
  capFault,
  innerFault,
  outerFault,
  proxy,
  shaft,
} from './support/network-stroke-oracle';
import { hull, type Point } from './support/network-stroke-polygons';
import { holds } from './support/property';

const eachMesh = (check: (shape: Float64Array, ratio: number) => void): void => {
  holds(fc.property(meshStrokes, dpr, (args, ratio) => check(idealShape(args), ratio)));
  for (const [args, ratio] of strokeEdges) check(idealShape(args), ratio);
};

const prefix = Float32Array.of(-0, 42, -8.125, 0.5, 2 ** -19, -32);

function triangles(shape: Float64Array, ratio: number) {
  const out = { xy: new Float32Array(0), used: 0 };
  meshLine(shape, ratio, out);
  return shaft(out.xy, 0, out.used);
}

it('R5 appends finite whole triangles, preserves the prefix on growth, and ends with the original head', () => {
  eachMesh((shape, ratio) => {
    const xy = new Float32Array(7);
    xy.set(prefix);
    const out = { xy, used: prefix.length };
    meshLine(shape, ratio, out);
    expect(out.xy).toBeInstanceOf(Float32Array);
    expect(out.xy.length).toBeGreaterThan(xy.length);
    expect(out.used).toBeLessThanOrEqual(out.xy.length);
    expect(out.xy.slice(0, prefix.length)).toEqual(prefix);
    expect(xy.slice(0, prefix.length)).toEqual(prefix);
    expect(out.used - prefix.length).toBeGreaterThanOrEqual(6);
    expect((out.used - prefix.length) % 6).toBe(0);
    expect(out.xy.subarray(prefix.length, out.used).every(Number.isFinite)).toBe(true);
    const head = [at(out.xy, out.used - 6), at(out.xy, out.used - 4), at(out.xy, out.used - 2)];
    for (const i of [2, 6, 8]) {
      const [x, y] = at(shape, i).map(Math.fround);
      const index = head.findIndex(([a, b]) => a === x && b === y);
      expect(index, 'unmatched head vertex ' + String(i)).toBeGreaterThanOrEqual(0);
      head.splice(index, 1);
    }
    // A second append sees exactly the already-emitted prefix, including the first head.
    const old = out.xy.slice(0, out.used);
    meshLine(shape, ratio, out);
    expect(out.xy.slice(0, old.length)).toEqual(old);
    expect(out.used - old.length).toBeGreaterThanOrEqual(6);
    expect((out.used - old.length) % 6).toBe(0);
  });
});

it('R5 a zero-length straight shaft appends the six head scalars alone', () => {
  holds(
    fc.property(
      fc.integer({ min: -4980, max: 4980 }),
      fc.integer({ min: 1, max: 20 }),
      dpr,
      (x, r, ratio) => {
        const out = { xy: prefix.slice(), used: prefix.length };
        meshLine(idealShape([x, 0, x + r, 0, r, 0]), ratio, out);
        expect(out.used).toBe(prefix.length + 6);
      },
    ),
  );
});

it('R6 U1 caps: shaft triangles do not extend a butt cap beyond 0.25 device px', () => {
  eachMesh((shape, ratio) => {
    expect(capFault(shape, triangles(shape, ratio), ratio)).toBeUndefined();
  });
});

it('R7 U2 outer: every shaft triangle is inside the dilated ideal', () => {
  eachMesh((shape, ratio) => {
    expect(outerFault(shape, triangles(shape, ratio), ratio)).toBeUndefined();
  });
});

const gradeInner = (shape: Float64Array, ratio: number): void => {
  expect(innerFault(shape, triangles(shape, ratio), ratio)).toBeUndefined();
};

it('R8 U2 inner: generated meshes cover the eroded ideal', () => {
  holds(fc.property(meshStrokes, dpr, (args, ratio) => gradeInner(idealShape(args), ratio)));
}, 20_000);

it('R8 U2 inner: folded, retraced and empty shafts keep their contracted coverage', () => {
  for (const [args, ratio] of strokeEdges) gradeInner(idealShape(args), ratio);
  // Shrunk witness: overlapping shaft triangles share a seam near the end.
  gradeInner(idealShape([0, 0, 0, Number.MIN_VALUE, 1, -5]), 1);
});

const straight: StrokeArgs = [1, 0, 25, 0, 4, 0];
const slab = (a: number, b: number) => {
  const p: Point = [a, -0.75];
  const q: Point = [a, 0.75];
  const r: Point = [b, -0.75];
  const s: Point = [b, 0.75];
  return [hull([p, q, r]), hull([q, r, s])];
};

it('R9 U1 caps names an axial 0.35-device-px extension at either end', () => {
  const shape = idealShape(straight);
  expect(capFault(shape, triangles(shape, 3), 3)).toBeUndefined();
  expect(capFault(shape, slab(1, 21), 3)).toBeUndefined();
  expect(capFault(shape, slab(1 - 0.35 / 3, 21), 3)).toBe('U1 caps: start');
  expect(capFault(shape, slab(1, 21 + 0.35 / 3), 3)).toBe('U1 caps: end');
});

it('R9 U2 inner refuses one removed interior sliver triangle', () => {
  const shape = idealShape(straight);
  expect(innerFault(shape, triangles(shape, 3), 3)).toBeUndefined();
  const clean = [...slab(1, 10), ...slab(10, 10.017), ...slab(10.017, 21)];
  expect(innerFault(shape, clean, 3)).toBeUndefined();
  const broken = clean.filter((_, i) => i !== 2);
  expect(outerFault(shape, broken, 3)).toBeUndefined();
  expect(innerFault(shape, broken, 3)).toMatch(/^U2 inner:/);
});

it('R9 U2 outer refuses a curve shifted 0.3 device px along the apex normal', () => {
  const shape = idealShape([0, 0, 25, 0, 5, 0.5]);
  expect(outerFault(shape, triangles(shape, 3), 3)).toBeUndefined();
  const clean = proxy(shape);
  expect(outerFault(shape, clean, 3)).toBeUndefined();
  const shifted = clean.map((tri) => hull(tri.points.map(([x, y]) => [x, y + 0.3 / 3])));
  expect(outerFault(shape, shifted, 3)).toMatch(/^U2 outer:/);
});
