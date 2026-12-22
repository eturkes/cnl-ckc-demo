/**
 * c2r T8b (`.agent/contracts/c2r.md` `## T8b`): B for C2's BM6 from the Mac's development A/A sham and plant, the rule
 * declared before the sham was read. Pure core + a CLI over two `--overhead-only` experiment dirs:
 * `pnpm -s exec node tools/layout-budget/b-rule.mjs <sham-dir> <plant-dir>` → one JSON report; exit 0 = a B, 2 = none.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { overheadState } from './runner.mjs';
import { generator, quantile } from './stats.mjs';

/** @typedef {{ traced: number[], untraced: number[] }} Unit */
/** @typedef {{ p0: number, p1: number, q0: number, q1: number, r: number }} ArmRow */

export const ARMS = ['gl2', 'sigma', 'gl2sheet'];
export const CANDIDATES = [3, 5, 10, 15, 20, 30, 40, 50, 60];
export const SEED = 20261217;
export const REPLICATES = 20_000;
/** Pairs a batch (`PLAN.overheadPairs`). */
export const PAIRS = 10;
export const PLANT_MS = 2.5;
export const FAMILY = 0.05;
export const POWER = 0.95;
export const SIGN_ALPHA = 0.05 / 3;
const SHAM_BATCHES = 10;
const PLANT_BATCHES = 2;
/** The manifest fields a plant shares with its sham: same Mac profile, build, arms and pair count. */
const PROFILE = [
  'arms',
  'platform',
  'harness',
  'chunks',
  'browser',
  'gpuRenderer',
  'network',
  'referenceMode',
  'plan.overheadPairs',
];

/** @param {number} m model @param {number} a arm index @param {number} B */
export const seedOf = (m, a, B) => SEED + 1000 * m + 100 * a + B;

/** @param {Unit} u @returns {number[]} T − U per pair */
const differences = (u) => u.traced.map((t, i) => t - /** @type {number} */ (u.untraced[i]));

/**
 * The exact sign-flip p over the batch sign sums s_j (ties 0): the fraction of all 2^n vectors ε with |Σ ε s| >= |Σ s|.
 *
 * @param {readonly Unit[]} batches
 */
export const signFlipP = (batches) => {
  const s = batches.map((b) => differences(b).reduce((acc, d) => acc + Math.sign(d), 0));
  const observed = Math.abs(s.reduce((acc, x) => acc + x, 0));
  let hit = 0;
  for (let mask = 0; mask < 2 ** s.length; mask++) {
    const sum = s.reduce((acc, x, j) => acc + ((mask >> j) & 1 ? -x : x), 0);
    if (Math.abs(sum) >= observed) hit++;
  }
  return hit / 2 ** s.length;
};

/**
 * Models 0 (pair units) and 1 (batch units): `draws` units with replacement, each its index on the next uniform, then
 * T and U swapped throughout the unit when the next uniform is under .5; p = the exceeded fraction, q = the same draw
 * with `PLANT_MS` on T.
 *
 * @param {readonly Unit[]} units @param {number} draws @param {() => number} rand @param {number} [replicates]
 */
export const nullRates = (units, draws, rand, replicates = REPLICATES) => {
  let p = 0;
  let q = 0;
  for (let r = 0; r < replicates; r++) {
    /** @type {number[]} */
    const traced = [];
    /** @type {number[]} */
    const untraced = [];
    for (let k = 0; k < draws; k++) {
      const unit = /** @type {Unit} */ (units[Math.floor(rand() * units.length)]);
      const swap = rand() < 0.5;
      traced.push(...(swap ? unit.untraced : unit.traced));
      untraced.push(...(swap ? unit.traced : unit.untraced));
    }
    if (overheadState({ traced, untraced }).state === 'exceeded') p++;
    if (overheadState({ traced: traced.map((t) => t + PLANT_MS), untraced }).state === 'exceeded')
      q++;
  }
  return { p: p / replicates, q: q / replicates };
};

/**
 * Model 2: `draws` plant units with replacement, one uniform each, no swap, no shift → the exceeded fraction.
 *
 * @param {readonly Unit[]} units @param {number} draws @param {() => number} rand @param {number} [replicates]
 */
export const plantRate = (units, draws, rand, replicates = REPLICATES) => {
  let hit = 0;
  for (let r = 0; r < replicates; r++) {
    /** @type {number[]} */
    const traced = [];
    /** @type {number[]} */
    const untraced = [];
    for (let k = 0; k < draws; k++) {
      const unit = /** @type {Unit} */ (units[Math.floor(rand() * units.length)]);
      traced.push(...unit.traced);
      untraced.push(...unit.untraced);
    }
    if (overheadState({ traced, untraced }).state === 'exceeded') hit++;
  }
  return hit / replicates;
};

