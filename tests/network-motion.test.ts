// `src/network/motion.ts` against `.agent/contracts/g4.md` `### Move into a focus view` (Y5): the clock, the places, the
// fades and the paint order, each expected value worked from the contract's formulas.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  eased,
  mix,
  moveOf,
  movingLayers,
  placedAt,
  placedOf,
  progressAt,
} from '../src/network/motion';
import { DOCUMENT_KINDS, modelOf, stateOf, type State } from '../src/network/view';
import { scene } from './support/network-scene';
import { holds } from './support/property';

const every = new Set(DOCUMENT_KINDS);
const model = modelOf(scene());
const full = stateOf({ kind: 'full', scene: model.scene }, model, every);
const focusOf = (
  nodes: [string, number, number][],
  lines: string[],
  subject: string | null,
): State => stateOf({ kind: 'focus', scene: model.scene, subject, nodes, lines }, model, every);
/** b with l0, l1 (of the fan) and l3; d and e leave. */
const around = focusOf(
  [
    ['b', 0, 0],
    ['acute-pain', -50, -90],
    ['c', 50, 90],
  ],
  ['l0', 'l1', 'l3'],
  'b',
);
const camera = { zoom: 0.5, pan: { x: 10, y: 20 } };
const target = { zoom: 1, pan: { x: 160, y: 150 } };
const required = <T>(value: T | null | undefined): T => {
  if (value === null || value === undefined) throw new Error('nothing there');
  return value;
};
const move = () => required(moveOf(placedOf(full, camera), placedOf(around, target), 1000));

const TOKENS: Record<string, string> = {
  '--surface-sunken': '#ffffff',
  '--graph-edge': '#808080',
  '--graph-highlight': '#000000',
  '--concept-condition': '#ff0000',
  '--concept-opioid': '#00ff00',
  '--concept-other': '#0000ff',
};
const colour = (token: string) => required(TOKENS[token]);

