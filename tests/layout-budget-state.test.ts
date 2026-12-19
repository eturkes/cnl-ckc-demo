// k3st `## Controls` part 4b (tier W + matched frames): glref's state plants (`glref-styles.ts` `STATE_PLANTS`)
// against the gold that models each (`k3-scene.mjs` `sceneGold`), line for line; the state manifest that reads each
// view's plant on the gold before any run (`stateManifest`); `gradeControl`'s witness lists; and the table binding each
// plant to its views or matched record; part 4b2b's whole-scene style rows (`K3_SCENE_STYLE_CONTROLS`, S8–S10). The live
// firing is `pnpm layout:budget --fidelity --arm glref`'s state unit.
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { METRICS, focusSets } from '../src/network/geometry.ts';
import { syntheticScene } from '../tools/layout-budget/fidelity.mjs';
import { gestureCamera } from '../tools/layout-budget/k3-gesture.mjs';
import {
  SCENE_PLANTS,
  STATE_PLANTS,
  STYLE_PLANTS,
  type StatePlant,
  lineStyles,
} from '../tools/layout-budget/glref-styles.ts';
import { gradeControl } from '../tools/layout-budget/k3.mjs';
import {
  K3_SCENE_STYLE_CONTROLS,
  K3_STATE_CONTROLS,
  STATE_CROPS,
  STATE_UNIT_CONTROLS,
  cameraGap,
  loadAssets,
  sceneGold,
  sceneKinds,
  stateManifest,
  subjects,
  viewModel,
  views,
  zoomOf,
} from '../tools/layout-budget/k3-scene.mjs';
import { styledCache, styledScene } from '../tools/layout-budget/styled-scene.ts';
import { lineGroups } from '../tools/layout-budget/styles.mjs';

type Kind = 'recommendation' | 'implementation' | 'supporting';
const PAINT = {
  edge: [40, 90, 160],
  highlight: [214, 120, 20],
  fill: () => [200, 60, 50],
};
const BG = [240, 236, 228];
const DPR = 2;
const SIZE = { width: 400, height: 360 };
const CAMERA = { zoom: 1, pan: { x: 30, y: 40 } };
const FIT = { zoom: 0.8, pan: { x: 12, y: 16 } };
// A pair a–b holding one line of each kind and a reverse line (U3 slots move when two kinds hide), and a lone a–c line.
const NODES = [
  { id: 'a', x: 10, y: 20 },
  { id: 'b', x: 130, y: 30 },
  { id: 'c', x: 20, y: 120 },
];
const LINES: [string, string, { kind: Kind; superseded: boolean }][] = [
  ['a', 'b', { kind: 'implementation', superseded: false }],
  ['a', 'b', { kind: 'recommendation', superseded: false }],
  ['a', 'b', { kind: 'supporting', superseded: false }],
  ['b', 'a', { kind: 'implementation', superseded: false }],
  ['a', 'c', { kind: 'supporting', superseded: false }],
];
const scene = syntheticScene(NODES, LINES);
const ids = scene.network.lines.map((l) => l.id);
const REC = 'l1';

type Setup = { lit?: string[]; kinds?: Kind[] | null; show?: boolean; dropLit?: boolean };
/** glref's drawn lines (tip, lit) after the given commands, under a state plant. */
const glref = (plant: StatePlant | null, s: Setup) => {
  const style = lineStyles('test', plant);
  if (s.lit !== undefined) style.highlight(s.lit, ids);
  if (s.kinds !== undefined && s.kinds !== null) style.kinds(s.kinds);
  if (s.show === true) style.show();
  return styledScene({
    view: { kind: 'full', scene },
    camera: CAMERA,
    ratio: DPR,
    W: SIZE.width * DPR,
    H: SIZE.height * DPR,
    style,
    cache: styledCache(),
    state: plant,
    dropLit: s.dropLit === true,
  }).lines.map((l) => ({ tip: l.tip, c: 'c' in l.path ? l.path.c : null, lit: l.lit }));
};
/** The gold's drawn lines under the commanded state the same commands leave. */
const gold = (plant: StatePlant | null, s: Setup) =>
  sceneGold(
    scene,
    {
      nodes: NODES,
      order: ids,
      full: true,
      camera: CAMERA,
      fit: FIT,
      dpr: DPR,
      lit: s.show === true ? [] : (s.lit ?? []),
      kinds: s.kinds ?? null,
      size: SIZE,
    },
    plant,
    PAINT,
    s.lit ?? [],
  ).lines.map((l) => ({
    tip: l.tip,
    c: l.stroke.kind === 'curve' ? l.stroke.c : null,
    lit: l.lit,
  }));
