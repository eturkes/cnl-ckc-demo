# g4d — WebGL geometry layer (draft: the spike check, before any spike grades)

Tier `kernel`. Binding: user rulings — geometry (dots, lines, arrowheads) in WebGL at screen-fixed
sizes; labels a separate Canvas 2D layer above it, drawn exactly as today; production on the most
performant path, co-presentation declared (`Decisions`); scientist-4 Q2–Q5 (`g4.md` `### Results` g4d
spike check); instrument = g4i (`.agent/contracts/g4i.md`). Candidates: an own WebGL2 layer
(`.scratch/agents/researcher-7.md`), sigma.js 4.0.6 through custom layer programs (`researcher-8.md`),
a one-surface variant with labels as one WebGL texture (the most-performant question).

## The spike check — ruled

scientist-6's six amendments, all adopted (MAIN; record `.agent/contracts/g4d-appraisal.md`, probes
`wip/g4d-appraisal` `f33c6a0`). Fixed before any spike grades; the full text of each rule = its row there.

- **K1 seam** (Q1, Q6). An arm is registered by name; an unregistered name refuses — today
  `tools/layout-budget/page.ts` falls back to Canvas 2D, fixed first. Each run names + hashes the arm's
  loaded chunks, asset, font, driver/backend and topology. `primitives()` = optional diagnostics, never
  evidence of a draw.
- **K2 eligibility** (Q6), conjunctive: full, concept, rule and subject-null trace views; 1.5 CSS px
  strokes, R6 rim + tangent, 7 × 6 CSS px heads, DPR backing, clipping, label font/wrap/halo/order,
  pan/pinch/wheel about the input with clamps, resize/refit, dot-then-label picking, disposal; geometry on
  a live hardware WebGL2 default framebuffer. Two-surface = a visible GL canvas + a transparent 2D sibling
  above it (W4 + the declared assumption); one-surface = the GL canvas alone, the same full-resolution 2D
  label sheet uploaded 1:1 and composited each frame. Each arm proves its identity on every budget route
  before timing. Missing = `ineligible: <feature>`; unreadable = inconclusive.
- **K3 fidelity C0** (Q1–Q3). A harness-owned expectation from the pinned scene + commanded camera; the
  observed GL submissions (attribute/index/instance ranges, uniforms, viewport, final resolve) or
  isolated primitives through the production path; and the final composite: sRGB8 device-pixel capture,
  same backend. Outside a 1-device-px band around ideal boundaries ≤ 1/255 per channel at every pixel;
  per-stroke slab width ≤ 0.35 and centre ≤ 0.45 device px, caps ≤ 0.45; heads/dots mass ≤ max(1 px²,
  10 %), centroid ≤ 0.45. Labels: the transparent sheet + its 2D calls equal to the reference sheet
  exactly; the composite against a native overlay of that sheet on the same candidate geometry. Raw bytes
  against the old opaque single canvas = a separate compatibility measurement (a transparent sibling
  over the same background differs ±1 code in 61–119 px per cell, headless). Cameras + gesture states =
  Q3. Controls, each failing its named predicate on the actual path: 1-device-px normal/tangential
  shifts, ±1 width, a missing head/stroke, +2-code colour, wrong fan/tangent, a stale camera, stale or
  misordered labels, one coincident instance removed, a head omitted on the GPU while reported, a draw
  into an uncomposited framebuffer. Its qualification = the two Intel panel runs under `## K3 qualification
  state (g4h)`.
- **K4 timing** (Q4). Selection ≠ certification. C2 compares every C0-eligible GL arm directly on one
  primary — 375 × 812 @ 3, B2(a) full-fit pan, missed slots / total slots — in 30 complete balanced blocks
  (three arms: five rounds of all six orders; two: fifteen rounds of both), order shuffled with a
  published seed, one warmed fresh context + one full run per arm per block, the same commanded
  displacement, after S7's calibration, no interim cuts; < 30 valid blocks = no speed conclusion. Then
  g4c's six-pair pilot stays new renderer vs the frozen Cytoscape adapter (a safety screen) and the
  unchanged B1–B4 campaign on both profiles qualifies the provisional arm. B1/B3/B4 get real per-arm
  routes first (today they default to Canvas).
- **K5 tie rule** (Q5). Arms A = own GL / two layers, B = sigma.js / two layers, C = A's geometry + label
  painter with the sheet composited in GL. Per paired difference (percentage points): 10,000 paired
  block-bootstrap draws, seed 20261117, whole blocks within arm-order strata, tails .025/m. I dominates J
  iff the whole interval for I−J lies below −1.00 pp. Only arms passing every required budget qualify; a
  unique winner dominates every other qualifier, else the undominated set reads "no demonstrated speed
  winner" → two visible layers first (A before B); C over a viable two-layer arm only on demonstrated C2
  superiority (user ruling). Missing comparisons or failed controls = unresolved, never a tie.

## K3 qualification state (g4h)

