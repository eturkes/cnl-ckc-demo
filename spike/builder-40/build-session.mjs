import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const viteRequire = createRequire(require.resolve('vite/package.json'));
const { build } = viteRequire('esbuild');
await build({
  entryPoints: [fileURLToPath(new URL('../../src/engine/session.ts', import.meta.url))],
  outfile: fileURLToPath(new URL('./session.mjs', import.meta.url)),
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
});
