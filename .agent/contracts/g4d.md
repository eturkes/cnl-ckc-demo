# g4d — WebGL geometry layer (draft: the spike check, before any spike grades)

Tier `kernel`. Binding: user rulings — geometry (dots, lines, arrowheads) in WebGL at screen-fixed
sizes; labels a separate Canvas 2D layer above it, drawn exactly as today; production on the most
performant path, co-presentation declared (`Decisions`); scientist-4 Q2–Q5 (`g4.md` `### Results` g4d
spike check); instrument = g4i (`.agent/contracts/g4i.md`). Candidates: an own WebGL2 layer
(`.scratch/agents/researcher-7.md`), sigma.js 4.0.6 through custom layer programs (`researcher-8.md`),
a one-surface variant with labels as one WebGL texture (the most-performant question).

## The spike check (fixed now; a scientist appraises it before the first spike grades)

- **K1 seam.** Each spike = one module exporting `mount(host, onSelect)` + `NETWORK_FONT`, the adapter
  `src/network/canvas.ts` exports (`show`, `zoomTo`, `camera`, `destroy`), plus `primitives()`: its
  drawn geometry in device px for the current camera — dots `{id, x, y, r}`, lines `{id, from, to,
  control?}`, arrows `{id, tip, left, right}`. Registered as `?arm=<spike>` in `tools/layout-budget/page.ts`;
  g4i's layer gate + premises apply unchanged.
- **K2 eligibility** (Q5). The contracted scene = the full asset and its focus views; the features =
  `g4.md` `## Canvas adapter` R1–R6 (screen-fixed dot radius + stroke, parallel fans at
  `PARALLEL_STEP`, quadratic curves, arrowheads `ARROW_LENGTH` × `ARROW_HALF_WIDTH` on the end tangent
  at the target rim, the reveal rule, focus views, tap picking). A missing feature → `ineligible:
  <feature>` before any timing.
- **K3 fidelity C0** (Q2/Q3), on the panel display's Intel GPU, moving + settled: cameras = full fit,
  fit × 1.25 and × 1.6 (centred and off-centre), zoom 1, the acute-pain focus, the opioid-therapy focus
  + its block, the widest one-way fan, the mixed-direction fan (depression ↔ depression treatment, 3 / 1),
  each on 288 × 320 @ 2, 343 × 440 @ 3 and 1152 × 660 @ 1, light + dark. Oracle: (a) `primitives()`
  against the geometry derived from the layout asset + camera alone, ≤ 0.5 device px per point;
  (b) final composited pixels against the Canvas 2D renderer at the same camera and backend — the
  label layer byte-equal outside geometry; geometry pixels within a tolerance the scientist sets
  before the first spike runs. Any miss → `C0 fail: <camera>`, the spike ineligible.
- **K4 timing.** g4c's B1–B4 protocols (`g4.md` `## Budgets (g4c)`) per eligible spike, through the
  harness; the decisive comparison = the paired pilot against the Canvas 2D arm under its stop rule.
  C1 (Q4): an n = 1 development run is a diagnostic and never drops an arm.
- **K5 tie rule C2** (declared now): a spike qualifies by C0 + every budget it is eligible for; among
  qualifiers, the lower B2 missed-fraction upper bound wins; overlapping intervals = a tie, broken
  in this order — no new runtime dependency over one (own WebGL2 before sigma.js), two canvases over the
  one-surface sheet (labels drawn exactly as today), then fewer lines of renderer code.
