# cnl-ckc-demo spec

## Intent

A browser demo complementing `cnl-ckc`: it shows the knowledge base answering clinical
questions by deterministic Prolog execution.

- Question intake takes free text through a chat. A model writes Prolog goals, and the page's
  engine runs them read-only. Each part of a reply is labelled KB, Web or Model, else
  Unverified. A click also opens a drop-down of built-in questions authored in development.
- **Answers reflect real Prolog execution over the exported KB, never hard-coding.**
  Non-negotiable.
- A visualization traces each answer back to its guideline source.
- An interactive, navigable network graph shows the semantic relationships between KB
  entities.
- The KB enters by export only. `cnl-ckc` is never linked and never a runtime dependency.
- Demo tier: no formal verification of the kind `cnl-ckc` carries; every other engineering
  standard applies in full. The demo is never embedded in any clinical capacity — it
  demonstrates `cnl-ckc`'s utility, and `cnl-ckc` is the clinical-grade system.

## Artifacts

- `src/` + `index.html` — the demo. `pnpm dev`; production `pnpm build && pnpm preview`. Smoke:
  `pnpm smoke`, the built bundle answering a question in a real browser; layout + mobile:
  `pnpm visual-qa`, every state at 320, 375 and 1280 px.
- `server/chat.mjs` + `server/chat-guide.md` — local chat bridge to `codex app-server`.
  `pnpm chat:dev` beside `pnpm dev`, after `CODEX_HOME=~/.config/cnl-ckc-demo/codex codex login`.
  Smoke: `pnpm exec vitest run tests/chat-server.test.ts`, the bridge against a scripted fake;
  keyed and billed to the user's plan: `pnpm chat:live`.
