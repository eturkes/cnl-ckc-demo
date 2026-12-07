// The network page's model (.agent/contracts/g5.md M1–M10): what shows under which concept, rule
// and answer, with which marks. Pure — no DOM, no fetch, no catalog — and it rewrites nothing: every
// reading, kind, guard and supersession is the asset's own value, and an asset whose records
// disagree is refused by name instead of being read one way.

import type {
  DocumentKind,
  LayoutAsset,
  NetworkAsset,
  NetworkConcept,
  NetworkLine,
  NetworkLoop,
  NetworkOccurrence,
  NetworkScene,
  NetworkSentence,
  NetworkStatement,
  NetworkSupersession,
} from './asset.ts';
import type { NetworkCanvasView } from './canvas.ts';
import { focusSets } from './geometry.ts';

export class NetworkDataError extends Error {
  override readonly name = 'NetworkDataError';
}

export const DOCUMENT_KINDS = ['recommendation', 'implementation', 'supporting'] as const;
export const PAINS = ['acute-pain', 'subacute-pain', 'chronic-pain'] as const;
export type PainId = (typeof PAINS)[number];

export type ViewSpec =
  | { readonly kind: 'pain'; readonly pain: PainId }
  | { readonly kind: 'full' }
  | { readonly kind: 'concept'; readonly concept: string }
  | { readonly kind: 'rule'; readonly sentence: string }
  | { readonly kind: 'trace'; readonly lines: readonly number[] }
  | { readonly kind: 'boundaries' };

/** One sentence a relation comes from. */
export interface RuleRef {
  /** `document:sentence`. */
  readonly sentence: string;
  readonly document: string;
  readonly number: number;
  /** The KB's controlled-language sentence, whole: the condition and everything the reading leaves out. */
  readonly text: string;
  /** Every concept this rule is drawn from, when more than one: its lines are one rule. */
  readonly starts: readonly string[];
}

/** A line or a loop as the asset holds it. */
export interface Relation {
  readonly id: string;
  readonly form: 'line' | 'loop';
  /** A line's source; a loop has none — it is advice about its concept, never a self-relation. */
  readonly source: string | null;
  readonly target: string;
  readonly reading: string;
  readonly kind: DocumentKind;
  readonly superseded: NetworkSupersession | null;
  /** Its occurrences carry the scope guard: the guideline's exclusions apply. */
  readonly scope: boolean;
  readonly rules: readonly RuleRef[];
}

export interface StatementView {
  readonly id: string;
  readonly form: NetworkStatement['form'];
  readonly sentence: string;
  readonly document: string;
  readonly number: number;
  readonly text: string;
  readonly kind: DocumentKind;
  readonly concepts: readonly string[];
}

export interface ExampleView {
  readonly sentence: string;
  readonly document: string;
  readonly number: number;
  readonly text: string;
  readonly kind: DocumentKind;
  readonly items: readonly string[];
}

export interface NetworkView {
  readonly relations: readonly Relation[];
  readonly statements: readonly StatementView[];
  readonly examples: readonly ExampleView[];
  /** The layout's focus key this view draws, else null. */
  readonly focus: string | null;
  readonly subject: string | null;
}

export interface BoundaryCondition {
  readonly id: string;
  readonly text: string;
  readonly sources: readonly { readonly document: string; readonly sentence: number }[];
  readonly concepts: readonly string[];
}

interface Bucket {
  readonly relations: Relation[];
  readonly statements: StatementView[];
  readonly examples: ExampleView[];
}

export interface NetworkIndex {
  readonly asset: NetworkAsset;
  readonly concepts: ReadonlyMap<string, NetworkConcept>;
  readonly sentences: ReadonlyMap<string, NetworkSentence>;
  /** Lines, then loops, in asset order. */
  readonly relations: readonly Relation[];
  readonly examples: readonly ExampleView[];
  readonly boundaries: readonly BoundaryCondition[];
  /** A concept's incident line count. */
  readonly degree: ReadonlyMap<string, number>;
  readonly byConcept: ReadonlyMap<string, Bucket>;
  readonly bySentence: ReadonlyMap<string, Bucket>;
  readonly byOccurrence: ReadonlyMap<string, Bucket>;
  readonly byClauseLine: ReadonlyMap<number, readonly string[]>;
  readonly focusKeys: ReadonlySet<string>;
  readonly order: ReadonlyMap<object, number>;
  /** M15: each document's grade sentences. */
  readonly grades: ReadonlyMap<string, readonly RuleRef[]>;
}

