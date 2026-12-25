import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  atomicWrite,
  attemptClass,
  calibrationLaunch,
  controlsLine,
  exitOf,
  overheadPooled,
  overheadRead,
  overheadSlots,
  overheadState,
  overheadStep,
  overheadVeto,
  parsePlant,
  recalibrate,
  referenceUsable,
  sessionEnd,
  sessionOpen,
  slotStep,
} from '../tools/layout-budget/runner.mjs';
import { holds } from './support/property';

// c2r (.agent/contracts/c2r.md) Interface: R1 BM6, R4 attempt classes, R6 sessions, R3 the reference protocol.

/** Nearest rank, written apart from stats.mjs: the value with ⌈p n⌉ − 1 values below it in sorted order. */
const rank = (xs: number[], p: number) =>
  [...xs].sort((a, b) => a - b)[Math.ceil(p * xs.length) - 1] as number;

describe('c2r R1 overheadState', () => {
  const at = (diff: number, base: number, n = 5) =>
    overheadState({
      traced: Array.from({ length: n }, () => base + diff),
      untraced: Array.from({ length: n }, () => base),
    });
  it('R1 E3: +1.8 ms at 30 ms and +2.5 ms at 60 ms exceed (the written OR); both boundaries stay ok', () => {
    expect(at(1.8, 30).state).toBe('exceeded');
    expect(at(2.5, 60).state).toBe('exceeded');
    expect(at(2, 40)).toEqual({ state: 'ok', median: 2, untraced: 40 });
    expect(at(1.9, 40).state).toBe('ok');
    expect(at(2.0001, 1000).state).toBe('exceeded');
    expect(at(1.5, 30).state).toBe('ok');
  });
  it('R1 the median is of the paired differences, the lower middle for even n', () => {
    expect(overheadState({ traced: [100, 102], untraced: [1, 100] })).toEqual({
      state: 'exceeded',
      median: 2,
      untraced: 1,
    });
    expect(overheadState({ traced: [101, 102, 103, 140], untraced: [100, 100, 100, 100] })).toEqual(
      { state: 'ok', median: 2, untraced: 100 },
    );
  });
  const unread = { state: 'unread', median: null, untraced: null };
  it.each([
    ['empty lists', [], []],
    ['different lengths', [1, 2], [1]],
    ['a NaN', [1, Number.NaN], [1, 1]],
    ['an infinite value', [Infinity, 1], [1, 1]],
    ['an overflowing difference', [1e308, 1e308], [-1e308, -1e308]],
    ['an untraced median of zero', [1, 1], [0, 0]],
    ['a negative untraced median', [1, 1], [-3, -3]],
  ])('R1 %s reads unread', (_what, traced, untraced) => {
    expect(overheadState({ traced, untraced })).toEqual(unread);
  });
  it('R1 agrees with an independent reading over finite samples', () => {
    holds(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: 1, max: 4000 }), fc.integer({ min: -200, max: 400 })), {
          minLength: 1,
          maxLength: 30,
        }),
        (pairs) => {
          const untraced = pairs.map(([u]) => u / 10);
          const traced = pairs.map(([u, d]) => u / 10 + d / 100);
          const median = rank(
            traced.map((t, i) => t - (untraced[i] as number)),
            0.5,
          );
          const base = rank(untraced, 0.5);
          expect(overheadState({ traced, untraced })).toEqual({
            state: median > 2 || median > 0.05 * base ? 'exceeded' : 'ok',
            median,
            untraced: base,
          });
        },
      ),
    );
  });
});

const admitted = (over: Record<string, unknown> = {}) => ({
  admitted: true,
  failed: null,
  reason: null,
  idle: 0.95,
  calibration: 452,
  reference: 452.8,
  referenceId: 'ref-a',
  telemetry: { noTurbo: '1', throttle: [0, 3, 0, 1] },
  ...over,
});
const refused = (failed: string, over: Record<string, unknown> = {}) =>
  admitted({ admitted: false, failed, reason: failed, ...over });
const slot = { count: 2, referenceId: 'ref-a', arms: ['gl2', 'sigma'] };
const good = () => ({
  code: 'ok',
  units: [
    { arm: 'gl2', missed: 3, slots: 400, worst: 33 },
    { arm: 'sigma', missed: 5, slots: 401, worst: 50 },
  ] as object[],
  before: admitted(),
  after: admitted(),
  modes: ['1', '1', '1'] as (string | null)[],
});
const host = () => ({
  ...good(),
  code: 'host-after',
  after: refused('idle', { calibration: null }),
});

