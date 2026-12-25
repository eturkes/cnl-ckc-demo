# b3s — B3 + B4 split into first response and finished move (grader unit, g4d step 5)

Tier `kernel`.

User ruling 12-18 ("Split B3"): B3 times the first visible response to a selection against its 100 ms bound; a separate
bound times the finished move into the focus view; a `scientist` appraises the design before any B3 or B4 run. Ruling
detail: g4d-ruling.md R-P4 ("splits B3 + B4 into initial feedback and settled focus with a declared settled-focus bound").
Grader change in its own unit: today's B3 (`g4.md` `## Budgets (g4c)`) ends at the first presented draw of the focus
`show`'s generation, p95 ≤ 200 ms + p50 ≤ 100 ms; B4 ends there too, p95 ≤ 1,000 ms. Its original firing: the B3 busy
(300 ms selection handler) and early-paint controls and B4's 1,500 ms held layout each compute `fail` (firing table,
`.claude/rules/firing.md` `layout:budget`).

Status: rev 3. scientist-23's appraisal (`.scratch/agents/scientist-23.md`: Q1 Q3 Q4 R1 R2 fail, Q2 Q5 Q6 R3 pass) → rev 2,
every remedy adopted; its one re-review round (`.scratch/agents/scientist-23-r2.md`: Q1 Q3 Q4 R1 R2 each a residual, severity
Q3 + Q4 high, Q1 R1 R2 med) → rev 3, every residual adopted in place (S1–S9, S12, S13). Built after part 2 (`## Build`); it grades B3 and
B4 from their first run of record on. rev 4: scientist-25 appraised the rows as built (`## Appraisal as built`), every repair
adopted: S1, S3, S6 and S9 below read as amended there.

## Why the old endpoint breaks under R5

R5 (`g4d-ruling.md` `## Part 2 rows`): a `show` of a focus view moves each shared concept from its current screen place to
its focus place over 300 ms (ease-out), new members fading in, leaving members fading out; reduced motion → the end frame
at once; input during the move ends it at its end frame. Every frame of the move carries the focus `show`'s generation, so
its first draw can equal the old frame (progress 0) and the finished view arrives ~300 ms after the first response.

## Rows

