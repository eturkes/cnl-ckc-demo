# c2i — C2 gesture input from the harness's own touch stream (g4d K4 before its first run of record)

Tier `kernel`: a grader change in its own unit, before C2 grades. Scope = `pnpm layout:budget`'s input generator: every pan
and pinch leg (`runLeg`) on both hosts — B2, the pinch schedule + lock, `--pilot`, C2's path preflights, pans and BM6's
overhead cadence; taps stay `Input.dispatchTouchEvent` as they are. g4.md `## Budgets (g4c)` Input amended (original text
kept, marked); c2m M15 + M16 re-ruled on the new generator (G5). Every other row binds unchanged.

## Gap (evidence)

- M12 on `9eff30f` (`.agent/spec.md` RESUME): step 6's development C2 and T8's sham both ended `C2 terminal: control` at a
  path preflight, the clean zoom run refused by M15's pool (107.7 / 106.3 ticks/s < 108.0).
- Cause (source + trace): Chromium 153.0.8010.12 `content/common/input/synthetic_gesture_controller.cc`
  `StartOrUpdateTimer` — "The next deadline is scheduled at the next aligned time which is at least `interval_ / 2` after
  now. `interval_ / 2` is added to avoid playing "catch-up" if wake ups are late." deadline = (now + interval/2) snapped
  to the vsync grid, interval = vsync / 2, `kPrecise` → a reschedule more than 4.17 ms past its grid point can skip a tick
  (the dispatch work, timebase and OS cause stay unisolated; scientist-16 S8: the traces support episodic synchronisation
  within slow legs, not exact doubling throughout or the exclusion of outside load). Traced slow legs tick at 16.66–16.68 ms exactly, fast ones ~8.3 ms; the browser main thread
  0.4 % busy, no task >= 2 ms. On the M3 the late wakes come in ~1 min episodes every 3–4 min: an 18 min soak read 51 of 728
  legs slow (7 %), pan legs 14 of 104 (13 %), every arm hit. Not the cause (each probed): task leeway / timer slack flags,
  tracing, the frontmost app, the macOS latency tier (`taskpolicy -l 0 -t 0` 19/336 vs 17/336 slow), external load.
- Void-and-retry is no way through: R4 retries host-only voids, never generator failures, and at 13 % per pan leg a
  three-arm block (6 legs) would be hit ~58 % of the time (an IID illustration: in the soak 6 of 17 three-pass groups held
  a low pan).
- Feasibility (MAIN's probes, spike bytes `9eff30f` on the Mac, sigma / gl2 / gl2sheet rotating, CPU 4×, 375 px, read
  through the harness's own `gestureWindows` + the page's P1 draw marks; scratch `.scratch/g4c/c2m/m12/own-gen3/`): this
  generator vs Chrome's, interleaved over 12 min, 31 passes —
  | legs | n | < 108 ticks/s | rate min / med | max gap max | missed slots / frames | camera |
  |---|---|---|---|---|---|---|
  | own pan | 62 | 0 | 119.9 / 120.0 | 15.8 ms | 0 / 14,362 | ± 160.0 px |
  | Chrome pan | 62 | 8 | 72.1 / 119.8 | 18.8 ms | 5 / 15,780 | ± 175 px, the other way |
  | own pinch out / in | 31 / 31 | 0 / 0 | 119.2 / 120.1 | 12.1 ms | 0 / 1,275 | out × 1.495; in clamped at fit |
  | Chrome pinch out / in | 31 / 31 | 2 / 2 | 61.9 / 120.5 | 18.8 ms | 10 / 1,958 | zoom × 1.854 for 1.495 |
  The harness's own sends: none more than one step late, worst lag 6.7 ms. An earlier 8 min pan-only probe (`own-gen-1`):
  51 own legs, 0 under 108 (min 119.9); Chrome's 9 of 51 (min 60.1), all vsync-locked.

## Rows

