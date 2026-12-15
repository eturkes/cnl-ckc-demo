// Draw → presented frame, read off a Chrome JSON trace (`.agent/contracts/g4.md` `## Budgets (g4c)`
// P2–P3). A canvas draw marks `budget:draw:<seq>:<gen>` inside the renderer's main frame N
// (`ProxyMain::BeginMainFrame`, `args.begin_frame_id`); main frame N's `PipelineReporter`s carry
// `frame_sequence` N, and the one in `STATE_PRESENTED_ALL` ends at the vsync that shows it — a main
// frame that misses its own vsync also leaves a partial or dropped sibling (probe P2a). Times µs.

/**
 * @typedef {{ frame_sequence?: number, frame_source?: number, layer_tree_host_id?: number,
 *   state?: string, has_missing_content?: boolean, checkerboarded_needs_raster?: boolean,
 *   checkerboarded_needs_record?: boolean }} FrameReport
 * @typedef {{ frame_reporter?: FrameReport, chrome_frame_reporter?: FrameReport,
 *   begin_frame_id?: number, data?: { startTime?: number },
 *   event_latency?: { event_type?: string } }} TraceArgs
 * @typedef {{ name: string, ph: string, ts: number, dur?: number, pid: number, tid: number, cat?: string,
 *   id?: string, id2?: { local?: string, global?: string }, args?: TraceArgs }} TraceEvent
 * @typedef {{ seq: number, gen: number, mark: number, beginFrame: number, presented: number | null }} Draw
 */

export class TraceError extends Error {
  /** @override */
  name = 'TraceError';
}

const DRAW = /^budget:draw:(\d+):(-?\d+)$/u;
/** Presentations this close (µs) are one physical frame. */
export const FRAME_TOLERANCE = 500;

/** @param {TraceEvent} e */
const asyncId = (e) => e.id2?.local ?? e.id2?.global ?? e.id ?? '';

/**
 * `b`/`e` async slices of one name in one process, paired first in first out per id in timestamp
 * order (Chrome reuses ids once a slice ends).
 *
 * @param {readonly TraceEvent[]} events
 * @param {string} name
 * @param {number} pid
 * @returns {{ begin: TraceEvent, end: TraceEvent }[]}
 */
const asyncSlices = (events, name, pid) => {
  const own = events
    .filter((e) => e.name === name && e.pid === pid && (e.ph === 'b' || e.ph === 'e'))
    // At one timestamp an end closes the earlier slice before a begin opens the next.
    .sort((a, b) => a.ts - b.ts || (a.ph === b.ph ? 0 : a.ph === 'e' ? -1 : 1));
  /** @type {Map<string, TraceEvent[]>} */
  const open = new Map();
  /** @type {{ begin: TraceEvent, end: TraceEvent }[]} */
  const slices = [];
  for (const e of own) {
    const key = asyncId(e);
    if (e.ph === 'b') {
      const queue = open.get(key) ?? [];
      queue.push(e);
      open.set(key, queue);
    } else {
      const begin = open.get(key)?.shift();
      if (begin !== undefined) slices.push({ begin, end: e });
    }
  }
  return slices;
};

const FRAME_CATEGORY = 'cc,benchmark,disabled-by-default-devtools.timeline.frame';
const FIRST_STAGE = 'BeginImplFrameToSendBeginMainFrame';
/** The stages after the first, in Chromium's order (`compositor_frame_reporter.cc`, Chromium 153.0.8010.12). */
const STAGE_ORDER = [
  'SendBeginMainFrameToCommit',
  'Commit',
  'EndCommitToActivation',
  'Activation',
  'EndActivateToSubmitCompositorFrame',
  'SubmitCompositorFrameToPresentationCompositorFrame',
];

/**
 * Every frame-category async slice of one process by id, paired like `asyncSlices` per id and name, and per id the
 * times at which two same-name events of one phase coincide: there the array order alone decides the pairing.
 *
 * @param {readonly TraceEvent[]} events
 * @param {number} pid
 * @returns {{ tracks: Map<string, { name: string, begin: number, end: number }[]>, ties: Map<string, number[]>,
 *   reporters: Map<string, TraceEvent[]> }} `reporters` = every frame-category `PipelineReporter` begin and end per id,
 *   paired or not
 */
