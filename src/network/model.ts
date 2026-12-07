// The network page's model (.agent/contracts/g5.md M1–M9). STUB: the red witness's present-but-wrong
// implementation.

import type {
  DocumentKind,
  LayoutAsset,
  NetworkAsset,
  NetworkConcept,
  NetworkScene,
  NetworkStatement,
  NetworkSupersession,
} from './asset.ts';
import type { NetworkCanvasView } from './canvas.ts';

export class NetworkDataError extends Error {
  override readonly name = 'NetworkDataError';
}

export const DOCUMENT_KINDS = ['recommendation', 'implementation', 'supporting'] as const;
export const PAINS = ['acute-pain', 'subacute-pain', 'chronic-pain'] as const;
export type PainId = (typeof PAINS)[number];

export type ViewSpec =
  | { readonly kind: 'pain'; readonly pain: PainId }
  | { readonly kind: 'full' }
  | { readonly kind: 'concept'; readonly concept: string }
  | { readonly kind: 'rule'; readonly sentence: string }
  | { readonly kind: 'trace'; readonly lines: readonly number[] }
  | { readonly kind: 'boundaries' };

export interface RuleRef {
  readonly sentence: string;
  readonly document: string;
  readonly number: number;
  readonly text: string;
  readonly starts: readonly string[];
}

export interface Relation {
  readonly id: string;
  readonly form: 'line' | 'loop';
  readonly source: string | null;
  readonly target: string;
  readonly reading: string;
  readonly kind: DocumentKind;
  readonly superseded: NetworkSupersession | null;
  readonly scope: boolean;
  readonly rules: readonly RuleRef[];
}

export interface StatementView {
  readonly id: string;
  readonly form: NetworkStatement['form'];
  readonly sentence: string;
  readonly document: string;
  readonly number: number;
  readonly text: string;
  readonly kind: DocumentKind;
  readonly concepts: readonly string[];
}

export interface ExampleView {
  readonly sentence: string;
  readonly document: string;
  readonly number: number;
  readonly text: string;
  readonly kind: DocumentKind;
  readonly items: readonly string[];
}

export interface NetworkView {
  readonly relations: readonly Relation[];
  readonly statements: readonly StatementView[];
  readonly examples: readonly ExampleView[];
  readonly focus: string | null;
  readonly subject: string | null;
}

export interface NetworkIndex {
  readonly asset: NetworkAsset;
}

export interface SearchResult {
  readonly concepts: readonly NetworkConcept[];
  readonly total: number;
  readonly examples: readonly ExampleView[];
}

export const readNetwork = (value: unknown): NetworkAsset => value as NetworkAsset;
export const readLayout = (value: unknown): LayoutAsset => value as LayoutAsset;
export const sceneOf = (network: NetworkAsset, layout: LayoutAsset): NetworkScene | null => ({
  network,
  layout,
});
export const indexNetwork = (asset: NetworkAsset): NetworkIndex => ({ asset });
export const viewOf = (
  _index: NetworkIndex,
  _spec: ViewSpec,
  _kinds: ReadonlySet<DocumentKind>,
): NetworkView | null => ({
  relations: [],
  statements: [],
  examples: [],
  focus: null,
  subject: null,
});
export const canvasOf = (
  _spec: ViewSpec,
  _view: NetworkView,
  _scene: NetworkScene,
): NetworkCanvasView | null => null;
export const searchNetwork = (
  _index: NetworkIndex,
  _query: string,
  _limit: number,
): SearchResult => ({
  concepts: [],
  total: 0,
  examples: [],
});
