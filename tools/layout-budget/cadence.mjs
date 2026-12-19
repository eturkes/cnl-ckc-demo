// B2's cadence grade (`.agent/contracts/b2r.md`): frame gaps and missed frames decide B2; the touch delays are
// reported, never graded (user ruling 12-18). Pure over gesture windows (`windows.mjs`) and the page's witness.
import { clusterBootstrap, combine, missedFraction, nVerdict, quantile } from './stats.mjs';

/**
 * @typedef {import('./stats.mjs').Verdict} Verdict
 * @typedef {{ presented: number[], freeze: number | null, initial: number | null, recognition: number | null,
 *   final: number | null }} LegWindow  the `gestureWindows` fields the grade reads (ms)
 * @typedef {{ initial: number | null, recognition: number | null, final: number | null, frozen: boolean,
 *   confirmed: boolean }} LegDelays  `final` raw; `confirmed` = the leg's last camera revision was presented
 * @typedef {{ intervals: number[], byLeg: number[][], frozen: number[], legs: LegDelays[] }} Readings
 *   `intervals` = gaps between adjacent distinct owned presentations within a leg (`byLeg` keeps them per leg);
 *   `frozen` = each frozen leg's failure span, a lower bound and never a measured interval
 * @typedef {{ leg: number, from: number | null, to: number | null, revision: number | null, scheduled: number,
 *   mutated: number }} LateUpdate  `scheduled` / `mutated` = page clock (ms) at the release and at the camera change
 * @typedef {{ owners: [number, number | null, number][], shown: [number, number | null][],
 *   applied: [number, number, boolean][], late: LateUpdate[] }} Witness  `owners` = [draw seq, owning leg, revision
 *   shown] per state-changing graph draw; `shown` = [draw seq, presented ms or null]; `applied` = P1's spans
 * @typedef {{ windows: LegWindow[], witness: Witness }} Run
 */

export const BOUNDS = { p95: 20, missed: 0.05, interval: 50 };
/** A camera change smaller than this share of the zoom moved nothing. */
export const ZOOM_STEP = 1e-9;

/**
 * One run's windows → its intervals leg by leg, each frozen leg's span apart, and every leg's delays.
 *
 * @param {readonly LegWindow[]} windows
 * @param {readonly boolean[]} confirmed per leg
 * @returns {Readings}
 */
export const runReadings = (windows, confirmed) => {
  /** @type {number[][]} */
  const byLeg = [];
  /** @type {number[]} */
  const frozen = [];
  const legs = windows.map((w, i) => ({
    initial: w.initial,
    recognition: w.recognition,
    final: w.final,
    frozen: w.freeze !== null,
    confirmed: confirmed[i] === true,
  }));
  for (const w of windows) {
    /** @type {number[]} */
    const gaps = [];
    if (w.freeze !== null) frozen.push(w.freeze);
    else
      for (let k = 1; k < w.presented.length; k++)
        gaps.push(
          /** @type {number} */ (w.presented[k]) - /** @type {number} */ (w.presented[k - 1]),
        );
    byLeg.push(gaps);
  }
  return { intervals: byLeg.flat(), byLeg, frozen, legs };
};

/** The p95 / missed scoring vector: measured intervals plus each frozen leg's span, as before b2r. @param {Readings} r */
export const scored = (r) => [...r.intervals, ...r.frozen];

/** @param {readonly (number | null)[]} xs */
const spread = (xs) => {
  const v = /** @type {number[]} */ (xs.filter((x) => x !== null));
  return v.length === 0
    ? null
    : { p50: quantile(v, 0.5), p95: quantile(v, 0.95), max: Math.max(...v) };
};

/**
 * One delay over runs: per run per leg raw (null = no reading), pooled and per-run spreads, n of legs.
 *
 * @param {readonly Readings[]} runs
 * @param {'initial' | 'recognition' | 'final'} name
 */
