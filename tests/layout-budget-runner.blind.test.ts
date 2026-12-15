import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  atomicWrite,
  attemptClass,
  overheadState,
  recalibrate,
  referenceUsable,
  sessionEnd,
  slotStep,
} from '../tools/layout-budget/runner.mjs';
import { holds, SEED } from './support/property';

const unread = { state: 'unread', median: null, untraced: null };

// Rank by counting, not by sorting or calling the production quantile.
const middle = (xs: number[]): number =>
  Math.min(...xs.filter((x) => xs.filter((y) => y <= x).length * 2 >= xs.length));

const overheadOracle = (traced: number[], untraced: number[]) => {
  const pairs = untraced.map((u, i) => (traced[i] ?? NaN) - u);
  if (
    !untraced.length ||
    untraced.length !== traced.length ||
    ![...pairs, ...traced, ...untraced].every(Number.isFinite) ||
    middle(untraced) <= 0
  ) {
    return unread;
  }
  const base = middle(untraced);
  const delta = middle(pairs);
  return {
    state: delta <= Math.min(2, base * 0.05) ? 'ok' : 'exceeded',
    median: delta,
    untraced: base,
  };
};

describe('T1 overheadState', () => {
  it.each([
    ['percent only', [31.8], [30], 'exceeded', 31.8 - 30, 30],
    ['absolute only', [62.5], [60], 'exceeded', 2.5, 60],
    ['absolute equality', [62], [60], 'ok', 2, 60],
    ['percent equality', [21], [20], 'ok', 1, 20],
    ['joint equality', [42], [40], 'ok', 2, 40],
    ['absolute equality does not excuse percent overage', [22], [20], 'exceeded', 2, 20],
    ['percent equality does not excuse absolute overage', [63], [60], 'exceeded', 3, 60],
    ['paired lower ranks, not difference of medians', [21, 103], [100, 20], 'ok', -79, 20],
    ['negative overhead', [18], [20], 'ok', -2, 20],
  ] as const)('%s', (_name, traced, untraced, state, median, base) => {
    expect(overheadState({ traced: [...traced], untraced: [...untraced] })).toEqual({
      state,
      median,
      untraced: base,
    });
  });

  it.each([
    ['both empty', [], []],
    ['only traced empty', [], [1]],
    ['only untraced empty', [1], []],
    ['unequal nonempty lengths', [1, 2], [1]],
    ['non-finite traced', [NaN, 2], [1, 2]],
    ['non-finite untraced', [1, 2], [1, Infinity]],
    [
      'finite inputs with overflowing difference',
      [1, 2, Number.MAX_VALUE],
      [1, 2, -Number.MAX_VALUE],
    ],
    ['zero lower median', [1, 2], [0, 2]],
    ['negative lower median', [1, 2, 3], [-2, -1, 5]],
  ] as const)('unread: %s', (_name, traced, untraced) => {
    expect(overheadState({ traced: [...traced], untraced: [...untraced] })).toEqual(unread);
  });

  it('agrees with a rank-count oracle for paired and mismatched samples', () => {
    const xs = fc.array(fc.integer({ min: -30, max: 150 }), { maxLength: 12 });
    holds(
      fc.property(xs, xs, (traced, untraced) => {
        expect(overheadState({ traced, untraced })).toEqual(overheadOracle(traced, untraced));
      }),
    );
    holds(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: 1, max: 100 }), fc.integer({ min: -4, max: 8 })), {
          minLength: 1,
          maxLength: 16,
        }),
        (pairs) => {
          const traced = pairs.map(([base, delta]) => base + delta);
          const untraced = pairs.map(([base]) => base);
          expect(overheadState({ traced, untraced })).toEqual(overheadOracle(traced, untraced));
        },
      ),
    );
  });
});

type Failure = 'reference' | 'closure' | 'unread' | 'idle' | 'calibration';
const REFERENCE = 'a'.repeat(64);
const OTHER = 'b'.repeat(64);
const admission = (failed: Failure | null = null) => ({
  admitted: failed === null,
  failed,
  reason: failed === null ? null : 'diagnostic text does not classify',
  idle: 0.99,
  calibration: 40,
  reference: 40,
  referenceId: REFERENCE,
  telemetry: { noTurbo: '1' as string | null, throttle: [0, 4] as (number | null)[] },
});
type Admission = ReturnType<typeof admission>;
interface Attempt {
  code: string;
  units: unknown[];
  before: Admission | null;
  after: Admission | null;
  modes: (string | null)[];
}
const cleanAttempt = (): Attempt => ({
  code: 'ok',
  units: [{ arm: 'a' }, { arm: 'b' }],
  before: admission(),
  after: admission(),
  modes: ['1', '1'],
});
const slot = { count: 2, referenceId: REFERENCE, arms: ['a', 'b'] };
const classify = (
  attempt: Attempt,
  order: { count: number; referenceId: string; arms?: string[] } = slot,
) => attemptClass(attempt, order);
const bound = { cls: 'bound', reason: null } as const;
const host = { cls: 'host', reason: 'idle' } as const;
const terminal = (reason: string) => ({ cls: 'terminal', reason }) as const;
type Change = (x: Attempt) => void;
const code =
  (value: string): Change =>
  (x) => {
    x.code = value;
  };
