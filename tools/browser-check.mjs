#!/usr/bin/env node
// Browser claims `pnpm smoke` does not reach.
//
// Both deployment modes, dev server and built output, are checked against the
// SAME expectation, read out of the build manifest rather than written down.
//
// Cooperative cancel must be delivered between solutions in a real browser, not
// only in Node. The dev server is what makes that provable: it
// serves modules, so the page can drive `EngineClient` against a real module
// worker instead of guessing at a UI race.
//
// Outside `pnpm gate` on the `pnpm smoke` precedent: it needs a real browser.

import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { copyFile, cp, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

import { expectedAnswer, questionOf } from './answer-oracle.mjs';
import { failWith, OVERFLOW_PROBE, withBuiltSite } from './browser.mjs';
import {
  askedAssets,
  FALLBACK_REQUEST,
  NETWORK_LAZINESS_CONTROLS,
  networkLaziness,
} from './bundle.mjs';
import { requireFiring } from './control.mjs';
import {
  CATALOG,
  cmapOf,
  cut,
  expectedPoints,
  originalPath,
  rangeOf,
  shippedUrl,
  SUBSETS,
} from './fonts.mjs';
import { loadManifest, ROOT } from './kb/paths.mjs';
import { CACHE_PREFIX, plan, serviceWorker } from './offline-sw.mjs';

const NESTED = 'some/nested';
/** The face firing input: the same build with its Japanese woff2 files renamed away. */
const FACELESS = 'some/faceless';
const PARITY = 'some/parity';
/** A copy of the build whose saved state is truncated, so only the QLF fallback can boot. */
const FALLBACK = 'some/fallback';
/** Served by the same server, which severs every request under it while `offlineDown` holds. */
const OFFLINE = 'some/offline';
let offlineDown = false;
const READY = '[data-engine="ready"]';
const ERRORED = '[data-engine="error"]';
const TIMEOUT = 60_000;
/** Long enough that solutions are still arriving, short enough to stay inside the run. */
const ABORT_AFTER_MS = 400;
/** The narrowest viewport the presentation promises to contain. */
const NARROW = 320;

/** @type {(message: string) => never} */
const fail = failWith('browser-check');

/** The count the build recorded; the DOM must report this, never a literal here. */
const documents = loadManifest()?.contract.documents;
if (documents === undefined) fail('no build manifest; run pnpm kb:build');

/**
 * Start the Vite dev server and wait for the URL it prints.
 *
 * The port is read from the process rather than chosen here, so a busy default
 * relocates the server instead of failing the check.
 *
 * @returns {Promise<{ url: string, stop: () => void }>}
 */
const devServer = () =>
  new Promise((resolve, reject) => {
    // `detached` puts pnpm AND the vite it execs into one process group, and `stop` signals
    // the group. Signalling the child alone reaps the pnpm wrapper and orphans vite, which
    // keeps the inherited stdout pipe open — the check then prints its success line and hangs
    // forever, taking `pnpm release:check` with it.
    const child = spawn('pnpm', ['exec', 'vite', '--host', '127.0.0.1'], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true,
    });
    const stop = () => {
      const { pid } = child;
      if (pid === undefined) return;
      try {
        process.kill(-pid, 'SIGTERM');
      } catch {
        // Already gone: the group exited between the check and the signal.
      }
    };
    const timer = setTimeout(() => {
      stop();
      reject(new Error('vite printed no local URL within 60 s'));
    }, TIMEOUT);
    let seen = '';
    child.stdout.on('data', (chunk) => {
      seen += String(chunk);
      // Vite colours the port wherever colour is on, a GitHub runner included.
      const url = /(http:\/\/127\.0\.0\.1:\d+\/)/.exec(stripVTControlCharacters(seen))?.[1];
      if (url === undefined) return;
      clearTimeout(timer);
      resolve({ url, stop });
    });
    child.stderr.on('data', (chunk) => {
      seen += String(chunk);
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`vite exited with ${String(code)}: ${seen.slice(-400)}`));
    });
  });

/**
 * Open the About disclosure and read the document count the engine reported.
 *
 * @param {import('./browser.mjs').Page} page
 * @param {string} mode
 * @returns {Promise<number>}
 */
const readDocuments = async (page, mode) => {
  // Waiting for `ready` alone turns every boot failure into a 60 s timeout with a
  // stack trace. Waiting for either terminal state reports the real one in seconds.
  await page.waitForSelector(`${READY}, ${ERRORED}`, { timeout: TIMEOUT });
  if ((await page.locator(ERRORED).count()) > 0) {
    fail(`${mode}: engine reached boot-error instead of ready`);
  }
  // The count ships inside a closed `<details>`, so wait for the node, not its visibility.
  // It is read from the attribute the panel binds, never parsed out of a localized sentence.
  const corpus = page.locator('details.about [data-documents]');
  await corpus.waitFor({ state: 'attached', timeout: TIMEOUT });
  const reported = await corpus.getAttribute('data-documents');
  if (reported === null || !/^\d+$/u.test(reported)) {
    fail(`${mode}: About panel carries no document count: ${String(reported)}`);
  }
  return Number(reported);
};

/**
 * Records the run status region from mount on: `[phase, text]` per DOM change, the phase read
 * off `main`'s `data-boot-phase` handle, else its `data-engine` state.
 */
const BOOT_RECORDER = `(() => {
  window.__bootEvents = [];
  new MutationObserver((_, watcher) => {
    const status = document.querySelector('p.status[role="status"]:not([data-chat-status])');
    if (status === null) return;
    watcher.disconnect();
    const record = () => {
      const main = document.querySelector('main');
      window.__bootEvents.push([main?.dataset.bootPhase ?? main?.dataset.engine ?? '', status.textContent ?? '']);
    };
    record();
    new MutationObserver(record).observe(status, { childList: true, characterData: true, subtree: true });
  }).observe(document, { childList: true, subtree: true });
})()`;

