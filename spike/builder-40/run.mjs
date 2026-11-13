import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
import { EngineSession } from './session.mjs';
import { decodeOnce } from '../../src/engine/terms.ts';
import { render } from '../../prototype/scope-guards/app/logic.ts';
import { verifyBag } from '../../tools/kb/bag.mjs';
import { payloadSource } from '../../tools/kb/paths.mjs';
import { buildImage } from '../../tools/kb/produce.mjs';
import { image, contract, catalog, budget, proofBudget, loadImage, once, compact } from './common.mjs';

const result = {};
const record = (id, value) => {
  result[id] = value;
  writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(result, null, 2) + '\n');
  console.log(id, JSON.stringify(value));
};
let engine;
const session = new EngineSession({ expected: contract, loadImage: async bytes => (engine = await loadImage(bytes)) });
await session.boot(image);
const contexts = [null, '2022-12-01', '2022-12-29', '2023-01-01'];
const key = "'$clinical_run_context'";
const context = evaluationDate => ({ evaluationDate });
const request = async (goal, date = null, extra = {}, listener) => session.handle({ id: 'probe', kind: 'query', goal, budget, context: context(date), ...extra }, image, listener);
const displays = r => r.kind === 'solutions' ? r.solutions.map(s => s.display) : r.kind === 'failure' ? [] : (() => { throw new Error(JSON.stringify(compact(r))); })();
const text = (e, goal) => {
  const row = decodeOnce(once(e, goal));
  assert.equal(row.kind, 'bindings');
  return row.bindings;
};
const rawContext = () => {
  const r = text(engine, `(nb_current(${key},V)->term_string(V,S,[quoted(true),ignore_ops(true)]);S="absent")`);
  return r.S.value;
};
const flatten = nodes => nodes.flatMap(n => n.kind === 'clause' ? [n, ...flatten(n.children)] : [n]);

// K1: native date versus the dedicated derive arm in the actual saved image.
const dates = [];
for (const date of contexts) {
  const native = displays(await request('guideline_evaluation_date(D).', date)).map(r => r.D);
  const interpreted = displays(await request('derive(guideline_evaluation_date(D),4,[],_,proved).', date)).map(r => r.D);
  assert.deepEqual(interpreted, native);
  assert.deepEqual(native, date === null ? [] : [date.replaceAll('-', '')]);
  dates.push({ date, native, interpreted });
}
const doc = 'cdc2022-opioid-rec12-imp08';
const archive = readdirSync(new URL('../../kb/', import.meta.url)).find(n => n.endsWith('.tar.gz'));
const files = verifyBag(readFileSync(new URL('../../kb/' + archive, import.meta.url))).files;
const source = payloadSource(files).source;
const terms = [];
function conjuncts(t) {
  if (t.kind === 'compound' && t.functor === ':') return conjuncts(t.args[1]);
  if (t.kind === 'compound' && t.functor === ',') return t.args.flatMap(conjuncts);
  return [t];
}
for (const sentence of [1, 2, 3]) {
  const row = text(engine, `once((clause(guideline_operator(actual,C,should),Body),C='$guideline_id'(context,'${doc}',${sentence},_,_)))`);
  const head = `guideline_operator(actual,${render(row.C, true)},should)`;
  const premises = [];
  for (const literal of conjuncts(row.Body)) {
    assert.equal(literal.kind, 'compound');
    if (literal.functor === 'guideline_evaluation_date') break;
    if (literal.functor === '\\+') continue;
    assert.ok(literal.functor.startsWith('guideline_'));
    assert.notEqual(literal.functor, 'guideline_satisfies');
    premises.push(render(literal, true));
  }
  assert.ok(premises.length);
  // Separate oracle image per sentence: static facts are exactly that sentence's own premises.
  const oracleSource = source + '\n% native-oracle:single-sentence-premises\n' + premises.map(p => p + '.').join('\n') + '\n';
  const oracleImage = (await buildImage(oracleSource)).image;
  const oracle = await loadImage(oracleImage);
  for (const date of contexts) {
    const ctx = date === null ? 'none' : `date(${date.replaceAll('-', '')})`;
    const native = once(oracle, `clinical_run(${ctx},(${head}->R=yes;R=no))`).R;
    const interpreted = displays(await request(`(derive(${head},4,[${premises.join(',')}],_,proved)->R=yes;R=no).`, date))[0].R;
    const expected = date === '2022-12-01' ? 'yes' : 'no';
    assert.equal(native, expected);
    assert.equal(interpreted, expected);
    terms.push({ sentence, date, premises: premises.length, native, interpreted });
  }
}
record('K1', { pass: true, dates, deontic: terms, oracle: 'separate saved image per sentence; static antecedent facts; no runtime assertion' });

