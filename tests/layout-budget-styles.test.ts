// k3st's pure gold suite (`.agent/contracts/k3st.md` `## Red witnesses`): each leaf against an independent oracle.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  TIE,
  arcLength,
  atLength,
  diskInventory,
  dotCentres,
  feet,
  harmonic,
  lobes,
  matchedFrames,
  pointAt,
  dashRuns,
  lineGroups,
  runContains,
  runPrimitive,
  strikeBars,
  styledPrimitives,
  tangentAt,
} from '../tools/layout-budget/styles.mjs';
import { CHORD, expectLine, sdf, solidsOf } from '../tools/layout-budget/fidelity.mjs';
import { holds } from './support/property.ts';

type Point = { x: number; y: number };
type Path = { a: Point; c: Point | null; b: Point };
const fg = [120, 131, 143];
const bg = [238, 241, 244];

/** The oracle: P as a polyline of n equal-parameter chords. */
const polyline = (p: Path, n: number, t = 1) => {
  let sum = 0;
  let prev = pointAt(p, 0);
  for (let i = 1; i <= n; i++) {
    const q = pointAt(p, (t * i) / n);
    sum += Math.hypot(q.x - prev.x, q.y - prev.y);
    prev = q;
  }
  return sum;
};

/** Composite Simpson over the speed, 2·10⁵ panels: the tie fixture's own length, independent of the gold. */
const simpson = (p: Path) => {
  const n = 200_000;
  const speed = (t: number) => {
    if (p.c === null) return Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y);
    const vx = 2 * (p.c.x - p.a.x + t * (p.a.x - 2 * p.c.x + p.b.x));
    const vy = 2 * (p.c.y - p.a.y + t * (p.a.y - 2 * p.c.y + p.b.y));
    return Math.hypot(vx, vy);
  };
  let sum = speed(0) + speed(1);
  for (let i = 1; i < n; i++) sum += (i % 2 === 1 ? 4 : 2) * speed(i / n);
  return sum / (3 * n);
};

/** An α map rasterized 8 × 8 per device pixel from an inside test, then mixed into fg over bg. */
const raster = (width: number, height: number, inside: (x: number, y: number) => boolean) => {
  const rgba = new Uint8Array(4 * width * height);
  for (let py = 0; py < height; py++)
    for (let px = 0; px < width; px++) {
      let n = 0;
      for (let sy = 0; sy < 8; sy++)
        for (let sx = 0; sx < 8; sx++) if (inside(px + (sx + 0.5) / 8, py + (sy + 0.5) / 8)) n += 1;
      const a = n / 64;
      const i = 4 * (py * width + px);
      for (let c = 0; c < 3; c++)
        rgba[i + c] = Math.round(a * (fg[c] ?? 0) + (1 - a) * (bg[c] ?? 0));
      rgba[i + 3] = 255;
    }
  return { width, height, rgba };
};

const inPolygon = (poly: Point[], x: number, y: number) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [pi, pj] = [poly[i] as Point, poly[j] as Point];
    if (pi.y > y !== pj.y > y && x < ((pj.x - pi.x) * (y - pi.y)) / (pj.y - pi.y) + pi.x)
      inside = !inside;
  }
  return inside;
};

