// Public App over the declared DemoEngine fake; record inputs derive from verified bag bytes.
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';

import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../src/App.svelte';
import { ChatController } from '../src/chat/ChatController.svelte.js';
import type { ChatClient, TurnEnd } from '../src/chat/client.js';
import type { ChatEvent } from '../src/chat/events.js';
import { DemoController, type DemoEngine } from '../src/demo/DemoController.svelte.js';
import { locale } from '../src/i18n/locale.svelte.js';
import { QUESTION_IDS, type QuestionId } from '../src/questions/catalog.js';

import { ROOT, supersessionRecords } from './acceptance-gi-bag.js';
import { AcceptanceEngine } from './acceptance-gi-fake.js';

const scrollDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
const generated = join(ROOT, 'kb/generated');
const assetPaths = readdirSync(generated, { recursive: true }).map(String);
const payloadFetch = (input: RequestInfo | URL): Promise<Response> => {
  const href = input instanceof Request ? input.url : String(input);
  const name = basename(new URL(href, 'http://localhost').pathname);
  const relative = assetPaths.find((path) => basename(path) === name);
  if (relative === undefined)
    return Promise.resolve(new Response(`unserved acceptance asset: ${name}`, { status: 404 }));
  const bytes = readFileSync(join(generated, relative));
  if (name.includes('corpus-index')) {
    const index = JSON.parse(bytes.toString('utf8')) as {
      schemaVersion: number;
      documents: { id: string }[];
    };
    // A6 concerns one document's marks; list enumeration belongs to characterization.
    const document = index.documents.find(({ id }) => id === 'cdc2022-opioid-rec12-imp08');
    if (document === undefined)
      throw new Error('superseded corpus document missing from fixture index');
    return Promise.resolve(
      new Response(JSON.stringify({ ...index, documents: [document] }), { status: 200 }),
    );
  }
  return Promise.resolve(new Response(new Uint8Array(bytes), { status: 200 }));
};
const text = (node: Node | null): string => node?.textContent?.replace(/\s+/gu, ' ').trim() ?? '';
let root: HTMLElement;
let app: ReturnType<typeof mount>;
let demo: DemoController;
let engine: AcceptanceEngine;
let chat: ChatController;
interface ScriptedTurn {
  events: readonly ChatEvent[];
}
let replay: ScriptedTurn[];
class ScriptedChat implements ChatClient {
  async turn(
    _message: string,
    _conversation: string | undefined,
    onEvent: (event: ChatEvent) => void | Promise<void>,
    signal: AbortSignal,
  ): Promise<TurnEnd> {
    const turn = replay.shift();
    if (turn === undefined) throw new Error('acceptance replay exhausted');
    for (const event of turn.events) {
      if (signal.aborted) throw new DOMException('aborted', 'AbortError');
      await onEvent(event);
    }
    return 'done';
  }
  result(): Promise<boolean> {
    return Promise.resolve(true);
  }
}
const one = <T extends Element = HTMLElement>(selector: string, within: ParentNode = root): T => {
  const nodes = within.querySelectorAll<T>(selector);
  expect(nodes.length, selector).toBe(1);
  return nodes[0]!;
};
const click = (node: Element): void => {
  if (!(node instanceof HTMLElement)) throw new Error('acceptance control is not an HTMLElement');
  node.click();
  flushSync();
};
const setDate = (value: string): void => {
  const input = one<HTMLInputElement>('[data-action="evaluation-date"]');
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  flushSync();
};
const run = async (id: QuestionId): Promise<void> => {
  demo.select(id);
  await demo.run();
  flushSync();
  await vi.waitFor(() => expect(demo.state.kind).toBe('settled'));
};
const struck = (group: Element): string =>
  [...group.querySelectorAll('*')]
    .filter(
      (node) =>
        node.matches('s,del') ||
        /line-through/u.test(
          `${getComputedStyle(node).textDecoration} ${getComputedStyle(node).textDecorationLine}`,
        ),
    )
    .map(text)
    .join(' ');
const assertRecords = (group: Element, derived: boolean): void => {
  expect(group.getAttribute('data-derived')).toBe(String(derived));
  expect(group.querySelectorAll('[data-superseded-date]')).toHaveLength(supersessionRecords.length);
  const reading = text(group);
  for (const record of supersessionRecords) {
    expect(reading).toContain(record.text);
    expect(reading).toContain(record.citation);
    expect(reading).toContain(record.date);
    expect(group.querySelector(`a[href="${record.url}"]`)).not.toBeNull();
    if (derived) expect(struck(group)).not.toContain(record.text);
    else expect(struck(group)).toContain(record.text);
  }
  expect(reading).toMatch(/controlled.language/iu);
  expect(reading).toMatch(derived ? /derived.*evaluation/iu : /no longer apply/iu);
};

