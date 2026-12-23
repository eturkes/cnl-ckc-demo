// k3st `## layout:check` (Y1–Y4 on the forced 2D route): the paint semantics, the one classification R3/R6 and Y read,
// the style grader and its pixel half, pure, on frames drawn from glref's own styled geometry — natively
// (`raster-prims.ts` `nativeCalls`) and as explicit pieces (`pathsOf`) — and on the planted defects each row refuses.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  styledLineParts,
  type P,
  type Prim,
  type StylePlant,
} from '../tools/layout-budget/glref-styles.ts';
import {
  meshOf,
  nativeCalls,
  pathsOf,
  ringOf,
  type Forced2dPlant,
  type NativeLine,
  type Op,
} from '../tools/layout-budget/raster-prims.ts';
import { expectLine } from '../tools/layout-budget/fidelity.mjs';
import {
  atLength,
  dashRuns,
  dotCentres,
  pointAt,
  tangentAt,
} from '../tools/layout-budget/styles.mjs';
import {
  blossom,
  candidateOf,
  candidatesOf,
  classify,
  goldBars,
  indexOf,
  onPath,
  subOn,
  wholeOn,
  type Bar,
  type Bundle,
  type Candidate,
  type Disk,
  type LineIn,
  type Path,
  type PathInk,
  type Point,
  type Poly,
  type Rect,
  type Sub,
} from '../tools/layout-probe/bundles.ts';
import {
  gradeStyles,
  inkOf,
  lookFault,
  offCanvas,
  patternFault,
  strikeFault,
} from '../tools/layout-probe/styles.ts';
import { dashInk, ringDisk } from '../tools/layout-probe/pieces.ts';
import { canCullAll } from '../tools/layout-probe/path.ts';
import { normalizePath } from '../tools/layout-probe/shape.ts';
import type { Call, State } from '../tools/layout-probe/observe.ts';
import { grade, type Line } from '../tools/layout-probe/oracle.ts';
import { goldOf, gradePixels } from '../tools/layout-probe/pixels.ts';
import { fanOffsets } from '../src/network/strokes.ts';
import { holds } from './support/property.ts';

const EDGE = '#78838f';
const HL = '#171b21';
const GROUND = '#f2f4f7';
const DOT = '#2f6f4e';
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const W = 320;
const H = 280;
const NODES: { id: string; x: number; y: number }[] = [
  { id: 'a', x: 40, y: 60 },
  { id: 'b', x: 250, y: 90 },
  { id: 'c', x: 50, y: 230 },
  { id: 'd', x: 270, y: 250 },
  { id: 'e', x: 160, y: 160 },
];
type Kind = 'recommendation' | 'implementation' | 'supporting';
interface SceneLine extends Line {
  kind: Kind;
  superseded: boolean;
}
const LINES: SceneLine[] = [
  { id: 'l0', source: 'a', target: 'b', kind: 'recommendation', superseded: false },
  { id: 'l1', source: 'a', target: 'b', kind: 'implementation', superseded: false },
  { id: 'l2', source: 'b', target: 'a', kind: 'supporting', superseded: false },
  { id: 'l3', source: 'c', target: 'd', kind: 'implementation', superseded: true },
  { id: 'l4', source: 'a', target: 'c', kind: 'supporting', superseded: false },
  { id: 'l5', source: 'd', target: 'b', kind: 'recommendation', superseded: true },
  { id: 'l6', source: 'e', target: 'd', kind: 'supporting', superseded: true },
];
const at = new Map(NODES.map((n) => [n.id, n]));
const index = new Map(NODES.map((n, i) => [n.id, i]));

interface Options {
  /** `plain` = today's unstyled frame: every line R6's solid path and head, no strike. */
  form: 'native' | 'explicit' | 'plain';
  lit?: readonly string[];
  hide?: readonly Kind[];
  plant?: Forced2dPlant | StylePlant | 'halo-dash' | 'lit-first' | 'kind-drawn' | 'kind-fan' | null;
  lines?: readonly SceneLine[];
  dpr?: number;
}
const base: State = {
  transform: [2, 0, 0, 2, 0, 0],
  font: '13px x',
  textRendering: 'geometricPrecision',
  align: 'center',
  baseline: 'alphabetic',
  width: 1.5,
  fill: EDGE,
  stroke: EDGE,
  alpha: 1,
  join: 'round',
  dash: [],
  offset: 0,
  cap: 'butt',
};
const opsCalls = (ops: readonly Op[], state: State): Call[] =>
  ops.map((o) => ({ name: o.op, args: [...o.args], state }));

/** The styled lines the frame draws: each with glref's parts, R6's path and its look. */
const styledOf = (o: Options) => {
  const all = o.lines ?? LINES;
  const shown = all.filter((l) => !(o.hide ?? []).includes(l.kind));
  const drawn = o.plant === 'kind-drawn' ? all : shown;
  const fan = (ls: readonly SceneLine[]) =>
    fanOffsets(
      ls.map((l) => ({ source: index.get(l.source) ?? 0, target: index.get(l.target) ?? 0 })),
    );
  const shownBend = fan(shown);
  const allBend = fan(all);
  const lit = new Set(o.lit ?? []);
  const stylePlant =
    o.plant &&
    !['halo-dash', 'lit-first', 'kind-drawn', 'kind-fan'].includes(o.plant) &&
    !o.plant.startsWith('2d-')
      ? (o.plant as StylePlant)
      : null;
  return drawn.map((l) => {
    const i = shown.indexOf(l);
    const bend =
      o.plant === 'kind-fan' || i < 0 ? (allBend[all.indexOf(l)] ?? 0) : (shownBend[i] ?? 0);
    const a = at.get(l.source) as P;
    const b = at.get(l.target) as P;
    const highlighted = lit.has(l.id);
    const w = highlighted ? 2.5 : 1.5;
    const input = { a, b, radius: 5, bend, kind: l.kind, superseded: l.superseded, highlighted };
    return {
      l,
      highlighted,
      w,
      parts: styledLineParts(input, 1, 1.5, stylePlant),
      path: expectLine({ a, b, radius: 5, bend, dpr: 1, lineWidth: w }).stroke,
    };
  });
};

/** One frame's recorded calls (CSS px under the DPR transform), as `observe.ts` reads them. */
const frameOf = (o: Options): Call[] => {
  const dpr = o.dpr ?? 2;
  const s0: State = { ...base, transform: [dpr, 0, 0, dpr, 0, 0] };
  const calls: Call[] = [
    { name: 'setTransform', args: [dpr, 0, 0, dpr, 0, 0], state: s0 },
    { name: 'fillRect', args: [0, 0, W, H], state: s0 },
  ];
  const lines = styledOf(o);
  const order = o.plant === 'lit-first' ? [true, false] : [false, true];
  if (o.form === 'plain')
    for (const x of lines) {
      const p = x.path;
      if (p.kind !== 'stroke' && p.kind !== 'curve')
        throw new Error('a path is a stroke or a curve');
      const head = x.parts.head;
      if (head.kind !== 'polygon') throw new Error('a head is a polygon');
      const state = { ...s0 };
      calls.push(
        { name: 'beginPath', args: [], state },
        { name: 'moveTo', args: [p.a.x, p.a.y], state },
        p.kind === 'curve'
          ? { name: 'quadraticCurveTo', args: [p.c.x, p.c.y, p.b.x, p.b.y], state }
          : { name: 'lineTo', args: [p.b.x, p.b.y], state },
        { name: 'stroke', args: [], state },
        { name: 'beginPath', args: [], state },
        ...head.p.map((q, k) => ({ name: k === 0 ? 'moveTo' : 'lineTo', args: [q.x, q.y], state })),
        { name: 'fill', args: [], state },
      );
    }
  else if (o.form === 'native') {
    const nl: NativeLine[] = order.flatMap((on) =>
      lines
        .filter((x) => x.highlighted === on)
        .map((x) => ({
          kind: x.l.kind,
          lit: x.highlighted,
          path: x.path,
          bars: x.parts.bars,
          head: x.parts.head,
        })),
    );
    // nativeCalls orders unlit before lit itself: `lit-first` re-sorts its output.
    let out = nativeCalls(nl, 1, o.plant?.startsWith('2d-') ? (o.plant as Forced2dPlant) : null);
    if (o.plant === 'lit-first')
      out = [
        ...out.filter((c) => 'token' in c && c.token === '--graph-highlight'),
        ...out.filter((c) => !('token' in c) || c.token !== '--graph-highlight'),
      ];
    for (const c of out) {
      if (c.call === 'clip' || c.call === 'restore') continue;
      const colour = c.token === '--graph-highlight' ? HL : EDGE;
      const state: State =
        c.call === 'fill'
          ? { ...s0, fill: colour }
          : {
              ...s0,
              stroke: colour,
              width: c.width,
              dash: [...c.dash],
              offset: c.offset,
              cap: c.cap,
            };
      calls.push({ name: 'beginPath', args: [], state }, ...opsCalls(c.ops, state), {
        name: c.call,
        args: [],
        state,
      });
    }
  } else
    for (const on of order)
      for (const x of lines.filter((y) => y.highlighted === on)) {
        const colour = x.highlighted ? HL : EDGE;
        for (const prims of [x.parts.shaft, x.parts.strike, [x.parts.head]]) {
          const { fill, strokes } = pathsOf(prims);
          for (const [width, ops] of strokes) {
            const state = { ...s0, stroke: colour, width };
            calls.push({ name: 'beginPath', args: [], state }, ...opsCalls(ops, state), {
              name: 'stroke',
              args: [],
              state,
            });
          }
          if (fill.length) {
            const state = { ...s0, fill: colour };
            calls.push({ name: 'beginPath', args: [], state }, ...opsCalls(fill, state), {
              name: 'fill',
              args: [],
              state,
            });
          }
        }
      }
  const dot: State = { ...s0, fill: DOT };
  calls.push({ name: 'beginPath', args: [], state: dot });
  for (const n of NODES)
    calls.push({ name: 'arc', args: [n.x, n.y, 5, 0, 2 * Math.PI], state: dot });
  calls.push({ name: 'fill', args: [], state: dot });
  if (o.plant === 'halo-dash') {
    const halo: State = { ...s0, dash: [6, 4], width: 6, stroke: GROUND };
    calls.push({
      name: 'strokeText',
      args: ['x', NODES[0]?.x ?? 0, (NODES[0]?.y ?? 0) + 30],
      state: halo,
    });
  }
  return calls;
};

const read = (o: Options, lines: readonly SceneLine[] = o.lines ?? LINES) => {
  const hidden = lines.filter((l) => (o.hide ?? []).includes(l.kind));
  return grade({
    calls: frameOf(o),
    nodes: NODES.map((n) => ({ ...n, W: 0, H: 0, label: [], reveal: Infinity })),
    lines: lines.filter((l) => !hidden.includes(l)),
    subject: null,
    blocks: [],
    camera: { zoom: 1, pan: { x: 0, y: 0 }, minZoom: 1, maxZoom: 1 },
    width: W,
    height: H,
    dpr: o.dpr ?? 2,
    font: '13px x',
    colours: {
      '--graph-edge': EDGE,
      '--graph-highlight': HL,
      '--surface-sunken': GROUND,
      ...Object.fromEntries(NODES.map((n) => [n.id, DOT])),
    },
    ink: {},
    at: 'T',
    styles: { lit: o.lit ?? null, hidden },
  });
};
const rules = (r: { errors: Record<string, string[]> }) => Object.keys(r.errors).sort();

describe('k3st layout:check paint semantics (pieces.ts)', () => {
  it('S1 dashInk paints the spec trace: phase from the offset, restarting per subpath, a zero-length dash a point, the end inclusive', () => {
    expect(dashInk(25, [], 0, 'butt')).toEqual([{ from: 0, to: 25, cap: 'butt' }]);
    expect(dashInk(25, [6, 4], 0, 'butt').map((i) => [i.from, i.to])).toEqual([
      [0, 6],
      [10, 16],
      [20, 25],
    ]);
    expect(dashInk(25, [6, 4], 2, 'butt').map((i) => [i.from, i.to])).toEqual([
      [0, 4],
      [8, 14],
      [18, 24],
    ]);
    expect(dashInk(8, [0, 4], 0, 'round').map((i) => i.from)).toEqual([0, 4, 8]);
    expect(dashInk(8, [0, 4], 0, 'butt')).toEqual([]);
    expect(dashInk(0, [], 0, 'butt')).toEqual([]);
    expect(dashInk(0, [], 0, 'round')).toEqual([{ from: 0, to: 0, cap: 'round' }]);
  });
  it('S2 dashInk ink holds a point exactly where the pattern laid from the offset is on (property)', () => {
    holds(
      fc.property(
        fc.integer({ min: 1, max: 400 }),
        fc.integer({ min: 1, max: 40 }),
        fc.integer({ min: 1, max: 40 }),
        fc.integer({ min: -200, max: 200 }),
        fc.integer({ min: 0, max: 999 }),
        (L10, on, off, o, u) => {
          const L = L10 / 2;
          const ink = dashInk(L, [on / 4, off / 4], o / 4, 'butt');
          const s = (L * (u + 0.5)) / 1000;
          const T = (on + off) / 4;
          const phase = (((s + o / 4) % T) + T) % T;
          const edge = Math.min(Math.abs(phase), Math.abs(phase - on / 4), Math.abs(phase - T));
          if (edge < 1e-9) return true;
          const inInk = ink.some((i) => s >= i.from && s <= i.to);
          return inInk === phase < on / 4;
        },
      ),
    );
  });
  it('S3 ringDisk reads a regular ring as its disk and refuses anything else', () => {
    const ring = ringOf({ x: 3, y: 4 }, 0.75);
    const d = ringDisk(ring);
    expect(d?.r).toBeCloseTo(0.75, 9);
    expect(d?.c.x).toBeCloseTo(3, 9);
    expect(ringDisk(ring.slice(0, 7))).toBeNull();
    expect(ringDisk(ring.map((p, k) => (k === 3 ? { x: p.x + 0.2, y: p.y } : p)))).toBeNull();
  });
});

describe('k3st layout:check Y1–Y4 on recorded frames (styles.ts over bundles.ts)', () => {
  it('Y0 a frame glref styles reads clean on R and Y, natively and as explicit pieces, lit or not, at three DPRs', () => {
    for (const form of ['native', 'explicit'] as const)
      for (const dpr of [1, 2, 3])
        for (const lit of [[], ['l1', 'l2', 'l3']])
          expect(read({ form, dpr, lit }).errors).toEqual({});
  });
  it('Y0k kinds hide their lines and re-spread the fans: clean on R and Y', () => {
    for (const form of ['native', 'explicit'] as const)
      expect(read({ form, hide: ['implementation'], lit: ['l0'] }).errors).toEqual({});
  });
  it('Y1u the unstyled frame (every line solid, no strike) passes R and reads Y1 and Y2 red', () => {
    const r = read({ form: 'plain' });
    expect(rules(r)).toEqual(['Y1', 'Y2']);
  });
  const refused: [string, Options, string][] = [
    ['an inherited dash offset', { form: 'native', plant: '2d-offset' }, 'Y1'],
    ['a recommendation under the dash list', { form: 'native', plant: '2d-rec-dash' }, 'Y1'],
    ['dashes with round caps', { form: 'native', plant: '2d-cap-round' }, 'Y1'],
    ['dots with butt caps', { form: 'native', plant: '2d-cap-butt' }, 'Y1'],
    ['the pattern laid tip → source', { form: 'native', plant: '2d-reverse' }, 'Y1'],
    ['a halo stroked under a dash', { form: 'native', plant: 'halo-dash' }, 'Y1'],
    ["a strike under its line's dash", { form: 'native', plant: '2d-strike-dash' }, 'Y2'],
    ['the pattern 2 px late', { form: 'explicit', plant: 'dash-phase' }, 'Y1'],
    ['runs 7 on / 3 off', { form: 'explicit', plant: 'dash-length' }, 'Y1'],
    ['dots drawn as dashes', { form: 'explicit', plant: 'dots-dashed' }, 'Y1'],
    ['the patterned kinds swapped', { form: 'explicit', plant: 'kind-swap' }, 'Y1'],
    ['a dot left out', { form: 'explicit', plant: 'dot-missing' }, 'Y1'],
    ['no strike', { form: 'explicit', plant: 'strike-none' }, 'Y2'],
    ['the strike at ±45°', { form: 'explicit', plant: 'strike-angle' }, 'Y2'],
    ['the strike 2 px along P', { form: 'explicit', plant: 'strike-shift' }, 'Y2'],
    ['a strike on every line', { form: 'explicit', plant: 'strike-all' }, 'Y2'],
    ['the highlight 2 px wide', { form: 'explicit', plant: 'hl-width', lit: ['l1'] }, 'Y3'],
    ['the lit lines drawn first', { form: 'native', plant: 'lit-first', lit: ['l1'] }, 'Y3'],
    [
      'a switched-off kind drawn',
      { form: 'native', plant: 'kind-drawn', hide: ['implementation'] },
      'Y4',
    ],
    [
      "fans keeping the hidden lines' slots",
      { form: 'native', plant: 'kind-fan', hide: ['implementation'] },
      'Y4',
    ],
  ];
  it.each(refused)('Y each planted defect is refused by its row: %s', (_, o, rule) => {
    expect(read({ form: o.form }).errors).toEqual({});
    expect(rules(read(o))).toContain(rule);
  });
  it('Y3w a lit line drawn unlit, and an unlit one drawn lit, read Y3', () => {
    const frame = read({ form: 'native', lit: ['l1'] });
    expect(frame.errors).toEqual({});
    // The frame draws l1 lit; graded as if l0 were the lit one, both looks are wrong.
    const calls = frameOf({ form: 'native', lit: ['l1'] });
    const r = grade({ ...gradeArgs(calls), styles: { lit: ['l0'], hidden: [] } });
    expect(rules(r)).toContain('Y3');
  });
});

/** grade()'s arguments for this scene around a given frame. */
const gradeArgs = (calls: Call[]) => ({
  calls,
  nodes: NODES.map((n) => ({ ...n, W: 0, H: 0, label: [], reveal: Infinity })),
  lines: LINES,
  subject: null,
  blocks: [],
  camera: { zoom: 1, pan: { x: 0, y: 0 }, minZoom: 1, maxZoom: 1 },
  width: W,
  height: H,
  dpr: 2,
  font: '13px x',
  colours: {
    '--graph-edge': EDGE,
    '--graph-highlight': HL,
    '--surface-sunken': GROUND,
    ...Object.fromEntries(NODES.map((n) => [n.id, DOT])),
  },
  ink: {},
  at: 'T',
});

describe('k3st layout:check collinear lines (the shipped layout holds exact columns)', () => {
  it('C1 two collinear lines sharing a stretch both ways read clean in both forms', () => {
    const column: SceneLine[] = [
      { id: 'c0', source: 'a', target: 'c', kind: 'implementation', superseded: false },
      { id: 'c1', source: 'c', target: 'a', kind: 'supporting', superseded: false },
    ];
    for (const form of ['native', 'explicit'] as const)
      expect(read({ form, lines: column }).errors).toEqual({});
  });
  it('C2 a stretch two lines of one source share is owed to each: clean drawn twice, Y1 drawn once', () => {
    // a, e and z lie on one line: n0's dots are n1's first dots.
    const z = { id: 'z', x: 280, y: 260 };
    NODES.push(z);
    at.set('z', z);
    index.set('z', NODES.length - 1);
    try {
      const lines: SceneLine[] = [
        { id: 'n0', source: 'a', target: 'e', kind: 'supporting', superseded: false },
        { id: 'n1', source: 'a', target: 'z', kind: 'supporting', superseded: false },
      ];
      expect(read({ form: 'explicit', lines }).errors).toEqual({});
      // The same frame with every ring already drawn at its centre left out of the later fills.
      const seen = new Set<string>();
      const once: Call[] = [];
      let path: Call[] = [];
      for (const c of frameOf({ form: 'explicit', lines })) {
        if (c.name === 'beginPath') path = [];
        if (c.name !== 'fill') {
          if (['moveTo', 'lineTo', 'closePath'].includes(c.name)) path.push(c);
          else once.push(c);
          continue;
        }
        const kept: Call[] = [];
        let sub: Call[] = [];
        const flush = () => {
          const pts = sub.filter((s) => s.name !== 'closePath');
          if (pts.length >= 8) {
            const cx = pts.reduce((s, q) => s + Number(q.args[0]), 0) / pts.length;
            const cy = pts.reduce((s, q) => s + Number(q.args[1]), 0) / pts.length;
            const k = `${cx.toFixed(6)} ${cy.toFixed(6)}`;
            if (seen.has(k)) sub = [];
            seen.add(k);
          }
          kept.push(...sub);
          sub = [];
        };
        for (const p of path) {
          if (p.name === 'moveTo') flush();
          sub.push(p);
        }
        flush();
        once.push(...kept, c);
      }
      const r = grade({
        ...gradeArgs(once),
        lines,
        nodes: NODES.map((n) => ({ ...n, W: 0, H: 0, label: [], reveal: Infinity })),
        colours: { ...gradeArgs(once).colours, z: DOT },
        styles: { lit: null, hidden: [] },
      });
      expect(rules(r)).toContain('Y1');
    } finally {
      NODES.pop();
      at.delete('z');
      index.delete('z');
    }
  });
});