type Drawn = { tip: { x: number; y: number }; c: { x: number; y: number } | null; lit: boolean };
const sorted = (xs: Drawn[]) =>
  [...xs].sort(
    (p, q) =>
      p.tip.x - q.tip.x ||
      p.tip.y - q.tip.y ||
      (p.c?.x ?? 0) - (q.c?.x ?? 0) ||
      (p.c?.y ?? 0) - (q.c?.y ?? 0) ||
      Number(p.lit) - Number(q.lit),
  );
const same = (p: ReturnType<typeof gold>, q: ReturnType<typeof gold>) => {
  const [a, b] = [sorted(p), sorted(q)];
  expect(a.length).toBe(b.length);
  for (const [i, x] of a.entries()) {
    const y = b[i];
    expect(y).toBeDefined();
    if (y === undefined) return;
    expect(Math.abs(x.tip.x - y.tip.x)).toBeLessThan(1e-9);
    expect(Math.abs(x.tip.y - y.tip.y)).toBeLessThan(1e-9);
    expect(x.c === null).toBe(y.c === null);
    expect(Math.abs((x.c?.x ?? 0) - (y.c?.x ?? 0))).toBeLessThan(1e-9);
    expect(Math.abs((x.c?.y ?? 0) - (y.c?.y ?? 0))).toBeLessThan(1e-9);
    expect(x.lit).toBe(y.lit);
  }
};

