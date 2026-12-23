// @vitest-environment jsdom
// n5 (`.agent/contracts/n5.md`): the corpus browser's superseded marks, D1–D11 — when the records
// are read (R2), the statement and list marks (M1, M2), and that a read which could not answer
// never reads as "no superseded statement" (F1).

import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DemoController, type DemoEngine } from '../src/demo/DemoController.svelte.js';
import type { BootOutcome } from '../src/engine/client.js';
import { locale, messages } from '../src/i18n/locale.svelte.js';
import CorpusBrowser from '../src/provenance/CorpusBrowser.svelte';
import type { EvidenceDocument } from '../src/provenance/model.js';
import type { RenderedPage } from '../src/provenance/pdf-viewer.js';
import { controllerSource, type SupersessionSource } from '../src/provenance/superseded.js';
import type { SupersessionRecord, SupersessionsOutcome } from '../src/questions/records.js';
import type { AnswerResult } from '../src/questions/service.js';

import { EVIDENCE_FIXTURE } from './provenance-fixture.js';

// jsdom has no canvas: the lazily imported viewer is stood in for, as in the ladder suite.
const renderPage = vi.hoisted(() =>
  vi.fn(async (_surface: HTMLElement, _url: string, page: number): Promise<RenderedPage> =>
    Promise.resolve({ page, located: { coverage: 'whole', items: [0] } }),
  ),
);
vi.mock('../src/provenance/pdf-viewer.js', () => ({ renderPage }));

// Real document ids: the evidence resolver maps an id to its hashed asset.
const MARKED = 'cdc2022-opioid-rec12-imp08';
const OTHER = 'cdc2022-opioid-rec01';
const PLAIN = EVIDENCE_FIXTURE.id;
const SENTENCES = [
  { number: 1, text: 'A clinician should offer the first treatment.' },
  { number: 2, text: 'A clinician should record the second step.' },
  { number: 3, text: 'A clinician should arrange the third visit.' },
];
const EVIDENCE: EvidenceDocument[] = [
  {
    ...EVIDENCE_FIXTURE,
    id: MARKED,
    ace: { text: SENTENCES.map(({ text }) => text).join(' '), sentences: SENTENCES },
  },
  { ...EVIDENCE_FIXTURE, id: OTHER },
  EVIDENCE_FIXTURE,
];
const INDEX = {
  schemaVersion: 1,
  documents: [OTHER, PLAIN, MARKED].map((id, index) => ({
    id,
    label: 'unreviewed',
    region: { id: `R-${String(index)}`, page: 10 + index, section: `Section ${String(index)}` },
  })),
};

const ACT = {
  citation: 'Example Appropriations Act, 2023, section 1262',
  url: 'https://example.test/act#section-1262',
  date: '2022-12-29',
};
const RULE = {
  citation: 'Earlier example rule',
  url: 'https://example.test/rule',
  date: '2021-01-05',
};
// Out of order and with one record twice: the reading owes nothing to the order of the read.
const RECORDS: SupersessionRecord[] = [
  { document: MARKED, sentence: 3, ...ACT },
  { document: MARKED, sentence: 1, ...ACT },
  { document: OTHER, sentence: 1, ...ACT },
  { document: MARKED, sentence: 1, ...RULE },
  { document: MARKED, sentence: 1, ...ACT },
];
const answered = (records: SupersessionRecord[] = RECORDS): SupersessionsOutcome => ({
  kind: 'supersessions',
  goal: 'clinical_supersessions(Records)',
  records,
});
const NOTICE =
  'The superseded marks could not be shown. A statement without a mark can still be superseded.';

type Read = SupersessionSource['read'];
const sourceOf = (read: Read, engine: SupersessionSource['engine'] = 'ready') => ({
  engine,
  read: vi.fn(read),
});
type FakeSource = ReturnType<typeof sourceOf>;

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

let cleanup: (() => void) | undefined;
let controller: DemoController | undefined;

