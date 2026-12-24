// g4d K3 C0 whole scenes (`.agent/contracts/g4d.md` K3, `g4d-appraisal.md` Q2/Q3/K3b): the shipped scene at
// fixed cameras through the arm's own `show` and `zoomTo`, graded against R6's expectation at the camera
// the harness predicts from the commanded view (frameFull, frameFocus, zoom about a point) — never the
// arm's report. Label ink (the reference sheet's, dilated 1 px) and overlaps of differently filled dots
// (whose paint order no contract states) leave the band; labels are graded on their own sheet. k3st: an arm
// that draws Y1–Y4 (`arms.mjs` `STYLED`) is graded against the styled gold (`styles.mjs`) — U3's slots, each
// fan's mirror its one legal alternative, the highlighted lines their own group after the rest.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  ANCHORS,
  METRICS,
  boxOf,
  focusSets,
  frameFocus,
  frameFull,
} from '../../src/network/geometry.ts';
import {
  BOUNDS,
  R6,
  bandCheck,
  bandFaults,
  beyondMoved,
  bounds,
  curveSlabs,
  expectLine,
  latticeCoverage,
  legalFans,
  massFaults,
  massOf,
  overlapCheck,
  missSplit,
  resolvedKeys,
  solidsOf,
  standing,
} from './fidelity.mjs';
import { downAt, fingerSteps, gestureCamera, responseFaults } from './k3-gesture.mjs';
import { FIDELITY_TOPOLOGY, STYLED } from './arms.mjs';
import {
  callFaults,
  compositeFaults,
  geometryMotionFaults,
  inMotion,
  isOneSurface,
  sheetFaults,
  tapFaults,
  topologyFaults,
  transferFaults,
} from './k3-labels.mjs';
import { headReach, lengthOf, offNear } from './k3.mjs';
import { decodePng } from './png.mjs';
import { phasedShaft, restarts } from './phase-plants.mjs';
import { HIGHLIGHT_WIDTH, lineGroups, pointAt, styledPrimitives } from './styles.mjs';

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
 * a lone line with no other concept or line near it at zoom 1, a line longer than any canvas, and the
 * tallest subject block with the place its last reading ends in its concept view.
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
  /** A pair's first line: its ends, middle and length, model px. @param {(typeof list)[number]} p */
  const middle = (p) => {
    const l = /** @type {(typeof list)[number]['lines'][number]} */ (p.lines[0]);
    const a = /** @type {{ x: number, y: number }} */ (at.get(l.source));
    const b = /** @type {{ x: number, y: number }} */ (at.get(l.target));
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      length: Math.hypot(b.x - a.x, b.y - a.y),
      source: { x: a.x, y: a.y },
      target: { x: b.x, y: b.y },
    };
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
  // A subject-null focus view (a rule's): the rule view drawing the most lines, the first by key.
  const rules = Object.keys(scene.layout.focus)
    .filter((k) => k.startsWith('rule:'))
    .sort();
  const counts = new Map(rules.map((k) => [k, 0]));
  for (const l of scene.network.lines)
    for (const o of l.occurrences) {
      const key = `rule:${o.slice(0, o.indexOf('#'))}`;
      if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  const rule = rules.reduce(
    (best, k) => ((counts.get(k) ?? 0) > (counts.get(best) ?? 0) ? k : best),
    rules[0] ?? '',
  );
  if (rule === '') throw new Error('the assets lack a rule focus view');
  const origin = { x: anchor.x, y: anchor.y };
  // k3st (`## Cases`): the styled whole scenes' subjects.
  const kinds = (/** @type {readonly { kind: string }[]} */ ls) => new Set(ls.map((l) => l.kind));
  const every = [...kinds(scene.network.lines)].sort();
  const lineOf = new Map(scene.network.lines.map((l) => [l.id, l]));
  const sets = new Map(focusSets(scene.network).map((f) => [f.key, f]));
  // A superseded line whose source concept's view holds lines of every kind, the view with the fewest lines
  // (the least ink over each piece): it highlights the line, its first recommendation line and its first
  // supporting line (Y3 over Y1's three patterns and Y2).
  /** @type {{ focus: string, line: string, lit: string[], held: number } | undefined} */
  let strike;
  for (const l of scene.network.lines) {
    const held = l.superseded ? sets.get(`concept:${l.source}`)?.lines : undefined;
    if (held === undefined || (strike !== undefined && strike.held <= held.length)) continue;
    const first = (/** @type {string} */ kind) =>
      held.find((x) => x.id !== l.id && lineOf.get(x.id)?.kind === kind)?.id;
    const [r, s] = [first('recommendation'), first('supporting')];
    if (r === undefined || s === undefined) continue;
    strike = { focus: `concept:${l.source}`, line: l.id, lit: [l.id, r, s], held: held.length };
  }
  // C5's fan: the pair with the most lines that runs both ways, mixes kinds and holds two lines one way (lines
  // one chord would draw coincident, U3's slots alone part); its commonest kind is the one switched off.
  const seqPair = [...list]
    .filter(
      (p) =>
        reversed(p) > 0 &&
        Math.max(reversed(p), p.lines.length - reversed(p)) >= 2 &&
        kinds(p.lines).size > 1,
    )
    .sort((a, b) => b.lines.length - a.lines.length)[0];
  const commonest = (/** @type {readonly { kind: string }[]} */ ls) =>
    [...kinds(ls)].sort(
      (a, b) =>
        ls.filter((l) => l.kind === b).length - ls.filter((l) => l.kind === a).length ||
        (a < b ? -1 : 1),
    )[0];
  const hide = seqPair === undefined ? undefined : commonest(seqPair.lines);
  const hidden = seqPair?.lines.find((l) => l.kind === hide);
  const stays = seqPair?.lines.find((l) => l.kind !== hide);
  // The pair's end whose own view holds every line of the pair, the fewer lines first.
  const seqFocus =
    seqPair === undefined
      ? undefined
      : [seqPair.first, seqPair.lines.find((l) => l.source !== seqPair.first)?.source ?? '']
          .map((id) => `concept:${id}`)
          .map((key) => ({ key, held: sets.get(key)?.lines.map((l) => l.id) ?? [] }))
          .filter(({ held }) => seqPair.lines.every((l) => held.includes(l.id)))
          .sort((a, b) => a.held.length - b.held.length)[0]?.key;
  // Y4's fan: the pair holding a recommendation line beside the most lines of other kinds, which
  // `kinds(['recommendation'])` re-spreads.
  const kindPair = [...list]
    .filter((p) => p.lines.some((l) => l.kind === 'recommendation') && kinds(p.lines).size > 1)
    .sort(
      (a, b) =>
        b.lines.filter((l) => l.kind !== 'recommendation').length -
        a.lines.filter((l) => l.kind !== 'recommendation').length,
    )[0];
  if (strike === undefined)
    throw new Error("the assets lack a superseded line whose concept's view holds every kind");
  if (
    seqPair === undefined ||
    hide === undefined ||
    hidden === undefined ||
    stays === undefined ||
    seqFocus === undefined
  )
    throw new Error('the assets lack a mixed-kind pair running both ways with two lines one way');
  if (kindPair === undefined)
    throw new Error('the assets lack a pair mixing a recommendation line with another kind');
  /** The smaller reveal zoom of a pair's two ends: from it on, one end's label shows. @param {(typeof list)[number]} p */
  const revealOf = (p) => {
    const l = /** @type {(typeof list)[number]['lines'][number]} */ (p.lines[0]);
    return Math.min(at.get(l.source)?.reveal ?? Infinity, at.get(l.target)?.reveal ?? Infinity);
  };
  // Reveal subjects (K3d): concepts whose reveal zoom stands more than 0.5 % apart from every other
  // reveal zoom, smallest first — a pinch to just above and just below one flips its labels alone.
  const reveals = scene.layout.nodes
    .filter(
      (n) =>
        n.reveal * 1.001 <= METRICS.maxZoom &&
        scene.layout.nodes.every(
          (m) => m.reveal === n.reveal || Math.abs(m.reveal / n.reveal - 1) >= 0.005,
        ),
    )
    .sort((a, b) => a.reveal - b.reveal)
    .map((n) => ({ id: n.id, x: n.x, y: n.y, reveal: n.reveal }));
  // The tallest subject block (K3d): where it ends below its concept in that concept's view, model px.
  const tall = [...scene.layout.blocks].sort((a, b) => b.H - a.H)[0];
  const tallAt = tall === undefined ? undefined : at.get(tall.id);
  const tallPlace =
    tall === undefined
      ? undefined
      : (scene.layout.focus[`concept:${tall.id}`] ?? []).find(([id]) => id === tall.id);
  if (tall === undefined || tallAt === undefined || tallPlace === undefined)
    throw new Error('the assets lack a subject block in a concept view');
  return {
    rule,
    reveals,
    block: { focus: `concept:${tall.id}`, bottom: tallPlace[2] + boxOf(tallAt, tall).bottom },
    anchor: { lines: [], at: { ...origin, length: 0, source: origin, target: origin } },
    fan26: { lines: widest.lines.map((l) => l.id), at: middle(widest) },
    fan31: { lines: mixed.lines.map((l) => l.id), at: middle(mixed) },
    strike: { focus: strike.focus, line: strike.line, lit: strike.lit },
    seq: {
      lines: seqPair.lines.map((l) => l.id),
      at: middle(seqPair),
      reveal: revealOf(seqPair),
      lit: [stays.id, hidden.id],
      off: every.filter((k) => k !== hide),
      every,
      focus: seqFocus,
    },
    kindFan: {
      lines: kindPair.lines.map((l) => l.id),
      at: middle(kindPair),
      reveal: revealOf(kindPair),
    },
    recommendations: scene.network.lines
      .filter((l) => l.kind === 'recommendation')
      .map((l) => l.id),
    arrow: { lines: lone.p.lines.map((l) => l.id), at: lone.m },
    entering: { lines: long.lines.map((l) => l.id), at: middle(long) },
  };
};

/** The in-situ subjects a view can name. @typedef {'fan26' | 'fan31' | 'arrow' | 'entering'} SubjectName */

/**
 * The view script (Q3): each view shows the full fit or a focus view (after another view, `before`),
 * resizes the host (`resize`: the renderer refits), zooms at most once about a canvas point, then runs a
 * touch script (`touch`, K3d): CDP touch steps in canvas CSS px, every point of a step moved at once. A
 * key ending `-held` names a state captured with its pointers down, `-settled` one captured after they lift.
 * k3st: `pre` = style steps after the zoom and before the touch script (a highlight a pan then carries); `then` =
 * steps after it, each a style change at the pose reached or a `show` (a new pose). Style steps run only on an
 * arm that draws the styles (`arms.mjs` `STYLED`); elsewhere the view's camera steps run alone.
 *
 * @typedef {{ width: number, height: number }} CanvasSize
 * @typedef {{ zoom: number, pan: { x: number, y: number } }} Camera
 * @typedef {{ id: number, x: number, y: number }} TouchPoint
 * @typedef {{ type: 'touchStart' | 'touchMove' | 'touchEnd', points: TouchPoint[] }} TouchStep  a touchEnd holds no point: it lifts every pointer
 * @typedef {{ highlight: readonly string[] | null } | { kinds: readonly string[] }} StyleStep
 * @typedef {StyleStep | { show: 'full' | { focus: string } }} ThenStep
 * @typedef {{
 *   key: string,
 *   show: 'full' | { focus: string },
 *   before?: { focus: string },
 *   resize?: (canvas: CanvasSize) => CanvasSize,
 *   zoom?: (fit: number) => number,
 *   at?: (canvas: CanvasSize, fit: Camera, zoom: number) => { x: number, y: number },
 *   touch?: (canvas: CanvasSize, camera: Camera) => TouchStep[],
 *   pre?: readonly StyleStep[],
 *   then?: readonly ThenStep[],
 *   subject?: SubjectName,
 *   tips?: number,
 *   slabs?: number,
 * }} View  `tips` = how many of the subject's tips the view must hold on the image, `slabs` = how many of its slabs the view must measure at least (1 unless stated); `touch` takes the camera the view holds before it
 * @param {ReturnType<typeof subjects>} s
 * @returns {View[]}
 */
