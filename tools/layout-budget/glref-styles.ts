// glref's styled lines (k3st `## Positives`): positions from its OWN float64 numeric arc length — 1e4 Simpson pieces,
// ties refined by a 1e5-piece total — never styles.mjs's closed form, dashRuns, dotCentres or strikeBars. R6's base path
// stays `expectLine`. Pure, device px; the arm rasterizes what it returns.
import { expectLine } from './fidelity.mjs';

export type P = { x: number; y: number };
export type Path = { a: P; c: P | null; b: P };
/** kind 'sweep' = the union of P's normal segments ±h over [t0, t1] (a curved dash run). */
export type Prim =
  | { kind: 'stroke'; a: P; b: P; h: number }
  | { kind: 'curve'; a: P; c: P; b: P; h: number }
  | { kind: 'sweep'; a: P; c: P; b: P; h: number; t0: number; t1: number }
  | { kind: 'polygon'; p: P[] }
  | { kind: 'disk'; c: P; r: number };
export type Kind = 'recommendation' | 'implementation' | 'supporting';
export const KINDS = [
  'recommendation',
  'implementation',
  'supporting',
] as const satisfies readonly Kind[];
/** Y3's highlighted line width, CSS px. */
export const HIGHLIGHT_WIDTH = 2.5;
/**
 * k3st `## Controls` (tier I, planted on glref at part 4): each defect built from glref's own arc length — every pattern
 * 2 CSS px later, runs 7 on / 3 off, each run's rear end ±1 device px, dots drawn as round 1.5 / 3.5 dashes, the two
 * patterned kinds swapped, every pattern dropped, no strike, the strike 2 CSS px along P or at ±45°, a strike on every
 * line, the highlight 2 CSS px wide, the 14th disk left out, an extra disk half a step past it; part 4b2: the pattern
 * restarting at each of P's 8 equal-parameter pieces or at each 64-CSS-px screen-tile edge P crosses, or running in model
 * px (scaled by the zoom). The colour plants (`hl-colour`, `head-colour`, `strike-colour`) and `hl-under` (the
 * highlighted lines drawn first) act on the paint groups (`styled-scene.ts` `paintGroups`).
 */
export const STYLE_PLANTS = [
  'dash-phase',
  'dash-length',
  'dash-end+',
  'dash-end-',
  'dots-dashed',
  'kind-swap',
  'solid',
  'strike-none',
  'strike-shift',
  'strike-angle',
  'strike-all',
  'hl-width',
  'dot-missing',
  'dot-extra',
  'hl-colour',
  'head-colour',
  'strike-colour',
  'hl-under',
  'phase-piece',
  'phase-tile',
  'phase-zoom',
] as const;
export type StylePlant = (typeof STYLE_PLANTS)[number];
/**
 * k3st `## Controls` part 4b (tier W + matched frames): defects of glref's style state, never of a line's pieces —
 * a `null` clear leaving the first lit line at the highlight's width in the edge group, `show` keeping the highlight,
 * the highlight lost on a pan at an unchanged zoom (`arm-glref.ts`) or on `kinds`, a switched-off kind drawn at its
 * unfiltered slots, `kinds` refitting the camera (`arm-glref.ts`), the drawn lines keeping their unfiltered slots.
 */
export const STATE_PLANTS = [
  'hl-residue',
  'hl-show',
  'hl-drop-pan',
  'hl-drop-kinds',
  'kind-drawn',
  'kind-refit',
  'kind-fan',
] as const;
export type StatePlant = (typeof STATE_PLANTS)[number];
/**
 * k3st part 4b2b (tier W, `k3-scene.mjs` `K3_SCENE_STYLE_CONTROLS`): the style plants graded on whole scenes alone —
 * `phase-clip`, the pattern restarting where P enters the canvas, which no tier I cell can show (none is clipped).
 */
export const SCENE_PLANTS = ['phase-clip'] as const;
export type ScenePlant = (typeof SCENE_PLANTS)[number];
/** The disk `dot-missing` leaves out and `dot-extra` adds half a step past (k3st T5: mid-train on |P| = 104). */
const PLANTED_DOT = 13;

/**
 * k3st Y3 + Y4 (`g4.md` `### Line styles`): the style state glref holds. Each call validates its whole
 * array before it writes, so a refused call leaves the state as it was; `show` clears the highlight and keeps
 * the kinds; `destroy` drops both. A highlighted line that `kinds` hides keeps its place in the set.
 *
 * @param name the arm a refusal names
 * @param plant a state plant (`STATE_PLANTS`): `hl-show` keeps the highlight across `show`, `hl-drop-kinds` clears it on
 *   `kinds`, `hl-residue` leaves the first lit line `wide` after a `null` clear (until the next highlight or `show`)
 */
