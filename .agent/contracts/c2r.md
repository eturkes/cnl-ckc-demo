# c2r — the C2 runner on a shared host (g4d K4 before its first run of record)

Tier `kernel` (a grader change, its own unit, before C2 grades any spike). Binding: scientist-12 (`.scratch/agents/scientist-12.md`
S1–S6, appraisal before the runs) ruled by MAIN below; g4.md E5 + BM6 + `### Results` Recalibration; g4d.md K4/K5 +
`g4d-appraisal.md` Q4/Q5. Instrument = `pnpm layout:budget --c2` + `--calibrate`. Every C2 predicate, K5's statistics and the
fidelity grader (K3) stay as they are; this unit changes WHEN a C2 batch counts, what is recorded, how a run ends and
how the host reference is published — C2 alone (B1–B4 + `--pilot` keep their batching) — plus three shared graders:
BM6's written OR in both callers (R1), the reference every admitted run reads (R3) and the trace extraction every timed
reading uses (R9).

## Gap (evidence)

- E1 C2 did not complete in the recorded attempts here: >= 37 admitted after-checks (3 overheads + 4 controls + 30 planned) + the lock, one void ends the
  reading (`c2.mjs` c2Reading: < 30 whole = no conclusion). Measured after-idle pass 10/11 given a passing before-check
  (recal blocks) → 2.94 % over 37 iid checks; a quiet window needs ≤ 0.60 % misses for 80 % (scientist-12 S3).
- E2 The reference did not settle in six attempts with turbo on: six S7 recalibrations, 3 idle misses + 3 spreads 1.036–1.087 > 1.02; ABBA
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

## Rulings on consultant-20 (MAIN; `.scratch/agents/consultant-20.md`, contract before code)

- K1 fail(high) adopt, narrowed: typed codes + field presence replace message truthiness; finite checks; reference identity
  pinned per session. Calibration on an after-idle miss stays unread (admission's order: reference → closure → idle →
  calibration): the class never rests on it — a void attempt's values are discarded, and the retry's own before-check runs
  the full calibration, where a miss is terminal; an idle miss explains a calibration shift, while mode, closure, per-CPU
  throttle and reference identity, the causes that would not, are read on every after-check.
- K2 pass; `unread` gains a non-finite difference and an untraced median ≤ 0.
- K3 fail(high) adopt: archive any prior reference, stale candidate set aside, per-CPU throttle roster at every bracket,
  held-out >= `gap` after the candidate's write, ±5 % inclusive, promotion by rename, a versioned record, quarantine only
  when a candidate exists, sole idle miss alone retryable (held-out idle included), a non-idle fault outranks a
  simultaneous idle miss, the retry cap across launches. Exclusivity = `--calibrate` takes `host-reference.lock`
  (`wx`; a lock whose pid is gone is set aside, recorded) + every C2 admission compares the reference file's digest with
  the session's. Migration: a protocol-less reference reads `no host reference` for B1–B4, `--pilot` and C2 alike, until
  one `--calibrate` passes on that host.
- K4 fail(high) adopt: a frozen manifest, sessions under one experiment directory, restart only on a typed restartable
  terminal, planned-arm values sealed until a session completes. Each session measures its own lock, controls and
  preflights under the same recipe.
