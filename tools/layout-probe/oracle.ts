import type { Call, State } from './observe.js';
import { canCullAll } from './path.js';
import {
  candidatesOf,
  classify,
  LINE_DISK_MAX,
  pairKey,
  slots,
  type Bundle,
  type Candidate,
  type Classified,
  type Disk,
  type LineIn,
  type Poly,
  type Sub,
} from './bundles.js';
import { gradeStyles } from './styles.js';
import { arcLength } from '../layout-budget/styles.mjs';
import { normalizePath, type Segment } from './shape.js';
import { predicateFailure } from './failure.mjs';

export interface Point {
  x: number;
  y: number;
}
export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export interface NodeModel extends Point {
  id: string;
  W: number;
  H: number;
  label: readonly string[];
  reveal: number;
}
export interface Block {
  id: string;
  W: number;
  H: number;
  readings: readonly (readonly string[])[];
}
export type Line = LineIn;
/** k3st Y3–Y4 state a frame is graded under: the lit ids, and the view's lines the kinds filter hides. */
export interface StyleState {
  lit: readonly string[] | null;
  hidden: readonly LineIn[];
}
export interface Camera {
  zoom: number;
  pan: Point;
  minZoom: number;
  maxZoom: number;
}
export type Ink = Record<string, { top: number; bottom: number }>;
export interface Result {
  errors: Record<string, string[]>;
  counts: Record<string, number>;
}
export interface Unit {
  id: string;
  part: 'label' | 'block';
  index: number;
  text: string;
  x: number;
  y: number;
  region: Rect;
}
export interface TextReading {
  unit: Unit;
  ink: Rect;
  kind: string;
}
export const TOL = 1e-6;
export const near = (a: number, b: number) => Number.isFinite(a) && Math.abs(a - b) <= TOL;
export const inside = (a: Rect, b: Rect) =>
  b.left >= a.left - TOL &&
  b.right <= a.right + TOL &&
  b.top >= a.top - TOL &&
  b.bottom <= a.bottom + TOL;
export const meets = (a: Rect, b: Rect) =>
  a.left <= b.right && b.left <= a.right && a.top <= b.bottom && b.top <= a.bottom;
const boundsOf = (ps: readonly Point[]): Rect => ({
  left: Math.min(...ps.map((p) => p.x)),
  right: Math.max(...ps.map((p) => p.x)),
  top: Math.min(...ps.map((p) => p.y)),
  bottom: Math.max(...ps.map((p) => p.y)),
});
export const point = (n: Point, camera: Camera) => ({
  x: n.x * camera.zoom + camera.pan.x,
  y: n.y * camera.zoom + camera.pan.y,
});
export const labelRegion = (n: NodeModel, p: Point): Rect => ({
  left: p.x - n.W / 2,
  right: p.x + n.W / 2,
  top: p.y + 13,
  bottom: p.y + 13 + n.H,
});
export const blockRegion = (n: NodeModel, b: Block, p: Point): Rect => ({
  left: p.x - b.W / 2,
  right: p.x + b.W / 2,
  top: p.y + 13 + n.H + 4,
  bottom: p.y + 13 + n.H + 4 + b.H,
});
const radius = (id: string) =>
  ['acute-pain', 'subacute-pain', 'chronic-pain'].includes(id) ? 9 : 5;
