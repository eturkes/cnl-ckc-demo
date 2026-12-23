# k3s — the one-surface label checker (g4d K3c for a sheet composited in WebGL)

Tier `kernel` (a grader change, its own unit, before any spike C0 of record). Binding: user ruling 12-08 (`.agent/spec.md`
`Decisions` "The one-surface label path gets built and measured"); scientist-10 Z5 (`.agent/contracts/g4d.md` `## Arm C`
C-L1–C-L5); consultant-18 (`.scratch/agents/consultant-18.md`, Q1–Q6 all amended → this text). Instrument = `pnpm
layout:budget --fidelity`. Every existing predicate, bound, control, label path (`labelLayer`, CSS `hideLabels`, `filmFrame`)
and P1 premise stays byte-for-byte in behaviour for the arms it reads today; a clean fixture missing a bound blocks the
qualification, never loosens the bound.

## Gap

`tools/layout-budget/page.ts` reads labels only as a DOM layer: text calls on host canvases, `labelLayer()` = the sole 2D
canvas beside another host canvas, `hideLabels` = CSS visibility. A one-surface arm (one visible WebGL canvas; labels
painted into a 2D sheet, uploaded, composited in GL) holds none → K3c faults a faithful one; optional reads would pass a
broken transfer.

## Design

- **Records, per frame callback, on fidelity pages alone** (`?record=labels`; never on a timed page). Text calls per
  canvas, any canvas (a `WeakMap`), beside today's host-wide list. An UPLOAD = `texImage2D`/`texSubImage2D` on a host
  WebGL context at level 0, target TEXTURE_2D, the whole texture (a sub-upload at 0,0), whose source is an
  `HTMLCanvasElement` already holding a 2D context (a canvas never gains a context from the checker): an immutable
  record {id, texture, extent, source, callback, snapshot = a pooled `drawImage` copy at the call, calls = that canvas's
  text calls in this callback so far}. Any other write to that texture (a pixel or partial upload, copy, storage, mipmap,
  render target) invalidates it; an `OffscreenCanvas` source is no sheet and enters the record's `refusals` by name
  (`an OffscreenCanvas was uploaded, a sheet the page cannot read`). A write outside every frame callback joins the next
  callback with `inCallback: false`, its lag counted from the last callback, so it reads >= 1.
- **Composite + tap**: a draw into the default draw framebuffer of a host WebGL context whose current program's
  sampler units bind exactly one texture with a valid upload record = a LABEL COMPOSITE. Immediately before it runs, the
  page copies that canvas's drawing buffer (`drawImage`, same callback, buffer alive) = G, this frame's geometry before
  its labels. After it, every write to the default framebuffer in the callback (draw, clear, blit) counts `after`. The
  visible canvas's backing and viewport at the composite are recorded.
- **One-surface** = the host's canvas census, read by `transfer()` before any hide or overlay, shows exactly one
  shown canvas and it is WebGL (`topologyOf`; shown = `checkVisibility` with opacity + visibility and a non-empty box).
  The census decides the branch, never the presence of a composite: the `none` control (uploaded, never composited)
  must read `labels transfer: no composite` on this branch, where a composite-keyed reading would fall to today's path
  and refuse it as `labels composite` through the opacity-0 painter. On this branch `uploadedSheet()` = the
  composite's upload snapshot, `uploadedCalls()` = its calls, `geometryTap()` = G, `transfer()` = {canvases (the
  census), composites in the last drawn callback (lag = callbacks between upload and composite, after, invalidated,
  inCallback, canvas, backing, viewport), refusals}; `overlayGeometry(G)` lays G as a native canvas under the reference
  sheet's overlay. `sheet()`, `labelCalls()`, `labelLayer()`, `hideLabels` and `filmFrame()` keep today's reading
  for every other topology.
- **P1, tightened** (`p1.mjs`): the backing premise binds every graph canvas whenever a geometry canvas exists, so a
  lone geometry canvas (one surface) must back its box at the device pixel ratio; the z-order, sibling and order premises
  stay two-layer alone. Arms without a geometry canvas (canvas, cytoscape) and the two-layer arms read as before.
