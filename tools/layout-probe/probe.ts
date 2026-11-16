import '../../src/app.css';

import type { Core, NodeSingular } from 'cytoscape';

import type { NetworkScene } from '../../src/network/asset.js';
import {
  mountNetworkCanvas,
  type NetworkCanvas,
  type NetworkCanvasView,
} from '../../src/network/canvas.js';
import { frameFocus } from '../../src/network/focus.js';
import { ANCHORS, boxOf, frameFull, METRICS } from '../../src/network/geometry.js';

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
interface FocusSet {
  key: string;
  subject: string | null;
  ids: string[];
  lines: { id: string }[];
}
type LayoutNode = NetworkScene['layout']['nodes'][number];
interface PrivateLabel {
  rstyle: { labelX: number; labelY: number; labelWidth: number; labelHeight: number };
  rscratch: { labelWrapCachedLines?: string[] };
}
export interface Result {
  errors: Record<string, string[]>;
  counts: Record<string, number>;
}
const TOL = 1e-6;
const errors: Record<string, string[]> = {};
const counts: Record<string, number> = {};
const require_ = (ok: boolean, rule: string, detail: string) => {
  if (!ok) {
    const row = (errors[rule] ??= []);
    if (row.length < 4 && !row.includes(detail)) row.push(detail);
  }
};
const count = (key: string, amount = 1) => {
  counts[key] = (counts[key] ?? 0) + amount;
};
const near = (a: number, b: number) => Number.isFinite(a) && Math.abs(a - b) <= TOL;
const contains = (outer: Rect, inner: Rect) =>
  inner.left >= outer.left - TOL &&
  inner.right <= outer.right + TOL &&
  inner.top >= outer.top - TOL &&
  inner.bottom <= outer.bottom + TOL;
const intersects = (a: Rect, b: Rect) =>
  a.left < b.right - TOL &&
  b.left < a.right - TOL &&
  a.top < b.bottom - TOL &&
  b.top < a.bottom - TOL;
const union = (a: Rect, b: Rect): Rect => ({
  left: Math.min(a.left, b.left),
  right: Math.max(a.right, b.right),
  top: Math.min(a.top, b.top),
  bottom: Math.max(a.bottom, b.bottom),
});
const canvas = document.querySelector<HTMLElement>('#canvas');
if (!canvas) throw new Error('probe container absent');
let adapter: NetworkCanvas;
let cy: Core;
let scene: NetworkScene;
let sets: FocusSet[];
let lookup: Map<string, LayoutNode>;
let size: { width: number; height: number };
let boundaries: number[];
const paint = async () => {
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
};
const visible = (n: NodeSingular) => n.visible() && n.effectiveOpacity() > 0;
const shown = (n: NodeSingular) =>
  visible(n) && style(n, 'label') !== '' && Number(style(n, 'text-opacity')) > 0;
const style = (n: NodeSingular, property: string): string => n.style(property) as string;
const num = (n: NodeSingular, property: string) => Number.parseFloat(style(n, property));

