import {
  shown,
  type Catalog,
  type Passage,
  type Question,
  type Statement,
} from '../../shared/data.js';

export type FactGroup =
  | 'Pain'
  | 'Patient factors'
  | 'Opioids and substances'
  | 'Medicines and events'
  | 'This answer';

export interface Fact {
  id: string;
  group: FactGroup;
  label: string;
  terms: string[];
  exclude?: string[];
  local?: boolean;
}

export const GLOBAL_GROUPS: readonly Exclude<FactGroup, 'This answer'>[] = [
  'Pain',
  'Patient factors',
  'Opioids and substances',
  'Medicines and events',
];

/**
 * Situation facts drawn directly from statement conditions across the 492 passages.
 * Exclusions prevent false positives on negated or unrelated compound clauses
 * (such as "respiratory depression" for depression, or "does not provably serve
 * opioid use disorder management" for opioid use disorder).
 */
export const GLOBAL_FACTS: readonly Fact[] = [
  // Pain (6)
  { id: 'acute-pain', group: 'Pain', label: 'acute pain', terms: ['acute pain'] },
  { id: 'subacute-pain', group: 'Pain', label: 'subacute pain', terms: ['subacute pain'] },
  { id: 'chronic-pain', group: 'Pain', label: 'chronic pain', terms: ['chronic pain'] },
  { id: 'low-back-pain', group: 'Pain', label: 'low back pain', terms: ['low back pain'] },
  { id: 'osteoarthritis', group: 'Pain', label: 'osteoarthritis', terms: ['osteoarthritis'] },
  { id: 'fibromyalgia', group: 'Pain', label: 'fibromyalgia', terms: ['fibromyalgia'] },

  // Patient factors (8)
  {
    id: 'age-65',
    group: 'Patient factors',
    label: 'aged 65 or older',
    terms: ['at least 65 years', 'older adult'],
  },
  {
    id: 'pregnancy',
    group: 'Patient factors',
    label: 'pregnancy',
    terms: ['pregnancy', 'pregnant', 'reproductive potential'],
  },
  {
    id: 'renal',
    group: 'Patient factors',
    label: 'renal insufficiency',
    terms: ['renal insufficiency', 'renal dysfunction', 'renal disease', 'chronic renal failure'],
  },
  {
    id: 'hepatic',
    group: 'Patient factors',
    label: 'hepatic insufficiency',
    terms: ['hepatic insufficiency', 'hepatic dysfunction', 'liver disease'],
  },
  {
    id: 'sleep-breathing',
    group: 'Patient factors',
    label: 'sleep-disordered breathing',
    terms: ['sleep disordered breathing'],
  },
  {
    id: 'depression',
    group: 'Patient factors',
    label: 'depression',
    terms: ['depression'],
    exclude: ['respiratory depression'],
  },
  { id: 'anxiety', group: 'Patient factors', label: 'anxiety', terms: ['anxiety'] },
  {
    id: 'overdose-history',
    group: 'Patient factors',
    label: 'overdose history',
    terms: [
      'overdose history',
      'previous opioid overdose',
      'nonfatal opioid overdose',
      'experiences an overdose',
    ],
  },

  // Opioids and substances (8)
  {
    id: 'long-term-opioid',
    group: 'Opioids and substances',
    label: 'long-term opioid therapy',
    terms: ['long term opioid therapy', 'long term opioid use'],
  },
  {
    id: 'opioid-taper',
    group: 'Opioids and substances',
    label: 'opioid taper',
    terms: ['opioid taper', 'dosage reduction', 'opioid discontinuation'],
  },
  {
    id: 'mme-50',
    group: 'Opioids and substances',
    label: 'at least 50 MME/day',
    terms: ['at least 50 mme', 'more than 50 mme'],
  },
  {
    id: 'benzodiazepine',
    group: 'Opioids and substances',
    label: 'takes benzodiazepines',
    terms: ['benzodiazepine'],
    exclude: ['is not a benzodiazepine'],
  },
  {
    id: 'cns-depressant',
    group: 'Opioids and substances',
    label: 'central nervous system depressant',
    terms: ['central nervous system depressant'],
  },
  {
    id: 'nsaid',
    group: 'Opioids and substances',
    label: 'NSAID',
    terms: ['nsaid'],
  },
  {
    id: 'oud',
    group: 'Opioids and substances',
    label: 'opioid use disorder',
    terms: ['opioid use disorder'],
    exclude: ['does not provably serve opioid use disorder'],
  },
  {
    id: 'sud',
    group: 'Opioids and substances',
    label: 'substance use disorder',
    terms: ['substance use disorder'],
  },

  // Medicines and events (6)
  {
    id: 'buprenorphine',
    group: 'Medicines and events',
    label: 'buprenorphine',
    terms: ['buprenorphine'],
  },
  { id: 'methadone', group: 'Medicines and events', label: 'methadone', terms: ['methadone'] },
  { id: 'fentanyl', group: 'Medicines and events', label: 'fentanyl', terms: ['fentanyl'] },
  {
    id: 'withdrawal',
    group: 'Medicines and events',
    label: 'opioid withdrawal',
    terms: ['withdrawal'],
  },
  {
    id: 'unexpected-tox',
    group: 'Medicines and events',
    label: 'unexpected toxicology',
    terms: ['unexpected toxicology'],
  },
  { id: 'pdmp', group: 'Medicines and events', label: 'PDMP review', terms: ['pdmp'] },
];

