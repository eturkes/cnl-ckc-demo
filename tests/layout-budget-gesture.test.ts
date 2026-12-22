import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ditherStream,
  legPlan,
  NEAR_SPAN,
  panPlan,
  pinchPlan,
  play,
  pointersOf,
  RELEASE_TIMEOUT,
  releaseFault,
  stepOf,
  type Leg,
  type Plan,
  type TouchPoint,
} from '../tools/layout-budget/gesture.mjs';
import { holds } from './support/property';

// c2i (.agent/contracts/c2i.md) G1–G4: the harness's own touch stream — a pan or pinch planned as touch steps, sent on an
// absolute grid of half the display period, a late step sent late and never dropped, every ack awaited after the release.

const T = 1000 / 60;
const STEP = T / 2;
const C = { x: 187.5, y: 300 };
const near = (a: number, b: number, eps = 1e-9) =>
  Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const spanOf = (points: readonly TouchPoint[]) => {
  const [a, b] = points;
  if (a === undefined || b === undefined) return NaN;
  return Math.hypot(a.x - b.x, a.y - b.y);
};
const midOf = (points: readonly TouchPoint[]) => ({
  x: points.reduce((s, p) => s + p.x, 0) / points.length,
  y: points.reduce((s, p) => s + p.y, 0) / points.length,
});

describe('G1 panPlan', () => {
  it('runs one pointer from its start to its end at the speed, one move a step (a 160 px pan at 40 px/s = 480)', () => {
    const plan = panPlan({ x: C.x + 80, y: C.y }, { x: C.x - 80, y: C.y }, 40, STEP);
    expect(plan.start).toEqual([{ x: C.x + 80, y: C.y, id: 1 }]);
    expect(plan.moves).toHaveLength(480);
    expect(plan.moves[0]).toEqual([{ x: C.x + 80 - 160 / 480, y: C.y, id: 1 }]);
    expect(plan.moves.at(-1)).toEqual([{ x: C.x - 80, y: C.y, id: 1 }]);
  });
  it('holds for any segment, speed and step: n = round(duration / step) >= 1, equal increments, the end exact', () => {
    const point = fc.record({
      x: fc.double({ min: -500, max: 500, noNaN: true }),
      y: fc.double({ min: -500, max: 500, noNaN: true }),
    });
    holds(
      fc.property(
        point,
        point,
        fc.double({ min: 20, max: 400, noNaN: true }),
        fc.double({ min: 4, max: 20, noNaN: true }),
        (from, to, speed, step) => {
          const plan = panPlan(from, to, speed, step);
          const n = Math.max(
            1,
            Math.round(((Math.hypot(to.x - from.x, to.y - from.y) / speed) * 1000) / step),
          );
          expect(plan.moves).toHaveLength(n);
          expect(plan.start).toEqual([{ ...from, id: 1 }]);
          expect(plan.moves.at(-1)).toEqual([{ ...to, id: 1 }]);
          let off = 0;
          plan.moves.forEach((m, k) => {
            const p = m[0];
            off =
              m.length !== 1 || p?.id !== 1
                ? Infinity
                : Math.max(
                    off,
                    Math.abs(p.x - (from.x + ((to.x - from.x) * (k + 1)) / n)),
                    Math.abs(p.y - (from.y + ((to.y - from.y) * (k + 1)) / n)),
                  );
          });
          expect(off).toBeLessThan(1e-9);
        },
      ),
    );
  });
  it('refuses a speed or step that is not a positive finite number, by name', () => {
    expect(() => panPlan(C, { x: 0, y: 0 }, 0, STEP)).toThrow(/speed 0/u);
    expect(() => panPlan(C, { x: 0, y: 0 }, 40, Number.NaN)).toThrow(/step NaN/u);
  });
});

