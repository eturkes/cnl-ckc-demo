// g4d K3 C0 isolated-primitive cases (`.agent/contracts/g4d.md` K3, `g4d-appraisal.md` Q2/K3b): a synthetic
// scene through the arm's own `show`, its final composite captured in device px on the same backend,
// graded against the harness's expectation — R6's geometry at the fit camera `frameFull` predicts,
// never the arm's self-reported camera or primitives.
import { ANCHORS, METRICS, frameFull } from '../../src/network/geometry.ts';
import {
  BOUNDS,
  R6,
  bandCheck,
  bandFaults,
  beyondClean,
  curveSlabs,
  expectLine,
  faultKey,
  legalFans,
  massFaults,
  massOf,
  resolvedKeys,
  slabs,
  strokeFaults,
  syntheticScene,
} from './fidelity.mjs';
import { rgb, themeTokens } from '../contrast.mjs';
import { decodePng } from './png.mjs';

/** Directions of the measured line (H, V, rational and diagonal slopes). */
export const DIRECTIONS = Object.freeze(
  /** @type {const} */ ({
    h: [1, 0],
    v: [0, 1],
    r43: [4, 3],
    r512: [5, 12],
    d45: [1, 1],
  }),
);
/**
 * K3's controls on the isolated primitives: each planted fault (`arm-faults.ts`) → the predicate that
 * must refuse it. A 1-device-px normal shift moves a slab's centre; a tangential one, the head; ±1 px
 * width, a slab's width; a missing head, its mass; a missing stroke, every slab; +2 codes on a solid
 * colour and a stale camera, the band.
 */
export const K3_CONTROLS = Object.freeze({
  'stroke-normal+': /^slab \d+ centre off/u,
  'stroke-normal-': /^slab \d+ centre off/u,
  'line-tangent+': /^head: (?:centroid|mass) off/u,
  'line-tangent-': /^head: (?:centroid|mass) off/u,
  wide: /^slab \d+ width off/u,
  narrow: /^slab \d+ width off/u,
  'no-head': /^head: mass off/u,
  'no-stroke': /^slab \d+ width off/u,
  'edge-colour': /^band edge: /u,
  'dot-colour': /^band dots: /u,
  'stale-camera': /^band (?:edge|dots|background): /u,
});
/**
 * A head's reach from its tip, device px: every 7 × 6 CSS px head at a tip, whatever its tangent, lies
 * inside this radius (+ the 1 px band). A band miss counts as a tip's only within it (scientist-7 S4: a
 * background pixel 26.8 px from a tip once earned `wrong-tangent` credit through a (7 + 3) px window).
 *
 * @param {number} dpr
 */
export const headReach = (dpr) => Math.hypot(R6.arrowLength, R6.arrowHalfWidth) * dpr + 1;
/** A stroke's or a curve's centreline length, device px (a curve's = its pieces' chords). @param {import('./fidelity.mjs').Primitive} s */
export const lengthOf = (s) =>
  s.kind === 'curve'
    ? s.pieces.reduce((sum, p) => sum + Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y), 0)
    : s.kind === 'stroke'
      ? Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y)
      : 0;
/**
 * The off pixels (image indices) whose centres lie within `reach` device px of a tip: a band's misses
 * there are that tip's.
 *
 * @param {Iterable<number>} keys @param {number} width @param {{ x: number, y: number }} tip @param {number} reach
 */
export const offNear = (keys, width, tip, reach) =>
  [...keys].filter(
    (key) =>
      Math.hypot((key % width) + 0.5 - tip.x, Math.floor(key / width) + 0.5 - tip.y) <= reach,
  );
/** Graded phases, then the held-out ones (K3b). */
export const PHASES = Object.freeze([0, 0.5, 0.25, 0.75]);

/**
 * k3st S6: the cases at rest whose instrument read unstable — unresolved, apart from every other reading.
 *
 * @template {{ rest?: string, instrument?: readonly string[] }} C
 * @param {readonly C[]} cases
 * @returns {C[]}
 */
const instrumentOf = (cases) =>
  cases.filter((c) => c.rest !== 'capped' && (c.instrument?.length ?? 0) > 0);

/**
 * k3u P6: a candidate cell's C0 verdict. A scene whose rest wait hit its cap is unresolved, never a fail —
 * K3 admits an arm that redraws every frame, and its remedy is a spike revision — so its faults are set
 * apart and the cell reads inconclusive unless a resolved case fails. A case whose every fault is a miss
 * no gap decision settles (`band unresolved`, k3u GI-10) is set apart the same way (`undecided`), and so is a
 * case whose instrument read unstable (`instrument`: k3st S6's matched frames, never a tolerance).
 *
 * @template {{ faults: readonly string[], rest?: 'observed' | 'capped', instrument?: readonly string[] }} C
 * @param {readonly C[]} cases
 * @param {number} unmixed  the mixing reads off their midpoint
 * @returns {{ verdict: 'pass' | 'fail' | 'inconclusive', failed: C[], capped: C[], undecided: C[] }}
 */
