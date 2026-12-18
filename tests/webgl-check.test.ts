import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  BG,
  EDGE,
  circle,
  controlFault,
  goldAt,
  gradeLabels,
  gradePixels,
  near,
  picture,
  quadratic,
  straight,
  triangle,
  type Colour,
  type Image,
  type Point,
} from '../tools/webgl-probe/oracle.ts';
import { CANVAS, expectedFrame, fixture } from '../tools/webgl-probe/fixtures.ts';
import { holds } from './support/property.ts';

const BLACK: Colour = [0, 0, 0, 255];
const WHITE: Colour = [255, 255, 255, 255];
const RED: Colour = [255, 0, 0, 255];
const BLUE: Colour = [0, 0, 255, 255];
const palette = { [BG]: WHITE, [EDGE]: BLACK, red: RED, blue: BLUE };

function bitmap(width: number, height: number, at: (x: number, y: number) => Colour): Image {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set(at(x, y), (y * width + x) * 4);
  return { width, height, data };
}

describe('webgl:check blind oracle', () => {
  it('O1 grades circle interior/contour/exterior under every generated translation', () => {
    holds(
      fc.property(
        fc.integer({ min: -5000, max: 5000 }),
        fc.integer({ min: -5000, max: 5000 }),
        fc.integer({ min: 2, max: 300 }),
        (x, y, r) => {
          const dot = circle('circle', 'red', [x, y], r);
          expect(goldAt([dot], [x, y], 1)).toEqual({ kind: 'dot', token: 'red' });
          expect(goldAt([dot], [x + r + 1, y], 1)).toBeNull();
          expect(goldAt([dot], [x, y + r + 2], 1)).toEqual({ kind: 'background', token: BG });
        },
      ),
    );
  });
  it('O2 grades both butt caps of a stroke, never round extensions', () => {
    holds(
      fc.property(fc.integer({ min: 3, max: 500 }), fc.integer({ min: -10, max: 10 }), (len, y) => {
        const p = straight('line', [0, y], [len, y]);
        expect(p.distance([len / 2, y])).toBe(-0.75);
        expect(p.distance([-0.35, y])).toBeCloseTo(0.35);
        expect(p.distance([len + 0.35, y])).toBeCloseTo(0.35);
        expect(p.distance([len / 2, y + 0.75])).toBeCloseTo(0);
      }),
    );
  });
  it('O3 the quadratic oracle locates the curve midpoint and separates a displaced chord', () => {
    holds(
      fc.property(
        fc.integer({ min: 5, max: 45 }),
        fc.integer({ min: 60, max: 500 }),
        fc.integer({ min: 0, max: 1 }),
        (bend, span, flip) => {
          const offset = flip ? -bend : bend;
          const p = quadratic('line', [0, 0], [span / 2, 2 * offset], [span, 0]);
          expect(p.distance([span / 2, offset])).toBeCloseTo(-0.75);
          expect(p.distance([span / 2, 0])).toBeGreaterThan(1);
        },
      ),
    );
  });
  it('O4 arrowhead is winding independent and a differently filled overlap takes the last fill', () => {
    const corners: [Point, Point, Point] = [
      [0, 3],
      [7, 0],
      [0, -3],
    ];
    const a = triangle('head', corners);
    const b = triangle('head', [corners[2], corners[1], corners[0]]);
    expect(a.distance([2, 0])).toBeLessThan(-1);
    expect(a.distance([8, 0])).toBe(1);
    expect(b.distance([2, 0])).toBe(a.distance([2, 0]));
    const left = circle('left', 'red', [0, 0], 5);
    const right = circle('right', 'blue', [4, 0], 5);
    expect(goldAt([left, right], [2, 0], 1)).toEqual({ kind: 'overlap', token: 'blue' });
    expect(goldAt([right, left], [2, 0], 1)).toEqual({ kind: 'overlap', token: 'red' });
    expect(goldAt([left, right], [4, 0], 1)).toBeNull();
  });
  it('O5 a 1-code change passes, a 2-code change and no qualified shaft fail by class', () => {
    const shapes = [straight('line', [1, 2.5], [6, 2.5])];
    const image = bitmap(21, 15, (_x, y) => (y === 7 ? BLACK : WHITE));
    // Paint only qualified pixels differently; the oracle must carry the actual class.
    const im = (code: number): Image =>
      bitmap(21, 15, (x, y) => {
        if (x >= 4 && x <= 16 && y >= 6 && y <= 8) return [code, 0, 0, 255];
        return WHITE;
      });
    expect(gradePixels(im(1), shapes, 3, palette, ['shaft'])).toEqual([]);
    expect(gradePixels(im(2), shapes, 3, palette, ['shaft'])).toEqual([
      expect.stringMatching(/^shaft: /),
    ]);
    expect(gradePixels(image, [], 3, palette, ['shaft'])).toContain('shaft: VACUOUS');
    expect(near(RED, BLUE)).toBe(false);
  });
  it('O6 labels need their own ink; nonzero alpha away always fails', () => {
    const box = [
      {
        id: 'one',
        bounds: [
          [1, 1],
          [3, 3],
        ] as const,
      },
    ];
    const t: Colour = [0, 0, 0, 0];
    expect(
      gradeLabels(
        bitmap(4, 4, (x, y) => (x === 1 && y === 1 ? BLACK : t)),
        box,
        1,
        BLACK,
      ),
    ).toEqual([]);
    expect(
      gradeLabels(
        bitmap(4, 4, (x, y) => (x === 0 && y === 0 ? BLACK : t)),
        box,
        1,
        BLACK,
      ),
    ).toEqual(['labels: no ink in one', 'labels: 1 alpha pixels outside the boxes']);
  });
  it('O7 control only qualifies with clean counterpart, observed plant, exact predicate and nonvacuous result', () => {
    expect(controlFault([], ['dot: 4/9'], ['dot'], true)).toBeNull();
    expect(controlFault(['dot: 4/9'], ['dot: 4/9'], ['dot'], true)).toBe('clean: dot: 4/9');
    expect(controlFault([], ['dot: 4/9'], ['dot'], false)).toBe('plant not observed');
    expect(controlFault([], ['dot: VACUOUS'], ['dot'], true)).toBe('vacuous: dot: VACUOUS');
    expect(controlFault([], ['dot: 4/9', 'route: absent'], ['dot'], true)).toMatch(
      /^expected dot, got/,
    );
    expect(controlFault([], ['head: 4/9'], ['dot'], true)).toMatch(/^expected dot, got/);
  });
  it('O8 two fan directions keep five distinct midpoint sides and their own tips under translation', () => {
    holds(
      fc.property(
        fc.integer({ min: -500, max: 500 }),
        fc.integer({ min: -500, max: 500 }),
        (dx, dy) => {
          const v = fixture('fan');
          const f = expectedFrame(v, CANVAS);
          const before = picture(v.scene, v.nodes, v.lines, f).fans;
          const later = picture(v.scene, v.nodes, v.lines, {
            zoom: f.zoom,
            pan: { x: f.pan.x + dx, y: f.pan.y + dy },
          }).fans;
          expect(before.map(({ mid }) => mid[1] - f.pan.y)).toEqual([-20, -10, 0, 10, 20]);
          expect(before.map(({ head }) => head[0] > f.pan.x + 75)).toEqual([
            true,
            false,
            true,
            false,
            true,
          ]);
          for (const [i, fan] of later.entries()) {
            const old = before[i];
            expect(fan.mid[0] - (old?.mid[0] ?? NaN)).toBeCloseTo(dx);
            expect(fan.mid[1] - (old?.mid[1] ?? NaN)).toBeCloseTo(dy);
          }
        },
      ),
    );
  });
  it('O9 every text box is below the common radius, not the individual dot radius', () => {
    const v = fixture('straight');
    holds(
      fc.property(fc.integer({ min: -100, max: 100 }), (cy) => {
        const f = { zoom: 1, pan: { x: 0, y: cy } };
        const result = picture(v.scene, v.nodes, v.lines, f);
        const positions = new Map(v.nodes.map(([id, , y]) => [id, y]));
        expect(result.labels).toHaveLength(positions.size);
        for (const label of result.labels)
          expect(label.bounds[0][1]).toBe((positions.get(label.id) ?? NaN) + cy + 9 + 4);
      }),
    );
  });
});