export const views = (s) => {
  /** @param {{ x: number, y: number }} p @returns {NonNullable<View['at']>} */
  const fitAt = (p) => (_c, f) => ({ x: p.x * f.zoom + f.pan.x, y: p.y * f.zoom + f.pan.y });
  /**
   * The zoom point that lands model point `m` on the canvas point `to(canvas)`: a zoom about p moves the
   * pan to p(1 − k) + pan·k (k = zoom / fit zoom), so p = (to − m·zoom − pan·k) / (1 − k).
   *
   * @param {{ x: number, y: number }} m @param {(c: CanvasSize) => { x: number, y: number }} to
   * @returns {NonNullable<View['at']>}
   */
  const landing = (m, to) => (canvas, fit, zoom) => {
    const k = zoom / fit.zoom;
    if (k === 1) throw new Error('a view at its fit zoom cannot be placed by a zoom');
    const t = to(canvas);
    return {
      x: (t.x - m.x * zoom - fit.pan.x * k) / (1 - k),
      y: (t.y - m.y * zoom - fit.pan.y * k) / (1 - k),
    };
  };
  /** @param {CanvasSize} c */
  const centre = (c) => ({ x: c.width / 2, y: c.height / 2 });
  /**
   * The canvas centre moved a quarter of the canvas's short side along a pair's direction (`sign` ±1):
   * an end placed there leaves its lines the longer way across the canvas.
   *
   * @param {{ length: number, source: { x: number, y: number }, target: { x: number, y: number } }} pair @param {number} sign
   * @returns {(c: CanvasSize) => { x: number, y: number }}
   */
  const along = (pair, sign) => (c) => {
    const d = (sign * 0.25 * Math.min(c.width, c.height)) / pair.length;
    return {
      x: c.width / 2 + (pair.target.x - pair.source.x) * d,
      y: c.height / 2 + (pair.target.y - pair.source.y) * d,
    };
  };
  const one = () => 1;
  const { fan26, fan31, arrow, entering } = s;

  // K3d's touch scripts. Two pointers move one at a time (`fingerSteps`), so each leg glides in small moves: no
  // intermediate spread meets a zoom limit the leg's end does not.
  /** @type {TouchStep} */
  const END = { type: 'touchEnd', points: [] };
  /** @param {TouchPoint[]} points @returns {TouchStep} */
  const down = (points) => ({ type: 'touchStart', points });
  /**
   * `n` moves taking every point from `from` to `to` in equal parts.
   *
   * @param {TouchPoint[]} from @param {TouchPoint[]} to @param {number} n @returns {TouchStep[]}
   */
  const glide = (from, to, n) =>
    Array.from({ length: n }, (_, k) => ({
      type: /** @type {const} */ ('touchMove'),
      points: from.map((p, i) => {
        const q = to[i] ?? p;
        return {
          id: p.id,
          x: p.x + ((q.x - p.x) * (k + 1)) / n,
          y: p.y + ((q.y - p.y) * (k + 1)) / n,
        };
      }),
    }));
  /** @param {number} x @param {number} y @returns {TouchPoint[]} */
  const finger = (x, y) => [{ id: 0, x, y }];
  /** Two pointers about `m`, (22, 12) CSS px to each side, scaled by `k`. @param {{ x: number, y: number }} m @param {number} k @returns {TouchPoint[]} */
  const pair = (m, k) => [
    { id: 0, x: m.x - 22 * k, y: m.y - 12 * k },
    { id: 1, x: m.x + 22 * k, y: m.y + 12 * k },
  ];
  // A drag at ×1.6, off-centre, by fractional px; then straight back past its touch-down point.
  const zoomed = {
    show: /** @type {const} */ ('full'),
    zoom: (/** @type {number} */ z) => z * 1.6,
    at: (/** @type {CanvasSize} */ c) => ({ x: 0.3 * c.width, y: 0.35 * c.height }),
  };
  /** @param {CanvasSize} c */
  const drag = (c) => {
    const p = { x: 0.62 * c.width, y: 0.58 * c.height };
    const there = finger(p.x - 47.5, p.y + 31.25);
    return {
      out: [down(finger(p.x, p.y)), ...glide(finger(p.x, p.y), there, 4)],
      back: glide(there, finger(p.x + 12.25, p.y - 8.5), 4),
    };
  };
  /**
   * A pinch from the fit about (0.4 w, 0.45 h): per leg, the midpoint's offset and the spread's scale.
   *
   * @param {readonly (readonly [number, number, number])[]} legs
   * @returns {(c: CanvasSize) => TouchStep[]}
   */
  const pinch = (legs) => (c) => {
    const m = { x: 0.4 * c.width, y: 0.45 * c.height };
    let from = pair(m, 1);
    const steps = [down(from)];
    for (const [dx, dy, k] of legs) {
      const to = pair({ x: m.x + dx, y: m.y + dy }, k);
      steps.push(...glide(from, to, 6));
      from = to;
    }
    return steps;
  };
  const OUT = /** @type {const} */ ([9.5, -6.25, 1.3]);
  const IN = /** @type {const} */ ([-4.25, 3.5, 1.1]);
  /**
   * A pinch about a reveal subject's fit point to just above its reveal zoom, then (`below`) back to
   * just below it: the first subject a pinch of ×1.1 to ×2 reaches whose fit point lies in the canvas's
   * central half.
   *
   * @param {boolean} below
   * @returns {NonNullable<View['touch']>}
   */
  const reveal = (below) => (c, fit) => {
    const n = s.reveals.find((r) => {
      const k = r.reveal / fit.zoom;
      const x = r.x * fit.zoom + fit.pan.x;
      const y = r.y * fit.zoom + fit.pan.y;
      return (
        k >= 1.1 &&
        k <= 2 &&
        x >= 0.25 * c.width &&
        x <= 0.75 * c.width &&
        y >= 0.25 * c.height &&
        y <= 0.75 * c.height
      );
    });
    if (n === undefined) throw new Error('no reveal zoom stands alone within a pinch of the fit');
    const m = { x: n.x * fit.zoom + fit.pan.x, y: n.y * fit.zoom + fit.pan.y };
    const above = pair(m, (n.reveal * 1.001) / fit.zoom);
    return [
      down(pair(m, 1)),
      ...glide(pair(m, 1), above, 6),
      ...(below ? glide(above, pair(m, (n.reveal * 0.999) / fit.zoom), 2) : []),
    ];
  };
  /**
   * The tallest subject block panned to its last reading (Q3): one drag that lands the block's end
   * three quarters down the canvas, 13.5 px aside. A focus view's zoom is fixed, so the pan is the
   * pointer's own displacement.
   *
   * @type {NonNullable<View['touch']>}
   */
  const blockPan = (c, camera) => {
    const dy = 0.75 * c.height - (s.block.bottom + camera.pan.y);
    if (Math.abs(dy) > c.height - 16)
      throw new Error("the subject block's last reading lies past one drag of the canvas");
    const from = finger(0.5 * c.width, (c.height - dy) / 2);
    return [down(from), ...glide(from, finger(0.5 * c.width - 13.5, (c.height + dy) / 2), 5)];
  };
  const block = { show: { focus: s.block.focus } };
  /** @type {View[]} */
  const gestures = [
    { key: 'drag-held', ...zoomed, touch: (c) => drag(c).out },
    { key: 'drag-back-held', ...zoomed, touch: (c) => [...drag(c).out, ...drag(c).back] },
    { key: 'drag-settled', ...zoomed, touch: (c) => [...drag(c).out, END] },
    { key: 'pinch-out-held', show: 'full', touch: pinch([OUT]) },
    { key: 'pinch-in-held', show: 'full', touch: pinch([OUT, IN]) },
    { key: 'pinch-settled', show: 'full', touch: (c) => [...pinch([OUT, IN])(c), END] },
    // Out to ×1.2, then in past the fit: the zoom stops at the fit while the midpoint still pans.
    {
      key: 'pinch-floor-settled',
      show: 'full',
      touch: (c) => [
        ...pinch([
          [6.5, 4.25, 1.2],
          [-3.75, -2.5, 0.9],
        ])(c),
        END,
      ],
    },
    { key: 'reveal-above-held', show: 'full', touch: reveal(false) },
    { key: 'reveal-below-held', show: 'full', touch: reveal(true) },
    { key: 'block-pan-held', ...block, touch: blockPan },
    { key: 'block-pan-settled', ...block, touch: (c, camera) => [...blockPan(c, camera), END] },
    // The host 37 × 52 px smaller: the renderer refits; then the full view after a focus view.
    {
      key: 'resize',
      show: 'full',
      resize: (c) => ({ width: c.width - 37, height: c.height - 52 }),
    },
    { key: 'refocus', before: { focus: 'concept:acute-pain' }, show: 'full' },
  ];
  // k3st (`## Cases`): whole scenes under Y1–Y4, each pose reached by a delivered drag.
  /**
   * A one-finger drag from `at` by (dx, dy) CSS px, lifted: the camera pans by the whole displacement.
   *
   * @param {(c: CanvasSize) => { x: number, y: number }} at @param {number} dx @param {number} dy
   * @returns {NonNullable<View['touch']>}
   */
  const moved = (at, dx, dy) => (c) => {
    const p = at(c);
    return [down(finger(p.x, p.y)), ...glide(finger(p.x, p.y), finger(p.x + dx, p.y + dy), 4), END];
  };
  /** @param {CanvasSize} c */
  const offCentre = (c) => ({ x: 0.55 * c.width, y: 0.5 * c.height });
  const recommendations = { highlight: s.recommendations };
  // A focus view holding a superseded line, three lines highlighted (one per kind), panned; then cleared.
  const strike = /** @type {const} */ ({
    show: { focus: s.strike.focus },
    pre: [{ highlight: s.strike.lit }],
    touch: moved(centre, -23.5, 17.25),
  });
  // C5: the mixed fan at an interior camera, labelled — zoomed about its middle past one end's reveal zoom,
  // then dragged.
  const pose = /** @type {const} */ ({
    show: 'full',
    zoom: (/** @type {number} */ z) => Math.max(z * 2.5, s.seq.reveal * 1.01),
    at: landing(s.seq.at, centre),
    touch: moved(offCentre, -17.25, 11.5),
  });
  /** @type {[string, ThenStep][]} */
  const sequence = [
    ['seq-lit', { highlight: s.seq.lit }],
    ['seq-kind-off', { kinds: s.seq.off }],
    ['seq-kind-on', { kinds: s.seq.every }],
    ['seq-kinds-empty', { kinds: [] }],
    ['seq-focus', { show: { focus: s.seq.focus } }],
    ['seq-full', { show: 'full' }],
    ['seq-restored', { kinds: s.seq.every }],
  ];
  /** @type {View[]} */
  const seq = [{ key: 'seq-pose', ...pose }];
  for (const [key, step] of sequence)
    seq.push({ key, ...pose, then: [...(seq.at(-1)?.then ?? []), step] });
  /** @type {View[]} */
  const styled = [
    {
      key: 'kinds-pan',
      show: 'full',
      zoom: (z) => Math.max(z * 6, s.kindFan.reveal * 1.01),
      at: landing(s.kindFan.at, centre),
      touch: moved(offCentre, -17.25, 11.5),
      then: [{ kinds: ['recommendation'] }],
    },
    { key: 'strike-lit', ...strike },
    { key: 'strike-cleared', ...strike, then: [{ highlight: null }] },
    ...seq,
    { key: 'drag-lit-held', ...zoomed, pre: [recommendations], touch: (c) => drag(c).out },
    {
      key: 'drag-lit-settled',
      ...zoomed,
      pre: [recommendations],
      touch: (c) => [...drag(c).out, END],
    },
    { key: 'pinch-lit-held', show: 'full', pre: [recommendations], touch: pinch([OUT, IN]) },
    {
      key: 'pinch-lit-settled',
      show: 'full',
      pre: [recommendations],
      touch: (c) => [...pinch([OUT, IN])(c), END],
    },
  ];
  return [
    { key: 'fit', show: 'full' },
    { key: 'zoom1.25', show: 'full', zoom: (z) => z * 1.25, at: centre },
    {
      key: 'zoom1.6-off',
      show: 'full',
      zoom: (z) => z * 1.6,
      at: (c) => ({ x: 0.3 * c.width, y: 0.35 * c.height }),
    },
    // Zoom 1 about an anchor's fit position: the anchor dot beside its non-anchor neighbours.
    { key: 'zoom1-anchor', show: 'full', zoom: one, at: fitAt(s.anchor.at) },
    // The widest one-way pair: its 26 heads at their shared tip, then its 26 parallel middles.
    {
      key: 'fan26-head',
      show: 'full',
      zoom: one,
      at: landing(fan26.at.target, along(fan26.at, 1)),
      subject: 'fan26',
      tips: 1,
    },
    { key: 'fan26-mid', show: 'full', zoom: one, at: landing(fan26.at, centre), subject: 'fan26' },
    // The 3/1 pair: its three heads at one end, its reverse line's head at the other.
    {
      key: 'fan31-head',
      show: 'full',
      zoom: one,
      at: landing(fan31.at.target, along(fan31.at, 1)),
      subject: 'fan31',
      tips: 1,
    },
    {
      key: 'fan31-tail',
      show: 'full',
      zoom: one,
      at: landing(fan31.at.source, along(fan31.at, -1)),
      subject: 'fan31',
      tips: 1,
      // The tail's hub leaves no free stretch of the pair on the smallest canvas: this view is the tip's.
      slabs: 0,
    },
    {
      key: 'arrow',
      show: 'full',
      zoom: one,
      at: landing(arrow.at, centre),
      subject: 'arrow',
      tips: 1,
    },
    // A line longer than any canvas, both ends out: its strokes enter and leave the image.
    {
      key: 'entering',
      show: 'full',
      zoom: one,
      at: landing(entering.at, centre),
      subject: 'entering',
    },
    { key: 'focus-acute', show: { focus: 'concept:acute-pain' } },
    { key: 'focus-opioid', show: { focus: 'concept:opioid-therapy' } },
    { key: 'focus-rule', show: { focus: s.rule } },
    ...gestures,
    ...styled,
  ];
};

/**
 * k3st Y3 clear + sticky `show` (S6, `## Grading`): the matched frames, each commanded on a page of its own so
 * every frame holds the same generation. `a` = the superseded line's view panned, never highlighted; `again` = the
 * same (A/A); `noop` = `a` + a `null` clear; `cleared` = `strike-cleared`; `sticky` = the view highlighted, then
 * shown again; `fresh` = the view shown twice, never highlighted.
 *
 * @param {ReturnType<typeof subjects>} s
 */
export const matchedViews = (s) => {
  const byKey = new Map(views(s).map((v) => [v.key, v]));
  const lit = byKey.get('strike-lit');
  const cleared = byKey.get('strike-cleared');
  if (lit === undefined || cleared === undefined) throw new Error('k3st: no strike view');
  if (lit.touch === undefined) throw new Error('k3st: the strike view holds no pan');
  /** @type {View} */
  const bare = { key: lit.key, show: lit.show, touch: lit.touch };
  /** @type {ThenStep} */
  const again = { show: { focus: s.strike.focus } };
  /** @type {Record<'a' | 'again' | 'noop' | 'cleared' | 'sticky' | 'fresh', View>} */
  const roles = {
    a: { ...bare, key: 'clear-a' },
    again: { ...bare, key: 'clear-a-again' },
    noop: { ...bare, key: 'clear-noop', then: [{ highlight: null }] },
    cleared: { ...cleared, key: 'clear-b' },
    sticky: {
      key: 'show-sticky',
      show: lit.show,
      pre: [{ highlight: s.strike.lit }],
      then: [again],
    },
    fresh: { key: 'show-fresh', show: lit.show, then: [again] },
  };
  return roles;
};

/**
 * @typedef {{
 *   page: import('playwright').Page,
 *   dpr: number,
 *   drawn: (gen: number) => Promise<void>,
 *   refuse: (message: string) => never,
 *   save: (name: string, bytes: Uint8Array, ext?: string) => void,
 *   touch?: (type: TouchStep['type'], points: TouchPoint[]) => Promise<void>,
 *   gold: (name: string) => number[],
 *   arm?: string,
 * }} SceneHarness  `touch` dispatches one touch step, its points in client px; `gold` = the theme's
 *   token from `src/app.css`, never the page's (k3u P10); `arm` = the arm the page loaded, whose declared
 *   topology every settled view and response frame must show (k3s, `arms.mjs` `FIDELITY_TOPOLOGY`)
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

/**
 * The pixels the band leaves to other checks: label ink (alpha > 0 on the reference sheet, dilated
 * 1 px) and overlaps of differently filled dots (+ 1 px), which `overlapCheck` grades where no label
 * covers them (`overlaps`, image indices).
 *
 * @param {{ width: number, height: number, rgba: ArrayLike<number> } | null} sheet
 * @param {{ width: number, height: number }} image
 * @param {readonly { c: { x: number, y: number }, r: number, fill: string }[]} dots
 */
export const exemptOf = (sheet, image, dots) => {
  const mask = new Uint8Array(image.width * image.height);
  const lens = new Uint8Array(image.width * image.height);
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
              lens[y * image.width + x] = 1;
      }
  }
  /** @type {number[]} */
  const overlaps = [];
  for (let k = 0; k < lens.length; k++)
    if (lens[k] === 1) {
      if (mask[k] === 0) overlaps.push(k);
      mask[k] = 1;
    }
  return { mask, overlaps };
};

/**
 * The pure half of a commanded view: its concepts, its lines and the fit camera the harness predicts
 * from the page's own view model (`frameFull`, `frameFocus`) — never the arm's report.
 *
 * @param {NetworkScene} scene
 * @param {{ kind: 'full' } | { kind: 'focus', subject: string | null, nodes: readonly (readonly [string, number, number])[], lines: readonly string[] }} commanded
 * @param {{ width: number, height: number }} canvas
 * @returns {{ camera: Camera, nodes: { id: string, x: number, y: number }[], lineIds: Set<string>, order: string[] }}
 *   `order` = the lines in commanded order (U3): the scene's for the full view, the `show`'s for a focus view
 */
export const viewModel = (scene, commanded, canvas) => {
  if (commanded.kind === 'full')
    return {
      camera: frameFull(scene.layout, canvas),
      nodes: scene.layout.nodes.map((n) => ({ id: n.id, x: n.x, y: n.y })),
      lineIds: new Set(scene.network.lines.map((l) => l.id)),
      order: scene.network.lines.map((l) => l.id),
    };
  const sizes = new Map(scene.layout.nodes.map((n) => [n.id, { W: n.W, H: n.H }]));
  const block =
    commanded.subject === null
      ? null
      : (scene.layout.blocks.find((b) => b.id === commanded.subject) ?? null);
  const nodes = commanded.nodes.map(([id, x, y]) => ({ id, x, y }));
  return {
    camera: frameFocus({ subject: commanded.subject, nodes }, sizes, block, canvas),
    nodes,
    lineIds: new Set(commanded.lines),
    order: [...commanded.lines],
  };
};