const BOOT_PHASES = 'start → fetch → load → verify → ready';

/**
 * d5: one status change per phase, in a sound boot's order, no percentage, and a fetch that
 * names the size the static server declares.
 *
 * @param {unknown} recorded
 * @returns {string | undefined} the defect, or `undefined`
 */
const gradeBootPhases = (recorded) => {
  const events = /** @type {[string, string][]} */ (Array.isArray(recorded) ? recorded : []);
  const phases = events.map(([phase]) => phase).join(' → ');
  if (phases !== BOOT_PHASES) return `boot phases read "${phases}", expected "${BOOT_PHASES}"`;
  const texts = events.map(([, text]) => text);
  if (new Set(texts).size !== texts.length) return `a boot status repeats: ${texts.join(' | ')}`;
  if (texts.some((text) => text.includes('%'))) return 'a boot status states a percentage';
  if (!/\d+ kB/u.test(texts[1] ?? '')) return `the fetch status names no size: ${String(texts[1])}`;
  return undefined;
};

const PDFJS_VIEWER = /\/assets\/pdf-viewer-[^/]+\.js$/u;
const PDFJS_WORKER = /\/assets\/pdf\.worker\.min-[^/]+\.mjs$/u;

/** The viewer's own comparison, re-stated: NFKC, no whitespace or soft hyphen, case folded. */
const foldText = (/** @type {string} */ text) =>
  [...text]
    .map((char) => char.normalize('NFKC').toLowerCase())
    .join('')
    .replace(/[\s\u00ad]/gu, '');

/**
 * d41: the page the owned viewer drew and the text it marked, read from the DOM, against the
 * coverage row on disk.
 *
 * @param {{document?: string, page?: string, coverage?: string, marked: string}} shown
 * @param {{region: {page: number}, source: {text: string}}} evidence
 * @returns {string | undefined} the defect, or `undefined`
 */
const gradeViewer = (shown, evidence) => {
  if (shown.page !== String(evidence.region.page)) {
    return `the viewer drew page ${String(shown.page)}, the coverage row records page ${String(evidence.region.page)}`;
  }
  if (shown.coverage !== 'whole')
    return `the viewer located the passage as ${String(shown.coverage)}`;
  if (!foldText(shown.marked).includes(foldText(evidence.source.text))) {
    return 'the marked text does not hold the passage';
  }
  return undefined;
};

/**
 * PDF.js stays unrequested until the reader opens a page; then the first answer's ladder draws
 * its coverage row's physical page with the passage marked.
 *
 * @param {import('./browser.mjs').Browser} browser @param {string} url
 * @param {import('./browser.mjs').LogEntry[]} log
 * @returns {Promise<{page: string, document: string, marks: number}>}
 */
const pageViewerLeg = async (browser, url, log) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(url, { waitUntil: 'load', timeout: TIMEOUT });
  await page.waitForSelector(READY, { timeout: TIMEOUT });
  await page.locator('[role="combobox"]').click();
  await page.locator('[role="option"]').first().click();
  await page.locator('[data-action="run"]').click();
  await page.waitForSelector('section.answer-region[aria-busy="false"] .explanation', {
    timeout: TIMEOUT,
  });
  await page.locator('.explanation > summary').click();
  await page.locator('details.ladder > summary').click();
  await page.waitForSelector('.ladder .disclosures', { timeout: TIMEOUT });
  if (log.some((entry) => PDFJS_VIEWER.test(entry.path) || PDFJS_WORKER.test(entry.path))) {
    fail('page viewer: PDF.js was requested before the reader opened a page');
  }
  await page.locator('[data-action="load-page-viewer"]').click();
  await page.waitForSelector('.ladder .page-viewer:not([data-state="rendering"])', {
    timeout: TIMEOUT,
  });
  const shown =
    /** @type {{document?: string, page?: string, coverage?: string, state?: string, status: string, marked: string, marks: number}} */ (
      await page.evaluate(`(() => {
      const viewer = document.querySelector('.ladder .page-viewer');
      const marks = [...viewer.querySelectorAll('.textLayer .passage')];
      return { ...viewer.dataset, status: viewer.querySelector('.viewer-status').textContent,
        marked: marks.map((mark) => mark.textContent).join(''), marks: marks.length };
    })()`)
    );
  await page.close();
  if (shown.state !== 'rendered') fail(`page viewer: ${shown.status}`);
  if (!log.some((entry) => PDFJS_VIEWER.test(entry.path))) {
    fail('page viewer: opening a page requested no PDF.js chunk');
  }
  if (!log.some((entry) => PDFJS_WORKER.test(entry.path))) {
    fail('page viewer: opening a page requested no PDF.js worker');
  }
  /** @type {unknown} */
  const parsed = JSON.parse(
    readFileSync(
      join(ROOT, 'kb', 'generated', 'provenance', 'documents', `${String(shown.document)}.json`),
      'utf8',
    ),
  );
  const evidence = /** @type {{region: {page: number}, source: {text: string}}} */ (parsed);
  const defect = gradeViewer(shown, evidence);
  if (defect !== undefined) fail(`page viewer: ${defect}`);
  // Control: the same reading with its marks stripped must be refused by the same grader.
  if (gradeViewer({ ...shown, marked: '' }, evidence) === undefined) {
    fail('control did not fire: a page viewer with no marked text graded clean');
  }
  return { page: String(shown.page), document: String(shown.document), marks: shown.marks };
};

const CORPUS_INDEX = /\/assets\/corpus-index-[^/]+\.json$/u;

/**
 * An opened corpus document, read from the DOM, against its evidence on disk.
 *
 * @param {{document?: string, page?: string, state?: string, passage: string}} shown
 * @param {{region: {page: number}, source: {text: string}}} evidence
 * @returns {string | undefined} the defect, or `undefined`
 */
