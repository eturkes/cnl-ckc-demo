import { describe, expect, it } from 'vitest';
import { crc32, deflateSync } from 'node:zlib';
import fc from 'fast-check';
import { holds } from './support/property';
import {
  pt,
  plus,
  sub,
  unit,
  normal,
  dot,
  norm,
  origin,
  rectangle,
  diskMargin,
  triangle,
  bezier,
  areaSamples,
  raster,
  paint,
} from './support/blind-raster';
import {
  BOUNDS,
  R6,
  SAMPLES,
  FAN_EVIDENCE,
  slabs,
  strokeFaults,
  curveSlabs,
  massOf,
  massFaults,
  bandCheck,
  bandFaults,
  solidsOf,
  solidMisses,
  legalFans,
  standing,
  faultKey,
  beyondClean,
  expectLine,
  curve,
  sdf,
  bounds,
  along,
  coverage,
  gridOf,
  gridCoverage,
  alphaOf,
} from '../tools/layout-budget/fidelity.mjs';
import { decodePng } from '../tools/layout-budget/png.mjs';
import type { Point } from './support/blind-raster';

type Primitive = Parameters<typeof sdf>[0];
const pg = (p: Point[]): Primitive => ({ kind: 'polygon', p });
const disk = (c: Point, r: number): Primitive => ({ kind: 'disk', c, r });
const stroke = (a: Point, b: Point, h: number) => ({ kind: 'stroke' as const, a, b, h });
const light = { fg: [31, 77, 123], bg: [245, 236, 220] };
const dark = { fg: [207, 176, 93], bg: [21, 29, 41] };
const cells = [1, 2, 3].flatMap((dpr) =>
  [0, 0.5].flatMap((phase) =>
    [light, dark].map((theme, i) => ({ dpr, phase, theme: i === 0 ? 'light' : 'dark', ...theme })),
  ),
);

// Q2: observed error magnitudes, not raw metric values; source geometry independent of the gold.
describe('T1 straight stroke slabs', () => {
  it('fixes the declared inclusive device-pixel bounds', () => {
    expect(BOUNDS).toEqual({ width: 0.35, centre: 0.45, cap: 0.45, band: 1 });
    expect(strokeFaults({ slabs: [{ width: 0.35, centre: 0.45 }] })).toEqual([]);
    expect(strokeFaults({ slabs: [{ width: 0.350001, centre: 0.450001 }] }).join(';')).toMatch(
      /width.*centre/,
    );
  });
  it.each(cells)(
    '72 CSS px H/V/oblique clean and normal/width controls ($dpr, $phase, $theme)',
    ({ dpr, phase, fg, bg }) => {
      for (const u of [pt(1, 0), pt(0, 1), pt(3 / 5, 4 / 5)]) {
        const a = pt(12 + phase, 12 + phase),
          b = plus(a, u, 72 * dpr),
          h = 0.75 * dpr,
          expected = stroke(a, b, h);
        const width = Math.ceil(b.x + 12),
          height = Math.ceil(b.y + 12),
          n = normal(u);
        const grade = (delta: number, dw: number) => {
          const img = raster(
            width,
            height,
            origin,
            rectangle(plus(a, n, delta), plus(b, n, delta), h + dw / 2),
            fg,
            bg,
          );
          return slabs(img, origin, expected, { t0: 4 * dpr, t1: 68 * dpr, slab: 8 * dpr, fg, bg });
        };
        const clean = grade(0, 0);
        expect(clean.slabs).toHaveLength(8);
        expect(strokeFaults(clean)).toEqual([]);
        for (const direction of [-1, 1]) {
          const shifted = grade(direction, 0);
          expect(shifted.slabs.every((s) => s.centre > 0.75)).toBe(true);
          expect(strokeFaults(shifted).join(';')).toContain('centre');
          const sized = grade(0, direction);
          expect(sized.slabs.every((s) => s.width > 0.7)).toBe(true);
          expect(strokeFaults(sized).join(';')).toContain('width');
        }
      }
    },
  );
  it('missing stroke and nonfinite centre refuse', () => {
    const s = stroke(pt(4, 10), pt(28, 10), 1.5);
    const img = raster(32, 20, origin, () => -100, light.fg, light.bg);
    expect(
      strokeFaults(slabs(img, origin, s, { ...light, t0: 4, t1: 20, slab: 8 })).join(';'),
    ).toContain('width');
    expect(strokeFaults({ slabs: [{ width: 0, centre: Infinity }] }).join(';')).toContain('centre');
  });
  it('translation of crop and geometry keeps the slab readings', () => {
    holds(
      fc.property(
        fc.integer({ min: -30, max: 30 }),
        fc.integer({ min: -30, max: 30 }),
        fc.constantFrom(2, 3),
        fc.constantFrom(0, 0.5),
        (dx, dy, dpr, phase) => {
          const a = pt(5, 10 + phase),
            b = pt(25, 10 + phase),
            h = 0.75 * dpr,
            delta = pt(dx, dy);
          const img = raster(30, 20, origin, rectangle(a, b, h), light.fg, light.bg);
          const at = { ...light, t0: 4, t1: 20, slab: 8 };
          expect(slabs(img, delta, stroke(plus(a, delta), plus(b, delta), h), at)).toEqual(
            slabs(img, origin, stroke(a, b, h), at),
          );
        },
      ),
    );
  });
});