describe('c2r R4 attemptClass', () => {
  it('a clean admitted batch binds; an after-check idle miss alone is a host void', () => {
    expect(attemptClass(good(), slot)).toEqual({ cls: 'bound', reason: null });
    expect(attemptClass(host(), slot)).toEqual({ cls: 'host', reason: 'idle' });
  });
  const cases: [string, () => object, string][] = [
    ['1 an unknown code', () => ({ ...good(), code: 'inconclusive' }), 'status'],
    [
      '2 a refused unit',
      () => ({ ...good(), units: [{ arm: 'gl2', refused: '' }, good().units[1]] }),
      'refused',
    ],
    ['3 gpu before', () => ({ ...good(), code: 'gpu-before', after: null }), 'gpu'],
    ['3 gpu after', () => ({ ...good(), code: 'gpu-after' }), 'gpu'],
    ['3 refresh', () => ({ ...good(), code: 'refresh' }), 'refresh'],
    ['3 settle', () => ({ ...good(), code: 'settle' }), 'settle'],
    ['3 error', () => ({ ...good(), code: 'error' }), 'error'],
    [
      '4 a before-wait ended on idle',
      () => ({ ...good(), code: 'host-before', before: refused('idle'), after: null, units: [] }),
      'before-idle-deadline',
    ],
    [
      '4 a before-check on calibration',
      () => ({
        ...good(),
        code: 'host-before',
        before: refused('calibration'),
        after: null,
        units: [],
      }),
      'calibration',
    ],
    [
      '4 a before-check on closure',
      () => ({
        ...good(),
        code: 'host-before',
        before: refused('closure'),
        after: null,
        units: [],
      }),
      'closure',
    ],
    [
      '4 host-before with no record',
      () => ({ ...good(), code: 'host-before', before: null, after: null }),
      'record',
    ],
    ['5 ok without a before-check', () => ({ ...good(), before: null }), 'record'],
    ['5 ok whose before-check refused', () => ({ ...good(), before: refused('idle') }), 'record'],
    ['5 ok without an after-check', () => ({ ...good(), after: null }), 'record'],
    [
      '5 admitted with a failure',
      () => ({ ...good(), after: admitted({ failed: 'idle' }) }),
      'record',
    ],
    [
      '5 refused with no failure',
      () => ({ ...host(), after: refused('idle', { failed: null }) }),
      'record',
    ],
    ['6 a missing unit', () => ({ ...good(), units: good().units.slice(1) }), 'units'],
    ['6 an extra unit', () => ({ ...good(), units: [...good().units, { arm: 'gl2' }] }), 'units'],
    ['6 a unit that is no object', () => ({ ...good(), units: [good().units[0], null] }), 'units'],
    [
      '6 arms out of the planned order',
      () => ({ ...good(), units: [...good().units].reverse() }),
      'units',
    ],
    [
      '7 another reference before',
      () => ({ ...good(), before: admitted({ referenceId: 'ref-b' }) }),
      'reference',
    ],
    [
      '7 another reference after',
      () => ({ ...good(), after: admitted({ referenceId: 'ref-b' }) }),
      'reference',
    ],
    [
      '7 the after-check refused the reference',
      () => ({ ...host(), after: refused('reference') }),
      'reference',
    ],
    [
      '7 the after-check refused the closure',
      () => ({ ...host(), after: refused('closure') }),
      'closure',
    ],
    ['8 no mode sample', () => ({ ...good(), modes: [] }), 'mode'],
    ['8 the mode flipped inside the batch', () => ({ ...good(), modes: ['1', '0', '1'] }), 'mode'],
    [
      '8 the mode changed by the after-check',
      () => ({
        ...good(),
        after: admitted({ telemetry: { noTurbo: '0', throttle: [0, 3, 0, 1] } }),
      }),
      'mode',
    ],
    [
      '9 an unreadable throttle counter',
      () => ({
        ...good(),
        after: admitted({ telemetry: { noTurbo: '1', throttle: [0, null, 0, 1] } }),
      }),
      'unread',
    ],
    [
      '9 a CPU missing from the roster',
      () => ({ ...good(), after: admitted({ telemetry: { noTurbo: '1', throttle: [0, 3, 0] } }) }),
      'unread',
    ],
    [
      '9 an empty roster',
      () => ({
        ...good(),
        before: admitted({ telemetry: { noTurbo: '1', throttle: [] } }),
        after: admitted({ telemetry: { noTurbo: '1', throttle: [] } }),
      }),
      'unread',
    ],
    [
      '9 a throttle rise',
      () => ({
        ...good(),
        after: admitted({ telemetry: { noTurbo: '1', throttle: [0, 4, 0, 1] } }),
      }),
      'throttle',
    ],
    ['10 ok whose after-check refused', () => ({ ...good(), after: refused('idle') }), 'record'],
    [
      '11 host-after whose after-check admitted',
      () => ({ ...host(), after: admitted() }),
      'record',
    ],
    [
      '11 an after-check calibration miss',
      () => ({ ...host(), after: refused('calibration') }),
      'calibration',
    ],
    ['11 an after-check unread value', () => ({ ...host(), after: refused('unread') }), 'unread'],
  ];
  it.each(cases)('clause %s → terminal', (_what, make, reason) => {
    expect(attemptClass(make() as never, slot)).toEqual({ cls: 'terminal', reason });
  });
  it.each([
    [
      'a refusal outranks a host miss',
      { ...host(), units: [{ arm: 'gl2', refused: 'x' }, good().units[1]] },
      'refused',
    ],
    [
      'a refusal outranks a GPU miss',
      { ...good(), code: 'gpu-after', units: [{ arm: 'gl2', refused: 'x' }, good().units[1]] },
      'refused',
    ],
    [
      'an unknown code outranks a refusal',
      { ...good(), code: '?', units: [{ refused: 'x' }] },
      'status',
    ],
    ['a GPU miss outranks a missing unit', { ...good(), code: 'gpu-after', units: [] }, 'gpu'],
    [
      'a missing unit outranks a changed reference',
      { ...good(), units: [], after: admitted({ referenceId: 'ref-b' }) },
      'units',
    ],
    [
      'a changed reference outranks a mode flip',
      { ...good(), modes: ['0'], after: admitted({ referenceId: 'ref-b' }) },
      'reference',
    ],
    [
      'a mode flip outranks a throttle rise',
      {
        ...good(),
        modes: ['0'],
        after: admitted({ telemetry: { noTurbo: '1', throttle: [9, 9, 9, 9] } }),
      },
      'mode',
    ],
    [
      'a throttle rise outranks the host void',
      {
        ...host(),
        after: refused('idle', { telemetry: { noTurbo: '1', throttle: [1, 3, 0, 1] } }),
      },
      'throttle',
    ],
  ])('precedence: %s', (_what, attempt, reason) => {
    expect(attemptClass(attempt as never, slot)).toEqual({ cls: 'terminal', reason });
  });
  it("the class never reads a unit's payload", () => {
    holds(
      fc.property(
        fc.array(
          fc.dictionary(
            fc.string().filter((k) => k !== 'refused' && k !== 'arm'),
            fc.anything(),
          ),
          { minLength: 2, maxLength: 2 },
        ),
        fc.boolean(),
        (payloads, isHost) => {
          const base = isHost ? host() : good();
          const units = payloads.map((p, i) => ({ ...p, arm: slot.arms[i] }));
          expect(attemptClass({ ...base, units }, slot)).toEqual(attemptClass(base, slot));
        },
      ),
    );
  });
  it('a slot without a planned order checks the count alone', () => {
    expect(
      attemptClass({ ...good(), units: [{ schedule: 1 }] }, { count: 1, referenceId: 'ref-a' }),
    ).toEqual({ cls: 'bound', reason: null });
  });
});

describe('c2r R4 + R6 slotStep and sessionEnd', () => {
  it('slotStep binds, retries a host void below the cap, stops at it, stops on a terminal with its reason', () => {
    expect(slotStep(1, { cls: 'bound', reason: null })).toEqual({ action: 'bind', reason: null });
    expect(slotStep(4, { cls: 'bound', reason: null })).toEqual({ action: 'bind', reason: null });
    expect(slotStep(1, { cls: 'host', reason: 'idle' })).toEqual({
      action: 'retry',
      reason: 'idle',
    });
    expect(slotStep(3, { cls: 'host', reason: 'idle' })).toEqual({
      action: 'retry',
      reason: 'idle',
    });
    expect(slotStep(4, { cls: 'host', reason: 'idle' })).toEqual({
      action: 'stop',
      reason: 'slot-void-cap',
    });
    expect(slotStep(5, { cls: 'host', reason: 'idle' })).toEqual({
      action: 'stop',
      reason: 'slot-void-cap',
    });
    expect(slotStep(2, { cls: 'host', reason: 'idle' }, 2)).toEqual({
      action: 'stop',
      reason: 'slot-void-cap',
    });
    expect(slotStep(1, { cls: 'terminal', reason: 'refused' })).toEqual({
      action: 'stop',
      reason: 'refused',
    });
  });
  it.each([[0], [1.5], [-1], [Number.NaN]])('slotStep refuses attempt %s', (n) => {
    expect(() => slotStep(n, { cls: 'bound', reason: null })).toThrow(TypeError);
  });
  it('slotStep refuses a bad cap or class', () => {
    expect(() => slotStep(1, { cls: 'bound', reason: null }, 0)).toThrow(TypeError);
    expect(() => slotStep(1, { cls: 'void' as never, reason: null })).toThrow(TypeError);
  });
  it('sessionEnd restarts the host-exhausted reasons below the session cap alone', () => {
    for (const reason of ['slot-void-cap', 'before-idle-deadline', 'session-cap-host']) {
      expect(sessionEnd(reason, 1)).toBe('restart');
      expect(sessionEnd(reason, 2)).toBe('restart');
      expect(sessionEnd(reason, 3)).toBe('final');
      expect(sessionEnd(reason, 0)).toBe('final');
      expect(sessionEnd(reason, 1.5)).toBe('final');
      expect(sessionEnd(reason, 4, 5)).toBe('restart');
    }
    for (const reason of [
      'session-cap',
      'refused',
      'control',
      'mode',
      'throttle',
      'reference',
      'record',
      'idle',
    ])
      expect(sessionEnd(reason, 1)).toBe('final');
  });
});