const before =
  (value: Admission | null): Change =>
  (x) => {
    x.before = value;
  };
const after =
  (value: Admission | null): Change =>
  (x) => {
    x.after = value;
  };
const hostBefore =
  (failed: Failure | null): Change =>
  (x) => {
    x.code = 'host-before';
    x.before = admission(failed);
  };
const hostAfter =
  (failed: Failure | null): Change =>
  (x) => {
    x.code = 'host-after';
    x.after = admission(failed);
  };
const updateAfter =
  (update: Partial<Admission>): Change =>
  (x) => {
    x.after = { ...(x.after ?? admission()), ...update };
  };
const updateTelemetry =
  (throttle: (number | null)[]): Change =>
  (x) => {
    if (x.after) x.after.telemetry.throttle = throttle;
  };
const units =
  (...values: unknown[]): Change =>
  (x) => {
    // A copy: a later change edits its attempt's list in place (MAIN's fix: the pair matrix is built once, so the
    // shared list carried row 2's refusal into every later row-6 input).
    x.units = [...values];
  };
const modes =
  (...values: (string | null)[]): Change =>
  (x) => {
    x.modes = values;
  };

function changed(...changes: Change[]): Attempt {
  const x = cleanAttempt();
  for (const change of changes) change(x);
  return x;
}