/** Intrinsic label + outline, excluding Cytoscape's undrawn 2 model-px margin of error. */
const labelRect = (n: NodeSingular): Rect => {
  n.boundingBox({ includeLabels: true });
  const r = (n as unknown as { _private: PrivateLabel })._private.rstyle;
  const z = cy.zoom();
  const pan = cy.pan();
  const w = r.labelWidth;
  const h = r.labelHeight;
  const halign = style(n, 'text-halign');
  const valign = style(n, 'text-valign');
  const x = r.labelX + num(n, 'text-margin-x');
  const y = r.labelY + num(n, 'text-margin-y');
  const left = x - (halign.startsWith('left') ? w : halign.startsWith('right') ? 0 : w / 2);
  const top = y - (valign.startsWith('top') ? h : valign.startsWith('bottom') ? 0 : h / 2);
  const o = num(n, 'text-outline-width');
  return {
    left: (left - o) * z + pan.x,
    right: (left + w + o) * z + pan.x,
    top: (top - o) * z + pan.y,
    bottom: (top + h + o) * z + pan.y,
  };
};
const labelRegion = (n: LayoutNode): Rect => {
  const p = cy.getElementById(n.id).renderedPosition();
  const top = p.y + METRICS.radius + METRICS.labelGap;
  return { left: p.x - n.W / 2, right: p.x + n.W / 2, top, bottom: top + n.H };
};
const blockRegion = (id: string): Rect => {
  const n = lookup.get(id);
  const b = scene.layout.blocks.find((b) => b.id === id);
  if (!n || !b) throw new Error(`block absent ${id}`);
  const p = cy.getElementById(id).renderedPosition();
  const label = labelRegion(n);
  return {
    left: p.x - b.W / 2,
    right: p.x + b.W / 2,
    top: label.bottom + METRICS.labelGap,
    bottom: label.bottom + METRICS.labelGap + b.H,
  };
};
const checkLabel = (node: NodeSingular, expected: string[], region: Rect, at: string) => {
  require_(shown(node), 'R2', `${at}/${node.id()}: expected label is not drawn`);
  if (!shown(node)) return;
  const rect = labelRect(node);
  require_(
    contains(region, rect),
    'R2',
    `${at}/${node.id()}: intrinsic+outline ${JSON.stringify(rect)} outside ${JSON.stringify(region)}`,
  );
  const wrapped = (node as unknown as { _private: PrivateLabel })._private.rscratch
    .labelWrapCachedLines;
  require_(
    style(node, 'label') === expected.join('\n') && wrapped?.join('\n') === expected.join('\n'),
    'R2',
    `${at}/${node.id()}: wrapping or complete reading differs`,
  );
  const z = cy.zoom();
  require_(
    near(num(node, 'font-size') * z, METRICS.font.size) &&
      near(num(node, 'text-outline-width') * z, METRICS.outline) &&
      near(num(node, 'line-height'), METRICS.font.lineHeight) &&
      Number(style(node, 'font-weight')) === METRICS.font.weight &&
      style(node, 'font-family').replaceAll(/['"]/g, '') === METRICS.font.family,
    'R3',
    `${at}/${node.id()}: font or outline is not screen-fixed`,
  );
  count('labels');
};
const checkSizes = (at: string, nodes: LayoutNode[]) => {
  const z = cy.zoom();
  for (const n of nodes) {
    const node = cy.getElementById(n.id);
    const d = ANCHORS.some((a) => a === n.id) ? METRICS.anchorDot : METRICS.dot;
    require_(
      near(node.outerWidth() * z, d) && near(node.outerHeight() * z, d),
      'R3',
      `${at}/${n.id}: dot diameter ${String(node.outerWidth() * z)} / ${String(node.outerHeight() * z)}, expected ${String(d)}`,
    );
    count('dots');
  }
  cy.edges().forEach((edge) => {
    if (!edge.visible()) return;
    require_(
      near(Number.parseFloat(String(edge.style('width'))) * z, METRICS.lineWidth),
      'R3',
      `${at}/${edge.id()}: line width is not screen-fixed`,
    );
    count('lines');
  });
};
const checkOverlap = (at: string, labels: { id: string; rect: Rect }[]) => {
  const ordered = labels.sort((a, b) => a.rect.left - b.rect.left);
  for (let i = 0; i < ordered.length; i++) {
    const a = ordered[i];
    if (!a) continue;
    for (let j = i + 1; j < ordered.length; j++) {
      const b = ordered[j];
      if (!b || b.rect.left >= a.rect.right) break;
      require_(!intersects(a.rect, b.rect), 'R3', `${at}: overlap ${a.id} / ${b.id}`);
    }
  }
  count('overlapFrames');
};
const checkShown = (at: string, expected: Set<string>) => {
  const actual = new Set(
    cy
      .nodes()
      .filter((n) => !n.id().startsWith('block:') && shown(n))
      .map((n) => n.id()),
  );
  const missing = [...expected].find((id) => !actual.has(id));
  const extra = [...actual].find((id) => !expected.has(id));
  require_(
    missing === undefined && extra === undefined,
    'R3',
    `${at}: shown-set missing=${missing ?? 'none'} extra=${extra ?? 'none'}`,
  );
  count('shownSets');
};
const fullExpected = (z: number) =>
  new Set(scene.layout.nodes.filter((n) => n.reveal <= z).map((n) => n.id));
const full = () => adapter.show({ kind: 'full', scene });
const focus = (set: FocusSet) => {
  const nodes = scene.layout.focus[set.key];
  if (!nodes) throw new Error(`focus asset absent ${set.key}`);
  const view: NetworkCanvasView = {
    kind: 'focus',
    scene,
    subject: set.subject,
    nodes,
    lines: set.lines.map((l) => l.id),
  };
  adapter.show(view);
  return nodes;
};
const checkFrame = (expected: { zoom: number; pan: { x: number; y: number } }, at: string) => {
  require_(
    near(cy.zoom(), expected.zoom) &&
      near(cy.pan().x, expected.pan.x) &&
      near(cy.pan().y, expected.pan.y),
    'R2',
    `${at}: frame differs from shared geometry`,
  );
};

const boot = async (input: FocusSet[], sentinel = false) => {
  sets = input;
  size = { width: canvas.clientWidth, height: canvas.clientHeight };
  scene = {
    network: (await (await fetch('/clinical-network.json')).json()) as NetworkScene['network'],
    layout: (await (await fetch('/clinical-network-layout.json')).json()) as NetworkScene['layout'],
  };
  lookup = new Map(scene.layout.nodes.map((n) => [n.id, n]));
  const query = `${String(METRICS.font.weight)} ${String(METRICS.font.size)}px "${METRICS.font.family}"`;
  await document.fonts.load(query, 'acute pain');
  await document.fonts.ready;
  const loaded = [...document.fonts].some(
    (f) => f.family.replaceAll(/['"]/g, '') === METRICS.font.family && f.status === 'loaded',
  );
  const fetched = performance
    .getEntriesByType('resource')
    .some((r) => r.name.includes('/atkinson-hyperlegible-next-latin-wght-normal.woff2'));
  require_(
    loaded && fetched && document.fonts.check(query, 'acute pain'),
    'R1',
    `loaded FontFace=${String(loaded)} shipped latin resource=${String(fetched)} check=${String(document.fonts.check(query))}`,
  );
  if (sentinel) {
    canvas.style.setProperty('--text', '#ff00ff');
    canvas.style.setProperty('--text-muted', '#ff00ff');
  }
  adapter = mountNetworkCanvas(canvas, () => undefined);
  full();
  cy = (canvas as unknown as { _cyreg: { cy: Core } })._cyreg.cy;
  require_(!!cy, 'R2', 'container has no Cytoscape registration');
  await paint();
  const fit = frameFull(
    {
      nodes: scene.layout.nodes.map((n) => ({
        ...n,
        degree: 0,
        anchor: ANCHORS.some((a) => a === n.id),
      })),
    },
    size,
  ).zoom;
  boundaries = [
    ...new Set(scene.layout.nodes.filter((n) => n.reveal > fit).map((n) => n.reveal)),
  ].sort((a, b) => a - b);
  require_(
    sets.length > 0 && scene.layout.nodes.length > 0 && boundaries.length >= 5,
    'R3',
    'empty focus, node or reveal inventory',
  );
  return { boundaries: boundaries.length, focus: sets.length, font: { loaded, fetched } };
};

const samples = () => {
  full();
  const frame = frameFull(
    {
      nodes: scene.layout.nodes.map((n) => ({
        ...n,
        degree: 0,
        anchor: ANCHORS.some((a) => a === n.id),
      })),
    },
    size,
  );
  checkFrame(frame, 'full/fit');
  require_(
    near(cy.minZoom(), frame.zoom) && near(cy.maxZoom(), METRICS.maxZoom),
    'R3',
    'full: zoom limits differ',
  );
  const zooms = [
    frame.zoom,
    ...Array.from({ length: 8 }, (_, i) => frame.zoom * (1 / frame.zoom) ** ((i + 1) / 9)),
    1,
  ];
  for (const z of zooms) {
    cy.zoom(z);
    const at = `full/z=${String(z)}`;
    checkShown(at, fullExpected(z));
    checkSizes(at, scene.layout.nodes);
    const rects: { id: string; rect: Rect }[] = [];
    for (const n of scene.layout.nodes) {
      const node = cy.getElementById(n.id);
      const point = node.position();
      require_(
        near(point.x, n.x) && near(point.y, n.y) && visible(node),
        'R2',
        `${at}/${n.id}: concept position or visibility differs`,
      );
      if (n.reveal <= z) {
        checkLabel(node, n.label, labelRegion(n), at);
        rects.push({ id: n.id, rect: labelRect(node) });
      }
    }
    for (const b of scene.layout.blocks)
      require_(
        !shown(cy.getElementById(`block:${b.id}`)),
        'R3',
        `${at}/block:${b.id}: block shown in full view`,
      );
    if (z === frame.zoom || z === 1) checkOverlap(at, rects);
    count('sampleZooms');
  }
  return { errors, counts };
};
const revealBatch = (start: number, amount: number, direction: 'in' | 'out') => {
  const order = direction === 'in' ? boundaries : [...boundaries].reverse();
  for (const boundary of order.slice(start, start + amount)) {
    for (const z of direction === 'in'
      ? [boundary - 1e-9 * boundary, boundary]
      : [boundary, boundary - 1e-9 * boundary]) {
      cy.zoom(z);
      const at = `reveal/${direction}/${String(z)}`;
      require_(Math.abs(cy.zoom() - z) <= 1e-14, 'R3', `${at}: zoom was clamped`);
      checkShown(at, fullExpected(z));
      if (boundaries.indexOf(boundary) % Math.max(1, Math.floor(boundaries.length / 12)) === 0) {
        const rects = cy
          .nodes()
          .filter((n) => shown(n))
          .map((n) => ({ id: n.id(), rect: labelRect(n) }));
        checkOverlap(at, rects);
      }
      count(`boundaries-${direction}`);
    }
  }
  return { errors, counts };
};
const focusBatch = (start: number, amount: number) => {
  for (const set of sets.slice(start, start + amount)) {
    const nodes = focus(set);
    const at = set.key;
    const sizes = new Map(scene.layout.nodes.map((n) => [n.id, n]));
    const block = scene.layout.blocks.find((b) => b.id === set.subject) ?? null;
    const view = { subject: set.subject, nodes: nodes.map(([id, x, y]) => ({ id, x, y })) };
    checkFrame(frameFocus(view, sizes, block, size), at);
    require_(cy.minZoom() === 1 && cy.maxZoom() === 1, 'R3', `${at}: focus zoom is not fixed at 1`);
    checkShown(at, new Set(set.ids));
    const rects: { id: string; rect: Rect }[] = [];
    for (const [id, x, y] of nodes) {
      const n = lookup.get(id);
      if (!n) throw new Error(`unknown focus id ${id}`);
      const node = cy.getElementById(id);
      const point = node.position();
      require_(near(point.x, x) && near(point.y, y), 'R2', `${at}/${id}: focus point differs`);
      checkLabel(node, n.label, labelRegion(n), at);
      rects.push({ id, rect: labelRect(node) });
    }
    for (const b of scene.layout.blocks) {
      const node = cy.getElementById(`block:${b.id}`);
      if (b.id === set.subject) {
        checkLabel(node, b.readings.flat(), blockRegion(b.id), at);
        rects.push({ id: node.id(), rect: labelRect(node) });
      } else require_(!shown(node), 'R3', `${at}/${node.id()}: non-subject block shown`);
    }
    const actualEdges = new Set(
      cy
        .edges()
        .filter((e) => e.visible())
        .map((e) => e.id()),
    );
    require_(
      actualEdges.size === set.lines.length && set.lines.every((l) => actualEdges.has(l.id)),
      'R3',
      `${at}: focus line set differs`,
    );
    checkSizes(
      at,
      nodes.map(([id]) => lookup.get(id) as LayoutNode),
    );
    checkOverlap(at, rects);
    count('focusViews');
  }
  return { errors, counts };
};
const show = async (key: string) => {
  if (key === 'full') full();
  else {
    const set = sets.find((s) => s.key === key);
    if (!set) throw new Error(`missing ${key}`);
    focus(set);
  }
  await paint();
};

const pixelCases = () => {
  const three = scene.layout.nodes.find((n) => n.label.length === 3);
  if (!three) throw new Error('no three-line label');
  const fit = frameFull(
    {
      nodes: scene.layout.nodes.map((n) => ({
        ...n,
        degree: 0,
        anchor: ANCHORS.some((a) => a === n.id),
      })),
    },
    size,
  ).zoom;
  const candidates = scene.layout.nodes.filter((n) => n.reveal > fit && n.reveal < 1);
  const sampled = Array.from(
    { length: 5 },
    (_, i) => candidates[Math.floor(((candidates.length - 1) * i) / 4)] as LayoutNode,
  );
  return {
    labels: [ANCHORS[0], three.id],
    boundaries: sampled.map((n) => ({ id: n.id, reveal: n.reveal })),
  };
};
const pixelPrepare = async (id: string, z: number, block = false) => {
  if (block) await show(`concept:${id}`);
  else full();
  cy.zoom(z);
  const n = lookup.get(id);
  if (!n) throw new Error(`unknown pixel id ${id}`);
  const raw = block ? blockRegion(id) : labelRegion(n);
  const p = cy.pan();
  cy.pan({
    x: p.x + size.width / 2 - (raw.left + raw.right) / 2,
    y: p.y + size.height / 2 - (raw.top + raw.bottom) / 2,
  });
  await paint();
  return block ? blockRegion(id) : labelRegion(n);
};
/** Samples the displayed renderer layers, not cy.png()'s independent export renderer. */
const pixelRead = (id: string, block = false) => {
  const n = lookup.get(id);
  if (!n) throw new Error(`unknown pixel id ${id}`);
  const region = block ? blockRegion(id) : labelRegion(n);
  const node = cy.getElementById(block ? `block:${id}` : id);
  const measured = shown(node) ? labelRect(node) : region;
  const search = union(region, measured);
  const composite = document.createElement('canvas');
  composite.width = size.width;
  composite.height = size.height;
  const ctx = composite.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('pixel context absent');
  const layers = [...canvas.querySelectorAll('canvas')]
    .filter((layer) => getComputedStyle(layer).display !== 'none')
    .sort((a, b) => Number(getComputedStyle(a).zIndex) - Number(getComputedStyle(b).zIndex));
  for (const layer of layers) ctx.drawImage(layer, 0, 0, size.width, size.height);
  const pixels = ctx.getImageData(0, 0, size.width, size.height).data;
  let inside = 0;
  let outside = 0;
  for (
    let y = Math.max(0, Math.floor(search.top) - 1);
    y < Math.min(size.height, Math.ceil(search.bottom) + 1);
    y++
  ) {
    for (
      let x = Math.max(0, Math.floor(search.left) - 1);
      x < Math.min(size.width, Math.ceil(search.right) + 1);
      x++
    ) {
      const at = (y * size.width + x) * 4;
      const r = pixels[at] ?? 0;
      const g = pixels[at + 1] ?? 0;
      const b = pixels[at + 2] ?? 0;
      if (Math.min(r, b) - g <= 40 || Math.min(r, b) <= 130) continue;
      if (
        x + 0.5 >= region.left &&
        x + 0.5 <= region.right &&
        y + 0.5 >= region.top &&
        y + 0.5 <= region.bottom
      )
        inside++;
      else outside++;
    }
  }
  count('pixelReads');
  return { id, inside, outside, layers: layers.length, region, measured };
};
const panStart = async () => {
  const block = [...scene.layout.blocks].sort((a, b) => b.H - a.H || a.id.localeCompare(b.id))[0];
  if (!block) throw new Error('no loop block');
  await show(`concept:${block.id}`);
  const n = lookup.get(block.id);
  if (!n) throw new Error('missing subject');
  const total = boxOf(n, block).bottom - boxOf(n, block).top;
  require_(
    total > size.height - 2 * METRICS.margin,
    'R5',
    `${block.id}: tallest block no longer exceeds inner canvas`,
  );
  const before = cy.pan();
  const rect = labelRect(cy.getElementById(`block:${block.id}`));
  return {
    id: block.id,
    before,
    distance: Math.max(40, rect.bottom - (size.height - METRICS.margin)),
    expected: block.readings.flat().join('\n'),
  };
};
const panEnd = (id: string, before: { x: number; y: number }) => {
  const block = scene.layout.blocks.find((b) => b.id === id);
  if (!block) throw new Error('no subject block');
  const node = cy.getElementById(`block:${id}`);
  const rect = labelRect(node);
  const last = { ...rect, top: rect.bottom - METRICS.font.size - 2 * METRICS.outline };
  require_(
    style(node, 'label') === block.readings.flat().join('\n'),
    'R5',
    `${id}: block lost its last reading or contains a cap`,
  );
  require_(cy.pan().y < before.y - 5, 'R5', `${id}: real pointer drag did not pan to the end`);
  require_(
    contains({ left: 0, top: 0, right: size.width, bottom: size.height }, last),
    'R5',
    `${id}: last reading outside canvas after drag ${JSON.stringify(last)}`,
  );
  count('panReadings');
  return { errors, counts, last, pan: cy.pan() };
};
const reset = () => {
  adapter.destroy();
};
const result = (): Result => ({ errors, counts });

declare global {
  interface Window {
    layoutProbe: {
      boot: typeof boot;
      samples: typeof samples;
      revealBatch: typeof revealBatch;
      focusBatch: typeof focusBatch;
      show: typeof show;
      pixelCases: typeof pixelCases;
      pixelPrepare: typeof pixelPrepare;
      pixelRead: typeof pixelRead;
      panStart: typeof panStart;
      panEnd: typeof panEnd;
      reset: typeof reset;
      result: typeof result;
      paint: typeof paint;
    };
  }
}
window.layoutProbe = {
  boot,
  samples,
  revealBatch,
  focusBatch,
  show,
  pixelCases,
  pixelPrepare,
  pixelRead,
  panStart,
  panEnd,
  reset,
  result,
  paint,
};