- `review.html` + `src/review/` — development page for the user's live review of the ladder's
  checked-comparisons list, which no catalog question reaches. `pnpm dev`, then `/review.html`; the
  build leaves it out. Smoke: `pnpm exec vitest run tests/proof-comparison.test.ts` (V1 proves the
  page's goal with both comparisons in its ladder).
- `kb/` + `vendor/cnl-ckc/` — release `kb-2026-10-29-rc.1`'s KB archive, its sidecar and
  `kb/release.json`, and the upstream sources the provenance port cites, at the tag's commit.
  `pnpm kb:fetch <tag>` vendors a release; `pnpm kb:fetch --verify` re-checks it.
- `prototype/scope-guards/` — n30's approved ITERATE prototype (disposable; outside the build,
  eslint and prettier; retires at n30's IMPLEMENT close). `pnpm kb:build && node prototype/scope-guards/derive.mjs
  && pnpm dev`, then `/prototype/scope-guards/app/`: the shipped demo with the struck group and
  exclusion line on every answer, the page-wide evaluation date, corpus marks, a recorded chat
  replay whose goals run live, and the hub + edge-state graph (`app/graph/`, alone at
  `/prototype/scope-guards/app/graph/`). `node prototype/scope-guards/app/capture.mjs <dir>`
  re-drives every state against the running dev server. It runs from `dbf0bbe` or earlier (a
  worktree there): n1 made `guideline_evaluation_date/1` a static run-context read in the image,
  which its `snapshot/1` date overlay cannot redefine. `app/chat-guide.md` is the proposed
  guide text; the bridge still reads `server/chat-guide.md`. Prototype shortcuts, each owed a real
  implementation: the date reaches a run through a trusted `snapshot/1` adapter (`app/engine.ts`)
  that turns `clinical_context/3` dynamic and buffers a run's answers before showing them; the chat
  is a recorded turn, not the live bridge; condition sentences come from a hand-built grammar over
  the record's terms (`app/guards.ts`); the graph projects from `generated/records.json`; every
  added string is English-only.
- `prototype/graph-overhaul/` — the graph overhaul's approved prototype (disposable; outside the
  build, eslint and prettier; retires at the overhaul's IMPLEMENT close): `m1-guided-anchors`, a
  clinical concept network that opens on one pain type's direct relationships and steps out to the
  full network, where acute, subacute and chronic pain hold one row across the top; concepts
  coloured by clinical category (`shared/colourings.ts`); every other variant retired (branches
  `.claude/rules/waves.md`). `pnpm kb:build && node prototype/graph-overhaul/derive.mjs && pnpm
  dev`, then `/prototype/graph-overhaul/variants/m1-guided-anchors/` (`?pain=<acute|subacute|
  chronic>-pain`, `?network=full`; the contact page `/prototype/graph-overhaul/` links it). Smoke:
  `node prototype/graph-overhaul/capture.mjs <dir> m1-guided-anchors` drives `#overview`,
  `#trace=<question>`, `#rule=<document>:<sentence>` and `#explore=<text>` — all four at 1280 px
  light and 375 px light, `#overview` + `#trace` at 1280 px dark — against the running dev server
  (`PROTO_ORIGIN`), exit 1 naming each state that never rendered, overflowed or logged an error.
  Prototype shortcuts, each owed a real implementation: it draws the 12 recommendations' 58 rules
  alone (IMPLEMENT: the whole KB); the page reads `generated/guideline.json`, derived offline from
  the bag (answer statements from the clinical layer's JavaScript assembly, never a live Prolog
  run); sentence condition/conclusion splits are a text heuristic over the ACE (`derive.mjs`
  `split`); which concepts start a rule's lines, and which condition clauses ride them, are regex
  readings of the clinical layer's condition string (`network.mjs` `ANCHORS`, `IN_COURSE`); the
  clinical categories are a hand-made list the page labels as such; the category fills were
  checked by hand, outside `pnpm palette:check`; the layout is fcose from a seeded start with the
  pain row fixed, plus a label-declutter pass sized for the full view that never converges; the
  10 advice items without a second clinical concept draw as self-loops; every string is
  English-only.

## Decisions

Stack, gate + area law → `.claude/rules/`; detail + history → `.agent/archive/`.

**User** (outranks MAIN):

- **Answer path = real inference.** Each question compiles its clinical context into explicit
  premises and derives through the `guideline_*` clauses; `guideline_operator(actual,C,should)`
  failing on the bare KB is CORRECT. Domain law → `.claude/rules/proof.md`.
- **Graph polarity = edge state.** Concept-first projection stays; negation + modality ride
  the edges; no `operator-context` node returns to the concept view.
- **Renderer stays Cytoscape** — u8 measured vis-network at half the label size, labels
  suppressed on the densest view, 12 s of layout there; every legibility defect is a Cytoscape
  style property. Fit clamps to a zoom FLOOR (pan below it) and node labels WRAP, never
  ellipsis. Ruling + edge-view contract → `.claude/rules/graph.md`, `.agent/contracts/m5u8.md`.
- **The graph's look is open to change.** Every other accepted surface — answer panel, ladder,
  combobox, theme, type, copy layout — stays accepted; a change forcing a visual difference
  there stops and asks.
- **The expedited surfaces get redeveloped in place.** The reviewed spine + the shipped
  Japanese interface stay.
- **Demo tier = no formal verification.** The demo serves no clinical purpose and `cnl-ckc`
  carries the clinical-grade rigor, so `cnl-ckc`'s formal-verification tier stays out. Every
  other clause of `CLAUDE.md` `Engineering` + `Session flow` and of `.agent/law/` binds the whole
  repo — verification integrity off the answer path too, the assurance tiers, and the IMPLEMENT +
  MAINTAIN teammate dispatch. This retires the integrity waiver; every check it excused sits beside
  its firing record in `.agent/contracts/mnt5-inventory.md`. Binding → `.claude/rules/stack.md`.
- **Orphan operator contexts stay orphaned.** 55 operator-context nodes carry no edge — 45
  negation, 10 `can`, i.e. 20% of the corpus's 220 negation contexts — the body-level scopes
  whose identity binds at query time. They gain no covering edges; each records its body
  literals instead, and the body-relation dedup keys on scope (mnt-d49 ruling), so the shipped
  population is 37,597 total / 1,843 operator. u11's S3 is ONE-WAY: every operator-bearing edge
  resolves to exactly one scope record, an unreferenced record is legal, and the unreferenced
  count is pinned so it cannot drift.
- **Security lane.** Live `pnpm audit` in the gate, no allowlist; static analysis = ESLint
  security rules only, no CodeQL/Semgrep; the `.agent/deferred.md` defects stay deferred into
  MAINTAIN. Wiring → `.claude/rules/gate.md`.
- **Node 26, project-wide.** Pinned locally through `devEngines.runtime` and in CI.
- **`binding:check` holds declared tables that stay APART.** `REQUIRED` = the answer-path
  register, every row naming the part of the non-negotiable it holds up; `LIFECYCLE` = claims
  the view makes on its own; a lifecycle row never dilutes the non-negotiable roll call. One
  inventory loop grades all of them. MAIN added a third, `MEANING`, for the graph projection
  cases that hold up the polarity ruling rather than the non-negotiable; each table carries its
  own `gradeTable`, its own emptied-table control and its own count in the success line.
  Wiring → `.claude/rules/gate.md`.
- **A spanning edge shows BOTH endpoint scopes.** 1,367 of 1,496 synthesized `condition
  supports` occurrences — 569 of 621 projected groups — join endpoints under DIFFERENT scopes,
  commonest `[] → [should]` 844. `EdgeView` therefore gains `farScope` and R2 carries near end then far
  end; `scope` stays byte-for-byte what the producer recorded, because composing the two would
  manufacture a chain no `scopes` record holds. Amendment recorded at `.agent/contracts/m5u8.md`
  with the original text; approving unit `.agent/contracts/m5u13.md` V6. The 54 cases whose ends
  CONTRADICT rather than nest are each justified by their own clause
  (`tests/graph-shortcut-justification.test.ts`); the shipped edge population does not move.
- **An edge label is READER-RELATIVE; the data stays direction-fixed.** `scope` is always the
  source end and `farScope` always the target end, `null` IFF that end is genuinely unscoped —
  nulling `farScope` when the two ends AGREE is wrong, because the source reading hides the
  defect while a target-side reader loses their own near scope. The LABEL resolves them against
  the node the reader selected: the reader's own end leads and `→` always points away from them,
  so one edge yields two strings and the arrow carries one meaning everywhere. The far end is
  omitted when empty or deep-equal to the near end — the label's decision, never the data's.
  Nothing else is trimmed across ends: a nested pair writes both sides in full, because eliding
  the repeat would render it identically to a divergent one. ONE shared `scopeReading` helper
  composes both surfaces; a second derivation per surface is what R1 forbids. Approved change
  of the graded case `tests/graph-semantics.review.test.ts:120` →
  `'supported by condition · should'`, the original's firing recorded in
  `.agent/contracts/m5u13.md`. Forms + the four-case table → `.claude/rules/graph.md`.
- **Judgment review reads the SHIPPED SURFACE, not a commit range.** The `reviewer` lenses read the
  working tree at close — `src/`, `tools/`, the gate, the contracts — so a defect is caught
  wherever it ships and superseded code is never re-read. The u3–u10 pass the ledger called
  outstanding is discharged by that reading, not by a separate history pass.
- **The IMPLEMENT close fixes the product-side defect alone.** The review's six fails split by
  where they bite. `A8` was a shipped fail-open — `tools/kb/catalog.mjs` emitted
  `catalogVersion` and its sole reader consumed `entries` without looking — and it is fixed in
  place. `G3`, `C2`, `C5`, `C6` and `C10` are grader and record-keeping defects off the answer
  path; each carried a `.agent/deferred.md` row into MAINTAIN. The four architecture rows
  `A3`–`A6` stay accepted-open on their retained checks: semantics in `.svelte` components, no
  runtime validation at the worker boundary, query and proof paths that never drain
  diagnostics, and a 3,139,261 B worker booting before user activation.
- **Accepted-open stays open.** Re-ruled against the verification-integrity clause the retired
  waiver excused, all fifteen ids — A1 A3 A4 A5 A6 A8 A9+ A10+ A11+ · S7 · C1 C4u1 C4u4 C4u5
  C6 — stay accepted-open, the closes proposed for C1, A11+ and C6 included; none becomes a queue
  row. Facts per id → `.agent/contracts/mnt5-inventory.md` `## Accepted-open re-ruling`.

- **A re-vendored bag moves its figures, never its rulings.** Every corpus-derived figure in the
  rules, `Decisions` and the pinned checks is re-derived from the new bag and re-pinned, each
  check's red on the new bag recorded in the commit body; check logic stays as it is unless the
  user approves an edit. The upstream sync to `83569b1d` (bag `g8a51bf0c8722`: 385 documents, 19
  schema indicators, comparison built-ins in `schema.pl`) is the first such re-pin; its approved
  edits are E27's comment-blind float scan, the read-only guard's allowlist widened to the new
  schema, and the nested-operator MEANING case following the inverted nesting. Release
  `kb-2026-10-29-rc.1` (bag `g673b3c1f3bfd`: 492 documents, 22 indicators, the scope and
  supersession guards, arithmetic built-ins) is the second; its approved edits are T9's declared
  edits (provenance tables, fact verbs), the read-only allowlist widened again, the oracles'
  scope-guard reading, fact verbs and evaluation-date exemption, A4's planted negated comparison,
  the marks noun fallback (ann-u1 amended), the proof depth bound 256 and S5's cap re-derived by
  its own recipe (`.agent/contracts/rel-u1.md`).
- **The KB enters as a `cnl-ckc` GitHub release, everything else is held here.** `pnpm kb:fetch
  <tag>` is the one intake: the release's archive and `.sha256` sidecar, checked against GitHub's
  asset digests, the sidecar, BagIt and the tag's SSH signature by a key pinned in
  `kb/release-signers` before use, and recorded in `kb/release.json`, which
  `kb:build` holds `kb/` to. Upstream's Verus port specifications and its `tests/ui/` fixture
  corpus are vendored at the tag's commit in `vendor/cnl-ckc/`, each file at its git blob hash
  (user ruling). No tool reads a `cnl-ckc` checkout. Law → `.claude/rules/kb-build.md`.
- **A recommendation to refrain reads `should not`.** The corpus spells SHOULD over a negation
  `it is recommended that X does not V`; the answer renders `X should not V`, the parser
  keeping the surface form only to rebuild the sentence. T9 carries it, and the positive copula
  `X is preferred for Y`, as declared edits of `22053ef`.
- **The chat is the free-text intake.** It replaced the TypeSafe rule-selection intake, whose
  code, suites, gate rows, census rows and binding entries are gone. `gpt-6.1-sol`, effort
  `medium`, over one persistent `codex app-server` under a dedicated `CODEX_HOME`
  (`~/.config/cnl-ckc-demo/codex`, its own login). The model writes Prolog goals; each runs
  read-only in the page's engine; every answer segment is labelled KB / Web / Model, else
  Unverified.
  - **Provenance = inline labels**: KB tags open query cards holding the goal and the engine's
    verbatim solutions; Web tags open the URLs the turn's own search returned.
  - Contracts `.agent/contracts/chat-c1.md`…`chat-c5.md`; plan + measured probe facts
    `chat-plan.md`.

- **Each answer statement carries its annotations in one facts row beneath it.** The row
  names what the knowledge base marks on that statement: its grade, its qualifiers, its
  preferences and its time bounds. The grade reads in the source's own labels alone
  (`Category A recommendation, Evidence type 4 recommendation`, strength first), never in the
  KB's common values. A preference reads `Preferred: X`, or `X over Y` where the source names
  the alternative. Thresholds in this scope are the time bounds AND the orderings the 12
  recommendation documents carry — `at least 1 week after therapy start`, and `before opioid
  prescription` beside them in the Time row; the comparison thresholds of the
  implementation-consideration documents stay in the chat and the graph. Every mark comes from
  a live read-only goal over the KB's annotation predicates. The two rival displays — marks
  inside the sentence, statements grouped under a grade heading — are retired.
- **The facts-row labels translate; their values stay English**, like the statements they
  annotate. Japanese labels: `グレード`, `修飾語`, `優先`, `時期`.
- **A qualifier before the verb leaves the verb slot.** `clinical_rule/3` and the answer term
  carry it apart, so the verb names the event's own lemma; every rendered answer stays
  byte-identical, and the T9 frozen spans move as declared edits. The answer-term digests
  outside T9 that this moves — T1 `terms`, T12/T14 `baselineHelper`, `clinical-inference` P1's
  seven goal-and-proof digests — re-pin as approved figure edits.
- **An answer derives each of its sentences exactly once.** The all-or-nothing check counted
  derivations, so a duplicated clause could stand in for a missing sentence; one per-sentence
  document derivation now serves the answer and its marks alike. `clinical-answer-live` A4's
  pinned clause text moves with it, an approved edit, as do T1's `advice` digest of that clause
  and its `records` digest of the catalog that gains `marksGoal`.
- **The catalog-version case derives the refused version from the emitted one**
  (`tests/questions-catalog-version.test.ts`), an approved edit that the catalog's v4 bump forces.
- **The controller API pin admits `marks`** (`tests/demo-api.test.ts` `DECLARED_MEMBERS`), an
  approved edit: the facts rows' state is the one member ann-u1 declares.
- **The controller API pin admits `records`** (`tests/demo-api.test.ts` `DECLARED_MEMBERS`), an
  approved edit (n3): the settled answer's scope and superseded reads are the one member n3 declares.
- **The controller API pin admits `supersessions`** (`tests/demo-api.test.ts` `DECLARED_MEMBERS`), an
  approved edit (n5, user 12-07): the corpus browser's undated record read is the one member n5 declares.
- **The root-token pin admits `--graph-highlight`** (`tests/m1u7-port.test.ts` T1), an approved edit (k3st Y3): the
  highlighted lines' colour is the one root token k3st declares; its original firing = CI run 50335919765 (`45cbc7b`).
- **The fidelity view roster admits the styled whole scenes** (`tests/layout-budget-fidelity.test.ts` F25), an approved
  edit (k3st 2c): part 2c's 15 styled views follow the gestures; its original firing = `expected [ Array(28) ] to deeply
  equal [ Array(13) ]` on part 2c's tree.
- **The fidelity topology pin admits `glmsaa` and `styles2d`** (`tests/layout-budget-arms.test.ts` K1.8), an approved edit
  (k3st 3): k3st's two roster-alone positives declare their layer sets; its original firing = `expected { canvas:
  'single-2d', …(6) } to deeply equal { canvas: 'single-2d', …(4) }` on part 3's tree.
- **The fidelity wiring pin admits the state unit** (`tests/layout-budget-arms.test.ts` K1.11), an approved edit (k3st 4b):
  glref's cell runs its state controls as a third unit, and `--controls-only` names both control units; its original firing
  = `expected '#!/usr/bin/env node …' to match /if \(!flag\('--controls-only'\)\) aw…/` on part 4b's tree.
- **The plant pins admit part 4b2a's plants** (`tests/layout-budget-plants.test.ts` P2 + P3), an approved edit (k3st 4b2a):
  P2's geometry plants 13 → 16 (`hl-under` paints, places nothing), P3's families 21 → 29 and `hl-under`'s blind cell; its
  original firing = `expected [ 'dash-phase', 'dash-length', …(15) ] to have a length of 13 but got 17` and `expected [
  Array(29) ] to have a length of 21 but got 29` on part 4b2a's tree.
- **The state unit's wiring pin and the C0 summary pin admit part 4b2b** (`tests/layout-budget-arms.test.ts` K1.12,
  `tests/layout-budget-fidelity.test.ts`'s C0 summary case), approved edits (k3st 4b2b): the state unit counts
  `STATE_UNIT_CONTROLS` (its whole-scene style rows beside the state rows), and `K3_UNMEASURED` names `fold-cut` (4 → 5),
  whose control no case can show; their original firing = `expected '#!/usr/bin/env node …' to match /if
  \(unit\.controls\.length !== Obje…/u` and `expected '2/4 cases within K3\'s bounds; failin…' to be …` on part 4b2b's tree.
- **The mutants that run `layout:check` run its geometry leg** (`tools/mutants.mjs`: the eleven `inv layout:check`, the four
  `g4b`, each `--fail-fast --leg geometry`), an
  approved edit (k3st part 5): `pnpm mutate` kills a mutant only after its check passed on the pristine tree, and the style rows
  read red on the unstyled product; the leg stays now that they read green, since every mutant breaks a geometry predicate; its original firing = the lane whole (`pnpm layout:check`, which the old
  check runs with `--fail-fast`) red on part 5's tree, first `Y1: 288x320@2/styles/…/line:599 supporting (opioid-use-disorder →
  evidence-based-medication-treatment): painted a butt run [0.000, 110.288] where dots belong`.
- **The fidelity wiring pin admits styles2d's forced-2D unit** (`tests/layout-budget-arms.test.ts` K1.11), an approved edit
  (k3st 4c): `fidelityCell` runs it on `--arm styles2d`, and `--controls-only` names it beside glref's two units; its original
  firing = `expected '#!/usr/bin/env node …' to match /if \(!flag\('--controls-only'\)\) aw…/u` on part 4c's tree.
- **`layout:check`'s geometry reading admits a styled frame's pieces** (`tests/layout-probe-styles.test.ts` G3 + B6), an approved
  edit (g4d p2): R3 + R6 read a run, a line disk or a strike bar only at its place on a line of its direction that paints one;
  no arc under 3 px reads as a concept's dot, so G3's disk is refused by R6, and B6's disk is a stray on a direction of solid
  lines; their original firing = `expected [ 'R6' ] to include 'R3'` and `expected [ …(2) ] to deeply equal [ …(3) ]` on the
  amended reading.
- **The registry's styled list and its reader pins admit the shipped adapter** (`tests/layout-budget-arms.test.ts` K1.15,
  `tests/layout-budget-scene-cases.test.ts` SC7, `K3_SCENE_CONTROLS` `fan-chords`), approved edits (g4d p2 (d)): `STYLED` gains
  `canvas`, `faults` and `webgl`; SC7's unstyled arm is `cytoscape`; `fan-chords` runs on the views that hold solid bent
  lines. Their original firing = K1.15 `expected [ 'canvas', 'faults', 'glref', …(4) ] to deeply equal [ 'glref', 'glsheet', 'glmsaa', …(1) ]` and
  SC7 `expected [ …(3) ] to deeply equal [ 'show concept:opioid-use-disorder' ]` on the widened list; `fan26`, the old view's subject, is 26 dotted lines, whose chorded dots stay inside their ink.
- **`layout:check` runs up to 3,600 s and `webgl:check` up to 360 s** (their whole-run timeouts, 1,800 and 180 s before), approved
  edits (g4d p2): a styled frame holds up to 52 k dots to read, and the lane was cut at `EXIT whole-run timeout 1800000 ms during
  1152x660@1/reveal-in/1152` with no predicate failed at a 1-min load of 16; `webgl:check` gained the move leg and took 152 s at
  a load of 19. Each lane's own timeout control stays.
- **The controller API pin admits `scope`** (`tests/demo-api.test.ts` `DECLARED_MEMBERS`), an approved
  edit (n4, user 12-07): the chat's exclusion read under a turn's own date is the one member n4 declares.
- **The read-only guard admits `clinical_record_text/3`**, its 32nd KB entry point, an approved edit (n4,
  user 12-07): the controlled-language sentence of each sentence an exclusion or supersession record
  names, so a KB part about such a statement's wording shows the sentence, never a digest. It re-pins
  `tests/engine-readonly-guard.test.ts` G10's list and count (31 → 32),
  `tests/engine-readonly-session.test.ts` G3's roll call and `.agent/contracts/chat-c1.md`.
- **A pin edit that a unit forces needs no approval ask** (user, after approving n5's and n4's three:
  "In the future, you don't have to ask me about such kind of approvals"). MAIN rules each such edit — a
  declared-member pin, an allowlist entry, a re-pinned figure or digest — under the evidence bar that
  already binds: the edit named in its unit's contract and commit body with the original check's firing,
  its entry here, and its line in the session's final message. MAIN's reading, told to the user: g7's
  old-check → new-check mapping is of this kind. Direction, taste and `Intent` questions still go to the
  user.
- **The missing-annotations notice says the annotations could not be shown** — never that the
  knowledge base returned none — and that no statement shows annotations from the documents
  concerned, because `missing` also counts marks that returned unusable, and a statement shared
  with another document keeps that document's annotations.
- **A qualifier reads `Qualifier: <words>`, first in the row.** One label serves every class;
  upstream's class names (`manner`, `usuality`, `focus`) and function glosses never show.
- **The graph's node fills pass palette safety in the gate.** `pnpm palette:check` holds every pair
  of the five node fills apart in both themes — OKLab ΔE×100 of at least 15 plain, 8 under Machado
  protan + deutan — and the redesigned fills keep each kind's hue: green concepts, ochre actions, neutral
  attributes, darker in the light theme because its white labels cap each fill's luminance. A gate
  change approved with the new look, whose live review is owed. Law → `.claude/rules/ui.md`.
- **A grade shows once per run of statements from one source document.** The first statement
  of each document's run carries the grade; the statements after it that draw on the same
  documents leave it out. Qualifiers, preferences and time bounds stay on every statement.
- **A comparison built-in derives and shows in the ladder.** `guideline_satisfies/4,6` derives as a
  line-free `builtin(G)` leaf, and the ladder lists each distinct comparison after the goals proved
  absent; no current catalog proof holds one. Approved edits (n9): that ladder list, and
  `tests/clinical-inference.test.ts` P1's pin `Derived: 'no'` → `'yes'`. Its live review runs on
  `review.html`, which `pnpm dev` serves and the build leaves out (user ruling, n19).
- **pnpm 12, pinned exactly; Corepack retired.** `packageManager: pnpm@12.16.1`, the legacy
  field, because npm refuses every `npx` call in a project whose `devEngines.packageManager` names
  pnpm; any pnpm from 10 on downloads and runs the pin. Its settings live in
  `pnpm-workspace.yaml`. Corepack leaves the README, CI and `readme:check`, an approved grader
  edit: Node 25 and later ship without it. `minimumReleaseAge` keeps pnpm's 24-hour default
  beside the no-allowlist audit, so a fresh advisory's fix installs a day after its release.
  **Renovate replaces Dependabot** and keeps the pnpm pin, the Node pin, the dependencies and the
  Actions current, its alerts from osv.dev; the user installs its GitHub app. Law →
  `.claude/rules/toolchain.md` `Package manager`.
- **Evidence refs live on `origin`.** Every evidence branch and tag reached GitHub at the machine
  move; a later close pushes its own with the user's go. Restore recipe →
  `.claude/rules/waves.md` `Worktrees`.
- **Every compound arm of the decoder admits a wrapper instance alone**, so a dict whose keys
  spell a compound fails closed. Approved edit (n13): `tests/engine-u2-port.test.ts` builds
  `nativeCompound` values shaped like swipl-wasm's own, and P3.10 builds its value before spying;
  every assertion stays.
- **Three cases carry a 30 s timeout**, each an approved edit on a red measured from a quiet host
  against vitest's 5000 ms default — CPU speed, not load, so the load-envelope ruling stands
  (`.claude/rules/gate.md`); every assertion stays. The answer-map case
  (`tests/graph-live.test.ts`): 5480 / 5962 ms from a 1-min load below 2 on the second machine's
  i7-8650U, which runs the suite 3.3× slower than the Core Ultra 7 268V. `tests/network-fields.test.ts`
  F10 and `tests/clinical-answer-live.test.ts` A2/A3: 9066–10268 ms and 5184–7898 ms inside the
  full suite on the third machine's i7-6820HQ, from a 1-min load of 2.3–2.4 that one resident
  CPU-bound thread holds there; alone they take 3.5 s and 2.7 s. Host-bound figures read per host:
  n16's re-open bound is 45 s on the first machine, 110 s on the second.
- **The queued-cancel case queues its cancel as step 2 begins** (`tests/solution-streaming.test.ts`),
  an approved edit: its cancel rode a 5 ms timer armed after answer 1, and a stall of 4 ms or more
  before the session's own yield let it land before step 2 on a sound tree. Every assertion stays.
- **BM6 reads one way in C2 and the campaign; an unread overhead bars every decisive claim** (c2r R1, a grader change
  under the pin-edit ruling): tracing costs too much past 2 ms OR past 5 % of the untraced median, as g4.md writes it —
  `overheadOf` read the AND, so +1.8 ms at 30 ms passed — and an overhead the batch could not read now makes every decisive
  claim `inconclusive: overhead` in the campaign too, which kept its claims before.
- **A host reference needs its passing Recalibration record** (c2r R3, a pin edit): a reference without one reads `no host
  reference` for B1–B4, `--pilot` and C2, so each host runs one `--calibrate` before its next admitted run.
- **C2 reads BM6 over pooled batches, both sides of a pair bracketed alike** (c2r T1–T5, scientist-13 R1 + R3, a grader
  change under the pin-edit ruling): each overhead pair runs one bracket on both sides — clock marks, the measure, a 300 ms
  hold, a 500 ms settle — the traced side inside its trace; C2 reads each arm's BM6 once over B sealed 10-pair batches,
  each its own admitted slot in rotated arm order, B fixed from a sham A/A before the C2 of record; the C2 of record runs
  `--keep-traces`, which its manifest binds. The one-batch reading it replaces stopped A3's void leg on one sigma pair
  (+5.40 ms on 25.3 ms untraced); B3's campaign keeps its one batch of 10.
- **A frame reporter swapped with any one open pipeline stage repairs; any other enclosing slice refuses** (c2r A3, a
  grader change under the pin-edit ruling): Chrome's export swaps ends with whichever stage is open as the reporter
  begins — the second stage too, each repaired end a viz frame display. T016 (an unrelated enclosing slice read as no
  inversion) now refuses; its original form fires on the repair (`.agent/contracts/c2r.md` `## A3`).
- **The speed test (C2) runs on the MacBook Air M3** (user, 12-17, over MAIN's and scientist-14's recommendation of the
  ThinkPad): the ThinkPad keeps failing host admission beside its other sessions, and the user accepts the port's cost. A
  probe on the Mac's virtual 60 Hz display read the three arms tied at its floor (gl2 5.58, sigma 5.54, gl2sheet 5.66 %
  missed; a 40 ms busy control 60.6 %), where two unadmitted ThinkPad blocks had read sigma 13.5 points worse, so a Mac C2
  speaks for Mac cadence at this load alone (scientist-14 S2). g4.md E1, E2 and E5 are re-cut for macOS in unit c2m, a
  grader change appraised before any run; the requalification and the three C0s run again on the Mac's Metal path before
  C2 grades. g4c's pilot and B1–B4 run there too (user 12-18, entry below).
- **The harness sends its own touch stream** (c2i, grader changes under the pin-edit ruling): Chrome 153's synthetic
  gesture timer skips a tick whenever it wakes over 4.17 ms late, which refused C2's path preflights on the M3. Every pan
  and pinch on both hosts is now `Input.dispatchTouchEvent` steps on an absolute 120 Hz grid, a late step sent late,
  never dropped (12 min on the Mac: 0 of 124 own legs under the floor, Chrome's 12 of 124). c2m M15 (pooled zoom-path
  bars) and M16 (the lock measured up to 4 times) retire with that cause; `generatorFault` refuses a period that is not a
  positive finite number and a NaN rate or gap; the lock reads the batch's verified T and takes its inward gain from an
  interior start; a leg ends once the page has seen its release; a seeded start delay in [0, T) precedes each measured
  leg; `longGaps` and the sender's record ride each leg, never graded; a leg's after camera is read once the leg drained (the
  late-final control's update raced the end-mark read under this stream); C2 arms compare under this input alone. Contract
  `.agent/contracts/c2i.md`, appraised by scientist-16.
- **The Mac sets BM6's B by T8b, declared before its sham was read** (c2r `## T8b`, scientist-17, a grader change under
  the pin-edit ruling): T8 read no B on the Mac — its bootstrap of 20 sham pairs inherits their sample median, which sat at
  the bar, at every B — so B comes from a fresh 10-batch A/A sham alone, the traced and untraced labels swapped at random per
  pair and per whole batch, the worse model per arm summed over the arms ≤ 5 %, B from 3 to 60, a +2.5 ms shift and the real
  plant each at least 95 % power, a batch sign-flip check first; no such B → no C2 of record until a new design. BM6 itself stays the
  written raw OR, a tripwire that bounds no presentation cost.
- **Superseded statements surface in three places**: the answer whose recommendation family holds
  them (rec12-imp08 S1–S3 → "How should clinicians treat opioid use disorder?"), the chat as
  KB-tagged parts, and the corpus browser. Each names the statement, its superseding source and
  the date, read by a live goal over `guideline_supersession/4`. In the answer they form a group
  after its statements, headed as no longer applying, each statement struck through and carrying a
  facts-row line `Superseded <date> · <citation>`; the statement text is the knowledge base's
  controlled-language sentence, labelled as such. When the run's evaluation date precedes the
  supersession, the statements derive and show unstruck under their own heading as derived for this
  evaluation, each keeping its `Superseded` line.
- **Every answer states the guideline's scope exclusions**: a compact line naming the first
  conditions under which its recommendations do not apply, expandable to one line per distinct
  condition, each naming every source sentence that states it (12 records → 8 conditions); read by a
  live goal over the exclusion records. The wording says the recommendations do not apply under
  those conditions and never that they apply otherwise: the absence of an exclusion is no proof that
  a patient belongs to the guideline's population (upstream `README-dist.md`).
- **One page-wide evaluation date.** The knowledge base defines the evaluation date as one fact
  of the whole composition, so the date the reader sets is a premise of every run the page makes —
  each prepared question's answer, annotations and proof, and each chat goal, which the page
  supplies and the model never asserts. A date before 29 December 2022 lets the superseded
  statements derive where their other conditions and the scope guard hold; a date on or after it
  derives none of them; empty stays the shipped default, no evaluation date. Superseded marks in the
  graph and the corpus browser state a fixed record and stay independent of the date.
- **The graph gets a complete overhaul, everything open.** The graph looks generic, leaves its
  purpose unclear and may draw the wrong model. The overhaul serves four jobs: trace an answer back
  to its source, explore the knowledge base, see the guideline's shape at a glance, and explain one
  rule's logic. Every graph ruling above — the concept-first projection, polarity as edge state,
  Cytoscape, the zoom floor, wrapped labels, n30's hub + edge state — may be replaced, chosen by
  variants the user compares; Intent alone binds. It runs as its own PROTOTYPE scope once n30's
  ITERATE closes, and n30's graph projection lands inside whichever graph it picks; n30's
  IMPLEMENT stays suspended until that pick (user ruling).
- **The overhauled graph is a clinical concept network.** The PROTOTYPE pick: the network form of
  the concept-network variant (`c04`), tailored to help a reader understand clinical relationships,
  never how `cnl-ckc` handles linguistics. The verbs leave the nodes and label the edges. Its
  rulings (user, at the PROTOTYPE close):
  - **Node = a clinical concept**: the patient's situation (`acute pain`) and the thing acted on
    (`opioid therapy`). The rest of a rule's condition rides on the edge, so nothing is dropped:
    `acute pain` —should not consider, when the benefit does not outweigh the risk→ `opioid
    therapy` (rec 1 S5). A compound condition is never flattened into one edge per concept.
  - **Scope: the prototype draws the 12 recommendations; IMPLEMENT covers the whole KB** (user,
    round-6 showing). The prototype stays on the 58 rules the clinical layer parses (condition,
    actor, modal, actions), implementation notes linked as sources. IMPLEMENT's network covers
    everything the KB holds — all 492 documents: recommendations, implementation notes and
    supporting text (about 1,200 advice sentences against today's 58 rules) — so a reader can
    explore the full CDC guideline; each line must show which kind of document it comes from, so
    an implementation detail never reads as a graded recommendation. The prepared questions get
    redesigned around the full guideline in the next phase (ruling below).
  - **Vocabulary = the KB's own terms, readable** (hyphens dropped); no grouping the KB does not
    state, the disclosed hand-made colour codebook aside (ruling below).
  - **Round 1 → content trial** (user, at the round-1 showing): the concept network goes forward,
    and versions differ in WHAT it shows, focused on clinical relationships rather than linguistic
    structure. Both readings of "between the guidelines" become versions — relationships between
    the 12 recommendations and between clinical concepts across them. Seven versions, each in the
    network form that suits it (user: builder's choice per version): recommendation map, care
    pathway, treatments + tests, do vs avoid, risks + safeguards, cleaned concept net, patient
    journeys (`.agent/contracts/graph-iterate-r2.md`).
  - **Round 2 pick = the cleaned concept network (`j6`)** (user, at the round-2 showing; the
    other six versions declined). A line means what it means there: one clinical relationship a
    rule states — situation —modal + verb→ what is acted on, the rest of the condition on the
    line, every rule stating it listed on selection. Bare `patient`, `benefit` and `risk` leave
    the nodes and ride their relationship as attached advice.
  - **Example lists sit beside their rule** (user): a sentence that only lists examples (rec 5
    S9–S10, the warning signs of overdose) draws no node and no line; its list shows beside that
    sentence — in the rule view, the trace and a search for one of its terms. Never attached to a
    concept the sentence does not name.
  - **Round 1's open questions, ruled for `j6`** (user): a rule whose condition names several
    clinical concepts draws a line from EACH, every line marked as that one rule and none implying
    a relationship of its own — the patient situations, then the treatment in course (what the
    condition starts, continues, prescribes or gives); a rule naming none keeps the `patient` start;
    one node per KB term across the guideline, the condition text telling contexts apart; the force
    layout stays, untangled — spacing and label collisions fixed.
  - **One fill fails; the reader needs a place to start** (user, round-3 showing): colour by the
    KB's declared kind left every node one colour (all 48 are `entity`), so that ruling is
    withdrawn. Round 4 compares three colour sources — role in the rules, a hand-made clinical
    category printed as the prototype's reading, the guideline's four areas — on three entry points:
    pain types as anchors, left-to-right flow, a guided first view
    (`.agent/contracts/graph-iterate-r4.md`).
  - **Round 4 pick = a guided first view over pain-type anchors, coloured by clinical category**
    (user, round-4 showing): the page opens on one pain type's direct relationships (k3) and steps
    out to the full network, where acute, subacute and chronic pain hold one row across the top and
    every other concept sits below it (k1). One colouring, no switch: the hand-made codebook
    (ruling below). Left-to-right flow (k2) is declined.

**User (IMPLEMENT orientation, graph overhaul + n30):** detail, counts and the readers' and
consultants' tables → `.agent/contracts/gi-orientation.md`.

- **Every document kind draws from the start.** The network draws every relationship the KB
  states — recommendations, implementation notes and supporting text alike. Each line's style and
  panel name its document kind, and chips hide a kind.
- **Advice that names one clinical concept keeps its loop.** The projection first reads every
  second concept the KB states — in the condition and in phrases such as `for a specific
  condition`. Advice that still names one concept besides `patient`, `benefit` or `risk` draws as
  a loop on that concept, and its panel reads it as advice about the concept, never as a relation
  of the concept to itself. Leaves stay withdrawn.
- **Concepts colour by a hand-made clinical codebook: the six round-4 categories plus as many
  more as make sense** (user, after a MeSH coverage sample left about 45% of terms unmatched and
  most matched ones in two groups — `.agent/contracts/gi-orientation.md`). Two independent coders
  assign every concept; a concept that fits no class says so; the legend says the KB states no
  categories. The colour-blind-safe palette (`pnpm palette:check`) bounds how many classes can
  carry their own fill.
- **The full network fits the screen and reveals labels on zoom**, replacing the zoom floor.
  Labels keep one size on screen; at fit, the labels that fit without overlap show, the most
  connected first; zooming in reveals more; a selected concept, its neighbours and a traced
  answer always show theirs. No label is cut short.
- **Scope exclusions and superseded statements: marks + a boundaries view**, replacing n30's hub.
  A superseded line shows struck through, with the superseding law and its date; each
  recommendation line's panel says the scope exclusions apply; a boundaries view draws the
  conditions, each joined to the KB's own `recommendation` concept by a `recommendations do not
  apply` line.
- **A chat reply with a KB part shows the exclusion line**, read by the same live query as the
  prepared answers; a reply with Web or Model parts alone shows none.
- **The prepared questions get redesigned around the full guideline, as the next phase**: a
  PROTOTYPE of the question list and answer form once this IMPLEMENT closes (request verbatim in
  `Tasks`).
- **Approved grader changes**: n30's Accept moves from `tests/graph-annotations.test.ts` A1 to the
  new network — every exclusion and supersession record projected, guards included, no
  evaluation-date exemption; the owed sync-u2 and n1 reviews of the old graph become one live
  review of the new network; the date-related pins (`engine:check` call shapes, a dated proof's
  context step) re-pin, each with the old check's red recorded. The approval covers n1's six
  further re-pins (`161bd5d`): the controller API's date members, the chat cards' empty date, two
  call-shape checks, proof-guard G5 stating the date as run context, and the clause-identity census
  leaving the date-reading clause out (user, ruled at g2r).
- **Focus views run the force layout on their own concepts** (user, g4): a focus view — a pain type
  and its direct relationships, a selected concept and its neighbours, a traced answer, one rule —
  lays out its own concepts with the force layout, packed close, concepts that start a
  relationship above the concepts they lead to; the full network keeps its one force layout. A
  concept's focus-view place differs from its map place, and the view moves into place. Concept
  and rule views are laid out at build time; a traced answer's view in the page once its proof
  finishes. Chosen over rows and over keeping map positions on measured first screens of a pain
  view (2–4 / 4–10 / all concepts on 288 × 320, 343 × 440 and 1,152 × 660 canvases; rows 3–6 /
  8–12 / all; map positions 1–2 / 1–2 / 4–7), detail `.agent/contracts/g4.md`.
- **A clause names its `% S` block** (user, g2r): `parseClauseSites` takes a clause's sentence from
  its block and checks every head id (same document, no later sentence, only a referent naming an
  earlier one), as README-dist `Proof traces` reads it — an approved T9 declared edit of the frozen
  `tools/kb/provenance.mjs`. Accepted cost: a clause filed under a later block whose ids all name
  earlier sentences is no longer caught.
- **The network's geometry draws with WebGL; labels stay Canvas 2D** (user, g4c fork): the admitted
  pilot read `investigate`, and the cost sat in the GPU process replaying the full view's vector
  paths (`.agent/contracts/g4.md` `### Results`). Per-element paths (same picture) left the
  full-network pan at 33 % missed; curves as straight pieces showed corners on wide fans; straight
  lines drop the fans. Lines, arrowheads and dots move to a WebGL layer at screen-fixed sizes; the
  Canvas 2D label layer, the layout asset and the reveal rule stay. It reopened MAIN's renderer ruling
  below under the IMPLEMENT orientation steps; the g4d ruling below settles it.
- **Production takes the most performant label path; tests may assume** (user, g4i, after
  scientist-5 G5–G7 found two visible canvases unprovable as co-presented): "For production, choose
  the most performant option, even if we can't test it conclusively (having some assumptions is OK).
  For testing, you can do whatever." → two visible canvases (no per-frame label-sheet copy) unless
  g4d's spikes measure the one-surface variant faster; budget verdicts carry the declared assumption
  that one callback's two canvas updates co-present, beside the per-run premises g4i enforces.
- **Labels stay a separate Canvas 2D layer above the WebGL geometry** (user, g4i: "the more correct
  and visually appealing option, even at the cost of more work now"): every label drawn exactly as
  today; g4i's instrument enforces each run's premises and declares, never proves, that both layers of one camera
  revision show in one presented frame (scientist-18 S6), rather than folding labels into the WebGL frame as sprites (a sub-pixel shift per label).
- **The one-surface label path gets built and measured** (user, 12-08, at g4d's spike stage): the
  third candidate C — A's geometry with today's Canvas 2D label painter drawing a hidden full-size
  sheet, copied into the WebGL frame each frame, one visible canvas — is built as a spike and timed
  against the two two-layer arms in ONE three-arm C2 (k = 3), once the pixel checker grades a sheet
  inside WebGL (unit k3s, `.agent/contracts/g4d.md` `## Arm C` C-L1–C-L5) and is qualified again on
  the tree holding every arm. Chosen over timing the two built arms first (no two-arm screen bounds a
  fresh run: scientist-10 Z1–Z2) and over leaving C unmeasured.

- **g4c's pilot and B1–B4 run on the closed-lid Mac, as C2 did; B3 splits** (user, 12-18). On that Mac's virtual display every
  recorded pan leg breached B2's 50 ms stall bound in all three arms, and the records cannot say whether the display causes it
  (scientist-19 D4–D6). The user first ruled a probe of the Mac's own screen in a lid-open session, then dropped every
  lid-dependent design as too involved. B3 times the first visible response to a selection against its 100 ms bound, and a
  separate bound times the finished move into the focus view (the user's move ruling stands); a grader unit, appraised before
  any B3 or B4 run.
- **B2's touch delay is reported, never graded** (user, 12-18, replacing the clause of that day that a pan over 50 ms on the
  closed-lid Mac counts as a renderer failure). Frame gaps and missed frames decide B2. The delay before a gesture's first
  response and after its last touch (the recognition and final stalls) is reported and never fails a run; nothing then bounds
  it, because the Mac is the only timing host. Asked once the pilot of record stopped `investigate` on a 91.0 ms final stall
  while its longest frame gap was 33.3 ms and P1's frame callback took a median 3.9 ms (p95 4.6 ms) over its 1,912 owned WebGL
  zoom draws at 4× CPU. Grader unit `b2r` (`.agent/contracts/b2r.md`, appraised by scientist-24): frozen legs fail by their own
  count, each B2 control fails by a named clause with a per-leg witness, the first-draw span became a reporting control; then
  the pilot of record runs again under a plan fixed before its data (`g4.md` `### Results`).

**MAIN (IMPLEMENT orientation)**, the readings three independent navigators share, and the
consultant-amended method:

- **A rule's several starts are views of ONE rule**: each line carries the rule's id and its full
  joint condition, and no line reads as a sufficient condition alone. Starts = the patient
  situations, then the treatment in course (`start`, `continue`, `prescribe`, `give`, `receive`),
  from condition events that are neither negated nor under negation-as-failure; a rule naming
  none folds into its concept's loop — no `patient` node.
- **Nothing the KB holds disappears**: every sentence is drawn, looped, listed beside its rule as
  examples, marked as a record, or shown as a statement on its concept (the eventless `There is
  no …` sentences) — counted per sentence, never per event alone.
- **A canvas line merges only identical complete readings**; different readings between one pair
  draw as separate lines.
- **Trace = the live proof's clause lines**, never an offline answer list; the chat keeps its
  query cards as its trace.
- **Condition text = the KB's own controlled-language sentence**, readable; a shorter span only
  where a structural check proves it faithful; else the whole sentence, labelled as such.
- **The network derives at build time from the KB's own logic structure** (per-sentence frames
  over the compiled clauses), never from text patterns; projection contract
  `.agent/contracts/g2.md`.
- **Layout and label sizes compute at build time with Cytoscape's fcose; the network draws with
  its own renderer** — Canvas 2D at g4b (spike `wt/builder-41`), its geometry moving to WebGL by user
  ruling (above, unit g4d): a seeded fcose layout exits
  cleanly once `cy.destroy()` stops its animation timer and writes byte-identical output twice;
  HarfBuzz boxes over the decompressed shipped font hold every drawn label; screen-fixed labels
  with a per-label reveal zoom show no ordinary overlap; focus views are laid out on their own
  (user ruling below). Screen-fixed sizes make every zoom step resize every drawn element: through
  Cytoscape's style system that took 139–683 ms of main-thread time a step (1×–4× CPU) against
  0.8–4.9 ms for a direct-draw spike, so `src/network/canvas.ts` draws dots, lines and labels
  itself, and the page loads Cytoscape only for a trace's view (scientist-2 r3: a main-thread
  discriminator, no frame-time verdict; consultant-14). Whether the renderer meets the phone
  budgets is g4c's paired replay against the Cytoscape adapter on a verified GPU; a miss reopens the
  choice — diagnosis first, then sigma.js (spike B) the named rival (g4d ruling below). The maximum zoom is 1: every label reveals by then.
- **The evaluation date is run context** (spike `wt/builder-40`, mechanism `cf3fd3e`): the engine
  API freezes a validated date per call; a trusted wrapper `clinical_run(Ctx, Goal)` sets a
  global with `setup_call_cleanup` and restores the prior value on every surviving exit; a fresh
  engine starts at `none`; one static `guideline_evaluation_date/1` clause reads it natively and a
  dedicated interpreter arm reads it for proofs, which carry one run record; the proof cache keys
  on it; a second request while one is open is refused by name before parsing (closing the queue
  row on interleaved requests). An undated proof stays the same proof up to variable renaming —
  the pre-spike image itself renames rec05's 19 existential variables between derivations, so
  byte equality cannot be its test.
- **Seven concept fills: the six round-4 classes plus `care`** (g3). The coded codebook puts
  `care` first at 275 of 1,334 concepts and `substance` at 22; seven anchored hues + one shared
  grey pass `palette:check` (eight would place two hues beside opioid and condition), so the user's
  six keep their hue and the largest class gains green, leaving 307 concepts (23%) on the grey.
  The fills come from a search under the gate's bounds near the prototype's colours; the choice is
  a `FILLED` list + tokens, open to change at g5's live review.
- **The linguistic graph retires at g7**, after the new graders land; MAIN rules the
  old-check → new-check mapping before then, in g7's contract (user ruling above: no approval ask). Until g7, the pre-overhaul graph rulings above
  (polarity as edge state, Cytoscape's zoom floor, spanning scopes, reader-relative labels, orphan
  contexts, kind fills) bind the shipped linguistic graph alone; polarity's duty — no line reads
  as a claim the source denies — carries to the new network.
- **g4d ruling: gl2 goes forward provisionally, over one adapter with two geometry backends** (12-18;
  consultant-28…30 + the advisor; `.agent/contracts/g4d-ruling.md`). After 30 complete, balanced blocks of full-fit pans in C2, the K5 verdict was “no demonstrated speed winner”. We ran Chromium 153 on the MacBook Air M3 with ANGLE Metal, a 60 Hz display, a 375 × 812 viewport at DPR 3, a 4× slowdown on the renderer’s main thread and the harness’s 120 Hz touch stream. Within the pan legs, gl2 missed 0 of 13,835 display slots, sigma 0 of 13,834 and gl2sheet 1 of 13,846. The paired differences in percentage points were gl2 − sigma 0.00 [0.00, 0.00] and each two-layer arm − gl2sheet −0.01 [−0.02, 0.00], rounded; none demonstrated an advantage greater than 1.00 point. This near-floor result assumes that both canvas updates in one callback appear together. It does not show equal speed or establish performance on phones. Every pan leg had a response delay above 50 ms at recognition or at the final update. Those delays do not enter the missed-slot comparison. We take gl2 (our WebGL2 geometry with a separate Canvas 2D label layer) forward provisionally by the two-layer preference, with sigma as the rival. The one-surface gl2sheet did not demonstrate superiority. The paired pilot and B1–B4 qualification remain due. One adapter keeps the camera, input, view,
  visibility, highlight, motion, the label painter and generations over a WebGL2 geometry backend and a Canvas 2D one that
  draws the same meanings and is never performance-qualified. WebGL2 draws only after a real 4× RGBA8 allocation succeeds,
  re-checked at every allocation; a lost context draws the 2D backend at once and latches it after 3 s without a restore.
  The hardware pixel lane runs on the production route and falls due again whenever an input of the rendering closure
  changes; a SwiftShader smoke grades the GL path inside `release:check`; `layout:check` keeps the forced 2D backend.
  Production geometry lands unstyled first, so C0 and g4c's feature-matched pilot run on today's graders; the kind patterns,
  strike, highlight and the move into a focus view follow with their own grader extension. B3's completed-focus bound
  stands until a grader unit rules on the move. Accepted risks: no promise for phones, other engines or drivers, or the
  fallback's speed; co-presentation declared; the C2 floor forecasts nothing for larger bags; relation ids stay
  scene-local.

**MAIN:** the marks are ONE compiled goal per question, `clinical_marks/3` at the end of
`PROOF_SOURCE`: it reads the grade, qualifier, preference, interval and order heads out of
`clinical_derived/2`, the one per-sentence derivation `clinical_advice/4` also calls,
all-or-nothing per document. The generated catalog carries it as `marksGoal`; the controller
runs it on the engine queue once the answer settles and before the trace, because every `solve`
clears the proof cache. A marks failure leaves the answer, its proof and the ladder as they
are: it costs a notice, never an answer. The
answer lists the marks goal with its verbatim engine solutions and says so when a document's
marks are missing, so a missing mark never reads as an absent one. An adverb after an object or a
modifier (rec04 S5–S6, rec11 S2) stays in that text: its verb already names the event. premise display = deduplicated steps inside the EXISTING ladder rungs, never a new
step type (8,549 leaves / 703 premises), carrying hypothetical origin and no source line.
u6's oracle is GREEN at base — it guards the compiled KB, which the answer-path defect never
broke; its RED-under-dependency-removal witness is a firing record, and its credit is the
default-operator mutants `pnpm stryker` shows it killing in its three imports — every survivor,
and every collection failure, which earns none, in `.agent/contracts/mnt5-stryker.md`. u11 graded the scope records, u12 the
projection model and u13 the shown edge; **rendered output is graded by `pnpm graph:check`
alone**, because a model-side assertion and a mocked DOM suite both survive a renderer that
shows the wrong label. A model-written goal can trap the WASM runtime: a 32-step `atom_concat`
chain aborts it under a 64 MB stack, because atoms sit outside `stack_limit` — so the read-only
guard excludes every atom builder (`chat-c1.md`), and a trap that gets through retires the
worker before its caller resumes (`chat-c2.md`).

**MAIN (graph overhaul PROTOTYPE):** variants add no package — Svelte 5, Cytoscape + fcose,
PDF.js and hand-written SVG/canvas only, so the lockfile, `audit:check` and every gate stay
untouched by disposable code. Each variant reads one shared seam (`shared/data.ts`) and answers the
same four hash states, so the user compares premises on equal data and `capture.mjs` grades every
variant alike.

## Tasks

- [ ] owed (user): live review of the answer panel's facts rows (ann-u3 `35d2c9c`,
  `.claude/rules/ui.md` `User review`) — `pnpm dev`; run "When and how should clinicians
  reassess opioid therapy?" (time bounds), "When should clinicians continue, taper, or
  discontinue opioids?" (qualifiers) and "How should clinicians start opioid therapy?" (a
  preference); read each statement's facts row; open "Prolog goal behind these annotations";
  switch to Japanese and to the dark theme.
- [ ] owed (user): live reviews of four approved visual units (`.claude/rules/ui.md` `User review`)
  — d5 `d6714d7` phased boot status, d17 `04ada8c` solutions rendered as they arrive, d41
  `9056d3d` the owned PDF.js page viewer, d43 `db0736f` the document-first provenance browser.
- [ ] owed (user): live review of the chat panel (c5 V8) — `pnpm chat:dev` + `pnpm dev`, ask a
  question, open a KB tag and a Web source, try Stop and New conversation.
- [ ] owed (user): live review of the chat's turn date and exclusion line (n4, `.claude/rules/ui.md`
  `Chat`) — `pnpm chat:dev` + `pnpm dev`; set the page date to 2022-12-28 and ask which statements are
  superseded; read the reply's date line, open its exclusion line and a KB card; change the page date and
  see the reply keep its own date; switch to Japanese and to the dark theme, and narrow the window to phone
  width.
