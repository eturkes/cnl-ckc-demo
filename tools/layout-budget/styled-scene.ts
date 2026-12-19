// The styled reference arms' scene (k3st `## Positives`): what `glref`, `glmsaa` and `styles2d` draw for a view at a
// camera — U3's fan slots over the drawn lines, each line's styled primitives from `glref-styles.ts` (kept per shape,
// moved by a pan), the dots by fill — as paint groups in k3st's order. Pure, device px; each arm rasterizes the groups.
import type { NetworkCanvasView } from '../../src/network/canvas.ts';
import { ANCHORS, METRICS } from '../../src/network/geometry.ts';
import { expectLine } from './fidelity.mjs';
import {
  type Bar,
  HIGHLIGHT_WIDTH,
  type Kind,
  type lineStyles,
  type P,
  type Prim,
  type ScenePlant,
  type StatePlant,
  type StylePlant,
  styledLineParts,
} from './glref-styles.ts';

/**
 * One drawn line: its styled primitives (shaft, then strike), its strike's primitives among them (a colour plant paints
 * them apart), its head apart (glref's controls drop or withhold it), its tip; its document kind and its strike's bar axes
 * (a Canvas 2D route strokes R6's path and the bars itself, `raster-prims.ts` `nativeCalls`).
 */
export type StyledLine = {
  kind: Kind;
  bars: Bar[];
  lit: boolean;
  prims: Prim[];
  strike: Prim[];
  head: Prim | null;
  tip: P;
  /** R6's path, device px (part 4b's differential reads the slot from it). */
  path: Prim;
};
/** Each line's parts for one shape (ends, zoom, DPR, slot, kind, highlight), and the scene they belong to. */
export type StyledCache = {
  scene: unknown;
  lines: Map<string, { key: string; at: P; prims: Prim[]; strike: number; bars: Bar[] }>;
};
export const styledCache = (): StyledCache => ({ scene: null, lines: new Map() });

const shifted = (p: Prim, dx: number, dy: number): Prim => {
  const m = (q: P): P => ({ x: q.x + dx, y: q.y + dy });
  switch (p.kind) {
    case 'stroke':
      return { ...p, a: m(p.a), b: m(p.b) };
    case 'curve':
    case 'sweep':
      return { ...p, a: m(p.a), c: m(p.c), b: m(p.b) };
    case 'polygon':
      return { kind: 'polygon', p: p.p.map(m) };
    case 'disk':
      return { ...p, c: m(p.c) };
  }
};
/** A copy of prims moved by (dx, dy) device px. */
const movedBy = (prims: readonly Prim[], dx: number, dy: number) =>
  dx === 0 && dy === 0 ? [...prims] : prims.map((p) => shifted(p, dx, dy));

/**
 * The view's lines and dots at the camera, device px (`ratio` = device px per CSS px; W × H the canvas): a line whose
 * hull, strike reach and head miss the canvas is left out. `reflect` and `dedup` are glref's planted faults (every bend
 * negated; an instance coinciding with an earlier one dropped); `plant` = one of glref-styles' `STYLE_PLANTS`; `state` =
 * one of its `STATE_PLANTS` that acts on the scene (`kind-drawn`, `kind-fan`); `dropLit` = `hl-drop-pan`'s dropped
 * highlight (`arm-glref.ts` decides when).
 */
