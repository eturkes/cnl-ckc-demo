// Independent test-branch reference; consumes Chrome events, never renderer internals.
/**
 * @typedef {{name: string, ph: string, pid: number, tid: number, ts: number, cat?: string,
 * dur?: number, id2?: {local: string}, args?: {data?: {startTime: number}, begin_frame_id?: number,
 * frame_reporter?: {frame_sequence: number, frame_source?: number, layer_tree_host_id?: number,
 * has_missing_content?: boolean, checkerboarded_needs_raster?: boolean, checkerboarded_needs_record?: boolean,
 * state: string}, event_latency?: {event_type: string}}}} TraceEvent
 * @typedef {{seq: number, gen: number, mark: number, beginFrame: number, presented: number | null}} Draw
 */
export const FRAME_TOLERANCE = 500;

export class TraceError extends Error {
  constructor(message = 'trace') {
    super(message);
    this.name = 'TraceError';
  }
}

/** @param {TraceEvent[]} events */
function marks(events) {
  return events
    .flatMap((event) => {
      const match = /^budget:draw:(\d+):(-?\d+)$/.exec(event.name);
      return match ? [{ event, seq: Number(match[1]), gen: Number(match[2]) }] : [];
    })
    .sort((a, b) => a.seq - b.seq);
}

// Async local ids belong to a process, not a thread. One name has one FIFO per local id.
/** @param {TraceEvent[]} events @param {string} name */
function pairs(events, name) {
  /** @type {Map<string, TraceEvent[]>} */
  const pending = new Map();
  /** @type {{begin: TraceEvent, end: TraceEvent}[]} */
  const result = [];
  for (const event of [...events]
    .filter((event) => event.name === name)
    .sort((a, b) => a.ts - b.ts)) {
    const local = event.id2?.local;
    if (local === undefined) continue;
    const key = `${event.pid}:${local}`;
    if (event.ph === 'b') {
      const queue = pending.get(key) ?? [];
      queue.push(event);
      pending.set(key, queue);
    } else if (event.ph === 'e') {
      const begin = pending.get(key)?.shift();
      if (begin) result.push({ begin, end: event });
    }
  }
  return result;
}

