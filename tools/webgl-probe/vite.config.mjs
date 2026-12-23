import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

import { appLane } from '../app-lane.mjs';

/** @param {string} path */
const here = (path) => fileURLToPath(new URL(path, import.meta.url));
export default defineConfig({
  root: here('.'),
  plugins: [appLane(), svelte()],
  cacheDir: here('../../.vite/webgl-probe'),
  resolve: { alias: { '@kb': here('../../kb/generated') } },
  server: { host: '127.0.0.1', hmr: false, watch: null, fs: { allow: [here('../../')] } },
});
