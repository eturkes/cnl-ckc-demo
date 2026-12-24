# Check inventory — firing records (mnt5)

Every check this repo runs, each beside the record of it refusing a planted wrong input:
`.agent/law/late.md` `Engineering` verification integrity binds the whole repo
(`.claude/rules/stack.md` `Demo tier`), and a check that cannot fail and a clean tree emit the same
green. `tests/inventory.test.ts` grades this file in the gate: one row per `pnpm gate` step, per
out-of-chain lane in `.claude/rules/lanes.md`, and per `tests/*.test.ts`, each record resolving.

Path: a suite is `answer` IFF `tools/binding-check.mjs` `REQUIRED` names it (the answer-path roll
call), else `off`. Gate steps and lanes carry no path.

Record kinds — `anchor` holds what the kind resolves:

| kind | anchor | resolves when |
|---|---|---|
| `mutate` | a `tools/mutants.mjs` label | the label exists and, for a suite, its vitest check runs that suite; `pnpm mutate '<label>'` reruns the firing |
| `commit` | `<sha> <verbatim text of its body>` | the body records this check red on a present-but-wrong implementation or input; form graded, text rematched at harvest |
| `text` | `<path> <verbatim text>` | the file holds the text, which must not be empty: a firing-input row the check runs on every run, or a recorded firing |
| `queue` | a `.agent/deferred.md` row title | the row is live and carries the acceptance check that gives this check a firing |
| `none` | the reason | a lane that grades nothing — it reports; never a suite or a gate step |

A `commit` record never counts a collection failure, an import error or a missing fixture: the
red must come from a case of the named check failing on behaviour. The full bar for a suite's
record is `.claude/rules/firing.md`.

## Gate steps

| check | firing | record | anchor |
|---|---|---|---|
| `audit:check` | a live advisory against the locked tree | commit | `24bbb5d `pnpm gate` rc 1 at audit:check` |
| `secret:check` | a token-shaped literal; `TREE_TARGETS` emptied | text | `.claude/rules/firing.md a token-shaped literal planted in a temp dir; the `TREE_TARGETS` list emptied` |
| `kb:build` | one digit changed in the bag sidecar | text | `.claude/rules/firing.md one digit changed in the bag `.sha256` sidecar` |
| `kb:asset-check` | seven planted forbidden-reach inputs | text | `.claude/rules/firing.md seven planted `src/zz-forbidden-reach-control.ts` inputs` |
| `kb:export-check` | one declared query dropped from the bag | text | `.claude/rules/firing.md one declared query dropped from the verified bag` |
| `engine:check` | one perturbed pinned surface per predicate | text | `.claude/rules/firing.md one perturbed pinned surface per predicate` |
| `copy:check` | a banned word in a double-quoted value, and fourteen more | text | `.claude/rules/firing.md the same value rewritten as a double-quoted sentence holding a banned word` |
| `contrast:check` | `--text` collapsed onto `--surface` | text | `.claude/rules/firing.md `--text` collapsed onto `--surface`` |
| `palette:check` | a fill collapsed onto another; a pair only colour-blind readers confuse; `CLASS_FILLS` emptied | text | `.claude/rules/firing.md a pink/cyan pair only colour-blind readers confuse` |
| `presentation:check` | one `@font-face` renamed out of `app.css`, and five more | text | `.claude/rules/firing.md one `@font-face` renamed out of `app.css`` |
| `claims:check` | the claim set re-derived from one rules file, and five more | text | `.claude/rules/firing.md the claim set re-derived from ONE rules file, contracts dropped` |
| `spec:check` | an open unit as a plain bullet, a ticked row without its SHA | text | `.claude/rules/firing.md the first open unit written as a plain bullet, then with a star bullet` |
| `spec:lint` | a backticked-SHA row planted before the pointer; `## Tasks` as H1 | text | `.claude/rules/firing.md a ticked row planted before the pointer with its SHA in backticks` |
| `shell:check` | `.agent/spec-lint` without its SC2016 directive; the script set emptied | text | `.claude/rules/firing.md a copy of `.agent/spec-lint` with its `# shellcheck disable=SC2016` line removed` |
| `format:check` | a source line the formatter rewrites | mutate | `inv format:check: a source line the formatter would rewrite` |
| `lint` | catalog text through an `{@html}` sink | mutate | `inv lint: a component renders catalog text through an {@html} sink` |
| `check` | the app mounted on a number | mutate | `inv check: the app mounts on a number instead of its target element` |
| `binding:check` | a required case no suite defines, and five more | text | `.claude/rules/firing.md a required case no suite defines; a required suite the run never loaded` |
| `build` | the licence notice with its first section cut | text | `.claude/rules/firing.md the written `dist/licenses/third-party.txt` with its first package's section cut` |

## Lanes

| check | firing | record | anchor |
|---|---|---|---|
| `kb:reproduce` | one asset digest changed in the second manifest | text | `.claude/rules/firing.md one asset digest changed in the second manifest` |
| `kb:fetch` | `--verify`: a flipped byte in a copy of the vendored archive | text | `.claude/rules/firing.md a copy of the vendored archive with its last byte flipped` |
| `engine:probe` | a reset cycle without its reset | text | `.claude/rules/lanes.md Control: a cycle without its reset must be refused` |
| `test:browser` | the typeahead window shortened to 100 ms | mutate | `inv test:browser: the typeahead window shortened to 100 ms` |
| `smoke` | the build served without its hashed PVM, and four more | text | `.claude/rules/firing.md the same build served with its hashed `kb-*.pvm` removed` |
| `readme:check` | `## Run locally` renamed; the module count off by one | text | `.claude/rules/firing.md the real README with `## Run locally` renamed` |
| `browser:check` | the Japanese faces renamed, and six more | text | `.claude/rules/firing.md the same build served with its Japanese `woff2` files renamed` |
| `visual-qa` | a box planted wider than the viewport | text | `.claude/rules/lanes.md Control: a box planted wider than the viewport must read as overflow at each width` |
| `layout:check` | a strict reveal comparison, and ten more renderer or page defects; the style rows Y1–Y4 red on the unstyled product (`54015f4`'s `src/network`) by name, beside 28 planted defects on the restyled positive (`tools/layout-probe/restyle.ts`) each refused in the lane by its row | mutate | `inv layout:check: a label shows only past its reveal zoom` |
| `network:check` | part 1's page (`d129d02`'s `src/network` + `src/i18n`): chips, highlight, strike and a cancelled touch red by name; 18 plants a run | text | `.claude/rules/firing.md selection dropped, a cancelled pointer read as a tap` |
| `network:step` | 5 ms of busy work before every callback's first GL call (all eight rebuild readings), 17 ms after its last (the zoom callback alone), each witnessed in every frame, before each run | text | `.claude/rules/firing.md 5 ms of busy work before each callback's first GL call` |
| `webgl:check` | the pre-part-1 adapter (`5d2bc41`, no WebGL route); the part-1 adapter whose failure kept G's loss listeners (`9d0a5c2`) | commit | `d653ca3 Sole red L13 total-failure-auto: 2 active GL context listeners survive W4/W10` |
| `layout:budget` | each budget's control: a delayed asset, a busy draw, a busy or early-painting selection, a held layout | text | `.claude/rules/firing.md each budget's control before its real runs` |
| `mutate` | a mutant its check did not bind | commit | `0273a6a E03 came back GREEN` |
| `stryker` | — | none | `reports every mutant left alive; the credit it grants is recorded per unit, never graded` |
| `chat:live` | the bridge relaying a fake whose answer cites a query it never ran | text | `.claude/rules/firing.md `CHAT_LIVE_CONTROL=no-kb pnpm chat:live` runs Vite and the bridge in process and calls no model` |
| `chat:probe` | — | none | `reports and never grades: the model has no determinism control` |
| `binding:replay` | `pnpm binding:replay HEAD` | text | `.claude/rules/firing.md both differential arms go green, so the command exits 1` |
## Suites

