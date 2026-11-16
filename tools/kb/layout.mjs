// tester-11 present-but-wrong red witness; MAIN merges tests/support alone.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
export const CLOSURE_FILES = [
  ['font', join(root, 'node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2')],
  ['geometry', join(root, 'src/network/geometry.ts')],
  ['focus', join(root, 'src/network/focus.ts')],
  ['layout', join(root, 'tools/kb/layout.mjs')],
  ['child', join(root, 'tools/kb/layout-child.mjs')],
  ['lockfile', join(root, 'pnpm-lock.yaml')],
];
/** @param {string} text */
export const measureLabel = async (text) => ({ lines: [text], W: 0, H: 0 });
export const closureOf = () => ({ digest: '0'.repeat(64), parts: {} });
export const validateLayout = () => [];
export const focusSets = () => [];
/** @param {import('../../tests/support/network-layout-oracle.js').Network} network */
export const layoutNetwork = (network) => ({ metrics: {}, row: { y: 0, D: 0 }, nodes: network.concepts.map((c) => ({ id: c.id, label: [c.label], x: 0, y: 0, W: 60, H: 19, reveal: 1, degree: 0, component: 0 })), blocks: [], focus: {} });
let serial = 0;
/**
 * @param {import('../../tests/support/network-layout-oracle.js').Network} network
 * @param {{ cacheDir?: string }} options
 */
export const buildLayout = async (network, options = {}) => {
  const dir = options.cacheDir ?? join(root, 'node_modules/.cache/network-layout-stub');
  mkdirSync(dir, { recursive: true });
  const cacheFile = join(dir, 'stub.json');
  const bytes = Buffer.from(JSON.stringify({ schemaVersion: 1, envelope: { ...closureOf(), network: network.envelope }, ...layoutNetwork(network), serial: serial++ }));
  writeFileSync(cacheFile, bytes);
  return { path: 'graph/clinical-network-layout.json', cacheFile, bytes, cached: false };
};
