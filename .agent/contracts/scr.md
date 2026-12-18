# scr — the Mac own-screen probe (g4d step 1's follow-up; user ruling 12-18)

Diagnosis that picks a host, never a budget verdict. Decision served: the host of g4d step 4 (g4c's feature-matched pilot)
and step 7 (B1–B4 on the shipped styled path) — the MacBook Air M3 on its own screen (lid open), the M3 on its virtual
display (lid closed, today's C2 host), or the ThinkPad panel (`:7`, scientist-19 D6's fallback). Ruling basis:
`.agent/contracts/g4d-ruling.md` `## Step 1` (every recorded Mac pan leg breached B2's 50 ms observed-maximum at
recognition or at the final update; ≈ 39 ms from a leg's draw mark to its `Display::FrameDisplayed` on the Mac's virtual
display against ≈ 14 ms on the panel, in different experiments) and scientist-19 D6 (gl2 on the Mac's own screen against a
fresh virtual-display baseline — identical bytes, admitted, the current input stream, the active screen verified — with a
minimal-scene and a 1× vs 4× contrast on each, before any bound changes). Tier `kernel`: a host choice no later check
re-derives.

## Question

Q1: on the M3, does the shared ≈ 39 ms mark → presented delay — and with it B2's > 50 ms stalls — belong to the virtual
display path, or does it persist on the built-in panel? Q2 (diagnostic, decides no host): on each display, does the delay
move with scene size (full asset vs a minimal scene) or with the renderer-main throttle (4× vs 1×)?

## Arms, bytes, host

- Renderer: arm `webgl` — the shipped adapter's default WebGL2 route (g4d part 1), which carries gl2's method into
  production and is what steps 4 and 7 time; gl2 itself is a spike no later step runs. One arm: Step 1 found the delay
  shared across gl2, sigma and gl2sheet alike.
- Identical bytes: one commit for every block; each run's `lock.closure` (`tools/layout-budget/closure.mjs`) equal
  across blocks, else the analysis refuses that block by name. The Mac clone fed by git bundle, `pnpm kb:build` there.
- Chromium 153.0.8010.12 (`playwright` 1243), headed, ANGLE Metal; E2's GPU read per batch (identity kept across blocks,
  `displayType` included); admission E5 per batch (idle ≥ 90 % over 5 s, thermal 0, AC, low-power off, the calibration
  within 5 % of the reference). A fresh `--calibrate` on the probe's bytes opens block A1 (references live per tree).
- Input: the harness's own touch stream at 120 Hz (`.agent/contracts/c2i.md`), the generator floor read per leg; a leg
  over the floor's bound is void, counted, never dropped silently.

## Factors (2 × 2 × 2, blocked by display)

| factor | levels | how |
|---|---|---|
| display | virtual (lid closed: the 1920 × 1080 @ 60 Hz display macOS shows headless) · built-in (lid open: the panel at its default scaled size, 60 Hz) | the lid; verified per batch (below) |
| scene | full (the shipped asset's full fit: B2 (a)) · minimal (2 concepts + 1 recommendation line through the same adapter, `fidelity.mjs` `syntheticScene`, fit to the canvas) | `--scene full\|minimal` |
| CPU | 4× (`Emulation.setCPUThrottlingRate`, the budget profile) · 1× (no throttle) | `--cpu-rate 4\|1` |

Viewport 375 × 812 at DPR 3 (C2's; the 320 × 568 profile is out of the probe). Scenario = B2 (a), the full-fit pan, one leg
each way per run, plus B2 (b)'s 12 pinch legs in the full × 4× cell alone (the zoom path preflights breached at recognition
36 of 36). Each run = a fresh page, 2 unmeasured gesture copies, then the measured gesture, traced (`--keep-traces`).

## Blocks + order

A1 (lid closed) → B (lid open, the user's session) → A2 (lid closed). Each block runs its 4 cells (+ B2 (b) in full × 4×)
in an order drawn per block from a published seed, n = 10 runs a cell (20 pan legs; 120 pinch legs for (b)). A1 runs in the
hour before the session, A2 in the hour after it, neither needing the user. During B no remote viewer is attached to the
Mac's screen (asked of the user; the count of established connections on the screen-sharing port is recorded per batch as a
covariate, never the peers). Estimated time per block ≈ 20–30 min; the session ≈ 1 h with setup.

## Display verification (per batch, before its first run and after its last)

The window's screen read without the page's emulation: CDP `Browser.getWindowForTarget` bounds → the `NSScreen` whose
frame holds the window's centre (`osascript -l JavaScript`, AppKit: `localizedName`, frame, `backingScaleFactor`,
`maximumFramesPerSecond`), plus the online-display list. `--display builtin` requires that screen to be the built-in panel
(`NSScreenNumber` of the `CGDisplayIsBuiltin` display) at 60 fps; `--display virtual` requires the 1920 × 1080 display with
no built-in display online. A mismatch reads `inconclusive: display`, the batch void.

