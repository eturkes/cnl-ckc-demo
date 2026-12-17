import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import {
  attemptClass,
  attemptOf,
  recalibrate,
  referenceUsable,
  sessionEnd,
  sessionOpen,
} from '../tools/layout-budget/runner.mjs';
import { darwinClosure, darwinReading, macReference } from './support/c2m-fixtures';
import { holds } from './support/property';

const referenceId = 'b'.repeat(64);
const oneSlot = { platform: 'darwin', count: 1, arms: ['a'], referenceId };
const bracket = (failed: string | null = null, telemetry = darwinReading()) => ({
  admitted: failed === null,
  failed,
  reason: failed === null ? null : 'diagnostic text',
  idle: failed === 'idle' ? 0.2 : 0.95,
  iowait: null,
  calibration: 400,
  reference: 400,
  referenceId,
  telemetry,
});
const attempt = () => ({
  code: 'ok',
  units: [{ arm: 'a' }],
  before: bracket(),
  after: bracket(),
  modes: null as unknown,
});
const classify = (record: ReturnType<typeof attempt>) =>
  attemptClass(record as never, oneSlot as never);
const terminal = (reason: string) => ({ cls: 'terminal', reason });

describe('T10 slot attempt and typing', () => {
  it('M7/Accept: nominal darwin binds without a sampled power vector', () => {
    expect(classify(attempt())).toEqual({ cls: 'bound', reason: null });
    expect(classify({ ...attempt(), code: 'host-after', after: bracket('idle') })).toEqual({
      cls: 'host',
      reason: 'idle',
    });
  });
  it('M7/Accept: attemptOf preserves null through a JSON round trip into attemptClass', () => {
    const clean = attempt();
    const batch = {
      code: clean.code,
      units: clean.units,
      before: clean.before,
      after: clean.after,
      contention: { samples: 2, modes: null },
    };
    const projected = attemptOf(batch);
    expect(projected).toEqual(clean);
    const resumed = JSON.parse(JSON.stringify(projected)) as typeof clean;
    expect(classify(resumed)).toEqual({ cls: 'bound', reason: null });
  });
  it('M1 keeps the serialized Linux attempt shape with the sampled turbo vector', () => {
    const before = { ...bracket(), iowait: 0.03, telemetry: { noTurbo: '1', throttle: [3, 5] } };
    const batch = {
      code: 'ok',
      units: [{ arm: 'a' }],
      before,
      after: before,
      contention: { modes: ['1', '1'] },
    };
    const serialized = JSON.stringify(attemptOf(batch));
    expect(serialized).toBe(
      JSON.stringify({ code: 'ok', units: batch.units, before, after: before, modes: ['1', '1'] }),
    );
  });
  it.each([
    ['empty', []],
    ['one null', [null]],
    ['Linux vector', ['1', '1']],
    ['missing', undefined],
  ])('M7 %s mode vector terminates a darwin slot', (_name, modes) => {
    expect(classify({ ...attempt(), modes })).toEqual(terminal('mode'));
  });
  it('M1 e a non-array mode vector on Linux is a named failure, not an exception', () => {
    const both = { ...bracket(), telemetry: { noTurbo: '1', throttle: [3] } };
    const slot = { count: 1, arms: ['a'], referenceId };
    expect(attemptClass({ ...attempt(), before: both, after: both, modes: null }, slot)).toEqual(
      terminal('mode'),
    );
  });
  it.each([
    ['idle', 0, 'before-idle-deadline'],
    ['thermal', 1, 'before-thermal-deadline'],
    ['unread', null, 'unread'],
    ['closure', 3, 'closure'],
    ['calibration', 0, 'calibration'],
    ['reference', 3, 'reference'],
  ] as const)('M8 before %s is %s / terminal by name', (failed, thermal, reason) => {
    expect(
      classify({
        ...attempt(),
        code: 'host-before',
        before: bracket(failed, darwinReading(thermal)),
      }),
    ).toEqual(terminal(reason));
  });
  it.each([
    [1, 'throttle'],
    [2, 'throttle'],
    [3, 'throttle'],
    [null, 'unread'],
  ] as const)('M8 after thermal state %s outranks simultaneous idle miss', (thermal, reason) => {
    expect(
      classify({
        ...attempt(),
        code: 'host-after',
        after: bracket('idle', darwinReading(thermal)),
      }),
    ).toEqual(terminal(reason));
  });
  it('M6/Accept: after closure wins over unread thermal and invalid mode', () => {
    const after = { ...bracket('closure', darwinReading(null, false, '0')), idle: 0.2 };
    expect(classify({ ...attempt(), code: 'host-after', after, modes: [] })).toEqual(
      terminal('closure'),
    );
  });
  it('M7 strict, matching, readable endpoints are necessary independently of thermal and idle', () => {
    const power = fc.tuple(fc.constantFrom(true, false, null), fc.constantFrom('0', '1', null));
    holds(
      fc.property(power, power, ([ac1, m1], [ac2, m2]) => {
        const verdict = classify({
          ...attempt(),
          before: bracket(null, darwinReading(0, ac1, m1)),
          after: bracket('idle', darwinReading(0, ac2, m2)),
          code: 'host-after',
        });
        expect(verdict).toEqual(
          ac1 !== null && m1 !== null && ac1 === ac2 && m1 === m2
            ? { cls: 'host', reason: 'idle' }
            : terminal('mode'),
        );
      }),
    );
  });
  it('M8 and c2r R4 preserve typed refusal precedence on a darwin slot', () => {
    const x = { ...attempt(), code: 'host-after', after: bracket('idle', darwinReading(2)) };
    expect(classify({ ...x, units: [{ arm: 'a', refused: undefined }] } as never)).toEqual(
      terminal('refused'),
    );
    expect(classify({ ...x, units: [{ arm: 'b' }] })).toEqual(terminal('units'));
    expect(classify({ ...x, after: { ...x.after, referenceId: 'different' } })).toEqual(
      terminal('reference'),
    );
    expect(classify({ ...x, modes: [] })).toEqual(terminal('mode'));
  });
});

