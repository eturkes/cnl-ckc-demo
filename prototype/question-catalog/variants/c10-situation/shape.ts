// The answer's shape: statements regrouped by their condition. Every split keeps the KB's words contiguous, so stem +
// condition + conclusion always reads back as the statement; nothing here writes clinical text.
import { shown, type Catalog, type Passage, type Question, type Statement } from '../../shared/data.js';

export interface Item { key: string; s: Statement; p: Passage }
/** One conclusion and every statement that ends in it. */
export interface Said { conclusion: string; items: Item[] }
/** A sentence with one blank: the words before and after it (post keeps the full stop). */
export interface Frame { pre: string; post: string; fills: string[] }
export type Row = { depth: number; key: string } & (
  | { type: 'one'; condition: string; said: Said[] }
  /** Several conditions, each alone leading to the same conclusions. */
  | { type: 'any'; lead: string | null; conditions: { text: string; items: Item[] }[]; said: Said[] }
  /** Statements that differ in one blank of the condition and one of the conclusion: a table. */
  | { type: 'series'; lead: string | null; condition: Frame; conclusion: Frame; items: Item[] }
);
export interface Entry { key: string; rows: Row[]; items: Item[] }
/** Unconditional statements that open with the same words. lead = null → one whole statement. */
export interface Lead { key: string; lead: string | null; ends: { text: string; item: Item }[]; items: Item[] }
export interface Section { id: string; stem: string; entries: Entry[]; count: number }
export interface Shape {
  general: Lead[];
  sections: Section[];
  superseded: Item[];
  /** Host statement key → the example lists that belong beside it, and the side of the sentence that names the term. */
  examples: Map<string, { side: 'if' | 'then'; item: Item }[]>;
  /** Example lists whose term no other statement of this answer names. */
  loose: Item[];
  count: number;
}

const AND = ' and ';
const NEGATION = /\b(?:should not|must not|may not|does not|do not|is not|are not|cannot|is false)\b|^No\b/gu;
const MODAL = /\b(?:should|must|may|can|is recommended|is possible)\b/u;
/** Splits text into plain and heavy runs: each negation, and with modal the first modal verb. */
export const weigh = (text: string, modal: boolean): { t: string; heavy: boolean }[] => {
  const marks = [...text.matchAll(NEGATION)].map((m) => ({ at: m.index, end: m.index + m[0].length }));
  const first = modal ? MODAL.exec(text) : null;
  if (first !== null && !marks.some((m) => m.at <= first.index)) marks.unshift({ at: first.index, end: first.index + first[0].length });
  const out: { t: string; heavy: boolean }[] = [];
  let from = 0;
  for (const { at, end } of marks) {
    out.push({ t: text.slice(from, at), heavy: false }, { t: text.slice(at, end), heavy: true });
    from = end;
  }
  return [...out, { t: text.slice(from), heavy: false }].filter((w) => w.t !== '');
};

interface Node { text: string; items: Item[]; kids: Node[] }
const tree = (list: { text: string; item: Item }[]): Node[] => {
  const root: Node = { text: '', items: [], kids: [] };
  for (const { text, item } of list) {
    let at = root;
    for (const part of text.split(AND)) {
      let next = at.kids.find((k) => k.text === part);
      if (next === undefined) at.kids.push((next = { text: part, items: [], kids: [] }));
      at = next;
    }
    at.items.push(item);
  }
  const squeeze = (n: Node): Node => {
    let at = n;
    while (at.items.length === 0 && at.kids.length === 1) {
      const [kid] = at.kids as [Node];
      at = { text: at.text + AND + kid.text, items: kid.items, kids: kid.kids };
    }
    return { ...at, kids: at.kids.map(squeeze) };
  };
  return root.kids.map(squeeze);
};
const said = (items: Item[]): Said[] => [...Map.groupBy(items, (i) => i.s.conclusion)].map(([conclusion, of]) => ({ conclusion, items: of }));
const words = (t: string): string[] => t.split(' ');
const shared = (all: string[][]): number => {
  const first = all[0]!;
  let n = 0;
  while (n < first.length && all.every((w) => w[n] === first[n])) n += 1;
  return n;
};
const frame = (texts: string[]): Frame | null => {
  const stop = texts.every((t) => t.endsWith('.')) ? '.' : '';
  const all = texts.map((t) => words(stop === '' ? t : t.slice(0, -1)));
  const least = Math.min(...all.map((w) => w.length));
  const pre = Math.min(shared(all), least - 1);
  const post = Math.min(shared(all.map((w) => w.toReversed())), least - pre - 1);
  const fills = all.map((w) => w.slice(pre, w.length - post).join(' '));
  const first = all[0]!;
  // A blank never hides a negation or a second clause.
  if ((pre + post) / least < 0.55 || fills.some((f) => words(f).length > 7 || /\b(?:and|not|no)\b/iu.test(f))) return null;
  return { pre: first.slice(0, pre).join(' '), post: first.slice(first.length - post).join(' ') + stop, fills };
};