/**
 * A view's zoom command and the camera it lands on, by the renderer's own arithmetic (`zoomAt`): the
 * commanded zoom (clamped to the view's range) about the commanded canvas point. Null = the view stays at fit.
 *
 * @param {View} view @param {'full' | 'focus'} kind @param {{ width: number, height: number }} canvas @param {Camera} fit
 * @returns {{ zoom: number, point: { x: number, y: number }, camera: Camera } | null}
 */
export const zoomOf = (view, kind, canvas, fit) => {
  if (view.zoom === undefined || view.at === undefined) return null;
  const zoom = Math.min(
    METRICS.maxZoom,
    Math.max(kind === 'full' ? fit.zoom : 1, view.zoom(fit.zoom)),
  );
  const point = view.at(canvas, fit, zoom);
  return {
    zoom,
    point,
    camera: {
      zoom,
      pan: {
        x: point.x - ((point.x - fit.pan.x) * zoom) / fit.zoom,
        y: point.y - ((point.y - fit.pan.y) * zoom) / fit.zoom,
      },
    },
  };
};

/** @typedef {{ forward: number[], reverse: number[], mirror?: boolean }} Fan */
/** @typedef {{ first: string, forward: string[], reverse: string[] }} Pair */

/**
 * R6's expectation for a view's lines at a camera, device px: each concept's screen point and dot radius,
 * the unordered pairs, each pair's options and its lines as placed under one. Unstyled: a pair's legal fans
 * (a reverse line's bend is its pair-frame offset, negated), searched only where a pair runs both ways.
 * Styled (k3st `## Gold`): `lines` in commanded order after the kind filter, a pair's k-th of n at U3's
 * k − (n − 1)/2 signed by the pair's layout order — or the whole fan mirrored, R6's one legal alternative,
 * never a style moved into another line's slot — each line's styled primitives at its own width (Y3). A whole-scene
 * style plant (k3st part 4b2b, `K3_SCENE_STYLE_CONTROLS`) replaces each patterned shaft by `phase-plants.mjs`' own:
 * `phase-clip` restarts the pattern where P enters the canvas (`size`, device px), `phase-zoom` runs it at the
 * camera's zoom; the strike and head stay.
 *
 * @param {{
 *   nodes: readonly { id: string, x: number, y: number }[],
 *   lines: readonly { id: string, source: string, target: string, kind: string, superseded: boolean }[],
 *   camera: Camera,
 *   dpr: number,
 *   style?: { lit: ReadonlySet<string>, rank: ReadonlyMap<string, number>, plant?: 'phase-clip' | 'phase-zoom' | null, size?: { width: number, height: number } } | null,
 * }} view
 */
export const expectScene = ({ nodes, lines, camera, dpr, style = null }) => {
  const positions = new Map(
    nodes.map((n) => [
      n.id,
      { x: n.x * camera.zoom + camera.pan.x, y: n.y * camera.zoom + camera.pan.y },
    ]),
  );
  const radius = (/** @type {string} */ id) =>
    (anchors.has(id) ? METRICS.anchorDot : METRICS.dot) / 2;
  const byId = new Map(lines.map((l) => [l.id, l]));
  /** @param {string} id @param {number} bend */
  const lineAt = (id, bend) => {
    const l = /** @type {(typeof lines)[number]} */ (byId.get(id));
    const lit = style?.lit.has(id) === true;
    const a = /** @type {{ x: number, y: number }} */ (positions.get(l.source));
    const b = /** @type {{ x: number, y: number }} */ (positions.get(l.target));
    const line = expectLine({
      a,
      b,
      radius: radius(l.target),
      bend,
      dpr,
      lineWidth: lit ? HIGHLIGHT_WIDTH : METRICS.lineWidth,
    });
    if (style === null) return { id, line, lit, prims: [line.stroke, line.head] };
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const axis = length > 0 ? { x: (b.x - a.x) / length, y: (b.y - a.y) / length } : { x: 1, y: 0 };
    const prims = styledPrimitives(line, { kind: l.kind, superseded: l.superseded, dpr, axis });
    const plant = style.plant ?? null;
    if (plant === null || l.kind === 'recommendation') return { id, line, lit, prims };
    const { stroke } = line;
    if (stroke.kind !== 'stroke' && stroke.kind !== 'curve')
      throw new TypeError(`k3st: a shaft is a stroke or a curve, not a ${stroke.kind}`);
    const p = { a: stroke.a, c: stroke.kind === 'curve' ? stroke.c : null, b: stroke.b };
    const starts =
      plant === 'phase-clip'
        ? restarts(p, plant, {
            dpr,
            ...(style.size === undefined ? {} : { canvas: style.size }),
          })
        : [0];
    const shaft = phasedShaft(
      p,
      /** @type {'implementation' | 'supporting'} */ (l.kind),
      stroke.h,
      dpr,
      starts,
      plant === 'phase-zoom' ? camera.zoom : 1,
    );
    // The strike's bars and the head stay: the polygons `styledPrimitives` adds after the shaft.
    const kept = prims.filter((q) => q.kind === 'polygon');
    return { id, line, lit, prims: [...shaft, ...kept] };
  };
  /** @param {Pair} p @param {Fan} fan */
  const placed = (p, fan) => [
    ...p.forward.map((id, i) => lineAt(id, fan.forward[i] ?? 0)),
    ...p.reverse.map((id, i) => lineAt(id, -(fan.reverse[i] ?? 0))),
  ];
  if (style === null) {
    /** @param {Pair} p @returns {Fan[]} */
    const optionsOf = (p) =>
      p.reverse.length === 0
        ? [legalFans(p.forward.length, 0)[0] ?? { forward: [], reverse: [] }]
        : legalFans(p.forward.length, p.reverse.length);
    return {
      positions,
      radius,
      pairs: pairsOf(lines),
      placed,
      optionsOf,
      searched: (/** @type {Pair} */ p) => p.reverse.length > 0,
    };
  }
  const rank = (/** @type {string} */ id) => {
    const r = style.rank.get(id);
    if (r === undefined) throw new Error(`k3st: concept ${id} has no layout rank`);
    return r;
  };
  /** U3's pairs: each pair's members in commanded order (`forward`), every bend absolute. @type {Map<string, Pair>} */
  const pairs = new Map();
  for (const l of lines) {
    const [s, t] = [rank(l.source), rank(l.target)];
    const key = s < t ? `${l.source}\u0000${l.target}` : `${l.target}\u0000${l.source}`;
    const p = pairs.get(key) ?? { first: '', forward: [], reverse: [] };
    p.forward.push(l.id);
    pairs.set(key, p);
  }
  /** @param {Pair} p @returns {Fan[]} */
  const optionsOf = (p) => {
    const n = p.forward.length;
    const u3 = p.forward.map((id, k) => {
      const l = /** @type {(typeof lines)[number]} */ (byId.get(id));
      return (k - (n - 1) / 2) * (rank(l.source) < rank(l.target) ? 1 : -1);
    });
    return n < 2
      ? [{ forward: u3, reverse: [], mirror: false }]
      : [
          { forward: u3, reverse: [], mirror: false },
          { forward: u3.map((b) => -b), reverse: [], mirror: true },
        ];
  };
  return {
    positions,
    radius,
    pairs,
    placed,
    optionsOf,
    searched: (/** @type {Pair} */ p) => p.forward.length > 1,
  };
};

/** How far camera `a` sits off `b`: the zoom relatively, the pan in CSS px. @param {Camera} a @param {Camera} b */
export const cameraGap = (a, b) =>
  Math.max(
    Math.abs(a.zoom - b.zoom) / b.zoom,
    Math.abs(a.pan.x - b.pan.x),
    Math.abs(a.pan.y - b.pan.y),
  );

/**
 * The order the fan assignments left standing are read in (k3u part 4, consultant-16 r2 F1): fewest metric
 * faults on the view's subject, then fewest kept misses, then fewest unresolved. A miss no gap decision
 * settles never outranks one that refutes (`g4d-appraisal.md` Q2: ambiguous coverage is inconclusive, never a
 * fail), so a legal fan the capture leaves undecided is never passed over for one it refutes.
 *
 * @param {{ metric: number, kept: number, unresolved: number }} a
 * @param {{ metric: number, kept: number, unresolved: number }} b
 */
export const fanRank = (a, b) =>
  a.metric - b.metric || a.kept - b.kept || a.unresolved - b.unresolved;

/**
 * The page at rest: no frame callback has drawn on a graph canvas for 300 ms — a redraw that follows
 * its input late belongs to the state captured — or 2 s have passed (an arm that redraws every frame).
 * k3u P6: which of the two it saw, `observed` or `capped`; a capped view is unresolved, and its equal
 * captures are sampled agreement only, since a periodic image can agree at the instants sampled.
 *
 * @param {import('playwright').Page} page
 * @returns {Promise<'observed' | 'capped'>}
 */
const rest = async (page) => {
  let paints = await page.evaluate(() => window.budget.paints());
  for (let waited = 0; waited < 2000; waited += 300) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const now = await page.evaluate(() => window.budget.paints());
    if (now === paints) return /** @type {const} */ ('observed');
    paints = now;
  }
  return /** @type {const} */ ('capped');
};

/**
 * A style or overlay change on the screen: two frames on, then 150 ms for the compositor.
 *
 * @param {import('playwright').Page} page
 */
const settleLabels = async (page) => {
  await page.evaluate(() => window.budget.settled());
  await new Promise((resolve) => setTimeout(resolve, 150));
};

/** k3st: whether the arm draws Y1–Y4, so a view's style steps run (`arms.mjs` `STYLED`). @param {SceneHarness} h */
const drawsStyles = (h) =>
  h.arm !== undefined && /** @type {readonly string[]} */ (STYLED).includes(h.arm);

/** k3st: whether a view commands a style step. @param {View} view */
export const styledView = (view) =>
  [...(view.pre ?? []), ...(view.then ?? [])].some(
    (step) => 'highlight' in step || 'kinds' in step,
  );

/** k3st Y4: the kinds the scene's lines carry, sorted — `kinds` of them all draws every line. @param {NetworkScene} scene */
export const sceneKinds = (scene) => [...new Set(scene.network.lines.map((l) => l.kind))].sort();

/**
 * k3st C5: what a style change at a fixed pose must leave as it was, read once the page rests — the camera the
 * arm reports, the label sheet and text calls (a one-surface arm's uploaded ones) — with the composite.
 *
 * @param {import('playwright').Page} page @param {{ x: number, y: number, width: number, height: number }} box
 */
const poseRead = async (page, box) => {
  const rested = await rest(page);
  const png = await page.screenshot({
    type: 'png',
    scale: 'device',
    clip: { x: box.x, y: box.y, width: box.width, height: box.height },
  });
  return { rest: rested, image: decodePng(png), ...(await poseState(page)) };
};

/** k3st C5: `poseRead`'s state, without its capture. @param {import('playwright').Page} page */
const poseState = async (page) => {
  const camera = await page.evaluate(() => window.budget.camera());
  const one = isOneSurface(await page.evaluate(() => window.budget.transfer()));
  const sheet = await page.evaluate(
    (o) => (o ? window.budget.uploadedSheet() : window.budget.sheet()),
    one,
  );
  const calls = await page.evaluate(
    (o) => (o ? window.budget.uploadedCalls() : window.budget.labelCalls()),
    one,
  );
  return {
    camera: camera === null ? null : { zoom: camera.zoom, pan: { ...camera.pan } },
    sheet:
      sheet === null
        ? null
        : { width: sheet.width, height: sheet.height, rgba: Buffer.from(sheet.data, 'base64') },
    calls,
  };
};

/** Pixels whose RGBA differ between two images; Infinity when either is missing or their sizes differ. @param {{ width: number, height: number, rgba: ArrayLike<number> } | null} a @param {{ width: number, height: number, rgba: ArrayLike<number> } | null} b */
const differing = (a, b) => {
  if (a === null || b === null || a.width !== b.width || a.height !== b.height) return Infinity;
  let n = 0;
  for (let i = 0; i < a.width * a.height; i++)
    for (let c = 0; c < 4; c++)
      if (a.rgba[4 * i + c] !== b.rgba[4 * i + c]) {
        n += 1;
        break;
      }
  return n;
};

/**
 * k3st C5 (consultant-32 r2): a style change at a fixed pose against the frame before it — the reported camera,
 * the label sheet and text calls, and every dot's interior (pixel centres within r − 1.5 device px of its centre,
 * where no line shows: dots draw over every line) — each unchanged. An arm with no label sheet apart from its
 * geometry reads `sheet: 'none'` (unmeasured), never a change.
 *
 * @param {{ camera: Camera | null, sheet: { width: number, height: number, rgba: ArrayLike<number> } | null, calls: unknown, image: { width: number, height: number, rgba: ArrayLike<number> } }} before
 * @param {{ camera: Camera | null, sheet: { width: number, height: number, rgba: ArrayLike<number> } | null, calls: unknown, image: { width: number, height: number, rgba: ArrayLike<number> } }} after
 * @param {readonly { c: { x: number, y: number }, r: number }[]} dots  device px
 * @returns {{ faults: string[], dots: number, sheet: 'equal' | 'none' | 'changed', calls: 'equal' | 'changed' }}
 */
export const fixedPose = (before, after, dots) => {
  /** @type {string[]} */
  const faults = [];
  if (before.camera === null || after.camera === null)
    faults.push('fixed pose: the arm reports no camera');
  else if (cameraGap(before.camera, after.camera) > 1e-9)
    faults.push(
      `fixed pose: the camera moved by ${cameraGap(before.camera, after.camera).toExponential(2)} across a style change`,
    );
  const none = before.sheet === null && after.sheet === null;
  const sheet = none ? 0 : differing(before.sheet, after.sheet);
  if (sheet > 0)
    faults.push(
      sheet === Infinity
        ? 'fixed pose: the label sheet appeared, vanished or changed size across a style change'
        : `fixed pose: ${String(sheet)} label sheet px changed across a style change`,
    );
  const calls = JSON.stringify(before.calls) === JSON.stringify(after.calls);
  if (!calls) faults.push('fixed pose: the label text calls changed across a style change');
  const { width, height } = after.image;
  const sized = before.image.width === width && before.image.height === height;
  let read = 0;
  let changed = sized ? 0 : Infinity;
  for (const d of sized ? dots : []) {
    const inner = d.r - 1.5;
    if (inner <= 0) continue;
    for (let y = Math.max(0, Math.floor(d.c.y - inner)); y < Math.min(height, d.c.y + inner); y++)
      for (
        let x = Math.max(0, Math.floor(d.c.x - inner));
        x < Math.min(width, d.c.x + inner);
        x++
      ) {
        if (Math.hypot(x + 0.5 - d.c.x, y + 0.5 - d.c.y) > inner) continue;
        read += 1;
        const i = 4 * (y * width + x);
        for (let c = 0; c < 4; c++)
          if (before.image.rgba[i + c] !== after.image.rgba[i + c]) {
            changed += 1;
            break;
          }
      }
  }
  if (changed > 0)
    faults.push(`fixed pose: ${String(changed)} dot px changed across a style change`);
  return {
    faults,
    dots: read,
    sheet: none ? 'none' : sheet > 0 ? 'changed' : 'equal',
    calls: calls ? 'equal' : 'changed',
  };
};

