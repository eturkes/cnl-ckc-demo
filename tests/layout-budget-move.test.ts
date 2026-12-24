// b3s (`.agent/contracts/b3s.md`): the move's clock, record and two ends as B3 and B4 read them (S1, S2, S4–S7), and
// the gold a moving frame's pixels are held to (S3). Every expected number is worked out here by hand or by an
// independent formula, never through the reader under test.
import { fileURLToPath } from 'node:url';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  changedInk,
  INK,
  labelMask,
  mixed,
  moveGold,
  seenMoving,
} from '../tools/layout-budget/move-gold.mjs';
import {
  CLOCK,
  displacementOf,
  eased,
  heldFrames,
  inFrame,
  motionFaults,
  moveEnds,
  MoveError,
  MOVER_CLOCKS,
  MOVER_LIES,
  placesOf,
  progressAt,
  staleFrames,
  travellers,
} from '../tools/layout-budget/move.mjs';
import type { Clock, MotionRecord, Show } from '../tools/layout-budget/move.mjs';
import { syntheticScene } from '../tools/layout-budget/fidelity.mjs';
import { expectScene, loadAssets, viewModel } from '../tools/layout-budget/k3-scene.mjs';
import { holds } from './support/property';

const GEN = 8;
/** An honest focus generation: shown at `before`, its clock read at `read`, one frame at each rAF time. */
const generation = (
  times: readonly number[],
  { gen = GEN, before = 1000, read = 1000.4, after = 1001, seq = 10, clock = CLOCK } = {},
): { show: Show; records: MotionRecord[] } => ({
  show: { gen, kind: 'focus', before, after },
  records: times.map((time, i) => {
    const p = Math.min(clock.cap, Math.max(0, (time - read - clock.hold) / clock.span));
    return {
      seq: seq + i,
      gen,
      time,
      motion: { generation: gen, serial: i + 1, p, finished: p === 1, route: 'gl' },
    };
  }),
});
const TIMES = [995, 1012, 1028, 1160, 1290, 1301];
/** S4 over one subject in plain sight: a frame shows its motion once it stands 1 device px off its start. */
const movedBy = (displacement: number) => (p: number) => (1 - (1 - p) ** 3) * displacement >= 1;
const faultsOf = (
  records: readonly MotionRecord[],
  shows: readonly Show[],
  rest: { clock?: Clock; instant?: boolean; seqs?: number[] } = {},
) => motionFaults({ records, seqs: records.map((r) => r.seq), shows, ...rest });
/** One record's motion changed. */
const changed = (records: readonly MotionRecord[], i: number, motion: Record<string, unknown>) =>
  records.map((r, k) =>
    k === i ? { ...r, motion: { ...r.motion, ...motion } as MotionRecord['motion'] } : r,
  );

describe("S2 the move's clock", () => {
  it('holds 0 at the show, 1 at 300 ms, and eases out by the cube', () => {
    expect([900, 1000, 1075, 1150, 1300, 1900].map((t) => progressAt(t, 1000))).toEqual([
      0, 0, 0.25, 0.5, 1, 1,
    ]);
    expect([0, 0.25, 0.5, 1].map(eased)).toEqual([0, 0.578125, 0.875, 1]);
  });

  it('S9 each planted clock is the one its row names: 300 ms at 0, a 1,500 ms move, a stop at 0.999', () => {
    const at = (clock: Clock, ms: number) => progressAt(1000 + ms, 1000, clock);
    expect([299, 300, 450, 600].map((ms) => at(MOVER_CLOCKS.frozen, ms))).toEqual([0, 0, 0.5, 1]);
    expect([0, 300, 750, 1499, 1500].map((ms) => at(MOVER_CLOCKS.long, ms))).toEqual([
      0,
      0.2,
      0.5,
      1499 / 1500,
      1,
    ]);
    expect([150, 299.7, 300, 5000].map((ms) => at(MOVER_CLOCKS.unfinished, ms))).toEqual([
      0.5, 0.999, 0.999, 0.999,
    ]);
    expect(MOVER_LIES.stale).toEqual({ hold: 0, span: 300, cap: 1 });
    expect(MOVER_LIES.early).toEqual({ hold: 0, span: 150, cap: 1 });
  });
});