export const c0Verdict = (cases, unmixed) => {
  const capped = cases.filter((c) => c.rest === 'capped');
  const instrument = instrumentOf(cases);
  // k3u GI-10: misses whose gap the gold cannot decide (`band unresolved`) leave their case unresolved.
  const undecided = cases.filter(
    (c) =>
      c.rest !== 'capped' &&
      !instrument.includes(c) &&
      c.faults.length > 0 &&
      c.faults.every((f) => f.startsWith('band unresolved: ')),
  );
  const failed = cases.filter(
    (c) =>
      c.rest !== 'capped' &&
      c.faults.length > 0 &&
      !undecided.includes(c) &&
      !instrument.includes(c),
  );
  return {
    verdict:
      failed.length > 0
        ? 'fail'
        : unmixed > 0 || capped.length > 0 || undecided.length > 0 || instrument.length > 0
          ? 'inconclusive'
          : 'pass',
    failed,
    capped,
    undecided,
  };
};

/**
 * k3u P7: one control read over its cell's clean cases (`beyondClean`). A control with no graded case, or a
 * graded case without exactly one clean case of its name and phase, vouches for nothing: each is named in
 * `vacuous`, never read as passing — a legal positive would otherwise pass on no evidence at all, and two
 * clean cases leave the pairing arbitrary. k3u part 5 (scientist-9 r3): a `roster` names every case the
 * control must grade, so four mirrors cannot read as one; a legal positive moves geometry, so a miss its clean
 * case makes reappears at other pixels and reads as added while a miss both share reads as nothing — it
 * vouches only beside a clean case that rests and reads no fault at all, never resting itself is no pass, and a
 * `landed` witness must see the plant in its capture. A refusal its plant does not explain beyond moving the
 * clean case's misses (`corroborated`) is named in `uncorroborated`, reported beside the verdict.
 *
 * @template {{ name: string, phase: number, faults: readonly string[], marks: ReadonlyMap<string, readonly number[]>, rest?: string, instrument?: readonly string[] }} C
 * k3st `## Controls`: a control whose manifest reads it vacuous before any run (`manifest`, e.g. `k3-plants.mjs`
 * `controlManifest`) vouches for nothing, and neither does a case whose clean case's instrument read unstable (S6's
 * matched frames: `instrument`, unresolved) — a comparison against an unstable reference cannot refuse anything.
 *
 * @param {{ expect: string | readonly string[] | null, cases: readonly C[], roster?: readonly string[], landed?: (c: object, clean: object) => boolean, manifest?: readonly string[] }} control  `expect` null = a legal positive; a list = witnesses each required on the same case (k3st `## Controls` `+`)
 * @param {readonly { name: string, phase: number, faults: readonly string[], off: ReadonlySet<number>, rest?: string, instrument?: readonly string[] }[]} cleans
 * @returns {{ graded: { c: C, fired: string[] }[], missed: { c: C, fired: string[] }[], vacuous: string[], uncorroborated: string[] }}
 */
export const gradeControl = (control, cleans) => {
  const expects =
    control.expect === null
      ? null
      : (typeof control.expect === 'string' ? [control.expect] : control.expect).map(
          (e) => new RegExp(e, 'u'),
        );
  const vacuous = [
    ...(control.cases.length === 0 ? ['no graded case'] : []),
    ...(control.manifest ?? []).map((m) => `manifest: ${m}`),
  ];
  /** @type {string[]} */
  const uncorroborated = [];
  /** @param {{ name: string, phase: number }} c */
  const keyOf = (c) => `${c.name}@${String(c.phase)}`;
  if (control.roster !== undefined) {
    const want = [...control.roster].sort();
    const got = control.cases.map(keyOf).sort();
    if (want.join(', ') !== got.join(', '))
      vacuous.push(
        `roster: expected ${want.join(', ') || 'none'}; graded ${got.join(', ') || 'none'}`,
      );
  }
  const graded = control.cases.map((c) => {
    const at = keyOf(c);
    const matches = cleans.filter((k) => k.name === c.name && k.phase === c.phase);
    if (matches.length === 0) vacuous.push(`${at} has no clean case`);
    if (matches.length > 1) vacuous.push(`${at} has ${String(matches.length)} clean cases`);
    const clean = matches.length === 1 ? matches[0] : undefined;
    if ((clean?.instrument?.length ?? 0) > 0)
      vacuous.push(`${at} has a clean case whose instrument read unstable`);
    // k3st part 4b: a planted comparison whose own A/A or round trip read unstable refuses nothing either.
    if ((c.instrument?.length ?? 0) > 0) vacuous.push(`${at} read its own instrument unstable`);
    if (
      expects === null &&
      clean !== undefined &&
      (clean.faults.length > 0 || clean.rest === 'capped')
    )
      vacuous.push(`${at} has a clean case off the ideal`);
    if (expects === null && c.rest === 'capped') vacuous.push(`${at} never rests`);
    if (control.landed !== undefined && clean !== undefined && !control.landed(c, clean))
      vacuous.push(`${at}: the plant never landed`);
    const fired = beyondClean(c, clean);
    if (
      expects !== null &&
      clean !== undefined &&
      expects.some((e) => fired.some((f) => e.test(f)) && !corroborated(c, clean, e))
    )
      uncorroborated.push(at);
    return { c, fired };
  });
  // A legal positive may add no fault; a planted one must be refused by its predicate. A miss no gap
  // decision settles (`band unresolved`, k3u GI-10) decides neither: it never refuses, never fails a positive.
  const missed = graded.filter(({ fired }) => {
    const decided = fired.filter((f) => !f.startsWith('band unresolved: '));
    return expects === null
      ? decided.length > 0
      : !expects.every((e) => decided.some((f) => e.test(f)));
  });
  // A legal positive whose only addition is such a miss is no pass either (`g4d-appraisal.md` Q2: ambiguous
  // coverage is not a pass): it vouches for nothing.
  if (expects === null)
    for (const { c, fired } of graded)
      if (fired.length > 0 && fired.every((f) => f.startsWith('band unresolved: ')))
        vacuous.push(`${c.name}@${String(c.phase)} adds only unresolved misses`);
  return { graded, missed, vacuous, uncorroborated };
};

