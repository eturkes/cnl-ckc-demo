import '../../src/app.css';
import { flush, frame, observe } from './observe.js';
import {
  blockRegion,
  grade,
  inside,
  labelRegion,
  near,
  point,
  unitsOf,
  type Camera,
  type Ink,
  type NodeModel,
  type Rect,
  type Result,
} from './oracle.js';

import type { NetworkScene } from '../../src/network/asset.js';
import { mountNetworkCanvas, type NetworkCanvas } from '../../src/network/canvas.js';
import { frameFocus } from '../../src/network/focus.js';
import { ANCHORS, boxOf, frameFull, METRICS } from '../../src/network/geometry.js';
export type { Result } from './oracle.js';
interface FocusSet {
  key: string;
  subject: string | null;
  ids: string[];
  lines: { id: string }[];
}
const host = document.querySelector<HTMLElement>('#canvas');
if (!host) throw new Error('probe host absent');
let adapter: NetworkCanvas;
let scene: NetworkScene;
let sets: FocusSet[];
let ink: Ink;
let nodes: NodeModel[];
let subject: string | null = null;
let viewLines: NetworkScene['network']['lines'];
let boundaries: NodeModel[];
let canvas: HTMLCanvasElement;
let font: string;
const selected: string[] = [];
const result: Result = { errors: {}, counts: {} };
const req = (ok: boolean, rule: string, message: string) => {
  if (!ok) {
    const row = (result.errors[rule] ??= []);
    if (row.length < 4 && !row.includes(message)) row.push(message);
  }
};
const count = (key: string, n = 1) => {
  result.counts[key] = (result.counts[key] ?? 0) + n;
};
const collect = (read: Result) => {
  for (const [rule, messages] of Object.entries(read.errors))
    for (const message of messages) req(false, rule, message);
  for (const [key, n] of Object.entries(read.counts)) count(key, n);
};
const size = () => ({ width: host.clientWidth, height: host.clientHeight });
const layoutForFrame = () => ({
  nodes: scene.layout.nodes.map((n) => ({
    ...n,
    anchor: ANCHORS.some((a) => a === n.id),
    degree: 0,
  })),
});
const fullFrame = () => frameFull(layoutForFrame(), size());
const camera = (): Camera => adapter.camera();
const full = () => {
  adapter.show({ kind: 'full', scene });
  nodes = scene.layout.nodes;
  subject = null;
  viewLines = scene.network.lines;
};
const focus = (set: FocusSet) => {
  const tuple = scene.layout.focus[set.key];
  if (!tuple) throw new Error(`missing focus ${set.key}`);
  const lookup = new Map(scene.layout.nodes.map((n) => [n.id, n]));
  nodes = tuple.map(([id, x, y]) => {
    const n = lookup.get(id);
    if (!n) throw new Error(`unknown ${id}`);
    return { ...n, x, y, reveal: -Infinity };
  });
  subject = set.subject;
  const wanted = new Set(set.lines.map((l) => l.id));
  viewLines = scene.network.lines.filter((l) => wanted.has(l.id));
  adapter.show({ kind: 'focus', scene, subject, nodes: tuple, lines: [...wanted] });
};
const draw = () => {
  flush();
  req(
    canvas.dataset.viewGeneration === canvas.dataset.drawnGeneration,
    'R2',
    'view/drawn generation mismatch',
  );
};
const read = (at: string, overlap = false) => {
  draw();
  const reading = grade({
    calls: frame(),
    nodes,
    lines: viewLines,
    subject,
    blocks: scene.layout.blocks,
    camera: camera(),
    ...size(),
    dpr: devicePixelRatio,
    font,
    ink,
    at,
    overlap,
  });
  collect(reading);
  return reading;
};
const paint = async () => {
  await Promise.resolve();
  draw();
};
const show = async (key: string) => {
  if (key === 'full') full();
  else {
    const set = sets.find((s) => s.key === key);
    if (!set) throw new Error(`unknown ${key}`);
    focus(set);
  }
  await paint();
};
const boot = async (input: { sets: FocusSet[]; ink: Ink; sentinel?: boolean }) => {
  sets = input.sets;
  ink = input.ink;
  scene = {
    network: (await (await fetch('/clinical-network.json')).json()) as NetworkScene['network'],
    layout: (await (await fetch('/clinical-network-layout.json')).json()) as NetworkScene['layout'],
  };
  const query = `${String(METRICS.font.weight)} ${String(METRICS.font.size)}px "${METRICS.font.family}"`;
  await document.fonts.load(query, 'acute pain');
  await document.fonts.ready;
  const loaded = [...document.fonts].some(
    (f) => f.family.replaceAll(/['"]/g, '') === METRICS.font.family && f.status === 'loaded',
  );
  const fetched = performance
    .getEntriesByType('resource')
    .some((r) => r.name.includes('/atkinson-hyperlegible-next-latin-wght-normal.woff2'));
  req(
    loaded && fetched && document.fonts.check(query),
    'R1',
    `loaded FontFace=${String(loaded)} shipped latin resource=${String(fetched)} check=${String(document.fonts.check(query))}`,
  );
  const temporary = document.createElement('canvas').getContext('2d');
  if (!temporary) throw new Error('font context absent');
  temporary.font = query;
  font = temporary.font;
  if (input.sentinel) {
    host.style.setProperty('--text', '#ff00ff');
    host.style.setProperty('--text-muted', '#ff00ff');
  }
  observe(host);
  adapter = mountNetworkCanvas(host, (id) => selected.push(id));
  full();
  canvas = host.querySelector('canvas') as HTMLCanvasElement;
  await document.fonts.ready;
  await Promise.resolve();
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  draw();
  req(
    host.querySelectorAll('canvas').length === 1 &&
      canvas.width === host.clientWidth * devicePixelRatio &&
      canvas.height === host.clientHeight * devicePixelRatio,
    'R3',
    'canvas backing store does not match DPR',
  );
  const fit = fullFrame().zoom;
  boundaries = scene.layout.nodes.filter((n) => n.reveal > fit);
  req(boundaries.length >= 5 && sets.length > 0, 'R3', 'empty reveal/focus inventory');
  return { boundaries: boundaries.length, focus: sets.length };
};
const checkFrame = (expected: { zoom: number; pan: { x: number; y: number } }, at: string) => {
  const c = camera();
  req(
    near(c.zoom, expected.zoom) && near(c.pan.x, expected.pan.x) && near(c.pan.y, expected.pan.y),
    'R2',
    `${at}: camera proposal differs from shared frame`,
  );
};
const samples = () => {
  full();
  const fit = fullFrame();
  checkFrame(fit, 'full');
  const c = camera();
  req(near(c.minZoom, fit.zoom) && near(c.maxZoom, 1), 'R3', 'full zoom limits differ');
  for (const z of [
    fit.zoom,
    ...Array.from({ length: 8 }, (_, i) => fit.zoom * (1 / fit.zoom) ** ((i + 1) / 9)),
    1,
  ]) {
    adapter.zoomTo(z);
    read(`sample/${String(z)}`, z === fit.zoom || z === 1);
    count('sampleZooms');
  }
  return result;
};
const revealBatch = (start: number, amount: number, direction: 'in' | 'out') => {
  const ordered = direction === 'in' ? boundaries : [...boundaries].reverse();
  const fit = fullFrame();
  for (const n of ordered.slice(start, start + amount)) {
    const at = { x: n.x * fit.zoom + fit.pan.x, y: n.y * fit.zoom + fit.pan.y };
    full();
    for (const z of direction === 'in'
      ? [n.reveal - 1e-9 * n.reveal, n.reveal]
      : [n.reveal, n.reveal - 1e-9 * n.reveal]) {
      adapter.zoomTo(z, at);
      const ratio = z / fit.zoom;
      checkFrame(
        {
          zoom: z,
          pan: { x: at.x - (at.x - fit.pan.x) * ratio, y: at.y - (at.y - fit.pan.y) * ratio },
        },
        `boundary/${n.id}`,
      );
      read(
        `boundary/${direction}/${n.id}/${String(z)}`,
        boundaries.indexOf(n) % Math.max(1, Math.floor(boundaries.length / 12)) === 0,
      );
      count(`boundaries-${direction}`);
    }
  }
  return result;
};
const focusBatch = (start: number, amount: number, inventory = true) => {
  const sizes = new Map(scene.layout.nodes.map((n) => [n.id, n]));
  for (const set of sets.slice(start, start + amount)) {
    focus(set);
    const tuple = scene.layout.focus[set.key];
    if (!tuple) throw new Error('missing view');
    checkFrame(
      frameFocus(
        { subject: set.subject, nodes: tuple.map(([id, x, y]) => ({ id, x, y })) },
        sizes,
        scene.layout.blocks.find((b) => b.id === set.subject) ?? null,
        size(),
      ),
      set.key,
    );
    req(
      camera().minZoom === 1 && camera().maxZoom === 1,
      'R3',
      `${set.key}: focus limits not fixed`,
    );
    read(set.key, true);
    if (inventory) count('focusViews');
  }
  return result;
};
const preflight = () => {
  for (const key of ['concept:acute-pain', 'concept:opioid-therapy']) {
    const i = sets.findIndex((s) => s.key === key);
    if (i < 0) throw new Error(`missing ${key}`);
    focusBatch(i, 1, false);
  }
  full();
  return result;
};
const pixelCases = () => {
  const n = scene.layout.nodes.find((n) => n.label.length === 3);
  if (!n) throw new Error('no three-line label');
  const sampled = Array.from(
    { length: 5 },
    (_, i) => boundaries[Math.floor(((boundaries.length - 1) * i) / 4)] as NodeModel,
  );
  return {
    labels: [ANCHORS[0], n.id],
    boundaries: sampled.map((n) => ({ id: n.id, reveal: n.reveal })),
  };
};
const regionOf = (id: string, block = false) => {
  const n = nodes.find((n) => n.id === id);
  if (!n) throw new Error(`missing ${id}`);
  const p = point(n, camera());
  if (!block) return labelRegion(n, p);
  const b = scene.layout.blocks.find((b) => b.id === id);
  if (!b) throw new Error('no block');
  return blockRegion(n, b, p);
};
const pixelPrepare = async (id: string, z: number, block = false) => {
  if (block) await show(`concept:${id}`);
  else {
    full();
    const n = nodes.find((n) => n.id === id);
    if (!n) throw new Error('no pixel subject');
    const fit = fullFrame();
    adapter.zoomTo(z, { x: n.x * fit.zoom + fit.pan.x, y: n.y * fit.zoom + fit.pan.y });
  }
  draw();
  return regionOf(id, block);
};
const pixelRead = (id: string, block = false) => {
  const target = regionOf(id, block);
  const dpr = devicePixelRatio;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('pixel context absent');
  const bytes = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const allowed = [
    ...new Map(
      unitsOf(nodes, subject, scene.layout.blocks, camera())
        .filter((u) => u.part === 'label' || u.id === subject)
        .map((u) => [`${u.id}:${u.part}`, u.region]),
    ).values(),
  ];
  let insideTarget = 0;
  let outside = 0;
  let total = 0;
  const expanded = (r: Rect, x: number, y: number) =>
    x >= r.left * dpr - 1 &&
    x <= r.right * dpr + 1 &&
    y >= r.top * dpr - 1 &&
    y <= r.bottom * dpr + 1;
  const search = {
    left: Math.floor(target.left * dpr) - 2,
    right: Math.ceil(target.right * dpr) + 2,
    top: Math.floor(target.top * dpr) - 2,
    bottom: Math.ceil(target.bottom * dpr) + 2,
  };
  for (let y = 0; y < canvas.height; y++)
    for (let x = 0; x < canvas.width; x++) {
      const at = (y * canvas.width + x) * 4;
      const r = bytes[at] ?? 0;
      const g = bytes[at + 1] ?? 0;
      const b = bytes[at + 2] ?? 0;
      if (Math.min(r, b) - g <= 40 || Math.min(r, b) <= 130) continue;
      total++;
      if (expanded(target, x + 0.5, y + 0.5)) insideTarget++;
      if (
        x >= search.left &&
        x <= search.right &&
        y >= search.top &&
        y <= search.bottom &&
        !expanded(target, x + 0.5, y + 0.5)
      )
        outside++;
      if (!allowed.some((r) => expanded(r, x + 0.5, y + 0.5)))
        req(
          false,
          'R3PX',
          `sentinel pixel outside every region ${String(x)},${String(y)} at DPR ${String(dpr)}`,
        );
    }
  count('pixelReads');
  return { id, inside: insideTarget, outside, total, layers: 1 };
};
const panStart = async () => {
  const b = [...scene.layout.blocks].sort((a, b) => b.H - a.H || a.id.localeCompare(b.id))[0];
  if (!b) throw new Error('no tallest block');
  await show(`concept:${b.id}`);
  const n = nodes.find((n) => n.id === b.id);
  if (!n) throw new Error('subject absent');
  const box = boxOf(n, b);
  req(
    box.bottom - box.top > host.clientHeight - 24,
    'R5',
    `${b.id}: tallest block does not exceed inner height`,
  );
  return {
    id: b.id,
    before: camera().pan,
    distance: Math.max(40, regionOf(b.id, true).bottom - (host.clientHeight - 12)),
  };
};
const panEnd = (id: string, before: { x: number; y: number }) => {
  const reading = read('R5/after-drag');
  const b = scene.layout.blocks.find((b) => b.id === id);
  if (!b) throw new Error('no block');
  const last = reading.texts.find(
    (t) =>
      t.unit.id === id &&
      t.unit.part === 'block' &&
      t.unit.index === b.readings.flat().length - 1 &&
      t.kind === 'strokeText',
  );
  req(!!last, 'R5', `${id}: final reading missing/capped`);
  if (last)
    req(
      inside({ left: 0, top: 0, right: host.clientWidth, bottom: host.clientHeight }, last.ink),
      'R5',
      `${id}: last ink outside canvas`,
    );
  req(camera().pan.y < before.y - 5, 'R5', `${id}: pointer drag did not pan`);
  count('panReadings');
  return result;
};
const interactionTargets = async () => {
  await show('concept:acute-pain');
  const reading = read('tap-targets');
  const n = nodes.find((n) => n.id === 'acute-pain');
  if (!n) throw new Error('no anchor');
  const p = reading.dots.get(n.id);
  if (!p) throw new Error('anchor dot absent');
  const r = labelRegion(n, p);
  return {
    id: n.id,
    dot: p,
    label: { x: p.x, y: (r.top + r.bottom) / 2 },
    empty: { x: 2, y: 2 },
    before: selected.length,
  };
};
const selection = (expected: string | null, before: number) => {
  req(
    selected.length === before + (expected === null ? 0 : 1) &&
      (expected === null || selected.at(-1) === expected),
    'R6',
    `tap expected ${expected ?? 'nothing'} got ${selected.slice(before).join(',')}`,
  );
  count('taps');
  return selected.length;
};
const reset = () => {
  adapter.destroy();
  flush();
  req(host.querySelector('canvas') === null, 'EXIT', 'destroy left its canvas');
};
const status = () => result;
declare global {
  interface Window {
    layoutProbe: {
      boot: typeof boot;
      samples: typeof samples;
      preflight: typeof preflight;
      revealBatch: typeof revealBatch;
      focusBatch: typeof focusBatch;
      show: typeof show;
      pixelCases: typeof pixelCases;
      pixelPrepare: typeof pixelPrepare;
      pixelRead: typeof pixelRead;
      panStart: typeof panStart;
      panEnd: typeof panEnd;
      interactionTargets: typeof interactionTargets;
      selection: typeof selection;
      reset: typeof reset;
      result: typeof status;
      paint: typeof paint;
    };
  }
}
window.layoutProbe = {
  boot,
  samples,
  preflight,
  revealBatch,
  focusBatch,
  show,
  pixelCases,
  pixelPrepare,
  pixelRead,
  panStart,
  panEnd,
  interactionTargets,
  selection,
  reset,
  result: status,
  paint,
};