/** A fake host: a clock moved by sleep alone, scripted idle + calibration readings, a Map store. */
const fakeHost = ({
  idles = [] as number[],
  medians = [] as number[],
  throttles = [] as (number | null)[][],
  closures = [] as object[],
  stored = {},
  failAt = -1,
} = {}) => {
  let clock = 1000;
  let calls = 0;
  const store = new Map<string, unknown>(Object.entries(stored));
  const sleeps: number[] = [];
  const log: string[] = [];
  let i = 0;
  let c = 0;
  let t = 0;
  let k = 0;
  const deps = {
    now: () => clock,
    wall: () => `wall-${clock}`,
    sleep: (ms: number) => {
      sleeps.push(ms);
      clock += ms;
      return Promise.resolve();
    },
    idle: () => {
      log.push(`idle@${clock}`);
      clock += 5000;
      return Promise.resolve(idles[i++] ?? 0.95);
    },
    calibrate: () => {
      if (calls++ === failAt) throw new Error('child died');
      log.push(`calibrate@${clock}`);
      clock += 2300;
      const m = medians[c++] ?? 452;
      return { median: m, runs: [m - 2, m - 1, m, m + 1, m + 2] };
    },
    throttle: () => throttles[t++] ?? [0, 3, 0, 1],
    closure: () => closures[k++] ?? { host: 'h', noTurbo: '1' },
    store: {
      exists: (n: string) => store.has(n),
      read: (n: string) => store.get(n),
      write: (n: string, v: unknown) => {
        log.push(`write ${n}@${clock}`);
        store.set(n, structuredClone(v));
      },
      rename: (a: string, b: string) => {
        if (!store.has(a)) throw new Error(`no ${a}`);
        store.set(b, store.get(a));
        store.delete(a);
      },
    },
  };
  return { deps, store, sleeps, log };
};
const names = (store: Map<string, unknown>) =>
  [...store.keys()].map((n) => n.replace(/-\d+$/u, '-<ms>')).sort();

describe('c2r R3 recalibrate', () => {
  it('R3 a quiet host promotes the candidate: three blocks a gap apart, the candidate, the held-out a gap after its write', async () => {
    const h = fakeHost({
      medians: [452.8, 452.7, 453.0, 452.9, 452.6],
      stored: { reference: { old: true } },
    });
    const r = await recalibrate(h.deps, { settle: 180000 });
    expect(r).toMatchObject({ pass: true, canRetry: false, reason: null });
    expect(names(h.store)).toEqual(['reference', 'reference.archived-<ms>']);
    const ref = h.store.get('reference') as {
      median: number;
      version: number;
      protocol: { verdict: string; blocks: { start: number }[] };
    };
    expect(ref.median).toBe(452.9);
    expect(ref.version).toBe(1);
    expect(ref.protocol.verdict).toBe('pass');
    expect(referenceUsable(ref)).toBeNull();
    const t1 = 1000 + 180000;
    expect(ref.protocol.blocks.map((b) => b.start)).toEqual([t1, t1 + 60000, t1 + 120000]);
    const write = h.log.find((l) => l.startsWith('write candidate@')) as string;
    const tc = Number(write.split('@')[1]);
    const held = h.log.filter((l) => l.startsWith('idle@')).map((l) => Number(l.split('@')[1]))[8];
    expect(held).toBe(tc + 60000);
    expect(h.sleeps[0]).toBe(180000);
    expect(r.record.drift).toBeCloseTo(452.6 / 452.9 - 1, 12);
  });
  it('R3 a stale candidate is set aside first, the old reference archived', async () => {
    const h = fakeHost({ stored: { candidate: { stale: true }, reference: { legacy: true } } });
    const r = await recalibrate(h.deps, { settle: 0 });
    expect(r.pass).toBe(true);
    expect(names(h.store)).toEqual([
      'candidate.stale-<ms>',
      'reference',
      'reference.archived-<ms>',
    ]);
    expect(r.record.stale).toMatch(/^candidate\.stale-\d+$/u);
    expect(r.record.archived).toMatch(/^reference\.archived-\d+$/u);
  });
  const misses: [string, Parameters<typeof fakeHost>[0], string, boolean, boolean][] = [
    ['an idle miss before block 2', { idles: [0.95, 0.95, 0.89] }, 'idle', true, false],
    [
      'an idle miss after the candidate',
      { idles: [0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.5] },
      'idle',
      true,
      false,
    ],
    [
      'an idle miss in the held-out block',
      { idles: [0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.95, 0.8] },
      'idle',
      true,
      true,
    ],
    ['a non-finite idle reading', { idles: [Number.NaN] }, 'unread', false, false],
    ['a spread past 1.02', { medians: [440, 452, 453] }, 'spread', false, false],
    [
      'a held-out block 5.1 % off',
      { medians: [452, 452, 452, 452, 475.1] },
      'held-out',
      false,
      true,
    ],
    [
      'a throttle rise',
      {
        throttles: [
          [0, 3, 0, 1],
          [0, 3, 0, 1],
          [0, 4, 0, 1],
        ],
      },
      'throttle',
      false,
      false,
    ],
    [
      'an unreadable counter',
      {
        throttles: [
          [0, 3, 0, 1],
          [0, null, 0, 1],
        ],
      },
      'unread',
      false,
      false,
    ],
    ['an empty base roster', { throttles: [[]] }, 'unread', false, false],
    [
      'a closure change',
      {
        closures: [
          { host: 'h', noTurbo: '1' },
          { host: 'h', noTurbo: '0' },
        ],
      },
      'closure',
      false,
      false,
    ],
    ['a non-finite calibration', { medians: [Number.NaN] }, 'calibration', false, false],
    ['a calibration of zero', { medians: [452, 0] }, 'calibration', false, false],
    ['a throwing calibration', { failAt: 4 }, 'exception: child died', false, true],
  ];
  it.each(misses)('R3 %s leaves no reference', async (_what, host2, reason, canRetry, rejected) => {
    const h = fakeHost({ ...host2, stored: { reference: { old: true } } });
    const r = await recalibrate(h.deps, { settle: 0 });
    expect(r).toMatchObject({ pass: false, canRetry, reason });
    expect(r.record.verdict).toBe('fail');
    expect(h.store.has('reference')).toBe(false);
    expect(h.store.has('candidate')).toBe(false);
    expect(names(h.store).includes('candidate.rejected-<ms>')).toBe(rejected);
  });
  it('R3 a non-idle fault outranks an idle miss in the same block', async () => {
    const h = fakeHost({ idles: [0.5], medians: [Number.NaN] });
    expect(await recalibrate(h.deps, { settle: 0 })).toMatchObject({
      reason: 'calibration',
      canRetry: false,
    });
  });
  it('R3 the held-out tolerance is inclusive (figures exact in binary)', async () => {
    const at = async (held: number) =>
      (
        await recalibrate(fakeHost({ medians: [400, 400, 400, 400, held] }).deps, {
          settle: 0,
          tolerance: 0.25,
        })
      ).pass;
    expect(await at(500)).toBe(true);
    expect(await at(300)).toBe(true);
    expect(await at(500.001)).toBe(false);
    expect(await at(299.999)).toBe(false);
  });
  it.each([
    [{}],
    [{ settle: -1 }],
    [{ settle: Number.NaN }],
    [{ settle: 0, gap: -1 }],
    [{ settle: 0, spread: 1 }],
    [{ settle: 0, tolerance: 0 }],
    [{ settle: 0, tolerance: 1 }],
    [{ settle: 0, idleMin: 0 }],
    [{ settle: 0, idleMin: 1.1 }],
  ])('R3 options %j throw before any dep is called', (options) => {
    const h = fakeHost();
    expect(() => recalibrate(h.deps, options as never)).toThrow();
    expect(h.log).toEqual([]);
    expect(h.sleeps).toEqual([]);
  });
});

