#!/usr/bin/env node
// U7 (`.agent/contracts/g4d.md` `### U7 as graded`): what one frame of the shipped network costs the page's own
// thread, unthrottled, in a phone-sized page — the geometry's rebuild at every zoom step of the whole range, then the
// whole callback of every zoom, style and move frame. It speaks for the thread of the host it ran on, in this one
// sequence; presentation, and the same thread slowed four times, are `pnpm layout:budget`'s.
//
//   pnpm exec node tools/network-step.mjs --out <dir> [--headless] [--rounds <n>]
//
// Exit 0 pass, 1 a failing predicate by name, 2 inconclusive (the GPU is no hardware one), 3 a control that did not fire,
// an incomplete run (`incomplete`) or a harness failure. `--headless` (whatever raster the host has), `--rounds` and a
// tree with uncommitted changes make a development run, never a verdict.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { loadavg } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';
import { build } from 'vite';

import { closureDigest, closureParts, pinnedBrowser } from './layout-budget/closure.mjs';
import { P1 } from './layout-budget/p1.mjs';
import { gpuProblems, gpuRecord, profileOf } from './layout-budget/profile.mjs';
import { FOCI, MOVES, controlFaults, grade, incomplete, quantile } from './network-step/grade.mjs';

/** @typedef {import('./network-step/grade.mjs').Frame} Frame */
/** @typedef {import('./network-step/grade.mjs').Plant} Plant */
/** @typedef {import('./network-step/grade.mjs').Drive} Drive */
/** @typedef {{ frames: (Frame & { draw: number })[], phase: string, round: number, plant: Plant, upheavals: string[] }} Step the page's own state: `draw` = how many draws P1 had recorded when the frame ended */

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIST = join(ROOT, 'node_modules/.cache/cnl-ckc-demo/network-step/dist');
const CACHE = join(ROOT, 'node_modules/.cache/ms-playwright');
const PHONE = { viewport: { width: 375, height: 812 }, dpr: 3, canvas: { w: 343, h: 440 } };
/** One zoom step: 0.03 of the zoom's logarithm, the last clipped to the zoom limit (125 a sweep from this phone's fit). */
const STEP = 0.03;
const ROUNDS = 5;
const TIMEOUT = 120_000;

/** @param {string} message @returns {never} */
const fatal = (message) => {
  console.error(`network:step: ${message}`);
  process.exit(3);
};

/** @param {string} path @returns {unknown} */
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

/**
 * Runs in the page right after P1, in one script, because the order of two is not defined: its callback then sits inside
 * P1's, whose bookkeeping after a draw stays outside the clock. It times each callback that draws on a WebGL context by
 * its first and last GL call, plants the two controls' busy work, and names what would break the route's premises.
 */
const TIMER = () => {
  const w = /** @type {Window & { __step: Step, __budgetMotions: unknown[] }} */ (
    /** @type {unknown} */ (window)
  );
  /** @type {Step} */
  const own = {
    frames: [],
    phase: '',
    round: 0,
    plant: { before: 0, after: 0 },
    upheavals: [],
  };
  w.__step = own;
  /** @type {{ at: number, gl: number | null, sent: number, bytes: number, vertices: number, spins: { from: number, to: number }[] } | null} */
  let open = null;
  const spin = (/** @type {number} */ ms) => {
    if (ms === 0 || open === null) return;
    const from = performance.now();
    let to = from;
    while (to - from < ms) to = performance.now();
    open.spins.push({ from, to });
  };
  const proto = /** @type {Record<string, (...args: unknown[]) => unknown>} */ (
    /** @type {unknown} */ (WebGL2RenderingContext.prototype)
  );
  const wrap = (
    /** @type {string} */ name,
    /** @type {(args: unknown[]) => void} */ before = () => undefined,
  ) => {
    const original = /** @type {(...args: unknown[]) => unknown} */ (proto[name]);
    proto[name] = function (...args) {
      if (open !== null && open.gl === null) {
        spin(own.plant.before);
        open.gl = performance.now();
      }
      before(args);
      const result = original.apply(this, args);
      if (open !== null) open.sent = performance.now();
      return result;
    };
  };
  wrap('bindFramebuffer');
  wrap('bufferData', ([, data]) => {
    if (open !== null && ArrayBuffer.isView(data)) open.bytes += data.byteLength;
  });
  wrap('drawArrays', ([, , count]) => {
    if (open !== null) open.vertices += Number(count);
  });
  wrap('drawArraysInstanced', ([, , corners, instances]) => {
    if (open !== null) open.vertices += Number(corners) * Number(instances);
  });
  wrap('blitFramebuffer');
  wrap('renderbufferStorageMultisample', () => {
    own.upheavals.push(`${own.phase}: a buffer allocated`);
  });
  for (const type of ['webglcontextlost', 'webglcontextrestored'])
    window.addEventListener(
      type,
      () => {
        own.upheavals.push(`${own.phase}: ${type}`);
      },
      true,
    );
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) =>
    raf((time) => {
      open = { at: performance.now(), gl: null, sent: 0, bytes: 0, vertices: 0, spins: [] };
      callback(time);
      if (open.gl !== null) {
        spin(own.plant.after);
        const end = performance.now();
        const { phase, round } = own;
        own.frames.push({
          .../** @type {typeof open & { gl: number }} */ (open),
          end,
          phase,
          round,
          motion: null,
          draw: w.__budgetMotions.length,
        });
      }
      open = null;
    });
};