/**
 * k3u part 5 (scientist-9 r3 R4): a refusal its plant explains — a decided fault matching the control's
 * predicate under a key its clean case lacks, or a pixel count above the clean case's own under that key. A
 * plant that only moves the clean case's misses to other pixels shows neither. Reported, never graded: a true
 * displacement can keep its count.
 *
 * @param {{ faults: readonly string[] }} c @param {{ faults: readonly string[] }} clean @param {RegExp} expect
 */
export const corroborated = (c, clean, expect) => {
  /** @param {string} f */
  const count = (f) => Number(/: (\d+) solid pixels/u.exec(f)?.[1] ?? Number.NaN);
  const base = new Map(clean.faults.map((f) => [faultKey(f), count(f)]));
  return c.faults.some((f) => {
    if (!expect.test(f) || f.startsWith('band unresolved: ')) return false;
    const was = base.get(faultKey(f));
    // A metric key both cases carry reads NaN on both sides, which corroborates nothing.
    return was === undefined || count(f) > was;
  });
};

/**
 * The fan assignment a capture is read under: the first with no fault, else the one the fewest resolved
 * faults refute, then the fewest faults — a miss no gap decision settles (`band unresolved`, k3u GI-10)
 * never outranks a resolved fault, so the option order cannot decide between fail and inconclusive.
 *
 * @template {{ faults: readonly string[] }} G
 * @param {readonly G[]} golds
 */
export const bestGold = (golds) => {
  /** @param {G} g */
  const decided = (g) => g.faults.filter((f) => !f.startsWith('band unresolved: ')).length;
  // A gold with no fault sorts first; the sort is stable, so the first such in option order.
  return [...golds].sort((a, b) => decided(a) - decided(b) || a.faults.length - b.faults.length)[0];
};

/** The C0 predicates no capture here measures (`.agent/contracts/k3u.md` `Unmeasured`): named on every verdict line. */
export const K3_UNMEASURED = Object.freeze([
  'caps ≤ 0.45 px',
  'the continuous centreline/contour maximum ≤ 0.25 px',
  "one fan assignment per pair across a cell's cameras",
  "R6's band edge where the lattice and the curves' chords misplace it: a contour 1–1.088 px off or a slit only the chords open reads band, an edge they move past 1 px reads solid",
  "a patterned run's ink where the run folds within its own span (`fold-cut`: no whole-scene or roster case reads the clipped fold as a resolved miss)",
]);

/**
 * A candidate cell's C0 verdict line: the cases within K3's bounds, those failing, those left unresolved
 * by a capped rest or by misses no gap decision settles, then what C0 leaves unmeasured — so no pass reads
 * as covering it.
 *
 * @param {readonly unknown[]} cases
 * @param {{ failed: readonly { name: string, phase: number }[], capped: readonly { name: string }[], undecided: readonly { name: string }[] }} read  `c0Verdict`'s
 */
export const c0Summary = (cases, read) => {
  const instrument = instrumentOf(
    /** @type {readonly { name?: string, rest?: string, instrument?: readonly string[] }[]} */ (
      cases
    ),
  );
  return `${String(cases.length - read.failed.length - read.capped.length - read.undecided.length - instrument.length)}/${String(cases.length)} cases within K3's bounds${read.failed.length === 0 ? '' : `; failing: ${read.failed.map((c) => `${c.name}@${String(c.phase)}`).join(', ')}`}${read.capped.length === 0 ? '' : `; rest: capped (unresolved): ${read.capped.map((c) => c.name).join(', ')}`}${read.undecided.length === 0 ? '' : `; band unresolved: ${read.undecided.map((c) => c.name).join(', ')}`}${instrument.length === 0 ? '' : `; instrument unresolved: ${instrument.map((c) => String(c.name)).join(', ')}`}; unmeasured: ${K3_UNMEASURED.join('; ')}`;
};

/** K3's three canvases; with both themes, the six cells a qualification or a contender's pass needs. */
export const FIDELITY_VIEWPORTS = /** @type {readonly [320, 375, 1152]} */ (
  Object.freeze([320, 375, 1152])
);

/**
 * A development cut of a fidelity run, never a qualification: the scenes alone, the style controls alone (k3st), one
 * theme, some views, or viewports short of all three (k3u P11).
 *
 * @param {{ scenesOnly: boolean, controlsOnly?: boolean, theme: string | undefined, views: readonly string[] | undefined, viewports: readonly string[] }} cut
 * @returns {boolean}
 */
export const fidelityPartial = ({ scenesOnly, controlsOnly = false, theme, views, viewports }) =>
  scenesOnly ||
  controlsOnly ||
  theme !== undefined ||
  views !== undefined ||
  (viewports.length > 0 && FIDELITY_VIEWPORTS.some((vp) => !viewports.includes(String(vp))));

