// Per-leg scoring of an ablation trace: windows end at each leg's last TouchMove (advisor); GPU-main
// DoRasterCHROMIUM + RealSwapBuffers per presented frame per leg.
import { readFileSync } from 'node:fs';
export const legs = (events) => {
  const ev = events;
  const tname = new Map(); for (const e of ev) if (e.ph === 'M' && e.name === 'thread_name') tname.set(e.pid + ':' + e.tid, e.args.name);
  const th = (e) => tname.get(e.pid + ':' + e.tid) ?? '?';
  const id = (e) => e.pid + '|' + (e.id2?.local ?? e.id2?.global ?? e.id);
  const async = ev.filter((e) => (e.ph === 'b' || e.ph === 'e') && (e.name === 'PipelineReporter' || e.name === 'InputLatency::TouchMove')).sort((a, b) => a.ts - b.ts || (a.ph === b.ph ? 0 : a.ph === 'e' ? -1 : 1));
  const st = new Map(); const pres = []; const moves = [];
  for (const e of async) { const k = id(e) + e.name; if (e.ph === 'b') { (st.get(k) ?? st.set(k, []).get(k)).push(e); if (e.name === 'InputLatency::TouchMove') moves.push(e.ts); } else { const b = st.get(k)?.pop(); if (e.name === 'PipelineReporter' && b?.args?.frame_reporter?.state === 'STATE_PRESENTED_ALL') pres.push(e.ts); } }
  pres.sort((a, b) => a - b); moves.sort((a, b) => a - b);
  const marks = ev.filter((e) => e.name === 'g-start' || e.name === 'g-end').sort((a, b) => a.ts - b.ts);
  const spans = []; for (let i = 0; i + 1 < marks.length; i++) if (marks[i].name === 'g-start' && marks[i + 1].name === 'g-end') spans.push([marks[i].ts, marks[i + 1].ts]);
  const X = ev.filter((e) => e.ph === 'X' && e.dur && th(e) === 'CrGpuMain' && (e.name === 'RasterDecoderImpl::DoRasterCHROMIUM' || e.name === 'NativeViewGLSurfaceEGL:RealSwapBuffers'));
  const RAF = ev.filter((e) => e.ph === 'X' && e.dur && th(e) === 'CrRendererMain' && e.name === 'FireAnimationFrame');
  return spans.map(([s, t], i) => {
    const m = moves.filter((x) => x >= s && x <= t); const first = m[0], last = m.at(-1);
    if (first === undefined) return { leg: i, moves: 0 };
    const inWin = pres.filter((p) => p >= first && p <= last);
    const iv = inWin.slice(1).map((p, k) => (p - inWin[k]) / 1000).sort((a, b) => a - b);
    const after = pres.filter((p) => p > last && p <= t); const finalStall = after.length ? (after.at(-1) - last) / 1000 : null;
    const sum = (name) => X.filter((e) => e.name === name && e.ts >= first && e.ts <= last).reduce((a, e) => a + e.dur, 0) / 1000;
    const n = Math.max(1, inWin.length);
    return { leg: i, frames: inWin.length, p95: +(iv[Math.floor(0.95 * (iv.length - 1))] ?? NaN).toFixed(1), max: +(iv.at(-1) ?? NaN).toFixed(1), missed: +(100 * iv.filter((d) => d > 25).length / Math.max(1, iv.length)).toFixed(0), finalStall: finalStall === null ? null : +finalStall.toFixed(0), rasterPerFrame: +(sum('RasterDecoderImpl::DoRasterCHROMIUM') / n).toFixed(1), swapPerFrame: +(sum('NativeViewGLSurfaceEGL:RealSwapBuffers') / n).toFixed(1), rafPerFrame: +(RAF.filter((e) => e.ts >= first && e.ts <= last).reduce((a, e) => a + e.dur, 0) / 1000 / n).toFixed(1) };
  });
};
if (process.argv[1]?.endsWith('legs.mjs') && process.argv[2]) { const raw = JSON.parse(readFileSync(process.argv[2], 'utf8')); for (const r of legs(Array.isArray(raw) ? raw : raw.traceEvents)) console.log(JSON.stringify(r)); }
