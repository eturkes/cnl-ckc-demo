// g4d K3 C0 isolated-primitive cases (`.agent/contracts/g4d.md` K3, `g4d-appraisal.md` Q2/K3b): a synthetic
// scene through the arm's own `show`, its final composite captured in device px on the same backend,
// graded against the harness's expectation — R6's geometry at the fit camera `frameFull` predicts,
// never the arm's self-reported camera or primitives.
import { ANCHORS, METRICS, frameFull } from '../../src/network/geometry.ts';
import {
  BOUNDS,
  bandCheck,
  expectLine,
  massFaults,
  massOf,
  slabs,
  strokeFaults,
  syntheticScene,
} from './fidelity.mjs';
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
  'edge-colour': /^band: /u,
  'dot-colour': /^band: /u,
  'stale-camera': /^band: /u,
});
/** Graded phases, then the held-out ones (K3b). */
export const PHASES = Object.freeze([0, 0.5, 0.25, 0.75]);

const HALF = 200;
const anchorId = /** @type {string} */ (ANCHORS[0]);

/**
 * One isolated fixture: corners fixing the fit, the measured line a → b along `dir`, an isolated
 * concept dot and an isolated anchor dot, all shifted so the line's middle sits at `phase` device px
 * off the pixel grid across it.
 *
 * @param {readonly [number, number]} dir @param {{ x: number, y: number }} s
 */
const fixture = (dir, s) => {
  const [dx, dy] = dir;
  const n = Math.hypot(dx, dy);
  return syntheticScene(
    [
      { id: 'c1', x: -600, y: -600 },
      { id: 'c2', x: 600, y: 600 },
      { id: 'a', x: s.x - (HALF * dx) / n, y: s.y - (HALF * dy) / n },
      { id: 'b', x: s.x + (HALF * dx) / n, y: s.y + (HALF * dy) / n },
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
 * }} Harness
 */

/**
 * @param {Harness} h
 * @param {keyof typeof DIRECTIONS} name
 * @param {number} phase
 */
export const primitiveCase = async (h, name, phase) => {
  const { page, dpr } = h;
  const dir = DIRECTIONS[name];
  const box = await page.evaluate(() => window.budget.hostBox());
  if (!Number.isInteger(box.x * dpr) || !Number.isInteger(box.y * dpr))
    h.refuse(`input: graph host at ${String(box.x)}, ${String(box.y)} CSS px, off the device grid`);
  const canvas = { width: box.width, height: box.height };
  // The fit is the corners' alone, so the shift moves the line and dots under a fixed camera.
  const camera = frameFull(fixture(dir, { x: 0, y: 0 }).layout, canvas);
  // Shift across the line, along the axis nearer its normal, to put its middle at the phase.
  const across = Math.abs(dir[0]) >= Math.abs(dir[1]) ? 'y' : 'x';
  const at = camera.pan[across] * dpr;
  const d = (Math.floor(at) + phase - at) / (camera.zoom * dpr);
  const s = across === 'y' ? { x: 0, y: d } : { x: d, y: 0 };
  const scene = fixture(dir, s);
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
  const image = decodePng(png);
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
  const token = (/** @type {string} */ t) => page.evaluate((n) => window.budget.token(n), t);
  const [edge, surface, dotFill] = await Promise.all([
    token('--graph-edge'),
    token('--surface-sunken'),
    token('--concept-other'),
  ]);
  /** @param {string} id */
  const point = (id) => {
    const n = scene.layout.nodes.find((m) => m.id === id);
    if (n === undefined) throw new Error(`fixture lacks ${id}`);
    return { x: n.x * camera.zoom + camera.pan.x, y: n.y * camera.zoom + camera.pan.y };
  };
  /** @param {string} id */
  const radius = (id) => (id === anchorId ? METRICS.anchorDot : METRICS.dot) / 2;
  const line = expectLine({
    a: point('a'),
    b: point('b'),
    radius: radius('b'),
    bend: 0,
    dpr,
    lineWidth: METRICS.lineWidth,
  });
  const dots = scene.layout.nodes.map((n) => {
    const p = point(n.id);
    return /** @type {import('./fidelity.mjs').Primitive} */ ({
      kind: 'disk',
      c: { x: p.x * dpr, y: p.y * dpr },
      r: radius(n.id) * dpr,
    });
  });
  const origin = { x: 0, y: 0 };
  const band = bandCheck(
    image,
    origin,
    [
      { colour: edge, prims: [line.stroke, line.head] },
      { colour: dotFill, prims: dots },
    ],
    surface,
  );
  if (line.stroke.kind !== 'stroke') throw new Error('a straight fixture drew a curve');
  const length = Math.hypot(line.stroke.b.x - line.stroke.a.x, line.stroke.b.y - line.stroke.a.y);
  const strokeMetrics = slabs(image, origin, line.stroke, {
    t0: length / 2 - 32 * dpr,
    t1: length / 2 + 32 * dpr,
    slab: 8 * dpr,
    fg: edge,
    bg: surface,
  });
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
    ...(cameraOff > 1e-6
      ? [`camera: reported off the predicted fit by ${cameraOff.toExponential(2)}`]
      : []),
    ...(integrity !== null && integrity !== 0
      ? [`capture: ${String(integrity)} channels differ from the backing`]
      : []),
    ...(band.over > 0
      ? [
          `band: ${String(band.over)} solid pixels off by up to ${String(band.worst)} codes, first at ${JSON.stringify(band.first)}`,
        ]
      : []),
    ...strokeFaults(strokeMetrics),
    ...massFaults('head', head),
    ...dotMass.flatMap((d) => massFaults(`dot ${d.id}`, d.m)),
  ];
  return {
    name,
    phase,
    heldOut: phase === 0.25 || phase === 0.75,
    camera,
    cameraOff,
    integrity,
    band,
    slabs: strokeMetrics.slabs,
    head,
    dots: dotMass,
    faults,
    bounds: BOUNDS,
  };
};