const gradeCorpusOpen = (shown, evidence) => {
  if (shown.state !== 'rendered') return `page viewer ended ${String(shown.state)}`;
  if (shown.passage !== evidence.source.text) {
    return `${String(shown.document)} showed a passage its evidence does not hold`;
  }
  if (shown.page !== String(evidence.region.page)) {
    return `drew page ${String(shown.page)}, ${String(shown.document)} records ${String(evidence.region.page)}`;
  }
  return undefined;
};

/**
 * d43: the corpus browser requests its list only when opened, lists every document the manifest
 * records, and opens one through the ladder's resolver and page viewer.
 *
 * @param {import('./browser.mjs').Browser} browser @param {string} url
 * @param {import('./browser.mjs').LogEntry[]} log
 * @returns {Promise<{listed: number, document: string, page: string}>}
 */
const corpusLeg = async (browser, url, log) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(url, { waitUntil: 'load', timeout: TIMEOUT });
  await page.waitForSelector(READY, { timeout: TIMEOUT });
  if (log.some((entry) => CORPUS_INDEX.test(entry.path))) {
    fail('corpus browser: its document list was requested before the reader opened it');
  }
  await page.locator('[data-action="browse-corpus"]').click();
  await page.waitForSelector('.corpus-browser [data-documents]', { timeout: TIMEOUT });
  if (!log.some((entry) => CORPUS_INDEX.test(entry.path))) {
    fail('corpus browser: opening it requested no document list');
  }
  const listed = Number(
    await page.locator('.corpus-browser [data-documents]').getAttribute('data-documents'),
  );
  const rows = await page.locator('.corpus-browser [data-action="open-document"]').count();
  if (listed !== documents || rows !== documents) {
    fail(
      `corpus browser: listed ${String(listed)} documents in ${String(rows)} rows, manifest records ${String(documents)}`,
    );
  }
  await page.locator('.corpus-browser [data-action="open-document"]').first().click();
  await page.waitForSelector('.corpus-document blockquote', { timeout: TIMEOUT });
  await page.locator('.corpus-document [data-action="load-page-viewer"]').click();
  await page.waitForSelector('.corpus-document .page-viewer:not([data-state="rendering"])', {
    timeout: TIMEOUT,
  });
  const shown = /** @type {{document?: string, page?: string, state?: string, passage: string}} */ (
    await page.evaluate(`(() => {
      const panel = document.querySelector('.corpus-document');
      return { ...panel.querySelector('.page-viewer').dataset,
        passage: panel.querySelector('blockquote').textContent };
    })()`)
  );
  await page.close();
  /** @type {unknown} */
  const parsed = JSON.parse(
    readFileSync(
      join(ROOT, 'kb', 'generated', 'provenance', 'documents', `${String(shown.document)}.json`),
      'utf8',
    ),
  );
  const evidence = /** @type {{region: {page: number}, source: {text: string}}} */ (parsed);
  const defect = gradeCorpusOpen(shown, evidence);
  if (defect !== undefined) fail(`corpus browser: ${defect}`);
  // Control: the same reading with one character of its passage changed must be refused.
  if (gradeCorpusOpen({ ...shown, passage: `${shown.passage}.` }, evidence) === undefined) {
    fail('control did not fire: a corpus passage the evidence does not hold graded clean');
  }
  return { listed, document: String(shown.document), page: String(shown.page) };
};

/** States measured, counted rather than written down: adding one must not restate it. */
let narrowStates = 0;

/**
 * Fail unless the page fits its viewport in the given interaction state.
 *
 * @param {import('./browser.mjs').Page} page
 * @param {string} state
 * @returns {Promise<void>}
 */
const fitsNarrow = async (page, state) => {
  narrowStates += 1;
  const seen =
    /** @type {{limit: number, scrollWidth: number, worst?: {right: number, at: string}}} */ (
      await page.evaluate(OVERFLOW_PROBE)
    );
  if (seen.scrollWidth > seen.limit) {
    fail(
      `${NARROW}px ${state}: document scrolls to ${seen.scrollWidth}px in a ${seen.limit}px viewport`,
    );
  }
  if (seen.worst !== undefined) {
    fail(
      `${NARROW}px ${state}: ${seen.worst.at} reaches ${Math.round(seen.worst.right)}px past ${seen.limit}px`,
    );
  }
};

/**
 * Fail unless the rendered canonical answer is byte-equal to the bag-derived expectation.
 *
 * `pnpm smoke` grades one question at one viewport in English. This grades whatever the page
 * itself selected, at the narrowest viewport, in both locales — the pair is what decides that
 * translating the interface leaves the engine's own answer untouched.
 *
 * @param {import('./browser.mjs').Page} page
 * @param {string} leg
 * @param {string} expected
 * @returns {Promise<void>}
 */
const canonicalMatches = async (page, leg, expected) => {
  const rendered = ((await page.locator('.canonical code').textContent()) ?? '').trim();
  if (rendered === expected) return;
  // The answer runs to kilobytes, so name the first divergent byte and show a window around
  // it rather than printing two walls of Prolog and leaving the reader to diff them.
  let at = 0;
  while (at < expected.length && expected[at] === rendered[at]) at += 1;
  /** @type {(text: string) => string} */
  const window = (text) => `…${text.slice(Math.max(0, at - 40), at + 60)}…`;
  fail(
    `${leg}: rendered answer differs from the bag at byte ${String(at)} ` +
      `(bag ${String(expected.length)} B, dom ${String(rendered.length)} B)\n` +
      `  bag: ${window(expected)}\n  dom: ${window(rendered)}`,
  );
};

/**
 * The Japanese subset, hashed by the build. It must be absent from the request log
 * while the page is English and present once the page is Japanese.
 */