/** Half the measured line's length between the two points, CSS px: its stroke outruns the 8 middle slabs by >= 15 px past the source dot and the head on each canvas. */
const HALF_CSS = 55;
const anchorId = /** @type {string} */ (ANCHORS[0]);

/**
 * One isolated fixture: corners fixing the fit, the measured line a → b along `dir`, an isolated
 * concept dot and an isolated anchor dot, all shifted so the line's middle sits at `phase` device px
 * off the pixel grid across it.
 *
 * @param {readonly [number, number]} dir @param {{ x: number, y: number }} s @param {number} half model px
 */
const fixture = (dir, s, half) => {
  const [dx, dy] = dir;
  const n = Math.hypot(dx, dy);
  return syntheticScene(
    [
      { id: 'c1', x: -600, y: -600 },
      { id: 'c2', x: 600, y: 600 },
      { id: 'a', x: s.x - (half * dx) / n, y: s.y - (half * dy) / n },
      { id: 'b', x: s.x + (half * dx) / n, y: s.y + (half * dy) / n },
      { id: 'iso', x: s.x - 350, y: s.y + 350 },
      { id: anchorId, x: s.x + 350, y: s.y - 350 },
    ],
    [['a', 'b']],
  );
};

/**
 * @typedef {{
 *   page: import('playwright').Page,
 *   dpr: number,
 *   show: (scene: import('../../src/network/asset.ts').NetworkScene) => Promise<void>,
 *   refuse: (message: string) => never,
 *   integrity: boolean,
 *   drawn: (gen: number) => Promise<void>,
 *   save: (name: string, bytes: Uint8Array, ext?: string) => void,
 *   touch?: (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { id: number, x: number, y: number }[]) => Promise<void>,
 *   gold: (name: string) => number[],
 *   arm?: string,
 * }} Harness  `touch` (K3d) dispatches one touch step, its points in client px; `gold` = the cell's
 *   theme token as [r, g, b] (`themeGold`)
 */

/**
 * k3u P10: a shipped theme's colour gold, each token read from `src/app.css` (the dark block over the
 * light one), never from the page under test — a candidate's local override moves its pixels and its
 * computed token alike, so a gold read off the page cannot see it.
 *
 * @param {'light' | 'dark'} theme
 * @returns {(name: string) => number[]}
 */
export const themeGold = (theme) => {
  const tokens = themeTokens()[theme];
  return (name) => {
    const value = tokens.get(name);
    if (value === undefined)
      throw new Error(`gold: src/app.css's ${theme} theme defines no ${name}`);
    return rgb(value, name);
  };
};

/**
 * One staged capture: the corners hold the fit, so a scene built at the predicted camera shifts its
 * subject to `phase` device px off the grid across `across`; the arm shows it, its camera is read back
 * apart, and the final composite is captured in device px (plus its backing on the reference arm).
 *
 * @param {Harness} h
 * @param {(shift: { x: number, y: number }, zoom: number) => ReturnType<typeof syntheticScene>} sceneOf
 * @param {{ across: 'x' | 'y', phase: number, key: string }} at
 */
const stage = async (h, sceneOf, { across, phase, key }) => {
  const { page, dpr } = h;
  const box = await page.evaluate(() => window.budget.hostBox());
  if (!Number.isInteger(box.x * dpr) || !Number.isInteger(box.y * dpr))
    h.refuse(`input: graph host at ${String(box.x)}, ${String(box.y)} CSS px, off the device grid`);
  const canvas = { width: box.width, height: box.height };
  // The fit is the corners' alone, so the shift moves the subject under a fixed camera.
  const camera = frameFull(sceneOf({ x: 0, y: 0 }, 1).layout, canvas);
  const pan = camera.pan[across] * dpr;
  const d = (Math.floor(pan) + phase - pan) / (camera.zoom * dpr);
  const scene = sceneOf(across === 'y' ? { x: 0, y: d } : { x: d, y: 0 }, camera.zoom);
  const expected = frameFull(scene.layout, canvas);
  if (
    expected.zoom !== camera.zoom ||
    expected.pan.x !== camera.pan.x ||
    expected.pan.y !== camera.pan.y
  )
    h.refuse('content: the fit moved with the shift (the corners failed to hold it)');
  await h.show(scene);
  const reported = await page.evaluate(() => window.budget.camera());
  if (reported === null) h.refuse('content: the arm reports no camera after show');
  const cameraOff = Math.max(
    Math.abs(reported.zoom - camera.zoom) * 1000,
    Math.abs(reported.pan.x - camera.pan.x),
    Math.abs(reported.pan.y - camera.pan.y),
  );
  const png = await page.screenshot({
    type: 'png',
    scale: 'device',
    clip: { x: box.x, y: box.y, width: box.width, height: box.height },
  });
  h.save(key, png);
  const image = decodePng(png);
  // K3b's A/A: the same scene shown again must composite to the same bytes (a renderer or capture
  // path that varies run to run leaves every other verdict unreadable).
  await h.show(scene);
  const again = decodePng(
    await page.screenshot({
      type: 'png',
      scale: 'device',
      clip: { x: box.x, y: box.y, width: box.width, height: box.height },
    }),
  );
  let repeat = again.rgba.length === image.rgba.length ? 0 : Infinity;
  for (let i = 0; i < image.rgba.length && repeat !== Infinity; i++)
    if (again.rgba[i] !== image.rgba[i]) repeat += 1;
  if (image.width !== Math.round(box.width * dpr) || image.height !== Math.round(box.height * dpr))
    h.refuse(
      `input: capture ${String(image.width)}×${String(image.height)} is not the canvas's device size`,
    );
  // Capture integrity (reference arm): one opaque 2D canvas composites to its own backing, byte for byte.
  let integrity = null;
  if (h.integrity) {
    const backing = await page.evaluate(() => window.budget.backing());
    if (backing === null) h.refuse('input: no single 2D backing to check the capture against');
    const bytes = Buffer.from(backing, 'base64');
    integrity = 0;
    for (let i = 0; i < bytes.length; i++)
      if (i % 4 !== 3 && bytes[i] !== image.rgba[i]) integrity += 1;
    if (bytes.length !== image.rgba.length) integrity = Infinity;
  }
  const edge = h.gold('--graph-edge');
  const surface = h.gold('--surface-sunken');
  const dotFill = h.gold('--concept-other');
  /** @param {string} id */
  const point = (id) => {
    const n = scene.layout.nodes.find((m) => m.id === id);
    if (n === undefined) throw new Error(`fixture lacks ${id}`);
    return { x: n.x * camera.zoom + camera.pan.x, y: n.y * camera.zoom + camera.pan.y };
  };
  /** @param {string} id */
  const radius = (id) => (id === anchorId ? METRICS.anchorDot : METRICS.dot) / 2;
  /** Every concept's expected dot, device px. @type {import('./fidelity.mjs').Primitive[]} */
  const dots = scene.layout.nodes.map((n) => {
    const p = point(n.id);
    return { kind: 'disk', c: { x: p.x * dpr, y: p.y * dpr }, r: radius(n.id) * dpr };
  });
  return {
    scene,
    camera,
    cameraOff,
    image,
    integrity,
    repeat,
    edge,
    surface,
    dotFill,
    point,
    radius,
    dots,
  };
};

