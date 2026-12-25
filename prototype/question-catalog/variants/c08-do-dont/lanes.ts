// The premise as data: which lane a statement falls in, and how a lane prints.
import { byConclusion, type Catalog, type Passage, type Question, type Statement } from '../../shared/data.js';

export type LaneId = 'do' | 'dont' | 'may' | 'know';
export const LANES: { id: LaneId; word: string; says: (n: number) => string; none: string }[] = [
  { id: 'do', word: 'Should', says: (n) => count(n, 'statement says', 'statements say') + ' “should”, “must” or “it is recommended”.', none: 'No statement in this answer says “should” or “must”.' },
  { id: 'dont', word: 'Should not', says: (n) => count(n, 'statement says “should not”, or recommends against.', 'statements say “should not”, or recommend against.'), none: 'No statement in this answer says “should not”. The guideline can still advise against something elsewhere.' },
  { id: 'may', word: 'May', says: (n) => count(n, 'statement says', 'statements say') + ' “may”.', none: 'No statement in this answer says “may”.' },
  { id: 'know', word: 'Good to know', says: (n) => count(n, 'statement gives', 'statements give') + ' a fact or a possibility. None asks for an action.', none: 'No statement in this answer gives a fact alone.' },
];
export const count = (n: number, one: string, many: string): string => String(n) + ' ' + (n === 1 ? one : many);

/**
 * The lane follows the conclusion's own words, not `negative` alone: "should ensure a policy that does not cause a rapid
 * taper" is negative and still asks for an action, and "It is possible that the clinician must pause" asks for none.
 */
export const laneOf = (s: Statement): LaneId => {
  if (/^It is possible that/u.test(s.conclusion)) return 'know';
  if (s.strength === 'should' || s.strength === 'must')
    return /\b(?:should|must)(?: \w+ly)? not\b/u.test(s.conclusion) || /^It is recommended that .* is not /u.test(s.conclusion) ? 'dont' : 'do';
  return s.strength === 'may' ? 'may' : 'know';
};

/** The operative words of a conclusion, set heavier: [before, words, after]. */
const OPERATIVE: Record<LaneId, RegExp> = {
  do: /\b(?:should|must)\b(?: consider\b)?|^It is recommended/u,
  dont: /\b(?:should|must)(?: \w+ly)? not\b(?: consider\b)?|\bis not\b/u,
  may: /\bmay\b(?: consider\b)?/u,
  know: /\b(?:is|does|do|can|are) not\b|\bcannot\b|^No\b|^There is no\b|^It is false\b/u,
};
export const operative = (s: Statement): [string, string, string] => {
  const m = OPERATIVE[laneOf(s)].exec(s.conclusion);
  return m === null ? [s.conclusion, '', ''] : [s.conclusion.slice(0, m.index), m[0], s.conclusion.slice(m.index + m[0].length)];
};

export interface Row { passage: Passage; items: Statement[]; examples: Statement[] }
/** Rows under one source line: one passage, or neighbours of the same kind, recommendation and page. */
export interface Block { passage: Passage; rows: Row[] }
export interface Lane { id: LaneId; count: number; blocks: Block[]; rows: number }
export interface Sheet { lanes: Record<LaneId, Lane>; superseded: Block[]; supersededCount: number; examples: number }

const mentions = (row: Row, term: string): boolean =>
  row.items.some((s) => s.text.toLowerCase().includes(term.toLowerCase())) || row.examples.some((e) => e.examples.slice(1).some((x) => x.toLowerCase() === term.toLowerCase()));

const sameSource = (a: Passage, b: Passage): boolean => a.kind !== 'recommendation' && a.kind === b.kind && a.rec === b.rec && a.page === b.page;
const push = (blocks: Block[], passage: Passage, rows: Row[]): void => {
  if (rows.length === 0) return;
  const last = blocks.at(-1);
  if (last !== undefined && sameSource(last.passage, passage)) last.rows.push(...rows);
  else blocks.push({ passage, rows });
};

