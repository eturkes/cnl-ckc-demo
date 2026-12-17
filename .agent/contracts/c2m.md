# c2m — C2 host port to the MacBook Air M3 (user ruling 12-17; g4d K4 before its first run of record)

Tier `kernel`: a grader change in its own unit, before C2 grades. Scope = `pnpm layout:budget`'s host layer: g4.md
`## Budgets (g4c)` E1, E2 + E5 and c2r R2's mode lock gain a macOS form beside the Linux one; every other row (E3, E4,
P1–P4, BM1–BM6, K3–K5, c2r R1 + R3–R9 + T1–T8) binds both hosts unchanged. The Linux path keeps what it reads, decides and
records, byte for byte.

## Gap (evidence)

- User ruling (`.agent/spec.md` `Decisions` "The speed test (C2) runs on the MacBook Air M3"): MacBook Air 15" M3
  (Mac15,13; 4 performance + 4 efficiency cores; 24 GB; macOS 26.6.2; fanless; lid closed → a virtual 1920 × 1080
  display at 60 Hz; on AC).
- Feasibility (spike tree `cc1078f`, cloned on the Mac from a bundle): `pnpm install --frozen-lockfile` 5.6 s, `pnpm
  kb:build` 17 s (492 documents); `playwright install chromium` → `chromium-1243/chrome-mac-arm64/Google Chrome for
  Testing.app`. Launched headed by playwright from an SSH session (the console user logged in, no `launchctl
  asuser`): Chromium 153.0.8010.12; `featureStatus` `gpu_compositing`, `rasterization`, `2d_canvas` = `enabled`;
  `vendorId` 4203 (0x106B); `glRenderer` `ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Version 26.6.2 (Build
  25G83))`; `glImplementationParts` `(gl=egl-angle,angle=metal)`; Skia `GraphiteDawnMetal`; display `ANGLE_METAL`; a
  375 × 812 DPR 3 page: rAF median 16.70 ms over 120 frames, `visible`, DPR 3, focused.
- Host quiet (sampler, 12 min, every process the user runs left running): 143 of 144 `iostat` 5 s windows ≥ 90 % idle
  (one 89 %), while the 1-min load jumps to 17–35 with no process above one core — macOS load counts runnable threads at
  a sample, not CPU use; Spotlight's `mds_stores` takes ≤ 93 % of one core every 2 min, the time tracker ≤ 32 % at times.
- Calibration workload on the M3: 40 runs median 224.4 ms (min 224.3, max 229.6, eight medians of five 224.3–224.5 ms).
- Unprivileged reads: `NSProcessInfo.thermalState` through `osascript -l JavaScript` (≈ 50 ms; 0 nominal … 3 critical);
  `pmset -g batt` (`AC Power`), `pmset -g` (`lowpowermode`).
- Linux-bound reads (`tools/layout-budget.mjs`, `tools/layout-budget/host.mjs`): `chromiumPath` (`chrome-linux64/chrome`),
  `displayEnv` (`systemctl --user show-environment`), `gpuOf` (0x8086, `/Intel/`), `descendants` + `procFields`
  (`/proc/<pid>/stat`), `cpuTimes` (`/proc/stat`), `telemetry` (`/sys` cpufreq, `thermal_throttle`, `power_supply`,
  thermal zones, `intel_pstate`), `closureOf`, `contention` (`/proc/stat`, `no_turbo`), the of-record C2's turbo-off
  refusal (`mode !== '1'`). A scratch copy patched for macOS ran `--calibrate` to `unread`: `recalibrate` needs a
  non-empty throttle list (c2r R3), which `/sys` gives on Linux alone.
- Patched scratch copy on the Mac (paths, vendor, `ps`, `os.cpus()`, `pmset`, thermal): `--calibrate` passed —
  reference 224.5 ms, block medians 224.4 / 224.5 / 225.5 / 224.5 / 224.4, spread 1.0046, held-out drift −0.02 %.
  `--budget none` stopped (exit 3) on `control layers`: `not refused as planted: desynchronized: opened` — the fixture
  asks a desynchronized WebGL context and Chrome on macOS grants none (`getContextAttributes().desynchronized` false),
  so the plant never lands; with that fault left out, `--budget none` exit 0, every other control fired at 320 and 375
  (clock anchor + both wrong maps; clean fixture, arm mismatch, 7 faults). One after-check read idle 85.3 % (2 s after
  the browser closed; the next 95.5 %).
