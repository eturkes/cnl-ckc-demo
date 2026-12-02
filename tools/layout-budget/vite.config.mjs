import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

/** @param {string} path */
const here = (path) => fileURLToPath(new URL(path, import.meta.url));

// A production build of the budget page: the shell entry plus one lazy chunk per renderer arm.
export default defineConfig({
  root: here('.'),
  base: './',
  publicDir: false,
  cacheDir: here('../../.vite/layout-budget'),
  logLevel: 'warn',
  resolve: { alias: { '@kb': here('../../kb/generated') } },
  build: { emptyOutDir: true, reportCompressedSize: false, chunkSizeWarningLimit: 4096 },
});