- [ ] owed (user): live review of the corpus browser's superseded marks (n5, `.claude/rules/ui.md` `Corpus
  browser`) — `pnpm dev`; select Browse every document; read the summary line, then narrow the list with its
  toggle; open `cdc2022-opioid-rec12-imp08` and read its three struck sentences with their `Superseded` lines;
  switch to Japanese and to the dark theme, and narrow the window to phone width.
- [ ] owed (user): live review of n9's checked-comparisons list in the ladder (`c7b9b7d`,
  `.claude/rules/ui.md` `User review`) — `pnpm dev`, open `/review.html`, expand "Explore the six
  evidence steps" and "1 checked comparison"; switch to Japanese and to the dark theme, and narrow
  the window to phone width.
- [ ] owed (user): install the Mend Renovate GitHub app on `eturkes/cnl-ckc-demo` — `main` carries
  `renovate.json` (mv4) since `0466833`; Dependabot's five open PRs are closed, and Renovate
  reopens what still applies.
- [ ] n8 `low` coverage passages — waits on a `cnl-ckc` release whose bag moves B3-09/B3-10 off
  `p14`: release `kb-2026-10-29-rc.1` still records `p14`.
- [ ] n10 `low` C6 — waits on a user ruling that restores a sentence-length check.
- [ ] n16 `low` find: `binding:check`'s wall drifts with the host (51.1 / 42.7 s at the close) — waits on
  its re-open trigger: three consecutive gates on one host above its bound (45 s on the Core Ultra
  7 268V, 110 s on the i7-8650U), each from a 1-min load below 2. The 492-document bag counts one:
  141.9 s on the i7-8650U from a load near 1.3 (T11 86.9 s, P4 50.9 s).
- [ ] o2 acceptance suite `wt/tester-7` `cd5e569` (`Intent` + `Decisions` + `gi-interfaces.md`, 75
  cases, each seen red; red commands + counts in the `cd5e569` commit body): each unit merges the cases it turns green
  (merged onto the template refresh, never exact-tree);
  all 75 merged (A5 by n4 `0a9369c`) and green: `pnpm exec vitest run tests/acceptance-gi-` → 75/75 at `35f26e7`. Orientation evidence (spikes, MeSH sample, g2 review, loop count,
  pre-mortem) → `.agent/contracts/gi-orientation.md`; characterization `wt/tester-8` merged `35bbb06`.
- [x] daa7191 g1 `kernel` frames: `tools/kb/frames.mjs` — a body reader that keeps `\+ (…)` groups and
  negation boxes, one frame per sentence VARIANT (consequent `ref(N)`, antecedent referents by
  Skolem `Deps` position, boxes + operator chains, guard literals apart), sentence-level census
  in `tests/census.test.ts`.
- [x] 161bd5d n1 `kernel` run context (Decisions, spike `cf3fd3e`): one logical run owns its date across
  answer, marks, proof and query cards, and a retained result shows its own date; answers stream
  under it; chat goals wrapped by the page; the read-only guard refusing any context write; closes the queue row `The engine session
  interleaves concurrent requests` by refusing a second open request by name. Approved re-pins:
  `engine:check` call shapes, the dated proof's context step.
- [x] b54372d g2 `kernel` projection: `tools/kb/network.mjs` → `kb/generated/graph/clinical-network.json`,
  re-derived by `kb:asset-check`. New `MEANING` rows BESIDE the old ones (they leave at g7):
  verb phrase ≡ operator chain; no start from a negated condition; every sentence in exactly one
  bucket; a line keeps its whole consequent (arguments, phrases, quantities); several starts share
  rule id + full condition; annotations on their line; document kind per line; every exclusion
  and supersession record + guard projected, no date exemption (n30 Accept, moved from A1).
- [x] 26b8ed4 n2 `kernel` records + superseded derivation, generic over any document (then the whole
  answer → marks → records → proof and recorded chat flows timed at none / before / on / after the
  boundary, every catalog question): compiled goals for
  the exclusion records (12 → 8 conditions, deduplicated by clause body, never by English), the
  supersession records and a per-sentence derivation under the run context; condition text = the
  KB's controlled-language sentence (Decisions).
- [x] 60f2217 g3 `data` clinical codebook (Decisions): classes = the six + those the corpus needs, each
  concept coded by two independent `classifier`s under a frozen rubric, adjudicated, an explicit
  no-class state; the codebook graded total over the derived concept set; `palette:check` +
  `contrast:check` over the fills.
- [x] 29757b8 g2r `kernel` domain-limit repair (review GI-1, consultant-12): W2's inherited range low and a head naming
  an earlier sentence's referent (`guideline_order/4` object, `guideline_arg/4` argument) project
  faithfully — red-first constructed-bag cases from README-dist (`Ranged minimum`, `Order`, `Proof
  traces`) expecting the projection, never the refusal (contract `.agent/contracts/g2r.md` D1–D10);
  `provenance.mjs` clause attribution (user ruling, T9) + `frames.mjs` + `network.mjs` readers
  repaired, an earlier sentence's referent keeping its sentence and `Deps` (never aliased to the
  current sentence's `ref(N)`); S170–S173's replacing lines under Stryker, every survivor ruled;
  `g2.md` `Domain limits` retired; the `.agent/deferred.md` row narrowed to unbound `Deps`.
- [x] 4c0e716 g4 `kernel` layout + labels at build time (Decisions, Cytoscape ruling): the spike's
  mechanism plus every item it measured red; the layout in a bounded child process, cached by its
  input closure, `kb:reproduce` byte-equal; phone interaction budgets (cold open, pan/zoom,
  input-to-paint) fixed and measured on the full asset before g5, design appraised by a
  `scientist`.
- [x] 1c4e2fa g4b `kernel` canvas adapter + rendered layout oracle (contract `.agent/contracts/g4.md`
  `## Canvas adapter`, R1–R6): `src/network/canvas.ts`, MAIN's Canvas 2D renderer;
  `pnpm layout:check` — every label's rendered box inside its model region in real Chromium on
  three canvases, the shown-label set at every reveal boundary, zero rendered overlaps, screen-fixed
  sizes read back, a pixel sample, the tallest subject block panned to its last reading; blind
  lane from a `tester`; before g5.