export const sheetOf = (c: Catalog, q: Question): Sheet => {
  const lane = (id: LaneId): Lane => ({ id, count: 0, blocks: [], rows: 0 });
  const sheet: Sheet = { lanes: { do: lane('do'), dont: lane('dont'), may: lane('may'), know: lane('know') }, superseded: [], supersededCount: 0, examples: 0 };
  for (const id of q.passages) {
    const passage = c.passages[id]!;
    const rowsOf = (list: Statement[]): Row[] => byConclusion(list).map(({ items }) => ({ passage, items, examples: [] }));
    const live = passage.statements.filter((s) => s.role !== 'grade' && s.superseded === null);
    const old = passage.statements.filter((s) => s.superseded !== null);
    push(sheet.superseded, passage, rowsOf(old));
    sheet.supersededCount += old.length;
    const plain = live.filter((s) => s.role !== 'example');
    const rows = Object.fromEntries(LANES.map((l) => [l.id, rowsOf(plain.filter((s) => laneOf(s) === l.id))])) as Record<LaneId, Row[]>;
    // A list of examples sits under the last row, in the first lane, that uses its term; with no such row it stands alone.
    for (const e of live.filter((s) => s.role === 'example')) {
      sheet.examples += 1;
      const host = LANES.map((l) => rows[l.id].findLast((r) => mentions(r, e.examples[0] ?? ''))).find((r) => r !== undefined);
      if (host === undefined) rows.know.push({ passage, items: [], examples: [e] });
      else host.examples.push(e);
    }
    for (const l of LANES) {
      const into = sheet.lanes[l.id];
      into.count += plain.filter((s) => laneOf(s) === l.id).length;
      into.rows += rows[l.id].length;
      push(into.blocks, passage, rows[l.id]);
    }
  }
  return sheet;
};

/** Rows a lane shows at first: whole source blocks up to about `limit` rows. "Should not" never folds. */
export const firstRows = (lane: Lane, limit = 6): number => {
  if (lane.id === 'dont') return lane.rows;
  let n = 0;
  for (const b of lane.blocks) {
    if (n >= limit - 1) break;
    n = n + b.rows.length <= limit + 2 ? n + b.rows.length : limit;
  }
  return lane.rows - n <= 2 ? lane.rows : n;
};
/** Conditions a row lists before it folds the rest; one more than this never folds. */
export const FEW = 4;
export const foldsConditions = (blocks: Block[]): boolean => blocks.some((b) => b.rows.some((r) => r.items.length > FEW + 1));
/** The blocks cut to the first n rows. */
export const cut = (blocks: Block[], n: number): Block[] => {
  const out: Block[] = [];
  for (const b of blocks) {
    if (n <= 0) break;
    out.push({ passage: b.passage, rows: b.rows.slice(0, n) });
    n -= b.rows.length;
  }
  return out;
};
export const statementsIn = (blocks: Block[]): number => blocks.reduce((sum, b) => sum + b.rows.reduce((k, r) => k + r.items.length, 0), 0);
export const holds = (blocks: Block[], at: { passage: string; n: number }): boolean =>
  blocks.some((b) => b.rows.some((r) => r.passage.id === at.passage && [...r.items, ...r.examples].some((s) => s.n === at.n)));

/** Statements per lane, over all of an answer or over the ones a search matches. */
export type Counts = Record<LaneId, number>;
export const tally = (c: Catalog, q: Question, match: (s: Statement) => boolean = () => true): Counts & { example: number; old: number } => {
  const t = { do: 0, dont: 0, may: 0, know: 0, example: 0, old: 0 };
  for (const id of q.passages)
    for (const s of c.passages[id]!.statements) {
      if (s.role === 'grade' || !match(s)) continue;
      t[s.superseded !== null ? 'old' : s.role === 'example' ? 'example' : laneOf(s)] += 1;
    }
  return t;
};

/**
 * Several conditions often open with the same words. Returns those words and what is left of each, both verbatim.
 * The cut backs off to a whole phrase, so a "not", a "that" or an "and" always stays with the part it governs.
 */
const JOINT = new Set(['and', 'or', 'the', 'a', 'an', 'that', 'which', 'has', 'is', 'are', 'does', 'do', 'not', 'provably', 'can', 'cannot', 'for', 'to', 'of', 'in', 'on', 'with', 'at', 'as', 'by', 'from', 'some', 'exactly', 'least', 'most', 'there', 'receives', 'takes', 'uses']);
export const shareOpening = (conditions: string[]): { opening: string; rest: string[] } | null => {
  if (conditions.length < 3) return null;
  const words = conditions.map((x) => x.split(' '));
  let n = 0;
  while (words.every((w) => n < w.length - 1 && w[n] === words[0]![n])) n += 1;
  while (n > 0 && JOINT.has(words[0]![n - 1]!)) n -= 1;
  return n < 5 ? null : { opening: words[0]!.slice(0, n).join(' '), rest: words.map((w) => w.slice(n).join(' ')) };
};