interface Ref {
  median: number;
  runs: number[];
  closure: object;
  version: number;
  protocol: {
    verdict: string;
    blocks: { median: number }[];
    drift: number;
    heldOut: { median: number };
  };
}

describe('c2r R3 referenceUsable', () => {
  const passing = async () => {
    const h = fakeHost({ medians: [452.8, 452.7, 453.0, 452.9, 452.6] });
    await recalibrate(h.deps, { settle: 0 });
    return structuredClone(h.store.get('reference')) as Ref;
  };
  it('reasons: absent, legacy, malformed, failed', async () => {
    expect(referenceUsable(null)).toBe('absent');
    expect(referenceUsable(undefined)).toBe('absent');
    expect(referenceUsable({ median: 377.8, runs: [1, 2, 3, 4, 5], closure: {} })).toBe('legacy');
    expect(referenceUsable('x')).toMatch(/^malformed: /u);
    const r = await passing();
    expect(referenceUsable({ ...r, median: -1 })).toMatch(/^malformed: /u);
    expect(referenceUsable({ ...r, runs: [1, 2, 3] })).toMatch(/^malformed: /u);
    expect(referenceUsable({ ...r, version: 2 })).toMatch(/^malformed: /u);
    expect(referenceUsable({ ...r, protocol: { ...r.protocol, verdict: 'fail' } })).toBe('failed');
  });
  it('fabricated evidence is inconsistent', async () => {
    const r = await passing();
    expect(referenceUsable(r)).toBeNull();
    const blocks = r.protocol.blocks.map((b, i) => (i === 0 ? { ...b, median: 400 } : b));
    expect(referenceUsable({ ...r, protocol: { ...r.protocol, blocks } })).toMatch(
      /^inconsistent: /u,
    );
    expect(referenceUsable({ ...r, protocol: { ...r.protocol, drift: 0 } })).toMatch(
      /^inconsistent: /u,
    );
    expect(
      referenceUsable({
        ...r,
        protocol: {
          ...r.protocol,
          heldOut: { ...r.protocol.heldOut, median: 500 },
          drift: 500 / r.median - 1,
        },
      }),
    ).toMatch(/^inconsistent: /u);
    expect(referenceUsable({ ...r, closure: { host: 'other' } })).toMatch(/^inconsistent: /u);
    expect(referenceUsable({ ...r, median: r.median + 1, runs: r.runs.map((x) => x + 1) })).toMatch(
      /^inconsistent: /u,
    );
    expect(referenceUsable({ ...r, runs: r.runs.map((x, i) => (i === 2 ? x + 0.5 : x)) })).toMatch(
      /^inconsistent: /u,
    );
    // Every published field is the candidate's own (consultant-20 r2 K3): a reordered list that keeps its middle still
    // differs from the candidate's runs.
    expect(
      referenceUsable({ ...r, runs: [...r.runs].reverse().map((x, i) => (i === 0 ? x + 50 : x)) }),
    ).toBe('inconsistent: candidate');
    expect(referenceUsable({ ...r, protocol: { ...r.protocol, spread: 1.5 } })).toBe(
      'inconsistent: spread',
    );
  });
});

describe('c2r R5 atomicWrite', () => {
  it('writes a temp file beside the target, then renames it over the target', () => {
    const calls: string[][] = [];
    atomicWrite(
      {
        writeFileSync: (p: string, t: string) => calls.push(['write', p, t]),
        renameSync: (a: string, b: string) => calls.push(['rename', a, b]),
      },
      '/x/run.json',
      'T',
    );
    expect(calls).toHaveLength(2);
    const [w, r] = calls as [string[], string[]];
    expect(w[0]).toBe('write');
    expect(w[1]).toMatch(/^\/x\/run\.json\.tmp-\d+-\d+$/u);
    expect(w[2]).toBe('T');
    expect(r).toEqual(['rename', w[1], '/x/run.json']);
  });
  it('a write that throws never reaches the rename, leaving the target as it was', () => {
    const calls: string[] = [];
    expect(() =>
      atomicWrite(
        {
          writeFileSync: () => {
            throw new Error('disk full');
          },
          renameSync: () => calls.push('rename'),
        },
        '/x/run.json',
        'T',
      ),
    ).toThrow('disk full');
    expect(calls).toEqual([]);
  });
  it('two writes use two temp names', () => {
    const temps: string[] = [];
    const fs = { writeFileSync: (p: string) => temps.push(p), renameSync: () => undefined };
    atomicWrite(fs, '/x/a', '1');
    atomicWrite(fs, '/x/a', '2');
    expect(new Set(temps).size).toBe(2);
  });
});

describe('c2r R8 parsePlant', () => {
  it('reads <slot>:<attempt>[:refused] and nothing else', () => {
    expect(parsePlant(undefined)).toBeNull();
    expect(parsePlant('')).toBeNull();
    expect(parsePlant('planned:3:1')).toEqual({ slot: 'planned:3', attempt: 1, refused: false });
    expect(parsePlant('planned:5:1:refused')).toEqual({
      slot: 'planned:5',
      attempt: 1,
      refused: true,
    });
    expect(parsePlant('lock:2')).toEqual({ slot: 'lock', attempt: 2, refused: false });
    expect(parsePlant('overhead:gl2sheet:1')).toEqual({
      slot: 'overhead:gl2sheet',
      attempt: 1,
      refused: false,
    });
    expect(parsePlant('control:4:4:refused')).toEqual({
      slot: 'control:4',
      attempt: 4,
      refused: true,
    });
    for (const bad of [
      'planned:3',
      'planned:0:1',
      'planned:3:0',
      'planned:3:1:void',
      'lock',
      'block:1:1',
      ' planned:1:1',
      'planned:1:1 ',
    ])
      expect(() => parsePlant(bad)).toThrow(/LAYOUT_BUDGET_PLANT/u);
  });
});

