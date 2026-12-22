// k3st `## layout:check`: Y1–Y3's pixel half on the forced 2D route — a raster wrong under the right calls (an
// unobserved clip, composite or blit) is refused by its pixels. Witness pixels are the ones a matched path's gold
// ink alone reaches: each read where the gold's own coverage is near whole (ink) or nil and >= 1.2 device px from it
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
  const { image, dpr: d, lit, rgb } = frame;
  const owners = new Map<Prim, number>();
  const all: Prim[] = [];
  const lines = [...frame.matched].map(([b, line], k) => {
    const prims = goldOf(b, line, lit.has(line.id), d);
    for (const p of prims) {
      owners.set(p, k);
      all.push(p);
    }
    return { b, line, prims };
  });
  for (const dot of frame.dots) {
    const p: Prim = { kind: 'disk', c: device(dot.c, d), r: dot.r * d };
    owners.set(p, -1);
    all.push(p);
  }
  for (const r of frame.labels) {
    const p: Prim = {
      kind: 'polygon',
      p: [
        { x: r.left * d, y: r.top * d },
        { x: r.right * d, y: r.top * d },
        { x: r.right * d, y: r.bottom * d },
        { x: r.left * d, y: r.bottom * d },
      ],
    };
    owners.set(p, -1);
    all.push(p);
  }
  const grid = gridOf(all, CLEAR + 1);
  const pixel = (x: number, y: number) => {
    const i = 4 * (y * image.width + x);
    return [image.rgba[i] ?? 0, image.rgba[i + 1] ?? 0, image.rgba[i + 2] ?? 0];
  };
  for (const [k, { b, line, prims }] of lines.entries()) {
    const isLit = lit.has(line.id);
    const fg = isLit ? rgb.highlight : rgb.edge;
    const own = gridOf(prims, 2);
    const w = isLit ? 2.5 : 1.5;
    const kind = line.kind ?? 'recommendation';
    /** Reads the pixel holding device point q: ink, gap or unread. */
    const witness = (q: Point, what: string, rule: 'Y1' | 'Y2' | 'Y3', s: number) => {
      const x = Math.floor(q.x);
      const y = Math.floor(q.y);
      if (x < 0 || y < 0 || x >= image.width || y >= image.height) return;
      const cx = x + 0.5;
      const cy = y + 0.5;
      if (grid.near(cx, cy).some((p) => owners.get(p) !== k && sdf(p, cx, cy) <= CLEAR)) return;
      const gold = gridCoverage(own, x, y);
      const seen = alphaOf(pixel(x, y), fg, rgb.ground);
      if (gold >= INK) {
        count(`pixels-${kind}-ink`);
        if (seen < gold - INK_SLACK) {
          // A lit line read in the edge colour is a look fault (Y3), not a pattern one.
          const asEdge = alphaOf(pixel(x, y), rgb.edge, rgb.ground);
          const named = isLit && asEdge >= gold - INK_SLACK ? 'Y3' : rule;
          req(
            false,
            named,
            `${line.id} ${kind}${isLit ? ' lit' : ''}: pixel (${String(x)}, ${String(y)}) at s = ${s.toFixed(2)} reads ${seen.toFixed(2)} where the gold paints ${gold.toFixed(2)} (${what})`,
          );
        }
      } else if (gold === 0 && own.sdf(cx, cy) >= GAP_CLEAR) {
        count(`pixels-${kind}-gap`);
        if (seen > GAP_MAX)
          req(
            false,
            rule,
            `${line.id} ${kind}${isLit ? ' lit' : ''}: pixel (${String(x)}, ${String(y)}) at s = ${s.toFixed(2)} reads ${seen.toFixed(2)} where the gold leaves a gap (${what})`,
          );
      }
    };
    const P = b.cand.p;
    const at = (s: number) => device(pointAt(P, atLength(P, s)), d);
    const normal = (s: number) => {
      const t = tangentAt(P, atLength(P, s));
      return { x: -t.y, y: t.x };
    };
    const across = (s: number, rule: 'Y1' | 'Y3') => {
      const c = at(s);
      const n = normal(s);
      const off = (w / 2 - 0.25) * d;
      witness(c, 'core', rule, s);
      for (const side of [1, -1])
        witness(
          { x: c.x + n.x * off * side, y: c.y + n.y * off * side },
          'width',
          isLit ? 'Y3' : rule,
          s,
        );
    };
    const L = b.cand.length;
    if (kind === 'implementation') {
      for (const r of dashRuns(P, 1)) if (r.s1 - r.s0 >= 2) across((r.s0 + r.s1) / 2, 'Y1');
      for (let s = 8; s < L - 2; s += 10) witness(at(s), 'gap', 'Y1', s);
    } else if (kind === 'supporting') {
      for (const dot of dotCentres(P, 1)) witness(device(dot.c, d), 'dot', 'Y1', dot.s);
      for (let s = 2; s < L - 1; s += 4) witness(at(s), 'gap', 'Y1', s);
    } else for (let s = 2.5; s < L - 2; s += 5) across(s, 'Y1');
    if (line.superseded) {
      const { bars } = strikeBars(P, w, 1, b.cand.axis);
      for (const q of bars) {
        const a = {
          x: ((q[0]?.x ?? 0) + (q[3]?.x ?? 0)) / 2,
          y: ((q[0]?.y ?? 0) + (q[3]?.y ?? 0)) / 2,
        };
        const e = {
          x: ((q[1]?.x ?? 0) + (q[2]?.x ?? 0)) / 2,
          y: ((q[1]?.y ?? 0) + (q[2]?.y ?? 0)) / 2,
        };
        for (const f of [0.1, 0.9])
          witness(
            device({ x: a.x + (e.x - a.x) * f, y: a.y + (e.y - a.y) * f }, d),
            'strike bar',
            'Y2',
            L / 2,
          );
      }
    }
  }
};
