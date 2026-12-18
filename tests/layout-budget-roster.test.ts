// k3st tier I (\`.agent/contracts/k3st.md\` \`## Grading\` tier I, \`## Cases\`): the isolated roster's packing, its mask
// manifest and its per-piece witnesses, graded on CPU rasters of the styled gold — clean, then each planted defect the
// contract's \`## Controls\` binds to a tier I witness.
import { describe, expect, it } from 'vitest';

import { METRICS, frameFull } from '../src/network/geometry.ts';
import { gridOf } from '../tools/layout-budget/fidelity.mjs';
import {
  CELL,
  ROSTER,
  ROSTER_PHASES,
  cellGold,
  maskPieces,
  readCell,
  rosterScenes,
} from '../tools/layout-budget/k3-roster.mjs';
import { atLength, pointAt, runPrimitive } from '../tools/layout-budget/styles.mjs';

type Primitive = import('../tools/layout-budget/fidelity.mjs').Primitive;
type Point = { x: number; y: number };
type Scene = ReturnType<typeof rosterScenes>[number];
type Cell = Scene['cells'][number];
type Gold = ReturnType<typeof cellGold>;
type Line = Gold['lines'][number];
type Region = { left: number; top: number; right: number; bottom: number };

const CANVASES = [
  { width: 288, height: 320, dpr: 2 },
  { width: 343, height: 440, dpr: 3 },
  { width: 1152, height: 660, dpr: 1 },
] as const;
const PAINT = {
  edge: [40, 90, 160],
  highlight: [214, 120, 20],
  dot: [200, 60, 50],
  surface: [240, 236, 228],
};
const R = METRICS.dot / 2;
/** R6's head: 7 CSS px along P at its end. */
const HEAD = 7;

const region = (cell: Cell, dpr: number): Region => ({
  left: cell.origin.x * dpr - 2,
  top: cell.origin.y * dpr - 2,
  right: (cell.origin.x + CELL.width) * dpr + 3,
  bottom: (cell.origin.y + CELL.height) * dpr + 3,
});

/** Every cell of one canvas and origin, with its scene. */
const cellsOf = (canvas: (typeof CANVASES)[number], phase: number) =>
  rosterScenes(canvas, canvas.dpr, phase).flatMap((scene) =>
    scene.cells.map((cell) => ({ scene, cell })),
  );

const goldOf = (scene: Scene, cell: Cell, dpr: number, option: 'u3' | 'mirror' = 'u3') =>
  cellGold(scene.scene.layout, cell, { dpr, camera: scene.camera, option, paint: PAINT });

/** Box-filter coverage on a 16 × 16 lattice — finer than, and offset from, the grader's. */
const coverage = (prims: readonly Primitive[], r: Region) => {
  const grid = gridOf(prims, 1, r);
  return (px: number, py: number) => {
    const d = grid.sdf(px + 0.5, py + 0.5);
    if (d > 0.75) return 0;
    if (d < -0.75) return 1;
    let n = 0;
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++)
        if (grid.sdf(px + (i + 0.5) / 16, py + (j + 0.5) / 16) <= 0) n += 1;
    return n / 256;
  };
};

const surfaces = new Map<string, Uint8Array>();
/** A canvas-sized image of the surface colour alone, built once per size. */
const surfaceOf = (width: number, height: number) => {
  const key = `${String(width)}×${String(height)}`;
  let rgba = surfaces.get(key);
  if (rgba === undefined) {
    rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      PAINT.surface.forEach((v, k) => ((rgba as Uint8Array)[4 * i + k] = v));
      rgba[4 * i + 3] = 255;
    }
    surfaces.set(key, rgba);
  }
  return rgba;
};

/**
 * A whole-canvas capture holding one cell: the surface, then each paint group mixed over it in order (edge,
 * highlight, dots), rounded to codes. \`shaft\` replaces a line's primitives — the planted defect.
 */
