// The gold's shortcuts change no value (`tools/layout-budget/fidelity.mjs`, `.agent/contracts/k3st.md` part 7): a covered
// point read off one primitive, a map patched where two scenes part, and a ranking that skips what its candidates share.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  beyondMoved,
  bounds,
  curve,
  gridOf,
  missSplit,
  sdf,
  solidsOf,
} from '../tools/layout-budget/fidelity.mjs';
import { holds } from './support/property.ts';

type Prim = Parameters<typeof sdf>[0];

const W = 30;
const H = 24;
const AT = { x: 7, y: -3 };
const REGION = { left: AT.x, top: AT.y, right: AT.x + W, bottom: AT.y + H };
const coord = fc.double({ min: -20, max: 60, noNaN: true });
const point = fc.record({ x: coord, y: coord });
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y) > 1;

/** What a line draws: a shaft, straight or bent, and a head; or a dotted line's disk. */
const prim: fc.Arbitrary<Prim> = fc.oneof(
  fc
    .tuple(point, point, fc.constantFrom(0.75, 1.5, 2.25, 6))
    .filter(([a, b]) => apart(a, b))
    .map(([a, b, h]) => ({ kind: 'stroke' as const, a, b, h })),
  // Bent by at most 8 px, as a fan's lines are: a few pieces.
  fc
    .tuple(point, point, fc.integer({ min: -16, max: 16 }), fc.constantFrom(1.5, 2.25, 6))
    .filter(([a, b]) => apart(a, b))
    .map(([a, b, bend, h]) =>
      curve(a, { x: (a.x + b.x) / 2 + bend, y: (a.y + b.y) / 2 - bend }, b, h),
    ),
  fc.tuple(point, fc.constantFrom(1.5, 4.5, 12)).map(([c, r]) => ({ kind: 'disk' as const, c, r })),
  fc
    .tuple(
      point,
      fc.double({ min: 2, max: 14, noNaN: true }),
      fc.double({ min: 2, max: 14, noNaN: true }),
    )
    .map(([o, w, h]) => ({
      kind: 'polygon' as const,
      p: [o, { x: o.x + w, y: o.y + h / 2 }, { x: o.x, y: o.y + h }],
    })),
);
const prims = (max: number) => fc.array(prim, { maxLength: max });
const BG = [250, 250, 250];
const INK = [
  [90, 100, 110],
  [200, 40, 60],
];
/** Two paint groups: the scene's own primitives, then those it draws in one place or another. */
const scene = (still: readonly (readonly Prim[])[], moved: readonly Prim[]) =>
  INK.map((colour, k) => ({
    name: `group ${String(k)}`,
    colour,
    prims: [...(still[k] ?? []), ...(k === 0 ? moved : [])],
  }));

describe('a grid’s cover', () => {
  it('K7.1 a point is covered exactly when the union’s distance is not above 0, whatever point was asked before it', () => {
    holds(
      fc.property(
        prims(6),
        fc.array(point, { minLength: 2, maxLength: 30 }),
        fc.constantFrom(0, 1, 2),
        (own, points, reach) => {
          const grid = gridOf(own, reach);
          // Each point again right after a near one: the atom that covered the last point is tried first.
          const asked = points.flatMap(({ x, y }) =>
            [0, 0.4, 3].map((step) => [x + step, y] as const),
          );
          expect(asked.map(([x, y]) => grid.covers(x, y))).toEqual(
            asked.map(([x, y]) => !(grid.sdf(x, y) > 0)),
          );
        },
      ),
    );
  });

  it('K7.2 the last covering atom outlives neither its own reach nor its cell', () => {
    const grid = gridOf(
      [
        { kind: 'disk', c: { x: 8, y: 8 }, r: 3 },
        { kind: 'disk', c: { x: 24, y: 8 }, r: 3 },
      ],
      1,
    );
    const asked = [
      [8, 8],
      [14, 8],
      [24, 8],
      [24, 30],
      [8, 8],
      [5, 8],
      [4.9, 8],
    ] as const;
    expect(asked.map(([x, y]) => grid.covers(x, y))).toEqual([
      true,
      false,
      true,
      false,
      true,
      true,
      false,
    ]);
  });
});

