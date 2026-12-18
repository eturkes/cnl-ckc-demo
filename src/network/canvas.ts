// The clinical network's renderer: draws the build-time layout in screen px, every size fixed (13 px
// labels, 10 px dots, 1.5 px lines at any zoom) — no per-zoom restyle, which through Cytoscape's
// style system cost 139–683 ms a zoom step (`Decisions`, g4b). One adapter, two geometry backends:
// WebGL2 under a Canvas 2D label layer, or the whole g4b frame on the label canvas alone. Contract
// `.agent/contracts/g4.md` `## Canvas adapter` + `### Geometry backends` (W1–W10); the 2D route is
// graded by `pnpm layout:check`, the WebGL route by `pnpm webgl:check`.

import type { NetworkScene } from './asset.ts';
import {
  ANCHORS,
  METRICS,
  boxOf,
  frameFocus,
  frameFull,
  type Canvas,
  type Frame,
  type Size,
} from './geometry.ts';
import { GeometryFailure, glGeometry, rgbOf, type GlGeometry, type Rgb } from './gl/geometry.ts';
import { meshLine, type MeshBuffer } from './gl/mesh.ts';
import { fanOffsets, lineShape } from './strokes.ts';

export type { NetworkScene } from './asset.ts';

export type NetworkCanvasView =
  | { readonly kind: 'full'; readonly scene: NetworkScene }
  | {
      readonly kind: 'focus';
      readonly scene: NetworkScene;
      readonly subject: string | null;
      /** `[id, x, y]` at zoom 1: a `layout.focus` entry, or `layoutFocus`'s view for a trace. */
      readonly nodes: readonly (readonly [string, number, number])[];
      /** The line ids the view draws. */
      readonly lines: readonly string[];
    };

export interface NetworkCamera {
  readonly zoom: number;
  readonly pan: { readonly x: number; readonly y: number };
  readonly minZoom: number;
  readonly maxZoom: number;
}

/**
 * `geometry`: `'auto'` (default) draws the geometry with WebGL2 where admitted, under the Canvas 2D
 * label layer; `'2d'` forces the Canvas 2D route, the g4b frame, which `layout:check` and K3's 2D
 * reference grade. `onFailure`: called once when no layer can draw (W10); without it the frame
 * callback rethrows.
 */
export interface NetworkCanvasOptions {
  readonly geometry?: 'auto' | '2d';
  readonly onFailure?: (error: Error) => void;
}

export interface NetworkCanvas {
  show(view: NetworkCanvasView): void;
  /** Zoom about a canvas point (default: its centre), clamped to the view's limits. */
  zoomTo(zoom: number, at?: { readonly x: number; readonly y: number }): void;
  camera(): NetworkCamera;
  destroy(): void;
}

const { font, outline, dot, anchorDot, radius, labelGap, lineWidth, maxZoom } = METRICS;

/** The canvas font as `document.fonts` names it: no label draws before this face loads. */
export const NETWORK_FONT = `${String(font.weight)} ${String(font.size)}px "${font.family}"`;
/**
 * Alphabetic baseline below a line's top. The shipped face's ink over every label and reading
 * line at 13 px rises ≤ 9.607 px and falls ≤ 2.574 px (HarfBuzz glyph extents), so a baseline at
 * 10 keeps all ink inside the line's 13 px band.
 */
export const BASELINE = 10;
const LINE_STEP = font.size * font.lineHeight;
/** A tap moves less than this; more is a pan. */
const TAP_SLOP = 6;
const TAP_MS = 600;
/** Screen px around a dot that still hits it. */
const HIT_SLACK = 6;
const WHEEL_RATE = 0.0015;
/** A lost context has this long to come back before the 2D route latches (a policy, unmeasured). */
const RESTORE_MS = 3000;
/** Device px a dot's polygon may stray from its circle, as the line mesh's sag. */
const DOT_SAG = 0.05;

const PALETTE = [
  '--text',
  '--text-muted',
  '--surface-sunken',
  '--graph-edge',
  '--concept-other',
] as const;

type Palette = {
  readonly base: Readonly<Record<(typeof PALETTE)[number], string>>;
  /** A filled class's colour; null for a class on the shared grey. */
  readonly fills: ReadonlyMap<string, string | null>;
};

