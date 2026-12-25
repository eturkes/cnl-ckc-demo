# Deferral queue

The queue `.agent/spec.md` `Tasks` points at: off-spine improvements, held out of the
attached state because the queue has no size bound. Each entry carries the acceptance check that
closes it and a `pri` — `high` = a defect reachable in the shipped product, `med` = a gate or
evidence gap under a durable claim, `low` = a feature or a tidy-up. A row closes on its own
acceptance check and leaves in that commit; the index at the foot collapses the `high` +
`med` set to one line each.

- **Two coverage passages do not locate on their recorded page** — the owned page viewer
  marks a passage where its page's text holds it (`tests/passage-locate.test.ts`: 467 whole, 21
  continuing, 4 not found). `cdc2022-opioid-rec06` and `rec07` record page 14 (producer
  `coverage.tsv` B3-09, B3-10 `p14`), yet each passage sits whole on page 13, where BOX 3
  begins; the producer's own census places both there (`audit/census-map.tsv` `p013.C13`–`C15`).
  The producer (`cnl-ckc`) owns the fix. Accept: each of the two either locates after a
  re-vendored bag corrects its region page, or carries a recorded producer reason, and the
  census in `tests/passage-locate.test.ts` moves with it. `pri` low. **User ruling**: keep it
  owed to the producer — no demo-side declared limit.
- **C6 left `tests/m1u7-port.test.ts` with the sentence caps** — the archived m1u7 contract's C6
  (a 30-word sentence planted in `INSTRUCTIONS` or `DESCRIPTIONS` fails `copy:check`) lost its
  subject when the caps retired; both cases and their mutant
  `inv m1u7-port: instruction word ceiling raised to thirty` were deleted, and the suite's
  firing record became `inv m1u7-port: a non-role root token planted`. Re-open trigger: a user
  ruling that restores a sentence-length check. Accept: C6 returns with that check and is seen
  red on a planted over-long sentence. `pri` low. **User ruling**: retire the caps and delete C6.
- **`binding:check` still dominates the gate, and its wall drifts with the host** — after n14
  (`83cd690`: 35.7–36.9 s at comparable load) the closing gates on `0acbd24` printed 51.1 s and
  42.7 s from a 1-min load near 2, while the same tree's summed test-file durations rose from
  178–182 s to 219–226 s: the host ran about 20% slower, and an alternating A/B still showed n14's
  cut (36.3 / 41.4 s against 47.9 / 48.7 s). The makespan is now bound by total work (201 s summed
  over 106 files on 8 cores, longest file `clinical-records` 26.1 s). Re-open trigger: three
  consecutive `pnpm gate` runs on one host, each starting at a 1-min load below 2, print
  `binding:check` above that host's bound — 45 s on the Core Ultra 7 268V these figures come
  from, 110 s on the i7-8650U, which printed 89.7–98.9 s (user ruling: per-host baselines).
  Accept: a speedup at equal strength — every check still runs and fires on its planted
  input — that an alternating A/B, two runs per arm against the tree it replaces, shows cutting
  `binding:check`'s wall by at least 15%. `pri` low.
- **The scope exclusion line has no containment row** — `src/questions/ScopeExclusions.svelte` renders
  KB text: each condition (`.condition`), its source document ids (`.condition-sources`) and the summary
  line that opens with the first two conditions. None of those selectors carries `overflow-wrap`, and the
  file has no `tools/presentation-check.mjs` `CONTAINMENT` row, so a long unbroken token (a document id,
  a hyphenated KB term) can widen the answer column and a chat turn. `pnpm visual-qa` reads no overflow at
  320 px on today's eight conditions, with the line open in the answer panel and in the chat. Found at n4,
  which moved the line out of `AnswerPanel.svelte`. Accept: a `CONTAINMENT` row for the file naming each
  selector that renders KB text, each carrying `overflow-wrap`, refused by name under the
  `overflow-wrap stripped` control. `pri` low.
- **Most contract predicates still lack a shrinking property test** — `.agent/law/late.md` `Engineering`
  gives each contract predicate over its input domain (invariant, round trip, reference oracle,
  metamorphic relation) a property-based test under a seed the gate fixes. fast-check and
  `tests/support/property.ts` (`holds`, the seed fixed) carry the step ledger's
  (`tests/gate-ledger.test.ts` P1–P4) alone. Two suites hand-roll generation that cannot shrink a
  counterexample — `tests/marks-view.test.ts` M9 over 128 fixed seeds, the exhaustive data
  replacement of `tests/engine-readonly-guard.test.ts` G10 — and the rest pin their predicates by
  examples: the term decoder (`src/engine/terms.ts`, `tests/engine-u2-port.test.ts`), the
  read-only guard's default deny (`src/engine/readonly.ts`), and the claims seed's hash-keyed merge
  (`tools/claims-sweep.mjs`).
  Accept: each predicate named here holds as a property test through `holds`, derived from its
  contract and seen red on a planted wrong implementation; M9 and G10 keep their cases beside
  it; every shrunk counterexample stays as an example case. `pri` med.
- **No reader of untrusted or byte-level input has a coverage-guided fuzz target** —
  `.agent/law/late.md` `Engineering` gives such code a fuzz target beside its property test, the gate
  replaying the committed seed corpus and every crash input, the campaigns in the campaign tier
  (`.claude/rules/gate.md`). Five readers carry none: the read-only guard over model-written goals
  (`src/engine/readonly.ts`), the chat bridge's request bodies and `codex app-server` lines
  (`server/chat.mjs`), and the release intake's SSHSIG parser (`tools/kb/sshsig.mjs`), archive
  reader (`tools/kb/bag.mjs`) and sidecar and provenance parsers (`tools/kb/release.mjs`).
  Accept: each reader has a coverage-guided fuzz target, its tool chosen by research, that reuses
  the property harness of the row above and finds a planted crash; `binding:check` replays its
  committed seed corpus and every crash input as pinned examples; a time-boxed campaign over each
  runs in the campaign tier. `pri` med.
