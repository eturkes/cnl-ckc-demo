// STUB (b2r red): the pre-b2r grade (tools/layout-budget.mjs at 02ebd77: intervalsOf, cadenceClaim, the pilot's stop
// rule, lateFaults, bindingFaults) in cadence.mjs's shape; the new functions report nothing.
import { clusterBootstrap, combine, missedFraction, nVerdict, quantile } from './stats.mjs';

export const BOUNDS = { p95: 20, missed: 0.05, interval: 50 };
export const ZOOM_STEP = 1e-9;

/** @param {any[]} windows @param {readonly boolean[]} _confirmed @returns {any} */
export const runReadings = (windows, _confirmed) => {
  const byLeg = windows.map((w) => {
    if (w.freeze !== null) return [w.freeze];
    const gaps = [];
    for (let k = 1; k < w.presented.length; k++) gaps.push(w.presented[k] - w.presented[k - 1]);
    return gaps;
  });
  const legs = windows.map((w) => ({ initial: w.initial, recognition: w.recognition, final: w.final, frozen: w.freeze !== null, confirmed: true }));
  return { intervals: byLeg.flat(), byLeg, frozen: [], legs };
};

/** @param {any} r */
export const scored = (r) => [...r.intervals];

/** @param {any[]} _runs @returns {any} */
export const delayReport = (_runs) => ({});

/** @param {any[]} runs @param {number} period @param {number} planned @param {number} seed @param {any} [options] @returns {any} */
export const cadenceGrade = (runs, period, planned, seed, options = {}) => {
  const valid = runs.filter((r) => r.intervals.length > 0);
  if (valid.length === 0) return { verdict: 'inconclusive', summary: 'no valid run', n: 0, planned };
  const clusters = valid.map((r) => r.intervals);
  const pooled = clusters.flat();
  const stalls = valid.flatMap((r) => r.legs.filter((l) => !l.frozen).flatMap((l) => [l.recognition, l.final]));
  const p95 = clusterBootstrap(clusters, (all) => quantile(all, 0.95), { ...options, seed });
  const missed = clusterBootstrap(clusters, (all) => missedFraction(all, period), { ...options, seed: seed + 1 });
  const worst = Math.max(...pooled, ...stalls);
  /** @param {{ lower: number, upper: number }} ci @param {number} limit @returns {any} */
  const v = (ci, limit) => (ci.upper <= limit ? 'pass' : ci.lower > limit ? 'fail' : 'inconclusive');
  const clauses = { p95: v(p95, 20), missed: v(missed, 0.05), freeze: worst > 50 ? 'fail' : 'pass' };
  return {
    verdict: nVerdict(valid.length, planned, combine(Object.values(clauses))),
    clauses,
    n: valid.length,
    planned,
    worst,
    summary: `runs ${String(valid.length)}/${String(planned)}, worst interval or stall ${worst.toFixed(1)} ms ≤ 50`,
  };
};

/** @param {any} p @returns {string[]} */
export const pilotReasons = ({ readings, ci, selection, whole, planned }) => {
  const intervals = readings.flatMap((/** @type {any} */ r) => r.intervals);
  const stalls = readings.flatMap((/** @type {any} */ r) => r.legs.filter((/** @type {any} */ l) => !l.frozen).flatMap((/** @type {any} */ l) => [l.recognition, l.final]));
  const worst = Math.max(-Infinity, ...intervals, ...stalls);
  return [
    ...(worst > 50 ? [`a ${worst.toFixed(1)} ms freeze`] : []),
    ...(ci !== null && ci.p95.lower > 20 ? [`B2 p95 lower limit ${ci.p95.lower.toFixed(1)} ms > 20`] : []),
    ...(ci !== null && ci.missed.lower > 0.05 ? [`B2 missed lower limit ${(100 * ci.missed.lower).toFixed(1)} % > 5`] : []),
    ...(selection?.p95.lower != null && selection.p95.lower > 200 ? ['B3 p95 lower limit > 200'] : []),
    ...(selection?.p50.lower != null && selection.p50.lower > 100 ? ['B3 p50 lower limit > 100'] : []),
    ...(whole < planned ? [`${String(whole)} of ${String(planned)} whole pairs`] : []),
  ];
};

/** @param {any} _w @param {any} _r @param {number} legs @returns {boolean[]} */
export const finalsShown = (_w, _r, legs) => Array.from({ length: legs }, () => true);

/** @param {any} _run @param {any} _readings @param {number} _spin @returns {string[]} */
export const secondFaults = (_run, _readings, _spin) => [];

/** 02ebd77's lateFaults over its ≥-matched late witness. @param {any} run @param {any} _readings @returns {string[]} */
export const lateFaults = (run, _readings) => {
  const at = new Map(run.witness.shown);
  const faults = [];
  for (let i = 0; i < run.windows.length; i++) {
    const mine = run.witness.late.filter((/** @type {any} */ u) => u.leg === i);
    const u = mine[0];
    if (mine.length !== 1 || u === undefined) {
      faults.push(`leg ${String(i)}: ${String(mine.length)} late updates`);
      continue;
    }
    const shown = u.revision === null ? undefined : run.witness.owners.find((/** @type {any} */ [, , rev]) => rev >= u.revision);
    const t = shown === undefined ? null : (at.get(shown[0]) ?? null);
    if (u.from === null || u.to === null || Math.abs(u.to - u.from) <= ZOOM_STEP * u.from)
      faults.push(`leg ${String(i)}: the late update moved no camera`);
    else if (u.revision === null) faults.push(`leg ${String(i)}: the late update made no revision`);
    else if (t === null) faults.push(`leg ${String(i)}: the late update never presented`);
    else if (!run.windows[i].presented.includes(t)) faults.push(`leg ${String(i)}: the late update lies outside its window`);
  }
  return faults;
};

/** Unchanged from 02ebd77. @param {any} run @param {{ once?: number, every?: number }} spans @returns {string[]} */
export const bindingFaults = (run, { once = 0, every = 0 }) => {
  const faults = [];
  const applied = new Map(run.witness.applied.map((/** @type {any} */ [seq, ms, first]) => [seq, { ms, first }]));
  for (let i = 0; i < run.windows.length; i++) {
    const owned = run.witness.owners.filter((/** @type {any} */ [, leg]) => leg === i).map((/** @type {any} */ [seq]) => seq);
    const first = owned[0];
    if (first === undefined) {
      faults.push(`leg ${String(i)}: no owned draw`);
      continue;
    }
    if (once > 0) {
      const onces = run.witness.applied.filter((/** @type {any} */ [seq, , o]) => o && owned.includes(seq));
      const got = applied.get(first);
      if (onces.length !== 1 || got?.first !== true || got.ms < once + every - 1)
        faults.push(`leg ${String(i)}: the once span hit ${JSON.stringify(onces)}, not owned draw ${String(first)}`);
    }
    if (every > 0) {
      const missed = owned.filter((/** @type {any} */ seq) => (applied.get(seq)?.ms ?? 0) < every - 1);
      if (missed.length > 0) faults.push(`leg ${String(i)}: ${String(missed.length)} owned draws without the span`);
    }
  }
  return faults;
};

/** @param {any} _claim @param {number} _spin @returns {string[]} */
export const reportedFaults = (_claim, _spin) => [];