/**
 * Command one view — show (after `before`), resize, at most one zoom about a point, then its touch
 * script — and predict its camera from what the page commanded and from the pointer events the page
 * logged as delivered (`gestureCamera`), never from the arm's report. A script whose last points are
 * not the pointers the log leaves down refuses. `release` lifts the pointers a held view leaves down
 * and restores a resized host. With `film`, `response` is the first frame the page drew on a graph
 * canvas once the script's last move had arrived (null: none within half a second), with the premises
 * unmet at that draw.
 *
 * @param {SceneHarness} h @param {NetworkScene} scene @param {View} view @param {boolean} [film]
 */
const command = async (h, scene, view, film = false) => {
  const { page } = h;
  const styles = drawsStyles(h);
  const every = sceneKinds(scene);
  if (styles) {
    // k3st Y4: `kinds` holds across `show`, so a filter an earlier view left would grade this one on its subset.
    const was = await page.evaluate(() => window.budget.style());
    if (was.kinds !== null && every.some((kind) => !was.kinds?.includes(kind)))
      h.refuse(`input: a kinds filter an earlier view left (${was.kinds.join(', ') || 'none'})`);
  }
  /**
   * One style step through the page, its draw awaited; `filmed` starts the response film in the same task, so the
   * film's first frame is the first drawn after the step.
   *
   * @param {StyleStep} step @param {boolean} [filmed]
   */
  const styleStep = async (step, filmed = false) => {
    const before = await page.evaluate(([s, f]) => {
      if (f) window.budget.film(true);
      return 'kinds' in s ? window.budget.kinds(s.kinds) : window.budget.highlight(s.highlight);
    }, /** @type {[StyleStep, boolean]} */ ([step, filmed]));
    // Y4: `kinds` reaches the full view alone — on a focus view an adapter has nothing to draw, so none is awaited.
    if ('kinds' in step && commanded?.kind !== 'full')
      await page.evaluate(() => window.budget.settled());
    else await page.waitForFunction((n) => window.budget.drawMarks() > n, before);
  };
  if (view.before !== undefined)
    await h.drawn(await page.evaluate((key) => window.budget.showFocus(key), view.before.focus));
  const gen =
    view.show === 'full'
      ? await page.evaluate(() => window.budget.showReal())
      : await page.evaluate((key) => window.budget.showFocus(key), view.show.focus);
  await h.drawn(gen);
  /** A host size change refits the view; the draw that follows is awaited. @param {[number | null, number | null]} size */
  const resize = async (size) => {
    const before = await page.evaluate(() => window.budget.drawMarks());
    await page.evaluate(([w, hh]) => window.budget.resize(w, hh), size);
    await page.waitForFunction((n) => window.budget.drawMarks() > n, before);
  };
  if (view.resize !== undefined) {
    const was = await page.evaluate(() => window.budget.hostBox());
    const next = view.resize({ width: was.width, height: was.height });
    await resize([next.width, next.height]);
  }
  const box = await page.evaluate(() => window.budget.hostBox());
  const canvas = { width: box.width, height: box.height };
  let commanded = await page.evaluate(() => window.budget.view());
  if (commanded === null) h.refuse('content: the page commanded no view');
  let model = viewModel(scene, commanded, canvas);
  let camera = model.camera;
  const zoomed = zoomOf(view, commanded.kind, canvas, camera);
  if (zoomed !== null) {
    const before = await page.evaluate(
      ([z, x, y]) => window.budget.zoomTo(z, x, y),
      /** @type {[number, number, number]} */ ([zoomed.zoom, zoomed.point.x, zoomed.point.y]),
    );
    await page.waitForFunction((n) => window.budget.drawMarks() > n, before);
    camera = zoomed.camera;
  }
  if (styles) for (const step of view.pre ?? []) await styleStep(step);
  const then = view.then ?? [];
  let held = false;
  /** @type {{ width: number, height: number, data: string, premises: string[], transfer: { canvases: { kind: '2d' | 'webgl' | 'other', visible: boolean }[] } | null, geometry: { width: number, height: number, data: string } | null, sheet: { width: number, height: number, data: string } | null, calls: import('./k3-labels.mjs').TextCall[] | null } | null | undefined} */
  let response;
  /** The film's first frame once the page's pointer log holds `moves` events (half a second at most). @param {number} moves */
  const filmed = async (moves) => {
    // How soon a frame follows its input is a budget's question (B2), not this one's: half a second.
    await page
      .waitForFunction((n) => window.budget.filmedAt(n), moves, { timeout: 500 })
      .catch(() => undefined);
    response = await page.evaluate((n) => window.budget.filmed(n), moves);
    await page.evaluate((on) => window.budget.film(on), false);
  };
  const touch = h.touch;
  if (view.touch !== undefined) {
    if (touch === undefined) h.refuse('input: the harness delivers no touch');
    /** @type {TouchStep[]} */
    let steps = [];
    try {
      steps = fingerSteps(view.touch(canvas, camera));
    } catch (cause) {
      h.refuse(`input: ${cause instanceof Error ? cause.message : String(cause)}`);
    }
    await page.evaluate((reset) => window.budget.pointerLog(reset), true);
    // The film runs over the script's last move alone (a closing lift is no move), unless a step follows it.
    let last = -1;
    for (const [i, step] of steps.entries()) if (step.type !== 'touchEnd') last = i;
    for (const [i, step] of steps.entries()) {
      const filming = film && i === last && then.length === 0;
      if (filming) await page.evaluate((on) => window.budget.film(on), true);
      await touch(
        step.type,
        step.points.map((p) => ({ id: p.id, x: box.x + p.x, y: box.y + p.y })),
      );
      // Each step is drawn before the next is sent: no two steps reach the page as one event.
      await page.evaluate(() => window.budget.settled());
      // k3u P5: each step checked as it lands, the pointers left down at its points — a step lost between
      // moves can still end on the script's last points.
      const sent = await page.evaluate((reset) => window.budget.pointerLog(reset), false);
      if (!downAt(sent, step.type === 'touchEnd' ? [] : step.points))
        h.refuse(`input: step ${String(i)} was not delivered as commanded`);
      if (filming) await filmed(sent.length);
    }
    const log = await page.evaluate((reset) => window.budget.pointerLog(reset), false);
    const want = steps.at(-1)?.points ?? [];
    camera = gestureCamera(
      camera,
      commanded.kind === 'full'
        ? { minZoom: model.camera.zoom, maxZoom: METRICS.maxZoom }
        : { minZoom: 1, maxZoom: 1 },
      log,
    );
    held = want.length > 0;
  }
  // k3st: the steps after the touch script. A `show` re-poses the view; the last style step is read against the
  // frame before it (C5: the camera, dots and labels a style change at a fixed pose leaves as they were) and,
  // filmed, against the first frame drawn after it.
  /** @type {Awaited<ReturnType<typeof poseRead>> | null} */
  let prior = null;
  for (const [i, step] of then.entries()) {
    if ('show' in step) {
      const shown = step.show;
      await h.drawn(
        shown === 'full'
          ? await page.evaluate(() => window.budget.showReal())
          : await page.evaluate((key) => window.budget.showFocus(key), shown.focus),
      );
      commanded = await page.evaluate(() => window.budget.view());
      if (commanded === null) h.refuse('content: the page commanded no view');
      model = viewModel(scene, commanded, canvas);
      camera = model.camera;
      continue;
    }
    if (!styles) continue;
    const last = i === then.length - 1;
    if (last) prior = await poseRead(page, box);
    await styleStep(step, film && last);
    if (film && last)
      await filmed((await page.evaluate(() => window.budget.pointerLog(false))).length);
  }
  const rested = await rest(page);
  const release = async () => {
    if (held && touch !== undefined) {
      await touch('touchEnd', []);
      await page.evaluate(() => window.budget.settled());
    }
    if (view.resize !== undefined) await resize([null, null]);
    // k3st Y4: every kind drawn again, so no filter carries into the next view.
    if (styles && [...(view.pre ?? []), ...then].some((step) => 'kinds' in step))
      await styleStep({ kinds: every });
  };
  return {
    box,
    canvas,
    commanded,
    camera,
    // k3st part 4b: the view's fit, where `kind-refit` leaves the camera.
    fit: model.camera,
    nodes: model.nodes,
    lineIds: model.lineIds,
    order: model.order,
    release,
    response,
    prior,
    rest: rested,
  };
};

/**
 * The reference label sheet of one view: the Canvas 2D renderer in `labels-only` mode (`arm-faults.ts`)
 * draws the labels alone on its transparent canvas; its backing is the sheet, its recorded text calls
 * the reference calls (K3c).
 *
 * @param {SceneHarness} h @param {NetworkScene} scene @param {View} view
 */
export const sheetOf = async (h, scene, view) => {
  const { box, camera, release, rest: rested } = await command(h, scene, view);
  // k3u P6: a reference that never rested is no reference for any view graded against it.
  if (rested === 'capped') h.refuse('input: the reference sheet never came to rest');
  // The sheet stands for the predicted camera: a reference renderer anywhere else is no reference.
  const reported = await h.page.evaluate(() => window.budget.camera());
  if (reported === null || cameraGap(reported, camera) > 1e-6)
    h.refuse('input: the reference renderer sits off the predicted camera');
  const backing = await h.page.evaluate(() => window.budget.backing());
  if (backing === null) h.refuse('input: the labels-only arm holds no single 2D backing');
  const rgba = Buffer.from(backing, 'base64');
  // Kept beside the captures (raw RGBA): a saved view replays through `sceneCase` with its sheet.
  h.save(view.key, rgba, 'sheet.rgba');
  const calls = await h.page.evaluate(() => window.budget.labelCalls());
  await release();
  return {
    width: Math.round(box.width * h.dpr),
    height: Math.round(box.height * h.dpr),
    rgba,
    calls,
    camera,
  };
};

/**
 * One view's settled capture alone, ungraded: the Canvas 2D reference's bytes a candidate's are measured against, whose
 * own reading is that arm's run.
 *
 * @param {SceneHarness} h @param {NetworkScene} scene @param {View} view
 */
export const captureOf = async (h, scene, view) => {
  const { box, release } = await command(h, scene, view);
  const clip = { x: box.x, y: box.y, width: box.width, height: box.height };
  const image = decodePng(await h.page.screenshot({ type: 'png', scale: 'device', clip }));
  await release();
  return image;
};

/**
 * One whole-scene view through the arm: command it, predict its camera, capture the composite twice
 * (A/A), and grade the geometry against R6's expectation. A mixed-direction pair's slots are R6's to
 * leave open: `pinned` holds the fans the capture's solids have refuted at no camera of the cell so far
 * (none left is a fault), and each view is read under the one of them it fits best.
 *
 * @param {SceneHarness} h
 * @param {NetworkScene} scene
 * @param {View} view
 * @param {ReturnType<typeof subjects>} named
 * @param {{
 *   sheet: { width: number, height: number, rgba: ArrayLike<number>, camera?: Camera } | null,
 *   pinned: Map<string, Set<string>>,
 *   legacy?: { width: number, height: number, rgba: ArrayLike<number> } | null,
 *   labels?: { calls: readonly import('./k3-labels.mjs').TextCall[] } | null,
 * }} at  `legacy` = the Canvas 2D reference's capture of this view (compatibility, measured apart)
 */
