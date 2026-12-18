#!/usr/bin/env node
// The WebGL lane's rendering closure (`.agent/contracts/g4.md` `### Geometry backends` lane (d)): every input that
// decides what the production arm draws on a host's GPU and how the fidelity check grades it. A hardware verdict holds
// for the closure its record names alone, never carried green across bytes.
//
//   pnpm exec node tools/layout-budget/closure.mjs                                    the tree's parts, as JSON
//   … --write <record> --run <dir> [--run <dir>…]   record them with the browser + GPU the runs read back
//   … --check <record>                               0 current; 2 a part moved, each named = the lane due
//
// Exit 1 = a refusal: a run off this tree's bytes, a GPU identity that varies, a malformed record, a control that did
// not fire. It builds the budget page into its own cache directory, so a `layout:budget` run's build stays untouched.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { requireFiring } from '../control.mjs';

/**
 * @param {string} directory
 * @returns {string[]} every file under it, recursively
 */
export const files = (directory) =>
  readdirSync(directory, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(directory, e.name)) : [join(directory, e.name)],
  );

/**
 * The run record's digest (`layout-budget.mjs` `lock.digests`): sha256 over `paths` in sorted order, each as its
 * path relative to `base`, a NUL and its bytes.
 *
 * @param {string} base
 * @param {readonly string[]} paths
 */
export const digest = (base, paths) => {
  const hash = createHash('sha256');
  for (const p of [...paths].sort())
    hash.update(relative(base, p)).update('\0').update(readFileSync(p));
  return hash.digest('hex');
};

/**
 * @typedef {Record<string, { file: string, imports?: string[], dynamicImports?: string[], css?: string[],
 *   assets?: string[] }>} Manifest
 */

/**
 * What an arm can load, from Vite's build manifest: its chunk, its static and dynamic imports transitively, and each
 * one's CSS and assets, each file once. `armChunks` (`arms.mjs`) walks static imports alone: what a run names.
 *
 * @param {Manifest} manifest
 * @param {string} arm
 * @returns {string[]}
 */
export const armClosure = (manifest, arm) => {
  const key = `arm-${arm}.ts`;
  if (manifest[key] === undefined) throw new Error(`no chunk for arm ${arm} in the build manifest`);
  /** @type {Set<string>} */
  const out = new Set();
  /** @type {Set<string>} */
  const seen = new Set();
  /**
   * @param {string} k
   * @returns {void}
   */
  const walk = (k) => {
    if (seen.has(k)) return;
    seen.add(k);
    const entry = manifest[k];
    if (entry === undefined)
      throw new Error(`the build manifest names ${k} but holds no entry for it`);
    for (const f of [entry.file, ...(entry.css ?? []), ...(entry.assets ?? [])]) out.add(f);
    for (const next of [...(entry.imports ?? []), ...(entry.dynamicImports ?? [])]) walk(next);
  };
  walk(key);
  return [...out];
};

/**
 * sha256 of one `${name}:${hex}\n` line per part in name order, as the layout's closure (`g4.md` `closureOf`).
 *
 * @param {Record<string, string>} parts
 */
export const closureDigest = (parts) =>
  createHash('sha256')
    .update(
      Object.keys(parts)
        .sort()
        .map((n) => `${n}:${String(parts[n])}\n`)
        .join(''),
    )
    .digest('hex');

/**
 * @param {unknown} v
 * @returns {unknown} `v` with every object's keys sorted, at every depth
 */
const canonical = (v) =>
  Array.isArray(v)
    ? v.map(canonical)
    : v !== null && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, canonical(/** @type {Record<string, unknown>} */ (v)[k])]),
        )
      : v;

/** @param {unknown} v sha256 of its canonical JSON */
export const identityHex = (v) =>
  createHash('sha256')
    .update(JSON.stringify(canonical(v)))
    .digest('hex');

/**
 * @param {Record<string, string>} recorded
 * @param {Record<string, string>} current
 * @returns {string[]} each part whose hex differs, or which one side lacks, in name order
 */
export const movedParts = (recorded, current) =>
  [...new Set([...Object.keys(recorded), ...Object.keys(current)])]
    .filter(
      (n) =>
        !Object.hasOwn(recorded, n) || !Object.hasOwn(current, n) || recorded[n] !== current[n],
    )
    .sort();