describe('motion', () => {
  it('Y5 clock: p clamps (T − t0) / 300, e = 1 − (1 − p)³', () => {
    expect([990, 1000, 1150, 1300, 2000].map((t) => progressAt(t, 1000))).toEqual([
      0, 0, 0.5, 1, 1,
    ]);
    expect([0, 0.5, 1].map(eased)).toEqual([0, 0.875, 1]);
  });

  it('Y5 places: a common concept goes from its drawn point to its new one; a new one stands in place', () => {
    const m = move();
    expect([...m.common].map((i) => model.ids[i])).toEqual(['b', 'acute-pain', 'c']);
    holds(
      fc.property(fc.integer({ min: 0, max: 1000 }), (n) => {
        const e = n / 1000;
        const at = placedAt(m, e);
        // b: layout (400, 0) at zoom .5 + pan (10, 20) = (210, 20) → its own (0, 0) + (160, 150).
        expect(at.x[1]).toBeCloseTo(210 + (160 - 210) * e, 9);
        expect(at.y[1]).toBeCloseTo(20 + (150 - 20) * e, 9);
        // l0 bends from the full fan's −1 to the pair's −½; l1 runs back, from its middle to ½ on its own side.
        expect(at.bend[0]).toBeCloseTo(-1 + 0.5 * e, 12);
        expect(at.bend[1]).toBeCloseTo(-0.5 * e, 12);
        expect(at.bend[2]).toBe(0);
      }),
    );
    const back = required(
      moveOf(placedOf(focusOf([['b', 0, 0]], [], 'b'), target), placedOf(around, target), 0),
    );
    const early = placedAt(back, 0.25);
    expect([early.x[2], early.y[2]]).toEqual([210, 240]);
    expect(early.bend[0]).toBe(-0.5);
  });

  it('Y5 ends: p = 0 is the drawn frame of the common parts, p = 1 the still end frame', () => {
    const m = move();
    const end = placedOf(around, target);
    const last = placedAt(m, 1);
    expect([...last.x]).toEqual([...end.x]);
    expect([...last.bend]).toEqual([...end.bend]);
    const first = placedAt(m, 0);
    const start = placedOf(full, camera);
    for (const i of m.common) expect([first.x[i], first.y[i]]).toEqual([start.x[i], start.y[i]]);
  });

  it('Y5 leaving parts stand where they were drawn, and only the parts the new view lacks', () => {
    const { leaving, leavingFills } = move();
    expect(leaving.strands[0]?.members.map((k) => model.lines[leaving.lines[k] ?? -1]?.id)).toEqual(
      ['l2', 'l4'],
    );
    expect(leaving.dots.map(({ nodes }) => nodes)).toEqual([[3, 4]]);
    expect(leavingFills).toEqual(['--concept-other']);
    expect([leaving.x[4], leaving.y[4], leaving.scale]).toEqual([110, 320, 1]);
    expect(leaving.bend[2]).toBe(1);
  });

  it('Y5 cuts to the end frame where nothing is shared, nothing changes or the scene differs', () => {
    const only = placedOf(focusOf([['d', 0, 0]], [], 'd'), target);
    expect(moveOf(only, placedOf(around, target), 0)).toBeNull();
    const here = placedOf(around, target);
    expect(moveOf(here, placedOf(around, target), 0)).toBeNull();
    const other = modelOf(scene());
    expect(
      moveOf(
        placedOf(stateOf({ kind: 'full', scene: other.scene }, other, every), camera),
        here,
        0,
      ),
    ).toBeNull();
    // One pixel of pan, or another subject alone, is a change.
    expect(moveOf(placedOf(around, { zoom: 1, pan: { x: 161, y: 150 } }), here, 0)).not.toBeNull();
    const renamed = focusOf(
      [
        ['b', 0, 0],
        ['acute-pain', -50, -90],
        ['c', 50, 90],
      ],
      ['l0', 'l1', 'l3'],
      'c',
    );
    expect(moveOf(here, placedOf(renamed, target), 0)).not.toBeNull();
  });

  it('Y5 labels: the drawn labels are those the zoom revealed; a focus view shows every one', () => {
    expect([...placedOf(full, camera).labelled]).toEqual([0, 1]);
    expect([...placedOf(full, { ...camera, zoom: 0.6 }).labelled]).toEqual([0, 1, 2]);
    expect(placedOf(around, target).labelled).toEqual(new Set([1, 0, 2]));
  });

  it('Y5 mix goes channel by channel, rounded to 8 bits', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mix('#102030', '#fff', 0)).toBe('#102030');
    expect(mix('#102030', '#fff', 1)).toBe('#ffffff');
    expect(mix('#ff0000', '#0000ff', 0.25)).toBe('#bf0040');
    expect(mix('#000001', '#000003', 0.5)).toBe('#000002');
  });

  it('Y5 paint order: leaving, then new before common, unlit before lit, lines before dots', () => {
    const from = placedOf(
      focusOf(
        [
          ['b', 0, 0],
          ['acute-pain', 0, 90],
          ['d', 9, 9],
          ['e', 5, 5],
        ],
        ['l0', 'l4'],
        'b',
      ),
      target,
    );
    const m = required(moveOf(from, placedOf(around, target), 0));
    const [leaving, arriving] = movingLayers(m, placedAt(m, 0.5), 0.5, new Set([0, 3]), colour);
    expect(leaving.strands).toEqual(['#c0c0c0']);
    expect(leaving.dots).toEqual(['#8080ff']);
    const id = (k: number) => model.lines[arriving.shape.lines[k] ?? -1]?.id;
    expect(arriving.shape.strands.map(({ half, members }) => [half, members.map(id)])).toEqual([
      [0.75, ['l1']],
      [0.75, []],
      [1.25, ['l3']],
      [1.25, ['l0']],
    ]);
    expect(arriving.strands).toEqual(['#c0c0c0', '#808080', '#808080', '#000000']);
    expect(arriving.shape.dots.map(({ nodes }) => nodes)).toEqual([[2], [0], [1]]);
    expect(arriving.dots).toEqual(['#ff8080', '#ff0000', '#00ff00']);
    expect([arriving.pan, leaving.pan]).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ]);
  });
});