const delayOf = (runs, name) => {
  const values = runs.map((r) =>
    r.legs.map((l) => (name === 'final' && !l.confirmed ? null : l[name])),
  );
  const all = values.flat();
  return {
    legs: all.length,
    n: all.filter((x) => x !== null).length,
    pooled: spread(all),
    perRun: values.map(spread),
    values,
  };
};

/**
 * The three delays, measured and never graded: per run (per leg, raw) and pooled; a final whose leg's last camera
 * revision never presented reads null and counts as unconfirmed.
 *
 * @param {readonly Readings[]} runs
 */
export const delayReport = (runs) => ({
  unit: 'ms',
  frozen: runs.map((r) => r.legs.map((l) => l.frozen)),
  initial: delayOf(runs, 'initial'),
  recognition: delayOf(runs, 'recognition'),
  final: {
    ...delayOf(runs, 'final'),
    unconfirmed: runs.flatMap((r) => r.legs).filter((l) => !l.confirmed).length,
  },
});

/** @param {ReturnType<typeof spread>} s @param {number} n @param {number} legs */
const shown = (s, n, legs) =>
  `${s === null ? '-' : `${s.p50.toFixed(1)} / ${s.p95.toFixed(1)} / ${s.max.toFixed(1)} ms`} (${String(n)} of ${String(legs)} legs)`;

/**
 * B2's grade over runs: cluster-bootstrap p95 and missed fraction over whole runs, and the freeze clause over every
 * measured interval and every frozen leg; the delays reported beside it.
 *
 * @param {readonly Readings[]} runs
 * @param {number} period
 * @param {number} planned
 * @param {number} seed
 * @param {{ resamples?: number }} [options] the bootstrap's resample count (default 10,000)
 */
export const cadenceGrade = (runs, period, planned, seed, options = {}) => {
  const valid = runs.filter((r) => r.intervals.length + r.frozen.length > 0);
  if (valid.length === 0)
    return {
      verdict: /** @type {Verdict} */ ('inconclusive'),
      summary: 'no valid run',
      n: 0,
      planned,
    };
  const clusters = valid.map(scored);
  const pooled = clusters.flat();
  const p95 = clusterBootstrap(clusters, (all) => quantile(all, 0.95), { ...options, seed });
  const missed = clusterBootstrap(clusters, (all) => missedFraction(all, period), {
    ...options,
    seed: seed + 1,
  });
  const measured = valid.flatMap((r) => r.intervals);
  const worst = measured.length === 0 ? null : Math.max(...measured);
  const frozen = valid.reduce((sum, r) => sum + r.frozen.length, 0);
  /** @param {{ lower: number, upper: number }} ci @param {number} limit @returns {Verdict} */
  const v = (ci, limit) =>
    ci.upper <= limit ? 'pass' : ci.lower > limit ? 'fail' : 'inconclusive';
  const clauses = {
    p95: v(p95, BOUNDS.p95),
    missed: v(missed, BOUNDS.missed),
    freeze: /** @type {Verdict} */ (
      (worst !== null && worst > BOUNDS.interval) || frozen > 0 ? 'fail' : 'pass'
    ),
  };
  const delays = delayReport(valid);
  const { initial, recognition, final } = delays;
  return {
    verdict: nVerdict(valid.length, planned, combine(Object.values(clauses))),
    clauses,
    n: valid.length,
    planned,
    p95: { estimate: quantile(pooled, 0.95), ...p95 },
    missed: { estimate: missedFraction(pooled, period), ...missed },
    worst,
    frozen,
    delays,
    perRun: valid.map((r) => {
      const c = scored(r);
      return {
        p50: quantile(c, 0.5),
        p95: quantile(c, 0.95),
        worst: r.intervals.length === 0 ? null : Math.max(...r.intervals),
        missed: missedFraction(c, period),
        frozen: r.frozen.length,
      };
    }),
    summary:
      `runs ${String(valid.length)}/${String(planned)}, p95 ${quantile(pooled, 0.95).toFixed(2)} ms [${p95.lower.toFixed(2)}, ${p95.upper.toFixed(2)}] ≤ 20, ` +
      `missed ${(100 * missedFraction(pooled, period)).toFixed(1)} % [${(100 * missed.lower).toFixed(1)}, ${(100 * missed.upper).toFixed(1)}] ≤ 5, ` +
      `worst interval ${worst === null ? '-' : `${worst.toFixed(1)} ms`} ≤ 50, frozen legs ${String(frozen)}; ` +
      `delays measured, never graded: recognition ${shown(recognition.pooled, recognition.n, recognition.legs)}, ` +
      `final ${shown(final.pooled, final.n, final.legs)}${final.unconfirmed > 0 ? ` (${String(final.unconfirmed)} unconfirmed)` : ''}, ` +
      `initial ${shown(initial.pooled, initial.n, initial.legs)}`,
  };
};

