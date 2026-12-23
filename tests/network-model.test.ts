// g5 (.agent/contracts/g5.md): the network page's model — the asset gate (M1), the index (M2), a
// relation's own values (M3), the view sets (M4), nothing disappearing (M5), search (M6), the canvas
// view (M8) and the one set definition (M9). Expectations come from the contract and from a raw walk
// of the asset, never from the model's own index.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import type { DocumentKind, LayoutAsset, NetworkAsset } from '../src/network/asset.ts';
import * as focus from '../src/network/focus.ts';
import * as geometry from '../src/network/geometry.ts';
import {
  DOCUMENT_KINDS,
  NetworkDataError,
  canvasOf,
  exampleGroups,
  exampleLabel,
  fillOf,
  focusInputOf,
  groupsOf,
  indexNetwork,
  isoDate,
  labelOrder,
  readLayout,
  readNetwork,
  sceneOf,
  searchNetwork,
  sizesOf,
  supersededOf,
  topConcepts,
  viewOf,
  type ViewSpec,
} from '../src/network/model.ts';
import { webLink } from '../src/web-link.ts';

import { LAW, O, TEXT, occurrence, tiny, tinyLayout } from './network-fixture.ts';
import { holds } from './support/property.js';

const ROOT = join(import.meta.dirname, '..');
const ALL: ReadonlySet<DocumentKind> = new Set(DOCUMENT_KINDS);
const only = (...kinds: DocumentKind[]): ReadonlySet<DocumentKind> => new Set(kinds);
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const ids = (rows: readonly { readonly id: string }[]): string[] => rows.map((r) => r.id);
const view = (spec: ViewSpec, kinds = ALL, asset = tiny()) => {
  const out = viewOf(indexNetwork(asset), spec, kinds);
  if (out === null) throw new Error('no view');
  return out;
};

describe('M1 asset gate', () => {
  it('M1.1 returns a version-1 network as it is', () => {
    const asset = tiny();
    expect(readNetwork(asset)).toBe(asset);
  });

  it.each([
    'schemaVersion',
    'envelope',
    'documents',
    'coverage',
    'occurrences',
    'lines',
    'loops',
    'statements',
    'examples',
    'concepts',
    'classes',
    'boundaries',
  ])('M1.2 refuses a network without %s, by that name', (field) => {
    const asset = clone(tiny()) as unknown as Record<string, unknown>;
    delete asset[field];
    expect(() => readNetwork(asset)).toThrow(NetworkDataError);
    expect(() => readNetwork(asset)).toThrow(field);
  });

  it('M1.2 refuses another schema version, a non-array collection and boundaries without conditions', () => {
    expect(() => readNetwork({ ...tiny(), schemaVersion: 2 })).toThrow(/schemaVersion/u);
    expect(() => readNetwork({ ...tiny(), lines: {} })).toThrow(/lines/u);
    expect(() => readNetwork({ ...tiny(), boundaries: { concept: 'x', reading: 'y' } })).toThrow(
      /boundaries\.conditions/u,
    );
    expect(() => readNetwork(null)).toThrow(NetworkDataError);
    expect(() => readNetwork('{}')).toThrow(NetworkDataError);
  });

  it.each(['concept', 'reading'])(
    'M1.2 refuses boundaries whose %s is no text, by that field (consultant-16 r2 V8)',
    (field) => {
      const asset = tiny();
      const bad = { ...asset, boundaries: { ...asset.boundaries, [field]: 42 } };
      expect(() => readNetwork(bad)).toThrow(NetworkDataError);
      expect(() => readNetwork(bad)).toThrow(`boundaries.${field}`);
    },
  );

  it('M1.3 refuses a layout that is no object as NetworkDataError', () => {
    expect(() => readLayout(null)).toThrow(NetworkDataError);
    expect(() => readLayout('{}')).toThrow(NetworkDataError);
  });

  it('M1.3 reads a version-1 layout and refuses another by the field', () => {
    const layout = tinyLayout(tiny());
    expect(readLayout(layout)).toBe(layout);
    expect(() => readLayout({ ...layout, schemaVersion: 3 })).toThrow(/schemaVersion/u);
    expect(() => readLayout({ ...layout, nodes: undefined })).toThrow(/nodes/u);
    expect(() => readLayout({ ...layout, focus: [] })).toThrow(/focus/u);
    expect(() => readLayout({ ...layout, envelope: { digest: 'x', parts: {} } })).toThrow(
      /envelope\.network/u,
    );
  });

  it('M1.4 makes a scene only when the layout names this network', () => {
    const network = tiny();
    const layout = tinyLayout(network);
    expect(sceneOf(network, layout)).toEqual({ network, layout });
    const reordered = {
      ...layout,
      envelope: {
        ...layout.envelope,
        network: Object.fromEntries(Object.entries(network.envelope).reverse()),
      },
    };
    expect(sceneOf(network, reordered)).not.toBeNull();
    for (const key of Object.keys(network.envelope)) {
      const other = {
        ...layout,
        envelope: { ...layout.envelope, network: { ...network.envelope, [key]: 'zz' } },
      };
      expect(sceneOf(network, other), key).toBeNull();
    }
    const fewer = Object.fromEntries(
      Object.entries(network.envelope).filter(([key]) => key !== 'input'),
    );
    expect(
      sceneOf(network, { ...layout, envelope: { ...layout.envelope, network: fewer } }),
    ).toBeNull();
    expect(
      sceneOf(network, {
        ...layout,
        envelope: { ...layout.envelope, network: { ...network.envelope, extra: 'x' } },
      }),
    ).toBeNull();
  });

  it('M1.5 makes no scene from a layout whose nodes or focus views name a concept the network lacks', () => {
    const network = tiny();
    const layout = tinyLayout(network);
    const [node] = layout.nodes;
    if (node === undefined) throw new Error('fixture layout');
    const held = layout.focus['concept:acute-pain'] ?? [];
    expect(held.length).toBeGreaterThan(0);
    const focusGhost = {
      ...layout,
      focus: { ...layout.focus, 'concept:acute-pain': [...held, ['ghost', 1, 2] as const] },
    };
    expect(sceneOf(network, focusGhost)).toBeNull();
    expect(
      sceneOf(network, { ...layout, nodes: [...layout.nodes, { ...node, id: 'ghost' }] }),
    ).toBeNull();
  });
});

