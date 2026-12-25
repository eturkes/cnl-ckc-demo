import {
  byConclusion,
  shown,
  type Catalog,
  type Passage,
  type Question,
  type Statement,
} from '../../shared/data.js';

export interface NumberedGroup {
  number: number;
  conclusion: string;
  items: Statement[];
}

export interface PassageBlock {
  passage: Passage;
  groups: NumberedGroup[];
  examples: Statement[];
}

export interface SupersededBlock {
  passage: Passage;
  superseded: NonNullable<Statement['superseded']>;
  items: { number: number; statement: Statement }[];
}

export interface LookupEntry {
  passage: Passage;
  statement: Statement;
  label: string;
  isExample: boolean;
  isSuperseded: boolean;
}

export interface AnswerModel {
  activePassages: PassageBlock[];
  supersededPassages: SupersededBlock[];
  hasKbSentences: boolean;
  supersededCount: number;
  notDerivedCount: number;
  activeGroupCount: number;
  lookup: Map<string, LookupEntry>;
}

/** Plain-word strength and polarity label; never relies on colour alone. */
export const strengthLabel = (s: Statement): string => {
  switch (s.strength) {
    case 'must':
      return s.negative ? 'Must not' : 'Must';
    case 'should':
      return s.negative ? 'Should not' : 'Should';
    case 'may':
      return s.negative ? 'May not' : 'May';
    case 'can':
      return s.negative ? 'Negated (can)' : 'Can';
    case 'fact':
      return s.negative ? 'Negated fact' : 'Fact';
  }
};

/** 0 -> "a", 1 -> "b", ... 26 -> "aa" for multi-condition sub-items. */
export const letterLabel = (index: number): string => {
  let n = index;
  let out = '';
  do {
    out = String.fromCharCode(97 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
};

export const statementKey = (passageId: string, n: number): string => `${passageId}:${String(n)}`;

export const formatExamplePair = (s: Statement): { head: string; items: string[] } | null => {
  if (s.examples.length < 2) return null;
  const [head, ...items] = s.examples;
  if (head === undefined) return null;
  return { head, items };
};

export const formatCalculation = (s: Statement): string | null => {
  if (s.run.example === undefined) return null;
  const input = `Example input ${String(s.run.example)}`;
  if (s.run.computed === undefined || s.run.computed.length === 0) return input;
  return `${input}, result ${s.run.computed.join(', ')}`;
};

export const buildAnswerModel = (catalog: Catalog, question: Question): AnswerModel => {
  const activePassages: PassageBlock[] = [];
  const supersededPassages: SupersededBlock[] = [];
  const lookup = new Map<string, LookupEntry>();

  let hasKbSentences = false;
  let supersededCount = 0;
  let notDerivedCount = 0;
  let nextNumber = 1;

  for (const pid of question.passages) {
    const passage = catalog.passages[pid];
    if (passage === undefined) continue;
    const allShown = shown(passage);

    const activeRules: Statement[] = [];
    const examples: Statement[] = [];
    const supersededStmts: Statement[] = [];

    for (const s of allShown) {
      if (s.form === 'sentence') hasKbSentences = true;
      if (!s.run.derived) notDerivedCount += 1;
      if (s.superseded !== null) {
        supersededCount += 1;
        supersededStmts.push(s);
      } else if (s.role === 'example') {
        examples.push(s);
      } else {
        activeRules.push(s);
      }
    }

    if (activeRules.length > 0 || examples.length > 0) {
      const grouped = byConclusion(activeRules);
      const groups: NumberedGroup[] = grouped.map(({ conclusion, items }) => {
        const num = nextNumber;
        nextNumber += 1;
        if (items.length === 1) {
          const only = items[0]!;
          lookup.set(statementKey(passage.id, only.n), {
            passage,
            statement: only,
            label: `Statement ${String(num)}`,
            isExample: false,
            isSuperseded: false,
          });
        } else {
          items.forEach((item, idx) => {
            lookup.set(statementKey(passage.id, item.n), {
              passage,
              statement: item,
              label: `Statement ${String(num)}${letterLabel(idx)}`,
              isExample: false,
              isSuperseded: false,
            });
          });
        }
        return { number: num, conclusion, items };
      });

      examples.forEach((ex, idx) => {
        lookup.set(statementKey(passage.id, ex.n), {
          passage,
          statement: ex,
          label: `Example ${String(idx + 1)}`,
          isExample: true,
          isSuperseded: false,
        });
      });

      activePassages.push({ passage, groups, examples });
    }

    if (supersededStmts.length > 0) {
      const firstSup = supersededStmts[0]!.superseded!;
      const items = supersededStmts.map((statement, idx) => {
        const num = idx + 1;
        lookup.set(statementKey(passage.id, statement.n), {
          passage,
          statement,
          label: `Superseded statement ${String(num)}`,
          isExample: false,
          isSuperseded: true,
        });
        return { number: num, statement };
      });
      supersededPassages.push({ passage, superseded: firstSup, items });
    }
  }

  return {
    activePassages,
    supersededPassages,
    hasKbSentences,
    supersededCount,
    notDerivedCount,
    activeGroupCount: nextNumber - 1,
    lookup,
  };
};
