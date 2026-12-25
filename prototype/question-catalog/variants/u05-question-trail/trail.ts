import {
  byConclusion,
  shown,
  type Catalog,
  type Passage,
  type Question,
  type Statement,
  type Topic,
} from '../../shared/data.js';

export interface StrengthInfo {
  label: string;
  isNegative: boolean;
}

/** Plain-language label for strength and negation, never relying on colour alone. */
export const strengthInfo = (s: Statement): StrengthInfo => {
  if (s.role === 'exclusion') {
    return { label: 'Does not apply', isNegative: true };
  }
  switch (s.strength) {
    case 'must':
      return { label: s.negative ? 'Must not' : 'Must', isNegative: s.negative };
    case 'should':
      return { label: s.negative ? 'Should not' : 'Should', isNegative: s.negative };
    case 'may':
      return { label: s.negative ? 'May not' : 'May', isNegative: s.negative };
    case 'can':
      return { label: s.negative ? 'Negated possibility' : 'Can', isNegative: s.negative };
    case 'fact':
      return { label: s.negative ? 'Negated statement' : 'Statement', isNegative: s.negative };
  }
};

export interface PassageParts {
  passage: Passage;
  conclusionGroups: { conclusion: string; items: Statement[] }[];
  examples: Statement[];
  superseded: Statement[];
}

export const splitPassage = (passage: Passage): PassageParts => {
  const visible = shown(passage);
  const superseded = visible.filter((s) => s.superseded !== null);
  const active = visible.filter((s) => s.superseded === null);
  const examples = active.filter((s) => s.role === 'example');
  const rules = active.filter((s) => s.role !== 'example');
  return {
    passage,
    conclusionGroups: byConclusion(rules),
    examples,
    superseded,
  };
};

export interface SupersededGroup {
  passage: Passage;
  law: string;
  url: string;
  date: string;
  statements: Statement[];
}

/** Collects all superseded statements for a question so they show prominently under one clear heading. */
export const supersededGroupsFor = (catalog: Catalog, question: Question): SupersededGroup[] => {
  const groups: SupersededGroup[] = [];
  for (const pid of question.passages) {
    const passage = catalog.passages[pid];
    if (passage === undefined) continue;
    const items = shown(passage).filter((s) => s.superseded !== null);
    if (items.length === 0) continue;
    const byLaw = new Map<string, SupersededGroup>();
    for (const s of items) {
      const sup = s.superseded!;
      const key = `${sup.date}|${sup.law}`;
      const existing = byLaw.get(key);
      if (existing !== undefined) {
        existing.statements.push(s);
      } else {
        byLaw.set(key, {
          passage,
          law: sup.law,
          url: sup.url,
          date: sup.date,
          statements: [s],
        });
      }
    }
    groups.push(...byLaw.values());
  }
  return groups;
};

export const hasKbSentenceForm = (catalog: Catalog, question: Question): boolean =>
  question.passages.some((pid) => {
    const p = catalog.passages[pid];
    return p !== undefined && shown(p).some((s) => s.form === 'sentence');
  });

export const topicOf = (catalog: Catalog, topicId: string): Topic | undefined =>
  catalog.topics.find((t) => t.id === topicId);

export const questionOf = (catalog: Catalog, id: string): Question | undefined =>
  catalog.questions.find((q) => q.id === id);

/** Plain-English count summary for an answer (no middot-joined fragments). */
export const answerSummaryLine = (catalog: Catalog, question: Question): string => {
  let recCount = 0;
  let impCount = 0;
  let supCount = 0;
  for (const pid of question.passages) {
    const p = catalog.passages[pid];
    if (p === undefined) continue;
    if (p.kind === 'recommendation') recCount += 1;
    else if (p.kind === 'implementation') impCount += 1;
    else supCount += 1;
  }
  const parts: string[] = [];
  if (recCount > 0) parts.push(`${recCount} ${recCount === 1 ? 'recommendation' : 'recommendations'}`);
  if (impCount > 0) {
    parts.push(`${impCount} ${impCount === 1 ? 'implementation consideration' : 'implementation considerations'}`);
  }
  if (supCount > 0) parts.push(`${supCount} ${supCount === 1 ? 'supporting passage' : 'supporting passages'}`);
  const stWord = question.counts.statements === 1 ? 'statement' : 'statements';
  const paWord = question.counts.passages === 1 ? 'passage' : 'passages';
  const detail = parts.length > 0 ? ` (${parts.join(', ')})` : '';
  const notDerived = question.counts.statements - question.counts.derived;
  if (notDerived > 0) {
    return `${question.counts.statements} ${stWord} across ${question.counts.passages} ${paWord}${detail}. ${question.counts.derived} derived in the recorded run; ${notDerived} not derived.`;
  }
  return `${question.counts.statements} ${stWord} across ${question.counts.passages} ${paWord}${detail}.`;
};

