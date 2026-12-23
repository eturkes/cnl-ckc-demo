// What one view of the clinical network draws, pure (`.agent/contracts/g4.md` `## Canvas adapter`, `### Line
// styles` Y3–Y4): a scene's arrays, a view's places, drawn lines and fan offsets, and the layer both geometry
// backends paint. No DOM, no colour: a layer names tokens, the adapter resolves them.

import type { DocumentKind, NetworkScene } from './asset.ts';
import { ANCHORS, METRICS, type Size } from './geometry.ts';
import { fanOffsets } from './strokes.ts';

export type NetworkCanvasView =
  | { readonly kind: 'full'; readonly scene: NetworkScene }
  | {
      readonly kind: 'focus';
      readonly scene: NetworkScene;
      readonly subject: string | null;
      /** `[id, x, y]` at zoom 1: a `layout.focus` entry, or `layoutFocus`'s view for a trace. */
      readonly nodes: readonly (readonly [string, number, number])[];
      /** The line ids the view draws. */
      readonly lines: readonly string[];
    };

export const DOCUMENT_KINDS = ['recommendation', 'implementation', 'supporting'] as const;

export interface ModelLine {
  readonly id: string;
  readonly source: number;
  readonly target: number;
  readonly kind: DocumentKind;
  readonly superseded: boolean;
}

interface ModelReading {
  readonly lines: readonly string[];
  readonly loops: readonly { readonly kind: DocumentKind; readonly superseded: boolean }[];
}

/** Dots of one fill token. */
export interface DotGroup {
  readonly token: string;
  readonly nodes: readonly number[];
}

/** One reading of a subject's loop block. */
export interface BlockReading {
  readonly lines: readonly string[];
  /** Every loop that states it is superseded: it shows struck through. */
  readonly struck: boolean;
}

/** A scene's arrays, built once per `NetworkScene` identity. */
export interface Model {
  readonly scene: NetworkScene;
  readonly ids: readonly string[];
  readonly index: ReadonlyMap<string, number>;
  /** Layout points, model px. */
  readonly layoutX: Float64Array;
  readonly layoutY: Float64Array;
  readonly reveal: Float64Array;
  readonly radius: Float64Array;
  readonly labels: readonly (readonly string[])[];
  readonly sizes: ReadonlyMap<string, Size>;
  /** Each concept's loop block, a reading beside the loops of the concept that state it. */
  readonly blocks: ReadonlyMap<string, Size & { readonly readings: readonly ModelReading[] }>;
  readonly lines: readonly ModelLine[];
  readonly lineIndex: ReadonlyMap<string, number>;
  /** Every dot, per fill token in first-appearance (layout) order. */
  readonly fills: readonly DotGroup[];
}

export const modelOf = (scene: NetworkScene): Model => {
  const { layout, network } = scene;
  const ids = layout.nodes.map((n) => n.id);
  const index = new Map(ids.map((id, i) => [id, i]));
  const anchors = new Set<string>(ANCHORS);
  const filled = new Set(network.classes.filter((c) => c.filled).map((c) => c.id));
  const classOf = new Map(network.concepts.map((c) => [c.id, c.class]));
  const lines = network.lines.map((l) => ({
    id: l.id,
    source: index.get(l.source) ?? -1,
    target: index.get(l.target) ?? -1,
    kind: l.kind,
    superseded: l.superseded,
  }));
  const fills = new Map<string, number[]>();
  for (const [i, id] of ids.entries()) {
    const c = classOf.get(id) ?? null;
    // An unfilled class and the codebook's no-class state share the grey.
    const token = c !== null && filled.has(c) ? `--concept-${c}` : '--concept-other';
    const members = fills.get(token);
    if (members === undefined) fills.set(token, [i]);
    else members.push(i);
  }
  const loops = new Map<string, ModelReading['loops'][number][]>();
  for (const { concept, reading, kind, superseded } of network.loops) {
    const key = `${concept}\0${reading}`;
    loops.set(key, [...(loops.get(key) ?? []), { kind, superseded }]);
  }
  return {
    scene,
    ids,
    index,
    layoutX: Float64Array.from(layout.nodes, (n) => n.x),
    layoutY: Float64Array.from(layout.nodes, (n) => n.y),
    reveal: Float64Array.from(layout.nodes, (n) => n.reveal),
    radius: Float64Array.from(
      layout.nodes,
      (n) => (anchors.has(n.id) ? METRICS.anchorDot : METRICS.dot) / 2,
    ),
    labels: layout.nodes.map((n) => n.label),
    sizes: new Map(layout.nodes.map((n) => [n.id, { W: n.W, H: n.H }])),
    blocks: new Map(
      layout.blocks.map((b) => [
        b.id,
        {
          W: b.W,
          H: b.H,
          // The layout wraps a reading at its spaces alone, so its lines joined name its loops.
          readings: b.readings.map((rows) => ({
            lines: rows,
            loops: loops.get(`${b.id}\0${rows.join(' ')}`) ?? [],
          })),
        },
      ]),
    ),
    lines,
    lineIndex: new Map(lines.map((l, i) => [l.id, i])),
    fills: [...fills].map(([token, nodes]) => ({ token, nodes })),
  };
};

