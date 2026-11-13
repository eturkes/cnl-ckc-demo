import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { verifyBag } from '../../tools/kb/bag.mjs';
import { parseClauseSites } from '../../tools/kb/provenance.mjs';
const ROOT = new URL('../../', import.meta.url).pathname;
const archive = readdirSync(join(ROOT, 'kb')).find((n) => n.endsWith('.tar.gz'));
const { files } = verifyBag(readFileSync(join(ROOT, 'kb', archive)));
const sites = parseClauseSites(files);

// --- tiny term reader for this corpus ---
const splitTop = (s) => { const out = []; let d = 0, q = false, cur = '';
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (q) { cur += c; if (c === "'" && s[i+1] === "'") { cur += s[++i]; } else if (c === "'") q = false; continue; }
    if (c === "'") { q = true; cur += c; continue; }
    if (c === '(' || c === '[') d++; if (c === ')' || c === ']') d--;
    if (c === ',' && d === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += c; }
  if (cur.trim()) out.push(cur.trim()); return out; };
const call = (s) => { const i = s.indexOf('('); return i < 0 ? { name: s, args: [] } : { name: s.slice(0, i), args: splitTop(s.slice(i + 1, -1)) }; };
const body = (s) => splitTop(s).map((x) => x.startsWith('\\+ ') ? { naf: body(x.slice(3).replace(/^\((.*)\)$/s, '$1')) } : call(x));
const atom = (t) => t?.startsWith("'") ? t.slice(1, -1).replaceAll("''", "'") : t;
const gid = (t) => { const m = /^'\$guideline_id'\((\w+),'[^']+',(\d+),(box|ref)\((\d+)\),\[(.*)\]\)$/.exec(t ?? ''); return m && { role: m[1], kind: m[3], n: Number(m[4]), deps: m[5] ? splitTop(m[5]) : [] }; };

const sentences = new Map();
for (const s of sites) {
  if (s.sentence === null) continue;
  const key = `${s.document}:${s.sentence}`;
  const text = s.text.replace(/\.$/, ''); const at = text.indexOf(' :- ');
  const head = call(at < 0 ? text : text.slice(0, at));
  const b = at < 0 ? [] : body(text.slice(at + 4));
  // map variables to dep positions using any gid deps in the head
  const depsOf = head.args.map(gid).find((g) => g && g.deps.length); const vmap = new Map();
  (depsOf?.deps ?? []).forEach((v, i) => vmap.set(v, `dep${i}`));
  const norm = (t) => { const g = gid(t); if (g) return g.kind === 'box' ? `box${g.n}` : `ref${g.n}`; return vmap.get(t) ?? t; };
  const nb = (xs) => xs.map((c) => c.naf ? { naf: nb(c.naf) } : { name: c.name, args: c.args.map(norm) });
  const nbody = at >= 0 ? nb(b) : null;
  // variant key: body literals with non-dep variables blanked + the deps length
  const sig = JSON.stringify((nbody ?? []).filter((c) => !(c.naf && c.naf.length === 1 && c.naf[0].name === 'guideline_exclusion') && !['guideline_evaluation_date', 'guideline_satisfies'].includes(c.name) || (c.name === 'guideline_satisfies' && !c.args.includes('20221229'))).map((c) => c.naf ? 'naf' : [c.name, c.args.map((a) => /^[A-Z_]/.test(a) ? '_' : a)])) + (depsOf?.deps.length ?? 0);
  const vkey = `${key}#${sig}`;
  let f = sentences.get(vkey); if (!f) { f = { key, document: s.document, sentence: s.sentence, heads: [], body: nbody }; sentences.set(vkey, f); }
  f.heads.push({ name: head.name, args: head.args.map(norm), line: s.line });
}
writeFileSync(new URL('./frames.json', import.meta.url), JSON.stringify([...sentences.values()].map((f) => ({ ...f, variants: undefined }))));
const per = new Map(); for (const f of sentences.values()) per.set(f.key, (per.get(f.key) ?? 0) + 1); console.log('frames', sentences.size, 'sentences', per.size, 'multi-frame sentences', [...per.values()].filter((v) => v > 1).length, 'max', Math.max(...per.values()));
