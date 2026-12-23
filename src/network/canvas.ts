// The clinical network's renderer: draws the build-time layout in screen px, every size fixed (13 px
// labels, 10 px dots, 1.5 px lines at any zoom) — no per-zoom restyle, which through Cytoscape's
// style system cost 139–683 ms a zoom step (`Decisions`, g4b). One adapter, two geometry backends:
// WebGL2 under a Canvas 2D label layer, or the whole frame on the label canvas alone. Contract
// `.agent/contracts/g4.md` `## Canvas adapter` + `### Geometry backends` (W1–W10) + `### Line styles`
// (Y1–Y5); the 2D route is graded by `pnpm layout:check`, the WebGL route by `pnpm webgl:check`.

import type { DocumentKind, NetworkScene } from './asset.ts';
import {
  METRICS,
  boxOf,
  frameFocus,
  frameFull,
  type Canvas,
  type Frame,
  type Size,
} from './geometry.ts';
import { GeometryFailure, glGeometry, rgbOf, type GlGeometry, type Rgb } from './gl/geometry.ts';
import { layerMesher } from './gl/layer.ts';
import { MeshFull } from './gl/mesh.ts';
import {
  eased,
  moveOf,
  movingLayers,
  placedAt,
  placedOf,
  progressAt,
  type Move,
  type Placed,
} from './motion.ts';
import { NETWORK_FONT, paintLayer, paintWords, type Words } from './paint.ts';
import {
  DOCUMENT_KINDS,
  linesNamed,
  modelOf,
  stateOf,
  stillShape,
  withKinds,
  type Layer,
  type LayerShape,
  type Model,
  type NetworkCanvasView,
  type State,
} from './view.ts';

export type { NetworkScene } from './asset.ts';
export { BASELINE, NETWORK_FONT } from './paint.ts';
export type { NetworkCanvasView } from './view.ts';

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

/** The last submitted frame, for a harness: never what the browser presented (`b3s.md` S1). */
export interface NetworkMotion {
  /** The view it drew: the count of `show`s. */
  readonly generation: number;
  /** The frames that view has drawn, this one included. */
  readonly serial: number;
  /** The move's clock in 0…1, 1 at rest. */
  readonly p: number;
  readonly finished: boolean;
  readonly route: 'gl' | '2d';
}

export interface NetworkCanvas {
  show(view: NetworkCanvasView): void;
  /** Draws the view's named lines highlighted; null clears. An id outside the view throws by name. */
  highlight(lines: readonly string[] | null): void;
  /**
   * The document kinds whose lines the full view draws, now and at each later `show`; a focus view draws its own lines,
   * and its subject's loop readings by the kinds on at its `show`.
   */
  kinds(on: readonly DocumentKind[]): void;
  /** Zoom about a canvas point (default: its centre), clamped to the view's limits. */
  zoomTo(zoom: number, at?: { readonly x: number; readonly y: number }): void;
  camera(): NetworkCamera;
  motion(): NetworkMotion | null;
  destroy(): void;
}

/** A tap moves less than this; more is a pan. */
const TAP_SLOP = 6;
const TAP_MS = 600;
/** Screen px around a dot that still hits it. */
const HIT_SLACK = 6;
const WHEEL_RATE = 0.0015;
/** A lost context has this long to come back before the 2D route latches (a policy, unmeasured). */
const RESTORE_MS = 3000;

const TOKENS = [
  '--text',
  '--text-muted',
  '--surface-sunken',
  '--graph-edge',
  '--graph-highlight',
  '--concept-other',
] as const;

/** Every token the network draws in, by name. */
type Palette = ReadonlyMap<string, string>;

/** Every colour comes from a token; a missing token fails by name. */
const paletteOf = (container: HTMLElement, scene: NetworkScene): Palette => {
  const computed = getComputedStyle(container);
  const filled = scene.network.classes.filter((c) => c.filled).map((c) => `--concept-${c.id}`);
  const palette = new Map(
    [...TOKENS, ...filled].map((t) => [t, computed.getPropertyValue(t).trim()]),
  );
  const missing = [...palette].filter(([, value]) => value === '').map(([token]) => token);
  if (missing.length > 0) throw new Error(`network palette is undefined: ${missing.join(', ')}`);
  return palette;
};

const NONE: ReadonlySet<number> = new Set();

