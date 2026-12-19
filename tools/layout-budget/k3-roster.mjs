// k3st tier I (`.agent/contracts/k3st.md` `## Grading` tier I + `## Cases`): the isolated roster — S3's cells packed
// into synthetic scenes under a zoom-1 fit, each cell's styled gold, each piece's windows masked by cause, and the
// per-piece metrics. Pure but `rosterCases`, which stages the scenes through the arm's own `show`.
import { createHash } from 'node:crypto';

import { METRICS, frameFull } from '../../src/network/geometry.ts';
import { STYLED } from './arms.mjs';
import {
  BOUNDS,
  R6,
  alphaOf,
  bandCheck,
  bandFaults,
  curveSlabs,
  gridCoverage,
  gridOf,
  syntheticScene,
} from './fidelity.mjs';
import { expectScene } from './k3-scene.mjs';
import { decodePng } from './png.mjs';
import {
  arcLength,
  dashRuns,
  diskInventory,
  dotCentres,
  feet,
  harmonic,
  lobes,
  pointAt,
  strikeBars,
} from './styles.mjs';

/**
 * @typedef {import('./fidelity.mjs').Primitive} Primitive
 * @typedef {{ x: number, y: number }} Point
 * @typedef {{ a: Point, c: Point | null, b: Point }} Path
 * @typedef {{ width: number, height: number, rgba: ArrayLike<number> }} Image
 * @typedef {'recommendation' | 'implementation' | 'supporting'} Kind
 * @typedef {{ source: string, target: string, kind: Kind, superseded: boolean, lit: boolean, isolated: boolean }} CellLine
 *   `isolated`: its pieces need tier I's windows; a crossing case's lines read on the band alone
 * @typedef {{ name: string, nodes: readonly { id: string, x: number, y: number }[], lines: readonly CellLine[], core?: boolean, heldOut?: boolean }} RosterCase
 *   CSS px in the cell; `core`: Y3's width read on its lit line; `heldOut`: a positive alone (K3b)
 */

const R = METRICS.dot / 2;
const KIND = /** @type {const} */ ({
  rec: 'recommendation',
  imp: 'implementation',
  sup: 'supporting',
});
/** The source's point in its cell, CSS px: S3's horizontal geometry, the row at 22 so a crossing line's dots fit the cell. */
const SRC = { x: 7, y: 22 };

/** A source and a target `len + R + 1` CSS px along `dir`: |P| = len (R6 ends P R + 1 short of the target). @param {number} len @param {readonly [number, number]} [dir] */
const pair = (len, [dx, dy] = [1, 0]) => {
  const n = Math.hypot(dx, dy);
  const d = len + R + R6.rimGap;
  return [
    { id: 's', ...SRC },
    { id: 't', x: SRC.x + (d * dx) / n, y: SRC.y + (d * dy) / n },
  ];
};
/** @param {keyof typeof KIND} kind @param {Partial<CellLine>} [o] @returns {CellLine} */
const line = (kind, o = {}) => ({
  source: 's',
  target: 't',
  kind: KIND[kind],
  superseded: false,
  lit: false,
  isolated: true,
  ...o,
});
/** An ordinary vertical recommendation crossing the cell's row at x, its dots clear of the row. @param {string} id @param {number} x */
const vertical = (id, x) => ({
  nodes: [
    { id: `${id}1`, x, y: 5 },
    { id: `${id}2`, x, y: 39 },
  ],
  line: /** @type {CellLine} */ ({
    source: `${id}1`,
    target: `${id}2`,
    kind: KIND.rec,
    superseded: false,
    lit: false,
    isolated: false,
  }),
});
/** Through s = 52 (the strike of a |P| = 104 line); through the head of that line (s 97–104). */
const U = vertical('u', SRC.x + 52);
const W = vertical('w', SRC.x + 100);
/** @param {RosterCase[]} cases */
const frozen = (cases) => Object.freeze(cases);

/** k3st `## Cases`, isolated roster: every case S3's geometry (|P| = 104 unless named). */
export const ROSTER = frozen([
  .../** @type {(keyof typeof KIND)[]} */ (['rec', 'imp', 'sup']).flatMap((k) => [
    { name: `straight-${k}`, nodes: pair(104), lines: [line(k)] },
    { name: `curved-${k}`, nodes: pair(104), lines: [line(k), line(k)] },
    { name: `struck-${k}`, nodes: pair(104), lines: [line(k, { superseded: true })] },
  ]),
  // R6 is symmetric, so a curve's arc midpoint is t = .5: the strike on a curve.
  {
    name: 'struck-curved',
    nodes: pair(104),
    lines: [line('imp', { superseded: true }), line('imp')],
  },
  // |P| / 2 = 48 sits in the gap [46, 50].
  { name: 'struck-gap', nodes: pair(96), lines: [line('imp', { superseded: true })] },
  // Its strike crosses U, its head crosses W, and it passes under the lone dot o.
  {
    name: 'hl-struck-cross',
    nodes: [...pair(104), ...U.nodes, ...W.nodes, { id: 'o', x: SRC.x + 25, y: SRC.y }],
    lines: [line('rec', { superseded: true, lit: true, isolated: false }), U.line, W.line],
  },
  {
    name: 'hl-cross',
    nodes: [...pair(104), ...U.nodes],
    lines: [line('rec', { lit: true, isolated: false }), U.line],
  },
  // S7's terminal siblings: the last run or dot exposed beside the head.
  .../** @type {(keyof typeof KIND)[]} */ (['imp', 'sup']).flatMap((k) =>
    [104, 104.5, 106, 108, 116].map((len) => ({
      name: `terminal-${k}-${String(len)}`,
      nodes: pair(len),
      lines: [line(k)],
    })),
  ),
  { name: 'hl-core', nodes: pair(104), lines: [line('rec', { lit: true })], core: true },
  { name: 'zero-length', nodes: pair(0), lines: [line('imp', { superseded: true })] },
  // A fan on a chord of no length: P runs out and back, its strike on the stationary midpoint.
  {
    name: 'retrace',
    nodes: pair(0),
    lines: [line('imp', { superseded: true }), line('imp')],
  },
  { name: 'short', nodes: pair(4), lines: [line('imp', { superseded: true })] },
  // Held out (K3b): a 1:8 slope, positives alone.
  .../** @type {(keyof typeof KIND)[]} */ (['rec', 'imp', 'sup']).map((k) => ({
    name: `tilt-${k}`,
    nodes: pair(104, [8, 1]),
    lines: [line(k)],
    heldOut: true,
  })),
  {
    name: 'tilt-curved-sup',
    nodes: pair(104, [8, 1]),
    lines: [line('sup'), line('sup')],
    heldOut: true,
  },
]);