const frameTracks = (events, pid) => {
  /** @type {Map<string, { name: string, begin: number, end: number }[]>} */
  const tracks = new Map();
  /** @type {Map<string, number[]>} */
  const ties = new Map();
  /** @type {Map<string, TraceEvent[]>} */
  const reporters = new Map();
  const seen = new Set();
  const own = events.filter(
    (e) => e.pid === pid && e.cat === FRAME_CATEGORY && (e.ph === 'b' || e.ph === 'e'),
  );
  for (const e of own) {
    const key = JSON.stringify([asyncId(e), e.name, e.ph, e.ts]);
    if (seen.has(key)) ties.set(asyncId(e), [...(ties.get(asyncId(e)) ?? []), e.ts]);
    seen.add(key);
    if (e.name === 'PipelineReporter')
      reporters.set(asyncId(e), [...(reporters.get(asyncId(e)) ?? []), e]);
  }
  const names = new Set(own.filter((e) => e.ph === 'b').map((e) => e.name));
  for (const name of names)
    for (const { begin, end } of asyncSlices(
      events.filter((e) => e.cat === FRAME_CATEGORY),
      name,
      pid,
    )) {
      const key = asyncId(begin);
      const list = tracks.get(key) ?? [];
      list.push({ name, begin: begin.ts, end: end.ts });
      tracks.set(key, list);
    }
  return { tracks, ties, reporters };
};

/**
 * A reporter's end, repairing Chrome's export (c2r R9a): its root begins at the frame time while its stages begin at
 * the controller's clock, and when a stage is still open as the root begins the timestamp-sorted export swaps the two
 * end names, so the reporter "ends" at that stage's end and the stage at the presentation — the first stage or the
 * second, both witnessed. The whole witnessed shape alone is repaired: exactly one slice of the id open across the
 * reporter's apparent span, a pipeline stage; any other inversion reads `null` (unrepairable). An end the stage shares
 * is no inversion.
 *
 * @param {{ name: string, begin: number, end: number }[]} track the id's frame-category slices
 * @param {readonly TraceEvent[]} reporterEvents the id's `PipelineReporter` begins and ends, paired or not
 * @param {number} begin
 * @param {number} end
 * @returns {number | null}
 */
const reporterEnd = (track, reporterEvents, begin, end) => {
  const enclosing = track.filter((s) => s.begin <= begin && s.end > end);
  const [outer] = enclosing;
  if (outer === undefined) return end;
  // The chain's starting rank: the first stage precedes the pinned order (-1).
  const first = STAGE_ORDER.indexOf(outer.name);
  if (enclosing.length > 1 || (first < 0 && outer.name !== FIRST_STAGE)) return null;
  // No other reporter event of the id inside the span the repair claims: the reporter's own exported end aside.
  let ownEnd = false;
  for (const e of reporterEvents) {
    if (!(e.ts > begin && e.ts < outer.end)) continue;
    if (!ownEnd && e.ph === 'e' && e.ts === end) ownEnd = true;
    else return null;
  }
  // The stages overlapping the span from the apparent end on: the top-level ones (none strictly inside another) must
  // chain from the apparent end to the enclosing stage's end, each where the previous ended,
  // in Chromium's order after the enclosing stage, the last the submission's presentation. Coextensive or crossing
  // stages cannot chain.
  const after = track.filter(
    (s) => s !== outer && s.name !== 'PipelineReporter' && s.end > end && s.begin < outer.end,
  );
  const top = after
    .filter(
      (s) =>
        !after.some(
          (o) =>
            o !== s && o.begin <= s.begin && s.end <= o.end && (o.begin < s.begin || s.end < o.end),
        ),
    )
    .sort((a, b) => a.begin - b.begin || a.end - b.end);
  let cut = end;
  let rank = first;
  for (const s of top) {
    const r = STAGE_ORDER.indexOf(s.name);
    if (s.begin !== cut || r <= rank) return null;
    rank = r;
    cut = s.end;
  }
  return cut === outer.end && rank === STAGE_ORDER.length - 1 ? cut : null;
};

/** @param {readonly TraceEvent[]} events */
const drawMarks = (events) =>
  events
    .flatMap((e) => {
      const m = DRAW.exec(e.name);
      return m === null ? [] : [{ e, seq: Number(m[1]), gen: Number(m[2]) }];
    })
    .sort((a, b) => a.seq - b.seq);

/**
 * Every draw mark with its main frame and its presentation (null = never presented).
 *
 * @param {readonly TraceEvent[]} events
 * @returns {Draw[]}
 */
