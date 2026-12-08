// The network page's constructed asset (g5): three documents, one per kind, holding each record form
// the model and the page read — lines (one with several starts, one merging two sentences), loops (one
// superseded and guarded), an eventless and a shared statement, an example list, one boundary condition.

import type {
  DocumentKind,
  LayoutAsset,
  NetworkAsset,
  NetworkOccurrence,
} from '../src/network/asset.ts';

export const KIND: Record<string, DocumentKind> = {
  r1: 'recommendation',
  i1: 'implementation',
  s1: 'supporting',
};
export const LAW = { law: 'An Act', url: 'https://example.test/act', date: 20221229 };
export const occurrence = (
  document: string,
  sentence: number,
  ref: number,
  over: Partial<NetworkOccurrence> = {},
): NetworkOccurrence => ({
  key: `${document}:${String(sentence)}#1@ref(${String(ref)})`,
  document,
  sentence,
  kind: KIND[document] ?? 'supporting',
  bucket: 'line',
  reading: 'should use',
  sources: [],
  lines: [],
  guards: { scope: null, supersession: null },
  superseded: null,
  ...over,
});
export const O = {
  o1: occurrence('r1', 1, 1, {
    reading: 'should not consider',
    sources: ['acute-pain'],
    lines: [10, 11],
    guards: { scope: "'g'", supersession: null },
  }),
  o2: occurrence('r1', 2, 1, {
    reading: 'should schedule',
    sources: ['acute-pain', 'naloxone'],
    lines: [20, 21, 22],
  }),
  o3: occurrence('i1', 1, 1, { bucket: 'loop', reading: 'should offer', lines: [30] }),
  o4: occurrence('i1', 2, 1, { bucket: 'example', reading: 'include', lines: [40] }),
  o5: occurrence('s1', 1, 1, { reading: 'can lead to', sources: ['acute-pain'], lines: [50] }),
  o6: occurrence('s1', 2, 1, { reading: 'can lead to', sources: ['acute-pain'], lines: [60] }),
  o7: occurrence('s1', 4, 1, { bucket: 'shared', reading: 'may replace', lines: [70, 71] }),
  o8: occurrence('s1', 4, 2, { bucket: 'shared', reading: 'may delay', lines: [71, 72] }),
  o9: occurrence('i1', 3, 1, {
    bucket: 'loop',
    reading: 'should obtain',
    lines: [90],
    guards: { scope: "'g'", supersession: '20221229' },
    superseded: LAW,
  }),
};
export const TEXT: Record<string, string> = {
  'r1:1': 'If a patient has an acute-pain then a clinician should not consider an opioid-therapy.',
  'r1:2':
    'If a patient has an acute-pain and receives a naloxone then a clinician should schedule a follow-up.',
  'r1:3': 'A recommendation is a category-A-recommendation.',
  'i1:1': 'A clinician should offer a naloxone.',
  'i1:2': 'An overdose-sign-example includes a slow-breathing-example.',
  'i1:3': 'A clinician should obtain an opioid-therapy.',
  's1:1': 'An acute-pain can lead to an opioid-therapy.',
  's1:2': 'An acute-pain can lead to an opioid-therapy.',
  's1:3': 'There is no odd.',
  's1:4': 'It is false that a naloxone may replace a follow-up and may delay a follow-up.',
  's1:5':
    'If a patient has an acute-pain then it is false that a recommendation applies to the patient.',
};
const FORM: Record<string, string> = { 'r1:3': 'grade', 's1:3': 'eventless', 's1:5': 'exclusion' };
export const tiny = (): NetworkAsset => ({
  schemaVersion: 1,
  envelope: { input: 'aa', producer: 'bb', tables: 'cc', codebook: 'dd' },
  documents: Object.entries(KIND).map(([id, kind]) => ({ id, kind })),
  coverage: Object.keys(TEXT).map((key) => {
    const [document = '', n = ''] = key.split(':');
    return {
      document,
      sentence: Number(n),
      text: TEXT[key] ?? '',
      form: (FORM[key] ?? 'advice') as NetworkAsset['coverage'][number]['form'],
      occurrences: Object.values(O)
        .filter((o) => o.document === document && o.sentence === Number(n))
        .map((o) => o.key),
    };
  }),
  occurrences: Object.values(O),
  lines: [
    {
      id: 'line:1',
      source: 'acute-pain',
      target: 'opioid-therapy',
      reading: 'should not consider',
      kind: 'recommendation',
      superseded: false,
      guarded: false,
      occurrences: [O.o1.key],
    },
    {
      id: 'line:2',
      source: 'acute-pain',
      target: 'follow-up',
      reading: 'should schedule',
      kind: 'recommendation',
      superseded: false,
      guarded: false,
      occurrences: [O.o2.key],
    },
    {
      id: 'line:3',
      source: 'naloxone',
      target: 'follow-up',
      reading: 'should schedule',
      kind: 'recommendation',
      superseded: false,
      guarded: false,
      occurrences: [O.o2.key],
    },
    {
      id: 'line:4',
      source: 'acute-pain',
      target: 'opioid-therapy',
      reading: 'can lead to',
      kind: 'supporting',
      superseded: false,
      guarded: false,
      occurrences: [O.o5.key, O.o6.key],
    },
  ],
  loops: [
    {
      id: 'loop:1',
      concept: 'naloxone',
      reading: 'should offer',
      kind: 'implementation',
      superseded: false,
      guarded: false,
      occurrences: [O.o3.key],
    },
    {
      id: 'loop:2',
      concept: 'opioid-therapy',
      reading: 'should obtain',
      kind: 'implementation',
      superseded: true,
      guarded: true,
      occurrences: [O.o9.key],
    },
  ],
  statements: [
    {
      id: 'st:1',
      form: 'eventless',
      sentence: 's1:3',
      occurrences: [],
      concepts: ['odd'],
      document: null,
    },
    {
      id: 'st:2',
      form: 'shared',
      sentence: 's1:4',
      occurrences: [O.o7.key, O.o8.key],
      concepts: ['naloxone', 'follow-up'],
      document: null,
    },
  ],
  examples: [
    {
      occurrence: O.o4.key,
      sentence: 'i1:2',
      items: ['overdose-sign-example', 'slow-breathing-example'],
    },
  ],
  concepts: [
    { id: 'acute-pain', label: 'acute pain', class: 'condition' },
    { id: 'follow-up', label: 'follow up', class: 'care' },
    { id: 'naloxone', label: 'naloxone', class: 'safeguard' },
    { id: 'odd', label: 'odd', class: null },
    { id: 'opioid-therapy', label: 'opioid therapy', class: 'opioid' },
    { id: 'recommendation', label: 'recommendation', class: 'guideline' },
  ],
  boundaries: {
    concept: 'recommendation',
    reading: 'recommendations do not apply',
    conditions: [
      { id: 's1:5', text: TEXT['s1:5'] ?? '', sources: [{ document: 's1', sentence: 5 }] },
    ],
    lines: [{ condition: 's1:5', source: 'acute-pain' }],
  },
  classes: [
    { id: 'condition', filled: true },
    { id: 'opioid', filled: true },
    { id: 'safeguard', filled: true },
    { id: 'care', filled: true },
    { id: 'guideline', filled: false },
  ],
});
export const tinyLayout = (network: NetworkAsset): LayoutAsset => ({
  schemaVersion: 1,
  envelope: { digest: 'ee', parts: {}, network: { ...network.envelope } },
  nodes: network.concepts.map((c, i) => ({
    id: c.id,
    x: i * 100,
    y: 0,
    label: [c.label],
    W: 60,
    H: 16,
    reveal: 0,
    degree: 0,
    component: 0,
  })),
  blocks: [],
  focus: {
    'concept:acute-pain': [
      ['acute-pain', 0, 0],
      ['follow-up', 10, 80],
      ['opioid-therapy', 90, 80],
    ],
    'rule:r1:2': [
      ['acute-pain', 0, 0],
      ['follow-up', 40, 80],
      ['naloxone', 80, 0],
    ],
  },
});
