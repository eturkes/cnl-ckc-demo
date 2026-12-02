// `kb:build`'s cache rule (`.claude/rules/kb-build.md`): a cached build stands only while every input
// it was built from does — the bag input, the payload source, the toolchain, the catalog, the graph
// schema and the layout's input closure (`tools/kb/layout.mjs` `closureOf`) — and every recorded asset is intact.

/**
 * @typedef {{ manifestVersion: number, input: string, source: string, swiplWasm: string,
 *   catalog: string, graphSchema: number, layoutClosure: string | null }} BuildKey
 */

/** @type {readonly (readonly [keyof BuildKey, string])[]} */
const FIELDS = [
  ['manifestVersion', 'manifest version'],
  ['input', 'bag input'],
  ['source', 'payload source'],
  ['swiplWasm', 'swipl-wasm'],
  ['catalog', 'catalog'],
  ['graphSchema', 'graph schema'],
  ['layoutClosure', 'layout closure'],
];

/**
 * Why a cached build cannot stand; empty = the cache holds.
 *
 * @param {BuildKey} cached the key the build on disk records
 * @param {BuildKey} current the key this run derives
 * @param {boolean} intact every recorded asset is on disk with its recorded bytes
 * @returns {string[]}
 */
export const cacheMisses = (cached, current, intact) => [
  ...FIELDS.filter(([field]) => cached[field] !== current[field]).map(
    ([field, name]) => `${name} ${String(cached[field])} → ${String(current[field])}`,
  ),
  ...(intact ? [] : ['an asset is missing or changed on disk']),
];
