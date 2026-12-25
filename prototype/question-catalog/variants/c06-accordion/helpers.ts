import {
  byConclusion,
  KIND_LABEL,
  shown,
  type Catalog,
  type Kind,
  type Passage,
  type Question,
  type Statement,
} from '../../shared/data.js';

export interface SplitPassages {
  lead: Passage[];
  rest: Passage[];
  superseded: Passage[];
  restStmtCount: number;
  restKindsSummary: string;
}

export interface PartitionedStatements {
  ruleGroups: { conclusion: string; items: Statement[] }[];
  examples: Statement[];
}

export const isSupersededPassage = (p: Passage): boolean =>
  shown(p).length > 0 && shown(p).every((s) => s.superseded !== null);

export const activeStatements = (p: Passage): Statement[] =>
  shown(p).filter((s) => s.superseded === null);

export const supersededStatements = (p: Passage): Statement[] =>
  shown(p).filter((s) => s.superseded !== null);

export const splitPassages = (c: Catalog, q: Question): SplitPassages => {
  const all = q.passages
    .map((id) => c.passages[id])
    .filter((p): p is Passage => p !== undefined);

  const active = all.filter((p) => activeStatements(p).length > 0);
  const superseded = all.filter((p) => supersededStatements(p).length > 0);

  let leadCount = 1;
  if (active.length <= 2) {
    leadCount = active.length;
  } else {
    const first = active[0];
    const second = active[1];
    if (
      first !== undefined &&
      second !== undefined &&
      (second.kind === 'recommendation' || activeStatements(first).length <= 6)
    ) {
      leadCount = 2;
    }
  }

  const lead = active.slice(0, leadCount);
  const rest = active.slice(leadCount);
  const restStmtCount = rest.reduce((sum, p) => sum + activeStatements(p).length, 0);

  return {
    lead,
    rest,
    superseded,
    restStmtCount,
    restKindsSummary: formatKindsSummary(rest),
  };
};

export const formatKindsSummary = (passages: Passage[]): string => {
  const order: Kind[] = ['recommendation', 'implementation', 'supporting'];
  const present = order.filter((k) => passages.some((p) => p.kind === k));
  if (present.length === 0) return '';
  const plural: Record<Kind, string> = {
    recommendation: 'recommendations',
    implementation: 'implementation considerations',
    supporting: 'supporting text',
  };
  const labels = present.map((k) => {
    const count = passages.filter((p) => p.kind === k).length;
    return count === 1 ? KIND_LABEL[k].toLowerCase() : plural[k];
  });
  if (labels.length === 1) return `Includes ${labels[0]}.`;
  if (labels.length === 2) return `Includes ${labels[0]} and ${labels[1]}.`;
  return `Includes ${labels[0]}, ${labels[1]}, and ${labels[2]}.`;
};

export const partitionPassageStatements = (p: Passage): PartitionedStatements => {
  const stmts = activeStatements(p);
  const rules = stmts.filter((s) => s.role !== 'example');
  const examples = stmts.filter((s) => s.role === 'example');
  return {
    ruleGroups: byConclusion(rules),
    examples,
  };
};

export const strengthLabel = (s: Statement): string => {
  if (s.negative) {
    if (s.strength === 'should') return 'Should not';
    if (s.strength === 'must') return 'Must not';
    if (s.strength === 'may') return 'May not';
    return 'Negated';
  }
  if (s.strength === 'must') return 'Must';
  if (s.strength === 'should') return 'Should';
  if (s.strength === 'may') return 'May';
  if (s.strength === 'can') return 'Can';
  return 'Fact';
};

export const hasSentenceForm = (passages: Passage[], includeSuperseded = false): boolean =>
  passages.some((p) => {
    const list = includeSuperseded ? shown(p) : activeStatements(p);
    return list.some((s) => s.form === 'sentence');
  });

export const recsLabel = (recs: number[]): string => {
  if (recs.length === 0) return '';
  if (recs.length === 1) return `Rec ${String(recs[0])}`;
  return `Recs ${recs.join(', ')}`;
};

export const statementDomId = (qId: string, passageId: string, n: number): string =>
  `stmt-${qId}-${passageId}-${String(n)}`;
