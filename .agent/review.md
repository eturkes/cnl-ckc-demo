# Review ledger — IMPLEMENT

Adversarial-review rows for the IMPLEMENT phase. **Closed: all 32 rows adjudicated, none
open.** 20 `pass`, 6 `n/a: deferred`, 1 `fail` fixed in place (`A8`) and 5 `fail` deferred by
user ruling, each with a `.agent/deferred.md` row carrying its acceptance check and, where one
exists, its red witness cited by branch. The u3-u10 pass the phase owed is discharged here: the user ruled this review
reads the SHIPPED SURFACE at close, so those units are adjudicated through the surface they
left behind and there is no separate history pass.

Five `rev` teammates, one per lens, each diff-blind in its own worktree — `rev-arch` (A),
`rev-semantic` (S), `rev-graph` (G), `rev-assurance` (C1-C5) and `rev-assurance-2` (C6-C10).
MAIN held `tools/secret-check.mjs`, `audit:check` and the ESLint security layer itself, so no
`gpt-5.6-sol` context ingested scanner vocabulary. C6, C7 and C8 were graded twice
independently; every disagreement is recorded in the row that resolves it.

Method, termination rule and the two-tier report shape → `CLAUDE.md` `Engineering`.
Wave mechanics → `.claude/rules/waves.md`.

Rows carry `| id | verdict | source | finding | evidence |`; a verdict opens `pass:` or
`fail(low|med|high):`. A ruling holds until new evidence reverses it. Findings bind to the
unit's acceptance contract in `.agent/contracts/`; anything outside it reports as a register
entry and becomes a `.agent/deferred.md` row or expires with the report.

The expedited-surface ledger this one succeeds — 46 rows, 11 pass / 35 fail, and the four
user rulings that opened the current unit set — is `.agent/archive/review-expedited.md`. The
M1 judgment ledger is `.agent/archive/review-m1.md`; it carries its own per-unit tallies,
which disagree with its row table, and nothing live depends on the total.

## Rows

Seeded from the fixed 32-row check set in `.agent/contracts/review-implement.md` — A architecture 8, S semantic 8, G graph 6, C assurance 10. The set is fixed BEFORE the diff is read, which is what makes the review terminate; every row is adjudicated and the count of rows adjudicated is the deliverable, so an all-`pass` table is a complete review. A row whose verdict cell is still the seeded placeholder is unadjudicated and blocks
the phase close, so `command grep -c '^| [A-Z][0-9]* | unknown' .agent/review.md` is the
progress counter and reads 32 at seed.

