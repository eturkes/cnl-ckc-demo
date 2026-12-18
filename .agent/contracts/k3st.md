# k3st — K3's styled gold (g4d step 5), a grader unit before part 2 draws styles

Ruling: `.agent/contracts/g4d-ruling.md` `## Unit order` 5 + `## Part 2 rows` (its R1–R5 = Y1–Y5 here; R1–R6 in `g4.md`
stay g4b's predicates). Y1–Y4 enter `g4.md` `### Line styles` now, because this unit's gold and `layout:check`'s new
predicates encode their geometry; part 2 (step 6) draws them on both backends. Y5 (the move into a focus view) stays held
until B3's split is ruled (step 5's second grader unit, `b3s`). Assurance tier: `kernel` (no downstream check re-grades a
grader).

## Y rows (CSS px; device px = CSS px × DPR; every length screen-fixed)

The path `P` of a line = its R6 centreline (`g4.md` `## Canvas adapter`): from the source's point to the tip, the point
`R_target + 1` short of the target's, straight or the quadratic. `s` = arc length along `P` from the source's point,
`|P|` its whole length. `w` = the line's width: 1.5, or 2.5 when highlighted (Y3).

| id | row |
|---|---|
| Y1 | Style per document kind (`line.kind`): `recommendation` solid (today's stroke); `implementation` dashed — butt-ended runs of `P` over `s ∈ [10k, 10k + 6]` for each whole `k ≥ 0`, cut to `[0, \|P\|]`; `supporting` dotted — a disk of diameter `w` centred on `P(4k)` for each whole `k ≥ 0` with `4k ≤ \|P\|` (a dot within `w/2` of the tip reaches past it by that much). The pattern restarts on every line at the source's point; the 7 × 6 arrowhead stays solid for every kind; every kind draws in `--graph-edge` (kind = pattern, never hue: the codebook owns hue). |
| Y2 | A superseded line (`line.superseded`) carries a strike: two butt-capped bars of length 8 and width `w`, each centred on `P(\|P\|/2)`, turned +60° and −60° from `P`'s tangent there, in the line's colour; the line keeps its kind's pattern. |
| Y3 | `highlight(ids \| null)`: the named lines that the view draws draw after every other line and before the dots, in `--graph-highlight`, at `w` = 2.5 with their pattern, strike and 7 × 6 head; every other line keeps its look (no dimming). A named line that `kinds` hides stays hidden; an id outside the view's lines throws by name. `null` clears; a highlight survives pan, zoom and `kinds`, and `show` clears it. A cleared highlight leaves the frame byte-equal to the frame never highlighted. |
| Y4 | `kinds(on)` (full view): the lines whose kind is outside `on` are not drawn; the set holds across `show`s until the next `kinds`; a focus view draws all its lines. The camera, every dot and every label stay (no refit). An unknown kind throws by name. |
| Y5 | held (the move into a focus view, `g4d-ruling.md` R5) |

`--graph-highlight` = a new token, light `#171b21`, dark `#f2f4f7`, declared in `contrast:check` as a LARGE pair on
`--surface-sunken` in both themes.

## MAIN's rulings on the ruled text (each a reading or a change, with its reason)

- **Y1 supporting = dots at a 4 px step, not R1's 1.5 on / 3.5 off.** Rendered at DPR 3 (`.scratch/k3st/shots/`), 1.5/3.5
  with round caps draws 3 px runs that read as short dashes beside implementation's 6/4, while round dots separate from
  dashes at a glance and let the 944 supporting lines recede behind the 66 recommendations (advisor concurs). Owed before
  the gold lands: the same comparison on the full view at DPR 1 and 2 through `glref` (`.scratch/k3st/`); the user's
  live review at g5 rules the look.
- **Y4 fans re-spread over the drawn lines.** R6 defines a fan over "the `n` lines the view draws for the pair", so a
  hidden kind leaves its slots: keeping them would draw a lone remaining line curved round an absent sibling. R4 is silent.
- **Y4 binds the full view alone, as R4 states.** A focus view is one rule's, concept's or trace's set: hiding a kind there
  could leave it lineless.
- **Y3 colour = the text colours** (a darker, thicker line; no hue beside the codebook's seven).

## Gold (`tools/layout-budget/fidelity.mjs`, pure)

- `arcLength`: a quadratic's arc length in closed form; `atLength(P, s)` inverts it by bisection to 1e-9 device px. A
  straight line's is exact.
- `dashes(P, on, off, w)` → butt pieces (a straight sub-stroke, or a sub-curve held as R6's chord pieces cut by both end
  planes across the true tangent); `dots(P, step, w)` → disks; `strike(P, w)` → two butt strokes. Each line's styled
  primitives replace its one stroke in its paint group; the highlighted lines form their own group after the unhighlighted
  lines and before the dot fills, in `--graph-highlight`.
- Graded as K3 grades today (`g4d.md` K3, k3u): outside the 1-px band ≤ 1/255 a channel at every pixel against the groups'
  composite. Per piece, where the piece and 1 device px around it lie outside the head and the source's dot (an occluded
  piece is graded by the composite alone): a dash run — Q2's slab width + centre over its whole slabs (slab 2 device px),
  both run ends ≤ 0.45 device px (as caps); a line's dots — in aggregate: the train's ink mass within max(1 px², 10 %) of the
  gold's and its mass-weighted centroid ≤ 0.45 along and across `P` (a 1.5 CSS px dot at DPR 1 lies wholly inside the band,
  so per-dot mass and centroid cannot grade it there); each strike bar — a stroke under the slab bounds, both caps ≤ 0.45; a
  highlighted piece — at `h` = 1.25 × DPR. Y3's clear = a byte compare of two captures; Y4's camera = the gold of the
  commanded camera (a refit misses every solid).