- K5 fail(high) adopt: the session cap counts from session entry, before the lock's admission; `--until <epoch ms>`
  clips it (the launcher passes its wrapper's hard stop less a margin); no attempt starts with < 10 min left.
- K6 fail(high) adopt: atomic checkpoints (temp + rename in the same directory), an initial snapshot, a typed session state.
- K7 fail(high) adopt: the typed Interface below, the truth table and the call sequence written out.
- K8 fail(high) adopt: an of-record C2 needs the reference's mode `1` (turbo off) — `null` is no evidence of off; the mode
  is sampled through each batch (contention ticker) and before/after; the plant is validated before any work and applies
  only to a naturally bound after-check; settle by process inventory.
- K9 fail(high) adopt: overhead slots = one per arm (k), structural preflights credited only on a valid execution, BM6's OR
  + unread handling in both callers, c2.mjs's "no replacement" read as K5's input, never the retry policy before it.

## Rulings on consultant-20 r2 (MAIN; `.scratch/agents/consultant-20-r2.md`, the one re-review round — no further round)

- K1 fail(high) → adopt the honest name + the field-consistency clauses, keep the void rule: a host void is "an after-check
  idle miss, calibration unread" (admission's order), never "a sole host idle cause". It decides retries alone: a void's
  values never enter a reading, and the slot's next attempt runs only after a full passing before-check, so a persistent
  non-load slowdown ends the session there; a transient one coinciding with load is a recorded limitation. Any
  `admitted` contradicting `failed` (admitted with a failure, refused without one) → terminal `record`.
- K2 pass.
- K3 fail(high) → adopt: one byte snapshot per admission, parsed and hashed once, unreadable or malformed bytes → `failed:
  'reference'` at once in every caller (no wait); `host-reference.lock` is held for a whole admitted run (B1–B4,
  `--pilot`, every C2 session) and by `--calibrate` alike, so no calibration runs beside an admitted run;
  `referenceUsable` re-derives spread and drift from the recorded block medians and checks every recorded field against
  the candidate; BASE throttle roster non-empty.
- K4 fail(high) → adopt: the manifest adds the browser version, the GPU renderer string, the network asset's digest and
  the deadline settings; the of-record experiment directory is declared before session 1 (`## Accept` A4) and a second
  one needs a recorded harness defect that voids the first; numeric diagnostics only once a session completes.
- K5 fail(high) → adopt: an attempt starts only with >= its slot's worst case left (units × the unit timeout + 2 min);
  `session-cap-host` only when the cap falls while waiting on a before-check idle miss or a host void's cooldown,
  otherwise `session-cap` (final).
- K6 fail(med) → adopt: each attempt's arm values → an immutable `sealed/<slot>-<attempt>.json` written first, then
  run.json naming it; a reading uses only payloads run.json names.
- K7 fail(med) → adopt: `slot.arms` (the planned order, when the slot has one) checked position by position; a
  non-object unit → `units`; the classifier trusts `code` for GPU, refresh and settle, which `batch()` sets from its own
  checks.
- K8 fail(med) → adopt: `batch()` turns a thrown launch, read or close error into code `error` with its one status line
  (then rethrows outside C2); a plant never reached by the session's end → exit 3 `plant missed`; the settle inventory
  is a labelled proxy.
- K9 fail(med) → adopt: E1/E2 read as "did not complete in the recorded attempts"; every session and every retry starts
  with a full passing before-check, the recorded recovery.
- K10 fail(high) → adopt the shape clauses, keep containment: the repaired chain's top-level stages run in the pinned
  order (`SendBeginMainFrameToCommit`, `Commit`, `EndCommitToActivation`, `Activation`,
  `EndActivateToSubmitCompositorFrame`, `SubmitCompositorFrameToPresentationCompositorFrame`; a subset in that order),
  the last being the submit-to-presentation stage; two same-name events of one phase at one µs on the selected
  reporter's id (the one input whose pairing the array order decides) → refused. Overlapping reporters of one id stay
  paired first in first out (the g4c suite's T1 pins it).
- K11 → the R9b queue row, carrying its counterexamples (a reused sequence's later commit; begin-only containment) and its
  correction: Perfetto's flow edges carry exact row numbers (`export_json.cc` ~1082, ~1120–1124), so C4's flow chain is
  readable.

## Rows

- R1 BM6 = the written OR, ONE `overheadState` for both callers (C2 + the B3 campaign): `exceeded` iff median > 2 ms OR
  median > 0.05 × untraced median (strict); `unread` when either list is empty, the lengths differ, any value or
  difference is non-finite, or the untraced median ≤ 0. Medians = `stats.mjs` `quantile(x, 0.5)` = `sorted[⌈0.5 n⌉ − 1]`.
  Exceeded or unread → every decisive claim of that run `inconclusive: overhead` (the campaign today keeps its claims
  on unread); in C2 a bound overhead slot reading either = terminal `overhead`, never a retry.
- R2 Admission record (every caller): `failed` names the first failing predicate in admission's order — `reference` (absent,
  unusable per R3, non-finite or ≤ 0 median) | `closure` | `unread` (idle or calibration non-finite) | `idle` |
  `calibration` | `null`; `referenceId` = sha256 of the reference file's bytes; telemetry gains `noTurbo` (intel_pstate
  `no_turbo` trimmed, `null` when absent) and `throttle` (per-CPU `core_throttle_count`, `null` per unreadable CPU;
  `throttleCount` stays as the display sum). The closure gains `noTurbo`: a reference taken in one mode refuses
  every batch in the other (`closure`). The contention ticker records each `noTurbo` it reads (`modes`). Every admitted run (B1–B4, `--pilot`, a C2 session)
  holds `host-reference.lock` throughout, as `--calibrate` does; each admission reads the reference bytes once.
  **Amended at c2m** (`.agent/contracts/c2m.md` M6, M8, M10; the text above stays the Linux form). On macOS `failed`
  gains `thermal`, in the order reference → closure → unread (idle, then thermal) → idle → `thermal` → calibration;
  the telemetry carries `platform: 'darwin'`, `ac`, `lowPowerMode`, `thermal` and `throttle: [thermal]`, its Linux-only
  fields `null`; the closure = `{ host, node, workload, platform: 'darwin', ac, lowPowerMode }`; the ticker records
  `modes: null` (it samples no power).
- R3 `--calibrate` = g4.md's Recalibration through `recalibrate(deps, options)` (Interface): lock → set aside a stale
  candidate → archive the reference → settle (`--settle <s>`, default 180) → three idle-bracketed median-of-five blocks
  `gap` apart start-to-start → spread ≤ 1.02 → the candidate block at the fourth start, written → the held-out block
  `gap` after that write, within ±5 % of the candidate → promotion. Every attempt → `host-recalibration-<ms>.json`; exit 0
  pass, 2 any miss. Launch rule, enforced by the CLI from those files: the latest attempt not retryable → refuse until
  `--cause "<text>"` (recorded) names what changed; 6 consecutive retryable misses since the last pass or cause → refuse.
  Under turbo off a non-idle miss falsifies scientist-12 S1 → MAIN + a scientist rule it; never a search for a passing
  reference. `readReference` returns null for a reference `referenceUsable` refuses.
  **Amended at c2m** (M6, M8). `recalibrate` calls the host's optional `premise(base)`: on macOS the BASE must read
  thermal 0 (else `thermal`) and both power fields (else `unread`), neither retryable; a block whose `[thermal]`
  differs from the BASE's misses `throttle`. `referenceUsable` refuses a darwin reference unless its power fields read
  (`inconsistent: power`) and every block, the candidate and the held-out read `throttle: [0]` (`inconsistent:
  thermal`).
- R4 C2 slots, fixed in schedule order before any data: `lock`, `overhead:<arm>:<b>` per arm and batch (T3), `control:1`…`control:4`,
  `planned:1`…`planned:30` (`--n` scales the planned count as today, a development plan). An attempt = one batch (the lock:
  its before-check, lock and after-check). Class = `attemptClass` from the record's typed fields alone, never a measured
  value. `host` → 60 s cooldown → the same slot again (same order, fresh browser); `slotStep` caps a slot at 4 attempts. A
  before-check waits on an idle miss alone (no attempt, no observation) and is terminal at once on any other failed
  predicate. The first bound attempt binds its slot; the controls and BM6 are read once, after their slots bind;
  `c2Reading` receives one record per planned slot, in slot order, slot ids checked. Structural preflights (clock, layers,
  path, endpoint) are never retried: credited on their witness when their batch is `ok` or `host-after` with every
  integrity field intact (g4.md "Controls under a failed after-check"); a before-wait reaching the cap → terminal
  `before-idle-deadline`; any other code → terminal by its class reason; a clean-path refusal or a control that did not fire
  → terminal `control` (exit 3). Session cap = 7 h monotonic from session entry (before the lock's admission), clipped by
  `--until <epoch ms>` and the whole-run watchdog less 10 min; every wait gets the remaining time; no attempt starts with
  less than its slot's worst case left (units × the unit timeout + 2 min): terminal `session-cap-host` when the cap
  falls while waiting on a before-check idle miss or inside a host void's cooldown, else `session-cap` (final).
  Post-close settle: the browser's process tree (pid + start time of every descendant, read off `/proc` before
  `browser.close()`) gone, then 2 s, ≤ 30 s (else code `settle`), the wait recorded — a proxy for split D2's own-scope
  bound, never a causal claim. `c2.mjs`'s `BLOCKS` comment and g4d-appraisal Q4's "no optional replacements" bind K5's
  input — 30 records, none replaced inside the reading; R4's retry acts on a slot before its record exists, and B1–B4 and
  `--pilot` keep their batching.
  **Amended at c2m** (M1 c–e, M7–M9). The before-check waits on idle and thermal alike; its deadline ends
  `before-idle-deadline` | `before-thermal-deadline`, both restartable; a wait cut by the session cap reads
  `session-cap-host` in slots and structural preflights alike. `attemptClass` takes the platform from the slot: on
  darwin `modes` must be `null` and both brackets must read the same non-null `ac` + `lowPowerMode`, else `mode`; an
  after thermal other than the before's → `throttle` and an unread one → `unread`, each terminal and ahead of an after
  idle miss; on Linux a `modes` that is no array → `mode`. The settle reads the process inventory through the host's
  table, one per poll: an unread table keeps every captured process alive (never quiet), an unread inventory or a
  launched browser with no browser process found reads `settle`.
- R5 Journal + checkpoints: `<out>/session-<k>/run.json` written atomically (temp in the same directory + rename) once
  before the first slot (state `running`, the manifest) and after EVERY attempt before the next starts; state `running` |
  `completed` | `terminal` {class reason, exit, restart: boolean, slot}. Journal row per attempt {session, slot, attempt,
  order, start, end, code, status, cls, reason, before, after, modes, contention, settle, gpu, period, units: [{arm,
  refused?}], sealed: <file>}; planned slots' arm values (missed, slots, worst) go to an immutable
  `sealed/<slot>-<attempt>.json`, written before the run.json that names it; `c2Reading` reads only the payloads run.json
  names, once the session completes, and nothing prints them for a terminal session. Diagnostics reported, never graded:
  voids per slot kind, per last arm of the order, per half; bound-first-try vs bound-after-void counts. A session found
  `running` with no live process = incomplete, never restartable.
- R6 Sessions: `--c2 … --out <dir>` = an experiment; session k = the next `session-<k>`. Session 1 freezes
  `manifest.json`: arms, seed, planned orders, plan constants, referenceId + mode, harness digest (`tools/layout-budget.mjs` +
  `tools/layout-budget/*.mjs`, sorted, sha256), the arms' chunk hashes, the browser version, the development flag. Session k > 1 starts only
  when session k − 1 ended `terminal` with `restart: true` and its manifest equals session 1's; k ≤ 3. The runner stops at
  the first terminal attempt or cap, checkpoints, prints `C2 terminal: <reason> — <detail>` and exits 3 for `control`,
  2 for every other terminal. `sessionEnd` names the restartable reasons. The C2 of record = the first completed
  session; a completed session is never followed by another. An of-record session needs the reference's mode `1`; a
  development run (R8, `--no-admission`, `--n`) never enters an experiment that holds a non-development session.
  **Amended at c2m** (M1, M7). A darwin manifest carries `platform: 'darwin'` and `referenceMode: { ac, lowPowerMode }`
  (a Linux manifest keeps its keys), so `sessionOpen` refuses another platform, `--no-admission` included. An
  of-record darwin C2 needs `{ ac: true, lowPowerMode: '0' }`, else it refuses before any slot by name. On both hosts
  the manifest probe refuses a launch failure or a GPU problem by name before any session directory (exit 3).
- R7 `batch()` returns a typed `code` beside its display status — `ok` | `host-before` | `host-after` | `gpu-before` |
  `gpu-after` | `refresh` | `settle` | `error` (`untimed` + `skipped` outside C2) — and logs exactly one status line on
  every return path; a non-finite period is `refresh`; a thrown launch, read or close error records code `error` with
  its status line and checkpoint, then rethrows outside C2.
- R8 `LAYOUT_BUDGET_PLANT=<slot>:<attempt>[:refused]` (e.g. `planned:3:1`, `planned:5:1:refused`), parsed before any work
  (malformed → exit 3): the run is a development run (claim `inconclusive`, reason `a planted void`). At that attempt, a
  naturally `bound` record is graded with its after-check read `{admitted: false, failed: 'idle'}` (the real one kept as
  `afterReal`, `planted: true`), or with `:refused` its first unit replaced by `{ arm, refused: 'planted' }`; any other
  natural class stands and the run exits 3 `plant missed`.
- R9 Late main frames (researcher-10, `.scratch/agents/researcher-10.md` C1–C6; MAIN rematched the trace and two source
  lines). Mechanism: a `PipelineReporter`'s root begins at `args_.frame_time` while its first stage
  `BeginImplFrameToSendBeginMainFrame` begins at the controller's `Now()` (`compositor_frame_reporter.cc` @153.0.8010.12
  ~1631–1635: `TRACE_EVENT_BEGIN(kTraceCategory, "PipelineReporter", trace_track, args_.frame_time,`;
  `compositor_frame_reporting_controller.cc` ~165: `StartStage(StageType::kBeginImplFrameToSendBeginMainFrame,
  begin_time);`). When that stage begins first, the JSON export's timestamp-sorted stack swaps the two end names: the
  reporter "ends" at the first stage's end and the first stage "ends" at the presentation (kept trace, async id `0x1`:
  stage 38.427, reporter 38.707–46.150, stages 46.150 → 88.682, the first stage's end 88.682 =
  `Display::FrameDisplayed` 88.682). Draw 655 presents at 88.682 ms, after its mark (65.091). A reporter quirk; the page is
  sound. The swap is name-blind: whichever stage is still open as the root begins trades ends with it — the second stage
  `SendBeginMainFrameToCommit` as well (`## A3`: four reporters in three kept traces, each repaired end equal to viz's
  `Display::FrameDisplayed`).
  - R9a repair, in the reporter slices: on one pid + async id, events of category
    `cc,benchmark,disabled-by-default-devtools.timeline.frame` paired per id + name as `asyncSlices` pairs (timestamp
    order, an end before a begin at one µs, first in first out). A reporter is INVERTED when any slice on its id begins at
    or before it and ends strictly after it — order-free, so
    a permutation of the event array changes nothing; a single-stage reporter whose two ends share one µs is not inverted
    (the swap moved no time). The repair needs the whole witnessed shape: exactly one such enclosing slice, a pipeline stage
    (`BeginImplFrameToSendBeginMainFrame` or one of the pinned order); the reporter's
    end shares its µs with a stage begin on that id; from there the top-level stages chain, each beginning where the
    previous ended, in the pinned order (K10 r2) after the enclosing stage's own place, the last the submit-to-presentation
    stage; the enclosing stage's end
    equals the last stage's end; no other `PipelineReporter` event of that id lies
    between. Then the reporter ends at the enclosing stage's end. When the draw's selected reporter (its sequence's one
    `STATE_PRESENTED_ALL`) is inverted and misses a clause → `TraceError: frame <N> reporter inverted without its stage
    chain`; other reporters are never refused for it. Two same-name events of one phase at one µs on the selected
    reporter's id → `TraceError: frame <N> reporter pairing is ambiguous`.
  - R9b lineage → queue row `presentedDraws never proves that the presented reporter carries its draw's main frame`
    (MAIN ruling, below), not this unit.
  - R9c `periodOf` keeps its trace when the read refuses (queue row `The display-period read refused a sound page's trace
    once`).
  - Census (MAIN's prototype of R9a + a commit-after-mark stage check, `.scratch/g4c/r9/proto2.mjs` → `census2.jsonl`):
    139 kept traces (every `trace-*.json` under `.scratch/g4c`: the 12-02 pilot, the dev B2 runs, the traceprobe pans +
    zooms of gl2, sigma and gl2sheet), 37,042 draws: 37,041 unchanged, draw 655 repaired (88.682 ms), 0 times moved, 0
    newly refused; 2 inverted reporters, run-2's 923 ALL + PARTIAL, both repaired (a begin-order reading, `proto.mjs`,
    also flagged 3 single-stage `STATE_DROPPED` reporters whose two ends share a µs).
  - Ruling on researcher-10 C4 (MAIN): R9 repairs the witnessed inversion alone. C4's lineage proof — the BMF → commit flow
    chain, or its cheaper form, a `Commit` stage after the mark inside the presented reporter — closes C1's unobserved risk
    (an impl-only reporter classed ALL) and refused none of 37,042 draws, but every synthetic trace of the g4c blind suite
    (`tests/support/layout-budget-traces.ts` `reporter`) and its real fixture `trace-200-trimmed.json` carry no stage
    events, so it would rewrite that suite's inputs; it lands as its own grader unit from the queue row, its acceptance
    check written there. Red: the kept trace's reduced fixture refuses on `71b1efb`'s extractor.