describe('k3st part 4b state plants', () => {
  it('S1 the style state plants: show keeps, kinds clears, a null clear leaves its first line wide', () => {
    const keep = lineStyles('t', 'hl-show');
    keep.highlight([REC], ids);
    keep.show();
    expect(keep.lit(REC)).toBe(true);
    const clean = lineStyles('t');
    clean.highlight([REC], ids);
    clean.show();
    expect(clean.lit(REC)).toBe(false);
    const drop = lineStyles('t', 'hl-drop-kinds');
    drop.highlight([REC], ids);
    drop.kinds(['recommendation']);
    expect(drop.lit(REC)).toBe(false);
    clean.highlight([REC], ids);
    clean.kinds(['recommendation']);
    expect(clean.lit(REC)).toBe(true);
    const residue = lineStyles('t', 'hl-residue');
    residue.highlight(['l2', REC], ids);
    residue.highlight(null, ids);
    expect([residue.lit('l2'), residue.wide('l2'), residue.wide(REC)]).toEqual([
      false,
      true,
      false,
    ]);
    residue.highlight([REC], ids);
    expect(residue.wide('l2')).toBe(false);
    residue.highlight(null, ids);
    residue.show();
    expect(residue.wide(REC)).toBe(false);
    residue.highlight(['l2'], ids);
    residue.highlight([REC], ids);
    expect(residue.wide('l2')).toBe(false);
    // Before any highlight a null clear leaves no line wide, whatever string names it.
    const fresh = lineStyles('t', 'hl-residue');
    fresh.highlight(null, ids);
    expect([...ids, '', 'Stryker was here'].filter((id) => fresh.wide(id))).toEqual([]);
    clean.highlight(['l2'], ids);
    clean.highlight(null, ids);
    expect(clean.wide('l2')).toBe(false);
  });

  it('S2 the gold draws each scene plant as glref does, line for line, and each plant moves a line', () => {
    const recOnly: Kind[] = ['recommendation'];
    const cases: [StatePlant | null, Setup][] = [
      [null, { kinds: recOnly }],
      ['kind-drawn', { kinds: recOnly }],
      ['kind-fan', { kinds: recOnly }],
      [null, { lit: [REC, 'l0'] }],
      [
        'hl-drop-kinds',
        { lit: [REC, 'l0'], kinds: ['recommendation', 'implementation', 'supporting'] },
      ],
      ['hl-show', { lit: [REC], show: true }],
      [null, { lit: [REC], show: true }],
    ];
    for (const [plant, s] of cases) same(glref(plant, s), gold(plant, s));
    same(glref(null, { lit: [REC], dropLit: true }), gold('hl-drop-pan', { lit: [REC] }));
    const base = sorted(gold(null, { kinds: recOnly }));
    expect(sorted(gold('kind-drawn', { kinds: recOnly })).length).toBe(LINES.length);
    expect(sorted(gold('kind-fan', { kinds: recOnly }))).not.toEqual(base);
    expect(gold('hl-drop-pan', { lit: [REC] }).some((l) => l.lit)).toBe(false);
    // Literal pins (R6: a slot's control point 2 × bend × 10 CSS px off the chord): the recommendation alone on a–b draws
    // straight; under kind-fan it keeps slot 1 of 4 (bend −0.5), its control point 10 CSS px = 20 device px off the chord.
    const recLine = (plant: StatePlant | null) => {
      const g = sceneGold(
        scene,
        {
          nodes: NODES,
          order: ids,
          full: true,
          camera: CAMERA,
          fit: FIT,
          dpr: DPR,
          lit: [],
          kinds: recOnly,
          size: SIZE,
        },
        plant,
        PAINT,
      );
      const l = g.lines.find((x) => x.id === REC);
      if (l === undefined) throw new Error('no recommendation line');
      return l.stroke;
    };
    expect(recLine(null).kind).toBe('stroke');
    const stale = recLine('kind-fan');
    if (stale.kind !== 'curve') throw new Error('kind-fan drew the recommendation straight');
    const [dx, dy] = [stale.b.x - stale.a.x, stale.b.y - stale.a.y];
    const off =
      Math.abs(dx * (stale.c.y - stale.a.y) - dy * (stale.c.x - stale.a.x)) / Math.hypot(dx, dy);
    expect(Math.abs(off - 20)).toBeLessThan(1e-6);
    expect(gold('hl-show', { lit: [REC], show: true }).filter((l) => l.lit)).toHaveLength(1);
  });

  it("S3 kind-refit's gold reads the full view at its fit, a focus view at its own camera", () => {
    const inputs = {
      nodes: NODES,
      order: ids,
      full: true,
      camera: CAMERA,
      fit: FIT,
      dpr: DPR,
      lit: [],
      kinds: ['recommendation'],
      size: SIZE,
    };
    expect(sceneGold(scene, inputs, 'kind-refit', PAINT).camera).toEqual(FIT);
    expect(sceneGold(scene, { ...inputs, full: false }, 'kind-refit', PAINT).camera).toEqual(
      CAMERA,
    );
    expect(sceneGold(scene, inputs, null, PAINT).camera).toEqual(CAMERA);
  });

  it('S4 the state manifest: a live plant, one moving nothing, one its witness never refuses', () => {
    const at = (plant: StatePlant | null, s: Setup) =>
      sceneGold(
        scene,
        {
          nodes: NODES,
          order: ids,
          full: true,
          camera: CAMERA,
          fit: FIT,
          dpr: DPR,
          lit: s.lit ?? [],
          kinds: s.kinds ?? null,
          size: { width: SIZE.width * DPR, height: SIZE.height * DPR },
        },
        plant,
        PAINT,
      );
    const recOnly: Kind[] = ['recommendation'];
    const clean = at(null, { kinds: recOnly });
    const read = (planted: ReturnType<typeof at>, expect_: RegExp) =>
      stateManifest({
        clean: clean.groups,
        planted: planted.groups,
        size: { width: SIZE.width * DPR, height: SIZE.height * DPR },
        dots: clean.dots,
        bg: BG,
        expect: expect_,
      });
    const live = read(at('kind-drawn', { kinds: recOnly }), /^band background: /u);
    expect(live.vacuous).toEqual([]);
    expect(live.footprint.length).toBeGreaterThan(0);
    expect(live.fired[0]).toMatch(/^band background: /u);
    expect(read(clean, /^band background: /u).vacuous).toEqual([
      'the plant moves nothing on the canvas',
    ]);
    expect(read(at('kind-drawn', { kinds: recOnly }), /^band highlight: /u).vacuous).toEqual([
      'its witness never refuses it on the gold',
    ]);
    // The crop stays within its bound whatever the plant moves.
    const refit = read(at('kind-refit', { kinds: recOnly }), /^band /u);
    expect(refit.region?.width ?? 0).toBeLessThanOrEqual(400);
    expect(refit.region?.height ?? 0).toBeLessThanOrEqual(400);
    expect(lineGroups([], PAINT).map((g) => g.name)).toEqual(['edge', 'highlight']);
  });

  it('S5 gradeControl: every witness of a list is required on the same case; a planted unstable instrument refuses nothing', () => {
    const clean = { name: 'v', phase: 0, faults: [], off: new Set<number>(), marks: new Map() };
    const planted = (faults: string[], instrument: string[] = []) => ({
      name: 'v',
      phase: 0,
      faults,
      marks: new Map(faults.map((f) => [f, [1]])),
      instrument,
    });
    const both = ['^band ', '^camera: reported off'];
    const one = gradeControl(
      {
        expect: both,
        cases: [planted(['band edge: 3 solid pixels off by up to 90 codes, first at {}'])],
      },
      [clean],
    );
    expect(one.missed).toHaveLength(1);
    const two = gradeControl(
      {
        expect: both,
        cases: [
          planted([
            'band edge: 3 solid pixels off by up to 90 codes, first at {}',
            'camera: reported off the predicted camera by 1.00e-1',
          ]),
        ],
      },
      [clean],
    );
    expect([two.missed.length, two.vacuous]).toEqual([0, []]);
    const single = gradeControl(
      {
        expect: '^band ',
        cases: [planted(['band edge: 3 solid pixels off by up to 90 codes, first at {}'])],
      },
      [clean],
    );
    expect([single.missed.length, single.vacuous]).toEqual([0, []]);
    const unstable = gradeControl(
      {
        expect: '^hl clear: ',
        cases: [
          planted(
            ['hl clear: 4 composite px, 0 G px differ'],
            ['A/A: 2 composite px, 0 G px differ'],
          ),
        ],
      },
      [clean],
    );
    expect(unstable.vacuous).toEqual(['v@0 read its own instrument unstable']);
  });

  it('S6 the table binds every state plant to views the scene holds or to a matched record', () => {
    const named = subjects(loadAssets(fileURLToPath(new URL('..', import.meta.url))));
    const keys = new Set(views(named).map((v) => v.key));
    expect(Object.keys(K3_STATE_CONTROLS).sort()).toEqual([...STATE_PLANTS].sort());
    for (const [plant, families] of Object.entries(K3_STATE_CONTROLS))
      for (const f of families) {
        expect(f.expect.length, plant).toBeGreaterThan(0);
        expect(f.matched !== undefined || (f.views ?? []).length > 0, plant).toBe(true);
        for (const v of f.views ?? []) expect(keys.has(v), `${plant} ${v}`).toBe(true);
        if (f.matched !== undefined) expect(['strike-clear', 'strike-show']).toContain(f.matched);
      }
    expect(K3_STATE_CONTROLS['kind-refit']?.[0]?.expect.map((e) => e.source)).toEqual([
      '^band (?:edge|background|highlight|dots [a-z-]+): ',
      '^camera: reported off the predicted camera',
    ]);
    expect(K3_STATE_CONTROLS['hl-show']?.[1]?.previous?.(named)).toEqual(named.seq.lit);
  });

  it("S9 (part 4b2b) the whole-scene style rows name glref's scene plants and phase-zoom, on views the scene holds", () => {
    const named = subjects(loadAssets(fileURLToPath(new URL('..', import.meta.url))));
    const keys = new Set(views(named).map((v) => v.key));
    expect(Object.keys(K3_SCENE_STYLE_CONTROLS).sort()).toEqual(
      [...SCENE_PLANTS, 'phase-zoom'].sort(),
    );
    const styled = new Set<string>([...STYLE_PLANTS, ...SCENE_PLANTS]);
    for (const [plant, families] of Object.entries(K3_SCENE_STYLE_CONTROLS)) {
      expect(styled.has(plant), plant).toBe(true);
      expect(Object.keys(K3_STATE_CONTROLS), plant).not.toContain(plant);
      for (const f of families) {
        expect(f.matched, plant).toBeUndefined();
        expect((f.views ?? []).length, plant).toBeGreaterThan(0);
        for (const v of f.views ?? []) expect(keys.has(v), `${plant} ${v}`).toBe(true);
        expect(f.expect.map((e) => e.source)).toEqual(['^band (?:edge|background): ']);
      }
    }
    // the state unit runs both tables, the state rows first
    expect(Object.keys(STATE_UNIT_CONTROLS)).toEqual([
      ...Object.keys(K3_STATE_CONTROLS),
      ...Object.keys(K3_SCENE_STYLE_CONTROLS),
    ]);
  });

  it('S11 (part 6e) each state and whole-scene style plant binds exactly the families the contract names: its matched record, its views and its witnesses (k3st parts 4b + 4b2b)', () => {
    const bind = (t: typeof K3_STATE_CONTROLS) =>
      Object.fromEntries(
        Object.entries(t).map(([k, fs]) => [
          k,
          fs.map((f) => ({
            matched: f.matched ?? null,
            views: f.views ?? [],
            expect: f.expect.map((e) => e.source),
          })),
        ]),
      );
    const band = (views: string[], witness: string) => ({
      matched: null,
      views,
      expect: [witness],
    });
    const kinds = ['kinds-pan', 'seq-kind-off'];
    expect(bind(K3_STATE_CONTROLS)).toEqual({
      'hl-residue': [{ matched: 'strike-clear', views: [], expect: ['^hl clear: '] }],
      'hl-show': [
        { matched: 'strike-show', views: [], expect: ['^show: the highlight survived show'] },
        band(['seq-focus'], '^band (?:edge|background): '),
      ],
      'hl-drop-pan': [band(['strike-lit', 'drag-lit-settled'], '^band highlight: ')],
      'hl-drop-kinds': [band(['seq-kind-off'], '^band highlight: ')],
      'kind-drawn': [band(kinds, '^band background: ')],
      'kind-refit': [
        {
          matched: null,
          views: kinds,
          expect: [
            '^band (?:edge|background|highlight|dots [a-z-]+): ',
            '^camera: reported off the predicted camera',
          ],
        },
      ],
      'kind-fan': [band(kinds, '^band (?:edge|background): ')],
    });
    const pose = ['zoom1.6-off', 'seq-pose'];
    expect(bind(K3_SCENE_STYLE_CONTROLS)).toEqual({
      'phase-clip': [band(pose, '^band (?:edge|background): ')],
      'phase-zoom': [band(pose, '^band (?:edge|background): ')],
    });
  });

  it('S10 (part 4b2b) a whole-scene style plant is inert without its cause: zoom 1, or every line inside the canvas', () => {
    const at = (camera: { zoom: number; pan: { x: number; y: number } }, plant: string | null) =>
      JSON.stringify(
        sceneGold(
          scene,
          {
            nodes: NODES,
            order: ids,
            full: true,
            camera,
            fit: FIT,
            dpr: DPR,
            lit: [],
            kinds: null,
            size: { width: SIZE.width * DPR, height: SIZE.height * DPR },
          },
          plant,
          PAINT,
        ).groups,
      );
    // CAMERA = zoom 1, every concept inside the canvas
    expect(at(CAMERA, 'phase-zoom')).toBe(at(CAMERA, null));
    expect(at(CAMERA, 'phase-clip')).toBe(at(CAMERA, null));
    const zoomed = { zoom: 1.6, pan: CAMERA.pan };
    expect(at(zoomed, 'phase-zoom')).not.toBe(at(zoomed, null));
    // 80 CSS px left: a sits off the canvas, so the a–b and a–c lines enter across its left edge
    const left = { zoom: 1, pan: { x: CAMERA.pan.x - 80, y: CAMERA.pan.y } };
    expect(at(left, 'phase-clip')).not.toBe(at(left, null));
    expect(at(left, 'phase-zoom')).toBe(at(left, null));
  });
});