| id | row |
|---|---|
| S1 | **Motion record, lossless.** The draw mark keeps today's grammar `budget:draw:<seq>:<gen>` (every gen-suffix reader unchanged). Beside it, the page's frame wrapper (`p1.mjs`) appends per graph draw `{ seq, gen, serial, p, finished, route }` from the adapter's `motion()`: an immutable snapshot of the frame the callback actually submitted on both layers — `p` the raw linear progress (float64), `finished` true iff the frame draws the end state exactly, `serial` a per-generation frame count. The harness reads the record once after the trial (no per-frame `waitForFunction` scan); a missing, duplicate, mixed-generation, non-monotone or stale (`serial` not fresh) record refuses the trial `motion: <defect>`. Beside the adapter's record the wrapper keeps its own observations: the `show` call's `performance.now()` (wrapped around the adapter, never read from it) and each callback's rAF `T` by `seq`; the harness recomputes S2's `p` and `finished` from them and refuses a record that disagrees `motion: clock` (Q3: pixels checked against a reported `p` alone accept a jointly accelerated clock and image). A generation-specific finished-draw signal — the first callback whose record reads `finished` for the generation asked — with a watchdog (2 s, `motion: never finished`) stands apart from the first draw. |
| S2 | **R5's clock is the grader's, stated here, bound into R5's part-2 rows.** `t0` = `performance.now()` at the `show` call; a frame at rAF time `T` draws `p` = clamp((T − t0) / 300, 0, 1), eased `e(p)` = 1 − (1 − p)³; `finished` iff p = 1 exactly; reduced motion → the first frame finished. A late clock counts in latency; a repeated frame keeps its `p`'s time, never restarts `t0`. |
| S3 | **The record is qualified against pixels, untimed.** Before any B3/B4 run of record, a qualification under the same closure captures composite frames by draw `seq` (never by pointer-log length) and holds each to the scene interpolated at its record's `p`: the pre-tap frame, the first eligible frame and the frame before it, an interior frame and the terminal frame, on every B3 target and B4 set; lying or replayed records are planted (the pre-tap picture under every moving frame of a correct record; an early finish whose pixels match its false `p`, refused by S1's clock recompute). Non-vacuity (Q1): at each sampled onset the predeclared subject (B4: anchor) dot mask must hold changed, unobscured dot ink against the pre-tap baseline — a pixel-difference criterion (mask pixels, code change) fixed in the manifest before any timed run — else that cell reads diagnostic; in-frame and matching the interpolated composite alone admit a fully occluded moving dot. Verdicts name the sampling: frames graded, not "every frame". No qualification on the timed bytes → B3r, B3m, B4r and B4m read diagnostic, never pass or fail. |
| S4 | **B3r — subject-motion onset.** Start = the activating `pointerup`'s `timeStamp`. End = the presentation time of the first PRESENTED graph frame (a P2 survivor; trace.mjs keeps the last draw per presentation before any endpoint filter) of the focus generation in which the tapped subject's dot has moved >= 1 device px from its pre-tap place (`e(p)` × `D_subject` >= 1, `D_subject` computed by the harness from the scene and both cameras; 181–470 device px at fit on the three targets) and its disk is in-frame and unobscured by S3's criterion; a finished frame that changed the picture qualifies. The metric is named subject-motion onset, never perception; a selection cue the product ships later is timed apart. No qualifying frame → the trial refuses `content: no motion onset`. Bounds unchanged: p95 ≤ 200 ms, p50 ≤ 100 ms. |
| S5 | **B3m — finished move.** Same trial and start. End = the presentation time of the first presented, surviving frame of the requested focus generation with `finished`, after its causal start — never a finished prior or full-view redraw — its content checked after (`data-drawn-generation`, `camera()` = `frameFocus`, a 500 ms post-end tail with no later draw of another state). Bounds: p95 ≤ 500 ms, p50 ≤ 400 ms — fixed policy deadlines, end to end; the move's own 300 ms is R5's check, not this one's. |
| S6 | **B4r / B4m.** Start = `traceSettled`'s `budget:start` (unchanged; it includes the cold import and the layout). B4r = S4's end on the trace set's anchor: the member whose disk is in-frame at both ends with the largest displacement, chosen in Node from the commanded subject-null view and its digest; no such member → B4r inconclusive for that set, never forced equal to B4m. B4m = S5's end, by S5's selection. p95 ≤ 1,000 ms and ≤ 1,300 ms per set, cache state and viewport; start → `show` reported beside them. |
| S7 | **One trial, two endpoints.** Both read off one trace; a valid trial has one causal start, fixed prior and target states, a complete P1/P2 chain, a monotone committed sequence, no restart, extra `show`, conflicting input or fall-back to the old view through the tail. Every warm-up, reset and input step that follows a focus `show` awaits S1's finished-draw signal, never the first draw, so no harness input ends an unfinished move (R1). Claims stay marginal, per clause, n = 60 independent instances per cell (never 120); both times and the paired M − R are recorded per trial. A content or clock failure voids both; a trial missing only M keeps R as a diagnostic and never yields a pass. |
| S8 | **Motion preference is a premise.** Each B3/B4 context is created with `prefers-reduced-motion: no-preference` emulated before navigation; the per-run premises read `matchMedia('(prefers-reduced-motion: no-preference)').matches === true` at open and end, and a `change` listener latches any flip through the tail; either refuses `endpoint: motion preference` (equal open and end reads alone miss a temporary flip). |
| S9 | **Controls** (10 valid named trials each, on the `mover` fixture unless named; each must compute its named failure, with its witness that the plant landed, before any real trial): busy 300 ms in the selection handler → B3r fail (and B3m fail on moving arms); early paint → B3r fail; frozen start — presented focus frames at p = 0 for 300 ms, then the move → B3r fail, with its witness the first zero-change focus presentation ≤ 100 ms in each trial (the control old B3 would pass); long move — 1,500 ms → B3m and B4m fail, with its witness each B3r ≤ 100 ms and each B4r ≤ 1,000 ms, layout included (a witness, never a pass: n = 10 bounds no p95); unfinished — stops at p = 0.999 → refused `content: end frame never drawn`, distinct from drawn-not-presented; reduce forced → refused by S8; the layout hold (kept, fails B4r and B4m); the content control (kept). The plants' clocks are fixture-declared (the 300 ms hold, the 1,500 ms move, the .999 cap), and S1's clock recompute and S7 read each plant against its declared clock — on the `mover` fixture alone, where the planted early full re-show is admitted too — so neither refuses a plant before its intended failure. Pure reader cases: repeated early p, 0 → 1 jump, 0.999 read as terminal, reversal, restart after first 1, the threshold or end frame dropped or overwritten in one vsync, an early next generation, extra input. |
| S10 | **The `mover` fixture is a renderer.** An arm (`arms.mjs`, hashed, off the campaign list) wrapping production's R5 move over the forced 2D route: it honours taps, subjects and subject-null views, real cameras and generations, draws qualifying ink, and carries the plants as mount options; it runs beside a clean mover through the same B3/B4 reader. It says nothing about the product. A motion-required path never takes S11's bypass. |
| S11 | **Arms without a move** (today's `canvas`, `webgl`, `cytoscape` arms until part 2) are declared instant per arm: their first focus frame is `finished`, so B3r = B3m there. The step-4 pilot record stands at its bytes; a later R5-vs-instant pilot is not feature matched and is never run as one. |
| S12 | **Pilot and BM6.** The pilot's selection reads B3r's clauses and reports B3m measured, keeping its prezoom camera per pair. BM6 times release → first eligible draw mark on both sides of a pair, never P2 on the traced side alone, each side's setup awaiting S1's finished-draw signal (R1), as the pilot's pairs and B2's focus setup do; a run without a qualifying BM6 at 375 marks its B3 and B4 claims diagnostic. `--keep-traces` keeps each B3/B4 trial's raw events and motion record, refusals included. |
| S13 | **Red first.** Each S1 defect (the clock recompute and the finished-draw signal included), S3's non-vacuity, S4's onset, S5's end and tail, S6's anchor, S7's validity rules, S8's premise and latch, and every S9 control with its witness red on today's grader (`wip/b3s-red`), then green; Stryker over the touched readers, survivors ruled by a non-author. |

## Prediction for the first run of record (scientist-23 R3, a diagnostic, never a gate)

On the closed-lid Mac (60 Hz, 4× renderer main, the 300 ms ease-out), each complete cell's median paired M − R lies in
[15T, 20T] ~250–333 ms, both B4 cache states included. Outside that band, or frequent R = M, refutes the smooth-path
reading, not necessarily the instrument; the first report splits at the marks (terminal time right but late presentation
→ scheduling; late first positive p → motion start; p advancing without visible change → a failed record; R = M with
many unpresented draws → a freeze candidate) and keeps every trial.

## Build

`tools/layout-budget/move.mjs` (S1, S2, S4–S6 pure: `motionFaults`, `moveEnds`, `travellers`, `heldFrames`, the declared
clocks), `move-gold.mjs` (S3's gold + non-vacuity, S4 + S6's `seenMoving`), `p1.mjs` (S1's record + finished-draw signal, S8's latch), `page.ts`
(`trial`, `selected`, `reel`, `plantMove`), `arm-mover.ts` (S10), `tools/layout-budget.mjs` `moveTrial` (B3, B4, the pilot's
selection), `moveCell` (S3), `moveWitness` + the controls (S9).

Readings of the rows the build fixed, none loosening one:

- S1: `motion()` counts `show`s, as the page does, so a record names its draw's generation or refuses. The recompute = the
  frame's `p` inside [p from the call's return, p from its entry], and one start for the whole generation: every moving
  frame's `T − 300p` agrees to 1e-6 ms, so no frame-by-frame drift hides inside a long call.