describe('T2 curve slabs and butt ends', () => {
  const a = pt(12, 30),
    b = pt(92, 30),
    c = pt(52, 62),
    h = 2.25;
  const q = curve(a, c, b, h);
  const at = { ...dark, from: 16, to: 80, slab: 8 };
  it('flat quadratic matches independent straight raster; clipped/occluded/exempt slabs do not measure', () => {
    const straight = curve(a, pt(52, 30), b, h);
    const img = raster(104, 72, origin, rectangle(a, b, h), dark.fg, dark.bg);
    const clean = curveSlabs(img, origin, straight, [], at);
    expect(clean).toHaveLength(8);
    expect(clean.every((s) => s.measured && s.width <= 0.35 && s.centre <= 0.45)).toBe(true);
    const occluded = curveSlabs(img, origin, straight, [disk(pt(52, 30), 4)], at);
    expect(occluded.some((s) => s.occluded && !s.measured)).toBe(true);
    expect(occluded.some((s) => s.measured)).toBe(true);
    const exempt = new Uint8Array(img.width * img.height);
    exempt[30 * img.width + 52] = 1;
    expect(
      curveSlabs(img, origin, straight, [], { ...at, exempt }).some(
        (s) => s.occluded && !s.measured,
      ),
    ).toBe(true);
    const clipped = raster(80, 72, pt(12, 32), rectangle(a, b, h), dark.fg, dark.bg);
    const clippedSlabs = curveSlabs(clipped, pt(12, 32), straight, [], at);
    expect(clippedSlabs.some((s) => s.clipped && !s.measured)).toBe(true);
  });
  it('regular bent stroke accepts independently rasterized analytic quadratic', () => {
    // B(t) here is a parabola y(x) with x affine in t. Solve nearest point via its distance derivative,
    // independently of the gold's piecewise approximation. Radius of curvature ≥ 50 px.
    const yAt = (x: number) => 30 + 0.01 * (x - 12) * (92 - x),
      dyAt = (x: number) => 0.01 * (104 - 2 * x);
    const u0 = unit(pt(1, dyAt(12))),
      u1 = unit(pt(1, dyAt(92)));
    const margin = (x: number, y: number) => {
      let s = Math.min(92, Math.max(12, x));
      for (let i = 0; i < 8; i++) {
        const e = yAt(s) - y,
          v = dyAt(s);
        const derivative = s - x + e * v,
          second = 1 + v * v - 0.02 * e;
        // For our tested tube the derivative is monotone; clamp outside the segment.
        if (second <= 0) break;
        s = Math.min(92, Math.max(12, s - derivative / second));
      }
      const distance = Math.hypot(x - s, y - yAt(s));
      return Math.min(h - distance, dot(sub(pt(x, y), a), u0), -dot(sub(pt(x, y), b), u1));
    };
    const img = raster(104, 72, origin, margin, dark.fg, dark.bg);
    const read = curveSlabs(img, origin, q, [], at);
    expect(read.every((s) => s.measured && s.width <= 0.35 && s.centre <= 0.45)).toBe(true);
  });
  it('flattening a 16-device-px midpoint bend fails an isolated local slab', () => {
    const img = raster(104, 72, origin, rectangle(a, b, h), dark.fg, dark.bg);
    const read = curveSlabs(img, origin, q, [], at);
    expect(read.some((s) => s.measured && s.width > 0.35)).toBe(true);
  });
  it('tight apex radius below half-width + 3 signals irregularity, not zero', () => {
    const tight = curve(pt(40, 12), pt(44, 70), pt(48, 12), h);
    // At t=.5: |B′|=8, |B″|=232 and perpendicular => radius 64/232 < 5.25.
    // The midpoint arc length lies between 29 and 34 by symmetry and control-polygon bound.
    const img = raster(96, 96, origin, () => -100, dark.fg, dark.bg);
    const read = curveSlabs(img, origin, tight, [], { ...dark, from: 24, to: 40, slab: 8 });
    expect(read.some((s) => s.irregular && !s.measured)).toBe(true);
  });
  it('every near-cap sample outside the true end plane stays outside the curve', () => {
    holds(
      fc.property(
        fc.integer({ min: 12, max: 60 }),
        fc.integer({ min: 2, max: 50 }),
        fc.constantFrom(1.5, 2.25),
        fc.constantFrom(-1, 1),
        (chord, bend, half, sign) => {
          const a0 = pt(0, 0),
            b0 = pt(chord, 0),
            c0 = pt(chord / 2, sign * bend),
            p = curve(a0, c0, b0, half);
          const ends = [
            [a0, unit(sub(a0, c0))],
            [b0, unit(sub(b0, c0))],
          ] as const;
          for (const [end, out] of ends)
            for (const shift of [-0.75, 0, 0.75]) {
              const p0 = plus(plus(end, out, 0.2), normal(out), half * shift);
              expect(sdf(p, p0.x, p0.y)).toBeGreaterThan(0);
            }
        },
      ),
    );
  });
});