/**
 * The pilot's stop rule over the campaign arm's whole pairs (b2r R5): a frame gap over 50 ms, a frozen leg, a lower
 * confidence limit past a B2 or B3 target, or fewer whole pairs than planned. No delay stops it.
 *
 * @param {{ readings: readonly Readings[], ci: { p95: { lower: number }, missed: { lower: number } } | null,
 *   selection: { p95: { lower: number | null }, p50: { lower: number | null } } | null, whole: number,
 *   planned: number }} pilot
 * @returns {string[]}
 */
export const pilotReasons = ({ readings, ci, selection, whole, planned }) => {
  const measured = readings.flatMap((r) => r.intervals);
  const worst = measured.length === 0 ? null : Math.max(...measured);
  const frozen = readings.reduce((sum, r) => sum + r.frozen.length, 0);
  const p95 = selection?.p95.lower ?? null;
  const p50 = selection?.p50.lower ?? null;
  return [
    ...(worst !== null && worst > BOUNDS.interval ? [`a ${worst.toFixed(1)} ms frame gap`] : []),
    ...(frozen > 0 ? [`${String(frozen)} frozen legs`] : []),
    ...(ci !== null && ci.p95.lower > BOUNDS.p95
      ? [`B2 p95 lower limit ${ci.p95.lower.toFixed(1)} ms > 20`]
      : []),
    ...(ci !== null && ci.missed.lower > BOUNDS.missed
      ? [`B2 missed lower limit ${(100 * ci.missed.lower).toFixed(1)} % > 5`]
      : []),
    ...(p95 !== null && p95 > 200 ? ['B3 p95 lower limit > 200'] : []),
    ...(p50 !== null && p50 > 100 ? ['B3 p50 lower limit > 100'] : []),
    ...(whole < planned ? [`${String(whole)} of ${String(planned)} whole pairs`] : []),
  ];
};

/**
 * Per leg: the leg's last camera revision was presented (the page's revision owners against the draws shown).
 *
 * @param {Witness} witness
 * @param {readonly (number | null)[]} revisionLegs the owning leg of each camera revision, by index
 * @param {number} legs
 * @returns {boolean[]}
 */
export const finalsShown = (witness, revisionLegs, legs) => {
  const at = new Map(witness.shown);
  return Array.from({ length: legs }, (_, i) => {
    const last = revisionLegs.lastIndexOf(i);
    let latest = -Infinity;
    let rev = -1;
    for (const [seq, leg, r] of witness.owners) {
      const t = at.get(seq) ?? null;
      if (leg === i && t !== null && t >= latest) {
        latest = t;
        rev = r;
      }
    }
    return last >= 0 && rev === last;
  });
};

/** @param {Witness} witness @param {number} leg @returns {number[]} the leg's owned draws, by seq */
const ownedBy = (witness, leg) =>
  witness.owners.filter(([, owner]) => owner === leg).map(([seq]) => seq);

/**
 * The second-draw span's witness (b2r R3): per leg, the span once on owned draw 2 with its real spin, and the graded
 * interval bracketing it — the last distinct owned presentation before draw 2 → the first at or after it — over 50 ms.
 *
 * @param {Run} run
 * @param {Readings} readings
 * @param {number} spin ms
 * @returns {string[]}
 */
