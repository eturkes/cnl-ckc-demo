import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

// Fixed before the graded run; never re-arm either clock from child output.
const WHOLE_MS = 15000, AFTER_LAYOUT_MS = 2000;
const HERE = fileURLToPath(new URL('./', import.meta.url));
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const canonical = (x) => JSON.stringify(sort(x));
const sort = (x) => Array.isArray(x) ? x.map(sort) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sort(x[k])])) : x;
const inputBytes = readFileSync(join(HERE, 'network.json'));
const input = JSON.parse(inputBytes);
if (!input.nodes.length || !input.lines.length) throw Error('empty network');
const fontPath = 'node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2';
const toolchainFiles = ['package.json', 'pnpm-lock.yaml', 'node_modules/cytoscape/package.json', 'node_modules/cytoscape-fcose/package.json', 'node_modules/harfbuzzjs/package.json', 'node_modules/fontverter/package.json', 'spike/builder-41/layout.mjs', 'spike/builder-41/supervised.mjs', 'spike/builder-41/supervised-child.mjs'];
const toolchain = { node: process.version, platform: process.platform, arch: process.arch, files: Object.fromEntries(toolchainFiles.map((p) => [p, sha(readFileSync(join(ROOT, p)))])) };
const hashes = { input: sha(inputBytes), font: sha(readFileSync(join(ROOT, fontPath))), toolchain: sha(canonical(toolchain)) };
const validate = (file) => {
  const value = JSON.parse(readFileSync(file, 'utf8'));
  const ids = (xs) => [...xs].sort();
  const eq = (a, b) => canonical(a) === canonical(b);
  if (!eq(ids(value.nodes.map((n) => n.id)), ids(input.nodes.map((n) => n.id)))) throw Error('node id coverage');
  if (!eq(ids(value.lines.map((e) => e.id)), ids(input.lines.map((e) => e.id)))) throw Error('edge id coverage');
  if (value.nodes.some((n) => !Number.isFinite(n.position.x) || !Number.isFinite(n.position.y) || typeof n.label.text !== 'string' || !n.label.text.length || !Number.isFinite(n.label.width) || n.label.width <= 0 || !Number.isFinite(n.label.height) || n.label.height <= 0 || !Number.isFinite(n.revealZoom) || n.revealZoom < 0)) throw Error('position/label/reveal record');
  if (value.font.weight !== 600 || value.font.px !== 12 || value.font.wrapPx !== 110 || value.font.sfntCmap <= 0) throw Error('font metadata');
  return { value, canonical: canonical(value), digest: sha(canonical(value)), bytes: readFileSync(file).length };
};
mkdirSync(join(HERE, '.runs'), { recursive: true });
const runDir = mkdtempSync(join(HERE, '.runs/supervised-'));
const run = (mode, name) => new Promise((resolve, reject) => {
  const file = join(runDir, `${name}.json`);
  if (existsSync(file)) return reject(Error(`output already exists: ${file}`));
  const start = performance.now();
  const child = spawn(process.execPath, [join(HERE, 'supervised-child.mjs'), file, mode], { cwd: ROOT, env: { ...process.env, KEEP_CORE: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let buffer = '', err = '', layoutEnd, layoutEvent, reason, postTimer;
  const refuse = (why) => { if (!reason) { reason = why; child.kill('SIGKILL'); } };
  const wholeTimer = setTimeout(() => refuse('whole-run deadline'), WHOLE_MS);
  child.stdout.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split('\n'); buffer = lines.pop();
    for (const line of lines) {
      let record; try { record = JSON.parse(line); } catch { continue; }
      if (record.event === 'layout-end') {
        if (layoutEnd !== undefined) { refuse('duplicate layout end'); continue; }
        layoutEnd = performance.now(); layoutEvent = record;
        postTimer = setTimeout(() => refuse('post-layout exit deadline'), AFTER_LAYOUT_MS);
      }
    }
  });
  child.stderr.on('data', (chunk) => { err = (err + chunk).slice(-2000); });
  child.once('error', reject);
  child.once('close', (code, signal) => {
    const stop = performance.now(); clearTimeout(wholeTimer); clearTimeout(postTimer);
    let artifact, artifactError;
    try { artifact = validate(file); } catch (e) { artifactError = e.message; }
    const coldProcessMs = stop - start, exitAfterLayoutMs = layoutEnd === undefined ? null : stop - layoutEnd;
    const pass = !reason && code === 0 && signal === null && layoutEnd !== undefined && !!artifact && coldProcessMs <= WHOLE_MS && exitAfterLayoutMs <= AFTER_LAYOUT_MS;
    const row = { mode, name, initiallyAbsent: true, reuse: false, pid: child.pid, code, signal, naturalExit: code === 0 && signal === null && !reason, pass, reason: reason ?? artifactError ?? (layoutEnd === undefined ? 'missing layout end' : null), coldProcessMs, exitAfterLayoutMs, layoutEvent, artifact: artifact ? { digest: artifact.digest, bytes: artifact.bytes, valid: true } : { valid: false, error: artifactError }, stderr: err };
    console.log(JSON.stringify(row)); resolve({ row, artifact });
  });
});
const host = { hostname: hostname(), cpus: cpus().length, cpu: cpus()[0]?.model, load: loadavg(), node: process.version };
const rows = [];
for (const [mode, name] of [['held-timer', 'control-timer'], ['never-ending-layout', 'control-layout'], ['normal', 'fresh-a'], ['normal', 'fresh-b']]) rows.push(await run(mode, name));
const [held, never, a, b] = rows;
const controls = held.row.pass === false && held.row.reason === 'post-layout exit deadline' && held.row.artifact.valid && never.row.pass === false && never.row.reason === 'whole-run deadline' && never.row.layoutEvent === undefined;
const equal = a.artifact?.canonical === b.artifact?.canonical && !!a.artifact && !!b.artifact;
const unchangedInput = sha(readFileSync(join(HERE, 'network.json'))) === hashes.input;
const l1 = controls && a.row.pass && b.row.pass;
const l2 = a.row.pass && b.row.pass && equal && unchangedInput;
const source = a.artifact?.value;
const pain = source?.painRow;
const abovePain = source?.nodes.filter((n) => !pain.some((p) => p.id === n.id) && n.position.y <= pain[0].y).length;
const result = { host, deadlines: { wholeMs: WHOLE_MS, afterLayoutMs: AFTER_LAYOUT_MS }, seed: 1, hashes, toolchain, runDir, rows: rows.map((x) => x.row), controls, equal, unchangedInput, l1, l2, l3: { nodes: source?.nodes.length, edges: source?.lines.length, painRow: pain, otherNodeCentresNotBelow: abovePain } };
writeFileSync(join(HERE, 'layout-supervision.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ summary: true, host, hashes, l1, l2, controls, equal, l3: result.l3 }));
if (!l1 || !l2) process.exitCode = 1;