describe('T3 isolated heads', () => {
  it.each(cells)(
    '7 × 6 CSS triangle mass and centroid, missing and translated ($dpr,$phase,$theme)',
    ({ dpr, phase, fg, bg }) => {
      const tip = pt(40 + phase, 40 + phase),
        u = pt(0.6, 0.8),
        v = normal(u),
        base = plus(tip, u, -7 * dpr);
      const points = [tip, plus(base, v, 3 * dpr), plus(base, v, -3 * dpr)] as [
        Point,
        Point,
        Point,
      ];
      const expected = pg(points),
        window = () => true;
      const at = { gold: [expected], window, fg, bg };
      const clean = massOf(raster(64, 64, origin, triangle(...points), fg, bg), origin, at);
      expect(clean.gold).toBeCloseTo(21 * dpr * dpr, 0);
      expect(clean.mass).toBeGreaterThan(0);
      expect(massFaults('head', clean)).toEqual([]);
      const missing = massOf(
        raster(64, 64, origin, () => -100, fg, bg),
        origin,
        at,
      );
      expect(massFaults('head', missing).join(';')).toContain('head: mass');
      const shifted = points.map((p) => plus(p, u, 1)) as [Point, Point, Point];
      const moved = massOf(raster(64, 64, origin, triangle(...shifted), fg, bg), origin, at);
      expect(moved.centroid).toBeGreaterThan(0.45);
      expect(massFaults('head', moved).join(';')).toContain('head: centroid');
    },
  );
});

describe('T4 isolated dots', () => {
  it.each(cells)(
    'disk mass and centroid, missing and displaced ($dpr,$phase,$theme)',
    ({ dpr, phase, fg, bg }) => {
      const c = pt(20 + phase, 20 + phase),
        r = 3 * dpr;
      const opts = { gold: [disk(c, r)], window: () => true, fg, bg };
      const grade = (p: Point, radius: number) =>
        massOf(raster(44, 44, origin, diskMargin(p, radius), fg, bg), origin, opts);
      const m = grade(c, r);
      expect(Math.abs(m.gold - Math.PI * r * r)).toBeLessThan(1);
      expect(massFaults('dot', m)).toEqual([]);
      expect(massFaults('dot', grade(plus(c, pt(1, 0)), r)).join(';')).toContain('dot: centroid');
      expect(massFaults('dot', grade(c, r - 1)).join(';')).toContain('dot: mass');
      const empty = massOf(
        raster(44, 44, origin, () => -100, fg, bg),
        origin,
        opts,
      );
      expect(massFaults('dot', empty).join(';')).toContain('dot: mass');
    },
  );
  it('mass bound is max(1, 10%) and centroid bound inclusive', () => {
    for (const gold of [4, 40]) {
      const limit = Math.max(1, gold * 0.1);
      const m = { pixels: 100, mass: gold + limit, gold, error: limit, limit, centroid: 0.45 };
      expect(massFaults('dot', m)).toEqual([]);
      expect(massFaults('dot', { ...m, error: limit + 0.001, centroid: 0.451 }).join(';')).toMatch(
        /mass.*centroid/,
      );
    }
  });
});

