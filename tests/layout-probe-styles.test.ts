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
import { dashInk, ringDisk } from '../tools/layout-probe/pieces.ts';
import type { Call, State } from '../tools/layout-probe/observe.ts';
import { grade, type Line } from '../tools/layout-probe/oracle.ts';
import { gradePixels } from '../tools/layout-probe/pixels.ts';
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
  it('G3 a 0.75 px disk filled on a centreline is refused (R3)', () => {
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
    expect(Object.keys(geometry(calls))).toContain('R3');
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
});
