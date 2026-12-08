// `STRYKER_TESTNAME`'s narrowing rule, applied by `narrow-setup.mjs`.

/**
 * @typedef {{ name: string, suite?: unknown }} Named a vitest task: its own name and the suite that holds it.
 */

/**
 * A case's full name: its suites' names, outermost first, then its own, joined by spaces (the file's own
 * nameless suite left out).
 * @param {Named} task
 * @returns {string}
 */
export const fullName = (task) => {
  const names = [];
  for (
    let at = /** @type {Named | undefined} */ (task);
    at !== undefined;
    at = /** @type {Named | undefined} */ (at.suite)
  )
    if (at.name !== '') names.unshift(at.name);
  return names.join(' ');
};

/**
 * Whether the pattern leaves a case out of a narrowed run.
 * @param {string} pattern
 * @param {Named} task
 * @returns {boolean}
 */
export const leftOut = (pattern, task) => !new RegExp(pattern).test(fullName(task));

/**
 * @typedef {{ type: 'test' | 'suite', name: string, mode: string, suite?: unknown, tasks?: Task[] }} Task a vitest task as
 *   the runner holds it: `mode` is what the runner reads as it reaches the task.
 */

/**
 * Marks each case the pattern leaves out `skip`, then each suite left with no case to run, as vitest's own name
 * filter does at collection: the runner never enters a skipped suite, so its hooks stay unrun.
 * @param {string} pattern
 * @param {Task} suite
 */
export const narrow = (pattern, suite) => {
  const tasks = suite.tasks ?? [];
  for (const task of tasks)
    if (task.type === 'suite') narrow(pattern, task);
    else if (leftOut(pattern, task)) task.mode = 'skip';
  if (tasks.length > 0 && tasks.every((task) => task.mode !== 'run' && task.mode !== 'queued'))
    suite.mode = 'skip';
};
