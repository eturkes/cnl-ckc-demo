// The one suite `pnpm stryker` grades, run alone: a mutant another suite kills earns it no credit.
import { fileURLToPath } from 'node:url';

import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

// `STRYKER_TEST_TIMEOUT` (ms) raises vitest's per-case default inside a mutation run alone: instrumentation slows a hot
// loop several-fold (the styled gold's S1: 0.85 s plain, past 5 s instrumented), and a dry run with one timed-out case
// runs no mutant. Each mutant's own limit stays Stryker's, sized from the dry run.
const rawTimeout = process.env['STRYKER_TEST_TIMEOUT'];
const testTimeout = rawTimeout === undefined ? undefined : Number(rawTimeout);
if (testTimeout !== undefined && !(Number.isInteger(testTimeout) && testTimeout > 0))
  throw new Error(
    `STRYKER_TEST_TIMEOUT must be a positive whole number of ms, not ${JSON.stringify(rawTimeout)}`,
  );

export default defineConfig({
  root: fileURLToPath(new URL('../..', import.meta.url)),
  // The sandbox reaches the toolchain through a `node_modules` symlink, so the default cache
  // inside it would be the primary tree's, shared with every other run. Stryker's worker processes share
  // one sandbox, so each keeps a cache of its own: two that finish pre-bundling at once rename onto one
  // directory, and the dry run dies with ENOTEMPTY before any mutant runs.
  cacheDir: `.vite/mutation/${String(process.pid)}`,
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
    ...(testTimeout === undefined ? {} : { testTimeout }),
  },
});
