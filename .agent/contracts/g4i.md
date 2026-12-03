# g4i — budget instrument for a two-layer renderer (draft for review)

Tier `kernel` (a grader change; no downstream re-check). Binding: user rulings — WebGL geometry,
labels a separate Canvas 2D layer above it, joint presentation proven (`Decisions`); scientist-4
Q1–Q6 as ruled (`g4.md` `### Results`, g4d spike check). Applies to every arm the harness times.

## Predicates

- **W1 witness patches.** In the instrumented budget page alone (never the shipped app), each visible
  layer paints a reserved patch — a few device px in a corner outside every graded region — whose
  RGB encodes its content revision (view generation, camera revision, size/DPR folded to 24 bits by
  a recorded map). A layer that did not redraw keeps its old patch.
- **W2 (scientist-5 G1/G2 unsound → amended)**: screencast samples frames, stamps capture time, not
  presentation, and replays another run ⇒ it serves C0 fidelity diagnostics alone, never a timed
  license.
- **W4 premises enforced, co-presentation DECLARED** (user ruling after scientist-5 G5–G7: G5/G6
  unsound as a proof — Chromium publishes each canvas independently; the user accepts the assumption
  for production's most performant path): every budget verdict states "assumes one callback's two
  canvas updates co-present". Per timed presentation, enforced: a
  timed frame counts only when (a) both layers drew in ONE requestAnimationFrame callback, each
  logging its content revision, equal; (b) that main frame's PipelineReporter reads
  STATE_PRESENTED_ALL (never PARTIAL); (c) per run, neither canvas can present on its own path — no
  `desynchronized`, no OffscreenCanvas / transferControlToOffscreen, preserveDrawingBuffer false, the
  label canvas above the WebGL canvas in z-order — read back from the live contexts; any premise unmet
  → `inconclusive: endpoint`. Pinned to Chromium 153.0.8010.12's commit path (sources cited in G5).
- **W3 controls** add, per scientist-5 G3: labels in a later callback than geometry (split), each layer
  omitted, a desynchronized WebGL context, an offscreen-transferred canvas, swapped z-order, a
  witness patch lost; each refused by name before any arm grades.
- **C0 fidelity, C1 diagnostic, C2 tie rule** as `g4.md` `### Results` records them.

## Open for review

Screencast's frame coverage (does it offer every presented frame, or sample?) and whether an untimed
pass licenses a timed one — the scientist's to appraise before code.