export const sceneCase = async (
  h,
  scene,
  view,
  named,
  { sheet, pinned, legacy = null, labels = null },
) => {
  const { page, dpr } = h;
  const {
    box,
    camera,
    fit,
    nodes,
    lineIds,
    order,
    commanded,
    release,
    response,
    prior,
    rest: commandRest,
  } = await command(h, scene, view, true);
  // k3st: a frame never at rest before its last style step leaves that step's comparison unresolved.
  const rested = prior?.rest === 'capped' ? 'capped' : commandRest;
  // k3st C5: a styled view ending on a style step is read against the frame before it, or not graded at all.
  const ending = view.then?.at(-1);
  if (drawsStyles(h) && ending !== undefined && !('show' in ending) && prior === null)
    h.refuse('input: no frame was read before the last style step');
  // Each page predicts from its own delivered log: a sheet read elsewhere is no reference for this view.
  const apart = sheet?.camera === undefined ? 0 : cameraGap(sheet.camera, camera);
  if (apart > 1e-6)
    h.refuse(
      `input: the reference sheet was read at another camera (${view.key}, ${apart.toExponential(2)} apart)`,
    );

  const reported = await page.evaluate(() => window.budget.camera());
  if (reported === null) h.refuse('content: the arm reports no camera');
  const cameraOff = cameraGap(reported, camera);
  const clip = { x: box.x, y: box.y, width: box.width, height: box.height };
  const capture = () => page.screenshot({ type: 'png', scale: 'device', clip });
  // k3s (scientist-11 A1): the layer set the arm declares, read off the census at rest and in motion.
  const declared =
    h.arm === undefined
      ? undefined
      : /** @type {Record<string, string | undefined>} */ (FIDELITY_TOPOLOGY)[h.arm];
  if (h.arm !== undefined && declared === undefined)
    h.refuse(`input: arm ${h.arm} declares no fidelity topology`);
  // k3s (scientist-11 A3): the settled reads belong to one drawn frame — its callback before the capture
  // must still be the last drawn once the record's sheet, calls and G are read.
  const epoch = () =>
    page.evaluate(() => {
      const t = window.budget.transfer();
      return t === null ? null : `${String(t.callback)}:${String(t.writes)}`;
    });
  const before = await epoch();
  const png = await capture();
  h.save(view.key, png);
  const composite = decodePng(png);
  // k3st: the styles the page commanded and the fixed-pose state, read with the capture — before `release`
  // restores every kind.
  const styled = drawsStyles(h);
  const commandedStyle = styled ? await page.evaluate(() => window.budget.style()) : null;
  const poseNow = prior === null ? null : { ...(await poseState(page)), image: composite };
  // A/A: the settled frame captured again must read the same bytes.
  const again = decodePng(await capture());
  let repeat = 0;
  for (let i = 0; i < composite.rgba.length; i++)
    if (again.rgba[i] !== composite.rgba[i]) repeat += 1;
  // K3d, Q3: the frame drawn at the last pointer move must be the frame captured — a cheaper frame in
  // motion, replaced once the input rests, passes every reading of the capture and shows here alone.
  /** @type {string[]} */
  const gestureFaults = [];
  /** @type {{ differ: number, over: number, worst: number } | null} */
  let responseRead = null;
  if (response === null) gestureFaults.push('gesture: no frame drawn after the last pointer move');
  else if (response !== undefined) {
    const read = responseFaults(composite, {
      width: response.width,
      height: response.height,
      rgba: Buffer.from(response.data, 'base64'),
    });
    gestureFaults.push(...read.faults);
    // k3s: a one-surface response frame carries its own callback's label transfer; every frame its census.
    if (response.transfer !== null && response.transfer !== undefined)
      gestureFaults.push(...transferFaults(response.transfer, 'labels transfer in motion'));
    if (declared !== undefined)
      gestureFaults.push(
        ...topologyFaults(declared, response.transfer?.canvases ?? null, 'topology in motion'),
      );
    responseRead = { differ: read.differ, over: read.over, worst: read.worst };
  }
  // K3c: a two-layer arm's labels are graded apart — its sheet and its text calls against the
  // reference's, its composite against a native overlay of the reference sheet on its own geometry —
  // and its geometry is then read with the label layer hidden, so no label ink exempts a pixel of it.
  /** @type {string[]} */
  const labelFaults = [];
  /** @type {{ separable: boolean, sheet: string[], calls: string[], composite: { differ: number, over: number, worst: number } | null, transfer?: string[], geometry?: string[] } | null} */
  let labelRead = null;
  let image = composite;
  let inked = sheet;
  // k3s (`.agent/contracts/k3s.md`): a host that shows one canvas, WebGL, composites its labels inside it.
  // Its sheet and calls are those of the upload its last drawn callback composited; its geometry is G, that
  // canvas copied just before the composite drew, which must equal the screen wherever the reference sheet
  // is transparent; its composite is read against native overlays of G and the reference sheet.
  const transfer = await page.evaluate(() => window.budget.transfer());
  const topologyOff =
    declared === undefined ? [] : topologyFaults(declared, transfer?.canvases ?? null);
  /** @type {{ width: number, height: number, rgba: ArrayLike<number> } | null} */
  let settledG = null;
  if (labels !== null && isOneSurface(transfer)) {
    if (sheet === null) h.refuse('input: a label check without its reference sheet');
    const own = await page.evaluate(() => window.budget.uploadedSheet());
    const sheetOff = sheetFaults(
      own === null
        ? null
        : { width: own.width, height: own.height, rgba: Buffer.from(own.data, 'base64') },
      sheet,
    );
    const callsOff = callFaults(
      await page.evaluate(() => window.budget.uploadedCalls()),
      labels.calls,
    );
    const transferOff = transferFaults(transfer);
    const tap = await page.evaluate(() => window.budget.geometryTap());
    const tapped =
      tap === null
        ? null
        : { width: tap.width, height: tap.height, rgba: Buffer.from(tap.data, 'base64') };
    const geometryOff = tapFaults(composite, tapped, sheet);
    labelFaults.push(...sheetOff, ...callsOff, ...transferOff, ...geometryOff);
    settledG = tapped;
    const after = await epoch();
    if (after !== before)
      labelFaults.push(
        `labels transfer: the frame changed between the capture and its reads (callback:writes ${String(before)} → ${String(after)})`,
      );
    // k3s (scientist-11 A3): the response frame's own sheet, calls and G, graded as the settled frame's are,
    // and its G against the settled G, so geometry hidden under opaque ink in motion still shows.
    if (response !== null && response !== undefined && isOneSurface(response.transfer)) {
      /** @param {{ width: number, height: number, data: string } | null} p */
      const decoded = (p) =>
        p === null
          ? null
          : { width: p.width, height: p.height, rgba: Buffer.from(p.data, 'base64') };
      const moving = decoded(response.geometry);
      labelFaults.push(
        ...inMotion(sheetFaults(decoded(response.sheet), sheet)),
        ...inMotion(callFaults(response.calls ?? [], labels.calls)),
        ...inMotion(
          tapFaults(
            {
              width: response.width,
              height: response.height,
              rgba: Buffer.from(response.data, 'base64'),
            },
            moving,
            sheet,
          ),
        ),
        ...geometryMotionFaults(moving, tapped),
      );
    }
    let overlaid = null;
    if (tap !== null && tapped !== null) {
      h.save(view.key, tapped.rgba, 'geometry.rgba');
      image = tapped;
      inked = null;
      await page.evaluate(
        ([data, w, hh]) => window.budget.overlayGeometry(data, w, hh),
        /** @type {[string | null, number, number]} */ ([tap.data, tap.width, tap.height]),
      );
      await page.evaluate(
        ([data, w, hh]) => window.budget.overlay(data, w, hh),
        /** @type {[string | null, number, number]} */ ([
          Buffer.from(Uint8Array.from(sheet.rgba)).toString('base64'),
          sheet.width,
          sheet.height,
        ]),
      );
      await settleLabels(page);
      const laid = compositeFaults(composite, decodePng(await capture()));
      await page.evaluate(
        ([data, w, hh]) => window.budget.overlay(data, w, hh),
        /** @type {[string | null, number, number]} */ ([null, 0, 0]),
      );
      await page.evaluate(
        ([data, w, hh]) => window.budget.overlayGeometry(data, w, hh),
        /** @type {[string | null, number, number]} */ ([null, 0, 0]),
      );
      await settleLabels(page);
      labelFaults.push(...laid.faults);
      overlaid = { differ: laid.differ, over: laid.over, worst: laid.worst };
    }
    labelRead = {
      separable: tapped !== null,
      sheet: sheetOff,
      calls: callsOff,
      composite: overlaid,
      transfer: transferOff,
      geometry: geometryOff,
    };
  } else if (labels !== null) {
    if (sheet === null) h.refuse('input: a label check without its reference sheet');
    const own = await page.evaluate(() => window.budget.sheet());
    const sheetOff = sheetFaults(
      own === null
        ? null
        : { width: own.width, height: own.height, rgba: Buffer.from(own.data, 'base64') },
      sheet,
    );
    const callsOff = callFaults(
      await page.evaluate(() => window.budget.labelCalls()),
      labels.calls,
    );
    labelFaults.push(...sheetOff, ...callsOff);
    const settle = () => settleLabels(page);
    const separable = await page.evaluate((on) => window.budget.hideLabels(on), true);
    let overlaid = null;
    if (!separable)
      labelFaults.push('labels: the arm holds no label layer to hide apart from its geometry');
    else {
      await settle();
      const bare = await capture();
      h.save(view.key, bare, 'geometry.png');
      image = decodePng(bare);
      inked = null;
      await page.evaluate(
        ([data, w, hh]) => window.budget.overlay(data, w, hh),
        /** @type {[string | null, number, number]} */ ([
          Buffer.from(Uint8Array.from(sheet.rgba)).toString('base64'),
          sheet.width,
          sheet.height,
        ]),
      );
      await settle();
      const laid = compositeFaults(composite, decodePng(await capture()));
      await page.evaluate(
        ([data, w, hh]) => window.budget.overlay(data, w, hh),
        /** @type {[string | null, number, number]} */ ([null, 0, 0]),
      );
      await page.evaluate((on) => window.budget.hideLabels(on), false);
      await settle();
      labelFaults.push(...laid.faults);
      overlaid = { differ: laid.differ, over: laid.over, worst: laid.worst };
    }
    labelRead = { separable, sheet: sheetOff, calls: callsOff, composite: overlaid };
  }
  // g4i W4's premises, read while the view's state is held: a layer at another resolution or on a path
  // of its own while pointers are down (a preview) shows here, whatever the settled page holds.
  /** @type {unknown} */
  const unmet = await page.evaluate(() =>
    /** @type {Window & { __budgetPremises: () => string[] }} */ (
      /** @type {unknown} */ (window)
    ).__budgetPremises(),
  );
  if (!Array.isArray(unmet)) h.refuse('input: the page reports no premises');
  const premises = unmet.map(String);
  // k3s (scientist-11 A4): where the `hidden` plant landed in G, so its control credits that pixel alone.
  const at = await page.evaluate(
    () =>
      /** @type {Window & { __k3sPlant?: { x: number, y: number } | null }} */ (
        /** @type {unknown} */ (window)
      ).__k3sPlant ?? null,
  );
  const plant =
    at === null || settledG === null
      ? null
      : { x: at.x, y: at.y, key: at.y * settledG.width + at.x };
  await release();
  const edge = h.gold('--graph-edge');
  const surface = h.gold('--surface-sunken');
  const filled = new Map(scene.network.classes.map((c) => [c.id, c.filled]));
  const classOf = new Map(scene.network.concepts.map((c) => [c.id, c.class]));
  /** @type {Map<string, number[]>} */
  const fills = new Map();
  const fillOf = (/** @type {string} */ id) => {
    const cls = classOf.get(id) ?? null;
    const name = cls !== null && filled.get(cls) === true ? `--concept-${cls}` : '--concept-other';
    if (!fills.has(name)) fills.set(name, h.gold(name));
    return name;
  };
  // k3st: an arm drawing Y1–Y4 is graded against the styled gold, under the styles the page commanded (Y3
  // highlight, Y4 kinds on the full view alone), its lines in commanded order (U3).
  const sceneLines = new Map(scene.network.lines.map((l) => [l.id, l]));
  const shownKinds = commandedStyle?.kinds ?? null;
  const lines = styled
    ? order
        .map((id) => /** @type {(typeof scene.network.lines)[number]} */ (sceneLines.get(id)))
        .filter(
          (l) => commanded.kind !== 'full' || shownKinds === null || shownKinds.includes(l.kind),
        )
    : scene.network.lines.filter((l) => lineIds.has(l.id));
  const { positions, radius, pairs, placed, optionsOf, searched } = expectScene({
    nodes,
    lines,
    camera,
    dpr,
    style: styled
      ? {
          lit: new Set(commandedStyle?.highlight ?? []),
          rank: new Map(scene.layout.nodes.map((n, i) => [n.id, i])),
        }
      : null,
  });
  /** @type {{ id: string, c: { x: number, y: number }, r: number, fill: string }[]} */
  const dots = [];
  for (const n of nodes) {
    const p = /** @type {{ x: number, y: number }} */ (positions.get(n.id));
    dots.push({
      id: n.id,
      c: { x: p.x * dpr, y: p.y * dpr },
      r: radius(n.id) * dpr,
      fill: fillOf(n.id),
    });
  }
  // k3st C5: a style change at a fixed pose leaves the camera, the labels and every dot as they were.
  const pose = prior === null || poseNow === null ? null : fixedPose(prior, poseNow, dots);
  const poseFaults = pose?.faults ?? [];
  const disks = dots.map((d) => /** @type {Primitive} */ ({ kind: 'disk', c: d.c, r: d.r }));
  /** @type {Fan} */
  const NONE = { forward: [], reverse: [] };
  const { mask: exempt, overlaps } = exemptOf(inked, image, dots);
  const dotGroups = [...fills.keys()].map((name) => ({
    name: `dots ${name.slice(2)}`,
    colour: /** @type {number[]} */ (fills.get(name)),
    prims: /** @type {Primitive[]} */ (
      dots.filter((d) => d.fill === name).map((d) => ({ kind: 'disk', c: d.c, r: d.r }))
    ),
  }));
  /** @type {Map<string, Fan>} */
  const choice = new Map();
  /** Each pair's lines as placed under its chosen fan. @type {Map<string, ReturnType<typeof placed>>} */
  const drawnPairs = new Map();
  /** @param {string} key @param {Pair} p @param {Fan} fan */
  const choose = (key, p, fan) => {
    choice.set(key, fan);
    drawnPairs.set(key, placed(p, fan));
  };
  for (const [key, p] of pairs) choose(key, p, optionsOf(p)[0] ?? NONE);
  /**
   * The line groups a placement paints: one `edge` group, or (styled) `edge` then `highlight`.
   *
   * @param {readonly { lit: boolean, prims: Primitive[] }[]} placedLines
   */
  const lineLayers = (placedLines) =>
    styled
      ? lineGroups(
          placedLines.map((x) => ({ prims: x.prims, highlighted: x.lit })),
          { edge, highlight: h.gold('--graph-highlight') },
        )
      : [{ name: 'edge', colour: edge, prims: placedLines.flatMap((x) => x.prims) }];
  const geometry = () => {
    const placedAll = [...drawnPairs.values()].flat();
    return { placedAll, prims: placedAll.flatMap((x) => x.prims) };
  };
  /** The lines of the view's named subject, null when it names none. */
  const subjectIds = view.subject === undefined ? null : new Set(named[view.subject].lines);
  /**
   * The named in-situ subject under the pairs as they stand: slabs on every measurable stretch of its
   * lines, and the head union's mass at each distinct tip whose window lies on the image.
   */
  const subjectRead = () => {
    /** @type {string[]} */
    const found = [];
    /** @type {{ x: number, y: number }[]} */
    let tips = [];
    let measured = 0;
    let solid = 0;
    if (view.subject === undefined || subjectIds === null)
      return { faults: found, measured, solid, tips };
    const subject = view.subject;
    const { placedAll, prims } = geometry();
    const own = placedAll.filter((x) => subjectIds.has(x.id));
    const others = [
      ...placedAll.filter((x) => !subjectIds.has(x.id)).flatMap((x) => x.prims),
      ...disks,
    ];
    for (const [i, x] of own.entries()) {
      // k3st tier W: a dashed or dotted line has no solid stroke to slab; its pieces are tier I's.
      if (styled && sceneLines.get(x.id)?.kind !== 'recommendation') continue;
      solid += 1;
      const metrics = curveSlabs(
        image,
        { x: 0, y: 0 },
        x.line.stroke,
        [
          ...others,
          ...own.filter((_, j) => j !== i).flatMap((y) => y.prims),
          ...x.prims.filter((p) => p !== x.line.stroke),
        ],
        {
          from: (METRICS.anchorDot / 2 + 3) * dpr,
          to: lengthOf(x.line.stroke) - (R6.arrowLength + 3) * dpr,
          slab: 8 * dpr,
          fg: edge,
          bg: surface,
          exempt,
        },
      );
      for (const [k, m] of metrics.entries()) {
        if (!m.measured) continue;
        measured += 1;
        if (m.width > BOUNDS.width)
          found.push(
            `${subject} line ${String(i)} slab ${String(k)} width off ${m.width.toFixed(3)} px`,
          );
        if (m.centre > BOUNDS.centre)
          found.push(
            `${subject} line ${String(i)} slab ${String(k)} centre off ${m.centre.toFixed(3)} px`,
          );
      }
    }
    const window = (R6.arrowLength + 3) * dpr;
    tips = [
      ...new Map(
        own.map((x) => [`${String(x.line.tip.x)},${String(x.line.tip.y)}`, x.line.tip]),
      ).values(),
    ].filter(
      (tip) =>
        tip.x - window >= 0 &&
        tip.y - window >= 0 &&
        tip.x + window <= image.width &&
        tip.y + window <= image.height,
    );
    for (const tip of tips) {
      const m = massOf(
        image,
        { x: 0, y: 0 },
        {
          window: (x, y) =>
            Math.hypot(x - tip.x, y - tip.y) <= window &&
            exempt[Math.floor(y) * image.width + Math.floor(x)] !== 1,
          box: {
            left: tip.x - window,
            right: tip.x + window,
            top: tip.y - window,
            bottom: tip.y + window,
          },
          gold: prims,
          exclude: disks,
          fg: edge,
          bg: surface,
        },
      );
      found.push(...massFaults(`${subject} tip`, m));
    }
    return { faults: found, measured, solid, tips };
  };
  /** Each mixed pair on the image → the fan it is read under. @type {Map<string, string>} */
  const fans = new Map();
  /** @type {string | null} */
  let subjectFan = null;
  /** @type {string[]} */
  const faults = [];
  // Mixed pairs: R6 leaves their slots open, so the capture picks among the legal fans, each read on
  // the pair's own box with every other pair as it stands. A fan falls only to one the capture favours
  // on the pixels where the two differ in their solids (`standing`): near a pair's ends two fans'
  // golds lie within the band of each other, and no pixel there may decide between them.
  const solidColours = [
    surface,
    edge,
    ...(styled ? [h.gold('--graph-highlight')] : []),
    ...dotGroups.map((g) => g.colour),
  ];
  /** The whole image's expectation under the fans chosen so far: a pair's options part from it near its own lines alone. */
  const wholeSolids = () =>
    solidsOf(image.width, image.height, { x: 0, y: 0 }, [
      ...lineLayers(geometry().placedAll),
      ...dotGroups,
    ]);
  /** @type {Int16Array | null} */
  let whole = null;
  /** @type {WeakMap<Primitive, ReturnType<typeof bounds>>} */
  const boxes = new WeakMap();
  /** @param {Primitive} prim */
  const boxOf = (prim) => {
    let box = boxes.get(prim);
    if (box === undefined) {
      box = bounds(prim);
      boxes.set(prim, box);
    }
    return box;
  };
  for (const [key, p] of pairs) {
    if (!searched(p)) continue;
    const options = optionsOf(p);
    const reachOf = options.flatMap((fan) =>
      placed(p, fan).flatMap((x) =>
        x.prims.flatMap((prim) => {
          const b = bounds(prim);
          return [
            { x: b.left, y: b.top },
            { x: b.right, y: b.bottom },
          ];
        }),
      ),
    );
    const left = Math.max(0, Math.floor(Math.min(...reachOf.map((q) => q.x)) - 6));
    const right = Math.min(image.width, Math.ceil(Math.max(...reachOf.map((q) => q.x)) + 6));
    const top = Math.max(0, Math.floor(Math.min(...reachOf.map((q) => q.y)) - 6));
    const bottom = Math.min(image.height, Math.ceil(Math.max(...reachOf.map((q) => q.y)) + 6));
    // Off the image the pair shows nothing: every assignment stands.
    if (right <= left || bottom <= top) continue;
    /** @param {Primitive} prim */
    const hits = (prim) => {
      const b = boxOf(prim);
      return (
        b.right >= left - 2 && b.left <= right + 2 && b.bottom >= top - 2 && b.top <= bottom + 2
      );
    };
    const local = {
      width: right - left,
      height: bottom - top,
      rgba: new Uint8Array((right - left) * (bottom - top) * 4),
    };
    const localExempt = new Uint8Array(local.width * local.height);
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right; x++) {
        const from = 4 * (y * image.width + x);
        const to = 4 * ((y - top) * local.width + (x - left));
        for (let c = 0; c < 4; c++) local.rgba[to + c] = image.rgba[from + c] ?? 0;
        localExempt[(y - top) * local.width + (x - left)] = exempt[y * image.width + x] ?? 0;
      }
    const rest = [...drawnPairs]
      .filter(([other]) => other !== key)
      .flatMap(([, others]) => others)
      .map((x) => ({ lit: x.lit, prims: x.prims.filter(hits) }));
    const localDots = dotGroups.map((g) => ({ ...g, prims: g.prims.filter(hits) }));
    const optionGroups = options.map((fan) => [
      ...lineLayers([...rest, ...placed(p, fan)]),
      ...localDots,
    ]);
    whole ??= wholeSolids();
    const map = new Int16Array(local.width * local.height);
    for (let y = top; y < bottom; y++)
      map.set(
        whole.subarray(y * image.width + left, y * image.width + right),
        (y - top) * local.width,
      );
    const at = { x: left, y: top };
    const standingNow = (drawnPairs.get(key) ?? []).flatMap((x) => x.prims);
    const drawnBy = options.map((fan) => placed(p, fan).flatMap((x) => x.prims));
    const solids = optionGroups.map((groups, k) =>
      solidsOf(local.width, local.height, at, groups, {
        map,
        moved: [...standingNow, ...(drawnBy[k] ?? [])],
      }),
    );
    // A styled fan is U3 or its mirror whatever the view's membership, so the pin names which.
    const texts = options.map((o) =>
      styled ? (o.mirror === true ? 'mirror' : 'u3') : JSON.stringify(o),
    );
    const stood = standing(local, solidColours, solids, localExempt).map((k) => texts[k] ?? '');
    const prior = pinned.get(key);
    const kept = prior === undefined ? stood : stood.filter((t) => prior.has(t));
    if (kept.length === 0)
      faults.push(
        `fan ${key.replace('\u0000', '|')}: slots ${stood.join(' ')} here, ${[...(prior ?? [])].join(' ')} at the earlier cameras`,
      );
    else pinned.set(key, new Set(kept));
    // The fans left standing lie within the band of each other wherever the capture could tell them
    // apart, yet off each other by more than a slab's bound (a slot taken forward and the same slot in
    // reverse end R + 1 short of opposite dots). R6 admits each, so the capture is read under the one it
    // fits best (`fanRank`): fewest metric faults on the view's subject, then fewest kept misses, then
    // fewest unresolved.
    const own =
      subjectIds !== null && [...p.forward, ...p.reverse].some((id) => subjectIds.has(id));
    const candidates = kept.length > 0 ? kept : stood;
    // The split ranks alone, so it reads no pixel the candidates share, and none at all for a lone one.
    const unranked =
      candidates.length > 1
        ? beyondMoved(
            local.width,
            local.height,
            at,
            [...standingNow, ...drawnBy.flat()],
            localExempt,
          )
        : new Uint8Array(localExempt.length).fill(1);
    const ranked = candidates
      .map((text) => {
        const k = texts.indexOf(text);
        const fan = options[k] ?? NONE;
        choose(key, p, fan);
        return {
          text,
          fan,
          metric: own ? subjectRead().faults.length : 0,
          ...missSplit(local, solidColours, /** @type {Int16Array} */ (solids[k]), unranked, {
            offset: at,
            groups: optionGroups[k] ?? [],
          }),
        };
      })
      .sort(fanRank);
    choose(key, p, ranked[0]?.fan ?? NONE);
    const chosen = solids[texts.indexOf(ranked[0]?.text ?? '')];
    if (chosen === undefined) whole = null;
    else
      for (let y = top; y < bottom; y++)
        whole.set(
          chosen.subarray((y - top) * local.width, (y - top + 1) * local.width),
          y * image.width + left,
        );
    fans.set(key.replace('\u0000', '|'), ranked[0]?.text ?? '');
    if (own) subjectFan = ranked[0]?.text ?? null;
  }
  const band = bandCheck(
    image,
    { x: 0, y: 0 },
    [...lineLayers(geometry().placedAll), ...dotGroups],
    surface,
    exempt,
  );
  const marks = bandFaults(band);
  faults.push(...marks.keys());
  const lens = overlapCheck(
    image,
    overlaps,
    dots.map((d) => ({ c: d.c, r: d.r, colour: /** @type {number[]} */ (fills.get(d.fill)) })),
  );
  if (lens.keys.length > 0) {
    const fault = `band dot overlaps: ${String(lens.keys.length)} solid pixels off by up to ${String(lens.worst)} codes, first at ${JSON.stringify(lens.first)}`;
    faults.push(fault);
    marks.set(fault, lens.keys);
  }
  // A line or background miss inside any drawn head's reach is named as the heads': at DPR 1 a head holds
  // few solid pixels and a hub's other lines fill its tip window, so the subject's own tip can stay silent
  // where the heads around it do not.
  {
    const reach = headReach(dpr);
    /** Tips by cells of one reach. @type {Map<string, { x: number, y: number }[]>} */
    const cells = new Map();
    for (const x of geometry().placedAll) {
      const cell = `${String(Math.floor(x.line.tip.x / reach))},${String(Math.floor(x.line.tip.y / reach))}`;
      cells.set(cell, [...(cells.get(cell) ?? []), x.line.tip]);
    }
    const near = [...band.keys]
      .filter(([key, want]) => {
        if (want !== 'edge' && want !== 'highlight' && want !== 'background') return false;
        const px = (key % image.width) + 0.5;
        const py = Math.floor(key / image.width) + 0.5;
        const cx = Math.floor(px / reach);
        const cy = Math.floor(py / reach);
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++)
            for (const tip of cells.get(`${String(cx + dx)},${String(cy + dy)}`) ?? [])
              if (Math.hypot(px - tip.x, py - tip.y) <= reach) return true;
        return false;
      })
      .map(([key]) => key);
    if (near.length > 0) {
      const fault = `heads: ${String(near.length)} solid pixels off within a head's reach`;
      faults.push(fault);
      marks.set(fault, near);
    }
  }
  // The named subject under the fans chosen; as on the isolated fans, the band's misses inside a
  // head's reach are that tip's.
  const read = subjectRead();
  /** @type {string[]} */
  const unmeasured = [];
  if (!styled && styledView(view))
    unmeasured.push(
      `styles: arm ${h.arm ?? 'unnamed'} draws none, so the view ran its camera steps alone (k3st)`,
    );
  faults.push(...read.faults);
  if (view.subject !== undefined) {
    const subject = view.subject;
    const reach = headReach(dpr);
    for (const tip of read.tips) {
      const near = offNear(resolvedKeys(band), image.width, tip, reach);
      if (near.length > 0) {
        const fault = `${subject} tip: ${String(near.length)} solid pixels off in its head's reach`;
        faults.push(fault);
        marks.set(fault, [...(marks.get(fault) ?? []), ...near]);
      }
    }
    if (read.tips.length < (view.tips ?? 0))
      faults.push(
        `${subject}: ${String(read.tips.length)} of ${String(view.tips)} tips on the image`,
      );
    // k3st: a styled subject with no solid line leaves its slabs to tier I, named unmeasured.
    if (styled && read.solid === 0)
      unmeasured.push(`${subject} slabs: every line patterned (k3st tier I)`);
    else if (read.measured < (view.slabs ?? 1)) faults.push(`${subject}: no measurable slab`);
  }
  // Legacy compatibility (K3, scientist-7 S2): raw bytes against the Canvas 2D reference's capture of
  // the same view — a measurement, never a bound.
  let compatibility = null;
  if (legacy !== null) {
    let differ =
      legacy.width === composite.width && legacy.height === composite.height ? 0 : Infinity;
    let worst = 0;
    for (let k = 0; differ !== Infinity && k < composite.rgba.length; k += 4) {
      const d = Math.max(
        Math.abs((composite.rgba[k] ?? 0) - (legacy.rgba[k] ?? 0)),
        Math.abs((composite.rgba[k + 1] ?? 0) - (legacy.rgba[k + 1] ?? 0)),
        Math.abs((composite.rgba[k + 2] ?? 0) - (legacy.rgba[k + 2] ?? 0)),
      );
      if (d > 0) differ += 1;
      worst = Math.max(worst, d);
    }
    compatibility = { differ, worst };
  }
  return {
    key: view.key,
    rest: rested,
    // The composite: A/A, the legacy bytes and the label overlay read it; the grade reads `image` above.
    image: composite,
    camera,
    cameraOff,
    repeat,
    band,
    marks,
    off: new Set([...band.keys.keys(), ...lens.keys]),
    overlaps: lens.graded,
    measured: read.measured,
    tips: read.tips.length,
    fans: Object.fromEntries(fans),
    subjectFan,
    labels: labelRead,
    response: responseRead,
    plant,
    compatibility,
    pose: pose === null ? null : { dots: pose.dots, sheet: pose.sheet, calls: pose.calls },
    exempted: exempt.reduce((n, v) => n + v, 0),
    unmeasured,
    // k3st part 4b: what the state manifest rebuilds the view's gold from (`sceneGold`); callers strip it from records.
    inputs: {
      nodes,
      order,
      full: commanded.kind === 'full',
      camera,
      fit,
      dpr,
      lit: commandedStyle?.highlight ?? [],
      kinds: commandedStyle?.kinds ?? null,
      size: { width: image.width, height: image.height },
    },
    faults: [
      ...(repeat !== 0 ? [`repeat: ${String(repeat)} bytes differ between two captures`] : []),
      ...(cameraOff > 1e-6
        ? [`camera: reported off the predicted camera by ${cameraOff.toExponential(2)}`]
        : []),
      ...premises.map((p) => `premise: ${p}`),
      ...(response?.premises ?? []).map((p) => `premise in motion: ${p}`),
      ...topologyOff,
      ...gestureFaults,
      ...labelFaults,
      ...poseFaults,
      ...faults,
    ],
  };
};