/** Graded origins (device px on both axes; S3's +.5 and the integer grid), then the held-out ones. */
export const ROSTER_PHASES = Object.freeze([0.5, 0, 0.25, 0.75]);
/** A cell, CSS px: every case's dots and pieces inside it, cells `gap` apart. */
export const CELL = Object.freeze({ width: 136, height: 44, gap: 4 });
/** frameFull keeps every point METRICS.margin + METRICS.radius (the largest dot's) inside the canvas; the corners and the cells' points keep 1 px more. */
const INSET = METRICS.margin + METRICS.radius + 1;
/** A run end's edge witness bound, device px of tapered ink (k3st tier I; fixed before the A/A reads it). */
export const END_BOUND = 0.5;
/** The causes that make a masked window predeclared hidden (k3st `## Grading` Terminal pieces): a node's dot, the line's own head. */
const HIDDEN = new Set(['node', 'head']);

/**
 * k3st part 4b2, the zoomed staging (the phase plants' cases, `k3-plants.mjs` `K3_STYLE_CONTROLS` `staging`): the corners
 * `spread` × the canvas apart, so the full view's fit sits near 1 / `spread`; then `zoomTo(zoom)` about the canvas
 * point at fractions `at` — the roster reached through two zooms and the pan the second makes, each cell at its zoom-1
 * screen place. A pattern in model px or one rebuilt at the first zoom and reused at the second shows there; at zoom 1
 * neither can.
 */
export const ZOOMED = Object.freeze({
  spread: 2,
  zoom: 0.8,
  at: Object.freeze({ x: 0.3, y: 0.4 }),
});

/**
 * The roster packed into scenes for one canvas and origin: two corner concepts fix a zoom-1 fit (pan = the canvas
 * centre), the cells fill rows below the first corner, each cell's points at its integer origin + `phase` device px.
 * Under `staging` (`ZOOMED`) the corners fix the staging's fit and the camera is the one its `zoomTo` reaches, as the
 * adapter computes it (`src/network/canvas.ts` `zoomAt`); the cells keep their screen places.
 *
 * @param {{ width: number, height: number }} canvas CSS px
 * @param {number} dpr
 * @param {number} phase
 * @param {readonly RosterCase[]} [cases]
 * @param {typeof ZOOMED | null} [staging]
 */
export const rosterScenes = (canvas, dpr, phase, cases = ROSTER, staging = null) => {
  const xs = cases.flatMap((c) => c.nodes.map((n) => n.x));
  const ys = cases.flatMap((c) => c.nodes.map((n) => n.y));
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  if (minX - R < 0 || maxX + R > CELL.width || minY - R < 0 || maxY + R > CELL.height)
    throw new RangeError('roster: a case leaves its cell');
  const centre = { x: canvas.width / 2, y: canvas.height / 2 };
  const top = INSET + R + CELL.gap;
  /** @type {Point[]} */
  const slots = [];
  for (
    let y = Math.max(top, INSET - minY);
    y + CELL.height <= canvas.height - top;
    y += CELL.height + CELL.gap
  )
    for (let x = INSET - minX; x + maxX <= canvas.width - INSET; x += CELL.width + CELL.gap)
      slots.push({ x, y });
  if (slots.length === 0) throw new RangeError('roster: the canvas holds no cell');
  /** @type {{ zoom: number, pan: Point }} */
  let camera = { zoom: 1, pan: centre };
  /** @type {{ zoom: number, pan: Point } | null} */
  let fit = null;
  let corners = [
    { id: 'roster:c1', x: INSET - centre.x, y: INSET - centre.y },
    { id: 'roster:c2', x: canvas.width - INSET - centre.x, y: canvas.height - INSET - centre.y },
  ];
  if (staging !== null) {
    corners = corners.map((c) => ({ ...c, x: c.x * staging.spread, y: c.y * staging.spread }));
    fit = frameFull(syntheticScene(corners, []).layout, canvas);
    const at = { x: staging.at.x * canvas.width, y: staging.at.y * canvas.height };
    const zoom = Math.min(METRICS.maxZoom, Math.max(fit.zoom, staging.zoom));
    camera = {
      zoom,
      pan: {
        x: at.x - ((at.x - fit.pan.x) * zoom) / fit.zoom,
        y: at.y - ((at.y - fit.pan.y) * zoom) / fit.zoom,
      },
    };
  }
  const { zoom, pan } = camera;
  /** A screen place, CSS px, as a model point at the camera. @param {number} x @param {number} y */
  const model = (x, y) =>
    staging === null
      ? { x: x - pan.x, y: y - pan.y }
      : { x: (x - pan.x) / zoom, y: (y - pan.y) / zoom };
  const scenes = [];
  for (let i = 0; i < cases.length; i += slots.length) {
    const nodes = [...corners];
    /** @type {Parameters<typeof syntheticScene>[1][number][]} */
    const lines = [];
    const cells = cases.slice(i, i + slots.length).map((c, j) => {
      const origin = /** @type {Point} */ (slots[j]);
      const ids = new Map(c.nodes.map((n) => [n.id, `${c.name}:${n.id}`]));
      for (const n of c.nodes)
        nodes.push({
          id: /** @type {string} */ (ids.get(n.id)),
          ...model(origin.x + n.x + phase / dpr, origin.y + n.y + phase / dpr),
        });
      const first = lines.length;
      for (const l of c.lines)
        lines.push([
          /** @type {string} */ (ids.get(l.source)),
          /** @type {string} */ (ids.get(l.target)),
          { kind: l.kind, superseded: l.superseded },
        ]);
      const lineIds = c.lines.map((_, k) => `l${String(first + k)}`);
      return {
        case: c,
        origin,
        ids,
        lines: lineIds,
        lit: lineIds.filter((_, k) => c.lines[k]?.lit === true),
      };
    });
    scenes.push({ scene: syntheticScene(nodes, lines), camera, fit, cells });
  }
  return scenes;
};

