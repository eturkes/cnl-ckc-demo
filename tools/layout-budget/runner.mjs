// The C2 runner's pure decisions (`.agent/contracts/c2r.md` Interface): BM6's reading (R1), an attempt's class and
// its slot's next step (R4), a session's end (R6), the host reference protocol (R3) and an atomic record write (R5).
// No I/O here except through the arguments, so every rule runs under a fake clock, host and store.
import { quantile } from './stats.mjs';

/** @param {unknown} x @returns {x is number} */
const finite = (x) => typeof x === 'number' && Number.isFinite(x);
/** @param {unknown} x @returns {x is Record<string, unknown>} */
const isObject = (x) => typeof x === 'object' && x !== null;

/**
 * BM6 (g4.md): tracing costs too much when the selection's median paired difference passes 2 ms OR 5 % of the
 * untraced median; a list that cannot be read that way is `unread`.
 *
 * @param {{ traced: readonly number[], untraced: readonly number[] }} pairs
 * @returns {{ state: 'ok' | 'exceeded' | 'unread', median: number | null, untraced: number | null }}
 */
export const overheadState = ({ traced, untraced }) => {
  /** @type {{ state: 'unread', median: null, untraced: null }} */
  const unread = { state: 'unread', median: null, untraced: null };
  if (traced.length === 0 || traced.length !== untraced.length) return unread;
  if (![...traced, ...untraced].every(finite)) return unread;
  const differences = traced.map((t, i) => t - /** @type {number} */ (untraced[i]));
  if (!differences.every(finite)) return unread;
  const base = quantile([...untraced], 0.5);
  if (!(base > 0)) return unread;
  const median = quantile(differences, 0.5);
  return { state: median > 2 || median > 0.05 * base ? 'exceeded' : 'ok', median, untraced: base };
};

/** Half a nominal 60 Hz refresh, ms: a pair at least this far apart reads another frame. */
const HALF_FRAME = 1000 / 120;

/**
 * bmp: the budget campaign's BM6 veto — `overheadState`'s limits both ways: tracing that slows the selection
 * (`exceeded`) or a traced side as much faster (`mirrored`) bars every claim, whichever way it computed. Each direction
 * reads the lower nearest-rank median of its own differences, T − U and U − T: over an even count the second is not the
 * first negated. The mean, the quartiles and the pairs a frame apart are reported beside them, never graded.
 *
 * @param {{ traced: readonly number[], untraced: readonly number[] }} pairs
 * @returns {{ state: 'ok' | 'exceeded' | 'mirrored' | 'unread', median: number | null, reflected: number | null,
 *   untraced: number | null, mean: number | null, iqr: [number, number] | null,
 *   frames: { slower: number, faster: number } | null }}
 */
export const overheadVeto = ({ traced, untraced }) => {
  const { state, median, untraced: base } = overheadState({ traced, untraced });
  if (state === 'unread' || base === null)
    return {
      state: 'unread',
      median,
      reflected: null,
      untraced: base,
      mean: null,
      iqr: null,
      frames: null,
    };
  const differences = traced.map((t, i) => t - /** @type {number} */ (untraced[i]));
  const reflected = quantile(
    differences.map((d) => -d),
    0.5,
  );
  return {
    state: state === 'ok' && (reflected > 2 || reflected > 0.05 * base) ? 'mirrored' : state,
    median,
    reflected,
    untraced: base,
    mean: differences.reduce((a, d) => a + d, 0) / differences.length,
    iqr: [quantile(differences, 0.25), quantile(differences, 0.75)],
    frames: {
      slower: differences.filter((d) => d >= HALF_FRAME).length,
      faster: differences.filter((d) => d <= -HALF_FRAME).length,
    },
  };
};

const SIDES = new Set(['T', 'U']);
const MODES = new Set(['real', 'sham', 'plant']);

