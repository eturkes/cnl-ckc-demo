# k3e — K3's thin seams (a grader change before lane (d)'s rerun)

Cause: `.agent/contracts/g4d.md` `## Lane (d) on the Mac`. The production C0 on the Mac refused one pixel of the 320 canvas
(288 × 320 @ 2) in `focus-opioid`, `block-pan-held` and `block-pan-settled` — one geometry, translated by the block pan
(scientist-21 E3): device (330, 301) / (303, 161), 1.270 and 1.644 device px from `line:23`'s and `line:370`'s centrelines
(half-width 1.5). The ideal strokes overlap there by ~0.07 px, so K3's union rule grades the pixel solid; the shipped mesh
(sag ≤ 0.05, inside U2's 0.25) leaves 2 of 256 points of it uncovered, and the capture reads [149, 159, 168] over [120, 131,
143] on [238, 241, 244] — the 3/4 blend, one 4× sample short (compatible with an MSAA miss, not proved: Metal's sample sites
unmeasured). Ruling (MAIN): a grader defect — K3 demanded full coverage where U2 admits geometry that leaves a point of the
pixel bare. Tier `kernel`. Appraisal `.scratch/agents/scientist-21-k3e.md` E1–E7 (scientist-21), every row adopted.

## Rule (S1–S5)

| id | row |
|---|---|
| S1 | **Guaranteed core.** A shaft's (R6 stroke or curve) core = its ideal eroded by `CORE` = 0.25 device px (U2's admitted contour bound), per whole shaft, never per chord or triangle; a head's and a dot's core = its exact shape. |
| S2 | **Seam witness.** After the gap rescue reads `none` on a missed solid of group k at pixel centre p: a point of p's pixel square (each coordinate within 0.5) strictly outside every closed core of group k's primitives near p. A lone shaft never yields one: a solid centre lies >= 1 px deep, so its square lies >= 1 − √0.5 = 0.293 > 0.25 inside (scientist-21 E1). |
| S3 | **Eligible paint.** Group k holds shafts and heads alone near p (no disk), and no lower group comes within 1 px of p: the colour beneath is the background. Background, dot and label misses never take the waiver. |
| S4 | **Colour guard (one-hole allowance, predeclared).** The pixel reads the group's colour over the background at 3/4 coverage, each channel within 1 code of (3·fg + bg)/4 — one 4× sample short. A wrong colour (a +2-code channel shift), a 2/4 resolve or the bare background stays a fault. |
| S5 | **One verdict for both readers.** `bandCheck` and `missSplit` (fan ranking) ask one reader per miss: `gap` (k3u GI-10) → waived; `seam` (S2–S4) → waived, counted apart (`seams` counts every one; `seamAt` holds the first 4,096 with their RGB, as `off` keeps its first 4,096); `floor` (a gap or seam search past `GAP_FLOOR` or `GAP_BUDGET`) → `band unresolved`; `none` → kept. A miss the gap search leaves `floor` is never rescued by S2. |

The search (scientist-21 E5): a quadtree over the pixel square, breadth first, one `GAP_BUDGET` per search (the gap search and the seam search each). A cell is safe
when one core holds it — a certified depth (exact for a straight shaft, `quadraticDepth` for a curve, exact for a head) at
least `CORE` + its half-diagonal, or a convex core (straight shaft, head, dot) holding its four corners; its centre is the
witness when it lies strictly outside every core — certified for a curve by `quadraticHolds` `out`, or by a point
outside the ideal closer than `CORE` along the normal through its nearest centreline point or across a butt end; a curve
point no certificate reaches stays undecided, and the cell divides.

## Acceptance

- Red first (`tests/layout-budget-fidelity.test.ts` `k3e`): E4's thin pair — two R6 curves bowed toward each other,
  overlap 0.07 at the third standard 4× site (0.125, 0.625) of pixel (0, 0), d = 2, h = 1.5, sag 10 — read [149, 159,
  168]: today's grader keeps the miss (`band edge: 1`); the rule waives it as a seam in `bandCheck` and `missSplit` alike.
- Faults kept (each green today, credited by `pnpm stryker` over the new reader): the pair at overlap 0.54 read 3/4;
  two straight shafts whose cores touch exactly (y = 0.5 ± 1.25, h = 1.5) read 3/4 — a fault, never `floor`; a lone
  shaft 1.10 deep read 3/4, and 1.5 deep read as background; a missing shaft; the thin pair read +2 on red alone, read
  2/4, read as background; F62 (+2 red where a curve and a straight overlap) and F64 (two touching rectangles stay
  unresolved) unchanged; a property over horizontal shaft pairs and 3/4 reads against an interval oracle of the cores.
- The Mac reruns on identical closure bytes: the requalification (`--arm canvas`, `glref`, `glsheet`) qualifies with every
  control refused as before — first `wrong-tangent` on `fan26-head` and `no-head` on `fan26-head` / `fan31-tail`
  (E2: tip-only witnesses) — then the production C0 (`--arm webgl`) passes 60/60 in every cell, its seam waivers logged; then
  `.agent/contracts/g4d-closure.json` from those runs.

## Original firing

Today's `bandCheck` keeps E4's thin-pair miss: `band edge: 1 solid pixels off` (red witness `wip/k3e-red`), as the Mac's
production C0 kept (330, 301) and (303, 161) at `4ba8612`'s grader (`.scratch/g4d/mac-p1/c0-webgl.log`).
