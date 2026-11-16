// tester-11 present-but-wrong G8 witness; never merge this stub into MAIN.
import {
  frame,
  type FocusInput,
  type FocusView,
} from '../../tests/support/network-layout-focus-oracle.js';
export const FOCUS_SEED = 1;
export const FOCUS_ROUNDS = 1;
export class FocusError extends Error {
  override name = 'FocusError';
}
export const seeded = <T>(_seed: number, run: () => T): T => run();
export const directionEdges = (): [string, string][] => [];
export const layoutFocus = (input: FocusInput): FocusView => ({
  subject: input.subject,
  nodes: input.ids.map((id) => ({ id, x: 0, y: 0 })),
});
// The wrong frame is retained at 2f1275e; this independent adapter permits asset positive controls.
export const frameFocus = frame;