export interface SearchResult {
  readonly concepts: readonly NetworkConcept[];
  /** Every matching concept, the cut ones included. */
  readonly total: number;
  readonly examples: readonly ExampleView[];
}

const refuse = (message: string): never => {
  throw new NetworkDataError(message);
};
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const NETWORK_LISTS = [
  'documents',
  'coverage',
  'occurrences',
  'lines',
  'loops',
  'statements',
  'examples',
  'concepts',
  'classes',
] as const;

/** M1: the asset as fetched, admitted only at the version this page reads. */
export const readNetwork = (value: unknown): NetworkAsset => {
  if (!isRecord(value)) return refuse('the network asset is no object');
  if (value['schemaVersion'] !== 1)
    refuse(`the network asset has schemaVersion ${String(value['schemaVersion'])}, not 1`);
  if (!isRecord(value['envelope'])) refuse('the network asset has no envelope');
  for (const field of NETWORK_LISTS)
    if (!Array.isArray(value[field])) refuse(`the network asset has no list ${field}`);
  const boundaries = value['boundaries'];
  if (!isRecord(boundaries)) return refuse('the network asset has no boundaries');
  for (const field of ['conditions', 'lines'])
    if (!Array.isArray(boundaries[field]))
      refuse(`the network asset has no list boundaries.${field}`);
  for (const field of ['concept', 'reading'])
    if (typeof boundaries[field] !== 'string')
      refuse(`the network asset has no text boundaries.${field}`);
  return value as unknown as NetworkAsset;
};

export const readLayout = (value: unknown): LayoutAsset => {
  if (!isRecord(value)) return refuse('the layout asset is no object');
  if (value['schemaVersion'] !== 1)
    refuse(`the layout asset has schemaVersion ${String(value['schemaVersion'])}, not 1`);
  const envelope = value['envelope'];
  if (!isRecord(envelope) || !isRecord(envelope['network']))
    refuse('the layout asset has no envelope.network');
  for (const field of ['nodes', 'blocks'])
    if (!Array.isArray(value[field])) refuse(`the layout asset has no list ${field}`);
  if (!isRecord(value['focus'])) refuse('the layout asset has no focus views');
  return value as unknown as LayoutAsset;
};

/** The two assets as one scene, only when the layout was built from this very network. */
export const sceneOf = (network: NetworkAsset, layout: LayoutAsset): NetworkScene | null => {
  const [mine, theirs] = [Object.entries(network.envelope), layout.envelope.network];
  const same =
    mine.length === Object.keys(theirs).length &&
    mine.every(([key, value]) => Object.hasOwn(theirs, key) && theirs[key] === value);
  return same ? { network, layout } : null;
};

const sentenceKey = (document: string, sentence: number): string =>
  `${document}:${String(sentence)}`;
const sameRecord = (a: NetworkSupersession | null, b: NetworkSupersession | null): boolean =>
  a === null || b === null ? a === b : a.law === b.law && a.url === b.url && a.date === b.date;

