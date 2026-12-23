#!/usr/bin/env node
// Real-browser proof that the shipped static build answers a question.
//
// Everything else in the gate runs the engine under Node. This is the only check
// that exercises the built bundle, the module worker, the hashed PVM fetch and
// the rendered answer together, and it serves them from a NESTED path because
// `base: './'` is the whole reason a nested static host works at all.
//
// The expected terms are re-derived from the vendored bag at run time, so
// the check cannot drift from the knowledge base it claims to reproduce.

import { readdirSync, readFileSync } from 'node:fs';
import { cp, rm } from 'node:fs/promises';
import { join } from 'node:path';

import { expectedAnswer } from './answer-oracle.mjs';
import { failWith, withBuiltSite } from './browser.mjs';
import {
  askedAssets,
  FALLBACK_REQUEST,
  FULL_ENGINE_MARKER,
  fallbackSplit,
  NETWORK_LAZINESS_CONTROLS,
  networkLaziness,
} from './bundle.mjs';
import { requireFiring } from './control.mjs';
import { sha256, verifyBag } from './kb/bag.mjs';
import { loadManifest, payloadSource, ROOT } from './kb/paths.mjs';

const QUESTION = 'when-to-use-opioids';
const NESTED = 'some/nested';
/** The firing input: the same build served with its hashed saved state removed. */
const STRIPPED = 'some/stripped';

/** @type {(message: string) => never} */
const fail = failWith('smoke');

/**
 * The lane's boot grader: the page must reach `ready`. Waiting for either terminal state
 * names a boot-error at once instead of letting it run out a 45 s timeout.
 *
 * @param {import('./browser.mjs').Page} page
 * @param {string} at
 * @returns {Promise<string | undefined>} the refusal, when the engine did not boot
 */
const bootRefusal = async (page, at) => {
  await page.waitForSelector('[data-engine="ready"], [data-engine="error"]', { timeout: 45_000 });
  return (await page.locator('[data-engine="error"]').count()) > 0
    ? `${at}: the engine reached boot-error instead of ready`
    : undefined;
};

/**
 * Why the served build is stale against the bag, if it is.
 *
 * `pnpm build` copies whatever `kb/generated` holds, so a skipped `pnpm kb:build` ships a page
 * that boots and answers from an older knowledge base. The manifest must record the input digest
 * the bag yields NOW, and the served saved state must be the bytes that manifest records.
 *
 * @param {string} dist
 * @param {string} inputDigest
 * @param {import('./kb/paths.mjs').KbManifest} manifest
 * @param {(path: string) => Uint8Array} [read]
 * @returns {string[]}
 */
const staleness = (dist, inputDigest, manifest, read = (path) => readFileSync(path)) => {
  /** @type {string[]} */
  const failures = [];
  if (manifest.input.sha256 !== inputDigest) {
    failures.push(
      `kb/generated was built from input ${manifest.input.sha256.slice(0, 12)}, ` +
        `the bag now yields ${inputDigest.slice(0, 12)}; run pnpm kb:build`,
    );
  }
  const record = manifest.assets.find((asset) => asset.kind === 'pvm');
  const served = readdirSync(join(dist, 'assets')).filter((name) => /^kb-.+\.pvm$/u.test(name));
  const [pvm] = served;
  if (record === undefined || pvm === undefined || served.length !== 1) {
    failures.push(`expected one served saved state, found ${String(served.length)}`);
  } else if (sha256(read(join(dist, 'assets', pvm))) !== record.sha256) {
    failures.push(`served ${pvm} is not the saved state the manifest records`);
  }
  return failures;
};

/** Strings only the swipl-wasm bundle carries: an engine export and the Emscripten wasm handle. */
const ENGINE_MARKERS = ['PL_new_term_ref', 'wasmBinary'];

/**
 * The engine rides the worker chunk alone: no chunk `index.html` loads carries an engine
 * marker, and exactly one worker chunk carries them all, beside the hashed PVM it fetches.
 *
 * @param {string} dist
 * @param {(path: string) => string} [read]
 * @returns {string[]}
 */
