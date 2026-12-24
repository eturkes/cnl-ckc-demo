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

## Decisions

Stack, gate + area law → `.claude/rules/`; detail + history → `.agent/archive/`.

**User** (outranks MAIN):

- **Answer path = real inference.** Each question compiles its clinical context into explicit
  premises and derives through the `guideline_*` clauses; `guideline_operator(actual,C,should)`
  failing on the bare KB is CORRECT. Domain law → `.claude/rules/proof.md`.
- **Polarity rides the reading.** Negation + modality ride a line's own reading; no line reads as a claim its source denies.
- **The accepted surfaces stay accepted**: answer panel, ladder, combobox, theme, type, copy layout; a change forcing a visual
  difference there stops and asks.
- **The expedited surfaces get redeveloped in place.** The reviewed spine + the shipped
  Japanese interface stay.
- **Demo tier = no formal verification.** The demo serves no clinical purpose and `cnl-ckc`
  carries the clinical-grade rigor, so `cnl-ckc`'s formal-verification tier stays out. Every
  other clause of `CLAUDE.md` `Engineering` + `Session flow` and of `.agent/law/` binds the whole
  repo — verification integrity off the answer path too, the assurance tiers, and the IMPLEMENT +
  MAINTAIN teammate dispatch. This retires the integrity waiver; every check it excused sits beside
  its firing record in `.agent/contracts/mnt5-inventory.md`. Binding → `.claude/rules/stack.md`.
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
- **Judgment review reads the shipped surface, never a commit range.** Its lenses read the working
  tree at close — `src/`, `tools/`, the gate, the contracts — so a defect is caught wherever it
  ships and superseded code is never re-read.
- **Accepted-open stays open.** Re-ruled against the verification-integrity clause the retired
  waiver excused, all fifteen ids — A1 A3 A4 A5 A6 A8 A9+ A10+ A11+ · S7 · C1 C4u1 C4u4 C4u5
  C6 — stay accepted-open, the closes proposed for C1, A11+ and C6 included; none becomes a queue
  row. Facts per id → `.agent/contracts/mnt5-inventory.md` `## Accepted-open re-ruling`.
- **A re-vendored bag moves its figures, never its rulings.** Every corpus-derived figure in the
  rules, `Decisions` and the pinned checks is re-derived from the new bag and re-pinned, each
  check's red on the new bag recorded in the commit body; check logic stays as it is unless the
  user approves an edit. The edits two re-pins carried → `.agent/contracts/rel-u1.md` + the archive
  file the pin-edit ruling names.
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
  byte-identical.
- **An answer derives each of its sentences exactly once.** One per-sentence document derivation
  serves the answer and its marks alike, so a duplicated clause never stands in for a missing
  sentence.
