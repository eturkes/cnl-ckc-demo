import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const image = new Uint8Array(readFileSync(new URL('../../kb/generated/kb.pvm', import.meta.url)));
export const { contract } = JSON.parse(readFileSync(new URL('../../kb/generated/kb-manifest.json', import.meta.url), 'utf8'));
export const catalog = JSON.parse(readFileSync(new URL('../../kb/generated/question-catalog.json', import.meta.url), 'utf8')).entries;
export const budget = { stackBytes: 16777216, depth: 256, inferences: 1000000, wallClockMs: 30000, answerCap: 1000 };
export const proofBudget = { ...budget, inferences: 300000, wallClockMs: 3000, answerCap: 1 };
export const loadImage = async (bytes) => {
  const factory = require('swipl-wasm/dist/loadImageDefault.js');
  const load = typeof factory === 'function' ? factory : factory.default;
  const diagnostics = [];
  const engine = await load(bytes)({ print: () => {}, printErr: line => diagnostics.push(line) });
  return engine;
};
export function once(engine, goal) {
  const q = engine.prolog.query(goal);
  const r = q.once();
  q.close?.();
  if (!r || r.error || r.success === false) throw new Error(JSON.stringify({ goal, result: r }));
  return r;
}
export const compact = result => ({ kind: result.kind, ...(result.error ? { error: result.error } : {}), ...(result.limit ? { limit: result.limit } : {}), ...(result.solutions ? { count: result.solutions.length, display: result.solutions.slice(0, 5).map(s => s.display) } : {}) });