/**
 * Drives the shown page through one run: `rounds` sweeps about each focus, both ways, then, round by round, the style
 * changes at three zooms and the moves into the focus views (`lines` null = the sweeps alone).
 *
 * @param {{ rounds: number, foci: readonly string[], ids: readonly string[], step: number, lines: readonly string[] | null, plant: Plant }} plan
 * @returns {Promise<Drive>}
 */
const DRIVE = async ({ rounds, foci, ids, step, lines, plant }) => {
  const w =
    /** @type {Window & { __step: Step, __budgetMotions: import('./layout-budget/move.mjs').MotionRecord[], __budgetFinished: (gen: number, ms: number) => Promise<number | null>, __budgetPremises: () => string[], __budgetMotionPremise: () => string | null }} */ (
      /** @type {unknown} */ (window)
    );
  const own = w.__step;
  own.plant = { before: 0, after: 0 };
  const tick = () =>
    new Promise((resolve) => {
      requestAnimationFrame(resolve);
    });
  /** A view shown and settled: its generation. */
  const shown = async (/** @type {number | Promise<number>} */ showing) => {
    const gen = await showing;
    if ((await w.__budgetFinished(gen, 5000)) === null)
      throw new Error(`${own.phase}: generation ${String(gen)} never finished`);
    await tick();
    return gen;
  };
  const reset = async () => {
    own.phase = 'reset';
    await shown(window.budget.showFull());
    performance.clearMarks();
  };
  /** One command, then its frame. */
  const drawn = async (/** @type {() => unknown} */ command) => {
    const before = own.frames.length;
    command();
    for (let i = 0; own.frames.length === before; i++) {
      if (i > 600) throw new Error(`${own.phase}: a command drew no frame`);
      await tick();
    }
  };
  await reset();
  own.frames.length = 0;
  own.upheavals.length = 0;
  own.plant = plant;
  const first = w.__budgetMotions.length;
  const camera = window.budget.camera();
  if (camera === null) throw new Error('no camera');
  const { zoom: fit, maxZoom } = camera;
  const steps = Math.ceil(Math.log(maxZoom / fit) / step);
  const levels = Array.from({ length: steps + 1 }, (_, i) =>
    i === steps ? maxZoom : fit * Math.exp(i * step),
  );
  /** As `quarterOf` (`network-step/grade.mjs`) reads step `i`. */
  const quarter = (/** @type {number} */ i) => `Q${String(1 + Math.floor((4 * i) / steps))}`;
  const host = /** @type {HTMLElement} */ (document.getElementById('canvas'));
  const box = host.getBoundingClientRect();
  const points = foci.map((focus) => {
    if (focus === 'centre') return { focus, x: box.width / 2, y: box.height / 2 };
    const p = window.budget.fitPoint(focus);
    return { focus, x: p.x - box.left, y: p.y - box.top };
  });
  /** @type {{ id: string, gen: number }[]} */
  const moves = [];
  for (own.round = 1; own.round <= rounds; own.round++)
    for (const { focus, x, y } of points) {
      await reset();
      for (const [i, level] of levels.slice(1).entries()) {
        own.phase = `zoom ${focus} in ${quarter(i)}`;
        await drawn(() => window.budget.zoomTo(level, x, y));
      }
      for (const [i, level] of [...levels.slice(0, -1).entries()].reverse()) {
        own.phase = `zoom ${focus} out ${quarter(i)}`;
        await drawn(() => window.budget.zoomTo(level, x, y));
      }
    }
  for (own.round = 1; lines !== null && own.round <= rounds; own.round++) {
    for (const q of [0.25, 0.5, 0.75]) {
      await reset();
      await drawn(() =>
        window.budget.zoomTo(fit * (maxZoom / fit) ** q, box.width / 2, box.height / 2),
      );
      own.phase = 'style highlight';
      await drawn(() => window.budget.highlight(lines));
      await drawn(() => window.budget.highlight(null));
      own.phase = 'style kinds';
      await drawn(() => window.budget.kinds(['recommendation']));
      await drawn(() => window.budget.kinds(['recommendation', 'implementation', 'supporting']));
    }
    for (const id of ids) {
      await reset();
      own.phase = `move ${id}`;
      moves.push({ id, gen: await shown(window.budget.showConcept(id)) });
    }
  }
  own.phase = 'end';
  const records = w.__budgetMotions;
  const premise = w.__budgetMotionPremise();
  return {
    frames: own.frames.map(({ draw, ...f }) => {
      const record = records[draw];
      return {
        ...f,
        motion:
          record?.motion == null
            ? null
            : { gen: record.gen, p: record.motion.p, route: record.motion.route },
      };
    }),
    draws: records.length - first,
    steps,
    moves,
    upheavals: [...own.upheavals, ...w.__budgetPremises(), ...(premise === null ? [] : [premise])],
  };
};

