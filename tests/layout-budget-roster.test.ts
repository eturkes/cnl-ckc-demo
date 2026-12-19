// k3st tier I (`.agent/contracts/k3st.md` `## Grading` tier I, `## Cases`): the isolated roster's packing, its mask
// manifest and its per-piece witnesses, graded on CPU rasters of the styled gold — clean, then each planted defect the
// contract's `## Controls` binds to a tier I witness.
import { describe, expect, it } from 'vitest';

import { METRICS, frameFull } from '../src/network/geometry.ts';
import {
  CELL,
  ROSTER,
  ROSTER_PHASES,
  ZOOMED,
  cellGold,
  maskPieces,
  readCell,
  rosterScenes,
} from '../tools/layout-budget/k3-roster.mjs';
import {
  CONTROL_PHASES,
  K3_STYLE_CONTROLS,
  bars,
  cellRegion,
  controlManifest,
  cpuCapture,
  disks,
  every,
  groupsOf,
  headOf,
  runs,
  strikeFrame,
  strikeOf,
  styleControlsAt,
} from '../tools/layout-budget/k3-plants.mjs';

type Primitive = import('../tools/layout-budget/fidelity.mjs').Primitive;
type Scene = ReturnType<typeof rosterScenes>[number];
type Cell = Scene['cells'][number];
type Gold = ReturnType<typeof cellGold>;
type Line = Gold['lines'][number];
type Region = { left: number; top: number; right: number; bottom: number };
type Point = { x: number; y: number };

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

const region = (cell: Cell, dpr: number): Region => cellRegion(cell, dpr);

/** Every cell of one canvas and origin, with its scene. */
const cellsOf = (canvas: (typeof CANVASES)[number], phase: number) =>
  rosterScenes(canvas, canvas.dpr, phase).flatMap((scene) =>
    scene.cells.map((cell) => ({ scene, cell })),
  );

const goldOf = (scene: Scene, cell: Cell, dpr: number, option: 'u3' | 'mirror' = 'u3') =>
  cellGold(scene.scene.layout, cell, { dpr, camera: scene.camera, option, paint: PAINT });

/**
 * A whole-canvas capture holding one cell: the surface, then each paint group mixed over it in order (edge,
 * highlight, dots), rounded to codes. `shaft` replaces a line's primitives — the planted defect.
 */
const capture = (
  canvas: (typeof CANVASES)[number],
  gold: Gold,
  cell: Cell,
  shaft: (l: Line) => readonly Primitive[] | undefined = () => undefined,
) => cpuCapture(canvas, cell, groupsOf(gold, PAINT, { shaft }), PAINT);

/** The cell graded as `rosterCases` reads it, under each fan option it admits. */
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

