// `tools/layout-budget/closure.mjs` (`.agent/contracts/g4.md` `### Geometry backends` lane (d)): the rendering
// closure's parts, digest, comparison and run identity, then the CLI end to end over this tree's own build.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, describe, expect, it } from 'vitest';

import {
  armClosure,
  closureDigest,
  digest,
  identityHex,
  movedParts,
  recordProblems,
  runIdentity,
} from '../tools/layout-budget/closure.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CLI = join(ROOT, 'tools/layout-budget/closure.mjs');
const TMP = mkdtempSync(join(tmpdir(), 'closure-test-'));
afterAll(() => {
  rmSync(TMP, { recursive: true, force: true });
});
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

describe('closure parts', () => {
  const manifest = {
    'arm-webgl.ts': {
      file: 'assets/arm-webgl.js',
      imports: ['_canvas.js'],
      dynamicImports: ['focus.ts'],
      css: ['assets/arm.css'],
    },
    '_canvas.js': { file: 'assets/canvas.js', imports: ['_geometry.js'] },
    '_geometry.js': { file: 'assets/geometry.js', imports: ['_canvas.js'] },
    'focus.ts': {
      file: 'assets/focus.js',
      imports: ['_geometry.js'],
      assets: ['assets/font.woff2'],
    },
    'arm-canvas.ts': { file: 'assets/arm-canvas.js', imports: ['_canvas.js'] },
    'other.ts': { file: 'assets/other.js' },
  };

  it('C1 an arm closes over its static and dynamic imports, with their CSS and assets, each file once', () => {
    const files = armClosure(manifest, 'webgl');
    expect([...files].sort()).toEqual(
      [
        'assets/arm-webgl.js',
        'assets/arm.css',
        'assets/canvas.js',
        'assets/geometry.js',
        'assets/focus.js',
        'assets/font.woff2',
      ].sort(),
    );
    expect(new Set(files).size).toBe(files.length);
  });

  it('C2 an arm the manifest lacks, or an import it holds no entry for, refuses by name', () => {
    expect(() => armClosure(manifest, 'sigma')).toThrow(/no chunk for arm sigma/u);
    const dangling = {
      ...manifest,
      '_canvas.js': { file: 'assets/canvas.js', imports: ['_x.js'] },
    };
    expect(() => armClosure(dangling, 'webgl')).toThrow(/_x\.js/u);
  });

  it('C3 the closure digest hashes one name:hex line per part in name order', () => {
    expect(closureDigest({ b: '22', a: '11' })).toBe(sha('a:11\nb:22\n'));
    expect(closureDigest({ a: '11', b: '22' })).toBe(closureDigest({ b: '22', a: '11' }));
    expect(closureDigest({ a: '11', b: '23' })).not.toBe(closureDigest({ a: '11', b: '22' }));
  });

  it('C4 a part moves when its hex differs or one side lacks it', () => {
    expect(movedParts({ a: '1', b: '2', c: '3' }, { a: '1', b: 'X', d: '4' })).toEqual([
      'b',
      'c',
      'd',
    ]);
    expect(movedParts({ a: '1', b: '2' }, { b: '2', a: '1' })).toEqual([]);
  });

  it('C5 a file digest hashes each path relative to its base, a NUL and its bytes, in path order', () => {
    const base = join(TMP, 'c5');
    mkdirSync(join(base, 'x'), { recursive: true });
    writeFileSync(join(base, 'x/one.txt'), 'A');
    writeFileSync(join(base, 'two.txt'), 'B');
    const paths = [join(base, 'x/one.txt'), join(base, 'two.txt')];
    expect(digest(base, paths)).toBe(sha('two.txt\0Bx/one.txt\0A'));
    expect(digest(base, [...paths].reverse())).toBe(digest(base, paths));
    writeFileSync(join(base, 'three.txt'), 'B');
    expect(digest(base, [join(base, 'x/one.txt'), join(base, 'three.txt')])).not.toBe(
      digest(base, paths),
    );
  });

  it('C6 an identity hashes its canonical JSON, keys sorted at every depth', () => {
    expect(identityHex({ b: 1, a: { d: 2, c: 3 } })).toBe(sha('{"a":{"c":3,"d":2},"b":1}'));
    expect(identityHex({ a: { c: 3, d: 2 }, b: 1 })).toBe(identityHex({ b: 1, a: { d: 2, c: 3 } }));
  });
});

