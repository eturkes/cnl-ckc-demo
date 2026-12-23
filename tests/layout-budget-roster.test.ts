// k3st tier I (`.agent/contracts/k3st.md` `## Grading` tier I, `## Cases`): the isolated roster's packing, its mask
// manifest and its per-piece witnesses, graded on CPU rasters of the styled gold — clean, then each planted defect the
// contract's `## Controls` binds to a tier I witness.
import { describe, expect, it } from 'vitest';

import { METRICS, frameFull } from '../src/network/geometry.ts';
import { gridOf } from '../tools/layout-budget/fidelity.mjs';
import {
  CELL,
  ROSTER,
  ROSTER_PHASES,
  ZOOMED,
  cellGold,
  endWitness,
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

describe("k3st part (6f) consultant-37's specified rows: the roster's gold, masks and witnesses", () => {
  type Case = Cell['case'];
  type CaseLine = Case['lines'][number];
  const [D2, , D1] = CANVASES;
  const lineOf = (o: Partial<CaseLine> = {}): CaseLine => ({
    source: 's',
    target: 't',
    kind: 'implementation',
    superseded: false,
    lit: false,
    isolated: true,
    ...o,
  });
  /** One case alone on a canvas, its source's point in device px. */
  const alone = (canvas: (typeof CANVASES)[number], phase: number, c: Case) => {
    const [scene] = rosterScenes(canvas, canvas.dpr, phase, [c]);
    const cell = scene?.cells[0];
    const s = c.nodes[0];
    if (scene === undefined || cell === undefined || s === undefined) throw new Error(c.name);
    const at = (p: Point) => ({
      x: (cell.origin.x + p.x) * canvas.dpr + phase,
      y: (cell.origin.y + p.y) * canvas.dpr + phase,
    });
    const gold = (option: 'u3' | 'mirror' = 'u3') => goldOf(scene, cell, canvas.dpr, option);
    return { scene, cell, at, source: at(s), gold };
  };
  const caseOf = (name: string): Case => {
    const c = ROSTER.find((x) => x.name === name);
    if (c === undefined) throw new Error(`no roster case ${name}`);
    return c;
  };
  const pieceOf = (gold: Gold, id: string) => {
    const p = gold.pieces.find((x) => x.id.endsWith(id));
    if (p === undefined) throw new Error(`no piece ${id}`);
    return p;
  };
  /** Each window's causes of one piece, by the window's name. */
  const causesOf = (masked: ReturnType<typeof maskPieces>, id: string) => {
    const m = masked.find((x) => x.piece.id.endsWith(id));
    if (m === undefined) throw new Error(`no piece ${id}`);
    return {
      status: m.status,
      ...Object.fromEntries(m.windows.map((w) => [w.name, [...w.causes].sort()])),
    };
  };

  it.each(CANVASES)(
    'T8 (R1) the gold places a fan in U3, its mirror across the chord, every node dot at its point; it is fanned where a pair holds two lines ($width×$height @ $dpr)',
    (canvas) => {
      const { dpr } = canvas;
      for (const phase of ROSTER_PHASES) {
        const c = caseOf('struck-curved');
        const { at, source, gold } = alone(canvas, phase, c);
        // R6: two lines' middles sit 5 CSS px off the chord, a quadratic's control twice that; U3 puts the first above.
        for (const [option, side] of [
          ['u3', -1],
          ['mirror', 1],
        ] as const) {
          const g = gold(option);
          expect(g.fanned).toBe(true);
          expect(g.lines.map((l) => (l.path.c?.y ?? NaN) - source.y)).toEqual([
            expect.closeTo(side * 10 * dpr, 9),
            expect.closeTo(-side * 10 * dpr, 9),
          ]);
          const dots = g.nodeDisks.map((d) => (d.kind === 'disk' ? [d.c.x, d.c.y, d.r] : []));
          expect(dots.map((d) => d.length)).toEqual([3, 3]);
          for (const [k, n] of c.nodes.entries())
            for (const [j, v] of [at(n).x, at(n).y, R * dpr].entries())
              expect(dots[k]?.[j]).toBeCloseTo(v, 9);
        }
        expect(alone(canvas, phase, caseOf('struck-rec')).gold().fanned).toBe(false);
      }
    },
  );

  /** Tier I's lobe windows at a pixel centre: 0 < |x| ≤ 5d, h + 1 < |y| ≤ 5d in the strike's local tangent frame. */
  const lobe = (p: Point, centre: Point, t: Point, h: number, dpr: number) => {
    const x = (p.x - centre.x) * t.x + (p.y - centre.y) * t.y;
    const y = (p.y - centre.y) * t.x - (p.x - centre.x) * t.y;
    return x !== 0 && Math.abs(x) <= 5 * dpr && Math.abs(y) > h + 1 && Math.abs(y) <= 5 * dpr;
  };
  /** Every pixel centre within 12 CSS px of a point. */
  const around = (c: Point, dpr: number) => {
    const n = 12 * dpr;
    return Array.from({ length: (2 * n + 1) ** 2 }, (_, i) => ({
      x: Math.floor(c.x) + (i % (2 * n + 1)) - n + 0.5,
      y: Math.floor(c.y) + Math.floor(i / (2 * n + 1)) - n + 0.5,
    }));
  };
  const inBox = (b: Region, p: Point) =>
    p.x >= b.left && p.x <= b.right && p.y >= b.top && p.y <= b.bottom;

  it.each(CANVASES)(
    "T9 (R1) a strike's window holds exactly the four lobes of its tangent's frame, on a level, a 45° and a zero-length vertical line ($width×$height @ $dpr)",
    (canvas) => {
      const { dpr } = canvas;
      const h = (METRICS.lineWidth / 2) * dpr;
      const struck = (name: string, s: Point, t: Point): Case => ({
        name,
        nodes: [
          { id: 's', ...s },
          { id: 't', ...t },
        ],
        lines: [lineOf({ kind: 'recommendation', superseded: true })],
      });
      const rim = R + 1;
      const root = Math.SQRT1_2;
      const cases = [
        // |P| = 104: the strike 52 CSS px along it.
        { c: caseOf('struck-rec'), tangent: { x: 1, y: 0 }, along: 52 },
        // Points 30√2 apart: the tip R + 1 short of the target.
        {
          c: struck('diagonal', { x: 7, y: 7 }, { x: 37, y: 37 }),
          tangent: { x: root, y: root },
          along: (30 * Math.SQRT2 - rim) / 2,
        },
        // |P| = 0: the source → target direction stands for the tangent.
        {
          c: struck('zero-vertical', { x: 40, y: 20 }, { x: 40, y: 20 + rim }),
          tangent: { x: 0, y: 1 },
          along: 0,
        },
      ];
      for (const phase of ROSTER_PHASES)
        for (const { c, tangent, along } of cases) {
          const { source, gold } = alone(canvas, phase, c);
          const piece = pieceOf(gold(), '#strike');
          const where = `${c.name} @ ${String(phase)}`;
          const centre = {
            x: source.x + along * dpr * tangent.x,
            y: source.y + along * dpr * tangent.y,
          };
          for (const k of ['x', 'y'] as const) {
            expect(piece.strike?.centre[k], where).toBeCloseTo(centre[k], 9);
            expect(piece.strike?.tangent[k], where).toBeCloseTo(tangent[k], 9);
          }
          const [w] = piece.windows;
          if (w === undefined) throw new Error(where);
          // A pixel centre standing on a bound to rounding is either's; the pinned count below decides the bounds.
          const near = (p: Point) => {
            const x = Math.abs((p.x - centre.x) * tangent.x + (p.y - centre.y) * tangent.y);
            const y = Math.abs((p.y - centre.y) * tangent.x - (p.x - centre.x) * tangent.y);
            return [x, x - 5 * dpr, y - h - 1, y - 5 * dpr].some((v) => Math.abs(v) < 1e-6);
          };
          const clear = around(centre, dpr).filter((p) => !near(p));
          const want = clear.filter((p) => lobe(p, centre, tangent, h, dpr));
          expect(want.length, where).toBeGreaterThan(0);
          expect(
            clear.filter((p) => w.test(p.x, p.y)),
            where,
          ).toEqual(want);
          expect(
            want.filter((p) => !inBox(w.box, p)),
            where,
          ).toEqual([]);
          // d1, the strike's centre on a pixel's own: x = ±1…±5 beside y = ±2…±5, the far bounds in. A quarter px down,
          // y = 1.75 = h + 1 stands on the near bound and stays out.
          if (dpr === 1 && c.name === 'struck-rec' && (phase === 0.5 || phase === 0.75)) {
            const held = around(centre, dpr).filter((p) => w.test(p.x, p.y));
            const [xs, ys] =
              phase === 0.5
                ? [
                    [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5],
                    [-5, -4, -3, -2, 2, 3, 4, 5],
                  ]
                : [
                    [-4.25, -3.25, -2.25, -1.25, -0.25, 0.75, 1.75, 2.75, 3.75, 4.75],
                    [-4.25, -3.25, -2.25, 2.75, 3.75, 4.75],
                  ];
            expect(new Set(held.map((p) => p.x - centre.x)), where).toEqual(new Set(xs));
            expect(new Set(held.map((p) => p.y - centre.y)), where).toEqual(new Set(ys));
            expect(held.length, where).toBe(xs.length * ys.length);
          }
        }
    },
  );

  it.each(CANVASES)(
    "T10 (R1) a highlighted core reads the shaft's 64 middle CSS px; a line is short exactly where its shaft is under 6 CSS px ($width×$height @ $dpr)",
    (canvas) => {
      const { dpr } = canvas;
      const { source, gold } = alone(canvas, 0.5, caseOf('hl-core'));
      const core = pieceOf(gold(), '#core').windows[0];
      if (core === undefined) throw new Error('no core window');
      const on = [19.9, 20.1, 52, 80, 83.9, 84.1].map((s) =>
        core.test(source.x + s * dpr, source.y),
      );
      expect(on).toEqual([false, true, true, true, true, false]);
      for (const s of [20.1, 83.9])
        expect(inBox(core.box, { x: source.x + s * dpr, y: source.y })).toBe(true);
      const of = (len: number): Case => ({
        name: `len-${String(len)}`,
        nodes: [
          { id: 's', x: 7, y: 22 },
          { id: 't', x: 7 + len + R + 1, y: 22 },
        ],
        lines: [lineOf({ superseded: true })],
      });
      for (const [len, short] of [
        [0, true],
        [4, true],
        [5.9, true],
        [6.1, false],
        [104, false],
      ] as const)
        expect(alone(canvas, 0.5, of(len)).gold().lines[0]?.short, String(len)).toBe(short);
    },
  );

  it('T11 (R2) each window names the causes that reach it: the source dot and the target dot, its own head, strike and other runs, its sibling, a crossing line; unresolved unless a dot or the head reaches every window', () => {
    const at = (canvas: (typeof CANVASES)[number], c: Case, phase = 0.5) => {
      const { cell, gold } = alone(canvas, phase, c);
      return maskPieces(gold(), region(cell, canvas.dpr));
    };
    // |P| = 104, d1: the source dot covers s ≤ 5, the head s ≥ 97, the target dot s ≥ 105.
    const straight = at(D1, caseOf('straight-imp'));
    expect(causesOf(straight, '#run0')).toEqual({
      status: 'hidden',
      core: ['node'],
      rear: ['node'],
    });
    expect(causesOf(straight, '#run1')).toEqual({
      status: 'measured',
      core: [],
      front: [],
      rear: [],
    });
    expect(causesOf(straight, '#run9')).toEqual({
      status: 'measured',
      core: [],
      front: [],
      rear: ['head'],
    });
    // The dot at s = 52 lies under its own strike.
    expect(causesOf(at(D1, caseOf('struck-sup')), '#dot13')).toEqual({
      status: 'unresolved',
      disk: ['strike'],
    });
    // Four lines on a chord of no length: an outer one runs 15 CSS px out and back, its run [20, 26] over the last 2 px of
    // its run [0, 6]; an inner one runs 5 px out beside both. Two bent siblings never read as each other's own shaft.
    const four = at(D2, {
      name: 'four-retrace',
      nodes: caseOf('zero-length').nodes,
      lines: [lineOf(), lineOf(), lineOf(), lineOf()],
    });
    const outer = four.filter((m) => m.piece.line === 'l0');
    expect(causesOf(outer, '#run0')).toMatchObject({
      core: ['head', 'node', 'shaft', 'sibling'],
    });
    const bent = at(D2, caseOf('curved-imp')).flatMap((m) => m.windows.flatMap((w) => w.causes));
    expect([...new Set(bent)].sort()).toEqual(['head', 'node', 'sibling']);
    // A vertical line of another pair through the run [50, 56] of an ordinary dashed one.
    const cross = caseOf('hl-cross');
    const crossing = at(D2, {
      ...cross,
      name: 'imp-cross',
      lines: [lineOf(), ...cross.lines.slice(1)],
    });
    expect(causesOf(crossing, 'l0#run5')).toMatchObject({ core: ['crossing'] });
    // A dot over the run [10, 16]'s front and a vertical line through its rear: only the front is a dot's, so the run
    // reads unresolved, never hidden.
    const half = at(D1, {
      name: 'half-hidden',
      nodes: [
        { id: 's', x: 7, y: 22 },
        { id: 't', x: 117, y: 22 },
        { id: 'o', x: 15, y: 22 },
        { id: 'u1', x: 23, y: 5 },
        { id: 'u2', x: 23, y: 39 },
      ],
      lines: [
        lineOf(),
        { ...lineOf({ kind: 'recommendation', isolated: false }), source: 'u1', target: 'u2' },
      ],
    });
    expect(causesOf(half, 'l0#run1')).toEqual({
      status: 'unresolved',
      core: ['crossing', 'node'],
      front: ['node'],
      rear: ['crossing'],
    });
  });

  it('T12 (R2) a crop cutting a window on any side masks it by the edge; one leaving it whole does not', () => {
    const { cell, source, gold } = alone(D1, 0.5, caseOf('straight-imp'));
    const g = gold();
    const whole = region(cell, 1);
    // The run [30, 36]: its windows read s 28.5 to 37.5, within h + 3 = 3.75 px of the shaft.
    const [x, y] = [source.x + 33, source.y];
    const cuts: Partial<Region>[] = [{ left: x }, { right: x }, { top: y }, { bottom: y }];
    for (const cut of cuts)
      expect(
        causesOf(maskPieces(g, { ...whole, ...cut }), '#run3'),
        JSON.stringify(cut),
      ).toMatchObject({ core: ['edge'] });
    const about = { left: x - 5, right: x + 5, top: y - 4, bottom: y + 4 };
    expect(causesOf(maskPieces(g, about), '#run3')).toEqual({
      status: 'measured',
      core: [],
      front: [],
      rear: [],
    });
  });

  it('T13 (R3) a cell counts its masked windows by cause, keeps its worst width and centre, and bounds each core slab by itself', () => {
    const straight = named(D1, 'straight-imp');
    const clean = read(
      D1,
      straight.scene,
      straight.cell,
      capture(D1, straight.gold, straight.cell),
    );
    // The source dot covers run 0's core and rear, the target dot the last run's rear; the head run 9's rear and both ends of run 10.
    expect(clean.masks).toEqual({ node: 3, head: 3 });

    const { scene, cell, source, gold } = alone(D1, 0.5, caseOf('hl-core'));
    const g = gold();
    /** The core with its first slab (s 20–28) repainted: `rows` full pixels at normals −1, 0, 1, 2, none elsewhere. */
    const slab = (rows: readonly number[]) => {
      const image = capture(D1, g, cell);
      for (let n = -6; n <= 6; n++)
        for (let k = 0; k < 8; k++) {
          const i = (Math.floor(source.y) + n) * image.width + Math.floor(source.x) + 20 + k;
          const full = k < (rows[n + 1] ?? 0);
          (full ? PAINT.highlight : PAINT.surface).forEach((v, c) => (image.rgba[4 * i + c] = v));
        }
      return read(D1, scene, cell, image);
    };
    const core = (r: ReturnType<typeof slab>) => r.faults.filter((f) => f.startsWith('core '));
    // Mass 20 = 8 × the 2.5 px width; the centre (−3 + 6 + 6) / 20 = .45, then (−2 + 7 + 6) / 20 = .55 past the bound.
    const at45 = slab([3, 8, 6, 3]);
    expect(core(at45)).toEqual([]);
    expect(at45.worst.width).toBeLessThan(0.01);
    expect(at45.worst.centre).toBeCloseTo(0.45, 9);
    const at55 = slab([2, 8, 7, 3]);
    expect(core(at55)).toEqual([expect.stringMatching(/#core slab 0 centre off 0\.550 px$/u)]);
    expect(at55.worst.centre).toBeCloseTo(0.55, 9);

    // A disk left out reads its lost mass, never a centroid it does not have.
    const sup = named(D1, 'straight-sup');
    const lost = pieceOf(sup.gold, '#dot13').disk;
    const without = read(
      D1,
      sup.scene,
      sup.cell,
      capture(D1, sup.gold, sup.cell, (l) =>
        l.prims.filter((p) => p.kind !== 'disk' || Math.abs(p.c.x - (lost?.c.x ?? NaN)) > 0.5),
      ),
    );
    expect(without.faults.filter((f) => f.startsWith('dot '))).toEqual([
      expect.stringMatching(/#dot13: mass off -1\.77 px²$/u),
    ]);
  });

  it('T14 (R4) an end witness weighs one pixel by its foot on a tilted line: the blue channel alone, signed, over the width', () => {
    const { source, gold } = alone(D1, 0.5, caseOf('tilt-imp'));
    const g = gold();
    const [l] = g.lines;
    const run = pieceOf(g, '#run1');
    const rear = run.windows.find((w) => w.name === 'rear');
    if (l === undefined || rear === undefined) throw new Error('no rear window');
    const [fg, bg] = [
      [0, 0, 255],
      [0, 0, 0],
    ];
    // The pixel 17 right and 2 below the source, P along (8, 1): s = (8 × 17 + 2) / √65, 1/√65 off P.
    const [px, py] = [Math.floor(source.x) + 17, Math.floor(source.y) + 2];
    const offset = { x: Math.floor(source.x) - 8, y: Math.floor(source.y) - 8 };
    const [width, height] = [40, 24];
    const image = (on: boolean) => {
      const rgba = new Uint8Array(4 * width * height);
      for (let i = 0; i < width * height; i++) rgba[4 * i + 3] = 255;
      if (on) rgba[4 * ((py - offset.y) * width + px - offset.x) + 2] = 255;
      return { width, height, rgba };
    };
    const area = {
      left: offset.x,
      top: offset.y,
      right: offset.x + width,
      bottom: offset.y + height,
    };
    const own = gridOf(l.prims, 0, area);
    const at = (on: boolean) => endWitness(image(on), offset, l.path, 16, l.h, own, rear, fg, bg);
    const s = (8 * 17 + 2) / Math.sqrt(65);
    const want = (1.5 - Math.abs(s - 16)) / METRICS.lineWidth;
    expect(want).toBeCloseTo(0.25547108446, 9);
    expect(at(true) - at(false)).toBeCloseTo(want, 9);
  });
});