const render = (props: { source?: SupersessionSource } = {}): HTMLElement => {
  const host = document.createElement('div');
  document.body.append(host);
  const app = mount(CorpusBrowser, { target: host, props });
  flushSync();
  cleanup = () => {
    void unmount(app);
    host.remove();
  };
  return host;
};

const serve = (): void => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const href = String(url);
      const body = href.includes('corpus-index')
        ? INDEX
        : EVIDENCE.find(({ id }) => href.includes(`/${id}.json`));
      return Promise.resolve(
        body === undefined
          ? new Response('unserved', { status: 404 })
          : new Response(JSON.stringify(body), { status: 200 }),
      );
    }),
  );
};

const click = (element: Element | null | undefined): void => {
  if (!(element instanceof HTMLElement)) throw new Error('control is missing');
  element.click();
  flushSync();
};
const rows = (root: HTMLElement): string[] =>
  [...root.querySelectorAll('.documents li code')].map((code) => code.textContent);
const row = (root: HTMLElement, id: string): Element | undefined =>
  [...root.querySelectorAll('.documents li')].find(
    (item) => item.querySelector('code')?.textContent === id,
  );
const rowMark = (root: HTMLElement, id: string): string | undefined =>
  row(root, id)?.querySelector('[data-superseded-document]')?.textContent;
const texts = (root: ParentNode, selector: string): string[] =>
  [...root.querySelectorAll(selector)].map((node) => node.textContent);
const notices = (root: ParentNode): string[] => texts(root, '[data-superseded-unavailable]');
const summary = (root: HTMLElement): string | undefined =>
  root.querySelector('[data-superseded-summary]')?.textContent;
const toggle = (root: HTMLElement): Element | null =>
  root.querySelector('[data-action="filter-superseded"]');

const browse = async (root: HTMLElement): Promise<void> => {
  click(root.querySelector('[data-action="browse-corpus"]'));
  await vi.waitFor(() => {
    expect(rows(root)).toHaveLength(3);
  });
};
const openDocument = async (root: HTMLElement, id: string): Promise<void> => {
  click(root.querySelector(`[data-action="open-document"][aria-label="Open ${id}"]`));
  await vi.waitFor(() => {
    expect(root.querySelector('.corpus-document h3')?.textContent).toBe(id);
    expect(root.querySelector('.corpus-document blockquote')).not.toBeNull();
  });
};
const items = async (root: HTMLElement, count: number): Promise<Element[]> => {
  await vi.waitFor(() => {
    expect(root.querySelectorAll('[data-superseded-sentence]')).toHaveLength(count);
  });
  return [...root.querySelectorAll('[data-superseded-sentence]')];
};
const lines = (item: Element | undefined) =>
  [...(item?.querySelectorAll('dd') ?? [])].map((line) => ({
    date: line.querySelector('[data-superseded-date]')?.textContent,
    citation: line.querySelector('a')?.textContent,
    url: line.querySelector('a')?.getAttribute('href'),
  }));
const noListMarks = (root: HTMLElement): void => {
  expect(summary(root)).toBeUndefined();
  expect(toggle(root)).toBeNull();
  expect(root.querySelector('[data-superseded-document]')).toBeNull();
};

const CONTRACT = { schemaVersion: 1, documents: 492 };
class BootEngine implements DemoEngine {
  readonly booted = deferred<BootOutcome>();
  readonly reads: Deferred<SupersessionsOutcome>[] = [];
  boot(): Promise<BootOutcome> {
    return this.booted.promise;
  }
  ask(): Promise<AnswerResult> {
    return new Promise<AnswerResult>(() => undefined);
  }
  supersessions(): Promise<SupersessionsOutcome> {
    const result = deferred<SupersessionsOutcome>();
    this.reads.push(result);
    return result.promise;
  }
  dispose(): void {}
}

