// @vitest-environment jsdom
// b3s S1 + S8 (`.agent/contracts/b3s.md`): P1 keeps one motion record per graph draw, signals a generation's first
// finished draw, and latches the page's motion preference. Fake contexts stand in for Chromium's.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { P1 } from '../tools/layout-budget/p1.mjs';

type Motion = { generation: number; serial: number; p: number; finished: boolean; route: string };
type Probe = Window & {
  __budgetGen: number;
  __budgetMotion?: () => Motion | null;
  __budgetMotions: { seq: number; gen: number; time: number; motion: Motion | null }[];
  __budgetFinished: (gen: number, ms: number) => Promise<number | null>;
  __budgetMotionPremise: () => string | null;
};
const probe = () => window as unknown as Probe;
let queue: FrameRequestCallback[] = [];
/** The page's motion preference as `matchMedia` reports it, and its change listeners. */
let preference = { matches: true };
let listeners: (() => void)[] = [];

const setup = () => {
  queue = [];
  listeners = [];
  preference = { matches: true };
  performance.clearMarks();
  document.body.innerHTML = '<div id="canvas"></div><canvas id="tick"></canvas>';
  class Context2D {
    constructor(readonly canvas: HTMLCanvasElement) {}
    fillRect() {}
    clearRect() {}
    fillText() {}
  }
  const made = new WeakMap<HTMLCanvasElement, Context2D>();
  Object.assign(HTMLCanvasElement.prototype, {
    getContext(this: HTMLCanvasElement) {
      const held = made.get(this) ?? new Context2D(this);
      made.set(this, held);
      return held;
    },
  });
  const fakes = {
    CanvasRenderingContext2D: Context2D,
    requestAnimationFrame: (callback: FrameRequestCallback) => queue.push(callback),
    matchMedia: (query: string) => ({
      get matches() {
        return query === '(prefers-reduced-motion: no-preference)' && preference.matches;
      },
      addEventListener: (type: string, listener: () => void) => {
        if (type === 'change') listeners.push(listener);
      },
    }),
  };
  Object.assign(window, fakes);
  Object.assign(globalThis, fakes);
  delete probe().__budgetMotion;
  P1();
  probe().__budgetGen = 7;
};
beforeEach(setup);
afterEach(() => {
  vi.useRealTimers();
});

const canvasIn = (parent: string) => {
  const host = document.querySelector(parent) as HTMLElement;
  if (host instanceof HTMLCanvasElement) return host.getContext('2d') as CanvasRenderingContext2D;
  const canvas = document.createElement('canvas');
  host.append(canvas);
  return canvas.getContext('2d') as CanvasRenderingContext2D;
};
/** One rAF callback at page time `time`, through P1's wrapper. */
const frame = (time: number, draw: () => void) => {
  window.requestAnimationFrame(draw);
  const due = queue;
  queue = [];
  for (const callback of due) callback(time);
};
const motion = (over: Partial<Motion> = {}): Motion => ({
  generation: 7,
  serial: 1,
  p: 0.5,
  finished: false,
  route: 'gl',
  ...over,
});
const seqs = () =>
  performance
    .getEntriesByType('mark')
    .flatMap((m) => /^budget:draw:(\d+):7$/u.exec(m.name)?.[1] ?? [])
    .map(Number);

describe('S1 the motion record beside the draw mark', () => {
  it("keeps each graph draw's seq, generation, callback time and the adapter's record as it stood", () => {
    const context = canvasIn('#canvas');
    const tick = canvasIn('#tick');
    const live = motion();
    probe().__budgetMotion = () => live;
    frame(100, () => {
      context.fillRect(0, 0, 1, 1);
    });
    frame(116, () => {
      tick.fillRect(0, 0, 4, 4);
    });
    frame(133, () => undefined);
    Object.assign(live, { serial: 2, p: 1, finished: true });
    frame(150, () => {
      context.fillRect(0, 0, 1, 1);
    });
    expect(probe().__budgetMotions).toEqual([
      { seq: 1, gen: 7, time: 100, motion: motion() },
      { seq: 3, gen: 7, time: 150, motion: motion({ serial: 2, p: 1, finished: true }) },
    ]);
    expect(seqs()).toEqual([1, 3]);
  });

  it('keeps null where the adapter reports none, and where the page hands P1 no adapter', () => {
    const context = canvasIn('#canvas');
    const draw = () => {
      context.fillRect(0, 0, 1, 1);
    };
    frame(100, draw);
    probe().__budgetMotion = () => null;
    frame(116, draw);
    expect(probe().__budgetMotions.map((r) => r.motion)).toEqual([null, null]);
  });
});

describe('S1 the finished-draw signal', () => {
  it("answers with the first finished draw of the generation asked, before or after it, never another view's", async () => {
    const context = canvasIn('#canvas');
    let now = motion({ generation: 6, p: 1, finished: true });
    probe().__budgetMotion = () => now;
    const draw = (time: number) => {
      frame(time, () => {
        context.fillRect(0, 0, 1, 1);
      });
    };
    const heard: (number | null)[] = [];
    const asked = probe()
      .__budgetFinished(8, 60_000)
      .then((seq) => heard.push(seq));
    probe().__budgetGen = 7;
    draw(100);
    probe().__budgetGen = 8;
    now = motion({ generation: 8, p: 0.999 });
    draw(116);
    await Promise.resolve();
    expect(heard).toEqual([]);
    now = motion({ generation: 8, serial: 2, p: 1, finished: true });
    draw(133);
    now = motion({ generation: 8, serial: 3, p: 1, finished: true });
    draw(150);
    await asked;
    expect(heard).toEqual([3]);
    expect(await probe().__budgetFinished(8, 60_000)).toBe(3);
    expect(await probe().__budgetFinished(7, 60_000)).toBe(1);
  });

  it('an arm that keeps no record finishes at its first draw; the watchdog answers null at its time', async () => {
    // The timers alone: P1 holds the wrapped requestAnimationFrame.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const context = canvasIn('#canvas');
    const heard: (number | null)[] = [];
    void probe()
      .__budgetFinished(7, 2000)
      .then((seq) => heard.push(seq));
    await vi.advanceTimersByTimeAsync(1999);
    expect(heard).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(heard).toEqual([null]);
    frame(100, () => {
      context.fillRect(0, 0, 1, 1);
    });
    expect(await probe().__budgetFinished(7, 2000)).toBe(1);
  });
});

describe('S8 the motion preference', () => {
  it('holds while the page prefers no reduction, and one flip breaks it for good', () => {
    expect(probe().__budgetMotionPremise()).toBeNull();
    preference.matches = false;
    expect(probe().__budgetMotionPremise()).toBe('motion preference');
    // Back again by the time it is read: the change was heard.
    preference.matches = true;
    expect(probe().__budgetMotionPremise()).toBeNull();
    expect(listeners).toHaveLength(1);
    for (const heard of listeners) heard();
    expect(probe().__budgetMotionPremise()).toBe('motion preference');
  });
});