describe('M2 index', () => {
  it.each([
    [
      'a line end',
      (a: NetworkAsset) => ({ ...a, lines: [{ ...a.lines[0]!, target: 'ghost' }] }),
      /line:1.*ghost/u,
    ],
    [
      'a line occurrence',
      (a: NetworkAsset) => ({ ...a, lines: [{ ...a.lines[0]!, occurrences: ['x:1#1@ref(1)'] }] }),
      /line:1.*x:1#1@ref\(1\)/u,
    ],
    [
      'a line without occurrences',
      (a: NetworkAsset) => ({ ...a, lines: [{ ...a.lines[0]!, occurrences: [] }] }),
      /line:1/u,
    ],
    [
      'a loop concept',
      (a: NetworkAsset) => ({ ...a, loops: [{ ...a.loops[0]!, concept: 'ghost' }] }),
      /loop:1.*ghost/u,
    ],
    [
      'a loop occurrence',
      (a: NetworkAsset) => ({ ...a, loops: [{ ...a.loops[0]!, occurrences: ['y:2#1@ref(1)'] }] }),
      /loop:1.*y:2#1@ref\(1\)/u,
    ],
    [
      'a statement sentence',
      (a: NetworkAsset) => ({ ...a, statements: [{ ...a.statements[0]!, sentence: 'zz:9' }] }),
      /st:1.*zz:9/u,
    ],
    [
      'a statement concept',
      (a: NetworkAsset) => ({ ...a, statements: [{ ...a.statements[0]!, concepts: ['ghost'] }] }),
      /st:1.*ghost/u,
    ],
    [
      'an example sentence',
      (a: NetworkAsset) => ({ ...a, examples: [{ ...a.examples[0]!, sentence: 'zz:9' }] }),
      /zz:9/u,
    ],
    [
      'an occurrence sentence',
      (a: NetworkAsset) => ({
        ...a,
        coverage: a.coverage.filter((c) => !(c.document === 'r1' && c.sentence === 1)),
      }),
      /r1:1/u,
    ],
    [
      'an occurrence document',
      (a: NetworkAsset) => ({ ...a, documents: a.documents.filter((d) => d.id !== 's1') }),
      /s1/u,
    ],
    [
      'a sentence document',
      (a: NetworkAsset) => ({
        ...a,
        coverage: [
          ...a.coverage,
          { document: 'zz', sentence: 1, text: 'x', form: 'advice' as const, occurrences: [] },
        ],
      }),
      /zz:1.*zz/u,
    ],
    [
      'a coverage occurrence',
      (a: NetworkAsset) => ({
        ...a,
        coverage: a.coverage.map((c) =>
          c.document === 'r1' && c.sentence === 1
            ? { ...c, occurrences: [...c.occurrences, 'r1:1#9@ref(9)'] }
            : c,
        ),
      }),
      /r1:1 .*r1:1#9@ref\(9\)/u,
    ],
    [
      'an occurrence source outside an example list',
      (a: NetworkAsset) => ({
        ...a,
        occurrences: a.occurrences.map((o) =>
          o.key === O.o2.key ? { ...o, sources: ['acute-pain', 'ghost'] } : o,
        ),
      }),
      /r1:2#1@ref\(1\).*ghost/u,
    ],
  ] as const)('M2.1 refuses a dangling reference: %s', (_name, breakIt, message) => {
    expect(() => indexNetwork(breakIt(tiny()))).toThrow(NetworkDataError);
    expect(() => indexNetwork(breakIt(tiny()))).toThrow(message);
  });

  it('M2.2 indexes the sound asset', () => {
    expect(() => indexNetwork(tiny())).not.toThrow();
  });

  it('M2.2 admits an example list whose sources are its example nouns', () => {
    const asset = tiny();
    const sourced = {
      ...asset,
      occurrences: asset.occurrences.map((o) =>
        o.key === O.o4.key ? { ...o, sources: ['overdose-sign-example'] } : o,
      ),
    };
    expect(() => indexNetwork(sourced)).not.toThrow();
  });
});

describe('M3 relation', () => {
  it('M3.1 carries a line as the asset holds it', () => {
    const [first] = view({ kind: 'concept', concept: 'acute-pain' }).relations;
    expect(first).toEqual({
      id: 'line:1',
      form: 'line',
      source: 'acute-pain',
      target: 'opioid-therapy',
      reading: 'should not consider',
      kind: 'recommendation',
      superseded: null,
      scope: true,
      rules: [{ sentence: 'r1:1', document: 'r1', number: 1, text: TEXT['r1:1'], starts: [] }],
    });
  });

  it('M3.1 carries a loop on its concept, superseded with its law', () => {
    const relations = view({ kind: 'concept', concept: 'opioid-therapy' }).relations;
    expect(relations.at(-1)).toEqual({
      id: 'loop:2',
      form: 'loop',
      source: null,
      target: 'opioid-therapy',
      reading: 'should obtain',
      kind: 'implementation',
      superseded: LAW,
      scope: true,
      rules: [{ sentence: 'i1:3', document: 'i1', number: 3, text: TEXT['i1:3'], starts: [] }],
    });
  });

  it('M3.2 names one rule per sentence in occurrence order, and several starts as they stand', () => {
    const relations = view({ kind: 'concept', concept: 'acute-pain' }).relations;
    const merged = relations.find((r) => r.id === 'line:4');
    expect(merged?.rules.map((r) => r.sentence)).toEqual(['s1:1', 's1:2']);
    expect(merged?.scope).toBe(false);
    const twoStarts = relations.find((r) => r.id === 'line:2');
    expect(twoStarts?.rules).toEqual([
      {
        sentence: 'r1:2',
        document: 'r1',
        number: 2,
        text: TEXT['r1:2'],
        starts: ['acute-pain', 'naloxone'],
      },
    ]);
  });

  it('M3.2 names a sentence once when a line holds two of its occurrences', () => {
    const asset = tiny();
    const twin = occurrence('s1', 1, 7, {
      reading: 'can lead to',
      sources: ['acute-pain'],
      lines: [51],
    });
    const next: NetworkAsset = {
      ...asset,
      occurrences: [...asset.occurrences, twin],
      coverage: asset.coverage.map((c) =>
        c.document === 's1' && c.sentence === 1
          ? { ...c, occurrences: [...c.occurrences, twin.key] }
          : c,
      ),
      lines: asset.lines.map((l) =>
        l.id === 'line:4' ? { ...l, occurrences: [O.o5.key, twin.key, O.o6.key] } : l,
      ),
    };
    const merged = view({ kind: 'concept', concept: 'acute-pain' }, ALL, next).relations.find(
      (r) => r.id === 'line:4',
    );
    expect(merged?.rules.map((r) => r.sentence)).toEqual(['s1:1', 's1:2']);
  });

  it('M3.2 takes a sentence entry from its first occurrence, in occurrence order', () => {
    const asset = tiny();
    // o5 starts from one concept, so its entry names no starts; the later twin names two.
    const twin = occurrence('s1', 1, 7, {
      reading: 'can lead to',
      sources: ['acute-pain', 'naloxone'],
      lines: [51],
    });
    const next: NetworkAsset = {
      ...asset,
      occurrences: [...asset.occurrences, twin],
      coverage: asset.coverage.map((c) =>
        c.document === 's1' && c.sentence === 1
          ? { ...c, occurrences: [...c.occurrences, twin.key] }
          : c,
      ),
      lines: asset.lines.map((l) =>
        l.id === 'line:4' ? { ...l, occurrences: [O.o5.key, twin.key, O.o6.key] } : l,
      ),
    };
    const merged = indexNetwork(next).relations.find((r) => r.id === 'line:4');
    expect(merged?.rules.map((r) => [r.sentence, r.starts])).toEqual([
      ['s1:1', []],
      ['s1:2', []],
    ]);
  });

  it('P6 index.scoped holds the sentences any of whose occurrences carries the scope guard', () => {
    expect(indexNetwork(tiny()).scoped).toEqual(new Set(['r1:1', 'i1:3']));
  });

  it.each([
    ['the scope guard', { guards: { scope: "'g'", supersession: null } }],
    ['the supersession record', { superseded: LAW }],
    ['the document kind', { kind: 'recommendation' as const }],
  ])('M3.3 refuses a line whose occurrences disagree on %s', (_name, over) => {
    const asset = tiny();
    const next: NetworkAsset = {
      ...asset,
      occurrences: asset.occurrences.map((o) => (o.key === O.o6.key ? { ...o, ...over } : o)),
    };
    expect(() => indexNetwork(next)).toThrow(NetworkDataError);
    expect(() => indexNetwork(next)).toThrow(/line:4/u);
  });

  it('M3.3 refuses a line whose kind or superseded flag differs from its occurrences', () => {
    const asset = tiny();
    expect(() =>
      indexNetwork({
        ...asset,
        lines: asset.lines.map((l) =>
          l.id === 'line:1' ? { ...l, kind: 'supporting' as const } : l,
        ),
      }),
    ).toThrow(/line:1/u);
    expect(() =>
      indexNetwork({
        ...asset,
        loops: asset.loops.map((l) => (l.id === 'loop:2' ? { ...l, superseded: false } : l)),
      }),
    ).toThrow(/loop:2/u);
  });
});