export const lineStyles = (name: string, plant: StatePlant | null = null) => {
  let lit: ReadonlySet<string> | null = null;
  let on: ReadonlySet<string> | null = null;
  let residue: string | null = null;
  return {
    show: () => {
      residue = null;
      if (plant !== 'hl-show') lit = null;
    },
    /** `lines` = the ids the view can draw: the full view's whole set (`kinds` aside), a focus view's own. */
    highlight: (ids: unknown, lines: Iterable<string>) => {
      if (ids !== null) {
        if (!Array.isArray(ids))
          throw new TypeError(`${name}: highlight takes an array of line ids or null`);
        const known = new Set<unknown>(lines);
        const unknown: unknown = ids.find((id) => !known.has(id));
        if (unknown !== undefined)
          throw new Error(
            `${name}: highlight names no line of the view: ${JSON.stringify(unknown)}`,
          );
      }
      residue = plant === 'hl-residue' && ids === null ? ([...(lit ?? [])][0] ?? null) : null;
      lit = ids === null ? null : new Set(ids as string[]);
    },
    kinds: (next: unknown) => {
      if (!Array.isArray(next))
        throw new TypeError(`${name}: kinds takes an array of document kinds`);
      const unknown: unknown = next.find((k) => !(KINDS as readonly unknown[]).includes(k));
      if (unknown !== undefined)
        throw new Error(`${name}: unknown line kind ${JSON.stringify(unknown)}`);
      on = new Set(next as string[]);
      if (plant === 'hl-drop-kinds') lit = null;
    },
    /** Whether a line draws highlighted. */
    lit: (id: string) => lit?.has(id) === true,
    /** Whether a line draws at the highlight's width in the edge group (`hl-residue`'s residue). */
    wide: (id: string) => residue === id,
    /** Whether the full view draws a line of this kind. */
    drawn: (kind: string) => on === null || on.has(kind),
    state: () => ({
      highlight: lit === null ? null : [...lit],
      kinds: on === null ? null : [...on],
    }),
    destroy: () => {
      lit = null;
      on = null;
      residue = null;
    },
  };
};

const N = 10_000;
/** Y1's inclusive tie on the true |P|, device px. */
const TIE = 1e-6;

const at = (p: Path, t: number): P =>
  p.c === null
    ? { x: p.a.x + (p.b.x - p.a.x) * t, y: p.a.y + (p.b.y - p.a.y) * t }
    : {
        x: (1 - t) * (1 - t) * p.a.x + 2 * (1 - t) * t * p.c.x + t * t * p.b.x,
        y: (1 - t) * (1 - t) * p.a.y + 2 * (1 - t) * t * p.c.y + t * t * p.b.y,
      };
// Math.sqrt over Math.hypot: a 1e4-piece table took 0.74 against 1.07 ms in V8 (i7-6820HQ), the same digits.
const speed = (p: Path, t: number) => {
  const [x, y] =
    p.c === null
      ? [p.b.x - p.a.x, p.b.y - p.a.y]
      : [
          2 * ((1 - t) * (p.c.x - p.a.x) + t * (p.b.x - p.c.x)),
          2 * ((1 - t) * (p.c.y - p.a.y) + t * (p.b.y - p.c.y)),
        ];
  return Math.sqrt(x * x + y * y);
};
/** Cumulative arc length at t = i / n, Simpson on each piece. */
const table = (p: Path, n: number) => {
  const s = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const [u, v] = [i / n, (i + 1) / n];
    s[i + 1] =
      (s[i] ?? 0) + ((v - u) / 6) * (speed(p, u) + 4 * speed(p, (u + v) / 2) + speed(p, v));
  }
  return s;
};

