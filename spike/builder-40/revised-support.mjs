import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { EngineSession } from './session.mjs';
import { decodeOnce } from '../../src/engine/terms.ts';
import { image, contract, budget, loadImage, once } from './common.mjs';
export { image, contract, budget, loadImage, once };
export const contexts=[null,'2022-12-01','2022-12-29','2023-01-01'];
export const ctx=evaluationDate=>({evaluationDate});
export const term=date=>date===null?'none':`date(${date.replaceAll('-','')})`;
export const key="'$clinical_run_context'";
export const decoded=(engine,goal)=>{const r=decodeOnce(once(engine,goal));assert.equal(r.kind,'bindings');return r.bindings;};
export const raw=engine=>decoded(engine,`(nb_current(${key},V)->term_string(V,S,[quoted(true),ignore_ops(true)]);S="absent")`).S.value;
export const rows=r=>{if(r.kind==='failure')return[];assert.equal(r.kind,'solutions',JSON.stringify(r));return r.solutions;};
export const flatten=steps=>steps.flatMap(s=>s.kind==='clause'?[s,...flatten(s.children)]:[s]);
export async function make(bytes=image){
 let engine;let queries=0,mi=0,cache=0;
 const OriginalMap=globalThis.Map;
 class TrackedMap extends OriginalMap { clear(){cache++;return super.clear();} get(k){cache++;return super.get(k);} set(k,v){cache++;return super.set(k,v);} }
 globalThis.Map=TrackedMap;
 let session;
 try {session=new EngineSession({expected:contract,loadImage:async data=>{
   engine=await loadImage(data);const query=engine.prolog.query.bind(engine.prolog);
   engine.prolog.query=(goal,bindings)=>{queries++;if(goal.includes('once(((mi('))mi++;return query(goal,bindings);};return engine;
 }});}finally{globalThis.Map=OriginalMap;}
 await session.boot(bytes);
 return {session,engine,counts:()=>({queries,mi,cache}),query:(goal,date=null,extra={},listener)=>session.handle({id:'probe',kind:'query',goal,budget,context:ctx(date),...extra},bytes,listener)};
}
export const save=(id,value)=>{writeFileSync(new URL(`./revised-${id}.json`,import.meta.url),JSON.stringify(value,null,2)+'\n');console.log(id,JSON.stringify(value));};
