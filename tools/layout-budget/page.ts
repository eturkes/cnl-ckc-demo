// The budget shell (`.agent/contracts/g4.md` `## Budgets (g4c)` E4): one button, nothing of the
// network requested before its tap. On activation it imports the renderer arm, fetches the two
// assets, starts the network face and shows the full view. `window.budget` is the harness's handle;
// the harness calls it outside every timed window.
import '../../src/app.css';

import type { NetworkScene } from '../../src/network/asset.ts';
import type { NetworkCamera, NetworkCanvasView } from '../../src/network/canvas.ts';
import type { FocusSet } from '../../src/network/focus.ts';
import { type Arm, resolveArm } from './arms.mjs';
import type { PointerSample } from './k3-gesture.mjs';
import type { TextCall } from './k3-labels.mjs';

type Adapter = {
  show(view: NetworkCanvasView): void;
  destroy(): void;
  camera?: () => NetworkCamera;
  zoomTo?: (zoom: number, at?: { readonly x: number; readonly y: number }) => void;
};
type SceneModule = typeof import('./scene.ts');
type FocusModule = typeof import('../../src/network/focus.ts');
type Line = NetworkScene['network']['lines'][number];
/** A trace set as the harness derives it from the assets (B4): ids + the lines among them. */
type TraceSet = {
  readonly key: string;
  readonly ids: readonly string[];
  readonly lines: readonly {
    readonly id: string;
    readonly source: string;
    readonly target: string;
  }[];
};
/** The Cytoscape arm's core, read through the registry Cytoscape keeps on its container. */
type CyCore = {
  zoom(): number;
  zoom(options: { level: number; renderedPosition: { x: number; y: number } }): void;
  pan(): { x: number; y: number };
  minZoom(): number;
  maxZoom(): number;
  nodes(selector: string): { length: number };
  edges(selector: string): { length: number };
};

declare global {
  interface Window {
    /** The view generation last shown to the adapter: P1 stamps it on each draw mark. */
    __budgetGen: number;
    /**
     * P1 spins this many ms in the next graph draw a leg owns, then clears it (B2's first-update
     * control): never an identical redraw, such as Cytoscape's at touch-down.
     */
    __budgetDrawBusyOnce: number;
    /** Called by P1 at each graph draw, with that draw's `seq`: whether the open leg owns it. */
    __budgetOnDraw?: (seq: number) => boolean;
    /** P1's read of g4i W4's per-run premises (absent without P1). */
    __budgetPremises?: () => string[];
    budget: typeof api;
  }
}

const params = new URLSearchParams(location.search);
// An unknown ?arm refuses here (g4d K1): a misnamed spike must never load another renderer.
const arm = resolveArm(params.get('arm'));
const LOADERS = {
  canvas: () => import('./arm-canvas.ts'),
  cytoscape: () => import('./arm-cytoscape.ts'),
  gl2: () => import('./arm-gl2.ts'),
  sigma: () => import('./arm-sigma.ts'),
  fixture2: () => import('./arm-fixture2.ts'),
  faults: () => import('./arm-faults.ts'),
  glref: () => import('./arm-glref.ts'),
} satisfies Record<Arm, unknown>;
// g4d K3: the theme is set before anything reads a token — the adapter reads its palette once per scene.
const theme = params.get('theme');
if (theme !== null) document.documentElement.dataset['theme'] = theme;
const host = document.getElementById('canvas') as HTMLDivElement;
const button = document.getElementById('open') as HTMLButtonElement;
host.style.width = `${params.get('w') ?? '343'}px`;
host.style.height = `${params.get('h') ?? '440'}px`;
window.__budgetGen = 0;
window.__budgetDrawBusyOnce = 0;

/**
 * g4d K3c (`?record=labels`, fidelity pages alone): the text calls of the last frame that drew text on
 * a graph canvas, each with the context state that decides its ink. Patched before any arm loads, so a
 * candidate's label painter and the reference's are recorded alike.
 */
let textCalls: TextCall[] = [];
/**
 * g4d K3d (fidelity pages alone): the pointer events the graph host received, in delivery order and in
 * host CSS px — what the renderer's own handlers were given, read before any of them runs.
 */
const pointerLog: PointerSample[] = [];
/**
 * g4d K3e (fidelity pages alone): what the last frame that drew on a graph WebGL context submitted —
 * its draw calls and their vertices × instances, whatever their target. Draws through an extension
 * object (ANGLE_instanced_arrays) are not read.
 */