describe('c2r R6 sessionOpen', () => {
  const m = { arms: ['gl2', 'sigma'], seed: 1, development: false };
  const terminal = (k: number, restart: boolean, reason = 'slot-void-cap') => ({
    k,
    state: 'terminal',
    restart,
    reason,
    alive: false,
  });
  it('a fresh experiment opens session 1; a restartable terminal opens the next with an equal manifest', () => {
    expect(sessionOpen([], m, null)).toEqual({ k: 1 });
    expect(sessionOpen([terminal(1, true)], { ...m }, m)).toEqual({ k: 2 });
    expect(sessionOpen([terminal(1, true), terminal(2, true)], m, m)).toEqual({ k: 3 });
  });
  it('refuses after a completed, final, running, unreadable or spent session, or on a changed manifest', () => {
    const refused = (r: ReturnType<typeof sessionOpen>) => ('refused' in r ? r.refused : 'opened');
    expect(
      refused(sessionOpen([{ k: 1, state: 'completed', restart: false, alive: false }], m, m)),
    ).toMatch(/completed/u);
    expect(refused(sessionOpen([terminal(1, false, 'refused')], m, m))).toMatch(
      /final \(refused\)/u,
    );
    expect(
      refused(sessionOpen([{ k: 1, state: 'running', restart: false, alive: false }], m, m)),
    ).toMatch(/no live process/u);
    expect(
      refused(sessionOpen([{ k: 1, state: 'running', restart: false, alive: true }], m, m)),
    ).toMatch(/is running/u);
    expect(
      refused(sessionOpen([{ k: 1, state: 'unreadable', restart: false, alive: false }], m, m)),
    ).toMatch(/unreadable/u);
    expect(
      refused(sessionOpen([terminal(1, true), terminal(2, true), terminal(3, true)], m, m)),
    ).toMatch(/spent/u);
    expect(refused(sessionOpen([terminal(1, true)], { ...m, development: true }, m))).toMatch(
      /differs .* at development/u,
    );
    expect(refused(sessionOpen([terminal(1, true)], { ...m, seed: 2 }, m))).toMatch(/at seed/u);
    expect(refused(sessionOpen([terminal(1, true)], m, null))).toMatch(/manifest/u);
    expect(refused(sessionOpen([], m, m))).toMatch(/manifest/u);
    expect(refused(sessionOpen([terminal(2, true)], m, m))).toMatch(/numbered/u);
  });
  it('key order never decides equality', () => {
    expect(
      sessionOpen([terminal(1, true)], { development: false, seed: 1, arms: ['gl2', 'sigma'] }, m),
    ).toEqual({ k: 2 });
    expect('refused' in sessionOpen([terminal(1, true)], { ...m, arms: ['sigma', 'gl2'] }, m)).toBe(
      true,
    );
  });
});

describe('c2r R3 calibrationLaunch', () => {
  const miss = (canRetry: boolean, cause: string | null = null) => ({
    pass: false,
    canRetry,
    reason: canRetry ? 'idle' : 'spread',
    cause,
  });
  const pass = { pass: true, canRetry: false, reason: null, cause: null };
  it('no attempt, a pass, or a retryable miss under six: go', () => {
    expect(calibrationLaunch([], undefined)).toBeNull();
    expect(calibrationLaunch([miss(false), pass], undefined)).toBeNull();
    expect(
      calibrationLaunch([pass, ...Array.from({ length: 5 }, () => miss(true))], undefined),
    ).toBeNull();
  });
  it('the latest attempt not retryable: refused until a cause names what changed', () => {
    expect(calibrationLaunch([pass, miss(false)], undefined)).toMatch(/--cause/u);
    expect(calibrationLaunch([pass, miss(false)], 'turbo off after a firmware update')).toBeNull();
    expect(calibrationLaunch([pass, miss(false)], '  ')).toMatch(/--cause/u);
  });
  it('six consecutive retryable misses since the last pass or cause: refused', () => {
    const six = Array.from({ length: 6 }, () => miss(true));
    expect(calibrationLaunch([pass, ...six], undefined)).toMatch(/6 consecutive/u);
    expect(calibrationLaunch(six, undefined)).toMatch(/6 consecutive/u);
    expect(calibrationLaunch([pass, ...six], 'the foreign compile ended')).toBeNull();
    // A cause opens a new count: the attempt that carried it counts as the first of it.
    expect(
      calibrationLaunch(
        [...six, miss(true, 'quiet window'), ...Array.from({ length: 4 }, () => miss(true))],
        undefined,
      ),
    ).toBeNull();
    expect(
      calibrationLaunch(
        [...six, miss(true, 'quiet window'), ...Array.from({ length: 5 }, () => miss(true))],
        undefined,
      ),
    ).toMatch(/6 consecutive/u);
  });
});

describe('c2r A2 survivor cases (consultant-21 rulings)', () => {
  const ref = async () => {
    const h = fakeHost({ medians: [452.8, 452.7, 453.0, 452.9, 452.6] });
    await recalibrate(h.deps, { settle: 0 });
    return structuredClone(h.store.get('reference')) as Ref;
  };
  it('R002 a sparse traced list is unread: every index pairs', () => {
    const traced = new Array<number>(2);
    traced[0] = 2;
    expect(overheadState({ traced, untraced: [1, 1] })).toEqual({
      state: 'unread',
      median: null,
      untraced: null,
    });
  });
  it('R010 clause 5 outranks 6: a refused after-check naming no failure, beside short units, reads record', () => {
    const attempt = {
      ...good(),
      code: 'host-after',
      after: admitted({ admitted: false, failed: null }),
      units: good().units.slice(0, 1),
    };
    expect(attemptClass(attempt, slot)).toEqual({ cls: 'terminal', reason: 'record' });
  });
  it('R015 R017 clause 7 outranks 8: an after-check reference or closure failure beside a mode change', () => {
    for (const failed of ['reference', 'closure'])
      expect(
        attemptClass(
          { ...good(), code: 'host-after', after: refused(failed), modes: ['1', '0'] },
          slot,
        ),
      ).toEqual({ cls: 'terminal', reason: failed });
  });
  it('R028 idleMin 1 admits a host idle throughout', async () => {
    const h = fakeHost({ idles: Array.from({ length: 10 }, () => 1) });
    expect(await recalibrate(h.deps, { settle: 0, idleMin: 1 })).toMatchObject({ pass: true });
  });
  it('R030 a held-out idle miss whose candidate cannot be set aside is no retryable miss', async () => {
    const h = fakeHost({ idles: [...Array.from({ length: 8 }, () => 0.95), 0.5, 0.95] });
    const rename = h.deps.store.rename;
    h.deps.store.rename = (a: string, b: string) => {
      if (b.startsWith('candidate.rejected-')) throw new Error('cleanup blocked');
      rename(a, b);
    };
    const r = await recalibrate(h.deps, { settle: 0 });
    expect(r).toMatchObject({ pass: false, canRetry: false });
    expect(r.reason).toMatch(/^idle; the candidate stayed: cleanup blocked$/u);
    expect(r.record.canRetry).toBe(false);
  });
  it('R032 an unreadable BASE roster is unread, never a throttle change', async () => {
    const h = fakeHost({ throttles: [[0, null], ...Array.from({ length: 12 }, () => [0, 5])] });
    expect(await recalibrate(h.deps, { settle: 0 })).toMatchObject({
      pass: false,
      reason: 'unread',
    });
    expect(h.store.has('reference')).toBe(false);
  });
  it('R033 a zero gap never sleeps backwards past a start already reached', async () => {
    const h = fakeHost();
    const sleep = h.deps.sleep;
    h.deps.sleep = (ms: number) => {
      if (ms < 0) throw new Error(`negative sleep ${String(ms)}`);
      return sleep(ms);
    };
    expect(await recalibrate(h.deps, { settle: 0, gap: 0 })).toMatchObject({ pass: true });
  });
  it('R035 a pass runs exactly five calibrations', async () => {
    const h = fakeHost({ failAt: 5 });
    expect(await recalibrate(h.deps, { settle: 0 })).toMatchObject({ pass: true });
    expect(h.log.filter((l) => l.startsWith('calibrate@'))).toHaveLength(5);
  });
  it('R036 R038 R039 malformed protocol evidence is named, never thrown', async () => {
    const r = await ref();
    expect(referenceUsable({ ...r, protocol: null })).toBe('malformed: protocol');
    expect(referenceUsable({ ...r, protocol: { ...r.protocol, verdict: 'pending' } })).toBe(
      'malformed: protocol.verdict',
    );
    expect(referenceUsable({ ...r, protocol: { ...r.protocol, options: null } })).toBe(
      'malformed: protocol.options',
    );
  });
  it('R044 R046 R049 a block median that is not finite and positive is malformed', async () => {
    const r = await ref();
    for (const bad of [-r.median, Number.POSITIVE_INFINITY, 0]) {
      const blocks = r.protocol.blocks.map((b, i) => (i === 0 ? { ...b, median: bad } : b));
      expect(referenceUsable({ ...r, protocol: { ...r.protocol, blocks, spread: -1 } })).toBe(
        'malformed: protocol.blocks',
      );
    }
  });
  it('R051 R052 R054 the published median, the candidate and the spread limit each re-derive', async () => {
    const r = await ref();
    const five = Array.from({ length: 5 }, () => r.median + 1);
    const protocol = r.protocol as Ref['protocol'] & {
      candidate: { median: number; runs: number[] };
    };
    expect(
      referenceUsable({
        ...r,
        runs: five,
        protocol: { ...protocol, candidate: { ...protocol.candidate, runs: five } },
      }),
    ).toBe('inconsistent: median');
    expect(
      referenceUsable({
        ...r,
        protocol: { ...protocol, candidate: { ...protocol.candidate, median: r.median - 1 } },
      }),
    ).toBe('inconsistent: candidate');
    expect(
      referenceUsable({
        ...r,
        protocol: { ...protocol, options: { spread: 1.0001, tolerance: 0.05 } },
      }),
    ).toBe('inconsistent: spread');
  });
  it('R057 R058 the launch rule reads the latest attempt and counts only retryable misses', () => {
    const miss = (canRetry: boolean) => ({
      pass: false,
      canRetry,
      reason: canRetry ? 'idle' : 'spread',
      cause: null,
    });
    expect(calibrationLaunch([miss(false)], undefined)).toMatch(/--cause/u);
    expect(
      calibrationLaunch([miss(false), ...Array.from({ length: 5 }, () => miss(true))], undefined),
    ).toBeNull();
  });
  it('R059 R060 a slot number is whole: planned:12 reads, control:1x refuses', () => {
    expect(parsePlant('planned:12:1')).toEqual({ slot: 'planned:12', attempt: 1, refused: false });
    expect(() => parsePlant('control:1x:1')).toThrow(/LAYOUT_BUDGET_PLANT/u);
  });
});