describe('k3st styled gold (pure)', () => {
  it('S1 arc length matches a 10⁶-chord polyline on bent, asymmetric and retracing quadratics; straight exact', () => {
    const paths: Path[] = [
      { a: { x: 0, y: 0 }, c: { x: 150, y: 200 }, b: { x: 300, y: 0 } },
      { a: { x: 10, y: 5 }, c: { x: 400, y: 30 }, b: { x: 60, y: 90 } },
      { a: { x: 0, y: 0 }, c: { x: 100, y: 0 }, b: { x: 40, y: 0 } },
      { a: { x: 3, y: 4 }, c: { x: 3.5, y: 4.2 }, b: { x: 900, y: 360 } },
    ];
    for (const p of paths) {
      expect(Math.abs(arcLength(p) - polyline(p, 1_000_000))).toBeLessThan(1e-6);
      expect(Math.abs(arcLength(p, 0.37) - polyline(p, 1_000_000, 0.37))).toBeLessThan(1e-6);
    }
    expect(arcLength({ a: { x: 0, y: 0 }, c: null, b: { x: 3, y: 4 } })).toBe(5);
  });

  it('S2 atLength inverts arc length to 1e-9 device px', () => {
    const p: Path = { a: { x: 0, y: 0 }, c: { x: 150, y: 200 }, b: { x: 300, y: 0 } };
    const total = arcLength(p);
    for (const f of [0.013, 0.25, 0.5, 0.731, 0.999])
      expect(Math.abs(arcLength(p, atLength(p, f * total)) - f * total)).toBeLessThan(1e-9);
  });

  it('S3 the last dot of a curve whose true length is 252 CSS (63 periods) is kept at DPR 3 (S5 tie)', () => {
    // R6's shape: chord D, sag B = 125 CSS; D solved so that the Simpson length is 252 CSS exactly.
    const shape = (D: number, dpr: number): Path => ({
      a: { x: 0, y: 0 },
      c: { x: (D / 2) * dpr, y: 250 * dpr },
      b: { x: D * dpr, y: 0 },
    });
    let [lo, hi] = [1, 60];
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (simpson(shape(mid, 1)) < 252) lo = mid;
      else hi = mid;
    }
    const path = shape((lo + hi) / 2, 3);
    expect(Math.abs(simpson(path) - 756)).toBeLessThan(1e-7);
    const dots = dotCentres(path, 3);
    expect([dots.length, Math.abs((dots.at(-1)?.s ?? 0) - 756) <= TIE]).toEqual([64, true]);
  });

  it('S4 a folded run keeps its ink behind its own start plane; the end planes still bound it', () => {
    const p: Path = { a: { x: 0, y: 0 }, c: { x: 200, y: 10 }, b: { x: 0, y: 20 } };
    const run = { t0: 0.4, t1: 0.75 };
    const h = 2.25;
    const on = [0.45, 0.6, 0.7, 0.74].map((t) => pointAt(p, t));
    const normal = [0.45, 0.6, 0.7, 0.74].map((t) => {
      const [q, u] = [pointAt(p, t), tangentAt(p, t)];
      return { x: q.x - u.y * 0.9 * h, y: q.y + u.x * 0.9 * h };
    });
    const [start, end] = [pointAt(p, run.t0), pointAt(p, run.t1)];
    const [u0, u1] = [tangentAt(p, run.t0), tangentAt(p, run.t1)];
    const beyond = [
      { x: start.x - u0.x, y: start.y - u0.y },
      { x: end.x + u1.x, y: end.y + u1.y },
    ];
    expect([...on, ...normal].map((q) => runContains(p, run, h, q))).toEqual(Array(8).fill(true));
    expect(beyond.map((q) => runContains(p, run, h, q))).toEqual([false, false]);
  });

  // A straight dotted line at DPR 3: disks r = 2.25 device px at s = 12k from (10, 10.5), k = 0 … 15.
  const dotted = (shift: number, omit = -1) => {
    const centres = Array.from({ length: 16 }, (_, k) => ({ x: 10 + 12 * k + shift, y: 10.5 }));
    const drawn = centres.filter((_, k) => k !== omit);
    return {
      centres,
      image: raster(210, 22, (x, y) => drawn.some((c) => Math.hypot(x - c.x, y - c.y) <= 2.25)),
    };
  };
  const line: Path = { a: { x: 10, y: 10.5 }, c: null, b: { x: 190, y: 10.5 } };

  it('S5 per-disk inventory flags the one disk omitted mid-train and passes the whole train', () => {
    const whole = dotted(0);
    const holed = dotted(0, 7);
    const read = (image: ReturnType<typeof raster>) =>
      diskInventory(
        image,
        { x: 0, y: 0 },
        whole.centres.map((c) => ({ c, r: 2.25 })),
        { fg, bg },
      )
        .map((d, k) => (d.ok ? -1 : k))
        .filter((k) => k >= 0);
    expect([read(whole.image), read(holed.image)]).toEqual([[], [7]]);
  });

  it('S6 the dot harmonic is positive on phase and negative half a period (2 CSS) later', () => {
    const at = { fg, bg, dpr: 3, from: 0, to: 180, h: 2.25 };
    expect(harmonic(dotted(0).image, { x: 0, y: 0 }, line, at)).toBeGreaterThan(0.5);
    expect(harmonic(dotted(6).image, { x: 0, y: 0 }, line, at)).toBeLessThan(-0.5);
  });

  it('S7 lobe centroids hold the ±60° strike and refuse ±45°, on a tilted line', () => {
    const p: Path = {
      a: { x: 20, y: 20 },
      c: null,
      b: { x: 20 + 80 * Math.cos(0.5), y: 20 + 80 * Math.sin(0.5) },
    };
    const gold = strikeBars(p, 1.5, 3);
    const turned = (turn: number) =>
      gold.bars.map((_, i) => {
        const angle = (i === 0 ? 1 : -1) * turn;
        const ux = gold.tangent.x * Math.cos(angle) - gold.tangent.y * Math.sin(angle);
        const uy = gold.tangent.x * Math.sin(angle) + gold.tangent.y * Math.cos(angle);
        const [l, hw, c] = [12, 2.25, gold.centre];
        return [
          { x: c.x - ux * l - uy * hw, y: c.y - uy * l + ux * hw },
          { x: c.x + ux * l - uy * hw, y: c.y + uy * l + ux * hw },
          { x: c.x + ux * l + uy * hw, y: c.y + uy * l - ux * hw },
          { x: c.x - ux * l + uy * hw, y: c.y - uy * l - ux * hw },
        ];
      });
    const frame = { centre: gold.centre, tangent: gold.tangent, dpr: 3, h: 2.25 };
    const ideal = lobes((x, y) => (gold.bars.some((b) => inPolygon(b, x, y)) ? 1 : 0), {
      ...frame,
      step: 1 / 8,
    });
    const observe = (bars: Point[][]) => {
      // the strike over its own shaft (1.5 CSS at DPR 3): the lobe windows must leave the shaft's band out
      const shaft = (x: number, y: number) => {
        const t = Math.max(
          0,
          Math.min(1, ((x - p.a.x) * (p.b.x - p.a.x) + (y - p.a.y) * (p.b.y - p.a.y)) / 6400),
        );
        return (
          Math.hypot(x - (p.a.x + t * (p.b.x - p.a.x)), y - (p.a.y + t * (p.b.y - p.a.y))) <= 2.25
        );
      };
      const image = raster(100, 100, (x, y) => shaft(x, y) || bars.some((b) => inPolygon(b, x, y)));
      const alpha = (x: number, y: number) => {
        const [px, py] = [Math.floor(x), Math.floor(y)];
        if (px < 0 || py < 0 || px >= 100 || py >= 100) return 0;
        const i = 4 * (py * 100 + px);
        return ((image.rgba[i] ?? 0) - (bg[0] ?? 0)) / ((fg[0] ?? 0) - (bg[0] ?? 0));
      };
      const seen = lobes(alpha, frame);
      return seen.every((w, k) => {
        const g = ideal[k] as { x: number; y: number; mass: number };
        return (
          Math.hypot(w.x - g.x, w.y - g.y) <= 0.45 &&
          Math.abs(w.mass - g.mass) <= Math.max(1, 0.1 * g.mass)
        );
      });
    };
    expect([observe(turned(Math.PI / 3)), observe(turned(Math.PI / 4))]).toEqual([true, false]);
  });

  it('S8 matched frames refuse a one-row residue anywhere in the frame', () => {
    const a = raster(100, 100, () => false);
    const b = { ...a, rgba: Uint8Array.from(a.rgba) };
    for (let x = 0; x < 100; x++) b.rgba[4 * (90 * 100 + x)] = 0;
    expect([matchedFrames(a, a).equal, matchedFrames(a, b)]).toEqual([
      true,
      { equal: false, diff: 100, first: 9000 },
    ]);
  });
  /** Whether `inside` flips within `r` device px of (x, y) in any of 8 directions: a point that close to a contour decides nothing. */
  const nearContour = (
    inside: (x: number, y: number) => boolean,
    x: number,
    y: number,
    r = 0.03,
  ) => {
    const here = inside(x, y);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      if (inside(x + r * Math.cos(a), y + r * Math.sin(a)) !== here) return true;
    }
    return false;
  };
  /** Points of a lattice over [x0, x1] × [y0, y1] where `gold` and `oracle` disagree away from the oracle's contour. */
  const disagreements = (
    box: { x0: number; x1: number; y0: number; y1: number },
    step: number,
    gold: (x: number, y: number) => boolean,
    oracle: (x: number, y: number) => boolean,
  ) => {
    const out: Point[] = [];
    for (let y = box.y0; y <= box.y1; y += step)
      for (let x = box.x0; x <= box.x1; x += step)
        if (gold(x, y) !== oracle(x, y) && !nearContour(oracle, x, y)) out.push({ x, y });
    return out;
  };

  it('S9 a dash run reads the ink runContains reads, a fold behind its own start plane included', () => {
    const hairpin: Path = { a: { x: 0, y: 0 }, c: { x: 200, y: 10 }, b: { x: 0, y: 20 } };
    const gentle: Path = {
      a: { x: 12.3, y: 40.6 },
      c: { x: 90.1, y: 8.2 },
      b: { x: 171.7, y: 37.9 },
    };
    const straight: Path = { a: { x: 5.2, y: 7.9 }, c: null, b: { x: 120.4, y: 52.3 } };
    const cases = [
      { p: hairpin, runs: [{ t0: 0.4, t1: 0.75 }], h: 2.25 },
      // a run starting at the apex, where the curvature radius (0.5) is under h: its first normals sweep past its own start plane
      { p: hairpin, runs: [{ t0: 0.5, t1: 0.6 }], h: 2.25 },
      { p: gentle, runs: dashRuns(gentle, 3), h: 2.25 },
      { p: gentle, runs: dashRuns(gentle, 2), h: 2.5 },
      { p: straight, runs: dashRuns(straight, 2), h: 1.5 },
    ];
    let behind = 0;
    const bad: string[] = [];
    for (const [i, { p, runs, h }] of cases.entries())
      for (const run of runs) {
        const prim = runPrimitive(p, run, h);
        const xs = [run.t0, run.t1, (run.t0 + run.t1) / 2].map((t) => pointAt(p, t));
        const pad = h + 1.5;
        const box =
          p.c === null || i > 0
            ? {
                x0: Math.min(...xs.map((q) => q.x)) - pad,
                x1: Math.max(...xs.map((q) => q.x)) + pad,
                y0: Math.min(...xs.map((q) => q.y)) - pad,
                y1: Math.max(...xs.map((q) => q.y)) + pad,
              }
            : { x0: 20, x1: 104, y0: -4, y1: 24 };
        const [start, u0] = [pointAt(p, run.t0), tangentAt(p, run.t0)];
        const oracle = (x: number, y: number) => runContains(p, run, h, { x, y });
        if (i === 0)
          for (let y = box.y0; y <= box.y1; y += 0.25)
            for (let x = box.x0; x <= box.x1; x += 0.25)
              if (oracle(x, y) && (x - start.x) * u0.x + (y - start.y) * u0.y < -1) behind += 1;
        const off = disagreements(box, 0.21, (x, y) => sdf(prim, x, y) <= 0, oracle);
        if (off.length > 0)
          bad.push(
            `case ${String(i)} run [${run.t0.toFixed(4)}, ${run.t1.toFixed(4)}]: ${String(off.length)} points, first (${off[0]?.x.toFixed(2) ?? ''}, ${off[0]?.y.toFixed(2) ?? ''})`,
          );
      }
    // The fold is real: the hairpin run holds ink more than 1 px behind its own start plane.
    expect(behind).toBeGreaterThan(100);
    expect(bad).toEqual([]);
  });

  /** An oblique straight line at DPR 2 (|P| = 100.37 device px), its oracle written from Y1–Y2 alone. */
  const oblique = (kind: string, superseded: boolean) => {
    const dpr = 2;
    const th = 0.3;
    const u = { x: Math.cos(th), y: Math.sin(th) };
    const a = { x: 10.15, y: 15.35 };
    const L = 100.37 / dpr;
    const rim = 5 + 1;
    const b = { x: a.x + u.x * (L + rim), y: a.y + u.y * (L + rim) };
    const line = expectLine({ a, b, radius: 5, bend: 0, dpr, lineWidth: 1.5 });
    const prims = styledPrimitives(line, { kind, superseded, dpr, axis: u });
    const A = { x: a.x * dpr, y: a.y * dpr };
    const Ld = L * dpr;
    const h = 1.5;
    const along = (x: number, y: number) => (x - A.x) * u.x + (y - A.y) * u.y;
    const across = (x: number, y: number) => -(x - A.x) * u.y + (y - A.y) * u.x;
    const head = line.head.kind === 'polygon' ? line.head.p : [];
    const shaft = (x: number, y: number) => {
      const [s, n] = [along(x, y), across(x, y)];
      if (kind === 'recommendation') return s >= 0 && s <= Ld && Math.abs(n) <= h;
      if (kind === 'implementation')
        return s >= 0 && s <= Ld && Math.abs(n) <= h && s - 20 * Math.floor(s / 20) <= 12;
      for (let k = 0; 8 * k <= Ld; k++)
        if (Math.hypot(x - A.x - 8 * k * u.x, y - A.y - 8 * k * u.y) <= h) return true;
      return false;
    };
    const bar = (x: number, y: number, turn: number) => {
      const v = { x: Math.cos(th + turn), y: Math.sin(th + turn) };
      const c = { x: A.x + (Ld / 2) * u.x, y: A.y + (Ld / 2) * u.y };
      const [s, n] = [(x - c.x) * v.x + (y - c.y) * v.y, -(x - c.x) * v.y + (y - c.y) * v.x];
      return Math.abs(s) <= 8 && Math.abs(n) <= h;
    };
    const oracle = (x: number, y: number) =>
      shaft(x, y) ||
      inPolygon(head, x, y) ||
      (superseded && (bar(x, y, Math.PI / 3) || bar(x, y, -Math.PI / 3)));
    const gold = (x: number, y: number) => prims.some((p) => sdf(p, x, y) <= 0);
    return { prims, oracle, gold, box: { x0: 12, x1: 132, y0: 22, y1: 72 } };
  };

  it('S10 each kind draws its Y1 shaft, a superseded line its Y2 strike, and every line its head', () => {
    const bad: string[] = [];
    for (const kind of ['recommendation', 'implementation', 'supporting'])
      for (const superseded of [false, true]) {
        const { oracle, gold, box } = oblique(kind, superseded);
        const off = disagreements(box, 0.19, gold, oracle);
        if (off.length > 0)
          bad.push(
            `${kind}${superseded ? ' superseded' : ''}: ${String(off.length)} points, first (${off[0]?.x.toFixed(2) ?? ''}, ${off[0]?.y.toFixed(2) ?? ''})`,
          );
      }
    expect(bad).toEqual([]);
    expect(() => oblique('rule', false)).toThrow(/unknown line kind rule/);
  });

  it('S11 highlighted lines paint in their own group above the others', () => {
    const dpr = 3;
    const across = expectLine({
      a: { x: 4, y: 20 },
      b: { x: 60, y: 20 },
      radius: 3,
      bend: 0,
      dpr,
      lineWidth: 1.5,
    });
    const down = expectLine({
      a: { x: 30, y: 2 },
      b: { x: 30, y: 50 },
      radius: 3,
      bend: 0,
      dpr,
      lineWidth: 2.5,
    });
    const style = { kind: 'recommendation', superseded: false, dpr, axis: { x: 1, y: 0 } };
    const edge = [120, 131, 143];
    const highlight = [23, 27, 33];
    const groups = lineGroups(
      [
        { prims: styledPrimitives(down, style), highlighted: true },
        { prims: styledPrimitives(across, style), highlighted: false },
      ],
      { edge, highlight },
    );
    const solids = solidsOf(192, 156, { x: 0, y: 0 }, groups);
    const at = (x: number, y: number) => groups[(solids[y * 192 + x] ?? 0) - 1];
    // device px: the crossing at (90, 60), the ordinary line alone at x = 36, the highlight alone at y = 120
    expect(at(89, 59)?.name).toBe('highlight');
    expect(at(89, 59)?.colour).toEqual(highlight);
    expect(at(36, 59)?.name).toBe('edge');
    expect(at(89, 120)?.name).toBe('highlight');
  });

  it('S12 a strike at |P| = 0 turns from the given source → target axis; without one it throws by name', () => {
    const dpr = 2;
    const axis = { x: 0.6, y: 0.8 };
    const line = expectLine({
      a: { x: 10, y: 10 },
      b: { x: 13.6, y: 14.8 },
      radius: 5,
      bend: 0,
      dpr,
      lineWidth: 1.5,
    });
    const prims = styledPrimitives(line, { kind: 'recommendation', superseded: true, dpr, axis });
    const bars = prims.filter((p) => p.kind === 'polygon').slice(0, 2);
    const turns = bars.map((p) => {
      const [q0, q1] =
        p.kind === 'polygon'
          ? [p.p[0] as Point, p.p[1] as Point]
          : [
              { x: 0, y: 0 },
              { x: 0, y: 0 },
            ];
      const along = Math.atan2(q1.y - q0.y, q1.x - q0.x) - Math.atan2(axis.y, axis.x);
      return Math.round((Math.atan2(Math.sin(along), Math.cos(along)) * 180) / Math.PI);
    });
    expect(turns.sort((x, y) => x - y)).toEqual([-60, 60]);
    expect(
      Math.hypot(
        bars[0]?.kind === 'polygon' ? (bars[0].p[1] as Point).x - (bars[0].p[0] as Point).x : 0,
        bars[0]?.kind === 'polygon' ? (bars[0].p[1] as Point).y - (bars[0].p[0] as Point).y : 0,
      ),
    ).toBeCloseTo(16, 9);
    expect(() => strikeBars({ a: { x: 3, y: 3 }, c: null, b: { x: 3, y: 3 } }, 1.5, dpr)).toThrow(
      /no length and no direction/,
    );
  });
});

