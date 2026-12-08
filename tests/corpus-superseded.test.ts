// n5 (`.agent/contracts/n5.md`): the corpus browser's superseded marks — a settled read as marks
// (U1), a document's marked sentences and the list's marked documents (U2, U3), the controller
// source's engine reading (U4) and the controller's record read (C1–C4).

import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEMO_BUDGET, DemoController, type DemoEngine } from '../src/demo/DemoController.svelte.js';
import type { BootOutcome } from '../src/engine/client.js';
import type { BudgetSpec } from '../src/engine/protocol.js';
import {
  controllerSource,
  settleMarks,
  supersededDocuments,
  supersededSentences,
} from '../src/provenance/superseded.js';
import { QUESTION_IDS } from '../src/questions/catalog.js';
import type { SupersessionRecord, SupersessionsOutcome } from '../src/questions/records.js';
import type { AnswerResult } from '../src/questions/service.js';

import { holds } from './support/property.js';

const DOC = 'doc-a';
const ACT = { citation: 'Law', url: 'https://example.test/a', date: '2022-12-29' };
const answered = (records: SupersessionRecord[]): SupersessionsOutcome => ({
  kind: 'supersessions',
  goal: 'clinical_supersessions(Records)',
  records,
});

// 'Law 2' and 'Law!' sort AFTER 'Law' by code unit, and before it under a serialized key whose
// closing quote outranks a space or '!'.
const recordArb: fc.Arbitrary<SupersessionRecord> = fc.record({
  document: fc.constantFrom(DOC, 'doc-b'),
  sentence: fc.integer({ min: 1, max: 6 }),
  citation: fc.constantFrom('Law', 'Law 2', 'Law!', 'An earlier rule'),
  url: fc.constantFrom('https://example.test/a', 'https://example.test/b'),
  date: fc.constantFrom('2021-01-05', '2022-12-29', '2022-12-30'),
});
const recordsArb = fc.array(recordArb, { maxLength: 12 });
const evidenceOf = (numbers: readonly number[]) => ({
  id: DOC,
  ace: {
    text: '',
    sentences: numbers.map((number) => ({ number, text: `Sentence ${String(number)}.` })),
  },
});
// Whole documents twice as often as partial ones, so both the join and its refusal get exercised.
const evidenceArb = fc.oneof(
  { weight: 2, arbitrary: fc.shuffledSubarray([1, 2, 3, 4, 5, 6], { minLength: 6 }) },
  { weight: 1, arbitrary: fc.shuffledSubarray([1, 2, 3, 4, 5, 6], { minLength: 1 }) },
);
const line = ({ date, citation, url }: SupersessionRecord): string =>
  [date, citation, url].join('\u0000');
const before = (a: SupersessionRecord, b: SupersessionRecord): boolean =>
  a.date !== b.date
    ? a.date < b.date
    : a.citation !== b.citation
      ? a.citation < b.citation
      : a.url < b.url;

