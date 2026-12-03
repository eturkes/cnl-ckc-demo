# g4i — budget instrument for a two-layer renderer (draft for review)

Tier `kernel` (a grader change; no downstream re-check). Binding: user rulings — WebGL geometry,
labels a separate Canvas 2D layer above it, joint presentation proven (`Decisions`); scientist-4
Q1–Q6 as ruled (`g4.md` `### Results`, g4d spike check). Applies to every arm the harness times.

## Predicates

- **W1 witness patches.** In the instrumented budget page alone (never the shipped app), each visible
  layer paints a reserved patch — a few device px in a corner outside every graded region — whose
  RGB encodes its content revision (view generation, camera revision, size/DPR folded to 24 bits by
  a recorded map). A layer that did not redraw keeps its old patch.
- **W2 observer outside the renderer.** CDP `Page.startScreencast` (lossless PNG, every frame the
  compositor offers) on an UNTIMED validation pass over the same gesture trajectory as the timed run;
  each captured frame decodes both patches; a frame counts only when both decode, agree, and name a
  revision the page logged. Any disagreement refuses the arm `endpoint: layers disagree at frame <n>`.
- **W3 controls before any arm is graded**, through the same observer: labels one revision late,
  geometry omitted for one revision, and both layers swapped — each must be refused by name; a clean
  pass must not. A control reading clean = harness failure, exit 3.
- **W4 timed runs stay unperturbed.** No screencast during a timed run; P1 counts a draw only when
  BOTH layers drew in that callback (the WebGL arm wraps its draw calls; the 2D layer its fill/clear),
  and records each layer's revision beside the draw mark; the validation pass licenses the timed
  pass for the same build, page and trajectory.
- **C0 fidelity, C1 diagnostic, C2 tie rule** as `g4.md` `### Results` records them.

## Open for review

Screencast's frame coverage (does it offer every presented frame, or sample?) and whether an untimed
pass licenses a timed one — the scientist's to appraise before code.
