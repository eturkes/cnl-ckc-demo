// The budget shell (`.agent/contracts/g4.md` `## Budgets (g4c)` E4): one button, nothing of the
// network requested before its tap. On activation it imports the renderer arm, fetches the two
// assets, starts the network face and shows the full view. `window.budget` is the harness's handle;
// the harness calls it outside every timed window.
import '../../src/app.css';

import type { NetworkScene } from '../../src/network/asset.ts';
import type { NetworkCamera, NetworkCanvasView } from '../../src/network/canvas.ts';
import type { FocusSet } from '../../src/network/focus.ts';
import { type Arm, resolveArm } from './arms.mjs';
import type { MoverPlant } from './arm-mover.ts';
import { hovering, type PointerSample } from './k3-gesture.mjs';
import { type TextCall, topologyOf } from './k3-labels.mjs';
import type { Motion, MotionRecord, Show } from './move.mjs';

type Adapter = {
  show(view: NetworkCanvasView): void;
  destroy(): void;
  camera?: () => NetworkCamera;
  zoomTo?: (zoom: number, at?: { readonly x: number; readonly y: number }) => void;
  /** k3st Y3 (`g4.md` `### Line styles`): the named lines highlighted, `null` clears. */
  highlight?: (ids: readonly string[] | null) => void;
  /** k3st Y4: the document kinds the full view draws. */
  kinds?: (on: readonly string[]) => void;
  /** g4.md Y5: the last submitted frame's record (an arm without a move has none). */
  motion?: () => Motion | null;
  /** b3s S9: the `mover` fixture's clock or lie from its next view on; null = production's own. */
  plant?: (name: MoverPlant | null) => void;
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
    /** P1 lets this many owned draws pass before the once-only span lands (b2r R3: 1 = the second-draw span). */
    __budgetDrawBusySkip: number;
    /** Called by P1 at each graph draw, with that draw's `seq`: whether the open leg owns it. */
    __budgetOnDraw?: (seq: number) => boolean;
    /** P1's read of g4i W4's per-run premises (absent without P1). */
    __budgetPremises?: () => string[];
    /** b3s S1: the adapter's record of the frame it submitted, for P1 to keep beside the draw mark. */
    __budgetMotion?: () => Motion | null;
    /** P1's motion records, one per graph draw (absent without P1). */
    __budgetMotions?: MotionRecord[];
    /** P1's finished-draw signal: a generation's first finished draw, null once `ms` pass without one. */
    __budgetFinished?: (gen: number, ms: number) => Promise<number | null>;
    /** P1's read of b3s S8: null while the page prefers no reduced motion and never flipped. */
    __budgetMotionPremise?: () => string | null;
    budget: typeof api;
  }
}

