import { byConclusion, shown, type Passage, type Statement } from '../../shared/data.js';

export type Group = 'passage' | 'kind' | 'strength';
export interface Row {
  passage: Passage;
  statement: Statement;
  alternatives: Statement[];
  examples: Statement[];
}

// A negative in a subordinate clause (e.g. a policy that does not cause a taper)
// does not flip the leading modal. Always display the complete conclusion too.
export function wording(s: Statement): string {
  if (s.role === 'exclusion') return 'Exclusion';
  if (s.run.example !== undefined) return 'Calculation';
  if (s.strength === 'fact') return 'Description';
  if (/\bshould not\b/u.test(s.conclusion)) return 'Should not';
  if (s.conclusion.startsWith('It is recommended that ') && s.conclusion.includes(' is not ')) return 'Should not';
  if (s.conclusion.startsWith('It is possible that ')) return 'Possible';
  if (s.strength === 'can' && (/\bcannot\b/u.test(s.conclusion) || s.conclusion.startsWith('No '))) return 'Cannot';
  return s.strength[0]!.toUpperCase() + s.strength.slice(1);
}

function rows(passage: Passage, separate: boolean): Row[] {
  const rules: Statement[] = [];
  const extras = new Map<Statement, Statement[]>();
  for (const s of shown(passage)) {
    if (s.role === 'example') {
      // The catalog has no passage beginning with an example. Keep each run
      // attached to its original preceding row under every reordering.
      const anchor = rules.at(-1)!;
      const list = extras.get(anchor) ?? [];
      list.push(s);
      extras.set(anchor, list);
    } else rules.push(s);
  }
  const clusters = separate ? rules.map(s => [s]) : byConclusion(rules).map(g => g.items);
  return clusters.map(items => ({
    passage,
    statement: items[0]!,
    alternatives: items.slice(1),
    examples: items.flatMap(s => extras.get(s) ?? [])
  }));
}

const collate = new Intl.Collator('en', { numeric: true });
function compare(a:Row,b:Row,key:number) {
  switch(key) {
    case 1: return collate.compare(a.statement.condition ?? '',b.statement.condition ?? '');
    case 2: return collate.compare(a.statement.conclusion,b.statement.conclusion);
    case 3: return collate.compare(wording(a.statement),wording(b.statement));
    case 4: return a.passage.page-b.passage.page || collate.compare(a.passage.id,b.passage.id) || a.statement.n-b.statement.n;
    default: return 0;
  }
}

export function arrange(passages:Passage[],group:Group,sort:number,separate:boolean) {
  const all = passages.flatMap(p => rows(p,separate));
  const by = (row:Row) => group === 'strength' ? wording(row.statement) : group === 'kind' ? row.passage.kind : row.passage.id;
  const buckets = (items:Row[]) => {
    const sorted = items.sort((a,b) => Math.sign(sort)*compare(a,b,Math.abs(sort)));
    return Array.from(Map.groupBy(sorted,by), ([key, entries]) => ({
      key, entries, count: entries.reduce((n,r) => n+1+r.alternatives.length+r.examples.length,0)
    }));
  };
  return [buckets(all.filter(r => !r.statement.superseded)),buckets(all.filter(r => r.statement.superseded))];
}