// K2: inspect the bare context FIRST, then let the next undated wrapper run.
const terminals = [];
const modes = [
  ['exhausted', 'between(1,3,N),guideline_evaluation_date(D).', {}, undefined],
  ['closed-early', 'between(1,3,N),guideline_evaluation_date(D).', { answerCap: 1 }, undefined],
  ['error', '(N=1;throw(context_probe)).', {}, undefined],
  ['failure', 'fail.', {}, undefined],
  ['cancel', 'between(1,3,N),guideline_evaluation_date(D).', {}, () => session.requestCancel('probe')],
  ['inference-limit', 'repeat,fail.', { inferences: 1000 }, undefined],
  ['deadline-soft', 'between(1,100000,N),guideline_evaluation_date(D).', { wallClockMs: 5 }, () => { const end = performance.now() + 10; while (performance.now() < end) {} }],
];
for (const prior of ['absent', 'none', 'date(20200101)']) {
  for (const [mode, goal, limits, onPartial] of modes) {
    once(engine, prior === 'absent' ? `(nb_current(${key},_)->nb_delete(${key});true)` : `nb_setval(${key},${prior})`);
    assert.equal(rawContext(), prior);
    const outcome = await request(goal, '2022-12-01', { budget: { ...budget, ...limits } }, r => { if (r.kind === 'partial') onPartial?.(); });
    const expected = { exhausted: ['solutions'], 'closed-early': ['limit', 'answer-cap'], error: ['error', 'prolog'], failure: ['failure'], cancel: ['cancelled'], 'inference-limit': ['limit', 'inference'], 'deadline-soft': ['limit', 'wall-clock'] }[mode];
    assert.equal(outcome.kind, expected[0], mode);
    if (expected[1]) assert.equal(outcome.limit ?? outcome.error?.code, expected[1], mode);
    const raw = rawContext();
    assert.equal(raw, prior, mode + ': raw before later wrapper');
    const next = displays(await request('findall(D,guideline_evaluation_date(D),Ds).'));
    assert.equal(next[0].Ds, '[]');
    terminals.push({ mode, prior, raw, nextUndated: next[0].Ds, outcome: compact(outcome) });
  }
}
once(engine, `(nb_current(${key},_)->nb_delete(${key});true)`);
record('K2', { observablePass: true, terminals, hardKill: 'pending separate worker probe; terminated runtime raw state not observable' });

// K3: refusal occurs before B parses or opens a native query; A keeps its captured date.
let second;
const mutable = context('2022-12-01');
const streamed = [];
const first = await session.handle({ id: 'A', kind: 'query', goal: 'between(1,3,N),guideline_evaluation_date(D).', budget, context: mutable }, image, r => {
  if (r.kind !== 'partial') return;
  streamed.push(r.solution.display);
  if (!second) {
    mutable.evaluationDate = '2023-01-01';
    second = session.handle({ id: 'B', kind: 'query', goal: 'guideline_evaluation_date(D).', budget, context: context('2022-12-29') }, image);
  }
});
const b = await second;
assert.equal(first.kind, 'solutions');
assert.equal(first.solutions.length, 3);
assert.ok(streamed.every(r => r.D === '20221201'));
assert.equal(b.kind, 'error');
assert.equal(b.error.code, 'busy');
assert.match(b.error.message, /B.*A/);
assert.equal(rawContext(), 'absent');
record('K3', { pass: true, shipped: JSON.parse(readFileSync(new URL('./baseline-concurrency.json', import.meta.url), 'utf8')), spike: { first: compact(first), second: compact(b), streamed, rawAfter: rawContext(), mutatedCallerDate: mutable.evaluationDate } });

