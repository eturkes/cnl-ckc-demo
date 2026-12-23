// `pnpm ci:gate` (`tools/ci-gate.mjs`) decides a unit's full gate, so every way it can see a run
// must fail closed: the real script runs against fake `git` and `gh` binaries placed first on
// `PATH`, each logging its calls and answering from one scripted scenario, and against a temp step
// ledger, so no test row reaches the real one and no real pending red refuses a case.

import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { ledgerWith, parseLedger, rowOf } from '../tools/gate-ledger.mjs';
import { ROOT } from '../tools/kb/paths.mjs';

interface Scenario {
  dirty?: boolean;
  /** `gh auth status` exits 1: no usable token. */
  loggedOut?: boolean;
  /** `run list` after the push; nothing is listed before it. */
  listed?: string;
  /** `run list` answers call by call, before and after the push alike; the last one repeats. */
  lists?: string[];
  watch?: number | 'killed';
  /** `run watch` exit codes call by call; the last one repeats. */
  watches?: number[];
  pushFails?: boolean;
  /** The commit `ls-remote` reports `ci/probe` at before the run; absent = no such branch. */
  remote?: string;
  lsRemoteFails?: boolean;
  viewRaw?: string;
  view?: {
    status: string;
    conclusion: string;
    jobs: { name: string; conclusion: string; startedAt?: string; completedAt?: string }[];
  };
}

const BIN = mkdtempSync(join(tmpdir(), 'ci-gate-fakes-'));
const FAKE = `#!/usr/bin/env node
const { appendFileSync } = require('node:fs');
const scenario = JSON.parse(process.env.FAKE_SCENARIO);
const args = process.argv.slice(2);
appendFileSync(process.env.FAKE_LOG, [require('node:path').basename(process.argv[1]), ...args].join(' ') + '\\n');
const out = (text) => process.stdout.write(text);
if (args[0] === 'status') out(scenario.dirty ? ' M src/x.ts\\n' : '');
else if (args[0] === 'auth') {
  if (!scenario.loggedOut) process.exit(0);
  process.stderr.write('X Failed to log in to github.com account eturkes (keyring)\\n');
  process.exit(1);
}
else if (args[0] === 'push' && scenario.pushFails) process.exit(1);
else if (args[0] === 'ls-remote' && scenario.lsRemoteFails) process.exit(128);
else if (args[0] === 'push' && args[2] === '--delete') appendFileSync(process.env.FAKE_LOG + '.deleted', '');
else if (args[0] === 'push' && args[1] === '-f') {
  // GitHub starts no run for a push that leaves the branch where it stands.
  const fs = require('node:fs');
    const stands = scenario.remote === '${'a'.repeat(40)}' && !fs.existsSync(process.env.FAKE_LOG + '.deleted');
  if (!stands) appendFileSync(process.env.FAKE_LOG + '.pushed', '');
}
else if (args[0] === 'ls-remote') out(scenario.remote ? scenario.remote + '\\trefs/heads/ci/probe\\n' : '');
else if (args[0] === 'rev-parse') out('${'a'.repeat(40)}\\n');
else if (args[1] === 'list') {
  const fs = require('node:fs');
  const count = process.env.FAKE_LOG + '.lists';
  const n = fs.existsSync(count) ? Number(fs.readFileSync(count, 'utf8')) : 0;
  fs.writeFileSync(count, String(n + 1));
  if (scenario.lists) out(scenario.lists[Math.min(n, scenario.lists.length - 1)]);
  else out(fs.existsSync(process.env.FAKE_LOG + '.pushed') ? (scenario.listed ?? '') : '');
}
else if (args[1] === 'watch') {
  if (scenario.watch === 'killed') process.kill(process.pid, 'SIGTERM');
  if (scenario.watches) {
    const fs = require('node:fs');
    const count = process.env.FAKE_LOG + '.watches';
    const n = fs.existsSync(count) ? Number(fs.readFileSync(count, 'utf8')) : 0;
    fs.writeFileSync(count, String(n + 1));
    process.exit(scenario.watches[Math.min(n, scenario.watches.length - 1)]);
  }
  process.exit(scenario.watch ?? 0);
} else if (args[1] === 'view') out(scenario.viewRaw ?? JSON.stringify(scenario.view));
`;
for (const name of ['git', 'gh']) {
  writeFileSync(join(BIN, name), FAKE);
  chmodSync(join(BIN, name), 0o755);
}

