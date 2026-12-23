# c2m — C2 host port to the MacBook Air M3 (user ruling 12-17; g4d K4 before its first run of record)

Tier `kernel`: a grader change in its own unit, before C2 grades. Scope = `pnpm layout:budget`'s host layer: g4.md
`## Budgets (g4c)` E1, E2, E5 + Input and c2r R2's mode lock gain a macOS form beside the Linux one, g4i W3 one declared
exception, c2r R2–R4 + R6 one thermal reading. Linux keeps every read, decision and record it has (equal outputs for equal
inputs; the harness digests move with the source), except the tightenings M1 names, which bind both hosts. Every other row
(E3, E4, P1–P4, BM1–BM6, K3–K5, c2r R1 + R5 + R7–R9 + T1–T8) binds both hosts unchanged. Ruled by MAIN on scientist-15 +
consultant-24 (`## Rulings`).

## Gap (evidence)

- User ruling (`.agent/spec.md` `Decisions` "The speed test (C2) runs on the MacBook Air M3"): MacBook Air 15" M3
  (Mac15,13; 4 performance + 4 efficiency cores; 24 GB; macOS 26.6.2; fanless; lid closed → a virtual 1920 × 1080
  display at 60 Hz; on AC).
- Feasibility (spike tree `cc1078f`, cloned on the Mac from a bundle, harness patched in scratch
  `.scratch/g4c/c2m/feas/`; Mac logs `.scratch/g4c/c2m/mac-logs/`): `pnpm install --frozen-lockfile` 5.6 s, `pnpm
  kb:build` 17 s (492 documents); `playwright install chromium` → `chromium-1243/chrome-mac-arm64/Google Chrome for
  Testing.app`. Launched headed by playwright from an SSH session (the console user logged in, no `launchctl asuser`):
  Chromium 153.0.8010.12, `featureStatus` `gpu_compositing`, `rasterization`, `2d_canvas` = `enabled`, `vendorId`
  4203 (0x106B), `glRenderer` `ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Version 26.6.2 (Build 25G83))`,
  `glImplementationParts` `(gl=egl-angle,angle=metal)`, Skia `GraphiteDawnMetal`, display `ANGLE_METAL`; rAF median
  16.70 ms over 120 frames at 375 × 812 DPR 3. The probe's output was read live, never kept: M12 keeps the record.
- Host quiet (sampler, 12 min, every user process left running): `iostat` 5 s windows >= 90 % idle in 143 of 144 (142 of
  143 without the first, possibly since-boot row; one 89 %, one 90 %), 1-min load 17–35 with no process above one core
  (macOS load counts runnable threads); Spotlight's `mds_stores` ≤ 93 % of one core at a ~120 s cadence, the time tracker
  ≤ 32 % at times. A gross ambient screen: rounded integers, no admission odds (S1).
- Calibration workload on the M3: 40 runs median 224.4 ms (min 224.3, max 229.6); `--calibrate` (scratch patch) passed:
  reference 224.5 ms, blocks 224.4 / 224.5 / 225.5 / 224.5 / 224.4, spread 1.0046, held-out −0.02 %.
- Unprivileged reads: `NSProcessInfo.thermalState` through `osascript -l JavaScript` (~50 ms; 0 nominal … 3 critical);
  `pmset -g batt` (`AC Power`), `pmset -g` (`lowpowermode`). No live non-nominal thermal witness.
- The scratch patch's `--calibrate` first stopped `unread`: `recalibrate` needs a non-empty throttle list (c2r R3), which
  `/sys` gives on Linux alone. Its process inventory read `ps` for discovery but polled `/proc` in the settle, so every
  Mac settle read the browser gone at once (C6): no Mac teardown is shown yet.
- `--budget none` (scratch patch) stopped at `control layers`: `not refused as planted: desynchronized: opened` — the
  fixture asks a desynchronized WebGL2 context, Chrome on macOS returned none (`getContextAttributes().desynchronized`
  false, read in a probe, not kept); with that fault skipped, exit 0, every other control fired at 320 and 375.
