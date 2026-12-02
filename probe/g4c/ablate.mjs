// Ablation probe (g4c investigation, disposable): pinch zooms on the built budget page, canvas arm,
// 375×812 DPR 3 (or 1), CPU 4×, headed on $DISPLAY; one Canvas 2D call family disabled per variant.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { legs } from './legs.mjs';
const DIST = 'node_modules/.cache/cnl-ckc-demo/layout-budget/dist';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = createServer((req, res) => { const p = join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname)); const f = p.endsWith('/') ? join(p, 'index.html') : p; if (!existsSync(f)) { res.writeHead(404).end(); return; } res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(f)); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:' + server.address().port;
const PATCH = {
  shipped: '',
  noHalo: 'CanvasRenderingContext2D.prototype.strokeText = function () {};',
  noText: 'CanvasRenderingContext2D.prototype.strokeText = function () {}; CanvasRenderingContext2D.prototype.fillText = function () {};',
  noLines: 'CanvasRenderingContext2D.prototype.stroke = function () {};',
  dpr1: '',
  noArrows: "{ const f = CanvasRenderingContext2D.prototype.fill, fr = CanvasRenderingContext2D.prototype.fillRect; let n = 0; CanvasRenderingContext2D.prototype.fillRect = function (...a) { n = 0; return fr.apply(this, a); }; CanvasRenderingContext2D.prototype.fill = function (...a) { n++; if (n === 1) return; return f.apply(this, a); }; }",
  noDots: "{ const f = CanvasRenderingContext2D.prototype.fill, fr = CanvasRenderingContext2D.prototype.fillRect; let n = 0; CanvasRenderingContext2D.prototype.fillRect = function (...a) { n = 0; return fr.apply(this, a); }; CanvasRenderingContext2D.prototype.fill = function (...a) { n++; if (n > 1) return; return f.apply(this, a); }; }",
  dotSprites: "window.__sprites = true;{ const P = CanvasRenderingContext2D.prototype; const f = P.fill, fr = P.fillRect, arc = P.arc, bp = P.beginPath; let n = 0; const sprites = new Map();\n  const sprite = (style, r) => { const k = style + '|' + r; let s = sprites.get(k); if (!s) { const d = Math.ceil(2 * r * 3) + 2; s = document.createElement('canvas'); s.width = s.height = d; const c = s.getContext('2d'); c.fillStyle = style; c.beginPath(); c.arc(d / 2, d / 2, r * 3, 0, 2 * Math.PI); c.fill(); sprites.set(k, s); } return s; };\n  P.fillRect = function (...a) { n = 0; return fr.apply(this, a); };\n  P.beginPath = function () { this.__dots = []; return bp.call(this); };\n  P.arc = function (x, y, r, ...rest) { if (window.__sprites && this.canvas.width > 100 && n >= 1) { (this.__dots ??= []).push(x, y, r); return; } return arc.call(this, x, y, r, ...rest); };\n  P.fill = function (...a) { n++; if (false && n === 1) return; if (window.__sprites && n > 1 && this.__dots?.length) { const d = this.__dots; for (let i = 0; i < d.length; i += 3) this.drawImage(sprite(this.fillStyle, d[i + 2]), d[i] - d[i + 2] - 1 / 3, d[i + 1] - d[i + 2] - 1 / 3, 2 * d[i + 2] + 2 / 3, 2 * d[i + 2] + 2 / 3); this.__dots = []; return; } return f.apply(this, a); }; }",
  straight: "CanvasRenderingContext2D.prototype.quadraticCurveTo = function (cx, cy, x, y) { return this.lineTo(x, y); };{ const P = CanvasRenderingContext2D.prototype; const f = P.fill, fr = P.fillRect, arc = P.arc, bp = P.beginPath; let n = 0; const sprites = new Map();\n  const sprite = (style, r) => { const k = style + '|' + r; let s = sprites.get(k); if (!s) { const d = Math.ceil(2 * r * 3) + 2; s = document.createElement('canvas'); s.width = s.height = d; const c = s.getContext('2d'); c.fillStyle = style; c.beginPath(); c.arc(d / 2, d / 2, r * 3, 0, 2 * Math.PI); c.fill(); sprites.set(k, s); } return s; };\n  P.fillRect = function (...a) { n = 0; return fr.apply(this, a); };\n  P.beginPath = function () { this.__dots = []; return bp.call(this); };\n  P.arc = function (x, y, r, ...rest) { if (window.__sprites && this.canvas.width > 100 && n >= 1) { (this.__dots ??= []).push(x, y, r); return; } return arc.call(this, x, y, r, ...rest); };\n  P.fill = function (...a) { n++; if (false && n === 1) return; if (window.__sprites && n > 1 && this.__dots?.length) { const d = this.__dots; for (let i = 0; i < d.length; i += 3) this.drawImage(sprite(this.fillStyle, d[i + 2]), d[i] - d[i + 2] - 1 / 3, d[i + 1] - d[i + 2] - 1 / 3, 2 * d[i + 2] + 2 / 3, 2 * d[i + 2] + 2 / 3); this.__dots = []; return; } return f.apply(this, a); }; }",
  spritesStraight: "window.__sprites = true;CanvasRenderingContext2D.prototype.quadraticCurveTo = function (cx, cy, x, y) { return this.lineTo(x, y); };{ const P = CanvasRenderingContext2D.prototype; const f = P.fill, fr = P.fillRect, arc = P.arc, bp = P.beginPath; let n = 0; const sprites = new Map();\n  const sprite = (style, r) => { const k = style + '|' + r; let s = sprites.get(k); if (!s) { const d = Math.ceil(2 * r * 3) + 2; s = document.createElement('canvas'); s.width = s.height = d; const c = s.getContext('2d'); c.fillStyle = style; c.beginPath(); c.arc(d / 2, d / 2, r * 3, 0, 2 * Math.PI); c.fill(); sprites.set(k, s); } return s; };\n  P.fillRect = function (...a) { n = 0; return fr.apply(this, a); };\n  P.beginPath = function () { this.__dots = []; return bp.call(this); };\n  P.arc = function (x, y, r, ...rest) { if (window.__sprites && this.canvas.width > 100 && n >= 1) { (this.__dots ??= []).push(x, y, r); return; } return arc.call(this, x, y, r, ...rest); };\n  P.fill = function (...a) { n++; if (false && n === 1) return; if (window.__sprites && n > 1 && this.__dots?.length) { const d = this.__dots; for (let i = 0; i < d.length; i += 3) this.drawImage(sprite(this.fillStyle, d[i + 2]), d[i] - d[i + 2] - 1 / 3, d[i + 1] - d[i + 2] - 1 / 3, 2 * d[i + 2] + 2 / 3, 2 * d[i + 2] + 2 / 3); this.__dots = []; return; } return f.apply(this, a); }; }",
  spritesStraightNoArrows: "window.__sprites = true;CanvasRenderingContext2D.prototype.quadraticCurveTo = function (cx, cy, x, y) { return this.lineTo(x, y); };{ const P = CanvasRenderingContext2D.prototype; const f = P.fill, fr = P.fillRect, arc = P.arc, bp = P.beginPath; let n = 0; const sprites = new Map();\n  const sprite = (style, r) => { const k = style + '|' + r; let s = sprites.get(k); if (!s) { const d = Math.ceil(2 * r * 3) + 2; s = document.createElement('canvas'); s.width = s.height = d; const c = s.getContext('2d'); c.fillStyle = style; c.beginPath(); c.arc(d / 2, d / 2, r * 3, 0, 2 * Math.PI); c.fill(); sprites.set(k, s); } return s; };\n  P.fillRect = function (...a) { n = 0; return fr.apply(this, a); };\n  P.beginPath = function () { this.__dots = []; return bp.call(this); };\n  P.arc = function (x, y, r, ...rest) { if (window.__sprites && this.canvas.width > 100 && n >= 1) { (this.__dots ??= []).push(x, y, r); return; } return arc.call(this, x, y, r, ...rest); };\n  P.fill = function (...a) { n++; if (true && n === 1) return; if (window.__sprites && n > 1 && this.__dots?.length) { const d = this.__dots; for (let i = 0; i < d.length; i += 3) this.drawImage(sprite(this.fillStyle, d[i + 2]), d[i] - d[i + 2] - 1 / 3, d[i + 1] - d[i + 2] - 1 / 3, 2 * d[i + 2] + 2 / 3, 2 * d[i + 2] + 2 / 3); this.__dots = []; return; } return f.apply(this, a); }; }",
  noLinesArrows: 'CanvasRenderingContext2D.prototype.stroke = function () {};' + "{ const f = CanvasRenderingContext2D.prototype.fill, fr = CanvasRenderingContext2D.prototype.fillRect; let n = 0; CanvasRenderingContext2D.prototype.fillRect = function (...a) { n = 0; return fr.apply(this, a); }; CanvasRenderingContext2D.prototype.fill = function (...a) { n++; if (n === 1) return; return f.apply(this, a); }; }",
};
const variants = (process.argv[2] ?? 'shipped,noHalo,noText,noLines,dpr1').split(',');
const reps = Number(process.argv[3] ?? 2);
const browser = await chromium.launch({ headless: false, args: ['--window-position=40,40'] });
const id = (e) => e.pid + '|' + (e.id2?.local ?? e.id2?.global ?? e.id);
const analyse = (events) => {
  const ev = events.filter((e) => (e.ph === 'b' || e.ph === 'e') && String(e.cat).includes('benchmark')).sort((a, b) => a.ts - b.ts || (a.ph === b.ph ? 0 : a.ph === 'e' ? -1 : 1));
  const stacks = new Map(); const slices = [];
  for (const e of ev) { const k = id(e) + '|' + e.name; if (e.ph === 'b') { (stacks.get(k) ?? stacks.set(k, []).get(k)).push(e); } else { const b = stacks.get(k)?.pop(); if (b) slices.push({ name: e.name, key: id(e), pid: e.pid, b: b.ts, e: e.ts, args: b.args }); } }
  const marks = events.filter((e) => e.name === 'g-start' || e.name === 'g-end').sort((a, b) => a.ts - b.ts);
  const spans = []; for (let i = 0; i + 1 < marks.length; i++) if (marks[i].name === 'g-start' && marks[i + 1].name === 'g-end') spans.push([marks[i].ts, marks[i + 1].ts + 100000]);
  const reps = slices.filter((s) => s.name === 'PipelineReporter' && s.args?.frame_reporter?.state === 'STATE_PRESENTED_ALL');
  const pids = {}; for (const r of reps) pids[r.pid] = (pids[r.pid] ?? 0) + 1;
  const pid = Number(Object.entries(pids).sort((a, b) => b[1] - a[1])[0]?.[0]);
  const pres = reps.filter((r) => r.pid === pid).sort((a, b) => a.e - b.e);
  const iv = []; const longKeys = [];
  for (let i = 1; i < pres.length; i++) { const a = pres[i - 1].e, b = pres[i].e; if (!spans.some(([s, t]) => a >= s && b <= t)) continue; const d = (b - a) / 1000; if (d > 250) continue; iv.push(d); if (d > 20) longKeys.push(pres[i]); }
  iv.sort((x, y) => x - y);
  const q = (p) => +(iv[Math.min(iv.length - 1, Math.floor(p * iv.length))] ?? NaN).toFixed(1);
  const gpu = longKeys.map((r) => slices.filter((s) => s.key === r.key && s.b >= r.b && s.e <= r.e && (s.name === 'StartDrawToSwapStart' || s.name === 'ReceiveCompositorFrameToStartDraw')).reduce((a, s) => a + (s.e - s.b), 0) / 1000).sort((x, y) => x - y);
  return { frames: iv.length, p50: q(0.5), p95: q(0.95), max: q(0.999), missed: +(100 * iv.filter((d) => d > 1.5 * 16.66).length / Math.max(1, iv.length)).toFixed(1), longGpuMed: +(gpu[gpu.length >> 1] ?? 0).toFixed(1) };
};
const out = [];
for (let r = 0; r < reps; r++) for (const v of (r % 2 ? [...variants].reverse() : variants)) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: v === 'dpr1' ? 1 : 3, isMobile: true, hasTouch: true });
  if (PATCH[v]) await ctx.addInitScript(PATCH[v]);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await page.goto(origin + '/?arm=canvas');
  await page.click('#open');
  await page.evaluate(() => window.budget.opened());
  await page.waitForTimeout(1500);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const c = await page.evaluate(() => window.budget.centre());
  const z0 = await page.evaluate(() => window.budget.camera()?.zoom);
  await browser.startTracing(page, { categories: process.env.DEEP ? ['benchmark', 'blink.user_timing', 'toplevel', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8.execute', 'v8', 'skia', 'gpu', 'viz', 'cc'] : ['benchmark', 'blink.user_timing', 'gpu'] });
  const zooms = [];
  for (const scale of [1.495, 1.495, 1.495, 1.495, 1.495, 1.495, 0.644, 0.644, 0.644, 0.644, 0.644, 0.644]) {
    await page.evaluate(() => performance.mark('g-start'));
    await cdp.send('Input.synthesizePinchGesture', { x: c.x, y: c.y, scaleFactor: scale, relativeSpeed: 300, gestureSourceType: 'touch' });
    await page.waitForTimeout(150);
    await page.evaluate(() => performance.mark('g-end'));
    zooms.push(await page.evaluate(() => window.budget.camera()?.zoom));
  }
  const buf = await browser.stopTracing(); if (process.env.DEEP) (await import('node:fs')).writeFileSync('.scratch/g4c/deep-' + v + '.json', buf); const events = JSON.parse(buf.toString());
  const L = legs(Array.isArray(events) ? events : events.traceEvents); const pick = (ix) => ix.map((i) => L[i]).filter(Boolean); const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; }; const mid = pick([2, 3, 4, 5, 6, 7, 8, 9]);
  const res = { variant: v, rep: r, full: pick([0, 11]).map((l) => [l.rasterPerFrame, l.missed, l.finalStall]), near: pick([1, 10]).map((l) => [l.rasterPerFrame, l.missed, l.finalStall]), midRaster: med(mid.map((l) => l.rasterPerFrame)), midMissedMax: Math.max(...mid.map((l) => l.missed)) };
  out.push(res); console.log(JSON.stringify(res));
  await ctx.close();
}
await browser.close(); server.close();