/** The one cell named `name` on a canvas at S3's origin (+.5 device px). */
const named = (canvas: (typeof CANVASES)[number], name: string) => {
  const found = cellsOf(canvas, 0.5).find(({ cell }) => cell.case.name === name);
  if (found === undefined) throw new Error(`no roster case ${name}`);
  return { ...found, gold: goldOf(found.scene, found.cell, canvas.dpr) };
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

  /**
   * Each tier I control (`k3-plants.mjs` `K3_STYLE_CONTROLS`), planted on the gold at each graded origin: the manifest must read
   * every family's plant as moving its case and its named witness as refusing it there. One family a case (each bound on
   * its canvas) keeps each well inside vitest's default timeout at DPR 3, the zoomed staging's included.
   */
  it.each(
    CANVASES.flatMap((c) =>
      Object.entries(K3_STYLE_CONTROLS).flatMap(([plant, families]) =>
        families.flatMap((f, family) =>
          f.dprs === undefined || f.dprs.includes(c.dpr)
            ? CONTROL_PHASES.map((phase) => ({ ...c, plant, family, label: f.label ?? '', phase }))
            : [],
        ),
      ),
    ),
  )(
    'T5 the planted defects fire their named witnesses ($width×$height @ $dpr, $plant $label, origin $phase)',
    (canvas) => {
      const family = K3_STYLE_CONTROLS[canvas.plant]?.[canvas.family];
      if (family === undefined)
        throw new Error(`no family ${canvas.plant} #${String(canvas.family)}`);
      const table = { [canvas.plant]: [family] } as typeof K3_STYLE_CONTROLS;
      const m = controlManifest(canvas, PAINT, { table, phases: [canvas.phase] });
      expect(m.map((c) => c.name)).toEqual(styleControlsAt(canvas.dpr, table).map((c) => c.name));
      expect(m.length).toBeGreaterThan(0);
      expect(m.flatMap((c) => c.vacuous)).toEqual([]);
      for (const c of m)
        for (const k of c.cases.filter((x) => !x.blind))
          expect(k.fired.length, `${c.name} on ${k.name}`).toBeGreaterThan(0);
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

  /**
   * k3st part 4b2, the zoomed staging (`ZOOMED`): the corners' fit below the staging's zoom, the camera the adapter's
   * `zoomAt` reaches from that fit, and every cell's points and pieces where the zoom-1 staging puts them.
   */
  it.each(CANVASES.flatMap((c) => CONTROL_PHASES.map((phase) => ({ ...c, phase }))))(
    'T7 the zoomed staging keeps each cell at its zoom-1 screen place ($width×$height @ $dpr, origin $phase)',
    (canvas) => {
      const { dpr, phase } = canvas;
      const plain = rosterScenes(canvas, dpr, phase, ROSTER);
      const zoomed = rosterScenes(canvas, dpr, phase, ROSTER, ZOOMED);
      expect(zoomed.map((s) => s.cells.map((c) => c.case.name))).toEqual(
        plain.map((s) => s.cells.map((c) => c.case.name)),
      );
      for (const [k, s] of zoomed.entries()) {
        const fit = frameFull(s.scene.layout, canvas);
        expect(s.fit).toEqual(fit);
        expect(fit.zoom).toBeLessThan(ZOOMED.zoom);
        const at = { x: ZOOMED.at.x * canvas.width, y: ZOOMED.at.y * canvas.height };
        expect(s.camera).toEqual({
          zoom: ZOOMED.zoom,
          pan: {
            x: at.x - ((at.x - fit.pan.x) * ZOOMED.zoom) / fit.zoom,
            y: at.y - ((at.y - fit.pan.y) * ZOOMED.zoom) / fit.zoom,
          },
        });
        const twin = plain[k] as Scene;
        const place = (sc: Scene, id: string) => {
          const n = sc.scene.layout.nodes.find((m: { id: string }) => m.id === id) as Point;
          return {
            x: n.x * sc.camera.zoom + sc.camera.pan.x,
            y: n.y * sc.camera.zoom + sc.camera.pan.y,
          };
        };
        for (const [j, cell] of s.cells.entries()) {
          for (const id of cell.ids.values()) {
            const [a, b] = [place(s, id), place(twin, id)];
            expect(Math.hypot(a.x - b.x, a.y - b.y), id).toBeLessThan(1e-9);
          }
          const [g, h] = [goldOf(s, cell, dpr), goldOf(twin, twin.cells[j] as Cell, dpr)];
          expect(g.zoom).toBe(ZOOMED.zoom);
          for (const [i, l] of g.lines.entries()) {
            const m = h.lines[i] as Line;
            const ends = [l.path.a, l.path.b, ...(l.path.c === null ? [] : [l.path.c])];
            const twins = [m.path.a, m.path.b, ...(m.path.c === null ? [] : [m.path.c])];
            for (const [e, p] of ends.entries()) {
              const q = twins[e] as Point;
              expect(Math.hypot(p.x - q.x, p.y - q.y), `${cell.case.name} ${l.id}`).toBeLessThan(
                1e-6,
              );
            }
          }
        }
      }
    },
  );
});