/** Every colour comes from a token; a missing token fails by name. */
const paletteOf = (container: HTMLElement, scene: NetworkScene): Palette => {
  const computed = getComputedStyle(container);
  const missing: string[] = [];
  const read = (token: string): string => {
    const value = computed.getPropertyValue(token).trim();
    if (value === '') missing.push(token);
    return value;
  };
  const base = Object.fromEntries(PALETTE.map((t) => [t, read(t)])) as Palette['base'];
  const fills = new Map(
    scene.network.classes.map((c) => [c.id, c.filled ? read(`--concept-${c.id}`) : null]),
  );
  if (missing.length > 0) throw new Error(`network palette is undefined: ${missing.join(', ')}`);
  return { base, fills };
};

interface ModelLine {
  readonly id: string;
  readonly source: number;
  readonly target: number;
}

/** A scene's arrays, built once per `NetworkScene` identity. */
interface Model {
  readonly scene: NetworkScene;
  readonly ids: readonly string[];
  readonly index: ReadonlyMap<string, number>;
  /** Layout points, model px. */
  readonly layoutX: Float64Array;
  readonly layoutY: Float64Array;
  readonly reveal: Float64Array;
  readonly radius: Float64Array;
  readonly labels: readonly (readonly string[])[];
  readonly sizes: ReadonlyMap<string, Size>;
  readonly blocks: ReadonlyMap<string, Size & { readonly lines: readonly string[] }>;
  /** Each node's codebook class, '' for none. */
  readonly classes: readonly string[];
  readonly lines: readonly ModelLine[];
  readonly lineIndex: ReadonlyMap<string, number>;
}

const modelOf = (scene: NetworkScene): Model => {
  const { layout, network } = scene;
  const ids = layout.nodes.map((n) => n.id);
  const index = new Map(ids.map((id, i) => [id, i]));
  const anchors = new Set<string>(ANCHORS);
  const classOf = new Map(network.concepts.map((c) => [c.id, c.class]));
  const lines = network.lines.map((l) => ({
    id: l.id,
    source: index.get(l.source) ?? -1,
    target: index.get(l.target) ?? -1,
  }));
  return {
    scene,
    ids,
    index,
    layoutX: Float64Array.from(layout.nodes, (n) => n.x),
    layoutY: Float64Array.from(layout.nodes, (n) => n.y),
    reveal: Float64Array.from(layout.nodes, (n) => n.reveal),
    radius: Float64Array.from(layout.nodes, (n) => (anchors.has(n.id) ? anchorDot : dot) / 2),
    labels: layout.nodes.map((n) => n.label),
    sizes: new Map(layout.nodes.map((n) => [n.id, { W: n.W, H: n.H }])),
    blocks: new Map(layout.blocks.map((b) => [b.id, { W: b.W, H: b.H, lines: b.readings.flat() }])),
    classes: ids.map((id) => classOf.get(id) ?? ''),
    lines,
    lineIndex: new Map(lines.map((l, i) => [l.id, i])),
  };
};

/** Node indices per resolved fill, in first-appearance (layout) order: each colour fills once. */
type Groups = readonly (readonly [string, readonly number[]])[];

const groupsOf = (model: Model, palette: Palette): Groups => {
  const groups = new Map<string, number[]>();
  for (const [i, c] of model.classes.entries()) {
    // An unfilled class and the codebook's no-class state share the grey.
    const fill = palette.fills.get(c) ?? palette.base['--concept-other'];
    const members = groups.get(fill);
    if (members === undefined) groups.set(fill, [i]);
    else members.push(i);
  }
  return [...groups];
};

/** What one view shows: positions, the nodes and lines drawn, forced labels, the subject. */
interface State {
  readonly view: NetworkCanvasView;
  readonly model: Model;
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly nodes: readonly number[];
  readonly drawn: ReadonlySet<number>;
  readonly lines: readonly number[];
  /** Parallel to `lines`: each one's offset from its pair's straight line, in parallel steps. */
  readonly bend: Float64Array;
  /** A focus view forces every member's label; the full view reveals by zoom. */
  readonly forced: boolean;
  readonly subject: number;
}

const bendsOf = (model: Model, lines: readonly number[]): Float64Array =>
  fanOffsets(lines.map((i) => model.lines[i] as ModelLine));

