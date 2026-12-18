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
  runContains,
  strikeBars,
  tangentAt,
} from '../tools/layout-budget/styles.mjs';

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
});