describe('T11 session verdict and platform manifest', () => {
  it.each([
    'before-thermal-deadline',
    'before-idle-deadline',
    'session-cap-host',
    'slot-void-cap',
    'session-cap',
    'thermal',
    'throttle',
    'unread',
    'mode',
    'closure',
  ])('M8/R6 restart verdict for %s', (reason) => {
    const restartable = [
      'before-thermal-deadline',
      'before-idle-deadline',
      'session-cap-host',
      'slot-void-cap',
    ].includes(reason);
    holds(
      fc.property(fc.integer({ min: -1, max: 6 }), fc.integer({ min: 1, max: 6 }), (k, cap) => {
        expect(sessionEnd(reason, k, cap)).toBe(
          restartable && k >= 1 && k < cap ? 'restart' : 'final',
        );
      }),
    );
    expect(sessionEnd(reason, 1.5)).toBe('final');
  });
  it('M1/Accept: sessionOpen names a platform change even with referenceId null', () => {
    const last = [
      { k: 1, state: 'terminal', restart: true, reason: 'session-cap-host', alive: false },
    ];
    const linux = { referenceId: null, referenceMode: null, development: true };
    const mac = { ...linux, platform: 'darwin' };
    expect(sessionOpen(last, { ...mac }, mac)).toEqual({ k: 2 });
    expect(sessionOpen(last, { ...linux }, linux)).toEqual({ k: 2 });
    for (const [next, frozen] of [
      [linux, mac],
      [mac, linux],
    ] as const) {
      expect(sessionOpen(last, next, frozen)).toHaveProperty(
        'refused',
        expect.stringMatching(/manifest.*platform/u),
      );
    }
  });
});

