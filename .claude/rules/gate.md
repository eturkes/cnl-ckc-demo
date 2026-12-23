# Gate

`pnpm gate` = `tools/gate.mjs` over `package.json` `gate:chain`, one `&&` chain run step by step;
every step fails closed:

`audit:check → secret:check → kb:build → kb:asset-check → kb:export-check → engine:check →
copy:check → contrast:check → palette:check → presentation:check → claims:check → spec:check →
spec:lint → shell:check → format:check → lint → check → binding:check → build`

`gate:chain` is authoritative if that list ever diverges from it; `tests/inventory.test.ts`
rosters the steps from the same text, and the runner refuses a segment other than
`pnpm <declared script>`. The runner prints each step's wall-clock and verdict, `binding:check`
its 10 slowest cases, and the first red step ends the run with that step's status, naming the
steps it left unrun. `pnpm gate:chain` runs the chain untimed. The chain's per-run counts
(checked files, tests, modules, copy strings, contrast pairs) move on almost every commit →
**rerun the gate rather than quoting a total**; a durable exact total re-stales itself.

**Fast gate = `pnpm gate:fast`, for iteration**: `kb:build`, then every other step at once —
`lint` and `format:check` on content-keyed caches under `.vite/`, `audit:check` only when
`package.json`, `pnpm-lock.yaml` or `pnpm-workspace.yaml` changed — then `vitest run --changed`
alone in place of `binding:check`, every red step reported. Its reach ends at vitest's module
graph and ESLint's per-file cache: a suite reading a changed file through `fs` (rules, contracts,
`kb/generated`) and a type-aware finding that moves with an imported file wait for
`pnpm gate`, which decides every commit whose diff a full-gate-only step reads. A unit whose diff
none reads (`CLAUDE.md`, `.agent/law/`, report text, a prose file no suite or tool opens:
`rg -l '<path>' tools tests` rc 1, doubt → full gate) skips it: `pnpm gate:fast` before the commit
and `ci.yml`'s `pnpm gate` on the push to `main` decide (`.agent/law/late.md` `Gate`).

