// k3st `## Controls` forced 2D (part 4c): the Canvas 2D state defects styles2d's native route plants
// (`raster-prims.ts` `FORCED_2D_PLANTS`), each modelled apart on the gold's own pieces for the manifest (`controlManifest`
// with this table and these plants), and the table binding each to its roster cases and named witness. The native route
// is the controls' clean twin (a diagnostic, never a positive: its own misses stay out of a refusal by `beyondClean`);
// the halo leak and a grader that reads the reported dash state are `layout:check`'s (styles2d draws no labels).
import { disks, every, headOf, strikeOf } from './k3-plants.mjs';
import { atLength, pointAt, runPrimitive, arcLength, tangentAt } from './styles.mjs';

/**
 * @typedef {import('./fidelity.mjs').Primitive} Primitive
 * @typedef {import('./k3-plants.mjs').GoldPlant} GoldPlant
 * @typedef {Parameters<NonNullable<GoldPlant['shaft']>>[0]} Line
 */

/** The `lineDashOffset` `2d-offset` leaves set, CSS px: half the dots' step, where their phase witness reads strongest. */
export const LEAKED_OFFSET = 2;

/** [s0, s1] device px of the line's P, butt-ended. @param {Line} l @param {number} s0 @param {number} s1 */
const span = (l, s0, s1) =>
  runPrimitive(l.path, { t0: atLength(l.path, s0), t1: atLength(l.path, s1) }, l.h);
/**
 * Native dashing as the browser lays it along the stroke: runs of `on` every `period` CSS px from the pattern's phase
 * `offset` (`lineDashOffset`), each ∩ [0, |P|]; `reverse` lays them from the tip.
 *
 * @param {Line} l @param {number} dpr @param {{ on?: number, period?: number, offset?: number, reverse?: boolean }} [o]
 * @returns {[number, number][]} device px along P from the source
 */
export const dashSpans = (l, dpr, { on = 6, period = 10, offset = 0, reverse = false } = {}) => {
  /** @type {[number, number][]} */
  const out = [];
  for (let k = 0; (period * k - offset) * dpr <= l.total; k++) {
    const [u0, u1] = [(period * k - offset) * dpr, (period * k - offset + on) * dpr];
    const [a, b] = [Math.max(0, u0), Math.min(l.total, u1)];
    if (b > a) out.push(reverse ? [l.total - b, l.total - a] : [a, b]);
  }
  return out;
};
/**
 * Native dots (zero-length dashes every 4 CSS px under a round cap) from the phase `offset`, `reverse` from the tip;
 * arc lengths device px along P from the source.
 *
 * @param {Line} l @param {number} dpr @param {{ offset?: number, reverse?: boolean }} [o]
 */
export const dotSpots = (l, dpr, { offset = 0, reverse = false } = {}) =>
  every(4, dpr, l, (((4 - offset) % 4) + 4) % 4).map((u) => (reverse ? l.total - u : u));
/** The line's strike bars' axes (Y2: length 8, ±60° from P's tangent at |P|/2), start → end. @param {Line} l @param {number} dpr */
export const barAxes = (l, dpr) => {
  const total = arcLength(l.path);
  const t = total === 0 ? 0 : atLength(l.path, total / 2);
  const [c, u] = [pointAt(l.path, t), tangentAt(l.path, t)];
  return [Math.PI / 3, -Math.PI / 3].map((turn) => {
    const v = {
      x: u.x * Math.cos(turn) - u.y * Math.sin(turn),
      y: u.x * Math.sin(turn) + u.y * Math.cos(turn),
    };
    return {
      a: { x: c.x - v.x * 4 * dpr, y: c.y - v.y * 4 * dpr },
      v,
    };
  });
};
/** @param {Line} l @param {readonly Primitive[]} shaft */
const withStrikeHead = (l, shaft) => [...shaft, ...strikeOf(l), ...headOf(l)];

/**
 * Each forced-2D plant on the gold's pieces (`controlManifest`'s `plants`): a line → its planted primitives
 * (`undefined` = unchanged), or a clip per line. Built from the gold's own arc length, never the arm's.
 *
 * @type {Readonly<Record<string, GoldPlant>>}
 */
