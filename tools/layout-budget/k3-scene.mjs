// g4d K3 C0 whole scenes (`.agent/contracts/g4d.md` K3, `g4d-appraisal.md` Q2/Q3/K3b): the shipped scene at
// fixed cameras through the arm's own `show` and `zoomTo`, graded against R6's expectation at the camera
// the harness predicts from the commanded view (frameFull, frameFocus, zoom about a point) — never the
// arm's report. Label ink (the reference sheet's, dilated 1 px) and overlaps of differently filled dots
// (whose paint order no contract states) leave the band; labels are graded on their own sheet.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ANCHORS, METRICS, frameFocus, frameFull } from '../../src/network/geometry.ts';
import { BOUNDS, R6, bandCheck, curveSlabs, expectLine, massFaults, massOf } from './fidelity.mjs';
import { decodePng } from './png.mjs';

/** @typedef {import('./fidelity.mjs').Primitive} Primitive */
/** @typedef {import('../../src/network/asset.ts').NetworkScene} NetworkScene */

/** @param {string} path @returns {unknown} */
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** The shipped assets, read from the tree the page was built from. @param {string} root */
export const loadAssets = (root) => {
  const dir = join(root, 'kb/generated/graph');
  return /** @type {NetworkScene} */ ({
    network: /** @type {NetworkScene['network']} */ (json(join(dir, 'clinical-network.json'))),
    layout: /** @type {NetworkScene['layout']} */ (json(join(dir, 'clinical-network-layout.json'))),
  });
};

/** Anchor concepts draw the larger dot (`METRICS.anchorDot`). */
const anchors = new Set(/** @type {readonly string[]} */ (ANCHORS));

/**
 * Fixed in-situ subjects (Q3), derived from the assets: the widest one-way pair, the 3/1 mixed pair,
 * a lone line with no other concept or line near it at zoom 1, and a line longer than any canvas.
 *
 * @param {NetworkScene} scene
 */
export const subjects = (scene) => {
  const at = new Map(scene.layout.nodes.map((n) => [n.id, n]));
  /** @type {Map<string, { first: string, lines: (typeof scene.network.lines)[number][] }>} */
  const pairs = new Map();
  for (const l of scene.network.lines) {
    const key = [l.source, l.target].sort().join('\u0000');
    const p = pairs.get(key) ?? { first: l.source, lines: [] };
    p.lines.push(l);
    pairs.set(key, p);
  }
  const list = [...pairs.values()];
  const reversed = (/** @type {(typeof list)[number]} */ p) =>
    p.lines.filter((l) => l.source !== p.first).length;
  const widest = [...list]
    .filter((p) => reversed(p) === 0)
    .sort((a, b) => b.lines.length - a.lines.length)[0];
  const mixed = [...list]
    .filter((p) => reversed(p) > 0)
    .sort((a, b) => b.lines.length - a.lines.length)[0];
  /** @param {(typeof list)[number]} p */
  const middle = (p) => {
    const l = /** @type {(typeof list)[number]['lines'][number]} */ (p.lines[0]);
    const a = /** @type {{ x: number, y: number }} */ (at.get(l.source));
    const b = /** @type {{ x: number, y: number }} */ (at.get(l.target));
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, length: Math.hypot(b.x - a.x, b.y - a.y) };
  };
  // A lone arrow: a single-line pair whose midpoint has no other concept within 60 model px and whose
  // ends have no other line within 40 (zoom 1 shows it alone).
  const lone = list
    .filter((p) => p.lines.length === 1)
    .map((p) => ({ p, m: middle(p) }))
    .filter(({ m }) => m.length > 60 && m.length < 200)
    .find(({ p, m }) =>
      scene.layout.nodes.every(
        (n) =>
          p.lines.some((l) => l.source === n.id || l.target === n.id) ||
          Math.hypot(n.x - m.x, n.y - m.y) > 60 + m.length / 2,
      ),
    );
  const long = [...list]
    .filter((p) => p.lines.length === 1)
    .sort((a, b) => middle(b).length - middle(a).length)[0];
  const anchor = at.get(/** @type {string} */ (ANCHORS[0]));
  if (
    widest === undefined ||
    mixed === undefined ||
    lone === undefined ||
    long === undefined ||
    anchor === undefined
  )
    throw new Error('the assets lack a K3 in-situ subject');
  return {
    anchor: { lines: [], at: { x: anchor.x, y: anchor.y } },
    fan26: { lines: widest.lines.map((l) => l.id), at: middle(widest) },
    fan31: { lines: mixed.lines.map((l) => l.id), at: middle(mixed) },
    arrow: { lines: lone.p.lines.map((l) => l.id), at: lone.m },
    entering: { lines: long.lines.map((l) => l.id), at: middle(long) },
  };
};

