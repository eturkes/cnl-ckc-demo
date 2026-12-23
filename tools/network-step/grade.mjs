// U7's reader (`.agent/contracts/g4d.md` `### U7 as graded`), pure: whether a run is whole, whether a control fired, and
// the readings `tools/network-step.mjs` prints.

/** @typedef {{ before: number, after: number }} Plant the busy work (ms) a control adds before a callback's first GL call and after its last */
/** @typedef {{ gen: number, p: number, route: string }} Motion the adapter's own record of the frame: the budget page's generation, the move's progress, the geometry route */
/** @typedef {{ phase: string, round: number, at: number, gl: number, sent: number, end: number, bytes: number, vertices: number, spins: { from: number, to: number }[], motion: Motion | null }} Frame one drawn callback: its start, first GL call, last GL call and end (ms), the bytes it uploaded, the corners it drew, the busy work planted in it, the record P1 kept of it */
/** @typedef {{ frames: Frame[], draws: number, steps: number, moves: { id: string, gen: number }[], upheavals: string[] }} Drive one run's frames, the draws P1 counted meanwhile, a sweep's steps, the moves it asked for, and what broke the route's premises */
/** @typedef {{ name: string, holds: boolean, detail: string }} Reading */

/** The zoom's fixed points: the canvas centre, the network's hub and a pain anchor. */
export const FOCI = ['centre', 'opioid-therapy', 'chronic-pain'];
export const MOVES = ['acute-pain', 'chronic-pain', 'opioid-therapy'];
/** Style frames a round: at three zooms, two of a highlight and two of the kinds. */
const STYLE_FRAMES = { 'style highlight': 6, 'style kinds': 6 };
const QUARTERS = [1, 2, 3, 4];
const REBUILD_MS = 4;
/** One refresh of a nominal 60 Hz display; no display is read here. */
const REFRESH_MS = 1000 / 60;

/** @param {readonly number[]} xs @param {number} q the order statistic at rank ⌈q·n⌉ */
export const quantile = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.max(0, Math.ceil(q * s.length) - 1)] ?? Number.NaN;
};

/** The quarter of the log range step `i` of `steps` sits in, 1 = beside the fit. @param {number} i @param {number} steps */
export const quarterOf = (i, steps) => 1 + Math.floor((4 * i) / steps);

/** @param {readonly string[]} foci */
const sweeps = (foci) =>
  foci.flatMap((focus) =>
    ['in', 'out'].flatMap((way) =>
      QUARTERS.map((quarter) => ({ phase: `zoom ${focus} ${way} Q${String(quarter)}`, quarter })),
    ),
  );

/**
 * What makes a run no measurement, by name; none = whole. One frame a command, each phase's planned count, each frame's
 * clock in order and drawn by WebGL, no buffer allocated and no context lost after the opening (an allocation binds a
 * framebuffer before the mesh is built, which would read as a short rebuild), and each move seen between its ends: a
 * move that jumps to its end frame costs one frame and says nothing about moving.
 *
 * @param {Drive} drive
 * @param {{ rounds: number, foci: readonly string[], styled: boolean }} plan
 * @returns {string[]}
 */
export const incomplete = (
  { frames, draws, steps, moves, upheavals },
  { rounds, foci, styled },
) => {
  /** @type {Map<string, number>} */
  const planned = new Map();
  for (const { phase, quarter } of sweeps(foci))
    planned.set(
      phase,
      rounds *
        Array.from({ length: steps }, (_, i) => quarterOf(i, steps)).filter((q) => q === quarter)
          .length,
    );
  if (styled)
    for (const [phase, count] of Object.entries(STYLE_FRAMES)) planned.set(phase, rounds * count);
  const graded = frames.filter((f) => /^(?:zoom|style) /u.test(f.phase));
  const counts = [...new Set([...planned.keys(), ...graded.map((f) => f.phase)])].flatMap(
    (phase) => {
      const own = graded.filter((f) => f.phase === phase).length;
      const due = planned.get(phase) ?? 0;
      return own === due ? [] : [`${phase}: ${String(own)} of ${String(due)} frames`];
    },
  );
  const torn = frames.filter(
    (f, i) =>
      !(
        f.at <= f.gl &&
        f.gl <= f.sent &&
        f.sent <= f.end &&
        f.at >= (frames[i - 1]?.end ?? -Infinity)
      ),
  ).length;
  const elsewhere = frames.filter((f) => f.motion?.route !== 'gl').length;
  const asked = styled ? rounds * MOVES.length : 0;
  const moving = moves.flatMap(({ id, gen }) => {
    const own = frames.filter((f) => f.motion?.gen === gen);
    const ps = own.map((f) => f.motion?.p ?? Number.NaN);
    const seen = ps.some((p) => p > 0 && p < 1) && ps.at(-1) === 1;
    return seen && own.every((f) => f.phase === `move ${id}`)
      ? []
      : [
          `move ${id} (generation ${String(gen)}): ${ps.map((p) => p.toFixed(2)).join(', ') || 'no frame'}`,
        ];
  });
  const strays = frames.filter(
    (f) => f.phase.startsWith('move ') && !moves.some(({ gen }) => gen === f.motion?.gen),
  ).length;
  return [
    ...upheavals,
    ...counts,
    ...(draws === frames.length
      ? []
      : [`P1 counted ${String(draws)} draws, the timer ${String(frames.length)}`]),
    ...(torn === 0 ? [] : [`${String(torn)} frames with a clock out of order`]),
    ...(elsewhere === 0 ? [] : [`${String(elsewhere)} frames off the WebGL route`]),
    ...(moves.length === asked ? [] : [`${String(moves.length)} of ${String(asked)} moves`]),
    ...moving,
    ...(strays === 0 ? [] : [`${String(strays)} move frames of no move asked for`]),
  ];
};