/**
 * @param {Harness} h
 * @param {keyof typeof DIRECTIONS} name
 * @param {number} phase
 */
export const primitiveCase = async (h, name, phase) => {
  const { dpr } = h;
  const dir = DIRECTIONS[name];
  // Shift across the line, along the axis nearer its normal, to put its middle at the phase.
  const {
    scene,
    camera,
    cameraOff,
    image,
    integrity,
    repeat,
    edge,
    surface,
    dotFill,
    point,
    radius,
    dots,
  } = await stage(h, (s, zoom) => fixture(dir, s, HALF_CSS / zoom), {
    across: Math.abs(dir[0]) >= Math.abs(dir[1]) ? 'y' : 'x',
    phase,
    key: `${name}-${String(phase)}`,
  });
  const line = expectLine({
    a: point('a'),
    b: point('b'),
    radius: radius('b'),
    bend: 0,
    dpr,
    lineWidth: METRICS.lineWidth,
  });
  const origin = { x: 0, y: 0 };
  const band = bandCheck(
    image,
    origin,
    [
      { colour: edge, prims: [line.stroke, line.head], name: 'edge' },
      { colour: dotFill, prims: dots, name: 'dots' },
    ],
    surface,
  );
  const marks = bandFaults(band);
  if (line.stroke.kind !== 'stroke') throw new Error('a straight fixture drew a curve');
  const length = lengthOf(line.stroke);
  const strokeMetrics = slabs(image, origin, line.stroke, {
    t0: length / 2 - 32 * dpr,
    t1: length / 2 + 32 * dpr,
    slab: 8 * dpr,
    fg: edge,
    bg: surface,
  });
  // K3b mixing space: the mean code of each exactly half-covered pixel line of an H or V stroke, by the
  // half it covers (0 = the lower coordinate half). The cell pairs opposite halves: their mean must sit at
  // the code midpoint, whatever the arm's sample pattern (every sample lies in one half or the other).
  /** @type {{ orient: 'h' | 'v', side: 0 | 1, mean: number[] }[]} */
  const halves = [];
  if (name === 'h' || name === 'v') {
    const along = name === 'h' ? 'x' : 'y';
    const across = name === 'h' ? 'y' : 'x';
    const centre = line.stroke.a[across];
    const hw = line.stroke.h;
    for (let k = Math.floor(centre - hw) - 1; k <= Math.ceil(centre + hw); k++) {
      const cover = Math.max(0, Math.min(k + 1, centre + hw) - Math.max(k, centre - hw));
      if (Math.abs(cover - 0.5) > 1e-9) continue;
      const sum = [0, 0, 0];
      let count = 0;
      const from = line.stroke.a[along] + length / 2 - 32 * dpr;
      for (let u = Math.ceil(from); u + 1 <= from + 64 * dpr; u++) {
        const [x, y] = name === 'h' ? [u, k] : [k, u];
        const i = 4 * (y * image.width + x);
        for (let c = 0; c < 3; c++) sum[c] = (sum[c] ?? 0) + (image.rgba[i + c] ?? 0);
        count += 1;
      }
      // The stroke covers this pixel line's lower half when its edge centre + hw sits at k + 0.5.
      halves.push({
        orient: name,
        side: Math.abs(centre + hw - (k + 0.5)) < 1e-9 ? 0 : 1,
        mean: sum.map((v) => v / count),
      });
    }
  }
  const { tip, tangent: t } = line;
  const head = massOf(image, origin, {
    window: (x, y) => {
      const along = (x - tip.x) * t.x + (y - tip.y) * t.y;
      const normal = -(x - tip.x) * t.y + (y - tip.y) * t.x;
      return along >= -(7 * dpr) - 1 && along <= 3 && Math.abs(normal) <= 3 * dpr + 3;
    },
    gold: [line.stroke, line.head],
    exclude: dots,
    fg: edge,
    bg: surface,
  });
  const dotMass = ['iso', anchorId].map((id) => {
    const disk = /** @type {{ c: { x: number, y: number }, r: number }} */ (
      dots[scene.layout.nodes.findIndex((n) => n.id === id)]
    );
    return {
      id,
      m: massOf(image, origin, {
        window: (x, y) => Math.hypot(x - disk.c.x, y - disk.c.y) <= disk.r + 3,
        gold: [{ kind: 'disk', c: disk.c, r: disk.r }],
        fg: dotFill,
        bg: surface,
      }),
    };
  });
  const faults = [
    ...(repeat !== 0 ? [`repeat: ${String(repeat)} bytes differ between two showings`] : []),
    ...(cameraOff > 1e-6
      ? [`camera: reported off the predicted fit by ${cameraOff.toExponential(2)}`]
      : []),
    ...(integrity !== null && integrity !== 0
      ? [`capture: ${String(integrity)} channels differ from the backing`]
      : []),
    ...marks.keys(),
    ...strokeFaults(strokeMetrics),
    ...massFaults('head', head),
    ...dotMass.flatMap((d) => massFaults(`dot ${d.id}`, d.m)),
  ];
  return {
    name,
    phase,
    marks,
    off: new Set(band.keys.keys()),
    heldOut: phase === 0.25 || phase === 0.75,
    camera,
    cameraOff,
    integrity,
    repeat,
    halves,
    band,
    slabs: strokeMetrics.slabs,
    head,
    dots: dotMass,
    faults,
    bounds: BOUNDS,
  };
};

