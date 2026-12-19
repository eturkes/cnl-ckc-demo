// k3st part 4b2 (`## Controls` `phase-restart`, `phase-zoom`): the gold of the phase plants — a patterned shaft whose pattern
// restarts at given arc lengths of P (each of P's equal-parameter pieces, each screen-tile edge P crosses, each place P
// enters the canvas), or runs in model px (scaled by the zoom). Built from the gold's own arc length (`styles.mjs`); glref
// builds the same defects apart (`glref-styles.ts` `styledParts`), so the two constructions meet only in the grade.
import { TIE, arcLength, atLength, pointAt, runPrimitive } from './styles.mjs';

/**
 * @typedef {import('./styles.mjs').Path} Path
 * @typedef {import('./fidelity.mjs').Primitive} Primitive
 */

/** `phase-piece`: P's equal-parameter pieces. */
export const PIECES = 8;
/** `phase-tile`: the screen tiles' side, CSS px, from the canvas's corner. */
export const TILE = 64;

/**
 * The parameters in (0, 1) where one coordinate of P meets the value v: a(1 − t)² + 2c(1 − t)t + bt² = v, or the
 * straight a + (b − a)t = v.
 *
 * @param {number} a @param {number | null} c @param {number} b @param {number} v @returns {number[]}
 */
const meets = (a, c, b, v) => {
  if (c === null) return b === a ? [] : [(v - a) / (b - a)];
  const [A, B, C] = [a - 2 * c + b, 2 * (c - a), a - v];
  if (Math.abs(A) < 1e-12) return B === 0 ? [] : [-C / B];
  const d = B * B - 4 * A * C;
  if (d < 0) return [];
  const r = Math.sqrt(d);
  return [(-B - r) / (2 * A), (-B + r) / (2 * A)];
};

/**
 * The arc lengths, device px, where a phase plant restarts P's pattern: 0, then each restart strictly inside P, ascending.
 * `phase-piece` = P's `PIECES` equal-parameter pieces; `phase-tile` = each crossing of a `TILE`-CSS-px grid line from
 * the canvas's corner; `phase-clip` = each place P passes from outside the canvas to inside it; any other plant = 0 alone.
 *
 * @param {Path} p device px, canvas coordinates
 * @param {string} plant
 * @param {{ dpr: number, canvas?: { width: number, height: number } }} at  `canvas`: device px (`phase-clip`)
 */
export const restarts = (p, plant, { dpr, canvas }) => {
  /** @type {number[]} */
  let ts = [];
  if (plant === 'phase-piece') ts = Array.from({ length: PIECES - 1 }, (_, k) => (k + 1) / PIECES);
  else if (plant === 'phase-tile') {
    const step = TILE * dpr;
    for (const axis of /** @type {const} */ (['x', 'y'])) {
      const vs = [p.a[axis], p.b[axis], ...(p.c === null ? [] : [p.c[axis]])];
      for (let k = Math.ceil(Math.min(...vs) / step); k * step <= Math.max(...vs); k++)
        ts.push(...meets(p.a[axis], p.c?.[axis] ?? null, p.b[axis], k * step));
    }
  } else if (plant === 'phase-clip') {
    if (canvas === undefined) throw new Error('phase-clip: no canvas');
    const inside = (/** @type {number} */ t) => {
      const q = pointAt(p, t);
      return q.x >= 0 && q.y >= 0 && q.x <= canvas.width && q.y <= canvas.height;
    };
    for (const [axis, v] of /** @type {const} */ ([
      ['x', 0],
      ['x', canvas.width],
      ['y', 0],
      ['y', canvas.height],
    ]))
      for (const t of meets(p.a[axis], p.c?.[axis] ?? null, p.b[axis], v))
        if (t > 0 && t < 1 && inside(Math.min(1, t + 1e-9)) && !inside(Math.max(0, t - 1e-9)))
          ts.push(t);
  }
  const total = arcLength(p);
  const inner = ts
    .filter((t) => t > 0 && t < 1)
    .map((t) => arcLength(p, t))
    .filter((s) => s > 0 && s < total)
    .sort((m, n) => m - n);
  return [0, ...inner.filter((s, i) => i === 0 || s - (inner[i - 1] ?? 0) > 1e-9)];
};

/**
 * A patterned line's shaft under a phase plant (k3st Y1's pattern otherwise): the implementation's butt runs 6 on / 10
 * CSS or the supporting kind's disks 4 CSS apart, both `scale`× their size, restarting at each of `starts` — a piece's
 * runs clipped at the next start, its disks before it; the last piece's ends as Y1's (a disk on |P| within its tie).
 *
 * @param {Path} p @param {'implementation' | 'supporting'} kind @param {number} h @param {number} dpr
 * @param {readonly number[]} starts  `restarts`' arc lengths, device px @param {number} [scale]
 * @returns {Primitive[]}
 */
export const phasedShaft = (p, kind, h, dpr, starts, scale = 1) => {
  const total = arcLength(p);
  /** @type {Primitive[]} */
  const out = [];
  for (const [j, r] of starts.entries()) {
    const next = starts[j + 1];
    if (kind === 'implementation')
      for (let k = 0; ; k++) {
        const s0 = r + 10 * k * scale * dpr;
        if (next === undefined ? s0 > total + TIE : s0 >= next) break;
        const s1 = Math.min(s0 + 6 * scale * dpr, next ?? total);
        if (s1 - s0 > TIE)
          out.push(runPrimitive(p, { t0: atLength(p, s0), t1: atLength(p, s1) }, h));
      }
    else {
      const count =
        next === undefined
          ? Math.floor((total - r) / dpr / (4 * scale) + 1e-9) + 1
          : Math.ceil((next - r) / dpr / (4 * scale) - 1e-9);
      for (let k = 0; k < count; k++)
        out.push({ kind: 'disk', c: pointAt(p, atLength(p, r + 4 * k * scale * dpr)), r: h });
    }
  }
  return out;
};
