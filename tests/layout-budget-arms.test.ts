// g4d K1: one arm registry; an unknown name refuses by name, never a default renderer.
import { readFileSync } from 'node:fs';

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  ARMS,
  armChunks,
  c0Counts,
  FIDELITY_TOPOLOGY,
  recordedArms,
  RENDERERS,
  OWN_FIT,
  resolveArm,
  ROSTER_ONLY,
  STYLED,
} from '../tools/layout-budget/arms.mjs';
import { hovering } from '../tools/layout-budget/k3-gesture.mjs';
import config from '../tools/layout-budget/vite.config.mjs';
import { holds } from './support/property';

const page = readFileSync(new URL('../tools/layout-budget/page.ts', import.meta.url), 'utf8');
const harness = readFileSync(new URL('../tools/layout-budget.mjs', import.meta.url), 'utf8');

describe('g4d K1 arm chunks', () => {
  const manifest = {
    'arm-canvas.ts': { file: 'assets/arm-canvas-a1.js', imports: ['_shared.js', '_font.js'] },
    '_shared.js': { file: 'assets/shared-b2.js', imports: ['_font.js'] },
    '_font.js': { file: 'assets/font-c3.js', imports: ['_shared.js'] },
    'arm-cytoscape.ts': { file: 'assets/arm-cytoscape-d4.js' },
  };

  it('K1.5 an arm names its own chunk then every static import, transitively, each once', () => {
    expect(armChunks(manifest, 'canvas')).toEqual([
      'assets/arm-canvas-a1.js',
      'assets/shared-b2.js',
      'assets/font-c3.js',
    ]);
    expect(armChunks(manifest, 'cytoscape')).toEqual(['assets/arm-cytoscape-d4.js']);
  });

  it('K1.6 an arm the build never emitted, or a dangling import, refuses by name', () => {
    expect(() => armChunks(manifest, 'fixture2')).toThrow(
      'no chunk for arm fixture2 in the build manifest',
    );
    expect(() =>
      armChunks({ 'arm-canvas.ts': { file: 'a.js', imports: ['_gone.js'] } }, 'canvas'),
    ).toThrow('the build manifest names _gone.js but holds no entry for it');
  });

  it('K1.8 every fidelity arm declares one known topology, and each is an arm', () => {
    for (const [arm, topology] of Object.entries(FIDELITY_TOPOLOGY)) {
      expect((ARMS as readonly string[]).includes(arm)).toBe(true);
      expect(['one-surface', 'two-layer', 'single-2d']).toContain(topology);
    }
    expect(FIDELITY_TOPOLOGY).toEqual({
      canvas: 'single-2d',
      faults: 'single-2d',
      glref: 'two-layer',
      glsheet: 'one-surface',
      glmsaa: 'two-layer',
      styles2d: 'single-2d',
      webgl: 'two-layer',
    });
  });

  it('K1.7 every arm is an input of the page build, so the manifest keys its chunk by its source', () => {
    const { input, preserveEntrySignatures } = config.build?.rolldownOptions ?? {};
    expect(preserveEntrySignatures).toBe('allow-extension');
    expect(typeof input === 'object' && !Array.isArray(input)).toBe(true);
    const inputs = input as Record<string, string>;
    expect(Object.keys(inputs).sort()).toEqual(['index', ...ARMS.map((a) => `arm-${a}`)].sort());
    for (const arm of ARMS)
      expect(inputs[`arm-${arm}`]).toBe(
        new URL(`../tools/layout-budget/arm-${arm}.ts`, import.meta.url).pathname,
      );
  });
});

