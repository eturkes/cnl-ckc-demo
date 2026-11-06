import type { Guideline, Rule } from '../../shared/data.js';
export const key = (r: Rule) => `${r.document}:${r.sentence}`;
export const readable = (s: string) => s.replaceAll('-', ' ');
const noun = (s: string) => s.replace(/^(a|an|the) /u, '').replace(/ cautiously$/u, '');
export function pathway(g: Guideline) {
  const recOf = new Map(g.documents.map(d => [d.id, d.rec]));
  const links = new Map<string, {id:string;source:number;target:number;matches:{from:Rule;to:Rule;action:string;phrase:string}[]}>();
  for (const from of g.rules) for (const a of from.actions) {
    if (a.polarity !== 'positive' || from.mode === 'fact' || from.mode === 'can' || !a.object) continue;
    const object = noun(a.object);
    const verb = a.verb.endsWith('e') ? `${a.verb}s` : /[sxz]$/u.test(a.verb) ? `${a.verb}es` : `${a.verb}s`;
    for (const to of g.rules) {
      const source = recOf.get(from.document), target = recOf.get(to.document);
      if (source == null || target == null || source === target || !to.condition) continue;
      const phrase = `${verb} (?:a |an |the )?${object.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}(?= |$)`;
      const hit = new RegExp(`\\b${phrase}`, 'u').exec(to.condition);
      if (!hit) continue;
      const id = `${source}>${target}`;
      const link = links.get(id) ?? {id,source,target,matches:[]};
      const edge = g.network.edges.find(e => e.rule === key(from) && e.verb.includes(a.verb) && readable(object).includes(g.network.nodes.find(n=>n.id===e.target)?.label ?? '\0'));
      const action = edge ? `${edge.verb} ${readable(a.object)}${edge.detail ? `, ${edge.detail}` : ''}` : `${from.mode} ${a.qualifiers.filter(q=>typeof q==='string').join(' ')} ${a.verb} ${readable(a.object)}`.replace(/ +/gu,' ');
      link.matches.push({from,to,action,phrase:hit[0]}); links.set(id,link);
    }
  }
  return {nodes:g.recommendations,links:[...links.values()]};
}
