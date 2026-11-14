// Pre-unit witnesses only: run the acceptance suite over a present-but-wrong declared seam.
import { mkdirSync, existsSync, readFileSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const mode = process.argv[2];
if (mode !== 'asset' && mode !== 'dom') throw new Error('choose asset or dom');
const generated = join(root, 'kb/generated/graph/clinical-network.json');
const network = join(root, 'src/network');
const targets =
  mode === 'asset'
    ? [generated]
    : [
        generated,
        join(network, 'ClinicalNetwork.svelte'),
        join(network, 'index.ts'),
        join(network, 'canvas.ts'),
      ];
for (const target of targets)
  if (existsSync(target)) throw new Error(`pre-unit witness refuses existing target: ${target}`);
const networkExisted = existsSync(network);
const graphExisted = existsSync(dirname(generated));
const fixture = {
  schemaVersion: mode === 'asset' ? 0 : 1,
  envelope:
    mode === 'asset'
      ? {}
      : { input: '1'.repeat(64), producer: '2'.repeat(64), tables: '3'.repeat(64) },
  coverage: [],
  occurrences:
    mode === 'asset'
      ? []
      : [
          {
            document: 'cdc2022-opioid-rec01',
            sentence: 5,
            bucket: 'line',
            kind: 'recommendation',
            guards: { scope: true },
          },
        ],
  concepts: [{ id: 'acute-pain', label: 'acute pain' }],
  boundaries: { conditions: [] },
};
const component = `<script lang="ts">
import { onMount } from 'svelte';
import { mountNetworkCanvas } from './canvas.js';
let host: HTMLElement;
onMount(() => {
  const mounted = mountNetworkCanvas(host, () => undefined);
  return () => mounted.destroy();
});
</script>
<section data-network data-view="full" data-pain="acute-pain">
  <button data-kind-filter="recommendation" aria-pressed="false">Recommendations</button>
  <button data-kind-filter="implementation" aria-pressed="false">Implementation notes</button>
  <button data-kind-filter="supporting" aria-pressed="false">Supporting text</button>
  <button>Boundaries</button><button>Full network</button>
  <div bind:this={host}></div><p>A network.</p>
</section>
`;
const index = "export const NETWORK_ASSET_URL = '/acceptance-clinical-network.json';\n";
const canvas = 'export const mountNetworkCanvas = () => ({ show() {}, destroy() {} });\n';
const suite =
  mode === 'asset'
    ? 'tests/acceptance-gi-network.test.ts'
    : 'tests/acceptance-gi-network.dom.test.ts';
const scratch = join(root, '.scratch');
mkdirSync(scratch, { recursive: true });
try {
  mkdirSync(dirname(generated), { recursive: true });
  writeFileSync(generated, `${JSON.stringify(fixture)}\n`);
  if (mode === 'dom') {
    mkdirSync(network, { recursive: true });
    writeFileSync(join(network, 'ClinicalNetwork.svelte'), component);
    writeFileSync(join(network, 'index.ts'), index);
    writeFileSync(join(network, 'canvas.ts'), canvas);
  }
  const load = readFileSync('/proc/loadavg', 'utf8').split(' ')[0];
  const args = [
    'exec',
    'vitest',
    'run',
    suite,
    '--pool=threads',
    '--maxWorkers=1',
    '--no-file-parallelism',
  ];
  console.log(`load1=${load}; pnpm ${args.join(' ')}`);
  const result = spawnSync('pnpm', args, { cwd: root, encoding: 'utf8' });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  writeFileSync(join(scratch, `acceptance-gi-${mode}-control.log`), output);
  console.log(
    output
      .split('\n')
      .filter((line) => /AssertionError:|Test Files|Tests |Duration|Error:|FAIL /u.test(line))
      .join('\n'),
  );
  if (
    result.status !== 1 ||
    !output.includes('AssertionError:') ||
    /Failed to (?:start|load)|Cannot find module|No test files found|Test timed out|Unhandled Errors/u.test(
      output,
    )
  )
    throw new Error(`uncredited witness: status=${String(result.status)}`);
  console.log(`CONTROL_RED ${mode}: present-but-wrong seam refused; rc=${String(result.status)}`);
} finally {
  for (const target of targets) rmSync(target, { force: true });
  if (!networkExisted && existsSync(network)) rmdirSync(network);
  if (!graphExisted && existsSync(dirname(generated))) rmdirSync(dirname(generated));
}
