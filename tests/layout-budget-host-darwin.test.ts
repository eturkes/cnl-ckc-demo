import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  admission,
  awaitAdmission,
  darwinHost,
  hostDeps,
  linuxHost,
  procTable,
} from '../tools/layout-budget/host.mjs';
import { canonical } from '../tools/layout-budget/runner.mjs';

// c2m (.agent/contracts/c2m.md) M4, M6–M10 on macOS through injected readers: telemetry, closure, the BASE premise, the
// ticker, the process table and admission's order — every failed read null, never a value — beside Linux unchanged.

const BATT_AC =
  "Now drawing from 'AC Power'\n -InternalBattery-0 (id=1)\t100%; charged; 0:00 remaining present: true\n";
const BATT_BATTERY =
  "Now drawing from 'Battery Power'\n -InternalBattery-0 (id=1)\t87%; discharging\n";
const PMSET = (v: string) =>
  `System-wide power settings:\nCurrently in use:\n standby              1\n lowpowermode         ${v}\n womp                 1\n`;
const PS = ' 4242   501 S+   Wed Dec 17 15:20:00 2026\n 4300  4242 R+   Wed Dec 17 15:21:00 2026\n';

const cpu = (user: number, idle: number) => ({ times: { user, nice: 0, sys: 0, idle, irq: 0 } });

interface Fake {
  batt?: string;
  pmset?: string;
  thermal?: string;
  ps?: string;
  fail?: string[];
  cpus?: { times: Record<string, number> }[][];
}
const fake = (o: Fake = {}) => {
  const calls: string[] = [];
  let tick = 0;
  const cpus = o.cpus ?? [[cpu(0, 0)], [cpu(5, 95)]];
  const ticks: (() => void)[] = [];
  const host = darwinHost({
    exec: (cmd: string, args: string[]) => {
      calls.push(cmd);
      if (o.fail?.includes(cmd)) return { status: 1, stdout: '', pid: 9 };
      if (cmd === 'osascript') return { status: 0, stdout: o.thermal ?? '0\n', pid: 1 };
      if (cmd === 'pmset')
        return {
          status: 0,
          stdout: args[1] === 'batt' ? (o.batt ?? BATT_AC) : (o.pmset ?? PMSET('0')),
          pid: 1,
        };
      if (cmd === 'ps') return { status: 0, stdout: o.ps ?? PS, pid: 4300 };
      throw new Error(`unexpected ${cmd}`);
    },
    cpus: () => cpus[Math.min(tick++, cpus.length - 1)] as never,
    load: () => 23.5,
    host: () => 'mac',
    wait: () => Promise.resolve(),
    every: (fn: () => void) => {
      ticks.push(fn);
      return () => undefined;
    },
  });
  return { host, calls, ticks };
};

describe('c2m M10 telemetry on macOS', () => {
  it('reads power, low-power mode and thermal state, every Linux-only field null', () => {
    const { host, calls } = fake();
    expect(host.telemetry()).toEqual({
      platform: 'darwin',
      load1: 23.5,
      mhz: null,
      governor: null,
      ac: true,
      lowPowerMode: '0',
      noTurbo: null,
      thermal: 0,
      throttle: [0],
      throttleCount: null,
      maxTempC: null,
    });
    expect(calls.sort()).toEqual(['osascript', 'pmset', 'pmset']);
  });
  it('reads null wherever a read fails or parses to nothing', () => {
    const t = fake({ fail: ['osascript', 'pmset'] }).host.telemetry();
    expect([t.ac, 'lowPowerMode' in t ? t.lowPowerMode : 'x', t.throttle]).toEqual([
      null,
      null,
      [null],
    ]);
    const odd = fake({
      thermal: 'nominal',
      batt: BATT_AC + BATT_BATTERY,
      pmset: PMSET('2'),
    }).host.telemetry();
    expect([odd.ac, 'lowPowerMode' in odd ? odd.lowPowerMode : 'x', odd.throttle]).toEqual([
      null,
      null,
      [null],
    ]);
    expect(
      fake({ batt: BATT_BATTERY, pmset: PMSET('1'), thermal: '2' }).host.telemetry(),
    ).toMatchObject({
      ac: false,
      lowPowerMode: '1',
      thermal: 2,
      throttle: [2],
    });
  });
});