| id | verdict | source | finding | evidence |
|---|---|---|---|---|
| A1 | pass | tools/kb/check.mjs:21 | 343 generated assets all derive from the verified bag; six declared scan roots bind their paths and refuse absence. | `pnpm kb:asset-check` rc 0, 343 assets / 6 roots, control fired · rev-arch |
| A2 | pass | tools/kb/check.mjs:43 | No shipped or build surface reaches `../cnl-ckc`; the vendored bag is the whole interface. | sibling scan rc 1 with package-name positive control rc 0 · rev-arch |
| A3 | n/a: deferred | .agent/deferred.md:350 | Components still select proof documents and join semantic lines. Subject of accepted-open `A4`, acceptance check retained. | `/usr/bin/rg -Fn 'const documentId =' src/provenance/ProvenanceLadder.svelte` → :44 · MAIN rematched |
| A4 | n/a: deferred | .agent/deferred.md:192 | Both worker consumers trust typed `event.data`; 1 of 12 protocol arms is clone-tested. Accepted-open `A6` plus its own queue row. | `/usr/bin/rg -Fn 'const response = event.data' src/engine/client.ts` → :122 · MAIN rematched |
| A5 | n/a: deferred | .agent/deferred.md:350 | Query and proof paths never drain diagnostics. Subject of accepted-open `A8` (`fail(high)`), acceptance check retained. | `#failClosed(` at src/engine/session.ts:264,:514,:652 only · MAIN rematched |
| A6 | n/a: deferred | .agent/deferred.md:350 | The 3,139,261 B worker boots during controller construction, before user activation. Subject of accepted-open `A5`. | `/usr/bin/rg -Fn 'void this.#boot();'` → src/demo/DemoController.svelte.ts:124 · MAIN rematched |
| A7 | pass | tools/kb/reproduce.mjs:34 | Two forced builds emit identical manifests and hashes across all 343 assets in seven kinds, from committed state. | `pnpm kb:reproduce` rc 0; firing control perturbed one second-manifest digest and fired · rev-arch |
| A8 | fail(med) → fixed | src/questions/catalog.ts:47 | `tools/kb/catalog.mjs:22` emits `catalogVersion: 3`; the sole reader consumed `entries` and accepted any version. Fail-open seam. | `tests/review-a8-schema-version.test.ts` 1/1 RED at `wt/rev-arch` `1e89286`; `catalogVersion` absent from the reader, MAIN-confirmed |
| S1 | pass | tests/clinical-binding.test.ts:130 | Erasure discriminates a live derivation from a replayed answer: the current arm loses exactly the cited document, the archived arm is unmoved. | `pnpm binding:replay` archived 12→12 RED, current 12→11, rc 0 · rev-semantic |
| S2 | pass | tests/clinical-binding.test.ts:190 | The displayed proof is derived, not replayed — a historical build-time producer cannot match the live clause derivation after a line shift. | `clinical-binding` E3 RED under the `1ee4117` producer; current 3/3 green · rev-semantic |
| S3 | pass | tests/clinical-records.test.ts:259 | Exact source antecedents compile to ground premises and are REQUIRED: withholding them yields 0 of 12 complete documents. | records + inference + gate-live suites 24/24, rc 0 each · rev-semantic |
| S4 | pass | tests/provenance-ladder.dom.test.ts:183 | Five leaves render as two assumed, lineless premises inside the existing rungs; the six ladder rungs stay clause-only. No new step type. | C1/C2/C3 RED with the Set dedup removed; ladder suite 6/6 green · rev-semantic |
| S5 | pass | src/provenance/ProvenanceLadder.svelte:177 | Live proof, compiled clause, source passage and assumed premise carry separate labels in both locales. | Japanese DOM probe green; ladder 6/6 + questions-live 20/20 · rev-semantic |
| S6 | pass | tests/clinical-proof-live.test.ts:96 | Displayed provenance resolves through the compiled clause to the bag's ACE sentence at the line named — 496/506/517 → S2/S3/S4. | `clinical-proof-live` 7/7 + `kb-derived-assets` 7/7; 337-document ACE-marker census, 0 failures · rev-semantic |
| S7 | pass | tests/demo-controller.dom.test.ts:597 | Cancelled and rejected runs reach an unbusy terminal state; a superseded rejection leaves the live run intact. | `demo-controller.dom` 30/30 + transition oracle 4/4, rc 0 · rev-semantic |
| S8 | pass | src/i18n/en.ts:71 | Shipped copy states quotation, derivation and heuristic at their delivered strength — source says guideline wording, proof says derived again, graph focus says ranked mechanically. | `/usr/bin/rg -Fn` anchors en:71/78/100 + ja:96; `copy:check` rc 0 · rev-semantic |
| G1 | pass | src/graph/model.ts:572 | Concept nodes exclude operator contexts; edge scope drives label and dash. Polarity is edge state, per the user ruling. | `graph-model` 28/28 + `graph-semantics.review` 9/9 · rev-graph |
| G2 | pass | src/graph/model.ts:581 | Projection groups on relation plus near and far scope in sequence order — order preserved, never re-derived from a set. | `tests/graph-model.test.ts:303`, 28/28 green · rev-graph |
| G3 | fail(med) → deferred | tools/graph-check.mjs:891 | `SPANNING_SCOPE_READINGS` declares `edge:512:12`, but the probe returned text only, so the grader took the first same-relation label and never bound the edge id; null reverse readings passed and still counted. | `tests/rev-graph-g3.test.ts:20` RED at `wt/rev-graph` `ace618a`, all 4 readings; clean `pnpm graph:check` rc 0 · rev-graph |
| G4 | n/a: deferred | .agent/deferred.md:280 | Closure is ONE-WAY by user ruling: 7 unreferenced scope records and 71 orphan operator contexts are legal and pinned. | `tests/graph-scope.test.ts:67`, 7/7 green · rev-graph |
| G5 | pass | .agent/contracts/m5u11.md:118 | Emitted scope asset 354,080 B against a 508,572 B budget; the budget names Node `zlib.gzipSync` at default level. | `node tools/kb/scope-census.mjs` remeasured 354,080 B · rev-graph |
| G6 | pass | src/graph/canvas.ts:304 | Fit raises zoom to a 1.1 floor and centers; node style sets `text-wrap: wrap`, so labels wrap rather than ellipsize. | `pnpm graph:check` rc 0, 692 labels, 11.00 px minimum · rev-graph |
| C1 | pass | .claude/rules/gate.md:86 | All 10 purpose-built steps carry firing rows and every control drives the step's OWN grader over its REAL input. | 9 reviewer-held commands rc 0; MAIN held `secret:check` — rc 0, 2 controls, one the emptied `TREE_TARGETS` through `requireFiring` · rev-assurance + MAIN |
| C2 | fail(med) → deferred | tools/kb/check.mjs:28 | `PRODUCTION_ROOTS`, `SERIALIZE_ROOTS` and `QUESTION_ROOTS` each grade nothing when emptied: rc 0 and the table is never named, while the step still prints a count. `SCAN_ROOTS` alone is guarded. | `tests/review-assurance-c2.red.test.ts` RED at `wt/rev-assurance` `5c97965`, mutating the real check · rev-assurance |
| C3 | n/a: deferred | .agent/deferred.md:270 | 11 of 12 shipped bounds still resolve no named owner; `CONSULT_DEADLINE_MS` now does, so the queue row's count is stale by one. | 11 × `/usr/bin/rg -l -F` rc 1 with `DEFAULT_NEIGHBOR_LIMIT` rc 0 as control · rev-assurance |
| C4 | pass | tools/binding-check.mjs:234 | Exact case name, single match and `passed` status bind the declared inventory to the gate's own run, so a rename, deletion or skip reddens it. | `pnpm binding:check` 396/396, 35 required + 11 lifecycle + 9 meaning, 5 controls · rev-assurance |
| C5 | fail(med) → deferred | docs/claims.md:72,89 | Two shipped claims name `none` and say `deferred` in the disposition, but neither cites a `.agent/deferred.md` row and no such row exists — u15 R2 requires the citation. The shortfall is honest in shape, untracked in substance. | `/usr/bin/rg -n -i 'proof-RPC\|traceFailure\|failure copy' .agent/deferred.md` rc 1; `.agent/contracts/m5u15.md:39-41` · rev-assurance + MAIN |
| C6 | fail(low) → deferred | .agent/contracts/m5u13.md:102 | u13's firing record names its perturbation, command and rc but no base revision, and `0d5f4c1` omits base `3c4c17c`. Two reviewers disagreed; the `fail(med)` graded pre-floor commits against a rule whose own floor is `2592828`, so the correctly-scoped `fail(low)` stands. | `git show -s --format=%B 0d5f4c1 \| rg -F 3c4c17c` rc 1, control `32c6a84` rc 0; trailers 23/23 post-floor (MAIN) · rev-assurance-2 |
| C7 | pass | .agent/contracts/m5u7.md:66 | Answer-path expectations are contract-owned: E9 owns the bag-derived bytes, D4 reassembles them independently and A2 term-compares the live Prolog result. The one self-asserting fixture is the humanizer label, queued with its check. | `clinical-differential` + `clinical-answer-live` 10/10 rc 0; exception at `.agent/deferred.md:134` · rev-assurance-2 + rev-assurance |
| C8 | pass | .claude/rules/gate.md:13 | Every report made under the roll-call rule discloses its skipped lanes; the three bodies a naive census flags predate it and each names the exact command it ran. | post-floor misses 3, all cleared on reading — `a0d43e2` "Not run: `pnpm gate`", `d44493f` "Gate not rerun", `b0b05f7` "still deferred" · rev-assurance-2 + MAIN |
| C9 | pass | .agent/contracts/review-implement.md:106 | No live skip, xfail or only marker and no post-`7e2f80` case deletion; all 7 tier changes ADD a declaration and none lowers one. | marker sweep rc 1 with a named-case control at 1; `git diff 7e2f80^..HEAD -- tests` removed-cases rc 1 · rev-assurance-2 |
| C10 | fail(low) → deferred | .agent/deferred.md:92,157 | All 51 rows carry a checkable `Accept:`, but two look already satisfied in the tree — the boot retry control ships and `BOOT_DEADLINE_MS` is armed — and neither was ever graded against its own acceptance text. The boot-deadline row expects `code: 'worker'` where `src/engine/client.ts:221` emits `code: 'boot'`, so row and implementation disagree. | parser 51/51 `Accept:`; boot suites rc 0, 42/42; `/usr/bin/rg -Fn "BOOT_DEADLINE_MS" src/engine/client.ts` → :40,:221,:231 · rev-assurance-2 + MAIN |