export const FORCED_2D_GOLD = Object.freeze({
  '2d-offset': {
    shaft: (l, dpr) =>
      l.spec.kind === 'implementation'
        ? withStrikeHead(
            l,
            dashSpans(l, dpr, { offset: LEAKED_OFFSET }).map(([a, b]) => span(l, a, b)),
          )
        : l.spec.kind === 'supporting'
          ? withStrikeHead(l, disks(l, dotSpots(l, dpr, { offset: LEAKED_OFFSET })))
          : undefined,
  },
  // Each bar stroked from its start under the line's dash list and cap: implementation [6, 4] keeps [0, 6] of 8; the
  // dotted [0, 4] round leaves a dot at 0 and 4 (none at 8: native dashing is end-exclusive at an exact multiple).
  '2d-strike-dash': {
    shaft: (l, dpr) => {
      if (strikeOf(l).length === 0 || l.spec.kind === 'recommendation') return undefined;
      const unstruck = l.prims.filter((p) => !strikeOf(l).includes(p));
      const bars = barAxes(l, dpr).flatMap(({ a, v }) =>
        l.spec.kind === 'implementation'
          ? [
              /** @type {Primitive} */ ({
                kind: 'stroke',
                a,
                b: { x: a.x + v.x * 6 * dpr, y: a.y + v.y * 6 * dpr },
                h: l.h,
              }),
            ]
          : [0, 4].map(
              (s) =>
                /** @type {Primitive} */ ({
                  kind: 'disk',
                  c: { x: a.x + v.x * s * dpr, y: a.y + v.y * s * dpr },
                  r: l.h,
                }),
            ),
      );
      return [...unstruck, ...bars];
    },
  },
  '2d-rec-dash': {
    shaft: (l, dpr) =>
      l.spec.kind === 'recommendation'
        ? withStrikeHead(
            l,
            dashSpans(l, dpr).map(([a, b]) => span(l, a, b)),
          )
        : undefined,
  },
  '2d-cap-round': {
    shaft: (l, dpr) =>
      l.spec.kind === 'implementation'
        ? withStrikeHead(
            l,
            dashSpans(l, dpr).flatMap(([a, b]) => [span(l, a, b), ...disks(l, [a, b])]),
          )
        : undefined,
  },
  '2d-cap-butt': {
    shaft: (l) => (l.spec.kind === 'supporting' ? withStrikeHead(l, []) : undefined),
  },
  '2d-clip': {
    clip: (l) => {
      const { a, c, b } = l.path;
      const xs = [a.x, b.x];
      const ys = [a.y, b.y];
      if (c !== null)
        for (const [v, p, q, r] of /** @type {const} */ ([
          [xs, a.x, c.x, b.x],
          [ys, a.y, c.y, b.y],
        ])) {
          const d = p - 2 * q + r;
          const t = d === 0 ? -1 : (p - q) / d;
          if (t > 0 && t < 1) v.push((1 - t) * (1 - t) * p + 2 * (1 - t) * t * q + t * t * r);
        }
      return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
    },
  },
  '2d-reverse': {
    shaft: (l, dpr) =>
      l.spec.kind === 'implementation'
        ? withStrikeHead(
            l,
            dashSpans(l, dpr, { reverse: true }).map(([a, b]) => span(l, a, b)),
          )
        : l.spec.kind === 'supporting'
          ? withStrikeHead(l, disks(l, dotSpots(l, dpr, { reverse: true })))
          : undefined,
  },
});

/**
 * The native route's roster read as the diagnostic (k3st `## Positives`: a cross-check on the same fixtures, never a
 * positive): a `measured` line — the cases within K3's bounds, then each other case with its first fault — that grades
 * nothing; the harness never reads it into a verdict or the exit status.
 *
 * @param {readonly { name: string, phase: number, faults: readonly string[] }[]} cases
 */
export const nativeDiagnostic = (cases) => {
  const off = cases.filter((c) => c.faults.length > 0);
  return `measured (a diagnostic, never graded) — ${String(cases.length - off.length)}/${String(cases.length)} cases within K3's bounds${off.length === 0 ? '' : `; off: ${off.map((c) => `${c.name}@${String(c.phase)} ${c.faults[0] ?? ''}`).join('; ')}`}`;
};

/**
 * k3st `## Controls` forced 2D, tier I on styles2d's native route: each plant → its case families, each family its roster
 * cases at both graded origins and the witness that must refuse the plant there beyond the native route's clean case.
 * The shape is `K3_STYLE_CONTROLS`'s, read by `styleControlsAt` and `controlManifest`.
 *
 * @type {import('./k3-plants.mjs').StyleControlTable}
 */
export const K3_FORCED_2D_CONTROLS = Object.freeze({
  '2d-offset': [
    {
      label: 'dashes',
      cases: ['straight-imp'],
      expect: /^dash l\d+#run\d+ (front|rear) edge off/u,
    },
    { label: 'dots', cases: ['straight-sup'], expect: /^harmonic l\d+: phase sign/u },
  ],
  '2d-strike-dash': [
    {
      label: 'dashes',
      cases: ['struck-imp'],
      expect: /^lobe l\d+#strike\/\d: (mass|centroid) off/u,
    },
    { label: 'dots', cases: ['struck-sup'], expect: /^lobe l\d+#strike\/\d: (mass|centroid) off/u },
  ],
  // A 1.5 CSS px line holds no solid pixel on the integer grid at DPR 1 and 2, so the dashed recommendation reads on the
  // highlighted core's width slabs.
  '2d-rec-dash': [{ cases: ['hl-core'], expect: /^core l\d+#core slab \d+ width off/u }],
  // At DPR 1 a 1.5 px line's round cap adds 0.75 px a run end, which the edge witness's 0.5 px bound reads at 0.52–0.58 on
  // the gold and Chrome's CPU raster left under it at origin +.5: bound at DPR 2 and 3, DPR 1 unmeasured.
  '2d-cap-round': [
    {
      cases: ['straight-imp'],
      expect: /^dash l\d+#run\d+ (front|rear) edge off/u,
      dprs: [2, 3],
    },
  ],
  '2d-cap-butt': [{ cases: ['straight-sup'], expect: /^dot l\d+#dot\d+: mass off/u }],
  // An axis-aligned line's box has no height: the clip takes it whole. On the curved pair each head's clipped wing lies
  // under its sibling's head, so on the integer grid at DPR 1 and 2 the bulge's outer half-width alone moves, no solid pixel.
  '2d-clip': [
    { label: 'axis-aligned', cases: ['straight-rec'], expect: /^band edge: /u },
    {
      label: 'curved',
      cases: ['curved-rec'],
      expect: /^band edge: /u,
      blind: [
        { dpr: 1, phase: 0 },
        { dpr: 2, phase: 0 },
      ],
    },
  ],
  '2d-reverse': [
    {
      label: 'dashes',
      cases: ['straight-imp'],
      expect: /^dash l\d+#run\d+ (front|rear) edge off/u,
    },
    { label: 'dots', cases: ['terminal-sup-106'], expect: /^harmonic l\d+: phase sign/u },
  ],
});
