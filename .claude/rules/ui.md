---
paths:
  - "src/**/*.svelte"
  - "src/app.css"
  - "src/demo/**"
  - "index.html"
  - "tools/copy-check.mjs"
  - "tools/contrast.mjs"
  - "tools/palette-check.mjs"
  - "tests/palette-check.test.ts"
  - "tools/presentation-check.mjs"
  - "tools/smoke.mjs"
  - "tools/browser.mjs"
  - "tools/browser-check.mjs"
  - "tests/*.dom.test.ts"
---

# Presentation and interaction

## Fonts

Self-hosted from `@fontsource-variable/{atkinson-hyperlegible-next,atkinson-hyperlegible-mono,
literata}` (OFL 1.1, no Reserved Font Name, zero transitive deps). Their CSS entrypoints are
**axis-scoped** (`wght.css`, `opsz.css`), never subset-scoped, so importing one emits every
unicode-range subset it carries — literata ships 1848120 B across 42 files. `src/app.css`
therefore hand-authors `@font-face` against the six latin/latin-ext woff2 files: **176732 B**
(`tests/census.test.ts` pins the byte and file figures here from the installed packages), with
family names dropping the packages' `Variable` suffix.

Japanese adds two static faces, committed subsets of `@fontsource/biz-udpgothic` under
`src/fonts/` — the cut, its grader and the ASCII-label rule are in `.claude/rules/i18n.md`.
Both are `@font-face` rows in the same hand-authored block, so `presentation:check` grades
**8** faces against a per-row `scope`, and every font stack ends `'BIZ UDPGothic', sans-serif`
after its latin face.

Vite resolves a bare package specifier inside CSS `url()`, so the latin rules need no relative
path into `node_modules`; the two Japanese rules name `./fonts/` relative to `src/app.css`.

## Colour

Role tokens: `--surface`, `--surface-raised`, `--surface-sunken`, `--text`, `--text-muted`,
`--border`, `--action`, `--action-text`, `--warn`, `--focus-ring`, plus the clinical network's
two line tokens `--graph-edge` + `--graph-highlight` and its concept fills `--concept-<class>` + `--concept-other`.
Every token must appear in a declared contrast pair; `--page-top` alone is a layout role, the height of what a page
pins over its top. `--border` must clear 3:1 against `--surface` in both themes;
`contrast:check` owns that ruling, so read the ratio from the check rather than the hex.

`tools/contrast.mjs` grades a DECLARED pair table, not the DOM — jsdom has no canvas, so
axe-core reports every `color-contrast` result as `incomplete` (`tests/axe-contrast.dom.test.ts`). It floors the ratio rather
than rounding, and it fails when a colour token appears in no pair.

A pair graded here is the drawing's only if the renderer paints that value: `network:check` N2, N4 and N5 read each
dot's fill and each line's colour off the page against `src/app.css` (`.agent/contracts/g5.md` `## Campaign rows`).

**Palette safety (`.agent/law/design.md`) = `pnpm palette:check`**: every pair of the concept fills, both themes, at
OKLab ΔE×100 of at least 15 plain and 8 under Machado protan + deutan; each concept fill holds one hue across themes
and `--concept-other` stays neutral. The fills come from a search over the whole set under these bounds, anchored on
the round-4 hues (`.agent/contracts/g3.md` `Fill capacity`); a concept label sits below its node on its own background,
so no label is graded on a fill. A new fill also clears `contrast:check` at 3:1 against the canvas. Redesign by search
over the whole set, never by hand-tuning one: each fill moves its distance to every other in three visions, and the
bounds leave a narrow feasible set.

`tests/palette-check.test.ts` holds the port to coloraide 8.13.1's figures; its `ORACLE` table
regenerates from `tests/support/palette-oracle.py` (`uv run --with coloraide==8.13.1 python -I
tests/support/palette-oracle.py '<json pairs>'`).

## Copy

**Every human-facing string lives in `src/i18n/`** — `copy:check` refuses any literal text node
or labelling attribute a component renders, the `CNL / CKC` brand mark aside, and
`src/demo/copy.ts` retains invariant data alone. The locale seam, its consumer pattern and the payload boundary are in
`.claude/rules/i18n.md`.

`tools/copy-check.mjs` is static — there is no TS runner here. It grades `src/i18n/en.ts` for
banned filler, refuses any literal a `.svelte` file under `src/` renders bar the brand mark, and
holds `ja.ts` at key parity. Sentence length is a judgment, never a check (user ruling).

**The seven question strings are payload, not copy.** They are generated from the compiled
goals, and rewriting one would make the displayed question differ from the question that runs.
The copy validator does not grade them.

