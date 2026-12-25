// Read-only seam for every variant: types = the data dictionary, plus the page harness.
export type Kind = 'recommendation' | 'implementation' | 'supporting';
export type Strength = 'must' | 'should' | 'can' | 'may' | 'fact';

export interface Statement {
  /** Sentence number in its passage. */
  n: number;
  /** The whole statement, readable. */
  text: string;
  /** The "if" part without the word If, or null when the statement holds without a condition. */
  condition: string | null;
  /** The statement without its condition. */
  conclusion: string;
  /** 'rendered' = the shipped renderer's English; 'sentence' = the KB's own sentence, hyphens dropped. */
  form: 'rendered' | 'sentence';
  /** The KB's controlled-language sentence, verbatim. */
  ace: string;
  /** 'example' = the sentence lists examples; 'exclusion' = states where recommendations do not apply; 'grade' = the
   * recommendation's own grade record, shown as passage.grade and never as a statement. */
  role: 'statement' | 'example' | 'exclusion' | 'grade';
  strength: Strength;
  /** The statement advises against, or denies. ALWAYS show it in words; never by colour alone. */
  negative: boolean;
  /** situation → reading → thing acted on, one per event of the sentence. */
  readings: { from: string[]; reading: string; to: string | null }[];
  examples: string[];
  superseded: { law: string; url: string; date: string } | null;
  /** The recorded Prolog run. derived=false → say the run did not prove it. example = the amount assumed for an
   * unknown quantity, computed = what the engine's own arithmetic returned for it. */
  run: { derived: boolean; clauses: number; premises: number; ms: number; threshold?: true; example?: number; computed?: number[] };
}
export interface Passage {
  id: string;
  kind: Kind;
  /** Recommendation number the passage belongs to, or null. */
  rec: number | null;
  /** PDF page of the guideline. */
  page: number;
  section: string;
  /** Recommendation passages only. */
  grade: { category: 'A' | 'B'; evidence: number } | null;
  /** The guideline's own words (CDC, public domain): show verbatim or not at all. */
  source: string;
  statements: Statement[];
}
export interface Question {
  id: string;
  topic: string;
  text: string;
  /** On the short starting list. */
  core: boolean;
  /** Passage ids in answer order. */
  passages: string[];
  recs: number[];
  related: string[];
  counts: { passages: number; statements: number; derived: number; clauses: number };
}
export interface Topic { id: string; title: string; questions: string[] }
export interface Catalog {
  recorded: { date: string; engine: string; archive: string };
  counts: Record<string, number>;
  topics: Topic[];
  questions: Question[];
  passages: Record<string, Passage>;
  /** The conditions under which the guideline's recommendations do not apply. */
  exclusions: { text: string; condition: string; sources: { document: string; sentence: number }[] }[];
}

export const loadCatalog = async (): Promise<Catalog> => {
  const response = await fetch(new URL('../generated/catalog.json', import.meta.url));
  if (!response.ok) throw new Error('Run pnpm exec node prototype/question-catalog/derive.mjs first');
  return (await response.json()) as Catalog;
};

/** Say this on every answer (your own layout, these facts). */
export const recordedNote = (c: Catalog): string =>
  'Prototype: Prolog derived these statements on ' + c.recorded.date + ' and this page replays that run. The finished page will run Prolog live.';

/** Statements an answer shows: everything but the grade record. */
export const shown = (p: Passage): Statement[] => p.statements.filter((s) => s.role !== 'grade');
/** Statements of one passage that conclude the same, in order: one conclusion, each of its conditions. */
export const byConclusion = (list: Statement[]): { conclusion: string; items: Statement[] }[] =>
  [...Map.groupBy(list, (s) => s.conclusion)].map(([conclusion, items]) => ({ conclusion, items }));
export const pdfHref = (p: Passage): string => '/kb/generated/provenance/guideline.pdf#page=' + String(p.page);
export const KIND_LABEL: Record<Kind, string> = { recommendation: 'Recommendation', implementation: 'Implementation consideration', supporting: 'Supporting text' };
export const gradeText = (g: NonNullable<Passage['grade']>): string => 'Category ' + g.category + ' recommendation, Evidence type ' + String(g.evidence);
/** Plain word search over question text, topic title and statements; question-text hits rank first. */
export const search = (c: Catalog, query: string): { question: Question; hits: number; inTitle: boolean }[] => {
  const terms = query.toLowerCase().split(/\s+/u).filter(Boolean);
  if (terms.length === 0) return [];
  const title = new Map(c.topics.map((t) => [t.id, t.title]));
  return c.questions
    .map((question) => {
      const head = (question.text + ' ' + (title.get(question.topic) ?? '')).toLowerCase();
      const hits = question.passages.flatMap((id) => shown(c.passages[id]!)).filter((s) => terms.every((t) => s.text.toLowerCase().includes(t))).length;
      return { question, hits, inTitle: terms.every((t) => head.includes(t)) };
    })
    .filter((r) => r.inTitle || r.hits > 0)
    .sort((a, b) => Number(b.inTitle) - Number(a.inTitle) || b.hits - a.hits);
};

/**
 * Harness. The URL hash is the state the capture script drives:
 *   #start | #find=<text> | #q=<question id> | #q=<question id>&s=<passage id>:<sentence>
 * With &s= the view shows that statement's evidence open: the passage's own words, its kind, page and section, and the
 * recorded run. ?theme=dark sets the theme. Call markReady() once a state has rendered and settled.
 */
export type HashState =
  | { view: 'start' }
  | { view: 'find'; query: string }
  | { view: 'question'; id: string; at: { passage: string; n: number } | null };
export const readHash = (): HashState => {
  const p = new URLSearchParams(location.hash.slice(1));
  const id = p.get('q');
  if (id) {
    const s = p.get('s');
    const cut = s?.lastIndexOf(':') ?? -1;
    return { view: 'question', id, at: s && cut > 0 ? { passage: s.slice(0, cut), n: Number(s.slice(cut + 1)) } : null };
  }
  const find = p.get('find');
  return find === null ? { view: 'start' } : { view: 'find', query: find };
};
export const hashOf = (s: HashState): string =>
  s.view === 'start' ? '#start' : s.view === 'find' ? '#find=' + encodeURIComponent(s.query)
    : '#q=' + s.id + (s.at === null ? '' : '&s=' + s.at.passage + ':' + String(s.at.n));
/** Opening a question pushes history, so Back returns to the list; typing in a search field replaces. */
export const go = (s: HashState, replace = false): void => {
  const next = hashOf(s);
  if (location.hash === next) return;
  history[replace ? 'replaceState' : 'pushState'](null, '', next);
  dispatchEvent(new HashChangeEvent('hashchange'));
};
export const applyTheme = (): void => {
  const theme = new URLSearchParams(location.search).get('theme');
  if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;
};
export const markReady = (): void => { document.body.dataset.ready = location.hash || '#start'; };
