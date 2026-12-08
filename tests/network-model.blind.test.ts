// g5 M1–M16; independent contract oracle, no page or renderer.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Engine } from '../src/engine/session.ts';
import { decodeBindings, type PlTerm } from '../src/engine/terms.ts';
import type {
  DocumentKind,
  LayoutAsset,
  NetworkAsset,
  NetworkScene,
} from '../src/network/asset.ts';
import { focusSets } from '../src/network/geometry.ts';
import {
  canvasOf,
  exampleGroups,
  fillOf,
  focusInputOf,
  groupsOf,
  indexNetwork,
  NetworkDataError,
  readNetwork,
  sceneOf,
  searchNetwork,
  sizesOf,
  supersededOf,
  topConcepts,
  viewOf,
  type ViewSpec,
  type NetworkView,
} from '../src/network/model.ts';
import { QUESTION_CATALOG, QUESTION_IDS } from '../src/questions/catalog.ts';
import {
  all,
  fixture,
  kinds,
  law,
  layoutFor,
  oracle,
  sentenceKey,
  unique,
} from './support/blind-network.ts';
import { holds } from './support/property.ts';

const json = (path: string): unknown =>
  JSON.parse(readFileSync(new URL('../kb/generated/' + path, import.meta.url), 'utf8')) as unknown;
const net = () => readNetwork(json('graph/clinical-network.json'));
const realLayout = () => json('graph/clinical-network-layout.json') as LayoutAsset;
const present = <T>(value: T | null | undefined): T => {
  if (value == null) throw new Error('expected a present value');
  return value;
};
const view = (
  index: ReturnType<typeof indexNetwork>,
  spec: ViewSpec,
  enabled: ReadonlySet<DocumentKind> = all,
): NetworkView => present(viewOf(index, spec, enabled));
const ids = (rows: readonly { id: string }[]): string[] => rows.map((r) => r.id);
const subsets = fc.subarray([...kinds]);
// M6/M13 "then label" (MAIN's ruling): the label read as M6 reads a query, in code-unit order.
const fold = (label: string): string =>
  label
    .toLowerCase()
    .replace(/[-\s]+/g, ' ')
    .trim();
const byLabel = (x: string, y: string): number =>
  fold(x) < fold(y) ? -1 : fold(x) > fold(y) ? 1 : 0;
const unknownId = 'absent-z99';
const refuses = (action: () => unknown, name: string): void => {
  expect(action).toThrow(NetworkDataError);
  expect(action).toThrow(name);
};