describe('k3st part 4b state manifests on the shipped asset', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const shipped = loadAssets(root);
  const named = subjects(shipped);
  const byKey = new Map(views(named).map((v) => [v.key, v]));
  const sets = new Map(focusSets(shipped.network).map((f) => [f.key, f]));
  const every = sceneKinds(shipped);
  type Canvas = { width: number; height: number; dpr: number };
  const commandedOf = (show: 'full' | { focus: string }) =>
    show === 'full'
      ? ({ kind: 'full' } as const)
      : ({
          kind: 'focus',
          subject: show.focus.startsWith('concept:') ? show.focus.slice('concept:'.length) : null,
          nodes: shipped.layout.focus[show.focus] ?? [],
          lines: (sets.get(show.focus)?.lines ?? []).map((l) => l.id),
        } as const);
  /** The page's log of a touch script delivered whole. */
  const deliver = (steps: { type: string; points: { id: number; x: number; y: number }[] }[]) => {
    const log: { type: 'down' | 'move' | 'up'; id: number; x: number; y: number }[] = [];
    const down = new Map<number, { x: number; y: number }>();
    for (const s of steps) {
      if (s.type === 'touchEnd') {
        for (const [id, p] of down) log.push({ type: 'up', id, ...p });
        down.clear();
        continue;
      }
      for (const p of s.points) {
        log.push({ type: down.has(p.id) ? 'move' : 'down', id: p.id, x: p.x, y: p.y });
        down.set(p.id, { x: p.x, y: p.y });
      }
    }
    return log;
  };
  /** A view's inputs as `command` and `sceneCase` read them: the pose, the last `show`, the commanded style. */
  const inputsOf = (key: string, canvas: Canvas) => {
    const view = byKey.get(key);
    if (view === undefined) throw new Error(`no view ${key}`);
    let commanded = commandedOf(view.show);
    let model = viewModel(shipped, commanded, canvas);
    let camera = zoomOf(view, commanded.kind, canvas, model.camera)?.camera ?? model.camera;
    let lit: string[] = [];
    let kinds: string[] | null = null;
    for (const step of view.pre ?? []) if ('highlight' in step) lit = [...(step.highlight ?? [])];
    if (view.touch !== undefined)
      camera = gestureCamera(
        camera,
        commanded.kind === 'full'
          ? { minZoom: model.camera.zoom, maxZoom: METRICS.maxZoom }
          : { minZoom: 1, maxZoom: 1 },
        deliver(view.touch(canvas, camera)),
      );
    for (const step of view.then ?? []) {
      if ('show' in step) {
        commanded = commandedOf(step.show);
        model = viewModel(shipped, commanded, canvas);
        camera = model.camera;
        lit = [];
      } else if ('highlight' in step) lit = [...(step.highlight ?? [])];
      else if ('kinds' in step) kinds = [...step.kinds];
    }
    return {
      nodes: model.nodes,
      order: model.order,
      full: commanded.kind === 'full',
      camera,
      fit: model.camera,
      dpr: canvas.dpr,
      lit,
      kinds,
      size: {
        width: Math.round(canvas.width * canvas.dpr),
        height: Math.round(canvas.height * canvas.dpr),
      },
    };
  };
  const PAINT_SHIPPED = {
    edge: [40, 90, 160],
    highlight: [214, 120, 20],
    fill: () => [200, 60, 50],
  };
  const CANVASES: readonly Canvas[] = [
    { width: 288, height: 320, dpr: 2 },
    { width: 343, height: 440, dpr: 3 },
    { width: 1152, height: 660, dpr: 1 },
  ];
  // S7 + S8 read each view's manifest crop by crop (`stateManifest` `only`): a manifest over a plant that moves many
  // pieces takes 2–9 s a view on the i7-6820HQ, past vitest's 5 s; a witness is live on a view iff one crop fires.
  const golds = new Map<
    string,
    {
      inputs: ReturnType<typeof inputsOf>;
      before: ReturnType<typeof sceneGold>;
      after: ReturnType<typeof sceneGold>;
    }
  >();
  const fired = new Map<string, number>();
  for (const [s, table] of [
    ['S7', K3_STATE_CONTROLS],
    ['S8 (part 4b2b)', K3_SCENE_STYLE_CONTROLS],
  ] as const)
    for (const canvas of CANVASES)
      for (const [plant, families] of Object.entries(table))
        for (const f of families)
          for (const key of f.views ?? []) {
            const where = `${key} at ${String(canvas.width)} × ${String(canvas.height)} @ ${String(canvas.dpr)}`;
            const at = `${plant} (${f.label}) on ${where}`;
            const goldOf = () => {
              const known = golds.get(at);
              if (known !== undefined) return known;
              const inputs = inputsOf(key, canvas);
              const g = {
                inputs,
                before: sceneGold(shipped, inputs, null, PAINT_SHIPPED),
                after: sceneGold(shipped, inputs, plant, PAINT_SHIPPED, f.previous?.(named) ?? []),
              };
              golds.set(at, g);
              return g;
            };
            it(`${s} ${at}: the golds`, () => {
              const { inputs, before, after } = goldOf();
              expect(
                inputs.kinds === null ||
                  every.some((k) => !inputs.kinds?.includes(k)) ||
                  key !== 'kinds-pan',
              ).toBe(true);
              expect(after.groups).not.toEqual(before.groups);
            });
            const camera = f.expect.filter((e) => e.source.startsWith('^camera'));
            const band = f.expect.filter((e) => !e.source.startsWith('^camera'));
            if (camera.length > 0)
              it(`${s} ${at}: the commanded camera`, () => {
                const { inputs, after } = goldOf();
                expect(cameraGap(after.camera, inputs.camera), key).toBeGreaterThan(1e-6);
              });
            for (const [j, e] of band.entries()) {
              const id = `${at} /${e.source}/`;
              const read = (only: number | null) => {
                const { inputs, before, after } = goldOf();
                return stateManifest({
                  clean: before.groups,
                  planted: after.groups,
                  size: inputs.size,
                  dots: before.dots,
                  bg: BG,
                  expect: e,
                  only,
                });
              };
              for (let k = 0; k < STATE_CROPS; k++)
                it(`${s} ${id}: crop ${String(k + 1)}`, () => {
                  // a crop after one that fired adds nothing to the verdict
                  if ((fired.get(id) ?? 0) > 0) return;
                  fired.set(id, (fired.get(id) ?? 0) + read(k).fired.length);
                });
              it(`${s} ${plant} (${f.label}) is live on ${where}${band.length > 1 ? ` /${e.source}/` : ''}`, () => {
                // a filtered run that skipped the crop cases reads the whole manifest
                const n = fired.get(id) ?? read(null).fired.length;
                if (j === band.length - 1) golds.delete(at);
                expect(n, id).toBeGreaterThan(0);
              });
            }
          }
});