describe('T2 attemptClass', () => {
  it.each([
    ['1 other code', 'status', [code('untimed')]],
    [
      '2 present even if undefined',
      'refused',
      [units({ arm: 'a', refused: undefined }, { arm: 'b' })],
    ],
    ['2 present even if false', 'refused', [units({ arm: 'a' }, { arm: 'b', refused: false })]],
    [
      '2 own non-enumerable key',
      'refused',
      [units(Object.defineProperty({ arm: 'a' }, 'refused', { value: null }), { arm: 'b' })],
    ],
    ['3 gpu-before', 'gpu', [code('gpu-before')]],
    ['3 gpu-after', 'gpu', [code('gpu-after')]],
    ['3 refresh', 'refresh', [code('refresh')]],
    ['3 settle', 'settle', [code('settle')]],
    ['3 error', 'error', [code('error')]],
    ['4 before idle', 'before-idle-deadline', [hostBefore('idle')]],
    ['4 absent before', 'record', [code('host-before'), before(null)]],
    ['4 no before failure', 'record', [hostBefore(null)]],
    ...(['reference', 'closure', 'unread', 'calibration'] as const).map(
      (reason) => [`4 before ${reason}`, reason, [hostBefore(reason)]] as const,
    ),
    ['5 absent before', 'record', [before(null)]],
    ['5 refused before', 'record', [before(admission('idle'))]],
    ['5 contradictory before', 'record', [before({ ...admission(), failed: 'closure' })]],
    ['5 absent after', 'record', [after(null)]],
    ['5 admitted after with a failure', 'record', [updateAfter({ failed: 'idle' })]],
    ['5 refused after without a failure', 'record', [updateAfter({ admitted: false })]],
    ['6 count too low', 'units', [units({ arm: 'a' })]],
    ['6 count too high', 'units', [units({ arm: 'a' }, { arm: 'b' }, { arm: 'c' })]],
    ['6 null unit', 'units', [units({ arm: 'a' }, null)]],
    ['6 primitive unit', 'units', [units({ arm: 'a' }, 42)]],
    ['6 opposite order', 'units', [units({ arm: 'b' }, { arm: 'a' })]],
    ['6 missing arm', 'units', [units({ arm: 'a' }, {})]],
    ['7 before reference mismatch', 'reference', [before({ ...admission(), referenceId: OTHER })]],
    ['7 after reference mismatch', 'reference', [updateAfter({ referenceId: OTHER })]],
    ['7 after reference failure', 'reference', [hostAfter('reference')]],
    ['7 after closure failure', 'closure', [hostAfter('closure')]],
    ['8 no samples', 'mode', [modes()]],
    ['8 off-mode intermediate sample', 'mode', [modes('1', '0', '1')]],
    [
      '8 after mode changed',
      'mode',
      [updateAfter({ telemetry: { noTurbo: null, throttle: [0, 4] } })],
    ],
    [
      '9 empty matched rosters',
      'unread',
      [before({ ...admission(), telemetry: { noTurbo: '1', throttle: [] } }), updateTelemetry([])],
    ],
    ['9 shorter roster', 'unread', [updateTelemetry([0])]],
    ['9 longer roster', 'unread', [updateTelemetry([0, 4, 0])]],
    [
      '9 unreadable before count',
      'unread',
      [before({ ...admission(), telemetry: { noTurbo: '1', throttle: [null, 4] } })],
    ],
    ...[null, NaN, Infinity, -1, 0.5].map(
      (n) => [`9 invalid after count ${n}`, 'unread', [updateTelemetry([0, n])]] as const,
    ),
    ['9 equal total, moved CPU counts', 'throttle', [updateTelemetry([1, 3])]],
    ['9 invalid count before changed count', 'unread', [updateTelemetry([1, -1])]],
    ['10 ok with refusal', 'record', [after(admission('idle'))]],
    ['11 host-after with admission', 'record', [hostAfter(null)]],
    ['11 host-after unread', 'unread', [hostAfter('unread')]],
    ['11 host-after calibration', 'calibration', [hostAfter('calibration')]],
  ] as const)('%s', (_name, reason, changes) => {
    expect(classify(changed(...changes))).toEqual(terminal(reason));
  });

  it('accepts ok and host-after idle, including null modes when they agree', () => {
    expect(classify(cleanAttempt())).toEqual(bound);
    expect(classify(changed(hostAfter('idle')))).toEqual(host);
    const noToggle = { noTurbo: null, throttle: [0, 4] };
    const lock = changed(
      before({ ...admission(), telemetry: noToggle }),
      updateAfter({ telemetry: noToggle }),
      modes(null),
      units({}),
    );
    expect(classify(lock, { count: 1, referenceId: REFERENCE })).toEqual(bound);
  });

  it('ignores an inherited refusal and every opaque field, but an own refused key always wins', () => {
    const inherited = { arm: 'a' };
    Object.setPrototypeOf(inherited, { refused: 'not an own property' });
    expect(classify(changed(units(inherited, { arm: 'b' })))).toEqual(bound);
    holds(
      fc.property(fc.jsonValue(), fc.jsonValue(), (one, two) => {
        const x = changed(units({ arm: 'a', payload: one }, { arm: 'b', payload: two }));
        expect(classify(x)).toEqual(bound);
        expect(classify({ ...x, code: 'host-after', after: admission('idle') })).toEqual(host);
        expect(
          classify({ ...x, units: [{ arm: 'a', refused: one }, ...x.units.slice(1)] }),
        ).toEqual(terminal('refused'));
      }),
    );
  });

  // Rows 1/3/4 are code branches; 10/11 are mutually exclusive completion branches.
  // The matrix probes the lower fields even when an earlier code makes the lower branch unreachable.
  const conflicts: { row: number; change: Change; reason: string }[] = [
    { row: 1, change: code('skip'), reason: 'status' },
    {
      row: 2,
      change: (x) => {
        x.units[0] = { arm: 'a', refused: 0 };
      },
      reason: 'refused',
    },
    { row: 3, change: code('gpu-after'), reason: 'gpu' },
    {
      row: 4,
      change: (x) => {
        x.code = 'host-before';
        x.before ??= admission('idle');
        x.before.failed = 'idle';
      },
      reason: 'before-idle-deadline',
    },
    { row: 5, change: after(null), reason: 'record' },
    { row: 6, change: units({ arm: 'b' }, { arm: 'a' }), reason: 'units' },
    {
      row: 7,
      change: (x) => {
        if (x.before) x.before.referenceId = OTHER;
      },
      reason: 'reference',
    },
    { row: 8, change: modes('1', '0'), reason: 'mode' },
    { row: 9, change: updateTelemetry([0, 5]), reason: 'throttle' },
    {
      row: 10,
      change: (x) => {
        x.code = 'ok';
        updateAfter({ admitted: false, failed: 'unread' })(x);
      },
      reason: 'record',
    },
    {
      row: 11,
      change: (x) => {
        x.code = 'host-after';
        updateAfter({ admitted: false, failed: 'idle' })(x);
      },
      reason: 'idle',
    },
  ];
  const exclusiveCodes = new Set([1, 3, 4]);
  const pairs = conflicts.flatMap((earlier, i) =>
    conflicts.slice(i + 1).flatMap((later) => {
      if ((exclusiveCodes.has(earlier.row) && exclusiveCodes.has(later.row)) || earlier.row === 10)
        return [];
      return [
        {
          earlier: earlier.row,
          later: later.row,
          input: changed(later.change, earlier.change),
          reason: earlier.reason,
        },
      ];
    }),
  );
  it.each(pairs)('clause $earlier wins over $later', ({ input, reason }) => {
    expect(classify(input)).toEqual(terminal(reason));
  });

  it('reference identity is checked before a simultaneous closure failure', () => {
    expect(classify(changed(hostAfter('closure'), updateAfter({ referenceId: OTHER })))).toEqual(
      terminal('reference'),
    );
  });
});

