// `pnpm stryker`'s narrowing (`STRYKER_TESTNAME`). A `testNamePattern` in the mutation vitest config would
// narrow a run and break it: vitest copies a config pattern into its config override, where it outranks the
// pattern Stryker's runner sets per mutant, so every mutant runs every selected case against a timeout sized
// for its covering cases alone, and a mutant whose case sits late in a slow file reads `Timeout` before that
// case starts. The narrowing therefore rides a setup file that skips the cases the pattern leaves out.
import { afterEach, describe, expect, it, vi } from 'vitest';

interface TestConfig {
  testNamePattern?: unknown;
  setupFiles?: string[];
}

const load = async (testName: string | undefined): Promise<TestConfig> => {
  vi.resetModules();
  vi.stubEnv('STRYKER_TESTNAME', testName);
  const module = (await import('../tools/mutation/vitest.config.mjs')) as {
    default: { test: TestConfig };
  };
  return module.default.test;
};

describe('pnpm stryker narrowing', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("SK1 STRYKER_TESTNAME leaves testNamePattern to Stryker's runner and narrows through the setup file", async () => {
    const narrowed = await load('F12 ');
    expect(narrowed.testNamePattern).toBeUndefined();
    expect(narrowed.setupFiles?.map((path) => path.split('/').slice(-3).join('/'))).toEqual([
      'tools/mutation/narrow-setup.mjs',
    ]);
    const whole = await load(undefined);
    expect(whole.testNamePattern).toBeUndefined();
    expect(whole.setupFiles).toBeUndefined();
  });

  it('SK2 a case is left out when the pattern misses its full name, suites outermost first', async () => {
    const { fullName, leftOut } = await import('../tools/mutation/narrow.mjs');
    const task = {
      name: 'F12 a pair',
      suite: { name: 'legal fans', suite: { name: 'g4d K3', suite: { name: '' } } },
    };
    expect(fullName(task)).toBe('g4d K3 legal fans F12 a pair');
    expect(fullName({ name: 'alone' })).toBe('alone');
    expect(leftOut('F(1|12) ', task)).toBe(false);
    expect(leftOut('K3 legal', task)).toBe(false);
    expect(leftOut('F1 ', task)).toBe(true);
    expect(leftOut('legal K3', task)).toBe(true);
    expect(leftOut('', task)).toBe(false);
  });
});