## u16 close — free-text intake

Fixed check set `.agent/contracts/review-u16.md`, 14 rows written before reading, graded over
the shipped surface at `c7c6b71`; fixes landed at `efcf977` and were re-reviewed against their
acceptance checks alone. **Closed: 14/14 adjudicated, none open** — 11 `pass`, 3 `fail(low)`
fixed in place (U16-C1, U16-F1, U16-F2). Five `reviewer` teammates, one per lens, each in its
own worktree: reviewer-7 (X), reviewer-8 (C), reviewer-9 (G), reviewer-10 (I), reviewer-11 (F);
MAIN held the security rows (M). The per-kernel reviews before each sub-unit commit
(reviewer-2…6, MAIN on u16e) are recorded in the u16b–u16g commit bodies.

Register entries outside the acceptance contract, expired with the report: R-G1a — toolchain
pins, CI semantics and the manifest-version numeral are documentary, not graded by any gate
step (off the answer path, demo-tier waiver); R-G1b — gold chronology (P1) and ledger closure
are process facts no gate proves.

| id | verdict | source | finding | evidence |
|---|---|---|---|---|
| U16-X1 | pass | src/intake/service.ts:121 | Every shown intake recommendation is rendered from the `Rule` the engine derived for that id in that run; no artifact, judgment or fixture text reaches a row. | `pnpm exec vitest run tests/intake-{service,citation,controller}.test.ts tests/intake-panel.dom.test.ts` 106/106 incl. live cited-clause erasure · reviewer-7 |
| U16-X2 | pass | src/intake/judgment.ts:127 | The judgment selects shipped rule ids and locally cut candidate slices alone; provider-authored strings never render. | chunker/judgment/gaps/select/client suites 201/201, 750-case grounded-gap property + independent oracles · reviewer-7 |
| U16-X3 | pass | src/demo/DemoController.svelte.ts:187 | Browser, Worker and probe share one artifact digest and one `buildRequest`; query, proof and derivation share one settling queue, gated on boot. | vocabulary/request/worker/queue/boot-gate suites 145/145 · reviewer-7 |
| U16-C1 | fail(low) → fixed | README.md:108 | Three claims overstated behaviour: a missing proxy reads as a service failure through Vite, not "did not respond"; a section "yes" selects only pain-compatible unconditional rules; overflow also counts over-long tokens. | witness `wt/reviewer-8` `cbb14b0` 3/3 red at `c7c6b71`; re-review at `efcf977`: all three pass (replacement bytes matched, fixed locale functions executed, proxy state reproduced) · reviewer-8 |
| U16-C2 | pass | tests/intake/report.json | Every live-probe number quoted in README, `proof.md`, `deferred.md` and the commit bodies re-derives from the replay + report. Browser-session counts from `pnpm intake:live` are live, not fixture-backed, and are reported as such. | independent recount of 30 cases / 36 arms: 27/30, 143/240, 143/163, 95+2, 15/22, h26+h30; replay 4/4 · reviewer-8 |
| U16-G1 | pass | package.json gate | Each answer-path guarantee maps to a gate check that fails on its violation; keyed/live and reproduction lanes are named out of the gate. | intake suites 472/472; ten planted violations → ten rc 1 refusals (57 failing cases); `kb:asset-check` section-empty control fired · reviewer-9 |
| U16-G2 | pass | src/intake/IntakePanel.svelte | Proxy down, stale vocabulary, rate limit, engine not booted and all-rules-not-derived each reach their own honest state — never a no-match or a recommendation. | `tests/zz-review-failure-states.dom.test.ts` 6/6 on `c7c6b71` (`wt/reviewer-9` `3e21deb`) · reviewer-9 |
| U16-I1 | pass | git log 43a5da8..d939de0 | Every kernel sub-unit commit records a red witness with revision + command; the sampled u16c witness reproduces red at `5f6a807` and green on the shipped chunker. | chunker suite rc 1 `Cannot find module` → 53/53 with the shipped module · reviewer-10 |
| U16-I2 | pass | .agent/contracts/m5u16.md:504 | The four pre-existing grader re-pins keep every assertion, reproduce their recorded firings, and carry the user's explicit approval; nothing skipped, deleted or demoted. | originals over `c7c6b71` 23 fail / 19 pass incl. all four firings; shipped 42/42; transcript answer `Approve all four (Recommended)` · reviewer-10 |
| U16-I3 | pass | tools/binding-check.mjs | `REQUIRED` names 31 intake answer-path cases and `LIFECYCLE` 18 intake terminal states; each occurs once, passes, and fails under a behavioural control. | 150/150 baseline; mutant archive → all 49 named cases fail · reviewer-10 |
| U16-F1 | fail(low) → fixed | README.md:97 | README intake steps bundled two user actions per sentence. | re-review at `efcf977`: one instruction per step/sentence, old anchors rc 1 · reviewer-11 |
| U16-F2 | fail(low) → fixed | .agent/spec.md:125 | `spec.md` stated refusal as "hatch or empty match set" against the three-outcome contract; the resume note went stale; `ActiveRun.query` was stored but never read after the engine queue replaced the chain. | re-review at `efcf977`: F2a + F2c pass; F2b cleared by the close edit to `Tasks` · reviewer-11 |
| U16-M1 | pass | worker/index.ts | The key reaches only the Worker's SDK client and the keyed probe; it is absent from every response, log, commit and bundle, and the SDK stays out of `src/` + `dist/`. | key-file control 1 match; HEAD tree, `git log -p 969c96f..HEAD`, `wip/u16-review`, `dist/`, `kb/generated/`, `.scratch` logs → 0; SDK only in `worker/index.ts` · MAIN |
| U16-M2 | pass | eslint.config.js:20 | `audit:check`, `secret:check` (`**/*`) and ESLint's `security/*` + `no-unsanitized/*` rules cover `worker/` at `--max-warnings=0`; all green at the closing commits. | `eslint --print-config worker/index.ts` resolves the security rules; gate rc 0 at `c7c6b71` + `efcf977` · MAIN |

