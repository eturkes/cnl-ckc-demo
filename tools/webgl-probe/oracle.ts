import type { NetworkLine, NetworkScene } from '../../src/network/asset.ts';
import { ANCHORS, METRICS, type Frame } from '../../src/network/geometry.ts';

export type Point = readonly [x: number, y: number];
export type Colour = readonly [number, number, number, number];
export type Palette = Readonly<Record<string, Colour>>;
export type Shape = {
  kind: 'shaft' | 'head' | 'dot';
  id: string;
  token: string;
  /** Cutoff bounds, before the 1-device-pixel exclusion band. */
  bounds: readonly [Point, Point];
  /** Signed distance to the contour, or a conservative lower magnitude bound. */
  distance: (p: Point) => number;
};
export type Label = { id: string; bounds: readonly [Point, Point] };
export type Image = { width: number; height: number; data: ArrayLike<number> };
export type Geometry = {
  shapes: Shape[];
  labels: Label[];
  fans: { id: string; mid: Point; head: Point }[];
};
export type Class = 'background' | 'shaft' | 'head' | 'dot' | 'overlap';
export const CLASSES: readonly Class[] = ['background', 'shaft', 'head', 'dot', 'overlap'];
export const BG = '--surface-sunken';
export const EDGE = '--graph-edge';
export const HIGHLIGHT = '--graph-highlight';
export const TEXT = '--text';
const plus = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]];
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const scale = (a: Point, k: number): Point => [a[0] * k, a[1] * k];
const dot = (a: Point, b: Point): number => a[0] * b[0] + a[1] * b[1];
const norm = (a: Point): number => Math.hypot(...a);
const perpendicular = ([x, y]: Point): Point => [-y, x];
const unit = (p: Point): Point => scale(p, 1 / norm(p));
const mix = (a: Point, b: Point, t: number): Point => plus(scale(a, 1 - t), scale(b, t));
const box = (ps: readonly Point[], grow = 0): [Point, Point] => [
  [Math.min(...ps.map((p) => p[0])) - grow, Math.min(...ps.map((p) => p[1])) - grow],
  [Math.max(...ps.map((p) => p[0])) + grow, Math.max(...ps.map((p) => p[1])) + grow],
];
export const within = (
  [x, y]: Point,
  [[l, t], [r, b]]: readonly [Point, Point],
  pad = 0,
): boolean => x >= l - pad && x <= r + pad && y >= t - pad && y <= b + pad;
const segment = (p: Point, a: Point, b: Point): number => {
  const v = minus(b, a);
  return norm(minus(p, mix(a, b, Math.max(0, Math.min(1, dot(minus(p, a), v) / dot(v, v))))));
};
export const circle = (id: string, token: string, centre: Point, radius: number): Shape => ({
  kind: 'dot',
  id,
  token,
  bounds: box([centre], radius),
  distance: (p) => norm(minus(p, centre)) - radius,
});
export const triangle = (
  id: string,
  corners: readonly [Point, Point, Point],
  token = EDGE,
): Shape => ({
  kind: 'head',
  id,
  token,
  bounds: box(corners),
  distance(p) {
    const [a, b, c] = corners;
    const sides = [
      [a, b],
      [b, c],
      [c, a],
    ] as const;
    const position = sides.map(([u, v]) => dot(perpendicular(minus(v, u)), minus(p, u)));
    const inside = position.every((s) => s >= 0) || position.every((s) => s <= 0);
    return Math.min(...sides.map(([u, v]) => segment(p, u, v))) * (inside ? -1 : 1);
  },
});
const HALF = 0.75;
export function straight(id: string, a: Point, b: Point, half = HALF, token = EDGE): Shape {
  const u = unit(minus(b, a));
  const n = perpendicular(u);
  const length = norm(minus(b, a));
  return {
    kind: 'shaft',
    id,
    token,
    bounds: box([a, b], half),
    distance(p) {
      const x = dot(minus(p, a), u);
      const side = Math.abs(dot(minus(p, a), n)) - half;
      const cap = Math.max(-x, x - length);
      return Math.hypot(Math.max(cap, 0), Math.max(side, 0)) + Math.min(0, Math.max(cap, side));
    },
  };
}

