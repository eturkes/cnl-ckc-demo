// @vitest-environment jsdom
// n4 (`.agent/contracts/n4.md`): the chat panel's turn date (T1, T2) and its rendered exclusion
// line (X1–X3), mounted over the real ChatController and a recorded turn.

import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ChatController, type ChatHost } from '../src/chat/ChatController.svelte.js';
import ChatPanel from '../src/chat/ChatPanel.svelte';
import { ReplayChatClient, type RecordedTurn } from '../src/chat/client.js';
import type { ChatEvent } from '../src/chat/events.js';
import type { QueryOutcome } from '../src/engine/client.js';
import type { RunContext } from '../src/engine/context.js';
import { EN } from '../src/i18n/en.js';
import { JA } from '../src/i18n/ja.js';
import { locale } from '../src/i18n/locale.svelte.js';
import type { ScopeCondition, ScopeOutcome } from '../src/questions/records.js';

const GOAL = 'clinical_scope(Conditions)';
const SPAN = 'a patient has a cancer-pain';
const CONDITIONS: ScopeCondition[] = [
  {
    id: 'doc-a:1',
    text: `If ${SPAN} then it is false that a recommendation applies to the patient.`,
    sources: [{ document: 'doc-a', sentence: 1 }],
  },
  {
    id: 'doc-b:2',
    text: 'No recommendation applies to a patient that receives a palliative-care.',
    sources: [
      { document: 'doc-b', sentence: 2 },
      { document: 'doc-c', sentence: 1 },
    ],
  },
];
const scoped = (): ScopeOutcome => ({ kind: 'scope', goal: GOAL, conditions: CONDITIONS });
const SOLVED: QueryOutcome = {
  kind: 'solutions',
  solutions: [{ bindings: { V: { kind: 'integer', value: 1n } }, display: { V: '1' } }],
};
const QUERY = 'guideline_schema_version(V)';
const KB_PART = { text: 'The KB says so.', source: 'kb', queries: ['q1'], urls: [] };
const MODEL_PART = { text: 'I think so.', source: 'model', queries: [], urls: [] };
const kbTurn = (message: string): RecordedTurn => ({
  message,
  events: [
    { type: 'conversation', id: 'c1' },
    { type: 'query', call: 'q1', goal: QUERY },
    { type: 'answer', text: JSON.stringify({ segments: [KB_PART, MODEL_PART] }) },
    { type: 'done' },
  ] satisfies ChatEvent[],
});
const modelTurn = (message: string): RecordedTurn => ({
  message,
  events: [
    { type: 'conversation', id: 'c1' },
    { type: 'answer', text: JSON.stringify({ segments: [MODEL_PART] }) },
    { type: 'done' },
  ] satisfies ChatEvent[],
});

type ScopeCall = NonNullable<ChatHost['scope']>;
class Host implements ChatHost {
  evaluationDate: string | null = null;
  /** What the scope read hands back; the default answers at once. */
  answer: ScopeCall = () => Promise.resolve(scoped());
  runGoal(): Promise<QueryOutcome> {
    return Promise.resolve(SOLVED);
  }
  scope(context: RunContext, signal?: AbortSignal): Promise<ScopeOutcome> | undefined {
    return this.answer(context, signal);
  }
}

let root: HTMLElement;
let panel: ReturnType<typeof mount> | undefined;
let chat: ChatController | undefined;
const open = (turns: readonly RecordedTurn[], host: ChatHost): ChatController => {
  chat = new ChatController({ client: new ReplayChatClient(turns), host });
  panel = mount(ChatPanel, { target: root, props: { chat } });
  flushSync();
  return chat;
};
beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(async () => {
  if (panel !== undefined) await unmount(panel);
  panel = undefined;
  chat?.dispose();
  chat = undefined;
  root.remove();
  locale.set('en');
});

const text = (element: Element): string => (element.textContent ?? '').replace(/\s+/gu, ' ').trim();
const all = (selector: string, within: ParentNode = root): Element[] => [
  ...within.querySelectorAll(selector),
];
const one = (selector: string, within: ParentNode = root): Element => {
  const found = all(selector, within);
  if (found.length !== 1) {
    throw new Error(`${selector}: expected 1 element, found ${String(found.length)}`);
  }
  return found[0] as Element;
};
const TURN = '[data-chat-role="assistant"]';
const say = async (controller: ChatController, message: string): Promise<void> => {
  await controller.submit(message);
  flushSync();
};