describe('G2 pinchPlan', () => {
  it('opens two pointers about the centre from the near span to scale × it (scale > 1)', () => {
    const plan = pinchPlan(C, 1.495, 200, STEP);
    expect(plan.start).toEqual([
      { x: C.x, y: C.y - NEAR_SPAN / 2, id: 1 },
      { x: C.x, y: C.y + NEAR_SPAN / 2, id: 2 },
    ]);
    expect(near(spanOf(plan.moves.at(-1) ?? []), NEAR_SPAN * 1.495)).toBe(true);
    expect(plan.moves).toHaveLength(Math.round((((NEAR_SPAN * 0.495) / 200) * 1000) / STEP));
  });
  it('closes from near / scale to the near span (scale < 1)', () => {
    const plan = pinchPlan(C, 0.644, 200, STEP);
    expect(near(spanOf(plan.start), NEAR_SPAN / 0.644)).toBe(true);
    expect(near(spanOf(plan.moves.at(-1) ?? []), NEAR_SPAN)).toBe(true);
  });
  it('holds for any scale, speed and step: end span / start span = scale, the midpoint fixed, the span monotonic at the speed', () => {
    const scale = fc.oneof(
      fc.double({ min: 0.1, max: 0.999, noNaN: true }),
      fc.double({ min: 1.001, max: 10, noNaN: true }),
    );
    holds(
      fc.property(
        scale,
        fc.double({ min: 20, max: 1000, noNaN: true }),
        fc.double({ min: 4, max: 20, noNaN: true }),
        (s, speed, step) => {
          const plan = pinchPlan(C, s, speed, step);
          const steps = [plan.start, ...plan.moves];
          const spans = steps.map(spanOf);
          const first = spans[0] as number;
          const last = spans.at(-1) as number;
          expect(near(last / first, s, 1e-9)).toBe(true);
          expect(near(Math.min(first, last), NEAR_SPAN, 1e-9)).toBe(true);
          expect(plan.moves).toHaveLength(
            Math.max(2, Math.round(((Math.abs(last - first) / speed) * 1000) / step)),
          );
          const bad = steps.findIndex((m, k) => {
            const mid = midOf(m);
            const prev = spans[k - 1];
            const span = spans[k] as number;
            return (
              m.map((p) => p.id).join() !== '1,2' ||
              !near(mid.x, C.x) ||
              !near(mid.y, C.y) ||
              !m.every((p) => p.x === C.x) ||
              (prev !== undefined && (s > 1 ? !(span > prev) : !(span < prev)))
            );
          });
          expect(bad).toBe(-1);
          const end = s >= 1 ? NEAR_SPAN * s : NEAR_SPAN;
          expect(plan.moves.at(-1)).toEqual([
            { x: C.x, y: C.y - end / 2, id: 1 },
            { x: C.x, y: C.y + end / 2, id: 2 },
          ]);
        },
      ),
    );
  });
  it('refuses a speed or step that is not a positive finite number, by name', () => {
    expect(() => pinchPlan(C, 1.5, 0, STEP)).toThrow(/speed 0/u);
    expect(() => pinchPlan(C, 1.5, 200, Number.NaN)).toThrow(/step NaN/u);
  });
  it('refuses a scale that is not a positive finite number, by name', () => {
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY])
      expect(() => pinchPlan(C, bad, 200, STEP)).toThrow(new RegExp(`scale ${String(bad)}`, 'u'));
  });
});

describe('G3 legPlan', () => {
  it('reads a pan leg from its start through its distance, finger following the content (g4.md: + 80 px to − 80 px)', () => {
    const plan = legPlan(
      { kind: 'pan', params: { x: C.x + 80, y: C.y, xDistance: 160, yDistance: 0 } },
      T,
    );
    expect(plan).toEqual(panPlan({ x: C.x + 80, y: C.y }, { x: C.x - 80, y: C.y }, 40, STEP));
    const v = legPlan(
      { kind: 'pan', params: { x: C.x, y: C.y - 80, xDistance: 0, yDistance: -160 } },
      T,
    );
    expect(v.moves.at(-1)).toEqual([{ x: C.x, y: C.y + 80, id: 1 }]);
  });
  it('reads a pinch leg about its centre at its speed, the step half the period', () => {
    expect(legPlan({ kind: 'pinch', scale: 1.495, centre: C, speed: 200 }, T)).toEqual(
      pinchPlan(C, 1.495, 200, STEP),
    );
    expect(stepOf(T)).toBe(STEP);
  });
});

/**
 * A fake monotonic clock on whole milliseconds (an 8 ms step from t = 1000: every due time exact in binary): `wait`
 * advances it by what it is asked (`early` ms less where it asks more), never by nothing, plus any planted stall.
 */
