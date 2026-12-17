import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  acquireLock,
  admission,
  awaitAdmission,
  closure,
  contention,
  cpuShares,
  fileStore,
  loadReference,
  readReference,
  telemetry,
} from '../tools/layout-budget/host.mjs';
import { referenceUsable } from '../tools/layout-budget/runner.mjs';

// c2r (.agent/contracts/c2r.md) R2 + R3 on a fake /sys: the admission record's typed failure, the reference read once
// and named by its bytes' digest, the turbo mode in telemetry and closure, per-CPU throttle counts, the lock, the
// recalibration launch rule and the reference store.

const temp = (prefix: string) => mkdtempSync(join(tmpdir(), prefix));

interface SysSpec {
  noTurbo?: string;
  throttle?: (string | null)[];
}
/** A /sys tree holding what host.mjs reads: per-CPU throttle counts, the turbo switch, governor, AC. */
const fakeSys = ({ noTurbo = '0\n', throttle = ['3\n', '0\n'] }: SysSpec = {}) => {
  const root = temp('c2r-sys-');
  const cpu = join(root, 'devices/system/cpu');
  throttle.forEach((count, i) => {
    const dir = join(cpu, `cpu${String(i)}`);
    mkdirSync(join(dir, 'thermal_throttle'), { recursive: true });
    mkdirSync(join(dir, 'cpufreq'), { recursive: true });
    writeFileSync(join(dir, 'cpufreq/scaling_cur_freq'), '2700000\n');
    writeFileSync(join(dir, 'cpufreq/scaling_governor'), 'powersave\n');
    if (count !== null) writeFileSync(join(dir, 'thermal_throttle/core_throttle_count'), count);
  });
  mkdirSync(join(cpu, 'cpufreq'), { recursive: true });
  if (noTurbo !== '') {
    mkdirSync(join(cpu, 'intel_pstate'), { recursive: true });
    writeFileSync(join(cpu, 'intel_pstate/no_turbo'), noTurbo);
  }
  mkdirSync(join(root, 'class/power_supply/AC'), { recursive: true });
  writeFileSync(join(root, 'class/power_supply/AC/online'), '1\n');
  return root;
};

const sha = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');

/** A reference referenceUsable accepts, for the given closure. */
const usable = (closed: unknown, median = 400) => ({
  median,
  runs: [median - 2, median - 1, median, median + 1, median + 2],
  closure: closed,
  at: '2026-12-15T00:00:00.000Z',
  version: 1,
  protocol: {
    version: 1,
    options: { settle: 0, gap: 0, spread: 1.02, tolerance: 0.05, idleMin: 0.9 },
    archived: null,
    stale: null,
    blocks: [{ median }, { median }, { median }],
    candidate: {
      median,
      runs: [median - 2, median - 1, median, median + 1, median + 2],
      closure: closed,
    },
    heldOut: { median },
    spread: 1,
    drift: 0,
    verdict: 'pass',
    reason: null,
    canRetry: false,
  },
});

const writeRef = (value: unknown) => {
  const path = join(temp('c2r-ref-'), 'host-reference.json');
  writeFileSync(path, `${JSON.stringify(value)}\n`);
  return path;
};

describe('c2r R2 telemetry on a fake /sys', () => {
  it('reads the turbo switch trimmed, null when intel_pstate is absent', () => {
    expect(telemetry(fakeSys({ noTurbo: '1\n' })).noTurbo).toBe('1');
    expect(telemetry(fakeSys({ noTurbo: '0\n' })).noTurbo).toBe('0');
    expect(telemetry(fakeSys({ noTurbo: '' })).noTurbo).toBeNull();
  });
  it('keeps one throttle count per CPU in CPU number order, null where unreadable, the sum apart', () => {
    const counts = Array.from({ length: 12 }, (_, i) => `${String(100 + i)}\n`);
    const t = telemetry(fakeSys({ throttle: counts }));
    expect(t.throttle).toEqual(Array.from({ length: 12 }, (_, i) => 100 + i));
    expect(t.throttleCount).toBe(
      Array.from({ length: 12 }, (_, i) => 100 + i).reduce((a, v) => a + v),
    );
    const gaps = telemetry(fakeSys({ throttle: ['4\n', null, 'x\n', '-1\n', '2.5\n', '7'] }));
    expect(gaps.throttle).toEqual([4, null, null, null, null, 7]);
    expect(gaps.throttleCount).toBe(11);
  });
  it('the closure carries the turbo mode, so a reference taken in one mode refuses the other', () => {
    expect(closure(fakeSys({ noTurbo: '1\n' }))).toMatchObject({ noTurbo: '1' });
    expect(closure(fakeSys({ noTurbo: '1\n' }))).not.toEqual(closure(fakeSys({ noTurbo: '0\n' })));
    expect(closure(fakeSys())).toEqual(closure(fakeSys()));
  });
});

