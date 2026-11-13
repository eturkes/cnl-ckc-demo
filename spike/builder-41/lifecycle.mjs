import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
const run = (keep, output) => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [fileURLToPath(new URL('./layout.mjs', import.meta.url)), fileURLToPath(new URL(output, import.meta.url))], { env: { ...process.env, KEEP_CORE: keep ? '1' : '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
  let tail = '', ended, timer, killed = false;
  child.stdout.on('data', (chunk) => {
    process.stdout.write(chunk); tail += chunk;
    if (ended === undefined && tail.includes('"layout-end"')) {
      ended = performance.now(); timer = setTimeout(() => { killed = true; child.kill('SIGTERM'); }, 2000);
    }
  });
  child.once('error', reject);
  child.once('exit', (code, signal) => { clearTimeout(timer); resolve({ keep, code, signal, killed, exitAfterLayoutMs: performance.now() - ended }); });
});
const rows = [];
for (const [keep, output] of [[true, './layout-control.json'], [false, './layout-a.json'], [false, './layout-b.json']]) {
  const row = await run(keep, output); rows.push(row); console.log(JSON.stringify({ event: 'lifecycle', ...row }));
}
if (!rows[0].killed || rows.slice(1).some((r) => r.code !== 0 || r.exitAfterLayoutMs >= 2000)) process.exitCode = 1;
