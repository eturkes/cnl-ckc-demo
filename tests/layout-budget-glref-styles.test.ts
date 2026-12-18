// glref's styled positions (its own 1e4-piece Simpson arc length) against the gold (styles.mjs's closed form): two
// independent readings of Y1–Y2 must agree on every count and to 1e-4 device px on every piece (k3st `## Positives`).
import { describe, expect, it } from 'vitest';
import { styledPath, type Path, type Prim } from '../tools/layout-budget/glref-styles.ts';
import { pointAt, styledPrimitives } from '../tools/layout-budget/styles.mjs';

type Point = { x: number; y: number };
const KINDS = ['recommendation', 'implementation', 'supporting'] as const;

/** Every reference point a piece is placed by: run ends, disk centres, bar corners. */
const glrefPoints = (prims: Prim[]): Point[] =>
  prims.flatMap((q): Point[] => {
    if (q.kind === 'sweep') return [pointAt(q, q.t0), pointAt(q, q.t1)];
    if (q.kind === 'stroke') return [q.a, q.b];
    if (q.kind === 'curve') return [q.a, q.b];
    if (q.kind === 'disk') return [q.c];
    return q.p;
  });
const goldPoints = (prims: ReturnType<typeof styledPrimitives>): Point[] =>
  prims.flatMap((q): Point[] => {
    if (q.kind === 'stroke' || q.kind === 'curve') return [q.a, q.b];
    if (q.kind === 'disk') return [q.c];
    return q.p;
  });
/** glref draws a bar as two triangles [q0 q1 q2] [q0 q2 q3]; the gold as one quad [q0 q1 q2 q3]. */
const unsplit = (points: Point[], bars: number) => {
  const head = points.slice(0, points.length - 6 * bars);
  const tail = points.slice(points.length - 6 * bars);
  const quads: Point[] = [];
  for (let i = 0; i < bars; i++) {
    const t = tail.slice(6 * i, 6 * i + 6);
    quads.push(t[0] as Point, t[1] as Point, t[2] as Point, t[5] as Point);
  }
  return [...head, ...quads];
};

const compare = (p: Path, dpr: number, h: number, superseded: boolean) => {
  const axis = { x: 1, y: 0 };
  const bad: string[] = [];
  for (const kind of KINDS) {
    const ours = styledPath(p, { kind, superseded, dpr, h, axis });
    const gold = styledPrimitives(
      {
        stroke:
          p.c === null
            ? { kind: 'stroke', a: p.a, b: p.b, h }
            : { kind: 'curve', a: p.a, c: p.c, b: p.b, h, pieces: [] },
        head: { kind: 'polygon', p: [] },
      },
      { kind, superseded, dpr, axis },
    ).slice(0, -1);
    const [a, b] = [unsplit(glrefPoints(ours), superseded ? 2 : 0), goldPoints(gold)];
    if (a.length !== b.length) {
      bad.push(`${kind}: ${String(a.length)} points against the gold's ${String(b.length)}`);
      continue;
    }
    const worst = Math.max(
      0,
      ...a.map((q, i) => Math.hypot(q.x - (b[i]?.x ?? NaN), q.y - (b[i]?.y ?? NaN))),
    );
    // glref inverts its table linearly inside 1e-4-parameter pieces (≈ 4e-6 px off on a 756 px curve); 1e-4 px sits four
    // orders under the band (1 px) and the dot centroid bound (.45 px), and a count mismatch is refused apart.
    if (!(worst <= 1e-4)) bad.push(`${kind}: off by ${worst.toExponential(2)} px`);
  }
  return bad;
};

describe('glref styled positions (its own arc length) against the gold', () => {
  it('G1 straight, bent and hairpin R6 shapes at DPR 1, 2 and 3, superseded or not', () => {
    const shapes = (d: number): Path[] => [
      { a: { x: 3.3 * d, y: 7.1 * d }, c: null, b: { x: 181.9 * d, y: 93.4 * d } },
      { a: { x: 0, y: 0 }, c: { x: 60 * d, y: 20 * d }, b: { x: 120 * d, y: 0 } },
      { a: { x: 5 * d, y: 9 * d }, c: { x: 90 * d, y: -70 * d }, b: { x: 260 * d, y: 31 * d } },
      // a fan line between close concepts: chord 6 CSS, control 50 CSS out (radius of curvature under h at the apex)
      { a: { x: 0, y: 0 }, c: { x: 3 * d, y: 50 * d }, b: { x: 6 * d, y: 0 } },
    ];
    const bad: string[] = [];
    for (const d of [1, 2, 3])
      for (const [i, p] of shapes(d).entries())
        for (const superseded of [false, true])
          for (const w of [1.5, 2.5])
            bad.push(
              ...compare(p, d, (w / 2) * d, superseded).map(
                (m) =>
                  `d${String(d)} shape ${String(i)} w${String(w)}${superseded ? ' struck' : ''}: ${m}`,
              ),
            );
    expect(bad).toEqual([]);
  });

  it('G2 the exact-tie curve (252 CSS = 63 dot periods at DPR 3) keeps its last dot and its last run end', () => {
    // styles.test S3's construction: R6's shape, chord D solved so that the length is 252 CSS.
    const shape = (D: number, dpr: number): Path => ({
      a: { x: 0, y: 0 },
      c: { x: (D / 2) * dpr, y: 250 * dpr },
      b: { x: D * dpr, y: 0 },
    });
    const length = (p: Path) => {
      const n = 200_000;
      const speed = (t: number) =>
        Math.hypot(
          2 * ((1 - t) * ((p.c?.x ?? 0) - p.a.x) + t * (p.b.x - (p.c?.x ?? 0))),
          2 * ((1 - t) * ((p.c?.y ?? 0) - p.a.y) + t * (p.b.y - (p.c?.y ?? 0))),
        );
      let sum = speed(0) + speed(1);
      for (let i = 1; i < n; i++) sum += (i % 2 === 1 ? 4 : 2) * speed(i / n);
      return sum / (3 * n);
    };
    let [lo, hi] = [1, 60];
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (length(shape(mid, 1)) < 252) lo = mid;
      else hi = mid;
    }
    const p = shape((lo + hi) / 2, 3);
    const dots = styledPath(p, {
      kind: 'supporting',
      superseded: false,
      dpr: 3,
      h: 2.25,
      axis: { x: 1, y: 0 },
    });
    expect(dots.length).toBe(64);
    expect(compare(p, 3, 2.25, false)).toEqual([]);
  });
});