/**
 * The first candidate whose Σ over arms of max(p0, p1) is at most `FAMILY`; at that B every q0, q1 and r must reach
 * `POWER`, else no B.
 *
 * @param {readonly { B: number, arms: readonly ArmRow[] }[]} rows
 * @returns {{ B: number | null, reason: string | null }}
 */
export const chooseB = (rows) => {
  const hit = rows.find(
    (row) => row.arms.reduce((acc, a) => acc + Math.max(a.p0, a.p1), 0) <= FAMILY,
  );
  if (hit === undefined)
    return {
      B: null,
      reason: `no candidate B holds the summed false stop at or under ${String(FAMILY)}`,
    };
  const weak = hit.arms.flatMap((a, i) =>
    /** @type {[string, number][]} */ ([
      ['q0', a.q0],
      ['q1', a.q1],
      ['r', a.r],
    ])
      .filter(([, v]) => v < POWER)
      .map(([k, v]) => `${String(ARMS[i])} ${k} ${String(v)}`),
  );
  return weak.length === 0
    ? { B: hit.B, reason: null }
    : { B: null, reason: `B ${String(hit.B)} power under ${String(POWER)}: ${weak.join(', ')}` };
};

/** @param {unknown} o @param {string} key */
const field = (o, key) =>
  key
    .split('.')
    .reduce(
      (v, k) =>
        v !== null && typeof v === 'object'
          ? /** @type {Record<string, unknown>} */ (v)[k]
          : undefined,
      o,
    );

/**
 * @param {unknown} sham @param {unknown} plant manifests
 * @returns {string | null}
 */
export const profileFault = (sham, plant) => {
  const bad = PROFILE.filter(
    (k) => JSON.stringify(field(sham, k)) !== JSON.stringify(field(plant, k)),
  );
  return bad.length === 0 ? null : `plant differs from the sham in ${bad.join(', ')}`;
};

/** @param {string} path */
const json = (path) => /** @type {unknown} */ (JSON.parse(readFileSync(path, 'utf8')));

/**
 * One `--overhead-only` session read only when valid: state `diagnostic`, the declared mode and batch count, every
 * preflight bound, every control fired, each scheduled overhead slot bound once, its payload `PAIRS` finite pairs;
 * the batches per arm in scheduled order.
 *
 * @param {string} dir @param {'sham' | 'plant'} mode @param {number} batches
 * @returns {{ manifest: unknown, arms: Record<string, Unit[]> }}
 */
export const readOverhead = (dir, mode, batches) => {
  const at = (/** @type {string} */ f) => join(dir, 'session-1', f);
  const run =
    /** @type {{ state?: unknown, manifest?: unknown, preflights?: { slot: string, cls: string }[], slots?: { slot: string, cls: string, sealed: string }[] }} */ (
      json(at('run.json'))
    );
  if (run.state !== 'diagnostic')
    throw new Error(`${dir}: session state ${String(run.state)}, not diagnostic`);
  const plan =
    /** @type {{ overheadMode?: unknown, overheadBatches?: unknown, overheadPairs?: unknown, slots?: string[] }} */ (
      field(run, 'manifest.plan') ?? {}
    );
  if (plan.overheadMode !== mode)
    throw new Error(`${dir}: mode ${String(plan.overheadMode)}, not ${mode}`);
  if (plan.overheadBatches !== batches)
    throw new Error(`${dir}: batches ${String(plan.overheadBatches)}, not ${String(batches)}`);
  if (plan.overheadPairs !== PAIRS)
    throw new Error(`${dir}: ${String(plan.overheadPairs)} pairs a batch`);
  if (JSON.stringify(field(run, 'manifest.arms')) !== JSON.stringify(ARMS))
    throw new Error(`${dir}: arms differ`);
  for (const p of run.preflights ?? [])
    // A structural preflight gets one attempt; a host void (its after-check) is non-terminal and its control's firing
    // reads from the claims below, so only another class refuses.
    if (p.cls !== 'bound' && p.cls !== 'host')
      throw new Error(`${dir}: preflight ${p.slot} ${p.cls}`);
  const record =
    /** @type {{ claims?: { name: string, control?: boolean, verdict: string }[] }} */ (
      json(at('record.json'))
    );
  for (const c of record.claims ?? [])
    if (c.control === true && c.verdict !== 'fail')
      throw new Error(`${dir}: ${c.name} did not fire`);
  const scheduled = (plan.slots ?? []).filter((s) => s.startsWith('overhead:'));
  if (scheduled.length !== ARMS.length * batches)
    throw new Error(`${dir}: ${String(scheduled.length)} overhead slots`);
  /** @type {Record<string, Unit[]>} */
  const arms = Object.fromEntries(ARMS.map((a) => [a, []]));
  for (const slot of scheduled) {
    const bound = (run.slots ?? []).filter((x) => x.slot === slot && x.cls === 'bound');
    if (bound.length !== 1)
      throw new Error(`${dir}: ${slot} ${bound.length === 0 ? 'never bound' : 'bound twice'}`);
    const payload = /** @type {{ slot?: unknown }} */ (
      json(join(dir, 'session-1', /** @type {{ sealed: string }} */ (bound[0]).sealed))
    );
    const sel = /** @type {Partial<Unit> | undefined} */ (field(payload, 'values.0.selection'));
    const pairs = [...(sel?.traced ?? []), ...(sel?.untraced ?? [])];
    if (
      payload.slot !== slot ||
      sel?.traced?.length !== PAIRS ||
      sel.untraced?.length !== PAIRS ||
      !pairs.every((v) => Number.isFinite(v))
    )
      throw new Error(`${dir}: ${slot} holds no ${String(PAIRS)} finite pairs`);
    arms[/** @type {string} */ (slot.split(':')[1])]?.push({
      traced: sel.traced,
      untraced: sel.untraced,
    });
  }
  return { manifest: run.manifest, arms };
};

