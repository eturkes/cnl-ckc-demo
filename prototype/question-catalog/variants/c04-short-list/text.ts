import type { Kind, Passage, Statement } from '../../shared/data.js';
import type { Mark, Part } from './siblings.js';

/** The three depths, shallow to deep. A depth shows its own kind and every kind above it. */
export const LEVELS: { kind: Kind; stop: string; title: string; about: string; next: string }[] = [
  { kind: 'recommendation', stop: 'Recommendation', title: 'Recommendation', about: 'CDC gives each recommendation a grade.', next: '' },
  { kind: 'implementation', stop: 'In practice', title: 'In practice', about: 'Implementation considerations carry no grade.', next: 'Show how to put it into practice' },
  { kind: 'supporting', stop: 'Everything', title: 'Supporting text', about: 'The guideline’s evidence and reasoning carry no grade.', next: 'Show everything' },
];
export const levelOf = (kind: Kind): number => LEVELS.findIndex((l) => l.kind === kind);

export const count = (n: number, noun: string): string => n.toLocaleString('en') + ' ' + noun + (n === 1 ? '' : 's');

export interface Piece { t: string; strong: boolean; column: number | null }

/** The words that carry strength or denial, set heavier so the eye finds them first. */
const FORCE =
  /\b(?:must|should|may|can)(?: not)?\b|\bcannot\b|\b(?:does|do|is|are|was|has|have) not\b|\b[Nn]o\b|\b[Nn]ever\b|\b[Ii]t is (?:possible|recommended|false)\b/gu;

/** One part of a statement, cut at its marks and its force words. A conditional conclusion gives up its full stop: the
 * condition that follows ends the sentence. */
export const pieces = (s: Statement, part: Part, marks: Mark[] = []): Piece[] => {
  const raw = s[part] ?? '';
  const text = part === 'conclusion' && s.condition !== null ? raw.replace(/\.$/u, '') : raw;
  const strong = part === 'conclusion' ? [...text.matchAll(FORCE)].map((m) => [m.index, m.index + m[0].length] as const) : [];
  const own = marks.filter((m) => m.part === part);
  const cuts = [...new Set([0, text.length, ...strong.flat(), ...own.flatMap((m) => [m.from, m.to])])].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((from, i) => ({
    t: text.slice(from, cuts[i + 1]),
    strong: strong.some(([a, b]) => from >= a && from < b),
    column: own.find((m) => from >= m.from && from < m.to)?.column ?? null,
  }));
};

const GENERIC = /^(?:Supporting rationale|Implementation considerations)$/u;
/** Where a passage sits, in the guideline's own section names. A consideration says so here too: "Recommendation 8" alone
 * would lend it the recommendation's grade. */
export const placeOf = (p: Passage): string => {
  if (p.kind === 'implementation') return 'Implementation considerations for Recommendation ' + String(p.rec);
  const path = p.section.split(' > ').map((x) => x.replace(/^Rec (\d+)$/u, 'Recommendation $1').replace(/^Pre-Rec 6$/u, 'Before Recommendation 6'));
  const last = path.findLast((x) => !GENERIC.test(x))!;
  const rec = p.rec === null ? null : 'Recommendation ' + String(p.rec);
  return rec === null || last === rec ? last : last + ' (' + rec + ')';
};

export const dateText = (iso: string): string =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The opening words that every condition of a list shares, at least two words long. */
export const sharedStart = (conditions: string[]): string => {
  const [first, ...rest] = conditions.map((c) => c.split(' '));
  let n = 0;
  while (n < first!.length - 1 && rest.every((r) => r.length > n + 1 && r[n] === first![n])) n += 1;
  return n < 2 ? '' : first!.slice(0, n).join(' ') + ' ';
};