const JAPANESE_FACE = /biz-udpgothic-japanese-\d+-normal[^/]*\.woff2$/u;

/**
 * The two Japanese `@font-face` rows and how many the browser has actually fetched.
 * `unicode-range` is the whole font budget — bytes an English visitor must never
 * pay — and `document.fonts` is where that is decidable, because a declared
 * face stays `unloaded` until a glyph inside its range needs rendering.
 */
const FACE_PROBE = `(async () => {
  await document.fonts.ready;
  const faces = [...document.fonts].filter((face) => face.family === 'BIZ UDPGothic');
  return { declared: faces.length, loaded: faces.filter((face) => face.status === 'loaded').length };
})()`;

/**
 * The Japanese face grader: ask the font set for a Japanese glyph and read whether a
 * `BIZ UDPGothic` face actually loaded. A missing file rejects the load at once, so a lost face
 * is named immediately instead of running out a timeout.
 */
const FACE_SETTLED = `(async () => {
  try {
    await document.fonts.load('16px "BIZ UDPGothic"', 'あ');
  } catch {
    return false;
  }
  return [...document.fonts].some((face) => face.family === 'BIZ UDPGothic' && face.status === 'loaded');
})()`;

/** Drives a real module worker in the page; a string keeps it out of Node's scope. */
const CANCEL_PROBE = `(async () => {
  const { EngineClient } = await import('/src/engine/client.ts');
  const { BUDGET_MAX } = await import('/src/engine/budget.ts');
  const { UNDATED } = await import('/src/engine/context.ts');
  const client = new EngineClient();
  try {
    const booted = await client.boot();
    if (booted.kind !== 'booted') return { error: 'boot returned ' + booted.kind };
    const budget = { ...BUDGET_MAX, wallClockMs: 30000 };
    const controller = new AbortController();
    setTimeout(() => controller.abort(), ${String(ABORT_AFTER_MS)});
    const started = performance.now();
    const outcome = await client.query('between(1,100000000,X).', budget, UNDATED, controller.signal);
    const elapsed = performance.now() - started;
    // Same engine, straight after: a cooperative cancel must not cost the session.
    const after = await client.query('guideline_document(D,_,_,_).', { ...budget, answerCap: 1 }, UNDATED);
    return {
      documents: booted.contract.documents,
      kind: outcome.kind,
      solutions: outcome.solutions ? outcome.solutions.length : -1,
      cap: budget.answerCap,
      elapsed,
      after: after.kind,
    };
  } finally {
    client.dispose();
  }
})()`;

/**
 * One locale's pass over every interaction state at the narrowest viewport.
 *
 * Each leg opens its own page, and each page is its own browser context, so the
 * lazy-load assertions read only the requests that leg made. The Japanese leg
 * switches language before the first state, so every state is measured in the
 * script with no word spaces; the English leg proves its whole run never fetched
 * the Japanese face.
 *
 * @param {import('./browser.mjs').Browser} browser
 * @param {string} builtUrl
 * @param {'en' | 'ja'} lang
 * @returns {Promise<{ question: string, expectedCanonical: { serialized: string, rows: number } }>}
 */
