// Runs run.mjs over every sentence in SHARDS processes → generated/derivations.json, keyed by the image and
// this method, so a second run is instant.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../..');
const OUT = join(HERE, 'generated/derivations.json');
const SHARDS = Number(process.env.SHARDS ?? 4);

export const derivations = async () => {
  const sha = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
  const key = sha(join(ROOT, 'kb/generated/kb.pvm')) + sha(join(HERE, 'run.mjs'));
  if (existsSync(OUT)) {
    const held = JSON.parse(readFileSync(OUT, 'utf8'));
    if (held.key === key) return held;
  }
  console.log('Running every sentence in Prolog, ' + String(SHARDS) + ' processes. This takes a few minutes once.');
  const rows = (await Promise.all(Array.from({ length: SHARDS }, (_, i) => new Promise((resolve, reject) => {
    let text = '';
    const child = spawn(process.execPath, [join(HERE, 'run.mjs'), String(i), String(SHARDS)], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] });
    child.stdout.on('data', (b) => (text += b));
    child.on('close', (code) => (code === 0 ? resolve(text.trim().split('\n').map((l) => JSON.parse(l))) : reject(new Error('shard ' + i + ' exited ' + code))));
  })))).flat();
  const held = { key, date: new Date().toISOString().slice(0, 10), rows };
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(held) + '\n');
  return held;
};
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { rows } = await derivations();
  const bad = rows.filter((r) => !r.ok);
  console.log(JSON.stringify({ sentences: rows.length, derived: rows.length - bad.length, deeper: rows.filter((r) => r.deeper && r.ok).length, bad: bad.map((r) => r.document + ':' + r.n + ' ' + r.error) }, null, 1));
}
