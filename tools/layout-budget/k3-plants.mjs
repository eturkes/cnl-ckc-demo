// k3st `## Controls`, tier I: each defect planted on the styled gold's own pieces and rasterized on the CPU (box filter,
// 16 × 16 lattice), the control table binding each glref plant to its roster cases and named witness, and the manifest
// that reads every binding on the CPU raster before any run — a family whose plant moves no pixel of its case, or whose
// witness never refuses it there, reads VACUOUS. glref builds the same defects apart, from its own arc length
// (`glref-styles.ts` `STYLE_PLANTS`), so the two constructions meet only in the grade.
import { beyondClean, gridOf, latticeCoverage } from './fidelity.mjs';
import { CELL, ZOOMED, cellGold, readCell, rosterScenes } from './k3-roster.mjs';
import { phasedShaft, restarts } from './phase-plants.mjs';
import { arcLength, atLength, pointAt, runPrimitive, tangentAt } from './styles.mjs';

/**
 * @typedef {import('./fidelity.mjs').Primitive} Primitive
 * @typedef {{ x: number, y: number }} Point
 * @typedef {{ width: number, height: number, dpr: number }} Canvas  CSS px
 * @typedef {ReturnType<typeof rosterScenes>[number]} Scene
 * @typedef {Scene['cells'][number]} Cell
 * @typedef {ReturnType<typeof cellGold>} Gold
 * @typedef {Gold['lines'][number]} Line
 * @typedef {{ edge: readonly number[], highlight: readonly number[], dot: readonly number[], surface: readonly number[] }} Paint
 * @typedef {{ x0: number, y0: number, x1: number, y1: number }} Clip  device px
 * @typedef {{ colour: readonly number[], prims: readonly Primitive[], clip?: Clip }} Group
 */

/** A cell's grading region, device px (`readCell`'s crop). @param {Cell} cell @param {number} dpr */
export const cellRegion = (cell, dpr) => ({
  left: cell.origin.x * dpr - 2,
  top: cell.origin.y * dpr - 2,
  right: (cell.origin.x + CELL.width) * dpr + 3,
  bottom: (cell.origin.y + CELL.height) * dpr + 3,
});

/** A colour 2 codes off on its red channel (down at the top of the range), as glref's and `arm-faults.ts`' plants. @param {readonly number[]} c */
export const twoCodes = ([r = 0, g = 0, b = 0]) => [r >= 254 ? r - 2 : r + 2, g, b];

/** @param {Line} l */
export const headOf = (l) => l.prims.filter((p) => p === l.head);
/** @param {Line} l */
export const strikeOf = (l) => l.prims.filter((p) => p.kind === 'polygon' && p !== l.head);

/**
 * The cell's paint groups in k3st's order (edge, highlight, dots); `shaft` replaces a line's primitives (a geometry
 * plant); `colour` names a colour plant, whose pieces paint 2 codes off — the highlighted group, or each line group's
 * heads or strikes drawn after it; `under` paints the highlighted group first (`hl-under`); `clip` draws each line as a
 * group of its own under its clip (part 4c's `2d-clip`).
 *
 * @param {Gold} gold @param {Paint} paint
 * @param {{ shaft?: (l: Line) => readonly Primitive[] | undefined, colour?: 'hl-colour' | 'head-colour' | 'strike-colour', under?: boolean, clip?: (l: Line) => Clip }} [plant]
 * @returns {Group[]}
 */
export const groupsOf = (
  gold,
  paint,
  { shaft = () => undefined, colour, under = false, clip } = {},
) => {
  if (clip !== undefined)
    return [
      ...[false, true].flatMap((lit) =>
        gold.lines
          .filter((l) => l.lit === lit)
          .map((l) => ({
            colour: lit ? paint.highlight : paint.edge,
            prims: shaft(l) ?? l.prims,
            clip: clip(l),
          })),
      ),
      { colour: paint.dot, prims: gold.nodeDisks },
    ];
  /** @param {Line} l @returns {readonly Primitive[]} */
  const apart = (l) =>
    colour === 'head-colour' ? headOf(l) : colour === 'strike-colour' ? strikeOf(l) : [];
  /** @param {boolean} lit @returns {Group[]} */
  const line = (lit) => {
    const lines = gold.lines.filter((l) => l.lit === lit);
    const prims = lines.flatMap((l) => {
      const all = shaft(l) ?? l.prims;
      const off = apart(l);
      return all.filter((p) => !off.includes(p));
    });
    const base = lit ? paint.highlight : paint.edge;
    return [
      { colour: colour === 'hl-colour' && lit ? twoCodes(base) : base, prims },
      ...(colour === 'head-colour' || colour === 'strike-colour'
        ? [{ colour: twoCodes(base), prims: lines.flatMap(apart) }]
        : []),
    ];
  };
  const lines = under ? [...line(true), ...line(false)] : [...line(false), ...line(true)];
  return [...lines, { colour: paint.dot, prims: gold.nodeDisks }];
};

