// P1, the budget page's draw detector (`.agent/contracts/g4.md` `## Budgets (g4c)` P1).
// `context.addInitScript(P1)` serializes the function, so it reads nothing outside its own body.

/** P1: wrap rAF + the two clearing calls; a callback that issued one is a graph draw. */
export const P1 = () => {
  let seq = 0;
  /** What the callback drew on: the graph, the period tick, or nothing counted. */
  let drew = /** @type {'graph' | 'tick' | null} */ (null);
  const w =
    /** @type {Window & { __budgetDrawMs: number[], __budgetDrawBusy: number, __budgetBusyApplied: [number, number, boolean][] }} */ (
      /** @type {unknown} */ (window)
    );
  w.__budgetDrawMs = [];
  w.__budgetDrawBusy = 0;
  w.__budgetBusyApplied = [];
  // Each canvas's role, found once (scientist-2 r4 D2: no DOM search per frame). Only a canvas in
  // the graph host is the graph; the period tick is calibration and stamps generation -1, so it
  // can never satisfy a budget's endpoint; any other canvas (offscreen, texture) counts as nothing.
  /** @type {WeakMap<object, 'graph' | 'tick' | null>} */
  const roles = new WeakMap();
  /** @param {unknown} canvas */
  const roleOf = (canvas) => {
    if (!(canvas instanceof HTMLCanvasElement) || !canvas.isConnected) return null;
    let role = roles.get(canvas);
    if (role === undefined) {
      role = canvas.closest('#canvas') !== null ? 'graph' : canvas.id === 'tick' ? 'tick' : null;
      roles.set(canvas, role);
    }
    return role;
  };
  const proto = /** @type {Record<string, (...args: unknown[]) => unknown>} */ (
    /** @type {unknown} */ (CanvasRenderingContext2D.prototype)
  );
  for (const name of ['fillRect', 'clearRect']) {
    const original = /** @type {(...args: unknown[]) => unknown} */ (proto[name]);
    proto[name] = function (/** @type {unknown[]} */ ...args) {
      const role = roleOf(/** @type {{ canvas?: unknown }} */ (this).canvas);
      if (role === 'graph' || (role === 'tick' && drew === null)) drew = role;
      return original.apply(this, args);
    };
  }
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) =>
    raf((time) => {
      drew = null;
      const begun = performance.now();
      callback(time);
      if (drew === null) return;
      const graph = drew === 'graph';
      const at = ++seq;
      // The page records the draw first: the once-only span lands on the first draw the open leg
      // OWNS, never on an identical redraw before recognition (scientist-2 r5 E5b).
      const owned = graph && w.__budgetOnDraw?.(at) === true;
      const once = owned ? w.__budgetDrawBusyOnce : 0;
      if (once > 0) w.__budgetDrawBusyOnce = 0;
      const busy = w.__budgetDrawBusy + once;
      if (busy > 0) {
        const from = performance.now();
        const until = from + busy;
        while (performance.now() < until);
        // The binding witness: which draw took which span, and how long it really spun.
        w.__budgetBusyApplied.push([at, performance.now() - from, once > 0]);
      }
      if (graph) w.__budgetDrawMs.push(performance.now() - begun);
      performance.mark(`budget:draw:${String(at)}:${String(graph ? w.__budgetGen : -1)}`);
    });
};