const params = new URLSearchParams(location.search);
// An unknown ?arm refuses here (g4d K1): a misnamed spike must never load another renderer.
const arm = resolveArm(params.get('arm'));
const LOADERS = {
  canvas: () => import('./arm-canvas.ts'),
  cytoscape: () => import('./arm-cytoscape.ts'),
  webgl: () => import('./arm-webgl.ts'),
  mover: () => import('./arm-mover.ts'),
  fixture2: () => import('./arm-fixture2.ts'),
  faults: () => import('./arm-faults.ts'),
  glref: () => import('./arm-glref.ts'),
  glsheet: () => import('./arm-glsheet.ts'),
  glmsaa: () => import('./arm-glmsaa.ts'),
  styles2d: () => import('./arm-styles2d.ts'),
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
window.__budgetDrawBusySkip = 0;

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
  {
    width: number;
    height: number;
    bytes: Uint8ClampedArray;
    premises: string[];
    transfer?: SheetTransfer;
    /** k3s: a one-surface frame's G, uploaded sheet and its calls (one composite), else null. */
    geometry?: Pixels | null;
    sheet?: Pixels | null;
    calls?: TextCall[] | null;
  }
>();
/** Base64 RGBA, read off a copy (`readback`). */
type Pixels = { width: number; height: number; data: string };
/** k3s: one composite as the page keeps it, until its callback is no longer the last drawn. */
type SheetUpload = {
  /** The frame callback it ran in, else the last one before it. */
  callback: number;
  snapshot: HTMLCanvasElement;
  calls: TextCall[];
  valid: boolean;
};
type SheetComposite = {
  canvas: HTMLCanvasElement;
  upload: SheetUpload;
  callback: number;
  inCallback: boolean;
  invalidated: boolean;
  after: number;
  backing: { width: number; height: number };
  viewport: number[];
  box: { width: number; height: number };
  dpr: number;
  /** G: the canvas's drawing buffer copied just before the composite drew. */
  tap: HTMLCanvasElement;
};
type SheetTransfer = {
  /** The frame callback the record belongs to: reads bound to one frame compare it. */
  callback: number;
  /** Writes to host canvases' default framebuffers so far, in any callback or none (one-frame reads). */
  writes: number;
  canvases: { kind: '2d' | 'webgl' | 'other'; visible: boolean }[];
  composites: {
    canvas: number;
    lag: number;
    after: number;
    invalidated: boolean;
    inCallback: boolean;
    backing: { width: number; height: number };
    viewport: number[];
    box: { width: number; height: number };
    dpr: number;
  }[];
  refusals: string[];
};
/**
 * k3s (`?record=labels`, `.agent/contracts/k3s.md`): a one-surface arm's label transfer, read per frame
 * callback; every read is inert until the record block installs it.
 */
const sheetPath = {
  begin: (_frame: number): void => undefined,
  /** Ends a frame callback; true when it wrote to a host canvas's default framebuffer. */
  end: (_drew: boolean): boolean => false,
  /** The last drawn callback's transfer record, else null. */
  transfer: (): SheetTransfer | null => null,
  /** The last drawn callback's one composite, else null (none, or more than one). */
  composite: (): SheetComposite | null => null,
  /** A one-surface host's response frame: its shown canvas alone, with its callback's transfer, G, sheet and calls; else null. */
  film: (): {
    width: number;
    height: number;
    bytes: Uint8ClampedArray;
    premises: string[];
    transfer: SheetTransfer;
    geometry: Pixels | null;
    sheet: Pixels | null;
    calls: TextCall[] | null;
  } | null => null,
};

/** A legacy film frame with its callback's census, when the page records one (k3s: topology in motion). */
const censused = <T extends object>(frame: T): T & { transfer?: SheetTransfer } => {
  const transfer = sheetPath.transfer();
  return transfer === null ? frame : { ...frame, transfer };
};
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
        if (hovering(e)) return;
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
      sheetPath.begin(frame);
      let wrote: boolean;
      try {
        callback(time);
      } finally {
        wrote = sheetPath.end(painted);
      }
      // A blit, clearBuffer or extension draw is a frame too: the first response may be one (scientist-11 r2 A3).
      if (!painted && !wrote) return;
      paints += 1;
      // Taken inside the callback's task: a WebGL drawing buffer is still the frame it just drew.
      if (filming && !film.has(pointerLog.length))
        // Every frame carries its census, so the declared topology is read in motion on any arm (k3s).
        film.set(pointerLog.length, sheetPath.film() ?? censused(filmFrame()));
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
  /** k3s: per canvas, any canvas, the text calls of the frame callback last drawn on it. */
  const textOf = new WeakMap<HTMLCanvasElement, { frame: number; calls: TextCall[] }>();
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
      const m = this.getTransform();
      const call: TextCall = {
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
      };
      if (host.contains(this.canvas)) {
        if (textFrame !== frame) {
          textFrame = frame;
          textCalls = [];
        }
        textCalls.push(call);
      }
      const own = textOf.get(this.canvas);
      if (own?.frame === frame) own.calls.push({ ...call, transform: [...call.transform] });
      else textOf.set(this.canvas, { frame, calls: [{ ...call, transform: [...call.transform] }] });
      if (maxWidth === undefined) original.call(this, text, x, y);
      else original.call(this, text, x, y, maxWidth);
    };
  }

  // k3s (`.agent/contracts/k3s.md`): each 2D canvas uploaded into a host WebGL texture, and each draw into a
  // host WebGL canvas's default framebuffer whose program samples such a texture — a label composite —
  // with G, that canvas's drawing buffer copied just before the composite drew.
  const kinds = new WeakMap<HTMLCanvasElement, '2d' | 'webgl' | 'other'>();
  const canvasProto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  const getContext = canvasProto['getContext'] as (
    this: HTMLCanvasElement,
    ...a: unknown[]
  ) => unknown;
  canvasProto['getContext'] = function (this: HTMLCanvasElement, ...args: unknown[]) {
    const context = getContext.apply(this, args);
    if (context instanceof CanvasRenderingContext2D) kinds.set(this, '2d');
    else if (context instanceof WebGLRenderingContext || context instanceof WebGL2RenderingContext)
      kinds.set(this, 'webgl');
    else if (context !== null) kinds.set(this, 'other');
    return context;
  };
  // Copies are pooled: a capture each upload and composite would otherwise hold a backing a frame.
  const spare: HTMLCanvasElement[] = [];
  const taken = new Set<HTMLCanvasElement>();
  const copyOf = (source: HTMLCanvasElement) => {
    const copy = spare.pop() ?? document.createElement('canvas');
    taken.add(copy);
    copy.width = source.width;
    copy.height = source.height;
    const ctx = copy.getContext('2d');
    if (ctx === null) throw new Error('k3s: no copy context');
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(source, 0, 0);
    return copy;
  };
  type Callback = {
    frame: number;
    composites: SheetComposite[];
    refusals: string[];
    /** A write reached a host canvas's default framebuffer (any draw, clear or blit). */
    wrote: boolean;
  };
  const uploads = new Map<WebGLTexture, SheetUpload>();
  /** Each texture's level-0 size, so a sub-upload at the origin counts as whole only when it covers it. */
  const extents = new WeakMap<WebGLTexture, { width: number; height: number }>();
  /** The textures each framebuffer holds attached: a write into the framebuffer rewrites them. */
  const attached = new WeakMap<WebGLFramebuffer, Map<number, WebGLTexture>>();
  let current: Callback | null = null;
  let writes = 0;
  // Writes outside any callback join the next one, which then cannot read clean.
  let outside: Callback = { frame: -1, composites: [], refusals: [], wrote: false };
  let surface: Callback | null = null;
  const record = () => current ?? outside;
  const recycle = () => {
    const live = new Set<HTMLCanvasElement>();
    for (const u of uploads.values()) live.add(u.snapshot);
    for (const r of [surface, outside])
      for (const c of r?.composites ?? []) {
        live.add(c.upload.snapshot);
        live.add(c.tap);
      }
    for (const c of taken)
      if (!live.has(c)) {
        taken.delete(c);
        spare.push(c);
      }
  };
  type GL = WebGLRenderingContext | WebGL2RenderingContext;
  const onHost = (gl: GL): gl is GL & { canvas: HTMLCanvasElement } =>
    gl.canvas instanceof HTMLCanvasElement && host.contains(gl.canvas);
  const drawTarget = (gl: GL) =>
    gl.getParameter(
      gl instanceof WebGL2RenderingContext ? gl.DRAW_FRAMEBUFFER_BINDING : gl.FRAMEBUFFER_BINDING,
    ) as WebGLFramebuffer | null;
  const bound = (gl: GL) => gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
  const invalidate = (texture: WebGLTexture | null) => {
    const upload = texture === null ? undefined : uploads.get(texture);
    if (upload !== undefined) upload.valid = false;
  };
  /** WebGL2's pixel-store offsets apply to canvas sources too: any of them set, no upload is whole. */
  const offset = (gl: GL) =>
    gl instanceof WebGL2RenderingContext &&
    [gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS, gl.UNPACK_ROW_LENGTH].some(
      (p) => Number(gl.getParameter(p)) !== 0,
    );
  const noteUpload = (gl: GL, name: string, args: unknown[]) => {
    if (args[0] !== gl.TEXTURE_2D) return;
    const texture = bound(gl);
    if (texture === null) return;
    const source = args.find(
      (a) =>
        a instanceof HTMLCanvasElement ||
        (typeof OffscreenCanvas !== 'undefined' && a instanceof OffscreenCanvas),
    ) as HTMLCanvasElement | OffscreenCanvas | undefined;
    // [width, height] where the call names them: texImage2D's 9-argument forms, texSubImage2D's.
    const named =
      name === 'texImage2D'
        ? args.length >= 9
          ? [args[3], args[4]]
          : null
        : args.length >= 9
          ? [args[4], args[5]]
          : null;
    const size =
      named !== null
        ? { width: Number(named[0]), height: Number(named[1]) }
        : source === undefined
          ? null
          : { width: source.width, height: source.height };
    if (name === 'texImage2D' && args[1] === 0) {
      if (size === null) extents.delete(texture);
      else extents.set(texture, size);
    }
    const extent = extents.get(texture);
    const whole =
      args[1] === 0 &&
      !offset(gl) &&
      size !== null &&
      source !== undefined &&
      size.width === source.width &&
      size.height === source.height &&
      (name === 'texImage2D' ||
        (args[2] === 0 &&
          args[3] === 0 &&
          extent !== undefined &&
          extent.width === size.width &&
          extent.height === size.height));
    if (source instanceof HTMLCanvasElement && kinds.get(source) === '2d' && whole) {
      const text = textOf.get(source);
      uploads.set(texture, {
        callback: current?.frame ?? frame,
        snapshot: copyOf(source),
        calls:
          text?.frame === frame
            ? text.calls.map((c) => ({ ...c, transform: [...c.transform] }))
            : [],
        valid: true,
      });
      return;
    }
    if (source !== undefined && !(source instanceof HTMLCanvasElement))
      record().refusals.push('an OffscreenCanvas was uploaded, a sheet the page cannot read');
    invalidate(texture);
  };
  /** Before a draw, clear or blit into a framebuffer: the textures attached to it are rewritten. */
  const intoAttached = (target: WebGLFramebuffer) => {
    for (const texture of attached.get(target)?.values() ?? []) invalidate(texture);
  };
  const SAMPLERS = ['SAMPLER_2D', 'INT_SAMPLER_2D', 'UNSIGNED_INT_SAMPLER_2D', 'SAMPLER_2D_SHADOW'];
  /** Every other sampler class binds a target `TEXTURE_BINDING_2D` never shows (scientist-11 r2 A2). */
  const OTHER_SAMPLERS = [
    'SAMPLER_CUBE',
    'SAMPLER_3D',
    'SAMPLER_2D_ARRAY',
    'SAMPLER_2D_ARRAY_SHADOW',
    'SAMPLER_CUBE_SHADOW',
    'INT_SAMPLER_3D',
    'INT_SAMPLER_CUBE',
    'INT_SAMPLER_2D_ARRAY',
    'UNSIGNED_INT_SAMPLER_3D',
    'UNSIGNED_INT_SAMPLER_CUBE',
    'UNSIGNED_INT_SAMPLER_2D_ARRAY',
  ];
  const samplers = new WeakMap<
    WebGLProgram,
    { locations: WebGLUniformLocation[]; other: number }
  >();
  const samplersOf = (gl: GL, program: WebGLProgram) => {
    const known = samplers.get(program);
    if (known !== undefined) return known;
    const typesOf = (names: readonly string[]) =>
      new Set(
        names
          .map((s) => (gl as unknown as Record<string, unknown>)[s])
          .filter((t) => typeof t === 'number'),
      );
    const types = typesOf(SAMPLERS);
    const others = typesOf(OTHER_SAMPLERS);
    const locations: WebGLUniformLocation[] = [];
    let other = 0;
    const n = Number(gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS));
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(program, i);
      if (info === null) continue;
      if (others.has(info.type)) other += info.size;
      if (!types.has(info.type)) continue;
      const base = info.name.replace(/\[0\]$/u, '');
      for (let k = 0; k < info.size; k++) {
        const location = gl.getUniformLocation(
          program,
          info.size > 1 ? `${base}[${String(k)}]` : info.name,
        );
        if (location !== null) locations.push(location);
      }
    }
    const entry = { locations, other };
    samplers.set(program, entry);
    return entry;
  };

  /** The uploads the current program's 2D samplers bind, each texture once, and how many other textures it may sample. */
  const sampled = (gl: GL) => {
    const program = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null;
    if (program === null) return { found: [], foreign: 0 };
    const { locations, other: classes } = samplersOf(gl, program);
    if (locations.length === 0) return { found: [], foreign: classes };
    const active = gl.getParameter(gl.ACTIVE_TEXTURE) as number;
    const found = new Map<WebGLTexture, SheetUpload>();
    const other = new Set<WebGLTexture>();
    for (const location of locations) {
      gl.activeTexture(gl.TEXTURE0 + Number(gl.getUniform(program, location)));
      const texture = bound(gl);
      const upload = texture === null ? undefined : uploads.get(texture);
      if (texture !== null && upload !== undefined) found.set(texture, upload);
      else if (texture !== null) other.add(texture);
    }
    gl.activeTexture(active);
    // A sampler of another class counts whatever it binds: the record cannot read its target.
    return { found: [...found.values()], foreign: other.size + classes };
  };

  /** Before a write to a host canvas's default framebuffer: count it after that canvas's composites; a draw sampling an upload is one. */
  const beforeWrite = (gl: GL, draw: boolean) => {
    if (!onHost(gl)) return;
    const target = drawTarget(gl);
    if (target !== null) {
      intoAttached(target);
      return;
    }
    const canvas = gl.canvas;
    const r = record();
    r.wrote = true;
    writes += 1;
    for (const c of r.composites) if (c.canvas === canvas) c.after += 1;
    // Outside any callback, a write changes the frame the last drawn callback left on the screen.
    if (current === null)
      for (const c of surface?.composites ?? []) if (c.canvas === canvas) c.after += 1;
    if (!draw || uploads.size === 0) return;
    const { found, foreign } = sampled(gl);
    if (found.length > 0 && foreign > 0)
      r.refusals.push('the label composite also samples a texture no sheet upload wrote');
    for (const upload of found)
      r.composites.push({
        canvas,
        upload,
        callback: current?.frame ?? frame,
        inCallback: current !== null,
        invalidated: !upload.valid,
        after: 0,
        backing: { width: gl.drawingBufferWidth, height: gl.drawingBufferHeight },
        viewport: [...(gl.getParameter(gl.VIEWPORT) as Int32Array)],
        box: { width: canvas.clientWidth, height: canvas.clientHeight },
        dpr: devicePixelRatio,
        tap: copyOf(canvas),
      });
  };
  for (const ctor of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const gl = ctor.prototype as unknown as Record<string, unknown>;
    /** @param after runs once the original returned, on a host context alone */
    const wrap = (
      name: string,
      before: ((self: GL, args: unknown[]) => void) | null,
      after: ((self: GL, args: unknown[]) => void) | null,
    ) => {
      const original = gl[name];
      if (typeof original !== 'function') return;
      gl[name] = function (this: GL, ...args: unknown[]) {
        before?.(this, args);
        const result = (original as (...a: unknown[]) => unknown).apply(this, args);
        if (after !== null && onHost(this)) after(this, args);
        return result;
      };
    };
    for (const name of DRAWS.map(([n]) => n)) wrap(name, (self) => beforeWrite(self, true), null);
    for (const name of [
      'clear',
      'clearBufferfv',
      'clearBufferiv',
      'clearBufferuiv',
      'clearBufferfi',
      'blitFramebuffer',
    ])
      wrap(name, (self) => beforeWrite(self, false), null);
    for (const name of ['texImage2D', 'texSubImage2D'])
      wrap(name, null, (self, args) => noteUpload(self, name, args));
    for (const name of [
      'copyTexImage2D',
      'copyTexSubImage2D',
      'texStorage2D',
      'compressedTexImage2D',
      'compressedTexSubImage2D',
      'generateMipmap',
    ])
      wrap(name, null, (self, args) => {
        if (args[0] !== self.TEXTURE_2D) return;
        invalidate(bound(self));
        const texture = bound(self);
        if (texture === null) return;
        // Level 0 redefined: its new size where the call names it, else no size is known (scientist-11 r2 A2).
        const size =
          name === 'texStorage2D'
            ? [args[3], args[4]]
            : name === 'copyTexImage2D' && args[1] === 0
              ? [args[5], args[6]]
              : name === 'compressedTexImage2D' && args[1] === 0
                ? [args[3], args[4]]
                : null;
        if (size !== null)
          extents.set(texture, { width: Number(size[0]), height: Number(size[1]) });
      });
    wrap('framebufferTexture2D', null, (self, args) => {
      const texture = (args[3] as WebGLTexture | null) ?? null;
      invalidate(texture);
      const target = self.getParameter(
        self instanceof WebGL2RenderingContext && args[0] === self.READ_FRAMEBUFFER
          ? self.READ_FRAMEBUFFER_BINDING
          : self instanceof WebGL2RenderingContext
            ? self.DRAW_FRAMEBUFFER_BINDING
            : self.FRAMEBUFFER_BINDING,
      ) as WebGLFramebuffer | null;
      if (target === null) return;
      const held = attached.get(target) ?? new Map<number, WebGLTexture>();
      attached.set(target, held);
      if (texture === null) held.delete(Number(args[1]));
      else held.set(Number(args[1]), texture);
    });
    // An extension's draw entry points (multi-draw, base-instance) write like the core draws.
    const getExtension = gl['getExtension'] as (this: GL, name: string) => unknown;
    const patched = new WeakSet<object>();
    /** Wraps each draw entry point of `extension`, an extension object `context` returned. */
    const drawsOf = (context: GL, extension: object) => {
      const methods = extension as Record<string, unknown>;
      for (const key of Object.getOwnPropertyNames(Object.getPrototypeOf(extension))) {
        const original = methods[key];
        if (!/^(?:multiD|d)raw/u.test(key) || typeof original !== 'function') continue;
        methods[key] = function (this: unknown, ...args: unknown[]) {
          beforeWrite(context, true);
          return (original as (...a: unknown[]) => unknown).apply(this, args);
        };
      }
    };
    gl['getExtension'] = function (this: GL, name: string) {
      const extension = getExtension.call(this, name);
      if (typeof extension !== 'object' || extension === null || patched.has(extension))
        return extension;
      patched.add(extension);
      drawsOf(this, extension);
      return extension;
    };
    wrap('deleteTexture', null, (_self, args) => uploads.delete(args[0] as WebGLTexture));
    wrap('linkProgram', null, (_self, args) => samplers.delete(args[0] as WebGLProgram));
  }
  /** Shown: a non-empty box that no display, visibility or opacity of its own or an ancestor's hides. */
  const shown = (c: HTMLCanvasElement) => {
    const r = c.getBoundingClientRect();
    return (
      r.width > 0 &&
      r.height > 0 &&
      c.checkVisibility({
        checkOpacity: true,
        checkVisibilityCSS: true,
        opacityProperty: true,
        visibilityProperty: true,
      })
    );
  };
  const transferOf = (r: Callback): SheetTransfer => {
    const all = [...host.querySelectorAll('canvas')];
    return {
      callback: r.frame,
      writes,
      canvases: all.map((c) => ({ kind: kinds.get(c) ?? 'other', visible: shown(c) })),
      composites: r.composites.map((c) => ({
        canvas: all.indexOf(c.canvas),
        lag: c.callback - c.upload.callback,
        after: c.after,
        invalidated: c.invalidated,
        inCallback: c.inCallback,
        backing: { ...c.backing },
        viewport: [...c.viewport],
        box: { ...c.box },
        dpr: c.dpr,
      })),
      refusals: [...r.refusals],
    };
  };
  sheetPath.begin = (f) => {
    current = {
      frame: f,
      composites: outside.composites,
      refusals: outside.refusals,
      // Outside writes already count after the last drawn callback's composites; only this callback's own
      // writes make it a drawn frame.
      wrote: false,
    };
    outside = { frame: -1, composites: [], refusals: [], wrote: false };
  };
  sheetPath.end = (drew) => {
    // A callback that wrote, or carries a composite or refusal made outside any callback, is the frame on the
    // screen; one that only follows an outside write keeps the last drawn record, whose composites count it.
    const wrote = current?.wrote ?? false;
    if (
      current !== null &&
      (drew || wrote || current.composites.length > 0 || current.refusals.length > 0)
    )
      surface = current;
    current = null;
    recycle();
    return wrote;
  };
  // Writes outside any callback since the last one show on the screen already: the reading includes them.
  const pending = (r: Callback): Callback =>
    outside.composites.length === 0 && outside.refusals.length === 0
      ? r
      : {
          frame: r.frame,
          composites: [...r.composites, ...outside.composites],
          refusals: [...r.refusals, ...outside.refusals],
          wrote: r.wrote || outside.wrote,
        };
  sheetPath.transfer = () => (surface === null ? null : transferOf(pending(surface)));
  sheetPath.composite = () => {
    const [only] = surface?.composites ?? [];
    return surface?.composites.length === 1 && only !== undefined ? only : null;
  };
  const pixels = (c: HTMLCanvasElement): Pixels => ({
    width: c.width,
    height: c.height,
    data: readback(c),
  });
  sheetPath.film = () => {
    if (surface === null) return null;
    const transfer = transferOf(surface);
    if (topologyOf(transfer.canvases).topology !== 'one-surface') return null;
    const [only] = surface.composites;
    const one = surface.composites.length === 1 ? only : undefined;
    return {
      ...filmFrame(shown),
      transfer,
      geometry: one === undefined ? null : pixels(one.tap),
      sheet: one === undefined ? null : pixels(one.upload.snapshot),
      calls:
        one === undefined
          ? null
          : one.upload.calls.map((c) => ({ ...c, transform: [...c.transform] })),
    };
  };
}