const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

const compileTerm = (term: string): RegExp => new RegExp(`\\b${escapeRegex(term)}`, 'iu');

const clauseMatchesFact = (clause: string, fact: Fact): boolean => {
  if (fact.exclude?.some((ex) => compileTerm(ex).test(clause))) return false;
  return fact.terms.some((term) => compileTerm(term).test(clause));
};

export const statementMatchesFact = (s: Statement, fact: Fact): boolean => {
  if (s.condition === null) return false;
  const clauses = s.condition.split(/\s+and\s+/iu);
  return clauses.some((clause) => clauseMatchesFact(clause, fact));
};

export const matchedFactsForStatement = (s: Statement, activeFacts: readonly Fact[]): Fact[] => {
  if (activeFacts.length === 0 || s.condition === null) return [];
  return activeFacts.filter((f) => statementMatchesFact(s, f));
};

export interface HighlightPart {
  text: string;
  hit: boolean;
}

/**
 * Splits a statement's condition text into plain and matched runs so matched
 * words can be underlined and bolded in place (never relying on colour alone).
 */
export const highlightCondition = (
  condition: string,
  activeFacts: readonly Fact[],
): HighlightPart[] => {
  if (activeFacts.length === 0) return [{ text: condition, hit: false }];

  // Preserve original " and " separators while testing each atomic clause cleanly.
  const segments = condition.split(/(\s+and\s+)/iu);
  const out: HighlightPart[] = [];

  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i]!;
    if (i % 2 === 1) {
      out.push({ text: seg, hit: false });
      continue;
    }
    const matchingTerms: string[] = [];
    for (const fact of activeFacts) {
      if (clauseMatchesFact(seg, fact)) {
        matchingTerms.push(...fact.terms);
      }
    }
    if (matchingTerms.length === 0) {
      out.push({ text: seg, hit: false });
      continue;
    }
    const sorted = [...new Set(matchingTerms)].sort((a, b) => b.length - a.length);
    const re = new RegExp(`(\\b(?:${sorted.map(escapeRegex).join('|')}))`, 'giu');
    const pieces = seg.split(re);
    for (let j = 0; j < pieces.length; j += 1) {
      const piece = pieces[j]!;
      if (!piece) continue;
      out.push({ text: piece, hit: j % 2 === 1 });
    }
  }

  return out;
};

