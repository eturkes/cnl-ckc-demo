// Host admission (`.agent/contracts/g4.md` `## Budgets (g4c)` E5, `.agent/contracts/c2r.md` R2 + R3): CPU idle
// over 5 s, a fixed single-thread calibration against this host's quiet reference, the telemetry each batch records,
// the lock every admitted run and `--calibrate` hold, and the reference store `recalibrate` writes through. The
// reference is host-local (machine facts never enter the tree).
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  linkSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { hostname, loadavg } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { atomicWrite, canonical, referenceUsable } from './runner.mjs';

export const IDLE_MIN = 0.9;
export const CALIBRATION_TOLERANCE = 0.05;
export const SYS = '/sys';
export const STORE = fileURLToPath(
  new URL('../../node_modules/.cache/cnl-ckc-demo/layout-budget/', import.meta.url),
);
export const REFERENCE = join(STORE, 'host-reference.json');
export const LOCK = join(STORE, 'host-reference.lock');

/** @param {number} ms */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** @param {string} stat @returns {{ idle: number, iowait: number, total: number }} */
const cpuTimes = (stat) => {
  const fields = (readFileSync(stat, 'utf8').split('\n')[0] ?? '')
    .trim()
    .split(/\s+/u)
    .slice(1, 9)
    .map(Number);
  const [user = 0, nice = 0, system = 0, idle = 0, iowait = 0, irq = 0, softirq = 0, steal = 0] =
    fields;
  // iowait counts as busy: a CPU waiting on the disk is not a quiet host (scientist-2 r4 D1).
  return { idle, iowait, total: user + nice + system + idle + iowait + irq + softirq + steal };
};

/**
 * Share of all CPUs idle over `ms` (iowait excluded) and the iowait share apart; both NaN when no CPU time passed,
 * which admission reads `unread`.
 *
 * @param {number} [ms]
 * @param {string} [stat]
 */
export const cpuShares = async (ms = 5000, stat = '/proc/stat') => {
  const a = cpuTimes(stat);
  await sleep(ms);
  const b = cpuTimes(stat);
  const total = b.total - a.total;
  return total > 0
    ? { idle: (b.idle - a.idle) / total, iowait: (b.iowait - a.iowait) / total }
    : { idle: Number.NaN, iowait: Number.NaN };
};
/** @param {number} [ms] */
export const idleShare = async (ms = 5000) => (await cpuShares(ms)).idle;

// The calibration workload, inside a function: a top-level `let` in an `-e` script lives in script
// scope, which runs the same loop about six times slower than the probed module (1,813 ms against
// 305 ms).
const SCRIPT =
  '(()=>{const t=performance.now();let x=1;for(let i=0;i<3e8;i++)x=(Math.imul(x,1103515245)+12345)|0;' +
  'process.stdout.write(String(performance.now()-t)+" "+x)})()';

/**
 * The calibration workload: 3 × 10⁸ `Math.imul` steps in a fresh Node child (wall ms), the
 * median of five.
 */
export const calibrate = () => {
  const runs = Array.from({ length: 5 }, () =>
    Number(execFileSync(process.execPath, ['-e', SCRIPT], { encoding: 'utf8' }).split(' ')[0]),
  ).sort((a, b) => a - b);
  return { median: /** @type {number} */ (runs[2]), runs };
};

/** @param {string} path @returns {string | null} */
const readText = (path) => {
  try {
    return readFileSync(path, 'utf8').trim();
  } catch {
    return null;
  }
};
/** @param {string} path */
const readNumber = (path) => {
  const text = readText(path);
  return text === null ? null : Number(text);
};
/** A counter file's value, null when unreadable or not a non-negative integer. @param {string} path */
const readCount = (path) => {
  const text = readText(path);
  return text !== null && /^\d+$/u.test(text) ? Number(text) : null;
};