// Distance to the closest centreline point: roots of (Q(t)-p)·Q'(t), partitioned
// at the cubic's derivative roots. Cap distances handle endpoint clipping separately.
export function quadratic(
  id: string,
  a: Point,
  c: Point,
  b: Point,
  half = HALF,
  token = EDGE,
): Shape {
  const j = plus(minus(a, scale(c, 2)), b);
  const k = scale(minus(c, a), 2);
  const f3 = 2 * dot(j, j);
  const f2 = 3 * dot(j, k);
  const cuts = (f1: number): number[] => {
    const delta = (2 * f2) ** 2 - 12 * f3 * f1;
    const turns =
      delta < 0 ? [] : [-Math.sqrt(delta), Math.sqrt(delta)].map((s) => (-2 * f2 + s) / (6 * f3));
    return [0, ...turns.filter((t) => t > 0 && t < 1), 1];
  };
  const normal = (d: Point): Point => scale(perpendicular(unit(d)), half);
  const na = normal(minus(c, a));
  const nb = normal(minus(b, c));
  return {
    kind: 'shaft',
    id,
    token,
    bounds: box([a, b, c], half),
    distance(p) {
      const m = minus(a, p);
      const f0 = dot(m, k);
      const f1 = dot(k, k) + 2 * dot(m, j);
      const f = (t: number): number => ((f3 * t + f2) * t + f1) * t + f0;
      const at = cuts(f1);
      let interior = false;
      let nearest = Math.min(norm(m), norm(minus(b, p)));
      for (let i = 1; i < at.length; i++) {
        let l = at[i - 1] as number;
        let r = at[i] as number;
        const fl = f(l);
        const fr = f(r);
        if (fl * fr > 0) continue;
        const sign = fl < 0;
        for (let n = 0; n < 42; n++) {
          const t = (l + r) / 2;
          if (f(t) < 0 === sign && fl !== 0) l = t;
          else r = t;
        }
        const t = fl === 0 ? (at[i - 1] as number) : fr === 0 ? (at[i] as number) : (l + r) / 2;
        const d = norm(plus(m, plus(scale(k, t), scale(j, t * t))));
        nearest = Math.min(nearest, d);
        interior ||= t > 0 && t < 1 && d < half;
      }
      const caps = Math.min(
        segment(p, minus(a, na), plus(a, na)),
        segment(p, minus(b, nb), plus(b, nb)),
      );
      return Math.min(Math.abs(nearest - half), caps) * (interior ? -1 : 1);
    },
  };
}

/** Chords a curve's arc length is read off: under 1e-5 px of it on a fixture's or a phone view's line. */
const CHORDS = 2048;
/**
 * Y1–Y2's ink of one line: its shaft in its document kind's pattern, laid from the source by arc length, and the two
 * bars of a superseded one. Every piece reads as `shaft`.
 */
export function styledStroke(
  id: string,
  a: Point,
  c: Point | null,
  b: Point,
  line: Pick<NetworkLine, 'kind' | 'superseded'>,
  half = HALF,
  token = EDGE,
): Shape[] {
  const at = (t: number): Point => (c === null ? mix(a, b, t) : mix(mix(a, c, t), mix(c, b, t), t));
  const lengths = [0];
  for (let k = 1; k <= CHORDS; k++)
    lengths.push((lengths[k - 1] ?? 0) + norm(minus(at(k / CHORDS), at((k - 1) / CHORDS))));
  const total = lengths[CHORDS] ?? 0;
  const parameter = (s: number): number => {
    const k = Math.max(
      1,
      lengths.findIndex((l) => l >= s),
    );
    const from = lengths[k - 1] ?? 0;
    const to = lengths[k] ?? total;
    return (k - 1 + (to > from ? (s - from) / (to - from) : 0)) / CHORDS;
  };
  const stretch = (s0: number, s1: number): Shape => {
    const [t0, t1] = [parameter(s0), parameter(s1)];
    if (c === null) return straight(id, at(t0), at(t1), half, token);
    const control = mix(mix(a, c, t0), mix(c, b, t0), t1);
    return quadratic(id, at(t0), control, at(t1), half, token);
  };
  const out: Shape[] = [];
  if (total > 0) {
    if (line.kind === 'recommendation')
      out.push(c === null ? straight(id, a, b, half, token) : quadratic(id, a, c, b, half, token));
    else if (line.kind === 'implementation')
      for (let s = 0; s < total; s += 10) out.push(stretch(s, Math.min(s + 6, total)));
    else
      for (let s = 0; s <= total; s += 4)
        out.push({ ...circle(id, token, at(parameter(s)), half), kind: 'shaft' });
    if (line.superseded) {
      const m = parameter(total / 2);
      const axis = unit(c === null ? minus(b, a) : minus(mix(c, b, m), mix(a, c, m)));
      for (const turn of [Math.PI / 3, -Math.PI / 3]) {
        const reach = scale(
          plus(scale(axis, Math.cos(turn)), scale(perpendicular(axis), Math.sin(turn))),
          4,
        );
        out.push(straight(id, minus(at(m), reach), plus(at(m), reach), half, token));
      }
    }
  }
  return out;
}

const radiusOf = (id: string): number =>
  ((ANCHORS as readonly string[]).includes(id) ? METRICS.anchorDot : METRICS.dot) / 2;