beforeEach(async () => {
  locale.set('en');
  replay = [];
  vi.stubGlobal('fetch', payloadFetch);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    },
  );
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: () => undefined,
  });
  root = document.createElement('div');
  document.body.append(root);
  engine = new AcceptanceEngine();
  demo = new DemoController(engine as unknown as DemoEngine);
  chat = new ChatController({ host: demo, client: new ScriptedChat() });
  app = mount(App, { target: root, props: { controller: demo, chat } });
  flushSync();
  await vi.waitFor(() => expect(demo.state.kind).toBe('idle'), { timeout: 20_000 });
}, 30_000);
afterEach(async () => {
  if (app !== undefined) await unmount(app);
  chat?.dispose();
  demo?.dispose();
  root?.remove();
  if (scrollDescriptor === undefined)
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  else Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollDescriptor);
  vi.unstubAllGlobals();
  locale.set('en');
  localStorage.clear();
});

describe('gi acceptance A4 — answer scope and retained evaluation context', () => {
  it.each(QUESTION_IDS)(
    'A4.1 shows the exclusion line on answer %s without asserting the converse',
    async (id) => {
      await run(id);
      await vi.waitFor(() => expect(root.querySelector('[data-scope-exclusions]')).not.toBeNull());
      const scope = one('[data-scope-exclusions]');
      expect(text(scope)).toMatch(/(?:recommendations?|guideline).*do(?:es)? not apply/iu);
      expect(text(scope)).not.toMatch(
        /(?:otherwise|all other|everyone else|in every other case).*appl/iu,
      );
      const expansion = one<HTMLDetailsElement>('details', scope);
      expect(expansion.querySelector('summary')).not.toBeNull();
      expansion.open = true;
      flushSync();
      expect(text(expansion)).not.toBe('');
      expect(one('[data-answer-date]').getAttribute('data-answer-date')).toBe('');
      expect(engine.scopeDates).toContain(null);
    },
  );

  it('A4.2 shows the three family statements struck by default with every source, date and controlled-language label', async () => {
    await run('opioid-use-disorder-treatment');
    await vi.waitFor(() => assertRecords(one('[data-superseded-group]'), false));
  });

  it('A4.3 derives the same three before the boundary, retains their facts lines, and keeps the answer own date when the page date changes', async () => {
    setDate('2022-12-28');
    await run('opioid-use-disorder-treatment');
    await vi.waitFor(() => assertRecords(one('[data-superseded-group]'), true));
    const answer = one('[data-answer-date]');
    expect(answer.getAttribute('data-answer-date')).toBe('2022-12-28');
    const reading = text(answer);
    setDate('2022-12-30');
    expect(answer.getAttribute('data-answer-date')).toBe('2022-12-28');
    expect(text(answer)).toBe(reading);
    await vi.waitFor(() => assertRecords(one('[data-superseded-group]'), true));
    await run('opioid-use-disorder-treatment');
    await vi.waitFor(() => assertRecords(one('[data-superseded-group]'), false));
    expect(one('[data-answer-date]').getAttribute('data-answer-date')).toBe('2022-12-30');
  });

  it.each(['2022-12-29', '2022-12-30'])(
    'A4.4 keeps the superseded statements struck on/after %s',
    async (value) => {
      setDate(value);
      await run('opioid-use-disorder-treatment');
      await vi.waitFor(() => assertRecords(one('[data-superseded-group]'), false));
      expect(one('[data-answer-date]').getAttribute('data-answer-date')).toBe(value);
    },
  );
});

const kbTurn = (id: string): ScriptedTurn => ({
  events: [
    { type: 'conversation', id },
    { type: 'query', call: `q-${id}`, goal: 'guideline_supersession(D,S,R,T)' },
    {
      type: 'answer',
      text: JSON.stringify({
        segments: supersessionRecords.map((record) => ({
          text: `${record.text} Superseded ${record.date} · ${record.citation}`,
          source: 'kb',
          queries: [`q-${id}`],
          urls: [],
        })),
      }),
    },
    { type: 'done' },
  ],
});