export const secondFaults = (run, readings, spin) => {
  const at = new Map(run.witness.shown);
  /** @type {string[]} */
  const faults = [];
  for (const [i, w] of run.windows.entries()) {
    const owned = ownedBy(run.witness, i);
    const target = owned[1];
    if (target === undefined) {
      faults.push(`leg ${String(i)}: no second owned draw`);
      continue;
    }
    const onces = run.witness.applied.filter(([seq, , once]) => once && owned.includes(seq));
    const [hit] = onces;
    if (onces.length !== 1 || hit?.[0] !== target || hit[1] < spin - 1) {
      faults.push(
        `leg ${String(i)}: the span hit ${JSON.stringify(onces)}, not owned draw ${String(target)}`,
      );
      continue;
    }
    /** @param {(seq: number) => boolean} pick */
    const times = (pick) =>
      /** @type {number[]} */ (
        owned
          .filter(pick)
          .map((seq) => at.get(seq) ?? null)
          .filter((t) => t !== null)
      );
    const before = times((seq) => seq < target);
    const after = times((seq) => seq >= target);
    if (before.length === 0 || after.length === 0) {
      faults.push(`leg ${String(i)}: no presentation brackets draw ${String(target)}`);
      continue;
    }
    const a = Math.max(...before);
    const b = Math.min(...after);
    const k = w.presented.indexOf(a);
    if (k < 0 || w.presented[k + 1] !== b) {
      faults.push(
        `leg ${String(i)}: the presentations around draw ${String(target)} are not adjacent`,
      );
      continue;
    }
    faults.push(...gapFaults(readings, i, b - a, `the gap around draw ${String(target)}`));
  }
  return faults;
};

/**
 * A planted gap must exceed the bound AND be one of the leg's graded intervals.
 *
 * @param {Readings} readings @param {number} leg @param {number} gap @param {string} what
 * @returns {string[]}
 */
const gapFaults = (readings, leg, gap, what) => {
  if (!(gap > BOUNDS.interval)) return [`leg ${String(leg)}: ${what} is ${gap.toFixed(1)} ms`];
  if (!(readings.byLeg[leg] ?? []).some((x) => Math.abs(x - gap) < 1e-9))
    return [`leg ${String(leg)}: ${what} is no graded interval`];
  return [];
};

/**
 * The late-final control's witness (b2r R3): per leg, one planted update, a real camera change with a revision of its
 * own made at least `spin` ms after the release that scheduled it (scientist-24 r2 B4), the owned draw showing exactly
 * that revision presented as the leg's last distinct presentation, and the graded interval before it over 50 ms.
 *
 * @param {Run} run
 * @param {Readings} readings
 * @param {number} [spin] ms
 * @returns {string[]}
 */
export const lateFaults = (run, readings, spin = 200) => {
  const at = new Map(run.witness.shown);
  /** @type {string[]} */
  const faults = [];
  for (const [i, w] of run.windows.entries()) {
    const mine = run.witness.late.filter((u) => u.leg === i);
    const u = mine[0];
    if (mine.length !== 1 || u === undefined) {
      faults.push(`leg ${String(i)}: ${String(mine.length)} late updates`);
      continue;
    }
    if (u.from === null || u.to === null || Math.abs(u.to - u.from) <= ZOOM_STEP * u.from) {
      faults.push(`leg ${String(i)}: the late update moved no camera`);
      continue;
    }
    if (u.revision === null) {
      faults.push(`leg ${String(i)}: the late update made no revision`);
      continue;
    }
    const elapsed = u.mutated - u.scheduled;
    if (!Number.isFinite(elapsed) || elapsed < spin) {
      faults.push(
        `leg ${String(i)}: the late update came ${String(elapsed)} ms after its release, under ${String(spin)}`,
      );
      continue;
    }
    const draw = run.witness.owners.find(([, leg, rev]) => leg === i && rev === u.revision);
    const t = draw === undefined ? null : (at.get(draw[0]) ?? null);
    if (t === null) {
      faults.push(`leg ${String(i)}: the late update never presented`);
      continue;
    }
    if (w.presented.at(-1) !== t) {
      faults.push(`leg ${String(i)}: the late update is not the leg's last presentation`);
      continue;
    }
    const prev = w.presented.at(-2);
    if (prev === undefined) {
      faults.push(`leg ${String(i)}: no presentation precedes the late update`);
      continue;
    }
    faults.push(...gapFaults(readings, i, t - prev, 'the gap before the late update'));
  }
  return faults;
};