// k3st part (6): each case from the gold's own contract (`## Gold`, Y1–Y3) or an independent oracle, for the behaviour
// the first Stryker read left unexercised.
describe('k3st styled gold (part 6)', () => {
  it("S13 a retrace's turn takes the one-sided tangent leaving it; a straight path its chord; no length throws", () => {
    // P runs from (1, 2) out along (2, 1) and back: its speed vanishes at t = 5/9, where it turns.
    const p: Path = { a: { x: 1, y: 2 }, c: { x: 11, y: 7 }, b: { x: 3, y: 3 } };
    const turn = 5 / 9;
    // B(t* + δ) − B(t*) = B′(t*)δ + (a − 2c + b)δ² for a quadratic, B′(t*) = 0: a finite δ reads the direction exactly.
    const [q0, q1] = [pointAt(p, turn), pointAt(p, turn + 0.01)];
    const len = Math.hypot(q1.x - q0.x, q1.y - q0.y);
    const leaving = { x: (q1.x - q0.x) / len, y: (q1.y - q0.y) / len };
    const u = tangentAt(p, turn);
    expect([u.x, u.y].map((v) => v.toFixed(6))).toEqual(
      [leaving.x, leaving.y].map((v) => v.toFixed(6)),
    );
    const chord = tangentAt({ a: { x: 1, y: 2 }, c: null, b: { x: 4, y: 6 } }, 0.3);
    expect([chord.x, chord.y]).toEqual([0.6, 0.8]);
    expect(() =>
      tangentAt({ a: { x: 1, y: 1 }, c: { x: 1, y: 1 }, b: { x: 1, y: 1 } }, 0.5),
    ).toThrow(/no length and no direction/);
  });

  it('S14 a quadratic whose control sits on its chord midpoint measures and projects as the chord', () => {
    const p: Path = { a: { x: 2, y: 3 }, c: { x: 8, y: 11 }, b: { x: 14, y: 19 } };
    expect(arcLength(p, 0.3)).toBeCloseTo(6, 12);
    expect(arcLength(p)).toBeCloseTo(20, 12);
    // P(0.25) = (5, 7), 3 device px along the unit normal (−0.8, 0.6)
    const [foot] = feet(p, { x: 2.6, y: 8.8 });
    expect(feet(p, { x: 2.6, y: 8.8 })).toHaveLength(1);
    expect(foot?.t).toBeCloseTo(0.25, 12);
    expect(foot?.d).toBeCloseTo(3, 12);
    expect(feet(p, { x: 16.4, y: 22.2 })).toEqual([]);
  });

  it('S15 the feet of a point are the zeros of (q − B(t))·B′(t) on [0, 1], against a sampled sign-change oracle', () => {
    const coordinate = fc.integer({ min: -50, max: 50 });
    const point = fc.record({ x: coordinate, y: coordinate });
    const g = (p: Path & { c: Point }, q: Point, t: number) => {
      const at = pointAt(p, t);
      const vx = 2 * (p.c.x - p.a.x + t * (p.a.x - 2 * p.c.x + p.b.x));
      const vy = 2 * (p.c.y - p.a.y + t * (p.a.y - 2 * p.c.y + p.b.y));
      return (q.x - at.x) * vx + (q.y - at.y) * vy;
    };
    let three = 0;
    holds(
      fc.property(point, point, point, point, (a, c, b, q) => {
        const p = { a, c, b };
        fc.pre(Math.hypot(a.x - 2 * c.x + b.x, a.y - 2 * c.y + b.y) > 1);
        const n = 20_000;
        const values = Array.from({ length: n + 1 }, (_, i) => g(p, q, i / n));
        const top = Math.max(...values.map(Math.abs));
        fc.pre(top > 0);
        const roots: number[] = [];
        const near = new Set<number>();
        for (let i = 0; i < n; i++) {
          const [u, v] = [values[i] ?? 0, values[i + 1] ?? 0];
          if (u === 0 || Math.sign(u) === Math.sign(v)) continue;
          let [lo, hi] = [i / n, (i + 1) / n];
          for (let k = 0; k < 80; k++) {
            const mid = (lo + hi) / 2;
            if (Math.sign(g(p, q, mid)) === Math.sign(u)) lo = mid;
            else hi = mid;
          }
          roots.push((lo + hi) / 2);
          for (const j of [i - 1, i, i + 1, i + 2]) near.add(j);
        }
        // A tangency (a double root) or a root at an end is a tie the sampled oracle cannot decide.
        fc.pre(values.every((v, i) => near.has(i) || Math.abs(v) > 1e-6 * top));
        fc.pre(roots.every((t) => t > 1e-6 && t < 1 - 1e-6));
        fc.pre(roots.every((t, i) => i === 0 || t - (roots[i - 1] ?? 0) > 1e-3));
        if (roots.length === 3) three += 1;
        const got = feet(p, q).sort((m, k) => m.t - k.t);
        return (
          got.length === roots.length &&
          got.every((f, i) => {
            const at = pointAt(p, roots[i] ?? 0);
            return (
              Math.abs(f.t - (roots[i] ?? 0)) < 1e-8 &&
              Math.abs(f.d - Math.hypot(q.x - at.x, q.y - at.y)) < 1e-7
            );
          })
        );
      }),
    );
    // The generator reaches the inner side of a bend, where three feet stand.
    expect(three).toBeGreaterThan(0);
  });

  it('S16 Y1 implementation runs: 6 on 4 off CSS from the source, scaled by DPR; a zero-length last run draws nothing', () => {
    const straight = (length: number): Path => ({
      a: { x: 0, y: 0 },
      c: null,
      b: { x: length, y: 0 },
    });
    const spans = (p: Path, dpr: number) => dashRuns(p, dpr).map((r) => [r.s0, r.s1]);
    expect(spans(straight(40), 2)).toEqual([
      [0, 12],
      [20, 32],
    ]);
    expect(spans(straight(42), 2)).toEqual([
      [0, 12],
      [20, 32],
      [40, 42],
    ]);
    expect(spans(straight(53), 2)).toEqual([
      [0, 12],
      [20, 32],
      [40, 52],
    ]);
  });

  it('S17 a strike centres on P(|P|/2) and turns ±60° from the tangent there, on an asymmetric curve', () => {
    const p: Path = { a: { x: 0, y: 0 }, c: { x: 60, y: 80 }, b: { x: 200, y: 10 } };
    // Independent of the gold: the half length by a 2·10⁵-chord polyline, the tangent by a central difference.
    const n = 200_000;
    const half = polyline(p, n) / 2;
    let [sum, t] = [0, 0];
    for (let i = 1; i <= n && sum < half; i++) {
      const [u, v] = [pointAt(p, (i - 1) / n), pointAt(p, i / n)];
      const piece = Math.hypot(v.x - u.x, v.y - u.y);
      t = sum + piece >= half ? (i - 1 + (half - sum) / piece) / n : i / n;
      sum += piece;
    }
    const [m, l, r] = [pointAt(p, t), pointAt(p, t - 1e-6), pointAt(p, t + 1e-6)];
    const along = Math.atan2(r.y - l.y, r.x - l.x);
    const { centre, tangent, bars } = strikeBars(p, 1.5, 2);
    expect(Math.hypot(centre.x - m.x, centre.y - m.y)).toBeLessThan(1e-4);
    expect(Math.abs(Math.atan2(tangent.y, tangent.x) - along)).toBeLessThan(1e-6);
    const turns = bars.map((q) => {
      const [q0, q1] = [q[0] as Point, q[1] as Point];
      const d = Math.atan2(q1.y - q0.y, q1.x - q0.x) - along;
      return Math.round((Math.atan2(Math.sin(d), Math.cos(d)) * 180) / Math.PI);
    });
    expect(turns).toEqual([60, -60]);
    for (const q of bars) {
      const [q0, q1, q2] = [q[0] as Point, q[1] as Point, q[2] as Point];
      expect(Math.hypot(q1.x - q0.x, q1.y - q0.y)).toBeCloseTo(16, 9);
      expect(Math.hypot(q2.x - q1.x, q2.y - q1.y)).toBeCloseTo(3, 9);
    }
  });

  it('S18 matched frames: a size difference in either dimension, an alpha-only change, the first differing pixel', () => {
    const blank = (width: number, height: number) => ({
      width,
      height,
      rgba: new Uint8Array(4 * width * height).fill(200),
    });
    const a = blank(4, 3);
    expect(matchedFrames(a, blank(5, 3))).toEqual({ equal: false, diff: Infinity, first: 0 });
    expect(matchedFrames(a, blank(4, 2))).toEqual({ equal: false, diff: Infinity, first: 0 });
    const b = blank(4, 3);
    b.rgba[3] = 0;
    b.rgba[4 * 5 + 3] = 0;
    b.rgba[4 * 11] = 0;
    expect(matchedFrames(a, b)).toEqual({ equal: false, diff: 3, first: 0 });
  });

  it('S19 dot inventory and harmonic read an image at its device offset; ink beyond a cell and an empty disk', () => {
    const offset = { x: 7, y: -3 };
    const train: Path = { a: { x: 10, y: 10.5 }, c: null, b: { x: 190, y: 10.5 } };
    const shifted = (shift: number, extra: Point[] = []) => {
      const centres = Array.from({ length: 16 }, (_, k) => ({ x: 10 + 12 * k + shift, y: 10.5 }));
      return raster(210, 22, (x, y) =>
        [...centres, ...extra].some(
          (c) => Math.hypot(x + offset.x - c.x, y + offset.y - c.y) <= 2.25,
        ),
      );
    };
    const centres = Array.from({ length: 16 }, (_, k) => ({ x: 10 + 12 * k, y: 10.5 }));
    const disks = centres.map((c) => ({ c, r: 2.25 }));
    const whole = diskInventory(shifted(0), offset, disks, { fg, bg });
    expect(whole.every((d) => d.ok)).toBe(true);
    // A blob 3.9 device px past the last disk's rim belongs to no cell; a train 0.6 px late misses every centroid.
    const blob = diskInventory(shifted(0, [{ x: 10 + 12 * 15 + 8.4, y: 10.5 }]), offset, disks, {
      fg,
      bg,
    });
    expect(blob.map((d) => d.mass)).toEqual(whole.map((d) => d.mass));
    expect(diskInventory(shifted(0.6), offset, disks, { fg, bg }).some((d) => d.ok)).toBe(false);
    const empty = diskInventory(
      raster(30, 22, () => false),
      offset,
      [{ c: { x: 20, y: 10 }, r: 2.25 }],
      {
        fg,
        bg,
      },
    );
    expect(empty).toEqual([{ mass: 0, gold: Math.PI * 2.25 * 2.25, off: Infinity, ok: false }]);
    const at = { fg, bg, dpr: 3, from: 0, to: 180, h: 2.25 };
    expect(harmonic(shifted(0), offset, train, at)).toBeGreaterThan(0.5);
    expect(harmonic(shifted(6), offset, train, at)).toBeLessThan(-0.5);
    // Ink farther than h + 1 from P never enters the harmonic; a window holding no ink reads 0.
    const far = shifted(
      0,
      Array.from({ length: 16 }, (_, k) => ({ x: 16 + 12 * k, y: 16.5 })),
    );
    expect(harmonic(far, offset, train, at)).toBeCloseTo(
      harmonic(shifted(0), offset, train, at),
      12,
    );
    expect(harmonic(shifted(0), offset, train, { ...at, from: 400, to: 500 })).toBe(0);
    // A window over the first three dots alone, phase intact.
    expect(harmonic(shifted(0), offset, train, { ...at, from: 0, to: 25 })).toBeGreaterThan(0.5);
  });

  it('S20 dot inventory reads all three channels of each pixel at its own index', () => {
    // A 5 × 5 block of foreground on the background: 25 device px of ink, every pixel α = 1.
    const image = raster(20, 20, (x, y) => x >= 6 && x < 11 && y >= 6 && y < 11);
    const [d] = diskInventory(image, { x: 0, y: 0 }, [{ c: { x: 8.5, y: 8.5 }, r: 2.82 }], {
      fg,
      bg,
    });
    expect(d?.mass).toBeCloseTo(25, 9);
    expect(d?.off).toBeCloseTo(0, 9);
  });

  it('S21 lobe windows: four quadrants of the tangent frame, the shaft band and the normal axis left out', () => {
    const frame = { centre: { x: 20.5, y: 20.5 }, tangent: { x: 1, y: 0 }, dpr: 2, h: 1.5 };
    const full = lobes(() => 1, frame);
    // Symmetric about both axes: the samples on the normal axis (lx = 0) join no window.
    expect(new Set(full.map((w) => w.mass)).size).toBe(1);
    expect(full.map((w) => [Math.sign(w.x), Math.sign(w.y)])).toEqual([
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]);
    // Each window = 0 < |x| ≤ 10, 2.5 < |y| ≤ 10: area 75, centroid (5, 6.25) by symmetry.
    const fine = lobes(() => 1, {
      ...frame,
      centre: { x: 20.3, y: 19.8 },
      tangent: { x: 0.6, y: 0.8 },
      step: 1 / 16,
    });
    for (const w of fine) {
      expect(w.mass).toBeCloseTo(75, 0);
      expect(Math.abs(w.x)).toBeCloseTo(5, 1);
      expect(Math.abs(w.y)).toBeCloseTo(6.25, 1);
    }
    const band = lobes(
      (x, y) => (Math.abs(-(x - 20.5) * 0 + (y - 20.5) * 1) <= 2.5 ? 1 : 0),
      frame,
    );
    expect(band.map((w) => w.mass)).toEqual([0, 0, 0, 0]);
    expect(band.every((w) => Number.isNaN(w.x) && Number.isNaN(w.y))).toBe(true);
    const corner = lobes((x, y) => (x > 20.5 && y > 20.5 ? 1 : 0), frame);
    expect(corner.map((w) => w.mass > 0)).toEqual([true, false, false, false]);
  });

  it('S22 a curved run is held as pieces whose offset edges both lie within CHORD of the offset curves', () => {
    const bad: string[] = [];
    const h = 2.25;
    for (const p of [
      { a: { x: 0, y: 0 }, c: { x: 60, y: 40 }, b: { x: 120, y: 0 } },
      { a: { x: 0, y: 0 }, c: { x: 60, y: -40 }, b: { x: 120, y: 0 } },
      { a: { x: 0, y: 0 }, c: { x: 200, y: 10 }, b: { x: 0, y: 20 } },
    ] as (Path & { c: Point })[]) {
      const run = { t0: 0.3, t1: 0.7 };
      const prim = runPrimitive(p, run, h);
      if (prim.kind !== 'curve') throw new Error('a curved run is a curve');
      const n = prim.pieces.length;
      for (const [k, piece] of prim.pieces.entries()) {
        const [ta, tb] = [
          run.t0 + ((run.t1 - run.t0) * k) / n,
          run.t0 + ((run.t1 - run.t0) * (k + 1)) / n,
        ];
        const tm = (ta + tb) / 2;
        const [q, u] = [pointAt(p, tm), tangentAt(p, tm)];
        const [pa, pb] = [pointAt(p, ta), pointAt(p, tb)];
        if (
          Math.hypot(piece.a.x - pa.x, piece.a.y - pa.y) > 1e-9 ||
          Math.hypot(piece.b.x - pb.x, piece.b.y - pb.y) > 1e-9
        )
          bad.push(`piece ${String(k)} ends`);
        const quad = piece.quad as Point[];
        for (const [side, e0, e1] of [
          [1, quad[0], quad[1]],
          [-1, quad[3], quad[2]],
        ] as [number, Point, Point][]) {
          const o = { x: q.x - side * h * u.y, y: q.y + side * h * u.x };
          const ex = e1.x - e0.x;
          const ey = e1.y - e0.y;
          const s = Math.max(
            0,
            Math.min(1, ((o.x - e0.x) * ex + (o.y - e0.y) * ey) / (ex * ex + ey * ey)),
          );
          const d = Math.hypot(o.x - e0.x - s * ex, o.y - e0.y - s * ey);
          if (d > CHORD + 1e-12)
            bad.push(`piece ${String(k)} side ${String(side)}: ${d.toFixed(4)}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('S23 a curved line dashes along P itself; a shaft of another kind throws by name; groups split by highlight', () => {
    const dpr = 2;
    const curved = expectLine({
      a: { x: 10, y: 10 },
      b: { x: 90, y: 30 },
      radius: 5,
      bend: 6,
      dpr,
      lineWidth: 1.5,
    });
    if (curved.stroke.kind !== 'curve') throw new Error('a bent line is a curve');
    const p: Path = { a: curved.stroke.a, c: curved.stroke.c, b: curved.stroke.b };
    const runs = styledPrimitives(curved, {
      kind: 'implementation',
      superseded: false,
      dpr,
      axis: { x: 1, y: 0 },
    }).slice(0, -1);
    expect(runs.length).toBeGreaterThan(3);
    // P sampled once, from its own control points: 10⁵ equal-parameter points.
    const n = 100_000;
    const c = curved.stroke.c;
    const xs = new Float64Array(n + 1);
    const ys = new Float64Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      xs[i] = (1 - t) ** 2 * p.a.x + 2 * (1 - t) * t * c.x + t * t * p.b.x;
      ys[i] = (1 - t) ** 2 * p.a.y + 2 * (1 - t) * t * c.y + t * t * p.b.y;
    }
    const onP = (q: Point) => {
      let best = Infinity;
      for (let i = 0; i <= n; i++)
        best = Math.min(best, Math.hypot((xs[i] ?? NaN) - q.x, (ys[i] ?? NaN) - q.y));
      return best;
    };
    for (const run of runs) {
      expect(run.kind).toBe('curve');
      if (run.kind !== 'curve') continue;
      expect(onP(run.a)).toBeLessThan(0.01);
      expect(onP(run.b)).toBeLessThan(0.01);
    }
    const style = { kind: 'implementation', superseded: false, dpr, axis: { x: 1, y: 0 } };
    expect(() =>
      styledPrimitives(
        { stroke: { kind: 'disk', c: { x: 0, y: 0 }, r: 2 }, head: curved.head },
        style,
      ),
    ).toThrow(/a line's shaft is a stroke or a curve, not a disk/);
    const [A, B] = [curved.head, curved.stroke];
    const groups = lineGroups(
      [
        { prims: [A], highlighted: true },
        { prims: [B], highlighted: false },
      ],
      { edge: [1, 2, 3], highlight: [4, 5, 6] },
    );
    expect(groups.map((g) => [g.name, g.prims])).toEqual([
      ['edge', [B]],
      ['highlight', [A]],
    ]);
  });

  it('S24 the dot harmonic (d = 2): dots at s = 8k read +1, at 8k + 4 read −1, at 8k + 1 read cos 45°; only feet in [from, to] within h + 1 of P count, h + 1 itself included', () => {
    const W = 40;
    const img = (inked: (x: number, y: number) => boolean) => {
      const rgba = new Uint8ClampedArray(W * 6 * 4);
      for (let y = 0; y < 6; y++)
        for (let x = 0; x < W; x++) rgba.set([...(inked(x, y) ? fg : bg), 255], 4 * (y * W + x));
      return { width: W, height: 6, rgba };
    };
    // At offset −0.5 pixel (x, y) reads at (x, y): on row 3 its foot sits at s = x.
    const off = { x: -0.5, y: -0.5 };
    const P: Path = { a: { x: 0, y: 3 }, c: null, b: { x: 40, y: 3 } };
    const at = (from: number, to: number, h = 1) => ({ fg, bg, dpr: 2, from, to, h });
    const phase = (k: number) => (x: number, y: number) => y === 3 && x % 8 === k;
    expect(harmonic(img(phase(0)), off, P, at(0, 40))).toBeCloseTo(1, 12);
    expect(harmonic(img(phase(4)), off, P, at(0, 40))).toBeCloseTo(-1, 12);
    expect(harmonic(img(phase(1)), off, P, at(0, 40))).toBeCloseTo(Math.SQRT1_2, 12);
    const window = (x: number, y: number) => y === 3 && [0, 12, 20, 28, 32].includes(x);
    expect(harmonic(img(window), off, P, at(10, 30))).toBeCloseTo(-1, 12);
    const rim = (x: number, y: number) => (y === 3 && x % 8 === 0) || (y === 1 && x % 8 === 4);
    expect(harmonic(img(rim), off, P, at(0, 40))).toBeCloseTo(0, 12);
  });

  it('S25 dot inventory: ink beyond r + 1.5 of every disk is left out; a disk with mass 10 % off fails, within passes; a disk at the image edge reads no pixel past it', () => {
    const W = 24;
    const paint = (
      disk: { c: Point; r: number },
      cell: { c: Point; r: number },
      extra = (_x: number, _y: number) => false,
    ) => {
      const rgba = new Uint8ClampedArray(W * W * 4);
      let mass = 0;
      for (let y = 0; y < W; y++)
        for (let x = 0; x < W; x++) {
          let n = 0;
          for (let i = 0; i < 8; i++)
            for (let j = 0; j < 8; j++)
              if (Math.hypot(x + (i + 0.5) / 8 - disk.c.x, y + (j + 0.5) / 8 - disk.c.y) <= disk.r)
                n++;
          const a = extra(x, y) ? 1 : n / 64;
          if (Math.hypot(x + 0.5 - cell.c.x, y + 0.5 - cell.c.y) <= cell.r + 1.5) mass += a;
          rgba.set([...fg.map((f, k) => f * a + (bg[k] ?? 0) * (1 - a)), 255], 4 * (y * W + x));
        }
      return { image: { width: W, height: W, rgba }, mass };
    };
    const read = (
      disk: { c: Point; r: number },
      cell = disk,
      extra?: (x: number, y: number) => boolean,
    ) => {
      const { image, mass } = paint(disk, cell, extra);
      const [got] = diskInventory(image, { x: 0, y: 0 }, [cell], { fg, bg });
      return { got, mass };
    };
    const c = { x: 10, y: 10 };
    const block = read({ c, r: 3 }, { c, r: 3 }, (x, y) => x >= 16 && x <= 18 && y >= 9 && y <= 11);
    expect(block.got?.ok).toBe(true);
    expect(block.got?.mass).toBeCloseTo(9 * Math.PI, 0);
    expect(read({ c, r: 3.3 }, { c, r: 3 }).got?.ok).toBe(false);
    expect(read({ c, r: 3.1 }, { c, r: 3 }).got?.ok).toBe(true);
    const corner = { c: { x: 22, y: 22 }, r: 3 };
    const edge = read(corner);
    expect(edge.got?.mass).toBeCloseTo(edge.mass, 1);
  });

  it('S26 lobe windows at a step of 1 read pixel centres, the band edge h + 1 itself left out', () => {
    const w = lobes((x, y) => (x > 10 && y > 10 ? 1 : 0), {
      centre: { x: 10, y: 10 },
      tangent: { x: 1, y: 0 },
      dpr: 2,
      h: 1.5,
    });
    expect(w[0]).toEqual({ mass: 70, x: 5, y: 6.5 });
    expect(w.slice(1).map((m) => m.mass)).toEqual([0, 0, 0]);
  });

  it("S27 a curved run's primitive is P over [t0, t1]: its control is P's blossom there, so the quadratic it spans meets P at every parameter; no piece carries a cut", () => {
    const P: Path = { a: { x: 0, y: 0 }, c: { x: 40, y: 30 }, b: { x: 90, y: 0 } };
    const prim = runPrimitive(P, { t0: 0.2, t1: 0.7 }, 0.75);
    if (prim.kind !== 'curve') throw new Error('a curved run is a curve');
    for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      const q = pointAt({ a: prim.a, c: prim.c, b: prim.b }, u);
      const r = pointAt(P, 0.2 + 0.5 * u);
      expect(q.x).toBeCloseTo(r.x, 9);
      expect(q.y).toBeCloseTo(r.y, 9);
    }
    expect(prim.pieces.every((x) => x.cuts.length === 0)).toBe(true);
  });
});

describe("k3st part (6e) consultant-35's specified rows: the gold's roots, inverse, tangents, ties, sweeps and readers", () => {
  const q = (x: number, y: number): Point => ({ x, y });
  const quad = (a: Point, c: Point, b: Point): Path => ({ a, c, b });
  const hor = (n: number): Path => ({ a: q(0, 0), c: null, b: q(n, 0) });
  /** P(t) by its Bernstein form. */
  const at = (p: Path, t: number) => {
    const c = p.c ?? q((p.a.x + p.b.x) / 2, (p.a.y + p.b.y) / 2);
    const [u, m, v] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
    return q(u * p.a.x + m * c.x + v * p.b.x, u * p.a.y + m * c.y + v * p.b.y);
  };
  /** A quadratic's arc length in closed form, off its collinear case: |B| (G(t - u0) - G(-u0)). */
  const closedArc = (p: Path, t: number) => {
    const c = p.c ?? p.a;
    const A = q(c.x - p.a.x, c.y - p.a.y);
    const B = q(p.a.x - 2 * c.x + p.b.x, p.a.y - 2 * c.y + p.b.y);
    const bb = B.x * B.x + B.y * B.y;
    const u0 = -(A.x * B.x + A.y * B.y) / bb;
    const d = Math.abs(A.x * B.y - A.y * B.x) / bb;
    const G = (v: number) => v * Math.hypot(v, d) + d * d * Math.asinh(v / d);
    return Math.sqrt(bb) * (G(t - u0) - G(-u0));
  };

  it('S28 feet + runContains: a point on P inside its run is ink wherever the cubic nears degenerate — near-affine curves, a vanishing cubic term — and at a double and a triple root of the foot equation', () => {
    const t = 1 / 256;
    const centre = (p: Path, s = t) =>
      runContains(p, { t0: s - 0.002, t1: s + 0.002 }, 0.75, at(p, s));
    const near = [
      quad(q(0, 0), q(1, 0.25), q(2 - 2 ** -24, 0.5 - 2 ** -24)),
      quad(q(0, 0), q(1, 0.25), q(2 - 2 ** -46, 0.5 + 2 ** -46)),
      quad(q(0, 0), q(1, 0.25), q(2 - 2 ** -43, 0.5 - 2 ** -43)),
      quad(q(0, 0), q(512, 128), q(1024, 256 - 2 ** -35)),
      quad(q(0, 0), q(1, 0), q(2, 2 ** -250)),
    ];
    for (const p of near) expect(centre(p)).toBe(true);
    expect(centre(quad(q(0, 0), q(4096, 1024), q(8192 - 2 ** -35, 2048 + 2 ** -35)), 0.25)).toBe(
      true,
    );
    // P = (4u, 4u²), u = t - 1/2: (q - P)·P′ / 4 = -8 (u - 1/4)² (u + 1/2), so t = 3/4 is a double root, d = √7.8125.
    const double = quad(q(-2, 1), q(0, -1), q(2, 1));
    expect(runContains(double, { t0: 0.745, t1: 0.755 }, 3.75, q(-0.25, 2.75))).toBe(true);
    // P = (4u, 8u²): q = (0, 1) is the vertex's centre of curvature, a triple root at t = 1/2, d = 1.
    const triple = quad(q(-2, 2), q(0, -2), q(2, 2));
    expect(runContains(triple, { t0: 0.1, t1: 0.9 }, 1.5, q(0, 1))).toBe(true);
    expect(
      feet(triple, q(0, 1), 0.1, 0.9).some(
        (f) => Math.abs(f.t - 0.5) < 1e-9 && Math.abs(f.d - 1) < 1e-9,
      ),
    ).toBe(true);
    // P = (4t, 4t²): the foot of (1, 2) is t = 1/2 at √2.
    const par = quad(q(0, 0), q(2, 0), q(4, 4));
    expect(runContains(par, { t0: 0.25, t1: 0.75 }, 1.5, q(1, 2))).toBe(true);
    expect(
      feet(par, q(1, 2), 0.25, 0.75).some(
        (f) => Math.abs(f.t - 0.5) < 1e-9 && Math.abs(f.d - Math.SQRT2) < 1e-9,
      ),
    ).toBe(true);
  });

  it('S29 arcLength + atLength: inverses within 1e-9 device px on near-straight and sharply bent curves and on a plateau of adjacent parameters; the closed form at a zero shift; s clamped to [0, |P|]', () => {
    // |L(t) - 2√5 t| ≤ t²|B| < 2e-13 (the triangle inequality), so the inverse is .37 to 5e-14.
    const straightish = quad(q(0, 0), q(1, 2), q(2 + 2 ** -40, 4 + 2 ** -40));
    expect(Math.abs(atLength(straightish, 0.37 * 2 * Math.sqrt(5)) - 0.37)).toBeLessThan(2.5e-10);
    // Collinear and forward: L(t) = 2t + e t² exactly.
    for (const e of [2 ** -20, 2 ** -25]) {
      const p = quad(q(0, 0), q(1, 0), q(2 + e, 0));
      const s = 0.2 + e * 0.01;
      const t = atLength(p, s);
      expect(Math.abs(2 * t + e * t * t - s)).toBeLessThanOrEqual(1e-9);
    }
    const zeroShift = quad(q(0, 0), q(0, 1), q(1, 2));
    expect(Math.abs(arcLength(zeroShift, 1) - (Math.SQRT2 + Math.asinh(1)))).toBeLessThanOrEqual(
      1e-9,
    );
    expect(
      Math.abs(arcLength(zeroShift, 0.37) - (0.37 * Math.sqrt(1 + 0.37 ** 2) + Math.asinh(0.37))),
    ).toBeLessThanOrEqual(1e-9);
    const bent = quad(q(0, 0), q(8, 0), q(-5.621621621621621, 0.005259313367421476));
    const s = closedArc(bent, 0.83);
    expect(Math.abs(closedArc(bent, atLength(bent, s)) - s)).toBeLessThanOrEqual(1e-9);
    expect(atLength(hor(4), -1)).toBe(0);
    expect(atLength(hor(4), 5)).toBe(1);
    // s lies strictly between L at two adjacent doubles, each 1.16e-10 away: bisection must stop there.
    const affine = quad(q(0, 0), q(1e6, 0), q(2e6, 0));
    expect(
      Math.abs(2e6 * atLength(affine, 1000488.2812500001) - 1000488.2812500001),
    ).toBeLessThanOrEqual(1e-9);
  });

  it("S30 tangentAt + runPrimitive: P′'s own direction where it is 1e-12 long, either one-sided axis at an exact retrace's stop, the chord's on an affine quadratic too short for P′; zero arc length at a stationary start; a run's control is P's blossom", () => {
    const t0 = tangentAt(quad(q(0, 0), q(0, 5e-13), q(1, 1e-12)), 0);
    expect([t0.x, t0.y]).toEqual([0, 1]);
    const stop = tangentAt(quad(q(0, 0), q(5e-13, 0), q(0, 0)), 0.5);
    expect([Math.abs(stop.x), stop.y]).toEqual([1, 0]);
    const tiny = tangentAt(quad(q(0, 0), q(2 ** -43, 0), q(2 ** -42, 0)), 0.5);
    expect([tiny.x, tiny.y]).toEqual([1, 0]);
    expect(arcLength(quad(q(0, 0), q(0, 0), q(1, 0)), 0)).toBe(0);
    // The blossom at (1/4, 3/4): 0.625 c + 0.1875 b.
    const run = runPrimitive(quad(q(0, 0), q(1, 2), q(3, 4)), { t0: 0.25, t1: 0.75 }, 0.75);
    if (run.kind !== 'curve') throw new Error('a curved run is a curve');
    expect(run.c.x).toBeCloseTo(1.1875, 12);
    expect(run.c.y).toBeCloseTo(2, 12);
  });

  it('S31 ties: a dot centre 1e-6 short of |P| (just inside the tie) is drawn; dash runs at a DPR under 1', () => {
    // The double just above 4 - 1e-6: 4 - L = 9.99999999696e-7 lies within the tie.
    const L = 3.9999990000000003;
    expect(4 - L).toBeLessThanOrEqual(1e-6);
    expect(dotCentres(hor(L), 1)).toHaveLength(2);
    expect(dashRuns(hor(11), 0.5).map((r: { s0: number; s1: number }) => [r.s0, r.s1])).toEqual([
      [0, 3],
      [5, 8],
      [10, 11],
    ]);
  });

  it("S32 runContains: a point on the run's end normal at its half-width, and one at the half-width inside, are ink", () => {
    expect(runContains(hor(4), { t0: 0.25, t1: 0.75 }, 0.75, q(3, 0.75))).toBe(true);
    expect(runContains(hor(4), { t0: 0.25, t1: 0.75 }, 0.75, q(2, 0.75))).toBe(true);
  });

  it('S33 runPrimitive: a full run whose control has a zero coordinate, and an affine one, sweep at least one quad', () => {
    for (const p of [
      quad(q(-1, 0), q(0, 1), q(1, 0)),
      quad(q(0, -1), q(1, 0), q(0, 1)),
      quad(q(0, 0), q(1, 0), q(2, 0)),
    ]) {
      const run = runPrimitive(p, { t0: 0, t1: 1 }, 0.75);
      expect(run.kind === 'curve' ? run.pieces.length : 0).toBeGreaterThan(0);
    }
  });

  describe('the pixel readers', () => {
    const paint = { fg: [0, 0, 0], bg: [255, 255, 255] };
    const image = (w: number, h: number, ink: number[] = []) => ({
      width: w,
      height: h,
      rgba: Uint8Array.from({ length: 4 * w * h }, (_, i) =>
        i % 4 === 3 || !ink.includes(i >>> 2) ? 255 : 0,
      ),
    });

    it('S34 diskInventory: a pixel exactly r + 1.5 from its disk counts; a mass exactly 1 off the gold and a centroid exactly .45 off pass', () => {
      expect(
        diskInventory(image(1, 1, [0]), q(2, -0.5), [{ c: q(0, 0), r: 1 }], paint)[0]?.mass,
      ).toBe(1);
      const [mass] = diskInventory(
        image(2, 1, [0, 1]),
        q(-0.5, -0.5),
        [{ c: q(0.5, 0), r: Math.sqrt(3 / Math.PI) }],
        paint,
      );
      expect([mass?.mass, mass?.gold, mass?.ok]).toEqual([2, 3, true]);
      const [off] = diskInventory(
        image(1, 1, [0]),
        q(-0.5, -0.5),
        [{ c: q(0.45, 0), r: 0.56 }],
        paint,
      );
      expect([off?.off, off?.ok]).toEqual([0.45, true]);
    });

    it('S35 harmonic: no ink reads 0 within the image and past its last row; an inked pixel at s = to counts; a negative index reads nothing; the nearest foot decides s', () => {
      const h = { ...paint, dpr: 2, from: 0, to: 8, h: 1.5 };
      expect(harmonic(image(1, 1), q(0, 0), { a: q(0.5, 0.5), c: null, b: q(0.5, 8.5) }, h)).toBe(
        0,
      );
      expect(harmonic(image(9, 1, [8]), q(-0.5, -0.5), hor(8), h)).toBe(1);
      expect(harmonic(image(2, 2), q(-0.5, -0.5), { a: q(0, 1), c: null, b: q(8, 1) }, h)).toBe(0);
      // P = (4u, 8u²), u = 2t - 1/2; q's feet sit at u = -3/8, -1/16, 7/16, the last nearest (1.6377) and the only one with
      // s in [4, 12]: s = F(7/16) - F(-1/2), F(u) = 2u √(1 + 16u²) + asinh(4u) / 2.
      const F = (u: number) => 2 * u * Math.sqrt(1 + 16 * u * u) + Math.asinh(4 * u) / 2;
      const s = F(0.4375) - F(-0.5);
      const foot = q(21 / 64, 75 / 32);
      expect(
        harmonic(
          image(1, 1, [0]),
          q(foot.x - 0.5, foot.y - 0.5),
          quad(q(-2, 2), q(2, -6), q(6, 18)),
          { ...h, from: 4, to: 12 },
        ),
      ).toBeCloseTo(Math.cos((2 * Math.PI * s) / 8), 9);
    });

    it('S36 lobes: ink at the window reach in x or in y lands in its window', () => {
      const frame = { centre: q(0.5, 0.5), tangent: q(1, 0), dpr: 1, h: 0.75, step: 1 };
      for (const [x, y] of [
        [5.5, 2.5],
        [2.5, 5.5],
      ] as const)
        expect(lobes((u: number, v: number) => (u === x && v === y ? 1 : 0), frame)[0]).toEqual({
          mass: 1,
          x: x - 0.5,
          y: y - 0.5,
        });
    });
  });
});
