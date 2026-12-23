# Wave bindings

Project bindings on `CLAUDE.md` `Teammates` and the host file's teammate law it names. Mechanics
live there; these are this repo's deltas.

## Artifacts

- `.agent/contracts/` = committed. Anything a later unit dispatches from lands there —
  acceptance contracts, fixed check sets, verdict tables. The M1 + M5u1/u2 contracts and every
  historical review live under `.agent/archive/`.
- `.scratch/` = gitignored, working state alone. The teammate law's worktree close captures
  worktree content, not `.scratch/`, so a durable artifact must be committed to survive.
- Reports go to `.scratch/agents/<name>.md`; the roster is `.scratch/agents/roster.md`.

## Worktrees

- A wave that writes code takes one worktree per teammate at `.scratch/worktrees/<name>`; an
  analysis-only wave takes none and reports into `.scratch/agents/`.
- Toolchain env = the worktree's own install: `pnpm install --frozen-lockfile --offline` in the
  worktree hard-links every package from the shared store (475 packages in 0.45 s). Never
  symlink the primary's `node_modules`: pnpm records the tree that installed it, so
  `verifyDepsBeforeRun: error` refuses every `pnpm run` in another tree with
  `ERR_PNPM_VERIFY_DEPS_BEFORE_RUN` — "The workspace structure has changed since last install",
  whatever its lockfile.
- **`kb/generated` must be a real directory in the worktree, never a symlink.** Vite resolves
  a symlinked id to its real path and then refuses it for sitting outside the worktree root:
  every suite pulling a generated asset into the import graph fails to COLLECT with
  `Denied ID …/kb/generated/…json?url&no-inline`, which reads like a broken test rather than a
  broken harness. `NODE_OPTIONS=--preserve-symlinks` trades it for a pnpm resolution failure.
  Seed it with `cp -a --reflink=auto kb/generated <wt>/kb/generated` — 501 files, 29 MB,
  no disk cost on btrfs. The copy is a snapshot: a worktree whose suite depends on freshly
  built KB bytes gets re-seeded after MAIN's `kb:build`.
- **A cited teammate branch survives the close** (ruling on the teammate law's worktree close,
  which removes worktrees + branches): its tip stays in **branch** form (`wt/<name>`), because every
  committed citation — contracts, ledgers, reviewer reports, `.agent/deferred.md` rows — names
  the branch. A close's branch sweep covers its own wave's roster alone; renaming a cited branch
  invalidates the record it was preserving.
- **Evidence refs live on `origin` under their own names** (user ruling at the machine move):
  every `wt/*`, `wip/*` and `worktree-agent-*` branch and every tag that move found, so a
  citation outlives the machine. A later close pushes the evidence branches it keeps with the
  user's go. A clone gets the tags but holds the branches as `origin/<name>` alone; restore the
  cited form with
  `git fetch origin '+refs/heads/wt/*:refs/heads/wt/*' '+refs/heads/wip/*:refs/heads/wip/*'
  '+refs/heads/worktree-agent-*:refs/heads/worktree-agent-*'`.
- **An evidence branch is no holding branch** (ruling on `CLAUDE.md` `Execution` Git, whose
  `wip/<topic>` + `wt/<name>` holding branches end each session merged back or named in `Tasks`):
  a branch the ruling above keeps stays under its own name whether its work landed by squash or
  never lands (a probe, a red suite, a review witness); the records that use it cite it, and
  `Tasks` never lists it, because `Tasks` holds open units alone. A branch whose work is still to
  land is a holding branch: a `Tasks` row names it until it lands.
- Surviving evidence branches, cited by the ledger, contracts, commit bodies and queue rows —
  never rename one: `wt/rev-arch` `1e89286` (A8), `wt/rev-graph` `ace618a` (G3),
  `wt/rev-assurance` `5c97965` (C2); u16 red suites `wt/tester-1` `4da48b3`, `wt/tester-2`
  `b9278ac`, `wt/tester-3` `7ab6142`; u16 review witnesses `wt/reviewer-3` `40fd9d6`,
  `wt/reviewer-4` `897a0a6`, `wt/reviewer-5` `abf51f8`, `wt/reviewer-6` `24acbd0`,
  `wt/reviewer-8` `cbb14b0`, `wt/reviewer-9` `3e21deb`; `wip/u16-review`, the per-sub-unit
  review snapshots the u16 commit bodies cite. Chat request: red suites
  `worktree-agent-a890c938619fd3157` `8026d4e` (c1), `wt/chat-tester-2` `06483be` (c3),
  `wt/chat-tester-3` `fd876eb` (c2), `wt/chat-tester-4` `4bd88bc` (c4); gated snapshots
  `wip/chat-c1`…`wip/chat-c4`. Answer-panel annotations: red suites `wt/tester-4` `49a7727`
  (ann-u1; tests `df73961`, stubs at the tip), `wt/tester-5` `f64bb2d` (ann-u2), `wt/tester-6`
  `c7c0943` (ann-u3); closing-review witnesses `wt/reviewer-12` `dfe4c38` (R2/R5),
  `wt/reviewer-13` `b5c0cf3` (C1/C2), `wt/reviewer-14` `09fc7a2` (G2/G3).