/**
 * k3st Y3 clear (S6): one frame of the matched compare, on a page of its own — the view commanded and at rest,
 * its composite and G (a two-layer arm's geometry with its labels hidden, a one-surface arm's tap), its frame
 * before the last style step (`lit`: the highlight seen shown), and the state the compare holds equal:
 * generation, palette, styles, view, size, route, predicted camera and the delivered input.
 *
 * @param {SceneHarness} h @param {NetworkScene} scene @param {View} view
 */
export const matchedFrame = async (h, scene, view) => {
  const { page } = h;
  const c = await command(h, scene, view);
  const clip = { x: c.box.x, y: c.box.y, width: c.box.width, height: c.box.height };
  const capture = () => page.screenshot({ type: 'png', scale: 'device', clip });
  const png = await capture();
  h.save(view.key, png);
  const composite = decodePng(png);
  /** @type {{ width: number, height: number, rgba: ArrayLike<number> } | null} */
  let geometry = null;
  if (isOneSurface(await page.evaluate(() => window.budget.transfer()))) {
    const tap = await page.evaluate(() => window.budget.geometryTap());
    geometry =
      tap === null
        ? null
        : { width: tap.width, height: tap.height, rgba: Buffer.from(tap.data, 'base64') };
  } else if (await page.evaluate((on) => window.budget.hideLabels(on), true)) {
    await settleLabels(page);
    geometry = decodePng(await capture());
    await page.evaluate((on) => window.budget.hideLabels(on), false);
    await settleLabels(page);
  }
  const state = await page.evaluate(() => ({
    gen: window.__budgetGen,
    style: window.budget.style(),
    view: window.budget.view(),
    arm: window.budget.arm,
    palette: ['--graph-edge', '--graph-highlight', '--surface-sunken'].map((name) =>
      getComputedStyle(document.documentElement).getPropertyValue(name).trim(),
    ),
    // The browser numbers each touch; the compare holds what was delivered where.
    log: window.budget.pointerLog(false).map((e) => [e.type, e.x, e.y]),
    // The route: an adapter fallen back to Canvas 2D between two frames draws another rasterizer's pixels.
    layers: window.budget.transfer()?.canvases.map((c) => [c.kind, c.visible]) ?? null,
  }));
  await c.release();
  return {
    key: view.key,
    rest: c.rest,
    composite,
    geometry,
    lit: c.prior?.image ?? null,
    state: { ...state, size: [c.box.width, c.box.height], camera: c.camera },
  };
};

/**
 * The image indices where two frames differ; null when their sizes differ or either is missing.
 *
 * @param {{ width: number, height: number, rgba: ArrayLike<number> } | null} a
 * @param {{ width: number, height: number, rgba: ArrayLike<number> } | null} b
 */
const differAt = (a, b) => {
  if (a === null || b === null || a.width !== b.width || a.height !== b.height) return null;
  /** @type {number[]} */
  const at = [];
  for (let i = 0; i < a.width * a.height; i++)
    for (let c = 0; c < 4; c++)
      if (a.rgba[4 * i + c] !== b.rgba[4 * i + c]) {
        at.push(i);
        break;
      }
  return at;
};