/** M2 + M3: every lookup the page makes, built once; a dangling or disagreeing record is refused. */
export const indexNetwork = (asset: NetworkAsset): NetworkIndex => {
  const concepts = new Map(asset.concepts.map((c) => [c.id, c]));
  const kinds = new Map(asset.documents.map((d) => [d.id, d.kind]));
  const sentences = new Map(
    asset.coverage.map((row) => [sentenceKey(row.document, row.sentence), row]),
  );
  const occurrences = new Map(asset.occurrences.map((o) => [o.key, o]));
  const kindOf = (document: string, owner: string): DocumentKind =>
    kinds.get(document) ?? refuse(`${owner} names the unknown document ${document}`);
  const sentenceOf = (key: string, owner: string): NetworkSentence =>
    sentences.get(key) ?? refuse(`${owner} names the unknown sentence ${key}`);
  const conceptOf = (id: string, owner: string): string =>
    concepts.has(id) ? id : refuse(`${owner} names the unknown concept ${id}`);
  const occurrenceOf = (key: string, owner: string): NetworkOccurrence =>
    occurrences.get(key) ?? refuse(`${owner} names the unknown occurrence ${key}`);

  for (const row of asset.coverage)
    kindOf(row.document, `sentence ${sentenceKey(row.document, row.sentence)}`);
  for (const o of asset.occurrences) {
    kindOf(o.document, `occurrence ${o.key}`);
    sentenceOf(sentenceKey(o.document, o.sentence), `occurrence ${o.key}`);
  }

  const empty = (): Bucket => ({ relations: [], statements: [], examples: [] });
  const byConcept = new Map<string, Bucket>(asset.concepts.map((c) => [c.id, empty()]));
  const bySentence = new Map<string, Bucket>([...sentences.keys()].map((key) => [key, empty()]));
  const byOccurrence = new Map<string, Bucket>(asset.occurrences.map((o) => [o.key, empty()]));
  const bucket = (map: Map<string, Bucket>, key: string): Bucket => map.get(key) ?? empty();

  const relationOf = (
    record: NetworkLine | NetworkLoop,
    ends: Pick<Relation, 'form' | 'source' | 'target'>,
  ): Relation => {
    const owner = record.id;
    const own = record.occurrences.map((key) => occurrenceOf(key, owner));
    const [first] = own;
    if (first === undefined) return refuse(`${owner} has no occurrence`);
    for (const o of own) {
      if (
        o.kind !== first.kind ||
        o.guards.scope !== first.guards.scope ||
        !sameRecord(o.superseded, first.superseded)
      )
        refuse(
          `${owner} merges occurrences that disagree on their kind, scope guard or supersession`,
        );
    }
    if (record.kind !== first.kind || record.superseded !== (first.superseded !== null))
      refuse(`${owner} differs from its occurrences on its kind or supersession`);
    const rules = new Map<string, RuleRef>();
    for (const o of own) {
      const key = sentenceKey(o.document, o.sentence);
      if (rules.has(key)) continue;
      rules.set(key, {
        sentence: key,
        document: o.document,
        number: o.sentence,
        text: sentenceOf(key, owner).text,
        starts: o.sources.length > 1 ? [...o.sources] : [],
      });
    }
    const relation: Relation = {
      id: record.id,
      ...ends,
      reading: record.reading,
      kind: first.kind,
      superseded: first.superseded,
      scope: first.guards.scope !== null,
      rules: [...rules.values()],
    };
    for (const key of new Set(record.occurrences))
      bucket(byOccurrence, key).relations.push(relation);
    return relation;
  };

  const lines = new Map(
    asset.lines.map((line) => [
      line.id,
      relationOf(line, {
        form: 'line',
        source: conceptOf(line.source, line.id),
        target: conceptOf(line.target, line.id),
      }),
    ]),
  );
  const loops = asset.loops.map((loop) =>
    relationOf(loop, { form: 'loop', source: null, target: conceptOf(loop.concept, loop.id) }),
  );

  // M9: a concept's and a rule's lines are the focus sets' own, the ones the layout was built from.
  const sets = focusSets(asset);
  const degree = new Map<string, number>();
  for (const set of sets) {
    const drawn = set.lines.map(
      (line) => lines.get(line.id) ?? refuse(`${set.key} names the unknown line ${line.id}`),
    );
    if (set.subject === null)
      bucket(bySentence, set.key.slice('rule:'.length)).relations.push(...drawn);
    else {
      bucket(byConcept, set.subject).relations.push(...drawn);
      degree.set(set.subject, drawn.length);
    }
  }
  for (const loop of loops) {
    bucket(byConcept, loop.target).relations.push(loop);
    for (const rule of loop.rules) bucket(bySentence, rule.sentence).relations.push(loop);
  }

  for (const statement of asset.statements) {
    const row = sentenceOf(statement.sentence, statement.id);
    const made: StatementView = {
      id: statement.id,
      form: statement.form,
      sentence: statement.sentence,
      document: row.document,
      number: row.sentence,
      text: row.text,
      kind: kindOf(row.document, statement.id),
      concepts: statement.concepts.map((id) => conceptOf(id, statement.id)),
    };
    for (const id of new Set(statement.concepts)) bucket(byConcept, id).statements.push(made);
    bucket(bySentence, statement.sentence).statements.push(made);
    for (const key of new Set(statement.occurrences)) {
      occurrenceOf(key, statement.id);
      bucket(byOccurrence, key).statements.push(made);
    }
  }

  const examples = asset.examples.map((example): ExampleView => {
    const owner = `the example list of ${example.occurrence}`;
    const row = sentenceOf(example.sentence, owner);
    occurrenceOf(example.occurrence, owner);
    const made: ExampleView = {
      sentence: example.sentence,
      document: row.document,
      number: row.sentence,
      text: row.text,
      kind: kindOf(row.document, owner),
      items: [...example.items],
    };
    bucket(bySentence, example.sentence).examples.push(made);
    bucket(byOccurrence, example.occurrence).examples.push(made);
    return made;
  });

  const conditions = new Map(asset.boundaries.conditions.map((c) => [c.id, [] as string[]]));
  for (const line of asset.boundaries.lines) {
    const owner = `the boundary ${line.condition}`;
    (
      conditions.get(line.condition) ??
      refuse(`a boundary line names the unknown condition ${line.condition}`)
    ).push(conceptOf(line.source, owner));
  }
  conceptOf(asset.boundaries.concept, 'the boundaries view');

  const byClauseLine = new Map<number, string[]>();
  for (const o of asset.occurrences)
    for (const line of o.lines) byClauseLine.set(line, [...(byClauseLine.get(line) ?? []), o.key]);

  const relations = [...lines.values(), ...loops];
  return {
    asset,
    concepts,
    sentences,
    relations,
    examples,
    boundaries: asset.boundaries.conditions.map((c) => ({
      id: c.id,
      text: c.text,
      sources: c.sources,
      concepts: [...new Set(conditions.get(c.id))],
    })),
    degree,
    byConcept,
    bySentence,
    byOccurrence,
    byClauseLine,
    focusKeys: new Set(sets.map((set) => set.key)),
    grades: new Map(),
    order: new Map<object, number>(
      [
        ...relations,
        ...[...bySentence.values()].flatMap((b) => [...b.statements, ...b.examples]),
      ].map((item, at) => [item, at]),
    ),
  };
};