- n30 ITERATE build branches, each cited by a `proto(n30 …)` commit body: `wt/builder-1`…`wt/builder-10`
  (round-1 variants, removed from the tree), `wt/builder-11` + `wt/builder-11-r2` (integrated page),
  `wt/builder-12` + `wt/builder-12-r2` (combined graph).
- Graph overhaul PROTOTYPE variant branches, each cited by the `proto(graph g1)` commit body:
  `wt/builder-13`…`wt/builder-27`, one per variant in `prototype/graph-overhaul/variants/`.
- Graph overhaul ITERATE round-1 layout branches, each cited by the `proto(graph r1)` commit body:
  `wt/builder-28` `0d7c7a3` (i2), `wt/builder-29` `de6052f` (i3).
- Graph overhaul ITERATE round-2 content branches, each cited by the `proto(graph r2)` commit body:
  `wt/builder-30` `08aa170` (j1), `wt/builder-31` `cdb4266` (j2), `wt/builder-32` `7ea4603` (j3),
  `wt/builder-33` `63adf71` (j4), `wt/builder-34` `1e454cc` (j5), `wt/builder-35` `56ec723` (j6),
  `wt/builder-36` `7ef3adf` (j7).
- Graph overhaul ITERATE round-4 entry-point branches, each cited by the `proto(graph r4)` commit body:
  `wt/builder-37` `e57c479` (k1), `wt/builder-38` `4a202e5` (k2), `wt/builder-39` `f2ecfff` (k3).
- Graph IMPLEMENT orientation spike branches, each cited by `.agent/contracts/gi-orientation.md`:
  `wt/builder-40` `21eb2d0` (S-G4 run context, mechanism `cf3fd3e`), `wt/builder-41` `8ccee0f`
  (S-G2 layout + labels); suites `wt/tester-8` `2a8fd33` (characterization, merged `35bbb06`), `wt/tester-7` `cd5e569`
  (acceptance, merged per unit as each turns its cases green).