**Step ledger = `.gate-ledger.tsv`, gitignored, this host's record** (`tools/gate-ledger.mjs`):
`pnpm gate` and `pnpm ci:gate` append one row per step they run — date, tree, gate, step,
seconds, verdict, class, note — and `ci:gate` one `ci:gate` row for a red no job carries (a failed
push, list or view, a watch or run record refusing beside green jobs), so a step's unique catches
per wall-clock read off the ledger beside CI history. `tree` is the working tree's own id, untracked files in and ignored ones out
(`ci:gate`: the pushed commit's tree), so a flake reads as red → green on one tree; `note`
carries the 1-min load as the step ends, which the envelope ruling below reads a red against,
or the fan-out run id. A
red row enters `unclassified` and both runners refuse to start while one stands — a row cut short
or of no known class reads pending, and an unreadable ledger stops the runner — so a rerun to
green never buries a red: classify it on the spot with `pnpm gate:classify
<product|gate|flake|planted> [note]`, which classifies every pending red at once. `gate:fast`
writes no row: its cached wall-clocks measure the cache, not the step.

**`pnpm gate` green is not `release:check` green.** A report of a gate-only run names
`kb:reproduce`, `smoke`, `browser:check`, `graph:check`, `layout:check`, `webgl:check`, `network:check`,
`readme:check`, `test:browser`, `engine:probe` and `kb:fetch --verify` as not-run, by name — the eleven `release:check` adds — and `binding:replay`, which is out of both. A step that a diff cannot
reach is still reported that way (`a0d43e2` names `pnpm gate` itself not-run, with the reason
each step misses the edited files). `none` is the sentinel when nothing was skipped, which is
what keeps an omitted category distinguishable from an empty one.

Step semantics a reader cannot get from the script name:

- `audit:check` = `pnpm audit --audit-level=moderate`, live against the registry advisory
  feed. **User ruling: no allowlist.** An advisory published against an unchanged tree
  reddens the gate, and the fix is the upgrade or an explicit user ruling — never a
  suppression file. It needs network; that is the accepted cost of a live feed.
- `secret:check` (`tools/secret-check.mjs`) runs secretlint twice: the planted control below,
  then the tree, which must exit 0. The control literal is assembled from fragments so it
  cannot match itself in the tree pass.
- `lint` carries the static-analysis layer and runs at `--max-warnings=0`, so a security
  finding fails the gate rather than scrolling past. ESLint is the only analyzer in the stack
  that parses `.svelte`, which is why the sink rules live there rather than in a separate
  SAST step: `svelte/no-at-html-tags`, `no-unsanitized/*`, `eslint-plugin-security`.
  `security/detect-object-injection` is off project-wide (150 findings, all typed lookups it
  cannot see the index signature for); the fs/regexp/require path rules are off for
  `tools/**` and `tests/**`, which take no untrusted input, and stay on for `src/**`. Every
  remaining exception is one inline disable stating its reason after `--`, which
  `@eslint-community/eslint-comments/require-description` enforces (its firing input:
  `tests/lint-directives.test.ts` lints a bare disable through the real config), except one
  per-file CONFIG exception: `security/detect-unsafe-regex` is off for `src/questions/advice.ts` in
  `eslint.config.js`, because T9 freezes that file's bytes against `22053ef` and an inline
  disable would change them; the config comment carries the regex's linearity argument.
- `kb:build` proves the vendored bag against its `.sha256` sidecar before parsing, in memory,
  never extracting.
- `kb:export-check` (`tools/kb/export-check.mjs`) is the legacy export lane's `EXPORTED`
  preflight: it refuses a bag whose exported query set drifted, early and without booting
  anything. Its byte oracle is graded by `binding:check`. Design → `.claude/rules/kb-build.md`.
- `binding:check` (`tools/binding-check.mjs`) **replaces `pnpm test` in the chain.** It runs
  the whole suite once, then requires every case in its DECLARED inventory to have PASSED in
  that same run — a rename, a deletion or an `it.skip` fails the gate, which is what turns a
  binding check from present into required. Grading a separate run would execute every live
  suite twice and grade a run the gate did not use; grading an earlier report raises a
  staleness question no cheap check settles. `pnpm test` stays for development.
  It holds **three** declared tables, graded by one inventory loop: `REQUIRED` = the
  answer-path roll call, each row naming the part of the non-negotiable it holds up,
  `LIFECYCLE` = claims the VIEW makes on its own, currently that a run reaches a terminal
  state and says so, and `MEANING` = the user's graph-polarity ruling, that negation and
  modality ride the EDGES so no projected edge reads as a claim the source denies. User
  ruling: the registers stay apart so neither a lifecycle nor a meaning row dilutes the
  non-negotiable one. `MEANING` declares all nine cases of
  `tests/graph-semantics.review.test.ts` across four `why` rows naming the same suite, which
  is what lets one suite carry four distinct claims, a fifth row holding the four
  `tests/graph-orphan-scopes.test.ts` cases (mnt-d49 O1–O4), and a sixth holding three
  `tests/graph-annotations.test.ts` cases (sync-u2 A1, A2, A4). Four more rows hold the twelve
  `tests/network-projection.test.ts` cases (g2 N1–N12), which carry polarity's duty to the
  clinical network; the linguistic graph's six rows leave with it at g7. `gradeTable` refuses an
  EMPTY table by name, and the control feeds it the real table emptied.
- `engine:check` (`tools/engine-check.mjs`) decides budget- and run-context-required signatures
  (`.query`, `.prove`, `.ask`, `.marks`), their call-site arity, exactly one `swipl-wasm` importer (`src/engine/worker.ts` — the
  pattern must admit a BARE side-effect import, which a `from`-anchored one missed), the
  undeclared-API allowlist, and a `terms.ts` export-surface pin.
- `copy:check` (`tools/copy-check.mjs`) runs two graders over `src/i18n/`: English on banned
  filler, Japanese on key parity plus the J2–J4 register rules. What may stay untranslated, and
  why sentence length is no check, are in `.claude/rules/i18n.md`. A third walks `src/`
  and refuses any literal a `.svelte` file renders — markup text nodes and human-facing
  attribute values, expressions stripped — bar the brand mark, so prose written into a
  component instead of the catalog cannot ship. A
  `WORDMARK` table pins the accepted wordmark: both catalog values, the `<h1>` that renders it
  and the `CNL / CKC` brand mark. `INTERNAL_ID` refuses any catalog string, in either locale,
  that names a milestone, unit, claim-registry row or review row (`M1`–`M5`, `u12`, `R045`,
  `U7-26`; user ruling). Components render catalog values alone, and `index.html` mirrors
  `DESCRIPTIONS`, so the two catalogs hold every shipped string.
- `palette:check` (`tools/palette-check.mjs`) = `.agent/law/design.md` palette safety over two
  declared tables graded apart: the linguistic graph's five node fills
  `--graph-{document,entity,event,operator,value}` (until g7) and the clinical network's concept
  fills `CLASS_FILLS` (`tools/contrast.mjs`: `--concept-<class>` per codebook `FILLED` class, then
  `--concept-other`) — every pair in both themes at OKLab ΔE×100 of at least 15 plain and 8 under
  Machado protan + deutan — plus `gradeHues`: each concept fill one hue across themes, the shared fill
  neutral. The method is coloraide's, ported so the gate needs no Python;
  `tests/palette-check.test.ts` holds the port to coloraide's own figures. `contrast:check` keeps
  each fill's 3:1 against the canvas.
- `claims:check` (`tools/claims-sweep.mjs`) grades COVERAGE of `docs/claims.md`, never truth.
  No tool here can decide whether a sentence is true, so judgment stays in the committed
  registry and the check owns what a tool can decide: it re-derives the claim set from the tree
  — u14's adjudicated shipped rows, `.agent/spec.md` `Artifacts` (each bullet whole, with its
  continuation lines), `.claude/rules/`,
  `.agent/contracts/m5u*.md` acceptance rows — and refuses a registry that has drifted from it
  by row count, by row anchor, by a row whose `hash` no longer digests its claim, or by leaving
  a row unadjudicated. A claim unit is a bullet with
  its continuations, a table row or a paragraph; raw lines would split one assertion in two.
  A rules unit enters only when it states a digit or a `pnpm` command (`claimlike`), a rules
  file's leading frontmatter never enters, and a
  contract unit only as an id-keyed acceptance row, so a plain-language rule stays outside the
  registry. Adding a claim that passes those filters to any of those sources therefore reddens
  the gate until the registry answers it, which is the whole point — and editing THIS file is itself such an addition, so the check
  is self-referential by construction. `pnpm claims:seed` re-derives the row set when a source
  moves and carries every adjudicated cell forward, keyed on a digest of the FULL claim text:
  ids and line anchors are re-issued on every run, so an id-keyed merge would hand one claim's
  verdict to its neighbour, and the shown cell stops at 150 characters, so a cell-keyed merge
  would carry a verdict across an edit past the cut. Prettier owns `docs/`, so the row block ships under `prettier-ignore` — at a
  150-char claim cell, column padding rewrites every row and `format:check` never agrees with
  the seed again. A `deferred` disposition must cite its queue row as ``(queue row `<title>`)``
  naming a live `.agent/deferred.md` title (m5u15 R2), so pruning a row reddens the gate until
  every registry row citing it is re-adjudicated. It also grades the queue's `## Index` against
  the table `pnpm queue:index` derives from the rows (`tools/queue.mjs`): a `high`/`med` row
  added, re-ranked or pruned without a rewrite fails by its line. A command or disposition cell
  may hold an escaped `\|`; every run re-seeds a copy of the real registry whose first command
  carries one and requires that row back byte-identical.
