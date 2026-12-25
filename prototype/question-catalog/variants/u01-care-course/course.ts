import { byConclusion, shown, type Catalog, type Passage, type Question, type Statement, type Topic } from '../../shared/data.js';

/** The course of care in order; a moment holds the topics that share its place on the line. */
export const MOMENTS: readonly (readonly string[])[] = [['acute-pain', 'chronic-pain'], ['deciding'], ['talking'], ['starting'], ['duration-follow-up'], ['tapering']];
/** Topics of no single moment: they run beside the whole line. */
export const BESIDE = ['safety', 'particular-patients', 'oud', 'access', 'about-guideline'] as const;
export const COLUMNS = MOMENTS.length;

/** Index on the line, or -1 beside it. */
export const momentOf = (topic: string): number => MOMENTS.findIndex((m) => m.includes(topic));
/** Column of the shared grid: a beside topic sits one column in, after the group's own heading. */
export const columnOf = (topic: string): number => {
  const at = momentOf(topic);
  return at >= 0 ? at : BESIDE.indexOf(topic as (typeof BESIDE)[number]) + 1;
};

// The dose profile in a 600 x 100 box, one column = 100. Only horizontal and vertical segments, so the box stretches to
// any size without distorting a corner.
const TOP = 12;
const BASE = 89;
const STAIRS = 'V25H530V38H545V51H560V64H575V77H590V' + String(BASE);
const RISE = 'H318V62H356V36H392V' + String(TOP) + 'H515';
export const profile = (acute: number, chronic: number) => ({
  line: `M0 ${String(acute)}H86V${String(BASE)}M0 ${String(chronic)}H86V${String(BASE)}${RISE}${STAIRS}H600`,
  onward: `M515 ${String(TOP)}H600`,
  without: `M100 ${String(BASE)}H600`,
  area: `M318 ${String(BASE)}V62H356V36H392V${String(TOP)}H515${STAIRS}Z`,
  nodes: [
    ...[acute, chronic].map((y, i) => ({ topic: MOMENTS[0]![i]!, x: 0, y })),
    ...[BASE, BASE, BASE, TOP, TOP].map((y, i) => ({ topic: MOMENTS[i + 1]![0]!, x: i + 1, y })),
  ],
});

// The same profile turned: each topic owns the stretch from its node to the next, in a 36 x 100 box.
const T_STAIRS = 'V16H27.5V32H23V48H18V64H13.5V80H9V94H4V100';
export const TURNED: Record<string, { node: number; line: string; other?: string; area?: string }> = {
  'acute-pain': { node: 4, line: 'M4 0V100' },
  'chronic-pain': { node: 16, line: 'M4 0V100M16 0V92H4' },
  deciding: { node: 4, line: 'M4 0V100' },
  talking: { node: 4, line: 'M4 0V100' },
  starting: { node: 4, line: 'M4 0V24H13V52H23V80H32V100', other: 'M4 24V100', area: 'M4 24H13V52H23V80H32V100H4Z' },
  'duration-follow-up': { node: 32, line: 'M32 0V100', other: 'M4 0V100', area: 'M4 0H32V100H4Z' },
  tapering: { node: 32, line: 'M32 0' + T_STAIRS, other: 'M32 16V100M4 0V94', area: 'M4 0H32' + T_STAIRS + 'Z' },
};

export const topicOf = (c: Catalog, id: string): Topic => c.topics.find((t) => t.id === id)!;
export const questionOf = (c: Catalog, id: string): Question | undefined => c.questions.find((q) => q.id === id);
export const questionsOf = (c: Catalog, topic: string): Question[] => topicOf(c, topic).questions.map((id) => questionOf(c, id)!);
export const plural = (n: number, one: string, many = one + 's'): string => String(n) + ' ' + (n === 1 ? one : many);

/** One stop of an answer: a passage with the statements that still apply. */
export interface Stop { passage: Passage; list: Statement[]; examples: Statement[] }
export const stopsOf = (c: Catalog, q: Question): { stops: Stop[]; gone: { passage: Passage; list: Statement[] }[] } => {
  const all = q.passages.map((id) => c.passages[id]!);
  const pick = (p: Passage, keep: (s: Statement) => boolean) => shown(p).filter(keep);
  return {
    stops: all
      .map((passage) => ({ passage, list: pick(passage, (s) => s.superseded === null && s.role !== 'example'), examples: pick(passage, (s) => s.superseded === null && s.role === 'example') }))
      .filter((s) => s.list.length + s.examples.length > 0),
    gone: all.map((passage) => ({ passage, list: pick(passage, (s) => s.superseded !== null) })).filter((s) => s.list.length > 0),
  };
};

/** 'cases' = one conclusion, each item a condition; 'then' = one condition (or none), each item a conclusion. */
export interface Block { kind: 'cases' | 'then'; items: Statement[] }
export const blocksOf = (list: Statement[]): Block[] => {
  const out: Block[] = [];
  for (const { items } of byConclusion(list)) {
    const last = out.at(-1);
    if (items.length > 1) out.push({ kind: 'cases', items });
    else if (last?.kind === 'then' && last.items[0]!.condition === items[0]!.condition) last.items.push(items[0]!);
    else out.push({ kind: 'then', items: [...items] });
  }
  return out;
};
/** The first n statements in reading order. */
export const firstOf = (blocks: Block[], n: number): Block[] => {
  const out: Block[] = [];
  let left = n;
  for (const b of blocks) {
    if (left <= 0) break;
    out.push({ kind: b.kind, items: b.items.slice(0, left) });
    left -= b.items.length;
  }
  return out;
};

export interface Part { text: string; strong: boolean; dim: boolean }
const MODAL = /^(?:should|must|may|can)$/u;
const DENIES = /^(?:not|no|never|cannot|false)$/iu;
/**
 * Mark a statement's words: modal words and negations strong, words shared with the statement above (`before`) dim.
 * A negation, with the word it denies, never goes dim.
 */
export const partsOf = (text: string, before: string | null, modal: boolean): Part[] => {
  const now = text.split(' ');
  const old = before?.split(' ') ?? [];
  let head = 0;
  while (head < Math.min(now.length, old.length) && now[head] === old[head]) head += 1;
  let tail = 0;
  while (tail < Math.min(now.length, old.length) - head && now.at(-1 - tail) === old.at(-1 - tail)) tail += 1;
  const same = head + tail;
  const mute = same >= 3 && same < now.length && same * 2 >= now.length;
  const parts: Part[] = [];
  now.forEach((word, i) => {
    const denies = DENIES.test(word) || (/^(?:should|must|may|can|does|do|is|are)$/u.test(word) && now[i + 1] === 'not');
    const strong = denies || (modal && MODAL.test(word));
    const dim = mute && !denies && (i < head || i >= now.length - tail);
    const last = parts.at(-1);
    const spaced = i === 0 ? word : ' ' + word;
    if (last?.strong === strong && last.dim === dim) last.text += spaced;
    else parts.push({ text: spaced, strong, dim });
  });
  return parts;
};
export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
