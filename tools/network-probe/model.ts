// What the lane expects the network's drawing to show, computed in Node from the shipped assets, a view, a camera and a
// canvas size (`.agent/contracts/g4.md` `## Canvas adapter`, `g5.md` R1–R4). Places are CSS px on the canvas.

import { readFileSync } from 'node:fs';

import type { DocumentKind, LayoutAsset, NetworkAsset } from '../../src/network/asset.ts';
import {
  ANCHORS,
  METRICS,
  boxOf,
  frameFocus,
  frameFull,
  type Canvas,
  type Size,
} from '../../src/network/geometry.ts';
import { shaftPieces } from '../../src/network/pattern.ts';
import { fanOffsets, lineShape } from '../../src/network/strokes.ts';
import type { Bar, Word } from './instrument.ts';

const read = (name: string): unknown =>
  JSON.parse(
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- one of the two asset names below
    readFileSync(new URL(`../../kb/generated/graph/${name}`, import.meta.url), 'utf8'),
  ) as unknown;
export const network = read('clinical-network.json') as NetworkAsset;
export const layout = read('clinical-network-layout.json') as LayoutAsset;

export const KINDS: readonly DocumentKind[] = ['recommendation', 'implementation', 'supporting'];
const EVERY: ReadonlySet<DocumentKind> = new Set(KINDS);

/** g4.md's label column: its top under the dot, the first baseline under that, then one step a row. */
const LABEL_TOP = METRICS.radius + METRICS.labelGap;
const BASELINE = METRICS.outline + 10;
const ROW = METRICS.font.size * METRICS.font.lineHeight;
/** R4: a struck row's bar above its baseline. */
const BAR_RISE = 3.2;
const BAR_WIDTH = 1.2;

export interface Camera {
  readonly zoom: number;
  readonly x: number;
  readonly y: number;
}
export interface Place {
  readonly x: number;
  readonly y: number;
}
type Line = NetworkAsset['lines'][number];

export interface View {
  readonly subject: string | null;
  readonly places: ReadonlyMap<string, Place>;
  readonly lines: readonly Line[];
  /** The full view alone: labels reveal by zoom, and `kinds` picks the lines. */
  readonly full: boolean;
  frame(canvas: Canvas): Camera;
}

const nodeOf = new Map(layout.nodes.map((n) => [n.id, n]));
const node = (id: string) => {
  const found = nodeOf.get(id);
  if (found === undefined) throw new Error(`no concept ${id}`);
  return found;
};
const blockOf = new Map(layout.blocks.map((b) => [b.id, b]));
const radiusOf = (id: string): number =>
  ((ANCHORS as readonly string[]).includes(id) ? METRICS.anchorDot : METRICS.dot) / 2;
const cameraOfFrame = ({ zoom, pan }: ReturnType<typeof frameFull>): Camera => ({ zoom, ...pan });

export const fullView: View = {
  subject: null,
  places: new Map(layout.nodes.map((n) => [n.id, { x: n.x, y: n.y }])),
  lines: network.lines,
  full: true,
  frame: (canvas) => cameraOfFrame(frameFull(layout, canvas)),
};

export const conceptView = (id: string): View => {
  const placed = layout.focus[`concept:${id}`];
  if (placed === undefined) throw new Error(`no focus view of ${id}`);
  const nodes = placed.map(([n, x, y]) => ({ id: n, x, y }));
  const sizes = new Map<string, Size>(layout.nodes.map((n) => [n.id, n]));
  return {
    subject: id,
    places: new Map(nodes.map((n) => [n.id, n])),
    lines: network.lines.filter((l) => l.source === id || l.target === id),
    full: false,
    frame: (canvas) =>
      cameraOfFrame(frameFocus({ subject: id, nodes }, sizes, blockOf.get(id) ?? null, canvas)),
  };
};

export const onScreen = (camera: Camera, at: Place): Place => ({
  x: at.x * camera.zoom + camera.x,
  y: at.y * camera.zoom + camera.y,
});

/** Zoom about a canvas point, the point's concept kept under it. */
export const zoomed = (camera: Camera, zoom: number, at: Place): Camera => ({
  zoom,
  x: at.x - ((at.x - camera.x) * zoom) / camera.zoom,
  y: at.y - ((at.y - camera.y) * zoom) / camera.zoom,
});

interface Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Whether the view shows a concept's label at this zoom. */
const labelled = (view: View, id: string, zoom: number): boolean =>
  !view.full || node(id).reveal <= zoom;

