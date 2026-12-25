// Prototype seam (PROTOTYPE, prepared questions): question set + bag + real Prolog runs → generated/catalog.json.
// Shortcut the page must say: the runs are RECORDED at build time; the shipped page runs its goals live.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseAdviceSentence } from '../../tools/kb/clinical.mjs';
import { presentClinicalAdvice } from '../../src/questions/advice.ts';
import { derivations } from './derivations.mjs';
import { EXAMPLE, loadBag } from './run.mjs';
import { TOPICS } from './questions.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../..');
const GEN = join(ROOT, 'kb/generated');
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const { files, archive } = loadBag(ROOT);
const runs = await derivations();
const ran = new Map(runs.rows.map((r) => [r.document + ':' + r.n, r]));
const net = json(join(GEN, 'graph/clinical-network.json'));
const kinds = new Map(net.documents.map((d) => [d.id, d.kind]));
const cover = new Map(net.coverage.map((c) => [c.document + ':' + c.sentence, c]));
const examples = Map.groupBy(net.examples, (e) => e.sentence);
const events = Map.groupBy(net.occurrences, (o) => o.document + ':' + o.sentence);
const vocabulary = Buffer.from([...files].find(([n]) => n.endsWith('/vocabulary.tsv'))[1]).toString('utf8');
const qualifiers = new Set(vocabulary.split('\n').flatMap((l) => (l.startsWith('qualifier\t') ? [l.split('\t')[1]] : [])));

const atom = (value) => ({ kind: 'atom', value });
const string = (value) => ({ kind: 'string', value });
const list = (items) => ({ kind: 'list', items });
const f = (functor, ...args) => ({ kind: 'compound', functor, args });
/** The shipped renderer over the shipped parser, one sentence at a time. */
const present = (c, conditions) => {
  const rule = f('rule', list(conditions.map(string)), string(c.subject), atom(c.mode), list(c.actions.map((a) =>
    f('action', atom(a.polarity), atom(a.verb), string(a.object), list(a.modifiers.map((m) => f('modifier', atom(m.preposition), string(m.value)))), list(a.qualifiers.map(atom))))));
  const out = presentClinicalAdvice(f('clinical_answer', atom('d'), list([rule]), string('-')));
  if (!out?.structured) throw new Error('not presentable');
  return out.text;
};
const words = (t) => t.replace(/\b(?:a|an) ([A-Za-z0-9]+(?:-[A-Za-z0-9]+)+)\b/gu, '$1').replace(/-+/gu, ' ').replace(/\bevery clinician\b/giu, 'clinicians');
const upper = (t) => t.charAt(0).toUpperCase() + t.slice(1);

const statementOf = (doc, { number: n, text: ace }) => {
  const key = doc.id + ':' + n;
  const run = ran.get(key);
  const row = cover.get(key);
  const over = net.occurrences.find((o) => o.document === doc.id && o.sentence === n && o.superseded)?.superseded ?? null;
  const role = row.form === 'grade' ? 'grade' : /then it is false that a recommendation applies to the patient\.$/u.test(ace) ? 'exclusion' : examples.has(key) ? 'example' : 'statement';
  let text;
  let condition = null;
  let conclusion;
  let form = 'rendered';
  try {
    const c = parseAdviceSentence(ace, n, qualifiers);
    condition = c.condition === undefined ? null : words(c.condition);
    conclusion = present(c, []);
    text = present(c, c.condition === undefined ? [] : [c.condition]);
  } catch {
    // The shipped renderer has no reading for this form: the KB's own sentence, hyphens dropped, unrewritten.
    form = 'sentence';
    text = upper(words(ace));
    const m = /^If (.*?) then (.*)$/su.exec(ace);
    condition = m === null ? null : words(m[1]);
    conclusion = upper(words(m === null ? ace : m[2]));
  }
  const ops = events.get(key) ?? [];
  const recommended = ace.includes('it is recommended that');
  const chain = ops.flatMap((o) => o.chain);
  const strength = recommended || chain.includes('should') ? 'should' : chain.includes('must') ? 'must' : chain.includes('may') ? 'may' : chain.includes('can') ? 'can' : 'fact';
  return {
    n, text, condition, conclusion, form, ace, role, strength,
    negative: chain.includes('-') || /\b(?:should|can|may|must|does|do|is|are) not\b|\bcannot\b|\bit is false that\b/u.test(conclusion),
    readings: ops.filter((o) => o.bucket !== 'example').map((o) => ({ from: o.sources.map((s) => s.replaceAll('-', ' ')), reading: o.reading, to: o.target?.replaceAll('-', ' ') ?? null })),
    examples: (examples.get(key) ?? []).flatMap((e) => e.items.map((i) => i.replaceAll('-', ' ').replace(/ example$/u, ''))).filter((x, i, all) => all.indexOf(x) === i),
    superseded: over === null ? null : { law: over.law, url: over.url, date: String(over.date).replace(/^(\d{4})(\d\d)(\d\d)$/u, '$1-$2-$3') },
    run: { derived: run.ok, clauses: run.clauses, premises: run.assumed, ms: run.ms, ...(run.threshold ? { threshold: true } : {}), ...(run.example ? { example: EXAMPLE, computed: run.values.map((v) => (typeof v === 'number' ? v : (([p, q]) => p / q)(JSON.parse(v).rational[0]))) } : {}) },
  };
};