- `spec:check` (`tools/spec-check.mjs`) grades `.agent/spec.md` `Tasks`: every open unit a
  `- [ ]` row, every ticked row `- [x] <sha>`, the last item pointing at
  `.agent/deferred.md`. Format alone — a shallow CI clone cannot resolve old SHAs. No commit can
  name its own hash, so a unit's closing commit leaves its row `- [ ]` and the next commit ticks
  it with that SHA.
- `spec:lint` (`tools/spec-lint.mjs`) runs `.agent/spec-lint`, the template's shape check over the
  whole spec: a template file, copied in whole at each template refresh and never edited here,
  because its cases live with the template. The wrapper owns this repo's controls alone.
- **The symbols `CLAUDE.md` `Authoring` bars have no check yet**: each author holds that clause by
  hand until the queue row `No check refuses the symbols …` lands. Committed contracts, the archive,
  review rows, template files and vendored text stay as written.
- `shell:check` (`tools/shell-check.mjs`) runs ShellCheck over every tracked shell script — a `.sh`
  name or a shebang naming a shell ShellCheck grades (sh, bash, dash, ksh, ash, busybox `sh`),
  found through `git ls-files` so a new script joins unasked. The
  binary is one pinned release fetched by its `.tar.gz` digest into `node_modules/.cache/shellcheck/`,
  so the gate, CI and the pool hosts run the same ShellCheck whatever the host carries; it needs
  network on first use, like `audit:check`: the fetch
  retries a network error or a transient status, the wait doubling from 2 s, four attempts in
  all (`tools/fetch-retry.mjs`), and CI caches the binary keyed on `tools/shell-check.mjs`. Pin → `.claude/rules/toolchain.md` `Dependency pins`.
- **The stable censuses the rules state are graded, not trusted.** `tests/census.test.ts` (run by
  `binding:check` with the rest of the suite, after `kb:build`) holds a `CENSUS` table: each row
  anchors one claim unit in `.claude/rules/`, parses each figure out of its text and compares it
  with a value derived from the verified bag, the live image, the twelve live proofs or the
  projected graph model; a mismatch names the rules file and line. A figure
  added to those families belongs in that table. Its control re-grades the real `kb-build.md`
  with one figure altered, and refuses an emptied table.
- `presentation:check` (`tools/presentation-check.mjs`) grades four DECLARED tables against
  source alone — no build, no browser: `@font-face` rows, shipped OFL texts against each
  package `LICENSE`, the selectors rendering engine-authored text, and the three role tokens'
  font stacks family by family (`STACKS`) — plus each Japanese subset's cmap against the code
  points `ja.ts` reaches (`.claude/rules/i18n.md` `Fonts`). Rule bodies match
  brace-free → only leaf rules match and `@media` never matches alone; CSS comments strip
  first, so a documented rule carries its comment in its selector list.

Firing law + the per-step firing-input table → `.claude/rules/firing.md`, loaded on touching a
check's files.

## Lanes

Out of the chain — each needs a real browser, two forced builds or the network, and each reruns
from committed state:

| command | what it alone proves |
|---|---|
| `pnpm kb:reproduce` | byte-reproducibility of pvm + qlf + catalog across two forced builds |
| `pnpm kb:fetch --verify` | that `kb/` and `vendor/cnl-ckc/` are the release `kb/release.json` names, byte for byte: the tag's release assets fetched again and graded like an intake (GitHub's asset digests, the sidecar, the bag root), the tag's commit tree read again with every vendored file at its git blob hash, nothing vendored beyond it, and `kb/release-tag.json` equal to the tag GitHub serves, signed by a pinned signer and vouching for the archive's digest. Controls: a copy of the vendored archive with one flipped byte must be refused by the archive's name; the tag with one flipped signature byte must be refused `the signature does not verify`. Needs the network |
| `pnpm engine:probe` | the engine lifecycle in a real browser: R38 cap + deadline end an unbounded goal; R39 a worker stuck in one step ended by the main-thread deadline with the main thread free; R41 five reset cycles each killing a hostile loop, dropping consulted state and booting the manifest's corpus; R42 a failing consult poisons its engine and a reset clears it; R45 the runaway-`assertz` abort settling `limit` `'heap'` or error `aborted`, and the next query — no reset — answering the manifest's corpus on the recreated worker. Control: a cycle without its reset must be refused; it fires only while a run ends AT its final record (`.claude/rules/engine.md`) |
| `pnpm test:browser [file]` | the combobox predicates jsdom can only stub — S1/S7 from Chromium's accessibility tree, K5 on the real clock, K8/K10/P2/P3 under real key and pointer input with focus read after each, B1 through the native `scrollIntoView`, B3 axe with real layout (`tests/question-combobox.browser.test.ts`); and that axe decides the jsdom contrast pin's unreadable pair a violation here (`tests/axe-contrast.browser.test.ts`), the environment that pin would turn red in |
| `pnpm smoke` | built output answers in a real browser against bag bytes read at run time, the served saved state is current with the bag's input digest, and no request takes the lazy QLF fallback; Find in graph opens the trace of the selected source's live proof (`.agent/contracts/g6.md` A7): its relations equal to those the network asset joins to the clause lines the ladder prints, the section landed under the header with the focus on the trace, its component, assets and layout engine asked for only then and none of them precached |
| `pnpm readme:check` | the README's `## Run locally` path from a clean clone of HEAD: every non-keyed `sh` line rc 0, both servers answering, the booted preview engine, `kb:build` and the bag manifest agreeing on the document count, and the clone's module count equal to a reference build of the same tree. It refuses a dirty tree and runs the README text verbatim, with the host's pnpm on `PATH` |
| `pnpm browser:check` | the manifest's document count on dev + built output, the built boot's status line changing once per phase — start, `fetch` with the served size, `load`, `verify`, ready — the clinical network's component and assets unrequested until Explore, its layout engine still unrequested then, and none of them in the precache, PDF.js unrequested until a page opens, then the drawn page equal to the coverage row's physical page and the marked text holding its passage (both read from the DOM, checked against the asset on disk), the corpus browser's list unrequested until opened, then listing the manifest's document count and opening one document's own passage and page, every 320 px interaction state in BOTH locales, that `unicode-range` keeps the Japanese face off an English page, browser cancel delivery, a hostile goal killed by the client deadline with exactly one respawn whose engine reports the manifest's document count, the rendered canonical answer byte-equal to `tools/answer-oracle.mjs` in BOTH locales, each shipped Japanese subset rasterizing the catalog's code points byte-identically to the package face it was cut from, a second visit booting with every request severed, and a renamed PVM leaving no stale copy in any cache once the regenerated `sw.js` activates, and a truncated saved state booting the QLF fallback to a byte-equal canonical answer |
| `pnpm visual-qa` | horizontal fit of every state at 320, 375 and 1280 px — each phase of a sound boot held, a run held after its second streamed answer, idle, listbox open, every catalog question answered with its facts rows settled, the first answer with every disclosure open, a cancelled run, the network before the reader asks for it, its first view, full network, boundaries, a concept with its table and an answer's trace, the corpus list and one corpus document open, the list with its superseded marks and a superseded document open, a failed boot, the chat answered with every tag kind and its query cards and exclusion line open, and a failed chat turn — as JSON on stdout plus a PNG per state in `.probe/`; exit 1 names each overflowing state. Control: a box planted wider than the viewport must read as overflow at each width |
| `pnpm graph:check` | the renderer-neutral edge-view contract R1-R7 (`.agent/contracts/m5u8.md`) against the SHIPPED `mountGraphCanvas`, over 14 fixtures x 2 viewports, plus C1-C12 (`m5u10.md`) against the SHIPPED `SemanticGraph.svelte` over 2 devices x 2 views + both fallbacks |
| `pnpm layout:check` | the clinical network's renderer on its forced Canvas 2D route (`src/network/canvas.ts`, `geometry: '2d'`) against `.agent/contracts/g4.md` R1–R6 in real Chromium on three canvases — 288×320 at DPR 2, 343×440 at DPR 3, 1152×660 at DPR 1 — over the full view and every concept and rule focus view: each drawn label's ink inside its model box, the shown-label set equal to the model's just below and at every reveal boundary, screen-fixed sizes read back off the Canvas 2D calls, a bitmap sample, the tallest subject block panned to its last reading by a real pointer drag, every line's path, curve offset and arrowhead, and taps on a dot, a label and empty canvas. It observes the Canvas 2D calls and the bitmap, never the renderer's own records; Vite runs in process. R4 is inspection: `--shots <dir>` writes six captures (fit, a pain view, a dense focus view; phone and desktop). A failing predicate exits 1 by name; a harness failure or the whole-run timeout exits 3. `--fail-fast` stops at the first failing predicate; `pnpm mutate` runs `--fail-fast --leg geometry`. Its styles leg (`.agent/contracts/k3st.md` part 5), after the geometry legs and on pages of its own, grades `g4.md` Y1–Y4 on the same route by paint semantics (the dash list, offset and cap a stroke paints, never which API drew it) and witness pixels read against the gold's coverage, over the one classification R3 and R6 share (`tools/layout-probe/bundles.ts`, which reads a styled frame's pieces without a style state too: a run, disk or bar only where a line of its direction paints one): a restyled positive (`tools/layout-probe/restyle.ts`, glref's own styled geometry drawn natively and as explicit pieces) must read clean on every canvas and each of 28 planted defects (`STYLE_CONTROLS`) be refused by its row, else exit 3; `--leg geometry|styles` runs one leg. Needs the project-local headless shell; its install command is in `.claude/rules/toolchain.md` |
| `pnpm webgl:check` | the clinical network's WebGL2 route (`src/network/canvas.ts`'s default `geometry`, `.agent/contracts/g4.md` `### Geometry backends` lane (b)) in `playwright`'s headless shell on SwiftShader, Vite in process. A page leg mounts `App.svelte` over the shipped assets and an engine the lane holds (`tools/app-lane.ts`), and explores the network: G before L, `data-geometry="gl"`, the acute pain first view's dot, shaft, head and label pixels, and under a double failure the drawing notice with the list and table kept. A synthetic leg drives `mountNetworkCanvas`: W1 layers and the host's restored `position`, W2 admission by each forced reason, W3 + W5 one snapshot a callback, W4 loss, restore and latch, W6 theme and DPR, W7 a switch mid-drag, W8 destroy, W10 failure, U3's fans both ways at two cameras, U4 no blend, U6 G read in its producing callback within ±1 a channel outside a 1 px band, and Y1–Y4 read the same way against the lane's own styled gold: every kind straight and curved, two struck lines, a highlight set, refused, kept over a loss and cleared byte for byte, and `kinds` on the full view. A move leg, on a second shell that keeps Canvas 2D on the CPU so still frames compare byte for byte, steps rAF and `performance.now()` itself and drives Y5 and the style state on both routes (`tools/webgl-probe/move.ts`): the clock with a late callback, places, opaque mixing, paint order, label alpha, the end frame against a fresh mount, every cut beside an uncut twin that moves, every interruption, theme, DPR, `kinds`, highlight, loss and latch in a move, `motion()`, a tap at the end camera, `highlight` and `kinds` on shown and hidden lines, and on WebGL the fallback of a view past 64 MiB a layer. Faults and readings ride the platform API (init-script wrappers, CDP) alone, never an adapter record beyond W5's witness. Prerequisite: SwiftShader with a 4× RGBA8 multisample renderbuffer, else exit 3; five planted controls (a dropped line, a dropped dot, missing labels, a silent fallback, a move clock restarted late, on both routes) each refused by its own predicate before the real run, else exit 3; a whole-run timeout with its own control. Exit 0 pass, 1 a failing predicate by name, 3 a prerequisite, control or harness failure; the verdict is its last line. Outside its claim: R1–R6 on the GL route (`.agent/deferred.md`), B1–B4, co-presentation, hardware |
| `pnpm network:check` | the clinical network's page (`.agent/contracts/g5.md` `## Campaign rows`): the shipped `App.svelte` over the shipped assets and an engine the lane holds (`tools/app-lane.ts`; the evidence documents stand aside), in `playwright`'s headless shell on SwiftShader, Vite in process. It drives real mouse, wheel, touch and key input and reads the DOM, the label canvas's Canvas 2D calls (`tools/network-probe/instrument.ts`) and screenshots, never the renderer's records, against expectations Node computes from the assets (`model.ts`: every label row's place at a camera, a dot or a stretch of line nothing covers). N1 every view at 320, 375 and 1280 px in both locales and themes: the view asked for, no overflow, the notice each view owes, the WebGL route, axe, no canvas behind the boundaries diagram, the canvas's top 200 px on a phone's first screen with the network's top under the header, each asset fetched once and none before the reader asks; N2 every label row at its place and every clear dot in its class's fill at the pain view, the fit and four zoom steps; N3 a tap on a dot, a label and beside each threshold (5 and 7 px, 800 ms), the list, a cancelled touch, a pinch; N4 each document kind's chip at zoom 1: its lines gone, the others and the camera kept, then back; N5 the line of the relation under the pointer or in focus, the drawing byte-equal once it leaves; N6 the wheel about the cursor, both zoom limits, a drag, a resize; N7 the superseded loop reading struck, and gone with its kind; N8 a missing network asset and its retry, a missing layout and another network's layout, the lists kept; N9 the trace, through the answer, the ladder and Find in graph, and where it lands; N10 unmount. The rows that read a line's own ink (N4, N5, N7) stand on a drawing of fractional height. Then 18 plants (`CONTROLS`) each run its row and must be refused by that row's own fault beyond the clean run, else exit 3; a whole-run timeout with its own control. Exit 0 pass, 1 a failing row by name, 3 a control or harness failure; the verdict is its last line; `--only <text>` is a development cut. Outside its claim: the drawing's geometry (`layout:check`, `webgl:check`), motion (`webgl:check`), hardware |
| `pnpm layout:budget` | the clinical network's phone interaction budgets (`.agent/contracts/g4.md` `## Budgets (g4c)`): B1 cold activation, B2 pan and zoom cadence (frame gaps and missed frames; the touch delays reported, never graded: `.agent/contracts/b2r.md`), B3 a selection's first motion and its finished focus view (`B3r`, `B3m`), B4 the same two ends of a trace's focus layout (`B4r`, `B4m`; `.agent/contracts/b3s.md`), on 320 × 568 at DPR 2 and 375 × 812 at DPR 3, CPU 4×, in `playwright`'s pinned full Chromium headed on the Intel GPU; every end is a presented frame read off a Chrome trace. Pans and pinches are the harness's own touch stream — `Input.dispatchTouchEvent` steps on an absolute grid at twice the nominal display rate, never Chrome's synthetic gestures (`.agent/contracts/c2i.md`) — and every measured leg and the lock read the generator floor per leg, on both hosts. First a clock control (a paused clock-map anchor holds, a map 1 ms wrong is refused); then before each budget's real runs its controls (a delayed asset; a busy draw, a second-draw span and a late final update, each failing by its named clause with its witness that the planted span or update landed where it should — the last two each making a graded interval over 50 ms in every leg; on the `mover` fixture, whose clean move must pass the same reader first, a busy or early-painting selection, a move frozen at its start, one lasting 1,500 ms, and a held layout, each beside its witness) must each compute `fail` by that budget's name, B2's reporting control (a first-draw span) must report a recognition delay of at least 200 ms in every leg, each equal to its window's, never a verdict, and a selection whose generation the adapter is never shown, a move that never reaches its end and a page preferring reduced motion must be refused by name, else exit 3. B3 and B4 read the move's own record, recomputed from the frame times the page's wrapper kept, and read `inconclusive` (diagnostic) for a target or set whose frames, filmed once untimed, do not hold the scene interpolated at their record (the `mover`'s two lies refused first), and in a run without BM6 at 375. Per viewport the layer controls run beside the clock control (`.agent/contracts/g4i.md`): a synthetic two-layer page must open clean and each of eight planted faults be refused by name. A graph draw counts only when every layer the host holds drew in one callback, each trial reads the per-run premises back at its open and end, a network fallen back to Canvas 2D breaks a premise (`.agent/contracts/g4dg.md` G4), and every timed line carries the declared assumption that one callback's two canvas updates co-present; `--budget none` runs the shared controls alone. Batches and the pinch calibration run only on host admission (a usable reference whose closure, turbo mode included, still holds; at least 90 % idle over 5 s; a calibration within 5 % of the reference), else `inconclusive`, the failing predicate named; every admitted run holds `host-reference.lock` throughout. `--calibrate` is g4.md's Recalibration (`.agent/contracts/c2r.md` R3): a settle, three median-of-five blocks a minute apart within a spread of 1.02, a candidate, a held-out block within ± 5 % of it, then promotion; any miss leaves no reference, exit 0 pass and 2 a miss; a miss other than idle refuses the next `--calibrate` until `--cause` names what changed. A reference without its passing protocol record reads `no host reference`; `--pilot` runs the paired replay against the Cytoscape adapter under its fixed stop rule. `--arm <name>` names the renderer under test through one registry (`tools/layout-budget/arms.mjs`; `canvas` = the shipped adapter's forced Canvas 2D route, `webgl` = its default WebGL route, `cytoscape` = the frozen adapter): the page and the harness refuse an unknown name, each trial reads back the arm the page loaded, and the record hashes that arm's chunks. `--fidelity` is the WebGL spike check's pixel half, untimed (`.agent/contracts/g4d.md` K3): on 288 × 320 at DPR 2, 343 × 440 at DPR 3 and 1152 × 660 at DPR 1, in both themes, it shows isolated strokes, heads, dots and fans, the isolated style roster (`.agent/contracts/k3st.md` tier I: each dash, dot, strike and highlighted core read per piece, graded on the arms that draw the styles), then whole views of the shipped asset — still views, touch drags and pinches held and released, a resize, a view change, and on the arms that draw the styles kind filters and highlights (k3st part 2c: a style change at a fixed pose read against the frame before it) — through the arm's own `show`, and grades each screenshot against an expectation the harness computes from the scene and the camera: slab width and centre, head and dot mass and centroid, solid colour outside a 1-px band, where two differently filled dots overlap one of their fills, a two-layer arm's labels by sheet, text calls and composite, and the frame drawn at the last pointer move against the frame captured. Each colour is the theme's own token in `src/app.css`, never the page's; each touch step must land where the script put it; a view the page never lets rest within 2 s reads `rest: capped`, unresolved, and its cell inconclusive; a cleared highlight and a `show` after one are compared byte for byte against frames never highlighted, each frame on a page of its own, and an unstable comparison reads `instrument` unresolved; a missed solid is waived only where a point outside R6's own shapes lies within 1 px, or where its pixel holds a point outside every shaft's ideal eroded by U2's 0.25 px and reads one 4× sample short over the background (`.agent/contracts/k3e.md`), and one the gold cannot decide reads `band unresolved`, its case unresolved alike; every verdict line names what C0 leaves unmeasured. Each planted fault must be refused by its named predicate beyond what its clean case already shows, on exactly the cases its table names, else exit 3; each fan mirrored across its chord must pass beside a clean fan that rests and reads no fault, read under that fan's mirror; the label, preview and GL-only faults and the mirror on every canvas are planted on the reference GL rasterizer (Canvas 2D mirrors on the 1152 canvas alone), so a qualification is the `--arm canvas`, `--arm glref`, `--arm glsheet`, `--arm glmsaa` and `--arm styles2d` runs together. `--arm glmsaa` and `--arm styles2d` (k3st's other styled positives, `arms.mjs` `ROSTER_ONLY`) grade the isolated roster alone — glref's scene through a 4× MSAA pass, and through Canvas 2D's CPU raster with explicit disks and arc-cut dashes — their claim `C0 <arm> roster`, their mixing unread, `--scenes-only` and `--views` refused. Under `--arm styles2d` a forced-2D unit of its own per cell (`.agent/contracts/k3st.md` part 4c) reads the arm's native route (`?dash=native`: each shaft one stroke under the browser's own `setLineDash`) over the whole roster into one `measured` diagnostic line, never a verdict, then plants each Canvas 2D state defect (`k3-forced2d.mjs` `K3_FORCED_2D_CONTROLS`: an inherited `lineDashOffset`, a dashed strike, a dashed recommendation, round caps on dashes, butt caps on dots, a per-line clip to the centreline's box, a pattern laid from the tip) on its roster cases, each family read first on the gold (`controlManifest`) and refused beyond the native route's clean case. Under `--arm glref` each style plant (`k3-plants.mjs` `K3_STYLE_CONTROLS`, `.agent/contracts/k3st.md` `## Controls`) runs on its roster cases at both graded origins (a phase plant's cases reached through two zooms, `k3-roster.mjs` `ZOOMED`), each family read first on the gold's CPU raster (a declared blind cell reads `unmeasured`, held blind on the gold) (`controlManifest`: its plant must move a pixel of the case and its witness refuse it there, else `VACUOUS` before any run), then refused by that witness beyond the clean case with its cell digest moved — a batch unit of its own per cell, its clean cases captured beside the plants. Then each state plant (`k3-scene.mjs` `K3_STATE_CONTROLS`: a highlight kept by `show`, left wide by a clear, dropped by a pan or by `kinds`; a hidden kind drawn, a refit on `kinds`, stale fan slots) and each whole-scene style plant (`K3_SCENE_STYLE_CONTROLS`: the pattern restarting where a line enters the canvas, or running in model px) runs on its views or on the matched frames in a third unit per cell, its clean twins and matched frames captured there, each view read first on the gold (`stateManifest`: the gold under the plant against the clean gold on the CPU raster, in windows 40 device px a side round the pieces the plant moves; a plant that changes no pixel past the band or whose witness never refuses it there reads `VACUOUS` before any run), then refused beyond its clean twin with its capture moved and a band witness marking a pixel of that footprint; a list of witnesses (`kind-refit`: band + the commanded camera) needs each on the same case. `--controls-only` runs the control units alone (glref's two, styles2d's forced-2D unit; a development cut). `--arm glsheet` is the one-surface reference (`.agent/contracts/k3s.md`): glref's geometry with the shipped label painter's sheet uploaded and composited inside its one visible WebGL canvas. When the host shows one canvas, WebGL, the page records each frame callback's sheet uploads, its composite, the geometry copied just before that composite and every write after it, and the labels grade on the uploaded sheet, its text calls, that record, the screen equal to the copied geometry wherever the reference sheet is clear, and the composite against a native overlay of the reference sheet; the response frame keeps its own copy, sheet and calls, graded the same way and against the settled copy; the settled reads must belong to one drawn frame; the arm also runs its still views with the sheet painted outside the host (`detached:<view>`). Every arm the check grades declares its layer set (`arms.mjs` `FIDELITY_TOPOLOGY`), read off the host's census at every settled view and response frame; P1 holds a lone geometry canvas to its backing as it holds two layers. The Canvas 2D arm reads as repeatability (a control) and nominal accuracy (`measured`, never graded); another arm reads pass or fail, its difference from the Canvas bitmap `measured` beside it. `--c2 a,b[,c] --arm a` is the check's speed half (K4): 30 balanced blocks of one full-fit pan per arm on 375 × 812, the orders shuffled by a published seed, run once the first arm has read dominant over itself slowed by a busy draw and every arm ends each pan leg at the first arm's camera on the same content; it reads missed display slots per arm with K5's paired bootstrap contrasts as `measured`, and `inconclusive` under 30 whole blocks. It runs as one session of the experiment `--out` names (c2r R4–R6): fixed slots — the lock, B overhead batches per arm in rotated order (c2r T3), four controls, the planned blocks — each attempt one batch, classed from its typed record alone; a host void reruns its slot after 60 s, up to four attempts; a terminal attempt or the session cap (7 h, clipped by `--until`) ends the session `C2 terminal: <reason>`, exit 3 for `control`, else 2; a new session opens only after a restartable terminal, on an equal manifest, three at most; planned values stay sealed until a session completes, and the overhead batches until every one binds; BM6 then reads each arm's pooled pairs once. Both sides of an overhead pair run one bracket and one settle, the traced side inside its trace (c2r T1). A session of record runs `--keep-traces`, which its manifest binds. `LAYOUT_BUDGET_PLANT=<slot>:<attempt>[:refused]` plants a void or a refusal into a development run; `--overhead sham` (neither side traced), `--overhead plant` (the sham plus 2.5 ms on the traced side's draws), `--overhead-batches <B>` and `--overhead-only` (the session stops after BM6, state `diagnostic`) are BM6's development diagnostics (c2r T2–T4). Exit 0 pass, 1 a fail, 2 an inconclusive; a `measured` line never decides it. Needs the project-local full Chromium and, on Linux, an X11 display on the Intel GPU — a VNC desktop rasters in software and reads `inconclusive: gpu`; on macOS (arm64; `.agent/contracts/c2m.md`) the console user's window server on Apple's Metal path through ANGLE, where admission adds the thermal state (above 0 refuses `thermal`) and the power source and low-power mode to the closure, the layer control reads 7 refusals and `1 unplantable (desynchronized)` on the fixture's witness, an of-record C2 needs AC power and low-power mode off; any other host exits 3 `unsupported host`. Run it alone, on a quiet host |
| `pnpm mutate [substring]` | each fixed defect's closing check binds to its fix, and each inventoried check fires: every mutant in `tools/mutants.mjs` restores one pre-fix behaviour, or (`inv`) plants a wrong implementation or input, and its check must go red, after that check passed on the pristine tree; every touched file is restored and proven byte-equal. Only exit status 1 kills, and from a vitest check only with a failure other than a timeout behind it: a signal, another status, or a vitest check failing by timeout alone (its JUnit report holds `timed out` failures and nothing else) reads `INCONCLUSIVE` and fails the run; control: `tests/spec-check.test.ts` at `--testTimeout=1` must read as timed out alone before any mutant runs. Every anchor is graded inside the gate by `tests/mutant-anchors.test.ts`, so a refactor that moves one reddens the gate, not the next mutate run. From a clean checkout: `pnpm install --frozen-lockfile && pnpm kb:build && pnpm mutate`, after the `layout:check` mutants' headless shell is installed (`.claude/rules/toolchain.md`). Run it alone — CPU contention turns a 5000 ms test timeout into an `INCONCLUSIVE` run |
| `pnpm stryker` | the default-operator credit `.agent/law/late.md` `Engineering` grants a base-green suite — by default the legacy export lane's: Stryker mutates the three modules that suite imports and runs it alone per mutant (`STRYKER_SUITE`, `STRYKER_TESTNAME` and `STRYKER_MUTATE` select another suite, one case in it and its modules — ann-u2's Q3 over `src/questions/advice.ts`; `STRYKER_TESTNAME` narrows through a setup file, `tools/mutation/narrow-setup.mjs`, which marks the other cases skipped before the file's suites start, so Stryker's per-mutant case filter stays in force and a suite left with no case to run never runs its hooks; `STRYKER_TEST_TIMEOUT` (ms) raises vitest's per-case default inside a mutation run alone, for a suite whose case outruns 5 s once instrumented), then `tools/mutation/survivors.mjs` lists every mutant left alive, splitting Stryker's `Survived` by whether a test ran — a mutant that fails the suite at collection is replayed by hand and never credited. Reported, never graded; the record is `.agent/contracts/mnt5-stryker.md`. Run it alone |
| `pnpm chat:live` | the chat path in a real browser: with `pnpm chat:dev` + `pnpm dev` up and the user's login under `~/.config/cnl-ckc-demo/codex`, one fixed KB question must settle answered with a KB part whose card holds the goal and an engine solution, and no page error (`.agent/contracts/chat-c7.md` L1). Keyed and billed to the user's ChatGPT plan, so outside every gate; its firing input calls no model (table above) |
| `pnpm chat:probe` | live model behaviour on six fixed questions, one JSON report of every part's label, card and source (L2). Reported, never graded: the model has no determinism control; the gate grades the bridge against a scripted fake (`tests/chat-server.test.ts`) and the page against recorded turns |
| `pnpm binding:replay` | that `clinical-binding` E2 is load-bearing: erasing the first clause line a tree's helper cites is invisible at `a944fca` and drops exactly that document now |