/** Telemetry recorded with every admission check. @param {string} [sys] */
export const telemetry = (sys = SYS) => {
  const cpu = `${sys}/devices/system/cpu`;
  // CPU number order: a per-CPU list compares element by element across reads.
  const cpus = readdirSync(cpu)
    .filter((d) => /^cpu\d+$/u.test(d))
    .sort((a, b) => Number(a.slice(3)) - Number(b.slice(3)));
  const mhz = cpus
    .map((c) => readNumber(`${cpu}/${c}/cpufreq/scaling_cur_freq`))
    .filter((v) => v !== null)
    .map(Number);
  const throttle = cpus.map((c) => readCount(`${cpu}/${c}/thermal_throttle/core_throttle_count`));
  const supplies = `${sys}/class/power_supply`;
  const ac = existsSync(supplies)
    ? readdirSync(supplies)
        .filter((d) => d.startsWith('AC') || d.startsWith('ADP'))
        .map((d) => readNumber(`${supplies}/${d}/online`))
    : [];
  const zones = `${sys}/class/thermal`;
  const temps = existsSync(zones)
    ? readdirSync(zones)
        .filter((d) => d.startsWith('thermal_zone'))
        .map((d) => readNumber(`${zones}/${d}/temp`))
        .filter((v) => v !== null)
        .map(Number)
    : [];
  return {
    load1: loadavg()[0] ?? 0,
    mhz: mhz.length === 0 ? null : mhz.reduce((a, v) => a + v, 0) / mhz.length / 1000,
    governor: readText(`${cpu}/cpu0/cpufreq/scaling_governor`),
    ac: ac.length === 0 ? null : ac.every((v) => v === 1),
    noTurbo: readText(`${cpu}/intel_pstate/no_turbo`),
    throttle,
    throttleCount: throttle.reduce((/** @type {number} */ a, v) => a + (v ?? 0), 0),
    maxTempC: temps.length === 0 ? null : Math.max(...temps) / 1000,
  };
};

/** @param {ReturnType<typeof telemetry>} t */
const closureOf = (t) => ({
  host: hostname(),
  node: process.version,
  workload: createHash('sha256').update(SCRIPT).digest('hex'),
  governor: t.governor,
  ac: t.ac,
  noTurbo: t.noTurbo,
});
/**
 * The reference's closure: a change in any part needs a new `--calibrate` (scientist-2 r4 D1); the turbo mode
 * among them, so a reference taken in one mode refuses every batch in the other (c2r R2).
 *
 * @param {string} [sys]
 */
export const closure = (sys = SYS) => closureOf(telemetry(sys));

/**
 * The reference, its bytes read once: `id` = their sha256, `value` the record when `referenceUsable` accepts it.
 *
 * @param {string} [path]
 * @param {(path: string) => Buffer | string} [read]
 * @returns {{ value: { median: number, runs: number[], closure: unknown } | null, id: string | null, reason: string | null }}
 */
export const loadReference = (path = REFERENCE, read = readFileSync) => {
  /** @type {Buffer | string} */
  let bytes;
  try {
    bytes = read(path);
  } catch (cause) {
    const code = /** @type {{ code?: unknown }} */ (cause).code;
    return {
      value: null,
      id: null,
      reason: code === 'ENOENT' ? 'absent' : `unreadable: ${String(code)}`,
    };
  }
  const id = createHash('sha256').update(bytes).digest('hex');
  /** @type {unknown} */
  let value;
  try {
    value = JSON.parse(String(bytes));
  } catch {
    return { value: null, id, reason: 'malformed: json' };
  }
  const reason = referenceUsable(value);
  return reason === null
    ? {
        value: /** @type {{ median: number, runs: number[], closure: unknown }} */ (value),
        id,
        reason,
      }
    : { value: null, id, reason };
};

/** The usable reference, else null (c2r R3). @param {string} [path] */
export const readReference = (path = REFERENCE) => loadReference(path).value;

/** @param {number} x */
const pct = (x) => `${(100 * x).toFixed(1)} %`;

/**
 * @typedef {{ admitted: boolean, failed: 'reference' | 'closure' | 'unread' | 'idle' | 'calibration' | null,
 *   reason: string | null, idle: number, iowait: number, calibration: number | null, reference: number | null,
 *   referenceId: string | null, telemetry: ReturnType<typeof telemetry> }} Admission
 */

