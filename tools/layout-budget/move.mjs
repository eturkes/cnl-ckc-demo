// B3 + B4 split into the first response and the finished move (`.agent/contracts/b3s.md`), pure over one trial: Y5's
// clock as the grader states it, the motion record's validity, the trial's two endpoints, and the places both ends of a
// move give each concept.

import { ANCHORS, METRICS } from '../../src/network/geometry.ts';

/** @typedef {import('./trace.mjs').Draw} Draw */
/** @typedef {{ x: number, y: number }} Point */
/** @typedef {{ width: number, height: number }} Size */
/** @typedef {{ generation: number, serial: number, p: number, finished: boolean, route: string }} Motion the adapter's record of the frame it submitted */
/** @typedef {{ seq: number, gen: number, time: number, motion: Motion | null }} MotionRecord one graph draw as the page's frame wrapper kept it: its `seq`, the generation last shown, its callback's own rAF time (page ms), the adapter's record */
/** @typedef {{ gen: number, kind: 'full' | 'focus', before: number, after: number }} Show one `show` call, its page time read on both sides of the adapter */
/** @typedef {{ hold: number, span: number, cap: number }} Clock ms held at 0, ms from 0 to 1, the progress never passed */

/** A trial a motion rule refuses; its message opens with the refusal's class. */
export class MoveError extends Error {
  /** @override */
  name = 'MoveError';
}

/** S2: production's clock (`g4.md` Y5), stated here and never read from the renderer. */
export const CLOCK = /** @type {Readonly<Clock>} */ (Object.freeze({ hold: 0, span: 300, cap: 1 }));

/**
 * S9: the clocks the `mover` fixture declares when planted — presented frames at 0 for 300 ms and then the move, a
 * 1,500 ms move, a move that stops at 0.999 — each read by the grader against its own declaration, so its intended row
 * refuses it.
 */
export const MOVER_CLOCKS = Object.freeze({
  frozen: Object.freeze({ hold: 300, span: 300, cap: 1 }),
  long: Object.freeze({ hold: 0, span: 1500, cap: 1 }),
  unfinished: Object.freeze({ hold: 0, span: 300, cap: 0.999 }),
});

/** S3: the `mover`'s lies, never declared — every moving frame showing the pixels before the tap (`staleFrames`), a clock twice as fast whose pixels match it. */
export const MOVER_LIES = Object.freeze({
  stale: CLOCK,
  early: Object.freeze({ hold: 0, span: 150, cap: 1 }),
});

/**
 * S3: which of a view's frames so far the `stale` lie paints with the picture from before the tap: every moving one. The
 * film's first moved frame is the first to show its subject's travel, and a fast host draws moving frames before it (p 0.032
 * on the Mac), so a lie on the first moving frame alone lets the host's pace choose which role it lands on.
 *
 * @param {readonly number[]} ps the frames' progresses, in draw order
 */
export const staleFrames = (ps) => {
  const first = ps.findIndex((p) => p > 0 && p < 1);
  return ps.map((_, i) => i === first);
};

/** @param {number} time @param {number} start page ms @param {Clock} [clock] */
export const progressAt = (time, start, { hold, span, cap } = CLOCK) =>
  Math.min(cap, Math.max(0, (time - start - hold) / span));

/** Y5's ease-out. @param {number} p */
export const eased = (p) => 1 - (1 - p) ** 3;

/** Clock arithmetic slack, ms: page times are ms doubles, so only rounding separates an honest record from its recompute. */
const SLACK = 1e-6;

/**
 * The starts a frame leaves its generation's clock, page ms: one still at 0 no earlier than its time, one at the end no
 * later than the end allows, one between exactly one. A cap under 1 is the `unfinished` plant's, and a rounding under it
 * is that cap.
 *
 * @param {number} p @param {number} time @param {Clock} clock @returns {[number, number]}
 */
const startsOf = (p, time, { hold, span, cap }) => {
  const latest = time - hold - span * Math.min(p, cap);
  if (p === 0) return [latest, Infinity];
  return p >= cap || (cap < 1 && p > cap - SLACK) ? [-Infinity, latest] : [latest, latest];
};

/**
 * S1: what is wrong with a trial's motion record, in draw order, empty when every graph draw of the trial holds one
 * honest record. An honest record names the generation shown, follows its generation's previous frame by one (`serial`),
 * never steps back, reads finished exactly at 1, and holds the progress the frame's own rAF time gives from the
 * `show`: one start inside the call that every frame of the generation agrees with (`startsOf`). A full view cuts, so it reads 1 throughout. An arm
 * without a move (`instant`) keeps no adapter record.
 *
 * @param {{ records: readonly MotionRecord[], seqs: readonly number[], shows: readonly Show[], clock?: Clock, instant?: boolean }} trial
 *   `seqs` = the trial's graph draws, read off the trace
 * @returns {string[]}
 */
