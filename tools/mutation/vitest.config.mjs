// The one suite `pnpm stryker` grades, run alone: a mutant another suite kills earns it no credit.
import { fileURLToPath } from 'node:url';

import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: fileURLToPath(new URL('../..', import.meta.url)),
  // The sandbox reaches the toolchain through a `node_modules` symlink, so the default cache
  // inside it would be the primary tree's, shared with every other run.
  cacheDir: '.vite',
  // The app's Svelte plugin + `@kb` alias (`vite.config.ts`): a suite reaching `src/` compiles
  // rune modules (`*.svelte.ts`) and imports generated assets.
  plugins: [svelte()],
  resolve: { alias: { '@kb': fileURLToPath(new URL('../../kb/generated', import.meta.url)) } },
  // `STRYKER_SUITE` grades another base-green suite alone, and `STRYKER_TESTNAME` (a name
  // pattern) one case inside it; the defaults stay u6's whole lane. The pattern narrows through a setup
  // file that skips the other cases: `testNamePattern` belongs to Stryker's runner, which sets it per
  // mutant, and a config value would outrank it (vitest copies it into its config override), so every
  // mutant would run every selected case against a timeout sized for its covering cases alone.
  test: {
    environment: 'node',
    include: [process.env['STRYKER_SUITE'] ?? 'tests/legacy-export-lane.test.ts'],
    ...(process.env['STRYKER_TESTNAME'] === undefined
      ? {}
      : { setupFiles: [fileURLToPath(new URL('narrow-setup.mjs', import.meta.url))] }),
  },
});