/** Why a frame drew its geometry on the label canvas (W5); a WebGL frame carries none. */
type Reason =
  | 'forced'
  | 'no-webgl2'
  | 'link'
  | 'size'
  | 'samples'
  | 'target'
  | 'capacity'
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
  let state: State | null = null;
  /** Y3 and Y4's sets: the view's lit lines, and the kinds the full view draws. */
  let lit = NONE;
  let shownKinds: ReadonlySet<DocumentKind> = new Set(DOCUMENT_KINDS);
  let move: Move | null = null;
  /** The last submitted frame: what it drew, and its record. */
  let drawn: { state: State; e: number; motion: NetworkMotion } | null = null;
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

  const colour = (token: string): string => (palette as Palette).get(token) as string;
  const rgbs = new Map<string, Rgb>();
  const rgb = (value: string): Rgb => {
    let known = rgbs.get(value);
    if (known === undefined) {
      // A move mixes new colours every frame.
      if (rgbs.size > 512) rgbs.clear();
      rgbs.set(value, (known = rgbOf(value)));
    }
    return known;
  };
  /** The view's mesh, and the one a move leaves behind. */
  const meshers = [layerMesher(), layerMesher()];

  let still: { shape: LayerShape; state: State; lit: ReadonlySet<number> } | null = null;
  /** The view at rest: its shape holds while the view, the zoom and the highlight do. */
  const stillLayer = (s: State): Layer => {
    if (still?.state !== s || still.lit !== lit || still.shape.scale !== zoom)
      still = { shape: stillShape(s, lit, zoom), state: s, lit };
    return {
      shape: still.shape,
      pan,
      strands: [colour('--graph-edge'), colour('--graph-highlight')],
      dots: s.fills.map(({ token }) => colour(token)),
    };
  };

  /** The labels a view at rest shows, each at full strength. */
  const stillWords = function* ({ state: s, x, y, labelled }: Placed): Iterable<Words> {
    for (const node of s.nodes)
      if (labelled.has(node))
        yield {
          node,
          x: x[node] as number,
          y: y[node] as number,
          label: 1,
          block: node === s.subject ? 1 : 0,
          readings: s.block,
        };
  };

  /** Y5's labels: what leaves fades out at its dot, then the view's own, those not shown before fading in. */
  const movingWords = function* (m: Move, at: Placed, e: number): Iterable<Words> {
    const { from, common } = m;
    const was = from.state.subject;
    const is = at.state.subject;
    for (const node of from.state.nodes) {
      const stays = common.has(node);
      const block = node === was && was !== is ? 1 - e : 0;
      if (stays && block === 0) continue;
      const place = stays ? at : from;
      yield {
        node,
        x: place.x[node] as number,
        y: place.y[node] as number,
        label: !stays && from.labelled.has(node) ? 1 - e : 0,
        block,
        readings: from.state.block,
      };
    }
    for (const node of at.state.nodes)
      yield {
        node,
        x: at.x[node] as number,
        y: at.y[node] as number,
        label: common.has(node) && from.labelled.has(node) ? 1 : e,
        block: node !== is ? 0 : was === is ? 1 : e,
        readings: at.state.block,
      };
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
  const frame = (time: number) => {
    queued = 0;
    if (mode === 'failed' || mode === 'disposed') return;
    if (state === null || palette === null || !fontReady) return;
    const s = state;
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
      for (const canvas of layer?.isConnected === true ? [element, layer] : [element]) {
        canvas.width = deviceWidth;
        canvas.height = deviceHeight;
        // The backing's own size, never the host's: a host of a fractional size would have the
        // browser resample the whole drawing.
        canvas.style.width = `${String(deviceWidth / dpr)}px`;
        canvas.style.height = `${String(deviceHeight / dpr)}px`;
      }
      backing = { width: deviceWidth, height: deviceHeight, dpr };
    }
    // Y5: the move's clock is the callback's; its end draws the view at rest, and nothing asks for more.
    const p = move === null ? 1 : progressAt(time, move.start);
    if (p === 1) move = null;
    const e = eased(p);
    const at = move === null ? placedOf(s, { zoom, pan }) : placedAt(move, e);
    const layers = move === null ? [stillLayer(s)] : movingLayers(move, at, e, lit, colour);
    const size = { left: 0, top: 0, right: width, bottom: height };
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
        const background = rgb(colour('--surface-sunken'));
        geometry.draw({
          width: deviceWidth,
          height: deviceHeight,
          dpr,
          background,
          layers: layers.map((layer, i) => ({
            pan: layer.pan,
            mesh: (meshers[layers.length - 1 - i] as ReturnType<typeof layerMesher>)(
              layer.shape,
              dpr,
              {
                left: -layer.pan.x,
                top: -layer.pan.y,
                right: width - layer.pan.x,
                bottom: height - layer.pan.y,
              },
            ),
            strands: layer.strands.map(rgb),
            dots: layer.dots.map(rgb),
          })),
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
                : error instanceof MeshFull
                  ? 'capacity'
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
      } else {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = colour('--surface-sunken');
        ctx.fillRect(0, 0, width, height);
        for (const layer of layers) paintLayer(ctx, layer, size);
      }
      paintWords(
        ctx,
        s.model,
        move === null ? stillWords(at) : movingWords(move, at, e),
        size,
        colour,
      );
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
    const last = drawn?.motion;
    const serial = last?.generation === generation ? last.serial + 1 : 1;
    drawn = {
      state: s,
      e,
      motion: Object.freeze({ generation, serial, p, finished: p === 1, route }),
    };
    if (move !== null) request();
  };

  /** Y5: the reader's hand ends a move; the next frame is the view at rest. */
  const endMove = () => {
    if (move === null) return;
    move = null;
    request();
  };

  const clamp = (z: number) => Math.min(maxZoomNow, Math.max(minZoom, z));

  /** Zoom about a screen point, keeping the model point under it in place. */
  const zoomAt = (next: number, px: number, py: number) => {
    endMove();
    const z = clamp(next);
    pan = { x: px - ((px - pan.x) * z) / zoom, y: py - ((py - pan.y) * z) / zoom };
    zoom = z;
    request();
  };

  const fit = () => {
    if (state === null) return;
    move = null;
    const { sizes, blocks } = state.model;
    const canvas: Canvas = { width, height };
    let target: Frame;
    if (state.view.kind === 'full') {
      target = frameFull(state.view.scene.layout, canvas);
      minZoom = target.zoom;
      maxZoomNow = METRICS.maxZoom;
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
    // Another button neither taps nor pans: the menu it opens can swallow its release.
    if (event.button !== 0) return;
    endMove();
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
    // A cancelled pointer (the browser took the touch) ends the gesture and is never a tap.
    const tapped =
      event.type === 'pointerup' &&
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
    // A view of fixed zoom has nothing to give a wheel: it ends a move and scrolls the page.
    if (minZoom === maxZoomNow) {
      endMove();
      return;
    }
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
    move = null;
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
    document.fonts.load(NETWORK_FONT).then(
      () => {
        fontReady = true;
        request();
      },
      (error: unknown) => {
        // No label draws in another face: the drawing fails, unless the page has already left it.
        if (mode === 'disposed') return;
        fail(
          new Error(
            `the face ${NETWORK_FONT} did not load: ${error instanceof Error ? error.message : String(error)}`,
          ),
        );
      },
    );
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
      const nextState = stateOf(view, nextModel, shownKinds);
      // Y5: into a focus view, from the frame that drew the view before it.
      const from =
        view.kind === 'focus' &&
        state !== null &&
        drawn?.state === state &&
        nextModel === model &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches
          ? move === null
            ? placedOf(state, { zoom, pan })
            : placedAt(move, drawn.e)
          : null;
      const start = performance.now();
      state = nextState;
      lit = NONE;
      palette = nextPalette;
      paletteStale = false;
      model = nextModel;
      viewGeneration += 1;
      element.dataset['viewGeneration'] = String(viewGeneration);
      if (layer?.isConnected === true) layer.dataset['viewGeneration'] = String(viewGeneration);
      fit();
      if (from !== null) move = moveOf(from, placedOf(nextState, { zoom, pan }), start);
    },
    highlight(ids) {
      if (mode === 'failed' || mode === 'disposed') return;
      lit = ids === null || ids.length === 0 ? NONE : linesNamed(state, ids);
      request();
    },
    kinds(on) {
      if (mode === 'failed' || mode === 'disposed') return;
      const unknown = on.find((kind) => !DOCUMENT_KINDS.includes(kind));
      if (unknown !== undefined)
        throw new Error(`network kinds names an unknown document kind: ${unknown}`);
      shownKinds = new Set(on);
      if (state?.view.kind !== 'full') return;
      state = withKinds(state, shownKinds);
      request();
    },
    motion: () => drawn?.motion ?? null,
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
