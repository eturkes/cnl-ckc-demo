// @vitest-environment jsdom
// The network renderer's input and failure rules that no lane plants (`.agent/contracts/g4.md` `## Canvas adapter`,
// `### Geometry backends` W10): a button other than the primary one, a wheel over a view of fixed zoom, a face that
// never loads. The drawing itself is graded in a real browser; here a silent 2D context stands in for it.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mountNetworkCanvas, type NetworkCanvas } from '../src/network/canvas';
import { scene } from './support/network-scene';

const TOKENS = [
  '--text',
  '--text-muted',
  '--surface-sunken',
  '--graph-edge',
  '--graph-highlight',
  '--concept-other',
  '--concept-condition',
  '--concept-opioid',
];

let host: HTMLElement;
let canvas: NetworkCanvas | undefined;
let load: () => Promise<unknown>;
let loaded: boolean;

const silent = (): CanvasRenderingContext2D =>
  new Proxy<Record<string | symbol, unknown>>(
    {},
    {
      get: (held, key) => held[key] ?? (() => ({ width: 0 })),
      set: (held, key, value: unknown) => {
        held[key] = value;
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;

beforeEach(() => {
  loaded = true;
  load = () => Promise.resolve([]);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined;
      disconnect = () => undefined;
    },
  );
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { check: () => loaded, load: () => load() },
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((kind: string) =>
    kind === '2d' ? silent() : null) as never);
  HTMLCanvasElement.prototype.setPointerCapture = () => undefined;
  host = document.createElement('div');
  for (const token of TOKENS) host.style.setProperty(token, '#102030');
  Object.defineProperties(host, { clientWidth: { value: 400 }, clientHeight: { value: 320 } });
  document.body.append(host);
});

afterEach(() => {
  canvas?.destroy();
  canvas = undefined;
  host.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'fonts');
  Reflect.deleteProperty(HTMLCanvasElement.prototype, 'setPointerCapture');
});

const surface = (): HTMLCanvasElement => {
  const found = host.querySelector('canvas');
  if (found === null) throw new Error('no canvas');
  return found;
};
/** One mouse event at a canvas point (jsdom lays the canvas out at the origin). */
const mouse = (
  type: string,
  at: { x: number; y: number },
  button: number,
  buttons: number,
): void => {
  surface().dispatchEvent(
    new PointerEvent(type, {
      pointerId: 1,
      pointerType: 'mouse',
      clientX: at.x,
      clientY: at.y,
      button,
      buttons,
      bubbles: true,
    }),
  );
};

const full = () => ({ kind: 'full', scene: scene() }) as const;
const focus = () =>
  ({
    kind: 'focus',
    scene: scene(),
    subject: 'b',
    nodes: [
      ['b', 0, 0],
      ['c', 0, 120],
    ],
    lines: ['l3'],
  }) as const;

describe('network canvas input', () => {
  it('NC1 the primary button alone taps and pans', () => {
    const picked: string[] = [];
    canvas = mountNetworkCanvas(host, (id) => picked.push(id), { geometry: '2d' });
    canvas.show(full());
    const { zoom, pan } = canvas.camera();
    const b = { x: 400 * zoom + pan.x, y: pan.y };
    for (const [button, held] of [
      [2, 2],
      [1, 4],
    ] as const) {
      mouse('pointerdown', b, button, held);
      mouse('pointerup', b, button, 0);
      expect(picked, `button ${String(button)}`).toEqual([]);
      // A context menu swallows the release: the moves after it hold no button and pan nothing.
      mouse('pointerdown', b, button, held);
      mouse('pointermove', { x: b.x + 60, y: b.y + 40 }, -1, 0);
      expect(canvas.camera().pan, `button ${String(button)}`).toEqual(pan);
    }
    mouse('pointerdown', b, 0, 1);
    mouse('pointerup', b, 0, 0);
    expect(picked).toEqual(['b']);
    mouse('pointerdown', b, 0, 1);
    mouse('pointermove', { x: b.x + 60, y: b.y + 40 }, -1, 1);
    mouse('pointerup', { x: b.x + 60, y: b.y + 40 }, 0, 0);
    expect(canvas.camera().pan.x).toBeCloseTo(pan.x + 60, 9);
    expect(canvas.camera().pan.y).toBeCloseTo(pan.y + 40, 9);
    expect(picked).toEqual(['b']);
  });

  it('NC2 a wheel zooms the full view and scrolls the page over a view of fixed zoom', () => {
    canvas = mountNetworkCanvas(host, () => undefined, { geometry: '2d' });
    const wheel = (): boolean => {
      const event = new WheelEvent('wheel', {
        deltaY: -200,
        clientX: 200,
        clientY: 160,
        cancelable: true,
      });
      surface().dispatchEvent(event);
      return event.defaultPrevented;
    };
    canvas.show(full());
    const before = canvas.camera().zoom;
    expect(wheel()).toBe(true);
    expect(canvas.camera().zoom).toBeCloseTo(before * Math.exp(0.3), 9);
    canvas.show(focus());
    const { pan } = canvas.camera();
    expect(wheel()).toBe(false);
    expect(canvas.camera()).toEqual({ zoom: 1, pan, minZoom: 1, maxZoom: 1 });
  });
});

describe('network canvas failure', () => {
  it('NC3 a face that never loads is a failed drawing, told once', async () => {
    loaded = false;
    load = () => Promise.reject(new DOMException('A network error occurred.', 'NetworkError'));
    const failures: string[] = [];
    canvas = mountNetworkCanvas(host, () => undefined, {
      geometry: '2d',
      onFailure: (error) => failures.push(error.message),
    });
    canvas.show(full());
    await vi.waitFor(() => {
      expect(failures).toHaveLength(1);
    });
    expect(failures[0]).toContain('Atkinson Hyperlegible Next');
    expect(failures[0]).toContain('A network error occurred.');
    expect(surface().style.visibility).toBe('hidden');
    expect(() => {
      canvas?.show(full());
    }).toThrow('network drawing unavailable');
  });
});
