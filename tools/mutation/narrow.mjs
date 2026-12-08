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