describe('superseded marks: the join', () => {
  it('U1 reads a decoded record list as marks and everything else as unavailable', () => {
    const records = [{ document: DOC, sentence: 1, ...ACT }];
    expect(settleMarks(answered(records))).toEqual({ kind: 'ready', records });
    // An empty list is an answer: the knowledge base records no supersession.
    expect(settleMarks(answered([]))).toEqual({ kind: 'ready', records: [] });
    const unavailable = [
      undefined,
      { kind: 'failure' },
      { kind: 'limit', limit: 'inference', solutions: [] },
      { kind: 'cancelled', solutions: [] },
      { kind: 'error', error: { code: 'decode', message: 'unexpected record list' } },
    ] as (SupersessionsOutcome | undefined)[];
    for (const outcome of unavailable)
      expect(settleMarks(outcome), outcome?.kind).toEqual({ kind: 'unavailable' });
  });

  it('U2 a document shows one item per marked sentence, or nothing when a record names a sentence it lacks', () => {
    holds(
      fc.property(evidenceArb, recordsArb, (numbers, records) => {
        const evidence = evidenceOf(numbers);
        const own = records.filter((record) => record.document === DOC);
        const marked = supersededSentences(evidence, records);
        if (own.some((record) => !numbers.includes(record.sentence))) {
          expect(marked).toBeNull();
          return;
        }
        if (marked === null) throw new Error('every named sentence exists, yet the join refused');
        expect(marked.map((item) => item.sentence)).toEqual(
          [...new Set(own.map((record) => record.sentence))].sort((a, b) => a - b),
        );
        for (const item of marked) {
          expect(item.text).toBe(`Sentence ${String(item.sentence)}.`);
          const lines = new Set(
            own.filter((record) => record.sentence === item.sentence).map(line),
          );
          expect(new Set(item.records.map(line))).toEqual(lines);
          expect(item.records).toHaveLength(lines.size);
          item.records.forEach((record, index) => {
            expect(record).toMatchObject({ document: DOC, sentence: item.sentence });
            const previous = item.records[index - 1];
            if (previous !== undefined) expect(before(previous, record)).toBe(true);
          });
        }
        // The reading never depends on the order the knowledge base returned its records in.
        expect(supersededSentences(evidence, [...records].reverse())).toEqual(marked);
      }),
    );
  });

  it('U2 pins the two named cases: one law over three sentences, and a record past the document', () => {
    const evidence = evidenceOf([1, 2, 3]);
    const records = [3, 1, 2].map((sentence) => ({ document: DOC, sentence, ...ACT }));
    expect(supersededSentences(evidence, records)).toEqual(
      [1, 2, 3].map((sentence) => ({
        sentence,
        text: `Sentence ${String(sentence)}.`,
        records: [{ document: DOC, sentence, ...ACT }],
      })),
    );
    expect(
      supersededSentences(evidence, [...records, { document: DOC, sentence: 4, ...ACT }]),
    ).toBeNull();
    // U2's shrunk counterexample against a join that sorted by one serialized key: `Law` leads.
    const second = { ...ACT, citation: 'Law 2' };
    expect(
      supersededSentences(evidence, [
        { document: DOC, sentence: 2, ...second },
        { document: DOC, sentence: 2, ...ACT },
      ])?.[0]?.records.map(({ citation }) => citation),
    ).toEqual(['Law', 'Law 2']);
    // Two records whose fields differ only in where one ends and the next starts stay two lines.
    expect(
      supersededSentences(evidence, [
        { document: DOC, sentence: 1, date: ACT.date, citation: 'a', url: 'bc' },
        { document: DOC, sentence: 1, date: ACT.date, citation: 'ab', url: 'c' },
      ])?.[0]?.records.map(({ citation, url }) => `${citation}|${url}`),
    ).toEqual(['a|bc', 'ab|c']);
    // Another document's record never reaches this one, missing sentence or not.
    expect(supersededSentences(evidence, [{ document: 'doc-b', sentence: 9, ...ACT }])).toEqual([]);
  });

  it('U3 counts the distinct marked sentences of every document a record names', () => {
    holds(
      fc.property(recordsArb, (records) => {
        const expected = new Map(
          [...new Set(records.map((record) => record.document))].map((document) => [
            document,
            new Set(records.filter((record) => record.document === document).map((r) => r.sentence))
              .size,
          ]),
        );
        expect(new Map(supersededDocuments(records))).toEqual(expected);
        expect(new Map(supersededDocuments([...records].reverse()))).toEqual(expected);
      }),
    );
  });

  it('U4 the controller source follows the engine state and hands the signal to the read', () => {
    const outcome = Promise.resolve(answered([]));
    const reader = {
      state: { kind: 'booting' },
      supersessions: vi.fn((_signal?: AbortSignal) => outcome as typeof outcome | undefined),
    };
    const source = controllerSource(reader);
    expect(source.engine).toBe('booting');
    reader.state = { kind: 'boot-error' };
    expect(source.engine).toBe('failed');
    for (const kind of ['idle', 'running', 'cancelling', 'settled']) {
      reader.state = { kind };
      expect(source.engine, kind).toBe('ready');
    }
    const { signal } = new AbortController();
    expect(source.read(signal)).toBe(outcome);
    expect(reader.supersessions).toHaveBeenCalledExactlyOnceWith(signal);
    reader.supersessions.mockReturnValueOnce(undefined);
    expect(source.read(signal)).toBeUndefined();
  });
});

const ID = QUESTION_IDS[0];
const CONTRACT = { schemaVersion: 1, documents: 492 };
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
interface Deferred<T> {
  promise: Promise<T>;
  resolve(value: T): void;
}
const deferred = <T>(): Deferred<T> => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((accept) => {
    resolve = accept;
  });
  return { promise, resolve };
};

