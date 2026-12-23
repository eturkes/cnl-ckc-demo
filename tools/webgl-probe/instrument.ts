import type { Image } from './oracle.ts';

export type Fault =
  | ''
  | 'no-webgl2'
  | 'link'
  | 'samples-query'
  | 'samples-read'
  | 'size'
  | 'incomplete'
  | 'oom'
  | 'first-pass'
  | 'frame'
  | 'throw-2d'
  | 'double'
  | 'missing-labels'
  | 'silent-fallback';
export type Census = ReturnType<ReturnType<typeof install>['census']>;

// Serialized into addInitScript: this function has no runtime imports.
export function install() {
  type GL = WebGL2RenderingContext;
  const getContext = Reflect.get(HTMLCanvasElement.prototype, 'getContext');
  const request = window.requestAnimationFrame.bind(window);
  const cancel = window.cancelAnimationFrame.bind(window);
  const originalGet = new Map<string, (...args: never[]) => unknown>();
  const held = new Map<number, FrameRequestCallback>();
  const pending = new Set<number>();
  const gls = new Map<HTMLCanvasElement, GL>();
  const twos = new Map<HTMLCanvasElement, CanvasRenderingContext2D>();
  const requests = new Map<HTMLCanvasElement, object | undefined>();
  const timers = new Set<number>();
  const observers = new Map<object, Set<Element>>();
  const listeners: {
    target: EventTarget;
    type: string;
    listener: EventListenerOrEventListenerObject;
    capture: boolean;
    signal: AbortSignal | undefined;
  }[] = [];
  const captureOf = (o: boolean | EventListenerOptions | undefined): boolean =>
    typeof o === 'boolean' ? o : (o?.capture ?? false);
  const nativeAdd = Reflect.get(EventTarget.prototype, 'addEventListener');
  const nativeRemove = Reflect.get(EventTarget.prototype, 'removeEventListener');
  const observed = (t: EventTarget): boolean =>
    t === window ||
    t === document.documentElement ||
    t instanceof HTMLCanvasElement ||
    t instanceof MediaQueryList;
  EventTarget.prototype.addEventListener = function (this: EventTarget, type, listener, options) {
    if (
      listener &&
      observed(this) &&
      !listeners.some(
        (l) =>
          l.target === this &&
          l.type === type &&
          l.listener === listener &&
          l.capture === captureOf(options),
      )
    )
      listeners.push({
        target: this,
        type,
        listener,
        capture: captureOf(options),
        signal: typeof options === 'object' ? options.signal : undefined,
      });
    nativeAdd.call(this, type, listener, options);
  };
  EventTarget.prototype.removeEventListener = function (
    this: EventTarget,
    type,
    listener,
    options,
  ) {
    const ix = listeners.findIndex(
      (l) =>
        l.target === this &&
        l.type === type &&
        l.listener === listener &&
        l.capture === captureOf(options),
    );
    if (ix !== -1) listeners.splice(ix, 1);
    nativeRemove.call(this, type, listener, options);
  };
  window.ResizeObserver = class extends ResizeObserver {
    override observe(target: Element, options?: ResizeObserverOptions) {
      const targets = observers.get(this) ?? new Set<Element>();
      targets.add(target);
      observers.set(this, targets);
      super.observe(target, options);
    }
    override unobserve(target: Element) {
      observers.get(this)?.delete(target);
      super.unobserve(target);
    }
    override disconnect() {
      observers.delete(this);
      super.disconnect();
    }
  };
  window.MutationObserver = class extends MutationObserver {
    override observe(target: Node, options?: MutationObserverInit) {
      if (target instanceof Element) {
        const targets = observers.get(this) ?? new Set<Element>();
        targets.add(target);
        observers.set(this, targets);
      }
      super.observe(target, options);
    }
    override disconnect() {
      observers.delete(this);
      super.disconnect();
    }
  };
  const timeout = window.setTimeout.bind(window);
  const clear = window.clearTimeout.bind(window);
  let deferDeadline = false;
  function trackedTimeout(cb: TimerHandler, ms?: number, ...args: unknown[]): number {
    if (typeof cb !== 'function') return timeout(cb, ms, ...args);
    const id = timeout(
      () => {
        timers.delete(id);
        Reflect.apply(cb, window, args);
      },
      deferDeadline && ms !== undefined && ms >= 2800 && ms <= 3100 ? ms + 2000 : ms,
    );
    timers.add(id);
    return id;
  }
  Object.defineProperty(window, 'setTimeout', {
    configurable: true,
    writable: true,
    value: trackedTimeout,
  });
  Object.defineProperty(window, 'clearTimeout', {
    configurable: true,
    writable: true,
    value(id?: number) {
      if (id !== undefined) timers.delete(id);
      clear(id);
    },
  });
  let faults = new Set<Fault>();
  let pause = false;
  let compact = false;
  const text: { op: string; label: string; x: number; y: number; alpha: number }[] = [];
  const wall = performance.now.bind(performance);
  let now: number | undefined;
  Object.defineProperty(performance, 'now', { value: () => now ?? wall() });
  let frameId = 0;
  let frameSerial = 0;
  let checks = 0;
  let injectError = false;
  let activeHost: HTMLElement | null = null;
  let capturePixels = true;
  let erase: { x: number; y: number; w: number; h: number; colour: readonly number[] } | null =
    null;
  const faultHits = new Map<string, number>();
  const hit = (f: string): void => {
    faultHits.set(f, (faultHits.get(f) ?? 0) + 1);
  };
  const interest = (c: HTMLCanvasElement): boolean =>
    activeHost?.contains(c) === true ||
    c.parentElement?.hasAttribute('data-network-canvas') === true;
  const witness = (c: HTMLCanvasElement) => ({
    drawn: c.dataset['drawnGeneration'] ?? null,
    view: c.dataset['viewGeneration'] ?? null,
    route: c.dataset['geometry'] ?? null,
    reason: c.dataset['geometryReason'] ?? null,
    visibility: c.style.visibility,
  });
  const glAttrs = {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
    desynchronized: false,
  };
  const census = (host: HTMLElement) =>
    [...host.querySelectorAll('canvas')].map((c) => {
      const attrs = gls.get(c)?.getContextAttributes();
      const style = getComputedStyle(c);
      const rect = c.getBoundingClientRect();
      return {
        type: gls.has(c) ? 'webgl2' : twos.has(c) ? '2d' : 'unknown',
        ...witness(c),
        width: c.width,
        height: c.height,
        rect: [rect.x, rect.y, rect.width, rect.height],
        style: {
          position: style.position,
          inset: style.inset,
          display: style.display,
          pointerEvents: style.pointerEvents,
          touchAction: style.touchAction,
          zIndex: style.zIndex,
          visibility: style.visibility,
          width: c.style.width,
          height: c.style.height,
        },
        requested: requests.get(c) ?? null,
        glAttrsOK:
          attrs != null && Object.entries(glAttrs).every(([k, v]) => Reflect.get(attrs, k) === v),
        alpha2d: twos.get(c)?.getContextAttributes().alpha ?? null,
        desynchronized2d: twos.get(c)?.getContextAttributes().desynchronized ?? null,
      };
    });
  type Mark = {
    name: string;
    type: 'gl' | '2d' | 'canvas';
    frame: number;
    seen: ReturnType<typeof witness>;
    n?: number | undefined;
  };
  const history: Mark[] = [];
  const mark = (c: HTMLCanvasElement, type: Mark['type'], name: string, n?: number): void => {
    if (name === 'getContext' || interest(c))
      history.push({ name, type, frame: frameId, seen: witness(c), n });
  };
  const frameGL = new Set<GL>();
  const frame2D = new Set<CanvasRenderingContext2D>();
  const nextImage = new Map<HTMLCanvasElement, { frame: number; image: Image }>();
  const notices = new Map<
    HTMLCanvasElement,
    { lost: Event[]; restored: Event[]; times: number[] }
  >();
  const glCall = <T>(name: string, gl: GL, args: unknown[]): T => {
    const native = originalGet.get(name);
    if (!native) throw new Error('observer missing native ' + name);
    return Reflect.apply(native, gl, args) as T;
  };
  function copyG(gl: GL): Image {
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    const source = new Uint8Array(width * height * 4);
    const prior = glCall<WebGLFramebuffer | null>('getParameter', gl, [
      gl.READ_FRAMEBUFFER_BINDING,
    ]);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, prior);
    const data = new Uint8Array(source.length);
    for (let y = 0; y < height; y++)
      data.set(source.subarray(y * width * 4, (y + 1) * width * 4), (height - 1 - y) * width * 4);
    return { width, height, data };
  }
  const capture = (): void => {
    for (const gl of frameGL) {
      const c = gl.canvas;
      if (
        !(c instanceof HTMLCanvasElement) ||
        !capturePixels ||
        gl.isContextLost() ||
        !c.isConnected ||
        c.style.visibility === 'hidden'
      )
        continue;
      if (erase) {
        // Erase an isolated primitive's device rectangle on the actual default framebuffer.
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(erase.x, gl.drawingBufferHeight - erase.y - erase.h, erase.w, erase.h);
        const [r = 0, g = 0, b = 0, a = 255] = erase.colour;
        gl.clearColor(r / 255, g / 255, b / 255, a / 255);
        glCall('clear', gl, [gl.COLOR_BUFFER_BIT]);
        gl.disable(gl.SCISSOR_TEST);
        hit('erase');
      }
      nextImage.set(c, { frame: frameId, image: copyG(gl) });
    }
    for (const c of frame2D) {
      if (!capturePixels || !c.canvas.isConnected || c.canvas.width === 0 || c.canvas.height === 0)
        continue;
      const image = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
      nextImage.set(c.canvas, { frame: frameId, image });
      if (faults.has('silent-fallback') && c.canvas.dataset['geometry'] === '2d') {
        delete c.canvas.dataset['geometry'];
        delete c.canvas.dataset['geometryReason'];
        hit('silent-fallback');
      }
    }
  };
  function execute(cb: FrameRequestCallback, time: number): void {
    frameId = ++frameSerial;
    frameGL.clear();
    frame2D.clear();
    try {
      cb(time);
    } finally {
      try {
        capture();
      } finally {
        frameId = 0;
      }
    }
  }
  let serial = 0;
  const scheduled = new Map<number, number>();
  const schedule = (id: number, cb: FrameRequestCallback): void => {
    scheduled.set(
      id,
      request((t) => {
        scheduled.delete(id);
        if (pause) {
          held.set(id, cb);
          return;
        }
        pending.delete(id);
        execute(cb, t);
      }),
    );
  };
  window.requestAnimationFrame = (cb) => {
    const id = ++serial;
    pending.add(id);
    if (pause) held.set(id, cb);
    else schedule(id, cb);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    const native = scheduled.get(id);
    if (native !== undefined) cancel(native);
    scheduled.delete(id);
    pending.delete(id);
    held.delete(id);
  };
  type Kind = 'width' | 'height';
  for (const name of ['width', 'height'] satisfies Kind[]) {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, name);
    if (!descriptor?.set) throw new Error('platform setter missing: ' + name);
    const set = Reflect.get(descriptor, 'set') as (n: number) => void;
    Object.defineProperty(HTMLCanvasElement.prototype, name, {
      ...descriptor,
      set(this: HTMLCanvasElement, n: number) {
        mark(this, 'canvas', name, n);
        set.call(this, n);
      },
    });
  }
  HTMLCanvasElement.prototype.getContext = function (
    this: HTMLCanvasElement,
    kind: string,
    attributes?: object,
  ) {
    if (kind === 'webgl2') {
      mark(this, 'gl', 'getContext');
      if (faults.has('no-webgl2') || faults.has('double') || faults.has('silent-fallback')) {
        hit('no-webgl2');
        return null;
      }
    }
    const ctx = Reflect.apply(getContext, this, [kind, attributes]);
    if (ctx instanceof WebGL2RenderingContext && !gls.has(this)) {
      gls.set(this, ctx);
      const notice = { lost: [] as Event[], restored: [] as Event[], times: [] as number[] };
      notices.set(this, notice);
      // Native listener: the lane must not count itself as an adapter resource.
      nativeAdd.call(this, 'webglcontextlost', (e) => {
        notice.lost.push(e);
        notice.times.push(performance.now());
      });
      nativeAdd.call(this, 'webglcontextrestored', (e) => {
        notice.restored.push(e);
      });
    }
    if (ctx instanceof CanvasRenderingContext2D) twos.set(this, ctx);
    if (ctx) requests.set(this, attributes);
    return ctx;
  } as typeof getContext;
  const writesGL = [
    'clear',
    'clearBufferfv',
    'drawArrays',
    'drawArraysInstanced',
    'drawElements',
    'drawElementsInstanced',
    'blitFramebuffer',
  ] as const;
  const allocation = [
    'createProgram',
    'createShader',
    'renderbufferStorageMultisample',
    'texStorage2D',
    'texImage2D',
    'createFramebuffer',
    'getInternalformatParameter',
    'getRenderbufferParameter',
    'checkFramebufferStatus',
    'getProgramParameter',
    'getShaderParameter',
    'getParameter',
    'getError',
    'createBuffer',
    'createTexture',
    'createRenderbuffer',
    'createVertexArray',
  ] as const;
  const dispose = [
    'deleteProgram',
    'deleteShader',
    'deleteFramebuffer',
    'deleteTexture',
    'deleteBuffer',
    'deleteRenderbuffer',
    'deleteVertexArray',
  ] as const;
  const deleted = new Set<object>();
  const lossMethods = new WeakSet<object>();
  const getExtension = Reflect.get(WebGL2RenderingContext.prototype, 'getExtension') as (
    name: string,
  ) => unknown;
  WebGL2RenderingContext.prototype.getExtension = function (this: GL, name: string) {
    const value = Reflect.apply(getExtension, this, [name]) as WEBGL_lose_context | null;
    if (name !== 'WEBGL_lose_context' || value === null || lossMethods.has(value)) return value;
    lossMethods.add(value);
    const lose = value.loseContext.bind(value);
    const c = this.canvas;
    value.loseContext = () => {
      if (c instanceof HTMLCanvasElement && gls.has(c)) {
        hit(
          listeners.some((l) => l.target === c && l.type === 'webglcontextlost')
            ? 'loss-listener-attached'
            : 'released-context',
        );
      }
      lose();
    };
    return value;
  } as typeof WebGL2RenderingContext.prototype.getExtension;
  const created = new Set<object>();
  for (const name of [...writesGL, ...allocation, ...dispose, 'enable', 'disable']) {
    const native = Reflect.get(WebGL2RenderingContext.prototype, name) as
      ((...args: never[]) => unknown) | undefined;
    if (!native) throw new Error('platform WebGL method missing: ' + name);
    originalGet.set(name, native);
    Object.defineProperty(WebGL2RenderingContext.prototype, name, {
      configurable: true,
      writable: true,
      value(this: GL, ...args: unknown[]) {
        const c = this.canvas;
        if (!(c instanceof HTMLCanvasElement) || gls.get(c) !== this)
          return Reflect.apply(native, this, args) as unknown;
        mark(c, 'gl', name, typeof args[0] === 'number' ? args[0] : undefined);
        if (name === 'getProgramParameter' && args[1] === this.LINK_STATUS && faults.has('link')) {
          hit('link');
          return false;
        }
        if (
          name === 'getInternalformatParameter' &&
          args[0] === this.RENDERBUFFER &&
          args[1] === this.RGBA8 &&
          args[2] === this.SAMPLES &&
          faults.has('samples-query')
        ) {
          hit('samples-query');
          return new Int32Array([2]);
        }
        if (
          name === 'getRenderbufferParameter' &&
          args[1] === this.RENDERBUFFER_SAMPLES &&
          faults.has('samples-read')
        ) {
          hit('samples-read');
          return 2;
        }
        if (
          name === 'getParameter' &&
          [this.MAX_RENDERBUFFER_SIZE, this.MAX_TEXTURE_SIZE].some((v) => v === args[0]) &&
          faults.has('size')
        ) {
          hit('size');
          return 16;
        }
        if (name === 'checkFramebufferStatus') {
          if (faults.has('incomplete')) {
            hit('incomplete');
            return this.FRAMEBUFFER_INCOMPLETE_ATTACHMENT;
          }
          checks++;
        }
        if (name === 'getError' && injectError) {
          injectError = false;
          if (faults.has('oom')) {
            hit('oom');
            return this.OUT_OF_MEMORY;
          }
          hit('first-pass');
          return this.INVALID_OPERATION;
        }
        if (name === 'renderbufferStorageMultisample' && faults.has('oom')) injectError = true;
        if ((writesGL as readonly string[]).includes(name)) {
          if (faults.has('frame')) {
            hit('frame');
            throw new Error('webgl:check planted a later WebGL draw failure');
          }
          frameGL.add(this);
          if (checks > 0 && faults.has('first-pass')) injectError = true;
        }
        if (name.startsWith('delete') && typeof args[0] === 'object' && args[0] !== null) {
          if (deleted.has(args[0])) hit('repeat-delete');
          if (this.isContextLost()) hit('delete-lost');
          deleted.add(args[0]);
        }
        const result = Reflect.apply(native, this, args) as unknown;
        if (name.startsWith('create') && typeof result === 'object' && result !== null)
          created.add(result);
        return result;
      },
    });
  }
  const write2d = [
    'fillRect',
    'clearRect',
    'fillText',
    'strokeText',
    'fill',
    'stroke',
    'arc',
    'setTransform',
  ] as const;
  for (const name of write2d) {
    const native = Reflect.get(CanvasRenderingContext2D.prototype, name);
    Object.defineProperty(CanvasRenderingContext2D.prototype, name, {
      configurable: true,
      writable: true,
      value(this: CanvasRenderingContext2D, ...args: unknown[]) {
        if (twos.get(this.canvas) === this) {
          // At the capacity boundary, retain the draw, not a mark per piece.
          if (!compact || (name !== 'arc' && name !== 'fill' && name !== 'stroke'))
            mark(this.canvas, '2d', name);
          if (now !== undefined && (name === 'strokeText' || name === 'fillText')) {
            const p = this.getTransform().transformPoint({
              x: Number(args[1]),
              y: Number(args[2]),
            });
            text.push({
              op: name,
              label: String(args[0]),
              x: p.x / devicePixelRatio,
              y: p.y / devicePixelRatio,
              alpha: this.globalAlpha,
            });
          }
          if (name !== 'setTransform' && name !== 'arc') frame2D.add(this);
          if (
            (name === 'fillRect' || name === 'clearRect') &&
            (faults.has('throw-2d') || faults.has('double'))
          ) {
            hit('throw-2d');
            throw new Error('webgl:check planted a 2D draw failure');
          }
          if ((name === 'fillText' || name === 'strokeText') && faults.has('missing-labels')) {
            hit('missing-labels');
            return;
          }
        }
        Reflect.apply(native, this, args);
      },
    });
  }
  return {
    census,
    history,
    notices,
    gls,
    nextImage,
    faultHits,
    host(h: HTMLElement) {
      activeHost = h;
    },
    setFault(...values: Fault[]) {
      faults = new Set(values);
      injectError = false;
    },
    capturePixels(on: boolean) {
      capturePixels = on;
    },
    deferDeadline(on: boolean) {
      deferDeadline = on;
    },
    erase(value: typeof erase) {
      erase = value;
    },
    resourceCounts(host: HTMLElement) {
      return {
        timers: timers.size,
        frames: pending.size,
        canvasListeners: listeners.filter(
          (l) =>
            !l.signal?.aborted &&
            l.target instanceof HTMLCanvasElement &&
            (gls.has(l.target) || twos.has(l.target)),
        ).length,
        activeCanvasListeners: listeners
          .filter(
            (l) =>
              !l.signal?.aborted &&
              l.target instanceof HTMLCanvasElement &&
              (gls.has(l.target) || twos.has(l.target)),
          )
          .map((l) => l.type),
        globalListeners: listeners.filter(
          (l) => l.target instanceof MediaQueryList || l.target === window,
        ).length,
        observers: [...observers.values()].filter(
          (targets) => targets.has(host) || targets.has(document.documentElement),
        ).length,
        glObjects: [...created].filter((o) => !deleted.has(o)).length,
        releases: faultHits.get('released-context') ?? 0,
        duplicateDeletes: faultHits.get('repeat-delete') ?? 0,
        lostDeletes: faultHits.get('delete-lost') ?? 0,
      };
    },
    wall,
    text,
    clock(time: number, dense = false) {
      pause = true;
      now = time;
      compact = dense;
    },
    // One turn only. A request from inside the callback belongs to the next turn.
    step(time: number) {
      text.length = 0;
      const due = [...held.keys()];
      for (const id of due) {
        const cb = held.get(id);
        if (!cb) continue;
        held.delete(id);
        pending.delete(id);
        execute(cb, time);
      }
      return { count: due.length, frame: frameSerial, pending: pending.size };
    },
    pause(value: boolean) {
      pause = value;
      if (!value)
        for (const [id, cb] of held) {
          held.delete(id);
          schedule(id, cb);
        }
    },
    async tick(n = 2) {
      for (let i = 0; i < n; i++)
        await new Promise<void>((resolve) =>
          request(() => {
            resolve();
          }),
        );
    },
  };
}

declare global {
  interface Window {
    webglInstrument: ReturnType<typeof install>;
  }
}