afterAll(() => {
  rmSync(BIN, { recursive: true, force: true });
});

const green = {
  status: 'completed',
  conclusion: 'success',
  jobs: [
    { name: 'plan', conclusion: 'success' },
    { name: 'lint', conclusion: 'success' },
  ],
};

const gate = (
  scenario: Scenario,
  unit = 'probe',
  ledgerText = '',
  env: Record<string, string> = {},
) => {
  const log = join(BIN, `calls-${String(Math.random()).slice(2)}.log`);
  const ledger = join(BIN, `ledger-${String(Math.random()).slice(2)}.tsv`);
  writeFileSync(log, '');
  if (ledgerText !== '') writeFileSync(ledger, ledgerText);
  const run = spawnSync(process.execPath, [join(ROOT, 'tools/ci-gate.mjs'), unit], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${BIN}:${process.env.PATH ?? ''}`,
      FAKE_SCENARIO: JSON.stringify(scenario),
      FAKE_LOG: log,
      CI_GATE_FIND_MS: '1',
      CI_GATE_RETRY_MS: '1',
      GATE_LEDGER: ledger,
      ...env,
    },
  });
  const calls = readFileSync(log, 'utf8').split('\n').filter(Boolean);
  const rows = parseLedger(readIfAny(ledger));
  return { status: run.status, out: `${run.stdout}${run.stderr}`, calls, rows };
};
const readIfAny = (path: string): string => {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return '';
  }
};
const deleted = (calls: string[]): boolean =>
  calls.some((call) => call.startsWith('git push origin --delete'));

describe('ci:gate', () => {
  it('a green run deletes the branch and reports every job', () => {
    const run = gate({ listed: '12345', watch: 0, view: green });
    expect(run.status).toBe(0);
    expect(run.out).toContain('ci:gate ok — run 12345: 2 jobs green at aaaaaaa; ci/probe deleted');
    expect(deleted(run.calls)).toBe(true);
    expect(run.calls).toContain(
      `gh run list --branch ci/probe --commit ${'a'.repeat(40)} --event push --json databaseId,workflowName -q .[] | select(.workflowName == "Gate fan-out") | .databaseId`,
    );
  });

  it('a rerun of an unchanged commit watches the run its own push started, never an earlier one', () => {
    // GitHub lists a push's run a few seconds late: the first poll after the push still holds the
    // red run of this same commit alone.
    const run = gate({ lists: ['111', '111', '222\n111'], watch: 0, view: green }, 'probe', '', {
      CI_GATE_FIND_MS: '10000',
      CI_GATE_POLL_MS: '1',
    });
    expect(run.out).toContain('ci:gate ok — run 222:');
    expect(run.calls.some((call) => call.startsWith('gh run watch 222 '))).toBe(true);
    expect(run.calls.some((call) => call.startsWith('gh run watch 111 '))).toBe(false);
  });

  it('a rerun of the commit its kept branch holds deletes the branch, so its push starts a fresh run', () => {
    const run = gate({ remote: 'a'.repeat(40), listed: '222', watch: 0, view: green });
    expect(run.out).toContain('ci:gate ok — run 222:');
    const push = run.calls.indexOf('git push -f origin HEAD:refs/heads/ci/probe');
    expect(run.calls.indexOf('git push origin --delete ci/probe')).toBeGreaterThan(-1);
    expect(run.calls.indexOf('git push origin --delete ci/probe')).toBeLessThan(push);
    // An amended commit moves the branch, so its push starts a run without a delete.
    const amended = gate({ remote: 'b'.repeat(40), listed: '333', watch: 0, view: green });
    expect(amended.out).toContain('ci:gate ok — run 333:');
    expect(amended.calls.indexOf('git push origin --delete ci/probe')).toBeGreaterThan(
      amended.calls.indexOf('git push -f origin HEAD:refs/heads/ci/probe'),
    );
  });

  it('a red run names each red job alone and keeps the branch', () => {
    const run = gate({
      listed: '12345',
      watch: 1,
      view: {
        status: 'completed',
        conclusion: 'failure',
        jobs: [
          { name: 'lint', conclusion: 'failure' },
          { name: 'build', conclusion: 'success' },
          { name: 'check', conclusion: 'cancelled' },
        ],
      },
    });
    expect(run.status).toBe(1);
    expect(run.out).toContain('run 12345 failure: lint, check; ci/probe kept');
    expect(deleted(run.calls)).toBe(false);
  });

  it('a killed watch fails closed whatever the run reports', () => {
    const run = gate({ listed: '12345', watch: 'killed', view: green });
    expect(run.status).toBe(1);
    expect(run.out).toContain('gh run watch 12345 failed (killed by SIGTERM); ci/probe kept');
    expect(deleted(run.calls)).toBe(false);
  });

  it('a watch exiting nonzero beside a green record fails closed', () => {
    const run = gate({ listed: '12345', watch: 1, view: green });
    expect(run.status).toBe(1);
    expect(deleted(run.calls)).toBe(false);
  });

  it('a watch cut short by the network is watched again, and only a watch that ran to its end decides', () => {
    // gh's watch exits 1 on a reset connection while the run goes on: the rerun of the watch sees it end.
    const run = gate({ listed: '12345', watches: [1, 1, 0], view: green });
    expect(run.out).toContain('ci:gate ok — run 12345: 2 jobs green at aaaaaaa; ci/probe deleted');
    expect(run.calls.filter((call) => call.startsWith('gh run watch 12345 '))).toHaveLength(3);
    expect(run.rows.filter((row) => row.step === 'ci:gate')).toEqual([]);
    // A watch that never exits 0 still fails closed, after four.
    const red = gate({ listed: '12345', watches: [1], view: green });
    expect(red.status).toBe(1);
    expect(red.calls.filter((call) => call.startsWith('gh run watch 12345 '))).toHaveLength(4);
    expect(deleted(red.calls)).toBe(false);
  });

  it('a run that has not completed fails closed', () => {
    const run = gate({
      listed: '12345',
      watch: 0,
      view: { ...green, status: 'in_progress', conclusion: '' },
    });
    expect(run.status).toBe(1);
    expect(run.out).toContain('run 12345 is in_progress, not completed');
    expect(deleted(run.calls)).toBe(false);
  });

  it('a successful run holding no job fails closed', () => {
    const run = gate({ listed: '12345', watch: 0, view: { ...green, jobs: [] } });
    expect(run.status).toBe(1);
    expect(deleted(run.calls)).toBe(false);
  });

  it('no listed run for the push fails closed before any watch', () => {
    const run = gate({ listed: '' });
    expect(run.status).toBe(1);
    expect(run.out).toContain('no "Gate fan-out" run for aaaaaaa on ci/probe');
    expect(run.calls.some((call) => call.startsWith('gh run watch'))).toBe(false);
  });

  it('every job lands in the step ledger, a red one pending classification', () => {
    const run = gate({
      listed: '12345',
      watch: 1,
      view: {
        status: 'completed',
        conclusion: 'failure',
        jobs: [
          {
            name: 'lint',
            conclusion: 'failure',
            startedAt: '2026-11-04T10:00:00Z',
            completedAt: '2026-11-04T10:00:42Z',
          },
          { name: 'build', conclusion: 'success' },
        ],
      },
    });
    expect(run.status).toBe(1);
    expect(run.rows).toMatchObject([
      {
        tree: 'a'.repeat(40),
        gate: 'ci:gate',
        step: 'lint',
        seconds: '42.0',
        verdict: 'red failure',
        class: 'unclassified',
        note: 'run 12345',
      },
      { step: 'build', seconds: '', verdict: 'green', class: '-' },
    ]);
    const unseen = gate({ listed: '' });
    expect(unseen.rows).toMatchObject([
      { step: 'ci:gate', verdict: 'red no run listed', class: 'unclassified' },
    ]);
  });

  it('every harness red lands pending even where no job is red', () => {
    const harness = (scenario: Scenario) =>
      gate(scenario).rows.filter((row) => row.step === 'ci:gate');
    const pending = { step: 'ci:gate', class: 'unclassified' };
    expect(harness({ listed: '12345', watch: 1, view: green })).toMatchObject([
      { ...pending, verdict: 'red watch exit 1, run success, 2 jobs' },
    ]);
    expect(harness({ listed: '12345', watch: 0, view: { ...green, jobs: [] } })).toMatchObject([
      { ...pending, verdict: 'red watch exit 0, run success, 0 jobs' },
    ]);
    for (const viewRaw of ['{not json', 'null', '{"status":"completed"}']) {
      expect(harness({ listed: '12345', watch: 0, viewRaw }), viewRaw).toMatchObject([
        { ...pending, verdict: 'red run view unreadable' },
      ]);
    }
    expect(
      harness({ listed: '12345', watch: 0, view: { ...green, status: 'in_progress' } }),
    ).toMatchObject([{ ...pending, verdict: 'red run in_progress' }]);
    expect(harness({ pushFails: true })).toMatchObject([
      { ...pending, verdict: 'red push failed' },
    ]);
  });

  it('a failed branch lookup and a failed delete of the kept branch land pending, before any push', () => {
    const lookup = gate({ lsRemoteFails: true });
    expect(lookup.status).not.toBe(0);
    expect(lookup.rows).toMatchObject([
      { step: 'ci:gate', class: 'unclassified', verdict: 'red ls-remote failed' },
    ]);
    expect(lookup.calls.some((call) => call.startsWith('git push'))).toBe(false);
    const drop = gate({ remote: 'a'.repeat(40), pushFails: true });
    expect(drop.status).not.toBe(0);
    expect(drop.rows).toMatchObject([
      { step: 'ci:gate', class: 'unclassified', verdict: 'red kept branch delete failed' },
    ]);
    expect(drop.calls.some((call) => call.startsWith('git push -f'))).toBe(false);
  });

  it('a red still unclassified in the ledger is refused before any push', () => {
    const pending = ledgerWith('', [
      rowOf('ci:gate', 'b'.repeat(40), '2026-11-04T09:00:00Z', {
        step: 'lint',
        seconds: '1.0',
        red: 'failure',
        note: 'run 1',
      }),
    ]);
    const run = gate({ listed: '12345', watch: 0, view: green }, 'probe', pending);
    expect(run.status).toBe(2);
    expect(run.out).toContain('unclassified red: lint (ci:gate 2026-11-04T09:00:00Z, red failure)');
    expect(run.calls.some((call) => call.startsWith('git push'))).toBe(false);
    expect(run.rows).toHaveLength(1);
  });

  it('a gh login GitHub refuses is refused by name before any push', () => {
    // Without a token `gh run watch` polls until GitHub's anonymous limit ends it, and the run reads
    // unreadable while it goes on.
    const run = gate({ loggedOut: true, listed: '12345', watch: 0, view: green });
    expect(run.status).toBe(2);
    expect(run.out).toContain('ci:gate: `gh auth status` failed');
    expect(run.out).toContain('Failed to log in to github.com account eturkes');
    expect(run.calls).toContain('gh auth status --active --hostname github.com');
    expect(run.calls.some((call) => call.startsWith('git push'))).toBe(false);
    expect(run.rows).toEqual([]);
  });

  it('a dirty tree and a bad unit name are refused before any push', () => {
    const dirty = gate({ dirty: true });
    expect(dirty.status).toBe(2);
    expect(dirty.calls.some((call) => call.startsWith('git push'))).toBe(false);
    const bad = gate({}, 'a/b');
    expect(bad.status).toBe(2);
    expect(bad.calls).toEqual([]);
  });
});