class RecordEngine implements DemoEngine {
  readonly order: string[] = [];
  readonly booted = deferred<BootOutcome>();
  readonly asks: Deferred<AnswerResult>[] = [];
  readonly reads: { args: unknown[]; result: Deferred<SupersessionsOutcome> }[] = [];
  boot(): Promise<BootOutcome> {
    return this.booted.promise;
  }
  ask(): Promise<AnswerResult> {
    this.order.push('ask');
    const result = deferred<AnswerResult>();
    this.asks.push(result);
    return result.promise;
  }
  supersessions(...args: [BudgetSpec, AbortSignal?]): Promise<SupersessionsOutcome> {
    this.order.push('supersessions');
    const result = deferred<SupersessionsOutcome>();
    this.reads.push({ args, result });
    return result.promise;
  }
  dispose(): void {}
}

let controller: DemoController | undefined;
afterEach(() => {
  controller?.dispose();
  controller = undefined;
});
const start = (engine: DemoEngine): DemoController => {
  controller = new DemoController(engine);
  return controller;
};
const booted = async (engine: RecordEngine): Promise<DemoController> => {
  engine.booted.resolve({ kind: 'booted', contract: CONTRACT });
  const created = start(engine);
  await tick();
  return created;
};

describe('superseded marks: the controller read', () => {
  it('C1 runs nothing while the engine boots, and reads once it has booted', async () => {
    const engine = new RecordEngine();
    const created = start(engine);
    expect(created.state.kind).toBe('booting');
    expect(created.supersessions()).toBeUndefined();
    expect(engine.reads).toHaveLength(0);
    engine.booted.resolve({ kind: 'booted', contract: CONTRACT });
    await tick();
    expect(created.supersessions()).toBeInstanceOf(Promise);
    expect(engine.reads).toHaveLength(1);
  });

  it("C2 reads through the engine under DEMO_BUDGET with the caller's signal and no run context", async () => {
    const engine = new RecordEngine();
    const created = await booted(engine);
    const { signal } = new AbortController();
    const pending = created.supersessions(signal);
    expect(engine.reads).toHaveLength(1);
    expect(engine.reads[0]?.args).toHaveLength(2);
    expect(engine.reads[0]?.args[0]).toBe(DEMO_BUDGET);
    expect(engine.reads[0]?.args[1]).toBe(signal);
    const outcome = answered([{ document: DOC, sentence: 1, ...ACT }]);
    engine.reads[0]?.result.resolve(outcome);
    expect(await pending).toBe(outcome);
  });

  it('C3 queues behind a live answer run on the one engine queue', async () => {
    const engine = new RecordEngine();
    const created = await booted(engine);
    created.select(ID);
    const run = created.run();
    expect(engine.order).toEqual(['ask']);
    const pending = created.supersessions();
    expect(pending).toBeInstanceOf(Promise);
    await tick();
    expect(engine.order).toEqual(['ask']);
    engine.asks[0]?.resolve({ kind: 'failure', id: ID, serialized: 'none' });
    await run;
    await tick();
    expect(engine.order).toEqual(['ask', 'supersessions']);
    const outcome = answered([]);
    engine.reads[0]?.result.resolve(outcome);
    expect(await pending).toBe(outcome);
  });

  it('C4 runs nothing without the engine read, after a failed boot, or once disposed', async () => {
    const bare = start({
      boot: () => Promise.resolve({ kind: 'booted', contract: CONTRACT }),
      ask: () => new Promise<AnswerResult>(() => undefined),
      dispose: () => undefined,
    });
    await tick();
    expect(bare.state.kind).toBe('idle');
    expect(bare.supersessions()).toBeUndefined();
    bare.dispose();

    const failed = new RecordEngine();
    failed.booted.resolve({ kind: 'error', error: { code: 'boot', message: 'no saved state' } });
    const refused = start(failed);
    await tick();
    expect(refused.state.kind).toBe('boot-error');
    expect(refused.supersessions()).toBeUndefined();
    expect(failed.reads).toHaveLength(0);
    refused.dispose();

    const engine = new RecordEngine();
    const created = await booted(engine);
    created.dispose();
    expect(created.supersessions()).toBeUndefined();
    expect(engine.reads).toHaveLength(0);
  });
});
