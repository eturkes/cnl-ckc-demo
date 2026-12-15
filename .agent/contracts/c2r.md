# c2r — the C2 runner on a shared host (g4d K4 before its first run of record)

Tier `kernel` (a grader change, its own unit, before C2 grades any spike). Binding: scientist-12 (`.scratch/agents/scientist-12.md`
S1–S6, appraisal before the runs) ruled by MAIN below; g4.md E5 + BM6 + `### Results` Recalibration; g4d.md K4/K5 +
`g4d-appraisal.md` Q4/Q5. Instrument = `pnpm layout:budget --c2` + `--calibrate`. Every C2 predicate, K5's statistics, the
fidelity grader (K3) and the timed budgets' grading stay as they are; this unit changes WHEN a C2 batch counts, what is
recorded, how a run ends, and how the host reference is published.

## Gap (evidence)

- E1 C2 cannot finish here: ≥ 37 admitted after-checks (3 overheads + 4 controls + 30 planned) + the lock, one void ends the
  reading (`c2.mjs` c2Reading: < 30 whole = no conclusion). Measured after-idle pass 10/11 given a passing before-check
  (recal blocks) ⇒ 2.94 % over 37 iid checks; a quiet window needs ≤ 0.60 % misses for 80 % (scientist-12 S3).
- E2 The reference never settles with turbo on: six S7 recalibrations, 3 idle misses + 3 spreads 1.036–1.087 > 1.02; ABBA
  probe spread on 1.0903 / 1.0233 vs off 1.0009 / 1.0019 at matched busy (`.scratch/g4c/s7/turbo-probe.log`).
- E3 BM6 grader defect: g4.md:808 "> 5 % or > 2 ms"; `tools/layout-budget.mjs` overheadOf `median > Math.max(2, 0.05 * untraced)`
  = both. +1.8 ms at 30 ms (6 %) exceeds the contract, reads clean in code.
- E4 Records die with the process: run.json is written at the end alone; a killed run leaves none (both void attempts).
- E5 `--calibrate` publishes a usable reference before any protocol check; `host.mjs` sums a missing throttle file as 0.
- E6 A GPU-before or refresh refusal returns from `batch()` before its status line.

## Rulings on scientist-12 (MAIN)

- S1 adopt: turbo off = a NEW stress epoch for the reference, the lock, every C2 batch and the later g4c pilot + campaign; no
  pooling with the 12-02 pilot; no claim that a ranking transfers to turbo on. Untimed fidelity runs (qualification, C0) keep
  the host's default mode: pixels carry no timing. Both ±5 % bands and K5's −1.00 pp stay.
- S2 adopt the narrowed rule (R4), prospectively, before any C2 of record: mandatory same-slot reruns after a host-only void.
- S3 adopt: no quiet-window-only plan.
- S4 adopt: typed terminal outcomes inside the runner (R6); the scratch tripwire + whole-run retry loop retire; BM6 = the
  written OR (R1), fixed before any timing.
- S5 adopt: candidate + promotion (R3); a reference without a passing protocol record is refused.
- S6 adopt as diagnostics (R5 journal); the after-check cause split (scientist-12 next test 2) runs as a development probe
  before the C2 of record, reported, never graded.
- Byte rule (g4d.md:145–148) stands: the requalification (canvas, glref, glsheet) and the three C0s run again on this
  unit's bytes before C2.

## Rows

- R1 BM6 = OR: `exceeded` iff median > 2 ms OR median > 0.05 × untraced median; `unread` when the lists are empty, differ
  in length or hold a non-finite value. Median = `stats.mjs` `quantile(x, 0.5)` (nearest rank: the lower middle for even n).
  Exceeded or unread on a bound overhead slot = terminal (R6), never a retry.
- R2 Mode lock: `host.mjs` closure + telemetry gain `noTurbo` (the intel_pstate `no_turbo` text trimmed, `null` where the
  file is absent); admission names the predicate it failed (`failed`: `reference` | `closure` | `idle` | `calibration` |
  `null`). A reference taken in one mode refuses every batch run in the other (`closure`). Each before/after admission
  record carries the telemetry (readback per batch).