/** The nearest foot of q on P: its arc length, distance and side (+ = P's left normal). @param {Path} p @param {Point} q */
const footOf = (p, q) => {
  const f = feet(p, q).sort((m, n) => m.d - n.d)[0];
  if (f === undefined) return null;
  const t = Math.min(1, Math.max(0, f.t));
  const at = pointAt(p, t);
  const v =
    p.c === null
      ? { x: p.b.x - p.a.x, y: p.b.y - p.a.y }
      : {
          x: 2 * (p.c.x - p.a.x + t * (p.a.x - 2 * p.c.x + p.b.x)),
          y: 2 * (p.c.y - p.a.y + t * (p.a.y - 2 * p.c.y + p.b.y)),
        };
  const side = Math.sign(v.x * (q.y - at.y) - v.y * (q.x - at.x));
  return { s: arcLength(p, t), d: f.d, n: side * f.d };
};

/**
 * @typedef {{ name: string, test: (x: number, y: number) => boolean, box: { left: number, top: number, right: number, bottom: number } }} Window
 *   a measurement window: device-px pixel centres inside `test`, within `box`
 * @typedef {{ id: string, kind: 'run' | 'disk' | 'strike' | 'core' | 'harmonic', line: string, windows: Window[], run?: { s0: number, s1: number, t0: number, t1: number, prim: Primitive, complete: boolean }, disk?: { c: Point, r: number, s: number, k: number }, strike?: { centre: Point, tangent: Point } }} Piece
 */

/** @param {Point} c @param {number} r */
const boxAround = (c, r) => ({ left: c.x - r, top: c.y - r, right: c.x + r, bottom: c.y + r });

/**
 * A tube window over P's arc [from, to] within `reach` of P (by the nearest foot).
 *
 * @param {string} name @param {Path} p @param {number} from @param {number} to @param {number} reach
 * @returns {Window}
 */
const tube = (name, p, from, to, reach) => {
  const ts = [0, 0.25, 0.5, 0.75, 1].map((f) => from + (to - from) * f);
  const total = arcLength(p);
  const pts = ts.map((s) => {
    // the point at arc length s (bisection over t)
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (arcLength(p, mid) < Math.min(total, Math.max(0, s))) lo = mid;
      else hi = mid;
    }
    return pointAt(p, (lo + hi) / 2);
  });
  const pad = reach + 2;
  return {
    name,
    test: (x, y) => {
      const f = footOf(p, { x, y });
      return f !== null && f.d <= reach && f.s >= from && f.s <= to;
    },
    box: {
      left: Math.min(...pts.map((q) => q.x)) - pad,
      top: Math.min(...pts.map((q) => q.y)) - pad,
      right: Math.max(...pts.map((q) => q.x)) + pad,
      bottom: Math.max(...pts.map((q) => q.y)) + pad,
    },
  };
};

/**
 * One cell's styled gold under one fan option — U3, or the whole mirror of the cell's fan (R6's one legal alternative):
 * each line placed by `expectScene` at its own width, its centreline, its pieces with their measurement windows, and
 * the cell's paint groups.
 *
 * @param {{ nodes: readonly { id: string, x: number, y: number }[] }} layout  the whole scene's
 * @param {ReturnType<typeof rosterScenes>[number]['cells'][number]} cell
 * @param {{ dpr: number, camera: { zoom: number, pan: Point }, option: 'u3' | 'mirror', paint: { edge: readonly number[], highlight: readonly number[], dot: readonly number[] } }} at
 */