## Positives (each must pass every styled case)

- `glref` + `glsheet` (one geometry module): their styled positions come from their OWN numeric arc length (the path as
  1e4 straight pieces, accumulated), never the gold's `arcLength`/`dashes`/`dots`/`strike`; R6's base path stays
  `expectLine`, as today.
- `styles2d` (new fixture, isolated cases alone): each case drawn by Canvas 2D natively — `setLineDash([6, 4])`,
  `setLineDash([0, 4])` with round caps, two `lineTo` bars — on the R6 path, so Skia's dashing is a third implementation.
- `--arm canvas` (the shipped forced-2D route) keeps A/A repeatability as today; its styled cells read `measured` until
  part 2 draws them.

## Cases (`--fidelity`, every canvas and theme)

- Isolated: per kind a straight and a curved line (6); a superseded straight line of each kind (3); a highlighted curved line
  of each kind crossing an unhighlighted one (3); a dashed curve whose last run ends exactly at `|P|`; a dotted line whose
  last dot sits within `w/2` of the tip.
- Whole scene: the full view with every kind; `kinds(['recommendation'])` after a pan (camera kept, fans re-spread); a
  focus view holding a superseded line with three of its lines highlighted, panned, then cleared (byte compare against a
  fresh show of that view).
- Gesture: a drag and a pinch held and released with a highlight set (the response frame keeps it).

## Controls (planted on `glref`, each refused by its named predicate beyond its clean case, on its table's cases alone)

| control | defect | canvases |
|---|---|---|
| `dash-phase` | every pattern 2 CSS px later | all |
| `dash-length` | runs 7 on / 3 off | all |
| `dots-dashed` | supporting drawn 1.5 on / 3.5 off, round | all |
| `kind-swap` | implementation ↔ supporting | all |
| `solid` | every pattern dropped | all |
| `strike-none` | no strike | all |
| `strike-shift` | the strike 2 CSS px along `P` | all |
| `strike-angle` | bars at ±45° | 288 @ 2, 343 @ 3 |
| `strike-all` | a strike on every line | all |
| `hl-colour` | the highlight +2 codes | all |
| `hl-width` | the highlight at 2 CSS px | all |
| `hl-under` | highlighted lines drawn first | all |
| `hl-residue` | a clear leaves one line at 2.5 | all |
| `hl-show` | `show` keeps the highlight | all |
| `kind-drawn` | a switched-off kind drawn | all |
| `kind-refit` | `kinds` refits the camera | all |
| `kind-fan` | fans keep the hidden lines' slots | all |

The legal positive stays R6's mirror alone. A control the table assigns a canvas where it is not refused reads `VACUOUS`,
as today; the scientist's appraisal settles the canvas lists before the first run.

## `layout:check` (lands here, red on today's renderer = part 2's witness)

Y1–Y4 on the forced 2D route, read off the Canvas 2D calls: `setLineDash` + `lineCap` + `lineDashOffset` per kind; the
strike's two subpaths (centre, angles, length, width); the highlight's colour, width and order; `kinds` → the stroked set
and the transform kept. `release:check` reads these predicates red until part 2 (`Tasks` row names it).

## Red witnesses

Pure gold suite (`tests/layout-budget-styles.test.ts`): arc length against a 1e6-piece polyline; dash runs + dot centres on
a straight and a curved path at known lengths; strike bars' ends; paint-group order with a highlight; aggregate dot grading
— each red on a stub `fidelity.mjs` export. Controls: each planted fault refused on the Mac's requalification of record
(`canvas`, `glref`, `glsheet`, + `styles2d`).