describe('M4 view sets', () => {
  it('M4.1 a concept view holds its incident lines, then its loops, and its statements', () => {
    const acute = view({ kind: 'concept', concept: 'acute-pain' });
    expect(ids(acute.relations)).toEqual(['line:1', 'line:2', 'line:4']);
    expect(acute.statements).toEqual([]);
    expect(acute.examples).toEqual([]);
    expect(acute.focus).toBe('concept:acute-pain');
    expect(acute.subject).toBe('acute-pain');
    const naloxone = view({ kind: 'concept', concept: 'naloxone' });
    expect(ids(naloxone.relations)).toEqual(['line:3', 'loop:1']);
    expect(naloxone.statements).toEqual([
      {
        id: 'st:2',
        form: 'shared',
        sentence: 's1:4',
        document: 's1',
        number: 4,
        text: TEXT['s1:4'],
        kind: 'supporting',
        concepts: ['naloxone', 'follow-up'],
      },
    ]);
    const target = view({ kind: 'concept', concept: 'follow-up' });
    expect(ids(target.relations)).toEqual(['line:2', 'line:3']);
    expect(ids(view({ kind: 'concept', concept: 'odd' }).statements)).toEqual(['st:1']);
    expect(view({ kind: 'concept', concept: 'recommendation' }).relations).toEqual([]);
  });

  it('M4.2 a pain view is the concept view of its pain', () => {
    expect(view({ kind: 'pain', pain: 'acute-pain' })).toEqual(
      view({ kind: 'concept', concept: 'acute-pain' }),
    );
  });

  it('M4.3 a rule view holds the sentence: its relations, statements and example lists', () => {
    const rule = view({ kind: 'rule', sentence: 'r1:2' });
    expect(ids(rule.relations)).toEqual(['line:2', 'line:3']);
    expect(rule.focus).toBe('rule:r1:2');
    expect(rule.subject).toBeNull();
    const merged = view({ kind: 'rule', sentence: 's1:2' });
    expect(ids(merged.relations)).toEqual(['line:4']);
    const loop = view({ kind: 'rule', sentence: 'i1:1' });
    expect(ids(loop.relations)).toEqual(['loop:1']);
    expect(loop.focus).toBe('rule:i1:1');
    const example = view({ kind: 'rule', sentence: 'i1:2' });
    expect(example.relations).toEqual([]);
    expect(example.examples).toEqual([
      {
        sentence: 'i1:2',
        document: 'i1',
        number: 2,
        text: TEXT['i1:2'],
        kind: 'implementation',
        items: ['overdose-sign-example', 'slow-breathing-example'],
      },
    ]);
    expect(example.focus).toBeNull();
    const shared = view({ kind: 'rule', sentence: 's1:4' });
    expect(ids(shared.statements)).toEqual(['st:2']);
    expect(ids(view({ kind: 'rule', sentence: 's1:3' }).statements)).toEqual(['st:1']);
    const grade = view({ kind: 'rule', sentence: 'r1:3' });
    expect([grade.relations, grade.statements, grade.examples, grade.focus]).toEqual([
      [],
      [],
      [],
      null,
    ]);
  });

  it('M4.4 a trace view holds what the clause lines select', () => {
    const trace = view({ kind: 'trace', lines: [11, 71, 40, 9999] });
    expect(ids(trace.relations)).toEqual(['line:1']);
    expect(ids(trace.statements)).toEqual(['st:2']);
    expect(trace.examples.map((e) => e.sentence)).toEqual(['i1:2']);
    expect(trace.focus).toBeNull();
    expect(ids(view({ kind: 'trace', lines: [22, 90, 60] }).relations)).toEqual([
      'line:2',
      'line:3',
      'line:4',
      'loop:2',
    ]);
    const none = view({ kind: 'trace', lines: [] });
    expect([none.relations, none.statements, none.examples]).toEqual([[], [], []]);
  });

  it('M4.5 the full view holds every line and loop, the boundaries view none', () => {
    const full = view({ kind: 'full' });
    expect(ids(full.relations)).toEqual([
      'line:1',
      'line:2',
      'line:3',
      'line:4',
      'loop:1',
      'loop:2',
    ]);
    expect([full.statements, full.examples, full.focus]).toEqual([[], [], null]);
    const boundaries = view({ kind: 'boundaries' });
    expect([
      boundaries.relations,
      boundaries.statements,
      boundaries.examples,
      boundaries.focus,
    ]).toEqual([[], [], [], null]);
  });

  it('M4.6 a kind switched off leaves the view without its relations, statements and examples', () => {
    expect(
      ids(view({ kind: 'concept', concept: 'acute-pain' }, only('recommendation')).relations),
    ).toEqual(['line:1', 'line:2']);
    expect(
      ids(
        view({ kind: 'concept', concept: 'acute-pain' }, only('supporting', 'implementation'))
          .relations,
      ),
    ).toEqual(['line:4']);
    expect(
      view({ kind: 'concept', concept: 'naloxone' }, only('recommendation')).statements,
    ).toEqual([]);
    expect(view({ kind: 'rule', sentence: 'i1:2' }, only('supporting')).examples).toEqual([]);
    expect(view({ kind: 'full' }, only()).relations).toEqual([]);
    expect(view({ kind: 'concept', concept: 'acute-pain' }, only()).focus).toBe(
      'concept:acute-pain',
    );
  });

  it('M4.7 an unknown concept or sentence is no view', () => {
    const index = indexNetwork(tiny());
    expect(viewOf(index, { kind: 'concept', concept: 'ghost' }, ALL)).toBeNull();
    expect(viewOf(index, { kind: 'rule', sentence: 'r1:99' }, ALL)).toBeNull();
    expect(viewOf(index, { kind: 'rule', sentence: 'toString' }, ALL)).toBeNull();
    expect(viewOf(index, { kind: 'concept', concept: 'constructor' }, ALL)).toBeNull();
  });
});