/** A path's arc-length reader: its length (refined) and the parameter at arc length s (linear within a piece). */
export const reader = (p: Path) => {
  const s = table(p, N);
  const coarse = s[N] ?? 0;
  /** Within the tie zone a 1e5-piece total decides the end. */
  let refined: number | null = null;
  const total = () => (refined ??= table(p, 10 * N)[10 * N] ?? coarse);
  return {
    length: coarse,
    /** Whether arc length x lies on P, the end inclusive within TIE. */
    holds: (x: number) => x <= coarse - 1e-4 || x <= total() + TIE,
    /** The end, refined when x sits near it. */
    end: (x: number) => (Math.abs(x - coarse) < 1e-4 ? total() : coarse),
    /** The arc length at parameter t (linear within a piece). */
    arc: (t: number) => {
      const x = Math.min(N, Math.max(0, t * N));
      const i = Math.min(N - 1, Math.floor(x));
      return (s[i] ?? 0) + ((s[i + 1] ?? 0) - (s[i] ?? 0)) * (x - i);
    },
    param: (x: number) => {
      if (x <= 0) return 0;
      if (x >= coarse) return 1;
      let [lo, hi] = [0, N];
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if ((s[mid] ?? 0) <= x) lo = mid;
        else hi = mid;
      }
      const [s0, s1] = [s[lo] ?? 0, s[lo + 1] ?? 0];
      return (lo + (s1 > s0 ? (x - s0) / (s1 - s0) : 0)) / N;
    },
  };
};

/** The unit tangent at t; at a stationary point the one-sided direction a − 2c + b. */
const tangent = (p: Path, t: number, axis: P): P => {
  let v =
    p.c === null
      ? { x: p.b.x - p.a.x, y: p.b.y - p.a.y }
      : {
          x: 2 * ((1 - t) * (p.c.x - p.a.x) + t * (p.b.x - p.c.x)),
          y: 2 * ((1 - t) * (p.c.y - p.a.y) + t * (p.b.y - p.c.y)),
        };
  if (Math.hypot(v.x, v.y) < 1e-12 && p.c !== null)
    v = { x: p.a.x - 2 * p.c.x + p.b.x, y: p.a.y - 2 * p.c.y + p.b.y };
  const n = Math.hypot(v.x, v.y);
  return n < 1e-12 ? axis : { x: v.x / n, y: v.y / n };
};

/** A strike bar's axis, start → end, and its half-width (device px): what a Canvas 2D route strokes (`raster-prims.ts` `nativeCalls`). */
export type Bar = { a: P; b: P; h: number };

/** A butt-capped bar centred at c along unit u: half-length l, half-width w, as two triangles. */
const bar = (c: P, u: P, l: number, w: number): Prim[] => {
  const q = [
    { x: c.x - u.x * l - u.y * w, y: c.y - u.y * l + u.x * w },
    { x: c.x + u.x * l - u.y * w, y: c.y + u.y * l + u.x * w },
    { x: c.x + u.x * l + u.y * w, y: c.y + u.y * l - u.x * w },
    { x: c.x - u.x * l + u.y * w, y: c.y - u.y * l - u.x * w },
  ] as const;
  return [
    { kind: 'polygon', p: [q[0], q[1], q[2]] },
    { kind: 'polygon', p: [q[0], q[2], q[3]] },
  ];
};

/** The parameters in (0, 1) where one coordinate of P meets v (k3st part 4b2's tile edges). */
const crossings = (a: number, c: number | null, b: number, v: number): number[] => {
  if (c === null) return b === a ? [] : [(v - a) / (b - a)];
  const [A, B, C] = [a - 2 * c + b, 2 * (c - a), a - v];
  if (Math.abs(A) < 1e-12) return B === 0 ? [] : [-C / B];
  const d = B * B - 4 * A * C;
  return d < 0 ? [] : [(-B - Math.sqrt(d)) / (2 * A), (-B + Math.sqrt(d)) / (2 * A)];
};

/**
 * k3st part 4b2: the arc lengths, device px of glref's own table, where a phase plant restarts P's pattern — 0, then each
 * of P's 8 equal-parameter piece starts (`phase-piece`), each crossing of the 64-CSS-px screen-tile grid (`phase-tile`)
 * or each place P passes from outside the W × H device-px canvas to inside it (`phase-clip`, part 4b2b).
 */
