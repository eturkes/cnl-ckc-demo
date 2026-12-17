import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import {
  admission,
  awaitAdmission,
  darwinHost,
  hostDeps,
  linuxHost,
} from '../tools/layout-budget/host.mjs';
import {
  batt,
  cpu,
  darwinClosure,
  darwinReading,
  macReference,
  nominal,
  psRows,
  settings,
} from './support/c2m-fixtures';

vi.mock('node:os', async (load) => ({
  ...(await load<typeof import('node:os')>()),
  hostname: () => 'fixture',
  loadavg: () => [1.25, 0, 0],
}));

const serialize = (value: object) => JSON.stringify(value, Object.keys(value).sort());
const replies = { batt, settings, thermal: nominal, ps: psRows };
const fakeReaders = (initial: Partial<typeof replies> = {}) => {
  const text = { ...replies, ...initial };
  let counters = [cpu(100, 100), cpu(100, 100)];
  const exec = vi.fn((command: string, args: readonly string[]) => {
    const output =
      command === 'ps'
        ? text.ps
        : command === 'osascript'
          ? text.thermal
          : args.includes('batt')
            ? text.batt
            : text.settings;
    return { stdout: output, status: 0, pid: 395 };
  });
  const cpus = vi.fn(() => counters);
  const set = (values: typeof counters) => {
    counters = values;
  };
  const wait = vi.fn(() => Promise.resolve());
  const cancel = vi.fn();
  const listeners: (() => void)[] = [];
  const every = vi.fn((fn: () => void, _ms: number) => {
    listeners.push(fn);
    return cancel;
  });
  const deps = { exec, cpus, load: () => 1.25, host: () => 'fixture', wait, every };
  return { deps, exec, wait, every, cancel, set, listeners, text };
};

const closureNoDigest = (closed: object) => {
  expect(closed).toHaveProperty('workload', expect.stringMatching(/^[0-9a-f]{64}$/u));
  return { ...closed, workload: '<digest>' };
};

