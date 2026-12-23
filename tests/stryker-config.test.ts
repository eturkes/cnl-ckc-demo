// `pnpm stryker`'s narrowing (`STRYKER_TESTNAME`). A `testNamePattern` in the mutation vitest config would
// narrow a run and break it: vitest copies a config pattern into its config override, where it outranks the
// pattern Stryker's runner sets per mutant, so every mutant runs every selected case against a timeout sized
// for its covering cases alone, and a mutant whose case sits late in a slow file reads `Timeout` before that
// case starts. The narrowing therefore rides a setup file that marks the cases the pattern leaves out `skip`
// before the file's suites start, and a suite left with no case to run with them, as vitest's own name filter
// does: the runner never enters that suite, so an unrelated suite's hooks can neither kill a mutant nor fail a run.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it, vi } from 'vitest';

interface TestConfig {
  testNamePattern?: unknown;
  setupFiles?: string[];
  testTimeout?: unknown;
}

const config = async (testName?: string): Promise<{ cacheDir: string; test: TestConfig }> => {
  vi.resetModules();
  vi.stubEnv('STRYKER_TESTNAME', testName);
  const module = (await import('../tools/mutation/vitest.config.mjs')) as {
    default: { cacheDir: string; test: TestConfig };
  };
  return module.default;
};

const load = async (testName: string | undefined): Promise<TestConfig> =>
  (await config(testName)).test;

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

  it('SK3 narrowing marks the cases it leaves out skip, then each suite left with no case to run', async () => {
    const { narrow } = await import('../tools/mutation/narrow.mjs');
    type Node = {
      type: 'test' | 'suite';
      name: string;
      mode: string;
      suite?: Node;
      tasks?: Node[];
    };
    const suite = (name: string, tasks: Node[], mode = 'run'): Node => {
      const node: Node = { type: 'suite', name, mode, tasks };
      for (const task of tasks) task.suite = node;
      return node;
    };
    const test = (name: string, mode = 'run'): Node => ({ type: 'test', name, mode });
    const excluded = suite('excluded', [test('other case'), test('selected case', 'skip')]);
    const inner = suite('inner', [test('other case')]);
    const kept = suite('kept', [inner, test('selected case'), test('selected todo', 'todo')]);
    const empty = suite('empty', []);
    const file = suite('', [excluded, kept, empty]);
    narrow('selected case', file);
    expect(excluded.tasks?.map((task) => task.mode)).toEqual(['skip', 'skip']);
    expect(excluded.mode).toBe('skip');
    expect([inner.mode, inner.tasks?.[0]?.mode]).toEqual(['skip', 'skip']);
    expect(kept.tasks?.map((task) => task.mode)).toEqual(['skip', 'run', 'skip']);
    expect(kept.mode).toBe('run');
    expect(empty.mode).toBe('run');
    expect(file.mode).toBe('run');
    const queued = suite('queued', [test('selected case', 'queued')]);
    narrow('selected', queued);
    expect(queued.mode).toBe('run');
    narrow('nothing matches', queued);
    expect(queued.mode).toBe('skip');
    const lone = { type: 'suite' as const, name: 'lone', mode: 'run' };
    narrow('nothing matches', lone);
    expect(lone).toEqual({ type: 'suite', name: 'lone', mode: 'run' });
  });

  it('SK5 STRYKER_TEST_TIMEOUT sets the per-case default of a mutation run, a positive whole number of ms alone', async () => {
    expect((await load(undefined)).testTimeout).toBeUndefined();
    vi.stubEnv('STRYKER_TEST_TIMEOUT', '30000');
    expect((await load(undefined)).testTimeout).toBe(30_000);
    expect((await load('F12 ')).testTimeout).toBe(30_000);
    for (const bad of ['0', '-1', '2.5', '30s', '']) {
      vi.stubEnv('STRYKER_TEST_TIMEOUT', bad);
      await expect(load(undefined), bad).rejects.toThrow(/STRYKER_TEST_TIMEOUT/u);
    }
  });

  it("SK6 each of Stryker's worker processes keeps its own dependency cache in the shared sandbox", async () => {
    const { cacheDir } = await config();
    expect(cacheDir.startsWith('.vite/')).toBe(true);
    expect(cacheDir.split('/')).toContain(String(process.pid));
  });

  it('SK4 a narrowed run never enters a suite whose cases it leaves out', () => {
    const root = fileURLToPath(new URL('..', import.meta.url));
    const out = mkdtempSync(join(tmpdir(), 'stryker-narrow-'));
    let pid = 0;
    try {
      const report = join(out, 'report.json');
      const run = spawnSync(
        process.execPath,
        [
          join(root, 'node_modules/vitest/vitest.mjs'),
          'run',
          '--config',
          join(root, 'tools/mutation/vitest.config.mjs'),
          '--reporter=json',
          `--outputFile=${report}`,
        ],
        {
          cwd: root,
          encoding: 'utf8',
          env: {
            ...process.env,
            STRYKER_SUITE: 'tests/fixtures/stryker-narrow.fixture.ts',
            STRYKER_TESTNAME: 'selected case',
          },
        },
      );
      pid = run.pid;
      const result = JSON.parse(readFileSync(report, 'utf8')) as {
        testResults: {
          message: string;
          assertionResults: { fullName: string; status: string }[];
        }[];
      };
      const [only] = result.testResults;
      expect(only?.message).toBe('');
      expect(
        only?.assertionResults.map(({ fullName, status }) => `${fullName}: ${status}`),
      ).toEqual(['excluded suite different case: pending', 'kept suite selected case: passed']);
      expect(run.status).toBe(0);
    } finally {
      rmSync(out, { recursive: true, force: true });
      rmSync(join(root, '.vite/mutation', String(pid)), { recursive: true, force: true });
    }
  }, 30_000);
});