const key = (p: Point) => `${p.x.toFixed(3)}:${p.y.toFixed(3)}`;
const transform = (s: State, p: Point, dpr: number): Point => {
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = s.transform;
  return { x: (a * p.x + c * p.y + e) / dpr, y: (b * p.x + d * p.y + f) / dpr };
};
const rectTransform = (s: State, r: Rect, dpr: number): Rect => {
  const ps = [
    { x: r.left, y: r.top },
    { x: r.right, y: r.top },
    { x: r.left, y: r.bottom },
    { x: r.right, y: r.bottom },
  ].map((p) => transform(s, p, dpr));
  return {
    left: Math.min(...ps.map((p) => p.x)),
    right: Math.max(...ps.map((p) => p.x)),
    top: Math.min(...ps.map((p) => p.y)),
    bottom: Math.max(...ps.map((p) => p.y)),
  };
};
export const unitsOf = (
  nodes: readonly NodeModel[],
  subject: string | null,
  blocks: readonly Block[],
  camera: Camera,
): Unit[] =>
  nodes.flatMap((n) => {
    const p = point(n, camera);
    const label = labelRegion(n, p);
    const units: Unit[] = n.label.map((text, index) => ({
      id: n.id,
      part: 'label',
      index,
      text,
      x: p.x,
      y: p.y + 26 + index * 15.6,
      region: label,
    }));
    const b = n.id === subject ? blocks.find((b) => b.id === n.id) : undefined;
    if (b)
      units.push(
        ...b.readings.flat().map((text, index) => ({
          id: n.id,
          part: 'block' as const,
          index,
          text,
          x: p.x,
          y: p.y + 26 + n.H + 4 + index * 15.6,
          region: blockRegion(n, b, p),
        })),
      );
    return units;
  });