export function picture(
  scene: NetworkScene,
  nodes: readonly (readonly [string, number, number])[],
  ids: readonly string[],
  frame: Frame,
  subject: string | null = null,
  lit: ReadonlySet<string> = new Set(),
): Geometry {
  const points = new Map(
    nodes.map(([id, x, y]): [string, Point] => [
      id,
      [x * frame.zoom + frame.pan.x, y * frame.zoom + frame.pan.y],
    ]),
  );
  const byId = new Map(scene.network.lines.map((l) => [l.id, l]));
  const pairs = new Map<string, string[]>();
  for (const id of ids) {
    const line = byId.get(id);
    if (!line) throw new Error('oracle line missing: ' + id);
    const key = JSON.stringify([line.source, line.target].sort());
    const members = pairs.get(key) ?? [];
    members.push(id);
    pairs.set(key, members);
  }
  // Y3: the lit lines over the others, each group its strokes, then its heads.
  const groupsOfLines = [false, true].map(() => ({ strokes: [] as Shape[], heads: [] as Shape[] }));
  const fans: Geometry['fans'] = [];
  for (const members of pairs.values())
    for (const [index, id] of members.entries()) {
      const line = byId.get(id);
      if (!line) throw new Error('oracle line missing: ' + id);
      const a = points.get(line.source);
      const target = points.get(line.target);
      if (!a || !target) throw new Error('oracle endpoint missing: ' + id);
      if (norm(minus(target, a)) === 0) continue;
      const heading = unit(minus(target, a));
      const end = minus(target, scale(heading, radiusOf(line.target) + 1));
      // Canonical pair orientation is lexical; fixtures keep layout in this order. For page samples
      // CSS bounds only, use layout order as the public node-index order in the contract.
      const order =
        scene.layout.nodes.findIndex((n) => n.id === line.source) -
        scene.layout.nodes.findIndex((n) => n.id === line.target);
      const offset = (index - (members.length - 1) / 2) * 10 * (order < 0 ? 1 : -1);
      const mid = mix(a, end, 0.5);
      const displacement = scale(perpendicular(heading), offset);
      const control = plus(mid, scale(displacement, 2));
      const bright = lit.has(id);
      const group = groupsOfLines[bright ? 1 : 0];
      if (!group) throw new Error('no line group');
      const token = bright ? HIGHLIGHT : EDGE;
      group.strokes.push(
        ...styledStroke(
          id,
          a,
          offset === 0 ? null : control,
          end,
          line,
          bright ? 1.25 : HALF,
          token,
        ),
      );
      const tangent = offset === 0 ? heading : unit(minus(end, control));
      const base = minus(end, scale(tangent, 7));
      const side = scale(perpendicular(tangent), 3);
      group.heads.push(triangle(id, [end, plus(base, side), minus(base, side)], token));
      fans.push({ id, mid: plus(mid, displacement), head: mix(end, base, 2 / 3) });
    }
  const filled = new Set(
    scene.network.classes.filter((entry) => entry.filled).map((entry) => entry.id),
  );
  const classes = new Map(scene.network.concepts.map((entry) => [entry.id, entry.class]));
  const groups = new Map<string, Shape[]>();
  const labels: Label[] = [];
  for (const node of scene.layout.nodes) {
    const cls = classes.get(node.id);
    const token = '--concept-' + (typeof cls === 'string' && filled.has(cls) ? cls : 'other');
    const group = groups.get(token) ?? [];
    groups.set(token, group);
    const point = points.get(node.id);
    if (!point) continue;
    const radius = radiusOf(node.id);
    group.push(circle(node.id, token, point, radius));
    const labelTop = point[1] + METRICS.radius + METRICS.labelGap;
    labels.push({
      id: node.id,
      bounds: [
        [point[0] - node.W / 2, labelTop],
        [point[0] + node.W / 2, labelTop + node.H],
      ],
    });
    const block =
      node.id === subject ? scene.layout.blocks.find((b) => b.id === subject) : undefined;
    if (block) {
      const top = labelTop + node.H + METRICS.labelGap;
      labels.push({
        id: node.id + '/block',
        bounds: [
          [point[0] - block.W / 2, top],
          [point[0] + block.W / 2, top + block.H],
        ],
      });
    }
  }
  const lines = groupsOfLines.flatMap(({ strokes, heads }) => [...strokes, ...heads]);
  return { shapes: [...lines, ...[...groups.values()].flat()], labels, fans };
}