describe('gi acceptance A5 — chat captures the turn date and shares the exclusion reading', () => {
  it('A5.1 shows the exclusion line under a KB reply and keeps its own date after the page changes', async () => {
    replay.push(kbTurn('acceptance-one'), kbTurn('acceptance-two'));
    setDate('2022-12-28');
    await chat.submit('What statements have been superseded?');
    flushSync();
    const turn = one('[data-evaluation-date="2022-12-28"]');
    expect(turn.querySelector('[data-scope-exclusions]')).not.toBeNull();
    for (const record of supersessionRecords) expect(text(turn)).toContain(record.text);
    const card = one('[data-chat-card="q-acceptance-one"]', turn);
    expect(text(card)).toContain('guideline_supersession(D,S,R,T)');
    expect(text(card)).toContain('2022-12-28');
    expect(text(card)).not.toContain('clinical_run(');
    expect(engine.queryDates).toEqual(['2022-12-28']);
    expect(engine.scopeDates).toContain('2022-12-28');
    const before = text(turn);
    setDate('2022-12-30');
    expect(turn.getAttribute('data-evaluation-date')).toBe('2022-12-28');
    expect(text(turn)).toBe(before);
    await chat.submit('What statements have been superseded now?');
    flushSync();
    expect(
      one('[data-evaluation-date="2022-12-30"]').querySelector('[data-scope-exclusions]'),
    ).not.toBeNull();
    expect(turn.getAttribute('data-evaluation-date')).toBe('2022-12-28');
    expect(engine.queryDates).toEqual(['2022-12-28', '2022-12-30']);
    expect(engine.scopeDates).toContain('2022-12-30');
  });

  it.each(['model', 'web', 'mixed'] as const)(
    'A5.2 shows no exclusion line for %s parts without KB',
    async (kind) => {
      const url = supersessionRecords[0]?.url;
      if (url === undefined) throw new Error('supersession URL missing from bag oracle');
      const segments = [
        ...(kind === 'web'
          ? []
          : [{ text: 'A model-only explanation.', source: 'model', queries: [], urls: [] }]),
        ...(kind === 'model'
          ? []
          : [{ text: 'A web explanation.', source: 'web', queries: [], urls: [url] }]),
      ];
      replay.push({
        events: [
          { type: 'conversation', id: `acceptance-${kind}` },
          {
            type: 'search',
            query: 'superseding law',
            opened: undefined,
            results: [
              { url, title: 'Superseding law', domain: 'govinfo.gov', snippet: 'The law.' },
            ],
          },
          { type: 'answer', text: JSON.stringify({ segments }) },
          { type: 'done' },
        ],
      });
      await chat.submit('Explain the demo.');
      flushSync();
      const turn = one('[data-evaluation-date=""]');
      for (const segment of segments) expect(text(turn)).toContain(segment.text);
      expect(turn.querySelector('[data-scope-exclusions]')).toBeNull();
    },
  );
});

describe('gi acceptance A6 — corpus supersession marks stay independent of evaluation date', () => {
  it('A6.1 names all three statements, their law, URL and fixed date in the corpus', async () => {
    click(one('[data-action="browse-corpus"]'));
    let button: HTMLButtonElement | undefined;
    await vi.waitFor(() => {
      button = [...root.querySelectorAll<HTMLButtonElement>('[data-action="open-document"]')].find(
        (node) => node.getAttribute('aria-label')?.includes('cdc2022-opioid-rec12-imp08'),
      );
      expect(button).toBeDefined();
    });
    click(button!);
    await vi.waitFor(() =>
      expect(root.querySelectorAll('[data-superseded-sentence]')).toHaveLength(3),
    );
    const marks = [...root.querySelectorAll('[data-superseded-sentence]')];
    for (const record of supersessionRecords) {
      const mark = marks.find((node) => text(node).includes(record.text));
      expect(mark, record.text).toBeDefined();
      expect(text(mark ?? null)).toContain(record.citation);
      expect(text(mark ?? null)).toContain(record.date);
      expect(mark?.querySelector(`a[href="${record.url}"]`)).not.toBeNull();
    }
    const reading = marks.map(text);
    for (const date of ['2022-12-28', '2022-12-29', '2022-12-30', '']) {
      setDate(date);
      expect([...root.querySelectorAll('[data-superseded-sentence]')].map(text)).toEqual(reading);
    }
  });
});