/**
 * k3st Y3 clear + sticky `show` (S6, `## Grading`): the matched frames compared (`matchedViews`). The instrument
 * comes first: a capped rest, A/A (`a` vs `again`), the round trip that clears nothing (`noop` vs `a`), a
 * state the compare holds equal, a highlight never seen (`cleared.lit` equal to `a`) — any of them leaves its case
 * unresolved (`instrument`), never a tolerance. Then `cleared` must equal `a` and `sticky` equal `fresh`, composite
 * and G alike.
 *
 * @typedef {Awaited<ReturnType<typeof matchedFrame>>} MatchedFrame
 * @param {{ a: MatchedFrame, again: MatchedFrame, noop: MatchedFrame, cleared: MatchedFrame, sticky: MatchedFrame, fresh: MatchedFrame }} f
 */
export const clearVerdict = (f) => {
  /** The fields two frames' states differ in. @param {MatchedFrame} x @param {MatchedFrame} y */
  const stateGap = (x, y) => {
    const { camera: cx, ...sx } = x.state;
    const { camera: cy, ...sy } = y.state;
    const keys = /** @type {(keyof typeof sx)[]} */ (Object.keys(sx));
    return [
      ...keys.filter((key) => JSON.stringify(sx[key]) !== JSON.stringify(sy[key])),
      ...(cameraGap(cx, cy) > 1e-9 ? ['camera'] : []),
    ];
  };
  /** @param {MatchedFrame} x @param {MatchedFrame} y */
  const frameGap = (x, y) => ({
    composite: differAt(x.composite, y.composite),
    geometry: x.geometry === null && y.geometry === null ? [] : differAt(x.geometry, y.geometry),
  });
  /** @param {string} what @param {ReturnType<typeof frameGap>} gap */
  const unstable = (what, gap) =>
    gap.composite === null || gap.geometry === null
      ? [`${what}: the frames differ in size or one holds no G`]
      : gap.composite.length + gap.geometry.length > 0
        ? [
            `${what}: ${String(gap.composite.length)} composite px, ${String(gap.geometry.length)} G px differ`,
          ]
        : [];
  /** @param {string} what @param {MatchedFrame} x @param {MatchedFrame} y */
  const unequal = (what, x, y) => {
    const fields = stateGap(x, y);
    return fields.length === 0 ? [] : [`${what}: the states differ in ${fields.join(', ')}`];
  };
  /** @param {readonly MatchedFrame[]} frames */
  const capped = (frames) =>
    frames.filter((x) => x.rest === 'capped').map((x) => `rest: ${x.key} capped`);
  /**
   * @param {string} name @param {string[]} instrument @param {string} fault @param {ReturnType<typeof frameGap>} gap
   */
  const record = (name, instrument, fault, gap) => {
    const keys = [...(gap.composite ?? []), ...(gap.geometry ?? [])];
    const differs = keys.length > 0 || gap.composite === null || gap.geometry === null;
    const text = `${fault}: ${String(gap.composite?.length ?? 'every')} composite px, ${String(gap.geometry?.length ?? 'every')} G px differ`;
    return {
      name,
      phase: 0,
      rest: /** @type {'observed' | 'capped'} */ (
        instrument.some((t) => t.startsWith('rest: ')) ? 'capped' : 'observed'
      ),
      instrument,
      faults: differs ? [text] : [],
      off: new Set(keys),
      marks: new Map(differs ? [[text, keys]] : []),
    };
  };
  const base = [
    ...capped([f.a, f.again, f.noop]),
    ...unstable('A/A', frameGap(f.a, f.again)),
    ...unequal('A/A', f.a, f.again),
    ...unstable('round trip', frameGap(f.a, f.noop)),
    ...unequal('round trip', f.a, f.noop),
  ];
  const shown = differAt(f.a.composite, f.cleared.lit);
  const clear = [
    ...base,
    ...capped([f.cleared]),
    ...unequal('clear', f.a, f.cleared),
    ...(shown === null || shown.length === 0 ? ['clear: the highlight never showed'] : []),
  ];
  const show = [...base, ...capped([f.sticky, f.fresh]), ...unequal('show', f.sticky, f.fresh)];
  return [
    record(
      'strike-clear',
      clear,
      'hl clear: the cleared frame differs from the frame never highlighted',
      frameGap(f.a, f.cleared),
    ),
    record('strike-show', show, 'show: the highlight survived show', frameGap(f.fresh, f.sticky)),
  ];
};

/**
 * K3's controls on whole scenes (`arm-faults.ts`): the views each runs on → the predicate that must
 * refuse it beyond the clean view (`beyondClean`).
 */
export const K3_SCENE_CONTROLS = Object.freeze({
  // On a settled gesture view: the content after release is the wrong one.
  'stale-camera': { expect: /^band /u, views: ['fit', 'arrow', 'focus-acute', 'drag-settled'] },
  // K3d: nothing drawn while a pointer is down — no frame answers the last move.
  'no-intermediate': {
    expect: /^gesture: no frame drawn /u,
    views: ['drag-held', 'pinch-out-held'],
  },
  'dot-colour': { expect: /^band dots /u, views: ['fit', 'focus-opioid'] },
  // k3u P12: an overlap of differently filled dots in a third colour; every cell's fit holds such overlaps.
  'dot-overlap': { expect: /^band dot overlaps: /u, views: ['fit'] },
  'edge-colour': { expect: /^band edge: /u, views: ['arrow', 'focus-rule'] },
  'no-head': {
    expect: /^(?:(?:arrow|fan26|fan31) tip|heads): /u,
    views: ['arrow', 'fan26-head', 'fan31-head', 'fan31-tail'],
  },
  'wrong-tangent': { expect: /^(?:fan26 tip|heads): /u, views: ['fan26-head'] },
  // A chord of a dash or a dot stays inside its own ink: these views show solid bent lines clear of dots and labels on
  // every canvas, whose two chords leave the curve's band.
  'fan-chords': { expect: /^band (?:edge|background): /u, views: ['focus-opioid', 'fan31-head'] },
});

/**
 * K3c's label controls, planted on the GL positive's label layer (`arm-glref.ts`): the views each runs
 * on → the label predicate that must refuse it beyond the clean view. A moved sheet moves every reading;
 * two labels painted in the other order may leave every pixel alike, so the calls alone must name it; a
 * label canvas composited a device px aside holds the right sheet and calls, so the overlay alone must.
 */
export const K3_LABEL_CONTROLS = Object.freeze({
  'stale-labels': { expect: /^labels sheet: /u, views: ['fit', 'focus-opioid'] },
  'misordered-labels': { expect: /^labels calls: /u, views: ['fit', 'focus-acute'] },
  'shifted-labels': { expect: /^labels composite: /u, views: ['zoom1.25', 'focus-opioid'] },
});

/**
 * K3d's and K3e's controls on the GL positive's own layers (`arm-glref.ts`). Two gesture previews the
 * settled page hides: labels left at their touch-down frame while the geometry follows the pointers (the
 * text calls are the painter's and stay right: the sheet must name it), and a geometry layer backed at
 * half resolution while a pointer is down (g4i W4's premise, read while the view is held). Two previews
 * the held page hides too, each replaced by a full redraw 80 ms after the last move: a frame without
 * heads (the response frame alone can name it), and one at half resolution (the premises read at that
 * draw). Two defects
 * of the GL path alone (`g4d-appraisal.md` Q1): the head nearest the canvas centre never drawn, and the
 * geometry composited into a framebuffer nothing shows.
 */
export const K3_GL_CONTROLS = Object.freeze({
  'late-labels': { expect: /^labels sheet: /u, views: ['drag-held', 'pinch-out-held'] },
  'half-res': { expect: /^premise: the geometry canvas backs /u, views: ['drag-held'] },
  preview: {
    expect: /^gesture: the frame drawn at the last pointer move differs /u,
    views: ['drag-held', 'pinch-out-held'],
  },
  'preview-res': {
    expect: /^premise in motion: the geometry canvas backs /u,
    views: ['drag-held'],
  },
  // K3e: the page sees every draw call and the arm reports the right camera — the pixels alone can tell.
  'gpu-no-head': { expect: /^arrow tip: /u, views: ['arrow'] },
  offscreen: { expect: /^band (?:edge|dots)/u, views: ['fit', 'arrow'] },
});

/**
 * k3s's sheet controls (`.agent/contracts/k3s.md` S6), planted on the one-surface positive (`glsheet`,
 * `arm-glref.ts` `mountSheet`): the views each runs on → the predicate that must refuse it beyond the clean
 * view. A wrong sheet uploaded reads in the sheet; a sheet composited wrong in the overlay; a composite that
 * moves the geometry beside the labels in the tap; a transfer the screen may hide — one pixel cleared, one
 * overwritten, an earlier upload — in the record alone; geometry under opaque ink in G alone, where a plant
 * inside a head's reach is named as the heads'.
 */
// k3s (scientist-11 A4): each transfer plant is credited by its own cause, never by the shared prefix.
const NO_COMPOSITE = /^labels transfer: no draw in the frame composites a 2D label sheet/u;
const WRITES_AFTER = /^labels transfer: \d+ writes to the shown canvas follow the label composite/u;
const STALE =
  /^labels transfer: the composited sheet was uploaded \d+ frame callbacks before its draw/u;
const REWRITTEN = /^labels transfer: another write reached the sheet's texture after its upload/u;
const HIDDEN = /^(?:band (?:background|edge)|heads): /u;
const NO_COMPOSITE_IN_MOTION =
  /^labels transfer in motion: no draw in the frame composites a 2D label sheet/u;
export const K3_SHEET_CONTROLS = Object.freeze({
  decoy: { expect: /^labels sheet: /u, views: ['fit', 'focus-opioid'] },
  size: { expect: /^labels sheet: /u, views: ['fit'] },
  late: { expect: /^labels sheet: /u, views: ['drag-held', 'pinch-out-held'] },
  'stale-labels': { expect: /^labels sheet: /u, views: ['fit', 'focus-opioid'] },
  'misordered-labels': { expect: /^labels calls: /u, views: ['fit', 'focus-acute'] },
  shift: { expect: /^labels composite: /u, views: ['zoom1.25', 'focus-opioid'] },
  flip: { expect: /^labels composite: /u, views: ['fit'] },
  resample: { expect: /^labels composite: /u, views: ['fit', 'focus-acute'] },
  straight: { expect: /^labels composite: /u, views: ['fit', 'focus-opioid'] },
  colour: { expect: /^labels composite: /u, views: ['fit'] },
  tint: { expect: /^labels geometry: /u, views: ['fit', 'arrow'] },
  none: { expect: NO_COMPOSITE, views: ['fit'] },
  offscreen: { expect: NO_COMPOSITE, views: ['fit'] },
  under: { expect: WRITES_AFTER, views: ['fit'] },
  cleared: { expect: WRITES_AFTER, views: ['fit', 'focus-rule'] },
  cached: { expect: STALE, views: ['zoom1.25', 'focus-acute'] },
  overwrite: { expect: REWRITTEN, views: ['fit'] },
  'first-stale': {
    expect:
      /^labels transfer in motion: the composited sheet was uploaded \d+ frame callbacks before its draw/u,
    views: ['drag-held', 'pinch-out-held'],
    /**
     * The full redraw at rest landed: the settled transfer reads clean, so the lag is the response frame's
     * alone (scientist-11 r2 A4).
     *
     * @param {object} c
     */
    landed: (c) =>
      !(
        /** @type {{ faults: string[] }} */ (c).faults.some((f) =>
          f.startsWith('labels transfer: '),
        )
      ),
  },
  'blank-preview': {
    expect: NO_COMPOSITE_IN_MOTION,
    views: ['drag-held', 'pinch-out-held'],
  },
  hidden: {
    expect: HIDDEN,
    views: ['fit', 'focus-opioid'],
    /**
     * The plant's own pixel is among those a matching refusal marks: an unrelated band or heads miss earns
     * nothing, and a view where no pixel qualified plants nothing (`arm-glref.ts` `hide`).
     *
     * @param {object} c @param {object} clean
     */
    landed: (c, clean) => {
      const { plant, marks } =
        /** @type {{ plant?: { key: number } | null, marks?: Map<string, number[]> }} */ (c);
      const { off } = /** @type {{ off?: ReadonlySet<number> }} */ (clean);
      const at = plant?.key;
      // The plant's pixel itself: one the clean case already misses vouches for nothing (scientist-11 r2 A4).
      return (
        at !== undefined &&
        off !== undefined &&
        !off.has(at) &&
        marks !== undefined &&
        [...marks].some(([f, px]) => HIDDEN.test(f) && px.includes(at))
      );
    },
  },
  outside: {
    expect: /^labels transfer: the label composite ran outside a frame callback/u,
    views: ['fit'],
  },
  'outside-write': { expect: WRITES_AFTER, views: ['fit'] },
  viewport: {
    expect: /^labels transfer: the composite's viewport .* is not the whole canvas/u,
    views: ['fit'],
  },
  backing: {
    expect: /^labels transfer: the shown canvas backs \d+ × \d+ px for /u,
    views: ['fit'],
  },
  'two-sources': {
    expect: /^labels transfer: the label composite also samples a texture no sheet upload wrote/u,
    views: ['fit'],
  },
  'offscreen-upload': {
    expect: /^labels transfer: an OffscreenCanvas was uploaded, a sheet the page cannot read/u,
    views: ['fit'],
  },
  attached: { expect: REWRITTEN, views: ['fit'] },
  clearbuffer: { expect: WRITES_AFTER, views: ['fit'] },
  partial: { expect: NO_COMPOSITE, views: ['fit'] },
});

/**
 * @typedef {{ nodes: readonly { id: string, x: number, y: number }[], order: readonly string[], full: boolean, camera: Camera, fit: Camera, dpr: number, lit: readonly string[], kinds: readonly string[] | null, size: { width: number, height: number } }} SceneInputs
 *   a styled view's gold inputs, as `sceneCase` read them: its concepts, its lines in commanded order (before the kind
 *   filter), the predicted camera and the view's fit, the commanded highlight and kinds, the capture's size
 */

/**
 * k3st part 4b: a view's styled gold — U3's fans, the line groups (`lineGroups`), then one dot group per fill — as
 * `sceneCase` reads it, and as glref draws it under one state plant (`glref-styles.ts` `STATE_PLANTS`): `kind-drawn`
 * adds the switched-off lines at their slots among every line, `kind-fan` draws the shown lines at those slots,
 * `kind-refit` reads the full view at its fit, `hl-drop-pan` and `hl-drop-kinds` drop the highlight, `hl-show` keeps
 * `previous` lit; or under one whole-scene style plant (`K3_SCENE_STYLE_CONTROLS`, part 4b2b): `phase-clip`,
 * `phase-zoom` (`expectScene`). Device px, paint order.
 *
 * @param {NetworkScene} scene @param {SceneInputs} inputs @param {string | null} plant
 * @param {{ edge: readonly number[], highlight: readonly number[], fill: (name: string) => number[] }} paint
 * @param {readonly string[]} [previous]
 */
