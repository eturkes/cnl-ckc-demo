// The guideline as a strip: one row a page, one block a passage, in the document's own order.
import type { Catalog, Passage, Question } from '../../shared/data.js';

export interface Part { id: string; title: string; label: number; from: number; to: number; passages: Passage[] }
export interface Tie { pages: number[]; strong: boolean }
export interface Guide {
  first: number;
  rows: { page: number; passages: Passage[] }[];
  /** Every passage, strip order. */
  order: Passage[];
  parts: Part[];
  /** Longest page in characters of held text: the strip's horizontal scale. */
  widest: number;
  questionsOf: Map<string, Question[]>;
  /** The page a question sits beside: the middle of its densest part. */
  home: Map<string, number>;
}

// Part names = the guideline's own headings; the two short ones stand for a run of its sub-headings.
const partOf = (p: Passage): string => {
  if (p.page < 4) return 'Summary';
  if (p.page < 7) return 'Introduction';
  if (p.page < 9) return 'Executive summary';
  if (p.page < 12) return 'Scope and audience';
  if (p.page < 13) return 'Methods';
  if (p.page < 15) return 'The recommendations';
  if (p.rec !== null) return 'Recommendation ' + String(p.rec);
  if (p.page < 20) return 'Guiding principles';
  if (p.page < 46) return 'Recommendation 5';
  if (p.page < 51) return 'Patient groups';
  return p.page < 61 ? 'Recommendation 12' : 'Conclusion';
};
const KIND = { recommendation: 0, implementation: 1, supporting: 2 } as const;
const serial = (p: Passage): number => Number(/(\d+)$/u.exec(p.id)?.[1] ?? 0);
export const middle = (pages: number[]): number | undefined => pages.sort((a, b) => a - b)[pages.length >> 1];

export const buildGuide = (c: Catalog): Guide => {
  const all = Object.values(c.passages);
  const first = Math.min(...all.map((p) => p.page));
  const last = Math.max(...all.map((p) => p.page));
  const titles = [...new Set([...all].sort((a, b) => a.page - b.page || (a.rec ?? 0) - (b.rec ?? 0)).map(partOf))];
  const rank = (p: Passage): number => titles.indexOf(partOf(p));
  const order = all.sort((a, b) => a.page - b.page || rank(a) - rank(b) || KIND[a.kind] - KIND[b.kind] || serial(a) - serial(b));
  const rows = Array.from({ length: last - first + 1 }, (_, i) => ({ page: first + i, passages: order.filter((p) => p.page === first + i) }));
  const taken = new Set<number>();
  const parts = titles.map((title) => {
    const passages = order.filter((p) => partOf(p) === title);
    const pages = passages.map((p) => p.page);
    let label = Math.min(...pages);
    while (taken.has(label)) label += 1;
    taken.add(label);
    return { id: title, title, label, from: Math.min(...pages), to: Math.max(...pages), passages };
  });
  const questionsOf = new Map<string, Question[]>();
  const home = new Map<string, number>();
  for (const q of c.questions) {
    const held = q.passages.map((id) => c.passages[id]!);
    for (const p of held) questionsOf.set(p.id, [...(questionsOf.get(p.id) ?? []), q]);
    // Pages 13 and 14 hold all twelve recommendations: a question belongs to the text that explains one.
    const body = held.filter((p) => partOf(p) !== 'The recommendations');
    const dense = [...Map.groupBy(body.length > 0 ? body : held, partOf).values()].sort((a, b) => b.length - a.length)[0]!;
    home.set(q.id, middle(dense.map((p) => p.page))!);
  }
  return { first, rows, order, parts, widest: Math.max(...rows.map((r) => r.passages.reduce((n, p) => n + p.source.length, 0))), questionsOf, home };
};

export const pageRange = (from: number, to: number): string => (from === to ? 'page ' + String(from) : 'pages ' + String(from) + ' to ' + String(to));
export const count = (n: number, noun: string): string => String(n) + ' ' + noun + (n === 1 ? '' : 's');
/** Where a passage stands, beyond its kind. */
export const placeOf = (p: Passage): string => {
  const path = p.section.split(' > ');
  if (p.kind === 'recommendation') return '';
  if (p.rec === null) return path.at(-1)!;
  return 'for Recommendation ' + String(p.rec) + (path.length > 2 ? ': ' + path.at(-1)! : '');
};
export const longDate = (iso: string): string => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** Cuts a sentence at its words of strength and denial, so they can stand heavier. */
export const weigh = (text: string): { text: string; heavy: boolean }[] =>
  text.split(/\b((?:should|must|may|can|does|do|is|are)(?: not)?(?= )|cannot|[Ii]t is false that|[Tt]here is no)\b/u)
    .map((t, i) => ({ text: t, heavy: i % 2 === 1 && !/^(?:does|do|is|are)$/u.test(t) }))
    .filter((t) => t.text !== '');
/** The list a sentence holds, or null when the sentence says more than a plain list. */
export const exampleList = (ace: string, examples: string[]): { of: string; items: string[] } | null =>
  /^An? \S+-example (?:is|includes) an? \S+-example(?: and (?:is|includes) an? \S+-example)*\.$/u.test(ace) && examples.length > 1
    ? { of: examples[0]!, items: examples.slice(1) } : null;