## Interface (`tools/layout-budget/runner.mjs`, pure; the blind suite's source)

Types: `Admission` = `{ admitted: boolean, failed: 'reference' | 'closure' | 'unread' | 'idle' | 'calibration' | null,
reason: string | null, idle: number | null, calibration: number | null, reference: number | null, referenceId: string |
null, telemetry: { noTurbo: string | null, throttle: (number | null)[] } }` (other telemetry fields allowed). `Attempt` =
`{ code: string, units: object[], before: Admission | null, after: Admission | null, modes: (string | null)[] }`. A unit is
refused iff it has an own property `refused` (any value); otherwise its payload is opaque.

- `overheadState({ traced, untraced })` → `{ state: 'ok' | 'exceeded' | 'unread', median, untraced }` (R1); median =
  `quantile(traced[i] − untraced[i], 0.5)`, untraced = `quantile(untraced, 0.5)`; both `null` when unread.
- `attemptClass(attempt, slot)` → `{ cls: 'bound' | 'host' | 'terminal', reason: string | null }`; `slot` = `{ count:
  positive integer, referenceId: string, arms?: string[] }` (`arms` = the planned arm per position, where the slot has an
  order). First match wins:
  1. `code` outside `ok host-before host-after gpu-before gpu-after refresh settle error` → terminal `status`.
  2. Any unit that is a non-null object holding `refused` → terminal `refused` (dominates every host miss).
  3. `gpu-before` | `gpu-after` → `gpu`; `refresh` → `refresh`; `settle` → `settle`; `error` → `error` (terminal).
  4. `host-before`: `before.failed === 'idle'` → terminal `before-idle-deadline`; else terminal `before.failed` (`record`
     when `before` is null or `failed` null).
  5. (`ok` | `host-after`) `before` null or not admitted, or `after` null, or either admission's `admitted` contradicting
     its `failed` (admitted with a failure, refused with `failed` null) → terminal `record`.
  6. `units.length !== slot.count`, a unit that is not a non-null object, or (with `slot.arms`) a unit whose `arm` ≠
     `slot.arms[i]` → terminal `units`.
  7. `before.referenceId` or `after.referenceId` ≠ `slot.referenceId`, or `after.failed === 'reference'` → terminal
     `reference`; `after.failed === 'closure'` → `closure`.
  8. `modes` empty, or any of `modes`, `after.telemetry.noTurbo` ≠ `before.telemetry.noTurbo` → terminal `mode`.
  9. Throttle arrays of unequal length, empty, or holding a value that is not a non-negative integer → terminal `unread`;
     any element changed before → after → terminal `throttle`.
  10. `ok`: `after.admitted` → `bound` (reason `null`); else terminal `record`.
  11. `host-after`: `after.admitted` → terminal `record`; `after.failed === 'idle'` → `host` (reason `idle`); else
      terminal `after.failed` (`record` when null).