describe('T3 slotStep', () => {
  it.each([
    [1, bound, undefined, 'bind', null],
    [4, bound, undefined, 'bind', null],
    [5, bound, undefined, 'bind', null],
    [1, host, undefined, 'retry', 'idle'],
    [3, host, undefined, 'retry', 'idle'],
    [4, host, undefined, 'stop', 'slot-void-cap'],
    [5, host, undefined, 'stop', 'slot-void-cap'],
    [1, host, 1, 'stop', 'slot-void-cap'],
    [4, host, 5, 'retry', 'idle'],
    [1, terminal('control'), undefined, 'stop', 'control'],
    [4, terminal('overhead'), undefined, 'stop', 'overhead'],
  ] as const)('step %s reflects %j with cap %s', (attempt, cls, cap, action, reason) => {
    expect(slotStep(attempt, cls, cap)).toEqual({ action, reason });
  });

  it.each([
    ...[0, -1, 1.5, NaN, Infinity].flatMap(
      (n) =>
        [
          [n, bound, 4],
          [1, bound, n],
        ] as const,
    ),
    [1, { cls: 'retry', reason: 'idle' }, 4],
  ] as const)('rejects step %s, classification %j, cap %s', (attempt, cls, cap) => {
    expect(() => slotStep(attempt, cls as Parameters<typeof slotStep>[1], cap)).toThrow(TypeError);
  });

  it('host retries exactly before the cap across generated positive counts', () => {
    const n = fc.integer({ min: 1, max: 500 });
    holds(
      fc.property(n, n, (attempt, cap) => {
        const exhausted = attempt >= cap;
        expect(slotStep(attempt, host, cap)).toEqual(
          exhausted
            ? { action: 'stop', reason: 'slot-void-cap' }
            : { action: 'retry', reason: 'idle' },
        );
      }),
    );
  });
});

const restartable = ['slot-void-cap', 'before-idle-deadline', 'session-cap-host'];
describe('T4 sessionEnd', () => {
  it.each(restartable)('%s restarts only before the default cap', (reason) => {
    expect([1, 2, 3, 4].map((n) => sessionEnd(reason, n))).toEqual([
      'restart',
      'restart',
      'final',
      'final',
    ]);
  });
  it.each([0, -1, 1.5, NaN, Infinity])('does not restart for session %s', (session) => {
    expect(sessionEnd('slot-void-cap', session)).toBe('final');
  });
  it('honors the reason allowlist and a supplied session bound', () => {
    holds(
      fc.property(
        fc.oneof(fc.constantFrom(...restartable), fc.string()),
        fc.integer({ min: -4, max: 12 }),
        fc.integer({ min: -2, max: 10 }),
        (reason, session, maxSessions) => {
          const restart = restartable.includes(reason) && session > 0 && maxSessions - session >= 1;
          expect(sessionEnd(reason, session, maxSessions)).toBe(restart ? 'restart' : 'final');
        },
      ),
    );
  });
});

const names = { candidate: 'candidate', reference: 'reference' } as const;
const PRIME = { reference: { prior: true }, candidate: { stale: true } };
const closure = { governor: { turbo: 'off', cpus: [0, 1] }, browser: 'candidate test' };
const fixedWall = '2031-01-02T03:04:05.000Z';
const options = { settle: 25, gap: 50, spread: 1.125, tolerance: 0.125, idleMin: 0.9 };
const ordinary = (median: number) => [median + 2, median, median - 2, median + 1, median - 1];
type BlockPlan = {
  idle?: [number, number];
  median?: number;
  closure?: object;
  throttle?: (number | null)[];
  cut?: 'idle-before' | 'calibrate' | 'idle-after' | 'closure' | 'throttle';
};
const fakeHost = (
  plan: BlockPlan[] = [],
  prime: Record<string, unknown> = {},
  baseThrottle = [0, 5],
) => {
  const store = new Map(Object.entries(prime));
  const calls: { op: string; at: number; args: unknown[] }[] = [];
  let time = 1000;
  let block = -1;
  let bracket = 0;
  const call = (op: string, ...args: unknown[]): void => {
    calls.push({ op, at: time, args });
  };
  const current = () => plan[block] ?? {};
  const abort = (stage: BlockPlan['cut']): void => {
    if (current().cut === stage) throw new Error('instrument cut');
  };
  const deps = {
    now: () => time,
    wall: () => fixedWall,
    sleep: (ms: number) => {
      call('sleep', ms);
      time += ms;
      return Promise.resolve();
    },
    idle: () => {
      const first = bracket % 2 === 0;
      if (first) block += 1;
      const pos = first ? 0 : 1;
      bracket += 1;
      call('idle', pos);
      abort(first ? 'idle-before' : 'idle-after');
      time += 7;
      return Promise.resolve(current().idle?.[pos] ?? 0.97);
    },
    calibrate: () => {
      call('calibrate');
      abort('calibrate');
      time += 3;
      const median = current().median ?? 64;
      return { median, runs: ordinary(median) };
    },
    throttle: () => {
      call('throttle');
      abort('throttle');
      return [...(current().throttle ?? baseThrottle)];
    },
    closure: () => {
      call('closure');
      abort('closure');
      return structuredClone(current().closure ?? closure);
    },
    store: {
      exists: (name: string) => {
        call('exists', name);
        return store.has(name);
      },
      read: (name: string) => {
        call('read', name);
        return store.get(name);
      },
      write: (name: string, value: unknown) => {
        call('write', name, structuredClone(value));
        store.set(name, structuredClone(value));
        time += 11;
      },
      rename: (from: string, to: string) => {
        call('rename', from, to);
        if (!store.has(from)) throw new Error(`no source to rename: ${from}`);
        store.set(to, store.get(from));
        store.delete(from);
      },
    },
  };
  return { deps, store, calls, time: () => time };
};

