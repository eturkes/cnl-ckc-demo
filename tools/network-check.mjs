#!/usr/bin/env node
// `pnpm network:check` (`.agent/contracts/g5.md` `## Campaign rows`): the clinical network's page in a real browser. The
// runner owns the browser, the server, the clock and the verdict; `tools/network-probe/campaign.ts` owns the rows.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

import { localShell } from './layout-probe/browser.mjs';
import { CONTROLS, ROWS, runRow } from './network-probe/campaign.ts';
import { shellArgs } from './webgl-probe/campaign.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CONTROL = process.env['NETWORK_CHECK_CONTROL'];
const CONTROL_MS = 12_000;
const WHOLE_MS = 1_800_000;
const GRACE_MS = 3000;
// The child's module graph loads before its budget starts.
const STARTUP_MS = 20_000;
const args = process.argv.slice(2);
/** A development cut: the rows whose names hold this text, their controls alone. Never the lane's verdict. */
const only = args[0] === '--only' ? (args[1] ?? '') : null;

let phase = 'startup';
let timedOut = false;
/** @type {import('playwright').Browser | undefined} */
let browser;
/** @type {Awaited<ReturnType<typeof createServer>> | undefined} */
let server;
const cleanup = async () => {
  const [b, s] = [browser, server];
  browser = undefined;
  server = undefined;
  try {
    await b?.close();
  } finally {
    await s?.close();
  }
};
const budget = CONTROL === 'hang' ? CONTROL_MS : WHOLE_MS;
const timeout = setTimeout(() => {
  timedOut = true;
  console.error(`network:check: FAIL EXIT whole-run timeout ${String(budget)} ms during ${phase}`);
  const hard = setTimeout(() => process.exit(3), GRACE_MS);
  void cleanup()
    .catch(() => undefined)
    .finally(() => {
      clearTimeout(hard);
      process.exit(3);
    });
}, budget);

/** The run that never ends must be cut by its own clock, by name. */
const timeoutControl = async () => {
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url)], {
    cwd: ROOT,
    env: { ...process.env, NETWORK_CHECK_CONTROL: 'hang' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  for (const stream of [child.stdout, child.stderr])
    stream.on('data', (/** @type {Buffer} */ chunk) => {
      out = (out + chunk.toString()).slice(-5000);
    });
  const hard = setTimeout(() => child.kill('SIGKILL'), STARTUP_MS + CONTROL_MS + GRACE_MS);
  try {
    const code = await /** @type {Promise<number | null>} */ (
      new Promise((done, fail) => {
        child.once('error', fail);
        child.once('close', done);
      })
    );
    const wanted = `FAIL EXIT whole-run timeout ${String(CONTROL_MS)} ms during control/hang`;
    if (code !== 3 || !out.includes(wanted))
      throw new Error(`the timeout control ended rc=${String(code)}: ${out.trim()}`);
  } finally {
    clearTimeout(hard);
  }
};

/** @type {Map<string, string[]>} */
const failures = new Map();
let harness = false;
let ran = 0;
let fired = 0;
const started = performance.now();
try {
  if (CONTROL !== undefined && CONTROL !== 'hang')
    throw new Error(`unknown NETWORK_CHECK_CONTROL ${CONTROL}`);
  if (args.length > 0 && only === null) throw new Error(`unknown argument ${args.join(' ')}`);
  const names = Object.keys(ROWS).filter((name) => only === null || name.includes(only));
  if (names.length === 0) throw new Error(`--only names no row: ${String(only)}`);
  if (CONTROL !== 'hang' && only === null) {
    phase = 'timeout control';
    await timeoutControl();
  }
  phase = 'Vite';
  server = await createServer({
    configFile: resolve(ROOT, 'tools/network-probe/vite.config.mjs'),
    logLevel: 'silent',
    clearScreen: false,
    server: { host: '127.0.0.1', port: 0 },
  });
  await server.listen();
  const url = server.resolvedUrls?.local[0];
  if (url === undefined) throw new Error('no loopback URL');
  phase = 'headless shell';
  browser = await chromium.launch({
    executablePath: localShell(),
    headless: true,
    args: shellArgs,
    timeout: 12_000,
  });
  if (CONTROL === 'hang') {
    const page = await browser.newPage();
    phase = 'control/hang';
    await page.evaluate('new Promise(() => undefined)');
    throw new Error('the timeout control returned');
  }
  for (const name of names) {
    phase = name;
    const from = performance.now();
    const faults = await runRow(browser, url, name);
    ran += 1;
    if (faults.length > 0) failures.set(name, faults);
    console.log(
      `network:check: ${name}: ${faults.length === 0 ? 'pass' : 'FAIL'} ${((performance.now() - from) / 1000).toFixed(1)}s`,
    );
  }
  for (const { plant, row, fault } of CONTROLS) {
    if (!names.includes(row)) continue;
    phase = `control ${plant} on ${row}`;
    const clean = failures.get(row) ?? [];
    const faults = await runRow(browser, url, row, plant);
    if (!faults.some((text) => fault.test(text) && !clean.includes(text)))
      throw new Error(
        `the plant passed — wanted ${String(fault)}, read ${faults.slice(0, 5).join('; ') || 'no fault'}`,
      );
    fired += 1;
  }
} catch (error) {
  if (!timedOut) {
    harness = true;
    console.error(
      `network:check: ${phase}: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
    );
  }
} finally {
  if (!timedOut) phase = 'teardown';
  try {
    await cleanup();
  } catch (error) {
    harness = true;
    console.error(`network:check: teardown: ${String(error)}`);
  }
  clearTimeout(timeout);
}
for (const [name, faults] of failures)
  for (const fault of faults) console.error(`network:check: ${name}: ${fault}`);
process.exitCode = timedOut || harness ? 3 : failures.size > 0 ? 1 : 0;
console.log(
  `network:check: ${process.exitCode === 0 ? 'PASS' : 'FAIL'} rc=${String(process.exitCode)} ${String(failures.size)}/${String(ran)} rows failing, ${String(fired)} planted defects refused, ${((performance.now() - started) / 1000).toFixed(1)}s${only === null ? '' : ` (development cut --only ${only}: never the lane's verdict)`}`,
);
setTimeout(() => {
  console.error('network:check: FAIL EXIT event loop live after teardown');
  process.exit(3);
}, GRACE_MS).unref();