- `slotStep(attempt, { cls, reason }, cap = 4)` → `{ action: 'bind' | 'retry' | 'stop', reason }`; `attempt` = 1-based count
  of this slot's attempts including this one; a non-integer or < 1 `attempt` or `cap`, or an unknown `cls`, throws
  `TypeError`. `bound` → bind (reason `null`, even at the cap); `host` with attempt < cap → retry (`idle`); `host` at or past
  cap → stop `slot-void-cap`; `terminal` → stop with its reason.
- `sessionEnd(reason, session, maxSessions = 3)` → `'restart' | 'final'`: restart iff reason ∈ `slot-void-cap`,
  `before-idle-deadline`, `session-cap-host` AND `session` is an integer with 1 ≤ session < maxSessions.
- `recalibrate(deps, options)` → `Promise<{ pass: boolean, canRetry: boolean, reason: string | null, record }>` (R3).
  `deps`: `now()` monotonic ms; `wall()` ISO string; `sleep(ms)` → Promise; `idle()` → Promise<number> (one 5 s share);
  `calibrate()` → `{ median, runs }` (sync); `throttle()` → `(number | null)[]`; `closure()` → JSON-able object; `store` =
  `{ exists(name), read(name) → unknown, write(name, value), rename(from, to) }` over names `reference`, `candidate` and
  the set-aside names `reference.archived-<ms>`, `candidate.stale-<ms>`, `candidate.rejected-<ms>` (`<ms>` =
  `now()` at the move, integer). `options` (ms throughout) = `{ settle, gap = 60000, spread = 1.02, tolerance = 0.05,
  idleMin = 0.9 }`; `settle` required; a non-finite or out-of-domain option (settle, gap >= 0; spread > 1; 0 < tolerance < 1;
  0 < idleMin ≤ 1) throws before any dep is called. Sequence: (1) `candidate` exists → renamed `candidate.stale-<ms>`;
  (2) `reference` exists → renamed `reference.archived-<ms>`; (3) `sleep(settle)`; (4) a BASE snapshot `{ closure(),
  throttle() }`; (5) blocks 1–3, block b starting at `t1 + (b − 1) × gap` (t1 = `now()` after the base snapshot), the
  candidate block at `t1 + 3 × gap`, the held-out block at `tc + gap` (tc = `now()` after the candidate's write); a block
  sleeps until its start, then `idle()`, `calibrate()`, `idle()`, then a snapshot; (6) after each block, first match wins:
  a dep throws → `exception: <message>`; the snapshot's closure ≠ BASE → `closure`; a throttle element not a
  non-negative integer or the roster's length changed → `unread`; any element ≠ BASE → `throttle`; median non-finite or
  ≤ 0 → `calibration`; an idle value non-finite → `unread`; an idle value < idleMin → `idle`; (7) after block 3: max / min
  of the three medians > spread → `spread`; (8) the candidate block passing (6) → `write('candidate', { median, runs,
  closure, at: wall() })`; (9) the held-out block passing (6), |held-out / candidate − 1| ≤ tolerance (inclusive) else
  `held-out`; (10) `write('candidate', { …candidate, version: 1, protocol: record })`, `rename('candidate',
  'reference')` → pass. Any miss stops at once; a candidate that exists → `candidate.rejected-<ms>`; no `reference` is left.
  `canRetry` = (reason === `idle`). `record` = `{ version: 1, options, archived, stale, blocks: [{ start, idle: [before,
  after], median, runs, closure, throttle }] (3, then the candidate and held-out blocks as `candidate` + `heldOut`), spread,
  drift, verdict: 'pass' | 'fail', reason, canRetry }`.
- `referenceUsable(value)` → `string | null` (null = usable; R3): an object with `version` 1, finite `median` > 0, `runs`
  five finite positives, a `closure` object, `protocol.verdict === 'pass'`, `protocol.blocks` three, `protocol.candidate.median
  === median`, `|protocol.drift| ≤ protocol.options.tolerance`, each re-derived: `median` = the middle of the sorted `runs`; max / min of
  the three block medians ≤ `protocol.options.spread`; `protocol.heldOut.median / median − 1` = `protocol.drift` within
  that tolerance; `closure` deep-equal to `protocol.candidate.closure`. Reasons: `absent` (null/undefined), `legacy` (no
  `protocol`), `malformed: <field>`, `failed`, `inconsistent: <field>`.
- `atomicWrite(fs, path, text)`: `fs.writeFileSync(<path>.tmp-<pid>-<n>, text)` then `fs.renameSync` onto `path`; a throw before
  the rename leaves `path` as it was.
- R9 (`tools/layout-budget/trace.mjs` `presentedDraws(events)`): R9a's shapes and refusal, over synthetic JSON
  events (`ph` `b`/`e` async with `id2.local`, `X` for `ProxyMain::BeginMainFrame` with `args.begin_frame_id`, `R`/`I` marks
  `budget:draw:<seq>:<gen>`).

## Accept

- A0 consultant-20 on the contract before code (K1–K9, ruled above) + one re-review round of this text against K1–K9 + R9 (K10–K11) alone;
  then a blind `tester` suite from `## Interface`, red on stubs, merged beside MAIN's.
- A1 MAIN's red-first suites: `tests/layout-budget-runner.test.ts` (runner.mjs: R1 table incl. E3's +1.8 ms @ 30 ms and +2.5
  ms @ 60 ms, both boundaries, NaN, Infinity, ≤ 0 untraced; the attemptClass table, one case per numbered clause and each
  precedence pair; a property: the class is invariant under any change of a unit's opaque payload; slotStep + sessionEnd
  tables; recalibrate over a fake clock + store: pass promotes; each miss of (6)–(9) leaves no reference and a rejected
  candidate only where one existed; an archived prior reference and a set-aside stale candidate; idle alone retryable;
  referenceUsable's reasons; atomicWrite's cut before rename); `tests/layout-budget-trace.test.ts` (R9: the kept trace's
  reduced fixture red → green, draw 655 at its presentation; the clean trace's reduced fixture unchanged; a property:
  inverting a well-nested reporter, then extracting, gives the well-nested times, under any permutation; each R9a clause
  missing → refused on the selected reporter, never on a sibling; the single-stage same-µs case unchanged); host.mjs's `noTurbo`, per-CPU throttle, `referenceId` and finite checks on a fake `/sys`.
- A2 Stryker over `runner.mjs` and R9's `trace.mjs` functions, every survivor ruled by a non-author.
- A3 development run on the panel: `--c2 gl2,sigma --arm gl2 --n 1` with admission into a fresh experiment, one planted host
  void replaced and journaled, a planted refusal terminal, the run killed after its first checkpoint → run.json parses with
  every committed attempt; a second session refused.