/** A run record's `lock.digests` → the closure part each must equal. */
const RUN_DIGESTS = /** @type {const} */ ([
  ['build', 'build'],
  ['assets', 'graph'],
  ['harness', 'grader'],
  ['renderer', 'renderer'],
]);

/**
 * @typedef {{ lock: { dirty?: boolean, head?: string, argv?: string[],
 *   chromium?: { revision?: string, version?: string }, digests?: Record<string, string> },
 *   batches?: { gpu?: unknown }[] }} RunRecord
 */

/**
 * The identity a record carries from its runs: each run on a committed tree whose digests equal this tree's parts and
 * whose browser is the pinned one, every batch of every run reading one GPU.
 *
 * @param {{ name: string, run: RunRecord }[]} runs
 * @param {Record<string, string>} parts the tree's
 * @param {{ revision: string, version: string }} browser the pinned
 * @returns {{ gpu: unknown, runs: { name: string, arm: string | null, head: string | null }[] }}
 */
export const runIdentity = (runs, parts, browser) => {
  /** @type {string[]} */
  const problems = runs.length === 0 ? ['no run'] : [];
  /** @type {Map<string, unknown>} */
  const gpus = new Map();
  for (const { name, run } of runs) {
    const { lock } = run;
    if (lock.dirty !== false) problems.push(`${name}: ran on a dirty tree`);
    for (const [key, part] of RUN_DIGESTS)
      if (lock.digests?.[key] !== parts[part])
        problems.push(
          `${name}: ${part} differs from this tree (run ${key} ${String(lock.digests?.[key])})`,
        );
    const ran = `chromium ${String(lock.chromium?.revision)} ${String(lock.chromium?.version)}`;
    const pinned = `chromium ${browser.revision} ${browser.version}`;
    if (ran !== pinned) problems.push(`${name}: browser ${ran} is not the pinned ${pinned}`);
    const reads = (run.batches ?? []).flatMap((b) => (b.gpu == null ? [] : [b.gpu]));
    if (reads.length === 0) problems.push(`${name}: no GPU read`);
    for (const g of reads) gpus.set(identityHex(g), g);
  }
  if (gpus.size > 1) problems.push(`the runs read ${String(gpus.size)} GPU identities`);
  if (problems.length > 0) throw new Error(problems.join('; '));
  return {
    gpu: [...gpus.values()][0],
    runs: runs.map(({ name, run }) => {
      const argv = run.lock.argv ?? [];
      const at = argv.indexOf('--arm');
      return { name, arm: at < 0 ? null : (argv[at + 1] ?? null), head: run.lock.head ?? null };
    }),
  };
};

/**
 * @typedef {{ digest: string, parts: Record<string, string>, browser: unknown, gpu: unknown,
 *   runs: unknown[] }} ClosureRecord
 */

/**
 * @param {ClosureRecord} record
 * @returns {string[]} each way the record disagrees with itself
 */
export const recordProblems = (record) => {
  /** @type {string[]} */
  const problems = [];
  const own = closureDigest(record.parts);
  if (record.digest !== own) problems.push(`digest ${record.digest} is not its parts' ${own}`);
  if (record.parts['gpu'] !== identityHex(record.gpu))
    problems.push('gpu: the part does not hash the recorded GPU identity');
  if (record.parts['browser'] !== identityHex(record.browser))
    problems.push('browser: the part does not hash the recorded browser');
  return problems;
};

// ---------------------------------------------------------------- CLI

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIST = join(ROOT, 'node_modules/.cache/cnl-ckc-demo/closure/dist');
/** @param {string} path @returns {unknown} */
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
/** The production arm: the shipped adapter's default WebGL route. */
const ARM = 'webgl';
const FONT = ['latin', 'latin-ext'].map(
  (s) =>
    `node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-${s}-wght-normal.woff2`,
);
const GRAPH = ['clinical-network.json', 'clinical-network-layout.json'].map(
  (f) => `kb/generated/graph/${f}`,
);