describe('chat panel: the turn keeps its date', () => {
  it('T1 each assistant turn carries the date of its sending, whatever the page date does later', async () => {
    const host = new Host();
    host.evaluationDate = '2022-12-28';
    const controller = open([kbTurn('one'), modelTurn('two'), kbTurn('three')], host);
    await say(controller, 'one');
    const first = one(TURN);
    expect(first.getAttribute('data-evaluation-date')).toBe('2022-12-28');
    const before = text(first);
    host.evaluationDate = null;
    await say(controller, 'two');
    host.evaluationDate = '2023-01-02';
    await say(controller, 'three');
    expect(all(TURN).map((turn) => turn.getAttribute('data-evaluation-date'))).toEqual([
      '2022-12-28',
      '',
      '2023-01-02',
    ]);
    expect(text(first)).toBe(before);
    for (const user of all('[data-chat-role="user"]')) {
      expect(user.hasAttribute('data-evaluation-date')).toBe(false);
    }
  });

  it.each([['2022-12-28'], [null]] as const)(
    'T2 a turn whose goal ran says its date (%s) at the turn and in the card, and never the wrapper',
    async (date) => {
      const host = new Host();
      host.evaluationDate = date;
      const controller = open([kbTurn('one')], host);
      await say(controller, 'one');
      const turn = one(TURN);
      const words = EN.TEXT.answerDate(date);
      expect(text(one('[data-chat-date]', turn))).toBe(words);
      const card = one('[data-chat-card="q1"]', turn);
      expect(text(card)).toContain(QUERY);
      expect(text(card)).toContain(words);
      expect(text(turn)).not.toContain('clinical_run(');
    },
  );

  it('T2 a turn without a card shows no date line and still carries its date', async () => {
    const host = new Host();
    host.evaluationDate = '2022-12-28';
    const controller = open([modelTurn('one')], host);
    await say(controller, 'one');
    const turn = one(TURN);
    expect(turn.getAttribute('data-evaluation-date')).toBe('2022-12-28');
    expect(all('[data-chat-date]', turn)).toEqual([]);
    expect(text(turn)).not.toContain(EN.TEXT.answerDate('2022-12-28'));
  });
});

describe('chat panel: the exclusion line under a KB reply', () => {
  it('X1 a ready read renders the line inside its turn: summary, note, each condition and its sources', async () => {
    const controller = open([kbTurn('one')], new Host());
    await say(controller, 'one');
    const turn = one(TURN);
    const line = one('[data-scope-exclusions]', turn);
    expect(text(one('summary', line))).toBe(EN.TEXT.scopeLine([SPAN, null], 0));
    expect(text(one('.scope-note', line))).toBe(EN.TEXT.scopeNote());
    const items = all('.scope-conditions li', line);
    expect(items).toHaveLength(2);
    const [templated, whole] = items as [Element, Element];
    expect(text(one('span.condition', templated))).toBe(SPAN);
    expect(text(one('q.condition', whole))).toBe(CONDITIONS[1]?.text);
    expect(items.map((item) => text(one('.condition-sources', item)))).toEqual(
      CONDITIONS.map(({ sources }) => EN.TEXT.scopeSources(sources)),
    );
    expect(all('.records-unavailable', turn)).toEqual([]);
  });

  it('X2 a reply without a KB part shows no line and no notice', async () => {
    const controller = open([modelTurn('one')], new Host());
    await say(controller, 'one');
    const turn = one(TURN);
    expect(text(turn)).toContain(MODEL_PART.text);
    expect(all('[data-scope-exclusions], .records-unavailable', turn)).toEqual([]);
  });

  it('X3 an unavailable read shows the notice, never an empty line', async () => {
    const host = new Host();
    host.answer = () => undefined;
    const controller = open([kbTurn('one')], host);
    await say(controller, 'one');
    const turn = one(TURN);
    expect(text(one('.records-unavailable', turn))).toBe(EN.TEXT.scopeUnavailable());
    expect(all('[data-scope-exclusions]', turn)).toEqual([]);
  });

  it('X3 a held read shows nothing on a turn already answered, then the line', async () => {
    const host = new Host();
    let release: ((outcome: ScopeOutcome) => void) | undefined;
    host.answer = () =>
      new Promise<ScopeOutcome>((resolve) => {
        release = resolve;
      });
    const controller = open([kbTurn('one')], host);
    const done = controller.submit('one');
    await vi.waitFor(() => {
      expect(release).toBeDefined();
    });
    flushSync();
    const turn = one(TURN);
    expect(turn.getAttribute('data-chat-state')).toBe('answered');
    expect(text(turn)).toContain(KB_PART.text);
    expect(all('[data-scope-exclusions], .records-unavailable', turn)).toEqual([]);
    release?.(scoped());
    await done;
    flushSync();
    expect(all('[data-scope-exclusions]', turn)).toHaveLength(1);
  });

  it('I1 the date line and the exclusion line follow the locale', async () => {
    const host = new Host();
    host.evaluationDate = '2022-12-28';
    const controller = open([kbTurn('one')], host);
    await say(controller, 'one');
    locale.set('ja');
    flushSync();
    const turn = one(TURN);
    expect(text(one('[data-chat-date]', turn))).toBe(JA.TEXT.answerDate('2022-12-28'));
    const line = one('[data-scope-exclusions]', turn);
    expect(text(one('summary', line))).toBe(JA.TEXT.scopeLine([SPAN, null], 0));
    expect(text(one('.scope-note', line))).toBe(JA.TEXT.scopeNote());
    expect(text(one('span.condition', line))).toBe(SPAN);
  });
});
