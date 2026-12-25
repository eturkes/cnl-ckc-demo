#!/usr/bin/env node
// `pnpm layout:budget`: the clinical network's phone interaction budgets B1–B4 on a verified Intel
// GPU, every endpoint a presented frame read off a Chrome trace (`.agent/contracts/g4.md`
// `## Budgets (g4c)`). Exit 0 = every claim run passes; 1 = a claim fails; 2 = no fail, an
// inconclusive; 3 = harness failure, a control that did not fire, or the whole-run timeout.
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import {
  closeSync,
  createReadStream,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'vite';

import {
  acquireLock,
  admission,
  awaitAdmission,
  darwinHost,
  hostDeps,
  linuxHost,
  loadReference,
  STORE,
} from './layout-budget/host.mjs';
import {
  descendantsOf,
  gpuChange,
  gpuProblems,
  gpuRecord,
  livesIn,
  profileOf,
} from './layout-budget/profile.mjs';
import {
  cellArgv,
  cellPlan,
  cellStep,
  jobsOf,
  mergeCells,
  pool,
  readingOf,
} from './layout-budget/cells.mjs';
import { generatorFault, legFault } from './layout-budget/input.mjs';
import { LAYER_FAULTS, layerMisses, UNPLANTABLE } from './layout-budget/layers.mjs';
import {
  atomicWrite,
  attemptClass,
  attemptOf,
  calibrationLaunch,
  controlsLine,
  exitOf,
  OVERHEAD_SAYS,
  overheadPooled,
  overheadRead,
  overheadSlots,
  overheadStep,
  parsePlant,
  recalibrate,
  sessionEnd,
  sessionOpen,
  slotStep,
} from './layout-budget/runner.mjs';
import {
  clusterBootstrap,
  combine,
  missedFraction,
  nVerdict,
  quantile,
  quantileClaim,
  slotCounts,
} from './layout-budget/stats.mjs';
import { BLOCKS, blockOrders, c2Reading, endpointFault } from './layout-budget/c2.mjs';
import { k5Prefer, selectArm } from './layout-budget/select.mjs';
import {
  CLOCK_MAP,
  clockMap,
  eventLatencies,
  firstPresented,
  presentedDraws,
  TraceError,
} from './layout-budget/trace.mjs';
import { P1 } from './layout-budget/p1.mjs';
import {
  CLOCK,
  heldFrames,
  motionFaults,
  moveEnds,
  MoveError,
  MOVER_CLOCKS,
  placesOf,
  travellers,
} from './layout-budget/move.mjs';
import {
  changedInk,
  INK,
  labelMask,
  moveDots,
  moveGold,
  seenMoving,
} from './layout-budget/move-gold.mjs';
import { closureParts, digest, files } from './layout-budget/closure.mjs';
import { ditherStream, legPlan, play, releaseFault, stepOf } from './layout-budget/gesture.mjs';
import {
  armChunks,
  c0Counts,
  MOVING,
  recordedArms,
  RENDERERS,
  resolveArm,
  OWN_FIT,
  ROSTER_ONLY,
  STYLED,
} from './layout-budget/arms.mjs';
import {
  DIRECTIONS,
  FANS,
  INVENTORY,
  K3_CONTROLS,
  K3_FAN_CONTROLS,
  K3_GL_FAN_CONTROLS,
  K3_INVENTORY_CONTROLS,
  PHASES,
  FIDELITY_VIEWPORTS,
  fanCase,
  c0Summary,
  c0Verdict,
  fidelityPartial,
  gradeControl,
  inventoryCase,
  primitiveCase,
  themeGold,
} from './layout-budget/k3.mjs';
import { bandCheck, faultKey } from './layout-budget/fidelity.mjs';
import {
  K3_GL_CONTROLS,
  K3_LABEL_CONTROLS,
  K3_SHEET_CONTROLS,
  K3_SCENE_CONTROLS,
  STATE_UNIT_CONTROLS,
  cameraGap,
  clearVerdict,
  exemptOf,
  loadAssets,
  matchedFrame,
  matchedViews,
  sceneCase,
  sceneGold,
  captureOf,
  sheetOf,
  stateManifest,
  subjects,
  viewModel,
  views,
} from './layout-budget/k3-scene.mjs';
import { CONTROL_PHASES, controlManifest, styleControlsAt } from './layout-budget/k3-plants.mjs';
import {
  FORCED_2D_GOLD,
  K3_FORCED_2D_CONTROLS,
  nativeDiagnostic,
} from './layout-budget/k3-forced2d.mjs';
import { ROSTER_PHASES, ZOOMED, rosterCases } from './layout-budget/k3-roster.mjs';
import { gestureWindows } from './layout-budget/windows.mjs';
import {
  bindingFaults,
  cadenceGrade,
  delayReport,
  finalsShown,
  lateFaults,
  pilotReasons,
  reportedFaults,
  runReadings,
  scored,
  secondFaults,
  ZOOM_STEP,
} from './layout-budget/cadence.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const CACHE = join(ROOT, 'node_modules/.cache/ms-playwright');
const INSTALL =
  'PLAYWRIGHT_BROWSERS_PATH=node_modules/.cache/ms-playwright pnpm exec playwright install chromium';
const DIST = join(ROOT, 'node_modules/.cache/cnl-ckc-demo/layout-budget/dist');
/**
 * sha256 of Prettier's format of `wip/g4b-cytoscape-arm` `9819f7c`'s adapter (sha256 4773f9e8…):
 * formatting alone, its `./` imports resolved through one-line shims beside it.
 */
const ARM_DIGEST = '0c4718d843ac8fbea4f68e4976971321d95990becdd595a390413ad3cbbc817f';
const WHOLE_RUN = 8 * 3600_000;
const TRIAL_TIMEOUT = 60_000;
/** One timed unit of a batch at most (a C2 slot's worst case counts its units at this). */
const UNIT_TIMEOUT = TRIAL_TIMEOUT * 10;
/** One K3 fidelity cell (untimed): its whole case list in one unit. */
const UNTIMED_TIMEOUT = 3_600_000;
/** A leg's last camera revision must draw within this (ms): arm B frames last 0.3–2.2 s. */
const DRAIN_TIMEOUT = 20_000;
const CPU_RATE = 4;
const CATEGORIES = ['benchmark', 'blink.user_timing'];
const PERIOD = { nominal: 1000 / 60, tolerance: 0.5 };
const VIEWPORTS = /** @type {const} */ ({
  320: { viewport: { width: 320, height: 568 }, dpr: 2, canvas: { w: 288, h: 320 } },
  375: { viewport: { width: 375, height: 812 }, dpr: 3, canvas: { w: 343, h: 440 } },
  // K3's third canvas (layout:check's desktop): fidelity alone, never a budget viewport.
  1152: { viewport: { width: 1280, height: 800 }, dpr: 1, canvas: { w: 1152, h: 660 } },
});
/** K3 grades every canvas the renderer contract names (`g4.md` R1–R6); budgets run on the phones. */
const PLAN = {
  B1: 60,
  B2: 30,
  B3: 60,
  B4: 60,
  warmB1: 3,
  controls: 10,
  pilotPairs: 6,
  overheadPairs: 10,
  /** C2's BM6 batches per arm (c2r T3), each one admitted slot of `overheadPairs` pairs. */
  overheadBatches: 10,
  c2Blocks: BLOCKS,
  c2Controls: 4,
};
const TARGETS = ['acute-pain', 'chronic-pain', 'opioid-therapy'];
const LATIN = [
  [0, 1, 2],
  [1, 2, 0],
  [2, 0, 1],
];
const SEED = 20261117;
/** b3s S1: a view's finished draw comes within this of being asked for (ms), or its move never ends. */
const MOVE_WATCHDOG = 2000;
/** The wait past a move's finished draw (ms): S5's 500 ms count from its presentation, which lags the draw. */
const MOVE_TAIL = 700;
/** b3s S4–S6: B3's and B4's bounds (ms), the subject's first motion apart from the finished move. */
const MOVE_LIMITS = Object.freeze({
  B3r: { p95: 200, p50: 100 },
  B3m: { p95: 500, p50: 400 },
  B4r: { p95: 1000 },
  B4m: { p95: 1300 },
});

/**
 * @typedef {keyof typeof VIEWPORTS} Viewport
 * @typedef {import('playwright').Browser} Browser
 * @typedef {import('playwright').Page} Page
 * @typedef {import('playwright').CDPSession} CDPSession
 * @typedef {import('./layout-budget/trace.mjs').TraceEvent} TraceEvent
 * @typedef {import('./layout-budget/stats.mjs').Verdict} Verdict
 * @typedef {ReturnType<typeof gestureWindows>[number]} GestureWindow
 * @typedef {{ x: number, y: number }} Point
 * @typedef {import('./layout-budget/gesture.mjs').Leg} Leg
 * @typedef {{ moves: number, ticks: number, span: number, rate: number | null,
 *   maxGap: number | null }} Locked
 * @typedef {{ out: number, in: number, speed: number, cOut: number, cIn: number, fit: number,
 *   max: number, lock: { pan: Locked, pinchOut: Locked, pinchIn: Locked } }} Schedule
 * @typedef {{ refused: string, detail?: unknown }} Refused
 * @typedef {{ leg: number, from: number | null, to: number | null, revision: number | null,
 *   scheduled: number, mutated: number }} LateUpdate
 * @typedef {{ late: LateUpdate[], applied: [number, number, boolean][], owners: [number, number | null, number][],
 *   shown: [number, number | null][], finals: boolean[] }} Witness  `shown` = each state-changing draw's presentation
 *   (ms) or null; `finals` = per leg, its last camera revision presented (`cadence.mjs` `finalsShown`)
 * @typedef {import('./layout-budget/cadence.mjs').Readings} Readings
 * @typedef {{ steps: number, late: number, worst: number }} Sent  the touch stream's own record of a leg (c2i G13)
 * @typedef {{ windows: GestureWindow[], drawMs: number[], levels: (number | null)[],
 *   ends: (Camera | null)[], workload: unknown, witness: Witness, sent: Sent[], dither: number[] }} GestureRun
 *   `ends` = the camera after each leg; `workload` = what the view drew before its legs (C2: the arms end alike, on like
 *   content); `sent` = each leg's stream record, never graded; `dither` = each leg's planned start delay (ms, c2i G9)
 * @typedef {{ key: string, ids: string[], lines: { id: string, source: string, target: string }[],
 *   digest?: string }} TraceSet
 * @typedef {{ r: number | Refused, m: number | Refused, first: number, still: number, anchor: number | null }} Ends  b3s, ms from the trial's start: the
 *   subject's first motion, the finished move, the focus generation's first presentation whatever it shows
 * @typedef {Record<string, Ends | Refused>} FocusResults
 * @typedef {import('./layout-budget/move.mjs').Clock} Clock
 * @typedef {import('./layout-budget/arm-mover.ts').MoverPlant} MoverPlant
 * @typedef {{ zoom: number, pan: Point, minZoom: number, maxZoom: number }} Camera
 * @typedef {Awaited<ReturnType<typeof admission>>} Admission
 * @typedef {'ok' | 'host-before' | 'host-after' | 'gpu-before' | 'gpu-after' | 'refresh' | 'settle' | 'error'
 *   | 'untimed' | 'skipped'} BatchCode  c2r R7
 * @typedef {{ label: string, viewport: Viewport, count: number, code: BatchCode, status: string,
 *   before: Admission | null, after: Admission | null, gpu: Record<string, unknown> | null,
 *   period: number | null, contention: import('./layout-budget/host.mjs').Contention | null,
 *   settle: Awaited<ReturnType<typeof settle>> | null, units: unknown[], afterReal?: Admission | null,
 *   planted?: boolean }} BatchRecord
 * @typedef {{ verdict: Verdict | 'pilot' | 'measured', summary: string, control?: boolean,
 *   [key: string]: unknown }} ClaimInput  `measured` = a reading reported beside the grade, never a verdict
 * @typedef {ClaimInput & { name: string, computed: Verdict | 'pilot' | 'measured' }} Claim
 */

/** A trial the contract refuses (trace, clock, input, content, miss): recorded, never a sample. */
class Refusal extends Error {
  /** @override */
  name = 'Refusal';
  /** The record the refused unit had gathered, kept beside its cause. @type {unknown} */
  detail = undefined;
}
/** @param {Refusal} cause @returns {Refused} */
const refusal = (cause) =>
  cause.detail === undefined
    ? { refused: cause.message }
    : { refused: cause.message, detail: cause.detail };
/** @param {unknown} value @returns {value is Refused} */
const isRefused = (value) => typeof value === 'object' && value !== null && 'refused' in value;
const sleep = (/** @type {number} */ ms) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (/** @type {string} */ line) => {
  console.log(`layout-budget: ${line}`);
};

// ---------------------------------------------------------------- arguments

const argv = process.argv.slice(2);
/** @param {string} name */
const flag = (name) => argv.includes(name);
/** @param {string} name */
const value = (name) => {
  const i = argv.indexOf(name);
  return i < 0 ? undefined : argv[i + 1];
};
/** @param {string} name */
const list = (name) =>
  argv.flatMap((a, i) => (argv[i - 1] === name ? a.split(',') : [])).filter((s) => s !== '');
// `--budget none` runs the shared controls alone (clock, layers).
const budgets = (list('--budget').length > 0 ? list('--budget') : ['B1', 'B2', 'B3', 'B4']).filter(
  (b) => b !== 'none',
);
const viewports = /** @type {Viewport[]} */ (
  (list('--viewport').length > 0
    ? list('--viewport')
    : flag('--fidelity')
      ? FIDELITY_VIEWPORTS.map(String)
      : ['320', '375']
  ).map(Number)
);
const waitMinutes = Number(value('--wait') ?? 60);
/** A development run: a smaller n, never a certification. */
const develop = value('--n') !== undefined;
const n = (/** @type {number} */ planned) => (develop ? Number(value('--n')) : planned);
const noAdmission = flag('--no-admission');
const keepTraces = flag('--keep-traces');
/** c2r T2: BM6's mode — `sham` traces neither side, `plant` adds 2.5 ms to the T side's draws; both development. */
const overheadMode = /** @type {'real' | 'sham' | 'plant'} */ (value('--overhead') ?? 'real');
/** c2r T3 + T4: development overrides of the BM6 batch count, and a session that stops after BM6. */
const overheadBatchesArg = value('--overhead-batches');
const overheadOnly = flag('--overhead-only');
const out =
  value('--out') ??
  join(ROOT, '.scratch/g4c/budget', new Date().toISOString().replace(/[:.]/gu, '-'));
/** Where this run's records go: `out`, or under `--c2` the session's own directory (c2r R6). */
let recordDir = out;

/** @param {string} message @returns {never} */
const fatal = (message) => {
  console.error(`layout-budget: EXIT ${message}`);
  process.exit(3);
};
/** c2r R8: a planted void or refusal, parsed before any work; it makes the run a development run. */
const plant = (() => {
  try {
    return parsePlant(process.env['LAYOUT_BUDGET_PLANT']);
  } catch (cause) {
    return fatal(cause instanceof Error ? cause.message : String(cause));
  }
})();
if (plant !== null && !flag('--c2')) fatal('LAYOUT_BUDGET_PLANT plants into a --c2 slot alone');
if (!['real', 'sham', 'plant'].includes(overheadMode))
  fatal(`--overhead ${overheadMode} is not real, sham or plant`);
const overheadBatches =
  overheadBatchesArg === undefined ? PLAN.overheadBatches : Number(overheadBatchesArg);
if (!(Number.isInteger(overheadBatches) && overheadBatches >= 1))
  fatal(`--overhead-batches ${String(overheadBatchesArg)} is no count`);
if (overheadOnly && !flag('--c2')) fatal('--overhead-only stops a --c2 session alone');
/** A development run (a smaller n, admission skipped, a plant, a BM6 diagnostic): never a run of record. */
const development =
  develop ||
  noAdmission ||
  plant !== null ||
  overheadMode !== 'real' ||
  overheadBatchesArg !== undefined ||
  overheadOnly;
for (const b of budgets) if (!['B1', 'B2', 'B3', 'B4'].includes(b)) fatal(`unknown budget ${b}`);
for (const vp of viewports) {
  if (!(vp in VIEWPORTS)) fatal(`unknown viewport ${String(vp)}`);
  if (vp === 1152 && !flag('--fidelity'))
    fatal('viewport 1152 is K3 fidelity alone, never a budget');
}
/** Both shipped themes (`app.css` `:root[data-theme]`). */
const themeCut = value('--theme');
const THEMES = /** @type {const} */ (['light', 'dark']).filter(
  (t) => themeCut === undefined || t === themeCut,
);
if (THEMES.length === 0) fatal(`--theme ${String(themeCut)} is no shipped theme (light, dark)`);
/**
 * k3st part 8: `--jobs <n>` runs a fidelity matrix as one child process a cell, at most n at once, and merges their records;
 * a child is `--cell <key> --build <digest>`, one cell on the page its parent built. A `batch` names its browser by this
 * process's descendants, so two cells never share a process.
 */
const jobs = (() => {
  const text = value('--jobs');
  if (text === undefined) return null;
  if (!flag('--fidelity')) return fatal('--jobs splits a --fidelity matrix alone');
  try {
    return jobsOf(text);
  } catch (cause) {
    return fatal(cause instanceof Error ? cause.message : String(cause));
  }
})();
const cellKey = value('--cell');
const builtDigest = value('--build');
if (
  (cellKey === undefined) !== (builtDigest === undefined) ||
  (cellKey !== undefined && jobs !== null)
)
  fatal('--cell and --build name one cell of a --jobs run: only that run passes them');
const matrix = cellPlan(viewports, THEMES);
const cellsHere = matrix.filter((c) => cellKey === undefined || c.key === cellKey);
if (cellsHere.length === 0)
  fatal(`--cell ${String(cellKey)} is none of ${matrix.map((c) => c.key).join(', ')}`);
// A stop writes nothing more: the units already read stay in the record, and the same command runs the rest.
if (cellKey !== undefined || jobs !== null)
  for (const signal of /** @type {const} */ (['SIGINT', 'SIGTERM', 'SIGHUP']))
    process.once(signal, () => fatal(`stopped by ${signal}; the same --jobs command resumes`));
if (cellKey !== undefined) {
  const parent = process.ppid;
  setInterval(() => {
    if (process.ppid !== parent) fatal('the --jobs run that started this cell is gone');
  }, 2000).unref();
}
/** The renderer every route times (g4d K1): named through the registry, never a silent default. */
const campaignArm = (() => {
  try {
    return resolveArm(value('--arm') ?? 'canvas');
  } catch (cause) {
    return fatal(cause instanceof Error ? cause.message : String(cause));
  }
})();
/** k3st (3): a roster-alone positive (`arms.mjs` `ROSTER_ONLY`) grades its isolated roster and nothing else. */
const rosterOnly = /** @type {readonly string[]} */ (ROSTER_ONLY).includes(campaignArm);
if (
  !(/** @type {readonly string[]} */ (RENDERERS).includes(campaignArm)) &&
  !(flag('--fidelity') && (campaignArm === 'glref' || campaignArm === 'glsheet' || rosterOnly))
)
  fatal(`arm ${campaignArm} is an untimed fixture`);
if (rosterOnly && (flag('--scenes-only') || value('--views') !== undefined))
  fatal(
    `arm ${campaignArm} draws the isolated roster alone: --scenes-only and --views name no case of it`,
  );
// k3st (4a, 4b, 4c): the control units are glref's style and state controls and styles2d's forced-2D controls; the
// scenes cut drops the style controls.
const CONTROL_ARMS = ['glref', 'styles2d'];
if (flag('--controls-only') && (!CONTROL_ARMS.includes(campaignArm) || flag('--scenes-only')))
  fatal(
    `--controls-only runs the control units alone (glref's style and state controls, styles2d's forced-2D controls): ${!CONTROL_ARMS.includes(campaignArm) ? `arm ${campaignArm} plants none` : '--scenes-only cuts the style controls'}`,
  );
if (flag('--pilot') && campaignArm === 'cytoscape')
  fatal('--pilot times a renderer against the frozen Cytoscape adapter; --arm names that renderer');
/** The pilot's pair (g4c, kept by g4d K4): the timed renderer, then the frozen Cytoscape adapter. */
const pilotArms = [campaignArm, 'cytoscape'];
/**
 * g4d K4: the arms C2 compares directly (`--c2 a,b[,c]`), each a timed renderer. The first runs the
 * calibration every arm is then held to, so it is the timed arm: `--arm` names it.
 */
const c2Arms = flag('--c2')
  ? list('--c2').map((name) => {
      try {
        const arm = resolveArm(name);
        if (!(/** @type {readonly string[]} */ (RENDERERS).includes(arm)))
          fatal(`arm ${arm} is an untimed fixture`);
        return arm;
      } catch (cause) {
        return fatal(cause instanceof Error ? cause.message : String(cause));
      }
    })
  : [];
if (flag('--c2')) {
  try {
    blockOrders(c2Arms);
  } catch (cause) {
    fatal(cause instanceof Error ? cause.message : String(cause));
  }
  if (c2Arms[0] !== campaignArm)
    fatal(`--c2 calibrates on its first arm: pass --arm ${String(c2Arms[0])}`);
  for (const arm of [...list('--qualified'), ...list('--one-surface')])
    if (!(/** @type {string[]} */ (c2Arms).includes(arm)))
      fatal(`--qualified and --one-surface name arms of the comparison; ${arm} is not one`);
}

// ---------------------------------------------------------------- environment

/** @param {string} path @returns {unknown} */
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** The pinned full Chromium, project-local (E1). */
const chromiumPath = () => {
  const pkg = require.resolve('playwright/package.json').replace(/package\.json$/u, '');
  const core = require
    .resolve('playwright-core/package.json', { paths: [pkg] })
    .replace(/package\.json$/u, '');
  const descriptor =
    /** @type {{ browsers: { name: string, revision: string, browserVersion: string }[] }} */ (
      readJson(join(core, 'browsers.json'))
    ).browsers.find((b) => b.name === 'chromium');
  if (descriptor === undefined) return fatal('playwright declares no chromium revision');
  // c2m M2: the macOS build is an app bundle (Apple silicon alone, M1).
  const path =
    platform === 'darwin'
      ? join(
          CACHE,
          `chromium-${descriptor.revision}`,
          'chrome-mac-arm64',
          'Google Chrome for Testing.app',
          'Contents',
          'MacOS',
          'Google Chrome for Testing',
        )
      : join(CACHE, `chromium-${descriptor.revision}`, 'chrome-linux64', 'chrome');
  if (!existsSync(path))
    fatal(
      `pinned Chromium ${descriptor.revision} missing at ${path}. Install from the project root:\n${INSTALL}`,
    );
  if (!realpathSync(path).startsWith(realpathSync(CACHE) + sep))
    fatal(`Chromium is not project-local: ${path}`);
  return { path, revision: descriptor.revision, version: descriptor.browserVersion };
};

/** The user session's X11 display (E1). */
const displayEnv = () => {
  /** @type {Record<string, string>} */
  const session = Object.fromEntries(
    execFileSync('systemctl', ['--user', 'show-environment'], { encoding: 'utf8' })
      .split('\n')
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );
  const display = session['DISPLAY'] ?? process.env['DISPLAY'];
  const xauthority = session['XAUTHORITY'] ?? process.env['XAUTHORITY'];
  if (display === undefined || xauthority === undefined)
    return fatal('no X11 display in the user session');
  return { ...process.env, DISPLAY: display, XAUTHORITY: xauthority };
};

/** E2 over `SystemInfo.getInfo`: hardware compositing, raster and 2D canvas on this host's GPU (c2m M3). */
const gpuOf = async (/** @type {Browser} */ browser) => {
  const cdp = await browser.newBrowserCDPSession();
  const { gpu } = await cdp.send('SystemInfo.getInfo');
  await cdp.detach();
  const info = /** @type {import('./layout-budget/profile.mjs').SystemGpu} */ (gpu);
  const problems = gpuProblems(info, platform);
  return { record: gpuRecord(info), problem: problems.length === 0 ? null : problems.join('; ') };
};

// ---------------------------------------------------------------- build + serve

/** @type {Record<string, string>} */
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};
/** Requests whose path matches `delay.pattern` wait `delay.ms` first (B1's control). */
const delay = { pattern: /** @type {RegExp | null} */ (null), ms: 0 };
/** @returns {Promise<{ server: import('node:http').Server, origin: string }>} */
const serve = () =>
  new Promise((resolve) => {
    const server = createServer((req, res) => {
      const path = join(DIST, decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/'));
      if (!path.startsWith(DIST) || !existsSync(path)) {
        res.writeHead(404).end();
        return;
      }
      const send = () => {
        res.writeHead(200, {
          'content-type': MIME[extname(path)] ?? 'application/octet-stream',
          'cache-control': 'no-store',
        });
        createReadStream(path).pipe(res);
      };
      if (delay.pattern?.test(path) === true) setTimeout(send, delay.ms);
      else send();
    });
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      resolve({ server, origin: `http://127.0.0.1:${String(port)}` });
    });
  });

// ---------------------------------------------------------------- page + trace

/**
 * @param {Browser} browser
 * @param {Viewport} vp
 * @param {{ arm?: string, cold?: boolean, fault?: string, throttle?: boolean, motion?: 'no-preference' | 'reduce', theme?: string, record?: boolean, sheet?: string, dash?: string }} [options]
 *   `throttle` false = an untimed page (K3) at host CPU speed; `theme` = the shipped theme the page
 *   opens in (K3: before any token is read); `record` = the page keeps each frame's text calls (K3c);
 *   `sheet` = glsheet's sheet placement (k3s: `detached`); `dash` = styles2d's dash route (k3st part 4c: `native`)
 */
const newPage = async (
  browser,
  vp,
  {
    arm = campaignArm,
    cold = false,
    fault,
    throttle = true,
    // The budgets time the page as most readers have it, its move into a focus view included; the pixel half reads
    // still frames, which a view change under reduced motion cuts to.
    motion = throttle ? 'no-preference' : 'reduce',
    theme,
    record = false,
    sheet,
    dash,
  } = {},
) => {
  const v = VIEWPORTS[vp];
  const context = await browser.newContext({
    viewport: v.viewport,
    deviceScaleFactor: v.dpr,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
    reducedMotion: motion,
  });
  await context.addInitScript(P1);
  const page = await context.newPage();
  page.setDefaultTimeout(TRIAL_TIMEOUT);
  const cdp = await context.newCDPSession(page);
  if (cold) {
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  }
  armOfPage.set(page, arm);
  await page.goto(
    `${origin}/index.html?arm=${arm}&w=${String(v.canvas.w)}&h=${String(v.canvas.h)}${fault === undefined ? '' : `&fault=${encodeURIComponent(fault)}`}${theme === undefined ? '' : `&theme=${theme}`}${record ? '&record=labels' : ''}${sheet === undefined ? '' : `&sheet=${encodeURIComponent(sheet)}`}${dash === undefined ? '' : `&dash=${encodeURIComponent(dash)}`}`,
  );
  // A hidden page is throttled whatever the switches say (researcher-6 T8).
  if ((await page.evaluate(() => document.visibilityState)) !== 'visible')
    throw new Refusal('input: page not visible');
  if (throttle) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE });
  return { context, page, cdp };
};

/**
 * A clock-map anchor (P3, scientist-2 r5 E5): one page time read, the mark then stamped with it
 * explicitly, so its trace time is that same instant whatever runs between the two. The clock
 * control plants a pause between them (`delay` ms), which must not move the map.
 *
 * @param {Page} page
 * @param {string} name
 * @param {number} [delay]
 */
const clockMark = (page, name, delay = 0) =>
  page.evaluate(([n, d]) => {
    const t = performance.now();
    const until = t + d;
    while (performance.now() < until);
    performance.mark(n, { startTime: t });
  }, /** @type {[string, number]} */ ([name, delay]));

/**
 * The two clock-map anchors around `run`: a traced trial's, and BM6's untraced side's (c2r T1).
 *
 * @param {Page} page
 * @param {() => Promise<void>} run
 * @param {number} [delay] the clock control's pause inside the closing anchor (ms)
 */
const clockBracket = async (page, run, delay = 0) => {
  await clockMark(page, CLOCK_MAP[0]);
  await run();
  await clockMark(page, CLOCK_MAP[1], delay);
};

/**
 * A traced trial (P3, P4): the two clock-map anchors open and close it, and a capture that lost
 * data refuses rather than reading as frames never presented.
 *
 * @param {CDPSession} cdp
 * @param {Page} page
 * @param {() => Promise<void>} run
 * @param {number} [delay] the clock control's pause inside the closing anchor (ms)
 * @returns {Promise<TraceEvent[]>}
 */
const traced = async (cdp, page, run, delay = 0) => {
  /** @type {TraceEvent[]} */
  const events = [];
  /** @param {{ value: object[] }} e */
  const onData = (e) => {
    for (const event of e.value) events.push(/** @type {TraceEvent} */ (event));
  };
  cdp.on('Tracing.dataCollected', onData);
  /** @type {Promise<{ dataLossOccurred: boolean }>} */
  const complete = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve));
  await cdp.send('Tracing.start', {
    traceConfig: { includedCategories: CATEGORIES, recordMode: 'recordAsMuchAsPossible' },
    transferMode: 'ReportEvents',
  });
  try {
    await clockBracket(page, run, delay);
  } finally {
    await cdp.send('Tracing.end');
    await complete;
    cdp.off('Tracing.dataCollected', onData);
  }
  if ((await complete).dataLossOccurred) throw new Refusal('trace: the capture lost data');
  return events;
};

/**
 * P3 (scientist-2 r5 E5): the page → trace offset from the two clock-map anchors alone, their
 * offsets within 0.5 ms. Every other `budget:` mark is a default mark whose page and trace times
 * are read apart: its residual against the map is recorded, a positive one (a pause between the
 * reads) never refusing; one more than 0.5 ms negative has no such reading and refuses.
 *
 * @param {TraceEvent[]} events
 * @returns {{ offset: number, spread: number, residuals: { min: number, max: number, worst: string } }}
 */
const mapClock = (events) => {
  const { offset, spread } = refusing(() => clockMap(events));
  if (spread > 500)
    throw new Refusal(`clock: map anchors disagree by ${(spread / 1000).toFixed(3)} ms`);
  let min = 0;
  let max = 0;
  let worst = '';
  for (const e of events) {
    const start = e.args?.data?.startTime;
    if (!e.name.startsWith('budget:') || typeof start !== 'number') continue;
    const residual = e.ts - start * 1000 - offset;
    if (residual < min) min = residual;
    if (residual > max) {
      max = residual;
      worst = e.name;
    }
    if (residual < -500)
      throw new Refusal(`clock: ${e.name} lies ${(-residual / 1000).toFixed(3)} ms before the map`);
  }
  return { offset, spread, residuals: { min: min / 1000, max: max / 1000, worst } };
};

/** A tap: touchStart, held 50 ms, touchEnd (trusted pointerdown, pointerup, click). */
const tap = async (/** @type {CDPSession} */ cdp, /** @type {Point} */ at) => {
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: at.x, y: at.y }],
  });
  await sleep(50);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

/**
 * Waits until a graph draw of view generation `gen` has run; a generation never drawn refuses its
 * trial (`content:`), the content control's expected outcome.
 *
 * @param {Page} page
 * @param {number} gen
 * @param {number} [timeout]
 */
const drawn = async (page, gen, timeout = TRIAL_TIMEOUT) => {
  try {
    await page.waitForFunction(
      (g) =>
        performance
          .getEntriesByType('mark')
          .some((m) => m.name.startsWith('budget:draw:') && m.name.endsWith(`:${String(g)}`)),
      gen,
      { timeout },
    );
  } catch (cause) {
    if (cause instanceof Error && cause.name === 'TimeoutError')
      throw new Refusal(`content: generation ${String(gen)} never drawn`);
    throw cause;
  }
};

