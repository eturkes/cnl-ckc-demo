// Sibling statements of one passage: whole sentences that differ in one or two spots become one full sentence with those
// spots marked, plus one row per sibling. Mechanical and verbatim: every word shown is a slice of a statement.
import type { Statement } from '../../shared/data.js';

export type Part = 'conclusion' | 'condition';
export interface Mark { part: Part; from: number; to: number; column: number }
export type Block =
  | { form: 'one'; key: number; first: Statement }
  /** One conclusion, several unlike conditions. */
  | { form: 'when'; key: number; first: Statement; items: Statement[] }
  /** One sentence, its marked words changed per row; rows[0] = the sentence itself. */
  | { form: 'same'; key: number; first: Statement; marks: Mark[]; columns: Part[]; rows: { s: Statement; fills: string[] }[] };

interface Token { w: string; from: number; to: number; part: Part }
interface Slot { from: number; to: number }

const WORD = /\d+(?:\.\d+)?%?|[\p{L}\p{N}][\p{L}\p{N}'’/-]*|[^\s]/gu;
/** Words that carry strength or denial: a row that changed one would hide it, so they never sit in a slot. */
const FIXED = /^(?:not|no|never|cannot|without|must|should|may|can|avoid|avoids|unless)$/iu;
/** Longest replacement in words, and the largest changed share of the sentence, by number of columns: past these the
 * reader rebuilds the sentence instead of reading it. */
const LIMIT = { 1: { words: 6, share: 0.5 }, 2: { words: 5, share: 0.3 } } as const;
/** Marks one shared word apart read as one mark. */
const BRIDGE = 1;

/** "a massage" in the condition and "massage" in the conclusion are one change; so are "increases" and "increase". */
const bare = (t: string): string => t.toLowerCase().replace(/^(?:a|an|the) /u, '').replace(/s$/u, '');

const tokens = (s: Statement): Token[] =>
  (['condition', 'conclusion'] as const).flatMap((part) =>
    [...(s[part] ?? '').matchAll(WORD)].map((m) => ({ w: m[0].toLowerCase(), from: m.index, to: m.index + m[0].length, part })));

/** For each token of a, the index of the token of b it lines up with, or -1 (longest common subsequence). */
const align = (a: Token[], b: Token[]): number[] => {
  const same = (i: number, j: number) => a[i]!.w === b[j]!.w && a[i]!.part === b[j]!.part;
  const best = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i -= 1)
    for (let j = b.length - 1; j >= 0; j -= 1) best[i]![j] = same(i, j) ? best[i + 1]![j + 1]! + 1 : Math.max(best[i + 1]![j]!, best[i]![j + 1]!);
  const map = new Array<number>(a.length).fill(-1);
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (same(i, j)) map[i++] = j++;
    else if (best[i + 1]![j]! >= best[i]![j + 1]!) i += 1;
    else j += 1;
  }
  return map;
};

/** The spans of a that at least one sibling changes, an insertion widened by its neighbour. */
const slotsOf = (a: Token[], others: { t: Token[]; map: number[] }[]): Slot[] => {
  const open = a.map((_, i) => others.some((o) => o.map[i] === -1));
  // An insertion between two aligned tokens opens the token before it (else the one after).
  for (const o of others)
    for (let i = 0; i <= a.length; i += 1) {
      const before = i === 0 ? -1 : o.map[i - 1]!;
      const after = i === a.length ? o.t.length : o.map[i]!;
      if ((i > 0 && before === -1) || after === -1) continue;
      if (after - before > 1) open[i > 0 && a[i - 1]!.part === (a[i] ?? a[i - 1]!).part ? i - 1 : Math.min(i, a.length - 1)] = true;
    }
  const slots: Slot[] = [];
  for (let i = 0; i < a.length; i += 1) {
    if (!open[i]) continue;
    const from = i;
    while (i + 1 < a.length && open[i + 1] && a[i + 1]!.part === a[from]!.part) i += 1;
    const last = slots.at(-1);
    if (last && from - last.to <= BRIDGE && a[last.from]!.part === a[from]!.part && !a.slice(last.to, from).some((t) => FIXED.test(t.w))) last.to = i + 1;
    else slots.push({ from, to: i + 1 });
  }
  return slots;
};