/**
 * R6 fans (K3b): `forward` lines p → q and `reverse` lines q → p on a horizontal chord `chord` CSS px
 * long — a one-way 3, a 1/1, a 3/1 mix, the widest 26 and the same 26 on a short chord (tight, nearly
 * reversing bends at the widest slots).
 */
export const FANS = Object.freeze({
  one3: { forward: 3, reverse: 0, chord: 110 },
  opposite2: { forward: 1, reverse: 1, chord: 110 },
  mixed31: { forward: 3, reverse: 1, chord: 110 },
  wide26: { forward: 26, reverse: 0, chord: 110 },
  tight26: { forward: 26, reverse: 0, chord: 30 },
});

/**
 * The reflect positive's witness (k3u part 5, scientist-9 r3 R3): the capture reads under its clean fan
 * mirrored across the chord — every forward and every reverse offset negated, as sets — so a plant that
 * changed nothing never passes as legal. A clean fan that is its own mirror cannot witness a plant.
 *
 * @param {object} c @param {object} clean  fan cases (`fanCase`)
 */
export const mirroredFan = (c, clean) => {
  /** @param {object} x @returns {{ forward: readonly number[], reverse: readonly number[] } | null} */
  const fanOf = (x) =>
    'fan' in x && typeof x.fan === 'object' && x.fan !== null
      ? /** @type {{ forward: readonly number[], reverse: readonly number[] }} */ (x.fan)
      : null;
  const a = fanOf(c);
  const b = fanOf(clean);
  if (a === null || b === null) return false;
  /** @param {readonly number[]} xs */
  const set = (xs) => JSON.stringify([...xs].sort((u, v) => u - v));
  /** @param {readonly number[]} xs */
  const flip = (xs) => set(xs.map((v) => -v));
  if (set(b.forward) === flip(b.forward) && set(b.reverse) === flip(b.reverse)) return false;
  return set(a.forward) === flip(b.forward) && set(a.reverse) === flip(b.reverse);
};

/**
 * K3b's fan controls (`arm-faults.ts`) → the predicate that must refuse each, and the fans each runs
 * on. `reflect` is the legal-permutation POSITIVE: every bend mirrored across its chord by Canvas 2D's own
 * path must pass, read under its clean fan's mirror. It runs on the DPR 1 canvas alone, registered before
 * grading (k3u part 5): there the reference's clean mixed fans read on the ideal, while on the phone canvases
 * its same-paint overlaps miss the union band and the mirror moves those misses; the GL positive carries it
 * on every canvas (`K3_GL_FAN_CONTROLS`).
 */
export const K3_FAN_CONTROLS = Object.freeze({
  'fan-flat': {
    expect: /^(?:curve \d+ slab \d+ (?:centre|width) off|band (?:edge|background): )/u,
    fans: ['one3', 'mixed31', 'wide26', 'tight26'],
  },
  'fan-chords': {
    expect: /^(?:curve \d+ slab \d+ (?:centre|width) off|band (?:edge|background): )/u,
    fans: ['one3', 'mixed31', 'wide26', 'tight26'],
  },
  'wrong-tangent': {
    expect: /^tip [pq]: /u,
    fans: ['one3', 'mixed31', 'wide26'],
  },
  'fan-slot': { expect: /./u, fans: ['one3', 'mixed31', 'wide26'] },
  misdirect: { expect: /^tip [pq]: /u, fans: ['opposite2', 'mixed31'] },
  reflect: {
    expect: null,
    fans: ['opposite2', 'mixed31'],
    viewports: ['1152'],
    landed: mirroredFan,
  },
});

