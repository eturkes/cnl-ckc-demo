import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import os from 'node:os';
import {EngineSession as BaselineSession} from './baseline-session.mjs';
import {PROOF_SOURCE} from '../../tools/kb/proof.mjs';
import {PROOF_SOURCE as oldProof} from './pre-spike-proof.mjs';
import {payloadSource} from '../../tools/kb/paths.mjs';
import {verifyBag} from '../../tools/kb/bag.mjs';
import {buildImage} from '../../tools/kb/produce.mjs';
import {make,ctx,flatten,loadImage,contract,budget,save} from './revised-support.mjs';
import {proofBudget} from './common.mjs';
const p=await make();
const a=JSON.parse(readFileSync(new URL('./baseline-all-proofs.json',import.meta.url))).find(x=>x.document==='cdc2022-opioid-rec05').proof;
const b=JSON.parse(readFileSync(new URL('./current-all-proofs.json',import.meta.url))).find(x=>x.document==='cdc2022-opioid-rec05').proof;
assert.equal(a.kind,'proof');assert.equal(b.kind,'proof');
function diff(a,b,path='$'){if(JSON.stringify(a)===JSON.stringify(b))return[];if(typeof a==='string'&&typeof b==='string')return[{path,a,b}];assert.equal(typeof a,typeof b,path);if(a===null||b===null||typeof a!=='object'){assert.deepEqual(a,b,path);return[];}assert.deepEqual(Object.keys(a),Object.keys(b),path);return Object.keys(a).flatMap(k=>diff(a[k],b[k],path+'.'+k));}
const differences=diff(a,b);
assert.ok(differences.length);
for(const d of differences){assert.ok(d.path.endsWith('.goal'),d.path);const parent=d.path.split('.').slice(1,-1).reduce((node,k)=>node[k],a);assert.equal(parent.kind,'negation');const r=p.engine.prolog.query('term_string(A,S1),term_string(B,S2),(A=@=B->Same=yes;Same=no)',{S1:d.a,S2:d.b}).once();assert.equal(r.Same,'yes',d.path);d.nativeVariant=true;}
const oldTerms='['+differences.map(d=>d.a).join(',')+']';const newTerms='['+differences.map(d=>d.b).join(',')+']';
const combined=p.engine.prolog.query('term_string(A,S1),term_string(B,S2),(A=@=B->Same=yes;Same=no)',{S1:oldTerms,S2:newTerms}).once();assert.equal(combined.Same,'yes');
const lines=proof=>[...new Set(flatten(proof.steps).filter(s=>s.kind==='clause').map(s=>s.line))].sort((a,b)=>a-b);
assert.deepEqual(lines(a),lines(b));
const input={constrainedGoal:"clinical_advice('continuing-or-tapering-opioids',_,clinical_answer('cdc2022-opioid-rec05',_,_))"};
const dated=await p.session.prove(input,proofBudget,'dated',ctx('2022-12-01'));assert.equal(dated.kind,'proof');const records=flatten(dated.steps).filter(s=>s.kind==='context');assert.deepEqual(records,[{kind:'context',goal:'evaluation_date(20221201)'}]);assert.deepEqual(lines(a),lines(dated));
const archive=readdirSync(new URL('../../kb/',import.meta.url)).find(n=>n.endsWith('.tar.gz'));const files=verifyBag(readFileSync(new URL('../../kb/'+archive,import.meta.url))).files;
const oldImage=(await buildImage(payloadSource(files).source.replace(PROOF_SOURCE,oldProof))).image;
const original=new BaselineSession({expected:contract,loadImage});await original.boot(oldImage);
const first=await original.prove(input,proofBudget);assert.equal(first.kind,'proof');
assert.equal((await original.solve('true',budget)).kind,'solutions');
const second=await original.prove(input,proofBudget);assert.equal(second.kind,'proof');
const selfDiff=diff(first,second);assert.ok(selfDiff.length,'baseline did not drift in this history');assert.ok(selfDiff.every(d=>d.path.endsWith('.goal')));
for(const d of selfDiff){const parent=d.path.split('.').slice(1,-1).reduce((node,k)=>node[k],first);assert.equal(parent.kind,'negation');const r=p.engine.prolog.query('term_string(A,S1),term_string(B,S2),(A=@=B->Same=yes;Same=no)',{S1:d.a,S2:d.b}).once();assert.equal(r.Same,'yes');d.nativeVariant=true;}
save('K4-diagnostic',{host:{hostname:os.hostname(),load:os.loadavg()},literalK4Pass:false,changedFields:differences.length,everyChangedField:'negation.goal',nativeIndividualVariant:true,nativeCombinedVariant:true,sourceLineSetUnchanged:true,datedRecord:records[0],datedSourceLinesUnchanged:true,baselineSelfByteStable:false,baselineSelfChangedFields:selfDiff.length,baselineSelfNativeVariant:true,firstDifference:differences[0],firstBaselineSelfDifference:selfDiff[0]});