describe('k3st layout:check pixels (pixels.ts): a raster wrong under the right calls', () => {
  /** An image of the scene: glref's own device-px parts meshed (`meshOf`) and rasterized 4 × 4 a pixel, over the ground. */
  const imageOf = (o: Options) => {
    const dpr = o.dpr ?? 2;
    const w = W * dpr;
    const h = H * dpr;
    const rgba = new Uint8ClampedArray(w * h * 4);
    const ground = rgb(GROUND);
    for (let i = 0; i < w * h; i++) rgba.set([...ground, 255], 4 * i);
    const groups: { colour: number[]; prims: Prim[] }[] = [];
    for (const on of [false, true])
      groups.push({
        colour: rgb(on ? HL : EDGE),
        prims: styledOf(o)
          .filter((x) => x.highlighted === on)
          .flatMap((x) => [...x.parts.shaft, ...x.parts.strike, x.parts.head])
          .map((p) => scale(p, dpr)),
      });
    groups.push({
      colour: rgb(DOT),
      prims: NODES.map((n) => ({ kind: 'disk', c: { x: n.x * dpr, y: n.y * dpr }, r: 5 * dpr })),
    });
    for (const g of groups) {
      const tris = meshOf(g.prims);
      const cells = new Map<number, number[]>();
      for (let t = 0; t < tris.length; t += 6) {
        const xs = [tris[t] ?? 0, tris[t + 2] ?? 0, tris[t + 4] ?? 0];
        const ys = [tris[t + 1] ?? 0, tris[t + 3] ?? 0, tris[t + 5] ?? 0];
        for (let cy = Math.floor(Math.min(...ys) / 8); cy <= Math.floor(Math.max(...ys) / 8); cy++)
          for (
            let cx = Math.floor(Math.min(...xs) / 8);
            cx <= Math.floor(Math.max(...xs) / 8);
            cx++
          ) {
            const k = cy * 4096 + cx;
            const list = cells.get(k);
            if (list) list.push(t);
            else cells.set(k, [t]);
          }
      }
      const inside = (x: number, y: number) =>
        (cells.get(Math.floor(y / 8) * 4096 + Math.floor(x / 8)) ?? []).some((t) => {
          const [ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0] = tris.subarray(t, t + 6);
          const d1 = (x - bx) * (ay - by) - (ax - bx) * (y - by);
          const d2 = (x - cx) * (by - cy) - (bx - cx) * (y - cy);
          const d3 = (x - ax) * (cy - ay) - (cx - ax) * (y - ay);
          return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
        });
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (!cells.has(Math.floor(y / 8) * 4096 + Math.floor(x / 8))) continue;
          let n = 0;
          for (let i = 0; i < 4; i++)
            for (let j = 0; j < 4; j++) if (inside(x + (i + 0.5) / 4, y + (j + 0.5) / 4)) n++;
          if (n === 0) continue;
          const a = n / 16;
          const at = 4 * (y * w + x);
          for (let k = 0; k < 3; k++)
            rgba[at + k] = Math.round((rgba[at + k] ?? 0) * (1 - a) + (g.colour[k] ?? 0) * a);
        }
    }
    return { width: w, height: h, rgba };
  };
  const scale = (p: Prim, d: number): Prim => {
    const s = (q: P) => ({ x: q.x * d, y: q.y * d });
    switch (p.kind) {
      case 'stroke':
        return { ...p, a: s(p.a), b: s(p.b), h: p.h * d };
      case 'curve':
        return { ...p, a: s(p.a), c: s(p.c), b: s(p.b), h: p.h * d };
      case 'sweep':
        return { ...p, a: s(p.a), c: s(p.c), b: s(p.b), h: p.h * d };
      case 'polygon':
        return { kind: 'polygon', p: p.p.map(s) };
      case 'disk':
        return { kind: 'disk', c: s(p.c), r: p.r * d };
    }
  };
  const pixels = (o: Options, raster: Options) => {
    const r = read(o);
    const errors: Record<string, string[]> = {};
    const counts: Record<string, number> = {};
    gradePixels(
      {
        image: imageOf(raster),
        dpr: o.dpr ?? 2,
        matched: r.matched,
        lit: new Set(o.lit ?? []),
        rgb: { edge: rgb(EDGE), highlight: rgb(HL), ground: rgb(GROUND) },
        dots: NODES.map((n) => ({ c: n, r: 5 })),
        labels: [],
      },
      (ok, rule, detail) => {
        if (!ok) (errors[rule] ??= []).push(detail);
      },
      (k) => {
        counts[k] = (counts[k] ?? 0) + 1;
      },
    );
    return { errors, counts };
  };
  it('X1 the scene raster reads clean, every kind read as ink and as gap', () => {
    const { errors, counts } = pixels(
      { form: 'native', lit: ['l2'] },
      { form: 'native', lit: ['l2'] },
    );
    expect(errors).toEqual({});
    for (const k of ['implementation', 'supporting']) {
      expect(counts[`pixels-${k}-ink`]).toBeGreaterThan(0);
      expect(counts[`pixels-${k}-gap`]).toBeGreaterThan(0);
    }
    expect(counts['pixels-recommendation-ink']).toBeGreaterThan(0);
  });
  const wrong: [string, Options, Options, string][] = [
    ['2 px late', { form: 'native' }, { form: 'native', plant: 'dash-phase' }, 'Y1'],
    ['without its strike', { form: 'native' }, { form: 'native', plant: 'strike-none' }, 'Y2'],
    ['unlit where l0 is lit', { form: 'native', lit: ['l0'] }, { form: 'native' }, 'Y3'],
  ];
  it.each(wrong)(
    'X2 a raster %s under the right calls is refused by its row',
    (_, calls, raster, rule) => {
      expect(Object.keys(pixels(calls, raster).errors)).toContain(rule);
    },
  );
  /** The raster of o, each pixel moved from the ground toward colour by t (0 = as drawn), or kept within t of the ground's distance. */
  const rasters = new Map<string, ReturnType<typeof imageOf>>();
  const toward = (o: Options, colour: string, t: number, scale = 1) => {
    const key = JSON.stringify(o);
    let drawn = rasters.get(key);
    if (!drawn) rasters.set(key, (drawn = imageOf(o)));
    const img = { ...drawn, rgba: new Uint8ClampedArray(drawn.rgba) };
    const g = rgb(GROUND);
    const c = rgb(colour);
    for (let i = 0; i < img.rgba.length; i += 4)
      for (let k = 0; k < 3; k++) {
        const v = img.rgba[i + k] ?? 0;
        const scaled = (g[k] ?? 0) + (v - (g[k] ?? 0)) * scale;
        img.rgba[i + k] = Math.round(scaled + ((c[k] ?? 0) - scaled) * t);
      }
    return img;
  };
  const graded = (
    o: Options,
    image: { width: number; height: number; rgba: Uint8ClampedArray },
    labels: Rect[] = [],
  ) => {
    const r = read(o);
    const errors: Record<string, string[]> = {};
    const counts: Record<string, number> = {};
    gradePixels(
      {
        image,
        dpr: o.dpr ?? 2,
        matched: r.matched,
        lit: new Set(o.lit ?? []),
        rgb: { edge: rgb(EDGE), highlight: rgb(HL), ground: rgb(GROUND) },
        dots: NODES.map((n) => ({ c: n, r: 5 })),
        labels,
      },
      (ok, rule, detail) => {
        if (!ok) (errors[rule] ??= []).push(detail);
      },
      (k) => {
        counts[k] = (counts[k] ?? 0) + 1;
      },
    );
    return { errors, counts };
  };
  const pixelsOf = (details: string[]) =>
    details.map((d) => /pixel \((\d+), (\d+)\)/u.exec(d)?.slice(1).map(Number) ?? []);

  it('X3 an empty raster fails every kind by its row — a lit dashed line by Y1 at its core and Y3 at its width — and a flood of the edge colour fails the gaps (Y1) and the lit line (Y3)', () => {
    const o: Options = { form: 'native', lit: ['l1'] };
    const blank = graded(o, toward(o, GROUND, 1));
    expect(Object.keys(blank.errors).sort()).toEqual(['Y1', 'Y2', 'Y3']);
    for (const k of [
      'l0 recommendation',
      'l1 implementation lit',
      'l2 supporting',
      'l3 implementation',
    ])
      expect(
        blank.errors['Y1']?.some((d) => d.startsWith(k)),
        k,
      ).toBe(true);
    expect(blank.errors['Y2']?.every((d) => /\(strike bar\)$/u.test(d))).toBe(true);
    expect(
      blank.errors['Y3']?.every(
        (d) => d.startsWith('l1 implementation lit') && /\(width\)$/u.test(d),
      ),
    ).toBe(true);
    const flood = graded(o, toward(o, EDGE, 1));
    expect(Object.keys(flood.errors).sort()).toEqual(['Y1', 'Y3']);
    expect(
      flood.errors['Y1']?.every((d) => /leaves a gap \((gap|dot)\)$/u.test(d) || / gap /u.test(d)),
    ).toBe(true);
    expect(flood.errors['Y3']?.every((d) => d.startsWith('l1 implementation lit'))).toBe(true);
  });

  it('X4 the bounds: ink a quarter faint and a gap a fifth inked read clean; a third faint or a gap a third inked are refused', () => {
    const o: Options = { form: 'native' };
    expect(graded(o, toward(o, GROUND, 0, 0.78)).errors).toEqual({});
    expect(Object.keys(graded(o, toward(o, GROUND, 0, 0.6)).errors)).toContain('Y1');
    expect(graded(o, toward(o, EDGE, 0.2)).errors).toEqual({});
    expect(Object.keys(graded(o, toward(o, EDGE, 0.3)).errors)).toContain('Y1');
  });

  it('X5 a label region and the image bounds keep their pixels out: a label over the canvas reads nothing; over its left half, nothing refused there; a raster half as wide, nothing refused past it', () => {
    const o: Options = { form: 'native' };
    const dpr = 2;
    const blank = toward(o, GROUND, 1);
    const covered = graded(o, blank, [{ left: 0, right: W, top: 0, bottom: H }]);
    expect(covered).toEqual({ errors: {}, counts: {} });
    const half = graded(o, blank, [{ left: 0, right: W / 2, top: 0, bottom: H }]);
    const xs = pixelsOf(Object.values(half.errors).flat()).map(([x]) => x ?? 0);
    expect(xs.length).toBeGreaterThan(0);
    expect(Math.min(...xs)).toBeGreaterThan((W / 2) * dpr);
    const w = (W * dpr) / 2;
    const narrow = { width: w, height: H * dpr, rgba: new Uint8ClampedArray(w * H * dpr * 4) };
    for (let i = 0; i < narrow.rgba.length; i += 4) narrow.rgba.set([...rgb(GROUND), 255], i);
    const cut = graded(o, narrow);
    const cx = pixelsOf(Object.values(cut.errors).flat()).map(([x]) => x ?? 0);
    expect(cx.length).toBeGreaterThan(0);
    expect(Math.max(...cx)).toBeLessThan(w);
    const whole = graded(o, blank);
    expect(Object.values(cut.counts).reduce((a, b) => a + b, 0)).toBeLessThan(
      Object.values(whole.counts).reduce((a, b) => a + b, 0),
    );
  });
});

describe('k3st layout:check R3 + R6 without a style state (the geometry leg): one whole stroke a path', () => {
  const plain = () => frameOf({ form: 'plain' });
  const geometry = (calls: Call[], lines: readonly SceneLine[] = LINES) =>
    grade({ ...gradeArgs(calls), lines }).errors;
  it('G0 the unstyled frame reads clean', () => {
    expect(geometry(plain())).toEqual({});
  });
  it('G1 a shaft stopped 10 px short under its right head is refused (R6)', () => {
    const calls = plain();
    const k = calls.findIndex((c, i) => c.name === 'lineTo' && calls[i + 1]?.name === 'stroke');
    const from = calls[k - 1];
    const to = calls[k];
    if (!from || !to) throw new Error('no straight shaft');
    const [ax, ay] = from.args.map(Number) as [number, number];
    const [bx, by] = to.args.map(Number) as [number, number];
    const L = Math.hypot(bx - ax, by - ay);
    calls[k] = { ...to, args: [bx - ((bx - ax) / L) * 10, by - ((by - ay) / L) * 10] };
    expect(Object.keys(geometry(calls))).toContain('R6');
  });
  it('G2 an extra triangle at the middle of a line is refused (R6)', () => {
    const calls = plain();
    const a = at.get('c') as P;
    const b = at.get('d') as P;
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const s = { ...base, fill: EDGE };
    calls.splice(
      -NODES.length - 2,
      0,
      { name: 'beginPath', args: [], state: s },
      { name: 'moveTo', args: [m.x, m.y - 3], state: s },
      { name: 'lineTo', args: [m.x + 3, m.y + 2], state: s },
      { name: 'lineTo', args: [m.x - 3, m.y + 2], state: s },
      { name: 'fill', args: [], state: s },
    );
    expect(Object.keys(geometry(calls))).toContain('R6');
  });
  it('G3 a 0.75 px disk filled on a centreline off its pattern is refused (R6)', () => {
    const calls = plain();
    const a = at.get('a') as P;
    const b = at.get('c') as P;
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const s = { ...base, fill: EDGE };
    calls.splice(
      -NODES.length - 2,
      0,
      { name: 'beginPath', args: [], state: s },
      { name: 'arc', args: [m.x, m.y, 0.75, 0, 2 * Math.PI], state: s },
      { name: 'fill', args: [], state: s },
    );
    expect(Object.keys(geometry(calls))).toContain('R6');
  });
  it('G4 a fan at its contact zoom reads clean as four retraces along one ray, and one left out is refused (R6)', () => {
    const p = { id: 'p', x: 150, y: 40 };
    const q = { id: 'q', x: 150 + 6 * 0.6, y: 40 + 6 * 0.8 };
    NODES.push(p, q);
    for (const n of [p, q]) {
      at.set(n.id, n);
      index.set(n.id, NODES.indexOf(n));
    }
    try {
      const fan: SceneLine[] = [0, 1, 2, 3].map((k) => ({
        id: `f${String(k)}`,
        source: 'p',
        target: 'q',
        kind: 'recommendation',
        superseded: false,
      }));
      const calls = frameOf({ form: 'plain', lines: fan });
      const args = {
        ...gradeArgs(calls),
        lines: fan,
        colours: { ...gradeArgs(calls).colours, p: DOT, q: DOT },
      };
      args.nodes = NODES.map((n) => ({ ...n, W: 0, H: 0, label: [], reveal: Infinity }));
      expect(grade(args).errors).toEqual({});
      // Leave the second stroke out: its head stays, shared with the sibling on its side.
      const strokes = calls.flatMap((c, k) => (c.name === 'stroke' ? [k] : []));
      const second = strokes[1] ?? -1;
      const begin = calls
        .slice(0, second)
        .map((c) => c.name)
        .lastIndexOf('beginPath');
      const dropped = calls.filter((_, k) => k < begin || k > second);
      expect(Object.keys(grade({ ...args, calls: dropped }).errors)).toContain('R6');
    } finally {
      NODES.splice(NODES.length - 2, 2);
      for (const id of ['p', 'q']) {
        at.delete(id);
        index.delete(id);
      }
    }
  });

  it('G5 a head left out, a head or a shaft in another colour are each refused by name (R6)', () => {
    const block = (calls: Call[], name: string) => {
      const end = calls.findIndex((c) => c.name === name);
      return [
        calls
          .slice(0, end)
          .map((c) => c.name)
          .lastIndexOf('beginPath'),
        end,
      ] as const;
    };
    const headless = plain();
    const [h0, h1] = block(headless, 'fill');
    headless.splice(h0, h1 - h0 + 1);
    expect(geometry(headless)['R6']).toContain('T/a/b: arrowhead missing');
    const recolour = (name: string, key: 'fill' | 'stroke') => {
      const calls = plain();
      const [u, v] = block(calls, name);
      for (let k = u; k <= v; k++) {
        const c = calls[k] as Call;
        calls[k] = { ...c, state: { ...c.state, [key]: '#ff0000' } };
      }
      return geometry(calls)['R6'] ?? [];
    };
    expect(recolour('fill', 'fill')).toContain('T/a/b: arrow colour differs from token');
    expect(recolour('stroke', 'stroke')).toContain('T/a/b: line colour differs from token');
  });

  it("G6 the concept dots: an arc short of a whole circle and a fill off the token are refused by node (R3); firstDot is the dots' fill call", () => {
    const calls = plain();
    expect(grade({ ...gradeArgs(calls), lines: LINES }).firstDot).toBe(calls.length - 1);
    const half = plain();
    const k = half.findIndex((c) => c.name === 'arc');
    const arc = half[k] as Call;
    half[k] = { ...arc, args: [arc.args[0], arc.args[1], 5, 0, Math.PI] };
    expect(geometry(half)['R3']).toContain('T/a: dot arc is not a whole circle');
    const tinted = plain();
    const last = tinted.at(-1) as Call;
    tinted[tinted.length - 1] = { ...last, state: { ...last.state, fill: '#ff0000' } };
    expect(geometry(tinted)['R3']).toContain('T/a: dot fill differs from token');
  });

  it('G7 under a style state, a line disk filled as half an arc is refused (R6) and stays a line disk, never a concept dot (R3)', () => {
    const calls = frameOf({ form: 'native' });
    const s = { ...base, fill: EDGE };
    calls.splice(
      -NODES.length - 2,
      0,
      { name: 'beginPath', args: [], state: s },
      { name: 'arc', args: [5, 5, 0.75, 0, Math.PI], state: s },
      { name: 'fill', args: [], state: s },
    );
    const r = grade({ ...gradeArgs(calls), styles: { lit: null, hidden: [] } });
    expect(r.errors['R6']).toContain('T/line disk at {"x":5,"y":5} is not a whole circle');
    expect(r.errors['R3']).toBeUndefined();
  });

  it('G8 subpaths that paint nothing read nothing — a fill of two corners, a lone moveTo before a shaft — and a bent polyline is refused once (R6)', () => {
    const calls = plain();
    const s = { ...base, fill: EDGE };
    calls.splice(
      -NODES.length - 2,
      0,
      { name: 'beginPath', args: [], state: s },
      { name: 'moveTo', args: [5, 5], state: s },
      { name: 'lineTo', args: [9, 5], state: s },
      { name: 'fill', args: [], state: s },
    );
    const m = calls.findIndex((c) => c.name === 'moveTo');
    calls.splice(m, 0, { ...(calls[m] as Call), args: [1, 1] });
    expect(geometry(calls)).toEqual({});
    const bent = plain();
    const t = { ...base, stroke: EDGE };
    bent.splice(
      -NODES.length - 2,
      0,
      { name: 'beginPath', args: [], state: t },
      { name: 'moveTo', args: [5, 5], state: t },
      { name: 'lineTo', args: [10, 5], state: t },
      { name: 'lineTo', args: [10, 10], state: t },
      { name: 'stroke', args: [], state: t },
    );
    expect(geometry(bent)).toEqual({
      R6: ['T/stroked subpath is neither the declared straight line nor a quadratic'],
    });
  });

  it('G9 a line drawn neither as shaft nor as head, crossing the canvas, is refused as missing (R6)', () => {
    const calls = plain();
    // Seven lines of nine calls each after setTransform and fillRect: l3 (c → d) is the fourth.
    const from = 2 + 9 * 3;
    expect([calls[from]?.name, calls[from + 8]?.name]).toEqual(['beginPath', 'fill']);
    calls.splice(from, 9);
    expect(geometry(calls)['R6']).toContain(
      'T/c/d: missing path must cross canvas in every legal placement (drawn 0 of 1; offsets left [0])',
    );
  });

  /** The frame with every subpath, triangle and arc whose box misses the canvas (`w` × `h`) + 4 px left out. */
  const culled = (calls: readonly Call[], w: number, h: number): Call[] => {
    const out: Call[] = [];
    let path: Call[][] = [];
    for (const c of calls) {
      if (c.name === 'moveTo' || c.name === 'arc') path.push([c]);
      else if (c.name === 'lineTo' || c.name === 'quadraticCurveTo') path.at(-1)?.push(c);
      else if (c.name === 'stroke' || c.name === 'fill') {
        for (const part of path) {
          const r = part[0]?.name === 'arc' ? Number(part[0].args[2]) : 0;
          const n = part.flatMap((p) =>
            p.name === 'arc' ? p.args.slice(0, 2) : p.args,
          ) as number[];
          const xs = n.filter((_, k) => k % 2 === 0);
          const ys = n.filter((_, k) => k % 2 === 1);
          const off =
            Math.max(...xs) + r < -4 ||
            Math.min(...xs) - r > w + 4 ||
            Math.max(...ys) + r < -4 ||
            Math.min(...ys) - r > h + 4;
          if (!off) out.push(...part);
        }
        out.push(c);
        path = [];
      } else out.push(c);
    }
    return out.map((c) => (c.name === 'fillRect' ? { ...c, args: [0, 0, w, h] } : c));
  };

  it('G10 a styled frame reads clean on R3 + R6, natively and as explicit pieces, and with the pieces off the canvas left out', () => {
    for (const form of ['native', 'explicit'] as const)
      for (const dpr of [1, 2, 3]) {
        const calls = frameOf({ form, dpr });
        expect(grade({ ...gradeArgs(calls), dpr }).errors).toEqual({});
        for (const [w, h] of [
          [160, 280],
          [320, 130],
          [90, 90],
        ] as const)
          expect(
            grade({ ...gradeArgs(culled(calls, w, h)), dpr, width: w, height: h }).errors,
          ).toEqual({});
      }
  });

  it('G11 on a canvas that cuts them, a line none of whose pieces draw is refused as missing, a head on the canvas left out by name, one off it not (R6)', () => {
    const [w, h] = [160, 280];
    const cut = (keep: (block: readonly Call[]) => boolean, lines = LINES) => {
      const calls = culled(frameOf({ form: 'explicit', lines }), w, h);
      const out: Call[] = [];
      let block: Call[] = [];
      for (const c of calls) {
        block.push(c);
        if (c.name !== 'stroke' && c.name !== 'fill') continue;
        if (keep(block)) out.push(...block);
        block = [];
      }
      return grade({ ...gradeArgs([...out, ...block]), width: w, height: h }).errors;
    };
    const near = (q: P) => (c: Call) =>
      c.name !== 'beginPath' &&
      c.args.length >= 2 &&
      Math.hypot(Number(c.args[0]) - q.x, Number(c.args[1]) - q.y) < 1e-6;
    expect(cut(() => true)).toEqual({});
    // l4 (a → c) is the canvas's one dotted line whose head shows.
    const l4 = styledOf({ form: 'explicit' }).find((x) => x.l.id === 'l4');
    if (l4?.parts.head.kind !== 'polygon') throw new Error('no head');
    const tip = l4.parts.head.p[0] as P;
    expect(cut((b) => !b.some(near(tip)))['R6']).toContain('T/a/c: arrowhead missing');
    // l3 (c → d) enters the canvas dashed, its head past the right edge.
    const l3 = cut(
      () => true,
      LINES.filter((l) => l.id !== 'l3'),
    );
    expect(l3['R6']?.some((m) => m.startsWith('T/c/d: missing path'))).toBe(true);
  });

  /** A frame of `lines` drawn piece by piece from the gold's own runs and disks, each path's head after them. */
  const goldFrame = (lines: SceneLine[]): Call[] => {
    const state: State = { ...base };
    const calls = frameOf({ form: 'plain', lines: [] });
    const dots = calls.splice(2);
    for (const { l, path, parts } of styledOf({ form: 'explicit', lines })) {
      if (path.kind !== 'stroke' && path.kind !== 'curve') throw new Error('no path');
      if (parts.head.kind !== 'polygon') throw new Error('no head');
      const p: Path = { a: path.a, c: path.kind === 'curve' ? path.c : null, b: path.b };
      if (l.kind === 'implementation')
        for (const { t0, t1 } of dashRuns(p, 1)) {
          const [a, b] = [pointAt(p, t0), pointAt(p, t1)];
          const c = p.c === null ? null : blossom({ ...p, c: p.c }, t0, t1);
          calls.push(
            { name: 'beginPath', args: [], state },
            { name: 'moveTo', args: [a.x, a.y], state },
            c === null
              ? { name: 'lineTo', args: [b.x, b.y], state }
              : { name: 'quadraticCurveTo', args: [c.x, c.y, b.x, b.y], state },
            { name: 'stroke', args: [], state },
          );
        }
      if (l.kind === 'supporting')
        for (const { c } of dotCentres(p, 1))
          calls.push(
            { name: 'beginPath', args: [], state },
            { name: 'arc', args: [c.x, c.y, 0.75, 0, 2 * Math.PI], state },
            { name: 'fill', args: [], state },
          );
      calls.push(
        { name: 'beginPath', args: [], state },
        ...parts.head.p.map((q, k) => ({
          ...{ name: k === 0 ? 'moveTo' : 'lineTo', args: [q.x, q.y], state },
        })),
        { name: 'fill', args: [], state },
      );
    }
    return [...calls, ...dots];
  };

  it('G13 a line whose one piece on the canvas is the disk at a source it shares reads drawn, and missing without it (R6)', () => {
    const lines: SceneLine[] = [
      { id: 'n0', source: 'a', target: 'b', kind: 'supporting', superseded: false },
      { id: 'n1', source: 'a', target: 'c', kind: 'supporting', superseded: false },
    ];
    // a stands 1 px inside the right edge: a → b shows its first disk alone.
    const [w, h] = [41, 280];
    const frame = culled(goldFrame(lines), w, h).filter(
      (c) => !(c.name === 'arc' && c.args[2] === 0.75 && Number(c.args[0]) > w + 0.75),
    );
    const args = { ...gradeArgs(frame), lines, width: w, height: h };
    expect(grade(args).errors).toEqual({});
    const bare = frame.filter(
      (c) => !(c.name === 'arc' && c.args[2] === 0.75 && Number(c.args[1]) < 61),
    );
    expect(bare.length).toBe(frame.length - 2);
    expect(
      grade({ ...args, calls: bare }).errors['R6']?.some((m) =>
        m.startsWith('T/a/b: missing path'),
      ),
    ).toBe(true);
  });

  it('G14 a fan of patterned lines at its contact zoom, drawn piece by piece along one ray, reads clean; its disks left out, it is refused (R6)', () => {
    const p = { id: 'p', x: 150, y: 40 };
    const q = { id: 'q', x: 150 + 6 * 0.6, y: 40 + 6 * 0.8 };
    NODES.push(p, q);
    for (const n of [p, q]) {
      at.set(n.id, n);
      index.set(n.id, NODES.indexOf(n));
    }
    try {
      const fan = [0, 1, 2, 3].map((k): SceneLine => ({
        ...{ id: `f${String(k)}`, source: 'p', target: 'q', superseded: false },
        kind: 'supporting',
      }));
      const calls = goldFrame(fan);
      const args = { ...gradeArgs(calls), lines: fan };
      const errors = (drawn: Call[]) =>
        grade({
          ...{ ...args, calls: drawn },
          colours: { ...args.colours, ...{ p: DOT, q: DOT } },
          nodes: NODES.map((n) => ({ ...n, W: 0, H: 0, label: [], reveal: Infinity })),
        }).errors;
      expect(errors(calls)).toEqual({});
      const bare = calls.filter((c) => c.name !== 'arc' || c.args[2] !== 0.75);
      expect(errors(bare)['R6']?.some((m) => m.startsWith('T/p/q: missing path'))).toBe(true);
    } finally {
      NODES.length -= 2;
      for (const id of ['p', 'q']) {
        at.delete(id);
        index.delete(id);
      }
    }
  });

  it('G12 lines sharing a stretch: drawn, read clean whole and where the canvas shows the shared stretch alone; the longer one left undrawn past it is refused (R6)', () => {
    const z = { id: 'z', x: 280, y: 260 };
    NODES.push(z);
    at.set('z', z);
    index.set('z', NODES.length - 1);
    try {
      const lines: SceneLine[] = [
        { id: 'n0', source: 'a', target: 'e', kind: 'supporting', superseded: false },
        { id: 'n1', source: 'a', target: 'z', kind: 'supporting', superseded: false },
      ];
      const all = frameOf({ form: 'explicit', lines });
      const args = { ...gradeArgs(all), lines };
      expect(grade(args).errors).toEqual({});
      const [w, h] = [100, 280];
      const small = { ...args, width: w, height: h };
      expect(grade({ ...small, calls: culled(all, w, h) }).errors).toEqual({});
      const one = frameOf({ form: 'explicit', lines: lines.slice(0, 1) });
      expect(grade({ ...args, calls: one }).errors['R6']?.[0]).toMatch(/^T\/a\/z: missing path/u);
    } finally {
      NODES.pop();
      at.delete('z');
      index.delete('z');
    }
  });
});

