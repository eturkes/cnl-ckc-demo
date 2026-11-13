import assert from 'node:assert/strict';
import os from 'node:os';
const host={hostname:os.hostname(),cpu:os.cpus()[0].model,cores:os.cpus().length,loadBefore:os.loadavg(),node:process.version};
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {EngineSession as BaselineSession} from './baseline-session.mjs';
import {PROOF_SOURCE} from '../../tools/kb/proof.mjs';
import {payloadSource} from '../../tools/kb/paths.mjs';
import {verifyBag} from '../../tools/kb/bag.mjs';
import {buildImage} from '../../tools/kb/produce.mjs';
import {make,ctx,decoded,flatten,save,loadImage,contract} from './revised-support.mjs';
import {catalog,proofBudget} from './common.mjs';
import {PROOF_SOURCE as oldProof} from './pre-spike-proof.mjs';
const p=await make();
const direct=[];
for(const goal of ['guideline_evaluation_date(D)','(guideline_evaluation_date(D),guideline_evaluation_date(D))']){
 const proof=await p.session.prove({constrainedGoal:goal},proofBudget,'dated',ctx('2022-12-01'));
 assert.equal(proof.kind,'proof');assert.deepEqual(proof.steps,[{kind:'context',goal:'evaluation_date(20221201)'}]);direct.push({goal,proof});
}
const cache=[];for(const date of ['2022-12-01','2022-12-29','2023-01-01','2023-01-01']){
 const before=p.counts().mi;const result=await p.session.prove({constrainedGoal:'guideline_evaluation_date(When)'},proofBudget,'cache',ctx(date));assert.equal(result.kind,'proof');assert.deepEqual(result.steps,[{kind:'context',goal:`evaluation_date(${date.replaceAll('-','')})`}]);cache.push({date,miRuns:p.counts().mi-before});
}assert.deepEqual(cache.map(r=>r.miRuns),[1,1,1,0]);
const archive=readdirSync(new URL('../../kb/',import.meta.url)).find(n=>n.endsWith('.tar.gz'));
const files=verifyBag(readFileSync(new URL('../../kb/'+archive,import.meta.url))).files;
const source=payloadSource(files).source;
assert.equal(source.split(PROOF_SOURCE).length,2);
const oldImage=(await buildImage(source.replace(PROOF_SOURCE,oldProof))).image;
const baseline=new BaselineSession({expected:contract,loadImage});await baseline.boot(oldImage);
const comparable=await make(); // Same undated proof-request history as the original; other probes use p.
const cases=[];const baselineProofs=[],currentProofs=[];
for(const entry of catalog){
 const docs=decoded(p.engine,`findall(Doc,clinical_source('${entry.id}',Doc,_),Docs)`).Docs.items.map(t=>t.value);assert.ok(docs.length);
 for(const document of docs){
  const input={constrainedGoal:`clinical_advice('${entry.id}',_,clinical_answer('${document}',_,_))`};
  const old=await baseline.prove(input,proofBudget);const current=await comparable.session.prove(input,proofBudget);
  baselineProofs.push({question:entry.id,document,proof:old});currentProofs.push({question:entry.id,document,proof:current});
  const equal=old.kind==='proof'&&current.kind==='proof'&&JSON.stringify(old)===JSON.stringify(current);
  const item={question:entry.id,document,oldKind:old.kind,currentKind:current.kind,...(old.limit?{oldLimit:old.limit}:{}),...(current.limit?{currentLimit:current.limit}:{}),equal};
  if(current.kind==='proof')item.steps=flatten(current.steps).length;
  cases.push(item);console.log('catalog-proof',JSON.stringify(item));
 }
}
assert.equal(cases.length,12);
for(let i=0;i<cases.length;i++){
 const item=cases[i],current=currentProofs[i].proof;
 const input={constrainedGoal:`clinical_advice('${item.question}',_,clinical_answer('${item.document}',_,_))`};
 const dated=await p.session.prove(input,proofBudget,'dated-source',ctx('2022-12-01'));item.datedKind=dated.kind;
 if(dated.kind==='proof'&&current.kind==='proof'){
  const records=flatten(dated.steps).filter(s=>s.kind==='context');
  item.datedSingleRecord=JSON.stringify(records)===JSON.stringify([{kind:'context',goal:'evaluation_date(20221201)'}])&&records.every(r=>!('line'in r));
  const lines=steps=>[...new Set(flatten(steps).filter(s=>s.kind==='clause').map(s=>s.line))].sort((a,b)=>a-b);
  item.sourceLinesUnchanged=JSON.stringify(lines(dated.steps))===JSON.stringify(lines(current.steps));item.datedRecord=records[0];
 }else{item.datedSingleRecord=false;item.sourceLinesUnchanged=false;item.datedLimit=dated.limit;}
}
const a=JSON.stringify(baselineProofs)+'\n',b=JSON.stringify(currentProofs)+'\n';
writeFileSync(new URL('./baseline-all-proofs.json',import.meta.url),a);writeFileSync(new URL('./current-all-proofs.json',import.meta.url),b);
const result={pass:cases.every(r=>r.equal&&r.datedSingleRecord&&r.sourceLinesUnchanged),host:{...host,loadAfter:os.loadavg()},baseline:'3f5b707 proof source + bundled original session, genuine freshly built pre-spike image',direct,cache,cases,baselineSha256:createHash('sha256').update(a).digest('hex'),currentSha256:createHash('sha256').update(b).digest('hex')};save('K4',result);assert.ok(result.pass,'catalog proof byte preservation failed; see revised-K4.json');
