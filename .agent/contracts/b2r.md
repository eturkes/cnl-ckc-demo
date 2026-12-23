# b2r — B2's touch delay reported, never graded (grader unit; user ruling 12-18) — rev 2

Tier `kernel`.

Ruling (user, 12-18, `.agent/spec.md` `Decisions`): frame gaps and missed frames decide B2; the delay before a gesture's
first response and after its last touch is reported and never fails a run. It replaces the 12-18 clause that a pan over 50 ms
on the closed-lid Mac counts as a renderer failure. Nothing then bounds that delay: the Mac is the only timing host.

Original firing (the grader this unit changes): the pilot of record (`g4.md` `### Results`) stopped `investigate — a 91.0 ms
freeze`: every one of the 72 WebGL zoom windows over 50 ms at recognition or at the final update, recognition 49.5–88.8 ms,
final 51.3–91.0 ms, while the longest interval was 33.3 ms (p50 / p95 16.7 / 16.7 ms, missed 0.1 %). Those records stay as
recorded and are never re-graded: the pilot of record runs again once this unit lands (R7).

Terms. **Interval** = the gap between two adjacent distinct presentation times of draws one leg OWNS (`windows.mjs`), within
that leg. **Frozen leg** = a leg whose moves presented fewer than two owned frames. **Delays** (each per leg, ms):
initial = first generated move → first owned presentation; recognition = first camera-changing input → first owned
presentation; final = last camera-changing input → last owned presentation (never "finger lift": the release can follow
the last camera-changing input by several ms).

## Rows