- [ ] g4c `kernel` phone interaction budgets B1–B4 (`pnpm layout:budget`, scientist-2's protocols in
  `.scratch/agents/scientist-2.md` + r3 M5/M6, harness + B4 appraised before the runs): cold open,
  pan/zoom, selection-to-paint and a trace's focus layout timed on the full asset at 4× CPU in a
  pinned Chromium with VERIFIED hardware raster, on the closed-lid MacBook Air M3 through ANGLE Metal (user 12-18;
  never chromiumfish, whose `--use-angle=swiftshader` rasters on the CPU), presented-frame endpoints; first the paired,
  feature-matched replay of the shipped renderer (g4d's unstyled WebGL route) against the Cytoscape adapter it replaced (the
  adapter's bytes from `wip/g4b-cytoscape-arm` `9819f7c`, formatted into
  `tools/layout-budget/cytoscape-arm.ts`); batches run
  only on BM host admission, else `inconclusive`; a miss reopens the renderer; before g5.
- [x] 00a7f8e kbc gate defect: `kb:build` reports `cached` over a stale layout — its cache predicate
  (`tools/kb/build.mjs` `cached &&` chain) compares the bag input, source, swipl-wasm, catalog and
  graph schema, never the layout's input closure, which hashes `pnpm-lock.yaml` among its parts
  (`tools/kb/layout.mjs` `['lockfile', …]`); after the lockfile-only `8ac4314` this tree kept the
  pre-audit layout (on disk `lockfile` `ae2898db…`, derived `2de58076…`), so `kb:asset-check` and
  `tests/network-layout.test.ts` G1 read red until `kb:build --force`. Accept: a plain `kb:build`
  after a closure-only change re-derives the layout, seen red first on a planted closure part; the
  asset checks stay as they are.