describe('g4d part 2: the pieces of a retraced path (bundles.ts, shape.ts)', () => {
  // P runs out from (0, 0) to its turnaround at (0, 25) and back: s ≤ 25 lies at y = s, s > 25 at y = 50 − s.
  const cand = () => {
    const c = candidateOf('s', 't', { x: 0, y: 0 }, { x: 6, y: 0 }, 6, 25, {
      run: true,
      disk: true,
      bar: false,
    });
    if (!c) throw new Error('no path');
    return c;
  };
  const y = (s: number) => (s <= 25 ? s : 50 - s);
  const t = (s: number) => {
    const out = (1 - Math.sqrt(1 - y(s) / 25)) / 2;
    return s <= 25 ? out : 1 - out;
  };
  const state: State = { ...base, transform: [1, 0, 0, 1, 0, 0], stroke: EDGE };
  const run = (s0: number, s1: number): Sub => ({
    // Past the turnaround a run is a quadratic reaching beyond its own ends: P's blossom there.
    p: {
      a: { x: 0, y: y(s0) },
      c: s0 < 25 && s1 > 25 ? { x: 0, y: (t(s0) + t(s1) - 2 * t(s0) * t(s1)) * 50 } : null,
      b: { x: 0, y: y(s1) },
    },
    ...{ length: NaN, state, width: 1.5, order: 1 },
  });
  const disk = (s: number): Disk => ({ c: { x: 0, y: y(s) }, r: 0.75, colour: EDGE, order: 1 });
  it('B20 a run out, back or round the turnaround and a disk on the way back each read at their own place on the pattern', () => {
    const runs = [0, 10, 20, 30, 40].map((s) => run(s, s + 6));
    const disks = Array.from({ length: 13 }, (_, k) => disk(4 * k));
    const { bundles, stray, pool } = classify({ subs: runs, polys: [], disks }, [cand()], false);
    expect([stray, pool]).toEqual([[], []]);
    const ink = [...bundles.values()].flatMap((b) => b.ink);
    const rounded = (v: number) => Math.round(v * 1e3) / 1e3;
    expect(
      ink.filter((i) => i.cap === 'butt').map(({ s0, s1 }) => [rounded(s0), rounded(s1)]),
    ).toEqual([0, 10, 20, 30, 40].map((s) => [s, s + 6]));
    expect(ink.filter((i) => i.cap === 'disk').map(({ s0 }) => rounded(s0))).toEqual(
      disks.map((_, k) => 4 * k),
    );
  });
  it('B21 a run that turns short of the turnaround, one off the pattern both ways and a disk off it both ways are strays', () => {
    const short = run(20, 26);
    const bent = { ...short, p: { ...short.p, c: { x: 0, y: 26 } } };
    const { bundles, stray } = classify(
      { subs: [bent, run(3, 9), run(41, 47)], polys: [], disks: [disk(5), disk(43)] },
      [cand()],
      false,
    );
    expect(bundles.size).toBe(0);
    expect(stray.map(({ what }) => what)).toEqual([
      'stroked subpath',
      'stroked subpath',
      'stroked subpath',
      'line disk',
      'line disk',
    ]);
  });
  it('B22 one quadratic reaching past its own ends along their line is itself, its control kept; two of them are no path', () => {
    const [a, b] = [
      { x: 0, y: 20 },
      { x: 0, y: 24 },
    ];
    const control = { x: 0, y: 27.2 };
    expect(normalizePath(a, [{ control, end: b }])).toEqual({ end: b, control, valid: true });
    expect(normalizePath(a, [{ control: { x: 0, y: 22 }, end: b }])).toEqual({
      ...{ end: b, control: null, valid: true },
    });
    expect(
      normalizePath(a, [
        { control: { x: 0, y: 15 }, end: { x: 0, y: 18 } },
        { control: null, end: b },
      ]).valid,
    ).toBe(false);
  });
});

describe('g4d part 2: a missing path of a patterned line (path.ts)', () => {
  const across = (left: number, right: number): Rect => ({ left, right, top: -20, bottom: 20 });
  const missing = (kind: string, screen: Rect, offset = 0, superseded = false) =>
    canCullAll(
      [offset],
      [{ source: { x: 0, y: 0 }, target: { x: 100, y: 0 }, radius: 5, kind, superseded }],
      screen,
    );
  it('C1 a canvas that shows a stretch between two of its pieces alone excuses it, one that holds a piece or part of one does not', () => {
    // Dots at 40 and 44, 0.75 px round each; runs [40, 46] and [50, 56].
    expect(missing('supporting', across(41, 43))).toBe(true);
    expect(missing('supporting', across(41, 43.3))).toBe(false);
    expect(missing('supporting', across(40.7, 43))).toBe(false);
    expect(missing('implementation', across(47, 49))).toBe(true);
    expect(missing('implementation', across(46.7, 49))).toBe(false);
    expect(missing('implementation', across(42, 44))).toBe(false);
    expect(missing('recommendation', across(47, 49))).toBe(false);
    expect(missing('recommendation', across(41, 43))).toBe(false);
  });
  it('C2 a strike bar or the head on the canvas shows the path, and a bent path reads both its sides', () => {
    // P runs to its tip at 94: its middle at 47, its bars 4 px either way at ±60°, its head from 87.
    expect(missing('implementation', across(47, 49), 0, true)).toBe(false);
    expect(missing('supporting', across(89, 91))).toBe(false);
    const above: Rect = { left: 47, right: 48.4, top: 9, bottom: 11 };
    // Bent 10 px to either side, one side of the canvas empty: the empty side excuses it.
    expect(missing('recommendation', above, 10)).toBe(true);
    const both: Rect = { left: 46.2, right: 47.8, top: -30, bottom: 30 };
    expect(missing('recommendation', both, 10)).toBe(false);
  });
});

describe('k3st part (6) paint semantics, edges (pieces.ts)', () => {
  it('S4 dashInk: an all-zero list paints the whole subpath; an offset lays the same phase modulo the period either way; no point before the start; a run wholly before the start paints nothing, round or not', () => {
    expect(dashInk(25, [0, 0], 0, 'butt')).toEqual([{ from: 0, to: 25, cap: 'butt' }]);
    const runs = (o: number) => dashInk(25, [6, 4], o, 'butt').map((i) => [i.from, i.to]);
    expect(runs(-8)).toEqual(runs(2));
    expect(runs(12)).toEqual(runs(2));
    expect(runs(10)).toEqual(runs(0));
    expect(dashInk(8, [0, 4], 2, 'round').map((i) => i.from)).toEqual([2, 6]);
    expect(dashInk(10, [6, 4], 8, 'round').map((i) => [i.from, i.to])).toEqual([[2, 8]]);
  });
  it('S5 ringDisk: eight corners suffice, seven or a triangle do not, a point is no disk, a vertex at the circumscribed bound stays in', () => {
    const poly = (n: number, r: (k: number) => number) =>
      Array.from({ length: n }, (_, k) => ({
        x: 3 + r(k) * Math.cos((2 * Math.PI * k) / n),
        y: 4 + r(k) * Math.sin((2 * Math.PI * k) / n),
      }));
    expect(ringDisk(poly(8, () => 1))?.r).toBeCloseTo(1, 9);
    expect(ringDisk(poly(7, () => 1))).toBeNull();
    expect(ringDisk(poly(3, () => 1))).toBeNull();
    expect(ringDisk(poly(8, () => 0))).toBeNull();
    const n = 16;
    const bound = 1 / Math.cos(Math.PI / n);
    expect(ringDisk(poly(n, (k) => (k % 2 ? bound : 1)))?.r).toBeCloseTo(1, 9);
    expect(ringDisk(poly(n, (k) => (k % 2 ? bound * 1.01 : 1)))).toBeNull();
  });
});

describe('k3st part (6) the classification (bundles.ts)', () => {
  const A = { x: 0, y: 0 };
  const B = { x: 100, y: 0 };
  const S0 = candidateOf('s', 't', A, B, 5, 0) as Candidate;
  const at = (s: number) => ({ x: s, y: 0 });
  const inside = (q: Point, b: Rect) =>
    q.x >= b.left && q.x <= b.right && q.y >= b.top && q.y <= b.bottom;

  it("B1 candidateOf: coincident points give none; R6's straight and bent centrelines; the head 7 × 6 along the last tangent; a box holding P, the head and both strike bars; head and box read once", () => {
    expect(candidateOf('s', 't', A, A, 5, 0)).toBeNull();
    expect(S0.p).toEqual({ a: A, c: null, b: { x: 95, y: 0 } });
    expect(S0.length).toBeCloseTo(95, 12);
    expect(S0.axis).toEqual({ x: 1, y: 0 });
    expect(S0.head).toEqual([
      { x: 95, y: 0 },
      { x: 88, y: 3 },
      { x: 88, y: -3 },
    ]);
    const c = candidateOf('s', 't', A, B, 5, 10) as Candidate;
    expect(c.p.c).toEqual({ x: 47.5, y: 20 });
    expect(c.axis).toEqual({ x: 1, y: 0 });
    const [tip, u, v] = c.head;
    const t = { x: 95 - 47.5, y: -20 };
    const mid = { x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 };
    expect(tip).toEqual(c.p.b);
    expect(Math.hypot(mid.x - tip.x, mid.y - tip.y)).toBeCloseTo(7, 9);
    expect((tip.x - mid.x) * t.y - (tip.y - mid.y) * t.x).toBeCloseTo(0, 9);
    expect((tip.x - mid.x) * t.x + (tip.y - mid.y) * t.y).toBeGreaterThan(0);
    expect(Math.hypot(u.x - v.x, u.y - v.y)).toBeCloseTo(6, 9);
    for (const cand of [S0, c]) {
      const pts = [
        cand.p.a,
        cand.p.b,
        ...cand.head,
        ...goldBars(cand, 2.5).flatMap((g) => g.corners),
      ];
      for (const q of pts) expect(inside(q, cand.box)).toBe(true);
      expect(cand.head).toBe(cand.head);
      expect(cand.box).toBe(cand.box);
    }
  });

  it('B2 candidatesOf: per direction, each slot magnitude of its pair both ways, a zero slot once; a line missing a point or on coincident points gives none', () => {
    const points = new Map([
      ['s', A],
      ['t', B],
      ['v', A],
    ]);
    const got = candidatesOf(
      [
        { id: '1', source: 's', target: 't' },
        { id: '2', source: 's', target: 't' },
        { id: '3', source: 't', target: 's' },
        { id: '4', source: 's', target: 'u' },
        { id: '5', source: 's', target: 'v' },
      ],
      points,
      () => 5,
    );
    expect(got.map((c) => [c.source, c.target, c.o])).toEqual([
      ['s', 't', 10],
      ['s', 't', -10],
      ['s', 't', 0],
      ['t', 's', 10],
      ['t', 's', -10],
      ['t', 's', 0],
    ]);
    expect(got[5]?.p.b).toEqual({ x: 5, y: 0 });
  });

  it("B3 onPath, wholeOn, subOn: a point on P by its parameter; a subpath IS P only with its ends and control; a piece holds P's points and, curved, P's own sub-curve", () => {
    const P = (candidateOf('s', 't', A, B, 5, 10) as Candidate).p;
    const S = S0.p;
    expect(onPath(P, P.a)).toBe(0);
    expect(onPath(P, P.b)).toBe(1);
    expect(onPath(P, { x: 9e-7, y: 0 })).toBe(0);
    expect(onPath(P, { x: 95 - 9e-7, y: 0 })).toBe(1);
    const q = pointAt(P, 0.3);
    expect(onPath(P, q)).toBeCloseTo(0.3, 6);
    expect(onPath(P, { x: q.x, y: q.y + 1e-3 })).toBeNull();
    expect(onPath(S, at(40))).toBeCloseTo(40 / 95, 9);
    expect(onPath(S, at(96))).toBeNull();
    expect(wholeOn(P, P)).toEqual({ t0: 0, t1: 1 });
    expect(wholeOn(P, { a: P.b, c: P.c, b: P.a })).toEqual({ t0: 1, t1: 0 });
    expect(wholeOn(P, { ...P, c: { x: 47.5, y: 21 } })).toBeNull();
    expect(wholeOn(P, { ...P, c: null })).toBeNull();
    expect(wholeOn(S, { ...S, c: { x: 47.5, y: 0 } })).toBeNull();
    expect(wholeOn(S, { a: A, c: null, b: { x: 95, y: 1e-3 } })).toBeNull();
    expect(wholeOn(S, { a: { x: 95, y: 1e-3 }, c: null, b: A })).toBeNull();
    expect(wholeOn(S, { a: { x: 95, y: 0 }, c: null, b: { x: 1e-3, y: 0 } })).toBeNull();
    // A piece over [t0, t1]: its control = the meet of P's tangents there.
    const piece = (t0: number, t1: number, nudge = 0): Path => {
      const p0 = pointAt(P, t0);
      const p1 = pointAt(P, t1);
      const d0 = tangentAt(P, t0);
      const d1 = tangentAt(P, t1);
      const k = ((p1.x - p0.x) * d1.y - (p1.y - p0.y) * d1.x) / (d0.x * d1.y - d0.y * d1.x);
      return { a: p0, c: { x: p0.x + d0.x * k, y: p0.y + d0.y * k + nudge }, b: p1 };
    };
    const on = subOn(P, piece(0.2, 0.6));
    expect([on?.t0, on?.t1].map((x) => Number(x?.toFixed(6)))).toEqual([0.2, 0.6]);
    const sp = piece(0.2, 0.6);
    const back = subOn(P, { a: sp.b, c: sp.c, b: sp.a });
    expect([back?.t0, back?.t1].map((x) => Number(x?.toFixed(6)))).toEqual([0.6, 0.2]);
    expect(subOn(P, piece(0.2, 0.6, 0.01))).toBeNull();
    expect(subOn(P, { a: sp.a, c: null, b: sp.b })).toBeNull();
    expect(subOn(P, { a: sp.a, c: sp.c, b: { x: sp.b.x, y: sp.b.y + 0.01 } })).toBeNull();
    expect(subOn(S, { a: at(10), c: null, b: at(16) })).toEqual({ t0: 10 / 95, t1: 16 / 95 });
    expect(subOn(S, { a: at(10), c: { x: 13, y: 1 }, b: at(16) })).toBeNull();
    expect(subOn(S, { a: at(10), c: null, b: at(97) })).toBeNull();
  });

  it('B4 indexOf: a point on a box edge is inside, a point past it outside', () => {
    const look = indexOf([S0]);
    const b = S0.box;
    expect(look({ x: b.left, y: b.top })).toEqual([S0]);
    expect(look({ x: b.right, y: b.bottom })).toEqual([S0]);
    expect(look({ x: b.left - 1e-9, y: 0 })).toEqual([]);
    expect(look({ x: b.right + 1e-9, y: 0 })).toEqual([]);
    expect(look({ x: 0, y: b.top - 1e-9 })).toEqual([]);
    expect(look({ x: 0, y: b.bottom + 1e-9 })).toEqual([]);
  });
});

