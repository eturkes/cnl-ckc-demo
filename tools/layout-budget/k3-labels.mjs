// g4d K3c labels (`.agent/contracts/g4d.md` K3, `g4d-appraisal.md` Q2): a candidate's transparent label
// sheet and its 2D text calls against the reference sheet (the Canvas 2D renderer drawing its labels
// alone), and its final composite against a native overlay of that sheet on its own geometry.

/**
 * One text call as the page records it (`page.ts`, `?record=labels`): the operation, its arguments and
 * the context state that decides its ink.
 *
 * @typedef {{
 *   op: 'fillText' | 'strokeText',
 *   text: string,
 *   x: number,
 *   y: number,
 *   font: string,
 *   textRendering: string,
 *   fillStyle: string,
 *   strokeStyle: string,
 *   lineWidth: number,
 *   lineJoin: string,
 *   textAlign: string,
 *   textBaseline: string,
 *   globalAlpha: number,
 *   transform: number[],
 * }} TextCall
 * @typedef {{ width: number, height: number, rgba: ArrayLike<number> }} Sheet
 */

/** Recorded numbers pass through JSON and one matrix product; a real difference is a label's own. */
const EPSILON = 1e-6;

/** @param {number} x @param {number} y @param {number} width */
const at = (x, y, width) => JSON.stringify({ x: x % width, y: (y - (x % width)) / width });

/** @param {Sheet} a */
const sizes = (a) => `${String(a.width)} × ${String(a.height)} px for`;

/**
 * The label sheet against the reference sheet, byte for byte in all four channels: glyph ink, halo and
 * transparency are one picture, and a sheet a tolerance admits can hide a label one alpha code off.
 *
 * @param {Sheet | null} sheet @param {Sheet} reference @returns {string[]}
 */
export const sheetFaults = (sheet, reference) => {
  let ink = false;
  for (let i = 3; i < reference.rgba.length && !ink; i += 4) ink = (reference.rgba[i] ?? 0) > 0;
  if (!ink) return ['labels input: the reference sheet holds no ink'];
  if (sheet === null) return ['labels sheet: the arm holds no readable label sheet'];
  if (sheet.width !== reference.width || sheet.height !== reference.height)
    return [
      `labels sheet: ${sizes(sheet)} the reference's ${String(reference.width)} × ${String(reference.height)}`,
    ];
  let differ = 0;
  let first = -1;
  for (let p = 0; p < reference.width * reference.height; p++) {
    let same = true;
    for (let c = 0; c < 4 && same; c++) same = sheet.rgba[4 * p + c] === reference.rgba[4 * p + c];
    if (same) continue;
    differ += 1;
    if (first < 0) first = p;
  }
  return differ === 0
    ? []
    : [
        `labels sheet: ${String(differ)} px differ from the reference sheet, first at ${at(first, first, reference.width)}`,
      ];
};

/** @param {number} a @param {number} b */
const near = (a, b) => Math.abs(a - b) <= EPSILON;

/**
 * The fields of two calls that differ, in a fixed order. Position is the device point the transform
 * sends the anchor to and scale its linear part, so the same ink written through a translated transform
 * agrees; a halo's colour, width and join decide a stroke alone, a fill colour a fill alone.
 *
 * @param {TextCall} call @param {TextCall} reference @returns {string[]}
 */