- **The live-engine suites time out inside the load envelope** — `pnpm gate:fast` on the refresh
  tree ran the whole suite (its `package.json` change reaches every test) beside another
  project's mutation campaign and went red: 12 cases in 5 files (`clinical-answer-live` A2/A3,
  `clinical-inference` P4 at its 120 s timeout and P6, `engine-u2-port` P3.8 timed out with six
  later cases of that file failing on assertions — inferred to follow its session —,
  `kb-derived-assets`, `legacy-export-lane` D3/D4), 1-min load 13.18 and 5-min 14.22 at its end.
  The same five files alone, tree unchanged, passed 50/50 at load 10.29. The refresh's first
  `pnpm gate` then went red the same way in `binding:check`: `engine-budgets` P2.2 timed out at
  6450 ms with 18 later cases of that file failing, and `clinical-answer-live` A2/A3, at 1-min
  load 4.26 → 10.23 across the run; both files alone, tree unchanged, passed 46/46 at load 8.04.
  Each a flake inside the ≤ 2.9× cores envelope (`.claude/rules/gate.md`), which was measured
  over 1014 tests where the suite now runs 1823. Accept: one cause found by a discriminating
  experiment — the envelope re-measured on the current bag by consecutive full runs at recorded
  load, or the cases made to pass at equal strength inside it — and the envelope paragraph's
  figures re-derived from that record. `pri` med. Witness: `pnpm gate` on `671b63d` (prototype +
  spec diff alone) went red in `binding:check` the same way — 109 failures, every one a 5000 ms
  timeout or an exhausted proof budget (`clinical-proof-live` B2/B4 `got limit`, `ci-gate` ×3) —
  at 1-min load 16–20 from other projects' fuzz, Prolog, Lean and mutation runs. Witness: `pnpm
  binding:check` on the g2 tree (i7-8650U) at 1-min load 9–12, beside another project's gate,
  went red in 6 cases — `clinical-answer-live` A2/A3, `clinical-inference` P6, `engine-budgets`
  P4.3 then P5.2 on its session (`Unknown procedure: system:clinical_run/2`, inferred to follow
  the timed-out cancel), `kb-derived-assets`, `clinical-binding` E3 (`rec02: expected 0 to be
  greater than 0` cited lines, its before-proof inferred cut short) — and the five files alone,
  tree unchanged, passed 66/66 at load 5–9. Witness: `pnpm gate:fast` on the g4b tree at 1-min
  load ~10 beside other projects' Verus and Python gates timed out 4 cases — `clinical-answer-live`
  A2/A3, `marks-live` M5 + M9, `network-fields` F10 — and the three files alone passed 51/52 at
  load 5–9, F10 timing out again; F10 alone took 3476 ms (it derives the network twice), a
  producer g4b leaves unchanged. Witness: `pnpm gate:fast` on the g4c harness tree at 1-min load
  10–16 beside nedo-spyre's Python jobs went red in 10 files (`census` failing to collect,
  `when-to-use-opioids/cdc2022-opioid-rec02: limit`; `engine-readonly-session` G4 hitting `limit`
  after 7100 ms with its later G4/G5 cases failing in 1–35 ms on that session; the live
  `clinical-*` files); `census` alone failed the same way at load 10–12 (`…rec01: limit`), and
  `engine-readonly-session` alone passed 279/279 at load 14 — no file the harness touches.
  Witness: on the i7-6820HQ machine, three `binding:check` runs beside a resident CPU-bound
  process and other sessions' compiles and Prolog runs timed out 2–3 cases each at 1-min load
  12–18 — `network-fields` F10 in all three (7094 / 7983 / 7087 ms), `clinical-answer-live` A2/A3
  in two, `kb-derived-assets` and `network-codebook` K2 in one — with 2190/2192, 2103/2105 and
  2102/2105 passing; F10 alone took 3861 ms at load 7 and timed out at load 14 there, as it did
  on the i7-8650U at load 13–16 (8571 ms). Witness: on the i7-6820HQ machine from a quiet host
  (1-min load 2.3–2.4: one resident CPU-bound thread, no foreign job) `binding:check` on `8ac4314`
  timed out `network-fields` F10 (10268 / 9066 ms) and `clinical-answer-live` A2/A3 (7898 /
  5184 ms) at vitest's default worker count, the suite itself taking the load to 11–13;
  `VITEST_MAX_WORKERS=4` left F10 alone red (5685 ms) and `=2` passed 2105/2105 in 313 s (F10
  4583 ms); alone there F10 takes 3.5 s and A2/A3 2.7 s — host CPU, the slower-host case of
  `.claude/rules/gate.md`, never load. Both carry a 30 s timeout since (`.agent/spec.md`
  `Decisions`), and `pnpm gate` passes there from a quiet host; six more cases still pass within
  1 s of the default at the default worker count — `clinical-inference` P1 (4820 ms) and P6,
  `kb-derived-assets` "keeps event and operator context nodes" (4733–4917 ms), `network-codebook`
  K2, `clinical-records` T6 and T7 — and a worker cap only moves which case sits nearest the limit
  (4: `marks-live` M2 4610 ms; 2: `clinical-inference` P8 4778 ms). Witness: `pnpm gate:fast` on
  the g4c harness commit's tree there, its steps all at once, timed out `legacy-export-lane` D3/D4
  alone (2191/2192); the file alone passed 11/11, D3/D4 in 1777 ms.
- **`ci:gate` reads a job's verdict before GitHub records it** — `tools/ci-gate.mjs` read run
  41864143546 (`8b1c6ad`) as `completed`/`success` while the `engine:check` job record still carried
  no conclusion, counted the empty value as red and exited 1 on a run whose 20 jobs are all
  `success` on re-read (ledger row classified `gate`). Accept: a run record with a completed run and
  a job lacking its conclusion re-reads the record (bounded) before grading, a case in
  `tests/ci-gate.test.ts` holding that a job conclusion arriving on the re-read grades green and one
  that never arrives still grades red, seen red on the current wrapper first. `pri` med.
- **The UI catalogs predate the one-idea sentence register** — `CLAUDE.md` `Authoring`
  `Human-facing` asks for short sentences, one idea each; `src/i18n/en.ts` + `ja.ts` are unswept
  (the README is swept, d1). Accept: a consistency pass over both catalogs splits each multi-idea
  sentence, `pnpm copy:check` stays green, and a copy change that alters an accepted surface's
  layout stops for the user's ruling (`.agent/spec.md` `Decisions`, accepted surfaces). `pri` low.
- **Eight evidence branches are cited nowhere** — the machine-move ruling kept every `wt/*`,
  `wip/*` and `worktree-agent-*` branch on `origin`, and a name-bounded search of `.agent/`,
  `docs/`, `.claude/` and every commit body finds no record using `wip/d15`, `wip/mnt2-probe-r2`,
  `wip/mnt2-probe-r3`, `wt/rev-m1u3`, `wt/rev-m1u4`, `wt/rev-m1u7-1`, `wt/tester-d18` or
  `wt/tester-d21`. Accept: each is named in `.agent/contracts/evidence-branches.md` with what it evidences, or
  removed locally and from `origin` on the user's go. `pri` low.
- **The KB offers naloxone to every patient** — release `kb-2026-10-29-rc.1` translates
  Recommendation 8 sentence 4 unconditionally (`Every clinician should incorporate a
  risk-mitigation-strategy … and should offer a naloxone-dose.`), while the guideline sets it
  "before starting and periodically during continuation of opioid therapy" (its first sentence)
  and `rec08-imp03` S1–S8 carry the conditions (prescribing an opioid; overdose history, substance
  use disorder history, sleep-disordered breathing, 50 MME/day or more, benzodiazepine, lost tolerance,
  higher dosage). The demo shows what the KB exports, so the fix is upstream. Accept: a `cnl-ckc`
  release whose rec08 S4 carries the opioid-therapy context, vendored by `pnpm kb:fetch`. `pri`
  low.
- **A head citing an earlier sentence's referent whose `Deps` its body leaves unbound refuses the
  build** — README-dist admits a head citing an earlier sentence's product referent (`Order`,
  `Proof traces`), and a split's variants mint one `ref(N)` told apart by `Deps`. Where those
  `Deps` hold a variable the citing clause's body leaves unbound (`_` included), no reading tells
  two such citations apart, so `tools/kb/frames.mjs` refuses it by name (`… depends on <variable>,
  which the body leaves unbound`; `.agent/contracts/g2r.md` D10). Whether upstream's compiler
  emits such a citation is unconfirmed. Accept: upstream's compiler shown to emit it (a `cnl-ckc`
  release, or its compiler on a two-sentence document) and the projection reading it faithfully,
  a case in `tests/frames.test.ts` seen red on the refusing reader first; or upstream shown never
  to emit it, that evidence cited. `pri` low.
- **The network's text width matches its model box on Chromium alone** — the build sizes every
  label from HarfBuzz's unhinted advances, and `src/network/canvas.ts` draws with
  `textRendering = 'geometricPrecision'` because stock Linux Chromium otherwise hints them ("MME
  unit per day": 106 px for a 104.83 px box, `.agent/contracts/g4.md` R2). `pnpm layout:check`
  runs Chromium alone, so an engine that ignores canvas `textRendering` and hints advances would
  draw labels past their boxes unseen. Accept: `measureText` width of the asset's labels equal to
  the HarfBuzz advance within 0.01 px in Firefox and WebKit through `playwright` at DPR 1, 2 and
  3, or the lane run on those engines green. `pri` low.
- **`layout:check` reads no arrowhead direction** — `.agent/contracts/g4.md` R6 states an
  arrowhead's place and size (`tip at its end, 7 px long and 6 px wide`) and no direction, and the
  blind oracle (`tools/layout-probe/oracle.ts`) matches a filled triangle by a vertex on its
  path's end, its length and its width alone, so a head turned about its tip passes the lane.
  `pnpm layout:budget --fidelity` refuses one (g4h K3 control `wrong-tangent`, by its `tip`
  predicates), on the Intel display alone. Accept: R6 states the head's axis, the line's tangent
  at its end, and `pnpm layout:check` refuses a head turned about its tip by a named predicate,
  seen red first on an `inv layout:check:` mutant; g4d's rendered lane may carry it. `pri` med.
- **`layout:check`'s label + interaction predicates never grade the GL route** — g4d part 1 (`.agent/contracts/g4.md` `### Geometry backends`) draws labels on the
  label canvas over WebGL geometry by default, while `pnpm layout:check` grades R1–R6 on the forced `geometry: '2d'`
  route alone; the label painter and input handlers are shared code, so the GL route's labels and taps rest on that
  sharing plus `pnpm webgl:check`'s label smoke. Accept: a grader unit maps each `layout:check` label + interaction
  predicate and its firing onto the GL route's observation (the label canvas's text calls + bitmap, taps through it),
  each seen red first on a planted GL-route label or tap fault (`g4d-ruling.md` R-P3). `pri` med.
- **`layout:check`'s bitmap sample reads the live canvas through `getImageData`** —
  `tools/layout-probe/probe.ts` `pixelRead` calls it on the renderer's own canvas. On the Intel
  display headed Chromium moves a default 2D canvas from GPU raster to CPU raster at its second
  such read, and the two rasters differ (g4h `80a2b1a`: `layout:budget`'s pages read through a
  copy since). The lane runs a headless shell, where the raster path a canvas takes, and whether a
  read moves it, is unmeasured. Accept: the probe reads through a copy that leaves the canvas as
  it was, or a measurement on the lane's shell shows a first and a later read of one unchanged
  view byte-equal to a copy's, recorded in `.agent/contracts/g4.md`. `pri` low.
- **A fidelity control with no case reads as fired** — `tools/layout-budget.mjs` `fidelityCell` reads a
  control as fired when none of its cases is missed, so a control-table row whose `views` name no scene
  view grades `0/0 refused` and the run still ends `controls fired`. Every row of the g4h tables holds at
  least one case in the qualification of record (`.agent/contracts/g4d.md`). Accept: a full
  `pnpm layout:budget --fidelity` run whose control row names no existing view exits 3 naming that
  control, seen red first on a planted row. `pri` low.
- **The saved image's bytes follow the build host's timezone** — `tools/kb/produce.mjs` pins
  `Date.now` to 0 so two builds agree, but the WASM runtime writes each ZIP entry's DOS time as
  local time, so one tree builds a `kb.pvm` 12 bytes apart under two timezones: offsets 12–14,
  149–151, 668017–668019 and 668082–668084, four entries' time and date fields; sha256
  `f740c5d1…` under `TZ=Asia/Tokyo`, `93dc13df…` under `America/New_York`, on one host and one
  tree. `pnpm kb:reproduce` builds twice in one timezone and cannot see it; the PVM's hashed file
  name, the manifest's digest of it and the offline cache name move with the host. Every other
  generated file is byte-identical across the i7-8650U and i7-6820HQ machines. Accept: forced
  builds under `TZ=Asia/Tokyo` and `TZ=America/New_York` yield one `kb.pvm` digest, graded by
  `pnpm kb:reproduce` running its second build under another `TZ`, seen red first. `pri` low.
- **The README's chromiumfish step leaves the browser lanes unable to launch** — `README.md`
  `Prerequisites` installs it with `pnpm add -g chromiumfish`; chromiumfish 0.2.8's Linux build
  `151.0.7922.170` ships no `chrome_crashpad_handler`, and its Chromium aborts at startup without
  one (`posix_spawn …/chrome_crashpad_handler: No such file or directory`), so on a host set up
  from the README alone `pnpm smoke` and `pnpm test:browser` exit 1 with `browserType.launch:
  Target page, context or browser has been closed` (the i7-6820HQ machine). The handler from the
  Chrome for Testing build of the same `MAJOR.MINOR.BUILD` (`151.0.7922.138`, `chrome-linux64.zip`)
  placed beside `chrome` clears it: `pnpm smoke` ok, `pnpm test:browser` 11/11. Accept: a host set
  up from the README alone passes `pnpm smoke` — the README names the repair, or
  `tools/browser.mjs` `launch` refuses a build without the handler by name with the fix, or a
  chromiumfish release ships it. `pri` low.
- **The curve-slab check reads the Bézier parameter as the arc fraction** — `curveSlabs`' `irregular`
  flag (`tools/layout-budget/fidelity.mjs`) samples a slab's radius of curvature at nine arc lengths and
  takes each as the curve parameter, `t = s / total`. For R6's lines — the control point on the chord's
  perpendicular bisector — the speed is least at the apex, so the flagged stretch holds the true tight one;
  an asymmetric curve could be flagged off its tight stretch, and a tight stretch narrower than one sample
  step (slab / 8) can be missed. The same function builds its stroke piece with two properties no code
  reads (`start`, `end`). Accept: the flag reads the parameter at each arc length from the pieces' own
  table, `tests/layout-budget-fidelity.test.ts` F49 E gains an asymmetric bend whose flags equal the
  curve's own derivatives, the unread properties leave, and the K3 qualification (`pnpm layout:budget
  --fidelity`, `--arm canvas` and `--arm glref`) passes again on those bytes. `pri` low.
- **A knowledge-base URL reaches `href` unchecked.** The answer panel's superseded facts line and the corpus
  browser's superseded marks render each record's `url` as a link target as the engine read it
  (`src/questions/records.ts` `decodeRecords`); a record carrying `javascript:` or another scheme would ship as a
  live link. The bag's records hold `https` URLs alone, and the KB enters by a signed release only. Accept:
  `decodeRecords` refuses a URL whose scheme is not `http` or `https` as a decode error, red-first with such a
  record, and both surfaces show their unavailable notice for it. `pri` low.
- **The corpus row's close button wraps in Japanese at 320 px.** An opened row's `閉じる` breaks onto two lines
  at 320 px in the Japanese interface (n5's captures; the row layout predates n5). Accept: `pnpm visual-qa`'s
  corpus states at 320 px in Japanese read the button on one line, checked on the capture. `pri` low.
- **The display-period read refused a sound page's trace once** — the C0 preview of sigma r2 (`wip/g4d-spikes`
  `d509492`) exited 3 at 375 × 812 light: `TraceError: presentations out of order at draw 3`
  (`tools/layout-budget/trace.mjs` `presentedDraws`, through `periodOf`), then passed that cell three times on the same
  bytes and once on r1 (`275ac46`, the same trace path; `.agent/contracts/k3u.md` `## C0 preview`): a flake, its trace not kept. It
  recurred in k3s's requalification (glref on the S7 tree `8bcff2c`, the display-period read at the 375 × 812 dark cell's
  start: `TraceError: draw 2 presented before its mark`), with `--keep-traces` on: that flag keeps the trials' traces, never
  `periodOf`'s, so a recurrence is never kept and the arm reruns whole. Accept: `periodOf` keeps its trace when the
  read refuses (a harness change: it lands where the runs of record are taken again anyway), then a recurrence's kept trace
  read and classified — a reporter quirk the extraction then tolerates, with that trace as its pinned case, or a page
  defect fixed. The first half landed with c2r R9c: a refused read writes `trace-period-<viewport>-<ms>.json` into the run's
  record directory. The second shape, `draw 2 presented before its mark`, matches R9's reporter inversion, which R9a now
  repairs; no kept trace confirms it for this read. `pri` low.
- **The fidelity grader grades on one thread.** A 1152 × 660 cell of `pnpm layout:budget --fidelity` takes about 42 min,
  its Node grader near one full core at a 1-min load of 3–5 (`glref`, `0cc8d74`), so a three-arm requalification takes
  hours, and a busy host pushes a cell past the 1 h unit cap (load 52: the stopped `0cc8d74` requalification). Accept:
  the per-case grading runs in parallel (worker threads) or speeds up otherwise at equal strength — every check and
  control unchanged and still firing on its planted input — a 1152 cell's wall-clock measured on one host before and
  after, and the K3 qualification passes again on those bytes. `pri` low.
- **The gate grades each mutant's code anchor but never the test name its check selects** —
  `tests/mutant-anchors.test.ts` holds every `tools/mutants.mjs` edit anchor to one occurrence, while a
  vitest check's `-t` name goes ungraded until `pnpm mutate` refuses it at baseline (`selects no test on
  the pristine tree`, exit 2). Re-pinned figures left two firing records unrunnable that way:
  `records 28 negated folds` (now 13) and `records the 67 shortcuts …` (now 54), fixed by msel. Accept: a
  `tests/mutant-anchors.test.ts` case refuses, by label, a vitest check whose name matches no title its
  suite can produce (`it`/`test`/`describe` titles with `.each` placeholders `%s`, `$name` read as
  wildcards, describe + case joined), seen red on a planted renamed title, green over the real table.
  `pri` med.

- **`presentedDraws` never proves that the presented reporter carries its draw's main frame** —
  `tools/layout-budget/trace.mjs` joins a draw to its main frame's sequence and takes that sequence's one
  `STATE_PRESENTED_ALL` reporter, and Chromium classes a reporter ALL whenever no partial update is flagged
  (`compositor_frame_reporter.cc` ~2055, Chromium 153.0.8010.12), so an impl-only reporter of a sequence whose main frame
  ran late could lend a draw its time without its content (`.agent/contracts/c2r.md` R9). Unobserved: a commit-after-mark
  stage check refused none of 37,042 draws over 139 kept traces. That check is necessary, not lineage — a reused
  sequence's later commit and a begin-only containment pass it (consultant-20 r2 K11) — while Perfetto's flow edges carry
  exact row numbers (`export_json.cc` ~1082, ~1120–1124), so the main frame → `ProxyImpl::Commit` flow chain is
  readable. Accept: `presentedDraws` refuses a draw whose selected reporter does not hold, inside its `Commit` stage
  (both ends), the flow-linked commit of the draw's own main frame — planted wrong-commit, reused-sequence and
  missing-commit traces each seen red — while the g4c suite's synthetic reporters and `trace-200-trimmed.json` gain the
  stage and flow events real traces hold, every assertion unchanged; a census over the kept traces names each newly
  refused draw. `pri` med.
- **`recalibrate` and `referenceUsable` refuse a held-out block exactly 5 % off its candidate** —
  `tools/layout-budget/runner.mjs` reads the held-out drift as `heldOut.median / candidate.median − 1` against `≤ 0.05`, and
  that ratio reads 420 / 400 − 1 as 0.050000000000000044, so the inclusive bound c2r R3 states ("within ±5 % of it")
  refuses its own edge; admission's same form was fixed at c2m on tester-18's red (`.agent/contracts/c2m.md` `## Rulings on
  tester-18`). Accept: a held-out block at exactly ±5 % promotes and `referenceUsable` admits the record it writes, each
  seen red on the ratio form, and 5.01 % still misses. `pri` low.
- **T8b's B script is exact on the Mac reading's inputs alone** — `tools/layout-budget/b-rule.mjs` (scientist-17 r2 V1,
  `.agent/contracts/c2r.md` `## T8b`) compares the sham's and the plant's profile fields with each other alone (a field
  absent from both passes) and never with a pinned host identity, argv or a full control and lock roster; it admits an empty
  claim or preflight list; it checks the manifest's slot count, never T3's rotation and uniqueness, so a duplicate final slot
  reads one batch twice; it sums the three arms' rates in floating point, so 148 + 700 + 152 of 20,000 reads
  .05000000000000001 and skips an eligible B; a resample reading `unread` counts as a non-exceedance; its comment still says
  every preflight must be `bound`. The Mac reading reached none of these (r2 re-checked its inputs). Accept: before any
  second T8b reading, each gap a case seen red on `8b7acf9`'s script — a planted input refused by name per validity gap, the
  integer-count tie selecting the smaller B, an unread resample's handling ruled by a `scientist` against T8b's "unread
  result" and pinned — while the Mac reading's own inputs still read B 10. `pri` low.
- **C2's planned units drop each leg's window, sender record and dither** — `runArm` (`tools/layout-budget.mjs`) returns
  `{ arm, missed, slots, worst, ends, workload }` from the `b2Run` it calls, so the C2 session record keeps no leg's
  `windows` (`longGaps`, `maxGap`), sender `{ steps, late, worst }` or start dither, which c2i G9 + G13 keep for `b2Run`'s
  own records and its `## Limits` reads for the C2 of record; a `--keep-traces` run keeps the sender record, dither and
  release in each attempt's `ownership-*.json` sidecar and the windows in its trace, joined to the planned slots by
  timestamp, and a run without `--keep-traces` keeps none of them (`.agent/contracts/c2i.md` `## Limits`). Accept: a planned C2 unit carries each leg's window line, sender record and
  dither, seen red on `runArm`'s current return, and the trace recovery reads equal to them on one development C2. `pri`
  low.

- **Property tests draw fast-check doubles that cluster at zero** — `fc.double({ min, max })` spreads over the float bit
  patterns, so a range holding 0 puts most draws next to it: 92.5 % under 1e-3 in magnitude for −40…40 and −400…400, and a
  0…1 range lands 0.1 % of draws in its middle half (`fc.sample`, seed 20261104, 20,000 draws). An absolute tolerance
  then reads most cases as trivially equal: k3st's R1 passed on a sub-quadratic cut at P's midpoint until it drew
  integers scaled. 65 calls across `tests/layout-budget-fidelity.test.ts`, `tests/layout-budget-gesture.test.ts`,
  `tests/layout-budget.test.ts`, `tests/layout-budget-select.test.ts`, `tests/layout-budget-fidelity.blind.test.ts`,
  `tests/network-layout.test.ts` and `tests/support/network-stroke-cases.ts`. Accept: every property whose generator range
  holds 0 draws from an even spread (integers scaled, or a shared arbitrary in `tests/support/property.ts`), a gate check
  refuses a bare `fc.double` over such a range, and each rewritten property is seen red on a planted defect its old draws
  missed. `pri` med.
- **`fold-cut` has no live witness** — k3st's `## Controls` plants a folded run's ink clipped by both of its own sub-run's
  end planes (`.agent/contracts/k3st.md` part 4b2b ruling), and no case grades it: on `fit` at d2 the plant at `line:298`
  moves 4 of 61 runs and decides no band miss (band unresolved), every fold run at fit decides none on any canvas, and no
  roster case folds a run within its own span. Until then `K3_UNMEASURED` names it on every C0 verdict line and the
  styled gold's fold-membership rule stands unwitnessed on the GPU arms. Accept: a roster case whose run folds within its
  own span away from other ink, the clipped fold read as a decided band miss on the gold's CPU raster at every canvas
  (`controlManifest` live, never `VACUOUS`); then glref's `fold-cut` plant (a sweep clipped by both end planes) refused
  beyond its clean case on the panel and `fold-cut` gone from `K3_UNMEASURED`. `pri` med.
- **A near-exact retrace's turn at a run end: the gold and the mesh both misread it** — k3st's ink is the union of P's
  normal segments over the run's own [t0, t1] (consultant-33 Q1–Q4: that exact union binds, `runContains` being its
  checker). Three defects meet where P slows to a nonzero speed near a run end: the gold's `feet`
  (`tools/layout-budget/styles.mjs`) admits a root up to 1e-12 past [t0, t1] and measures it at the end, so it inks the
  whole disk; `raster-prims.ts` `stationary` adds that disk wherever the turn speed is at most 1e-14 · |B|, an exact
  retrace or not; and `normal` takes the fixed axis B wherever |P′| < 1e-12, so a turn speed above the stationary bound
  meshes no sector. Sweep (0, 0), (.125, 1e-14), (0, 2e-14), h 1.5, [0, .5]: the exact ink at P(.5) + (±.7, ±.7) reads
  [clear, ink, ink, clear] in (++, +−, −+, −−) order; the gold reads four inks, the mesh none. Sweep (0, 0), (1, 2e-14),
  (0, 4e-14), same h and run: the same exact reading; the gold and the mesh's added disk read four inks. The roster reads
  124/124 on both positives (`.agent/contracts/k3st.md` part 3), so no roster case meets it. Accept: on both sweeps the
  mesh and `runContains` read [clear, ink, ink, clear] and styles2d fills no disk; an exact retrace keeps its whole
  disk; `tests/layout-budget-raster-prims.test.ts` R4's property drawing near-exact retraces (lateral residue 1e-15 to
  1e-11 of |B|, run ends at the turn included) green; the gold's `arcLength` over the exact retrace (0, 0), (8, 0),
  (2, 0), whose stop lies off its middle, within 1e-9 of 50/7 (it reads 7.142858426771817; R6's candidates retrace only
  about their middle). `pri` med.
- **A piece ending where a retrace's ends meet reads parameter 0** — `tools/layout-probe/bundles.ts` `onPath` tests
  P(0) before P(1), so on a retrace whose two ends coincide `subOn` returns t1 = 0 for a fragment ending there on the
  last leg: (20, 32) → (20, 30) on P = (20, 30), (20, 50), (20, 30) reads {t0 .947, t1 0}, and `classify` paints it over
  [0, s(.947)] instead of [|P| − 2, |P|]. R6's candidates meet it only where a contact chord is exactly zero. Accept: that
  fragment reads {t0 .947, t1 1}, a case in `tests/layout-probe-styles.test.ts` seen red first. `pri` low.
- **The oracle drops a polygon from a fill that also holds an arc** — `tools/layout-probe/oracle.ts` reads a fill whose
  path holds an arc as the arc alone (consultant-34 P6), so a triangle filled in a concept dot's path is never R6's.
  Accept: `grade` refuses (R6) a dot fill holding a 7 × 6 triangle beside its arc, seen red first. `pri` low.
- **A rule in the clinical network shows no annotations of its own** — the rule view lists a rule's sentence, conditions, grade
  and records, never the qualifiers, preferences and time bounds the asset holds on its occurrences (`occurrences[].payload`,
  g2), which the answer panel shows beneath each statement. Accept: a rule view whose rule carries an annotation names it under
  the facts row's own labels, seen red on a rule of `cdc2022-opioid-rec07`, in both locales. `pri` low.
- **No check refuses the symbols `CLAUDE.md` `Authoring` bars** — agent-read text never holds
  U+21D2, U+2265 or U+2248 (each costs several tokens), a rule a tool can decide, which
  `.agent/law/late.md` `Engineering` gives to a check; none grades it, so the live law swept at the
  template refresh can drift back. Accept: a gate step, or an arm of one, refuses each of the three
  by file and line in `.claude/rules/`, `.agent/spec.md`, `.agent/deferred.md`, `docs/`, `tools/`,
  `tests/`, `src/` and the root config, ships its planted firing input
  (`.claude/rules/firing.md`), and leaves out what stays as written: `.agent/archive/`,
  `.agent/contracts/`, `.agent/review.md` rows, `docs/claims.md` cells quoting a contract, the
  template files, `kb/` and `vendor/`. `pri` low.
- **The network's phone budgets have no verdict: nothing bounds what recording costs** — B1–B4 ran whole once, at `7c77d4c` on the
  closed-lid MacBook Air M3 (`.agent/contracts/g4.md` `### Results`): with recording on, 52 of 52 timed checks inside their limits and 14
  of 14 untimed motion checks computed `pass`, every one `inconclusive: overhead`. BM6 read past its limit over 10 pairs, its
  100-pair design stopped at its own screen, and a reading of the page thread's parts alone was refused there
  (`.agent/contracts/bmp.md`). Accept: an overhead check that keeps the whole
  release → first-motion path and names its frames by `seq` from the callback's own start, its rows appraised by a `scientist` before any
  data, passes one independent screen on the timing host — 100 fresh pairs with neither side recorded read `ok` and unbiased, ± 2.5 ms planted
  on either side reads as planted, a whole-frame delay planted between the shown view and its first motion is refused, release
  phases half a refresh apart agree — and one fresh campaign then reads every B1–B4 claim `pass` or `fail` on both phones. `pri` med. **User ruling**: the graph overhaul closes without a
  verdict.
- **Three guideline sentences need a deeper proof than the shipped cap allows** — `prototype/question-catalog/derivations.mjs`
  reports 3 of 1,813 sentences `deeper`: they find no proof at the shipped depth 4 and one at 7. A prepared question over
  the full guideline reaches them. Accept: every sentence a prepared question holds derives through the shipped answer
  path's own cap, which one suite reads from the shipped constant, and no answer of today's catalog changes a byte. `pri` low.
- **The premise compiler refuses comparisons** — `premiseGoals` in `tools/kb/clinical.mjs` accepts no
  `guideline_satisfies`, `guideline_product` or `guideline_quotient` in a condition, so today's compiler cannot take a
  question whose passage states a threshold or a calculation. The prototype's method (`prototype/question-catalog/run.mjs`
  `seed`): the quantity takes the condition's own bound (`geq,50`), the engine computes the comparison, and an arithmetic
  input nothing bounds takes an example amount the page calls an example. Accept: the shipped compiler derives a threshold
  passage and a calculation passage live, and a premise below the bound derives nothing. `pri` low.
- **One variable map per sentence breaks a sentence whose clauses word their conditions apart** — clauses of one sentence can
  carry textually different antecedents whose variable letters shift, so premises grounded once per sentence bind the wrong
  terms; the prototype grounds once per distinct body. Accept: the shipped compiler over all 492 documents derives every
  sentence that `derivations.mjs` derives, named in one suite. `pri` low.
- **335 sentences have no reading in the shipped renderer** — `presentClinicalAdvice` renders 1,478 of the 1,813 sentences;
  the other 335 show the knowledge base's own controlled-language sentence, labelled so (`form: 'sentence'` in
  `prototype/question-catalog/derive.mjs`). Accept: a pinned census of rendered and labelled sentences, each new reading
  passing T9's word-for-word rebuild, and no sentence shown without one of the two forms. `pri` low.
- **No budget is measured for live answers of the largest prepared questions** — the longest draft answer holds 90 statements,
  and the shipped limits were measured over 58 sentences. Accept: every prepared question runs live in the page's engine
  inside the shipped inference and wall-clock limits, or under limits re-measured over the new set, the slowest one named. `pri` low.
- **The knowledge base widens one sentence of Recommendation 1** — the guideline states that nonopioid therapies are at least as
  effective as opioids "for many common types of acute pain"; `cdc2022-opioid-rec01` S2 states `Every nonopioid-therapy shows
  an at-least-opioid-equal-common-acute-pain-effectiveness.`, which drops "many" and reads as every therapy. The producer
  (`cnl-ckc`) owns the sentence. Accept: a re-vendored bag's S2 keeps the source's limit, or carries a recorded producer
  reason; until then any surface showing S2 keeps the guideline's own passage reachable beside it. `pri` low.

## Index — one line per `high` + `med` row

Generated by `pnpm queue:index` from the rows above — each title beside its acceptance check's
first sentence; `claims:check` refuses a stale index. The `low` rows are prose only.

| defect | accept |
| --- | --- |
| Most contract predicates still lack a shrinking property test | each predicate named here holds as a property test through `holds`, derived from its contract and seen red on a planted wrong implementation; M9 and G10 keep their cases beside it; every shrunk counterexample stays as an example case |
| No reader of untrusted or byte-level input has a coverage-guided fuzz target | each reader has a coverage-guided fuzz target, its tool chosen by research, that reuses the property harness of the row above and finds a planted crash; `binding:check` replays its committed seed corpus and every crash input as pinned examples; a time-boxed campaign over each runs in the campaign tier |
| The live-engine suites time out inside the load envelope | one cause found by a discriminating experiment — the envelope re-measured on the current bag by consecutive full runs at recorded load, or the cases made to pass at equal strength inside it — and the envelope paragraph's figures re-derived from that record |
| `ci:gate` reads a job's verdict before GitHub records it | a run record with a completed run and a job lacking its conclusion re-reads the record (bounded) before grading, a case in `tests/ci-gate.test.ts` holding that a job conclusion arriving on the re-read grades green and one that never arrives still grades red, seen red on the current wrapper first |
| `layout:check` reads no arrowhead direction | R6 states the head's axis, the line's tangent at its end, and `pnpm layout:check` refuses a head turned about its tip by a named predicate, seen red first on an `inv layout:check:` mutant; g4d's rendered lane may carry it |
| `layout:check`'s label + interaction predicates never grade the GL route | a grader unit maps each `layout:check` label + interaction predicate and its firing onto the GL route's observation (the label canvas's text calls + bitmap, taps through it), each seen red first on a planted GL-route label or tap fault (`g4d-ruling.md` R-P3) |
| The gate grades each mutant's code anchor but never the test name its check selects | a `tests/mutant-anchors.test.ts` case refuses, by label, a vitest check whose name matches no title its suite can produce (`it`/`test`/`describe` titles with `.each` placeholders `%s`, `$name` read as wildcards, describe + case joined), seen red on a planted renamed title, green over the real table |
| `presentedDraws` never proves that the presented reporter carries its draw's main frame | `presentedDraws` refuses a draw whose selected reporter does not hold, inside its `Commit` stage (both ends), the flow-linked commit of the draw's own main frame — planted wrong-commit, reused-sequence and missing-commit traces each seen red — while the g4c suite's synthetic reporters and `trace-200-trimmed.json` gain the stage and flow events real traces hold, every assertion unchanged; a census over the kept traces names each newly refused draw |
| Property tests draw fast-check doubles that cluster at zero | every property whose generator range holds 0 draws from an even spread (integers scaled, or a shared arbitrary in `tests/support/property.ts`), a gate check refuses a bare `fc.double` over such a range, and each rewritten property is seen red on a planted defect its old draws missed |
| `fold-cut` has no live witness | a roster case whose run folds within its own span away from other ink, the clipped fold read as a decided band miss on the gold's CPU raster at every canvas (`controlManifest` live, never `VACUOUS`); then glref's `fold-cut` plant (a sweep clipped by both end planes) refused beyond its clean case on the panel and `fold-cut` gone from `K3_UNMEASURED` |
| A near-exact retrace's turn at a run end: the gold and the mesh both misread it | on both sweeps the mesh and `runContains` read [clear, ink, ink, clear] and styles2d fills no disk; an exact retrace keeps its whole disk; `tests/layout-budget-raster-prims.test.ts` R4's property drawing near-exact retraces (lateral residue 1e-15 to 1e-11 of \|B\|, run ends at the turn included) green; the gold's `arcLength` over the exact retrace (0, 0), (8, 0), (2, 0), whose stop lies off its middle, within 1e-9 of 50/7 (it reads 7.142858426771817; R6's candidates retrace only about their middle) |
| The network's phone budgets have no verdict: nothing bounds what recording costs | an overhead check that keeps the whole release → first-motion path and names its frames by `seq` from the callback's own start, its rows appraised by a `scientist` before any data, passes one independent screen on the timing host — 100 fresh pairs with neither side recorded read `ok` and unbiased, ± 2.5 ms planted on either side reads as planted, a whole-frame delay planted between the shown view and its first motion is refused, release phases half a refresh apart agree — and one fresh campaign then reads every B1–B4 claim `pass` or `fail` on both phones |

## Accepted-open

Review rows ruled open rather than fixed. Each carries its acceptance check in
`.agent/archive/review-expedited.md`; none is current scope. Re-ruled against the
verification-integrity clause the retired waiver excused: all fifteen stay open (user ruling;
facts per id → `.agent/contracts/mnt5-inventory.md` `## Accepted-open re-ruling`).

A1 A3 A4 A5 A6 A8 A9+ A10+ A11+ · S7 · C1 C4u1 C4u4 C4u5 C6.

**S9 and S13+ left this set in u12** by user ruling: `binding:check` fails the gate on any red
case in its run, so a tree holding them red can never be gate-green, and xfail, a split suite
or branch-only storage each stop executing the defect. S9's headline now counts entity and
event nodes alone and both locales name what the hidden totals contain; S13+ is refused at
`parseEdge`, where `guideline_arg/4` and `guideline_pp/4` constrain their source to an event —
5,018 constrained edges, 0 violations across the shipped 20,980.