/**
 * The legal positive on the GL positive (`arm-glref.ts` `reflect`: every line's bend negated, k3u part 5),
 * on every canvas: its clean fans draw R6's ideal, so each mirror must pass outright, under the same witness.
 */
export const K3_GL_FAN_CONTROLS = Object.freeze({
  reflect: { expect: null, fans: ['opposite2', 'mixed31'], landed: mirroredFan },
});

/**
 * One fan through the arm, graded against every legal R6 fan (`legalFans`): each is one gold. A gold
 * passes when the band, every measured curve slab and both tips' head unions pass; the first passing
 * gold's reverse offsets are returned.
 *
 * @param {Harness} h
 * @param {keyof typeof FANS} kind
 * @param {number} phase
 */
export const fanCase = async (h, kind, phase) => {
  const { dpr } = h;
  const { forward, reverse, chord } = FANS[kind];
  const staged = await stage(
    h,
    (s, zoom) => {
      const half = chord / 2 / zoom;
      return syntheticScene(
        [
          { id: 'c1', x: -600, y: -600 },
          { id: 'c2', x: 600, y: 600 },
          { id: 'p', x: s.x - half, y: s.y },
          { id: 'q', x: s.x + half, y: s.y },
        ],
        [
          ...Array.from({ length: forward }, () => /** @type {const} */ (['p', 'q'])),
          ...Array.from({ length: reverse }, () => /** @type {const} */ (['q', 'p'])),
        ],
      );
    },
    { across: 'y', phase, key: `${kind}-${String(phase)}` },
  );
  const { image, edge, surface, dotFill, point, radius, dots } = staged;
  const origin = { x: 0, y: 0 };
  const golds = legalFans(forward, reverse).map((fan) => {
    const lines = [
      ...fan.forward.map((v) => ({
        end: 'q',
        ...expectLine({
          a: point('p'),
          b: point('q'),
          radius: radius('q'),
          bend: v,
          dpr,
          lineWidth: METRICS.lineWidth,
        }),
      })),
      // A reverse line's own normal points the other way: its bend is its pair-frame offset, negated.
      ...fan.reverse.map((v) => ({
        end: 'p',
        ...expectLine({
          a: point('q'),
          b: point('p'),
          radius: radius('p'),
          bend: -v,
          dpr,
          lineWidth: METRICS.lineWidth,
        }),
      })),
    ];
    const strokes = lines.map((l) => l.stroke);
    const heads = lines.map((l) => l.head);
    const band = bandCheck(
      image,
      origin,
      [
        { colour: edge, prims: [...strokes, ...heads], name: 'edge' },
        { colour: dotFill, prims: dots, name: 'dots' },
      ],
      surface,
    );
    const marks = bandFaults(band);
    const faults = [...marks.keys()];
    let measured = 0;
    for (const [i, l] of lines.entries()) {
      const others = [...strokes.filter((_, j) => j !== i), ...heads, ...dots];
      const metrics = curveSlabs(image, origin, l.stroke, others, {
        from: (radius(l.end === 'q' ? 'p' : 'q') + 3) * dpr,
        to: lengthOf(l.stroke) - (R6.arrowLength + 3) * dpr,
        slab: 8 * dpr,
        fg: edge,
        bg: surface,
      });
      for (const [k, m] of metrics.entries()) {
        if (!m.measured) continue;
        measured += 1;
        if (m.width > BOUNDS.width)
          faults.push(`curve ${String(i)} slab ${String(k)} width off ${m.width.toFixed(3)} px`);
        if (m.centre > BOUNDS.centre)
          faults.push(`curve ${String(i)} slab ${String(k)} centre off ${m.centre.toFixed(3)} px`);
      }
    }
    const tips = /** @type {const} */ (['p', 'q'])
      .filter((end) => lines.some((l) => l.end === end))
      .map((end) => {
        const tip = /** @type {{ x: number, y: number }} */ (lines.find((l) => l.end === end)?.tip);
        const r = (R6.arrowLength + 3) * dpr;
        const m = massOf(image, origin, {
          window: (x, y) => Math.hypot(x - tip.x, y - tip.y) <= r,
          box: { left: tip.x - r, right: tip.x + r, top: tip.y - r, bottom: tip.y + r },
          gold: [...strokes, ...heads],
          exclude: dots,
          fg: edge,
          bg: surface,
        });
        faults.push(...massFaults(`tip ${end}`, m));
        // A wrong head shows first as solid pixels off inside its reach (at DPR 1 its mass can stay within
        // 10 %): the band's misses there are this tip's.
        const near = offNear(resolvedKeys(band), image.width, tip, headReach(dpr));
        if (near.length > 0) {
          const fault = `tip ${end}: ${String(near.length)} solid pixels off in its head's reach`;
          faults.push(fault);
          marks.set(fault, near);
        }
        return { end, m };
      });
    return { forward: fan.forward, reversed: fan.reverse, faults, measured, band, tips, marks };
  });
  const passing = golds.find((g) => g.faults.length === 0);
  const best = bestGold(golds);
  if (best === undefined) throw new Error('a fan with no legal assignment');
  return {
    name: kind,
    phase,
    golds: golds.length,
    assignment: passing === undefined ? null : passing.reversed,
    // k3u part 5: the whole fan it passed under, the reflect witness's reading (`mirroredFan`).
    fan: passing === undefined ? null : { forward: passing.forward, reverse: passing.reversed },
    measured: best.measured,
    band: best.band,
    marks: best.marks,
    off: new Set(best.band.keys.keys()),
    tips: best.tips.map((t) => ({
      end: t.end,
      error: t.m.error,
      limit: t.m.limit,
      centroid: t.m.centroid,
    })),
    cameraOff: staged.cameraOff,
    integrity: staged.integrity,
    repeat: staged.repeat,
    faults: [
      ...(staged.repeat !== 0
        ? [`repeat: ${String(staged.repeat)} bytes differ between two showings`]
        : []),
      ...(staged.cameraOff > 1e-6
        ? [`camera: reported off the predicted fit by ${staged.cameraOff.toExponential(2)}`]
        : []),
      ...(staged.integrity !== null && staged.integrity !== 0
        ? [`capture: ${String(staged.integrity)} channels differ from the backing`]
        : []),
      ...(best.measured === 0 && kind !== 'tight26' ? ['curves: no measurable slab'] : []),
      ...(passing === undefined ? best.faults : []),
    ],
  };
};