describe('T5 solid colour and one-pixel band', () => {
  it.each([light, dark])('grades every channel at every solid pixel, not average', ({ fg, bg }) => {
    const a = pt(5.5, 15.5),
      b = pt(35.5, 15.5),
      h = 3;
    const groups = [{ name: 'edge', colour: fg, prims: [stroke(a, b, h)] }];
    const clean = raster(42, 30, origin, rectangle(a, b, h), fg, bg);
    const grade = (img: typeof clean) => bandCheck(img, origin, groups, bg);
    expect(grade(clean).over).toBe(0);
    for (const channel of [0, 1, 2])
      for (const delta of [-1, 1]) {
        const one = { ...clean, rgba: clean.rgba.slice() },
          colour = fg.map((c, i) => c + (i === channel ? delta : 0));
        paint(one, 20, 15, colour);
        expect(grade(one).over).toBe(0);
        const two = { ...clean, rgba: clean.rgba.slice() },
          wrong = fg.map((c, i) => c + (i === channel ? 2 * delta : 0));
        paint(two, 20, 15, wrong);
        const result = grade(two);
        expect(result.over).toBe(1);
        expect(result.worst).toBe(2);
        expect(result.by['edge']?.n).toBe(1);
        expect([...bandFaults(result)].map(([k]) => k).join(';')).toContain('band edge:');
      }
    const outside = { ...clean, rgba: clean.rgba.slice() };
    paint(outside, 20, 10, fg);
    expect(grade(outside).by['background']?.n).toBe(1);
  });
  it('at exactly 1 device px from ideal boundary remains band; candidate paint cannot move it', () => {
    const a = pt(5.5, 15.5),
      b = pt(35.5, 15.5),
      h = 3;
    const group = [{ name: 'edge', colour: light.fg, prims: [stroke(a, b, h)] }];
    const im = raster(42, 30, origin, rectangle(a, b, h), light.fg, light.bg);
    paint(im, 20, 11, light.fg); // outside, exactly 1 px from lower-y edge
    paint(im, 20, 13, light.bg); // inside, exactly 1 px from same edge
    expect(bandCheck(im, origin, group, light.bg).over).toBe(0);
    paint(im, 20, 14, light.bg); // 2 px inside
    paint(im, 20, 10, light.fg); // 2 px outside
    expect(bandCheck(im, origin, group, light.bg).over).toBe(2);
    const exempt = new Uint8Array(im.width * im.height);
    exempt[14 * im.width + 20] = 1;
    expect(bandCheck(im, origin, group, light.bg, exempt).over).toBe(1);
  });
});

describe('T6 visible solids and colour indexing', () => {
  it('a top-painted core hides the bottom contour; top contour itself is band', () => {
    const under = stroke(pt(3.5, 10.5), pt(24.5, 10.5), 3);
    const over = disk(pt(14.5, 7.5), 5);
    const m = solidsOf(30, 20, origin, [
      { prims: [under], colour: light.fg },
      { prims: [over], colour: dark.fg },
    ]);
    expect(m[7 * 30 + 14]).toBe(2); // disk centre, lower stroke contour
    expect(m[7 * 30 + 19]).toBe(-1); // disk contour, even over lower stroke
    expect(m[10 * 30 + 23]).toBe(-1); // lower stroke cap at 1 px
    expect(m[0]).toBe(0);
  });
  it('same-paint touching rectangles have no visible internal seam', () => {
    const a = pt(4.5, 10.5),
      middle = pt(14.5, 10.5),
      b = pt(24.5, 10.5),
      h = 3;
    const group = [{ prims: [stroke(a, middle, h), stroke(middle, b, h)], colour: light.fg }];
    // Union is a single rectangle. Its centre at the internal seam is 3 px from the nearest visible contour.
    const solid = solidsOf(30, 20, origin, group);
    expect(solid[10 * 30 + 14]).toBe(1);
  });
  it('crossing same-paint thin strokes expose a solid centre beyond the visible band', () => {
    const a = pt(4.5, 10.5),
      b = pt(24.5, 10.5),
      c = pt(14.5, 2.5),
      d = pt(14.5, 18.5),
      h = 0.75;
    const group = [{ prims: [stroke(a, b, h), stroke(c, d, h)], colour: light.fg }];
    // At crossing centre the nearest visible contour is sqrt(.75²+.75²)>1 px; both hidden individual edges are <1.
    const solid = solidsOf(30, 21, origin, group);
    expect(solid[10 * 30 + 14]).toBe(1);
  });
  it('two-code defect at a same-paint crossing must fire its band predicate', () => {
    const a = pt(4.5, 10.5),
      b = pt(24.5, 10.5),
      c = pt(14.5, 2.5),
      d = pt(14.5, 18.5),
      h = 0.75;
    const group = [{ name: 'edge', prims: [stroke(a, b, h), stroke(c, d, h)], colour: light.fg }];
    const hor = rectangle(a, b, h),
      vert = rectangle(c, d, h),
      img = raster(30, 21, origin, (x, y) => Math.max(hor(x, y), vert(x, y)), light.fg, light.bg);
    expect(bandCheck(img, origin, group, light.bg).over).toBe(0);
    paint(
      img,
      14,
      10,
      light.fg.map((v, i) => v + (i === 0 ? 2 : 0)),
    );
    expect(bandCheck(img, origin, group, light.bg).by['edge']?.n).toBe(1);
  });
  it('missing colour never matches; exact and ±1-code matches do, bands/exempt pixels do not grade', () => {
    const image = raster(5, 1, origin, () => -100, [101, 101, 101], [100, 100, 100]);
    paint(image, 1, 0, [101, 99, 100]);
    paint(image, 2, 0, [102, 100, 100]);
    const map = Int16Array.of(0, 0, 0, 3, -1),
      colours = [[100, 100, 100]];
    expect(solidMisses(image, colours, map)).toBe(2);
    const mask = Uint8Array.of(0, 0, 1, 0, 0);
    expect(solidMisses(image, colours, map, mask)).toBe(1);
  });
});

