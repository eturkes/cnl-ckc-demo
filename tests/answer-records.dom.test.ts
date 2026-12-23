// n3 (`.agent/contracts/n3.md`): the answer's scope exclusions, superseded statements and own
// evaluation date — the controller's order, ownership and failure states, the panel's rendering,
// the page's date control and the ladder's run-context step.
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../src/App.svelte';
import { ChatController } from '../src/chat/ChatController.svelte.js';
import type { ChatClient, TurnEnd } from '../src/chat/client.js';
import AnswerPanel from '../src/demo/AnswerPanel.svelte';
import { DemoController, type DemoEngine } from '../src/demo/DemoController.svelte.js';
import type { RunContext } from '../src/engine/context.js';
import { locale, messages } from '../src/i18n/locale.svelte.js';
import type { QuestionId } from '../src/questions/catalog.js';
import type {
  RecordsState,
  ScopeCondition,
  ScopeOutcome,
  SupersededOutcome,
  SupersededStatement,
} from '../src/questions/records.js';
import type { AnswerResult } from '../src/questions/service.js';

import { answerSolution } from './support/marks-terms.js';

const SUFFIX = ' then it is false that a recommendation applies to the patient.';
const SICKLE = 'a patient has a sickle-cell-disease-pain';
const HOSPITAL =
  'a patient receives a hospital-care and the patient does not provably receive a pain-management-prescription at a facility-discharge';
const NEAR_MISS = `When a patient receives a palliative-care${SUFFIX}`;
const CONDITIONS: ScopeCondition[] = [
  {
    id: 'c1',
    text: `If ${SICKLE}${SUFFIX}`,
    sources: [
      { document: 'cdc2022-opioid-s3-03', sentence: 1 },
      { document: 'cdc2022-opioid-s9-01', sentence: 14 },
    ],
  },
  {
    id: 'c2',
    text: `If ${HOSPITAL}${SUFFIX}`,
    sources: [{ document: 'cdc2022-opioid-s7-02', sentence: 1 }],
  },
  { id: 'c3', text: NEAR_MISS, sources: [{ document: 'cdc2022-opioid-s3-03', sentence: 3 }] },
];
const LATE: ScopeCondition[] = [{ id: 'late', text: `If a late read${SUFFIX}`, sources: [] }];
const statement = (sentence: number, derived: boolean): SupersededStatement => ({
  document: 'cdc2022-opioid-rec12-imp08',
  sentence,
  text: `Superseded statement ${String(sentence)}.`,
  citation: `Act ${String(sentence)}`,
  url: `https://example.org/act-${String(sentence)}`,
  date: '2022-12-29',
  derived,
});
const SOLUTION = answerSolution('cdc2022-opioid-rec12');
// The ladder takes its document from the first proof step that names one.
const CLAUSE = {
  kind: 'clause' as const,
  line: 1,
  head: 'guideline_entity(actual,x,clinician,countable)',
  predicate: 'guideline_entity/4',
  document: 'cdc2022-opioid-rec12',
  sentence: 1,
  children: [],
};
const OUD: QuestionId = 'opioid-use-disorder-treatment';

interface Gate<T> {
  promise: Promise<T>;
  open: (value: T) => void;
}
const gate = <T>(): Gate<T> => {
  let open: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    open = resolve;
  });
  return { promise, open };
};

const makeEngine = () => {
  const calls: { name: string; date: string | null }[] = [];
  const log = (name: string, context: RunContext): void => {
    calls.push({ name, date: context.evaluationDate });
  };
  const script = {
    result: (id: QuestionId): AnswerResult => ({
      kind: 'answer',
      id,
      serialized: 'answer',
      solutions: [SOLUTION],
    }),
    scope: (): Promise<ScopeOutcome> =>
      Promise.resolve({
        kind: 'scope',
        goal: 'clinical_scope(Conditions)',
        conditions: CONDITIONS,
      }),
    superseded: (): Promise<SupersededOutcome> =>
      Promise.resolve({
        kind: 'superseded',
        goal: 'superseded',
        statements: [statement(1, false)],
      }),
  };
  const engine: DemoEngine = {
    boot: () => Promise.resolve({ kind: 'booted', contract: { schemaVersion: 1, documents: 492 } }),
    ask: (id, _budget, context, _signal, onSolution) => {
      log('ask', context);
      const result = script.result(id as QuestionId);
      if ('solutions' in result) for (const solution of result.solutions) onSolution?.(solution);
      return Promise.resolve(result);
    },
    marks: (_id, _budget, context) => {
      log('marks', context);
      return Promise.resolve({ kind: 'failure' });
    },
    prove: (_input, _budget, context) => {
      log('prove', context);
      const date = context.evaluationDate;
      return Promise.resolve({
        kind: 'proof',
        steps: [
          ...(date === null
            ? []
            : [{ kind: 'context' as const, goal: `evaluation_date(${date.replaceAll('-', '')})` }]),
          CLAUSE,
        ],
      });
    },
    scope: (_budget, context) => {
      log('scope', context);
      return script.scope();
    },
    superseded: (_id, _budget, context) => {
      log('superseded', context);
      return script.superseded();
    },
    dispose: () => undefined,
  };
  return { engine, calls, script };
};

