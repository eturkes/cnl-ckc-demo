// k3st `## Controls` tier I (`tools/layout-budget/k3-plants.mjs`): the manifest that reads every control family on the
// gold's CPU raster before any run, refusing a plant that moves nothing or a witness that never fires; glref's plants
// (its own arc length, `glref-styles.ts`) against the gold's (`runs`, `disks`, `bars`), point for point; and the
// table binding each glref plant to its roster cases. The live firing on every canvas is the roster suite's T5.
import { describe, expect, it } from 'vitest';

import {
  STYLE_PLANTS,
  lineStyles,
  styledParts,
  type Path,
  type Prim,
  type StylePlant,
} from '../tools/layout-budget/glref-styles.ts';
import {
  CONTROL_PHASE,
  GOLD_PLANTS,
  K3_STYLE_CONTROLS,
  controlManifest,
  styleControlsAt,
} from '../tools/layout-budget/k3-plants.mjs';
import { ROSTER, rosterScenes } from '../tools/layout-budget/k3-roster.mjs';
import { paintGroups, styledCache, styledScene } from '../tools/layout-budget/styled-scene.ts';
import { arcLength, pointAt, styledPrimitives } from '../tools/layout-budget/styles.mjs';

type Point = { x: number; y: number };
type Kind = 'recommendation' | 'implementation' | 'supporting';
const KINDS: readonly Kind[] = ['recommendation', 'implementation', 'supporting'];
const PAINT = {
  edge: [40, 90, 160],
  highlight: [214, 120, 20],
  dot: [200, 60, 50],
  surface: [240, 236, 228],
};
const CANVAS = { width: 288, height: 320, dpr: 2 };

/** Every reference point a glref piece is placed by; a bar's two triangles read as its quad. */
const glrefPoints = (shaft: Prim[], strike: Prim[]): Point[] => {
  const of = (q: Prim): Point[] => {
    if (q.kind === 'sweep') return [pointAt(q, q.t0), pointAt(q, q.t1)];
    if (q.kind === 'stroke' || q.kind === 'curve') return [q.a, q.b];
    if (q.kind === 'disk') return [q.c];
    return q.p;
  };
  const quads: Point[] = [];
  for (let i = 0; i + 1 < strike.length; i += 2) {
    const [a, b] = [strike[i], strike[i + 1]];
    if (a?.kind !== 'polygon' || b?.kind !== 'polygon') throw new Error('a bar is two triangles');
    quads.push(a.p[0] as Point, a.p[1] as Point, a.p[2] as Point, b.p[2] as Point);
  }
  return [...shaft.flatMap(of), ...quads];
};
const goldPoints = (
  prims: readonly { kind: string; a?: Point; b?: Point; c?: Point; p?: Point[] }[],
) =>
  prims.flatMap((q): Point[] => {
    if (q.kind === 'stroke' || q.kind === 'curve') return [q.a as Point, q.b as Point];
    if (q.kind === 'disk') return [q.c as Point];
    return q.p ?? [];
  });
/** The worst distance of a greedy nearest matching, or Infinity when the counts differ. */
const worstMatch = (a: Point[], b: Point[]) => {
  if (a.length !== b.length) return Infinity;
  const left = [...b];
  let worst = 0;
  for (const p of a) {
    let best = 0;
    for (let i = 1; i < left.length; i++)
      if (
        Math.hypot((left[i] as Point).x - p.x, (left[i] as Point).y - p.y) <
        Math.hypot((left[best] as Point).x - p.x, (left[best] as Point).y - p.y)
      )
        best = i;
    const [q] = left.splice(best, 1);
    worst = Math.max(worst, Math.hypot((q as Point).x - p.x, (q as Point).y - p.y));
  }
  return worst;
};