/** The shell's button, as a tap point. @param {Page} page */
const buttonPoint = async (page) => {
  const box = await page.locator('#open').boundingBox();
  if (box === null) throw new Error('no open button');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** E3: the emulated phone as the page sees it. @param {Page} page @param {Viewport} vp */
const viewportCheck = async (page, vp) => {
  const v = VIEWPORTS[vp];
  const info = await page.evaluate(() => window.budget.info());
  const backing = info.backing;
  const ok =
    // Headed Chromium reports DPR 3 as 3.0000001192092896, a float32 rounding.
    Math.abs(info.dpr - v.dpr) <= 1e-6 &&
    info.innerWidth === v.viewport.width &&
    info.viewportScale === 1 &&
    info.css.width === v.canvas.w &&
    info.css.height === v.canvas.h &&
    (backing === null ||
      (backing.width === Math.round(v.canvas.w * v.dpr) &&
        backing.height === Math.round(v.canvas.h * v.dpr)));
  if (!ok)
    throw new Refusal(
      `input: the page does not read the ${String(vp)} profile (${JSON.stringify(info)})`,
    );
};

/** The arm each page was opened for (g4d K1: a trial checks the page loaded that arm). */
/** @type {WeakMap<Page, string>} */
const armOfPage = new WeakMap();

/**
 * g4d K1: the page loaded the arm it was opened for — its own name read back, and every chunk the
 * build manifest gives that arm among the page's resources — so a record never times another renderer.
 *
 * @param {Page} page
 */
const armLoaded = async (page) => {
  const expected = armOfPage.get(page);
  const seen = await page.evaluate(() => ({
    arm: window.budget.arm,
    names: window.budget.resources().map((r) => r.name),
  }));
  if (expected === undefined || seen.arm !== expected)
    throw new Refusal(`content: the page loaded arm ${seen.arm}, not ${String(expected)}`);
  const chunks = armRecord[expected]?.map((c) => c.file) ?? [];
  const missing = chunks.filter((file) => !seen.names.some((name) => name.endsWith(`/${file}`)));
  if (chunks.length === 0 || missing.length > 0)
    throw new Refusal(
      `content: arm ${expected} chunks not loaded: ${missing.join(', ') || 'none recorded'}`,
    );
};

/**
 * g4i W4: neither graph canvas may present on a path of its own (desynchronized, offscreen,
 * preserved buffer, labels below geometry); P1 reads the premises back from the live page.
 *
 * @param {Page} page
 */
const premisesHold = async (page) => {
  const unmet = await page.evaluate(() =>
    /** @type {Window & { __budgetPremises: () => string[] }} */ (
      /** @type {unknown} */ (window)
    ).__budgetPremises(),
  );
  if (unmet.length > 0) throw new Refusal(`endpoint: ${unmet.join('; ')}`);
};

/** E3: a page hidden at any point of its trial refuses it; so do premises broken since it opened. @param {Page} page */
const visibleThroughout = async (page) => {
  if ((await page.evaluate(() => window.budget.info())).hidden)
    throw new Refusal('input: the page was hidden during the trial');
  await premisesHold(page);
};

/** b3s S8: a page that prefers reduced motion, or preferred it since it opened, cuts the move its trial times. @param {Page} page */
const motionPremise = async (page) => {
  const unmet = await page.evaluate(() =>
    (window.__budgetMotionPremise ?? (() => 'motion preference'))(),
  );
  if (unmet !== null) throw new Refusal(`endpoint: ${unmet}`);
};

/**
 * b3s S1 + S7: waits until a generation has drawn and its move has finished, so no setup step acts on a move still
 * running.
 *
 * @param {Page} page @param {number} gen @param {number} [timeout]
 */
const finishedDraw = async (page, gen, timeout) => {
  await drawn(page, gen, timeout);
  const seq = await page.evaluate(
    ([g, ms]) => window.__budgetFinished?.(g, ms) ?? null,
    /** @type {[number, number]} */ ([gen, MOVE_WATCHDOG]),
  );
  if (seq === null) throw new Refusal('motion: never finished');
};

/**
 * Taps a target's dot; resolves with the generation its selection showed. Another concept, or none, is a harness miss.
 *
 * @param {Page} page @param {CDPSession} cdp @param {Point} at @param {string} target
 * @returns {Promise<number>}
 */
const selectAt = async (page, cdp, at, target) => {
  await page.evaluate(() => {
    window.budget.clearSelection();
  });
  await tap(cdp, at);
  const picked = await page.evaluate((ms) => window.budget.selected(ms), TRIAL_TIMEOUT);
  if (picked === null || picked.id !== target)
    throw new Refusal(`miss: tap selected ${String(picked?.id)} for ${target}`);
  return picked.gen;
};

const opened = async (
  /** @type {Page} */ page,
  /** @type {CDPSession} */ cdp,
  /** @type {Viewport} */ vp,
  timeout = TRIAL_TIMEOUT,
) => {
  await tap(cdp, await buttonPoint(page));
  const gen = await page.evaluate(() => window.budget.opened());
  await drawn(page, gen, timeout);
  await viewportCheck(page, vp);
  await premisesHold(page);
  await armLoaded(page);
  // Every control reads off as a page opens (BM5); a control run sets its own only after this.
  const on = await page.evaluate(() => ({
    ...window.budget.controls(),
    drawBusy: /** @type {Window & { __budgetDrawBusy: number }} */ (/** @type {unknown} */ (window))
      .__budgetDrawBusy,
    drawBusyOnce: window.__budgetDrawBusyOnce,
    drawBusySkip: window.__budgetDrawBusySkip,
  }));
  if (Object.values(on).some((v) => v !== 0))
    throw new Refusal(`content: a control is on as the page opens (${JSON.stringify(on)})`);
  return gen;
};

/** P3: the mapped release lies within 0.5 ms of a TOUCH_RELEASED EventLatency begin. */
const clockCheck = (
  /** @type {TraceEvent[]} */ events,
  /** @type {number} */ offset,
  /** @type {number} */ release,
) => {
  const mapped = offset + release * 1000;
  const nearest = Math.min(
    ...eventLatencies(events, 'TOUCH_RELEASED').map((e) => Math.abs(e.begin - mapped)),
  );
  if (!(nearest <= 500))
    throw new Refusal(`clock: release ${(nearest / 1000).toFixed(3)} ms off its EventLatency`);
};

/**
 * B2's independent clock check (P3, scientist-2 r5 E5): each leg's first and last effective input
 * (µs, mapped) lies within 0.5 ms of a generated touch slice's begin — a move, or a press or
 * release where that input changed the camera.
 *
 * @param {TraceEvent[]} events
 * @param {{ first: number | null, last: number | null }[]} effective
 */
const inputClockCheck = (events, effective) => {
  const begins = ['TOUCH_MOVED', 'TOUCH_PRESSED', 'TOUCH_RELEASED'].flatMap((type) =>
    eventLatencies(events, type).map((e) => e.begin),
  );
  for (const [i, leg] of effective.entries())
    for (const t of [leg.first, leg.last]) {
      if (t === null) continue;
      const nearest = Math.min(...begins.map((b) => Math.abs(b - t)));
      if (!(nearest <= 500))
        throw new Refusal(
          `clock: leg ${String(i)} input ${(nearest / 1000).toFixed(3)} ms off its EventLatency`,
        );
    }
};

/** A trace refusal becomes a trial refusal. @template T @param {() => T} fn @returns {T} */
const refusing = (fn) => {
  try {
    return fn();
  } catch (cause) {
    if (cause instanceof TraceError) throw new Refusal(`trace: ${cause.message}`);
    if (cause instanceof MoveError) throw new Refusal(cause.message);
    throw cause;
  }
};

// ---------------------------------------------------------------- trials

/** Asset counts read from disk: what the page's scene must hold (B1). */
const counts = () => {
  const network = /** @type {{ concepts: unknown[], lines: unknown[], loops: unknown[] }} */ (
    readJson(join(ROOT, 'kb/generated/graph/clinical-network.json'))
  );
  return {
    concepts: network.concepts.length,
    lines: network.lines.length,
    loops: network.loops.length,
  };
};

/** B1: one cold activation in a fresh context. @param {Browser} browser @param {Viewport} vp */
const b1Trial = async (browser, vp) => {
  const { context, page, cdp } = await newPage(browser, vp, { cold: true });
  try {
    let gen = 0;
    const at = await buttonPoint(page);
    const events = await traced(cdp, page, async () => {
      await sleep(100);
      await tap(cdp, at);
      gen = await page.evaluate(() => window.budget.opened());
      await drawn(page, gen);
      await sleep(500);
    });
    await viewportCheck(page, vp);
    await premisesHold(page);
    await armLoaded(page);
    await visibleThroughout(page);
    const starts = await page.evaluate(() => window.budget.starts());
    const early = (await page.evaluate(() => window.budget.resources())).filter(
      (r) =>
        r.startTime < starts.click &&
        /clinical-network|arm-|scene-|focus-|geometry-|\.woff2/u.test(r.name),
    );
    if (early.length > 0)
      throw new Refusal(
        `content: requested before activation: ${early.map((r) => r.name).join(', ')}`,
      );
    const info = await page.evaluate(() => window.budget.info());
    const expected = counts();
    if (JSON.stringify(info.counts) !== JSON.stringify(expected))
      throw new Refusal(
        `content: scene ${JSON.stringify(info.counts)} ≠ assets ${JSON.stringify(expected)}`,
      );
    const check = await page.evaluate((g) => window.budget.drawnAt(g), gen);
    if (check === null || !check.drawn || !check.framed)
      throw new Refusal(`content: full view not drawn at its fit (${JSON.stringify(check)})`);
    const { offset } = mapClock(events);
    return refusing(() => {
      clockCheck(events, offset, starts.buttonUp);
      const end = firstPresented(presentedDraws(events), gen).presented;
      return (end - (offset + starts.click * 1000)) / 1000;
    });
  } finally {
    await context.close();
  }
};

/**
 * Pan legs (Input): ±80 px through the centre at 40 px/s, then back.
 *
 * @param {Point} c
 * @param {boolean} vertical
 * @returns {Leg[]}
 */
const panLegs = (c, vertical) =>
  [1, -1].map((sign) => ({
    kind: 'pan',
    params: vertical
      ? { x: c.x, y: c.y + 80 * sign, xDistance: 0, yDistance: 160 * sign }
      : { x: c.x + 80 * sign, y: c.y, xDistance: 160 * sign, yDistance: 0 },
  }));
/**
 * Pinch legs (Input): 6 out, 6 in, one gesture each.
 *
 * @param {Point} c
 * @param {Schedule} schedule
 * @returns {Leg[]}
 */
const pinchLegs = (c, schedule) =>
  [
    ...Array.from({ length: 6 }, () => schedule.out),
    ...Array.from({ length: 6 }, () => schedule.in),
  ].map((scale) => ({ kind: 'pinch', scale, centre: c, speed: schedule.speed }));

/**
 * One leg through the harness's own touch stream (c2i G3): `Input.dispatchTouchEvent` steps at twice the nominal display
 * rate on an absolute grid, every ack awaited after the release. Chrome's `synthesize*Gesture` skips ticks whenever its
 * timer wakes over 4.17 ms late (c2i Gap). Returns the stream's own lag record, kept beside the cameras, never graded.
 *
 * @param {CDPSession} cdp
 * @param {Leg} leg
 */
const runLeg = (cdp, leg) =>
  play(legPlan(leg, PERIOD.nominal), {
    send: (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints }),
    now: () => performance.now(),
    wait: sleep,
    step: stepOf(PERIOD.nominal),
  });

/**
 * The pointer releases the page has seen so far: `pointerup` and `pointercancel` apart (c2i G10).
 *
 * @param {Page} page
 * @returns {Promise<{ up: number, cancel: number }>}
 */
const releasesOf = (page) =>
  page.evaluate(() => {
    const s = window.budget.starts();
    return { up: s.ups, cancel: s.cancels };
  });

/**
 * c2i G10 (`releaseFault`): the page has seen the leg's release before its end mark, else the leg is refused.
 *
 * @param {Page} page
 * @param {number} i
 * @param {Leg} leg
 * @param {{ up: number, cancel: number }} before the releases seen before the leg
 */
const released = async (page, i, leg, before) => {
  const t0 = performance.now();
  const fault = await releaseFault(
    (count, timeout) =>
      page.waitForFunction(
        (n) => window.budget.starts().ups + window.budget.starts().cancels >= n,
        count,
        {
          timeout,
          polling: 50,
        },
      ),
    i,
    leg,
    before.up + before.cancel,
  );
  if (fault !== null) throw new Refusal(`input: ${fault}`);
  return performance.now() - t0;
};

/**
 * c2i G10: an unmeasured leg — a warm-up, a calibration pinch, the pilot's zoom-in, a cadence pan — sent, then awaited until
 * the page has seen its release, as Chrome's gesture command kept each gesture in step with the page: the stream's acks
 * return while a slow renderer still works through its queued input (0.3–3.7 s on the Cytoscape adapter at 4× CPU), so a
 * following tap, reshow or camera read would land mid-gesture.
 *
 * @param {Page} page
 * @param {CDPSession} cdp
 * @param {Leg} leg
 * @param {number} i
 */
const settledLeg = async (page, cdp, leg, i) => {
  const before = await releasesOf(page);
  const sent = await runLeg(cdp, leg);
  await released(page, i, leg, before);
  return sent;
};

/** c2i G9: the B2 runs this process made, each run's dither stream seeded `SEED` + its own index. */
let b2Runs = 0;

/**
 * A leg's zoom transitions (scientist-2 r5 E2): the steps between the zooms its state-changing
 * draws showed, from its start to its end. An unchanged zoom is no transition — an identical or
 * pan-only redraw at the starting bound consumes no range. A pinch leg needs at least one
 * transition, every one in its own direction and ending strictly inside both limits; a pan leg
 * none.
 *
 * @param {number} i
 * @param {string} scenario
 * @param {Camera} before
 * @param {Camera} after
 * @param {number[]} zooms
 */
const zoomTransitions = (i, scenario, before, after, zooms) => {
  const seen = [before.zoom, ...zooms, after.zoom];
  const steps = seen.flatMap((to, k) => {
    const from = seen[k - 1];
    return from === undefined || Math.abs(to - from) <= ZOOM_STEP * from ? [] : [{ from, to }];
  });
  if (scenario !== 'zoom') {
    if (steps.length > 0) throw new Refusal(`input: leg ${String(i)} zoom changed in a pan`);
    return;
  }
  if (steps.length === 0) throw new Refusal(`input: leg ${String(i)} no zoom response`);
  const outward = i < 6;
  if (steps.some(({ from, to }) => (outward ? to < from : to > from)))
    throw new Refusal(`input: leg ${String(i)} zoom not monotonic`);
  const clamped = steps.find(({ to }) => to >= after.maxZoom || to <= after.minZoom);
  if (clamped !== undefined)
    throw new Refusal(
      `input: leg ${String(i)} touched a zoom clamp (zoom ${String(clamped.to)}, limits ` +
        `${String(after.minZoom)}–${String(after.maxZoom)})`,
    );
};

/** A camera's zoom as a share of its log zoom range. @param {Camera} c */
const level = (c) => Math.log(c.zoom / c.minZoom) / Math.log(c.maxZoom / c.minZoom);

/**
 * One B2 run (also the pilot's zoom legs).
 *
 * @param {Browser} browser
 * @param {Viewport} vp
 * @param {string} scenario
 * @param {Schedule} schedule
 * @param {{ arm?: string, busy?: number, control?: Record<string, number>, period?: number }} [options]
 * @returns {Promise<GestureRun>}
 */
const b2Run = async (
  browser,
  vp,
  scenario,
  schedule,
  { arm = campaignArm, busy = 0, control = {}, period = PERIOD.nominal } = {},
) => {
  const { context, page, cdp } = await newPage(browser, vp, { arm });
  try {
    await opened(page, cdp, vp);
    const reshow = () =>
      page.evaluate(
        (s) =>
          s === 'focus' ? window.budget.showConcept('opioid-therapy') : window.budget.showFull(),
        scenario,
      );
    await finishedDraw(page, await reshow());
    const workload = await page.evaluate(() => window.budget.workload());
    const centre = await page.evaluate(() => window.budget.centre());
    const legs =
      scenario === 'zoom' ? pinchLegs(centre, schedule) : panLegs(centre, scenario === 'focus');
    for (let copy = 0; copy < 2; copy++) {
      for (const [i, leg] of legs.entries()) await settledLeg(page, cdp, leg, i);
      await finishedDraw(page, await reshow());
    }
    if (busy > 0)
      await page.evaluate((ms) => {
        /** @type {Window & { __budgetDrawBusy: number }} */ (
          /** @type {unknown} */ (window)
        ).__budgetDrawBusy = ms;
      }, busy);
    await page.evaluate((c) => window.budget.control(c), control);
    /** @type {{ before: Camera | null, after: Camera | null, sent: Sent, dither: number, release: { up: number, cancel: number, wait: number } }[]} */
    const cameras = [];
    const dither = ditherStream(SEED + b2Runs++);
    const events = await traced(cdp, page, async () => {
      await sleep(100);
      for (const [i, leg] of legs.entries()) {
        const ups = await releasesOf(page);
        // c2i G9: a seeded uniform start delay in [0, T), outside the leg's marks, so every arm meets one start-phase
        // distribution against the display by design.
        const startDelay = dither(period);
        await sleep(startDelay);
        const before = await page.evaluate((k) => window.budget.beginLeg(k), i);
        const sent = await runLeg(cdp, leg);
        const releaseWait = await released(page, i, leg, ups);
        await page.evaluate((k) => window.budget.endLeg(k), i);
        // Drain (scientist-2 r5 E4): the leg's last camera revision is drawn before the next leg
        // begins, so a slow frame never carries one leg's final update into the next.
        await page
          .waitForFunction((k) => window.budget.legDrained(k), i, {
            timeout: DRAIN_TIMEOUT,
            polling: 50,
          })
          .catch(() => {
            throw new Refusal(`input: leg ${String(i)} final update never drawn`);
          });
        // c2i G14: the camera after a leg is read once it drained — a deferred final update (the late-final control's,
        // 200 ms after the release) belongs to its leg and can land after the end mark once the stream returns at its
        // last ack; Chrome's slower gesture completion had hidden that race.
        const after = await page.evaluate(() => window.budget.camera());
        const now = await releasesOf(page);
        cameras.push({
          before,
          after,
          sent,
          dither: startDelay,
          release: { up: now.up - ups.up, cancel: now.cancel - ups.cancel, wait: releaseWait },
        });
        await sleep(6 * PERIOD.nominal);
      }
      await sleep(500);
    });
    const records = await page.evaluate(() => window.budget.closeLegs());
    const ownership = await page.evaluate(() => window.budget.ownership());
    await visibleThroughout(page);
    if (keepTraces) {
      const stamp = String(Date.now());
      writeFileSync(join(out, `trace-${scenario}-${arm}-${stamp}.json`), JSON.stringify(events));
      writeFileSync(
        join(out, `ownership-${scenario}-${arm}-${stamp}.json`),
        JSON.stringify({ ...ownership, records, cameras }),
      );
    }
    const drawMs = await page.evaluate(() =>
      /** @type {Window & { __budgetDrawMs: number[] }} */ (
        /** @type {unknown} */ (window)
      ).__budgetDrawMs.splice(0),
    );
    const applied = await page.evaluate(() =>
      /** @type {Window & { __budgetBusyApplied: [number, number, boolean][] }} */ (
        /** @type {unknown} */ (window)
      ).__budgetBusyApplied.splice(0),
    );
    // Every refusal from here keeps the run's page record (scientist-2 r5 E4).
    const detail = { cameras, records, ownership };
    try {
      for (const { leg, seq } of ownership.unobserved)
        throw new Refusal(
          `input: leg ${String(leg)} camera changed with no observed input (draw ${String(seq)})`,
        );
      for (const [i, { before, after }] of cameras.entries()) {
        if (before === null || after === null) throw new Refusal('input: no camera to read');
        if (JSON.stringify(before) === JSON.stringify(after))
          throw new Refusal('input: no camera change');
        zoomTransitions(i, scenario, before, after, records[i]?.zooms ?? []);
      }
      // The zoom legs cover the calibrated unclamped range: past 70 % of the log range out, under
      // 30 % back.
      const peak = cameras[5]?.after;
      const end = cameras[11]?.after;
      if (scenario === 'zoom' && peak && end && (level(peak) < 0.7 || level(end) > 0.3))
        throw new Refusal(
          `input: zoom range not reached (out ${level(peak).toFixed(2)}, in ${level(end).toFixed(2)} of the log range)`,
        );
      const clock = mapClock(events);
      const effective = records.map((r) => ({
        first: r.first === null ? null : clock.offset + r.first * 1000,
        last: r.last === null ? null : clock.offset + r.last * 1000,
      }));
      // The map's independent check (E5): each leg's first and last effective input, mapped, lies
      // within 0.5 ms of a generated touch slice's begin.
      refusing(() => inputClockCheck(events, effective));
      const windows = refusing(() =>
        gestureWindows(events, legs.length, {
          owners: new Map(ownership.owners.map(([seq, owner]) => [seq, owner])),
          period,
          effective,
        }),
      );
      // Control witnesses (scientist-2 r5 E5b, b2r R3): each state-changing draw's presentation (ms, the windows'
      // clock), and per leg whether its last camera revision presented (an unconfirmed final reads null, b2r R2).
      const presentedOf = new Map(
        refusing(() => presentedDraws(events)).map((d) => [d.seq, d.presented]),
      );
      /** @type {[number, number | null][]} */
      const shown = ownership.owners.map(([seq]) => {
        const at = presentedOf.get(seq) ?? null;
        return [seq, at === null ? null : at / 1000];
      });
      const finals = finalsShown(
        { owners: ownership.owners, shown, applied, late: ownership.late },
        ownership.revisionLegs,
        legs.length,
      );
      return {
        windows,
        drawMs,
        levels: cameras.map(({ after }) => (after === null ? null : level(after))),
        ends: cameras.map(({ after }) => after),
        workload,
        witness: { late: ownership.late, applied, owners: ownership.owners, shown, finals },
        sent: cameras.map(({ sent }) => sent),
        dither: cameras.map(({ dither }) => dither),
      };
    } catch (cause) {
      if (cause instanceof Refusal) cause.detail ??= detail;
      throw cause;
    }
  } finally {
    await context.close();
  }
};

/**
 * A B2 control's witnesses over its valid runs: each must show the planted span or update where
 * the control says, its gap among the run's graded intervals; a run without them fired nothing (exit 3).
 *
 * @param {string} name
 * @param {{ value: GestureRun | Refused }[]} units
 * @param {Readings[]} graded each unit's readings (`runsOf`), aligned with `units`
 * @param {(run: GestureRun, readings: Readings) => string[]} faultsOf
 */
const witnessed = (name, units, graded, faultsOf) => {
  const faults = units.flatMap((u, k) => {
    const readings = graded[k];
    if (isRefused(u.value) || readings === undefined || readings.legs.length === 0) return [];
    return faultsOf(u.value, readings).map((f) => `run ${String(k)} ${f}`);
  });
  if (faults.length === 0) return;
  controlFailed = true;
  log(`CONTROL DID NOT FIRE: ${name} — witness: ${faults.slice(0, 3).join('; ')}`);
};

/**
 * Grades one run's windows (input, B2) → its readings (`cadence.mjs` `runReadings`): intervals leg by leg, each frozen
 * leg's span apart, every leg's delays (D5). `EventLatency` agreement is a recorded diagnostic, never a refusal
 * (scientist-2 r5 E4).
 *
 * @param {GestureRun} run
 * @param {Locked[]} expected each window's locked generator record (calibration)
 * @param {number} period
 * @returns {Readings}
 */
const intervalsOf = (run, expected, period) => {
  if (run.windows.length !== expected.length)
    throw new Refusal(
      `input: ${String(run.windows.length)} gesture windows for ${String(expected.length)}`,
    );
  for (const [i, w] of run.windows.entries()) {
    const fault = legFault(w, /** @type {Locked} */ (expected[i]), period, i);
    if (fault !== null) throw new Refusal(`input: ${fault}`);
    if (w.freeze === null && (w.recognition === null || w.final === null))
      throw new Refusal(`input: leg ${String(i)} recorded no effective input`);
  }
  return runReadings(run.windows, run.witness.finals);
};

/** Each window's locked generator record. @param {string} scenario @param {Schedule} s */
const expectedInput = (scenario, s) =>
  scenario === 'zoom'
    ? [
        ...Array.from({ length: 6 }, () => s.lock.pinchOut),
        ...Array.from({ length: 6 }, () => s.lock.pinchIn),
      ]
    : [s.lock.pan, s.lock.pan];

/** The shipped scene as the harness reads it from disk, once a move trial needs it. */
const moveScene = (() => {
  /** @type {ReturnType<typeof loadAssets> | undefined} */
  let held;
  return () => (held ??= loadAssets(ROOT));
})();
/** @param {Viewport} vp */
const canvasOf = (vp) => ({ width: VIEWPORTS[vp].canvas.w, height: VIEWPORTS[vp].canvas.h });
/** The light theme's own colours, which every timed and filmed page draws in. */
const movePaint = (() => {
  /** @type {import('./layout-budget/move-gold.mjs').Paint | undefined} */
  let held;
  return () => {
    if (held !== undefined) return held;
    const { network } = moveScene();
    const gold = themeGold('light');
    const classes = new Map(network.classes.map((c) => [c.id, c.filled]));
    const classOf = new Map(network.concepts.map((c) => [c.id, c.class]));
    held = {
      edge: gold('--graph-edge'),
      ground: gold('--surface-sunken'),
      fill: (id) => {
        const cls = classOf.get(id) ?? null;
        return gold(
          cls !== null && classes.get(cls) === true ? `--concept-${cls}` : '--concept-other',
        );
      },
    };
    return held;
  };
})();
/** The full view's fit and places, per viewport. @param {Viewport} vp */
const fullModel = (vp) => viewModel(moveScene(), { kind: 'full' }, canvasOf(vp));

/** b3s S6: each trace set's commanded view, by viewport: every trial of a cell must show the same one. @type {Map<string, string>} */
const traceViews = new Map();
/** b3s S4 + S6: what shows a cell's motion at a progress — any of its concepts, and S6's fixed anchor alone — one pair per view and camera before. @type {Map<string, { subjectAt: ReturnType<typeof seenMoving>, anchorAt: ReturnType<typeof seenMoving> } | null>} */
const motionReaders = new Map();

/**
 * Where a trial's focus view puts its concepts, read off the scene and the view the page commanded, and the concept that
 * shows its motion at a progress (`seenMoving`): B3's target alone, any member of B4's set, and beside them `anchorAt` = the
 * farthest of them alone; both null where none can stand for the trial.
 *
 * @param {Viewport} vp @param {string} key the cell @param {string | null} target
 * @param {NonNullable<ReturnType<typeof window.budget.view>>} commanded @param {{ zoom: number, pan: Point }} from the camera before
 */
const moveOf = (vp, key, target, commanded, from) => {
  if (commanded.kind !== 'focus') throw new Refusal('content: the page commanded no focus view');
  const view = createHash('sha256').update(JSON.stringify(commanded)).digest('hex');
  if (target === null) {
    const known = traceViews.get(`${String(vp)}/${key}`);
    if (known !== undefined && known !== view)
      throw new Refusal(`content: ${key} was laid out another way than before`);
    traceViews.set(`${String(vp)}/${key}`, view);
  }
  const canvas = canvasOf(vp);
  const { dpr } = VIEWPORTS[vp];
  const focus = viewModel(moveScene(), commanded, canvas);
  const full = { ...fullModel(vp), camera: from };
  const cell = JSON.stringify([vp, target, view, from]);
  if (!motionReaders.has(cell)) {
    const shown = travellers(
      placesOf(full.nodes, from),
      placesOf(focus.nodes, focus.camera),
      canvas,
      dpr,
    ).filter((t) => target === null || t.id === target);
    motionReaders.set(
      cell,
      shown.length === 0
        ? null
        : (() => {
            const move = {
              scene: moveScene(),
              full,
              focus,
              subject: commanded.subject,
              dpr,
              paint: movePaint(),
            };
            const size = {
              width: Math.round(canvas.width * dpr),
              height: Math.round(canvas.height * dpr),
            };
            return {
              subjectAt: seenMoving(move, size, shown),
              anchorAt: seenMoving(move, size, shown.slice(0, 1)),
            };
          })(),
    );
  }
  return { focus, ...(motionReaders.get(cell) ?? { subjectAt: null, anchorAt: null }) };
};

/**
 * One traced trial of the move into a focus view, both its ends read off it (b3s S4–S8). `act` makes the trial's one
 * causal input and resolves with the generation it showed.
 *
 * @param {Page} page
 * @param {CDPSession} cdp
 * @param {Viewport} vp
 * @param {{ key: string, target: string | null, act: () => Promise<number>, inputs: number, shows?: number, clock?: Clock,
 *   startOf: (events: TraceEvent[], offset: number, release: number) => number, atFit?: boolean }} trial
 *   `key` = the cell's name; `target` = the tapped concept, null for a trace set; `inputs` and `shows` = the pointer events
 *   and views the trial makes, no other admitted; `clock` = a planted move's own; `startOf` = its start (µs, trace
 *   clock); `atFit` = it starts from the full view at its fit and ends on a camera the page reports (the pilot's does
 *   neither)
 * @returns {Promise<Ends>}
 */
const moveTrial = async (
  page,
  cdp,
  vp,
  { key, target, act, inputs, shows = 1, clock = CLOCK, startOf, atFit = true },
) => {
  const instant = !(/** @type {readonly string[]} */ (MOVING).includes(armOfPage.get(page) ?? ''));
  await motionPremise(page);
  const before = await page.evaluate(() => window.budget.trial(Infinity, Infinity));
  if (
    before.camera === null ||
    (atFit &&
      (before.kind !== 'full' ||
        before.drawn !== String(before.gen) ||
        cameraGap(before.camera, fullModel(vp).camera) > 1e-6))
  )
    throw new Refusal('content: the trial starts off the full view at its fit');
  let gen = 0;
  const events = await traced(cdp, page, async () => {
    await sleep(100);
    gen = await act();
    // One wait per trial, no poll beside its frames; a move that never ends is the reader's to name.
    await page.evaluate(
      ([g, ms]) => window.__budgetFinished?.(g, ms),
      /** @type {[number, number]} */ ([gen, MOVE_WATCHDOG]),
    );
    await sleep(MOVE_TAIL);
  });
  const after = await page.evaluate(
    ([show, draw]) => window.budget.trial(show, draw),
    /** @type {[number, number]} */ ([before.shown, before.draw]),
  );
  if (keepTraces) {
    const stem = join(
      out,
      `move-${key.replace(/[^\w-]+/gu, '_')}-${String(vp)}-${String(Date.now())}`,
    );
    writeFileSync(`${stem}.json`, JSON.stringify(events));
    writeFileSync(`${stem}-record.json`, JSON.stringify({ key, gen, before, after }));
  }
  await visibleThroughout(page);
  await motionPremise(page);
  if (!after.motions.some((r) => r.gen === gen))
    throw new Refusal(`content: generation ${String(gen)} never drawn`);
  const commanded = await page.evaluate(() => window.budget.view());
  if (commanded === null) throw new Refusal('content: the page commanded no view');
  const { subjectAt, anchorAt } = moveOf(vp, key, target, commanded, before.camera);
  const release = (await page.evaluate(() => window.budget.starts())).pointerups.at(-1) ?? NaN;
  const { offset } = mapClock(events);
  const ends = refusing(() => {
    const start = startOf(events, offset, release);
    const read = moveEnds({
      draws: presentedDraws(events),
      records: after.motions,
      shows: after.shows,
      gen,
      start,
      end: Math.max(...events.filter((e) => e.name === CLOCK_MAP[1]).map((e) => e.ts)),
      moved: subjectAt === null ? null : (p) => subjectAt(p) !== null,
      anchored: anchorAt === null ? null : (p) => anchorAt(p) !== null,
      expected: { shows: Array.from({ length: shows }, (_, k) => gen - shows + 1 + k), inputs },
      inputs: after.inputs - before.inputs,
      clock,
      instant,
    });
    /** @param {number | null} at @param {string} missing @returns {number | Refused} */
    const ms = (at, missing) => (at === null ? { refused: missing } : (at - start) / 1000);
    return {
      r: ms(read.onset, 'content: no member of the set shows its motion'),
      m: ms(read.finish, read.missing ?? 'content: no end frame'),
      first: (read.first - start) / 1000,
      still: read.still,
      anchor: read.anchored === null ? null : (read.anchored - start) / 1000,
    };
  });
  if (atFit) {
    const check = await page.evaluate((g) => window.budget.drawnAt(g), gen);
    if (check === null || !check.drawn || !check.framed)
      throw new Refusal(`content: ${key} not drawn at its frame (${JSON.stringify(check)})`);
  }
  return ends;
};