describe('c2r R2 the reference, read once by its bytes', () => {
  it('names the reference by the sha256 of its bytes and returns it when usable', () => {
    const sys = fakeSys();
    const value = usable(closure(sys));
    expect(referenceUsable(value)).toBeNull();
    const path = writeRef(value);
    const loaded = loadReference(path);
    expect(loaded.id).toBe(sha(readFileSync(path)));
    expect(loaded.reason).toBeNull();
    expect(loaded.value).toEqual(value);
    expect(readReference(path)).toEqual(value);
  });
  it('absent, unparseable and unusable references read null with their reason', () => {
    const dir = temp('c2r-ref-');
    expect(loadReference(join(dir, 'none.json'))).toEqual({
      value: null,
      id: null,
      reason: 'absent',
    });
    const broken = join(dir, 'broken.json');
    writeFileSync(broken, '{"median": 4');
    expect(loadReference(broken)).toEqual({
      value: null,
      id: sha('{"median": 4'),
      reason: 'malformed: json',
    });
    const legacy = writeRef({ median: 377.8, runs: [1, 2, 3, 4, 5], closure: {} });
    expect(loadReference(legacy).reason).toBe('legacy');
    expect(readReference(legacy)).toBeNull();
    const failed = usable(closure(fakeSys()));
    failed.protocol.verdict = 'fail';
    expect(readReference(writeRef(failed))).toBeNull();
  });
});

