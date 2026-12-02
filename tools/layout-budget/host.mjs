// Host admission (`.agent/contracts/g4.md` `## Budgets (g4c)` E5): CPU idle over 5 s, a fixed
// single-thread calibration against this host's quiet reference, and the telemetry each batch
// records. The reference is host-local (machine facts never enter the tree).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { hostname, loadavg } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const IDLE_MIN = 0.9;
export const CALIBRATION_TOLERANCE = 0.05;
export const REFERENCE = fileURLToPath(
  new URL(
    '../../node_modules/.cache/cnl-ckc-demo/layout-budget/host-reference.json',
    import.meta.url,
  ),
);

/** @param {number} ms */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** @returns {{ idle: number, iowait: number, total: number }} */
const cpuTimes = () => {
  const fields = (readFileSync('/proc/stat', 'utf8').split('\n')[0] ?? '')
    .trim()
    .split(/\s+/u)
    .slice(1, 9)
    .map(Number);
  const [user = 0, nice = 0, system = 0, idle = 0, iowait = 0, irq = 0, softirq = 0, steal = 0] =
    fields;
  // iowait counts as busy: a CPU waiting on the disk is not a quiet host (scientist-2 r4 D1).
  return { idle, iowait, total: user + nice + system + idle + iowait + irq + softirq + steal };
};

/** Share of all CPUs idle over `ms` (iowait excluded) and the iowait share apart. @param {number} [ms] */
export const cpuShares = async (ms = 5000) => {
  const a = cpuTimes();
  await sleep(ms);
  const b = cpuTimes();
  const total = b.total - a.total;
  return total === 0
    ? { idle: 0, iowait: 0 }
    : { idle: (b.idle - a.idle) / total, iowait: (b.iowait - a.iowait) / total };
};
/** @param {number} [ms] */
export const idleShare = async (ms = 5000) => (await cpuShares(ms)).idle;

// The calibration workload, inside a function: a top-level `let` in an `-e` script lives in script
// scope, which runs the same loop about six times slower than the probed module (1,813 ms against
// 305 ms).
const SCRIPT =
  '(()=>{const t=performance.now();let x=1;for(let i=0;i<3e8;i++)x=(Math.imul(x,1103515245)+12345)|0;' +
  'process.stdout.write(String(performance.now()-t)+" "+x)})()';

/** The reference's closure: a change in any part needs a new `--calibrate` (scientist-2 r4 D1). */
const closure = () => ({
  host: hostname(),
  node: process.version,
  workload: createHash('sha256').update(SCRIPT).digest('hex'),
  governor: telemetry().governor,
  ac: telemetry().ac,
});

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

/** @param {string} path */
const readNumber = (path) => {
  try {
    return Number(readFileSync(path, 'utf8').trim());
  } catch {
    return null;
  }
};

/** Telemetry recorded with every admission check. */
export const telemetry = () => {
  const cpus = readdirSync('/sys/devices/system/cpu').filter((d) => /^cpu\d+$/u.test(d));
  const mhz = cpus
    .map((c) => readNumber(`/sys/devices/system/cpu/${c}/cpufreq/scaling_cur_freq`))
    .filter((v) => v !== null)
    .map(Number);
  const throttle = cpus
    .map((c) => readNumber(`/sys/devices/system/cpu/${c}/thermal_throttle/core_throttle_count`))
    .reduce((/** @type {number} */ a, v) => a + (v ?? 0), 0);
  const ac = readdirSync('/sys/class/power_supply')
    .filter((d) => d.startsWith('AC') || d.startsWith('ADP'))
    .map((d) => readNumber(`/sys/class/power_supply/${d}/online`));
  const temps = existsSync('/sys/class/thermal')
    ? readdirSync('/sys/class/thermal')
        .filter((d) => d.startsWith('thermal_zone'))
        .map((d) => readNumber(`/sys/class/thermal/${d}/temp`))
        .filter((v) => v !== null)
        .map(Number)
    : [];
  /** @type {string | null} */
  let governor = null;
  try {
    governor = readFileSync('/sys/devices/system/cpu/cpu0/cpufreq/scaling_governor', 'utf8').trim();
  } catch {
    // no cpufreq: the governor is unknown
  }
  return {
    load1: loadavg()[0] ?? 0,
    mhz: mhz.length === 0 ? null : mhz.reduce((a, v) => a + v, 0) / mhz.length / 1000,
    governor,
    ac: ac.length === 0 ? null : ac.every((v) => v === 1),
    throttleCount: throttle,
    maxTempC: temps.length === 0 ? null : Math.max(...temps) / 1000,
  };
};

