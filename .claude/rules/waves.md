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
- The branches held as evidence, each beside the record that cites it → `.agent/contracts/evidence-branches.md`: never
  rename one; a close adds its own there.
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