**A server spawned through `pnpm exec` outlives `child.kill()`.** `spawn('pnpm', ['exec', 'vite', ...])` builds a pnpm → vite tree, so signalling
the child reaps the wrapper and orphans vite; the orphan holds the inherited stdout and stderr
pipes open and Node's loop never drains. The lane prints its success line and then hangs
forever — so **a check that prints its success line is not a check that exited.** Two remedies
ship, and either is sound: `graph:check` runs Vite IN PROCESS with teardown awaited
(`.claude/rules/graph.md`),
while `browser:check` keeps the child and fixes the signal, `detached: true` plus
`process.kill(-pid, 'SIGTERM')`. Prefer in-process for a new lane; a spawned server must name
its group kill.

`tools/answer-oracle.mjs` is the browser lanes' shared expectation — `clinicalArtifacts` answer
terms assembled in JavaScript from the bag, never scraped from the page and never a fixture
the page also loads. Its own credibility is second-hand and stays that way on purpose:
`clinical-differential` D4 grades it against an independent reassembly, `clinical-answer-live`
A2 against the live derivation.

`binding:replay` reads git history, so it needs a full clone; that is why it stays out of
`release:check` and out of CI. Each arm runs its own tree whole — the bag that tree vendored,
its producer and image build, the first line its own helper cites — because a schema-changing
re-vendor leaves one build machinery unable to read both bags (`a944fca`'s reads
`guideline_document/3`, the 19-indicator bag's `/4`); the swipl-wasm loader is the one shared
piece. It exits 1 unless the archived arm is red and the working arm green. Control: `pnpm
binding:replay HEAD` exits 1, both arms green.

`pnpm release:check` = `gate && kb:reproduce && smoke && browser:check && graph:check &&
layout:check && webgl:check && network:check && readme:check && test:browser && engine:probe && kb:fetch --verify`.
Its `layout:check`, `webgl:check` and `network:check` need the project-local headless shell installed first
(`.claude/rules/toolchain.md`).

**Campaign tier** (`.agent/law/late.md` `Gate`) = the open-ended searches, kept out of every
per-commit gate: the mutation sweeps `pnpm mutate` and `pnpm stryker` and the history replay
`pnpm binding:replay`, each run time-boxed at a unit's or a phase's close, plus `security.yml`'s
daily schedule. Each finding lands in the per-commit gate as a pinned example — a mutant's anchor
graded by `tests/mutant-anchors.test.ts`, a survivor ruled specified behaviour as its missing case.

## CI

- `.github/workflows/ci.yml` — runs `pnpm gate` on every push to `main` and every pull
  request, and publishes nothing: the demo runs locally (user ruling). Scanners ride the gate,
  so CI covers them without a second definition. It checks out full history: T9 compares its
  frozen surfaces against `git show 22053ef`, which a depth-1 clone cannot resolve.
- `.github/workflows/security.yml` — the scanners alone, on a daily schedule plus push and
  pull request, with `kb:build` ahead of `lint`: the type-aware rules resolve every `@kb` import
  through `kb/generated`, and without it each generated-asset member reads as an error type. The
  schedule is the point: a new advisory has to redden something on a day nobody pushes.
- `renovate.json` — the user's Mend Renovate GitHub app opens weekly PRs for the npm
  dependencies, the `packageManager` pnpm pin, the `devEngines.runtime` Node pin and the Actions,
  and raises vulnerability alerts from osv.dev. Dependabot never bumps `packageManager`, and its
  alerts miss pnpm 12's two-document lockfile. Its `allowedVersions` rules mirror every version
  CAP in `.claude/rules/toolchain.md`; adding a cap there means adding it here, or Renovate
  reopens the PR that breaks the gate every week. The exact pins stay unrestricted on purpose:
  Renovate opens the `swipl-wasm` and `pdfjs-dist` PRs with their re-verification in the PR
  body, and the gate plus that re-verification decide them. npm updates wait out pnpm's
  `minimumReleaseAge`, which otherwise fails the PR's lockfile update. Validate it with
  `pnpm dlx --package=renovate renovate-config-validator --strict` at the repo root, with no
  argument: a path argument grades it as global config.
- `.github/workflows/fanout.yml` — the `.agent/law/late.md` `CI gate` fan-out: a `ci/**` push
  runs every `gate:chain` step as its own parallel job. `node tools/gate.mjs --plan` derives the
  jobs from the chain, so the chain stays the one list, and a step the chain runs after `kb:build`
  builds it first in its own job.
- **The CI gate is in force**: `main`'s CI is green, so a unit's full gate is `pnpm ci:gate
  <unit>` on its commit, run in the background (`tools/ci-gate.mjs`). It pushes the committed
  HEAD to `ci/<unit>`, watches the fan-out run that push starts, and on green deletes the branch; on red it
  names every red step and keeps the branch, so the fix is amended and the command run again.
  A rerun of the commit the kept branch already holds deletes the branch before its push: a push
  that leaves a branch where it stands starts no run. Green needs a watch that ran to its end, a `completed` run record and every job green; anything
  else keeps the branch (`tests/ci-gate.test.ts`). A watch that exits nonzero is watched again, four
  watches in all, the waits doubling from 2 s: `gh run watch` exits 1 on a reset connection as on a red
  run, and a completed run's watch returns at once. It refuses a `gh auth status` that
  fails, because a watch without a token polls until GitHub's anonymous limit ends it, and a dirty tree, because the run grades
  the pushed commit alone.
- `.github/workflows/campaign.yml` — a lane or a campaign on a runner of its own, one job per command, for a host too
  loaded to run one alone: `git push -f origin HEAD:run/<name>`, then `gh workflow run campaign.yml --ref run/<name> -f
  commands='[{"name":"layout","run":"pnpm layout:check"}]'`, `gh run watch <id> --exit-status` in the background, `gh run
  download <id>` for each job's `campaign.log` + `reports/`, then `git push origin --delete run/<name>`. Its runner draws in
  software, so it grades no `layout:budget` run, and its CPU is no host a pinned figure names. The unit's gate stays `pnpm
  ci:gate`.

**Never run MAIN's decisive `pnpm gate` while teammates run suites.** Three trees testing at
once starve the CPU into spurious `Test timed out in 5000ms` failures — `kb-reach`, which
spawns `kb:asset-check` subprocesses, and `demo-controller.dom`'s axe sweep. Nothing is
wrong with the tree: the red classifies `flake` with its load, and the decisive rerun follows
`TaskStop`.

**The suite's load envelope (user ruling).** 20 consecutive full runs passed 1014/1014 at load
avg 4.6–23.5 on 8 cores (`4dc9179` body); runs at 27–33 timed out 1–20 live tests. That
measured envelope is the accepted bar — ≤ 2.9× cores — and no per-test timeout was raised
for load. A red gate under heavier external load is load, not the tree: it classifies `flake`
with its load and reruns once the load falls, and because the envelope is the accepted bar, a
load flake queues no fix unit — a flake inside the envelope is a gate bug like any other. A
slower host's CPU is not load: a case that exceeds vitest's 5000 ms default there from a 1-min
load below 2 takes an explicit timeout in its own unit, on that measured red, like any grader
change (`tests/graph-live.test.ts` answer maps, 30 s: red at 5480 / 5962 ms on an i7-8650U).