const arrayFields = [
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
describe('M1 asset gate', () => {
  it('M1.1 admits version 1 with arrays, including empty arrays', () => {
    const a = fixture();
    expect(readNetwork(a)).toEqual(a);
    expect(
      readNetwork({
        ...a,
        ...Object.fromEntries(arrayFields.map((f) => [f, []])),
        boundaries: { ...a.boundaries, conditions: [], lines: [] },
      }),
    ).toBeDefined();
  });
  it.each([0, 2, '1', null, undefined])('M1.2 refuses schemaVersion %s by name', (version) => {
    refuses(() => readNetwork({ ...fixture(), schemaVersion: version }), 'schemaVersion');
  });
  it.each([...arrayFields, 'boundaries.conditions', 'boundaries.lines'])(
    'M1.3 requires the %s array',
    (field) => {
      holds(
        fc.property(fc.constantFrom(null, undefined, {}, '', 1, false), (value) => {
          const a = fixture();
          const malformed = field.startsWith('boundaries.')
            ? { ...a, boundaries: { ...a.boundaries, [field.slice('boundaries.'.length)]: value } }
            : { ...a, [field]: value };
          refuses(() => readNetwork(malformed), field.split('.').at(-1) as string);
        }),
      );
    },
  );
  it('M1.4 compares envelope records by value, not identity or key order', () => {
    const a = fixture(),
      layout = layoutFor(a);
    const reverse = Object.fromEntries(Object.entries(a.envelope).reverse());
    expect(sceneOf(a, { ...layout, envelope: { ...layout.envelope, network: reverse } })).toEqual({
      network: a,
      layout: { ...layout, envelope: { ...layout.envelope, network: reverse } },
    });
    holds(
      fc.property(fc.constantFrom(...Object.keys(a.envelope)), fc.string(), (key, value) => {
        fc.pre(value !== a.envelope[key]);
        expect(
          sceneOf(a, {
            ...layout,
            envelope: { ...layout.envelope, network: { ...a.envelope, [key]: value } },
          }),
        ).toBeNull();
        const dropped = { ...a.envelope };
        delete dropped[key];
        expect(
          sceneOf(a, { ...layout, envelope: { ...layout.envelope, network: dropped } }),
        ).toBeNull();
      }),
    );
    expect(
      sceneOf(a, {
        ...layout,
        envelope: { ...layout.envelope, network: { ...a.envelope, extra: '1' } },
      }),
    ).toBeNull();
  });
});

describe('M2 index', () => {
  // A single dangling reference per case, so a different refusal cannot hide the one under test.
  const broken: [string, (a: NetworkAsset) => NetworkAsset][] = [
    [
      'line source',
      (a) => ({ ...a, lines: a.lines.map((r, i) => (i === 0 ? { ...r, source: unknownId } : r)) }),
    ],
    [
      'line target',
      (a) => ({ ...a, lines: a.lines.map((r, i) => (i === 0 ? { ...r, target: unknownId } : r)) }),
    ],
    [
      'loop concept',
      (a) => ({ ...a, loops: a.loops.map((r, i) => (i === 0 ? { ...r, concept: unknownId } : r)) }),
    ],
    [
      'line occurrence',
      (a) => ({
        ...a,
        lines: a.lines.map((r, i) => (i === 0 ? { ...r, occurrences: [unknownId] } : r)),
      }),
    ],
    [
      'loop occurrence',
      (a) => ({
        ...a,
        loops: a.loops.map((r, i) => (i === 0 ? { ...r, occurrences: [unknownId] } : r)),
      }),
    ],
    [
      'statement sentence',
      (a) => ({
        ...a,
        statements: a.statements.map((r, i) => (i === 0 ? { ...r, sentence: unknownId } : r)),
      }),
    ],
    [
      'statement concept',
      (a) => ({
        ...a,
        statements: a.statements.map((r, i) => (i === 0 ? { ...r, concepts: [unknownId] } : r)),
      }),
    ],
    [
      'example sentence',
      (a) => ({
        ...a,
        examples: a.examples.map((r, i) => (i === 0 ? { ...r, sentence: unknownId } : r)),
      }),
    ],
    [
      'occurrence document',
      (a) => ({
        ...a,
        occurrences: a.occurrences.map((r, i) => (i === 0 ? { ...r, document: unknownId } : r)),
      }),
    ],
    [
      'occurrence sentence',
      (a) => ({
        ...a,
        occurrences: a.occurrences.map((r, i) => (i === 0 ? { ...r, sentence: 99999 } : r)),
      }),
    ],
    [
      'coverage occurrence',
      (a) => ({
        ...a,
        coverage: a.coverage.map((r, i) => (i === 0 ? { ...r, occurrences: [unknownId] } : r)),
      }),
    ],
    [
      'statement occurrence',
      (a) => ({
        ...a,
        statements: a.statements.map((r, i) => (i === 0 ? { ...r, occurrences: [unknownId] } : r)),
      }),
    ],
    [
      'example occurrence',
      (a) => ({
        ...a,
        examples: a.examples.map((r, i) => (i === 0 ? { ...r, occurrence: unknownId } : r)),
      }),
    ],
    [
      'occurrence source',
      (a) => ({
        ...a,
        occurrences: a.occurrences.map((r, i) => (i === 0 ? { ...r, sources: [unknownId] } : r)),
      }),
    ],
    [
      'occurrence multi-start concept',
      (a) => ({
        ...a,
        occurrences: a.occurrences.map((r) =>
          r.document === 'rec2' && r.sentence === 2
            ? { ...r, sources: [...r.sources, unknownId] }
            : r,
        ),
      }),
    ],
  ];
  it.each(broken)('M2.1 refuses unknown %s by id', (name, corrupt) => {
    refuses(
      () => indexNetwork(corrupt(fixture())),
      name === 'occurrence sentence' ? '99999' : unknownId,
    );
  });
  it.each(['lines', 'loops'] as const)(
    'M2.2 refuses empty %s occurrence memberships by relation id',
    (field) => {
      const a = fixture();
      refuses(
        () =>
          indexNetwork({
            ...a,
            [field]: a[field].map((r, i) => (i === 0 ? { ...r, occurrences: [] } : r)),
          }),
        present(a[field][0]).id,
      );
    },
  );
  it('M2.3 derives clause, occurrence, sentence and concept indexes independently of ordering', () => {
    const a = fixture(),
      index = indexNetwork(a),
      o = oracle(a);
    expect([...index.concepts]).toEqual(a.concepts.map((c) => [c.id, c]));
    expect([...index.sentences]).toEqual(a.coverage.map((s) => [sentenceKey(s), s]));
    for (const c of a.concepts) {
      const expected = present(o.view({ kind: 'concept', concept: c.id }, all));
      const bucket = index.byConcept.get(c.id);
      expect(bucket?.relations ?? [], c.id).toEqual(expected.relations);
      expect(bucket?.statements ?? [], c.id).toEqual(expected.statements);
    }
    for (const s of a.coverage) {
      const key = sentenceKey(s),
        expected = present(o.view({ kind: 'rule', sentence: key }, all));
      const bucket = index.bySentence.get(key);
      expect(bucket?.relations ?? [], key).toEqual(expected.relations);
      expect(bucket?.statements ?? [], key).toEqual(expected.statements);
      expect(bucket?.examples ?? [], key).toEqual(expected.examples);
    }
    for (const oo of a.occurrences) {
      const rs = [...a.lines, ...a.loops].filter((r) => r.occurrences.includes(oo.key));
      const ss = a.statements.filter((s) => s.occurrences.includes(oo.key));
      const ee = a.examples.filter((e) => e.occurrence === oo.key);
      const bucket = index.byOccurrence.get(oo.key);
      expect(ids(bucket?.relations ?? []), oo.key).toEqual(ids(rs));
      expect(ids(bucket?.statements ?? []), oo.key).toEqual(ids(ss));
      expect(bucket?.examples.map((e) => e.items) ?? [], oo.key).toEqual(ee.map((e) => e.items));
    }
    for (const l of unique(a.occurrences.flatMap((oo) => oo.lines))) {
      expect([...(index.byClauseLine.get(l) ?? [])].sort()).toEqual(
        a.occurrences
          .filter((oo) => oo.lines.includes(l))
          .map((oo) => oo.key)
          .sort(),
      );
    }
    expect(index.byClauseLine.has(99999)).toBe(false);
  });
});

describe('M3 relation', () => {
  it('M3.1 preserves both forms, metadata, order, whole sentence and distinct sentence starts', () => {
    const a = fixture(),
      index = indexNetwork(a);
    expect(index.relations).toEqual(oracle(a).relations);
  });
  // Both relation forms can merge occurrences with equal complete readings.
  it.each(['line', 'loop'] as const)(
    'M3.2 refuses disagreeing %s scope and supersession records',
    (form) => {
      const a = fixture(),
        r = present(
          form === 'line'
            ? a.lines.find((l) => l.occurrences.length > 1)
            : a.loops.find((l) => l.occurrences.length > 1),
        );
      const key = present(r.occurrences[1]);
      for (const change of [
        { guards: { scope: null, supersession: 'guard date' } },
        { guards: { scope: 'scope-b', supersession: 'guard date' } },
        { superseded: null },
        { superseded: { ...law, date: 20221230 } },
        { superseded: { ...law, law: 'Another law' } },
        { superseded: { ...law, url: 'https://example.org/another-law' } },
      ]) {
        const invalid = {
          ...a,
          occurrences: a.occurrences.map((o) => (o.key === key ? { ...o, ...change } : o)),
        };
        expect(() => indexNetwork(invalid), JSON.stringify(change)).toThrow(NetworkDataError);
        const field = 'guards' in change ? 'scope' : 'supersed|supersession';
        expect(() => indexNetwork(invalid), JSON.stringify(change)).toThrow(
          new RegExp(r.id + '|' + field, 'i'),
        );
      }
    },
  );
  it('M3.3 agrees with raw relation readings and rule data for every shipped relation', () => {
    const a = net();
    expect(indexNetwork(a).relations).toEqual(oracle(a).relations);
  });
});

describe('M4 view sets', () => {
  const specimens: ViewSpec[] = [
    { kind: 'pain', pain: 'acute-pain' },
    { kind: 'pain', pain: 'subacute-pain' },
    { kind: 'concept', concept: 'therapy' },
    { kind: 'concept', concept: 'recommendation' },
    { kind: 'concept', concept: unknownId },
    { kind: 'rule', sentence: 'rec:2' },
    { kind: 'rule', sentence: 'rec2:3' },
    { kind: 'rule', sentence: 'impl:3' },
    { kind: 'rule', sentence: 'impl:4' },
    { kind: 'rule', sentence: 'rec:1' },
    { kind: 'rule', sentence: unknownId },
    { kind: 'full' },
    { kind: 'boundaries' },
    { kind: 'trace', lines: [52, 41, 21, 22, 13, 16, 18, 99999, 41] },
    { kind: 'trace', lines: [] },
    { kind: 'trace', lines: [99999] },
  ];
  it.each(specimens)('M4.1 view %j obeys selection and kind subsets', (spec) => {
    const a = fixture(),
      index = indexNetwork(a),
      o = oracle(a);
    // Exhaust every kind chip combination, including none and all.
    for (let mask = 0; mask < 8; mask++) {
      const enabled = new Set(kinds.filter((_, i) => mask & (1 << i)));
      expect(viewOf(index, spec, enabled), JSON.stringify([...enabled])).toEqual(
        o.view(spec, enabled),
      );
    }
  });
  it('M4.2 arbitrary traces ignore duplicate, repeated and foreign proof lines; asset order survives', () => {
    const a = fixture(),
      index = indexNetwork(a),
      o = oracle(a);
    const lineDomain = unique(a.occurrences.flatMap((oo) => oo.lines));
    holds(
      fc.property(
        fc.array(fc.constantFrom(...lineDomain, 99999, -1), { maxLength: 50 }),
        subsets,
        (lines, selected) => {
          const s = { kind: 'trace', lines } as const,
            enabled = new Set(selected);
          expect(viewOf(index, s, enabled)).toEqual(o.view(s, enabled));
          expect(viewOf(index, { kind: 'trace', lines: [...lines].reverse() }, enabled)).toEqual(
            o.view(s, enabled),
          );
        },
      ),
    );
  });
});

describe('M5 totality', () => {
  it('M5.1 every shipped concept and rule has exactly its asset relations and statements; examples beside rules', () => {
    const a = net(),
      index = indexNetwork(a),
      o = oracle(a);
    const conceptUnion = new Set<string>(),
      statementUnion = new Set<string>();
    for (const c of a.concepts) {
      const s = { kind: 'concept', concept: c.id } as const;
      const result = view(index, s),
        expected = present(o.view(s, all));
      expect(ids(result.relations), c.id).toEqual(ids(expected.relations));
      expect(ids(result.statements), c.id).toEqual(ids(expected.statements));
      for (const r of result.relations) conceptUnion.add(r.id);
      for (const st of result.statements) statementUnion.add(st.id);
    }
    expect([...conceptUnion].sort()).toEqual(ids([...a.lines, ...a.loops]).sort());
    expect([...statementUnion].sort()).toEqual(ids(a.statements).sort());
    for (const row of a.coverage) {
      const key = sentenceKey(row),
        s = { kind: 'rule', sentence: key } as const;
      const result = view(index, s),
        expected = present(o.view(s, all));
      expect(ids(result.relations), key).toEqual(ids(expected.relations));
      expect(ids(result.statements), key).toEqual(ids(expected.statements));
      expect(result.examples, key).toEqual(expected.examples);
      if (row.form === 'advice' || row.form === 'eventless') {
        expect(
          result.relations.length + result.statements.length + result.examples.length,
          key,
        ).toBeGreaterThan(0);
      }
    }
  });
  it('M5.2 generated shipped views and kind sets equal the direct-scan oracle', () => {
    const a = net(),
      index = indexNetwork(a),
      o = oracle(a);
    const domain: ViewSpec[] = [
      ...a.concepts.map((c) => ({ kind: 'concept', concept: c.id }) as const),
      ...a.coverage.map((r) => ({ kind: 'rule', sentence: sentenceKey(r) }) as const),
    ];
    holds(
      fc.property(fc.constantFrom(...domain), subsets, (s, selected) => {
        const enabled = new Set(selected);
        expect(viewOf(index, s, enabled)).toEqual(o.view(s, enabled));
      }),
    );
  });
});

describe('M6 search', () => {
  it('M6.1 exact label outranks degree, then descending incident line count and label ties; cap and total independent', () => {
    const a = fixture(),
      index = indexNetwork(a);
    const matches = ['pain', 'acute-pain', 'back-pain', 'chronic-pain', 'neck-pain'];
    for (let cap = 0; cap <= matches.length + 1; cap++) {
      expect(ids(searchNetwork(index, 'PAIN', cap).concepts)).toEqual(matches.slice(0, cap));
      expect(searchNetwork(index, 'PAIN', cap).total).toBe(matches.length);
    }
    expect(ids(searchNetwork(index, '  ACUTE---  PaIn ', 10).concepts)).toEqual(['acute-pain']);
    expect(ids(searchNetwork(index, 'pAi', 10).concepts)).toEqual([
      'acute-pain',
      'back-pain',
      'chronic-pain',
      'pain',
      'neck-pain',
    ]);
  });
  it('M6.2 searches example terms alone, independent of the concept cap; empty queries return nothing', () => {
    const a = fixture(),
      index = indexNetwork(a);
    const examples = oracle(a).examples;
    expect(searchNetwork(index, 'SeVERE -  pAiN', 0)).toEqual({
      concepts: [],
      total: 0,
      examples: examples.slice(0, 3),
    });
    expect(searchNetwork(index, 'unrelated', 1)).toEqual({
      concepts: [],
      total: 0,
      examples: examples.slice(3),
    });
    for (const q of ['', '  ', ' - - ', 'not-a-term'])
      expect(searchNetwork(index, q, 100), q).toEqual({ concepts: [], total: 0, examples: [] });
  });
  it('M6.3 replacing separating spaces by hyphens and case changes preserves matches and cap', () => {
    const a = fixture(),
      index = indexNetwork(a);
    holds(
      fc.property(
        fc.constantFrom(
          'acute pain',
          'chronic pain',
          'back pain',
          'severe pain',
          'neck pain',
          'pain',
        ),
        fc.constantFrom('-', '   ', ' -- ', '- -'),
        fc.nat(10),
        (q, sep, limit) => {
          expect(searchNetwork(index, q.toUpperCase().replaceAll(' ', sep), limit)).toEqual(
            searchNetwork(index, q, limit),
          );
        },
      ),
    );
  });
  it('M6.5 pinned suffix substring of a KB example item', () => {
    const a = fixture(),
      index = indexNetwork(a);
    // Seed 20261104 shrank to query "neck-pain-e", cap 0. MAIN's ruling: an item matches as the
    // reader sees it (P6: less its `-example` suffix), so the suffix's letters match nothing.
    const neck = oracle(a).examples.filter((e) =>
      e.items.some((item) => item.startsWith('neck-pain')),
    );
    expect(neck.length).toBeGreaterThan(0);
    expect(searchNetwork(index, 'neck-pain-e', 0)).toEqual({
      concepts: [],
      total: 0,
      examples: [],
    });
    expect(searchNetwork(index, 'neck-pain', 0).examples).toEqual(neck);
  });
  it('M6.4 generated substrings match direct label and example scans, rank then cap', () => {
    const a = fixture(),
      index = indexNetwork(a);
    const examples = oracle(a).examples;
    const normalize = (q: string) =>
      q
        .toLowerCase()
        .replace(/[-\s]+/g, ' ')
        .trim();
    const phrases = [
      ...a.concepts.map((c) => c.label),
      ...a.examples.flatMap((ex) => ex.items),
      'not present',
    ];
    holds(
      fc.property(
        fc.constantFrom(...phrases),
        fc.nat(30),
        fc.nat(30),
        fc.nat(10),
        (phrase, start, len, limit) => {
          const query = phrase.slice(
            start % (phrase.length + 1),
            (start % (phrase.length + 1)) + len,
          );
          const q = normalize(query);
          if (q === '') {
            expect(searchNetwork(index, query, limit)).toEqual({
              concepts: [],
              total: 0,
              examples: [],
            });
            return;
          }
          const degree = (id: string) =>
            a.lines.filter((l) => l.source === id || l.target === id).length;
          const matching = a.concepts
            .filter((c) => normalize(c.label).includes(q))
            .sort(
              (x, y) =>
                Number(normalize(y.label) === q) - Number(normalize(x.label) === q) ||
                degree(y.id) - degree(x.id) ||
                byLabel(x.label, y.label),
            );
          // An item as the reader sees it (MAIN's ruling): less its `-example` suffix.
          const lists = examples.filter((e) =>
            e.items.some((item) => normalize(item.replace(/-example$/u, '')).includes(q)),
          );
          expect(searchNetwork(index, query, limit)).toEqual({
            concepts: matching.slice(0, limit),
            total: matching.length,
            examples: lists,
          });
        },
      ),
    );
  });
});

const proofLines = (term: PlTerm | undefined): number[] => {
  if (term?.kind !== 'list') throw new Error('expected proof list');
  return term.items.flatMap((item) => {
    if (item.kind !== 'compound') throw new Error('expected proof step');
    if (item.functor !== 'node') return [];
    const site = item.args[0];
    if (site?.kind !== 'compound' || site.functor !== 'line' || site.args[0]?.kind !== 'integer')
      throw new Error('expected clause line');
    return [Number(site.args[0].value), ...proofLines(item.args[2])];
  });
};

describe('M7 live proof trace', () => {
  let engine: Engine;
  let a: NetworkAsset;
  let index: ReturnType<typeof indexNetwork>;
  let o: ReturnType<typeof oracle>;
  beforeAll(async () => {
    const require = createRequire(import.meta.url);
    type Load = (bytes: Uint8Array) => (options?: Record<string, unknown>) => Promise<Engine>;
    const mod = require('swipl-wasm/dist/loadImageDefault.js') as Load | { default: Load };
    const load = typeof mod === 'function' ? mod : mod.default;
    engine = await load(
      new Uint8Array(readFileSync(new URL('../kb/generated/kb.pvm', import.meta.url))),
    )({ arguments: ['-q'] });
    a = net();
    index = indexNetwork(a);
    o = oracle(a);
  });
  it.each(QUESTION_IDS)('M7.1 live proof of %s selects only cited sentences', (q) => {
    // Execute the catalog's own goal through the live proof interpreter.
    const rows = [
      ...engine.prolog.query(
        'mi((' + QUESTION_CATALOG[q].goal + '),1,P),Answer=clinical_answer(Doc,_,_)',
      ),
    ];
    expect(rows.length, q).toBeGreaterThan(0);
    for (const row of rows) {
      const bindings = decodeBindings(row),
        doc = bindings.Doc;
      if (doc?.kind !== 'atom') throw new Error(q + ': missing answer document');
      const lines = unique(proofLines(bindings.P));
      expect(lines.length, q).toBeGreaterThan(0);
      const lineSet = new Set(lines);
      const selected = a.occurrences.filter((oc) => oc.lines.some((l) => lineSet.has(l)));
      expect(selected.length, q + '/' + doc.value).toBeGreaterThan(0);
      expect(unique(selected.map((oc) => oc.document))).toEqual([doc.value]);
      const s = { kind: 'trace', lines } as const;
      const result = view(index, s);
      expect(result).toEqual(o.view(s, all));
      const cited = json('provenance/documents/' + doc.value + '.json') as {
        clauses: readonly { line: number; sentence: number | null }[];
      };
      const drawn = new Set([
        ...result.relations.flatMap((r) => r.rules.map((ref) => ref.sentence)),
        ...result.statements.map((st) => st.sentence),
        ...result.examples.map((e) => e.sentence),
      ]);
      const citedNumbers = new Set(
        cited.clauses
          .filter((clause) => clause.sentence !== null && lineSet.has(clause.line))
          .map((clause) => clause.sentence as number),
      );
      // The compiled clinical_rule/3 rows are the per-sentence source fragments of this answer
      // (proof.md). Check them too: a missing sentence in the proof must not make this vacuous.
      const fragments = decodeBindings(
        engine.prolog.query("findall(S,clinical_rule('" + doc.value + "',S,_),Ss)").once(),
      ).Ss;
      if (fragments?.kind !== 'list') throw new Error('missing answer source fragments');
      expect(fragments.items.length).toBeGreaterThan(0);
      for (const item of fragments.items) {
        if (item.kind !== 'integer') throw new Error('invalid source sentence');
        citedNumbers.add(Number(item.value));
      }
      for (const sentence of citedNumbers) {
        const key = doc.value + ':' + String(sentence);
        const byRule = present(o.view({ kind: 'rule', sentence: key }, all));
        if (byRule.relations.length + byRule.statements.length + byRule.examples.length > 0)
          expect(drawn, key).toContain(key);
      }
      const unowned = lines.filter((l) => !a.occurrences.some((oc) => oc.lines.includes(l)));
      expect(view(index, { kind: 'trace', lines: unowned })).toEqual({
        relations: [],
        statements: [],
        examples: [],
        focus: null,
        subject: null,
      });
    }
  });
});

const sceneIdOracle = (scene: NetworkScene) => {
  const nodeIds = new Set(scene.layout.nodes.map((n) => n.id));
  const conceptIds = new Set(scene.network.concepts.map((c) => c.id));
  const lines = new Map(scene.network.lines.map((l) => [l.id, l]));
  return (draw: ReturnType<typeof canvasOf>): void => {
    if (draw?.kind !== 'focus') return;
    const focused = new Set(draw.nodes.map((n) => n[0]));
    for (const id of focused) {
      expect(nodeIds.has(id), id).toBe(true);
      expect(conceptIds.has(id), id).toBe(true);
    }
    for (const id of draw.lines) {
      const line = present(lines.get(id));
      expect(focused.has(line.source), id).toBe(true);
      expect(focused.has(line.target), id).toBe(true);
    }
    if (draw.subject !== null) expect(focused.has(draw.subject)).toBe(true);
  };
};

describe('M8 canvas views', () => {
  it('M8.1 full, concept, pain, rule, boundaries and non-drawing rule', () => {
    const a = fixture(),
      layout = layoutFor(a),
      scene = present(sceneOf(a, layout)),
      index = indexNetwork(a);
    const assertSceneIds = sceneIdOracle(scene);
    const full = { kind: 'full' } as const;
    expect(canvasOf(full, view(index, full), scene)).toEqual({ kind: 'full', scene });
    const specimens: ViewSpec[] = [
      { kind: 'concept', concept: 'acute-pain' },
      { kind: 'pain', pain: 'acute-pain' },
      { kind: 'rule', sentence: 'rec:2' },
      { kind: 'rule', sentence: 'rec:3' },
    ];
    for (const s of specimens)
      for (let mask = 0; mask < 8; mask++) {
        const v = view(index, s, new Set(kinds.filter((_, i) => mask & (1 << i))));
        const drawn = canvasOf(s, v, scene);
        expect(drawn).toEqual({
          kind: 'focus',
          scene,
          subject: s.kind === 'rule' ? null : 'acute-pain',
          nodes: layout.focus[present(v.focus)],
          lines: ids(v.relations.filter((r) => r.form === 'line')),
        });
        assertSceneIds(drawn);
      }
    for (const s of [
      { kind: 'rule', sentence: 'rec:1' },
      { kind: 'rule', sentence: 'impl:3' },
      { kind: 'boundaries' },
    ] as const)
      expect(canvasOf(s, view(index, s), scene)).toBeNull();
  });
  it('M8.2 absent layout focus entry is a no-drawing result', () => {
    const a = fixture(),
      layout = layoutFor(a),
      index = indexNetwork(a);
    const s = { kind: 'concept', concept: 'acute-pain' } as const;
    const focus = { ...layout.focus };
    delete focus['concept:acute-pain'];
    expect(canvasOf(s, view(index, s), present(sceneOf(a, { ...layout, focus })))).toBeNull();
  });
  it('M8.3 every shipped focus hands only valid ids to the adapter', () => {
    const a = net(),
      layout = realLayout(),
      scene = present(sceneOf(a, layout)),
      index = indexNetwork(a);
    const assertSceneIds = sceneIdOracle(scene);
    for (const set of focusSets(a)) {
      const s: ViewSpec =
        set.subject === null
          ? { kind: 'rule', sentence: set.key.slice('rule:'.length) }
          : { kind: 'concept', concept: set.subject };
      const v = view(index, s),
        draw = canvasOf(s, v, scene);
      expect(draw?.kind, set.key).toBe('focus');
      expect(draw?.kind === 'focus' ? draw.lines : [], set.key).toEqual(ids(set.lines));
      assertSceneIds(draw);
    }
  });
});

describe('M9 shared focus sets', () => {
  it('M9.1 every concept/rule view has the exact line set used to lay it out', () => {
    const a = net(),
      index = indexNetwork(a),
      sets = focusSets(a);
    expect([...index.focusKeys].sort()).toEqual(sets.map((s) => s.key).sort());
    for (const set of sets) {
      const spec: ViewSpec =
        set.subject === null
          ? { kind: 'rule', sentence: set.key.slice(5) }
          : { kind: 'concept', concept: set.subject };
      const v = view(index, spec);
      expect(v.focus).toBe(set.key);
      expect(ids(v.relations.filter((r) => r.form === 'line')), set.key).toEqual(ids(set.lines));
    }
  });
});

describe('M10 boundaries', () => {
  it('M10.1 condition order, whole text, source sentences and first-seen distinct concepts', () => {
    const a = fixture();
    const expected = a.boundaries.conditions.map((c) => ({
      ...c,
      concepts: unique(a.boundaries.lines.filter((l) => l.condition === c.id).map((l) => l.source)),
    }));
    expect(indexNetwork(a).boundaries).toEqual(expected);
  });
  it.each(['concept', 'condition', 'source'] as const)(
    'M10.2 refuses undefined boundary %s',
    (field) => {
      const a = fixture(),
        b = a.boundaries;
      const boundaries =
        field === 'concept'
          ? { ...b, concept: unknownId }
          : { ...b, lines: b.lines.map((l, i) => (i === 0 ? { ...l, [field]: unknownId } : l)) };
      refuses(() => indexNetwork({ ...a, boundaries }), unknownId);
    },
  );
});

describe('M11 trace drawing', () => {
  it('M11.1 arbitrary trace subsets map to sorted unique concept ids, line order and exact laid-out positions', () => {
    const a = fixture(),
      index = indexNetwork(a),
      layout = layoutFor(a),
      scene = present(sceneOf(a, layout));
    const o = oracle(a);
    const assertSceneIds = sceneIdOracle(scene);
    holds(
      fc.property(
        fc.array(fc.constantFrom(...unique(a.occurrences.flatMap((oc) => oc.lines)), 99999)),
        subsets,
        (lines, selected) => {
          const s = { kind: 'trace', lines } as const,
            enabled = new Set(selected),
            v = view(index, s, enabled);
          const expected = present(o.view(s, enabled)).relations;
          const nodes = unique(
            expected.flatMap((r) => (r.source === null ? [r.target] : [r.source, r.target])),
          ).sort();
          const edges = expected
            .filter((r) => r.form === 'line')
            .map((r) => ({ source: r.source, target: r.target }));
          expect(focusInputOf(v)).toEqual({ subject: null, ids: nodes, lines: edges });
          expect(canvasOf(s, v, scene)).toBeNull();
          expect(canvasOf(s, v, scene, null)).toBeNull();
          const laidOut = nodes.map((id, i) => [id, 70 + i, -30 - i] as const);
          if (nodes.length > 0) {
            const draw = canvasOf(s, v, scene, laidOut);
            expect(draw).toEqual({
              kind: 'focus',
              scene,
              subject: null,
              nodes: laidOut,
              lines: ids(expected.filter((r) => r.form === 'line')),
            });
            assertSceneIds(draw);
          }
        },
      ),
    );
  });
  it('M11.2 maps every layout node to its own exact label dimensions', () => {
    for (const layout of [layoutFor(fixture()), realLayout()])
      expect(sizesOf(layout)).toEqual(new Map(layout.nodes.map((n) => [n.id, { W: n.W, H: n.H }])));
  });
});

describe('M12 groups', () => {
  it('M12.1 every generated concept view partitions in original order and nothing repeats or disappears', () => {
    const a = net(),
      index = indexNetwork(a);
    holds(
      fc.property(fc.constantFrom(...ids(a.concepts)), subsets, (concept, selected) => {
        const relation = view(index, { kind: 'concept', concept }, new Set(selected)).relations;
        const g = groupsOf(relation, concept);
        expect(g).toEqual({
          from: relation.filter((r) => r.form === 'line' && r.source === concept),
          about: relation.filter((r) => r.form === 'loop'),
          to: relation.filter((r) => r.form === 'line' && r.source !== concept),
        });
        expect(ids([...g.from, ...g.about, ...g.to]).sort()).toEqual(ids(relation).sort());
      }),
    );
  });
  it('M12.2 concept with incoming, outgoing and loops preserves each group independently', () => {
    const a = fixture(),
      index = indexNetwork(a),
      r = view(index, { kind: 'concept', concept: 'acute-pain' }).relations;
    const g = groupsOf(r, 'acute-pain');
    expect(ids(g.from)).toEqual(['line:1']);
    expect(ids(g.about)).toEqual(['loop:7']);
    expect(ids(g.to)).toEqual(['line:9', 'line:8']);
  });
});

const rankByLineDegree = (a: NetworkAsset) =>
  a.concepts
    .map((c) => ({
      c,
      count: a.lines.filter((l) => l.source === c.id || l.target === c.id).length,
    }))
    .filter((r) => r.count > 0)
    .sort((x, y) => y.count - x.count || byLabel(x.c.label, y.c.label))
    .map((r) => r.c);

describe('M13 most connected', () => {
  it('M13.1 models degree over lines alone; descending count, then label; caps incl. zero', () => {
    const a = fixture(),
      index = indexNetwork(a);
    const expected = ['acute-pain', 'therapy', 'back-pain', 'chronic-pain', 'pain'];
    for (let n = 0; n <= a.concepts.length + 1; n++)
      expect(ids(topConcepts(index, n))).toEqual(expected.slice(0, n));
    expect(index.degree.get('neck-pain') ?? 0).toBe(0);
  });
  it('M13.3 pinned minimal mixed-case degree tie at cap 17', () => {
    const a = net(),
      index = indexNetwork(a);
    // Seed 20261104 shrank the cap to 17: alphabetical methadone treatment before NSAID.
    const rank = rankByLineDegree(a);
    expect(topConcepts(index, 17)).toEqual(rank.slice(0, 17));
  });
  it('M13.2 generated caps agree with independent shipped line census', () => {
    const a = net(),
      index = indexNetwork(a);
    const rank = rankByLineDegree(a);
    holds(
      fc.property(fc.nat(a.concepts.length + 1), (n) => {
        expect(topConcepts(index, n)).toEqual(rank.slice(0, n));
      }),
    );
  });
});

describe('M14 fills and supersessions', () => {
  it('M14.1 filled, unfilled, none, unknown concept and undeclared class', () => {
    const a = fixture(),
      index = indexNetwork(a);
    expect(fillOf(index, 'acute-pain')).toBe('--concept-condition');
    expect(fillOf(index, 'therapy')).toBe('--concept-care');
    expect(fillOf(index, 'neck-pain')).toBe('--concept-other');
    expect(fillOf(index, 'back-pain')).toBe('--concept-other');
    expect(fillOf(index, unknownId)).toBe('--concept-other');
    const changed = indexNetwork({
      ...a,
      concepts: a.concepts.map((c) => (c.id === 'therapy' ? { ...c, class: 'unknown-class' } : c)),
    });
    expect(fillOf(changed, 'therapy')).toBe('--concept-other');
    const shipped = net(),
      live = indexNetwork(shipped);
    for (const c of shipped.concepts) {
      const filled = shipped.classes.some((cl) => cl.id === c.class && cl.filled);
      expect(fillOf(live, c.id), c.id).toBe('--concept-' + (filled ? c.class : 'other'));
    }
  });
  it('M14.2 superseded line and loop records in original order across kind subsets', () => {
    for (const a of [fixture(), net()]) {
      const index = indexNetwork(a),
        expected = oracle(a).relations.filter((r) => r.superseded !== null);
      for (let mask = 0; mask < 8; mask++) {
        const enabled = new Set(kinds.filter((_, i) => mask & (1 << i)));
        expect(supersededOf(index, enabled)).toEqual(expected.filter((r) => enabled.has(r.kind)));
      }
    }
  });
});

describe('M15 grades', () => {
  it('M15.1 more than one grade per document, only grade forms, in asset order', () => {
    for (const a of [fixture(), net()]) {
      const index = indexNetwork(a),
        o = oracle(a);
      const expected = new Map(
        a.documents.flatMap((d) => {
          const grades = a.coverage
            .filter((s) => s.document === d.id && s.form === 'grade')
            .map((s) => o.rule(sentenceKey(s)));
          return grades.length === 0 ? [] : [[d.id, grades] as const];
        }),
      );
      expect(index.grades).toEqual(expected);
      for (const grades of expected.values())
        for (const grade of grades) {
          const v = view(index, { kind: 'rule', sentence: grade.sentence });
          expect(v.relations).toEqual([]);
          expect(v.statements).toEqual([]);
          expect(v.examples).toEqual([]);
          expect(v.focus).toBeNull();
        }
    }
  });
});

describe('M16 example groups', () => {
  it('M16.1 all shipped sentence groups keep precisely the distinct lists in first appearance order', () => {
    const a = net(),
      index = indexNetwork(a),
      groups = exampleGroups(index.examples);
    const ordered = unique(a.examples.map((e) => e.sentence));
    expect(groups.map((g) => g.sentence)).toEqual(ordered);
    for (const g of groups) {
      const rows = unique(
        a.examples.filter((e) => e.sentence === g.sentence).map((e) => JSON.stringify(e.items)),
      ).map((s) => JSON.parse(s) as string[]);
      expect(g.lists, g.sentence).toEqual(rows);
      const row = present(a.coverage.find((s) => sentenceKey(s) === g.sentence));
      expect(g.document).toBe(row.document);
      expect(g.number).toBe(row.sentence);
    }
  });
  it('M16.2 stable groups and list order under interleaving, repetition and empty input', () => {
    const base = indexNetwork(fixture()).examples;
    const first = present(base[0]),
      second = present(base[1]),
      last = present(base[3]);
    // Same items in the opposite order is a distinct list.
    const other = { ...first, sentence: 'support:9', document: 'support', number: 9 };
    const domain = [first, second, last, other];
    expect(exampleGroups([])).toEqual([]);
    holds(
      fc.property(fc.array(fc.constantFrom(...domain), { maxLength: 30 }), (input) => {
        const expected = unique(input.map((e) => e.sentence)).map((sentence) => {
          const members = input.filter((e) => e.sentence === sentence),
            e = present(members[0]);
          return {
            sentence,
            document: e.document,
            number: e.number,
            lists: unique(members.map((m) => JSON.stringify(m.items))).map(
              (s) => JSON.parse(s) as string[],
            ),
          };
        });
        expect(exampleGroups(input)).toEqual(expected);
      }),
    );
  });
});