export const cellGold = (layout, cell, { dpr, camera, option, paint }) => {
  const rank = new Map(layout.nodes.map((n, i) => [n.id, i]));
  const spec = new Map(
    cell.lines.map((id, k) => [id, /** @type {CellLine} */ (cell.case.lines[k])]),
  );
  /** @param {string} local */
  const global = (local) => /** @type {string} */ (cell.ids.get(local));
  const model = expectScene({
    nodes: layout.nodes,
    lines: cell.lines.map((id) => {
      const l = /** @type {CellLine} */ (spec.get(id));
      return {
        id,
        source: global(l.source),
        target: global(l.target),
        kind: l.kind,
        superseded: l.superseded,
      };
    }),
    camera,
    dpr,
    style: { lit: new Set(cell.lit), rank },
  });
  const pairs = [...model.pairs.values()];
  const placed = pairs.flatMap((p) => {
    const options = model.optionsOf(p);
    const fan = (option === 'mirror' ? options[1] : undefined) ?? options[0];
    if (fan === undefined) throw new Error('roster: a pair has no fan');
    return model.placed(p, fan).map((x) => ({ ...x, pair: p }));
  });
  const nodeDisks = cell.case.nodes.map((n) => {
    const q = /** @type {Point} */ (model.positions.get(global(n.id)));
    return /** @type {Primitive} */ ({
      kind: 'disk',
      c: { x: q.x * dpr, y: q.y * dpr },
      r: R * dpr,
    });
  });
  const groups = [
    {
      name: 'edge',
      colour: paint.edge,
      prims: placed.filter((x) => !x.lit).flatMap((x) => x.prims),
    },
    {
      name: 'highlight',
      colour: paint.highlight,
      prims: placed.filter((x) => x.lit).flatMap((x) => x.prims),
    },
    { name: 'dots', colour: paint.dot, prims: nodeDisks },
  ];
  /** @type {Piece[]} */
  const pieces = [];
  const lines = placed.map((x) => {
    const l = /** @type {CellLine} */ (spec.get(x.id));
    const { stroke, head } = x.line;
    if (stroke.kind !== 'stroke' && stroke.kind !== 'curve')
      throw new Error('roster: a shaft is a stroke or a curve');
    /** @type {Path} */
    const path = { a: stroke.a, c: stroke.kind === 'curve' ? stroke.c : null, b: stroke.b };
    const h = stroke.h;
    const total = arcLength(path);
    const own = [];
    if (l.isolated) {
      if (l.kind === 'implementation')
        for (const [k, run] of dashRuns(path, dpr).entries()) {
          // The line's own styled run (`styledPrimitives` lists the runs first, in dashRuns order): grading
          // reads every primitive but this one as another's, so a rebuilt twin would occlude its own slab.
          const prim = x.prims[k];
          if (prim?.kind !== 'stroke' && prim?.kind !== 'curve')
            throw new Error(`roster: ${x.id}'s run ${String(k)} is no styled run`);
          const L = run.s1 - run.s0;
          const complete = Math.abs(L - 6 * dpr) <= 1e-6;
          /** @type {Window[]} */
          const windows = [];
          if (complete) windows.push(tube('core', path, run.s0 + 1, run.s1 - 1, h + 3));
          if (run.s0 > 0) windows.push(tube('front', path, run.s0 - 1.5, run.s0 + 1.5, h + 1));
          windows.push(tube('rear', path, run.s1 - 1.5, run.s1 + 1.5, h + 1));
          own.push({
            id: `${x.id}#run${String(k)}`,
            kind: /** @type {const} */ ('run'),
            line: x.id,
            windows,
            run: { ...run, prim, complete },
          });
        }
      if (l.kind === 'supporting')
        for (const [k, d] of dotCentres(path, dpr).entries()) {
          const reach = h + 1.5;
          own.push({
            id: `${x.id}#dot${String(k)}`,
            kind: /** @type {const} */ ('disk'),
            line: x.id,
            windows: [
              {
                name: 'disk',
                test: (/** @type {number} */ px, /** @type {number} */ py) =>
                  Math.hypot(px - d.c.x, py - d.c.y) <= reach,
                box: boxAround(d.c, reach + 1),
              },
            ],
            disk: { c: d.c, r: h, s: d.s, k },
          });
        }
      // Strike lobes at ordinary width alone (the highlighted DPR-1 angle stays unassigned).
      if (l.superseded && !x.lit) {
        const axis = (() => {
          const a = model.positions.get(global(l.source));
          const b = model.positions.get(global(l.target));
          const len = a === undefined || b === undefined ? 0 : Math.hypot(b.x - a.x, b.y - a.y);
          return a === undefined || b === undefined || len === 0
            ? { x: 1, y: 0 }
            : { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
        })();
        const { centre, tangent } = strikeBars(path, (2 * h) / dpr, dpr, axis);
        const reach = 5 * dpr;
        own.push({
          id: `${x.id}#strike`,
          kind: /** @type {const} */ ('strike'),
          line: x.id,
          windows: [
            {
              name: 'lobes',
              test: (/** @type {number} */ px, /** @type {number} */ py) => {
                const lx = (px - centre.x) * tangent.x + (py - centre.y) * tangent.y;
                const ly = -(px - centre.x) * tangent.y + (py - centre.y) * tangent.x;
                return (
                  lx !== 0 && Math.abs(lx) <= reach && Math.abs(ly) > h + 1 && Math.abs(ly) <= reach
                );
              },
              box: boxAround(centre, reach * Math.SQRT2 + 2),
            },
          ],
          strike: { centre, tangent },
        });
      }
      if (cell.case.core === true && x.lit && path.c === null)
        own.push({
          id: `${x.id}#core`,
          kind: /** @type {const} */ ('core'),
          line: x.id,
          windows: [tube('core', path, total / 2 - 32 * dpr, total / 2 + 32 * dpr, h + 3)],
        });
    }
    pieces.push(...own);
    // The contract's zero-length and short lines (|P| < 6 CSS on the straight chord, R6 ending P R + 1 short of the
    // target): every piece predeclared hidden, a retrace fan's included.
    const [ends0, ends1] = [l.source, l.target].map((id) => model.positions.get(global(id)));
    const chord =
      ends0 === undefined || ends1 === undefined
        ? 0
        : Math.hypot(ends1.x - ends0.x, ends1.y - ends0.y) - R - R6.rimGap;
    const short = chord < 6;
    return {
      id: x.id,
      spec: l,
      lit: x.lit,
      path,
      h,
      head,
      prims: x.prims,
      pair: x.pair,
      total,
      short,
    };
  });
  return {
    option,
    dpr,
    zoom: camera.zoom,
    placed,
    lines,
    pieces,
    groups,
    nodeDisks,
    fanned: pairs.some((p) => p.forward.length > 1),
  };
};

/**
 * Each piece's windows against every other expected piece, by cause (k3st tier I masks): a node's dot, the line's own
 * head, its own strike, its own other shaft pieces, a line of its pair, a crossing line. A window any cause reaches
 * within 1 device px is masked; a piece is `measured` when a window stays clear, `hidden` when it is predeclared — a
 * short line's, or one whose every window lies under a node's dot or its own head — else `unresolved`.
 *
 * @param {ReturnType<typeof cellGold>} gold
 * @param {{ left: number, top: number, right: number, bottom: number }} region device px
 */
export const maskPieces = (gold, region) => {
  const byLine = new Map(gold.lines.map((l) => [l.id, l]));
  return gold.pieces.map((piece) => {
    const l = /** @type {(typeof gold.lines)[number]} */ (byLine.get(piece.line));
    /** @type {Primitive[]} */
    const strikePrims = l.prims.filter((p) => p.kind === 'polygon' && p !== l.head);
    const ownShaft = gold.pieces
      .filter((q) => q.line === piece.line && q !== piece && q.kind === 'run')
      .map((q) => /** @type {Primitive} */ (q.run?.prim));
    /** @type {[string, Primitive[]][]} */
    const causes = [
      ['node', gold.nodeDisks],
      ['head', [l.head]],
      ['strike', piece.kind === 'strike' ? [] : strikePrims],
      ['shaft', piece.kind === 'run' ? ownShaft : []],
      [
        'sibling',
        gold.lines.filter((m) => m.id !== l.id && m.pair === l.pair).flatMap((m) => m.prims),
      ],
      ['crossing', gold.lines.filter((m) => m.pair !== l.pair).flatMap((m) => m.prims)],
    ];
    const grids = causes
      .filter(([, prims]) => prims.length > 0)
      .map(([cause, prims]) => /** @type {const} */ ([cause, gridOf(prims, 1, region)]));
    const windows = piece.windows.map((w) => {
      /** @type {Set<string>} */
      const hit = new Set();
      for (let y = Math.floor(w.box.top); y <= Math.ceil(w.box.bottom); y++)
        for (let x = Math.floor(w.box.left); x <= Math.ceil(w.box.right); x++) {
          const [cx, cy] = [x + 0.5, y + 0.5];
          if (!w.test(cx, cy)) continue;
          if (cx < region.left || cx > region.right || cy < region.top || cy > region.bottom)
            hit.add('edge');
          for (const [cause, grid] of grids)
            if (!hit.has(cause) && grid.sdf(cx, cy) <= 1) hit.add(cause);
        }
      return { name: w.name, causes: [...hit] };
    });
    const clear = windows.some((w) => w.causes.length === 0);
    const hidden = !clear && (l.short || windows.every((w) => w.causes.some((c) => HIDDEN.has(c))));
    return {
      piece,
      windows,
      status: /** @type {'measured' | 'hidden' | 'unresolved'} */ (
        clear ? 'measured' : hidden ? 'hidden' : 'unresolved'
      ),
    };
  });
};

/** @param {Image} image @param {number} i @param {readonly number[]} fg @param {readonly number[]} bg */
const alphaAt = (image, i, fg, bg) =>
  alphaOf([image.rgba[4 * i] ?? 0, image.rgba[4 * i + 1] ?? 0, image.rgba[4 * i + 2] ?? 0], fg, bg);

/**
 * A run end's edge witness (k3st tier I): Σ(α_obs − α_gold)·clamp(1.5 − |t|, 0, 1) / (2h) over the window's pixels,
 * t = the foot's arc length minus the end's: tapered ink, never read as a displacement.
 *
 * @param {Image} image @param {Point} offset @param {Path} p @param {number} end @param {number} h
 * @param {ReturnType<typeof gridOf>} gold @param {Window} w @param {readonly number[]} fg @param {readonly number[]} bg
 */
export const endWitness = (image, offset, p, end, h, gold, w, fg, bg) => {
  let sum = 0;
  for (let y = Math.floor(w.box.top); y <= Math.ceil(w.box.bottom); y++)
    for (let x = Math.floor(w.box.left); x <= Math.ceil(w.box.right); x++) {
      const [px, py] = [x - offset.x, y - offset.y];
      if (px < 0 || py < 0 || px >= image.width || py >= image.height) continue;
      if (!w.test(x + 0.5, y + 0.5)) continue;
      const f = footOf(p, { x: x + 0.5, y: y + 0.5 });
      if (f === null) continue;
      const weight = Math.min(1, Math.max(0, 1.5 - Math.abs(f.s - end)));
      sum += (alphaAt(image, py * image.width + px, fg, bg) - gridCoverage(gold, x, y)) * weight;
    }
  return sum / (2 * h);
};

/**
 * Grade one cell's capture (a crop of it) under one gold: the band rule over the crop, then each measured piece — a
 * complete run's core slab [1, L − 1) (width ≤ .35, normal ≤ .45) and its clear ends' edge witnesses (≤ END_BOUND), each
 * dot's mass + centroid in its exclusive cell, each dotted line's first harmonic over its clear disks (> 0), each strike's
 * four lobes (mass within max(1, 10 %), centroid ≤ .45, nonempty), a highlighted core's slabs.
 *
 * @param {Image} image @param {Point} offset device px of the crop's (0, 0)
 * @param {ReturnType<typeof cellGold>} gold
 * @param {{ edge: readonly number[], highlight: readonly number[], dot: readonly number[], surface: readonly number[] }} paint
 */
export const gradeCell = (image, offset, gold, paint) => {
  const region = {
    left: offset.x,
    top: offset.y,
    right: offset.x + image.width,
    bottom: offset.y + image.height,
  };
  const band = bandCheck(image, offset, gold.groups, paint.surface);
  const marks = bandFaults(band);
  /** @type {string[]} */
  const faults = [...marks.keys()];
  const masked = maskPieces(gold, region);
  /** @type {Record<string, number>} */
  const masks = {};
  for (const m of masked)
    for (const w of m.windows) for (const c of w.causes) masks[c] = (masks[c] ?? 0) + 1;
  const byLine = new Map(gold.lines.map((l) => [l.id, l]));
  const all = gold.groups.flatMap((g) => g.prims);
  /** @type {Record<string, number>} */
  const read = { runs: 0, ends: 0, dots: 0, harmonics: 0, lobes: 0, cores: 0 };
  /** @type {Record<string, number | null>} */
  const worst = { width: null, centre: null, end: null, dot: null, harmonic: null, lobe: null };
  /** @param {string} key @param {number} v */
  const note = (key, v) => {
    worst[key] = Math.max(worst[key] ?? -Infinity, v);
  };
  for (const { piece, windows, status } of masked) {
    if (status !== 'measured') continue;
    const l = /** @type {(typeof gold.lines)[number]} */ (byLine.get(piece.line));
    const fg = l.lit ? paint.highlight : paint.edge;
    const clear = (/** @type {string} */ name) =>
      windows.find((w) => w.name === name)?.causes.length === 0;
    const windowOf = (/** @type {string} */ name) =>
      /** @type {Window} */ (piece.windows.find((w) => w.name === name));
    if (piece.kind === 'run' && piece.run !== undefined) {
      const { run } = piece;
      const others = all.filter((p) => p !== run.prim);
      if (run.complete && clear('core')) {
        const L = run.s1 - run.s0;
        const [slab] = curveSlabs(image, offset, run.prim, others, {
          from: 1,
          to: L - 1,
          slab: L - 2,
          fg,
          bg: paint.surface,
        });
        if (slab !== undefined && slab.measured) {
          read.runs = (read.runs ?? 0) + 1;
          note('width', slab.width);
          note('centre', slab.centre);
          if (slab.width > BOUNDS.width)
            faults.push(`dash ${piece.id} core width off ${slab.width.toFixed(3)} px`);
          if (slab.centre > BOUNDS.centre)
            faults.push(`dash ${piece.id} core centre off ${slab.centre.toFixed(3)} px`);
        }
      }
      const own = gridOf(l.prims, 0, region);
      for (const [name, end] of /** @type {const} */ ([
        ['front', run.s0],
        ['rear', run.s1],
      ])) {
        if (!clear(name)) continue;
        const e = endWitness(
          image,
          offset,
          l.path,
          end,
          l.h,
          own,
          windowOf(name),
          fg,
          paint.surface,
        );
        read.ends = (read.ends ?? 0) + 1;
        note('end', Math.abs(e));
        if (Math.abs(e) > END_BOUND)
          faults.push(`dash ${piece.id} ${name} edge off ${e.toFixed(3)} px`);
      }
    }
    if (piece.kind === 'strike' && piece.strike !== undefined) {
      const { centre, tangent } = piece.strike;
      const bars = gridOf(
        l.prims.filter((p) => p.kind === 'polygon' && p !== l.head),
        0,
        region,
      );
      const got = lobes(
        (x, y) => {
          const [px, py] = [Math.floor(x - offset.x), Math.floor(y - offset.y)];
          return px < 0 || py < 0 || px >= image.width || py >= image.height
            ? 0
            : alphaAt(image, py * image.width + px, fg, paint.surface);
        },
        { centre, tangent, dpr: gold.dpr, h: l.h },
      );
      const want = lobes((x, y) => gridCoverage(bars, x - 0.5, y - 0.5), {
        centre,
        tangent,
        dpr: gold.dpr,
        h: l.h,
      });
      for (const [k, g] of got.entries()) {
        const w = /** @type {import('./styles.mjs').Moment} */ (want[k]);
        read.lobes = (read.lobes ?? 0) + 1;
        if (!(w.mass > 0)) {
          faults.push(`lobe ${piece.id}/${String(k)}: empty in the gold`);
          continue;
        }
        const off = Math.abs(g.mass - w.mass);
        const at = g.mass > 0 ? Math.hypot(g.x - w.x, g.y - w.y) : Infinity;
        note('lobe', at);
        if (off > Math.max(1, 0.1 * w.mass))
          faults.push(`lobe ${piece.id}/${String(k)}: mass off ${off.toFixed(2)} px²`);
        if (at > BOUNDS.centre)
          faults.push(`lobe ${piece.id}/${String(k)}: centroid off ${at.toFixed(3)} px`);
      }
    }
    if (piece.kind === 'core') {
      const stroke = /** @type {Primitive} */ (l.prims[0]);
      const others = all.filter((p) => p !== stroke);
      const slabs = curveSlabs(image, offset, stroke, others, {
        from: l.total / 2 - 32 * gold.dpr,
        to: l.total / 2 + 32 * gold.dpr,
        slab: 8 * gold.dpr,
        fg,
        bg: paint.surface,
      });
      for (const [k, s] of slabs.entries()) {
        if (!s.measured) continue;
        read.cores = (read.cores ?? 0) + 1;
        note('width', s.width);
        note('centre', s.centre);
        if (s.width > BOUNDS.width)
          faults.push(`core ${piece.id} slab ${String(k)} width off ${s.width.toFixed(3)} px`);
        if (s.centre > BOUNDS.centre)
          faults.push(`core ${piece.id} slab ${String(k)} centre off ${s.centre.toFixed(3)} px`);
      }
    }
  }
  // Dots: per line, every disk in the exclusive cells of its own train; the measured ones graded.
  for (const l of gold.lines) {
    const disks = masked.filter((m) => m.piece.line === l.id && m.piece.kind === 'disk');
    if (disks.length === 0) continue;
    const fg = l.lit ? paint.highlight : paint.edge;
    const inventory = diskInventory(
      image,
      offset,
      disks.map((m) => /** @type {{ c: Point, r: number }} */ (m.piece.disk)),
      { fg, bg: paint.surface },
    );
    for (const [k, m] of disks.entries()) {
      if (m.status !== 'measured') continue;
      const d = /** @type {(typeof inventory)[number]} */ (inventory[k]);
      read.dots = (read.dots ?? 0) + 1;
      note('dot', d.off);
      if (!d.ok)
        faults.push(
          `dot ${m.piece.id}: ${Math.abs(d.mass - d.gold) > Math.max(1, 0.1 * d.gold) ? `mass off ${(d.mass - d.gold).toFixed(2)} px²` : `centroid off ${d.off.toFixed(3)} px`}`,
        );
    }
    // The first harmonic over the longest stretch of clear disks, whole periods.
    let [best, start] = [/** @type {number[]} */ ([]), 0];
    for (let k = 0; k <= disks.length; k++)
      if (k === disks.length || disks[k]?.status !== 'measured') {
        if (k - start > best.length) best = disks.slice(start, k).map((_, j) => start + j);
        start = k + 1;
      }
    if (best.length >= 2) {
      const first = /** @type {{ s: number }} */ (
        disks[/** @type {number} */ (best[0])]?.piece.disk
      );
      const last = /** @type {{ s: number }} */ (
        disks[/** @type {number} */ (best.at(-1))]?.piece.disk
      );
      const from = first.s - 2 * gold.dpr;
      const to = last.s + 2 * gold.dpr;
      const v = harmonic(image, offset, l.path, {
        fg,
        bg: paint.surface,
        dpr: gold.dpr,
        from,
        to,
        h: l.h,
      });
      read.harmonics = (read.harmonics ?? 0) + 1;
      worst.harmonic = Math.min(worst.harmonic ?? Infinity, v);
      if (!(v > 0))
        faults.push(
          `harmonic ${l.id}: phase sign ${v.toFixed(3)} over [${from.toFixed(1)}, ${to.toFixed(1)}]`,
        );
    }
  }
  const unresolved = masked.filter((m) => m.status === 'unresolved').map((m) => m.piece.id);
  const hidden = masked.filter((m) => m.status === 'hidden').map((m) => m.piece.id);
  return { faults, marks, band, masks, read, worst, unresolved, hidden, pieces: masked.length };
};

/** @param {Image} image @param {{ left: number, top: number, right: number, bottom: number }} r device px */
const crop = (image, r) => {
  const x0 = Math.max(0, Math.floor(r.left));
  const y0 = Math.max(0, Math.floor(r.top));
  const x1 = Math.min(image.width, Math.ceil(r.right));
  const y1 = Math.min(image.height, Math.ceil(r.bottom));
  const rgba = new Uint8Array(4 * (x1 - x0) * (y1 - y0));
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++)
      for (let c = 0; c < 4; c++)
        rgba[4 * ((y - y0) * (x1 - x0) + (x - x0)) + c] =
          image.rgba[4 * (y * image.width + x) + c] ?? 0;
  return { image: { width: x1 - x0, height: y1 - y0, rgba }, offset: { x: x0, y: y0 } };
};