- [x] 2a307f7 g4i `kernel` budget instrument for a two-layer renderer (contract `.agent/contracts/g4i.md`; user
  ruling: co-presentation declared, premises enforced): P1's layer gate, the per-run premise read-back,
  the layer controls, the declared assumption on every verdict; a grader change in its own unit,
  before any g4d spike grades.
- [x] dcf32cc g4h `kernel` spike-check harness (`.agent/contracts/g4d.md` K1–K5, `g4d-appraisal.md` rows = the full
  rules), a grader change in its own unit, before any spike grades: (1) K1 arm registry — the page
  refuses an unknown `?arm=` by name (today it falls back to Canvas 2D), `--arm <name>` validated
  against the same list, each run's arm chunks hashed into `run.json`; (2) K4 routes — B1–B4 + C2 per
  arm, the pilot's arms named (new renderer vs the frozen Cytoscape adapter); (3) K3 C0 grader —
  isolated primitives through the adapter's `show` (strokes H/V/oblique at both pixel phases, heads,
  dots: coverage slabs, caps, mass + centroid per Q2), the whole-scene composite against a native
  overlay of the label sheet on the same geometry, the Q3 cameras + gesture states; qualified A/A on the
  Canvas 2D renderer and by every K3 control (1-px shifts, ±1 width, missing head/stroke, +2-code
  colour, wrong fan/tangent, stale camera, stale/misordered labels, a coincident instance removed, an
  uncomposited framebuffer) refused by its named predicate; (4) C2 block runner (30 balanced blocks,
  published seed) + K5 statistics (`tools/layout-budget/stats.mjs`: paired block bootstrap, 10,000
  draws, seed 20261117, tails .025/m, −1.00 pp dominance), red-first tests; (5) its Intel panel
  qualification via `quiet-run.sh`. `pnpm ci:gate g4h`.