let glSubmitted: { frame: number; calls: number; vertices: number } | null = null;
/**
 * g4d K3d (fidelity pages alone): the response film. While it runs, the first frame callback that draws
 * on a graph canvas at each pointer-log length is kept as the host shows it (`filmFrame`), with the
 * premises unmet at that draw: what the renderer drew in answer to a pointer event, before any later
 * redraw replaces it.
 */
let filming = false;
const film = new Map<
  number,
  { width: number; height: number; bytes: Uint8ClampedArray; premises: string[] }
>();
/** Whether the frame callback now running drew on a graph canvas; how many callbacks have. */
let painted = false;
let paints = 0;
if (params.get('record') === 'labels') {
  for (const [name, type] of [
    ['pointerdown', 'down'],
    ['pointermove', 'move'],
    ['pointerup', 'up'],
    ['pointercancel', 'up'],
  ] as const)
    host.addEventListener(
      name,
      (e) => {
        const r = host.getBoundingClientRect();
        pointerLog.push({ type, id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top });
      },
      { capture: true },
    );
  let frame = 0;
  let textFrame = -1;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) =>
    raf((time) => {
      frame += 1;
      painted = false;
      callback(time);
      if (!painted) return;
      paints += 1;
      // Taken inside the callback's task: a WebGL drawing buffer is still the frame it just drew.
      if (filming && !film.has(pointerLog.length)) film.set(pointerLog.length, filmFrame());
    });
  /** A drawing call on a graph canvas marks the frame callback it runs in. */
  const marking = (proto: object, names: readonly string[]) => {
    const methods = proto as Record<string, unknown>;
    for (const name of names) {
      const original = methods[name];
      if (typeof original !== 'function') continue;
      methods[name] = function (this: { canvas: unknown }, ...args: unknown[]) {
        if (this.canvas instanceof HTMLCanvasElement && host.contains(this.canvas)) painted = true;
        return (original as (...a: unknown[]) => unknown).apply(this, args);
      };
    }
  };
  marking(CanvasRenderingContext2D.prototype, [
    'clearRect',
    'fillRect',
    'fill',
    'stroke',
    'fillText',
    'strokeText',
    'drawImage',
    'putImageData',
  ]);
  for (const ctor of [WebGLRenderingContext, WebGL2RenderingContext])
    marking(ctor.prototype, [
      'clear',
      'drawArrays',
      'drawElements',
      'drawRangeElements',
      'drawArraysInstanced',
      'drawElementsInstanced',
    ]);
  // [method, the index of its vertex count, the index of its instance count (-1: one instance)]
  const DRAWS = [
    ['drawArrays', 2, -1],
    ['drawElements', 1, -1],
    ['drawRangeElements', 3, -1],
    ['drawArraysInstanced', 2, 3],
    ['drawElementsInstanced', 1, 4],
  ] as const;
  for (const ctor of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const gl = ctor.prototype as unknown as Record<string, unknown>;
    for (const [name, vertices, instances] of DRAWS) {
      const original = gl[name];
      if (typeof original !== 'function') continue;
      gl[name] = function (this: { canvas: unknown }, ...args: number[]) {
        if (this.canvas instanceof HTMLCanvasElement && host.contains(this.canvas)) {
          if (glSubmitted?.frame !== frame) glSubmitted = { frame, calls: 0, vertices: 0 };
          glSubmitted.calls += 1;
          glSubmitted.vertices +=
            (args[vertices] ?? 0) * (instances < 0 ? 1 : (args[instances] ?? 0));
        }
        return (original as (...a: number[]) => unknown).apply(this, args);
      };
    }
  }
  const proto = CanvasRenderingContext2D.prototype;
  for (const op of ['fillText', 'strokeText'] as const) {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called with its context below
    const original = proto[op];
    proto[op] = function (
      this: CanvasRenderingContext2D,
      text: string,
      x: number,
      y: number,
      maxWidth?: number,
    ) {
      if (host.contains(this.canvas)) {
        if (textFrame !== frame) {
          textFrame = frame;
          textCalls = [];
        }
        const m = this.getTransform();
        textCalls.push({
          op,
          text,
          x,
          y,
          font: this.font,
          textRendering: this.textRendering,
          // A gradient or pattern is no colour of the renderer's: it reads as itself, never as a token.
          fillStyle: typeof this.fillStyle === 'string' ? this.fillStyle : 'object',
          strokeStyle: typeof this.strokeStyle === 'string' ? this.strokeStyle : 'object',
          lineWidth: this.lineWidth,
          lineJoin: this.lineJoin,
          textAlign: this.textAlign,
          textBaseline: this.textBaseline,
          globalAlpha: this.globalAlpha,
          transform: [m.a, m.b, m.c, m.d, m.e, m.f],
        });
      }
      if (maxWidth === undefined) original.call(this, text, x, y);
      else original.call(this, text, x, y, maxWidth);
    };
  }
}