/**
 * K3e's inventory fixtures: a lone line, the widest one-way fan, the 3/1 fan and a lone dot — each shown
 * without it, with it, and with a coincident twin of it.
 */
export const INVENTORY = Object.freeze(
  /** @type {const} */ (['single', 'wide26', 'mixed31', 'dot']),
);

/**
 * K3e's inventory (`g4d-appraisal.md` Q1: overdraw can hide an omitted instance, so the final image
 * cannot vouch for it): what the arm's last frame submitted on its graph WebGL contexts — vertices ×
 * instances over its draw calls (`page.ts` `glSubmitted`) — for three scenes of the same concepts: one
 * without the subject, one with it, one with a coincident twin of it (twin concepts at the same places,
 * the same lines between them, so every twin line takes its original's slot). The twin must add exactly
 * what the subject added. The check assumes an arm's submission follows its instances one for one; an
 * arm that batches otherwise (join vertices, fixed-capacity draws) reads as a mismatch, ruled then.
 *
 * @param {Harness} h
 * @param {(typeof INVENTORY)[number]} kind
 * @returns {Promise<{ name: string, phase: number, faults: string[], marks: Map<string, number[]>, off: Set<number>, counts: (number | null)[] }>}
 */
export const inventoryCase = async (h, kind) => {
  const corners = [
    { id: 'c1', x: -600, y: -600 },
    { id: 'c2', x: 600, y: 600 },
  ];
  const ends = (/** @type {string} */ suffix) => [
    { id: `p${suffix}`, x: -55, y: 0 },
    { id: `q${suffix}`, x: 55, y: 0 },
  ];
  const fan = kind === 'dot' ? null : kind === 'single' ? { forward: 1, reverse: 0 } : FANS[kind];
  /** The subject's lines between the pair named by `suffix`. @param {string} suffix @returns {(readonly [string, string])[]} */
  const linesOf = (suffix) =>
    fan === null
      ? []
      : [
          ...Array.from(
            { length: fan.forward },
            () => /** @type {const} */ ([`p${suffix}`, `q${suffix}`]),
          ),
          ...Array.from(
            { length: fan.reverse },
            () => /** @type {const} */ ([`q${suffix}`, `p${suffix}`]),
          ),
        ];
  const lone = (/** @type {string} */ id) => ({ id, x: 0, y: 300 });
  // A line subject: both pairs of concepts stand in all three scenes, the lines alone come and go. The
  // dot subject: the dot, then its twin.
  const scenes =
    fan === null
      ? [
          syntheticScene([...corners, ...ends('')], []),
          syntheticScene([...corners, ...ends(''), lone('e')], []),
          syntheticScene([...corners, ...ends(''), lone('e'), lone('e2')], []),
        ]
      : [
          syntheticScene([...corners, ...ends(''), ...ends('2')], []),
          syntheticScene([...corners, ...ends(''), ...ends('2')], linesOf('')),
          syntheticScene(
            [...corners, ...ends(''), ...ends('2')],
            [...linesOf(''), ...linesOf('2')],
          ),
        ];
  /** @type {(number | null)[]} */
  const counts = [];
  for (const scene of scenes) {
    await h.show(scene);
    const read = await h.page.evaluate(() => window.budget.glSubmitted());
    counts.push(read === null ? null : read.vertices);
  }
  const [none = null, one = null, two = null] = counts;
  /** @type {string[]} */
  const faults = [];
  if (none === null || one === null || two === null)
    faults.push('inventory: no submission read on a graph WebGL context');
  else if (one - none <= 0) faults.push(`inventory: ${kind} adds no submitted vertex`);
  else if (two - one !== one - none)
    faults.push(
      `inventory: the coincident twin of ${kind} adds ${String(two - one)} submitted vertices for its ${String(one - none)}`,
    );
  return { name: `inventory-${kind}`, phase: 0, faults, marks: new Map(), off: new Set(), counts };
};

/** K3e's inventory control on the GL positive (`arm-glref.ts`): an arm dropping every instance that coincides with an earlier one. */
export const K3_INVENTORY_CONTROLS = Object.freeze({
  dedup: /^inventory: the coincident twin of /u,
});