/** The label boxes on the canvas, halo included; a subject's covers its whole block. */
const boxes = (view: View, camera: Camera): Rect[] =>
  [...view.places].flatMap(([id, at]) => {
    if (!labelled(view, id, camera.zoom)) return [];
    const { x, y } = onScreen(camera, at);
    const box = boxOf(node(id), id === view.subject ? (blockOf.get(id) ?? null) : null);
    return [
      { left: x + box.left, right: x + box.right, top: y + LABEL_TOP, bottom: y + box.bottom },
    ];
  });

interface BlockRow {
  readonly text: string;
  readonly struck: boolean;
}
/** R4: a subject's loop readings under the kinds switched on. */
const blockRows = (id: string, kinds: ReadonlySet<DocumentKind>): BlockRow[] =>
  (blockOf.get(id)?.readings ?? []).flatMap((rows) => {
    const loops = network.loops.filter(
      (l) => l.concept === id && l.reading === rows.join(' ') && kinds.has(l.kind),
    );
    return loops.length === 0
      ? []
      : rows.map((text) => ({ text, struck: loops.every((l) => l.superseded) }));
  });

interface Expected {
  readonly words: readonly (readonly [text: string, x: number, y: number])[];
  /** Struck rows: their text and the bar's middle. */
  readonly bars: readonly (readonly [text: string, x: number, y: number])[];
}

const expectedAt = (
  view: View,
  camera: Camera,
  canvas: Canvas,
  kinds: ReadonlySet<DocumentKind>,
): Expected => {
  const words: [string, number, number][] = [];
  const bars: [string, number, number][] = [];
  for (const [id, at] of view.places) {
    if (!labelled(view, id, camera.zoom)) continue;
    const own = node(id);
    const block = id === view.subject ? (blockOf.get(id) ?? null) : null;
    const { x, y } = onScreen(camera, at);
    const box = boxOf(own, block);
    if (
      x + box.right < 0 ||
      x + box.left > canvas.width ||
      y + box.bottom < 0 ||
      y + box.top > canvas.height
    )
      continue;
    const first = y + LABEL_TOP + BASELINE;
    for (const [k, text] of own.label.entries()) words.push([text, x, first + k * ROW]);
    if (block === null) continue;
    for (const [k, { text, struck }] of blockRows(id, kinds).entries()) {
      const row = first + own.H + METRICS.labelGap + k * ROW;
      words.push([text, x, row]);
      if (struck) bars.push([text, x, row - BAR_RISE]);
    }
  }
  return { words, bars };
};

/** Every row a label or a block may draw, with its count: a label's row drawn nowhere else names its concept. */
const rowCount = new Map<string, number>();
for (const row of [
  ...layout.nodes.flatMap((n) => n.label),
  ...layout.blocks.flatMap((b) => b.readings.flat()),
])
  rowCount.set(row, (rowCount.get(row) ?? 0) + 1);
const conceptOfRow = new Map(
  layout.nodes.flatMap((n) =>
    n.label.flatMap((row, k) =>
      rowCount.get(row) === 1 ? [[row, { id: n.id, below: k * ROW }] as const] : [],
    ),
  ),
);

/** The camera a frame's words stand at, read off two far names, or off one in a focus view, which stands at zoom 1. */
export const cameraOf = (view: View, words: readonly Word[]): Camera | null => {
  const named = words.flatMap(([text, x, y]) => {
    const named = conceptOfRow.get(text);
    const at = named === undefined ? undefined : view.places.get(named.id);
    return named === undefined || at === undefined
      ? []
      : [{ at, x, y: y - LABEL_TOP - BASELINE - named.below }];
  });
  let best: { zoom: number; far: number } | null = null;
  const [first] = named;
  if (first === undefined) return null;
  for (const other of named) {
    const far = Math.hypot(other.at.x - first.at.x, other.at.y - first.at.y);
    if (far > (best?.far ?? 0))
      best = { zoom: Math.hypot(other.x - first.x, other.y - first.y) / far, far };
  }
  if (best === null && view.full) return null;
  const zoom = best?.zoom ?? 1;
  return { zoom, x: first.x - first.at.x * zoom, y: first.y - first.at.y * zoom };
};

/** CSS px a drawn row may stand off its place: the camera's own rounding. */
const PLACE = 0.05;
const show = (rows: readonly string[]): string =>
  rows.slice(0, 3).join(', ') + (rows.length > 3 ? ` and ${String(rows.length - 3)} more` : '');