const NOTHING: NetworkView = {
  relations: [],
  statements: [],
  examples: [],
  focus: null,
  subject: null,
};

/** M4: what one view shows, with the document kinds switched on. An unknown subject is no view. */
export const viewOf = (
  index: NetworkIndex,
  spec: ViewSpec,
  kinds: ReadonlySet<DocumentKind>,
): NetworkView | null => {
  const on = <T extends { readonly kind: DocumentKind }>(rows: readonly T[]): T[] =>
    rows.filter((row) => kinds.has(row.kind));
  const of = (held: Bucket, focus: string | null, subject: string | null): NetworkView => ({
    relations: on(held.relations),
    statements: on(held.statements),
    examples: on(held.examples),
    focus,
    subject,
  });
  switch (spec.kind) {
    case 'full':
      return { ...NOTHING, relations: on(index.relations) };
    case 'boundaries':
      return NOTHING;
    case 'pain':
    case 'concept': {
      const id = spec.kind === 'pain' ? spec.pain : spec.concept;
      const held = index.byConcept.get(id);
      // A concept view shows its example lists on their rules, never on the concept.
      return held === undefined ? null : of({ ...held, examples: [] }, `concept:${id}`, id);
    }
    case 'rule': {
      const held = index.bySentence.get(spec.sentence);
      const key = `rule:${spec.sentence}`;
      return held === undefined ? null : of(held, index.focusKeys.has(key) ? key : null, null);
    }
    case 'trace': {
      const picked: Bucket = { relations: [], statements: [], examples: [] };
      const owners = new Set(spec.lines.flatMap((line) => index.byClauseLine.get(line) ?? []));
      for (const key of owners) {
        const held = index.byOccurrence.get(key);
        if (held === undefined) continue;
        picked.relations.push(...held.relations);
        picked.statements.push(...held.statements);
        picked.examples.push(...held.examples);
      }
      const ordered = <T extends object>(rows: readonly T[]): T[] =>
        [...new Set(rows)].sort((a, b) => (index.order.get(a) ?? 0) - (index.order.get(b) ?? 0));
      return of(
        {
          relations: ordered(picked.relations),
          statements: ordered(picked.statements),
          examples: ordered(picked.examples),
        },
        null,
        null,
      );
    }
  }
};