/**
 * The view script (Q3's static cameras): each view shows from the full fit or a focus view, then at
 * most one zoom about a canvas point.
 *
 * @typedef {{ key: string, show: 'full' | { concept: string } | 'trace', zoom?: (fit: number) => number, at?: (canvas: { width: number, height: number }, fit: { zoom: number, pan: { x: number, y: number } }) => { x: number, y: number }, subject?: keyof ReturnType<typeof subjects> }} View
 * @param {ReturnType<typeof subjects>} s
 * @returns {View[]}
 */
export const views = (s) => {
  /** @param {{ x: number, y: number }} p */
  const fitAt =
    (p) =>
    (
      /** @type {{ width: number, height: number }} */ _c,
      /** @type {{ zoom: number, pan: { x: number, y: number } }} */ f,
    ) => ({
      x: p.x * f.zoom + f.pan.x,
      y: p.y * f.zoom + f.pan.y,
    });
  return [
    { key: 'fit', show: 'full' },
    {
      key: 'zoom1.25',
      show: 'full',
      zoom: (z) => z * 1.25,
      at: (c) => ({ x: c.width / 2, y: c.height / 2 }),
    },
    {
      key: 'zoom1.6-off',
      show: 'full',
      zoom: (z) => z * 1.6,
      at: (c) => ({ x: 0.3 * c.width, y: 0.35 * c.height }),
    },
    { key: 'zoom1-anchor', show: 'full', zoom: () => 1, at: fitAt(s.anchor.at) },
    { key: 'fan26', show: 'full', zoom: () => 1, at: fitAt(s.fan26.at), subject: 'fan26' },
    { key: 'fan31', show: 'full', zoom: () => 1, at: fitAt(s.fan31.at), subject: 'fan31' },
    { key: 'arrow', show: 'full', zoom: () => 1, at: fitAt(s.arrow.at), subject: 'arrow' },
    { key: 'entering', show: 'full', zoom: () => 1, at: fitAt(s.entering.at), subject: 'entering' },
    { key: 'focus-acute', show: { concept: 'acute-pain' } },
    { key: 'focus-opioid', show: { concept: 'opioid-therapy' } },
  ];
};

/**
 * @typedef {{
 *   page: import('playwright').Page,
 *   dpr: number,
 *   drawn: (gen: number) => Promise<void>,
 *   refuse: (message: string) => never,
 *   save: (name: string, png: Uint8Array) => void,
 * }} SceneHarness
 */

/** R6's slots for every unordered pair of the given lines: k − (n − 1)/2, reverse lines choosable. @param {readonly { id: string, source: string, target: string }[]} lines */
const pairsOf = (lines) => {
  /** @type {Map<string, { first: string, forward: string[], reverse: string[] }>} */
  const pairs = new Map();
  for (const l of lines) {
    const key = [l.source, l.target].sort().join('\u0000');
    const p = pairs.get(key) ?? { first: l.source, forward: [], reverse: [] };
    (l.source === p.first ? p.forward : p.reverse).push(l.id);
    pairs.set(key, p);
  }
  return pairs;
};

