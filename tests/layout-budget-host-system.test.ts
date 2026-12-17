import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  awaitAdmission,
  darwinHost,
  hostDeps,
  linuxHost,
  procTable,
} from '../tools/layout-budget/host.mjs';
import { livesIn } from '../tools/layout-budget/profile.mjs';

// c2m (.agent/contracts/c2m.md) M1, M4, M6, M8–M10 through the host's DEFAULT system readers (consultant-26 rulings
// H001–H045): /proc, spawnSync, loadavg and the interval timer are served from memory or faked, so nothing reads the real
// host and no case needs a Mac.

type Spawn = (
  cmd: string,
  args: string[],
  options: Record<string, unknown>,
) => { status: number | null; stdout: unknown; pid?: number };
const sys = vi.hoisted(() => ({
  proc: null as Map<string, string | Error> | null,
  procList: null as Error | null,
  spawn: null as Spawn | null,
  spawns: [] as { cmd: string; args: string[]; options: Record<string, unknown> }[],
  load: null as number[] | null,
}));

vi.mock('node:fs', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:fs')>();
  const missing = (path: string) => Object.assign(new Error(`ENOENT: ${path}`), { code: 'ENOENT' });
  const readdirSync = (path: unknown, ...rest: unknown[]): unknown => {
    if (String(path) === '/proc' && (sys.proc !== null || sys.procList !== null)) {
      if (sys.procList !== null) throw sys.procList;
      return [...(sys.proc ?? new Map<string, string>()).keys()];
    }
    return (real.readdirSync as unknown as (...a: unknown[]) => unknown)(path, ...rest);
  };
  const readFileSync = (path: unknown, ...rest: unknown[]): unknown => {
    const m = /^\/proc\/([^/]+)\/stat$/u.exec(String(path));
    if (m !== null && sys.proc !== null) {
      const v = sys.proc.get(m[1] ?? '');
      if (v === undefined) throw missing(String(path));
      if (v instanceof Error) throw v;
      return v;
    }
    return (real.readFileSync as unknown as (...a: unknown[]) => unknown)(path, ...rest);
  };
  return { ...real, default: { ...real, readdirSync, readFileSync }, readdirSync, readFileSync };
});
vi.mock('node:child_process', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:child_process')>();
  const spawnSync = (cmd: string, args: string[], options: Record<string, unknown>): unknown => {
    if (sys.spawn === null)
      return (real.spawnSync as unknown as (...a: unknown[]) => unknown)(cmd, args, options);
    sys.spawns.push({ cmd, args, options });
    return sys.spawn(cmd, args, options);
  };
  return { ...real, default: { ...real, spawnSync }, spawnSync };
});
vi.mock('node:os', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:os')>();
  const loadavg = () => sys.load ?? real.loadavg();
  return { ...real, default: { ...real, loadavg }, loadavg };
});

afterEach(() => {
  sys.proc = null;
  sys.procList = null;
  sys.spawn = null;
  sys.spawns.length = 0;
  sys.load = null;
  vi.useRealTimers();
});

/** A /proc/<pid>/stat line whose command name holds spaces and parentheses; field 22 = start. */
const stat = (pid: number, state: string, start: string) =>
  `${String(pid)} (a (b) c) ${state} 1 ${Array.from({ length: 17 }, () => '0').join(' ')} ${start} 0 0`;

const PS = ' 4242   501 S+   Wed Dec 17 15:20:00 2026\n 4300  4242 R+   Wed Dec 17 15:21:00 2026\n';
const PS_ROW = { ppid: 501, start: 'Wed Dec 17 15:20:00 2026', zombie: false };
/** spawnSync on a Mac: text only for a text encoding, a Buffer otherwise, as Node returns them. */
const macSpawn =
  (status: number | null = 0): Spawn =>
  (cmd, args, options) => {
    const out = (s: string) => ({
      status,
      stdout:
        typeof options['encoding'] === 'string' && options['encoding'] !== '' ? s : Buffer.from(s),
      pid: cmd === 'ps' ? 4300 : 77,
    });
    if (cmd === 'ps') return out(PS);
    if (cmd === 'pmset')
      return out(
        args.join(' ') === '-g batt'
          ? "Now drawing from 'AC Power'\n"
          : ' lowpowermode         1\n',
      );
    if (cmd === 'osascript') return out('2\n');
    return { status: 1, stdout: '', pid: 0 };
  };