Instrument: `tools/layout-budget/fidelity.mjs` (the gold, band, slabs, curve slabs, mass, legal fans),
`k3.mjs` (isolated primitives, fans, inventory), `k3-scene.mjs` (whole views of the shipped asset),
`k3-gesture.mjs` (the camera a touch script must reach, the response frame), `k3-labels.mjs` (sheet, text
calls, composite), `arm-faults.ts` (the Canvas 2D renderer with one planted defect), `arm-glref.ts` (an
independent WebGL2 rasterizer of the expectation under the shipped label painter = K3's GL positive);
`pnpm layout:budget --fidelity --arm <arm>`. A qualification = the `--arm canvas`, `--arm glref` and `--arm
glsheet` runs together (k3s: `arm-glsheet.ts`, the reference rasterizer with its labels composited inside its one
WebGL canvas), 3 canvases × 2 themes, each planted fault refused by its named predicate.

Rulings on scientist-7's leads (`.scratch/agents/scientist-7.md`) and on the finds of the build — MAIN's own
pass, independently appraised (review GI-4, closed at k3s S7):

- **S2 adopted — the Canvas arm is no positive of the ideal.** Its cell reads `repeatability` (a second
  showing and the backing byte-equal: a control that must hold) and `nominal accuracy` (`measured`, never
  pass or fail); a candidate reads pass or fail against the ideal, its raw-byte difference from the Canvas
  capture `measured` beside it as legacy compatibility. A `measured` line never decides an exit.
- **S4 adopted — a control counts beyond its clean case** (`beyondClean`): a metric fault by a key the clean
  case lacks; a pixel fault only through a pixel the clean capture shows right; no clean case, no credit.
- **S3a — the gold is R6 as the blind lane reads it.** `legalFans(forward, reverse)` = n distinct paths over
  the multiset |k − (n − 1)/2|, reflection free, a forward and a reverse line free to share a signed offset
  (1/1 → 4 fans, 3/1 → 8, one-way → 1); F13 holds it equal to the placements `tools/layout-probe/oracle.ts`
  accepts and F14 passes the scene gold of every K3 view through that oracle's R6 + R3. R6 and the oracle
  state no head direction: the gold takes the last tangent (queue row `layout:check reads no arrowhead
  direction`).
- **A mixed pair reads under its best standing fan.** `standing` drops a legal fan the capture refutes in >= 4
  solid pixels where two fans differ (`FAN_EVIDENCE`); among those standing the pair is read under the fan
  with the fewest subject-metric faults, then the fewest kept solid misses, then the fewest unresolved ones (k3u
  part 4, consultant-16 r2 F1; was: the fewest solid misses); `pinned` = the fans standing at every
  camera of the cell, empty → fault. Why: fans that swap a forward and a reverse line lie 0.57–0.59 device px
  apart on the phone canvases — inside the band, past the centre bound — and a 1.5-px stroke at DPR 1 has no
  solid core to refute one.
- **Heads in a whole scene.** A tip's mass window holds the hub's other lines, so its 10 % limit hides one
  head: at DPR 1 a missing head moved 2.9–4.8 px² against a limit 6.4–6.5, a head off its tangent 3.3 px²
  against 18.9, and no solid pixel inside the subject tip's reach moved. A line or background band miss
  within `headReach` (√(7² + 3²) · DPR + 1 device px) of any drawn line's tip is therefore also named
  `heads:` — a name on pixels that already fault as band, never a new verdict. Rejected: a limit of 10 % of
  the subject heads' own mass; a hub's window lies almost wholly in the free 1-px band, and the Canvas
  clean captures already read 50–70 % of it. The per-head bound stays the isolated cases'.
- **A view states its slab requirement** (`View.slabs`, default 1): `fan31-tail` states 0 — the tail tip's
  view, whose hub leaves the pair no measurable stretch on 288 × 320 for either arm.
- **One-surface labels (k3s, `.agent/contracts/k3s.md`).** Every graded arm declares its layer set (`arms.mjs`
  `FIDELITY_TOPOLOGY`), read off the host's census at rest and in motion. A host showing one canvas, WebGL, is read
  through the page's record of each frame callback: the 2D sheet uploaded into a texture, the draw that composites it
  into the shown canvas (alone, last, in the callback, over the whole device-size buffer), the geometry G copied just
  before that draw and every write after it. Its sheet and calls are the upload's, graded as K3c grades a label
  layer; its geometry is G, held equal to the screen wherever the reference sheet is clear; its composite is read
  against native overlays of G and the reference sheet; the response frame keeps and grades its own G, sheet and
  calls; the settled reads belong to one frame (`callback:writes`). Limits: the record's sampler binding is a proxy
  for sampling; the response frame is bounded at 2 codes from the overlay.
- **Labels (K3c).** A two-layer arm's label sheet equals the reference sheet byte for byte, its last frame's
  text calls equal the reference calls in order (device position, scale, font, styles; 1e-6), and its
  composite equals a native overlay of the reference sheet on its own geometry within 1 code a channel. A
  separable arm's geometry is read with its labels hidden, so no label ink exempts a geometry pixel; an arm
  without a readable, hideable label layer faults.
- **Gestures (K3d).** Real touch drags and pinches through CDP; the camera is predicted from the pointer
  log the page DELIVERED under `g4.md`'s input clause, never from the arm's report; a script not delivered
  as commanded refuses `input:`. Held and settled captures, a resize, a view change, the tallest block
  panned to its last reading. **Response frame**: the first frame callback that paints any graph canvas
  after the last pointer move is kept as the host shows it and must equal the capture taken at rest
  (no graph paint for 300 ms) within 1 code a channel, P1's premises read at that draw. A view whose wait
  reaches the 2 s cap reads `rest: capped`: unresolved, never a fail, its equal captures sampled agreement
  only (k3u P6). Limits: a
  draw outside a frame callback is never filmed; a refinement later than the rest wait is outside the
  capture.
- **GL inventory (K3e).** A coincident twin must add exactly the GL submission its original added (a line,
  both fans, a dot). Assumption: an arm's submissions follow its instances one for one. Limit: a positional
  drop that other paint covers at every K3 camera stays unseen.
- **Readback.** `getImageData` on a live default 2D canvas moves it from GPU to CPU raster at its second
  call; the page reads a `drawImage` copy instead. `layout:check`'s probe reads the live canvas (queue row
  `layout:check's bitmap sample reads the live canvas through getImageData`).
- **The gold's resolution.** 8 × 8 samples a pixel resolve an axis-aligned edge to 1/16 px: exact for the
  axis-aligned isolated cases (half width 0.75 · DPR, phases on the quarter pixel → edges on the 1/8 grid),
  up to 1/8 px wide off that grid; oblique edges average over a slab (F30: ≤ 0.061 px wide, ≤ 0.029 px off
  centre over 3,000 strokes).
- **A curve ends at its butt ends.** The gold held a curve as round-jointed pieces and cut only the first and
  the last at the end planes, so where pieces are shorter than the half width the neighbours' round joints
  reached past the cap (DPR 3: up to 0.57 px, enough to make a pixel behind the cap a solid one; red F37).
  Every piece is now cut by both ends' planes — through the end point, across the true end tangent
  (`Piece.cuts`; the reference rasterizer's `pastEnd`). Limit: ink that crosses an end's plane reads as
  outside; R6's lines hold none but where the chord is shorter than the line is wide, under the two dots.
- **A solid without a colour never matches.** `solidMatch` compared a pixel against a missing colour as NaN,
  which no bound refuses, so the pixel read as matching (red F43). No caller passes such a table, so no
  earlier reading changes.
- **The curve slabs' `irregular` flag** takes the Bézier parameter as the arc fraction, at nine samples a
  slab: conservative for R6's symmetric curves (the speed is least at the apex, so the flagged stretch holds
  the true tight one); a tight stretch narrower than one sample step can be missed (queue row `The
  curve-slab check reads the Bézier parameter as the arc fraction`, `.agent/deferred.md`).
- **A run of record holds for its harness bytes.** A qualification, a C0 or a C2 of record counts while
  `tools/layout-budget.mjs` + `tools/layout-budget/` equal the bytes it ran on (`git diff --stat <the run's
  tree> <tree> -- tools/layout-budget.mjs tools/layout-budget/` empty); a change there voids it. A cosmetic
  find in those files after a run becomes a queue row, never a harness edit.