// c2r T1–T6 (.agent/contracts/c2r.md `## Byte batch`): the rulings on scientist-13.
describe('c2r T1 + T2 overheadStep', () => {
  const recorder = (landed = true) => {
    const log: string[] = [];
    const deps = {
      trace: async (body: () => Promise<void>) => {
        log.push('trace');
        await deps.bracket(body);
        log.push('flush');
      },
      bracket: async (body: () => Promise<void>) => {
        log.push('mark');
        await body();
        log.push('mark');
      },
      measure: () => {
        log.push('measure');
        return Promise.resolve(42);
      },
      sleep: (ms: number) => {
        log.push(`sleep ${String(ms)}`);
        return Promise.resolve();
      },
      busy: (ms: number) => {
        log.push(`busy ${String(ms)}`);
        return Promise.resolve();
      },
      landed: () => {
        log.push('landed');
        return Promise.resolve(landed);
      },
    };
    return { log, deps };
  };
  const core = ['mark', 'measure', 'sleep 300', 'mark'];
  it('T1 both sides run one bracket and one settle; the traced side alone adds its trace and flush', async () => {
    const t = recorder();
    const u = recorder();
    expect(await overheadStep('T', 'real', t.deps)).toEqual({ proxy: 42, landed: null });
    expect(await overheadStep('U', 'real', u.deps)).toEqual({ proxy: 42, landed: null });
    expect(t.log).toEqual(['trace', ...core, 'flush', 'sleep 500']);
    expect(u.log).toEqual([...core, 'sleep 500']);
  });
  it('T1 the hold and the settle follow their options', async () => {
    const u = recorder();
    await overheadStep('U', 'real', u.deps, { hold: 7, settle: 9 });
    expect(u.log).toEqual(['mark', 'measure', 'sleep 7', 'mark', 'sleep 9']);
  });
  it('T2 sham traces neither side', async () => {
    for (const side of ['T', 'U'] as const) {
      const r = recorder();
      expect(await overheadStep(side, 'sham', r.deps)).toEqual({ proxy: 42, landed: null });
      expect(r.log).toEqual([...core, 'sleep 500']);
    }
  });
  it('T2 plant arms 2.5 ms on the T side alone, disarms it before the witness and reads the witness', async () => {
    const t = recorder(false);
    expect(await overheadStep('T', 'plant', t.deps)).toEqual({ proxy: 42, landed: false });
    expect(t.log).toEqual(['busy 2.5', ...core, 'busy 0', 'landed', 'sleep 500']);
    const u = recorder();
    expect(await overheadStep('U', 'plant', u.deps)).toEqual({ proxy: 42, landed: null });
    expect(u.log).toEqual([...core, 'sleep 500']);
  });
  it('T2 a failed measurement still disarms the plant', async () => {
    const t = recorder();
    t.deps.measure = () => Promise.reject(new Error('miss'));
    await expect(overheadStep('T', 'plant', t.deps)).rejects.toThrow('miss');
    expect(t.log).toEqual(['busy 2.5', 'mark', 'busy 0']);
  });
  it.each([
    ['an unknown side', 'X', 'real', 'side X is neither T nor U'],
    ['an unknown mode', 'T', 'trace', 'overhead mode trace is not real, sham or plant'],
  ])('T2 %s refuses before any step', async (_what, side, mode, message) => {
    const r = recorder();
    await expect(overheadStep(side as 'T', mode as 'real', r.deps)).rejects.toThrow(
      new TypeError(message),
    );
    expect(r.log).toEqual([]);
  });
});

