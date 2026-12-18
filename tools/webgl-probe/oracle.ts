import type { NetworkScene } from '../../src/network/asset.ts';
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
export const triangle = (id: string, corners: readonly [Point, Point, Point]): Shape => ({
  kind: 'head',
  id,
  token: EDGE,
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
export function straight(id: string, a: Point, b: Point): Shape {
  const u = unit(minus(b, a));
  const n = perpendicular(u);
  const length = norm(minus(b, a));
  return {
    kind: 'shaft',
    id,
    token: EDGE,
    bounds: box([a, b], HALF),
    distance(p) {
      const x = dot(minus(p, a), u);
      const side = Math.abs(dot(minus(p, a), n)) - HALF;
      const cap = Math.max(-x, x - length);
      return Math.hypot(Math.max(cap, 0), Math.max(side, 0)) + Math.min(0, Math.max(cap, side));
    },
  };
}

// Distance to the closest centreline point: roots of (Q(t)-p)·Q'(t), partitioned
// at the cubic's derivative roots. Cap distances handle endpoint clipping separately.
export function quadratic(id: string, a: Point, c: Point, b: Point): Shape {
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
  const normal = (d: Point): Point => scale(perpendicular(unit(d)), HALF);
  const na = normal(minus(c, a));
  const nb = normal(minus(b, c));
  return {
    kind: 'shaft',
    id,
    token: EDGE,
    bounds: box([a, b, c], HALF),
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
        interior ||= t > 0 && t < 1 && d < HALF;
      }
      const caps = Math.min(
        segment(p, minus(a, na), plus(a, na)),
        segment(p, minus(b, nb), plus(b, nb)),
      );
      return Math.min(Math.abs(nearest - HALF), caps) * (interior ? -1 : 1);
    },
  };
}

const radiusOf = (id: string): number =>
  ((ANCHORS as readonly string[]).includes(id) ? METRICS.anchorDot : METRICS.dot) / 2;

export function picture(
  scene: NetworkScene,
  nodes: readonly (readonly [string, number, number])[],
  ids: readonly string[],
  frame: Frame,
  subject: string | null = null,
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
  const strokes: Shape[] = [];
  const heads: Shape[] = [];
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
      if (offset !== 0) strokes.push(quadratic(id, a, control, end));
      else if (norm(minus(end, a)) > 0) strokes.push(straight(id, a, end));
      const tangent = offset === 0 ? heading : unit(minus(end, control));
      const base = minus(end, scale(tangent, 7));
      const side = scale(perpendicular(tangent), 3);
      heads.push(triangle(id, [end, plus(base, side), minus(base, side)]));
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
  return { shapes: [...strokes, ...heads, ...[...groups.values()].flat()], labels, fans };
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
