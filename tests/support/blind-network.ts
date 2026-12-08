import type {
  DocumentKind,
  LayoutAsset,
  NetworkAsset,
  NetworkExample,
  NetworkLine,
  NetworkOccurrence,
  NetworkSentence,
  NetworkSupersession,
} from '../../src/network/asset.ts';
import { focusSets } from '../../src/network/geometry.ts';
import type {
  ExampleView,
  Relation,
  RuleRef,
  StatementView,
  ViewSpec,
} from '../../src/network/model.ts';

export const kinds = ['recommendation', 'implementation', 'supporting'] as const;
export const all = new Set<DocumentKind>(kinds);
export const law: NetworkSupersession = {
  law: 'Former law',
  url: 'https://example.org/law',
  date: 20221229,
};
export const sentenceKey = (s: { document: string; sentence: number }): string =>
  s.document + ':' + String(s.sentence);
export const unique = <T>(values: readonly T[]): T[] => [...new Set(values)];

const docs = [
  { id: 'impl', kind: 'implementation' },
  { id: 'rec', kind: 'recommendation' },
  { id: 'rec2', kind: 'recommendation' },
  { id: 'support', kind: 'supporting' },
] as const;
const occ = (
  document: string,
  sentence: number,
  variant: number,
  bucket: NetworkOccurrence['bucket'],
  sources: readonly string[],
  lines: readonly number[],
  reading: string,
  scope: string | null = null,
  superseded: NetworkSupersession | null = null,
): NetworkOccurrence => {
  const kind = docs.find((d) => d.id === document)?.kind;
  if (!kind) throw new Error(document);
  return {
    key: document + ':' + String(sentence) + '#' + String(variant) + '@ref(2)',
    document,
    sentence,
    kind,
    sources,
    lines,
    reading,
    bucket,
    guards: { scope, supersession: superseded === null ? null : 'guard date' },
    superseded,
  };
};