/** Controls (BM5): each plants one slowdown or one missing frame; all zero in a real run. */
const control = {
  selectBusy: 0,
  earlyPaint: 0,
  layoutHold: 0,
  firstLate: 0,
  finalLate: 0,
  phantom: 0,
};
const spin = (ms: number) => {
  const until = performance.now() + ms;
  while (performance.now() < until);
};

let hidden = document.visibilityState !== 'visible';
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') hidden = true;
});

const timings: Record<string, number | string>[] = [];
new PerformanceObserver((list) => {
  // `interactionId` ships in Chrome; TypeScript's DOM library does not declare it yet.
  for (const e of list.getEntries() as (PerformanceEventTiming & { interactionId?: number })[])
    timings.push({
      name: e.name,
      startTime: e.startTime,
      processingStart: e.processingStart,
      processingEnd: e.processingEnd,
      duration: e.duration,
      interactionId: e.interactionId ?? 0,
    });
}).observe({ type: 'event', durationThreshold: 16 } as PerformanceObserverInit);

const starts = { click: NaN, buttonUp: NaN, pointerups: [] as number[] };
button.addEventListener('pointerup', (e) => (starts.buttonUp = e.timeStamp));
host.addEventListener('pointerup', (e) => starts.pointerups.push(e.timeStamp), { capture: true });

let scene: NetworkScene | null = null;
/** The shipped scene, kept apart from K3's synthetic ones. */
let realScene: NetworkScene | null = null;
let adapter: Adapter | null = null;
let geometry: SceneModule | null = null;
let focus: FocusModule | null = null;
let sets: Map<string, FocusSet<Line>> | null = null;
let current: NetworkCanvasView | null = null;
let selection: { id: string; gen: number } | null = null;

const cy = (): CyCore | null =>
  (host as unknown as { _cyreg?: { cy?: CyCore } })._cyreg?.cy ?? null;

/** The camera of either arm: MAIN's renderer reports it; the Cytoscape core is read directly. */
const camera = (): NetworkCamera | null => {
  if (adapter?.camera !== undefined) return adapter.camera();
  const core = cy();
  return core === null
    ? null
    : { zoom: core.zoom(), pan: core.pan(), minZoom: core.minZoom(), maxZoom: core.maxZoom() };
};

const show = (view: NetworkCanvasView): number => {
  window.__budgetGen += 1;
  current = view;
  (adapter as Adapter).show(view);
  return window.__budgetGen;
};

const full = (): number => show({ kind: 'full', scene: scene as NetworkScene });

const focusSetsOf = async (): Promise<Map<string, FocusSet<Line>>> => {
  focus ??= await import('../../src/network/focus.ts');
  sets ??= new Map(focus.focusSets((scene as NetworkScene).network).map((s) => [s.key, s]));
  return sets;
};

/** A build-time focus view by its key: `concept:<id>` (the concept its subject) or `rule:<sentence>` (none). */
const focusView = async (key: string): Promise<number> => {
  const set = (await focusSetsOf()).get(key);
  const nodes = (scene as NetworkScene).layout.focus[key];
  if (set === undefined || nodes === undefined) throw new Error(`no focus view ${key}`);
  return show({
    kind: 'focus',
    scene: scene as NetworkScene,
    subject: key.startsWith('concept:') ? key.slice('concept:'.length) : null,
    nodes,
    lines: set.lines.map((l) => l.id),
  });
};
const concept = (id: string): Promise<number> => focusView(`concept:${id}`);

const onSelect = (id: string) => {
  if (control.selectBusy > 0) spin(control.selectBusy);
  if (control.phantom > 0) {
    // Control: a requested generation the adapter is never shown, while an offscreen canvas
    // clears. Draw marks carry the generation last SHOWN, so an adapter redrawing its old view
    // (Cytoscape's touch-end redraw) never satisfies it (scientist-2 r5 E5b).
    selection = { id, gen: window.__budgetGen + 1 };
    const offscreen = document.createElement('canvas');
    requestAnimationFrame(() => offscreen.getContext('2d')?.clearRect(0, 0, 1, 1));
    return;
  }
  if (control.earlyPaint > 0) {
    // Control: an immediate paint that is not the final focus, the focus shown later.
    selection = { id, gen: full() + 1 };
    setTimeout(() => void concept(id), control.earlyPaint);
    return;
  }
  void concept(id).then((gen) => (selection = { id, gen }));
};

