// k3st's styled whole-scene gold (`.agent/contracts/k3st.md` `## Gold`): `expectScene` with a style against
// production's U3 (`src/network/strokes.ts` `fanOffsets`, the oracle), styles.mjs's own primitives and, unstyled,
// R6's legal fans.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { METRICS } from '../src/network/geometry.ts';
import { fanOffsets } from '../src/network/strokes.ts';
import { expectLine, legalFans } from '../tools/layout-budget/fidelity.mjs';
import { expectScene } from '../tools/layout-budget/k3-scene.mjs';
import { HIGHLIGHT_WIDTH, styledPrimitives } from '../tools/layout-budget/styles.mjs';
import { holds } from './support/property.ts';

const KINDS = ['recommendation', 'implementation', 'supporting'] as const;
const camera = { zoom: 1, pan: { x: 0, y: 0 } };
const DPR = 2;

/** n concepts on a circle (no two coincide), `n<i>` at angle i. */
const nodesOf = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `n${String(i)}`,
    x: 200 + 120 * Math.cos((2 * Math.PI * i) / n),
    y: 200 + 120 * Math.sin((2 * Math.PI * i) / n),
  }));

/** A scene: n concepts, a layout order over them, lines between distinct concepts in commanded order. */
const scenes = fc.integer({ min: 2, max: 5 }).chain((n) =>
  fc.record({
    n: fc.constant(n),
    order: fc.shuffledSubarray(
      Array.from({ length: n }, (_, i) => i),
      { minLength: n, maxLength: n },
    ),
    lines: fc.array(
      fc
        .record({
          s: fc.nat(n - 1),
          t: fc.nat(n - 1),
          kind: fc.constantFrom(...KINDS),
          superseded: fc.boolean(),
          lit: fc.boolean(),
        })
        .filter((l) => l.s !== l.t),
      { minLength: 1, maxLength: 12 },
    ),
  }),
);

type Scene = {
  n: number;
  order: number[];
  lines: {
    s: number;
    t: number;
    kind: (typeof KINDS)[number];
    superseded: boolean;
    lit: boolean;
  }[];
};

const build = (sc: Scene, styled: boolean) => {
  const nodes = nodesOf(sc.n);
  const lines = sc.lines.map((l, k) => ({
    id: `l${String(k)}`,
    source: `n${String(l.s)}`,
    target: `n${String(l.t)}`,
    kind: l.kind,
    superseded: l.superseded,
  }));
  // The layout rank of concept i is its place in `order`.
  const rank = new Map(sc.order.map((i, r) => [`n${String(i)}`, r]));
  const lit = new Set(lines.filter((_, k) => sc.lines[k]?.lit === true).map((l) => l.id));
  return {
    nodes,
    lines,
    rank,
    lit,
    gold: expectScene({ nodes, lines, camera, dpr: DPR, style: styled ? { lit, rank } : null }),
  };
};

describe('styled scene gold', () => {
  it("SS1: each pair's U3 option is production's fanOffsets over the commanded order, its mirror the negation", () => {
    holds(
      fc.property(scenes, (sc) => {
        const { lines, rank, gold } = build(sc, true);
        const at = (id: string) => rank.get(id) ?? -1;
        const want = fanOffsets(lines.map((l) => ({ source: at(l.source), target: at(l.target) })));
        const index = new Map(lines.map((l, k) => [l.id, k]));
        const seen: string[] = [];
        for (const p of gold.pairs.values()) {
          const options = gold.optionsOf(p);
          expect(p.reverse).toEqual([]);
          expect(gold.searched(p)).toBe(p.forward.length > 1);
          expect(options.length).toBe(p.forward.length > 1 ? 2 : 1);
          for (const [i, id] of p.forward.entries()) {
            const bend = (want[index.get(id) ?? -1] ?? NaN) + 0;
            expect((options[0]?.forward[i] ?? NaN) + 0).toBe(bend);
            if (options[1] !== undefined)
              expect((options[1].forward[i] ?? NaN) + 0).toBe(-bend + 0);
          }
          seen.push(...p.forward);
        }
        expect(seen.sort()).toEqual(lines.map((l) => l.id).sort());
      }),
    );
  });

  it("SS2: a placed line carries its kind's styled primitives at its own width, a highlighted one Y3's 2.5 and its flag", () => {
    holds(
      fc.property(scenes, (sc) => {
        const { nodes, lines, lit, gold } = build(sc, true);
        const where = new Map(nodes.map((n) => [n.id, n]));
        for (const p of gold.pairs.values()) {
          const option = gold.optionsOf(p)[0];
          if (option === undefined) throw new Error('a pair without an option');
          for (const [i, placed] of gold.placed(p, option).entries()) {
            const l = lines.find((x) => x.id === placed.id);
            if (l === undefined) throw new Error(`no line ${placed.id}`);
            const [a, b] = [where.get(l.source), where.get(l.target)];
            if (a === undefined || b === undefined) throw new Error('no concept');
            const on = lit.has(l.id);
            const line = expectLine({
              a,
              b,
              radius: METRICS.dot / 2,
              bend: option.forward[i] ?? NaN,
              dpr: DPR,
              lineWidth: on ? HIGHLIGHT_WIDTH : METRICS.lineWidth,
            });
            const length = Math.hypot(b.x - a.x, b.y - a.y);
            expect(placed.lit).toBe(on);
            expect(placed.prims).toEqual(
              styledPrimitives(line, {
                kind: l.kind,
                superseded: l.superseded,
                dpr: DPR,
                axis: { x: (b.x - a.x) / length, y: (b.y - a.y) / length },
              }),
            );
          }
        }
      }),
    );
  });

  it("SS3: unstyled, a pair keeps R6's legal fans, searched only where it runs both ways, each line its stroke and head", () => {
    holds(
      fc.property(scenes, (sc) => {
        const { gold } = build(sc, false);
        for (const p of gold.pairs.values()) {
          const fans = legalFans(p.forward.length, p.reverse.length);
          expect(gold.searched(p)).toBe(p.reverse.length > 0);
          expect(gold.optionsOf(p)).toEqual(p.reverse.length > 0 ? fans : fans.slice(0, 1));
          for (const placed of gold.placed(p, fans[0] ?? { forward: [], reverse: [] })) {
            expect(placed.lit).toBe(false);
            expect(placed.prims).toEqual([placed.line.stroke, placed.line.head]);
          }
        }
      }),
    );
  });
});