/** Every way to choose r of n slots. @param {number} n @param {number} r @returns {number[][]} */
const choose = (n, r) =>
  r === 0
    ? [[]]
    : Array.from({ length: n }, (_, i) => i).flatMap((i) =>
        choose(n - i - 1, r - 1).map((rest) => [i, ...rest.map((j) => j + i + 1)]),
      );

/**
 * The pixels the band leaves to other checks: label ink (alpha > 0 on the reference sheet, dilated
 * 1 px) and overlaps of differently filled dots (+ 1 px).
 *
 * @param {{ width: number, height: number, rgba: ArrayLike<number> } | null} sheet
 * @param {{ width: number, height: number }} image
 * @param {readonly { c: { x: number, y: number }, r: number, fill: string }[]} dots
 */
const exemptOf = (sheet, image, dots) => {
  const mask = new Uint8Array(image.width * image.height);
  if (sheet !== null)
    for (let y = 0; y < sheet.height; y++)
      for (let x = 0; x < sheet.width; x++) {
        if ((sheet.rgba[4 * (y * sheet.width + x) + 3] ?? 0) === 0) continue;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const X = x + dx;
            const Y = y + dy;
            if (X >= 0 && Y >= 0 && X < image.width && Y < image.height)
              mask[Y * image.width + X] = 1;
          }
      }
  // Dots by 32 px cells; a pixel inside (r + 1) of two dots of different fills is exempt.
  /** @type {Map<number, typeof dots[number][]>} */
  const cells = new Map();
  for (const d of dots) {
    const reach = d.r + 1;
    for (let cy = Math.floor((d.c.y - reach) / 32); cy <= Math.floor((d.c.y + reach) / 32); cy++)
      for (
        let cx = Math.floor((d.c.x - reach) / 32);
        cx <= Math.floor((d.c.x + reach) / 32);
        cx++
      ) {
        const key = cy * 65536 + cx;
        cells.set(key, [...(cells.get(key) ?? []), d]);
      }
  }
  for (const list of cells.values()) {
    if (list.length < 2) continue;
    for (const [i, a] of list.entries())
      for (const b of list.slice(i + 1)) {
        if (a.fill === b.fill) continue;
        const left = Math.max(0, Math.floor(Math.max(a.c.x - a.r, b.c.x - b.r) - 1));
        const right = Math.min(image.width - 1, Math.ceil(Math.min(a.c.x + a.r, b.c.x + b.r) + 1));
        const top = Math.max(0, Math.floor(Math.max(a.c.y - a.r, b.c.y - b.r) - 1));
        const bottom = Math.min(
          image.height - 1,
          Math.ceil(Math.min(a.c.y + a.r, b.c.y + b.r) + 1),
        );
        for (let y = top; y <= bottom; y++)
          for (let x = left; x <= right; x++)
            if (
              Math.hypot(x + 0.5 - a.c.x, y + 0.5 - a.c.y) <= a.r + 1 &&
              Math.hypot(x + 0.5 - b.c.x, y + 0.5 - b.c.y) <= b.r + 1
            )
              mask[y * image.width + x] = 1;
      }
  }
  return mask;
};

/**
 * Command one view (show, then at most one zoom about a point) and predict its camera from what the
 * page commanded; waits for the draw that follows.
 *
 * @param {SceneHarness} h @param {NetworkScene} scene @param {View} view
 */