/** The words and bars a frame drew against the view's at one camera: every fault by name. */
export const wordFaults = (
  view: View,
  camera: Camera,
  canvas: Canvas,
  drawn: { readonly words: readonly Word[]; readonly bars: readonly Bar[] },
  kinds: ReadonlySet<DocumentKind> = EVERY,
): string[] => {
  const faults: string[] = [];
  const { words, bars } = expectedAt(view, camera, canvas, kinds);
  if (words.length === 0) faults.push('no label expected at this camera');
  const left = drawn.words.map((word) => ({ word, used: false }));
  const missing: string[] = [];
  for (const [text, x, y] of words) {
    const match = left.find(
      ({ word, used }) =>
        !used && word[0] === text && Math.hypot(word[1] - x, word[2] - y) <= PLACE && word[3] === 1,
    );
    if (match === undefined) missing.push(`"${text}" at ${x.toFixed(1)}, ${y.toFixed(1)}`);
    else match.used = true;
  }
  if (missing.length > 0) faults.push(`${String(missing.length)} rows not drawn: ${show(missing)}`);
  const strays = left.filter(({ used }) => !used).map(({ word }) => `"${word[0]}"`);
  if (strays.length > 0) faults.push(`${String(strays.length)} rows out of place: ${show(strays)}`);
  if (drawn.bars.length !== bars.length)
    faults.push(`${String(drawn.bars.length)} strike bars for ${String(bars.length)} struck rows`);
  for (const [text, x, y] of bars)
    if (
      !drawn.bars.some(
        ([left, top, w, h]) =>
          Math.abs(left + w / 2 - x) <= PLACE &&
          Math.abs(top + h / 2 - y) <= PLACE &&
          Math.abs(h - BAR_WIDTH) <= 1e-9 &&
          w > 2 * METRICS.font.size,
      )
    )
      faults.push(`no strike bar through "${text}"`);
  return faults;
};

export const cameraFault = (actual: Camera | null, wanted: Camera): string | null => {
  if (actual === null) return 'no camera readable: too few names drawn';
  const off = Math.hypot(actual.x - wanted.x, actual.y - wanted.y);
  return Math.abs(actual.zoom - wanted.zoom) <= 1e-6 * wanted.zoom && off <= 0.05
    ? null
    : `camera ${actual.zoom.toFixed(5)} (${actual.x.toFixed(1)}, ${actual.y.toFixed(1)}), wanted ${wanted.zoom.toFixed(5)} (${wanted.x.toFixed(1)}, ${wanted.y.toFixed(1)})`;
};

/** A canvas less what stands over it, inset. */
export interface Stage extends Canvas {
  readonly covers: readonly Rect[];
}
const open = (stage: Stage, { x, y }: Place, inset: number): boolean =>
  x >= inset &&
  y >= inset &&
  x <= stage.width - inset &&
  y <= stage.height - inset &&
  stage.covers.every(
    (r) => x < r.left - inset || x > r.right + inset || y < r.top - inset || y > r.bottom + inset,
  );
const clearOf = (rects: readonly Rect[], { x, y }: Place, by: number): boolean =>
  rects.every((r) => x < r.left - by || x > r.right + by || y < r.top - by || y > r.bottom + by);

export interface Dot extends Place {
  readonly id: string;
  readonly token: string;
  readonly r: number;
}

const filled = new Set(network.classes.filter((c) => c.filled).map((c) => c.id));
const classOf = new Map(network.concepts.map((c) => [c.id, c.class]));
const tokenOf = (id: string): string => {
  const c = classOf.get(id) ?? null;
  return c !== null && filled.has(c) ? `--concept-${c}` : '--concept-other';
};

/** The dots whose middle nothing covers: no shown label, no other dot. */
export const clearDots = (view: View, camera: Camera, stage: Stage): Dot[] => {
  const labels = boxes(view, camera);
  const dots = [...view.places].map(([id, at]) => ({
    id,
    token: tokenOf(id),
    r: radiusOf(id),
    ...onScreen(camera, at),
  }));
  return dots.filter(
    (d) =>
      open(stage, d, 12) &&
      clearOf(labels, d, 2) &&
      dots.every((o) => o === d || Math.hypot(o.x - d.x, o.y - d.y) > o.r + 2),
  );
};

/**
 * A screen point `reach` px from a dot's middle that the hit test gives to that dot alone, or to nothing: outside every
 * other dot's reach (its radius + 6 px) and every shown label.
 */