/** An injected exec answering each read only for its exact argv (M6) or its thermal JXA read (M8). */
const strictExec =
  (status = 0) =>
  (cmd: string, args: string[]) => {
    const ok = (stdout: string) => ({ status, stdout, pid: 77 });
    if (cmd === 'pmset' && args.length === 2 && args[0] === '-g' && args[1] === 'batt')
      return ok("Now drawing from 'Battery Power'\n");
    if (cmd === 'pmset' && args.length === 1 && args[0] === '-g')
      return ok(' lowpowermode         1\n');
    const script = args[3] ?? '';
    if (
      cmd === 'osascript' &&
      args.length === 4 &&
      args[0] === '-l' &&
      args[1] === 'JavaScript' &&
      args[2] === '-e' &&
      script.includes('NSProcessInfo') &&
      script.includes('thermalState')
    )
      return ok('2\n');
    return { status: 1, stdout: '', pid: 77 };
  };
/** The macOS telemetry's fields (Telemetry is the Linux | macOS union). */
const mac = (t: unknown) =>
  t as { ac: unknown; lowPowerMode: unknown; thermal: unknown; throttle: unknown };
const cpu = (user: number, idle: number) => ({ times: { user, nice: 0, sys: 0, idle, irq: 0 } });

describe('c2m M9 the Linux process table from /proc (H006–H013)', () => {
  it('H006: reads unread when /proc cannot be listed', () => {
    sys.procList = Object.assign(new Error('EACCES: /proc'), { code: 'EACCES' });
    expect(procTable()).toBeNull();
  });
  it('H007–H009: keys the table by the numeric pid entries alone', () => {
    sys.proc = new Map(
      ['17', 'self', 'thread-self', 'aux17', '17aux'].map((name) => [name, stat(17, 'S', '100')]),
    );
    expect([...(procTable() ?? new Map()).keys()]).toEqual([17]);
  });
  it('H010: skips a pid that exited between the listing and its read', () => {
    sys.proc = new Map<string, string | Error>([
      ['17', Object.assign(new Error('ENOENT'), { code: 'ENOENT' })],
      ['18', stat(18, 'S', '200')],
    ]);
    expect(procTable()).toEqual(new Map([[18, { ppid: 1, start: '200', zombie: false }]]));
  });
  it('H012, H013: reads a zombie as a zombie, never alive', () => {
    sys.proc = new Map([['19', stat(19, 'Z', '300')]]);
    const table = procTable();
    expect(table?.get(19)).toEqual({ ppid: 1, start: '300', zombie: true });
    expect(livesIn(table, { pid: 19, start: '300' })).toBe(false);
  });
});

describe('c2m M1 the Linux pressure text (H015, H016)', () => {
  it('names the throttle count as before the port', () => {
    expect(linuxHost().pressureText({ throttleCount: 7 } as never)).toBe('throttle count 7');
  });
});

describe('c2m M9 the bounded exec default (H017–H026)', () => {
  it('reads ps as text through spawnSync, bounded, in the C locale and UTC, its own row left out', () => {
    sys.spawn = macSpawn();
    expect(darwinHost().table()).toEqual(new Map([[4242, PS_ROW]]));
    expect(sys.spawns.map((s) => s.cmd)).toEqual(['ps']);
    const options = sys.spawns[0]?.options ?? {};
    expect(options['timeout']).toBe(5000);
    expect(options['env']).toMatchObject({ LC_ALL: 'C', TZ: 'UTC' });
  });
  it('H037: a read that exits non-zero or times out reads null, whatever it printed', () => {
    for (const status of [1, null]) {
      sys.spawn = macSpawn(status);
      const t = mac(darwinHost().telemetry());
      expect([t.ac, t.lowPowerMode, t.thermal], String(status)).toEqual([null, null, null]);
      expect(darwinHost().table(), String(status)).toBeNull();
    }
  });
});

