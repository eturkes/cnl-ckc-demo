import { parentPort } from 'node:worker_threads';
import { EngineSession } from './session.mjs';
import { image, contract, budget, loadImage, once } from './common.mjs';
let engine;
const session = new EngineSession({ expected: contract, loadImage: async bytes => (engine = await loadImage(bytes)) });
await session.boot(image);
once(engine,"nb_setval('$clinical_run_context',none)");
parentPort.postMessage({ type:'ready' });
parentPort.on('message', async command => {
  if (command === 'start') {
    const outcome = await session.handle({ id:'hard-deadline',kind:'query',goal:'(N=1;N=2,repeat,fail),guideline_evaluation_date(D).',budget:{...budget,inferences:1000000000,depth:10000000},context:{ evaluationDate:'2022-12-01' } }, image, r => {
      if (r.kind === 'partial') parentPort.postMessage({ type:'partial',display:r.solution.display,raw:once(engine,"nb_getval('$clinical_run_context',V),term_string(V,S,[ignore_ops(true)])").S });
    });
    parentPort.postMessage({ type:'terminal',outcome });
  } else if (command === 'probe') {
    parentPort.postMessage({ type:'raw-probe', raw:once(engine,"nb_getval('$clinical_run_context',V),term_string(V,S,[ignore_ops(true)])").S });
  }
});