// Distinct documents and variants; the same complete reading spans sentences and starts.
// Deliberately non-lexical line ids and occurrence order expose sorting and 'first only' shortcuts.
export const fixture = (): NetworkAsset => {
  const starts = ['chronic-pain', 'acute-pain'];
  const a = occ('rec', 2, 1, 'line', starts, [21, 22], 'should not start', 'scope-a', law);
  const b = occ('rec', 2, 2, 'line', starts, [23, 24], a.reading, 'scope-a', { ...law });
  const c = occ('rec2', 2, 1, 'line', starts, [41], a.reading, 'scope-a', { ...law });
  const d = occ('impl', 1, 1, 'line', ['pain'], [11, 12], 'can affect');
  const e = occ('support', 1, 1, 'line', ['back-pain'], [51], 'affects');
  const f = occ('rec', 3, 1, 'loop', ['acute-pain'], [31, 32], 'should discuss', 'scope-a', law);
  const g = occ('rec2', 3, 1, 'loop', ['acute-pain'], [42], f.reading, 'scope-a', { ...law });
  const h = occ('support', 2, 1, 'loop', [], [52], 'can improve');
  const j = occ('impl', 2, 1, 'statement', [], [13, 14], 'it is false that');
  const ex = [1, 2, 3, 4].map((n) => occ('impl', 3, n, 'example', [], [15 + n], 'lists'));
  const occurrences = [a, b, c, d, e, f, g, h, j, ...ex];
  const coverage: NetworkSentence[] = [
    ['impl', 1, 'advice'],
    ['impl', 2, 'advice'],
    ['impl', 3, 'advice'],
    ['impl', 4, 'eventless'],
    ['impl', 5, 'exclusion'],
    ['rec', 1, 'grade'],
    ['rec', 2, 'advice'],
    ['rec', 3, 'advice'],
    ['rec', 4, 'grade'],
    ['rec2', 1, 'grade'],
    ['rec2', 2, 'advice'],
    ['rec2', 3, 'advice'],
    ['support', 1, 'advice'],
    ['support', 2, 'advice'],
    ['support', 3, 'exclusion'],
  ].map(([document, sentence, form]) => ({
    document: document as string,
    sentence: sentence as number,
    form: form as NetworkSentence['form'],
    text: 'Whole sentence ' + String(document) + ' S' + String(sentence) + '.',
    occurrences: occurrences
      .filter((o) => o.document === document && o.sentence === sentence)
      .map((o) => o.key),
  }));
  const line = (
    id: string,
    source: string,
    target: string,
    os: NetworkOccurrence[],
  ): NetworkLine => {
    const first = os[0] as NetworkOccurrence;
    return {
      id,
      source,
      target,
      reading: first.reading,
      kind: first.kind,
      superseded: first.superseded !== null,
      guarded: first.guards.supersession !== null,
      occurrences: os.map((o) => o.key),
    };
  };
  const examples: NetworkExample[] = ex.map((o, i) => ({
    occurrence: o.key,
    sentence: sentenceKey(o),
    items:
      i === 1
        ? ['neck-pain-example', 'severe-pain-example']
        : i === 3
          ? ['unrelated-example']
          : ['severe-pain-example', 'neck-pain-example'],
  }));
  return {
    schemaVersion: 1,
    envelope: { input: 'aa', producer: 'bb', tables: 'cc', codebook: 'dd' },
    documents: docs,
    coverage,
    occurrences,
    lines: [
      line('line:9', 'pain', 'acute-pain', [d]),
      line('line:2', 'chronic-pain', 'therapy', [c, b, a]),
      line('line:8', 'back-pain', 'acute-pain', [e]),
      line('line:1', 'acute-pain', 'therapy', [c, b, a]),
    ],
    loops: [
      {
        id: 'loop:7',
        concept: 'acute-pain',
        reading: f.reading,
        kind: f.kind,
        superseded: true,
        guarded: true,
        occurrences: [g.key, f.key],
      },
      {
        id: 'loop:2',
        concept: 'neck-pain',
        reading: h.reading,
        kind: h.kind,
        superseded: false,
        guarded: false,
        occurrences: [h.key],
      },
    ],
    statements: [
      {
        id: 'st:8',
        form: 'statement',
        sentence: sentenceKey(j),
        occurrences: [j.key],
        concepts: ['acute-pain', 'therapy'],
        document: null,
      },
      {
        id: 'st:1',
        form: 'eventless',
        sentence: 'impl:4',
        occurrences: [],
        concepts: ['pain', 'neck-pain'],
        document: null,
      },
    ],
    examples,
    concepts: [
      { id: 'therapy', label: 'therapy', class: 'care' },
      { id: 'acute-pain', label: 'acute pain', class: 'condition' },
      { id: 'neck-pain', label: 'neck pain', class: null },
      { id: 'pain', label: 'pain', class: 'condition' },
      { id: 'chronic-pain', label: 'chronic pain', class: 'condition' },
      { id: 'back-pain', label: 'back pain', class: 'unfilled' },
      { id: 'recommendation', label: 'recommendation', class: 'unfilled' },
    ],
    classes: [
      { id: 'condition', filled: true },
      { id: 'care', filled: true },
      { id: 'unfilled', filled: false },
    ],
    boundaries: {
      concept: 'recommendation',
      reading: 'recommendations do not apply',
      conditions: [
        {
          id: 'support:3',
          text: 'Whole sentence support S3.',
          sources: [{ document: 'support', sentence: 3 }],
        },
        {
          id: 'impl:5',
          text: 'Whole sentence impl S5.',
          sources: [{ document: 'impl', sentence: 5 }],
        },
      ],
      lines: [
        { condition: 'impl:5', source: 'pain' },
        { condition: 'support:3', source: 'therapy' },
        { condition: 'support:3', source: 'acute-pain' },
        { condition: 'support:3', source: 'therapy' },
      ],
    },
  };
};

export const layoutFor = (asset: NetworkAsset): LayoutAsset => ({
  schemaVersion: 1,
  envelope: { digest: 'layout', parts: { font: 'f' }, network: { ...asset.envelope } },
  nodes: asset.concepts.map((c, i) => ({
    id: c.id,
    x: i * 13,
    y: i * 23,
    label: [c.label],
    W: i + 20,
    H: i + 10,
    reveal: 0,
    degree: 0,
    component: 1,
  })),
  blocks: [],
  focus: Object.fromEntries(
    focusSets(asset).map((s) => [s.key, s.ids.map((id, i) => [id, i * 7, i * 8] as const)]),
  ),
});

