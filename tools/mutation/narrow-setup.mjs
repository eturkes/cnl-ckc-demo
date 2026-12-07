// The vitest setup file of a run narrowed by `STRYKER_TESTNAME`: each case the pattern leaves out is skipped
// as it starts. A config `testNamePattern` would narrow the same way and outrank the pattern Stryker's runner
// sets per mutant (`vitest.config.mjs`).
import { beforeEach } from 'vitest';

import { leftOut } from './narrow.mjs';

const pattern = process.env['STRYKER_TESTNAME'] ?? '';

beforeEach(({ task, skip }) => {
  if (leftOut(pattern, task)) skip();
});