/**
 * c2r T1 + T2: one BM6 measurement on side `T` or `U`. Both sides run one bracket — `bracket(body)` = the clock marks
 * around `body` — around the measure and a `hold`, then a `settle`; on the T side of a `real` run that bracket runs
 * inside `trace`, its flush included, so the trace and its flush are the T side's only extra. `sham` traces neither side;
 * `plant` = `sham` with a busy draw armed for the T side's measurement, its witness read once it is disarmed.
 *
 * @param {'T' | 'U'} side
 * @param {'real' | 'sham' | 'plant'} mode
 * @param {{ trace(body: () => Promise<void>): Promise<unknown>, bracket(body: () => Promise<void>): Promise<unknown>,
 *   measure(): Promise<number>, sleep(ms: number): Promise<void>, busy(ms: number): Promise<void>,
 *   landed(): Promise<boolean> }} deps
 * @param {{ hold?: number, settle?: number, plant?: number }} [options]
 * @returns {Promise<{ proxy: number, landed: boolean | null }>}
 */
export const overheadStep = async (
  side,
  mode,
  deps,
  { hold = 300, settle = 500, plant = 2.5 } = {},
) => {
  if (!SIDES.has(side)) throw new TypeError(`side ${String(side)} is neither T nor U`);
  if (!MODES.has(mode))
    throw new TypeError(`overhead mode ${String(mode)} is not real, sham or plant`);
  const planted = mode === 'plant' && side === 'T';
  let proxy = NaN;
  const body = async () => {
    proxy = await deps.measure();
    await deps.sleep(hold);
  };
  if (planted) await deps.busy(plant);
  try {
    await (mode === 'real' && side === 'T' ? deps.trace(body) : deps.bracket(body));
  } finally {
    if (planted) await deps.busy(0);
  }
  const landed = planted ? await deps.landed() : null;
  await deps.sleep(settle);
  return { proxy, landed };
};

/**
 * c2r T3: the overhead slots in schedule order — round b holds every arm once, rotated left by b − 1.
 *
 * @param {readonly string[]} arms
 * @param {number} batches
 * @returns {{ id: string, arm: string, batch: number }[]}
 */
export const overheadSlots = (arms, batches) => {
  if (arms.length === 0 || new Set(arms).size !== arms.length)
    throw new RangeError(`arms ${JSON.stringify(arms)}: none, or one twice`);
  if (!Number.isInteger(batches) || batches < 1)
    throw new RangeError(`batches ${String(batches)} is no count`);
  /** @type {{ id: string, arm: string, batch: number }[]} */
  const slots = [];
  for (let b = 1; b <= batches; b++)
    for (let i = 0; i < arms.length; i++) {
      const arm = /** @type {string} */ (arms[(i + b - 1) % arms.length]);
      slots.push({ id: `overhead:${arm}:${String(b)}`, arm, batch: b });
    }
  return slots;
};

/**
 * @typedef {{ state: 'ok' | 'exceeded' | 'unread', median: number | null, untraced: number | null, pairs: number,
 *   reason: string | null }} PooledRead
 */

/**
 * c2r T3: each arm's BM6 over its bound batches, read once all bind: the payloads (journal order) must name the
 * schedule exactly, each holding one unit whose selection carries `pairs` traced and untraced values; each arm's pairs
 * concatenated in batch order go through `overheadState` once.
 *
 * @param {readonly { slot: string, values: unknown }[]} bound
 * @param {readonly string[]} arms
 * @param {{ batches: number, pairs: number }} plan
 * @returns {Record<string, PooledRead>}
 */
export const overheadPooled = (bound, arms, { batches, pairs }) => {
  const schedule = overheadSlots(arms, batches);
  /** @param {string} reason @returns {PooledRead} */
  const unread = (reason) => ({ state: 'unread', median: null, untraced: null, pairs: 0, reason });
  /** @param {(arm: string) => PooledRead} read */
  const each = (read) => {
    /** @type {Record<string, PooledRead>} */
    const out = {};
    for (const arm of arms) out[arm] = read(arm);
    return out;
  };
  const ids = bound.map((b) => b.slot);
  const want = schedule.map((s) => s.id);
  if (new Set(ids).size !== ids.length) return each(() => unread('a batch bound twice'));
  if (ids.some((id) => !want.includes(id)))
    return each(() => unread('a batch outside the schedule'));
  if (want.some((id) => !ids.includes(id))) return each(() => unread('a batch missing'));
  if (ids.some((id, i) => id !== want[i])) return each(() => unread('batches out of order'));
  /** @param {unknown} v @returns {v is number[]} */
  const list = (v) => Array.isArray(v) && v.length === pairs;
  return each((arm) => {
    /** @type {number[]} */
    const traced = [];
    /** @type {number[]} */
    const untraced = [];
    for (const b of bound) {
      if (b.slot.split(':')[1] !== arm) continue;
      const values = b.values;
      const unit =
        Array.isArray(values) && values.length === 1 ? /** @type {unknown} */ (values[0]) : null;
      const selection = isObject(unit) && isObject(unit.selection) ? unit.selection : null;
      if (selection === null || !list(selection.traced) || !list(selection.untraced))
        return unread(`batch ${b.slot} holds no ${String(pairs)}-pair selection`);
      traced.push(...selection.traced);
      untraced.push(...selection.untraced);
    }
    return { ...overheadState({ traced, untraced }), pairs: traced.length, reason: null };
  });
};