describe('T8 injected host readers', () => {
  it('M1 keeps the serialized Linux telemetry and closure over the same sysfs bytes', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const sys = mkdtempSync(join(here, 'c2m-sys-'));
    const put = (name: string, data: string) => {
      const path = join(sys, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, data);
    };
    try {
      put('devices/system/cpu/cpu10/cpufreq/scaling_cur_freq', '1800000\n');
      put('devices/system/cpu/cpu0/cpufreq/scaling_cur_freq', '2600000\n');
      put('devices/system/cpu/cpu0/cpufreq/scaling_governor', 'powersave\n');
      put('devices/system/cpu/cpu0/thermal_throttle/core_throttle_count', '5\n');
      put('devices/system/cpu/intel_pstate/no_turbo', '1\n');
      put('class/power_supply/AC/online', '1\n');
      put('class/thermal/thermal_zone0/temp', '52500\n');
      const host = linuxHost(sys);
      const telemetry = host.telemetry();
      expect(host.platform).toBe('linux');
      expect(serialize(telemetry)).toBe(
        '{"ac":true,"governor":"powersave","load1":1.25,"maxTempC":52.5,"mhz":2200,"noTurbo":"1","throttle":[5,null],"throttleCount":5}',
      );
      expect(serialize(closureNoDigest(host.closure(telemetry)))).toBe(
        serialize({
          host: 'fixture',
          node: process.version,
          workload: '<digest>',
          governor: 'powersave',
          ac: true,
          noTurbo: '1',
        }),
      );
      const stop = host.contention();
      put('devices/system/cpu/intel_pstate/no_turbo', '0\n');
      expect(stop().modes).toEqual(['1', '0']);
    } finally {
      rmSync(sys, { recursive: true, force: true });
    }
  });
  it('M6/M8/M10 records exactly the macOS telemetry and closure, null for every unread field', () => {
    const f = fakeReaders();
    const host = darwinHost(f.deps);
    expect(host.platform).toBe('darwin');
    const first = host.telemetry();
    expect(first).toEqual(darwinReading());
    expect(closureNoDigest(host.closure(first))).toEqual({
      ...darwinClosure,
      workload: '<digest>',
    });
    f.text.batt = 'source unread';
    f.text.settings = 'mode unread';
    f.text.thermal = '4';
    expect(host.telemetry()).toEqual(darwinReading(null, null, null));
    expect(closureNoDigest(host.closure(host.telemetry()))).toEqual({
      ...darwinClosure,
      workload: '<digest>',
      ac: null,
      lowPowerMode: null,
    });
    expect(host.pressureText(first)).toContain('thermal state 0');
    expect(host.pressure(first)).toBeNull();
    expect(host.pressure(host.telemetry())).toBe('unread');
    for (const warm of ['1', '2', '3']) {
      f.text.thermal = warm;
      const reading = host.telemetry();
      expect(host.pressure(reading)).toBe('warm');
      expect(host.pressureText(reading)).toContain('thermal state ' + warm);
    }
  });
  it('M4 reads exactly 90% over five seconds and does not measure iowait', async () => {
    const f = fakeReaders();
    f.wait.mockImplementationOnce(() => {
      f.set([cpu(190, 110), cpu(280, 120)]);
      return Promise.resolve();
    });
    expect(await darwinHost(f.deps).shares(5000)).toEqual({ idle: 0.9, iowait: null });
    expect(f.wait).toHaveBeenCalledExactlyOnceWith(5000);
    expect(f.cpus).toHaveBeenCalledTimes(2);
  });
  it('M4/M7/M8 ticker samples every two seconds and never reads thermal or power', () => {
    const f = fakeReaders();
    const stop = darwinHost(f.deps).contention();
    expect(f.every).toHaveBeenCalledTimes(1);
    expect(f.every.mock.calls[0]?.[1]).toBe(2000);
    const tick = f.listeners[0];
    if (!tick) throw new Error('ticker did not register');
    tick(); // Zero delta, no sample.
    f.set([cpu(190, 110), cpu(100, 100)]);
    tick(); // 90 / 100
    f.set([cpu(270, 130), cpu(100, 100)]);
    tick(); // 80 / 100
    const reading = stop();
    expect(reading).toMatchObject({ samples: 2, minIdle: 0.8, modes: null });
    expect(reading).toHaveProperty('meanIdle', expect.closeTo(0.85, 10));
    expect(f.cancel).toHaveBeenCalledTimes(1);
    expect(f.exec).not.toHaveBeenCalled();
  });
  it('M9 one ps read excludes itself, then a nonzero exit discards that same stdout', () => {
    const f = fakeReaders();
    const host = darwinHost(f.deps);
    const table = host.table() as Map<number, unknown> | null;
    expect(f.exec).toHaveBeenCalledTimes(1);
    expect(f.exec).toHaveBeenLastCalledWith('ps', ['-axo', 'pid=,ppid=,stat=,lstart=']);
    expect(table).toBeInstanceOf(Map);
    expect(table?.has(395)).toBe(false);
    expect(table?.has(393)).toBe(true);
    f.exec.mockReturnValueOnce({ stdout: psRows, status: 1, pid: 395 });
    expect(host.table()).toBeNull();
    expect(f.exec).toHaveBeenCalledTimes(2);
  });
  it('M8 hostDeps exposes the macOS BASE premise, not just the Linux throttle reader', () => {
    const host = darwinHost(fakeReaders().deps);
    const deps = hostDeps(undefined, undefined, host) as unknown as {
      premise?: (base: { closure: object; throttle: number[] }) => string | null;
    };
    const close = host.closure(host.telemetry());
    expect(deps.premise).toBeTypeOf('function');
    const premise = deps.premise;
    if (!premise) throw new Error('no recalibration premise');
    expect(premise({ closure: close, throttle: [0] })).toBeNull();
    expect(premise({ closure: close, throttle: [1] })).toBe('thermal');
    expect(premise({ closure: { ...close, ac: null }, throttle: [0] })).toBe('unread');
    expect(premise({ closure: { ...close, lowPowerMode: null }, throttle: [0] })).toBe('unread');
  });
});

const admissionCase = async (cfg: {
  ref?: boolean;
  samePower?: boolean;
  idle: number;
  state: string;
  median: number;
}) => {
  const f = fakeReaders({ thermal: cfg.state });
  const host = darwinHost(f.deps);
  const close = host.closure(host.telemetry());
  const reference =
    cfg.ref === false
      ? {}
      : macReference(cfg.samePower === false ? { ...close, ac: false } : close);
  const bytes = Buffer.from(JSON.stringify(reference));
  const read = vi.fn(() => bytes);
  const measure = vi.fn(() => ({ median: cfg.median, runs: [cfg.median] }));
  // shares is the inherited c2r injection, so no actual delays or calibration run.
  const options = {
    host,
    read,
    calibrate: measure,
    shares: () => Promise.resolve({ idle: cfg.idle, iowait: null }),
  };
  const result = await admission(options as never);
  return { result, read, measure, digest: createHash('sha256').update(bytes).digest('hex') };
};
const logLine = () => undefined;