export const readReference = () =>
  existsSync(REFERENCE)
    ? /** @type {{ median: number, runs: number[], at: string, closure?: unknown }} */ (
        JSON.parse(readFileSync(REFERENCE, 'utf8'))
      )
    : null;

/** Writes the quiet reference, refusing unless the idle check holds before and after it. */
export const writeReference = async () => {
  const before = await idleShare();
  if (before < IDLE_MIN) return { ok: false, reason: `idle ${pct(before)} < ${pct(IDLE_MIN)}` };
  const cal = calibrate();
  const after = await idleShare();
  if (after < IDLE_MIN) return { ok: false, reason: `idle after ${pct(after)} < ${pct(IDLE_MIN)}` };
  mkdirSync(dirname(REFERENCE), { recursive: true });
  const record = {
    ...cal,
    closure: closure(),
    at: new Date().toISOString(),
    idle: [before, after],
    telemetry: telemetry(),
  };
  writeFileSync(REFERENCE, `${JSON.stringify(record, null, 1)}\n`);
  return { ok: true, record };
};

/** @param {number} x */
const pct = (x) => `${(100 * x).toFixed(1)} %`;

/**
 * One admission check: idle ≥ 90 % over 5 s and the calibration within ±5 % of the reference.
 *
 * @returns {Promise<{ admitted: boolean, reason: string | null, idle: number, calibration: number | null, reference: number | null, telemetry: ReturnType<typeof telemetry> }>}
 */
export const admission = async () => {
  const reference = readReference();
  const { idle, iowait } = await cpuShares();
  const base = { idle, iowait, telemetry: telemetry(), reference: reference?.median ?? null };
  if (reference === null)
    return {
      admitted: false,
      reason: 'no host reference (run --calibrate)',
      calibration: null,
      ...base,
    };
  if (JSON.stringify(reference.closure) !== JSON.stringify(closure()))
    return {
      admitted: false,
      reason: `the reference closure changed (${JSON.stringify(reference.closure)} → ${JSON.stringify(closure())}): run --calibrate`,
      calibration: null,
      ...base,
    };
  if (idle < IDLE_MIN)
    return {
      admitted: false,
      reason: `idle ${pct(idle)} < ${pct(IDLE_MIN)}`,
      calibration: null,
      ...base,
    };
  const { median } = calibrate();
  const drift = median / reference.median - 1;
  if (Math.abs(drift) > CALIBRATION_TOLERANCE)
    return {
      admitted: false,
      reason: `calibration ${median.toFixed(1)} ms is ${pct(drift)} off ${reference.median.toFixed(1)} ms`,
      calibration: median,
      ...base,
    };
  return { admitted: true, reason: null, calibration: median, ...base };
};

/**
 * Low-rate CPU telemetry through a batch (scientist-2 r4 D1): the all-CPU idle share every 2 s,
 * recorded, never used to stop a batch.
 */
export const contention = () => {
  /** @type {number[]} */
  const idle = [];
  let previous = cpuTimes();
  const timer = setInterval(() => {
    const now = cpuTimes();
    const total = now.total - previous.total;
    if (total > 0) idle.push((now.idle - previous.idle) / total);
    previous = now;
  }, 2000);
  return () => {
    clearInterval(timer);
    return {
      samples: idle.length,
      minIdle: idle.length === 0 ? null : Math.min(...idle),
      meanIdle: idle.length === 0 ? null : idle.reduce((a, v) => a + v, 0) / idle.length,
    };
  };
};

/**
 * Waits for admission, polling every 30 s until `deadline` (epoch ms).
 *
 * @param {number} deadline
 * @param {(line: string) => void} log
 */
export const awaitAdmission = async (deadline, log) => {
  for (;;) {
    const check = await admission();
    if (check.admitted || Date.now() >= deadline) return check;
    log(`host: waiting — ${String(check.reason)} (load ${check.telemetry.load1.toFixed(2)})`);
    await sleep(Math.max(0, Math.min(30000, deadline - Date.now())));
  }
};