describe('c2r T3 overheadSlots + overheadPooled', () => {
  it('T3 rounds rotate the arms left by one per batch', () => {
    expect(overheadSlots(['a', 'b', 'c'], 3).map((s) => s.id)).toEqual([
      'overhead:a:1',
      'overhead:b:1',
      'overhead:c:1',
      'overhead:b:2',
      'overhead:c:2',
      'overhead:a:2',
      'overhead:c:3',
      'overhead:a:3',
      'overhead:b:3',
    ]);
    expect(overheadSlots(['gl2'], 2)).toEqual([
      { id: 'overhead:gl2:1', arm: 'gl2', batch: 1 },
      { id: 'overhead:gl2:2', arm: 'gl2', batch: 2 },
    ]);
  });
  it.each([
    ['no arm', [], 2, 'arms []: none, or one twice'],
    ['a repeated arm', ['a', 'a'], 2, 'arms ["a","a"]: none, or one twice'],
    ['zero batches', ['a'], 0, 'batches 0 is no count'],
    ['a fractional batch count', ['a'], 1.5, 'batches 1.5 is no count'],
  ])('T3 %s refuses', (_what, arms, batches, message) => {
    expect(() => overheadSlots(arms, batches)).toThrow(new RangeError(message));
  });

  const arms = ['a', 'b'];
  const pairs = 2;
  /** One bound batch whose selection pairs are traced = base + d, untraced = base. */
  const batch = (slot: string, d: number[], base = 30) => ({
    slot,
    values: [
      {
        selection: { traced: d.map((x) => base + x), untraced: d.map(() => base) },
        cadence: { traced: [], untraced: [] },
      },
    ],
  });
  const ids = overheadSlotsIds(['a', 'b'], 2);
  function overheadSlotsIds(a: string[], b: number) {
    const out: string[] = [];
    for (let r = 1; r <= b; r++)
      for (let i = 0; i < a.length; i++)
        out.push(`overhead:${a[(i + r - 1) % a.length] as string}:${String(r)}`);
    return out;
  }
  const full = (da: number[][], db: number[][]) =>
    ids.map((id) => {
      const [, arm, b] = id.split(':') as [string, string, string];
      return batch(id, (arm === 'a' ? da : db)[Number(b) - 1] as number[]);
    });
  it('T3 pools each arm in batch order before one median: the 2 ms arm and the 5 % arm', () => {
    // a: differences 0, 0, 3, 3 → lower middle 0 → ok; per-batch medians would read 0 and 3.
    // b: 1.75 ms on 30 ms passes 5 % (1.5) under 2 ms; binary-exact, so the difference is exact.
    const read = overheadPooled(
      full(
        [
          [0, 0],
          [3, 3],
        ],
        [
          [1.75, 1.75],
          [1.75, 1.75],
        ],
      ),
      arms,
      { batches: 2, pairs },
    );
    expect(read).toEqual({
      a: { state: 'ok', median: 0, untraced: 30, pairs: 4, reason: null },
      b: { state: 'exceeded', median: 1.75, untraced: 30, pairs: 4, reason: null },
    });
    const abs = overheadPooled(
      full(
        [
          [2.5, 2.5],
          [2.5, 0],
        ],
        [
          [1, 1],
          [1, 1],
        ],
      ),
      arms,
      { batches: 2, pairs },
    );
    expect(abs['a']).toEqual({
      state: 'exceeded',
      median: 2.5,
      untraced: 30,
      pairs: 4,
      reason: null,
    });
    expect(abs['b']?.state).toBe('ok');
  });
  const unreadAll = (reason: string) =>
    Object.fromEntries(
      arms.map((a) => [a, { state: 'unread', median: null, untraced: null, pairs: 0, reason }]),
    );
  const good = full(
    [
      [0, 0],
      [0, 0],
    ],
    [
      [0, 0],
      [0, 0],
    ],
  );
  it.each([
    ['a batch missing', good.slice(0, 3), 'a batch missing'],
    ['a batch bound twice', [...good.slice(0, 3), ...good.slice(2, 3)], 'a batch bound twice'],
    [
      'batches out of order',
      [...good.slice(1, 2), ...good.slice(0, 1), ...good.slice(2)],
      'batches out of order',
    ],
    [
      'a batch outside the schedule',
      [...good, batch('overhead:a:3', [0, 0])],
      'a batch outside the schedule',
    ],
  ])('T3 %s reads every arm unread', (_what, bound, reason) => {
    expect(overheadPooled(bound, arms, { batches: 2, pairs })).toEqual(unreadAll(reason));
  });
  it.each([
    ['a short selection', { selection: { traced: [30], untraced: [30] } }],
    ['two units', null],
    ['no selection', { cadence: {} }],
    ['an untraced list of another length', { selection: { traced: [30, 30], untraced: [30] } }],
  ])('T3 %s reads its own arm unread', (_what, unit) => {
    const bound = good.map((g) =>
      g.slot === 'overhead:b:2'
        ? { slot: g.slot, values: unit === null ? [g.values[0], g.values[0]] : [unit] }
        : g,
    );
    const read = overheadPooled(bound, arms, { batches: 2, pairs });
    expect(read['a']?.state).toBe('ok');
    expect(read['b']).toEqual({
      state: 'unread',
      median: null,
      untraced: null,
      pairs: 0,
      reason: 'batch overhead:b:2 holds no 2-pair selection',
    });
  });
  it("T3 agrees with overheadState over each arm's concatenation", () => {
    holds(
      fc.property(
        fc.integer({ min: 1, max: 3 }),
        fc.integer({ min: 1, max: 4 }),
        fc.integer({ min: 1, max: 4 }),
        fc.infiniteStream(fc.integer({ min: -400, max: 400 })),
        (k, batches, n, stream) => {
          const as = ['x', 'y', 'z'].slice(0, k);
          const it2 = stream[Symbol.iterator]();
          const next = () => (it2.next().value as number) / 100;
          const slots = overheadSlots(as, batches);
          const bound = slots.map((s) => {
            const untraced = Array.from({ length: n }, () => 20 + next() / 10);
            const traced = untraced.map((u) => u + next());
            return { slot: s.id, values: [{ selection: { traced, untraced } }] };
          });
          const read = overheadPooled(bound, as, { batches, pairs: n });
          for (const arm of as) {
            const mine = bound.filter((b) => b.slot.split(':')[1] === arm);
            const traced = mine.flatMap((b) => b.values[0]?.selection.traced ?? []);
            const untraced = mine.flatMap((b) => b.values[0]?.selection.untraced ?? []);
            expect(read[arm]).toEqual({
              ...overheadState({ traced, untraced }),
              pairs: batches * n,
              reason: null,
            });
          }
        },
      ),
    );
  });
});