/** M8: the adapter's view of a page view; null when this view draws nothing from the layout. */
export const canvasOf = (
  spec: ViewSpec,
  view: NetworkView,
  scene: NetworkScene,
  _laidOut: readonly (readonly [string, number, number])[] | null = null,
): NetworkCanvasView | null => {
  if (spec.kind === 'full') return { kind: 'full', scene };
  if (view.focus === null || !Object.hasOwn(scene.layout.focus, view.focus)) return null;
  const nodes = scene.layout.focus[view.focus];
  if (nodes === undefined) return null;
  return {
    kind: 'focus',
    scene,
    subject: view.subject,
    nodes,
    lines: view.relations.filter((r) => r.form === 'line').map((r) => r.id),
  };
};

const fold = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[-\s]+/gu, ' ')
    .trim();

/** An example item as the reader sees it: the KB's noun less its `-example` suffix, hyphens as spaces. */
export const exampleLabel = (item: string): string =>
  item.replace(/-example$/u, '').replaceAll('-', ' ');

/** M6: concepts by label — an exact match, then the most connected — and example lists by item. */
export const searchNetwork = (index: NetworkIndex, query: string, limit: number): SearchResult => {
  const wanted = fold(query);
  if (wanted === '') return { concepts: [], total: 0, examples: [] };
  const hits = index.asset.concepts
    .map((concept) => ({ concept, label: fold(concept.label) }))
    .filter(({ label }) => label.includes(wanted))
    .sort(
      (a, b) =>
        Number(b.label === wanted) - Number(a.label === wanted) ||
        (index.degree.get(b.concept.id) ?? 0) - (index.degree.get(a.concept.id) ?? 0) ||
        (a.label < b.label ? -1 : a.label > b.label ? 1 : 0),
    );
  return {
    concepts: hits.slice(0, limit).map(({ concept }) => concept),
    total: hits.length,
    examples: index.examples.filter((example) =>
      example.items.some((item) => fold(exampleLabel(item)).includes(wanted)),
    ),
  };
};

/** A supersession date as the page writes dates: `yyyy-mm-dd`. */
export const isoDate = (date: number): string => {
  const digits = String(date).padStart(8, '0');
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
};

// STUBS (g5 component red): present and wrong.
export const ALL_KINDS: ReadonlySet<DocumentKind> = new Set(DOCUMENT_KINDS);

export interface TraceInput {
  readonly subject: null;
  readonly ids: readonly string[];
  readonly lines: readonly { readonly source: string; readonly target: string }[];
}
export const focusInputOf = (_view: NetworkView): TraceInput => ({
  subject: null,
  ids: [],
  lines: [],
});
export const sizesOf = (_layout: LayoutAsset): ReadonlyMap<string, { W: number; H: number }> =>
  new Map();
export interface RelationGroups {
  readonly from: readonly Relation[];
  readonly about: readonly Relation[];
  readonly to: readonly Relation[];
}
export const groupsOf = (relations: readonly Relation[], _concept: string): RelationGroups => ({
  from: relations,
  about: [],
  to: [],
});
export const topConcepts = (_index: NetworkIndex, _n: number): readonly NetworkConcept[] => [];
export const fillOf = (_index: NetworkIndex, _concept: string): string => '--concept-other';
export const supersededOf = (
  _index: NetworkIndex,
  _kinds: ReadonlySet<DocumentKind>,
): readonly Relation[] => [];
export const linkOf = (url: string): string | null => url;