- [x] c78f4ef skf gate defect: `STRYKER_TESTNAME` switches off Stryker's per-mutant case filter — the config's
  `testNamePattern` outranks the pattern Stryker's runner sets per mutant, so every mutant runs every
  selected case against a timeout sized for its covering cases (g4h's staged run: 760 false timeouts, 17
  survivors hidden among them). Fix built on `wip/skf-stryker-filter` `566b8c1` (red `c16f8af`): the
  narrowing moves to a setup file that skips the cases left out. Accept: `tests/stryker-config.test.ts` SK1
  (seen red) + SK2, its inventory row, the `pnpm stryker` rule text; lands right after g4h. `pnpm ci:gate skf`.
- [x] 58f13ae skf2 gate defect (reviewer-34 SKF-1): skf's setup file skipped a left-out case as it started, so a suite
  holding none of the selected cases still ran its hooks — an unrelated `beforeAll` could fail the run or kill a
  static mutant. Fix: a file-level hook marks the left-out cases and each suite they empty `skip` before the file's
  suites start, as vitest's own name filter does. Accept: `tests/stryker-config.test.ts` SK4 (seen red on
  `c78f4ef`'s setup) + SK3, Stryker credit over `narrow.mjs`. `pnpm ci:gate skf2`.
- [x] 5239b43 gtf gate defect: the step ledger's tree id missed a same-size edit made in the real index's own second —
  `workingTree` (`tools/gate-ledger.mjs`) copied the index with a fresh mtime, so git trusted every cached
  stat (racy git); CI run 47987531741 read `tests/gate-ledger.test.ts` L5 red on `5417084`. Fix: the copy keeps
  the real index's stamp, 1 µs early. Accept: L7 (every time pinned to one past second), seen red.
- [x] 5239b43 cig gate defect: `pnpm ci:gate` rerun on an unchanged commit watched that commit's earlier red run — its run
  lookup listed runs by branch + commit before GitHub listed the new push's run. Fix: the runs listed before the
  push are excluded. Accept: `tests/ci-gate.test.ts` "a rerun of an unchanged commit …", seen red.
- [x] 4e75298 msel gate defect (researcher-9 lead): two `tools/mutants.mjs` checks selected test names the re-pinned
  figures had renamed (`records 28 negated folds` → 13, `records the 67 shortcuts …` → 54), so `pnpm mutate` refused
  both at baseline (`selects no test on the pristine tree`, exit 2). Fix: the two names. Accept: both mutants killed
  (`pnpm mutate 'inv graph-condition-merges'`, `… 'inv graph-shortcut-justification'` → 1/1 each); the in-gate selector
  check → `.agent/deferred.md` row `The gate grades each mutant's code anchor but never the test name its check selects`.
- [x] 98983f5 a8w grader change (reviewer-35 register, o2 row): the blind A8 + A9.2 cases mocked the canvas with `show` +
  `destroy` alone and refused every fetch but the network asset, so they graded a page whose drawing never loaded
  (old suite green on that page at `f760768`). Fix: the mock adapter carries `NetworkCanvas`'s whole surface, both
  network routes are served, and each case starts once the first view reached the canvas with no drawing notice and no
  other request; every assertion stays. Accept: the widened suite red with the layout route refused (`wip/a8w-red`
  `8cf98d1`, 5 of 5), green on the tree.