- S3 runs inside every B3 or B4 run, before its real trials, on the run's own build, so no stored record can go stale; its two
  lies run before the controls. Its frames are the composites the draw callbacks left (every graph canvas read back in
  the callback), its bar = no solid pixel outside a 1 px band and the labels' boxes off the gold by more than 1 code, none
  undecided, at least a tenth of the canvas read, and `INK` = 4 pixels of the subject's dot at least 16 codes off the
  pre-tap frame at the first moved frame.
- S4 + S6: **B4r = the first presented frame that shows SOME member's motion**, and B3r the same over the tapped target alone:
  a concept in the canvas at both ends that shows >= `INK.pixels` of its dot at the frame's own progress inside its disk by 1 px,
  under no label box and no dot painted after it — production's order, fill by fill as the full layout first shows each — and
  outside every disk its fill stood on before the tap, by 1 px (`move-gold.mjs` `seenMoving`; so >= 2 device px of travel).
  S6 named one anchor, the farthest traveller, and never read whether it can be seen on the way: `concept:opioid-therapy`'s,
  `kidney-stone-pain`, passes under other concepts' labels, so S3's film read `subject: 0 pixels of fresh ink at the first moved
  frame, not 4` at p 0.302 and that set's B4 could only ever read diagnostic; `family-union:cdc2022-opioid-rec02` holds no member
  seen at every one of 36 steps on either canvas. The two ends differ: over 60 Hz frames the anchor first shows up to 7 frames
  after the set does (rule-union rec02: frame 1 against 6 at 375 and 8 at 320), so each trial keeps the anchor's reading beside
  its first end (`anchor`, logged as measured).
