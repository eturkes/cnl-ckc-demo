import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CANDIDATES,
  chooseB,
  nullRates,
  plantRate,
  profileFault,
  readOverhead,
  seedOf,
  signFlipP,
} from '../tools/layout-budget/b-rule.mjs';

/** A batch whose paired differences T − U are `d` (U = 16 ms throughout). */
const batch = (d: number[]) => ({ traced: d.map((x) => 16 + x), untraced: d.map(() => 16) });
/** A scripted generator: each call returns the next value. */
const script = (values: number[]) => {
  let i = 0;
  return () => {
    const v = values[i++];
    if (v === undefined) throw new Error('script exhausted');
    return v;
  };
};

describe('c2r T8b B rule', () => {
  it('B1 the sign-flip p is exact over every sign vector of the batch sign sums', () => {
    expect(signFlipP([batch([1, 1, 1, -1, 0])])).toBe(1);
    expect(signFlipP([batch([1, 1, 1, 1, 1]), batch([2, 2, 2, 2, 2])])).toBe(0.5);
    expect(signFlipP([batch([1, 1]), batch([1, 1]), batch([1, 1])])).toBe(0.25);
    // ties count 0: s = [0, 2] → sums ±2 → p = 1
    expect(signFlipP([batch([0, 0]), batch([3, 3])])).toBe(1);
  });

  it('B2 the seed is 20261217 + 1000 m + 100 a + B', () => {
    expect(seedOf(0, 0, 3)).toBe(20261220);
    expect(seedOf(1, 2, 60)).toBe(20261217 + 1000 + 200 + 60);
    expect(seedOf(2, 1, 10)).toBe(20261217 + 2000 + 100 + 10);
  });

  it('B3 each unit draws its index, then its swap, and a swap turns T and U throughout the unit', () => {
    const units = [batch([5, 5]), batch([-1, -1])];
    // one replicate, 2 units: unit 0 swapped (D −5 −5), unit 1 kept (D −1 −1) → median −5: ok; +2.5 → −2.5: ok
    const a = nullRates(units, 2, script([0.1, 0.2, 0.9, 0.7]), 1);
    expect(a).toEqual({ p: 0, q: 0 });
    // unit 0 kept twice: D 5 5 5 5 → exceeded both ways
    const b = nullRates(units, 2, script([0.1, 0.6, 0.4, 0.9]), 1);
    expect(b).toEqual({ p: 1, q: 1 });
  });

  it('B4 q adds 2.5 ms to T after orientation, graded by overheadState on the same draw', () => {
    const zero = [batch([0, 0, 0, 0, 0, 0, 0, 0, 0, 0])];
    const r = nullRates(
      zero,
      3,
      script(Array.from({ length: 6 }, (_, i) => (i % 2 ? 0.3 : 0.0))),
      1,
    );
    expect(r).toEqual({ p: 0, q: 1 });
  });

  it('B5 the plant model draws one index per pair, no swap, no shift', () => {
    const plant = [0, 1, 2, 3].map(() => ({ traced: [19], untraced: [16] }));
    expect(plantRate(plant, 4, script([0.1, 0.4, 0.6, 0.9]), 1)).toBe(1);
    const flat = [{ traced: [16], untraced: [16] }];
    expect(plantRate(flat, 2, script([0.5, 0.5]), 1)).toBe(0);
  });

  it('B6 B = the first candidate whose summed worse-model rate is <= .05, then every power >= .95', () => {
    const row = (B: number, p: number, q = 1, r = 1) => ({
      B,
      arms: [0, 1, 2].map(() => ({ p0: p, p1: p / 2, q0: q, q1: q, r })),
    });
    expect(CANDIDATES).toEqual([3, 5, 10, 15, 20, 30, 40, 50, 60]);
    expect(chooseB([row(3, 0.2), row(5, 0.016), row(10, 0.001)])).toEqual({ B: 5, reason: null });
    expect(chooseB([row(3, 0.2), row(5, 0.017)])).toEqual({
      B: null,
      reason: 'no candidate B holds the summed false stop at or under 0.05',
    });
    expect(chooseB([row(3, 0.2), row(5, 0.01, 0.94)])).toEqual({
      B: null,
      reason:
        'B 5 power under 0.95: gl2 q0 0.94, gl2 q1 0.94, sigma q0 0.94, sigma q1 0.94, gl2sheet q0 0.94, gl2sheet q1 0.94',
    });
  });

  it('B7 an input session is read only when valid, complete and of the declared mode', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b-rule-'));
    const write = (
      mode: string,
      over: Record<string, unknown> = {},
      slots?: unknown[],
      top: Record<string, unknown> = {},
      claims: unknown[] = [{ name: 'control clock 375', control: true, verdict: 'fail' }],
      d: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    ) => {
      const s = join(dir, mode, 'session-1');
      mkdirSync(join(s, 'sealed'), { recursive: true });
      const planned = ['overhead:gl2:1', 'overhead:sigma:1', 'overhead:gl2sheet:1'];
      for (const slot of planned)
        writeFileSync(
          join(s, 'sealed', `${slot.replaceAll(':', '-')}.json`),
          JSON.stringify({ slot, attempt: 1, order: null, values: [{ selection: batch(d) }] }),
        );
      const run = {
        state: 'diagnostic',
        manifest: {
          arms: ['gl2', 'sigma', 'gl2sheet'],
          platform: 'darwin',
          harness: 'h',
          chunks: { gl2: [] },
          browser: 'b',
          gpuRenderer: 'g',
          network: 'n',
          referenceMode: { ac: true },
          plan: {
            slots: ['lock', ...planned],
            overheadPairs: 10,
            overheadBatches: 1,
            overheadMode: mode,
          },
          ...over,
        },
        preflights: [{ slot: 'clock', cls: 'bound' }],
        slots: slots ?? [
          { slot: 'lock', cls: 'bound', sealed: null },
          ...planned.map((slot) => ({
            slot,
            cls: 'bound',
            sealed: `sealed/${slot.replaceAll(':', '-')}.json`,
          })),
        ],
        ...top,
      };
      writeFileSync(join(s, 'run.json'), JSON.stringify(run));
      writeFileSync(join(s, 'record.json'), JSON.stringify({ claims }));
      return join(dir, mode);
    };
    const ok = readOverhead(write('sham'), 'sham', 1);
    expect(ok.arms.gl2?.length).toBe(1);
    expect(ok.arms.sigma?.[0]?.traced.length).toBe(10);
    expect(() => readOverhead(write('plant'), 'sham', 1)).toThrow(/mode plant, not sham/u);
    expect(() => readOverhead(write('sham'), 'sham', 2)).toThrow(/batches 1, not 2/u);
    expect(() =>
      readOverhead(write('sham', {}, [{ slot: 'lock', cls: 'bound', sealed: null }]), 'sham', 1),
    ).toThrow(/overhead:gl2:1 never bound/u);
    expect(() =>
      readOverhead(write('sham', {}, undefined, { state: 'completed' }), 'sham', 1),
    ).toThrow(/state completed, not diagnostic/u);
    expect(() =>
      readOverhead(
        write('sham', {}, undefined, {}, [
          { name: 'control clock 375', control: true, verdict: 'pass' },
        ]),
        'sham',
        1,
      ),
    ).toThrow(/control clock 375 did not fire/u);
    expect(() =>
      readOverhead(
        write('sham', {}, undefined, {}, undefined, [1, 2, 3, 4, 5, 6, 7, 8, 9, Number.NaN]),
        'sham',
        1,
      ),
    ).toThrow(/overhead:gl2:1 holds no 10 finite pairs/u);
  });

  it('B9 a structural preflight voided by its host check stays valid input; any other unbound class refuses', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b-rule-pre-'));
    const make = (cls: string) => {
      const s = join(dir, cls, 'session-1');
      mkdirSync(join(s, 'sealed'), { recursive: true });
      const planned = ['overhead:gl2:1', 'overhead:sigma:1', 'overhead:gl2sheet:1'];
      for (const slot of planned)
        writeFileSync(
          join(s, 'sealed', `${slot.replaceAll(':', '-')}.json`),
          JSON.stringify({ slot, values: [{ selection: batch([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) }] }),
        );
      writeFileSync(
        join(s, 'run.json'),
        JSON.stringify({
          state: 'diagnostic',
          manifest: {
            arms: ['gl2', 'sigma', 'gl2sheet'],
            plan: { slots: planned, overheadPairs: 10, overheadBatches: 1, overheadMode: 'plant' },
          },
          preflights: [
            { slot: 'clock', attempt: 1, cls, reason: cls === 'host' ? 'idle' : 'control' },
            { slot: 'layers', attempt: 1, cls: 'bound', reason: null },
          ],
          slots: planned.map((slot) => ({
            slot,
            cls: 'bound',
            sealed: `sealed/${slot.replaceAll(':', '-')}.json`,
          })),
        }),
      );
      writeFileSync(
        join(s, 'record.json'),
        JSON.stringify({ claims: [{ name: 'control clock 375', control: true, verdict: 'fail' }] }),
      );
      return join(dir, cls);
    };
    expect(readOverhead(make('host'), 'plant', 1).arms.gl2?.length).toBe(1);
    expect(() => readOverhead(make('terminal'), 'plant', 1)).toThrow(/preflight clock terminal/u);
  });

  it('B8 the plant matches the sham on arms, platform, build, browser, GPU, asset, pair count and reference mode', () => {
    const m = {
      arms: ['gl2', 'sigma', 'gl2sheet'],
      platform: 'darwin',
      harness: 'h',
      chunks: { gl2: [{ file: 'a', sha256: 'x' }] },
      browser: 'b',
      gpuRenderer: 'g',
      network: 'n',
      referenceMode: { ac: true, lowPowerMode: '0' },
      plan: { overheadPairs: 10, overheadBatches: 10, overheadMode: 'sham' },
    };
    const plant = { ...m, plan: { overheadPairs: 10, overheadBatches: 2, overheadMode: 'plant' } };
    expect(profileFault(m, plant)).toBeNull();
    expect(profileFault(m, { ...plant, harness: 'h2' })).toBe(
      'plant differs from the sham in harness',
    );
    expect(profileFault(m, { ...plant, chunks: { gl2: [{ file: 'a', sha256: 'y' }] } })).toBe(
      'plant differs from the sham in chunks',
    );
    expect(profileFault(m, { ...plant, plan: { ...plant.plan, overheadPairs: 2 } })).toBe(
      'plant differs from the sham in plan.overheadPairs',
    );
  });
});