/**
 * P1's once-only span on each leg's first owned draw (the reporting control's binding) and a repeated span on every
 * owned draw (scientist-2 r5 E5b).
 *
 * @param {Run} run
 * @param {{ once?: number, every?: number }} spans ms
 * @returns {string[]}
 */
export const bindingFaults = (run, { once = 0, every = 0 }) => {
  /** @type {string[]} */
  const faults = [];
  const applied = new Map(run.witness.applied.map(([seq, ms, first]) => [seq, { ms, first }]));
  for (let i = 0; i < run.windows.length; i++) {
    const owned = ownedBy(run.witness, i);
    const first = owned[0];
    if (first === undefined) {
      faults.push(`leg ${String(i)}: no owned draw`);
      continue;
    }
    if (once > 0) {
      const onces = run.witness.applied.filter(([seq, , o]) => o && owned.includes(seq));
      const got = applied.get(first);
      if (onces.length !== 1 || got?.first !== true || got.ms < once + every - 1)
        faults.push(
          `leg ${String(i)}: the once span hit ${JSON.stringify(onces)}, not owned draw ${String(first)}`,
        );
    }
    if (every > 0) {
      const missed = owned.filter((seq) => (applied.get(seq)?.ms ?? 0) < every - 1);
      if (missed.length > 0)
        faults.push(`leg ${String(i)}: ${String(missed.length)} owned draws without the span`);
    }
  }
  return faults;
};

/**
 * The reporting control (b2r R4; scientist-24 r2 B5): at least one valid run; the claim's recognition record joins the
 * valid runs' windows leg for leg, each value equal to its window's own recognition delay and at least `spin` ms; and
 * the pooled spread equals the one the windows give.
 *
 * @param {{ delays?: { recognition: { values: (number | null)[][], pooled: { p50: number, p95: number, max: number } | null } } }} claim
 * @param {readonly (readonly LegWindow[])[]} windows the valid runs' windows, in the claim's run order
 * @param {number} spin
 * @returns {string[]}
 */
export const reportedFaults = (claim, windows, spin) => {
  const values = claim.delays?.recognition.values ?? [];
  if (values.length === 0 || windows.length === 0) return ['no valid run reported a delay'];
  if (values.length !== windows.length)
    return [
      `the record holds ${String(values.length)} runs, the windows ${String(windows.length)}`,
    ];
  /** @type {string[]} */
  const faults = [];
  for (const [k, legs] of windows.entries()) {
    const got = values[k] ?? [];
    if (got.length !== legs.length) {
      faults.push(
        `run ${String(k)}: the record holds ${String(got.length)} legs, the windows ${String(legs.length)}`,
      );
      continue;
    }
    for (const [i, w] of legs.entries()) {
      const x = got[i] ?? null;
      if (x === null || w.recognition === null)
        faults.push(`run ${String(k)} leg ${String(i)}: no recognition delay`);
      else if (x !== w.recognition)
        faults.push(
          `run ${String(k)} leg ${String(i)}: recorded ${String(x)} ms, its window ${String(w.recognition)}`,
        );
      else if (x < spin)
        faults.push(
          `run ${String(k)} leg ${String(i)}: recognition ${String(x)} ms < ${String(spin)}`,
        );
    }
  }
  const raw = windows.flatMap((legs) => legs.map((w) => w.recognition));
  const want = spread(raw);
  const pooled = claim.delays?.recognition.pooled ?? null;
  if (JSON.stringify(pooled) !== JSON.stringify(want))
    faults.push(
      `the pooled recognition ${JSON.stringify(pooled)} is not the windows' ${JSON.stringify(want)}`,
    );
  return faults;
};