- S1: one start inside the call stands behind every frame of a generation (`startsOf`): a frame at 0 bounds it from below, one
  at the end from above, one between names it, all to 1e-6 ms. Only the `unfinished` plant's cap takes a rounding under it as
  the cap (`(start + 299.7 − start) / 300` reads 0.9989999999999994 at `start` = 2643.7).
- S3: the film's ink = `changedInk` over those same new pixels, so a dot uncovered or recoloured where it stood counts nothing;
  it is taken again, three at most, only when its one fault is `the move drew no interior frame` (`films` counts them).
- S9: a witness is read within each trial, all planned trials complete: the frozen start = a focus frame presented at p 0 at
  least 200 ms before the first motion; a long move = the finished end at least 1,000 ms after the first motion. The rows'
  absolute times (≤ 100 ms, ≤ 1,000 ms) would leave a run whose clean first motion sits near its bound without a verdict: ten
  trials at even odds all pass once in 1,024.
- S9: `unfinished` holds the adapter's next frame request 1 s after its `show` and answers it when the plant ends; dropped, the
  adapter waited for it for ever and the reset after the trial never drew.
- S5: the capture waits 700 ms past the finished draw, since its 500 ms count from the presentation.
- S7: a trial sent exactly 2 pointer events (B3) or none (B4); an extra view or event refuses.
- S9: the `mover` takes its plant from the view after its warm-ups on (a handle method, not a mount option: a warm-up under
  `unfinished` would never finish), and holds `performance.now()` still inside a planted `show`, so its declared clock is
  exact. Controls measure opioid therapy alone; the missing-frame control stays on the arm the run times.
