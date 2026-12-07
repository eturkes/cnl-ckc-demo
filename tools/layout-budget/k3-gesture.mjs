// g4d K3d gesture states (`.agent/contracts/g4d.md` K3, `g4d-appraisal.md` Q3): the camera a touch script
// lands on, predicted from the pointer events as the page received them under `g4.md`'s input clause —
// one pointer drags to pan, two pinch about their midpoint, all clamped — never from the arm's report.

/** A pointer event as the page logs it, in canvas CSS px. @typedef {{ type: 'down' | 'move' | 'up', id: number, x: number, y: number }} PointerSample */
/** @typedef {{ zoom: number, pan: { x: number, y: number } }} Camera */

/** A single pointer moves nothing until it has travelled this far from its touch-down (`g4.md`: a tap is < 6 px). */
export const TAP_SLOP = 6;

/**
 * @param {Camera} start
 * @param {{ minZoom: number, maxZoom: number }} _limits
 * @param {readonly PointerSample[]} _events
 * @returns {Camera}
 */
export const gestureCamera = (start, _limits, _events) => ({
  zoom: start.zoom,
  pan: { ...start.pan },
});

/**
 * The pointers still down after a script, by id.
 *
 * @param {readonly PointerSample[]} _events
 * @returns {Map<number, { x: number, y: number }>}
 */
export const pointersDown = (_events) => new Map();