## ann close — answer-panel annotations

Fixed check set `.agent/contracts/ann-review.md`, 16 rows written before reading, graded over the
shipped surface at `ee2a52b`. **Closed: 16/16 adjudicated, none open** — 7 `pass`, 9 `fail`, each
fixed in place, user-ruled or recorded as history, with the fixes' red witnesses in
`ann-review.md` `## Red witnesses of the fixes`. Five `reviewer` teammates, one per lens, each in
its own worktree at `ee2a52b`: reviewer-12 (R), reviewer-13 (C), reviewer-14 (G), reviewer-15
(V), reviewer-16 (K); MAIN held the security row (S1). Behaviour fixes were re-ruled by MAIN's
rerun of their witnesses; text fixes got one re-review round by reviewer-17 against their rows
alone. ann-u3's kernel contract had no consultant before code: consultant-4 reviewed it late
against `Decisions` and the shipped panel, recorded as late, never as pre-code.

Register entries outside the acceptance contracts, each fixed in place: RG1 a `contentSites`
comment in `tools/kb/clinical.mjs` quoted a stale site census (reviewer-12); consultant-4's
contract-text defects in `ann-u3.md` — state names `failed`/`ready` that `MarksState` lacks, the
retired prototype path, `solutions` optional with default `[]`, an unused `chatCardSolutions`
key, the two-level grade join, a blanket U1–U5 red witness its own record contradicts, and U7
crediting `pnpm visual-qa` with rows its states never waited for (the lane now holds each answered
state until `details.mark-goals` shows and opens it on the first answer); `spec.md` `Decisions`
called the answer spine untouched though the user ruled its per-sentence derivation
(reviewer-16 lead).

