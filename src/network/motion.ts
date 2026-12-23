// The move into a focus view, pure (`.agent/contracts/g4.md` `### Move into a focus view` Y5): its clock, its
// places and the two layers a moving frame paints. Fading is an opaque mix with the ground, never a blend, so both
// backends paint it as they paint a still frame.

import type { Frame } from './geometry.ts';
import {
  HALF_WIDTH,
  LIT_HALF_WIDTH,
  byLight,
  type Layer,
  type LayerShape,
  type State,
} from './view.ts';

export const MOVE_MS = 300;

export const progressAt = (time: number, start: number): number =>
  Math.min(1, Math.max(0, (time - start) / MOVE_MS));

/** Ease-out: fast from the tap, settling into place. */
export const eased = (p: number): number => 1 - (1 - p) ** 3;

/** What a frame drew, as the next move starts from it: places in screen px, by node index. */
export interface Placed {
  readonly state: State;
  readonly x: Float64Array;
  readonly y: Float64Array;
  /** Parallel to `state.lines`. */
  readonly bend: Float64Array;
  /** Nodes whose label the frame drew. */
  readonly labelled: ReadonlySet<number>;
}

export const placedOf = (state: State, { zoom, pan }: Frame): Placed => {
  const x = new Float64Array(state.x.length);
  const y = new Float64Array(state.y.length);
  for (const i of state.nodes) {
    x[i] = (state.x[i] as number) * zoom + pan.x;
    y[i] = (state.y[i] as number) * zoom + pan.y;
  }
  const { reveal } = state.model;
  const labelled = state.forced
    ? state.drawn
    : new Set(state.nodes.filter((i) => (reveal[i] as number) <= zoom));
  return { state, x, y, bend: state.bend, labelled };
};

export interface Move {
  readonly start: number;
  readonly from: Placed;
  readonly to: Placed;
  /** Concepts and lines of `from` that `to` lacks, frozen where the last frame drew them. */
  readonly leaving: LayerShape;
  readonly leavingFills: readonly string[];
  /** Nodes of `to` that `from` drew. */
  readonly common: ReadonlySet<number>;
  /** Parallel to `to.state.lines`: the offset a line starts from, NaN for one `from` did not draw. */
  readonly bendFrom: Float64Array;
}

/** The move from what is drawn to `to`, or null where the end frame shows at once: nothing shared, or nothing moves. */
export const moveOf = (from: Placed, to: Placed, start: number): Move | null => {
  const a = from.state;
  const b = to.state;
  if (a.model !== b.model) return null;
  const common = new Set(b.nodes.filter((i) => a.drawn.has(i)));
  if (common.size === 0) return null;
  const drawnAt = new Map(a.lines.map((line, k) => [line, k]));
  const bendFrom = Float64Array.from(b.lines, (line) => {
    const k = drawnAt.get(line);
    return k === undefined ? NaN : (from.bend[k] as number);
  });
  const kept = new Set(b.lines);
  const leavingLines = [...a.lines.keys()].filter((k) => !kept.has(a.lines[k] as number));
  const fills = a.fills
    .map(({ token, nodes }) => ({ token, nodes: nodes.filter((i) => !b.drawn.has(i)) }))
    .filter(({ nodes }) => nodes.length > 0);
  const still =
    leavingLines.length === 0 &&
    fills.length === 0 &&
    common.size === b.nodes.length &&
    b.nodes.every((i) => from.x[i] === to.x[i] && from.y[i] === to.y[i]) &&
    bendFrom.every((bend, k) => bend === to.bend[k]) &&
    b.nodes.every((i) => from.labelled.has(i)) &&
    a.subject === b.subject;
  if (still) return null;
  return {
    start,
    from,
    to,
    leaving: {
      model: a.model,
      x: from.x,
      y: from.y,
      scale: 1,
      lines: a.lines,
      bend: from.bend,
      strands: [{ half: HALF_WIDTH, members: leavingLines }],
      dots: fills,
    },
    leavingFills: fills.map(({ token }) => token),
    common,
    bendFrom,
  };
};

/** The new view's places at eased progress `e`: common concepts on their way, new ones already in place. */
export const placedAt = (move: Move, e: number): Placed => {
  const { from, to, common, bendFrom } = move;
  const x = to.x.slice();
  const y = to.y.slice();
  for (const i of common) {
    const fx = from.x[i] as number;
    const fy = from.y[i] as number;
    x[i] = fx + ((to.x[i] as number) - fx) * e;
    y[i] = fy + ((to.y[i] as number) - fy) * e;
  }
  const bend = Float64Array.from(to.bend, (end, k) => {
    const start = bendFrom[k] as number;
    return Number.isNaN(start) ? end : start + (end - start) * e;
  });
  return { state: to.state, x, y, bend, labelled: to.labelled };
};

/** `#rrggbb` between two colours, each channel rounded to its 8 bits. */
export const mix = (from: string, to: string, share: number): string => {
  const parse = (hex: string) => {
    const digits = hex.trim().slice(1);
    const full = digits.length === 3 ? [...digits].map((c) => c + c).join('') : digits;
    return Number.parseInt(full, 16);
  };
  const a = parse(from);
  const b = parse(to);
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const p = (a >> shift) & 255;
    const q = (b >> shift) & 255;
    out = (out << 8) | Math.round(p + (q - p) * share);
  }
  return `#${out.toString(16).padStart(6, '0')}`;
};

/**
 * A moving frame's layers: what leaves, fading where it stood; then the new view at its places — new lines, common
 * lines, the lit ones the same way, new dots, common dots — each new part rising out of the ground.
 */
export const movingLayers = (
  move: Move,
  at: Placed,
  e: number,
  lit: ReadonlySet<number>,
  colour: (token: string) => string,
): readonly [Layer, Layer] => {
  const ground = colour('--surface-sunken');
  const edge = colour('--graph-edge');
  const bright = colour('--graph-highlight');
  const { state } = at;
  const { bendFrom, common } = move;
  const isNew = (k: number) => Number.isNaN(bendFrom[k]);
  const light = byLight(state, lit);
  const strands = [
    { half: HALF_WIDTH, members: light.plain.filter(isNew), paint: mix(ground, edge, e) },
    { half: HALF_WIDTH, members: light.plain.filter((k) => !isNew(k)), paint: edge },
    { half: LIT_HALF_WIDTH, members: light.lit.filter(isNew), paint: mix(ground, bright, e) },
    { half: LIT_HALF_WIDTH, members: light.lit.filter((k) => !isNew(k)), paint: bright },
  ];
  const dots = [
    ...state.fills.map(({ token, nodes }) => ({
      nodes: nodes.filter((i) => !common.has(i)),
      paint: mix(ground, colour(token), e),
    })),
    ...state.fills.map(({ token, nodes }) => ({
      nodes: nodes.filter((i) => common.has(i)),
      paint: colour(token),
    })),
  ].filter(({ nodes }) => nodes.length > 0);
  const pan = { x: 0, y: 0 };
  return [
    {
      shape: move.leaving,
      pan,
      strands: [mix(edge, ground, e)],
      dots: move.leavingFills.map((token) => mix(colour(token), ground, e)),
    },
    {
      shape: {
        model: state.model,
        x: at.x,
        y: at.y,
        scale: 1,
        lines: state.lines,
        bend: at.bend,
        strands,
        dots,
      },
      pan,
      strands: strands.map(({ paint }) => paint),
      dots: dots.map(({ paint }) => paint),
    },
  ];
};