afterEach(() => {
  cleanup?.();
  cleanup = undefined;
  controller?.dispose();
  controller = undefined;
  locale.set('en');
  vi.unstubAllGlobals();
  renderPage.mockClear();
});

describe('corpus browser: superseded marks', () => {
  it('D1 reads once, after Browse, for the list and every opened document', async () => {
    serve();
    const source = sourceOf(() => Promise.resolve(answered()));
    const root = render({ source });
    await tick();
    expect(source.read).not.toHaveBeenCalled();

    await browse(root);
    await vi.waitFor(() => {
      expect(summary(root)).toBeDefined();
    });
    expect(source.read).toHaveBeenCalledTimes(1);
    // M3: the read takes its abort signal and nothing else — no evaluation date reaches it.
    expect(source.read.mock.calls[0]).toHaveLength(1);
    expect(source.read.mock.calls[0]?.[0]).toBeInstanceOf(AbortSignal);

    await openDocument(root, MARKED);
    await items(root, 2);
    await openDocument(root, PLAIN);
    await openDocument(root, MARKED);
    await items(root, 2);
    expect(source.read).toHaveBeenCalledTimes(1);
  });

  it('D2 waits for a booting engine, then reads', async () => {
    serve();
    const engine = new BootEngine();
    controller = new DemoController(engine);
    const root = render({ source: controllerSource(controller) });
    await browse(root);
    await tick();
    expect(engine.reads).toHaveLength(0);
    expect(notices(root)).toEqual([]);
    noListMarks(root);

    engine.booted.resolve({ kind: 'booted', contract: CONTRACT });
    await vi.waitFor(() => {
      expect(engine.reads).toHaveLength(1);
    });
    engine.reads[0]?.resolve(answered());
    await vi.waitFor(() => {
      expect(summary(root)).toBe(
        'The knowledge base records 3 superseded statements in 2 documents.',
      );
    });
    expect(engine.reads).toHaveLength(1);
  });

  it('D2 an engine that failed to boot is never asked, and the marks read as unavailable', async () => {
    serve();
    const engine = new BootEngine();
    controller = new DemoController(engine);
    const root = render({ source: controllerSource(controller) });
    await browse(root);
    engine.booted.resolve({ kind: 'error', error: { code: 'boot', message: 'no saved state' } });
    await vi.waitFor(() => {
      expect(notices(root)).toEqual([NOTICE]);
    });
    expect(engine.reads).toHaveLength(0);
    noListMarks(root);
  });

  it('D3 marks each superseded sentence of an opened document, in sentence order', async () => {
    serve();
    const root = render({ source: sourceOf(() => Promise.resolve(answered())) });
    await browse(root);
    await openDocument(root, MARKED);
    const [first, third] = await items(root, 2);
    expect(texts(root, '[data-superseded-sentence] > s')).toEqual([
      SENTENCES[0]?.text,
      SENTENCES[2]?.text,
    ]);
    expect(first?.getAttribute('data-superseded-sentence')).toBe('1');
    expect(third?.getAttribute('data-superseded-sentence')).toBe('3');
    // One line per distinct record, by date then citation: the repeated record shows once.
    expect(lines(first)).toEqual([RULE, ACT]);
    expect(lines(third)).toEqual([ACT]);
    expect(texts(root, '[data-superseded-sentence] dt')).toEqual([
      'Superseded',
      'Superseded',
      'Superseded',
    ]);
    for (const link of root.querySelectorAll('[data-superseded-sentence] a')) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noreferrer');
    }
    const panel = root.querySelector('.corpus-document');
    expect(panel?.querySelector('h4')?.textContent).toBe('Superseded statements');
    expect(panel?.textContent).toContain(
      "Each statement below is quoted as the knowledge base's controlled-language sentence.",
    );
    expect(panel?.textContent).toContain('this list does not depend on the evaluation date');
    expect(panel?.textContent).not.toContain(SENTENCES[1]?.text);
    expect(notices(root)).toEqual([]);

    // A document no record names carries no block at all.
    await openDocument(root, PLAIN);
    const plain = root.querySelector('.corpus-document');
    expect(plain?.querySelector('[data-superseded-sentence]')).toBeNull();
    expect(plain?.querySelector('h4')).toBeNull();
    expect(plain?.textContent).not.toContain('controlled-language sentence');
    expect(notices(root)).toEqual([]);
  });

  it('D3 a law whose address is no web address shows as text, never as a link', async () => {
    serve();
    const hostile = { document: MARKED, sentence: 1, ...ACT, url: 'javascript:alert(1)' };
    const root = render({ source: sourceOf(() => Promise.resolve(answered([hostile]))) });
    await browse(root);
    await openDocument(root, MARKED);
    const [first] = await items(root, 1);
    expect(first?.querySelectorAll('a')).toHaveLength(0);
    expect(first?.querySelector('dd')?.textContent).toContain(ACT.citation);
  });

  it('D4 marks the list rows, states the totals and narrows the list on request', async () => {
    serve();
    const root = render({ source: sourceOf(() => Promise.resolve(answered())) });
    await browse(root);
    await vi.waitFor(() => {
      expect(summary(root)).toBe(
        'The knowledge base records 3 superseded statements in 2 documents.',
      );
    });
    expect(rowMark(root, MARKED)).toBe('2 superseded statements');
    expect(rowMark(root, OTHER)).toBe('1 superseded statement');
    expect(rowMark(root, PLAIN)).toBeUndefined();

    expect(toggle(root)?.textContent).toBe('Show only documents with superseded statements');
    expect(toggle(root)?.getAttribute('aria-pressed')).toBe('false');
    click(toggle(root));
    expect(toggle(root)?.getAttribute('aria-pressed')).toBe('true');
    expect(rows(root)).toEqual([OTHER, MARKED]);
    expect(root.querySelector('.shown')?.textContent).toBe('Showing 2 of 3 documents.');

    // The toggle composes with the text filter in both states.
    const input = root.querySelector('input');
    if (input === null) throw new Error('filter is missing');
    input.value = 'rec01';
    input.dispatchEvent(new Event('input'));
    flushSync();
    expect(rows(root)).toEqual([OTHER]);
    click(toggle(root));
    expect(toggle(root)?.getAttribute('aria-pressed')).toBe('false');
    expect(rows(root)).toEqual([OTHER, PLAIN]);
  });

  it('D5 an answered read with no record shows no mark and no notice', async () => {
    serve();
    const source = sourceOf(() => Promise.resolve(answered([])));
    const root = render({ source });
    await browse(root);
    await vi.waitFor(() => {
      expect(source.read).toHaveBeenCalledTimes(1);
    });
    await tick();
    flushSync();
    noListMarks(root);
    expect(notices(root)).toEqual([]);
    await openDocument(root, MARKED);
    await tick();
    flushSync();
    expect(root.querySelector('[data-superseded-sentence]')).toBeNull();
    expect(root.querySelector('.corpus-document h4')).toBeNull();
    expect(notices(root)).toEqual([]);
    expect(source.read).toHaveBeenCalledTimes(1);
  });

  const failure =
    (outcome: unknown): (() => FakeSource) =>
    () =>
      sourceOf(() => Promise.resolve(outcome as SupersessionsOutcome));
  it.each<{ name: string; source?: () => FakeSource; reads?: number }>([
    { name: 'no source' },
    {
      name: 'a failed engine',
      source: () => sourceOf(() => Promise.resolve(answered()), 'failed'),
      reads: 0,
    },
    { name: 'a read that ran nothing', source: () => sourceOf(() => undefined), reads: 2 },
    {
      name: 'a rejected read',
      source: () => sourceOf(() => Promise.reject(new Error('worker retired'))),
      reads: 2,
    },
    {
      name: 'a read that throws',
      source: () =>
        sourceOf(() => {
          throw new Error('no engine');
        }),
      reads: 2,
    },
    { name: 'a failure outcome', source: failure({ kind: 'failure' }), reads: 2 },
    {
      name: 'a limit outcome',
      source: failure({ kind: 'limit', limit: 'inference', solutions: [] }),
      reads: 2,
    },
    {
      name: 'a cancelled outcome',
      source: failure({ kind: 'cancelled', solutions: [] }),
      reads: 2,
    },
    {
      name: 'an error outcome',
      source: failure({
        kind: 'error',
        error: { code: 'decode', message: 'unexpected record list' },
      }),
      reads: 2,
    },
  ])(
    'D6 $name shows the notice above the list and in an opened document, and no mark',
    async ({ source, reads }) => {
      serve();
      const made = source?.();
      const root = render(made === undefined ? {} : { source: made });
      await browse(root);
      await vi.waitFor(() => {
        expect(notices(root)).toEqual([NOTICE]);
      });
      expect(root.querySelector('.corpus-document')).toBeNull();
      noListMarks(root);

      // Opening a document asks once more (R2), and the same answer shows the notice in both places.
      await openDocument(root, MARKED);
      await vi.waitFor(() => {
        expect(notices(root)).toEqual([NOTICE, NOTICE]);
      });
      expect(notices(root.querySelector('.corpus-document') ?? root)).toEqual([NOTICE]);
      expect(root.querySelector('[data-superseded-sentence]')).toBeNull();
      noListMarks(root);
      if (made !== undefined) expect(made.read).toHaveBeenCalledTimes(reads ?? 0);
    },
  );

  it('D6 an unavailable read shows the notice in an opened document whose evidence fails to load', async () => {
    serve();
    const root = render({ source: failure({ kind: 'failure' })() });
    await browse(root);
    await vi.waitFor(() => {
      expect(notices(root)).toEqual([NOTICE]);
    });
    // Every evidence request fails from here on; the list is already loaded.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.resolve(new Response('unserved', { status: 404 }))),
    );
    click(root.querySelector(`[data-action="open-document"][aria-label="Open ${MARKED}"]`));
    await vi.waitFor(() => {
      expect(root.querySelector('.corpus-document [role="alert"]')).not.toBeNull();
      expect(notices(root.querySelector('.corpus-document') ?? root)).toEqual([NOTICE]);
    });
    expect(root.querySelector('[data-superseded-sentence]')).toBeNull();
  });

  it('D7 a record naming a sentence the document lacks leaves that document without marks, and says so', async () => {
    serve();
    const source = sourceOf(() =>
      Promise.resolve(
        answered([
          { document: MARKED, sentence: 1, ...ACT },
          { document: MARKED, sentence: 9, ...ACT },
          { document: OTHER, sentence: 1, ...ACT },
        ]),
      ),
    );
    const root = render({ source });
    await browse(root);
    await vi.waitFor(() => {
      expect(summary(root)).toBe(
        'The knowledge base records 3 superseded statements in 2 documents.',
      );
    });
    expect(notices(root)).toEqual([]);
    await openDocument(root, MARKED);
    await vi.waitFor(() => {
      expect(notices(root.querySelector('.corpus-document') ?? root)).toEqual([NOTICE]);
    });
    expect(notices(root)).toEqual([NOTICE]);
    expect(root.querySelector('[data-superseded-sentence]')).toBeNull();
    expect(root.querySelector('.corpus-document h4')).toBeNull();

    // The defect is that document's alone: another one keeps its marks.
    await openDocument(root, OTHER);
    await items(root, 1);
    expect(notices(root)).toEqual([]);
    expect(source.read).toHaveBeenCalledTimes(1);
  });

  it('D8 a read in flight shows nothing, then its marks', async () => {
    serve();
    const pending = deferred<SupersessionsOutcome>();
    const source = sourceOf(() => pending.promise);
    const root = render({ source });
    await browse(root);
    await vi.waitFor(() => {
      expect(source.read).toHaveBeenCalledTimes(1);
    });
    await openDocument(root, MARKED);
    await tick();
    flushSync();
    noListMarks(root);
    expect(notices(root)).toEqual([]);
    expect(root.querySelector('[data-superseded-sentence]')).toBeNull();

    pending.resolve(answered());
    await items(root, 2);
    expect(summary(root)).toBe(
      'The knowledge base records 3 superseded statements in 2 documents.',
    );
    expect(source.read).toHaveBeenCalledTimes(1);
  });

  it('D9 asks again when the reader next opens a document after an unavailable read', async () => {
    serve();
    const answers: SupersessionsOutcome[] = [{ kind: 'failure' }, answered()];
    const source = sourceOf(() => Promise.resolve(answers.shift() ?? { kind: 'failure' }));
    const root = render({ source });
    await browse(root);
    await vi.waitFor(() => {
      expect(notices(root)).toEqual([NOTICE]);
    });
    expect(source.read).toHaveBeenCalledTimes(1);

    await openDocument(root, MARKED);
    await items(root, 2);
    expect(source.read).toHaveBeenCalledTimes(2);
    expect(notices(root)).toEqual([]);
    expect(rowMark(root, MARKED)).toBe('2 superseded statements');
  });

  it('D10 unmounting aborts a read in flight, and its late answer changes nothing', async () => {
    serve();
    const pending = deferred<SupersessionsOutcome>();
    const source = sourceOf(() => pending.promise);
    const root = render({ source });
    await browse(root);
    await vi.waitFor(() => {
      expect(source.read).toHaveBeenCalledTimes(1);
    });
    const signal = source.read.mock.calls[0]?.[0];
    expect(signal?.aborted).toBe(false);
    cleanup?.();
    cleanup = undefined;
    expect(signal?.aborted).toBe(true);
    pending.resolve(answered());
    await tick();
    expect(root.querySelector('[data-superseded-summary]')).toBeNull();
    expect(source.read).toHaveBeenCalledTimes(1);
  });

  it('D11 renders every label in Japanese and leaves the statement, citation and date as they are', async () => {
    serve();
    locale.set('ja');
    const root = render({ source: sourceOf(() => Promise.resolve(answered())) });
    click(root.querySelector('[data-action="browse-corpus"]'));
    await vi.waitFor(() => {
      expect(summary(root)).toBe(
        '知識ベースは、2件の文書で3件の置き換えられた記述を記録しています。',
      );
    });
    expect(rowMark(root, MARKED)).toBe('置き換えられた記述2件');
    expect(toggle(root)?.textContent).toBe('置き換えられた記述のある文書だけを表示');
    click(
      root.querySelector(
        `[data-action="open-document"][aria-label="${messages.current.TEXT.corpusOpenDocument(MARKED)}"]`,
      ),
    );
    const [first] = await items(root, 2);
    const panel = root.querySelector('.corpus-document');
    expect(panel?.querySelector('h4')?.textContent).toBe('置き換えられた記述');
    expect(panel?.textContent).toContain(messages.current.DESCRIPTIONS.corpusSupersededNote);
    expect(messages.current.DESCRIPTIONS.corpusSupersededNote).toContain('評価日');
    expect(texts(root, '[data-superseded-sentence] dt')).toEqual([
      '置き換え',
      '置き換え',
      '置き換え',
    ]);
    expect(first?.querySelector('s')?.textContent).toBe(SENTENCES[0]?.text);
    expect(lines(first)).toEqual([RULE, ACT]);
  });

  it('D11 says in Japanese that the marks could not be shown', async () => {
    serve();
    locale.set('ja');
    const root = render({ source: sourceOf(() => undefined) });
    click(root.querySelector('[data-action="browse-corpus"]'));
    await vi.waitFor(() => {
      expect(notices(root)).toEqual([
        '置き換えの印を表示できませんでした。印のない記述も、置き換えられている可能性があります。',
      ]);
    });
  });
});