/**
 * Per gesture leg: the first and last input event that changed the camera (page ms; the dispatched
 * event's `timeStamp`, both arms; the first one's earliest coalesced event apart) and the zoom each
 * state-changing graph draw showed. The first is recognition (a one-finger pan moves nothing until
 * 6 px), the last is the final effective update (scientist-2 r4 D5); the zooms check the leg's
 * monotonicity and clamps. An identical redraw shows no zoom of the leg's own: Cytoscape clears a
 * layer at touch-down, redrawing the fit — the minimum zoom — before the pinch moves it.
 */
const legs: {
  first: number | null;
  firstCoalesced: number | null;
  last: number | null;
  zooms: number[];
}[] = [];
let leg: number | null = null;
/** The zoom when the current leg began. */
let legStart: number | null = null;
const cameraKey = () => {
  const c = camera();
  return c === null ? '' : `${String(c.zoom)},${String(c.pan.x)},${String(c.pan.y)}`;
};
/**
 * Camera revisions (scientist-2 r5 E4): each camera change, the leg whose input (or control) made
 * it, and that input's `timeStamp`. A graph draw shows the latest revision, so its leg owns the
 * draw — whenever it presents, however long its frame.
 */
const revisions: { key: string; leg: number | null; input: number | null }[] = [];
/** Camera changes during a leg that no input observer saw: the ownership record has a hole. */
const unobserved: { leg: number; seq: number }[] = [];
/** Per graph draw that showed a new state: its `seq`, the leg owning the revision it showed, that revision. */
const owners: [number, number | null, number][] = [];
/** The revision the last graph draw showed. */
let drawnRevision = -1;
const revise = (owner: number | null, input: number | null): boolean => {
  const key = cameraKey();
  if (key === (revisions.at(-1)?.key ?? '')) return false;
  revisions.push({ key, leg: owner, input });
  return true;
};
const onInput = (e: Event) => {
  if (leg === null || !revise(leg, e.timeStamp)) return;
  const record = legs[leg];
  if (record === undefined) return;
  if (record.first === null) {
    record.first = e.timeStamp;
    record.firstCoalesced =
      e instanceof PointerEvent
        ? (e.getCoalescedEvents()[0]?.timeStamp ?? e.timeStamp)
        : e.timeStamp;
  }
  record.last = e.timeStamp;
};
/** The late-final control's leg: one update per leg, at its first release. */
let lateLeg: number | null = null;
/** Camera updates scheduled but not yet made: a leg is not drained while one is pending. */
let pending = 0;
/** The late-final control's updates: owner, zoom before and after, the revision it made. */
const lateUpdates: {
  leg: number;
  from: number | null;
  to: number | null;
  revision: number | null;
  scheduled: number;
  mutated: number;
}[] = [];
window.addEventListener('pointerup', () => {
  if (control.finalLate <= 0 || leg === null || lateLeg === leg) return;
  lateLeg = leg;
  // Control: one more graph draw, late, after the gesture's last move (MAIN's renderer).
  // A real final camera update, 200 ms late, in the leg's own zoom direction (the leg stays
  // monotonic): an identical redraw would show nothing new.
  const start = legStart;
  const owner = leg;
  pending += 1;
  const scheduled = performance.now();
  setTimeout(() => {
    spin(control.finalLate);
    const from = camera();
    if (from !== null && start !== null) {
      const level = from.zoom * (from.zoom >= start ? 1.001 : 0.999);
      // MAIN's renderer through its API; the Cytoscape core through its registry, about the
      // canvas centre as `zoomTo` zooms (scientist-2 r5 E5b: the bridge is witnessed, never presumed).
      if (adapter?.zoomTo !== undefined) adapter.zoomTo(level);
      else
        cy()?.zoom({
          level,
          renderedPosition: { x: host.clientWidth / 2, y: host.clientHeight / 2 },
        });
    }
    // The update belongs to the leg that scheduled it, whichever leg is open now.
    const changed = revise(owner, null);
    lateUpdates.push({
      leg: owner,
      from: from?.zoom ?? null,
      to: camera()?.zoom ?? null,
      revision: changed ? revisions.length - 1 : null,
      scheduled,
      mutated: performance.now(),
    });
    pending -= 1;
  }, 0);
});
/** The state (view generation + camera) the last graph draw showed. */
let drawnState: string | null = null;
/**
 * Input observers, window bubble phase, registered at the first graph draw: listeners on one target
 * run in registration order, and Cytoscape adds its window `touchmove` handler (which moves the
 * camera) only when it builds its core, after the face loads — so an observer registered earlier
 * reads the camera one event late and misses each leg's final change. By the first graph draw
 * either arm holds its handlers; MAIN's renderer moves the camera on its canvas, before bubbling.
 */