/**
 * One admission check (c2r R2): `failed` names the first failing predicate in order — the reference (absent or
 * unusable), its closure, an unread idle share or calibration, idle ≥ 90 % over 5 s, the calibration within ±5 % of
 * the reference. The reference's bytes are read once and named by their digest.
 *
 * @param {{ sys?: string, reference?: string, read?: (path: string) => Buffer | string,
 *   shares?: () => Promise<{ idle: number, iowait: number }>, calibrate?: () => { median: number } }} [deps]
 * @returns {Promise<Admission>}
 */
export const admission = async ({
  sys = SYS,
  reference = REFERENCE,
  read = readFileSync,
  shares = () => cpuShares(),
  calibrate: measure = calibrate,
} = {}) => {
  const ref = loadReference(reference, read);
  const { idle, iowait } = await shares();
  const t = telemetry(sys);
  const base = {
    idle,
    iowait,
    telemetry: t,
    reference: ref.value?.median ?? null,
    referenceId: ref.id,
  };
  /**
   * @param {NonNullable<Admission['failed']>} failed
   * @param {string} reason
   * @param {number | null} [calibration]
   * @returns {Admission}
   */
  const refuse = (failed, reason, calibration = null) => ({
    admitted: false,
    failed,
    reason,
    calibration,
    ...base,
  });
  if (ref.value === null)
    return refuse('reference', `host reference ${String(ref.reason)} (run --calibrate)`);
  const now = closureOf(t);
  if (canonical(ref.value.closure) !== canonical(now))
    return refuse(
      'closure',
      `the reference closure changed (${JSON.stringify(ref.value.closure)} → ${JSON.stringify(now)}): run --calibrate`,
    );
  if (!Number.isFinite(idle)) return refuse('unread', 'idle share unread');
  if (idle < IDLE_MIN) return refuse('idle', `idle ${pct(idle)} < ${pct(IDLE_MIN)}`);
  const { median } = measure();
  if (!Number.isFinite(median)) return refuse('unread', 'calibration unread');
  const drift = median / ref.value.median - 1;
  if (Math.abs(drift) > CALIBRATION_TOLERANCE)
    return refuse(
      'calibration',
      `calibration ${median.toFixed(1)} ms is ${pct(drift)} off ${ref.value.median.toFixed(1)} ms`,
      median,
    );
  return { admitted: true, failed: null, reason: null, calibration: median, ...base };
};

/**
 * Low-rate CPU telemetry through a batch (scientist-2 r4 D1): the all-CPU idle share every 2 s,
 * recorded, never used to stop a batch; and every turbo mode read, at start, each tick and stop (c2r R2 `modes`).
 *
 * @param {string} [sys]
 */
export const contention = (sys = SYS) => {
  const turbo = `${sys}/devices/system/cpu/intel_pstate/no_turbo`;
  /** @type {number[]} */
  const idle = [];
  /** @type {(string | null)[]} */
  const modes = [readText(turbo)];
  let previous = cpuTimes('/proc/stat');
  const timer = setInterval(() => {
    const now = cpuTimes('/proc/stat');
    const total = now.total - previous.total;
    if (total > 0) idle.push((now.idle - previous.idle) / total);
    previous = now;
    modes.push(readText(turbo));
  }, 2000);
  return () => {
    clearInterval(timer);
    modes.push(readText(turbo));
    return {
      samples: idle.length,
      minIdle: idle.length === 0 ? null : Math.min(...idle),
      meanIdle: idle.length === 0 ? null : idle.reduce((a, v) => a + v, 0) / idle.length,
      modes,
    };
  };
};

/**
 * Waits for admission, polling every 30 s until `deadline` (epoch ms). `idleOnly` (a C2 slot, c2r R4) waits on an
 * idle miss alone and returns at once on any other failed predicate, which is terminal there; B1–B4 and `--pilot`
 * keep waiting on every miss.
 *
 * @param {number} deadline
 * @param {(line: string) => void} log
 * @param {() => Promise<Admission>} [check]
 * @param {{ idleOnly?: boolean }} [options]
 */
export const awaitAdmission = async (
  deadline,
  log,
  check = () => admission(),
  { idleOnly = false } = {},
) => {
  for (;;) {
    const a = await check();
    if (a.admitted || (idleOnly && a.failed !== 'idle') || Date.now() >= deadline) return a;
    log(`host: waiting — ${String(a.reason)} (load ${a.telemetry.load1.toFixed(2)})`);
    await sleep(Math.max(0, Math.min(30000, deadline - Date.now())));
  }
};