/**
 * `latticeCoverage` under a clip rectangle: a pixel the clip leaves whole keeps its coverage, one it cuts counts the
 * lattice samples inside both the union and the clip, one outside it reads 0.
 *
 * @param {readonly Primitive[]} prims @param {{ left: number, top: number, right: number, bottom: number }} r @param {Clip} clip
 */
const clippedCoverage = (prims, r, clip) => {
  const whole = latticeCoverage(prims, r);
  const grid = gridOf(prims, 1, r);
  /** @param {number} px @param {number} py */
  return (px, py) => {
    if (px + 1 <= clip.x0 || px >= clip.x1 || py + 1 <= clip.y0 || py >= clip.y1) return 0;
    if (px >= clip.x0 && px + 1 <= clip.x1 && py >= clip.y0 && py + 1 <= clip.y1)
      return whole(px, py);
    let n = 0;
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++) {
        const [x, y] = [px + (i + 0.5) / 16, py + (j + 0.5) / 16];
        if (x >= clip.x0 && x <= clip.x1 && y >= clip.y0 && y <= clip.y1 && grid.sdf(x, y) <= 0)
          n += 1;
      }
    return n / 256;
  };
};

/**
 * A whole-canvas capture holding one cell: the surface, then each paint group mixed over it in order, rounded to codes.
 *
 * @param {Canvas} canvas @param {Cell} cell @param {readonly Group[]} groups @param {Paint} paint
 */
export const cpuCapture = (canvas, cell, groups, paint) => {
  const { dpr } = canvas;
  const [width, height] = [Math.round(canvas.width * dpr), Math.round(canvas.height * dpr)];
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    paint.surface.forEach((v, k) => (rgba[4 * i + k] = v));
    rgba[4 * i + 3] = 255;
  }
  const r = cellRegion(cell, dpr);
  const [x0, y0] = [Math.floor(r.left), Math.floor(r.top)];
  const [x1, y1] = [Math.ceil(r.right), Math.ceil(r.bottom)];
  const mixed = new Float64Array((x1 - x0) * (y1 - y0) * 3);
  for (let i = 0; i < (x1 - x0) * (y1 - y0); i++)
    paint.surface.forEach((v, k) => (mixed[3 * i + k] = v));
  for (const g of groups) {
    if (g.prims.length === 0) continue;
    const cover =
      g.clip === undefined ? latticeCoverage(g.prims, r) : clippedCoverage(g.prims, r, g.clip);
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const a = cover(x, y);
        if (a === 0) continue;
        const i = (y - y0) * (x1 - x0) + (x - x0);
        g.colour.forEach((v, k) => {
          const was = mixed[3 * i + k] ?? 0;
          mixed[3 * i + k] = was + (v - was) * a;
        });
      }
  }
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y - y0) * (x1 - x0) + (x - x0);
      for (let k = 0; k < 3; k++) rgba[4 * (y * width + x) + k] = Math.round(mixed[3 * i + k] ?? 0);
    }
  return { width, height, rgba };
};

/**
 * A line's runs [period·k + shift, period·k + shift + on] CSS ∩ [0, |P|], butt-ended; `rear` moves each run's rear end
 * (device px).
 *
 * @param {Line} l @param {number} dpr @param {number} on @param {number} period @param {number} [shift] @param {number} [rear]
 * @returns {Primitive[]}
 */