**A guideline-id source label = `<DocId> — sentence <Sentence>, <locator functor> <n>`**,
built from the five fields of `'$guideline_id'(Role,DocId,Sentence,Locator,Deps)` alone
(`humanizeGuidelineId`, m1u4 D8 + P4): no CDC atom, prefix or token gloss. Any other shape
renders the engine's own display text. `tests/questions-live.test.ts` `answer humanizer` grades
a live answer against this grammar.

The bag labels all 492 documents `unreviewed`. Upstream counts
`approved`/`rejected`/`contested`/`stale`/`unreviewed`, so the label means **no adjudication
decision was recorded** — never that a check failed. Say so wherever it surfaces.

CDC's four reuse requirements for public-domain content: attribution naming the developing
agency; a nonendorsement disclaimer "prominently and unambiguously displayed"; no change to
substantive content; a statement that the material is free on the agency website. The second
is why attribution and nonendorsement cannot live inside the About disclosure.

## Run lifecycle

- **Run serialization chains on the ENGINE CALL, not on the state write.** Every engine call —
  query, proof, chat goal — goes through the controller's one queue (`#exclusive`),
  which dispatches after the previous call SETTLED, aborted proofs included. A successor that
  awaited its predecessor's settle promise would add a microtask hop a 4-tick test drain
  misses, and the state write is guarded by run identity anyway.
- With nothing live the engine call must go out in `run()`'s own tick — an unconditional
  `await previous?.done` suspends even when `previous` is `undefined`.
- `$state.raw` carries the state union because every transition replaces the whole member, so
  proxying only adds per-read wrapping. Deep `$state` does NOT break result identity —
  measured. Do not re-derive this as a correctness question.
- **The answer region is mounted in EVERY state.** `aria-busy` has to be readable while a run
  is live, so a region that appears at `settled` cannot announce its own replacement. `busy`
  means `running`/`cancelling` alone — booting is not a run, and treating it as one also left
  Cancel enabled during boot.
- An existence question projects no columns, so `answerRows` returns `[]` for it regardless of
  solution count. Mapping its 12 solutions would emit 12 unlabelled radios.
- **A run shows its answers as they stream**: `running`/`cancelling` carry the answers streamed
  so far, and the busy answer region lists their statements without citations, which open once
  the run settles. Only the live run's stream writes; a retired run's late answer is dropped.
- **Booting announces each phase once**: the status line shows one status per reported phase —
  start, `fetch`, `load`, then `verify` and/or `fallback` + `verify`, `restart` before a hung
  boot's retry — then ready, a size only where the worker declared one, never a percentage
  (`.claude/rules/engine.md` `Boot phases`).
- Disabling a focused button drops focus to `body`, so whether Cancel held focus must be read
  in `$effect.pre` and acted on in `$effect`.

## Answer annotations

Each settled statement carries one facts row (`dl.facts`) beneath it: Qualifier, Grade, Preferred,
Time, each pair only where the knowledge base marks one (`.agent/contracts/ann-u3.md`). The
panel derives nothing itself: `marksView` (`src/questions/marks.ts`) returns every value, the
once-per-document-run grade included, and the script maps it to label/value pairs.

- A one-statement answer renders its statement in a `div`: a `dl` cannot sit in a `p`.
- **A missing mark never reads as an absent one.** A document whose marks are not usable —
  failed, stopped, undecodable, duplicated or misaligned — counts in `TEXT.marksMissing`, shown
  after the statements; `loading` shows nothing. The notice says the annotations could not be
  shown, never that the knowledge base returned none (user ruling).
- `details.mark-goals` lists the marks goal and each returned solution verbatim, reusing the
  chat card's note and outcome wording: both show one Prolog goal's outcome.
- Labels translate; values stay English in both locales, like the statements they annotate.
- While a run is busy there is no row, notice or disclosure: the marks goal runs after settle.

## Answer records

- `DemoController.records` holds the settled answer's scope exclusions and superseded statements,
  read live under the run's own context (`.agent/contracts/n3.md`). At settle the controller reserves,
  in order, marks → scope → superseded → trace on the one queue, because every `solve` clears the
  proof cache. An answer, limit, cancelled or failure result reads them; an error or rejection does
  not.
- **A read that went wrong never reads as "none"**: a failure, stop, decode failure, missing engine
  method or a successful EMPTY scope list shows that read's own notice; loading shows nothing; the
  other read, the answer and the trace stand.
- A condition shows as the antecedent of "If X then it is false that a recommendation applies to the
  patient." (`src/questions/scope.ts`), else as its whole sentence quoted on its own — never spliced
  into the "do not apply" line. Superseded statements group by the engine's `derived` flag, which the
  panel never recomputes.
