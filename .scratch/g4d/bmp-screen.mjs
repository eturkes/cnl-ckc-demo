// bmp's screen (.agent/contracts/bmp.md S1–S4), run once: node .scratch/g4d/bmp-screen.mjs <dir with real/ sham/ plant/>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { overheadPooled, overheadSlots, overheadVeto } from '../../tools/layout-budget/runner.mjs';
import { generator } from '../../tools/layout-budget/stats.mjs';
import { signFlipP } from '../../tools/layout-budget/b-rule.mjs';
const dir = process.argv[2];
const ARMS = ['webgl', 'canvas'];
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const get = (o, k) => k.split('.').reduce((v, x) => v?.[x], o);
const stops = [];
const read = (mode, batches) => {
  const at = join(dir, mode, 'session-1');
  const run = json(join(at, 'run.json'));
  const bad = (m) => stops.push(`S1 ${mode}: ${m}`);
  if (run.state !== 'diagnostic') bad(`state ${run.state}`);
  const plan = get(run, 'manifest.plan') ?? {};
  if (plan.overheadMode !== mode) bad(`mode ${plan.overheadMode}`);
  if (plan.overheadBatches !== batches || plan.overheadPairs !== 10) bad(`plan ${plan.overheadBatches} × ${plan.overheadPairs}`);
  if (JSON.stringify(get(run, 'manifest.arms')) !== JSON.stringify(ARMS)) bad('arms');
  for (const p of run.preflights ?? []) if (p.cls !== 'bound' && p.cls !== 'host') bad(`preflight ${p.slot} ${p.cls}`);
  const record = json(join(at, 'record.json'));
  if (record.outcome?.controlFailed !== false || record.outcome?.complete !== true) bad(`outcome ${JSON.stringify(record.outcome)}`);
  for (const c of record.claims ?? []) if (c.control === true && c.verdict !== 'fail') bad(`${c.name} ${c.verdict}`);
  const want = overheadSlots(ARMS, batches).map((s) => s.id);
  const rows = (run.slots ?? []).filter((s) => s.slot.startsWith('overhead:'));
  const bound = [];
  for (const slot of want) {
    const hit = rows.filter((r) => r.slot === slot && r.cls === 'bound');
    if (hit.length !== 1) { bad(`${slot} bound ${hit.length} times`); continue; }
    const payload = json(join(at, hit[0].sealed));
    const c = payload.values?.[0]?.cadence;
    if (payload.slot !== slot || payload.values?.length !== 1) bad(`${slot} payload`);
    if (c?.traced?.length !== 5 || c?.untraced?.length !== 5 || ![...c.traced, ...c.untraced].every(Number.isFinite)) bad(`${slot} cadence`);
    bound.push({ slot, values: payload.values });
  }
  if (rows.some((r) => !want.includes(r.slot))) bad('a slot outside the roster');
  const pooled = bound.length === want.length ? overheadPooled(bound, ARMS, { batches, pairs: 10 }) : {};
  const arms = Object.fromEntries(ARMS.map((a) => {
    const mine = bound.filter((b) => b.slot.split(':')[1] === a).map((b) => b.values[0]);
    const units = mine.map((v) => v.selection);
    const all = { traced: units.flatMap((u) => u.traced), untraced: units.flatMap((u) => u.untraced) };
    const d = all.traced.map((t, i) => t - all.untraced[i]);
    const mean = (xs) => xs.reduce((x, y) => x + y, 0) / xs.length;
    if (pooled[a]?.state === 'unread' || pooled[a] === undefined) bad(`${a} roster ${pooled[a]?.reason}`);
    return [a, { read: overheadVeto(all), units, all, tFirst: mean(d.filter((_, i) => i % 2 === 0)), uFirst: mean(d.filter((_, i) => i % 2 === 1)),
      batches: units.map((u) => overheadVeto(u).median), cadence: mean(mine.flatMap((v) => v.cadence.traced.map((t, i) => t - v.cadence.untraced[i]))) }];
  }));
  return { manifest: run.manifest, head: record.lock?.head, dirty: record.lock?.dirty, digests: record.lock?.digests, voids: rows.filter((r) => r.cls !== 'bound').map((r) => [r.slot, r.attempt, r.cls, r.reason]), arms };
};
const s = { real: read('real', 10), sham: read('sham', 10), plant: read('plant', 2) };
for (const k of ['platform', 'harness', 'chunks', 'browser', 'gpuRenderer', 'network', 'referenceMode', 'referenceId'])
  for (const m of ['real', 'plant'])
    if (JSON.stringify(get(s[m].manifest, k)) !== JSON.stringify(get(s.sham.manifest, k))) stops.push(`S1 ${m} differs from the sham in ${k}`);
