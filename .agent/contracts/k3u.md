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

## Part 2 landing

- **P5** `downAt` (`k3-gesture.mjs`) after each step settles: the pointers left down sit at that step's points, else
  `input: step <i> was not delivered as commanded`; the final-only check retires, subsumed. F24's "log short of the last
  move" re-plants: the fake's `drop: 1` cut every read's last event, which the per-step check now refuses at step 0, so
  the case is `lose: 4` (the last move never reaches the page) → `step 4`; the original check fired
  `input: the touch script was not delivered as commanded` on `drop: 1` at `9d5bd23`.
- **P6** `rest()` → `observed | capped`, carried on every scene result; `c0Verdict` (`k3.mjs`) sets a capped case's faults
  apart → its cell `inconclusive` unless a resolved case fails; a capped view on the Canvas reference exits 3
  (`input: rest capped on …`), a capped glref view fails the instrument (`c0Counts`: a fixture reads pass or fails),
  and a reference sheet read where the page never rests is refused (`input: the reference sheet never came to rest`);
  the log reads `rest: capped (unresolved)` and `sampled agreement only`. `g4d.md` K3d amended.
- **P7** `gradeControl` (`k3.mjs`): `no graded case` | `<name>@<phase> has no clean case` | `… has <n> clean cases`
  (D7's one clean case each) → `VACUOUS`, exit 3.
- **P8** `K5_ORDER` + `k5Prefer` (`select.mjs`). **P9** P1's `drawn` set against the host's live graph canvases at the
  callback's end, non-empty. **P11** `fidelityPartial` + `FIDELITY_VIEWPORTS` (`k3.mjs`).
- **P10** `themeGold(theme)` (`k3.mjs`) parses `src/app.css` through `tools/contrast.mjs` `themeTokens`; the harness
  carries it as `gold`; the page's `budget.token` member leaves; the run record's `edge` and `surface` are the gold.
- **P12** `overlapCheck` (`fidelity.mjs`) over the overlap pixels `exemptOf` leaves open, label ink excluded: a pixel
  deeper than `BAND_REACH` inside every dot reaching it reads one of their fills within `BOUNDS.band`, else
  `band dot overlaps: N solid pixels off …`; its misses join `off` for `beyondClean`. Control `dot-overlap`
  (`arm-faults.ts`: each overlap of two differently filled dots painted `#00ff00`) on `fit` (`K3_SCENE_CONTROLS`).
- **Unmeasured** `K3_UNMEASURED` + `c0Summary` (`k3.mjs`) end every candidate C0 verdict line; the g4d unit's rows U1–U5
  (`g4d.md` `## Production unit rows`).

## Development cuts (part 2)

On the panel display (`:7`, `quiet-run.sh`, `QUIET_NOFREEZE=1`), `--fidelity --scenes-only --viewport 375`, both themes;
logs `.scratch/g4c/k3u2/devcut/`.

- `--arm canvas`: every scene control refused beyond its clean case (`dot-overlap` 1/1 by `band dot overlaps`),
  repeatability 26/26, no `input: step`, no `rest: capped`, no `VACUOUS`, no `band dot overlaps` on a clean scene; nominal
  accuracy off the ideal on whole views as g4h recorded. Exit 3 = `input: mixing`: a `--scenes-only` cut holds no
  primitive to read the mixing from.
- `--arm glref`, light: every label, GL and inventory control refused, labels and camera exact; scenes 5/30 within
  bounds — `band edge`, `band dots`, `heads` at a few pixels a view (2–2,317), 25–29 codes off. The same three views
  read byte-identical faults at `9d5bd23` (part 1 without part 2) and pass at `0e78b41` (before part 1; band worst 0):
  part 1's union band (GI-6) refuses the K3 positive where a pixel is covered jointly by two primitives of one colour,
  which a coverage-antialiased rasterizer composites below the union (two halves ≈ 0.75). **The requalification is blocked**
  until either glref composites each paint group's union (the ruled contract kept; lean) or a non-author ruling amends
  GI-6. A band that leaves jointly covered pixels ungraded (`coversRimAlone`) is parked on `wip/k3u-band-joint`
  `5665b04`: it turns tester-15's three crossing/touching cases and F57 red, so it lands only under such a ruling.
  Resolved by `## Part 3`: glref composites each group's union, and the band waives a miss only on a gap of R6.
- `canvas 1152` and `glref 1152` not run: stopped to free `:7` for the discrimination.

## Dot overlaps

Census (`.scratch/g4c/overlap-census.mjs`): the shipped asset's full views by `viewModel` + `zoomOf`, differently filled
dot pairs within r_a + r_b + 2 device px; px = pixels the P12 rule grades / pixels left open near a contour.

| canvas | fit | zoom1.25 | zoom1.6-off |
|---|---|---|---|
| 288 × 320, DPR 2 | 20,070 pairs; 9,127 / 57,622 px | 13,214; 12,577 / 68,690 | 7,762; 16,031 / 75,331 |
| 343 × 440, DPR 3 | 11,430; 49,111 / 131,469 | 7,301; 68,448 / 142,511 | 4,221; 91,062 / 134,795 |
| 1152 × 660, DPR 1 | 1,416; 1,733 / 18,128 | 434; 745 / 6,490 | 133; 157 / 2,603 |

Every zoom-1 full view: 0; `refocus` = fit. Focus and gesture views are uncensused (their nodes come from the page). Ruling:
some views overlap → the some-allowed-foreground rule (P12), never a refusal of the scene.

## Cap firing

`tests/layout-budget-fidelity.test.ts` "k3u cap firing": one straight line at a 200 × 140 fit, its stroke run on through the
1 CSS px gap to the target dot's rim. DPR 1 and 2: nothing beyond the clean case; DPR 3: `band background` (6 px) +
`heads`. So the 375 cell refuses a whole-gap overrun and the 320 and 1152 cells pass it: caps stay unmeasured (U1). The
case pins the grader as it stands, base-green by design: a firing record, uncredited.

## Part 3 (GI-10; ruled by scientist-9 r1 + r2, `.scratch/agents/scientist-9.md`, `scientist-9-r2.md`)

- **glref composites each paint group's union** (`arm-glref.ts`; r1 S1 supported): each group — the lines with
  their heads, then one per dot fill the scene's classes name, every one, so K3e's inventory deltas stay the
  instances' — rasterizes into a 7 × 7-per-pixel R8 sample mask as a union, then one resolve composites it at alpha
  n/49. Before, each primitive composited at its own coverage: two same-colour halves read ≈ 0.75 where the union
  reads 1 (GI-10's 25–29 codes). The stencil retires; `offscreen` composites into a framebuffer nothing shows.
- **The band waives a missed solid only on a gap of R6 within 1 px** (`fidelity.mjs` `gapWithin`, `stationary`,
  `quadraticHolds`, `quadraticDepth`, `exactOutside`, `exactDepth`, `bandCheck`). The residue after the glref repair
  was P1's recorded false solid — a sliver the 1/8-px lattice misses reads solid, "a correct renderer can then read
  red there": at all 10 glref misses (375 light: zoom1-anchor 1 px, fan26-head 9, 2 codes) R6's union leaves a point
  outside 0.10–0.48 px from the centre (r1 S4, an independent true-curve oracle). `solidsOf`, fan assignment and B1
  stay as at `8c2a200`; `bandCheck` adjudicates each missed group solid alone — equivalent for the band's pass
  (r2 R2): **waived** (`gaps`) on a point in the closed 1-px disc outside every shape near it read exactly (curves
  from their stationary points, never the chords); **kept** on a certificate — each cell's depth bound (chordal less
  `CHORD`, else `exactDepth`) covering its half-diagonal; else **unresolved** (`GAP_FLOOR` 2⁻²⁰ px, `GAP_BUDGET` 2¹⁶
  cells, breadth first). An unresolved miss carries its own band label (off sets keep it), is no tip's
  (`resolvedKeys`), leaves a case of nothing else `undecided` (`c0Verdict`: the cell inconclusive unless a resolved
  case fails), never refuses a plant, and makes a legal positive that adds only it `VACUOUS` (`gradeControl`);
  `bestGold` ranks a fan assignment by its resolved faults first. Scene lines print `<n> misses on a gap, <m>
  unresolved`.
- **Rejected first design** (r1 S2/S3/S5 overstated): a per-centre certificate inside `solidsOf`, read through the
  chords — the chords open slits R6 closes (a true-solid +2 passed) and hide slits R6 opens; it also moved fan
  tie-breaks and ran 14 min CPU-bound on the 1152 cell (DPR 1). The rescue on a whole 1152 fit view with all 66,395
  group solids 2 codes off: `bandCheck` 3.6 s beside `solidsOf`'s 3.3 s (`.scratch/g4c/k3u2/glfix/worst.mjs`).
- **Limits** (r2 R1/R4): a contour exactly 1 px off opens beyond the closed disc, so its miss stands (F61); R6's
  curves are regular (B′ ≠ 0); shapes that only touch leave a seam no depth bound certifies → unresolved (F64, a
  method pin, not an oracle). Inherited from part 1 and declared: `K3_UNMEASURED` "R6's band edge where the lattice
  and the curves' chords misplace it…" (a contour 1–1.088 px off or a chord-only slit reads band; an edge the chords
  move past 1 px reads solid, a background miss included), `.agent/contracts/g4d.md` U6.
