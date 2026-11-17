// Independent test-branch reference; consumes Chrome events, never renderer internals.
/**
 * @typedef {{name: string, ph: string, pid: number, tid: number, ts: number, cat?: string,
 * dur?: number, id2?: {local: string}, args?: {data?: {startTime: number}, begin_frame_id?: number,
 * frame_reporter?: {frame_sequence: number, frame_source?: number, state: string}, event_latency?: {event_type: string}}}} TraceEvent
 * @typedef {{seq: number, gen: number, mark: number, beginFrame: number, presented: number | null}} Draw
 */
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
      const match = /^budget:draw:(\d+):(\d+)$/.exec(event.name);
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
  const reporters = pairs(events, 'PipelineReporter');
  return draws.map(({ event, seq, gen }) => {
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
    return {
      seq,
      gen,
      mark: event.ts,
      beginFrame: n,
      presented: all[0]?.end.ts ?? null,
    };
  });
}

/** @param {TraceEvent[]} events */
export function clockOffset(events) {
  const sync = events
    .filter((event) => event.name === 'budget:sync')
    .sort((a, b) => a.ts - b.ts)[0];
  if (!sync) throw new TraceError('no sync mark');
  return sync.ts - /** @type {number} */ (sync.args?.data?.startTime) * 1000;
}

/** @param {TraceEvent[]} events @param {string} type @returns {{begin: number, end: number}[]} */
export function eventLatencies(events, type) {
  const pid =
    marks(events)[0]?.event.pid ??
    events.filter((event) => event.name === 'budget:sync').sort((a, b) => a.ts - b.ts)[0]?.pid;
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
