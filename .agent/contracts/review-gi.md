# review-gi — closing review of the graph overhaul + n30 (r1)

Fixed BEFORE the reading. Target = the SHIPPED SURFACE at the closing commit (user ruling: judgment review reads the working tree,
never a commit range) as this scope left it; orientation diff `git diff daa7191^..HEAD`. MAIN leads with the build in context
(`late.md` `Review`); the blind MAINTAIN code review follows. Verdicts `pass` / `fail(low|med|high)`; a behavior finding earns its fix
once a red test proves it and that test's value traces to a contract or an independent oracle; findings bind to the unit contracts, the
rest = register entries. Rows → `.agent/review.md` `## graph overhaul`.

| id | lens | slice | check |
|---|---|---|---|
| R1 | correctness/spec | `tools/kb/frames.mjs` | one frame per sentence variant, chains, guards and earlier-sentence referents as g1 + g2r state; nothing read from text |
| R2 | correctness/spec | `tools/kb/network.mjs`, `network-tables.mjs`, `network-codebook.mjs` | buckets, starts, payload, line identity, records and refusals as g2 + g2r + g3 + g7 state |
| R3 | correctness/spec | `tools/kb/{clinical,proof,catalog}.mjs` | the run context (n1) and the record reads (n2): one date per run, restored on every surviving exit; `derived` decided by the stored guards alone |
| R4 | correctness/spec | `tools/kb/{layout,build,build-cache,check,release}.mjs` | layout determinism, closure keying, asset re-derivation as g4 + kbc state |
| R5 | correctness/spec | `src/engine/` | context validated, frozen, wrapped and refused by name (n1); the read-only guard admits reads alone |
| R6 | correctness/spec | `src/demo/DemoController.svelte.ts`, `src/questions/{records,scope}.ts` | queue order, states, late writes and failure notices of n3, n4, n5 |
| R7 | correctness/spec | `src/demo/AnswerPanel.svelte`, `src/questions/ScopeExclusions.svelte`, `src/App.svelte` | the date control, the exclusion line and the superseded group as n3 + `Decisions` state |
| R8 | correctness/spec | `src/chat/`, `server/` | the turn's date, its records and the exclusion line as n4 states |
| R9 | correctness/spec | `src/provenance/{CorpusBrowser.svelte,superseded.ts}` | marks from the undated read, its failure notice everywhere (n5) |
| R10 | correctness/spec | `src/network/{canvas,view,motion,pattern,strokes,paint,geometry,focus}.ts` | R1–R6, Y1–Y5, input, motion and lifecycle as g4 states |
| R11 | correctness/spec | `src/network/gl/` | U1–U7, admission, loss, latch and capacity as g4 `### Geometry backends` states |
| R12 | correctness/spec | `src/network/{model,names,light}.ts`, `NetworkController.svelte.ts` | M1–M8 and P1–P9 as g5 states |
| R13 | correctness/spec | `src/network/*.svelte` | the page, its notices, its keyboard and touch paths and its landing as g5 + g6 state |
| R14 | correctness/spec | `vite.config.ts`, `tools/{offline-sw,bundle,licences}.mjs` | the lazy set, the precache and the licence notice hold for the network's chunks |
| S1 | claim soundness | README | every claim true of the shipped app at its strength |
| S2 | claim soundness | `.claude/rules/` | every claim the scope added or edited states what the tree shows |
| S3 | claim soundness | `.agent/spec.md` `Decisions` | every entry built with its acceptance green, or a `.agent/deferred.md` row with its reason |
| S4 | claim soundness | `src/i18n/{en,ja}.ts` | page copy says what the page does, in both locales |
| S5 | claim soundness | unit contracts + commit bodies | results quoted at the strength of their record; assumptions declared (co-presentation, C2's floor, one host) |
| G1 | guarantee-vs-claim | trace | a trace draws what the live proof cites and nothing else |
| G2 | guarantee-vs-claim | polarity | no line, item, row, label or note reads as a claim its source denies |
| G3 | guarantee-vs-claim | coverage | nothing the KB holds disappears, counted per sentence and reachable on the page |
| G4 | guarantee-vs-claim | failure honesty | every read or drawing that can fail reaches its own notice; none reads as "none" |
| G5 | guarantee-vs-claim | lanes | what `gate.md` says each lane proves equals what its code grades; each lane's stated limits hold |
| V1 | verification integrity | suites | each suite the scope added has a behavioral red witness on a recorded revision, or declared base-green credit |
| V2 | verification integrity | pins | every edited graded case, digest, allowlist or timeout is named in `Decisions` with its original firing |
| V3 | verification integrity | survivors | every mutation survivor carries a non-author ruling; no `specified` one stands without its case |
| V4 | verification integrity | tiers | no skip, xfail, deletion or demotion without its row; the acceptance suite whole and green |
| K1…Kn | `CLAUDE.md` conformance | `## Conformance clauses` | one row per clause that binds a tracked file: its check runs + fires, or judgment holds it by reading |
| M1 | security (MAIN alone) | page | untrusted text (chat events, web sources, goals, solutions, assets, `?q=`) traced to every sink |
| M2 | security (MAIN alone) | engine | a model-written goal reaches no write, no builder, no context change; a trap retires the worker |
| M3 | security (MAIN alone) | bridge | origin, method, size, turn ownership and child arguments of `server/chat.mjs` |
| M4 | security (MAIN alone) | intake + CI | the release intake's checks, `campaign.yml`'s command input, pinned downloads, secrets |

## Conformance clauses

`CLAUDE.md` clauses that bind a tracked file, each with what decides it.

| id | clause | decided by |
|---|---|---|
| K1 | `.gitignore` current: generated data, caches and scratch untracked | `git ls-files -ci --exclude-standard` empty; `git status --ignored` read |
| K2 | gate command = the full chain `.claude/rules/` records; every purpose-built check ships its firing | `tests/inventory.test.ts`; each step's control in its success line |
| K3 | `.claude/rules/`: valid `paths:`, bare files small, area-bound law behind a glob, no origin stories | globs resolved against `git ls-files`; reading |
| K4 | agent text: one-token symbols, no provenance, no obsolete text | symbol scan over the scope's files; reading |
| K5 | human-facing text in the ASD-STE100 register | `copy:check`, `readme:check`; reading |
| K6 | comments = the why alone; one definition per fact | reading of `src/network/`, `tools/kb/`, the lanes |
| K7 | `.agent/spec.md`: five sections, `Tasks` format, superseded text dead | `spec:lint`, `spec:check`; reading |
| K8 | `.agent/deferred.md`: an acceptance check a row, index current | `claims:check`; every row holds `Accept` |
| K9 | template files stay copies | `cmp` against the template source |
| K10 | a tier per unit contract; a commit per unit, subject `<scope>: <cause> → <fix>` | contract heads; `git log` |
| K11 | cleanup: no stale artifact, dangling symlink or retired prototype left | `git ls-files -s` symlinks; d1's removals |
