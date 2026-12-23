// A hand-made clinical-network scene for the renderer's pure modules: five concepts (one anchor, one unfilled class, one
// without a class), a fan of three kinds run both ways, and a line outside it.
import type { NetworkScene } from '../../src/network/asset';

const line = (
  id: string,
  source: string,
  target: string,
  kind: 'recommendation' | 'implementation' | 'supporting',
  superseded = false,
) => ({ id, source, target, kind, superseded, guarded: superseded, reading: id, occurrences: [] });
const node = (id: string, x: number, y: number, reveal: number) => ({
  ...{ id, x, y, reveal, label: [id], W: 40, H: 19, degree: 1, component: 0 },
});

export const scene = (): NetworkScene => ({
  network: {
    schemaVersion: 1,
    envelope: {},
    classes: [
      { id: 'condition', filled: true },
      { id: 'opioid', filled: true },
      { id: 'odd', filled: false },
    ],
    concepts: [
      { id: 'acute-pain', label: 'acute-pain', class: 'condition' },
      { id: 'b', label: 'b', class: 'opioid' },
      { id: 'c', label: 'c', class: 'condition' },
      { id: 'd', label: 'd', class: 'odd' },
      { id: 'e', label: 'e', class: null },
    ],
    lines: [
      line('l0', 'acute-pain', 'b', 'recommendation'),
      line('l1', 'b', 'acute-pain', 'implementation', true),
      line('l2', 'acute-pain', 'b', 'supporting'),
      line('l3', 'b', 'c', 'supporting'),
      line('l4', 'd', 'e', 'recommendation'),
    ],
    loops: [],
  },
  layout: {
    schemaVersion: 1,
    envelope: { digest: '', parts: {}, network: {} },
    nodes: [
      node('acute-pain', 0, 0, 0),
      node('b', 400, 0, 0.2),
      node('c', 400, 300, 0.6),
      node('d', 0, 300, 0.8),
      node('e', 200, 600, 0.9),
    ],
    blocks: [{ id: 'b', readings: [['one'], ['two', 'three']], W: 60, H: 50 }],
    focus: {},
  },
});
