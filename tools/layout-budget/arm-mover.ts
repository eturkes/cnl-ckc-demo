// b3s's control fixture (`.agent/contracts/b3s.md` S9, S10): production's renderer and its move, under a clock of its own
// when planted. It answers taps, cameras and generations as production does, so its trials pass the same reader; it says
// nothing about the product.
import { mountNetworkCanvas } from '../../src/network/canvas.ts';
import { CLOCK, MOVER_CLOCKS, MOVER_LIES, progressAt, staleFrames } from './move.mjs';

export { NETWORK_FONT } from '../../src/network/canvas.ts';

const CLOCKS = { ...MOVER_CLOCKS, ...MOVER_LIES };
/** An unfinished move asks for frames for ever: past this its request is held, so its trace closes on a page at rest. */
const GIVEN_UP_MS = 1000;
export type MoverPlant = keyof typeof CLOCKS;

export const mount = (
  container: HTMLElement,
  onSelect: (id: string) => void,
): ReturnType<typeof mountNetworkCanvas> & { plant(name: MoverPlant | null): void } => {
  const raf = window.requestAnimationFrame.bind(window);
  let planted: MoverPlant | null = null;
  /** The planted move's start: production reads its clock inside `show`, held still there. */
  let start = Infinity;
  /** The adapter's own frame callback, the one its `show` asks for; the harness's stay whole. */
  let own: FrameRequestCallback | null = null;
  /** The adapter's held request, answered once the plant ends: it asks for no other frame while one is due. */
  let held: FrameRequestCallback | null = null;
  let showing = false;
  /** The last honest frame's picture, and the progress of each frame this view has drawn. */
  let kept: OffscreenCanvas | null = null;
  let progresses: number[] = [];
  const inner = (): ReturnType<typeof mountNetworkCanvas> => adapter;
  /** The frame time at which production's own clock reads the planted progress. */
  const warped = (time: number, plant: MoverPlant) => {
    const p = progressAt(time, start, CLOCKS[plant]);
    return p === 1 ? Math.max(time, start + 2 * CLOCK.span) : start + p * CLOCK.span;
  };
  /** Keeps the frame just drawn, every layer under the next; or shows the kept one again, over them all. */
  const replay = () => {
    const layers = [...container.querySelectorAll('canvas')].filter(
      (canvas) => canvas.style.visibility !== 'hidden',
    );
    const top = layers.at(-1);
    const context = top?.getContext('2d');
    if (top === undefined || context === null || context === undefined) return;
    const motion = inner().motion();
    if (motion !== null) progresses.push(motion.p);
    if (kept !== null && motion !== null && staleFrames(progresses).at(-1) === true) {
      context.save();
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.drawImage(kept, 0, 0);
      context.restore();
      return;
    }
    kept = new OffscreenCanvas(top.width, top.height);
    for (const layer of layers) kept.getContext('2d')?.drawImage(layer, 0, 0);
  };
  window.requestAnimationFrame = (callback) => {
    if (showing) own = callback;
    return raf((time) => {
      const plant = planted;
      if (callback === own && plant === 'unfinished' && time > start + GIVEN_UP_MS) {
        held = callback;
        return;
      }
      const drawn = plant === 'stale' ? inner().motion() : null;
      callback(plant === null || time < start ? time : warped(time, plant));
      if (plant === 'stale' && inner().motion() !== drawn) replay();
    });
  };
  const adapter = mountNetworkCanvas(container, onSelect);
  return {
    ...adapter,
    show(view) {
      progresses = [];
      showing = true;
      if (planted === null) {
        adapter.show(view);
        showing = false;
        return;
      }
      start = performance.now();
      const clock = Object.getOwnPropertyDescriptor(performance, 'now');
      Object.defineProperty(performance, 'now', { configurable: true, value: () => start });
      try {
        adapter.show(view);
      } finally {
        showing = false;
        if (clock === undefined) delete (performance as { now?: unknown }).now;
        else Object.defineProperty(performance, 'now', clock);
      }
    },
    plant(name) {
      planted = name;
      start = Infinity;
      kept = null;
      if (held !== null) raf(held);
      held = null;
    },
  };
};