export const motionFaults = ({ records, seqs, shows, clock = CLOCK, instant = false }) => {
  /** @type {string[]} */
  const faults = [];
  /** @type {Map<number, MotionRecord>} */
  const bySeq = new Map();
  for (const r of records) {
    if (bySeq.has(r.seq)) faults.push(`duplicate (draw ${String(r.seq)})`);
    bySeq.set(r.seq, r);
  }
  /** Per generation: the last frame's motion, and the starts its frames so far leave open. @type {Map<number, { last: Motion, starts: [number, number] }>} */
  const seen = new Map();
  for (const seq of [...seqs].sort((a, b) => a - b)) {
    const at = `(draw ${String(seq)})`;
    const record = bySeq.get(seq);
    const motion = record?.motion;
    if (record === undefined || (!instant && (motion === null || motion === undefined))) {
      faults.push(`missing ${at}`);
      continue;
    }
    if (motion === null || motion === undefined) continue;
    const { gen, time } = record;
    if (motion.generation !== gen) {
      faults.push(`mixed generations ${at}`);
      continue;
    }
    const { p, serial, finished } = motion;
    if (!(p >= 0 && p <= 1) || finished !== (p === 1)) faults.push(`misread end ${at}`);
    const before = seen.get(gen);
    const show = shows.find((s) => s.gen === gen);
    // A generation shown inside the trial opens at its first frame; one shown before it is joined where it stands.
    if (
      before === undefined ? show !== undefined && serial !== 1 : serial !== before.last.serial + 1
    )
      faults.push(`stale ${at}`);
    if (before !== undefined && p < before.last.p) faults.push(`non-monotone ${at}`);
    let starts = before?.starts ?? /** @type {[number, number]} */ ([-Infinity, Infinity]);
    if (show === undefined || show.kind === 'full') {
      if (p !== 1) faults.push(`clock ${at}`);
    } else {
      const [from, to] = startsOf(p, time, clock);
      /** @type {[number, number]} */
      const left = [Math.max(starts[0], show.before, from), Math.min(starts[1], show.after, to)];
      if (left[0] > left[1] + SLACK) faults.push(`clock ${at}`);
      else starts = left;
    }
    seen.set(gen, { last: motion, starts });
  }
  return faults;
};

/** S5: how long the capture must run past the finished frame, µs. */
export const TAIL = 500_000;

/**
 * S4 + S5: a trial's two ends on the trace clock (µs). The first = the first presented frame of the focus generation
 * that shows its subject's motion (`moved` at the frame's progress: `seenMoving`); the second = the first presented frame
 * that generation finished. A trial with one causal start holds one line of generations up to the
 * focus's, the shows and pointer events it was sent and no other, a valid motion record, and a tail of 500 ms with nothing
 * else drawn; anything else voids both ends. A trial whose end frame alone is missing keeps its first end (`missing`).
 *
 * @param {{ draws: readonly Draw[], records: readonly MotionRecord[], shows: readonly Show[], gen: number, start: number, end: number, moved: ((p: number) => boolean) | null, anchored?: ((p: number) => boolean) | null, expected: { shows: readonly number[], inputs: number }, inputs: number, clock?: Clock, instant?: boolean }} trial
 *   `draws` = the trace's graph draws, each with its presentation (P2 survivors); `start` = the causal start,
 *   `end` = the capture's last instant; `moved` null = no concept can stand for the trial, its first end left null
 * @returns {{ onset: number | null, finish: number | null, missing: string | null, first: number, still: number, anchored: number | null }}
 *   `first` = the focus generation's first presentation, whatever it shows, `still` its progress; `anchored` = the
 *   first presentation `anchored` holds at (S6's fixed anchor, reported beside the first end)
 */
export const moveEnds = ({
  draws,
  records,
  shows,
  gen,
  start,
  end,
  moved,
  anchored = null,
  expected,
  inputs,
  clock = CLOCK,
  instant = false,
}) => {
  const ordered = [...draws].filter((d) => d.gen >= 0).sort((a, b) => a.seq - b.seq);
  if (!ordered.some((d) => d.gen === gen))
    throw new MoveError(`content: generation ${String(gen)} never drawn`);
  if (JSON.stringify(shows.map((s) => s.gen)) !== JSON.stringify(expected.shows))
    throw new MoveError(
      `content: the trial showed generations ${shows.map((s) => String(s.gen)).join(', ') || 'none'}, not ${expected.shows.map(String).join(', ')}`,
    );
  if (inputs !== expected.inputs)
    throw new MoveError(
      `input: the trial saw ${String(inputs)} pointer events, not ${String(expected.inputs)}`,
    );
  const faults = motionFaults({ records, seqs: ordered.map((d) => d.seq), shows, clock, instant });
  if (faults.length > 0) throw new MoveError(`motion: ${faults.slice(0, 3).join('; ')}`);
  let last = -Infinity;
  for (const d of ordered) {
    if (d.gen < last || d.gen > gen)
      throw new MoveError(`content: draw ${String(d.seq)} shows generation ${String(d.gen)}`);
    last = d.gen;
  }
  const motions = new Map(records.map((r) => [r.seq, r.motion]));
  const frames = ordered
    .filter((d) => d.gen === gen)
    .map((d) => {
      const motion = motions.get(d.seq) ?? null;
      return { at: d.presented, p: motion?.p ?? 1, finished: motion?.finished ?? true };
    });
  const presented = frames.flatMap((f) =>
    f.at !== null && f.at > start ? [{ ...f, at: f.at }] : [],
  );
  /** @param {(f: typeof presented[number]) => boolean} holds */
  const shown = (holds) => presented.find(holds)?.at ?? null;
  const [first] = presented;
  const onset = moved === null ? null : shown((f) => moved(f.p));
  if (first === undefined || (onset === null && moved !== null))
    throw new MoveError('content: no motion onset');
  const read = {
    onset,
    first: first.at,
    still: first.p,
    anchored: anchored === null ? null : shown((f) => anchored(f.p)),
  };
  if (!frames.some((f) => f.finished))
    return { ...read, finish: null, missing: 'content: end frame never drawn' };
  const finish = shown((f) => f.finished);
  if (finish === null)
    return { ...read, finish: null, missing: 'content: end frame never presented' };
  if (end - finish < TAIL)
    throw new MoveError(
      `trace: ${((end - finish) / 1000).toFixed(1)} ms captured after the end frame, not ${String(TAIL / 1000)}`,
    );
  return { ...read, finish, missing: null };
};

