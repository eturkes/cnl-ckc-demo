// The app as the network lanes drive it (`.agent/contracts/g6.md` A7): the shipped `App.svelte` over an engine the lane
// holds, so the network stands in its own page and a trace reaches it through the answer, the ladder and Find in graph,
// with no run waiting for Prolog. `pnpm smoke` drives the same path over the real engine.

import { flushSync, mount } from 'svelte';

import App from '../src/App.svelte';
import { DemoController, type DemoEngine } from '../src/demo/DemoController.svelte.js';
import type { ProofOutcome } from '../src/engine/client.js';
import type { PlTerm } from '../src/engine/terms.js';
import { QUESTION_IDS } from '../src/questions/catalog.js';
import type { AnswerResult } from '../src/questions/service.js';

const [QUESTION] = QUESTION_IDS;
const atom = (value: string): PlTerm => ({ kind: 'atom', value });
const list: PlTerm = { kind: 'list', items: [] };
const term = (functor: string, ...args: PlTerm[]): PlTerm => ({ kind: 'compound', functor, args });

/** One source of an answer: its document and the clause lines its proof cites. */
export interface LaneProof {
  readonly document: string;
  readonly lines: readonly number[];
}

/** Boots at once; a run answers with the proof the lane holds, and never settles without one. */
class LaneEngine implements DemoEngine {
  proof: LaneProof | null = null;

  boot() {
    return Promise.resolve({
      kind: 'booted' as const,
      contract: { schemaVersion: 1, documents: 1 },
    });
  }

  ask(): Promise<AnswerResult> {
    const { proof } = this;
    if (proof === null) return new Promise(() => undefined);
    const document = atom(proof.document);
    return Promise.resolve({
      kind: 'answer',
      id: QUESTION,
      serialized: proof.document,
      solutions: [
        {
          bindings: {
            Source: term(
              '$guideline_id',
              atom('product'),
              document,
              { kind: 'integer', value: 1 },
              term('ref', { kind: 'integer', value: 1 }),
              list,
            ),
            Answer: term('clinical_answer', document, list, { kind: 'string', value: 'passage' }),
          },
          display: { Source: proof.document, Answer: proof.document },
        },
      ],
    });
  }

  prove(): Promise<ProofOutcome> {
    const { document = '', lines = [] } = this.proof ?? {};
    return Promise.resolve({
      kind: 'proof',
      steps: lines.map((line) => ({
        kind: 'clause',
        line,
        head: String(line),
        predicate: 'line/0',
        document,
        sentence: 1,
        children: [],
      })),
    });
  }

  dispose(): void {
    // No engine behind it.
  }
}

/** Mounts the app; `answer` settles an answer resting on the proof, or starts a run that never settles. */
export const mountLaneApp = (target: HTMLElement) => {
  const engine = new LaneEngine();
  const controller = new DemoController(engine);
  const app = mount(App, { target, props: { controller } });
  return {
    app,
    answer: async (proof: LaneProof | null): Promise<void> => {
      engine.proof = proof;
      controller.select(QUESTION);
      const run = controller.run();
      if (proof !== null) await run;
      while (proof !== null && controller.provenance.kind !== 'ready')
        await new Promise((resolve) => setTimeout(resolve, 0));
      flushSync();
    },
  };
};
