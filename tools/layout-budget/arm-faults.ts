// Arm `faults` (g4d K3's controls, untimed): MAIN's Canvas 2D renderer with ONE planted defect, named by
// `?fault=`, each a single delta to the real drawing that one K3 predicate must refuse by name. The 2D
// context is wrapped while the adapter mounts: path calls are held until their stroke or fill, then
// replayed with the delta — strokes = the lines, an arc-free fill = the heads, a fill holding arcs =
// the dots.
import { mountNetworkCanvas } from '../../src/network/canvas.ts';

export { NETWORK_FONT } from '../../src/network/canvas.ts';

export const FAULTS = [
  'stroke-normal+',
  'stroke-normal-',
  'line-tangent+',
  'line-tangent-',
  'wide',
  'narrow',
  'no-head',
  'no-stroke',
  'edge-colour',
  'dot-colour',
  'stale-camera',
] as const;
type Fault = (typeof FAULTS)[number];

const named = new URLSearchParams(location.search).get('fault');
const fault = FAULTS.find((f) => f === named);
if (fault === undefined) throw new Error(`arm faults: unknown fault ${JSON.stringify(named)}`);

interface Op {
  op: 'moveTo' | 'lineTo' | 'quadraticCurveTo' | 'arc';
  args: number[];
}

/** One subpath per moveTo: a line (moveTo + segment), a head (moveTo + 2 lineTo), a dot (moveTo + arc). */
const subpaths = (ops: readonly Op[]): Op[][] => {
  const out: Op[][] = [];
  for (const op of ops) {
    if (op.op === 'moveTo' || out.length === 0) out.push([]);
    out.at(-1)?.push(op);
  }
  return out;
};

/** Every point of a subpath moved by (dx, dy); an arc's radius and angles stay. */
const moved = (ops: readonly Op[], dx: number, dy: number): Op[] =>
  ops.map(({ op, args }) => ({
    op,
    args: args.map((v, i) =>
      op === 'arc' ? (i === 0 ? v + dx : i === 1 ? v + dy : v) : i % 2 === 0 ? v + dx : v + dy,
    ),
  }));

const ends = (ops: readonly Op[]) => {
  const first = ops[0]?.args ?? [0, 0];
  const last = ops.at(-1)?.args ?? [0, 0];
  return {
    a: { x: first[0] ?? 0, y: first[1] ?? 0 },
    b: { x: last.at(-2) ?? 0, y: last.at(-1) ?? 0 },
  };
};

/** A line's unit direction (start → end), or a head's (base middle → tip). */
const direction = (ops: readonly Op[], head: boolean) => {
  let from;
  let to;
  if (head) {
    const tip = ops[0]?.args ?? [0, 0];
    const l = ops[1]?.args ?? [0, 0];
    const r = ops[2]?.args ?? [0, 0];
    to = { x: tip[0] ?? 0, y: tip[1] ?? 0 };
    from = { x: ((l[0] ?? 0) + (r[0] ?? 0)) / 2, y: ((l[1] ?? 0) + (r[1] ?? 0)) / 2 };
  } else ({ a: from, b: to } = ends(ops));
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
};

/** An opaque #rrggbb colour with its red channel moved by 2 codes (down at the top of the range). */
const twoCodes = (colour: string) => {
  const red = Number.parseInt(colour.slice(1, 3), 16);
  const next = red >= 254 ? red - 2 : red + 2;
  return `#${next.toString(16).padStart(2, '0')}${colour.slice(3)}`;
};

const planted = (real: CanvasRenderingContext2D, f: Fault): CanvasRenderingContext2D => {
  let path: Op[] = [];
  const replay = (ops: readonly Op[]) => {
    real.beginPath();
    for (const { op, args: a } of ops) {
      const [p = 0, q = 0, r = 0, s = 0, t = 0] = a;
      if (op === 'moveTo') real.moveTo(p, q);
      else if (op === 'lineTo') real.lineTo(p, q);
      else if (op === 'quadraticCurveTo') real.quadraticCurveTo(p, q, r, s);
      else real.arc(p, q, r, s, t);
    }
  };
  // One device px in CSS px under the adapter's DPR transform.
  const px = () => 1 / real.getTransform().a;
  const camera = (ops: readonly Op[]) =>
    f === 'stale-camera' ? moved(ops, -2.5 * px(), -1.5 * px()) : ops;
  const along = (head: boolean) => (ops: readonly Op[]) => {
    const sign = f.endsWith('-') ? -1 : 1;
    const u = direction(ops, head);
    if (f.startsWith('stroke-normal') && !head)
      return moved(ops, -u.y * sign * px(), u.x * sign * px());
    if (f.startsWith('line-tangent')) return moved(ops, u.x * sign * px(), u.y * sign * px());
    return [...ops];
  };
  const stroke = () => {
    if (f === 'no-stroke') return;
    const ops = camera(subpaths(path).flatMap(along(false)));
    const width = real.lineWidth;
    const colour = real.strokeStyle;
    if (f === 'wide') real.lineWidth = width + px();
    if (f === 'narrow') real.lineWidth = width - px();
    if (f === 'edge-colour' && typeof colour === 'string') real.strokeStyle = twoCodes(colour);
    replay(ops);
    real.stroke();
    real.lineWidth = width;
    real.strokeStyle = colour;
  };
  const fill = () => {
    const dots = path.some((o) => o.op === 'arc');
    if (!dots && f === 'no-head') return;
    const ops = camera(dots ? path : subpaths(path).flatMap(along(true)));
    const colour = real.fillStyle;
    if (dots && f === 'dot-colour' && typeof colour === 'string') real.fillStyle = twoCodes(colour);
    replay(ops);
    real.fill();
    real.fillStyle = colour;
  };
  return new Proxy(real, {
    get(target, prop) {
      if (prop === 'beginPath')
        return () => {
          path = [];
        };
      if (prop === 'moveTo' || prop === 'lineTo' || prop === 'quadraticCurveTo' || prop === 'arc') {
        const op: Op['op'] = prop;
        return (...args: number[]) => {
          path.push({ op, args });
        };
      }
      if (prop === 'stroke') return stroke;
      if (prop === 'fill') return fill;
      const value: unknown = Reflect.get(target, prop, target);
      return typeof value === 'function'
        ? (value as (...a: unknown[]) => unknown).bind(target)
        : value;
    },
    set(target, prop, value) {
      return Reflect.set(target, prop, value, target);
    },
  });
};

export const mount: typeof mountNetworkCanvas = (container, onSelect) => {
  // eslint-disable-next-line @typescript-eslint/unbound-method -- restored below; called with its canvas
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
    const context: unknown = Reflect.apply(original, this, args);
    return args[0] === '2d' && context instanceof CanvasRenderingContext2D
      ? planted(context, fault)
      : context;
  } as typeof original;
  try {
    return mountNetworkCanvas(container, onSelect);
  } finally {
    HTMLCanvasElement.prototype.getContext = original;
  }
};