const narrowSweep = async (browser, builtUrl, lang) => {
  const since = log.length;
  /** @type {(pattern: RegExp) => boolean} */
  const requested = (pattern) => log.slice(since).some((entry) => pattern.test(entry.path));
  const page = await browser.newPage({ viewport: { width: NARROW, height: 720 } });
  page.on('pageerror', (error) => {
    raised ??= `narrow ${lang} viewport raised ${error.message}`;
  });
  await page.goto(builtUrl, { waitUntil: 'load', timeout: TIMEOUT });
  await page.waitForSelector(READY, { timeout: TIMEOUT });
  if (lang === 'ja') {
    await page.locator('[data-action="language-switch"]').click();
    await page.waitForSelector('html[lang="ja"]', { timeout: TIMEOUT });
    if (!(await page.evaluate(FACE_SETTLED))) {
      fail('Japanese rendered without the Japanese face; the interface is in fallback glyphs');
    }
    if (!requested(JAPANESE_FACE)) {
      fail('Japanese rendered without the Japanese face; the interface is in fallback glyphs');
    }
  }
  await fitsNarrow(page, `${lang} idle`);
  await page.locator('[role="combobox"]').click();
  await fitsNarrow(page, `${lang} listbox open`);
  // E9 — the oracle follows the page's own selection, so the option's id is read before the
  // click closes the listbox rather than the question being written down here.
  const firstOption = page.locator('[role="option"]:first-of-type');
  const question = questionOf(await firstOption.getAttribute('id'), fail);
  const expectedCanonical = expectedAnswer(question, fail);
  await firstOption.click();
  await page.locator('[data-action="run"]').click();
  // Engine-authored text is the whole risk, so measure once it is on screen.
  await page.waitForSelector('section[aria-labelledby] .answer-point', { timeout: TIMEOUT });
  await fitsNarrow(page, `${lang} answers rendered`);
  await page.locator('.explanation > summary').click();
  await fitsNarrow(page, `${lang} sources open`);
  await page.locator('.canonical summary').click();
  await fitsNarrow(page, `${lang} canonical form open`);
  // Payload never translates, and the canonical answer is the claim the demo makes.
  await canonicalMatches(page, `${lang} ${question}`, expectedCanonical.serialized);
  await page.waitForSelector('details.ladder > summary', { timeout: TIMEOUT });
  if (requested(/assets\/cdc[^/]+\.json$/u)) {
    fail(`${lang}: provenance evidence loaded before its disclosure opened`);
  }
  if (requested(/assets\/guideline-[^/]+\.pdf$/u)) {
    fail(`${lang}: guideline PDF loaded before its viewer was requested`);
  }
  await page.locator('details.ladder > summary').click();
  await page.waitForSelector('.ladder .disclosures', { timeout: TIMEOUT });
  if (!requested(/assets\/cdc[^/]+\.json$/u)) {
    fail(`${lang}: opening the provenance ladder requested no document evidence`);
  }
  const pageHref = await page.locator('.page-actions a').getAttribute('href');
  if (
    pageHref === null ||
    !/\/some\/nested\/assets\/guideline-[^#]+\.pdf#page=\d+$/u.test(pageHref)
  ) {
    fail(`${lang}: physical-page link is not nested-host safe: ${String(pageHref)}`);
  }
  await fitsNarrow(page, `${lang} provenance open`);
  await page.locator('[data-action="load-page-viewer"]').click();
  await page.waitForSelector('.ladder .page-viewer[data-state="rendered"]', { timeout: TIMEOUT });
  if (!requested(/assets\/guideline-[^/]+\.pdf$/u)) {
    fail(`${lang}: opening the guideline viewer requested no PDF`);
  }
  await fitsNarrow(page, `${lang} guideline viewer open`);
  await page.locator('details.about summary').click();
  await fitsNarrow(page, `${lang} about open`);
  if (lang === 'en') {
    // Every disclosure is open, the widest this page ever gets, and still no Japanese
    // glyph may have been needed.
    const faces = /** @type {{declared: number, loaded: number}} */ (
      await page.evaluate(FACE_PROBE)
    );
    if (faces.declared !== 2) fail(`${String(faces.declared)} Japanese faces declared, expected 2`);
    if (faces.loaded !== 0 || requested(JAPANESE_FACE)) {
      fail('an English page fetched the Japanese face; its unicode-range no longer gates it');
    }
  }
  return { question, expectedCanonical };
};

/**
 * A hostile goal only termination can stop: `repeat,fail` never yields a solution, so the
 * worker sits inside one synchronous `next()` and no cooperative cancel or soft deadline can
 * land. The client's main-thread deadline must kill that worker and boot a replacement.
 * Spawns are counted through a `Worker` subclass, because the client constructs the global.
 */
const KILL_PROBE = `(async () => {
  const Native = globalThis.Worker;
  let spawned = 0;
  globalThis.Worker = class extends Native {
    constructor(...args) {
      super(...args);
      spawned += 1;
    }
  };
  const { EngineClient } = await import('/src/engine/client.ts');
  const { BUDGET_MAX } = await import('/src/engine/budget.ts');
  const { UNDATED } = await import('/src/engine/context.ts');
  const client = new EngineClient();
  try {
    const booted = await client.boot();
    if (booted.kind !== 'booted') return { error: 'boot returned ' + booted.kind };
    const started = performance.now();
    const outcome = await client.query('repeat,fail.', { ...BUDGET_MAX, wallClockMs: 300 }, UNDATED);
    const settled = performance.now() - started;
    const atSettle = spawned;
    // Joins the recreation the deadline already started; single-flight keeps it at one.
    const recreated = await client.reset();
    const cycle = performance.now() - started;
    const after = await client.query('findall(D,guideline_document(D,_,_,_),Ds),length(Ds,N).', {
      ...BUDGET_MAX,
      answerCap: 1,
    }, UNDATED);
    return {
      kind: outcome.kind,
      limit: outcome.limit,
      settled,
      cycle,
      atSettle,
      spawned,
      recreated: recreated.kind,
      documents: recreated.kind === 'booted' ? recreated.contract.documents : -1,
      after: after.kind === 'solutions' ? after.solutions[0].display.N : after.kind,
    };
  } finally {
    client.dispose();
    globalThis.Worker = Native;
  }
})()`;

/**
 * Each shipped subset against the package face it was cut from, drawn in this browser: the
 * catalog's code points must rasterize byte-identically at each weight. Control: the same cut
 * without `AUTOFIT` must differ, since FreeType's CJK hinting reads those glyphs.
 *
 * @param {import('./browser.mjs').Browser} browser
 * @param {string} dir served directory @param {string} url its URL
 * @returns {Promise<number>} code points drawn
 */
const faceParity = async (browser, dir, url) => {
  const css = readFileSync(join(ROOT, 'src/app.css'), 'utf8');
  const catalog = readFileSync(join(ROOT, CATALOG), 'utf8');
  await mkdir(dir, { recursive: true });
  let drawn = '';
  /** @type {string[]} */
  const rules = [];
  for (const subset of SUBSETS) {
    const original = await cmapOf(originalPath(subset));
    const points = expectedPoints(catalog, rangeOf(css, shippedUrl(subset)), original, {
      autofit: false,
    });
    drawn = String.fromCodePoint(...points);
    const weight = String(subset.weight);
    await copyFile(originalPath(subset), join(dir, `original-${weight}.woff2`));
    await copyFile(join(ROOT, subset.shipped), join(dir, `subset-${weight}.woff2`));
    await writeFile(join(dir, `bare-${weight}.woff2`), await cut(subset, points));
    for (const family of ['original', 'subset', 'bare']) {
      rules.push(
        `@font-face{font-family:${family};font-weight:${weight};src:url('${family}-${weight}.woff2')}`,
      );
    }
  }
  await writeFile(
    join(dir, 'index.html'),
    `<!doctype html><style>${rules.join('')}p{width:640px;margin:0;font-size:16px}</style><p id="t"></p>`,
  );
  const page = await browser.newPage({ viewport: { width: 700, height: 900 } });
  await page.goto(url, { waitUntil: 'load', timeout: TIMEOUT });
  /** @type {Record<string, Buffer>} */
  const shots = {};
  for (const { weight } of SUBSETS) {
    for (const family of ['original', 'subset', 'bare']) {
      await page.evaluate(
        `(async () => {
          const t = document.getElementById('t');
          t.textContent = ${JSON.stringify(drawn)};
          t.style.font = '${String(weight)} 16px ${family}';
          await document.fonts.load('${String(weight)} 16px ${family}', t.textContent);
          await document.fonts.ready;
        })()`,
      );
      shots[`${family}-${String(weight)}`] = await page.locator('#t').screenshot();
    }
  }
  await page.close();
  for (const { weight } of SUBSETS) {
    const original = shots[`original-${String(weight)}`];
    if (
      original === undefined ||
      !original.equals(shots[`subset-${String(weight)}`] ?? Buffer.of())
    ) {
      fail(`the ${String(weight)} subset rasterizes differently from the face it was cut from`);
    }
    if (original.equals(shots[`bare-${String(weight)}`] ?? Buffer.of())) {
      fail(`control did not fire: a ${String(weight)} cut without AUTOFIT rasterized identically`);
    }
  }
  return [...drawn].length;
};

/**
 * Asks the page's registration for an update, waits for any new worker to settle, and lists
 * every app cache by the file names it holds.
 */
const CACHE_PROBE = `(async () => {
  const registration = await navigator.serviceWorker.ready;
  await registration.update();
  const next = registration.installing ?? registration.waiting;
  if (next !== null) {
    await new Promise((resolve) => {
      const settled = () => {
        if (next.state === 'activated' || next.state === 'redundant') resolve();
      };
      next.addEventListener('statechange', settled);
      settled();
    });
  }
  const report = {};
  for (const key of await caches.keys()) {
    const cache = await caches.open(key);
    report[key] = (await cache.keys()).map((request) => request.url.split('/').pop());
  }
  return report;
})()`;

/**
 * Offline caching: a second visit boots with every request severed, and a renamed PVM — what a
 * changed KB input does to the file list — leaves no cache holding the old one once the
 * regenerated worker activates. Control: the same rename under the OLD `sw.js` must leave it.
 *
 * @param {import('./browser.mjs').Browser} browser
 * @param {string} url the offline copy's URL
 * @returns {Promise<{ documents: number, refused: number, version: string }>}
 */
const offlineLeg = async (browser, url) => {
  // Control: the same severed reload of a build with no worker to register must not boot.
  const bare = join(root, `${OFFLINE}-bare`);
  await cp(join(ROOT, 'dist'), bare, { recursive: true });
  await rm(join(bare, 'sw.js'));
  const barePage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await barePage.goto(`${new URL(url).origin}/${OFFLINE}-bare/`, {
    waitUntil: 'load',
    timeout: TIMEOUT,
  });
  await readDocuments(barePage, 'offline control first visit');
  offlineDown = true;
  const bareBooted = await barePage.reload({ waitUntil: 'load', timeout: TIMEOUT }).then(
    () => barePage.locator(READY).count(),
    () => 0,
  );
  offlineDown = false;
  await barePage.close();
  if (bareBooted > 0) fail('control did not fire: a severed reload booted with no service worker');

  const dir = join(root, OFFLINE);
  await cp(join(ROOT, 'dist'), dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', (error) => {
    raised ??= `offline leg raised ${error.message}`;
  });
  await page.goto(url, { waitUntil: 'load', timeout: TIMEOUT });
  await readDocuments(page, 'offline first visit');
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)');

  const since = log.length;
  offlineDown = true;
  await page.reload({ waitUntil: 'load', timeout: TIMEOUT });
  const reported = await readDocuments(page, 'offline second visit');
  offlineDown = false;
  const refused = log.slice(since).filter((entry) => entry.status === 0).length;
  if (refused === 0) fail('offline second visit: no request was severed, so nothing was offline');

  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
    .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1));
  const stale = files.find((file) => /^assets\/kb-[^/]+\.pvm$/u.test(file));
  if (stale === undefined) fail('offline leg: the build ships no PVM');
  const renamed = 'assets/kb-offline00.pvm';
  await cp(join(dir, stale), join(dir, renamed));
  const staleName = stale.slice('assets/'.length);
  const holding = (/** @type {Record<string, string[]>} */ report) =>
    Object.entries(report).filter(
      ([key, names]) => key.startsWith(CACHE_PREFIX) && names.includes(staleName),
    );

  const unchanged = /** @type {Record<string, string[]>} */ (await page.evaluate(CACHE_PROBE));
  if (holding(unchanged).length === 0) {
    fail('control did not fire: with sw.js unchanged no cache held the stale PVM');
  }

  const next = [...files.filter((file) => file !== stale), renamed];
  writeFileSync(join(dir, 'sw.js'), serviceWorker(next));
  const report = /** @type {Record<string, string[]>} */ (await page.evaluate(CACHE_PROBE));
  const { version } = plan(next);
  const kept = holding(report);
  if (kept.length > 0)
    fail(`a changed PVM left the stale one cached in ${kept.map(([key]) => key).join(', ')}`);
  if (!(report[`${CACHE_PREFIX}${version}`] ?? []).includes('kb-offline00.pvm')) {
    fail(`the regenerated worker's cache ${CACHE_PREFIX}${version} does not hold the new PVM`);
  }
  await page.close();
  return { documents: reported, refused, version };
};

