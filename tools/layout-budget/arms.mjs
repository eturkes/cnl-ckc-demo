// The renderer arms the budget page can load (g4d K1). The page and the harness both resolve a name
// here: an unknown name refuses, never falls back to a default renderer, so a misnamed spike can never
// be timed as another arm. A new arm = a name here + its loader in `page.ts` `LOADERS`.

/**
 * Timed renderers: the shipped adapter on its forced Canvas 2D route (`canvas`), the frozen Cytoscape
 * adapter (g4c's pilot) and the shipped adapter on its default WebGL route (`webgl`, g4d part 1).
 */
export const RENDERERS = /** @type {const} */ (['canvas', 'cytoscape', 'webgl']);
/**
 * Every arm the page can load: the renderers plus seven fixtures — production's renderer and move under a clock of its
 * own (b3s S10, `arm-mover.ts`: B3 and B4's controls), the two-layer page (g4i W3),
 * the Canvas 2D renderer with one planted defect (g4d K3's controls, `arm-faults.ts`), an independent
 * WebGL2 rasterizer of K3's expectation (its GL positive, `arm-glref.ts`), that rasterizer with its
 * labels composited inside it (k3s's one-surface positive, `arm-glsheet.ts`), and k3st's two other styled
 * positives: its scene through a 4× MSAA pass (`arm-glmsaa.ts`) and through Canvas 2D (`arm-styles2d.ts`).
 */
export const ARMS = /** @type {const} */ ([
  ...RENDERERS,
  'mover',
  'fixture2',
  'faults',
  'glref',
  'glsheet',
  'glmsaa',
  'styles2d',
]);

/** @typedef {(typeof ARMS)[number]} Arm */

/**
 * b3s S11: the timed arms whose focus view moves into place (`g4.md` Y5), each keeping a motion record B3 and B4 read.
 * Every other arm is instant: its first focus frame is its finished one.
 */
export const MOVING = /** @type {const} */ (['canvas', 'webgl', 'mover']);

/**
 * k3s (scientist-11 A1): the layer set each arm the fidelity check grades must show, read off the host's census
 * at every settled view and response frame (`k3-labels.mjs` `topologyFaults`): the Canvas 2D renderer and its
 * planted copy draw one 2D canvas, the reference GL rasterizer a WebGL geometry canvas under a 2D label canvas,
 * its one-surface form one WebGL canvas holding both, the shipped adapter's WebGL route two layers. An arm absent
 * here is no fidelity arm.
 */
export const FIDELITY_TOPOLOGY = /** @type {const} */ ({
  canvas: 'single-2d',
  faults: 'single-2d',
  glref: 'two-layer',
  glsheet: 'one-surface',
  glmsaa: 'two-layer',
  styles2d: 'single-2d',
  webgl: 'two-layer',
});

/**
 * k3st: the fidelity arms that draw Y1–Y4 (`g4.md` `### Line styles`), graded against the styled gold: every one,
 * since the shipped adapter draws them (g4d part 2). An arm outside it would run its views' camera steps alone and
 * read its styled cells `measured`.
 */
export const STYLED = /** @type {const} */ ([
  'canvas',
  'faults',
  'glref',
  'glsheet',
  'glmsaa',
  'styles2d',
  'webgl',
]);

/**
 * k3st `## Positives`: the styled positives that draw the isolated roster alone (tier I), each an antialiasing model
 * independent of glref's 7 × 7 mask — 4× MSAA, and Canvas 2D's CPU raster. A fidelity run on one grades its roster: no
 * primitive, fan, whole scene, matched frame or inventory (k3st `## Controls` plants its forced-2D row on `styles2d` at
 * part 4).
 */
export const ROSTER_ONLY = /** @type {const} */ (['glmsaa', 'styles2d']);

/** Arms whose camera is `frameFull`'s fit computed by the arm itself, so the roster's camera check cannot fail there. */
export const OWN_FIT = /** @type {const} */ (['styles2d']);

/**
 * Every chunk file an arm's module loads, from Vite's build manifest (g4d K1: a run names and hashes
 * what it timed): the arm's own chunk, then its static imports, transitively, each once, in walk order.
 *
 * @param {Record<string, { file: string, imports?: string[] }>} manifest
 * @param {Arm} arm
 * @returns {string[]}
 */
export const armChunks = (manifest, arm) => {
  const key = `arm-${arm}.ts`;
  if (manifest[key] === undefined) throw new Error(`no chunk for arm ${arm} in the build manifest`);
  /** @type {string[]} */
  const files = [];
  const seen = new Set();
  /** @param {string} k */
  const walk = (k) => {
    if (seen.has(k)) return;
    seen.add(k);
    const entry = manifest[k];
    if (entry === undefined)
      throw new Error(`the build manifest names ${k} but holds no entry for it`);
    files.push(entry.file);
    for (const next of entry.imports ?? []) walk(next);
  };
  walk(key);
  return files;
};

/**
 * Every arm a run opens, each once, so its record names and hashes each (g4d K1) and a page that loaded
 * an arm the record lacks is refused: the timed arm (a pilot's pair, every arm of a C2 comparison), the
 * two-layer fixture of the layer controls, the move's fixture where B3 or B4 run, and under fidelity the fault proxy (label sheets, controls)
 * and the Canvas 2D reference (legacy bytes).
 *
 * @param {{ campaign: string, pilot: readonly string[] | null, c2: readonly string[], fidelity: boolean, moves?: boolean }} run
 * @returns {string[]}
 */
export const recordedArms = ({ campaign, pilot, c2, fidelity, moves = false }) => [
  ...new Set([
    ...(pilot ?? [campaign]),
    ...c2,
    'fixture2',
    ...(moves ? ['mover'] : []),
    ...(fidelity ? ['faults', 'canvas'] : []),
  ]),
];

/**
 * How an arm's K3 C0 cell counts (g4d K3). A timed renderer's cell is the claim itself: its verdict
 * decides the exit. A fixture's cell qualifies the instrument — the GL positive off K3's bounds means the
 * instrument did not qualify (a control that did not fire), never a graded claim.
 *
 * @param {string} arm
 * @param {'pass' | 'fail' | 'inconclusive'} verdict
 * @returns {{ control: boolean, instrument: boolean }} `instrument` = the instrument itself failed
 */
export const c0Counts = (arm, verdict) => {
  const fixture = !(/** @type {readonly string[]} */ (RENDERERS).includes(arm));
  return { control: fixture, instrument: fixture && verdict !== 'pass' };
};

/**
 * @param {string | null | undefined} name
 * @returns {Arm}
 */
export const resolveArm = (name) => {
  const arm = ARMS.find((a) => a === name);
  if (arm === undefined)
    throw new Error(`unknown arm ${JSON.stringify(name)} (known: ${ARMS.join(', ')})`);
  return arm;
};
