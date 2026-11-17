// Tester-only Canvas 2D reference; never harvested. FAULT variants are committed witnesses.
import type { NetworkScene } from './asset.js';
import { frameFocus } from './focus.js';
import { ANCHORS, boxOf, frameFull } from './geometry.js';

const FAULT: string = 'focus-only';
export const NETWORK_FONT = '600 13px "Atkinson Hyperlegible Next"';
export type NetworkCanvasView =
  | { kind: 'full'; scene: NetworkScene }
  | {
      kind: 'focus';
      scene: NetworkScene;
      subject: string | null;
      nodes: [string, number, number][];
      lines: string[];
    };
export interface NetworkCanvas {
  show(view: NetworkCanvasView): void;
  zoomTo(zoom: number, at?: { x: number; y: number }): void;
  camera(): { zoom: number; pan: { x: number; y: number }; minZoom: number; maxZoom: number };
  destroy(): void;
}
export const mountNetworkCanvas = (
  host: HTMLElement,
  onSelect: (id: string) => void,
): NetworkCanvas => {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
  host.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no context');
  let current: NetworkCanvasView | undefined;
  let ready = false;
  let disposed = false;
  let pending = 0;
  let generation = 0;
  let zoom = 1;
  let pan = { x: 0, y: 0 };
  let minZoom = 1;
  let maxZoom = 1;
  let points = new Map<string, { x: number; y: number }>();
  let nodes: NetworkScene['layout']['nodes'] = [];
  let lines: NetworkScene['network']['lines'] = [];
  let colours: Record<string, string> = {};
  const radius = (id: string) => (ANCHORS.some((a) => a === id) ? 9 : 5);
  const point = (id: string) => {
    const p = points.get(id);
    if (!p) throw new Error(`unknown concept ${id}`);
    return { x: p.x * zoom + pan.x, y: p.y * zoom + pan.y };
  };
  const token = (name: string) => {
    const value = getComputedStyle(host).getPropertyValue(name).trim();
    if (!value) throw new Error(`missing ${name}`);
    return value;
  };
  const schedule = () => {
    if (disposed) return;
    if (!pending)
      pending = requestAnimationFrame(() => {
        pending = 0;
        draw();
      });
  };
  const draw = () => {
    if (!ready || !current) return;
    const width = host.clientWidth;
    const height = host.clientHeight;
    const dpr = devicePixelRatio;
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }
    const c = ctx;
    c.setTransform(FAULT === 'dpr' ? 1 : dpr, 0, 0, FAULT === 'dpr' ? 1 : dpr, 0, 0);
    c.fillStyle = colours['--surface-sunken'] ?? '';
    c.fillRect(0, 0, width, height);
    const groups = new Map<string, typeof lines>();
    for (const line of lines) {
      const key = [line.source, line.target].sort().join('\0');
      const group = groups.get(key) ?? [];
      group.push(line);
      groups.set(key, group);
    }
    c.lineWidth = 1.5;
    c.strokeStyle = colours['--graph-edge'] ?? '';
    c.fillStyle = colours['--graph-edge'] ?? '';
    for (const group of groups.values())
      for (let i = 0; i < group.length; i++) {
        const line = group[i];
        if (!line) continue;
        const a = point(line.source);
        const b = point(line.target);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const length = Math.hypot(dx, dy);
        const ux = dx / length;
        const uy = dy / length;
        const end = {
          x: b.x - (radius(line.target) + 1) * ux,
          y: b.y - (radius(line.target) + 1) * uy,
        };
        const canonical = line.source < line.target ? 1 : -1;
        const offset = (i - (group.length - 1) / 2) * 10;
        const ctrl = {
          x: (a.x + end.x) / 2 - uy * offset * 2 * canonical,
          y: (a.y + end.y) / 2 + ux * offset * 2 * canonical,
        };
        if (
          Math.max(a.x, end.x, ctrl.x) + 8 < 0 ||
          Math.min(a.x, end.x, ctrl.x) - 8 > width ||
          Math.max(a.y, end.y, ctrl.y) + 8 < 0 ||
          Math.min(a.y, end.y, ctrl.y) - 8 > height
        )
          continue;
        c.beginPath();
        c.moveTo(a.x, a.y);
        if (group.length === 1 || FAULT === 'parallel') c.lineTo(end.x, end.y);
        else c.quadraticCurveTo(ctrl.x, ctrl.y, end.x, end.y);
        c.stroke();
        if (FAULT !== 'arrows') {
          c.beginPath();
          c.moveTo(end.x, end.y);
          c.lineTo(end.x - 7 * ux - 3 * uy, end.y - 7 * uy + 3 * ux);
          c.lineTo(end.x - 7 * ux + 3 * uy, end.y - 7 * uy - 3 * ux);
          c.closePath();
          c.fill();
        }
      }
    const shown: typeof nodes = [];
    for (const node of nodes) {
      const p = point(node.id);
      const block =
        current.kind === 'focus' && current.subject === node.id
          ? current.scene.layout.blocks.find((b) => b.id === node.id)
          : undefined;
      const box = boxOf(node, block);
      if (
        p.x + box.right < 0 ||
        p.x + box.left > width ||
        p.y + box.bottom < 0 ||
        p.y + box.top > height
      )
        continue;
      c.beginPath();
      c.arc(p.x, p.y, radius(node.id), 0, Math.PI * 2);
      c.fillStyle = colours[node.id] ?? '';
      c.fill();
      if (FAULT === 'focus-only' && current.kind === 'focus' && node.id !== current.subject)
        continue;
      if (
        current.kind === 'focus' ||
        FAULT === 'always' ||
        (FAULT === 'strict' ? node.reveal < zoom : node.reveal <= zoom)
      )
        shown.push(node);
    }
    c.font =
      FAULT === 'sizes' ? `600 ${String(13 * zoom)}px "Atkinson Hyperlegible Next"` : NETWORK_FONT;
    c.textRendering = FAULT === 'hinted' ? 'auto' : 'geometricPrecision';
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.lineJoin = 'round';
    c.lineWidth = 6;
    c.strokeStyle = colours['--surface-sunken'] ?? '';
    const text = (list: string[], x: number, y: number, colour: string) => {
      c.fillStyle = colour;
      for (let k = 0; k < list.length; k++) {
        const line = list[k];
        if (line === undefined) continue;
        c.strokeText(line, x, y + k * 15.6);
        c.fillText(line, x, y + k * 15.6);
      }
    };
    for (const node of shown) {
      const p = point(node.id);
      const y = p.y + 9 + 4 + 3 + 10;
      text(
        node.label,
        p.x,
        y,
        colours[FAULT === 'invisible' ? '--surface-sunken' : '--text'] ?? '',
      );
      const block =
        current.kind === 'focus' && current.subject === node.id
          ? current.scene.layout.blocks.find((b) => b.id === node.id)
          : undefined;
      if (block)
        text(
          FAULT === 'cap' ? block.readings.flat().slice(0, 3) : block.readings.flat(),
          p.x,
          y + node.H + (FAULT === 'gap' ? 0 : 4),
          colours['--text-muted'] ?? '',
        );
    }
    canvas.dataset.drawnGeneration = String(generation);
  };
  const frames = new WeakMap<NetworkScene, Map<string, ReturnType<typeof frameFull>>>();
  const cachedFull = (scene: NetworkScene, size: { width: number; height: number }) => {
    let cache = frames.get(scene);
    if (!cache) {
      cache = new Map();
      frames.set(scene, cache);
    }
    const key = `${String(size.width)}:${String(size.height)}`;
    let f = cache.get(key);
    if (!f) {
      f = frameFull(scene.layout, size);
      cache.set(key, f);
    }
    return f;
  };
  const show = (view: NetworkCanvasView) => {
    const sizes = new Map(view.scene.layout.nodes.map((n) => [n.id, n]));
    const selected =
      view.kind === 'full'
        ? view.scene.layout.nodes.map((n) => [n.id, n.x, n.y] as [string, number, number])
        : view.nodes;
    const candidate = new Map(
      selected.map(([id, x, y]) => {
        if (!sizes.has(id)) throw new Error(`unknown concept ${id}`);
        return [id, { x, y }] as const;
      }),
    );
    if (view.kind === 'focus' && view.subject !== null && !candidate.has(view.subject))
      throw new Error(`subject outside view ${view.subject}`);
    const wanted = view.kind === 'full' ? view.scene.network.lines.map((l) => l.id) : view.lines;
    const lineMap = new Map(view.scene.network.lines.map((l) => [l.id, l]));
    const next = wanted.map((id) => {
      const l = lineMap.get(id);
      if (!l) throw new Error(`unknown line ${id}`);
      if (!candidate.has(l.source) || !candidate.has(l.target))
        throw new Error(`line leaving view ${id}`);
      return l;
    });
    if (current?.scene !== view.scene) {
      const nextColours = Object.fromEntries(
        ['--text', '--text-muted', '--graph-edge', '--surface-sunken', '--concept-other'].map(
          (key) => [key, token(key)],
        ),
      );
      for (const concept of view.scene.network.concepts)
        nextColours[concept.id] = view.scene.network.classes.some(
          (c) => c.id === concept.class && c.filled,
        )
          ? token(`--concept-${concept.class}`)
          : token('--concept-other');
      colours = nextColours;
    }
    current = view;
    points = candidate;
    nodes = selected.map(([id]) => sizes.get(id) as (typeof nodes)[number]);
    lines = next;
    const size = { width: host.clientWidth, height: host.clientHeight };
    const frame =
      view.kind === 'full'
        ? cachedFull(view.scene, size)
        : frameFocus(
            { subject: view.subject, nodes: selected.map(([id, x, y]) => ({ id, x, y })) },
            sizes,
            view.scene.layout.blocks.find((b) => b.id === view.subject) ?? null,
            size,
          );
    zoom = frame.zoom;
    pan = { ...frame.pan };
    minZoom = frame.zoom;
    maxZoom = 1;
    canvas.dataset.viewGeneration = String(++generation);
    schedule();
  };
  const zoomTo = (value: number, at = { x: host.clientWidth / 2, y: host.clientHeight / 2 }) => {
    const next = Math.max(minZoom, Math.min(maxZoom, value));
    const factor = next / zoom;
    pan = { x: at.x - (at.x - pan.x) * factor, y: at.y - (at.y - pan.y) * factor };
    zoom = next;
    schedule();
  };
  const pointers = new Map<
    number,
    { x: number; y: number; startX: number; startY: number; time: number }
  >();
  let pinched = false;
  const down = (event: PointerEvent) => {
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, {
      x: event.offsetX,
      y: event.offsetY,
      startX: event.offsetX,
      startY: event.offsetY,
      time: performance.now(),
    });
    if (pointers.size > 1) pinched = true;
  };
  const move = (event: PointerEvent) => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    if (pointers.size >= 2) {
      const pair = [...pointers.values()];
      const a = pair[0];
      const b = pair[1];
      if (!a || !b) return;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      pointer.x = event.offsetX;
      pointer.y = event.offsetY;
      const next = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const ratio = Math.hypot(a.x - b.x, a.y - b.y) / distance;
      zoomTo(zoom * ratio, mid);
      pan = { x: pan.x + next.x - mid.x, y: pan.y + next.y - mid.y };
    } else {
      pan = { x: pan.x + event.offsetX - pointer.x, y: pan.y + event.offsetY - pointer.y };
      pointer.x = event.offsetX;
      pointer.y = event.offsetY;
    }
    schedule();
  };
  const up = (event: PointerEvent) => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    if (
      !pinched &&
      Math.hypot(event.offsetX - pointer.startX, event.offsetY - pointer.startY) < 6 &&
      performance.now() - pointer.time < 600 &&
      current
    ) {
      const ranked = nodes
        .map((n) => ({ n, p: point(n.id) }))
        .sort(
          (a, b) =>
            Math.hypot(event.offsetX - a.p.x, event.offsetY - a.p.y) -
            Math.hypot(event.offsetX - b.p.x, event.offsetY - b.p.y),
        );
      const hit =
        ranked.find(
          ({ n, p }) => Math.hypot(event.offsetX - p.x, event.offsetY - p.y) <= radius(n.id) + 6,
        ) ??
        ranked.find(({ n, p }) => {
          const box = boxOf(n);
          return (
            (current?.kind === 'focus' || n.reveal <= zoom) &&
            event.offsetX >= p.x + box.left &&
            event.offsetX <= p.x + box.right &&
            event.offsetY >= p.y + 13 &&
            event.offsetY <= p.y + box.bottom
          );
        });
      if (hit) onSelect(hit.n.id);
    }
    pointers.delete(event.pointerId);
    if (!pointers.size) pinched = false;
  };
  const cancel = (event: PointerEvent) => {
    pointers.delete(event.pointerId);
    if (!pointers.size) pinched = false;
  };
  const wheel = (event: WheelEvent) => {
    event.preventDefault();
    zoomTo(zoom * Math.exp(-0.0015 * event.deltaY), { x: event.offsetX, y: event.offsetY });
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('wheel', wheel, { passive: false });
  const observer = new ResizeObserver(() => {
    if (current) show(current);
  });
  observer.observe(host);
  void document.fonts.load(NETWORK_FONT).then(() => {
    if (!disposed) {
      ready = true;
      schedule();
    }
  });
  return {
    show,
    zoomTo,
    camera: () => ({ zoom, pan: { ...pan }, minZoom, maxZoom }),
    destroy: () => {
      disposed = true;
      pointers.clear();
      observer.disconnect();
      cancelAnimationFrame(pending);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', cancel);
      canvas.removeEventListener('wheel', wheel);
      canvas.remove();
    },
  };
};