/** @returns {{ revision: string, version: string }} the Chromium `playwright` pins (`layout-budget.mjs` `chromiumPath`) */
const pinnedBrowser = () => {
  const require = createRequire(import.meta.url);
  const pkg = require.resolve('playwright/package.json').replace(/package\.json$/u, '');
  const core = require
    .resolve('playwright-core/package.json', { paths: [pkg] })
    .replace(/package\.json$/u, '');
  const chromium =
    /** @type {{ browsers: { name: string, revision: string, browserVersion: string }[] }} */ (
      readJson(join(core, 'browsers.json'))
    ).browsers.find((b) => b.name === 'chromium');
  if (chromium === undefined) throw new Error('playwright declares no chromium revision');
  return { revision: chromium.revision, version: chromium.browserVersion };
};

const treeParts = async () => {
  const { build } = await import('vite');
  await build({
    configFile: join(ROOT, 'tools/layout-budget/vite.config.mjs'),
    build: { outDir: DIST, manifest: true },
    logLevel: 'warn',
  });
  const manifest = /** @type {Manifest} */ (readJson(join(DIST, '.vite/manifest.json')));
  /** @param {string} p */
  const at = (p) => join(ROOT, p);
  const browser = pinnedBrowser();
  return {
    browser,
    /** @type {Record<string, string>} */
    parts: {
      build: digest(DIST, files(DIST)),
      arm: digest(
        DIST,
        armClosure(manifest, ARM).map((f) => join(DIST, f)),
      ),
      'app.css': digest(ROOT, [at('src/app.css')]),
      font: digest(ROOT, FONT.map(at)),
      graph: digest(ROOT, GRAPH.map(at)),
      grader: digest(ROOT, [at('tools/layout-budget.mjs'), ...files(at('tools/layout-budget'))]),
      renderer: digest(ROOT, files(at('src/network'))),
      browser: identityHex(browser),
    },
  };
};

const main = async () => {
  const args = process.argv.slice(2);
  /** @param {string} flag */
  const value = (flag) => {
    const at = args.indexOf(flag);
    return at < 0 ? null : (args[at + 1] ?? null);
  };
  const check = value('--check');
  const write = value('--write');
  if (check !== null) {
    const record = /** @type {ClosureRecord} */ (readJson(check));
    const problems = recordProblems(record);
    if (problems.length > 0) throw new Error(`${check}: ${problems.join('; ')}`);
    const current = { ...(await treeParts()).parts, gpu: record.parts['gpu'] ?? '' };
    // The control (`.claude/rules/firing.md`): the real record with its first part flipped must read that part moved.
    const [first = ''] = Object.keys(record.parts).sort();
    const control = requireFiring(
      'closure --check',
      { mutation: `the record's ${first} part flipped`, expect: [first] },
      () => movedParts({ ...record.parts, [first]: `!${String(record.parts[first])}` }, current),
    );
    const moved = movedParts(record.parts, current);
    if (moved.length > 0) {
      process.stdout.write(
        `closure moved: ${moved.join(', ')} — the hardware lane is due, not-run until it reruns on a host (record ${record.digest}, tree ${closureDigest(current)})\n`,
      );
      process.exit(2);
    }
    process.stdout.write(`closure current: ${record.digest}; control: ${control} refused\n`);
    return;
  }
  const tree = await treeParts();
  if (write === null) {
    process.stdout.write(
      `${JSON.stringify({ tree: closureDigest(tree.parts), parts: tree.parts, browser: tree.browser }, null, 1)}\n`,
    );
    return;
  }
  const dirs = args.flatMap((a, i) =>
    a === '--run' && args[i + 1] !== undefined ? [args[i + 1] ?? ''] : [],
  );
  const identity = runIdentity(
    dirs.map((dir) => ({
      name: basename(dir),
      run: /** @type {RunRecord} */ (readJson(join(dir, 'run.json'))),
    })),
    tree.parts,
    tree.browser,
  );
  const parts = { ...tree.parts, gpu: identityHex(identity.gpu) };
  /** @type {ClosureRecord} */
  const record = {
    digest: closureDigest(parts),
    parts,
    browser: tree.browser,
    gpu: identity.gpu,
    runs: identity.runs,
  };
  writeFileSync(write, `${JSON.stringify(record, null, 1)}\n`);
  process.stdout.write(
    `closure ${record.digest} recorded in ${write} from ${String(dirs.length)} runs\n`,
  );
};

if (process.argv[1] === fileURLToPath(import.meta.url))
  main().catch((/** @type {unknown} */ e) => {
    process.stderr.write(`closure: ${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(1);
  });