/** A tap's trial starts at its release, mapped and checked against its `EventLatency` (P3). @param {TraceEvent[]} events @param {number} offset @param {number} release */
const fromRelease = (events, offset, release) => {
  clockCheck(events, offset, release);
  return offset + release * 1000;
};
/** A trace's trial starts at its page's own mark. @param {TraceEvent[]} events */
const fromMark = (events) => {
  const start = events.find((e) => e.name === 'budget:start');
  if (start === undefined) throw new TraceError('no start mark');
  return start.ts;
};

/** The page's controls, or none; and on the `mover` arm its planted clock. @param {Page} page @param {Record<string, number>} control @param {MoverPlant | null} plant */
const setControls = async (page, control, plant) => {
  await page.evaluate((c) => window.budget.control(c), control);
  if (armOfPage.get(page) === 'mover')
    await page.evaluate((p) => window.budget.plantMove(p), plant);
};

/**
 * One warm instance measuring selections (B3) in a Latin-square order.
 *
 * @param {Browser} browser
 * @param {Viewport} vp
 * @param {number} row
 * @param {{ arm?: string, control?: Record<string, number>, plant?: keyof typeof MOVER_CLOCKS | null, motion?: 'reduce', targets?: readonly string[] }} [options]
 *   `control` and `plant` = a control's, on around each measured selection alone; `targets` = the measured ones
 * @returns {Promise<FocusResults>}
 */
const selectionInstance = async (
  browser,
  vp,
  row,
  { arm = campaignArm, control = {}, plant = null, motion, targets = TARGETS } = {},
) => {
  const { context, page, cdp } = await newPage(browser, vp, {
    arm,
    ...(motion === undefined ? {} : { motion }),
  });
  try {
    await opened(page, cdp, vp);
    /** @type {Point[]} */
    const points = [];
    for (const id of TARGETS)
      points.push(await page.evaluate((i) => window.budget.fitPoint(i), id));
    /** @param {number} i */
    const select = (i) =>
      selectAt(page, cdp, /** @type {Point} */ (points[i]), /** @type {string} */ (TARGETS[i]));
    const reset = async () =>
      finishedDraw(page, await page.evaluate(() => window.budget.showFull()));
    for (let w = 0; w < 3; w++) {
      await finishedDraw(page, await select(w % 3));
      await reset();
    }
    const off = Object.fromEntries(Object.keys(control).map((k) => [k, 0]));
    /** @type {FocusResults} */
    const results = {};
    for (const i of /** @type {number[]} */ (LATIN[row % 3])) {
      const item = /** @type {string} */ (TARGETS[i]);
      if (!targets.includes(item)) continue;
      await setControls(page, control, plant);
      try {
        results[item] = await moveTrial(page, cdp, vp, {
          key: item,
          target: item,
          act: () => select(i),
          inputs: 2,
          // The early paint shows the full view first: its planted extra view is the trial's own.
          shows: (control['earlyPaint'] ?? 0) > 0 ? 2 : 1,
          clock: plant === null ? CLOCK : MOVER_CLOCKS[plant],
          startOf: fromRelease,
        });
      } catch (cause) {
        if (!(cause instanceof Refusal)) throw cause;
        results[item] = refusal(cause);
      }
      await setControls(page, off, null);
      await reset();
    }
    return results;
  } finally {
    await context.close();
  }
};

/**
 * B4's stand-in trace sets, derived in Node from the assets (contract B4): the largest
 * recommendation document's rule-view union, the largest recommendation family's union, chronic
 * pain's and opioid therapy's views — each with its ids, its directed lines and a digest.
 *
 * @returns {Promise<TraceSet[]>}
 */
const traceSets = async () => {
  const { focusSets } = await import('../src/network/focus.ts');
  const network = /** @type {import('../src/network/asset.ts').NetworkAsset} */ (
    readJson(join(ROOT, 'kb/generated/graph/clinical-network.json'))
  );
  const sets = focusSets(network);
  /**
   * @param {(doc: string) => string | null} group
   * @param {string} prefix
   * @param {boolean} recommendationOnly a single recommendation document's union counts rule sets
   *   with a recommendation line; a family's takes every document of it, implementation notes and
   *   supporting text included (rec02's family: 103 concepts)
   */
  const largestUnion = (group, prefix, recommendationOnly) => {
    /** @type {Map<string, { ids: Set<string>, lines: Map<string, { id: string, source: string, target: string }> }>} */
    const unions = new Map();
    for (const set of sets) {
      if (!set.key.startsWith('rule:')) continue;
      if (recommendationOnly && !set.lines.some((l) => l.kind === 'recommendation')) continue;
      const name = group(set.key.split(':')[1] ?? '');
      if (name === null) continue;
      const union = unions.get(name) ?? { ids: new Set(), lines: new Map() };
      for (const id of set.ids) union.ids.add(id);
      for (const l of set.lines)
        union.lines.set(l.id, { id: l.id, source: l.source, target: l.target });
      unions.set(name, union);
    }
    const [name, union] =
      /** @type {[string, { ids: Set<string>, lines: Map<string, { id: string, source: string, target: string }> }]} */ (
        [...unions].sort((a, b) => b[1].ids.size - a[1].ids.size || (a[0] < b[0] ? -1 : 1))[0]
      );
    return {
      key: `${prefix}:${name}`,
      ids: [...union.ids].sort(),
      lines: [...union.lines.values()],
    };
  };
  /** @param {string} id */
  const ofConcept = (id) => {
    const set = sets.find((s) => s.key === `concept:${id}`);
    if (set === undefined) throw new Error(`no focus set for ${id}`);
    return {
      key: set.key,
      ids: [...set.ids],
      lines: set.lines.map((l) => ({ id: l.id, source: l.source, target: l.target })),
    };
  };
  return [
    largestUnion((doc) => doc, 'rule-union', true),
    ofConcept('chronic-pain'),
    ofConcept('opioid-therapy'),
    largestUnion((doc) => /^(.*-rec\d+)/u.exec(doc)?.[1] ?? null, 'family-union', false),
  ].map((s) => ({ ...s, digest: createHash('sha256').update(JSON.stringify(s)).digest('hex') }));
};

/**
 * B4, one trace layout: traced from the page's `budget:start` mark (no page clock) to its anchor's first motion and to
 * the finished view.
 *
 * @param {Page} page
 * @param {CDPSession} cdp
 * @param {Viewport} vp
 * @param {TraceSet} set
 * @param {Clock} [clock]
 */
const traceLayout = (page, cdp, vp, set, clock = CLOCK) =>
  moveTrial(page, cdp, vp, {
    key: set.key,
    target: null,
    act: () => page.evaluate((s) => window.budget.traceSettled(s), set),
    inputs: 0,
    clock,
    startOf: fromMark,
  });

/**
 * B4 cold: one fresh context, the graph, font and renderer warm, the focus module (Cytoscape +
 * fcose) not yet imported — the measured call imports it.
 *
 * @param {Browser} browser
 * @param {Viewport} vp
 * @param {TraceSet} set
 * @param {{ arm?: string, control?: Record<string, number>, plant?: keyof typeof MOVER_CLOCKS | null }} [options]
 * @returns {Promise<FocusResults>}
 */
const coldTrace = async (
  browser,
  vp,
  set,
  { arm = campaignArm, control = {}, plant = null } = {},
) => {
  const { context, page, cdp } = await newPage(browser, vp, { arm });
  try {
    await opened(page, cdp, vp);
    if (await page.evaluate(() => window.budget.focusLoaded()))
      throw new Refusal('content: the focus module loaded before the cold trace');
    await setControls(page, control, plant);
    return {
      [set.key]: await traceLayout(
        page,
        cdp,
        vp,
        set,
        plant === null ? CLOCK : MOVER_CLOCKS[plant],
      ),
    };
  } finally {
    await context.close();
  }
};

/**
 * B4 warm: one instance, 3 excluded trace layouts, then each set once in a rotated order. The page
 * keeps no layout result between calls, so every measured call lays its set out afresh.
 *
 * @param {Browser} browser
 * @param {Viewport} vp
 * @param {TraceSet[]} sets
 * @param {number} row
 * @returns {Promise<FocusResults>}
 */
const warmTraces = async (browser, vp, sets, row) => {
  const { context, page, cdp } = await newPage(browser, vp);
  try {
    await opened(page, cdp, vp);
    const reset = async () =>
      finishedDraw(page, await page.evaluate(() => window.budget.showFull()));
    for (let w = 0; w < 3; w++) {
      await finishedDraw(
        page,
        await page.evaluate(
          (s) => window.budget.traceSettled(s),
          /** @type {TraceSet} */ (sets[w % sets.length]),
        ),
      );
      await reset();
    }
    /** @type {FocusResults} */
    const results = {};
    for (let k = 0; k < sets.length; k++) {
      const set = /** @type {TraceSet} */ (sets[(row + k) % sets.length]);
      try {
        results[set.key] = await traceLayout(page, cdp, vp, set);
      } catch (cause) {
        if (!(cause instanceof Refusal)) throw cause;
        results[set.key] = refusal(cause);
      }
      await reset();
    }
    return results;
  } finally {
    await context.close();
  }
};

/**
 * The pilot's selection (scientist-2 r3 M6, r4 D10), the same untimed setup in both arms: at the
 * fit, opioid therapy's dot lies 2–4 px from three others and the Cytoscape adapter takes the
 * topmost node, so the page pinches out 6 times about the dot's point (a pinch keeps the model
 * point under its fingers) and taps it once unmeasured; then the full view is re-shown and drawn,
 * the same 6 pinches repeated and settled, and only then the traced tap — never a tap on an
 * already-focused view. Its starting camera is that pre-zoomed one, never B3's full fit.
 *
 * @param {Browser} browser
 * @param {Viewport} vp
 * @param {string} arm
 * @param {Schedule} schedule
 * @param {{ control?: Record<string, number> }} [options]
 */
const pilotSelection = async (browser, vp, arm, schedule, { control = {} } = {}) => {
  const target = 'opioid-therapy';
  const { context, page, cdp } = await newPage(browser, vp, { arm });
  try {
    await opened(page, cdp, vp);
    const fullWorkload = await page.evaluate(() => window.budget.workload());
    const at = await page.evaluate((i) => window.budget.fitPoint(i), target);
    const zoomIn = async () => {
      for (let k = 0; k < 6; k++)
        await settledLeg(
          page,
          cdp,
          { kind: 'pinch', scale: schedule.out, centre: at, speed: schedule.speed },
          k,
        );
      // Settled: the last pinch's frames drain before the tap (a 1.1 s Cytoscape draw included).
      await sleep(1500);
    };
    const select = () => selectAt(page, cdp, at, target);
    await zoomIn();
    await finishedDraw(page, await select());
    await finishedDraw(page, await page.evaluate(() => window.budget.showFull()));
    await zoomIn();
    const startCamera = await page.evaluate(() => window.budget.camera());
    await page.evaluate((c) => window.budget.control(c), control);
    const ends = await moveTrial(page, cdp, vp, {
      key: `pilot-${arm}`,
      target,
      act: select,
      inputs: 2,
      startOf: fromRelease,
      atFit: false,
    });
    const focusWorkload = await page.evaluate(() => window.budget.workload());
    return { ends, startCamera, fullWorkload, focusWorkload };
  } finally {
    await context.close();
  }
};

/**
 * BM6: tracing's own cost. Alternating pairs of the opioid-therapy selection at the fit, traced and
 * untraced, timed in the page alone (`pointerup` → the draw mark of the subject's first motion, b3s S12), then the same
 * for one pan leg's draw cadence. Each side runs one bracket and one settle (c2r T1, `overheadStep`);
 * `sham` and `plant` are T2's development diagnostics.
 *
 * @param {Browser} browser
 * @param {Viewport} vp
 * @param {number} pairs
 * @param {string} [arm]
 * @param {'real' | 'sham' | 'plant'} [mode]
 */
const overheadPairs = async (browser, vp, pairs, arm = campaignArm, mode = overheadMode) => {
  const target = 'opioid-therapy';
  const { context, page, cdp } = await newPage(browser, vp, { arm });
  try {
    await opened(page, cdp, vp);
    const at = await page.evaluate((i) => window.budget.fitPoint(i), target);
    const camera = await page.evaluate(() => window.budget.camera());
    if (camera === null) throw new Refusal('content: the page reports no camera');
    /** The tap's release to the first draw that shows its subject's motion (b3s S12), page ms, both sides alike. */
    const select = async () => {
      const { draw } = await page.evaluate(() => window.budget.trial(Infinity, Infinity));
      const gen = await selectAt(page, cdp, at, target);
      await finishedDraw(page, gen);
      const commanded = await page.evaluate(() => window.budget.view());
      if (commanded === null) throw new Refusal('content: the page commanded no view');
      const { subjectAt } = moveOf(vp, 'overhead', target, commanded, camera);
      const { motions } = await page.evaluate((d) => window.budget.trial(Infinity, d), draw);
      const first = motions.find(
        (r) => r.gen === gen && (subjectAt?.(r.motion?.p ?? 1) ?? null) !== null,
      );
      if (first === undefined) throw new Refusal('content: no motion onset');
      return page.evaluate(
        (name) =>
          (performance.getEntriesByName(name)[0]?.startTime ?? NaN) -
          (window.budget.starts().pointerups.at(-1) ?? NaN),
        `budget:draw:${String(first.seq)}:${String(gen)}`,
      );
    };
    const reset = async () =>
      finishedDraw(page, await page.evaluate(() => window.budget.showFull()));
    const centre = await page.evaluate(() => window.budget.centre());
    const [pan] = panLegs(centre, false);
    /** One pan leg's median draw-mark interval (page ms). */
    const cadence = async () => {
      const from = await page.evaluate(() => performance.now());
      await settledLeg(page, cdp, /** @type {Leg} */ (pan), 0);
      return page.evaluate((t) => {
        const marks = performance
          .getEntriesByType('mark')
          .filter(
            (m) => m.name.startsWith('budget:draw:') && !m.name.endsWith(':-1') && m.startTime >= t,
          )
          .map((m) => m.startTime);
        const gaps = marks
          .slice(1)
          .map((m, i) => m - /** @type {number} */ (marks[i]))
          .sort((a, b) => a - b);
        return gaps[Math.floor(gaps.length / 2)] ?? NaN;
      }, from);
    };
    for (let w = 0; w < 3; w++) {
      await select();
      await reset();
    }
    /** @type {{ selection: { traced: number[], untraced: number[] }, cadence: { traced: number[], untraced: number[] } }} */
    const result = {
      selection: { traced: [], untraced: [] },
      cadence: { traced: [], untraced: [] },
    };
    for (const [kind, measure, count] of /** @type {const} */ ([
      ['selection', select, pairs],
      ['cadence', cadence, Math.ceil(pairs / 2)],
    ]))
      for (let i = 0; i < count; i++)
        for (const side of i % 2 === 0
          ? /** @type {const} */ (['T', 'U'])
          : /** @type {const} */ (['U', 'T'])) {
          /** The busy spans applied before this measurement: the plant's witness reads the ones after. */
          let applied = 0;
          const { proxy, landed } = await overheadStep(side, mode, {
            trace: (body) => traced(cdp, page, body),
            bracket: (body) => clockBracket(page, body),
            measure,
            sleep,
            busy: async (ms) => {
              if (ms > 0)
                applied = await page.evaluate(
                  () =>
                    /** @type {Window & { __budgetBusyApplied: [number, number, boolean][] }} */ (
                      /** @type {unknown} */ (window)
                    ).__budgetBusyApplied.length,
                );
              await page.evaluate((v) => {
                /** @type {Window & { __budgetDrawBusy: number }} */ (
                  /** @type {unknown} */ (window)
                ).__budgetDrawBusy = v;
              }, ms);
            },
            landed: () =>
              page.evaluate(
                (from) =>
                  /** @type {Window & { __budgetBusyApplied: [number, number, boolean][] }} */ (
                    /** @type {unknown} */ (window)
                  ).__budgetBusyApplied
                    .slice(from)
                    .some(([, spun]) => spun >= 2.5),
                applied,
              ),
          });
          if (landed === false)
            throw new Refusal(`plant: never landed on the T side's ${kind} measurement`);
          result[kind][side === 'T' ? 'traced' : 'untraced'].push(proxy);
          await reset();
        }
    return result;
  } finally {
    await context.close();
  }
};

// ---------------------------------------------------------------- batches + admission

const deadline = () => Date.now() + waitMinutes * 60_000;
/** @type {BatchRecord[]} */
const batches = [];

/**
 * Display period T from an idle 4 px draw loop's presentations (E3).
 *
 * @param {Browser} browser
 * @param {Viewport} vp
 */
const periodOf = async (browser, vp) => {
  const { context, page, cdp } = await newPage(browser, vp);
  try {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const events = await traced(cdp, page, async () => {
      await page.evaluate(() => window.budget.idle(1000));
      await sleep(300);
    });
    /** @type {ReturnType<typeof presentedDraws>} */
    let draws;
    try {
      draws = presentedDraws(events);
    } catch (cause) {
      // c2r R9c: a refused read keeps its trace, so a recurrence can be read and classified.
      if (cause instanceof TraceError) {
        const kept = join(recordDir, `trace-period-${String(vp)}-${String(Date.now())}.json`);
        mkdirSync(recordDir, { recursive: true });
        writeFileSync(kept, JSON.stringify(events));
        log(`display period: ${cause.message} — trace kept at ${relative(ROOT, kept)}`);
      }
      throw cause;
    }
    const presented = draws.flatMap((d) => (d.presented === null ? [] : [d.presented / 1000]));
    const intervals = presented.slice(1).map((t, i) => t - /** @type {number} */ (presented[i]));
    return quantile(intervals, 0.5);
  } finally {
    await context.close();
  }
};

const launch = async () => {
  const { chromium } = await import('playwright');
  return chromium.launch({
    headless: false,
    executablePath: chrome.path,
    env: display,
    args: ['--window-position=40,40'],
  });
};

/**
 * @template T
 * @param {Promise<T>} promise
 * @param {number} ms
 * @param {string} what
 * @returns {Promise<T>}
 */
const withTimeout = (promise, ms, what) =>
  Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`timeout: ${what}`)), ms)),
  ]);

/** @param {{ pid: number, start: string }} p */
const processKey = (p) => `${String(p.pid)}:${p.start}`;
/**
 * Every descendant of this process in one table of the host's (c2m M9), by pid and start, so a pid reused after an exit
 * never reads as the same process; null when the table is unread.
 *
 * @returns {{ pid: number, start: string }[] | null}
 */
const descendants = () => {
  const table = host.table();
  return table === null ? null : descendantsOf(table, process.pid);
};
const SETTLE = { cap: 30_000, quiet: 2_000, poll: 100 };
/**
 * c2r R4's post-close settle: the browser's processes, read before its close, gone (a zombie counts gone, whatever
 * its parent now), then 2 s; past 30 s the batch reads `settle`. One table a poll; an unread table keeps every
 * process alive for that poll (c2m M9). A proxy for split D2's own-scope bound, never a causal claim.
 *
 * @param {{ pid: number, start: string }[]} tree
 */
const settle = async (tree) => {
  const t0 = performance.now();
  /** @param {{ pid: number, start: string }[]} list */
  const living = (list) => {
    const table = host.table();
    return list.filter((p) => livesIn(table, p));
  };
  let left = living(tree);
  while (left.length > 0 && performance.now() - t0 < SETTLE.cap) {
    await sleep(SETTLE.poll);
    left = living(left);
  }
  if (left.length === 0) await sleep(SETTLE.quiet);
  return {
    ms: Math.round(performance.now() - t0),
    processes: tree.length,
    left: left.length,
    quiet: left.length === 0,
  };
};

/**
 * A batch: admission before (the harness idle), one browser, `count` units with foreign load sampled throughout,
 * the GPU, the post-close settle and admission after. `code` types the outcome beside the display `status`
 * (c2r R7): `ok`, `host-before`, `host-after`, `gpu-before`, `gpu-after`, `refresh`, `settle`, `error`, and
 * without admission `untimed` or `skipped`; the first problem names the batch, and every return logs one status
 * line. A thrown launch, read or close error reads `error`; outside C2 it is thrown on after that line.
 *
 * @template T
 * @param {string} label
 * @param {Viewport} vp
 * @param {number} count
 * @param {(browser: Browser, period: number, i: number) => Promise<T>} unit
 * @param {{ untimed?: boolean, deadline?: number, c2?: boolean }} [options] `untimed` (K3 fidelity): nothing in the
 *   batch is a duration, so host admission is not asked; the GPU and refresh checks stay. `deadline` (epoch ms) ends
 *   the before-check's wait on an idle miss; `c2` keeps a thrown error as the batch's code
 * @returns {Promise<BatchRecord & { units: (T | Refused)[] }>}
 */
const batch = async (
  label,
  vp,
  count,
  unit,
  { untimed = false, deadline: until = deadline(), c2: inC2 = false } = {},
) => {
  const admit = !noAdmission && !untimed;
  /** @type {BatchRecord & { units: (T | Refused)[] }} */
  const record = {
    label,
    viewport: vp,
    count,
    code: 'ok',
    status: 'ok',
    before: null,
    after: null,
    gpu: null,
    period: null,
    contention: null,
    settle: null,
    units: [],
  };
  // k3st part 8: a stop during a fidelity unit leaves what the units before it read.
  if (untimed) writeRecord();
  batches.push(record);
  /** @param {BatchCode} code @param {string} status */
  const end = (code, status) => {
    if (record.code !== 'ok') return;
    record.code = code;
    record.status = status;
  };
  const line = () => {
    log(
      `${label}: ${record.status}, ${String(record.units.length)} units, T ${String(record.period?.toFixed(3))} ms`,
    );
    return record;
  };
  if (admit) {
    record.before = await awaitAdmission(until, log, () => admission({ host }), {
      hostOnly: inC2,
    });
    if (!record.before.admitted) {
      end('host-before', `inconclusive: host (${String(record.before.reason)})`);
      return line();
    }
  }
  const stop = host.contention();
  /** @type {Browser | null} */
  let browser = null;
  /** @type {{ error: unknown } | null} */
  let thrown = null;
  /** @type {{ pid: number, start: string }[] | null} */
  let tree = [];
  /** An inventory read the batch could not make (c2m M9): the batch reads `settle` by its name. */
  /** @type {string | null} */
  let inventory = null;
  /** The browser's processes: the descendants a table taken before the close adds to the pre-launch table. */
  /** @type {() => { pid: number, start: string }[] | null} */
  let captureTree = () => [];
  try {
    const before = descendants();
    if (before === null) {
      inventory = 'process inventory unread before launch';
      throw new Error(inventory);
    }
    const earlier = new Set(before.map(processKey));
    browser = await launch();
    const launched = /** @type {Browser} */ (browser);
    captureTree = () => {
      const after = descendants();
      return after === null ? null : after.filter((p) => !earlier.has(processKey(p)));
    };
    const gpu = await gpuOf(launched);
    record.gpu = gpu.record;
    if (gpu.problem !== null) end('gpu-before', `inconclusive: gpu (${gpu.problem})`);
    else {
      const period = await periodOf(browser, vp);
      if (!Number.isFinite(period) || Math.abs(period - PERIOD.nominal) > PERIOD.tolerance)
        end('refresh', `inconclusive: refresh (${period.toFixed(2)} ms)`);
      else {
        record.period = period;
        for (let i = 0; i < count; i++) {
          try {
            record.units.push(
              await withTimeout(
                unit(launched, period, i),
                untimed ? UNTIMED_TIMEOUT : UNIT_TIMEOUT,
                `${label} unit ${String(i)}`,
              ),
            );
          } catch (cause) {
            if (!(cause instanceof Refusal)) throw cause;
            record.units.push(refusal(cause));
            log(`${label}: refused — ${cause.message}`);
          }
        }
        // The GPU must still be the start's hardware path when the batch ends (scientist-2 r4 D1, c2m M1 b).
        const still = await gpuOf(launched);
        const changed = still.problem ?? gpuChange(gpu.record, still.record);
        if (changed !== null) end('gpu-after', `inconclusive: gpu after (${changed})`);
      }
    }
  } catch (cause) {
    if (inventory === null) {
      thrown = { error: cause };
      end('error', `error: ${cause instanceof Error ? cause.message : String(cause)}`);
    }
  } finally {
    if (browser !== null) {
      // Read before the close: a process that exits with it leaves no parent link to follow afterwards.
      tree = captureTree();
      try {
        await browser.close();
      } catch (cause) {
        thrown ??= { error: cause };
        end('error', `error: close: ${cause instanceof Error ? cause.message : String(cause)}`);
      }
    }
    record.contention = stop();
  }
  if (inventory === null && browser !== null && tree === null)
    inventory = 'process inventory unread before close';
  if (inventory === null && browser !== null && tree?.length === 0)
    inventory = 'no browser process found';
  if (inventory !== null) {
    record.settle = { ms: 0, processes: 0, left: 0, quiet: false };
    end('settle', `inconclusive: settle (${inventory})`);
  } else {
    record.settle = await settle(tree ?? []);
    if (!record.settle.quiet)
      end(
        'settle',
        `inconclusive: settle (${String(record.settle.left)} browser processes alive after ${String(record.settle.ms)} ms)`,
      );
  }
  if (thrown !== null) {
    line();
    if (!inC2) throw thrown.error;
    return record;
  }
  if (admit && record.code === 'ok') {
    record.after = await admission({ host });
    // The reason stays with the batch: foreign load and a throttled CPU read apart (D1).
    if (!record.after.admitted)
      end(
        'host-after',
        `inconclusive: host after (${String(record.after.reason)}; ${host.pressureText(record.after.telemetry)})`,
      );
  }
  if (record.code === 'ok' && untimed) record.code = 'untimed';
  else if (record.code === 'ok' && noAdmission) {
    record.code = 'skipped';
    record.status = 'inconclusive: host (admission skipped)';
  }
  return line();
};

/**
 * Runs `total` units in batches of ≤ 10; returns the units of admitted batches with their batch.
 *
 * @template T
 * @param {string} label
 * @param {Viewport} vp
 * @param {number} total
 * @param {(browser: Browser, period: number, i: number) => Promise<T>} unit
 * @returns {Promise<{ value: T | Refused, period: number, batch: string }[]>}
 */
const batched = async (label, vp, total, unit) => {
  /** @type {{ value: T | Refused, period: number, batch: string }[]} */
  const kept = [];
  for (let done = 0; done < total; done += 10) {
    const name = `${label} ${String(done + 1)}–${String(Math.min(total, done + 10))}`;
    const b = await batch(name, vp, Math.min(10, total - done), (browser, period, i) =>
      unit(browser, period, done + i),
    );
    // An unadmitted development batch keeps its units; every claim it feeds reads inconclusive.
    const usable = b.status === 'ok' || (noAdmission && b.status.startsWith('inconclusive: host'));
    if (usable && b.period !== null)
      for (const u of b.units) kept.push({ value: u, period: b.period, batch: name });
  }
  return kept;
};

// ---------------------------------------------------------------- claims

/**
 * Declared, never measured (user ruling, g4i W4; scientist-5 G5/G6: Chromium publishes each canvas
 * on its own): a timed frame where both layers drew in one callback presents them together.
 */
const ASSUMPTION = "assumes one callback's two canvas updates co-present (g4i W4)";
/** @type {Claim[]} */
const claims = [];
/** g4d K3's fidelity results, per arm (untimed). @type {unknown[]} */
const fidelityRecord = [];
/** @param {string} name @param {ClaimInput} claim @param {boolean} [untimed] a K3 fidelity claim: no duration in it, so admission never reads on it */
const recordClaim = (name, claim, untimed = false) => {
  // `computed` = the grader's verdict; `verdict` = what the run may claim (unadmitted, or diagnostic → inconclusive).
  const decides = claim.verdict !== 'pilot' && claim.verdict !== 'measured';
  const barred = noAdmission && !untimed && decides ? 'host unadmitted' : null;
  const diagnostic =
    typeof claim['diagnostic'] === 'string' && decides ? claim['diagnostic'] : null;
  const verdict = barred === null && diagnostic === null ? claim.verdict : 'inconclusive';
  claims.push({ ...claim, name, computed: claim.verdict, verdict });
  log(
    `${name}: ${verdict}${verdict === claim.verdict && diagnostic === null ? '' : ` (computed ${claim.verdict}, ${[barred, diagnostic === null ? null : `diagnostic: ${diagnostic}`].filter((x) => x !== null).join('; ')})`} — ${claim.summary}${claim.control === true ? '' : `; ${ASSUMPTION}`}`,
  );
};

/** @param {number | null} x */
const ms = (x) => (x === null ? '∞' : x.toFixed(1));

/**
 * A latency claim: p95 (and p50 where its limits hold one), one-sided 95 % bounds per clause.
 *
 * @param {string} name
 * @param {number[]} sample
 * @param {number} planned
 * @param {{ p95: number, p50?: number }} limits
 * @param {Record<string, unknown>} [extra]
 */
const latencyClaim = (name, sample, planned, limits, extra = {}) => {
  if (sample.length === 0) {
    recordClaim(name, {
      verdict: 'inconclusive',
      summary: 'no valid sample',
      n: 0,
      planned,
      ...extra,
    });
    return;
  }
  const p95 = quantileClaim(sample, 0.95, limits.p95);
  const p50 = limits.p50 === undefined ? null : quantileClaim(sample, 0.5, limits.p50);
  const verdict = nVerdict(
    sample.length,
    planned,
    combine([p95.verdict, ...(p50 === null ? [] : [p50.verdict])]),
  );
  recordClaim(name, {
    verdict,
    n: sample.length,
    planned,
    p95,
    p50,
    max: Math.max(...sample),
    sample,
    summary:
      `n ${String(sample.length)}/${String(planned)}, p95 ${p95.estimate.toFixed(1)} ms [${ms(p95.lower)}, ${ms(p95.upper)}] ≤ ${String(limits.p95)}` +
      (p50 === null
        ? ''
        : `, p50 ${p50.estimate.toFixed(1)} ms [${ms(p50.lower)}, ${ms(p50.upper)}] ≤ ${String(limits.p50)}`),
    ...extra,
  });
};

/**
 * B2's claim (`cadence.mjs` `cadenceGrade`): frame gaps and missed frames decide it, the delays reported beside it.
 *
 * @param {string} name
 * @param {Readings[]} runs
 * @param {number} period
 * @param {number} planned
 * @param {Record<string, unknown>} [extra]
 */
const cadenceClaim = (name, runs, period, planned, extra = {}) => {
  recordClaim(name, { ...cadenceGrade(runs, period, planned, SEED), ...extra });
};