describe('M6 search', () => {
  const find = (query: string, limit = 10) => searchNetwork(indexNetwork(tiny()), query, limit);

  it('M6.1 finds concepts by label, case and hyphens aside', () => {
    expect(find('PAIN').concepts.map((c) => c.id)).toEqual(['acute-pain']);
    expect(find('follow-up').concepts.map((c) => c.id)).toEqual(['follow-up']);
    expect(find('  opioid   therapy ').concepts.map((c) => c.id)).toEqual(['opioid-therapy']);
    expect(find('zzz')).toEqual({ concepts: [], total: 0, examples: [] });
  });

  it('M6.2 puts an exact label first, then the most connected', () => {
    const asset = tiny();
    const next: NetworkAsset = {
      ...asset,
      concepts: [
        ...asset.concepts,
        { id: 'pain', label: 'pain', class: 'condition' },
        { id: 'pain-goal', label: 'pain goal', class: 'weighing' },
      ],
    };
    const found = searchNetwork(indexNetwork(next), 'pain', 10);
    expect(found.concepts.map((c) => c.id)).toEqual(['pain', 'acute-pain', 'pain-goal']);
    expect(found.total).toBe(3);
    const capped = searchNetwork(indexNetwork(next), 'pain', 2);
    expect(capped.concepts.map((c) => c.id)).toEqual(['pain', 'acute-pain']);
    expect(capped.total).toBe(3);
  });

  it('M6.2 orders an equal degree by the lower-cased label, in code-unit order', () => {
    const asset = tiny();
    // Lower-cased, '_' (U+005F) sorts before 'a'; upper-cased, 'A' sorts before it.
    const next: NetworkAsset = {
      ...asset,
      concepts: [
        ...asset.concepts,
        { id: 'qa', label: 'qa', class: null },
        { id: 'q-y', label: 'q_y', class: null },
      ],
    };
    expect(searchNetwork(indexNetwork(next), 'q', 10).concepts.map((c) => c.id)).toEqual([
      'q-y',
      'qa',
    ]);
  });

  it('M6.2 + M13 the label tie-break is one order on any labels: its sign that of code-unit order, 0 for an equal label alone (consultant-16 r2 V18)', () => {
    // The oracle: the default sort, which orders strings by UTF-16 code units.
    holds(
      fc.property(fc.string(), fc.string(), (a, b) => {
        const want = a === b ? 0 : [a, b].sort()[0] === a ? -1 : 1;
        return Math.sign(labelOrder(a, b)) === want && Math.sign(labelOrder(b, a)) === -want;
      }),
    );
    expect([
      labelOrder('a pain', 'z pain'),
      labelOrder('z pain', 'a pain'),
      labelOrder('pain', 'pain'),
    ]).toEqual([-1, 1, 0]);
  });

  it('M6.3 finds an example list by an item', () => {
    const found = find('slow breathing');
    expect(found.concepts).toEqual([]);
    expect(found.examples.map((e) => e.sentence)).toEqual(['i1:2']);
  });

  it('M6.4 an empty query finds nothing', () => {
    expect(find('')).toEqual({ concepts: [], total: 0, examples: [] });
    expect(find('   ')).toEqual({ concepts: [], total: 0, examples: [] });
    expect(find('-')).toEqual({ concepts: [], total: 0, examples: [] });
  });
});

describe('M8 canvas view', () => {
  const network = tiny();
  const scene = sceneOf(network, tinyLayout(network));
  if (scene === null) throw new Error('fixture scene');
  const index = indexNetwork(network);
  const canvas = (spec: ViewSpec, kinds = ALL) => {
    const v = viewOf(index, spec, kinds);
    if (v === null) throw new Error('no view');
    return canvasOf(spec, v, scene);
  };

  it('M8.1 the full view draws the scene', () => {
    expect(canvas({ kind: 'full' })).toEqual({ kind: 'full', scene });
  });

  it('M8.2 a concept view draws its layout entry and its lines', () => {
    expect(canvas({ kind: 'pain', pain: 'acute-pain' })).toEqual({
      kind: 'focus',
      scene,
      subject: 'acute-pain',
      nodes: scene.layout.focus['concept:acute-pain'],
      lines: ['line:1', 'line:2', 'line:4'],
    });
    expect(canvas({ kind: 'concept', concept: 'acute-pain' }, only('supporting'))).toMatchObject({
      lines: ['line:4'],
    });
  });

  it('M8.3 a rule view draws without a subject', () => {
    expect(canvas({ kind: 'rule', sentence: 'r1:2' })).toEqual({
      kind: 'focus',
      scene,
      subject: null,
      nodes: scene.layout.focus['rule:r1:2'],
      lines: ['line:2', 'line:3'],
    });
  });

  it('M8.4 a view without a layout entry, a trace and the boundaries draw nothing here', () => {
    expect(canvas({ kind: 'concept', concept: 'naloxone' })).toBeNull();
    expect(canvas({ kind: 'rule', sentence: 'i1:2' })).toBeNull();
    expect(canvas({ kind: 'trace', lines: [11] })).toBeNull();
    expect(canvas({ kind: 'boundaries' })).toBeNull();
  });
});

