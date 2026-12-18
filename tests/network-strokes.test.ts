import fc from 'fast-check';
import { expect, it } from 'vitest';
import {
  ARROW_HALF_WIDTH,
  ARROW_LENGTH,
  PARALLEL_STEP,
  fanOffsets,
  lineShape,
} from '../src/network/strokes';
import { bent, coord, idealShape, strokeEdges, strokes } from './support/network-stroke-cases';
import { holds } from './support/property';

const lines = fc
  .array(fc.array(fc.tuple(fc.boolean(), fc.nat()), { minLength: 1, maxLength: 32 }), {
    maxLength: 8,
  })
  .map((pairs) =>
    pairs
      .flatMap((group, i) =>
        group.map(([reverse, order]) => {
          const a = i;
          const b = i + 1;
          return { source: reverse ? b : a, target: reverse ? a : b, order };
        }),
      )
      .sort((a, b) => a.order - b.order)
      .map(({ source, target }) => ({ source, target })),
  );

type Lines = ReadonlyArray<Readonly<{ source: number; target: number }>>;
const checkFan = (view: Lines): void => {
  const actual = fanOffsets(view);
  expect(actual).toBeInstanceOf(Float64Array);
  expect(actual).toHaveLength(view.length);
  for (const [i, { source, target }] of view.entries()) {
    const matches = ({ source: a, target: b }: Lines[number]): boolean =>
      (a === source && b === target) || (a === target && b === source);
    const n = view.filter(matches).length;
    const k = view.slice(0, i).filter(matches).length;
    expect(actual[i]).toBe((k - (n - 1) / 2) * (source < target ? 1 : -1));
  }
};

it('R1 preserves view order and makes one signed fan per unordered pair', () => {
  holds(fc.property(lines, checkFan));
  checkFan([]);
  checkFan(
    Array.from({ length: 64 }, (_, i) => {
      const source = i % 2;
      const target = source + 2;
      return i % 4 < 2 ? { source, target } : { source: target, target: source };
    }),
  );
});

it('R2 refuses coincident centres and preserves the entire output', () => {
  holds(
    fc.property(coord, coord, bent, (x, y, bend) => {
      const sentinel = Float64Array.of(NaN, -0, 1, 2, 3, 4, 5, 6, 7, Infinity, 10);
      const out = sentinel.slice();
      expect(lineShape(x, y, x, y, 5, bend, out)).toBe(false);
      sentinel.forEach((slot, i) => expect(out[i]).toBe(slot));
    }),
  );
});

it('R3 writes the exact ordered shape, including NaN controls and signed zero', () => {
  const check = (args: Parameters<typeof idealShape>[0]): void => {
    const out = new Float64Array(10);
    expect(lineShape(...args, out)).toBe(true);
    idealShape(args).forEach((slot, i) => expect(out[i], 'shape slot ' + i).toBe(slot));
    expect(Number.isNaN(out[4]) && Number.isNaN(out[5])).toBe(args[5] === 0);
  };
  holds(fc.property(strokes, check));
  for (const [args] of strokeEdges) check(args);
  check([-0, 0, 0, 1, 1, -0]);
});

it('R3 exports the contracted fan step and head dimensions', () => {
  expect([PARALLEL_STEP, ARROW_LENGTH, ARROW_HALF_WIDTH]).toEqual([10, 7, 3]);
});

it('R4 a straight head keeps its original heading below, at and above the rim', () => {
  holds(
    fc.property(
      fc.integer({ min: 1, max: 20 }),
      fc.boolean(),
      fc.boolean(),
      (rim, vertical, reverse) => {
        const sign = reverse ? -1 : 1;
        for (const length of [rim / 2, rim, rim + 20]) {
          const out = new Float64Array(10);
          expect(
            lineShape(
              0,
              0,
              vertical ? 0 : sign * length,
              vertical ? sign * length : 0,
              rim,
              0,
              out,
            ),
          ).toBe(true);
          const axis = vertical ? 1 : 0;
          expect(out[2 + axis]).toBe(sign * (length - rim) + 0);
          expect(out[6 + axis]).toBe(sign * (length - rim - 7) + 0);
          expect(out[8 + axis]).toBe(out[6 + axis]);
        }
      },
    ),
  );
  const out = new Float64Array(10);
  expect(lineShape(0, 0, 2, 0, 5, 0, out)).toBe(true);
  expect([out[2], out[6], out[8]]).toEqual([-3, -10, -10]);
});