/** @param {{ value: unknown }[]} units */
const numbers = (units) => units.flatMap((u) => (typeof u.value === 'number' ? [u.value] : []));
/** The trials of one target or set that hold ends (b3s S7: one missing its end frame keeps its first motion). @param {{ value: FocusResults | Refused }[]} units @param {string} item @returns {Ends[]} */
const endsOf = (units, item) =>
  units.flatMap((u) => {
    if (isRefused(u.value)) return [];
    const v = u.value[item];
    return v === undefined || isRefused(v) ? [] : [v];
  });
/** One end's sample. @param {readonly Ends[]} ends @param {'r' | 'm'} end */
const sampleOf = (ends, end) => ends.flatMap((e) => (typeof e[end] === 'number' ? [e[end]] : []));
/** @param {{ value: unknown }[]} units */
const refusedOf = (units) =>
  units.flatMap((u) => {
    if (isRefused(u.value)) return [u.value.refused];
    if (typeof u.value === 'object' && u.value !== null)
      return Object.values(/** @type {Record<string, unknown>} */ (u.value)).flatMap((v) =>
        isRefused(v)
          ? [v.refused]
          : typeof v === 'object' && v !== null
            ? Object.values(v).flatMap((end) => (isRefused(end) ? [end.refused] : []))
            : [],
      );
    return [];
  });
/**
 * b3s S4–S7: one target's or set's two claims, each by its own bounds, the paired difference reported beside them.
 *
 * @param {'B3' | 'B4'} budget @param {string} cell @param {readonly Ends[]} ends @param {number} planned
 * @param {Record<string, unknown>} [extra]
 */
const moveClaims = (budget, cell, ends, planned, extra = {}) => {
  const gaps = ends.flatMap((e) =>
    typeof e.r === 'number' && typeof e.m === 'number' ? [e.m - e.r] : [],
  );
  const gap = gaps.length === 0 ? null : quantile(gaps, 0.5);
  for (const end of /** @type {const} */ (['r', 'm']))
    latencyClaim(
      `${budget}${end} ${cell}`,
      sampleOf(ends, end),
      planned,
      MOVE_LIMITS[/** @type {keyof typeof MOVE_LIMITS} */ (`${budget}${end}`)],
      { ...extra, gap, pairs: ends },
    );
  if (gap !== null)
    log(
      `${budget} ${cell}: finished move − first motion, median ${gap.toFixed(1)} ms over ${String(gaps.length)} pairs`,
    );
  const anchors = ends.flatMap((e) => (typeof e.anchor === 'number' ? [e.anchor] : []));
  if (budget === 'B4' && anchors.length > 0)
    log(
      `B4 ${cell}: S6's fixed anchor shows its motion at a median ${(quantile(anchors, 0.5) ?? NaN).toFixed(1)} ms over ${String(anchors.length)} trials (measured)`,
    );
};
/** A refused run's readings: nothing to grade. @type {Readings} */
const NO_READINGS = { intervals: [], byLeg: [], frozen: [], legs: [] };
/**
 * Every run graded (a refused leg refuses its run, never dropped alone).
 *
 * @param {{ value: GestureRun | Refused, period: number }[]} units
 * @param {Locked[]} expected
 */
const runsOf = (units, expected) =>
  units.map((u) => {
    if (isRefused(u.value)) return NO_READINGS;
    try {
      return intervalsOf(u.value, expected, u.period);
    } catch (cause) {
      if (!(cause instanceof Refusal)) throw cause;
      log(`run refused — ${cause.message}`);
      return NO_READINGS;
    }
  });

// ---------------------------------------------------------------- campaign

/**
 * The pinch schedule: requested scale → achieved zoom ratio, read off `camera()` (Input), and the
 * generator lock of one traced pan leg and one pinch each way.
 *
 * @param {Viewport} vp
 * @param {Browser} browser the lock's batch's own
 * @param {number} period the batch's verified T (c2i G11): the lock reads the period every later leg is graded against
 * @returns {Promise<Schedule | null>} null when the lock fails the generator floor
 */
const lockSchedule = async (vp, browser, period) => {
  const { context, page, cdp } = await newPage(browser, vp);
  await opened(page, cdp, vp);
  const centre = await page.evaluate(() => window.budget.centre());
  const speed = 200;
  const camera = async () => {
    const c = await page.evaluate(() => window.budget.camera());
    if (c === null) throw new Error('the pinch schedule needs a camera');
    return c;
  };
  /** @param {number} scale */
  const ratio = async (scale) => {
    const a = await camera();
    await settledLeg(page, cdp, { kind: 'pinch', scale, centre, speed }, 0);
    await sleep(200);
    return (await camera()).zoom / a.zoom;
  };
  const cOut = Math.log(await ratio(2)) / Math.log(2);
  // c2i G11: the inward gain from an interior start (fit → 2× → 4× → 0.5×): a pinch in from 2× fit lands on the fit
  // clamp, which caps its ratio and reads the gain short.
  await ratio(2);
  const cIn = Math.log(await ratio(0.5)) / Math.log(0.5);
  const { minZoom, maxZoom } = await camera();
  const range = Math.log(maxZoom / minZoom);
  // Out: 6 pinches to 0.85 of the log range from fit; in: 6 back to 1.1 × fit.
  const out = Math.exp((0.85 * range) / 6 / cOut);
  const inward = Math.exp(-(0.85 * range - Math.log(1.1)) / 6 / cIn);
  await drawn(page, await page.evaluate(() => window.budget.showFull()));
  /** @type {Leg[]} */
  const probes = [
    ...panLegs(centre, false).slice(0, 1),
    { kind: 'pinch', scale: out, centre, speed },
    { kind: 'pinch', scale: inward, centre, speed },
  ];
  const events = await traced(cdp, page, async () => {
    for (const [i, leg] of probes.entries()) {
      const ups = await releasesOf(page);
      await page.evaluate((k) => window.budget.beginLeg(k), i);
      await runLeg(cdp, leg);
      await released(page, i, leg, ups);
      await page.evaluate((k) => window.budget.endLeg(k), i);
      await sleep(100);
    }
  });
  await page.evaluate(() => window.budget.closeLegs());
  const windows = refusing(() =>
    gestureWindows(events, probes.length, { owners: new Map(), period }),
  );
  await context.close();
  /** @type {Locked[]} */
  const [pan, pinchOut, pinchIn] = windows.map(({ moves, ticks, span, rate, maxGap }) => ({
    moves,
    ticks,
    span,
    rate,
    maxGap,
  }));
  if (pan === undefined || pinchOut === undefined || pinchIn === undefined)
    throw new Error('the pinch schedule traced fewer than three legs');
  // The lock itself must describe the intended input (scientist-2 r5 E3): a starved generator
  // would lower every later leg's bar with it.
  for (const [kind, w] of Object.entries({ pan, pinchOut, pinchIn })) {
    const fault = generatorFault(w, period);
    if (fault !== null) {
      log(`pinch schedule ${vp}: the ${kind} lock is refused — ${fault}`);
      return null;
    }
  }
  return {
    out,
    in: inward,
    speed,
    cOut,
    cIn,
    fit: minZoom,
    max: maxZoom,
    lock: { pan, pinchOut, pinchIn },
  };
};

/**
 * The pinch schedule and generator lock in one batch, admitted before and after it like every timed batch (E5,
 * scientist-2 r5 E3); else null, and that viewport's B2 claims read `inconclusive`.
 *
 * @param {Viewport} vp
 * @returns {Promise<Schedule | null>}
 */
const pinchSchedule = async (vp) => {
  const b = await batch(`lock ${String(vp)}`, vp, 1, (browser, period) =>
    lockSchedule(vp, browser, period),
  );
  const schedule = b.units[0];
  if (schedule === undefined || schedule === null || isRefused(schedule)) return null;
  if (b.code === 'ok' || b.code === 'skipped') return schedule;
  if (b.code === 'host-after') {
    refusedLocks[vp] = { schedule, after: b.after?.reason ?? null };
    log(
      `pinch schedule ${String(vp)}: host after the lock — ${String(b.after?.reason)}; lock ${JSON.stringify(schedule.lock)}`,
    );
  }
  return null;
};

const armCheck = () => {
  const sha = createHash('sha256')
    .update(readFileSync(join(ROOT, 'tools/layout-budget/cytoscape-arm.ts')))
    .digest('hex');
  if (sha !== ARM_DIGEST)
    fatal(
      `tools/layout-budget/cytoscape-arm.ts is not the preserved adapter (sha256 ${sha}, expected ${ARM_DIGEST})`,
    );
};

// ---------------------------------------------------------------- main

/** The recorded recalibration attempts, oldest first: c2r R3's launch rule reads them. */
const recalibrations = () => {
  mkdirSync(STORE, { recursive: true });
  return readdirSync(STORE)
    .flatMap((f) => {
      const at = /^host-recalibration-(\d+)\.json$/u.exec(f)?.[1];
      return at === undefined ? [] : [{ at: Number(at), file: f }];
    })
    .sort((a, b) => a.at - b.at)
    .map(
      ({ file }) =>
        /** @type {{ pass: boolean, canRetry: boolean, reason: string | null, cause: string | null }} */ (
          readJson(join(STORE, file))
        ),
    );
};

/** c2m M1: the host form, read once before any lock, calibration, browser lookup or build; every host read goes through it. */
const platform = (() => {
  try {
    return profileOf(process.platform, process.arch);
  } catch (cause) {
    return fatal(cause instanceof Error ? cause.message : String(cause));
  }
})();
const host = platform === 'darwin' ? darwinHost() : linuxHost();

/** c2r R2: `host-reference.lock` for the whole process, released on exit; a live holder refuses the run. */
const holdLock = () => {
  try {
    const held = acquireLock();
    process.on('exit', () => {
      held.release();
    });
  } catch (cause) {
    fatal(cause instanceof Error ? cause.message : String(cause));
  }
};

if (flag('--calibrate')) {
  // c2r R3: g4.md's Recalibration through `recalibrate`; every attempt recorded, the launch rule read off them.
  const cause = value('--cause');
  const refused = calibrationLaunch(recalibrations(), cause);
  if (refused !== null) fatal(`--calibrate refused: ${refused}`);
  holdLock();
  const settleS = value('--settle') ?? '180';
  /** @type {ReturnType<typeof recalibrate>} */
  let pending;
  try {
    pending = recalibrate(hostDeps(undefined, undefined, host), { settle: Number(settleS) * 1000 });
  } catch (error) {
    fatal(`--calibrate refused: ${error instanceof Error ? error.message : String(error)}`);
  }
  log(`recalibration: ${settleS} s settle, then five median-of-five blocks a minute apart`);
  const result = await pending;
  const at = Date.now();
  atomicWrite(
    { writeFileSync, renameSync },
    join(STORE, `host-recalibration-${String(at)}.json`),
    `${JSON.stringify({ at: new Date(at).toISOString(), cause: cause ?? null, pass: result.pass, canRetry: result.canRetry, reason: result.reason, telemetry: host.telemetry(), record: result.record }, null, 1)}\n`,
  );
  const r = result.record;
  const medians = [...r.blocks, r.candidate, r.heldOut]
    .flatMap((b) => (b === null ? [] : [b.median.toFixed(1)]))
    .join(', ');
  log(
    result.pass
      ? `host reference ${String(r.candidate?.median.toFixed(1))} ms (block medians ${medians}; spread ${String(r.spread?.toFixed(4))}, held-out drift ${String(r.drift === null ? null : (100 * r.drift).toFixed(2))} %)`
      : `recalibration missed: ${String(result.reason)} (block medians ${medians})${result.canRetry ? ' — retryable' : ' — not retryable: the next --calibrate names what changed with --cause'}`,
  );
  process.exit(result.pass ? 0 : 2);
}

/** c2r R2: every admitted run holds the lock throughout, so no `--calibrate` runs beside it. */
if (!noAdmission && !flag('--fidelity')) holdLock();
/** The watchdog's start on the monotonic clock: a C2 session's cap ends 10 min before it fires (c2r R4). */
const watchdogAt = performance.now();
const watchdog = setTimeout(() => fatal(`whole-run timeout ${String(WHOLE_RUN)} ms`), WHOLE_RUN);
const chrome = chromiumPath();
// c2m M2: macOS launches on the console user's window server with the process environment as it stands.
const display = platform === 'darwin' ? { ...process.env } : displayEnv();
armCheck();
if (builtDigest === undefined) {
  log(`building the budget page → ${relative(ROOT, DIST)}`);
  await build({
    configFile: join(ROOT, 'tools/layout-budget/vite.config.mjs'),
    build: { outDir: DIST, manifest: true },
  });
} else if (digest(ROOT, files(DIST)) !== builtDigest)
  fatal(`${relative(ROOT, DIST)} is not the page the --jobs run built (${builtDigest})`);
/** g4d K1: each timed arm's chunks, named and hashed, so a record says what it timed. */
const manifest = /** @type {Record<string, { file: string, imports?: string[] }>} */ (
  readJson(join(DIST, '.vite/manifest.json'))
);
const armRecord = Object.fromEntries(
  recordedArms({
    campaign: campaignArm,
    pilot: flag('--pilot') ? pilotArms : null,
    c2: c2Arms,
    fidelity: flag('--fidelity'),
    moves:
      !flag('--fidelity') &&
      !flag('--c2') &&
      !flag('--pilot') &&
      (budgets.includes('B3') || budgets.includes('B4')),
  }).map((a) => [
    a,
    armChunks(manifest, resolveArm(a)).map((file) => ({
      file,
      sha256: createHash('sha256')
        .update(readFileSync(join(DIST, file)))
        .digest('hex'),
    })),
  ]),
);
const { server, origin } = await serve();
mkdirSync(out, { recursive: true });
const lock = {
  chromium: chrome,
  // g4.md lane (d): this run's rendering closure on its own host, so `closure.mjs --write` holds it to a tree part by part.
  closure: closureParts({ root: ROOT, dist: DIST, manifest, browser: chrome }),
  node: process.version,
  playwright: /** @type {{ version: string }} */ (
    readJson(require.resolve('playwright/package.json'))
  ).version,
  head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(),
  dirty:
    execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' }).trim() !== '',
  digests: {
    build: digest(ROOT, files(DIST)),
    assets: digest(
      ROOT,
      ['clinical-network.json', 'clinical-network-layout.json'].map((f) =>
        join(ROOT, 'kb/generated/graph', f),
      ),
    ),
    harness: digest(ROOT, [
      join(ROOT, 'tools/layout-budget.mjs'),
      ...files(join(ROOT, 'tools/layout-budget')),
    ]),
    renderer: digest(ROOT, files(join(ROOT, 'src/network'))),
  },
  cpuRate: CPU_RATE,
  categories: CATEGORIES,
  develop,
  development,
  plant,
  admission: noAdmission ? 'skipped' : 'E5',
  argv,
  host: host.telemetry(),
};
log(`run → ${relative(ROOT, out)}${develop ? ' (development n — never a certification)' : ''}`);

/** @type {Partial<Record<Viewport, Schedule>>} */
const schedules = {};
/** A lock the host refused after it ran: recorded, never used (scientist-2 r5 E5a). @type {Partial<Record<Viewport, { schedule: Schedule, after: string | null }>>} */
const refusedLocks = {};
/** @type {TraceSet[]} */
const sets = budgets.includes('B4') ? await traceSets() : [];
/** BM6's result, once its batches ended (bmp; a C2 session: c2r R1). @type {({ state: 'ok' | 'exceeded' | 'mirrored' | 'unread' } & Record<string, unknown>) | null} */
let overhead = null;
/** Any state but ok: every decisive claim reads inconclusive. Read through a call: the campaign's closures assign it, which top-level narrowing cannot see. */
const overheadBars = () => overhead !== null && overhead.state !== 'ok';
/** The pilot's stop rule, once evaluated. @type {Record<string, unknown> | null} */
let stopRule = null;
let controlFailed = false;
/** Fidelity units whose batch gave no reading (its refresh or its GPU): the run exits 3, a resumed one runs them again. @type {string[]} */
const unread = [];
/** Every part of the run ended; a record without it stopped early. */
let complete = false;
/** k3st part 8: what a `--jobs` run did with each cell. @type {{ cell: string, attempts: number, kept: boolean, rc: number | null, seconds: number }[]} */
const cellRuns = [];
/**
 * A control must read fail by its budget's name (BM5) and, where named, by each of its clauses (b2r R3): a control
 * failing by another clause alone fired nothing.
 *
 * @param {string} name
 * @param {string[]} [clauses]
 */
const expectFail = (name, clauses = []) => {
  const claim = claims.find((c) => c.name === name);
  const by = /** @type {Record<string, string> | undefined} */ (claim?.['clauses']);
  const missing = clauses.filter((c) => by?.[c] !== 'fail');
  if (claim?.computed !== 'fail' || missing.length > 0) {
    controlFailed = true;
    log(
      `CONTROL DID NOT FIRE: ${name} read ${String(claim?.computed)}${missing.length === 0 ? '' : `, not by ${missing.join(' + ')}`}`,
    );
  }
};
/**
 * A content control must refuse every measured trial by the reason it plants (its missing frame, unless named); one
 * whose batch never ran admitted kept no trial and reads inconclusive.
 *
 * @param {string} name
 * @param {{ value: unknown }[]} units
 * @param {number} expected
 * @param {RegExp} [reason]
 */
const expectRefused = (
  name,
  units,
  expected,
  reason = /^content: generation \d+ never drawn$/u,
) => {
  const reasons = refusedOf(units);
  const named = reasons.filter((r) => reason.test(r)).length;
  const fired = reasons.length === expected && named === expected;
  recordClaim(name, {
    verdict: fired ? 'fail' : units.length === 0 ? 'inconclusive' : 'pass',
    control: true,
    reasons,
    summary: `${String(named)}/${String(expected)} refused ${String(reason)}${fired || reasons.length === 0 ? '' : ` — ${[...new Set(reasons)].slice(0, 3).join('; ')}`}`,
  });
  if (!fired) {
    controlFailed = true;
    log(`CONTROL DID NOT FIRE: ${name}`);
  }
};
/**
 * b3s S9: every planned trial of a control must have read both ends and show that its plant landed. The delay is read
 * within each trial, so a slow host fires a control as a fast one does.
 *
 * @param {string} name @param {readonly Ends[]} ends @param {string} what @param {(e: Ends) => boolean} holds @param {number} planned
 */
const moveWitness = (name, ends, what, holds, planned) => {
  const held = ends.filter(
    (e) => typeof e.r === 'number' && typeof e.m === 'number' && holds(e),
  ).length;
  const line = `${name}: ${what} in ${String(held)}/${String(planned)} trials`;
  const claim = claims.find((c) => c.name === name);
  if (claim !== undefined) claim['witness'] = line;
  if (planned > 0 && held === planned) {
    log(line);
    return;
  }
  controlFailed = true;
  log(`CONTROL DID NOT FIRE: ${line}`);
};
/** A 1,500 ms move's own witness. @param {Ends} e */
const longMove = (e) => typeof e.r === 'number' && typeof e.m === 'number' && e.m - e.r >= 1000;
/** The one fault a film may be taken again for. */
const NO_MIDDLE = 'frames: the move drew no interior frame';
/** b3s S3's cells: B3's targets and B4's sets. @typedef {{ key: string, set: TraceSet | null }} MoveCell */
/** b3s S3's reading per arm, viewport and cell: why its budgets read diagnostic, null once its frames qualified. @type {Map<string, string | null>} */
const moveReads = new Map();
/**
 * b3s S3, untimed: one move into a cell's focus view, every frame it drew kept as the composite its callback left, the
 * frames `heldFrames` names each held to the scene interpolated at its own record's progress (`moveGold`, outside a
 * 1 px band and the labels' boxes) — and the first moved one to fresh ink of its subject (`INK`), so a dot that moves
 * unseen never stands for the first response.
 *
 * @param {Browser} browser @param {Viewport} vp @param {string} arm @param {MoveCell} cell @param {'stale' | 'early' | null} [plant]
 */
const moveCell = async (browser, vp, arm, { key, set }, plant = null) => {
  const { context, page, cdp } = await newPage(browser, vp, {
    arm,
    throttle: false,
    motion: 'no-preference',
  });
  try {
    await opened(page, cdp, vp);
    await motionPremise(page);
    await setControls(page, {}, plant);
    await page.evaluate(() => {
      window.budget.reel(true);
    });
    const before = await page.evaluate(() => {
      const read = window.budget.trial(Infinity, Infinity);
      window.budget.redraw();
      return read;
    });
    if (before.camera === null) throw new Refusal('content: the page reports no camera');
    await page.waitForFunction(
      (d) => (window.__budgetMotions ?? []).some((r) => r.seq > d),
      before.draw,
    );
    const target = set === null ? key : null;
    const gen =
      set === null
        ? await selectAt(page, cdp, await page.evaluate((i) => window.budget.fitPoint(i), key), key)
        : await page.evaluate((s) => window.budget.traceSettled(s), set);
    // Reading each frame back slows the frames, never the move's clock.
    const finished = await page.evaluate(
      ([g, ms]) => window.__budgetFinished?.(g, ms) ?? null,
      /** @type {[number, number]} */ ([gen, 10 * MOVE_WATCHDOG]),
    );
    const after = await page.evaluate(
      ([show, draw]) => window.budget.trial(show, draw),
      /** @type {[number, number]} */ ([before.shown, before.draw]),
    );
    await visibleThroughout(page);
    await motionPremise(page);
    const seqs = await page.evaluate(
      (from) =>
        performance.getEntriesByType('mark').flatMap((m) => {
          const [, seq, g] = /^budget:draw:(\d+):(-?\d+)$/u.exec(m.name) ?? [];
          return Number(seq) > from && Number(g) >= 0 ? [Number(seq)] : [];
        }),
      before.draw,
    );
    const commanded = await page.evaluate(() => window.budget.view());
    if (commanded === null) throw new Refusal('content: the page commanded no view');
    const { focus, subjectAt } = moveOf(vp, key, target, commanded, before.camera);
    /** @type {string[]} */
    const faults = motionFaults({ records: after.motions, seqs, shows: after.shows }).map(
      (f) => `motion: ${f}`,
    );
    if (finished === null) faults.push('motion: never finished');
    const { dpr } = VIEWPORTS[vp];
    const paint = movePaint();
    const move = {
      scene: moveScene(),
      full: fullModel(vp),
      focus,
      subject: commanded.kind === 'focus' ? commanded.subject : null,
      dpr,
      paint,
    };
    const { dots: prior } = moveDots(move, 'before');
    const held = heldFrames(after.motions, gen, (p) => (subjectAt?.(p) ?? null) !== null);
    const subject = held.onset === null ? null : (subjectAt?.(held.onset.motion?.p ?? 1) ?? null);
    /** @type {{ role: string, seq: number, p: number, solid: number, misses: number, unresolved: number }[]} */
    const frames = [];
    /** @type {{ width: number, height: number, rgba: Buffer } | null} */
    let still = null;
    let ink = 0;
    for (const [role, record] of Object.entries(held)) {
      if (record === null) {
        faults.push(`frames: the move drew no ${role} frame`);
        continue;
      }
      const kept = await page.evaluate((seq) => window.budget.reelFrame(seq), record.seq);
      if (kept === null) {
        faults.push(`frames: draw ${String(record.seq)} was not kept`);
        continue;
      }
      const image = {
        width: kept.width,
        height: kept.height,
        rgba: Buffer.from(kept.data, 'base64'),
      };
      const p = record.motion?.p ?? 1;
      const { groups, dots, labels } = moveGold(
        move,
        record.gen < gen ? 'before' : p === 1 ? 'end' : p,
      );
      const { mask } = exemptOf(null, image, dots);
      const covered = labelMask(labels, image);
      for (const [i, on] of covered.entries()) if (on === 1) mask[i] = 1;
      const band = bandCheck(image, { x: 0, y: 0 }, groups, paint.ground, mask);
      const misses = band.over - band.unresolved;
      frames.push({
        role,
        seq: record.seq,
        p,
        solid: band.solid,
        misses,
        unresolved: band.unresolved,
      });
      if (misses > 0)
        faults.push(
          `pixels: ${role} (draw ${String(record.seq)}, p ${p.toFixed(4)}) ${String(misses)} of ${String(band.solid)} solid pixels off, first ${JSON.stringify(band.first)}`,
        );
      else if (band.unresolved > 0)
        faults.push(`pixels: ${role} ${String(band.unresolved)} unresolved`);
      if (band.solid < image.width * image.height * 0.1)
        faults.push(`pixels: ${role} leaves ${String(band.solid)} solid pixels to read`);
      if (role === 'prior') still = image;
      if (role === 'onset' && still !== null && subject !== null)
        ink = changedInk(image, still, {
          dots,
          mask: covered,
          id: subject.id,
          fill: paint.fill(subject.id),
          prior,
        });
    }
    if (subjectAt === null) faults.push('subject: no concept shows its motion in the canvas');
    else if (subject !== null && ink < INK.pixels)
      faults.push(
        `subject: ${String(ink)} pixels of ${subject.id}'s fresh ink at the first moved frame, not ${String(INK.pixels)}`,
      );
    return { key, faults, frames, ink, subject, records: after.motions.length };
  } finally {
    await context.close();
  }
};
/**
 * A cell's film, taken again — three at most — while its one fault is that no frame fell between the onset and the end: a
 * slow host draws a whole move in too few frames to hold its middle, which says nothing of their pixels. Any other fault
 * stands from its first film, and `films` counts them.
 *
 * @param {Parameters<typeof moveCell>} cell
 */
const filmedCell = async (...cell) => {
  for (let films = 1; ; films++) {
    const film = await moveCell(...cell);
    if (films === 3 || film.faults.length !== 1 || film.faults[0] !== NO_MIDDLE)
      return { ...film, films };
  }
};
/** The cells this run's budgets time. @returns {MoveCell[]} */
const moveCells = () => [
  ...(budgets.includes('B3') ? TARGETS.map((key) => ({ key, set: null })) : []),
  ...(budgets.includes('B4') ? sets.map((set) => ({ key: set.key, set })) : []),
];
/** @param {Viewport} vp @param {string} key */
const diagnosticOf = (vp, key) => {
  if (!(/** @type {readonly string[]} */ (MOVING).includes(campaignArm))) return {};
  const read = moveReads.get(`${String(vp)}/${key}`);
  return read === null ? {} : { diagnostic: read ?? 'its frames were never read (b3s S3)' };
};
/** The mover's lies refused and its honest move read clean, each by the pixels or clock its row names (b3s S3). @param {Viewport} vp @param {string} label */
const moveReadControlled = async (vp, label) => {
  const cell = { key: 'opioid-therapy', set: null };
  for (const [plant, expect] of /** @type {[null | 'stale' | 'early', RegExp | null][]} */ ([
    [null, null],
    ['stale', /^pixels: onset /u],
    ['early', /^motion: clock /u],
  ])) {
    const name = `control move ${plant ?? 'clean'} ${label}`;
    const b = await batch(name, vp, 1, (browser) => filmedCell(browser, vp, 'mover', cell, plant), {
      untimed: true,
    });
    const unit = b.units[0];
    const faults =
      unit === undefined
        ? [`never ran (${b.status})`]
        : isRefused(unit)
          ? [unit.refused]
          : unit.faults;
    const fired = expect === null ? faults.length === 0 : faults.some((f) => expect.test(f));
    recordClaim(
      name,
      {
        // A lie fires by failing; the honest move by passing.
        verdict: fired === (expect === null) ? 'pass' : 'fail',
        control: true,
        unit,
        summary:
          faults.length === 0 ? 'every held frame on its record' : faults.slice(0, 3).join('; '),
      },
      true,
    );
    if (!fired) {
      controlFailed = true;
      log(`CONTROL DID NOT FIRE: ${name}`);
    }
  }
};
/** b3s S3: the campaign arm's own moves, each cell's reading kept for its budgets' claims. @param {Viewport} vp @param {string} label */
const movesQualified = async (vp, label) => {
  if (!(/** @type {readonly string[]} */ (MOVING).includes(campaignArm))) return;
  const cells = moveCells();
  const b = await batch(
    `moves ${label}`,
    vp,
    cells.length,
    (browser, _p, i) => filmedCell(browser, vp, campaignArm, /** @type {MoveCell} */ (cells[i])),
    { untimed: true },
  );
  for (const [i, { key }] of cells.entries()) {
    const unit = b.units[i];
    const faults =
      unit === undefined
        ? [`never ran (${b.status})`]
        : isRefused(unit)
          ? [unit.refused]
          : unit.faults;
    moveReads.set(
      `${label}/${key}`,
      faults.length === 0 ? null : `its frames (b3s S3): ${faults[0] ?? ''}`,
    );
    recordClaim(
      `moves ${key} ${label}`,
      {
        verdict: faults.length === 0 ? 'pass' : 'inconclusive',
        unit,
        summary:
          unit === undefined || isRefused(unit) || faults.length > 0
            ? faults.slice(0, 3).join('; ')
            : `${String(unit.frames.length)} frames held at p ${unit.frames.map((f) => f.p.toFixed(3)).join(', ')} of ${String(unit.records)} drawn, ${String(unit.ink)} pixels of ${unit.subject?.id ?? ''}'s fresh ink`,
      },
      true,
    );
  }
};
/**
 * The clock map's control (P3, scientist-2 r5 E5), on one opened page: a 5 ms pause between the
 * closing anchor's page read and its mark must leave the map whole and a tap's release on its
 * `TOUCH_RELEASED` begin; that same trace read through a map 1 ms wrong either way must be refused
 * `clock:`. The error is planted in the map, never in an anchor: Chrome stamps an explicit-startTime
 * mark at `timeOrigin + startTime`, so a shifted anchor moves its trace time with it and leaves its
 * offset — and the map — exact.
 *
 * @param {Browser} browser
 * @param {Viewport} vp
 * @param {string} label
 */
const clockControl = async (browser, vp, label) => {
  const { context, page, cdp } = await newPage(browser, vp);
  /** @type {string[]} */
  const faults = [];
  try {
    await opened(page, cdp, vp);
    // A tap on the canvas centre: a release the map must place on its EventLatency begin.
    const at = await page.evaluate(() => window.budget.centre());
    const events = await traced(
      cdp,
      page,
      async () => {
        await tap(cdp, at);
        await sleep(200);
      },
      5,
    );
    const release = (await page.evaluate(() => window.budget.starts())).pointerups.at(-1) ?? NaN;
    // 0 = the map as read (the 5 ms paused anchor); ±1000 µs = the planted mapping error.
    for (const shift of [0, 1000, -1000]) {
      let refused = null;
      try {
        const { offset } = mapClock(events);
        refusing(() => clockCheck(events, offset + shift, release));
      } catch (cause) {
        if (!(cause instanceof Refusal)) throw cause;
        refused = cause.message;
      }
      const as = shift === 0 ? 'paused anchor' : `map ${shift > 0 ? '+' : '−'}1 ms`;
      if (shift !== 0 && !refused?.startsWith('clock:'))
        faults.push(`${as} read ${String(refused)}`);
      if (shift === 0 && refused !== null) faults.push(`${as} refused: ${refused}`);
    }
  } finally {
    await context.close();
  }
  recordClaim(`control clock ${label}`, {
    verdict: faults.length === 0 ? 'fail' : 'pass',
    control: true,
    summary:
      faults.length === 0 ? 'a paused anchor held, a map 1 ms wrong refused' : faults.join('; '),
  });
  if (faults.length > 0) {
    controlFailed = true;
    log(`CONTROL DID NOT FIRE: control clock ${label} — ${faults.join('; ')}`);
  } else log(`control clock ${label}: a paused anchor held, a map 1 ms wrong refused`);
};

/**
 * Runs the clock control in its own batch; a control that never ran did not fire.
 *
 * @param {Viewport} vp @param {string} label
 * @param {{ deadline?: number, c2?: boolean }} [options] the batch's (c2r R4)
 */
