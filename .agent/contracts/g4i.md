# g4i — budget instrument for a two-layer renderer

Tier `kernel` (a grader change; no downstream re-check). Binding: user rulings — WebGL geometry,
labels a separate Canvas 2D layer above it, production on the most performant path with
co-presentation declared (`Decisions`); scientist-4 Q1/Q6 + scientist-5 G1–G7 as ruled. Applies to
every arm `pnpm layout:budget` times. Code: `tools/layout-budget/p1.mjs` (P1, the page's draw
detector), `tools/layout-budget.mjs` (premise checks, layer controls, the declared assumption),
`tools/layout-budget/arm-fixture2.ts` (the synthetic two-layer arm, never timed).

## Predicates

- **W4 layer gate.** A graph canvas's layer = the context it returned (`CanvasRenderingContext2D` =
  labels; `WebGLRenderingContext` / `WebGL2RenderingContext` = geometry, `experimental-webgl`
  included; any other context = no layer). A rAF callback is a graph draw IFF every layer the host
  `#canvas` holds drew in it — Canvas 2D `fillRect` / `clearRect` / `fillText`, WebGL `clear` /
  `drawArrays` / `drawElements` / `drawArraysInstanced` / `drawElementsInstanced`; a layer whose
  canvas left the host leaves the gate; a lone layer = today's single-canvas arms, unchanged. Each
  graph draw logs its layers (`__budgetDrawLayers`, sorted); wrapping adds no method a context lacks.
- **W4 premises, per run** (`__budgetPremises()`, read at each trial's open and again at its end;
  any unmet → the trial refuses `endpoint: <premise>`, so the claim reads short of n →
  `inconclusive`): no canvas transferred offscreen; no graph context `desynchronized`; the geometry
  context `preserveDrawingBuffer` false; with both layers present — each layer's backing =
  its CSS box × DPR, no layer z-index, the layers sibling canvases, every label canvas after every
  geometry canvas. A lost context (no attributes) breaks none.
- **W4 declared, never measured**: "assumes one callback's two canvas updates co-present (g4i W4)"
  ends every timed claim's line, the run's summary line and `run.json` `assumption`. Chromium
  publishes each canvas on its own (scientist-5 G5/G6), so no instrument here proves it.
- **W3 controls** (`layersControlled`, per viewport after the clock control, campaign + pilot,
  through the real `opened` path): the clean fixture must open; split (labels one callback late),
  geometry omitted, labels omitted → `content: generation <g> never drawn`; desynchronized,
  preserved buffer, offscreen transfer, z-order swapped, a label backing at half width → each
  `endpoint:` refusal naming its premise; else the run exits 3. `--budget none` runs the shared
  controls alone.
  **Amended at c2m** (`.agent/contracts/c2m.md` M14, a grader change). The text above stays the Linux form. Chrome on
  macOS returns no desynchronized WebGL2 context, so there the desynchronized fault reads `unplantable` iff its page
  opened clean and the fixture's witness (`window.__budgetFixture`) reads `requested.desynchronized === true` and
  `returned.desynchronized === false`; any other reading = the control did not fire. The claim names 7 refusals and
  `1 unplantable (desynchronized)` — never 8 fired. On Linux a denied plant still fails.
- **W2 retired as a timer**: a screencast samples frames and stamps capture time (scientist-5 G1/G2)
  → diagnostics for C0 alone.
- **Moved to g4d's spike check** (scientist-4 Q2/Q3/Q5, built where a WebGL renderer first exists):
  the C0 fidelity cameras, the GL-primitive + final-pixel oracle against a pinned same-backend
  reference, the C2 tie rule (declared before the first spike grades).

## Red witnesses

- `tests/layout-budget-layers.dom.test.ts` (34 cases, jsdom, fake contexts): branch `wip/g4i-red`
  — `4e9e26d` (P1 extracted byte for byte + the suite: 15/17 red), `da783e3` (+ backing: 16/18),
  `75491ed` (+ mutation-gap cases: 27/30 red); command `pnpm exec vitest run
  tests/layout-budget-layers.dom.test.ts`. Base-green, declared: L1 (a lone 2D canvas) + both L6
  (a stray canvas; a canvas that left the host) — credited by `STRYKER_SUITE=tests/layout-budget-layers.dom.test.ts
  STRYKER_MUTATE=tools/layout-budget/p1.mjs STRYKER_TESTNAME='L1 |L6 ' pnpm stryker` (71 killed).
  The `experimental-webgl` case was also red against the name-keyed draft (expected 0 marks, read 1).
- Full suite under Stryker over `p1.mjs`: 243 killed, 1 timeout, 7 survived — each ruled in
  `.agent/contracts/mnt5-stryker.md` `## g4i`, the ruling owed by a non-author (review GI-3).
- Real Chromium on the Intel panel (`:7`, `--no-admission`, development): `--budget none` → the clean
  fixture opened, 8 faults refused by name; `--budget B1,B3` → every control fired, B1 + B3 measured
  (canvas arm unchanged); `--pilot` → both arms' scheduling-path preflights fired (Cytoscape arm,
  several 2D canvases = one layer, unchanged), parity preflight passed.
- `pnpm mutate`: `inv layout-budget: a frame counts once any graph layer drew` (L3) and `inv
  layout-budget: the premise read-back reports nothing` (W4 order) — both killed.
