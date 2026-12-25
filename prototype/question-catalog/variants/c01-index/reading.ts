import { byConclusion, shown, type Catalog, type Kind, type Passage, type Question, type Statement } from '../../shared/data.js';

export type Selection = { passage: string; n: number } | null;

export function parts(catalog: Catalog, question: Question) {
  const passages = question.passages.map(id => catalog.passages[id]!);
  const group = (id: Kind | 'superseded', title: string, label: string) => {
    const entries = passages.flatMap(p => {
      const items = shown(p).filter(s => (s.superseded ? 'superseded' : p.kind) === id);
      return items.length ? [{ p, items }] : [];
    });
    return { id, title, label, entries, count: entries.reduce((n, e) => n + e.items.length, 0) };
  };
  return [
    group('recommendation', question.recs.length > 1 ? 'The recommendations' : 'The recommendation', 'Recommendation'),
    group('implementation', 'In practice', 'Practice'),
    group('supporting', 'The reasoning', 'Reasoning'),
    group('superseded', 'These statements no longer apply', 'Superseded'),
  ].filter(part => part.count);
}

export function firstPage(catalog: Catalog, question: Question): number {
  return parts(catalog, question)[0]!.entries[0]!.p.page;
}

// Keep example runs in place. Fold only long repetitions within a run of ordinary statements.
export function groups(items: Statement[]) {
  const runs: Statement[][] = [];
  for (const s of items) {
    const previous = runs.at(-1);
    if (previous?.[0]?.role === s.role) previous.push(s);
    else runs.push([s]);
  }
  return runs.flatMap(run => {
    if (run[0]?.role === 'example') return [{ examples: true, items: run }];
    const folded = byConclusion(run).filter(g => g.items.length > 3 &&
      g.items.every(s => s.role === 'statement' && s.condition && s.run.derived && s.run.example == null));
    return run.flatMap(s => {
      const same = folded.find(g => g.conclusion === s.conclusion);
      if (same && same.items[0] !== s) return [];
      return [{ examples: false, items: same?.items ?? [s] }];
    });
  });
}

export const ref = (p: Passage, s: Statement) => p.id + ':' + String(s.n);
export function jump(id: string) {
  const el = document.getElementById(id);
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: 'start' });
}
