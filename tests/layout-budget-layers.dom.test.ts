// @vitest-environment jsdom
// g4i W4 (`.agent/contracts/g4i.md`): P1 counts a graph draw only when every layer the host holds
// drew in one rAF callback, and names each per-run premise a page breaks. Fake contexts stand in for
// Chromium's: P1 wraps whatever prototypes the window carries.
import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { P1 } from '../tools/layout-budget/p1.mjs';
import { holds } from './support/property';

type Layer = 'geometry' | 'labels';
type Attrs = { desynchronized?: boolean; preserveDrawingBuffer?: boolean; lost?: boolean };
type Probe = Window & {
  __budgetGen: number;
  __budgetDrawLayers?: [number, string][];
  __budgetPremises?: () => string[];
};

const GEN = 7;
const GL_DRAWS = [
  'clear',
  'drawArrays',
  'drawElements',
  'drawArraysInstanced',
  'drawElementsInstanced',
] as const;
let queue: FrameRequestCallback[] = [];
const probe = () => window as unknown as Probe;

/** Installs fresh fake contexts, then P1 over them; `gl: false` = a window without WebGL. */
const setup = ({ gl = true } = {}) => {
  queue = [];
  performance.clearMarks();
  document.body.innerHTML = '<div id="canvas"></div><canvas id="tick"></canvas>';
  // Fresh classes per case: P1 wraps their prototypes once per install.
  class Context2D {
    constructor(
      readonly canvas: HTMLCanvasElement,
      readonly attrs: Attrs,
    ) {}
    fillRect() {}
    clearRect() {}
    fillText() {}
    getContextAttributes() {
      return { desynchronized: this.attrs.desynchronized === true };
    }
  }
  class ContextGL {
    constructor(
      readonly canvas: HTMLCanvasElement,
      readonly attrs: Attrs,
    ) {}
    clear() {}
    drawArrays() {}
    drawElements() {}
    getContextAttributes() {
      if (this.attrs.lost === true) return null;
      return {
        desynchronized: this.attrs.desynchronized === true,
        preserveDrawingBuffer: this.attrs.preserveDrawingBuffer === true,
      };
    }
  }
  // WebGL 1 has no instanced draws; P1 must not add them.
  class ContextGL2 extends ContextGL {
    drawArraysInstanced() {}
    drawElementsInstanced() {}
  }
  const made = new WeakMap<HTMLCanvasElement, unknown>();
  // jsdom's window and the test's global differ in places: P1 reads either.
  const fakes = {
    CanvasRenderingContext2D: Context2D,
    WebGLRenderingContext: ContextGL,
    WebGL2RenderingContext: ContextGL2,
    requestAnimationFrame: (callback: FrameRequestCallback) => queue.push(callback),
  };
  Object.assign(HTMLCanvasElement.prototype, {
    getContext(this: HTMLCanvasElement, kind: string, attrs: Attrs = {}) {
      if (!made.has(this))
        made.set(
          this,
          kind === 'bitmaprenderer'
            ? {}
            : kind === '2d'
              ? new Context2D(this, attrs)
              : kind === 'webgl'
                ? new ContextGL(this, attrs)
                : new ContextGL2(this, attrs),
        );
      return made.get(this);
    },
    transferControlToOffscreen: () => ({}),
  });
  if (!gl)
    Object.assign(fakes, { WebGLRenderingContext: undefined, WebGL2RenderingContext: undefined });
  Object.assign(window, fakes);
  Object.assign(globalThis, fakes);
  P1();
  probe().__budgetGen = GEN;
};
beforeEach(() => {
  setup();
});

/** Appends one canvas per layer to `parent` (the graph host by default), in order. */
const mount = (
  layers: readonly Layer[],
  attrs: Partial<Record<Layer, Attrs>> = {},
  parent: Element = document.getElementById('canvas') as HTMLElement,
) =>
  Object.fromEntries(
    layers.map((layer) => {
      const canvas = document.createElement('canvas');
      // jsdom lays nothing out: a 100 × 50 box, backed at the device pixel ratio.
      Object.defineProperties(canvas, { clientWidth: { value: 100 }, clientHeight: { value: 50 } });
      canvas.width = 100 * devicePixelRatio;
      canvas.height = 50 * devicePixelRatio;
      parent.append(canvas);
      return [
        layer,
        canvas.getContext(layer === 'labels' ? '2d' : 'webgl2', attrs[layer] ?? {}),
      ] as const;
    }),
  ) as Partial<Record<Layer, Record<string, () => void>>>;

