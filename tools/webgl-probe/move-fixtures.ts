import type { NetworkLine, NetworkScene } from '../../src/network/asset.ts';
import { fixture, lineOf, type Nodes, type View } from './fixtures.ts';

export const BOX = { width: 360, height: 288 };
// At zoom 1, 28 × 19 labels put these outside boxes at x=22..338, y=21..267.
// F's pan is (0,0), G's (17,11). Fixtures below name SCREEN places, even at G.
const pins: Nodes = [
  ['ul', 36, 30],
  ['lr', 324, 235],
];
export function pair(
  from: Nodes,
  to: Nodes,
  lines: NetworkLine[],
  oldIds: string[],
  newIds: string[],
  oldSubject: string | null = null,
  newSubject: string | null = null,
) {
  const base = fixture('straight').scene;
  const f = [...pins, ...from];
  const g = [...pins, ...to];
  const all = [...f, ...to.filter(([id]) => !f.some(([n]) => id === n))];
  const classes = new Map([
    ['a', 'condition'],
    ['l', 'opioid'],
    ['out', 'opioid'],
    ['n', 'care'],
    ['in', 'care'],
  ]);
  const scene: NetworkScene = {
    network: {
      ...base.network,
      lines,
      concepts: all.map(([id]) => ({ id, label: id, class: classes.get(id) ?? null })),
    },
    layout: {
      ...base.layout,
      nodes: all.map(([id, x, y]) => ({
        id,
        x,
        y,
        label: [id],
        W: 28,
        H: 19,
        degree: 0,
        component: 0,
        reveal: 0,
      })),
      blocks: ['l', 'n', 'a']
        .filter((id) => all.some(([n]) => id === n))
        .map((id) => ({ id, W: 28, H: 19, readings: [[id + '!']] })),
    },
  };
  const first: View = { kind: 'focus', scene, nodes: f, lines: oldIds, subject: oldSubject };
  const next: View = {
    kind: 'focus',
    scene,
    nodes: g.map(([id, x, y]) => [id, x - 17, y - 11]),
    lines: newIds,
    subject: newSubject,
  };
  return {
    first,
    next,
    full: {
      ...first,
      kind: 'full',
      nodes: all,
      subject: null,
      lines: lines.map((l) => l.id),
    } satisfies View,
  };
}

export const trip = () =>
  pair(
    [
      ['a', 64, 80],
      ['l', 300, 80],
      ['b', 52, 168],
      ['c', 276, 168],
    ],
    [
      ['a', 256, 80],
      ['n', 92, 80],
      ['b', 76, 211],
      ['c', 272, 211],
    ],
    [lineOf('bc', 'b', 'c'), lineOf('old', 'b', 'c')],
    ['bc', 'old'],
    ['bc'],
    'l',
    'n',
  );

// At +75 ms, a crosses in at x=202. Every adjacent pair in Y5's paint order has
// an isolated intersection, as well as uncovered ground for the mixed colours.
export const crossings = () => {
  const common: Nodes = [
    ['b', 40, 174],
    ['c', 320, 174],
  ];
  return pair(
    [
      ...common,
      ['a', 128, 174],
      ['s', 40, 122],
      ['t', 320, 122],
      ['out', 120, 122],
      ['q', 244, 122],
    ],
    [...common, ['a', 256, 174], ['i', 120, 30], ['j', 120, 235], ['in', 195, 174]],
    [lineOf('bc', 'b', 'c'), lineOf('new', 'i', 'j'), lineOf('old', 's', 't')],
    ['bc', 'old'],
    ['bc', 'new'],
  );
};

export const linesView = () => {
  const nodes: Nodes = [
    ['a', 65, 72],
    ['b', 295, 72],
    ['c', 65, 137],
    ['d', 295, 137],
    ['e', 65, 202],
    ['f', 295, 202],
  ];
  const ids = ['solid', 'dash', 'dots'];
  return pair(
    nodes,
    nodes,
    [
      lineOf('solid', 'a', 'b'),
      lineOf('dash', 'c', 'd', 'implementation'),
      lineOf('dots', 'e', 'f', 'supporting'),
    ],
    ids,
    ids,
  );
};

export const WIDE = { width: 4096, height: 72 };
/** 4,088 px chord, 4,082 to the tip: 409 dashes × 3,500 independent pairs.
 * Each full straight dash alone takes two triangles (6 xy float32 vertices).
 * The endpoints coincide across pairs, not within one pair: no fan expansion. */
export function crowded(padOnly: boolean): View {
  const y = (padOnly ? -23 : 9.5) - 21;
  const targets: Nodes = Array.from({ length: 3500 }, (_, i) => ['t' + String(i), 2044, y]);
  const nodes: Nodes = [['a', 0, 0], ['b', -2044, y], ...targets];
  const lines = targets.map(([id]) => lineOf('l' + id, 'b', id, 'implementation'));
  const ids = lines.map((l) => l.id);
  const base = pair(nodes, [], lines, ids, []);
  // Oversized focus: the subject, not the bounding box, sets pan (2048, 21).
  return { ...base.first, nodes, subject: 'a' };
}
