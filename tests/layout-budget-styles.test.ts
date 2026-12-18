// k3st's pure gold suite (`.agent/contracts/k3st.md` `## Red witnesses`): each leaf against an independent oracle.
import { describe, expect, it } from 'vitest';
import {
  TIE,
  arcLength,
  atLength,
  diskInventory,
  dotCentres,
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
import { expectLine, sdf, solidsOf } from '../tools/layout-budget/fidelity.mjs';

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
