import assert from 'node:assert/strict';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {EngineSession as BaselineSession} from './baseline-session.mjs';
import {EngineSession} from './session.mjs';
import {image,contract,budget,loadImage,once,save} from './revised-support.mjs';
const goal="clinical_advice('starting-opioid-therapy',Source,Answer)";
async function arm(wrapped){let engine;const Session=wrapped?EngineSession:BaselineSession;const session=new Session({expected:contract,loadImage:async bytes=>(engine=await loadImage(bytes))});await session.boot(image);return{engine,session};}
async function measure(a){const before=once(a.engine,'statistics(inferences,I)').I;const t=performance.now();const r=await a.session.solve(goal,budget);const ms=performance.now()-t;const after=once(a.engine,'statistics(inferences,I)').I;assert.equal(r.kind,'solutions');const values=r.solutions.map(s=>JSON.stringify(s.display)).sort();return{ms,inferences:after-before,solutions:values.length,multiset:createHash('sha256').update(values.join('\n')).digest('hex')};}
async function pair(order,arms){const measured={};for(const name of order)measured[name]=await measure(arms[name]);assert.equal(measured.baseline.multiset,measured.wrapped.multiset);assert.equal(measured.baseline.solutions,measured.wrapped.solutions);const b=measured.baseline,w=measured.wrapped;return{order,...measured,delta:{inferences:w.inferences-b.inferences,inferencesPercent:100*(w.inferences/b.inferences-1),ms:w.ms-b.ms,msPercent:100*(w.ms/b.ms-1)}};}
const host={hostname:os.hostname(),cpu:os.cpus()[0].model,cores:os.cpus().length,loadBefore:os.loadavg(),node:process.version,imageSha256:createHash('sha256').update(image).digest('hex')};
const cold=[];for(const order of [['baseline','wrapped'],['wrapped','baseline']])cold.push(await pair(order,{baseline:await arm(false),wrapped:await arm(true)}));
const arms={baseline:await arm(false),wrapped:await arm(true)};await measure(arms.baseline);await measure(arms.wrapped);
const warm=[];for(let i=0;i<12;i++)warm.push(await pair(i%2===0?['baseline','wrapped']:['wrapped','baseline'],arms));
const spread=values=>{const v=[...values].sort((a,b)=>a-b);return{min:v[0],median:(v[5]+v[6])/2,max:v.at(-1)};};
const summary=Object.fromEntries(['inferences','inferencesPercent','ms','msPercent'].map(k=>[k,spread(warm.map(r=>r.delta[k]))]));
save('K6',{pass:true,descriptiveOnly:true,host:{...host,loadAfter:os.loadavg()},goal,budget,method:'same saved-image bytes; same goal and budgets; solve clears proof cache every call; cold first-call pairs AB and BA; 12 warmed pairs with balanced order; equality of complete displayed-solution multisets',cold,warm,summary});