const stateOf = (view: NetworkCanvasView, model: Model): State => {
  if (view.kind === 'full') {
    const nodes = model.ids.map((_, i) => i);
    const lines = model.lines.map((_, i) => i);
    return {
      view,
      model,
      x: model.layoutX,
      y: model.layoutY,
      nodes,
      drawn: new Set(nodes),
      lines,
      bend: bendsOf(model, lines),
      forced: false,
      subject: -1,
    };
  }
  const x = new Float64Array(model.ids.length);
  const y = new Float64Array(model.ids.length);
  const nodes: number[] = [];
  for (const [id, px, py] of view.nodes) {
    const i = model.index.get(id);
    if (i === undefined) throw new Error(`focus view names an unknown concept: ${id}`);
    x[i] = px;
    y[i] = py;
    nodes.push(i);
  }
  const drawn = new Set(nodes);
  const lines = view.lines.map((id) => {
    const i = model.lineIndex.get(id);
    const line = i === undefined ? undefined : model.lines[i];
    if (i === undefined || line === undefined)
      throw new Error(`focus view names an unknown line: ${id}`);
    if (!drawn.has(line.source) || !drawn.has(line.target))
      throw new Error(`focus view line ${id} leaves the view`);
    return i;
  });
  const subject = view.subject === null ? -1 : (model.index.get(view.subject) ?? -1);
  if (view.subject !== null && !drawn.has(subject))
    throw new Error(`focus view subject ${view.subject} is not in its view`);
  const bend = bendsOf(model, lines);
  return { view, model, x, y, nodes, drawn, lines, bend, forced: true, subject };
};

/** Why a frame drew its geometry on the label canvas (W5); a WebGL frame carries none. */
type Reason =
  | 'forced'
  | 'no-webgl2'
  | 'link'
  | 'size'
  | 'samples'
  | 'target'
  | 'frame'
  | 'lost'
  | 'restore-timeout'
  | 'restore-failed';

/** W4: `pending` before the first allocation; `waiting` + `restoring` carry `epoch`. */
type Mode =
  'forced' | 'pending' | 'gl' | 'waiting' | 'restoring' | 'latched' | 'failed' | 'disposed';