const clockControlled = async (vp, label, options = {}) => {
  const b = await batch(
    `control clock ${label}`,
    vp,
    1,
    (browser) => clockControl(browser, vp, label),
    options,
  );
  // c2r R4: a C2 preflight whose unit never ran is classed by its batch, never read as a control that did not fire.
  if (options.c2 === true && b.units.length === 0) return b;
  if (!claims.some((c) => c.name === `control clock ${label}`)) {
    controlFailed = true;
    log(`CONTROL DID NOT FIRE: control clock ${label} never ran`);
  }
  return b;
};

/** g4i W3: the layer gate's and the premises' controls (`layers.mjs`), on the synthetic two-layer arm through the real opening path. */
/** @typedef {[string, string] | [string, string, unknown]} LayerOutcome */

/**
 * Each fault's page reading; a fault this host cannot plant (c2m M14) carries the fixture's witness of its request.
 *
 * @param {Browser} browser @param {Viewport} vp @returns {Promise<LayerOutcome[]>}
 */
const layerControl = async (browser, vp) => {
  /** @type {LayerOutcome[]} */
  const outcomes = [];
  const listed = UNPLANTABLE[platform];
  for (const fault of ['clean', 'arm-mismatch', ...LAYER_FAULTS.map(([f]) => f)]) {
    const { context, page, cdp } = await newPage(browser, vp, { arm: 'fixture2', fault });
    // g4d K1's control: a page opened for the fixture, recorded as the timed arm, must be refused.
    if (fault === 'arm-mismatch') armOfPage.set(page, campaignArm);
    /** @type {string} */
    let reading;
    try {
      await opened(page, cdp, vp, 3000);
      reading = 'opened';
    } catch (cause) {
      if (!(cause instanceof Refusal)) {
        await context.close();
        throw cause;
      }
      reading = cause.message;
    }
    try {
      outcomes.push(
        listed.includes(fault)
          ? [
              fault,
              reading,
              await page.evaluate(
                () => /** @type {{ __budgetFixture?: unknown }} */ (window).__budgetFixture ?? null,
              ),
            ]
          : [fault, reading],
      );
    } finally {
      await context.close();
    }
  }
  return outcomes;
};

/**
 * Runs the layer controls in their own batch; a control that never ran did not fire.
 *
 * @param {Viewport} vp @param {string} label
 * @param {{ deadline?: number, c2?: boolean }} [options] the batch's (c2r R4)
 */
const layersControlled = async (vp, label, options = {}) => {
  const name = `control layers ${label}`;
  const b = await batch(name, vp, 1, (browser) => layerControl(browser, vp), options);
  if (options.c2 === true && b.units.length === 0) return b;
  const unit = b.units[0];
  const entries = unit === undefined || isRefused(unit) ? null : unit;
  const outcomes = entries === null ? null : new Map(entries.map(([f, r]) => [f, r]));
  /** @type {Map<string, unknown>} */
  const witnesses = new Map(
    (entries ?? []).flatMap((e) =>
      e.length === 3 ? [/** @type {[string, unknown]} */ ([e[0], e[2]])] : [],
    ),
  );
  const { misses, unplantable } = layerMisses(outcomes, witnesses, platform, campaignArm);
  recordClaim(name, {
    verdict: misses.length === 0 ? 'fail' : outcomes === null ? 'inconclusive' : 'pass',
    control: true,
    reasons: (entries ?? []).map((e) =>
      e.length === 3 ? `${e[0]}: ${e[1]} (witness ${JSON.stringify(e[2])})` : `${e[0]}: ${e[1]}`,
    ),
    summary:
      misses.length === 0
        ? `the clean fixture opened; an arm mismatch refused; ${String(LAYER_FAULTS.length - unplantable.length)} faults refused by name${unplantable.length === 0 ? '' : `; ${String(unplantable.length)} unplantable (${unplantable.join(', ')})`}`
        : `not refused as planted: ${misses.join(' | ')}`,
  });
  if (misses.length > 0) {
    controlFailed = true;
    log(`CONTROL DID NOT FIRE: ${name}`);
  }
  return b;
};

/** The whole-run record: `run.json`, or under `--c2` `record.json` beside the session's own run.json. */
const recordPath = () => join(recordDir, c2Session === null ? 'run.json' : 'record.json');
const writeRecord = () => {
  mkdirSync(recordDir, { recursive: true });
  atomicWrite(
    { writeFileSync, renameSync },
    recordPath(),
    `${JSON.stringify({ assumption: ASSUMPTION, arms: armRecord, outcome: { complete, controlFailed, unread }, cells: cellRuns, fidelity: fidelityRecord, c2: c2Record, lock, schedules, refusedLocks, sets, overhead, stopRule, batches, claims }, (_k, v) => (v instanceof Map || v instanceof Set ? undefined : /** @type {unknown} */ (v)), 1)}\n`,
  );
};

/**
 * A fidelity unit nothing grades: its batch gave no reading, or the harness refused it (a control failure).
 *
 * @param {string} what @param {BatchRecord} b
 */
const unitless = (what, b) => {
  const reading = readingOf(b);
  log(`${what}: ${reading} — ${reading === 'unread' ? b.status : JSON.stringify(b.units[0])}`);
  if (reading === 'unread') unread.push(`${what}: ${b.status}`);
  else controlFailed = true;
};

/**
 * k3st `## Controls` tier I, a unit of its own per cell under the untimed guard: the clean roster cases the families name at
 * both graded origins, the manifest read on the gold's CPU raster, then each style plant on its families' cases — every
 * control graded beside the clean capture taken in this unit.
 *
 * @param {Viewport} vp @param {(typeof THEMES)[number]} theme
 */
const styleCell = async (vp, theme) => {
  const cell = `${String(vp)} ${theme}${PARTIAL ? ' [development run]' : ''}`;
  const gold = themeGold(theme);
  const { dpr } = VIEWPORTS[vp];
  const families = styleControlsAt(dpr);
  const b = await batch(
    `fidelity style controls ${campaignArm} ${cell}`,
    vp,
    1,
    async (browser) => {
      const cases = pageCases(browser, vp, theme, gold);
      // k3st part 4b2: a family names its staging — the zoom-1 fit, or `ZOOMED` (the phase plants' cases).
      /** @param {string | null} staging @param {Iterable<string>} names @param {string} [plant] */
      const staged = async (staging, names, plant) => {
        const only = new Set(names);
        return only.size === 0
          ? []
          : cases('glref', plant, (h) =>
              rosterCases(h, CONTROL_PHASES, only, staging === 'zoomed' ? ZOOMED : null),
            );
      };
      /** @param {string | null} staging */
      const namesOf = (staging) =>
        families.filter((f) => f.staging === staging).flatMap((f) => f.cases);
      const clean = [
        ...(await staged(null, namesOf(null))),
        ...(await staged('zoomed', namesOf('zoomed'))),
      ];
      const at = clean.find((c) => c.canvas !== undefined)?.canvas;
      if (at === undefined) throw new Error('k3st: the clean control cases read no canvas');
      const manifest = controlManifest(
        { ...at, dpr },
        {
          edge: gold('--graph-edge'),
          highlight: gold('--graph-highlight'),
          dot: gold('--concept-other'),
          surface: gold('--surface-sunken'),
        },
      );
      /** @type {{ fault: string, expect: string, roster: string[], landed: (c: object, clean: object) => boolean, manifest: string[], cases: Awaited<ReturnType<typeof rosterCases>> }[]} */
      const controls = [];
      for (const plant of new Set(manifest.map((m) => m.plant))) {
        const families = manifest.filter((m) => m.plant === plant);
        /** @param {string | null} staging */
        const named = (staging) =>
          families.filter((m) => m.staging === staging).flatMap((m) => m.cases.map((c) => c.name));
        const results = [
          ...(await staged(null, named(null), plant)),
          ...(await staged('zoomed', named('zoomed'), plant)),
        ];
        for (const m of families) {
          const prefix = m.staging === null ? 'roster' : `roster-${m.staging}`;
          const keys = [...new Set(m.cases.map((c) => `${prefix}:${c.name}`))];
          const graded = CONTROL_PHASES.filter((p) => !m.blind.includes(p));
          controls.push({
            fault: m.name,
            expect: m.expect.source,
            roster: keys.flatMap((n) => graded.map((p) => `${n}@${String(p)}`)),
            landed: (c, clean) =>
              /** @type {{ digest?: string }} */ (c).digest !==
              /** @type {{ digest?: string }} */ (clean).digest,
            manifest: m.vacuous,
            cases: results.filter((r) => keys.includes(r.name) && graded.includes(r.phase)),
          });
        }
      }

      return {
        clean: clean.map(({ band: _band, ...c }) => c),
        manifest: manifest.map((m) => ({
          name: m.name,
          cases: m.cases,
          vacuous: m.vacuous,
          blind: m.blind,
          staging: m.staging,
        })),
        controls,
      };
    },
    { untimed: true },
  );
  const unit = b.units[0];
  if (unit === undefined || isRefused(unit) || readingOf(b) !== 'read')
    return unitless(`fidelity style controls ${campaignArm} ${cell}`, b);
  fidelityRecord.push({ arm: campaignArm, viewport: vp, theme, part: 'style controls', ...unit });
  for (const m of unit.manifest)
    log(
      `fidelity manifest ${cell} ${m.name}: ${m.cases.map((c) => `${m.staging === null ? '' : `${m.staging} `}${c.name}@${String(c.phase)}${c.blind ? ' unmeasured (no graded pixel; blind on the gold)' : ` footprint ${String(c.footprint)} px, gold refusal ${c.fired[0] ?? 'none'}`}`).join('; ')}${m.vacuous.length === 0 ? '' : ` — VACUOUS: ${m.vacuous.join('; ')}`}`,
    );
  for (const control of unit.controls) {
    const { graded, missed, vacuous, uncorroborated } = gradeControl(control, unit.clean);
    log(
      `fidelity control ${cell} ${control.fault}: ${String(graded.length - missed.length)}/${String(graded.length)} refused by /${control.expect}/ beyond the clean case${missed.length === 0 ? '' : ` — MISSED ${missed.map(({ c, fired }) => `${c.name}@${String(c.phase)} [${fired.slice(0, 4).join('; ') || 'nothing beyond the clean case'}]`).join(', ')}`}${vacuous.length === 0 ? '' : ` — VACUOUS: ${vacuous.join('; ')}`}${uncorroborated.length === 0 ? '' : ` — uncorroborated (reported; MAIN rules): ${uncorroborated.join(', ')}`}`,
    );
    if (missed.length > 0 || vacuous.length > 0) controlFailed = true;
  }
  // Every family bound at this canvas ran, one control each.
  if (unit.controls.length !== families.length) controlFailed = true;
};

/**
 * k3st `## Controls` part 4b (tier W + matched frames), a unit of its own per cell under the untimed guard: the reference
 * sheets and clean twins of the views the state controls name, the six clean matched frames, each view's state manifest
 * read on its clean twin's inputs, then one page per plant (six per matched family) — each control graded beside the clean
 * cases captured in this unit.
 *
 * @param {Viewport} vp @param {(typeof THEMES)[number]} theme
 */
const stateCell = async (vp, theme) => {
  const cell = `${String(vp)} ${theme}${PARTIAL ? ' [development run]' : ''}`;
  const gold = themeGold(theme);
  const named = subjects(assets);
  const wanted = new Set(
    Object.values(STATE_UNIT_CONTROLS).flatMap((families) =>
      families.flatMap((f) => f.views ?? []),
    ),
  );
  const stateViews = views(named).filter((v) => wanted.has(v.key));
  const roles = matchedViews(named);
  const paint = {
    edge: gold('--graph-edge'),
    highlight: gold('--graph-highlight'),
    fill: (/** @type {string} */ name) => gold(name),
  };
  const bg = gold('--surface-sunken');
  const b = await batch(
    `fidelity state controls ${campaignArm} ${cell}`,
    vp,
    1,
    async (browser) => {
      const cases = pageCases(browser, vp, theme, gold);
      const sheets = await cases('faults', 'labels-only', async (h) => {
        const out = [];
        for (const v of stateViews) out.push(await sheetOf(h, assets, v));
        return out;
      });
      /** @param {import('./layout-budget/k3.mjs').Harness} h @param {ReadonlySet<string>} keys */
      const scenes = async (h, keys) => {
        /** @type {Map<string, Set<string>>} */
        const pinned = new Map();
        const out = [];
        for (const [i, v] of stateViews.entries())
          if (keys.has(v.key))
            out.push(
              await sceneCase(h, assets, v, named, {
                sheet: sheets[i] ?? null,
                pinned,
                labels: { calls: sheets[i]?.calls ?? [] },
              }),
            );
        return out;
      };
      /** The six matched frames, each on a page of its own, under `plant`. @param {string | undefined} plant */
      const frames = async (plant) => {
        /** @param {import('./layout-budget/k3-scene.mjs').View} v */
        const one = async (v) => {
          const [f] = await cases('glref', plant, async (h) => [await matchedFrame(h, assets, v)]);
          if (f === undefined) throw new Error(`k3st: no matched frame for ${v.key}`);
          return f;
        };
        return {
          a: await one(roles.a),
          again: await one(roles.again),
          noop: await one(roles.noop),
          cleared: await one(roles.cleared),
          sticky: await one(roles.sticky),
          fresh: await one(roles.fresh),
        };
      };
      const clean = await cases('glref', undefined, (h) => scenes(h, wanted));
      const cleanFrames = await frames(undefined);
      const matched = clearVerdict(cleanFrames);
      /** @type {{ control: string, view: string, witness: string, region: unknown, footprint: number, fired: string[], vacuous: string[] }[]} */
      const manifest = [];
      /** @type {{ fault: string, expect: string[], roster: string[], landed: (c: object, clean: object) => boolean, manifest: string[], cases: { name: string, phase: number, faults: string[], marks: ReadonlyMap<string, readonly number[]>, rest?: string, instrument?: string[], landed?: boolean }[] }[]} */
      const controls = [];
      /** Whether two captures differ. @param {unknown} x @param {unknown} y */
      const differs = (x, y) => {
        const [p, q] = /** @type {{ rgba: ArrayLike<number> }[]} */ ([x, y]);
        if (p === undefined || q === undefined || p.rgba.length !== q.rgba.length) return true;
        for (let i = 0; i < p.rgba.length; i++) if (p.rgba[i] !== q.rgba[i]) return true;
        return false;
      };
      for (const [plant, families] of Object.entries(STATE_UNIT_CONTROLS)) {
        const keys = new Set(families.flatMap((f) => f.views ?? []));
        const planted = keys.size === 0 ? [] : await cases('glref', plant, (h) => scenes(h, keys));
        const plantedFrames = families.some((f) => f.matched !== undefined)
          ? await frames(plant)
          : null;
        const records = plantedFrames === null ? [] : clearVerdict(plantedFrames);
        for (const f of families) {
          const fault = families.length > 1 ? `${plant} (${f.label})` : plant;
          const expect = f.expect.map((e) => e.source);
          if (f.matched !== undefined) {
            const which = f.matched === 'strike-clear' ? 'cleared' : 'sticky';
            const record = records.find((r) => r.name === f.matched);
            // The planted frame off the clean one (composite or G): the plant reached the compared frame. Read here,
            // while the frames are held: the batch's record keeps no capture.
            const reached =
              plantedFrames !== null &&
              (differs(plantedFrames[which].composite, cleanFrames[which].composite) ||
                differs(plantedFrames[which].geometry, cleanFrames[which].geometry));
            controls.push({
              fault,
              expect,
              roster: [`${f.matched}@0`],
              landed: () => reached,
              manifest: [],
              cases: record === undefined ? [] : [record],
            });
            continue;
          }
          /** @type {Map<string, Set<number>>} */
          const feet = new Map();
          /** @type {string[]} */
          const vacuous = [];
          for (const key of f.views ?? []) {
            const twin = clean.find((c) => c.key === key);
            if (twin === undefined) {
              vacuous.push(`${key}: no clean twin`);
              continue;
            }
            const before = sceneGold(assets, twin.inputs, null, paint);
            const after = sceneGold(assets, twin.inputs, plant, paint, f.previous?.(named) ?? []);
            /** @type {Set<number>} */
            const foot = new Set();
            for (const e of f.expect) {
              if (e.source.startsWith('^camera')) {
                const moved = cameraGap(after.camera, twin.inputs.camera) > 1e-6;
                manifest.push({
                  control: fault,
                  view: key,
                  witness: e.source,
                  region: null,
                  footprint: 0,
                  fired: moved ? ['camera'] : [],
                  vacuous: moved ? [] : ['the plant leaves the camera where it was'],
                });
                if (!moved) vacuous.push(`${key}: the plant leaves the camera where it was`);
                continue;
              }
              const m = stateManifest({
                clean: before.groups,
                planted: after.groups,
                size: twin.inputs.size,
                dots: before.dots,
                bg,
                expect: e,
              });
              for (const k of m.footprint) foot.add(k);
              manifest.push({
                control: fault,
                view: key,
                witness: e.source,
                region: m.region,
                footprint: m.footprint.length,
                fired: m.fired,
                vacuous: m.vacuous,
              });
              vacuous.push(...m.vacuous.map((v) => `${key}: ${v}`));
            }
            feet.set(key, foot);
          }
          const bands = f.expect.filter((e) => !e.source.startsWith('^camera'));
          controls.push({
            fault,
            expect,
            roster: (f.views ?? []).map((k) => `${k}@0`),
            landed: (c) => /** @type {{ landed?: boolean }} */ (c).landed === true,
            manifest: vacuous,
            // Landed + localized, read while the captures are held: the capture moved off the clean twin's, and a band
            // witness marks a footprint pixel.
            cases: planted
              .filter((c) => (f.views ?? []).includes(c.key))
              .map((c) => {
                const twin = clean.find((k) => k.key === c.key);
                const foot = feet.get(c.key) ?? new Set();
                return {
                  name: c.key,
                  phase: 0,
                  faults: c.faults,
                  marks: c.marks,
                  rest: c.rest,
                  landed:
                    twin !== undefined &&
                    differs(c.image, twin.image) &&
                    [...c.marks].some(
                      ([text, at]) =>
                        bands.some((e) => e.test(text)) && at.some((k) => foot.has(k)),
                    ),
                };
              }),
          });
        }
      }
      return {
        clean: clean.map((c) => ({
          name: c.key,
          phase: 0,
          faults: c.faults,
          off: c.off,
          marks: c.marks,
          rest: c.rest,
        })),
        matched,
        manifest,
        controls,
      };
    },
    { untimed: true },
  );
  const unit = b.units[0];
  if (unit === undefined || isRefused(unit) || readingOf(b) !== 'read')
    return unitless(`fidelity state controls ${campaignArm} ${cell}`, b);
  fidelityRecord.push({
    arm: campaignArm,
    viewport: vp,
    theme,
    part: 'state controls',
    clean: unit.clean,
    matched: unit.matched,
    manifest: unit.manifest,
    controls: unit.controls,
  });
  for (const c of unit.clean)
    log(
      `fidelity state ${cell} clean ${c.name}: ${c.rest === 'capped' ? 'rest: capped (unresolved)' : c.faults.length === 0 ? 'pass' : c.faults.slice(0, 4).join('; ')}`,
    );
  for (const m of unit.matched)
    log(
      `fidelity state ${cell} matched ${m.name}: ${m.instrument.length > 0 ? `instrument unresolved — ${m.instrument.join('; ')}` : m.faults.length === 0 ? 'pass' : m.faults.join('; ')}`,
    );
  for (const m of unit.manifest)
    log(
      `fidelity manifest ${cell} ${m.control} ${m.view} /${m.witness}/: ${m.vacuous.length > 0 ? `VACUOUS: ${m.vacuous.join('; ')}` : `footprint ${String(m.footprint)} px, gold refusal ${m.fired[0] ?? 'none'}`}`,
    );
  const cleans = [...unit.clean, ...unit.matched.map((m) => ({ ...m, off: m.off }))];
  for (const control of unit.controls) {
    const { graded, missed, vacuous, uncorroborated } = gradeControl(control, cleans);
    log(
      `fidelity control ${cell} ${control.fault}: ${String(graded.length - missed.length)}/${String(graded.length)} refused by ${control.expect.map((e) => `/${e}/`).join(' + ')} beyond the clean case${missed.length === 0 ? '' : ` — MISSED ${missed.map(({ c, fired }) => `${c.name}@${String(c.phase)} [${fired.slice(0, 4).join('; ') || 'nothing beyond the clean case'}]`).join(', ')}`}${vacuous.length === 0 ? '' : ` — VACUOUS: ${vacuous.join('; ')}`}${uncorroborated.length === 0 ? '' : ` — uncorroborated (reported; MAIN rules): ${uncorroborated.join(', ')}`}`,
    );
    if (missed.length > 0 || vacuous.length > 0) controlFailed = true;
  }
  // Every family of every state and whole-scene style plant ran, one control each.
  if (unit.controls.length !== Object.values(STATE_UNIT_CONTROLS).flat().length)
    controlFailed = true;
};

/**
 * k3st part 4c (`## Controls` forced 2D), styles2d's unit of its own per cell under the untimed guard: the native route's
 * whole roster (`?dash=native`) at every graded origin — the diagnostic cross-check, a `measured` line never in the exit
 * status, and the clean twin of every control — then the forced-2D manifest read on the gold's CPU raster, then each plant
 * on its families' cases, every control graded beside the native case this unit read.
 *
 * @param {Viewport} vp @param {(typeof THEMES)[number]} theme
 */
const forced2dCell = async (vp, theme) => {
  const cell = `${String(vp)} ${theme}${PARTIAL ? ' [development run]' : ''}`;
  const gold = themeGold(theme);
  const { dpr } = VIEWPORTS[vp];
  const families = styleControlsAt(dpr, K3_FORCED_2D_CONTROLS);
  const b = await batch(
    `fidelity forced-2D controls ${campaignArm} ${cell}`,
    vp,
    1,
    async (browser) => {
      const cases = pageCases(browser, vp, theme, gold);
      const native = await cases(
        campaignArm,
        undefined,
        (h) => rosterCases(h, ROSTER_PHASES),
        undefined,
        'native',
      );
      const at = native.find((c) => c.canvas !== undefined)?.canvas;
      if (at === undefined) throw new Error('k3st: the native roster read no canvas');
      const manifest = controlManifest(
        { ...at, dpr },
        {
          edge: gold('--graph-edge'),
          highlight: gold('--graph-highlight'),
          dot: gold('--concept-other'),
          surface: gold('--surface-sunken'),
        },
        { table: K3_FORCED_2D_CONTROLS, plants: FORCED_2D_GOLD },
      );
      /** @type {{ fault: string, expect: string, roster: string[], landed: (c: object, clean: object) => boolean, manifest: string[], cases: Awaited<ReturnType<typeof rosterCases>> }[]} */
      const controls = [];
      for (const plant of new Set(manifest.map((m) => m.plant))) {
        const bound = manifest.filter((m) => m.plant === plant);
        const only = new Set(bound.flatMap((m) => m.cases.map((c) => c.name)));
        const results = await cases(campaignArm, plant, (h) =>
          rosterCases(h, CONTROL_PHASES, only),
        );
        for (const m of bound) {
          const keys = [...new Set(m.cases.map((c) => `roster:${c.name}`))];
          const graded = CONTROL_PHASES.filter((p) => !m.blind.includes(p));
          controls.push({
            fault: m.name,
            expect: m.expect.source,
            roster: keys.flatMap((n) => graded.map((p) => `${n}@${String(p)}`)),
            landed: (c, clean) =>
              /** @type {{ digest?: string }} */ (c).digest !==
              /** @type {{ digest?: string }} */ (clean).digest,
            manifest: m.vacuous,
            cases: results.filter((r) => keys.includes(r.name) && graded.includes(r.phase)),
          });
        }
      }
      return {
        native: native.map(({ band: _band, ...c }) => c),
        manifest: manifest.map((m) => ({ name: m.name, cases: m.cases, vacuous: m.vacuous })),
        controls,
      };
    },
    { untimed: true },
  );
  const unit = b.units[0];
  if (unit === undefined || isRefused(unit) || readingOf(b) !== 'read')
    return unitless(`fidelity forced-2D controls ${campaignArm} ${cell}`, b);
  fidelityRecord.push({
    arm: campaignArm,
    viewport: vp,
    theme,
    part: 'forced-2D controls',
    ...unit,
  });
  // The native route's roster is a diagnostic: never graded, never in the exit status.
  log(`fidelity forced-2D ${cell} native roster: ${nativeDiagnostic(unit.native)}`);
  for (const m of unit.manifest)
    log(
      `fidelity manifest ${cell} ${m.name}: ${m.cases.map((c) => `${c.name}@${String(c.phase)}${c.blind ? ' unmeasured (no graded pixel; blind on the gold)' : ` footprint ${String(c.footprint)} px, gold refusal ${c.fired[0] ?? 'none'}`}`).join('; ')}${m.vacuous.length === 0 ? '' : ` — VACUOUS: ${m.vacuous.join('; ')}`}`,
    );
  for (const control of unit.controls) {
    const { graded, missed, vacuous, uncorroborated } = gradeControl(control, unit.native);
    log(
      `fidelity control ${cell} ${control.fault}: ${String(graded.length - missed.length)}/${String(graded.length)} refused by /${control.expect}/ beyond the native clean case${missed.length === 0 ? '' : ` — MISSED ${missed.map(({ c, fired }) => `${c.name}@${String(c.phase)} [${fired.slice(0, 4).join('; ') || 'nothing beyond the clean case'}]`).join(', ')}`}${vacuous.length === 0 ? '' : ` — VACUOUS: ${vacuous.join('; ')}`}${uncorroborated.length === 0 ? '' : ` — uncorroborated (reported; MAIN rules): ${uncorroborated.join(', ')}`}`,
    );
    if (missed.length > 0 || vacuous.length > 0) controlFailed = true;
  }
  // Every family bound at this canvas ran, one control each.
  if (unit.controls.length !== families.length) controlFailed = true;
};

/** @param {Viewport} vp @param {(typeof THEMES)[number]} theme */
const fidelityCell = async (vp, theme) => {
  if (!flag('--controls-only')) await coreCell(vp, theme);
  if (campaignArm === 'styles2d') await forced2dCell(vp, theme);
  if (campaignArm !== 'glref') return;
  if (!flag('--scenes-only')) await styleCell(vp, theme);
  await stateCell(vp, theme);
};

/**
 * k3st part 8, the `--jobs` parent: each cell of the matrix in a process of its own under `<out>/cells/<key>/`, its log
 * beside its record. The same command over the same `--out` resumes: `cellStep` keeps a cell that was read to its end or
 * that read against itself, and runs the rest again, the stopped attempt kept as `<key>.attempt-<n>`. The logs print whole
 * and the records merge in matrix order, so the claims and the exit are those of one process over the whole matrix.
 *
 * @param {number} n
 */
const fidelityJobs = async (n) => {
  const home = join(out, 'cells');
  mkdirSync(home, { recursive: true });
  /** @param {string} key @returns {import('./layout-budget/cells.mjs').CellRecord | null} */
  const held = (key) => {
    const path = join(home, key, 'run.json');
    return existsSync(path)
      ? /** @type {import('./layout-budget/cells.mjs').CellRecord} */ (readJson(path))
      : null;
  };
  /** @type {Set<import('node:child_process').ChildProcess>} */
  const children = new Set();
  process.once('exit', () => {
    for (const child of children) child.kill('SIGTERM');
  });
  const steps = matrix.map((cell) => {
    const step = cellStep(cell, held(cell.key), lock);
    if (step.step === 'refuse')
      return fatal(`${relative(ROOT, home)}: ${step.reason} — name a new --out`);
    const stopped = readdirSync(home).filter((d) => d.startsWith(`${cell.key}.attempt-`)).length;
    return { cell, keep: step.step === 'keep', stopped };
  });
  await pool(steps, n, async ({ cell, keep, stopped }) => {
    const dir = join(home, cell.key);
    if (keep) {
      cellRuns.push({ cell: cell.key, attempts: stopped + 1, kept: true, rc: null, seconds: 0 });
      log(`cell ${cell.key}: kept from an earlier run into ${relative(ROOT, out)}`);
      return;
    }
    const again = existsSync(dir);
    if (again) renameSync(dir, `${dir}.attempt-${String(stopped + 1)}`);
    mkdirSync(dir);
    const started = performance.now();
    const file = openSync(join(dir, 'run.log'), 'a');
    const child = spawn(
      process.execPath,
      [
        fileURLToPath(import.meta.url),
        ...cellArgv(argv, { cell: cell.key, build: lock.digests.build, out: dir }),
      ],
      { stdio: ['ignore', file, file] },
    );
    closeSync(file);
    children.add(child);
    const rc = await /** @type {Promise<number | null>} */ (
      new Promise((resolve, reject) => {
        child.once('error', reject);
        child.once('exit', resolve);
      })
    );
    children.delete(child);
    const seconds = Math.round((performance.now() - started) / 1000);
    cellRuns.push({
      cell: cell.key,
      attempts: stopped + (again ? 2 : 1),
      kept: false,
      rc,
      seconds,
    });
    log(`cell ${cell.key}: exit ${String(rc)} after ${String(seconds)} s`);
  });
  // The pool pushed them in the order they ended.
  const order = matrix.map((c) => c.key);
  cellRuns.sort((a, b) => order.indexOf(a.cell) - order.indexOf(b.cell));
  const cells = matrix.map((cell) => ({ cell, record: held(cell.key) }));
  for (const { cell } of cells)
    process.stdout.write(readFileSync(join(home, cell.key, 'run.log'), 'utf8'));
  // Read again: a child that graded another tree, or another cell, is refused as a held one is.
  for (const { cell, record } of cells) {
    const step = cellStep(cell, record, lock);
    if (step.step === 'refuse') throw new Error(step.reason);
  }
  const merged = mergeCells(cells);
  fidelityRecord.push(...merged.fidelity);
  batches.push(.../** @type {BatchRecord[]} */ (merged.batches));
  claims.push(.../** @type {Claim[]} */ (merged.claims));
  unread.push(...merged.unread);
  if (merged.controlFailed) controlFailed = true;
  if (merged.unfinished.length > 0)
    throw new Error(
      `cells not read to their end: ${merged.unfinished.join(', ')} (the same command runs each again unless it already read a failure)`,
    );
};

/**
 * g4d K3 C0 (untimed), per canvas and theme: the arm's isolated primitives, fans and whole views of the
 * shipped asset, each graded against the harness's own expectation; then each planted fault of the arm's
 * campaign (`arm-faults.ts` under the Canvas reference, `arm-glref.ts` under the GL positive), which
 * must be refused by its own predicate beyond its clean case. A timed renderer's failed cell is a fail
 * (exit 1); a fixture off its bounds, a fault graded clean or one refused by another predicate means the
 * instrument did not qualify (exit 3).
 */
const fidelity = async () => {
  if (PARTIAL)
    log(
      'fidelity: development run (--scenes-only, --controls-only, --theme, --views or a --viewport cut): never a qualification',
    );
  if (jobs !== null) await fidelityJobs(jobs);
  else
    for (const { viewport, theme } of cellsHere)
      await fidelityCell(
        /** @type {Viewport} */ (viewport),
        /** @type {(typeof THEMES)[number]} */ (theme),
      );
};

/** Development cuts of a fidelity run (never a qualification): one theme, some scene views, the scenes alone. */
const viewCut = value('--views')?.split(',');
const PARTIAL = fidelityPartial({
  scenesOnly: flag('--scenes-only'),
  controlsOnly: flag('--controls-only'),
  theme: themeCut,
  views: viewCut,
  viewports: list('--viewport'),
});