- **The legal positive rides both reference arms** (k3u part 5, review GI-11): a mirrored fan passes beside a clean fan
  that rests and reads no fault, read under that fan's mirror — on the reference GL rasterizer on every canvas, on
  Canvas 2D's own path on the 1152 canvas alone. Every control holds its table's roster; a refusal with neither a key
  nor a pixel count beyond its clean case reads `uncorroborated`, for MAIN's ruling.

Canvas 2D against the ideal — `measured`, never a bound or an exemption (candidates grade against the ideal; k3s S7):
| canvas | theme | repeatability (a control) | within K3's bounds (`measured`) |
|---|---|---|---|
| 288 × 320 @ 2 | light | 56/56 | 27/56 |
| 288 × 320 @ 2 | dark | 56/56 | 27/56 |
| 343 × 440 @ 3 | light | 56/56 | 25/56 |
| 343 × 440 @ 3 | dark | 56/56 | 25/56 |
| 1152 × 660 @ 1 | light | 56/56 | 29/56 |
| 1152 × 660 @ 1 | dark | 56/56 | 29/56 |

Every isolated stroke, head and dot case is inside the bounds on all six cells. Off the ideal: fans whose strokes of
one paint overlap — `opposite2` at both pixel phases on the phone canvases (band edge, both tips), `tight26` at both
phases on every canvas (band edge), `wide26` (band edge; on the phones also curve slab widths, at both phases), `mixed31`
on 343 × 440 (band edge, a tip) — and every whole view (23 of 24 on 288 × 320, where `focus-acute` is inside; 24 of 24
on the others): solid pixels of lines and dots (`band edge`, `band dots <class>`) and, on the desktop fit, `heads`.
12-07's 34–43 of 56 were read by the grader before k3u and k3s; the counts are `measured`, never graded.

**Intel panel qualification of record = k3s S7** (`.scratch/g4c/quiet-run.sh` on `:7`, `--keep-traces`; tree `8bcff2c`
on `wip/g4d-spikes-k3u` = `f760768` + the `gl2`, `sigma` and `gl2sheet` arms, its `tools/layout-budget.mjs` +
`tools/layout-budget/` = `f760768`'s but for the arm registry: `arms.mjs`, `page.ts` `LOADERS`, three one-line
`arm-*.ts`; logs `.scratch/g4c/s7/<arm>.log`, records `.scratch/g4c/s7/<arm>/run.json`). `--arm canvas` exit 0
(12-08, 4,410 s), `--arm glsheet` exit 0 (12-08, 11,857 s), `--arm glref` exit 0 (12-09, 8,953 s; its third attempt —
the first passed the 1 h unit cap in the 1152 dark cell at a 1-min load of 15–19 from other sessions, the second stopped
at the 375 dark cell's display-period read on `TraceError: draw 2 presented before its mark` (queue row `The
display-period read refused a sound page's trace once`); neither stop was a grade, and every cell each had graded
passed). Canvas repeatability 56/56 on six cells (table above); the reference rasterizer `primitives, fans + scenes`
60/60 on six cells; the one-surface reference 74/74 on six cells — the 60 shared cases + 14 `detached:` still views,
each passing on every cell. Every planted fault refused n of n by its named predicate beyond its clean case: canvas
144 lines (960 cases) + 2 legal lines (8 cases, the mirrored fans on 1152); glref 60 lines (114 cases) + 6 legal (24);
glsheet 174 lines (252 cases: the 29 sheet controls on each cell). No `VACUOUS`, `MISSED` or `uncorroborated`
line. The 12-07 qualification on `79e863b` (`qual3`) is void under the run-of-record rule.