describe('run identity', () => {
  const parts = { build: 'B', graph: 'G', grader: 'H', renderer: 'N', 'app.css': 'C' };
  const browser = { revision: '1243', version: '153.0.8010.12' };
  const gpu = {
    glRenderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M3)',
    skia: 'GraphiteDawnMetal',
  };
  const run = (
    over: {
      dirty?: boolean;
      digests?: Record<string, string>;
      version?: string;
      gpus?: unknown[];
    } = {},
  ) => ({
    lock: {
      dirty: over.dirty ?? false,
      head: 'abc',
      argv: ['--fidelity', '--arm', 'webgl', '--out', 'x'],
      chromium: {
        path: '/x',
        revision: browser.revision,
        version: over.version ?? browser.version,
      },
      digests: { build: 'B', assets: 'G', harness: 'H', renderer: 'N', ...over.digests },
    },
    batches: (over.gpus ?? [gpu, gpu]).map((g) => ({ gpu: g })),
  });

  it("C7 runs on this tree with one GPU identity yield that identity and each run's arm", () => {
    expect(runIdentity([{ name: 'q', run: run() }], parts, browser)).toEqual({
      gpu,
      runs: [{ name: 'q', arm: 'webgl', head: 'abc' }],
    });
  });

  it("C8 a dirty run, a run off this tree's bytes, another browser and a varying or absent GPU read each refuse by name", () => {
    expect(() => runIdentity([{ name: 'q', run: run({ dirty: true }) }], parts, browser)).toThrow(
      /q: .*dirty/u,
    );
    for (const [key, part] of [
      ['build', 'build'],
      ['assets', 'graph'],
      ['harness', 'grader'],
      ['renderer', 'renderer'],
    ] as const)
      expect(() =>
        runIdentity([{ name: 'q', run: run({ digests: { [key]: 'Z' } }) }], parts, browser),
      ).toThrow(new RegExp(`q: ${part} `, 'u'));
    expect(() =>
      runIdentity([{ name: 'q', run: run({ version: '152.0' }) }], parts, browser),
    ).toThrow(/q: browser/u);
    expect(() =>
      runIdentity(
        [
          { name: 'q', run: run() },
          { name: 'r', run: run({ gpus: [{ ...gpu, skia: 'Ganesh' }] }) },
        ],
        parts,
        browser,
      ),
    ).toThrow(/2 GPU identities/u);
    expect(() => runIdentity([{ name: 'q', run: run({ gpus: [] }) }], parts, browser)).toThrow(
      /q: no GPU read/u,
    );
    expect(() => runIdentity([], parts, browser)).toThrow(/no run/u);
  });

  it('C9 a record whose digest, GPU or browser text disagrees with its parts refuses by name', () => {
    const recordParts = { a: '1', gpu: identityHex(gpu), browser: identityHex(browser) };
    const record = {
      digest: closureDigest(recordParts),
      parts: recordParts,
      browser,
      gpu,
      runs: [],
    };
    expect(recordProblems(record)).toEqual([]);
    expect(recordProblems({ ...record, digest: 'x' }).join('\n')).toMatch(/digest/u);
    expect(recordProblems({ ...record, gpu: { ...gpu, skia: 'Ganesh' } }).join('\n')).toMatch(
      /gpu/u,
    );
    expect(recordProblems({ ...record, browser: { ...browser, version: '1' } }).join('\n')).toMatch(
      /browser/u,
    );
  });
});

describe('the CLI over this tree', () => {
  const cli = (...args: string[]) =>
    spawnSync(process.execPath, [CLI, ...args], { cwd: ROOT, encoding: 'utf8' });

  it(
    'C10 prints the parts; --check reads a current record 0, a moved part 2 by its name, a malformed record 1',
    { timeout: 180_000 },
    () => {
      const printed = cli();
      expect(printed.status, printed.stderr).toBe(0);
      const { parts, browser } = JSON.parse(printed.stdout) as {
        parts: Record<string, string>;
        browser: { revision: string; version: string };
      };
      for (const name of [
        'build',
        'arm',
        'app.css',
        'font',
        'graph',
        'grader',
        'renderer',
        'browser',
      ])
        expect(parts[name], name).toMatch(/^[0-9a-f]{64}$/u);
      const gpu = { glRenderer: 'test', skia: 'test' };
      const record = (p: Record<string, string>) => {
        const all = { ...p, gpu: identityHex(gpu) };
        return { digest: closureDigest(all), parts: all, browser, gpu, runs: [] };
      };
      const at = (name: string, value: unknown) => {
        const path = join(TMP, name);
        writeFileSync(path, JSON.stringify(value));
        return path;
      };
      const current = cli('--check', at('current.json', record(parts)));
      expect(current.status, current.stdout + current.stderr).toBe(0);
      const moved = cli(
        '--check',
        at('moved.json', record({ ...parts, 'app.css': '0'.repeat(64) })),
      );
      expect(moved.status, moved.stdout + moved.stderr).toBe(2);
      expect(moved.stdout).toMatch(/app\.css/u);
      const malformed = cli('--check', at('malformed.json', { ...record(parts), digest: 'x' }));
      expect(malformed.status, malformed.stdout + malformed.stderr).toBe(1);
    },
  );
});
