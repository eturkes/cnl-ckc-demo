import {
  byConclusion,
  search,
  shown,
  type Catalog,
  type Passage,
  type Question,
  type Statement,
  type Topic,
} from '../../shared/data.js';

export interface TextPart {
  text: string;
  hit: boolean;
}

export interface SearchHitItem {
  question: Question;
  hits: number;
  inTitle: boolean;
  snippet: string | null;
}

export interface SearchTopicGroup {
  topic: Topic;
  items: SearchHitItem[];
  hasTitleMatch: boolean;
  topHits: number;
}

export interface ConclusionGroup {
  conclusion: string;
  items: Statement[];
}

export interface PassageParts {
  activeGroups: ConclusionGroup[];
  exampleItems: Statement[];
  supersededItems: Statement[];
  allSuperseded: boolean;
  computedCount: number;
  sentenceFormCount: number;
  unprovenCount: number;
}

/** Accurate word label for strength and negation; never contradicts the statement text. */
export const strengthLabel = (s: Statement): string => {
  if (s.role === 'exclusion') return 'Exclusion';
  if (s.role === 'example') return 'Examples';
  const c = s.conclusion;
  if (s.strength === 'must') {
    if (!s.negative) return 'Must';
    return /\bmust not\b/iu.test(c) ? 'Must not' : 'Must (includes negation)';
  }
  if (s.strength === 'should') {
    if (!s.negative) return 'Should';
    return /\bshould not\b|\bis recommended that .*?\bnot\b/iu.test(c)
      ? 'Should not'
      : 'Should (includes negation)';
  }
  if (s.strength === 'may') {
    if (!s.negative) return 'May';
    return /\bmay not\b/iu.test(c) ? 'May not' : 'May (includes negation)';
  }
  if (s.strength === 'can') {
    if (!s.negative) return 'Can';
    return /\bcannot\b|\bcan not\b|\bno\b[^.]{0,80}\bcan\b/iu.test(c)
      ? 'Cannot'
      : 'Can (includes negation)';
  }
  return s.negative ? 'Negative statement' : 'Statement of fact';
};

/** Splits text into plain and matched spans for safe, non-HTML highlighting. */
export const highlightParts = (text: string, query: string): TextPart[] => {
  const terms = [...new Set(query.trim().toLowerCase().split(/\s+/u).filter(Boolean))];
  if (terms.length === 0) return [{ text, hit: false }];
  const escaped = terms
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'));
  const re = new RegExp(`(${escaped.join('|')})`, 'giu');
  const out: TextPart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(re)) {
    const idx = match.index;
    if (idx > cursor) out.push({ text: text.slice(cursor, idx), hit: false });
    out.push({ text: match[0], hit: true });
    cursor = idx + match[0].length;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor), hit: false });
  return out.length > 0 ? out : [{ text, hit: false }];
};

/** Windows a long statement around the first matched term so highlights stay visible in 2 lines. */
const windowAroundMatch = (text: string, terms: string[]): string => {
  const lower = text.toLowerCase();
  let earliest = -1;
  for (const t of terms) {
    const idx = lower.indexOf(t);
    if (idx !== -1 && (earliest === -1 || idx < earliest)) earliest = idx;
  }
  if (earliest <= 48) return text;
  let start = Math.max(0, earliest - 44);
  if (start > 0) {
    const space = text.indexOf(' ', start);
    if (space !== -1 && space < earliest) start = space + 1;
  }
  return `…${text.slice(start)}`;
};

/** Picks one verbatim matching statement text as search context when the query matched statements. */
const findMatchingSnippet = (c: Catalog, q: Question, terms: string[]): string | null => {
  let fallback: string | null = null;
  for (const pid of q.passages) {
    const passage = c.passages[pid];
    if (!passage) continue;
    for (const stmt of shown(passage)) {
      const lower = stmt.text.toLowerCase();
      if (terms.every((t) => lower.includes(t))) {
        if (stmt.role !== 'example') {
          return windowAroundMatch(stmt.text, terms);
        }
        if (fallback === null) {
          fallback = windowAroundMatch(stmt.text, terms);
        }
      }
    }
  }
  return fallback;
};

/** Live search results grouped by topic in relevance order. */
export const groupSearchResults = (c: Catalog, query: string): SearchTopicGroup[] => {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const terms = trimmed.toLowerCase().split(/\s+/u).filter(Boolean);
  const raw = search(c, trimmed);
  const topicById = new Map(c.topics.map((t) => [t.id, t]));
  const grouped = new Map<string, SearchTopicGroup>();

  for (const r of raw) {
    const topic = topicById.get(r.question.topic);
    if (!topic) continue;
    let bucket = grouped.get(topic.id);
    if (!bucket) {
      bucket = { topic, items: [], hasTitleMatch: false, topHits: 0 };
      grouped.set(topic.id, bucket);
    }
    if (r.inTitle) bucket.hasTitleMatch = true;
    if (r.hits > bucket.topHits) bucket.topHits = r.hits;
    const snippet = !r.inTitle && r.hits > 0 ? findMatchingSnippet(c, r.question, terms) : null;
    bucket.items.push({
      question: r.question,
      hits: r.hits,
      inTitle: r.inTitle,
      snippet,
    });
  }

  return [...grouped.values()].sort(
    (a, b) => Number(b.hasTitleMatch) - Number(a.hasTitleMatch) || b.topHits - a.topHits,
  );
};

/** Partitions a passage's shown statements into grouped rules, example lists, and superseded items. */
export const splitPassageStatements = (p: Passage): PassageParts => {
  const all = shown(p);
  const active: Statement[] = [];
  const exampleItems: Statement[] = [];
  const supersededItems: Statement[] = [];
  let computedCount = 0;
  let sentenceFormCount = 0;
  let unprovenCount = 0;

  for (const s of all) {
    if (s.run.example !== undefined) computedCount += 1;
    if (s.form === 'sentence') sentenceFormCount += 1;
    if (!s.run.derived) unprovenCount += 1;
    if (s.superseded !== null) {
      supersededItems.push(s);
    } else if (s.role === 'example') {
      exampleItems.push(s);
    } else {
      active.push(s);
    }
  }

  return {
    activeGroups: byConclusion(active),
    exampleItems,
    supersededItems,
    allSuperseded: all.length > 0 && supersededItems.length === all.length,
    computedCount,
    sentenceFormCount,
    unprovenCount,
  };
};

/** Formats an example calculation run clearly with the word "example" beside the assumed value. */
export const formatCalculation = (s: Statement): string | null => {
  if (s.run.example === undefined) return null;
  const base = `Example amount ${String(s.run.example)}`;
  if (s.run.computed && s.run.computed.length > 0) {
    return `${base}, engine computed ${s.run.computed.join(', ')}`;
  }
  return base;
};

/** Determines whether a passage's derived statements unfold automatically on initial load. */
export const defaultUnfolded = (
  passages: Passage[],
  index: number,
  selectedPassageId: string | null,
): boolean => {
  const p = passages[index];
  if (!p) return false;
  if (passages.length <= 3) return true;
  if (index === 0) return true;
  if (selectedPassageId === p.id) return true;
  return shown(p).some((s) => s.superseded !== null || s.run.example !== undefined);
};

export const plural = (n: number, one: string, many: string): string =>
  `${String(n)} ${n === 1 ? one : many}`;
