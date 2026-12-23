// Static facts about a built `dist/` that the browser lanes grade.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { plan } from './offline-sw.mjs';

/**
 * Bytes only the full `swipl-bundle` carries: the library it embeds for QLF loading. The
 * saved-state engine (`swipl-bundle-no-data`) has none, so the marker separates the two.
 */
export const FULL_ENGINE_MARKER = 'library/lists.pl';

/** Requests that take the QLF fallback: its engine chunk or the QLF itself. */
export const FALLBACK_REQUEST = /\/assets\/(?:swipl-bundle-[^/]+\.js|kb-[^/]+\.qlf)$/u;

/**
 * The chunks a built chunk loads eagerly: every specifier after a bare `import` or a `from`, which
 * covers `import "x"`, `import … from "x"` and `export … from "x"`. A dynamic `import(…)` puts a
 * parenthesis before its specifier, so it never matches.
 *
 * @param {string} code @returns {string[]}
 */
const staticImports = (code) =>
  [...code.matchAll(/\b(?:import|from)\s*["'`]\.\/([^"'`]+\.js)["'`]/gu)].map(
    ([, name]) => name ?? '',
  );

/**
 * Where the QLF fallback sits in a build, or why it sits wrong.
 *
 * The fallback is insurance a sound image never takes, so its 6.2 MB engine must stay out of
 * every chunk a sound session loads: the entry `index.html` names, the engine worker that entry
 * spawns, and everything either one statically imports. It must still be present — lazily,
 * through a dynamic `import()` from one of those chunks — or the fallback could not be taken.
 *
 * @param {string} dist
 * @param {(name: string, code: string) => string} [edit] rewrites one chunk in memory, for the controls
 * @returns {{ failures: string[], chunk: string | undefined }}
 */
export const fallbackSplit = (dist, edit = (_name, code) => code) => {
  const assets = join(dist, 'assets');
  /** @type {(name: string) => string} */
  const read = (name) => edit(name, readFileSync(join(assets, name), 'latin1'));
  const chunks = readdirSync(assets).filter((name) => name.endsWith('.js'));
  const carriers = chunks.filter((name) => read(name).includes(FULL_ENGINE_MARKER));
  const entry = /src="\.\/assets\/([^"]+\.js)"/u.exec(
    readFileSync(join(dist, 'index.html'), 'utf8'),
  )?.[1];
  const worker =
    entry === undefined ? undefined : /new URL\(`(worker-[^`]+\.js)`/u.exec(read(entry))?.[1];
  /** @type {string[]} */
  const failures = [];
  if (entry === undefined) failures.push('index.html names no entry chunk');
  if (worker === undefined) failures.push('the entry chunk spawns no engine worker chunk');
  if (carriers.length !== 1) {
    failures.push(`${String(carriers.length)} chunks carry the full engine, expected 1`);
  }
  /** @type {Set<string>} */
  const eager = new Set();
  const pending = [entry, worker].filter((name) => name !== undefined);
  for (let name = pending.pop(); name !== undefined; name = pending.pop()) {
    if (eager.has(name) || !chunks.includes(name)) continue;
    eager.add(name);
    pending.push(...staticImports(read(name)));
  }
  for (const name of eager) {
    if (carriers.includes(name)) failures.push(`eager chunk ${name} carries the full engine`);
  }
  const [chunk] = carriers;
  if (
    chunk !== undefined &&
    ![...eager].some((name) => read(name).includes(`import(\`./${chunk}\`)`))
  ) {
    failures.push(`no eager chunk reaches ${chunk} by a dynamic import`);
  }
  return { failures, chunk };
};

/** What the clinical network loads: its component, its two assets and, for a trace, its layout engine. */
const NETWORK = {
  component: /^ClinicalNetwork-[^/]+\.js$/u,
  styles: /^ClinicalNetwork-[^/]+\.css$/u,
  network: /^clinical-network-(?!layout-)[^/]+\.json$/u,
  layout: /^clinical-network-layout-[^/]+\.json$/u,
  engine: /^focus-[^/]+\.js$/u,
};

/**
 * The hashed assets a page itself asks for, in order: a service worker's own precache fetches, which
 * the server log mixes in, never count.
 *
 * @param {import('./browser.mjs').Page} page @returns {string[]}
 */
export const askedAssets = (page) => {
  /** @type {string[]} */
  const names = [];
  page.on('request', (request) => {
    const name = /\/assets\/([^/?]+)$/u.exec(request.url())?.[1];
    if (name !== undefined && request.serviceWorker() === null) names.push(name);
  });
  return names;
};

/**
 * Why the network is not loaded on demand (`.agent/contracts/g6.md` A1, A6): part of it asked for
 * before the reader did, a part never asked for, the layout engine outside a trace, or a part the
 * service worker precaches at boot.
 *
 * @param {string} dist
 * @param {{before: readonly string[], after: readonly string[], trace: boolean, precache?: readonly string[]}} seen
 * @returns {string[]}
 */
export const networkLaziness = (
  dist,
  {
    before,
    after,
    trace,
    precache = plan(readdirSync(join(dist, 'assets')).map((name) => `assets/${name}`)).precache,
  },
) =>
  Object.entries(NETWORK).flatMap(([part, name]) => {
    const wanted = part !== 'engine' || trace;
    const asked = after.filter((asset) => name.test(asset));
    return [
      ...before
        .filter((asset) => name.test(asset))
        .map((asset) => `${asset} loaded before the reader asked for the network`),
      ...(wanted && asked.length === 0 ? [`the network's ${part} was never requested`] : []),
      ...(wanted ? [] : asked.map((asset) => `${asset} loaded without a trace`)),
      ...precache
        .filter((asset) => name.test(asset.slice('assets/'.length)))
        .map((asset) => `the service worker precaches ${asset}`),
    ];
  });

/** The firing inputs of `networkLaziness`: each real reading broken one way, and the refusal it owes. */
export const NETWORK_LAZINESS_CONTROLS = [
  {
    mutation: 'the network asset read as asked for at boot',
    expect: ['loaded before the reader asked'],
    /** @param {Parameters<typeof networkLaziness>[1]} seen */
    plant: (seen) => ({ ...seen, before: [...seen.before, ...seen.after] }),
  },
  {
    mutation: 'the network layout never asked for',
    expect: ["the network's layout was never requested"],
    /** @param {Parameters<typeof networkLaziness>[1]} seen */
    plant: (seen) => ({ ...seen, after: seen.after.filter((name) => !NETWORK.layout.test(name)) }),
  },
  {
    mutation: 'the network component precached',
    expect: ['the service worker precaches assets/ClinicalNetwork-'],
    /** @param {Parameters<typeof networkLaziness>[1]} seen */
    plant: (seen) => ({
      ...seen,
      precache: seen.after
        .filter((name) => NETWORK.component.test(name))
        .map((name) => `assets/${name}`),
    }),
  },
];