- G1 Plans (`tools/layout-budget/gesture.mjs`, pure): a pan = one pointer from its start to start − distance (the finger
  follows the content: g4.md's centre + 80 px → − 80 px; Chrome's scroll gesture moved the finger + 80 → + 255, its 15 px
  slop added) at `PAN_SPEED` 40 px/s, n = max(1, round(duration / step)) equal moves, the last exactly at the end; a pinch =
  two pointers (ids 1, 2) on a vertical line through its centre, span s0 → s1 = scale · s0, the nearer span `NEAR_SPAN`
  128 px (g4.md's pinch-in end span), changing at the leg's speed (px/s, Chrome's relative pointer speed), n = max(2,
  round(|s1 − s0| / speed / step)); each move one event carrying both pointers — read as two `TOUCH_MOVED` slices sharing one begin (76 / 38), as g4.md
  states; Chrome's pinch on the Mac read one (64 / 64). Speed, step and scale must be positive and
  finite, else `RangeError` naming the value.
- G2 Player (`play`): the touchStart at t0, move k at t0 + k · step, the touchEnd one step after the last move. A step waits
  until its due time on the harness's monotonic clock (a timer firing early is waited again: never early), then is sent at
  once; a step already due is sent at once — late = sent late, never skipped, never merged. No step waits on an earlier
  step's ack; every ack is awaited after the touchEnd (`synthesize*Gesture` resolves after its last ack alike). The event's
  `timestamp` stays unset: the browser stamps receipt, so a late step reads late in the trace and the floor grades it; a
  due-time stamp would hide the lateness. A failed send stops the moves, lifts the pointers and rejects with the first
  failure once every send settles; no rejection goes unhandled. Returns `{ steps, late, worst }` (late = steps sent more
  than one step past due; worst = the largest lag, ms) — kept per leg in the run record beside the cameras, never graded.
- G3 Step = `PERIOD.nominal` / 2 (120 Hz: twice the 60 Hz display E1–E2 pin, as Chrome's generator ran at vsync / 2); the
  floor keeps reading 2000 / T of the batch's own T. `runLeg` = `play(legPlan(leg, PERIOD.nominal))` over
  `Input.dispatchTouchEvent`; it is the one route of every pan and pinch on both hosts. `synthesizeScrollGesture` and
  `synthesizePinchGesture` leave the harness.
- G4 Witnesses re-read with this input (G-evidence above + the development C2 of M12 step 6 on c2i's bytes):
  ticks = distinct `TOUCH_MOVED` begins, unchanged; the floor, the lock (one traced pan, pinch out, pinch in), unobserved camera changes (0 on every probe leg),
  zoom transitions, the zoom-range bar and the tap thresholds keep their predicates; the clock checks (B1's tap release,
  `inputClockCheck`'s first and last effective input within 0.5 ms of a touch slice's begin) keep theirs — the page's
  `timeStamp` and the `EventLatency` begin both carry the browser's receipt stamp, which step 6 confirms on every leg. Lost:
  vsync alignment — a display period now receives one to three moves at any phase, where Chrome's grid gave two at fixed
  phases; every own leg kept its largest gap under one period (≤ 15.8 ms), so every period still held a move.
- G5 c2m M15 (darwin C2 path zoom runs pooled) and M16 (darwin C2 lock measured up to 4 times) answered Chrome's skipped
  ticks alone; with that cause gone, both retire: every leg reads the per-leg floor on both hosts, and the lock is measured
  once, the first admitted lock standing (no input-driven repeat, no retroactive pool; a failure is diagnosed apart, never
  a weaker floor). Evidence = the G-evidence table (62 own pinch legs + 62 own pans, 0 under the per-leg bar, min 119.2
  ticks/s; feasibility, not a completion probability) + step 6's integrated lock and every arm × control path at the
  calibrated scales. Retired with their firing kept: M15's `poolsFault` admitted the Mac witness run that
  the per-leg bar refuses (`tests/layout-budget-input.test.ts` `c2m M15`), M16's `firstLock` took a lock on its second
  measurement (red `f12c38e`). tester-18's blind M15 pool cases (`tests/layout-budget-input.blind.test.ts` T5 route, T6
  pools) retire with M15; its per-leg cases stay.
- G6 Scope: both hosts, one input definition (no platform × generator confound); Chrome's timer is shared code, so the
  skip mechanism is possible on Linux too (not shown there). The admitted Linux pilot of the old input (g4.md `### Results`,
  `investigate`) stays a historical record, never compared across generators. Linux timing waits on its own qualification
  (Accept) and a fresh pilot; a Linux failure keeps Linux out of timing until qualified.
- G7 Docs: g4.md Input amended (the original text kept, marked); c2m.md M15 + M16 marked retired at c2i;
  `.claude/rules/gate.md` `layout:budget` lane (the pooled-preflight and lock re-measure clauses); `pnpm claims:seed` +
  adjudication.
- G8 Validation on the Mac, M12's order from step 4 on c2i's bytes: `--budget none`; the development C2 (>= 30 min, clean
  dominant over its +40 ms self, both planned blocks, P2 linkage per arm, every path witness per leg); T8's sham + plant →
  B; B + T7's cap 4 into `PLAN` + c2r in one byte batch; then step 8 and step 9 unchanged.

- G9 Exposure (S1): before each measured leg (`b2Run`), outside its marks, a seeded uniform dither in [0, T) ms
  (mulberry32, seed `SEED` + the run's own index), so every arm meets one start-phase distribution by design; each leg's
  window records `longGaps` (distinct-tick gaps >= T) beside `maxGap`; the floor stays at 2 T. Sensitivity, declared before
  the C2 of record (Limits): K5 re-read crediting the slower arm one missed slot per >= T gap of its own legs.
- G10 Release (S5): a leg ends once the page has seen its release — its pointer releases, `pointerup` or `pointercancel` as
  the renderers read them (`page.ts`'s ownership observers, `canvas.ts` `onUp`), grown by the leg's pointer count (pan 1,
  pinch 2) within the drain's 20 s bound, else `input: leg <i> release never delivered` — before its end mark; an ack is no
  witness. The release queues behind the renderer's own frames, so a 2 s bound refused the Cytoscape arm's first pinch
  (`c2dev-1`, `c2dev-2`); measured there, its releases came 0.3–3.7 s after the stream's last ack, the Canvas arm's in
  3–60 ms (~210 ms under the 200 ms late-final spin), each as two `pointerup`s, no `pointercancel` (`c2dev-3`). Each
  leg's record keeps the two counts and the wait. Every unmeasured leg — a warm-up, a calibration pinch, the pilot's
  zoom-in, a cadence pan — waits for its release too (`settledLeg`), as Chrome's gesture command kept each gesture in step
  with the page: without it the Cytoscape arm's overhead tap landed mid-gesture (`c2dev-3`: `miss: tap selected
  safe-vehicle-or-machinery-operation-ability for opioid-therapy`).
- G11 Lock (S6, S8): the lock reads the batch's verified T (no second `periodOf`); `generatorFault` refuses a period that is
  not a positive finite number (a NaN T read every bar as passed), by name before any bar (`period <T> ms: not a positive
  finite number`), and reads a NaN rate or gap as a fault (each bar now admits what it bounds, never fails open); the inward gain is measured from an interior start
  (fit → 2× → 4× → 0.5×: cOut from the first, cIn from the last), never from a pinch that lands on the fit clamp.
- G12 Path witnesses (S7): every zoom run of a path preflight — clean, late and binding — reads the per-leg input floor and
  records each leg's line (moves, ticks, span, rate, largest gap, `longGaps`, the sender's lag); the binding run's input
  is graded as the clean one's.
- G13 Records (S4): per leg the sender's `{ steps, late, worst }` rides the run record beside `windows`, never graded.
- G14 After camera (found by the Linux run): a leg's after camera is read once the leg drained, never at its end mark. The
  late-final control's update lands 200 ms after the release and belongs to its leg. Under Chrome's gesture the end-mark read
  always came after it (17 kept late-final records, Linux and Mac, five renderers: 204 of 204 legs read `after` = the late
  update's result); this stream returns at its last ack, so the end-mark read races it (`linux-1`: legs 3, 7, 10 and 11 of 12
  at 320 px read `after` before their late update → `input: leg 3 zoom not monotonic`, the control unfired). Every reader of `after` (the change check, the zoom transitions, the range bar, C2's
  `ends`) means the camera the leg finally produced.

## Interface

- `tools/layout-budget/gesture.mjs` (pure + an injected clock): `PAN_SPEED`, `NEAR_SPAN`, `stepOf(period)`,
  `panPlan(from, to, speed, step)`, `pinchPlan(centre, scale, speed, step)`, `legPlan(leg, period)`,
  `play(plan, { send, now, wait, step })`.

## Accept

- Red-first: `tests/layout-budget-gesture.test.ts` G1–G4 (property cases over pan segments, pinch scales, speeds and
  steps under the fixed seed; the player on a fake clock: the grid, a 50 ms stall, an early timer, a failed send), red on
  stubs (`wip/c2i-red`); G5's retirement cases red on `f50ebd1`'s `input.mjs`.
- Stryker over `gesture.mjs` (+ G5's changed `input.mjs` functions), every survivor ruled by a non-author.
- A `scientist` on this design before any run (S-rows).
- Linux, run once (S3): `pnpm layout:budget --budget B2 --n 1 --no-admission` under `quiet-run.sh` on the ThinkPad's panel
  display at both viewports — the lock passes the floor, every B2 control fires with its witness, every clean leg passes
  the per-leg floor and the clock checks; feasibility alone, no timing claim.
- `pnpm ci:gate c2i`. On the Mac: G8.

## Red witnesses

Branch `wip/c2i-red` (off `f50ebd1`):

- `553ea12` gesture suite G1–G4 on stubs (every export wrong) → 13/13 red; `e05b0b7` the suite as merged, same stubs →
  13/13 red; `85a69cd` the final suite (16 cases: the Stryker r2 survivor kills added) on the same stubs →
  gesture suite red: 16 of 16. `pnpm exec vitest run tests/layout-budget-gesture.test.ts`.
- `b549b59` the G5 / G9 / G11 cases on `f50ebd1`'s `input.mjs` + `windows.mjs`: input suite red: 7 of 10
  (`tests/layout-budget-input.test.ts`: the export surface, the option bags, four period cases, the NaN rate and gap);
  blind input red: 1 of 10 (`tests/layout-budget-input.blind.test.ts`: an invalid rate NaN, red on `5b846a1`'s stubs alike;
  its other nine pin per-leg behaviour older than c2m, credited by Stryker); windows red: 2 of 3 (`pnpm exec vitest run
  tests/layout-budget.test.ts -t W4`: the `longGaps` property and its boundary case).
- `f67d19f` G9 + G10 cases red: 5 of 21 — `pointersOf`, `releaseFault` and `ditherStream` present but wrong beside the
  real G1–G4 (the release count and refusal text, the dither range, determinism and spread).
- `3fb8de7` G14: the harness as `linux-1` ran it (the after camera read at the end mark) → `control B2 late final update 320`
  refused `input: leg 3 zoom not monotonic`, `CONTROL DID NOT FIRE` (`.scratch/g4c/quiet-run.sh pnpm layout:budget --budget
  B2 --n 1 --no-admission`; a race: the count of early reads varies run to run).
- `54362e0` G10: the release bound 2 s → `pilot controls cytoscape: refused — input: leg 0 release never delivered`, `C2
  terminal: control` (`.scratch/g4c/quiet-run.sh pnpm layout:budget --c2 canvas,cytoscape --arm canvas --n 2 --no-admission
  --keep-traces --overhead-batches 1 --overhead-only`); the Canvas arm's path preflight fired in the same run.
- `849a402` G10: unmeasured legs not awaiting their release → `C2 overhead cytoscape batch 1: refused — miss: tap selected
  safe-vehicle-or-machinery-operation-ability for opioid-therapy` (same command), both path preflights fired.
- The harness wiring (`b2Run`'s dither + release, `lockSchedule`'s T + interior gain + release, the run record's `sent`,
  `dither` and `longGaps`) runs in a real browser alone: `## Linux run` reads it per leg; `pathPreflight`'s per-leg lines and
  the one-measurement C2 lock slot run in a `--c2` session alone (`## Linux run`, `c2dev-1`).

- consultant-27's C005 case (`tests/layout-budget-gesture.test.ts` "waits the lag still to run"), written after the code: credited
  by its kill, Stryker round 7 (`.agent/contracts/mnt5-stryker.md` `## c2i`).

## Linux run (Accept)

`.scratch/g4c/quiet-run.sh pnpm layout:budget --budget B2 --n 1 --no-admission --keep-traces` on the ThinkPad's panel display
(Intel HD 530, T 16.66 ms), 1-min load about 7 from other sessions: development, no timing claim.

- `linux-1` (before G14): every lock and every control up to the late-final control fired at 320 px; that control's one run
  was refused `input: leg 3 zoom not monotonic` (G14's finding), the run stopping `controls DID NOT ALL FIRE`.
- `linux-2` (G14 applied), both viewports: each lock passed the per-leg floor (pan 480 moves = 480 ticks at 120.0 /s, largest
  gap 14.0 / 14.8 ms; pinch out 58 / 53 ticks, pinch in 56 / 51, each at 119.8–120.0 /s, two slices a tick); the clock, layer,
  busy-draw, late-first and late-final controls fired at 320 and 375 px; every B2 run (pan, zoom, focus) valid, so every clean
  leg passed the per-leg floor and the clock checks; every pan sent its planned 482 steps, no step late, worst sender lag
  5.8 ms; no camera change without observed input. Exit 2 (`inconclusive`, admission skipped).
- C2 path, `--c2 canvas,cytoscape --arm canvas --n 2 --no-admission --keep-traces --overhead-batches 1 --overhead-only`
  (the spike arms live on the spike tree): `c2dev-1`/`-2` refused the Cytoscape preflight on the 2 s release bound, `c2dev-3`
  its overhead tap mid-gesture (G10, red witnesses above). `c2dev-4` (G10 complete): the C2 lock slot took one measurement,
  its unit a bare schedule; the clock and layer controls fired; the Canvas arm's path preflight fired — 12 per-leg lines each
  for the clean, late and binding runs with lag and `longGaps`, the 40 ms binding run passing the per-leg floor on every leg,
  3/3 missing frames refused; the Cytoscape arm's preflight then outran the 600 s unit bound at load ~7 (off C2's path, its spike arms
  drawing like the Canvas arm; the closed-lid Mac's pilot of record completed it inside the bound, `g4.md` `### Results`).

## Rulings (MAIN on scientist-16, `.scratch/agents/scientist-16.md`)

- S1 fail(med) accepted → G9 (dither, `longGaps`, the declared sensitivity); the 2 T floor kept, no terminal < T veto.
- S2 fail(low) accepted → G5 (retire prospectively, first lock stands, the count corrected to 62 + 62).
- S3 fail(low) accepted → G6 + Accept (one generator; Linux qualified through the harness itself; the pilot record kept).
- S4 fail(low) accepted → G13 (lag kept, never graded); step 6 compares lock and legs against the plan (480 moves a pan).
- S5 fail(low) accepted → G10; step 6 checks drain, final and the late update's own window on every leg.
- S6 fail(med) accepted → G1 text (no exact inward claim), G11 (interior inward calibration); g4.md's "past 70 % /
  under 30 %" reads as the code's "at least / at most" (equality admitted), stated there.
- S7 fail(med) accepted → G12; T8 runs without `--n` as planned; step 6 inspects the +40 ms control's applied spans.
- S8 fail(med) accepted → G11 (the lock's T), Gap narrowed (mechanism, the 58 %); nominal step + receipt stamps kept.

## Limits

- C2 measures each arm under this input, not under Chrome's: arms are compared with one another, never with a run on the
  old generator.
- Reading the C2 of record (declared before it runs, S1): MAIN + the `scientist` withhold a speed ruling on material
  arm-linked phase or gap imbalance (`longGaps`, the sender's lag, by arm × direction × order × half), or when a K5
  dominance call disappears once the slower arm is credited one missed slot per >= T gap of its own legs (a sensitivity,
  never a correction; K5 unchanged).
- How that reading is taken (MAIN, declared while the C2 of record runs, before its planned values unseal; its sidecar
  source added after the unseal, on scientist-18's lead): `runArm` returns `{ arm, missed, slots, worst, ends, workload }`
  alone, so the session record keeps neither its legs' windows, the sender's `{ steps, late, worst }` nor its dither — G9
  and G13 hold for `b2Run`'s own records, not for C2's units (queue row `C2's planned units drop each leg's window, sender
  record and dither`). A `--keep-traces` run keeps them beside every pan and zoom run's trace — each planned unit's three runs, the controls
  and the preflights alike (`b2Run`, `tools/layout-budget.mjs` ~1076): `ownership-<scenario>-<arm>-<stamp>.json`
  (`tools/layout-budget.mjs` ~1062–1082) carries each leg's `cameras[].sent`, `dither` and `release` and the page's leg
  `records`. The reading takes the sender record, dither and release from those sidecars, and ticks, `maxGap` and
  `longGaps` per leg from the kept traces (`.scratch/g4c/c2m/g8/c2-sens.mjs`, which imports the harness's own
  `gestureWindows`, `eventLatencies` and `presentedDraws`); the start phase = the first tick's offset from the nearest
  presented frame, mod T. The declared trace proxy for the sender's lag (the spread of each distinct tick's deviation from
  the leg's 120 Hz grid: sender lag plus transport jitter; late = a deviation past one step) stays a cross-check: on the
  development C2's 108 recorded zoom-path legs the traces give ticks, max gap, `longGaps` and late equal on 108 of 108,
  the proxy 1.59–2.48 ms beside the recorded lag 1.7–2.5 ms. Each bound planned attempt's journal window holds its pan
  traces and sidecars, in time order = its arm order; leg 0 = the first pan direction, leg 1 = the return (`panLegs`); a
  half = blocks 1–15 or 16–30. The `scientist` on C2 rules whether this suffices.