describe('S1 the motion record', () => {
  it('an honest record reads clean at any frame times, reads and joined generation', () => {
    holds(
      fc.property(
        fc.array(fc.double({ min: 0.1, max: 90, noNaN: true }), { minLength: 1, maxLength: 40 }),
        fc.double({ min: 0, max: 40, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.nat(5),
        (gaps, spent, share, joined) => {
          const before = 5000;
          let t = before - 20;
          const times = gaps.map((g) => (t += g));
          const focus = generation(times, {
            before,
            read: before + spent * share,
            after: before + spent,
          });
          // A still frame of the full view shown before the trial, joined at its own serial.
          const full: MotionRecord = {
            seq: 3,
            gen: GEN - 1,
            time: before - 200,
            motion: { generation: GEN - 1, serial: 1 + joined, p: 1, finished: true, route: 'gl' },
          };
          expect(faultsOf([full, ...focus.records], [focus.show])).toEqual([]);
        },
      ),
    );
  });

  it("an unfinished move's frames at its cap read clean though their progress rounds just under it", () => {
    // Production's own arithmetic over a clock held at start + 0.999 × 300 ms: 0.999 back, give or take a rounding.
    const start = 2643.7;
    const p = (start + 0.999 * 300 - start) / 300;
    expect(p).toBeLessThan(0.999);
    expect(p).toBeGreaterThan(0.999 - 1e-9);
    const { show, records } = generation([2800, 2950, 2966, 2983], {
      before: 2643.6,
      read: start,
      after: 2643.9,
      clock: MOVER_CLOCKS.unfinished,
    });
    const rounded = records.map((r) =>
      r.motion?.p === 0.999 ? { ...r, motion: { ...r.motion, p } } : r,
    );
    expect(rounded.filter((r) => r.motion?.p === p)).toHaveLength(3);
    expect(faultsOf(rounded, [show], { clock: MOVER_CLOCKS.unfinished })).toEqual([]);
    // A frame a step under the cap still answers to the clock.
    const early = changed(rounded, 2, { p: 0.99 });
    expect(faultsOf(early, [show], { clock: MOVER_CLOCKS.unfinished })).toContain(
      'clock (draw 12)',
    );
  });

  it('one start stands behind every frame: a zero bounds it from below, the end from above, and no rounding excuses a late end', () => {
    /** Frames at `times` reading `ps` after a show timed exactly. */
    const read = (window: [number, number], times: number[], ps: number[]) => {
      const { show, records } = generation(times, {
        before: window[0],
        read: window[0],
        after: window[1],
      });
      return faultsOf(
        records.map((r, i) => ({
          ...r,
          motion: { ...r.motion, p: ps[i] ?? 0, finished: ps[i] === 1 } as MotionRecord['motion'],
        })),
        [show],
      );
    };
    // The end is due at 300 ms: a frame at 400 holding 0.9999995 puts it off to the next.
    expect(read([0, 0], [100, 400, 500], [1 / 3, 1, 1])).toEqual([]);
    expect(read([0, 0], [100, 400, 500], [1 / 3, 0.9999995, 1])).toEqual(['clock (draw 11)']);
    // A third at 214.2 starts the clock at 114.2, inside the call; its end is due at 414.2, never at 404.4.
    expect(read([103.4, 114.2], [214.2, 414.2], [1 / 3, 1])).toEqual([]);
    expect(read([103.4, 114.2], [214.2, 404.4], [1 / 3, 1])).toEqual(['clock (draw 11)']);
    // A frame still at 0 at 110 leaves no start before it.
    expect(read([100, 120], [110, 130], [0, 1 / 15])).toEqual([]);
    expect(read([100, 120], [110, 130], [0, 1 / 12])).toEqual(['clock (draw 11)']);
    expect(read([100, 120], [121], [0])).toEqual(['clock (draw 10)']);
  });

  const { show, records } = generation(TIMES);
  it.each<[string, readonly MotionRecord[], string, number[]?]>([
    ['a draw with no record', records.slice(1), 'missing (draw 10)', [10, 11, 12, 13, 14, 15]],
    [
      'a draw whose adapter kept none',
      records.map((r, i) => (i === 2 ? { ...r, motion: null } : r)),
      'missing (draw 12)',
    ],
    [
      'two records of one draw',
      [...records, records[1] as MotionRecord],
      'duplicate (draw 11)',
      [10, 11, 12, 13, 14, 15],
    ],
    [
      'a frame of the view before',
      changed(records, 2, { generation: GEN - 1 }),
      'mixed generations (draw 12)',
    ],
    ['a replayed frame count', changed(records, 3, { serial: 3 }), 'stale (draw 13)'],
    ['a skipped frame count', changed(records, 5, { serial: 7 }), 'stale (draw 15)'],
    ['a first frame that is not its first', changed(records, 0, { serial: 2 }), 'stale (draw 10)'],
    ['a step back', changed(records, 3, { p: 0.01 }), 'non-monotone (draw 13)'],
    [
      'an end called finished at 0.999',
      changed(records, 5, { p: 0.999, finished: true }),
      'misread end (draw 15)',
    ],
    [
      'an end never called finished',
      changed(records, 5, { finished: false }),
      'misread end (draw 15)',
    ],
    [
      'a progress past 1',
      changed(records, 5, { p: 1.01, finished: true }),
      'misread end (draw 15)',
    ],
    [
      'a progress past 1 it calls unfinished',
      changed(records, 5, { p: 1.1, finished: false }),
      'misread end (draw 15)',
    ],
    ['a progress no number', changed(records, 1, { p: NaN }), 'misread end (draw 11)'],
  ])('refuses %s', (_, planted, fault, seqs) => {
    expect(
      motionFaults({
        records: planted,
        seqs: seqs ?? planted.map((r) => r.seq),
        shows: [show],
      }),
    ).toContain(fault);
  });

  it('refuses a clock of its own: an accelerated one, one started outside the call, one restarted on a frame', () => {
    const early = generation(TIMES, { clock: MOVER_LIES.early });
    expect(faultsOf(early.records, [early.show])).toEqual([
      'clock (draw 11)',
      'clock (draw 12)',
      'clock (draw 13)',
      'clock (draw 14)',
    ]);
    // Started 2 ms after the call returned: every moving frame reads low.
    const late = generation(TIMES, { read: 1003 });
    expect(faultsOf(late.records, [late.show])).toContain('clock (draw 12)');
    const ahead = generation(TIMES, { read: 998 });
    expect(faultsOf(ahead.records, [ahead.show])).toContain('clock (draw 12)');
    // A start inside the call, but not the one its other frames imply.
    const restarted = changed(records, 3, { p: (1160 - 1000.9) / 300 });
    expect(faultsOf(restarted, [show])).toEqual(['clock (draw 13)']);
    // The planted clock read against its own declaration is honest.
    const long = generation(TIMES, { clock: MOVER_CLOCKS.long });
    expect(faultsOf(long.records, [long.show], { clock: MOVER_CLOCKS.long })).toEqual([]);
    expect(faultsOf(long.records, [long.show])).not.toEqual([]);
  });

  it("a declared hold is part of the clock, a cap's rounding is not a step under it, and a start reads to 1e-6 ms", () => {
    // Held at 0 for 300 ms, then half way at 450: the start those frames share is the show's.
    const frozen = generation([1100, 1290, 1450, 1600], { read: 1000, clock: MOVER_CLOCKS.frozen });
    expect(frozen.records.map((r) => r.motion?.p)).toEqual([0, 0, 0.5, 1]);
    expect(faultsOf(frozen.records, [frozen.show], { clock: MOVER_CLOCKS.frozen })).toEqual([]);
    const at = (p: number, time: number, clock: Clock): string[] =>
      motionFaults({
        records: [
          {
            seq: 10,
            gen: GEN,
            time,
            motion: { generation: GEN, serial: 1, p, finished: false, route: 'gl' },
          },
        ],
        seqs: [10],
        shows: [{ gen: GEN, kind: 'focus', before: 0, after: 0 }],
        clock,
      });
    // At 400 ms the cap has held for 100 ms: 1e-6 under it is 3e-4 ms of the clock, 300 times the slack.
    expect(at(0.999, 400, MOVER_CLOCKS.unfinished)).toEqual([]);
    expect(at(0.999 - 1e-6, 400, MOVER_CLOCKS.unfinished)).toEqual(['clock (draw 10)']);
    expect(at(0, 1e-6, CLOCK)).toEqual([]);
    expect(at(0, 2e-6, CLOCK)).toEqual(['clock (draw 10)']);
  });

  it('reads the draws in their own order, and names every defect of one record', () => {
    const shuffled = [15, 10, 13, 11, 14, 12];
    expect(
      motionFaults({ records: [...records].reverse(), seqs: shuffled, shows: [show] }),
    ).toEqual([]);
    expect(faultsOf(changed(records, 0, { p: -0.1 }), [show])).toEqual([
      'misread end (draw 10)',
      'clock (draw 10)',
    ]);
    // An arm without a move still owes a record per draw.
    expect(motionFaults({ records: [], seqs: [4], shows: [], instant: true })).toEqual([
      'missing (draw 4)',
    ]);
  });

  it('a full view cuts: a frame of it short of its end is refused; an arm without a move keeps no record', () => {
    const still = (p: number): MotionRecord[] => [
      {
        seq: 4,
        gen: 7,
        time: 900,
        motion: { generation: 7, serial: 1, p, finished: p === 1, route: '2d' },
      },
    ];
    expect(faultsOf(still(1), [])).toEqual([]);
    expect(faultsOf(still(0.5), [])).toEqual(['clock (draw 4)']);
    expect(faultsOf(still(0.5), [{ gen: 7, kind: 'full', before: 800, after: 801 }])).toEqual([
      'clock (draw 4)',
    ]);
    const bare: MotionRecord[] = [{ seq: 4, gen: 7, time: 900, motion: null }];
    expect(faultsOf(bare, [], { instant: true })).toEqual([]);
    expect(faultsOf(bare, [])).toEqual(['missing (draw 4)']);
  });
});

describe('S4 S5 S7 the two ends of a trial', () => {
  const { show, records } = generation(TIMES);
  // The trial on the trace clock (µs): released at 990 ms, each frame presented 20 ms after its callback.
  const OFFSET = 7_000_000;
  const us = (page: number) => OFFSET + page * 1000;
  const full = {
    record: {
      seq: 5,
      gen: GEN - 1,
      time: 900,
      motion: { generation: GEN - 1, serial: 4, p: 1, finished: true, route: 'gl' },
    } satisfies MotionRecord,
    draw: { seq: 5, gen: GEN - 1, mark: us(901), beginFrame: 1, presented: us(920) },
  };
  const drawOf = (r: MotionRecord, lag = 20) => ({
    seq: r.seq,
    gen: r.gen,
    mark: us(r.time + 1),
    beginFrame: r.seq,
    presented: us(r.time + lag),
  });
  const trial = (over: Partial<Parameters<typeof moveEnds>[0]> = {}) => ({
    draws: [full.draw, ...records.map((r) => drawOf(r))],
    records: [full.record, ...records],
    shows: [show],
    gen: GEN,
    start: us(990),
    end: us(1321 + 500),
    moved: movedBy(181),
    expected: { shows: [GEN], inputs: 2 },
    inputs: 2,
    ...over,
  });
  const refuses = (over: Partial<Parameters<typeof moveEnds>[0]>, text: string) => {
    expect(() => moveEnds(trial(over))).toThrow(MoveError);
    expect(() => moveEnds(trial(over))).toThrow(text);
  };

  it('ends at the first moved presentation and the first finished one, the untouched first frame apart', () => {
    // 995 draws p = 0; 1012 draws p = 0.0387 (e = 0.1115, 20 device px); 1301 draws the end.
    expect(moveEnds(trial())).toEqual({
      onset: us(1032),
      finish: us(1321),
      missing: null,
      first: us(1015),
      still: 0,
      anchored: null,
    });
    // S6's fixed anchor, read beside it; a first focus frame already on its way says so.
    expect(moveEnds(trial({ anchored: movedBy(2) }))).toMatchObject({
      onset: us(1032),
      anchored: us(1180),
    });
    expect(moveEnds(trial({ start: us(1015) })).still).toBeCloseTo((1012 - 1000.4) / 300, 12);
  });

  it('the onset needs 1 device px: a subject whose travel stays below it at a frame waits for the next', () => {
    const e = eased((1012 - 1000.4) / 300);
    expect(moveEnds(trial({ moved: movedBy(1.0001 / e) })).onset).toBe(us(1032));
    expect(moveEnds(trial({ moved: movedBy(0.9999 / e) })).onset).toBe(us(1048));
    // Only the end carries it a whole pixel.
    expect(moveEnds(trial({ moved: movedBy(1) })).onset).toBe(us(1321));
    refuses({ moved: movedBy(0.99) }, 'content: no motion onset');
    // S6: no member can stand for the set — its first end stays unread, its finished one is not lent to it.
    expect(moveEnds(trial({ moved: null }))).toMatchObject({
      onset: null,
      finish: us(1321),
    });
  });

  it('a frame that never showed, or showed before the start, ends nothing', () => {
    const hidden = (seq: number) =>
      trial().draws.map((d) => (d.seq === seq ? { ...d, presented: null } : d));
    expect(moveEnds(trial({ draws: hidden(11) })).onset).toBe(us(1048));
    expect(moveEnds(trial({ start: us(1040) })).onset).toBe(us(1048));
    expect(moveEnds(trial({ draws: hidden(15) }))).toEqual({
      onset: us(1032),
      finish: null,
      missing: 'content: end frame never presented',
      still: 0,
      anchored: null,
      first: us(1015),
    });
  });

  it('S9 a move that stops at 0.999 keeps its first end and names the frame it never drew', () => {
    const stuck = generation(TIMES, { clock: MOVER_CLOCKS.unfinished });
    expect(
      moveEnds(
        trial({
          clock: MOVER_CLOCKS.unfinished,
          records: [full.record, ...stuck.records],
          shows: [stuck.show],
        }),
      ),
    ).toEqual({
      onset: us(1032),
      finish: null,
      missing: 'content: end frame never drawn',
      still: 0,
      anchored: null,
      first: us(1015),
    });
  });

  it('S5 the capture runs 500 ms past the end, and a finished redraw in it takes nothing back', () => {
    refuses({ end: us(1321 + 499) }, 'trace: 499.0 ms captured after the end frame, not 500');
    const again: MotionRecord = {
      seq: 16,
      gen: GEN,
      time: 1500,
      motion: { generation: GEN, serial: 7, p: 1, finished: true, route: 'gl' },
    };
    const t = trial();
    expect(
      moveEnds({ ...t, records: [...t.records, again], draws: [...t.draws, drawOf(again)] }).finish,
    ).toBe(us(1321));
  });

  it('S7 refuses a generation never drawn, a show or a release the trial did not send, a fall-back and a lying record', () => {
    refuses({ gen: GEN + 1 }, `content: generation ${String(GEN + 1)} never drawn`);
    const next: Show = { gen: GEN + 1, kind: 'full', before: 1600, after: 1601 };
    refuses({ shows: [show, next] }, 'content: the trial showed generations 8, 9, not 8');
    refuses({ shows: [] }, 'content: the trial showed generations none, not 8');
    refuses({ inputs: 4 }, 'input: the trial saw 4 pointer events, not 2');
    const back = {
      record: { ...full.record, seq: 16, time: 1500, motion: { ...full.record.motion, serial: 5 } },
      draw: { ...full.draw, seq: 16, mark: us(1501), presented: us(1520) },
    };
    refuses(
      {
        records: [...trial().records, back.record],
        draws: [...trial().draws, back.draw],
      },
      'content: draw 16 shows generation 7',
    );
    refuses(
      { records: [full.record, ...changed(records, 2, { p: 1, finished: true })] },
      'motion: ',
    );
  });

  it('S9 an early paint: the planted full view is admitted by name, and the first end waits for the focus', () => {
    const painted: MotionRecord = {
      seq: 6,
      gen: GEN - 1,
      time: 995,
      motion: { generation: GEN - 1, serial: 1, p: 1, finished: true, route: 'gl' },
    };
    const shown: Show = { gen: GEN - 1, kind: 'full', before: 991, after: 992 };
    const over = {
      records: [painted, ...records],
      draws: [drawOf(painted), ...records.map((r) => drawOf(r))],
      shows: [shown, show],
    };
    expect(moveEnds(trial({ ...over, expected: { shows: [GEN - 1, GEN], inputs: 2 } })).onset).toBe(
      us(1032),
    );
    refuses(over, 'content: the trial showed generations 7, 8, not 8');
  });

  it('reads the draws in their own order, a calibration tick aside, and no frame at the start itself', () => {
    const t = trial();
    const tick = { seq: 2, gen: -1, mark: us(880), beginFrame: 0, presented: us(890) };
    expect(moveEnds({ ...t, draws: [...t.draws].reverse().concat(tick) })).toEqual(moveEnds(t));
    expect(moveEnds(trial({ start: us(1032) })).onset).toBe(us(1048));
    // Generation 0 is a view, no tick: its draw owes a record like any other.
    const zero = { seq: 4, gen: 0, mark: us(880), beginFrame: 0, presented: us(890) };
    refuses({ draws: [zero, ...t.draws] }, 'motion: missing (draw 4)');
  });

  it('S7 names what it refuses: a focus never presented, a later view, every fault it holds up to three', () => {
    const none = trial().draws.map((d) => (d.gen === GEN ? { ...d, presented: null } : d));
    refuses({ draws: none }, 'content: no motion onset');
    refuses({ draws: none, moved: null }, 'content: no motion onset');
    const later: MotionRecord = {
      seq: 16,
      gen: GEN + 1,
      time: 1500,
      motion: { generation: GEN + 1, serial: 1, p: 1, finished: true, route: 'gl' },
    };
    refuses(
      { records: [...trial().records, later], draws: [...trial().draws, drawOf(later)] },
      'content: draw 16 shows generation 9',
    );
    const message = (over: Partial<Parameters<typeof moveEnds>[0]>) => {
      try {
        moveEnds(trial(over));
      } catch (cause) {
        return cause instanceof Error ? [cause.name, cause.message] : [];
      }
      return [];
    };
    const stale = records.map((r) => ({
      ...r,
      motion: { ...r.motion, serial: 9 } as MotionRecord['motion'],
    }));
    expect(message({ records: [full.record, ...stale] })).toEqual([
      'MoveError',
      'motion: stale (draw 10); stale (draw 11); stale (draw 12)',
    ]);
    expect(message({ end: us(1321 + 499) })).toEqual([
      'MoveError',
      'trace: 499.0 ms captured after the end frame, not 500',
    ]);
    expect(message({ expected: { shows: [GEN - 1, GEN], inputs: 2 } })).toEqual([
      'MoveError',
      'content: the trial showed generations 8, not 7, 8',
    ]);
  });

  it('S11 an arm without a move ends both at its first focus frame', () => {
    const bare = trial().records.map((r) => ({ ...r, motion: null }));
    expect(moveEnds(trial({ records: bare, instant: true }))).toMatchObject({
      onset: us(1015),
      finish: us(1015),
      missing: null,
    });
    refuses({ records: bare }, 'motion: missing');
  });

  it('S3 the held frames: the still one before, the last unmoved, the first moved, the middle one, the end', () => {
    const all = [full.record, ...records];
    const held = heldFrames(all, GEN, movedBy(181));
    expect(
      Object.fromEntries(Object.entries(held).map(([role, r]) => [role, r?.seq ?? null])),
    ).toEqual({ prior: 5, before: 10, onset: 11, interior: 13, end: 15 });
    // The first focus frame already moved: the frame before it is the still one.
    expect(heldFrames([full.record, ...records.slice(1)], GEN, movedBy(181)).before?.seq).toBe(5);
    const jump = heldFrames([full.record, ...records.slice(5)], GEN, movedBy(181));
    expect([jump.onset?.seq, jump.interior, jump.end?.seq]).toEqual([15, null, 15]);
    const at = (...ps: number[]) =>
      heldFrames(
        ps.map((p, i) => ({
          seq: 20 + i,
          gen: GEN,
          time: 1000 + i,
          motion: { generation: GEN, serial: i + 1, p, finished: p === 1, route: 'gl' },
        })),
        GEN,
        movedBy(181),
      );
    const picked = (h: ReturnType<typeof heldFrames>) => [
      h.onset?.seq ?? null,
      h.interior?.seq ?? null,
      h.end?.seq ?? null,
    ];
    // The first moved frame is never its own middle, the end never one, and two as near read the earlier.
    expect(picked(at(0, 0.5, 0.9, 1))).toEqual([21, 22, 23]);
    expect(picked(at(0, 0.5, 1))).toEqual([21, null, 22]);
    expect(picked(at(0.2, 0.375, 0.625, 1))).toEqual([20, 21, 23]);
    expect(picked(at(0, 0, 0))).toEqual([null, null, null]);
    // A subject that travels one device px in all moves at its end.
    expect(heldFrames(all, GEN, movedBy(1)).onset?.seq).toBe(15);
    // A draw whose adapter kept no motion is refused by its record, never by a throw while its frame is picked.
    const lost = records.map((r, i) => (i === 1 ? { ...r, motion: null } : r));
    expect(() => heldFrames([full.record, ...lost], GEN, movedBy(181))).not.toThrow();
    expect(heldFrames([full.record], GEN, movedBy(181))).toEqual({
      prior: full.record,
      before: null,
      onset: null,
      interior: null,
      end: null,
    });
  });

  it("S9 the stale lie stands on the film's first moved frame at every pace, and on no still or finished one", () => {
    const progressesOf = (frames: readonly MotionRecord[]) => frames.map((r) => r.motion?.p ?? 1);
    // The Mac's record film: 60 Hz, its first moving frame 9.6 ms in, before its subject has gone a device px.
    const mac = generation([1010, 1026.7, 1043.3, 1060, 1200, 1310]).records;
    expect(progressesOf(mac)[0]).toBeCloseTo(0.032, 9);
    expect(heldFrames(mac, GEN, movedBy(8)).onset?.seq).toBe(11);
    expect(staleFrames(progressesOf(mac))).toEqual([true, true, true, true, true, false]);
    expect(staleFrames([1, 0, 0, 0.4, 1])).toEqual([false, false, false, true, false]);
    let late = 0;
    holds(
      fc.property(
        fc.double({ min: 0, max: 40, noNaN: true }),
        fc.array(fc.double({ min: 4, max: 90, noNaN: true }), { minLength: 1, maxLength: 80 }),
        fc.double({ min: 1.01, max: 400, noNaN: true }),
        (first, gaps, displacement) => {
          let t = 1000.4 + first;
          const { records: film } = generation([t, ...gaps.map((g) => (t += g))]);
          const ps = progressesOf(film);
          const { onset } = heldFrames(film, GEN, movedBy(displacement));
          const at = film.findIndex((r) => r === onset);
          const p = ps[at] ?? 1;
          if (p < 1 && ps.slice(0, at).some((q) => q > 0)) late++;
          const lied = staleFrames(ps);
          expect(lied[at] ?? false).toBe(p < 1);
          expect(lied.some((l, i) => l && (ps[i] === 0 || ps[i] === 1))).toBe(false);
        },
      ),
    );
    // Films whose first moved frame follows an earlier moving one were drawn.
    expect(late).toBeGreaterThan(0);
  });
});

describe('S6 the travellers', () => {
  const canvas = { width: 100, height: 80 };
  const frame = { zoom: 2, pan: { x: 10, y: -4 } };
  const places = (list: readonly [string, number, number][]) =>
    new Map(list.map(([id, x, y]) => [id, { x, y }]));

  it('places read the frame; a dot is in the canvas whole, an anchor concept by its larger radius', () => {
    expect(placesOf([{ id: 'a', x: 3, y: 5 }], frame).get('a')).toEqual({ x: 16, y: 6 });
    expect(inFrame('a', { x: 5, y: 75 }, canvas)).toBe(true);
    expect(inFrame('a', { x: 95, y: 5 }, canvas)).toBe(true);
    for (const at of [
      { x: 4.9, y: 40 },
      { x: 95.1, y: 40 },
      { x: 50, y: 4.9 },
      { x: 50, y: 75.1 },
    ])
      expect(inFrame('a', at, canvas)).toBe(false);
    expect(inFrame('acute-pain', { x: 8, y: 40 }, canvas)).toBe(false);
    expect(inFrame('acute-pain', { x: 9, y: 40 }, canvas)).toBe(true);
    expect(inFrame('a', undefined, canvas)).toBe(false);
  });

  it('is a dot in the canvas at both ends that travels a device px, the farthest first, ties by name', () => {
    const from = places([
      ['far', 10, 10],
      ['off', 3, 10],
      ['b', 10, 40],
      ['a', 20, 40],
      ['short', 40, 40],
    ]);
    const to = places([
      ['short', 40, 45],
      ['far', 99, 10],
      ['off', 90, 70],
      ['b', 10, 70],
      ['a', 20, 70],
    ]);
    expect(travellers(from, to, canvas, 2)).toEqual([
      { id: 'a', displacement: 60 },
      { id: 'b', displacement: 60 },
      { id: 'short', displacement: 10 },
    ]);
    expect(displacementOf('b', from, to, 3)).toBe(90);
    expect(displacementOf('gone', from, to, 3)).toBe(0);
    expect(displacementOf('b', from, places([]), 3)).toBe(0);
    expect(displacementOf('b', places([]), to, 3)).toBe(0);
    // Ties by name whatever order the set holds them in; exactly one device px still moves.
    const tie = (ids: string[]) =>
      travellers(
        places(ids.map((id) => [id, 20, 40])),
        places(ids.map((id) => [id, 20, 40.5])),
        canvas,
        2,
      ).map((t) => [t.id, t.displacement]);
    const sorted = [
      ['a', 1],
      ['b', 1],
      ['c', 1],
    ];
    expect(tie(['c', 'a', 'b'])).toEqual(sorted);
    expect(tie(['a', 'b', 'c'])).toEqual(sorted);
    expect(travellers(places([['a', 20, 40]]), places([['a', 20.4, 40]]), canvas, 2)).toEqual([]);
    expect(travellers(places([['a', 20, 40]]), places([['b', 60, 40]]), canvas, 2)).toEqual([]);
  });
});

describe('S3 the gold of a moving frame', () => {
  const paint = {
    edge: [100, 100, 100],
    ground: [240, 240, 240],
    fill: (id: string) => (id === 'c' ? [200, 0, 40] : [0, 80, 160]),
  };

  it('mixes each channel and rounds it', () => {
    expect(mixed([0, 100, 255], [255, 101, 0], 0.5)).toEqual([128, 101, 128]);
    expect(mixed([10, 20, 30], [1, 2, 3], 0)).toEqual([10, 20, 30]);
    expect(mixed([10, 20, 30], [1, 2, 3], 1)).toEqual([1, 2, 3]);
  });

  // a → b twice (a fan) and a → c, under a still fit at zoom 1; the focus view keeps a, b and the first a → b line.
  const synthetic = syntheticScene(
    [
      { id: 'a', x: 20, y: 20 },
      { id: 'b', x: 120, y: 20 },
      { id: 'c', x: 20, y: 90 },
    ],
    [
      ['a', 'b'],
      ['a', 'b'],
      ['a', 'c'],
    ],
  );
  const full = {
    camera: { zoom: 1, pan: { x: 0, y: 0 } },
    nodes: [
      { id: 'a', x: 20, y: 20 },
      { id: 'b', x: 120, y: 20 },
      { id: 'c', x: 20, y: 90 },
    ],
    order: ['l0', 'l1', 'l2'],
  };
  const focus = {
    camera: { zoom: 1, pan: { x: 10, y: 0 } },
    nodes: [
      { id: 'a', x: 50, y: 60 },
      { id: 'b', x: 150, y: 60 },
    ],
    order: ['l0'],
  };
  const gold = (at: 'before' | 'end' | number) =>
    moveGold({ scene: synthetic, full, focus, subject: 'a', dpr: 2, paint }, at);

  it('at half way: what leaves fades where it stood, then the kept line and dots at their eased places', () => {
    const { groups, dots } = gold(0.5);
    // e = 0.875: a 20 → 60 reads 55, 20 → 60 reads 55; b 120 → 160 reads 155.
    expect(groups.map((g) => [(g.name ?? '').split(' ').slice(0, 2).join(' '), g.colour])).toEqual([
      ['leaving edge', [223, 223, 223]],
      ['leaving dots', [235, 210, 215]],
      ['edge', [100, 100, 100]],
      ['dots 0,80,160', [0, 80, 160]],
    ]);
    expect(dots.map((d) => [d.id, d.c.x, d.c.y, d.r])).toEqual([
      ['c', 40, 180, 10],
      ['a', 110, 110, 10],
      ['b', 310, 110, 10],
    ]);
    // The kept line leaves its fan: −½ step at the start, straight at the end, −½ × (1 − 0.875) here — its control
    // point 2 × 0.0625 × 10 = 1.25 CSS px off the chord's middle.
    const shaft = groups[2]?.prims.find((q) => q.kind === 'curve');
    if (shaft?.kind !== 'curve') throw new Error('the kept line is drawn straight');
    expect(Math.abs(shaft.c.y - 110)).toBeCloseTo(2.5, 9);
    expect([shaft.a.x, shaft.a.y, shaft.b.x, shaft.b.y]).toEqual([110, 110, 298, 110]);
    // Two leaving lines, each a shaft and a head.
    expect(groups[0]?.prims).toHaveLength(4);
  });

  it('at its ends: the full view still, and the focus view still without what left', () => {
    expect(gold('before').dots.map((d) => [d.id, d.c.x, d.c.y])).toEqual([
      ['a', 40, 40],
      ['b', 240, 40],
      ['c', 40, 180],
    ]);
    expect(gold('before').groups.map((g) => g.prims.length)).toEqual([6, 2, 1]);
    const end = gold('end');
    expect(end.dots.map((d) => [d.id, d.c.x, d.c.y])).toEqual([
      ['a', 120, 120],
      ['b', 320, 120],
    ]);
    expect(end.groups.map((g) => [g.colour, g.prims.length])).toEqual([
      [[100, 100, 100], 2],
      [[0, 80, 160], 2],
    ]);
    expect(end.groups[0]?.prims[0]?.kind).toBe('stroke');
  });

  it("each drawn label's box hangs 4 px under its anchor-sized dot, the focus subject's block under its label", () => {
    // Labels 40 × 10 and 60 × 12; a's block 50 × 30. At zoom 1 a reveals at the fit itself, b not yet, c always.
    const sizes = { a: [40, 10, 1], b: [60, 12, 1.01], c: [20, 8, 0] } as const;
    const labelled = {
      ...synthetic,
      layout: {
        ...synthetic.layout,
        nodes: synthetic.layout.nodes.map((n) => {
          const [W, H, reveal] = sizes[n.id as keyof typeof sizes];
          return { ...n, W, H, reveal };
        }),
        blocks: [
          { id: 'b', W: 70, H: 90, readings: [] },
          { id: 'a', W: 50, H: 30, readings: [] },
        ],
      },
    };
    const boxes = (at: 'before' | 'end' | number, subject: string | null = 'a') =>
      moveGold({ scene: labelled, full, focus, subject, dpr: 2, paint }, at).labels.map((b) => [
        b.left,
        b.top,
        b.right,
        b.bottom,
      ]);
    // Dots at a (20, 20) and c (20, 90): 9 + 4 px down, device px doubled.
    expect(boxes('before')).toEqual([
      [0, 66, 80, 86],
      [20, 206, 60, 222],
    ]);
    // a (60, 60) with its block, b (160, 60).
    const a = [80, 146, 160, 166];
    const block = [70, 174, 170, 234];
    expect(boxes('end')).toEqual([a, block, [260, 146, 380, 170]]);
    expect(boxes('end', null)).toEqual([a, [260, 146, 380, 170]]);
    // Moving, half way: c's label stays where it stood, the members' ride their dots (a 55, 55; b 155, 55).
    expect(boxes(0.5)).toEqual([
      [20, 206, 60, 222],
      [70, 136, 150, 156],
      [60, 164, 160, 224],
      [250, 136, 370, 160],
    ]);
  });

  it("S4 + S6 a frame's motion is seen on the farthest traveller a device px off its start that labels and later dots leave 4 pixels", () => {
    const size = { width: 400, height: 260 };
    /** A scene whose one label, W × H, stands at every zoom. */
    const sized = (id: string, W: number, H: number) => ({
      ...synthetic,
      layout: {
        ...synthetic.layout,
        nodes: synthetic.layout.nodes.map((n) =>
          n.id === id ? { ...n, W, H, reveal: 0 } : { ...n, W: 0, H: 0 },
        ),
      },
    });
    type Views = Partial<Pick<Parameters<typeof moveGold>[0], 'full' | 'focus'>>;
    const seen = (label: Parameters<typeof sized>, ids: string[], views: Views = {}) => {
      const at = seenMoving(
        { scene: sized(...label), full, focus, subject: null, dpr: 2, paint, ...views },
        size,
        ids.map((id) => ({ id, displacement: 113.137 })),
      );
      return (p: number) => at(p)?.id ?? null;
    };
    const none: Parameters<typeof sized> = ['c', 0, 0];
    const clear = seen(none, ['a', 'b']);
    expect([0, 0.002, 0.5, 1].map(clear)).toEqual([null, null, 'a', 'a']);
    // Its first pixels: a at (40, 40) → (120, 120) device px, radius 10. A frame shows it once 4 pixel centres lie inside
    // the new disk by 1 px and outside the old one by 1 px — 3 px of travel, where 1 px alone shows no new ink.
    const fresh = (p: number) => {
      const at = 40 + 80 * (1 - (1 - p) ** 3);
      let n = 0;
      for (let y = 20; y < 80; y++)
        for (let x = 20; x < 80; x++)
          if (
            Math.hypot(x + 0.5 - at, y + 0.5 - at) <= 9 &&
            Math.hypot(x + 0.5 - 40, y + 0.5 - 40) > 11
          )
            n += 1;
      return n;
    };
    const steps = Array.from({ length: 120 }, (_, k) => 0.003 + k * 0.0001);
    expect(steps.map((p) => clear(p) !== null)).toEqual(steps.map((p) => fresh(p) >= INK.pixels));
    expect(
      steps.map((p) => fresh(p)).filter((n) => n > 0 && n < INK.pixels).length,
    ).toBeGreaterThan(0);
    expect([clear(0.003), clear(0.0147)]).toEqual([null, 'a']);
    expect(seen(none, ['b', 'a'])(0.5)).toBe('b');
    // c's label, 100 × 20 from (5, 45), covers a at (55, 55) half way, b at (155, 55) never; it fades with c, so the
    // end shows a again.
    const under: Views = {
      full: { ...full, nodes: [...full.nodes.slice(0, 2), { id: 'c', x: 55, y: 32 }] },
    };
    const label: Parameters<typeof sized> = ['c', 100, 20];
    expect([0.02, 0.5, 1].map(seen(label, ['a', 'b'], under))).toEqual(['a', 'b', 'a']);
    expect([0.02, 0.5, 1].map(seen(label, ['a'], under))).toEqual(['a', null, 'a']);
    // b, painted after a, stops on it: a is gone at the end.
    const met: Views = {
      focus: {
        ...focus,
        nodes: [
          { id: 'a', x: 50, y: 60 },
          { id: 'b', x: 50, y: 60 },
        ],
      },
    };
    expect([0.02, 1].map(seen(none, ['a'], met))).toEqual(['a', null]);
    expect(seen(none, ['a', 'b'], met)(1)).toBe('b');
    // Production paints fill by fill, each where the layout first shows it, whatever order the view names them in: c,
    // the one red dot, over a.
    const stacked: Views = {
      focus: {
        ...focus,
        nodes: [
          { id: 'c', x: 50, y: 60 },
          { id: 'a', x: 50, y: 60 },
        ],
        order: [],
      },
    };
    expect([seen(none, ['a'], stacked)(1), seen(none, ['c'], stacked)(1)]).toEqual([null, 'c']);
    // A fill is its three channels: 1, 23, 4 and 12, 3, 4 are two.
    const spelled = (id: string) => (id === 'b' ? [12, 3, 4] : [1, 23, 4]);
    const move = { scene: synthetic, full, focus, subject: null, dpr: 2 };
    expect(
      moveGold({ ...move, paint: { ...paint, fill: spelled } }, 'before').dots.map((d) => d.id),
    ).toEqual(['a', 'c', 'b']);
    // Where b stood before the tap, a's blue is nothing new; on c's red place it is.
    const onto = (x: number, y: number): Views => ({
      focus: { ...focus, nodes: [{ id: 'a', x: x - 10, y }], order: [] },
    });
    expect([seen(none, ['a'], onto(120, 20))(1), seen(none, ['a'], onto(20, 90))(1)]).toEqual([
      null,
      'a',
    ]);
    // Its own label hangs clear of its dot.
    expect(seen(['a', 40, 10], ['a'])(0.5)).toBe('a');
    // No candidate, or one the end does not draw.
    expect([seen(none, [])(0.5), seen(none, ['c'])(1)]).toEqual([null, null]);
  });

  it('names its groups by what they paint, and refuses a line or a member the scene or the full view lacks', () => {
    expect(gold(0.5).groups.map((g) => g.name)).toEqual([
      'leaving edge',
      'leaving dots 235,210,215',
      'edge',
      'dots 0,80,160',
    ]);
    expect(gold('before').groups.map((g) => g.name)).toEqual([
      'edge',
      'dots 0,80,160',
      'dots 200,0,40',
    ]);
    expect(gold('end').groups[1]?.prims).toEqual([
      { kind: 'disk', c: { x: 120, y: 120 }, r: 10 },
      { kind: 'disk', c: { x: 320, y: 120 }, r: 10 },
    ]);
    const move = { scene: synthetic, full, focus, subject: null, dpr: 2, paint };
    expect(() => moveGold({ ...move, full: { ...full, order: ['gone'] } }, 'before')).toThrow(
      'no line gone',
    );
    const bare = { ...full, nodes: full.nodes.slice(2), order: [] };
    expect(() => moveGold({ ...move, full: bare }, 'end')).toThrow('the full view draws no a, b');
  });

  it('a leaving fan keeps the bend it had: its lines apart by one step, not laid on each other', () => {
    const other = {
      ...focus,
      order: ['l2'],
      nodes: [...focus.nodes, { id: 'c', x: 50, y: 130 }],
    };
    const { groups } = moveGold(
      { scene: synthetic, full, focus: other, subject: null, dpr: 2, paint },
      0.5,
    );
    const bends = groups[0]?.prims.flatMap((q) => (q.kind === 'curve' ? [q.c.y] : []));
    // l0 and l1 stay on a → b at y 20 (40 device px), ± ½ step: control points 2 × 0.5 × 10 × 2 = 20 px off.
    expect(bends?.map((y) => Math.round(y - 40)).sort((x, y) => x - y)).toEqual([-20, 20]);
  });

  it('on the shipped scene its still ends are the K3 gold of the two views', () => {
    const scene = loadAssets(fileURLToPath(new URL('..', import.meta.url)));
    const canvas = { width: 343, height: 440 };
    const key = 'concept:acute-pain';
    const nodes = scene.layout.focus[key] ?? [];
    const members = new Set(nodes.map(([id]) => id));
    const lines = scene.network.lines
      .filter(
        (l) =>
          [l.source, l.target].includes('acute-pain') &&
          members.has(l.source) &&
          members.has(l.target),
      )
      .map((l) => l.id);
    const still = viewModel(scene, { kind: 'full' }, canvas);
    const views = {
      // Every fifth of its 1,483 lines: the whole view's 48 k primitives take seconds to compare.
      full: { ...still, order: still.order.filter((_, i) => i % 5 === 0) },
      focus: viewModel(scene, { kind: 'focus', subject: 'acute-pain', nodes, lines }, canvas),
    };
    const rank = new Map(scene.layout.nodes.map((n, i) => [n.id, i]));
    for (const [at, view] of [
      ['before', views.full],
      ['end', views.focus],
    ] as const) {
      const byId = new Map(scene.network.lines.map((l) => [l.id, l]));
      const k3 = expectScene({
        nodes: view.nodes,
        lines: view.order.flatMap((id) => byId.get(id) ?? []),
        camera: view.camera,
        dpr: 3,
        style: { lit: new Set(), rank },
      });
      const byLine = new Map(
        [...k3.pairs.values()].flatMap((pair) => {
          const [fan] = k3.optionsOf(pair);
          return fan === undefined ? [] : k3.placed(pair, fan).map((l) => [l.id, l.prims] as const);
        }),
      );
      const prims = view.order.flatMap((id) => byLine.get(id) ?? []);
      const { groups, dots, labels } = moveGold(
        { scene, ...views, subject: 'acute-pain', dpr: 3, paint },
        at,
      );
      const read = (value: unknown): [string, number[]] => {
        const numbers: number[] = [];
        const shape = JSON.stringify(value, (_, v: unknown) =>
          typeof v === 'number' ? (numbers.push(v), 0) : v,
        );
        return [shape, numbers];
      };
      const [shape, drawn] = read(groups[0]?.prims);
      const [wanted, numbers] = read(prims);
      expect(prims.length).toBeGreaterThan(10);
      expect(shape === wanted).toBe(true);
      expect(
        drawn.reduce((worst, v, i) => Math.max(worst, Math.abs(v - (numbers[i] ?? NaN))), 0),
      ).toBeLessThan(1e-6);
      expect(dots).toHaveLength(view.nodes.length);
      // The subject's label and its block of readings; the full view shows none of the block.
      const shown =
        at === 'before'
          ? scene.layout.nodes.filter((n) => n.reveal <= view.camera.zoom).length
          : nodes.length + (scene.layout.blocks.some((b) => b.id === 'acute-pain') ? 1 : 0);
      expect(labels).toHaveLength(shown);
    }
  });

  it('a label masks its box and a pixel round it, clipped to the image', () => {
    const mask = labelMask([{ left: 2.5, top: 1.2, right: 4, bottom: 2.8 }], {
      width: 8,
      height: 5,
    });
    const rows = [0, 1, 2, 3, 4].map((y) => [...mask.slice(8 * y, 8 * (y + 1))].join(''));
    expect(rows).toEqual(['01111000', '01111000', '01111000', '01111000', '00000000']);
    expect([
      ...labelMask([{ left: -9, top: -9, right: 1, bottom: 1 }], { width: 3, height: 2 }),
    ]).toEqual([1, 1, 0, 1, 1, 0]);
    const low = labelMask([{ left: 0, top: 3, right: 0, bottom: 9 }], { width: 2, height: 4 });
    expect([...low]).toEqual([0, 0, 0, 0, 1, 0, 1, 0]);
    expect([
      ...labelMask([{ left: 9, top: 0, right: 12, bottom: 1 }], { width: 3, height: 1 }),
    ]).toEqual([0, 0, 0]);
    const left = labelMask([{ left: -8, top: 0, right: -4, bottom: 1 }], { width: 10, height: 5 });
    expect([...left].every((v) => v === 0)).toBe(true);
  });

  it('S3 counts only fresh ink of the subject: not its old place, a label, a later dot or a rim', () => {
    const size = { width: 40, height: 40 };
    const image = (dots: readonly [number, number][], rgb: readonly number[] = [0, 80, 160]) => {
      const rgba = new Uint8Array(4 * size.width * size.height).fill(240);
      for (const [cx, cy] of dots)
        for (let y = 0; y < size.height; y++)
          for (let x = 0; x < size.width; x++)
            if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= 10)
              for (let c = 0; c < 3; c++) rgba[4 * (y * size.width + x) + c] = rgb[c] ?? 0;
      return { ...size, rgba };
    };
    const subject = (over: Partial<Parameters<typeof changedInk>[2]> = {}) => ({
      dots: [{ id: 'a', c: { x: 24, y: 20 }, r: 10, fill: 'f' }],
      mask: new Uint8Array(size.width * size.height),
      id: 'a',
      fill: [0, 80, 160],
      prior: [],
      ...over,
    });
    const count = (cx: number, cy: number, r: number) => {
      let n = 0;
      for (let y = 0; y < 40; y++)
        for (let x = 0; x < 40; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) n += 1;
      return n;
    };
    const before = image([]);
    expect(changedInk(image([[24, 20]]), before, subject())).toBe(count(24, 20, 9));
    expect(changedInk(image([[24, 20]]), image([[24, 20]]), subject())).toBe(0);
    const moved = changedInk(image([[24, 20]]), image([[20, 20]]), subject());
    expect(moved).toBeGreaterThan(INK.pixels);
    expect(moved).toBeLessThan(count(24, 20, 9));
    expect(changedInk(image([[24, 20]], [0, 82, 160]), before, subject())).toBe(0);
    expect(
      changedInk(image([[24, 20]]), before, subject({ mask: new Uint8Array(1600).fill(1) })),
    ).toBe(0);
    const later = { id: 'b', c: { x: 24, y: 20 }, r: 10, fill: 'g' };
    const own = subject().dots[0] as typeof later;
    expect(changedInk(image([[24, 20]]), before, subject({ dots: [own, later] }))).toBe(0);
    expect(changedInk(image([[24, 20]]), before, subject({ dots: [later, own] }))).toBe(
      count(24, 20, 9),
    );
    expect(changedInk(image([[24, 20]]), before, subject({ id: 'gone' }))).toBe(0);
    // A dot over the image's corner counts the part inside it alone, in a frame wider than tall.
    const corner = (cx: number, cy: number) => {
      const wide = { width: 30, height: 12 };
      const fill = (rgb: readonly number[]) => {
        const rgba = new Uint8Array(4 * wide.width * wide.height);
        for (let i = 0; i < rgba.length; i += 4) rgba.set(rgb, i);
        return { ...wide, rgba };
      };
      let inside = 0;
      for (let y = 0; y < wide.height; y++)
        for (let x = 0; x < wide.width; x++)
          if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= 5) inside += 1;
      const n = changedInk(fill([0, 80, 160]), fill([240, 240, 240]), {
        prior: [],
        dots: [{ id: 'a', c: { x: cx, y: cy }, r: 6, fill: 'f' }],
        mask: new Uint8Array(wide.width * wide.height),
        id: 'a',
        fill: [0, 80, 160],
      });
      return [n, inside];
    };
    for (const [cx, cy] of [
      [1.25, 2.5],
      [28.75, 10.5],
      [15, 6],
    ] as const) {
      const [n = 0, inside = 0] = corner(cx, cy);
      expect(inside).toBeGreaterThan(10);
      expect(n).toBe(inside);
    }
    // A later dot hides the pixels within 1 px of its rim, no more.
    const beside = { id: 'b', c: { x: 32.5, y: 21.25 }, r: 6, fill: 'g' };
    let free = 0;
    for (let y = 0; y < 40; y++)
      for (let x = 0; x < 40; x++)
        if (
          Math.hypot(x + 0.5 - 24, y + 0.5 - 20) <= 9 &&
          Math.hypot(x + 0.5 - 32.5, y + 0.5 - 21.25) > 7
        )
          free += 1;
    expect(changedInk(image([[24, 20]]), before, subject({ dots: [own, beside] }))).toBe(free);
    // One code off its fill is still its ink.
    expect(changedInk(image([[24, 20]], [1, 80, 160]), before, subject())).toBe(count(24, 20, 9));
    // A dot uncovered where it stood changes colour and never place: a same-fill dot's old disk holds no new ink, another
    // fill's does.
    const stood = { id: 'b', c: { x: 24, y: 20 }, r: 10, fill: 'f' };
    expect(changedInk(image([[24, 20]]), before, subject({ prior: [stood] }))).toBe(0);
    expect(
      changedInk(image([[24, 20]]), before, subject({ prior: [{ ...stood, fill: 'g' }] })),
    ).toBe(count(24, 20, 9));
    // A disk of its fill stood 19.5 px off: with its 1 px it reaches one of the 253 pixel centres.
    const field = (rgb: readonly number[]) => {
      const rgba = new Uint8Array(4 * 60 * 60);
      for (let i = 0; i < rgba.length; i += 4) rgba.set(rgb, i);
      return { width: 60, height: 60, rgba };
    };
    const one = { id: 'a', c: { x: 20.5, y: 20.5 }, r: 10, fill: 'f' };
    const fresh = (prior: (typeof one)[]) =>
      changedInk(field([0, 80, 160]), field([240, 240, 240]), {
        dots: [one],
        mask: new Uint8Array(3600),
        id: 'a',
        fill: [0, 80, 160],
        prior,
      });
    expect(fresh([])).toBe(253);
    expect(fresh([{ ...one, id: 'b', c: { x: 40, y: 20.5 } }])).toBe(252);
    // 15 codes off the frame before is no change, 16 is.
    const near = (codes: number) => {
      const b = image([[24, 20]]);
      for (let i = 0; i < b.rgba.length; i += 4) b.rgba[i + 1] = (b.rgba[i + 1] ?? 0) + codes;
      return b;
    };
    expect(changedInk(image([[24, 20]]), near(15), subject())).toBe(0);
    expect(changedInk(image([[24, 20]]), near(16), subject())).toBe(count(24, 20, 9));
  });
});