const command = async (h, scene, view) => {
  const { page } = h;
  const box = await page.evaluate(() => window.budget.hostBox());
  const canvas = { width: box.width, height: box.height };
  const gen =
    view.show === 'full'
      ? await page.evaluate(() => window.budget.showReal())
      : view.show === 'trace'
        ? h.refuse('input: the trace view is driven by the B4 harness, not this script')
        : await page.evaluate((id) => window.budget.showConcept(id), view.show.concept);
  await h.drawn(gen);
  const commanded = await page.evaluate(() => window.budget.view());
  if (commanded === null) h.refuse('content: the page commanded no view');
  /** @type {{ zoom: number, pan: { x: number, y: number } }} */
  let camera;
  let nodes;
  /** @type {Set<string>} */
  let lineIds;
  if (commanded.kind === 'full') {
    camera = frameFull(scene.layout, canvas);
    nodes = scene.layout.nodes.map((n) => ({ id: n.id, x: n.x, y: n.y }));
    lineIds = new Set(scene.network.lines.map((l) => l.id));
  } else {
    const sizes = new Map(scene.layout.nodes.map((n) => [n.id, { W: n.W, H: n.H }]));
    const block =
      commanded.subject === null
        ? null
        : (scene.layout.blocks.find((b) => b.id === commanded.subject) ?? null);
    nodes = commanded.nodes.map(([id, x, y]) => ({ id, x, y }));
    camera = frameFocus({ subject: commanded.subject, nodes }, sizes, block, canvas);
    lineIds = new Set(commanded.lines);
  }
  if (view.zoom !== undefined && view.at !== undefined) {
    const fit = camera;
    const target = Math.min(
      METRICS.maxZoom,
      Math.max(commanded.kind === 'full' ? fit.zoom : 1, view.zoom(fit.zoom)),
    );
    const point = view.at(canvas, fit);
    const before = await page.evaluate(
      ([z, x, y]) => window.budget.zoomTo(z, x, y),
      /** @type {[number, number, number]} */ ([target, point.x, point.y]),
    );
    await page.waitForFunction((n) => window.budget.drawMarks() > n, before);
    camera = {
      zoom: target,
      pan: {
        x: point.x - ((point.x - fit.pan.x) * target) / fit.zoom,
        y: point.y - ((point.y - fit.pan.y) * target) / fit.zoom,
      },
    };
  }
  await new Promise((resolve) => setTimeout(resolve, 150));
  return { box, canvas, commanded, camera, nodes, lineIds };
};

/**
 * The reference label sheet of one view: the Canvas 2D renderer in `labels-only` mode (`arm-faults.ts`)
 * draws the labels alone on its transparent canvas; its backing is the sheet.
 *
 * @param {SceneHarness} h @param {NetworkScene} scene @param {View} view
 */
export const sheetOf = async (h, scene, view) => {
  await command(h, scene, view);
  const backing = await h.page.evaluate(() => window.budget.backing());
  if (backing === null) h.refuse('input: the labels-only arm holds no single 2D backing');
  const rgba = Buffer.from(backing, 'base64');
  const box = await h.page.evaluate(() => window.budget.hostBox());
  return { width: Math.round(box.width * h.dpr), height: Math.round(box.height * h.dpr), rgba };
};

/**
 * One whole-scene view through the arm: command it, predict its camera, capture the composite twice
 * (A/A), and grade the geometry against R6's expectation; mixed-direction pairs resolve their slots
 * at their own tips, pinned across the cell's views through `pinned`.
 *
 * @param {SceneHarness} h
 * @param {NetworkScene} scene
 * @param {View} view
 * @param {ReturnType<typeof subjects>} named
 * @param {{ sheet: { width: number, height: number, rgba: ArrayLike<number> } | null, pinned: Map<string, string> }} at
 */