/** What one view shows: places, the nodes and lines drawn, forced labels, the subject. */
export interface State {
  readonly view: NetworkCanvasView;
  readonly model: Model;
  /** Places at zoom 1, by node index. */
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly nodes: readonly number[];
  readonly drawn: ReadonlySet<number>;
  /** The view's own lines: what a highlight may name. */
  readonly all: readonly number[];
  /** The lines drawn: `all` less the switched-off kinds (Y4, the full view alone). */
  readonly lines: readonly number[];
  /** Parallel to `lines`: each one's offset from its pair's straight line, in parallel steps. */
  readonly bend: Float64Array;
  readonly fills: readonly DotGroup[];
  /** A focus view forces every member's label; the full view reveals by zoom. */
  readonly forced: boolean;
  readonly subject: number;
  /** The subject's loop readings of the kinds switched on at the `show`. */
  readonly block: readonly BlockReading[];
}

/**
 * A superseded reading drawn plain would read as advice in force, and one of a switched-off kind would outlive its chip. A
 * reading no loop states (a hand-made scene) always shows.
 */
const blockOf = (
  model: Model,
  subject: string | null,
  kinds: ReadonlySet<DocumentKind>,
): readonly BlockReading[] => {
  const shown: BlockReading[] = [];
  for (const { lines, loops } of model.blocks.get(subject ?? '')?.readings ?? []) {
    const on = loops.filter(({ kind }) => kinds.has(kind));
    if (loops.length === 0 || on.length > 0)
      shown.push({ lines, struck: on.length > 0 && on.every(({ superseded }) => superseded) });
  }
  return shown;
};

/** Y4: the same view drawing the lines of `kinds` alone, each pair's fan spread over them. */
export const withKinds = (state: State, kinds: ReadonlySet<DocumentKind>): State => {
  const { model, all } = state;
  const lines =
    state.view.kind === 'full'
      ? all.filter((i) => kinds.has((model.lines[i] as ModelLine).kind))
      : all;
  return { ...state, lines, bend: fanOffsets(lines.map((i) => model.lines[i] as ModelLine)) };
};