const phaseStarts = (
  p: Path,
  len: ReturnType<typeof reader>,
  plant: StylePlant | ScenePlant | null,
  dpr: number,
  canvas: { W: number; H: number } | null,
) => {
  const ts: number[] = [];
  if (plant === 'phase-piece') for (let k = 1; k < 8; k++) ts.push(k / 8);
  if (plant === 'phase-tile')
    for (const axis of ['x', 'y'] as const) {
      const [a, b, c] = [p.a[axis], p.b[axis], p.c === null ? null : p.c[axis]];
      const vs = c === null ? [a, b] : [a, b, c];
      const step = 64 * dpr;
      for (let k = Math.ceil(Math.min(...vs) / step); k * step <= Math.max(...vs); k++)
        ts.push(...crossings(a, c, b, k * step));
    }
  if (plant === 'phase-clip') {
    if (canvas === null) throw new Error('glref: phase-clip needs the canvas');
    const within = (q: P) => q.x >= 0 && q.y >= 0 && q.x <= canvas.W && q.y <= canvas.H;
    for (const [axis, v] of [
      ['x', 0],
      ['x', canvas.W],
      ['y', 0],
      ['y', canvas.H],
    ] as const)
      for (const t of crossings(p.a[axis], p.c === null ? null : p.c[axis], p.b[axis], v))
        if (
          t > 0 &&
          t < 1 &&
          within(at(p, Math.min(1, t + 1e-9))) &&
          !within(at(p, Math.max(0, t - 1e-9)))
        )
          ts.push(t);
  }
  const s = ts
    .filter((t) => t > 0 && t < 1)
    .map((t) => len.arc(t))
    .filter((x) => x > 0 && x < len.length)
    .sort((m, n) => m - n);
  return [0, ...s.filter((x, i) => i === 0 || x - (s[i - 1] ?? 0) > 1e-9)];
};

export type LineInput = {
  a: P;
  b: P;
  radius: number;
  bend: number;
  kind: Kind;
  superseded: boolean;
  highlighted: boolean;
};

/**
 * A centreline's styled shaft and strike apart (k3st Y1–Y2), device px: `h` = half the line's width, `axis` = the
 * source → target unit direction (the strike's axis at |P| = 0); `plant` = one of `STYLE_PLANTS`.
 */
export const styledParts = (
  p: Path,
  {
    kind: drawn,
    superseded: struck,
    dpr,
    h,
    axis,
    plant = null,
    zoom = 1,
    canvas = null,
  }: {
    kind: Kind;
    superseded: boolean;
    dpr: number;
    h: number;
    axis: P;
    plant?: StylePlant | ScenePlant | null;
    /** The camera's zoom (`phase-zoom`'s pattern scale). */
    zoom?: number;
    /** The canvas, device px (`phase-clip`'s entries). */
    canvas?: { W: number; H: number } | null;
  },
): { shaft: Prim[]; strike: Prim[]; bars: Bar[] } => {
  const len = reader(p);
  const kind: Kind =
    plant === 'solid'
      ? 'recommendation'
      : plant === 'kind-swap' && drawn !== 'recommendation'
        ? drawn === 'implementation'
          ? 'supporting'
          : 'implementation'
        : drawn;
  const shift = plant === 'dash-phase' ? 2 : 0;
  const shaft: Prim[] = [];
  /** A run over [s0, s1] device px of P, butt-ended. */
  const run = (s0: number, s1: number) => {
    const [t0, t1] = [len.param(s0), len.param(s1)];
    shaft.push(
      p.c === null
        ? { kind: 'stroke', a: at(p, t0), b: at(p, t1), h }
        : { kind: 'sweep', a: p.a, c: p.c, b: p.b, h, t0, t1 },
    );
  };
  const phased =
    plant === 'phase-piece' ||
    plant === 'phase-tile' ||
    plant === 'phase-zoom' ||
    plant === 'phase-clip'
      ? {
          starts: phaseStarts(p, len, plant, dpr, canvas),
          scale: plant === 'phase-zoom' ? zoom : 1,
        }
      : null;
  if (kind === 'recommendation')
    shaft.push(
      p.c === null
        ? { kind: 'stroke', a: p.a, b: p.b, h }
        : { kind: 'curve', a: p.a, c: p.c, b: p.b, h },
    );
  else if (phased !== null)
    // k3st part 4b2: each piece's pattern from its own start, its runs cut and its disks stopped at the next start.
    for (const [j, r] of phased.starts.entries()) {
      const next = phased.starts[j + 1];
      const step = (kind === 'implementation' ? 10 : 4) * phased.scale * dpr;
      for (let k = 0; ; k++) {
        const s0 = r + k * step;
        if (next === undefined ? !len.holds(s0) : s0 >= next - 1e-9 * step) break;
        if (kind === 'supporting') {
          shaft.push({ kind: 'disk', c: at(p, len.param(s0)), r: h });
          continue;
        }
        const s1 = Math.min(
          s0 + 6 * phased.scale * dpr,
          next ?? len.end(s0 + 6 * phased.scale * dpr),
        );
        if (s1 - s0 > TIE) run(s0, s1);
      }
    }
  else if (kind === 'implementation') {
    const on = plant === 'dash-length' ? 7 : 6;
    const rear = plant === 'dash-end+' ? 1 : plant === 'dash-end-' ? -1 : 0;
    for (let k = 0; len.holds((10 * k + shift) * dpr); k++) {
      const s0 = (10 * k + shift) * dpr;
      const s1 = Math.min(
        (10 * k + shift + on) * dpr + rear,
        len.end((10 * k + shift + on) * dpr + rear),
      );
      if (s1 - s0 > TIE) run(s0, s1);
    }
  } else if (plant === 'dots-dashed')
    // Round caps: each 1.5 CSS run with a disk of its half-width at both ends.
    for (let k = 0; len.holds(5 * k * dpr); k++) {
      const s0 = 5 * k * dpr;
      const s1 = Math.min((5 * k + 1.5) * dpr, len.end((5 * k + 1.5) * dpr));
      if (s1 - s0 > TIE) run(s0, s1);
      shaft.push({ kind: 'disk', c: at(p, len.param(s0)), r: h });
      shaft.push({ kind: 'disk', c: at(p, len.param(s1)), r: h });
    }
  else {
    for (let k = 0; len.holds((4 * k + shift) * dpr); k++)
      if (plant !== 'dot-missing' || k !== PLANTED_DOT)
        shaft.push({ kind: 'disk', c: at(p, len.param((4 * k + shift) * dpr)), r: h });
    if (plant === 'dot-extra' && len.holds((4 * PLANTED_DOT + 2) * dpr))
      shaft.push({ kind: 'disk', c: at(p, len.param((4 * PLANTED_DOT + 2) * dpr)), r: h });
  }
  const strike: Prim[] = [];
  const bars: Bar[] = [];
  if (plant === 'strike-all' || (struck && plant !== 'strike-none')) {
    const t = len.param(len.length / 2 + (plant === 'strike-shift' ? 2 * dpr : 0));
    const u = len.length === 0 ? axis : tangent(p, t, axis);
    const c = at(p, t);
    const turn = plant === 'strike-angle' ? Math.PI / 4 : Math.PI / 3;
    for (const a of [turn, -turn]) {
      const v = {
        x: u.x * Math.cos(a) - u.y * Math.sin(a),
        y: u.x * Math.sin(a) + u.y * Math.cos(a),
      };
      strike.push(...bar(c, v, 4 * dpr, h));
      bars.push({
        a: { x: c.x - v.x * 4 * dpr, y: c.y - v.y * 4 * dpr },
        b: { x: c.x + v.x * 4 * dpr, y: c.y + v.y * 4 * dpr },
        h,
      });
    }
  }
  return { shaft, strike, bars };
};