/** Counts unique active (non-grade, non-example, non-superseded) statements matching each global fact. */
export const countGlobalFacts = (c: Catalog): Map<string, number> => {
  const counts = new Map<string, number>(GLOBAL_FACTS.map((f) => [f.id, 0]));
  for (const p of Object.values(c.passages)) {
    for (const s of shown(p)) {
      if (s.role === 'example' || s.superseded !== null || s.condition === null) continue;
      for (const f of GLOBAL_FACTS) {
        if (statementMatchesFact(s, f)) {
          counts.set(f.id, (counts.get(f.id) ?? 0) + 1);
        }
      }
    }
  }
  return counts;
};

export interface ScoredQuestion {
  question: Question;
  matchedStatements: number;
  matchedFacts: Fact[];
}

/**
 * Scores every prepared question by how many active statements in its passages
 * name the ticked situation facts, then orders highest match count first.
 */
export const scoreQuestions = (
  c: Catalog,
  activeFacts: readonly Fact[],
  subset?: readonly Question[],
): ScoredQuestion[] => {
  const list = subset ?? c.questions;
  const order = new Map(list.map((q, idx) => [q.id, idx]));

  const scored: ScoredQuestion[] = list.map((question) => {
    if (activeFacts.length === 0) {
      return { question, matchedStatements: 0, matchedFacts: [] };
    }
    let matchedStatements = 0;
    const hitFactIds = new Set<string>();
    for (const pid of question.passages) {
      const passage = c.passages[pid];
      if (!passage) continue;
      for (const s of shown(passage)) {
        if (s.role === 'example' || s.superseded !== null) continue;
        const hits = matchedFactsForStatement(s, activeFacts);
        if (hits.length > 0) {
          matchedStatements += 1;
          for (const h of hits) hitFactIds.add(h.id);
        }
      }
    }
    const matchedFacts = activeFacts.filter((f) => hitFactIds.has(f.id));
    return { question, matchedStatements, matchedFacts };
  });

  if (activeFacts.length === 0) return scored;

  return scored.sort(
    (a, b) =>
      b.matchedStatements - a.matchedStatements ||
      b.matchedFacts.length - a.matchedFacts.length ||
      Number(b.question.core) - Number(a.question.core) ||
      (order.get(a.question.id) ?? 0) - (order.get(b.question.id) ?? 0),
  );
};

const BOILERPLATE_CLAUSES = new Set([
  'there is a clinician',
  'there is a patient',
  'there is opioid therapy',
  'a patient has a pain',
  'a clinician prescribes an opioid',
  'a clinician prescribes an opioid to a patient',
  'a patient receives opioid therapy',
  'is appropriate for the patient',
  'the patient takes an opioid',
  'the opioid therapy has a benefit',
  'has a risk',
  'there is opioid pain clinical practice guideline',
  'a patient has an age',
  'the opioid dosage does not provably serve opioid use disorder management',
  'takes some doses per day z',
]);

export interface AnswerFactOption {
  fact: Fact;
  count: number;
}

/**
 * Builds the concise set of condition facts available to tick inside an answer:
 * 1. All currently ticked global facts (even if 0 matches, so the reader sees why).
 * 2. Top global facts present in this answer's active statement conditions.
 * 3. Distinct verbatim local condition clauses from this answer when fewer than 5
 *    global facts appear in the answer, so every answer (short, calculation, or
 *    specialized) offers directly relevant condition facts.
 */