let observing = false;
const observeInput = () => {
  if (observing) return;
  observing = true;
  for (const type of [
    'pointerdown',
    'pointermove',
    'pointerup',
    'touchstart',
    'touchmove',
    'touchend',
  ])
    window.addEventListener(type, onInput);
};
window.__budgetOnDraw = (seq: number) => {
  observeInput();
  if (revise(leg, null) && leg !== null) unobserved.push({ leg, seq });
  drawnRevision = revisions.length - 1;
  const state = `${String(window.__budgetGen)}|${cameraKey()}`;
  const changed = drawnState !== state;
  drawnState = state;
  const owner = revisions.at(-1)?.leg ?? null;
  if (changed) owners.push([seq, owner, drawnRevision]);
  if (leg === null || !changed) return false;
  const c = camera();
  if (c !== null) legs[leg]?.zooms.push(c.zoom);
  return owner === leg;
};

let opened: Promise<number> | null = null;
const open = async (): Promise<number> => {
  const [armModule, sceneModule] = await Promise.all([LOADERS[arm](), import('./scene.ts')]);
  // The face starts beside the asset fetch; the adapter draws nothing before it loads.
  void document.fonts.load(armModule.NETWORK_FONT);
  geometry = sceneModule;
  scene = await sceneModule.loadScene();
  realScene = scene;
  adapter = armModule.mount(host, onSelect);
  return full();
};

button.addEventListener(
  'click',
  (e) => {
    starts.click = e.timeStamp;
    opened = open();
  },
  { once: true },
);

const canvasSize = () => ({ width: host.clientWidth, height: host.clientHeight });
const element = () => host.querySelector('canvas');

const base64 = (bytes: Uint8ClampedArray) => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};
/**
 * A canvas's backing as base64 RGBA, read off a copy: `getImageData` on the live canvas moves Chromium's
 * Canvas 2D from GPU to CPU raster at its second call (measured: every later frame rasters differently),
 * so a read would change what the next capture shows.
 */
let scratch: CanvasRenderingContext2D | null = null;
const readback = (canvas: HTMLCanvasElement) => {
  scratch ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (scratch === null) throw new Error('no scratch context');
  scratch.canvas.width = canvas.width;
  scratch.canvas.height = canvas.height;
  scratch.globalCompositeOperation = 'copy';
  scratch.drawImage(canvas, 0, 0);
  return base64(scratch.getImageData(0, 0, canvas.width, canvas.height).data);
};
/**
 * g4d K3d: the host as it shows now — its background, then every visible graph canvas in document
 * order, each on its own box — as device-px RGBA, with the premises unmet now.
 */
let reel: CanvasRenderingContext2D | null = null;
const filmFrame = () => {
  reel ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (reel === null) throw new Error('no film context');
  const box = host.getBoundingClientRect();
  const width = Math.round(box.width * devicePixelRatio);
  const height = Math.round(box.height * devicePixelRatio);
  reel.canvas.width = width;
  reel.canvas.height = height;
  reel.fillStyle = getComputedStyle(host).backgroundColor;
  reel.fillRect(0, 0, width, height);
  for (const canvas of host.querySelectorAll('canvas')) {
    if (getComputedStyle(canvas).visibility === 'hidden') continue;
    const r = canvas.getBoundingClientRect();
    reel.drawImage(
      canvas,
      (r.left - box.left) * devicePixelRatio,
      (r.top - box.top) * devicePixelRatio,
      r.width * devicePixelRatio,
      r.height * devicePixelRatio,
    );
  }
  return {
    width,
    height,
    bytes: reel.getImageData(0, 0, width, height).data,
    premises: window.__budgetPremises?.() ?? [],
  };
};
/** g4d K3c: the label layer — the host's sole Canvas 2D canvas beside at least one other canvas. */
const labelLayer = (): HTMLCanvasElement | null => {
  const canvases = [...host.querySelectorAll('canvas')];
  if (canvases.length < 2) return null;
  const flat = canvases.filter((c) => c.getContext('2d') !== null);
  return flat.length === 1 ? (flat[0] ?? null) : null;
};

