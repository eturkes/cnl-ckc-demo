# g4d ruling — the WebGL geometry layer (12-18)

MAIN's draft (positions P1–P6) ruled by three independent `consultant`s, one pre-mortem lens pair each, then the advisor.
Leads rematched by MAIN before ruling; the detail sections stay in the gitignored `.scratch/agents/consultant-{28,29,30}.md`.
`spike:` = the spike tree `wip/g4d-spikes-k3u` `8bd6097`.

## Evidence the ruling rests on

- C2 of record + U7 on the Mac: `.agent/contracts/g4d.md` `## Spike state`, appraised by scientist-18 (S1–S6).
- MAIN's checks of the panel's leads: `--accent` absent from `src/app.css` (`rg` rc 1; positive control `--graph-edge` at 151 +
  202); `--action` is the selected node's fill (`src/app.css:141`); `NetworkLine.guarded` = the occurrence's supersession guard
  (`tools/kb/network.mjs:814`), scope = the occurrence's `guards.scope`; 32 of 530 loop groups (concept + reading) and 38 of
  1,251 line groups (source + target + reading) mix document kind or superseded state; the canvas palette is cached per scene
  (`src/network/canvas.ts:575–581`) while `src/demo/ThemeToggle.svelte:12` flips `data-theme` alone (latent: no app view mounts
  the network before g6); `g4.md` `## Budgets (g4c)` foresees B3/B4 reporting initial feedback and final focus apart once a
  move exists, and declares no bound for the final focus; K3's stroke gold is solid slabs (`tools/layout-budget/fidelity.mjs`
  `slabs`, `curveSlabs`), so a dashed line needs styled gold.
- SwiftShader probe (project headless shell, Chromium 1243, `.scratch/g4d/ss-msaa.mjs`): WebGL2, `MAX_SAMPLES` 4, a 4× RGBA8
  renderbuffer allocates (`RENDERBUFFER_SAMPLES` 4), its framebuffer complete, the blit resolve reads the cleared colour back,
  GL error 0 — with and without `--use-angle=swiftshader`.

## Ruling

- **R-P1 arm.** gl2 provisional by K5's tie order; sigma the rival; gl2sheet not chosen. No margin claim: the Mac's Node mesh
  medians are feasibility. The `Decisions` text = scientist-18 S1 verbatim, its two stall sentences included. A g4c miss →
  diagnosis first (the shared endpoint stall, mesh work, the GPU); reopening the arm needs a demonstrated renderer miss.
- **R-P2 one adapter, two geometry backends.** WebGL2 primary, Canvas 2D degraded; one adapter keeps camera, input, view,
  visibility, highlight, motion, the label painter and generations; no second gesture surface. Capability = a real
  allocation: a 4× RGBA8 multisample renderbuffer (samples read back >= 4), both framebuffers complete, a first draw + resolve
  without GL error at the real backing size, re-checked at every allocation (resize, DPR, restore); one 4× floor (the draft's
  ">= 2" retired). A failure inside a frame callback takes the same path. Context loss: `preventDefault`; the 2D backend draws
  at once (labels never advance over blank or stale geometry); GL returns only after a complete successful GL draw; no restore
  within 3 s (a policy, unmeasured) or a failed one → 2D latched for that mount; timers cancelled on restore + destroy, late
  restores ignored, resources disposed once. Both backends failing → the drawing notice + list + table. The 2D backend draws
  every meaning the GL one draws (kind patterns, strike, highlight); a meaning it cannot draw → the notice, never a flattened
  map. It is reachability, never performance-qualified. A typed local witness (backend, reason, last drawn generation) as
  harness marks — no telemetry. Tests force: no WebGL2, a link failure, an incomplete target after resize, loss with timely,
  late and no restore, destroy while waiting, no tap, refit or state reset across a switch.
