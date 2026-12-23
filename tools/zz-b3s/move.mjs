// b3s red witness: today's B3 + B4 grader under the split's interface — one endpoint (the first presented draw of the
// focus generation), no motion record read, no clock, no anchor.
export class MoveError extends Error {
  /** @override */
  name = 'MoveError';
}
export const CLOCK = Object.freeze({ hold: 0, span: 300, cap: 1 });
export const MOVER_CLOCKS = Object.freeze({ frozen: CLOCK, long: CLOCK, unfinished: CLOCK });
export const MOVER_LIES = Object.freeze({ stale: CLOCK, early: CLOCK });
export const progressAt = () => 1;
export const eased = () => 1;
export const motionFaults = () => [];
export const TAIL = 0;
export const moveEnds = ({ draws, gen }) => {
  const first = [...draws].sort((a, b) => a.seq - b.seq).find((d) => d.gen === gen && d.presented !== null);
  if (first === undefined) throw new MoveError(`content: generation ${String(gen)} never drawn`);
  return { onset: first.presented, finish: first.presented, missing: null, first: first.presented };
};
export const radiusOf = () => 5;
export const placesOf = (nodes) => new Map(nodes.map((n) => [n.id, { x: n.x, y: n.y }]));
export const inFrame = () => true;
export const placeAt = (_from, to) => to;
export const displacementOf = (id, from, to, dpr) => {
  const [a, b] = [from.get(id), to.get(id)];
  return a === undefined || b === undefined ? 0 : Math.hypot(b.x - a.x, b.y - a.y) * dpr;
};
export const anchorOf = (from, to, _canvas, dpr) => {
  const [id] = to.keys();
  return { id, displacement: displacementOf(id, from, to, dpr) };
};
export const heldFrames = (records, gen) => {
  const last = records.filter((r) => r.gen === gen).at(-1) ?? null;
  return { prior: last, before: last, onset: last, interior: last, end: last };
};