describe('k3st part (6) classify (bundles.ts)', () => {
  const A = { x: 0, y: 0 };
  const S0 = candidateOf('s', 't', A, { x: 100, y: 0 }, 5, 0) as Candidate;
  const st = (over: Partial<State> = {}): State => ({
    ...base,
    transform: [1, 0, 0, 1, 0, 0],
    ...over,
  });
  const sub = (a: Point, b: Point, order: number, over: Partial<State> = {}): Sub => ({
    p: { a, c: null, b },
    length: NaN,
    state: st(over),
    width: 1.5,
    order,
  });
  const at = (s: number) => ({ x: s, y: 0 });
  const shift = (q: Point, dx: number) => ({ x: q.x + dx, y: q.y });
  // Built per case, never at collection: a candidateOf mutant then reddens a case (`pnpm stryker` credits no collection
  // failure).
  const pieces = () => {
    const [g0, g1] = goldBars(S0, 1.5);
    if (!g0 || !g1) throw new Error('no gold bars');
    return {
      subs: [
        sub(A, at(95), 7, { dash: [6, 4] }),
        sub(at(95), A, 8, { dash: [6, 4] }),
        sub(at(10), at(16), 5),
        sub(g0.a, g0.b, 9),
        sub(shift(g1.a, 3), shift(g1.b, 3), 10),
        sub(shift(g1.a, 6), shift(g1.b, 6), 11),
      ],
      polys: [
        { v: g0.corners, colour: EDGE, order: 12 },
        { v: g1.corners.slice(0, 3), colour: EDGE, order: 13 },
        { v: [...S0.head], colour: EDGE, order: 14 },
        { v: [at(95), { x: 88, y: 4 }, { x: 88, y: -3 }], colour: EDGE, order: 15 },
        { v: ringOf(at(20), 0.75), colour: EDGE, order: 16 },
        { v: ringOf(at(30), 3.5), colour: EDGE, order: 17 },
      ],
      disks: [
        { c: at(40), r: 0.75, colour: EDGE, order: 18 },
        { c: { x: 50, y: 10 }, r: 0.75, colour: EDGE, order: 19 },
      ],
    };
  };
  const span = (i: { s0: number; s1: number }) => [
    Number(i.s0.toFixed(9)),
    Number(i.s1.toFixed(9)),
  ];

  it('B5 measured: a dashed stroke either way round, a run, stroked and filled strike bars, a head, a ring and an arc each land on their path; a bar 6 px off the middle, a misshapen head, a dot-sized ring and an off-path disk are strays, each named', () => {
    const r = classify(pieces(), [S0]);
    expect([...r.bundles.keys()]).toEqual([S0.key]);
    const b = r.bundles.get(S0.key);
    if (!b) throw new Error('no bundle');
    expect(b.order).toBe(5);
    const by = (o: number) => b.ink.filter((i) => i.order === o);
    expect(by(7).map(span)).toEqual(
      [0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((k) => [k, Math.min(k + 6, 95)]),
    );
    expect(
      by(8)
        .map(span)
        .sort((u, v) => (u[0] ?? 0) - (v[0] ?? 0)),
    ).toEqual([[0, 5], ...[9, 19, 29, 39, 49, 59, 69, 79, 89].map((k) => [k, k + 6])]);
    expect(by(7)[0]).toEqual({
      s0: 0,
      s1: 6,
      cap: 'butt',
      r: 0.75,
      colour: EDGE,
      width: 1.5,
      order: 7,
    });
    expect(by(5).map(span)).toEqual([[10, 16]]);
    expect(by(16).map((i) => [Number(i.s0.toFixed(9)), i.cap, Number(i.r.toFixed(9))])).toEqual([
      [20, 'disk', 0.75],
    ]);
    expect(by(18)).toEqual([
      { s0: 40, s1: 40, cap: 'disk', r: 0.75, colour: EDGE, width: 1.5, order: 18 },
    ]);
    const bars = b.bars.map((x) => [
      x.order,
      x.ink?.map((i) => [Number(i.from.toFixed(9)), Number(i.to.toFixed(9)), i.cap]) ?? null,
      x.corners?.length ?? null,
    ]);
    expect(bars).toEqual([
      [9, [[0, 8, 'butt']], null],
      [10, [[0, 8, 'butt']], null],
      [12, null, 4],
      [13, null, 3],
    ]);
    expect(b.bars[0]?.width).toBe(1.5);
    expect(b.bars[2]?.a).toEqual(b.bars[2]?.b);
    expect(b.heads.map((h) => h.order)).toEqual([14]);
    expect(r.stray.map((s) => [s.what, s.order])).toEqual([
      ['stroked subpath', 11],
      ['arrowhead off R6', 15],
      ['filled shape', 17],
      ['line disk', 19],
    ]);
    expect(r.pool).toEqual([]);
  });

  it('B6 unmeasured (the geometry leg): on a direction of solid lines a whole stroke is the path, and a fragment, a bar, a ring or a disk is a stray', () => {
    const r = classify(pieces(), [S0], false);
    const b = r.bundles.get(S0.key);
    if (!b) throw new Error('no bundle');
    expect(
      b.ink.map((i) => [i.order, Number.isNaN(i.s0), Number.isNaN(i.s1), i.cap, i.r, i.width]),
    ).toEqual([
      [7, true, true, 'butt', 0.75, 1.5],
      [8, true, true, 'butt', 0.75, 1.5],
    ]);
    expect(b.bars).toEqual([]);
    expect(b.heads.map((h) => h.order)).toEqual([14]);
    expect(r.stray.map((s) => [s.what, s.order])).toEqual([
      ['stroked subpath', 5],
      ['stroked subpath', 9],
      ['stroked subpath', 10],
      ['stroked subpath', 11],
      ['filled shape', 12],
      ['filled shape', 13],
      ['arrowhead off R6', 15],
      ['line disk', 16],
      ['filled shape', 17],
      ['line disk', 18],
      ['line disk', 19],
    ]);
  });

  it('B17 unmeasured: a direction paints the pieces of the lines it holds, each at its place — a run at 10k, a disk at 4k, an exact strike bar — and no other', () => {
    const on = (over: Partial<Candidate['pieces']>) =>
      candidateOf('s', 't', A, { x: 100, y: 0 }, 5, 0, {
        run: false,
        disk: false,
        bar: false,
        ...over,
      }) as Candidate;
    const readOf = (c: Candidate) => {
      const p = pieces();
      p.subs.push(sub(at(20), at(25), 20), sub(at(16), at(10), 21), sub(at(90), at(95), 22));
      p.disks.push({ c: at(41), r: 0.75, colour: EDGE, order: 23 });
      const r = classify(p, [c], false);
      const b = r.bundles.get(c.key);
      return {
        ink: b?.ink.filter((i) => i.order !== 7 && i.order !== 8).map((i) => [i.order, ...span(i)]),
        bars: b?.bars.map((x) => x.order),
        stray: r.stray.map((s) => s.order).sort((u, v) => u - v),
      };
    };
    expect(readOf(on({ run: true }))).toEqual({
      ink: [
        [5, 10, 16],
        [21, 10, 16],
        [22, 90, 95],
      ],
      bars: [],
      stray: [9, 10, 11, 12, 13, 15, 16, 17, 18, 19, 20, 23],
    });
    expect(readOf(on({ disk: true }))).toEqual({
      ink: [
        [16, 20, 20],
        [18, 40, 40],
      ],
      bars: [],
      stray: [5, 9, 10, 11, 12, 13, 15, 17, 19, 20, 21, 22, 23],
    });
    expect(readOf(on({ bar: true }))).toEqual({
      ink: [],
      bars: [9, 12, 13],
      stray: [5, 10, 11, 15, 16, 17, 18, 19, 20, 21, 22, 23],
    });
  });

  it('B18 unmeasured: a curved path places its runs and disks by its own arc length; a run of the right length elsewhere on it is a stray', () => {
    const c = candidateOf('s', 't', A, { x: 100, y: 0 }, 5, 15, {
      run: true,
      disk: true,
      bar: false,
    }) as Candidate;
    const P = c.p as Path & { c: Point };
    const piece = (s0: number, s1: number, order: number): Sub => {
      const [t0, t1] = [atLength(P, s0), atLength(P, s1)];
      const mid = (a: number, b: number, q: number) =>
        (1 - t0) * (1 - t1) * a + ((1 - t0) * t1 + t0 * (1 - t1)) * q + t0 * t1 * b;
      return {
        ...sub(pointAt(P, t0), pointAt(P, t1), order),
        p: {
          a: pointAt(P, t0),
          c: { x: mid(P.a.x, P.b.x, P.c.x), y: mid(P.a.y, P.b.y, P.c.y) },
          b: pointAt(P, t1),
        },
      };
    };
    const r = classify(
      {
        subs: [piece(30, 36, 1), piece(31, 37, 2)],
        polys: [],
        disks: [
          { c: pointAt(P, atLength(P, 48)), r: 0.75, colour: EDGE, order: 3 },
          { c: pointAt(P, atLength(P, 50)), r: 0.75, colour: EDGE, order: 4 },
        ],
      },
      [c],
      false,
    );
    expect(r.bundles.get(c.key)?.ink.map((i) => [i.order, ...span(i)])).toEqual([
      [1, 30, 36],
      [3, 48, 48],
    ]);
    expect(r.stray.map((s) => s.order)).toEqual([2, 4]);
  });

  it('B19 unmeasured: a piece two paths of one line of the plane hold alike is shared, whichever came last; one a longer path alone holds is its own; an index bound to the canvas reads the same', () => {
    const both = { run: true, disk: false, bar: false };
    const S = candidateOf('s', 't', A, { x: 65, y: 0 }, 5, 0, both) as Candidate;
    const L = candidateOf('s', 'u', A, { x: 145, y: 0 }, 5, 0, both) as Candidate;
    const back = candidateOf('v', 's', { x: 200, y: 0 }, A, 5, 0, both) as Candidate;
    const input = {
      subs: [
        sub(at(80), at(86), 1),
        sub(at(10), at(16), 2),
        sub(at(20), at(26), 3),
        sub(at(190), at(184), 4),
      ],
      polys: [],
      disks: [],
    };
    for (const within of [undefined, { left: 0, top: -5, right: 30, bottom: 5 }]) {
      const r = classify(input, [S, L, back], false, within);
      expect(r.bundles.get(L.key)?.ink.map((i) => i.order)).toEqual([1]);
      expect(r.bundles.get(back.key)?.ink.map((i) => [i.order, ...span(i)])).toEqual([[4, 10, 16]]);
      expect(r.pool.map((p) => [...p.inks.keys()].sort())).toEqual([
        [S.key, L.key].sort(),
        [S.key, L.key].sort(),
      ]);
      expect(r.stray).toEqual([]);
    }
  });

  it('B7 collinear paths: a piece fitting both patterns is pooled, one fitting one goes there, one fitting neither to the first; a whole stroke goes to its own path by its ends', () => {
    const L1 = candidateOf('s', 'w', A, { x: 200, y: 0 }, 5, 0) as Candidate;
    const r = classify(
      {
        subs: [
          sub(at(10), at(16), 1),
          sub(A, at(95), 2),
          sub(at(3), at(9), 3),
          sub(at(96), at(100), 4),
        ],
        polys: [],
        disks: [
          { c: at(4), r: 0.75, colour: EDGE, order: 5 },
          { c: at(2), r: 0.75, colour: EDGE, order: 6 },
        ],
      },
      [S0, L1],
    );
    expect(r.pool.map((p) => [...p.inks.keys()])).toEqual([
      [S0.key, L1.key],
      [S0.key, L1.key],
    ]);
    expect(r.pool[1]?.inks.get(L1.key)?.[0]?.cap).toBe('disk');
    expect(r.bundles.get(S0.key)?.ink.map((i) => [i.order, ...span(i)])).toEqual([
      [2, 0, 95],
      [3, 3, 9],
      [6, 2, 2],
    ]);
    expect(r.bundles.get(L1.key)?.ink.map((i) => [i.order, ...span(i)])).toEqual([[4, 96, 100]]);
    expect(r.stray).toEqual([]);
  });

  it('B8 collinear paths listed long first: a run over all of P read through the grid, a dashed stroke whose last run ends at the tip and a tip disk each go to the path they fit; a dot stroke and runs both patterns fit are pooled; a run no pattern fits goes to the first listed', () => {
    const L1 = candidateOf('s', 'w', A, { x: 200, y: 0 }, 5, 0) as Candidate;
    // 0.002 px off P's start: inside RUN_TOL, past the 1e-3 whole-path lookup, so the grid finds both paths.
    const off = { x: 0.002, y: 0 };
    const r = classify(
      {
        subs: [
          sub(off, at(95), 1),
          sub(off, at(95), 2, { dash: [6, 4] }),
          sub(at(90), at(95), 3),
          sub(A, at(40), 4, { dash: [0, 4], cap: 'round' }),
          sub(at(1), at(6), 5),
          sub(at(20), at(26), 6),
          sub(A, at(6), 7),
        ],
        polys: [],
        disks: [{ c: at(95), r: 0.75, colour: EDGE, order: 8 }],
      },
      [L1, S0],
    );
    expect(r.stray).toEqual([]);
    const s0 = r.bundles.get(S0.key)?.ink ?? [];
    expect([...new Set(s0.map((i) => i.order))]).toEqual([1, 2, 3, 8]);
    expect(s0.filter((i) => i.order === 1).map(span)).toEqual([[0.002, 95]]);
    expect(s0.filter((i) => i.order === 2).map(span)).toEqual(
      [0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((k) => [k + 0.002, Math.min(k + 6.002, 95)]),
    );
    expect(s0.filter((i) => i.order === 8).map(span)).toEqual([[95, 95]]);
    expect(r.bundles.get(L1.key)?.ink.map((i) => [i.order, ...span(i)])).toEqual([[5, 1, 6]]);
    expect(
      r.pool.map((p) => [
        [...p.inks.keys()],
        p.inks.get(S0.key)?.map((i) => [i.order, i.cap, ...span(i)]),
      ]),
    ).toEqual([
      [[L1.key, S0.key], [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40].map((s) => [4, 'round', s, s])],
      [[L1.key, S0.key], [[6, 'butt', 20, 26]]],
      [[L1.key, S0.key], [[7, 'butt', 0, 6]]],
    ]);
  });

  it('B9 a whole stroke, either way round, goes to its own path by its ends where a longer collinear path would take it as a dash; a fragment is placed where it lies, never on another path whose ends share its x', () => {
    const L1 = candidateOf('s', 'w', A, { x: 200, y: 0 }, 5, 0) as Candidate;
    const S6 = candidateOf('s', 'x', A, { x: 11, y: 0 }, 5, 0) as Candidate;
    const r = classify({ subs: [sub(A, at(6), 1), sub(at(6), A, 2)], polys: [], disks: [] }, [
      L1,
      S6,
    ]);
    expect(r.pool).toEqual([]);
    expect([...r.bundles.keys()]).toEqual([S6.key]);
    expect(r.bundles.get(S6.key)?.ink.map((i) => [i.order, ...span(i)])).toEqual([
      [1, 0, 6],
      [2, 0, 6],
    ]);
    const C1 = candidateOf('p', 'q', A, { x: 100, y: 100 }, 0, 0) as Candidate;
    const C2 = candidateOf('m', 'n', { x: 20, y: 200 }, { x: 60, y: 300 }, 0, 0) as Candidate;
    const f = classify(
      { subs: [sub({ x: 20, y: 20 }, { x: 60, y: 60 }, 3)], polys: [], disks: [] },
      [C2, C1],
    );
    expect(f.stray).toEqual([]);
    expect([...f.bundles.keys()]).toEqual([C1.key]);
    const [i] = f.bundles.get(C1.key)?.ink ?? [];
    expect(i?.s0).toBeCloseTo(20 * Math.SQRT2, 9);
    expect(i?.s1).toBeCloseTo(60 * Math.SQRT2, 9);
  });

  it('B10 two paths sharing a middle: a strike piece goes to the path whose gold bars it matches exactly — stroked either way at 1.5, filled at 2.5 — and a piece matching one end or one corner alone goes to the nearest middle, the first listed on a tie', () => {
    const V = candidateOf('u', 'v', { x: 47.5, y: -47.5 }, { x: 47.5, y: 52.5 }, 5, 0) as Candidate;
    const [v0, v1] = goldBars(V, 1.5);
    const [w0] = goldBars(V, 2.5);
    if (!v0 || !v1 || !w0) throw new Error('no gold bars');
    const nudge = (q: Point) => shift(q, 0.5);
    const r = classify(
      {
        subs: [
          sub(v0.a, v0.b, 1),
          sub(v1.b, v1.a, 2),
          sub(v0.a, nudge(v0.b), 3),
          sub(nudge(v1.b), v1.a, 4),
        ],
        polys: [
          { v: w0.corners, colour: EDGE, order: 5 },
          {
            v: [v1.corners[0] as Point, ...v1.corners.slice(1).map(nudge)],
            colour: EDGE,
            order: 6,
          },
        ],
        disks: [],
      },
      [S0, V],
    );
    expect(r.stray).toEqual([]);
    expect(r.bundles.get(V.key)?.bars.map((b) => b.order)).toEqual([1, 2, 5]);
    expect(r.bundles.get(S0.key)?.bars.map((b) => b.order)).toEqual([3, 4, 6]);
  });

  it('B11 a strike piece matching no gold bar goes to the path whose middle lies nearest, whatever the listing order', () => {
    const V = candidateOf('u', 'v', { x: 47.5, y: -45.5 }, { x: 47.5, y: 54.5 }, 5, 0) as Candidate;
    const r = classify(
      { subs: [sub({ x: 43.5, y: 1.6 }, { x: 51.5, y: 1.6 }, 1)], polys: [], disks: [] },
      [S0, V],
    );
    expect(r.stray).toEqual([]);
    expect([...r.bundles.keys()]).toEqual([V.key]);
    expect(r.bundles.get(V.key)?.bars.map((b) => b.order)).toEqual([1]);
  });

  it("B12 strays, each named where it starts: a straight subpath 12 or 4 px long and a curved one with an 8 px chord at P's middle, a 4-corner fill touching a head's tip, an empty fill and a disk far from every path", () => {
    const r = classify(
      {
        subs: [
          sub({ x: 47.5, y: -6 }, { x: 47.5, y: 6 }, 1),
          sub({ x: 47.5, y: -2 }, { x: 47.5, y: 2 }, 2),
          {
            p: { a: { x: 43.5, y: -3 }, c: { x: 47.5, y: -6 }, b: { x: 51.5, y: -3 } },
            length: NaN,
            state: st(),
            width: 1.5,
            order: 3,
          },
        ],
        polys: [
          { v: [at(95), { x: 95, y: 4 }, { x: 90, y: 5 }, at(91)], colour: EDGE, order: 4 },
          { v: [], colour: EDGE, order: 5 },
        ],
        disks: [{ c: { x: 1000, y: 1000 }, r: 0.75, colour: EDGE, order: 6 }],
      },
      [S0],
    );
    expect(r.bundles.size).toBe(0);
    expect(r.stray.map((s) => [s.what, s.order, s.at])).toEqual([
      ['stroked subpath', 1, { x: 47.5, y: -6 }],
      ['stroked subpath', 2, { x: 47.5, y: -2 }],
      ['stroked subpath', 3, { x: 43.5, y: -3 }],
      ['filled shape', 4, at(95)],
      ['filled shape', 5, { x: NaN, y: NaN }],
      ['line disk', 6, { x: 1000, y: 1000 }],
    ]);
  });

  it('B13 a head two paths share joins the drawn one, else the first listed alone', () => {
    const H = candidateOf('r', 't', { x: -50, y: 0 }, { x: 100, y: 0 }, 5, 0) as Candidate;
    const head = { v: [...S0.head], colour: EDGE, order: 2 };
    const lone = classify({ subs: [], polys: [head], disks: [] }, [S0, H]);
    expect([...lone.bundles.keys()]).toEqual([S0.key]);
    expect(lone.bundles.get(S0.key)?.heads).toEqual([head]);
    const drawn = classify(
      { subs: [sub({ x: -40, y: 0 }, { x: -20, y: 0 }, 1)], polys: [head], disks: [] },
      [S0, H],
    );
    expect([...drawn.bundles.keys()]).toEqual([H.key]);
    expect(drawn.bundles.get(H.key)?.heads).toEqual([head]);
  });

  it("B14 lying on P: a curved subpath whose control sits on a straight P, a fragment of a contact-zoom path's retrace and a disk at a bent path's apex are on it; a stroke overshooting P's start by 1 px is a stray", () => {
    const flat: Sub = {
      p: { a: at(10), c: at(20), b: at(30) },
      length: NaN,
      state: st(),
      width: 1.5,
      order: 1,
    };
    const bent = candidateOf('u', 'v', A, { x: 0, y: 100 }, 5, 20) as Candidate;
    // Nodes in contact: the chord equals the rim, so P runs out along its control and back.
    const contact = candidateOf('s', 'k', A, { x: 5, y: 0 }, 5, 10) as Candidate;
    expect(contact.p.b).toEqual(A);
    const r = classify(
      {
        subs: [flat, sub(at(-1), at(94), 2), sub(A, { x: 0, y: 5 }, 3)],
        polys: [],
        disks: [{ c: { x: -20, y: 47.5 }, r: 0.75, colour: EDGE, order: 4 }],
      },
      [S0, bent, contact],
    );
    expect(r.stray.map((s) => [s.what, s.order])).toEqual([['stroked subpath', 2]]);
    expect(r.bundles.get(S0.key)?.ink.map((i) => [i.order, ...span(i)])).toEqual([[1, 10, 30]]);
    expect(r.bundles.get(contact.key)?.ink.map((i) => i.order)).toEqual([3]);
    const [d] = r.bundles.get(bent.key)?.ink ?? [];
    expect(d?.cap).toBe('disk');
    expect(d?.s0).toBeCloseTo(bent.length / 2, 6);
  });
});

describe('k3st part (6) the style faults (styles.ts)', () => {
  const A = { x: 0, y: 0 };
  const S0 = candidateOf('s', 't', A, { x: 100, y: 0 }, 5, 0) as Candidate;
  const L1 = candidateOf('s', 'w', A, { x: 200, y: 0 }, 5, 0) as Candidate;
  const W1: Rect = { left: -10, right: 110, top: -10, bottom: 10 };
  const run = (
    s0: number,
    s1: number,
    cap: CanvasLineCap = 'butt',
    over: Partial<PathInk> = {},
  ): PathInk => ({
    s0,
    s1,
    cap,
    r: 0.75,
    colour: EDGE,
    width: 1.5,
    order: 1,
    ...over,
  });
  const dot = (s: number, r = 0.75): PathInk => ({
    s0: s,
    s1: s,
    cap: 'disk',
    r,
    colour: EDGE,
    width: 2 * r,
    order: 1,
  });
  const bundleOf = (
    cand: Candidate,
    ink: PathInk[],
    bars: Bar[] = [],
    heads: Poly[] = [],
  ): Bundle => ({
    cand,
    ink,
    bars,
    heads,
    order: 0,
  });
  const IMP = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((k) => run(k, Math.min(k + 6, 95)));
  const SUP = Array.from({ length: 24 }, (_, k) => dot(4 * k));
  const shift = (q: Point, dx: number) => ({ x: q.x + dx, y: q.y });
  const barOf = (a: Point, b: Point, over: Partial<Bar> = {}): Bar => ({
    a,
    b,
    ink: [{ from: 0, to: 8, cap: 'butt' }],
    corners: null,
    width: 1.5,
    colour: EDGE,
    order: 1,
    ...over,
  });
  const quad = (corners: Point[], over: Partial<Bar> = {}): Bar => ({
    a: corners[0] ?? A,
    b: corners[0] ?? A,
    ink: null,
    corners,
    width: NaN,
    colour: EDGE,
    order: 1,
    ...over,
  });
  // Built per case, never at collection: a candidateOf mutant then reddens a case.
  const goldOf = () => {
    const [g0, g1] = goldBars(S0, 1.5);
    if (!g0 || !g1) throw new Error('no gold bars');
    return { g0, g1, BOTH: [barOf(g0.a, g0.b), barOf(g1.b, g1.a)] };
  };
  const colours = { '--graph-edge': EDGE, '--graph-highlight': HL };
  const why = (b: Bundle, kind: string, w = 1.5, screen = W1, shared: PathInk[][] = []) =>
    patternFault(b, kind, w, screen, shared).why;

  it('Z1 offCanvas: a stretch is off only when every sample, half a px apart, lies past the screen grown by h + 1', () => {
    const scr = { left: 20, right: 60, top: -5, bottom: 5 };
    expect(offCanvas(S0, 0, 10, 0.75, scr)).toBe(true);
    expect(offCanvas(S0, 0, 18.3, 0.75, scr)).toBe(false);
    expect(offCanvas(S0, 0, 18.2, 0.75, scr)).toBe(true);
    expect(offCanvas(S0, 61.7, 95, 0.75, scr)).toBe(false);
    expect(offCanvas(S0, 61.8, 95, 0.75, scr)).toBe(true);
    expect(offCanvas(S0, 50, 50, 0.75, scr)).toBe(false);
    expect(offCanvas(S0, 0, 95, 0.75, { left: 29, right: 30, top: -5, bottom: 5 })).toBe(false);
    const band = (top: number, bottom: number) => ({ left: -100, right: 200, top, bottom });
    expect(offCanvas(S0, 0, 95, 0.75, band(1.7, 9))).toBe(false);
    expect(offCanvas(S0, 0, 95, 0.75, band(1.8, 9))).toBe(true);
    expect(offCanvas(S0, 0, 95, 0.75, band(-9, -1.7))).toBe(false);
    expect(offCanvas(S0, 0, 95, 0.75, band(-9, -1.8))).toBe(true);
  });

  it('Z2 inkOf: same-cap runs merge across a gap up to RUN_TOL, keeping the farther end; other caps stay apart; disks and zero-length runs are points', () => {
    const got = inkOf(
      bundleOf(S0, [
        run(10, 16),
        run(0, 6),
        run(11, 12),
        run(6.005, 8),
        run(8, 9, 'round'),
        run(16.02, 18),
        run(20, 20, 'round'),
        dot(30),
        run(40, 30),
      ]),
    );
    expect(got.runs).toEqual([
      { s0: 0, s1: 8, cap: 'butt' },
      { s0: 8, s1: 9, cap: 'round' },
      { s0: 10, s1: 16, cap: 'butt' },
      { s0: 16.02, s1: 18, cap: 'butt' },
    ]);
    expect(got.points).toEqual([
      { s: 20, r: 0.75, cap: 'round' },
      { s: 30, r: 0.75, cap: 'round' },
      { s: 40, r: 0.75, cap: 'butt' },
    ]);
  });

  it('Z3 patternFault (Y1) per kind: the gold runs or dots, a missing piece off the canvas excused, a shared piece taken, every departure named', () => {
    const gap = IMP.filter((_, i) => i !== 4);
    expect(patternFault(bundleOf(S0, IMP), 'implementation', 1.5, W1)).toEqual({
      why: null,
      needs: [],
    });
    expect(why(bundleOf(S0, gap), 'implementation')).toBe(
      'run [40.000, 46.000] of 10 unpainted (painted [0.000, 6.000] [10.000, 16.000] [20.000, 26.000] …)',
    );
    expect(why(bundleOf(S0, [run(10, 16)]), 'implementation')).toBe(
      'run [0.000, 6.000] of 10 unpainted (painted [10.000, 16.000])',
    );
    expect(
      why(bundleOf(S0, gap), 'implementation', 1.5, { left: 60, right: 110, top: -10, bottom: 10 }),
    ).toBeNull();
    expect(why(bundleOf(S0, [...IMP, run(7, 8)]), 'implementation')).toBe(
      'painted [7.000, 8.000] off 10k + [0, 6]',
    );
    expect(
      patternFault(bundleOf(S0, gap), 'implementation', 1.5, W1, [
        [],
        [run(40, 46, 'round')],
        [run(40, 46)],
      ]),
    ).toEqual({ why: null, needs: [[2]] });
    expect(why(bundleOf(S0, gap), 'implementation', 1.5, W1, [[], [run(40, 46.1)]])).toMatch(
      /^run \[40\.000/u,
    );
    expect(why(bundleOf(S0, [...IMP.slice(1), run(0, 6, 'round')]), 'implementation')).toBe(
      'a run ends in round caps (implementation: butt)',
    );
    expect(why(bundleOf(S0, [...IMP, dot(8)]), 'implementation')).toBe(
      'a round dot at s = 8.000 on a implementation line',
    );
    expect(why(bundleOf(S0, [run(0, 95)]), 'recommendation')).toBeNull();
    expect(why(bundleOf(S0, [run(50, 95), run(0, 40)]), 'recommendation')).toBe(
      'unpainted [40.000, 50.000] of a solid line [0, 95.000]',
    );
    expect(why(bundleOf(S0, [run(0, 40), run(40.005, 95)]), 'recommendation')).toBeNull();
    expect(why(bundleOf(S0, [run(0, 40)]), 'recommendation')).toBe(
      'unpainted [40.000, 95.000] of a solid line [0, 95.000]',
    );
    expect(
      why(bundleOf(S0, [run(0, 40)]), 'recommendation', 1.5, {
        left: -10,
        right: 30,
        top: -10,
        bottom: 10,
      }),
    ).toBeNull();
    expect(
      patternFault(bundleOf(S0, [run(0, 40)]), 'recommendation', 1.5, W1, [
        [dot(50)],
        [run(40, 95)],
        [run(40, 40)],
      ]),
    ).toEqual({ why: null, needs: [[1]] });
    expect(why(bundleOf(S0, [run(0, 95, 'square')]), 'recommendation')).toBe(
      'a run ends in square caps (recommendation: butt)',
    );
    expect(why(bundleOf(S0, [run(0, 95), dot(3)]), 'recommendation')).toBe(
      'a round dot at s = 3.000 on a recommendation line',
    );
    expect(why(bundleOf(S0, SUP), 'supporting')).toBeNull();
    expect(
      why(
        bundleOf(
          S0,
          Array.from({ length: 24 }, (_, k) => dot(4 * k, 1.25)),
        ),
        'supporting',
        2.5,
      ),
    ).toBeNull();
    expect(why(bundleOf(S0, [...SUP, run(1, 2)]), 'supporting')).toBe(
      'painted a butt run [1.000, 2.000] where dots belong',
    );
    const without8 = SUP.filter((d) => d.s0 !== 8);
    expect(why(bundleOf(S0, [...without8, run(8, 8, 'square')]), 'supporting')).toBe(
      'a square-capped dot at s = 8.000',
    );
    expect(why(bundleOf(S0, [...without8, dot(8, 0.7495)]), 'supporting')).toBeNull();
    expect(why(bundleOf(S0, [...without8, dot(8, 0.748)]), 'supporting')).toBe(
      'dot radius 0.748 at s = 8.000, expected 0.750',
    );
    expect(why(bundleOf(S0, [...without8, run(8, 8, 'round')]), 'supporting')).toBeNull();
    expect(why(bundleOf(S0, without8), 'supporting')).toBe('dot 2 at s = 8.000 unpainted');
    expect(
      why(bundleOf(S0, without8), 'supporting', 1.5, {
        left: 60,
        right: 110,
        top: -10,
        bottom: 10,
      }),
    ).toBeNull();
    expect(why(bundleOf(S0, [...SUP, dot(9)]), 'supporting')).toBe('a dot at s = 9.000 off 4k');
    expect(
      patternFault(bundleOf(S0, without8), 'supporting', 1.5, W1, [
        [dot(8, 0.7)],
        [run(8, 8, 'butt')],
        [run(7, 9)],
        [dot(8)],
      ]),
    ).toEqual({ why: null, needs: [[3]] });
    expect(why(bundleOf(S0, [run(0, 95)]), 'other')).toBe('unknown line kind other');
  });

  it('Z4 strikeFault (Y2): two bars of 8 px at ±60° across the middle, either way round, stroked as one butt run at the width or filled as quads or triangles covering each; none on another line', () => {
    const { g0, g1, BOTH } = goldOf();
    expect(strikeFault(bundleOf(S0, [], BOTH), true, 1.5)).toBeNull();
    expect(strikeFault(bundleOf(S0, []), false, 1.5)).toBeNull();
    expect(strikeFault(bundleOf(S0, [], BOTH), false, 1.5)).toBe(
      'a strike on a line that is not superseded',
    );
    expect(strikeFault(bundleOf(S0, [], [quad(g0.corners)]), false, 1.5)).toBe(
      'a strike on a line that is not superseded',
    );
    expect(strikeFault(bundleOf(S0, [], BOTH.slice(0, 1)), true, 1.5)).toBe(
      '1 of 2 strike bars missing',
    );
    expect(strikeFault(bundleOf(S0, []), true, 1.5)).toBe('2 of 2 strike bars missing');
    const one = (ink: Bar['ink'], over: Partial<Bar> = {}) =>
      strikeFault(
        bundleOf(S0, [], [barOf(g0.a, g0.b, { ink, ...over }), BOTH[1] as Bar]),
        true,
        1.5,
      );
    expect(one([{ from: 0, to: 6, cap: 'butt' }])).toBe(
      'a strike bar paints [0.000, 6.000] butt of its 8 px (one butt run)',
    );
    expect(one([])).toBe('a strike bar paints nothing of its 8 px (one butt run)');
    expect(one([{ from: 0, to: 8, cap: 'round' }])).toMatch(/round of its 8 px/u);
    expect(one([{ from: 0.02, to: 8, cap: 'butt' }])).toMatch(/^a strike bar paints \[0\.020/u);
    expect(one([{ from: 0, to: 7.98, cap: 'butt' }])).toMatch(
      /^a strike bar paints \[0\.000, 7\.980\]/u,
    );
    expect(one([{ from: 0.005, to: 7.995, cap: 'butt' }])).toBeNull();
    expect(
      one([
        { from: 0, to: 3, cap: 'butt' },
        { from: 5, to: 8, cap: 'butt' },
      ]),
    ).toMatch(/\] butt \[5\.000/u);
    expect(one([{ from: 0, to: 8, cap: 'butt' }], { width: 2.5 })).toBe(
      'a strike bar 2.500 px wide, expected 1.500',
    );
    expect(
      strikeFault(
        bundleOf(S0, [], [barOf(shift(g0.a, 1), shift(g0.b, 1)), BOTH[1] as Bar]),
        true,
        1.5,
      ),
    ).toMatch(/^a strike bar off ±60° to P at its middle/u);
    expect(strikeFault(bundleOf(S0, [], [...BOTH, barOf(g0.a, g0.b)]), true, 1.5)).toMatch(
      /^a strike bar off ±60°/u,
    );
    const [c0, c1, c2, c3] = g0.corners as [Point, Point, Point, Point];
    expect(
      strikeFault(bundleOf(S0, [], [quad(g0.corners), quad(g1.corners)]), true, 1.5),
    ).toBeNull();
    expect(
      strikeFault(
        bundleOf(S0, [], [quad([c0, c1, c2]), quad([c0, c2, c3]), quad(g1.corners)]),
        true,
        1.5,
      ),
    ).toBeNull();
    expect(strikeFault(bundleOf(S0, [], [quad([c0, c1, c2]), quad(g1.corners)]), true, 1.5)).toBe(
      'a filled strike bar covers part of its quad',
    );
    expect(
      strikeFault(
        bundleOf(S0, [], [quad(g0.corners.map((c) => shift(c, 1))), quad(g1.corners)]),
        true,
        1.5,
      ),
    ).toMatch(/^a filled strike piece off ±60°/u);
    expect(strikeFault(bundleOf(S0, [], [quad(g0.corners), BOTH[1] as Bar]), true, 1.5)).toBeNull();
    const [h0, h1] = goldBars(S0, 2.5);
    if (!h0 || !h1) throw new Error('no lit gold');
    expect(
      strikeFault(
        bundleOf(S0, [], [barOf(h0.a, h0.b, { width: 2.5 }), barOf(h1.a, h1.b, { width: 2.5 })]),
        true,
        2.5,
      ),
    ).toBeNull();
  });

  it('Z5 lookFault (Y3): every piece in the look colour, every stroke at the look width; a filled bar has no stroke width', () => {
    const { g0, BOTH } = goldOf();
    const head: Poly = { v: [...S0.head], colour: EDGE, order: 1 };
    expect(lookFault(bundleOf(S0, [run(0, 95)], BOTH, [head]), false, colours)).toBeNull();
    expect(
      lookFault(bundleOf(S0, [run(0, 95)], [quad(g0.corners)], [head]), false, colours),
    ).toBeNull();
    expect(
      lookFault(bundleOf(S0, [run(0, 95)], [barOf(g0.a, g0.b, { colour: HL })]), false, colours),
    ).toBe(`drawn in ${HL}, expected ${EDGE} (unlit)`);
    expect(
      lookFault(
        bundleOf(S0, [run(0, 95, 'butt', { colour: HL, width: 2.5 })], [], [head]),
        true,
        colours,
      ),
    ).toBe(`drawn in ${EDGE}, expected ${HL} (lit)`);
    expect(
      lookFault(
        bundleOf(
          S0,
          [run(0, 95, 'butt', { colour: HL, width: 2.5 })],
          [barOf(g0.a, g0.b, { colour: HL })],
        ),
        true,
        colours,
      ),
    ).toBe('1.500 px wide, expected 2.500 (lit)');
    expect(lookFault(bundleOf(S0, [run(0, 95, 'butt', { width: 2.5 })]), false, colours)).toBe(
      '2.500 px wide, expected 1.500 (unlit)',
    );
    expect(
      lookFault(bundleOf(S0, [run(0, 95)], [barOf(g0.a, g0.b, { width: 2.5 })]), false, colours),
    ).toBe('2.500 px wide, expected 1.500 (unlit)');
  });

  const graded = (
    bundles: Bundle[],
    lines: LineIn[],
    over: Partial<Parameters<typeof gradeStyles>[0]> = {},
  ) => {
    const errs: [string, string][] = [];
    const out = gradeStyles({
      classified: {
        bundles: new Map(bundles.map((b, i) => [`${b.cand.key}#${String(i)}`, b])),
        stray: [],
        pool: [],
      },
      lines,
      hidden: [],
      lit: new Set(),
      points: new Map([
        ['s', A],
        ['t', { x: 100, y: 0 }],
        ['w', { x: 200, y: 0 }],
      ]),
      rimOf: () => 5,
      screen: W1,
      colours,
      texts: [],
      firstDot: 1e9,
      req: (ok, rule, detail) => {
        if (!ok) errs.push([rule, detail]);
      },
      ...over,
    });
    return { errs, out };
  };
  const ln = (id: string, kind: string, superseded = false, target = 't'): LineIn => ({
    id,
    source: 's',
    target,
    kind,
    superseded,
  });
  const at = (b: Bundle, order: number): Bundle => ({
    ...b,
    ink: b.ink.map((i) => ({ ...i, order })),
  });

  it('Z6 gradeStyles matching: one path to one line per direction, an earlier match moved to make room; an unmatched path reported against its nearest free line under each broken row, or as a path beyond its lines', () => {
    const { g0 } = goldOf();
    const imp = bundleOf(S0, IMP);
    const two = graded([imp, { ...imp }], [ln('a', 'implementation'), ln('b', 'implementation')]);
    expect(two.errs).toEqual([]);
    expect([...two.out.matched.values()].map((l) => l.id).sort()).toEqual(['a', 'b']);
    expect(
      graded([imp, { ...imp }, { ...imp }], [ln('a', 'implementation'), ln('b', 'implementation')])
        .errs,
    ).toEqual([['Y1', 's → t: a drawn path beyond the lines of its direction']]);
    expect(graded([imp], [ln('a', 'implementation', true), ln('b', 'supporting')]).errs).toEqual([
      ['Y2', 'a implementation superseded (s → t): 2 of 2 strike bars missing'],
    ]);
    expect(
      graded([bundleOf(S0, SUP)], [ln('a', 'implementation', true), ln('b', 'recommendation')])
        .errs,
    ).toEqual([
      ['Y1', 'b recommendation (s → t): a round dot at s = 0.000 on a recommendation line'],
    ]);
    expect(
      graded(
        [bundleOf(S0, IMP, [barOf(g0.a, g0.b, { colour: HL })])],
        [ln('a', 'implementation', true)],
        {
          lit: new Set(['a']),
        },
      ).errs.map(([r]) => r),
    ).toEqual(['Y2', 'Y3']);
    expect(graded([imp], [ln('a', 'implementation', false, 'w')]).errs).toEqual([]);
  });

  it('Z7 gradeStyles order, halo and shared pieces: lit after unlit, lines before dots, halos solid; each shared piece serves one line, a spare one is refused', () => {
    const imp = bundleOf(S0, IMP);
    const lit = bundleOf(
      S0,
      IMP.map((i) => ({ ...i, colour: HL, width: 2.5 })),
    );
    const lines = [ln('a', 'implementation'), ln('b', 'implementation')];
    expect(graded([at(imp, 1), at(lit, 2)], lines, { lit: new Set(['b']) }).errs).toEqual([]);
    expect(graded([at(imp, 2), at(lit, 1)], lines, { lit: new Set(['b']) }).errs).toEqual([
      ['Y3', 'a lit line draws before an unlit one'],
    ]);
    expect(graded([at(imp, 2), at(lit, 2)], lines, { lit: new Set(['b']) }).errs).toEqual([
      ['Y3', 'a lit line draws before an unlit one'],
    ]);
    expect(graded([at(imp, 3)], [ln('a', 'implementation')], { firstDot: 3 }).errs).toEqual([
      ['Y3', 'a line draws after the concept dots'],
    ]);
    expect(graded([at(imp, 2)], [ln('a', 'implementation')], { firstDot: 3 }).errs).toEqual([]);
    const text = (dash: number[]): Call => ({
      name: 'strokeText',
      args: ['x', 0, 0],
      state: { ...base, dash },
    });
    expect(
      graded([imp], [ln('a', 'implementation')], { texts: [text([0, 0]), text([])] }).errs,
    ).toEqual([]);
    expect(graded([imp], [ln('a', 'implementation')], { texts: [text([6, 4])] }).errs).toEqual([
      ['Y1', 'halo "x" stroked under dash [6, 4]'],
    ]);
    // Collinear s → t and s → w both lack [40, 46]: one shared copy serves one of them.
    const gap = IMP.filter((_, i) => i !== 4);
    const L1gap = [
      0, 10, 20, 30, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190,
    ].map((k) => run(k, Math.min(k + 6, 195)));
    const shared = () => ({
      inks: new Map([
        [S0.key, [run(40, 46)]],
        [L1.key, [run(40, 46)]],
      ]),
    });
    let errs: [string, string][] = [];
    const pair = (pool: { inks: Map<string, PathInk[]> }[]) =>
      gradeStyles({
        classified: {
          bundles: new Map([
            ['x', bundleOf(S0, gap)],
            ['y', bundleOf(L1, L1gap)],
          ]),
          stray: [],
          pool,
        },
        lines: [ln('a', 'implementation'), ln('c', 'implementation', false, 'w')],
        hidden: [],
        lit: new Set(),
        points: new Map(),
        rimOf: () => 5,
        screen: { left: -10, right: 210, top: -10, bottom: 10 },
        colours,
        texts: [],
        firstDot: 1e9,
        req: (ok, rule, detail) => {
          if (!ok) errs.push([rule, detail]);
        },
      });
    pair([shared(), shared()]);
    expect(errs).toEqual([]);
    errs = [];
    pair([shared()]);
    expect(errs).toEqual([
      ['Y1', 'c: a piece of a stretch it shares with a collinear line is drawn once for both'],
    ]);
    errs = [];
    pair([
      shared(),
      shared(),
      {
        inks: new Map([
          [S0.key, [run(3, 9)]],
          [L1.key, [run(3, 9)]],
        ]),
      },
    ]);
    expect(errs).toEqual([
      [
        'Y1',
        "ink on several collinear lines' common stretch belongs to no line's pattern (s t 0 | s w 0)",
      ],
    ]);
  });

  it('Z9 patternFault edges: no shared list given; a shared piece serves only if all of it fits; a full count of misplaced runs; three painted runs listed whole; a shared run fits by both ends; recommendation gaps filled by shared butt runs alone, in order; supporting dots taken from shared disks at their place', () => {
    const W80: Rect = { left: -10, right: 80, top: -10, bottom: 10 };
    expect(patternFault(bundleOf(S0, [run(0, 95)]), 'recommendation', 1.5, W1)).toEqual({
      why: null,
      needs: [],
    });
    expect(patternFault(bundleOf(S0, IMP.slice(0, 9)), 'implementation', 1.5, W80)).toEqual({
      why: null,
      needs: [],
    });
    const gap = IMP.filter((_, i) => i !== 4);
    expect(why(bundleOf(S0, gap), 'implementation', 1.5, W1, [[run(40, 46), run(3, 9)]])).toMatch(
      /^run \[40\.000, 46\.000\] of 10 unpainted/u,
    );
    expect(why(bundleOf(S0, gap), 'implementation', 1.5, W1, [[run(41, 46)]])).toMatch(
      /^run \[40\.000, 46\.000\] of 10 unpainted/u,
    );
    expect(
      why(
        bundleOf(
          S0,
          IMP.map((i) => ({ ...i, s0: i.s0 + 2, s1: Math.min(i.s1 + 2, 95) })),
        ),
        'implementation',
      ),
    ).toBe(
      'run [0.000, 6.000] of 10 unpainted (painted [2.000, 8.000] [12.000, 18.000] [22.000, 28.000] …)',
    );
    expect(why(bundleOf(S0, IMP.slice(0, 3)), 'implementation')).toBe(
      'run [30.000, 36.000] of 10 unpainted (painted [0.000, 6.000] [10.000, 16.000] [20.000, 26.000])',
    );
    expect(
      patternFault(bundleOf(S0, [run(0, 40)]), 'recommendation', 1.5, W1, [[run(40, 60)]]),
    ).toEqual({
      why: 'unpainted [60.000, 95.000] of a solid line [0, 95.000]',
      needs: [[0]],
    });
    expect(
      patternFault(bundleOf(S0, [run(60, 95)]), 'recommendation', 1.5, W1, [[run(0, 60)]]),
    ).toEqual({
      why: null,
      needs: [[0]],
    });
    expect(
      patternFault(bundleOf(S0, [run(0, 40), run(60, 95)]), 'recommendation', 1.5, W1, [
        [run(40, 60), run(70, 70, 'round')],
      ]),
    ).toEqual({ why: 'unpainted [40.000, 60.000] of a solid line [0, 95.000]', needs: [] });
    const lack = SUP.filter((_, k) => k !== 10);
    expect(patternFault(bundleOf(S0, lack), 'supporting', 1.5, W1, [[dot(40)]])).toEqual({
      why: null,
      needs: [[0]],
    });
    for (const shared of [[run(40, 42, 'round')], [dot(41)]])
      expect(why(bundleOf(S0, lack), 'supporting', 1.5, W1, [shared])).toBe(
        'dot 10 at s = 40.000 unpainted',
      );
  });

  it('Z10 strikeFault: a stroked bar matching a gold bar at one end alone, either way round, and a filled piece matching one of its corners are off ±60°', () => {
    const { g0, BOTH } = goldOf();
    for (const bar of [
      barOf(shift(g0.a, 3), g0.b),
      barOf(g0.a, shift(g0.b, 3)),
      barOf(g0.b, shift(g0.a, 3)),
      barOf(shift(g0.b, 3), g0.a),
    ])
      expect(strikeFault(bundleOf(S0, [], [bar, BOTH[1] as Bar]), true, 1.5)).toMatch(
        /^a strike bar off ±60° to P at its middle/u,
      );
    const [c0, ...rest] = g0.corners;
    expect(
      strikeFault(
        bundleOf(S0, [], [quad([c0 as Point, ...rest.map((q) => shift(q, 3))]), BOTH[1] as Bar]),
        true,
        1.5,
      ),
    ).toMatch(/^a filled strike piece off ±60° to P at its middle/u);
  });

  it('Z11 gradeStyles: a line without a kind reads as a recommendation; a path whose only fitting line is taken stays matched while another path fitting both moves; an unmatched path names its nearest free line, superseded and lit, under every broken row, the gentlest first on a tie; a lone spare shared piece is refused', () => {
    expect(
      graded([bundleOf(S0, [run(0, 95)])], [{ id: 'a', source: 's', target: 't' }]).errs,
    ).toEqual([]);
    const Sm = candidateOf('s', 't', A, { x: 100, y: 0 }, 5, -5) as Candidate;
    const L = Sm.length;
    const dashes = Array.from({ length: Math.ceil(L / 10) }, (_, k) =>
      run(10 * k, Math.min(10 * k + 6, L)),
    );
    const fills = dashes
      .map((d, k) => [d.s1, Math.min(10 * (k + 1), L)] as const)
      .filter(([u, v]) => v > u)
      .map(([u, v]) => ({ inks: new Map([[Sm.key, [run(u, v)]]]) }));
    const both = graded([], [ln('a', 'implementation'), ln('b', 'recommendation')], {
      classified: {
        bundles: new Map([
          ['x', bundleOf(S0, IMP)],
          ['y', bundleOf(Sm, dashes)],
        ]),
        stray: [],
        pool: fills,
      },
    });
    expect(both.errs).toEqual([]);
    expect([...both.out.matched].map(([b, l]) => [b.cand.key, l.id])).toEqual([
      [S0.key, 'a'],
      [Sm.key, 'b'],
    ]);
    const imp = bundleOf(S0, IMP);
    expect(
      graded([imp, { ...imp }], [ln('a', 'implementation'), ln('b', 'recommendation', true)], {
        lit: new Set(['b']),
      }).errs,
    ).toEqual([
      [
        'Y1',
        'b recommendation superseded lit (s → t): unpainted [6.000, 10.000] of a solid line [0, 95.000]',
      ],
      ['Y2', 'b recommendation superseded lit (s → t): 2 of 2 strike bars missing'],
      ['Y3', `b recommendation superseded lit (s → t): drawn in ${EDGE}, expected ${HL} (lit)`],
    ]);
    expect(
      graded([imp], [ln('a', 'recommendation'), ln('b', 'implementation')], { lit: new Set(['b']) })
        .errs,
    ).toEqual([['Y3', `b implementation lit (s → t): drawn in ${EDGE}, expected ${HL} (lit)`]]);
    expect(
      graded([], [ln('a', 'implementation')], {
        classified: {
          bundles: new Map([['x', imp]]),
          stray: [],
          pool: [
            {
              inks: new Map([
                [S0.key, [run(3, 9)]],
                [L1.key, [run(3, 9)]],
              ]),
            },
          ],
        },
      }).errs,
    ).toEqual([
      [
        'Y1',
        "ink on several collinear lines' common stretch belongs to no line's pattern (s t 0 | s w 0)",
      ],
    ]);
  });
});

describe('g4d part 2: a path the pool alone draws (styles.ts over bundles.ts)', () => {
  it('Z15 two collinear lines from one source, both heads off the canvas: each needs its own disk at every step it shares, and no other', () => {
    const from = { x: 0, y: 0 };
    const cands = [
      candidateOf('s', 't', from, { x: 100, y: 0 }, 5, 0),
      candidateOf('s', 'w', from, { x: 200, y: 0 }, 5, 0),
    ].flatMap((c) => (c ? [c] : []));
    const errsOf = (disks: Disk[]) => {
      const errs: string[] = [];
      gradeStyles({
        classified: classify({ subs: [], polys: [], disks }, cands),
        lines: [
          { id: 'a', source: 's', target: 't', kind: 'supporting' },
          { id: 'b', source: 's', target: 'w', kind: 'supporting' },
        ],
        hidden: [],
        lit: new Set(),
        points: new Map([
          ['s', from],
          ['t', { x: 100, y: 0 }],
          ['w', { x: 200, y: 0 }],
        ]),
        rimOf: () => 5,
        screen: { left: -20, right: 50, top: -10, bottom: 10 },
        colours: { '--graph-edge': EDGE, '--graph-highlight': HL },
        texts: [],
        firstDot: 1e9,
        req: (ok, rule, detail) => {
          if (!ok) errs.push(`${rule}: ${detail}`);
        },
      });
      return errs;
    };
    const row = Array.from({ length: 14 }, (_, k) => ({
      ...{ c: { x: 4 * k, y: 0 }, r: 0.75, colour: EDGE, order: 1 },
    }));
    expect(errsOf([...row, ...row])).toEqual([]);
    expect(errsOf([...row, ...row, ...row.slice(5, 6)])).toEqual([
      "Y1: ink on several collinear lines' common stretch belongs to no line's pattern (s t 0 | s w 0)",
    ]);
    // One line drawn, the other not: the lines' common ink serves one of them.
    expect(errsOf(row).every((e) => e.startsWith('Y1: '))).toBe(true);
    expect(errsOf(row).length).toBeGreaterThan(0);
  });
  it('Z16 a piece off the canvas that a collinear line draws alone is owed by no line off the canvas with it', () => {
    // s → t lies left of the canvas and draws nothing; s → w crosses it and draws every disk of its own.
    const at = (x: number) => ({ x, y: 0 });
    const cands = [
      candidateOf('s', 't', at(-30), at(-10), 5, 0),
      candidateOf('s', 'w', at(-30), at(100), 5, 0),
    ].flatMap((c) => (c ? [c] : []));
    const errs: string[] = [];
    const disks = Array.from({ length: 32 }, (_, k) => ({
      ...{ c: at(-30 + 4 * k), r: 0.75, colour: EDGE, order: 1 },
    }));
    gradeStyles({
      classified: classify({ subs: [], polys: [], disks }, cands),
      lines: [
        { id: 'a', source: 's', target: 't', kind: 'supporting' },
        { id: 'b', source: 's', target: 'w', kind: 'supporting' },
      ],
      ...{ hidden: [], lit: new Set(), rimOf: () => 5, texts: [], firstDot: 1e9 },
      points: new Map([
        ['s', at(-30)],
        ['t', at(-10)],
        ['w', at(100)],
      ]),
      screen: { left: 0, right: 200, top: -10, bottom: 10 },
      colours: { '--graph-edge': EDGE, '--graph-highlight': HL },
      req: (ok, rule, detail) => {
        if (!ok) errs.push(`${rule}: ${detail}`);
      },
    });
    expect(errs).toEqual([]);
  });
});

describe('k3st part (6) Y4 (styles.ts)', () => {
  const A = { x: 0, y: 0 };
  const S0 = candidateOf('s', 't', A, { x: 100, y: 0 }, 5, 0) as Candidate;
  const IMP = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((k) => ({
    s0: k,
    s1: Math.min(k + 6, 95),
    cap: 'butt' as const,
    r: 0.75,
    colour: EDGE,
    width: 1.5,
    order: 1,
  }));
  it('Z8 with kinds hidden, a stray on a slot only the unfiltered fan holds is refused, named by whether its direction holds a hidden line; the strays it explains are returned', () => {
    const points = new Map([
      ['s', A],
      ['t', { x: 100, y: 0 }],
    ]);
    const unfiltered = candidateOf('s', 't', A, { x: 100, y: 0 }, 5, 5) as Candidate;
    const strayOf = (p: Path) => {
      const piece: Sub = {
        p,
        length: NaN,
        state: { ...base, transform: [1, 0, 0, 1, 0, 0] },
        width: 1.5,
        order: 9,
      };
      return { what: 'stroked subpath', at: p.a, order: 9, piece };
    };
    const s1 = strayOf(unfiltered.p);
    const s2 = strayOf({ a: { x: 3, y: 40 }, c: null, b: { x: 9, y: 40 } });
    const run = (hidden: LineIn[]) => {
      const errs: [string, string][] = [];
      const out = gradeStyles({
        classified: {
          bundles: new Map([['x', { cand: S0, ink: IMP, bars: [], heads: [], order: 1 }]]),
          stray: [s1, s2],
          pool: [],
        },
        lines: [{ id: 'a', source: 's', target: 't', kind: 'implementation' }],
        hidden,
        lit: new Set(),
        points,
        rimOf: () => 5,
        screen: { left: -10, right: 110, top: -10, bottom: 50 },
        colours: { '--graph-edge': EDGE, '--graph-highlight': HL },
        texts: [],
        firstDot: 1e9,
        req: (ok, rule, detail) => {
          if (!ok) errs.push([rule, detail]);
        },
      });
      return { errs, explained: [...out.explained] };
    };
    expect(run([{ id: 'h', source: 's', target: 't', kind: 'supporting' }])).toEqual({
      errs: [
        [
          'Y4',
          "s/t: ink on the unfiltered fan's slot 5.000 (a switched-off kind drawn, or its slot kept)",
        ],
      ],
      explained: [s1.piece],
    });
    expect(run([{ id: 'h', source: 't', target: 's', kind: 'supporting' }])).toEqual({
      errs: [
        [
          'Y4',
          "s/t: ink on the unfiltered fan's slot 5.000 (the fan not re-spread over the drawn lines)",
        ],
      ],
      explained: [s1.piece],
    });
    expect(run([])).toEqual({ errs: [], explained: [] });
    const disk = { c: pointAt(unfiltered.p, 0.5), r: 0.75, colour: EDGE, order: 10 };
    const errs: [string, string][] = [];
    const out = gradeStyles({
      classified: {
        bundles: new Map([['x', { cand: S0, ink: IMP, bars: [], heads: [], order: 1 }]]),
        stray: [{ what: 'line disk', at: disk.c, order: 10, piece: disk }],
        pool: [],
      },
      lines: [{ id: 'a', source: 's', target: 't', kind: 'implementation' }],
      hidden: [{ id: 'h', source: 's', target: 't', kind: 'supporting' }],
      lit: new Set(),
      points,
      rimOf: () => 5,
      screen: { left: -10, right: 110, top: -10, bottom: 50 },
      colours: { '--graph-edge': EDGE, '--graph-highlight': HL },
      texts: [],
      firstDot: 1e9,
      req: (ok, rule, detail) => {
        if (!ok) errs.push([rule, detail]);
      },
    });
    expect(errs.map(([r]) => r)).toEqual(['Y4']);
    expect([...out.explained]).toEqual([disk]);
  });
});

describe('k3st part (6) the pixel witnesses (pixels.ts)', () => {
  const D = 2;
  const bundle = (cand: Candidate): Bundle => ({ cand, ink: [], bars: [], heads: [], order: 0 });
  const ln = (over: Partial<LineIn> = {}): LineIn => ({
    id: 'a',
    source: 's',
    target: 't',
    kind: 'recommendation',
    ...over,
  });
  const cand = (a: Point, b: Point) => candidateOf('s', 't', a, b, 5, 0) as Candidate;
  /** A raster painted pixel by pixel: `at` gives each pixel centre's colour. */
  const image = (w: number, h: number, at: (x: number, y: number) => readonly number[]) => {
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) rgba.set([...at(x + 0.5, y + 0.5), 255], 4 * (y * w + x));
    return { width: w, height: h, rgba };
  };
  const ground = () => rgb(GROUND);
  /** A butt stroke from a to b (device px) at half-width hw in colour fg, 4 × 4 samples a pixel, over the ground. */
  const stroke = (a: Point, b: Point, hw: number, fg: string) => (x: number, y: number) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len];
    let n = 0;
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const px = x - 0.5 + (i + 0.5) / 4 - a.x;
        const py = y - 0.5 + (j + 0.5) / 4 - a.y;
        const along = px * ux + py * uy;
        if (along >= 0 && along <= len && Math.abs(px * uy - py * ux) <= hw) n++;
      }
    const g = ground();
    return rgb(fg).map((c, k) => Math.round(c * (n / 16) + (g[k] ?? 0) * (1 - n / 16)));
  };
  const grade = (
    img: ReturnType<typeof image>,
    lines: (readonly [Candidate, LineIn])[],
    over: { lit?: string[]; dots?: { c: Point; r: number }[]; labels?: Rect[] } = {},
  ) => {
    const errs: [string, string][] = [];
    gradePixels(
      {
        image: img,
        dpr: D,
        matched: new Map(lines.map(([c, l]) => [bundle(c), l])),
        lit: new Set(over.lit ?? []),
        rgb: { edge: rgb(EDGE), highlight: rgb(HL), ground: rgb(GROUND) },
        dots: over.dots ?? [],
        labels: over.labels ?? [],
      },
      (ok, rule, detail) => {
        if (!ok) errs.push([rule, detail]);
      },
      () => undefined,
    );
    return errs;
  };
  const pixel = (detail: string) =>
    /pixel \((-?\d+), (-?\d+)\)/u.exec(detail)?.slice(1).map(Number) ?? [NaN, NaN];

  it('X6 the image bounds: witnesses past any edge read nothing, those in the first and last columns and rows read', () => {
    const blank = image(140, 40, ground);
    // Each line's witness at s = 22.5 (or 62.5, 17.5) lands half a device px inside column 0, column 140, row 0, row 40.
    const errs = grade(blank, [
      [cand({ x: -22.25, y: 10 }, { x: 60, y: 10 }), ln({ id: 'h1' })],
      [cand({ x: 7.75, y: 5 }, { x: 90, y: 5 }), ln({ id: 'h2' })],
      [cand({ x: 30, y: -22.25 }, { x: 30, y: 18 }), ln({ id: 'v1' })],
      [cand({ x: 50, y: 2.75 }, { x: 50, y: 60 }), ln({ id: 'v2' })],
    ]);
    const at = errs.map(([, d]) => pixel(d));
    expect(at.every(([x = NaN, y = NaN]) => x >= 0 && x < 140 && y >= 0 && y < 40)).toBe(true);
    expect(at.some(([x]) => x === 0)).toBe(true);
    expect(at.some(([, y]) => y === 0)).toBe(true);
  });

  it('X7 messages: an unpainted core and an inked gap named by line, kind, lit state, pixel, s and reading; a line without a kind or strike reads as an unstruck recommendation; a strike bar is read at s = L / 2', () => {
    const L45 = cand({ x: 10, y: 10 }, { x: 60, y: 10 });
    const blank = image(140, 40, ground);
    const flood = image(140, 40, () => rgb(EDGE));
    expect(grade(blank, [[L45, ln({ kind: 'implementation' })]])[0]).toEqual([
      'Y1',
      'a implementation: pixel (26, 20) at s = 3.00 reads 0.00 where the gold paints 1.00 (core)',
    ]);
    expect(grade(flood, [[L45, ln({ kind: 'implementation' })]])[0]).toEqual([
      'Y1',
      'a implementation: pixel (36, 20) at s = 8.00 reads 1.00 where the gold leaves a gap (gap)',
    ]);
    expect(
      grade(flood, [[L45, ln({ kind: 'implementation' })]], { lit: ['a'] }).find(([, d]) =>
        d.endsWith('(gap)'),
      )?.[1],
    ).toMatch(
      /^a implementation lit: pixel \(36, 20\) at s = 8\.00 reads \d\.\d\d where the gold leaves a gap \(gap\)$/u,
    );
    const bare = grade(blank, [[L45, { id: 'a', source: 's', target: 't' }]]);
    expect(bare.length).toBeGreaterThan(0);
    expect(bare.every(([r, d]) => r === 'Y1' && d.startsWith('a recommendation: pixel'))).toBe(
      true,
    );
    const struck = grade(blank, [[L45, ln({ superseded: true })]]).filter(([r]) => r === 'Y2');
    expect(struck.length).toBe(4);
    expect(
      struck.every(([, d]) =>
        / at s = 22\.50 reads 0\.00 where the gold paints \d\.\d\d \(strike bar\)$/u.test(d),
      ),
    ).toBe(true);
  });

  it("X8 a lit line's width: drawn 1.5 px wide on a slant, or 1 device px off its centreline, it is refused at its sides (Y3)", () => {
    const slant = cand({ x: 10, y: 10 }, { x: 40, y: 40 });
    const [a, b] = [slant.p.a, slant.p.b].map((q) => ({ x: q.x * D, y: q.y * D })) as [
      Point,
      Point,
    ];
    const thin = grade(image(100, 100, stroke(a, b, 1.5, HL)), [[slant, ln()]], { lit: ['a'] });
    expect(thin.length).toBeGreaterThan(0);
    expect(
      thin.every(
        ([r, d]) =>
          r === 'Y3' && d.startsWith('a recommendation lit: pixel') && d.endsWith('(width)'),
      ),
    ).toBe(true);
    expect(grade(image(100, 100, stroke(a, b, 2.5, HL)), [[slant, ln()]], { lit: ['a'] })).toEqual(
      [],
    );
    const flat = cand({ x: 10, y: 10 }, { x: 60, y: 10 });
    const [c, e] = [flat.p.a, flat.p.b].map((q) => ({ x: q.x * D, y: q.y * D + 1 })) as [
      Point,
      Point,
    ];
    const off = grade(image(140, 40, stroke(c, e, 2.5, HL)), [[flat, ln()]], { lit: ['a'] });
    expect(off.length).toBeGreaterThan(0);
    expect(off.every(([r, d]) => r === 'Y3' && pixel(d)[1] === 18)).toBe(true);
  });

  it('X9 what keeps a witness out: a dot over the second line and a label off the origin, each grown by CLEAR; witnesses just past a label still read', () => {
    const first = cand({ x: 10, y: 3.5 }, { x: 70, y: 3.5 });
    const second = cand({ x: 10, y: 10 }, { x: 70, y: 10 });
    const blank = image(160, 40, ground);
    const dot = { c: { x: 35, y: 10 }, r: 3 };
    const label: Rect = { left: 20, right: 30, top: 5, bottom: 15 };
    const errs = grade(
      blank,
      [
        [first, ln({ id: 'f' })],
        [second, ln({ id: 's' })],
      ],
      { dots: [dot], labels: [label] },
    );
    const at = errs.map(([, d]) => pixel(d));
    const cx = dot.c.x * D + 0.5;
    const cy = dot.c.y * D + 0.5;
    expect(
      at.some(([x = 0, y = 0]) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= dot.r * D + 1.5),
    ).toBe(false);
    expect(
      at.some(
        ([x = 0, y = 0]) =>
          x >= label.left * D - 1 &&
          x < label.right * D + 1 &&
          y >= label.top * D - 1 &&
          y < label.bottom * D + 1,
      ),
    ).toBe(false);
    // The first line's core row (device y 7) passes 2.5 px above the label; the second's (y 20) crosses it.
    expect(at.some(([x = 0, y = 0]) => y === 7 && x >= 41 && x <= 59)).toBe(true);
    expect(at.some(([x = 0, y = 0]) => y === 20 && x >= 26 && x <= 37)).toBe(true);
  });
});