export const besideDot = (
  view: View,
  camera: Camera,
  stage: Stage,
  dot: Dot,
  reach: number,
): Place | null => {
  const labels = boxes(view, camera);
  const others = [...view.places]
    .filter(([id]) => id !== dot.id)
    .map(([id, at]) => ({ r: radiusOf(id), ...onScreen(camera, at) }));
  for (let turn = 0; turn < 16; turn += 1) {
    const angle = -Math.PI / 2 + (turn * Math.PI) / 8;
    const at = { x: dot.x + reach * Math.cos(angle), y: dot.y + reach * Math.sin(angle) };
    if (
      open(stage, at, 2) &&
      clearOf(labels, at, 1) &&
      others.every((o) => Math.hypot(o.x - at.x, o.y - at.y) > o.r + 7)
    )
      return at;
  }
  return null;
};

/** The middle of a shown label's first row, where no dot reaches: a tap there is the label's. */
export const labelPoint = (view: View, camera: Camera, stage: Stage, id: string): Place | null => {
  const at = view.places.get(id);
  if (at === undefined || !labelled(view, id, camera.zoom)) return null;
  const { x, y } = onScreen(camera, at);
  const point = { x, y: y + LABEL_TOP + BASELINE - 4 };
  const clear = [...view.places].every(([other, place]) => {
    const o = onScreen(camera, place);
    return Math.hypot(o.x - point.x, o.y - point.y) > radiusOf(other) + 7;
  });
  return clear && open(stage, point, 2) ? point : null;
};

interface Drawn {
  readonly line: Line;
  readonly shape: Float64Array;
  /** The centreline, flattened. */
  readonly path: readonly Place[];
}
const STEPS = 48;
const drawnLines = (
  view: View,
  camera: Camera,
  kinds: ReadonlySet<DocumentKind>,
): readonly Drawn[] => {
  const ids = new Map(layout.nodes.map((n, i) => [n.id, i]));
  const lines = view.lines.filter((l) => !view.full || kinds.has(l.kind));
  const bend = fanOffsets(
    lines.map((l) => ({ source: ids.get(l.source) ?? -1, target: ids.get(l.target) ?? -1 })),
  );
  return lines.flatMap((line, k) => {
    const [a, b] = [line.source, line.target].map((id) =>
      onScreen(camera, view.places.get(id) as Place),
    ) as [Place, Place];
    const shape = new Float64Array(10);
    if (!lineShape(a.x, a.y, b.x, b.y, radiusOf(line.target) + 1, bend[k] ?? 0, shape)) return [];
    const [ax = 0, ay = 0, bx = 0, by = 0, cx = NaN, cy = NaN] = shape;
    const path = Number.isNaN(cx)
      ? [
          { x: ax, y: ay },
          { x: bx, y: by },
        ]
      : Array.from({ length: STEPS + 1 }, (_, i) => {
          const t = i / STEPS;
          const u = 1 - t;
          return {
            x: u * u * ax + 2 * u * t * cx + t * t * bx,
            y: u * u * ay + 2 * u * t * cy + t * t * by,
          };
        });
    return [{ line, shape, path }];
  });
};
/** Whether a path comes within reach of a sample on the stage. */
const near = (path: readonly Place[], stage: Stage): boolean => {
  const xs = path.map((p) => p.x);
  const ys = path.map((p) => p.y);
  return (
    Math.max(...xs) >= -8 &&
    Math.max(...ys) >= -8 &&
    Math.min(...xs) <= stage.width + 8 &&
    Math.min(...ys) <= stage.height + 8
  );
};
const toSegment = (p: Place, a: Place, b: Place): number => {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const n = dx * dx + dy * dy;
  const t = n === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / n));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};
const toPath = (p: Place, path: readonly Place[]): number =>
  Math.min(...path.slice(1).map((b, i) => toSegment(p, path[i] as Place, b)));

export interface LinePoint extends Place {
  readonly line: Line;
}

/**
 * For each line of a view, a point on its ink with nothing else within 4 px — no other line, dot or shown label, whichever
 * kinds are switched on: the middle of one run or one dot of its pattern, near the shaft's middle. A line that shares its
 * concept pair is left out of a full view, where a switched-off kind moves its fan.
 */
