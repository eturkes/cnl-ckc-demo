// DOM inputs only. Record expectations in the suites still come from the independent bag scan.
import type { QueryOutcome } from '../src/engine/client.js';
import type { BudgetSpec, PlSolution, ProofInput, ProofOutcome } from '../src/engine/protocol.js';
import type { QuestionId } from '../src/questions/catalog.js';
import type { AnswerResult } from '../src/questions/service.js';

import { scopeConditions, sentenceKey, supersessionRecords } from './acceptance-gi-bag.js';
import { answerSolution } from './support/marks-terms.js';

interface RunContext {
  readonly evaluationDate: string | null;
}
const dateOf = (context: RunContext | undefined): string | null => context?.evaluationDate ?? null;
export class AcceptanceEngine {
  readonly scopeDates: (string | null)[] = [];
  readonly queryDates: (string | null)[] = [];
  boot() {
    return Promise.resolve({
      kind: 'booted' as const,
      contract: { schemaVersion: 1, documents: 492 },
    });
  }
  ask(
    id: QuestionId,
    _budget: BudgetSpec,
    _context?: RunContext,
    _signal?: AbortSignal,
    onSolution?: (solution: PlSolution) => void,
  ): Promise<AnswerResult> {
    const solution = answerSolution('cdc2022-opioid-rec12');
    onSolution?.(solution);
    return Promise.resolve({
      kind: 'answer',
      id,
      serialized: 'acceptance answer',
      solutions: [solution],
    });
  }
  marks(): Promise<QueryOutcome> {
    return Promise.resolve({ kind: 'failure' });
  }
  prove(_input: ProofInput, _budget: BudgetSpec, context?: RunContext): Promise<ProofOutcome> {
    const date = dateOf(context);
    const steps =
      date === null
        ? []
        : [{ kind: 'context', goal: `evaluation_date(${date.replaceAll('-', '')})` }];
    return Promise.resolve({ kind: 'proof', steps } as unknown as ProofOutcome);
  }
  scope(_budget: BudgetSpec, context?: RunContext) {
    this.scopeDates.push(dateOf(context));
    return Promise.resolve({
      kind: 'scope' as const,
      goal: 'acceptance_scope(Conditions)',
      conditions: scopeConditions.map((condition, index) => ({
        id: `acceptance-condition-${String(index)}`,
        text: condition.sources[0]?.text ?? '',
        sources: condition.sources
          .map(({ document, sentence }) => ({ document, sentence }))
          .sort((a, b) => sentenceKey(a).localeCompare(sentenceKey(b))),
      })),
    });
  }
  superseded(id: QuestionId, _budget: BudgetSpec, context?: RunContext) {
    const evaluationDate = dateOf(context);
    return Promise.resolve({
      kind: 'superseded' as const,
      goal: 'acceptance_superseded(Statements)',
      statements:
        id === 'opioid-use-disorder-treatment'
          ? supersessionRecords.map((record) => ({
              ...record,
              derived: evaluationDate !== null && evaluationDate < record.date,
            }))
          : [],
    });
  }
  supersessions() {
    return Promise.resolve({
      kind: 'supersessions' as const,
      goal: 'guideline_supersession(D,S,R,T)',
      records: supersessionRecords.map(({ text: _text, ...record }) => record),
    });
  }
  runGoal(_goal: string, _budget: BudgetSpec, context?: RunContext): Promise<QueryOutcome> {
    this.queryDates.push(dateOf(context));
    return Promise.resolve({
      kind: 'solutions',
      solutions: supersessionRecords.map((record) => ({
        bindings: {
          D: { kind: 'atom', value: record.document },
          S: { kind: 'integer', value: record.sentence },
          R: {
            kind: 'compound',
            functor: 'source',
            args: [
              { kind: 'atom', value: record.citation },
              { kind: 'atom', value: record.url },
            ],
          },
          T: { kind: 'integer', value: Number(record.date.replaceAll('-', '')) },
        },
        display: {
          D: `'${record.document}'`,
          S: String(record.sentence),
          R: `source('${record.citation}','${record.url}')`,
          T: record.date.replaceAll('-', ''),
        },
      })),
    });
  }
  dispose(): void {}
}