export function goldAt(
  shapes: readonly Shape[],
  p: Point,
  band: number,
  exclusive = false,
): { kind: Class; token: string } | null {
  let kind: Class = 'background';
  let token = BG;
  let members = 0;
  const dotFills = new Set<string>();
  for (const shape of shapes) {
    if (!within(p, shape.bounds, band)) continue;
    const d = shape.distance(p);
    if (Math.abs(d) <= band + 1e-8) return null;
    if (d < 0) {
      members++;
      if (shape.kind === 'dot') dotFills.add(shape.token);
      kind = dotFills.size > 1 ? 'overlap' : shape.kind;
      token = shape.token;
    }
  }
  return exclusive && members !== 1 ? null : { kind, token };
}
const classes = (): Record<Class, number> => ({
  background: 0,
  shaft: 0,
  head: 0,
  dot: 0,
  overlap: 0,
});
export const rgbaAt = ({ width, data }: Image, x: number, y: number): Colour => {
  const i = (y * width + x) * 4;
  return [data[i] ?? -1, data[i + 1] ?? -1, data[i + 2] ?? -1, data[i + 3] ?? -1];
};
export const near = (pixel: Colour, colour: Colour): boolean =>
  pixel.every((v, i) => Math.abs(v - (colour[i] ?? Infinity)) <= 1);
export function gradePixels(
  image: Image,
  shapes: readonly Shape[],
  dpr: number,
  palette: Palette,
  required: readonly Class[] = CLASSES,
  positivesOnly = false,
): string[] {
  const seen = classes();
  const missed = classes();
  const first = new Map<Class, string>();
  for (let y = 0; y < image.height; y++) {
    const cy = (y + 0.5) / dpr;
    const band = 1 / dpr;
    const row = shapes.filter(({ bounds: [a, b] }) => cy >= a[1] - band && cy <= b[1] + band);
    for (let x = 0; x < image.width; x++) {
      const gold = goldAt(row, [(x + 0.5) / dpr, cy], band, positivesOnly);
      if (!gold || (positivesOnly && !required.includes(gold.kind))) continue;
      seen[gold.kind]++;
      const colour = palette[gold.token];
      if (colour === undefined) throw new Error('oracle colour missing: ' + gold.token);
      const actual = rgbaAt(image, x, y);
      if (near(actual, colour)) continue;
      missed[gold.kind]++;
      if (!first.has(gold.kind))
        first.set(gold.kind, x + ',' + y + ': ' + actual.join('/') + ' ≠ ' + colour.join('/'));
    }
  }
  return CLASSES.flatMap((key) =>
    missed[key] > 0
      ? [
          key +
            ': ' +
            String(missed[key]) +
            '/' +
            String(seen[key]) +
            ' pixels; first ' +
            (first.get(key) ?? ''),
        ]
      : required.includes(key) && seen[key] === 0
        ? [key + ': VACUOUS']
        : [],
  );
}
export function gradeLabels(
  image: Image,
  labels: readonly Label[],
  dpr: number,
  ink: Colour,
  positivesOnly = false,
): string[] {
  const painted = new Set<string>();
  let leaked = 0;
  const visible = labels.filter(
    ({ bounds: [a, b] }) =>
      a[0] >= 0 && a[1] >= 0 && b[0] <= image.width / dpr && b[1] <= image.height / dpr,
  );
  for (let y = 0; y < image.height; y++) {
    const cy = (y + 0.5) / dpr;
    const row = labels.filter(({ bounds: [a, b] }) => cy >= a[1] && cy <= b[1]);
    for (let x = 0; x < image.width; x++) {
      const rgba = rgbaAt(image, x, y);
      if (!rgba[3]) continue;
      const p: Point = [(x + 0.5) / dpr, cy];
      const boxes = row.filter(({ bounds }) => within(p, bounds));
      if (boxes.length === 0) leaked++;
      if (near(rgba, ink) && boxes.length === 1 && boxes[0] !== undefined) painted.add(boxes[0].id);
    }
  }
  return [
    ...(visible.length === 0 ? ['labels: VACUOUS (no complete box)'] : []),
    ...visible.filter(({ id }) => !painted.has(id)).map(({ id }) => 'labels: no ink in ' + id),
    ...(leaked && !positivesOnly
      ? ['labels: ' + String(leaked) + ' alpha pixels outside the boxes']
      : []),
  ];
}
export function controlFault(
  clean: readonly string[],
  planted: readonly string[],
  expected: readonly string[],
  applied: boolean,
): string | null {
  const names = new Set(planted.map((r) => r.split(':', 1)[0] ?? ''));
  if (clean.length !== 0) return 'clean: ' + clean.join('; ');
  if (!applied) return 'plant not observed';
  if (planted.some((r) => r.includes('VACUOUS'))) return 'vacuous: ' + planted.join('; ');
  if (names.size !== expected.length || !expected.every((name) => names.has(name)))
    return 'expected ' + expected.join(', ') + ', got ' + planted.join('; ');
  return null;
}
