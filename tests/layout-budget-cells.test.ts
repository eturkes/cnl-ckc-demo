// Fidelity cells in child processes (.agent/contracts/k3st.md `### Part 8`): the matrix, a cell's command line, what a held
// record allows, the merge and the pool; then the harness's own refusals, spawned, before it builds or launches anything.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  cellArgv,
  cellPlan,
  type CellRecord,
  cellStep,
  gradedArgv,
  jobsOf,
  lockFaults,
  mergeCells,
  pool,
  readingOf,
} from '../tools/layout-budget/cells.mjs';
import { holds } from './support/property';

const HARNESS = fileURLToPath(new URL('../tools/layout-budget.mjs', import.meta.url));

const ARGV = ['--fidelity', '--arm', 'glref', '--jobs', '3', '--out', 'x', '--keep-traces'];
const lockOf = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  chromium: { path: '/c', revision: '1', version: '2' },
  closure: { renderer: 'r', harness: 'h' },
  node: 'v26',
  playwright: '1',
  head: 'aaaa',
  dirty: false,
  digests: { build: 'b', assets: 'a', harness: 'h', renderer: 'r' },
  cpuRate: 4,
  categories: ['blink.user_timing'],
  development: false,
  admission: 'E5',
  argv: ARGV,
  host: { load: 1 },
  ...over,
});
const plan = cellPlan([320, 375, 1152], ['light', 'dark']);
const at = (key: string) => {
  const cell = plan.find((c) => c.key === key);
  if (cell === undefined) throw new Error(`no cell ${key}`);
  return cell;
};
const record = (key: string, over: Partial<CellRecord> = {}): CellRecord => {
  const { viewport, theme } = at(key);
  return {
    lock: lockOf({ argv: cellArgv(ARGV, { cell: key, build: 'b', out: `x/cells/${key}` }) }),
    outcome: { complete: true, controlFailed: false, unread: [] },
    claims: [{ verdict: 'pass' }],
    fidelity: [{ viewport, theme }],
    batches: [{ label: key }],
    ...over,
  };
};