type Power = { ac: boolean | null; lowPowerMode: string | null };
const recalibration = (
  base: { thermal?: number | null; power?: Partial<Power>; drift?: 'candidate' | 'held-out' } = {},
) => {
  const closed = { ...darwinClosure, ...base.power };
  let now = 0;
  const records = new Map<string, unknown>([['reference', { old: true }]]);
  const store = {
    exists: (name: string) => records.has(name),
    read: (name: string) => records.get(name),
    write: (name: string, value: unknown) => {
      records.set(name, value);
    },
    rename: (from: string, to: string) => {
      records.set(to, records.get(from));
      records.delete(from);
    },
  };
  const measure = vi.fn(() => ({ median: 400, runs: [398, 399, 400, 401, 402] }));
  // Contract M8: first snapshot is BASE; candidate and held-out come after 3 blocks.
  const throttle = (): (number | null)[] => {
    const snapshot = throttleRead++;
    if (snapshot === 0) return [base.thermal === undefined ? 0 : base.thermal];
    return [
      (snapshot === 4 && base.drift === 'candidate') ||
      (snapshot === 5 && base.drift === 'held-out')
        ? 1
        : 0,
    ];
  };
  let throttleRead = 0;
  const premise = vi.fn(
    ({ closure, throttle: states }: { closure: Power; throttle: (number | null)[] }) => {
      if (states[0] !== 0) return 'thermal';
      return closure.ac === null || closure.lowPowerMode === null ? 'unread' : null;
    },
  );
  const deps = {
    now: () => now,
    wall: () => '2026-01-01T00:00:00Z',
    sleep: (ms: number) => {
      now += ms;
      return Promise.resolve();
    },
    idle: () => Promise.resolve(0.95),
    calibrate: measure,
    throttle,
    closure: () => closed,
    store,
    premise,
  };
  return { deps, records, measure, premise };
};

describe('T12 recalibration and thermal reference', () => {
  it.each([
    ['warm BASE', { thermal: 1 }, 'thermal'],
    ['unread thermal BASE', { thermal: null }, 'unread'],
    ['unread AC BASE', { power: { ac: null } }, 'unread'],
    ['unread low-power BASE', { power: { lowPowerMode: null } }, 'unread'],
  ] as const)('M8 %s misses without retry or work', async (_name, cfg, reason) => {
    const f = recalibration(cfg);
    expect(await recalibrate(f.deps as never, { settle: 0, gap: 1 })).toMatchObject({
      pass: false,
      canRetry: false,
      reason,
    });
    // c2r R3: an unread throttle element misses `unread` before the premise reads the BASE.
    expect(f.premise).toHaveBeenCalledTimes('thermal' in cfg && cfg.thermal === null ? 0 : 1);
    expect(f.measure).not.toHaveBeenCalled();
    expect(f.records.has('reference')).toBe(false);
  });
  it.each([
    ['candidate', 4],
    ['held-out', 5],
  ] as const)('M8 %s thermal drift blocks promotion', async (drift, work) => {
    const f = recalibration({ drift });
    expect(await recalibrate(f.deps as never, { settle: 0, gap: 1 })).toMatchObject({
      pass: false,
      canRetry: false,
      reason: 'throttle',
    });
    expect(f.measure).toHaveBeenCalledTimes(work);
    expect(f.records.has('reference')).toBe(false);
    expect(f.records.has('candidate')).toBe(false);
  });
  it('M6/M8 healthy BASE on readable battery and low-power mode can still calibrate for development', async () => {
    const f = recalibration({ power: { ac: false, lowPowerMode: '1' } });
    expect(await recalibrate(f.deps as never, { settle: 0, gap: 1 })).toMatchObject({
      pass: true,
      canRetry: false,
      reason: null,
    });
    expect(f.premise).toHaveBeenCalledTimes(1);
    expect(referenceUsable(f.records.get('reference'))).toBeNull();
  });
  it('M8 accepts a reference only when every block including candidate and held-out witnessed [0]', () => {
    expect(referenceUsable(macReference())).toBeNull();
    const bad = fc.oneof(
      fc.constant(undefined),
      fc
        .array(fc.constantFrom(null, 0, 1, 2, 3), { maxLength: 4 })
        .filter((xs) => xs.length !== 1 || xs[0] !== 0),
    );
    holds(
      fc.property(fc.integer({ min: 0, max: 4 }), bad, (index, throttle) => {
        const ref = macReference();
        const { blocks, candidate, heldOut } = ref.protocol;
        const block = [...blocks, candidate, heldOut][index];
        if (!block) throw new Error('no reference witness');
        if (throttle === undefined) Reflect.deleteProperty(block, 'throttle');
        else block.throttle = throttle;
        expect(referenceUsable(ref)).toBe('inconsistent: thermal');
      }),
    );
  });
});