export const runs = (l, dpr, on, period, shift = 0, rear = 0) => {
  /** @type {Primitive[]} */
  const out = [];
  for (let k = 0; (period * k + shift) * dpr <= l.total; k++) {
    const s0 = (period * k + shift) * dpr;
    const s1 = Math.min((period * k + shift + on) * dpr + rear, l.total);
    if (s1 > s0)
      out.push(runPrimitive(l.path, { t0: atLength(l.path, s0), t1: atLength(l.path, s1) }, l.h));
  }
  return out;
};
/** Disks of the line's half-width at arc lengths `ss` (device px). @param {Line} l @param {readonly number[]} ss @returns {Primitive[]} */
export const disks = (l, ss) =>
  ss
    .filter((s) => s >= 0 && s <= l.total + 1e-9)
    .map((s) => ({ kind: 'disk', c: pointAt(l.path, atLength(l.path, s)), r: l.h }));
/** Arc lengths step·k + shift CSS on the line, device px. @param {number} step @param {number} dpr @param {Line} l @param {number} [shift] */
export const every = (step, dpr, l, shift = 0) =>
  Array.from(
    { length: Math.floor((l.total / dpr - shift) / step + 1e-9) + 1 },
    (_, k) => (step * k + shift) * dpr,
  );
/**
 * Two butt bars 8 CSS long, the line's width, centred at `c`, turned ±turn from `u`.
 *
 * @param {Point} c @param {Point} u @param {number} turn @param {Line} l @param {number} dpr @returns {Primitive[]}
 */
export const bars = (c, u, turn, l, dpr) =>
  [turn, -turn].map((a) => {
    const ux = u.x * Math.cos(a) - u.y * Math.sin(a);
    const uy = u.x * Math.sin(a) + u.y * Math.cos(a);
    const [len, h] = [4 * dpr, l.h];
    return {
      kind: 'polygon',
      p: [
        { x: c.x - ux * len - uy * h, y: c.y - uy * len + ux * h },
        { x: c.x + ux * len - uy * h, y: c.y + uy * len + ux * h },
        { x: c.x + ux * len + uy * h, y: c.y + uy * len - ux * h },
        { x: c.x - ux * len + uy * h, y: c.y - uy * len - ux * h },
      ],
    };
  });
/** The gold's strike frame (centre + unit tangent). @param {Gold} gold */
export const strikeFrame = (gold) => {
  const piece = gold.pieces.find((p) => p.kind === 'strike');
  if (piece?.strike === undefined) throw new Error('the case carries no strike piece');
  return piece.strike;
};

/** The disk `dot-missing` leaves out and `dot-extra` adds half a step past (glref-styles' `PLANTED_DOT`). */
const PLANTED_DOT = 13;
/**
 * A plant on the gold's pieces: `shaft` replaces a line's primitives, `colour` paints pieces 2 codes off, `under` paints
 * the highlighted group first, `clip` clips each line apart (part 4c).
 *
 * @typedef {{ shaft?: (l: Line, dpr: number, gold: Gold) => readonly Primitive[] | undefined, colour?: 'hl-colour' | 'head-colour' | 'strike-colour', under?: true, clip?: (l: Line) => Clip }} GoldPlant
 */
/** @param {Line} l */
const unstruck = (l) => l.prims.filter((p) => !strikeOf(l).includes(p));
/**
 * A patterned line's shaft under a phase plant (`phase-plants.mjs`), its strike and head kept; a recommendation unchanged.
 *
 * @param {Line} l @param {number} dpr @param {readonly number[]} starts @param {number} [scale]
 */
const phased = (l, dpr, starts, scale = 1) =>
  l.spec.kind === 'recommendation'
    ? undefined
    : [...phasedShaft(l.path, l.spec.kind, l.h, dpr, starts, scale), ...strikeOf(l), ...headOf(l)];
/** The strike's frame `ds` device px along P past its midpoint (the gold's own arc length). @param {Line} l @param {number} ds */
const strikeAt = (l, ds) => {
  const total = arcLength(l.path);
  const t = total === 0 ? 0 : atLength(l.path, total / 2 + ds);
  return { centre: pointAt(l.path, t), tangent: tangentAt(l.path, t) };
};

/**
 * Each tier I plant on the gold's own pieces: a line → its planted primitives (`undefined` = unchanged), or a colour
 * plant. Built from the gold's decomposition (`runs`, `disks`, `bars`), never glref's.
 *
 * @type {Readonly<Record<string, GoldPlant>>}
 */