describe('fidelity cells', () => {
  it('J1 the matrix runs viewport by viewport, each in every theme', () => {
    expect(plan.map((c) => c.key)).toEqual([
      '320-light',
      '320-dark',
      '375-light',
      '375-dark',
      '1152-light',
      '1152-dark',
    ]);
    expect(at('1152-dark')).toEqual({ key: '1152-dark', viewport: 1152, theme: 'dark' });
  });

  it('J2 a child takes every flag the run grades by, and its own cell, page and directory in place of the parent’s', () => {
    expect(cellArgv(ARGV, { cell: '375-dark', build: 'b0', out: 'x/cells/375-dark' })).toEqual([
      '--fidelity',
      '--arm',
      'glref',
      '--keep-traces',
      '--cell',
      '375-dark',
      '--build',
      'b0',
      '--out',
      'x/cells/375-dark',
    ]);
    expect(gradedArgv(ARGV)).toEqual(['--fidelity', '--arm', 'glref', '--keep-traces']);
  });

  it('J3 a count of cells is a whole number from 1 to 99', () => {
    expect(['1', '3', '12'].map(jobsOf)).toEqual([1, 3, 12]);
    for (const bad of ['0', '-1', '1.5', 'x', '', '100', ' 2'])
      expect(() => jobsOf(bad)).toThrow(`--jobs ${bad} is no count of cells`);
  });

  it('J4 a batch that opened no unit, or lost its GPU under one, gave no reading; a refused unit is no gap', () => {
    expect(readingOf({ code: 'refresh', units: [] })).toBe('unread');
    expect(readingOf({ code: 'untimed', units: [] })).toBe('unread');
    expect(readingOf({ code: 'gpu-after', units: [{ positives: [] }] })).toBe('unread');
    expect(readingOf({ code: 'gpu-after', units: [{ refused: 'content' }] })).toBe('unread');
    expect(readingOf({ code: 'untimed', units: [{ refused: 'content' }] })).toBe('refused');
    expect(readingOf({ code: 'untimed', units: [{ positives: [] }] })).toBe('read');
    // The settle after the close times nothing here: the captures were read before it.
    expect(readingOf({ code: 'settle', units: [{ positives: [] }] })).toBe('read');
  });

  it('J5 two runs share a lock unless a part that names what they graded, or on what, differs', () => {
    const child = lockOf({
      argv: cellArgv(ARGV, { cell: '320-dark', build: 'b', out: 'y' }),
      host: { load: 9 },
    });
    expect(lockFaults(child, lockOf())).toEqual([]);
    // Key order says nothing.
    expect(lockFaults(lockOf({ closure: { harness: 'h', renderer: 'r' } }), lockOf())).toEqual([]);
    const moved: [string, unknown][] = [
      ['chromium', { path: '/c', revision: '2', version: '2' }],
      ['closure', { renderer: 'r2', harness: 'h' }],
      ['node', 'v27'],
      ['playwright', '2'],
      ['head', 'bbbb'],
      ['dirty', true],
      ['digests', { build: 'b', assets: 'a', harness: 'h2', renderer: 'r' }],
      ['cpuRate', 6],
      ['categories', []],
      ['development', true],
      ['admission', 'skipped'],
      ['argv', ['--fidelity', '--arm', 'glsheet', '--keep-traces']],
    ];
    for (const [part, value] of moved)
      expect(lockFaults(lockOf({ [part]: value }), lockOf())).toEqual([part]);
    expect(lockFaults({}, lockOf())).toHaveLength(moved.length);
  });

  it('J6 a cell runs when nothing was read to its end, and a reading decides once', () => {
    const cell = at('320-light');
    const step = (over: Partial<CellRecord>) =>
      cellStep(cell, record('320-light', over), lockOf()).step;
    const outcome = (over: Partial<CellRecord['outcome']>) => ({
      outcome: { complete: true, controlFailed: false, unread: [], ...over },
    });
    expect(cellStep(cell, null, lockOf())).toEqual({ step: 'run' });
    expect(step({})).toBe('keep');
    // Read whole and red: kept as red, whichever way it failed.
    expect(step({ claims: [{ verdict: 'fail' }] })).toBe('keep');
    expect(step({ claims: [{ verdict: 'inconclusive' }] })).toBe('keep');
    expect(step(outcome({ controlFailed: true }))).toBe('keep');
    // Stopped, or without a reading, and nothing read against it: run again.
    expect(step({ ...outcome({ complete: false }), claims: [], fidelity: [] })).toBe('run');
    expect(step(outcome({ complete: false }))).toBe('run');
    expect(step(outcome({ unread: ['fidelity glref 320 light: refresh'] }))).toBe('run');
    // Stopped, or without a reading, after a failure: never run again into the same record.
    expect(step({ ...outcome({ complete: false }), claims: [{ verdict: 'fail' }] })).toBe('keep');
    expect(step(outcome({ complete: false, controlFailed: true }))).toBe('keep');
    expect(step(outcome({ unread: ['x'], controlFailed: true }))).toBe('keep');
    // A measured or legal reading is no failure.
    expect(step({ ...outcome({ complete: false }), claims: [{ verdict: 'measured' }] })).toBe(
      'run',
    );
  });

  it('J7 a record of another tree or of another cell is refused by name, complete or not', () => {
    const cell = at('375-light');
    for (const complete of [true, false]) {
      const outcome = { complete, controlFailed: false, unread: [] };
      expect(
        cellStep(
          cell,
          record('375-light', { outcome, lock: lockOf({ head: 'bbbb', node: 'v27' }) }),
          lockOf(),
        ),
      ).toEqual({ step: 'refuse', reason: '375-light was read under another node, head' });
      expect(
        cellStep(
          cell,
          record('375-light', { outcome, fidelity: record('375-dark').fidelity }),
          lockOf(),
        ),
      ).toEqual({ step: 'refuse', reason: '375-light holds a reading of 375-dark' });
    }
  });

  it('J8 the merge is one process’s record: every cell in matrix order, a failure or a gap in any cell the run’s', () => {
    const verdict = fc.constantFrom('pass', 'fail', 'inconclusive', 'measured');
    const some = fc.record({
      complete: fc.boolean(),
      controlFailed: fc.boolean(),
      unread: fc.array(fc.string(), { maxLength: 2 }),
      verdicts: fc.array(verdict, { maxLength: 3 }),
      parts: fc.integer({ min: 0, max: 3 }),
    });
    holds(
      fc.property(
        fc.array(fc.option(some), { minLength: plan.length, maxLength: plan.length }),
        (drawn) => {
          const cells = plan.map((cell, i) => {
            const d = drawn[i] ?? null;
            return {
              cell,
              record:
                d === null
                  ? null
                  : record(cell.key, {
                      outcome: {
                        complete: d.complete,
                        controlFailed: d.controlFailed,
                        unread: d.unread,
                      },
                      claims: d.verdicts.map((v) => ({ verdict: v, name: cell.key })),
                      fidelity: Array.from({ length: d.parts }, (_, part) => ({
                        viewport: cell.viewport,
                        theme: cell.theme,
                        part,
                      })),
                      batches: [{ label: cell.key }],
                    }),
            };
          });
          // The oracle = one process over the matrix: each cell appends to the run's own lists in turn.
          const run = {
            fidelity: [] as unknown[],
            batches: [] as unknown[],
            claims: [] as unknown[],
            controlFailed: false,
            unread: [] as string[],
            unfinished: [] as string[],
          };
          for (const { cell, record: r } of cells) {
            if (r === null) {
              run.unfinished.push(cell.key);
              continue;
            }
            for (const f of r.fidelity) run.fidelity.push(f);
            for (const b of r.batches) run.batches.push(b);
            for (const c of r.claims) run.claims.push(c);
            for (const u of r.outcome.unread) run.unread.push(u);
            if (r.outcome.controlFailed) run.controlFailed = true;
            if (!r.outcome.complete) run.unfinished.push(cell.key);
          }
          expect(mergeCells(cells)).toEqual(run);
        },
      ),
    );
  });

  it('J9 the pool starts the cells in order, never more than its count at once, and ends when all have', async () => {
    for (const n of [1, 3, 9]) {
      let live = 0;
      let most = 0;
      const started: string[] = [];
      const ended: string[] = [];
      await pool(plan, n, async (cell) => {
        started.push(cell.key);
        most = Math.max(most, ++live);
        // Later cells end sooner, so an ending order never stands in for a starting one.
        await new Promise((resolve) => setTimeout(resolve, 12 - 2 * started.length));
        live--;
        ended.push(cell.key);
      });
      expect(started).toEqual(plan.map((c) => c.key));
      expect(ended).toHaveLength(plan.length);
      expect(most).toBe(Math.min(n, plan.length));
    }
    await expect(
      pool(plan, 2, (cell) =>
        cell.key === '320-dark' ? Promise.reject(new Error('spawn')) : Promise.resolve(),
      ),
    ).rejects.toThrow('spawn');
  });

  it('J10 the harness refuses a split it cannot grade, by name, before it builds or launches anything', () => {
    const refuses = (args: string[], reason: string) => {
      const r = spawnSync(process.execPath, [HARNESS, ...args], { encoding: 'utf8' });
      expect(r.stderr).toContain(`layout-budget: EXIT ${reason}`);
      expect(r.status).toBe(3);
      expect(r.stdout).toBe('');
    };
    refuses(['--jobs', '2'], '--jobs splits a --fidelity matrix alone');
    refuses(['--fidelity', '--jobs', '0'], '--jobs 0 is no count of cells');
    const own = '--cell and --build name one cell of a --jobs run: only that run passes them';
    refuses(['--fidelity', '--cell', '320-light'], own);
    refuses(['--fidelity', '--jobs', '2', '--cell', '320-light', '--build', 'b'], own);
    refuses(
      ['--fidelity', '--theme', 'dark', '--cell', '320-light', '--build', 'b'],
      '--cell 320-light is none of 320-dark, 375-dark, 1152-dark',
    );
  }, 60_000);
});