describe('c2m M6 the macOS closure', () => {
  it('names host, node, workload, platform and the power state, nothing else', () => {
    const { host } = fake();
    const c = host.closure(host.telemetry());
    expect(Object.keys(c).sort()).toEqual([
      'ac',
      'host',
      'lowPowerMode',
      'node',
      'platform',
      'workload',
    ]);
    expect(c).toMatchObject({
      host: 'mac',
      node: process.version,
      platform: 'darwin',
      ac: true,
      lowPowerMode: '0',
    });
    const sys = mkdtempSync(join(tmpdir(), 'c2m-sys-'));
    mkdirSync(join(sys, 'devices/system/cpu'), { recursive: true });
    const linux = linuxHost(sys);
    expect(Object.keys(linux.closure(linux.telemetry())).sort()).toEqual([
      'ac',
      'governor',
      'host',
      'noTurbo',
      'node',
      'workload',
    ]);
    expect(c['workload']).toBe(linux.closure(linux.telemetry())['workload']);
  });
});

describe('c2m M4 idle shares and the ticker on macOS', () => {
  it('reads idle over os.cpus() ticks, iowait null; an unread pair reads NaN', async () => {
    expect(await fake().host.shares(5000)).toEqual({ idle: 0.95, iowait: null });
    const reset = fake({ cpus: [[cpu(10, 10)], [cpu(5, 95)]] });
    expect(await reset.host.shares(5000)).toEqual({ idle: Number.NaN, iowait: null });
  });
  it('the ticker samples finite shares alone and reads no mode', () => {
    const f = fake({ cpus: [[cpu(0, 0)], [cpu(10, 90)], [cpu(5, 100)], [cpu(25, 180)]] });
    const stop = f.host.contention();
    for (let k = 0; k < 3; k++) f.ticks[0]?.();
    const read = stop();
    expect(read).toMatchObject({ samples: 2, minIdle: 0.8, modes: null });
    expect(read.meanIdle).toBeCloseTo(0.85, 12);
  });
});

describe('c2m M9 the macOS process table', () => {
  it('leaves the ps child out and reads null when ps fails', () => {
    expect([...(fake().host.table()?.keys() ?? [])]).toEqual([4242]);
    expect(fake({ fail: ['ps'] }).host.table()).toBeNull();
    expect(fake({ ps: 'garbage\n' }).host.table()).toBeNull();
  });
});

describe('c2m M6 + M8 the macOS BASE premise', () => {
  it('needs both power fields read and thermal 0; Linux has none', () => {
    const { host } = fake();
    const premise = host.premise as NonNullable<typeof host.premise>;
    expect(premise({ closure: { ac: true, lowPowerMode: '0' }, throttle: [0] })).toBeNull();
    expect(premise({ closure: { ac: false, lowPowerMode: '1' }, throttle: [0] })).toBeNull();
    expect(premise({ closure: { ac: null, lowPowerMode: '0' }, throttle: [0] })).toBe('unread');
    expect(premise({ closure: { ac: true, lowPowerMode: null }, throttle: [0] })).toBe('unread');
    expect(premise({ closure: { ac: true, lowPowerMode: '0' }, throttle: [1] })).toBe('thermal');
    expect(premise({ closure: { ac: true, lowPowerMode: '0' }, throttle: [0, 0] })).toBe('thermal');
    expect(linuxHost().premise).toBeUndefined();
    expect('premise' in hostDeps(undefined, undefined, linuxHost())).toBe(false);
    expect(hostDeps(undefined, undefined, host).premise).toBe(host.premise);
  });
});

/** A reference recalibrate's protocol would publish for `closure` (as the Linux suite's `usable`). */
const usable = (closure: unknown, median = 400) => ({
  median,
  runs: [median - 2, median - 1, median, median + 1, median + 2],
  closure,
  at: '2026-12-17T00:00:00.000Z',
  version: 1,
  protocol: {
    version: 1,
    options: { settle: 0, gap: 0, spread: 1.02, tolerance: 0.05, idleMin: 0.9 },
    archived: null,
    stale: null,
    blocks: [
      { median, throttle: [0] },
      { median, throttle: [0] },
      { median, throttle: [0] },
    ],
    candidate: {
      median,
      runs: [median - 2, median - 1, median, median + 1, median + 2],
      closure,
      throttle: [0],
    },
    heldOut: { median, throttle: [0] },
    spread: 1,
    drift: 0,
    verdict: 'pass',
    reason: null,
    canRetry: false,
  },
});