## Measures (per pan leg; B2's own definitions, `g4.md` `## Budgets (g4c)`)

- recognition stall and final stall (ms); each split at the draw mark of the frame it presents: input → mark, mark →
  presented (`Display::FrameDisplayed`), as `g4d-ruling.md` `## Step 1` did (`gestureWindows` + `presentedDraws`);
- in-leg presentation intervals: p95 and missed display slots (`missedFraction`); the in-leg frames' mark → presented;
- per run: P1's draw time (diagnostic), the generator floor; per batch: E2's GPU read, the display read, the viewer count.

## Analysis (committed: `tools/layout-budget/screen-probe.mjs`, over the kept traces + run records)

Per cell: medians with ranges, the count of legs over 50 ms at either end, and a cluster-bootstrap 95 % interval (runs as
clusters, 10,000 draws, seed 20261218) for (i) the median final mark → presented and (ii) the share of legs with both stalls
≤ 50 ms. Contrasts: built-in − virtual (B vs A1 ∪ A2) per cell, A2 − A1 per cell (drift).

## Decision rule (fixed before any run)

Read on the full × 4× pan cell (B2's graded configuration), legs pooled per block:

1. Drift gate: A1 and A2 must agree — |A2 − A1| median final mark → presented ≤ 5 ms and both blocks' over-50 shares within
   20 points — else `inconclusive: drift`, no host picked; MAIN reports to the user.
2. **Built-in viable**: in B, no leg over 50 ms at either end AND the bootstrap interval of the built-in − virtual median final
   mark → presented lies wholly below −10 ms → host = the M3 on its own screen for steps 4 and 7, each run of record then a
   lid-open session the user schedules.
3. **Display not the cause**: B's interval for that contrast overlaps [−5, +5] ms AND B has legs over 50 ms → the delay is the
   M3's presentation path on either display; host = the ThinkPad panel, admitted (D6's fallback: an admitted panel probe on
   the current harness first). The Q2 cells say whether scene or throttle moves it, reported, never deciding.
4. Anything else (B improves but still breaches; intervals straddle) → no host picked: the table goes to the user with
   MAIN's recommendation.

The rule never moves B2's bound (scientist-19 D6: B2 changes only on the user's changed objective or a demonstrated grading
error, in an appraised grader unit).

## Harness change (a development mode; never a certification)

- `--scene minimal`, `--cpu-rate <r>`, `--display builtin|virtual` (each recorded in `run.json`; any of them makes the
  run `development`, as `--n` does, so no B1–B4 verdict of record can come from a probe run).
- The display read on macOS (`tools/layout-budget/host.mjs` darwin): the `NSScreen` list and the window's screen;
  `inconclusive: display` on a mismatch.
- `tools/layout-budget/screen-probe.mjs`: the per-leg splits, the table, the drift gate and the decision rule, each a pure
  function under red-first tests on constructed traces.

## Outside the claim

Phones; the 320 × 568 profile; other displays, refresh rates or macOS versions; B1, B3, B4; any arm but `webgl`; whether
B2's 50 ms is the right objective; co-presentation (declared, as everywhere).