/**
 * Grade a cell under each fan option it admits (U3; the whole mirror where it holds a fan) and keep the reading with
 * the fewest faults, then the fewest unresolved pieces.
 *
 * @param {Image} image the whole capture, device px from the host's corner
 * @param {{ nodes: readonly { id: string, x: number, y: number }[] }} layout
 * @param {ReturnType<typeof rosterScenes>[number]['cells'][number]} cell
 * @param {{ dpr: number, camera: { zoom: number, pan: Point }, paint: { edge: readonly number[], highlight: readonly number[], dot: readonly number[], surface: readonly number[] } }} at
 */
export const readCell = (image, layout, cell, { dpr, camera, paint }) => {
  const area = crop(image, {
    left: cell.origin.x * dpr - 2,
    top: cell.origin.y * dpr - 2,
    right: (cell.origin.x + CELL.width) * dpr + 3,
    bottom: (cell.origin.y + CELL.height) * dpr + 3,
  });
  const readings = /** @type {const} */ (['u3', 'mirror']).flatMap((option) => {
    const gold = cellGold(layout, cell, { dpr, camera, option, paint });
    if (option === 'mirror' && !gold.fanned) return [];
    return [{ option, gold, grade: gradeCell(area.image, area.offset, gold, paint) }];
  });
  readings.sort(
    (a, b) =>
      a.grade.faults.length - b.grade.faults.length ||
      a.grade.unresolved.length - b.grade.unresolved.length,
  );
  const best = /** @type {(typeof readings)[number]} */ (readings[0]);
  return { option: best.option, ...best.grade };
};