export const GOLD_PLANTS = Object.freeze({
  'dash-phase': {
    shaft: (l, dpr) =>
      l.spec.kind === 'implementation'
        ? [...runs(l, dpr, 6, 10, 2), ...strikeOf(l), ...headOf(l)]
        : l.spec.kind === 'supporting'
          ? [...disks(l, every(4, dpr, l, 2)), ...strikeOf(l), ...headOf(l)]
          : undefined,
  },
  'dash-length': {
    shaft: (l, dpr) =>
      l.spec.kind === 'implementation'
        ? [...runs(l, dpr, 7, 10), ...strikeOf(l), ...headOf(l)]
        : undefined,
  },
  'dash-end+': {
    shaft: (l, dpr) =>
      l.spec.kind === 'implementation'
        ? [...runs(l, dpr, 6, 10, 0, 1), ...strikeOf(l), ...headOf(l)]
        : undefined,
  },
  'dash-end-': {
    shaft: (l, dpr) =>
      l.spec.kind === 'implementation'
        ? [...runs(l, dpr, 6, 10, 0, -1), ...strikeOf(l), ...headOf(l)]
        : undefined,
  },
  'dots-dashed': {
    shaft: (l, dpr) => {
      if (l.spec.kind !== 'supporting') return undefined;
      const caps = every(5, dpr, l).flatMap((s) => [s, Math.min(s + 1.5 * dpr, l.total)]);
      return [...runs(l, dpr, 1.5, 5), ...disks(l, caps), ...strikeOf(l), ...headOf(l)];
    },
  },
  'kind-swap': {
    shaft: (l, dpr) =>
      l.spec.kind === 'supporting'
        ? [...runs(l, dpr, 6, 10), ...strikeOf(l), ...headOf(l)]
        : l.spec.kind === 'implementation'
          ? [...disks(l, every(4, dpr, l)), ...strikeOf(l), ...headOf(l)]
          : undefined,
  },
  solid: {
    shaft: (l) =>
      l.spec.kind === 'recommendation'
        ? undefined
        : [runPrimitive(l.path, { t0: 0, t1: 1 }, l.h), ...strikeOf(l), ...headOf(l)],
  },
  'strike-none': { shaft: (l) => l.prims.filter((p) => !strikeOf(l).includes(p)) },
  'strike-shift': {
    shaft: (l, dpr) => {
      if (strikeOf(l).length === 0) return undefined;
      const { centre, tangent } = strikeAt(l, 2 * dpr);
      return [...unstruck(l), ...bars(centre, tangent, Math.PI / 3, l, dpr)];
    },
  },
  'strike-angle': {
    shaft: (l, dpr) => {
      if (strikeOf(l).length === 0) return undefined;
      const { centre, tangent } = strikeAt(l, 0);
      return [...unstruck(l), ...bars(centre, tangent, Math.PI / 4, l, dpr)];
    },
  },
  'strike-all': {
    shaft: (l, dpr) => {
      if (strikeOf(l).length > 0) return undefined;
      const { centre, tangent } = strikeAt(l, 0);
      return [...l.prims, ...bars(centre, tangent, Math.PI / 3, l, dpr)];
    },
  },
  'hl-width': {
    shaft: (l, dpr) =>
      l.lit && l.path.c === null
        ? [{ kind: 'stroke', a: l.path.a, b: l.path.b, h: dpr }, ...strikeOf(l), ...headOf(l)]
        : undefined,
  },
  'dot-missing': {
    shaft: (l, dpr) =>
      l.spec.kind === 'supporting'
        ? [
            ...disks(
              l,
              every(4, dpr, l).filter((_, k) => k !== PLANTED_DOT),
            ),
            ...strikeOf(l),
            ...headOf(l),
          ]
        : undefined,
  },
  'dot-extra': {
    shaft: (l, dpr) =>
      l.spec.kind === 'supporting'
        ? [
            ...disks(l, [...every(4, dpr, l), (4 * PLANTED_DOT + 2) * dpr]),
            ...strikeOf(l),
            ...headOf(l),
          ]
        : undefined,
  },
  'hl-colour': { colour: 'hl-colour' },
  'head-colour': { colour: 'head-colour' },
  'strike-colour': { colour: 'strike-colour' },
  'hl-under': { under: true },
  'phase-piece': { shaft: (l, dpr) => phased(l, dpr, restarts(l.path, 'phase-piece', { dpr })) },
  'phase-tile': { shaft: (l, dpr) => phased(l, dpr, restarts(l.path, 'phase-tile', { dpr })) },
  'phase-zoom': { shaft: (l, dpr, gold) => phased(l, dpr, [0], gold.zoom) },
});

