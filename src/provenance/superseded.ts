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

/** The app's source: the controller's read behind its boot state, read at each access. */
export const controllerSource = (controller: RecordReader): SupersessionSource => ({
  get engine() {
    const { kind } = controller.state;
    return kind === 'booting' ? 'booting' : kind === 'boot-error' ? 'failed' : 'ready';
  },
  read: (signal) => controller.supersessions(signal),
});

/** A settled read as marks: anything but a decoded record list is unavailable, never "none". */
export const settleMarks = (outcome: SupersessionsOutcome | undefined): SupersessionMarks =>
  outcome?.kind === 'supersessions'
    ? { kind: 'ready', records: outcome.records }
    : { kind: 'unavailable' };

const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
// Field by field: one serialized key would rank a citation's closing quote above a space, and so
// put `Law 2` before `Law`.
const byLine = (a: SupersessionRecord, b: SupersessionRecord): number =>
  byCodeUnit(a.date, b.date) || byCodeUnit(a.citation, b.citation) || byCodeUnit(a.url, b.url);

/**
 * The opened document's marked sentences in sentence order, each with its distinct records by date,
 * citation, then URL. `null` = a record names a sentence the document's evidence lacks, so the
 * document's marks cannot be shown whole.
 */
// One record line per distinct (date, citation, URL): each field length-prefixed, so no field's text can
// end one key and start another. JSON stays out of src/ (`kb:asset-check`'s serialization scan).
const lineKey = ({ date, citation, url }: SupersessionRecord): string =>
  [date, citation, url].map((field) => `${String(field.length)}:${field}`).join('');

export const supersededSentences = (
  evidence: Pick<EvidenceDocument, 'id' | 'ace'>,
  records: readonly SupersessionRecord[],
): SupersededSentence[] | null => {
  const texts = new Map(evidence.ace.sentences.map(({ number, text }) => [number, text]));
  const lines = new Map<number, Map<string, SupersessionRecord>>();
  for (const record of records) {
    if (record.document !== evidence.id) continue;
    if (!texts.has(record.sentence)) return null;
    const known = lines.get(record.sentence) ?? new Map<string, SupersessionRecord>();
    known.set(lineKey(record), record);
    lines.set(record.sentence, known);
  }
  return [...lines]
    .sort(([a], [b]) => a - b)
    .map(([sentence, known]) => ({
      sentence,
      text: texts.get(sentence) ?? '',
      records: [...known.values()].sort(byLine),
    }));
};

/** Every document a record names, with its count of distinct marked sentences. */
export const supersededDocuments = (
  records: readonly SupersessionRecord[],
): ReadonlyMap<string, number> => {
  const sentences = new Map<string, Set<number>>();
  for (const { document, sentence } of records)
    sentences.set(document, (sentences.get(document) ?? new Set<number>()).add(sentence));
  return new Map([...sentences].map(([document, named]) => [document, named.size]));
};
