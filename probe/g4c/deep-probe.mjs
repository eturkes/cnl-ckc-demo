import { readFileSync } from 'node:fs';
const raw = JSON.parse(readFileSync(process.argv[2], 'utf8')); const ev = Array.isArray(raw) ? raw : raw.traceEvents;
const tname = new Map(); for (const e of ev) if (e.ph === 'M' && e.name === 'thread_name') tname.set(e.pid + ':' + e.tid, e.args.name);
const th = (e) => tname.get(e.pid + ':' + e.tid) ?? '?';
// presented ends inside gesture spans (benchmark PipelineReporter, stack pairing)
const id = (e) => e.pid + '|' + (e.id2?.local ?? e.id2?.global ?? e.id);
const be = ev.filter((e) => (e.ph === 'b' || e.ph === 'e') && e.name === 'PipelineReporter').sort((a, b) => a.ts - b.ts || (a.ph === b.ph ? 0 : a.ph === 'e' ? -1 : 1));
const st = new Map(); const pres = [];
for (const e of be) { const k = id(e); if (e.ph === 'b') (st.get(k) ?? st.set(k, []).get(k)).push(e); else { const b = st.get(k)?.pop(); if (b?.args?.frame_reporter?.state === 'STATE_PRESENTED_ALL') pres.push({ b: b.ts, e: e.ts, pid: e.pid }); } }
pres.sort((a, b) => a.e - b.e);
const marks = ev.filter((e) => e.name === 'g-start' || e.name === 'g-end').sort((a, b) => a.ts - b.ts);
const spans = []; for (let i = 0; i + 1 < marks.length; i++) if (marks[i].name === 'g-start' && marks[i + 1].name === 'g-end') spans.push([marks[i].ts, marks[i + 1].ts + 100000, spans.length]);
const gaps = []; for (let i = 1; i < pres.length; i++) { const a = pres[i - 1].e, b = pres[i].e; const sp = spans.find(([s, t]) => a >= s && b <= t); if (sp) gaps.push({ a, b, d: (b - a) / 1000, leg: sp[2], intoLeg: (a - sp[0]) / 1000 }); }
gaps.sort((x, y) => y.d - x.d);
const X = ev.filter((e) => e.ph === 'X' && e.dur);
const top = (a, b, thread, n = 8) => { const m = new Map(); for (const e of X) { if (th(e) !== thread) continue; const s = Math.max(a, e.ts), t = Math.min(b, e.ts + e.dur); if (t <= s) continue; const k = e.name; m.set(k, (m.get(k) ?? 0) + (t - s)); } return [...m.entries()].sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => k + ' ' + (v / 1000).toFixed(1)); };
console.log('top gaps', JSON.stringify(gaps.slice(0, 6).map((g) => ({ d: g.d, leg: g.leg, intoLegMs: +g.intoLeg.toFixed(0) }))));
for (const g of gaps.slice(0, 3)) { console.log('--- gap', g.d, 'ms leg', g.leg, 'into leg', g.intoLeg.toFixed(0), 'ms'); for (const t of ['CrRendererMain', 'Compositor', 'CrGpuMain', 'VizCompositorThread']) console.log(t, JSON.stringify(top(g.a, g.b, t))); }
// whole-gesture totals on the GPU main thread + skia path renderer events
const all = [spans[0]?.[0], spans.at(-1)?.[1]];
console.log('=== gestures total, CrGpuMain', JSON.stringify(top(all[0], all[1], 'CrGpuMain', 14)));
console.log('=== gestures total, CrRendererMain', JSON.stringify(top(all[0], all[1], 'CrRendererMain', 10)));
const skia = new Map(); for (const e of X) if (/Path|SW|Software|Tessell|Atlas|Mask/i.test(e.name) && th(e).startsWith('CrGpu')) skia.set(e.name, [(skia.get(e.name)?.[0] ?? 0) + 1, (skia.get(e.name)?.[1] ?? 0) + e.dur / 1000]);
console.log('=== gpu path-ish events', JSON.stringify([...skia.entries()].sort((a, b) => b[1][1] - a[1][1]).slice(0, 15).map(([k, [n, ms]]) => k + ' n' + n + ' ' + ms.toFixed(1) + 'ms')));