const runCalibration = (fake: ReturnType<typeof fakeHost>, settings = options): Promise<unknown> =>
  recalibrate(fake.deps, settings);

const blockCalls = ['idle', 'calibrate', 'idle', 'closure', 'throttle'];
const recordBlock = (start: number, median: number) => ({
  start,
  idle: [0.97, 0.97],
  median,
  runs: ordinary(median),
  closure,
  throttle: [0, 5],
});
const saved = (fake: ReturnType<typeof fakeHost>) => [...fake.store.keys()].sort();
const archive = ['candidate.stale-1000', 'reference.archived-1000'];

describe('T5 recalibrate', () => {
  it('archives old data, takes three scheduled baselines and writes before a held-out block, then promotes by rename', async () => {
    const medians = [72, 68, 64, 64, 72]; // exactly at spread and positive drift limits
    const [a = 0, b = 0, c = 0, candidate = 0, heldOut = 0] = medians;
    const fake = fakeHost(
      medians.map((median) => ({ median })),
      PRIME,
    );
    const result = await runCalibration(fake);
    const settleEnd = 1000 + options.settle;
    const [start1 = 0, start2 = 0, start3 = 0, start4 = 0] = Array.from(
      { length: 4 },
      (_, i) => settleEnd + i * options.gap,
    );
    const candidateWritten = start4 + 7 + 3 + 7 + 11;
    const start5 = candidateWritten + options.gap;
    const expected = {
      version: 1,
      options,
      blocks: [recordBlock(start1, a), recordBlock(start2, b), recordBlock(start3, c)],
      candidate: recordBlock(start4, candidate),
      heldOut: recordBlock(start5, heldOut),
      spread: 1.125,
      drift: 0.125,
      verdict: 'pass',
      reason: null,
      canRetry: false,
    };
    expect(result).toMatchObject({ pass: true, canRetry: false, reason: null, record: expected });
    const writes = fake.calls.filter(({ op }) => op === 'write');
    expect(writes).toEqual([
      {
        op: 'write',
        at: candidateWritten - 11,
        args: [
          names.candidate,
          { median: candidate, runs: ordinary(candidate), closure, at: fixedWall },
        ],
      },
      { op: 'write', at: start5 + 17, args: [names.candidate, fake.store.get(names.reference)] },
    ]);
    expect(
      fake.calls
        .filter(({ op }) => op === 'idle')
        .filter((_, i) => i % 2 === 0)
        .map(({ at }) => at),
    ).toEqual([start1, start2, start3, start4, start5]);
    expect(
      fake.calls
        .filter(({ op }) => ['rename', 'write', ...blockCalls].includes(op))
        .map(({ op }) => op),
    ).toEqual([
      'rename',
      'rename',
      'closure',
      'throttle',
      ...blockCalls,
      ...blockCalls,
      ...blockCalls,
      ...blockCalls,
      'write',
      ...blockCalls,
      'write',
      'rename',
    ]);
    expect(fake.calls.find(({ op }) => op === 'sleep')).toEqual({
      op: 'sleep',
      at: 1000,
      args: [options.settle],
    });
    expect(fake.calls.filter(({ op }) => op === 'rename').map(({ args }) => args)).toEqual([
      ['candidate', 'candidate.stale-1000'],
      ['reference', 'reference.archived-1000'],
      ['candidate', 'reference'],
    ]);
    expect(saved(fake)).toEqual([archive[0], 'reference', archive[1]]);
    expect(fake.store.get('candidate.stale-1000')).toEqual(PRIME.candidate);
    expect(fake.store.get('reference.archived-1000')).toEqual(PRIME.reference);
    expect(fake.store.get(names.reference)).toMatchObject({
      version: 1,
      median: candidate,
      runs: ordinary(candidate),
      closure,
      at: fixedWall,
      protocol: expected,
    });
  });

  it.each([
    [
      'closure outranks invalid throttle and idle',
      1,
      { closure: { changed: true }, throttle: [null], idle: [0.2, 0.3] },
      'closure',
      2,
    ],
    [
      'nested closure drift',
      2,
      { closure: { ...closure, governor: { ...closure.governor, cpus: [1, 0] } } },
      'closure',
      3,
    ],
    ['roster shrinks', 0, { throttle: [0] }, 'unread', 1],
    ['roster grows', 0, { throttle: [0, 5, 0] }, 'unread', 1],
    ['bad element outranks changed element', 0, { throttle: [1, null] }, 'unread', 1],
    ['fractional element', 0, { throttle: [0, 5.5] }, 'unread', 1],
    ['negative element', 0, { throttle: [0, -1] }, 'unread', 1],
    [
      'per-CPU change with same total outranks invalid median',
      0,
      { throttle: [1, 4], median: NaN },
      'throttle',
      1,
    ],
    [
      'non-finite median outranks unread idle',
      0,
      { median: Infinity, idle: [NaN, 0.97] },
      'calibration',
      1,
    ],
    ['zero median', 0, { median: 0 }, 'calibration', 1],
    ['negative median', 0, { median: -1 }, 'calibration', 1],
    ['unread second idle outranks low first', 0, { idle: [0.8, NaN] }, 'unread', 1],
    ['sole first idle miss', 0, { idle: [0.899, 0.97] }, 'idle', 1],
    ['sole second idle miss', 1, { idle: [0.97, 0.899] }, 'idle', 2],
    ['spread fails before a candidate is taken', 2, { median: 73 }, 'spread', 3],
    ['candidate idle fails before a candidate is written', 3, { idle: [0.89, 1] }, 'idle', 4],
    ['held-out idle fails after a candidate is written', 4, { idle: [1, 0.89] }, 'idle', 5],
    ['held-out closure fails ahead of drift', 4, { closure: {}, median: 200 }, 'closure', 5],
    ['held-out drifts high', 4, { median: 73 }, 'held-out', 5],
    ['held-out drifts low', 4, { median: 55 }, 'held-out', 5],
  ] satisfies [string, number, BlockPlan, string, number][])(
    '%s',
    async (_name, i, bad, reason, n) => {
      const plan = Array.from({ length: i }, () => ({})).concat(bad);
      const fake = fakeHost(plan, PRIME);
      expect(await runCalibration(fake)).toMatchObject({
        pass: false,
        canRetry: reason === 'idle',
        reason,
        record: { verdict: 'fail', reason, canRetry: reason === 'idle' },
      });
      const rejected = `candidate.rejected-${fake.time()}`;
      expect(saved(fake)).toEqual(i === 4 ? [rejected, ...archive] : archive);
      if (i === 4)
        expect(fake.store.get(rejected)).toMatchObject({
          median: 64,
          runs: ordinary(64),
          closure,
          at: fixedWall,
        });
      expect(fake.calls.filter(({ op }) => op === 'calibrate')).toHaveLength(n);
      expect(fake.calls.filter(({ op }) => op === 'write')).toHaveLength(i === 4 ? 1 : 0);
    },
  );

  it.each(['idle-before', 'calibrate', 'idle-after', 'closure', 'throttle'] as const)(
    'quarantines candidate on a held-out %s exception, even beside an idle miss',
    async (cut) => {
      const fake = fakeHost([{}, {}, {}, {}, { cut, idle: [0.5, 0.5] }]);
      expect(await runCalibration(fake)).toMatchObject({
        pass: false,
        canRetry: false,
        reason: 'exception: instrument cut',
      });
      expect(saved(fake)).toEqual([`candidate.rejected-${fake.time()}`]);
    },
  );

  it('refuses an empty BASE roster', async () => {
    const fake = fakeHost([], PRIME, []);
    expect(await runCalibration(fake)).toMatchObject({
      pass: false,
      canRetry: false,
      reason: 'unread',
    });
    expect(saved(fake)).toEqual(archive);
  });

  it('accepts exact low drift and idle limits, zero settle/gap and unordered closure keys', async () => {
    const sameShape = { browser: closure.browser, governor: { cpus: [0, 1], turbo: 'off' } };
    const fake = fakeHost([{}, {}, {}, {}, { closure: sameShape, median: 56, idle: [0.9, 0.9] }]);
    expect(await runCalibration(fake, { ...options, settle: 0, gap: 0 })).toMatchObject({
      pass: true,
      record: { drift: -0.125 },
    });
    expect(saved(fake)).toEqual(['reference']);
  });

  it('uses default timing and limits when optional settings are omitted', async () => {
    const fake = fakeHost();
    expect(await recalibrate(fake.deps, { settle: 123 })).toMatchObject({
      pass: true,
      record: {
        options: { settle: 123, gap: 60000, spread: 1.02, tolerance: 0.05, idleMin: 0.9 },
      },
    });
    expect(
      fake.calls
        .filter(({ op }) => op === 'idle')
        .filter((_, i) => i % 2 === 0)
        .map(({ at }) => at),
    ).toEqual([1123, 61123, 121123, 181123, 241151]);
  });

  it.each([
    ['settle', -1],
    ['settle', NaN],
    ['settle', Infinity],
    ['gap', -1],
    ['gap', Infinity],
    ['spread', 1],
    ['spread', NaN],
    ['tolerance', 0],
    ['tolerance', 1],
    ['tolerance', Infinity],
    ['idleMin', 0],
    ['idleMin', 1.01],
    ['idleMin', NaN],
  ] as const)('refuses %s = %s before touching the host or store', async (key, bad) => {
    const fake = fakeHost([], PRIME);
    await expect(async () => recalibrate(fake.deps, { ...options, [key]: bad })).rejects.toThrow();
    expect(fake.calls).toEqual([]);
    expect(saved(fake)).toEqual(['candidate', 'reference']);
    expect(await runCalibration(fake)).toMatchObject({ pass: true });
  });

  it('promotion and quarantine follow independent spread, drift, and idle bounds', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.tuple(
          fc.integer({ min: 60, max: 74 }),
          fc.integer({ min: 60, max: 74 }),
          fc.integer({ min: 60, max: 74 }),
        ),
        fc.integer({ min: 54, max: 74 }),
        fc.integer({ min: 88, max: 92 }),
        async (base, last, idlePercent) => {
          // Integer cross-products keep the oracle independent of the grader's ratios.
          const spreadOk = 8 * Math.max(...base) <= 9 * Math.min(...base);
          const reason = !spreadOk
            ? 'spread'
            : idlePercent < 90
              ? 'idle'
              : last < 56 || last > 72
                ? 'held-out'
                : null;
          const fake = fakeHost([
            ...base.map((median) => ({ median })),
            {},
            { median: last, idle: [idlePercent / 100, 1] },
          ]);
          const result = await runCalibration(fake);
          expect(result).toMatchObject({
            pass: reason === null,
            canRetry: reason === 'idle',
            reason,
          });
          expect(saved(fake)).toEqual(
            reason === null
              ? ['reference']
              : !spreadOk
                ? []
                : [`candidate.rejected-${fake.time()}`],
          );
        },
      ),
      { seed: SEED, numRuns: Number(process.env['PROPERTY_RUNS'] ?? 200) },
    );
  });
});