/**
 * The sha256 of a cell's crop (readCell's region), RGB alone.
 *
 * @param {Image} image @param {{ origin: Point }} cell @param {number} dpr
 */
const cellDigest = (image, cell, dpr) => {
  const hash = createHash('sha256');
  const x0 = Math.max(0, Math.floor(cell.origin.x * dpr - 2));
  const y0 = Math.max(0, Math.floor(cell.origin.y * dpr - 2));
  const x1 = Math.min(image.width, Math.ceil((cell.origin.x + CELL.width) * dpr + 3));
  const y1 = Math.min(image.height, Math.ceil((cell.origin.y + CELL.height) * dpr + 3));
  const row = new Uint8Array((x1 - x0) * 3);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++)
      for (let k = 0; k < 3; k++)
        row[3 * (x - x0) + k] = image.rgba[4 * (y * image.width + x) + k] ?? 0;
    hash.update(row);
  }
  return hash.digest('hex');
};

/**
 * Stage the roster through the arm's own \`show\` (and its \`highlight\` where the arm draws styles): per origin, each scene
 * shown, its lit lines highlighted, captured in device px, shown again for K3b's A/A, its camera read apart; then each
 * cell read. An arm outside \`STYLED\` is graded on nothing but repeatability: its cells read \`measured\`.
 *
 * k3st `## Controls`: `only` (a control's cases) stages the scenes holding them alone, packed as the whole roster packs
 * them, and reads those cells; each result carries its cell's crop digest, the landed delta a control compares with its
 * clean case's.
 *
 * k3st part 4b2: `staging` (`ZOOMED`) stages the scenes at the zoomed staging — shown, then zoomed through `zoomTo` — its
 * cases named `roster-zoomed:<case>`.
 *
 * @param {import('./k3.mjs').Harness} h
 * @param {readonly number[]} phases
 * @param {ReadonlySet<string> | null} [only]
 * @param {typeof ZOOMED | null} [staging]
 */
