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

/** @param {readonly number[]} xs @param {number} q */
export const quantile = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))] ?? Number.NaN;
};

/** @param {number} i @param {number} steps */
export const quarterOf = (i, steps) => 1 + Math.floor((3 * i) / steps);

/** @param {readonly string[]} foci */
const sweeps = (foci) =>
  foci.flatMap((focus) =>
    ['in', 'out'].flatMap((way) =>
      QUARTERS.map((quarter) => ({ phase: `zoom ${focus} ${way} Q${String(quarter)}`, quarter })),
    ),
  );

/** The tool's first form: no run was ever refused. @param {Drive} _drive @param {{ rounds: number, foci: readonly string[], styled: boolean }} _plan @returns {string[]} */
export const incomplete = (_drive, _plan) => (void STYLE_FRAMES, []);

/** Its first grading: a whole sweep's median, and an absent phase left out. @param {readonly Frame[]} frames @param {readonly string[]} [foci] @returns {Reading[]} */
export const grade = (frames, foci = FOCI) => [
  ...sweeps(foci).flatMap(({ phase }) => {
    const sweep = frames.filter((f) => f.phase.startsWith(phase.slice(0, -2)));
    const own = sweep.map((f) => f.gl - f.at);
    return frames.some((f) => f.phase === phase)
      ? [{ name: `rebuild ${phase}`, holds: quantile(own, 0.5) <= REBUILD_MS, detail: '' }]
      : [];
  }),
  // One percentile over every kind.
  {
    name: 'callback',
    holds: quantile(frames.map((f) => f.end - f.at), 0.95) <= REFRESH_MS,
    detail: '',
  },
];

/** Its first control: the failing names alone, on the page as it ran. @param {Drive} drive @param {Plant} plant @param {readonly string[]} foci @param {typeof grade} [reader] @returns {string[]} */
export const controlFaults = (drive, plant, foci, reader = grade) => {
  const failing = reader(drive.frames, foci).filter((r) => !r.holds).map((r) => r.name);
  const due = plant.before > 0 ? /^rebuild /u : /^callback zoom$/u;
  return failing.some((name) => due.test(name)) && (plant.before > 0 || failing.length === 1)
    ? []
    : ['did not fire'];
};