/** What a campaign's BM6 lets its run say, by state (`.agent/contracts/bmp.md`). */
export const OVERHEAD_SAYS = Object.freeze({
  ok: 'no threshold crossing on the selection-to-draw proxy: the budgets speak for traced runs on this profile, never for untraced presentation or phones',
  exceeded:
    'inconclusive: overhead — the traced selection-to-draw proxy slower beyond the threshold',
  mirrored:
    'inconclusive: overhead — the traced selection-to-draw proxy faster beyond the threshold',
  unread: 'inconclusive: overhead — no valid complete BM6 reading',
});

/**
 * bmp: the budget campaign's one BM6 reading — its batches held to their roster by `overheadPooled`, then
 * `overheadVeto` once over all their pairs, kept in batch order.
 *
 * @param {readonly { slot: string, values: unknown }[]} bound
 * @param {string} arm
 * @param {{ batches: number, pairs: number }} plan
 */
export const overheadRead = (bound, arm, plan) => {
  const pooled = /** @type {PooledRead} */ (overheadPooled(bound, [arm], plan)[arm]);
  const units = /** @type {{ selection: { traced: number[], untraced: number[] } }[]} */ (
    pooled.state === 'unread' ? [] : bound.flatMap((b) => b.values)
  );
  const selection = {
    traced: units.flatMap((u) => u.selection.traced),
    untraced: units.flatMap((u) => u.selection.untraced),
  };
  return { ...overheadVeto(selection), pairs: pooled.pairs, reason: pooled.reason, selection };
};

/**
 * A run's exit from its verdicts: 3 a harness fault, 1 a fail, 2 anything short of a pass — a campaign its BM6 stopped
 * before any claim included, whose empty list would otherwise read as passed — and 0.
 *
 * @param {{ harness: boolean, barred: boolean, verdicts: readonly string[] }} run
 */
export const exitOf = ({ harness, barred, verdicts }) => {
  if (harness) return 3;
  if (verdicts.includes('fail')) return 1;
  return barred || verdicts.some((v) => v !== 'pass') ? 2 : 0;
};

/**
 * c2r T6: the run summary's controls clause — the controls that fired by name and, where a C2 session states which it
 * owes, those it never ran.
 *
 * @param {{ failed: boolean, fired: readonly string[], expected?: readonly string[] | null }} controls
 * @returns {string}
 */
export const controlsLine = ({ failed, fired, expected = null }) => {
  if (failed) return 'controls DID NOT ALL FIRE';
  const unrun = expected === null ? [] : expected.filter((e) => !fired.includes(e));
  return `controls fired: ${fired.length === 0 ? 'none' : fired.join(', ')}${unrun.length === 0 ? '' : `; not run: ${unrun.join(', ')}`}`;
};

const CODES = new Set([
  'ok',
  'host-before',
  'host-after',
  'gpu-before',
  'gpu-after',
  'refresh',
  'settle',
  'error',
]);
const FAILURES = new Set(['reference', 'closure', 'unread', 'idle', 'thermal', 'calibration']);

/**
 * @typedef {{ admitted: boolean, failed: string | null, telemetry: { noTurbo: string | null,
 *   throttle: (number | null)[], platform?: string, ac?: boolean | null, lowPowerMode?: string | null },
 *   referenceId: string | null }} Admission
 * @typedef {{ code: string, units: unknown[], before: Admission | null, after: Admission | null,
 *   modes: (string | null)[] | null }} Attempt
 * @typedef {{ cls: 'bound' | 'host' | 'terminal', reason: string | null }} AttemptClass
 */