const capture = (
  canvas: (typeof CANVASES)[number],
  gold: Gold,
  cell: Cell,
  shaft: (l: Line) => readonly Primitive[] | undefined = () => undefined,
) => {
  const { dpr } = canvas;
  const [width, height] = [Math.round(canvas.width * dpr), Math.round(canvas.height * dpr)];
  const rgba = new Uint8Array(surfaceOf(width, height));
  const r = region(cell, dpr);
  const prims = (lit: boolean) =>
    gold.lines.filter((l) => l.lit === lit).flatMap((l) => [...(shaft(l) ?? l.prims)]);
  const groups = [
    { colour: PAINT.edge, prims: prims(false) },
    { colour: PAINT.highlight, prims: prims(true) },
    { colour: PAINT.dot, prims: gold.nodeDisks },
  ];
  const [x0, y0] = [Math.floor(r.left), Math.floor(r.top)];
  const [x1, y1] = [Math.ceil(r.right), Math.ceil(r.bottom)];
  const mixed = new Float64Array((x1 - x0) * (y1 - y0) * 3);
  for (let i = 0; i < (x1 - x0) * (y1 - y0); i++)
    PAINT.surface.forEach((v, k) => (mixed[3 * i + k] = v));
  for (const g of groups) {
    if (g.prims.length === 0) continue;
    const cover = coverage(g.prims, r);
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const a = cover(x, y);
        if (a === 0) continue;
        const i = (y - y0) * (x1 - x0) + (x - x0);
        g.colour.forEach((v, k) => {
          const was = mixed[3 * i + k] ?? 0;
          mixed[3 * i + k] = was + (v - was) * a;
        });
      }
  }
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y - y0) * (x1 - x0) + (x - x0);
      for (let k = 0; k < 3; k++) rgba[4 * (y * width + x) + k] = Math.round(mixed[3 * i + k] ?? 0);
    }
  return { width, height, rgba };
};

/** The cell graded as \`rosterCases\` reads it, under each fan option it admits. */
const read = (
  canvas: (typeof CANVASES)[number],
  scene: Scene,
  cell: Cell,
  image: ReturnType<typeof capture>,
) =>
  readCell(image, scene.scene.layout, cell, {
    dpr: canvas.dpr,
    camera: scene.camera,
    paint: PAINT,
  });

/** The one cell named \`name\` on a canvas at S3's origin (+.5 device px). */
const named = (canvas: (typeof CANVASES)[number], name: string) => {
  const found = cellsOf(canvas, 0.5).find(({ cell }) => cell.case.name === name);
  if (found === undefined) throw new Error(`no roster case ${name}`);
  return { ...found, gold: goldOf(found.scene, found.cell, canvas.dpr) };
};

/** A line's styled runs [period·k + shift, period·k + shift + on] CSS ∩ [0, |P|], butt-ended. */
const runs = (l: Line, dpr: number, on: number, period: number, shift = 0): Primitive[] => {
  const out: Primitive[] = [];
  for (let k = 0; (period * k + shift) * dpr <= l.total; k++) {
    const s0 = (period * k + shift) * dpr;
    const s1 = Math.min((period * k + shift + on) * dpr, l.total);
    if (s1 > s0)
      out.push(runPrimitive(l.path, { t0: atLength(l.path, s0), t1: atLength(l.path, s1) }, l.h));
  }
  return out;
};
/** Disks of the line's half-width at arc lengths \`ss\` (device px). */
const disks = (l: Line, ss: readonly number[]): Primitive[] =>
  ss
    .filter((s) => s >= 0 && s <= l.total + 1e-9)
    .map((s) => ({ kind: 'disk', c: pointAt(l.path, atLength(l.path, s)), r: l.h }));
const every = (step: number, dpr: number, l: Line, shift = 0) =>
  Array.from(
    { length: Math.floor((l.total / dpr - shift) / step + 1e-9) + 1 },
    (_, k) => (step * k + shift) * dpr,
  );