export const styledScene = ({
  view,
  camera,
  ratio,
  W,
  H,
  style,
  cache,
  reflect = false,
  dedup = false,
  plant = null,
  state = null,
  dropLit = false,
}: {
  view: NetworkCanvasView;
  camera: { readonly zoom: number; readonly pan: P };
  ratio: number;
  W: number;
  H: number;
  style: ReturnType<typeof lineStyles>;
  cache: StyledCache;
  reflect?: boolean;
  dedup?: boolean;
  plant?: StylePlant | ScenePlant | null;
  state?: StatePlant | null;
  dropLit?: boolean;
}) => {
  const { scene } = view;
  const classOf = new Map(scene.network.concepts.map((n) => [n.id, n.class]));
  const filled = new Map(scene.network.classes.map((c) => [c.id, c.filled]));
  const nodes = new Map(
    view.kind === 'full'
      ? scene.layout.nodes.map((n) => [n.id, { x: n.x, y: n.y }])
      : view.nodes.map(([id, x, y]) => [id, { x, y }]),
  );
  const place = (id: string): P => {
    const n = nodes.get(id);
    if (n === undefined) throw new Error(`glref: unknown concept ${id}`);
    return n;
  };
  const point = (id: string): P => {
    const n = place(id);
    return { x: n.x * camera.zoom + camera.pan.x, y: n.y * camera.zoom + camera.pan.y };
  };
  const radius = (id: string) =>
    ((ANCHORS as readonly string[]).includes(id) ? METRICS.anchorDot : METRICS.dot) / 2;
  // U3 (`src/network/strokes.ts` `fanOffsets`): the drawn lines in commanded order — the full view's after
  // the kind filter (Y4), a focus view's as its `show` names them — the k-th of a pair's n at k − (n − 1)/2,
  // signed by the pair's layout order.
  const order = new Map(scene.layout.nodes.map((n, i) => [n.id, i]));
  const rank = (id: string) => {
    const i = order.get(id);
    if (i === undefined) throw new Error(`glref: unknown concept ${id}`);
    return i;
  };
  const byId = new Map(scene.network.lines.map((l) => [l.id, l]));
  const shown =
    view.kind === 'full'
      ? scene.network.lines.filter((l) => style.drawn(l.kind))
      : view.lines.map((id) => {
          const l = byId.get(id);
          if (l === undefined) throw new Error(`glref: unknown line ${id}`);
          return l;
        });
  /** Each line's U3 bend among `set`, by id. */
  const bendsOf = (set: readonly (typeof shown)[number][]) => {
    const fans = new Map<string, number[]>();
    for (const [i, l] of set.entries()) {
      const [s, t] = [rank(l.source), rank(l.target)];
      const key = s < t ? `${String(s)} ${String(t)}` : `${String(t)} ${String(s)}`;
      const members = fans.get(key);
      if (members === undefined) fans.set(key, [i]);
      else members.push(i);
    }
    const out = new Map<string, number>();
    for (const members of fans.values())
      for (const [k, i] of members.entries()) {
        const l = set[i];
        if (l === undefined) continue;
        out.set(
          l.id,
          (k - (members.length - 1) / 2) *
            (rank(l.source) < rank(l.target) ? 1 : -1) *
            (reflect ? -1 : 1),
        );
      }
    return out;
  };
  // k3st part 4b: `kind-drawn` draws the switched-off lines too, each at its slot among every line, the shown ones at
  // theirs among the shown; `kind-fan` draws the shown lines at their slots among every line.
  const filtering = view.kind === 'full' && shown.length < scene.network.lines.length;
  const every =
    filtering && (state === 'kind-drawn' || state === 'kind-fan')
      ? bendsOf(scene.network.lines)
      : null;
  const own = bendsOf(shown);
  const lines = every !== null && state === 'kind-drawn' ? scene.network.lines : shown;
  const bends = new Float64Array(
    lines.map(
      (l) =>
        (state === 'kind-fan' && every !== null
          ? every.get(l.id)
          : (own.get(l.id) ?? every?.get(l.id))) ?? 0,
    ),
  );
  if (cache.scene !== scene) {
    cache.scene = scene;
    cache.lines.clear();
  }
  // dedup: the places and paths already drawn.
  const taken = new Set<string>();
  const coincident = (key: string) => {
    if (!dedup) return false;
    if (taken.has(key)) return true;
    taken.add(key);
    return false;
  };
  const drawn: StyledLine[] = [];
  for (const [i, l] of lines.entries()) {
    const bend = bends[i] ?? 0;
    const [a, b] = [point(l.source), point(l.target)];
    if (coincident(JSON.stringify([a, b, bend]))) continue;
    const lit = !dropLit && style.lit(l.id);
    const wide = lit || style.wide(l.id);
    const r6 = expectLine({
      a,
      b,
      radius: radius(l.target),
      bend,
      dpr: ratio,
      lineWidth: wide ? HIGHLIGHT_WIDTH : METRICS.lineWidth,
    });
    // A line whose hull, strike reach and head miss the canvas adds nothing to it.
    const [stroke, cap] = [r6.stroke as Prim, r6.head as Prim];
    const hull = [
      ...(stroke.kind === 'curve'
        ? [stroke.a, stroke.c, stroke.b]
        : stroke.kind === 'stroke'
          ? [stroke.a, stroke.b]
          : []),
      ...(cap.kind === 'polygon' ? cap.p : []),
    ];
    const reach = (4 + (wide ? HIGHLIGHT_WIDTH : METRICS.lineWidth)) * ratio + 2;
    if (
      Math.max(...hull.map((q) => q.x)) < -reach ||
      Math.min(...hull.map((q) => q.x)) > W + reach ||
      Math.max(...hull.map((q) => q.y)) < -reach ||
      Math.min(...hull.map((q) => q.y)) > H + reach
    )
      continue;
    const [na, nb] = [place(l.source), place(l.target)];
    const key = JSON.stringify([
      na,
      nb,
      camera.zoom,
      ratio,
      bend,
      radius(l.target),
      l.kind,
      l.superseded,
      wide,
      // `phase-tile` and `phase-clip` restart where P crosses the screen's tiles or enters the canvas: their parts follow
      // the screen place, never a pan.
      plant === 'phase-clip' ? [a, W, H] : plant === 'phase-tile' ? a : null,
    ]);
    let entry = cache.lines.get(l.id);
    if (entry?.key !== key) {
      const parts = styledLineParts(
        {
          a,
          b,
          radius: radius(l.target),
          bend,
          kind: l.kind,
          superseded: l.superseded,
          highlighted: wide,
        },
        ratio,
        METRICS.lineWidth,
        plant,
        camera.zoom,
        { W, H },
      );
      entry = {
        key,
        at: a,
        prims: [...parts.shaft, ...parts.strike, parts.head],
        strike: parts.strike.length,
        bars: parts.bars,
      };
      cache.lines.set(l.id, entry);
    }
    const [dx, dy] = [(a.x - entry.at.x) * ratio, (a.y - entry.at.y) * ratio];
    const prims = movedBy(entry.prims, dx, dy);
    const head = prims.pop() ?? null;
    const move = (q: P): P => ({ x: q.x + dx, y: q.y + dy });
    drawn.push({
      kind: l.kind,
      bars: entry.bars.map((b) => ({ a: move(b.a), b: move(b.b), h: b.h })),
      lit,
      prims,
      strike: prims.slice(prims.length - entry.strike),
      head,
      tip: r6.tip,
      path: stroke,
    });
  }
  // Every fill the scene's classes name composites whether a dot carries it or not, and so does the
  // highlight group, so a frame's submission follows its instances alone (K3e's inventory).
  const fills = [
    ...new Set([
      ...scene.network.classes.filter((c) => c.filled).map((c) => `--concept-${c.id}`),
      '--concept-other',
    ]),
  ];
  const dots = new Map(fills.map((f): [string, Prim[]] => [f, []]));
  for (const id of nodes.keys()) {
    const at = point(id);
    if (coincident(`${String(at.x)},${String(at.y)}`)) continue;
    const cls = classOf.get(id) ?? null;
    const fill = cls !== null && filled.get(cls) === true ? `--concept-${cls}` : '--concept-other';
    dots.get(fill)?.push({
      kind: 'disk',
      c: { x: at.x * ratio, y: at.y * ratio },
      r: radius(id) * ratio,
    });
  }
  return { lines: drawn, dots, fills };
};

