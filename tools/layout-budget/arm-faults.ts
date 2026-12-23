// Arm `faults` (g4d K3's controls, untimed): MAIN's Canvas 2D renderer with ONE planted defect, named by
// `?fault=`, each a single delta to the real drawing that one K3 predicate must refuse by name. The 2D
// context is wrapped while the adapter mounts: path calls are held until their stroke or fill, then
// replayed with the delta — strokes = the solid lines, dashes and strikes, an arc-free fill = the heads, a
// fill of arcs smaller than any concept = the dotted lines' disks (line ink), any other = the concept dots. `mountFault` also serves the GL positive's label layer (`arm-glref.ts`): the renderer
// drawing its labels alone, with or without a label defect. `no-intermediate` (K3d) draws nothing while a
// pointer is down: a gesture shows the frame from before it until release.
import { mountNetworkCanvas } from '../../src/network/canvas.ts';
import { METRICS } from '../../src/network/geometry.ts';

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
  'dot-overlap',
  'stale-camera',
  'fan-flat',
  'fan-chords',
  'wrong-tangent',
  'fan-slot',
  'misdirect',
  'reflect',
  'labels-only',
  'stale-labels',
  'misordered-labels',
  'no-intermediate',
] as const;
export type Fault = (typeof FAULTS)[number];

interface Op {
  op: 'moveTo' | 'lineTo' | 'quadraticCurveTo' | 'arc';
  args: number[];
}

/** Arcs below this radius are a dotted line's disks, CSS px: every concept's dot is larger. */
const DOT_MIN = Math.min(METRICS.dot, METRICS.anchorDot) / 2 - 1;

/** One subpath per moveTo: a run (moveTo + segment), a head (moveTo + 2 lineTo), a dot (moveTo + arc). */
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

const pointOf = (args: readonly number[], at: number) => ({
  x: args[at] ?? 0,
  y: args[at + 1] ?? 0,
});
const same = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;
/** A line subpath's start, control (null when straight) and end. */
const lineOf = (ops: readonly Op[]) => {
  const start = pointOf(ops[0]?.args ?? [], 0);
  const last = ops.at(-1);
  const curved = last?.op === 'quadraticCurveTo';
  return {
    start,
    control: curved ? pointOf(last.args, 0) : null,
    end: pointOf(last?.args ?? [], curved ? 2 : 0),
  };
};
const lineOps = (l: ReturnType<typeof lineOf>): Op[] => [
  { op: 'moveTo', args: [l.start.x, l.start.y] },
  l.control === null
    ? { op: 'lineTo', args: [l.end.x, l.end.y] }
    : { op: 'quadraticCurveTo', args: [l.control.x, l.control.y, l.end.x, l.end.y] },
];
/** A head of the same length and width as `like`, tip at `tip`, pointing along `dir`. */
const headAt = (
  like: readonly Op[],
  tip: { x: number; y: number },
  dir: { x: number; y: number },
): Op[] => {
  const t = pointOf(like[0]?.args ?? [], 0);
  const l = pointOf(like[1]?.args ?? [], 0);
  const r = pointOf(like[2]?.args ?? [], 0);
  const length = Math.hypot(t.x - (l.x + r.x) / 2, t.y - (l.y + r.y) / 2);
  const half = Math.hypot(l.x - r.x, l.y - r.y) / 2;
  const n = Math.hypot(dir.x, dir.y) || 1;
  const u = { x: dir.x / n, y: dir.y / n };
  return [
    { op: 'moveTo', args: [tip.x, tip.y] },
    { op: 'lineTo', args: [tip.x - u.x * length - u.y * half, tip.y - u.y * length + u.x * half] },
    { op: 'lineTo', args: [tip.x - u.x * length + u.y * half, tip.y - u.y * length - u.x * half] },
  ];
};
/** Per head sharing its tip with another: that tip and the mean direction of the heads there (undefined alone). */
const chordsOf = (heads: readonly (readonly Op[])[]) => {
  const at = new Map<
    string,
    { tip: { x: number; y: number }; dir: { x: number; y: number }; n: number }
  >();
  const keys = heads.map((head) => {
    const tip = pointOf(head[0]?.args ?? [], 0);
    const u = direction(head, true);
    const key = `${tip.x.toFixed(6)},${tip.y.toFixed(6)}`;
    const g = at.get(key) ?? { tip, dir: { x: 0, y: 0 }, n: 0 };
    at.set(key, { tip, dir: { x: g.dir.x + u.x, y: g.dir.y + u.y }, n: g.n + 1 });
    return key;
  });
  return keys.map((key) => {
    const g = at.get(key);
    return g === undefined || g.n < 2 ? undefined : g;
  });
};
/** A point mirrored across the line through a and b. */
const mirror = (
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number },
) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1);
  const fx = a.x + dx * t;
  const fy = a.y + dy * t;
  return { x: 2 * fx - p.x, y: 2 * fy - p.y };
};

