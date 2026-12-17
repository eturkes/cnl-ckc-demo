// c2i stub (red witness): every export wrong.
/** @typedef {{ x: number, y: number, id: number }} TouchPoint */
/** @typedef {{ start: TouchPoint[], moves: TouchPoint[][] }} Plan */
export const NEAR_SPAN = 0;
/** @param {number} period */
export const stepOf = (period) => period;
/** @param {{ x: number, y: number }} _from @param {{ x: number, y: number }} _to @param {number} _speed @param {number} _step @returns {Plan} */
export const panPlan = (_from, _to, _speed, _step) => ({ start: [], moves: [] });
/** @param {{ x: number, y: number }} _c @param {number} _scale @param {number} _speed @param {number} _step @returns {Plan} */
export const pinchPlan = (_c, _scale, _speed, _step) => ({ start: [], moves: [] });
/** @param {unknown} _leg @param {number} _period @returns {Plan} */
export const legPlan = (_leg, _period) => ({ start: [], moves: [] });
/** @param {Plan} _plan @param {unknown} _deps */
export const play = async (_plan, _deps) => ({ steps: 0, late: 0, worst: 0 });