describe('c2r R2 admission names its first failing predicate', () => {
  const run = async (
    o: {
      ref?: unknown;
      sys?: string;
      idle?: number;
      median?: number;
      path?: string;
    } = {},
  ) => {
    const sys = o.sys ?? fakeSys();
    const path = o.path ?? writeRef(o.ref === undefined ? usable(closure(sys)) : o.ref);
    const seen = { reads: 0, calibrations: 0 };
    const check = await admission({
      sys,
      reference: path,
      read: (p: string) => {
        seen.reads++;
        return readFileSync(p);
      },
      shares: () => Promise.resolve({ idle: o.idle ?? 0.95, iowait: 0.01 }),
      calibrate: () => {
        seen.calibrations++;
        return { median: o.median ?? 404, runs: [] };
      },
    });
    return { check, seen, path };
  };
  it('admits on a usable reference, matching closure, idle and calibration, with the typed record', async () => {
    const { check, seen, path } = await run();
    expect(check).toMatchObject({
      admitted: true,
      failed: null,
      reason: null,
      idle: 0.95,
      calibration: 404,
      reference: 400,
      referenceId: sha(readFileSync(path)),
    });
    expect(check.telemetry).toMatchObject({ noTurbo: '0', throttle: [3, 0], throttleCount: 3 });
    expect(seen).toEqual({ reads: 1, calibrations: 1 });
  });
  it('reference first: absent, unparseable, legacy or failed, whatever else fails', async () => {
    const absent = await run({ path: join(temp('c2r-ref-'), 'none.json'), idle: 0.1 });
    expect(absent.check).toMatchObject({ admitted: false, failed: 'reference', referenceId: null });
    expect(absent.seen.calibrations).toBe(0);
    const legacy = await run({
      ref: { median: 400, runs: [1, 2, 3, 4, 5], closure: {} },
      idle: 0.1,
    });
    expect(legacy.check).toMatchObject({
      failed: 'reference',
      referenceId: sha(readFileSync(legacy.path)),
    });
    const sys = fakeSys();
    const zero = usable(closure(sys), 400);
    zero.median = 0;
    expect((await run({ sys, ref: zero })).check.failed).toBe('reference');
  });
  it('closure before idle: a reference taken with turbo on refuses a turbo-off host', async () => {
    const on = fakeSys({ noTurbo: '0\n' });
    const off = fakeSys({ noTurbo: '1\n' });
    const r = await run({ sys: off, ref: usable(closure(on)), idle: 0.1 });
    expect(r.check).toMatchObject({ admitted: false, failed: 'closure' });
    expect(r.seen.calibrations).toBe(0);
  });
  it('unread before idle: a non-finite idle share never calibrates', async () => {
    const r = await run({ idle: Number.NaN });
    expect(r.check).toMatchObject({ admitted: false, failed: 'unread' });
    expect(r.seen.calibrations).toBe(0);
  });
  it('idle below 90 % refuses before calibrating; exactly 90 % admits', async () => {
    const low = await run({ idle: 0.899 });
    expect(low.check).toMatchObject({ admitted: false, failed: 'idle', calibration: null });
    expect(low.seen.calibrations).toBe(0);
    expect((await run({ idle: 0.9 })).check.admitted).toBe(true);
  });
  it('a non-finite calibration is unread; one past ±5 % is calibration; one inside admits', async () => {
    expect((await run({ median: Number.NaN })).check).toMatchObject({ failed: 'unread' });
    expect((await run({ median: Number.POSITIVE_INFINITY })).check).toMatchObject({
      failed: 'unread',
    });
    expect((await run({ median: 421 })).check).toMatchObject({
      admitted: false,
      failed: 'calibration',
      calibration: 421,
    });
    expect((await run({ median: 379 })).check.failed).toBe('calibration');
    expect((await run({ median: 419 })).check.admitted).toBe(true);
    expect((await run({ median: 381 })).check.admitted).toBe(true);
  });
  it('every refusal is coherent: admitted false with a named failure and a reason', async () => {
    for (const r of [
      await run({ path: join(temp('c2r-ref-'), 'none.json') }),
      await run({ idle: 0.2 }),
      await run({ median: 900 }),
    ]) {
      expect(r.check.admitted).toBe(false);
      expect(r.check.failed).not.toBeNull();
      expect(typeof r.check.reason).toBe('string');
    }
  });
});

describe('c2r R2 cpuShares', () => {
  const stat = (idle: number, iowait: number, busy: number) =>
    `cpu  ${String(busy)} 0 0 ${String(idle)} ${String(iowait)} 0 0 0 0 0\ncpu0 1 1 1 1 1 1 1 1\n`;
  it('idle over the window with iowait counted busy; a window where no time passed is unread', async () => {
    const path = join(temp('c2r-stat-'), 'stat');
    writeFileSync(path, stat(1000, 100, 1000));
    setTimeout(() => {
      writeFileSync(path, stat(1080, 110, 1010));
    }, 20);
    const shares = await cpuShares(120, path);
    expect(shares.idle).toBeCloseTo(80 / 100, 12);
    expect(shares.iowait).toBeCloseTo(10 / 100, 12);
    const still = await cpuShares(0, path);
    expect(still.idle).toBeNaN();
  });
});

describe('c2r R2 contention records every turbo mode it reads', () => {
  it('reads the mode at start and at stop', () => {
    const sys = fakeSys({ noTurbo: '1\n' });
    const stop = contention(sys);
    writeFileSync(join(sys, 'devices/system/cpu/intel_pstate/no_turbo'), '0\n');
    const result = stop();
    expect(result.modes).toEqual(['1', '0']);
  });
});

describe('c2r R2 host-reference.lock', () => {
  it('one holder at a time: a live holder refuses by pid, a dead one is set aside, release frees only its own', () => {
    const dir = temp('c2r-lock-');
    const path = join(dir, 'host-reference.lock');
    const a = acquireLock(path, { pid: 4242, alive: () => true, now: () => 7 });
    expect(readFileSync(path, 'utf8').trim()).toBe('4242');
    expect(() =>
      acquireLock(path, { pid: 5151, alive: (p: number) => p === 4242, now: () => 8 }),
    ).toThrow(/held by pid 4242/u);
    const b = acquireLock(path, { pid: 5151, alive: () => false, now: () => 9 });
    expect(readFileSync(path, 'utf8').trim()).toBe('5151');
    expect(existsSync(join(dir, 'host-reference.lock.stale-9'))).toBe(true);
    a.release();
    expect(readFileSync(path, 'utf8').trim()).toBe('5151');
    b.release();
    expect(existsSync(path)).toBe(false);
    expect(readdirSync(dir).filter((f) => f.includes('.tmp-'))).toEqual([]);
  });
});

