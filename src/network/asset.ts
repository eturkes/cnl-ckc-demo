// Tester-only interface fixture; MAIN imports the lane, never this file.
export interface NetworkAsset {
  classes: { id: string; filled: boolean }[];
  concepts: { id: string; label: string; class: string }[];
  lines: { id: string; source: string; target: string }[];
}
export interface LayoutNode {
  id: string;
  x: number;
  y: number;
  label: string[];
  W: number;
  H: number;
  reveal: number;
  degree: number;
  anchor: boolean;
}
export interface LayoutBlock {
  id: string;
  readings: string[][];
  W: number;
  H: number;
}
export interface LayoutAsset {
  nodes: LayoutNode[];
  blocks: LayoutBlock[];
  focus: Record<string, [string, number, number][]>;
}
export interface NetworkScene {
  network: NetworkAsset;
  layout: LayoutAsset;
}
