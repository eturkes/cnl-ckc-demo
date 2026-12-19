// k3st part 4c (`## Controls` forced 2D): styles2d's native route and its Canvas 2D state plants (`raster-prims.ts`
// `nativeCalls`), the gold's model of each plant (`k3-forced2d.mjs` `FORCED_2D_GOLD`) read live by the manifest on every
// canvas, the table binding each to its roster cases and witness, and the diagnostic line that grades nothing. The live
// firing beside the native clean twin is `pnpm layout:budget --fidelity --arm styles2d`'s forced-2D unit.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  FORCED_2D_GOLD,
  K3_FORCED_2D_CONTROLS,
  LEAKED_OFFSET,
  barAxes,
  dashSpans,
  dotSpots,
  nativeDiagnostic,
} from '../tools/layout-budget/k3-forced2d.mjs';
import { controlManifest, styleControlsAt } from '../tools/layout-budget/k3-plants.mjs';
import { ROSTER } from '../tools/layout-budget/k3-roster.mjs';
import {
  FORCED_2D_PLANTS,
  type Forced2dPlant,
  type NativeCall,
  type NativeLine,
  nativeCalls,
} from '../tools/layout-budget/raster-prims.ts';
import { holds } from './support/property.ts';

type Point = { x: number; y: number };
const PAINT = {
  edge: [40, 90, 160],
  highlight: [214, 120, 20],
  dot: [200, 60, 50],
  surface: [240, 236, 228],
};
const CANVASES = [
  { width: 288, height: 320, dpr: 2 },
  { width: 343, height: 440, dpr: 3 },
  { width: 1152, height: 660, dpr: 1 },
] as const;

const coordinate = fc.integer({ min: -40_000, max: 40_000 }).map((n) => n / 100);
const point = fc.record({ x: coordinate, y: coordinate });
const half = fc.integer({ min: 1, max: 40 }).map((n) => n / 8);
const nativeLine: fc.Arbitrary<NativeLine> = fc
  .record({
    kind: fc.constantFrom('recommendation', 'implementation', 'supporting'),
    lit: fc.boolean(),
    a: point,
    c: fc.option(point, { nil: null }),
    b: point,
    h: half,
    struck: fc.boolean(),
    headed: fc.boolean(),
  })
  .map(({ kind, lit, a, c, b, h, struck, headed }) => ({
    kind,
    lit,
    path:
      c === null ? { kind: 'stroke' as const, a, b, h } : { kind: 'curve' as const, a, c, b, h },
    bars: struck
      ? [
          { a, b: c ?? b, h },
          { a: b, b: a, h },
        ]
      : [],
    head: headed ? { kind: 'polygon' as const, p: [a, b, c ?? a] } : null,
  }));
const ratio = fc.constantFrom(1, 2, 3);

/** Y1's state per kind (k3st `g4.md` `### Line styles`), device px. */
const y1 = (kind: NativeLine['kind'], r: number) =>
  kind === 'implementation'
    ? { dash: [6 * r, 4 * r], cap: 'butt' }
    : kind === 'supporting'
      ? { dash: [0, 4 * r], cap: 'round' }
      : { dash: [], cap: 'butt' };
/** The k3st order: the unhighlighted lines, then the highlighted, each kept in its own order. */
const ordered = (lines: readonly NativeLine[]) => [
  ...lines.filter((l) => !l.lit),
  ...lines.filter((l) => l.lit),
];
const shaftOf = (l: NativeLine) => {
  if (l.path.kind !== 'stroke' && l.path.kind !== 'curve')
    throw new Error('a shaft is a stroke or a curve');
  return l.path;
};
/** Each line's calls, cut from the flat list by the contract's shape: a shaft, its bars, its head; a clip around them. */
const perLine = (lines: readonly NativeLine[], calls: readonly NativeCall[], clipped = false) => {
  let i = 0;
  return ordered(lines).map((l) => {
    const n = 1 + l.bars.length + (l.head === null ? 0 : 1) + (clipped ? 2 : 0);
    const own = calls.slice(i, i + n);
    i += n;
    return { line: l, calls: own };
  });
};
const stroke = (c: NativeCall | undefined) => {
  if (c?.call !== 'stroke') throw new Error(`expected a stroke, got ${String(c?.call)}`);
  return c;
};

