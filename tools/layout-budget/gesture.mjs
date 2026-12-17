// c2i: the harness's own touch stream (`.agent/contracts/c2i.md` G1–G4). Chrome's synthetic gesture timer snaps each tick
// to the vsync grid at least half an interval ahead, so a wake more than 4.17 ms late skips a tick and a steady lateness
// locks the generator to 60 Hz (Chromium 153 `synthetic_gesture_controller.cc` StartOrUpdateTimer) — on the M3 a 4 s pan
// leg in 8 ran under the floor. Here every step is planned up front and sent on an absolute grid from the harness's clock:
// a late step is sent late, never skipped or merged, and the browser stamps it on receipt, so the trace's floor still sees
// the lateness.

import { generator } from './stats.mjs';

/** @typedef {{ x: number, y: number, id: number }} TouchPoint */
/** @typedef {{ start: TouchPoint[], moves: TouchPoint[][] }} Plan  a touchStart, its moves, then a touchEnd lifting all */
/** @typedef {{ x: number, y: number }} Point */
/**
 * @typedef {{ kind: 'pan', params: { x: number, y: number, xDistance: number, yDistance: number } }
 *   | { kind: 'pinch', scale: number, centre: Point, speed: number }} Leg
 */

/** g4.md: a pan leg runs at 40 px/s. */
export const PAN_SPEED = 40;
/** The nearer pinch span (px): a pinch-in ends, a pinch-out starts, its two pointers this far apart (g4.md's 128). */
export const NEAR_SPAN = 128;

/** Two moves a display period, as Chrome's generator dispatches at up to twice the vsync rate. @param {number} period */
export const stepOf = (period) => period / 2;

/** @param {string} name @param {number} v */
const positive = (name, v) => {
  if (!(Number.isFinite(v) && v > 0))
    throw new RangeError(`${name} ${String(v)}: not a positive finite number`);
};

/**
 * Steps for a motion of `distance` px at `speed` px/s, at least `min`.
 *
 * @param {number} distance
 * @param {number} speed
 * @param {number} step
 * @param {number} min
 */
const stepsFor = (distance, speed, step, min) =>
  Math.max(min, Math.round(((distance / speed) * 1000) / step));

/**
 * One pointer from `from` to `to` at `speed` px/s: n equal moves, the last exactly at `to`.
 *
 * @param {Point} from
 * @param {Point} to
 * @param {number} speed
 * @param {number} step
 * @returns {Plan}
 */
export const panPlan = (from, to, speed, step) => {
  positive('speed', speed);
  positive('step', step);
  const n = stepsFor(Math.hypot(to.x - from.x, to.y - from.y), speed, step, 1);
  return {
    start: [{ x: from.x, y: from.y, id: 1 }],
    moves: Array.from({ length: n }, (_, k) =>
      k === n - 1
        ? [{ x: to.x, y: to.y, id: 1 }]
        : [
            {
              x: from.x + ((to.x - from.x) * (k + 1)) / n,
              y: from.y + ((to.y - from.y) * (k + 1)) / n,
              id: 1,
            },
          ],
    ),
  };
};

/**
 * Two pointers on a vertical line through `centre`, their span from s0 to s1 = scale · s0, the nearer of the two
 * `NEAR_SPAN`, changing at `speed` px/s (Chrome's relative pointer speed); at least two moves.
 *
 * @param {Point} centre
 * @param {number} scale
 * @param {number} speed
 * @param {number} step
 * @returns {Plan}
 */
export const pinchPlan = (centre, scale, speed, step) => {
  positive('scale', scale);
  positive('speed', speed);
  positive('step', step);
  const s0 = scale >= 1 ? NEAR_SPAN : NEAR_SPAN / scale;
  const s1 = scale >= 1 ? NEAR_SPAN * scale : NEAR_SPAN;
  const n = stepsFor(Math.abs(s1 - s0), speed, step, 2);
  /** @param {number} s @returns {TouchPoint[]} */
  const at = (s) => [
    { x: centre.x, y: centre.y - s / 2, id: 1 },
    { x: centre.x, y: centre.y + s / 2, id: 2 },
  ];
  return {
    start: at(s0),
    moves: Array.from({ length: n }, (_, k) =>
      at(k === n - 1 ? s1 : s0 + ((s1 - s0) * (k + 1)) / n),
    ),
  };
};

/**
 * A harness leg's plan: a pan's pointer moves against its distance, the finger following the content (g4.md: from the
 * centre + 80 px to − 80 px); a pinch about its centre at its speed.
 *
 * @param {Leg} leg
 * @param {number} period
 * @returns {Plan}
 */