/**
 * The attempt `attemptClass` reads off a batch record — the CLI's `classify` and its journal row share it (c2m
 * Interface): a batch whose ticker never ran reads no mode sample; a macOS ticker's `null` stays `null`.
 *
 * @param {{ code: string, units: unknown[], before: Admission | null, after: Admission | null,
 *   contention: { modes: (string | null)[] | null } | null }} batch
 * @returns {Attempt}
 */
export const attemptOf = ({ code, units, before, after, contention }) => ({
  code,
  units,
  before,
  after,
  modes: contention === null ? [] : contention.modes,
});

/**
 * c2m M7: a macOS attempt's power endpoints — no mode sampled, both brackets read on macOS with the same readable
 * power source and low-power mode.
 *
 * @param {Admission} before
 * @param {Admission} after
 * @param {(string | null)[] | null} modes
 */
const darwinPower = (before, after, modes) => {
  const [p, q] = [before.telemetry, after.telemetry];
  return (
    modes === null &&
    p.platform === 'darwin' &&
    q.platform === 'darwin' &&
    typeof p.ac === 'boolean' &&
    typeof p.lowPowerMode === 'string' &&
    q.ac === p.ac &&
    q.lowPowerMode === p.lowPowerMode
  );
};

/** @param {string} reason @returns {AttemptClass} */
const terminal = (reason) => ({ cls: 'terminal', reason });
/** @param {string | null} failed */
const named = (failed) => (failed !== null && FAILURES.has(failed) ? failed : 'record');
/** An admission whose verdict and failure agree. @param {Admission} a */
const coherent = (a) =>
  a.admitted === true ? a.failed === null : a.admitted === false && a.failed !== null;
/** @param {unknown} v */
const count = (v) => Number.isInteger(v) && /** @type {number} */ (v) >= 0;

/**
 * One attempt's class from its record's typed fields alone (R4, the numbered table; c2m M7 + M8 on macOS): first match
 * wins.
 *
 * @param {Attempt} attempt
 * @param {{ count: number, referenceId: string, arms?: readonly string[], platform?: 'linux' | 'darwin' }} slot
 * @returns {AttemptClass}
 */
export const attemptClass = ({ code, units, before, after, modes }, slot) => {
  if (!CODES.has(code)) return terminal('status');
  if (units.some((u) => isObject(u) && Object.hasOwn(u, 'refused'))) return terminal('refused');
  if (code === 'gpu-before' || code === 'gpu-after') return terminal('gpu');
  if (code === 'refresh' || code === 'settle' || code === 'error') return terminal(code);
  if (code === 'host-before') {
    if (before === null || before.failed === null) return terminal('record');
    if (before.failed === 'idle') return terminal('before-idle-deadline');
    return terminal(before.failed === 'thermal' ? 'before-thermal-deadline' : named(before.failed));
  }
  if (
    before === null ||
    before.admitted !== true ||
    after === null ||
    !coherent(before) ||
    !coherent(after)
  )
    return terminal('record');
  const arms = slot.arms;
  if (
    units.length !== slot.count ||
    units.some((u, i) => !isObject(u) || (arms !== undefined && u.arm !== arms[i]))
  )
    return terminal('units');
  if (
    before.referenceId !== slot.referenceId ||
    after.referenceId !== slot.referenceId ||
    after.failed === 'reference'
  )
    return terminal('reference');
  if (after.failed === 'closure') return terminal('closure');
  if (slot.platform === 'darwin') {
    if (!darwinPower(before, after, modes)) return terminal('mode');
  } else {
    const mode = before.telemetry.noTurbo;
    if (
      !Array.isArray(modes) ||
      modes.length === 0 ||
      modes.some((m) => m !== mode) ||
      after.telemetry.noTurbo !== mode
    )
      return terminal('mode');
  }
  const [a, b] = [before.telemetry.throttle, after.telemetry.throttle];
  if (a.length === 0 || a.length !== b.length || ![...a, ...b].every(count))
    return terminal('unread');
  if (a.some((v, i) => v !== b[i])) return terminal('throttle');
  if (code === 'ok') return after.admitted ? { cls: 'bound', reason: null } : terminal('record');
  if (after.admitted) return terminal('record');
  return after.failed === 'idle' ? { cls: 'host', reason: 'idle' } : terminal(named(after.failed));
};

