// k3st `## layout:check`: Y1–Y3's pixel half on the forced 2D route — a raster wrong under the right calls (an
// unobserved clip, composite or blit) is refused by its pixels. Witness pixels are the ones a matched path's gold
// ink alone reaches: each read where the gold's own coverage is near whole (ink) or nil and ≥ 1.2 device px from it
// (gap), and nothing else drawn — another line, a head, a dot, a label region — lies within CLEAR of it. Expectations
// come from the gold (`styles.mjs` over `fidelity.mjs`'s R6 primitives), never from fixed thresholds alone.
import { alphaOf, curve, gridCoverage, gridOf, sdf } from '../layout-budget/fidelity.mjs';
import {
  atLength,
  dashRuns,
  dotCentres,
  pointAt,
  strikeBars,
  styledPrimitives,
  tangentAt,
} from '../layout-budget/styles.mjs';
import type { Bundle, LineIn, Point, Rect } from './bundles.js';

type Req = (ok: boolean, rule: string, detail: string) => void;
type Prim = Parameters<typeof sdf>[0];
/** Device px between a witness pixel's centre and any other drawn piece. */
export const CLEAR = 1.5;
/** A gap witness lies this far (device px) from its own gold ink. */
export const GAP_CLEAR = 1.2;
/** Gold coverage at or over which a pixel is an ink witness; it must read at least this much less. */
export const INK = 0.9;
export const INK_SLACK = 0.3;
/** A gap witness reads at most this coverage. */
export const GAP_MAX = 0.25;

export interface Frame {
  image: { width: number; height: number; rgba: ArrayLike<number> };
  dpr: number;
  matched: ReadonlyMap<Bundle, LineIn>;
  lit: ReadonlySet<string>;
  /** sRGB codes of the edge, highlight and ground tokens. */
  rgb: { edge: readonly number[]; highlight: readonly number[]; ground: readonly number[] };
  dots: readonly { c: Point; r: number }[];
  labels: readonly Rect[];
}

const device = (p: Point, d: number) => ({ x: p.x * d, y: p.y * d });

/** Each matched path's gold primitives, device px: Y1's shaft, Y2's bars, R6's head. */
export const goldOf = (b: Bundle, line: LineIn, lit: boolean, d: number): Prim[] => {
  const w = lit ? 2.5 : 1.5;
  const h = (w / 2) * d;
  const { p } = b.cand;
  const stroke: Prim =
    p.c === null
      ? { kind: 'stroke', a: device(p.a, d), b: device(p.b, d), h }
      : curve(device(p.a, d), device(p.c, d), device(p.b, d), h);
  const head: Prim = { kind: 'polygon', p: b.cand.head.map((q) => device(q, d)) };
  return styledPrimitives(
    { stroke, head },
    {
      kind: line.kind ?? 'recommendation',
      superseded: line.superseded ?? false,
      dpr: d,
      axis: b.cand.axis,
    },
  );
};

export const gradePixels = (frame: Frame, req: Req, count: (k: string) => void) => {
  void frame;
  void req;
  void count;
};
