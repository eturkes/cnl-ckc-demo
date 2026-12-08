// n4 (`.agent/contracts/n4.md`) G1–G4: record wording through the read-only path of the shipped
// image — the guard admits `clinical_record_text/3` (K1), its text is the bag's sentence (K2), a
// recorded turn about a superseded statement's wording shows that sentence and no digest (K3, with
// its control K4), and the guide's own goals answer (K5).

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { beforeAll, describe, expect, it } from 'vitest';

import {
  ChatController,
  type AssistantMessage,
  type ChatHost,
} from '../src/chat/ChatController.svelte.js';
import { ReplayChatClient } from '../src/chat/client.js';
import { BUDGET_MAX } from '../src/engine/budget.js';
import type { QueryOutcome } from '../src/engine/client.js';
import { UNDATED } from '../src/engine/context.js';
import type { PlSolution } from '../src/engine/protocol.js';
import { EngineSession, type Engine, type ImageLoader } from '../src/engine/session.js';

const require = createRequire(import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
const image = new Uint8Array(readFileSync(new URL('../kb/generated/kb.pvm', import.meta.url)));
const manifest = JSON.parse(read('../kb/generated/kb-manifest.json')) as {
  contract: { schemaVersion: number; documents: number };
};
const loadImage: ImageLoader = async (bytes) => {
  const factory = require('swipl-wasm/dist/loadImageDefault.js') as
    | ((image: Uint8Array) => (options?: Record<string, unknown>) => Promise<Engine>)
    | { default: (image: Uint8Array) => (options?: Record<string, unknown>) => Promise<Engine> };
  return (typeof factory === 'function' ? factory : factory.default)(bytes)({});
};
let session: EngineSession;
beforeAll(async () => {
  session = new EngineSession({ loadImage, expected: manifest.contract });
  await session.boot(image);
}, 120_000);

let serial = 0;
/** One goal through the session: read-only like a chat goal, or unflagged for an oracle read. */
const ask = async (goal: string, readonly = true): Promise<QueryOutcome> => {
  const response = await session.handle(
    {
      id: `n4-${String(++serial)}`,
      kind: 'query',
      goal,
      budget: BUDGET_MAX,
      context: UNDATED,
      ...(readonly ? { readonly: true as const } : {}),
    },
    image,
  );
  switch (response.kind) {
    case 'solutions':
      return { kind: response.kind, solutions: response.solutions };
    case 'failure':
      return { kind: response.kind };
    case 'limit':
      return { kind: response.kind, limit: response.limit, solutions: response.solutions };
    case 'cancelled':
      return { kind: response.kind, solutions: response.solutions };
    case 'error':
      return { kind: response.kind, error: response.error };
    default:
      throw new Error(`unexpected response ${response.kind}`);
  }
};
const solved = async (goal: string, readonly = true): Promise<PlSolution[]> => {
  const outcome = await ask(goal, readonly);
  if (outcome.kind !== 'solutions') {
    throw new Error(`${goal}: ${JSON.stringify(outcome).slice(0, 300)}`);
  }
  return outcome.solutions;
};

/** The provenance asset's sentence: the bag's `% S<n>:` text, as the page's corpus browser shows it. */
const sentence = (document: string, number: number): string => {
  const evidence = JSON.parse(read(`../kb/generated/provenance/documents/${document}.json`)) as {
    ace: { sentences: { number: number; text: string }[] };
  };
  const found = evidence.ace.sentences.find((entry) => entry.number === number);
  if (found === undefined) throw new Error(`${document} holds no sentence ${String(number)}`);
  return found.text;
};
interface Wording {
  document: string;
  sentence: number;
  text: string;
}
const wording = (solution: PlSolution): Wording => {
  const { Doc, Sentence, Text } = solution.bindings;
  if (Doc?.kind !== 'atom' || Sentence?.kind !== 'integer' || Text?.kind !== 'string') {
    throw new Error(`unexpected binding kinds in ${JSON.stringify(solution.display)}`);
  }
  return { document: Doc.value, sentence: Number(Sentence.value), text: Text.value };
};
const DIGEST = /[0-9a-f]{64}/u;
const shown = (solutions: readonly PlSolution[]): string =>
  solutions.flatMap((solution) => Object.values(solution.display)).join('\n');

const SUPERSEDED =
  'guideline_supersession(Doc,Sentence,source(Citation,Url),Date), clinical_record_text(Doc,Sentence,Text)';

describe('record wording through the read-only path', () => {
  it('K1 the guard admits clinical_record_text/3 as a goal and a clause head, and no other arity', async () => {
    expect((await solved('clinical_record_text(Doc,Sentence,Text)')).length).toBeGreaterThan(0);
    expect(
      (await solved('clause(clinical_record_text(Doc,Sentence,Text),Body)')).length,
    ).toBeGreaterThan(0);
    for (const goal of [
      'clinical_record_text(Doc,Sentence)',
      'clinical_record_text(Doc,Sentence,Text,Extra)',
      'clause(clinical_record_text(Doc,Sentence),Body)',
    ]) {
      const refused = await ask(goal);
      expect(refused.kind === 'error' && refused.error.code, goal).toBe('guard');
    }
  });

  it("K2 every record sentence it returns is the bag's own, and the records split as the image's", async () => {
    const all = (await solved('clinical_record_text(Doc,Sentence,Text)')).map(wording);
    for (const entry of all) expect(entry.text).toBe(sentence(entry.document, entry.sentence));

    const superseded = (await solved(SUPERSEDED)).map(wording);
    const records = await solved('guideline_supersession(Doc,Sentence,Source,Date)');
    expect(records.length).toBeGreaterThan(0);
    expect(superseded).toHaveLength(records.length);
    for (const entry of superseded)
      expect(entry.text).toBe(sentence(entry.document, entry.sentence));

    // The rest are the exclusion sentences: the sites the page's own scope read draws on.
    const [rest] = await solved(
      'findall(D-S,(clinical_record_text(D,S,_), \\+ guideline_supersession(D,S,_,_)),L0), sort(L0,L)',
    );
    const [sites] = await solved(
      'findall(D-S,clinical_exclusion_site(D,S,_),L0), sort(L0,L)',
      false,
    );
    expect(rest?.display.L).toBeDefined();
    expect(rest?.display.L).not.toBe('[]');
    expect(rest?.display.L).toBe(sites?.display.L);
  });
});

const liveGoal: ChatHost['runGoal'] = (goal) => ask(goal);
/** One recorded turn replayed through the real controller, its goal run live and read-only. */
const replay = async (goal: string): Promise<{ message: AssistantMessage; posted: string }> => {
  const client = new ReplayChatClient([
    {
      message: 'What did the superseded statement say?',
      events: [
        { type: 'conversation', id: 'n4-wording' },
        { type: 'query', call: 'q1', goal },
        {
          type: 'answer',
          text: JSON.stringify({
            segments: [
              { text: 'The superseded statement.', source: 'kb', queries: ['q1'], urls: [] },
            ],
          }),
        },
        { type: 'done' },
      ],
    },
  ]);
  const controller = new ChatController({
    client,
    host: { evaluationDate: null, runGoal: liveGoal },
  });
  try {
    await controller.submit('What did the superseded statement say?');
    const message = controller.messages.at(-1);
    if (message?.role !== 'assistant') throw new Error('no assistant message');
    return { message, posted: client.posted.map((post) => post.text).join('\n') };
  } finally {
    controller.dispose();
  }
};

describe('a recorded turn about a superseded statement', () => {
  it("K3 shows the sentence in its KB part's card and in what the model read, and no digest", async () => {
    const { message, posted } = await replay(SUPERSEDED);
    expect(message.status).toBe('answered');
    expect(message.segments.map((segment) => segment.label)).toEqual(['kb']);
    const [card] = message.cards;
    expect(card?.outcome?.kind).toBe('solutions');
    const solutions = card?.outcome?.kind === 'solutions' ? card.outcome.solutions : [];
    expect(solutions.length).toBeGreaterThan(0);
    const first = solutions.map(wording)[0];
    if (first === undefined) throw new Error('no superseded statement returned');
    expect(first.text).toBe(sentence(first.document, first.sentence));
    expect(shown(solutions)).toContain(first.text);
    expect(posted).toContain(first.text);
    expect(shown(solutions)).not.toMatch(DIGEST);
    expect(posted).not.toMatch(DIGEST);
  });

  it('K4 control: the same turn reading guideline_document/4 shows digests and no sentence', async () => {
    const [named] = await solved('guideline_supersession(Doc,Sentence,Source,Date)');
    const { Doc, Sentence } = named?.bindings ?? {};
    if (Doc?.kind !== 'atom' || Sentence?.kind !== 'integer') {
      throw new Error('no supersession record returned');
    }
    const record = { document: Doc.value, text: sentence(Doc.value, Number(Sentence.value)) };
    const { message, posted } = await replay(
      `guideline_document('${record.document}',Ace,Ulex,Vocabulary)`,
    );
    const [card] = message.cards;
    const solutions = card?.outcome?.kind === 'solutions' ? card.outcome.solutions : [];
    expect(solutions).toHaveLength(1);
    expect(shown(solutions)).toMatch(DIGEST);
    expect(posted).toMatch(DIGEST);
    expect(shown(solutions)).not.toContain(record.text);
    expect(posted).not.toContain(record.text);
  });
});

const guide = read('../server/chat-guide.md');
const flat = guide.replace(/\s+/gu, ' ');
/** The one backticked span of the guide opening with `prefix` and holding `needle`. */
const guideGoal = (prefix: string, needle = ''): string => {
  const matches = [...guide.matchAll(/`([^`]+)`/gu)]
    .map((match) => (match[1] ?? '').replace(/\s+/gu, ' '))
    .filter((span) => span.startsWith(prefix) && span.includes(needle));
  if (matches.length !== 1) {
    throw new Error(`${prefix} … ${needle}: ${String(matches.length)} guide spans, expected 1`);
  }
  return matches[0] as string;
};

describe('the chat guide on statement wording, validity and scope', () => {
  it('K5 names the document digests as digests and the record sentences as the wording', () => {
    expect(flat).toContain('guideline_document(Doc, AceHash, UlexHash, VocabularyHash)');
    expect(flat).not.toContain('guideline_document(Doc, Ace, Ulex, Vocabulary)');
    expect(flat).toContain('clinical_record_text(Doc, Sentence, Text)');
    expect(guide).toMatch(/^# Statement validity and guideline scope$/mu);
    // The page supplies the date now: the old sentence said no run ever carries one.
    expect(flat).not.toContain('which the KB never states');
    // "Browse every document" shows a document's guideline passage and its page; controlled-language
    // text there is the superseded records' alone (review CHAT-1).
    const browse = [...flat.matchAll(/[^.]*"Browse every document"[^.]*\./gu)].map((m) => m[0]);
    expect(browse.length).toBeGreaterThan(0);
    for (const sentence of browse) {
      expect(sentence).not.toContain('controlled-language');
      expect(sentence).toContain('passage');
    }
  });

  it.each([
    [
      'the superseded statements with their wording',
      'guideline_supersession(',
      'clinical_record_text(',
    ],
    ['the exclusion sentences', 'clinical_record_text(', 'guideline_supersession('],
    ['the exclusion conditions', 'clause(guideline_exclusion(', ''],
  ] as const)('K5 its goal for %s answers on the shipped image', async (_name, prefix, needle) => {
    expect((await solved(guideGoal(prefix, needle))).length).toBeGreaterThan(0);
  });
});