/**
 * A slot's next step after its `attempt`-th attempt (1-based) of class `cls`.
 *
 * @param {number} attempt
 * @param {AttemptClass} outcome
 * @param {number} [cap]
 * @returns {{ action: 'bind' | 'retry' | 'stop', reason: string | null }}
 */
export const slotStep = (attempt, { cls, reason }, cap = 4) => {
  if (!Number.isInteger(attempt) || attempt < 1)
    throw new TypeError(`attempt ${String(attempt)} is no count`);
  if (!Number.isInteger(cap) || cap < 1) throw new TypeError(`cap ${String(cap)} is no count`);
  if (cls === 'bound') return { action: 'bind', reason: null };
  if (cls === 'host')
    return attempt < cap
      ? { action: 'retry', reason: 'idle' }
      : { action: 'stop', reason: 'slot-void-cap' };
  if (cls === 'terminal') return { action: 'stop', reason };
  throw new TypeError(`unknown class ${String(cls)}`);
};

/** Host exhaustion alone permits a new session (R6). */
const RESTARTABLE = new Set([
  'slot-void-cap',
  'before-idle-deadline',
  'before-thermal-deadline',
  'session-cap-host',
]);

/**
 * @param {string} reason
 * @param {number} session 1-based
 * @param {number} [maxSessions]
 * @returns {'restart' | 'final'}
 */
export const sessionEnd = (reason, session, maxSessions = 3) =>
  RESTARTABLE.has(reason) && Number.isInteger(session) && session >= 1 && session < maxSessions
    ? 'restart'
    : 'final';

/**
 * @typedef {{ start: number, idle: [number, number], median: number, runs: number[], closure: unknown,
 *   throttle: (number | null)[] }} Block
 * @typedef {{ exists(name: string): boolean, read(name: string): unknown, write(name: string, value: unknown): void,
 *   rename(from: string, to: string): void }} Store
 * @typedef {{ now(): number, wall(): string, sleep(ms: number): Promise<void>, idle(): Promise<number>,
 *   calibrate(): { median: number, runs: number[] }, throttle(): (number | null)[], closure(): unknown,
 *   premise?: (base: { closure: unknown, throttle: (number | null)[] }) => string | null,
 *   store: Store }} RecalibrationDeps
 * @typedef {{ settle: number, gap?: number, spread?: number, tolerance?: number, idleMin?: number }} RecalibrationOptions
 */

/** @param {unknown} x @param {(v: number) => boolean} ok @param {string} name */
const option = (x, ok, name) => {
  if (!finite(x) || !ok(x))
    throw new RangeError(`option ${name} ${String(x)} is out of its domain`);
  return x;
};

/**
 * g4.md's Recalibration (R3): settle, three idle-bracketed median-of-five blocks a gap apart, their spread, a
 * candidate block written, a held-out block a gap after that write, then promotion. Any miss stops at once and
 * leaves no reference; an idle miss alone may be retried. Options are checked before any dep is called. A host's
 * `premise` (c2m M6 + M8: macOS reads thermal 0 and both power fields) grades the BASE; its miss is never retried.
 *
 * @param {RecalibrationDeps} deps
 * @param {RecalibrationOptions} options
 */
export const recalibrate = (deps, options) => {
  const o = {
    settle: option(options.settle, (v) => v >= 0, 'settle'),
    gap: option(options.gap ?? 60000, (v) => v >= 0, 'gap'),
    spread: option(options.spread ?? 1.02, (v) => v > 1, 'spread'),
    tolerance: option(options.tolerance ?? 0.05, (v) => v > 0 && v < 1, 'tolerance'),
    idleMin: option(options.idleMin ?? 0.9, (v) => v > 0 && v <= 1, 'idleMin'),
  };
  return run(deps, o);
};

/**
 * @param {RecalibrationDeps} deps
 * @param {Required<RecalibrationOptions>} o
 */