const clock = (stalls: Map<number, number> = new Map(), early = 0) => {
  let t = 1000;
  let calls = 0;
  return {
    now: () => t,
    wait: async (ms: number) => {
      calls++;
      t += Math.max(ms > early ? ms - early : ms, 1e-9) + (stalls.get(calls) ?? 0);
      await Promise.resolve();
    },
  };
};
type Sent = { type: string; points: TouchPoint[]; at: number };
const recorder = (now: () => number, fail?: (k: number) => Error | null, sync = false) => {
  const sent: Sent[] = [];
  const acks: (() => void)[] = [];
  const send = (type: string, points: TouchPoint[]) => {
    sent.push({ type, points, at: now() });
    const err = fail?.(sent.length - 1) ?? null;
    if (err !== null && sync) throw err;
    if (err !== null) return Promise.reject(err);
    return new Promise<void>((resolve) => acks.push(resolve));
  };
  return { sent, acks, send };
};
const S8 = 8;
const plan4 = (): Plan => panPlan({ x: 100, y: 50 }, { x: 60, y: 50 }, 40, S8);
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('G4 play', () => {
  it('waits the lag still to run: a timer sleeping what it is asked lands each step on its due time (consultant-27 C005)', async () => {
    let t = 1000;
    const now = () => t;
    // A positive request sleeps exactly; a non-positive one, which a correct player never makes, still costs 3 ms.
    const wait = async (ms: number) => {
      t += ms > 0 ? ms : 3;
      await Promise.resolve();
    };
    const plan = panPlan({ x: 100, y: 50 }, { x: 99.68, y: 50 }, 40, S8);
    expect(plan.moves).toHaveLength(1);
    const r = recorder(now);
    const done = play(plan, { send: r.send, now, wait, step: S8 });
    await flush();
    expect(r.sent.map((s) => s.at)).toEqual([1000, 1008, 1016]);
    for (const ack of r.acks) ack();
    await expect(done).resolves.toEqual({ steps: 3, late: 0, worst: 0 });
  });
  it('sends the start, every move and the release in order, each at its due time on the absolute grid', async () => {
    const plan = plan4();
    const c = clock();
    const r = recorder(c.now);
    const done = play(plan, { send: r.send, now: c.now, wait: c.wait, step: S8 });
    // No ack yet: every step still goes out on time (no step waits on an earlier one's ack).
    await flush();
    expect(r.sent.map((s) => s.type)).toEqual([
      'touchStart',
      ...plan.moves.map(() => 'touchMove'),
      'touchEnd',
    ]);
    expect(r.sent.map((s) => s.points)).toEqual([plan.start, ...plan.moves, []]);
    const t0 = (r.sent[0] as Sent).at;
    expect(r.sent.map((s) => s.at)).toEqual(r.sent.map((_, k) => t0 + k * S8));
    let settled = false;
    void done.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);
    for (const ack of r.acks) ack();
    await expect(done).resolves.toEqual({ steps: plan.moves.length + 2, late: 0, worst: 0 });
  });
  it('sends a step due during a stall at once after it, in order, never dropped; late counts steps over one step late', async () => {
    const plan = plan4();
    const c = clock(new Map([[3, 50]]));
    const r = recorder(c.now);
    const done = play(plan, { send: r.send, now: c.now, wait: c.wait, step: S8 });
    await flush();
    for (const ack of r.acks) ack();
    const res = await done;
    expect(r.sent.map((s) => s.points)).toEqual([plan.start, ...plan.moves, []]);
    const t0 = (r.sent[0] as Sent).at;
    const lags = r.sent.map((s, k) => s.at - (t0 + k * S8));
    expect(lags.every((l) => l >= 0)).toBe(true);
    expect(res.worst).toBe(Math.max(...lags));
    expect(res.worst).toBe(50);
    expect(res.late).toBe(lags.filter((l) => l > S8).length);
    expect(res.late).toBe(6);
  });
  it('counts a step exactly one step late as on time (late = more than one step)', async () => {
    const c = clock(new Map([[3, S8]]));
    const r = recorder(c.now);
    const done = play(plan4(), { send: r.send, now: c.now, wait: c.wait, step: S8 });
    await flush();
    for (const ack of r.acks) ack();
    await expect(done).resolves.toMatchObject({ late: 0, worst: S8 });
  });
  it('never sends a step early: a wait that returns early is waited again', async () => {
    const c = clock(new Map(), 1.5);
    const r = recorder(c.now);
    const done = play(plan4(), { send: r.send, now: c.now, wait: c.wait, step: S8 });
    await flush();
    for (const ack of r.acks) ack();
    await done;
    const t0 = (r.sent[0] as Sent).at;
    r.sent.forEach((s, k) => expect(s.at).toBeGreaterThanOrEqual(t0 + k * S8));
  });
  it('rejects with the first failed send after lifting the pointers, sending no further move and leaving no unhandled rejection', async () => {
    const plan = plan4();
    for (const sync of [false, true]) {
      const c = clock();
      const boom = new Error(`target closed ${String(sync)}`);
      const r = recorder(c.now, (k) => (k === 3 ? boom : null), sync);
      const done = play(plan, { send: r.send, now: c.now, wait: c.wait, step: S8 });
      await flush();
      for (const ack of r.acks) ack();
      await expect(done).rejects.toBe(boom);
      expect(r.sent.at(-1)?.type).toBe('touchEnd');
      expect(r.sent.filter((s) => s.type === 'touchMove')).toHaveLength(3);
    }
  });
  it('refuses a step that is not a positive finite number, by name, sending nothing', async () => {
    const c = clock();
    const r = recorder(c.now);
    await expect(
      play(plan4(), { send: r.send, now: c.now, wait: c.wait, step: 0 }),
    ).rejects.toThrow(/step 0/u);
    expect(r.sent).toHaveLength(0);
  });
});