describe('T9 darwin admission order and deadlines', () => {
  it.each([
    [
      'reference before every other defect',
      { ref: false, samePower: false, idle: NaN, state: '?', median: Infinity },
      'reference',
      0,
    ],
    [
      'closure before unread idle, unknown thermal',
      { samePower: false, idle: NaN, state: '?', median: Infinity },
      'closure',
      0,
    ],
    [
      'unread idle before thermal and calibration',
      { idle: NaN, state: '2', median: Infinity },
      'unread',
      0,
    ],
    ['unread thermal before low idle', { idle: 0.1, state: '?', median: Infinity }, 'unread', 0],
    ['low idle before warm thermal', { idle: 0.8999, state: '1', median: Infinity }, 'idle', 0],
    [
      'warm thermal before bad calibration',
      { idle: 0.98, state: '1', median: Infinity },
      'thermal',
      0,
    ],
    ['nonfinite calibration', { idle: 0.98, state: '0', median: Infinity }, 'unread', 1],
    ['calibration above +5%', { idle: 0.98, state: '0', median: 420.1 }, 'calibration', 1],
    ['calibration below -5%', { idle: 0.98, state: '0', median: 379.9 }, 'calibration', 1],
    ['exact idle and upper calibration boundary', { idle: 0.9, state: '0', median: 420 }, null, 1],
    ['exact lower calibration boundary', { idle: 0.98, state: '0', median: 380 }, null, 1],
  ] as const)('M4/M5/M8 %s', async (_name, cfg, failed, calls) => {
    const { result, read, measure, digest } = await admissionCase(cfg);
    expect(result).toMatchObject({
      admitted: failed === null,
      failed,
      referenceId: digest,
      iowait: null,
    });
    expect(read).toHaveBeenCalledTimes(1);
    expect(measure).toHaveBeenCalledTimes(calls);
  });
  it.each(['idle', 'thermal'] as const)('M8 hostOnly waits on %s until nominal', async (failed) => {
    vi.useFakeTimers({ now: 1000 });
    try {
      const check = vi
        .fn()
        .mockResolvedValueOnce({
          admitted: false,
          failed,
          reason: failed + ' miss',
          telemetry: darwinReading(1),
        })
        .mockResolvedValue({
          admitted: true,
          failed: null,
          reason: null,
          telemetry: darwinReading(),
        });
      const log = vi.fn();
      const pending = awaitAdmission(1030, log, check, { hostOnly: true } as never);
      await vi.runAllTimersAsync();
      expect(await pending).toMatchObject({ admitted: true, failed: null });
      expect(check).toHaveBeenCalledTimes(2);
      expect(log).toHaveBeenCalledWith(expect.stringContaining(failed + ' miss'));
    } finally {
      vi.useRealTimers();
    }
  });
  it.each(['reference', 'closure', 'unread', 'calibration'] as const)(
    'M8 hostOnly returns immediately on %s',
    async (failed) => {
      vi.useFakeTimers({ now: 1000 });
      try {
        const check = vi
          .fn()
          .mockResolvedValueOnce({
            admitted: false,
            failed,
            reason: failed + ' miss',
            telemetry: darwinReading(1),
          })
          .mockResolvedValue({
            admitted: true,
            failed: null,
            reason: null,
            telemetry: darwinReading(),
          });
        const pending = awaitAdmission(1030, logLine, check, { hostOnly: true } as never);
        await vi.runAllTimersAsync();
        expect(await pending).toMatchObject({ admitted: false, failed });
        expect(check).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    },
  );
  it.each(['idle', 'thermal'] as const)(
    'M8 check ending exactly on the deadline returns %s without waiting again',
    async (failed) => {
      vi.useFakeTimers({ now: 1000 });
      try {
        const check = vi.fn(
          () =>
            new Promise((resolve) => {
              setTimeout(
                () =>
                  resolve({ admitted: false, failed, reason: failed, telemetry: darwinReading(1) }),
                30,
              );
            }),
        );
        const log = vi.fn();
        const pending = awaitAdmission(1030, log, check as never, { hostOnly: true } as never);
        await vi.runAllTimersAsync();
        expect(await pending).toMatchObject({ admitted: false, failed });
        expect(check).toHaveBeenCalledTimes(1);
        expect(log).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    },
  );
});
