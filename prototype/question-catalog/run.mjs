// Prototype seam: derive EVERY sentence of the bag in the shipped Prolog image, under the premises its
// own antecedent asks for — the shipped answer path's method (tools/kb/clinical.mjs, proof.mjs), widened
// from 58 sentences to all of them. Runs at build time in Node; the page reads the recording.
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import { verifyBag } from '../../tools/kb/bag.mjs';
import { payloadDocuments } from '../../tools/kb/payload.mjs';

export const loadBag = (root) => {
  const archive = readdirSync(join(root, 'kb')).find((n) => n.endsWith('.tar.gz'));
  return { archive, files: verifyBag(readFileSync(join(root, 'kb', archive))).files };
};

const quotedEnd = (s, i) => {
  for (i += 1; i < s.length; i += 1) {
    if (s[i] === '\\') i += 1;
    else if (s[i] === "'") {
      if (s[i + 1] === "'") i += 1;
      else return i + 1;
    }
  }
  throw new Error('unterminated atom');
};
const split = (body) => {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; ) {
    const c = body[i];
    if (c === "'") { i = quotedEnd(body, i); continue; }
    if (c === '(' || c === '[') depth += 1;
    else if (c === ')' || c === ']') depth -= 1;
    else if (c === ',' && depth === 0) { parts.push(body.slice(start, i).trim()); start = i + 1; }
    i += 1;
  }
  parts.push(body.slice(start).trim());
  return parts.filter(Boolean);
};
const ground = (term, vars, name) => {
  let out = '';
  for (let i = 0; i < term.length; ) {
    if (term[i] === "'") { const e = quotedEnd(term, i); out += term.slice(i, e); i = e; continue; }
    const token = /^[A-Za-z_][A-Za-z0-9_]*/u.exec(term.slice(i))?.[0];
    if (token === undefined) { out += term[i]; i += 1; continue; }
    if (/^[A-Z_]/u.test(token)) {
      const key = token === '_' ? '_#' + vars.size : token;
      if (!vars.has(key)) vars.set(key, name(vars.size));
      out += vars.get(key);
    } else out += token;
    i += token.length;
  }
  return out;
};
const SCOPE = /, \\\+ guideline_exclusion\('[^'\\]+'\)$/u;
const DATE = /, guideline_evaluation_date\(([A-Z_]\w*)\), guideline_satisfies\(exactly,\1,less,[0-9]+\)$/u;
const wrapped = (g) => {
  if (!g.startsWith('(')) return undefined;
  const inner = g.slice(1, -1);
  let depth = 0;
  for (let i = 0; i < g.length; ) {
    if (g[i] === "'") { i = quotedEnd(g, i); continue; }
    if (g[i] === '(') depth += 1;
    else if (g[i] === ')' && (depth -= 1) === 0) return i === g.length - 1 ? inner : undefined;
    i += 1;
  }
  return undefined;
};
const premises = (body) =>
  body === 'true' ? [] : split(body).flatMap((g) => {
    if (g === 'true' || g.startsWith('\\+') || !/^\(|^guideline_/u.test(g)) return [];
    const inner = wrapped(g);
    if (inner !== undefined) return premises(inner);
    return /^guideline_(satisfies|product|quotient|evaluation_date|exclusion)\(/u.test(g) ? [] : [g];
  });

/** Every sentence with its compiled clause sites. */
export const sentencesOf = (files) => {
  const out = [];
  let document = '';
  let cur;
  for (const [i, line] of payloadDocuments(files).source.split('\n').entries()) {
    const f = /^% file:.*\/pl\/([^/]+)\.pl$/u.exec(line);
    if (f) { document = f[1]; cur = undefined; continue; }
    const m = /^% S([1-9][0-9]*): (.*)$/u.exec(line);
    if (m) { cur = { document, n: Number(m[1]), text: m[2], sites: [] }; out.push(cur); continue; }
    if (!cur || !line.startsWith('guideline_')) continue;
    const r = line.indexOf(' :- ');
    cur.sites.push({ line: i + 1, head: (r < 0 ? line.slice(0, -1) : line.slice(0, r)).trim(), body: r < 0 ? 'true' : line.slice(r + 4, -1) });
  }
  return out;
};

export const boot = async (root) => {
  const factory = createRequire(join(root, 'package.json'))('swipl-wasm/dist/swipl/swipl-bundle-no-data.js');
  const image = readFileSync(join(root, 'kb/generated/kb.pvm'));
  const engine = await factory({ arguments: ['-q', '-x', 'image.pvm'], preRun: [(m) => m.FS.writeFile('image.pvm', image)], print: () => {}, printErr: () => {} });
  const once = (goal) => { const r = engine.prolog.query(goal).once(); if (r.error) throw new Error(String(r.message ?? r.error)); return r; };
  return { once };
};

/**
 * What a quantity variable stands for in a premise. A comparison's quantity takes the condition's own
 * bound ("at least 50" -> geq,50), so the engine still computes the comparison; an arithmetic input no
 * comparison bounds takes an example amount of exactly EXAMPLE, which the page must call an example.
 */
export const EXAMPLE = 10;
const seed = (body) => {
  const vars = new Map();
  let example = false;
  const isVar = (t) => /^[A-Z]\w*$/u.test(t ?? '');
  const goals = [...body.matchAll(/guideline_(satisfies|product|quotient)\(((?:[^()]|\([^()]*\))*)\)/gu)].map((m) => [m[1], split(m[2])]);
  for (const [name, a] of goals) {
    if (name !== 'satisfies') continue;
    const [op, bound, unit] = a.length === 4 ? [a[2], a[3]] : [a[3], a[4], a[5]];
    const set = (v, x) => { if (isVar(v) && !vars.has(v)) vars.set(v, x); };
    set(a[0], op); set(a[1], bound);
    if (unit !== undefined) set(a[2], unit);
  }
  const outputs = new Set(goals.filter(([n]) => n !== 'satisfies').flatMap(([, a]) => a.slice(4)));
  for (const v of outputs) if (isVar(v)) vars.set(v, 'Out_' + v);
  for (const [name, a] of goals) {
    if (name === 'satisfies') continue;
    for (const i of [0, 2]) if (isVar(a[i]) && !vars.has(a[i])) { vars.set(a[i], 'exactly'); vars.set(a[i + 1], String(EXAMPLE)); example = true; }
  }
  return { vars, example };
};

/** One sentence, derived whole: every head it compiles to, each under its own body's premises. */
export const deriveSentence = (once, s) => {
  const groups = new Map();
  for (const site of s.sites) {
    const body = site.body.replace(SCOPE, '').replace(DATE, '');
    if (!groups.has(body)) groups.set(body, []);
    groups.get(body).push(site.head);
  }
  const started = performance.now();
  const out = { ok: s.sites.length > 0, clauses: 0, assumed: 0, threshold: false, example: false, values: [] };
  for (const [body, heads] of groups) {
    const { vars, example } = seed(body);
    if (/guideline_satisfies\(/u.test(body)) out.threshold = true;
    if (example) out.example = true;
    const name = (n) => 'h(' + String(n) + ')';
    const as = premises(body).map((g) => ground(g, vars, name));
    const hs = heads.map((h) => ground(h, vars, name));
    const at = (depth) => once('call_with_inference_limit((D__='+String(depth)+',derive_all([' + hs.join(',') + '],D__,[' + as.join(',') + '],P__),length(P__,N__)),6000000,L__),!.');
    try {
      // Depth 4 is the shipped cap; the sentences it leaves unproved get one deeper search.
      let r = at(4);
      if (r.success === false || String(r.L__) === 'inference_limit_exceeded') { r = at(7); out.deeper = true; }
      if (r.success === false || String(r.L__) === 'inference_limit_exceeded') { out.ok = false; out.error = r.success === false ? 'no proof' : 'limit'; break; }
      for (const [k, v] of Object.entries(r)) if (k.startsWith('Out_') && (typeof v === 'number' || typeof v === 'object')) out.values.push(typeof v === 'number' ? v : JSON.stringify(v));
    } catch (e) { out.ok = false; out.error = e.message.slice(0, 160); break; }
    out.clauses += heads.length;
    out.assumed += as.length;
  }
  return { ...out, ms: Math.round(performance.now() - started) };
};

// node run.mjs <shard> <shards> [only,…] → one JSON line per sentence
if (process.argv[2] !== undefined && process.argv[1].endsWith('run.mjs')) {
  const [i, n] = [Number(process.argv[2]), Number(process.argv[3])];
  const only = process.argv[4]?.split(',');
  const { files } = loadBag(process.cwd());
  const { once } = await boot(process.cwd());
  for (const [k, s] of sentencesOf(files).entries()) {
    if (k % n !== i || (only && !only.includes(s.document.replace('cdc2022-opioid-', '')))) continue;
    process.stdout.write(JSON.stringify({ document: s.document, n: s.n, ...deriveSentence(once, s) }) + '\n');
  }
}
