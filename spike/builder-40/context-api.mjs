import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { EngineSession } from './session.mjs';
import { image, contract, budget, loadImage, once, compact } from './common.mjs';
let engine;
const session = new EngineSession({expected:contract,loadImage:async bytes => (engine=await loadImage(bytes))});
await session.boot(image);
const invalid = [];
for(const value of ['2022-02-29','2022-12-00','2022-13-01','2022-12-1',20221201,undefined,'2022-12-01),true']) {
  const result = await session.handle({id:'invalid',kind:'query',goal:'guideline_evaluation_date(D)',budget,context:{evaluationDate:value}},image);
  assert.equal(result.kind,'error');
  assert.match(result.error.message,/evaluation date/);
  const raw = once(engine,"(nb_current('$clinical_run_context',_)->R=present;R=absent)").R;
  assert.equal(raw,'absent');
  invalid.push({input:String(value),result});
}
const leap = await session.handle({id:'leap',kind:'query',goal:'guideline_evaluation_date(D)',budget,context:{evaluationDate:'2020-02-29'}},image);
assert.equal(leap.kind,'solutions');
assert.equal(leap.solutions[0].display.D,'20200229');
const attemptedOverrides = [];
for(const evaluationDate of [null,'2022-12-01']) {
  const result = await session.handle({id:'override',kind:'query',goal:'derive(guideline_evaluation_date(20230101),4,[guideline_evaluation_date(20230101)],_,proved)',budget,context:{evaluationDate}},image);
  assert.equal(result.kind,'failure');
  attemptedOverrides.push({evaluationDate,result});
}
const output = {invalid,leap:compact(leap),attemptedOverrides};
writeFileSync(new URL('./context-api.json',import.meta.url),JSON.stringify(output,null,2)+'\n');
console.log('context-api',JSON.stringify(output));