const run = async (deps, o) => {
  const { store } = deps;
  const stamp = () => Math.trunc(deps.now());
  const record = {
    version: 1,
    options: o,
    archived: /** @type {string | null} */ (null),
    stale: /** @type {string | null} */ (null),
    blocks: /** @type {Block[]} */ ([]),
    candidate: /** @type {Block | null} */ (null),
    heldOut: /** @type {Block | null} */ (null),
    spread: /** @type {number | null} */ (null),
    drift: /** @type {number | null} */ (null),
    verdict: /** @type {'pass' | 'fail'} */ ('fail'),
    reason: /** @type {string | null} */ (null),
    canRetry: false,
  };
  let written = false;
  /** @param {string} reason */
  const fail = (reason) => {
    record.reason = reason;
    record.canRetry = reason === 'idle';
    if (written)
      try {
        store.rename('candidate', `candidate.rejected-${String(stamp())}`);
      } catch (cause) {
        // A candidate left in place is a second fault beside the miss: no longer the sole idle miss a retry may follow.
        record.reason = `${reason}; the candidate stayed: ${cause instanceof Error ? cause.message : String(cause)}`;
        record.canRetry = false;
      }
    return { pass: false, canRetry: record.canRetry, reason: record.reason, record };
  };
  try {
    if (store.exists('candidate')) {
      record.stale = `candidate.stale-${String(stamp())}`;
      store.rename('candidate', record.stale);
    }
    if (store.exists('reference')) {
      record.archived = `reference.archived-${String(stamp())}`;
      store.rename('reference', record.archived);
    }
    await deps.sleep(o.settle);
    const closed = deps.closure();
    const base = { closure: canonical(closed), throttle: deps.throttle() };
    if (base.throttle.length === 0 || !base.throttle.every(count)) return fail('unread');
    const premise = deps.premise?.({ closure: closed, throttle: base.throttle }) ?? null;
    if (premise !== null) return fail(premise);
    const t1 = deps.now();
    /** @param {number} start @returns {Promise<Block>} */
    const block = async (start) => {
      const wait = start - deps.now();
      if (wait > 0) await deps.sleep(wait);
      const before = await deps.idle();
      const { median, runs } = deps.calibrate();
      const after = await deps.idle();
      return {
        start,
        idle: [before, after],
        median,
        runs,
        closure: deps.closure(),
        throttle: deps.throttle(),
      };
    };
    /** First match wins (Interface step 6). @param {Block} b @returns {string | null} */
    const judge = (b) => {
      if (canonical(b.closure) !== base.closure) return 'closure';
      if (b.throttle.length !== base.throttle.length || !b.throttle.every(count)) return 'unread';
      if (b.throttle.some((v, i) => v !== base.throttle[i])) return 'throttle';
      if (!(finite(b.median) && b.median > 0)) return 'calibration';
      if (!b.idle.every(finite)) return 'unread';
      if (b.idle.some((v) => v < o.idleMin)) return 'idle';
      return null;
    };
    for (let k = 0; k < 3; k++) {
      const b = await block(t1 + k * o.gap);
      record.blocks.push(b);
      const miss = judge(b);
      if (miss !== null) return fail(miss);
    }
    const medians = record.blocks.map((b) => b.median);
    record.spread = Math.max(...medians) / Math.min(...medians);
    if (record.spread > o.spread) return fail('spread');
    const candidate = await block(t1 + 3 * o.gap);
    record.candidate = candidate;
    const candidateMiss = judge(candidate);
    if (candidateMiss !== null) return fail(candidateMiss);
    const written0 = {
      median: candidate.median,
      runs: candidate.runs,
      closure: candidate.closure,
      at: deps.wall(),
    };
    store.write('candidate', written0);
    written = true;
    const heldOut = await block(deps.now() + o.gap);
    record.heldOut = heldOut;
    const heldMiss = judge(heldOut);
    if (heldMiss !== null) return fail(heldMiss);
    record.drift = heldOut.median / candidate.median - 1;
    if (!(Math.abs(record.drift) <= o.tolerance)) return fail('held-out');
    record.verdict = 'pass';
    store.write('candidate', { ...written0, version: 1, protocol: record });
    store.rename('candidate', 'reference');
    return { pass: true, canRetry: false, reason: null, record };
  } catch (cause) {
    record.verdict = 'fail';
    return fail(`exception: ${cause instanceof Error ? cause.message : String(cause)}`);
  }
};

/**
 * Null when `value` is a reference a passing protocol produced, every recorded figure re-derived; else why not.
 *
 * @param {unknown} value
 * @returns {string | null}
 */