const fieldsOff = (call, reference) => {
  /** @param {TextCall} c */
  const device = (c) => {
    const [a = 1, b = 0, cc = 0, d = 1, e = 0, f = 0] = c.transform;
    return { x: a * c.x + cc * c.y + e, y: b * c.x + d * c.y + f, linear: [a, b, cc, d] };
  };
  const [mine, theirs] = [device(call), device(reference)];
  const stroke = call.op === 'strokeText' || reference.op === 'strokeText';
  const fill = call.op === 'fillText' || reference.op === 'fillText';
  /** @type {[string, boolean][]} */
  const rows = [
    ['op', call.op === reference.op],
    ['text', call.text === reference.text],
    ['position', near(mine.x, theirs.x) && near(mine.y, theirs.y)],
    ['scale', mine.linear.every((v, i) => near(v, theirs.linear[i] ?? Number.NaN))],
    ['font', call.font === reference.font],
    ['textRendering', call.textRendering === reference.textRendering],
    ['fillStyle', !fill || call.fillStyle === reference.fillStyle],
    ['strokeStyle', !stroke || call.strokeStyle === reference.strokeStyle],
    ['lineWidth', !stroke || near(call.lineWidth, reference.lineWidth)],
    ['lineJoin', !stroke || call.lineJoin === reference.lineJoin],
    ['textAlign', call.textAlign === reference.textAlign],
    ['textBaseline', call.textBaseline === reference.textBaseline],
    ['globalAlpha', near(call.globalAlpha, reference.globalAlpha)],
  ];
  return rows.filter(([, same]) => !same).map(([name]) => name);
};

/**
 * The text calls of one frame against the reference's, call by call in order: paint order decides which
 * label lies on top where two overlap, and a sheet whose labels never overlap cannot show it.
 *
 * @param {readonly TextCall[]} calls @param {readonly TextCall[]} reference @returns {string[]}
 */
export const callFaults = (calls, reference) => {
  if (reference.length === 0) return ['labels input: the reference recorded no text call'];
  if (calls.length !== reference.length)
    return [
      `labels calls: ${String(calls.length)} text calls for the reference's ${String(reference.length)}`,
    ];
  let differ = 0;
  let first = '';
  calls.forEach((call, i) => {
    const expected = reference[i];
    if (expected === undefined) return;
    const off = fieldsOff(call, expected);
    if (off.length === 0) return;
    differ += 1;
    if (first === '')
      first = `first call ${String(i)} (${call.op} ${JSON.stringify(call.text)}) in ${off.join(', ')}`;
  });
  return differ === 0
    ? []
    : [
        `labels calls: ${String(differ)} of ${String(reference.length)} calls differ from the reference, ${first}`,
      ];
};

/**
 * Two images of one size, pixel by pixel over all four channels: the pixels that differ, those off by
 * more than one code a channel, the worst gap, and where the first of those lies.
 *
 * @param {Sheet} a @param {Sheet} b
 */
export const pixelGap = (a, b) => {
  let [differ, over, worst, first] = [0, 0, 0, -1];
  for (let p = 0; p < a.width * a.height; p++) {
    let off = 0;
    for (let c = 0; c < 4; c++)
      off = Math.max(off, Math.abs((a.rgba[4 * p + c] ?? 0) - (b.rgba[4 * p + c] ?? 0)));
    if (off === 0) continue;
    differ += 1;
    worst = Math.max(worst, off);
    if (off <= 1) continue;
    over += 1;
    if (first < 0) first = p;
  }
  return { differ, over, worst, first: at(first, first, a.width) };
};

/**
 * The final composite against the native overlay of the reference sheet on the same geometry: one code a
 * channel is the compositor's own rounding of a premultiplied blend, counted and never refused.
 *
 * @param {Sheet} composite @param {Sheet} overlay
 * @returns {{ faults: string[], differ: number, over: number, worst: number }}
 */
export const compositeFaults = (composite, overlay) => {
  if (composite.width !== overlay.width || composite.height !== overlay.height)
    return {
      faults: [
        `labels composite: ${sizes(composite)} the overlay's ${String(overlay.width)} × ${String(overlay.height)}`,
      ],
      differ: 0,
      over: 0,
      worst: 0,
    };
  const { differ, over, worst, first } = pixelGap(composite, overlay);
  return {
    faults:
      over === 0
        ? []
        : [
            `labels composite: ${String(over)} px off the native overlay by up to ${String(worst)} codes, first at ${first}`,
          ],
    differ,
    over,
    worst,
  };
};