const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a));
const sameFrame = (c: NetworkCamera, f: { zoom: number; pan: { x: number; y: number } }) =>
  near(c.zoom, f.zoom) && near(c.pan.x, f.pan.x) && near(c.pan.y, f.pan.y);

const api = {
  arm,
  /** g4d K3: show a synthetic scene through the adapter (untimed); resolves with its generation. */
  showScene: (s: NetworkScene): number => {
    scene = s;
    return full();
  },
  /** g4d K3: show the shipped scene's full view again after synthetic ones. */
  showReal: (): number => {
    scene = realScene;
    return full();
  },
  /** g4d K3: zoom the shown view about a canvas point; the draw lands after the count it returns. */
  zoomTo: (zoom: number, x: number, y: number): number => {
    const before = performance
      .getEntriesByType('mark')
      .filter((m) => m.name.startsWith('budget:draw:')).length;
    (adapter as Adapter).zoomTo?.(zoom, { x, y });
    return before;
  },
  /** g4d K3: graph draw marks so far (a camera move keeps its generation). */
  drawMarks: () =>
    performance.getEntriesByType('mark').filter((m) => m.name.startsWith('budget:draw:')).length,
  /** g4d K3: the view the page commanded (its input to the adapter, never the adapter's report). */
  view: () =>
    current === null
      ? null
      : current.kind === 'full'
        ? { kind: 'full' as const }
        : {
            kind: 'focus' as const,
            subject: current.subject,
            nodes: current.nodes.map(([id, x, y]) => [id, x, y] as const),
            lines: [...current.lines],
          },
  /** g4d K3: the host's client box, so a capture clips exactly the canvases. */
  hostBox: () => {
    const r = host.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  },
  /** g4d K3's capture check: the sole 2D graph canvas's whole backing as base64 RGBA, else null. */
  backing: () => {
    const canvases = host.querySelectorAll('canvas');
    const only = canvases.length === 1 ? canvases[0] : undefined;
    return only === undefined || only.getContext('2d') === null ? null : readback(only);
  },
  /** g4d K3c: the label layer's backing (the candidate's transparent label sheet), else null. */
  sheet: () => {
    const layer = labelLayer();
    return layer === null
      ? null
      : { width: layer.width, height: layer.height, data: readback(layer) };
  },
  /** g4d K3c: the text calls of the last frame that drew text (`?record=labels`). */
  labelCalls: () => textCalls.map((c) => ({ ...c, transform: [...c.transform] })),
  /** g4d K3c: hide or show the label layer; false when the host holds none apart from its geometry. */
  hideLabels: (on: boolean) => {
    const layer = labelLayer();
    if (layer === null) return false;
    layer.style.visibility = on ? 'hidden' : '';
    return true;
  },
  /**
   * g4d K3c: a native canvas holding the given sheet, laid over the host box above every layer (null
   * removes it). It lives outside the host, so P1 counts it as no graph layer.
   */
  overlay: (data: string | null, width: number, height: number) => {
    document.getElementById('k3-overlay')?.remove();
    if (data === null) return;
    const canvas = document.createElement('canvas');
    canvas.id = 'k3-overlay';
    canvas.width = width;
    canvas.height = height;
    const r = host.getBoundingClientRect();
    canvas.style.cssText = `position:fixed;left:${String(r.left)}px;top:${String(r.top)}px;width:${String(r.width)}px;height:${String(r.height)}px;pointer-events:none;z-index:2147483647`;
    const binary = atob(data);
    const bytes = new Uint8ClampedArray(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    canvas.getContext('2d')?.putImageData(new ImageData(bytes, width, height), 0, 0);
    document.body.append(canvas);
  },
  /** g4d K3e: the draw calls and vertices × instances of the last frame that drew on a graph WebGL context, else null. */
  glSubmitted: () => (glSubmitted === null ? null : { ...glSubmitted }),
  /** g4d K3d: the pointer events delivered to the host so far (`?record=labels`); `reset` empties the log. */
  pointerLog: (reset: boolean) => {
    if (reset) pointerLog.length = 0;
    return pointerLog.map((e) => ({ ...e }));
  },
  /** g4d K3d: start or stop the response film; either way it starts empty. */
  film: (on: boolean) => {
    filming = on;
    film.clear();
  },
  /** g4d K3d: whether the film holds a frame drawn while the pointer log held `n` events. */
  filmedAt: (n: number) => film.has(n),
  /** g4d K3d: the first frame drawn while the pointer log held `n` events, with the premises unmet at that draw; else null. */
  filmed: (n: number) => {
    const f = film.get(n);
    return f === undefined
      ? null
      : { width: f.width, height: f.height, data: base64(f.bytes), premises: f.premises };
  },
  /** g4d K3d: the frame callbacks that have drawn on a graph canvas so far (`?record=labels`). */
  paints: () => paints,
  /** g4d K3d: resize the graph host (CSS px); null restores the size the page opened at. */
  resize: (width: number | null, height: number | null) => {
    host.style.width = `${width === null ? (params.get('w') ?? '343') : String(width)}px`;
    host.style.height = `${height === null ? (params.get('h') ?? '440') : String(height)}px`;
  },
  /** g4d K3c: resolves two frames on, once a style or overlay change has reached the screen. */
  settled: () =>
    new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    }),
  /** g4d K3: a CSS custom property's resolved colour as [r, g, b] (token values are the gold). */
  token: (name: string) => {
    const probe = document.createElement('div');
    probe.style.color = `var(${name})`;
    host.append(probe);
    const rgb =
      getComputedStyle(probe)
        .color.match(/[\d.]+/gu)
        ?.slice(0, 3)
        .map(Number) ?? [];
    probe.remove();
    return rgb;
  },
  /** Resolves with the full view's generation once the adapter holds it. */
  opened: async () => (opened === null ? Promise.reject(new Error('not opened')) : opened),
  info: () => {
    const canvas = element();
    const s = scene as NetworkScene;
    return {
      arm,
      dpr: devicePixelRatio,
      innerWidth,
      viewportScale: visualViewport?.scale ?? null,
      hidden,
      css: canvasSize(),
      backing: canvas === null ? null : { width: canvas.width, height: canvas.height },
      counts: {
        concepts: s.network.concepts.length,
        lines: s.network.lines.length,
        loops: s.network.loops.length,
      },
      gen: window.__budgetGen,
      drawn: canvas?.dataset['drawnGeneration'] ?? null,
    };
  },
  camera,
  /**
   * What each arm draws now (pilot parity): concepts and lines in the view and labels shown. MAIN's
   * renderer draws its view's members and the reveal rule's labels; the Cytoscape core is read.
   */
  workload: () => {
    const core = cy();
    if (core !== null)
      return {
        concepts: core.nodes('.concept:visible').length,
        lines: core.edges(':visible').length,
        labels: core.nodes('.concept.shown:visible').length,
        block: core.nodes('.block:visible').length,
      };
    const s = scene as NetworkScene;
    const c = camera();
    if (current === null || c === null) return null;
    if (current.kind === 'focus') {
      const subject = current.subject;
      return {
        concepts: current.nodes.length,
        lines: current.lines.length,
        labels: current.nodes.length,
        block: subject !== null && s.layout.blocks.some((b) => b.id === subject) ? 1 : 0,
      };
    }
    return {
      concepts: s.layout.nodes.length,
      lines: s.network.lines.length,
      labels: s.layout.nodes.filter((n) => n.reveal <= c.zoom).length,
      block: 0,
    };
  },
  /** A concept's client point at the full view's fit frame (both arms frame it alike). */
  fitPoint: (id: string) => {
    const s = scene as NetworkScene;
    const frame = (geometry as SceneModule).frameFull(s.layout, canvasSize());
    const node = s.layout.nodes.find((n) => n.id === id);
    if (node === undefined) throw new Error(`unknown concept ${id}`);
    const rect = host.getBoundingClientRect();
    return {
      x: rect.left + node.x * frame.zoom + frame.pan.x,
      y: rect.top + node.y * frame.zoom + frame.pan.y,
    };
  },
  /** The canvas centre in client px: pinches and pans run about it. */
  centre: () => {
    const rect = host.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  },
  showFull: () => full(),
  showConcept: (id: string) => concept(id),
  /** g4d K3: a build-time focus view of the shipped scene by key (a concept's, or a rule's: no subject). */
  showFocus: (key: string) => {
    scene = realScene;
    return focusView(key);
  },
  selection: () => selection,
  clearSelection: () => {
    selection = null;
  },
  /** Opens gesture leg `i` (its trace mark first) and arms the first-update control. */
  beginLeg: (i: number) => {
    performance.mark(`budget:leg:${String(i)}`);
    // A camera change since the last revision that no observer saw is a hole, never a baseline.
    if (revise(leg, null) && leg !== null) unobserved.push({ leg, seq: -1 });
    legs[i] = { first: null, firstCoalesced: null, last: null, zooms: [] };
    leg = i;
    legStart = camera()?.zoom ?? null;
    if (control.firstLate > 0) window.__budgetDrawBusyOnce = control.firstLate;
    return camera();
  },
  endLeg: (i: number) => {
    performance.mark(`budget:legend:${String(i)}`);
    return camera();
  },
  /** Whether a graph draw has shown leg `i`'s last camera revision (or the leg made none). */
  legDrained: (i: number) => {
    if (pending > 0) return false;
    let last = -1;
    revisions.forEach((r, k) => {
      if (r.leg === i) last = k;
    });
    return drawnRevision >= last;
  },
  /**
   * Ownership record: per state-changing draw its seq, owning leg and revision; unobserved
   * changes; the revision count; the late-final control's updates.
   */
  ownership: () => ({
    owners: [...owners],
    unobserved: [...unobserved],
    revisions: revisions.length,
    late: [...lateUpdates],
  }),
  /** Closes the gesture: the late-final control's draw belongs to its last leg until here. */
  closeLegs: () => {
    leg = null;
    return legs.map((l) => ({ ...l, zooms: [...l.zooms] }));
  },
  /**
   * B4: the proof-settled stand-in. The set's layout runs in the page — on first use the focus
   * module, with Cytoscape and fcose, imports inside the timed window — then shows it.
   */
  traceSettled: async (set: TraceSet) => {
    performance.mark('budget:start');
    focus ??= await import('../../src/network/focus.ts');
    const s = scene as NetworkScene;
    const sizes = new Map(s.layout.nodes.map((n) => [n.id, { W: n.W, H: n.H }]));
    const view = focus.layoutFocus({ subject: null, ids: set.ids, lines: set.lines }, sizes, null);
    if (control.layoutHold > 0) spin(control.layoutHold);
    return show({
      kind: 'focus',
      scene: s,
      subject: null,
      nodes: view.nodes.map((n) => [n.id, n.x, n.y] as const),
      lines: set.lines.map((l) => l.id),
    });
  },
  /** Whether the focus module (Cytoscape + fcose) has loaded: B4 cold trials require it not. */
  focusLoaded: () => focus !== null,
  /** After a trial: the canvas drew `gen` and the camera sits at that view's own frame. */
  drawnAt: (gen: number) => {
    const s = scene as NetworkScene;
    const canvas = element();
    const c = adapter?.camera?.();
    if (canvas === null || c === undefined || current === null) return null;
    let frame;
    if (current.kind === 'full')
      frame = (geometry as SceneModule).frameFull(s.layout, canvasSize());
    else {
      const subject = current.subject;
      const sizes = new Map(s.layout.nodes.map((n) => [n.id, { W: n.W, H: n.H }]));
      const block =
        subject === null ? null : (s.layout.blocks.find((b) => b.id === subject) ?? null);
      frame = (geometry as SceneModule).frameFocus(
        { subject, nodes: current.nodes.map(([id, x, y]) => ({ id, x, y })) },
        sizes,
        block,
        canvasSize(),
      );
    }
    return {
      drawn: canvas.dataset['drawnGeneration'] === String(gen),
      framed: sameFrame(c, frame),
    };
  },
  /** A 4 px canvas redrawn every frame for `ms`: the display period `T`, read off its presentations. */
  idle: (ms: number) =>
    new Promise<void>((resolve) => {
      let tick = document.getElementById('tick') as HTMLCanvasElement | null;
      if (tick === null) {
        tick = document.createElement('canvas');
        tick.id = 'tick';
        tick.width = tick.height = 4;
        tick.style.cssText = 'position:fixed;top:0;right:0;width:4px;height:4px';
        document.body.append(tick);
      }
      const ctx = tick.getContext('2d') as CanvasRenderingContext2D;
      const until = performance.now() + ms;
      let k = 0;
      const step = () => {
        ctx.fillStyle = k++ % 2 === 0 ? '#000' : '#fff';
        ctx.fillRect(0, 0, 4, 4);
        if (performance.now() < until) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    }),
  control: (next: Partial<typeof control>) => Object.assign(control, next),
  controls: () => ({ ...control }),
  starts: () => ({ ...starts, pointerups: [...starts.pointerups] }),
  timings: () => timings.splice(0),
  resources: () =>
    performance.getEntriesByType('resource').map((r) => ({ name: r.name, startTime: r.startTime })),
};
window.budget = api;