export const presentedDraws = (events) => {
  const marks = drawMarks(events);
  const first = marks[0];
  if (first === undefined) throw new TraceError('no draw mark');
  const { pid } = first.e;
  const frames = events.filter(
    (e) => e.name === 'ProxyMain::BeginMainFrame' && e.ph === 'X' && e.pid === pid,
  );
  /** @type {Map<number, { state: string, source: string, tree: string, missing: boolean, begin: number, end: number | null, ambiguous: boolean }[]>} */
  const reporters = new Map();
  const { tracks, ties, reporters: reporterEvents } = frameTracks(events, pid);
  for (const { begin, end } of asyncSlices(events, 'PipelineReporter', pid)) {
    const report = begin.args?.frame_reporter ?? begin.args?.chrome_frame_reporter;
    const sequence = Number(report?.frame_sequence);
    const repaired = reporterEnd(
      tracks.get(asyncId(begin)) ?? [],
      reporterEvents.get(asyncId(begin)) ?? [],
      begin.ts,
      end.ts,
    );
    const list = reporters.get(sequence) ?? [];
    list.push({
      state: String(report?.state),
      source: String(report?.frame_source),
      tree: String(report?.layer_tree_host_id),
      missing:
        report?.has_missing_content === true ||
        report?.checkerboarded_needs_raster === true ||
        report?.checkerboarded_needs_record === true,
      begin: begin.ts,
      end: repaired,
      ambiguous: (ties.get(asyncId(begin)) ?? []).some(
        (ts) => ts >= begin.ts && ts <= Math.max(end.ts, repaired ?? end.ts),
      ),
    });
    reporters.set(sequence, list);
  }
  /** Every (frame source, layer tree) the draws join: one per trial, else the join is ambiguous. */
  const pairs = new Set();
  const draws = marks.map(({ e, seq, gen }) => {
    const hosts = frames.filter(
      (f) => f.tid === e.tid && f.ts <= e.ts && e.ts <= f.ts + (f.dur ?? 0),
    );
    if (hosts.length !== 1)
      throw new TraceError(`draw ${String(seq)} lies in ${String(hosts.length)} main frames`);
    const beginFrame = Number(/** @type {TraceEvent} */ (hosts[0]).args?.begin_frame_id);
    const own = reporters.get(beginFrame);
    if (own === undefined || own.length === 0)
      throw new TraceError(`main frame ${String(beginFrame)} has no frame reporter`);
    // An ambiguous chain refuses rather than guesses (scientist-2 r4 D2); none seen in any trace.
    if (new Set(own.map((r) => r.source)).size > 1)
      throw new TraceError(`main frame ${String(beginFrame)} reporters span several frame sources`);
    const shown = own.filter((r) => r.state === 'STATE_PRESENTED_ALL');
    if (shown.length > 1)
      throw new TraceError(`main frame ${String(beginFrame)} has several presented reporters`);
    for (const r of own) pairs.add(`${r.source}/${r.tree}`);
    const presented = shown[0];
    if (presented?.ambiguous === true)
      throw new TraceError(`frame ${String(beginFrame)} reporter pairing is ambiguous`);
    const end = presented === undefined ? null : presented.end;
    if (presented !== undefined && end === null)
      throw new TraceError(`frame ${String(beginFrame)} reporter inverted without its stage chain`);
    if (presented?.missing === true)
      throw new TraceError(`main frame ${String(beginFrame)} presented with missing content`);
    if (end !== null && end < e.ts)
      throw new TraceError(`draw ${String(seq)} presented before its mark`);
    return { seq, gen, mark: e.ts, beginFrame, presented: end };
  });
  if (pairs.size > 1) throw new TraceError('draws join several frame sources or layer trees');
  // One presentation shows one canvas state: of draws presented in one physical frame, the last
  // drawn is what showed; an earlier generation overwritten before that frame never showed
  // (scientist-2 r4 D2). One vsync's reporters can stamp it a µs apart (main frames 1175 and 1176
  // of a saved focus pan: 1 µs), so presentations within `FRAME_TOLERANCE` are one frame.
  const byTime = draws
    .filter((d) => d.presented !== null)
    .sort((a, b) => /** @type {number} */ (a.presented) - /** @type {number} */ (b.presented));
  /** @type {Set<number>} */
  const overwritten = new Set();
  for (let i = 0; i < byTime.length;) {
    let j = i + 1;
    const start = /** @type {number} */ (/** @type {Draw} */ (byTime[i]).presented);
    while (
      j < byTime.length &&
      /** @type {number} */ (/** @type {Draw} */ (byTime[j]).presented) - start <= FRAME_TOLERANCE
    )
      j++;
    const frame = byTime.slice(i, j);
    const kept = Math.max(...frame.map((d) => d.seq));
    for (const d of frame) if (d.seq !== kept) overwritten.add(d.seq);
    i = j;
  }
  const shownDraws = draws.map((d) => (overwritten.has(d.seq) ? { ...d, presented: null } : d));
  // `seq` is the page's draw counter, so seq order must be draw (mark) order, and a later draw can
  // never present before an earlier one; `firstPresented`'s seq lookup rests on both.
  const chronological = [...shownDraws].sort((a, b) => a.mark - b.mark);
  let previous = -Infinity;
  for (const [i, d] of chronological.entries()) {
    const prior = chronological[i - 1];
    if (prior !== undefined && prior.seq > d.seq)
      throw new TraceError(`draw ${String(d.seq)} marked after draw ${String(prior.seq)}`);
    if (d.presented === null) continue;
    if (d.presented < previous)
      throw new TraceError(`presentations out of order at draw ${String(d.seq)}`);
    previous = d.presented;
  }
  return shownDraws;
};