describe('M10 boundaries', () => {
  it('M10.1 gives each condition its text, its source sentences and its concepts', () => {
    expect(indexNetwork(tiny()).boundaries).toEqual([
      {
        id: 's1:5',
        text: TEXT['s1:5'],
        sources: [{ document: 's1', sentence: 5 }],
        concepts: ['acute-pain'],
      },
    ]);
  });

  it('M10.2 refuses a boundary line of an unknown condition or concept, and an unknown boundary concept', () => {
    const asset = tiny();
    const withLines = (lines: NetworkAsset['boundaries']['lines']): NetworkAsset => ({
      ...asset,
      boundaries: { ...asset.boundaries, lines },
    });
    expect(() => indexNetwork(withLines([{ condition: 'zz:1', source: 'acute-pain' }]))).toThrow(
      /zz:1/u,
    );
    expect(() => indexNetwork(withLines([{ condition: 's1:5', source: 'ghost' }]))).toThrow(
      /s1:5.*ghost/u,
    );
    expect(() =>
      indexNetwork({ ...asset, boundaries: { ...asset.boundaries, concept: 'ghost' } }),
    ).toThrow(NetworkDataError);
  });

  it('M10.3 names a concept once per condition and keeps a condition without concepts', () => {
    const asset = tiny();
    const next: NetworkAsset = {
      ...asset,
      boundaries: {
        ...asset.boundaries,
        conditions: [...asset.boundaries.conditions, { id: 's1:6', text: 'Another.', sources: [] }],
        lines: [
          { condition: 's1:5', source: 'acute-pain' },
          { condition: 's1:5', source: 'naloxone' },
          { condition: 's1:5', source: 'acute-pain' },
        ],
      },
    };
    expect(indexNetwork(next).boundaries.map((c) => [c.id, c.concepts])).toEqual([
      ['s1:5', ['acute-pain', 'naloxone']],
      ['s1:6', []],
    ]);
  });
});

describe('helpers', () => {
  it('writes a supersession date as yyyy-mm-dd and an example item as the reader sees it', () => {
    expect(isoDate(20221229)).toBe('2022-12-29');
    expect(isoDate(20230105)).toBe('2023-01-05');
    expect(exampleLabel('slow-breathing-example')).toBe('slow breathing');
    expect(exampleLabel('example-based-care-example')).toBe('example based care');
    expect(exampleLabel('sign-example-of-harm-example')).toBe('sign example of harm');
  });

  it('writes every proleptic Gregorian date from 0001-01-01 with its leading zeros (consultant-16 r2 V19)', () => {
    // The KB records a date as the integer YYYYMMDD (README-dist), so year 1 loses its zeros as a number.
    expect(isoDate(10101)).toBe('0001-01-01');
    holds(
      fc.property(
        fc.integer({ min: 1, max: 9999 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 28 }),
        (y, m, d) => {
          const date = new Date(0);
          date.setUTCFullYear(y, m - 1, d);
          return isoDate(y * 10000 + m * 100 + d) === date.toISOString().slice(0, 10);
        },
      ),
    );
  });
});

describe('M11 trace drawing', () => {
  it('M11.1 a trace lays out the ends of its lines and the concepts of its loops, sorted, without a subject', () => {
    expect(focusInputOf(view({ kind: 'trace', lines: [10, 20, 30] }))).toEqual({
      subject: null,
      ids: ['acute-pain', 'follow-up', 'naloxone', 'opioid-therapy'],
      lines: [
        { source: 'acute-pain', target: 'opioid-therapy' },
        { source: 'acute-pain', target: 'follow-up' },
        { source: 'naloxone', target: 'follow-up' },
      ],
    });
  });

  it('M11.1 a loop alone gives its concept and no line, an empty trace nothing', () => {
    expect(focusInputOf(view({ kind: 'trace', lines: [90] }))).toEqual({
      subject: null,
      ids: ['opioid-therapy'],
      lines: [],
    });
    expect(focusInputOf(view({ kind: 'trace', lines: [999] }))).toEqual({
      subject: null,
      ids: [],
      lines: [],
    });
  });

  it('M11.2 gives each layout node its label box', () => {
    const asset = tiny();
    expect([...sizesOf(tinyLayout(asset))]).toEqual(
      asset.concepts.map((c) => [c.id, { W: 60, H: 16 }]),
    );
  });

  it('M11.3 a trace draws its laid-out nodes and its lines, and nothing before they exist', () => {
    const asset = tiny();
    const scene = sceneOf(asset, tinyLayout(asset));
    if (scene === null) throw new Error('no scene');
    const spec: ViewSpec = { kind: 'trace', lines: [10, 30] };
    const traced = view(spec);
    const nodes: (readonly [string, number, number])[] = [
      ['acute-pain', 0, 0],
      ['naloxone', 5, 5],
      ['opioid-therapy', 9, 9],
    ];
    expect(canvasOf(spec, traced, scene, nodes)).toEqual({
      kind: 'focus',
      scene,
      subject: null,
      nodes,
      lines: ['line:1'],
    });
    expect(canvasOf(spec, traced, scene)).toBeNull();
    expect(canvasOf(spec, traced, scene, null)).toBeNull();
    // M8: every id handed over exists in the scene.
    expect(canvasOf(spec, traced, scene, [...nodes, ['ghost', 1, 1]])).toBeNull();
  });

  it('M11.3 laid-out nodes change no other view', () => {
    const asset = tiny();
    const scene = sceneOf(asset, tinyLayout(asset));
    if (scene === null) throw new Error('no scene');
    const nodes: (readonly [string, number, number])[] = [['odd', 1, 2]];
    const spec: ViewSpec = { kind: 'concept', concept: 'acute-pain' };
    expect(canvasOf(spec, view(spec), scene, nodes)).toEqual(canvasOf(spec, view(spec), scene));
    expect(canvasOf({ kind: 'full' }, view({ kind: 'full' }), scene, nodes)).toEqual({
      kind: 'full',
      scene,
    });
    expect(canvasOf({ kind: 'boundaries' }, view({ kind: 'boundaries' }), scene, nodes)).toBeNull();
  });
});