const booted = async (engine: DemoEngine): Promise<DemoController> => {
  const demo = new DemoController(engine);
  await vi.waitFor(() => expect(demo.state.kind).toBe('idle'));
  return demo;
};
const settledRecords = async (demo: DemoController): Promise<void> => {
  await vi.waitFor(() => {
    const { records } = demo;
    expect(records.kind).toBe('active');
    if (records.kind === 'active') {
      expect(records.scope.kind).not.toBe('loading');
      expect(records.superseded.kind).not.toBe('loading');
    }
  });
};
const names = (calls: { name: string }[]): string[] => calls.map(({ name }) => name);

describe('n3 records — controller', () => {
  it('Q1 reserves marks, scope, superseded, then the trace, on the one queue', async () => {
    const { engine, calls } = makeEngine();
    const demo = await booted(engine);
    demo.select(OUD);
    await demo.run();
    await settledRecords(demo);
    await vi.waitFor(() => expect(demo.provenance.kind).toBe('ready'));
    expect(names(calls)).toEqual(['ask', 'marks', 'scope', 'superseded', 'prove']);
    demo.dispose();
  });

  it("D2 every read carries the run's own date, and a later page date leaves the answer alone", async () => {
    const { engine, calls } = makeEngine();
    const demo = await booted(engine);
    demo.evaluationDate = '2022-12-28';
    demo.select(OUD);
    await demo.run();
    await settledRecords(demo);
    await vi.waitFor(() => expect(demo.provenance.kind).toBe('ready'));
    expect(calls.map(({ date }) => date)).toEqual(Array(5).fill('2022-12-28'));
    const records = demo.records;
    demo.evaluationDate = '2022-12-30';
    await Promise.resolve();
    expect(demo.records).toBe(records);
    expect(demo.runDate).toBe('2022-12-28');
    expect(calls).toHaveLength(5);
    demo.dispose();
  });

  it.each([
    ['answer', true, ['ask', 'marks', 'scope', 'superseded', 'prove']],
    ['limit', true, ['ask', 'marks', 'scope', 'superseded', 'prove']],
    ['cancelled', true, ['ask', 'marks', 'scope', 'superseded', 'prove']],
    ['failure', true, ['ask', 'scope', 'superseded']],
    ['error', false, ['ask']],
  ] as const)('S1 a %s result reads its records: %s', async (kind, reads, expected) => {
    const { engine, calls, script } = makeEngine();
    script.result = (id) =>
      kind === 'answer'
        ? { kind, id, serialized: 'answer', solutions: [SOLUTION] }
        : kind === 'limit'
          ? { kind, id, limit: 'inference', serialized: '', solutions: [SOLUTION] }
          : kind === 'cancelled'
            ? { kind, id, serialized: '', solutions: [SOLUTION] }
            : kind === 'failure'
              ? { kind, id, serialized: 'no' }
              : { kind, id, error: { code: 'worker', message: 'down' } };
    const demo = await booted(engine);
    demo.select(OUD);
    await demo.run();
    if (reads) await settledRecords(demo);
    await vi.waitFor(() => expect(names(calls)).toEqual(expected));
    expect(demo.records.kind).toBe(reads ? 'active' : 'idle');
    demo.dispose();
  });

  it.each([
    ['a failure', () => Promise.resolve({ kind: 'failure' } as ScopeOutcome)],
    [
      'a limit',
      () => Promise.resolve({ kind: 'limit', limit: 'inference', solutions: [] } as ScopeOutcome),
    ],
    [
      'an error',
      () =>
        Promise.resolve({ kind: 'error', error: { code: 'prolog', message: 'x' } } as ScopeOutcome),
    ],
    [
      'an empty list',
      () => Promise.resolve({ kind: 'scope', goal: 'g', conditions: [] } as ScopeOutcome),
    ],
    ['a rejection', () => Promise.reject(new Error('rejected'))],
    [
      'a synchronous throw',
      () => {
        throw new Error('thrown');
      },
    ],
  ] as const)(
    'F1 %s leaves the scope unavailable and the superseded read standing',
    async (_name, call) => {
      const { engine, script } = makeEngine();
      script.scope = call;
      const demo = await booted(engine);
      demo.select(OUD);
      await demo.run();
      await settledRecords(demo);
      const { records } = demo;
      expect(records.kind === 'active' && records.scope.kind).toBe('unavailable');
      expect(records.kind === 'active' && records.superseded.kind).toBe('ready');
      demo.dispose();
    },
  );

  it('F1 an engine without the reads leaves both unavailable', async () => {
    const { engine } = makeEngine();
    delete engine.scope;
    delete engine.superseded;
    const demo = await booted(engine);
    demo.select(OUD);
    await demo.run();
    await settledRecords(demo);
    const { records } = demo;
    expect(records.kind === 'active' && [records.scope.kind, records.superseded.kind]).toEqual([
      'unavailable',
      'unavailable',
    ]);
    demo.dispose();
  });

  it("Q1 a rerun drops the retired run's late read and its queued ones", async () => {
    const { engine, calls, script } = makeEngine();
    const held = gate<ScopeOutcome>();
    const first = script.scope;
    script.scope = () => {
      script.scope = first;
      return held.promise;
    };
    const demo = await booted(engine);
    demo.select(OUD);
    await demo.run();
    await vi.waitFor(() => expect(names(calls)).toContain('scope'));
    const rerun = demo.run();
    held.open({ kind: 'scope', goal: 'g', conditions: LATE });
    await rerun;
    await settledRecords(demo);
    await vi.waitFor(() => expect(demo.provenance.kind).toBe('ready'));
    const { records } = demo;
    expect(
      records.kind === 'active' && records.scope.kind === 'ready' && records.scope.value,
    ).toEqual(CONDITIONS);
    expect(names(calls)).toEqual([
      'ask',
      'marks',
      'scope',
      'ask',
      'marks',
      'scope',
      'superseded',
      'prove',
    ]);
    demo.dispose();
  });

  it('Q1 dispose drops a pending read', async () => {
    const { engine, calls, script } = makeEngine();
    const held = gate<ScopeOutcome>();
    script.scope = () => held.promise;
    const demo = await booted(engine);
    demo.select(OUD);
    await demo.run();
    await vi.waitFor(() => expect(calls.map(({ name }) => name)).toContain('scope'));
    const before = demo.records;
    demo.dispose();
    held.open({ kind: 'scope', goal: 'g', conditions: LATE });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(demo.records).toBe(before);
  });

  it('Q1 a source selected while the reads are pending is traced after them', async () => {
    const { engine, calls, script } = makeEngine();
    const held = gate<ScopeOutcome>();
    script.scope = () => held.promise;
    script.result = (id) => ({
      kind: 'answer',
      id,
      serialized: 'answer',
      solutions: [SOLUTION, answerSolution('cdc2022-opioid-rec11')],
    });
    const demo = await booted(engine);
    demo.select(OUD);
    await demo.run();
    await vi.waitFor(() => expect(names(calls)).toContain('scope'));
    demo.selectSolution(1);
    held.open({ kind: 'scope', goal: 'g', conditions: CONDITIONS });
    await settledRecords(demo);
    await vi.waitFor(() => expect(demo.provenance.kind).toBe('ready'));
    const order = names(calls);
    expect(order.indexOf('superseded')).toBeLessThan(order.indexOf('prove'));
    expect(order.filter((name) => name === 'prove')).toHaveLength(1);
    demo.dispose();
  });
});