describe('c2i G10 the release witness', () => {
  const pan: Leg = { kind: 'pan', params: { x: 0, y: 0, xDistance: 160, yDistance: 0 } };
  const pinch: Leg = { kind: 'pinch', scale: 1.5, centre: { x: 0, y: 0 }, speed: 200 };
  it('a pan lifts one pointer, a pinch two', () => {
    expect(pointersOf(pan)).toBe(1);
    expect(pointersOf(pinch)).toBe(2);
  });
  it('waits for the releases seen before the leg plus its pointers, within the 20 s drain bound', async () => {
    const calls: [number, number][] = [];
    const waitFor = (count: number, timeout: number) => {
      calls.push([count, timeout]);
      return Promise.resolve();
    };
    expect(await releaseFault(waitFor, 3, pan, 7)).toBeNull();
    expect(await releaseFault(waitFor, 4, pinch, 8)).toBeNull();
    expect(calls).toEqual([
      [8, 20_000],
      [10, 20_000],
    ]);
    expect(RELEASE_TIMEOUT).toBe(20_000);
  });
  it('names the leg whose release never arrived', async () => {
    const never = () => Promise.reject(new Error('Timeout 2000ms exceeded'));
    expect(await releaseFault(never, 5, pinch, 0)).toBe('leg 5 release never delivered');
  });
});

describe('c2i G9 the start dither', () => {
  it('draws each delay in [0, T), one sequence per seed, another for the next seed', () => {
    holds(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 31 }),
        fc.double({ min: 1, max: 40, noNaN: true }),
        (seed, period) => {
          const a = ditherStream(seed);
          const b = ditherStream(seed);
          const xs = Array.from({ length: 24 }, () => a(period));
          expect(xs.every((x) => x >= 0 && x < period)).toBe(true);
          expect(Array.from({ length: 24 }, () => b(period))).toEqual(xs);
          const c = ditherStream(seed + 1);
          expect(Array.from({ length: 24 }, () => c(period))).not.toEqual(xs);
        },
      ),
    );
  });
  it('spreads uniformly: each tenth of T holds 8–12 % of 5,000 draws', () => {
    const next = ditherStream(20261117);
    const counts = Array.from({ length: 10 }, () => 0);
    for (let k = 0; k < 5000; k++) {
      const x = next(16.667);
      counts[Math.floor((x / 16.667) * 10)]! += 1;
    }
    expect(counts.every((n) => n >= 400 && n <= 600)).toBe(true);
  });
});
