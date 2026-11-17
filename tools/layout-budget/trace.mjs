/**
 * @typedef {{name: string, ph: string, pid: number, tid: number, ts: number, cat?: string,
 * dur?: number, id2?: {local: string}, args?: {data?: {startTime: number}, begin_frame_id?: number,
 * frame_reporter?: {frame_sequence: number, frame_source?: number, layer_tree_host_id?: number,
 * has_missing_content?: boolean, checkerboarded_needs_raster?: boolean, checkerboarded_needs_record?: boolean,
 * state: string}, event_latency?: {event_type: string}}}} TraceEvent
 * @typedef {{seq: number, gen: number, mark: number, beginFrame: number, presented: number | null}} Draw
 */
export const FRAME_TOLERANCE = 0;

export class TraceError extends Error {
  constructor(message = 'trace') {
    super(message);
    this.name = 'TraceError';
  }
}
/** @param {TraceEvent[]} _events @returns {Draw[]} */
export function presentedDraws(_events) {
  return [];
}
export const CLOCK_MAP = ['budget:clock-map:start', 'budget:clock-map:end'];
/** @param {TraceEvent[]} _events */
export function clockMap(_events) {
  return { offset: NaN, spread: NaN };
}
/** @param {TraceEvent[]} _events @param {string} _type @returns {{begin: number, end: number}[]} */
export function eventLatencies(_events, _type) {
  return [];
}
/** @param {Draw[]} _draws @param {number} _gen @returns {Draw} */
export function firstPresented(_draws, _gen) {
  return { seq: -1, gen: -1, mark: -1, beginFrame: -1, presented: null };
}