export const mountNetworkCanvas = (
  container: HTMLElement,
  onSelect: (conceptId: string) => void,
  options: NetworkCanvasOptions = {},
): NetworkCanvas => {
  const forcedRoute = options.geometry === '2d';
  // W1: the label canvas L is g4b's canvas and the sole input surface; the auto route puts the
  // geometry canvas G before it, so tree order paints L over G without a z-index.
  const element = document.createElement('canvas');
  element.style.display = 'block';
  element.style.width = '100%';
  element.style.height = '100%';
  element.style.touchAction = 'none';
  let layer: HTMLCanvasElement | null = null;
  let restorePosition: (() => void) | null = null;
  if (!forcedRoute) {
    layer = document.createElement('canvas');
    layer.style.cssText =
      'position: absolute; inset: 0; width: 100%; height: 100%; display: block; pointer-events: none; visibility: hidden';
    element.style.position = 'relative';
    if (getComputedStyle(container).position === 'static') {
      const prior = container.style.getPropertyValue('position');
      const priority = container.style.getPropertyPriority('position');
      container.style.setProperty('position', 'relative', 'important');
      restorePosition = () => {
        if (prior === '') container.style.removeProperty('position');
        else container.style.setProperty('position', prior, priority);
      };
    }
    container.append(layer);
  }
  container.append(element);
  const context = element.getContext('2d');
  if (context === null) throw new Error('network canvas: no 2D context');
  const ctx = context;
  const geometry: GlGeometry | null = layer === null ? null : glGeometry(layer);

  let palette: Palette | null = null;
  /** A theme change whose read failed: the drawn palette stays, and the next `show` re-reads. */
  let paletteStale = false;
  let model: Model | null = null;
  let groups: Groups | null = null;
  let state: State | null = null;
  let zoom = 1;
  let pan = { x: 0, y: 0 };
  let minZoom = 1;
  let maxZoomNow = 1;
  let width = container.clientWidth;
  let height = container.clientHeight;
  let backing = { width: -1, height: -1, dpr: 0 };
  let queued = 0;
  let viewGeneration = 0;
  let fontReady = document.fonts.check(NETWORK_FONT);
  let mode: Mode = forcedRoute ? 'forced' : 'pending';
  let latched: Reason = 'forced';
  let epoch = 0;
  let deadline = 0;
  let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
  let failure: Error | null = null;

  const request = () => {
    if (queued === 0 && mode !== 'failed' && mode !== 'disposed')
      queued = requestAnimationFrame(frame);
  };

  // The WebGL route's mesh: rebuilt when the view, zoom, DPR or fill groups change, never on a pan.
  const shape = new Float64Array(10);
  const mesh: MeshBuffer = { xy: new Float32Array(4096), used: 0 };
  let dots = new Float32Array(0);
  let ranges: { fill: Rgb; first: number; count: number }[] = [];
  let meshed: { state: State; zoom: number; dpr: number; groups: Groups } | null = null;
  let revision = 0;
  let colours: { palette: Palette; background: Rgb; edge: Rgb } | null = null;

  const remesh = (s: State, g: Groups, dpr: number) => {
    if (meshed?.state === s && meshed.zoom === zoom && meshed.dpr === dpr && meshed.groups === g)
      return;
    const { model: m, x, y, lines, bend, drawn } = s;
    mesh.used = 0;
    for (const [k, li] of lines.entries()) {
      const line = m.lines[li] as ModelLine;
      if (
        lineShape(
          (x[line.source] as number) * zoom,
          (y[line.source] as number) * zoom,
          (x[line.target] as number) * zoom,
          (y[line.target] as number) * zoom,
          (m.radius[line.target] as number) + 1,
          bend[k] as number,
          shape,
        )
      )
        meshLine(shape, dpr, mesh);
    }
    const all: number[] = [];
    ranges = g.map(([fill, members]) => {
      const first = all.length / 3;
      for (const i of members)
        if (drawn.has(i))
          all.push((x[i] as number) * zoom, (y[i] as number) * zoom, m.radius[i] as number);
      return { fill: rgbOf(fill), first, count: all.length / 3 - first };
    });
    dots = Float32Array.from(all);
    meshed = { state: s, zoom, dpr, groups: g };
    revision += 1;
  };

  /** Corners of the dot polygon: its sag on the largest dot within DOT_SAG device px. */
  const sidesOf = (dpr: number) =>
    Math.max(8, Math.ceil(Math.PI / Math.acos(1 - DOT_SAG / dpr / (anchorDot / 2))));

  // The g4b frame, call for call: background, lines, heads and dots on the 2D context.
  const paintGeometry = (s: State, p: Palette, g: Groups, dpr: number) => {
    const { base } = p;
    const { model: m, x, y, drawn, lines, bend } = s;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = base['--surface-sunken'];
    ctx.fillRect(0, 0, width, height);
    const sx = (i: number) => (x[i] as number) * zoom + pan.x;
    const sy = (i: number) => (y[i] as number) * zoom + pan.y;
    // Closed bounds, as for labels: a box touching the canvas edge still meets the canvas.
    const near = (px: number, py: number, pad: number) =>
      px >= -pad && py >= -pad && px <= width + pad && py <= height + pad;

    // Lines: one stroked path, then one filled path of arrowheads at each target's dot.
    ctx.strokeStyle = base['--graph-edge'];
    ctx.fillStyle = base['--graph-edge'];
    ctx.lineWidth = lineWidth;
    const heads: number[] = [];
    ctx.beginPath();
    for (const [k, li] of lines.entries()) {
      const line = m.lines[li] as ModelLine;
      const bent = bend[k] as number;
      if (
        !lineShape(
          sx(line.source),
          sy(line.source),
          sx(line.target),
          sy(line.target),
          (m.radius[line.target] as number) + 1,
          bent,
          shape,
        )
      )
        continue;
      ctx.moveTo(shape[0] as number, shape[1] as number);
      if (bent === 0) ctx.lineTo(shape[2] as number, shape[3] as number);
      else
        ctx.quadraticCurveTo(
          shape[4] as number,
          shape[5] as number,
          shape[2] as number,
          shape[3] as number,
        );
      heads.push(
        shape[2] as number,
        shape[3] as number,
        shape[6] as number,
        shape[7] as number,
        shape[8] as number,
        shape[9] as number,
      );
    }
    ctx.stroke();
    // `fill` closes each triangle; an explicit closePath measured ~14 ms a frame.
    ctx.beginPath();
    for (let k = 0; k < heads.length; k += 6) {
      ctx.moveTo(heads[k] as number, heads[k + 1] as number);
      ctx.lineTo(heads[k + 2] as number, heads[k + 3] as number);
      ctx.lineTo(heads[k + 4] as number, heads[k + 5] as number);
    }
    ctx.fill();

    // Dots: one filled path per colour.
    for (const [fill, members] of g) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (const i of members) {
        if (!drawn.has(i)) continue;
        const px = sx(i);
        const py = sy(i);
        const r = m.radius[i] as number;
        if (!near(px, py, r)) continue;
        ctx.moveTo(px + r, py);
        ctx.arc(px, py, r, 0, 2 * Math.PI);
      }
      ctx.fill();
    }
  };

  // Labels below their dots; each halo is stroked before its text, covering the lines beneath.
  const paintLabels = (s: State, p: Palette) => {
    const { base } = p;
    const { model: m, x, y, nodes, forced, subject } = s;
    ctx.font = NETWORK_FONT;
    // Unhinted advances, the ones HarfBuzz sizes the model with: a hinting engine (stock Linux
    // Chromium) otherwise rounds each glyph's advance, and "MME unit per day" draws 106 px wide
    // for its 104.83 px box, 0.58 px past it on each side.
    ctx.textRendering = 'geometricPrecision';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2 * outline;
    ctx.strokeStyle = base['--surface-sunken'];
    const text = (rows: readonly string[], px: number, top: number, colour: string) => {
      ctx.fillStyle = colour;
      for (const [k, row] of rows.entries())
        ctx.strokeText(row, px, top + BASELINE + k * LINE_STEP);
      for (const [k, row] of rows.entries()) ctx.fillText(row, px, top + BASELINE + k * LINE_STEP);
    };
    for (const i of nodes) {
      if (!forced && (m.reveal[i] as number) > zoom) continue;
      const id = m.ids[i] as string;
      const label = m.sizes.get(id) as Size;
      const box = boxOf(label, i === subject ? (m.blocks.get(id) ?? null) : null);
      const px = (x[i] as number) * zoom + pan.x;
      const py = (y[i] as number) * zoom + pan.y;
      if (
        px + box.right < 0 ||
        px + box.left > width ||
        py + box.bottom < 0 ||
        py + box.top > height
      )
        continue;
      // The label box's top (its halo's top) sits `R + labelGap` below the point, as the model's.
      text(m.labels[i] ?? [], px, py + radius + labelGap + outline, base['--text']);
      const block = i === subject ? m.blocks.get(id) : undefined;
      if (block !== undefined)
        text(
          block.lines,
          px,
          py + radius + labelGap + label.H + labelGap + outline,
          base['--text-muted'],
        );
    }
  };

  /** W4 latch: 2D for the rest of the mount, G gone with its listeners and objects. */
  const latch = (reason: Reason, inFrame: boolean) => {
    mode = 'latched';
    latched = reason;
    clearTimeout(deadlineTimer);
    if (layer !== null) {
      layer.removeEventListener('webglcontextlost', onLost);
      layer.removeEventListener('webglcontextrestored', onRestored);
      geometry?.release();
      layer.remove();
    }
    if (!inFrame) request();
  };

  /** W4 detection: the first sign of a loss opens an epoch; later signs in it change nothing. */
  const detect = (inFrame: boolean) => {
    if (mode !== 'gl' && mode !== 'restoring') return;
    epoch += 1;
    const mine = epoch;
    mode = 'waiting';
    deadline = performance.now() + RESTORE_MS;
    clearTimeout(deadlineTimer);
    deadlineTimer = setTimeout(() => {
      if (mode === 'waiting' && epoch === mine) latch('restore-timeout', false);
    }, RESTORE_MS);
    geometry?.drop();
    if (!inFrame) request();
  };

  const onLost = (event: Event) => {
    event.preventDefault();
    detect(false);
  };

  const onRestored = () => {
    // A deadline timer not yet run never makes a late restore timely.
    if (mode !== 'waiting' || performance.now() >= deadline) return;
    mode = 'restoring';
    clearTimeout(deadlineTimer);
    request();
  };

  if (layer !== null) {
    layer.addEventListener('webglcontextlost', onLost);
    layer.addEventListener('webglcontextrestored', onRestored);
  }

  // W3: one callback draws every layer from one snapshot, then commits G's visibility + the witness.
  const frame = () => {
    queued = 0;
    if (mode === 'failed' || mode === 'disposed') return;
    if (state === null || palette === null || groups === null || !fontReady) return;
    const s = state;
    const p = palette;
    const g = groups;
    const generation = viewGeneration;
    const dpr = window.devicePixelRatio || 1;
    const trying = mode === 'pending' || mode === 'gl' || mode === 'restoring';
    // W2: a host of no size defers the auto route — no allocation, no draw, no reason.
    if (trying && (width === 0 || height === 0)) return;
    const deviceWidth = Math.round(width * dpr);
    const deviceHeight = Math.round(height * dpr);
    const resized =
      deviceWidth !== backing.width || deviceHeight !== backing.height || dpr !== backing.dpr;
    if (resized) {
      element.width = deviceWidth;
      element.height = deviceHeight;
      if (layer?.isConnected === true) {
        layer.width = deviceWidth;
        layer.height = deviceHeight;
      }
      backing = { width: deviceWidth, height: deviceHeight, dpr };
    }
    let route: 'gl' | '2d' = '2d';
    let reason: Reason | null =
      mode === 'forced'
        ? 'forced'
        : mode === 'latched'
          ? latched
          : mode === 'waiting'
            ? 'lost'
            : null;
    if (trying && geometry !== null) {
      const first = mode === 'pending';
      const restoring = mode === 'restoring';
      const allocating = first || restoring || resized;
      try {
        if (allocating) geometry.allocate(deviceWidth, deviceHeight);
        remesh(s, g, dpr);
        if (colours?.palette !== p)
          colours = {
            palette: p,
            background: rgbOf(p.base['--surface-sunken']),
            edge: rgbOf(p.base['--graph-edge']),
          };
        geometry.draw({
          width: deviceWidth,
          height: deviceHeight,
          dpr,
          pan,
          background: colours.background,
          edge: colours.edge,
          revision,
          lines: mesh.xy,
          lineScalars: mesh.used,
          dots,
          groups: ranges,
          sides: sidesOf(dpr),
        });
        if (geometry.lost()) throw new Error('the WebGL context was lost');
        // W2 (6): only an allocation's first pass reads getError, which blocks on the GPU process.
        if (allocating) {
          const code = geometry.error();
          if (code !== 0)
            throw new GeometryFailure('target', `first pass: GL error ${String(code)}`);
        }
        route = 'gl';
        reason = null;
        if (first || restoring) mode = 'gl';
      } catch (error) {
        const lost = geometry.lost();
        if (lost && !first) {
          detect(true);
          reason = 'lost';
        } else {
          reason = restoring
            ? 'restore-failed'
            : first && lost
              ? 'target'
              : error instanceof GeometryFailure
                ? error.reason
                : allocating
                  ? 'target'
                  : 'frame';
          latch(reason, true);
        }
      }
    }
    try {
      if (route === 'gl') {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, element.width, element.height);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else paintGeometry(s, p, g, dpr);
      paintLabels(s, p);
    } catch (error) {
      fail(error);
      return;
    }
    if (layer?.isConnected === true) {
      layer.style.visibility = route === 'gl' ? 'visible' : 'hidden';
      layer.dataset['viewGeneration'] = String(generation);
      if (route === 'gl') layer.dataset['drawnGeneration'] = String(generation);
    }
    element.dataset['viewGeneration'] = String(generation);
    element.dataset['drawnGeneration'] = String(generation);
    element.dataset['geometry'] = route;
    if (reason === null) delete element.dataset['geometryReason'];
    else element.dataset['geometryReason'] = reason;
  };

  const clamp = (z: number) => Math.min(maxZoomNow, Math.max(minZoom, z));

  /** Zoom about a screen point, keeping the model point under it in place. */
  const zoomAt = (next: number, px: number, py: number) => {
    const z = clamp(next);
    pan = { x: px - ((px - pan.x) * z) / zoom, y: py - ((py - pan.y) * z) / zoom };
    zoom = z;
    request();
  };

  const fit = () => {
    if (state === null) return;
    const { sizes, blocks } = state.model;
    const canvas: Canvas = { width, height };
    let target: Frame;
    if (state.view.kind === 'full') {
      target = frameFull(state.view.scene.layout, canvas);
      minZoom = target.zoom;
      maxZoomNow = maxZoom;
    } else {
      const { subject, nodes } = state.view;
      target = frameFocus(
        { subject, nodes: nodes.map(([id, x, y]) => ({ id, x, y })) },
        sizes,
        subject === null ? null : (blocks.get(subject) ?? null),
        canvas,
      );
      minZoom = 1;
      maxZoomNow = 1;
    }
    zoom = target.zoom;
    pan = { ...target.pan };
    request();
  };

  // W6: a CSS size change refits where g4b did; the backing writes wait for the frame callback,
  // since a write clears its canvas.
  const observer = new ResizeObserver(() => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === width && h === height) return;
    width = w;
    height = h;
    fit();
  });
  observer.observe(container);

  // W6: the palette follows the theme on both routes; a read is whole or discarded.
  const theme = new MutationObserver(() => {
    if (model === null) return;
    try {
      palette = paletteOf(container, model.scene);
      paletteStale = false;
      groups = groupsOf(model, palette);
      request();
    } catch {
      paletteStale = true;
    }
  });
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // W6: a DPR change requests a frame, which reads the ratio and rewrites both backings.
  let media: MediaQueryList | null = null;
  const onRatio = () => {
    arm();
    request();
  };
  const arm = () => {
    media?.removeEventListener('change', onRatio);
    media = matchMedia(`(resolution: ${String(window.devicePixelRatio || 1)}dppx)`);
    media.addEventListener('change', onRatio);
  };
  arm();

  /** The concept under a screen point: the nearest dot within reach, else a shown label's box. */
  const hit = (px: number, py: number): string | null => {
    if (state === null) return null;
    const { model: m, x, y, nodes, forced, subject } = state;
    let best: string | null = null;
    let bestDistance = Infinity;
    for (const i of nodes) {
      const distance = Math.hypot(
        px - ((x[i] as number) * zoom + pan.x),
        py - ((y[i] as number) * zoom + pan.y),
      );
      if (distance <= (m.radius[i] as number) + HIT_SLACK && distance < bestDistance) {
        best = m.ids[i] as string;
        bestDistance = distance;
      }
    }
    if (best !== null) return best;
    for (const i of nodes) {
      if (!forced && (m.reveal[i] as number) > zoom) continue;
      const id = m.ids[i] as string;
      const box = boxOf(m.sizes.get(id) as Size, i === subject ? (m.blocks.get(id) ?? null) : null);
      const nx = (x[i] as number) * zoom + pan.x;
      const ny = (y[i] as number) * zoom + pan.y;
      if (
        px >= nx + box.left &&
        px <= nx + box.right &&
        py >= ny + box.top &&
        py <= ny + box.bottom
      )
        return id;
    }
    return null;
  };

  // Gestures: one pointer pans (or taps), two pinch; the wheel zooms about the cursor. A route
  // switch touches none of this state (W7).
  const pointers = new Map<number, { x: number; y: number }>();
  let gesture: { x: number; y: number; at: number; moved: boolean; spread: number } | null = null;
  const local = (event: PointerEvent | WheelEvent) => {
    const rect = element.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const spreadOf = () => {
    const [a, b] = [...pointers.values()];
    return a !== undefined && b !== undefined ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const middle = () => {
    const all = [...pointers.values()];
    return {
      x: all.reduce((sum, p) => sum + p.x, 0) / all.length,
      y: all.reduce((sum, p) => sum + p.y, 0) / all.length,
    };
  };
  const onDown = (event: PointerEvent) => {
    element.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, local(event));
    const at = middle();
    gesture = {
      x: at.x,
      y: at.y,
      at: event.timeStamp,
      moved: pointers.size > 1 || (gesture?.moved ?? false),
      spread: spreadOf(),
    };
  };
  const onMove = (event: PointerEvent) => {
    if (!pointers.has(event.pointerId) || gesture === null) return;
    pointers.set(event.pointerId, local(event));
    const at = middle();
    const dx = at.x - gesture.x;
    const dy = at.y - gesture.y;
    if (!gesture.moved && pointers.size === 1 && Math.hypot(dx, dy) < TAP_SLOP) return;
    gesture.moved = true;
    pan = { x: pan.x + dx, y: pan.y + dy };
    if (pointers.size > 1) {
      const spread = spreadOf();
      if (gesture.spread > 0 && spread > 0) zoomAt((zoom * spread) / gesture.spread, at.x, at.y);
      gesture.spread = spread;
    }
    gesture.x = at.x;
    gesture.y = at.y;
    request();
  };
  const onUp = (event: PointerEvent) => {
    if (!pointers.has(event.pointerId)) return;
    const tapped =
      pointers.size === 1 &&
      gesture !== null &&
      !gesture.moved &&
      event.timeStamp - gesture.at < TAP_MS;
    pointers.delete(event.pointerId);
    if (tapped) {
      const at = local(event);
      const id = hit(at.x, at.y);
      if (id !== null) onSelect(id);
    }
    if (pointers.size === 0) gesture = null;
    else if (gesture !== null) {
      const at = middle();
      gesture = { ...gesture, x: at.x, y: at.y, spread: spreadOf() };
    }
  };
  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    const at = local(event);
    const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    zoomAt(zoom * Math.exp(-delta * WHEEL_RATE), at.x, at.y);
  };
  element.addEventListener('pointerdown', onDown);
  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerup', onUp);
  element.addEventListener('pointercancel', onUp);
  element.addEventListener('wheel', onWheel, { passive: false });

  const detachInput = () => {
    element.removeEventListener('pointerdown', onDown);
    element.removeEventListener('pointermove', onMove);
    element.removeEventListener('pointerup', onUp);
    element.removeEventListener('pointercancel', onUp);
    element.removeEventListener('wheel', onWheel);
  };

  /** Every frame, timer and observer the mount owns stops. */
  const halt = () => {
    if (queued !== 0) cancelAnimationFrame(queued);
    queued = 0;
    clearTimeout(deadlineTimer);
    observer.disconnect();
    theme.disconnect();
    media?.removeEventListener('change', onRatio);
  };

  /** W10: no layer can draw — every canvas hidden, input and work stopped, the page told once. */
  const fail = (cause: unknown) => {
    const error = cause instanceof Error ? cause : new Error(String(cause));
    failure = error;
    mode = 'failed';
    element.style.visibility = 'hidden';
    if (layer !== null) layer.style.visibility = 'hidden';
    detachInput();
    halt();
    // W4: a failure stops the listeners it owns, G's loss listeners and GL objects too.
    if (layer !== null) {
      layer.removeEventListener('webglcontextlost', onLost);
      layer.removeEventListener('webglcontextrestored', onRestored);
      geometry?.release();
    }
    if (options.onFailure === undefined) throw error;
    options.onFailure(error);
  };

  if (!fontReady) {
    void document.fonts.load(NETWORK_FONT).then(() => {
      fontReady = true;
      request();
    });
  }

  return {
    show(view) {
      if (mode === 'disposed') return;
      if (mode === 'failed')
        throw new Error(`network drawing unavailable: ${failure?.message ?? 'unknown'}`);
      // All or nothing: a refused view (a missing token, an unknown id) leaves the shown one intact.
      const nextModel = model?.scene === view.scene ? model : modelOf(view.scene);
      const nextPalette =
        model?.scene === view.scene && palette !== null && !paletteStale
          ? palette
          : paletteOf(container, view.scene);
      state = stateOf(view, nextModel);
      if (nextModel !== model || nextPalette !== palette) groups = groupsOf(nextModel, nextPalette);
      palette = nextPalette;
      paletteStale = false;
      model = nextModel;
      viewGeneration += 1;
      element.dataset['viewGeneration'] = String(viewGeneration);
      if (layer?.isConnected === true) layer.dataset['viewGeneration'] = String(viewGeneration);
      fit();
    },
    zoomTo(next, at = { x: width / 2, y: height / 2 }) {
      if (state !== null && mode !== 'failed' && mode !== 'disposed') zoomAt(next, at.x, at.y);
    },
    camera: () => ({ zoom, pan: { ...pan }, minZoom, maxZoom: maxZoomNow }),
    destroy() {
      if (mode === 'disposed') return;
      mode = 'disposed';
      halt();
      detachInput();
      element.remove();
      if (layer !== null) {
        layer.removeEventListener('webglcontextlost', onLost);
        layer.removeEventListener('webglcontextrestored', onRestored);
        const gl = geometry?.context() ?? null;
        geometry?.release();
        if (gl !== null && !gl.isContextLost())
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        layer.remove();
      }
      restorePosition?.();
    },
  };
};