/** K3's whole scenes: the shipped assets this tree built, their in-situ subjects and the view script. */
const assets = loadAssets(ROOT);
const named = subjects(assets);
const sceneViews = views(named).filter((v) => viewCut === undefined || viewCut.includes(v.key));
/** k3st Y3 clear (S6): the matched compare, named `matched` in a `--views` cut. */
const MATCHED = 'matched';
const matchedHere = viewCut === undefined || viewCut.includes(MATCHED);
if (viewCut !== undefined && sceneViews.length + (matchedHere ? 1 : 0) !== viewCut.length)
  fatal(
    `--views names no scene view: ${viewCut.filter((k) => k !== MATCHED && !sceneViews.some((v) => v.key === k)).join(', ')}`,
  );

/**
 * One fidelity page factory: each call opens a page on `browser` at the cell's viewport and theme, recording its text calls,
 * and runs `run` over the K3 harness it builds there.
 *
 * @param {import('playwright').Browser} browser @param {keyof typeof VIEWPORTS} vp @param {'light' | 'dark'} theme
 * @param {(token: string) => number[]} gold
 */
const pageCases = (browser, vp, theme, gold) => {
  /**
   * @template T
   * @param {import('./layout-budget/arms.mjs').Arm} arm
   * @param {string | undefined} fault
   * @param {(h: import('./layout-budget/k3.mjs').Harness) => Promise<T[]>} run
   * @param {string} [sheet] glsheet's sheet placement (k3s)
   * @param {string} [dash] styles2d's dash route (k3st part 4c: `native`)
   * @returns {Promise<T[]>}
   */
  const cases = async (arm, fault, run, sheet, dash) => {
    const { context, page, cdp } = await newPage(
      browser,
      vp,
      // Every fidelity page records its text calls (K3c): the reference's and a candidate's alike.
      {
        arm,
        throttle: false,
        theme,
        record: true,
        ...(fault === undefined ? {} : { fault }),
        ...(sheet === undefined ? {} : { sheet }),
        ...(dash === undefined ? {} : { dash }),
      },
    );
    try {
      await opened(page, cdp, vp);
      /** @type {import('./layout-budget/k3.mjs').Harness} */
      const h = {
        page,
        arm,
        dpr: VIEWPORTS[vp].dpr,
        show: async (scene) => {
          const gen = await page.evaluate((s) => window.budget.showScene(s), scene);
          await drawn(page, gen);
          await sleep(100);
        },
        refuse: (message) => {
          throw new Refusal(message);
        },
        integrity: arm === 'canvas',
        gold,
        drawn: (gen) => drawn(page, gen),
        // K3d: one trusted touch step; the page logs the pointer events it delivers.
        touch: async (type, points) => {
          await cdp.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: points.map((p) => ({ x: p.x, y: p.y, id: p.id })),
          });
        },
        save: (name, bytes, ext = 'png') => {
          if (!flag('--shots')) return;
          const dir = join(
            out,
            'fidelity',
            `${String(vp)}-${theme}-${arm}${fault === undefined ? '' : `-${fault}`}${sheet === undefined ? '' : `-${sheet}`}`,
          );
          mkdirSync(dir, { recursive: true });
          writeFileSync(join(dir, `${name}.${ext}`), bytes);
        },
      };
      return await run(h);
    } finally {
      await context.close();
    }
  };
  return cases;
};

/** @param {Viewport} vp @param {(typeof THEMES)[number]} theme */
const coreCell = async (vp, theme) => {
  const cell = `${String(vp)} ${theme}${PARTIAL ? ' [development run]' : ''}`;
  const gold = themeGold(theme);
  const b = await batch(
    `fidelity ${campaignArm} ${cell}`,
    vp,
    1,
    async (browser) => {
      const cases = pageCases(browser, vp, theme, gold);
      /** @param {import('./layout-budget/k3.mjs').Harness} h @param {readonly number[]} phases */
      const primitives = async (h, phases) => {
        const results = [];
        for (const name of /** @type {(keyof typeof DIRECTIONS)[]} */ (Object.keys(DIRECTIONS)))
          for (const phase of phases) results.push(await primitiveCase(h, name, phase));
        return results;
      };
      /**
       * @param {import('./layout-budget/k3.mjs').Harness} h
       * @param {readonly (keyof typeof FANS)[]} kinds
       * @param {readonly number[]} phases
       */
      const fans = async (h, kinds, phases) => {
        const results = [];
        for (const kind of kinds)
          for (const phase of phases) results.push(await fanCase(h, kind, phase));
        return results;
      };
      const allFans = /** @type {(keyof typeof FANS)[]} */ (Object.keys(FANS));
      // The record names the gold every case of the cell graded against (k3u P10: `src/app.css`'s own).
      const tokens = { edge: gold('--graph-edge'), surface: gold('--surface-sunken') };
      // `--scenes-only`: a development run of the whole-scene part alone (never a qualification).
      const scenesOnly = flag('--scenes-only');
      const positives =
        scenesOnly || rosterOnly
          ? []
          : await cases(campaignArm, undefined, (h) => primitives(h, PHASES));
      const fanPositives =
        scenesOnly || rosterOnly
          ? []
          : await cases(campaignArm, undefined, (h) => fans(h, allFans, [0, 0.5]));
      // k3st tier I: the isolated roster, graded on the arms that draw the styles (`arms.mjs` `STYLED`).
      const roster = scenesOnly
        ? []
        : await cases(campaignArm, undefined, (h) => rosterCases(h, ROSTER_PHASES));
      // Whole scenes: the reference label sheet per view first, then the arm at the same views.
      const sheets = rosterOnly
        ? []
        : await cases('faults', 'labels-only', async (h) => {
            const out = [];
            for (const v of sceneViews) out.push(await sheetOf(h, assets, v));
            return out;
          });
      /**
       * @param {import('./layout-budget/k3.mjs').Harness} h @param {readonly string[]} keys
       * @param {readonly ({ width: number, height: number, rgba: ArrayLike<number> } | undefined)[]} [legacy] per view
       * @param {boolean} [labelled] a two-layer arm: its labels graded apart, its geometry read without them (K3c)
       */
      const scenes = async (h, keys, legacy = [], labelled = false) => {
        /** @type {Map<string, Set<string>>} */
        const pinned = new Map();
        const out = [];
        for (const [i, v] of sceneViews.entries())
          if (keys.includes(v.key))
            out.push(
              await sceneCase(h, assets, v, named, {
                sheet: sheets[i] ?? null,
                pinned,
                legacy: legacy[i] ?? null,
                labels: labelled ? { calls: sheets[i]?.calls ?? [] } : null,
              }),
            );
        return out;
      };
      // The Canvas 2D reference paints one canvas; every other arm holds its labels on a layer of their own.
      const labelled = campaignArm !== 'canvas';
      const everyView = sceneViews.map((v) => v.key);
      // Legacy compatibility (scientist-7 S2): a candidate's raw bytes against the Canvas 2D reference's
      // capture of each view, measured apart from the grade.
      const legacy =
        campaignArm === 'canvas' || rosterOnly
          ? []
          : await cases('canvas', undefined, async (h) => {
              const out = [];
              for (const v of sceneViews) out.push(await captureOf(h, assets, v));
              return out;
            });
      const scenePositives = rosterOnly
        ? []
        : await cases(campaignArm, undefined, (h) => scenes(h, everyView, legacy, labelled));
      // k3st Y3 clear (S6): the matched frames on the arms that draw the styles, each on a page of its own so the
      // frames hold one generation.
      /** @type {ReturnType<typeof clearVerdict>} */
      const matched = [];
      if (
        !rosterOnly &&
        matchedHere &&
        /** @type {readonly string[]} */ (STYLED).includes(campaignArm)
      ) {
        const roles = matchedViews(named);
        /** @param {import('./layout-budget/k3-scene.mjs').View} v */
        const frame = async (v) => {
          const [f] = await cases(campaignArm, undefined, async (h) => [
            await matchedFrame(h, assets, v),
          ]);
          if (f === undefined) throw new Error(`k3st: no matched frame for ${v.key}`);
          return f;
        };
        matched.push(
          ...clearVerdict({
            a: await frame(roles.a),
            again: await frame(roles.again),
            noop: await frame(roles.noop),
            cleared: await frame(roles.cleared),
            sticky: await frame(roles.sticky),
            fresh: await frame(roles.fresh),
          }),
        );
      }
      // k3s: the one-surface positive's detached sheet, on the views no gesture or resize reaches it in.
      const stillViews = sceneViews
        .filter((v) => v.touch === undefined && v.resize === undefined)
        .map((v) => v.key);
      const detached =
        campaignArm === 'glsheet'
          ? (
              await cases('glsheet', undefined, (h) => scenes(h, stillViews, [], true), 'detached')
            ).map((c) => ({ ...c, key: `detached:${c.key}` }))
          : [];
      // K3e: a GL arm's submissions follow its instances (the Canvas 2D reference submits none).
      /** @param {import('./layout-budget/k3.mjs').Harness} h */
      const inventories = async (h) => {
        const results = [];
        for (const kind of INVENTORY) results.push(await inventoryCase(h, kind));
        return results;
      };
      const inventory =
        campaignArm === 'canvas' || rosterOnly
          ? []
          : await cases(campaignArm, undefined, inventories);
      /** @type {{ fault: string, expect: string | null, roster: string[], landed?: (c: object, clean: object) => boolean, manifest?: string[], cases: { name: string, phase: number, faults: string[], marks: Map<string, number[]> }[] }[]} */
      const controls = [];
      // k3u part 5 (scientist-9 r3 R5): each control's roster — every case its table declares at this cell.
      /** @param {readonly string[]} names @param {readonly number[]} phases */
      const rosterOf = (names, phases) =>
        names.flatMap((n) => phases.map((p) => `${n}@${String(p)}`));
      // k3s S5: every key a table names stays on its roster, so a key no view carries reads VACUOUS.
      /** @param {readonly string[]} keys */
      const viewRoster = (keys) => rosterOf(keys, [0]);
      if (campaignArm === 'canvas') {
        for (const [fault, expect] of Object.entries(scenesOnly ? {} : K3_CONTROLS))
          controls.push({
            fault,
            expect: expect.source,
            roster: rosterOf(Object.keys(DIRECTIONS), [0, 0.5]),
            cases: await cases('faults', fault, (h) => primitives(h, [0, 0.5])),
          });
        for (const [fault, spec] of Object.entries(K3_SCENE_CONTROLS))
          controls.push({
            fault,
            expect: spec.expect.source,
            roster: viewRoster(spec.views),
            cases: (await cases('faults', fault, (h) => scenes(h, spec.views))).map((c) => ({
              name: c.key,
              phase: 0,
              faults: c.faults,
              marks: c.marks,
            })),
          });
        for (const [fault, spec] of Object.entries(scenesOnly ? {} : K3_FAN_CONTROLS)) {
          // A control registered for some canvases alone (the mirrored-fan positive: DPR 1, k3u part 5).
          if ('viewports' in spec && !spec.viewports.includes(String(vp))) continue;
          controls.push({
            fault,
            expect: spec.expect === null ? null : spec.expect.source,
            roster: rosterOf(spec.fans, [0, 0.5]),
            ...('landed' in spec ? { landed: spec.landed } : {}),
            cases: await cases('faults', fault, (h) =>
              fans(h, /** @type {(keyof typeof FANS)[]} */ (spec.fans), [0, 0.5]),
            ),
          });
        }
      }
      // K3c–K3e: the label predicates, the gesture previews and the GL-only defects are qualified on the GL
      // positive, whose own layers take the plants; so is the mirrored-fan positive on every canvas (k3u part 5).
      // k3s: the sheet controls are qualified on the one-surface positive, whose own transfer takes the plants.
      if (campaignArm === 'glsheet')
        for (const [fault, spec] of Object.entries(K3_SHEET_CONTROLS))
          controls.push({
            fault,
            expect: spec.expect.source,
            roster: viewRoster(spec.views),
            ...('landed' in spec ? { landed: spec.landed } : {}),
            cases: (await cases('glsheet', fault, (h) => scenes(h, spec.views, [], true))).map(
              (c) => ({ name: c.key, phase: 0, faults: c.faults, marks: c.marks, plant: c.plant }),
            ),
          });
      if (campaignArm === 'glref') {
        for (const [fault, spec] of Object.entries({ ...K3_LABEL_CONTROLS, ...K3_GL_CONTROLS }))
          controls.push({
            fault,
            expect: spec.expect.source,
            roster: viewRoster(spec.views),
            cases: (await cases('glref', fault, (h) => scenes(h, spec.views, [], true))).map(
              (c) => ({ name: c.key, phase: 0, faults: c.faults, marks: c.marks }),
            ),
          });
        for (const [fault, expect] of Object.entries(K3_INVENTORY_CONTROLS))
          controls.push({
            fault,
            expect: expect.source,
            roster: rosterOf(
              INVENTORY.map((k) => `inventory-${k}`),
              [0],
            ),
            cases: (await cases('glref', fault, inventories)).map((c) => ({
              name: c.name,
              phase: 0,
              faults: c.faults,
              marks: c.marks,
            })),
          });
        for (const [fault, spec] of Object.entries(scenesOnly ? {} : K3_GL_FAN_CONTROLS))
          controls.push({
            fault,
            expect: null,
            roster: rosterOf(spec.fans, [0, 0.5]),
            landed: spec.landed,
            cases: await cases('glref', fault, (h) =>
              fans(h, /** @type {(keyof typeof FANS)[]} */ ([...spec.fans]), [0, 0.5]),
            ),
          });
      }
      return {
        positives,
        fanPositives,
        roster: roster.map(({ band: _band, ...c }) => ({ ...c, bandWorst: _band.worst })),
        inventory,
        scenePositives: [...scenePositives, ...detached].map(
          ({ image: _image, inputs: _inputs, ...c }) => ({
            ...c,
            name: c.key,
            phase: 0,
            integrity: null,
          }),
        ),
        controls,
        matched,
        ...tokens,
      };
    },
    { untimed: true },
  );
  const unit = b.units[0];
  if (unit === undefined || isRefused(unit) || readingOf(b) !== 'read')
    return unitless(`fidelity ${campaignArm} ${cell}`, b);
  fidelityRecord.push({ arm: campaignArm, viewport: vp, theme, ...unit });
  for (const c of unit.positives)
    log(
      `fidelity ${campaignArm} ${cell} ${c.name} phase ${String(c.phase)}${c.heldOut ? ' (held out)' : ''}: ${c.faults.length === 0 ? 'pass' : c.faults.join('; ')} (capture ${String(c.integrity)}; repeat ${String(c.repeat)}; band worst ${String(c.band.worst)} at ${JSON.stringify(c.band.worstAt)}; width ${Math.max(...c.slabs.map((s) => s.width)).toFixed(3)}, centre ${Math.max(...c.slabs.map((s) => s.centre)).toFixed(3)}; head ${c.head.error.toFixed(2)}/${c.head.limit.toFixed(2)} ${c.head.centroid.toFixed(3)}; dots ${c.dots.map((d) => `${d.m.error.toFixed(2)}/${d.m.limit.toFixed(2)} ${d.m.centroid.toFixed(3)}`).join(', ')})`,
    );
  // K3b: the mixing space, calibrated per orientation on opposite half-covered pixel lines: the mean of
  // the two halves' codes must sit within 1 code of the fg/bg midpoint, else alpha recovery is unread.
  const edgeToken = unit.edge;
  const surfaceToken = unit.surface;
  /** @type {string[]} */
  const unmixed = [];
  // A roster-alone positive draws no half-covered line pair: its mixing reads unread (an arm blending off the codes'
  // scale is expected, untested, to read off on the roster's own masses).
  if (rosterOnly)
    log(
      `fidelity ${campaignArm} ${cell} mixing: unread — the roster alone draws no half-covered line pair`,
    );
  for (const orient of rosterOnly ? [] : /** @type {const} */ (['h', 'v'])) {
    const all = unit.positives.flatMap((c) => c.halves.filter((h) => h.orient === orient));
    /** @param {0 | 1} side */
    const meanOf = (side) => {
      const rows = all.filter((h) => h.side === side);
      return rows.length === 0
        ? null
        : [0, 1, 2].map((c) => rows.reduce((s, r) => s + (r.mean[c] ?? 0), 0) / rows.length);
    };
    const [low, high] = [meanOf(0), meanOf(1)];
    if (low === null || high === null) {
      unmixed.push(`${orient}: no pair of opposite half-covered lines`);
      continue;
    }
    const off = Math.max(
      ...[0, 1, 2].map((c) =>
        Math.abs(
          ((low[c] ?? 0) + (high[c] ?? 0)) / 2 - ((edgeToken[c] ?? 0) + (surfaceToken[c] ?? 0)) / 2,
        ),
      ),
    );
    log(
      `fidelity ${campaignArm} ${cell} mixing ${orient}: halves read ${low.map((v) => v.toFixed(1)).join(',')} / ${high.map((v) => v.toFixed(1)).join(',')}, pair mean ${off.toFixed(2)} codes off the midpoint`,
    );
    if (off > 1) unmixed.push(`${orient}: ${off.toFixed(2)} codes off`);
  }
  if (unmixed.length > 0) {
    log(`fidelity ${campaignArm} ${cell}: input: mixing — ${unmixed.join('; ')}`);
    controlFailed = true;
  }
  for (const c of unit.fanPositives)
    log(
      `fidelity ${campaignArm} ${cell} fan ${c.name} phase ${String(c.phase)}: ${c.faults.length === 0 ? 'pass' : c.faults.slice(0, 6).join('; ')} (golds ${String(c.golds)}, reversed slots ${JSON.stringify(c.assignment)}, ${String(c.measured)} slabs measured; repeat ${String(c.repeat)}; band worst ${String(c.band.worst)}; tips ${c.tips.map((t) => `${t.end} ${t.error.toFixed(2)}/${t.limit.toFixed(2)} ${t.centroid.toFixed(3)}`).join(', ')})`,
    );
  for (const c of unit.scenePositives)
    log(
      `fidelity ${campaignArm} ${cell} scene ${c.key}: ${c.rest === 'capped' ? 'rest: capped (unresolved)' : c.faults.length === 0 ? 'pass' : c.faults.slice(0, 6).join('; ')}${c.rest === 'capped' && c.faults.length > 0 ? ` [${c.faults.slice(0, 6).join('; ')}]` : ''} (camera off ${c.cameraOff.toExponential(1)}; repeat ${String(c.repeat)}${c.rest === 'capped' ? ', sampled agreement only' : ''}; band worst ${String(c.band.worst)} over ${String(c.band.solid)} solid px, ${String(c.exempted)} exempt, ${String(c.band.gaps)} misses on a gap, ${String(c.band.unresolved)} unresolved; ${String(c.measured)} subject slabs, ${String(c.tips)} tips${c.subjectFan === null ? '' : `, read under fan ${c.subjectFan}`}${c.unmeasured.length === 0 ? '' : `; unmeasured: ${c.unmeasured.join('; ')}`}${c.labels === null ? '' : `; labels: sheet ${c.labels.sheet.length === 0 ? 'equal' : 'OFF'}, calls ${c.labels.calls.length === 0 ? 'equal' : 'OFF'}, composite ${c.labels.composite === null ? 'unread' : `${String(c.labels.composite.differ)} px differ from the native overlay, ${String(c.labels.composite.over)} past 1 code (worst ${String(c.labels.composite.worst)})`}`}${c.response === null ? '' : `; response frame: ${String(c.response.differ)} px differ from the capture, ${String(c.response.over)} past 1 code (worst ${String(c.response.worst)})`}${c.pose === null ? '' : `; fixed pose: ${String(c.pose.dots)} dot px compared, label sheet ${c.pose.sheet}, calls ${c.pose.calls}`}${c.compatibility === null ? '' : `; legacy: ${String(c.compatibility.differ)} px differ from the Canvas 2D capture by up to ${String(c.compatibility.worst)} codes`})`,
    );
  for (const c of unit.inventory)
    log(
      `fidelity ${campaignArm} ${cell} ${c.name}: ${c.faults.length === 0 ? 'pass' : c.faults.join('; ')} (submitted vertices without, with, with its twin: ${c.counts.map(String).join(', ')})`,
    );
  for (const c of unit.matched)
    log(
      `fidelity ${campaignArm} ${cell} matched ${c.name}: ${c.instrument.length > 0 ? `instrument unresolved — ${c.instrument.join('; ')}` : c.faults.length === 0 ? 'pass' : c.faults.join('; ')}`,
    );
  if (unit.matched.length === 0 && matchedHere && !rosterOnly)
    log(
      `fidelity ${campaignArm} ${cell} matched: unmeasured — arm ${campaignArm} draws no styles (k3st)`,
    );
  /** @param {Record<string, number | null>} w */
  const worstOf = (w) =>
    Object.entries(w)
      .map(([k, v]) => `${k} ${v === null ? '-' : v.toFixed(3)}`)
      .join(', ');
  for (const c of unit.roster)
    log(
      `fidelity ${campaignArm} ${cell} ${c.name} phase ${String(c.phase)}${c.heldOut ? ' (held out)' : ''}: ${c.faults.length === 0 ? 'pass' : c.faults.slice(0, 6).join('; ')}${c.measured.length === 0 ? '' : ` [measured, ungraded: ${c.measured.slice(0, 4).join('; ')}]`} (fan ${c.option}; repeat ${String(c.repeat)}; camera off ${c.cameraOff.toExponential(1)}; band worst ${String(c.bandWorst)}; read ${Object.entries(
        c.read,
      )
        .map(([k, v]) => `${String(v)} ${k}`)
        .join(
          ', ',
        )}; worst ${worstOf(c.worst)}; ${String(c.pieces)} pieces, ${String(c.hidden.length)} predeclared hidden, ${String(c.unresolved.length)} unresolved${c.unresolved.length === 0 ? '' : ` [${c.unresolved.slice(0, 6).join(', ')}]`})`,
    );
  const rosterNote =
    unit.roster.length === 0
      ? ''
      : `; roster: ${String(unit.roster.reduce((n, c) => n + c.pieces - c.hidden.length - c.unresolved.length, 0))} pieces measured, ${String(unit.roster.reduce((n, c) => n + c.hidden.length, 0))} predeclared hidden (each terminal piece under its head among them), ${String(unit.roster.reduce((n, c) => n + c.unresolved.length, 0))} unresolved (own strike or sibling)${unit.roster[0]?.styled === true ? '' : ', styles measured, ungraded'}`;
  const pixelCases = [
    ...unit.positives,
    ...unit.fanPositives,
    ...unit.roster,
    ...unit.scenePositives,
  ];
  /** Every graded case: the captures, then the inventory (no capture). @type {{ name: string, phase: number, faults: string[], off: ReadonlySet<number>, rest?: 'observed' | 'capped' }[]} */
  const cases = [...pixelCases, ...unit.inventory, ...unit.matched];
  const failed = cases.filter((c) => c.faults.length > 0);
  // A control fires only beyond its clean case (same fixture, phase and cell; `beyondClean`, scientist-7
  // S4): a reference that already misses a predicate there cannot vouch for that predicate's firing.
  for (const control of unit.controls) {
    const expect = control.expect;
    const { graded, missed, vacuous, uncorroborated } = gradeControl(control, cases);
    log(
      `fidelity control ${cell} ${control.fault}: ${String(graded.length - missed.length)}/${String(graded.length)} ${expect === null ? 'passed as legal' : `refused by /${expect}/ beyond the clean case`}${missed.length === 0 ? '' : ` — MISSED ${missed.map(({ c, fired }) => `${c.name}@${String(c.phase)} [${fired.slice(0, 4).join('; ') || 'nothing beyond the clean case'}]`).join(', ')}`}${vacuous.length === 0 ? '' : ` — VACUOUS: ${vacuous.join('; ')}`}${uncorroborated.length === 0 ? '' : ` — uncorroborated (reported; MAIN rules): ${uncorroborated.join(', ')}`}`,
    );
    if (missed.length > 0 || vacuous.length > 0) controlFailed = true;
  }
  // Every control its tables register at this cell ran (the canvas-bound ones on their canvases alone).
  const fanControlsHere = Object.values(K3_FAN_CONTROLS).filter(
    (spec) => !('viewports' in spec) || spec.viewports.includes(String(vp)),
  ).length;
  if (
    campaignArm === 'canvas' &&
    unit.controls.length !==
      Object.keys(K3_SCENE_CONTROLS).length +
        (flag('--scenes-only') ? 0 : Object.keys(K3_CONTROLS).length + fanControlsHere)
  )
    controlFailed = true;
  if (campaignArm === 'glsheet' && unit.controls.length !== Object.keys(K3_SHEET_CONTROLS).length)
    controlFailed = true;
  // k3s (scientist-11 A7): the detached leg holds every still view, named apart, never folded into the count.
  if (campaignArm === 'glsheet') {
    const detachedHere = unit.scenePositives.filter((c) => c.key.startsWith('detached:')).length;
    const still = sceneViews.filter((v) => v.touch === undefined && v.resize === undefined).length;
    if (detachedHere !== still) {
      log(
        `fidelity ${campaignArm} ${cell}: the detached leg graded ${String(detachedHere)} of ${String(still)} still views`,
      );
      controlFailed = true;
    }
  }
  if (
    campaignArm === 'glref' &&
    unit.controls.length !==
      Object.keys(K3_LABEL_CONTROLS).length +
        Object.keys(K3_GL_CONTROLS).length +
        Object.keys(K3_INVENTORY_CONTROLS).length +
        (flag('--scenes-only') ? 0 : Object.keys(K3_GL_FAN_CONTROLS).length)
  )
    controlFailed = true;
  const summary = `${String(cases.length - failed.length)}/${String(cases.length)} cases within K3's bounds`;
  if (campaignArm === 'canvas') {
    // The Canvas 2D reference, three readings kept apart (scientist-7 S2). Repeatability — A/A and its
    // backing, the capture path every other verdict rests on — must hold. Its accuracy against the ideal
    // is measured and never read as a pass: K3's positives are A/A + an independent GL rasterizer
    // (`glref`), and the same ideal + bounds grade every candidate (S5). Legacy compatibility is each
    // candidate's own row, measured against this arm's captures.
    const path = pixelCases.filter(
      (c) => c.repeat !== 0 || (c.integrity !== null && c.integrity !== 0),
    );
    if (path.length > 0) controlFailed = true;
    // k3u P6: the reference draws on demand; a view it never let rest leaves every comparison unresolved.
    const restless = unit.scenePositives.filter((c) => c.rest === 'capped');
    if (restless.length > 0) {
      log(
        `fidelity canvas ${cell}: input: rest capped on ${restless.map((c) => c.key).join(', ')}`,
      );
      controlFailed = true;
    }
    recordClaim(
      `C0 canvas repeatability ${cell}`,
      {
        verdict: path.length === 0 ? 'pass' : 'fail',
        control: true,
        summary: `${String(cases.length - path.length)}/${String(cases.length)} cases byte-equal on a second showing and to their backing${path.length === 0 ? '' : `; off: ${path.map((c) => `${c.name}@${String(c.phase)} repeat ${String(c.repeat)}, backing ${String(c.integrity)}`).join(', ')}`}`,
      },
      true,
    );
    recordClaim(
      `C0 canvas nominal accuracy ${cell}`,
      {
        verdict: 'measured',
        control: true,
        summary: `${summary} (the ideal; ungraded); off the ideal: ${failed.map((c) => `${c.name}@${String(c.phase)} [${[...new Set(c.faults.map(faultKey))].slice(0, 3).join('; ')}]`).join(', ') || 'none'}`,
      },
      true,
    );
    return;
  }
  const read = c0Verdict(cases, unmixed.length);
  const verdict = read.verdict;
  const counts = c0Counts(campaignArm, verdict);
  if (counts.instrument) controlFailed = true;
  recordClaim(
    `C0 ${campaignArm} ${rosterOnly ? 'roster' : 'primitives, fans + scenes'} ${cell}`,
    {
      verdict,
      control: counts.control,
      summary: `${c0Summary(cases, read)}${rosterNote}${rosterOnly ? `; unmeasured on a roster-alone arm: its layer set (read on whole scenes alone)${/** @type {readonly string[]} */ (OWN_FIT).includes(campaignArm) ? ", its camera (the arm's own frameFull fit)" : ''}` : ''}`,
    },
    true,
  );
  if (rosterOnly) return;
  const compat = unit.scenePositives.filter((c) => c.compatibility !== null);
  recordClaim(
    `C0 ${campaignArm} legacy compatibility ${cell}`,
    {
      verdict: 'measured',
      control: true,
      summary: `raw bytes against the Canvas 2D capture, per view: ${compat.map((c) => `${c.key} ${String(c.compatibility?.differ)} px ≤ ${String(c.compatibility?.worst)} codes`).join(', ') || 'none captured'}`,
    },
    true,
  );
};

/**
 * The pilot's scheduling-path preflight (scientist-2 r5 E5b), per arm in its own batch: a clean
 * zoom run valid end to end; the late-final control's update made once per leg, presented as its
 * leg's last frame after a graded interval over 50 ms (b2r R3, R5); the P1 binding witness — the once-only
 * span on each leg's first owned draw, a repeated span on every owned draw; three selections whose
 * requested generation is never shown, each refused `content: generation <g> never drawn`. Any
 * failed witness: the controls did not fire (exit 3) and the pairs never run.
 *
 * @param {Viewport} vp
 * @param {string} arm
 * @param {Schedule} schedule
 * @param {{ deadline?: number, c2?: boolean }} [options] the batch's (c2r R4)
 */
const pathPreflight = async (vp, arm, schedule, options = {}) => {
  /** @type {string[]} */
  const faults = [];
  /** @type {string[]} */
  const witness = [];
  const check = await batch(
    `pilot controls ${arm}`,
    vp,
    1,
    async (browser, period) => {
      const expected = expectedInput('zoom', schedule);
      /**
       * c2i G12: every zoom run's legs read the per-leg floor, each leg's line kept (the sender's lag beside it).
       *
       * @param {string} name
       * @param {GestureRun} run
       * @returns {string[]} the run's input faults
       */
      const keep = (name, run) =>
        run.windows.flatMap((w, i) => {
          const fault = legFault(w, /** @type {Locked} */ (expected[i]), period, i);
          const sent = run.sent[i];
          witness.push(
            `${name} leg ${String(i)}: ${String(w.moves)} moves, ${String(w.ticks)} ticks over ${w.span.toFixed(0)} ms, ${String(w.rate?.toFixed(1))} ticks/s, max gap ${String(w.maxGap?.toFixed(1))} ms, ${String(w.longGaps)} gaps >= T, sender lag ${String(sent?.worst.toFixed(1))} ms (${String(sent?.late)} late); per leg ${fault ?? 'pass'}`,
          );
          return fault === null ? [] : [fault];
        });
      const zoom = (/** @type {Record<string, number>} */ control) =>
        b2Run(browser, vp, 'zoom', schedule, { arm, period, control });
      const clean = await zoom({});
      keep('clean', clean);
      try {
        intervalsOf(clean, expected, period);
      } catch (cause) {
        if (!(cause instanceof Refusal)) throw cause;
        faults.push(`clean run refused: ${cause.message}`);
      }
      const late = await zoom({ finalLate: 200 });
      keep('late', late);
      try {
        // b2r R5: per leg, the late draw presented last and the graded interval before it over 50 ms.
        const graded = intervalsOf(late, expected, period);
        faults.push(...lateFaults(late, graded, 200).map((f) => `late final ${f}`));
      } catch (cause) {
        if (!(cause instanceof Refusal)) throw cause;
        faults.push(`late final refused: ${cause.message}`);
      }
      // The binding witness rides the pilot's own gesture: a Cytoscape pan from the centre starts on
      // a concept, which it never pans, and its release selects it (pilot15 leg 0: the old view, then
      // the focus at zoom 1).
      const bound = await b2Run(browser, vp, 'zoom', schedule, {
        arm,
        period,
        busy: 40,
        control: { firstLate: 200 },
      });
      faults.push(...keep('binding', bound).map((f) => `binding input: ${f}`));
      faults.push(...bindingFaults(bound, { once: 200, every: 40 }).map((f) => `binding ${f}`));
      for (let k = 0; k < 3; k++) {
        try {
          await pilotSelection(browser, vp, arm, schedule, { control: { phantom: 1 } });
          faults.push(`missing frame ${String(k)}: a latency, not a refusal`);
        } catch (cause) {
          if (!(cause instanceof Refusal)) throw cause;
          if (!/^content: generation \d+ never drawn$/u.test(cause.message))
            faults.push(`missing frame ${String(k)}: ${cause.message}`);
        }
      }
    },
    options,
  );
  if (options.c2 === true && check.units.length === 0) return check;
  if (check.units.length === 0) faults.push(`never ran (${check.status})`);
  for (const unit of check.units) if (isRefused(unit)) faults.push(`refused: ${unit.refused}`);
  recordClaim(`control pilot paths ${arm}`, {
    verdict: faults.length === 0 ? 'fail' : 'pass',
    control: true,
    reasons: witness,
    summary:
      faults.length === 0
        ? 'clean run valid; late update once per leg, in its window; spans bound; 3/3 missing frames refused'
        : faults.join('; '),
  });
  if (faults.length > 0) {
    controlFailed = true;
    log(`CONTROL DID NOT FIRE: control pilot paths ${arm} — ${faults.slice(0, 4).join('; ')}`);
  }
  return check;
};