/** @param {readonly Unit[]} batches @returns {Unit} */
const pooled = (batches) => ({
  traced: batches.flatMap((b) => b.traced),
  untraced: batches.flatMap((b) => b.untraced),
});
/** @param {Unit} u @returns {Unit[]} one unit a pair */
const pairsOf = (u) =>
  u.traced.map((t, i) => ({ traced: [t], untraced: [/** @type {number} */ (u.untraced[i])] }));
/** @param {number[]} xs */
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** @param {string} shamDir @param {string} plantDir */
const main = (shamDir, plantDir) => {
  /** @type {ReturnType<typeof readOverhead>} */
  let sham;
  /** @type {ReturnType<typeof readOverhead>} */
  let plant;
  try {
    sham = readOverhead(shamDir, 'sham', SHAM_BATCHES);
    plant = readOverhead(plantDir, 'plant', PLANT_BATCHES);
  } catch (cause) {
    // T8b: invalid input stops without a B, reported like every other stop.
    const reason = `invalid input: ${cause instanceof Error ? cause.message : String(cause)}`;
    console.log(JSON.stringify({ stops: [reason], choice: { B: null, reason } }, null, 1));
    return 2;
  }
  const stops = [profileFault(sham.manifest, plant.manifest)].filter((s) => s !== null);
  const raw = ARMS.map((arm) => {
    const batches = sham.arms[arm] ?? [];
    const all = pooled(batches);
    const d = differences(all);
    const signP = signFlipP(batches);
    const shamState = overheadState(all);
    const plantState = overheadState(pooled(plant.arms[arm] ?? []));
    if (signP <= SIGN_ALPHA)
      stops.push(`${arm}: sign-flip p ${String(signP)} ≤ ${String(SIGN_ALPHA)}`);
    if (shamState.state === 'unread' || plantState.state === 'unread') stops.push(`${arm}: unread`);
    if (plantState.state !== 'exceeded')
      stops.push(`${arm}: the raw pooled plant reads ${plantState.state}`);
    return {
      arm,
      sham: shamState,
      plant: plantState,
      signP,
      d,
      batches: batches.map((b) => ({
        median: quantile(differences(b), 0.5),
        signs: differences(b).reduce((acc, x) => acc + Math.sign(x), 0),
      })),
      order: {
        tFirst: mean(d.filter((_, i) => i % 2 === 0)),
        uFirst: mean(d.filter((_, i) => i % 2 === 1)),
      },
    };
  });
  if (stops.length > 0) {
    console.log(
      JSON.stringify({ raw, stops, choice: { B: null, reason: stops.join('; ') } }, null, 1),
    );
    return 2;
  }
  const rows = CANDIDATES.map((B) => ({
    B,
    arms: ARMS.map((arm, a) => {
      const batches = sham.arms[arm] ?? [];
      const m0 = nullRates(batches.flatMap(pairsOf), PAIRS * B, generator(seedOf(0, a, B)));
      const m1 = nullRates(batches, B, generator(seedOf(1, a, B)));
      const r = plantRate(
        (plant.arms[arm] ?? []).flatMap(pairsOf),
        PAIRS * B,
        generator(seedOf(2, a, B)),
      );
      return { p0: m0.p, q0: m0.q, p1: m1.p, q1: m1.q, r };
    }),
  }));
  const choice = chooseB(rows);
  console.log(JSON.stringify({ raw, rows, choice }, null, 1));
  return choice.B === null ? 2 : 0;
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [shamDir, plantDir] = process.argv.slice(2);
  if (shamDir === undefined || plantDir === undefined) {
    console.error('usage: b-rule.mjs <sham-dir> <plant-dir>');
    process.exitCode = 3;
  } else process.exitCode = main(shamDir, plantDir);
}
