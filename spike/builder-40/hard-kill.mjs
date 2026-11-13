import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { Worker } from 'node:worker_threads';
import { EngineSession } from './session.mjs';
import { image, contract, budget, loadImage, once, compact } from './common.mjs';
import { raw } from './revised-support.mjs';
const worker = new Worker(new URL('./worker.mjs', import.meta.url));
const messages = [];
let timer;
let started;
const killed = await new Promise((resolve,reject) => {
  const bootGuard = setTimeout(() => { void worker.terminate(); reject(new Error('worker did not boot in 30000 ms')); },30000);
  worker.on('error', reject);
  worker.on('message', message => {
    messages.push(message);
    if (message.type === 'ready') { clearTimeout(bootGuard); worker.postMessage('start'); }
    if (message.type === 'partial') {
      assert.equal(message.display.D, '20221201');
      started = performance.now();
      timer = setTimeout(async () => {
        worker.postMessage('probe');
        // The probe cannot run while a synchronous step is stuck; termination reclaims its runtime.
        const code = await worker.terminate();
        resolve({ code, elapsedMs: performance.now()-started });
      },100);
    }
    if (message.type === 'terminal') { clearTimeout(timer); reject(new Error('goal settled before hard kill')); }
  });
});
assert.ok(messages.some(m => m.type === 'partial'));
assert.ok(!messages.some(m => m.type === 'raw-probe'));
let engine;
const replacement = new EngineSession({ expected:contract,loadImage:async bytes => (engine = await loadImage(bytes)) });
await replacement.boot(image);
const rawBeforeAnyWrapper = raw(engine);
assert.equal(rawBeforeAnyWrapper,'none');
const undated = await replacement.solve('once(guideline_schema_version(V)),findall(D,guideline_evaluation_date(D),Ds).',budget);
assert.equal(undated.kind,'solutions');
assert.equal(undated.solutions[0].display.Ds,'[]');
assert.equal(undated.solutions[0].display.V,'1');
const result = { killed,messages,replacement:{rawBeforeAnyWrapper,undated:compact(undated)},restorationInKilledRuntime:'unobservable: runtime and its memory were terminated, not unwound' };
writeFileSync(new URL('./hard-kill.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log('hard-kill',JSON.stringify(result));