- **R-P3 lanes.** The hardware pixel lane = `layout:budget --fidelity` on the PRODUCTION route (the arm registered from the
  production imports, fallback refused there), its record bound to the effective rendering closure — production entry +
  chunks, adapter, painter, CSS tokens, font, assets, shaders, browser + backend lock, grader: any change = a re-run due; no
  host = not-run, never carried green across bytes. Inside `release:check`: a SwiftShader smoke through the real page entry,
  fallback refused, asserting a WebGL2 context + the 2D label canvas, pixels computed independently for known geometry (a
  line, a head, a dot, a label) and planted controls (a dropped line, a dropped dot, missing labels, a silent fallback)
  refused by name — non-blank or a renderer-reported census never passes. `layout:check` keeps grading the forced 2D backend
  whole; its label + interaction predicates reach the GL route only through a grader unit mapping each predicate + its firing
  to the new observation. U1–U7 by their own independent oracles. Byte rule (`g4d.md` `A run of record holds for its harness
  bytes`): this ruling consumes the C2 of record at its bytes (`8bd6097`); a later harness change voids that run as a run of
  record and leaves the ruling standing; the requalification + the production C0 run again on the new bytes.
- **R-P4 part 2 inside g4d, after the unstyled build.** R1–R4 over one state seam: the controller passes scene-local relation
  ids (`line:n`, `loop:n`; never persisted, never joined by text or endpoint) for visibility and highlight; filter semantics
  stay above the adapter. Advice block: a reading shows while any of its occurrences' kinds is on, its strike per occurrence,
  the block's geometry reserved at its full set. Supersession = `superseded` (`guarded` = the date guard); scope = the
  occurrence's `guards.scope`. R3's colour = a declared token with contrast pairs in both themes, distinct from `--action`
  (the selected node's fill would read as selection) — a design call at the contract. Theme = a paint input: a flip on a
  mounted view repaints on both backends. R5 (the move = a user ruling, g4 `Decisions`): contract rows fix start,
  intermediate and final generations, interruption, reduced motion, the label rule during the move and a graded mid-frame
  (consultant-29's swept-label probe reproduced by MAIN before it becomes a fixture). **B3's completed-focus bound stands**:
  either the move is short enough to meet it, or a grader unit, appraised by a `scientist` before any B3/B4 run, splits B3 +
  B4 into initial feedback and settled focus with a declared settled-focus bound; the move's duration is open (look + budget).
- **R-P5 dashes.** Arc-length CPU cuts = the reference, adopted only through a styled U7; emitted work bounded — only curve
  intervals meeting a padded viewport expand, phase from the source end, no cap at a clip boundary, pan reuse kept, tile
  crossings timed; a work census (spans, vertices, bytes, uploads) recorded. 197,733 complete periods at zoom 1 unclipped ~9 MiB
  as unindexed quads. R1's on/off = centreline intervals or visible ink (round caps add 0.75 px each end): a look call at the
  contract with a phone screenshot. Rejected: binary per-fragment discard; an analytic coverage-preserving method is the next
  candidate if the CPU path misses, under the same pixel contract.
- **R-P6 plan changes.** (1) One producer: invalidation keys (scene, view, line order, palette + theme, camera, backing + DPR,
  transient state) defined once, tested on both backends, a same-scene theme flip included. (2) The bounded lifecycle + typed
  witness (R-P2). (3) Hardware evidence expires by bytes (R-P3). (4) A capacity sentinel: near-1 zoom pans across tiles, a dense
  fan, the largest focus move; the work census; memory admission (4× RGBA8 + resolve = 20 B a device pixel ~25.9 MiB at 343 ×
  440 × DPR 3) with a clean fallback. (5) S6 step 1 (the shared 50–90 ms stall) before any styled timing run. **Accepted risks**:
  no promise for phones, other engines or drivers, or the fallback's speed; co-presentation declared; the C2 floor forecasts
  nothing for larger bags (a threshold moves only in its own grader unit); layout geometry unchanged until semantics need a
  schema change; relation ids scene-local.

## Where the panel split, and MAIN's choice

- **Context loss**: consultant-30 draws 2D at once; consultant-28 keeps the frame unpublished, then latches after the timeout;
  consultant-29 suppresses stale frames and rebuilds once, else latches after 3 s. Chosen: 2D at once — the 2D backend draws the
  same meanings, so the reader keeps a live map instead of a frozen one for up to 3 s; a GL→2D→GL flicker on a quick restore is
  accepted.
- **R5**: consultant-28 holds R5 until its semantics and B3/B4's grading agree, preferring a shorter move; consultant-29 wants the
  intermediate frames specified first; consultant-30 implements it with explicit generations and a B3/B4 grader amendment.
  Chosen: 28's hold — R5 lands in part 2, after its contract rows and B3's ruling.
- **Fallback parity**: consultant-29 accepts the notice + list + table where the 2D backend cannot draw a meaning; 28 + 30 keep
  every meaning on 2D. Chosen: every meaning on 2D (each is a native Canvas 2D primitive), 29's rule as the floor.

## Unit order

1. S6 step 1 — a diagnosis, never graded: the recorded stalls split at the draw mark, across hosts (`## Step 1` below; the
   minimal-scene run replaced by the cross-host split). Its outcome — every recorded Mac pan leg on its virtual display breached
   B2's 50 ms maximum, a high risk of another breach there (scientist-19 D4) — makes B1–B4's host a user question, asked beside
   R5's duration. The user ruled (12-18): probe the Mac's own screen first — gl2 on its physical display against a fresh
   virtual-display baseline at identical bytes (scientist-19 D6), in one lid-open session of a few hours at a time the user
   chooses, its design appraised by a `scientist` before it runs — and pick step 4's host from its result. The user then dropped
   every lid-dependent design as too involved (12-18, after scientist-20 failed 9 of the draft's 10 rows, among them the remote
   viewer's confound and the recurring lid-open sessions a built-in host would need): steps 4 and 7 run on the closed-lid Mac,
   as C2 did, and a pan over 50 ms there counts as a renderer failure, whatever its cause. The probe's design and switches
   (`487e8f9`) are reverted. The pilot of record (step 4) then stopped `investigate` on a 91.0 ms final stall, its longest
   frame gap 33.3 ms, and the user replaced that clause (12-18): B2's touch delay is reported, never graded — frame gaps and
   missed frames decide B2; the delay before a gesture's first response and after its last touch never fails a run (grader
   unit `b2r`, then the pilot of record again).
2. Grader unit: the production arm into the registry (`arms.mjs`), its fidelity topology and K3 roster for the unstyled route.
3. g4d part 1: unstyled production geometry — the GL backend + the 2D backend + the lifecycle (R-P2, R-P6 1, 2, 4); `g4.md`
   `## Canvas adapter` amended; U1–U6; a `tester` blind lane; the SwiftShader smoke; `layout:check` on the forced 2D backend; the
   requalification + the production C0 on the existing graders.
4. g4c's pilot, feature-matched as its row states (unstyled production vs the frozen Cytoscape adapter).
5. Grader units: styled K3 gold (dash and dot runs, the strike, the highlight) + its planted controls + `layout:check`'s 2D R1–R3 +
   a requalification; B3/B4's split (user 12-18): B3 times the first visible response against its 100 ms bound, a separate bound
   times the finished move, the design appraised by a `scientist` before any B3 or B4 run.
6. g4d part 2: R1–R5 on both backends; styled U7 (the g4c host, 1× CPU, the full zoom range); the capacity sentinel.
7. g4c's B1–B4 on the shipped styled path, both profiles. Run whole, closed without a verdict (user, 12-25; `g4.md` `### Results`).

## Step 1 — the shared stall (diagnosis, never graded; 12-18)

Each B2 stall split at the draw mark of the frame it presents (`.scratch/g4d/stall-split2.mjs` over the kept traces + sidecars,
planned bound blocks alone through each session's `run.json`, the spike tree's own `windows.mjs` + `trace.mjs`): input → mark
= the first (or last) camera-changing input to the draw mark of the leg's first (or last) owned presented frame; mark →
presented = that mark to its `Display::FrameDisplayed`. Same Chromium 153.0.8010.12 (`playwright`'s pinned build), the same
nominal 4× renderer-main CPU profile and the same three arm names on both hosts, in different experiments (scientist-19 D3): the
Mac rows are the C2 of record (30 admitted blocks, the harness's own touch stream); the panel rows are a development session that
skipped admission, ran with turbo on, on Chrome's synthetic gestures (before c2i) and earlier arm bytes, its pan the other way
(+175 px against the Mac's −160 px). The two hosts' rows estimate no host or display effect.

| host, display | arm | legs | recognition | input → mark | mark → presented | final | input → mark | mark → presented | in-leg frames: mark → presented |
|---|---|---|---|---|---|---|---|---|---|
| M3, lid closed → virtual 1920 × 1080 display (c2m), ANGLE Metal — the C2 of record | gl2 | 60 | 63.8 (50.0–82.7) | 25.1 | 39.3 (35.4–50.2) | 58.4 (50.1–91.6) | 27.3 | 38.8 (21.9–57.8) | 40.3 (34.5–58.3) |
| same | sigma | 60 | 63.8 (52.6–84.4) | 25.0 | 39.1 | 57.0 (47.3–91.4) | 26.8 | 24.5 (22.0–58.0) | 40.0 (37.0–58.2) |
| same | gl2sheet | 60 | 62.3 (50.2–81.6) | 24.0 | 39.4 | 61.4 (49.1–85.5) | 25.7 | 39.4 (22.3–57.6) | 40.4 (35.7–58.2) |
| ThinkPad panel, Intel HD 530 on X11 `:7` — c2r A3 dev session `exp-smoke2`, 2 planned blocks | gl2 | 4 | 16.4 (16.3–25.2) | 2.7 | 14.2 | 23.7 (23.4–32.0) | 8.7 | 14.8 | 14.8 (12.1–27.1) |
| same | sigma | 4 | 25.0 (16.5–33.6) | 11.5 | 13.5 | 52.4 (22.9–56.7) | 15.4 | 30.3 (13.6–43.0) | 14.2 (10.8–47.9) |
| same | gl2sheet | 4 | 16.4 (16.1–17.1) | 2.2 | 14.2 | 31.4 (23.4–32.0) | 16.6 | 14.5 | 14.5 (12.9–27.9) |

Medians in ms (range); a leg's two parts sum to its stall, their medians need not (scientist-19 D1: 384 of 384 endpoint splits
equal the harness's stalls). Over 50 ms at either end: Mac 60 of 60 legs on every arm (one end over 50.5 ms on 179 of 180);
panel gl2 0 of 4, gl2sheet 0 of 4, sigma 2 of 4 (at the final update). Reading, scoped (scientist-19 D2–D5): a large delay is
shared across the tested arms on this Mac configuration — the first presented response usually waits for a main frame, then
spends about 39 ms after the draw mark in Chrome's presentation path; the records isolate no renderer, display or input path as
its cause, and 79 of 180 Mac finals take under 25 ms after the mark. Every recorded Mac pan leg breached B2's 50 ms maximum, so
another breach on that setup is likely; this was a C2 cadence comparison, never B2 qualification, and it bounds nothing for
another display, the production bytes or the other profile. The Mac's admitted path preflights warn the pilot too: in one
12-leg zoom sequence per arm, all 36 recognition stalls exceeded 50 ms. sigma's lower final median is a mixture: in 79 of 180
Mac legs (sigma 31, gl2 28, gl2sheet 20) the last two owned draws share one presentation time and the later draw is kept, a
short mark → presented band (21.9–24.8 ms); no stable sigma advantage follows, and why an arm enters it more often stays open.
The panel's four legs an arm give no B2 verdict. Next (D6): gl2 on the Mac's own screen against a fresh virtual-display
baseline — identical bytes, admitted, the current input stream, the active screen verified — with a minimal-scene and a 1× vs
4× contrast on each, before any bound changes; failing a viable Mac profile, an admitted panel probe on the current harness.
B2's bound changes only on a changed objective (the user's) or a demonstrated grading error, in an appraised grader unit. The
user changed it (12-18, step 1 above): unit `b2r`.

## Part 2 rows (MAIN's draft of 12-14, amended by the ruling above; they become `g4.md` rows at step 6)

Lines carry `kind` ∈ recommendation | implementation | supporting (66 / 473 / 944 at rc.1) and `superseded`; the R5 move
and R3's colour stay open as the ruling says.

| id | row | rendered check (campaign) |
|---|---|---|
| R1 | line style per document kind, screen-fixed, 1.5 px: recommendation solid; implementation dashed 6 on / 4 off; supporting dotted 1.5 on / 3.5 off (round caps); pattern by arc length along the drawn path (curve included), phase 0 at the source end; arrowheads solid for every kind | per kind: on-off run lengths along a straight + a curved line read off the bitmap within ±1 px; a line of each kind beside the legend sample |
| R2 | a superseded line carries a strike mark: two 8 px bars crossing the path at its arc-length midpoint, ±60° to the tangent, 1.5 px, in the line's colour; the line itself keeps its kind's style | mark centroid at the midpoint ±1 px, both bars present, absent on every other line |
| R3 | highlight(ids \| null): the lines of the relation the reader points at or focuses in the list draw last in `--accent` at 2.5 px with their heads; every other line keeps its look (no dimming); null clears; a highlight survives pan + zoom, never a view change | highlighted lines read `--accent` + width; a cleared highlight leaves the bitmap equal to the unhighlighted frame |
| R4 | the full view takes the switched-on kinds: lines of a switched-off kind are not drawn; a kind change keeps the camera (no refit) and every dot | line census per kind off the drawn frame; camera equal before/after a chip toggle |
| R5 | the move into a focus view: a `show` of a focus view whose concepts the current view draws moves each shared concept from its current screen place to its focus place over 300 ms (ease-out), new members fading in, leaving members fading out; labels follow their dots every frame; `prefers-reduced-motion: reduce` → no motion, the end frame at once; input during the move ends it at its end frame | frame at t=0 = the old view's places; last frame = the focus view's frame exactly; reduced motion: first drawn frame = the end frame |

## Verdict tables

### consultant-28 (scale + performance)

| id | finding | evidence |
|---|---|---|
| P1 | fail(low): keep A provisional, B rival, C not chosen; drop the claimed >=2× U7 margin and write the observed >50 ms boundary delay into Decisions. | `.agent/contracts/g4d.md:40–54,266–286,300–311`; `.scratch/agents/scientist-18.md:5–10`; `.scratch/g4d/ruling-draft.md:21,76–78`. |
| P2 | fail(med): keep the Canvas fallback only as a shared-state, style-faithful backend; admit real 4× RGBA8 storage, not a context-wide limit, and handle allocation failure after mount. | `.scratch/g4d/ruling-draft.md:49–54,75–77`; `spike:src/network/gl2/geometry-layer.ts:120–124,178–226,272–280`; `src/network/ClinicalNetwork.svelte:72–101`; `src/network/canvas.ts:268–325,482–601`; `.scratch/g5/part2-draft.md:10–16`. |
| P3 | fail(med): keep hardware C0 + headless GL smoke + forced Canvas checks, but trigger hardware on the effective rendering closure and explicitly preserve displaced R1–R6 coverage. | `.agent/contracts/g4.md:338–404`; `.agent/contracts/g4d.md:26–39,258–264,341–354`; `tools/layout-probe/oracle.ts:236–344`; `.claude/rules/gate.md:196–197,228–230`. |
| P4 | fail(med): land R1–R4 plus a view-motion seam in g4d; hold the 300 ms R5 implementation until transition semantics and B3/B4 grading agree, before production qualification. | `.scratch/g5/part2-draft.md:10–22`; `.agent/contracts/g4.md:701–729,892–895`; `tools/layout-budget.mjs:1350,1453`; `.agent/spec.md:446–450`. |
| P5 | fail(med): use geometric dash ends as the fidelity reference, not an unbounded whole-graph mesh commitment; bound visible-range work and grade it with styled high-zoom U7. | `.scratch/g5/part2-draft.md:12–14`; `.agent/contracts/g4d.md:300–311,354`; `spike:src/network/gl2/edge-mesh.ts:15–44,282–321`; `gl2/geometry-layer.ts:178–190,231–233`. |
| P6 | pass: pre-mortem requires a high-zoom/capacity sentinel, first-presentation diagnosis and an allocation/recovery check before qualification; retain explicit host and co-presentation limits. | `.agent/contracts/g4d.md:278–286,300–311,352–354`; `.agent/contracts/g4.md:446–455,676–700,862–896,941–945`; `spike:src/network/gl2/geometry-layer.ts:178–226,252–273`; `.scratch/g5/part2-draft.md:16`. |

### consultant-29 (agent maintainability + operability)

| id | finding | evidence |
|---|---|---|
| P1 | fail(low): take gl2 provisionally by K5; keep sigma as rival and leave gl2sheet unchosen. Remove the >=2× margin claim. An inconclusive pilot is not a renderer failure. | `g4d.md:40–54,258–286,300–311`; `g4.md:885–896`; `scientist-18.md:10–11`; `g4d-c0/package.json:97,104` |
| P2 | fail(med): retain Canvas 2D as capability fallback, not a second adapter. Gate on an actual current-size 4× RGBA8 target and route async GL failure to the same bounded recovery. Require part-2 reading parity or explicitly surface unavailable drawing. | `g4d.md:348–354`; `gl2/geometry-layer.ts:120–129,178–226,265–279`; `ClinicalNetwork.svelte:70–101,758–765`; `canvas.ts:282–348`; `g4.md:919–945` |
| P3 | fail(med): keep portable release + hardware fidelity split; widen the GL smoke to verify production identity and both layers’ content, and bind hardware reruns to the full renderer/oracle closure, not gl/ alone. | `tools/layout-probe/observe.ts:185–192`; `tools/layout-probe/oracle.ts:337–358`; `tools/layout-budget/arms.mjs:5–27,30–55`; `g4d.md:26–39,258–264,345–354`; `.claude/rules/gate.md:196–197,228–230` |
| P4 | fail(med): land R1–R5’s renderer effect in g4d, but keep targeting/filter/motion state above the backend and specify R5’s intermediate frames before code. Leave real page interactions in g5p2. | `part2-draft.md:7–26`; `NetworkController.svelte.ts:107–124,208–210`; `g4.md:296–321`; `g7-map.md:79–93,131–133`; layout sample below |
| P5 | fail(med): start with arc-length CPU cuts, but make their production choice conditional on U7. Reject binary per-fragment discard in the current MSAA path, not every procedural alternative. | `part2-draft.md:12–13`; `gl2/edge-mesh.ts:251–321`; `gl2/geometry-layer.ts:178–190,228–249`; `g4d.md:300–312,354`; counts below |
| P6 | fail(med): pre-mortem: a second adapter forks semantics; a replacement browser exposes a blank/stale frame; hardware checks silently go stale; a new bag exhausts the zoom mesh. Make recovery, input closure and cost structural checks. | `canvas.ts:434–446,555–599`; `gl2/adapter.ts:297–305,535–579`; `gl2/edge-mesh.ts:17,42,282–321`; `g4d.md:258–264,300–311`; `g4i.md:12–25`; `g7-map.md:90–93,131` |

### consultant-30 (dependency risk + data-model rigidity)

| id | finding | evidence |
|---|---|---|
| P1 | fail(low): keep A provisional, B rival, C unselected. Remove the claimed U7 margin; freeze the styled U7 protocol and investigate any campaign miss before switching. | `g4d.md:40–54,354`; `record.json:1852–1885,1928–1929`; `scientist-18.md:27,47–59`; spike `package.json:97,104` |
| P2 | fail(med): keep Canvas 2D as a degraded geometry backend, not a frozen adapter. Probe real targets and cover async failure and loss, with state continuity and list/table when neither backend can draw. | `src/network/canvas.ts:239–265,282–347,395–397,434–446,591–600`; `ClinicalNetwork.svelte:70–100,525–536`; spike `gl2/geometry-layer.ts:120–124,176–224,265–273`; `g4d.md:352` |
| P3 | fail(med): retain the split, but bind hardware fidelity to the real production dependency closure, preserve R1–R6 coverage and add the owed GL-specific oracles separately from the renderer. | `g4.md:338–404,432–445`; `g4d.md:26–38,341–354`; `.claude/rules/gate.md:196–197,228–230`; `.claude/rules/firing.md:34–39`; `tools/layout-probe/oracle.ts:337` |
| P4 | fail(med): fold the production draw primitives in now; freeze the shared render-state seam, loop/filter semantics and motion budget endpoints before calling all R1–R5 covered. | `part2-draft.md:7–22`; `NetworkController.svelte:109–124`; `asset.ts:20–39,138–144`; `layout.mjs:369–381`; `g4.md:701–729`; current asset: 32 mixed-kind/strike groups by concept and reading |
| P5 | fail(med): try arc-length CPU cuts, but bound emitted work before adoption, freeze cap and phase semantics, and reject only the tested shader formulation. | `part2-draft.md:12`; spike `gl2/edge-mesh.ts:282–321`, `gl2/geometry-layer.ts:167–190,228–245`; `g4d.md:300–312`; independent count 44,485 dashed + 153,248 dotted complete periods at zoom 1 |
| P6 | pass: take A with changes for backend loss, renderer/asset drift, and styled mesh scaling; accept only bounded portability and timing claims. | `g4d.md:145–148,244–250,300–312`; `tools/kb/network.mjs:800–830`; `src/network/model.ts:190–204,246–285`; `layout.mjs:369–381`; `spec.md:466–475` |