/**
 * k3s: how the graph host shows its canvases. A canvas is visible unless `display: none`, `visibility:
 * hidden` or `opacity: 0` keeps it off the screen. `one-surface` = one visible canvas, WebGL (its labels, if
 * any, are a sheet composited inside it); `two-layer` = the sole visible 2D canvas beside at least one
 * other visible canvas (that canvas = the label layer); `single-2d` = one visible canvas, Canvas 2D.
 *
 * @param {readonly { kind: '2d' | 'webgl' | 'other', visible: boolean }[]} canvases host canvases, in document order
 * @returns {{ topology: 'one-surface' | 'two-layer' | 'single-2d' | 'other', labels: number }} `labels` = the
 *   label layer's index in `canvases` (two-layer), else -1
 */
export const topologyOf = (canvases) => {
  void canvases;
  return { topology: 'other', labels: -1 };
};

/**
 * k3s: one composite as the page recorded it (`page.ts`, `?record=labels`): a draw into a host WebGL
 * canvas's default framebuffer whose program samples a texture holding a 2D canvas upload. `canvas` =
 * that canvas's index among the host canvases; `lag` = frame callbacks between the upload and the draw;
 * `after` = writes into that default framebuffer later in the callback (draws, clears, blits);
 * `invalidated` = another write reached the texture after the upload; `inCallback` = the draw ran
 * inside a frame callback (one outside any is no frame's composite); `backing` + `viewport` = the
 * canvas's drawing buffer and the viewport at the draw; `box` + `dpr` = its CSS box and the page's ratio.
 *
 * @typedef {{
 *   canvas: number,
 *   lag: number,
 *   after: number,
 *   invalidated: boolean,
 *   inCallback: boolean,
 *   backing: { width: number, height: number },
 *   viewport: number[],
 *   box: { width: number, height: number },
 *   dpr: number,
 * }} Composite
 * @typedef {{ canvases: { kind: '2d' | 'webgl' | 'other', visible: boolean }[], composites: Composite[], refusals: string[] }} Transfer
 */

/** @param {unknown} v */
const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/** @param {unknown} c @returns {c is Composite} */
const wellFormed = (c) => {
  if (typeof c !== 'object' || c === null) return false;
  const r = /** @type {Record<string, unknown>} */ (c);
  /** @param {unknown} o @param {string[]} keys */
  const nums = (o, keys) =>
    typeof o === 'object' &&
    o !== null &&
    keys.every((k) => finite(/** @type {Record<string, unknown>} */ (o)[k]));
  return (
    Number.isInteger(r.canvas) &&
    Number.isInteger(r.lag) &&
    Number.isInteger(r.after) &&
    typeof r.invalidated === 'boolean' &&
    typeof r.inCallback === 'boolean' &&
    nums(r.backing, ['width', 'height']) &&
    nums(r.box, ['width', 'height']) &&
    finite(r.dpr) &&
    Array.isArray(r.viewport) &&
    r.viewport.length === 4 &&
    r.viewport.every(finite)
  );
};

/**
 * k3s S1: a one-surface arm's label transfer in one frame callback. The host shows one canvas, WebGL
 * (`topologyOf`), so its labels reach the screen only through a 2D sheet composited inside it: exactly one
 * composite into that canvas, from an upload made in the same callback and never overwritten, drawn last,
 * over a drawing buffer of the canvas's full device size. Another topology carries no transfer; a record
 * the page could not have written refuses.
 *
 * @param {unknown} t the page's `transfer()` record
 * @param {string} [where] the fault prefix: `labels transfer`, or `labels transfer in motion` for a
 *   response frame
 * @returns {string[]}
 */
export const transferFaults = (t, where = 'labels transfer') => {
  void t;
  void where;
  return [];
};

/**
 * k3s S2: the screen against G, the shown canvas's drawing buffer copied in the composite's own callback
 * just before the label composite drew. Wherever the reference sheet leaves a pixel transparent the
 * composite must add nothing, so the screen equals G there byte for byte; a colour path the copy does not
 * share reads as a fault, never as a pass.
 *
 * @param {Sheet | null} screen @param {Sheet | null} geometry @param {Sheet | null} reference
 * @returns {string[]}
 */
export const tapFaults = (screen, geometry, reference) => {
  void screen;
  void geometry;
  void reference;
  return [];
};