- A4 `pnpm ci:gate c2r` green; merged into the spike tree; requalification (canvas, glref, glsheet) + three C0s on its bytes;
  `--calibrate` under turbo off; the C2 of record (`QUIET_CAP=30000`, `--until` = the wrapper's hard stop − 10 min).
  Met on the MacBook Air M3 (user ruling 12-17; unit c2m re-cut its host rows: AC power and low-power mode off in the
  closure where the panel locked turbo off, `mac-run.sh` where `quiet-run.sh` set `QUIET_CAP`): `ci:gate c2r` run 49550525414
  and `c2r2` run 49556930300 green; the spike tree `8bd6097` holds every c2r commit; c2m M12 step 8 = the requalification
  and the three C0s of record on its bytes; step 9 = `--calibrate` (225.2 ms) and the C2 of record, completed 30/30 with
  `--until` = its start + 6 h 50 min (`.agent/contracts/g4d.md` `## Spike state`).

## Split (after-check cause, `.scratch/g4c/split/plan.md`, rules declared before the run)

Dev C2 on d402a9f, turbo off, frozen services, own systemd scope + 1 Hz cgroup sampler: the run stopped at R9's refusal
after 5 batches (clock, layers, 3 path controls), so no timed block and no last-arm reading (D3 unmeasured). Own-scope CPU
in the after-check's 5 s window 0.5–1.9 % of the machine (median 1.1 %), foreign 4.4–6.6 %, the next before-window's own
share 0.8–1.2 %: a steady own baseline (the private X server, the harness), not a teardown spike. Declared rule: D1 needs
median ≤ 1 % → D2 → R4's post-close settle. The dev reference under turbo off passed S7 at its second try (the first
missed idle 89.7 %): blocks 452.8 / 452.7 / 453.0 ms, spread 1.0005, held-out −0.02 %.

Disclosure: `.scratch/g4c/traceprobe/run-1` (development, n = 1, admission skipped) printed one block's arm readings; MAIN
read them before R4–R9 froze. No rule here depends on them; the C2 of record runs the frozen schedule from slot 1.

## Limits

- Replacement keeps the admitted-profile distribution only if voids are exogenous; a slow arm that raises post-batch load
  can still select (scientist-12 S2 toy: 0 → −4 pp). R5's diagnostics expose it; unexplained outcome-linked voids → the
  ruling withholds inference.
- Turbo off is a host-relative stress profile: no phone, turbo-on or cross-host claim.
- Before `d9e73ce` an inverted reporter could read early with no refusal (`## A3`: zoom draw 794, 12.507 ms): a timed
  record whose traces were not kept cannot be re-read under the repair, so no earlier timed figure carries over to C2.

## Rulings on tester-17 (MAIN; `.scratch/agents/tester-17.md`, blind suites `wt/tester-17` `aaefb23`)

13 of 229 blind runner cases failed on MAIN's implementation; the trace suite passed whole. Each ruled against this contract:

- T2's eight pair cases (3/4/5 over 6, 6 over 7–11) = a harness defect: the pair matrix is built once, and `units()` handed
  every input the same list, which row 2's change edited in place, so every later row-6 input carried a refusal. MAIN's
  fix: `units()` copies its list; every expectation stays.
- T5 "unordered closure keys" = an implementation defect: `≠` between closures is deep inequality (`referenceUsable`
  reads "deep-equal"), and `recalibrate` compared JSON text, key order included → `canonical` (keys sorted) in
  `recalibrate`, `referenceUsable`, admission and `sessionOpen`.
- T6 "empty protocol" = adopted reading: a verdict the protocol never wrote is `malformed: protocol.verdict`; a written
  `fail` is `failed`.
- T6 "candidate runs differ" and "reported safe spread" = implementation defects against consultant-20 r2 K3 ("checks
  every recorded field against the candidate", "re-derives spread"): the published `runs` must equal the candidate's,
  and the recorded `spread` must equal the re-derived one. MAIN's own case that kept a reordered list usable had the wrong
  expectation and now reads `inconsistent: candidate`.

## Stryker (A2)

Every mutant left alive is ruled by a non-author: consultant-21 on `runner.mjs`, consultant-22 (two rounds) on R9's lines of
`trace.mjs`; counts and the per-survivor table in `.agent/contracts/mnt5-stryker.md` `## c2r`. Three defects came out of
it, each fixed with its case red first: a held-out idle miss whose candidate could not be set aside read retryable; R9a
accepted coextensive or crossing stages beside one chosen chain; and it read only paired reporter slices, so an unpaired
reporter event inside the repaired span went unseen. The repair now requires the whole top-level chain and reads the id's
raw reporter events.

## Red witnesses

- runner suite red: 89 of 98 on throwing stubs of every `runner.mjs` export (the stub module written over
  `tools/layout-budget/runner.mjs`, then `pnpm exec vitest run tests/layout-budget-runner.test.ts`); the 9 green are
  R3's option-domain cases, which pass vacuously on a throwing stub — their credit is Stryker's (A2).
- trace suite red: 11 of 15 on `9b4c938`'s extractor (`git show 9b4c938:tools/layout-budget/trace.mjs >
  tools/layout-budget/trace.mjs && pnpm exec vitest run tests/layout-budget-trace.test.ts`).
- host suite red: 19 of 19 on `9b4c938`'s `tools/layout-budget/host.mjs`, with throwing stubs for the exports it lacked
  (`acquireLock`, `fileStore`, `loadReference`; `calibrationLaunch` in `runner.mjs`); its 7 admission cases timed out
  against the old admission, which reads the real host, and failed by assertion with `admission` stubbed as well.
- blind suites red (tester-17, `aaefb23` on `wt/tester-17`): runner 229 of 229 on a throwing stub; trace 19 of 21 on
  `9b4c938`'s extractor, the 2 green pinning the well-nested and the equal-end single-stage reporter — their credit is
  Stryker's (A2).
- A2 reds: the R030 case on the runner before its fix (`canRetry` true); the trace cases "any other reporter event …
  paired or not", "a second top-level stage spanning a chain stage" and "a stage crossing two chain stages" on the
  extractor before the full-chain repair (3 of 12 in that block).
- Byte batch reds (T1–T6): `git show wip/c2r5-red:tools/layout-budget/runner.mjs > tools/layout-budget/runner.mjs &&
  pnpm exec vitest run tests/layout-budget-runner.test.ts -t 'c2r T'` → 24 of 25 red on its present-but-wrong stubs
  (`overheadStep` = the asymmetric path, `parsePlant` without batch slots, `controlsLine` = the bare clause,
  `overheadSlots` + `overheadPooled` throwing; `wip/c2r5-red` `f8528e5` holds the final cases beside them). T4 is green at
  base: `sessionOpen` already refuses every state but `terminal` by name, and T4 pins the `diagnostic` one. The message
  cases T2/T3 came after, from Stryker's survivors (`mnt5-stryker.md` `## c2r`). The harness wiring (`overheadPairs`
  through `overheadStep`, the batch slots, `--overhead-only`, the keep-traces refusal, the summary clause) has no suite:
  the panel's development legs run it before the C2 of record.

## A3

The A3 smoke (`--c2 gl2,sigma,gl2sheet --arm gl2 --n 2 --no-admission` on the panel, spike tree at `d4a7e91` merged)
ended `C2 terminal: error — presentations out of order at draw 2 (slot path:gl2sheet; final)`: `periodOf`'s read of
the gl2sheet batch refused, and R9c kept its trace. Draw 2's reporter (frame 9) began 0.148 ms after
`SendBeginMainFrameToCommit`, so the export swapped their ends: the reporter "ended" 0.263 ms after it began, before
draw 1's presentation. R9a now repairs any one open pipeline stage (R9a above).

