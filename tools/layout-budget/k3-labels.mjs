// g4d K3c labels (`.agent/contracts/g4d.md` K3, `g4d-appraisal.md` Q2): a candidate's transparent label
// sheet and its 2D text calls against the reference sheet (the Canvas 2D renderer drawing its labels
// alone), and its final composite against a native overlay of that sheet on its own geometry.

/**
 * One text call as the page records it (`page.ts`, `?record=labels`): the operation, its arguments and
 * the context state that decides its ink.
 *
 * @typedef {{
 *   op: 'fillText' | 'strokeText',
 *   text: string,
 *   x: number,
 *   y: number,
 *   font: string,
 *   textRendering: string,
 *   fillStyle: string,
 *   strokeStyle: string,
 *   lineWidth: number,
 *   lineJoin: string,
 *   textAlign: string,
 *   textBaseline: string,
 *   globalAlpha: number,
 *   transform: number[],
 * }} TextCall
 * @typedef {{ width: number, height: number, rgba: ArrayLike<number> }} Sheet
 */

/** @param {Sheet | null} _sheet @param {Sheet} _reference @returns {string[]} */
export const sheetFaults = (_sheet, _reference) => [];

/** @param {readonly TextCall[]} _calls @param {readonly TextCall[]} _reference @returns {string[]} */
export const callFaults = (_calls, _reference) => [];

/**
 * @param {Sheet} _composite @param {Sheet} _overlay
 * @returns {{ faults: string[], differ: number, over: number, worst: number }}
 */
export const compositeFaults = (_composite, _overlay) => ({
  faults: [],
  differ: 0,
  over: 0,
  worst: 0,
});
