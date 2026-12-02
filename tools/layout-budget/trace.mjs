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
 * @typedef {{ name: string, ph: string, ts: number, dur?: number, pid: number, tid: number,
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
  /** @type {Map<number, { state: string, source: string, tree: string, missing: boolean, end: number }[]>} */
  const reporters = new Map();
  for (const { begin, end } of asyncSlices(events, 'PipelineReporter', pid)) {
    const report = begin.args?.frame_reporter ?? begin.args?.chrome_frame_reporter;
    const sequence = Number(report?.frame_sequence);
    const list = reporters.get(sequence) ?? [];
    list.push({
      state: String(report?.state),
      source: String(report?.frame_source),
      tree: String(report?.layer_tree_host_id),
      missing:
        report?.has_missing_content === true ||
        report?.checkerboarded_needs_raster === true ||
        report?.checkerboarded_needs_record === true,
      end: end.ts,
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
    if (presented?.missing === true)
      throw new TraceError(`main frame ${String(beginFrame)} presented with missing content`);
    if (presented !== undefined && presented.end < e.ts)
      throw new TraceError(`draw ${String(seq)} presented before its mark`);
    return { seq, gen, mark: e.ts, beginFrame, presented: presented?.end ?? null };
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