for (const m of Object.keys(s)) if (s[m].head !== '7c77d4c14477a372ca59540bd4f5e1e95a00da10' || s[m].dirty !== false) stops.push(`S1 ${m} head ${s[m].head} dirty ${s[m].dirty}`);
const w = (m) => s[m].arms.webgl;
if (stops.length === 0) {
  if (w('real').read.state !== 'ok') stops.push(`S2 real reads ${w('real').read.state}`);
  if (w('sham').read.state !== 'ok') stops.push(`S2 sham reads ${w('sham').read.state}`);
  if (w('plant').read.state !== 'exceeded') stops.push(`S2 plant reads ${w('plant').read.state}`);
}
const out = { sessions: Object.fromEntries(Object.entries(s).map(([m, v]) => [m, { voids: v.voids, ...Object.fromEntries(ARMS.map((a) => { const { units, all, ...rest } = v.arms[a]; return [a, rest]; })) }])) };
if (!stops.some((x) => x.startsWith('S1'))) {
  const flips = Math.round(signFlipP(w('sham').units) * 1024);
  if (flips <= 51) stops.push(`S3 sign flips ${flips} of 1024`);
  const pairs = w('sham').units.flatMap((u) => u.traced.map((t, i) => ({ traced: [t], untraced: [u.untraced[i]] })));
  const model = (units, draws, m) => {
    const rand = generator(20261225 + 1000 * m);
    const n = { off: 0, plus: 0, minus: 0, unread: 0 };
    for (let r = 0; r < 20000; r++) {
      const T = [], U = [];
      for (let k = 0; k < draws; k++) {
        const u = units[Math.floor(rand() * units.length)];
        const swap = rand() < 0.5;
        T.push(...(swap ? u.untraced : u.traced)); U.push(...(swap ? u.traced : u.untraced));
      }
      const a = overheadVeto({ traced: T, untraced: U }).state;
      const p = overheadVeto({ traced: T.map((x) => x + 2.5), untraced: U }).state;
      const q = overheadVeto({ traced: T.map((x) => x - 2.5), untraced: U }).state;
      n.off += a !== 'ok'; n.plus += p === 'exceeded'; n.minus += q === 'mirrored'; n.unread += [a, p, q].includes('unread');
    }
    if (n.off > 1000 || n.plus < 19000 || n.minus < 19000 || n.unread > 0) stops.push(`S3 model ${m}: ${JSON.stringify(n)}`);
    return n;
  };
  out.S3 = { flips, m0: model(pairs, 100, 0), m1: model(w('sham').units, 10, 1) };
  const raw = w('plant').units.flatMap((u) => u.traced.map((t, i) => [t, u.untraced[i]]));
  const rand = generator(20263225);
  let hit = 0, unread = 0;
  for (let r = 0; r < 20000; r++) {
    const T = [], U = [];
    for (let k = 0; k < 100; k++) { const [t, u] = raw[Math.floor(rand() * raw.length)]; T.push(t); U.push(u); }
    const st = overheadVeto({ traced: T, untraced: U }).state;
    hit += st === 'exceeded'; unread += st === 'unread';
  }
  if (hit < 19000 || unread > 0) stops.push(`S4 plant ${hit} of 20000`);
  out.S4 = { hit, unread };
}
console.log(JSON.stringify({ stops, go: stops.length === 0, ...out }, null, 1));
process.exit(stops.length === 0 ? 0 : 2);