const usable = () => ({
  version: 1,
  median: 64,
  runs: ordinary(64),
  closure: structuredClone(closure),
  at: fixedWall,
  protocol: {
    version: 1,
    options: { ...options },
    archived: null,
    stale: null,
    blocks: [recordBlock(1025, 64), recordBlock(1075, 68), recordBlock(1125, 72)],
    candidate: recordBlock(1175, 64),
    heldOut: recordBlock(1253, 56),
    spread: 1.125,
    drift: -0.125,
    verdict: 'pass',
    reason: null,
    canRetry: false,
  },
});

describe('T6 referenceUsable', () => {
  it.each([null, undefined])('names absent reference %s', (value) => {
    expect(referenceUsable(value)).toBe('absent');
  });
  it('refuses a legacy reference even with a sound median', () => {
    const { version, median, runs, closure: host, at } = usable();
    expect(referenceUsable({ version, median, runs, closure: host, at })).toBe('legacy');
  });
  it('refuses a failed protocol', () => {
    const sample = usable();
    expect(referenceUsable({ ...sample, protocol: { ...sample.protocol, verdict: 'fail' } })).toBe(
      'failed',
    );
  });
  it('accepts a valid reference on both recorded boundaries', () => {
    const sample = usable();
    expect(referenceUsable(sample)).toBeNull();
    sample.protocol.heldOut = recordBlock(1253, 72);
    sample.protocol.drift = 0.125;
    expect(referenceUsable(sample)).toBeNull();
  });

  type ChangeReference = (r: ReturnType<typeof usable>) => object;
  it.each([
    ['wrong version', (r) => ({ ...r, version: 2 })],
    ['non-finite median', (r) => ({ ...r, median: Infinity })],
    ['zero median', (r) => ({ ...r, median: 0 })],
    ['four runs', (r) => ({ ...r, runs: [64, 64, 64, 64] })],
    ['six runs', (r) => ({ ...r, runs: [64, 64, 64, 64, 64, 64] })],
    ['nonpositive run', (r) => ({ ...r, runs: [0, 64, 64, 64, 64] })],
    ['non-finite run', (r) => ({ ...r, runs: [NaN, 64, 64, 64, 64] })],
    ['null closure', (r) => ({ ...r, closure: null })],
    ['empty protocol', (r) => ({ ...r, protocol: {} })],
    ['no blocks', (r) => ({ ...r, protocol: { ...r.protocol, blocks: [] } })],
    ['missing candidate', (r) => ({ ...r, protocol: { ...r.protocol, candidate: null } })],
    ['missing held-out', (r) => ({ ...r, protocol: { ...r.protocol, heldOut: null } })],
  ] satisfies [string, ChangeReference][])('names malformed evidence: %s', (_name, change) => {
    expect(referenceUsable(change(usable()))).toMatch(/^malformed: \S/);
  });

  it.each([
    ['median does not match runs', (r) => ({ ...r, runs: ordinary(65) })],
    [
      'candidate median differs from published median',
      (r) => ({ ...r, protocol: { ...r.protocol, candidate: recordBlock(1175, 63) } }),
    ],
    [
      'candidate runs differ despite identical median',
      (r) => ({ ...r, runs: [67, 64, 62, 65, 63] }),
    ],
    [
      'candidate closure differs within a nested field',
      (r) => ({ ...r, closure: { ...closure, governor: { ...closure.governor, cpus: [0, 2] } } }),
    ],
    [
      'reported safe spread hides failing block medians',
      (r) => ({
        ...r,
        protocol: { ...r.protocol, blocks: [recordBlock(1025, 73), ...r.protocol.blocks.slice(1)] },
      }),
    ],
    [
      'reported safe drift hides failing held-out median',
      (r) => ({ ...r, protocol: { ...r.protocol, heldOut: recordBlock(1253, 55), drift: 0 } }),
    ],
    [
      'reported drift is inside tolerance but differs from derivation',
      (r) => ({ ...r, protocol: { ...r.protocol, drift: 0 } }),
    ],
    [
      'reported drift is outside tolerance',
      (r) => ({ ...r, protocol: { ...r.protocol, drift: -0.2 } }),
    ],
  ] satisfies [string, ChangeReference][])('names inconsistent evidence: %s', (_name, change) => {
    expect(referenceUsable(change(usable()))).toMatch(/^inconsistent: \S/);
  });

  it('cannot turn a forged safe statistic into admissible reference evidence', () => {
    holds(
      fc.property(
        fc.integer({ min: 73, max: 180 }),
        fc.integer({ min: 3, max: 55 }),
        (wide, late) => {
          const sample = usable();
          expect(referenceUsable(sample)).toBeNull();
          const protocol = sample.protocol;
          expect(
            referenceUsable({
              ...sample,
              protocol: {
                ...protocol,
                blocks: [recordBlock(1025, wide), ...protocol.blocks.slice(1)],
              },
            }),
          ).not.toBeNull();
          expect(
            referenceUsable({
              ...sample,
              protocol: { ...protocol, heldOut: recordBlock(1253, late) },
            }),
          ).not.toBeNull();
        },
      ),
    );
  });
});