/** A centreline's styled shaft, then its strike (k3st Y1–Y2): `styledParts` joined. */
export const styledPath = (p: Path, o: Parameters<typeof styledParts>[1]): Prim[] => {
  const { shaft, strike } = styledParts(p, o);
  return [...shaft, ...strike];
};

/**
 * One line's styled parts (k3st Y1–Y3): `styledParts` over R6's centreline and its head; highlighted at 2.5 CSS (2 under
 * `hl-width`).
 */
export const styledLineParts = (
  line: LineInput,
  dpr: number,
  lineWidth: number,
  plant: StylePlant | ScenePlant | null = null,
  zoom = 1,
  canvas: { W: number; H: number } | null = null,
): { shaft: Prim[]; strike: Prim[]; bars: Bar[]; head: Prim } => {
  const w = line.highlighted ? (plant === 'hl-width' ? 2 : HIGHLIGHT_WIDTH) : lineWidth;
  const r6 = expectLine({
    a: line.a,
    b: line.b,
    radius: line.radius,
    bend: line.bend,
    dpr,
    lineWidth: w,
  });
  const stroke = r6.stroke as Prim;
  if (stroke.kind !== 'stroke' && stroke.kind !== 'curve')
    throw new Error('glref: a shaft is a stroke or a curve');
  const axisLength = Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y);
  const axis = { x: (line.b.x - line.a.x) / axisLength, y: (line.b.y - line.a.y) / axisLength };
  const { shaft, strike, bars } = styledParts(
    { a: stroke.a, c: stroke.kind === 'curve' ? stroke.c : null, b: stroke.b },
    {
      kind: line.kind,
      superseded: line.superseded,
      dpr,
      h: (w / 2) * dpr,
      axis,
      plant,
      zoom,
      canvas,
    },
  );
  return { shaft, strike, bars, head: r6.head };
};

/** One line's styled primitives (k3st Y1–Y3): its shaft, its strike, then its head. */
export const styledLine = (line: LineInput, dpr: number, lineWidth: number): Prim[] => {
  const { shaft, strike, head } = styledLineParts(line, dpr, lineWidth);
  return [...shaft, ...strike, head];
};
