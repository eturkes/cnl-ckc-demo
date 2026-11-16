// tester-11 red witness only; MAIN merges tests, never this stub.
import { fullFrame, metrics, anchors } from '../../tests/support/network-layout-oracle.js';
export const METRICS = metrics;
export const ANCHORS: string[] = anchors;
export const labelWidth = (): number => 0;
export const labelHeight = (): number => 0;
export const boxOf = (): { left: number; right: number; top: number; bottom: number } => ({
  left: 0,
  right: 0,
  top: 0,
  bottom: 0,
});
export const overlaps = (): boolean => false;
export const sep = (): number => 0;
export const byPriority = (): number => 0;
export const reveals = (nodes: { id: string }[]): { id: string; reveal: number }[] =>
  nodes.map((n) => ({ id: n.id, reveal: 0 }));
export const frameFull = fullFrame;
