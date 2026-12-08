// n4 (`.agent/contracts/n4.md`): the chat's scope read — when a turn starts it, under which context,
// what each failure settles and who owns it (S1–S6) — and the controller read behind it (C1–C4).

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ChatController,
  type AssistantMessage,
  type ChatHost,
} from '../src/chat/ChatController.svelte.js';
import { ReplayChatClient, type RecordedTurn } from '../src/chat/client.js';
import type { ChatEvent } from '../src/chat/events.js';
import { DEMO_BUDGET, DemoController, type DemoEngine } from '../src/demo/DemoController.svelte.js';
import type { BootOutcome, QueryOutcome } from '../src/engine/client.js';
import type { RunContext } from '../src/engine/context.js';
import type { BudgetSpec } from '../src/engine/protocol.js';
import { QUESTION_IDS } from '../src/questions/catalog.js';
import type { ScopeCondition, ScopeOutcome } from '../src/questions/records.js';
import type { AnswerResult } from '../src/questions/service.js';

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

const GOAL = 'clinical_scope(Conditions)';
const CONDITIONS: ScopeCondition[] = [
  {
    id: 'doc-a:1',
    text: 'If a patient has a cancer-pain then it is false that a recommendation applies to the patient.',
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
const scoped = (conditions: ScopeCondition[] = CONDITIONS): ScopeOutcome => ({
  kind: 'scope',
  goal: GOAL,
  conditions,
});
const SOLVED: QueryOutcome = {
  kind: 'solutions',
  solutions: [{ bindings: { V: { kind: 'integer', value: 1n } }, display: { V: '1' } }],
};
const QUERY = 'guideline_schema_version(V)';

interface Segment {
  text: string;
  source: 'kb' | 'web' | 'model';
  queries: string[];
  urls: string[];
}
const KB_PART: Segment = { text: 'The KB says so.', source: 'kb', queries: ['q1'], urls: [] };
const MODEL_PART: Segment = { text: 'I think so.', source: 'model', queries: [], urls: [] };
const URL = 'https://example.test/law';
const WEB_PART: Segment = { text: 'The web says so.', source: 'web', queries: [], urls: [URL] };
const SEARCH: ChatEvent = {
  type: 'search',
  query: 'law',
  opened: undefined,
  results: [{ url: URL, title: 'Law', domain: 'example.test', snippet: 'The law.' }],
};
/** One recorded turn: a query unless `before` replaces it, then the answer. */
const turn = (
  message: string,
  segments: readonly Segment[] | undefined,
  before: readonly ChatEvent[] = [{ type: 'query', call: 'q1', goal: QUERY }],
): RecordedTurn => ({
  message,
  events: [
    { type: 'conversation', id: 'c1' },
    ...before,
    ...(segments === undefined
      ? []
      : [{ type: 'answer' as const, text: JSON.stringify({ segments }) }]),
    { type: 'done' },
  ],
});

type ScopeCall = NonNullable<ChatHost['scope']>;
/** A chat host whose scope read is held until the test settles it, unless `answer` replaces it. */
class Host implements ChatHost {
  evaluationDate: string | null = null;
  readonly goals: { goal: string; context: RunContext }[] = [];
  readonly reads: {
    context: RunContext;
    signal: AbortSignal | undefined;
    result: Deferred<ScopeOutcome>;
  }[] = [];
  answer: ScopeCall | undefined;
  runGoal(goal: string, context: RunContext): Promise<QueryOutcome> {
    this.goals.push({ goal, context });
    return Promise.resolve(SOLVED);
  }
  scope(context: RunContext, signal?: AbortSignal): Promise<ScopeOutcome> | undefined {
    const result = deferred<ScopeOutcome>();
    this.reads.push({ context, signal, result });
    return this.answer === undefined ? result.promise : this.answer(context, signal);
  }
}

const chats: ChatController[] = [];
const converse = (
  turns: readonly RecordedTurn[],
  host: ChatHost,
): { chat: ChatController; client: ReplayChatClient } => {
  const client = new ReplayChatClient(turns);
  const chat = new ChatController({ client, host });
  chats.push(chat);
  return { chat, client };
};
const replies = (chat: ChatController): AssistantMessage[] =>
  chat.messages.filter((message): message is AssistantMessage => message.role === 'assistant');
const reply = (chat: ChatController, at = -1): AssistantMessage => {
  const message = replies(chat).at(at);
  if (message === undefined) throw new Error('missing assistant message');
  return message;
};
const held = async (host: Host, count: number): Promise<void> => {
  await vi.waitFor(() => {
    expect(host.reads).toHaveLength(count);
  });
};

let demo: DemoController | undefined;
afterEach(() => {
  for (const chat of chats.splice(0)) chat.dispose();
  demo?.dispose();
  demo = undefined;
});

describe('chat scope read: the turn', () => {
  it("S1 reads once a KB-backed reply settles, under the turn's own context and outside its goals", async () => {
    const host = new Host();
    host.evaluationDate = '2022-12-28';
    const { chat, client } = converse([turn('one', [KB_PART, MODEL_PART])], host);
    let settled = false;
    const done = chat.submit('one').then(() => {
      settled = true;
    });
    await held(host, 1);
    expect(reply(chat).status).toBe('answered');
    expect(reply(chat).scope).toEqual({ kind: 'loading' });
    expect(chat.busy).toBe(false);
    const [read] = host.reads;
    expect(read?.context).toEqual({ evaluationDate: '2022-12-28' });
    expect(Object.isFrozen(read?.context)).toBe(true);
    expect(read?.context).toBe(host.goals[0]?.context);
    expect(read?.signal).toBeInstanceOf(AbortSignal);
    expect(read?.signal?.aborted).toBe(false);
    await tick();
    expect(settled).toBe(false);
    read?.result.resolve(scoped());
    await done;
    expect(reply(chat).scope).toEqual({ kind: 'ready', goal: GOAL, value: CONDITIONS });
    expect(host.reads).toHaveLength(1);
    // The read is no chat goal: one goal ran, one card shows, one result went back to the model.
    expect(host.goals.map(({ goal }) => goal)).toEqual([QUERY]);
    expect(reply(chat).cards.map(({ call }) => call)).toEqual(['q1']);
    expect(client.posted.map(({ call }) => call)).toEqual(['q1']);
  });

  it('S2 takes the next message while a read is held, and each read lands on its own turn', async () => {
    const host = new Host();
    host.evaluationDate = '2022-12-28';
    const { chat } = converse([turn('one', [KB_PART]), turn('two', [KB_PART])], host);
    const first = chat.submit('one');
    await held(host, 1);
    host.evaluationDate = '2022-12-30';
    const second = chat.submit('two');
    await held(host, 2);
    expect(host.reads[1]?.context).toEqual({ evaluationDate: '2022-12-30' });
    expect(host.reads[0]?.signal?.aborted).toBe(false);
    const later = CONDITIONS.slice(1);
    host.reads[1]?.result.resolve(scoped(later));
    await second;
    expect(reply(chat, 0).scope).toEqual({ kind: 'loading' });
    expect(reply(chat, 1).scope).toEqual({ kind: 'ready', goal: GOAL, value: later });
    host.reads[0]?.result.resolve(scoped());
    await first;
    expect(reply(chat, 0).scope).toEqual({ kind: 'ready', goal: GOAL, value: CONDITIONS });
    expect(reply(chat, 1).scope).toEqual({ kind: 'ready', goal: GOAL, value: later });
    expect(replies(chat).map((message) => message.evaluationDate)).toEqual([
      '2022-12-28',
      '2022-12-30',
    ]);
    expect(host.reads).toHaveLength(2);
  });

  it.each([
    ['model parts alone', turn('one', [MODEL_PART], []), 'answered'],
    ['web parts alone', turn('one', [WEB_PART], [SEARCH]), 'answered'],
    ['model and web parts', turn('one', [MODEL_PART, WEB_PART], [SEARCH]), 'answered'],
    [
      'a KB claim citing a call that never ran',
      turn('one', [{ ...KB_PART, queries: ['q9'] }, MODEL_PART]),
      'answered',
    ],
    ['a KB claim citing no call', turn('one', [{ ...KB_PART, queries: [] }]), 'answered'],
    ['a turn that ends without an answer', turn('one', undefined), 'failed'],
  ] as const)('S3 starts no read for %s', async (_name, recorded, status) => {
    const host = new Host();
    // A read started by mistake settles at once, so the turn ends and the count below can refuse it.
    host.answer = () => Promise.resolve(scoped());
    const { chat } = converse([recorded], host);
    await chat.submit('one');
    await tick();
    expect(reply(chat).status).toBe(status);
    expect(reply(chat).segments.some((segment) => segment.label === 'kb')).toBe(false);
    expect(host.reads).toHaveLength(0);
    expect(reply(chat).scope).toBeUndefined();
  });

  it('S3 starts no read for a cancelled turn', async () => {
    const host = new Host();
    host.answer = () => Promise.resolve(scoped());
    const entered = deferred<undefined>();
    // Held like the engine's own run: it settles only by the turn's abort.
    const hold: ChatHost['runGoal'] = (_goal, _context, signal) => {
      entered.resolve(undefined);
      return new Promise<QueryOutcome>((_resolve, reject) => {
        signal?.addEventListener('abort', () => {
          reject(new DOMException('cancelled', 'AbortError'));
        });
      });
    };
    const { chat } = converse([turn('one', [KB_PART])], {
      evaluationDate: null,
      runGoal: hold,
      scope: (context, signal) => host.scope(context, signal),
    });
    const done = chat.submit('one');
    await entered.promise;
    chat.cancel();
    await done;
    await tick();
    expect(reply(chat).status).toBe('cancelled');
    expect(host.reads).toHaveLength(0);
    expect(reply(chat).scope).toBeUndefined();
  });

  it.each<[string, ScopeCall | null]>([
    ['a host without the read', null],
    ['a read that ran nothing', () => undefined],
    ['a rejected read', () => Promise.reject(new Error('worker lost'))],
    [
      'a throwing read',
      () => {
        throw new Error('thrown');
      },
    ],
    ['a failure', () => Promise.resolve({ kind: 'failure' })],
    ['a limit', () => Promise.resolve({ kind: 'limit', limit: 'inference', solutions: [] })],
    ['a cancelled read', () => Promise.resolve({ kind: 'cancelled', solutions: [] })],
    ['an error', () => Promise.resolve({ kind: 'error', error: { code: 'prolog', message: 'x' } })],
    ['an empty list', () => Promise.resolve(scoped([]))],
  ])('S4 %s settles the line unavailable, never empty', async (_name, answer) => {
    const host = new Host();
    if (answer !== null) host.answer = answer;
    const { chat } = converse(
      [turn('one', [KB_PART])],
      answer === null
        ? {
            evaluationDate: null,
            runGoal: (goal, context) => host.runGoal(goal, context),
          }
        : host,
    );
    await chat.submit('one');
    expect(reply(chat).status).toBe('answered');
    expect(reply(chat).scope).toEqual({ kind: 'unavailable' });
  });

  it('S5 reset aborts a held read, and its late settle writes nothing', async () => {
    const host = new Host();
    const { chat } = converse([turn('one', [KB_PART])], host);
    const done = chat.submit('one');
    await held(host, 1);
    chat.reset();
    expect(host.reads[0]?.signal?.aborted).toBe(true);
    expect(chat.messages).toEqual([]);
    host.reads[0]?.result.resolve(scoped());
    await done;
    await tick();
    expect(chat.messages).toEqual([]);
  });

  it('S6 dispose aborts a held read, and its late settle writes nothing', async () => {
    const host = new Host();
    const { chat } = converse([turn('one', [KB_PART])], host);
    const done = chat.submit('one');
    await held(host, 1);
    chat.dispose();
    expect(host.reads[0]?.signal?.aborted).toBe(true);
    const before = chat.messages;
    host.reads[0]?.result.resolve(scoped());
    await done;
    await tick();
    expect(chat.messages).toBe(before);
    expect(reply(chat).scope).toEqual({ kind: 'loading' });
  });

  it.each(['reset', 'dispose'] as const)(
    'S7 %s aborts every read still held after another has settled',
    async (end) => {
      const host = new Host();
      const { chat } = converse([turn('one', [KB_PART]), turn('two', [KB_PART])], host);
      const first = chat.submit('one');
      await held(host, 1);
      const second = chat.submit('two');
      await held(host, 2);
      host.reads[1]?.result.resolve(scoped());
      await second;
      expect(reply(chat, 1).scope).toEqual({ kind: 'ready', goal: GOAL, value: CONDITIONS });
      expect(host.reads[0]?.signal?.aborted).toBe(false);
      chat[end]();
      expect(host.reads[0]?.signal?.aborted).toBe(true);
      const before = chat.messages;
      host.reads[0]?.result.resolve(scoped());
      await first;
      await tick();
      expect(chat.messages).toBe(before);
    },
  );
});

const ID = QUESTION_IDS[0];
const CONTRACT = { schemaVersion: 1, documents: 492 };
const CONTEXT: RunContext = Object.freeze({ evaluationDate: '2022-12-28' });

class ScopeEngine implements DemoEngine {
  readonly order: string[] = [];
  readonly booted = deferred<BootOutcome>();
  readonly asks: Deferred<AnswerResult>[] = [];
  readonly reads: { args: unknown[]; result: Deferred<ScopeOutcome> }[] = [];
  boot(): Promise<BootOutcome> {
    return this.booted.promise;
  }
  ask(): Promise<AnswerResult> {
    this.order.push('ask');
    const result = deferred<AnswerResult>();
    this.asks.push(result);
    return result.promise;
  }
  scope(...args: [BudgetSpec, RunContext, AbortSignal?]): Promise<ScopeOutcome> {
    this.order.push('scope');
    const result = deferred<ScopeOutcome>();
    this.reads.push({ args, result });
    return result.promise;
  }
  dispose(): void {}
}
const start = (engine: DemoEngine): DemoController => {
  demo = new DemoController(engine);
  return demo;
};
const booted = async (engine: ScopeEngine): Promise<DemoController> => {
  engine.booted.resolve({ kind: 'booted', contract: CONTRACT });
  const created = start(engine);
  await tick();
  return created;
};

describe('chat scope read: the controller member', () => {
  it('C1 runs nothing while the engine boots, and reads once it has booted', async () => {
    const engine = new ScopeEngine();
    const created = start(engine);
    expect(created.state.kind).toBe('booting');
    expect(created.scope(CONTEXT)).toBeUndefined();
    expect(engine.reads).toHaveLength(0);
    engine.booted.resolve({ kind: 'booted', contract: CONTRACT });
    await tick();
    expect(created.scope(CONTEXT)).toBeInstanceOf(Promise);
    expect(engine.reads).toHaveLength(1);
  });

  it("C2 reads through the engine under DEMO_BUDGET with the caller's context and signal", async () => {
    const engine = new ScopeEngine();
    const created = await booted(engine);
    const { signal } = new AbortController();
    const pending = created.scope(CONTEXT, signal);
    expect(engine.reads).toHaveLength(1);
    expect(engine.reads[0]?.args).toHaveLength(3);
    expect(engine.reads[0]?.args[0]).toBe(DEMO_BUDGET);
    expect(engine.reads[0]?.args[1]).toBe(CONTEXT);
    expect(engine.reads[0]?.args[2]).toBe(signal);
    const outcome = scoped();
    engine.reads[0]?.result.resolve(outcome);
    expect(await pending).toBe(outcome);
  });

  it('C3 queues behind a live answer run on the one engine queue', async () => {
    const engine = new ScopeEngine();
    const created = await booted(engine);
    created.select(ID);
    const run = created.run();
    expect(engine.order).toEqual(['ask']);
    const pending = created.scope(CONTEXT);
    expect(pending).toBeInstanceOf(Promise);
    await tick();
    expect(engine.reads).toHaveLength(0);
    engine.asks[0]?.resolve({ kind: 'failure', id: ID, serialized: 'none' });
    await run;
    await tick();
    // The answer's own records read queues behind this one: the first scope call is the caller's.
    expect(engine.reads).toHaveLength(1);
    expect(engine.reads[0]?.args[1]).toBe(CONTEXT);
    const outcome = scoped();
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
    expect(bare.scope(CONTEXT)).toBeUndefined();
    bare.dispose();

    const failed = new ScopeEngine();
    failed.booted.resolve({ kind: 'error', error: { code: 'boot', message: 'no saved state' } });
    const refused = start(failed);
    await tick();
    expect(refused.state.kind).toBe('boot-error');
    expect(refused.scope(CONTEXT)).toBeUndefined();
    expect(failed.reads).toHaveLength(0);
    refused.dispose();

    const engine = new ScopeEngine();
    const created = await booted(engine);
    created.dispose();
    expect(created.scope(CONTEXT)).toBeUndefined();
    expect(engine.reads).toHaveLength(0);
  });
});