- **Grading (sceneCase, one-surface)**: sheet + calls against the reference (unchanged graders); `transferFaults`; K3's
  geometry graded on G (never a hidden-layer screenshot); `tapFaults`: the screen capture equals G byte for byte at every
  pixel the reference sheet leaves transparent (G is this frame on the screen's colour path); the composite against a
  native overlay of the REFERENCE sheet on G (G and the sheet as native canvases over the host) within 1 code a channel
  (`compositeFaults`, unchanged). The response film's callback carries its own transfer record: `labels transfer in
  motion: …`.
- **Fixture `glsheet`** (`arm-glref.ts` `mountSheet`, entry `arm-glsheet.ts`, a fixture in `ARMS`): glref's geometry + the
  shipped painter (labels alone, frames routed into one callback), the painter's canvas in the host at `opacity: 0`
  (gestures + pointer log real, never visible); each callback: geometry, painter, upload, composite last (`texelFetch`
  1:1, premultiplied upload, ONE / ONE_MINUS_SRC_ALPHA, alpha kept 1). `?sheet=detached`: a second painter in a
  `position: fixed` shelf at `left: -100000px`, outside the host and sized to it through a `ResizeObserver`, draws the
  uploaded sheet (the detached path; still views alone: no gestures reach it). Both must pass K3 as glref does.
  `SHEET_FAULTS` plants each control in the fixture alone: `cleared` = a 1-device-px scissored clear at the top-left
  after the composite; `overwrite` = a 1 × 1 `texSubImage2D` of zeros after the upload; `hidden` = the first pixel in
  reading order where the sheet's alpha is 255 and G is background across its 5 × 5 neighbourhood, painted the edge
  colour by a scissored clear before the composite and recorded (`window.__k3sPlant`); a view with no such pixel
  plants nothing and reads `VACUOUS` (the plant never landed); `first-stale` = the
  first callback after a move skips its upload, with a full redraw 80 ms after rest.
- **Round 2** (scientist-11 A1–A8, `.scratch/agents/scientist-11.md`; MAIN's rulings below, each a tightening):
  - **Declared topology** (A1): `arms.mjs` `FIDELITY_TOPOLOGY` declares each fidelity arm's layer set — canvas
    and faults `single-2d`, glref `two-layer`, glsheet `one-surface`; an arm absent there is no fidelity arm.
    Every settled view and every response frame (each film frame carries its callback's census) reads the
    census against it (`topologyFaults`: `topology: …`, `topology in motion: …`), so a one-surface arm that
    keeps a 2D overlay refuses rather than taking the two-layer grader. A record the page could not have written
    reads not one-surface (`isOneSurface`).
  - **Records** (A2): a whole upload is level 0, under no WebGL2 pixel-store offset, of the size the call names
    equal to its source's, and a sub-upload at the origin covers the extent `texImage2D` or `texStorage2D` gave
    the texture; a draw, clear or blit into a framebuffer invalidates the textures attached to it; `clearBuffer*`
    and every extension draw entry point (`getExtension`'s `draw*`/`multiDraw*`) count as writes; a write outside
    any callback counts after the last drawn callback's composites, a callback carrying outside writes is never
    dropped, and `transfer()` includes outside items not yet carried; a composite program that also samples a
    texture no sheet upload wrote refuses (`the label composite also samples …`); the backing is the drawing
    buffer's size.
  - **One frame** (A3): `transfer().callback` read before the capture must still be the last drawn callback
    after the sheet, calls and G reads (`labels transfer: a frame was drawn between the capture and its reads`).
  - **Motion** (A3): the response frame keeps its one composite's G, uploaded sheet and calls; they grade as the
    settled frame's do — sheet, calls and screen against G outside the reference ink — under ` in motion`
    names (`inMotion`), and its G against the settled G within 1 code a channel (`geometryMotionFaults`), so
    geometry under opaque ink in motion is graded.
  - **Controls** (A4): each transfer plant is credited by its own cause (S6); `hidden` records its pixel in G
    and is credited only where a matching refusal marks that pixel, else it reads `VACUOUS` (the plant never
    landed); nine more plants reach the record paths unit cases alone reached (S6).
  - **Not taken**: the texel-substitution experiment (A3) — swapping a perturbed copy in at the wrapped upload
    call and showing it reaches the screen at its texels. The page could run it (scientist-11 r2: the wrapper
    owns the call's source); MAIN's ruling: the fidelity claim rests on pixels, which the native overlay, the
    tap and the motion G decide, while the record's binding stays a declared proxy (Limits), so the experiment
    would add a causal claim the C0 verdict does not make.
- **Round 3** (scientist-11 r2, `.scratch/agents/scientist-11-r2.md`: A1 pass; A2 A3 A4 fail(high), A7 fail(med);
  MAIN's rulings, each a tightening):
  - A2: every level-0 redefinition sets the texture's size where the call names it (`texImage2D`'s sized forms,
    `copyTexImage2D`, `compressedTexImage2D`, `texStorage2D`) and forgets it otherwise, so a later sub-upload
    is never vouched whole from a stale size; a composite program holding any sampler of another class (cube, 3D,
    array) counts it as a second source.
  - A3: a callback that writes the shown default framebuffer only through a blit, `clearBuffer*` or an extension
    draw is a drawn frame — filmed, counted, the record kept; one that only follows an outside write keeps the
    last drawn record, whose composites already count the write; the one-frame check reads the callback and the
    page's write count (`callback:writes`), so a write between the capture and the reads refuses.
  - A4: `backing` narrows the canvas from the first commanded view on, so the page's open checks read a sound
    canvas; `hidden` is credited only where its pixel is off beyond the clean case; `first-stale` only where the
    settled transfer reads clean (the redraw at rest landed); `blank-preview` (the first callback after a move
    clears through `clearBufferfv` alone, the full frame 80 ms later) → `labels transfer in motion: no draw in the
    frame composites …` on the held views.
  - Declared, not fixed: a composite into a host canvas other than the shown one is graded by T7 alone (no
    fixture plant); the motion frame is held within 1 code of the settled frame, which is within 1 code of the
    native overlay, so the motion frame itself is bounded at 2 codes from the overlay.

## Acceptance

| id | row |
|---|---|
| S1 | `transferFaults` (pure, `k3-labels.mjs`): one-surface (the census, `topologyOf`) → `labels transfer: …` on no composite, > 1 composite, a composite outside a frame callback, a composite into a canvas other than the shown one, lag ≠ 0, after > 0, an invalidated upload, a backing ≠ round(box × DPR) or < 1 px, a viewport other than the whole canvas, each page refusal by its own text (an uploaded `OffscreenCanvas`), and a census or composite the page could not have written (malformed, non-finite); another topology → none; red-first |
| S2 | `tapFaults` (pure): `labels geometry: …` when the screen differs from G at a pixel the reference sheet leaves transparent, on any size mismatch, or a missing image; clean → none; red-first |
| S3 | page records as designed; today's reads unchanged for canvas, glref, gl2, sigma (no visibility filter on `labelLayer`, `hideLabels` or `filmFrame`); observers off timed pages |
| S4 | `sceneCase` one-surface branch as designed; two-layer + single-2D branches unchanged |
| S5 | `glsheet` registered as a fixture (`c0Counts` instrument); `--arm glsheet` = positives (both legs, the detached leg's views named `detached:<key>`) + `K3_SHEET_CONTROLS`; every control's roster declared, every view key resolved or refused — `viewRoster` keeps every key a table names, so a key no view resolves reads `VACUOUS` (a tightening: it was dropped before); qualification = canvas + glref + glsheet |
| S6 | `K3_SHEET_CONTROLS` on `glsheet`, each refused by its named predicate beyond the clean case on its roster: decoy (painter right, a shifted copy uploaded) → `labels sheet`; size (sheet 1 px narrow) → `labels sheet`; late (touch-down sheet while a pointer is down; held views) → `labels sheet`; stale-labels → `labels sheet`; misordered-labels → `labels calls`; shift, flip, resample (quarter texel, linear), straight (unpremultiplied), colour (sRGB-decoded texture) → `labels composite`; tint (the composite pass lifts every pixel 3 codes) → `labels geometry`; none (uploaded, never composited), offscreen (composited into an FBO nothing shows), under (composite before the geometry), cleared (a clear after the composite), cached (uploaded once, a later pose sampled), overwrite (a pixel upload into the sheet's texture after it) → `labels transfer`; first-stale (the first callback after a move samples the previous upload, a full redraw at rest) → `labels transfer in motion`; hidden (one device px of geometry under opaque reference ink, >= 2 px from any geometry; a view with no such pixel reads `VACUOUS`) → `band` on G, or `heads` where the plant falls inside a head's reach, whose pixels the band leaves to the heads' grader (expect `/^(?:band (?:background|edge)|heads): /`; a departure from `band` alone that the non-author appraisal rules); round 2 (A4): every transfer row pinned to its cause — none, offscreen, partial → `no draw in the frame composites a 2D label sheet`; under, cleared, clearbuffer, outside-write → `N writes to the shown canvas follow the label composite`; cached → `the composited sheet was uploaded N frame callbacks before its draw` (first-stale: the same, `in motion`); overwrite, attached → `another write reached the sheet's texture after its upload`; outside (upload + composite in a timer task) → `the label composite ran outside a frame callback`; viewport (1 px narrow) → `the composite's viewport … is not the whole canvas`; backing (drawing buffer 1 px narrow) → `the shown canvas backs …`; two-sources (a second sampled texture, weight 0) → `the label composite also samples a texture no sheet upload wrote`; offscreen-upload → `an OffscreenCanvas was uploaded, a sheet the page cannot read`; blank-preview (round 3: the first callback after a move clears through `clearBufferfv` alone) → `labels transfer in motion: no draw in the frame composites a 2D label sheet` on the held views; the nine round-2 plants on `fit` alone; hidden credited only where a matching refusal marks its recorded pixel |
| S7 | qualification of record on the spike tree holding `gl2`, `sigma` and `gl2sheet` (`:7`): canvas exit 0 (repeatability 56/56 a cell), glref exit 0 (60/60 a cell), glsheet exit 0 (74/74 a cell = the 60 shared cases + 14 detached still views, the detached count checked apart), every control n of n at its roster, `uncorroborated` none or ruled; then A, B and C K2 + C0 there |
| S8 | red-first: pure stubs present-but-wrong; the old checker refusing a clean `glsheet`; firing.md + gate.md `layout:budget` rows; `g4d.md` K3 state; Stryker over the new pure functions, survivors ruled by a non-author; a non-author appraisal of design + firing before the qualification |

## Limits (declared)

- Sampler binding is a proxy for sampling: the composite is the one draw binding the uploaded texture; the screen vs G
  and native-overlay reads decide what reached the screen.
- G is the drawing buffer copied inside the composite's callback, read on the 2D canvas path; `tapFaults` holds it equal
  to the screen outside the labels' ink, so a colour-path gap reads as a fault, never a pass.
- The detached leg runs still views alone; a gesture on a detached sheet is graded on C itself (fail closed).
- The record observes the GL calls the page wraps; a GL error that leaves an upload's old storage in place, and a
  backing reset after the composite, are invisible to it and read only where they move a graded pixel.
- Under opaque ink the screen says nothing about G; G itself is graded (settled and in motion), never inferred
  from the screen there.
- A frame split across several callbacks reads as lag or missing composites (fail closed), never as one frame.
- A composite into a host canvas other than the shown one is graded by `transferFaults` (T7) alone; no fixture
  plant produces one.
- The response frame is held within 1 code of the settled capture, the settled composite within 1 code of the
  native overlay: the response frame is bounded at 2 codes from the overlay, never compared with it directly.
- Every pixel half runs on `:7` alone: headless SwiftShader here stalls any canvas readback past 20 s, the one-surface
  reads included, so the headless probes read the transfer records alone.

## Red witnesses

- Pure readers (S1–S3) + P1: `wip/k3s-red` `f9e350d` on `0cc8d74` = `topologyOf` → `other`, `transferFaults` +
  `tapFaults` → `[]` (present but wrong), the suites as committed. `git show wip/k3s-red:tools/layout-budget/k3-labels.mjs
  > tools/layout-budget/k3-labels.mjs && git show 0cc8d74:tools/layout-budget/p1.mjs > tools/layout-budget/p1.mjs &&
  pnpm exec vitest run tests/layout-budget-sheet.test.ts tests/layout-budget-layers.dom.test.ts` → sheet 14 of 17 red
  (T1–T4, T7–T11, T9b, T13–T16); base-green T5, T6, T12 = clean readings, which a stub returning none passes by
  construction, credited by Stryker (S8). Layers: 1 red, `k3s a lone geometry canvas (one surface) must back its box at
  the device pixel ratio`, on `0cc8d74`'s P1.
- The old checker refusing a clean `glsheet` (S8): `wip/k3s-old-checker` `a964453` = `0cc8d74` + the fixture alone (`arm-glref.ts`
  `mountSheet`, `arm-glsheet.ts`, the registry, the build inputs, one loader line, `--fidelity` admitting glsheet).
  `(cd <tree at a964453> && pnpm layout:budget --fidelity --arm glsheet --viewport 375 --theme light --scenes-only
  --views fit,focus-acute)` on `:7` → `C0 glsheet … fail — 4/6 cases`, failing `fit@0`, `focus-acute@0`: `labels
  composite` up to 60 codes off and `band` faults where the composited label ink reads as geometry.
- Round 2: `wip/k3s-red` `1ba8171` (on `f9e350d`) = the census null check and positive box/ratio dropped,
  `topologyFaults` + `geometryMotionFaults` → `[]`, `inMotion` → identity: sheet T17–T20 red (4/21), the 17
  earlier cases green; `191eb30` = `0cc8d74`'s `vite.config.mjs` (no arm inputs) + a registry declaring glsheet
  `two-layer`: arms K1.7 + K1.8 red.
- Round 3: `wip/k3s-red` `9583d4d` = the round-2 reader, whose `transferFaults` stops at the composite count: sheet
  T21 red (1/22). The development run that found it (`.scratch/g4c/k3s/dev3.log`, glsheet 375 light): 74/74, 28 of
  29 sheet controls n/n, `outside` MISSED as `2 draws composite …` (two timer-task composites before the next
  callback).
- consultant-19 (Stryker survivors): `wip/k3s-red` `4631351` = the round-3 census, which coerced `String(r.kind)`: sheet T25
  red (1/29) on `[{ kind: 'webgl', visible: true }, { kind: ['webgl'], visible: false }]`, read one-surface there.
- Stryker credit: `.agent/contracts/mnt5-stryker.md` `## k3s` (436 killed; 14 survivors ruled by consultant-19, 7
  equivalent, 7 open).

## S7 state

- Qualification of record: met on the spike tree `8bcff2c` (`wip/g4d-spikes-k3u` = `f760768` + `gl2`, `sigma` and
  `builder-44`'s `gl2sheet`, each arm's layer set declared from `g4d.md` K5's arm designs) — canvas, glref and glsheet exit
  0, every count in `g4d.md` `## K3 qualification state (g4h)`; GI-4 closed, GI-12 qualified.
- Closed: A, B and C K2 by inspection (`.scratch/g4c/g4d-k2-notes.md`) and their C0 of record on the same bytes (`8bcff2c`,
  Intel panel): gl2 28 / 27 / 30, sigma 29 / 28 / 32, gl2sheet 28 / 27 / 30 of 60 at 320 / 375 / 1152, light = dark — every
  cell fails by the arms' MIN/MAX join (U4), every label check on gl2sheet clean. The arms' revisions and their C0s are
  g4d's (`g4d.md` `## Spike state`).