- Census over the 139 kept traces plus the smoke's (120,305 reporters, `.scratch/g4c/c2r/a3/census-any.mjs`): 7 enclosed
  — the first stage 2 (run-2's 923 ALL + PARTIAL), the second stage 4 (zoom 1082, split 899 ALL, the smoke's 9 on the
  renderer and the browser), the submit stage with its first sub-stage open 1 (split 899 PARTIAL, never selected; two
  enclosing slices → unrepairable). Every repaired second-stage end equals a `Display::FrameDisplayed` of its trace:
  16.671 ms (zoom 1082), 33.317 ms (split 899), 33.324 ms (smoke 9).
- Differential `d4a7e91` → the repair over the 140 traces (37,104 draws): 1 moved — `dev/pilot15` zoom draw 794,
  +12.507 ms to its frame display, read 1.497 ms after its mark before without a refusal; 2 refusals now read
  (`dev/seg-b2-2` draw 779 at its frame display, the smoke's period trace); 0 newly refused.
- T016 (consultant-22 r1, specified) read an unrelated slice enclosing a reporter as no inversion; the swap is
  name-blind, so that reading took the other slice's end. Re-ruled (MAIN, pin-edit ruling): an enclosing slice that is
  no pipeline stage refuses. Its original form fires on the repair: `frame 42 reporter inverted without its stage chain`.
- `awaitAdmission` waited on an idle miss alone in every caller; R4 binds C2 slots, so B1–B4 and `--pilot` keep waiting
  on every miss (`idleOnly`, set by a C2 batch).
- Reds: `git show d4a7e91:tools/layout-budget/trace.mjs > tools/layout-budget/trace.mjs && pnpm exec vitest run
  tests/layout-budget-trace.test.ts -t "R9a any open stage"` → 5 of 5 red (the two-slice case re-timed so its apparent
  end follows the mark, then red by assertion); `git show d4a7e91:tools/layout-budget/host.mjs >
  tools/layout-budget/host.mjs && pnpm exec vitest run tests/layout-budget-host.test.ts -t "awaitAdmission scope"` → 1 of
  4 red (the B1–B4 wait); the other three pin C2's wait, credited by Stryker.
- `tests/layout-budget-host-default.test.ts` (consultant-23 R2, specified): `awaitAdmission`'s default check against an
  in-memory host (reference bytes, two `/proc/stat` snapshots, a two-CPU `/sys`) on a fake clock.
  host default suite red: 1 of 1 with the default planted `() => undefined` (`TypeError: Cannot read properties of
  undefined (reading 'admitted')`).
- Stryker: `reporterEnd` 118 killed, 8 survived — 7 are V004–V007, V009, V013, V014 at their new lines, 1 new
  (`enclosing.length > 1` → `false`); `awaitAdmission` 18 killed, 3 timeouts, 1 uncovered (the default `check`) → consultant-23 R2 + R5
  specified → the two cases above and "stops at the deadline itself" → 19 killed, 3 timeouts. Rulings in
  `.agent/contracts/mnt5-stryker.md` `## c2r` (W001 open, as the mixed-category rows).

A3 legs (`.scratch/g4c/c2r/a3/a3-legs.sh` under `QUIET_NOTURBO=1 QUIET_CAP=9000 quiet-run.sh`, spike tree at `d9e73ce` merged,
development runs; logs `legs.log`):

- `--calibrate --settle 180` → reference 453.3 ms (block medians 453.0–453.3, spread 1.0005, held-out −0.03 %), exit 0.
- Planted void (`LAYOUT_BUDGET_PLANT=lock:1`, `--c2 gl2,sigma --arm gl2 --n 1`, admitted): lock #1 journaled
  `inconclusive: host after (a planted void)`, lock #2 bound. The session then ended `C2 terminal: overhead` (final):
  sigma's one pair read +5.40 ms on 25.3 ms untraced.
- Planted refusal (`overhead:gl2:1:refused`) → `C2 terminal: refused` at overhead:gl2 #1 (final), exit 2.
- Killed run: the runner killed `-9` after the lock's checkpoint → run.json parses (state `running`, 1 slot), no
  browser process left; the relaunch on that `--out` → exit 3 `session 1 was left running with no live process:
  incomplete, never restartable`. Accept A3 holds.
- 10-pair leg (`--c2 gl2,sigma,gl2sheet --arm gl2 --n 10 --keep-traces`, admitted): the clock, layer and three path
  preflights fired; control:1 bound, control:2 never did, so the four-block control was never read; overheads at
  10 pairs `ok` — gl2 −2.30 ms on 16.8, sigma +0.70 on 22.9 (bar 1.145), gl2sheet −1.10 on 17.5; then
  `C2 terminal: slot-void-cap` at control:2 (restartable): 7 of 12 after-checks void (overhead:gl2 1, control:1 2,
  control:2 4), void after-idle 57.7–89.7 %, bound 93–97 %, against E1's 10 of 11 passing with turbo on.
- Traces: the 10-pair leg's 23 kept traces hold no enclosed reporter (census positive control: 2 in the smoke's period
  trace); the differential over them reads 6,836 draws, 0 moved, 0 refused. The `--n 2` smoke's 26 kept traces: 2
  first-stage reporters repaired, 0 refused.
- The `--n 2` smoke ran with turbo on (its `modes` read `0`) and without admission: its pairs and traces are another
  epoch, never pooled with turbo-off readings.
- scientist-13 (`.scratch/agents/scientist-13.md`) on two risks before the C2 of record. BM6: the one admitted 10-pair
  batch per arm, redrawn iid as a plug-in (not a false-alarm rate), re-reads sigma `exceeded` 17.07 % at 10 pairs, 5.73 %
  at 50, 1.68 % at 100 (gl2, gl2sheet 0.64 % at 10), and `exceeded` is final; the traced side alone carries the trace
  start, a clock mark, a 300 ms wait and the trace flush (`overheadPairs`), so pairs compare two paths, and traced-first
  differences read lower on all three arms. Voids: 38 host-sensitive slots (lock, 3 overheads, 4 controls, 30 planned); at
  7 of 12 lost the plug-in first-session completion under the four-attempt cap is 0.93 %.
- Ambient probe (no browser, under the wrapper, turbo off, 30 min, `.scratch/g4c/c2r/ambient/`): 126 of 359 5 s windows
  read < 90 % idle (median 92.0 %); a miss 60 s later follows 44 % of misses and 30 % of passes. The desktop browsers
  outside the run hold the largest share in miss windows (6.8 % + 3.1 % of the machine, against 1.3 % + 1.1 % in passing
  windows). The probe bounds ambient load alone; the run's own share rests on `## Split` (median 1.1 %).

## Rulings on scientist-13 (MAIN; `.scratch/agents/scientist-13.md`, advisor-reviewed) — open work before the C2 of record

