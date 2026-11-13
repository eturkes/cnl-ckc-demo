import { writeFileSync } from 'node:fs';
import { EngineSession } from './baseline-session.mjs';
import { image, contract, catalog, budget, proofBudget, loadImage, compact } from './common.mjs';
const session = new EngineSession({ loadImage, expected: contract });
await session.boot(image);
const proofs = [];
for (const [question, document] of [['starting-opioid-therapy', 'cdc2022-opioid-rec03']]) {
  const input = { constrainedGoal: `clinical_advice('${question}',_,clinical_answer('${document}',_,_))` };
  const proof = await session.prove(input, proofBudget);
  if (proof.kind !== 'proof') throw new Error(question + ':' + JSON.stringify(proof));
  proofs.push({ question, input, proof });
}
writeFileSync(new URL('./baseline-proofs.json', import.meta.url), JSON.stringify(proofs) + '\n');
const seen = [];
let second;
const first = session.handle({ id: 'A', kind: 'query', goal: 'between(1,3,N),once(guideline_schema_version(1)).', budget }, image, r => {
  if (r.kind === 'partial') {
    seen.push(r.solution.display.N);
    if (!second) second = session.handle({ id: 'B', kind: 'query', goal: 'findall(D,guideline_document(D,_,_,_),Ds),length(Ds,Count).', budget }, image);
  }
});
const a = await first;
const b = await second;
const concurrency = { first: compact(a), second: compact(b), streamed: seen };
writeFileSync(new URL('./baseline-concurrency.json', import.meta.url), JSON.stringify(concurrency, null, 2) + '\n');
console.log('baseline', JSON.stringify({ proofs: proofs.length, concurrency }));
