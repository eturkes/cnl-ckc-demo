export interface TraceEvent {
  name: string;
  ph: string;
  pid: number;
  tid: number;
  ts: number;
  cat?: string;
  dur?: number;
  id2?: { local: string };
  args?: {
    data?: { startTime: number };
    begin_frame_id?: number;
    frame_reporter?: {
      frame_sequence: number;
      frame_source?: number;
      layer_tree_host_id?: number;
      has_missing_content?: boolean;
      checkerboarded_needs_raster?: boolean;
      checkerboarded_needs_record?: boolean;
      state: string;
    };
    event_latency?: { event_type: string };
  };
}
export interface Draw {
  seq: number;
  gen: number;
  mark: number;
  beginFrame: number;
  presented: number | null;
}
export const RENDERER = 741;
export const MAIN_THREAD = 742;
export const COMPOSITOR = 743;
export const OTHER_PROCESS = 900;

export const mark = (seq: number, gen: number, ts: number): TraceEvent => ({
  name: `budget:draw:${seq}:${gen}`,
  cat: 'blink.user_timing',
  ph: 'I',
  pid: RENDERER,
  tid: MAIN_THREAD,
  ts,
  args: { data: { startTime: ts / 1000 - 123 } },
});
export const clockAnchor = (
  anchor: 'start' | 'end',
  ts: number,
  pageMs: number,
  pid = RENDERER,
): TraceEvent => ({
  name: `budget:clock-map:${anchor}`,
  cat: 'blink.user_timing',
  ph: 'I',
  pid,
  tid: MAIN_THREAD,
  ts,
  args: { data: { startTime: pageMs } },
});
export const frame = (id: number, ts: number, dur: number): TraceEvent => ({
  name: 'ProxyMain::BeginMainFrame',
  cat: 'cc,benchmark',
  ph: 'X',
  pid: RENDERER,
  tid: MAIN_THREAD,
  ts,
  dur,
  args: { begin_frame_id: id },
});
export const reporter = (
  id: string,
  n: number,
  state: string,
  begin: number,
  end: number,
  pid = RENDERER,
  frameSource = 4294967296,
): TraceEvent[] => [
  {
    name: 'PipelineReporter',
    cat: 'cc,benchmark,disabled-by-default-devtools.timeline.frame',
    ph: 'b',
    pid,
    tid: COMPOSITOR,
    ts: begin,
    id2: { local: id },
    args: {
      frame_reporter: {
        frame_sequence: n,
        frame_source: frameSource,
        layer_tree_host_id: 1,
        state,
      },
    },
  },
  {
    name: 'PipelineReporter',
    cat: 'cc,benchmark,disabled-by-default-devtools.timeline.frame',
    ph: 'e',
    pid,
    tid: COMPOSITOR + 1,
    ts: end,
    id2: { local: id },
    args: {},
  },
];
export const latency = (
  id: string,
  type: string,
  begin: number,
  end: number,
  pid = RENDERER,
): TraceEvent[] =>
  reporter(id, 0, '', begin, end, pid).map((event, i) => ({
    ...event,
    name: 'EventLatency',
    cat: 'cc,benchmark,input,input.scrolling',
    args: i === 0 ? { event_latency: { event_type: type } } : {},
  }));

// Numeric seq agrees with the page's mark order; input array order is tested separately.
export const simpleTrace = (): { events: TraceEvent[]; expected: Draw[] } => ({
  events: [
    mark(2, 1, 1150),
    frame(67, 1000, 200),
    ...reporter('0x1', 67, 'STATE_PRESENTED_ALL', 900, 1700),
    mark(10, 2, 2150),
    frame(68, 2000, 200),
    ...reporter('0x1', 68, 'STATE_PRESENTED_ALL', 1800, 2800),
  ],
  expected: [
    { seq: 2, gen: 1, mark: 1150, beginFrame: 67, presented: 1700 },
    { seq: 10, gen: 2, mark: 2150, beginFrame: 68, presented: 2800 },
  ],
});

export const translate = (events: TraceEvent[], delta: number): TraceEvent[] =>
  events.map((event) => ({ ...event, ts: event.ts + delta }));