// Enumerate signed offset subsets independently, retaining pairs with the required absolute multiset.
const subsets = (xs: number[], count: number): number[][] =>
  count === 0
    ? [[]]
    : xs.flatMap((v, i) => subsets(xs.slice(i + 1), count - 1).map((rest) => [v, ...rest]));
const keySet = (fans: readonly { forward: number[]; reverse: number[] }[]) =>
  fans
    .map((f) =>
      JSON.stringify({
        forward: [...f.forward].sort((a, b) => a - b),
        reverse: [...f.reverse].sort((a, b) => a - b),
      }),
    )
    .sort();
describe('T7 legal fans and standing', () => {
  it('legal fans exactly match the distinct directed path / absolute offset law', () => {
    holds(
      fc.property(fc.integer({ min: 0, max: 3 }), fc.integer({ min: 0, max: 3 }), (f, r) => {
        if (f + r === 0) return;
        const slots = Array.from({ length: f + r }, (_, k) => k - (f + r - 1) / 2),
          target = slots.map(Math.abs).sort((a, b) => a - b);
        const expected = subsets(slots, f).flatMap((forward) =>
          subsets(slots, r)
            .filter((reverse) =>
              [...forward, ...reverse]
                .map(Math.abs)
                .sort((a, b) => a - b)
                .every((x, i) => x === target[i]),
            )
            .map((reverse) => ({ forward, reverse })),
        );
        expect(keySet(legalFans(f, r))).toEqual(keySet(expected));
      }),
    );
    expect(legalFans(1, 1)).toHaveLength(4);
    expect(legalFans(3, 1)).toHaveLength(8);
    expect(legalFans(26, 0)).toHaveLength(1);
    expect(legalFans(0, 26)).toHaveLength(1);
  });
  it('standing uses net exclusive solid evidence at inclusive four-pixel threshold', () => {
    expect(FAN_EVIDENCE).toBe(4);
    // Two golds disagree at each solid pixel; band-only differences are excluded.
    holds(
      fc.property(
        fc.integer({ min: 0, max: 12 }),
        fc.integer({ min: 0, max: 12 }),
        fc.integer({ min: 0, max: 6 }),
        (n, m, k) => {
          const image = raster(n + m + k + 1, 1, origin, () => -100, [255, 255, 255], [0, 0, 0]);
          for (let x = 0; x < n; x++) paint(image, x, 0, [255, 255, 255]);
          const goldA = Int16Array.from({ length: n + m + k + 1 }, (_, i) =>
            i < n + m + k ? 1 : 0,
          );
          const goldB = Int16Array.from({ length: n + m + k + 1 }, (_, i) =>
            i < n + m ? 0 : i < n + m + k ? -1 : 0,
          );
          const expected = n - m >= 4 ? [0] : m - n >= 4 ? [1] : [0, 1];
          expect(
            standing(
              image,
              [
                [0, 0, 0],
                [255, 255, 255],
              ],
              [goldA, goldB],
            ),
          ).toEqual(expected);
        },
      ),
    );
  });
  it('cycle retains every fan; exemption removes evidence', () => {
    const colours = [
        [0, 0, 0],
        [255, 255, 255],
      ],
      image = raster(12, 1, origin, () => -100, colours[1]!, colours[0]!);
    const A = Int16Array.of(0, 0, 0, 0, -1, -1, -1, -1, 1, 1, 1, 1);
    const B = Int16Array.of(1, 1, 1, 1, 0, 0, 0, 0, -1, -1, -1, -1);
    const C = Int16Array.of(-1, -1, -1, -1, 1, 1, 1, 1, 0, 0, 0, 0);
    expect(standing(image, colours, [A, B, C])).toEqual([0, 1, 2]);
    expect(
      standing(
        image,
        colours,
        [A, B],
        Uint8Array.from({ length: 12 }, (_, i) => Number(i === 0)),
      ),
    ).toEqual([0, 1]);
  });
});