const GRADE = /recommendation category: ([AB]); evidence type: (\d)/u;
const corpus = json(join(GEN, 'provenance/corpus-index.json')).documents;
const passages = Object.fromEntries(corpus.map(({ id, region }) => {
  const doc = json(join(GEN, 'provenance/documents', id + '.json'));
  const rec = /-rec(\d\d)/u.exec(id)?.[1] ?? /^Rec (\d+)/u.exec(region.section)?.[1];
  const grade = GRADE.exec(doc.source.text);
  return [id, {
    id, kind: kinds.get(id), rec: rec === undefined ? null : Number(rec), page: region.page, section: region.section,
    grade: kinds.get(id) === 'recommendation' && grade ? { category: grade[1], evidence: Number(grade[2]) } : null,
    source: doc.source.text,
    statements: doc.ace.sentences.map((s) => statementOf(doc, s)),
  }];
}));

const full = (s) => 'cdc2022-opioid-' + (/^\d/u.test(s) ? 'rec' + s.replace(/-(\d+)$/u, (_, n) => '-imp' + n.padStart(2, '0')) : s);
const reached = new Set();
const topics = [];
const questions = [];
for (const t of TOPICS) {
  topics.push({ id: t.id, title: t.title, questions: t.questions.map((q) => q.id) });
  for (const q of t.questions) {
    const ids = q.docs.map(full);
    for (const id of ids) { if (passages[id] === undefined) throw new Error(q.id + ': unknown document ' + id); reached.add(id); }
    if (new Set(ids).size !== ids.length) throw new Error(q.id + ': a document twice');
    const all = ids.flatMap((id) => passages[id].statements).filter((s) => s.role !== 'grade');
    questions.push({
      id: q.id, topic: t.id, text: q.text, core: q.core, passages: ids,
      recs: ids.filter((id) => passages[id].kind === 'recommendation').map((id) => passages[id].rec),
      counts: { passages: ids.length, statements: all.length, derived: all.filter((s) => s.run.derived).length, clauses: all.reduce((n, s) => n + s.run.clauses, 0) },
    });
  }
}
const missing = corpus.filter(({ id }) => !reached.has(id)).map((d) => d.id);
if (missing.length > 0) throw new Error('no question reaches ' + missing.join(' '));
// Related = the questions sharing the most passages.
for (const q of questions) {
  q.related = questions.filter((o) => o !== q).map((o) => [o.id, o.passages.filter((p) => q.passages.includes(p)).length]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => id);
}
const statements = Object.values(passages).flatMap((p) => p.statements);
const out = {
  recorded: { date: runs.date, engine: 'SWI-Prolog (WASM), the shipped knowledge-base image', archive },
  counts: { topics: topics.length, questions: questions.length, core: questions.filter((q) => q.core).length, passages: corpus.length, statements: statements.length, derived: statements.filter((s) => s.run.derived).length, rendered: statements.filter((s) => s.form === 'rendered').length },
  topics, questions, passages,
  exclusions: net.boundaries.conditions.map((c) => ({ text: words(c.text), condition: words(/^If (.+) then it is false/u.exec(c.text)?.[1] ?? c.text), sources: c.sources })),
};
mkdirSync(join(HERE, 'generated'), { recursive: true });
writeFileSync(join(HERE, 'generated/catalog.json'), JSON.stringify(out) + '\n');
console.log(JSON.stringify(out.counts));
console.log('not derived: ' + corpus.flatMap(({ id }) => passages[id].statements.filter((s) => !s.run.derived).map((s) => id + ':' + s.n)).join(' '));