| id | change | acceptance |
|---|---|---|
| R1 | B2's freeze clause fails on any interval > 50 ms (strict) or on any frozen leg, which fails by its own count (`frozen legs N`); a frozen leg's failure span stays in the p95 / missed scoring vector as before, never printed or pooled as a measured interval; the three delays leave every clause. p95 ≤ 20 ms and missed ≤ 5 % unchanged. The grade lives in one pure module (`tools/layout-budget/cadence.mjs`): `runReadings`, `cadenceGrade` with per-clause verdicts | `tests/layout-budget-cadence.test.ts`: a 60 ms recognition or final delay alone passes (old: fail); a property: varying only the delays across 50 ms leaves verdict + clauses unchanged; 50 vs 50 + ε; one isolated 51 ms interval fails by `freeze` alone (p95 + missed pass); a frozen leg among good legs fails by `freeze` with `frozen 1` and `worst` = the worst measured interval; all-frozen fails; red first on the extracted old grader |
| R2 | The three delays are reported on every B2 claim and every pilot arm line, `measured, never graded`: per run and pooled p50 / p95 / max, unit ms, n available of legs attempted, null when absent (never 0); a frozen leg's readings kept and flagged; a final whose leg's last camera revision never presented reads `unconfirmed`, counted, never a value. No delay enters any verdict, stop or exit | cadence suite: the `delays` block carries `initial`, `recognition`, `final` by name with n / legs / unconfirmed; null on no reading |
| R3 | Negative controls fail by a named clause, each witnessed per leg over every valid run (a missing witness: `CONTROL DID NOT FIRE`, exit 3 — never credited as a renderer failure): **busy draw** (pan, 40 ms in every draw) by `p95` AND `missed`, witness unchanged (the span on every owned draw); **second-draw span** (pan, shipped renderer, 200 ms once on each leg's SECOND owned draw, P1's ordinal skip) by `freeze`, witness: the span on owned draw 2 alone with its real spin, and the leg's adjacent graded interval that brackets it (last distinct owned presentation before draw 2 → first at or after it) > 50 ms; **late final update** (zoom, 200 ms) by `freeze`, witness per leg: one update, a real camera change with revision r made at least 200 ms after the release that scheduled it (the page's `scheduled` → `mutated`), the owned draw showing EXACTLY r (same leg) presented as the leg's last distinct presentation, and the graded interval before it > 50 ms | cadence suite: `secondFaults` and `lateFaults` refuse by name a span on draw 1, a missing bracket (draw 1 dropped), a bracket ≤ 50 ms, an at-least revision match, a late draw that is not the last presentation, a late update made 5 ms after its release, a preceding gap ≤ 50 ms or missing from the graded intervals; `expectClauses` refuses a control failing by another clause; mutant `inv cadence: the leg's last interval dropped` (the scorer omits only the post-release interval) reddens the suite |
| R4 | The first-draw span (pan, 200 ms once on each leg's FIRST owned draw) becomes a reporting control: its claim is recorded and never expected to pass or fail; it fires when at least one run is valid, every refused run is named, the claim's recognition record joins the valid runs' windows leg for leg — each value non-null, equal to its window's own recognition delay at raw precision and >= 200 ms — its pooled spread equals the windows', and P1's witness holds per leg (the span on owned draw 1, real spin); the claim then carries `reported: true` and a line naming the success, and the fired list leaves out a report that failed | cadence suite: `reportedFaults` refuses no valid run, a null, 199.9 ms, one short leg beside long ones, a record read off the initial clock, another cohort's record, a tampered pooled spread; the R1 property holds the grade delay-invariant |
| R5 | The pilot's stop rule (`pilotReasons`, pure): on the campaign arm alone, whole pairs alone, as today: `investigate` on an interval > 50 ms or a frozen leg, the p95 / missed lower limits, B3's limits and the short-pair stop unchanged; no delay stops it. Each arm's line reports R2's delays. The path preflight (per arm; it also gates C2): the clean run valid, the late-final witness of R3 per leg in place of "an interval or stall over 50", P1's binding witness and the never-shown selections unchanged; the second-draw span stays out of it (Cytoscape zoom legs present 2–4 frames). A pilot reads its stop-rule line, never its exit code alone | cadence suite: `pilotReasons` proceeds on a 91 ms final delay beside 33.3 ms intervals (old: investigate); stops on 51 ms, on a frozen leg, on short pairs |
| R6 | Records: `g4.md` B2 (definitions above), `**Statistics**`, `**Controls**`, the pilot's stop rule + preflight, `### Results`' stale "asked"; `.claude/rules/firing.md` `layout:budget` (negative vs reporting B2 controls; the inventory anchor "each budget's control before its real runs" kept); `gate.md` `layout:budget`; `windows.mjs` comments; `Decisions`' "about 0.5 ms an update" corrected: P1's callback took median 3.9 ms, p95 4.6 ms over the pilot of record's 1,912 owned WebGL zoom callbacks (4× CPU; scientist-22's 0.54 ms was C2 gl2 pan recognition, main frame start → submit); the opening-off read covers P1's new ordinal state; a P1 ordinal case beside `layers.dom` L9; C2's recorded `worst` (intervals and delays) and its slot counts stay byte-for-byte a C2 diagnostic; BM6 untouched; the claims registry | `claims:check`, `census`, `inventory`, `mutant-anchors` green |
| R7 | The pilot of record runs again, pre-registered before any of its data: the tree's commit and closure digests (bundle, harness, arm chunks) written first; host = the closed-lid MacBook Air M3 on its virtual 1920 × 1080 60 Hz display, AC, low-power off; c2i's 120 Hz touch stream; `PLAN.pilotPairs` = 6 AB/BA pairs, the harness's seed; validity + whole-pair rules and R5's stop rule as coded. An attempt short of six whole pairs decides nothing, stays recorded, and the next runs the same frozen plan; a decided attempt (proceed, or a cadence / B3 stop) is final — no repeats to pass, no pooling, no best-of. Proceed = eligible for B1–B4, never certification. The first pilot of record keeps its stop | the plan file committed (`g4.md` `### Results`) before the run; the run's record names it |