- The date control: an empty value is a clear; a half-typed or impossible day (`badInput`, or a
  non-day in a text fallback) keeps the page date and says so.

## Page viewer

- The ladder's guideline page is drawn by PDF.js (`src/provenance/pdf-viewer.ts`), never a
  browser's own PDF frame: the canvas paints the coverage row's physical page and PDF.js's
  transparent text layer carries the marks. Viewer and worker load through `import()` only when
  the reader selects Load page viewer, and both stay out of the offline precache. It fetches the PDF whole
  (`disableRange`): over a host that answers byte ranges, PDF.js otherwise asks for them, and the offline worker's whole
  copy answers each one with bytes PDF.js refuses (`Bad end offset`); `pnpm browser:check`'s server answers ranges.
- The passage is marked where the page's text items hold it (`src/provenance/locate.ts`), read
  the way the producer's extraction headers say it was written: NFKC-folded with whitespace,
  soft hyphens, case and the table joiners `.` `:` `;` removed, and with any item that is one
  list bullet (`•`, or the symbol-font bullet extracted as `ï`) or one list label (`1.`, `a.`)
  alone skipped, because list markers are scaffolding outside the passage. A passage whose start
  runs off the page end is marked as continuing; failing both, a passage whose sentences sit in
  order with text between them — a table's sources and abbreviations lines, also scaffolding —
  is marked sentence by sentence; otherwise an unlocated passage marks nothing and says so —
  never a guess. `tests/passage-locate.test.ts` grades every shipped coverage row.
- `.page-viewer` carries `data-document`, `data-state`, `data-page` and `data-coverage`, the
  handles `pnpm browser:check` reads.
- `PageViewer.svelte` is the one viewer: the ladder and the corpus browser both mount it.

## Corpus browser

- The explore area's second part (`CorpusBrowser.svelte`), below the clinical network: every
  document's coverage row, filterable by document, region or section. Opening one resolves its
  evidence through the ladder's `loadEvidenceDocument` and its page through `PageViewer`.
- Nothing loads until the reader selects Browse every document: the list
  (`corpus-index-*.json`) stays out of the answer path and the offline precache. Its passage note
  says the wording is the document's record — not a Prolog result's, as the answer panel's does.
- **Superseded marks** (`.agent/contracts/n5.md`): Browse reads `clinical_supersessions/1` once, on the
  controller's one queue and undated, so a mark states a fixed record whatever the page date. A list row counts
  its superseded statements, a toggle narrows the list to them, and an opened document strikes each superseded
  sentence with its `Superseded <date> · <citation>` line. A read that could not answer shows one notice above
  the list and in every opened document, whether its evidence loaded or not — never "none" (F1).

## Deep links

- The URL carries the selected catalog id alone (`?q=`, `src/questions/link.ts`). Load and
  `popstate` SELECT and never run; an id outside `QUESTION_IDS` is dropped by `replaceState`,
  so it adds no history entry; each later selection pushes one. `tests/question-link.dom.test.ts`.
- App reads `?q=` on mount, so `tests/support/dom-setup.ts` resets the URL before every dom
  test; without it one suite's selection preselects the next suite's question.

## Accessibility

- `svelte-check --fail-on-warnings` is the a11y linter here.
- The compiler rejects a click handler on `role="listbox"`
  (`a11y_click_events_have_key_events`) because it cannot see that an aria-activedescendant
  widget keeps its keyboard path on the combobox. One scoped `svelte-ignore` carries that;
  delegating the click to the listbox also replaces six per-option handlers with one.
- **The combobox is hand-authored — keep it that way.** A component library was rejected for
  it.
- APG's select-only example commits the active option on blur. This widget **cancels**
  instead, matching a native `select`, because a selection starts a Prolog run.
- Svelte 5 `unmount()` returns a promise → `void unmount(app)` in tests.

## Smoke

`pnpm smoke` always runs `pnpm build`, copies `dist` under a nested path, serves it with a
request log, drives chromiumfish, and compares the rendered canonical text against the answer
read out of the vendored bag **at run time** through `verifyBag`.

- **Both browser lanes steer by locale-independent handles alone**: `data-action` on the
  `run`, `find-in-graph`, `load-page-viewer`, `explore-graph` and `language-switch` controls,
  the About count read from `data-documents`, and the boot phase read from `main`'s
  `data-boot-phase` (`start` until the worker reports one). An accessible name is copy, so a lane that
  selects by one breaks on a reworded string with a timeout instead of a diff.
- It keys on `[role="option"][id$="-option-<questionId>"]`; option ids are
  `${uid}-option-${questionId}` and render in `QUESTION_IDS` order.