const emit = (kids: Node[], depth: number): Row[] => {
  const rows: Row[] = [];
  const done = new Set<Node>();
  const leaf = (n: Node) => n.kids.length === 0;
  // Twins = leaves with one conclusion, the same one, from the same passages.
  const sign = (n: Node) => (leaf(n) && said(n.items).length === 1 ? n.items.map((i) => i.p.id).join() + n.items[0]!.s.conclusion : n);
  const same = Map.groupBy(kids, sign);
  for (const [at, kid] of kids.entries()) {
    if (done.has(kid)) continue;
    const twins = same.get(sign(kid))!;
    if (twins.length > 1) {
      for (const t of twins) done.add(t);
      rows.push({ type: 'any', depth, key: kid.items[0]!.key, lead: null, conditions: twins.map((t) => ({ text: t.text, items: t.items })), said: said(twins.flatMap((t) => t.items)) });
      continue;
    }
    // A run of single statements from one passage that differ in one blank reads as a table.
    let end = at;
    while (end < kids.length && leaf(kids[end]!) && kids[end]!.items.length === 1 && kids[end]!.items[0]!.p === kid.items[0]?.p) end += 1;
    for (; end - at >= 3; end -= 1) {
      const run = kids.slice(at, end);
      const condition = frame(run.map((n) => n.text));
      const conclusion = frame(run.map((n) => n.items[0]!.s.conclusion));
      if (condition === null || conclusion === null) continue;
      for (const n of run) done.add(n);
      rows.push({ type: 'series', depth, key: kid.items[0]!.key, lead: null, condition, conclusion, items: run.map((n) => n.items[0]!) });
      break;
    }
    if (done.has(kid)) continue;
    const below = emit(kid.kids, depth + 1);
    const [only] = below;
    if (kid.items.length === 0 && below.length === 1 && only !== undefined && only.type !== 'one') rows.push({ ...only, depth, lead: kid.text });
    else rows.push({ type: 'one', depth, key: 'if:' + kid.text + ':' + String(at) + ':' + String(depth), condition: kid.text, said: said(kid.items) }, ...below);
  }
  return rows;
};
export const rowItems = (r: Row): Item[] => (r.type === 'series' ? r.items : r.type === 'any' ? r.conditions.flatMap((c) => c.items) : r.said.flatMap((s) => s.items));