- Development C2 (`--c2 gl2,sigma,gl2sheet --arm gl2 --n 2`), three sessions: each ended `C2 terminal: control` at
  `path:gl2` — `clean run refused: input: leg 1 generated 99.0 ticks/s < 108.0` (twice) and `late final refused: input:
  leg 0 generated 100.6 ticks/s < 108.0`; the lock slot's own schedule read pan 120.0, pinch out 121.7, pinch in 121.5
  ticks/s. Traced probes (`EventLatency` `TOUCH_MOVED` begins, CPU 4×, a drawing page): 24 pan legs of 160 px (≈ 230
  ticks each) 111.7–120.7 ticks/s, max gap ≤ 18.8 ms; 24 pinch legs (25–38 ticks each), three runs (default, the app
  activated, App Nap off): one leg a run under 108 (87.5, 106.6, 106.5), every max gap ≤ 18.8 ms (< 2 periods = 33.3 ms).
  The generator's intervals spread 4.5–12.5 ms around 8.3 ms on macOS, so a short leg's mean rate is a noisy read of an
  unstalled generator; on macOS no setting tried (activation, App Nap off) changes it.
- Spotlight (`mds_stores`) runs ≤ 93 % of one core every 2 min exactly through every run.

## Rows

- M1 Platform profile: `process.platform` read once → `linux` | `darwin`; any other → exit 3 `unsupported platform
  <p>` before any build. Every host read below goes through one profile (injected in the suites), so a run reads one
  host's form throughout; `run.json` and each batch record name `platform`.
- M2 E1 on macOS: binary = `<CACHE>/chromium-<revision>/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/
  Google Chrome for Testing` (revision from `browsers.json` as today), project-local by realpath as today, missing → exit
  3 by name as today; launched headed with the process environment, no display variables: the window server of the
  logged-in console user. A launch that fails reads `error: launch …` by name (C2: terminal `error`, as today).
- M3 E2 on macOS: the three `featureStatus` flags `enabled`; `vendorId` 0x106B; `glRenderer` names `Apple` and `Metal`
  and neither `SwiftShader` nor `llvmpipe`; `glImplementationParts` names `angle=metal` and no software path. Read per
  launch and again as each batch ends (`gpu after`), as today; Skia backend + display type recorded as today.
- M4 E5 idle on macOS: the share over 5 s from `os.cpus()` tick sums (user + nice + sys + idle + irq; idle over total,
  all 8 CPUs); macOS reports no iowait, so `iowait` records `null` (unmeasured, never 0); the predicate stays idle ≥
  90 %. The contention ticker reads the same source every 2 s.
- M5 E5 calibration on macOS: the same workload, median of five, ±5 % of the reference; c2r R3's Recalibration unchanged.
- M6 Closure on macOS: `{ host, node, workload, platform: 'darwin', ac, lowPowerMode }`; `ac` = `pmset -g batt` names
  `AC Power` (`false` on `Battery Power`, `null` unread), `lowPowerMode` = `pmset -g` `lowpowermode` value (`null`
  unread). A change in either refuses admission (`closure`) until a new `--calibrate`. The Linux closure keeps its keys.
- M7 Mode lock on macOS (c2r R2's turbo-off has no counterpart: Apple silicon exposes no clock or boost control to user
  space): an of-record C2 needs a reference whose closure reads `ac: true` and `lowPowerMode: '0'` (the host as the user
  runs it), else it refuses before any slot by name; the contention ticker's `modes` reads `null` on macOS (no turbo
  file), so the in-batch mode check rests on the after-check's closure (an LPM or power-source change → `closure`,
  terminal as today).
- M8 Thermal = the macOS throttle read: `thermalState` (M-gap read), `null` unread; `telemetry.thermal` + `throttle` =
  `[thermal]`, `throttleCount` = 1 when above nominal else 0. Admission on macOS adds the predicate `thermal` after
  `idle`: a state above nominal refuses (`failed: 'thermal'`), and a C2 before-check waits on it as on `idle` (a
  fanless host cools while it waits); a deadline reached on it ends `before-thermal-deadline`, restartable like
  `before-idle-deadline`. A batch whose before and after reads differ reads `throttle` in `attemptClass` (terminal, as
  on Linux: the host left the regime its admission premised — MAIN + a `scientist` rule before another session).
  `recalibrate`'s throttle list = `[thermal]` (a change across blocks = `throttle`, not retryable, as today). Read
  outside the timed windows alone (admission before + after), never in the 2 s ticker: a ~50 ms process spawn inside a
  timed pan would perturb it.