- S10: the `mover` runs production's default route, not the forced Canvas 2D one the row names: S3's bar is exact, and the
  Intel GPU's Canvas 2D raster leaves 4–5 solid pixels of a clean frame off the gold (`control move clean 320: pixels: prior
  (draw 2, p 1.0000) 5 of 271635 solid pixels off`, the first panel run), as K3 reads that arm `measured` alone. On the
  WebGL route its `stale` lie paints the kept picture, both layers of it, over the label canvas.
- S9 (`msl`): its `stale` lie stands on every moving frame (`staleFrames`). It stood on the first alone, which the film calls `onset`
  only where that frame already shows the subject's travel: the host's pace chose. On the Mac the first came 9.6 ms in and the film
  refused the lie as `pixels: before (draw 3, p 0.0320) 11833 of 200369 solid pixels off`, while the control asks for `pixels: onset` →
  `CONTROL DID NOT FIRE: control move stale 320`, the first run of record over at exit 3 with no claim read (`6f89e12`, 12-24 20:22 UTC).
- S12: a run without BM6 at 375 reads every B3 and B4 claim `inconclusive` (`diagnostic`). BM6 itself is pooled, read both ways and
  read first since `bmp` (`.agent/contracts/bmp.md`).

## Appraisal as built (scientist-25)

Read over `move.mjs`, `move-gold.mjs`, `arm-mover.ts` and the harness before any run of record; each row ruled by MAIN: adopted.

| id | finding | repair |
|---|---|---|
| A1 | fail(high): the set's first visible member is not S6's fixed anchor, and the picked dot can be covered — at p = 10/300 on 375 the family union's `topical-NSAID` shows 195 pixels in commanded order, 0 in production's paint order | S6 restated, the anchor reported beside it; dots in production's order; ink a same-fill dot stood on is not new |
| A2 | fail(high): `changedInk` counted recolouring: a synthetic replay of the p = 0 frame, no dot moved, read 316 pixels, 0 of them outside the old disks | the film counts over the reader's own new pixels |
| A3 | fail(med): the retry could bury a move that never ended | the interior frame alone; `motion: never finished` read off the film's own wait |
| A4 | fail(high): p = 0.9999995 held at 400 ms passed as honest and put the end off to 500 | one start for every frame, bounded at 0 and at the end |
| A5 | fail(med): absolute first-motion witnesses censor a slow but usable host, and 9 of 10 trials could fire | within-trial delays, every planned trial complete |

Residual, unmeasured: the film speaks for its own draws, not for the timed trial's; co-presentation stays declared (g4i W4).

## Red witnesses

`git show a05b4a6` (`wip/b3s-red`; `pnpm exec vitest run tests/zz-b3s-move.test.ts tests/layout-budget-motion.dom.test.ts`):
33 of 34 cases of the pure suite red with the split's readers set to the one endpoint this unit replaced (the honest record alone reads clean
there), 5 of 5 of P1's on `d00abac`'s wrapper. `6ff7a78` (same branch; `pnpm exec vitest run tests/layout-budget-move.test.ts`): 2 failed |
40 passed — the anchor's onset (`expected [ 'a', 'a', 'a' ] to deeply equal [ 'a', 'b', 'a' ]`) and the rounding under the cap (`expected
[ 'clock (draw 11)', …(2) ] to deeply equal []`). `e44fbb2` (same branch, same command): 1 failed | 41 passed — a dot
1 px along read as shown (`expected [ Array(120) ] to deeply equal [ false, false, false, false, …(116) ]`). `c500d07` (same
branch, same command): 4 failed | 39 passed — A4's late end (`expected [] to deeply equal [ 'clock (draw 11)' ]`), the missing
anchor and first progress, A1's paint order (`expected [ 'a', null ] to deeply equal [ null, 'c' ]`), A2's recolour (`expected 256 to be +0`). `msl`: `ab3533c`
(`wip/msl-red`; same command with `-t "S9 the stale lie"`): 1 failed, the lie on the first moving frame alone (`expected [ true, false,
false, false, …(2) ] to deeply equal [ true, true, true, true, true, false ]`).