describe('c2m M8 admission order on macOS', () => {
  const run = async (o: Fake & { idle?: number; ref?: Fake } = {}) => {
    const now = fake(o);
    const at = fake(o.ref ?? {}).host;
    const path = join(mkdtempSync(join(tmpdir(), 'c2m-ref-')), 'host-reference.json');
    writeFileSync(path, JSON.stringify(usable(at.closure(at.telemetry()))));
    let calibrations = 0;
    const a = await admission({
      host: now.host,
      reference: path,
      shares: () => Promise.resolve({ idle: o.idle ?? 0.95, iowait: null }),
      calibrate: () => {
        calibrations++;
        return { median: 401 };
      },
    });
    return { a, calibrations };
  };
  it('admits a nominal host on AC, its telemetry the macOS record', async () => {
    const { a, calibrations } = await run();
    expect(a).toMatchObject({ admitted: true, failed: null, iowait: null, calibration: 401 });
    expect(a.telemetry).toMatchObject({ platform: 'darwin', thermal: 0 });
    expect(calibrations).toBe(1);
  });
  it('closure first: a power change refuses before idle and thermal', async () => {
    const { a, calibrations } = await run({ batt: BATT_BATTERY, idle: 0.1, thermal: '2' });
    expect(a).toMatchObject({ admitted: false, failed: 'closure' });
    expect(calibrations).toBe(0);
    expect((await run({ fail: ['pmset'] })).a.failed).toBe('closure');
  });
  it('unread before idle: an unread idle share or thermal state refuses unread, whatever idle reads', async () => {
    expect((await run({ idle: Number.NaN, thermal: '3' })).a).toMatchObject({
      failed: 'unread',
      reason: 'idle share unread',
    });
    expect((await run({ idle: 0.1, fail: ['osascript'] })).a).toMatchObject({
      failed: 'unread',
      reason: 'thermal state null unread',
    });
  });
  it('idle before thermal; thermal before calibration', async () => {
    expect((await run({ idle: 0.5, thermal: '1' })).a.failed).toBe('idle');
    const warm = await run({ thermal: '1' });
    expect(warm.a).toMatchObject({ failed: 'thermal', reason: 'thermal state 1 above nominal' });
    expect(warm.calibrations).toBe(0);
  });
});

describe('c2m M8 a C2 before-check waits out a warm host', () => {
  const miss = (failed: string) => ({
    admitted: false,
    failed,
    reason: `${failed} miss`,
    telemetry: { load1: 0.5 },
  });
  const pass = { admitted: true, failed: null, reason: null, telemetry: { load1: 0.5 } };
  it('waits on a thermal miss as on idle, and returns at once on an unread one', async () => {
    let calls = 0;
    const answers = [miss('thermal'), pass];
    const a = await awaitAdmission(
      Date.now() + 40,
      () => undefined,
      (() => Promise.resolve(answers[calls++])) as never,
      {
        hostOnly: true,
      },
    );
    expect([a.admitted, calls]).toEqual([true, 2]);
    let once = 0;
    const u = await awaitAdmission(
      Date.now() + 40,
      () => undefined,
      (() => {
        once++;
        return Promise.resolve(miss('unread'));
      }) as never,
      { hostOnly: true },
    );
    expect([u.failed, once]).toEqual(['unread', 1]);
  });
  it('the reference written by a macOS host reads its closure back equal', () => {
    const { host } = fake();
    expect(canonical(host.closure(host.telemetry()))).toBe(
      canonical(fake().host.closure(fake().host.telemetry())),
    );
  });
});

describe('c2m M9 the Linux process table read off /proc', () => {
  it('holds this process under its parent, alive, and a child whose name carries ") " under this process', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'c2m-proc-'));
    const name = join(dir, 'x) y');
    // node, not sleep: an argv[0]-dispatched coreutils (ubuntu-26.04's) exits under any other name.
    symlinkSync(process.execPath, name);
    const child = spawn(name, ['-e', 'setTimeout(() => undefined, 30000)'], { stdio: 'ignore' });
    try {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const table = procTable();
      expect(table).not.toBeNull();
      const me = table?.get(process.pid);
      expect(me).toMatchObject({ ppid: process.ppid, zombie: false });
      expect(me?.start).toMatch(/^\d+$/u);
      const row = table?.get(child.pid ?? -1);
      expect(row).toMatchObject({ ppid: process.pid, zombie: false });
      expect(row?.start).toMatch(/^\d+$/u);
    } finally {
      child.kill('SIGKILL');
    }
  });
});