/** The paired pilot (scientist-2 r3 M6, r4 D10): MAIN's renderer against the Cytoscape adapter. */
const pilot = async () => {
  const vp = /** @type {Viewport} */ (375);
  const schedule = await pinchSchedule(vp);
  if (schedule === null) {
    stopRule = {
      decision:
        'stop: inconclusive: calibration (never admitted, or its lock failed the generator floor)',
      reasons: [],
      pairs: [],
    };
    log(`pilot: ${String(stopRule['decision'])}`);
    return;
  }
  schedules[vp] = schedule;
  log(`pinch schedule 375: out ×${schedule.out.toFixed(3)}, in ×${schedule.in.toFixed(3)}`);
  await clockControlled(vp, '375');
  await layersControlled(vp, '375');
  if (controlFailed) return;
  for (const arm of pilotArms) await pathPreflight(vp, arm, schedule);
  if (controlFailed) return;
  // Preflight, one untimed instance per arm: the opioid-therapy tap must select it, and both arms
  // must draw the same full view and the same focus (concepts, lines, the subject's block).
  /** @type {Record<string, { fullWorkload: unknown, focusWorkload: unknown }>} */
  const parity = {};
  for (const arm of pilotArms) {
    const check = await batch(`pilot preflight ${arm}`, vp, 1, (browser) =>
      pilotSelection(browser, vp, arm, schedule),
    );
    const unit = check.units[0];
    if (check.period === null) continue;
    if (unit === undefined || isRefused(unit))
      fatal(
        `pilot: the opioid-therapy tap does not select it in the ${arm} arm (${JSON.stringify(unit)})`,
      );
    parity[arm] = { fullWorkload: unit.fullWorkload, focusWorkload: unit.focusWorkload };
  }
  /** @param {unknown} w */
  const shape = (w) => {
    const x = /** @type {{ concepts?: number, lines?: number, block?: number } | null} */ (w);
    return JSON.stringify([x?.concepts, x?.lines, x?.block]);
  };
  const a = parity[campaignArm];
  const b = parity['cytoscape'];
  if (
    a &&
    b &&
    (shape(a.fullWorkload) !== shape(b.fullWorkload) ||
      shape(a.focusWorkload) !== shape(b.focusWorkload))
  )
    fatal(`pilot: the arms draw different content (${JSON.stringify(parity)})`);
  /** @type {Record<string, { arm: string, zoom: GestureRun | Refused, selection: Ends | Refused, period: number, pair: number, graded: Readings }[]>} */
  const arms = Object.fromEntries(pilotArms.map((a) => [a, []]));
  /** @type {{ pair: number, status: string, matched: boolean | null, whole: boolean, refusals: string[] }[]} */
  const pairs = [];
  for (let pair = 0; pair < n(PLAN.pilotPairs); pair++) {
    const order = pair % 2 === 0 ? pilotArms : [...pilotArms].reverse();
    const b2 = await batch(
      `pilot pair ${String(pair + 1)} ${order.join('→')}`,
      vp,
      2,
      async (browser, period, i) => {
        const arm = /** @type {string} */ (order[i]);
        /** @type {GestureRun | Refused} */
        let zoom;
        try {
          zoom = await b2Run(browser, vp, 'zoom', schedule, { arm, period });
        } catch (cause) {
          if (!(cause instanceof Refusal)) throw cause;
          zoom = refusal(cause);
        }
        /** @type {Ends | Refused} */
        let selection;
        try {
          selection = (await pilotSelection(browser, vp, arm, schedule)).ends;
          if (isRefused(selection.r)) selection = selection.r;
        } catch (cause) {
          if (!(cause instanceof Refusal)) throw cause;
          selection = refusal(cause);
        }
        return { arm, zoom, selection, period };
      },
    );
    const units =
      /** @type {{ arm: string, zoom: GestureRun | Refused, selection: Ends | Refused, period: number }[]} */ (
        b2.units.filter((u) => !isRefused(u))
      );
    // Every validity check first, the window grader's included; then a pair counts only whole
    // (D10, scientist-2 r5 E4): admitted, both arms valid, and their camera trajectories matched —
    // each leg's end level within 0.1 of the log range.
    const graded = units.map((u) => {
      if (isRefused(u.zoom)) return { arm: u.arm, refused: u.zoom.refused };
      try {
        return {
          arm: u.arm,
          ...intervalsOf(u.zoom, expectedInput('zoom', schedule), u.period),
        };
      } catch (cause) {
        if (!(cause instanceof Refusal)) throw cause;
        return { arm: u.arm, refused: cause.message };
      }
    });
    const refusals = [
      ...graded.flatMap((g) => ('refused' in g ? [`${g.arm} zoom: ${String(g.refused)}`] : [])),
      ...units.flatMap((u) =>
        isRefused(u.selection) ? [`${u.arm} selection: ${u.selection.refused}`] : [],
      ),
    ];
    const valid =
      (b2.status === 'ok' || noAdmission) && units.length === 2 && refusals.length === 0;
    /** @type {boolean | null} */
    let matched = null;
    if (valid) {
      const [x, y] = units.map((u) => /** @type {GestureRun} */ (u.zoom).levels ?? []);
      matched =
        (x ?? []).length > 0 &&
        (x ?? []).every(
          (l, k) =>
            l !== null && y?.[k] != null && Math.abs(l - /** @type {number} */ (y[k])) <= 0.1,
        );
    }
    const whole = valid && matched === true;
    if (whole)
      for (const [k, u] of units.entries())
        arms[u.arm]?.push({ ...u, pair, graded: /** @type {Readings} */ (graded[k]) });
    pairs.push({ pair, status: b2.status, matched, whole, refusals });
  }
  for (const [arm, runs] of Object.entries(arms)) {
    const period = runs[0]?.period ?? PERIOD.nominal;
    const graded = runs.map((r) => r.graded);
    // b2r R1: the scoring vector keeps each frozen leg's span; the delays are reported alone.
    const clusters = graded.filter((g) => scored(g).length > 0).map(scored);
    const intervals = graded.flatMap((g) => g.intervals);
    const delays = delayReport(graded);
    const picked = runs.flatMap((r) => (isRefused(r.selection) ? [] : [r.selection]));
    // b3s S12: the stop rule reads the first motion alone; the finished move is reported beside it.
    const selections = sampleOf(picked, 'r');
    const finishes = sampleOf(picked, 'm');
    const drawMs = runs.flatMap((r) => (isRefused(r.zoom) ? [] : r.zoom.drawMs));
    /** @param {number[]} xs */
    const spread = (xs) =>
      xs.length === 0
        ? null
        : { p50: quantile(xs, 0.5), p95: quantile(xs, 0.95), max: Math.max(...xs) };
    const iv = spread(intervals);
    const ci =
      clusters.length === 0
        ? null
        : {
            p95: clusterBootstrap(clusters, (all) => quantile(all, 0.95), { seed: SEED }),
            missed: clusterBootstrap(clusters, (all) => missedFraction(all, period), {
              seed: SEED + 1,
            }),
          };
    const selectionBounds =
      selections.length === 0
        ? null
        : { p95: quantileClaim(selections, 0.95, 200), p50: quantileClaim(selections, 0.5, 100) };
    const frozen = graded.reduce((sum, g) => sum + g.frozen.length, 0);
    const missedAll = missedFraction(clusters.flat(), period);
    /** @param {{ p50: number, p95: number, max: number } | null} s */
    const ms3 = (s) =>
      s === null ? '-' : `${s.p50.toFixed(1)} / ${s.p95.toFixed(1)} / ${s.max.toFixed(1)} ms`;
    recordClaim(`pilot ${arm}`, {
      verdict: 'pilot',
      runs: runs.length,
      intervals: iv === null ? null : { ...iv, missed: missedAll, ci },
      frozen,
      delays,
      selection: selections,
      finished: finishes,
      selectionBounds,
      drawMs: spread(drawMs),
      summary:
        `${String(runs.length)} runs in whole pairs; zoom intervals ` +
        (iv === null
          ? '-'
          : `p50 ${iv.p50.toFixed(1)} / p95 ${iv.p95.toFixed(1)} / max ${iv.max.toFixed(1)} ms, missed ${(100 * missedAll).toFixed(1)} %`) +
        `, frozen legs ${String(frozen)}; delays measured, never graded: recognition ${ms3(delays.recognition.pooled)}, final ${ms3(delays.final.pooled)}${delays.final.unconfirmed > 0 ? ` (${String(delays.final.unconfirmed)} unconfirmed)` : ''}; selection's first motion ${selections.length === 0 ? '-' : selections.map((s) => s.toFixed(0)).join(', ')} ms, finished move (measured) ${finishes.length === 0 ? '-' : finishes.map((s) => s.toFixed(0)).join(', ')} ms; draw p95 ${drawMs.length === 0 ? '-' : quantile(drawMs, 0.95).toFixed(1)} ms`,
    });
    if (arm === campaignArm) {
      // The stop rule (D10, b2r R5): investigate rather than start the campaign if MAIN's renderer shows a frame gap
      // over 50 ms or a frozen leg, a lower confidence limit past a B2 or B3 target, or fewer whole pairs than planned;
      // otherwise the campaign runs whatever the point estimates say. No delay stops it.
      const reasons = pilotReasons({
        readings: graded,
        ci,
        selection: selectionBounds,
        whole: pairs.filter((p) => p.whole).length,
        planned: n(PLAN.pilotPairs),
      });
      stopRule = {
        decision: reasons.length === 0 ? 'proceed' : 'stop: investigate',
        reasons,
        pairs,
      };
      log(
        `pilot stop rule: ${String(stopRule['decision'])}${reasons.length === 0 ? '' : ` — ${reasons.join('; ')}`}`,
      );
    }
  }
};

/** g4d K4's record: the schedule, every block as run, the reading. @type {Record<string, unknown> | null} */
let c2Record = null;
/**
 * @typedef {{ slot: string, attempt: number, order: readonly string[] | null, start: string, end: string,
 *   code: BatchCode, status: string, cls: string, reason: string | null, before: Admission | null,
 *   after: Admission | null, afterReal: Admission | null, planted: boolean, modes: (string | null)[] | null,
 *   contention: unknown, settle: unknown, gpu: unknown, period: number | null,
 *   units: { arm: unknown, refused?: unknown }[], sealed: string | null }} JournalRow
 * @typedef {{ version: 1, session: number, pid: number, state: 'running' | 'completed' | 'terminal' | 'diagnostic',
 *   manifest: Record<string, unknown>, entered: string, until: number | null, capMs: number,
 *   plant: typeof plant, preflights: JournalRow[], slots: JournalRow[],
 *   terminal: { reason: string, exit: number, restart: boolean, slot: string, detail: string } | null,
 *   diagnostics?: unknown, reading?: unknown, overhead?: unknown }} C2Run
 */
/** The open C2 session (c2r R5, R6). @type {{ k: number, dir: string, run: C2Run, checkpoint: () => void } | null} */
let c2Session = null;
/** Read through a call: `c2()` assigns it, which top-level narrowing cannot see. */
const openSession = () => c2Session;
/** A C2 session's own exit: 3 for a `control` terminal or a missed plant, 2 for any other terminal (c2r R6, R8). @type {number | null} */
let c2Exit = null;
/** c2r R8: whether the plant landed, else what its slot read instead. */
const planting = /** @type {{ hit: boolean, miss: string | null }} */ ({ hit: false, miss: null });
const C2_RULES = {
  slotCap: 4,
  cooldown: 60_000,
  sessionCap: 7 * 3600_000,
  margin: 10 * 60_000,
  headroom: 120_000,
  maxSessions: 3,
};
/** The before-check deadlines a session cap turns into `session-cap-host` (c2r R4, c2m M8). */
const HOST_DEADLINES = new Set(['before-idle-deadline', 'before-thermal-deadline']);
/** @param {number} pid */
const pidAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (cause) {
    return /** @type {{ code?: unknown }} */ (cause).code === 'EPERM';
  }
};
/**
 * One attempt's class (c2r R4), in a C2 session and in the campaign's BM6 alike; an unadmitted development batch binds
 * unless a unit refused.
 *
 * @param {BatchRecord} b
 * @param {{ count: number, arms?: readonly string[] }} spec
 * @param {string} referenceId
 * @returns {import('./layout-budget/runner.mjs').AttemptClass}
 */
const classOf = (b, spec, referenceId) =>
  b.code === 'skipped'
    ? b.units.some(isRefused)
      ? { cls: 'terminal', reason: 'refused' }
      : { cls: 'bound', reason: null }
    : attemptClass(attemptOf(b), {
        count: spec.count,
        referenceId,
        platform,
        ...(spec.arms === undefined ? {} : { arms: spec.arms }),
      });
/** @param {number} ms */
const minutes = (ms) => `${(ms / 60_000).toFixed(1)} min`;
/** A unit as the journal keeps it: its arm and refusal, never its values (c2r R5). @param {unknown} u */
const stubOf = (u) =>
  typeof u === 'object' && u !== null
    ? {
        arm: 'arm' in u ? u.arm : null,
        ...(Object.hasOwn(u, 'refused')
          ? { refused: /** @type {{ refused: unknown }} */ (u).refused }
          : {}),
      }
    : { arm: null, value: u === undefined ? 'undefined' : typeof u };

/**
 * g4d K4 C2 (`g4d-appraisal.md` Q4) under c2r's runner: the C0-eligible arms compared directly on one primary — 375,
 * B2(a) full-fit pan, missed slots / total slots — in 30 complete balanced blocks (`c2.mjs`). One session of an
 * experiment (`--out`, R6): the manifest frozen by session 1; slots fixed in schedule order before any data — `lock`,
 * `overhead:<arm>`, `control:1`…`control:4`, `planned:1`…`planned:N` (R4) — each attempt one batch, classed by
 * `attemptClass` from its typed fields alone; a host void reruns its slot after a cooldown, up to four attempts; the
 * structural preflights (clock, layers, scheduling paths, endpoints) run once. Every attempt is journaled and
 * checkpointed (R5); planned values are sealed until the session completes. A terminal attempt or the session cap
 * stops the session (`C2 terminal: <reason>`). The reading is `measured`, never a pass: K5 chooses among the arms that
 * pass every budget (`--qualified`), and a development run gives no speed conclusion.
 */
const c2 = async () => {
  const vp = /** @type {Viewport} */ (375);
  const label = c2Arms.join(' / ');
  const first = /** @type {string} */ (c2Arms[0]);
  const fsw = { writeFileSync, renameSync };
  const orders = blockOrders(c2Arms, SEED).slice(0, n(PLAN.c2Blocks));
  const overheadSchedule = overheadSlots(c2Arms, overheadBatches);
  const ids = [
    'lock',
    ...overheadSchedule.map((s) => s.id),
    ...Array.from({ length: PLAN.c2Controls }, (_, k) => `control:${String(k + 1)}`),
    ...orders.map((_, k) => `planned:${String(k + 1)}`),
  ];
  if (plant !== null && !ids.includes(plant.slot))
    fatal(`LAYOUT_BUDGET_PLANT names slot ${plant.slot}, outside this schedule (${ids.join(' ')})`);
  if (plant !== null && !plant.refused && noAdmission)
    fatal('a planted void replaces an after-check, which --no-admission never reads');
  const untilArg = value('--until');
  const until = untilArg === undefined ? null : Number(untilArg);
  if (until !== null && !(Number.isFinite(until) && until > Date.now()))
    fatal(`--until ${String(untilArg)} is no future epoch ms`);

  // R6: the session's manifest; session 1 freezes it, and a later session opens only on an equal one.
  const reference = noAdmission ? null : loadReference();
  if (reference !== null && reference.value === null)
    fatal(`C2 needs a usable host reference (${String(reference.reason)}): run --calibrate`);
  const closed =
    /** @type {{ noTurbo?: unknown, ac?: unknown, lowPowerMode?: unknown } | null | undefined} */ (
      reference?.value?.closure
    );
  // c2r R2 (Linux: turbo off) | c2m M7 (macOS: on AC, low-power mode off) — the mode the reference was taken in.
  const turbo = typeof closed?.noTurbo === 'string' ? closed.noTurbo : null;
  const power = {
    ac: typeof closed?.ac === 'boolean' ? closed.ac : null,
    lowPowerMode: typeof closed?.lowPowerMode === 'string' ? closed.lowPowerMode : null,
  };
  const mode = platform === 'darwin' ? power : turbo;
  if (!development && platform === 'linux' && turbo !== '1')
    fatal(
      `an of-record C2 needs a turbo-off reference (mode 1); the reference reads mode ${String(turbo)}`,
    );
  if (!development && platform === 'darwin' && !(power.ac === true && power.lowPowerMode === '0'))
    fatal(
      `an of-record C2 needs a reference taken on AC with low-power mode off; the reference reads ${JSON.stringify(power)}`,
    );
  // c2r T5: the C2 of record keeps its traces, and the manifest binds that, so no later session drops them.
  if (!development && !keepTraces) fatal('an of-record C2 runs with --keep-traces');
  // c2m M1 a: the manifest's probe refuses before any session, by name, on a launch or GPU problem.
  /** @type {{ record: ReturnType<typeof gpuRecord>, problem: string | null }} */
  let probed;
  try {
    const probe = await launch();
    try {
      probed = await gpuOf(probe);
    } finally {
      await probe.close();
    }
  } catch (cause) {
    return fatal(
      `C2 refused before any session: launch (${cause instanceof Error ? cause.message : String(cause)})`,
    );
  }
  if (probed.problem !== null)
    return fatal(`C2 refused before any session: gpu (${probed.problem})`);
  const renderer = probed.record.glRenderer;
  /** @type {Record<string, unknown>} */
  const manifest = {
    arms: c2Arms,
    seed: SEED,
    orders,
    plan: {
      slots: ids,
      blocks: orders.length,
      controls: PLAN.c2Controls,
      overheadPairs: n(PLAN.overheadPairs),
      overheadBatches,
      overheadMode,
      overheadOnly,
      slotCap: C2_RULES.slotCap,
      cooldown: C2_RULES.cooldown,
      maxSessions: C2_RULES.maxSessions,
    },
    deadlines: {
      sessionCap: C2_RULES.sessionCap,
      margin: C2_RULES.margin,
      wholeRun: WHOLE_RUN,
      wait: waitMinutes * 60_000,
      unitTimeout: UNIT_TIMEOUT,
      headroom: C2_RULES.headroom,
      settle: SETTLE,
    },
    ...(platform === 'darwin' ? { platform } : {}),
    referenceId: reference?.id ?? null,
    referenceMode: mode,
    harness: lock.digests.harness,
    chunks: armRecord,
    browser: chrome.version,
    gpuRenderer: renderer,
    network: lock.digests.assets,
    keepTraces,
    development,
  };
  mkdirSync(out, { recursive: true });
  const sessions = readdirSync(out)
    .flatMap((d) => {
      const k = /^session-(\d+)$/u.exec(d)?.[1];
      return k === undefined ? [] : [Number(k)];
    })
    .sort((a, b) => a - b)
    .map((k) => {
      try {
        const r = /** @type {C2Run} */ (readJson(join(out, `session-${String(k)}`, 'run.json')));
        return {
          k,
          state: r.state,
          restart: r.terminal?.restart === true,
          reason: r.terminal?.reason ?? null,
          alive: r.state === 'running' && r.pid !== process.pid && pidAlive(r.pid),
        };
      } catch {
        return { k, state: 'unreadable', restart: false, reason: null, alive: false };
      }
    });
  const frozenPath = join(out, 'manifest.json');
  const opened = sessionOpen(
    sessions,
    manifest,
    existsSync(frozenPath) ? readJson(frozenPath) : null,
    C2_RULES.maxSessions,
  );
  if ('refused' in opened) return fatal(`C2 session refused: ${opened.refused}`);
  const k = opened.k;
  const dir = join(out, `session-${String(k)}`);
  mkdirSync(join(dir, 'sealed'), { recursive: true });
  if (k === 1) atomicWrite(fsw, frozenPath, `${JSON.stringify(manifest, null, 1)}\n`);
  recordDir = dir;
  // R4: the cap counts from session entry, clipped by --until and 10 min before the whole-run watchdog.
  const entered = performance.now();
  const capEnd = Math.min(
    entered + C2_RULES.sessionCap,
    watchdogAt + WHOLE_RUN - C2_RULES.margin,
    until === null ? Infinity : entered + (until - Date.now()),
  );
  /** @type {C2Run} */
  const run = {
    version: 1,
    session: k,
    pid: process.pid,
    state: 'running',
    manifest,
    entered: new Date().toISOString(),
    until,
    capMs: Math.round(capEnd - entered),
    plant,
    preflights: [],
    slots: [],
    terminal: null,
  };
  const checkpoint = () => {
    atomicWrite(
      fsw,
      join(dir, 'run.json'),
      `${JSON.stringify(run, (_k, v) => (v instanceof Map || v instanceof Set ? undefined : /** @type {unknown} */ (v)), 1)}\n`,
    );
  };
  c2Session = { k, dir, run, checkpoint };
  checkpoint();
  log(
    `C2 session ${String(k)} → ${relative(ROOT, dir)}: ${String(ids.length)} slots, cap ${minutes(capEnd - entered)}${development ? ' (development run)' : ''}`,
  );

  const left = () => capEnd - performance.now();
  /** A slot's worst case: its units at the unit timeout, plus 2 min. @param {number} count */
  const worst = (count) => count * UNIT_TIMEOUT + C2_RULES.headroom;
  /** The before-check's wait ends at `--wait` or where the cap leaves only `w`, whichever comes first. @param {number} w */
  const waitFor = (w) => {
    const capAt = Date.now() + left() - w;
    const waitAt = Date.now() + waitMinutes * 60_000;
    return { deadline: Math.min(capAt, waitAt), cap: capAt <= waitAt };
  };
  /** @param {string} reason @param {string} slot @param {string} detail @returns {null} */
  const stop = (reason, slot, detail) => {
    const exit = reason === 'control' ? 3 : 2;
    const restart = sessionEnd(reason, k, C2_RULES.maxSessions) === 'restart';
    run.state = 'terminal';
    run.terminal = { reason, exit, restart, slot, detail };
    checkpoint();
    c2Exit = exit;
    recordClaim(`C2 ${label}`, {
      verdict: 'inconclusive',
      summary: `no speed conclusion: session ${String(k)} terminal ${reason} at ${slot}`,
    });
    log(
      `C2 terminal: ${reason} — ${detail} (slot ${slot}; ${restart ? 'a new session may follow' : 'final'})`,
    );
    return null;
  };
  /**
   * @param {BatchRecord} b
   * @param {{ count: number, arms?: readonly string[] }} spec
   * @returns {import('./layout-budget/runner.mjs').AttemptClass}
   */
  const classify = (b, spec) => classOf(b, spec, reference?.id ?? '');
  /**
   * @param {BatchRecord} b
   * @param {import('./layout-budget/runner.mjs').AttemptClass} cls
   * @param {{ slot: string, attempt: number, order?: readonly string[], start: string, sealed?: string | null }} at
   * @returns {JournalRow}
   */
  const row = (b, cls, at) => ({
    slot: at.slot,
    attempt: at.attempt,
    order: at.order ?? null,
    start: at.start,
    end: new Date().toISOString(),
    code: b.code,
    status: b.status,
    cls: cls.cls,
    reason: cls.reason,
    before: b.before,
    after: b.after,
    afterReal: b.afterReal ?? null,
    planted: b.planted === true,
    modes: attemptOf(b).modes,
    contention: b.contention,
    settle: b.settle,
    gpu: b.gpu,
    period: b.period,
    units: b.units.map(stubOf),
    sealed: at.sealed ?? null,
  });
  /**
   * R8: at the planted attempt a naturally bound record reads its after-check as an idle miss, or its first unit
   * refused; any other natural class stands, and the plant reads missed.
   *
   * @param {string} id @param {number} attempt @param {BatchRecord} b
   * @param {import('./layout-budget/runner.mjs').AttemptClass} natural
   * @param {{ count: number, arms?: readonly string[] }} spec
   */
  const planted = (id, attempt, b, natural, spec) => {
    if (plant === null || plant.slot !== id || plant.attempt !== attempt) return natural;
    if (natural.cls !== 'bound') {
      planting.miss = `${id} attempt ${String(attempt)} read ${natural.cls} ${String(natural.reason)}`;
      return natural;
    }
    planting.hit = true;
    b.planted = true;
    if (plant.refused)
      b.units = [{ arm: spec.arms?.[0] ?? null, refused: 'planted' }, ...b.units.slice(1)];
    else {
      b.afterReal = b.after;
      b.after =
        b.after === null
          ? null
          : { ...b.after, admitted: false, failed: 'idle', reason: 'a planted void' };
      b.code = 'host-after';
      b.status = 'inconclusive: host after (a planted void)';
    }
    log(`${id} attempt ${String(attempt)}: planted ${plant.refused ? 'refusal' : 'host void'}`);
    return classify(b, spec);
  };

  /**
   * One slot (R4): attempts until one binds; a host void reruns the same slot after the cooldown, up to the cap.
   *
   * @template T
   * @param {string} id @param {string} name
   * @param {{ count: number, arms?: readonly string[], seal?: boolean,
   *   unit: (browser: Browser, period: number, i: number) => Promise<T> }} spec
   * @returns {Promise<(BatchRecord & { units: (T | Refused)[] }) | null>}
   */
  const slot = async (id, name, spec) => {
    const w = worst(spec.count);
    for (let attempt = 1; ; attempt++) {
      if (left() < w)
        return stop(
          attempt === 1 ? 'session-cap' : 'session-cap-host',
          id,
          `${minutes(left())} left of the session, ${minutes(w)} needed`,
        );
      const wait = waitFor(w);
      const start = new Date().toISOString();
      const b = await batch(`${name} [${id} #${String(attempt)}]`, vp, spec.count, spec.unit, {
        deadline: wait.deadline,
        c2: true,
      });
      const natural = classify(b, spec);
      /** @type {string | null} */
      let sealed = null;
      if (spec.seal === true) {
        // R5: the arm values, written once, before the run.json that names them.
        sealed = `sealed/${id.replace(':', '-')}-${String(attempt)}.json`;
        writeFileSync(
          join(dir, sealed),
          `${JSON.stringify({ slot: id, attempt, order: spec.arms ?? null, values: b.units })}\n`,
          { flag: 'wx' },
        );
      }
      let cls = planted(id, attempt, b, natural, spec);
      if (HOST_DEADLINES.has(String(cls.reason)) && wait.cap)
        cls = { cls: 'terminal', reason: 'session-cap-host' };
      if (spec.seal === true) b.units = /** @type {(T | Refused)[]} */ (b.units.map(stubOf));
      run.slots.push(
        row(b, cls, {
          slot: id,
          attempt,
          start,
          sealed,
          ...(spec.arms === undefined ? {} : { order: spec.arms }),
        }),
      );
      checkpoint();
      const step = slotStep(attempt, cls, C2_RULES.slotCap);
      if (step.action === 'bind') return b;
      if (step.action === 'stop')
        return stop(String(step.reason), id, `${b.status} (attempt ${String(attempt)})`);
      if (left() < C2_RULES.cooldown + w)
        return stop(
          'session-cap-host',
          id,
          `a host void at attempt ${String(attempt)}, ${minutes(left())} left`,
        );
      log(
        `${id}: host void at attempt ${String(attempt)} — the same slot again after the cooldown`,
      );
      await sleep(C2_RULES.cooldown);
    }
  };

  /**
   * A structural preflight (R4): run once, never retried; credited on its witness when its batch binds or voids on
   * the host alone; a refusal or a control that did not fire is terminal `control`.
   *
   * @param {string} id @param {number} count
   * @param {(options: { deadline: number, c2: true }) => Promise<BatchRecord>} runIt
   */
  const structural = async (id, count, runIt) => {
    const w = worst(count);
    if (left() < w)
      return stop(
        'session-cap',
        id,
        `${minutes(left())} left of the session, ${minutes(w)} needed`,
      );
    const wait = waitFor(w);
    const start = new Date().toISOString();
    const b = await runIt({ deadline: wait.deadline, c2: true });
    // A preflight's witness rides its claims, so its units are opaque here.
    const units = b.units.map((u) =>
      typeof u === 'object' && u !== null ? u : { witness: u ?? null },
    );
    let cls = classify({ ...b, units }, { count });
    if (HOST_DEADLINES.has(String(cls.reason)) && wait.cap)
      cls = { cls: 'terminal', reason: 'session-cap-host' };
    if (cls.reason === 'refused' || (cls.cls !== 'terminal' && controlFailed))
      cls = { cls: 'terminal', reason: 'control' };
    run.preflights.push(row(b, cls, { slot: id, attempt: 1, start }));
    checkpoint();
    return cls.cls === 'terminal' ? stop(String(cls.reason), id, b.status) : b;
  };

  // c2i G5: one measurement; the first admitted lock stands.
  const locked = await slot('lock', 'C2 lock', {
    count: 1,
    unit: async (browser, period) =>
      (await lockSchedule(vp, browser, period)) ?? {
        refused: 'the lock failed the generator floor',
      },
  });
  if (locked === null) return;
  const lockUnit = locked.units[0];
  if (lockUnit === undefined || isRefused(lockUnit) || !('lock' in lockUnit))
    return void stop('record', 'lock', 'no schedule');
  const schedule = lockUnit;
  schedules[vp] = schedule;
  if ((await structural('clock', 1, (o) => clockControlled(vp, '375', o))) === null) return;
  if ((await structural('layers', 1, (o) => layersControlled(vp, '375', o))) === null) return;
  for (const arm of c2Arms)
    if ((await structural(`path:${arm}`, 1, (o) => pathPreflight(vp, arm, schedule, o))) === null)
      return;

  // BM6 (R1, T3): B sealed batches per arm in rotated order, read once every one binds; an arm exceeded or unread ends
  // the session, never a retry.
  for (const s of overheadSchedule) {
    const b = await slot(s.id, `C2 overhead ${s.arm} batch ${String(s.batch)}`, {
      count: 1,
      seal: true,
      unit: (browser) => overheadPairs(browser, vp, n(PLAN.overheadPairs), s.arm),
    });
    if (b === null) return;
  }
  const overheadBound = overheadSchedule.map((s) => {
    const r = run.slots.find((x) => x.slot === s.id && x.cls === 'bound');
    const payload =
      r?.sealed === null || r?.sealed === undefined
        ? { values: null }
        : /** @type {{ values: unknown }} */ (readJson(join(dir, r.sealed)));
    return { slot: s.id, values: payload.values };
  });
  const overheads = overheadPooled(overheadBound, c2Arms, {
    batches: overheadBatches,
    pairs: n(PLAN.overheadPairs),
  });
  run.overhead = { mode: overheadMode, batches: overheadBatches, arms: overheads };
  checkpoint();
  for (const arm of c2Arms) {
    const read = /** @type {(typeof overheads)[string]} */ (overheads[arm]);
    log(
      `C2 overhead ${arm} (${overheadMode}, ${String(read.pairs)} pairs): ${read.state}${read.median === null ? ` (${String(read.reason)})` : ` — selection median paired difference ${read.median.toFixed(2)} ms against ${String(read.untraced?.toFixed(1))} ms untraced`}`,
    );
  }
  // c2r T4: a BM6 diagnostic ends here, whatever it read: its record holds the pairs, and no session follows it.
  if (overheadOnly) {
    run.state = 'diagnostic';
    checkpoint();
    c2Exit = 0;
    log(`C2 diagnostic: session ${String(k)} stops after BM6 (--overhead-only)`);
    return;
  }
  const bad = c2Arms.find((a) => overheads[a]?.state !== 'ok');
  if (bad !== undefined)
    return void stop(
      'overhead',
      `overhead:${bad}`,
      `BM6 reads ${String(overheads[bad]?.state)} over ${String(overheadBatches)} batches (median ${String(overheads[bad]?.median)} ms${overheads[bad]?.reason === null ? '' : `; ${String(overheads[bad]?.reason)}`})`,
    );
  overhead = { state: 'ok', arms: overheads };

  /** The common endpoints: the first arm's leg ends, set by the endpoint preflight. @type {Camera[] | null} */
  let endpoints = null;
  /**
   * One arm's run: a full-fit pan in a fresh warmed context, graded like B2 and counted in display slots; a refusal
   * keeps its arm.
   *
   * @param {Browser} browser @param {string} arm @param {number} period @param {number} [busy]
   */
  const runArm = async (browser, arm, period, busy = 0) => {
    try {
      const r = await b2Run(browser, vp, 'pan', schedule, { arm, period, busy });
      const graded = intervalsOf(r, expectedInput('pan', schedule), period);
      const fault = endpoints === null ? null : endpointFault(r.ends, endpoints, VIEWPORTS[vp].dpr);
      if (fault !== null) throw new Refusal(`input: ${fault}`);
      // C2 keeps its pre-b2r reading byte for byte (b2r R6): slots over the scoring vector, its worst over that
      // vector and every unfrozen leg's recognition and final delay — a diagnostic, never K5's input.
      const delays = graded.legs.flatMap((l) =>
        l.frozen ? [] : [/** @type {number} */ (l.recognition), /** @type {number} */ (l.final)],
      );
      return {
        arm,
        ...slotCounts(scored(graded), period),
        worst: Math.max(-Infinity, ...scored(graded), ...delays),
        ends: r.ends,
        workload: r.workload,
      };
    } catch (cause) {
      if (!(cause instanceof Refusal)) throw cause;
      log(`C2 ${arm}: refused — ${cause.message}`);
      return { arm, refused: cause.message };
    }
  };
  /**
   * A bound block as `c2Reading` reads it: every run by the name it ran under.
   *
   * @param {readonly string[]} order @param {readonly unknown[]} units @param {number | null} period
   */
  const blockOf = (order, units, period) => {
    /** @type {Record<string, { missed: number, slots: number, worst: number } | { refused: string }>} */
    const runs = {};
    for (const [i, who] of order.entries()) {
      const u =
        /** @type {{ missed: number, slots: number, worst: number } | { refused: string } | undefined} */ (
          units[i]
        );
      if (u !== undefined)
        runs[who] =
          'refused' in u
            ? { refused: u.refused }
            : { missed: u.missed, slots: u.slots, worst: u.worst };
    }
    return { order: [...order], admitted: true, period, runs };
  };

  // The comparison's own control: one arm against itself slowed, read once its four slots bind. A reading that cannot
  // tell these two apart can tell no arms apart.
  const controlBlocks = [];
  for (let c = 0; c < PLAN.c2Controls; c++) {
    const order = c % 2 === 0 ? ['clean', 'busy'] : ['busy', 'clean'];
    const b = await slot(
      `control:${String(c + 1)}`,
      `control C2 block ${String(c + 1)} ${order.join('→')}`,
      {
        count: 2,
        arms: [first, first],
        unit: (browser, period, i) => runArm(browser, first, period, order[i] === 'busy' ? 40 : 0),
      },
    );
    if (b === null) return;
    controlBlocks.push(blockOf(order, b.units, b.period));
  }
  const control = c2Reading(controlBlocks, ['clean', 'busy'], {
    planned: PLAN.c2Controls,
    resamples: 1000,
  });
  const told = control.contrasts[0];
  const fired = told?.dominant === 'clean';
  recordClaim(`control C2 ${first}`, {
    verdict: fired ? 'fail' : control.conclusion === null ? 'pass' : 'inconclusive',
    control: true,
    blocks: controlBlocks,
    contrast: told ?? null,
    summary:
      told === undefined
        ? (control.conclusion ?? 'no contrast')
        : `clean − busy ${told.estimate.toFixed(2)} pp [${told.lower.toFixed(2)}, ${told.upper.toFixed(2)}] over ${String(control.whole)} blocks`,
  });
  if (!fired) {
    controlFailed = true;
    return void stop(
      'control',
      `control:${String(PLAN.c2Controls)}`,
      `control C2 ${first} did not fire`,
    );
  }

  // Endpoint preflight, untimed in its reading: the first arm's ends are the common endpoints.
  /** @param {unknown} w */
  const shape = (w) => {
    const x = /** @type {{ concepts?: number, lines?: number, block?: number } | null} */ (w);
    return JSON.stringify([x?.concepts, x?.lines, x?.block]);
  };
  /** @type {Record<string, unknown>} */
  const preflight = {};
  /** @type {string | null} */
  let content = null;
  for (const arm of c2Arms) {
    const id = `endpoint:${arm}`;
    const b = await structural(id, 1, (o) =>
      batch(`C2 preflight ${arm}`, vp, 1, (browser, period) => runArm(browser, arm, period), o),
    );
    if (b === null) return;
    const unit = /** @type {Awaited<ReturnType<typeof runArm>> | Refused | undefined} */ (
      b.units[0]
    );
    preflight[arm] = unit ?? b.status;
    /** @param {string} why */
    const refuse = (why) => {
      controlFailed = true;
      c2Record = { arms: c2Arms, preflight, refused: why };
      stop('control', id, why);
    };
    if (unit === undefined || isRefused(unit) || 'refused' in unit)
      return refuse(`the ${arm} arm ran no valid pan (${JSON.stringify(unit ?? b.status)})`);
    const ends = unit.ends.flatMap((e) => (e === null ? [] : [e]));
    if (ends.length !== unit.ends.length) return refuse(`the ${arm} arm reports no end camera`);
    if (endpoints === null) {
      endpoints = ends;
      content = shape(unit.workload);
      continue;
    }
    const fault = endpointFault(ends, endpoints, VIEWPORTS[vp].dpr);
    if (fault !== null)
      return refuse(`the ${arm} arm's pan ${fault} (the first arm ${first} sets it)`);
    if (shape(unit.workload) !== content)
      return refuse(
        `the arms draw different content (${first} ${String(content)}, ${arm} ${shape(unit.workload)})`,
      );
  }

  for (const [b, order] of orders.entries()) {
    const done = await slot(
      `planned:${String(b + 1)}`,
      `C2 block ${String(b + 1)} ${order.join('→')}`,
      {
        count: order.length,
        arms: order,
        seal: true,
        unit: (browser, period, i) => runArm(browser, /** @type {string} */ (order[i]), period),
      },
    );
    if (done === null) return;
  }

  // Complete (R5): the reading reads the sealed payloads run.json names for each bound planned slot, and nothing else.
  run.state = 'completed';
  const bound = run.slots.filter((r) => r.cls === 'bound');
  const records = orders.map((order, b) => {
    const r = bound.find((x) => x.slot === `planned:${String(b + 1)}`);
    if (r?.sealed === null || r?.sealed === undefined)
      throw new Error(`planned:${String(b + 1)} bound nothing sealed`);
    const payload = /** @type {{ values: unknown[] }} */ (readJson(join(dir, r.sealed)));
    return blockOf(order, payload.values, r.period);
  });
  const reading = c2Reading(records, c2Arms, { planned: orders.length });
  const voids = run.slots.filter((r) => r.cls === 'host');
  /** @param {(r: JournalRow) => string} key @param {JournalRow[]} rows */
  const tally = (key, rows) =>
    rows.reduce(
      (/** @type {Record<string, number>} */ t, r) => ({ ...t, [key(r)]: (t[key(r)] ?? 0) + 1 }),
      {},
    );
  const planned = voids.filter((r) => r.slot.startsWith('planned:'));
  const diagnostics = {
    voids: voids.length,
    byKind: tally((r) => r.slot.split(':')[0] ?? r.slot, voids),
    byLastArm: tally((r) => String(r.order?.at(-1)), planned),
    byHalf: tally(
      (r) => (Number(r.slot.split(':')[1]) <= orders.length / 2 ? 'first' : 'second'),
      planned,
    ),
    boundFirstTry: bound.filter((r) => r.attempt === 1).length,
    boundAfterVoid: bound.filter((r) => r.attempt > 1).length,
  };
  run.diagnostics = diagnostics;
  run.reading = reading;
  checkpoint();
  const qualified = list('--qualified');
  const choice =
    reading.conclusion === null && qualified.length > 0
      ? selectArm(reading.contrasts, qualified, {
          prefer: k5Prefer(c2Arms),
          oneSurface: list('--one-surface'),
        })
      : null;
  c2Record = {
    arms: c2Arms,
    seed: SEED,
    orders,
    session: k,
    reference: endpoints,
    content,
    overheads,
    control: { blocks: controlBlocks, reading: control },
    blocks: records,
    reading,
    diagnostics,
    qualified,
    choice,
  };
  const reasons = [
    ...(reading.conclusion === null ? [] : [reading.conclusion]),
    ...(develop ? ['a development plan'] : []),
    ...(noAdmission ? ['host admission skipped'] : []),
    ...(plant === null ? [] : [`a planted ${plant.refused ? 'refusal' : 'void'}`]),
  ];
  /** @param {number} share */
  const pct = (share) => `${(100 * share).toFixed(2)} %`;
  recordClaim(`C2 ${label}`, {
    verdict: reasons.length === 0 ? 'measured' : 'inconclusive',
    whole: reading.whole,
    planned: reading.planned,
    ratios: reading.ratios,
    contrasts: reading.contrasts,
    positions: reading.positions,
    halves: reading.halves,
    choice,
    summary:
      (reading.ratios === null
        ? `${String(reading.whole)}/${String(reading.planned)} whole blocks`
        : `${String(reading.whole)}/${String(reading.planned)} whole blocks; missed slots ${c2Arms.map((a) => `${a} ${pct(reading.ratios?.[a] ?? NaN)}`).join(', ')}; ${reading.contrasts.map((c) => `${c.i} − ${c.j} ${c.estimate.toFixed(2)} pp [${c.lower.toFixed(2)}, ${c.upper.toFixed(2)}]${c.dominant === null ? '' : ` → ${c.dominant} dominates`}`).join('; ')}; by place ${c2Arms.map((a) => `${a} ${(reading.positions?.[a] ?? []).map(pct).join(' / ')}`).join(', ')}; by half ${c2Arms.map((a) => `${a} ${(reading.halves?.[a] ?? []).map(pct).join(' → ')}`).join(', ')}`) +
      (choice === null ? '' : `; K5: ${choice.choice ?? 'no choice'} (${choice.reason})`) +
      (reasons.length === 0 ? '' : ` — no speed conclusion: ${reasons.join('; ')}`) +
      `; voids ${String(voids.length)}, bound after a void ${String(diagnostics.boundAfterVoid)}`,
  });
};

