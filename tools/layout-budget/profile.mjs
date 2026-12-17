// The C2 harness's host profile (`.agent/contracts/c2m.md` M1–M10): which host form a run reads, and the pure readers of
// macOS's unprivileged sources — `pmset`, `thermalState`, `ps`, `os.cpus()` — beside the GPU check (E2) per host. No I/O
// here: host.mjs and the CLI feed these the text and arrays they read.

/** @typedef {'linux' | 'darwin'} Platform */
/** @typedef {{ ppid: number, start: string, zombie: boolean }} ProcessRow */
/** @typedef {Map<number, ProcessRow>} ProcessTable */

/**
 * M1: the host form, read once at the CLI seam; macOS on Apple silicon alone.
 *
 * @param {string} platform
 * @param {string} arch
 * @returns {Platform}
 */
export const profileOf = (platform, arch) => {
  if (platform === 'linux') return 'linux';
  if (platform === 'darwin' && arch === 'arm64') return 'darwin';
  throw new Error(`unsupported host ${platform}/${arch}`);
};

/** @param {string} text @param {RegExp} pattern a global, multiline pattern with one group */
const only = (text, pattern) => {
  const found = [...text.matchAll(pattern)];
  return found.length === 1 ? (found[0]?.[1] ?? null) : null;
};

/**
 * M6: `pmset -g batt`'s power source — exactly one `Now drawing from '<source>'` line.
 *
 * @param {string} text
 * @returns {boolean | null} true on AC, false on battery, null otherwise
 */
export const parsePowerSource = (text) => {
  const source = only(text, /^Now drawing from '([^'\n]*)'$/gmu);
  return source === 'AC Power' ? true : source === 'Battery Power' ? false : null;
};

/**
 * M6: `pmset -g`'s `lowpowermode` — exactly one line, value 0 or 1.
 *
 * @param {string} text
 * @returns {'0' | '1' | null}
 */
export const parseLowPowerMode = (text) => {
  const value = only(text, /^[ \t]*lowpowermode[ \t]+(\S+)[ \t]*$/gmu);
  return value === '0' || value === '1' ? value : null;
};

/**
 * M8: `NSProcessInfo.thermalState` as `osascript` prints it — 0 nominal, 1 fair, 2 serious, 3 critical.
 *
 * @param {string} text
 * @returns {0 | 1 | 2 | 3 | null}
 */
export const parseThermal = (text) => {
  const t = text.trim();
  return /^[0-3]$/u.test(t) ? /** @type {0 | 1 | 2 | 3} */ (Number(t)) : null;
};

// `ps -o lstart` under LC_ALL=C: `Wed Dec 17 06:00:01 2026`, the day padded with a space.
const PS_ROW =
  /^\s*(\d+)\s+(\d+)\s+(\S+)\s+([A-Z][a-z]{2} [A-Z][a-z]{2} [ \d]\d \d\d:\d\d:\d\d \d{4})\s*$/u;

/**
 * M9: `ps -axo pid=,ppid=,stat=,lstart=` → pid → { ppid, start, zombie }; null on a malformed line, a repeated pid or no
 * row (an unread table never reads empty). `exclude` = the `ps` child's own pid.
 *
 * @param {string} text
 * @param {number | null} [exclude]
 * @returns {ProcessTable | null}
 */
export const parseProcessTable = (text, exclude = null) => {
  /** @type {ProcessTable} */
  const table = new Map();
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    const m = PS_ROW.exec(line);
    if (m?.[1] === undefined || m[2] === undefined || m[3] === undefined || m[4] === undefined)
      return null;
    const pid = Number(m[1]);
    if (table.has(pid)) return null;
    table.set(pid, {
      ppid: Number(m[2]),
      start: m[4].replace(/ +/gu, ' '),
      zombie: m[3].startsWith('Z'),
    });
  }
  if (exclude !== null) table.delete(exclude);
  return table.size === 0 ? null : table;
};

const TICKS = /** @type {const} */ (['user', 'nice', 'sys', 'idle', 'irq']);

/**
 * M4: the all-CPU idle share between two `os.cpus()` snapshots — irq counts busy; NaN (unread) unless both hold the same
 * non-empty CPU count, every counter is finite, non-negative and non-decreasing, and some time passed.
 *
 * @param {readonly { times: Record<string, number> }[]} a
 * @param {readonly { times: Record<string, number> }[]} b
 */
export const idleBetween = (a, b) => {
  if (a.length === 0 || a.length !== b.length) return Number.NaN;
  let idle = 0;
  let total = 0;
  for (const [i, before] of a.entries()) {
    const after = /** @type {{ times: Record<string, number> }} */ (b[i]);
    for (const key of TICKS) {
      const x = before.times[key];
      const y = after.times[key];
      if (
        typeof x !== 'number' ||
        typeof y !== 'number' ||
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        x < 0 ||
        y < x
      )
        return Number.NaN;
      total += y - x;
      if (key === 'idle') idle += y - x;
    }
  }
  return total > 0 ? idle / total : Number.NaN;
};