| id | verdict | source | finding | evidence |
|---|---|---|---|---|
| ANN-R1 | pass | tools/kb/proof.mjs:96 | `clinical_marks/3` + `clinical_derived/2` take the first derivation per gate sentence, read top-level `node/3` items alone, refuse every unresolved branch per document and order groups by the answer. | `pnpm exec vitest run tests/marks-live.test.ts` 13/13 at `ee2a52b` · reviewer-12 |
| ANN-R2 | fail(low) → fixed | src/questions/marks.ts:405 | A document whose marks did not return erased its grade-run boundary: sources `[a,b] → [a]` with `b` missing read `[a] → [a]`, hiding `a`'s grade on the new run's first statement. Run identity now follows the statement's answer documents, marks returned or not — as the U1 oracle (`tests/marks-readings-live.test.ts`) already did. | `tests/marks-run-boundary.test.ts` RED at `ee2a52b` (`wt/reviewer-12` `dfe4c38`), green fixed; marks-view 405/405 unchanged · reviewer-12 + MAIN |
| ANN-R3 | pass | src/demo/DemoController.svelte.ts:313 | The marks goal queues before the trace under `DEMO_BUDGET`; a newer run or dispose aborts it, a queued abort never dispatches, a stale outcome never lands. | `pnpm exec vitest run tests/marks-controller.test.ts` 23/23 at `ee2a52b` · reviewer-12 |
| ANN-R4 | pass | tools/kb/clinical.mjs:226 | The leading-qualifier lift, its three build refusals and the renderer match ann-u2; every rendered answer stays byte-identical. | `tests/qualifier-slot.test.ts` 18/18 at `ee2a52b` · reviewer-12 |
| ANN-R5 | fail(low) → fixed | src/demo/AnswerPanel.svelte:54 | R2's defect, rendered: the panel showed no grade on the first statement of the new run. Same fix; the panel still derives nothing itself. | `tests/marks-run-boundary.dom.test.ts` RED at `ee2a52b` (`wt/reviewer-12` `dfe4c38`), green fixed · reviewer-12 + MAIN |
| ANN-C1 | fail(med) → fixed | README.md:54 | CS1: README read row absence as KB absence, though the grade-once rule leaves 13 live statements without a row while their documents keep both grades. CS3: ann-u2's Q3 survivor subtotal read 31 for lines 164–189, its own receipt 33. CS4: `dea0afc`'s body says no gate step reads the spec, but `spec:check` + `spec:lint` do — history, corrected here and in the closing commit. | `wt/reviewer-13` `b5c0cf3` `tests/reviewer-13-claims.test.ts` 13 live counterexamples at `ee2a52b`; README + `ann-u2.md:118` rewritten; re-review: CS3 pass, CS1 residual fail(low) — no row while the marks load still read as KB absence → the README ties absence to the settled `Prolog goal behind these annotations` disclosure · reviewer-13 + reviewer-17 + MAIN |
| ANN-C2 | fail(med) → fixed | src/i18n/en.ts:344 | The notice said the knowledge base returned no annotations, while `missing` also counts marks that returned unusable, and a statement shared with a good document keeps that document's marks. Wording ruled by the user: the annotations could not be shown, and no statement shows annotations from the documents concerned, in both locales. | `wt/reviewer-13` `b5c0cf3` `tests/reviewer-13-copy.dom.test.ts` 4/4 RED at `ee2a52b`; consultant-4 D2 found the same independently; re-review pass · reviewer-13 + consultant-4 + reviewer-17 + user |
| ANN-G1 | pass | src/questions/service.ts:106 | Marks run the generated catalog goal and read live proved annotation heads, never stored fixtures; the goal helpers are read-only. | `tests/marks-live.test.ts` 13/13 incl. the assumed-head and static-assertion controls · reviewer-14 |
| ANN-G2 | fail(med) → fixed | tools/kb/proof.mjs:117 | An alternative entity whose noun is `none` collided with the term's no-alternative sentinel: the decoder read no alternative and no notice showed. Remedy diverges from the reviewer's (keep the noun): such a sentence now fails its document, as an interval anchor `none` already does, so the notice shows and no term shape or graded fixture moves. | `tests/marks-admitted.test.ts` G2 RED at `ee2a52b`; reviewer-14's own witness `wt/reviewer-14` `09fc7a2` `tests/marks-guarantees.review.test.ts` · reviewer-14 + MAIN |
| ANN-G3 | fail(med) → fixed | tools/kb/proof.mjs:80 | The build carries any residual antecedent conjunct into a premise, and the evaluator assumed whatever a premise held: `, fail` appended to rec03 S2's bodies still answered rec03 and returned its marks. An assumption now stands in for a schema relation alone (`schema_goal/1`); all 451 shipped premises are schema relations. | `tests/marks-admitted.test.ts` G3 RED at `ee2a52b` (reviewer-14's assertions, `09fc7a2`), green fixed · reviewer-14 + MAIN |
| ANN-V1 | pass | .agent/contracts/ann-u1.md:231 | Each new suite carries a behavioural red witness on a recorded revision and command, or a declared base-GREEN status; the sampled marks-view witness reproduced 405/405 RED at `49a7727`. | `pnpm exec vitest run tests/marks-view.test.ts` at `49a7727` rc 1, at `ee2a52b` 405/405 · reviewer-15 |
| ANN-V2 | fail(med) → user-approved | tests/demo-api.test.ts:33 | `DECLARED_MEMBERS` gained `marks` with its original firing recorded but no user approval. The user approved the re-pin; `Decisions` records it. | original pin over `ee2a52b` 1/2 RED, `expected [ 'cancel', 'constructor', …(12) ] to deeply equal [ …(11) ]` · reviewer-15 + user |
| ANN-V3 | pass | .agent/contracts/ann-u3.md:83 | The Q3 and U1 Stryker reports match the shipped bytes at default operators; no timeout or zero-test survivor is credited; every non-kill sits inside a ruled class; the migrated mutants still plant their defects. | retained JSON Q3 214 = 155 + 47 + 12, U1 497 = 272 + 168 + 57; `pnpm mutate 'inv questions-u4-port: service accepts case-folded ids'` killed · reviewer-15 |
| ANN-K1 | fail(low) → fixed | src/i18n/en.ts:3 | The catalog's comments still prescribed the retired 20/25-word sentence caps. | `rg -Fn 'to 20 words per sentence'` → `src/i18n/en.ts:4` at `ee2a52b`; rc 1 after the fix; re-review pass · reviewer-16 + reviewer-17 |
| ANN-K2 | fail(med) → fixed + recorded | .agent/spec.md:193 | F1 the facts rows' owed live review sat under a ticked row → its own open `owed (user)` row; F2 `waves.md` omitted `wt/tester-6` `c7c0943` → listed with the review witnesses; F3 `5124d88` and `dea0afc` skipped the decisive gate — history, their trees gated green by the next commit; F4 ann-u3 had no consultant before code — compensated by consultant-4's late review. | `rg -Fn 'the live review is owed to the user' .agent/spec.md` → :194 under ticked :193 at `ee2a52b`; `rg -Fn 'wt/tester-6' .claude/rules/waves.md` rc 1 at `ee2a52b`; re-review F1 + F2 pass · reviewer-16 + consultant-4 + reviewer-17 |
| ANN-S1 | pass | src/demo/AnswerPanel.svelte:146 | Every untrusted input the scope reaches ends in an escaping or fail-closed sink: Svelte text nodes only, no `{@html}`; the marks goal is catalog text chosen by id, budgeted; the chat allowlist admits neither new predicate; the build reads the vocabulary from the verified in-memory bag; an error shows its code, never the worker message. | `rg -c '@html' src` rc 1; `svelte/no-at-html-tags` + `no-unsanitized/*` = 2 on the panel; `src/engine/readonly.ts` unchanged since `5700e6c` · MAIN |

