import fc from 'fast-check';

export const coord = fc.double({ min: -5000, max: 5000, noNaN: true });
export const rim = fc.oneof(fc.constantFrom(1, 20), fc.double({ min: 1, max: 20, noNaN: true }));
export const dpr = fc.oneof(
  fc.constantFrom(1, 1.25, 1.5, 2, 2.75, 3),
  fc.double({ min: 1, max: 3, noNaN: true }),
);
export const bent = fc
  .tuple(fc.integer({ min: 1, max: 32 }), fc.nat(), fc.boolean())
  .map(([n, slot, reverse]) => ((slot % n) - (n - 1) / 2) * (reverse ? -1 : 1));

export type StrokeArgs = readonly [
  ax: number,
  ay: number,
  bx: number,
  by: number,
  rim: number,
  bent: number,
];

const points = fc.tuple(coord, coord, coord, coord, rim, bent);
const relative = fc
  .tuple(
    fc.integer({ min: -4900, max: 4900 }),
    fc.integer({ min: -4900, max: 4900 }),
    fc.integer({ min: 1, max: 20 }),
    fc.constantFrom(-0.5, 0, 0.0625, 1, 20),
    fc.constantFrom(0, 1, 2, 3),
    bent,
  )
  .map(([x, y, r, delta, heading, bend]): StrokeArgs => {
    const len = r + delta;
    const sign = heading < 2 ? 1 : -1;
    return heading % 2 === 0
      ? [x, y, x + sign * len, y, r, bend]
      : [x, y, x, y + sign * len, r, bend];
  });
export const strokes = fc
  .oneof(points, relative)
  .filter(([ax, ay, bx, by]) => ax !== bx || ay !== by);

// Keep uniform screen distances separate from the adjacent-length strata. Unstratified
// Float64 generation heavily favours exponent extremes (many almost-coincident pairs).
const css = fc.integer({ min: -80000, max: 80000 }).map((n) => n / 16);
export const meshStrokes = fc
  .oneof(
    { weight: 12, arbitrary: fc.tuple(css, css, css, css, rim, fc.constant(0)) },
    { weight: 16, arbitrary: fc.tuple(css, css, css, css, rim, bent) },
    {
      weight: 3,
      arbitrary: relative.map(([ax, ay, bx, by, r]): StrokeArgs => [ax, ay, bx, by, r, 0]),
    },
    { weight: 1, arbitrary: relative },
  )
  .filter(([ax, ay, bx, by]) => ax !== bx || ay !== by);

// Every mesh predicate reads these too: extremes, a short backwards shaft, exact retrace,
// strong curvature just off a retrace, both signs, full 32-line fan and noninteger DPR.
export const strokeEdges: readonly (readonly [StrokeArgs, number])[] = [
  [[0, 0, 2, 0, 5, 0], 3],
  [[0, 0, 5, 0, 5, 0], 2.75],
  [[5000, -5000, -5000, 5000, 20, -15.5], 3],
  [[0, 0, 0, -20, 20, 15.5], 1.5],
  [[0, 0, -3, 4, 5, -0.5], 2.75],
  [[4900, -4900, 4901.0625, -4900, 1, -15.5], 3],
  [[-12, -2, -12, -1.5, 1, 0.5], 2.25],
];

export const idealShape = ([x, y, toX, toY, rim, bend]: StrokeArgs): Float64Array => {
  const dx = toX - x;
  const dy = toY - y;
  const length = Math.hypot(dx, dy);
  const ex = toX - (dx / length) * rim;
  const ey = toY - (dy / length) * rim;
  const offset = 2 * bend * 10;
  const cx = (x + ex) / 2 - (dy / length) * offset;
  const cy = (y + ey) / 2 + (dx / length) * offset;
  const tangent = bend === 0 ? 0 : Math.hypot(ex - cx, ey - cy);
  const ux = tangent > 0 ? (ex - cx) / tangent : dx / length;
  const uy = tangent > 0 ? (ey - cy) / tangent : dy / length;
  return Float64Array.of(
    x,
    y,
    ex,
    ey,
    bend === 0 ? NaN : cx,
    bend === 0 ? NaN : cy,
    ex - ux * 7 - uy * 3,
    ey - uy * 7 + ux * 3,
    ex - ux * 7 + uy * 3,
    ey - uy * 7 - ux * 3,
  );
};