/**
 * BM6 of the campaign (bmp), read once before any real trial of either phone size: `overheadBatches` slots of the
 * timed arm's pairs, each one admitted batch. The host alone (idle after a batch) reruns a slot, after a cooldown and up to
 * four attempts; every other end leaves the reading `unread`. No pair shows before the last batch binds.
 *
 * @param {Viewport} vp
 */
const overheadMeasured = async (vp) => {
  const plan = {
    batches: overheadBatchesArg === undefined ? n(PLAN.overheadBatches) : overheadBatches,
    pairs: n(PLAN.overheadPairs),
  };
  const referenceId = noAdmission ? '' : (loadReference().id ?? '');
  /** @type {{ slot: string, attempt: number, status: string, cls: string, reason: string | null }[]} */
  const attempts = [];
  /** @typedef {Awaited<ReturnType<typeof overheadPairs>>} OverheadUnit @type {{ slot: string, values: OverheadUnit[] }[]} */
  const bound = [];
  /** @param {{ id: string, batch: number }} slot @returns {Promise<string | null>} why the reading stops */
  const bind = async ({ id, batch: k }) => {
    for (let attempt = 1; ; attempt++) {
      const b = await batch(
        `overhead ${String(vp)} ${String(k)}/${String(plan.batches)}${attempt === 1 ? '' : ` attempt ${String(attempt)}`}`,
        vp,
        1,
        (browser) => overheadPairs(browser, vp, plan.pairs),
        { c2: true },
      );
      const cls = classOf(b, { count: 1 }, referenceId);
      attempts.push({ slot: id, attempt, status: b.status, ...cls });
      const step = slotStep(attempt, cls, C2_RULES.slotCap);
      if (step.action === 'bind') {
        bound.push({ slot: id, values: /** @type {OverheadUnit[]} */ (b.units) });
        return null;
      }
      if (step.action === 'stop') return `${id}: ${String(step.reason)} (${b.status})`;
      await sleep(C2_RULES.cooldown);
    }
  };
  /** @type {string | null} */
  let stopped = null;
  for (const slot of overheadSlots([campaignArm], plan.batches)) {
    stopped = await bind(slot);
    if (stopped !== null) break;
  }
  const read = overheadRead(bound, campaignArm, plan);
  overhead = {
    ...read,
    ...(stopped === null ? {} : { reason: stopped }),
    mode: overheadMode,
    plan,
    attempts,
    cadence: bound.map((b) => b.values.map((u) => u.cadence)),
  };
  const ms2 = (/** @type {number | null} */ x) => (x === null ? 'none' : x.toFixed(2));
  log(
    read.state === 'unread'
      ? `overhead 375: unread — ${String(overhead['reason'])}; ${OVERHEAD_SAYS.unread}`
      : `overhead 375: ${read.state} — ${String(read.pairs)} pairs: traced − untraced median ${ms2(read.median)} ms, untraced − traced ${ms2(read.reflected)} ms, against ${ms2(read.untraced)} ms untraced (limits 2 ms and 5 %, both ways); mean ${ms2(read.mean)} ms, ${String(read.frames?.slower)} pairs a frame slower, ${String(read.frames?.faster)} faster; ${OVERHEAD_SAYS[read.state]}`,
  );
};

/** The planned n under admission: a run whose BM6 may stop it, a planted one (`--overhead plant`) included. */
const UNCUT = !develop && !noAdmission;
/** The budgets of one viewport: controls first, then the real runs. @param {Viewport} vp */
const campaign = async (vp) => {
  const label = String(vp);
  /** @returns {Schedule} */
  const scheduleOf = () => {
    const s = schedules[vp];
    if (s === undefined) throw new Error(`no pinch schedule for ${label}`);
    return s;
  };
  let runB2 = budgets.includes('B2');
  if (runB2) {
    const s = await pinchSchedule(vp);
    if (s === null) {
      for (const scenario of ['pan', 'zoom', 'focus'])
        recordClaim(`B2 ${scenario} ${label}`, {
          verdict: 'inconclusive',
          summary:
            'the pinch and move calibration was never admitted, or its lock failed the generator floor',
        });
      runB2 = false;
    } else schedules[vp] = s;
  }
  if (schedules[vp] !== undefined) {
    const s = schedules[vp];
    log(
      `pinch schedule ${label}: out ×${s.out.toFixed(3)}, in ×${s.in.toFixed(3)}, lock ${JSON.stringify(s.lock)}`,
    );
  }
  // Controls (BM5): each must read fail by its budget's name before any real run; the clock map's
  // first, since every budget reads through it.
  const controls = n(PLAN.controls);
  await clockControlled(vp, label);
  await layersControlled(vp, label);
  if ((budgets.includes('B3') || budgets.includes('B4')) && vp === 375 && !controlFailed) {
    await overheadMeasured(vp);
    // A run of record times nothing its BM6 already bars; a cut one (`UNCUT`) goes on, its claims inconclusive.
    if (overheadBars() && UNCUT) return;
  }
  if (budgets.includes('B1')) {
    delay.pattern = /clinical-network-[^/]*\.json$/u;
    delay.ms = 1500;
    const units = await batched(`control B1 ${label}`, vp, controls, (browser) =>
      b1Trial(browser, vp),
    );
    delay.pattern = null;
    latencyClaim(`control B1 ${label}`, numbers(units), controls, { p95: 1000 }, { control: true });
    expectFail(`control B1 ${label}`);
  }
  if (runB2) {
    // b2r R3: each negative control fails by its named clauses, witnessed per leg; the late final update is a real zoom
    // change in the leg's own direction, so it runs on the zoom legs (a pan leg must hold its zoom).
    for (const [
      mode,
      options,
      scenario,
      clauses,
      faultsOf,
    ] of /** @type {[string, { busy?: number, control?: Record<string, number> }, string, string[], (run: GestureRun, readings: Readings) => string[]][]} */ ([
      [
        'busy draw',
        { busy: 40 },
        'pan',
        ['p95', 'missed'],
        (run) => bindingFaults(run, { every: 40 }),
      ],
      [
        'second-draw span',
        { control: { secondLate: 200 } },
        'pan',
        ['freeze'],
        (run, readings) => secondFaults(run, readings, 200),
      ],
      [
        'late final update',
        { control: { finalLate: 200 } },
        'zoom',
        ['freeze'],
        (run, readings) => lateFaults(run, readings, 200),
      ],
    ])) {
      const units = await batched(`control B2 ${mode} ${label}`, vp, controls, (browser, period) =>
        b2Run(browser, vp, scenario, scheduleOf(), { ...options, period }),
      );
      const graded = runsOf(units, expectedInput(scenario, scheduleOf()));
      cadenceClaim(`control B2 ${mode} ${label}`, graded, PERIOD.nominal, controls, {
        control: true,
      });
      expectFail(`control B2 ${mode} ${label}`, clauses);
      witnessed(`control B2 ${mode} ${label}`, units, graded, faultsOf);
    }
    // b2r R4: the first-draw span is a reporting control — never expected to pass or fail; it fires when every leg of a
    // valid run reports a recognition delay of at least its span, P1's span on owned draw 1.
    const name = `control B2 first-draw delay ${label}`;
    const units = await batched(name, vp, controls, (browser, period) =>
      b2Run(browser, vp, 'pan', scheduleOf(), { control: { firstLate: 200 }, period }),
    );
    const graded = runsOf(units, expectedInput('pan', scheduleOf()));
    cadenceClaim(name, graded, PERIOD.nominal, controls, { control: true, reporting: true });
    witnessed(name, units, graded, (run) => bindingFaults(run, { once: 200 }));
    // scientist-24 r2 B5 + B8: the record cross-checked against the valid runs' own windows, its success named.
    const claim = claims.find((c) => c.name === name);
    const windows = units.flatMap((u, k) =>
      isRefused(u.value) || scored(graded[k] ?? NO_READINGS).length === 0 ? [] : [u.value.windows],
    );
    const reported = reportedFaults(
      /** @type {Parameters<typeof reportedFaults>[0]} */ (claim ?? {}),
      windows,
      200,
    );
    if (claim !== undefined) claim['reported'] = reported.length === 0;
    if (reported.length > 0) {
      controlFailed = true;
      log(`CONTROL DID NOT FIRE: ${name} — report: ${reported.slice(0, 3).join('; ')}`);
    } else
      log(
        `${name}: reported — every leg of ${String(windows.length)} valid runs read a recognition delay >= 200 ms, matching its window`,
      );
  }
  if (budgets.includes('B3') || budgets.includes('B4')) await moveReadControlled(vp, label);
  if (budgets.includes('B3')) {
    const target = 'opioid-therapy';
    /** @param {string} name @param {Parameters<typeof selectionInstance>[3]} options */
    const run = (name, options) =>
      batched(name, vp, controls, (browser, _p, i) =>
        selectionInstance(browser, vp, i, { arm: 'mover', targets: [target], ...options }),
      );
    // b3s S10: the fixture's own move through the same reader — every trial valid, or its plants say nothing.
    const clean = `control B3 clean move ${label}`;
    const cleanUnits = await run(clean, {});
    const cleanEnds = endsOf(cleanUnits, target);
    recordClaim(clean, {
      verdict: 'measured',
      control: true,
      refused: refusedOf(cleanUnits),
      pairs: cleanEnds,
      summary: `first motion ${sampleOf(cleanEnds, 'r')
        .map((x) => x.toFixed(0))
        .join(', ')} ms, finished ${sampleOf(cleanEnds, 'm')
        .map((x) => x.toFixed(0))
        .join(', ')} ms`,
    });
    if (sampleOf(cleanEnds, 'm').length < controls && cleanUnits.length > 0) {
      controlFailed = true;
      log(`CONTROL DID NOT FIRE: ${clean} — ${refusedOf(cleanUnits).slice(0, 3).join('; ')}`);
    }
    for (const [
      mode,
      options,
      end,
      what,
      holds,
    ] of /** @type {[string, NonNullable<Parameters<typeof selectionInstance>[3]>, 'r' | 'm', string, (e: Ends) => boolean][]} */ ([
      [
        'busy',
        { control: { selectBusy: 300 } },
        'r',
        'the held handler',
        (/** @type {Ends} */ e) => e.first >= 300,
      ],
      [
        'early paint',
        { control: { earlyPaint: 300 } },
        'r',
        'the focus shown 300 ms late',
        (/** @type {Ends} */ e) => e.first >= 300,
      ],
      [
        'frozen start',
        { plant: 'frozen' },
        'r',
        'a focus frame presented at its start, at least 200 ms before its first motion',
        (/** @type {Ends} */ e) => e.still === 0 && typeof e.r === 'number' && e.r - e.first >= 200,
      ],
      [
        'long move',
        { plant: 'long' },
        'm',
        'the finished move at least 1,000 ms after its first motion',
        longMove,
      ],
    ])) {
      const name = `control B3${end} ${mode} ${label}`;
      const ends = endsOf(await run(name, options), target);
      latencyClaim(
        name,
        sampleOf(ends, end),
        controls,
        MOVE_LIMITS[/** @type {'B3r' | 'B3m'} */ (`B3${end}`)],
        {
          control: true,
          pairs: ends,
        },
      );
      expectFail(name);
      moveWitness(name, ends, what, holds, controls);
      if (mode === 'busy') {
        // The hold delays the move whole: its finished end fails with it.
        const late = `control B3m ${mode} ${label}`;
        latencyClaim(late, sampleOf(ends, 'm'), controls, MOVE_LIMITS.B3m, { control: true });
        expectFail(late);
      }
    }
    const unfinished = `control B3m unfinished ${label}`;
    expectRefused(
      unfinished,
      await run(unfinished, { plant: 'unfinished' }),
      controls,
      /^content: end frame never drawn$/u,
    );
    const reduced = `control B3 reduced motion ${label}`;
    expectRefused(
      reduced,
      await run(reduced, { motion: 'reduce' }),
      controls,
      /^endpoint: motion preference$/u,
    );
    // The content control: a generation never drawn while an offscreen canvas clears, on the arm the run times.
    const units = await batched(
      `control B3 missing frame ${label}`,
      vp,
      Math.min(controls, 3),
      (browser, _p, i) => selectionInstance(browser, vp, i, { control: { phantom: 1 } }),
    );
    expectRefused(`control B3 missing frame ${label}`, units, 3 * Math.min(controls, 3));
  }
  if (budgets.includes('B4')) {
    // The smallest set held 1,500 ms must already fail, by its first motion and by its end; a 1,500 ms move by its end.
    const smallest = /** @type {TraceSet} */ (sets[0]);
    for (const [
      mode,
      options,
      ends,
    ] of /** @type {[string, NonNullable<Parameters<typeof coldTrace>[3]>, ('r' | 'm')[]][]} */ ([
      ['held layout', { control: { layoutHold: 1500 } }, ['r', 'm']],
      ['long move', { plant: 'long' }, ['m']],
    ])) {
      const read = endsOf(
        await batched(`control B4 ${mode} ${label}`, vp, controls, (browser) =>
          coldTrace(browser, vp, smallest, { arm: 'mover', ...options }),
        ),
        smallest.key,
      );
      for (const end of ends) {
        const name = `control B4${end} ${mode} ${label}`;
        latencyClaim(
          name,
          sampleOf(read, end),
          controls,
          MOVE_LIMITS[/** @type {'B4r' | 'B4m'} */ (`B4${end}`)],
          {
            control: true,
            set: smallest.key,
            pairs: read,
          },
        );
        expectFail(name);
      }
      if (mode === 'long move')
        moveWitness(
          `control B4m ${mode} ${label}`,
          read,
          'the finished move at least 1,000 ms after its first motion',
          longMove,
          controls,
        );
    }
  }
  if (controlFailed || flag('--controls-only')) return;
  if (budgets.includes('B3') || budgets.includes('B4')) await movesQualified(vp, label);
  if (budgets.includes('B1')) {
    await batched(`warm-up B1 ${label}`, vp, PLAN.warmB1, (browser) => b1Trial(browser, vp));
    const units = await batched(`B1 ${label}`, vp, n(PLAN.B1), (browser) => b1Trial(browser, vp));
    latencyClaim(
      `B1 ${label}`,
      numbers(units),
      n(PLAN.B1),
      { p95: 1000 },
      { refused: refusedOf(units) },
    );
  }
  if (runB2)
    for (const scenario of ['pan', 'zoom', 'focus']) {
      const units = await batched(`B2 ${scenario} ${label}`, vp, n(PLAN.B2), (browser, period) =>
        b2Run(browser, vp, scenario, scheduleOf(), { period }),
      );
      cadenceClaim(
        `B2 ${scenario} ${label}`,
        runsOf(units, expectedInput(scenario, scheduleOf())),
        PERIOD.nominal,
        n(PLAN.B2),
        { refused: refusedOf(units) },
      );
    }
  if (budgets.includes('B3')) {
    const units = await batched(`B3 ${label}`, vp, n(PLAN.B3), (browser, _p, i) =>
      selectionInstance(browser, vp, i),
    );
    for (const target of TARGETS)
      moveClaims('B3', `${target} ${label}`, endsOf(units, target), n(PLAN.B3), {
        refused: refusedOf(units),
        ...diagnosticOf(vp, target),
      });
  }
  if (budgets.includes('B4')) {
    /** @param {TraceSet} set */
    const about = (set) => ({
      size: set.ids.length,
      digest: set.digest,
      view: traceViews.get(`${label}/${set.key}`),
      ...diagnosticOf(vp, set.key),
    });
    for (const set of sets) {
      const units = await batched(`B4 cold ${set.key} ${label}`, vp, n(PLAN.B4), (browser) =>
        coldTrace(browser, vp, set),
      );
      moveClaims('B4', `cold ${set.key} ${label}`, endsOf(units, set.key), n(PLAN.B4), {
        refused: refusedOf(units),
        ...about(set),
      });
    }
    const units = await batched(`B4 warm ${label}`, vp, n(PLAN.B4), (browser, _p, i) =>
      warmTraces(browser, vp, sets, i),
    );
    for (const set of sets)
      moveClaims('B4', `warm ${set.key} ${label}`, endsOf(units, set.key), n(PLAN.B4), {
        refused: refusedOf(units),
        ...about(set),
      });
  }
};

try {
  if (flag('--fidelity')) await fidelity();
  else if (flag('--c2')) await c2();
  else if (flag('--pilot')) await pilot();
  else {
    // bmp: 375 carries BM6, so it runs first: a reading that bars every claim ends the run before any real trial.
    const order = [...viewports].sort((a, b) => Number(b === 375) - Number(a === 375));
    for (const vp of order)
      if (!controlFailed && !(overheadBars() && UNCUT)) await campaign(vp);
  }
} catch (cause) {
  const session = openSession();
  if (session !== null && session.run.state === 'running') {
    session.run.state = 'terminal';
    session.run.terminal = {
      reason: 'harness',
      exit: 3,
      restart: false,
      slot: session.run.slots.at(-1)?.slot ?? 'none',
      detail: cause instanceof Error ? cause.message : String(cause),
    };
    session.checkpoint();
  }
  writeRecord();
  server.close();
  fatal(
    `harness failure: ${cause instanceof Error ? (cause.stack ?? cause.message) : String(cause)}`,
  );
}

// c2r R8: a plant its session never reached fails the run, whatever the session read.
if (plant !== null && !planting.hit) {
  c2Exit = 3;
  log(
    `EXIT plant missed: ${planting.miss ?? `${plant.slot} attempt ${String(plant.attempt)} never ran`}`,
  );
}
// BM6: tracing that costs too much, or never read, leaves every decisive claim inconclusive, never a product fail.
if (overheadBars())
  for (const c of claims)
    if (c.control !== true && c.verdict !== 'pilot') c.verdict = 'inconclusive';
// b3s S12: a run that read no BM6 at 375 times B3 and B4 as a diagnostic alone.
if (overhead === null)
  for (const c of claims)
    if (c.control !== true && /^B[34][rm] /u.test(c.name) && c.verdict !== 'inconclusive') {
      c.verdict = 'inconclusive';
      c['diagnostic'] = 'no BM6 at 375';
      log(`${c.name}: inconclusive (computed ${c.computed}, diagnostic: no BM6 at 375)`);
    }
complete = true;
writeRecord();
server.close();
clearTimeout(watchdog);
// A measured reading stands beside the grades: it is no verdict, so it never decides the exit.
const real = claims.filter(
  (c) => c.control !== true && c.verdict !== 'pilot' && c.verdict !== 'measured',
);
const measured = claims.filter((c) => c.control !== true && c.verdict === 'measured').length;
const exit =
  c2Exit ??
  exitOf({
    harness: controlFailed || unread.length > 0,
    barred: overheadBars(),
    verdicts: real.map((c) => c.verdict),
  });
/** c2r T6: the controls by name; a C2 session also names those it owes and never ran. */
const controlsClause = (() => {
  const s = openSession();
  if (s === null)
    return controlsLine({
      failed: controlFailed,
      fired: claims
        .filter((c) => c.control === true && c.computed !== 'measured' && c['reported'] !== false)
        .map((c) => c.name),
    });
  const expected = [
    'clock',
    'layers',
    ...c2Arms.map((a) => `path:${a}`),
    'control C2',
    ...c2Arms.map((a) => `endpoint:${a}`),
  ];
  const credited = new Set(s.run.preflights.filter((r) => r.cls !== 'terminal').map((r) => r.slot));
  if (claims.some((c) => c.name.startsWith('control C2 ') && c.computed === 'fail'))
    credited.add('control C2');
  return controlsLine({
    failed: controlFailed,
    fired: expected.filter((e) => credited.has(e)),
    expected,
  });
})();
const tally = ['pass', 'fail', 'inconclusive']
  .map((v) => `${String(real.filter((c) => c.verdict === v).length)} ${v}`)
  .join(', ');
log(
  `${String(real.length)} claims: ${tally}${measured === 0 ? '' : `; ${String(measured)} measured`}${unread.length === 0 ? '' : `; ${String(unread.length)} fidelity units gave no reading: ${unread.join(' | ')}`}; ${controlsClause}${overheadBars() ? '; inconclusive: overhead (BM6)' : ''}; ${ASSUMPTION}; record ${relative(ROOT, recordPath())}${((s) => (s === null ? '' : `; session ${relative(ROOT, join(s.dir, 'run.json'))} ${s.run.state}`))(openSession())}`,
);
process.exit(exit);
