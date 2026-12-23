---
paths:
  - "tools/kb/network.mjs"
  - "tools/kb/network-tables.mjs"
  - "tools/kb/frames.mjs"
  - "tools/kb/layout*.mjs"
  - "tools/network-check.mjs"
  - "tools/network-probe/**"
  - "src/network/**"
  - "tests/network-*.ts"
  - "tests/support/network-*.ts"
  - "tests/acceptance-gi-network*.ts"
---

# Clinical network

- `kb/generated/graph/clinical-network.json` = `tools/kb/network.mjs` over g1's per-sentence
  frames (`tools/kb/frames.mjs`) and the declared word tables (`tools/kb/network-tables.mjs`).
  Contract, fields and predicates N1–N12 and F1–F24 = `.agent/contracts/g2.md`; the inherited
  range low and earlier-sentence referents = `.agent/contracts/g2r.md`. `kb:asset-check`
  re-derives it from the bag; a producer or table edit that moves the asset moves the layout's
  input closure, which the build cache keys on, so a plain `pnpm kb:build` rebuilds.
- **A clause names its `% S` block** (README-dist `Proof traces`, user ruling): a head may cite an
  EARLIER sentence's product referent of its document, which `tools/kb/provenance.mjs`
  `parseClauseSites` admits after checking every head id. The frames read it as
  `ref(N)@S<s>[<Deps>]` — never this sentence's `ref(N)`, never without its `Deps` (a split's
  variants share one `ref(N)`) — and the network takes its noun from that sentence. A `Deps`
  variable the citing body leaves unbound refuses the build by name (queue row in
  `.agent/deferred.md`).
- The network reads the KB's logic structure — frames over the compiled clauses — never text
  patterns (`Decisions`). Every sentence holds one coverage record, and every occurrence sits in
  exactly one bucket (`line`, `loop`, `shared`, `statement`, `example`), counted per sentence.
- **The build refuses what a reader cannot see and an id stated twice** (`requireSound`, `.agent/contracts/g7.md` G7-5):
  a bidi override would turn `should not` round, and every reader indexes by id. A range without its interval, a unit
  against its noun, a comparison in another world stay as the source states them (G7-1…G7-4); the network reads no
  threshold of its own.
- **The word tables are ruled data, not a derivation.** Each entry is a reading MAIN ruled and a
  consultant reviewed; the KB states none of them. N12 grades every table total over its corpus
  census, so a candidate a new bag adds fails N12 by name and enters its table or that table's
  exclusions by hand, with its reason.
- **Guards ride every occurrence.** An occurrence takes the scope guard and the date guard from
  its own heads and from every operator head on its context chain, so a modal under a guarded
  `should` keeps the guard (N9). Every exclusion and supersession record projects, with no
  evaluation-date exemption (n30 Accept).
- **No line reads as a claim its source denies** (user ruling, polarity rides the reading). A negated or negation-as-failure condition starts no line (N4), and a negation or a
  modal rides the line's verb phrase as its operator chain reads (N3).
- **The concept codebook is hand-made data** (`tools/kb/network-codebook.mjs`, contract
  `.agent/contracts/g3.md`): `networkAsset` classifies every concept through `classify`, which
  refuses the build by name on an uncoded concept, a stale entry or an undeclared class. A concept
  a new bag adds enters the codebook and its record `.agent/contracts/g3-coding.tsv` coded under
  g3's rubric by two independent `classifier`s and adjudicated; K4 holds the codebook equal to the
  record. A codebook edit, like a producer or table edit, re-keys the build cache through the asset it moves.
- **Layout and labels compute at build time** (`tools/kb/layout.mjs`, contract `.agent/contracts/g4.md`):
  `kb/generated/graph/clinical-network-layout.json` holds seeded fcose positions, HarfBuzz label
  boxes over the shipped font, reveal zooms and every concept and rule focus view, graded G1–G5 and
  G8 on every build and every cache hit. The page shares the geometry (`src/network/geometry.ts`)
  and the focus layout (`src/network/focus.ts`), which Node imports by type stripping
  (`allowImportingTsExtensions`). The maximum zoom is 1: every label reveals by then. The layout
  runs in a bounded child, cached under
  `node_modules/.cache/cnl-ckc-demo/layout/` by its input closure; a layout, geometry, focus or font
  edit moves that closure, which the build cache also keys on.
- **The network draws with its own renderer** (`src/network/canvas.ts`, `Decisions`, contract
  `g4.md` `## Canvas adapter` + `### Geometry backends`): every frame is drawn from the model in screen
  px, so sizes stay fixed at any zoom with no per-zoom restyle. One adapter, two geometry backends:
  WebGL2 (`src/network/gl/`) under the Canvas 2D label layer, else the whole frame on the label
  canvas — forced (`geometry: '2d'`), refused at admission, or latched after a loss. Both draw one
  ideal from `src/network/strokes.ts` + `pattern.ts`: each line its document kind's pattern, a superseded one its
  strike, the highlight, the `kinds` filter and the move into a focus view (`view.ts`, `motion.ts`; `g4.md` `### Line
  styles`, `### Move into a focus view`). The WebGL mesh is cut for the region near the view and kept through a pan
  (`gl/layer.ts`), holds U1–U2 (`tests/network-mesh.test.ts`) and stays far under its 64 MiB a layer
  (`tests/network-capacity.test.ts`).
  Cytoscape stays the layout engine alone (`focus.ts`, headless fcose); the page loads it for a
  trace's view. The 2D route is graded by `pnpm layout:check`, the WebGL route by
  `pnpm webgl:check`; each observes the platform's calls and pixels, never the renderer's records.
- **The page** = `src/network/ClinicalNetwork.svelte` over `NetworkController.svelte.ts` and the pure
  model `src/network/model.ts` (contract `.agent/contracts/g5.md`, the model `kernel`): text first —
  every relationship the canvas draws is also a list item and a table row, so a failed drawing costs
  the picture, never the content. The canvas's scene type (`asset.ts` `CanvasNetwork`) holds only the
  fields the canvas reads; the page's whole asset is one.
  Order at the adapter: `kinds(on)` first — at the mount and at each chip toggle — then any `show` that toggle causes,
  which only a view other than the full one gets; `highlight` comes from the pointer or focus on a relation's item or
  row, never from a touch (`light.ts`).
- **`pnpm network:check` grades the whole page** in a real browser (`g5.md` `## Campaign rows`): real input in; the DOM,
  the label canvas's Canvas 2D calls and screenshots out, against what Node computes from the assets. A jsdom suite
  mocks the canvas, so a page whose drawing never answers passes there.
- **The app mounts the network on demand** (`src/network/NetworkSection.svelte`, contract `.agent/contracts/g6.md`): its
  component is a chunk of its own, imported when the reader selects Explore or Find in graph, so nothing of the network
  enters the first load or the precache. `App.svelte` hands it one source's live proof (`proofCites`) and raises
  `traceRequest`; the page lands the reader itself. `--page-top` (`App.svelte`) is the height of the sticky header: what
  pins or lands under it subtracts it.
- A host of a fractional size stays sharp because the adapter sizes each canvas to its own backing ÷ DPR; the page's `.canvas`
  states its position, because the adapter puts an `!important` one on a static host, and the boundaries view hides it by opacity,
  because the geometry canvas states its own visibility.