const engineSplit = (dist, read = (path) => readFileSync(path, 'latin1')) => {
  /** @type {string[]} */
  const failures = [];
  const entries = [
    ...read(join(dist, 'index.html')).matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.js)"/gu),
  ].map((match) => match[1] ?? '');
  if (entries.length === 0) failures.push('index.html loads no entry chunk');
  for (const entry of entries) {
    const hit = ENGINE_MARKERS.find((marker) => read(join(dist, entry)).includes(marker));
    if (hit !== undefined) failures.push(`entry chunk ${entry} carries engine code (${hit})`);
  }
  const workers = readdirSync(join(dist, 'assets')).filter(
    (name) =>
      /^worker-.+\.js$/u.test(name) &&
      ENGINE_MARKERS.every((marker) => read(join(dist, 'assets', name)).includes(marker)),
  );
  if (workers.length !== 1) {
    failures.push(`expected one worker chunk carrying the engine, found ${String(workers.length)}`);
  }
  return failures;
};

/**
 * The trace against the proof: the relations the network joins to the clause lines the ladder prints,
 * each listed once, computed here from the asset.
 *
 * @param {readonly string[]} listed @param {readonly number[]} cited
 * @returns {string | undefined}
 */
const gradeTrace = (listed, cited) => {
  const parsed = /** @type {unknown} */ (
    JSON.parse(readFileSync(join(ROOT, 'kb/generated/graph/clinical-network.json'), 'utf8'))
  );
  const asset = /** @type {import('../src/network/asset.ts').NetworkAsset} */ (parsed);
  const used = new Set(
    asset.occurrences
      .filter((row) => row.lines.some((line) => cited.includes(line)))
      .map((row) => row.key),
  );
  const owed = [...asset.lines, ...asset.loops]
    .filter((relation) => relation.occurrences.some((key) => used.has(key)))
    .map((relation) => relation.id)
    .sort();
  if (owed.length === 0) return 'the proof cites no relation of the network';
  return JSON.stringify([...listed].sort()) === JSON.stringify(owed)
    ? undefined
    : `the trace lists ${[...listed].sort().join(' ')}, its proof cites ${owed.join(' ')}`;
};

const expected = expectedAnswer(QUESTION, fail);

