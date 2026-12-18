// k3st `## Controls` part 4b (tier W + matched frames): glref's state plants (`glref-styles.ts` `STATE_PLANTS`)
// against the gold that models each (`k3-scene.mjs` `sceneGold`), line for line; the state manifest that reads each
// view's plant on the gold before any run (`stateManifest`); `gradeControl`'s witness lists; and the table binding each
// plant to its views or matched record. The live firing is `pnpm layout:budget --fidelity --arm glref`'s state unit.
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { syntheticScene } from '../tools/layout-budget/fidelity.mjs';
import { STATE_PLANTS, type StatePlant, lineStyles } from '../tools/layout-budget/glref-styles.ts';
import { gradeControl } from '../tools/layout-budget/k3.mjs';
import {
  K3_STATE_CONTROLS,
  loadAssets,
  sceneGold,
  stateManifest,
  subjects,
  views,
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
    view: { kind: 'full', scene } as Parameters<typeof styledScene>[0]['view'],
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
    expect(read(clean, /^band background: /u).vacuous).toEqual(['the plant moves no primitive']);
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
});