describe('k3st control plants', () => {
  it('P1 the manifest reads a plant that moves no pixel, and a witness that never refuses, VACUOUS', () => {
    const table = {
      dead: [{ cases: ['straight-imp'], expect: /^dash l\d+#run\d+ rear edge off/u }],
      blind: [{ cases: ['straight-imp'], expect: /^no such witness$/u }],
      live: [{ cases: ['straight-imp'], expect: /^dash l\d+#run\d+ rear edge off/u }],
    };
    const plants = {
      dead: { shaft: (l: { prims: readonly unknown[] }) => l.prims },
      blind: GOLD_PLANTS['dash-length'],
      live: GOLD_PLANTS['dash-length'],
    };
    const m = controlManifest(CANVAS, PAINT, {
      table: table as unknown as typeof K3_STYLE_CONTROLS,
      plants: plants as unknown as typeof GOLD_PLANTS,
    });
    expect(m.map((c) => [c.name, c.vacuous])).toEqual([
      ['dead', ['straight-imp: the plant moves no pixel']],
      ['blind', ['straight-imp: /^no such witness$/ never refuses the plant on the gold']],
      ['live', []],
    ]);
    expect(m[2]?.cases[0]?.footprint).toBeGreaterThan(0);
    expect(m[2]?.cases[0]?.fired.length).toBeGreaterThan(0);
  });

  it.each([1, 2, 3])(
    "P2 glref's geometry plants place every piece where the gold's do (DPR %i; straight and bent, each kind, struck or not)",
    (d) => {
      const shapes = (d: number): Path[] => [
        { a: { x: 3.3 * d, y: 7.1 * d }, c: null, b: { x: 181.9 * d, y: 93.4 * d } },
        { a: { x: 0, y: 0 }, c: { x: 60 * d, y: 20 * d }, b: { x: 120 * d, y: 0 } },
        { a: { x: 5 * d, y: 9 * d }, c: { x: 90 * d, y: -70 * d }, b: { x: 260 * d, y: 31 * d } },
      ];
      // hl-width moves the line's width (`styledLineParts`), the colour plants its paint: neither places a piece.
      const geometry = STYLE_PLANTS.filter(
        (p) => p !== 'hl-width' && !(GOLD_PLANTS[p]?.colour !== undefined),
      );
      expect(geometry).toHaveLength(13);
      const bad: string[] = [];
      for (const [i, p] of shapes(d).entries())
        for (const kind of KINDS)
          for (const superseded of [false, true]) {
            const h = 0.75 * d;
            const axis = { x: 1, y: 0 };
            const prims = styledPrimitives(
              {
                stroke:
                  p.c === null
                    ? { kind: 'stroke', a: p.a, b: p.b, h }
                    : { kind: 'curve', a: p.a, c: p.c, b: p.b, h, pieces: [] },
                head: { kind: 'polygon', p: [] },
              },
              { kind, superseded, dpr: d, axis },
            );
            const head = prims.at(-1);
            const line = {
              path: p,
              total: arcLength(p),
              h,
              prims,
              head,
              spec: { kind, superseded },
              lit: false,
            };
            for (const plant of geometry) {
              const ours = styledParts(p, { kind, superseded, dpr: d, h, axis, plant });
              const planted = (GOLD_PLANTS[plant]?.shaft?.(line as never, d, null as never) ??
                prims) as typeof prims;
              const worst = worstMatch(
                glrefPoints(ours.shaft, ours.strike),
                goldPoints(planted.filter((q) => q !== head)),
              );
              // 1e-4 px: G1's agreement bound for the unplanted lines (`layout-budget-glref-styles.test.ts`).
              if (!(worst <= 1e-4))
                bad.push(
                  `d${String(d)} shape ${String(i)} ${kind}${superseded ? ' struck' : ''} ${plant}: ${worst === Infinity ? 'counts differ' : `off by ${worst.toExponential(2)} px`}`,
                );
            }
          }
      expect(bad).toEqual([]);
    },
  );

  it('P3 every glref plant has its gold plant and its families, each on roster cases at the controls origin', () => {
    expect(Object.keys(K3_STYLE_CONTROLS).sort()).toEqual([...STYLE_PLANTS].sort());
    expect(Object.keys(GOLD_PLANTS).sort()).toEqual([...STYLE_PLANTS].sort());
    const names = new Set(ROSTER.map((c) => c.name));
    const held = new Set(ROSTER.filter((c) => c.heldOut === true).map((c) => c.name));
    for (const families of Object.values(K3_STYLE_CONTROLS))
      for (const f of families)
        for (const c of f.cases) {
          expect(names.has(c), c).toBe(true);
          expect(held.has(c), c).toBe(false);
        }
    expect(CONTROL_PHASE).toBe(0.5);
    // the ordinary strike's colour plant binds the canvases whose strike shows a solid pixel (k3st `## Controls`)
    expect(styleControlsAt(1).map((c) => c.name)).not.toContain('strike-colour (ordinary)');
    expect(styleControlsAt(2).map((c) => c.name)).toContain('strike-colour (ordinary)');
    expect(styleControlsAt(1)).toHaveLength(19);
    expect(styleControlsAt(3)).toHaveLength(20);
  });

  it('P4 a colour plant paints its pieces 2 codes off as a group of their own beside its line group; none lost or added', () => {
    const groups = (s: ReturnType<typeof rosterScenes>[number], plant: StylePlant | null) => {
      const style = lineStyles('test');
      style.highlight(
        s.cells.flatMap((c) => c.lit),
        s.scene.network.lines.map((l: { id: string }) => l.id),
      );
      const scene = styledScene({
        view: { kind: 'full', scene: s.scene } as never,
        camera: s.camera,
        ratio: 2,
        W: 576,
        H: 640,
        style,
        cache: styledCache(),
        plant,
      });
      return paintGroups(scene, false, plant);
    };
    const shape = (g: readonly ({ token: string; nudge?: true } | undefined)[]) =>
      g.map((x) => [x?.token, x?.nudge === true]);
    const moved = { 'head-colour': [0, 0], 'strike-colour': [0, 0] };
    for (const s of rosterScenes({ width: 288, height: 320 }, 2, CONTROL_PHASE)) {
      const clean = groups(s, null);
      expect(clean.some((g) => g.nudge === true)).toBe(false);
      expect(shape(groups(s, 'dash-phase'))).toEqual(shape(clean));
      const hl = groups(s, 'hl-colour');
      expect(hl.map((g) => [g.token, g.prims.length, g.nudge === true])).toEqual(
        clean.map((g) => [g.token, g.prims.length, g.token === '--graph-highlight']),
      );
      for (const plant of ['head-colour', 'strike-colour'] as const) {
        const [edge, edgeApart, lit, litApart, ...dots] = groups(s, plant);
        expect(shape([edge, edgeApart, lit, litApart])).toEqual([
          ['--graph-edge', false],
          ['--graph-edge', true],
          ['--graph-highlight', false],
          ['--graph-highlight', true],
        ]);
        expect(shape(dots)).toEqual(shape(clean.slice(2)));
        for (const [whole, rest, apart] of [
          [clean[0], edge, edgeApart],
          [clean[1], lit, litApart],
        ] as const) {
          const kept = new Set([...(rest?.prims ?? []), ...(apart?.prims ?? [])]);
          expect(kept.size).toBe(whole?.prims.length);
          expect((rest?.prims ?? []).filter((p) => (apart?.prims ?? []).includes(p))).toEqual([]);
        }
        moved[plant][0] += edgeApart?.prims.length ?? 0;
        moved[plant][1] += litApart?.prims.length ?? 0;
      }
    }
    // the roster holds unlit and lit lines with heads, and unlit and lit struck lines
    expect(moved['head-colour'].every((n) => n > 0)).toBe(true);
    expect(moved['strike-colour'].every((n) => n > 0)).toBe(true);
  });
});