describe('c2r R3 fileStore', () => {
  it('maps each name to host-<name>.json, writes through a rename, renames and reads back', () => {
    const dir = temp('c2r-store-');
    const store = fileStore(dir);
    expect(store.exists('candidate')).toBe(false);
    store.write('candidate', { median: 1 });
    expect(existsSync(join(dir, 'host-candidate.json'))).toBe(true);
    expect(store.exists('candidate')).toBe(true);
    store.rename('candidate', 'reference.archived-12');
    expect(store.read('reference.archived-12')).toEqual({ median: 1 });
    expect(existsSync(join(dir, 'host-reference.archived-12.json'))).toBe(true);
    expect(store.exists('candidate')).toBe(false);
    expect(readdirSync(dir).filter((f) => f.includes('.tmp-'))).toEqual([]);
  });
});

describe('c2r R4 awaitAdmission scope', () => {
  const miss = (failed: string) => ({
    admitted: false,
    failed,
    reason: `${failed} miss`,
    telemetry: { load1: 0.5 },
  });
  const pass = { admitted: true, failed: null, reason: null, telemetry: { load1: 0.5 } };
  /** A check answering `answers` in turn, counting its calls. */
  const sequence = (answers: object[]) => {
    let calls = 0;
    const check = () => Promise.resolve(answers[Math.min(calls++, answers.length - 1)]);
    return { check, calls: () => calls };
  };

  it('outside C2 waits past a non-idle miss until the check admits (B1–B4, --pilot keep waiting)', async () => {
    const s = sequence([miss('calibration'), pass]);
    const a = await awaitAdmission(Date.now() + 40, () => undefined, s.check as never);
    expect(a.admitted).toBe(true);
    expect(s.calls()).toBe(2);
  });

  it('in C2 returns at once on a non-idle miss (R4: terminal at once)', async () => {
    const s = sequence([miss('calibration'), pass]);
    const a = await awaitAdmission(Date.now() + 40, () => undefined, s.check as never, {
      hostOnly: true,
    });
    expect(a.failed).toBe('calibration');
    expect(s.calls()).toBe(1);
  });

  it('in C2 waits on an idle miss alone, logging what it waits on', async () => {
    const s = sequence([miss('idle'), pass]);
    const lines: string[] = [];
    const a = await awaitAdmission(Date.now() + 40, (l) => lines.push(l), s.check as never, {
      hostOnly: true,
    });
    expect(a.admitted).toBe(true);
    expect(s.calls()).toBe(2);
    expect(lines).toEqual(['host: waiting — idle miss (load 0.50)']);
  });

  it('returns the last miss once the deadline passes', async () => {
    const s = sequence([miss('idle')]);
    const a = await awaitAdmission(Date.now() + 30, () => undefined, s.check as never, {
      hostOnly: true,
    });
    expect(a.failed).toBe('idle');
    // It sleeps until the deadline between checks (at most 30 s), so a 30 ms deadline sees two or three checks.
    expect(s.calls()).toBeGreaterThanOrEqual(2);
    expect(s.calls()).toBeLessThanOrEqual(3);
  });

  it('stops at the deadline itself: a check ending exactly on it is the last (consultant-23 R5)', async () => {
    vi.useFakeTimers({ now: 1000 });
    try {
      let calls = 0;
      const check = () => {
        calls++;
        return calls === 1
          ? new Promise((resolve) => setTimeout(() => resolve(miss('idle')), 30))
          : Promise.resolve(pass);
      };
      const pending = awaitAdmission(1030, () => undefined, check as never, { hostOnly: true });
      await vi.runAllTimersAsync();
      const a = await pending;
      expect(a.failed).toBe('idle');
      expect(calls).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