- **A pin edit that a unit forces needs no approval ask** (user: "In the future, you don't have to
  ask me about such kind of approvals"). MAIN rules each such edit — a declared-member pin, an
  allowlist entry, a re-pinned figure or digest, an old-check → new-check mapping — under the
  evidence bar that already binds: the edit named in its unit's contract and commit body with the
  original check's firing, its entry in this section until the phase closes, its line in the
  session's final message. Direction, taste and `Intent` questions still go to the user. The edits
  made so far, each with its original firing → `.agent/archive/graph-overhaul-implement.md`.
- **The missing-annotations notice says the annotations could not be shown** — never that the
  knowledge base returned none — and that no statement shows annotations from the documents
  concerned, because `missing` also counts marks that returned unusable, and a statement shared
  with another document keeps that document's annotations.
- **A qualifier reads `Qualifier: <words>`, first in the row.** One label serves every class;
  upstream's class names (`manner`, `usuality`, `focus`) and function glosses never show.
- **The concept fills pass palette safety in the gate.** `pnpm palette:check` holds every pair apart in both themes — OKLab
  ΔE×100 of at least 15 plain, 8 under Machado protan + deutan. Law → `.claude/rules/ui.md`.
- **A grade shows once per run of statements from one source document.** The first statement
  of each document's run carries the grade; the statements after it that draw on the same
  documents leave it out. Qualifiers, preferences and time bounds stay on every statement.
- **A comparison built-in derives and shows in the ladder.** `guideline_satisfies/4,6` derives as a
  line-free `builtin(G)` leaf, and the ladder lists each distinct comparison after the goals proved
  absent; no current catalog proof holds one. Its live review runs on `review.html`, which
  `pnpm dev` serves and the build leaves out (user ruling).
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
- **Two cases carry a 30 s timeout**, each an approved edit on a red measured from a quiet host
  against vitest's 5000 ms default — CPU speed, not load, so the load-envelope ruling stands
  (`.claude/rules/gate.md`); every assertion stays. `tests/network-fields.test.ts`
  F10 and `tests/clinical-answer-live.test.ts` A2/A3: 9066–10268 ms and 5184–7898 ms inside the
  full suite on the third machine's i7-6820HQ, from a 1-min load of 2.3–2.4 that one resident
  CPU-bound thread holds there; alone they take 3.5 s and 2.7 s. Host-bound figures read per host:
  n16's re-open bound is 45 s on the first machine, 110 s on the second.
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
- **The graph serves four jobs**: trace an answer back to its source, explore the knowledge base, see the guideline's shape at a
  glance, and explain one rule's logic. The linguistic graph it replaced left at g7 (`.agent/contracts/g7.md`).
- **The graph is a clinical concept network**, tailored to help a reader understand clinical
  relationships, never how `cnl-ckc` handles linguistics (user):
  - **Node = a clinical concept**, one per KB term across the guideline, in the KB's own words with
    the hyphens dropped: the patient's situation (`acute pain`) and the thing acted on (`opioid
    therapy`). Bare `patient`, `benefit` and `risk` never stand as nodes; they ride their
    relationship as attached advice.
  - **Line = one clinical relationship a rule states**: situation —modal + verb→ what is acted on,
    the rest of the condition on the line, every rule stating it listed on selection: `acute pain`
    —should not consider, when the benefit does not outweigh the risk→ `opioid therapy` (rec 1 S5).
    A rule whose condition names several concepts draws a line from each — the patient situations,
    then the treatment in course (what the condition starts, continues, prescribes or gives) — every
    line marked as that one rule and none implying a relationship of its own.
  - **Scope = the whole KB**, all 492 documents from the start: recommendations, implementation
    notes and supporting text. Each line's style and panel name its document kind, so an
    implementation detail never reads as a graded recommendation; chips hide a kind.
  - **No grouping that the KB does not state**, the disclosed hand-made colour codebook aside.
  - **Example lists sit beside their rule**: a sentence that only lists examples (rec 5 S9–S10, the
    warning signs of overdose) draws no node and no line; its list shows beside that sentence — in
    the rule view, the trace and a search for one of its terms — and never attaches to a concept the
    sentence does not name.
  - **The page opens on one pain type's direct relationships** and steps out to the full network,
    where acute, subacute and chronic pain hold one row across the top and every other concept sits
    below it. One colouring, no switch.

**User (IMPLEMENT orientation, graph overhaul + n30):** detail, counts and the readers' and
consultants' tables → `.agent/contracts/gi-orientation.md`.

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
- **The full network fits the screen and reveals labels on zoom**.
  Labels keep one size on screen; at fit, the labels that fit without overlap show, the most
  connected first; zooming in reveals more; a selected concept, its neighbours and a traced
  answer always show theirs. No label is cut short.
- **Scope exclusions and superseded statements: marks + a boundaries view**.
  A superseded line shows struck through, with the superseding law and its date; each
  recommendation line's panel says the scope exclusions apply; a boundaries view draws the
  conditions, each joined to the KB's own `recommendation` concept by a `recommendations do not
  apply` line.
- **A chat reply with a KB part shows the exclusion line**, read by the same live query as the
  prepared answers; a reply with Web or Model parts alone shows none.
- **The prepared questions get redesigned around the full guideline, as the next phase**: a
  PROTOTYPE of the question list and answer form once this IMPLEMENT closes (request verbatim in
  `Tasks`).
- **Focus views run the force layout on their own concepts** (user, g4): a focus view — a pain type
  and its direct relationships, a selected concept and its neighbours, a traced answer, one rule —
  lays out its own concepts with the force layout, packed close, concepts that start a
  relationship above the concepts they lead to; the full network keeps its one force layout. A
  concept's focus-view place differs from its map place, and the view moves into place. Concept
  and rule views are laid out at build time; a traced answer's view in the page once its proof
  finishes. Chosen over rows and over keeping map
  positions on measured first screens (`.agent/contracts/g4.md`).
- **A clause names its `% S` block** (user, g2r): `parseClauseSites` takes a clause's sentence from
  its block and checks every head id (same document, no later sentence, only a referent naming an
  earlier one), as README-dist `Proof traces` reads it — an approved T9 declared edit of the frozen
  `tools/kb/provenance.mjs`. Accepted cost: a clause filed under a later block whose ids all name
  earlier sentences is no longer caught.
- **The network's geometry draws with WebGL; its labels draw on a separate Canvas 2D layer above it**
  (user). Every label looks exactly as the Canvas 2D painter draws it ("the more correct and visually
  appealing option, even at the cost of more work now"). Production takes the most performant option
  "even if we can't test it conclusively": budget verdicts carry the declared assumption that one
  callback's two canvas updates co-present, beside the per-run premises the instrument enforces.
  Per-element vector paths left the full-network pan at 33 % missed frames; curves as straight pieces
  showed corners on wide fans; straight lines drop the fans (`.agent/contracts/g4.md` `### Results`).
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
- **Layout and label sizes compute at build time with Cytoscape's fcose; the network draws with its
  own renderer.** A seeded fcose layout exits cleanly once `cy.destroy()` stops its animation timer
  and writes byte-identical output twice; HarfBuzz boxes over the decompressed shipped font hold every
  drawn label. Screen-fixed sizes make every zoom step resize every drawn element: through Cytoscape's
  style system that took 139–683 ms of main-thread time a step (1×–4× CPU) against 0.8–4.9 ms for
  direct drawing, so `src/network/canvas.ts` draws dots, lines and labels itself, and the page loads
  Cytoscape only for a trace's view. Whether the renderer meets the phone budgets is g4c's to measure;
  a miss reopens the choice — diagnosis first, then sigma.js the named rival. The maximum zoom is 1:
  every label reveals by then.
- **The evaluation date is run context**: the engine API freezes a validated date per call; a trusted
  wrapper `clinical_run(Ctx, Goal)` sets a global with `setup_call_cleanup` and restores the prior
  value on every surviving exit; a fresh engine starts at `none`; one static
  `guideline_evaluation_date/1` clause reads it natively and a dedicated interpreter arm reads it for
  proofs, which carry one run record; the proof cache keys on it; a second request while one is open
  is refused by name before parsing. An undated proof stays the same proof up to variable renaming —
  the image itself renames rec05's 19 existential variables between derivations, so byte equality
  cannot be its test.
- **Seven concept fills: the six round-4 classes plus `care`** (g3). The coded codebook puts
  `care` first at 275 of 1,334 concepts and `substance` at 22; seven anchored hues + one shared
  grey pass `palette:check` (eight would place two hues beside opioid and condition), so the user's
  six keep their hue and the largest class gains green, leaving 307 concepts (23%) on the grey.
  The fills come from a search under the gate's bounds near the prototype's colours; the choice is
  a `FILLED` list + tokens, open to change at g5's live review.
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
and every collection failure, which earns none, in `.agent/contracts/mnt5-stryker.md`. **Rendered output is graded in a real
browser alone** (`pnpm network:check`, `layout:check`, `webgl:check`), because a model-side assertion and a mocked DOM
suite both survive a renderer that shows the wrong label. A model-written goal can trap the WASM runtime: a 32-step `atom_concat`
chain aborts it under a 64 MB stack, because atoms sit outside `stack_limit` — so the read-only
guard excludes every atom builder (`chat-c1.md`), and a trap that gets through retires the
worker before its caller resumes (`chat-c2.md`).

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
- [ ] g4c `kernel` phone interaction budgets B1–B4 (`pnpm layout:budget`, scientist-2's protocols in
  `.scratch/agents/scientist-2.md` + r3 M5/M6, harness + B4 appraised before the runs): cold open,
  pan/zoom, selection-to-paint and a trace's focus layout timed on the full asset at 4× CPU in a
  pinned Chromium with VERIFIED hardware raster, on the closed-lid MacBook Air M3 through ANGLE Metal (user 12-18;
  never chromiumfish, whose `--use-angle=swiftshader` rasters on the CPU), presented-frame endpoints; first the paired,
  feature-matched replay of the shipped renderer (g4d's unstyled WebGL route) against the Cytoscape adapter it replaced (the
  adapter's bytes from `wip/g4b-cytoscape-arm` `9819f7c`, formatted into
  `tools/layout-budget/cytoscape-arm.ts`); batches run
  only on BM host admission, else `inconclusive`; a miss reopens the renderer; before g5.
- [ ] RESUME: finish line = the IMPLEMENT body's `Met when`, body verbatim in `.scratch/body.md`, its `Session flow` IMPLEMENT orientation + `Engineering` keys → `.agent/law/late.md` (resume body: "Continue the
  open `Tasks` units in order … until the finish line holds"). Host = the i7-6820HQ, the project moving to the i7-8650U machine at this pause (user, 12-24) → first session there: `.scratch/move-checklist.md`; the gitignored `CLAUDE.local.md` first. `pnpm ci:gate <unit>` decides a unit.
  - Order (MAIN): every edit to `src/network/`, `src/app.css` or `tools/layout-budget*` lands before the ONE Mac session, because each moves lane (d)'s rendering closure
    (`tools/layout-budget/closure.mjs`): the Mac session → the closing commit. Until it, the panel's development runs carry the risk.
  - The Mac session: k3st's qualification of record (`--fidelity --jobs <n>` on `canvas`, `glref`, `glsheet`, `glmsaa`, `styles2d`), the styled production C0
    (`--arm webgl`, `.agent/contracts/g4d-closure.json` written from it), styled U7 (`pnpm network:step`, ≤ 4 ms median rebuild), then B1–B4 of record after a fresh
    `--calibrate` (g4d step 7 = g4c). It waits on the user: they took the Mac back on 12-24 00:15 EST ("I'm going to do some work with the MacBook"), glsheet's
    stage A stopped at 5 of 6 cells clean (`.scratch/g4d/mac-final-stopped/`, never of record) → no run there until they say it is free. Stage A =
    `.scratch/g4d/mac-final-a.sh` (resumes after a stop: k3st Part 8), stage B = `mac-final-b.sh`; keep its clone, `~/.cache/c2m` and Playwright's Chrome for Testing;
    wrapper + bundle recipe `CLAUDE.local.md` `C2 host`.
  - A loaded host runs its lanes and campaigns on a runner (`.github/workflows/campaign.yml`, `.claude/rules/gate.md` `## CI`); `pnpm mutate 'inv layout:check'` 11/11 and `'g4b'` 4/4 killed there at `e3a5082`,
    k3st part (6)'s Stryker reports → `.scratch/campaign/k3st6*/`.
  - Records that stay: `.scratch/g4c/c2m/` (g8, m12, mac-logs), `.scratch/g4c/c2i/`, `.scratch/g4c/c2rec/`, `.scratch/g4c/s7/recal-*`, `.scratch/g4c/c2r/a3/`, `.scratch/g4d/`, the panel's detail sections
    (`.scratch/agents/scientist-18.md`, `consultant-{28,29,30}.md`). No worktree stands; every branch does. Every branch and tag of 12-23 is on `origin`; a branch made since (`wip/{rcu,u7,k3p,psa,dln,fpc}-red`) waits for the close's push go.
- [ ] k3st `kernel` K3's styled gold (g4d step 5, contract `.agent/contracts/k3st.md`, every consultant-32 + scientist-21 row
  ruled there): Y1–Y4 into `g4.md` `### Line styles`; the pure gold suite red first; the gold (float64, per-run fold
  membership, U3 slots); whole-scene views unmasked + the isolated roster's per-piece witnesses; positives `glref`/`glsheet`
  (own arc length), `styles2d` (explicit disks), `glmsaa`; the controls on their named cells; `layout:check`'s 2D Y1–Y4 on
  pixels + state; the qualification of record on the Mac.
  Parts 1–8 and the shipped adapter's arms landed; the mutation credit → `mnt5-stryker.md` `## k3st`, its rulings
  → `k3st-mutants.md`. Open: the qualification of record in the Mac session.