| suite | path | firing | record | anchor |
|---|---|---|---|---|
| `tests/about-copy.dom.test.ts` | off | corpus count written into copy | mutate | `E03 corpus count written back into copy` |
| `tests/acceptance-gi-context.test.ts` | off | the run context API absent: every dated read, refusal and restore | text | `.agent/contracts/n1.md 32/32 RED at base `7caec35`` |
| `tests/acceptance-gi-network.dom.test.ts` | off | a page that renders a bare network element: no first view, chips, boundaries, scope note or codebook sentence (A8, A9.2); since a8w, a page whose drawing never loads (the layout route refused) | commit | `8cf98d1 acceptance-gi-network 5 of 5` |
| `tests/acceptance-gi-network.test.ts` | off | a boundary condition drifting from the live scope read | mutate | `inv acceptance-gi-network: a boundary condition drifts from the live scope read` |
| `tests/acceptance-gi-records.test.ts` | off | the scope and superseded reads absent | text | `.agent/contracts/n2.md 16/16 RED at base` |
| `tests/acceptance-gi-surfaces.dom.test.ts` | off | the answer panel shows no scope-exclusion line and no superseded group (A4) | commit | `984a7bb Red: blind A4 (wt/tester-7 cd5e569, A4 merged alone` |
| `tests/answer-records.dom.test.ts` | off | the settled answer reads no records, or shows a failed read as none | commit | `984a7bb MAIN's wip/n3-red 42095fe 29 failed / 3 passed of 32` |
| `tests/axe-contrast.browser.test.ts` | off | the probe's pair made readable | mutate | `inv axe-contrast.browser: the probe's pair made readable` |
| `tests/axe-contrast.dom.test.ts` | off | the pin's own probe run in Chromium, which decides contrast | text | `tests/axe-contrast.browser.test.ts decides the unreadable pair a violation, where the jsdom pin no longer holds` |
| `tests/boot-phases.dom.test.ts` | off | first progress wrongly settles boot | commit | `d6714d7 all 5 dom cases RED` |
| `tests/boot-phases.test.ts` | off | unexpected progress ignored silently | mutate | `inv boot-phases: unexpected progress ignored silently` |
| `tests/boot-recovery.dom.test.ts` | off | retry reuses worker retaining failed image fetch | commit | `88af76b B4 retry red: cached-rejection retention` |
| `tests/census.test.ts` | off | latin-ext face duplicates latin font file | mutate | `inv census: latin-ext face duplicates latin file` |
| `tests/characterization-engine.test.ts` | off | a question answering with another question's marks goal | mutate | `inv characterization-engine: a question answers with another question's marks goal` |
| `tests/characterization-surfaces.dom.test.ts` | off | the recommendation passage altered | mutate | `inv characterization-surfaces: the recommendation passage altered` |
| `tests/chat-binding.test.ts` | answer | query card drops engine outcome | mutate | `inv chat-binding: query card drops engine outcome` |
| `tests/chat-client.test.ts` | off | malformed event line skipped instead of refusing turn | mutate | `inv chat-client: malformed event line skipped` |
| `tests/chat-controller.test.ts` | off | malformed answer earns model label | mutate | `inv chat-controller: malformed answer earns model label` |
| `tests/chat-engine.test.ts` | off | model goal drops readonly option | mutate | `inv chat-engine: model goal drops readonly option` |
| `tests/chat-events.test.ts` | off | answer missing text admitted | mutate | `inv chat-events: answer missing text admitted` |
| `tests/chat-panel.dom.test.ts` | off | source links accept every scheme | mutate | `inv chat-panel.dom: source links accept every scheme` |
| `tests/chat-provenance.test.ts` | off | extra segment fields admitted | mutate | `inv chat-provenance: extra segment fields admitted` |
| `tests/chat-queue.dom.test.ts` | off | model goal runs before boot | mutate | `inv chat-queue.dom: model goal runs before boot` |
| `tests/chat-records.test.ts` | off | the read-only guard refuses the record sentences, and the guide names digests as wording | commit | `72efa1c tests/chat-records.test.ts -> 7 failed, 1 passed of 8` |
| `tests/chat-result.test.ts` | off | refused goal reported as executed | mutate | `inv chat-result: refused goal reported as executed` |
| `tests/chat-scope.dom.test.ts` | off | the chat panel shows no turn date and no exclusion line | commit | `72efa1c tests/chat-scope.dom.test.ts -> 8 failed, 1 passed of 9` |
| `tests/chat-scope.test.ts` | off | a chat controller that never reads the scope, a controller member that never runs | commit | `72efa1c tests/chat-scope.test.ts -> 16 failed, 8 passed of 24` |
| `tests/chat-server-fake.test.ts` | off | the fake refusing a missing outputSchema without naming the contract | mutate | `inv chat-server-fake: the fake refuses a missing outputSchema without naming the contract` |
| `tests/chat-server.test.ts` | off | concurrent first turns use child before initialization | text | `.agent/contracts/chat-close.md (slow-initialize fake) red without the fix (`expected true to be false`` |
| `tests/chromiumfish-resolve.test.ts` | off | resolver scans one level below each global store version | mutate | `mv5 chromiumfish resolver scans one level` |
| `tests/ci-gate.test.ts` | off | `ci:gate` trusts the run record over a failed watch | mutate | `n20-close C2-1 ci:gate trusts the run record over a failed watch` |
| `tests/clinical-answer-live.test.ts` | answer | partial document answer admitted | mutate | `inv clinical-answer-live: partial document answer admitted` |
| `tests/clinical-binding.test.ts` | answer | erased clause leaves partial document answer | mutate | `inv clinical-binding: erased clause leaves partial answer` |
| `tests/clinical-differential.test.ts` | off | premise ordinals start at one | mutate | `inv clinical-differential: premise ordinals start at one` |
| `tests/clinical-gate-live.test.ts` | answer | emitted gate lines offset by one | mutate | `inv clinical-gate-live: emitted gate lines offset by one` |
| `tests/clinical-inference.test.ts` | answer | old proof evaluator lacks query-local assumption derivation | text | `.agent/archive/contracts/m5u2.md 8 cases encoded in `tests/clinical-inference.test.ts`; **5/9 RED at base `e71486e`**` |
| `tests/clinical-proof-live.test.ts` | answer | erased clause retains partial proof | mutate | `inv clinical-proof-live: erased clause retains partial proof` |
| `tests/clinical-records.test.ts` | off | multiple antecedents admitted within one sentence | mutate | `inv clinical-records: multiple antecedents admitted` |
| `tests/corpus-browser.dom.test.ts` | off | section omitted from corpus filter | mutate | `inv corpus-browser.dom: section omitted from filter` |
| `tests/corpus-superseded.dom.test.ts` | off | the corpus browser reads no supersession record, so it shows no mark and no notice | commit | `8a9dabb wip/n5-red: tests/corpus-superseded.dom.test.ts -> 21 failed of 21` |
| `tests/corpus-superseded.test.ts` | off | a settled read always unavailable, an empty join, a controller read that never runs | commit | `8a9dabb wip/n5-red: tests/corpus-superseded.test.ts -> 8 failed, 1 passed` |
| `tests/corpus-index.test.ts` | off | unsupported corpus schema admitted | mutate | `inv corpus-index: unsupported schema admitted` |
| `tests/demo-abort.dom.test.ts` | off | settled run cannot start again after heap limit | mutate | `inv demo-abort.dom: settled run cannot start again` |
| `tests/demo-api.test.ts` | off | unused public solutions getter revived | mutate | `L28 dead public member revived` |
| `tests/demo-controller.dom.test.ts` | off | recognized guideline binding falls back to raw display | mutate | `L25 recognized binding falls back to raw display` |
| `tests/demo-controller.model.test.ts` | off | rejected predecessor suppresses successor dispatch; rejected run never settles | commit | `8425f9f 3/4 RED on wt/orc-u10b 014af81` |
| `tests/demo-lifecycle.test.ts` | off | engine result leaves run in running state | mutate | `inv demo-lifecycle: settled result leaves run active` |
| `tests/demo-proof-controller.test.ts` | off | stale proof completion overwrites selected solution's provenance | mutate | `inv demo-proof-controller: stale proof completion overwrites selection` |
| `tests/engine-abort-client.test.ts` | off | aborted runtime keeps its worker | mutate | `chat-c2 an aborted runtime keeps its worker` |
| `tests/engine-abort-live.test.ts` | off | heap trap loses its typed heap outcome | mutate | `inv engine-abort-live: heap trap loses heap classification` |
| `tests/engine-abort-session.test.ts` | off | later requests reuse an aborted runtime | mutate | `inv engine-abort-session: later requests reuse aborted runtime` |
| `tests/engine-boot-recovery.test.ts` | off | failed boot retains worker whose cached image fetch stays rejected | commit | `88af76b Tests: tester-d21 suite (tests/engine-boot-recovery.test.ts, tests/boot-recovery.dom.test.ts) 4 red / 7 green at base 07899e0` |
| `tests/engine-boot-watchdog.test.ts` | off | heap recreation joins a reset with an unbounded boot | commit | `8c186d2 run tests/engine-boot-watchdog.test.ts` → rc 1, case "bounds a heap recreation that joins a` |
| `tests/engine-budgets.test.ts` | answer | cap checked before proving exhaustion reports truncation on exact fit | mutate | `R03 cap counted before the extra step` |
| `tests/engine-cancel.test.ts` | off | response deserialization failure leaves pending requests unsettled | mutate | `R29 messageerror unhandled` |
| `tests/engine-client-live.test.ts` | off | client discards the real worker's returned solutions | mutate | `E22 client drops the solutions it received` |
| `tests/engine-fallback.test.ts` | off | fallback engine's document count is never checked | mutate | `inv engine-fallback: fallback document count unchecked` |
| `tests/engine-heap.test.ts` | off | allocator exhaustion becomes a generic aborted error instead of heap limit | mutate | `inv engine-heap: allocator trap becomes generic abort` |
| `tests/engine-proof-cache.test.ts` | off | an already-proved solution runs another meta-interpreter derivation | commit | `a067cdc Red witnesses: at base `75e6073` (no cache) the hit case fails (2 derivations); at round 1` |
| `tests/engine-readonly-budget.test.ts` | off | atom builder is admitted; rejection loses the required atom_concat reason | mutate | `inv engine-readonly-budget: atom builder joins builtin allowlist` |
| `tests/engine-readonly-client.test.ts` | off | client drops an explicitly requested read-only flag | mutate | `inv engine-readonly-client: drops requested readonly flag` |
| `tests/engine-readonly-guard.test.ts` | off | disjunction is admitted when just one branch reads the KB | mutate | `inv engine-readonly-guard: disjunction needs only one KB branch` |
| `tests/engine-readonly-session.test.ts` | off | truthy non-boolean read-only flags are accepted | mutate | `inv engine-readonly-session: accepts truthy readonly flags` |
| `tests/engine-recovery.test.ts` | answer | depth limit wins over the outer inference limit | mutate | `R35 readOutcome tests depth before inference` |
| `tests/engine-render-deadline.test.ts` | off | answer and proof displays run past their request deadlines | commit | `91d22b7 within-deadline control. Red witnesses: at base `8717d11` 2/4 red (per-display, proof); at the` |
| `tests/engine-request-budget.test.ts` | off | per-step metering lets whole-request inferences exceed their budget | commit | `0465faa green here as tests/engine-request-budget.test.ts; review round-1 cases "meters search that fails after the last answer"` |
| `tests/engine-runtime-facts.test.ts` | off | encoder turns integer arguments into atoms | mutate | `inv engine-runtime-facts: integers reencode as atoms` |
| `tests/engine-session.test.ts` | answer | concurrent boot requests each load another engine image | mutate | `E05 boot no longer single-flighted` |
| `tests/engine-term-identity.test.ts` | off | falsy improper-list tails collapse and recursive encoding overflows on long lists | commit | `a9bf242 terms); round 1 `9715300` → the long-list case throws. Command: `git show <rev>:src/engine/terms.ts` |
| `tests/engine-u2-port.test.ts` | off | unmatched worker response no longer reports a protocol violation | mutate | `inv engine-u2-port: unmatched response is silently dropped` |
| `tests/engine-u3-port.test.ts` | off | maximum budget boundary is rejected instead of admitted | mutate | `inv engine-u3-port: maximum budget is excluded` |
| `tests/fetch-retry.test.ts` | off | a download fetched once, so one connect timeout reddens the gate step | commit | `be0dfec Red at this commit: pnpm exec vitest run tests/fetch-retry.test.ts → 3 failed` |
| `tests/frames.test.ts` | off | a grouped negation read as its first goal alone | mutate | `inv frames: a grouped negation keeps its first goal alone` |
| `tests/gate-ledger.test.ts` | off | a red row enters the ledger already classified | mutate | `inv gate-ledger: a red row enters classified` |
| `tests/i18n.dom.test.ts` | off | Japanese switch leaves document language English | mutate | `inv i18n.dom: document language stays English` |
| `tests/inventory.test.ts` | off | the inventory drops a suite row | mutate | `inv inventory: the inventory drops the validate-report suite's row` |
| `tests/kb-bag.test.ts` | off | truncated gzip escapes as an untyped zlib failure | mutate | `U08 gzip failure escapes untyped` |
| `tests/kb-build-cache.test.ts` | off | the cache rule ignores the layout closure | mutate | `inv kb-build-cache: the cache rule ignores the layout closure` |
| `tests/kb-derived-assets.test.ts` | off | coverage parser refuses the upstream inexpressible uncovered class | commit | `9cf5680 > tools/kb/provenance.mjs && pnpm exec vitest run tests/kb-derived-assets.test.ts -t 'admits` |
| `tests/kb-live.test.ts` | answer | live image verifier reports one extra document | mutate | `inv kb-live: reported document count off by one` |
| `tests/kb-produce.test.ts` | off | image build accepts fewer documents than payload declares | mutate | `U11 document count floored at >= 1` |
| `tests/kb-release.test.ts` | off | the vendored-tree grader passes a changed byte | mutate | `inv kb-release: the vendored-tree grader passes a changed byte` |
| `tests/kb-reach.test.ts` | answer | production reach scan omits src | mutate | `c19 reach scan narrowed off src` |
| `tests/legacy-export-lane.test.ts` | answer | exported query-set guard accepts undeclared queries | mutate | `c06 undeclared query set accepted` |
| `tests/licences.test.ts` | off | notice grader accepts package name without its licence text | mutate | `inv licences: package name substitutes for licence text` |
| `tests/lint-directives.test.ts` | off | base lint config admits bare disables without a reason | commit | `f862574 requires `require-description`; RED on the base config` |
| `tests/m1u5-port.dom.test.ts` | off | active option scrolls to start rather than nearest block | mutate | `inv m1u5-port.dom: active option scroll aligns at start` |
| `tests/m1u7-port.dom.test.ts` | off | About disclosure omits first contracted font licence link | mutate | `inv m1u7-port.dom: first font licence link omitted` |
| `tests/m1u7-port.test.ts` | off | a root token outside the role names | mutate | `inv m1u7-port: a non-role root token planted` |
| `tests/marks-admitted.test.ts` | answer | an alternative noun `none` read as no alternative; a body `fail` assumed as a premise | text | `.agent/contracts/ann-review.md case builds its own planted image, so no` |
| `tests/marks-controller.test.ts` | off | marks state never leaves idle; no marks call ahead of the trace | text | `.agent/contracts/ann-u1.md 17/23 RED at base` |
| `tests/marks-live.test.ts` | answer | no compiled marks goal; a duplicated clause stands in for a missing sentence | text | `.agent/contracts/ann-u1.md 12/13 RED at base` |
| `tests/marks-panel.dom.test.ts` | answer | panel ignores marks: no facts row, notice or goal disclosure | text | `.agent/contracts/ann-u3.md 28/36 RED at base` |
| `tests/marks-readings-live.test.ts` | answer | default-operator mutants of the readings and join | text | `.agent/contracts/ann-u3.md 497 mutants, **272 killed** by U1's live readings` |
| `tests/marks-run-boundary.dom.test.ts` | answer | a missing document's grade run merged into the next | text | `.agent/contracts/ann-review.md Written by reviewer-12 as` |
| `tests/marks-run-boundary.test.ts` | answer | a missing document's grade run merged into the next | text | `.agent/contracts/ann-review.md Written by reviewer-12 as` |
| `tests/marks-view.test.ts` | answer | decoder, readings and join return the stub's fixed values | text | `.agent/contracts/ann-u1.md 405/405 RED at base` |
| `tests/mutant-anchors.test.ts` | off | exported-query mutant names an anchor absent from its producer | mutate | `inv mutant-anchors: exported-query mutant retains a stale anchor` |
| `tests/network-canvas.dom.test.ts` | off | another button taps and pans; a wheel over a focus view traps the page; a face that never loads draws nothing and says nothing | mutate | `inv network-canvas.dom: every button taps and pans` |
| `tests/network-codebook.test.ts` | off | an uncoded concept passing classify; the asset dropping every class; a codebook entry departing from its coding record | mutate | `inv network-codebook: an uncoded concept passes classify` |
| `tests/network-fields.test.ts` | off | default-operator mutants of the producer the projection suite leaves alive | text | `.agent/contracts/mnt5-stryker.md killed by F1–F24 alone` |
| `tests/layout-budget.test.ts` | off | a draw presenting at its first reporter whatever its state; an interval under half a period holding no frame; a gesture window running on into the next leg | mutate | `inv layout-budget: a draw presents at its first reporter, whatever its state` |
| `tests/layout-budget-layers.dom.test.ts` | off | a frame counted once any graph layer drew; the premise read-back reporting nothing | mutate | `inv layout-budget: a frame counts once any graph layer drew` |
| `tests/layout-budget-arms.test.ts` | off | the page falling back to Canvas 2D on an unknown `?arm=`; the harness hard-coding its timed arm | commit | `bc19313 Red: tests/layout-budget-arms.test.ts K1.3 + K1.4 red at 7acce34` |
| `tests/layout-budget-cells.test.ts` | off | a `cells.mjs` that orders themes before viewports, leaves the parent's values in a child's flags, takes any count, reads a lost GPU, locks the head alone, runs a red cell again, admits another cell's record, merges backwards and caps no pool; a harness naming no `--jobs` refusal | commit | `a798f4f J1-J10, K1.14, K1.17` |
| `tests/layout-budget-closure.test.ts` | off | a stub `tools/layout-budget/closure.mjs` whose every export throws and whose CLI exits 3; then `d502376`'s, which held a run to `lock.digests` and hashed the layout's whole envelope | commit | `4f0c75f Red 10/10: pnpm exec vitest run --project node tests/layout-budget-closure.test.ts` |
| `tests/layout-budget-styles.test.ts` | off | stubs: a 64-chord arc length, atLength linear in t, no tie on the last dot, a run's capsule pieces cut by both end planes, the train's mean mass on every disk, the harmonic in CSS s over 4d, the shaft's band in the lobe windows, matched frames over 1000 bytes; a dash run's chord pieces each cut by both run ends, supporting disks of radius w, the highlight group painted first, the strike axis ignored at \|P\| = 0; run pieces cut by an end plane within 2h of that end | commit | `53a5142 Red 8/8 (S1–S8) + 7071826 Red 4/12 (S9–S12) + 8c0a726 Red S9 (the apex-start run, 42 points): pnpm exec vitest run tests/layout-budget-styles.test.ts` |
| `tests/layout-budget-glref-styles.test.ts` | off | glref's styled positions from a 64-piece arc-length table | commit | `d5a3f04 Red 2/2: pnpm exec vitest run tests/layout-budget-glref-styles.test.ts` |
| `tests/layout-budget-scene-styles.test.ts` | off | the styled scene gold: U3's sign by each pair's first line, highlighted lines at the ordinary width, the unstyled search on one-way pairs | commit | `30451da Red 3/3: pnpm exec vitest run tests/layout-budget-scene-styles.test.ts` |
| `tests/layout-budget-roster.test.ts` | off | a `k3-roster.mjs` with its corners inside frameFull's inset, every masked piece hidden, two terminal siblings, no fan choice by faults, the end witness weighted by normal distance, a lobe centroid refused only beside a mass miss, the harmonic read only over a whole train; then the build whose rebuilt run occluded its own dash slab | commit | `eef9221 Red 18/90 + ede565b Red 33/108 + dfa1d13 Red (T5 ×47, T7 ×6): pnpm exec vitest run tests/layout-budget-roster.test.ts` |
| `tests/layout-budget-scene-cases.test.ts` | off | a `k3-scene.mjs` taking the first qualifying strike view, posing C5's and Y4's fans unlabelled at 2.5 × fit, running style steps on every arm, never restoring the kinds, leaving dot interiors unread and reading an unstable instrument as a fault; a `k3.mjs` setting no instrument case apart | commit | `2561dd7 Red 10/14: pnpm exec vitest run tests/layout-budget-scene-cases.test.ts tests/layout-budget-style-api.test.ts` |
| `tests/layout-budget-style-api.test.ts` | off | a `glref-styles.ts` `lineStyles` writing the highlight and kinds before validating them | commit | `2561dd7 Red 10/14: pnpm exec vitest run tests/layout-budget-scene-cases.test.ts tests/layout-budget-style-api.test.ts` |
| `tests/layout-budget-plants.test.ts` | off | a `k3-plants.mjs` that paints no plant, whose pattern plants drop a struck line's strike, whose table lacks `dot-extra` and whose `dash-end+` is +2 device px; a `glref-styles.ts` dash phase 1 CSS px late, its `dash-end+` +2; a `styled-scene.ts` strike-colour leaving the strike in its line group; `d5debde`'s `k3.mjs`; then the tree with `dash-end+` +2 on both sides alone | commit | `9114aed Red 28: P1, P2 ×3, P3, P4, P5 ×3 + tests/layout-budget-roster.test.ts T5 ×18 + tests/layout-budget-fidelity.test.ts k3st M1; d3603a5 Red: P5 ×3, P2 green; 0438c48 Red: tests/layout-budget-arms.test.ts K1.11 + fidelity P11, k3st M1; dfa1d13 Red 58: P4, P5 ×3 + roster T5 ×47, T7 ×6 + arms K1.13; d781c42 Red 30: P6 ×3, P7 + tests/layout-budget-state.test.ts S8 ×24, S10 + arms K1.12; bb97137 Red: P6 ×3; 4141277 Red: P7.` |
| `tests/layout-budget-state.test.ts` | off | a `glref-styles.ts` `lineStyles` ignoring its plant; a `styled-scene.ts` ignoring `state` + `dropLit`; a `k3-scene.mjs` `sceneGold` ignoring its plant, a `stateManifest` firing nothing, an empty `K3_STATE_CONTROLS`; `9848907`'s `k3.mjs` + harness | commit | `9fbbbcd Red 8: S1–S6 + tests/layout-budget-arms.test.ts K1.11 + K1.12 on stubs; 61ea8c8 Red 33: S2, S3, S4, S7 ×30 on a sceneGold blind to its plant; d781c42 Red 30: S8 ×24, S10 on a sceneGold blind to a scene plant (+ plants P6 ×3, P7, arms K1.12)` |
| `tests/layout-budget-forced2d.test.ts` | off | a `raster-prims.ts` `nativeCalls` ignoring its plant and dotting supporting lines [6, 4]; a `k3-forced2d.mjs` whose gold plants change nothing, whose `dashSpans`, `dotSpots` and `barAxes` return nothing, `LEAKED_OFFSET` 0 and `nativeDiagnostic` empty | commit | `40232bb Red 43: F1, F2 ×7, F3, F4, F5 ×32, F6 + tests/layout-budget-arms.test.ts K1.11, K1.14; 7850465 Red: F3 on a table one family short.` |
| `tests/layout-probe-styles.test.ts` | off | a `pieces.ts` `dashInk` ignoring the dash list, offset and zero-length dashes (every stroke solid) and a `ringDisk` reading no ring; a `styles.ts` `gradeStyles` grading nothing; a `pixels.ts` `gradePixels` reading no pixel; the unstyled reading admitting fragments, bars and line disks; a contact zoom's fan read as two retraces | commit | `5e99711 Red 33: tests/layout-probe-styles.test.ts S1, S2, S3, Y0, Y0k, Y1u, Y ×20, Y3w, C1, C2, X1, X2 ×3 on stubs; 076a3f3 Red 3: tests/layout-probe-styles.test.ts G1 (a shaft stopped 10 px short under its head), G2 (an extra triangle at a; 3867bb4 Red 3: tests/layout-probe-styles.test.ts G4 (four retraces along one ray read clean, one left out refused), G1, G2 on` |
| `tests/layout-budget-raster-prims.test.ts` | off | a `raster-prims.ts` cutting a sub-quadratic at P's midpoint, meshing disks as 8-gons and runs as naive quads, stroking every width as one, keeping zero-length strokes and filling subpaths of mixed winding; an `arms.mjs` whose `ROSTER_ONLY` and `OWN_FIT` miss `styles2d` | commit | `1e88892 Red: R1, R2 ×6, R4, R5 ×3, R6, K1.3, K1.10.` |
| `tests/layout-budget-fidelity.test.ts` | off | the signed-slot fan reading in place of R6's legal fans; every concept's rim at the small dot's radius | commit | `b7a1cc8 Command: pnpm exec vitest run tests/layout-budget-fidelity.test.ts → 3 failed` |
| `tests/layout-budget-fidelity.blind.test.ts` | off | K3's band read off each primitive's own contour (`solidsOf` before k3u) | text | `.agent/contracts/k3u.md `d13af31`, `pnpm exec vitest run tests/layout-budget-fidelity.blind.test.ts` → 3` |
| `tests/layout-budget-runner.test.ts` | off | every C2 runner decision missing: BM6, the attempt classes, slot steps, sessions, the recalibration protocol, the reference check, the atomic write | text | `.agent/contracts/c2r.md runner suite red: 89 of 98` |
| `tests/layout-budget-trace.test.ts` | off | the extractor refusing a draw whose reporter's end names Chrome's JSON export swapped (R9a) | text | `.agent/contracts/c2r.md trace suite red: 11 of 15` |
| `tests/layout-budget-host.test.ts` | off | an admission that names no failure, sums the throttle counts, ignores the turbo mode or re-reads the reference; no lock, store or launch rule | text | `.agent/contracts/c2r.md host suite red: 19 of 19` |
| `tests/layout-budget-host-default.test.ts` | off | an admission wait whose default check is not the real admission | text | `.agent/contracts/c2r.md host default suite red: 1 of 1` |
| `tests/layout-budget-runner.blind.test.ts` | off | a throwing stub of every `runner.mjs` Interface function (tester-17, blind from `## Interface`) | commit | `aaefb23 Runner red 229/229 against the throwing stub` |
| `tests/layout-budget-trace.blind.test.ts` | off | `9b4c938`'s extractor, refusing the inverted reporter and ignoring R9a's refusal clauses (tester-17) | commit | `aaefb23 trace red 19/21 on the pre-R9 reader` |
| `tests/layout-budget-sheet.test.ts` | off | the one-surface readers present but wrong: every census read as no topology, a transfer and a geometry tap reading no fault; round 2: the declared topology, the response geometry and the record shape unread | text | `.agent/contracts/k3s.md sheet 14 of 17 red` |
| `tests/layout-budget-select.test.ts` | off | a block schedule of no orders, slot counts of zero, an endpoint check that never refuses and a reading that computes nothing | commit | `635789f Red here: pnpm exec vitest run tests/layout-budget-select.test.ts -> 4 failed` |
| `tests/layout-budget-profile.test.ts` | off | every macOS reader present but wrong: a Linux profile on every host, each parser reading null, idle 0, no GPU problem or change, no descendant, nothing alive | text | `.agent/contracts/c2m.md profile suite red: 14 of 15` |
| `tests/layout-budget-input.test.ts` | off | `f50ebd1`'s `input.mjs`: the pooled reading and the repeated lock still exported, option bags lifting the rate and move bars, a NaN period, rate or gap read as passing | text | `.agent/contracts/c2i.md input suite red: 7 of 10` |
| `tests/layout-budget-gesture.test.ts` | off | stubs of every `gesture.mjs` export (plans, player); then `pointersOf`, `releaseFault` and `ditherStream` wrong beside the real plans (5 of 21) | text | `.agent/contracts/c2i.md gesture suite red: 16 of 16` |
| `tests/layout-budget-b-rule.test.ts` | off | a stub `b-rule.mjs` whose every export throws | text | `.agent/contracts/c2r.md b-rule suite red: 8 of 8` |
| `tests/layout-budget-move.test.ts` | off | B3 and B4's one endpoint before the split: the focus generation's first presentation, no motion record, clock, anchor or moving gold read | commit | `a05b4a6 33/34 red` |
| `tests/layout-budget-motion.dom.test.ts` | off | a P1 keeping no motion record, finished-draw signal or motion-preference latch | commit | `a05b4a6 preference latch 5/5 red on d00abac` |
| `tests/layout-budget-cadence.test.ts` | off | B2 graded the touch delays, read a frozen span as an interval and credited a late update by an at-least revision match | commit | `fbc5b02 Red at this commit: pnpm exec vitest run tests/layout-budget-cadence.test.ts tests/layout-budget-layers.dom.test.ts → 13 failed` |
| `tests/layout-budget-layers.test.ts` | off | the original layer grading with no unplantable reading | text | `.agent/contracts/c2m.md layers suite red: 3 of 7` |
| `tests/layout-budget-host-darwin.test.ts` | off | a darwin host stubbed over the base host: no macOS reader, no pressure, no process table; an admission without the thermal state | text | `.agent/contracts/c2m.md host-darwin suite red: 11 of 13` |
| `tests/layout-budget-host-system.test.ts` | off | the host's default system readers dropped, re-keyed or left running (default-operator mutants of host.mjs) | text | `.agent/contracts/mnt5-stryker.md host-system suite alone: 122 killed` |
| `tests/layout-budget-runner-darwin.test.ts` | off | the CLI's old attempt projection and the Linux-only runner: no darwin power mode, no thermal deadline, no premise, no darwin reference check | text | `.agent/contracts/c2m.md runner-darwin suite red: 10 of 13` |
| `tests/layout-budget-profile.blind.test.ts` | off | the c2m stubs of `5b846a1` (tester-18, blind from `## Interface`) | text | `.agent/contracts/c2m.md blind profile red: 40 of 60` |
| `tests/layout-budget-input.blind.test.ts` | off | `f50ebd1`'s `input.mjs` and the c2m stubs of `5b846a1` alike: a NaN rate read as passing (M15's pool cases retired at c2i) | text | `.agent/contracts/c2i.md blind input red: 1 of 10` |
| `tests/layout-budget-layers.blind.test.ts` | off | the c2m stubs of `5b846a1` (tester-18, blind from `## Interface`) | text | `.agent/contracts/c2m.md blind layers red: 4 of 11` |
| `tests/layout-budget-host-darwin.blind.test.ts` | off | the c2m stubs of `5b846a1` (tester-18, blind from `## Interface`) | text | `.agent/contracts/c2m.md blind host-darwin red: 18 of 25` |
| `tests/layout-budget-runner-darwin.blind.test.ts` | off | the c2m stubs of `5b846a1` (tester-18, blind from `## Interface`) | text | `.agent/contracts/c2m.md blind runner-darwin red: 17 of 40` |
| `tests/network-layout.test.ts` | off | a cache hit with its anchors off one row; a child holding a timer after its layout; a focus edge pointing up; a separation zoom without the pair gap | mutate | `inv network-layout: a cache hit with its anchors off one row passes` |
| `tests/network-mesh.test.ts` | off | `meshLine` stubs that rewrite the used prefix and append two remote triangles (tester-19, blind from `g4.md` `### Geometry backends` U1–U2) | commit | `1b9cb8e 14/14 collected assertion-red (R1=1 R2=1 R3=2 R4=1 R5=2 R6=1 R7=1 R8=2 R9=3)` |
| `tests/network-model.blind.test.ts` | off | a page model that admits a sentence's unknown occurrence and an occurrence's unknown source, and ranks a mixed-case label tie by code unit (g5 M2, M13) | commit | `1baa30f tests/network-model.blind.test.ts -> 5 failed, 86 passed of 91` |
| `tests/network-model.test.ts` | off | a page model that admits any asset, indexes nothing and returns empty views | commit | `89ae332 tests/network-model.test.ts -> 55 failed, 5 passed of 60` |
| `tests/network-page.dom.test.ts` | off | a page that renders a bare network element and none of its views, lists, notices or canvas calls | commit | `a979a19 network-page 67 of 67` |
| `tests/network-projection.test.ts` | off | a negated or negation-as-failure condition starting a line | mutate | `inv network-projection: a negated or negation-as-failure condition starts a line` |
| `tests/network-capacity.test.ts` | off | a pan past its region built for the viewport alone | mutate | `inv network-capacity: a pan past its region builds for the viewport alone` |
| `tests/network-layer.test.ts` | off | a highlighted run meshed at the plain width | mutate | `inv network-layer: a highlighted run is meshed at the plain width` |
| `tests/network-motion.test.ts` | off | a linear clock, a move that never cuts, leaving parts read as the common ones, a strict reveal, a truncating mix | text | `.agent/contracts/g4.md motion 8 of 8 red` |
| `tests/network-pattern.test.ts` | off | runs 7 px on, exclusive ties, strikes at ±45°, a solid curve as its chord, a pattern restarted at the region | text | `.agent/contracts/g4.md pattern 5 of` |
| `tests/network-section.dom.test.ts` | off | an app that drops the trace while the next source is proved | mutate | `inv network-section.dom: the trace goes while the next source is proved` |
| `tests/network-view.test.ts` | off | fans keeping the hidden slots, `kinds` reaching a focus view, no id check, an unfilled class on its own token | text | `.agent/contracts/g4.md view 5 of 5` |
| `tests/network-strokes.test.ts` | off | `fanOffsets` + `lineShape` stubs returning zeros and `false` (tester-19, blind from `g4.md` `### Geometry backends` U3) | commit | `1b9cb8e 14/14 collected assertion-red (R1=1 R2=1 R3=2 R4=1 R5=2 R6=1 R7=1 R8=2 R9=3)` |
| `tests/layout-budget-solids.test.ts` | off | the gold's shortcuts: a last atom trusted unasked, a patch stopping 0.5 px off what moved, a ranking cut at the moved ink | commit | `bcd466f k3p red witness → pnpm exec vitest run tests/layout-budget-solids.test.ts → 6 failed of 6` |
| `tests/network-step.test.ts` | off | U7's reader in its first form: a whole sweep's median, one pooled percentile, no refusal of a partial run, a control read off the failing names | commit | `8864a04 u7 red witness → pnpm exec vitest run tests/network-step.test.ts → 15 failed of 15` |
| `tests/local-url.test.ts` | off | a spawned server's URL read through its colour codes, so the lane waits out its timeout on a runner | commit | `ace13ff rcu red witness: localUrl over the raw output → pnpm exec vitest run tests/local-url.test.ts → 1 failed` |
| `tests/offline-worker.test.ts` | off | a store that refuses an asset fails its request; a partial answer stored as the asset | mutate | `inv offline-worker: a store that refuses an asset fails its request` |
| `tests/page-viewer.dom.test.ts` | off | failed page draw leaves retry button disabled | mutate | `C3 a failed page draw keeps Load page viewer disabled` |
| `tests/palette-check.test.ts` | off | protan simulated with the identity matrix | mutate | `inv palette-check: protan simulated with the identity matrix` |
| `tests/scope-span.test.ts` | off | a condition spliced outside its template antecedent | commit | `984a7bb MAIN's wip/n3-red 42095fe 29 failed / 3 passed of 32` |
| `tests/stryker-config.test.ts` | off | a mutation config whose `testNamePattern` outranks the pattern Stryker's runner sets per mutant | commit | `c16f8af Red at this commit: pnpm exec vitest run tests/stryker-config.test.ts → 2 failed` |
| `tests/upstream-ui-corpus.test.ts` | off | the port lets an orphan ACE or Prolog file ride along | mutate | `inv upstream-ui: the port lets an orphan ACE or Prolog file ride along` |
| `tests/readonly-arithmetic.test.ts` | off | a twin whose rewrite enters a `findall/3` template | text | `.agent/contracts/n34-readonly-arithmetic.md The rewrite entering a `findall/3` template` |
| `tests/passage-locate.test.ts` | off | locator keeps standalone bullet items that the extracted passage drops | commit | `005903a pnpm exec vitest run tests/passage-locate.test.ts` → rc 1, 2/8 red` |
| `tests/proof-comparison.test.ts` | off | the decoder reads a comparison as a negation | mutate | `inv proof-comparison: the decoder reads a comparison as a negation` |
| `tests/proof-guard.test.ts` | answer | an interpreter naming 19 of the 22 indicators passes every scope guard | text | `.agent/contracts/rel-u1.md 5/5 RED at base` |
| `tests/proof-identity.test.ts` | off | a provenance chunk keys a clause by the wrong line | mutate | `inv proof-identity: a provenance chunk keys a clause by the wrong line` |
| `tests/proof-live.test.ts` | off | inference exhaustion is misclassified as depth exhaustion | mutate | `inv proof-live: inference exhaustion reported as depth` |
| `tests/provenance-ladder.dom.test.ts` | off | the proof's citation omits its source lines | mutate | `inv provenance-ladder.dom: graph focus drops proof lines` |
| `tests/provenance-model.test.ts` | off | alignment validator admits overlapping spans | mutate | `inv provenance-model: overlapping spans are accepted` |
| `tests/question-combobox.browser.test.ts` | off | open combobox never exposes its active descendant | mutate | `inv question-combobox.browser: active descendant never exposed` |
| `tests/question-combobox.dom.test.ts` | off | closed ArrowUp opens at selection instead of last option | mutate | `I07 closed ArrowUp opens at the selection` |
| `tests/question-link.dom.test.ts` | off | unknown URL id selects first catalog question instead of clearing selection | mutate | `inv question-link.dom: unknown id falls back to first question` |
| `tests/qualifier-slot.test.ts` | answer | a qualifier stays in the verb slot; no refusal on a planted mutant | text | `.agent/contracts/ann-u2.md 15/18 RED at base` |
| `tests/questions-catalog-version.test.ts` | off | unsupported catalog version resolves a full executable catalog | commit | `1ecad59 RED at base `44406bd`: `npx vitest run tests/questions-catalog-version.test.ts` → rc 1` |
| `tests/questions-live.test.ts` | off | answer rows sort rendered bytes rather than Prolog term order | mutate | `c12 row sort by rendered bytes` |
| `tests/questions-u4-port.test.ts` | off | id-only answer service accepts case-folded question ids | mutate | `inv questions-u4-port: service accepts case-folded ids` |
| `tests/records.test.ts` | off | an unknown question id reads as an empty family | mutate | `inv records: an unknown question id reads as an empty family` |
| `tests/run-context.test.ts` | off | a second open request runs nested instead of being refused busy | mutate | `inv run-context: a second open request runs instead of being refused busy` |
| `tests/smoke.test.ts` | off | package licence drops the LLVM exception | mutate | `inv smoke: package licence omits LLVM exception` |
| `tests/solution-streaming.dom.test.ts` | off | each streamed answer overwrites the preceding answers | mutate | `inv solution-streaming.dom: latest answer replaces earlier answers` |
| `tests/solution-streaming.test.ts` | off | final record leaves the query open and permits nested execution | commit | `e8f7cab pnpm exec vitest run tests/solution-streaming.test.ts` → rc 1,` |
| `tests/spec-check.test.ts` | off | spec:check admitting a ticked row without its SHA | mutate | `spec-check-suite a ticked row passes without its SHA` |
| `tests/toolchain-pins.test.ts` | off | the TypeScript pin reading another package's manifest | mutate | `inv toolchain-pins: the TypeScript pin reads another package's manifest` |
| `tests/trace-failure.dom.test.ts` | off | failed proof renders unavailable copy instead of failure copy | mutate | `inv trace-failure.dom: failed proof shown as unavailable` |
| `tests/validate-report.test.ts` | off | report grader counts unknown placeholders as filled findings | mutate | `inv validate-report: unknown no longer marks a placeholder` |
| `tests/webgl-check.test.ts` | off | the lane's pixel oracle with its channel tolerance at 0, and its label oracle at the dot radius (tester-20) | commit | `d653ca3 O9, pnpm exec vitest run tests/webgl-check.test.ts -t O9 --reporter=verbose, fired before repair expected 9 to be 13` |

## Accepted-open re-ruling

The fifteen ids were ruled open under the retired waiver (`.agent/archive/review-expedited.md`
`Rulings — closed` 4–5, a user scope ruling). Facts at `d3c4bc5`, `mnt5-reviewer-1` (reviewer),
each retained check rerun in its own worktree. User ruling: all fifteen stay open, the closes
proposed for C1, A11+ and C6 included, and none becomes a queue row.

| id | fact at `d3c4bc5` | evidence | ruling |
|---|---|---|---|
| A1 | open: a manifest-authorized altered graph survives `kb:build` | `wt/rev-arch-1` `tools/review-probes/a1-cache.test.mjs` rc 1; `tools/kb/build.mjs:100` `assetsIntact(cached)` | stays open (user) |
| A3 | open: an emitted modality changed to `can` still builds | `wt/rev-arch-1` `tools/review-probes/a3-answer-equivalence.test.mjs` rc 1 | stays open (user) |
| A4 | open: `ProvenanceLadder.svelte` still selects proof documents | `wt/rev-arch-1` `a4-component-semantics.test.mjs` rc 1 | stays open (user) |
| A5 | open: App construction boots a 3,148,507 B worker before activation | `a5-lazy-payload.test.mjs` rc 1 on an isolated build | stays open (user) |
| A6 | open: a worker response with `solutions: 'not-an-array'` is accepted | `tests/review-a6-worker-validation.test.ts` rc 1 | stays open (user) |
| A8 | open: out-of-bounds alignment parses; a stderr-emitting query succeeds | `tests/review-a8-fail-closed.test.ts` 2/2 rc 1 | stays open (user) |
| A9+ | half closed: the QLF has a consumer since `bbb4f24`; `provenance/clause-index.json` (1,877,776 B) still has none | `a9-dead-assets.test.mjs` rc 1 naming that asset alone | stays open (user) |
| A10+ | open: one build reaches `deriveProvenance` three times | `a10-duplicate-derivation.test.mjs` rc 1 | stays open (user) |
| A11+ | closed: the publisher left at `049f5a1`; CI publishes nothing (user ruling) | `.github/workflows/ci.yml:3`; no `deploy-pages` step | stays open (user) |
| S7 | open: a missing proof-line join renders an empty clause list, then the evidence | `src/provenance/ProvenanceLadder.svelte:59`, `:208` | stays open (user) |
| C1 | closed: live proof `cc8886f`, oracle `e71486e`, censuses `524dad6`, captures `1dc006f` | `clinical-proof-live` 7/7, `clinical-differential` 5/5, `census` 2/2 | stays open (user) |
| C4u1 | open: four local provenance cases; no differential, no 15-green/84-red corpus port | `tests/provenance-model.test.ts` 4/4, corpus scan rc 1 | stays open (user) |
| C4u4 | open: duplicate clause lines and page 0 still parse | `src/provenance/model.ts:170`, `:196` | stays open (user) |
| C4u5 | open: 2 of 6 ladder states carry DOM + axe (content, limit) | `tests/provenance-ladder.dom.test.ts:284`, `:308` | stays open (user) |
| C6 | open, historical: 5 of 10 subjects in `5ed81a3^..a944fca` miss the convention | `git log --format='%h %s' 5ed81a3^..a944fca` | stays open (user) |
