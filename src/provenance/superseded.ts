// n5 (`.agent/contracts/n5.md`): the corpus browser's superseded marks — the knowledge base's
// supersession records joined to an opened document's controlled-language sentences.

import type { SupersessionRecord, SupersessionsOutcome } from '../questions/records.js';

import type { EvidenceDocument } from './model.js';

/** Where the browser reads the records: the app's controller, behind its engine's boot state. */
export interface SupersessionSource {
  /** `booting` = wait for it; `failed` = no engine will answer. */
  readonly engine: 'booting' | 'ready' | 'failed';
  /** One read; `undefined` = nothing ran. */
  read(signal: AbortSignal): Promise<SupersessionsOutcome> | undefined;
}

export type SupersessionMarks =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly records: readonly SupersessionRecord[] }
  | { readonly kind: 'unavailable' };

/** One marked sentence of an opened document, with every distinct record that names it. */
export interface SupersededSentence {
  readonly sentence: number;
  /** The document's controlled-language sentence. */
  readonly text: string;
  readonly records: readonly SupersessionRecord[];
}

/** The controller as the browser needs it. */
interface RecordReader {
  readonly state: { readonly kind: string };
  supersessions(signal?: AbortSignal): Promise<SupersessionsOutcome> | undefined;
}

// RED-WITNESS stubs: present and wrong, so the suites fail on what they assert.
export const controllerSource = (controller: RecordReader): SupersessionSource => ({
  engine: 'ready',
  read: (signal) => controller.supersessions(signal),
});

export const settleMarks = (_outcome: SupersessionsOutcome | undefined): SupersessionMarks => ({
  kind: 'unavailable',
});

export const supersededSentences = (
  _evidence: Pick<EvidenceDocument, 'id' | 'ace'>,
  _records: readonly SupersessionRecord[],
): SupersededSentence[] | null => [];

export const supersededDocuments = (
  _records: readonly SupersessionRecord[],
): ReadonlyMap<string, number> => new Map();