describe('T8 control credit beyond clean', () => {
  it('keys preserve predicate and location, not measured value', () => {
    expect(faultKey('curve 0 slab 11 width off 1.000 px')).toBe('curve 0 slab 11 width');
    expect(faultKey('head: mass off 12.00 px² (limit 1.00)')).toBe('head: mass');
    expect(faultKey('curve 0 slab 12 width off 1.000 px')).not.toBe(
      faultKey('curve 0 slab 11 width off 1.000 px'),
    );
    expect(faultKey('head: centroid off 1.000 px')).not.toBe(faultKey('head: mass off 1.000 px²'));
  });
  it('metric fault needs new key, pixel fault needs new off-pixel; absence of clean never earns credit', () => {
    const shared = 'slab 0 width off 1.000 px',
      worse = 'slab 0 width off 2.000 px',
      newMetric = 'slab 1 width off 1.000 px';
    const pixel = 'band edge: solid pixels';
    const clean = { faults: [shared, pixel], off: new Set([4, 9]) };
    const control = { faults: [worse, newMetric, pixel], marks: new Map([[pixel, [4, 9]]]) };
    expect(beyondClean(control, undefined)).toEqual([]);
    expect(beyondClean(control, clean)).toEqual([newMetric]);
    const moved = { ...control, marks: new Map([[pixel, [9, 10]]]) };
    expect(beyondClean(moved, clean)).toEqual([newMetric, pixel]);
  });
});

describe('T9 R6 geometry', () => {
  it('pins screen-fixed R6 numbers', () => {
    expect(R6).toEqual({ rimGap: 1, step: 10, arrowLength: 7, arrowHalfWidth: 3 });
  });
  it('R6 endpoints, signed midpoint, final tangent and 7 × 6 head after DPR transform', () => {
    holds(
      fc.property(
        fc.integer({ min: 10, max: 30 }),
        fc.integer({ min: 10, max: 30 }),
        fc.integer({ min: -40, max: 40 }),
        fc.integer({ min: -40, max: 40 }),
        fc.integer({ min: -8, max: 8 }),
        fc.constantFrom(-1, 1),
        fc.constantFrom(1, 2, 3),
        fc.integer({ min: 1, max: 6 }),
        (x, y, dx, dy, bend2, side, dpr, radius) => {
          if (Math.hypot(dx, dy) <= radius + 2) return;
          const a = pt(x, y),
            b = pt(x + dx, y + dy),
            bend = bend2 / 2,
            line = expectLine({ a, b, radius, bend, side, dpr, lineWidth: 1.5 });
          const u = unit(sub(b, a)),
            tip = plus(b, u, -(radius + 1)),
            n = normal(u);
          const scale = (p: Point) => pt(p.x * dpr, p.y * dpr);
          const aD = scale(a),
            tipD = scale(tip),
            mid = plus(plus(a, sub(tip, a), 0.5), n, side * bend * 10),
            ctrl = plus(plus(a, sub(tip, a), 0.5), n, side * bend * 20);
          expect(norm(sub(line.tip, tipD))).toBeLessThan(1e-8);
          if (line.stroke.kind !== 'curve' && line.stroke.kind !== 'stroke')
            throw new Error('line is neither straight nor quadratic');
          expect(norm(sub(line.stroke.a, aD))).toBeLessThan(1e-8);
          expect(norm(sub(line.stroke.b, tipD))).toBeLessThan(1e-8);
          expect(line.stroke.h).toBeCloseTo(0.75 * dpr, 8);
          if (bend !== 0) {
            expect(line.stroke.kind).toBe('curve');
            if (line.stroke.kind !== 'curve') throw new Error('bent line is not quadratic');
            expect(
              norm(sub(bezier(line.stroke.a, line.stroke.c, line.stroke.b, 0.5), scale(mid))),
            ).toBeLessThan(1e-8);
          }
          const tangent = unit(sub(tip, ctrl));
          expect(norm(sub(line.tangent, tangent))).toBeLessThan(1e-8);
          if (line.head.kind !== 'polygon') throw new Error('head is not a triangle');
          expect(line.head.p).toHaveLength(3);
          const corners = line.head.p.filter((p) => norm(sub(p, tipD)) > 1e-7);
          expect(corners).toHaveLength(2);
          for (const p of corners) {
            const d = sub(p, tipD);
            expect(dot(d, tangent)).toBeCloseTo(-7 * dpr, 7);
            expect(Math.abs(dot(d, normal(tangent)))).toBeCloseTo(3 * dpr, 7);
          }
          expect(norm(sub(corners[0]!, corners[1]!))).toBeCloseTo(6 * dpr, 7);
        },
      ),
    );
  });
  it('curve subdivision respects continuous chord error, including intermediate t', () => {
    holds(
      fc.property(
        fc.integer({ min: 10, max: 150 }),
        fc.integer({ min: 1, max: 350 }),
        fc.constantFrom(1.5, 2.25),
        fc.constantFrom(-1, 1),
        (length, bend, h, side) => {
          const a = pt(0, 0),
            b = pt(length, 0),
            c = pt(length / 2, side * bend),
            g = curve(a, c, b, h);
          expect(g.kind).toBe('curve');
          if (g.kind !== 'curve') throw new Error('bend missing');
          const N = g.pieces.length;
          expect(N).toBeGreaterThan(0);
          expect(norm(plus(plus(a, c, -2), b)) / (4 * N * N)).toBeLessThanOrEqual(0.01000000001);
          for (const [i, p] of g.pieces.entries()) {
            expect(norm(sub(p.a, bezier(a, c, b, i / N)))).toBeLessThan(1e-7);
            const chordMid = plus(p.a, sub(p.b, p.a), 0.5);
            expect(norm(sub(chordMid, bezier(a, c, b, (i + 0.5) / N)))).toBeLessThanOrEqual(
              0.01000000001,
            );
          }
        },
      ),
    );
  });
});