- [ ] RESUME: finish line = the IMPLEMENT body's `Met when`, body verbatim in `.scratch/body.md`, its `Session flow` IMPLEMENT orientation + `Engineering` keys → `.agent/law/late.md` (resume body: "Continue the
  open `Tasks` units in order … until the finish line holds"). Host = the i7-6820HQ; its gitignored `CLAUDE.local.md` first.
  `pnpm ci:gate <unit>` decides a unit. g4d is ruled (`Decisions` `g4d ruling`, `.agent/contracts/g4d-ruling.md`). NOW: part 1's
  code is committed (lanes (a)–(c) green: `layout:check` forced 2D, `webgl:check`, U1–U3 suites; `ci:gate g4d-p1` green), and
  lane (d)'s `tools/layout-budget/closure.mjs` + its test. k3e (`.agent/contracts/k3e.md`) is committed (`ci:gate k3e` green at `1bedfaa`) — the seam waiver, red at `wip/k3e-red`; review
  GI-13 closed (`9c010c9`, G1–G18; `ci:gate gi13` green at `a58426d`, with k3st's r2 residuals adopted). k3st part 1 = the
  pure styled gold and its band-rule assembly (`tools/layout-budget/styles.mjs` `styledPrimitives` + `lineGroups`, reds
  `wip/k3st-red`) + glref's own styled geometry (`tools/layout-budget/glref-styles.ts`, differential against the gold);
  glref draws it (an exact sweep, one call per paint group, `highlight` + `kinds`, U3 slots) and the
  whole-scene gold reads styled on the `STYLED` arms (`k3-scene.mjs`); the isolated roster (tier I, `k3-roster.mjs`)
  reads each piece on those arms; the whole scenes under styles (`kinds-pan`, `strike-*`, C5's `seq-*`, `*-lit-*`)
  and the matched clear (`clearVerdict`, a page per frame) grade on those arms; the other positives `glmsaa` (4× MSAA) and
  `styles2d` (Canvas 2D's CPU raster) grade the isolated roster alone (`raster-prims.ts`, one shared `styled-scene.ts`);
  k3st part 4a = the tier I controls planted on glref (`k3-plants.mjs`: the gold's plants, the families, the manifest read before any run; `glref-styles.ts` `STYLE_PLANTS`); k3st part 4b1 = the state controls (`k3-scene.mjs` `K3_STATE_CONTROLS`, `stateManifest`, `sceneGold`; `glref-styles.ts` `STATE_PLANTS`; a third unit per cell, `stateCell`); k3st part 4b2a = `hl-under` + `phase-piece`/`-tile`/`-zoom` on the roster (`phase-plants.mjs`; the zoomed staging `ZOOMED`); the pilot of record 2 read `proceed` (`g4.md` `### Results`, records `.scratch/g4d/mac-pilot-rec2/`: g4d step 4 done); k3st part 4b2b = `phase-clip` + `phase-zoom`'s band on whole scenes (`K3_SCENE_STYLE_CONTROLS`, the state unit), `fold-cut` `unmeasured` (queue row); k3st part 4c = the forced-2D row's pixel half on `styles2d`'s native route (`k3-forced2d.mjs`, `forced2dCell`) + the native `setLineDash` diagnostic; k3st part 5 = `layout:check`'s Y1–Y4 on the forced 2D route (`tools/layout-probe/{pieces,bundles,styles,pixels,restyle}.ts`, its styles leg); step 6 = part 2: (a) the pure modules, (b) the graders, (c) the product (contract `g4.md` `### Line styles`, `### Move into a focus view`, `### Styled generation`; plan + next steps `.scratch/g4d/p2/plan.md`, worktree `.scratch/worktrees/p2` on `wip/g4d-p2`) landed; its lifecycle rows M1–M12 = `tester-21`'s lane rows (`wt/tester-21`, report `.scratch/agents/tester-21.md`), merged after round 2 on the product; NOW = (d) the `canvas`, `webgl` + `faults` arms join `arms.mjs` `STYLED`, then Stryker over the product modules, `b3s`, the Mac session; the styled C0 of record waits for k3st's qualification; Stryker part (6) (its scope adds `tools/layout-probe/{pieces,bundles,styles,pixels,oracle}.ts`; runs, logs + survivors `.scratch/k3st/stryker/` (`chain.log`); MAIN adds cases, reruns, then a non-author rules the residue of whole-suite runs (narrowed runs = credit evidence alone); scope cuts recorded in `k3st.md`: `observe.ts` (types alone), `raster-prims.ts` 288–362 (the forced-2D suite's), `glref-styles.ts` past 139 (the differential suite's); reads: probe modules 1055 / 632 / 96 / 13 → probe2 (6a's cases, `oracle.ts`'s part-5 lines) 1570 killed / 427 survived / 29 uncovered / 14 timeout; `styles.mjs` 651 / 214 / 52 / 55; `raster-prims.ts` 331 / 78 / 195 / 35; `arms.mjs` 74 / 2; style-api over `glref-styles.ts` 58 / 13 (708 uncovered = the differential's); state `S9 ` 14 / 66; scene `SC2|SC3` 199 / 529 / 166; roster stopped at 294/1504 (5 h estimate: bound it by timing its cases first); part (6b) added S13–S23, R7–R8, K1.15; `chain5.sh` reruns styles (styles2: 729 / 160 / 24 / 59), raster (raster2: 347 / 58 / 1 / 40), arms, api, state + scene whole suites; part (6c) added B8–B14 (`classify`), Z9–Z11 + a Y4 disk (`patternFault`, `strikeFault`, `gradeStyles`), X6–X9 (`gradePixels`), G5–G9 (`grade`), S24–S27 (harmonic, inventory, lobes, run primitive), fixtures built per case (16 collection failures → cases); `chain6.sh` reruns probe3 + styles3 after chain5; chain5 read arms 76 / 0, api ∪ state 2 alive, statefull 56 / 24 (control-table literals), scenefull 222 / 206 / 165 / 153 + 148 collection failures; consultant-33 ruled raster-prims + glref-styles (`.scratch/agents/consultant-33.md`; Q1–Q4 re-ruled: the exact normal union binds, the gold's feet admit roots past a run end); part (6d) added raster R9–R12 (its specified rows the gold or an independent oracle confirms; `crossing` exported), the state S1 residue + sentinel lines, scene-cases' subjects + views built per case, a queue row (near-exact retrace sectors); `chain7.sh` raster3 + apistate2, `chain8.sh` scenefull2, `chain9.sh` rosterA (every case but T5) + rosterB (T5 at 288 over 342–813; T5 = 205 of 272 s); then the rest of the residue → consultant-34; part (6e): consultant-34 (probe, `.scratch/agents/consultant-34.md` P1–P12), -35 (styles + state S1–S11) and -36 (scene W1–W8) ruled + stopped; their specified rows' cases: probe B15–B16, S6, Z12–Z14, G10–G11, X10, styles S28–S36, state S11 landed; scene W1–W8 = `tests/layout-budget-scene-cases.test.ts` SC9–SC15 landed (`ci:gate k3st6e1` green at `020c0f3`, run 50499053926). RUNNING 12-22: `chain9.sh` (rosterA + rosterB) then `chain10.sh` (probe4), log `.scratch/k3st/stryker/chain.log` → NEXT for part (6): the touched runs again, each alone (probe, styles, statefull, scenefull: part (6e)'s kills read there), the S4 ulp tie (`4 − 1e-6` admitted by `total + TIE` rounding alone) noted in `k3st.md`; records → `mnt5-stryker.md` `## k3st` + `k3st.md` part (6)), on the panel before the Mac: the 1152 cells of glref's control units and one dark + one 375 cell of `--arm styles2d --controls-only`, then the Mac qualification of record (ask first). b3s rev 3 (`.agent/contracts/b3s.md`) is ruled (scientist-23's one
  re-review round adopted); its build follows part 2's R5 code. Lane (d) passed on the Mac at k3e's bytes (`g4d.md` `## Lane (d) on the Mac`,
  `.agent/contracts/g4d-closure.json`, records `.scratch/g4d/mac-p2/`); `main`'s closure moved with k3st (`app.css`, grader) →
  the lane reruns at k3st's qualification of record. Step 4's pilot of record ran: `stop: investigate — a 91.0 ms freeze`
  (record + scientist-22's reading: `g4.md` `### Results`); the user ruled B2's touch delay reported, never graded (12-18,
  `Decisions`) → unit `b2r` (`.agent/contracts/b2r.md`, landed), then the pilot of record 2. THEN: the g4d row's steps 5–7 (turbo off: scientist-12 S1), then g5 part 2, g6, g7, r1, d1. Spike tree =
  `.scratch/worktrees/g4d-c0` (`wip/g4d-spikes-k3u` `8bd6097`, clean), its C0s + the C2 of record consumed by the ruling at
  those bytes. The user uses the Mac from 12-19 04:00 UTC: before any Mac run, an `AskUserQuestion` for its go (user: "Bring up AskUserQuestion when you need it again"), then a fresh `--calibrate`; keep its clone, `~/.cache/c2m` and Playwright's Chrome for Testing. C2 host = the MacBook Air M3 (user 12-17, `Decisions`): clone at `8bd6097` (git bundle), M11 wrapper + probes
  in its `.scratch/c2m/`, records copied to `.scratch/g4c/c2m/`. Records that stay: `.scratch/g4c/c2m/g8/` (dev C2, T8 + T8b, step6.md), `.scratch/g4c/c2m/mac-logs/chain5/`,
  `.scratch/g4c/c2m/m12/` (own-generator probes), `.scratch/g4c/c2i/` (Linux runs, Stryker), the ThinkPad pieces
  (`quiet-run.sh` `QUIET_PAUSE`, `.scratch/g4c/quiet-wait.mjs`, `.scratch/g4c/c2r/block1.sh`), C2 attempts 1–2
  (`.scratch/g4c/c2rec/`), recalibrations 1–6 (`.scratch/g4c/s7/recal-*`), the A3 legs (`.scratch/g4c/c2r/a3/`), the
  ambient probes, `.scratch/g4d/u7-8bd6097/`, the panel's detail sections (`.scratch/agents/scientist-18.md`, `consultant-{28,29,30}.md`).
  Spike + teammate branches land merged onto
  the template refresh, never exact-tree; holding branches `wt/builder-45` + `wt/builder-46` (merged into the spike tree) stay
  until the g4d unit lands. Other worktrees, clean: `g4d-spikes` (`wip/g4d-spikes`), `n5` (`wip/g5-page`), `builder-44`
  (`wt/builder-44` `8aaa3dc`), `builder-45`, `builder-46`. Owed by the user: the evidence-branch push go at d1 (every `wt/*`,
  `wip/*`, `worktree-agent-*` branch absent from `origin`).
- [x] 62161a1 c2r `kernel` C2 runner on a shared host (contract `.agent/contracts/c2r.md`, scientist-12 ruled), a grader change in its
  own unit before C2 grades: BM6 = the written OR; turbo-off mode lock; `--calibrate` = the Recalibration protocol with
  candidate + promotion; host-only slot replacement (≤ 4 per slot) with a post-close settle; per-attempt journal +
  checkpoint; typed terminal outcomes + sessions; R9 late main frames. `pnpm ci:gate c2r`.
- [x] 80c9893 c2m `kernel` C2 host port to the MacBook Air M3 (user ruling 12-17), a grader change in its own unit before C2 grades:
  g4.md E1 (headed on the macOS window server), E2 (Apple GPU through ANGLE Metal, no software path) and E5 (idle, the
  calibration closure, the throttle read and the process inventory on macOS) + the run wrapper, the Linux path kept;
  contract `.agent/contracts/c2m.md`, appraised by a `scientist` before any run. `pnpm ci:gate c2m`.
- [x] c82a0b6 c2i `kernel` C2 gesture input on the Mac from the harness's own touch stream (cause `.scratch/g4c/c2m/m12/
  generator-findings.md`), a grader change in its own unit before C2 grades: pans + pinches as `Input.dispatchTouchEvent`
  steps on an absolute schedule (late = sent late, never dropped; `--fidelity`'s stepper awaits each step untimed, so the stream
  is new: `tools/layout-budget/gesture.mjs`); every
  witness reading Chrome's gesture re-checked (clock map `TOUCH_RELEASED`, the lock's moves / ticks / max gap, unobserved
  camera changes, zoom transitions, tap thresholds); no synchronous child read inside a leg; M15's pools + M16's lock
  re-measure re-ruled on the new generator's soak; a `scientist` on the design (input no longer vsync-aligned) before any
  run, the Linux scope ruled there; lands ahead of G8, whose byte batch carries T8's B + T7's cap. `pnpm ci:gate c2i`.
- [x] e14c71c k3u `kernel` K3 grader repairs before the C0 of record (`.agent/contracts/k3u.md`, review GI-4…GI-7), a grader
  change in its own unit: part 1 = the band on each group's union (GI-6), P1's place cache following the DOM (GI-7),
  GI-5's missing cases F51–F55 + tester-15's blind suite; part 2 (ruled after scientist-8 r2) = P5–P12: delivery step
  by step, rest observed or capped (capped = unresolved), non-vacuous controls, K5's fixed order, P1's drawn-canvas
  set, colour gold from `src/app.css`, cut runs partial, overlapping dots; caps, the continuous 0.25 px bound and
  cross-camera fan identity read `unmeasured` on every C0 verdict + become g4d unit contract rows; part 3 (GI-10) =
  glref composites each paint group's union + the band waives a missed solid only on a gap of R6 (`## Part 3`), its
  readers held to independent oracles (`## Part 3b`); part 4 = consultant-16 r2's rulings (fans rank kept misses before
  unresolved ones, the missing cases; `## Part 4`); part 5 (GI-11, ruled by scientist-9 r3) = the requalification's
  legal positive: vouching only beside a settled ideal clean fan under a mirror witness, planted on glref on every
  canvas + on Canvas 2D at 1152, rosters on every control, refusals' corroboration reported (`## Part 5`); then one
  requalification (`--arm canvas` + `--arm glref`) on the panel display and the C0 of record on both spike arms.
- [x] e14c71c k3s `kernel` one-surface label checker (user ruling 12-08; `.agent/contracts/g4d.md` `## Arm C` C-L1–C-L5 →
  contract `.agent/contracts/k3s.md`), a grader change in its own unit before any spike C0 of record: the census-keyed
  one-surface branch, the page's upload/composite/tap record, the declared topology per arm, the response frame's own
  sheet, calls and G, the glsheet fixture + 29 sheet controls (scientist-11 A1–A8 + r2 ruled in rounds 2–3); reds
  `wip/k3s-red`, the old checker `wip/k3s-old-checker`; Stryker + consultant-19's survivor rulings
  (`.agent/contracts/mnt5-stryker.md` `## k3s`). Closes at S7: the requalification of record on the spike tree holding
  all three arms (canvas, glref, glsheet 74/74 a cell; every control n of n), then A, B and C K2 + C0.
- [x] 77e2ed1 g4dg grader unit (`.agent/contracts/g4dg.md` G1–G4; g4d step 2): `mountNetworkCanvas`'s `options.geometry` seam, the Canvas 2D
  references (`canvas` + `faults` arms, `layout:check`'s probe) forced to `'2d'`, arm `webgl` = the shipped adapter's default
  route (two-layer), P1 refusing a run whose network fell back to Canvas 2D.
- [x] 1bedfaa k3e `kernel` K3's thin seams (production C0 on the Mac, `.agent/contracts/g4d.md` `## Lane (d) on the Mac`): a
  missed solid where two strokes' ideal overlap is thinner than the admitted geometric tolerance → waived by a rule a
  `scientist` appraises first (e.g. the gap rescue over the strokes eroded by U2's 0.25 px), every K3 control still refused;
  red: today's grader refusing a synthetic 0.07 px seam under a 0.05 px-sag mesh; then the requalification + production C0
  rerun on the Mac and `.agent/contracts/g4d-closure.json` written from those runs.
- [x] c40dfc3 cig2 gate defect: `pnpm ci:gate` rerun on a commit its kept `ci/<unit>` branch already holds pushes nothing, so
  GitHub starts no run (k3st2c's rerun after a runner outage printed `Everything up-to-date`; stopped after 30 s, so its end —
  by the code, `no run listed` once the find window passes — was not observed).
  Fix: a push that would leave the branch where it stands deletes it first. Accept: a `tests/ci-gate.test.ts` case, seen
  red, holding that a rerun of an unchanged commit starts a fresh run.
- [x] bf0a891 scf gate defect: `shell:check` fetched the pinned ShellCheck once, so one connect timeout to github.com
  reddened CI (run 50425513350, `UND_ERR_CONNECT_TIMEOUT`, classified flake). Fix: `tools/fetch-retry.mjs` retries a
  network error or a transient status (4 attempts, waits 2/4/8 s), and `fanout.yml` + `ci.yml` cache the binary keyed on
  `tools/shell-check.mjs`. Accept: `tests/fetch-retry.test.ts` F1, F2, F4 seen red (`wip/scf-red` `be0dfec`).
- [x] 578332f stt Stryker lane defect: `pnpm stryker` graded nothing for a suite whose case outruns vitest's 5 s default once
  instrumented — the styled gold's S1 (0.85 s plain) timed out in the dry run, which then refused every mutant. Fix:
  `STRYKER_TEST_TIMEOUT` (ms, a positive whole number, else refused by name) raises the per-case default in
  `tools/mutation/vitest.config.mjs` inside a mutation run alone. Accept: `tests/stryker-config.test.ts` SK5, seen red
  (`wip/k3st-red` `3180ccb`).
- [x] 4c03d6e cgw gate defect: `pnpm ci:gate`'s one `gh run watch` exited 1 on a reset connection while its run went on
  green (k3st6a: run 50466479975 completed success, 20/20 jobs; ledger red classified flake), so the gate read red. Fix: a
  watch that exits nonzero is watched again, four in all, waits doubling from 2 s (`CI_GATE_RETRY_MS`). Accept:
  `tests/ci-gate.test.ts` "a watch cut short by the network …", seen red (`wip/cgw-red` `fefafff`).
- [ ] k3st `kernel` K3's styled gold (g4d step 5, contract `.agent/contracts/k3st.md`, every consultant-32 + scientist-21 row
  ruled there): Y1–Y4 into `g4.md` `### Line styles`; the pure gold suite red first; the gold (float64, per-run fold
  membership, U3 slots); whole-scene views unmasked + the isolated roster's per-piece witnesses; positives `glref`/`glsheet`
  (own arc length), `styles2d` (explicit disks), `glmsaa`; the controls on their named cells; `layout:check`'s 2D Y1–Y4 on
  pixels + state; the qualification of record on the Mac before production sees it. One re-review round
  of the rewritten contract (consultant-32, scientist-21, each against its own rows) before code. Then `b3s` (B3's split,
  appraised before any B3 or B4 run).
- [x] cc29178 b2r `kernel` B2's touch delay reported (user 12-18, `Decisions`), a grader change in its own unit: `g4.md`'s B2 and the
  pilot's freeze clause read frame gaps and missed frames alone, the recognition and final stalls `measured`; each B2 control
  re-derived so a graded predicate still refuses it by B2's name; original firing = the pilot of record's `stop: investigate —
  a 91.0 ms freeze` (`g4.md` `### Results`); the design appraised by a `scientist` before it grades; then step 4's pilot of
  record again on the Mac.
- [ ] g4d `kernel` WebGL geometry layer (user ruling; ruled 12-18, `.agent/contracts/g4d-ruling.md`: gl2 provisional, one
  adapter over a WebGL2 and a Canvas 2D geometry backend), in the ruling's order: (1) S6 step 1 on the Mac, a diagnosis; (2)
  grader unit: the production arm into `arms.mjs` + its unstyled fidelity roster; (3) part 1, unstyled: both backends + the
  lifecycle, `g4.md` `## Canvas adapter` amended, U1–U6, a `tester` blind lane, the SwiftShader smoke, `layout:check` on the
  forced 2D backend, the requalification + the production C0; (4) g4c's feature-matched pilot; (5) grader units: styled K3
  gold + its controls + `layout:check`'s 2D R1–R3, B3/B4's split if R5's move exceeds B3; (6) part 2: R1–R5
  (`g4d-ruling.md` `## Part 2 rows`) on both backends, styled U7, the capacity sentinel, `layout:check`'s Y1–Y4 green; (7) g4c's B1–B4 on the shipped
  styled path.
  - Steps 4 and 7 run on the closed-lid Mac, as C2 did (user 12-18, `Decisions`): frame gaps and missed frames decide B2
    there, the touch delay reported (`b2r`); a failure reopens the renderer under the g4d ruling (diagnosis first, then sigma).
- [x] 984a7bb n3 answer panel: page-wide date control; the exclusion line on every answer; the
  superseded group struck, or unstruck under its own heading when the date precedes it; the
  `Superseded <date> · <citation>` facts line; every new string in `en.ts` + `ja.ts`.
  - n30 request (user, verbatim; its graph half lands in g2): **Scope exclusions and superseded statements do not surface** — the
    graph projects no `guideline_exclusion/1` or `guideline_supersession/4` record and no guard
    (`tools/kb/graph.mjs` `UNPROJECTED`, the evaluation-date comparison skipped), and the answer
    panel never says that a statement is guarded or superseded; the ladder shows the scope guard as
    a negation step alone. Accept: the graph projects each exclusion and supersession record under
    the meaning ruling, the guard conditions included, graded by `tests/graph-annotations.test.ts`
    A1 without its evaluation-date exemption, and the answer panel names a superseded statement
    and its source, its live review owed. `pri` low. **User ruling**: carry the semantics through,
    queue the surfacing.
- [ ] g5 network UI (`src/network/`, the one Cytoscape importer) + its rendered grader before any
  app switch: pain first view (acute default), full network, trace from the live proof, one rule,
  one concept, loops, examples beside their rule, document-kind chips + line styles, codebook
  legend, boundaries view, table view, both locales, the graph on a phone's first screen; a
  `graph:check` campaign over the new component (rendered label = asset label, shown labels never
  overlap, reveal zoom honoured, interactions on both sides of the seam, fill read-back, failure
  fallbacks).
  - g4b's R4 captures (`pnpm layout:check --shots <dir>`) leave three look questions to g5 and its
    live review: a many-line pair's parallel fan (10 px a line) bulges past the phone fit frame; the
    full fit's top-left is dense; focus lines cross the subject's readings, their halos alone
    keeping them legible.
  - Canvas adapter clauses `pnpm layout:check` leaves ungraded, g5's campaign to grade: pinch, wheel
    zoom, the clamps under input, the tap thresholds (6 px, 600 ms, radius + 6 px), a container
    resize's refit, `destroy()`, a `pointercancel` read as a release (`src/network/canvas.ts` `onUp`: a
    cancelled short touch may read as a tap).
  - Part 1 (`.agent/contracts/g5.md` M1–M16, P1–P13, F1–F3; `wip/g5-page` `b5cc3f5`) landed on `main`; its
    owed passes landed as g5b (`g5.md` `## Part 1 credit (g5b)`: reviewer-35, tester-16's blind suite merged, every
    `model.ts` survivor ruled in `mnt5-stryker.md` `## g5`, ruled by a non-author in `## consultant-16 r2`, review GI-9
    closed). Part 2 = the R rows after g4d's ruling. Look questions + a deferred-row candidate (a rule
    view shows no annotation payload) → `.scratch/g5/plan.md`.