const anchors = new Set(/** @type {readonly string[]} */ (ANCHORS));

/** A concept's dot radius, CSS px. @param {string} id */
export const radiusOf = (id) => (anchors.has(id) ? METRICS.anchorDot : METRICS.dot) / 2;

/**
 * Each concept's screen point under a frame, CSS px.
 *
 * @param {readonly { id: string, x: number, y: number }[]} nodes
 * @param {{ zoom: number, pan: Point }} frame
 * @returns {Map<string, Point>}
 */
export const placesOf = (nodes, { zoom, pan }) =>
  new Map(nodes.map((n) => [n.id, { x: n.x * zoom + pan.x, y: n.y * zoom + pan.y }]));

/** Whether a concept's whole dot lies in the canvas. @param {string} id @param {Point | undefined} at @param {Size} canvas */
export const inFrame = (id, at, canvas) => {
  const r = radiusOf(id);
  return (
    at !== undefined &&
    at.x >= r &&
    at.y >= r &&
    at.x <= canvas.width - r &&
    at.y <= canvas.height - r
  );
};

/** A concept's place at progress `p` (Y5), CSS px. @param {Point} from @param {Point} to @param {number} p @returns {Point} */
export const placeAt = (from, to, p) => ({
  x: from.x + (to.x - from.x) * eased(p),
  y: from.y + (to.y - from.y) * eased(p),
});

/**
 * How far a move carries a concept, device px; 0 for one either view lacks.
 *
 * @param {string} id @param {ReadonlyMap<string, Point>} from @param {ReadonlyMap<string, Point>} to @param {number} dpr
 */
export const displacementOf = (id, from, to, dpr) => {
  const a = from.get(id);
  const b = to.get(id);
  return a === undefined || b === undefined ? 0 : Math.hypot(b.x - a.x, b.y - a.y) * dpr;
};

/**
 * S6: the concepts whose dot can show a move — in the canvas at both ends, at least a device px apart — the farthest
 * first, ties by id.
 *
 * @param {ReadonlyMap<string, Point>} from @param {ReadonlyMap<string, Point>} to @param {Size} canvas @param {number} dpr
 * @returns {{ id: string, displacement: number }[]}
 */
export const travellers = (from, to, canvas, dpr) =>
  [...to.keys()]
    .filter((id) => inFrame(id, from.get(id), canvas) && inFrame(id, to.get(id), canvas))
    .map((id) => ({ id, displacement: displacementOf(id, from, to, dpr) }))
    .filter((t) => t.displacement >= 1)
    .sort((a, b) => b.displacement - a.displacement || (a.id < b.id ? -1 : 1));

/**
 * S3: the frames of one filmed move the pixels are held at — the last frame before it, the first that shows its
 * motion (`moved`, as `moveEnds` reads it), the frame before that one, the one nearest halfway between it and the end, and the end; null
 * for a role the move drew no frame for.
 *
 * @param {readonly MotionRecord[]} records `seq` ascending @param {number} gen @param {(p: number) => boolean} moved
 */
export const heldFrames = (records, gen, moved) => {
  const frames = records.filter((r) => r.gen === gen);
  const p = (/** @type {MotionRecord} */ r) => r.motion?.p ?? 1;
  const prior = records.filter((r) => r.gen < gen).at(-1) ?? null;
  const k = frames.findIndex((r) => moved(p(r)));
  const onset = frames[k] ?? null;
  const end = frames.find((r) => p(r) === 1) ?? null;
  const inner = frames
    .filter((r) => onset !== null && r.seq > onset.seq && p(r) < 1)
    .sort((a, b) => Math.abs(p(a) - 0.5) - Math.abs(p(b) - 0.5) || a.seq - b.seq);
  return {
    prior,
    before: k < 0 ? null : (frames[k - 1] ?? prior),
    onset,
    interior: inner[0] ?? null,
    end,
  };
};