/** Runs `draw` as one rAF callback through P1's wrapper. */
const frame = (draw: () => void) => {
  window.requestAnimationFrame(() => {
    draw();
  });
  const due = queue;
  queue = [];
  for (const callback of due) callback(0);
};
const marks = (gen: number) =>
  performance
    .getEntriesByType('mark')
    .filter((m) => new RegExp(`^budget:draw:\\d+:${String(gen)}$`, 'u').test(m.name)).length;
const tickContext = () =>
  (document.getElementById('tick') as HTMLCanvasElement).getContext('2d') as unknown as Record<
    string,
    () => void
  >;

describe('g4i P1 layer gate', () => {
  it('L1 a lone Canvas 2D graph canvas still counts each clearing callback', () => {
    const { labels } = mount(['labels']);
    frame(() => labels?.['clearRect']?.());
    expect(marks(GEN)).toBe(1);
  });

  it('L2 geometry + labels drawn in one callback count once, logging both layers', () => {
    for (const [i, call] of GL_DRAWS.entries()) {
      document.getElementById('canvas')?.replaceChildren();
      const { geometry, labels } = mount(['geometry', 'labels']);
      frame(() => {
        geometry?.[call]?.();
        labels?.['fillText']?.();
      });
      expect(marks(GEN), call).toBe(i + 1);
    }
    expect(probe().__budgetDrawLayers?.map(([, layers]) => layers)).toEqual(
      GL_DRAWS.map(() => 'geometry+labels'),
    );
  });

  it('L2 a WebGL 1 geometry context counts like WebGL 2', () => {
    const host = document.getElementById('canvas') as HTMLElement;
    const g = document.createElement('canvas');
    const l = document.createElement('canvas');
    host.append(g, l);
    const geometry = g.getContext('webgl') as unknown as Record<string, () => void>;
    const labels = l.getContext('2d') as unknown as Record<string, () => void>;
    frame(() => {
      geometry['drawArrays']?.();
      labels['clearRect']?.();
    });
    frame(() => labels['clearRect']?.());
    expect(marks(GEN)).toBe(1);
  });

  it('L3 one layer of two drawn alone is no graph draw', () => {
    const { geometry, labels } = mount(['geometry', 'labels']);
    frame(() => labels?.['fillText']?.());
    frame(() => labels?.['clearRect']?.());
    frame(() => geometry?.['clear']?.());
    expect(marks(GEN)).toBe(0);
    expect(marks(-1)).toBe(0);
  });

  it('L4 layers split across consecutive callbacks never count', () => {
    const { geometry, labels } = mount(['geometry', 'labels']);
    for (let i = 0; i < 3; i++) {
      frame(() => geometry?.['drawArraysInstanced']?.());
      frame(() => labels?.['clearRect']?.());
      frame(() => labels?.['fillText']?.());
      frame(() => geometry?.['clear']?.());
    }
    expect(marks(GEN)).toBe(0);
  });

  it('L5 the period tick marks generation -1, unless the whole graph drew too', () => {
    const { geometry, labels } = mount(['geometry', 'labels']);
    const tick = tickContext();
    frame(() => tick['fillRect']?.());
    frame(() => {
      tick['fillRect']?.();
      labels?.['fillText']?.();
    });
    expect(marks(-1)).toBe(2);
    frame(() => {
      tick['fillRect']?.();
      geometry?.['clear']?.();
      labels?.['fillText']?.();
    });
    expect(marks(-1)).toBe(2);
    expect(marks(GEN)).toBe(1);
  });

  it('L6 a canvas outside the host counts as nothing, and a removed layer leaves the gate', () => {
    const stray = mount(['geometry', 'labels'], {}, document.body);
    frame(() => {
      stray.geometry?.['clear']?.();
      stray.labels?.['clearRect']?.();
    });
    expect(marks(GEN) + marks(-1)).toBe(0);
    const { labels } = mount(['geometry', 'labels']);
    document.querySelector('#canvas canvas')?.remove();
    frame(() => labels?.['clearRect']?.());
    expect(marks(GEN)).toBe(1);
  });

  it('L2 an experimental-webgl context is a geometry layer like any WebGL one', () => {
    const host = document.getElementById('canvas') as HTMLElement;
    const g = document.createElement('canvas');
    const l = document.createElement('canvas');
    host.append(g, l);
    const geometry = g.getContext('experimental-webgl') as unknown as Record<string, () => void>;
    const labels = l.getContext('2d') as unknown as Record<string, () => void>;
    frame(() => labels['fillText']?.());
    expect(marks(GEN)).toBe(0);
    frame(() => {
      geometry['drawArrays']?.();
      labels['fillText']?.();
    });
    expect(marks(GEN)).toBe(1);
  });

  it('L2 the layer log is sorted whatever order the layers drew in', () => {
    const { geometry, labels } = mount(['geometry', 'labels']);
    frame(() => {
      labels?.['fillText']?.();
      geometry?.['clear']?.();
    });
    expect(probe().__budgetDrawLayers).toEqual([[1, 'geometry+labels']]);
  });

  it('k3u P9 the layer log is sorted whatever order the host made its canvases in', () => {
    const { geometry, labels } = mount(['labels', 'geometry']);
    frame(() => {
      geometry?.['clear']?.();
      labels?.['fillText']?.();
    });
    expect(probe().__budgetDrawLayers).toEqual([[1, 'geometry+labels']]);
  });

  it('L5 a tick-only callback adds no graph draw time or layer entry; logs start empty', () => {
    const p = probe() as Probe & { __budgetDrawMs: number[]; __budgetBusyApplied: unknown[] };
    expect([p.__budgetDrawMs, p.__budgetBusyApplied, p.__budgetDrawLayers]).toEqual([[], [], []]);
    const tick = tickContext();
    frame(() => tick['clearRect']?.());
    expect(marks(-1)).toBe(1);
    expect([p.__budgetDrawMs, p.__budgetDrawLayers]).toEqual([[], []]);
  });

  it('L6 a canvas removed from the host no longer draws for the graph', () => {
    const { geometry } = mount(['geometry']);
    frame(() => geometry?.['drawArrays']?.());
    document.querySelector('#canvas canvas')?.remove();
    frame(() => geometry?.['drawArrays']?.());
    expect(marks(GEN) + marks(-1)).toBe(1);
  });

  it('L8 a window without WebGL still counts its Canvas 2D graph draws', () => {
    setup({ gl: false });
    // A WebGL context the window has no constructor for is no layer, and classifying it never throws.
    document.getElementById('canvas')?.append(document.createElement('canvas'));
    (document.querySelector('#canvas canvas') as HTMLCanvasElement).getContext('webgl2');
    const { labels } = mount(['labels']);
    frame(() => labels?.['fillText']?.());
    expect(marks(GEN)).toBe(1);
  });

  it('L2 a context that is neither 2D nor WebGL is no layer', () => {
    const { labels } = mount(['labels']);
    const other = document.createElement('canvas');
    document.getElementById('canvas')?.append(other);
    other.getContext('bitmaprenderer');
    frame(() => labels?.['fillText']?.());
    expect(marks(GEN)).toBe(1);
  });

  it('L2 wrapping adds no draw method a context lacks (WebGL 1 has no instanced draws)', () => {
    const canvas = document.createElement('canvas');
    document.getElementById('canvas')?.append(canvas);
    const gl1 = canvas.getContext('webgl') as unknown as object;
    expect(['drawArraysInstanced', 'drawElementsInstanced'].filter((name) => name in gl1)).toEqual(
      [],
    );
  });

  it('L9 the busy span spins every draw it marks; the once-only span lands on the first owned draw', () => {
    type Spans = Probe & {
      __budgetDrawBusy: number;
      __budgetDrawBusyOnce: number;
      __budgetOnDraw?: (seq: number) => boolean;
      __budgetBusyApplied: [number, number, boolean][];
      __budgetDrawMs: number[];
    };
    const p = probe() as Spans;
    const seen: number[] = [];
    p.__budgetOnDraw = (seq) => {
      seen.push(seq);
      return seq > 1;
    };
    p.__budgetDrawBusyOnce = 3;
    const { labels } = mount(['labels']);
    const tick = tickContext();
    frame(() => labels?.['clearRect']?.()); // seq 1: not owned → the once-only span waits
    frame(() => tick['clearRect']?.()); // seq 2: the tick alone → no ownership call
    frame(() => labels?.['clearRect']?.()); // seq 3: owned → the once-only span
    p.__budgetDrawBusy = 2;
    frame(() => labels?.['clearRect']?.()); // seq 4: the busy span alone
    expect(seen).toEqual([1, 3, 4]);
    expect(p.__budgetDrawBusyOnce).toBe(0);
    const [once, busy] = p.__budgetBusyApplied;
    expect([once?.[0], once?.[2], busy?.[0], busy?.[2], p.__budgetBusyApplied.length]).toEqual([
      3,
      true,
      4,
      false,
      2,
    ]);
    expect(once?.[1] ?? 0).toBeGreaterThanOrEqual(3);
    expect(once?.[1] ?? Infinity).toBeLessThan(1000);
    expect(busy?.[1] ?? 0).toBeGreaterThanOrEqual(2);
    expect(busy?.[1] ?? Infinity).toBeLessThan(1000);
    const [, third = 0, fourth = 0] = p.__budgetDrawMs;
    expect(p.__budgetDrawMs).toHaveLength(3);
    expect([third >= 3 && third < 1000, fourth >= 2 && fourth < 1000]).toEqual([true, true]);
  });

  it('L9b past one skipped owned draw, the once-only span lands on the second owned draw (b2r R3)', () => {
    type Spans = Probe & {
      __budgetDrawBusyOnce: number;
      __budgetDrawBusySkip: number;
      __budgetOnDraw?: (seq: number) => boolean;
      __budgetBusyApplied: [number, number, boolean][];
    };
    const p = probe() as Spans;
    p.__budgetOnDraw = (seq) => seq !== 2;
    p.__budgetDrawBusyOnce = 3;
    p.__budgetDrawBusySkip = 1;
    const { labels } = mount(['labels']);
    frame(() => labels?.['clearRect']?.()); // seq 1: owned draw 1 → skipped
    frame(() => labels?.['clearRect']?.()); // seq 2: not owned → nothing
    frame(() => labels?.['clearRect']?.()); // seq 3: owned draw 2 → the span
    frame(() => labels?.['clearRect']?.()); // seq 4: owned draw 3 → nothing
    expect([p.__budgetDrawBusyOnce, p.__budgetDrawBusySkip]).toEqual([0, 0]);
    expect(p.__budgetBusyApplied.map(([seq, , once]) => [seq, once])).toEqual([[3, true]]);
    expect(p.__budgetBusyApplied[0]?.[1] ?? 0).toBeGreaterThanOrEqual(3);
  });
  it('L7 over any callback sequence, a graph draw = both layers in one callback', () => {
    const pick = fc.subarray(['geometry', 'labels', 'tick', 'stray'] as const);
    holds(
      fc.property(fc.array(pick, { maxLength: 12 }), (callbacks) => {
        document.getElementById('canvas')?.replaceChildren();
        performance.clearMarks();
        const host = mount(['geometry', 'labels']);
        const stray = mount(['labels'], {}, document.body);
        const tick = tickContext();
        for (const drawn of callbacks)
          frame(() => {
            if (drawn.includes('geometry')) host.geometry?.['drawElements']?.();
            if (drawn.includes('labels')) host.labels?.['fillText']?.();
            if (drawn.includes('tick')) tick['clearRect']?.();
            if (drawn.includes('stray')) stray.labels?.['clearRect']?.();
          });
        const both = callbacks.filter((d) => d.includes('geometry') && d.includes('labels'));
        const tickOnly = callbacks.filter(
          (d) => d.includes('tick') && !(d.includes('geometry') && d.includes('labels')),
        );
        return marks(GEN) === both.length && marks(-1) === tickOnly.length;
      }),
    );
  });
});