/** @param {number} pid */
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (cause) {
    return /** @type {{ code?: unknown }} */ (cause).code === 'EPERM';
  }
};

let lockTemps = 0;
/**
 * `host-reference.lock` (c2r R2): one holder across every admitted run and `--calibrate`. The pid is written whole
 * before the lock appears (a hard link of a finished temp file); a holder whose pid is gone is set aside as
 * `<lock>.stale-<ms>`; a live one refuses by pid. `release` removes the lock only while it names this holder.
 *
 * @param {string} [path]
 * @param {{ pid?: number, alive?: (pid: number) => boolean, now?: () => number }} [options]
 */
export const acquireLock = (
  path = LOCK,
  { pid = process.pid, alive: live = alive, now = Date.now } = {},
) => {
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.tmp-${String(process.pid)}-${String(lockTemps++)}`;
  writeFileSync(temp, `${String(pid)}\n`);
  try {
    for (let tries = 0; tries < 3; tries++) {
      try {
        linkSync(temp, path);
        return {
          release: () => {
            if (readText(path) === String(pid)) unlinkSync(path);
          },
        };
      } catch (cause) {
        if (/** @type {{ code?: unknown }} */ (cause).code !== 'EEXIST') throw cause;
      }
      const holder = Number(readText(path));
      if (Number.isInteger(holder) && holder > 0 && live(holder))
        throw new Error(`${path} is held by pid ${String(holder)}`);
      try {
        renameSync(path, `${path}.stale-${String(now())}`);
      } catch (cause) {
        if (/** @type {{ code?: unknown }} */ (cause).code !== 'ENOENT') throw cause;
      }
    }
    throw new Error(`${path}: no hold after three tries`);
  } finally {
    unlinkSync(temp);
  }
};

/**
 * The reference store `recalibrate` writes through: name `<n>` = `<dir>/host-<n>.json`, every write a temp file
 * renamed over its target.
 *
 * @param {string} [dir]
 * @returns {import('./runner.mjs').Store}
 */
export const fileStore = (dir = STORE) => {
  /** @param {string} name */
  const at = (name) => join(dir, `host-${name}.json`);
  return {
    exists: (name) => existsSync(at(name)),
    read: (name) => /** @type {unknown} */ (JSON.parse(readFileSync(at(name), 'utf8'))),
    write: (name, value) => {
      mkdirSync(dir, { recursive: true });
      atomicWrite({ writeFileSync, renameSync }, at(name), `${JSON.stringify(value, null, 1)}\n`);
    },
    rename: (from, to) => {
      renameSync(at(from), at(to));
    },
  };
};

/**
 * The real host behind `recalibrate`: a clock anchored at process start (so a set-aside stamp is unique across
 * runs), 5 s idle shares, the calibration, per-CPU throttle counts, the closure and the file store.
 *
 * @param {string} [dir]
 * @param {string} [sys]
 * @returns {import('./runner.mjs').RecalibrationDeps}
 */
export const hostDeps = (dir = STORE, sys = SYS) => ({
  now: () => performance.timeOrigin + performance.now(),
  wall: () => new Date().toISOString(),
  sleep,
  idle: () => idleShare(),
  calibrate,
  throttle: () => telemetry(sys).throttle,
  closure: () => closure(sys),
  store: fileStore(dir),
});

// c2m red witness: the host profiles stubbed over the base host.
export const linuxHost = (sys = SYS) => ({ platform: 'linux', shares: (ms = 5000) => cpuShares(ms), telemetry: () => telemetry(sys), closure: () => closure(sys), pressure: () => null, pressureText: () => '', contention: () => contention(sys), table: () => null });
export const darwinHost = () => ({ platform: 'darwin', shares: () => Promise.resolve({ idle: Number.NaN, iowait: 0 }), telemetry: () => ({ load1: 0, mhz: null, governor: null, ac: null, noTurbo: null, throttle: [], throttleCount: 0, maxTempC: null }), closure: () => ({}), pressure: () => null, pressureText: () => '', contention: () => () => ({ samples: 0, minIdle: null, meanIdle: null, modes: [] }), table: () => null });