Accepted consequence: every grader edit moves the hardware closure (`closure.mjs`), so lane (d), the requalification and the
production C0 rerun at k3st's qualification of record on the final bytes (already scheduled). No new K5 verdict.

## Appraisal

scientist-24 (astra) appraised rev 1: B1, B2, B7 pass; B3, B4, B5 fail(high); B6, B8 fail(med). Rulings (MAIN, each checked
against the harness):
- B1 adopted → R1 (frozen leg explicit, span kept in the scoring vector, apart from measured intervals).
- B2 adopted → R2 (names: "last camera-changing input"; unconfirmed finals; frozen readings kept).
- B3 adopted → R3 second-draw span: per-leg bracket witness, pan + shipped renderer only, named clause; the busy control
  named by p95 + missed; R1's isolated-max case.
- B4 adopted → R3 late final: exact revision, last presentation, the graded preceding interval; the scorer-omission mutant.
- B5 adopted → R4: nonempty coverage, per-leg raw readings from the claim's record, P1's witness, the invariance property.
- B6 adopted → R5; the stop already reads the campaign arm and whole pairs alone (`tools/layout-budget.mjs` pilot).
- B7 adopted → R7.
- B8 adopted → R6; the D probe rerun by MAIN: 6 runs, 1,912 owned callbacks, min / p50 / p95 / max 2.8 / 3.9 / 4.6 / 5.6 ms.
One re-review round of rev 2 against B1–B8 (scientist-24 r2, `.scratch/agents/scientist-24-r2.md`): B1 B2 B3 B6 B7 pass;
B4 fail(med) → adopted (the release → mutation elapsed check, controls + preflight); B5 fail(med) → adopted (the record
joined to the windows, the pooled spread checked); B8 fail(low) → adopted (`reported`, its success line, the fired list).
The round bound is reached: any later finding opens a row, never a third round.

## Red witnesses

- `wip/b2r-red` `fbc5b02` (local): `tests/layout-budget-cadence.test.ts` + `tests/layout-budget-layers.dom.test.ts` L9b on
  stubs — `cadence.mjs` = 02ebd77's B2 grade (stalls in the freeze clause, a frozen leg's span as an interval, the
  at-least-matched late witness, no ordinal skip in P1) in the new module's shape, the new functions reporting nothing:
  `pnpm exec vitest run tests/layout-budget-cadence.test.ts tests/layout-budget-layers.dom.test.ts` → 13 failed | 55 passed
  (C1 C2 C4 C5 D1 D2 P1 P2 S2 L2 R2 F1 L9b). Base-green, declared: C3 (the strict bound, which the old grade also met), C6,
  S1, L1, L3, R1 (the clean companions); their credit = `pnpm stryker` below.
- `wip/b2r-red` `c2278e7` (local, on `fbc5b02`): the cadence suite on rev 2's `cadence.mjs` (no elapsed check, the report
  read off its values alone) → 2 failed | 17 passed (L2's 5 ms late update, R3).
- Base-green credit + every survivor's ruling: `.agent/contracts/mnt5-stryker.md` `## b2r` (548 killed; 17 ruled by
  scientist-24, 14 equivalent, 3 open).
- Mutant `inv cadence: the scorer drops each leg's last interval` (`tools/mutants.mjs`): `pnpm mutate 'inv cadence'` → 1/1
  killed (L3).

## Development runs (never of record)

Panel `:7` (Intel HD 530), `QUIET_NOFREEZE=1`, `--budget B2 --no-admission --viewport 375 --arm webgl --n 4`, the host
at a 1-min load near 9: every B2 control fired — the busy draw by p95 + missed, the second-draw span (worst interval
233.3 ms) and the late final update (249.9 ms) by the freeze clause with their per-leg witnesses, and the first-draw delay
reported (recognition 236.6 / 241.2 / 241.2 ms, every leg of 4 valid runs matching its window); records
`.scratch/b2r/panel2/` (after the r2 fixes) and `.scratch/b2r/panel1/` (before).