describe('g4i W4 premises', () => {
  const premises = () => probe().__budgetPremises?.();

  it('W4 a sound two-layer host meets every premise', () => {
    mount(['geometry', 'labels']);
    expect(premises()).toEqual([]);
  });

  it.each([
    [{ geometry: { desynchronized: true } }, 'the geometry canvas is desynchronized'],
    [{ labels: { desynchronized: true } }, 'the labels canvas is desynchronized'],
    [
      { geometry: { preserveDrawingBuffer: true } },
      'the geometry canvas preserves its drawing buffer',
    ],
  ] as const)('W4 a context attribute breaks its premise: %j', (attrs, unmet) => {
    mount(['geometry', 'labels'], attrs);
    expect(premises()).toEqual([unmet]);
  });

  it('g4dg a graph canvas fallen back to Canvas 2D breaks the premise; the forced route keeps it', () => {
    mount(['labels']);
    const canvas = document.querySelector('#canvas canvas') as HTMLCanvasElement;
    canvas.dataset['geometry'] = '2d';
    canvas.dataset['geometryReason'] = 'forced';
    expect(premises()).toEqual([]);
    for (const reason of ['no-webgl2', 'lost', 'restore-timeout']) {
      canvas.dataset['geometryReason'] = reason;
      expect(premises()).toEqual([`the network fell back to Canvas 2D (${reason})`]);
    }
    delete canvas.dataset['geometryReason'];
    expect(premises()).toEqual(['the network fell back to Canvas 2D (no reason)']);
  });

  it('g4dg a two-layer host whose label canvas draws the GL route meets the premise', () => {
    mount(['geometry', 'labels']);
    const labels = [...document.querySelectorAll('#canvas canvas')][1] as HTMLCanvasElement;
    labels.dataset['geometry'] = 'gl';
    expect(premises()).toEqual([]);
    labels.dataset['geometry'] = '2d';
    labels.dataset['geometryReason'] = 'lost';
    expect(premises()).toEqual(['the network fell back to Canvas 2D (lost)']);
  });

  it('W4 an offscreen transfer anywhere breaks the premise', () => {
    mount(['geometry', 'labels']);
    document.createElement('canvas').transferControlToOffscreen();
    expect(premises()).toEqual(['a canvas was transferred offscreen']);
  });

  it('W4 the label canvas must follow the geometry canvas', () => {
    mount(['labels', 'geometry']);
    expect(premises()).toEqual(['the label canvas sits below the geometry canvas']);
  });

  it('W4 each layer must back its box at the device pixel ratio', () => {
    mount(['geometry', 'labels']);
    (document.querySelector('#canvas canvas') as HTMLCanvasElement).width = 50 * devicePixelRatio;
    expect(premises()).toEqual([
      `the geometry canvas backs ${String(50 * devicePixelRatio)}×${String(50 * devicePixelRatio)} for ${String(100 * devicePixelRatio)}×${String(50 * devicePixelRatio)} device px`,
    ]);
  });

  it('W4 a z-index on either layer breaks the premise', () => {
    mount(['geometry', 'labels']);
    (document.querySelector('#canvas canvas') as HTMLCanvasElement).style.zIndex = '1';
    expect(premises()).toEqual(['a geometry canvas sets a z-index']);
  });

  it('W4 the two layers must be sibling canvases', () => {
    const wrapper = document.createElement('div');
    document.getElementById('canvas')?.append(wrapper);
    mount(['geometry']);
    mount(['labels'], {}, wrapper);
    expect(premises()).toEqual(['the layers are not sibling canvases']);
  });

  it('W4 a canvas outside the host carries no premise', () => {
    mount(['geometry', 'labels']);
    mount(['geometry'], { geometry: { desynchronized: true } }, document.body);
    expect(premises()).toEqual([]);
  });

  it('W4 a context asked for twice is graded once', () => {
    mount(['geometry', 'labels'], { geometry: { desynchronized: true } });
    (document.querySelector('#canvas canvas') as HTMLCanvasElement).getContext('webgl2');
    expect(premises()).toEqual(['the geometry canvas is desynchronized']);
  });

  it('W4 a short backing height breaks the premise too', () => {
    mount(['geometry', 'labels']);
    (document.querySelectorAll('#canvas canvas')[1] as HTMLCanvasElement).height =
      25 * devicePixelRatio;
    expect(premises()).toEqual([
      `the labels canvas backs ${String(100 * devicePixelRatio)}×${String(25 * devicePixelRatio)} for ${String(100 * devicePixelRatio)}×${String(50 * devicePixelRatio)} device px`,
    ]);
  });

  it('W4 the backing scales with the device pixel ratio', () => {
    const ratio = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
    try {
      mount(['geometry', 'labels']);
      expect(premises()).toEqual([]);
      (document.querySelector('#canvas canvas') as HTMLCanvasElement).width = 100;
      expect(premises()).toEqual(['the geometry canvas backs 100×100 for 200×100 device px']);
    } finally {
      if (ratio === undefined) Reflect.deleteProperty(window, 'devicePixelRatio');
      else Object.defineProperty(window, 'devicePixelRatio', ratio);
    }
  });

  it('W4 a z-index on the label layer names that layer', () => {
    mount(['geometry', 'labels']);
    (document.querySelectorAll('#canvas canvas')[1] as HTMLCanvasElement).style.zIndex = '2';
    expect(premises()).toEqual(['a labels canvas sets a z-index']);
  });

  it('k3s a lone geometry canvas (one surface) must back its box at the device pixel ratio', () => {
    mount(['geometry']);
    expect(premises()).toEqual([]);
    (document.querySelector('#canvas canvas') as HTMLCanvasElement).height = 25 * devicePixelRatio;
    expect(premises()).toEqual([
      `the geometry canvas backs ${String(100 * devicePixelRatio)}×${String(25 * devicePixelRatio)} for ${String(100 * devicePixelRatio)}×${String(50 * devicePixelRatio)} device px`,
    ]);
  });

  it('k3s a lone label canvas keeps no backing premise: the Canvas 2D renderer is no geometry layer', () => {
    mount(['labels']);
    (document.querySelector('#canvas canvas') as HTMLCanvasElement).width = 3;
    expect(premises()).toEqual([]);
  });

  it('W4 a lone geometry canvas carries no layering premise', () => {
    mount(['geometry']);
    (document.querySelector('#canvas canvas') as HTMLCanvasElement).style.zIndex = '1';
    expect(premises()).toEqual([]);
  });

  it('W4 every label canvas must follow every geometry canvas', () => {
    mount(['geometry', 'labels', 'geometry', 'labels']);
    expect(premises()).toEqual(['the label canvas sits below the geometry canvas']);
  });

  it('W4 a lost context (no attributes) breaks no premise and throws nothing', () => {
    mount(['geometry', 'labels'], { geometry: { lost: true } });
    expect(premises()).toEqual([]);
  });

  it('W4 a lone canvas carries no layering premise', () => {
    mount(['labels']);
    (document.querySelector('#canvas canvas') as HTMLCanvasElement).style.zIndex = '1';
    expect(premises()).toEqual([]);
  });

  it('W4 a layer whose canvas left the host leaves the gate, moved in the very callback that draws', () => {
    // The geometry canvas moves into the body while connected: the host then holds the labels alone.
    const { geometry, labels } = mount(['geometry', 'labels']);
    frame(() => {
      geometry?.['drawArrays']?.();
      labels?.['fillText']?.();
    });
    expect(marks(GEN)).toBe(1);
    const moved = (geometry as unknown as { canvas: HTMLCanvasElement }).canvas;
    frame(() => {
      document.body.append(moved);
      labels?.['fillText']?.();
    });
    expect(marks(GEN)).toBe(2);
  });

  it('W4 a host renamed in the callback that draws holds no layer: its canvases draw nothing the gate counts', () => {
    const { geometry, labels } = mount(['geometry', 'labels']);
    frame(() => {
      geometry?.['drawArrays']?.();
      labels?.['fillText']?.();
    });
    expect(marks(GEN)).toBe(1);
    frame(() => {
      (document.getElementById('canvas') as HTMLElement).id = 'elsewhere';
      geometry?.['drawArrays']?.();
      labels?.['fillText']?.();
    });
    expect(marks(GEN)).toBe(1);
  });

  it('D9a a canvas that drew and then left the host earns nothing: an emptied host counts no draw', () => {
    const { labels } = mount(['labels']);
    frame(() => {
      labels?.['fillText']?.();
    });
    expect(marks(GEN)).toBe(1);
    frame(() => {
      labels?.['fillText']?.();
      (labels as unknown as { canvas: HTMLCanvasElement }).canvas.remove();
    });
    expect(marks(GEN)).toBe(1);
  });

  it('D9a a drawn canvas replaced by an undrawn one of its layer earns nothing', () => {
    const { labels } = mount(['labels']);
    frame(() => {
      labels?.['fillText']?.();
      (labels as unknown as { canvas: HTMLCanvasElement }).canvas.remove();
      mount(['labels']);
    });
    expect(marks(GEN)).toBe(0);
  });

  it('D9a every canvas the host holds must draw: one of two geometry canvases is no graph draw', () => {
    const { geometry } = mount(['geometry']);
    const { geometry: second } = mount(['geometry']);
    frame(() => {
      geometry?.['drawArrays']?.();
    });
    expect(marks(GEN)).toBe(0);
    frame(() => {
      geometry?.['drawArrays']?.();
      second?.['drawArrays']?.();
    });
    expect(marks(GEN)).toBe(1);
  });

  it('D2 a text update between two graph draws keeps each canvas role: the DOM is asked once per canvas', () => {
    const closest = vi.spyOn(Element.prototype, 'closest');
    try {
      const { geometry, labels } = mount(['geometry', 'labels']);
      const status = document.createElement('p');
      document.body.append(status);
      for (const text of ['one', 'two'])
        frame(() => {
          status.textContent = text;
          geometry?.['drawArrays']?.();
          labels?.['fillText']?.();
        });
      expect(marks(GEN)).toBe(2);
      expect(closest.mock.calls.filter(([selector]) => selector === '#canvas')).toHaveLength(2);
    } finally {
      closest.mockRestore();
    }
  });

  it('W4 a canvas moved out beside a text node in one append leaves the gate', () => {
    const { geometry, labels } = mount(['geometry', 'labels']);
    frame(() => {
      geometry?.['drawArrays']?.();
      labels?.['fillText']?.();
    });
    const moved = (geometry as unknown as { canvas: HTMLCanvasElement }).canvas;
    frame(() => {
      document.body.append(document.createTextNode('moved'), moved);
      labels?.['fillText']?.();
    });
    expect(marks(GEN)).toBe(2);
  });

  it('W4 a canvas carried into the host inside a wrapper, beside text in both records, draws for the graph; carried back, it leaves the gate (consultant-16 r2 C1)', () => {
    // replaceChildren moves a wrapper and a text node in ONE record each way: no record lists elements alone.
    const outsider = document.createElement('section');
    const wrapper = document.createElement('div');
    document.body.append(outsider);
    outsider.append(wrapper, document.createTextNode('beside'));
    const { labels } = mount(['labels'], {}, wrapper);
    const host = document.getElementById('canvas') as HTMLElement;
    frame(() => {
      labels?.['fillText']?.();
    });
    expect(marks(GEN)).toBe(0);
    frame(() => {
      outsider.replaceChildren();
      host.replaceChildren('in', wrapper);
      labels?.['fillText']?.();
    });
    expect(marks(GEN)).toBe(1);
    frame(() => {
      host.replaceChildren();
      outsider.replaceChildren('out', wrapper);
      labels?.['fillText']?.();
    });
    expect(marks(GEN)).toBe(1);
  });

  it('W4 a host taken out of the document with its canvases holds no layer the gate counts', () => {
    const { geometry, labels } = mount(['geometry', 'labels']);
    (document.getElementById('canvas') as HTMLElement).remove();
    frame(() => {
      geometry?.['drawArrays']?.();
      labels?.['fillText']?.();
    });
    expect(marks(GEN)).toBe(0);
  });

  it('D2 each canvas role is found once: two graph draws ask the DOM once per canvas', () => {
    const closest = vi.spyOn(Element.prototype, 'closest');
    try {
      const { geometry, labels } = mount(['geometry', 'labels']);
      for (let i = 0; i < 2; i += 1)
        frame(() => {
          geometry?.['drawArrays']?.();
          labels?.['fillText']?.();
        });
      expect(marks(GEN)).toBe(2);
      expect(closest.mock.calls.filter(([selector]) => selector === '#canvas')).toHaveLength(2);
    } finally {
      closest.mockRestore();
    }
  });
});