- **Fan ranking counts a miss as the band does** (`solidMisses` `rescue`, `gapReader`): glref 1152 light read 28/30 —
  fan26-head 2 px and fan31-tail 1 px, 2 codes — where glref drew a mixed pair's other legal assignment. Under glref's
  own assignment one of 49 samples falls in a slit the lattice reads solid, so both assignments tied at one miss and
  option order chose (probe `.scratch/g4c/k3u2/glfix/glref-chords.mjs`). Ranked on the misses the band keeps, both
  views pass, 6/6.
- **Development runs** (`:7`, `--scenes-only`, light, this design): glref 375 fit, zoom1-anchor, fan26-head 7/7; glref
  320 30/30, 0–12 misses on a gap a view, 0 unresolved; glref 1152 28/30 before the ranking fix, its two failing views
  6/6 after. The 1152 cell runs 41 min (DPR 1 puts most line pixels in the lattice's reach). Canvas 1152 not run here.
- **Cases** (`tests/layout-budget-fidelity.test.ts`): F59–F65; GI-10's `c0Verdict`, control and `bestGold` cases;
  F56–F58, B1 and tester-15's blind suite unchanged and green.

## Part 3b (the GI-10 readers against independent oracles)

- Cases "k3u 3b" Q1–Q9 + K1–K4 (`tests/layout-budget-fidelity.test.ts`): R6's stroke read from its definition,
  depth bounds probed around their point, gap searches over geometry built with its answer, the band's counts against
  a pixel count of its own, and the verdict reads' unresolved arms. Oracles + kills → `mnt5-stryker.md`
  `## k3u part 3b`; its 59 survivors, read equivalent by MAIN, ruled in `## consultant-16 r2` (T2 + T5 specified → Q10 +
  Q2d; T7, T9, T10 open).
- Behaviour-preserving cuts on the way: `stationary`'s straight-curve `else if`, `bandCheck`'s `index === 0` label
  arm, `bestGold`'s `find`; `quadraticHolds` + `quadraticDepth` exported for the cases.

## Part 4 (consultant-16 r2's rulings)

- **Fans rank kept misses before unresolved ones** (F1; `fidelity.mjs` `missSplit`, `k3-scene.mjs` `fanRank`): part 3
  summed a fan option's kept and unresolved misses, so an option one kept miss refutes (a fail) outranked one two undecided
  misses leave open (inconclusive, `g4d-appraisal.md` Q2). Now: fewest subject-metric faults, then fewest kept misses,
  then fewest unresolved; `solidMisses` stays their sum, the band's `over`. Cases F1.1–F1.3 ("k3u part 4").
- **`standing` reads the lattice's solids unrescued** — a risk consultant-16 flagged, unruled; MAIN's reading
  (`mnt5-stryker.md` `## consultant-16 r2`): a slit or chord error under the lattice step leaves a blended pixel that
  matches neither option, so it can leave a wrong fan standing, never refute the right one.
- **Missing cases the ruling named** (each green on the grader it grades; credit `## consultant-16 r2`): C1's wrapper
  move (P2's place cache), C2's reflected points (F66), K9's first quiet window (P6), T2's empty region (3b Q10), T5's
  centre of curvature past h (3b Q2d). Open, recorded: C5, K1, T7, T9, T10.

## Part 5 (the requalification's legal positive; ruled by scientist-9 r3, `.scratch/agents/scientist-9-r3.md`)

- **Found by the requalification on `449f427`** (`.scratch/g4c/k3u4/requal/canvas.log`): `--arm canvas` exit 3, 146 of
  150 control lines n of n; the four others = `reflect` on the 320 + 375 cells (10 cases). Canvas 2D's clean
  `opposite2`/`mixed31` fans there miss the union band (Part 1) at their own pixels; the mirror repeats those misses at
  the mirrored pixels (50/50 miss centres map through the reflection, 0/50 at the same place: scientist-9 r3 R1), so
  `beyondClean` read them as added. `src/network/canvas.ts` = qual3's bytes; the grader moved. Attribution to Part 1
  alone = inference.
- **A legal positive vouches only beside a settled ideal** (`gradeControl`): its clean case must rest and read no fault,
  decided or unresolved (a shared unresolved miss reads as nothing added: R2), the positive itself must rest, and a
  `landed` witness must see the plant — for `reflect`, `mirroredFan`: the capture reads under its clean fan with every
  forward and reverse offset negated (`fanCase` now reports the whole `fan` it passed under). Each failure reads
  `VACUOUS` by name.
- **The mirror is planted on both reference arms, registered before grading** (R3): the reference GL rasterizer negates
  every bend (`arm-glref.ts` `reflect`, `K3_GL_FAN_CONTROLS`) on every canvas — its clean fans draw R6's ideal; Canvas
  2D's own path keeps `reflect` on the 1152 canvas alone (`K3_FAN_CONTROLS` `viewports`), an independently built
  mirror, where its clean mixed fans read on the ideal (8/8 on `449f427`). An off-ideal clean fan there fails the
  qualification. The phone canvases' Canvas mirror is no claim of this check.
- **Each control holds its table's roster** (R5): the cases its table declares at the cell, or `VACUOUS` — four mirrors
  never read as one.
- **Refusals report corroboration** (R4): `corroborated` = a matching decided fault under a key the clean case lacks, or
  a pixel count above the clean case's own; a refusal without one is named `uncorroborated` beside its line, never
  graded (a true displacement can keep its count), and MAIN rules it. On `449f427`'s Canvas run all 960 refusals were
  corroborated.
- Metamorphic case P5.6: `expectLine` at −bend = the reflection of its stroke and head at bend across the chord (base
  corners trading places), the middles on opposite sides — supplemental, never a stand-in for the rendered mirror.
- Qualification roster (R5): `--arm canvas` 24 control lines a cell + `reflect` on 1152 light and dark = 146, 968 cases
  (960 refusals, 8 legal); `--arm glref` 11 a cell = 66, 138 cases (114 refusals, 24 legal); 212 lines, 1,106 cases.

## Close (S7)

The requalification of record (`--arm canvas`, `--arm glref`, `--arm glsheet`) passed on the spike tree `8bcff2c` on the
Intel panel (`g4d.md` `## K3 qualification state (g4h)`), and the C0 of record ran on both spike arms and on C there
(`.agent/contracts/k3s.md` `## S7 state`): each fails every cell by its own MIN/MAX join, never by a grader refusal.

## Red witnesses

- P1: `wt/tester-15` `d13af31`, `pnpm exec vitest run tests/layout-budget-fidelity.blind.test.ts` → 3
  failed, 70 passed (T6: `expected -1 to be 1` ×2, `expected undefined to be 1`); on part 1, 73/73.
- P2: `tests/layout-budget-layers.dom.test.ts` "W4 a layer whose canvas left the host leaves the gate"
  on the unfixed `p1.mjs` → 1 failed (`expected 1 to be 2`); "W4 a host renamed in the callback that
  draws" with the id observation removed → 1 failed (`expected 2 to be 1`).
- Part 2, `wip/k3u2-red`, each rerun from committed state in a worktree: `git checkout <sha> -- tools tests && pnpm
  exec vitest run <suite> -t '<pattern>'`.
  - `34ce478` (9d5bd23's harness; P8/P11 after a behaviour-preserving extraction), the layers, select and fidelity suites,
    `-t 'D9a|k3u P8|k3u P11'` → 5 failed: D9a ×3 (`expected 2 to be 1`, `expected 1 to be +0` ×2), P8
    (`[ 'sigma', 'gl2' ]`), P11 (`expected false to be true`).
  - Then each the part 2 tree with one repair undone, fidelity suite: `f1fbb4f` P10 `-t 'k3u P10 the colour gold is the
    shipped'` → 1 failed (`expected [] to deeply equal [ StringMatching ]`); `21d092c` P12 `-t 'k3u P12'` → 2 failed (a
    third colour and both dots left out grade `[]`); `a941c3f` P5 `-t 'k3u P5'` → 1 failed (`promise resolved … instead of
    rejecting`); `04abcfe` P6 `-t 'saw P6'` → 2 failed (`rest` undefined; `verdict: 'fail'` for `'inconclusive'`); `c85cd23`
    P7 `-t 'k3u P7'` → 1 failed (`expected [] … [ 'no graded case' ]`); `1f55a38` unmeasured `-t 'every C0 verdict line'` →
    1 failed (`3/4` for `2/4`, no unresolved, no unmeasured); `18d6e73` P6's sheet edge `-t 'P6 a reference sheet read where
    the page never rests'` → 1 failed (`promise resolved … instead of rejecting`); `9847adf` P7's duplicate edge `-t 'k3u P7'`
    → 1 failed (`[ +0, [] ]` for `[ +0, [ 'fit@0 has 2 clean cases' ] ]`).
  - New pure code whose base has no such export (`themeGold`, the `c0Verdict` table rows past P6's, `gradeControl`'s sound
    rows, `downAt`, `overlapCheck`) takes its credit from `pnpm stryker` (`mnt5-stryker.md` `## k3u part 2`).
- Part 3, `wip/k3u3-red`, from committed state in a worktree: `81f983f` (`8c2a200`'s grader with the GI-10 cases,
  `bestGold` extracted with its ranking), `pnpm exec vitest run tests/layout-budget-fidelity.test.ts -t 'GI-10'` → 9
  failed, 1 passed (F62, by design): F59 `['fault','fault']`, F60 shrunk `[0,0.004,0]`, F61, F63 `'fault'`, F64, F65
  `[1,1,1]`, the `c0Verdict`, control `[0,0,1,0]` and `bestGold` cases, each an assertion; `4397d24` (+ the rejected
  chord-only band), `-t 'F62'` → 1 failed, `['waived','waived']`. The glref repair's red = `devcut/glref-375.log`
  (scenes 5/30, 25–29 codes; `## Development cuts (part 2)`).
- Part 4, `wip/k3u4-red` `8a7f4e5` (`missSplit` + `fanRank` with part 3's order, kept + unresolved summed, and the part 4
  cases), from committed state in a worktree: `pnpm exec vitest run tests/layout-budget-fidelity.test.ts -t 'k3u part 4'`
  → 1 failed (F1.1, an assertion), 2 passed (F1.2, F1.3: the seam and the wiring, green on the extraction by design).
- Part 5, `wip/k3u5-red` `dc7dca0` (`449f427` + the part 5 cases + present-but-wrong stubs: `mirroredFan` and
  `corroborated` always true, `K3_GL_FAN_CONTROLS` empty, `gradeControl` and `fanCase` as on `449f427`), from committed
  state in a worktree: `pnpm exec vitest run tests/layout-budget-fidelity.test.ts -t P5` → 7 failed (P5.1–P5.5, P5.7,
  P5.8, each an assertion), 3 passed (P5.6, base-green by design — credit `mnt5-stryker.md` `## k3u part 5`; two older
  `k3u P5` cases). The harness repair's red = `.scratch/g4c/k3u4/requal/canvas.log` (`reflect` MISSED on 320 + 375).
- Part 3b: every case passes on part 3's bytes by design (the part 3 readers against oracles of their own); credit =
  `pnpm stryker` (`mnt5-stryker.md` `## k3u part 3b`). Q2c is probe750's input: on the `750:22` mutant
  `quadraticHolds` reads `'in'` (`.scratch/g4c/k3u3b/red2c.mjs`).