const args = process.argv.slice(2);
/** @param {string} flag */
const value = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
const headless = args.includes('--headless');
const out = value('--out');
const rounds = Number(value('--rounds') ?? ROUNDS);
const git = (/** @type {string[]} */ ...a) =>
  execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();

const main = async () => {
  if (out === undefined) return fatal('--out <dir> names no directory');
  if (!Number.isInteger(rounds) || rounds < 1) return fatal('--rounds is no count');
  const dirty = git('status', '--porcelain') !== '';
  const development = [
    ...(headless ? ['--headless'] : []),
    ...(rounds === ROUNDS ? [] : ['--rounds']),
    ...(dirty ? ['uncommitted changes'] : []),
  ];
  const platform = profileOf(process.platform, process.arch);
  const pinned = pinnedBrowser();
  const executablePath = join(
    CACHE,
    `chromium-${pinned.revision}`,
    process.platform === 'darwin'
      ? 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
      : 'chrome-linux64/chrome',
  );
  if (!existsSync(executablePath)) return fatal(`pinned Chromium missing at ${executablePath}`);
  await build({
    configFile: join(ROOT, 'tools/layout-budget/vite.config.mjs'),
    build: { outDir: DIST, manifest: true },
    logLevel: 'warn',
  });
  /** @type {Record<string, string>} */
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const server = createServer((req, res) => {
    const path = join(DIST, decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/'));
    if (!path.startsWith(DIST) || !existsSync(path)) {
      res.writeHead(404).end();
      return;
    }
    res
      .writeHead(200, { 'content-type': mime[extname(path)] ?? 'application/octet-stream' })
      .end(readFileSync(path));
  });
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve(undefined);
    });
  });
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  const network = /** @type {{ lines: { id: string, source: string, target: string }[] }} */ (
    readJson(join(ROOT, 'kb/generated/graph/clinical-network.json'))
  );
  const lines = network.lines.flatMap((l) =>
    l.source === 'opioid-therapy' || l.target === 'opioid-therapy' ? [l.id] : [],
  );
  const load = [loadavg()[0]];
  const browser = await chromium.launch({
    headless,
    executablePath,
    args: headless ? ['--enable-unsafe-swiftshader'] : ['--window-position=40,40'],
  });
  try {
    const cdp = await browser.newBrowserCDPSession();
    const info = /** @type {import('./layout-budget/profile.mjs').SystemGpu} */ (
      (await cdp.send('SystemInfo.getInfo')).gpu
    );
    const software = gpuProblems(info, platform);
    const context = await browser.newContext({
      viewport: PHONE.viewport,
      deviceScaleFactor: PHONE.dpr,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
      reducedMotion: 'no-preference',
    });
    await context.addInitScript({ content: `(${String(P1)})();\n(${String(TIMER)})();` });
    const page = await context.newPage();
    page.setDefaultTimeout(TIMEOUT);
    await page.goto(
      `http://127.0.0.1:${String(port)}/index.html?arm=webgl&w=${String(PHONE.canvas.w)}&h=${String(PHONE.canvas.h)}`,
    );
    await page.locator('#open').tap();
    await page.waitForSelector('#canvas [data-drawn-generation]');
    const route = await page.evaluate(() => ({
      geometry: document.querySelector('#canvas [data-geometry]')?.getAttribute('data-geometry'),
      premises: (window.__budgetPremises ?? (() => ['P1 absent']))(),
      dpr: devicePixelRatio,
    }));
    if (route.geometry !== 'gl' || route.premises.length > 0 || Math.abs(route.dpr - 3) > 1e-6)
      return fatal(`the page draws another route: ${JSON.stringify(route)}`);
    /** @param {Partial<Parameters<typeof DRIVE>[0]>} plan */
    const drive = (plan) =>
      page.evaluate(DRIVE, {
        rounds,
        foci: FOCI,
        ids: MOVES,
        step: STEP,
        lines,
        plant: { before: 0, after: 0 },
        ...plan,
      });
    // The controls first: 5 ms before the first GL call must fail every rebuild reading, 17 ms after the last the zoom
    // callback's alone.
    /** @type {string[]} */
    const fired = [];
    for (const [name, plant] of /** @type {const} */ ([
      ['a rebuild 5 ms longer', { before: 5, after: 0 }],
      ['a callback 17 ms longer', { before: 0, after: 17 }],
    ])) {
      const foci = ['centre'];
      const faults = controlFaults(
        await drive({ rounds: 1, foci, lines: null, plant }),
        plant,
        foci,
      );
      if (faults.length > 0) return fatal(`control ${name} did not fire: ${faults.join('; ')}`);
      fired.push(name);
    }
    const run = await drive({});
    const { frames } = run;
    load.push(loadavg()[0]);
    const missing = incomplete(run, { rounds, foci: FOCI, styled: true });
    const readings = grade(frames);
    const manifest = /** @type {Parameters<typeof closureParts>[0]['manifest']} */ (
      readJson(join(DIST, '.vite/manifest.json'))
    );
    mkdirSync(out, { recursive: true });
    writeFileSync(
      join(out, 'step.json'),
      `${JSON.stringify({
        head: git('rev-parse', 'HEAD'),
        dirty,
        closure: closureDigest(
          closureParts({
            root: ROOT,
            dist: DIST,
            manifest,
            browser: pinned,
          }),
        ),
        gpu: gpuRecord(info),
        load,
        development,
        fired,
        missing,
        readings,
        ...run,
      })}\n`,
    );
    for (const r of readings)
      console.log(`network:step ${r.holds ? 'ok  ' : 'FAIL'} ${r.name}: ${r.detail}`);
    const zoom = frames.filter((f) => f.phase.startsWith('zoom '));
    console.log(
      `network:step measured: first to last GL call median ${quantile(
        zoom.map((f) => f.sent - f.gl),
        0.5,
      ).toFixed(2)} ms, the rest (labels, records) median ${quantile(
        zoom.map((f) => f.end - f.sent),
        0.5,
      ).toFixed(2)} ms, at most ${String(Math.max(...zoom.map((f) => f.bytes)))} bytes and ${String(
        Math.max(...zoom.map((f) => f.vertices)),
      )} corners a zoom frame; load ${load.map((l) => (l ?? 0).toFixed(1)).join(' → ')}; controls: ${fired.join(', ')}`,
    );
    for (const m of missing) console.log(`network:step incomplete: ${m}`);
    const failed = readings.filter((r) => !r.holds).length;
    const [verdict, text] =
      development.length > 0
        ? [2, `inconclusive — development run (${development.join(', ')})`]
        : software.length > 0
          ? [2, `inconclusive — gpu: ${software.join('; ')}`]
          : missing.length > 0
            ? [3, 'incomplete']
            : failed > 0
              ? [1, `FAIL — ${String(failed)} of ${String(readings.length)} readings`]
              : [0, `ok — ${String(readings.length)} readings`];
    console.log(
      `network:step ${text}; this host's thread, unthrottled, in one sequence; when a frame shows is not read`,
    );
    return verdict;
  } finally {
    await browser.close();
    server.close();
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url))
  main().then(
    (code) => process.exit(code),
    (/** @type {unknown} */ e) => fatal(e instanceof Error ? (e.stack ?? e.message) : String(e)),
  );
