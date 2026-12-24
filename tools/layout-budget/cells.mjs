// A fidelity run's cells in child processes (`.agent/contracts/k3st.md` `### Part 8`): the matrix, one cell's command line,
// what a held record allows, and the merge. Pure: the harness spawns, reads and writes.

/** @typedef {{ key: string, viewport: number, theme: string }} Cell */
/**
 * @typedef {{ complete: boolean, controlFailed: boolean, unread: string[] }} Outcome  `complete` = every part of the cell
 *   ran; `unread` = the units whose batch gave no reading (refresh, GPU)
 * @typedef {{ lock: Record<string, unknown>, outcome: Outcome,
 *   claims: { verdict: string }[], fidelity: { viewport: number, theme: string }[], batches: unknown[] }} CellRecord
 */

/**
 * A batch's one unit: graded, refused by the harness, or no reading at all.
 *
 * @param {{ code: string, units: readonly unknown[] }} batch
 * @returns {'read' | 'refused' | 'unread'} `unread` = the batch opened no unit, or lost its GPU under one: dropped by
 *   the batch's own code, whatever it read
 */
export const readingOf = ({ code, units }) => {
  const unit = units[0];
  if (unit === undefined || code === 'gpu-after') return 'unread';
  return typeof unit === 'object' && unit !== null && 'refused' in unit ? 'refused' : 'read';
};

/** @param {readonly number[]} viewports @param {readonly string[]} themes @returns {Cell[]} in matrix order */
export const cellPlan = (viewports, themes) =>
  viewports.flatMap((viewport) =>
    themes.map((theme) => ({ key: `${String(viewport)}-${theme}`, viewport, theme })),
  );

/** @param {string} text @returns {number} */
export const jobsOf = (text) => {
  if (!/^[1-9][0-9]?$/u.test(text)) throw new RangeError(`--jobs ${text} is no count of cells`);
  return Number(text);
};

/** The flags that name one process of a run, never what it grades. */
const OWN = ['--jobs', '--out', '--cell', '--build'];
/** @param {readonly string[]} argv @returns {string[]} what the run grades */
export const gradedArgv = (argv) =>
  argv.filter((a, i) => !OWN.includes(a) && !OWN.includes(argv[i - 1] ?? ''));
/**
 * @param {readonly string[]} argv the parent's
 * @param {{ cell: string, build: string, out: string }} own
 */
export const cellArgv = (argv, { cell, build, out }) => [
  ...gradedArgv(argv),
  '--cell',
  cell,
  '--build',
  build,
  '--out',
  out,
];

/** The lock's parts that name what a run graded and on what: `argv` by its graded flags, the host's telemetry left out. */
const LOCKED = [
  'chromium',
  'closure',
  'node',
  'playwright',
  'head',
  'dirty',
  'digests',
  'cpuRate',
  'categories',
  'development',
  'admission',
];
/** @param {unknown} x @returns {string} */
const canonical = (x) =>
  Array.isArray(x)
    ? `[${x.map(canonical).join(',')}]`
    : typeof x === 'object' && x !== null
      ? `{${Object.entries(x)
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
          .join(',')}}`
      : (JSON.stringify(x) ?? 'undefined');
/**
 * @param {Record<string, unknown>} held @param {Record<string, unknown>} own
 * @returns {string[]} each part of the lock the two runs do not share
 */
export const lockFaults = (held, own) => {
  /** @param {Record<string, unknown>} lock */
  const argv = (lock) => gradedArgv(/** @type {string[]} */ (lock['argv'] ?? []));
  return [
    ...LOCKED.filter((k) => canonical(held[k]) !== canonical(own[k])),
    ...(canonical(argv(held)) === canonical(argv(own)) ? [] : ['argv']),
  ];
};

/** Whether a record holds a reading that decides against its cell. @param {CellRecord} record */
const failed = ({ outcome, claims }) =>
  outcome.controlFailed || claims.some((c) => c.verdict === 'fail' || c.verdict === 'inconclusive');

/**
 * What a run may do with the record a cell's directory holds. A reading decides once: a complete cell and any cell that
 * already read against itself is kept, so a red is never run again into the same record. A cell with nothing read
 * against it that stopped early, or whose batch gave no reading, runs again.
 *
 * @param {Cell} cell @param {CellRecord | null} record @param {Record<string, unknown>} lock this run's
 * @returns {{ step: 'keep' | 'run' } | { step: 'refuse', reason: string }}
 */
export const cellStep = (cell, record, lock) => {
  if (record === null) return { step: 'run' };
  const moved = lockFaults(record.lock, lock);
  if (moved.length > 0)
    return { step: 'refuse', reason: `${cell.key} was read under another ${moved.join(', ')}` };
  const other = record.fidelity.find((f) => f.viewport !== cell.viewport || f.theme !== cell.theme);
  if (other !== undefined)
    return {
      step: 'refuse',
      reason: `${cell.key} holds a reading of ${String(other.viewport)}-${other.theme}`,
    };
  const settled = record.outcome.complete && record.outcome.unread.length === 0;
  return { step: settled || failed(record) ? 'keep' : 'run' };
};

/**
 * The run's record from its cells', in matrix order whatever order they ended in.
 *
 * @param {readonly { cell: Cell, record: CellRecord | null }[]} cells
 */
export const mergeCells = (cells) => {
  const held = cells.flatMap(({ record }) => (record === null ? [] : [record]));
  return {
    fidelity: held.flatMap((r) => r.fidelity),
    batches: held.flatMap((r) => r.batches),
    claims: held.flatMap((r) => r.claims),
    controlFailed: held.some((r) => r.outcome.controlFailed),
    unread: held.flatMap((r) => r.outcome.unread),
    /** The cells that ended before every part ran. */
    unfinished: cells
      .filter(({ record }) => record?.outcome.complete !== true)
      .map(({ cell }) => cell.key),
  };
};

/**
 * Runs `items` in order, at most `n` at once.
 *
 * @template T
 * @param {readonly T[]} items @param {number} n @param {(item: T) => Promise<void>} run
 */
export const pool = async (items, n, run) => {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(n, queue.length) }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await run(item);
    }),
  );
};
