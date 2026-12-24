// g4d K3d gesture states (`.agent/contracts/g4d.md` K3, `g4d-appraisal.md` Q3): the camera a touch script
// lands on, predicted from the pointer events as the page received them under `g4.md`'s input clause —
// one pointer drags to pan, two pinch about their midpoint, all clamped — never from the arm's report.
import { pixelGap } from './k3-labels.mjs';

/** A pointer event as the page logs it, in canvas CSS px. @typedef {{ type: 'down' | 'move' | 'up', id: number, x: number, y: number }} PointerSample */
/** @typedef {{ zoom: number, pan: { x: number, y: number } }} Camera */

/**
 * Whether a pointer event is the host's own mouse resting over the page, which reports a move whenever a window opens or
 * lays out under it: no input of a script's, so no log keeps it. A pressed mouse is somebody's input and stays.
 *
 * @param {{ type: string, pointerType: string, buttons: number }} e
 */
export const hovering = (e) =>
  e.type === 'pointermove' && e.pointerType === 'mouse' && e.buttons === 0;

/** A single pointer moves nothing until it has travelled this far from its touch-down (`g4.md`: a tap is < 6 px). */
export const TAP_SLOP = 6;

/** @param {ReadonlyMap<number, { x: number, y: number }>} pointers */
const middle = (pointers) => {
  const all = [...pointers.values()];
  return {
    x: all.reduce((sum, p) => sum + p.x, 0) / all.length,
    y: all.reduce((sum, p) => sum + p.y, 0) / all.length,
  };
};

/**
 * A touch script with one finger moved a step, in the script's order. Chrome sends the page one touch move for each finger
 * a `touchMove` moved and merges the pair, the last finger's first, unless a frame falls between them: which finger the
 * page sees move first varies with the load, and where a zoom limit holds between the two moves the camera varies with it.
 *
 * @template {{ type: 'touchStart' | 'touchMove' | 'touchEnd', points: { id: number, x: number, y: number }[] }} S
 * @param {readonly S[]} steps @returns {S[]}
 */
export const fingerSteps = (steps) => {
  /** @type {S['points']} */
  let at = [];
  return steps.flatMap((step) => {
    const from = at;
    at = step.points;
    if (step.type !== 'touchMove' || from.length > 0) return [step];
    return step.points.flatMap((p, i) => {
      const was = from.find((q) => q.id === p.id);
      if (was !== undefined && was.x === p.x && was.y === p.y) return [];
      const points = step.points.map((q, j) =>
        j <= i ? q : (from.find((f) => f.id === q.id) ?? q),
      );
      return [{ ...step, points }];
    });
  });
};

/** The distance between the first two pointers down, 0 with fewer. @param {ReadonlyMap<number, { x: number, y: number }>} pointers */
const spreadOf = (pointers) => {
  const [a, b] = [...pointers.values()];
  return a !== undefined && b !== undefined ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
};

/**
 * The camera after the events, one at a time as delivered: each move pans by the motion of the pointers'
 * midpoint (a lone pointer only once it has left its slop, then by its whole displacement) and, with two
 * down, scales about that midpoint by the change of their spread, clamped to the view's limits.
 *
 * @param {Camera} start
 * @param {{ minZoom: number, maxZoom: number }} limits
 * @param {readonly PointerSample[]} events
 * @returns {Camera}
 */
export const gestureCamera = (start, limits, events) => {
  let zoom = start.zoom;
  let pan = { ...start.pan };
  /** @type {Map<number, { x: number, y: number }>} */
  const pointers = new Map();
  // The gesture in progress: the midpoint and spread at its last counted event, and whether it has moved.
  let at = { x: 0, y: 0 };
  let spread = 0;
  let moved = false;
  for (const e of events) {
    if (e.type === 'down') {
      pointers.set(e.id, { x: e.x, y: e.y });
      moved = pointers.size > 1 || moved;
      at = middle(pointers);
      spread = spreadOf(pointers);
    } else if (e.type === 'move') {
      if (!pointers.has(e.id)) continue;
      pointers.set(e.id, { x: e.x, y: e.y });
      const next = middle(pointers);
      const dx = next.x - at.x;
      const dy = next.y - at.y;
      if (!moved && pointers.size === 1 && Math.hypot(dx, dy) < TAP_SLOP) continue;
      moved = true;
      pan = { x: pan.x + dx, y: pan.y + dy };
      if (pointers.size > 1) {
        const wide = spreadOf(pointers);
        if (spread > 0 && wide > 0) {
          const scaled = Math.min(limits.maxZoom, Math.max(limits.minZoom, (zoom * wide) / spread));
          pan = {
            x: next.x - ((next.x - pan.x) * scaled) / zoom,
            y: next.y - ((next.y - pan.y) * scaled) / zoom,
          };
          zoom = scaled;
        }
        spread = wide;
      }
      at = next;
    } else if (pointers.delete(e.id)) {
      if (pointers.size === 0) moved = false;
      else {
        at = middle(pointers);
        spread = spreadOf(pointers);
      }
    }
  }
  return { zoom, pan };
};

/**
 * The frame drawn at the last pointer move against the captured one (Q3: the renderer's answer to the
 * input, not a frame redrawn once the input rests). The page blends the same layers the compositor
 * does: one code a channel is their rounding, counted and never refused.
 *
 * @param {{ width: number, height: number, rgba: ArrayLike<number> }} captured
 * @param {{ width: number, height: number, rgba: ArrayLike<number> }} frame
 * @returns {{ faults: string[], differ: number, over: number, worst: number }}
 */
export const responseFaults = (captured, frame) => {
  const lead = 'gesture: the frame drawn at the last pointer move';
  if (captured.width !== frame.width || captured.height !== frame.height)
    return {
      faults: [
        `${lead} is ${String(frame.width)} × ${String(frame.height)} px for the captured ${String(captured.width)} × ${String(captured.height)}`,
      ],
      differ: 0,
      over: 0,
      worst: 0,
    };
  const { differ, over, worst, first } = pixelGap(captured, frame);
  return {
    faults:
      over === 0
        ? []
        : [
            `${lead} differs from the captured one in ${String(over)} px by up to ${String(worst)} codes, first at ${first}`,
          ],
    differ,
    over,
    worst,
  };
};

/**
 * k3u P5: whether the pointers still down after `events` sit at `points`, one to one. The browser names
 * its pointers itself, so they match by place (0.01 CSS px).
 *
 * @param {readonly PointerSample[]} events
 * @param {readonly { x: number, y: number }[]} points
 */
export const downAt = (events, points) => {
  const left = [...pointersDown(events).values()];
  return (
    left.length === points.length &&
    points.every((p) => {
      const i = left.findIndex((q) => Math.abs(q.x - p.x) <= 0.01 && Math.abs(q.y - p.y) <= 0.01);
      if (i < 0) return false;
      left.splice(i, 1);
      return true;
    })
  );
};

/**
 * The pointers still down after the events, by id.
 *
 * @param {readonly PointerSample[]} events
 * @returns {Map<number, { x: number, y: number }>}
 */
export const pointersDown = (events) => {
  /** @type {Map<number, { x: number, y: number }>} */
  const pointers = new Map();
  for (const e of events)
    if (e.type === 'up') pointers.delete(e.id);
    else if (e.type === 'down' || pointers.has(e.id)) pointers.set(e.id, { x: e.x, y: e.y });
  return pointers;
};