// K4: one real dated context leaf, and unchanged undated proof bytes.
const dated = await session.handle({ id: 'dated-proof', kind: 'proof', input: { constrainedGoal: 'guideline_evaluation_date(20221201)' }, budget: proofBudget, context: context('2022-12-01') }, image);
assert.equal(dated.kind, 'proof');
assert.deepEqual(dated.steps, [{ kind: 'context', goal: 'evaluation_date(20221201)' }]);
assert.ok(flatten(dated.steps).every(step => !('line' in step)));
const original = JSON.parse(readFileSync(new URL('./baseline-proofs.json', import.meta.url), 'utf8'));
const current = [];
for (const old of original) {
  const proof = await session.prove(old.input, proofBudget);
  assert.deepEqual(proof, old.proof);
  current.push({ question: old.question, input: old.input, proof });
}
writeFileSync(new URL('./current-proof.json', import.meta.url), JSON.stringify(current) + '\n');
record('K4', { pass: true, dated, contextLeaves: 1, undatedByteEqual: JSON.stringify(current) === JSON.stringify(original), undatedProofs: current.length, undatedSteps: flatten(current[0].proof.steps).length });

// K5: model goals cannot reach the trusted wrapper or the global-variable API.
const forbidden = [
  'clinical_run(date(20221201),guideline_evaluation_date(D))',
  'clinical_run_enter(date(20221201),P)',
  'clinical_run_leave(absent)',
  "nb_setval('$clinical_run_context',date(20221201))",
  "nb_linkval('$clinical_run_context',date(20221201))",
  "b_setval('$clinical_run_context',date(20221201))",
  "nb_getval('$clinical_run_context',V)",
  "b_getval('$clinical_run_context',V)",
  "nb_current('$clinical_run_context',V)",
  "nb_delete('$clinical_run_context')",
];
const refusals = [];
for (const unsafe of forbidden) {
  const r = await request(`once(guideline_schema_version(_)),${unsafe}.`, '2022-12-01', { readonly: true });
  assert.equal(r.kind, 'error');
  assert.equal(r.error.code, 'guard');
  assert.match(r.error.message, /allowlist/);
  assert.equal(rawContext(), 'absent');
  refusals.push({ goal: unsafe, error: r.error });
}
const positive = await request('guideline_evaluation_date(D).', '2022-12-01', { readonly: true });
assert.equal(displays(positive)[0].D, '20221201');
record('K5', { pass: true, refusals, positive: compact(positive) });

// K6: alternating in-engine batches; wall clock includes one FFI boundary per batch, equally.
function measure(goal, repetitions) {
  const start = performance.now();
  const r = once(engine, `statistics(inferences,I0),\\+ (between(1,${repetitions},_),\\+ (${goal})),statistics(inferences,I1),Spent is I1-I0`);
  return { inferences: r.Spent / repetitions, ms: (performance.now() - start) / repetitions };
}
const median = xs => [...xs].sort((a,b) => a-b)[Math.floor(xs.length / 2)];
measure('true', 1000);
measure('clinical_run(date(20221201),true)', 1000);
const pairs = [];
for (let i=0; i<9; i++) {
  const wrappedFirst = i % 2 === 0;
  const values = wrappedFirst ? [measure('clinical_run(date(20221201),true)',10000), measure('true',10000)] : [measure('true',10000),measure('clinical_run(date(20221201),true)',10000)];
  pairs.push(wrappedFirst ? { wrapped: values[0], bare: values[1] } : { bare: values[0], wrapped: values[1] });
}
const answerGoal = `once(clinical_advice('${catalog[1].id}',_,_))`;
const answers = [];
for (let i=0; i<7; i++) answers.push({ bare: measure(answerGoal, 10), wrapped: measure(`clinical_run(date(20221201),(${answerGoal}))`, 10) });
record('K6', { pass: true, method: '9 alternating 10000-call true batches; 7 paired 10-call native catalog-answer batches; process performance.now; in-engine inference deltas', addedInferences: median(pairs.map(p => p.wrapped.inferences-p.bare.inferences)), addedMs: median(pairs.map(p => p.wrapped.ms-p.bare.ms)), catalog: catalog[1].id, catalogInferences: median(answers.map(p => p.bare.inferences)), catalogMs: median(answers.map(p => p.bare.ms)), catalogAddedInferences: median(answers.map(p => p.wrapped.inferences-p.bare.inferences)), catalogAddedMs: median(answers.map(p => p.wrapped.ms-p.bare.ms)), pairs, answers });
console.log('DONE observable predicates; hard-kill measured by hard-kill.mjs');
