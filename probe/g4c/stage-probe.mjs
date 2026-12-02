// Where do long presented-frame gaps go? PipelineReporter stage breakdown for one kept trace.
import { readFileSync } from 'node:fs';
const raw = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const ev = (Array.isArray(raw) ? raw : raw.traceEvents ?? []).filter((e) => (e.ph === 'b' || e.ph === 'e') && String(e.cat).includes('benchmark'));
ev.sort((a, b) => a.ts - b.ts || (a.ph === b.ph ? 0 : a.ph === 'e' ? -1 : 1));
const id = (e) => e.pid + '|' + (e.id2?.local ?? e.id2?.global ?? e.id);
const stacks = new Map(); const slices = [];
for (const e of ev) {
  const k = id(e) + '|' + e.name;
  if (e.ph === 'b') { const s = stacks.get(k) ?? []; s.push(e); stacks.set(k, s); }
  else { const s = stacks.get(k); const b = s?.pop(); if (b) slices.push({ name: e.name, key: id(e), pid: e.pid, b: b.ts, e: e.ts, args: b.args }); }
}
const reports = slices.filter((s) => s.name === 'PipelineReporter' && s.args?.frame_reporter);
const pids = {}; for (const r of reports) pids[r.pid] = (pids[r.pid] ?? 0) + 1;
const mainPid = Number(Object.entries(pids).sort((a, b) => b[1] - a[1])[0][0]);
const mine = reports.filter((r) => r.pid === mainPid);
const states = {}; for (const r of mine) states[r.args.frame_reporter.state] = (states[r.args.frame_reporter.state] ?? 0) + 1;
const byKey = new Map(); for (const s of slices) if (s.name !== 'PipelineReporter' && s.pid === mainPid) { const a = byKey.get(s.key) ?? []; a.push(s); byKey.set(s.key, a); }
const stagesOf = (r) => (byKey.get(r.key) ?? []).filter((s) => s.b >= r.b && s.e <= r.e);
const presented = mine.filter((r) => r.args.frame_reporter.state === 'STATE_PRESENTED_ALL').sort((a, b) => a.e - b.e);
const gaps = presented.slice(1).map((p, i) => ({ r: p, gap: (p.e - presented[i].e) / 1000 })).filter((g) => g.gap < 1000);
const agg = (rows) => { const m = {}; for (const { r } of rows) for (const s of stagesOf(r)) (m[s.name] ??= []).push((s.e - s.b) / 1000); const o = {}; for (const [n, v] of Object.entries(m)) { v.sort((a, b) => a - b); o[n] = [v.length, +v[v.length >> 1].toFixed(2), +v[Math.floor(v.length * 0.9)].toFixed(2), +v[v.length - 1].toFixed(2)]; } return o; };
const long = gaps.filter((g) => g.gap > 20), short = gaps.filter((g) => g.gap <= 20);
console.log(JSON.stringify({ mainPid, pids, states, presented: presented.length, gapHist: [[0, 20], [20, 34], [34, 51], [51, 70], [70, 101], [101, 1000]].map(([lo, hi]) => [hi, gaps.filter((g) => g.gap > lo && g.gap <= hi).length]) }));
console.log('stage: [n, p50, p90, max] ms');
console.log('LONG  (gap > 20 ms)', JSON.stringify(agg(long)));
console.log('SHORT (gap <= 20 ms)', JSON.stringify(agg(short)));