/**
 * k3st order (`g4.md` `### Line styles`): the unhighlighted lines with their heads, the highlighted ones, then one group per
 * dot fill. A colour plant (`## Controls`) paints its pieces `nudge`d, 2 codes off the group's token: `hl-colour` the
 * highlighted group; `head-colour` and `strike-colour` the heads or the strikes, each line group's own drawn after it;
 * `hl-under` paints the highlighted group first.
 */
export const paintGroups = (
  scene: ReturnType<typeof styledScene>,
  headless = false,
  plant: StylePlant | ScenePlant | null = null,
): { token: string; prims: Prim[]; nudge?: true }[] => {
  const apart = plant === 'head-colour' || plant === 'strike-colour';
  const lineGroup = (lit: boolean): Prim[] =>
    scene.lines
      .filter((d) => d.lit === lit)
      .flatMap((d) => {
        const shaft =
          plant === 'strike-colour' ? d.prims.filter((p) => !d.strike.includes(p)) : d.prims;
        return headless || d.head === null || plant === 'head-colour' ? shaft : [...shaft, d.head];
      });
  const pieces = (lit: boolean): Prim[] =>
    scene.lines
      .filter((d) => d.lit === lit)
      .flatMap((d) =>
        plant === 'strike-colour' ? d.strike : headless || d.head === null ? [] : [d.head],
      );
  const line = (token: string, lit: boolean) => [
    {
      token,
      prims: lineGroup(lit),
      ...(plant === 'hl-colour' && lit ? { nudge: true as const } : {}),
    },
    ...(apart ? [{ token, prims: pieces(lit), nudge: true as const }] : []),
  ];
  // `hl-under` (k3st part 4b2): the highlighted lines drawn before the rest.
  const lines =
    plant === 'hl-under'
      ? [...line('--graph-highlight', true), ...line('--graph-edge', false)]
      : [...line('--graph-edge', false), ...line('--graph-highlight', true)];
  return [...lines, ...scene.fills.map((f) => ({ token: f, prims: scene.dots.get(f) ?? [] }))];
};