export const stateOf = (
  view: NetworkCanvasView,
  model: Model,
  kinds: ReadonlySet<DocumentKind>,
): State => {
  if (view.kind === 'full') {
    const nodes = model.ids.map((_, i) => i);
    const all = model.lines.map((_, i) => i);
    return withKinds(
      {
        view,
        model,
        x: model.layoutX,
        y: model.layoutY,
        nodes,
        drawn: new Set(nodes),
        all,
        lines: all,
        bend: new Float64Array(0),
        fills: model.fills,
        forced: false,
        subject: -1,
        block: [],
      },
      kinds,
    );
  }
  const x = new Float64Array(model.ids.length);
  const y = new Float64Array(model.ids.length);
  const nodes: number[] = [];
  for (const [id, px, py] of view.nodes) {
    const i = model.index.get(id);
    if (i === undefined) throw new Error(`focus view names an unknown concept: ${id}`);
    x[i] = px;
    y[i] = py;
    nodes.push(i);
  }
  const drawn = new Set(nodes);
  const all = view.lines.map((id) => {
    const i = model.lineIndex.get(id);
    const line = i === undefined ? undefined : model.lines[i];
    if (i === undefined || line === undefined)
      throw new Error(`focus view names an unknown line: ${id}`);
    if (!drawn.has(line.source) || !drawn.has(line.target))
      throw new Error(`focus view line ${id} leaves the view`);
    return i;
  });
  const subject = view.subject === null ? -1 : (model.index.get(view.subject) ?? -1);
  if (view.subject !== null && !drawn.has(subject))
    throw new Error(`focus view subject ${view.subject} is not in its view`);
  const fills = model.fills
    .map(({ token, nodes: members }) => ({ token, nodes: members.filter((i) => drawn.has(i)) }))
    .filter(({ nodes: members }) => members.length > 0);
  return withKinds(
    {
      view,
      model,
      x,
      y,
      nodes,
      drawn,
      all,
      lines: all,
      bend: new Float64Array(0),
      fills,
      forced: true,
      subject,
      block: blockOf(model, view.subject, kinds),
    },
    kinds,
  );
};

/** Y3: the named lines as model indices; an id outside the view's lines throws by name. */
export const linesNamed = (state: State | null, ids: readonly string[]): ReadonlySet<number> => {
  const all = new Set(state?.all);
  return new Set(
    ids.map((id) => {
      const i = state?.model.lineIndex.get(id);
      if (i === undefined || !all.has(i))
        throw new Error(`network highlight names a line outside its view: ${id}`);
      return i;
    }),
  );
};

/** Lines painted together, in one colour and width; members index the shape's `lines`. */
export interface Strand {
  readonly half: number;
  readonly members: readonly number[];
}

/**
 * The shapes of one layer, at `scale` and before its pan: what a mesh is built from. Its identity is its content: any
 * change makes a new one, a pan or a theme change none.
 */
export interface LayerShape {
  readonly model: Model;
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly scale: number;
  readonly lines: readonly number[];
  readonly bend: Float64Array;
  /** Painted in order, each its shafts, strikes and heads. */
  readonly strands: readonly Strand[];
  /** Concept dots, painted after every strand. */
  readonly dots: readonly { readonly nodes: readonly number[] }[];
}

export interface Layer {
  readonly shape: LayerShape;
  readonly pan: { readonly x: number; readonly y: number };
  /** Parallel to `shape.strands` and `shape.dots`: resolved colours. */
  readonly strands: readonly string[];
  readonly dots: readonly string[];
}

export const HALF_WIDTH = METRICS.lineWidth / 2;
/** Y3: a highlighted line is 2.5 px wide. */
export const LIT_HALF_WIDTH = 1.25;

/** Splits a view's drawn lines (positions in `state.lines`) into the unlit and the lit ones. */
export const byLight = (
  state: State,
  lit: ReadonlySet<number>,
): { readonly plain: readonly number[]; readonly lit: readonly number[] } => {
  const plain: number[] = [];
  const bright: number[] = [];
  for (const [k, i] of state.lines.entries()) (lit.has(i) ? bright : plain).push(k);
  return { plain, lit: bright };
};

/** A view at rest: every line, the lit ones after the others, then the dots fill by fill. */
export const stillShape = (state: State, lit: ReadonlySet<number>, zoom: number): LayerShape => {
  const light = byLight(state, lit);
  return {
    model: state.model,
    x: state.x,
    y: state.y,
    scale: zoom,
    lines: state.lines,
    bend: state.bend,
    strands: [
      { half: HALF_WIDTH, members: light.plain },
      { half: LIT_HALF_WIDTH, members: light.lit },
    ],
    dots: state.fills,
  };
};