/**
 * U7's two predicates over a whole run's frames: the median rebuild at most 4 ms in every (focus, direction, quarter of
 * the range), where a rebuild runs from the callback's start to its first GL call and so holds the geometry's build and
 * all before it — a whole sweep's median would hide the quarter beside the fit, where most of the network shows; and
 * the 99th percentile of the whole callback inside one nominal 60 Hz refresh, over the zoom frames, the style frames
 * and the move frames apart. Both are this run's own order statistics, no estimate of another run's.
 *
 * @param {readonly Frame[]} frames
 * @param {readonly string[]} [foci] the fixed points the drive swept
 * @returns {Reading[]}
 */
export const grade = (frames, foci = FOCI) => {
  /**
   * @param {string} name
   * @param {readonly Frame[]} own
   * @param {(f: Frame) => number} cost
   * @param {number} q
   * @param {number} bound
   * @returns {Reading}
   */
  const reading = (name, own, cost, q, bound) => {
    const xs = own.map(cost);
    const graded = quantile(xs, q);
    const rounds = [...new Set(own.map((f) => f.round))].map((round) =>
      quantile(own.filter((f) => f.round === round).map(cost), 0.5).toFixed(1),
    );
    return {
      name,
      holds: graded <= bound,
      detail:
        xs.length === 0
          ? 'no frame'
          : `${q === 0.5 ? 'median' : `p${String(q * 100)}`} ${graded.toFixed(2)} ms, bound ${bound.toFixed(2)}; median ${quantile(xs, 0.5).toFixed(2)} (by round ${rounds.join(', ')}), p90 ${quantile(xs, 0.9).toFixed(2)}, max ${Math.max(...xs).toFixed(2)}, ${String(xs.filter((x) => x > bound).length)} of ${String(xs.length)} frames over the bound`,
    };
  };
  return [
    ...sweeps(foci).map(({ phase }) =>
      reading(
        `rebuild ${phase}`,
        frames.filter((f) => f.phase === phase),
        (f) => f.gl - f.at,
        0.5,
        REBUILD_MS,
      ),
    ),
    ...['zoom', 'style', 'move'].map((kind) =>
      reading(
        `callback ${kind}`,
        frames.filter((f) => f.phase.startsWith(`${kind} `)),
        (f) => f.end - f.at,
        0.99,
        REFRESH_MS,
      ),
    ),
  ];
};

/**
 * What keeps a control from firing, by name; none = it fired. Its sweeps must be whole; the plant must sit in every
 * frame, once, for its whole length and on its own side of the GL calls; the frames as measured must fail every reading
 * it reaches; and the frames cut to the plant alone must fail those readings and no other. A page that is slow by itself
 * then neither fires a control nor stops one: its miss belongs to the graded rounds.
 *
 * @param {Drive} drive one round of sweeps about `foci`
 * @param {Plant} plant one side alone
 * @param {readonly string[]} foci
 * @param {typeof grade} [reader] what the control proves can refuse
 * @returns {string[]}
 */
export const controlFaults = (drive, plant, foci, reader = grade) => {
  const cut = incomplete(drive, { rounds: 1, foci, styled: false });
  if (cut.length > 0) return cut;
  const frames = drive.frames.filter((f) => f.phase.startsWith('zoom '));
  const early = plant.before > 0;
  const length = early ? plant.before : plant.after;
  const misplaced = frames.filter(({ spins: [spin, ...rest], ...f }) => {
    if (spin === undefined || rest.length > 0 || spin.to - spin.from < length) return true;
    return early ? spin.from < f.at || spin.to > f.gl : spin.from < f.sent || spin.to > f.end;
  });
  if (misplaced.length > 0)
    return [
      `the plant sits wrong in ${String(misplaced.length)} of ${String(frames.length)} frames`,
    ];
  /** @param {readonly Frame[]} own the failing readings a round of sweeps has frames for */
  const failing = (own) =>
    reader(own, foci).flatMap((r) =>
      r.holds || /^callback (?:style|move)$/u.test(r.name) ? [] : [r.name],
    );
  const due = early ? sweeps(foci).map(({ phase }) => `rebuild ${phase}`) : ['callback zoom'];
  const raw = failing(frames);
  const alone = failing(
    frames.map((f) => {
      const { from = 0, to = 0 } = f.spins[0] ?? {};
      const within = (/** @type {number} */ t) => Math.min(to, Math.max(from, t));
      return { ...f, at: within(f.at), gl: within(f.gl), sent: within(f.sent), end: within(f.end) };
    }),
  );
  return [
    ...due.flatMap((name) => (raw.includes(name) ? [] : [`${name} passed`])),
    ...due.flatMap((name) => (alone.includes(name) ? [] : [`${name} passed on the plant alone`])),
    ...alone.flatMap((name) => (due.includes(name) ? [] : [`${name} failed on the plant alone`])),
  ];
};
