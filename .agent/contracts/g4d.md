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
  into an uncomposited framebuffer. Headless qualification: 216/216 clean, 684/684 faults refused; the
  Intel panel qualification is mandatory before spikes grade.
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

## K3 qualification state (g4h, open)

- Instrument (holding branch `wip/g4h-harness`): `tools/layout-budget/fidelity.mjs` (gold, band, slabs,
  curve slabs, mass), `k3.mjs` (isolated primitives + fans), `k3-scene.mjs` (whole scenes),
  `arm-faults.ts` (planted faults, `labels-only` reference sheet), `arm-glref.ts` (independent WebGL2
  rasterizer of the expectation = K3b's GL positive); `pnpm layout:budget --fidelity --arm <arm>`.
- Intel panel, 3 canvases × 2 themes: glref 180/180 isolated cases (primitives + fans); A/A + backing
  integrity exact on every Canvas case; mixing = opposite half-covered lines, pair mean ≤ 0.5 code off.
- Finding (scientist-7 S1 supported): the Canvas 2D reference strokes the widest fan's outer curves thin at
  DPR 2–3 (curve 0 flank ≈ 4.0 for 4.5 device px, curve 3 ≈ 0.3 thin, apex exact; straight lines within
  bounds); glref does not. The ideal + Q2 bounds grade every candidate (S5); the Canvas bitmap = legacy
  compatibility evidence, never a bound.
- Open before any spike grades (scientist-7, `.scratch/agents/scientist-7.md`; MAIN rules): S2 — the
  Canvas row reports repeatability, nominal accuracy and legacy compatibility apart, never a blanket
  pass; S4 — a control counts on its planted predicate at its endpoint inside the changed head's
  footprint (a tip-window band miss elsewhere earned `wrong-tangent` credit); S3 — independence beyond
  glref's shared geometry (scene → fan → contour, clipped / short / overdrawn caps, labelled and moving
  frames).