/** Honest data-only description of how two questions connect by shared passages. */
export const sharedLinkReason = (catalog: Catalog, from: Question, to: Question): string => {
  const sharedIds = from.passages.filter((pid) => to.passages.includes(pid));
  const sharedRecs = [
    ...new Set(
      sharedIds
        .map((pid) => catalog.passages[pid])
        .filter((p): p is Passage => p !== undefined && p.kind === 'recommendation' && p.rec !== null)
        .map((p) => p.rec!),
    ),
  ];
  if (sharedRecs.length === 1) {
    const extra = sharedIds.length - 1;
    return extra > 0
      ? `Shares Recommendation ${sharedRecs[0]} and ${extra} other ${extra === 1 ? 'passage' : 'passages'}`
      : `Shares Recommendation ${sharedRecs[0]}`;
  }
  if (sharedRecs.length > 1) {
    return `Shares Recommendations ${sharedRecs.join(' and ')}`;
  }
  return `Shares ${sharedIds.length} ${sharedIds.length === 1 ? 'guideline passage' : 'guideline passages'}`;
};

export interface FollowUpLinks {
  linked: { question: Question; reason: string }[];
  inTopic: Question[];
}

export const followUpsFor = (catalog: Catalog, question: Question): FollowUpLinks => {
  const linked: { question: Question; reason: string }[] = [];
  const linkedIds = new Set<string>();
  for (const rid of question.related) {
    const target = questionOf(catalog, rid);
    if (target !== undefined) {
      linked.push({ question: target, reason: sharedLinkReason(catalog, question, target) });
      linkedIds.add(target.id);
    }
  }
  const topic = topicOf(catalog, question.topic);
  const inTopic: Question[] = [];
  if (topic !== undefined) {
    for (const qid of topic.questions) {
      if (qid === question.id || linkedIds.has(qid)) continue;
      const target = questionOf(catalog, qid);
      if (target !== undefined) inTopic.push(target);
    }
  }
  return { linked, inTopic };
};

export interface StarterChain {
  first: Question;
  second: Question;
  reason: string;
}

/** Real 2-step starting chains derived strictly from core questions and their shared-passage links. */
export const starterChains = (catalog: Catalog): StarterChain[] => {
  const preferred: [string, string][] = [
    ['continue-or-taper', 'no-abrupt-stop'],
    ['acute-first', 'acute-opioids'],
    ['risk-assess', 'naloxone'],
    ['which-opioid', 'long-acting'],
  ];
  const chains: StarterChain[] = [];
  for (const [firstId, secondId] of preferred) {
    const first = questionOf(catalog, firstId);
    const second = questionOf(catalog, secondId);
    if (first !== undefined && second !== undefined && first.related.includes(second.id)) {
      chains.push({
        first,
        second,
        reason: sharedLinkReason(catalog, first, second),
      });
    }
  }
  return chains;
};

export const recSummary = (q: Question): string => {
  if (q.recs.length === 0) return '';
  if (q.recs.length === 1) return `Recommendation ${q.recs[0]}`;
  return `Recommendations ${q.recs.join(', ')}`;
};

export const formatComputed = (values: number[] | undefined): string => {
  if (values === undefined || values.length === 0) return '';
  return values.map((v) => (Number.isInteger(v) ? String(v) : String(Number(v.toFixed(4))))).join(', ');
};