- R3 `--calibrate` = g4.md's Recalibration protocol: moves REFERENCE aside first (archived by its `at`); waits `--settle
  <s>` (default 180, recorded); three median-of-five blocks, starts 60 s apart (recorded), each idle ≥ 90 % before and
  after; every per-CPU throttle counter readable (a missing one refuses) and the summed count constant from the first
  block's start to the held-out's end; closure constant; every median finite and positive; max/min ≤ 1.02; a CANDIDATE
  (beside REFERENCE) written by the idle-bracketed calibration; a held-out block 60 s after it, within ±5 % of the
  candidate. Pass = rename candidate → REFERENCE, the protocol record inside it. Any miss or exception = candidate
  quarantined (`.rejected-<ms>`), no REFERENCE, exit 2; every attempt recorded (`host-recalibration-<ms>.json`).
  `readReference` refuses a reference without a passing protocol record ("run --calibrate").
  Retry (launcher rule, recorded per attempt): an IDLE miss (a block's or the candidate's bracket) voids the attempt; a new
  attempt follows a quiet wait, ≤ 6 attempts. A spread, held-out, throttle, closure, unreadable-counter or exception miss
  STOPS recalibration until a recorded cause changes: under turbo off it falsifies scientist-12 S1 → MAIN + a scientist
  rule it; never a search for a passing reference.
- R4 Slot replacement (C2 only). Slots, fixed in schedule order before any data: the pinch lock, 3 overhead, 4 control, 30
  planned. The clock, layer, path and endpoint preflights stay as today: structural, credited on their witness even
  under a failed after-check (g4.md "Controls under a failed after-check"), never retried. An attempt = one batch. Class, from the batch record's fields alone, never from a
  measured value (`attemptClass`):
  - `bound`: status `ok`, `count` units present, none refused;
  - `host` (void, replaceable): `after.admitted` false with `after.failed === 'idle'`, `count` units present, none
    refused, GPU + refresh ok, before → after: `throttleCount` equal, `noTurbo` equal;
  - `terminal`: anything else — a refusal in any unit (dominates a host miss), a missing unit, GPU or refresh, a
    calibration miss (under turbo off the calibration varies ≈ 0.1 %: a 5 % miss needs a cause), a throttle rise, a
    reference, closure or mode failure, a before-check that reached the session cap, an unknown status.
  A `host` void → 60 s cooldown, then the same slot again (same order, fresh browser). ≤ 4 attempts per slot including
  the first; a 4th void = terminal `slot <id> void 4 times`. A before-check that waits is no attempt (no observation; it
  waits up to the session cap). Session cap = 7 h monotonic from the lock's first admission, waits included (< quiet-run's
  hard stop, < WHOLE_RUN 8 h) — PENDING the split's block timing. The first bound attempt binds its slot; the 4
  controls and BM6 are read once, after their slots bind. c2Reading receives one record per
  planned slot, in slot order, slot ids checked. Post-close settle (split D2, below): after `browser.close()` the harness waits until no process of its browser tree remains,
  then 2 s more (≤ 30 s, the wait recorded in the batch) before the after-check.
- R5 Journal + checkpoint: every attempt (bound, void, terminal) enters `run.json` → `c2.journal` {session, slot, kind,
  attempt, order, start, end, status, class, reason, before, after (admission incl. telemetry + mode), contention, gpu,
  period, units: [{arm, missed, slots, worst} | {arm, refused}]}; the record is rewritten after EACH attempt before the
  next starts. The reading adds, reported and never graded: voids per slot kind, per last arm of the order, per half;
  bound-first-try vs bound-after-void counts.
- R6 Terminal outcomes + sessions: the runner stops at the first terminal attempt or cap, writes the record, prints `C2
  terminal: <class> — <reason>` and ends: a control that did not fire → exit 3, every other terminal → the C2 claim
  `inconclusive` → exit 2. Classes `host-exhausted` (a slot void 4 times, the session cap, a before-wait reaching it)
  permit a new SESSION: mandatory, the same bytes, reference, seed and schedule from its first slot, ≤ 3 sessions in all.
  An ended session's journal stays archived; its arm values are never read (the runner prints none for a terminal
  session), never pooled. The C2 of record = the first session that completes. Every other terminal class ends C2 until a
  recorded cause changes (Q5). No external kill decides a run.
- R7 `batch()` logs its status on every return path (E6).
- R9 Late main frames (PENDING research): under turbo off at CPU 4×, gl2's clean zoom run in the path preflight refused
  `trace: draw 655 presented before its mark` in 2 of 3 runs (split run; `.scratch/g4c/traceprobe/run-2`, trace kept): main
  frame 923 ran 46.83–66.96 ms (gl2's main frames ≈ 20 ms there), and both reporters of frame sequence 923 (PRESENTED_ALL
  ending 46.15, PARTIAL 46.27) ended before it began. `trace.mjs` presentedDraws' premise ("main frame N's PRESENTED_ALL
  reporter ends at the vsync that shows it") fails for a main frame dispatched after its sequence presented. Same predicate
  as the queue row `The display-period read refused a sound page's trace once` (turbo on, glref + sigma). A refusal ends a
  C2 (R4), so C2 cannot run under turbo off until this is classified: a reporter quirk the extraction resolves (the kept
  trace as its pinned red case, the resolution traced to Chromium's reporter semantics) or a page defect fixed.
- R8 A planted void (`LAYOUT_BUDGET_PLANT=<slot>:<attempt>`, the after-check of that attempt read as `idle` failed) makes
  the run a development run: the claim `inconclusive`, reason `a planted void`, in run.json — as `--no-admission` does.

## Interface (`tools/layout-budget/runner.mjs`, pure; what the blind suite calls)

- `overheadState({ traced: number[], untraced: number[] })` → `{ state: 'ok' | 'exceeded' | 'unread', median: number |
  null, untraced: number | null }` (R1; median of traced[i] − untraced[i]).
- `attemptClass(batch, count)` → `{ cls: 'bound' | 'host' | 'terminal', reason: string }`; `batch` = `{ status: string,
  units: ({ arm, missed, slots, worst } | { arm, refused } | { refused })[], before: Admission | null, after: Admission |
  null }`, `Admission` = `{ admitted, failed, reason, idle, calibration, telemetry: { throttleCount, noTurbo } }` (R4).
- `slotStep(attempts, cls, cap = 4)` → `{ action: 'bind' | 'retry' | 'stop', reason }`; `attempts` = attempts made in
  this slot including this one (R4).
- `sessionEnd(reason)` → `'restart' | 'final'` (R6).
- `recalibrate(deps, options)` → `Promise<{ pass: boolean, stop: boolean, reason: string | null, record }>` (R3; `stop` =
  the miss forbids another attempt); `deps` = `{ now(): number, sleep(ms), idle(): Promise<number>, calibrate(): { median,
  runs }, throttle(): (number | null)[], closure(): object, store: { read(name), write(name, json), rename(from, to),
  remove(name), exists(name) } }`, names `reference`, `candidate`; options `{ settle, gap = 60000, spread = 1.02, tolerance
  = 0.05, idleMin = 0.9 }`.
- `referenceUsable(json)` → `string | null` (null = usable; R3).

## Accept

- A0 a `consultant` on this contract before code; a blind `tester` suite from it (`## Interface`), red on stubs, merged
  beside MAIN's.
- A1 red-first unit suite (`tests/layout-budget-runner.test.ts`, pure functions in `tools/layout-budget/runner.mjs`, fake time +
  injected host): R1 table incl. E3's +1.8 ms @ 30 ms and +2.5 ms @ 60 ms, boundaries, NaN; R4 class table over every
  status form + a property: class invariant under any change of units' missed/slots/worst; reducer: host → bound = one record,
  both attempts journaled; 4 host voids = terminal; refusal + host-after = terminal refusal; GPU, mode, closure = terminal;
  session cap; R3 over an injected clock + fs: pass promotes, spread / idle / throttle / held-out / exception each leave no
  REFERENCE and a quarantined candidate, an unreadable counter refuses, a reference without a protocol record is refused.
- A2 Stryker over `runner.mjs` (+ the R2/R3 host.mjs functions), every survivor ruled by a non-author.
- A3 development run on the panel: `--c2 gl2,sigma --arm gl2 --n 1` with admission, one planted host void (an env seam that
  fails one after-check) replaced and journaled, a planted refusal terminal; run.json present after a mid-run kill.
- A4 `pnpm ci:gate c2r` green; then requalification + three C0s on the merged spike tree, then `--calibrate` (turbo off),
  then the C2 of record.

## Split (after-check cause, `.scratch/g4c/split/plan.md`, rules declared before the run)

Dev C2 on d402a9f, turbo off, frozen services, own systemd scope + 1 Hz cgroup sampler: the run stopped at R9's refusal
after 5 batches (clock, layers, 3 path controls), so no timed block and no last-arm reading (D3 unmeasured). Own-scope CPU
in the after-check's 5 s window 0.5–1.9 % of the machine (median 1.1 %), foreign 4.4–6.6 %, the next before-window's own
share 0.8–1.2 %: a steady own baseline (the private X server, the harness), not a teardown spike. Declared rule: D1 needs
median ≤ 1 % ⇒ D2 → R4's post-close settle. The dev reference under turbo off passed S7 at its second try (the first
missed idle 89.7 %): blocks 452.8 / 452.7 / 453.0 ms, spread 1.0005, held-out −0.02 %.

Disclosure: `.scratch/g4c/traceprobe/run-1` (development, n = 1, admission skipped) printed one block's arm readings; MAIN
read them before R4–R9 froze. No rule here depends on them; the C2 of record runs the frozen schedule from slot 1.

## Limits

- Replacement keeps the admitted-profile distribution only if voids are exogenous; a slow arm that raises post-batch load
  can still select (scientist-12 S2 toy: 0 → −4 pp). R5's diagnostics expose it; unexplained outcome-linked voids ⇒ the
  ruling withholds inference.
- Turbo off is a host-relative stress profile: no phone, turbo-on or cross-host claim.
