import { readFileSync, writeFileSync } from 'node:fs';
const frames = JSON.parse(readFileSync(new URL('./frames.json', import.meta.url)));
const flat = (xs, neg = false) => xs.flatMap((c) => c.naf ? flat(c.naf, true) : [{ ...c, neg }]);
const BARE = new Set(['patient', 'benefit', 'risk']); const IN_COURSE = new Set(['start', 'continue', 'prescribe', 'give', 'receive']);
const META = new Set(['recommendation', 'opioid-pain-clinical-practice-guideline', 'implementation-consideration']);
const run = (mode) => {
  const st = { events: 0, grade: 0, example: 0, lines: 0, attached: 0, orphan: 0, multiStart: 0, metaLines: 0 }; const nodes = new Map(); const seen = new Set(); const lines = [];
  for (const f of frames) {
    const body = flat(f.body ?? []); const all = [...f.heads, ...body];
    const noun = new Map(); for (const c of all) if (c.name === 'guideline_entity') noun.set(c.args[1], c.args[2].replace(/^'|'$/g, ''));
    const argOf = (cs, ev, p) => cs.find((h) => h.name === 'guideline_arg' && h.args[1] === ev && h.args[2] === String(p))?.args[3];
    const ppOf = (cs, ev) => cs.filter((h) => h.name === 'guideline_pp' && h.args[1] === ev).map((h) => [h.args[2], noun.get(h.args[3])]);
    const starts = [];
    for (const e of body.filter((c) => c.name === 'guideline_event' && !c.neg && c.args[0] === 'actual')) {
      const a1 = noun.get(argOf(body, e.args[1], 1)), a2 = noun.get(argOf(body, e.args[1], 2));
      const ok = mode === 'B' ? true : (a1 === 'patient' || IN_COURSE.has(e.args[2]));
      for (const c of mode === 'B' ? [a1, a2] : [a2]) if (c && ok && !BARE.has(c) && c !== 'clinician' && !starts.includes(c)) starts.push(c);
    }
    for (const e of f.heads.filter((h) => h.name === 'guideline_event')) {
      const id = `${f.key}|${e.args[1]}`; if (seen.has(id)) continue; seen.add(id); st.events++;
      const actor = noun.get(argOf(f.heads, e.args[1], 1)); const target = noun.get(argOf(f.heads, e.args[1], 2));
      if (actor === 'recommendation' && /recommendation$/.test(target ?? '') && f.heads.some((h) => h.name === 'guideline_grade')) { st.grade++; continue; }
      if ([actor, target].some((x) => x?.endsWith('-example'))) { st.example++; continue; }
      let sources;
      if (actor !== 'clinician') sources = [actor];
      else if (starts.length) { sources = starts.filter((s) => s !== target); if (sources.length > 1) st.multiStart++; }
      else if (mode === 'A+mod') { const m = ppOf(f.heads, e.args[1]).find(([p, n]) => ['for', 'after', 'before', 'during', 'of'].includes(p) && /(-pain|-initiation|-escalation|-therapy)$/.test(n ?? '') && n !== target); sources = [m ? m[1] : 'patient']; }
      else sources = ['patient'];
      if (sources.length === 0) sources = ['patient'];
      for (const s of sources) {
        const sb = !s || BARE.has(s), tb = !target || BARE.has(target);
        if (sb && tb) { st.orphan++; continue; }
        if (sb || tb) { st.attached++; const concept = sb ? target : s; lines.push({ id: `${id}|loop|${concept}`, source: concept, target: concept, verb: e.args[2], rule: f.key }); nodes.set(concept, (nodes.get(concept) ?? 0) + 2); continue; }
        lines.push({ id: `${id}|${s}`, source: s, target, verb: e.args[2], rule: f.key });
        st.lines++; if (META.has(s) || META.has(target)) st.metaLines++;
        for (const n of [s, target]) nodes.set(n, (nodes.get(n) ?? 0) + 1);
      }
    }
  }
  if (mode === 'A') writeFileSync(new URL('./network.json', import.meta.url), JSON.stringify({ nodes: [...nodes].map(([id, degree]) => ({ id, degree })), lines }));
  return { mode, ...st, concepts: nodes.size };
};
for (const m of ['A', 'A+mod', 'B']) console.log(JSON.stringify(run(m)));