describe('T7 atomicWrite', () => {
  const path = '/session-2/run.json';
  const fakeFs = (fail: 'write' | 'rename' | null, old: string | undefined) => {
    const bytes = new Map(old === undefined ? [] : [[path, old]]);
    const calls: [string, string, string][] = [];
    const cut = new Error(`cut during ${fail}`);
    const fs = {
      writeFileSync: (where: string, text: string) => {
        calls.push(['write', where, text]);
        bytes.set(where, fail === 'write' ? text.slice(0, 2) : text);
        if (fail === 'write') throw cut;
      },
      renameSync: (from: string, to: string) => {
        calls.push(['rename', from, to]);
        if (fail === 'rename') throw cut;
        const text = bytes.get(from);
        if (text === undefined) throw new Error('no temporary file');
        bytes.set(to, text);
        bytes.delete(from);
      },
    };
    return { fs, bytes, calls, cut };
  };
  it('writes exact text to a temporary sibling and renames it over the previous checkpoint', () => {
    const { fs, bytes, calls } = fakeFs(null, 'previous');
    const text = '{"state":"completed"}\n';
    atomicWrite(fs, path, text);
    expect(calls).toHaveLength(2);
    const tmp = calls[0]?.[1];
    expect(tmp).toMatch(/^\/session-2\/run\.json\.tmp-\d+-\d+$/);
    expect(calls).toEqual([
      ['write', tmp, text],
      ['rename', tmp, path],
    ]);
    expect([...bytes]).toEqual([[path, text]]);
  });
  it.each([
    ['write', 'previous'],
    ['write', undefined],
    ['rename', 'previous'],
    ['rename', undefined],
  ] as const)('a cut at %s preserves destination %s', (stage, old) => {
    const { fs, bytes, calls, cut } = fakeFs(stage, old);
    expect(() => atomicWrite(fs, path, 'next')).toThrow(cut);
    expect(bytes.get(path)).toBe(old);
    expect(calls.map(([op]) => op)).toEqual(stage === 'write' ? ['write'] : ['write', 'rename']);
  });
});