- [x] 0a9369c n4 chat: the guide lands the `high` queue row (`The chat guide names guideline_document/4's
  digests as prose`) and the prototype's draft; supersession facts as KB parts; each turn keeps its
  captured date; the exclusion line under a reply with a KB part.
- [x] 8128c44 n5 corpus browser: superseded marks from the live records, independent of the date.
- [ ] g6 app switch: `App.svelte` + Find in graph onto the new network; the new asset classes in
  the offline cache's lazy set (`browser:check`: no graph request before activation); `smoke`,
  `browser:check` + `visual-qa` network states.
- [ ] g7 retire the linguistic graph (`semantic-graph.json`, `src/graph/`, `tools/kb/graph.mjs`,
  `tools/graph-probe/`, its suites, census rows and mutants) once the old-check →
  new-check mapping sits in g7's contract (MAIN's ruling, no approval ask); `.claude/rules/graph.md` rewritten; the pre-overhaul graph rulings leave
  `Decisions`.
- [ ] r1 closing review → `.agent/review.md` rows, none open.
- [ ] d1 README; live-review click paths for n3 + g5 written before the prototypes leave;
  `git tag prototype-graph-overhaul` + `prototype-scope-guards` (at `dbf0bbe`, the last revision it
  runs on), `git rm -r` both;
  `Artifacts`, `Decisions` + `Tasks` current; `Phase` = the catalog PROTOTYPE routed state (row
  below) over the suspended MAINTAIN scope.
- [ ] owed (user): live review of the new concept network once g5 lands (replaces the sync-u2
  annotations and n1 colour reviews of the old graph, user ruling) and of the n30 answer surfaces
  once n3 lands.
- [ ] catalog — the next phase, PROTOTYPE (user ruling): the prepared questions redesigned around
  the full guideline.
  - Request (user, verbatim, selected answers): "Redesign around the full guideline — Rebuild the
    prepared-question list from the full knowledge base's topics, with its own review round." Then
    "Next, as its own prototype — This session finishes the graph overhaul and the scope and
    superseded-statement work. At its close, the redesign becomes the next phase: a prototype of
    the new question list and answer form that you review, then its build."
  - Known at routing: `parseAdviceSentence` parses 1,477 of 1,813 sentences on parse alone (no
    `checkActions`, premises or gates); an antecedent comparison refuses the build today; depth
    cap 4 and the proof budget are measured on 58 sentences only.
- Queue → `.agent/deferred.md`: each row carries its acceptance check, plus the accepted-open review ids, whose checks stay in `.agent/archive/review-expedited.md`.

## Phase

IMPLEMENT — the graph overhaul, with scope exclusions and superseded statements (n30) rejoined
> I actually would like to completely overhaul the graphs in general.
> What is wrong with the graph today: Looks generic, Unclear purpose, "Also potentially wrong
> model, I'm not sure."
> What the overhauled graph mainly lets a reader do: Trace an answer, Explore the KB, See
> guideline shape, Explain one rule
> How far the overhaul may go: Everything open
> Against n30: Close n30, then graph; at the n30 IMPLEMENT paste: Route to graph PROTOTYPE now
Suspended: MAINTAIN — the whole product, free-text intake and answer-panel annotations folded in