- M9 Process inventory on macOS: `ps -axo pid=,ppid=,lstart=` → the harness's descendants by pid + start time; c2r R4's
  post-close settle reads it unchanged. Limit: `lstart` has 1 s resolution, so a pid reused within its predecessor's
  start second reads as that process; macOS assigns pids in sequence, out of one run's reach.
- M10 Telemetry on macOS: `load1`, `ac`, `lowPowerMode`, `thermal`, `throttle` + `throttleCount` (M8); `mhz`,
  `governor`, `noTurbo`, `maxTempC` = `null` (no unprivileged read).
- M11 Run wrapper, host-private (Mac `.scratch/`, named in this host's `CLAUDE.local.md`): `caffeinate -dims` for the
  run's life (display + system awake on the lid-closed virtual display); refuses to start unless on AC, `lowpowermode 0`
  and no other `Google Chrome for Testing` process; leaves every user process running (the sampler's quiet reading holds
  with them); logs the top processes every 2 s beside the run.
- M14 Layer control on macOS (g4i W3): Chrome on macOS grants no desynchronized WebGL context, so the `desynchronized`
  plant cannot land and the premise it guards cannot arise there. The fixture reads its own context attributes back and
  records whether each plant landed; a fault on the platform's declared list (`UNPLANTABLE.darwin = ['desynchronized']`)
  whose plant reads back absent → `unplantable` by name, counted neither fired nor refused, and named on the control's
  summary line; a fault outside the list whose plant reads back absent, or a listed fault whose plant DID land, = the
  control did not fire (exit 3), so a plant that silently stopped landing on Linux still fails. Linux's list is empty.
- M15 Generator check on macOS (scientist-2 r5 E3, `generatorFault`): MAIN's draft — the per-leg rate bar (≥ 90 % of two
  ticks per period) reads a mean over 25–38 jittered ticks on a pinch leg, which refuses an unstalled macOS generator in
  about one leg of 24; on macOS the rate bar reads over each run's legs of one kind pooled (ticks − legs over the summed
  tick spans), while every leg keeps ≥ 2 ticks and its max gap ≤ 2 periods (the stall guard). Linux keeps the per-leg
  form. Alternatives weighed: a lower macOS bar (a number with no derivation), a refused unit as a host void (C2 has no
  retry for a control's clean run, and a pinch-heavy control would retry ≈ 40 % of runs).
- M12 Validation on the Mac, in order, before any run of record (scientist-14 S2 + S3): `--calibrate` passes; `--budget
  none` exits 0 with every shared control fired (clock anchor + the two wrong maps, the eight layer faults per viewport)
  on the Metal path; a development C2 (`--n 2`) runs its four controls with the busy arm refused; the T8 sham + plant
  legs; the requalification (canvas, glref, glsheet) + three C0s pass on the Mac's bytes (the pixel checks graded on Metal
  + Graphite where the ThinkPad's ran Intel GL + Ganesh); a soak (the ambient probe's macOS form, ≥ 30 min, idle windows +
  thermal state) beside `--calibrate` before the C2 of record.
- M13 Docs: g4.md E1, E2, E5 amended with their original text kept (marked, as m5u8's amendment); `.claude/rules/gate.md`
  `layout:budget` lane + `.claude/rules/toolchain.md` name both hosts' forms; `pnpm claims:seed` + adjudication.

## Accept

- Red-first suites over the profile (M1–M10) with injected readers: macOS fixtures (`ps` text, `os.cpus()` arrays,
  `pmset` texts, `thermalState` outputs, the feasibility `SystemInfo` record) and the Linux reads unchanged (the existing
  host suites green, plus a case per Linux read through the profile). `attemptClass` + `awaitAdmission` + `sessionEnd`
  cases for `thermal`; the layer control's unplantable reading (M14) and the pooled generator rate (M15) on fixtures. Stryker over the new readers + the changed runner functions, every survivor ruled. `pnpm
  ci:gate c2m`.
- On the Mac: M12 in order; each step's record under `.scratch/g4c/c2m/`.

## Limits

- A Mac C2 speaks for this Mac's cadence at this load (scientist-14 S2): its own estimand, never pooled with ThinkPad
  data; g4c's B1–B4 host stays open (`Decisions`).
- No clock lock: Apple silicon's frequency follows its own controller; M8's thermal premise + M7's power closure are the
  stability guard, the K5 order analysis the drift read (scientist-14 S3).