const ready = <T>(value: T) => ({ kind: 'ready' as const, goal: 'g', value });
const active = (
  scope: RecordsState extends infer S ? (S extends { scope: infer R } ? R : never) : never,
  superseded: RecordsState extends infer S
    ? S extends { superseded: infer R }
      ? R
      : never
    : never,
): RecordsState => ({ kind: 'active', id: OUD, scope, superseded });

let panelRoot: HTMLElement;
let panel: ReturnType<typeof mount> | undefined;
const showPanel = (records: RecordsState, runDate: string | null = null): void => {
  panel = mount(AnswerPanel, {
    target: panelRoot,
    props: {
      rows: [],
      selectedIndex: 0,
      busy: false,
      question: OUD,
      summary: '',
      serialized: 'answer',
      onSelect: () => undefined,
      records,
      runDate,
    },
  });
  flushSync();
};
const text = (node: Element | null): string =>
  node?.textContent?.replace(/\s+/gu, ' ').trim() ?? '';

describe('n3 records — panel', () => {
  beforeEach(() => {
    locale.set('en');
    panelRoot = document.createElement('div');
    document.body.append(panelRoot);
  });
  afterEach(async () => {
    if (panel !== undefined) await unmount(panel);
    panel = undefined;
    panelRoot.remove();
    locale.set('en');
  });

  it('S1 names the first two conditions joined by "or", lists every condition with every source', () => {
    showPanel(active(ready(CONDITIONS), ready([])));
    const { TEXT } = messages.current;
    const scope = panelRoot.querySelector('[data-scope-exclusions]');
    expect(text(scope?.querySelector('summary') ?? null)).toBe(
      TEXT.scopeLine([SICKLE, HOSPITAL], 1),
    );
    const items = [...(scope?.querySelectorAll('.scope-conditions > li') ?? [])];
    expect(items.map((item) => text(item.querySelector('.condition')))).toEqual([
      SICKLE,
      HOSPITAL,
      NEAR_MISS,
    ]);
    expect(items[2]?.querySelector('q.condition')).not.toBeNull();
    expect(items.map((item) => text(item.querySelector('.condition-sources')))).toEqual(
      CONDITIONS.map(({ sources }) => TEXT.scopeSources(sources)),
    );
    expect(panelRoot.querySelector('[data-superseded-group]')).toBeNull();
    expect(panelRoot.querySelector('.records-unavailable')).toBeNull();
  });

  it('S1 a summary item off the template reads neutrally, never the spliced sentence', () => {
    showPanel(
      active(ready([CONDITIONS[2] as ScopeCondition, CONDITIONS[0] as ScopeCondition]), ready([])),
    );
    const summary = text(panelRoot.querySelector('[data-scope-exclusions] summary'));
    expect(summary).toBe(messages.current.TEXT.scopeLine([null, SICKLE], 0));
    expect(summary).not.toContain('When a patient');
  });

  it("S2 groups by the engine's derived flag: derived first, unstruck; superseded struck", () => {
    showPanel(
      active(
        ready(CONDITIONS),
        ready([statement(1, false), statement(2, true), statement(3, false)]),
      ),
    );
    const groups = [...panelRoot.querySelectorAll('[data-superseded-group]')];
    expect(groups.map((group) => group.getAttribute('data-derived'))).toEqual(['true', 'false']);
    const rows = (group: Element | undefined) =>
      [...(group?.querySelectorAll('.superseded-statements > li') ?? [])].map((row) => ({
        text: text(row.querySelector('.statement')),
        struck: row.querySelector('s.statement') !== null,
        date: text(row.querySelector('[data-superseded-date]')),
        href: row.querySelector('a')?.getAttribute('href'),
        citation: text(row.querySelector('a')),
      }));
    const expectRow = (n: number, struck: boolean) => ({
      text: `Superseded statement ${String(n)}.`,
      struck,
      date: '2022-12-29',
      href: `https://example.org/act-${String(n)}`,
      citation: `Act ${String(n)}`,
    });
    expect(rows(groups[0])).toEqual([expectRow(2, false)]);
    expect(rows(groups[1])).toEqual([expectRow(1, true), expectRow(3, true)]);
  });

  it('S2 a law whose address is no web address shows as text, never as a link', () => {
    showPanel(active(ready([]), ready([{ ...statement(1, false), url: 'javascript:alert(1)' }])));
    const row = panelRoot.querySelector('.superseded-statements > li');
    expect(row?.querySelectorAll('a')).toHaveLength(0);
    expect(text(row?.querySelector('dd') ?? null)).toContain('Act 1');
  });

  it('F1 an unavailable read says so and never reads as none', () => {
    showPanel(active({ kind: 'unavailable' }, { kind: 'unavailable' }));
    const { TEXT } = messages.current;
    expect([...panelRoot.querySelectorAll('.records-unavailable')].map(text)).toEqual([
      TEXT.scopeUnavailable(),
      TEXT.supersededUnavailable(),
    ]);
    expect(panelRoot.querySelector('[data-scope-exclusions]')).toBeNull();
    expect(panelRoot.querySelector('[data-superseded-group]')).toBeNull();
  });

  it('F1 loading shows nothing', () => {
    showPanel(active({ kind: 'loading' }, { kind: 'loading' }));
    expect(
      panelRoot.querySelector(
        '[data-scope-exclusions], [data-superseded-group], .records-unavailable',
      ),
    ).toBeNull();
  });

  it.each([null, '2022-12-28'])('D2 the answer states its own date: %s', (runDate) => {
    showPanel(active(ready(CONDITIONS), ready([])), runDate);
    const answerDate = panelRoot.querySelector('[data-answer-date]');
    expect(answerDate?.getAttribute('data-answer-date')).toBe(runDate ?? '');
    expect(text(answerDate)).toBe(messages.current.TEXT.answerDate(runDate));
  });

  it('I1 renders the scope line and the group heading in Japanese', () => {
    locale.set('ja');
    showPanel(active(ready(CONDITIONS), ready([statement(1, false)])));
    const { TEXT } = messages.current;
    expect(text(panelRoot.querySelector('[data-scope-exclusions] summary'))).toBe(
      TEXT.scopeLine([SICKLE, HOSPITAL], 1),
    );
    expect(text(panelRoot.querySelector('[data-superseded-group] h3'))).toBe(
      TEXT.supersededHeading(false),
    );
  });
});

