# k3u — K3 grader repairs before the C0 of record (review GI-4…GI-7)

Tier `kernel` (the instrument that grades g4d's renderer choice; no later check re-reads a C0 verdict). A
grader change in its own unit (`CLAUDE.md` `Engineering` verification integrity): every harness byte it
moves voids qual3 and the C0 preview (`.agent/contracts/g4d.md` "A run of record holds for its harness
bytes"); one requalification (`--arm canvas` + `--arm glref` on the panel display) and the C0 of record on
both spike arms run on its final bytes. Rule for each finding: a harness change where the gap lets a
contender pass a predicate K3 or `g4d-appraisal.md` names; narrower contract text where it can only read
red, or where the measurement cannot reach the registered claim.

## Part 1 (landed together)

- **P1 band = the union's visible contour** (GI-6, tester-15 T6). `solidsOf`: outside a group's union the
  distance is exact for strokes, polygons and disks and reads up to 0.22 px short at a curve's cut corners (the band
  widens there); inside, a centre within 1 px of one primitive's own contour is solid exactly when every
  gold sample (`gridCoverage`'s 8 × 8 lattice) within `BAND_REACH` = 1 + √2/16 px of it lies inside the
  union — 1 px plus the lattice's covering radius, so a straight contour 1 px away in any direction meets a
  sample (the farthest such nearest sample lies at √290/16 ≈ 1.064 px). Measured against the
  continuous 1 px rule (scientist-8 r2 D1): the band reads up to 0.09 px wide where a straight contour lies
  just past 1 px (false band), and an exterior region holding no lattice sample — a hole or sliver narrower
  than about √2/8 ≈ 0.18 px — reads solid (false solid: a correct renderer can then read red there, never
  green). The rule only moves a pixel from band to solid against the own-contour rule it replaces (B1). Cost:
  1.1× / 1.8× / 2.6× the old rule at DPR 1 / 2 / 3 on 400 lines over 1152 × 660 (0.4–1.4 s a call).
- **P2 a canvas's place follows the DOM** (GI-7, W4). P1's place cache clears when an element moves or an
  id changes; each read takes the observer's pending records, so a move inside the callback that draws
  counts at once; D2's one lookup per canvas holds between such changes.
- **GI-5 missing cases** (consultant-16, non-author): F51 (H78, H79), F52 (H83), F53 (H87), F54 (H61), F55
  (H32) in `tests/layout-budget-fidelity.test.ts`, each expectation from K3's text or an independent
  computation in the case; base-green, credited by Stryker kills (`mnt5-stryker.md` `## k3u`).
- tester-15's blind suite `tests/layout-budget-fidelity.blind.test.ts` (T1–T11) merged with its helper
  `tests/support/blind-raster.ts`.

## Part 2 (ruled after scientist-8 r2, one round: `.scratch/agents/scientist-8-r2.md` D1–D9)

Repairs, each tightening a check (both arms were previewed, so no byte change may loosen one):

- **P5 delivery checked step by step** (Q8, D5 sound): after each touch step settles, the pointers left down
  sit at that step's points (0.01 CSS px), else `input: step <i> was not delivered as commanded`. It grades
  delivery at checkpoints, not a complete path or a presented frame.
- **P6 rest observed or capped** (Q9, D6): `rest` reports whether a 300 ms quiet window was seen. A view whose
  rest hit the 2 s cap reads `rest: capped` — unresolved, never a fail (K3 admits an arm that redraws every
  frame); its remedy is a spike revision. Sampled captures that agree are reported as sampled agreement only.
- **P7 a control is never vacuous** (Q2, D7): a control with no graded case, or a graded case without its clean
  case, fails the qualification by name.
- **P8 K5's order is the registered one** (Q19, D7): `selectArm`'s `prefer` = K5's fixed stack order (own
  WebGL2 two-layer, then sigma.js), filtered to the C2 arms.
- **P9 a graph draw = the host's live canvases that drew** (D9a): P1 records the canvases that drew in a callback
  and counts a graph draw only when that set is non-empty and holds every canvas the host holds at the
  callback's end; a canvas that drew and left, or its undrawn replacement, earns nothing.
- **P10 colour gold from the shipped tokens** (D9c): each theme's expected colours come from `src/app.css`
  itself, never the candidate page's computed values.
- **P11 a cut run is partial** (D9d): a `--viewport` cut reads as a development run, like `--theme` and
  `--views`; a qualification or a contender's pass needs all six cells.
- **P12 overlapping dots** (D9b): an unordered overlap of two differently coloured dots admits either colour,
  never a third or the background; ruled by whether any K3 camera of the shipped asset shows one (see
  `## Dot overlaps`).

**Unmeasured — named on every C0 verdict line and in the g4d ruling** (contract rows of the g4d production unit,
where one arm makes a submitted-geometry witness feasible):

- **caps ≤ 0.45** (Q17, D2): on the composite path the cap sits under the head's tip; a sound estimate needs the
  stroke isolated or its submitted endpoints witnessed. A large overrun is refused by the band where the cells'
  firing says so (`## Cap firing`).
- **the continuous centreline/contour maximum ≤ 0.25 px** (Q17, D8): the slab centre bound is a per-slab mean
  (≤ 0.45 px over 8 CSS px), a different predicate.
- **one fan assignment per pair across a cell's cameras** (Q4, D4): per-pair pins can refuse a legal renderer
  and marginal intersections cannot prove joint consistency. Spike-stage witness: both adapters compute bends
  from the model and line membership at view preparation (`src/network/{gl2,sigma}/adapter.ts` at the frozen
  revisions, source read).

**Wording** (D8, the scientist's): Canvas repeatability = 30 re-shown captures compared with the backing RGB +
26 second screenshots of the held scene; the fan law rematched on fixed views (F13 up to four lines, F14 one
DPR + spot checks); `heads` names a place near a tip, not a cause; label calls = the last callback that issued
text calls, the sheet exact and the sampled composite within one code — neither identifies a frame's age; a
twin's equal positive added vertex × instance total, not submission identity; the readback probe = an
intervention, not backend telemetry; equal harness bytes = necessary, not sufficient, for a transfer (the spike
tree adds two arm shims and modifies the registry and the page loader).

## C0 preview

The preview on the old grader (gl2 `584a968`, sigma r2 `d509492`): gl2 60/60 on all six cells; sigma r2 60/60 at 320
light + dark, then exit 3 at 375 light, `TraceError: presentations out of order at draw 3` in `periodOf`. Four repeats
of that cell passed (`.scratch/g4c/g4d/tracecls/`): r2 ×3 on the same bytes, r1 `275ac46` ×1 (an older gold, the same
`trace.mjs` and `periodOf`) → a flake
in the display-period read, not the r2 change (queue row `The display-period read refused a sound page's trace once`,
`.agent/deferred.md`). The preview is never of record: its bytes predate k3u and its shots exposed both arms.

## Red witnesses

- P1: `wt/tester-15` `d13af31`, `pnpm exec vitest run tests/layout-budget-fidelity.blind.test.ts` → 3
  failed, 70 passed (T6: `expected -1 to be 1` ×2, `expected undefined to be 1`); on part 1, 73/73.
- P2: `tests/layout-budget-layers.dom.test.ts` "W4 a layer whose canvas left the host leaves the gate"
  on the unfixed `p1.mjs` → 1 failed (`expected 1 to be 2`); "W4 a host renamed in the callback that
  draws" with the id observation removed → 1 failed (`expected 2 to be 1`).