/** Controls (BM5): each plants one slowdown or one missing frame; all zero in a real run. */
const control = {
  selectBusy: 0,
  earlyPaint: 0,
  layoutHold: 0,
  firstLate: 0,
  secondLate: 0,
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

const starts = {
  click: NaN,
  buttonUp: NaN,
  pointerups: [] as number[],
  downs: 0,
  ups: 0,
  cancels: 0,
};
button.addEventListener('pointerup', (e) => (starts.buttonUp = e.timeStamp));
host.addEventListener('pointerup', (e) => starts.pointerups.push(e.timeStamp), { capture: true });
// c2i G10: a pointer's release as the renderers read it — `pointerup`, or `pointercancel` where the browser took the gesture
// (Cytoscape's container leaves touch handling to it); counted apart so a run record says which.
host.addEventListener('pointerup', () => (starts.ups += 1), { capture: true });
host.addEventListener('pointercancel', () => (starts.cancels += 1), { capture: true });
host.addEventListener('pointerdown', () => (starts.downs += 1), { capture: true });

let scene: NetworkScene | null = null;
/** The shipped scene, kept apart from K3's synthetic ones. */
let realScene: NetworkScene | null = null;
let adapter: Adapter | null = null;
let geometry: SceneModule | null = null;
let focus: FocusModule | null = null;
let sets: Map<string, FocusSet<Line>> | null = null;
let current: NetworkCanvasView | null = null;
let selection: { id: string; gen: number } | null = null;
/** Who waits for the next selection (b3s S1: no polling beside a timed frame). */
const hearing: ((picked: { id: string; gen: number }) => void)[] = [];
const select = (id: string, gen: number) => {
  selection = { id, gen };
  for (const heard of hearing.splice(0)) heard(selection);
};
/** b3s S1: every `show` the page made, its page time read on both sides of the adapter. */
const shows: Show[] = [];
window.__budgetMotion = () => adapter?.motion?.() ?? null;
/** b3s S3: each graph draw's composite while the reel runs, by its `seq`. */
const reeled = new Map<number, { width: number; height: number; bytes: Uint8ClampedArray }>();
let reeling = false;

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

/** k3st: the line styles the page last commanded — its own record, never the adapter's report; `show` clears the highlight (Y3). */
let commandedLit: readonly string[] | null = null;
let commandedKinds: readonly string[] | null = null;

const show = (view: NetworkCanvasView): number => {
  window.__budgetGen += 1;
  current = view;
  commandedLit = null;
  const before = performance.now();
  (adapter as Adapter).show(view);
  shows.push({ gen: window.__budgetGen, kind: view.kind, before, after: performance.now() });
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
    select(id, window.__budgetGen + 1);
    const offscreen = document.createElement('canvas');
    requestAnimationFrame(() => offscreen.getContext('2d')?.clearRect(0, 0, 1, 1));
    return;
  }
  if (control.earlyPaint > 0) {
    // Control: an immediate paint that is not the final focus, the focus shown later.
    select(id, full() + 1);
    setTimeout(() => void concept(id), control.earlyPaint);
    return;
  }
  void concept(id).then((gen) => {
    select(id, gen);
  });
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
  if (reeling) {
    const { width, height, bytes } = filmFrame();
    reeled.set(seq, { width, height, bytes });
  }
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
const filmFrame = (
  keep: (canvas: HTMLCanvasElement) => boolean = (canvas) =>
    getComputedStyle(canvas).visibility !== 'hidden',
) => {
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
    if (!keep(canvas)) continue;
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

const drawCount = () =>
  performance.getEntriesByType('mark').filter((m) => m.name.startsWith('budget:draw:')).length;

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
    const before = drawCount();
    (adapter as Adapter).zoomTo?.(zoom, { x, y });
    return before;
  },
  /** k3st Y3: highlight lines through the adapter, `null` clears; the draw lands after the count it returns. */
  highlight: (ids: readonly string[] | null): number => {
    const before = drawCount();
    const target = adapter as Adapter;
    if (target.highlight === undefined) throw new Error(`arm ${arm}: no highlight`);
    target.highlight(ids);
    commandedLit = ids === null ? null : [...ids];
    return before;
  },
  /** k3st Y4: the document kinds the full view draws; the draw lands after the count it returns. */
  kinds: (on: readonly string[]): number => {
    const before = drawCount();
    const target = adapter as Adapter;
    if (target.kinds === undefined) throw new Error(`arm ${arm}: no kinds`);
    target.kinds(on);
    commandedKinds = [...on];
    return before;
  },
  /** k3st: the highlight and kinds the page commanded (null = none, every kind). */
  style: () => ({ highlight: commandedLit, kinds: commandedKinds }),
  /** g4d K3: graph draw marks so far (a camera move keeps its generation). */
  drawMarks: drawCount,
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
  /** k3s: the last drawn callback's label transfer (`transferFaults`), else null. */
  transfer: () => sheetPath.transfer(),
  /** k3s: the sheet the last drawn callback composited, as its upload's snapshot, else null. */
  uploadedSheet: () => {
    const c = sheetPath.composite();
    return c === null
      ? null
      : {
          width: c.upload.snapshot.width,
          height: c.upload.snapshot.height,
          data: readback(c.upload.snapshot),
        };
  },
  /** k3s: the text calls on the composited sheet's canvas in its upload's callback, up to the upload. */
  uploadedCalls: () =>
    (sheetPath.composite()?.upload.calls ?? []).map((c) => ({ ...c, transform: [...c.transform] })),
  /** k3s: G, the composite's canvas copied just before the composite drew, else null. */
  geometryTap: () => {
    const c = sheetPath.composite();
    return c === null ? null : { width: c.tap.width, height: c.tap.height, data: readback(c.tap) };
  },
  /** k3s: a native canvas holding G under the sheet overlay, over the host box (null removes it). */
  overlayGeometry: (data: string | null, width: number, height: number) => {
    document.getElementById('k3-overlay-geometry')?.remove();
    if (data === null) return;
    const canvas = document.createElement('canvas');
    canvas.id = 'k3-overlay-geometry';
    canvas.width = width;
    canvas.height = height;
    const r = host.getBoundingClientRect();
    canvas.style.cssText = `position:fixed;left:${String(r.left)}px;top:${String(r.top)}px;width:${String(r.width)}px;height:${String(r.height)}px;pointer-events:none;z-index:2147483646`;
    const binary = atob(data);
    const bytes = new Uint8ClampedArray(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    canvas.getContext('2d')?.putImageData(new ImageData(bytes, width, height), 0, 0);
    document.body.append(canvas);
  },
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
      : {
          width: f.width,
          height: f.height,
          data: base64(f.bytes),
          premises: f.premises,
          transfer: f.transfer ?? null,
          geometry: f.geometry ?? null,
          sheet: f.sheet ?? null,
          calls: f.calls ?? null,
        };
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
  /** The selection since `clearSelection`, or the next one; null once `ms` pass without one. */
  selected: (ms: number) =>
    selection !== null
      ? Promise.resolve(selection)
      : new Promise<{ id: string; gen: number } | null>((resolve) => {
          const timer = setTimeout(() => {
            resolve(null);
          }, ms);
          hearing.push((picked) => {
            clearTimeout(timer);
            resolve(picked);
          });
        }),
  /** b3s: what a move's trial reads on both sides of its input — the `show`s and motion records past the two counts given. */
  trial: (show: number, draw: number) => ({
    gen: window.__budgetGen,
    kind: current?.kind ?? null,
    camera: camera(),
    drawn: element()?.dataset['drawnGeneration'] ?? null,
    inputs: starts.downs + starts.ups + starts.cancels,
    shown: shows.length,
    shows: shows.slice(show),
    motions: (window.__budgetMotions ?? []).filter((r) => r.seq > draw),
    draw: window.__budgetMotions?.at(-1)?.seq ?? 0,
  }),
  /** b3s S9: plants a clock or a lie on the `mover` arm, from its next view on. */
  plantMove: (name: MoverPlant | null) => {
    const target = adapter as Adapter;
    if (target.plant === undefined) throw new Error(`arm ${arm}: no planted move`);
    target.plant(name);
  },
  /** b3s S3: keep every graph draw's composite from here (`on`), or stop; either way the reel starts empty. */
  reel: (on: boolean) => {
    reeling = on;
    reeled.clear();
  },
  /** b3s S3: the composite of one kept draw. */
  reelFrame: (seq: number) => {
    const f = reeled.get(seq);
    return f === undefined ? null : { width: f.width, height: f.height, data: base64(f.bytes) };
  },
  /** b3s S3: the shown view drawn once more, its picture unchanged. */
  redraw: () => {
    (adapter as Adapter).highlight?.(null);
  },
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
    if (control.secondLate > 0) {
      window.__budgetDrawBusyOnce = control.secondLate;
      window.__budgetDrawBusySkip = 1;
    }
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
    /** Each camera revision's owning leg, by index (b2r R2: a final whose leg's last revision never presented). */
    revisionLegs: revisions.map((r) => r.leg),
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