## graph overhaul — IMPLEMENT (open until r1)

Rows a unit leaves for a non-author ruling before the phase closes; r1's fixed check set joins
them here.

| id | verdict | source | finding | evidence |
| --- | --- | --- | --- | --- |
| GI-1 | fail(med) → fixed | .agent/contracts/g2r.md | Stryker S170–S173 are `specified` survivors with no killing test: the pristine producer refuses the inherited-range input (W2) by name, while the mutants project it into the `wait` payload. Non-author ruling (consultant-12): the carve-out does not discharge a `specified` ruling — `CLAUDE.md` `Engineering` asks for the missing test — so W2 and the earlier-sentence referent each get a red-first case expecting the faithful projection, and the readers are repaired (`Tasks` g2r) before r1 closes; the queue row's `Accept:` must not close on a claim that upstream never emits the shape. W2TEXT, ORDER and CREDIT pass: the contract states the refusals truly and S170–S173 stay uncredited. | consultant-12 DEFER + ACCEPT `fail(med)` (`CLAUDE.md:52,60`; bag `README-dist.md:490–494,524–529` the schema oracle); W2 probe against `b54372d`: `NetworkError: range-inherited:1#1: line 11 belongs to no occurrence`, fresh-low control `occurrences:1,ranges:1`; ORDER probe `FrameError: line 12: id names order-earlier:1`; fixed at g2r: G2R-D1…D10 (blind, `tester-10`, `wt/tester-10` `5047771`) each RED on `60f2217`, green on the repaired readers (`.agent/contracts/g2r.md` `## Red witnesses`); S170–S173 killed, each failing G2R-D2 on replay; D7 → `.agent/contracts/mnt5-stryker.md` `## g2r` (114 of 236 killed; every mutant left alive or hanging ruled by consultant-12 r3–r5, each `specified` one killed by a G2R-R or G2R-Q case) |
| GI-2 | open | .agent/contracts/n3.md | Stryker survivor `src/questions/scope.ts:10:16` OptionalChaining (`?.[1].trim`): MAIN reads it equivalent, since `(.+)` always participates and group 1 is never undefined; the ruling by someone other than the test's author is owed (consultant, r1) | `STRYKER_SUITE=tests/scope-span.test.ts STRYKER_MUTATE=src/questions/scope.ts pnpm stryker` → 16 killed, 1 survived |
| GI-3 | open | .agent/contracts/g4i.md | Stryker survivors Y1–Y7 of `tests/layout-budget-layers.dom.test.ts` over `tools/layout-budget/p1.mjs` (`.agent/contracts/mnt5-stryker.md` `## g4i`): MAIN reads all seven equivalent; the ruling by someone other than the test's author is owed (consultant, r1) | `STRYKER_SUITE=tests/layout-budget-layers.dom.test.ts STRYKER_MUTATE=tools/layout-budget/p1.mjs pnpm stryker` → 243 killed, 1 timeout, 7 survived |
| GI-4 | open | .agent/contracts/g4d.md | g4h's rulings in `## K3 qualification state (g4h)`, `## K4 state (g4h)` and `## Spike state` — S2, S4 and S3a as adopted, the best standing fan and its 4-pixel evidence, heads in a whole scene, a view's slab requirement, the label, gesture, response-frame and GL-inventory predicates, the readback find, the gold's resolution, the curve's butt ends and their stated limit, a solid without a colour, the curve-slab flag's limit, the run-of-record rule, the C2 runner's design, the spike revision rule — are MAIN's own pass (the session had no `scientist` lane); the independent appraisal is owed before g4d's ruling rests on them (scientist, r1) | `pnpm layout:budget --fidelity --arm canvas` + `pnpm layout:budget --fidelity --arm glref` on the panel display → both exit 0; Canvas repeatability 56/56 and the reference rasterizer 60/60 on six cells; 204 control lines refused n of n |
| GI-5 | open | .agent/contracts/mnt5-stryker.md | Stryker survivors H1–H101 of the g4h harness suites (`## g4h`): MAIN, the cases' author, reads each as equivalent, open or specified; the ruling by someone other than the author is owed, the 23 `open` rows first (consultant, r1). Cases F32–F50 and two rows of S16 + S17 were written by MAIN alone from the contract: their blind `tester` pass is owed too | region runs of `tests/layout-budget-fidelity.test.ts` (`STRYKER_SUITE` + `STRYKER_MUTATE=tools/layout-budget/<file>.mjs:<a>-<b> pnpm stryker`) → 1,185 killed, 407 survived, 34 timeout, 17 uncovered, 5 killed by a case's own timeout of 1,648; the other 119 and every new case by the narrowed runs each section names |
