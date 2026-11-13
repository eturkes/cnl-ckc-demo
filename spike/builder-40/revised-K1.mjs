import assert from 'node:assert/strict';
import { readFileSync,readdirSync } from 'node:fs';
import { render } from '../../prototype/scope-guards/app/logic.ts';
import { verifyBag } from '../../tools/kb/bag.mjs';
import { payloadSource } from '../../tools/kb/paths.mjs';
import { buildImage } from '../../tools/kb/produce.mjs';
import {make,contexts,ctx,decoded,rows,save,budget} from './revised-support.mjs';
const primary=await make();
const dates=[];
for(const date of contexts){
 const native=rows(await primary.query('guideline_evaluation_date(D)',date)).map(s=>s.display.D);
 const interpreted=rows(await primary.query('derive(guideline_evaluation_date(D),4,[],_,proved)',date)).map(s=>s.display.D);
 const expected=date===null?[]:[date.replaceAll('-','')];assert.deepEqual(native,expected);assert.deepEqual(interpreted,expected);dates.push({date,native,interpreted});
}
const archive=readdirSync(new URL('../../kb/',import.meta.url)).find(n=>n.endsWith('.tar.gz'));
const files=verifyBag(readFileSync(new URL('../../kb/'+archive,import.meta.url))).files;
const doc='cdc2022-opioid-rec12-imp08';
const pl=[...files].find(([p])=>p.endsWith('/'+doc+'.pl'))[1];
const independent=Buffer.from(pl).toString().split('\n').filter(l=>l.startsWith('guideline_operator(actual,')&&l.includes(',should) :-')).map(l=>Number(/'cdc2022-opioid-rec12-imp08',(\d+),/.exec(l)[1]));
assert.deepEqual(independent,[1,2,3]);
const nativeHeads=decoded(primary.engine,`findall(S,(clause(guideline_operator(actual,C,should),_),C='$guideline_id'(context,'${doc}',S,_,_)),Ss)`).Ss.items.map(t=>t.value);
assert.deepEqual(nativeHeads,independent);
function conjunctions(t){if(t.kind==='compound'&&t.functor===':')return conjunctions(t.args[1]);if(t.kind==='compound'&&t.functor===',')return t.args.flatMap(conjunctions);return[t];}
const source=payloadSource(files).source;
const cases=[];
for(const sentence of independent){
 const r=decoded(primary.engine,`once((clause(guideline_operator(actual,C,should),Body),C='$guideline_id'(context,'${doc}',${sentence},_,_)))`);
 const head=`guideline_operator(actual,${render(r.C,true)},should)`;
 const literals=[];
 for(const p of conjunctions(r.Body)){if(p.functor==='guideline_evaluation_date')break;if(p.functor==='\\+')continue;assert.ok(p.functor.startsWith('guideline_'));assert.notEqual(p.functor,'guideline_satisfies');literals.push(p);}
 const necessary=literals.findIndex(p=>p.functor==='guideline_entity'&&p.args[2]?.value==='clinician');assert.ok(necessary>=0);
 const full=literals.map(p=>render(p,true));
 const variants=[['full',full],['missing-premise',full.filter((_,i)=>i!==necessary)],['matching-exclusion',[...full,"guideline_exclusion('cdc-2022-opioid')"]]];
 for(const[variant,premises]of variants){
  const nativeImage=(await buildImage(source+'\n% native-oracle:single-sentence-static-premises\n'+premises.map(p=>p+'.').join('\n')+'\n')).image;
  const oracle=await make(nativeImage);
  for(const date of contexts){
   const native=await oracle.session.solve(head,budget,'native',undefined,false,ctx(date));
   assert.ok(['solutions','failure'].includes(native.kind),JSON.stringify(native));
   const interpreted=rows(await primary.query(`findall(State,derive(${head},4,[${premises.join(',')}],_,State),States)`,date));
   const states=interpreted[0].bindings.States.items.map(t=>t.value);assert.ok(states.every(s=>s==='proved'),'interpreter limit is not false: '+states);
   const yes=native.kind==='solutions';const expected=variant==='full'&&date==='2022-12-01';assert.equal(yes,expected);assert.equal(states.length>0,expected);
   cases.push({sentence,variant,date,premises:premises.length,native:yes,interpreterStates:states});
  }
 }
}
save('K1',{pass:true,dates,independentHeads:independent,nativeHeads,cases});
