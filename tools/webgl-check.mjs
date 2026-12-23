#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

import { localShell } from './layout-probe/browser.mjs';
import {
  call,
  campaign,
  controls,
  moveCampaign,
  moveControls,
  shellArgs,
  withPage,
} from './webgl-probe/campaign.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CONTROL = process.env['WEBGL_CHECK_CONTROL'];
const CONTROL_MS = 12_000;
// The two shells' predicates took 152 s at a 1-min load of 19 on the i7-6820HQ.
const WHOLE_MS = 360_000;
const GRACE_MS = 3000;
// The child's module graph loads before its budget starts: at a 1-min load of 22 that took it past a 4 s margin.
const STARTUP_MS = 20_000;
let phase = 'startup';
let timedOut = false;
/** @type {import('playwright').Browser | undefined} */
let browser;
/** @type {Awaited<ReturnType<typeof createServer>> | undefined} */
let server;
async function cleanup() {
  const b = browser;
  const s = server;
  browser = undefined;
  server = undefined;
  try {
    await b?.close();
  } finally {
    await s?.close();
  }
}
const budget = CONTROL === 'hang' ? CONTROL_MS : WHOLE_MS;
const timeout = setTimeout(() => {
  timedOut = true;
  console.error(
    'webgl:check: FAIL EXIT whole-run timeout ' + String(budget) + ' ms during ' + phase,
  );
  const hard = setTimeout(() => process.exit(3), GRACE_MS);
  void cleanup()
    .then(
      () => undefined,
      () => undefined,
    )
    .finally(() => {
      clearTimeout(hard);
      process.exit(3);
    });
}, budget);