/** @param {TraceEvent[]} events @returns {Draw[]} */
export function presentedDraws(events) {
  const draws = marks(events);
  if (!draws.length) throw new TraceError('no draw mark');
  for (let i = 1; i < draws.length; i++) {
    const previous = draws[i - 1];
    const next = draws[i];
    if (previous && next && previous.event.ts > next.event.ts)
      throw new TraceError(`draw ${previous.seq} marked after draw ${next.seq}`);
  }
  const reporters = pairs(events, 'PipelineReporter');
  const trialPairs = new Set();
  const result = draws.map(({ event, seq, gen }) => {
    const frames = events.filter(
      (frame) =>
        frame.name === 'ProxyMain::BeginMainFrame' &&
        frame.ph === 'X' &&
        frame.pid === event.pid &&
        frame.tid === event.tid &&
        frame.ts <= event.ts &&
        event.ts <= frame.ts + (frame.dur ?? 0),
    );
    if (frames.length !== 1)
      throw new TraceError(`draw ${seq} lies in ${frames.length} main frames`);
    const n = /** @type {number} */ (frames[0]?.args?.begin_frame_id);
    const relevant = reporters.filter(
      ({ begin }) => begin.pid === event.pid && begin.args?.frame_reporter?.frame_sequence === n,
    );
    if (!relevant.length) throw new TraceError(`main frame ${n} has no frame reporter`);
    const sources = new Set(relevant.map(({ begin }) => begin.args?.frame_reporter?.frame_source));
    if (sources.size > 1)
      throw new TraceError(`main frame ${n} reporters span several frame sources`);
    const all = relevant.filter(
      ({ begin }) => begin.args?.frame_reporter?.state === 'STATE_PRESENTED_ALL',
    );
    if (all.length > 1) throw new TraceError(`main frame ${n} has several presented reporters`);
    for (const { begin } of relevant) {
      const meta = begin.args?.frame_reporter;
      trialPairs.add(JSON.stringify([meta?.frame_source, meta?.layer_tree_host_id]));
    }
    const meta = all[0]?.begin.args?.frame_reporter;
    if (
      meta?.has_missing_content ||
      meta?.checkerboarded_needs_raster ||
      meta?.checkerboarded_needs_record
    )
      throw new TraceError(`main frame ${n} presented with missing content`);
    const presented = all[0]?.end.ts ?? null;
    if (presented !== null && presented < event.ts)
      throw new TraceError(`draw ${seq} presented before its mark`);
    return { seq, gen, mark: event.ts, beginFrame: n, presented };
  });
  if (trialPairs.size > 1) throw new TraceError('draws join several frame sources or layer trees');
  const chronological = result
    .filter((draw) => draw.presented !== null)
    .sort((a, b) => /** @type {number} */ (a.presented) - /** @type {number} */ (b.presented));
  for (let at = 0; at < chronological.length;) {
    const start = /** @type {number} */ (chronological[at]?.presented);
    let end = at + 1;
    while (
      end < chronological.length &&
      /** @type {number} */ (chronological[end]?.presented) - start <= FRAME_TOLERANCE
    )
      end++;
    const group = chronological.slice(at, end);
    const latest = Math.max(...group.map((draw) => draw.seq));
    for (const draw of group) if (draw.seq !== latest) draw.presented = null;
    at = end;
  }
  let last = -Infinity;
  for (const draw of result) {
    if (draw.presented === null) continue;
    if (draw.presented < last)
      throw new TraceError(`presentations out of order at draw ${draw.seq}`);
    last = draw.presented;
  }
  return result;
}

export const CLOCK_MAP = ['budget:clock-map:start', 'budget:clock-map:end'];

/** @param {TraceEvent[]} events */
export function clockMap(events) {
  const anchors = CLOCK_MAP.map((name) => {
    const matches = events.filter((event) => event.name === name);
    if (!matches.length) throw new TraceError(`no ${name} mark`);
    if (matches.length > 1) throw new TraceError(`${matches.length} ${name} marks`);
    const anchor = /** @type {TraceEvent} */ (matches[0]);
    if (!Number.isFinite(anchor.args?.data?.startTime))
      throw new TraceError(`${name} carries no startTime`);
    return anchor;
  });
  if (new Set(anchors.map((anchor) => anchor.pid)).size > 1)
    throw new TraceError('clock-map marks in several processes');
  const offsets = anchors.map(
    (anchor) => anchor.ts - /** @type {number} */ (anchor.args?.data?.startTime) * 1000,
  );
  const first = /** @type {number} */ (offsets[0]);
  const second = /** @type {number} */ (offsets[1]);
  return { offset: (first + second) / 2, spread: Math.abs(first - second) };
}

/** @param {TraceEvent[]} events @param {string} type @returns {{begin: number, end: number}[]} */
export function eventLatencies(events, type) {
  const pid =
    marks(events)[0]?.event.pid ??
    events.find((event) => event.name === 'budget:clock-map:start')?.pid;
  if (pid === undefined) throw new TraceError('no draw mark');
  return pairs(events, 'EventLatency')
    .filter(({ begin }) => begin.pid === pid && begin.args?.event_latency?.event_type === type)
    .map(({ begin, end }) => ({ begin: begin.ts, end: end.ts }))
    .sort((a, b) => a.begin - b.begin);
}

/** @param {Draw[]} draws @param {number} gen @returns {Draw} */
export function firstPresented(draws, gen) {
  const found = [...draws]
    .sort((a, b) => a.seq - b.seq)
    .find((draw) => draw.gen === gen && draw.presented !== null);
  if (!found) throw new TraceError(`generation ${gen} never presented`);
  return found;
}