describe('g4d K1 arm registry', () => {
  it('K1.1 every known arm resolves to itself', () => {
    for (const arm of ARMS) expect(resolveArm(arm)).toBe(arm);
  });

  it('K1.2 any other name refuses, naming it and every known arm', () => {
    holds(
      fc.property(
        fc.oneof(fc.string(), fc.constant(''), fc.constant('Canvas'), fc.constant('canvas ')),
        (name) => {
          if ((ARMS as readonly string[]).includes(name)) return true;
          expect(() => resolveArm(name)).toThrow(
            `unknown arm ${JSON.stringify(name)} (known: ${ARMS.join(', ')})`,
          );
          return true;
        },
      ),
    );
    expect(() => resolveArm(null)).toThrow('unknown arm null');
    expect(() => resolveArm(undefined)).toThrow('unknown arm undefined');
  });

  it('K1.3 the page resolves its ?arm through the registry and holds one loader per arm', () => {
    expect(page).toMatch(/resolveArm\(params\.get\('arm'\)\)/u);
    expect(page).not.toMatch(/\?\? 'canvas'/u);
    const loaders = [
      ...page.matchAll(/^ {2}(\w+): \(\) => import\('\.\/arm-[\w-]+\.ts'\),$/gmu),
    ].map((m) => m[1]);
    expect(loaders).toEqual([...ARMS]);
  });

  it("K1.7 a run records every arm it opens, each once: the timed arm, a pilot's pair, every arm of a C2 comparison, the layer fixture, and under fidelity the fault proxy and the Canvas reference", () => {
    const none = { pilot: null, c2: [], fidelity: false };
    expect(recordedArms({ ...none, campaign: 'canvas' })).toEqual(['canvas', 'fixture2']);
    // b3s S10: a run that times B3 or B4 opens the move's fixture for its controls.
    expect(recordedArms({ ...none, campaign: 'webgl', moves: true })).toEqual([
      'webgl',
      'fixture2',
      'mover',
    ]);
    expect(recordedArms({ ...none, campaign: 'canvas', pilot: ['canvas', 'cytoscape'] })).toEqual([
      'canvas',
      'cytoscape',
      'fixture2',
    ]);
    expect(
      recordedArms({ ...none, campaign: 'canvas', c2: ['canvas', 'cytoscape', 'glref'] }),
    ).toEqual(['canvas', 'cytoscape', 'glref', 'fixture2']);
    expect(recordedArms({ ...none, campaign: 'glref', fidelity: true })).toEqual([
      'glref',
      'fixture2',
      'faults',
      'canvas',
    ]);
    expect(recordedArms({ ...none, campaign: 'canvas', fidelity: true })).toEqual([
      'canvas',
      'fixture2',
      'faults',
    ]);
    // The harness builds its record from that list alone, and refuses a page whose arm it lacks.
    expect(harness).toMatch(/const armRecord = Object\.fromEntries\(\n {2}recordedArms\(\{/u);
    expect(harness).toMatch(/chunks not loaded: \$\{missing\.join\(', '\) \|\| 'none recorded'\}/u);
  });

  it("K1.8 a timed renderer's C0 cell is a claim that decides the exit; a fixture's cell is the instrument's own control, and off its bounds the instrument did not qualify", () => {
    for (const arm of RENDERERS)
      for (const verdict of ['pass', 'fail', 'inconclusive'] as const)
        expect(c0Counts(arm, verdict)).toEqual({ control: false, instrument: false });
    for (const arm of ARMS.filter((a) => !(RENDERERS as readonly string[]).includes(a))) {
      expect(c0Counts(arm, 'pass')).toEqual({ control: true, instrument: false });
      expect(c0Counts(arm, 'fail')).toEqual({ control: true, instrument: true });
      expect(c0Counts(arm, 'inconclusive')).toEqual({ control: true, instrument: true });
    }
    // The harness counts a candidate cell through that rule alone.
    expect(harness).toMatch(
      /const counts = c0Counts\(campaignArm, verdict\);\n {2}if \(counts\.instrument\) controlFailed = true;/u,
    );
    expect(harness).toMatch(/verdict,\n {6}control: counts\.control,/u);
  });

  it('K1.15 (k3st, g4d part 2) every arm the fidelity check grades draws the styles: the shipped adapter on both routes, its planted copy and the four styled positives', () => {
    // k3st `## Positives`: glref and glsheet (their own arc length), glmsaa (4× MSAA) and styles2d (Canvas 2D's CPU raster).
    expect(STYLED).toEqual(['canvas', 'faults', 'glref', 'glsheet', 'glmsaa', 'styles2d', 'webgl']);
    expect(new Set<string>(STYLED)).toEqual(new Set(Object.keys(FIDELITY_TOPOLOGY)));
  });

  it('K1.10 (k3st) the roster-alone positives are styled fixtures that grade their roster and nothing else', () => {
    expect(ROSTER_ONLY).toEqual(['glmsaa', 'styles2d']);
    expect(OWN_FIT).toEqual(['styles2d']);
    for (const arm of ROSTER_ONLY) {
      expect((STYLED as readonly string[]).includes(arm)).toBe(true);
      expect((RENDERERS as readonly string[]).includes(arm)).toBe(false);
      expect(arm in FIDELITY_TOPOLOGY).toBe(true);
    }
    // The harness admits one under --fidelity alone, refuses a scene cut of it, and runs its roster alone.
    expect(harness).toMatch(
      /\(campaignArm === 'glref' \|\| campaignArm === 'glsheet' \|\| rosterOnly\)/u,
    );
    expect(harness).toMatch(
      /draws the isolated roster alone: --scenes-only and --views name no case of it/u,
    );
    for (const part of [
      /const positives =\n {8}scenesOnly \|\| rosterOnly/u,
      /const fanPositives =\n {8}scenesOnly \|\| rosterOnly/u,
      /const sheets = rosterOnly\n {8}\? \[\]/u,
      /const scenePositives = rosterOnly\n {8}\? \[\]/u,
      /campaignArm === 'canvas' \|\| rosterOnly\n {10}\? \[\]\n {10}: await cases\(campaignArm, undefined, inventories\)/u,
      /!rosterOnly &&\n {8}matchedHere &&/u,
    ])
      expect(harness).toMatch(part);
    // Its verdict names what the roster never reads: the layer set, and an own-fit arm's camera.
    expect(harness).toMatch(
      /unmeasured on a roster-alone arm: its layer set \(read on whole scenes alone\)/u,
    );
    expect(harness).toMatch(/\(OWN_FIT\)\.includes\(campaignArm\)/u);
    expect(harness).toMatch(
      /const roster = scenesOnly\n {8}\? \[\]\n {8}: await cases\(campaignArm, undefined, \(h\) => rosterCases\(h, ROSTER_PHASES\)\)/u,
    );
  });

  it("K1.11 (k3st 4a) glref's style controls run as a batch unit of their own per cell; --controls-only runs it alone", () => {
    expect(harness).toMatch(
      /if \(!flag\('--controls-only'\)\) await coreCell\(vp, theme\);\n {2}if \(campaignArm === 'styles2d'\) await forced2dCell\(vp, theme\);\n {2}if \(campaignArm !== 'glref'\) return;\n {2}if \(!flag\('--scenes-only'\)\) await styleCell\(vp, theme\);/u,
    );
    expect(harness).toMatch(
      /`fidelity style controls \$\{campaignArm\} \$\{cell\}`,\n {4}vp,\n {4}1,/u,
    );
    expect(harness).toMatch(
      /\{ untimed: true \},\n {2}\);\n {2}const unit = b\.units\[0\];\n[^]*?part: 'style controls'/u,
    );
    expect(harness).toMatch(
      /if \(unit\.controls\.length !== families\.length\) controlFailed = true;/u,
    );
    expect(harness).toMatch(
      /--controls-only runs the control units alone \(glref's style and state controls, styles2d's forced-2D controls\)/u,
    );
    expect(harness).toMatch(/const CONTROL_ARMS = \['glref', 'styles2d'\];/u);
    expect(harness).toMatch(/controlsOnly: flag\('--controls-only'\),/u);
  });

  it("K1.12 (k3st 4b, 4b2b) glref's state and whole-scene style controls run as a batch unit of their own per cell, after the style controls", () => {
    expect(harness).toMatch(
      /if \(!flag\('--scenes-only'\)\) await styleCell\(vp, theme\);\n {2}await stateCell\(vp, theme\);\n\};/u,
    );
    expect(harness).toMatch(
      /`fidelity state controls \$\{campaignArm\} \$\{cell\}`,\n {4}vp,\n {4}1,/u,
    );
    expect(harness).toMatch(/part: 'state controls',/u);
    expect(harness).toMatch(
      /if \(unit\.controls\.length !== Object\.values\(STATE_UNIT_CONTROLS\)\.flat\(\)\.length\)\n {4}controlFailed = true;/u,
    );
    // Each control is graded beside the clean twins and matched records this unit captured.
    expect(harness).toMatch(/const cleans = \[\.\.\.unit\.clean, \.\.\.unit\.matched/u);
    expect(harness).toMatch(/gradeControl\(control, cleans\)/u);
  });

  it("K1.14 (k3st 4c) styles2d's forced-2D controls run as a batch unit of their own per cell beside the native diagnostic, which never decides the exit", () => {
    expect(harness).toMatch(
      /`fidelity forced-2D controls \$\{campaignArm\} \$\{cell\}`,\n {4}vp,\n {4}1,/u,
    );
    expect(harness).toMatch(/part: 'forced-2D controls'/u);
    // The native route's whole roster: the diagnostic, and every control's clean twin.
    expect(harness).toMatch(
      /\(h\) => rosterCases\(h, ROSTER_PHASES\),\n {8}undefined,\n {8}'native',/u,
    );
    expect(harness).toMatch(/\{ table: K3_FORCED_2D_CONTROLS, plants: FORCED_2D_GOLD \}/u);
    expect(harness).toMatch(/gradeControl\(control, unit\.native\)/u);
    const body = harness.slice(
      harness.indexOf('const forced2dCell'),
      harness.indexOf('const fidelityCell'),
    );
    expect(body).toMatch(
      /log\(`fidelity forced-2D \$\{cell\} native roster: \$\{nativeDiagnostic\(unit\.native\)\}`\);/u,
    );
    // A refused unit (K1.17), a missed or vacuous control and a missing family alone fail it.
    expect(body.match(/controlFailed = true/gu)).toHaveLength(2);
    expect(body.match(/return unitless\(/gu)).toHaveLength(1);
    expect(body).toMatch(
      /if \(unit\.controls\.length !== families\.length\) controlFailed = true;/u,
    );
  });

  it("K1.13 (k3st 4b2) the style unit stages each family's clean and planted cases at its own staging", () => {
    expect(harness).toMatch(
      /rosterCases\(h, CONTROL_PHASES, only, staging === 'zoomed' \? ZOOMED : null\)/u,
    );
    expect(harness).toMatch(
      /\.\.\.\(await staged\(null, namesOf\(null\)\)\),\n {8}\.\.\.\(await staged\('zoomed', namesOf\('zoomed'\)\)\),/u,
    );
    expect(harness).toMatch(
      /\.\.\.\(await staged\(null, named\(null\), plant\)\),\n {10}\.\.\.\(await staged\('zoomed', named\('zoomed'\), plant\)\),/u,
    );
    expect(harness).toMatch(
      /const prefix = m\.staging === null \? 'roster' : `roster-\$\{m\.staging\}`;/u,
    );
  });

  it('K1.4 the harness names its timed arm through the registry, never a hard-coded Canvas default', () => {
    expect(harness).toMatch(/resolveArm\(value\('--arm'\) \?\? 'canvas'\)/u);
    expect(harness).not.toMatch(/arm = 'canvas'/u);
    expect(harness).not.toMatch(/\['canvas', 'cytoscape'\]/u);
    expect(RENDERERS).toEqual(['canvas', 'cytoscape', 'webgl']);
  });

  it('K1.9 (g4dg) the 2D reference arms and layout:check force the Canvas 2D route; webgl takes the default', () => {
    const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
    const count = (text: string, needle: string) => text.split(needle).length - 1;
    // Every mount these files make passes the forced route as its last argument.
    for (const [path, mounts] of [
      ['../tools/layout-budget/arm-canvas.ts', 1],
      ['../tools/layout-budget/arm-faults.ts', 1],
      ['../tools/layout-probe/probe.ts', 2],
    ] as const) {
      const text = source(path);
      expect(count(text, 'mountNetworkCanvas(')).toBe(mounts);
      expect(
        count(text, "onSelect, { geometry: '2d' })") +
          count(text, "selected.push(id), { geometry: '2d' })"),
      ).toBe(mounts);
    }
    expect(source('../tools/layout-budget/arm-webgl.ts')).toMatch(
      /^export \{ mountNetworkCanvas as mount, NETWORK_FONT \} from '\.\.\/\.\.\/src\/network\/canvas\.ts';$/mu,
    );
  });

  it('K1.17 (k3st part 8) every fidelity unit is graded only where its batch gave a reading, and a run holding none, a stopped cell or a refused unit exits 3', () => {
    // The four units of a cell (core, style, state, forced 2D) take one gate, each straight after its batch.
    expect(
      harness.match(
        /const unit = b\.units\[0\];\n {2}if \(unit === undefined \|\| isRefused\(unit\) \|\| readingOf\(b\) !== 'read'\)\n {4}return unitless\(`fidelity /gu,
      ),
    ).toHaveLength(4);
    expect(harness).toMatch(
      /if \(reading === 'unread'\) unread\.push\(`\$\{what\}: \$\{b\.status\}`\);\n {2}else controlFailed = true;/u,
    );
    // `exitOf` (runner.mjs) reads `harness` first and exits 3 on it (bmp V5).
    expect(harness).toMatch(/exitOf\(\{\n {4}harness: controlFailed \|\| unread\.length > 0,\n/u);
    // A record says whether its run ended: written as each fidelity unit starts, then once at the end alone.
    expect(harness).toMatch(/if \(untimed\) writeRecord\(\);\n {2}batches\.push\(record\);/u);
    expect(harness.match(/\bcomplete = true;/gu)).toHaveLength(1);
    expect(harness).toMatch(/\ncomplete = true;\nwriteRecord\(\);\nserver\.close\(\);/u);
    // The parent holds every record, kept or new, to its own lock, and a cell short of its end fails the run.
    expect(harness.match(/cellStep\(cell, [^\n]+, lock\)/gu)).toHaveLength(2);
    expect(harness).toMatch(/if \(merged\.unfinished\.length > 0\)\n {4}throw new Error\(/u);
  });
  it('K1.16 (k3h) the page logs no mouse that rests over the window, and keeps every touch and every press', () => {
    const event = (type: string, pointerType: string, buttons: number) => ({
      type,
      pointerType,
      buttons,
    });
    expect(hovering(event('pointermove', 'mouse', 0))).toBe(true);
    for (const kept of [
      event('pointermove', 'touch', 0),
      event('pointermove', 'touch', 1),
      event('pointermove', 'mouse', 1),
      event('pointerdown', 'mouse', 1),
      event('pointerup', 'mouse', 0),
      event('pointercancel', 'touch', 0),
    ])
      expect(hovering(kept)).toBe(false);
    expect(page).toMatch(/\(e\) => \{\n\s+if \(hovering\(e\)\) return;\n[^}]+pointerLog\.push\(/u);
  });
});