export const extractAnswerFacts = (
  q: Question,
  c: Catalog,
  tickedGlobalIds: ReadonlySet<string>,
): AnswerFactOption[] => {
  const activeStmts: Statement[] = [];
  for (const pid of q.passages) {
    const p = c.passages[pid];
    if (!p) continue;
    for (const s of shown(p)) {
      if (s.role === 'example' || s.superseded !== null) continue;
      activeStmts.push(s);
    }
  }

  const globalOptions: AnswerFactOption[] = [];
  const coveredGlobalIds = new Set<string>();

  for (const fact of GLOBAL_FACTS) {
    let count = 0;
    for (const s of activeStmts) {
      if (statementMatchesFact(s, fact)) count += 1;
    }
    if (count > 0 || tickedGlobalIds.has(fact.id)) {
      globalOptions.push({ fact, count });
      if (count > 0) coveredGlobalIds.add(fact.id);
    }
  }

  globalOptions.sort(
    (a, b) =>
      Number(tickedGlobalIds.has(b.fact.id)) - Number(tickedGlobalIds.has(a.fact.id)) ||
      b.count - a.count,
  );

  const selected = globalOptions.slice(0, 7);

  // Add verbatim local condition clauses when helpful to discriminate statements in this answer.
  const localLimit = Math.max(0, 6 - selected.filter((x) => x.count > 0).length);
  if (localLimit > 0) {
    const clauseCounts = new Map<string, { raw: string; count: number }>();
    for (const s of activeStmts) {
      if (s.condition === null) continue;
      const seen = new Set<string>();
      for (const part of s.condition.split(/\s+and\s+/iu)) {
        const clean = part.trim();
        const key = clean.toLowerCase();
        if (clean.length < 12 || clean.length > 68) continue;
        if (BOILERPLATE_CLAUSES.has(key)) continue;
        // Skip existential fillers, bare-verb fragments, and trivial predicates.
        if (/^(there is |the\s+\w+\s+is\s+\w+|has\s+|takes\s+|receives\s+|includes\s+)/iu.test(key)) continue;
        if (seen.has(key)) continue;
        seen.add(key);
        const prev = clauseCounts.get(key);
        clauseCounts.set(key, { raw: prev?.raw ?? clean, count: (prev?.count ?? 0) + 1 });
      }
    }

    const locals = [...clauseCounts.entries()]
      .filter(([, info]) => {
        // Drop any local clause that merely repeats an already-selected global fact
        // with essentially the same statement set (e.g. "a patient has opioid use disorder"
        // beside "opioid use disorder"), while keeping genuine sub-conditions such as
        // mild/moderate/severe sleep disordered breathing.
        const repeatsGlobal = selected.some(
          (g) => g.count > 0 && clauseMatchesFact(info.raw, g.fact) && info.count >= g.count * 0.75,
        );
        return !repeatsGlobal;
      })
      .sort((a, b) => b[1].count - a[1].count || a[1].raw.length - b[1].raw.length)
      .slice(0, localLimit);

    for (const [key, info] of locals) {
      selected.push({
        fact: {
          id: `local:${key}`,
          group: 'This answer',
          label: info.raw,
          terms: [info.raw],
          local: true,
        },
        count: info.count,
      });
    }
  }

  return selected;
};

export interface StrengthMeta {
  label: string;
  warn: boolean;
}

/**
 * Plain-English label for a statement's strength and negation. Never relies on
 * colour alone, and never calls an implementation consideration a recommendation.
 */
export const strengthLabel = (s: Statement): StrengthMeta => {
  if (s.role === 'exclusion') return { label: 'Scope exclusion', warn: true };
  if (s.negative) {
    switch (s.strength) {
      case 'must':
        return { label: 'Must not', warn: true };
      case 'should':
        return { label: 'Should not', warn: true };
      case 'may':
        return { label: 'May not', warn: true };
      case 'can':
        return { label: 'States cannot or may not', warn: true };
      case 'fact':
        return { label: 'States does not', warn: true };
    }
  }
  switch (s.strength) {
    case 'must':
      return { label: 'Must', warn: false };
    case 'should':
      return { label: 'Should', warn: false };
    case 'may':
      return { label: 'May', warn: false };
    case 'can':
      return { label: 'Can', warn: false };
    case 'fact':
      return { label: 'Fact', warn: false };
  }
};

export const passagePlace = (p: Passage): string =>
  p.rec === null ? `Page ${String(p.page)}` : `Rec ${String(p.rec)}, page ${String(p.page)}`;