- R3 adopt: every C2 session runs `--keep-traces`; the manifest binds the setting (a byte change), so no restart session
  drops it. The flag keeps the B2 pan traces with their ownership sidecars (plus a refused period's trace), not every
  capture; it never makes a run development.
- R1 adopt, in order. (1) The overhead path is asymmetric: the traced side alone carries `Tracing.start`, a clock mark
  before, a 300 ms wait and a clock mark after, then the trace flush (`overheadPairs`); both sides get the same bracket
  and the same settle after each measurement, in both callers (C2 and the B3 campaign). (2) Development diagnostics per
  arm before the pair count is fixed: a sham A/A (tracing off on both sides) and a +2.5 ms plant in the traced side's
  draw callback (`__budgetDrawBusy`), which must read `exceeded`. (3) Then C2 alone reads BM6 over B batches of 10
  pairs per arm, each batch its own admitted slot in balanced arm order, values sealed until every overhead batch binds,
  `overheadState` once over each arm's concatenated pairs; B from the sham's null spread (scientist-13's planning
  figure: 10 batches, a ~5 % three-arm false stop under its sharp-null scenario). `overheadState`, its OR and B3's ten
  pairs stay. A grader change inside c2r: R1 + R4 + g4.md BM6 amended for C2, a `Decisions` pin-edit entry, red-first
  cases (partial, duplicate and misordered batches; both threshold arms).
- R2: the ambient probe (`## A3`) explains the voids without an own-load term (ambient 35 % of windows against 7 of 19
  natural after-checks), so the 18-pair browser split is dropped. The quiet setting is the user's call, asked and still
  open: which of the two desktop browsers outside the run the wrapper freezes, if any, and when turbo-off blocks may
  run. Under the chosen setting the 30-min probe runs again (`.scratch/g4c/c2r/ambient/ambient.mjs`); cap 4 stays when
  the miss rate 60–90 s after a pass is under ~0.2 with no clustering (the bound recomputed for the final slot count),
  else cap 8 lands prospectively in the byte batch.
- The run summary prints "controls fired" from `controlFailed` alone, so a session that stopped before its four-block
  control reads it too (the 10-pair leg; `f7120c1`'s body repeats it) → fixed red-first in the byte batch, naming the
  controls that ran.
- Byte rule: every harness change above lands in one commit before the requalification (canvas, glref, glsheet) and the
  three C0s.

## Byte batch (rows T1–T7; MAIN, from the rulings above) — one harness commit before the requalification

- T1 Symmetric bracket (`overheadStep`, `tools/layout-budget/runner.mjs`, both callers through `overheadPairs`): every
  measurement = clock mark → measure → 300 ms hold → clock mark, then the flush (traced side alone: the bracket runs inside
  `Tracing.start` … `Tracing.end` + its data), then `OVERHEAD_SETTLE` = 500 ms on both sides, then the full view's
  reset. The traced side's only extra = the trace itself + its flush.
- T2 `--overhead real | sham | plant` (default `real`; `sham` + `plant` = development): `sham` = both sides untraced,
  each through T1's bracket; `plant` = `sham` + 2.5 ms busy in every draw callback of the T side's measurement
  (`__budgetDrawBusy`), witnessed per T measurement by an `__budgetBusyApplied` span >= 2.5 ms, else a refusal `plant:
  never landed`. The T side alternates first/second as today.
- T3 C2 BM6 over B batches: overhead slots `overhead:<arm>:<b>`, b = 1…B (`PLAN.overheadBatches`; `--overhead-batches`
  = development), round b = the arms rotated left by b − 1 (`overheadSlots`), each slot one batch of `overheadPairs`
  pairs, its unit sealed (R5). Once every overhead slot binds, `overheadPooled` reads the bound payloads in journal order:
  ids ≠ the schedule (a batch missing, one twice, out of order) → every arm `unread`; a payload not holding exactly one
  unit with `selection.traced` + `.untraced` of the batch's pair count → its arm `unread`; else each arm's pairs
  concatenated in batch order → `overheadState` once. Any arm not `ok` → terminal `overhead` (final). B3's campaign keeps
  its one batch of 10. The manifest binds B, the pair count and the mode.
- T4 `--overhead-only` (development): the session ends after T3's reading, state `diagnostic`, each arm's reading in
  run.json; `sessionOpen` refuses every later session (`reads diagnostic`); exit 0.
- T5 `--keep-traces`: the manifest records `keepTraces`; an of-record C2 without it refuses before any slot.
- T6 Summary (`controlsLine`): `controls DID NOT ALL FIRE` when one did not fire; else `controls fired: <names>` and,
  for a C2 session, `; not run: <names>` — its controls (clock, layers, `path:<arm>`, the four-block `control C2`,
  `endpoint:<arm>`) never credited; elsewhere the names are the control claims recorded.
- T8 B rule, declared before the sham runs: per arm, the sham's pooled pairs (>= 2 batches) are the null; a bootstrap
  (10,000 draws of n = 10 B pairs with replacement, seed 20261217) reads each arm's chance of `exceeded`, the three-arm
  false stop = 1 − Π(1 − p); B = the smallest of 3, 5, 10, 15, 20 whose false stop ≤ 5 %, none → no C2 of record until MAIN
  and a `scientist` rule. The plant must read `exceeded` on its own pooled pairs per arm, and its bootstrap at the chosen B
  at least 95 %; else the proxy cannot see 2.5 ms and the same ruling applies. A planning figure, not an error-rate guarantee.
- T7 Slot cap: 4 stays unless the re-probe under the user's quiet setting reads the miss rate 60–90 s after a pass >= ~0.2 or
  clustered; then 8, in this batch.

## T8b — the Mac's B rule (MAIN + scientist-17, declared before `t8-sham-10` is read)

- T8 fired on the Mac (spike tree `2a49c2f`, c2i's bytes; sham + plant of 2 ten-pair batches an arm, records
  `.scratch/g4c/c2m/g8/t8-{sham,plant}/`): no B — three-arm false stop .784–.785 at B 3–5, .757–.777 at B 10–20
  (`.scratch/g4c/c2r/bm6/b-from-sham.mjs`), plant power >= .982. Cause (scientist-17 S1): the plug-in bootstrap of 20 pairs
  inherits their sample median; with 9 / 10 / 10 of 20 differences strictly above b (.815 / .950 / .790 ms), sigma's and
  gl2sheet's stops tend to .5 as n grows and gl2's to 0 (r2: 9 of 20 leaves its lower median below b), at every B. The sham's 95.86 % median intervals [−2.3, 4.2], [−1.7, 4.0], [−1.2, 1.9] ms
  hold both 0 and b: no evidence of an A/A offset. T8 errs against its intent → T8b replaces it on the Mac, a grader
  change under the pin-edit ruling (`.agent/spec.md` `Decisions`).
- Retired before T8b was drafted: MAIN's recentred figures (B 30 at 3.9 % on sham + real pairs, B 10 at 3.8 % on the sham
  alone) centred on the midpoint, not R1's lower nearest-rank median, and mixed traced pairs into the null (S3); they
  set nothing below.
- T8b (scientist-17 S2, verbatim):

> For B use only the already named, still unread t8-sham-10 (A/A, 10 bound ten-pair selection batches per arm) and the original t8-plant (2 bound ten-pair selection batches per arm; raw T plant +2.5 ms). Same Mac, pinned build, arm, mode and admission protocol as T8; no --n. Require valid diagnostic sessions, controls and complete T3 rosters, matching arm/build/host profile; use only the journal’s bound sealed payloads in scheduled order. No development real data, initial two-batch sham, cadence or void values enter sizing. Record raw R1, D=T−U and order and batch summaries before transformation. For each sham arm let s_j=Σ sign(D) within batch j (ties 0). Compute p as the fraction of all 2¹⁰ vectors ε∈{−1,+1}¹⁰ with |Σ ε_j s_j|>=|Σ s_j|. Any p≤.05/3, invalid input, unread result, or any raw pooled plant arm not exceeded → stop without B.
>
> Candidates B = 3,5,10,15,20,30,40,50,60 in that order. For arm a=0,1,2 (gl2,sigma,gl2sheet), B and model m below, initialize stats.mjs generator (mulberry32) once to 20261217+1000m+100a+B; draw 20,000 replicates successively. m=0: sample 10B sham pairs with replacement; m=1: sample B intact sham batches with replacement. For each sampled unit use floor(U×roster length) on the next generator uniform, then the next uniform <.5 swaps T,U throughout that unit, otherwise keep; repeated units get independent swaps. Concatenate. Apply unmodified overheadState to all 10B pairs, recomputing **both** lower nearest-rank medians and the strict OR at original precision (p_am = exceeded fraction); on the same draw add 2.5 ms to T alone after orientation and grade again (q_am). m=2: sample 10B original plant pairs with replacement, one uniform per pair, no swap or shift; r_a = exceeded fraction.
>
> Select the first B with Σ_a max(p_a0,p_a1) ≤ .05. At this B require every q_a0, q_a1 and r_a >= .95. Report the full table; no such B or failed power → no C2 of record pending a new design and ruling, no larger-B rescue or redraw. Otherwise pin that B before requalification. These are per-screen planning targets only. Real C2 keeps T1–T7, unshifted pooled raw R1 once/arm, unread or exceeded final, no statistical repeat or interim look; B3 and K5 unchanged.

- Implementation: `tools/layout-budget/b-rule.mjs` (sha256 `24f21133de7c69873cd0afba07210075a5171948eafc63f2d71dd88d48ca38d6` at this declaration, `59ced19`; `181901e36c276e4fa43961fe4681d7a8d981d9678e2302a420b80b51aa04cced` after the
  amendment below) +
  `tests/layout-budget-b-rule.test.ts` B1–B8; b-rule suite red: 8 of 8 (`wip/t8b-red` `af962fb`, every export a
  throwing stub; `pnpm exec vitest run tests/layout-budget-b-rule.test.ts`). Wiring check on the old two-batch sham, an
  input T8b excludes: B 30 p0 .1573 / .0358 / .0032, p1 0 / 0 / .0001 beside scientist-17's own .1583 / .0356 / .0040 and
  0 / 0 / 0. The one reading: `pnpm -s exec node tools/layout-budget/b-rule.mjs .scratch/g4c/c2m/g8/t8-sham-10
  .scratch/g4c/c2m/g8/t8-plant` → one JSON report, exit 0 = a B, 2 = none, run once; `t8-sham-10`'s log is never read
  before it.
- Amendment before the reading (MAIN): the first invocation at `59ced19` stopped `invalid input: …/t8-plant: preflight clock
  host` (`.scratch/g4c/c2m/g8/t8/t8b-attempt-1.json`: the stop alone: that invocation parsed the sham and stopped before
  any sham statistic; the sham session's own BM6 record stays unread). The plant's clock
  preflight read its control fired (`control clock 375: fail — a paused anchor held, a map 1 ms wrong refused`) and its
  host after-check void (idle 84.8 %); the runner gives a structural preflight one attempt and classes that void
  non-terminal, and scientist-17 read the plant as valid input (S5). The script's check — every preflight `bound` — was
  stricter than T8b's "valid diagnostic sessions, controls": it now refuses a preflight of any class but `bound` or `host`,
  each control's firing read from the claims as before. Red first: b-rule B9 red: 1 of 9 on `59ced19`'s script
  (`wip/t8b-red` `c15d7e8`). T8b's text is unchanged; its one reading follows on the amended script. On these files
  the loosening changed one input alone, the plant's clock preflight: attempt 1 read the sham first, and the sham passed
  the stricter check. As code it admits any structural preflight classed `host`, which R4 already credits, and trusts the
  journal's class without re-reading the host predicates (r2 V3).
- The reading (`8b7acf9`, ci:gate green; `.scratch/g4c/c2m/g8/t8/t8b.json`, exit 0): **B 10**. Raw, before any
  transformation: sham ok over 100 pairs an arm (gl2 −0.60 / 16.4, sigma −0.20 / 18.1, gl2sheet −0.10 / 16.5 ms), plant
  exceeded (2.50 / 2.20 / 2.40 ms); sign-flip p .094 / .461 / 1.0, each above .0167. Σ_a max(p_a0, p_a1): .2443 at B 3,
  .1299 at B 5, .03445 at B 10, .0092 at B 15; at B 10 the least of every q0, q1 and r is .99985. B 10 is `PLAN.overheadBatches`
  already and T7's cap 4 stands, so the byte batch carries no harness byte. Result check: scientist-17 r2
  (rulings below).
- Rulings on scientist-17 (MAIN; `.scratch/agents/scientist-17.md`, validator 0 problems):
  - S1 fail(low) accepted → the cause above; the frame-phase mechanism stays a lead, not identified (|D| to 19.4 ms, one
    T of 44.3 ms): a later probe records intended phase, release, rAF start and mark together.
  - S2 fail(high) accepted → T8b verbatim; no larger-B rescue, no redraw; no B or failed power → no C2 of record pending a
    new design, told to the user.
  - S3 fail(high) accepted → a sham-only null; the development C2's real pairs never enter sizing.
  - S4 fail(med) accepted → BM6 stays the written raw OR, a selection-to-draw tripwire for a large positive median cost;
    it bounds no presentation cost (g4.md BM6), and the +40 ms control never shows 1 pp resolved.
  - S5 pass → T7's cap 4 stays; B 60 is the ceiling (~5.5 h at 90 s a batch, 58 min headroom under the 7 h cap); no
    ten-pair real batch is timed on the Mac yet, so step 9 starts only with that headroom checked against the chosen B.
  - S6 fail(med) accepted → MAIN's step-6 reading amended: one `mds_stores` sample of 21.3 % fell inside the clean
    gl2sheet zoom span (0 misses), so zero misses never show a burst absent; c2m's imbalance veto stays. The +40 ms applied
    spans (c2i S7) are ruled met by the kept traces — 635 of 635 owned busy draws, frame begin → draw mark 39.858–41.791 ms
    against 0.015–0.905 ms clean (scientist-17's `traces.mjs`, rerun by MAIN) — and the C2 control fails closed: a plant
    that never landed leaves clean and busy equal and refuses dominance; `runArm` keeps dropping `applied`, no harness
    change. Every planned leg read input → presented 51.382–77.376 ms at recognition and 50.415–77.976 ms at the final
    update (`stall.mjs`, rerun): B2's criterion would fail there, so no B2 verdict on the Mac; carried to g4d's
    `## Spike state`, g4c's host stays open.
- Rulings on scientist-17 r2 (MAIN; `.scratch/agents/scientist-17-r2.md`, validator 0 problems): the reading stands and
  steers step 8.
  - V2 pass → an independent recompute from the sealed records (its own mulberry32, no project import) matches all 135
    rates: Σ .03445 at B 10, the least power .99985, sign counts 96 / 472 / 1024 of 1024.
  - V3 pass → the amendment is measurement-independent (the preflight accept condition alone moved); its reach is stated
    exactly above.
  - V1 fail(low) accepted → the script is exact on these inputs, which r2 re-checked apart from it (the rotated roster, bound
    slots, one sealed payload each, complete controls, no `--n`, E5, one spike tree `2a49c2f`, matching digests, browser,
    GPU, power, reference). As a reusable validator it is not exact: profile fields are compared with each other alone, an
    empty claim or preflight list is admitted, T3's rotation and uniqueness go unchecked, the three-arm sum is taken in
    floating point (148 + 700 + 152 of 20,000 reads .05000000000000001), a resample reading `unread` counts as a
    non-exceedance, and a comment still says every preflight must be `bound`. This reading reaches none of them. The script
    stays as it is: T8b bars a self-amendment, and a byte under `tools/layout-budget/` after step 8 voids step 8 → queue
    row `T8b's B script is exact on the Mac reading's inputs alone` (`.agent/deferred.md`), red-first before any second
    reading.
