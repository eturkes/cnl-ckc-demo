// k3st `## Controls` tier I (`tools/layout-budget/k3-plants.mjs`): the manifest that reads every control family on the
// gold's CPU raster before any run, refusing a plant that moves nothing or a witness that never fires; glref's plants
// (its own arc length, `glref-styles.ts`) against the gold's (`runs`, `disks`, `bars`), point for point; and the
// table binding each glref plant to its roster cases. The live firing on every canvas is the roster suite's T5. P6–P7:
// part 4b2b's `phase-clip` (graded on whole scenes, `layout-budget-state.test.ts` S8).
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
  CONTROL_PHASES,
  GOLD_PLANTS,
  K3_STYLE_CONTROLS,
  controlManifest,
  styleControlsAt,
} from '../tools/layout-budget/k3-plants.mjs';
import { ROSTER, ZOOMED, rosterScenes } from '../tools/layout-budget/k3-roster.mjs';
import { paintGroups, styledCache, styledScene } from '../tools/layout-budget/styled-scene.ts';
import { phasedShaft, restarts } from '../tools/layout-budget/phase-plants.mjs';
import { arcLength, atLength, pointAt, styledPrimitives } from '../tools/layout-budget/styles.mjs';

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
      stale: [
        {
          cases: ['straight-imp'],
          expect: /^dash l\d+#run\d+ rear edge off/u,
          blind: [{ dpr: 2, phase: 0.5 }],
        },
      ],
    };
    const plants = {
      dead: { shaft: (l: { prims: readonly unknown[] }) => l.prims },
      blind: GOLD_PLANTS['dash-length'],
      live: GOLD_PLANTS['dash-length'],
      stale: GOLD_PLANTS['dash-length'],
    };
    const m = controlManifest(CANVAS, PAINT, {
      table: table as unknown as typeof K3_STYLE_CONTROLS,
      plants: plants as unknown as typeof GOLD_PLANTS,
      phases: [0.5],
    });
    expect(m.map((c) => [c.name, c.vacuous])).toEqual([
      ['dead', ['straight-imp@0.5: the plant moves no pixel']],
      ['blind', ['straight-imp@0.5: /^no such witness$/ never refuses the plant on the gold']],
      ['live', []],
      [
        'stale',
        [
          'straight-imp@0.5: declared blind, yet /^dash l\\d+#run\\d+ rear edge off/ refuses the plant on the gold',
        ],
      ],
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
      // hl-width moves the line's width (`styledLineParts`), the colour plants and hl-under its paint: none places a piece.
      const geometry = STYLE_PLANTS.filter(
        (p) =>
          p !== 'hl-width' &&
          !(GOLD_PLANTS[p]?.colour !== undefined) &&
          GOLD_PLANTS[p]?.under !== true,
      );
      expect(geometry).toHaveLength(16);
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
              // phase-zoom's pattern runs at the camera's zoom: the zoomed staging's (`ZOOMED`).
              const zoom = ZOOMED.zoom;
              const ours = styledParts(p, { kind, superseded, dpr: d, h, axis, plant, zoom });
              const planted = (GOLD_PLANTS[plant]?.shaft?.(line as never, d, { zoom } as never) ??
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

  it('P3 every glref plant has its gold plant and its families, each on roster cases at the graded origins', () => {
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
    expect(CONTROL_PHASES).toEqual([0.5, 0]);
    // the ordinary strike's colour plant binds the canvases whose strike shows a solid pixel (k3st `## Controls`)
    expect(styleControlsAt(1).map((c) => c.name)).not.toContain('strike-colour (ordinary)');
    expect(styleControlsAt(2).map((c) => c.name)).toContain('strike-colour (ordinary)');
    expect(styleControlsAt(1)).toHaveLength(29);
    expect(styleControlsAt(3)).toHaveLength(29);
    // the extra-ink families on dots read no graded gap pixel at DPR 1 on the integer grid
    expect(
      styleControlsAt(1)
        .filter((c) => c.blind.length > 0)
        .map((c) => [c.name, c.blind]),
    ).toEqual([
      ['solid (dots)', [0]],
      ['dot-extra (gap band)', [0]],
      ['hl-under (crossing)', [0]],
    ]);
    // part 4b2: the phase plants' families, each on the zoomed staging
    expect(
      styleControlsAt(2)
        .filter((c) => c.staging !== null)
        .map((c) => [c.name, c.staging]),
    ).toEqual(
      ['phase-piece', 'phase-tile', 'phase-zoom'].flatMap((p) => [
        [`${p} (dashes)`, 'zoomed'],
        [`${p} (dots)`, 'zoomed'],
      ]),
    );
    expect(styleControlsAt(2).filter((c) => c.blind.length > 0)).toEqual([]);
    expect(styleControlsAt(1).map((c) => c.name)).toContain('dot-extra (per-disk mass)');
    expect(styleControlsAt(2).map((c) => c.name)).not.toContain('dot-extra (per-disk mass)');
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
    const moved: Record<'head-colour' | 'strike-colour', [number, number]> = {
      'head-colour': [0, 0],
      'strike-colour': [0, 0],
    };
    for (const s of rosterScenes({ width: 288, height: 320 }, 2, 0.5)) {
      const clean = groups(s, null);
      expect(clean.some((g) => g.nudge === true)).toBe(false);
      expect(shape(groups(s, 'dash-phase'))).toEqual(shape(clean));
      // hl-under (part 4b2): the highlighted group first, every group's pieces kept
      const under = groups(s, 'hl-under');
      expect(under.map((g) => [g.token, g.prims.length])).toEqual(
        [clean[1], clean[0], ...clean.slice(2)].map((g) => [g?.token, g?.prims.length]),
      );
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

  it.each([1, 2, 3])(
    'P5 each plant is the size the contract names, on both constructions (straight |P| = 104 CSS, DPR %i)',
    (d) => {
      const p: Path = { a: { x: 0, y: 0 }, c: null, b: { x: 104 * d, y: 0 } };
      const h = 0.75 * d;
      const axis = { x: 1, y: 0 };
      /** Runs as [x0, x1], disks by x, bars by centre and angle off P (degrees), all CSS px. */
      const read = (
        prims: readonly { kind: string; a?: Point; b?: Point; c?: Point; p?: Point[] }[],
      ) => {
        const quads = prims.filter((q) => q.kind === 'polygon').map((q) => q.p ?? []);
        const bars =
          quads.length > 0 && quads.every((q) => q.length === 3)
            ? quads.flatMap((q, i) => (i % 2 === 0 ? [[q[0], q[1], q[2], quads[i + 1]?.[2]]] : []))
            : quads;
        const css = (v: number) => Math.round((v / d) * 1e6) / 1e6;
        return {
          runs: prims
            .filter((q) => q.kind === 'stroke')
            .map((q) => [css(q.a?.x ?? NaN), css(q.b?.x ?? NaN)]),
          disks: prims.filter((q) => q.kind === 'disk').map((q) => css(q.c?.x ?? NaN)),
          bars: bars.map((q) => {
            const [q0, q1] = q as Point[];
            const cx = (q as Point[]).reduce((s, v) => s + v.x, 0) / 4;
            const angle =
              (Math.atan2((q1?.y ?? 0) - (q0?.y ?? 0), (q1?.x ?? 0) - (q0?.x ?? 0)) * 180) /
              Math.PI;
            return [css(cx), Math.round(Math.abs(angle))];
          }),
        };
      };
      const both = (kind: Kind, superseded: boolean, plant: StylePlant, zoom = 1) => {
        const prims = styledPrimitives(
          { stroke: { kind: 'stroke', a: p.a, b: p.b, h }, head: { kind: 'polygon', p: [] } },
          { kind, superseded, dpr: d, axis },
        );
        const head = prims.at(-1);
        const line = {
          path: p,
          total: 104 * d,
          h,
          prims,
          head,
          spec: { kind, superseded },
          lit: false,
        };
        const gold = (
          GOLD_PLANTS[plant]?.shaft?.(line as never, d, { zoom } as never) ?? prims
        ).filter((q) => q !== head);
        const ours = styledParts(p, { kind, superseded, dpr: d, h, axis, plant, zoom });
        const [g, o] = [read(gold), read([...ours.shaft, ...ours.strike])];
        expect(o, `${plant}: glref against the gold`).toEqual(g);
        return g;
      };
      const tenths = (k: number, on: number, shift = 0) =>
        Array.from({ length: k }, (_, i) => [10 * i + shift, Math.min(10 * i + shift + on, 104)]);
      expect(both('implementation', false, 'dash-phase').runs.slice(0, 3)).toEqual(tenths(3, 6, 2));
      expect(both('supporting', false, 'dash-phase').disks.slice(0, 3)).toEqual([2, 6, 10]);
      expect(both('implementation', false, 'dash-length').runs.slice(0, 3)).toEqual(tenths(3, 7));
      const end = (plant: StylePlant) => both('implementation', false, plant).runs[0];
      const six = (v: number) => Math.round(v * 1e6) / 1e6;
      expect(end('dash-end+')).toEqual([0, six(6 + 1 / d)]);
      expect(end('dash-end-')).toEqual([0, six(6 - 1 / d)]);
      const dashed = both('supporting', false, 'dots-dashed');
      expect(dashed.runs.slice(0, 2)).toEqual([
        [0, 1.5],
        [5, 6.5],
      ]);
      expect(dashed.disks.slice(0, 4)).toEqual([0, 1.5, 5, 6.5]);
      expect(both('supporting', false, 'kind-swap').runs.slice(0, 2)).toEqual(tenths(2, 6));
      expect(both('implementation', false, 'kind-swap').disks.slice(0, 3)).toEqual([0, 4, 8]);
      expect(both('implementation', false, 'solid').runs).toEqual([[0, 104]]);
      const missing = both('supporting', false, 'dot-missing').disks;
      expect([missing.includes(52), missing.includes(48), missing.length]).toEqual([
        false,
        true,
        26,
      ]);
      const extra = both('supporting', false, 'dot-extra').disks;
      expect([extra.includes(54), extra.length]).toEqual([true, 28]);
      expect(both('recommendation', true, 'strike-none').bars).toEqual([]);
      expect(both('recommendation', true, 'strike-shift').bars).toEqual([
        [54, 60],
        [54, 60],
      ]);
      expect(both('recommendation', true, 'strike-angle').bars).toEqual([
        [52, 45],
        [52, 45],
      ]);
      expect(both('recommendation', false, 'strike-all').bars).toEqual([
        [52, 60],
        [52, 60],
      ]);
      // part 4b2: the pattern restarting at P's 13-CSS pieces, at the 64-CSS tile edge, or at 0.8 of its size
      expect(both('implementation', false, 'phase-piece').runs.slice(0, 5)).toEqual([
        [0, 6],
        [10, 13],
        [13, 19],
        [23, 26],
        [26, 32],
      ]);
      expect(both('supporting', false, 'phase-piece').disks.slice(0, 6)).toEqual([
        0, 4, 8, 12, 13, 17,
      ]);
      expect(both('implementation', false, 'phase-tile').runs.slice(6, 9)).toEqual([
        [60, 64],
        [64, 70],
        [74, 80],
      ]);
      expect(both('implementation', false, 'phase-zoom', 0.8).runs.slice(0, 3)).toEqual([
        [0, 4.8],
        [8, 12.8],
        [16, 20.8],
      ]);
      expect(both('supporting', false, 'phase-zoom', 0.8).disks.slice(0, 3)).toEqual([0, 3.2, 6.4]);
    },
  );

  it.each([1, 2, 3])(
    'P6 (part 4b2b) phase-clip restarts the pattern where P enters the canvas, never where it leaves, on both constructions (DPR %i)',
    (d) => {
      const canvas = { width: 50 * d, height: 50 * d };
      const h = 0.75 * d;
      // a straight line entering at x = 0 after 17 CSS px and leaving at x = 50; a bend leaving across y = 0 and coming
      // back; a line wholly outside; a line wholly inside
      const entering: Path = { a: { x: -17 * d, y: 10 * d }, c: null, b: { x: 87 * d, y: 10 * d } };
      const back: Path = {
        a: { x: 5 * d, y: 10 * d },
        c: { x: 25 * d, y: -60 * d },
        b: { x: 45 * d, y: 10 * d },
      };
      const outside: Path = {
        a: { x: -30 * d, y: -10 * d },
        c: null,
        b: { x: -5 * d, y: -20 * d },
      };
      const inside: Path = {
        a: { x: 5 * d, y: 5 * d },
        c: { x: 25 * d, y: 45 * d },
        b: { x: 45 * d, y: 5 * d },
      };
      const at = (p: Path) => restarts(p, 'phase-clip', { dpr: d, canvas });
      expect(at(entering).map((s) => Math.round((s / d) * 1e6) / 1e6)).toEqual([0, 17]);
      const [, again, ...more] = at(back);
      expect(more).toEqual([]);
      const q = pointAt(back, atLength(back, again ?? NaN));
      expect([Math.abs(q.y) < 1e-6, q.x > 25 * d]).toEqual([true, true]);
      expect(at(outside)).toEqual([0]);
      expect(at(inside)).toEqual([0]);
      const runs = phasedShaft(entering, 'implementation', h, d, at(entering)).map((r) =>
        'a' in r && 'b' in r
          ? [Math.round((r.a.x / d) * 1e6) / 1e6, Math.round((r.b.x / d) * 1e6) / 1e6]
          : [],
      );
      expect(runs.slice(0, 4)).toEqual([
        [-17, -11],
        [-7, -1],
        [0, 6],
        [10, 16],
      ]);
      const bad: string[] = [];
      for (const [i, p] of [entering, back, outside, inside].entries())
        for (const kind of KINDS)
          for (const superseded of [false, true]) {
            const length = Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y);
            const axis = { x: (p.b.x - p.a.x) / length, y: (p.b.y - p.a.y) / length };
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
            // as `expectScene` builds it: the phased shaft, then the strike's polygons; a recommendation unplanted
            const gold =
              kind === 'recommendation'
                ? prims.filter((r) => r !== head)
                : [
                    ...phasedShaft(p, kind, h, d, at(p)),
                    ...prims.filter((r) => r !== head && r.kind === 'polygon'),
                  ];
            const ours = styledParts(p, {
              kind,
              superseded,
              dpr: d,
              h,
              axis,
              plant: 'phase-clip',
              canvas: { W: canvas.width, H: canvas.height },
            });
            const worst = worstMatch(glrefPoints(ours.shaft, ours.strike), goldPoints(gold));
            if (!(worst <= 1e-4))
              bad.push(
                `d${String(d)} path ${String(i)} ${kind}${superseded ? ' struck' : ''}: ${worst === Infinity ? 'counts differ' : `off by ${worst.toExponential(2)} px`}`,
              );
          }
      expect(bad).toEqual([]);
    },
  );

  it("P7 (part 4b2b) under phase-clip glref's cached parts follow a pan: a kept cache draws what a fresh one draws", () => {
    const [s] = rosterScenes({ width: 288, height: 320 }, 2, 0.5);
    if (s === undefined) throw new Error('no roster scene');
    const draw = (cache: ReturnType<typeof styledCache>, dx: number, plant: 'phase-clip' | null) =>
      paintGroups(
        styledScene({
          view: { kind: 'full', scene: s.scene } as never,
          camera: { zoom: s.camera.zoom, pan: { x: s.camera.pan.x + dx, y: s.camera.pan.y } },
          ratio: 2,
          W: 576,
          H: 640,
          style: lineStyles('test'),
          cache,
          plant,
        }),
        false,
        plant,
      ).map((g) => [g.token, g.prims]);
    const kept = styledCache();
    draw(kept, 0, 'phase-clip');
    // 60 CSS px left: the roster's implementation lines (device x 44.5–252.5) now enter across the canvas's left edge
    expect(draw(styledCache(), -60, 'phase-clip')).not.toEqual(draw(styledCache(), -60, null));
    expect(draw(kept, -60, 'phase-clip')).toEqual(draw(styledCache(), -60, 'phase-clip'));
  });
});