class SilentChat implements ChatClient {
  turn(): Promise<TurnEnd> {
    return Promise.resolve('done');
  }
  result(): Promise<boolean> {
    return Promise.resolve(true);
  }
}

describe('n3 date control and proof context — page', () => {
  let root: HTMLElement;
  let app: ReturnType<typeof mount> | undefined;
  let demo: DemoController;
  let chat: ChatController;
  const input = (): HTMLInputElement => {
    const found = root.querySelector<HTMLInputElement>('[data-action="evaluation-date"]');
    if (found === null) throw new Error('no evaluation-date control');
    return found;
  };
  const setDate = (value: string, badInput = false): void => {
    const field = input();
    field.value = value;
    Object.defineProperty(field, 'validity', { configurable: true, value: { badInput } });
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    flushSync();
  };
  const alertText = (): string => text(root.querySelector('.evaluation-date .date-alert'));

  beforeEach(async () => {
    locale.set('en');
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 404 })));
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      },
    );
    root = document.createElement('div');
    document.body.append(root);
    demo = new DemoController(makeEngine().engine);
    chat = new ChatController({ host: demo, client: new SilentChat() });
    app = mount(App, { target: root, props: { controller: demo, chat } });
    flushSync();
    await vi.waitFor(() => expect(demo.state.kind).toBe('idle'));
  });
  afterEach(async () => {
    if (app !== undefined) await unmount(app);
    chat.dispose();
    demo.dispose();
    root.remove();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('D1 a real day sets the date, an impossible or half-typed one keeps it, a clear removes it', () => {
    const { TEXT } = messages.current;
    setDate('2022-12-28');
    expect(demo.evaluationDate).toBe('2022-12-28');
    expect(alertText()).toBe('');
    // A date field holds no impossible or half-typed day: it reads '' with badInput set.
    setDate('', true);
    expect(demo.evaluationDate).toBe('2022-12-28');
    expect(alertText()).toBe(TEXT.evaluationDateInvalid());
    expect(input().getAttribute('aria-invalid')).toBe('true');
    // A browser without a date field falls back to text, where the raw string arrives.
    input().type = 'text';
    setDate('2022-02-30');
    expect(demo.evaluationDate).toBe('2022-12-28');
    expect(alertText()).toBe(TEXT.evaluationDateInvalid());
    input().type = 'date';
    setDate('');
    expect(demo.evaluationDate).toBeNull();
    expect(alertText()).toBe('');
  });

  it("D2 a changed page date is noted outside the shown answer's own date", async () => {
    setDate('2022-12-28');
    demo.select(OUD);
    await demo.run();
    flushSync();
    await vi.waitFor(() => expect(root.querySelector('[data-answer-date]')).not.toBeNull());
    const answerDate = root.querySelector('[data-answer-date]') as HTMLElement;
    const before = text(answerDate);
    setDate('2022-12-30');
    const status = root.querySelector('.evaluation-date .date-status');
    expect(text(status)).toBe(messages.current.TEXT.dateChanged('2022-12-28'));
    expect(answerDate.contains(status)).toBe(false);
    expect(text(answerDate)).toBe(before);
  });

  it("P1 a dated run's proof shows its run-context step; an undated one shows none", async () => {
    setDate('2022-12-28');
    demo.select(OUD);
    await demo.run();
    await vi.waitFor(() => expect(demo.provenance.kind).toBe('ready'));
    flushSync();
    expect(root.querySelector('[data-proof-context]')?.getAttribute('data-proof-context')).toBe(
      'evaluation_date(20221228)',
    );
    setDate('');
    await demo.run();
    await vi.waitFor(() => expect(demo.provenance.kind).toBe('ready'));
    flushSync();
    expect(root.querySelector('[data-proof-context]')).toBeNull();
  });
});