/** @returns {Promise<void>} */
async function timeoutControl() {
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url)], {
    cwd: ROOT,
    env: { ...process.env, WEBGL_CHECK_CONTROL: 'hang' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  /** @param {Buffer} b */
  const log = (b) => {
    out = (out + b.toString()).slice(-5000);
  };
  child.stdout.on('data', log);
  child.stderr.on('data', log);
  const hard = setTimeout(() => child.kill('SIGKILL'), STARTUP_MS + CONTROL_MS + GRACE_MS);
  try {
    const code = await /** @type {Promise<number | null>} */ (
      new Promise((done, fail) => {
        child.once('error', fail);
        child.once('close', done);
      })
    );
    if (
      code !== 3 ||
      !out.includes('FAIL EXIT whole-run timeout ' + String(CONTROL_MS) + ' ms during control/hang')
    )
      throw new Error('EXIT timeout control rc=' + String(code) + ': ' + out.trim());
    console.log('webgl:check: L2 timeout control: rc=3, control/hang refused');
  } finally {
    clearTimeout(hard);
  }
}

/** @type {Map<string, string[]>} */
const failures = new Map();
const seen = new Set();
/** @param {string} name @param {boolean} ok @param {string} detail */
function check(name, ok, detail) {
  seen.add(name);
  if (ok) return;
  const errors = failures.get(name) ?? [];
  errors.push(detail);
  failures.set(name, errors);
}
/** @param {import('playwright').Browser} browser @param {string} url */
async function requireGL(browser, url) {
  phase = 'L1 SwiftShader 4× RGBA8';
  await withPage(
    browser,
    url,
    async (p) => {
      const r = await call(p, 'headless');
      if (
        typeof r.renderer !== 'string' ||
        !r.renderer.includes('SwiftShader') ||
        typeof r.samples !== 'number' ||
        r.samples < 4 ||
        r.code !== 0
      )
        throw new Error('failed prerequisite: ' + JSON.stringify(r));
      console.log('webgl:check: L1 ' + JSON.stringify(r));
    },
    (m) => {
      throw new Error(m);
    },
  );
}
let harness = false;
const started = performance.now();
try {
  if (CONTROL !== undefined && !['hang', 'red-witness'].includes(CONTROL))
    throw new Error('unknown WEBGL_CHECK_CONTROL');
  if (CONTROL !== 'hang') {
    phase = 'L2 timeout-control';
    await timeoutControl();
  }
  phase = 'Vite';
  server = await createServer({
    configFile: resolve(ROOT, 'tools/webgl-probe/vite.config.mjs'),
    logLevel: 'silent',
    clearScreen: false,
    server: { host: '127.0.0.1', port: 0 },
  });
  await server.listen();
  const url = server.resolvedUrls?.local[0];
  if (!url) throw new Error('no loopback URL');
  phase = 'L1 headless shell';
  browser = await chromium.launch({
    executablePath: localShell(),
    headless: true,
    args: shellArgs,
    timeout: 12_000,
  });
  if (CONTROL === 'hang') {
    await withPage(
      browser,
      url,
      async (p) => {
        phase = 'control/hang';
        await p.evaluate('new Promise(() => undefined)');
      },
      (m) => {
        throw new Error(m);
      },
    );
    throw new Error('timeout control unexpectedly returned');
  }
  await requireGL(browser, url);

  if (CONTROL === 'red-witness') {
    console.log('webgl:check: L17 unqualified (red-witness mode; a pass is forbidden)');
  } else {
    phase = 'L17 planted controls';
    const wrong = await controls(browser, url);
    if (wrong.length !== 0) throw new Error(wrong.join('; '));
    console.log(
      'webgl:check: L17 dropped line, dropped dot, missing labels and silent fallback refused',
    );
  }
  phase = 'product predicates';
  await campaign(browser, url, check);
  await browser.close();
  // Repeated readback changes the default 2D raster midway through a move.
  // Hold it on CPU from the start for exact L comparisons. G stays SwiftShader.
  const moveStart = performance.now();
  phase = 'move shell';
  browser = await chromium.launch({
    executablePath: localShell(),
    headless: true,
    args: [...shellArgs, '--disable-accelerated-2d-canvas'],
    timeout: 12_000,
  });
  await requireGL(browser, url);
  if (CONTROL !== 'red-witness') {
    phase = 'L17 move controls';
    const wrong = await moveControls(browser, url);
    if (wrong.length !== 0) throw new Error(wrong.join('; '));
    console.log('webgl:check: L17 restarted move clock refused on both routes');
  }
  phase = 'move predicates';
  await moveCampaign(browser, url, check);
  console.log(
    'webgl:check: move predicates ' + ((performance.now() - moveStart) / 1000).toFixed(2) + 's',
  );
  if (CONTROL === 'red-witness' && failures.size === 0)
    throw new Error('red-witness mode cannot pass');
} catch (error) {
  if (!timedOut) {
    harness = true;
    console.error(
      'webgl:check: ' +
        phase +
        ': ' +
        (error instanceof Error ? (error.stack ?? error.message) : String(error)),
    );
  }
} finally {
  phase = timedOut ? phase : 'teardown';
  try {
    await cleanup();
  } catch (error) {
    harness = true;
    console.error('webgl:check: EXIT teardown: ' + String(error));
  }
  clearTimeout(timeout);
}
for (const [name, errors] of failures)
  for (const error of errors) console.error('webgl:check: ' + name + ': ' + error);
if (timedOut || harness) process.exitCode = 3;
else if (failures.size !== 0) process.exitCode = 1;
else process.exitCode = 0;
const wall = ((performance.now() - started) / 1000).toFixed(2);
console.log(
  'webgl:check: ' +
    (process.exitCode === 0 ? 'PASS' : 'FAIL') +
    ' rc=' +
    String(process.exitCode) +
    ' ' +
    String(failures.size) +
    '/' +
    String(seen.size) +
    ' failing product predicates, ' +
    wall +
    's (not hardware cadence or co-presentation)',
);
setTimeout(() => {
  console.error('webgl:check: FAIL EXIT event loop live after teardown');
  process.exit(3);
}, GRACE_MS).unref();
