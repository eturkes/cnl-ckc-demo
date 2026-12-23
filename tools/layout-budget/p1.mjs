// P1, the budget page's draw detector (`.agent/contracts/g4.md` `## Budgets (g4c)` P1, g4i W4).
// `context.addInitScript(P1)` serializes the function, so it reads nothing outside its own body.

/**
 * Wraps rAF and the drawing calls of every canvas: a callback is a graph draw when the graph host
 * holds a canvas at its end and EVERY canvas it holds then drew in it — a Canvas 2D context = the
 * labels, a WebGL one = the geometry — and marks `budget:draw:<seq>:<gen>`; the period tick alone
 * marks generation -1. A canvas that drew and left, or its undrawn replacement, earns nothing (k3u
 * P9). `__budgetPremises()` names each per-run premise of g4i W4 the live page breaks.
 * Beside each graph draw's mark it keeps the move's record (b3s S1): the adapter's own (`__budgetMotion`), copied as
 * the callback leaves it, with the callback's rAF time; `__budgetFinished(gen, ms)` answers the `seq` of a generation's
 * first finished draw, null once `ms` pass without one.
 */
export const P1 = () => {
  let seq = 0;
  /** The graph canvases the callback drew on, and whether it drew the period tick. */
  const drawn = /** @type {Set<unknown>} */ (new Set());
  let tick = false;
  let transferred = false;
  const w =
    /** @type {Window & { __budgetDrawMs: number[], __budgetDrawBusy: number, __budgetDrawBusySkip?: number, __budgetBusyApplied: [number, number, boolean][], __budgetDrawLayers: [number, string][], __budgetPremises: () => string[], __budgetMotion?: () => import('./move.mjs').Motion | null, __budgetMotions: import('./move.mjs').MotionRecord[], __budgetFinished: (gen: number, ms: number) => Promise<number | null>, __budgetMotionPremise: () => string | null }} */ (
      /** @type {unknown} */ (window)
    );
  w.__budgetDrawMs = [];
  w.__budgetDrawBusy = 0;
  w.__budgetBusyApplied = [];
  w.__budgetDrawLayers = [];
  w.__budgetMotions = [];
  /** Per generation, the `seq` of its first finished draw, and who waits for it. */
  /** @type {Map<number, number>} */
  const finished = new Map();
  /** @type {Map<number, ((seq: number) => void)[]>} */
  const waiting = new Map();
  w.__budgetFinished = (gen, ms) =>
    new Promise((resolve) => {
      const seen = finished.get(gen);
      if (seen !== undefined) {
        resolve(seen);
        return;
      }
      // The first of the two answers.
      setTimeout(() => {
        resolve(null);
      }, ms);
      waiting.set(gen, [...(waiting.get(gen) ?? []), resolve]);
    });
  // b3s S8: B3 and B4 time a move the page's preference allows from open to end; equal reads at both ends miss a flip.
  const preference = window.matchMedia?.('(prefers-reduced-motion: no-preference)');
  let flipped = false;
  preference?.addEventListener('change', () => {
    flipped = true;
  });
  w.__budgetMotionPremise = () =>
    preference?.matches === true && !flipped ? null : 'motion preference';
  // Each canvas's place, found once (scientist-2 r4 D2: no DOM search per frame). Only a canvas in
  // the graph host is the graph; the period tick is calibration and stamps generation -1, so it
  // can never satisfy a budget's endpoint; any other canvas (offscreen, texture) counts as nothing.
  /** @type {WeakMap<object, 'graph' | 'tick' | null>} */
  let places = new WeakMap();
  // A place holds until an element moves or an id changes (g4i W4: a layer whose canvas left the host
  // leaves the gate). Each read takes the pending records, so a move in the callback that draws
  // counts at once; a text update keeps the cache.
  /** @param {MutationRecord[]} records */
  const moved = (records) => {
    if (
      records.some(
        (r) =>
          r.type === 'attributes' ||
          [...r.addedNodes, ...r.removedNodes].some((n) => n instanceof Element),
      )
    )
      places = new WeakMap();
  };
  const moves = new MutationObserver(moved);
  moves.observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['id'],
  });
  /** @param {unknown} canvas @returns {'graph' | 'tick' | null} */
  const placeOf = (canvas) => {
    if (!(canvas instanceof HTMLCanvasElement) || !canvas.isConnected) return null;
    moved(moves.takeRecords());
    let place = places.get(canvas);
    if (place === undefined) {
      place = canvas.closest('#canvas') !== null ? 'graph' : canvas.id === 'tick' ? 'tick' : null;
      places.set(canvas, place);
    }
    return place;
  };
  /** Every canvas context the page created, with its layer. */
  /** @type {{ canvas: HTMLCanvasElement, layer: 'labels' | 'geometry', context: unknown }[]} */
  const contexts = [];
  const canvasProto = /** @type {Record<string, (...args: unknown[]) => unknown>} */ (
    /** @type {unknown} */ (HTMLCanvasElement.prototype)
  );
  const getContext = /** @type {(...args: unknown[]) => unknown} */ (canvasProto.getContext);
  /** @param {unknown} ctor @param {unknown} value */
  const is = (ctor, value) => typeof ctor === 'function' && value instanceof ctor;
  canvasProto.getContext = function (/** @type {unknown[]} */ ...args) {
    const context = getContext.apply(this, args);
    // The returned context decides the layer, whatever name asked for it (`experimental-webgl` too).
    const layer = is(window.CanvasRenderingContext2D, context)
      ? 'labels'
      : is(window.WebGLRenderingContext, context) || is(window.WebGL2RenderingContext, context)
        ? 'geometry'
        : null;
    if (layer !== null && !contexts.some((c) => c.context === context))
      contexts.push({
        canvas: /** @type {HTMLCanvasElement} */ (/** @type {unknown} */ (this)),
        layer,
        context,
      });
    return context;
  };
  const transfer = /** @type {(...args: unknown[]) => unknown} */ (
    canvasProto.transferControlToOffscreen
  );
  canvasProto.transferControlToOffscreen = function () {
    transferred = true;
    return transfer.call(this);
  };
  /** @param {unknown} self */
  const note = (self) => {
    const { canvas } = /** @type {{ canvas?: unknown }} */ (self);
    const place = placeOf(canvas);
    if (place === 'graph') drawn.add(canvas);
    else if (place === 'tick') tick = true;
  };
  /** @param {unknown} ctor @param {string[]} names */
  const wrap = (ctor, names) => {
    if (typeof ctor !== 'function') return;
    const proto = /** @type {Record<string, unknown>} */ (
      /** @type {{ prototype: unknown }} */ (ctor).prototype
    );
    for (const name of names) {
      const original = proto[name];
      if (typeof original !== 'function') continue;
      proto[name] = function (/** @type {unknown[]} */ ...args) {
        note(this);
        return /** @type {(...a: unknown[]) => unknown} */ (original).apply(this, args);
      };
    }
  };
  wrap(window.CanvasRenderingContext2D, ['fillRect', 'clearRect', 'fillText']);
  const glDraws = [
    'clear',
    'drawArrays',
    'drawElements',
    'drawArraysInstanced',
    'drawElementsInstanced',
  ];
  wrap(window.WebGLRenderingContext, glDraws);
  wrap(window.WebGL2RenderingContext, glDraws);
  // g4i W4: neither canvas may present on a path of its own — read back from the live page.
  w.__budgetPremises = () => {
    const unmet = [];
    if (transferred) unmet.push('a canvas was transferred offscreen');
    const graph = contexts.filter((c) => placeOf(c.canvas) === 'graph');
    for (const { layer, context } of graph) {
      const attributes =
        /** @type {{ getContextAttributes?: () => { desynchronized?: boolean, preserveDrawingBuffer?: boolean } | null }} */ (
          context
        ).getContextAttributes?.() ?? null;
      if (attributes?.desynchronized === true) unmet.push(`the ${layer} canvas is desynchronized`);
      if (layer === 'geometry' && attributes?.preserveDrawingBuffer === true)
        unmet.push('the geometry canvas preserves its drawing buffer');
    }
    // g4dg: the shipped adapter's witness — a run times or grades the route it names, never a silent fallback;
    // its forced Canvas 2D route (the 2D reference arms) keeps the premise.
    for (const canvas of new Set(graph.map((c) => c.canvas))) {
      const reason = canvas.dataset['geometryReason'];
      if (canvas.dataset['geometry'] === '2d' && reason !== 'forced')
        unmet.push(`the network fell back to Canvas 2D (${reason ?? 'no reason'})`);
    }
    const geometry = graph.filter((c) => c.layer === 'geometry').map((c) => c.canvas);
    const labels = graph.filter((c) => c.layer === 'labels').map((c) => c.canvas);
    if (geometry.length > 0) {
      // A layer drawn at a lower resolution than its box would buy time with fewer pixels — a lone
      // geometry canvas too, whose labels ride inside it (k3s: one surface).
      for (const { canvas, layer } of graph) {
        const w = Math.round(canvas.clientWidth * devicePixelRatio);
        const h = Math.round(canvas.clientHeight * devicePixelRatio);
        if (canvas.width !== w || canvas.height !== h)
          unmet.push(
            `the ${layer} canvas backs ${String(canvas.width)}×${String(canvas.height)} for ${String(w)}×${String(h)} device px`,
          );
      }
    }
    if (geometry.length > 0 && labels.length > 0) {
      for (const canvas of [...geometry, ...labels])
        if (getComputedStyle(canvas).zIndex !== 'auto')
          unmet.push(
            `a ${geometry.includes(canvas) ? 'geometry' : 'labels'} canvas sets a z-index`,
          );
      const parent = geometry[0]?.parentElement ?? null;
      if ([...geometry, ...labels].some((canvas) => canvas.parentElement !== parent))
        unmet.push('the layers are not sibling canvases');
      // Siblings without a z-index paint in document order: each label canvas must follow every
      // geometry canvas.
      else if (
        labels.some((l) =>
          geometry.some(
            (g) => (l.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
          ),
        )
      )
        unmet.push('the label canvas sits below the geometry canvas');
    }
    return unmet;
  };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) =>
    raf((time) => {
      drawn.clear();
      tick = false;
      const begun = performance.now();
      callback(time);
      // The host's canvases at the callback's end, off the context registry.
      const live = contexts.filter((c) => placeOf(c.canvas) === 'graph');
      const graph = live.length > 0 && live.every((c) => drawn.has(c.canvas));
      if (!graph && !tick) return;
      const at = ++seq;
      // The page records the draw first: the once-only span lands on the first draw the open leg
      // OWNS, never on an identical redraw before recognition (scientist-2 r5 E5b) — or, past
      // `__budgetDrawBusySkip` owned draws, on a later one (b2r R3: the second-draw span).
      const owned = graph && w.__budgetOnDraw?.(at) === true;
      let once = 0;
      if (owned && w.__budgetDrawBusyOnce > 0) {
        if ((w.__budgetDrawBusySkip ?? 0) > 0)
          w.__budgetDrawBusySkip = (w.__budgetDrawBusySkip ?? 0) - 1;
        else {
          once = w.__budgetDrawBusyOnce;
          w.__budgetDrawBusyOnce = 0;
        }
      }
      const busy = w.__budgetDrawBusy + once;
      if (busy > 0) {
        const from = performance.now();
        const until = from + busy;
        while (performance.now() < until);
        // The binding witness: which draw took which span, and how long it really spun.
        w.__budgetBusyApplied.push([at, performance.now() - from, once > 0]);
      }
      if (graph) {
        w.__budgetDrawMs.push(performance.now() - begun);
        w.__budgetDrawLayers.push([at, [...new Set(live.map((c) => c.layer))].sort().join('+')]);
      }
      performance.mark(`budget:draw:${String(at)}:${String(graph ? w.__budgetGen : -1)}`);
      if (!graph) return;
      const gen = w.__budgetGen;
      const motion = w.__budgetMotion?.() ?? null;
      w.__budgetMotions.push({
        seq: at,
        gen,
        time,
        motion: motion === null ? null : { ...motion },
      });
      if (finished.has(gen) || motion?.finished === false) return;
      finished.set(gen, at);
      for (const heard of waiting.get(gen) ?? []) heard(at);
    });
};