export const legPlan = (leg, period) => {
  const step = stepOf(period);
  if (leg.kind === 'pinch') return pinchPlan(leg.centre, leg.scale, leg.speed, step);
  const { x, y, xDistance, yDistance } = leg.params;
  return panPlan({ x, y }, { x: x - xDistance, y: y - yDistance }, PAN_SPEED, step);
};

/**
 * Plays a plan: the touchStart at t0, move k at t0 + k · step, the touchEnd one step after the last move. A step waits
 * until its due time (a wait returning early waits again) and is then sent, never awaiting an earlier step's ack; a step
 * already due is sent at once. Every ack is awaited after the touchEnd, as `synthesize*Gesture` resolves after its last.
 * A failed send stops the moves, lifts the pointers and rejects with the first failure once every send settles.
 * `late` = steps sent more than one step past due; `worst` = the largest lag (ms).
 *
 * @param {Plan} plan
 * @param {{ send: (type: 'touchStart' | 'touchMove' | 'touchEnd', points: TouchPoint[]) => Promise<unknown>,
 *   now: () => number, wait: (ms: number) => Promise<unknown>, step: number }} deps
 * @returns {Promise<{ steps: number, late: number, worst: number }>}
 */
export const play = async (plan, { send, now, wait, step }) => {
  positive('step', step);
  /** @type {Promise<void>[]} */
  const pending = [];
  // A holder, not a `let`: the sends settle in callbacks, which flow analysis never follows.
  /** @type {{ failed: { error: unknown } | null }} */
  const state = { failed: null };
  /** @param {'touchStart' | 'touchMove' | 'touchEnd'} type @param {TouchPoint[]} points */
  const fire = (type, points) => {
    // Called at the step's due instant: a send deferred to a later microtask would go out after the next wait began.
    try {
      pending.push(
        Promise.resolve(send(type, points)).then(
          () => undefined,
          (error) => {
            state.failed ??= { error };
          },
        ),
      );
    } catch (error) {
      state.failed ??= { error };
    }
  };
  let late = 0;
  let worst = 0;
  /** @param {number} due */
  const until = async (due) => {
    let lag = now() - due;
    while (lag < 0) {
      await wait(-lag);
      lag = now() - due;
    }
    if (lag > step) late++;
    worst = Math.max(worst, lag);
  };
  const t0 = now();
  fire('touchStart', plan.start);
  let k = 1;
  for (const points of plan.moves) {
    await until(t0 + k * step);
    if (state.failed !== null) break;
    fire('touchMove', points);
    k++;
  }
  await until(t0 + k * step);
  fire('touchEnd', []);
  await Promise.all(pending);
  if (state.failed !== null) throw state.failed.error;
  return { steps: k + 1, late, worst };
};

/** The pointers a leg lifts at its release: a pan's one, a pinch's two. @param {Leg} leg @returns {number} */
export const pointersOf = (leg) => (leg.kind === 'pinch' ? 2 : 1);

/**
 * The page must see a leg's release within this (c2i G10): the drain's bound, because the release queues behind the
 * renderer's own frames, which last 0.3–2.2 s on the Cytoscape adapter at 4× CPU (a 2 s bound refused its first pinch).
 */
export const RELEASE_TIMEOUT = 20_000;

/**
 * c2i G10: a leg ends once the page has seen its release — its pointer releases (`pointerup` or `pointercancel`, as the
 * renderers read them) grown by the leg's pointers since `before` — so its end mark never precedes the release; the
 * stream's ack is no witness of it. `waitFor(count, timeout)` resolves once the page has seen `count` releases and rejects
 * past `timeout` ms. Null = released, else the fault.
 *
 * @param {(count: number, timeout: number) => Promise<unknown>} waitFor
 * @param {number} i
 * @param {Leg} leg
 * @param {number} before the releases the page had seen before the leg
 * @returns {Promise<string | null>}
 */
export const releaseFault = async (waitFor, i, leg, before) => {
  try {
    await waitFor(before + pointersOf(leg), RELEASE_TIMEOUT);
    return null;
  } catch {
    return `leg ${String(i)} release never delivered`;
  }
};

/**
 * c2i G9: a run's start delays, seeded (mulberry32), each uniform in [0, period) — so every arm meets one start-phase
 * distribution against the display by design, never a phase its own timing settles into.
 *
 * @param {number} seed
 * @returns {(period: number) => number}
 */
export const ditherStream = (seed) => {
  const random = generator(seed);
  return (period) => random() * period;
};