- Graph IMPLEMENT unit suites, each cited by its contract's `## Red witnesses`: `wt/tester-9`
  `c985287` (g2 blind suite, `.agent/contracts/g2.md`), `wt/tester-10` `5047771` (g2r blind suite,
  `.agent/contracts/g2r.md`),
  `worktree-agent-a5f74faef169cbdab` `055f118` (g4 blind suite, `.agent/contracts/g4.md`),
  `worktree-agent-abb05350c55c78cb3` `ae88430` (g4b blind lane `pnpm layout:check`, same contract),
  `wip/g4c-probe` `f11b897` (g4c investigation probes, `g4.md` `### Results`), `wip/kbc-red` `574c46a`
  (kbc's red witness, cited by `00a7f8e`), `wip/n3-red` `42095fe` (n3's red witness, `.agent/contracts/n3.md`), `wip/g4i-red` `75491ed` (g4i's red
  witness, `.agent/contracts/g4i.md`), `wip/g4d-appraisal` `f33c6a0` (scientist-6's probes, `.agent/contracts/g4d-appraisal.md`),
  `worktree-agent-a26314cd562a23f56` (g4c blind suite `tests/layout-budget.test.ts`, test checkpoint
  `9024400`, same contract), `wt/tester-14` `0cae1a9` (its round-3 rewrite for the ownership windows
  and clock map, tests `44fe119`, stubs `3b55f04`, same contract), `wip/g4h-harness` `ffbbe78` (g4h's holding
  branch, squashed into its landing; reds `.agent/contracts/g4d.md` `## Red witnesses (g4h)`), `wip/g4h-png-tests`
  `b30ae24` (g4h's mutation-triage cases, reds F37 `9fab195` + F43 `c948820`, same contract), `wt/tester-15`
  `d13af31` (the blind K3 suite T1–T11, its T6 red = review GI-6, merged by k3u; `.agent/contracts/k3u.md`),
  `wt/tester-16` `fee9b80` (the blind g5 model suite, merged by g5b), `wip/g5b-red` `1baa30f` (g5b's reds: `9433df1`
  MAIN's cases, `1baa30f` the merged blind suite; `.agent/contracts/g5.md` `## Part 1 credit (g5b)`), `wip/k3u2-red` `9847adf`
  (k3u part 2's reds, `34ce478` then one commit per repair undone; `.agent/contracts/k3u.md` `## Red witnesses`),
  `wip/k3u3-red` `4397d24` (k3u part 3's reds: `81f983f` the GI-10 cases on `8c2a200`'s grader, then the rejected
  chord-only band; same section), `wip/k3u4-red` `8a7f4e5` (k3u part 4's red: F1.1 on part 3's fan order; same section), `wip/k3u5-red` `dc7dca0` (k3u
  part 5's reds: the part 5 cases on stubs; same section),
  `wip/k3s-red` `f9e350d` + `1ba8171` + `191eb30` + `9583d4d` + `4631351` (k3s's reds: the one-surface readers, round 2's
  readers, K1.7 + K1.8, T21, T25's coerced kind;
  `.agent/contracts/k3s.md` `## Red witnesses`), `wip/k3s-old-checker` `a964453` (S8: `0cc8d74`'s checker with the glsheet
  fixture alone, refusing a clean glsheet; same section), `wt/builder-44` `8aaa3dc` (spike C `gl2sheet`, `.agent/contracts/g4d.md`
  `## Arm C`), `wip/a8w-red` `8cf98d1` (a8w's red: the widened A8 with the layout route refused; `.agent/contracts/g5.md`),
  `wt/tester-17` `aaefb23` (c2r's blind suites `tests/layout-budget-{runner,trace}.blind.test.ts`, `.agent/contracts/c2r.md`),
  `wt/tester-18` `156617d` (c2m's blind suites `tests/layout-budget-{profile,input,layers,host-darwin,runner-darwin}.blind.test.ts`,
  merged as ruled, `.agent/contracts/c2m.md`), `wip/c2m-red` `abbcbb2` (c2m's red witness on stubs, same contract), `wip/c2i-red` `849a402` (c2i's reds,
  `.agent/contracts/c2i.md` `## Red witnesses`), `wip/t8b-red` `c15d7e8` (T8b's reds: `af962fb` the stub, `c15d7e8` B9; `.agent/contracts/c2r.md` `## T8b`), `wt/tester-19`
  `42e083b` (g4d part 1's blind U1–U3 suites, red on the stubs at `1b9cb8e`, merged; the reference at the tip), `wt/tester-20`
  `d653ca3` (the blind `webgl:check` lane: red on `5d2bc41` at `6392ef5`, red L13 on MAIN's adapter `9d0a5c2` at `d653ca3`, merged), `wip/g4d-closure-red` `4f0c75f` + `wip/g4d-closure-red2`
  `36a06f8` (lane (d)'s closure reds, cited by `d502376` + `e0292d3`), `wip/scr-red` `23b5397` (the reverted own-screen probe's red,
  cited by `487e8f9`), `wip/k3e-red` `cbe0fca` (k3e's reds, `.agent/contracts/k3e.md`), `wip/k3st-red` `53a5142` + `7071826` +
  `d5a3f04` + `30451da` + `eef9221` + `ede565b` + `2561dd7` + `1e88892` + `9114aed` + `d3603a5` + `0438c48` +
  `9fbbbcd` + `61ea8c8` + `dfa1d13` + `d781c42` + `bb97137` + `4141277` + `40232bb` + `7850465` + `1cbd512` + `5e99711` + `076a3f3` + `3867bb4` + `3180ccb` (k3st's pure gold, glref-styles, scene-gold, roster, whole-scene,
  other-positive, control-plant, state-plant, phase-plant, whole-scene style-plant, forced-2D and `layout:check` style-row reds,
  and stt's `STRYKER_TEST_TIMEOUT` red,
  `.agent/contracts/k3st.md` `## Red witnesses`), `wip/cig2-red` `88c9c50` (cig2's reds on the unfixed
  `tools/ci-gate.mjs`, cited by its landing commit), `wip/scf-red` `be0dfec` (scf's reds on a single-fetch stub, cited by
  its landing commit), `wip/b2r-red` `fbc5b02` + `c2278e7` (b2r's reds on the old-grade stubs, then on rev 2's checks;
  `.agent/contracts/b2r.md`), `wip/cgw-red` `fefafff` (cgw's red on the unfixed `tools/ci-gate.mjs`, cited by its landing
  commit), `wip/b3s-red` `a05b4a6` + `6ff7a78` + `e44fbb2` + `c500d07` (b3s's reds: the split's readers on the one-endpoint grader, P1 without a motion record; the onset read off one anchor; `.agent/contracts/b3s.md`), `wip/g5-part2` `ecc3254` (g5 part 2's rows on part 1's page, then its product and lane; `.agent/contracts/g5.md` `## Red witnesses`), `wip/g6-red` `c6710af` (g6's section, trace and citation reds on stubs; `.agent/contracts/g6.md`), `wip/g7-red` `350c982` (g7's
  build refusal on a stub; `.agent/contracts/g7.md`), `wip/g4dp2-red` `8dbb57b` + `538a48a` + `32b9657` + `e51e12d` (g4d part 2's pure-module and geometry-reading reds, `.agent/contracts/g4.md` `## Red witnesses`), `wt/tester-21` `a107e1b`
  (the blind move + style-state leg of `webgl:check`, red on the unstyled adapter, merged; same section).
- MAIN's units landed from branches, each cited by its landing commit: `wip/n1-palette`
  `c774baf`, `wip/n2-replay` `60a74c4`, `wip/n3-mutate-timeout` `2235854`, `wip/n4-artifacts`
  `49b1143`, `wip/n5-inventory` `ee0f5b2`, `wip/n9-comparison` `3cf1d13`, `wip/n11-copy-sweep`
  `ca26be9`, `wip/n12-frontmatter` `b52e01f`, `wip/n13-decoder` `eca6aca`,
  `wip/n17-index-control` `f312d8a` (revised on landing), `wip/n18-bounded-settle` `0d3ab54`,
  `wip/n19-review-page` `c1738c5`, `wip/n20-queued-cancel` `adaee3b`, `wip/n33-upstream-ui`
  `5a3e015`, `wip/n35-error-steps` `9936ffa`, `wip/skf-stryker-filter` `566b8c1` (red `c16f8af`), `wip/n5-corpus-marks` `2d81712` (red `wip/n5-red` `8a9dabb`), `wip/n4-chat` `c546689` (red `wip/n4-red` `72efa1c`), `wip/g5-page` `b5cc3f5` (g5 part 1; reds `89ae332`, `a979a19`, `0538d2e`, `76aaea8`, `8d8a898`, `93dcfd5`), `wip/c2m` `7a80779` (c2m; reds `wip/c2m-red` `abbcbb2` + M16's `f12c38e`), `wip/g4c-harness` `5c7529b` (+ the Cytoscape arm's bytes
  `wip/g4b-cytoscape-arm` `9819f7c`); the branches they re-applied stay too (`wip/m8-mutate-timeout`, `wip/m13-copy-sweep`,
  `wip/m14-frontmatter`, `wip/m15-artifacts`, `wip/f4-inventory`).
- Research probe branches held as evidence, worktrees removed: `wt/res-m1-1` `36cc56f`
  (swipl-wasm load/worker/terms/trace/perf/test/errors/deploy), `wt/res-m1-2` `5863141`
  (cytoscape layout/perf/test, axe, contrast, combobox), `wt/res-m2-2` `0a48b79` (every
  meta-interpreter, cap-completeness, oracle, clause-identity and budget probe),
  `wt/res-m2-3` `24d027e` (asset-shape, PDF-viewer, ladder-UI), `wt/res-nl-intake` `ae608ff`
  (free-text intake: vocabulary gap, BM25 recall, graph-vs-clause parity, ad-hoc goal
  fail-closed, concept grounding, topic routing — findings `.agent/archive/nl-intake.md`),
  `wt/res-u16-shape` `490dfcf` (u16 shape: skolem-normalized premise census, `clinical_rule/3`
  condition and modifier census — findings `.agent/archive/nl-intake.md` `O4 remeasured`).
- A probe branch also carries probe code `main` cannot hold. `wt/res-nl-intake`'s four `.mjs`
  probes fail `pnpm lint` under the typescript-eslint project service, which resolves every
  linted file through `tsconfig.json`; adding `.agent/` to the ESLint ignore list would be a
  grader change, which `.agent/law/late.md` `Engineering` reserves for its own unit, on evidence the
  check errs against its contract.

## Units + teammates

- **A check ships with its red witness in the unit's acceptance row, cited from the commit
  body.** The form is already in the tree: `19/20 RED at base `22053ef``, `5/9 RED at base
  `e71486e`` (`.agent/archive/contracts/m5u1.md:232`, `m5u2.md:216`), each beside the command
  that reproduces it — today `git show <sha>:<producer> > <producer> && pnpm kb:build && pnpm
  exec vitest run <suite>`. A base-GREEN case is declared in that same row with its reason, never
  manufactured, and stays uncredited until `pnpm stryker` (`tools/mutation/`, one suite per run)
  shows its suite killing default-operator mutants in the files it imports — the credit
  `.agent/law/late.md` `Engineering` names; `pnpm mutate`'s hand-written mutants are firing records, never
  that credit. Two shapes satisfy the revision half without a `git show`: a witness that stays
  inside the run, where the run IS the revision (`engine:check` under `ENGINE_CHECK_CONTROL`),
  and a differential that names its own arms (`pnpm binding:replay HEAD`). The residue this
  closes is a hand run written down with no revision and no command, which nobody can read back.
  The contract is the citable record; `.scratch/` is gitignored.
- **A path outside the teammate's own tree must be ABSOLUTE in the brief** — reports, roster and
  every other `.scratch/` target. The teammate law's briefs name files repo-relative, which
  resolves inside the worktree, while `.scratch/` sits in the primary tree; MAIN's own cwd also
  persists across Bash calls, so the relative form resolves against whichever tree the shell
  last entered and the write silently fails.
- Lagging teammate → send a **cost** directive at the FIRST flat poll, never a bare flush
  directive, which moves nobody: each finding = its verdict + one anchor, ship no detail
  sections, run one measurement pass per row, flush after every row. The brief's batch size is
  what it corrects.
- **A seeded progress counter must not contain the token it counts**: a header line quoting the
  counter's own pattern keeps it from ever reaching 0. Seed a row-anchored pattern —
  `^| R[0-9]* |.*| unknown |$` — and keep the bare token out of prose.
- **An agent that reads for a whole window and writes nothing is replaced, not steered**: the
  stall is the agent's, not the task's. The successor's brief opens by naming the predecessor's
  failure and demanding an `Edit` as its FIRST tool call. A successor that goes flat holding a
  complete mapping in its transcript moves on a directive naming a batch size: flush ≤20 rows per
  `Edit`, never one final write.
- **`cat >>` on a file already in MAIN's context re-echoes the WHOLE file back into
  context.** Append with the `Edit` tool anchored on the file's last line instead; it echoes
  nothing.

## Report grading

`node tools/validate-report.mjs <report.md> [--units N] [--verdict]` grades wave reports. Rows
are `| id | finding | evidence |`, and `--verdict` folds the verdict into the finding cell. A
reviewer brief carries ONE vocabulary: the cell opens `pass:` or `fail(low|med|high):`. The
grader also admits the `reviewer` role's own form — `pass`, or `finding <ids>
(blocker|major|minor)` — read as blocker = high, major = med, minor = low, so a reviewer
following its role grades clean. The `evidence` cell is where the evidence bar
(`.agent/law/late.md` `Review`, the teammate law's harvest) lands — a red test beside the contract
clause or independent oracle its expected value encodes, or the disputed bytes in `rg -Fn` form
plus `file:line` — so harvest rematches a row without opening its detail section. Grading needs a sibling
`<stem>.ids`. A seeded all-`unknown` skeleton exits 1 — that is what makes it a
deliverable-first counter. The Units table admits `-` in the `flags` and `depends` columns only;
every other column rejects it. A `\|` inside a cell is content, never a delimiter. No cell
carries a length floor (user ruling, `CLAUDE.md` `Authoring`): a placeholder, a missing verdict
or an evidence cell without a pointer is what fails. The retired floors — finding 40, evidence
8, unit acceptance 20 characters — fired `finding too thin (11<40 chars)` at `e9ffcb7` on an
11-character finding with 5-character evidence.

`.agent/review.md` is hand-maintained after its first shape; the committed ledger is the
source, and a generator is re-derived only for a bulk reshape.