export const referenceUsable = (value) => {
  if (value === null || value === undefined) return 'absent';
  if (!isObject(value)) return 'malformed: record';
  if (!Object.hasOwn(value, 'protocol')) return 'legacy';
  if (value.version !== 1) return 'malformed: version';
  const { median, runs, closure, protocol: p } = value;
  if (!(finite(median) && median > 0)) return 'malformed: median';
  if (!Array.isArray(runs) || runs.length !== 5) return 'malformed: runs';
  const reads = /** @type {unknown[]} */ (runs);
  if (!reads.every((r) => finite(r) && r > 0)) return 'malformed: runs';
  if (!isObject(closure)) return 'malformed: closure';
  if (!isObject(p)) return 'malformed: protocol';
  // A verdict the protocol never wrote is malformed evidence; a written miss is a failed protocol.
  if (p.verdict !== 'pass' && p.verdict !== 'fail') return 'malformed: protocol.verdict';
  if (p.verdict === 'fail') return 'failed';
  const { options: opts, blocks, candidate, heldOut } = p;
  if (!isObject(opts) || !finite(opts.spread) || !finite(opts.tolerance))
    return 'malformed: protocol.options';
  if (!Array.isArray(blocks) || blocks.length !== 3) return 'malformed: protocol.blocks';
  const medians = /** @type {unknown[]} */ (blocks).map((b) =>
    isObject(b) ? b.median : undefined,
  );
  if (!medians.every((m) => finite(m) && m > 0)) return 'malformed: protocol.blocks';
  if (!isObject(candidate)) return 'malformed: protocol.candidate';
  if (!isObject(heldOut) || !finite(heldOut.median)) return 'malformed: protocol.heldOut';
  const numbers = /** @type {number[]} */ (medians);
  if (/** @type {number[]} */ ([...reads]).sort((a, b) => a - b)[2] !== median)
    return 'inconsistent: median';
  // Every field the reference publishes is the candidate block's own.
  if (candidate.median !== median || canonical(candidate.runs) !== canonical(reads))
    return 'inconsistent: candidate';
  const spread = Math.max(...numbers) / Math.min(...numbers);
  if (!finite(p.spread) || Math.abs(spread - p.spread) > 1e-12 || spread > opts.spread)
    return 'inconsistent: spread';
  const drift = heldOut.median / median - 1;
  if (!finite(p.drift) || Math.abs(drift - p.drift) > 1e-12 || Math.abs(drift) > opts.tolerance)
    return 'inconsistent: drift';
  if (canonical(closure) !== canonical(candidate.closure)) return 'inconsistent: closure';
  // c2m M8: a macOS reference holds its nominal thermal state at every block, read beside readable power (M6).
  if (closure.platform === 'darwin') {
    if (typeof closure.ac !== 'boolean' || typeof closure.lowPowerMode !== 'string')
      return 'inconsistent: power';
    const nominal = (/** @type {unknown} */ b) =>
      isObject(b) && canonical(b.throttle) === canonical([0]);
    if (!(
      /** @type {unknown[]} */ (blocks).every(nominal) && nominal(candidate) && nominal(heldOut)
    ))
      return 'inconsistent: thermal';
  }
  return null;
};

let temps = 0;
/**
 * A record write a kill cannot tear: a temp file beside the target, then a rename over it.
 *
 * @param {{ writeFileSync(path: string, text: string): unknown, renameSync(from: string, to: string): unknown }} fs
 * @param {string} path
 * @param {string} text
 */
export const atomicWrite = (fs, path, text) => {
  const temp = `${path}.tmp-${String(process.pid)}-${String(temps++)}`;
  fs.writeFileSync(temp, text);
  fs.renameSync(temp, path);
};

/**
 * The `--calibrate` launch rule (c2r R3), over the attempts recorded so far, oldest first: the latest attempt not
 * retryable refuses until `cause` names what changed; six consecutive retryable misses since the last pass or cause
 * refuse. A cause opens a new count, the attempt carrying it its first. Null = go.
 *
 * @param {readonly { pass: boolean, canRetry: boolean, reason?: string | null, cause?: string | null }[]} attempts
 * @param {string | undefined} cause
 * @returns {string | null}
 */
