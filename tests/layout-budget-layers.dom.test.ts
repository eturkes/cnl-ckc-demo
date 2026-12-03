// g4i W4 (`.agent/contracts/g4i.md`): P1 counts a graph draw only when every layer the host holds
// drew in one rAF callback, and names each per-run premise a page breaks. Fake contexts stand in for
// Chromium's: P1 wraps whatever prototypes the window carries.
import fc from 'fast-check';
import { beforeEach, describe, expect, it } from 'vitest';

import { P1 } from '../tools/layout-budget/p1.mjs';
import { holds } from './support/property';

type Layer = 'geometry' | 'labels';
type Attrs = { desynchronized?: boolean; preserveDrawingBuffer?: boolean };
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

beforeEach(() => {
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
    drawArraysInstanced() {}
    drawElementsInstanced() {}
    getContextAttributes() {
      return {
        desynchronized: this.attrs.desynchronized === true,
        preserveDrawingBuffer: this.attrs.preserveDrawingBuffer === true,
      };
    }
  }
  class ContextGL2 extends ContextGL {}
  const made = new WeakMap<HTMLCanvasElement, unknown>();
  // jsdom's window and the test's global differ in places: P1 reads either.
  const fakes = {
    CanvasRenderingContext2D: Context2D,
    WebGLRenderingContext: ContextGL,
    WebGL2RenderingContext: ContextGL2,
    requestAnimationFrame: (callback: FrameRequestCallback) => queue.push(callback),
  };
  Object.assign(window, fakes);
  Object.assign(globalThis, fakes);
  Object.assign(HTMLCanvasElement.prototype, {
    getContext(this: HTMLCanvasElement, kind: string, attrs: Attrs = {}) {
      if (!made.has(this))
        made.set(
          this,
          kind === '2d'
            ? new Context2D(this, attrs)
            : kind === 'webgl'
              ? new ContextGL(this, attrs)
              : new ContextGL2(this, attrs),
        );
      return made.get(this);
    },
    transferControlToOffscreen: () => ({}),
  });
  P1();
  probe().__budgetGen = GEN;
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

  it('W4 a lone canvas carries no layering premise', () => {
    mount(['labels']);
    (document.querySelector('#canvas canvas') as HTMLCanvasElement).style.zIndex = '1';
    expect(premises()).toEqual([]);
  });
});