export const sceneCase = async (h, scene, view, named, { sheet, pinned }) => {
  const { page, dpr } = h;
  const { box, camera, nodes, lineIds } = await command(h, scene, view);

  const reported = await page.evaluate(() => window.budget.camera());
  if (reported === null) h.refuse('content: the arm reports no camera');
  const cameraOff = Math.max(
    Math.abs(reported.zoom - camera.zoom) / camera.zoom,
    Math.abs(reported.pan.x - camera.pan.x),
    Math.abs(reported.pan.y - camera.pan.y),
  );
  const clip = { x: box.x, y: box.y, width: box.width, height: box.height };
  const png = await page.screenshot({ type: 'png', scale: 'device', clip });
  h.save(view.key, png);
  const image = decodePng(png);
  // A/A: the settled frame captured again must read the same bytes.
  const again = decodePng(await page.screenshot({ type: 'png', scale: 'device', clip }));
  let repeat = 0;
  for (let i = 0; i < image.rgba.length; i++) if (again.rgba[i] !== image.rgba[i]) repeat += 1;
  const token = (/** @type {string} */ t) => page.evaluate((n) => window.budget.token(n), t);
  const edge = await token('--graph-edge');
  const surface = await token('--surface-sunken');
  const filled = new Map(scene.network.classes.map((c) => [c.id, c.filled]));
  const classOf = new Map(scene.network.concepts.map((c) => [c.id, c.class]));
  /** @type {Map<string, number[]>} */
  const fills = new Map();
  const fillOf = async (/** @type {string} */ id) => {
    const cls = classOf.get(id) ?? null;
    const name = cls !== null && filled.get(cls) === true ? `--concept-${cls}` : '--concept-other';
    if (!fills.has(name)) fills.set(name, await token(name));
    return name;
  };
  /** @param {{ x: number, y: number }} p */
  const screen = (p) => ({
    x: p.x * camera.zoom + camera.pan.x,
    y: p.y * camera.zoom + camera.pan.y,
  });
  const positions = new Map(nodes.map((n) => [n.id, screen(n)]));
  const radius = (/** @type {string} */ id) =>
    (anchors.has(id) ? METRICS.anchorDot : METRICS.dot) / 2;
  /** @type {{ id: string, c: { x: number, y: number }, r: number, fill: string }[]} */
  const dots = [];
  for (const n of nodes) {
    const p = /** @type {{ x: number, y: number }} */ (positions.get(n.id));
    dots.push({
      id: n.id,
      c: { x: p.x * dpr, y: p.y * dpr },
      r: radius(n.id) * dpr,
      fill: await fillOf(n.id),
    });
  }
  const lines = scene.network.lines.filter((l) => lineIds.has(l.id));
  const pairs = pairsOf(lines);
  const byId = new Map(lines.map((l) => [l.id, l]));
  /** @param {string} id @param {number} bend */
  const lineAt = (id, bend) => {
    const l = /** @type {{ source: string, target: string }} */ (byId.get(id));
    return expectLine({
      a: /** @type {{ x: number, y: number }} */ (positions.get(l.source)),
      b: /** @type {{ x: number, y: number }} */ (positions.get(l.target)),
      radius: radius(l.target),
      bend,
      dpr,
      lineWidth: METRICS.lineWidth,
    });
  };
  /** Each pair's lines with their slots under a choice of reversed slots (indices). @param {{ forward: string[], reverse: string[] }} p @param {number[]} taken */
  const placed = (p, taken) => {
    const n = p.forward.length + p.reverse.length;
    const slots = Array.from({ length: n }, (_, k) => k - (n - 1) / 2);
    const free = slots.filter((_, k) => !taken.includes(k));
    return [
      ...p.forward.map((id, i) => ({ id, line: lineAt(id, /** @type {number} */ (free[i])) })),
      ...p.reverse.map((id, i) => ({
        id,
        line: lineAt(id, -(slots[taken[i] ?? 0] ?? 0)),
      })),
    ];
  };
  const exempt = exemptOf(sheet, image, dots);
  const dotGroups = [...fills.keys()].map((name) => ({
    colour: /** @type {number[]} */ (fills.get(name)),
    prims: /** @type {Primitive[]} */ (
      dots.filter((d) => d.fill === name).map((d) => ({ kind: 'disk', c: d.c, r: d.r }))
    ),
  }));
  // Mixed pairs: each choice graded on the band inside that pair's own box, the rest at their first choice.
  /** @type {Map<string, number[]>} */
  const choice = new Map();
  for (const [key, p] of pairs)
    choice.set(key, choose(p.forward.length + p.reverse.length, p.reverse.length)[0] ?? []);
  const geometry = () => {
    const placedAll = [...pairs].flatMap(([key, p]) => placed(p, choice.get(key) ?? []));
    return {
      placedAll,
      strokes: placedAll.map((x) => x.line.stroke),
      heads: placedAll.map((x) => x.line.head),
    };
  };
  const faults = [];
  for (const [key, p] of pairs) {
    if (p.reverse.length === 0) continue;
    const options = choose(p.forward.length + p.reverse.length, p.reverse.length);
    const pinnedChoice = pinned.get(key);
    let best = { off: Infinity, taken: /** @type {number[]} */ ([]) };
    for (const taken of options) {
      choice.set(key, taken);
      const own = placed(p, taken);
      const pts = own.flatMap((x) => [
        x.line.tip,
        ...(x.line.head.kind === 'polygon' ? x.line.head.p : []),
      ]);
      const ends = own.flatMap((x) =>
        x.line.stroke.kind === 'curve'
          ? [x.line.stroke.a, x.line.stroke.c, x.line.stroke.b]
          : x.line.stroke.kind === 'stroke'
            ? [x.line.stroke.a, x.line.stroke.b]
            : [],
      );
      const all = [...pts, ...ends];
      const left = Math.max(0, Math.floor(Math.min(...all.map((q) => q.x)) - 6));
      const right = Math.min(image.width, Math.ceil(Math.max(...all.map((q) => q.x)) + 6));
      const top = Math.max(0, Math.floor(Math.min(...all.map((q) => q.y)) - 6));
      const bottom = Math.min(image.height, Math.ceil(Math.max(...all.map((q) => q.y)) + 6));
      if (right <= left || bottom <= top) continue;
      const { strokes, heads } = geometry();
      const local = {
        width: right - left,
        height: bottom - top,
        rgba: new Uint8Array((right - left) * (bottom - top) * 4),
      };
      const localExempt = new Uint8Array(local.width * local.height);
      for (let y = top; y < bottom; y++)
        for (let x = left; x < right; x++) {
          const src = 4 * (y * image.width + x);
          const dst = 4 * ((y - top) * local.width + (x - left));
          for (let c = 0; c < 4; c++) local.rgba[dst + c] = image.rgba[src + c] ?? 0;
          localExempt[(y - top) * local.width + (x - left)] = exempt[y * image.width + x] ?? 0;
        }
      const off = bandCheck(
        local,
        { x: left, y: top },
        [{ colour: edge, prims: [...strokes, ...heads] }, ...dotGroups],
        surface,
        localExempt,
      ).over;
      if (off < best.off) best = { off, taken };
    }
    choice.set(key, best.taken);
    const id = JSON.stringify(best.taken);
    if (best.off !== Infinity) {
      if (pinnedChoice !== undefined && pinnedChoice !== id)
        faults.push(
          `fan ${key.replace('\u0000', '|')}: slots ${id} here, ${pinnedChoice} at an earlier camera`,
        );
      pinned.set(key, id);
    }
  }
  const { placedAll, strokes, heads } = geometry();
  const band = bandCheck(
    image,
    { x: 0, y: 0 },
    [{ colour: edge, prims: [...strokes, ...heads] }, ...dotGroups],
    surface,
    exempt,
  );
  if (band.over > 0)
    faults.push(
      `band: ${String(band.over)} solid pixels off by up to ${String(band.worst)} codes, first at ${JSON.stringify(band.first)}`,
    );
  // Named in-situ subjects: slabs on every measurable stretch of their lines + their tips' head unions.
  let measured = 0;
  if (view.subject !== undefined) {
    const subjectLines = new Set(named[view.subject].lines);
    const own = placedAll.filter((x) => subjectLines.has(x.id));
    const others = [
      ...placedAll
        .filter((x) => !subjectLines.has(x.id))
        .flatMap((x) => [x.line.stroke, x.line.head]),
      ...dots.map((d) => /** @type {Primitive} */ ({ kind: 'disk', c: d.c, r: d.r })),
    ];
    for (const [i, x] of own.entries()) {
      const s = x.line.stroke;
      const total =
        s.kind === 'curve'
          ? s.pieces.reduce((sum, p) => sum + Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y), 0)
          : s.kind === 'stroke'
            ? Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y)
            : 0;
      const metrics = curveSlabs(
        image,
        { x: 0, y: 0 },
        s,
        [
          ...others,
          ...own.filter((_, j) => j !== i).flatMap((y) => [y.line.stroke, y.line.head]),
          x.line.head,
        ],
        {
          from: (METRICS.anchorDot / 2 + 3) * dpr,
          to: total - (R6.arrowLength + 3) * dpr,
          slab: 8 * dpr,
          fg: edge,
          bg: surface,
        },
      );
      for (const [k, m] of metrics.entries()) {
        if (!m.measured) continue;
        measured += 1;
        if (m.width > BOUNDS.width)
          faults.push(
            `${view.subject} line ${String(i)} slab ${String(k)} width off ${m.width.toFixed(3)} px`,
          );
        if (m.centre > BOUNDS.centre)
          faults.push(
            `${view.subject} line ${String(i)} slab ${String(k)} centre off ${m.centre.toFixed(3)} px`,
          );
      }
    }
    const tips = [...new Set(own.map((x) => `${x.line.tip.x},${x.line.tip.y}`))].map(
      (k) => own.find((x) => `${x.line.tip.x},${x.line.tip.y}` === k)?.line.tip,
    );
    for (const tip of tips) {
      if (tip === undefined) continue;
      const r = (R6.arrowLength + 3) * dpr;
      const m = massOf(
        image,
        { x: 0, y: 0 },
        {
          window: (x, y) =>
            Math.hypot(x - tip.x, y - tip.y) <= r &&
            exempt[Math.floor(y) * image.width + Math.floor(x)] !== 1,
          box: { left: tip.x - r, right: tip.x + r, top: tip.y - r, bottom: tip.y + r },
          gold: [...strokes, ...heads],
          exclude: dots.map((d) => /** @type {Primitive} */ ({ kind: 'disk', c: d.c, r: d.r })),
          fg: edge,
          bg: surface,
        },
      );
      faults.push(...massFaults(`${view.subject} tip`, m));
    }
    if (measured === 0) faults.push(`${view.subject}: no measurable slab`);
  }
  return {
    key: view.key,
    camera,
    cameraOff,
    repeat,
    band,
    measured,
    exempted: exempt.reduce((n, v) => n + v, 0),
    faults: [
      ...(repeat !== 0 ? [`repeat: ${String(repeat)} bytes differ between two captures`] : []),
      ...(cameraOff > 1e-6
        ? [`camera: reported off the predicted camera by ${cameraOff.toExponential(2)}`]
        : []),
      ...faults,
    ],
  };
};

/**
 * K3's controls on whole scenes (`arm-faults.ts`): the views each runs on → the predicate that must
 * refuse it beyond the clean view.
 */
export const K3_SCENE_CONTROLS = Object.freeze({
  'stale-camera': { expect: /^band: /u, views: ['fit', 'arrow', 'focus-acute'] },
  'dot-colour': { expect: /^band: /u, views: ['fit', 'focus-opioid'] },
  'no-head': {
    expect: /^(?:arrow|fan26|fan31) tip: mass off/u,
    views: ['arrow', 'fan26', 'fan31'],
  },
  'fan-chords': {
    expect: /^(?:fan26|fan31) line \d+ slab \d+ (?:centre|width) off|^band: /u,
    views: ['fan26', 'fan31'],
  },
});