const headOf = (l: Line) => l.prims.filter((p) => p === l.head);
const strikeOf = (l: Line) => l.prims.filter((p) => p.kind === 'polygon' && p !== l.head);
/** Two butt bars 8 CSS long, the line's width, centred at \`c\`, turned ±turn from \`u\`. */
const bars = (c: Point, u: Point, turn: number, l: Line, dpr: number): Primitive[] =>
  [turn, -turn].map((a) => {
    const ux = u.x * Math.cos(a) - u.y * Math.sin(a);
    const uy = u.x * Math.sin(a) + u.y * Math.cos(a);
    const [len, h] = [4 * dpr, l.h];
    return {
      kind: 'polygon',
      p: [
        { x: c.x - ux * len - uy * h, y: c.y - uy * len + ux * h },
        { x: c.x + ux * len - uy * h, y: c.y + uy * len + ux * h },
        { x: c.x + ux * len + uy * h, y: c.y + uy * len - ux * h },
        { x: c.x - ux * len + uy * h, y: c.y - uy * len - ux * h },
      ],
    };
  });
const strikeFrame = (gold: Gold) => {
  const piece = gold.pieces.find((p) => p.kind === 'strike');
  if (piece?.strike === undefined) throw new Error('the case carries no strike piece');
  return piece.strike;
};

