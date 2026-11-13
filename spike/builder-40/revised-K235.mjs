import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import {make,ctx,raw,once,decoded,rows,save,budget,key,image} from './revised-support.mjs';
import {compact} from './common.mjs';
const p=await make();
let deep='true';for(let i=0;i<200;i++)deep=`call(${deep})`;
const modes=[
 ['failure','fail',{},'failure'],['exhaustion','between(1,3,N)',{},'solutions'],
 ['answer-cap','between(1,3,N)',{answerCap:1},'limit','answer-cap'],
 ['error','(N=1;throw(context_probe))',{},'error','prolog'],
 ['cancel','between(1,3,N)',{},'cancelled',undefined,()=>p.session.requestCancel('probe')],
 ['inference','repeat,fail',{inferences:1000},'limit','inference'],
 ['depth',deep,{depth:64},'limit','depth'],
 ['stack','length(_,20000000)',{stackBytes:8388608,depth:10000000,inferences:1000000000},'limit','stack'],
 ['soft-deadline','between(1,100000,N)',{wallClockMs:5},'limit','wall-clock',()=>{const stop=performance.now()+10;while(performance.now()<stop){}}],
];
const terminals=[];
for(const prior of ['absent','none','date(20200101)'])for(const[mode,body,limits,kind,reason,onPartial]of modes){
 once(p.engine,prior==='absent'?`(nb_current(${key},_)->nb_delete(${key});true)`:`nb_setval(${key},${prior})`);
 once(p.engine,"nb_setval('$spike_saw_date',no)");
 const outcome=await p.query(`guideline_evaluation_date(20221201),nb_setval('$spike_saw_date',yes),(${body})`,'2022-12-01',{budget:{...budget,...limits}},r=>{if(r.kind==='partial')onPartial?.();});
 const after=raw(p.engine); // FIRST engine operation after the terminal, before another wrapper.
 assert.equal(after,prior,mode);assert.equal(outcome.kind,kind,mode+':'+JSON.stringify(compact(outcome)));if(reason)assert.equal(outcome.limit??outcome.error?.code,reason,mode);
 assert.equal(once(p.engine,"nb_getval('$spike_saw_date',V)").V,'yes',mode+':date was not read before the trip');
 const positive=rows(await p.query('once(guideline_schema_version(V)),findall(D,guideline_evaluation_date(D),Ds)'));
 assert.equal(positive[0].display.V,String(1));assert.equal(positive[0].display.Ds,'[]');
 terminals.push({mode,prior,rawFirst:after,dateRead:true,outcome:compact(outcome),undated:positive[0].display});
}
save('K2-surviving',{pass:true,cases:terminals});
once(p.engine,`nb_setval(${key},none)`);
const stream=[];const refusals=[];const pending=[];const caller=ctx('2022-12-01');
const a=await p.session.handle({id:'A',kind:'query',goal:'between(1,3,N),guideline_evaluation_date(D)',budget,context:caller},image,r=>{
 if(r.kind!=='partial')return;stream.push(r.solution.display);
 if(stream.length===1){
  caller.evaluationDate='2023-01-01';
  for(const body of [{kind:'query',goal:'guideline_evaluation_date(D)',readonly:true},{kind:'proof',input:{constrainedGoal:'guideline_evaluation_date(D)'}}]){
   const before=p.counts();const promise=p.session.handle({id:'B-'+body.kind,...body,budget,context:ctx('2022-12-29')},image);const after=p.counts();assert.deepEqual(after,before,'B touched Prolog/cache before refusal');
   pending.push(promise.then(result=>{assert.equal(result.kind,'error');assert.equal(result.error.code,'busy');assert.match(result.error.message,/B-.*A/);refusals.push({kind:body.kind,result,before,after});}));
  }
  assert.equal(raw(p.engine),'date(20221201)');
 }
});
await Promise.all(pending);assert.equal(a.kind,'solutions');assert.deepEqual(stream.map(s=>s.N),['1','2','3']);assert.ok(stream.every(s=>s.D==='20221201'));
const bQuery=await p.query('guideline_evaluation_date(D)','2022-12-29',{id:'B-query-after',readonly:true});assert.equal(rows(bQuery)[0].display.D,'20221229');
const bProof=await p.session.handle({id:'B-proof-after',kind:'proof',input:{constrainedGoal:'guideline_evaluation_date(D)'},budget,context:ctx('2022-12-29')},image);assert.equal(bProof.kind,'proof');assert.deepEqual(bProof.steps,[{kind:'context',goal:'evaluation_date(20221229)'}]);
save('K3',{pass:true,stream,terminal:compact(a),refusals,afterClose:{query:compact(bQuery),proof:bProof},rawAfter:raw(p.engine)});
const forbidden=['clinical_run(date(20221201),guideline_evaluation_date(D))','clinical_run_enter(date(20221201),P)','clinical_run_leave(absent)',"nb_setval('$clinical_run_context',date(20221201))","nb_linkval('$clinical_run_context',date(20221201))","b_setval('$clinical_run_context',date(20221201))","nb_getval('$clinical_run_context',V)","b_getval('$clinical_run_context',V)","nb_current('$clinical_run_context',V)","nb_delete('$clinical_run_context')"];
const refused=[];for(const goal of forbidden){const result=await p.query(`once(guideline_schema_version(_)),${goal}`,'2022-12-01',{readonly:true});assert.equal(result.kind,'error');assert.equal(result.error.code,'guard');refused.push({goal,result});}
const positive=await p.query('once(guideline_schema_version(V)),guideline_evaluation_date(D)','2022-12-01',{readonly:true});assert.equal(rows(positive)[0].display.D,'20221201');assert.equal(rows(positive)[0].display.V,'1');
save('K5',{pass:true,refused,positive:compact(positive)});