describe('a map patched from another scene’s', () => {
  it('K7.3 equals the map read whole, for any primitives that leave, enter or stay', () => {
    holds(
      fc.property(prims(4), prims(3), prims(3), prims(3), (edge, fills, before, after) => {
        const from = solidsOf(W, H, AT, scene([edge, fills], before));
        const to = scene([edge, fills], after);
        const kept = Int16Array.from(from);
        const patched = solidsOf(W, H, AT, to, { map: from, moved: [...before, ...after] });
        expect([[...patched], [...from]]).toEqual([[...solidsOf(W, H, AT, to)], [...kept]]);
      }),
    );
  });

  it('K7.4 a pixel whose moved primitive ends 1 px from its centre is read again', () => {
    const at = { x: 0, y: 0 };
    // Two bars meeting at x = 10: the pixel centred at 8.5 is solid only while both stand.
    const left = { kind: 'stroke', a: { x: 0, y: 5 }, b: { x: 9.25, y: 5 }, h: 5 } as const;
    const right = { kind: 'stroke', a: { x: 9.25, y: 5 }, b: { x: 20, y: 5 }, h: 5 } as const;
    const groups = (own: readonly Prim[]) => [{ colour: [0, 0, 0], prims: [...own] }];
    const both = solidsOf(20, 10, at, groups([left, right]));
    const one = solidsOf(20, 10, at, groups([left]), { map: both, moved: [right] });
    expect([both[5 * 20 + 8], one[5 * 20 + 8], one[5 * 20 + 7], one[5 * 20 + 12]]).toEqual([
      1, -1, 1, 0,
    ]);
  });
});

describe('a ranking on the moved pixels', () => {
  /** A capture of the map with every `every`-th solid pixel painted as another solid. */
  const captured = (map: Int16Array, every: number) => {
    const rgba = new Uint8Array(4 * W * H);
    for (let p = 0; p < W * H; p++) {
      const want = Math.max(map[p] ?? 0, 0);
      const shown = p % every === 0 ? (want + 1) % 3 : want;
      rgba.set([...([BG, ...INK][shown] ?? BG), 255], 4 * p);
    }
    return { width: W, height: H, rgba };
  };

  it('K7.5 two scenes’ misses differ by the same counts over the pixels near what moved as over every pixel', () => {
    holds(
      fc.property(
        prims(3),
        prims(2),
        prims(2),
        prims(2),
        fc.integer({ min: 5, max: 23 }),
        (edge, fills, one, other, every) => {
          const colours = [BG, ...INK];
          const image = captured(solidsOf(W, H, AT, scene([edge, fills], one)), every);
          const exempt = Uint8Array.from({ length: W * H }, (_, p) => (p % 31 === 0 ? 1 : 0));
          const mask = beyondMoved(W, H, AT, [...one, ...other], exempt);
          const [a, b] = [one, other].map((moved) => {
            const groups = scene([edge, fills], moved);
            const solid = solidsOf(W, H, AT, groups);
            const read = (skip: Uint8Array) =>
              missSplit(image, colours, solid, skip, { offset: AT, groups });
            return { whole: read(exempt), near: read(mask) };
          }) as [Reading, Reading];
          expect([a.near.kept - b.near.kept, a.near.unresolved - b.near.unresolved]).toEqual([
            a.whole.kept - b.whole.kept,
            a.whole.unresolved - b.whole.unresolved,
          ]);
        },
      ),
    );
  });

  it('K7.6 the mask keeps every exemption, leaves out what lies farther than 8 px from all that moved, and nothing nearer', () => {
    holds(
      fc.property(prims(3), fc.integer({ min: 2, max: 40 }), (moved, every) => {
        const exempt = Uint8Array.from({ length: W * H }, (_, p) => (p % every === 0 ? 1 : 0));
        const mask = beyondMoved(W, H, AT, moved, exempt);
        const want = exempt.map((v, p) => {
          const x = (p % W) + AT.x + 0.5;
          const y = Math.floor(p / W) + AT.y + 0.5;
          return v === 1 || Math.min(Infinity, ...moved.map((m) => sdf(m, x, y))) > 8 ? 1 : 0;
        });
        expect([...mask]).toEqual([...want]);
      }),
    );
    // Something moved inside the region in most draws, else the mask above is all ones.
    const { left } = bounds({ kind: 'disk', c: { x: 20, y: 20 }, r: 4 });
    expect(left).toBeGreaterThan(REGION.left);
  });
});

interface Reading {
  readonly whole: ReturnType<typeof missSplit>;
  readonly near: ReturnType<typeof missSplit>;
}