describe('c2m M6 + M8 the reads macOS runs (H027–H031, H037, H039–H041)', () => {
  it('reads the power source, low-power mode and thermal state through their own commands', () => {
    const t = mac(darwinHost({ exec: strictExec() }).telemetry());
    expect([t.ac, t.lowPowerMode, t.thermal, t.throttle]).toEqual([false, '1', 2, [2]]);
  });
  it('reads every source null when its command fails, whatever it printed', () => {
    const t = mac(darwinHost({ exec: strictExec(1) }).telemetry());
    expect([t.ac, t.lowPowerMode, t.thermal, t.throttle]).toEqual([null, null, null, [null]]);
  });
});

describe('c2m M10 the load read (H032, H033)', () => {
  it("keeps the one-minute load from the host's loadavg", () => {
    sys.load = [1.25, 2, 3];
    expect(darwinHost({ exec: strictExec() }).telemetry().load1).toBe(1.25);
  });
});

describe('c2m M4 + M9 the default ticker (H034–H036)', () => {
  it('samples every 2 s and stops reading once stopped', () => {
    vi.useFakeTimers();
    let reads = 0;
    const cpus = () => {
      reads += 1;
      return [cpu(5 * reads, 95 * reads)];
    };
    const stop = darwinHost({ exec: strictExec(), cpus }).contention();
    vi.advanceTimersByTime(2000);
    expect(stop()).toMatchObject({ samples: 1, minIdle: 0.95, meanIdle: 0.95 });
    const at = reads;
    vi.advanceTimersByTime(4000);
    expect(reads).toBe(at);
  });
});

describe('c2m M6 + M8 the BASE premise reads both power fields (H044, H045)', () => {
  it('reads a closure missing either power field as unread', () => {
    const premise = darwinHost({ exec: strictExec() }).premise;
    expect(premise?.({ closure: { lowPowerMode: '0' }, throttle: [0] })).toBe('unread');
    expect(premise?.({ closure: { ac: true }, throttle: [0] })).toBe('unread');
    expect(premise?.({ closure: { ac: true, lowPowerMode: '0' }, throttle: [0] })).toBeNull();
  });
});

describe('c2r R3 interface through the macOS host (H003–H005)', () => {
  it("binds the recalibration's idle, throttle and closure to the host's own reads", async () => {
    let tick = 0;
    const snaps = [[cpu(0, 0)], [cpu(5, 95)]];
    const host = darwinHost({
      exec: strictExec(),
      cpus: () => snaps[Math.min(tick++, 1)] as never,
      wait: () => Promise.resolve(),
      host: () => 'mac',
    });
    const deps = hostDeps('/nonexistent-store', '/nonexistent-sys', host);
    expect(await deps.idle()).toBe(0.95);
    expect(deps.throttle()).toEqual([2]);
    expect(deps.closure()).toMatchObject({
      platform: 'darwin',
      host: 'mac',
      ac: false,
      lowPowerMode: '1',
    });
  });
});

describe('c2r R4 the admission wait returns at once (H001, H002)', () => {
  const never = () => {
    throw new Error('waited');
  };
  it('returns an admitted first check without waiting', async () => {
    const a = { admitted: true, failed: null, reason: null, telemetry: { load1: 1 } } as never;
    await expect(awaitAdmission(Date.now() + 60000, never, () => Promise.resolve(a))).resolves.toBe(
      a,
    );
  });
  it('returns the last miss at a deadline already reached without waiting', async () => {
    const a = {
      admitted: false,
      failed: 'thermal',
      reason: 'thermal state 2',
      telemetry: { load1: 1 },
    } as never;
    await expect(awaitAdmission(Date.now() - 1, never, () => Promise.resolve(a))).resolves.toBe(a);
  });
});