const ACT = /^(?:Clinicians|The clinician) (?:should not|should|must|may|can)(?: (?:\w+ly|and(?= \w+ly)))* \w+/u;
/** "Clinicians should explain", or null where the words after it hold a second verb of the same list. */
const opening = (conclusion: string): string | null => {
  const act = ACT.exec(conclusion)?.[0];
  if (act === undefined || conclusion.length <= act.length + 1 || compound(conclusion) !== null) return null;
  return words(conclusion.slice(act.length)).includes(words(act).at(-1)!) ? null : act;
};
const RANK: Record<Statement['strength'], number> = { must: 0, should: 0, may: 1, can: 1, fact: 2 };
/** Without a condition: advice first, then what may be, then facts; statements that open alike share their opening. */
const leads = (items: Item[]): Lead[] => {
  const list = items.toSorted((a, b) => RANK[a.s.strength] - RANK[b.s.strength]);
  const out: Lead[] = [];
  const push = (lead: string | null, of: Item[]) => out.push({ key: of[0]!.key, lead, items: of, ends: of.map((item) => ({ item, text: lead === null ? item.s.conclusion : item.s.conclusion.slice(lead.length + 1) })) });
  for (let at = 0; at < list.length; ) {
    const first = list[at]!;
    const act = opening(first.s.conclusion);
    let end = at + 1;
    if (act !== null) {
      while (end < list.length && list[end]!.p === first.p && opening(list[end]!.s.conclusion) === act) end += 1;
      push(act, list.slice(at, end));
    } else if (compound(first.s.conclusion) !== null || ACT.test(first.s.conclusion)) {
      push(null, [first]);
    } else {
      let lead = 0;
      while (end < list.length && list[end]!.p === first.p && compound(list[end]!.s.conclusion) === null) {
        const next = shared(list.slice(at, end + 1).map((i) => words(i.s.conclusion)));
        if (next < 3 || list.slice(at, end + 1).some((i) => words(i.s.conclusion).length <= next)) break;
        lead = next;
        end += 1;
      }
      const open = words(first.s.conclusion).slice(0, lead);
      while (/^(?:a|an|the|at|of)$/iu.test(open.at(-1) ?? '')) open.pop();
      if (end - at > 1 && open.length >= 3) push(open.join(' '), list.slice(at, end));
      else for (const item of list.slice(at, end)) push(null, [item]);
    }
    at = end;
  }
  return out;
};
/** "Clinicians should do A, do B, and do C": the opening and each part, commas kept. */
export const compound = (conclusion: string): { open: string; parts: string[] } | null => {
  const m = /^(.*?\b(?:should not|should|must|may|can)) (.+)$/u.exec(conclusion);
  const parts = m?.[2]!.split(/(?<=,) /u) ?? [];
  return m !== null && parts.length > 2 && parts.at(-1)!.startsWith('and ') ? { open: m[1]!, parts } : null;
};

const STEMS = [
  { id: 'patient', stem: 'If a patient', open: 'a patient ' },
  { id: 'clinician', stem: 'If a clinician', open: 'a clinician ' },
  { id: 'other', stem: 'If', open: '' },
];
export const shape = (c: Catalog, q: Question): Shape => {
  const all: Item[] = q.passages.flatMap((id) => {
    const p = c.passages[id]!;
    return shown(p).map((s) => ({ key: id + ':' + String(s.n), s, p }));
  });
  const superseded = all.filter((i) => i.s.superseded !== null);
  const listing = all.filter((i) => i.s.role === 'example' && i.s.examples.length > 1);
  const live = all.filter((i) => !superseded.includes(i) && !listing.includes(i));

  const examples: Shape['examples'] = new Map();
  const loose: Item[] = [];
  for (const item of listing) {
    const term = item.s.examples[0]!.toLowerCase();
    const near = (i: Item) => Number(i.p !== item.p);
    const hosts = live.toSorted((a, b) => near(a) - near(b));
    const host = hosts.find((i) => i.s.condition?.toLowerCase().includes(term)) ?? hosts.find((i) => i.s.conclusion.toLowerCase().includes(term));
    const beside = listing.find((i) => i !== item && i.p === item.p && i.s.examples.slice(1).some((x) => x.toLowerCase() === term));
    const key = host?.key ?? [...examples].find(([, l]) => l.some((e) => e.item === beside))?.[0];
    if (key === undefined) loose.push(item);
    else examples.set(key, [...(examples.get(key) ?? []), { side: host?.s.condition?.toLowerCase().includes(term) ?? true ? 'if' : 'then', item }]);
  }

  const sections: Section[] = [];
  const conditional = live.filter((i) => i.s.condition !== null);
  for (const [n, { id, stem, open }] of STEMS.entries()) {
    const of = conditional.filter((i) => STEMS.findIndex((x) => i.s.condition!.startsWith(x.open)) === n);
    if (of.length === 0) continue;
    const entries: Entry[] = [];
    for (const row of emit(tree(of.map((item) => ({ text: item.s.condition!.slice(open.length), item }))), 0)) {
      if (row.depth === 0) entries.push({ key: row.key, rows: [], items: [] });
      const entry = entries.at(-1)!;
      entry.rows.push(row);
      entry.items.push(...rowItems(row));
    }
    sections.push({ id, stem, entries, count: of.length });
  }
  return { general: leads(live.filter((i) => i.s.condition === null)), sections, superseded, examples, loose, count: all.length };
};