await withBuiltSite(
  { tool: 'smoke', fail, nested: NESTED },
  async ({ root, origin, url, log, browser }) => {
    const manifest = loadManifest();
    if (manifest === undefined) fail('no build manifest; run pnpm kb:build');
    const bags = readdirSync(join(ROOT, 'kb')).filter((name) => name.endsWith('.tar.gz'));
    if (bags.length !== 1) fail(`expected one vendored bag in kb/, found ${String(bags.length)}`);
    const { files } = verifyBag(readFileSync(join(ROOT, 'kb', /** @type {string} */ (bags[0]))));
    const inputDigest = sha256(Buffer.from(payloadSource(files).source, 'utf8'));
    const dist = join(ROOT, 'dist');
    const staleControls = [
      requireFiring(
        'smoke',
        { mutation: 'the manifest input digest altered', expect: ['was built from input'] },
        () =>
          staleness(dist, inputDigest, {
            ...manifest,
            // A different first hex digit: a fixed `0` is the identity on a digest that opens with one.
            input: {
              ...manifest.input,
              sha256: `${manifest.input.sha256.startsWith('0') ? '1' : '0'}${manifest.input.sha256.slice(1)}`,
            },
          }),
      ),
      requireFiring(
        'smoke',
        {
          mutation: 'one byte of the served saved state flipped',
          expect: ['is not the saved state the manifest records'],
        },
        () =>
          staleness(dist, inputDigest, manifest, (path) => {
            const bytes = new Uint8Array(readFileSync(path));
            bytes[0] = (bytes[0] ?? 0) ^ 0xff;
            return bytes;
          }),
      ),
    ];
    const worker = readdirSync(join(dist, 'assets')).find((name) => /^worker-.+\.js$/u.test(name));
    staleControls.push(
      requireFiring(
        'smoke',
        { mutation: 'the worker chunk read as the entry chunk', expect: ['carries engine code'] },
        () =>
          engineSplit(dist, (path) =>
            /\/assets\/index-[^/]+\.js$/u.test(path) && worker !== undefined
              ? readFileSync(join(dist, 'assets', worker), 'latin1')
              : readFileSync(path, 'latin1'),
          ),
      ),
    );
    const split = engineSplit(dist);
    if (split.length > 0) fail(`engine split: ${split.join('; ')}`);
    const fallback = fallbackSplit(dist);
    if (fallback.failures.length > 0) fail(`QLF fallback split: ${fallback.failures.join('; ')}`);
    const entryChunk = /src="\.\/assets\/([^"]+\.js)"/u.exec(
      readFileSync(join(dist, 'index.html'), 'utf8'),
    )?.[1];
    const engineChunk = fallback.chunk;
    if (worker === undefined || entryChunk === undefined || engineChunk === undefined) {
      fail('the build carries no worker, entry or full-engine chunk');
    }
    // Each control edits one chunk of the real build in memory.
    staleControls.push(
      requireFiring(
        'smoke',
        {
          mutation: 'the full engine marker appended to the worker chunk',
          expect: [`eager chunk ${worker}`],
        },
        () =>
          fallbackSplit(dist, (name, code) =>
            name === worker ? `${code}\n// ${FULL_ENGINE_MARKER}\n` : code,
          ).failures,
      ),
      requireFiring(
        'smoke',
        {
          mutation: 'the entry statically importing the full engine chunk',
          expect: [`eager chunk ${engineChunk}`],
        },
        () =>
          fallbackSplit(dist, (name, code) =>
            name === entryChunk ? `import"./${engineChunk}";${code}` : code,
          ).failures,
      ),
    );
    const stale = staleness(dist, inputDigest, manifest);
    if (stale.length > 0) fail(`stale build: ${stale.join('; ')}`);

    /** @type {string | undefined} */
    let raised;
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.on('pageerror', (error) => {
      raised ??= `page raised ${error.message}`;
    });
    const asked = askedAssets(page);

    // Control first, on the lane's own grader: a build whose saved state is gone must be refused.
    const stripped = join(root, STRIPPED);
    await cp(join(ROOT, 'dist'), stripped, { recursive: true });
    for (const name of readdirSync(join(stripped, 'assets'))) {
      if (/^kb-.+\.pvm$/u.test(name)) await rm(join(stripped, 'assets', name));
    }
    const strippedPage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await strippedPage.goto(`${origin}/${STRIPPED}/`, {
      waitUntil: 'load',
      timeout: 45_000,
    });
    const controlRefusal = await bootRefusal(strippedPage, 'pvm-stripped copy');
    if (controlRefusal === undefined)
      fail('control did not fire: a build without its saved state booted');

    await page.goto(url, { waitUntil: 'load', timeout: 45_000 });
    const refusal = await bootRefusal(page, 'built output');
    if (refusal !== undefined) fail(refusal);

    await page.locator('[role="combobox"]').click();
    await page.locator(`[role="option"][id$="-option-${QUESTION}"]`).click();
    await page.locator('[data-action="run"]').click();

    const points = page.locator('section[aria-labelledby] .answer-point');
    await page.waitForSelector('section[aria-labelledby] .answer-point', { timeout: 45_000 });
    if ((await page.locator('.thread .turn').count()) !== 1)
      fail('the answer did not render as one assistant response');
    if ((await page.locator('.question-turn, .assistant-mark').count()) !== 0)
      fail('the response repeated the question or rendered a redundant avatar');
    if ((await page.locator('input[type="radio"]').count()) !== 0)
      fail('source solutions regressed into competing answer choices');
    if ((await page.locator('.explanation').getAttribute('open')) !== null)
      fail('source explanation was expanded before the user requested it');

    // Source mechanics stay behind the answer's explanation disclosure. Opening
    // both layers proves the controls while leaving them secondary in normal use.
    await page.locator('.explanation > summary').click();
    await page.locator('.canonical summary').click();

    const answer = page.locator('section[aria-labelledby] .canonical code');
    await answer.waitFor({ timeout: 45_000 });
    const rendered = (await answer.textContent())?.trim();
    if (rendered !== expected.serialized) {
      fail(
        `rendered answer differs from the bag\n  bag: ${expected.serialized}\n  dom: ${String(rendered)}`,
      );
    }

    const sourceButtons = await page.locator('.source-picker button').count();
    if (sourceButtons !== expected.rows) {
      fail(`expected ${String(expected.rows)} selectable sources, rendered ${sourceButtons}`);
    }
    const bullets = await points.count();
    if (bullets === 0) fail('the structured answer rendered no deterministic advice statements');
    const citations = await page.locator('.answer-point .citations button').count();
    if (citations < expected.rows) fail('the combined answer omitted source citations');
    if ((await page.locator('.source-card blockquote').count()) !== 1)
      fail('the open explanation rendered no exact source passage');
    if ((await page.locator('[data-engine="error"]').count()) > 0)
      fail('the engine reported an error');

    // Find in graph is itself the reader's ask for the network: one click loads it, opens the trace of
    // the selected source's live proof and lands on it (`.agent/contracts/g6.md` A3, A7).
    const findInGraph = page.locator('[data-action="find-in-graph"]');
    await findInGraph.waitFor({ timeout: 45_000 });
    const texts = async (/** @type {string} */ selector, /** @type {string} */ read) =>
      /** @type {string[]} */ (
        await page.evaluate(
          `[...document.querySelectorAll(${JSON.stringify(selector)})].map((node) => ${read})`,
        )
      );
    const cited = (await texts('.proof-steps:not(.premises) li span', 'node.textContent')).map(
      (label) => Number(/\d+/u.exec(label)?.[0]),
    );
    if (cited.length === 0 || cited.some(Number.isNaN))
      fail(`the ladder names no clause line: ${cited.join(' ')}`);
    const before = [...asked];
    await findInGraph.click();
    await page.waitForSelector('[data-network][data-view="trace"]', { timeout: 45_000 });
    // The page draws a trace once it laid it out: no notice, and the last frame is this view's.
    await page.waitForFunction(
      `(() => {
        const canvas = document.querySelector('[data-network-canvas] canvas:last-of-type');
        return document.querySelector('[data-network-notice]') === null &&
          canvas?.dataset.drawnGeneration !== undefined &&
          canvas.dataset.drawnGeneration === canvas.dataset.viewGeneration;
      })()`,
      undefined,
      { timeout: 45_000 },
    );
    const traced = await texts('[data-network-panel] [data-relation]', 'node.dataset.relation');
    const traceFault = gradeTrace(traced, cited);
    if (traceFault !== undefined) fail(traceFault);
    staleControls.push(
      requireFiring(
        'smoke',
        { mutation: 'one traced relation dropped', expect: ['the trace lists'] },
        () => [gradeTrace(traced.slice(1), cited) ?? ''].filter((fault) => fault !== ''),
      ),
    );
    const sourceName = (
      (await page.locator('.source-heading .document-id').textContent()) ?? ''
    ).trim();
    const traceSource = (await page.locator('[data-trace-source]').textContent()) ?? '';
    if (sourceName === '' || !traceSource.includes(sourceName))
      fail(`the trace names ${traceSource}, the selected source is ${sourceName}`);
    const landing = /** @type {{top: number, header: number, focused: boolean, route: string}} */ (
      await page.evaluate(`(() => ({
        top: document.querySelector('.network').getBoundingClientRect().top,
        header: document.querySelector('header').getBoundingClientRect().bottom,
        focused: document.activeElement === document.querySelector('[data-network-heading]'),
        route: document.querySelector('[data-network-canvas] canvas:last-of-type').dataset.geometry,
      }))()`)
    );
    if (landing.top < landing.header || landing.top > landing.header + 40)
      fail(
        `the network landed at ${String(landing.top)} px, the header ends at ${String(landing.header)}`,
      );
    if (!landing.focused) fail('Find in graph left the focus off the trace');
    const seen = { before, after: asked, trace: true };
    const eager = networkLaziness(dist, seen);
    if (eager.length > 0) fail(eager.join('; '));
    for (const { mutation, expect, plant } of NETWORK_LAZINESS_CONTROLS)
      staleControls.push(
        requireFiring('smoke', { mutation, expect }, () => networkLaziness(dist, plant(seen))),
      );

    const taken = log.filter((entry) => FALLBACK_REQUEST.test(entry.path));
    if (taken.length > 0) {
      fail(`a sound image took the QLF fallback: ${taken.map((e) => e.path).join(', ')}`);
    }

    const broken = log.filter(
      (entry) => entry.status !== 200 && entry.path.startsWith(`/${NESTED}`),
    );
    if (broken.length > 0) fail(`nested assets missing: ${broken.map((e) => e.path).join(', ')}`);
    if (raised !== undefined) fail(raised);

    const served = log.filter((entry) => entry.status === 200).length;
    console.log(
      `smoke: ok — ${url} combined ${String(expected.rows)} Prolog solutions into ` +
        `${String(bullets)} cited deterministic statements, ` +
        `${served} nested requests served, none of them the lazy QLF fallback (${engineChunk}), ` +
        `Find in graph traced ${String(traced.length)} relations of ${sourceName} by ${landing.route}, ` +
        `saved state current with bag input ` +
        `${inputDigest.slice(0, 12)}; controls: ${staleControls.join(', ')}, a pvm-stripped copy refused at boot`,
    );
  },
);