describe('k3st tier I roster', () => {
  it.each(CANVASES)(
    'T1 packs every case once per origin into exclusive, unclipped cells under a zoom-1 fit ($width×$height @ $dpr)',
    (canvas) => {
      // frameFull keeps every point the largest dot's radius + its margin inside the canvas
      const inset = METRICS.margin + METRICS.radius;
      for (const phase of ROSTER_PHASES) {
        const scenes = rosterScenes(canvas, canvas.dpr, phase);
        const names = scenes.flatMap((s) => s.cells.map((c) => c.case.name));
        expect(names.sort()).toEqual(ROSTER.map((c) => c.name).sort());
        for (const s of scenes) {
          const fit = frameFull(s.scene.layout, canvas);
          expect(fit.zoom).toBe(1);
          expect(fit.pan.x).toBeCloseTo(canvas.width / 2, 9);
          expect(fit.pan.y).toBeCloseTo(canvas.height / 2, 9);
          const at = new Map(s.scene.layout.nodes.map((n) => [n.id, n]));
          for (const n of s.scene.layout.nodes) {
            const [x, y] = [n.x + fit.pan.x, n.y + fit.pan.y];
            expect(x).toBeGreaterThanOrEqual(inset);
            expect(x).toBeLessThanOrEqual(canvas.width - inset);
            expect(y).toBeGreaterThanOrEqual(inset);
            expect(y).toBeLessThanOrEqual(canvas.height - inset);
          }
          for (const [i, c] of s.cells.entries()) {
            expect(Number.isInteger(c.origin.x) && Number.isInteger(c.origin.y)).toBe(true);
            expect(c.origin.x).toBeGreaterThanOrEqual(0);
            expect(c.origin.y).toBeGreaterThanOrEqual(0);
            expect(c.origin.x + CELL.width).toBeLessThanOrEqual(canvas.width);
            expect(c.origin.y + CELL.height).toBeLessThanOrEqual(canvas.height);
            // each point at its cell's integer origin + the origin phase, in device px
            for (const n of c.case.nodes) {
              const q = at.get(c.ids.get(n.id) ?? '');
              expect(q).toBeDefined();
              expect(((q?.x ?? NaN) + fit.pan.x) * canvas.dpr).toBeCloseTo(
                (c.origin.x + n.x) * canvas.dpr + phase,
                9,
              );
              expect(((q?.y ?? NaN) + fit.pan.y) * canvas.dpr).toBeCloseTo(
                (c.origin.y + n.y) * canvas.dpr + phase,
                9,
              );
              expect(n.x - R).toBeGreaterThanOrEqual(0);
              expect(n.x + R).toBeLessThanOrEqual(CELL.width);
              expect(n.y - R).toBeGreaterThanOrEqual(0);
              expect(n.y + R).toBeLessThanOrEqual(CELL.height);
            }
            for (const d of s.cells.slice(i + 1)) {
              const apartX =
                d.origin.x >= c.origin.x + CELL.width + CELL.gap ||
                c.origin.x >= d.origin.x + CELL.width + CELL.gap;
              const apartY =
                d.origin.y >= c.origin.y + CELL.height + CELL.gap ||
                c.origin.y >= d.origin.y + CELL.height + CELL.gap;
              expect(apartX || apartY).toBe(true);
            }
          }
        }
      }
    },
  );

  it.each(CANVASES)(
    'T2 masks each piece by cause: never the canvas edge or another cell, hidden only at its ends, unresolved only by its own strike or its sibling ($width×$height @ $dpr)',
    (canvas) => {
      const { dpr } = canvas;
      for (const phase of ROSTER_PHASES)
        for (const { scene, cell } of cellsOf(canvas, phase))
          for (const option of ['u3', 'mirror'] as const) {
            const gold = goldOf(scene, cell, dpr, option);
            if (option === 'mirror' && !gold.fanned) continue;
            const masked = maskPieces(gold, region(cell, dpr));
            const lines = new Map(gold.lines.map((l) => [l.id, l]));
            const where = `${cell.case.name} ${option} @ ${String(phase)}`;
            for (const m of masked) {
              const causes = m.windows.flatMap((w) => w.causes);
              expect(causes, where).not.toContain('edge');
              expect(causes, where).not.toContain('crossing');
              const l = lines.get(m.piece.line);
              if (l === undefined) throw new Error(where);
              // a piece's arc span, device px
              const span =
                m.piece.run !== undefined
                  ? [m.piece.run.s0, m.piece.run.s1]
                  : m.piece.disk !== undefined
                    ? [m.piece.disk.s - l.h, m.piece.disk.s + l.h]
                    : [l.total / 2, l.total / 2];
              if (m.status === 'hidden' && l.total >= 6 * dpr) {
                // under the source dot (P starts R + 1 CSS from its centre) or under the head
                // P starts at the source's centre: its dot covers s ≤ R CSS, a window reaches h + 3 device px past its piece
                const atSource = (span[0] ?? 0) <= R * dpr + l.h + 4;
                const atHead = (span[1] ?? 0) >= l.total - HEAD * dpr - l.h - 4;
                expect(atSource || atHead, `${where} ${m.piece.id}`).toBe(true);
              }
              if (m.status === 'unresolved')
                for (const w of m.windows)
                  if (w.causes.length > 0)
                    expect(
                      w.causes.some((c) => c === 'strike' || c === 'sibling'),
                      `${where} ${m.piece.id} ${w.name}: ${w.causes.join('+')}`,
                    ).toBe(true);
            }
            const measured = masked.filter((m) => m.status === 'measured').length;
            // the contract's zero-length, retrace and short lines (|P| < 6 CSS on the straight chord) may hide every piece
            const chord = (l: (typeof cell.case.lines)[number]) => {
              const [a, b] = [l.source, l.target].map((id) =>
                cell.case.nodes.find((n) => n.id === id),
              );
              return (
                Math.hypot((b?.x ?? NaN) - (a?.x ?? NaN), (b?.y ?? NaN) - (a?.y ?? NaN)) - R - 1
              );
            };
            if (gold.pieces.length > 0 && cell.case.lines.every((l) => chord(l) >= 6))
              expect(measured, where).toBeGreaterThan(0);
          }
    },
  );

  it.each(CANVASES)(
    "T3 the terminal siblings measure each patterned kind's last exposed piece at several distances before the head ($width×$height @ $dpr)",
    (canvas) => {
      const { dpr } = canvas;
      for (const phase of ROSTER_PHASES)
        for (const kind of ['imp', 'sup']) {
          const gaps = new Set<number>();
          for (const { scene, cell } of cellsOf(canvas, phase)) {
            if (!cell.case.name.startsWith(`terminal-${kind}-`)) continue;
            const gold = goldOf(scene, cell, dpr);
            const [l] = gold.lines;
            if (l === undefined) throw new Error(cell.case.name);
            const last = maskPieces(gold, region(cell, dpr))
              .filter((m) => m.status === 'measured')
              .at(-1)?.piece;
            const end =
              last?.run !== undefined
                ? last.run.s1
                : last?.disk !== undefined
                  ? last.disk.s + l.h
                  : NaN;
            const gap = (l.total - HEAD * dpr - end) / dpr;
            expect(gap, `${cell.case.name} @ ${String(phase)}`).toBeLessThan(HEAD);
            gaps.add(Math.round(gap * 100));
          }
          expect(gaps.size, `${kind} @ ${String(phase)}`).toBeGreaterThanOrEqual(3);
        }
    },
  );

  describe.each(CANVASES)('T4 clean rasters ($width×$height @ $dpr)', (canvas) => {
    it.each(ROSTER.map((c) => c.name))(
      'T4 reads %s without a fault, under the fan it was drawn with',
      (name) => {
        const { scene, cell, gold: u3 } = named(canvas, name);
        const r = read(canvas, scene, cell, capture(canvas, u3, cell));
        expect(r.faults).toEqual([]);
        expect(r.option).toBe('u3');
        // nothing measured goes unread: each measured piece's witnesses are each read once
        const masked = maskPieces(u3, region(cell, canvas.dpr));
        const clear = (m: (typeof masked)[number], w: string) =>
          m.windows.find((x) => x.name === w)?.causes.length === 0;
        const measured = masked.filter((m) => m.status === 'measured');
        expect(r.read).toEqual({
          runs: measured.filter((m) => m.piece.run?.complete === true && clear(m, 'core')).length,
          ends: measured
            .filter((m) => m.piece.kind === 'run')
            .reduce((n, m) => n + Number(clear(m, 'front')) + Number(clear(m, 'rear')), 0),
          dots: measured.filter((m) => m.piece.kind === 'disk').length,
          harmonics: r.read.harmonics,
          lobes: 4 * measured.filter((m) => m.piece.kind === 'strike').length,
          cores: 8 * measured.filter((m) => m.piece.kind === 'core').length,
        });
        if (!u3.fanned) return;
        const mirror = goldOf(scene, cell, canvas.dpr, 'mirror');
        const m = read(canvas, scene, cell, capture(canvas, mirror, cell));
        expect(m.faults).toEqual([]);
        // a pair of like lines draws its mirror as U3: only a pair whose lines differ tells the two apart
        const [first] = cell.case.lines;
        const alike = cell.case.lines.every(
          (l) => l.kind === first?.kind && l.superseded === first.superseded && l.lit === first.lit,
        );
        if (!alike) expect(m.option).toBe('mirror');
      },
    );
  });

  /** Each tier I control, planted on its case at S3's origin: the named witness must refuse it. */
  const CONTROLS: {
    control: string;
    on: string;
    witness: RegExp;
    shaft: (l: Line, dpr: number, gold: Gold) => readonly Primitive[] | undefined;
  }[] = [
    {
      control: 'dash-phase',
      on: 'straight-imp',
      witness: /^dash l\d+#run\d+ (front|rear) edge off/,
      shaft: (l, dpr) => [...runs(l, dpr, 6, 10, 2), ...headOf(l)],
    },
    {
      control: 'dash-phase (dots)',
      on: 'straight-sup',
      witness: /^harmonic l\d+: phase sign/,
      shaft: (l, dpr) => [...disks(l, every(4, dpr, l, 2)), ...headOf(l)],
    },
    {
      control: 'dash-length',
      on: 'straight-imp',
      witness: /^dash l\d+#run\d+ rear edge off/,
      shaft: (l, dpr) => [...runs(l, dpr, 7, 10), ...headOf(l)],
    },
    {
      control: 'dots-dashed',
      on: 'straight-sup',
      witness: /^dot l\d+#dot\d+: (mass|centroid) off/,
      shaft: (l, dpr) => {
        const caps = every(5, dpr, l).flatMap((s) => [s, Math.min(s + 1.5 * dpr, l.total)]);
        return [...runs(l, dpr, 1.5, 5), ...disks(l, caps), ...headOf(l)];
      },
    },
    {
      control: 'kind-swap (dots drawn dashed)',
      on: 'straight-sup',
      witness: /^dot l\d+#dot\d+: (mass|centroid) off/,
      shaft: (l, dpr) => [...runs(l, dpr, 6, 10), ...headOf(l)],
    },
    {
      control: 'kind-swap (dashes drawn dotted)',
      on: 'straight-imp',
      witness: /^band (edge|background): /,
      shaft: (l, dpr) => [...disks(l, every(4, dpr, l)), ...headOf(l)],
    },
    {
      control: 'dot-missing',
      on: 'straight-sup',
      witness: /^dot l\d+#dot13: mass off/,
      shaft: (l, dpr) => [
        ...disks(
          l,
          every(4, dpr, l).filter((_, k) => k !== 13),
        ),
        ...headOf(l),
      ],
    },
    {
      control: 'dot-extra',
      on: 'straight-sup',
      witness: /^(band background: |dot l\d+#dot1[34]: (mass|centroid) off)/,
      shaft: (l, dpr) => [...disks(l, [...every(4, dpr, l), (4 * 13 + 2) * dpr]), ...headOf(l)],
    },
    {
      control: 'solid',
      on: 'straight-imp',
      witness: /^band (edge|background): /,
      shaft: (l) => [{ kind: 'stroke', a: l.path.a, b: l.path.b, h: l.h }, ...headOf(l)],
    },
    {
      control: 'strike-none',
      on: 'struck-rec',
      witness: /^lobe l\d+#strike\/\d: mass off/,
      shaft: (l) => l.prims.filter((p) => !strikeOf(l).includes(p)),
    },
    {
      control: 'strike-shift',
      on: 'struck-rec',
      witness: /^lobe l\d+#strike\/\d: centroid off/,
      shaft: (l, dpr, gold) => {
        const { centre, tangent } = strikeFrame(gold);
        const c = { x: centre.x + 2 * dpr * tangent.x, y: centre.y + 2 * dpr * tangent.y };
        return [
          ...l.prims.filter((p) => !strikeOf(l).includes(p)),
          ...bars(c, tangent, Math.PI / 3, l, dpr),
        ];
      },
    },
    {
      control: 'strike-angle',
      on: 'struck-rec',
      witness: /^lobe l\d+#strike\/\d: centroid off/,
      shaft: (l, dpr, gold) => {
        const { centre, tangent } = strikeFrame(gold);
        return [
          ...l.prims.filter((p) => !strikeOf(l).includes(p)),
          ...bars(centre, tangent, Math.PI / 4, l, dpr),
        ];
      },
    },
    {
      control: 'hl-width',
      on: 'hl-core',
      witness: /^core l\d+#core slab \d+ width off/,
      shaft: (l, dpr) =>
        l.lit ? [{ kind: 'stroke', a: l.path.a, b: l.path.b, h: dpr }, ...headOf(l)] : undefined,
    },
  ];

  it.each(CANVASES)(
    'T5 the planted defects fire their named witnesses ($width×$height @ $dpr)',
    (canvas) => {
      for (const c of CONTROLS) {
        const { scene, cell, gold } = named(canvas, c.on);
        const image = capture(canvas, gold, cell, (l) => c.shaft(l, canvas.dpr, gold));
        const r = read(canvas, scene, cell, image);
        expect(
          r.faults.some((f) => c.witness.test(f)),
          `${c.control} on ${c.on}: ${r.faults.slice(0, 4).join(' | ')}`,
        ).toBe(true);
      }
    },
  );

  it.each(CANVASES)(
    "T6 the controls' own drawing reproduces the clean case where it plants nothing ($width×$height @ $dpr)",
    (canvas) => {
      const { dpr } = canvas;
      const same: [string, (l: Line, gold: Gold) => readonly Primitive[]][] = [
        ['straight-imp', (l) => [...runs(l, dpr, 6, 10), ...headOf(l)]],
        ['straight-sup', (l) => [...disks(l, every(4, dpr, l)), ...headOf(l)]],
        [
          'struck-rec',
          (l, gold) => {
            const { centre, tangent } = strikeFrame(gold);
            return [
              ...l.prims.filter((p) => !strikeOf(l).includes(p)),
              ...bars(centre, tangent, Math.PI / 3, l, dpr),
            ];
          },
        ],
      ];
      for (const [name, shaft] of same) {
        const { scene, cell, gold } = named(canvas, name);
        const r = read(
          canvas,
          scene,
          cell,
          capture(canvas, gold, cell, (l) => shaft(l, gold)),
        );
        expect(r.faults, name).toEqual([]);
      }
    },
  );
});