describe("k3st part (6e) consultant-34's specified rows: the classification, the faults, the oracle and the pixel edges", () => {
  const q = (x: number, y: number): Point => ({ x, y });
  const st = (over: Partial<State> = {}): State => ({
    ...base,
    transform: [1, 0, 0, 1, 0, 0],
    ...over,
  });
  const sp = (a: Point, b: Point): Sub => ({
    p: { a, b, c: null },
    length: NaN,
    state: st(),
    width: 1.5,
    order: 0,
  });
  const cand = (a: Point, b: Point, rim: number, o: number, source = 'a', target = 'b') =>
    candidateOf(source, target, a, b, rim, o) as Candidate;
  const hline = (y: number, x1: number, x2: number, src: string) =>
    cand(q(x1, y), q(x2, y), 0, 0, src, src + 't');
  const disk = (c: Point): Disk => ({ c, r: 0.75, colour: EDGE, order: 0 });
  const placed = (subs: Sub[], cands: Candidate[], disks: Disk[] = [], polys: Poly[] = []) => {
    const r = classify({ subs, polys, disks }, cands);
    return {
      bundles: [...r.bundles.values()].map((b) => [b.cand.source, b.ink.length, b.bars.length]),
      stray: r.stray.length,
      pool: r.pool.length,
    };
  };
  const one = (source: string, ink: number, bars: number) => ({
    bundles: [[source, ink, bars]],
    stray: 0,
    pool: 0,
  });

  it("B15 onPath + subOn: a point a hair inside either end of a straight P keeps its parameter; a curve overreaching a retrace's apex is off P; a fragment ending where the retrace's ends meet, P's straight span drawn as a curve with its control on P and P's exact sub-curve from a hair past its start are on it", () => {
    const long = { a: q(0, 0), c: null, b: q(2000, 0) };
    expect(onPath(long, q(0.0000015, 0))).toBeCloseTo(7.5e-10, 12);
    expect(onPath(long, q(1999.9999985, 0))).toBeCloseTo(1 - 7.5e-10, 12);
    const retrace = { a: q(20, 30), c: q(20, 50), b: q(20, 30) };
    // P's apex: y(1/2) = 40. This curve peaks where 27.8 (1 - t) = 35.8 t: y = 40.0758…, past it.
    expect(subOn(retrace, { a: q(20, 34), c: q(20, 47.9), b: q(20, 30) })).toBeNull();
    expect(subOn(retrace, { a: q(20, 32), c: null, b: q(20, 30) })).not.toBeNull();
    expect(
      subOn(
        { a: q(20, 30), c: null, b: q(100, 30) },
        { a: q(20, 30), c: q(60, 30), b: q(100, 30) },
      ),
    ).toEqual({ t0: 0, t1: 1 });
    const bent = { a: q(20, 30), c: q(70, 20), b: q(120, 30) };
    const [t0, t1] = [5e-9, 0.5];
    // The sub-curve's control is P's blossom at (t0, t1) (de Casteljau).
    const mix = (k: 'x' | 'y') =>
      (1 - t0) * (1 - t1) * bent.a[k] +
      ((1 - t0) * t1 + t0 * (1 - t1)) * bent.c[k] +
      t0 * t1 * bent.b[k];
    const on = subOn(bent, {
      a: pointAt(bent, t0),
      b: pointAt(bent, t1),
      c: q(mix('x'), mix('y')),
    });
    expect(on?.t1).toBeCloseTo(0.5, 9);
  });

  it("B16 classify ownership: a dash keeps its line beside a far collinear key; a run fitting a shorter collinear line whole goes there; a 6 or 10 px strike stroke, or one centred 5 px off the middle, is a bar; one end on another line's gold bar is no match; a disk, a run or bar ends within 0.01 of the gold keep their owner", () => {
    const coll: [number, number, number, number][] = [
      [30, 50, 36, 20],
      [30.001, 100020, 36.001, 20],
      [30.001, 100020, 35.999, 100020],
    ];
    for (const [x, y, z, g] of coll)
      expect(
        placed([sp(q(30, g), q(36, g))], [hline(g, 20, 100, 'a'), hline(y, x, z, 'other')]),
      ).toEqual(one('a', 1, 0));
    // A dot at s = 4 on p, s = 2 on the line from x = 22.
    const p = hline(20, 20, 100, 'p');
    expect(placed([], [hline(20, 22, 100, 'first'), p], [disk(q(24, 20))])).toEqual(one('p', 1, 0));
    // [10, 79.995] on p fits no pattern; on the line from x = 30 it is the whole span within 0.01.
    expect(placed([sp(q(30, 20), q(99.995, 20))], [p, hline(20, 30, 100, 'short')])).toEqual(
      one('short', 1, 0),
    );
    const pair = (end = 8) => [hline(20, -2, 8, 'other'), hline(20, 0, end, 'intended')];
    expect(placed([], pair(), [disk(q(0.01, 20))])).toEqual(one('intended', 1, 0));
    expect(placed([sp(q(0.01, 20), q(6, 20))], pair())).toEqual(one('intended', 1, 0));
    expect(placed([sp(q(0, 20), q(0.01, 20))], pair(0.02))).toEqual(one('intended', 1, 0));
    expect(placed([sp(q(0.01, 20), q(7.995, 20))], pair())).toEqual(one('intended', 1, 0));
    const two = () => [hline(10, 0, 100, 'nearest'), hline(11, 0, 100, 'oneEnd')];
    const r12 = Math.sqrt(12);
    // The last two: centre (50, 10), 9.78 px long; one end on oneEnd's +60° gold bar end (52, 11 + √12), the other 2 px off.
    const strokes: [Point, Point][] = [
      [q(50, 7), q(50, 13)],
      [q(50, 5), q(50, 15)],
      [q(50, 1), q(50, 9)],
      [q(48, 9 - r12), q(52, 11 + r12)],
      [q(52, 11 + r12), q(48, 9 - r12)],
    ];
    for (const [a, b] of strokes) expect(placed([sp(a, b)], two())).toEqual(one('nearest', 0, 1));
    // A contact line (|P| = 0) whose gold bars end on y = 0, a stray candidate centred on each piece; one bar end 0.01 off.
    const centre = 4 * Math.sin(Math.PI / 3);
    const owner = (y: number) => cand(q(0, y), q(5, y), 5, 0, 'expected');
    const near = (x: number, y: number) => cand(q(x, y), q(x, y + 5), 5, 0, 'near');
    const [ga, gb] = goldBars(owner(centre), 1.5);
    if (!ga || !gb) throw new Error('no gold bars');
    const nudged: [Point, Point][] = [
      [{ ...ga.a, y: ga.a.y + 0.01 }, ga.b],
      [gb.a, { ...gb.b, y: gb.b.y + 0.01 }],
    ];
    for (const [a, b] of nudged)
      for (const [u, v] of [
        [a, b],
        [b, a],
      ] as const)
        expect(
          placed([sp(u, v)], [near((u.x + v.x) / 2, (u.y + v.y) / 2), owner(centre)]).bundles,
        ).toEqual([['expected', 0, 1]]);
    const co = 0.75 * Math.cos(Math.PI / 3);
    const [fa] = goldBars(owner(centre - co), 1.5);
    if (!fa) throw new Error('no gold bars');
    const corners = fa.corners.map((c: Point, i: number) =>
      i === 0 ? { ...c, y: c.y + 0.01 } : c,
    );
    const mid = (k: 'x' | 'y') => corners.reduce((v: number, c: Point) => v + c[k], 0) / 4;
    expect(
      placed(
        [],
        [near(mid('x'), mid('y')), owner(centre - co)],
        [],
        [{ v: corners, colour: EDGE, order: 0 }],
      ).bundles,
    ).toEqual([['expected', 0, 1]]);
  });

  it('S6 dashInk: [0, 4, 0, 0] on a 3 px subpath paints one zero-length dash at s = 0 and none at the period end', () => {
    expect(dashInk(3, [0, 4, 0, 0], 0, 'round')).toEqual([{ from: 0, to: 0, cap: 'round' }]);
  });

  it('Z12 patternFault at RUN_TOL and caps: a run 1 px late fails; a round run never serves a recommendation; a round zero-length shared dash is a dot; a run, a shared run or a dot 0.01 off the gold passes', () => {
    const screen = { left: 0, top: 0, right: 100, bottom: 100 };
    const ink = (s0: number, s1: number, cap: PathInk['cap'] = 'butt'): PathInk => ({
      s0,
      s1,
      cap,
      r: 0.75,
      width: 1.5,
      colour: EDGE,
      order: 0,
    });
    const pf = (kind: string, length: number, local: PathInk[], shared: PathInk[][] = []) => {
      const r = patternFault(
        { cand: hline(20, 0, length, 'a'), ink: local, bars: [], heads: [], order: 0 },
        kind,
        1.5,
        screen,
        shared,
      );
      return [Boolean(r.why), r.needs];
    };
    expect(pf('implementation', 6, [ink(1, 6)])).toEqual([true, []]);
    expect(pf('recommendation', 6, [], [[ink(0, 6, 'round')]])).toEqual([true, []]);
    expect(pf('supporting', 3, [], [[ink(0, 0, 'round')]])).toEqual([false, [[0]]]);
    expect(pf('implementation', 0.02, [ink(0.01, 0.02)])).toEqual([false, []]);
    expect(pf('implementation', 0.02, [ink(0, 0.01)])).toEqual([false, []]);
    expect(pf('implementation', 0.02, [], [[ink(0.01, 0.02)]])).toEqual([false, [[0]]]);
    expect(pf('implementation', 0.02, [], [[ink(0, 0.01)]])).toEqual([false, [[0]]]);
    expect(pf('recommendation', 0.02, [ink(0.01, 0.02)])).toEqual([false, []]);
    expect(pf('supporting', 3, [ink(0.01, 0.01, 'disk')])).toEqual([false, []]);
  });

  it('Z13 strikeFault: a stroked bar with one end 0.01 off its gold end, either bar and either way round, and a filled bar with one corner 0.01 off, read clean', () => {
    const centre = 4 * Math.sin(Math.PI / 3);
    const co = 0.75 * Math.cos(Math.PI / 3);
    const stroked = (a: Point, b: Point): Bar => ({
      a,
      b,
      ink: [{ from: 0, to: 8, cap: 'butt' }],
      corners: null,
      width: 1.5,
      colour: EDGE,
      order: 0,
    });
    const filled = (corners: Point[]): Bar => ({
      a: corners[0] ?? q(0, 0),
      b: corners[0] ?? q(0, 0),
      ink: null,
      corners,
      width: NaN,
      colour: EDGE,
      order: 0,
    });
    const c0 = cand(q(0, centre), q(5, centre), 5, 0);
    const c1 = cand(q(0, centre - co), q(5, centre - co), 5, 0);
    const [f, g] = goldBars(c0, 1.5);
    const [u, v] = goldBars(c1, 1.5);
    if (!f || !g || !u || !v) throw new Error('no gold bars');
    // Each perturbed end or corner is the one on y = 0.
    expect([f.a.y, g.b.y, u.corners[0]?.y ?? NaN].map((y) => Math.abs(y) < 1e-12)).toEqual([
      true,
      true,
      true,
    ]);
    const fault = (b: Candidate, bars: Bar[]) =>
      strikeFault({ cand: b, ink: [], bars, heads: [], order: 0 }, true, 1.5);
    expect(fault(c0, [stroked(f.b, { ...f.a, y: f.a.y + 0.01 }), stroked(g.a, g.b)])).toBeNull();
    expect(fault(c0, [stroked(f.a, f.b), stroked({ ...g.b, y: g.b.y + 0.01 }, g.a)])).toBeNull();
    const nudged = u.corners.map((c: Point, i: number) => (i === 0 ? { ...c, y: c.y + 0.01 } : c));
    expect(fault(c1, [filled(nudged), filled(v.corners)])).toBeNull();
  });

  it("Z14 Y4: the old +5 slot's head alone, under a hidden same-direction supporting line, is ink on the unfiltered fan, and it is explained", () => {
    const [A, Z] = [q(20, 30), q(120, 30)];
    const visible: LineIn = { id: 'visible', kind: 'recommendation', source: 'a', target: 'b' };
    const oldHead: Poly = { v: [...cand(A, Z, 6, 5).head], colour: EDGE, order: 0 };
    const errs: string[] = [];
    const out = gradeStyles({
      classified: {
        bundles: new Map(),
        stray: [{ what: 'head', at: oldHead.v[0] ?? A, order: 0, piece: oldHead }],
        pool: [],
      },
      lines: [visible],
      hidden: [{ ...visible, id: 'hidden', kind: 'supporting' }],
      lit: new Set(),
      screen: { left: 0, top: 0, right: 100, bottom: 100 },
      points: new Map([
        ['a', A],
        ['b', Z],
      ]),
      rimOf: () => 6,
      colours: { '--graph-edge': EDGE, '--graph-highlight': HL },
      texts: [],
      firstDot: Infinity,
      req: (ok, rule) => {
        if (!ok) errs.push(rule);
      },
    });
    expect(errs).toEqual(['Y4']);
    expect([...out.explained]).toEqual([oldHead]);
  });

  describe('the oracle (grade)', () => {
    const node = (id: string, p: Point) => ({ id, ...p, W: 10, H: 10, label: [], reveal: 2 });
    const call = (name: string, args: number[] = [], over: Partial<State> = {}): Call => ({
      name,
      args,
      state: st(over),
    });
    const xy = (p: Point) => [p.x, p.y];
    const dots = (ns: Point[], from = 0, to = 2 * Math.PI) =>
      ns.flatMap((v) => [
        call('beginPath'),
        call('arc', [v.x, v.y, 5, from, to]),
        call('fill', [], { fill: DOT }),
      ]);
    const headCalls = (h: Point[], close: 'curve' | '' = '') => {
      const [t, b1, b2] = h;
      if (!t || !b1 || !b2) throw new Error('a head has three points');
      return [
        call('beginPath'),
        call('moveTo', xy(t)),
        call('lineTo', xy(b1)),
        call('lineTo', xy(b2)),
        ...(close
          ? [
              call('quadraticCurveTo', [(b2.x + t.x) / 2, (b2.y + t.y) / 2, t.x, t.y]),
              call('closePath'),
            ]
          : []),
        call('fill'),
      ];
    };
    const shaft = (p: Path, width = 1.5) => [
      call('beginPath'),
      call('moveTo', xy(p.a)),
      p.c ? call('quadraticCurveTo', [...xy(p.c), ...xy(p.b)]) : call('lineTo', xy(p.b)),
      call('stroke', [], { width }),
    ];
    const A = node('a', q(20, 30));
    const B = node('b', q(90, 30));
    const visible: SceneLine = {
      id: 'visible',
      kind: 'recommendation',
      source: 'a',
      target: 'b',
      superseded: false,
    };
    const line = (o: number, from = A, to = B) => {
      const c = cand(from, to, 6, o);
      return [...shaft(c.p), ...headCalls(c.head)];
    };
    const errors = (
      ns: ReturnType<typeof node>[],
      lines: SceneLine[],
      ops: Call[],
      styles?: { lit: string[] | null; hidden: SceneLine[] },
    ) =>
      Object.keys(
        grade({
          calls: [call('setTransform'), call('fillRect', [0, 0, 100, 100]), ...ops],
          nodes: ns,
          lines,
          subject: null,
          blocks: [],
          camera: { zoom: 1, pan: { x: 0, y: 0 }, minZoom: 0.1, maxZoom: 1 },
          width: 100,
          height: 100,
          dpr: 1,
          font: 'f',
          colours: {
            '--graph-edge': EDGE,
            '--graph-highlight': HL,
            ...Object.fromEntries(ns.map((v) => [v.id, DOT])),
          },
          ink: {},
          at: 'case',
          ...(styles ? { styles } : {}),
        }).errors,
      ).sort();

    it('G10 a concept dot as one arc from -π to π, a whole arc with a zero-area closed triple in its fill, and a head closed back to its tip along a collinear curve read clean', () => {
      expect(errors([A], [], dots([A], -Math.PI, Math.PI))).toEqual([]);
      const triple = [
        call('moveTo', [19, 30]),
        call('lineTo', [20, 30]),
        call('lineTo', [21, 30]),
        call('closePath'),
      ];
      expect(
        errors(
          [A],
          [],
          [
            call('beginPath'),
            call('arc', [20, 30, 5, 0, 2 * Math.PI]),
            ...triple,
            call('fill', [], { fill: DOT }),
          ],
        ),
      ).toEqual([]);
      const c = cand(A, B, 6, 0);
      expect(
        errors([A, B], [visible], [...shaft(c.p), ...headCalls(c.head, 'curve'), ...dots([A, B])]),
      ).toEqual([]);
    });

    it("G11 rule ids: a dot of radius 4 and a 2.5 px shaft without a style state are R3; the old slot's extra head under a hidden kind is Y4 alone; a strike bar 3 px wide is R3 beside Y2 + Y3; a surplus slot, a direction miscount and a wholly off-canvas line read R6, R6 and nothing", () => {
      expect(
        errors(
          [A],
          [],
          [
            call('beginPath'),
            call('arc', [20, 30, 4, 0, 2 * Math.PI]),
            call('fill', [], { fill: DOT }),
          ],
        ),
      ).toEqual(['R3']);
      const c = cand(A, B, 6, 0);
      expect(
        errors([A, B], [visible], [...shaft(c.p, 2.5), ...headCalls(c.head), ...dots([A, B])]),
      ).toEqual(['R3']);
      const hidden = { ...visible, id: 'hidden', kind: 'supporting' as const };
      expect(
        errors(
          [A, B],
          [visible],
          [...line(0), ...headCalls(cand(A, B, 6, 5).head), ...dots([A, B])],
          { lit: null, hidden: [hidden] },
        ),
      ).toEqual(['Y4']);
      const bars = goldBars(c, 1.5).flatMap((bar: { a: Point; b: Point }, i: number) =>
        shaft({ a: bar.a, b: bar.b, c: null }, i === 0 ? 3 : 1.5),
      );
      expect(
        errors([A, B], [{ ...visible, superseded: true }], [...line(0), ...bars, ...dots([A, B])], {
          lit: null,
          hidden: [],
        }),
      ).toEqual(['R3', 'Y2', 'Y3']);
      const rev = (id: string): SceneLine => ({ ...visible, id, source: 'b', target: 'a' });
      expect(
        errors(
          [A, B],
          [visible, rev('r1')],
          [...line(5), ...line(-5), ...line(5, B, A), ...dots([A, B])],
        ),
      ).toEqual(['R6']);
      expect(
        errors(
          [A, B],
          [visible, rev('r1'), rev('r2')],
          [...line(10), ...line(-10, B, A), ...line(10, B, A), ...dots([A, B])],
        ),
      ).toEqual(['R6']);
      // Declared two forward and one reverse; drawn three forward, each in a legal slot.
      expect(
        errors(
          [A, B],
          [visible, { ...visible, id: 'f2' }, rev('r1')],
          [...line(-10), ...line(0), ...line(10), ...dots([A, B])],
        ),
      ).toEqual(['R6']);
      expect(errors([node('a', q(150, 20)), node('b', q(200, 20))], [visible], [])).toEqual([]);
    });
  });

  describe('the pixel witnesses (gradePixels, goldOf)', () => {
    const visible: LineIn = { id: 'visible', kind: 'recommendation', source: 'a', target: 'b' };
    const pix = (
      o: {
        a?: Point;
        b?: Point;
        d?: number;
        labels?: Rect[];
        kind?: string;
        lit?: boolean;
        h?: number;
        paint?: (x: number, y: number) => number[];
      },
      keep: (x: number, y: number) => boolean,
    ) => {
      const [w, h] = [80, o.h ?? 40];
      const rgba = new Uint8ClampedArray(4 * w * h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          rgba.set([...(o.paint?.(x, y) ?? [0, 0, 0]), 255], 4 * (y * w + x));
      const c = cand(o.a ?? q(12, 10.5), o.b ?? q(60, 10.5), 0, 0);
      const fails: [string, number[], string][] = [];
      gradePixels(
        {
          image: { width: w, height: h, rgba },
          dpr: o.d ?? 1,
          matched: new Map([
            [
              { cand: c, ink: [], bars: [], heads: [], order: 0 },
              { ...visible, kind: o.kind ?? 'recommendation' },
            ],
          ]),
          lit: new Set(o.lit ? ['visible'] : []),
          rgb: { edge: [100, 0, 0], highlight: [0, 0, 100], ground: [0, 0, 0] },
          dots: [],
          labels: o.labels ?? [],
        },
        (ok, rule, detail) => {
          const m = /pixel \((-?\d+), (-?\d+)\)/u.exec(detail ?? '');
          const [x, y] = [Number(m?.[1]), Number(m?.[2])];
          if (!ok && m && keep(x, y))
            fails.push([rule, [x, y], (detail ?? '').split(' (').at(-1) ?? '']);
        },
        () => undefined,
      );
      return fails;
    };
    const at = (x: number, y: number) => (u: number, v: number) => u === x && v === y;

    it("X10 a label edge exactly 1.5 px right of or below a witness keeps it out; witnesses past the top or the bottom row read nothing; full gold read 0.7 passes, lit read in the edge colour is Y3 at the core; a gap pixel 1.2 px clear of its dot fails above 0.25 and passes at it, one nearer is not read; a lit line clipped to its middle 4 px fails both width probes; a supporting line with no dot fails its first dot; an unflagged line's gold is its shaft and head alone", () => {
      expect(pix({ labels: [{ left: 16, right: 20, top: 7, bottom: 13 }] }, at(14, 10))).toEqual(
        [],
      );
      expect(pix({ labels: [{ left: 12, right: 17, top: 12, bottom: 17 }] }, at(14, 10))).toEqual(
        [],
      );
      expect(pix({ a: q(12, -0.25), b: q(22, -0.25), d: 2 }, (_x, y) => y < 0)).toEqual([]);
      expect(pix({ a: q(12, 20.25), b: q(30, 20.25), d: 2 }, (_x, y) => y >= 40)).toEqual([]);
      const red = () => [70, 0, 0];
      expect(pix({ paint: red }, at(14, 10))).toEqual([]);
      expect(pix({ paint: red, lit: true }, at(14, 10))).toEqual([['Y3', [14, 10], 'core)']]);
      const gap = (x0: number, k: number) =>
        pix({ a: q(x0, 0.5), b: q(15, 0.5), kind: 'supporting', paint: () => [k, 0, 0] }, at(0, 0));
      // Pixel (0, 0)'s centre lies 0.5 + 1.45 - 0.75 = 1.2 px clear of the first dot; from x = -1.35, 1.1 px.
      expect(gap(-1.45, 25)).toEqual([]);
      expect(gap(-1.45, 26)).toEqual([['Y1', [0, 0], 'gap)']]);
      expect(gap(-1.35, 26)).toEqual([]);
      // Lit at DPR 3: 7.5 device px about x = 30.5, painted on |x - 30| ≤ 2 alone; the width probes sit at ±3.
      expect(
        pix(
          {
            a: q(30.5 / 3, 1),
            b: q(30.5 / 3, 12),
            lit: true,
            d: 3,
            paint: (x) => (Math.abs(x - 30) <= 2 ? [0, 0, 100] : [0, 0, 0]),
          },
          (_x, y) => y === 10,
        ),
      ).toEqual([
        ['Y3', [27, 10], 'width)'],
        ['Y3', [33, 10], 'width)'],
      ]);
      expect(pix({ a: q(14.5, 10.5), b: q(26.5, 10.5), kind: 'supporting' }, at(14, 10))).toEqual([
        ['Y1', [14, 10], 'dot)'],
      ]);
      const c = cand(q(0, 20), q(30, 20), 0, 0);
      expect(
        goldOf({ cand: c, ink: [], bars: [], heads: [], order: 0 }, visible, false, 1).map(
          (p) => p.kind,
        ),
      ).toEqual(['stroke', 'polygon']);
    });
  });
});

describe("k3st part (6f) consultant-37's specified rows: the geometry leg, the style faults and the culled paths", () => {
  const q = (x: number, y: number): Point => ({ x, y });
  const state: State = { ...base, transform: [1, 0, 0, 1, 0, 0] };
  const SUP = { run: false, disk: true, bar: false };
  const IMP = { run: true, disk: false, bar: false };
  /** A line's centreline: rim 6, `length` px of shaft from `a` at `angle`. */
  const lineFrom = (a: Point, angle: number, length: number, name: string, pieces = SUP) =>
    candidateOf(
      name,
      `${name}t`,
      a,
      q(a.x + (length + 6) * Math.cos(angle), a.y + (length + 6) * Math.sin(angle)),
      6,
      0,
      pieces,
    ) as Candidate;
  const between = (a: Point, b: Point, o = 0, pieces = SUP, name = 's') =>
    candidateOf(name, `${name}t`, a, b, 6, o, pieces) as Candidate;
  const disk = (c: Point, order = 1): Disk => ({ c, r: 0.75, colour: EDGE, order });
  const sub = (a: Point, b: Point, c: Point | null = null, dash: number[] = []): Sub => ({
    p: { a, c, b },
    length: NaN,
    state: { ...state, dash },
    width: 1.5,
    order: 1,
  });
  const VIEW: Rect = { left: 0, top: 0, right: 287, bottom: 319 };
  /** What the geometry leg makes of a frame's pieces: per path the arc lengths it holds, the shared pieces' paths, the strays. */
  const geometry = (
    input: { subs?: Sub[]; polys?: Poly[]; disks?: Disk[] },
    cands: Candidate[],
    within?: Rect,
  ) => {
    const r = classify({ subs: [], polys: [], disks: [], ...input }, cands, false, within);
    return {
      ink: [...r.bundles.values()].map((b) => [
        b.cand.source,
        ...b.ink.map((i) => Number(i.s0.toFixed(6))),
      ]),
      pool: r.pool.map((p) => [...p.inks.keys()].map((key) => key.split('\0')[0]).sort()),
      stray: r.stray.length,
    };
  };
  const held = (...s0: number[]) => ({ ink: [['s', ...s0]], pool: [], stray: 0 });

  it("B23 (P1) an index bound to the canvas finds a disk on every line near or past its edges, at a bent path's far turn and between a slanted line's samples", () => {
    const along = (a: Point, b: Point, s: number) => {
      const c = between(a, b);
      return geometry({ disks: [disk(pointAt(c.p, s / c.length))] }, [c], VIEW);
    };
    // 1 px inside the left and top edges; in the last cells, past the right and bottom edges but short of the cells' ends.
    expect(along(q(1, 30), q(1, 156), 0)).toEqual(held(0));
    expect(along(q(30, 1), q(156, 1), 0)).toEqual(held(0));
    expect(along(q(287.5, 30), q(287.5, 156), 4)).toEqual(held(4));
    expect(along(q(30, 335), q(156, 335), 4)).toEqual(held(4));
    // Past the filled cells on each side: every candidate is read.
    expect(along(q(-1, 30), q(-1, 156), 4)).toEqual(held(4));
    expect(along(q(30, -1), q(156, -1), 4)).toEqual(held(4));
    expect(along(q(288.5, 30), q(288.5, 156), 4)).toEqual(held(4));
    expect(along(q(30, 336.5), q(156, 336.5), 4)).toEqual(held(4));
    // A canvas whose own origin lies left of or above 0.
    const back = (within: Partial<Rect>, a: Point, b: Point) => {
      const c = between(a, b);
      return geometry({ disks: [disk(a)] }, [c], { ...VIEW, ...within });
    };
    expect(back({ left: -48 }, q(-30, 30), q(96, 30))).toEqual(held(0));
    expect(back({ top: -48 }, q(30, -30), q(30, 96))).toEqual(held(0));
    // A path at its contact zoom runs 80 px out and back over a chord of no length.
    for (const [b, far] of [
      [q(36, 30), q(30, 110)],
      [q(30, 36), q(110, 30)],
    ] as const) {
      const c = between(q(30, 30), b, b.x > 30 ? 80 : -80);
      expect(geometry({ disks: [disk(far)] }, [c], VIEW)).toEqual(held(80));
    }
    const slant = between(q(3, 5), q(41, 43));
    expect(geometry({ disks: [disk(pointAt(slant.p, 28 / slant.length))] }, [slant], VIEW)).toEqual(
      held(28),
    );
  });

  it('B24 (P2) lines on one line of the plane share the pieces they hold alike, whatever lies between them in angle or list, their axes meeting across the half turn; a line at another angle never joins', () => {
    const on = (c: Candidate, s: number) => disk(pointAt(c.p, s / c.length));
    const [origin, angle] = [q(30, 30), 0.4];
    const back = (d: number) => q(30 - d * Math.cos(angle), 30 - d * Math.sin(angle));
    const L = lineFrom(origin, angle, 120, 'l');
    // S starts 20 px behind L, T 40: L's s = 8 is their 28 and 48.
    const S = lineFrom(back(20), angle, 100, 's');
    const T = lineFrom(back(40), angle, 80, 't');
    const X = lineFrom(origin, 1.2, 120, 'x');
    const two = { ink: [['l', 112]], pool: [['l', 's']], stray: 0 };
    for (const list of [
      [L, S],
      [S, L],
      [L, X, S],
      [X, S, L],
      [S, X, L],
    ])
      expect(
        geometry({ disks: [on(L, 112), on(L, 8)] }, list),
        list.map((c) => c.source).join(''),
      ).toEqual(two);
    for (const list of [
      [L, S, T],
      [T, S, L],
      [S, L, T],
      [S, T, L],
    ])
      expect(
        geometry({ disks: [on(L, 112), on(L, 8)] }, list),
        list.map((c) => c.source).join(''),
      ).toEqual({ ...two, pool: [['l', 's', 't']] });
    // One origin, both axes along −x to 2e−7 either side of the half turn; then opposite axes.
    for (const [u, v] of [
      [Math.PI - 2e-7, -(Math.PI - 2e-7)],
      [0, Math.PI],
      [Math.PI, 0],
    ] as const) {
      const [U, V] = [lineFrom(q(200, 50), u, 120, 'l'), lineFrom(q(200, 50), v, 100, 's')];
      expect(geometry({ disks: [on(U, 112), on(U, 0)] }, [U, V]), String(u)).toEqual(two);
    }
    // Three on one upright line, whichever is listed first: the first drawn finds both others.
    const upright = (name: string, y: number, length: number) =>
      lineFrom(q(30, y), Math.PI / 2, length, name);
    const [N, M, K] = [upright('l', 40, 120), upright('s', 20, 100), upright('t', 0, 80)];
    for (const list of [
      [N, M, K],
      [N, K, M],
      [M, N, K],
      [K, M, N],
    ])
      expect(
        geometry({ disks: [on(N, 112), on(N, 8)] }, list),
        list.map((c) => c.source).join(''),
      ).toEqual({ ...two, pool: [['l', 's', 't']] });
    // At the bounds: axes 1e−6 rad apart, then a line 0.01 px off L's axis at both its ends, crossing it at L's start.
    const [level, turned] = [
      between(q(0, 0), q(126, 0), 0, SUP, 'l'),
      lineFrom(q(0, 0), 1e-6, 100, 's'),
    ];
    expect(Math.atan2(turned.axis.y, turned.axis.x)).toBe(1e-6);
    expect(geometry({ disks: [on(level, 112), on(level, 0)] }, [level, turned])).toEqual(two);
    const across = between(q(-20_000, -0.01), q(20_006, 0.010003), 0, SUP, 's');
    expect(geometry({ disks: [on(level, 112), on(level, 0)] }, [level, across])).toEqual(two);
    // 25,000 px long at 5e−7 rad, its far end 0.0125 px off L's axis and its start on it: they share their start.
    const flat = lineFrom(q(0, 0), 0, 120, 'l');
    const far = lineFrom(q(0, 0), 5e-7, 25_000, 's');
    expect(geometry({ disks: [on(flat, 112), on(flat, 0)] }, [flat, far]).pool).toEqual([
      ['l', 's'],
    ]);
  });

  it('B25 (P3, P4) a direction of solid lines paints no run, disk or bar; a whole stroke keeps its path across a rounded key and on a retrace; an all-zero dash list paints, an odd one does not cover', () => {
    const points = new Map([
      ['s', q(0, 0)],
      ['t', q(106, 0)],
    ]);
    const line = (over: Partial<LineIn>): LineIn => ({
      id: 'l',
      source: 's',
      target: 't',
      kind: 'recommendation',
      superseded: false,
      ...over,
    });
    const bar = (c: Candidate) => goldBars(c, 1.5)[0] ?? { a: q(0, 0), b: q(0, 0) };
    const piecesOn = (over: Partial<LineIn>) => {
      const cands = candidatesOf([line(over)], points, () => 6);
      const [c] = cands;
      if (c === undefined) throw new Error('no candidate');
      const { a, b } = bar(c);
      return [
        geometry({ subs: [sub(q(10, 0), q(16, 0))] }, cands).stray,
        geometry({ disks: [disk(q(4, 0))] }, cands).stray,
        geometry({ subs: [sub(a, b)] }, cands).stray,
      ];
    };
    expect(piecesOn({})).toEqual([1, 1, 1]);
    expect(piecesOn({ kind: 'implementation' })).toEqual([0, 1, 1]);
    expect(piecesOn({ kind: 'supporting' })).toEqual([1, 0, 1]);
    expect(piecesOn({ superseded: true })).toEqual([1, 1, 0]);
    // A path and its stroke's ends 0.8e−6 px apart across a boundary of the ends' rounded lookup, on either axis.
    for (const [dx, dy] of [
      [4e-7, 0],
      [-4e-7, 0],
      [0, 4e-7],
      [0, -4e-7],
    ] as const) {
      const c = between(q(0.0005 + dx, 0.0005 + dy), q(106.0005 + dx, 0.0005 + dy));
      const whole = sub(q(0.0005 - dx, 0.0005 - dy), q(100.0005 - dx, 0.0005 - dy));
      expect(geometry({ subs: [whole] }, [c]).stray, `${String(dx)}, ${String(dy)}`).toBe(0);
    }
    // P out to (0, 25) and back, drawn whole and measured.
    const retrace = between(q(0, 0), q(6, 0), 25, IMP);
    expect(retrace.p.c).not.toBeNull();
    const drawn = classify(
      { subs: [sub(retrace.p.a, retrace.p.b, retrace.p.c)], polys: [], disks: [] },
      [retrace],
    );
    expect([drawn.stray.length, [...drawn.bundles.values()].map((b) => b.ink.length)]).toEqual([
      0,
      [1],
    ]);
    const imp = lineFrom(q(0, 0), 0, 100, 's', IMP);
    const dashed = (dash: number[]) =>
      geometry({ subs: [sub(q(10, 0), q(16, 0), null, dash)] }, [imp]);
    expect(dashed([0, 0])).toEqual(held(10));
    expect(dashed([3, 3]).stray).toBe(1);
  });

  it("B26 (P4) a disk a hair past the tip or inside either end keeps its place, one off a level line does not; a chord drawn for a bent run, a run that overshoots its own end and one that turns short of the retrace's turn are strays", () => {
    const level = (length: number, at: Point) =>
      geometry({ disks: [disk(at)] }, [lineFrom(q(0, 0), 0, length, 's')]);
    expect(level(24, q(24 + 5e-7, 0))).toEqual(held(24));
    expect(level(4000, q(2e-6, 0))).toEqual(held(0.000002));
    expect(level(4000, q(4000 - 2e-6, 0)).stray).toBe(0);
    expect(level(100, q(4, 2)).stray).toBe(1);
    // P from (0, 0) to (100, 0) through its control (50, 10): its first six px of arc drawn as their chord.
    const bent = candidateOf('s', 'st', q(0, 0), q(106, 0), 6, 5, IMP) as Candidate;
    expect(bent.p.c?.x).toBeCloseTo(50, 9);
    expect(bent.p.c?.y).toBeCloseTo(10, 9);
    const end = pointAt(bent.p, atLength(bent.p, 6));
    const own = blossom({ ...bent.p, c: bent.p.c ?? q(NaN, NaN) }, 0, atLength(bent.p, 6));
    expect(geometry({ subs: [sub(q(0, 0), end, own)] }, [bent])).toEqual(held(0));
    expect(geometry({ subs: [sub(q(0, 0), end)] }, [bent]).stray).toBe(1);
    const imp = lineFrom(q(0, 0), 0, 100, 's', IMP);
    expect(geometry({ subs: [sub(q(10, 0), q(16, 0), q(19, 0))] }, [imp]).stray).toBe(1);
    // P(t) = 100 t (1 − t) down the y axis turns at y = 25: a straight stroke from 20 to 24 is no run [20, 26].
    const retrace = between(q(0, 0), q(6, 0), 25, IMP);
    expect(geometry({ subs: [sub(q(0, 20), q(0, 24))] }, [retrace]).stray).toBe(1);
  });

  it('Z17 (P5) a dot at s = 0 or a shared one 0.01 off serves a 2 px supporting line; a shared piece that paints nothing covers no solid line; a bar painted to 0.01 of either end, or one forward end 0.01 off, passes', () => {
    const wide: Rect = { left: -10, right: 100, top: -10, bottom: 100 };
    const two = { cand: lineFrom(q(0, 0), 0, 2, 's'), ink: [], bars: [], heads: [], order: 0 };
    const dot = (s: number): PathInk => ({
      s0: s,
      s1: s,
      cap: 'disk',
      r: 0.75,
      width: 1.5,
      colour: EDGE,
      order: 0,
    });
    const why = (b: Bundle, kind: string, shared: PathInk[][] = []) =>
      patternFault(b, kind, 1.5, wide, shared).why;
    expect(why({ ...two, ink: [dot(0)] }, 'supporting')).toBeNull();
    expect(patternFault(two, 'supporting', 1.5, wide, [[dot(0.01)]])).toEqual({
      why: null,
      needs: [[0]],
    });
    expect(why(two, 'recommendation', [[]])).toBe(
      'unpainted [0.000, 2.000] of a solid line [0, 2.000]',
    );
    // One gold bar's start and the other's end on y = 0, where 0.01 px off is exact.
    const rise = 4 * Math.sin(Math.PI / 3);
    const c = candidateOf('s', 'st', q(0, rise), q(6, rise), 6, 0) as Candidate;
    const [f, g] = goldBars(c, 1.5);
    if (!f || !g) throw new Error('no gold bars');
    const bar = (a: Point, b: Point, from = 0, to = 8): Bar => ({
      a,
      b,
      ink: [{ from, to, cap: 'butt' }],
      corners: null,
      width: 1.5,
      colour: EDGE,
      order: 0,
    });
    const strike = (bars: Bar[]) =>
      strikeFault({ cand: c, ink: [], bars, heads: [], order: 0 }, true, 1.5);
    expect(strike([bar(f.a, f.b, 0.01, 8), bar(g.a, g.b, 0, 7.99)])).toBeNull();
    expect(
      strike([bar({ ...f.a, y: f.a.y + 0.01 }, f.b), bar(g.a, { ...g.b, y: g.b.y + 0.01 })]),
    ).toBeNull();
  });

  describe('R6 (O1) a path or head the canvas shows is missing unless drawn', () => {
    const call = (name: string, args: number[] = [], over: Partial<State> = {}): Call => ({
      name,
      args,
      state: { ...state, ...over },
    });
    const ring = (c: Point, r: number, fill: string) => [
      call('beginPath'),
      call('arc', [c.x, c.y, r, 0, 2 * Math.PI]),
      call('fill', [], { fill }),
    ];
    const node = (id: string, p: Point) => ({ id, ...p, W: 10, H: 10, label: [], reveal: 2 });
    /** The R6 errors of a frame holding `ops` and the nodes' dots. */
    const r6 = (
      ns: Record<string, Point>,
      lines: [string, string, Kind][],
      size: { width: number; height: number },
      ops: Call[],
    ) => {
      const nodes = Object.entries(ns).map(([id, p]) => node(id, p));
      const shown = nodes.filter(
        (n) => n.x + 5 >= 0 && n.y + 5 >= 0 && n.x - 5 <= size.width && n.y - 5 <= size.height,
      );
      return (
        grade({
          calls: [
            call('setTransform'),
            call('fillRect', [0, 0, size.width, size.height]),
            ...ops,
            ...shown.flatMap((n) => ring(n, 5, DOT)),
          ],
          nodes,
          lines: lines.map(([source, target, kind], k) => ({
            id: `l${String(k)}`,
            source,
            target,
            kind,
            superseded: false,
          })),
          subject: null,
          blocks: [],
          camera: { zoom: 1, pan: { x: 0, y: 0 }, minZoom: 0.1, maxZoom: 1 },
          ...size,
          dpr: 1,
          font: 'f',
          colours: {
            '--graph-edge': EDGE,
            '--graph-highlight': HL,
            ...Object.fromEntries(nodes.map((v) => [v.id, DOT])),
          },
          ink: {},
          at: 'case',
        }).errors['R6'] ?? []
      );
    };

    it('O2 a head across any edge of the canvas is owed; one wholly past it is not', () => {
      const shaft = (a: Point, b: Point) => {
        const c = between(a, b);
        return [
          call('beginPath'),
          call('moveTo', [c.p.a.x, c.p.a.y]),
          call('lineTo', [c.p.b.x, c.p.b.y]),
          call('stroke'),
        ];
      };
      const size = { width: 100, height: 100 };
      const one = (a: Point, b: Point) =>
        r6({ a, b }, [['a', 'b', 'recommendation']], size, shaft(a, b));
      for (const [a, b] of [
        [q(10, 50), q(109, 50)],
        [q(90, 50), q(-9, 50)],
        [q(50, 10), q(50, 109)],
        [q(50, 90), q(50, -9)],
      ] as const)
        expect(one(a, b), JSON.stringify(b)).toEqual([
          expect.stringContaining('arrowhead missing'),
        ]);
      expect(one(q(10, 50), q(120, 50))).toEqual([]);
    });

    it('O3 lines sharing a stretch owe every piece of it the canvas shows, a run as well as a disk, and the head it shows', () => {
      const [s, near, far] = [q(0, 40), q(106, 40), q(146, 40)];
      const dots = (...at: number[]) => at.flatMap((x) => ring(q(x, 40), 0.75, EDGE));
      const pair = (width: number, ops: Call[]) =>
        r6(
          { s, near, far },
          [
            ['s', 'near', 'supporting'],
            ['s', 'far', 'supporting'],
          ],
          { width, height: 80 },
          ops,
        );
      expect(pair(11, dots(0, 4, 8))).toEqual([]);
      expect(pair(11, dots(0)).length).toBeGreaterThan(0);
      expect(pair(1, dots(0.01))).toEqual([]);
      // Two kinds one way: both paths start with a disk's or a run's place, the disk alone supplies no run [0, 6].
      const mixed = r6(
        { s, near },
        [
          ['s', 'near', 'supporting'],
          ['s', 'near', 'implementation'],
        ],
        { width: 1, height: 80 },
        dots(0),
      );
      expect(mixed.length).toBeGreaterThan(0);
      // The canvas corner cuts a → b at s = 16 on both its bends and c → d, which crosses the upper one there at its own
      // s = 200. One disk at that crossing is a dot of either: it is no run [10, 16], though it ends at the same s.
      const k = Math.SQRT1_2;
      const lift = 20 * 0.016 * 0.984 * k;
      const at = (u: number, v = 0) => q(1 + v + k * u, 1 + v - k * u);
      const corner = r6(
        { a: at(-16), b: at(990), c: at(-200, lift), d: at(200, lift) },
        [
          ['a', 'b', 'supporting'],
          ['a', 'b', 'implementation'],
          ['c', 'd', 'supporting'],
        ],
        { width: 288, height: 320 },
        ring(at(0, lift), 0.75, EDGE),
      );
      expect(corner).toEqual([expect.stringContaining('a/b: missing path')]);
      // Every disk the canvas shows, the nearer line's head across its right edge left out.
      const all = dots(...Array.from({ length: 26 }, (_, k) => 4 * k));
      expect(pair(100, all).length).toBeGreaterThan(0);
    });
  });
});