describe('M12 groups', () => {
  it('M12.1 splits a concept view into lines from it, advice about it and lines to it', () => {
    const of = (concept: string) => {
      const groups = groupsOf(view({ kind: 'concept', concept }).relations, concept);
      return { from: ids(groups.from), about: ids(groups.about), to: ids(groups.to) };
    };
    expect(of('acute-pain')).toEqual({ from: ['line:1', 'line:2', 'line:4'], about: [], to: [] });
    expect(of('opioid-therapy')).toEqual({ from: [], about: ['loop:2'], to: ['line:1', 'line:4'] });
    expect(of('naloxone')).toEqual({ from: ['line:3'], about: ['loop:1'], to: [] });
    expect(of('follow-up')).toEqual({ from: [], about: [], to: ['line:2', 'line:3'] });
  });
});

describe('M13 most connected', () => {
  it('M13.1 ranks by line count, then label, and leaves out a concept without a line', () => {
    const index = indexNetwork(tiny());
    const top = (n: number): string[] => topConcepts(index, n).map((c) => c.id);
    expect(top(3)).toEqual(['acute-pain', 'follow-up', 'opioid-therapy']);
    expect(top(10)).toEqual(['acute-pain', 'follow-up', 'opioid-therapy', 'naloxone']);
    expect(top(0)).toEqual([]);
  });

  it('M13.1 breaks a tie by the label read as search reads it, case aside', () => {
    const asset = tiny();
    // follow-up and opioid-therapy hold two lines each; by code unit alone 'P' sorts before 'o'.
    const index = indexNetwork({
      ...asset,
      concepts: asset.concepts.map((c) =>
        c.id === 'follow-up' ? { ...c, label: 'Pain clinic' } : c,
      ),
    });
    expect(topConcepts(index, 3).map((c) => c.id)).toEqual([
      'acute-pain',
      'opioid-therapy',
      'follow-up',
    ]);
  });
});

describe('M14 law links', () => {
  it('M14.4 a law address is a link only when it is a web address', () => {
    expect(webLink('https://example.test/act#s1')).toBe('https://example.test/act#s1');
    expect(webLink('http://example.test/act')).toBe('http://example.test/act');
    for (const other of [
      'javascript:alert(1)',
      'data:text/html,x',
      '/relative/path',
      'act.html',
      '',
    ])
      expect(webLink(other), other).toBeNull();
  });
});

describe('M15 grade sentences', () => {
  it('M15.1 holds each document grade sentences, and none for a document without one', () => {
    const index = indexNetwork(tiny());
    expect(index.grades.get('r1')).toEqual([
      { sentence: 'r1:3', document: 'r1', number: 3, text: TEXT['r1:3'], starts: [] },
    ]);
    expect(index.grades.get('i1') ?? []).toEqual([]);
    expect(index.grades.get('s1') ?? []).toEqual([]);
  });
});

describe('M16 example lists by sentence', () => {
  const row = (sentence: string, number: number, items: string[]) => ({
    sentence,
    document: 'i1',
    number,
    text: TEXT[sentence] ?? '',
    kind: 'implementation' as const,
    items,
  });
  it('M16.1 holds one group per sentence in first-seen order, each distinct list once', () => {
    expect(
      exampleGroups([
        row('i1:2', 2, ['a-example', 'b-example']),
        row('i1:5', 5, ['c-example']),
        row('i1:2', 2, ['a-example', 'd-example']),
        row('i1:2', 2, ['a-example', 'b-example']),
      ]),
    ).toEqual([
      {
        sentence: 'i1:2',
        document: 'i1',
        number: 2,
        lists: [
          ['a-example', 'b-example'],
          ['a-example', 'd-example'],
        ],
      },
      { sentence: 'i1:5', document: 'i1', number: 5, lists: [['c-example']] },
    ]);
    expect(exampleGroups([])).toEqual([]);
  });
});

describe('M14 fills and superseded relations', () => {
  it('M14.1 a concept takes its class fill only when the asset marks the class filled', () => {
    const index = indexNetwork(tiny());
    expect(fillOf(index, 'acute-pain')).toBe('--concept-condition');
    expect(fillOf(index, 'naloxone')).toBe('--concept-safeguard');
    expect(fillOf(index, 'recommendation')).toBe('--concept-other');
    expect(fillOf(index, 'odd')).toBe('--concept-other');
    expect(fillOf(index, 'no-such-concept')).toBe('--concept-other');
  });

  it('M14.2 lists the superseded relations of the kinds switched on', () => {
    const index = indexNetwork(tiny());
    expect(ids(supersededOf(index, ALL))).toEqual(['loop:2']);
    expect(ids(supersededOf(index, only('implementation')))).toEqual(['loop:2']);
    expect(supersededOf(index, only('recommendation', 'supporting'))).toEqual([]);
  });
});

const setsOf = (geometry as unknown as { focusSets?: typeof focus.focusSets }).focusSets;

describe('M9 one set definition', () => {
  it('M9.1 the focus sets live in the geometry module, re-exported for the build', () => {
    expect(typeof setsOf).toBe('function');
    expect(focus.focusSets).toBe(setsOf);
  });
});

// The shipped asset: the whole input domain the page meets, walked raw.
const shipped = JSON.parse(
  readFileSync(join(ROOT, 'kb/generated/graph/clinical-network.json'), 'utf8'),
) as NetworkAsset;
const shippedLayout = JSON.parse(
  readFileSync(join(ROOT, 'kb/generated/graph/clinical-network-layout.json'), 'utf8'),
) as LayoutAsset;
const sentenceOf = (key: string): string => key.slice(0, key.indexOf('#'));