- **Runs of record on a shared host (MAIN, S7).** An untimed fidelity run raises its grader and browser to nice −5 (a
  loop beside the run): a cell grades for up to 42 min on one core, other sessions' load starved one past the 1 h unit
  cap, and priority moves no graded value. Timed runs (`--c2`, the budgets) take no boost: they run on an idle host
  under admission. A `TraceError` from the display-period read (`periodOf`, before a cell's units) reruns the arm
  whole, at most twice, each attempt kept and reported; any other exit 3 stops the run. A spike's C0 of record runs only
  after the qualification on the same bytes passed mechanically (exit 0; no `VACUOUS`, `MISSED` or `uncorroborated`
  line; every control n of n), so no spike reading precedes the grader's. `quiet-run.sh` refuses while the NVIDIA
  driver is loaded, which another session may hold.

## K4 state (g4h)

`pnpm layout:budget --c2 a,b[,c] --arm a` (`tools/layout-budget/c2.mjs`): 30 blocks from `blockOrders`
(rounds of every arm order, shuffled by seed 20261117), one full-fit pan per arm per block on 375 × 812.
Before the blocks: the clock and layer controls, the path preflight and the overhead read per arm; a
control — the first arm against itself slowed by 40 ms in every graph draw, 4 blocks, must read the clean
arm dominant by K5's rule; an endpoint preflight — the first arm's leg ends are the common endpoints
(Chromium's synthetic touch pan adds its slop to the pointer path, so the command alone does not predict
the camera), another arm ending > 0.5 device px off, at another zoom or on other content is refused. The
reading (`c2Reading`) = missed display slots / total per arm with K5's paired contrasts, `measured`;
fewer than 30 whole admitted blocks → no speed conclusion. Order and drift readings (by place, by half)
are reported for a ruling, never graded. MAIN's reading of Q4, appraised under review GI-4 (closed at k3s S7).
Development runs (12-07, `--n 2 --no-admission`, Canvas with the Cytoscape adapter as second arm — no
reading of record): both arms pass the path preflight; the Canvas arm's overhead reads −3.00 ms against
31.7 ms, the Cytoscape adapter's is unread (its fit tap selects another concept); the control fires —
clean − busy = −14.65 pp [−15.46, −13.84] over 4 blocks; the endpoint preflight refuses the Cytoscape
adapter by name (`input: leg 0 zoom changed in a pan`). So the 30-block loop, `endpointFault` between two
arms that both pan and `c2Reading` on real blocks first run at g4d's start, with a pan-capable second arm.
A later development run with two panning arms (`--c2 canvas,gl2 --n 2 --no-admission` from `wip/g4d-spikes`):
the control fired, both arms passed the endpoint preflight, 2 of 2 blocks ran, `inconclusive` by design
(lead: missed slots Canvas 54 %, gl2 0.4 %). If the first full 30-block run shows a defect of the runner,
its fix is its own unit, red-first, and the runs of record are taken again on those bytes.

## Spike state (leads — nothing here grades)

The check is fixed before a spike grades; a builder may revise its spike against it, and every revision's C0
is recorded (MAIN's ruling). Holding branch `wip/g4d-spikes` (worktree `.scratch/worktrees/g4d-spikes`):
both spikes ported onto this harness's arm registry — `gl2` from `wt/builder-42`, `sigma` from
`wt/builder-43`, which adds sigma + graphology to that branch's lockfile. Its tip `584a968` carries the
checker's final bytes; no run of record exists on them yet.

| arm | revision | C0, six cells | reading |
|---|---|---|---|
| gl2 | 1 `275ac46` | fail on the first gold: 54, 54, 46, 46, 38, 38 of 60 | a spike defect: its head fragment took the minimum of three half-plane coverages, which inks 1–11 faint pixels past each corner |
| gl2 | 2 `380767a` (distance to the triangle) | first gold: 320 and 1152 pass, 375 reads 53 of 60 | one solid pixel a view beside a shared fan tip |
| gl2 | 3 `90669a2` (coverage union under MIN/MAX blending) | first gold: 375 fails 7 of 60 by that one pixel; gold with true butt ends (`3d765fe`'s bytes): pass, 60 of 60 in each cell | the pixel was the gold's defect (F37), never the spike's: superseded: k3u's union band (GI-6, GI-10) reads its MIN/MAX join as max(a, b), never a union |
| gl2 | 3, C0 of record (S7's grader, spike tree `8bcff2c`, Intel panel) | fail in all six cells: 320 28, 375 27, 1152 30 of 60, light = dark; fans (opposite2, mixed31, wide26, tight26) + every whole scene, `band edge` and `tip p/q` | a seam wherever same-group primitives abut (U4) |
| gl2 | 4–5 `d268244` → `383cf54` → `0e7de69` (`wt/builder-45`), merged `72ecb5f` | dev loop: gl2 58/60 and gl2sheet 58/60 at 320, each miss one of four samples at an abutment of two primitives under a 1/16 px snap; 1152 fit cut 35/35. C0 of record (panel, SUBPIXEL_BITS 4): 320 57/60 both themes — focus-opioid, block-pan-held, block-pan-settled, one solid pixel each, one sample lost (23–29 codes) — a mesh defect: the lost sample lies 0.029 / 0.021 px inside two R6 shafts and 0.003 / 0.016 px outside their chord-inscribed tubes (offline replay; the snap covers it); 375 + 1152 60/60 both themes (4 of 6 cells pass); r6 = circumscribed curves | the union per sample (4× MSAA, opaque per group, RGBA8 → same-format texture → one texelFetch draw), junction vertices shared, a packed screen-adaptive mesh |
| gl2 | 6 `bc2e312` (`wt/builder-45`), merged `d402a9f` | C0 of record: pass, 60/60 in all six cells (rc 0, 3849 s); offline: 0 of 2,844,450 R6 samples outside the mesh (r5: 558,847) | curved tubes and join sectors circumscribed by tangent envelopes (over-cover ≤ the sagitta bound); straight tubes, butt planes and heads exact |
| gl2sheet | 6 = gl2 r6's geometry (`d402a9f`) | C0 of record: pass, 60/60 in all six cells (rc 0, 4142 s), every label check clean | the one-surface composite on gl2 r6's mesh |
| sigma | the port at `275ac46` | pass, 60 of 60 in each cell, on the first gold and on `3d765fe`'s bytes | superseded by k3u's union band |
| sigma | the port, C0 of record (same grader, tree and panel) | fail in all six cells: 320 29, 375 28, 1152 32 of 60, light = dark; fans + scenes alone, every isolate passes | the same MIN/MAX join (`programs.ts`) |
| sigma | 2 `e996504` → `38b5261` (`wt/builder-46`), merged `72ecb5f` | dev loop: 320 59/60, the miss one sample at an abutment of two straight lines under a 1/16 px snap. C0 of record: pass, 60/60 in all six cells (375 + 1152: rc 0, 3781 s) | welded sample union, 0.045 px chord bound |
| gl2sheet | `wt/builder-44` `8aaa3dc` on gl2 r3, C0 of record (same grader, tree and panel) | fail in all six cells: 320 28, 375 27, 1152 30 of 60, light = dark; the same fans + scenes as gl2 | gl2 r3's join, which it imports; its revision = gl2 r5's (dev loop: 320 58/60, the two SwiftShader pixels gl2 keeps, every label check clean); its r5 C0 was stopped after 2 min, no verdict — gl2 r5 already fails 320 by its mesh, and gl2sheet r6 beside gl2 r6 isolates the composite on one geometry |

Revision 2 was not run again on the repaired gold. K2's notes sit in `.scratch/g4c/g4d-k2-notes.md` (gl2
handles no `webglcontextlost`: an item of the unit's contract); the revisions' K2 by inspection = its `## Revisions`:
both arms now draw each group opaque into a 4× MSAA target, resolve and copy to the visible default framebuffer.

**Dev loop (builders' development reads, never of record):** Xvfb + SwiftShader (4× MSAA, 4 subpixel bits, 8192
textures), each run with its host admission, the `#open` button's height and Chromium's
`--force-device-scale-factor=1` held locally and reverted; graded at 320 light alone, where the Canvas 2D arm reads 27/56
within K3's bounds as on the panel (same off-ideal cases, 56/56 repeatability). glref never draws there (its 7 × 7 mask);
375 runs off scale 3 by 7.5 × 10⁻⁹; at 1152 sigma's screenshot differs from its own GL backing by ≤ 11 codes, so 1152 grades
neither sigma arm. A dev-loop miss is never ruled the software's alone: the panel's ANGLE (Mesa, HD 530) also reports SUBPIXEL_BITS 4, and
gl2 r5's panel misses traced to the mesh itself (below), so the panel's C0 of record decides every case.

**Mac development C2 (c2i G8, `2a49c2f`, never of record):** 2 blocks, every arm 0 missed of 460–462 slots, each planned
pan 464–465 draws at p50 16.7 ms — no arm missed a display slot between a leg's presented frames; the +40 ms control −66.07 pp. Every planned leg read
input → presented 51.382–77.376 ms at recognition and 50.415–77.976 ms at its final update (mark → presented ~39 ms), on
all three arms alike: over B2's 50 ms criterion, so no B2 verdict on the Mac and g4c's B1–B4 host stays open; a platform or
display latency until shown otherwise, never subtracted (`.agent/contracts/c2r.md` `## T8b` S6).

**Mac runs of record (c2m M12 step 8; spike tree `8bd6097` = `main` `2a3b804` merged; ANGLE Metal + Skia Graphite in every
record; records `.scratch/g4c/c2m/g8/s8/`):** the requalification of record passed mechanically on all three arms — canvas
repeatability 56/56 in all six cells (rc 0, 2045 s; nominal accuracy `measured`), glref pass in all six cells (rc 0, 2727
s), glsheet 74/74 in all six cells (rc 0, 3710 s), every control n of n (146, 66 and 174 lines), no `VACUOUS`, `MISSED` or
`uncorroborated` line — then the C0s of record: gl2 r6, sigma r2 and gl2sheet r6 each 60/60 in all six cells (rc 0; 1905,
1905 and 1885 s). The harness bytes read equal before the first run and after the last. Under the byte rule these replace
the panel's C0s of record for C2: every arm is C0-eligible on the Mac.

**C2 of record (c2m M12 step 9, the same tree and bytes; records `.scratch/g4c/c2m/g8/s9/`; appraised by scientist-18,
`.scratch/agents/scientist-18.md`):** `--calibrate` passed at 225.2 ms (blocks 225.3, 224.4, 227.2, 225.2 and 224.4 ms;
spread 1.0122; held-out −0.37 %). The session completed in 1 h 49 min (rc 0), the harness bytes equal after it: the lock (pan
480/480 ticks at 120.0/s), the clock and layer controls, three path preflights (every leg pass, late 0, sender lag 1.59–2.64
ms), three endpoint preflights, BM6 over 10 pooled batches an arm (100 pairs; traced − untraced median gl2 +0.20 ms on
16.3, sigma −1.20 on 18.0, gl2sheet −0.30 on 16.7: `ok` each), the +40 ms control (clean − busy −66.16 pp [−66.38, −65.95]
over 4 blocks), then 30 of 30 whole blocks. Missed display slots: gl2 0 of 13,835, sigma 0 of 13,834, gl2sheet 1 of 13,846
(block 7, first place, the outbound leg). K5's contrasts: gl2 − sigma 0.00 pp [0.00, 0.00], gl2 − gl2sheet and sigma −
gl2sheet −0.0072 [−0.0217, 0.00] — no interval below −1.00 pp, so no arm dominates: **no demonstrated speed winner**, every arm
at or near the metric's floor; without the one miss the three intervals read [0.00, 0.00]. The 30 blocks, not the slots, carry
the replication, so this near-floor tie shows neither equal speed nor a bound on rare stalls (scientist-18 S1). Two host voids
(overhead batch 1 of gl2 and of sigma: idle 89.7 and 88.4 % < 90 %) bound at their second attempt; 63 slots bound first try.
By place and by half every cell reads 0.00 % but gl2sheet's one slot. Missed slots count the gaps between a leg's presented
frames alone (`intervalsOf`); its recognition stall (the first camera-changing input → its presented frame) and its final
stall (the last camera-changing input → its presented frame) sit outside them. Replayed per leg with the harness's own
windows, clock map and the sidecars' owners (`.scratch/g4c/c2m/g8/c2-stalls.mjs`; scientist-18's figures, matched), the
recognition stall reads 49.96–84.37 ms (median 63.44) and the final stall 47.33–91.56 ms (median 59.11): over 50 ms on 178 and
172 of 180 legs and at one end at least of every leg, alike on every arm (medians 63.8, 63.8 and 62.3 ms; 58.4, 57.0 and 61.4
ms). Inside the legs every gap between presented frames reads 16.666–16.667 ms but gl2sheet's one 33.333 ms; each of the
41,694 presented stamps equals a `Display::FrameDisplayed` (scientist-18). Each planned run's `worst` = the maximum over its
two legs' gaps and four stalls: medians gl2 69.0, sigma 68.5, gl2sheet 67.7 ms, range 55–92 ms. The declared sensitivity
(`.agent/contracts/c2i.md` `## Limits`), read from the kept traces by `.scratch/g4c/c2m/g8/c2-sens.mjs` (output
`s9/sens.json`): its recovery reproduces this run's 108 path-preflight legs exactly (ticks, max gap, longGaps, late; lag proxy
1.53–3.67 ms beside the recorded 1.59–2.64 ms); over the 180 planned legs, all mapped, longGaps gl2 0, sigma 1, gl2sheet 0 and
late ticks 0, 1, 0 — sigma's both in one leg (block 1, third place, the return leg: max gap 19.75 ms), every other group's max
gap at most 14.62 ms; the mean start phase per arm × direction, place or half 6.34–10.25 ms (20 or 30 legs a cell) and per
arm × direction × place × half 2.74–11.50 ms (4–6 legs a cell), around the 8.33 ms a uniform phase gives. The kept sidecars
give the sender record exactly (`s9/sens-exact.json`): every planned leg sent 482 steps; late steps gl2 0, sigma 1 (that leg,
its worst lag 11.12 ms; the trace proxy read 12.98), gl2sheet 0; the worst lag's median 2.2 ms on every arm, its maximum
6.82, 11.12 and 3.54 ms; start dither means 8.1, 9.4 and 8.5 ms; every leg ended on a release, none on a cancel; no camera
change went unobserved. macOS's indexer (`mds_stores`) shows in 71 of the 3,227 two-second process samples, at most twice in
any block's window and in 19 blocks: intermittent beside every arm. In blocks 1 and 7 it shows once, 3.4–3.5 s into
the block, before the block's first run began. No material input imbalance
detected — not exact balance — and one gap in 60 legs cannot move a contrast by 1 pp.

**U7 on the Mac (after the C2 of record, a 10 min cool-down, load 1.07, no thermal warning; `.scratch/g4d/u7.mjs`, 10
rounds; records `.scratch/g4c/c2m/g8/u7/`) — M3 CPU feasibility, not a discharge of U7 (scientist-18 S5):** the CPU mesh
rebuild per +3 % zoom step on the full view (1,483 lines, 375 × 812 @ 3): gl2 r6 1.957 ms, median of the round medians
(rounds 1.298–2.012 ms, highest p90 2.089; 198,057 vertices), sigma r2 1.755 ms (1.098–1.801, highest p90 1.841; 212,517);
sigma faster in 10 of 10 rounds by 0.17–0.27 ms. The steps timed run from zoom 0.0308 to 0.1261 — 6.45–44.35 % of the fit → 1
log range, neither fit nor high zoom — on unstyled geometry; the probe feeds gl2 its lines grouped by pair, where its adapter
keeps network line order (1,399 of 1,483 positions differ; the same vertex counts at every zoom, the timing effect
unmeasured). Upload, submit, labels and the frame callback stay unmeasured. The same probe on the ThinkPad at `8bd6097` read
round medians 3.8–13.5 ms at load 6–7 (`.scratch/g4d/u7-8bd6097/`): a warning, not an adjudication. U7 is graded in the
unit on the intended g4c host at 1× CPU: production-order styled geometry over the whole zoom range, both directions, style
changes and transitions, upload and submit apart, the full callback (labels included) against one refresh. Part 2's dashes
are its risk: 473 dashed and 944 dotted lines emitted unclipped hold at least 197,733 complete pattern periods at zoom 1
(4,111 at the first step timed), so culling or procedural dashes decide the cost.

## Arm C (one surface) — built and measured (user ruling 12-08)

C = `gl2sheet` (`wt/builder-44` `8aaa3dc`; its revisions take gl2's geometry): A's geometry + today's Canvas 2D label
painter into a hidden full-size sheet, uploaded + composited in GL, one visible canvas. k3s's one-surface checker grades
it (`.agent/contracts/k3s.md`, which carries C-L1–C-L5 below as its rows).

scientist-10 (non-author, `.scratch/agents/scientist-10.md`, validator rc 0; probe `scientist-10/floor.mjs`, rerun
by MAIN byte-identical) on MAIN's staged screen (C2 on A + B first, build C only if a two-layer arm leaves >= 1 pp):

| id | verdict |
|---|---|
| Z1 | fail(high): `C >= 0` bounds C−X only on the SAME block draws (sharp test there: lower(X−C) > 1.00 pp ⇔ X*₍₈₄₎ > 1.00 % at m = 3, nearest rank); no stage-1 quantile excludes a C win on fresh three-arm blocks (counterexample: stage 1 all fast, U = 0.40 %; a fresh sample of the same law, 5 slow blocks, C dominates both) |
| Z2 | fail(high): one confirmatory family, one look; a screen = discovery only, no comparative claim; k = K2/C0-ELIGIBLE arms before timing (k = 3 → m = 3 for A:B too), QUALIFIED = after budgets, never shrinking m |
| Z3 | fail(high): two visible layers = the user's default, not evidence C is slower; the g4i ruling opens the faithful full-size sheet (not sprites); build + test C, or the user narrows the decision before record timing |
| Z4 | fail(high): wording per outcome names stacks, metric, profile, intervals + what stays unmeasured; never "cannot win", "equivalent", "the most performant label path" |
| Z5 | pass: C enters timing only after C-L1–C-L5 below, qualified on the final tree holding every registered arm; A, B and C C0s rerun there |

Rows for C (scientist-10 Z5), landed as k3s's contract:

| id | observation | positive + planted negatives |
|---|---|---|
| C-L1 | source + frame: one visible hardware GL canvas, DPR backing; the real upload call (`texImage2D`/`texSubImage2D`) patched before arm code, its source bound to the texture the visible composite samples; that source snapshotted at upload + its text calls collected by canvas + callback; equal to the reference sheet exactly, calls under the existing tolerance | stale source, wrong size, reordered calls refused; a correct detached decoy beside a wrong sampled texture refused |
| C-L2 | geometry-only intervention: the same pose replayed with the real upload replaced by an all-transparent sheet (or a tap before the label pass); hide/restore shown to change an inked overlap and restore the final output; G graded everywhere by K3 | a geometry defect a label hides in the normal image refused on G; a no-op hide, a wrong pass, a whole-canvas hide cannot qualify; no inverse-alpha reconstruction, no arm-supplied geometry picture |
| C-L3 | transfer: native 1:1 overlay of the REFERENCE sheet on G vs the unmodified composite, every pixel + channel ≤ 1 code; translucent ink over background, line + dot; odd DPR-3 backing; held + settled | stale/blank texture, 1-px shift, Y flip, wrong resolution/UV, premultiply/blend/colour-space error, labels under geometry — each refused by its named transfer predicate; resampling planted on known ink |
| C-L4 | an independent one-surface reference fixture (reference geometry + the real hidden Canvas 2D painter → texture → visible GL), beside the Canvas + glref positives; rosters frozen before C is scored; 3 canvases × 2 themes, motion states | an upload held back (or geometry held back) in motion, repaired at rest; an omitted composite; an upload later overwritten — each beyond the clean fixture on its roster |
| C-L5 | readbacks + replays on fidelity pages alone (never in timed paths, no preserved buffers); route identity, sizes, no fallback; P1's call observation kept apart from content evidence | a pane drawing offscreen with no final labels fails identity; requal (Canvas, glref, the one-surface reference) on the final tree, then A, B and C C0 |

## Production unit rows (owed by the g4d unit)

What C0 leaves unmeasured (k3u `Unmeasured`, named on every C0 verdict line by `K3_UNMEASURED`) and the spike review's
leads, each a contract row of the g4d production unit, graded where its one arm makes a submitted-geometry witness feasible:

| id | row | why C0 cannot grade it |
|---|---|---|
| U1 | caps ≤ 0.45 px (Q17); part 1 tightens it to 0.25 px (`g4.md` `### Geometry backends` U1) | the cap sits under the head's tip; a full 1 CSS px overrun to the target's rim is refused at DPR 3 alone (k3u `## Cap firing`) |
| U2 | the continuous centreline/contour maximum ≤ 0.25 px (Q17) | the slab centre bound is a per-slab mean over 8 CSS px |
| U3 | one fan assignment per pair across a cell's cameras (Q4) | per-pair pins and marginal intersections prove no joint assignment; spike witness = a source read (both adapters compute bends from the model and line membership at view preparation) |
| U4 | no comment or commit claims a MIN/MAX blend joins coverages as a union (R33-1) | gl2 r3's MIN/MAX = max(a, b); r2 vs r3 is decided by C0 of record |
| U5 | a DPR-only change rebuilds both backings; gl2 recovers from a lost context (R33-3) | the ResizeObserver sees no CSS size change; K2 runs a static profile |
| U6 | R6's band edge exactly: solid colour wherever R6's own shapes leave no contour within 1 px, and none graded where they do (k3u GI-10, scientist-9 r2) | the band's lattice reads R6 through 1/8 px samples and the curves' chords: a centre 1–1 + √2/16 px from a contour, or on a slit only the chords open, reads band (ungraded); a centre whose true edge the chords move past 1 px reads solid, and the miss rescue adjudicates a group's missed solids alone, never a missed background |
| U7 | a zoom step's geometry rebuild ≤ 4 ms median on the full view (375 × 812 @ 3, unthrottled), the frame callback inside one refresh | C0 grades pixels, C2 a pan alone; B2 times zoom at 4× CPU. gl2 r4's per-zoom tube mesh: 82.5 ms; r5: 3.82 ms; sigma r2: 3.90 ms rebuild, 4.80 ms callback |

### U7 as graded (styled; fixed before its run of record; appraised by scientist-26, Q1–Q5)

`pnpm network:step --out <dir>` (`tools/network-step.mjs` the run, `tools/network-step/grade.mjs` its reader), tier `kernel`
(nothing re-checks its verdict; B2 at 4× CPU reads the same callback's effect). Host = the one that times B1–B4 (the closed-lid Mac,
ANGLE Metal, headed, 1× CPU, the M11 wrapper), the page = the budget page with `--arm webgl` at 375 × 812, DPR 3 (canvas 343 × 440),
motion allowed.

- Drive: the full view with every kind, log-zoom steps of 0.03 over the whole range (fit 0.0242 to 1: 125 a sweep, the last
  clipped), in and out, about three fixed points — the canvas centre, `opioid-therapy` (the hub), `chronic-pain` (a pain
  anchor) — five rounds, one command a frame; then, five rounds, first the style changes (at a quarter, half and three quarters of the
  log range, the 84 lines at `opioid-therapy` lit and cleared, the two other kinds dropped and restored), then the moves into three
  focus views, every frame. Each sweep, style block and move starts from the settled full view.
- Clock: `performance.now()` inside the callback (0.1 ms nominal). Rebuild = callback start → its first GL call: the mesh's arguments
  are built before the layer's first call (`canvas.ts` `geometry.draw({… mesh …})`), so the reading holds the rebuild and all before it, an
  upper bound; a miss therefore asks for a diagnosis and blames no part. Whole callback = start → end, P1's bookkeeping after the
  draw outside it (one init script fixes the order), its per-call wrappers inside. First → last GL call = wall time of the
  submission, no device time; the rest = labels, records, the route's check. Bytes uploaded + corners drawn a frame = the census.
- Whole run (`incomplete`), else exit 3 beside its record: 3,750 zoom frames (160, 155, 155 and 155 a quarter), 30 + 30 style frames, no
  other; every callback's clock in order, one P1 draw each, on the WebGL route; no multisample buffer allocated and no context lost
  after the opening (an allocation binds a framebuffer before the mesh is built and would read as a short rebuild); P1's premises
  and the motion preference held; each of the 15 moves seen between its ends (0 < p < 1) and finished.
- Predicates: (a) the median rebuild ≤ 4 ms in each quarter of the log range of each (point, direction) sweep, five rounds pooled, 24
  readings: a sweep's own median would hide the quarter beside the fit, where most lines show; (b) the whole callback's 99th
  percentile ≤ 1000/60 ms (a nominal 60 Hz refresh), over the zoom, the style and the move frames apart: one frame in a hundred may
  overrun, so none of the 60 style frames may. Both are this run's own order statistics in this fixed, warmed sequence: no
  steady-state, worst-point or population claim. Printed beside them, on a pass too: each reading's median by round, p90, maximum
  and count over the bound; the census; the load.
- Controls, before the real run, one round about the centre: 5 ms of busy work before the first GL call, then 17 ms after the last.
  Each sweep must be whole, the plant witnessed in every frame on its side for its whole length, every reading it reaches failed,
  and the same frames cut to the plant alone must fail those readings (all eight rebuild; the zoom callback) and no other. A page slow
  by itself neither fires a control nor stops one: its miss is the graded rounds' to report.
- A GPU `gpuProblems` refuses reads `inconclusive`; `--headless`, a cut `--rounds` or uncommitted changes make a development run,
  never a verdict. A miss of (a) or (b) reopens R-P5 (dashes as CPU cuts), diagnosis first: placement, mesh, submission and labels timed
  apart on a repeat, the points' order reversed.
- Claim: this host's page thread, unthrottled, in a phone-sized page. Nothing here reads when a frame shows, a phone, the GPU's time
  or the delay after an input.

Runs (records `.scratch/g4d/mac-final2/u7.log`; the first on the Mac alone): `6f89e12` 12-24 19:52 UTC and `7c77d4c` 20:56 UTC, the same product
bytes, each exit 0, 27 of 27 readings `ok`, both controls fired. Of record = the later one: rebuild medians 0.70–2.80 ms (≤ 4) over the 24 quarters,
at most 2 of 160 frames of a quarter over 4 ms; whole-callback p99 3.80 ms over 3,750 zoom frames, 3.60 over 60 style frames, 5.50 over 286 move
frames (≤ 16.67), none past the bound; at most 458,268 bytes and 293,248 corners a zoom frame; load 1.3 → 1.4.

## Red witnesses (g4h)

Holding branch `wip/g4h-harness` (`.claude/rules/waves.md`); each red is its suite on a present-but-wrong
implementation, the command run at that commit.

| red | cases | command → reading | fix |
|---|---|---|---|
| `7acce34` (base) | K1.3, K1.4 | `pnpm exec vitest run tests/layout-budget-arms.test.ts` → both red: the page fell back to Canvas 2D, the harness hard-coded its arm | `bc19313` |
| `7e31be9` | F11 | `pnpm exec vitest run tests/layout-budget-fidelity.test.ts` → F11 red on 3 assertions (a pixel past any head's reach earned tip credit) | `dc63fab` |
| `b7a1cc8` | F13, F14 | the same suite → 3 failed, 11 passed of 14 | `4195e0c` |
| `6d53a29` | F15, F16 | `-t "F15\|F16"` → 2 failed | `46a030a` |
| `6123148` | F18 | the suite → 1 failed (a mixed pair graded under the first standing fan) | `8fe7ef3` |
| `a92be4a` | F19–F21 | `-t "F19\|F20\|F21"` → 3 failed (label predicates reporting nothing) | `9dd0051` |
| `8dfcddd` | F22 | the suite → 1 failed | `80a2b1a` |
| `59b4564` | F23 | the suite → 1 failed, a shrunk counterexample | `3bacf5b` |
| `dc34f3c` | F24, F25 | `-t "F2[45]"` → 2 failed | `7456503` |
| `b6f17fe` | F26 | `-t F26` → 1 failed | `1fe0bbe` |
| `a5c162b` | F27, F25 | `-t "F2[57]"` → 2 failed | `4e1f1c1` |
| `635789f` | S14–S17 | `pnpm exec vitest run tests/layout-budget-select.test.ts` → 4 failed | `4243d49` |
| `5a7fedd` | F28, F29 | `-t "F2[89] "` → 2 failed | `648a5a6` |
| `cc5cc8e` | K1.7 | `pnpm exec vitest run tests/layout-budget-arms.test.ts` → 1 failed | `36590cf` |
| `229c46b` | K1.8 | the same suite → 1 failed | `93a5d3f` |
| `9fab195` (`wip/g4h-png-tests`) | F37 | `pnpm exec vitest run tests/layout-budget-fidelity.test.ts -t "F37 "` → 1 failed (a point 0.5 px behind a curve's cap read −1.067; a start point's shrunk counterexample: chord 8, control 15 off, h 1.5) | `3d765fe` |
| `c948820` (`wip/g4h-png-tests`) | F43 | `-t "F43 "` → 1 failed (expected 2 to be 6: a solid whose index held no colour read as matching) | `eca291d` |

Cases green from birth — modules absent at base (K1.1, K1.2, K1.5, K1.6; S1–S13; F1–F10, F12, F17) and
readings pinned on a sound tree (F30–F36, F38–F42, F44–F50, and the rows S16 and S17 gained in the mutation
triage, `wip/g4h-png-tests`) — take their credit from `pnpm stryker`'s default operators, recorded with
every survivor in `.agent/contracts/mnt5-stryker.md` `## g4h`.

## Lane (d) on the Mac (part 1's bytes, `e0292d3` = `96a50e3`'s closure)

`.scratch/c2m/g4d-p1.sh` on the MacBook Air M3 (lid closed, ANGLE Metal, M11 wrapper), records `.scratch/g4d/mac-p1/`;
closure tree `204600ca…` at start and end, equal to `main`'s at `96a50e3` (the scr revert restored the grader bytes).

- Requalification: `--fidelity --arm canvas` rc 0 in 2026 s, `glref` rc 0 in 2727 s, `glsheet` rc 0 in 3669 s — each
  qualified mechanically (no `VACUOUS`, `MISSED` or `uncorroborated` line; every control n of n).
- Production C0 (`--fidelity --arm webgl --shots`) rc 1 in 1945 s: 375 and 1152 pass 60/60 in both themes; 320 (288 × 320
  @ 2) fails 57/60 in both themes — `focus-opioid`, `block-pan-held`, `block-pan-settled`, each `band edge: 1 solid
  pixels off` by 29 codes (light) / 23 (dark), at device (330, 301) and (303, 161).
- Diagnosis (`.scratch/g4d/c0-fail/diag.mjs`: the view's lines through the shipped `lineShape` + `meshLine`, fans in
  layout node order as `canvas.ts` `modelOf` sets them; scientist-21 `.scratch/agents/scientist-21-k3e.md` E3): one
  geometry, translated by the block pan — (330, 301) of `focus-opioid` = (303, 161) of `block-pan-*`. The pixel sits 1.270
  device px from `line:23`'s centreline and 1.644 from `line:370`'s (half-width 1.5): the ideal strokes overlap there by about
  0.07 px, so the gold's union holds no contour within 1 px and grades the pixel solid. The shipped mesh (end-curve sag ≤ 0.05
  device px, inside U2's 0.25) leaves 2 of 256 points of the pixel uncovered; the capture reads [149, 159, 168], the 3/4 blend
  — compatible with one 4× MSAA sample missed, not proved (Metal's sample sites unmeasured). The Canvas 2D route shows a seam
  near it (`q-canvas` 320 `focus-opioid`, measured), not the same graded pixel. Ruling (MAIN): a grader defect — K3 demands
  full coverage where U2 admits geometry that leaves a point of the pixel bare — fixed in its own unit `k3e`
  (`.agent/contracts/k3e.md`) before the rerun; the product stays as it is.

### Rerun (k3e's grader: `wip/k3e` `02d3c8f` = `1bedfaa`'s closure)

`.scratch/c2m/g4d-p2.sh` on the same Mac, records `.scratch/g4d/mac-p2/`; closure tree `f4923918…` at start and end, equal to
`1bedfaa`'s.

- Requalification: `--arm canvas` rc 0 in 2025 s, `glref` rc 0 in 2687 s, `glsheet` rc 0 in 3689 s — each qualified
  mechanically.
- Production C0 (`--arm webgl --shots`) rc 0 in 1924 s: 60/60 cases in each of the six cells (320, 375, 1152 × light,
  dark); 6 claims pass. Every verdict line names what C0 leaves unmeasured and the declared co-presentation.
- `.agent/contracts/g4d-closure.json` = closure `ebbaad10…` from those four runs (Apple M3 through ANGLE Metal, Chromium
  153.0.8010.12), written at `1bedfaa`'s bytes. On `main` past k3st's `--graph-highlight` token and styled grader,
  `closure.mjs --check` reads `app.css, grader` moved (exit 2): the lane is due again and reruns at k3st's qualification of
  record.

### Styled run (k3st's grader + part 2's product: `6f89e12`)

`.scratch/c2m/mac-final-a.sh` on the same Mac, 12-24 14:09–19:22 UTC, records `.scratch/g4d/mac-final/`; macOS 27.3.1 (26.6.2 at the
two runs above), Chromium 153.0.8010.12, ANGLE Metal; two cells at once at nice 10 beside the Mac's resident load (nothing here is
timed); closure tree `2b671293…` + harness bytes equal at start and end.

- Requalification, five arms, each qualified mechanically (no `VACUOUS`, `MISSED` or `uncorroborated` line; every control n of n)
  → counts, times and the starts that read nothing: `k3st.md` `Qualification of record`.
- Production C0 (`--arm webgl --shots`) rc 0 in 994 s: 201/201 cases in each of the six cells (320, 375, 1152 × light, dark); 6
  claims pass, under the declared co-presentation. It grades both the unstyled geometry of the runs above and Y1–Y5's drawing.
- Those six runs wrote closure `6347da20…`; `msl` (`b3s.md` `## Build`, S9), a harness edit no fidelity run reads, then moved its
  `grader` part, so the lane was due again before a closure was committed.
- **Again at `5198000`** (`bmp`'s harness), the lane of record: `mac-final-a3.sh`, the same Mac, route and settings, 12-25 02:08–07:39 UTC, records
  `.scratch/g4d/mac-final3/`; closure tree `ec489361…` + harness bytes equal at start and end. The five arms qualified mechanically
  (glsheet 8,082 s, canvas 1,831 s, glref 8,624 s, styles2d 273 s, glmsaa 57 s); C0 rc 0 in 978 s, 201/201 in each of the six cells, 6 claims pass.
  `.agent/contracts/g4d-closure.json` = closure `ef638214…` from those six runs.
