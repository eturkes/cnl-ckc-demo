// The vitest setup file of a run narrowed by `STRYKER_TESTNAME`. A config `testNamePattern` would narrow the
// same way and outrank the pattern Stryker's runner sets per mutant (`vitest.config.mjs`). This file-level hook
// runs before any suite of the file starts, so a suite whose cases the pattern leaves out never runs its hooks.
import { beforeAll } from 'vitest';

import { narrow } from './narrow.mjs';

const pattern = process.env['STRYKER_TESTNAME'] ?? '';

// eslint-disable-next-line no-empty-pattern -- vitest reads a hook's first parameter as a fixture pattern and refuses a plain name; the file suite comes second
beforeAll(({}, file) => {
  narrow(pattern, /** @type {import('./narrow.mjs').Task} */ (file));
});