const fill = (o: { t: Token[]; map: number[] }, s: Statement, slot: Slot): string | null => {
  let left = slot.from - 1;
  while (left >= 0 && o.map[left] === -1) left -= 1;
  const start = left < 0 ? 0 : o.map[left]! + 1;
  const end = slot.to < o.map.length ? o.map[slot.to]! : o.t.length;
  if (left !== slot.from - 1 || end <= start) return null;
  const words = o.t.slice(start, end);
  if (words.length > LIMIT[1].words || words.some((w) => FIXED.test(w.w) || w.part !== words[0]!.part)) return null;
  return s[words[0]!.part]!.slice(words[0]!.from, words.at(-1)!.to);
};

const alike = (a: Statement, b: Statement): boolean =>
  a.form === b.form && a.role === b.role && a.strength === b.strength && a.negative === b.negative && a.run.derived === b.run.derived
  && (a.condition === null) === (b.condition === null) && (a.run.example === undefined) === (b.run.example === undefined);

/** One 'same' block over the whole list, or null when the sentences are not alike enough to read as one. */
const merge = (list: Statement[]): Extract<Block, { form: 'same' }> | null => {
  const [first, ...rest] = list as [Statement, ...Statement[]];
  if (!rest.every((s) => alike(first, s))) return null;
  const a = tokens(first);
  const others = rest.map((s) => { const t = tokens(s); return { t, map: align(a, t) }; });
  const slots = slotsOf(a, others);
  if (slots.length === 0 || slots.some((s) => a.slice(s.from, s.to).some((t) => FIXED.test(t.w)))) return null;
  const rows = list.map((s, i) => ({
    s,
    fills: slots.map((slot) => i === 0 ? first[a[slot.from]!.part]!.slice(a[slot.from]!.from, a[slot.to - 1]!.to) : fill(others[i - 1]!, s, slot)),
  }));
  if (rows.some((r) => r.fills.includes(null))) return null;
  // Slots that always change together the same way are one column.
  const columnOf: number[] = [];
  const heads: number[] = [];
  slots.forEach((_, i) => {
    const twin = heads.findIndex((h) => rows.every((r) => bare(r.fills[h]!) === bare(r.fills[i]!)));
    columnOf[i] = twin === -1 ? heads.push(i) - 1 : twin;
  });
  if (heads.length > 2) return null;
  const limit = LIMIT[heads.length as 1 | 2];
  const changed = slots.reduce((n, s) => n + s.to - s.from, 0);
  if (changed > a.length * limit.share || rows.some((r) => r.fills.some((f) => f!.split(' ').length > limit.words))) return null;
  return {
    form: 'same', key: first.n, first,
    marks: slots.map((s, i) => ({ part: a[s.from]!.part, from: a[s.from]!.from, to: a[s.to - 1]!.to, column: columnOf[i]! })),
    columns: heads.map((h) => a[slots[h]!.from]!.part),
    rows: rows.map((r) => ({ s: r.s, fills: heads.map((h) => r.fills[h]!) })),
  };
};

export const blocksOf = (list: Statement[]): Block[] => {
  const blocks: Block[] = [];
  const single: Statement[] = [];
  for (const items of Map.groupBy(list, (s) => s.conclusion).values()) {
    if (items.length === 1 || merge(items) !== null) single.push(...items);
    else blocks.push({ form: 'when', key: items[0]!.n, first: items[0]!, items });
  }
  single.sort((a, b) => a.n - b.n);
  while (single.length > 0) {
    let group = [single.shift()!];
    let block: Block = { form: 'one', key: group[0]!.n, first: group[0]! };
    for (const s of [...single]) {
      const wider = merge([...group, s]);
      if (wider === null) continue;
      group = [...group, s];
      block = wider;
      single.splice(single.indexOf(s), 1);
    }
    blocks.push(block);
  }
  return blocks.sort((a, b) => a.key - b.key);
};