/** no-intermediate: the pointers down on the page now. */
let pointersHeld = 0;
const DRAWS = new Set(['fillRect', 'clearRect', 'stroke', 'fill', 'fillText', 'strokeText']);

/**
 * @param f the planted defect, null for none
 * @param labelsOnly the labels alone on a transparent canvas (K3c): the reference label sheet, and a
 *   two-layer arm's label layer
 */
const planted = (
  real: CanvasRenderingContext2D,
  f: Fault | null,
  labelsOnly: boolean,
): CanvasRenderingContext2D => {
  // The lines as drawn (after any fan fault), by index: heads are filled in the same order.
  let drawnLines: ReturnType<typeof lineOf>[] = [];
  let originalLines: ReturnType<typeof lineOf>[] = [];
  /** Heads to take from another head (fan-slot) or to rebuild (misdirect), by index. */
  let headPlan = new Map<
    number,
    { copy: number } | { tip: { x: number; y: number }; dir: { x: number; y: number } }
  >();
  const fanLines = (lines: ReturnType<typeof lineOf>[]) => {
    headPlan = new Map();
    if (f === 'fan-flat') return lines.map((l) => ({ ...l, control: null }));
    if (f === 'reflect')
      return lines.map((l) =>
        l.control === null ? l : { ...l, control: mirror(l.control, l.start, l.end) },
      );
    if (f === 'fan-slot') {
      for (let j = lines.length - 1; j > 0; j--) {
        const lj = lines[j];
        const i = lines.findIndex(
          (li, k) => k < j && lj !== undefined && same(li.start, lj.start) && same(li.end, lj.end),
        );
        if (i < 0) continue;
        headPlan.set(j, { copy: i });
        return lines.map((l, k) => (k === j ? (lines[i] ?? l) : l));
      }
      return lines;
    }
    if (f === 'misdirect') {
      const counts = new Map<string, number>();
      for (const l of lines)
        counts.set(
          `${String(l.start.x)},${String(l.start.y)}`,
          (counts.get(`${String(l.start.x)},${String(l.start.y)}`) ?? 0) + 1,
        );
      const major = lines.find(
        (l) =>
          (counts.get(`${String(l.start.x)},${String(l.start.y)}`) ?? 0) ===
          Math.max(...counts.values()),
      );
      if (major === undefined) return lines;
      return lines.map((l, k) => {
        if (same(l.start, major.start)) return l;
        const next = { start: major.start, control: l.control, end: major.end };
        const from = next.control ?? next.start;
        headPlan.set(k, { tip: next.end, dir: { x: next.end.x - from.x, y: next.end.y - from.y } });
        return next;
      });
    }
    return lines;
  };
  let path: Op[] = [];
  /** dot-overlap: the frame's dots drawn so far (centre, radius, fill), reset as each frame opens. */
  let dotsDrawn: { x: number; y: number; r: number; fill: string }[] = [];
  /** misordered-labels: whether the frame has reached its labels, the label being painted (1-based), and the first label's calls held back. */
  let labelling = false;
  let group = 0;
  let held: {
    op: 'fillText' | 'strokeText';
    text: string;
    x: number;
    y: number;
    fill: string | CanvasGradient | CanvasPattern;
  }[] = [];
  /** Paints the held label under its own colour: when the third label starts, else as the frame's callback ends. */
  const flush = () => {
    const now = real.fillStyle;
    for (const h of held) {
      real.fillStyle = h.fill;
      real[h.op](h.text, h.x, h.y);
    }
    real.fillStyle = now;
    held = [];
  };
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
    const name = f ?? '';
    const sign = name.endsWith('-') ? -1 : 1;
    const u = direction(ops, head);
    if (name.startsWith('stroke-normal') && !head)
      return moved(ops, -u.y * sign * px(), u.x * sign * px());
    if (name.startsWith('line-tangent')) return moved(ops, u.x * sign * px(), u.y * sign * px());
    return [...ops];
  };
  const stroke = () => {
    if (f === 'no-stroke') return;
    originalLines = subpaths(path).map(lineOf);
    drawnLines = fanLines(originalLines);
    const fanned = drawnLines.flatMap((l): Op[] => {
      if (f !== 'fan-chords' || l.control === null) return lineOps(l);
      const m = {
        x: 0.25 * l.start.x + 0.5 * l.control.x + 0.25 * l.end.x,
        y: 0.25 * l.start.y + 0.5 * l.control.y + 0.25 * l.end.y,
      };
      return [
        { op: 'moveTo', args: [l.start.x, l.start.y] },
        { op: 'lineTo', args: [m.x, m.y] },
        { op: 'lineTo', args: [l.end.x, l.end.y] },
      ];
    });
    const ops = camera(subpaths(fanned).flatMap(along(false)));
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
    const arc = path.find((o) => o.op === 'arc');
    if (arc !== undefined && (arc.args[2] ?? 0) < DOT_MIN) {
      // A dotted line's disks are line ink: they move with the camera and take the line's colour fault.
      const ink = real.fillStyle;
      if (f === 'edge-colour' && typeof ink === 'string') real.fillStyle = twoCodes(ink);
      replay(camera(path));
      real.fill();
      real.fillStyle = ink;
      return;
    }
    const dots = arc !== undefined;
    if (!dots && f === 'no-head') return;
    const heads = dots ? [] : subpaths(path);
    const shared = f === 'wrong-tangent' ? chordsOf(heads) : [];
    const planned = heads.map((head, k): Op[] => {
      const own = originalLines[k];
      // A patterned line strokes no path that ends at its head: its fan's shared direction stands for its chord.
      const line =
        own !== undefined && same(own.end, pointOf(head[0]?.args ?? [], 0)) ? own : undefined;
      const chord = shared[k];
      const plan = headPlan.get(k);
      if (plan !== undefined && 'copy' in plan) return heads[plan.copy] ?? head;
      if (plan !== undefined) return headAt(head, plan.tip, plan.dir);
      if (line === undefined)
        return chord === undefined ? head : headAt(head, chord.tip, chord.dir);
      if (f === 'wrong-tangent' && line.control !== null)
        return headAt(head, line.end, {
          x: line.end.x - line.start.x,
          y: line.end.y - line.start.y,
        });
      if (f === 'reflect')
        return head.map((o, i) => {
          if (i === 0) return o;
          const q = mirror(pointOf(o.args, 0), line.start, line.end);
          return { op: o.op, args: [q.x, q.y] };
        });
      return head;
    });
    const ops = camera(dots ? path : subpaths(planned.flat()).flatMap(along(true)));
    const colour = real.fillStyle;
    if (dots && f === 'dot-colour' && typeof colour === 'string') real.fillStyle = twoCodes(colour);
    // A DPR 1 stroke has no solid pixel; its head does, at every DPR.
    if (!dots && f === 'edge-colour' && typeof colour === 'string')
      real.fillStyle = twoCodes(colour);
    replay(ops);
    real.fill();
    real.fillStyle = colour;
    if (dots && f === 'dot-overlap' && typeof colour === 'string') {
      // k3u P12's control: where this fill's dots overlap a dot of another fill, the shared area takes a
      // colour no draw order gives it.
      const mine = ops
        .filter((o) => o.op === 'arc')
        .map((o) => ({ x: o.args[0] ?? 0, y: o.args[1] ?? 0, r: o.args[2] ?? 0, fill: colour }));
      for (const d of mine)
        for (const e of dotsDrawn) {
          if (e.fill === d.fill || Math.hypot(d.x - e.x, d.y - e.y) >= d.r + e.r) continue;
          real.save();
          real.beginPath();
          real.arc(e.x, e.y, e.r, 0, 2 * Math.PI);
          real.clip();
          real.beginPath();
          real.arc(d.x, d.y, d.r, 0, 2 * Math.PI);
          real.fillStyle = '#00ff00';
          real.fill();
          real.restore();
        }
      dotsDrawn.push(...mine);
    }
  };
  return new Proxy(real, {
    get(target, prop) {
      if (
        f === 'no-intermediate' &&
        pointersHeld > 0 &&
        typeof prop === 'string' &&
        DRAWS.has(prop)
      )
        return () => undefined;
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
      if (labelsOnly) {
        // The labels alone on a transparent canvas (K3): the frame's opening fill becomes a clear, so a
        // view without labels still marks a draw.
        if (prop === 'stroke' || prop === 'fill') return () => undefined;
        if (prop === 'fillRect')
          return (x: number, y: number, w: number, h: number) => {
            // The frame's own fill opens at the canvas's corner; a struck reading's bar is label ink.
            if (x === 0 && y === 0) real.clearRect(x, y, w, h);
            else real.fillRect(x, y, w, h);
          };
      }
      if (prop === 'setTransform')
        return (a: number, b: number, c: number, d: number, e: number, g: number) => {
          // A frame opens: the labels follow the next font set.
          labelling = false;
          group = 0;
          dotsDrawn = [];
          real.setTransform(a, b, c, d, e, g);
        };
      if (prop === 'fillText' || prop === 'strokeText') {
        const op: 'fillText' | 'strokeText' = prop;
        return (text: string, x: number, y: number) => {
          // A stale camera's labels: every text call 2.5 device px left and 1.5 up.
          if (f === 'stale-labels') real[op](text, x - 2.5 * px(), y - 1.5 * px());
          else if (f === 'misordered-labels' && group === 1) {
            // The first label waits for the second: painted after it, the same ink in another order.
            if (held.length === 0) queueMicrotask(flush);
            held.push({ op, text, x, y, fill: real.fillStyle });
          } else real[op](text, x, y);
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
      // The renderer sets the font once a frame, then one fill colour per label (or subject block).
      if (prop === 'font') labelling = true;
      if (prop === 'fillStyle' && labelling) {
        group += 1;
        if (group === 3) flush();
      }
      return Reflect.set(target, prop, value, target);
    },
  });
};

/** The Canvas 2D renderer drawing through a planted context: `fault` (null = none), labels alone or the whole frame. */
export const mountFault =
  (fault: Fault | null, labelsOnly: boolean): typeof mountNetworkCanvas =>
  (container, onSelect) => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- restored below; called with its canvas
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) {
      const context: unknown = Reflect.apply(original, this, args);
      return args[0] === '2d' && context instanceof CanvasRenderingContext2D
        ? planted(context, fault, labelsOnly)
        : context;
    } as typeof original;
    try {
      return mountNetworkCanvas(container, onSelect, { geometry: '2d' });
    } finally {
      HTMLCanvasElement.prototype.getContext = original;
    }
  };

export const mount: typeof mountNetworkCanvas = (container, onSelect) => {
  const named = new URLSearchParams(location.search).get('fault');
  const fault = FAULTS.find((f) => f === named);
  if (fault === undefined) throw new Error(`arm faults: unknown fault ${JSON.stringify(named)}`);
  if (fault === 'no-intermediate') {
    // Capture phase on the window: counted before the renderer's own handlers request a frame.
    window.addEventListener('pointerdown', () => (pointersHeld += 1), { capture: true });
    for (const type of ['pointerup', 'pointercancel'])
      window.addEventListener(type, () => (pointersHeld = Math.max(0, pointersHeld - 1)), {
        capture: true,
      });
  }
  return mountFault(fault === 'labels-only' ? null : fault, fault === 'labels-only')(
    container,
    onSelect,
  );
};