- [ ] g4d `kernel` WebGL geometry layer (user ruling; ruled 12-18, `.agent/contracts/g4d-ruling.md`: gl2 provisional, one
  adapter over a WebGL2 and a Canvas 2D geometry backend), in the ruling's order: (1) S6 step 1 on the Mac, a diagnosis; (2)
  grader unit: the production arm into `arms.mjs` + its unstyled fidelity roster; (3) part 1, unstyled: both backends + the
  lifecycle, `g4.md` `## Canvas adapter` amended, U1–U6, a `tester` blind lane, the SwiftShader smoke, `layout:check` on the
  forced 2D backend, the requalification + the production C0; (4) g4c's feature-matched pilot; (5) grader units: styled K3
  gold + its controls + `layout:check`'s 2D R1–R3, B3/B4's split if R5's move exceeds B3; (6) part 2: R1–R5
  (`g4d-ruling.md` `## Part 2 rows`) on both backends, styled U7, the capacity sentinel, `layout:check`'s Y1–Y4 green; (7) g4c's B1–B4 on the shipped
  styled path.
  - Steps 1–5 are done and step 6 landed (`d129d02` the product, `5c0d71b` the arms), b3s = B3 + B4's split (`.agent/contracts/b3s.md`)
    beside it; step 6's U7 and step 7 are the Mac session's.
  - Steps 4 and 7 run on the closed-lid Mac, as C2 did (user 12-18, `Decisions`): frame gaps and missed frames decide B2
    there, the touch delay reported (`b2r`); a failure reopens the renderer under the g4d ruling (diagnosis first, then sigma).
- [ ] r1 closing review → `.agent/review.md` rows, none open.
- [ ] d1 `docs` README; both prototypes retired under their tags; `Decisions` + ticked `Tasks` rows pruned to
  `.agent/archive/graph-overhaul-implement.md`. The closing commit, after the Mac session: the renderer rulings
  condensed to what the records decided, `.agent/review.md` without an open row, `Phase` = the catalog PROTOTYPE
  routed state (row below) over the suspended MAINTAIN scope, the RESUME row gone.
- [ ] owed (user): live review of the clinical network (`.claude/rules/ui.md` `User review` holds the click path,
  `.agent/contracts/g5.md` `## Look` its four look questions); it replaces the sync-u2 annotations and n1 colour reviews of
  the old graph (user ruling).
- [ ] owed (user): live review of the answer's evaluation date, exclusion line and superseded group (n3,
  `.claude/rules/ui.md` `User review` holds the click path).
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