/**
 * A control table: each plant → its case families (`K3_STYLE_CONTROLS`, part 4c's `K3_FORCED_2D_CONTROLS`).
 *
 * @typedef {Readonly<Record<string, readonly { label?: string, cases: readonly string[], expect: RegExp, dprs?: readonly number[], blind?: readonly { dpr: number, phase: number }[], staging?: 'zoomed' }[]>>} StyleControlTable
 */

/**
 * k3st `## Controls`, tier I: each glref plant → its case families, each family its roster cases at both graded origins and the
 * witness that must refuse the plant there beyond the clean case (`gradeControl`). `dprs` binds a family to the canvases
 * whose manifest shows its witness live (`head-colour` + `strike-colour`: a resolved solid pixel on the piece). The
 * `blind` declares the cells (DPR, origin) where a family's witness has no graded pixel, which read `unmeasured`
 * (`## Grading`: a case with no graded gap pixel reads unmeasured for extra-ink controls there); the manifest holds each
 * declaration to the gold. `staging: 'zoomed'` stages a family's cases at `ZOOMED` (part 4b2: the phase plants). The state
 * rows (`hl-residue`, `hl-show`, `hl-drop-*`, `kind-*`), the whole-scene style rows (`phase-clip`, `phase-zoom`'s band,
 * `fold-cut`) and the forced-2D row are graded elsewhere.
 *
 * @type {StyleControlTable}
 */