describe("bmp the campaign's BM6", () => {
  /** n pairs at one difference over one base. */
  const at = (diff: number, base: number, n = 5) =>
    overheadVeto({
      traced: Array.from({ length: n }, () => base + diff),
      untraced: Array.from({ length: n }, () => base),
    });
  it('V1 the limits bar either way: 2 ms or 5 % of the untraced median, both boundaries ok', () => {
    expect([2.5, 1.75, 1.5, 2, -1.5, -1.75, -2.5].map((d) => at(d, 30).state)).toEqual([
      'exceeded',
      'exceeded',
      'ok',
      'exceeded',
      'ok',
      'mirrored',
      'mirrored',
    ]);
    expect([2.5, 2, -2, -2.5].map((d) => at(d, 60).state)).toEqual([
      'exceeded',
      'ok',
      'ok',
      'mirrored',
    ]);
  });
  it('V2 each way reads its own lower median: over an even count the second is not the first negated', () => {
    // T − U: −3, −3, 0, 0 → lower middle −3; U − T: 0, 0, 3, 3 → 0. A negated median would bar this pair set.
    const even = overheadVeto({ traced: [27, 27, 30, 30], untraced: [30, 30, 30, 30] });
    expect([even.state, even.median, even.reflected]).toEqual(['ok', -3, -0]);
    // One pair more on the fast side: both middles are.
    const more = overheadVeto({ traced: [27, 27, 27, 30], untraced: [30, 30, 30, 30] });
    expect([more.state, more.median, more.reflected]).toEqual(['mirrored', -3, 3]);
  });
  it('V3 a pair a frame apart is counted, never graded, and the mean stands beside the medians', () => {
    const read = overheadVeto({
      traced: [36, 28.25, 20, 20, 3],
      untraced: [20, 20, 20, 20, 20],
    });
    expect(read).toEqual({
      state: 'ok',
      median: 0,
      reflected: -0,
      untraced: 20,
      mean: 1.45,
      iqr: [0, 8.25],
      frames: { slower: 1, faster: 1 },
    });
  });
  it('V4 a list no median reads is unread, whichever way it leans', () => {
    for (const [traced, untraced] of [
      [[], []],
      [[1], [1, 2]],
      [[Number.NaN], [20]],
      [
        [1, 1],
        [0, 0],
      ],
    ] as const)
      expect(overheadVeto({ traced, untraced })).toMatchObject({ state: 'unread', frames: null });
  });
  it('V5 agrees with an independent reading, and swapping a sound pair set swaps its two medians', () => {
    const seen = new Set<string>();
    holds(
      fc.property(
        fc.array(
          fc.tuple(fc.integer({ min: 150, max: 700 }), fc.integer({ min: -400, max: 400 })),
          { minLength: 1, maxLength: 30 },
        ),
        (pairs) => {
          const untraced = pairs.map(([u]) => u / 10);
          const traced = pairs.map(([u, d]) => u / 10 + d / 100);
          const slower = traced.map((t, i) => t - (untraced[i] as number));
          const m = rank(slower, 0.5);
          const r = rank(
            slower.map((d) => -d),
            0.5,
          );
          const limit = Math.min(2, 0.05 * rank(untraced, 0.5));
          const read = overheadVeto({ traced, untraced });
          expect(read.state).toBe(m > limit ? 'exceeded' : r > limit ? 'mirrored' : 'ok');
          expect([read.median, read.reflected]).toEqual([m, r]);
          const swapped = overheadVeto({ traced: untraced, untraced: traced });
          if (swapped.median !== null) expect(swapped.median).toBeCloseTo(r, 9);
          seen.add(read.state);
        },
      ),
    );
    expect([...seen].sort()).toEqual(['exceeded', 'mirrored', 'ok']);
  });

  const slots = overheadSlots(['webgl'], 3).map((s) => s.id);
  /** Three batches of two pairs over 30 ms. */
  const bound = (d: number[][]) =>
    slots.map((slot, k) => ({
      slot,
      values: [
        {
          selection: {
            traced: (d[k] as number[]).map((x) => 30 + x),
            untraced: (d[k] as number[]).map(() => 30),
          },
        },
      ],
    }));
  const plan = { batches: 3, pairs: 2 };
  it('V6 reads every batch at once: a slow first batch among sound ones is ok, a slow majority is not', () => {
    const one = overheadRead(
      bound([
        [9, 9],
        [0, 0],
        [0, 0],
      ]),
      'webgl',
      plan,
    );
    expect([one.state, one.median, one.pairs, one.reason]).toEqual(['ok', 0, 6, null]);
    expect(one.selection.traced).toEqual([39, 39, 30, 30, 30, 30]);
    const most = overheadRead(
      bound([
        [0, 0],
        [3, 3],
        [3, 3],
      ]),
      'webgl',
      plan,
    );
    expect([most.state, most.median]).toEqual(['exceeded', 3]);
    const fast = overheadRead(
      bound([
        [0, 0],
        [-3, -3],
        [-3, -3],
      ]),
      'webgl',
      plan,
    );
    expect([fast.state, fast.reflected]).toEqual(['mirrored', 3]);
  });
  it('V7 a batch missing, or one short of its pairs, leaves the reading unread by name', () => {
    const whole = bound([
      [0, 0],
      [0, 0],
      [0, 0],
    ]);
    expect(overheadRead(whole.slice(0, 2), 'webgl', plan)).toMatchObject({
      state: 'unread',
      pairs: 0,
      reason: 'a batch missing',
    });
    expect(overheadRead(whole, 'webgl', { batches: 3, pairs: 10 })).toMatchObject({
      state: 'unread',
      reason: 'batch overhead:webgl:1 holds no 10-pair selection',
    });
  });
  it('V8 the exit: a run its BM6 stopped before any claim is inconclusive, never a pass', () => {
    const run = (over: Partial<Parameters<typeof exitOf>[0]>) =>
      exitOf({ harness: false, barred: false, verdicts: [], ...over });
    expect(run({ barred: true })).toBe(2);
    expect(run({ barred: true, verdicts: ['pass'] })).toBe(2);
    expect(run({ barred: true, harness: true })).toBe(3);
    // The shared controls alone (`--budget none`) hold no claim and pass.
    expect(run({})).toBe(0);
    expect(run({ verdicts: ['pass', 'pass'] })).toBe(0);
    expect(run({ verdicts: ['pass', 'inconclusive'] })).toBe(2);
    expect(run({ verdicts: ['inconclusive', 'fail'] })).toBe(1);
    expect(run({ harness: true, verdicts: ['fail'] })).toBe(3);
  });
});

describe('c2r T2 + T3 parsePlant batch slots', () => {
  it('T3 an overhead batch slot parses with its batch', () => {
    expect(parsePlant('overhead:gl2:3:1')).toEqual({
      slot: 'overhead:gl2:3',
      attempt: 1,
      refused: false,
    });
    expect(parsePlant('overhead:gl2sheet:10:2:refused')).toEqual({
      slot: 'overhead:gl2sheet:10',
      attempt: 2,
      refused: true,
    });
    expect(parsePlant('overhead:gl2:1')).toEqual({
      slot: 'overhead:gl2',
      attempt: 1,
      refused: false,
    });
    expect(() => parsePlant('overhead:gl2:0:1')).toThrow(/LAYOUT_BUDGET_PLANT/u);
  });
});

describe('c2r T4 sessionOpen after a diagnostic session', () => {
  it('T4 a diagnostic session is never followed', () => {
    expect(
      sessionOpen(
        [{ k: 1, state: 'diagnostic', restart: false, alive: false }],
        { a: 1 },
        { a: 1 },
      ),
    ).toEqual({ refused: 'session 1 reads diagnostic' });
  });
});

describe('c2r T6 controlsLine', () => {
  it('T6 names the controls that fired and, for C2, those never run', () => {
    expect(controlsLine({ failed: false, fired: ['clock', 'layers'] })).toBe(
      'controls fired: clock, layers',
    );
    expect(
      controlsLine({
        failed: false,
        fired: ['clock', 'layers', 'path:gl2'],
        expected: ['clock', 'layers', 'path:gl2', 'control C2', 'endpoint:gl2'],
      }),
    ).toBe('controls fired: clock, layers, path:gl2; not run: control C2, endpoint:gl2');
    expect(controlsLine({ failed: false, fired: [], expected: ['clock'] })).toBe(
      'controls fired: none; not run: clock',
    );
    expect(controlsLine({ failed: true, fired: ['clock'], expected: ['clock', 'layers'] })).toBe(
      'controls DID NOT ALL FIRE',
    );
  });
});