/**
 * @typedef {{ devices?: { vendorId?: number, deviceId?: number, driverVendor?: string, driverVersion?: string }[],
 *   featureStatus?: Record<string, string>, auxAttributes?: Record<string, unknown> }} SystemGpu
 */

/** @param {unknown} v */
const text = (v) => (typeof v === 'string' ? v : '');

/**
 * E2's record of `SystemInfo.getInfo`'s `gpu`, as a batch keeps it.
 *
 * @param {SystemGpu} gpu
 */
export const gpuRecord = (gpu) => {
  const status = gpu.featureStatus ?? {};
  const aux = gpu.auxAttributes ?? {};
  const device = gpu.devices?.[0];
  return {
    gpu_compositing: status['gpu_compositing'],
    rasterization: status['rasterization'],
    canvas2d: status['2d_canvas'],
    vendorId: device?.vendorId,
    deviceId: device?.deviceId,
    driver: `${String(device?.driverVendor)} ${String(device?.driverVersion)}`,
    glRenderer: text(aux['glRenderer']),
    glImplementation: text(aux['glImplementationParts']),
    displayType: aux['displayType'],
    skia: aux['skiaBackendType'],
  };
};

/**
 * E2 (M3): why a launch's GPU is not this host's hardware path — hardware compositing, raster and 2D canvas, then the
 * host's vendor, renderer and GL implementation; a software path fails whatever the flags read.
 *
 * @param {SystemGpu} gpu
 * @param {Platform} platform
 * @returns {string[]}
 */
export const gpuProblems = (gpu, platform) => {
  const status = gpu.featureStatus ?? {};
  const r = gpuRecord(gpu);
  const flags = ['gpu_compositing', 'rasterization', '2d_canvas']
    .filter((k) => status[k] !== 'enabled')
    .map((k) => `${k} ${String(status[k])}`);
  // SwiftShader can report accelerated paths `enabled` (researcher-6 T5): the GL implementation decides.
  const software = /swiftshader|software/iu.test(r.glImplementation) ? ['software GL'] : [];
  const emulated = /SwiftShader|llvmpipe/iu.test(r.glRenderer);
  if (platform === 'linux')
    return [
      ...flags,
      ...(r.vendorId === 0x8086 ? [] : [`vendor ${String(r.vendorId)}`]),
      ...(/Intel/u.test(r.glRenderer) && !emulated ? [] : [`renderer ${r.glRenderer}`]),
      ...software,
    ];
  return [
    ...flags,
    ...(r.vendorId === 0x106b ? [] : [`vendor ${String(r.vendorId)}`]),
    ...(/\bApple\b/u.test(r.glRenderer) && /\bMetal\b/u.test(r.glRenderer) && !emulated
      ? []
      : [`renderer ${r.glRenderer}`]),
    ...(/(?:^|[(,])angle=metal(?:[,)]|$)/u.test(r.glImplementation)
      ? []
      : [`GL implementation ${r.glImplementation}`]),
    ...software,
  ];
};

const IDENTITY = /** @type {const} */ ([
  'vendorId',
  'deviceId',
  'glRenderer',
  'glImplementation',
  'skia',
  'displayType',
]);

/**
 * M1 b: the batch-end GPU read keeps the start read's identity; null when it does, else each change named.
 *
 * @param {ReturnType<typeof gpuRecord>} a
 * @param {ReturnType<typeof gpuRecord>} b
 * @returns {string | null}
 */
export const gpuChange = (a, b) => {
  const changed = IDENTITY.filter((k) => a[k] !== b[k]).map(
    (k) => `${k} ${String(a[k])} → ${String(b[k])}`,
  );
  return changed.length === 0 ? null : changed.join('; ');
};

/**
 * M9: every process under `root` in one table, breadth first, by pid and start.
 *
 * @param {ProcessTable} table
 * @param {number} root
 * @returns {{ pid: number, start: string }[]}
 */
export const descendantsOf = (table, root) => {
  /** @type {Map<number, number[]>} */
  const children = new Map();
  for (const [pid, row] of table) children.set(row.ppid, [...(children.get(row.ppid) ?? []), pid]);
  /** @type {{ pid: number, start: string }[]} */
  const found = [];
  const queue = [root];
  for (let next = queue.shift(); next !== undefined; next = queue.shift())
    for (const child of children.get(next) ?? []) {
      found.push({ pid: child, start: /** @type {ProcessRow} */ (table.get(child)).start });
      queue.push(child);
    }
  return found;
};

/**
 * M9: a captured process lives while a row holds its pid and start and is no zombie, whatever its parent now; an
 * unread table (null) keeps it alive for that poll, never quiet.
 *
 * @param {ProcessTable | null} table
 * @param {{ pid: number, start: string }} p
 */
export const livesIn = (table, p) => {
  if (table === null) return true;
  const row = table.get(p.pid);
  return row !== undefined && !row.zombie && row.start === p.start;
};
