// `src/network/view.ts`: what a view draws (`.agent/contracts/g4.md` `### Line styles` Y3–Y4, W6's fill groups).
import { describe, expect, it } from 'vitest';
import {
  DOCUMENT_KINDS,
  linesNamed,
  modelOf,
  stateOf,
  stillShape,
  withKinds,
} from '../src/network/view';
import { scene } from './support/network-scene';

const every = new Set(DOCUMENT_KINDS);
const model = modelOf(scene());
const full = stateOf({ kind: 'full', scene: model.scene }, model, every);
const focus = (lines: string[], subject: string | null = 'b') =>
  stateOf(
    {
      kind: 'focus',
      scene: model.scene,
      subject,
      nodes: [
        ['b', 0, 0],
        ['acute-pain', 0, -90],
        ['c', 0, 90],
      ],
      lines,
    },
    model,
    every,
  );
const names = (state: { lines: readonly number[] }) => state.lines.map((i) => model.lines[i]?.id);

describe('view', () => {
  it('V1 kinds filters the full view and re-spreads each fan over the lines left', () => {
    expect(names(full)).toEqual(['l0', 'l1', 'l2', 'l3', 'l4']);
    // l1 runs the other way: its own frame's side flips.
    expect([...full.bend]).toEqual([-1, -0, 1, 0, 0]);
    const two = withKinds(full, new Set(['recommendation', 'supporting']));
    expect(names(two)).toEqual(['l0', 'l2', 'l3', 'l4']);
    expect([...two.bend]).toEqual([-0.5, 0.5, 0, 0]);
    const one = withKinds(two, new Set(['implementation']));
    expect(names(one)).toEqual(['l1']);
    expect([...one.bend].map(Math.abs)).toEqual([0]);
    expect(names(withKinds(one, new Set()))).toEqual([]);
    expect(two.nodes).toEqual(full.nodes);
    expect(two.fills).toBe(full.fills);
    expect(names(withKinds(one, every))).toEqual(names(full));
  });

  it('V2 a focus view draws every line it names, whatever kinds holds', () => {
    const state = focus(['l3', 'l0']);
    expect(names(withKinds(state, new Set()))).toEqual(['l3', 'l0']);
    expect(state.nodes.map((i) => model.ids[i])).toEqual(['b', 'acute-pain', 'c']);
    expect(state.forced).toBe(true);
    expect(() => focus(['zz'])).toThrow('unknown line: zz');
    expect(() => focus(['l4'])).toThrow('l4 leaves the view');
    expect(() => focus([], 'd')).toThrow('subject d is not in its view');
    expect(() => focus([], 'zz')).toThrow('subject zz is not in its view');
  });

  it("V3 a highlight names the view's own lines, a hidden one included, and refuses any other by name", () => {
    const hidden = withKinds(full, new Set(['supporting']));
    expect([...linesNamed(hidden, ['l0', 'l2', 'l0'])]).toEqual([0, 2]);
    expect(() => linesNamed(full, ['l0', 'zz'])).toThrow('outside its view: zz');
    expect(() => linesNamed(focus(['l3']), ['l0'])).toThrow('outside its view: l0');
    expect(() => linesNamed(null, ['l0'])).toThrow('outside its view: l0');
    expect(linesNamed(null, []).size).toBe(0);
  });

  it('V4 dots group by fill token in layout order, unfilled and classless ones on the shared grey', () => {
    expect(model.fills).toEqual([
      { token: '--concept-condition', nodes: [0, 2] },
      { token: '--concept-opioid', nodes: [1] },
      { token: '--concept-other', nodes: [3, 4] },
    ]);
    expect(focus([]).fills).toEqual([
      { token: '--concept-condition', nodes: [0, 2] },
      { token: '--concept-opioid', nodes: [1] },
    ]);
  });

  it('V6 a subject block shows the readings of the kinds switched on, struck where every such loop is superseded', () => {
    const base = scene();
    const loop = (
      id: string,
      reading: string,
      kind: 'recommendation' | 'implementation' | 'supporting',
      superseded: boolean,
      concept = 'b',
    ) => ({ id, concept, reading, kind, superseded, guarded: false, occurrences: [] });
    const made = {
      ...base,
      network: {
        ...base.network,
        loops: [
          loop('p0', 'one', 'recommendation', true),
          loop('p1', 'one', 'supporting', false),
          loop('p2', 'two three', 'implementation', true),
          // Another concept's loop of the same words marks nothing here.
          loop('p3', 'two three', 'supporting', false, 'c'),
        ],
      },
    };
    const looped = modelOf(made);
    const block = (kinds: readonly ('recommendation' | 'implementation' | 'supporting')[]) =>
      stateOf(
        { kind: 'focus', scene: made, subject: 'b', nodes: [['b', 0, 0]], lines: [] },
        looped,
        new Set(kinds),
      ).block;
    expect(block(DOCUMENT_KINDS)).toEqual([
      { lines: ['one'], struck: false },
      { lines: ['two', 'three'], struck: true },
    ]);
    expect(block(['recommendation'])).toEqual([{ lines: ['one'], struck: true }]);
    expect(block(['supporting'])).toEqual([{ lines: ['one'], struck: false }]);
    expect(block(['implementation'])).toEqual([{ lines: ['two', 'three'], struck: true }]);
    expect(block([])).toEqual([]);
    // No subject and the full view hold no block; a reading no loop states always shows, plain.
    expect(focus([], null).block).toEqual([]);
    expect(full.block).toEqual([]);
    expect(focus([]).block).toEqual([
      { lines: ['one'], struck: false },
      { lines: ['two', 'three'], struck: false },
    ]);
  });

  it('V5 a still shape paints the unlit lines at 1.5 px, then the lit ones at 2.5 px, then the dots', () => {
    const shape = stillShape(
      withKinds(full, new Set(['recommendation', 'supporting'])),
      new Set([1, 2]),
      0.5,
    );
    expect(shape.lines).toEqual([0, 2, 3, 4]);
    expect(shape.strands).toEqual([
      { half: 0.75, members: [0, 2, 3] },
      { half: 1.25, members: [1] },
    ]);
    expect(shape.scale).toBe(0.5);
    expect(shape.dots).toBe(model.fills);
  });
});