/** Direct scans of the asset; no index maps, relation objects, or document filters from the subject. */
export const oracle = (asset: NetworkAsset) => {
  const doc = new Map(asset.documents.map((d) => [d.id, d.kind]));
  const sentences = new Map(asset.coverage.map((s) => [sentenceKey(s), s]));
  const occurrences = new Map(asset.occurrences.map((o) => [o.key, o]));
  const rule = (key: string, starts: readonly string[] = []): RuleRef => {
    const s = sentences.get(key) as NetworkSentence;
    return {
      sentence: key,
      document: s.document,
      number: s.sentence,
      text: s.text,
      starts: starts.length > 1 ? starts : [],
    };
  };
  const raw = [...asset.lines, ...asset.loops];
  const relations: Relation[] = raw.map((r) => {
    const refs: RuleRef[] = [];
    const os = r.occurrences.map((key) => occurrences.get(key) as NetworkOccurrence);
    for (const o of os)
      if (!refs.some((ref) => ref.sentence === sentenceKey(o)))
        refs.push(rule(sentenceKey(o), o.sources));
    const first = os[0] as NetworkOccurrence;
    return {
      id: r.id,
      form: 'source' in r ? 'line' : 'loop',
      source: 'source' in r ? r.source : null,
      target: 'target' in r ? r.target : r.concept,
      reading: r.reading,
      kind: r.kind,
      superseded: first.superseded,
      scope: first.guards.scope !== null,
      rules: refs,
    };
  });
  const statements: StatementView[] = asset.statements.map((s) => {
    const { document, number, text } = rule(s.sentence);
    return {
      id: s.id,
      form: s.form,
      sentence: s.sentence,
      document,
      number,
      text,
      kind: doc.get(document) as DocumentKind,
      concepts: s.concepts,
    };
  });
  const examples: ExampleView[] = asset.examples.map((e) => {
    const { document, number, text } = rule(e.sentence);
    return {
      sentence: e.sentence,
      document,
      number,
      text,
      kind: doc.get(document) as DocumentKind,
      items: e.items,
    };
  });
  const ids = new Set(asset.concepts.map((c) => c.id));
  const view = (s: ViewSpec, enabled: ReadonlySet<DocumentKind>) => {
    let rr: readonly Relation[] = [],
      ss: readonly StatementView[] = [],
      ee: readonly ExampleView[] = [];
    let focus: string | null = null,
      subject: string | null = null;
    if (s.kind === 'concept' || s.kind === 'pain') {
      subject = s.kind === 'concept' ? s.concept : s.pain;
      if (!ids.has(subject)) return null;
      focus = 'concept:' + subject;
      rr = relations.filter((r) => r.source === subject || r.target === subject);
      ss = statements.filter((st) => st.concepts.includes(subject as string));
    } else if (s.kind === 'rule') {
      if (!sentences.has(s.sentence)) return null;
      rr = relations.filter((r) => r.rules.some((ref) => ref.sentence === s.sentence));
      ss = statements.filter((st) => st.sentence === s.sentence);
      ee = examples.filter((e) => e.sentence === s.sentence);
      if (rr.length > 0) focus = 'rule:' + s.sentence;
    } else if (s.kind === 'trace') {
      const selected = new Set(
        asset.occurrences.filter((o) => o.lines.some((l) => s.lines.includes(l))).map((o) => o.key),
      );
      const rids = new Set(
        raw.filter((r) => r.occurrences.some((o) => selected.has(o))).map((r) => r.id),
      );
      const sids = new Set(
        asset.statements
          .filter((st) => st.occurrences.some((o) => selected.has(o)))
          .map((st) => st.id),
      );
      rr = relations.filter((r) => rids.has(r.id));
      ss = statements.filter((st) => sids.has(st.id));
      ee = examples.filter((_, i) =>
        selected.has((asset.examples[i] as NetworkExample).occurrence),
      );
    } else if (s.kind === 'full') rr = relations;
    return {
      relations: rr.filter((r) => enabled.has(r.kind)),
      statements: ss.filter((st) => enabled.has(st.kind)),
      examples: ee.filter((e) => enabled.has(e.kind)),
      focus,
      subject,
    };
  };
  return { relations, statements, examples, view, rule };
};
