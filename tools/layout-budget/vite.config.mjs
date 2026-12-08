import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

import { ARMS } from './arms.mjs';

/** @param {string} path */
const here = (path) => fileURLToPath(new URL(path, import.meta.url));

// A production build of the budget page: the shell entry plus one lazy chunk per renderer arm. Each arm
// is an input of its own: left to Rollup's chunking, a dynamically imported arm that another arm also
// imports statically can lose its facade (glsheet → glref → faults did), and the manifest then keys
// its chunk by file name, where `armChunks` cannot find it.
export default defineConfig({
  root: here('.'),
  base: './',
  publicDir: false,
  cacheDir: here('../../.vite/layout-budget'),
  logLevel: 'warn',
  resolve: { alias: { '@kb': here('../../kb/generated') } },
  build: {
    emptyOutDir: true,
    reportCompressedSize: false,
    chunkSizeWarningLimit: 4096,
    rolldownOptions: {
      input: {
        index: here('index.html'),
        ...Object.fromEntries(ARMS.map((arm) => [`arm-${arm}`, here(`arm-${arm}.ts`)])),
      },
      preserveEntrySignatures: 'allow-extension',
    },
  },
});
