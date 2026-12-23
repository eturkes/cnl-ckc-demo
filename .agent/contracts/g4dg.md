# g4dg — grader unit before g4d part 1

Tier `kernel`.

`.agent/contracts/g4d-ruling.md` `## Unit order` step 2: the production arm into the registry, its fidelity topology and K3
roster for the unstyled route — a grader change in its own unit, before the code it grades (`CLAUDE.md` `Engineering`
verification integrity). Part 1's default route turns WebGL (`.agent/contracts/g4.md` `### Geometry backends` W1), so every
consumer that means the Canvas 2D renderer names that route first.

| id | row | witness |
|---|---|---|
| G1 | `mountNetworkCanvas(container, onSelect, options?)`, `options.geometry` `'auto'` (default) \| `'2d'`; behaviour-neutral until part 1: both draw the g4b frame | `pnpm check`; `.agent/contracts/gi-interfaces.md` |
| G2 | every Canvas 2D reference forces `'2d'`: `tools/layout-budget/arm-canvas.ts` (K3's 2D reference, the timed `canvas` arm), `arm-faults.ts` (K3's planted controls, the label-sheet proxy), `tools/layout-probe/probe.ts` (both mounts: `layout:check` grades the forced route whole, R-P3) | `tests/layout-budget-arms.test.ts` K1.9, red on `e5247b7`'s three sources (`expected +0 to be 1`) |
| G3 | arm `webgl` = the shipped adapter on its default route, a timed renderer: `RENDERERS`, `ARMS`, `FIDELITY_TOPOLOGY` `two-layer` (the K3 roster a two-layer arm takes: label sheet, text calls, composite), `page.ts` `LOADERS` in registry order, the page build input (derived from `ARMS`); `--arm webgl --pilot` pairs it with the frozen Cytoscape adapter (g4c's pilot, step 4) | K1.3, K1.4, K1.8, K1.9 |
| G4 | P1 premise (fallback refused, R-P3): a graph canvas reading `data-geometry="2d"` with a `data-geometry-reason` other than `forced` breaks `the network fell back to Canvas 2D (<reason>)`, so no timed or fidelity run times or grades a fallback. P1's layer gate alone counts a latched fallback's lone canvas as a whole graph draw; fidelity's topology (`two-layer`) refuses it there too | `tests/layout-budget-layers.dom.test.ts` `g4dg` ×2, red on `e5247b7`'s `p1.mjs` (2 failed) |

Pin edits (forced by G3; MAIN's ruling under the pin-edit ruling): K1.4's `RENDERERS` and K1.8's `FIDELITY_TOPOLOGY` gain
`webgl`. Original firing: `e5247b7`'s `tests/layout-budget-arms.test.ts` over the widened registry → K1.4 + K1.8 red (2 failed);
K1.3 read red on a misordered `LOADERS` before the order was fixed, so its order check still reads.

The `canvas` arm's records before this unit timed and graded the same Canvas 2D frame it draws now: G1 is
behaviour-neutral, so no earlier record changes meaning. The C2 of record's harness bytes (`8bd6097`) move here; the ruling
consumed that run at its bytes (byte rule), and the requalification + the production C0 run on part 1's bytes.

## Red witnesses

- G2: `for f in tools/layout-budget/arm-canvas.ts tools/layout-budget/arm-faults.ts tools/layout-probe/probe.ts; do git show
  e5247b7:$f > $f; done && pnpm exec vitest run tests/layout-budget-arms.test.ts -t 'K1.9'` → 1 failed.
- G4: `git show e5247b7:tools/layout-budget/p1.mjs > tools/layout-budget/p1.mjs && pnpm exec vitest run
  tests/layout-budget-layers.dom.test.ts -t 'g4dg'` → 2 failed.