describe('T10 gold coverage, distances and grid union', () => {
  it('8×8 sample-centre coverage agrees with independent analytic rectangle', () => {
    expect(SAMPLES).toBe(8);
    holds(
      fc.property(
        fc.constantFrom(pt(1, 0), pt(0, 1), pt(0.6, 0.8)),
        fc.constantFrom(0, 0.5, 0.23),
        fc.constantFrom(1.5, 2.25),
        fc.integer({ min: -3, max: 15 }),
        fc.integer({ min: -3, max: 15 }),
        (u, phase, h, x, y) => {
          const a = pt(phase + 0.17, phase + 0.31),
            b = plus(a, u, 12),
            s = stroke(a, b, h);
          expect(coverage(s, x, y)).toBe(areaSamples(rectangle(a, b, h), x, y));
          const p = pt(x + 0.5, y + 0.5),
            frame = along(s, p.x, p.y),
            d = sub(p, a);
          // Coordinates along tangent and normal are contract-defined, including sign.
          expect(frame).toMatchObject({
            t: expect.closeTo(dot(d, u), 8),
            n: expect.closeTo(dot(d, normal(u)), 8),
          });
        },
      ),
    );
  });
  it('sdf and axis bounds equal independent disk/rectangle signed distances', () => {
    holds(
      fc.property(
        fc.integer({ min: -30, max: 30 }),
        fc.integer({ min: -30, max: 30 }),
        fc.integer({ min: 1, max: 10 }),
        fc.double({ min: -20, max: 20, noNaN: true }),
        fc.double({ min: -20, max: 20, noNaN: true }),
        (cx, cy, r, dx, dy) => {
          const c = pt(cx, cy),
            p = disk(c, r),
            x = cx + dx,
            y = cy + dy;
          expect(sdf(p, x, y)).toBeCloseTo(Math.hypot(dx, dy) - r, 8);
          expect(bounds(p)).toEqual({ left: cx - r, right: cx + r, top: cy - r, bottom: cy + r });
          const s = stroke(pt(cx - 5, cy), pt(cx + 5, cy), r),
            qx = Math.abs(dx) - 5,
            qy = Math.abs(dy) - r;
          const dist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
          expect(sdf(s, x, y)).toBeCloseTo(dist, 8);
          // Bounds need contain the primitive (grid contract), not be its minimum AABB.
          const box = bounds(s);
          expect(box.left).toBeLessThanOrEqual(cx - 5);
          expect(box.right).toBeGreaterThanOrEqual(cx + 5);
          expect(box.top).toBeLessThanOrEqual(cy - r);
          expect(box.bottom).toBeGreaterThanOrEqual(cy + r);
        },
      ),
    );
  });
  it('grid union coverage matches independent 8×8 raster, with and without restricted region', () => {
    const a = pt(-8.23, -4.7),
      b = pt(13.1, 11.3),
      h = 2.25,
      c = pt(1.2, 4.1),
      r = 4.2;
    const corners = [pt(-5, -6), pt(7, -5), pt(2, 6)] as [Point, Point, Point];
    const prims = [stroke(a, b, h), disk(c, r), pg(corners)];
    const shapes = [rectangle(a, b, h), diskMargin(c, r), triangle(...corners)];
    const union = (x: number, y: number) => Math.max(...shapes.map((shape) => shape(x, y)));
    const all = gridOf(prims, 1),
      bounded = gridOf(prims, 1, { left: -9, top: -7, right: 15, bottom: 14 });
    holds(
      fc.property(fc.integer({ min: -9, max: 13 }), fc.integer({ min: -7, max: 12 }), (x, y) => {
        const expected = areaSamples(union, x, y);
        expect(gridCoverage(all, x, y)).toBe(expected);
        expect(gridCoverage(bounded, x, y)).toBe(expected);
      }),
    );
  });
  it('sRGB coverage projection recovers rounded alpha; clamps outside the segment', () => {
    holds(
      fc.property(
        fc.constantFrom(light, dark),
        fc.integer({ min: 0, max: 64 }),
        ({ fg, bg }, a) => {
          const rgb = bg.map((v, i) => Math.round(v + (a / 64) * (fg[i]! - v)));
          const tolerance = (Math.sqrt(3) * 0.5) / Math.hypot(...fg.map((v, i) => v - bg[i]!));
          expect(Math.abs(alphaOf(rgb, fg, bg) - a / 64)).toBeLessThanOrEqual(tolerance + 1e-12);
          expect(
            alphaOf(
              bg.map((v, i) => 2 * v - fg[i]!),
              fg,
              bg,
            ),
          ).toBe(0);
          expect(
            alphaOf(
              fg.map((v, i) => 2 * v - bg[i]!),
              fg,
              bg,
            ),
          ).toBe(1);
        },
      ),
    );
  });
});