export const rosterCases = async (h, phases, only = null, staging = null) => {
  const { page, dpr } = h;
  const box = await page.evaluate(() => window.budget.hostBox());
  if (!Number.isInteger(box.x * dpr) || !Number.isInteger(box.y * dpr))
    h.refuse(`input: graph host at ${String(box.x)}, ${String(box.y)} CSS px, off the device grid`);
  const canvas = { width: box.width, height: box.height };
  const styled = /** @type {readonly string[]} */ (STYLED).includes(h.arm ?? 'canvas');
  const paint = {
    edge: h.gold('--graph-edge'),
    highlight: h.gold('--graph-highlight'),
    dot: h.gold('--concept-other'),
    surface: h.gold('--surface-sunken'),
  };
  const clip = { x: box.x, y: box.y, width: box.width, height: box.height };
  const results = [];
  for (const phase of phases)
    for (const [k, s] of rosterScenes(canvas, dpr, phase, ROSTER, staging).entries()) {
      if (only !== null && !s.cells.some((c) => only.has(c.case.name))) continue;
      const fit = frameFull(s.scene.layout, canvas);
      const want = s.fit ?? s.camera;
      if (
        fit.zoom !== want.zoom ||
        (s.fit === null && fit.zoom !== 1) ||
        Math.abs(fit.pan.x - want.pan.x) > 1e-9 ||
        Math.abs(fit.pan.y - want.pan.y) > 1e-9
      )
        h.refuse(
          s.fit === null
            ? "content: the roster scene is not the corners' zoom-1 fit"
            : "content: the zoomed roster scene is not its corners' fit",
        );
      const lit = s.cells.flatMap((c) => c.lit);
      const shot = async () => {
        await h.show(s.scene);
        if (staging !== null) {
          const at = [s.camera.zoom, staging.at.x * box.width, staging.at.y * box.height];
          const before = await page.evaluate(
            ([z, x, y]) => window.budget.zoomTo(z, x, y),
            /** @type {[number, number, number]} */ (at),
          );
          await page.waitForFunction((n) => window.budget.drawMarks() > n, before);
        }
        if (styled && lit.length > 0) {
          const before = await page.evaluate((ids) => window.budget.highlight(ids), lit);
          await page.waitForFunction((n) => window.budget.drawMarks() > n, before);
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
        return page.screenshot({ type: 'png', scale: 'device', clip });
      };
      const png = await shot();
      h.save(`roster${staging === null ? '' : '-zoomed'}-${String(phase)}-${String(k)}`, png);
      const image = decodePng(png);
      if (
        image.width !== Math.round(box.width * dpr) ||
        image.height !== Math.round(box.height * dpr)
      )
        h.refuse(
          `input: capture ${String(image.width)}×${String(image.height)} is not the canvas's device size`,
        );
      const again = decodePng(await shot());
      let repeat = again.rgba.length === image.rgba.length ? 0 : Infinity;
      for (let i = 0; i < image.rgba.length && repeat !== Infinity; i++)
        if (again.rgba[i] !== image.rgba[i]) repeat += 1;
      const reported = await page.evaluate(() => window.budget.camera());
      const cameraOff =
        reported === null
          ? Infinity
          : Math.max(
              Math.abs(reported.zoom - s.camera.zoom) * 1000,
              Math.abs(reported.pan.x - s.camera.pan.x),
              Math.abs(reported.pan.y - s.camera.pan.y),
            );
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
      for (const cell of s.cells) {
        if (only !== null && !only.has(cell.case.name)) continue;
        const r = readCell(image, s.scene.layout, cell, {
          dpr,
          camera: s.camera,
          paint,
        });
        const path = [
          ...(repeat !== 0 ? [`repeat: ${String(repeat)} bytes differ between two showings`] : []),
          ...(cameraOff > 1e-6
            ? [`camera: reported off the predicted fit by ${cameraOff.toExponential(2)}`]
            : []),
          ...(integrity !== null && integrity !== 0
            ? [`capture: ${String(integrity)} channels differ from the backing`]
            : []),
        ];
        results.push({
          ...r,
          name: `roster${staging === null ? '' : '-zoomed'}:${cell.case.name}`,
          phase,
          heldOut: cell.case.heldOut === true || phase === 0.25 || phase === 0.75,
          styled,
          repeat,
          cameraOff,
          integrity,
          // A styled cell grades; another arm's cell reads measured, its path checks alone graded.
          faults: styled ? [...path, ...r.faults] : path,
          measured: styled ? [] : r.faults,
          off: new Set(r.band.keys.keys()),
          digest: cellDigest(image, cell, dpr),
          canvas,
        });
      }
    }
  return results;
};