export const K3_STYLE_CONTROLS = Object.freeze({
  'dash-phase': [
    {
      label: 'dashes',
      cases: ['straight-imp'],
      expect: /^dash l\d+#run\d+ (front|rear) edge off/u,
    },
    { label: 'dots', cases: ['straight-sup'], expect: /^harmonic l\d+: phase sign/u },
  ],
  'dash-length': [{ cases: ['straight-imp'], expect: /^dash l\d+#run\d+ rear edge off/u }],
  'dash-end+': [{ cases: ['straight-imp'], expect: /^dash l\d+#run\d+ rear edge off/u }],
  'dash-end-': [{ cases: ['straight-imp'], expect: /^dash l\d+#run\d+ rear edge off/u }],
  'dots-dashed': [{ cases: ['straight-sup'], expect: /^dot l\d+#dot\d+: (mass|centroid) off/u }],
  'kind-swap': [
    {
      label: 'dots drawn dashed',
      cases: ['straight-sup'],
      expect: /^dot l\d+#dot\d+: (mass|centroid) off/u,
    },
    { label: 'dashes drawn dotted', cases: ['straight-imp'], expect: /^band (edge|background): /u },
  ],
  solid: [
    { label: 'dashes', cases: ['straight-imp'], expect: /^band (edge|background): /u },
    // At DPR 1 on the integer grid every gap pixel between 1.5 px dots 4 px apart lies in the 1 px band: no graded gap.
    {
      label: 'dots',
      cases: ['straight-sup'],
      expect: /^band (edge|background): /u,
      blind: [{ dpr: 1, phase: 0 }],
    },
  ],
  'strike-none': [{ cases: ['struck-rec'], expect: /^lobe l\d+#strike\/\d: mass off/u }],
  'strike-shift': [{ cases: ['struck-rec'], expect: /^lobe l\d+#strike\/\d: centroid off/u }],
  'strike-angle': [{ cases: ['struck-rec'], expect: /^lobe l\d+#strike\/\d: centroid off/u }],
  'strike-all': [{ cases: ['straight-rec'], expect: /^band (edge|background): /u }],
  'hl-colour': [{ cases: ['hl-core'], expect: /^band highlight: /u }],
  'hl-width': [{ cases: ['hl-core'], expect: /^core l\d+#core slab \d+ width off/u }],
  'dot-missing': [{ cases: ['straight-sup'], expect: /^dot l\d+#dot13: mass off/u }],
  'dot-extra': [
    {
      label: 'gap band',
      cases: ['straight-sup'],
      expect: /^band background: /u,
      blind: [{ dpr: 1, phase: 0 }],
    },
    // Per-disk mass reads h + 1.5 device px round each disk: a disk half a step off lies past it at DPR 2 and 3.
    {
      label: 'per-disk mass',
      cases: ['straight-sup'],
      expect: /^dot l\d+#dot1[34]: (mass|centroid) off/u,
      dprs: [1],
    },
  ],
  'head-colour': [{ cases: ['straight-rec'], expect: /^band edge: /u }],
  'strike-colour': [
    { label: 'ordinary', cases: ['struck-rec'], expect: /^band edge: /u, dprs: [2, 3] },
    { label: 'highlighted', cases: ['hl-struck-cross'], expect: /^band highlight: /u },
  ],
  // At DPR 1 on the integer grid the vertical line's 1 px covers two half columns, each inside its band: no graded pixel.
  'hl-under': [
    {
      label: 'crossing',
      cases: ['hl-cross'],
      expect: /^band highlight: /u,
      blind: [{ dpr: 1, phase: 0 }],
    },
    { label: 'struck crossing', cases: ['hl-struck-cross'], expect: /^band highlight: /u },
  ],
  // The dots' witness per plant, each live on every cell of the manifest: the harmonic reads phase-tile's restarts (the
  // per-disk read misses them at DPR 1, origin +.5); the per-disk read phase-piece's and phase-zoom's (the harmonic reads
  // phase-zoom's drifting phase near zero, and none at DPR 1 on the integer grid).
  ...Object.fromEntries(
    /** @type {const} */ ([
      ['phase-piece', /^dot l\d+#dot\d+: (mass|centroid) off/u],
      ['phase-tile', /^harmonic l\d+: phase sign/u],
      ['phase-zoom', /^dot l\d+#dot\d+: (mass|centroid) off/u],
    ]).map(([plant, dots]) => [
      plant,
      [
        {
          label: 'dashes',
          cases: ['curved-imp'],
          expect: /^dash l\d+#run\d+ (front|rear) edge off/u,
          staging: /** @type {const} */ ('zoomed'),
        },
        {
          label: 'dots',
          cases: ['curved-sup'],
          expect: dots,
          staging: /** @type {const} */ ('zoomed'),
        },
      ],
    ]),
  ),
});

/** The origins the controls plant at: S3's +.5 device px, then the integer grid — the roster's graded origins. */
export const CONTROL_PHASES = Object.freeze([0.5, 0]);

/** A family's control name: the plant, with its label where the plant binds several families. @param {string} plant @param {{ label?: string }} family */
export const controlName = (plant, family) =>
  family.label === undefined ? plant : `${plant} (${family.label})`;

/**
 * The families bound on a canvas (`dprs`), each with its control name.
 *
 * @param {number} dpr @param {typeof K3_STYLE_CONTROLS} [table]
 */
export const styleControlsAt = (dpr, table = K3_STYLE_CONTROLS) =>
  Object.entries(table).flatMap(([plant, families]) =>
    families
      .filter((f) => f.dprs === undefined || f.dprs.includes(dpr))
      .map((f) => ({
        plant,
        name: controlName(plant, f),
        cases: f.cases,
        expect: f.expect,
        /** The origins where the witness reads no graded pixel on this canvas: `unmeasured`, never planted. */
        blind: (f.blind ?? []).filter((b) => b.dpr === dpr).map((b) => b.phase),
        staging: f.staging ?? null,
      })),
  );

/**
 * The manifest (k3st `## Controls`): before any run, each bound family read on the CPU raster of its cases at
 * `CONTROL_PHASES` — the plant's footprint (the cell's pixels whose codes it changes) and the faults its witness reads
 * beyond the clean raster. A case the plant leaves unmoved, or whose witness never refuses it there, makes the family
 * VACUOUS: no GL run can vouch for a witness the gold itself cannot fire.
 *
 * @param {Canvas} canvas @param {Paint} paint
 * @param {{ table?: typeof K3_STYLE_CONTROLS, plants?: typeof GOLD_PLANTS, phases?: readonly number[] }} [bound]  the control table, gold plants and origins read (the module's own)
 */
export const controlManifest = (
  canvas,
  paint,
  { table = K3_STYLE_CONTROLS, plants = GOLD_PLANTS, phases = CONTROL_PHASES } = {},
) => {
  const { dpr } = canvas;
  const bound = styleControlsAt(dpr, table);
  /** @type {Map<string, { scene: Scene, cell: Cell }>} */
  const cells = new Map();
  for (const staging of new Set(bound.map((c) => c.staging)))
    for (const phase of phases)
      for (const scene of rosterScenes(
        canvas,
        dpr,
        phase,
        undefined,
        staging === 'zoomed' ? ZOOMED : null,
      ))
        for (const cell of scene.cells)
          cells.set(`${staging === null ? '' : `${staging} `}${cell.case.name}@${String(phase)}`, {
            scene,
            cell,
          });
  /** @type {Map<string, { gold: Gold, image: ReturnType<typeof cpuCapture>, read: ReturnType<typeof readCell> }>} */
  const clean = new Map();
  /** @param {string} at  `[zoomed ]<case>@<phase>` */
  const cleanOf = (at) => {
    const found = cells.get(at);
    if (found === undefined) throw new Error(`manifest: no roster case ${at}`);
    let c = clean.get(at);
    if (c === undefined) {
      const gold = cellGold(found.scene.scene.layout, found.cell, {
        dpr,
        camera: found.scene.camera,
        option: 'u3',
        paint,
      });
      const image = cpuCapture(canvas, found.cell, groupsOf(gold, paint), paint);
      const read = readCell(image, found.scene.scene.layout, found.cell, {
        dpr,
        camera: found.scene.camera,
        paint,
      });
      c = { gold, image, read };
      clean.set(at, c);
    }
    return { ...found, ...c };
  };
  return bound.map((control) => {
    const plant = plants[control.plant];
    if (plant === undefined) throw new Error(`manifest: no gold plant for ${control.plant}`);
    const cases = control.cases.flatMap((name) =>
      phases.map((phase) => {
        const blind = control.blind.includes(phase);
        const at = `${control.staging === null ? '' : `${control.staging} `}${name}@${String(phase)}`;
        const c = cleanOf(at);
        const groups = groupsOf(c.gold, paint, {
          ...(plant.under === true ? { under: true } : {}),
          ...(plant.shaft === undefined
            ? {}
            : { shaft: (/** @type {Line} */ l) => plant.shaft?.(l, dpr, c.gold) }),
          ...(plant.colour === undefined ? {} : { colour: plant.colour }),
          ...(plant.clip === undefined ? {} : { clip: plant.clip }),
        });
        const image = cpuCapture(canvas, c.cell, groups, paint);
        const r = cellRegion(c.cell, dpr);
        let footprint = 0;
        for (let y = Math.floor(r.top); y < Math.ceil(r.bottom); y++)
          for (let x = Math.floor(r.left); x < Math.ceil(r.right); x++) {
            const i = 4 * (y * image.width + x);
            if ([0, 1, 2].some((k) => image.rgba[i + k] !== c.image.rgba[i + k])) footprint += 1;
          }
        const read = readCell(image, c.scene.scene.layout, c.cell, {
          dpr,
          camera: c.scene.camera,
          paint,
        });
        const fired = beyondClean(read, {
          faults: c.read.faults,
          off: new Set(c.read.band.keys.keys()),
        }).filter((f) => control.expect.test(f));
        // A declared blind cell must stay blind on the gold, so a stale declaration cannot hide a live witness.
        const vacuous = blind
          ? fired.length > 0
            ? [
                `${at}: declared blind, yet /${control.expect.source}/ refuses the plant on the gold`,
              ]
            : []
          : [
              ...(footprint === 0 ? [`${at}: the plant moves no pixel`] : []),
              ...(footprint > 0 && fired.length === 0
                ? [`${at}: /${control.expect.source}/ never refuses the plant on the gold`]
                : []),
            ];
        return { name, phase, blind, footprint, fired, vacuous };
      }),
    );
    return { ...control, cases, vacuous: cases.flatMap((c) => c.vacuous) };
  });
};