export const grade = (input: {
  calls: Call[];
  nodes: readonly NodeModel[];
  lines: readonly Line[];
  subject: string | null;
  blocks: readonly Block[];
  camera: Camera;
  width: number;
  height: number;
  dpr: number;
  font: string;
  colours: Record<string, string>;
  ink: Ink;
  at: string;
  overlap?: boolean;
  failFast?: boolean;
  /** k3st: grade Y1–Y4 beside R1–R6; without it the lines read as R3 + R6 alone. */
  styles?: StyleState;
}): Result & {
  texts: TextReading[];
  dots: Map<string, Point>;
  classified: Classified;
  firstDot: number;
  matched: Map<Bundle, LineIn>;
} => {
  const {
    calls,
    nodes,
    lines,
    subject,
    blocks,
    camera,
    width,
    height,
    dpr,
    font,
    colours,
    ink,
    at,
  } = input;
  const result: Result = { errors: {}, counts: { frames: 1 } };
  const req = (ok: boolean, rule: string, detail: string) => {
    if (!ok) {
      if (input.failFast) throw predicateFailure(rule, `${at}/${detail}`);
      const row = (result.errors[rule] ??= []);
      if (row.length < 3) row.push(`${at}/${detail}`);
    }
  };
  const add = (name: string, n = 1) => {
    result.counts[name] = (result.counts[name] ?? 0) + n;
  };
  const screen = { left: 0, top: 0, right: width, bottom: height };
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const proposals = nodes.map((n) => ({ n, p: point(n, camera) }));
  const proposalMap = new Map(proposals.map((p) => [p.n.id, p]));
  const buckets = new Map<string, typeof proposals>();
  for (const p of proposals) {
    const group = buckets.get(key(p.p)) ?? [];
    group.push(p);
    buckets.set(key(p.p), group);
  }
  const matchPoint = (p: Point) => {
    const local = (buckets.get(key(p)) ?? []).filter((q) => near(q.p.x, p.x) && near(q.p.y, p.y));
    return local.length ? local : proposals.filter((q) => near(q.p.x, p.x) && near(q.p.y, p.y));
  };
  const dots = new Map<string, Point>();
  const subs: Sub[] = [];
  const polys: Poly[] = [];
  const disks: Disk[] = [];
  /** The first concept-dot fill's call index: Y3's lines draw before it. */
  let firstDot = Infinity;
  let path: Call[] = [];
  const transforms = new Set<readonly number[]>();
  for (const [order, call] of calls.entries()) {
    const m = call.state.transform;
    if (
      [
        'arc',
        'moveTo',
        'lineTo',
        'quadraticCurveTo',
        'stroke',
        'fill',
        'fillRect',
        'fillText',
        'strokeText',
      ].includes(call.name) ||
      call === calls[0]
    )
      if (!transforms.has(m)) {
        transforms.add(m);
        req(
          m.length === 6 &&
            near(m[0] ?? 0, dpr) &&
            near(m[1] ?? 0, 0) &&
            near(m[2] ?? 0, 0) &&
            near(m[3] ?? 0, dpr) &&
            near(m[4] ?? 0, 0) &&
            near(m[5] ?? 0, 0),
          'R3',
          `DPR transform ${JSON.stringify(m)} expected ${String(dpr)}`,
        );
      }
    if (call.name === 'beginPath') {
      path = [];
      continue;
    }
    if (['moveTo', 'lineTo', 'quadraticCurveTo', 'arc', 'closePath'].includes(call.name)) {
      path.push(call);
      continue;
    }
    if (call.name === 'fill') {
      for (const arc of path.filter((p) => p.name === 'arc')) {
        const p = transform(arc.state, { x: Number(arc.args[0]), y: Number(arc.args[1]) }, dpr);
        const r = (Number(arc.args[2]) * Math.hypot(m[0] ?? 0, m[1] ?? 0)) / dpr;
        const whole = Math.abs(Number(arc.args[4]) - Number(arc.args[3])) >= 2 * Math.PI - TOL;
        // A line disk (Y1's dots) is no concept's dot.
        if (r < LINE_DISK_MAX) {
          req(whole, 'R6', `line disk at ${JSON.stringify(p)} is not a whole circle`);
          disks.push({ c: p, r, colour: call.state.fill, order });
          continue;
        }
        firstDot = Math.min(firstDot, order);
        const matches = matchPoint(p);
        req(matches.length === 1, 'R3', `unidentified/ambiguous dot at ${JSON.stringify(p)}`);
        const found = matches[0];
        if (!found) continue;
        req(whole, 'R3', `${found.n.id}: dot arc is not a whole circle`);
        dots.set(found.n.id, p);
        req(near(r, radius(found.n.id)), 'R3', `${found.n.id}: dot radius not screen-fixed`);
        req(
          call.state.fill === colours[found.n.id],
          'R3',
          `${found.n.id}: dot fill differs from token`,
        );
        add('dots');
      }
      if (!path.some((p) => p.name === 'arc')) {
        let vertices: Point[] = [];
        for (const segment of [...path, { ...call, name: 'moveTo', args: [] }]) {
          if (segment.name === 'moveTo' && vertices.length) {
            if (vertices.length >= 3) polys.push({ v: vertices, colour: call.state.fill, order });
            vertices = [];
          }
          if ((segment.name === 'moveTo' || segment.name === 'lineTo') && segment.args.length >= 2)
            vertices.push(
              transform(
                segment.state,
                { x: Number(segment.args[0]), y: Number(segment.args[1]) },
                dpr,
              ),
            );
        }
      }
    }
    if (call.name === 'stroke') {
      let start: Point | undefined;
      let segments: Segment[] = [];
      const width = (call.state.width * Math.hypot(m[0] ?? 0, m[1] ?? 0)) / dpr;
      const finish = () => {
        if (start && segments.length) {
          const shape = normalizePath(start, segments);
          req(
            shape.valid,
            'R6',
            'stroked subpath is neither the declared straight line nor a quadratic',
          );
          if (shape.valid) {
            const p = { a: start, c: shape.control, b: shape.end };
            subs.push({
              p,
              // The dash trace reads the subpath's length; a solid stroke's ink is its whole span.
              length: call.state.dash.length && input.styles ? arcLength(p) : NaN,
              state: call.state,
              width,
              order,
            });
          }
        }
        start = undefined;
        segments = [];
      };
      for (const segment of path) {
        if (segment.name === 'moveTo') {
          finish();
          start = transform(
            segment.state,
            { x: Number(segment.args[0]), y: Number(segment.args[1]) },
            dpr,
          );
        }
        if (segment.name === 'lineTo')
          segments.push({
            end: transform(
              segment.state,
              { x: Number(segment.args[0]), y: Number(segment.args[1]) },
              dpr,
            ),
            control: null,
          });
        if (segment.name === 'quadraticCurveTo')
          segments.push({
            control: transform(
              segment.state,
              { x: Number(segment.args[0]), y: Number(segment.args[1]) },
              dpr,
            ),
            end: transform(
              segment.state,
              { x: Number(segment.args[2]), y: Number(segment.args[3]) },
              dpr,
            ),
          });
        if (segment.name === 'closePath' && start) segments.push({ end: start, control: null });
        if (segment.name === 'arc') req(false, 'R6', 'unexpected stroked arc');
      }
      finish();
    }
  }
  req(
    calls[0]?.name === 'setTransform' && calls.some((c) => c.name === 'fillRect'),
    'R2',
    'no observed full-canvas frame',
  );
  for (const { n, p } of proposals) {
    const r = radius(n.id);
    if (meets(screen, { left: p.x - r, right: p.x + r, top: p.y - r, bottom: p.y + r }))
      req(dots.has(n.id), 'R3', `${n.id}: dot meets canvas but no filled arc`);
  }
  const units = unitsOf(nodes, subject, blocks, camera);
  const indexed = new Map<string, Unit[]>();
  for (const unit of units) {
    const k = unit.text;
    const group = indexed.get(k) ?? [];
    group.push(unit);
    indexed.set(k, group);
  }
  const seen = new Map<string, { fills: number; strokes: number; last: string }>();
  const texts: TextReading[] = [];
  const drawn = new Set<string>();
  const parts = new Set<string>();
  for (const call of calls.filter((c) => c.name === 'fillText' || c.name === 'strokeText')) {
    req(
      call.state.font === font && call.state.textRendering === 'geometricPrecision',
      'R1',
      `text ${JSON.stringify(call.args[0])}: font ${call.state.font} rendering ${call.state.textRendering} expected ${font} geometricPrecision`,
    );
    req(
      call.state.align === 'center' &&
        call.state.baseline === 'alphabetic' &&
        (call.args[3] === undefined || Number(call.args[3]) >= (call.advance ?? Infinity)),
      'R2',
      `text ${JSON.stringify(call.args[0])}: alignment/baseline/maxWidth differs`,
    );
    const p = transform(call.state, { x: Number(call.args[1]), y: Number(call.args[2]) }, dpr);
    const candidates = (indexed.get(String(call.args[0])) ?? [])
      .filter((u) => near(u.x, p.x))
      .sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y));
    const unit = candidates[0];
    req(!!unit, 'R2', `unassigned text ${JSON.stringify(call.args[0])} at ${JSON.stringify(p)}`);
    if (!unit) continue;
    req(
      near(p.y, unit.y),
      'R2',
      `${unit.id}/${unit.part}/${String(unit.index)}: baseline ${String(p.y)} expected ${String(unit.y)}`,
    );
    const ext = ink[unit.text];
    if (!ext) throw new Error(`no HB ink ${unit.text}`);
    const fontSize = Number(/([\d.]+)px/u.exec(call.state.font)?.[1] ?? NaN);
    const scale = fontSize / 13;
    const halo = call.name === 'strokeText' ? call.state.width / 2 : 0;
    const rect = rectTransform(
      call.state,
      {
        left: Number(call.args[1]) - (call.left ?? NaN) - halo,
        right: Number(call.args[1]) + (call.right ?? NaN) + halo,
        top: Number(call.args[2]) + ext.top * scale - halo,
        bottom: Number(call.args[2]) + ext.bottom * scale + halo,
      },
      dpr,
    );
    req(
      inside(unit.region, rect),
      'R2',
      `${unit.id}/${unit.part}/${String(unit.index)}: ink ${JSON.stringify(rect)} outside ${JSON.stringify(unit.region)}`,
    );
    if (call.name === 'fillText')
      req(
        call.state.fill === colours[unit.part === 'label' ? '--text' : '--text-muted'],
        'R2',
        `${unit.id}/${unit.part}: text colour differs from token`,
      );
    else
      req(
        call.state.stroke === colours['--surface-sunken'],
        'R2',
        `${unit.id}: halo colour differs from token`,
      );
    if (call.name === 'strokeText')
      req(
        near(call.state.width, 6) && call.state.join === 'round',
        'R3',
        `${unit.id}: halo width/join not fixed`,
      );
    req(call.state.alpha === 1, 'R2', `${unit.id}: transparent text call`);
    const id = `${unit.id}\0${unit.part}\0${String(unit.index)}`;
    const record = seen.get(id) ?? { fills: 0, strokes: 0, last: '' };
    if (call.name === 'fillText') {
      req(record.strokes > 0, 'R2', `${unit.id}: halo must precede fill`);
      record.fills++;
    } else record.strokes++;
    if (unit.part === 'label') drawn.add(unit.id);
    parts.add(`${unit.id}\0${unit.part}`);
    record.last = call.name;
    seen.set(id, record);
    texts.push({ unit, ink: rect, kind: call.name });
    add('textCalls');
  }
  for (const unit of units) {
    const eligible =
      unit.part === 'block' ||
      unit.id === subject ||
      (nodeMap.get(unit.id)?.reveal ?? Infinity) <= camera.zoom;
    const any = parts.has(`${unit.id}\0${unit.part}`);
    const required = unit.part === 'block' && eligible && meets(screen, unit.region);
    const record = seen.get(`${unit.id}\0${unit.part}\0${String(unit.index)}`);
    if (required || any)
      req(
        (record?.fills ?? 0) >= 1 && (record?.strokes ?? 0) >= 1 && record?.last === 'fillText',
        'R2',
        `${unit.id}/${unit.part}/${String(unit.index)}: missing/duplicate/wrong line`,
      );
  }
  const expectedSet = new Set(
    proposals
      .filter(({ n, p }) => n.reveal <= camera.zoom && meets(screen, labelRegion(n, p)))
      .map(({ n }) => n.id),
  );
  const actualSet = new Set(
    [...drawn].filter((id) => {
      const n = nodeMap.get(id);
      return n !== undefined && meets(screen, labelRegion(n, point(n, camera)));
    }),
  );
  const missing = [...expectedSet].find((id) => !actualSet.has(id));
  const extra = [...actualSet].find((id) => !expectedSet.has(id));
  req(
    missing === undefined && extra === undefined,
    'R3',
    `shown-set missing=${missing ?? 'none'} extra=${extra ?? 'none'}`,
  );
  add('shownSets');
  if (input.overlap) {
    const regions = [...actualSet].map((id) => {
      const n = nodeMap.get(id) as NodeModel;
      return { id, rect: labelRegion(n, point(n, camera)) };
    });
    if (subject) {
      const n = nodeMap.get(subject);
      const b = blocks.find((b) => b.id === subject);
      if (n && b && seen.has(`${subject}\0block\0${0}`))
        regions.push({ id: `block:${subject}`, rect: blockRegion(n, b, point(n, camera)) });
    }
    regions.sort((a, b) => a.rect.left - b.rect.left);
    for (let i = 0; i < regions.length; i++) {
      const a = regions[i];
      if (!a) continue;
      for (let j = i + 1; j < regions.length; j++) {
        const b = regions[j];
        if (!b || b.rect.left >= a.rect.right - TOL) break;
        req(
          !(a.rect.top < b.rect.bottom - TOL && b.rect.top < a.rect.bottom - TOL),
          'R3',
          `label-region overlap ${a.id}/${b.id}`,
        );
      }
    }
    add('overlapFrames');
  }
  // Lines: every piece on the centreline it lies on (`bundles.ts`), then R6's fan + head + R3's width per path.
  const lit = new Set(input.styles?.lit ?? []);
  const points = new Map(proposals.map(({ n, p }) => [n.id, p]));
  const cands = candidatesOf(lines, points, (id) => radius(id) + 1);
  const classified = classify({ subs, polys, disks }, cands, input.styles !== undefined, screen);
  const styled = input.styles
    ? gradeStyles({
        classified,
        lines,
        hidden: input.styles.hidden,
        lit,
        points,
        rimOf: (id: string) => radius(id) + 1,
        screen,
        colours,
        texts: calls.filter((c) => c.name === 'strokeText'),
        firstDot,
        req,
      })
    : { explained: new Set<unknown>(), matched: new Map<Bundle, LineIn>() };
  for (const s of classified.stray)
    if (!styled.explained.has(s.piece))
      req(false, 'R6', `${s.what} on no drawn line's centreline at ${JSON.stringify(s.at)}`);
  const looks = [
    { width: 1.5, colour: colours['--graph-edge'] },
    ...(lit.size ? [{ width: 2.5, colour: colours['--graph-highlight'] }] : []),
  ];
  const byPair = new Map<string, Bundle[]>();
  for (const b of classified.bundles.values()) {
    const name = `${b.cand.source}/${b.cand.target}`;
    const widths = [
      ...b.ink.map((i) => i.width),
      ...b.bars.filter((x) => x.ink !== null).map((x) => x.width),
    ];
    const look = looks.find((l) => widths.every((w) => near(w, l.width))) ?? looks[0];
    req(
      looks.some((l) => widths.every((w) => near(w, l.width))),
      'R3',
      `${name}: line width differs`,
    );
    req(
      [...b.ink, ...b.bars].every((x) => x.colour === look?.colour),
      'R6',
      `${name}: line colour differs from token`,
    );
    // A head whose whole box lies off the canvas may stay undrawn, as any other piece.
    req(
      b.heads.length > 0 || !meets(screen, boundsOf(b.cand.head)),
      'R6',
      `${name}: arrowhead missing`,
    );
    for (const h of b.heads)
      req(h.colour === look?.colour, 'R6', `${name}: arrow colour differs from token`);
    const group = byPair.get(b.cand.pair) ?? [];
    group.push(b);
    byPair.set(b.cand.pair, group);
    add('paths');
  }
  // Ink several paths hold alike: a path drawn nowhere else, its head off the canvas, shows by two pieces of it (one is
  // a crossing or a source the paths share); which line owes it is Y1's.
  const shared = new Map<string, Candidate[]>();
  const tally = new Map<string, number>();
  for (const key of classified.pool.flatMap((p) => [...p.inks.keys()]))
    tally.set(key, (tally.get(key) ?? 0) + 1);
  for (const c of tally.size ? cands : [])
    if (
      (tally.get(c.key) ?? 0) >= 2 &&
      !classified.bundles.has(c.key) &&
      !meets(screen, boundsOf(c.head))
    )
      shared.set(c.pair, [...(shared.get(c.pair) ?? []), c]);
  const groups = new Map<string, Line[]>();
  for (const line of lines) {
    const k = pairKey(line.source, line.target);
    const group = groups.get(k) ?? [];
    group.push(line);
    groups.set(k, group);
  }
  for (const [k, group] of groups) {
    const name = k.replaceAll('\0', '/');
    const drawnPaths = byPair.get(k) ?? [];
    req(drawnPaths.length <= group.length, 'R6', `${name}: extra path`);
    const expectedOffsets = slots(group.length);
    for (const b of drawnPaths) {
      const i = expectedOffsets.findIndex((v) => near(v, Math.abs(b.cand.o)));
      req(i >= 0, 'R6', `${name}: unexpected midpoint offset ${String(Math.abs(b.cand.o))}`);
      if (i >= 0) expectedOffsets.splice(i, 1);
    }
    const remaining = [...group];
    for (const b of drawnPaths) {
      const i = remaining.findIndex((line) => line.source === b.cand.source);
      req(i >= 0, 'R6', `${name}: unexpected direction count`);
      if (i >= 0) remaining.splice(i, 1);
    }
    for (const c of shared.get(k) ?? []) {
      const slot = expectedOffsets.findIndex((v) => near(v, Math.abs(c.o)));
      const line = remaining.findIndex((l) => l.source === c.source);
      if (slot < 0 || line < 0) continue;
      expectedOffsets.splice(slot, 1);
      remaining.splice(line, 1);
    }
    const directions = remaining.map((line) => ({
      source: proposalMap.get(line.source)?.p as Point,
      target: proposalMap.get(line.target)?.p as Point,
      radius: radius(line.target),
      kind: line.kind,
      superseded: line.superseded,
    }));
    req(
      canCullAll(expectedOffsets, directions, screen),
      'R6',
      `${k.replace('\0', '/')}: missing path must cross canvas in every legal placement (drawn ${String(drawnPaths.length)} of ${String(group.length)}; offsets left ${JSON.stringify(expectedOffsets)})`,
    );
  }
  return { ...result, texts, dots, classified, firstDot, matched: styled.matched };
};