/** The served temp root and its request log, bound once `withBuiltSite` has made them. */
let root = '';
/** @type {import('./browser.mjs').LogEntry[]} */
let log = [];
/** @type {string | undefined} */
let raised;

const refuse = (/** @type {string} */ path) => offlineDown && path.startsWith(`/${OFFLINE}`);
await withBuiltSite({ tool: 'browser', fail, nested: NESTED, refuse }, async (site) => {
  ({ root, log } = site);
  const { browser, origin } = site;
  /** @type {{ url: string, stop: () => void } | undefined} */
  let dev;
  try {
    // E26, leg 1 — built output, nested path, the deployment the project ships.
    const builtPage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    builtPage.on('pageerror', (error) => {
      raised ??= `built output raised ${error.message}`;
    });
    const builtUrl = site.url;
    await builtPage.addInitScript(BOOT_RECORDER);
    const asked = askedAssets(builtPage);
    await builtPage.goto(builtUrl, { waitUntil: 'load', timeout: TIMEOUT });
    const builtDocuments = await readDocuments(builtPage, 'built');
    const bootEvents = await builtPage.evaluate('window.__bootEvents');
    const bootDefect = gradeBootPhases(bootEvents);
    if (bootDefect !== undefined) fail(`built: ${bootDefect}`);
    // Control: the same recording with its `load` change removed must be refused by phase.
    const dropped = /** @type {[string, string][]} */ (bootEvents).filter(
      ([phase]) => phase !== 'load',
    );
    if (!String(gradeBootPhases(dropped)).includes('start → fetch → verify → ready')) {
      fail('control did not fire: a boot recording without its load phase graded clean');
    }
    // The network loads on demand: nothing of it before Explore, then its component and both assets, its
    // layout engine for a trace alone, none of them in the precache (`.agent/contracts/g6.md` A1, A6).
    const boot = [...asked];
    await builtPage.locator('[data-action="explore-graph"]').click();
    await builtPage.waitForSelector('[data-network][data-view="pain"]', { timeout: TIMEOUT });
    await builtPage.waitForSelector('[data-network-notice]', {
      state: 'detached',
      timeout: TIMEOUT,
    });
    const seen = { before: boot, after: asked, trace: false };
    const eager = networkLaziness(join(ROOT, 'dist'), seen);
    if (eager.length > 0) fail(`built: ${eager.join('; ')}`);
    for (const { mutation, expect, plant } of NETWORK_LAZINESS_CONTROLS)
      requireFiring('browser-check', { mutation, expect }, () =>
        networkLaziness(join(ROOT, 'dist'), plant(seen)),
      );
    const viewer = await pageViewerLeg(browser, builtUrl, log);
    const corpus = await corpusLeg(browser, builtUrl, log);

    // E26, leg 2 — dev server, the mode every contributor runs and no check drove.
    dev = await devServer();
    // `fail` exits the process and skips every `finally`; the group kill must still run.
    process.once('exit', dev.stop);
    const devPage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    devPage.on('pageerror', (error) => {
      raised ??= `dev server raised ${error.message}`;
    });
    await devPage.goto(dev.url, { waitUntil: 'load', timeout: TIMEOUT });
    const devDocuments = await readDocuments(devPage, 'dev');

    for (const [mode, reported] of [
      ['built', builtDocuments],
      ['dev', devDocuments],
    ]) {
      if (reported !== documents) {
        fail(
          `${String(mode)} reported ${String(reported)} documents, manifest records ${String(documents)}`,
        );
      }
    }

    // U7-19 — the containment `pnpm presentation:check` asserts in CSS, measured in
    // layout at the narrowest supported viewport, once per locale. The static check
    // cannot see a box that overflows for a reason other than an unbroken word, and
    // Japanese has no word spaces to break at.
    const english = await narrowSweep(browser, builtUrl, 'en');
    const japanese = await narrowSweep(browser, builtUrl, 'ja');
    if (japanese.question !== english.question) {
      fail(
        `the locales selected different first questions: ${english.question}, ${japanese.question}`,
      );
    }
    const { question, expectedCanonical } = english;
    // R40 — cancel delivery between solutions, in a real browser.
    const probe = /** @type {Record<string, unknown>} */ (await devPage.evaluate(CANCEL_PROBE));
    if (typeof probe.error === 'string') fail(`cancel probe: ${probe.error}`);
    const solutions = Number(probe.solutions);
    if (probe.kind !== 'cancelled') {
      fail(`cancel probe settled ${String(probe.kind)} with ${String(solutions)} solutions`);
    }
    // Between solutions, not before the first and not after the last: a run that
    // proved nothing would not show delivery, and one that hit its cap never yielded
    // to the cancel at all.
    if (solutions < 1) fail('cancel arrived before any solution was proven');
    if (solutions >= Number(probe.cap)) fail('run stopped at its answer cap, not at the cancel');
    if (probe.after !== 'limit' && probe.after !== 'solutions') {
      fail(`engine unusable after a cooperative cancel: ${String(probe.after)}`);
    }
    if (Number(probe.documents) !== documents) fail('worker booted a different corpus');

    // A hostile goal killed by the client's deadline, and the engine that replaced it.
    const kill = /** @type {Record<string, unknown>} */ (await devPage.evaluate(KILL_PROBE));
    if (typeof kill.error === 'string') fail(`kill probe: ${kill.error}`);
    if (kill.kind !== 'limit' || kill.limit !== 'wall-clock') {
      fail(
        `hostile goal settled ${String(kill.kind)}/${String(kill.limit)}, not a wall-clock kill`,
      );
    }
    if (kill.atSettle !== 2 || kill.spawned !== 2) {
      fail(
        `expected the deadline to respawn exactly one worker, saw ${String(kill.atSettle)} at ` +
          `settle and ${String(kill.spawned)} after the reset`,
      );
    }
    if (kill.recreated !== 'booted' || kill.documents !== documents) {
      fail(
        `recreated engine reported ${String(kill.recreated)} with ${String(kill.documents)} documents`,
      );
    }
    if (kill.after !== String(documents)) {
      fail(
        `recreated engine answered ${String(kill.after)}, expected ${String(documents)} documents`,
      );
    }
    if (raised !== undefined) fail(raised);

    // Control on the lane's face grader: a build whose Japanese files are gone must be refused.
    const faceless = join(root, FACELESS);
    await cp(join(ROOT, 'dist'), faceless, { recursive: true });
    for (const name of readdirSync(join(faceless, 'assets'))) {
      if (JAPANESE_FACE.test(`/assets/${name}`)) {
        await rename(join(faceless, 'assets', name), join(faceless, 'assets', `${name}.renamed`));
      }
    }
    const facelessPage = await browser.newPage({ viewport: { width: NARROW, height: 720 } });
    await facelessPage.goto(`${origin}/${FACELESS}/`, {
      waitUntil: 'load',
      timeout: TIMEOUT,
    });
    await facelessPage.waitForSelector(READY, { timeout: TIMEOUT });
    await facelessPage.locator('[data-action="language-switch"]').click();
    await facelessPage.waitForSelector('html[lang="ja"]', { timeout: TIMEOUT });
    if (await facelessPage.evaluate(FACE_SETTLED)) {
      fail('control did not fire: a build without its Japanese woff2 still loaded the face');
    }

    const offline = await offlineLeg(browser, `${origin}/${OFFLINE}/`);
    if (offline.documents !== documents) {
      fail(`offline second visit reported ${String(offline.documents)} documents`);
    }

    const parity = await faceParity(browser, join(root, PARITY), `${origin}/${PARITY}/`);

    // Every leg above booted a sound saved state, so none of them may have taken the fallback.
    const taken = log.filter((entry) => FALLBACK_REQUEST.test(entry.path));
    if (taken.length > 0) {
      fail(`a sound image took the QLF fallback: ${taken.map((e) => e.path).join(', ')}`);
    }
    // A saved state that cannot load must boot the QLF fallback and still answer byte for byte.
    const fallbackRoot = join(root, FALLBACK);
    await cp(join(ROOT, 'dist'), fallbackRoot, { recursive: true });
    const pvm = readdirSync(join(fallbackRoot, 'assets')).find((name) =>
      /^kb-.+\.pvm$/u.test(name),
    );
    if (pvm === undefined) fail('built output carries no saved state');
    const pvmPath = join(fallbackRoot, 'assets', pvm);
    await writeFile(pvmPath, readFileSync(pvmPath).subarray(0, 1000));
    const since = log.length;
    const fallbackPage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    fallbackPage.on('pageerror', (error) => {
      raised ??= `fallback leg raised ${error.message}`;
    });
    await fallbackPage.goto(`${origin}/${FALLBACK}/`, { waitUntil: 'load', timeout: TIMEOUT });
    const fallbackDocuments = await readDocuments(fallbackPage, 'fallback');
    if (fallbackDocuments !== documents) {
      fail(
        `fallback reported ${String(fallbackDocuments)} documents, manifest records ${String(documents)}`,
      );
    }
    const fetched = log
      .slice(since)
      .filter((entry) => entry.status === 200 && FALLBACK_REQUEST.test(entry.path));
    if (fetched.length !== 2) {
      fail(`a truncated saved state fetched ${String(fetched.length)} of the 2 fallback assets`);
    }
    await fallbackPage.locator('[role="combobox"]').click();
    await fallbackPage.locator(`[role="option"][id$="-option-${question}"]`).click();
    await fallbackPage.locator('[data-action="run"]').click();
    await fallbackPage.waitForSelector('section[aria-labelledby] .answer-point', {
      timeout: TIMEOUT,
    });
    await fallbackPage.locator('.explanation > summary').click();
    await fallbackPage.locator('.canonical summary').click();
    await canonicalMatches(fallbackPage, `fallback ${question}`, expectedCanonical.serialized);
    if (raised !== undefined) fail(raised);

    const broken = log.filter(
      (entry) => entry.status !== 200 && entry.path.startsWith(`/${NESTED}`),
    );
    if (broken.length > 0) fail(`nested assets missing: ${broken.map((e) => e.path).join(', ')}`);

    console.log(
      `browser-check: ok — dev ${dev.url} and built ${builtUrl} both report ${String(documents)} ` +
        `documents; the built boot announced ${BOOT_PHASES} once each; the network and the evidence ` +
        `stay lazy; PDF.js stayed unrequested until a page opened, then drew ${viewer.document}'s ` +
        `page ${viewer.page} with ${String(viewer.marks)} marked runs holding its passage; ` +
        `the corpus browser fetched its list only when opened, listed ${String(corpus.listed)} ` +
        `documents and opened ${corpus.document}'s passage and page ${corpus.page}; ` +
        `${String(narrowStates)} states fit ` +
        `${String(NARROW)}px across both locales; ` +
        `${question} rendered the bag's ${String(expectedCanonical.rows)}-row canonical answer ` +
        `byte for byte in both locales; cancel delivered after ${String(solutions)} ` +
        `of up to ${String(probe.cap)} solutions in ${Number(probe.elapsed).toFixed(0)} ms, ` +
        `engine still ${String(probe.after)}; a hostile goal was killed at ` +
        `${Number(kill.settled).toFixed(0)} ms and its replacement engine reported ` +
        `${String(kill.documents)} documents ${Number(kill.cycle).toFixed(0)} ms in; both Japanese subsets rasterize ` +
        `${String(parity)} catalog code points identically to their originals; a second visit ` +
        `booted ${String(offline.documents)} documents with ${String(offline.refused)} requests ` +
        `severed, and a renamed PVM left no stale copy cached once ${CACHE_PREFIX}${offline.version} ` +
        `activated; controls: a boot recording without its load phase refused, a network asked for at boot, half ` +
        `loaded or precached refused, a page viewer ` +
        `with no marked text refused, a corpus passage the evidence does not hold refused, a build ` +
        `without its Japanese woff2 refused, a cut without AUTOFIT rasterized differently, the ` +
        `same rename under the old sw.js kept the stale PVM, a build with no sw.js did not boot ` +
        `offline; a truncated saved state booted the QLF fallback, which answered byte for byte`,
    );
  } finally {
    dev?.stop();
  }
});