/** The clock-map anchors: marks the page emits with an explicit `startTime` (P3). */
export const CLOCK_MAP = /** @type {const} */ (['budget:clock-map:start', 'budget:clock-map:end']);

/**
 * The page → trace clock map (P3, scientist-2 r5 E5): µs to add to a page `performance` time
 * (ms × 1000) to land on the trace clock, the midpoint of the two clock-map anchors' offsets
 * (`ts − startTime × 1000`), and their spread. A mark given an explicit `startTime` is stamped
 * `timeOrigin + startTime` on the trace; a default mark reads its page time and its trace time
 * apart, so a pause between the two reads skews it — default marks never define the map.
 *
 * @param {readonly TraceEvent[]} events
 * @returns {{ offset: number, spread: number }}
 */
export const clockMap = (events) => {
  const offsets = CLOCK_MAP.map((name) => {
    const found = events.filter((e) => e.name === name);
    const start = found[0]?.args?.data?.startTime;
    if (found.length === 0) throw new TraceError(`no ${name} mark`);
    if (found.length > 1) throw new TraceError(`${String(found.length)} ${name} marks`);
    if (typeof start !== 'number' || !Number.isFinite(start))
      throw new TraceError(`${name} carries no startTime`);
    return { offset: /** @type {TraceEvent} */ (found[0]).ts - start * 1000, pid: found[0]?.pid };
  });
  const [first, last] =
    /** @type {[{ offset: number, pid: number }, { offset: number, pid: number }]} */ (offsets);
  if (first.pid !== last.pid) throw new TraceError('clock-map marks in several processes');
  return {
    offset: (first.offset + last.offset) / 2,
    spread: Math.abs(last.offset - first.offset),
  };
};

/**
 * The renderer's `EventLatency` slices of one event type, begin ascending.
 *
 * @param {readonly TraceEvent[]} events
 * @param {string} type
 * @returns {{ begin: number, end: number }[]}
 */
export const eventLatencies = (events, type) => {
  const pid = drawMarks(events)[0]?.e.pid ?? events.find((e) => e.name === CLOCK_MAP[0])?.pid;
  if (pid === undefined) throw new TraceError('no draw mark');
  return asyncSlices(events, 'EventLatency', pid)
    .filter(({ begin }) => begin.args?.event_latency?.event_type === type)
    .map(({ begin, end }) => ({ begin: begin.ts, end: end.ts }))
    .sort((a, b) => a.begin - b.begin);
};

/**
 * The first presented draw of a view generation.
 *
 * @param {readonly Draw[]} draws
 * @param {number} gen
 * @returns {Draw & { presented: number }}
 */
export const firstPresented = (draws, gen) => {
  // `seq` order, whatever order the caller holds them in (the contract's tie-break).
  const draw = [...draws]
    .sort((a, b) => a.seq - b.seq)
    .find((d) => d.gen === gen && d.presented !== null);
  if (draw === undefined) throw new TraceError(`generation ${String(gen)} never presented`);
  return /** @type {Draw & { presented: number }} */ (draw);
};