// Lossless PNG fixtures independent of the decoder, using PNG's predictor algebra and zlib.
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const chunk = (name: string, data: Uint8Array): Buffer => {
  const body = Buffer.concat([Buffer.from(name, 'ascii'), data]),
    out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), out.length - 4);
  return out;
};
const headChunk = (w: number, h: number, channels: 3 | 4): Buffer => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w, 0);
  header.writeUInt32BE(h, 4);
  header[8] = 8;
  header[9] = channels === 3 ? 2 : 6;
  return chunk('IHDR', header);
};
const paeth = (a: number, b: number, c: number): number => {
  const d = a + b - c,
    e = [Math.abs(d - a), Math.abs(d - b), Math.abs(d - c)],
    i = e.indexOf(Math.min(...e));
  return [a, b, c][i]!;
};
const encodeRows = (
  w: number,
  h: number,
  n: 3 | 4,
  pix: readonly number[],
  firstFilter: number,
): Buffer => {
  const row = w * n,
    output = Buffer.alloc(h * (row + 1));
  for (let y = 0; y < h; y++) {
    const filter = (firstFilter + y) % 5;
    output[y * (row + 1)] = filter;
    for (let x = 0; x < row; x++) {
      const a = x >= n ? pix[y * row + x - n]! : 0,
        b = y > 0 ? pix[(y - 1) * row + x]! : 0,
        c = x >= n && y > 0 ? pix[(y - 1) * row + x - n]! : 0;
      const predictor = [0, a, b, Math.floor((a + b) / 2), paeth(a, b, c)][filter]!;
      output[y * (row + 1) + 1 + x] = (pix[y * row + x]! - predictor) & 255;
    }
  }
  return output;
};
const png = (w: number, h: number, channels: 3 | 4, rows: Uint8Array, split = false): Buffer => {
  const z = deflateSync(rows),
    i = Math.floor(z.length / 2);
  return Buffer.concat([
    signature,
    headChunk(w, h, channels),
    ...(split
      ? [chunk('IDAT', z.subarray(0, i)), chunk('IDAT', z.subarray(i))]
      : [chunk('IDAT', z)]),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};

describe('T11 decodePng', () => {
  it('RGB and RGBA, all five filters, split and single IDAT round-trip', () => {
    holds(
      fc.property(
        fc.integer({ min: 1, max: 4 }),
        fc.integer({ min: 1, max: 3 }),
        fc.constantFrom<3 | 4>(3, 4),
        fc.integer({ min: 0, max: 4 }),
        fc.boolean(),
        fc.array(fc.integer({ min: 0, max: 255 }), { minLength: 48, maxLength: 48 }),
        (w, h, n, filter, split, bytes) => {
          const pix = bytes.slice(0, w * h * n),
            encoded = png(w, h, n, encodeRows(w, h, n, pix, filter), split);
          const actual = decodePng(encoded),
            expected = Uint8Array.from(
              Array.from({ length: w * h }, (_, i) => [
                ...pix.slice(i * n, i * n + n),
                ...(n === 3 ? [255] : []),
              ]).flat(),
            );
          expect(actual.width).toBe(w);
          expect(actual.height).toBe(h);
          expect(actual.rgba).toEqual(expected);
        },
      ),
    );
  });
  it.each([0, 1, 2, 3, 4])(
    'first-row and later-row filter %i preserve values across wraparound',
    (filter) => {
      const pix = Array.from({ length: 2 * 5 * 4 }, (_, i) => (i * 137 + 211) % 256);
      const got = decodePng(png(2, 5, 4, encodeRows(2, 5, 4, pix, filter), true));
      expect([...got.rgba]).toEqual(pix);
    },
  );
  it('refuses invalid signature and incomplete header', () => {
    expect(() => decodePng(Buffer.from([1, 2, 3]))).toThrow();
    expect(() =>
      decodePng(Buffer.concat([signature, Buffer.from([0, 0, 0, 13, 73, 72, 68, 82])])),
    ).toThrow();
  });
  it('refuses an unknown scanline filter and incomplete row data', () => {
    expect(() => decodePng(png(1, 1, 4, Uint8Array.of(5, 0, 0, 0, 255)))).toThrow();
    expect(() => decodePng(png(1, 1, 4, Uint8Array.of(0, 1, 2)))).toThrow();
  });
});
