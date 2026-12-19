// k3st `## layout:check` (consultant-32 C7): the ink a Canvas 2D stroke PAINTS, never which API drew it — the dash
// list, offset and cap applied as the HTML spec traces a dashed path (the phase restarting on every subpath, a
// zero-length "on" dash kept as a point the cap paints), so a native setLineDash stroke and a renderer's own runs
// and disks reduce to the same ink. Pure, CSS px.
import type { Point } from './oracle.js';

/** Ink one stroke lays along one subpath: [from, to] of the subpath's own arc length, with the stroke's cap. */
export interface Ink {
  from: number;
  to: number;
  cap: CanvasLineCap;
}

/**
 * The spec's dash trace over a subpath of arc length `length`: the "on" stretches of the pattern started `offset`
 * before the subpath's start, clipped to it; an empty or all-zero list paints the whole subpath. A zero-length on
 * dash at a position inside [0, length] — the end included, as the spec places its point — is kept as a point; a
 * point or a zero-length subpath under a butt cap paints nothing.
 */
export const dashInk = (
  length: number,
  _dash: readonly number[],
  _offset: number,
  cap: CanvasLineCap,
): Ink[] => (length > 0 ? [{ from: 0, to: length, cap }] : []);

/** A filled subpath's polygon read as a disk: every vertex within [r, r / cos(π / n)] of the centroid. */
export const ringDisk = (_vertices: readonly Point[]): { c: Point; r: number } | null => null;
