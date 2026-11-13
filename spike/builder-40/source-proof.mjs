import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { EngineSession } from './session.mjs';
import { decodeOnce } from '../../src/engine/terms.ts';
import { goalFor } from '../../prototype/scope-guards/app/logic.ts';
import { image, contract, budget, proofBudget, loadImage, once } from './common.mjs';
let engine;
let miRuns = 0;
const session = new EngineSession({expected:contract,loadImage:async bytes => {
  engine = await loadImage(bytes);
  const query = engine.prolog.query.bind(engine.prolog);
  engine.prolog.query = (goal,bindings) => { if(goal.includes('once(((mi(')) miRuns++; return query(goal,bindings); };
  return engine;
}});
await session.boot(image);
function visit(term) {
  if(term.kind === 'list') return term.items.flatMap(visit);
  if(term.kind === 'compound') return [term,...term.args.flatMap(visit)];
  return [];
}
const sourceProofs = [];
for(const sentence of [1,2,3]) {
  const raw = once(engine,`once((clause(guideline_operator(actual,C,should),Body),C='$guideline_id'(context,'cdc2022-opioid-rec12-imp08',${sentence},_,_)))`);
  const row = decodeOnce(raw).bindings;
  // Existing prototype helper with an EMPTY date adds no date assumption; trusted API supplies it.
  const goal = goalFor(row.C,row.Body,'');
  const result = await session.solve(goal,budget,'source-proof',undefined,false,{evaluationDate:'2022-12-01'});
  assert.equal(result.kind,'solutions');
  assert.equal(result.solutions.length,1);
  const terms = visit(result.solutions[0].bindings.Proof);
  const leaves = terms.filter(t => t.functor === 'context');
  assert.equal(leaves.length,1);
  assert.deepEqual(leaves[0],{kind:'compound',functor:'context',args:[{kind:'compound',functor:'evaluation_date',args:[{kind:'integer',value:20221201}]}]});
  const sourceNodes = terms.filter(t => t.functor === 'node');
  assert.ok(sourceNodes.length);
  sourceProofs.push({sentence,contextLeaves:leaves.length,sourceNodes:sourceNodes.length,contextLeaf:leaves[0]});
}
const cache = [];
for(const date of ['2022-12-01','2023-01-01','2023-01-01',null]) {
  const before = miRuns;
  const result = await session.prove({constrainedGoal:'guideline_evaluation_date(D)'},proofBudget,'cache-probe',{evaluationDate:date});
  if(date === null) assert.equal(result.kind,'failure');
  else { assert.equal(result.kind,'proof'); assert.equal(result.steps[0].goal,`evaluation_date(${date.replaceAll('-','')})`); }
  cache.push({date,result,miRuns:miRuns-before});
}
assert.deepEqual(cache.map(r=>r.miRuns),[1,1,0,1]);
const output = {sourceProofs,cache};
writeFileSync(new URL('./source-proof.json',import.meta.url),JSON.stringify(output,null,2)+'\n');
console.log('source-proof',JSON.stringify(output));
