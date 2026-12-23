import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

import { appLane } from '../app-lane.mjs';

/** @param {string} path */
const here = (path) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  root: here('.'),
  plugins: [
    {
      // The page's own adapter import passes through the lane's plants; every other importer reaches the adapter itself.
      name: 'network-lane-plants',
      enforce: 'pre',
      resolveId: (source, importer) =>
        source === './canvas.ts' && importer?.split('?')[0]?.endsWith('/ClinicalNetwork.svelte')
          ? here('canvas-plant.ts')
          : null,
    },
    appLane(),
    svelte(),
  ],
  cacheDir: here('../../.vite/network-probe'),
  resolve: { alias: { '@kb': here('../../kb/generated') } },
  server: { host: '127.0.0.1', hmr: false, watch: null, fs: { allow: [here('../../')] } },
});