export const sceneGold = (scene, inputs, plant, paint, previous = []) => {
  const { nodes, order, full, camera, fit, dpr, lit, kinds } = inputs;
  const byId = new Map(scene.network.lines.map((l) => [l.id, l]));
  const all = order.map((id) => {
    const l = byId.get(id);
    if (l === undefined) throw new Error(`k3st: unknown line ${id}`);
    return l;
  });
  const rank = new Map(scene.layout.nodes.map((n, i) => [n.id, i]));
  const at0 = plant === 'kind-refit' && full ? fit : camera;
  // A pair whose whole fan misses the canvas draws nothing on it: dropped whole, so no slot among the rest moves. Its
  // reach = the control point's offset at the widest slot (R6: 2 × bend × `R6.step`, |bend| ≤ (n − 1) / 2), the head,
  // the strike and the highlight's width, CSS px.
  const place0 = new Map(nodes.map((n) => [n.id, n]));
  /** @type {Map<string, number>} */
  const members = new Map();
  const pairKey = (/** @type {{ source: string, target: string }} */ l) =>
    [l.source, l.target].sort().join(' ');
  for (const l of all) members.set(pairKey(l), (members.get(pairKey(l)) ?? 0) + 1);
  const onCanvas = (/** @type {(typeof all)[number]} */ l) => {
    const [p, q] = [place0.get(l.source), place0.get(l.target)];
    if (p === undefined || q === undefined) return true;
    const reach = ((members.get(pairKey(l)) ?? 1) * R6.step + 15) * dpr;
    const [ax, ay] = [(p.x * at0.zoom + at0.pan.x) * dpr, (p.y * at0.zoom + at0.pan.y) * dpr];
    const [bx, by] = [(q.x * at0.zoom + at0.pan.x) * dpr, (q.y * at0.zoom + at0.pan.y) * dpr];
    return (
      Math.max(ax, bx) + reach >= 0 &&
      Math.min(ax, bx) - reach <= inputs.size.width &&
      Math.max(ay, by) + reach >= 0 &&
      Math.min(ay, by) - reach <= inputs.size.height
    );
  };
  const near = all.filter(onCanvas);
  const shown = full && kinds !== null ? near.filter((l) => kinds.includes(l.kind)) : near;
  const litSet = new Set(
    plant === 'hl-drop-pan' || plant === 'hl-drop-kinds'
      ? []
      : plant === 'hl-show'
        ? previous
        : lit,
  );
  const at = at0;
  const stylePlant = plant === 'phase-clip' || plant === 'phase-zoom' ? plant : null;
  /** @param {readonly (typeof all)[number][]} lines */
  const place = (lines) => {
    const e = expectScene({
      nodes,
      lines,
      camera: at,
      dpr,
      style: { lit: litSet, rank, plant: stylePlant, size: inputs.size },
    });
    return new Map(
      [...e.pairs.values()]
        .flatMap((p) => e.placed(p, e.optionsOf(p)[0] ?? { forward: [], reverse: [] }))
        .map((x) => [x.id, x]),
    );
  };
  const every =
    shown.length < near.length && (plant === 'kind-drawn' || plant === 'kind-fan')
      ? place(near)
      : null;
  const own = place(shown);
  /** @param {Map<string, ReturnType<typeof own.get>>} m @param {string} id */
  const get = (m, id) => {
    const x = m.get(id);
    if (x === undefined) throw new Error(`k3st: line ${id} was never placed`);
    return x;
  };
  const drawn =
    every === null
      ? [...own.values()]
      : plant === 'kind-drawn'
        ? near.map((l) => own.get(l.id) ?? get(every, l.id))
        : shown.map((l) => get(every, l.id));
  const classOf = new Map(scene.network.concepts.map((c) => [c.id, c.class]));
  const filled = new Map(scene.network.classes.map((c) => [c.id, c.filled]));
  /** @type {Map<string, Primitive[]>} */
  const byFill = new Map();
  /** @type {{ c: { x: number, y: number }, r: number, fill: string }[]} */
  const dots = [];
  for (const n of nodes) {
    const cls = classOf.get(n.id) ?? null;
    const fill = cls !== null && filled.get(cls) === true ? `--concept-${cls}` : '--concept-other';
    const c = { x: (n.x * at.zoom + at.pan.x) * dpr, y: (n.y * at.zoom + at.pan.y) * dpr };
    const r = ((anchors.has(n.id) ? METRICS.anchorDot : METRICS.dot) / 2) * dpr;
    dots.push({ c, r, fill });
    const prims = byFill.get(fill) ?? [];
    prims.push({ kind: 'disk', c, r });
    byFill.set(fill, prims);
  }
  return {
    camera: at,
    dots,
    lines: drawn.map((x) => ({ id: x.id, lit: x.lit, tip: x.line.tip, stroke: x.line.stroke })),
    groups: [
      ...lineGroups(
        drawn.map((x) => ({ prims: x.prims, highlighted: x.lit })),
        paint,
      ),
      ...[...byFill].map(([name, prims]) => ({
        name: `dots ${name.slice(2)}`,
        colour: paint.fill(name),
        prims,
      })),
    ],
  };
};

/**
 * The state manifest's crops (k3st part 4b): a window `STATE_WINDOW` device px a side round a point of each moved piece
 * (a stroke's or curve's middle, a run's middle, a disk's centre, a polygon's mean vertex), nearest the canvas centre
 * first, at most `STATE_CROPS` of them.
 */
export const STATE_WINDOW = 40;
export const STATE_CROPS = 6;

/**
 * k3st part 4b: a crop's CPU raster — the surface, then each group mixed over it in paint order (`latticeCoverage`),
 * rounded to codes.
 *
 * @param {{ left: number, top: number, width: number, height: number }} crop
 * @param {readonly import('./fidelity.mjs').Group[]} groups @param {readonly number[]} bg
 */
const cropRaster = (crop, groups, bg) => {
  const { left, top, width: w, height: h } = crop;
  const mixed = new Float64Array(w * h * 3);
  for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) mixed[3 * i + k] = bg[k] ?? 0;
  const r = { left, top, right: left + w, bottom: top + h };
  for (const g of groups) {
    if (g.prims.length === 0) continue;
    const cover = latticeCoverage(g.prims, r);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const a = cover(x + left, y + top);
        if (a === 0) continue;
        const i = y * w + x;
        for (let k = 0; k < 3; k++) {
          const was = mixed[3 * i + k] ?? 0;
          mixed[3 * i + k] = was + ((g.colour[k] ?? 0) - was) * a;
        }
      }
  }
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    for (let k = 0; k < 3; k++) rgba[4 * i + k] = Math.round(mixed[3 * i + k] ?? 0);
    rgba[4 * i + 3] = 255;
  }
  return { width: w, height: h, rgba };
};

/**
 * k3st part 4b, the state manifest of one view, read before its plant runs: the primitives the plant moves, then a crop
 * round each (`STATE_WINDOW` a side), nearest the canvas centre first, `STATE_CROPS` at most. In each, both golds' CPU rasters
 * band-read against the clean gold: the crop's footprint = its pixels where the two rasters part by more than the band's
 * tolerance; it fires where a decided band fault matching `expect` on the planted raster marks a footprint pixel the clean
 * raster's own reading leaves alone. `footprint` = the footprints of the crops that fire (image indices); `vacuous` names a
 * plant that moves nothing on the canvas or that its witness refuses in no crop.
 *
 * @param {{ clean: readonly import('./fidelity.mjs').Group[], planted: readonly import('./fidelity.mjs').Group[], size: { width: number, height: number }, dots: readonly { c: { x: number, y: number }, r: number, fill: string }[], bg: readonly number[], expect: RegExp, only?: number | null }} at  `only`: the one crop read (0-based), the
 *   crop list unchanged — a reading split by crop, each crop's verdict its own
 */
export const stateManifest = ({ clean, planted, size, dots, bg, expect, only = null }) => {
  /** @param {readonly import('./fidelity.mjs').Group[]} groups */
  const keyed = (groups) =>
    new Map(groups.flatMap((g) => g.prims.map((p) => [`${g.name ?? ''}|${JSON.stringify(p)}`, p])));
  const [a, b] = [keyed(clean), keyed(planted)];
  const centre = { x: size.width / 2, y: size.height / 2 };
  /** A point of a piece, device px. @param {Primitive} p */
  const pointOf = (p) => {
    if (p.kind === 'disk') return p.c;
    if (p.kind === 'polygon')
      return {
        x: p.p.reduce((s, q) => s + q.x, 0) / p.p.length,
        y: p.p.reduce((s, q) => s + q.y, 0) / p.p.length,
      };
    if (p.kind === 'stroke') return { x: (p.a.x + p.b.x) / 2, y: (p.a.y + p.b.y) / 2 };
    return pointAt(p, 0.5);
  };
  const moved = [...[...a].filter(([k]) => !b.has(k)), ...[...b].filter(([k]) => !a.has(k))]
    .map(([, p]) => pointOf(p))
    .filter((m) => m.x >= 0 && m.y >= 0 && m.x < size.width && m.y < size.height)
    .sort(
      (p, q) =>
        Math.hypot(p.x - centre.x, p.y - centre.y) - Math.hypot(q.x - centre.x, q.y - centre.y),
    );
  if (moved.length === 0)
    return {
      region: null,
      footprint: [],
      fired: [],
      vacuous: ['the plant moves nothing on the canvas'],
    };
  const [w0, h0] = [Math.min(STATE_WINDOW, size.width), Math.min(STATE_WINDOW, size.height)];
  /** @type {{ left: number, top: number, width: number, height: number }[]} */
  const crops = [];
  for (const m of moved) {
    // A window already taken holds this point: the next must reach new pixels.
    if (
      crops.some(
        (c) => m.x >= c.left && m.x < c.left + c.width && m.y >= c.top && m.y < c.top + c.height,
      )
    )
      continue;
    const left = Math.min(size.width - w0, Math.max(0, Math.round(m.x - w0 / 2)));
    const top = Math.min(size.height - h0, Math.max(0, Math.round(m.y - h0 / 2)));
    crops.push({ left, top, width: w0, height: h0 });
    if (crops.length === STATE_CROPS) break;
  }
  const whole = exemptOf(null, size, dots).mask;
  /** @type {number[]} */
  const footprint = [];
  /** @type {string[]} */
  const fired = [];
  let changed = false;
  /**
   * A window's groups: each group's pieces that reach it (3 device px of margin), the groups and their order kept — a
   * raster and a band read there see nothing else.
   *
   * @param {readonly import('./fidelity.mjs').Group[]} groups @param {{ left: number, top: number, width: number, height: number }} c
   */
  const near = (groups, c) =>
    groups.map((g) => ({
      ...g,
      prims: g.prims.filter((p) => {
        const m = bounds(p);
        return (
          m.right >= c.left - 3 &&
          m.left <= c.left + c.width + 3 &&
          m.bottom >= c.top - 3 &&
          m.top <= c.top + c.height + 3
        );
      }),
    }));
  for (const [k, crop] of crops.entries()) {
    if (only !== null && k !== only) continue;
    const { left, top, width: w, height: h } = crop;
    const offset = { x: left, y: top };
    const [cleanHere, plantedHere] = [near(clean, crop), near(planted, crop)];
    const exempt = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) exempt[y * w + x] = whole[(y + top) * size.width + x + left] ?? 0;
    const before = cropRaster(crop, cleanHere, bg);
    const after = cropRaster(crop, plantedHere, bg);
    /** @type {number[]} */
    const local = [];
    for (let p = 0; p < w * h; p++)
      for (let k = 0; k < 3; k++)
        if (Math.abs((after.rgba[4 * p + k] ?? 0) - (before.rgba[4 * p + k] ?? 0)) > BOUNDS.band) {
          local.push(p);
          break;
        }
    if (local.length > 0) changed = true;
    const own = new Set(
      [...bandFaults(bandCheck(before, offset, cleanHere, bg, exempt))].flatMap(([, keys]) => keys),
    );
    const inside = new Set(local.filter((p) => !own.has(p)));
    const here = [...bandFaults(bandCheck(after, offset, cleanHere, bg, exempt))]
      .filter(
        ([f, keys]) =>
          !f.startsWith('band unresolved: ') && expect.test(f) && keys.some((k) => inside.has(k)),
      )
      .map(([f]) => f);
    if (here.length === 0) continue;
    fired.push(...here);
    for (const p of local) footprint.push((Math.floor(p / w) + top) * size.width + (p % w) + left);
  }
  return {
    region: crops[0] ?? null,
    footprint,
    fired,
    vacuous:
      fired.length > 0
        ? []
        : [
            changed
              ? 'its witness never refuses it on the gold'
              : 'the plant changes no pixel past the band',
          ],
  };
};

/**
 * k3st `## Controls` part 4b (tier W + matched frames): each state plant's families — the matched record it runs on
 * (`clearVerdict`'s `strike-clear` or `strike-show`), or the views it runs on beside their clean twins — and the
 * witnesses each case must show, decided and beyond its clean case (a list: every one, `+`). `previous` = the lines a
 * view lit before its last `show` (`hl-show`'s gold).
 *
 * @type {Readonly<Record<string, readonly { label: string, matched?: 'strike-clear' | 'strike-show', views?: readonly string[], expect: readonly RegExp[], previous?: (s: ReturnType<typeof subjects>) => readonly string[] }[]>>}
 */
export const K3_STATE_CONTROLS = Object.freeze({
  'hl-residue': [{ label: 'matched', matched: 'strike-clear', expect: [/^hl clear: /u] }],
  'hl-show': [
    { label: 'matched', matched: 'strike-show', expect: [/^show: the highlight survived show/u] },
    {
      label: 'band',
      views: ['seq-focus'],
      expect: [/^band (?:edge|background): /u],
      previous: (s) => s.seq.lit,
    },
  ],
  'hl-drop-pan': [
    { label: 'band', views: ['strike-lit', 'drag-lit-settled'], expect: [/^band highlight: /u] },
  ],
  'hl-drop-kinds': [{ label: 'band', views: ['seq-kind-off'], expect: [/^band highlight: /u] }],
  'kind-drawn': [
    { label: 'band', views: ['kinds-pan', 'seq-kind-off'], expect: [/^band background: /u] },
  ],
  'kind-refit': [
    {
      label: 'band + camera',
      views: ['kinds-pan', 'seq-kind-off'],
      expect: [
        /^band (?:edge|background|highlight|dots [a-z-]+): /u,
        /^camera: reported off the predicted camera/u,
      ],
    },
  ],
  'kind-fan': [
    {
      label: 'band',
      views: ['kinds-pan', 'seq-kind-off'],
      expect: [/^band (?:edge|background): /u],
    },
  ],
});

/**
 * k3st `## Controls` part 4b2b (tier W): the style plants graded on whole scenes, beside the state rows in the same unit
 * (`sceneGold` models each) — `phase-clip` (glref-styles' `SCENE_PLANTS`: no tier I cell is clipped) and
 * `phase-zoom`'s band (tier I grades its per-piece witnesses), on views where patterned lines run off the canvas at a
 * zoom off 1, each live on the gold at every canvas (`kinds-pan` draws recommendations alone; `entering` and the focus
 * views sit at zoom 1). `fold-cut` reads `unmeasured` (`.agent/deferred.md`): no whole-scene or roster case shows its
 * clipped ink as a resolved miss.
 *
 * @type {typeof K3_STATE_CONTROLS}
 */
export const K3_SCENE_STYLE_CONTROLS = Object.freeze({
  'phase-clip': [
    { label: 'band', views: ['zoom1.6-off', 'seq-pose'], expect: [/^band (?:edge|background): /u] },
  ],
  'phase-zoom': [
    { label: 'band', views: ['zoom1.6-off', 'seq-pose'], expect: [/^band (?:edge|background): /u] },
  ],
});

/** The state unit's controls (`tools/layout-budget.mjs` `stateCell`): the state rows, then the whole-scene style rows. */
export const STATE_UNIT_CONTROLS = Object.freeze({
  ...K3_STATE_CONTROLS,
  ...K3_SCENE_STYLE_CONTROLS,
});
