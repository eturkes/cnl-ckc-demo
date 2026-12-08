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
  other `CLAUDE.md` `Engineering` and `Session flow` clause binds the whole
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
  of the five node fills apart in both themes — OKLab ΔE×100 ≥ 15 plain, ≥ 8 under Machado protan +
  deutan — and the redesigned fills keep each kind's hue: green concepts, ochre actions, neutral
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
  Canvas 2D label layer, the layout asset and the reveal rule stay. It reopens MAIN's renderer ruling
  below under the IMPLEMENT orientation steps (unit g4d).
- **Production takes the most performant label path; tests may assume** (user, g4i, after
  scientist-5 G5–G7 found two visible canvases unprovable as co-presented): "For production, choose
  the most performant option, even if we can't test it conclusively (having some assumptions is OK).
  For testing, you can do whatever." ⇒ two visible canvases (no per-frame label-sheet copy) unless
  g4d's spikes measure the one-surface variant faster; budget verdicts carry the declared assumption
  that one callback's two canvas updates co-present, beside the per-run premises g4i enforces.
- **Labels stay a separate Canvas 2D layer above the WebGL geometry** (user, g4i: "the more correct
  and visually appealing option, even at the cost of more work now"): every label drawn exactly as
  today; g4i's instrument proves that both layers of one camera revision show in one presented frame,
  rather than folding labels into the WebGL frame as sprites (a sub-pixel shift per label).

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
  choice, sigma.js the named rival. The maximum zoom is 1: every label reveals by then.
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
  unmerged after g4b: 21 (A4–A6, A8, A9.2); A8's canvas mock returns `show` + `destroy` alone, so a g5
  page calling g4b's `zoomTo` or `camera` needs it widened — a grader change in its own unit. Orientation evidence (spikes, MeSH sample, g2 review, loop count,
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
  pinned Chromium with VERIFIED Intel hardware raster (`tools/browser.mjs`'s chromiumfish forces
  `--use-angle=swiftshader`: chrome://gpu names SwiftShader, so its frames raster on the CPU),
  presented-frame endpoints; first the paired,
  feature-matched replay of the Canvas renderer against the Cytoscape adapter it replaced (the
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
- [ ] RESUME: finish line in force = the IMPLEMENT body's `Met when`, body verbatim in
  `.scratch/body.md`. Machine = the i7-6820HQ openSUSE host; its gitignored `CLAUDE.local.md` = the
  first read there (toolchain, agents, display, load, timings, recipes). `pnpm ci:gate <unit>` decides
  a unit (a local full gate can flake there near vitest's 5 s default). Timed + fidelity runs =
  `.scratch/g4c/quiet-run.sh <cmd>` (private X server `:7` on the Intel panel, resident CPU-bound
  services frozen per run; it refuses while the NVIDIA driver is loaded). Done earlier: kbc `00a7f8e`,
  n3 `984a7bb` + `3c39f11`, g4i `2a307f7`.
  IN FLIGHT: g4h on holding branch `wip/g4h-harness` (the primary tree is checked out on it; main does not
  hold it): K1 `bc19313` + `5c43611`, K5 `0967553`, K3a `053eb98`, K3b `e25033f`, the pause snapshot
  `477bf84`, then the 12-07 rulings snapshot `dc63fab` (scientist-7 S2 + S4 adopted, S3a = R6's legal fans
  `legalFans`, whole scenes reworked: 13 views, tie-aware pinning, scene controls; red witness F11 `7e31be9`;
  check + lint clean), then F13/F14 `4195e0c` (the gold against the blind lane's R6; red `b7a1cc8`) and
  the scene-grader repairs `46a030a` (per-slab clipping, fan slots by solid evidence, region grids; red
  `6d53a29`; budget suites 157/157), the fan reading `8fe7ef3` (a mixed pair read under the standing
  fan its capture fits best; red F18 `6123148`) and K3c, the label checks, `80a2b1a` (reds `a92be4a` +
  `8dfcddd`; budget suites 162/162). Dev runs on `:7` (375, both themes): canvas — every scene control
  fires, A/A exact, the fan views miss up to 2,150 solid px where same-paint strokes cross at shallow angles
  (a Canvas 2D deviation from the ideal, a measured row); `glref`, the independent GL rasterizer with the
  shipped label painter on its own layer — 13/13 scene views pass, geometry read without label exemption,
  label sheet + calls equal, composite equal to the native overlay, 3/3 label controls refused by name.
  Found + fixed: the page's own `getImageData` moved the reference canvas from GPU to CPU raster at its
  second read ⇒ the Canvas primitive + fan rows and scientist-7 S1's thin-curve finding get measured again
  at qualification. K3d gesture states `7456503` (reds `59b4564`, `dc34f3c`: real touch drags + pinches,
  the camera predicted from the page's delivered pointer log, held + settled captures, resize, view change;
  13 more views) and K3e GL-only controls `1fe0bbe` (red `b6f17fe`: the submission inventory, a head lost on
  the GPU, a stray framebuffer) are built and ran live at 375 light on both arms, every new control refused
  by name. The response frame `4e1f1c1` (red `a5c162b`: the frame drawn at the last pointer move must be the
  frame captured; the block pan to its last reading) ran live at 375 light on both arms: 0 px between response
  and capture on every gesture view, its three controls refused by name. K4's C2 block runner (red `635789f`:
  `pnpm layout:budget --c2 a,b[,c] --arm a`, `tools/layout-budget/c2.mjs`) is built and suite-green; its live
  development run ran (below). Plan, rulings, numbers +
  next steps: `.scratch/g4c/g4h-plan.md` `SESSION 12-07`, `part 2`–`part 12` (read first: parts 9–12 = the
  state). The 12-07 session
  runs under the `fable` launcher: teammates = one Haiku lane, no advisor ⇒ each fresh-context pass project
  law fixes (scientist, consultant, reviewer, tester, navigator, advisor) = MAIN's own pass, the independent
  one owed to a `claude` session and named in the final message. Spike branches, ungraded, never rerun by
  MAIN (their K2 tables = leads): `wt/builder-42` `73203c0` (own WebGL2 arm `gl2`, report
  `.scratch/agents/builder-42.md`), `wt/builder-43` `4ff4c3c` (sigma.js arm `sigma`, adds sigma + graphology
  to the lockfile; `.scratch/agents/builder-43.md`).
  Qualification run 1 (12-07, tree `4da4646`) found three defects of the checker's own views and controls
  (fixed after red `5a7fedd`: a miss within any head's reach is named `heads`; a view states its slab
  requirement); on the fix tree the Canvas cut at 1152 × 660 fires `no-head` 4/4 and `wrong-tangent` 1/1,
  and the `glref` scene cuts pass (1152 both themes, 320 dark). Since then: F30 + F31 `dba3ea5` (slab
  readings at oblique angles and on the axes: base-green, Stryker credit owed); C2's first live development
  runs — the run record lacked the arms it compares (red `cc5cc8e` K1.7, fix `36590cf`), the C2 control
  fires (clean − busy −14.65 pp over 4 blocks), and the Cytoscape adapter is refused as a second arm
  (`zoom changed in a pan`) ⇒ the 30-block loop's first live run = g4d's start, with a pan-capable second
  arm, before any spike grades; the runner's self-review — a candidate's C0 verdict never decided the exit
  (red `229c46b` K1.8, fix `93a5d3f`).
  The self-review of the remaining checker modules found no defect and merged three near-duplicate blocks
  (`cc199f3`), so the qualification restarted on that tree. Both spike arms are ported onto this harness on
  the holding branch `wip/g4d-spikes` `275ac46` (worktree `.scratch/worktrees/g4d-spikes`; `gl2` + `sigma`
  in the registry, sigma + graphology in its lockfile; lint, check and the registry suites clean; ungraded).
  Side units while the display is busy (out of `Tasks` order, each lands after g4h): n5 is BUILT on holding
  branch `wip/n5-corpus-marks` `2d81712` (worktree `.scratch/worktrees/n5`, a sparse checkout without the
  instruction files; contract `.agent/contracts/n5.md`; red witness `8a9dabb`; suites, `visual-qa` and the
  copy checks green there; what is left + the landing checklist: `.scratch/n5/plan.md`); n4 is BUILT on
  `wip/n4-chat` `89c8d39`, stacked on n5 in the same worktree (contract `.agent/contracts/n4.md`; red witness
  `72efa1c`; its suites, `visual-qa`, the copy checks and a real-browser run green there; what is left + the
  landing checklist: `.scratch/n4/plan.md` `STATE 12-07 13:45`). The user approved their three pin
  edits (12-07, each to enter `Decisions` as an approved edit with its unit's landing): the controller
  members `supersessions` (n5) and `scope` (n4), and the read-only allowlist entry
  `clinical_record_text/3` (n4: 31 → 32 entry points). g5's renderer-independent part 1
  is IN FLIGHT on `wip/g5-page`, stacked on n4 in the same worktree: the page model (`9d31d47`,
  red witness `89ae332`) and the component (`62a79e5`, red witness `a979a19`) are built there, and the
  page ran in a real browser (16 states, three widths and a tablet, both themes, both locales; tip `13f8101`,
  its five later red witnesses in `.agent/contracts/g5.md`: a crash on a sentence with several example
  lists, rule sentences in relation items, the drawing beside its text on a wide screen); left: visual-qa
  states, Stryker credit, facts in `.scratch/g5/plan.md`, its last `STATE` section; part 2 (line styles, highlight, the rendered campaign) waits for g4d's ruling.
  The qualification of record PASSED (12-07 12:25–14:02, tree `cc199f3`: `--arm canvas` rc 0, `--arm glref`
  rc 0, six cells 60/60, 204 control lines complete) and sits in `.agent/contracts/g4d.md` with K4's
  development facts and `## Red witnesses (g4h)` (`9da2a7c`); it holds while `tools/layout-budget.mjs` +
  `tools/layout-budget/` equal `cc199f3`'s. The first C2 development run with two panning arms
  (`--c2 canvas,gl2 --n 2 --no-admission` from the spikes worktree, log `.scratch/g4c/g4d/c2dev-gl2.log`)
  ran clean: control fired, both arms passed the endpoint preflight, 2/2 blocks, `inconclusive` by design
  (lead: missed slots canvas 54 %, gl2 0.4 %). The spikes' C0 runs follow on `:7` (log
  `.scratch/g4c/g4d/c0.log`, leads until g4h closes on the same harness bytes): gl2 read `fail` in all six
  cells (54, 54, 46, 46, 38, 38 of 60 cases), sigma `pass` in all six (60 of 60 each). Every gl2
  failure = 1–11 faint solid pixels beside a head: its head fragment takes the minimum of three half-plane
  coverages, which inks past each corner (`.scratch/g4c/g4h-plan.md` part 14); gl2 as built keeps that reading,
  and revision 2 (`wip/g4d-spikes` `380767a`, the Euclidean distance to the triangle; unrun) goes through the
  same check at g4d before the timed C2. g4h's closing commit body is drafted (`.scratch/g4c/g4h-commit.txt`);
  `.scratch/g4c/stryker-chain.sh` runs stages 2 + 3 by itself once stage 1 ends (`stryker-chain.log`).
  The staged mutation run is void for its 760 timeouts: `STRYKER_TESTNAME` switches off Stryker's per-mutant
  case filter (side unit skf: `wip/skf-stryker-filter` `566b8c1`, red `c16f8af`, lands after g4h); the campaign
  runs again by source region over the whole suite (`.scratch/g4c/stryker-regions.mjs`, log
  `stryker-regions.log`, reports `.scratch/g4c/reg/`). gl2 revision 2 passes C0 at 320 and 1152 and fails 7 of
  60 views at 375 by one blended pixel each; revision 3 (`90669a2`, coverage union) is under C0. State, numbers
  and the steps after the campaign: `.scratch/g4c/g4h-plan.md` part 15.
  STATE 12-07 20:10: the region campaign ended (19 reports; with the three chunks whose dry run failed under
  instrumentation, credited by narrowed runs on the final tree, every one of stage 1's 1,767 mutants is read).
  Its triage added cases F43–F49 and two rows of the select suite on `wip/g4h-png-tests` (tip `808bfe0`) and
  found a second fail-open: a solid pixel whose index held no colour read as matching (red F43 `c948820`, fix
  `eca291d`). On the corrected gold both spikes pass the full C0 as leads (gl2 revision 3 and sigma: six cells,
  60 of 60 each). The qualification runs since 19:55 from that worktree at `79e863b` (log
  `.scratch/g4c/qual3.log`): it is the one of record while `tools/layout-budget.mjs` + `tools/layout-budget/`
  stay as they are there. State, numbers and the list below in full: `.scratch/g4c/g4h-plan.md` part 17.
  Next action: the curve-slab credit run's reading (`.scratch/g4c/stryker-cs2.json`), the mass case F50 and its
  credit run, the readings of the kills by timeout; then the cherry-pick of that branch's case and fix commits
  onto `wip/g4h-harness` (never the two skf commits), `mnt5-stryker.md` `## g4h` from
  `.scratch/g4c/g4h-triage.md`, review GI-4, `g4d.md` (red witnesses F37 + F43, the base-green list, the new
  qualification), the spikes' C0 + timed C2 of record on the final harness; g4h's close
  (claims seed, `waves.md`, cleanup, squash to main, `pnpm ci:gate g4h`, tick).
  Then g4d: grade the spikes (K2 + K3 C0 + K4
  C2 + K5), ≥ 3 `consultant`s + the advisor → `Decisions`, g4d's unit, g4c's pilot + campaign; then g5,
  n4, n5, g6, g7, r1, d1. Owed by the user: the
  evidence-branch push go at d1 (`wt/tester-7`, `wt/tester-8`, `wt/builder-40`, `wt/builder-41`,
  `worktree-agent-abb05350c55c78cb3`, `worktree-agent-a26314cd562a23f56`, `wt/tester-14`,
  `wip/g4c-harness`, `wip/g4b-cytoscape-arm`, `wip/g4c-probe`, `wip/g4c-spike`, `wip/kbc-red`,
  `wip/n3-red`, `wip/g4i-red`, `wip/g4d-appraisal`, `wt/builder-42`, `wt/builder-43`). No teammate runs.
- [ ] g4h `kernel` spike-check harness (`.agent/contracts/g4d.md` K1–K5, `g4d-appraisal.md` rows = the full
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
- [ ] skf gate defect: `STRYKER_TESTNAME` switches off Stryker's per-mutant case filter — the config's
  `testNamePattern` outranks the pattern Stryker's runner sets per mutant, so every mutant runs every
  selected case against a timeout sized for its covering cases (g4h's staged run: 760 false timeouts, 17
  survivors hidden among them). Fix built on `wip/skf-stryker-filter` `566b8c1` (red `c16f8af`): the
  narrowing moves to a setup file that skips the cases left out. Accept: `tests/stryker-config.test.ts` SK1
  (seen red) + SK2, its inventory row, the `pnpm stryker` rule text; lands right after g4h. `pnpm ci:gate skf`.
- [ ] g4d `kernel` WebGL geometry layer (user ruling): orientation first — a `researcher` per candidate
  (an own WebGL2 layer, sigma.js), the budget check for spikes (each spike implements the adapter
  `src/network/canvas.ts` exports, timed through the harness's canvas arm) with a `scientist` on the
  two-canvas presented endpoint and on what replaces `layout:check`'s Canvas 2D call observation; the
  spike check carries scientist-4's C0 fidelity cameras, the GL-primitive + final-pixel oracle and the
  C2 tie rule, declared before the first spike grades (`.agent/contracts/g4i.md`); a
  check-graded spike per finalist (builder teammates), ≥ 3 `consultant`s + the advisor on the
  ruling → `Decisions`; then the unit: contract `g4.md` `## Canvas adapter` amended, a blind
  rendered lane, geometry in WebGL, labels in Canvas 2D; before g4c's campaign.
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
    resize's refit, `destroy()`.
- [ ] n4 chat: the guide lands the `high` queue row (`The chat guide names guideline_document/4's
  digests as prose`) and the prototype's draft; supersession facts as KB parts; each turn keeps its
  captured date; the exclusion line under a reply with a KB part.
- [ ] n5 corpus browser: superseded marks from the live records, independent of the date.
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
