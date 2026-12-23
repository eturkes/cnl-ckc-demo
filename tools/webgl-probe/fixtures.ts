import type {
  LayoutAsset,
  NetworkAsset,
  NetworkLine,
  NetworkScene,
} from '../../src/network/asset.ts';
import {
  frameFocus,
  frameFull,
  METRICS,
  type Frame,
  type Size,
} from '../../src/network/geometry.ts';
import { BG, EDGE, HIGHLIGHT, TEXT, type Colour, type Palette, type Point } from './oracle.ts';

export const CANVAS = { width: 282, height: 216, dpr: 3 };
export const PAGE_CANVAS = { width: 343, height: 440, dpr: 3 };
export const PAIN = 'acute-pain';
export const FONTSPEC = "600 13px 'Atkinson Hyperlegible Next'";
export const TOKENS = [
  BG,
  EDGE,
  HIGHLIGHT,
  TEXT,
  '--concept-other',
  '--concept-condition',
  '--concept-opioid',
  '--concept-care',
  '--concept-nonopioid',
  '--concept-substance',
  '--concept-weighing',
  '--concept-safeguard',
];
export type Nodes = readonly (readonly [id: string, x: number, y: number])[];
export type View = {
  kind: 'focus' | 'full';
  scene: NetworkScene;
  nodes: Nodes;
  lines: readonly string[];
  subject: string | null;
};
export type Fixture = 'straight' | 'fan' | 'styles' | 'kinds';

/** A solid line unless told: the geometry rows read shafts that Y1 leaves whole. */
export const lineOf = (
  id: string,
  source: string,
  target: string,
  kind: NetworkLine['kind'] = 'recommendation',
  superseded = false,
): NetworkLine => ({
  id,
  source,
  target,
  reading: 'fixture',
  kind,
  superseded,
  guarded: false,
  occurrences: [],
});

/** Every kind straight and curved, a dashed line and a solid one struck, each over its own ground. */
const styledLines = (): NetworkLine[] => [
  lineOf('dashed', 'a', 'b', 'implementation', true),
  lineOf('dotted', 'c', 'd', 'supporting'),
  lineOf('fan-solid', 'e', 'f', 'recommendation', true),
  lineOf('fan-dashed', 'f', 'e', 'implementation'),
  lineOf('fan-dotted', 'e', 'f', 'supporting'),
];

export function fixture(kind: Fixture, shift = 0): View {
  const styled = kind === 'styles' || kind === 'kinds';
  const ab: Nodes = [
    ['a', 0, 0],
    ['b', 150, 0],
  ];
  const rows: Nodes = [
    ['c', 0, 40],
    ['d', 153, 40],
    ['e', 0, 90],
    ['f', 150, 97],
  ];
  const nodes: Nodes = styled
    ? [...ab, ...rows]
    : kind === 'fan'
      ? ab
      : [...ab, ['acute-pain', 64 + shift, 76], ['chronic-pain', 78 + shift, 76], ['solo', 30, 76]];
  const classes = ['condition', 'opioid', 'care'].map((id) => ({ id, filled: true }));
  const concepts = nodes.map(([id], index) => ({
    id,
    label: ['Alpha', 'Beta', 'I', 'I', 'I'][index] ?? id,
    class: [null, 'condition', 'opioid', 'care'][index] ?? null,
  }));
  const lines = styled
    ? styledLines()
    : kind === 'fan'
      ? [
          lineOf('fan-a', 'a', 'b'),
          lineOf('fan-b', 'b', 'a'),
          lineOf('fan-c', 'a', 'b'),
          lineOf('fan-d', 'b', 'a'),
          lineOf('fan-e', 'a', 'b'),
        ]
      : [lineOf('straight', 'a', 'b')];
  const network = { schemaVersion: 1, envelope: {}, classes, concepts, lines, loops: [] } as const;
  const layout: LayoutAsset = {
    schemaVersion: 1,
    envelope: { network: network.envelope, parts: {}, digest: 'fixture' },
    nodes: nodes.map(([id, x, y], index) => ({
      id,
      x,
      y,
      label: [concepts[index]?.label ?? id],
      W: index < 2 ? 56 : 14,
      H: 19,
      reveal: 0,
      degree: 0,
      component: 0,
    })),
    blocks: [],
    focus: {},
  };
  return {
    kind: kind === 'kinds' ? 'full' : 'focus',
    scene: { network, layout },
    nodes,
    subject: null,
    lines: lines.map(({ id }) => id),
  };
}

export function expectedFrame(view: View, size: { width: number; height: number }): Frame {
  if (view.kind === 'full') return frameFull(view.scene.layout, size);
  const sizes = new Map<string, Size>(
    view.scene.layout.nodes.map((n) => [n.id, { W: n.W, H: n.H }]),
  );
  const block = view.scene.layout.blocks.find((b) => b.id === view.subject) ?? null;
  return frameFocus(
    { subject: view.subject, nodes: view.nodes.map(([id, x, y]) => ({ id, x, y })) },
    sizes,
    block,
    size,
  );
}

export function painView(network: NetworkAsset, layout: LayoutAsset): View {
  const nodes = layout.focus['concept:' + PAIN];
  if (nodes === undefined) throw new Error('no acute-pain focus in layout asset');
  const lines = network.lines
    .filter((l) => l.source === PAIN || l.target === PAIN)
    .map((l) => l.id);
  if (lines.length === 0 || nodes.length < 2) throw new Error('vacuous acute-pain layout');
  return { kind: 'focus', scene: { network, layout }, subject: PAIN, lines, nodes };
}

export function rgb(hex: string): Colour {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('expected an sRGB hex token: ' + hex);
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}
export function palette(): Palette {
  // Read the stylesheet at the document root, not a renderer's resolved colours or draw calls.
  const rootStyle = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    TOKENS.map((token) => [token, rgb(rootStyle.getPropertyValue(token).trim())]),
  );
}

export const pointOf = (view: View, id: string, frame: Frame): Point => {
  const node = view.nodes.find(([n]) => n === id);
  if (!node) throw new Error('fixture missing: ' + id);
  return [node[1] * frame.zoom + frame.pan.x, node[2] * frame.zoom + frame.pan.y];
};
export const font = async (): Promise<void> => {
  const faces = await document.fonts.load(FONTSPEC, 'Alpha Beta I');
  if (!faces.some((f) => f.family === METRICS.font.family && f.status === 'loaded'))
    throw new Error('prerequisite: shipped network font not loaded');
};
