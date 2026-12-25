import { byConclusion, shown, type Passage, type Statement } from '../../shared/data.js';

// A landmark is a term, never a new clinical assertion. Prefer a short object named
// by the passage. Resolve a repeated term inside this answer with another of its terms.
export function outline(documents: Passage[]) {
  const used = new Set<string>();
  return documents.map((p) => {
    const items = shown(p);
    const old = items.some((s) => s.superseded);
    const readings = items.flatMap((s) => s.readings);
    const terms = [...readings.flatMap((r) => r.to ?? []), ...readings.flatMap((r) => r.from)];
    const shared = readings[0]?.from.find((term) => !used.has(term) && term.split(' ').length >= 3 && term.length <= 42 && readings.every((r) => r.from.includes(term)));
    const term = shared ?? terms.find((t) => !used.has(t) && t.includes(' ') && t.length <= 42)
      ?? terms.find((t) => !used.has(t) && t.length <= 48)
      ?? p.section.split(' > ').at(-1)!;
    const title = old ? 'Statements that no longer apply'
      : p.kind === 'recommendation' ? 'Recommendation ' + p.rec
      : term[0]!.toUpperCase() + term.slice(1);
    if (!old && p.kind !== 'recommendation') used.add(term);
    const examples = items.filter((s) => s.role === 'example');
    const rules = items.filter((s) => s.role !== 'example');
    const groups = rules.length <= 6 ? rules.map((s) => [s]) : byConclusion(rules).flatMap(({ items }) => {
      // Keep every distinct wording and result, even in a folded set. Neither an example
      // amount nor an unproved claim belongs inside a disclosure.
      if (items.some((s) => !s.condition || !s.run.derived || s.run.example !== undefined)) return items.map((s) => [s]);
      return [items];
    });
    return { p, items, old, title, groups, examples };
  });
}

export function citationId(p: Passage, s: Statement) {
  return p.id + ':' + s.n;
}
