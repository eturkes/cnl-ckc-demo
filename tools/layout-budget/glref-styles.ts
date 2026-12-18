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
 * k3st Y3 + Y4 (`g4.md` `### Line styles`): the style state glref holds. Each call validates its whole
 * array before it writes, so a refused call leaves the state as it was; `show` clears the highlight and keeps
 * the kinds; `destroy` drops both. A highlighted line that `kinds` hides keeps its place in the set.
 *
 * @param name the arm a refusal names
 */
export const lineStyles = (name: string) => {
  let lit: ReadonlySet<string> | null = null;
  let on: ReadonlySet<string> | null = null;
  return {
    show: () => {
      lit = null;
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
      lit = ids === null ? null : new Set(ids as string[]);
    },
    kinds: (next: unknown) => {
      if (!Array.isArray(next))
        throw new TypeError(`${name}: kinds takes an array of document kinds`);
      const unknown: unknown = next.find((k) => !(KINDS as readonly unknown[]).includes(k));
      if (unknown !== undefined)
        throw new Error(`${name}: unknown line kind ${JSON.stringify(unknown)}`);
      on = new Set(next as string[]);
    },
    /** Whether a line draws highlighted. */
    lit: (id: string) => lit?.has(id) === true,
    /** Whether the full view draws a line of this kind. */
    drawn: (kind: string) => on === null || on.has(kind),
    state: () => ({
      highlight: lit === null ? null : [...lit],
      kinds: on === null ? null : [...on],
    }),
    destroy: () => {
      lit = null;
      on = null;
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
 * A centreline's styled shaft and strike (k3st Y1–Y2), device px: `h` = half the line's width, `axis` = the source →
 * target unit direction (the strike's axis at |P| = 0).
 */
export const styledPath = (
  p: Path,
  {
    kind,
    superseded,
    dpr,
    h,
    axis,
  }: { kind: Kind; superseded: boolean; dpr: number; h: number; axis: P },
): Prim[] => {
  const len = reader(p);
  const out: Prim[] = [];
  if (kind === 'recommendation')
    out.push(
      p.c === null
        ? { kind: 'stroke', a: p.a, b: p.b, h }
        : { kind: 'curve', a: p.a, c: p.c, b: p.b, h },
    );
  else if (kind === 'implementation')
    for (let k = 0; len.holds(10 * k * dpr); k++) {
      const s0 = 10 * k * dpr;
      const s1 = Math.min((10 * k + 6) * dpr, len.end((10 * k + 6) * dpr));
      if (!(s1 - s0 > TIE)) continue;
      const [t0, t1] = [len.param(s0), len.param(s1)];
      out.push(
        p.c === null
          ? { kind: 'stroke', a: at(p, t0), b: at(p, t1), h }
          : { kind: 'sweep', a: p.a, c: p.c, b: p.b, h, t0, t1 },
      );
    }
  else
    for (let k = 0; len.holds(4 * k * dpr); k++)
      out.push({ kind: 'disk', c: at(p, len.param(4 * k * dpr)), r: h });
  if (superseded) {
    const t = len.param(len.length / 2);
    const u = len.length === 0 ? axis : tangent(p, t, axis);
    const c = at(p, t);
    for (const turn of [Math.PI / 3, -Math.PI / 3]) {
      const v = {
        x: u.x * Math.cos(turn) - u.y * Math.sin(turn),
        y: u.x * Math.sin(turn) + u.y * Math.cos(turn),
      };
      out.push(...bar(c, v, 4 * dpr, h));
    }
  }
  return out;
};

/** One line's styled primitives (k3st Y1–Y3): `styledPath` over R6's centreline, then its head; highlighted at 2.5 CSS. */
export const styledLine = (line: LineInput, dpr: number, lineWidth: number): Prim[] => {
  const w = line.highlighted ? HIGHLIGHT_WIDTH : lineWidth;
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
  return [
    ...styledPath(
      { a: stroke.a, c: stroke.kind === 'curve' ? stroke.c : null, b: stroke.b },
      { kind: line.kind, superseded: line.superseded, dpr, h: (w / 2) * dpr, axis },
    ),
    r6.head,
  ];
};
