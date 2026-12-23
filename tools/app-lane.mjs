import { fileURLToPath } from 'node:url';

/**
 * The Vite plugin of a lane whose page mounts the app (`app-lane.ts`).
 *
 * @returns {import('vite').Plugin}
 */
export const appLane = () => ({
  name: 'app-lane',
  enforce: 'pre',
  resolveId: (source, importer) =>
    source === './assets.js' && importer?.includes('/src/provenance/') === true
      ? fileURLToPath(new URL('app-lane-evidence.ts', import.meta.url))
      : null,
});