export const linePoints = (view: View, camera: Camera, stage: Stage): LinePoint[] => {
  const labels = boxes(view, camera);
  const dots = [...view.places].map(([id, at]) => ({ r: radiusOf(id), ...onScreen(camera, at) }));
  const sets = view.full
    ? [EVERY, ...KINDS.map((k) => new Set(KINDS.filter((o) => o !== k)))]
    : [EVERY];
  const states = sets.map((kinds) =>
    drawnLines(view, camera, kinds).filter(({ path }) => near(path, stage)),
  );
  const pairs = new Map<string, number>();
  const pairOf = (l: Line) => [l.source, l.target].sort().join('\0');
  for (const l of view.lines) pairs.set(pairOf(l), (pairs.get(pairOf(l)) ?? 0) + 1);
  const region = { left: 0, top: 0, right: stage.width, bottom: stage.height };
  return (states[0] ?? []).flatMap(({ line, shape }) => {
    if (view.full && pairs.get(pairOf(line)) !== 1) return [];
    const points: Place[] = [];
    shaftPieces(shape, line.kind, region, {
      run: (ax, ay, cx, cy, bx, by) => {
        if (line.kind === 'recommendation')
          for (const t of [0.5, 0.4, 0.6, 0.3, 0.7]) {
            const u = 1 - t;
            points.push(
              Number.isNaN(cx)
                ? { x: u * ax + t * bx, y: u * ay + t * by }
                : {
                    x: u * u * ax + 2 * u * t * cx + t * t * bx,
                    y: u * u * ay + 2 * u * t * cy + t * t * by,
                  },
            );
          }
        else
          points.push(
            Number.isNaN(cx)
              ? { x: (ax + bx) / 2, y: (ay + by) / 2 }
              : { x: (ax + 2 * cx + bx) / 4, y: (ay + 2 * cy + by) / 4 },
          );
      },
      dot: (x, y) => points.push({ x, y }),
    });
    const clear = (p: Place) =>
      open(stage, p, 6) &&
      clearOf(labels, p, 3) &&
      dots.every((d) => Math.hypot(d.x - p.x, d.y - p.y) > d.r + 4) &&
      states.every((drawn) =>
        drawn.every((other) => other.line === line || toPath(p, other.path) > 4),
      );
    const found = points.find(clear);
    return found === undefined ? [] : [{ line, ...found }];
  });
};
/** A camera at zoom 1, reached about a point of the fit, whose stage shows a clear point of a line of every kind. */
export const kindStage = (
  fit: Camera,
  stage: Stage,
  /** A canvas point as the wheel reports it. */
  snapped: (at: Place) => Place,
): { readonly at: Place; readonly camera: Camera; readonly points: readonly LinePoint[] } => {
  let best: { at: Place; camera: Camera; points: readonly LinePoint[]; kinds: number } | null =
    null;
  for (const [i, line] of network.lines.entries()) {
    if (i % 7 !== 0) continue;
    const [a, b] = [node(line.source), node(line.target)];
    const at = snapped(onScreen(fit, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }));
    if (!open(stage, at, 20)) continue;
    const camera = zoomed(fit, METRICS.maxZoom, at);
    const points = linePoints(fullView, camera, stage);
    const kinds = new Set(points.map((p) => p.line.kind)).size;
    if (kinds > (best?.kinds ?? 0)) best = { at, camera, points, kinds };
    if (kinds === KINDS.length) break;
  }
  if (best?.kinds !== KINDS.length) throw new Error('no stage shows a clear line of every kind');
  return best;
};

/** A rule whose sentence lists examples, and a word that finds it. */
export const exampleRule = (() => {
  const [first] = network.examples;
  const word = first?.items[0]?.replace(/-example$/u, '').replaceAll('-', ' ');
  if (first === undefined || word === undefined) throw new Error('the asset lists no example');
  return { sentence: first.sentence, word };
})();

/** A document's clause lines as a proof hands them over, and the concepts its relations name. */
export const traceOf = (document: string) => {
  const lines = network.occurrences.filter((o) => o.document === document).flatMap((o) => o.lines);
  const held = new Set(lines);
  const keys = new Set(
    network.occurrences.filter((o) => o.lines.some((l) => held.has(l))).map((o) => o.key),
  );
  const of = <T extends { readonly occurrences: readonly string[] }>(rows: readonly T[]) =>
    rows.filter((row) => row.occurrences.some((key) => keys.has(key)));
  const drawn = of(network.lines);
  const concepts = new Set([
    ...drawn.flatMap((l) => [l.source, l.target]),
    ...of(network.loops).map((l) => l.concept),
  ]);
  return {
    lines,
    relations: drawn.map((l) => l.id),
    rows: [...concepts].flatMap((id) => node(id).label).sort(),
  };
};