describe('k3st part 4c: forced-2D plants on styles2d', () => {
  it('F1 the native route draws each line as one shaft stroke under Y1, butt bars with no dash, then its head, in k3st order', () => {
    holds(
      fc.property(fc.array(nativeLine, { maxLength: 6 }), ratio, (lines, r) => {
        const calls = nativeCalls(lines, r);
        const count = lines.reduce((n, l) => n + 1 + l.bars.length + (l.head === null ? 0 : 1), 0);
        if (calls.length !== count) return false;
        return perLine(lines, calls).every(({ line, calls: own }) => {
          const token = line.lit ? '--graph-highlight' : '--graph-edge';
          const p = shaftOf(line);
          const s = stroke(own[0]);
          const end = s.ops[1];
          const want = y1(line.kind, r);
          const shaftOk =
            s.token === token &&
            s.width === 2 * p.h &&
            s.offset === 0 &&
            s.cap === want.cap &&
            JSON.stringify(s.dash) === JSON.stringify(want.dash) &&
            JSON.stringify(s.ops[0]) === JSON.stringify({ op: 'moveTo', args: [p.a.x, p.a.y] }) &&
            end !== undefined &&
            end.args.slice(-2).join() === [p.b.x, p.b.y].join();
          const barsOk = line.bars.every((b, k) => {
            const c = stroke(own[1 + k]);
            return (
              c.token === token &&
              c.width === 2 * b.h &&
              c.dash.length === 0 &&
              c.offset === 0 &&
              c.cap === 'butt' &&
              JSON.stringify(c.ops) ===
                JSON.stringify([
                  { op: 'moveTo', args: [b.a.x, b.a.y] },
                  { op: 'lineTo', args: [b.b.x, b.b.y] },
                ])
            );
          });
          const head = own[1 + line.bars.length];
          const headOk = line.head === null || (head?.call === 'fill' && head.token === token);
          return shaftOk && barsOk && headOk;
        });
      }),
    );
  });

  /** Each plant's declared change to a line's clean calls (the plant's definition, `## Controls` forced 2D). */
  const declared: Record<
    Forced2dPlant,
    (l: NativeLine, clean: NativeCall[], r: number) => NativeCall[]
  > = {
    '2d-offset': (l, clean, r) =>
      clean.map((c, k) =>
        k === 0 && c.call === 'stroke' && l.kind !== 'recommendation' ? { ...c, offset: 2 * r } : c,
      ),
    '2d-strike-dash': (l, clean, r) =>
      clean.map((c, k) =>
        k >= 1 && k <= l.bars.length && c.call === 'stroke'
          ? { ...c, dash: y1(l.kind, r).dash, cap: y1(l.kind, r).cap as 'butt' | 'round' }
          : c,
      ),
    '2d-rec-dash': (l, clean, r) =>
      clean.map((c, k) =>
        k === 0 && c.call === 'stroke' && l.kind === 'recommendation'
          ? { ...c, dash: [6 * r, 4 * r] }
          : c,
      ),
    '2d-cap-round': (l, clean) =>
      clean.map((c, k) =>
        k === 0 && c.call === 'stroke' && l.kind === 'implementation' ? { ...c, cap: 'round' } : c,
      ),
    '2d-cap-butt': (l, clean) =>
      clean.map((c, k) =>
        k === 0 && c.call === 'stroke' && l.kind === 'supporting' ? { ...c, cap: 'butt' } : c,
      ),
    '2d-clip': (l, clean) => {
      const p = shaftOf(l);
      const xs = [p.a.x, p.b.x];
      const ys = [p.a.y, p.b.y];
      if (p.kind === 'curve')
        for (let i = 1; i < 1000; i++) {
          const t = i / 1000;
          xs.push((1 - t) * (1 - t) * p.a.x + 2 * (1 - t) * t * p.c.x + t * t * p.b.x);
          ys.push((1 - t) * (1 - t) * p.a.y + 2 * (1 - t) * t * p.c.y + t * t * p.b.y);
        }
      return [
        {
          call: 'clip',
          rect: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
        },
        ...clean,
        { call: 'restore' },
      ];
    },
    '2d-reverse': (l, clean) =>
      clean.map((c, k) => {
        if (k !== 0 || c.call !== 'stroke' || l.kind === 'recommendation') return c;
        const p = shaftOf(l);
        return {
          ...c,
          ops: [
            { op: 'moveTo', args: [p.b.x, p.b.y] },
            p.kind === 'curve'
              ? { op: 'quadraticCurveTo', args: [p.c.x, p.c.y, p.a.x, p.a.y] }
              : { op: 'lineTo', args: [p.a.x, p.a.y] },
          ],
        };
      }),
  };

  it.each(FORCED_2D_PLANTS)(
    'F2 %s changes its declared state on its declared lines alone, line by line',
    (plant) => {
      holds(
        fc.property(fc.array(nativeLine, { maxLength: 6 }), ratio, (lines, r) => {
          const clean = perLine(lines, nativeCalls(lines, r));
          const planted = perLine(lines, nativeCalls(lines, r, plant), plant === '2d-clip');
          return planted.every(({ line, calls }, i) => {
            const want = declared[plant](line, clean[i]?.calls ?? [], r);
            if (plant !== '2d-clip') return JSON.stringify(calls) === JSON.stringify(want);
            // The clip's box: the centreline's, a quadratic's extremes included (sampled here, solved in the arm).
            const [got, box] = [calls[0], want[0]];
            if (got?.call !== 'clip' || box?.call !== 'clip') return false;
            const close = got.rect.every((v, k) => Math.abs(v - (box.rect[k] ?? NaN)) < 1e-3);
            return close && JSON.stringify(calls.slice(1)) === JSON.stringify(want.slice(1));
          });
        }),
      );
    },
  );

  it('F3 the plant lists agree: the arm, the gold and the control table name the same plants', () => {
    expect(Object.keys(FORCED_2D_GOLD).sort()).toEqual([...FORCED_2D_PLANTS].sort());
    expect(Object.keys(K3_FORCED_2D_CONTROLS).sort()).toEqual([...FORCED_2D_PLANTS].sort());
    const names = new Set(ROSTER.filter((c) => c.heldOut !== true).map((c) => c.name));
    for (const families of Object.values(K3_FORCED_2D_CONTROLS))
      for (const f of families) for (const c of f.cases) expect(names.has(c), c).toBe(true);
    // 2 CSS px = half the dots' step (the phase witness's strongest), as the arm leaves it set.
    expect(LEAKED_OFFSET).toBe(2);
    // The table's shape, literally (as P3 pins tier I's): a family dropped or moved, a canvas left out (`dprs`, which the
    // manifest cannot hold to the gold) or a cell declared blind fails here, never silently in the harness's own count.
    const every = [
      '2d-offset (dashes): straight-imp',
      '2d-offset (dots): straight-sup',
      '2d-strike-dash (dashes): struck-imp',
      '2d-strike-dash (dots): struck-sup',
      '2d-rec-dash: hl-core',
      '2d-cap-round: straight-imp',
      '2d-cap-butt: straight-sup',
      '2d-clip (axis-aligned): straight-rec',
      '2d-clip (curved): curved-rec',
      '2d-reverse (dashes): straight-imp',
      '2d-reverse (dots): terminal-sup-106',
    ];
    const at = (dpr: number) => styleControlsAt(dpr, K3_FORCED_2D_CONTROLS);
    expect([2, 3, 1].map((dpr) => at(dpr).map((f) => `${f.name}: ${f.cases.join(', ')}`))).toEqual([
      every,
      every,
      every.filter((f) => !f.startsWith('2d-cap-round')),
    ]);
    expect(
      [2, 3, 1].map((dpr) =>
        at(dpr).flatMap((f) => (f.blind.length > 0 ? [[f.name, f.blind]] : [])),
      ),
    ).toEqual([[['2d-clip (curved)', [0]]], [], [['2d-clip (curved)', [0]]]]);
    expect(
      Object.entries(K3_FORCED_2D_CONTROLS).flatMap(([plant, families]) =>
        families.flatMap((f) => (f.dprs === undefined ? [] : [[plant, f.dprs]])),
      ),
    ).toEqual([['2d-cap-round', [2, 3]]]);
  });

  it('F4 the gold plants lay native dashing literally on a straight |P| = 104 CSS line at DPR 2', () => {
    const line = (total: number) =>
      ({ total, path: { a: { x: 0, y: 0 }, c: null, b: { x: total, y: 0 } } }) as never;
    // lineDashOffset 2: the pattern entered 2 px in, runs [10k − 2, 10k + 4] CSS ∩ [0, |P|]; dots at 4k + 2.
    expect(dashSpans(line(208), 2, { offset: 2 }).slice(0, 3)).toEqual([
      [0, 8],
      [16, 28],
      [36, 48],
    ]);
    expect(dotSpots(line(208), 2, { offset: 2 }).slice(0, 3)).toEqual([4, 12, 20]);
    // Laid tip → source: the first run from the tip, the last cut at the source.
    const back = dashSpans(line(208), 2, { reverse: true });
    expect(back[0]).toEqual([196, 208]);
    expect(back.at(-1)).toEqual([0, 8]);
    expect(dotSpots(line(212), 2, { reverse: true }).slice(0, 2)).toEqual([212, 204]);
    // The strike's bars: 8 CSS each, centred on P(|P|/2), turned ±60°, each from its start end.
    const [up, down] = barAxes(line(208), 2) as { a: Point; v: Point }[];
    expect(up?.a.x).toBeCloseTo(104 - 8 * Math.cos(Math.PI / 3), 9);
    expect(up?.a.y).toBeCloseTo(-8 * Math.sin(Math.PI / 3), 9);
    expect(down?.a.y).toBeCloseTo(8 * Math.sin(Math.PI / 3), 9);
  });

  // The manifest per canvas and family: the gold's plant moves a pixel of every case and its witness refuses it beyond
  // the clean raster there, and a declared blind cell stays blind on the gold.
  describe.each(CANVASES)('F5 the manifest at %o', (canvas) => {
    const families = styleControlsAt(canvas.dpr, K3_FORCED_2D_CONTROLS);
    it.each(families.map((f) => [f.name, f] as const))(
      '%s reads live on the gold',
      (_name, family) => {
        const table = {
          [family.plant]: (K3_FORCED_2D_CONTROLS[family.plant] ?? []).filter(
            (f) =>
              (f.label === undefined ? family.plant : `${family.plant} (${f.label})`) ===
              family.name,
          ),
        };
        const [m] = controlManifest(canvas, PAINT, { table, plants: FORCED_2D_GOLD });
        expect(m?.vacuous).toEqual([]);
        for (const c of m?.cases ?? [])
          expect(
            c.blind ? c.fired.length === 0 : c.fired.length > 0,
            `${c.name}@${String(c.phase)}`,
          ).toBe(true);
      },
    );
  });

  it('F6 the native diagnostic reads measured whatever its faults, never a verdict', () => {
    const line = nativeDiagnostic([
      { name: 'roster:straight-sup', phase: 0.5, faults: ['band edge: 1 solid pixels off'] },
      { name: 'roster:straight-imp', phase: 0.5, faults: [] },
    ]);
    expect(line).toMatch(
      /^measured \(a diagnostic, never graded\) — 1\/2 cases within K3's bounds; off: roster:straight-sup@0\.5 band edge/u,
    );
    expect(nativeDiagnostic([])).toBe(
      "measured (a diagnostic, never graded) — 0/0 cases within K3's bounds",
    );
  });
});