- It must open the canonical-answer disclosure before reading it — a `<details>` body is not
  visible, so a visibility wait times out at 45 s.
- **Smoke refuses a build stale against the bag.** `pnpm build` copies whatever
  `kb/generated` holds, so a skipped `pnpm kb:build` ships a page that boots and answers from an
  older knowledge base. After its own build, smoke requires the manifest's input digest to equal
  the digest the verified bag yields now and the served saved state to hash to the manifest's pvm
  record. Its two in-process controls alter that digest and flip one served pvm byte, and its
  lane-level firing input serves the same build stripped of the hashed pvm, which the boot grader
  must refuse.

## Shipped bounds

| bound | value | why |
|---|---|---|
| `TYPEAHEAD_MS` (`QuestionCombobox.svelte`) | 500 ms | the typeahead buffer's life, the APG figure; `pnpm test:browser` K5 grades both sides of it |
| `DEMO_BUDGET` (`DemoController.svelte.ts`) | 5 000 000 inferences, 5 000 ms | one prepared question's request-wide budget, its marks goal's too; shipped catalog peaks sit orders of magnitude below it |
| `CHAT_BUDGET` (`DemoController.svelte.ts`) | `DEMO_BUDGET`, answer cap 50 | one read-only chat goal; the model reads at most `TOOL_RESULT_MAX` of it, the card shows all |
| `TOOL_RESULT_MAX` (`src/chat/result.ts`) | 8 000 characters | the text one call hands the model, ~2 000 tokens; a cut names what it left out |
| `MAX_MESSAGE` (`ChatPanel.svelte`) | 4 000 characters | the bridge's own `MESSAGE_MAX`, held in the field |
| `DEADLINES` (`server/chat.mjs`) | call 30 s, turn 180 s, control 30 s | a browser that never answers a call, a turn that never ends, a child that never answers a control request; a live turn measured 4–22 s |

## Chat

- `ChatPanel.svelte` sits above the built-in combobox. Its status and alert regions are mounted
  from the first render, and the conversation region carries `aria-busy`, for the reason the
  answer region does (`Run lifecycle`).
- A part's tag is TEXT — `KB qN`, `Web N`, `Model`, `Unverified` — never colour alone. A KB tag
  links its card, a Web tag the turn's numbered source; a tag whose target sits in a closed
  disclosure opens it before scrolling (`show`).
- The page renders segment text as it is; the model's guide asks for plain text, because a
  Markdown mark would show as a literal character (`server/chat-guide.md` rule 7).
- A turn keeps the date it was sent under (`data-evaluation-date`; `.agent/contracts/n4.md` T1–T2): a
  turn with query cards says it in words, and each card beside its goal. A reply with a part labelled
  `kb` shows the exclusion line through `src/questions/ScopeExclusions.svelte`, the answer panel's own
  component, read by `ChatHost.scope` under that date and never through `runGoal`, so it makes no
  query card; a failed read shows the answer panel's notice, never "no exclusions" (X1–X5).
- The panel's view model is flattened in the script (`turnView`): ESLint types a `.svelte` import
  as `any`, so a narrowed member access in markup reads as unsafe (`.claude/rules/toolchain.md`).

## User review

- **A visual unit's user review = the live interface** (user ruling). Hand over the running app
  (`pnpm build && pnpm preview`, or `pnpm dev`) with the click path to each changed state, and
  record the review owed until the user rules. Capture folders feed `pnpm visual-qa` and
  `reviewer` passes.
- The clinical network, on the page's Graph section (`.agent/contracts/g5.md` `## Look` holds its four look
  questions): Explore the network → the acute pain view; the other pain types, Full network, Boundaries; search `opioid
  therapy`, then a rule from its list; a document kind off and on; the table; run "When should clinicians consider opioid
  therapy for pain?", open its explanation, select Find in graph, then source 2 with the trace open. Repeat in Japanese,
  in the dark theme and at phone width.
- The answer's evaluation date, exclusion line and superseded group: leave **Evaluation date** empty, run "How should
  clinicians treat opioid use disorder?" → three struck statements under "No longer applying: superseded statements", each with
  its `Superseded` line; open the exclusion line under the answer; set the date to 2022-12-28 and run again → the same three,
  unstruck, under "Statements derived for this evaluation date"; set 2022-12-29 → struck again. Repeat in Japanese, in the dark
  theme and at phone width.
- The ladder's checked-comparisons list has no catalog path: `pnpm dev` serves it on `/review.html`,
  the shipped ladder over a live proof that passes `guideline_satisfies/6` (n19, user ruling). The
  build leaves the page out.