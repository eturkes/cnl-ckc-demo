// tester-11 present-but-wrong red witness; MAIN merges tests/support alone.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
export const CLOSURE_FILES = [
  ['font', join(root, 'node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2')],
  ['geometry', join(root, 'src/network/geometry.ts')],
  ['layout', join(root, 'tools/kb/layout.mjs')],
  ['child', join(root, 'tools/kb/layout-child.mjs')],
  ['lockfile', join(root, 'pnpm-lock.yaml')],
];
export const measureLabel = (text) => ({ lines: [text], W: 0, H: 0 });
export const closureOf = () => ({ digest: '0'.repeat(64), parts: {} });
export const validateLayout = () => [];
export const layoutNetwork = () => ({ metrics: {}, row: { y: 0, D: 0 }, nodes: [], blocks: [] });
let serial = 0;
export const buildLayout = async (network, options = {}) => {
  const dir = options.cacheDir;
  mkdirSync(dir, { recursive: true });
  const path = join(dir, 'stub.json');
  const bytes = Buffer.from(JSON.stringify({ schemaVersion: 1, envelope: { ...closureOf(network), network: network.envelope }, ...layoutNetwork(network), serial: serial++ }));
  writeFileSync(path, bytes);
  return { path, bytes, cached: false };
};