describe('the shipped asset', () => {
  const index = indexNetwork(readNetwork(shipped));
  const occurrences = new Map(shipped.occurrences.map((o) => [o.key, o]));

  it('M3.4 every relation shows its occurrences own reading, kind, scope guard and supersession', () => {
    const full = viewOf(index, { kind: 'full' }, ALL);
    expect(full?.relations).toHaveLength(shipped.lines.length + shipped.loops.length);
    const raw = new Map<string, { reading: string; occurrences: readonly string[] }>(
      [...shipped.lines, ...shipped.loops].map((l) => [l.id, l]),
    );
    for (const relation of full?.relations ?? []) {
      const record = raw.get(relation.id);
      const first = occurrences.get(record?.occurrences[0] ?? '');
      expect(relation.reading, relation.id).toBe(record?.reading);
      expect(relation.kind, relation.id).toBe(first?.kind);
      expect(relation.scope, relation.id).toBe(first?.guards.scope !== null);
      expect(relation.superseded, relation.id).toEqual(first?.superseded ?? null);
      expect(
        relation.rules.map((r) => r.sentence),
        relation.id,
      ).toEqual([...new Set(record?.occurrences.map(sentenceOf))]);
    }
    expect((full?.relations ?? []).filter((r) => r.superseded !== null).map((r) => r.id)).toEqual(
      [...shipped.lines, ...shipped.loops].filter((l) => l.superseded).map((l) => l.id),
    );
  });

  it('M5.1 every line and loop is in the view of each concept it names and of each sentence it carries', () => {
    const conceptViews = new Map(
      shipped.concepts.map((c) => [
        c.id,
        new Set(ids(viewOf(index, { kind: 'concept', concept: c.id }, ALL)?.relations ?? [])),
      ]),
    );
    const ruleViews = new Map<string, Set<string>>();
    const ruleIds = (sentence: string): Set<string> => {
      const known = ruleViews.get(sentence);
      if (known !== undefined) return known;
      const made = new Set(ids(viewOf(index, { kind: 'rule', sentence }, ALL)?.relations ?? []));
      ruleViews.set(sentence, made);
      return made;
    };
    for (const line of shipped.lines) {
      expect(conceptViews.get(line.source)?.has(line.id), line.id).toBe(true);
      expect(conceptViews.get(line.target)?.has(line.id), line.id).toBe(true);
      for (const key of line.occurrences)
        expect(ruleIds(sentenceOf(key)).has(line.id), line.id).toBe(true);
    }
    for (const loop of shipped.loops) {
      expect(conceptViews.get(loop.concept)?.has(loop.id), loop.id).toBe(true);
      for (const key of loop.occurrences)
        expect(ruleIds(sentenceOf(key)).has(loop.id), loop.id).toBe(true);
    }
    // And nothing else: a concept view holds no relation that does not name the concept.
    const names = new Map<string, Set<string>>([
      ...shipped.lines.map((l) => [l.id, new Set([l.source, l.target])] as const),
      ...shipped.loops.map((l) => [l.id, new Set([l.concept])] as const),
    ]);
    for (const [concept, held] of conceptViews)
      for (const id of held) expect(names.get(id)?.has(concept), id).toBe(true);
    expect(new Set([...conceptViews.values()].flatMap((s) => [...s])).size).toBe(
      shipped.lines.length + shipped.loops.length,
    );
  });

  it('M5.2 every statement is on each concept it names and in its sentence, every example list in its sentence', () => {
    for (const statement of shipped.statements) {
      for (const concept of statement.concepts)
        expect(
          ids(viewOf(index, { kind: 'concept', concept }, ALL)?.statements ?? []),
          statement.id,
        ).toContain(statement.id);
      expect(
        ids(viewOf(index, { kind: 'rule', sentence: statement.sentence }, ALL)?.statements ?? []),
        statement.id,
      ).toContain(statement.id);
    }
    const bySentence = new Map<string, string[][]>();
    for (const example of shipped.examples)
      bySentence.set(example.sentence, [
        ...(bySentence.get(example.sentence) ?? []),
        [...example.items],
      ]);
    for (const [sentence, lists] of bySentence)
      expect(
        viewOf(index, { kind: 'rule', sentence }, ALL)?.examples.map((e) => [...e.items]),
        sentence,
      ).toEqual(lists);
  });

  it('M5.3 every advice and eventless sentence reaches a relation, a statement or an example list', () => {
    const empty = shipped.coverage
      .filter((row) => row.form === 'advice' || row.form === 'eventless')
      .filter((row) => {
        const v = viewOf(
          index,
          { kind: 'rule', sentence: `${row.document}:${String(row.sentence)}` },
          ALL,
        );
        return v === null || v.relations.length + v.statements.length + v.examples.length === 0;
      })
      .map((row) => `${row.document}:${String(row.sentence)}`);
    expect(empty).toEqual([]);
    for (const row of shipped.coverage)
      expect(
        viewOf(index, { kind: 'rule', sentence: `${row.document}:${String(row.sentence)}` }, ALL),
        row.document,
      ).not.toBeNull();
  });

  it('M4.6 a kind filter keeps exactly the relations of documents of that kind', () => {
    for (const kind of DOCUMENT_KINDS) {
      const kept = viewOf(index, { kind: 'full' }, only(kind))?.relations ?? [];
      const raw = [...shipped.lines, ...shipped.loops].filter(
        (l) => occurrences.get(l.occurrences[0] ?? '')?.kind === kind,
      );
      expect(ids(kept), kind).toEqual(ids(raw));
    }
  });

  it('M4.4 a trace of one occurrence clause line selects that occurrence relations', () => {
    holds(
      fc.property(fc.constantFrom(...shipped.occurrences), fc.nat(), (occ, pick) => {
        const line = occ.lines[pick % occ.lines.length];
        if (line === undefined) return;
        const selected = viewOf(index, { kind: 'trace', lines: [line] }, ALL);
        const owners = new Set(
          shipped.occurrences.filter((o) => o.lines.includes(line)).map((o) => o.key),
        );
        const raw = [...shipped.lines, ...shipped.loops].filter((l) =>
          l.occurrences.some((k) => owners.has(k)),
        );
        expect(ids(selected?.relations ?? [])).toEqual(ids(raw));
        expect(ids(selected?.statements ?? [])).toEqual(
          ids(shipped.statements.filter((s) => s.occurrences.some((k) => owners.has(k)))),
        );
        expect(selected?.examples.map((e) => [...e.items])).toEqual(
          shipped.examples.filter((e) => owners.has(e.occurrence)).map((e) => [...e.items]),
        );
      }),
    );
  });

  it('M8.5 every concept and rule view hands the canvas ids its layout entry holds', () => {
    const scene = sceneOf(shipped, readLayout(shippedLayout));
    expect(scene).not.toBeNull();
    if (scene === null) return;
    const ends = new Map(shipped.lines.map((l) => [l.id, [l.source, l.target]]));
    let drawn = 0;
    for (const key of Object.keys(shippedLayout.focus)) {
      const spec: ViewSpec = key.startsWith('concept:')
        ? { kind: 'concept', concept: key.slice('concept:'.length) }
        : { kind: 'rule', sentence: key.slice('rule:'.length) };
      const v = viewOf(index, spec, ALL);
      expect(v?.focus, key).toBe(key);
      if (v === null || v === undefined) continue;
      const canvas = canvasOf(spec, v, scene);
      expect(canvas?.kind, key).toBe('focus');
      if (canvas?.kind !== 'focus') continue;
      drawn += 1;
      const nodes = new Set(canvas.nodes.map(([id]) => id));
      for (const id of canvas.lines)
        for (const end of ends.get(id) ?? ['?']) expect(nodes.has(end), `${key} ${id}`).toBe(true);
      if (canvas.subject !== null) expect(nodes.has(canvas.subject), key).toBe(true);
    }
    expect(drawn).toBe(Object.keys(shippedLayout.focus).length);
  });

  it('M9.2 a concept or rule view draws the lines of its focus set', () => {
    expect(typeof setsOf).toBe('function');
    for (const set of (setsOf ?? (() => []))(shipped)) {
      const spec: ViewSpec =
        set.subject === null
          ? { kind: 'rule', sentence: set.key.slice('rule:'.length) }
          : { kind: 'concept', concept: set.subject };
      const lines = (viewOf(index, spec, ALL)?.relations ?? []).filter((r) => r.form === 'line');
      expect(ids(lines), set.key).toEqual(ids(set.lines));
    }
  });

  it('M10.4 the shipped boundaries are the asset conditions, each with the concepts its lines name', () => {
    expect(index.boundaries.map((c) => c.id)).toEqual(
      shipped.boundaries.conditions.map((c) => c.id),
    );
    for (const condition of index.boundaries)
      expect([...condition.concepts].sort(), condition.id).toEqual(
        [
          ...new Set(
            shipped.boundaries.lines
              .filter((l) => l.condition === condition.id)
              .map((l) => l.source),
          ),
        ].sort(),
      );
    expect(index.boundaries.every((c) => c.concepts.length > 0)).toBe(true);
  });

  it('M6.5 finds every concept by its own label, first', () => {
    holds(
      fc.property(fc.constantFrom(...shipped.concepts), (concept) => {
        expect(
          searchNetwork(index, concept.label.toUpperCase(), 5).concepts[0]?.label.toLowerCase(),
        ).toBe(concept.label.toLowerCase());
      }),
    );
  });
  it('M12.2 every relation of a concept view falls in exactly one group, by its own ends', () => {
    holds(
      fc.property(fc.constantFrom(...shipped.concepts), ({ id }) => {
        const relations = viewOf(index, { kind: 'concept', concept: id }, ALL)?.relations ?? [];
        const groups = groupsOf(relations, id);
        expect([...groups.from, ...groups.about, ...groups.to].map((r) => r.id).sort()).toEqual(
          ids(relations).sort(),
        );
        expect(groups.from.every((r) => r.form === 'line' && r.source === id)).toBe(true);
        expect(groups.about.every((r) => r.form === 'loop' && r.target === id)).toBe(true);
        expect(
          groups.to.every((r) => r.form === 'line' && r.target === id && r.source !== id),
        ).toBe(true);
      }),
    );
  });

  it('M13.2 the most connected concepts are a raw recount of the line ends', () => {
    const count = new Map<string, number>();
    for (const line of shipped.lines)
      for (const end of new Set([line.source, line.target]))
        count.set(end, (count.get(end) ?? 0) + 1);
    // M6's reading of a label: case aside, hyphens and runs of spaces as one space.
    const read = (id: string): string =>
      (label.get(id) ?? '')
        .toLowerCase()
        .replace(/[-\s]+/gu, ' ')
        .trim();
    const label = new Map(shipped.concepts.map((c) => [c.id, c.label]));
    const want = [...count]
      .sort(([a, n], [b, m]) => m - n || (read(a) < read(b) ? -1 : read(a) > read(b) ? 1 : 0))
      .map(([id]) => id);
    expect(topConcepts(index, 12).map((c) => c.id)).toEqual(want.slice(0, 12));
    expect(topConcepts(index, shipped.concepts.length)).toHaveLength(want.length);
  });

  it('M14.3 a shipped concept takes a declared fill, and the superseded relations are the flagged records', () => {
    const filled = new Set(shipped.classes.filter((c) => c.filled).map((c) => c.id));
    for (const concept of shipped.concepts)
      expect(fillOf(index, concept.id), concept.id).toBe(
        concept.class !== null && filled.has(concept.class)
          ? `--concept-${concept.class}`
          : '--concept-other',
      );
    expect(ids(supersededOf(index, ALL))).toEqual(
      [...shipped.lines, ...shipped.loops].filter((l) => l.superseded).map((l) => l.id),
    );
  });

  it('M15.2 every shipped grade sentence is held under its document', () => {
    const rows = shipped.coverage.filter((row) => row.form === 'grade');
    expect(rows.length).toBeGreaterThan(0);
    expect(
      [...index.grades].flatMap(([document, refs]) =>
        refs.map((ref) => [document, ref.document, ref.number, ref.text]),
      ),
    ).toEqual(rows.map((row) => [row.document, row.document, row.sentence, row.text]));
  });

  it('M16.2 every shipped example list sits once in the one group of its sentence', () => {
    const groups = exampleGroups(index.examples);
    expect(new Set(groups.map((group) => group.sentence)).size).toBe(groups.length);
    const want = new Map<string, Set<string>>();
    for (const example of shipped.examples)
      want.set(
        example.sentence,
        (want.get(example.sentence) ?? new Set<string>()).add(JSON.stringify(example.items)),
      );
    expect(
      groups.map((group) => [group.sentence, group.lists.map((list) => JSON.stringify(list))]),
    ).toEqual([...want].map(([sentence, lists]) => [sentence, [...lists]]));
  });

  it('M11.4 a trace of any occurrence lays out exactly the concepts its relations name', () => {
    holds(
      fc.property(
        fc.constantFrom(...shipped.occurrences.filter((o) => o.lines.length > 0)),
        (o) => {
          const traced = viewOf(index, { kind: 'trace', lines: o.lines }, ALL);
          if (traced === null) throw new Error('no trace view');
          const input = focusInputOf(traced);
          const named = new Set(
            traced.relations.flatMap((r) =>
              r.source === null ? [r.target] : [r.source, r.target],
            ),
          );
          expect(input.subject).toBeNull();
          expect(input.ids).toEqual([...named].sort());
          expect(input.lines).toEqual(
            traced.relations
              .filter((r) => r.form === 'line')
              .map((r) => ({ source: r.source, target: r.target })),
          );
        },
      ),
    );
  });
});