export const calibrationLaunch = (attempts, cause) => {
  if (cause !== undefined)
    return cause.trim() === '' ? 'an empty --cause names nothing: name what changed' : null;
  const latest = attempts.at(-1);
  if (latest !== undefined && !latest.pass && !latest.canRetry)
    return `the latest recalibration missed (${String(latest.reason)}) and is not retryable: name what changed with --cause`;
  let misses = 0;
  for (let i = attempts.length - 1; i >= 0; i--) {
    const a = /** @type {{ pass: boolean, canRetry: boolean, cause?: string | null }} */ (
      attempts[i]
    );
    if (a.pass || !a.canRetry) break;
    misses++;
    if (typeof a.cause === 'string') break;
  }
  return misses >= 6
    ? `${String(misses)} consecutive retryable misses (6 consecutive refuse): name what changed with --cause`
    : null;
};

/**
 * c2r R8: `LAYOUT_BUDGET_PLANT=<slot>:<attempt>[:refused]`, read before any work; null when unset, a throw when malformed.
 *
 * @param {string | undefined} text
 * @returns {{ slot: string, attempt: number, refused: boolean } | null}
 */
export const parsePlant = (text) => {
  if (text === undefined || text === '') return null;
  const m =
    /^(lock|overhead:[a-z0-9-]+:[1-9]\d*|overhead:[a-z0-9-]+|control:[1-9]\d*|planned:[1-9]\d*):([1-9]\d*)(:refused)?$/u.exec(
      text,
    );
  if (m?.[1] === undefined || m[2] === undefined)
    throw new Error(
      `LAYOUT_BUDGET_PLANT ${JSON.stringify(text)} is not <slot>:<attempt>[:refused]`,
    );
  return { slot: m[1], attempt: Number(m[2]), refused: m[3] !== undefined };
};

/** JSON with every object's keys sorted, so key order never decides equality. @param {unknown} v @returns {string} */
export const canonical = (v) =>
  JSON.stringify(v, (_k, x) =>
    isObject(x) && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : /** @type {unknown} */ (x),
  );

/**
 * c2r R6: the session a C2 launch may open in an experiment, from the sessions already there (oldest first) and the
 * manifest session 1 froze (null before it): `{ k }` opens, `{ refused }` names why not.
 *
 * @param {readonly { k: number, state: string, restart: boolean, reason?: string | null, alive: boolean }[]} sessions
 * @param {unknown} manifest this launch's
 * @param {unknown} frozen
 * @param {number} [maxSessions]
 * @returns {{ k: number } | { refused: string }}
 */
export const sessionOpen = (sessions, manifest, frozen, maxSessions = 3) => {
  const fresh = frozen === null || frozen === undefined;
  if (sessions.some((s, i) => s.k !== i + 1))
    return { refused: 'the sessions are not numbered 1 to n' };
  const last = sessions.at(-1);
  if (last === undefined)
    return fresh ? { k: 1 } : { refused: 'the experiment holds a frozen manifest but no session' };
  if (fresh) return { refused: 'the experiment holds sessions but no frozen manifest' };
  const k = String(last.k);
  if (last.state === 'completed')
    return { refused: `session ${k} completed: a completed session is never followed by another` };
  if (last.state === 'running')
    return {
      refused: last.alive
        ? `session ${k} is running`
        : `session ${k} was left running with no live process: incomplete, never restartable`,
    };
  if (last.state !== 'terminal') return { refused: `session ${k} reads ${last.state}` };
  if (!last.restart)
    return { refused: `session ${k} ended final${last.reason ? ` (${last.reason})` : ''}` };
  if (last.k >= maxSessions)
    return { refused: `the experiment's ${String(maxSessions)} sessions are spent` };
  if (canonical(manifest) !== canonical(frozen)) {
    const keys =
      isObject(manifest) && isObject(frozen)
        ? [...new Set([...Object.keys(manifest), ...Object.keys(frozen)])]
        : [];
    const key = keys.find(
      (x) =>
        canonical(/** @type {Record<string, unknown>} */ (manifest)[x]) !==
        canonical(/** @type {Record<string, unknown>} */ (frozen)[x]),
    );
    return { refused: `the manifest differs from session 1's at ${key ?? 'its root'}` };
  }
  return { k: last.k + 1 };
};