- Development C2 (`--c2 gl2,sigma,gl2sheet --arm gl2 --n 2`), three sessions, each `C2 terminal: control` at
  `path:gl2` (a zoom run = 6 pinch-out + 6 pinch-in legs, three runs per arm before any timed slot):
  `clean run refused: input: leg 1 generated 99.0 ticks/s < 108.0` (twice) and `late final refused: input: leg 0 generated
  100.6 ticks/s < 108.0`; the lock slot read pan 120.0, pinch out 121.7, pinch in 121.5 ticks/s. Traced probes per
  invocation (EventLatency `TOUCH_MOVED` begins, CPU 4×, legs split at gaps): pans 111.7–120.7 ticks/s, max gap ≤ 18.8
  ms (`gen-trace2`, a drawing page); 24 pinch legs of 25–38 ticks, one leg a run under 108 (87.5, 106.6, 106.5) under
  three settings (`gen-trace3` + `gen-trace4`, whose page script threw on its first frame: a static page, scale 1.6/0.6
  and relativeSpeed 400 against the lock's own, S6). The generator is Chrome's `Input.synthesizePinchGesture`: its
  intervals spread 4.5–12.5 ms around 8.3 ms on macOS.

## Rows

- M1 Host profile: `profileOf(process.platform, process.arch)` read once at the CLI seam → `linux` | `darwin` (arm64
  alone); any other → exit 3 `unsupported host <platform>/<arch>` before any lock, calibration, browser lookup or build.
  One host object built from it reaches every path — `--calibrate`, admission, the ticker, launch, the GPU check, the
  process inventory, the layer control, the generator check — in development, `--budget none`, `--fidelity` and of-record
  runs alike. Linux records, closure and manifest keep their keys (Linux implicit); darwin telemetry, closure and the C2
  manifest carry `platform: 'darwin'`, so a C2 session opens only on its own platform (`sessionOpen`, `--no-admission`
  included). Tightenings on both hosts, each red-first: (a) the C2 manifest probe refuses before any session by name on a
  launch failure or a GPU problem (exit 3, the probe closed in `finally`, no session directory); (b) the batch-end GPU
  read must keep the start read's identity (vendor, device, renderer, GL implementation, Skia backend, display type),
  else `gpu-after` naming the change; (c) the process inventory reads one table per poll and an unread table never reads
  quiet (M9); (d) a batch whose browser launched but whose inventory finds no browser process reads `settle`; (e)
  `attemptClass` reads a Linux `modes` that is no array as `mode` (it threw).
- M2 E1 on macOS: binary = `<CACHE>/chromium-<revision>/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/
  Google Chrome for Testing` (revision from `browsers.json`, project-local by realpath, missing → exit 3 by name, as
  today); launched headed with the process environment as it stands — no X11 lookup, no display variable required; the
  window server of the logged-in console user. A launch failure in a batch reads `error` (C2: terminal, as today).
- M3 E2 on macOS: the three `featureStatus` flags `enabled`; `vendorId` 0x106B; `glRenderer` names `Apple` and `Metal`
  as words and neither `SwiftShader` nor `llvmpipe`; `glImplementationParts` holds the token `angle=metal` (bounded by
  `(`, `,` or `)`) and no `swiftshader` or `software`. A software path fails whatever the flags read. Read at launch and
  at batch end (M1 b); the batch record keeps the start read, as today.
- M4 E5 idle on macOS: a snapshot = `os.cpus()` per CPU `{ user, nice, sys, idle, irq }`; the share between two = Σ idle
  Δ / Σ (user + nice + sys + idle + irq) Δ when both hold the same non-empty CPU count and every counter is finite,
  non-negative and non-decreasing and Σ total Δ > 0, else unread (NaN). `iowait` = `null` on every macOS read (unmeasured,
  never 0). Predicate idle >= 90 % over 5 s. The ticker reduces the same snapshots every 2 s; an unread tick adds no sample.
  A gross ambient CPU screen: no GPU, I/O or core-placement claim (S1).
- M5 E5 calibration on macOS: the same workload, median of five, ±5 % of the reference; c2r R3 with M8's premise.
- M6 Closure on macOS: `{ host, node, workload, platform: 'darwin', ac, lowPowerMode }`. `ac` = `pmset -g batt` holding
  exactly one `Now drawing from '<source>'` line: `AC Power` → `true`, `Battery Power` → `false`, else `null`;
  `lowPowerMode` = `pmset -g` holding exactly one `lowpowermode <0|1>` line → `'0'` | `'1'`, else `null`. A
  recalibration whose BASE reads either `null` misses `unread` (not retryable), so no reference holds an unread power
  state and every later `null` differs from it (`closure`). Development may calibrate and admit on any readable power
  state; the closure binds it.
- M7 Mode on macOS (c2r R2's turbo-off has no counterpart: Apple silicon exposes no clock control to user space): the C2
  manifest carries `platform: 'darwin'` and `referenceMode: { ac, lowPowerMode }` from the reference closure; an
  of-record C2 needs `{ ac: true, lowPowerMode: '0' }`, else it refuses before any slot by name. `attemptClass` takes the
  platform from the slot: on darwin `modes` must be `null` (the ticker samples no power: a `pmset` spawn every 2 s would
  sit inside timed pans) and the before + after telemetry must read the same non-null `ac` + `lowPowerMode`; anything
  else → `mode`. Endpoint checks, never an in-batch lock: a power change that returns before the after-check goes unseen
  (S3). Linux keeps its turbo-mode vector.
- M8 Thermal on macOS: `thermalState` parsed strictly (`/^[0-3]$/` after trim, else `null`) → telemetry `thermal`,
  `throttle: [thermal]`. Admission order on macOS: reference → closure → unread (idle, then thermal) → idle → `thermal`
  (a state above 0 refuses `failed: 'thermal'`) → calibration. The C2 before-check waits on `idle` and `thermal` alike;
  its deadline ends `before-idle-deadline` | `before-thermal-deadline`, both restartable (R6), and a wait cut by the
  session cap reads `session-cap-host` in slots and structural preflights alike. After an admitted before-check: an after
  state other than the before's → `throttle` (terminal, ahead of an after idle miss), an unread one → `unread` (terminal);
  only a nominal after with an idle miss is a host void. `recalibrate` takes an optional `premise(base)`: on macOS the
  BASE must read thermal 0 (else `thermal`) and both power fields (else `unread`), neither retryable; a block whose
  `[thermal]` differs from the BASE's → `throttle`. `referenceUsable` refuses a reference whose closure reads `platform:
  'darwin'` unless every block, the candidate and the held-out read `throttle: [0]` (`inconsistent: thermal`). Read at
  the admission brackets alone, never in the ticker (a ~50 ms spawn): a sampled pressure guard, not a throttle counter —
  a rise and recovery between brackets goes unseen.
- M9 Process inventory: one table per read, `pid → { ppid, start, zombie }`. macOS: `ps -axo pid=,ppid=,stat=,lstart=`
  with `LC_ALL=C` + `TZ=UTC`, through `spawnSync` bounded at 5 s, the `ps` child's own pid left out, parsed strictly (a
  malformed line, an empty table or a non-zero exit → unread); Linux: `/proc/<pid>/stat` (state, ppid, start = field
  22), as today. Descendants = the tree under the harness pid in a table taken after launch, less the processes (pid +
  start) of the table taken before it. The settle takes a table per poll: a captured process lives while a row holds its
  pid + start and is no zombie, whatever its parent now; an unread table keeps every captured process alive for that poll
  (never quiet). Both inventory reads run inside the batch's typed path: an unread one reads the batch `settle` with its
  reason, the browser closed and the ticker stopped. Limits: `lstart` has 1 s resolution, so an unrelated process reusing
  a captured pid within its second reads alive (the settle may run to its cap); a process created after the before-close
  capture is not followed.
- M10 Telemetry on macOS: `{ platform: 'darwin', load1, mhz: null, governor: null, ac, lowPowerMode, noTurbo: null,
  thermal, throttle: [thermal], throttleCount: null, maxTempC: null }` — `null` = unmeasured, never 0; `load1` a
  diagnostic. Status lines name `thermal state <n>` where Linux names its throttle count.
- M11 Run wrapper, host-private (Mac `.scratch/`, named in this host's `CLAUDE.local.md`): `caffeinate -dims` for the
  run's life; refuses to start unless on AC, `lowpowermode 0` and no other `Google Chrome for Testing` process; leaves
  every user process running; logs the top processes every 2 s beside the run, the same under every arm.
- M14 Layer control on macOS (g4i W3): the fixture writes `window.__budgetFixture = { requested: { desynchronized,
  preserveDrawingBuffer }, returned: <its geometry context's getContextAttributes()> }` and the control reads it beside
  each fault's outcome. `UNPLANTABLE = { linux: [], darwin: ['desynchronized'] }`. A listed fault reads `unplantable` iff
  its page opened clean AND the witness reads `requested.desynchronized === true` AND `returned.desynchronized === false`;
  any other reading of it (another outcome, no witness, an absent or non-boolean attribute, a landed plant) = the control
  did not fire. Unlisted faults keep their refusals by name; on Linux a denied plant still fails. The claim reads its
  refusals and `1 unplantable (desynchronized)` by name — on macOS 7 refused + 1 unplantable, never 8 fired. W4's live
  premise check at both ends of every trial on every arm stays. Scope: this pinned WebGL2 fixture on the qualified Metal
  path; never a claim that no desynchronized context arises elsewhere.
- M15 **Retired at c2i** (`.agent/contracts/c2i.md` G5: Chrome's skipped ticks were its whole cause; every leg on both
  hosts reads the per-leg floor). Generator on macOS (g4.md Input; scientist-2 r5 E3): scope = the zoom runs of C2's `path:<arm>` preflights on
  darwin, nothing else — the lock, every pan, B1–B4 and `--pilot` keep the per-leg form. Per zoom run and direction (its
  pinch-out legs, its pinch-in legs), never across runs, attempts, arms or directions, the rate and move-count bars read
  the pool: rate `Σ (ticks − 1) / Σ ((ticks − 1) / rate)` over each leg's own tick span >= `0.9 · 2000 / T`, moves `Σ moves >=
  0.9 · Σ locked moves` — a macOS generator that drops ticks moves the gesture as far in the same span, so a slow leg is
  short of both (legs1 `path:sigma` late run, leg 4: 57 of 64 moves over 527 ms, 106.2 ticks/s). Every leg keeps >= 2
  distinct ticks, a finite positive rate, max gap ≤ 2T and span >= 90 % of the lock's. The witness keeps each leg's ticks,
  span, rate and per-leg verdict beside each pool's. Lost guarantee: one leg of a direction may run under 90 % of nominal
  while its pool holds (`[87.5, 120 × 5]` → 113.0 passes); the per-leg stall guard stays. If M12's recorded legs show a
  sustained shortfall rather than spread, MAIN rules again before the C2 of record. Measured (advisor: the under-rate legs
  never reached the kept bars): eight development sessions on the scratch harness log every window (Mac
  `~/.cache/c2m/legs.jsonl`); the first 96 pinch legs (8 zoom runs) held every span within 2 % of the lock's and every max
  gap ≤ 18.5 ms, and their slow legs fell short of moves in step with rate (106.2 ticks/s ↔ 57 of 64 moves, 108.2 ↔ 54 of
  60), so the moves bar pools with the rate. The lock keeps the per-leg rate; its spread is M16's. The full log
  (`.scratch/g4c/c2m/mac-logs/chain5/legs.jsonl`, `replay-legs.mjs`): 22 zoom runs, 264 legs, 10 under the per-leg bar
  (85.1–106.2 ticks/s), every pool passing (lowest 110.2), every span >= 97.6 % of the lock's, every max gap ≤ 18.8 ms —
  spread, not a sustained shortfall.
- M16 **Retired at c2i** (`.agent/contracts/c2i.md` G5: the lock is measured once, the first admitted lock standing).
  The C2 lock on macOS (g4.md Input; MAIN's ruling on M15's open item): scope = C2's `lock` slot on darwin, nothing
  else — `--pilot`, B1–B4's schedule and Linux take one measurement. While the generator floor refuses the lock's pan,
  pinch-out or pinch-in leg, the lock's unit measures the schedule again in a fresh page of the same batch, at most
  `LOCK_TRIES.darwin = 4` measurements, each refused one logged; the first clean one is the lock, its unit recording
  `tries`; four refused measurements refuse the unit (terminal `refused`, as before). Every bar the lock sets stays per
  leg. Evidence: chain-5's eight sessions — sessions 3 and 4 ended `refused` at the pan lock (71.2 and 100.2 ticks/s) on a
  host admitted before and after (idle 94–95 %) whose contention during the lock matched the passing sessions' (minimum
  idle 0.66–0.73), and the path legs dip at random positions (M15's log). Selection: the lock precedes every arm's
  measurement and is graded on the generator alone, so a repeat selects no arm. Lost guarantee: a lock taken on its
  second to fourth measurement. Seam: `LOCK_TRIES` + `firstLock` (`tools/layout-budget/input.mjs`); red `f12c38e`.
- M12 Validation on the Mac, in order, each step's record under `.scratch/g4c/c2m/` (scientist-14 S2 + S3, S7, C9):
  1. the landed code on the Mac clone (spike tree merged, bundle, `pnpm install --frozen-lockfile`, `pnpm kb:build`);
     the pinned launch's `SystemInfo` record kept;
  2. ambient (c2r T7's macOS form): >= 30 min of M4's 5 s windows + thermal + power under the M11 wrapper, no concurrent
     load, timestamps kept; T7's cap from it as T7 defines;
  3. `--calibrate` passes;
  4. `--budget none` exit 0: per viewport the clock anchor and both wrong maps; the layer control's clean opened, arm
     mismatch refused, 7 faults refused by name, `desynchronized` unplantable with its witness;
  5. teardown read-back: a known-live process seen in a `ps` table, then gone after its kill;
  6. a development C2 (`--n 2 --keep-traces`), >= 30 min of the real arms under the wrapper between two `--calibrate` runs:
     lock, clock, layers, every arm's path witness (M15's per-leg + pooled verdicts; from c2i per leg alone on
     clean, late and binding runs, G12), BM6 batches, four control blocks
     with the clean arm dominant over its +40 ms self by K5's rule, both planned blocks; traces read for P2 linkage per arm
     (clean, partial or dropped, late updates) and per-arm windows against the ~120 s Spotlight bursts (S8);
  7. c2r T8: admitted sham + plant legs per arm (`--overhead sham|plant --overhead-batches 2 --overhead-only`, no
     `--n`), each record read; B + T7's cap into `PLAN` + the c2r contract, one commit, `pnpm ci:gate`;
  8. on those final bytes: the requalification (`--fidelity` canvas, glref, glsheet) + three C0s (Metal + Graphite);
  9. `--calibrate` after a cool-down, then the C2 of record (`--keep-traces`, `--until`), R4–R6 and K5 unchanged.
  A change of harness bytes after step 8 voids 8 and repeats it.
- M13 Docs: g4.md E1, E2, E5 + Input, g4i W3 and c2r R2–R4 + R6 amended with their original text kept (marked, as m5u8's
  amendment); `.claude/rules/gate.md` `layout:budget` lane, `.claude/rules/firing.md` `layout:budget` row and
  `.claude/rules/toolchain.md` name both hosts' forms; `pnpm claims:seed` + adjudication.

## Interface (the seams the suites call; Linux CI, injected readers)

- `tools/layout-budget/profile.mjs` (pure): `profileOf(platform, arch)`; `parsePowerSource(text)`;
  `parseLowPowerMode(text)`; `parseThermal(text)`; `parseProcessTable(text, exclude)`; `idleBetween(a, b)` over
  `os.cpus()`-shaped arrays; `gpuRecord(gpu)` + `gpuProblems(gpu, platform)` over `SystemInfo.getInfo`'s `gpu`;
  `gpuChange(a, b)` over two records; `descendantsOf(table, root)`; `livesIn(table, process)`.
- `tools/layout-budget/input.mjs` (pure): `generatorFault(w, period, { rate })` (moved; `rate: false` leaves its rate bar
  to a pool); `legFault(w, want, period, i, { pooled })` — one leg in `intervalsOf`'s order and texts, `pooled` leaving
  the rate and moves bars to `poolsFault(windows, expected, period)` (legs sharing one locked record = one direction), run
  after the legs; `inputPolicy({ platform, c2, scenario })` → `pooled` for a darwin C2 zoom run alone.
- `tools/layout-budget/layers.mjs` (pure): `LAYER_FAULTS` + `refusedAs` (moved); `UNPLANTABLE`; `layerMisses(outcomes,
  witnesses, platform, campaignArm)` → `{ misses, unplantable }`.
- `tools/layout-budget/host.mjs`: `linuxHost(sys)` + `darwinHost({ exec, cpus, load, host, wait, every })` → `{ platform,
  shares(ms), telemetry(), closure(telemetry), pressure(telemetry), pressureText(telemetry), contention(), table(),
  premise? }`; `procTable()` (Linux); `admission({ host, … })` (default `linuxHost(sys)`);
  `awaitAdmission(deadline, log, check, { hostOnly })` (`idleOnly` renamed: it waits on `idle` and `thermal`);
  `hostDeps(dir, sys, host)`.
- `tools/layout-budget/runner.mjs`: `attemptOf(batch)`; `attemptClass(attempt, { …slot, platform })`; `sessionEnd`
  (RESTARTABLE gains `before-thermal-deadline`); `recalibrate(deps)` with `deps.premise`; `referenceUsable`.

## Accept

- Red-first suites on Linux CI over the Interface with injected readers: macOS fixtures (`ps` text incl. a zombie, a
  reparented pid, a changed start and a malformed line; `os.cpus()` arrays incl. a changed roster, a reset counter, a zero
  Δ and exactly 90 %; `pmset` texts incl. two source lines and none; `thermalState` outputs incl. `4`, `-1`, empty; the
  feasibility `SystemInfo` as text fixtures incl. software-with-flags and a non-Metal renderer) and the Linux reads
  unchanged (the existing host suites green, a serialized Linux closure + telemetry + attempt projection pinned).
  `attemptClass`: nominal darwin binds; `modes` `[]`/`[null]` on darwin → `mode`; warm before → `before-thermal-deadline`;
  warm after beside an idle miss → `throttle`; unread after beside an idle miss → `unread`; a power change → `closure`
  ahead of an idle void. `admission` order cases; `awaitAdmission` polling a warm host to nominal; both cap paths;
  `sessionEnd`; `sessionOpen` refusing a platform change with `referenceId` null; `recalibrate` refusing a warm or
  unread-power BASE without retry and a drift at the candidate and held-out; `referenceUsable` on a darwin reference
  missing its thermal witnesses; `layerMisses` (the macOS witness → unplantable; the same on Linux → miss; a landed plant,
  a missing attribute, `undefined` → miss); `poolFault` (the Mac witness legs admitted; a sustained per-direction
  shortfall, one long gap, a truncated leg, a cross-direction pool and a zero span refused).
- The CLI seams: `attemptOf` (darwin `modes: null` reaches `attemptClass` and the journal); `inputFault` (darwin pan →
  per-leg, Linux zoom → per-leg, darwin `--pilot` path → per-leg, darwin C2 path zoom → pooled).
- A blind suite from a `tester` on this contract's Interface, merged as its cases turn green.
- Linux, run for real once: `--budget none` under `quiet-run.sh` on the ThinkPad's panel display — launch, GPU read and
  settle through the new host object, every shared control fired.
- Grader-change evidence: the original layer control refuses the macOS witness (`desynchronized: opened`); the original
  per-leg generator check refuses the recorded legs (99.0, 100.6 ticks/s); each amended check admits them and still
  refuses its planted input on Linux.
- Stryker over `profile.mjs`, the darwin host and the changed runner functions, every survivor ruled by a non-author.
- M13's docs. `pnpm ci:gate c2m`. On the Mac: M12 in order.

## Rulings

- consultant-24 C1 amend → M1 (profile at the CLI seam, `platform` in records + manifest, Linux implicit, `sessionOpen`
  case). C2 amend → M1 a + b, M2, M3 (arm64 alone; process env as is; `angle=metal` token; the pre-session refusal on
  both hosts; the end read's identity). C3 amend → M4, M10 (unread snapshots, `iowait` null, null never displayed as 0).
  C4 fail(high) accepted → M6 + M7 (typed darwin branch, `modes` null required, strict `pmset`, unread power never
  equal). C5 fail(high) accepted → M8 (nominal BASE, thermal deadline, both cap paths, sampled guard). C6 fail(high)
  accepted → M9 (one table per poll, typed path, the pid-sequence claim withdrawn). C7 amend → M14 (witnessed denial
  alone, W4 stays). C8 fail(high) accepted → M15 (path zoom runs alone, per run + direction, per-leg verdicts kept). C9
  amend → Accept + M12 + M13 (wired cases, 7 + 1, clean dominant over busy, final-byte order).
- scientist-15 S1 pass → M4 (gross screen). S2 pass → M5. S3 amend → M7 (endpoint checks, power at every bracket). S4
  fail(high) accepted → M8 (absolute nominal at R3; a passive power or pressure log declined: no overhead-free source is
  shown, the limit is stated instead; a read before browser close declined: the brackets are the guard and M8 says so).
  S5 amend → M14. S6 fail(high) accepted → M15 + Gap (the static-page probes named; real path legs recorded in M12). S7
  amend → M12 (ambient first, clean dominant, T8 without `--n`, final-byte order). S8 amend → M1 b, M9, M12 step 6,
  Limits.

## Rulings on tester-18 (MAIN; blind suites `wt/tester-18` `4341374`, report `.scratch/agents/tester-18.md`)

155 cases, 92 red on the stubs of `5b846a1`; on MAIN's implementation 21 failed, each ruled:
- T7 ×7 (a missed unplantable fault's text): the contract leaves the miss text open → MAIN's appended note dropped, so a
  miss reads `<fault>: <reading>` as every other fault's does.
- T2 `livesIn(null, p)`: M9's unread-table rule now lives in `livesIn` (an unread table keeps the process alive), the
  settle routing through it.
- T8 the bounded `ps` read: M9's 5 s bound, `LC_ALL=C` and `TZ=UTC` now ride each injected `exec` call, so the suite
  grades them (`Exec` gains its options).
- T8 `f.cpus`: a harness defect in the blind suite (its fixture never returned the `cpus` spy) → fixed in the test.
- T9 ×9 + T12 ×1: the fixture's reference `runs` were the candidate's reordered, which c2r's tester-17 ruling reads
  `inconsistent: candidate` → the fixture keeps the candidate's order.
- T9 ×2 (exactly ±5 %): a defect against E5's inclusive "within ±5 %" — admission's ratio form read 420 / 400 − 1 as
  0.050000000000000044 → `|median − reference| ≤ 0.05 · reference`; these two cases red on the ratio form. The same form
  in `recalibrate`'s held-out check → `.agent/deferred.md` row `recalibrate and referenceUsable refuse a held-out block
  exactly 5 % off its candidate`.
- T12 the unread-thermal BASE: c2r R3 reads an unread throttle element `unread` before any premise, and M8's "(else
  `thermal`)" names a warm state → the case expects `unread`, the premise uncalled.
- Scope the suites leave to MAIN's suites and M12's Mac runs (no callable seam): cap attribution in slots vs structural
  preflights, journal wiring, the M1/M2 launch, M7's of-record mode check.

## Red witnesses

- `wip/c2m-red` `abbcbb2` (stubs: every new reader wrong, the CLI's old attempt projection, the original layer and
  per-leg generator grading moved unchanged): `pnpm exec vitest run tests/layout-budget-{profile,input,layers,host-darwin,runner-darwin}.test.ts`
  → 45 of 58 red — profile suite red: 14 of 15; input suite red: 7 of 10; layers suite red: 3 of 7;
  host-darwin suite red: 11 of 13; runner-darwin suite red: 10 of 13. The 13 base-green cases keep an original behaviour (the original
  texts, the Linux reads, the grader-change evidence) or fail closed on a stub; each takes Stryker credit.
- `wt/tester-18` `156617d` (the stubs of `5b846a1` + tester-18's stub exports), the blind suites as merged after the rulings
  above: `pnpm exec vitest run tests/layout-budget-{profile,input,layers,host-darwin,runner-darwin}.blind.test.ts` → 90 of
  155 red — blind profile red: 40 of 60; blind input red: 11 of 19; blind layers red: 4 of 11;
  blind host-darwin red: 18 of 25; blind runner-darwin red: 17 of 40.

## Stryker

Two non-author consultants ruled every mutant round 2 left alive (consultant-25: profile, input, layers 47; consultant-26:
host, runner 50): 63 specified → cases passing on the tree (no defect), the rest equivalent or open; round 3 leaves 34 alive, each
ruled. M16's seam: 20 killed, 1 timeout, 1 survived (consultant-25 r2). Commands, counts and every residual row →
`.agent/contracts/mnt5-stryker.md` `## c2m`.

## Limits

- A Mac C2 speaks for this Mac's cadence at this load (scientist-14 S2): its own estimand, never pooled with ThinkPad
  data; g4c's B1–B4 host stays open (`Decisions`). No winner ≠ equivalence; no phone, zoom, Linux or B1–B4 verdict.
- No clock lock: Apple silicon's frequency follows its own controller; M8's sampled thermal state + M7's power endpoints are
  the stability guard, the K5 order analysis the drift read (scientist-14 S3).
- Reading the C2 of record (declared before it runs): K5 as fixed; MAIN + the `scientist` withhold a speed ruling on
  arm-linked selection no host record explains (voids, retries or thermal waits by arm; per-arm windows meeting the
  Spotlight bursts unevenly) or on material drift between halves; no block is dropped and no further session is sought.
