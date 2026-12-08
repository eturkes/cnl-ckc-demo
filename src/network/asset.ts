// The two network assets as the page reads them: the clinical network (`tools/kb/network.mjs`,
// contract `.agent/contracts/g2.md`) and its build-time layout (`tools/kb/layout.mjs`, `g4.md`).
// Fields the page does not read stay out; the producers own the full shapes.

export type DocumentKind = 'recommendation' | 'implementation' | 'supporting';

export interface NetworkConcept {
  readonly id: string;
  readonly label: string;
  /** A codebook class, or null for the coders' `none`. */
  readonly class: string | null;
}

export interface NetworkClass {
  readonly id: string;
  /** A class with its own fill (`--concept-<id>`); the rest share `--concept-other`. */
  readonly filled: boolean;
}

export interface NetworkLine {
  readonly id: string;
  readonly source: string;
  readonly target: string;
  readonly reading: string;
  readonly kind: DocumentKind;
  readonly superseded: boolean;
  readonly guarded: boolean;
  readonly occurrences: readonly string[];
}

export interface NetworkLoop {
  readonly id: string;
  readonly concept: string;
  readonly reading: string;
  readonly kind: DocumentKind;
  readonly superseded: boolean;
  readonly guarded: boolean;
  readonly occurrences: readonly string[];
}

export type SentenceForm = 'advice' | 'exclusion' | 'grade' | 'eventless' | 'fallback';

export interface NetworkDocument {
  readonly id: string;
  readonly kind: DocumentKind;
}

/** One `% S<n>:` sentence of the bag: its controlled-language text and what the network made of it. */
export interface NetworkSentence {
  readonly document: string;
  readonly sentence: number;
  readonly text: string;
  readonly form: SentenceForm;
  readonly occurrences: readonly string[];
}

export interface NetworkSupersession {
  readonly law: string;
  readonly url: string;
  /** yyyymmdd. */
  readonly date: number;
}

/** One main event of one sentence variant; key `document:sentence#variant@ref(N)`. */
export interface NetworkOccurrence {
  readonly key: string;
  readonly document: string;
  readonly sentence: number;
  readonly kind: DocumentKind;
  readonly bucket: 'line' | 'loop' | 'shared' | 'statement' | 'example';
  readonly reading: string;
  /** The concepts its lines start from; more than one = one rule drawn from each. */
  readonly sources: readonly string[];
  /** Every clause line it owns: what a live proof's lines join against. */
  readonly lines: readonly number[];
  readonly guards: { readonly scope: string | null; readonly supersession: string | null };
  readonly superseded: NetworkSupersession | null;
}

export interface NetworkStatement {
  readonly id: string;
  readonly form: 'statement' | 'eventless' | 'fallback' | 'shared';
  /** `document:sentence`. */
  readonly sentence: string;
  readonly occurrences: readonly string[];
  readonly concepts: readonly string[];
  readonly document: string | null;
}

export interface NetworkExample {
  readonly occurrence: string;
  readonly sentence: string;
  /** The KB's own example nouns, each ending `-example`. */
  readonly items: readonly string[];
}

export interface NetworkBoundaries {
  /** The KB's own `recommendation` concept. */
  readonly concept: string;
  readonly reading: string;
  readonly conditions: readonly {
    readonly id: string;
    readonly text: string;
    readonly sources: readonly { readonly document: string; readonly sentence: number }[];
  }[];
  readonly lines: readonly { readonly condition: string; readonly source: string }[];
}

export interface NetworkAsset {
  readonly schemaVersion: 1;
  readonly envelope: Readonly<Record<string, string>>;
  readonly documents: readonly NetworkDocument[];
  readonly coverage: readonly NetworkSentence[];
  readonly occurrences: readonly NetworkOccurrence[];
  readonly lines: readonly NetworkLine[];
  readonly loops: readonly NetworkLoop[];
  readonly statements: readonly NetworkStatement[];
  readonly examples: readonly NetworkExample[];
  readonly concepts: readonly NetworkConcept[];
  readonly boundaries: NetworkBoundaries;
  readonly classes: readonly NetworkClass[];
}

export interface LayoutNode {
  readonly id: string;
  /** Model px. */
  readonly x: number;
  readonly y: number;
  /** The label's lines, as HarfBuzz wrapped them. */
  readonly label: readonly string[];
  readonly W: number;
  readonly H: number;
  readonly reveal: number;
  readonly degree: number;
  readonly component: number;
}

export interface LayoutBlock {
  readonly id: string;
  /** Each loop reading's own lines. */
  readonly readings: readonly (readonly string[])[];
  readonly W: number;
  readonly H: number;
}

export interface LayoutAsset {
  readonly schemaVersion: 1;
  readonly envelope: {
    readonly digest: string;
    readonly parts: Readonly<Record<string, string>>;
    /** The network asset's own envelope: the page draws only when the two agree. */
    readonly network: Readonly<Record<string, string>>;
  };
  /** Priority order: the anchors, then line degree descending, then id. */
  readonly nodes: readonly LayoutNode[];
  readonly blocks: readonly LayoutBlock[];
  /** Every concept and rule focus view: `[id, x, y]` at zoom 1, the subject (else the first id) at the origin. */
  readonly focus: Readonly<Record<string, readonly (readonly [string, number, number])[]>>;
}

/** What the canvas reads of the network (`g4.md` `## Canvas adapter`); the page's whole asset is one. */
export type CanvasNetwork = Pick<
  NetworkAsset,
  'schemaVersion' | 'envelope' | 'classes' | 'concepts' | 'lines' | 'loops'
>;

export interface NetworkScene {
  readonly network: CanvasNetwork;
  readonly layout: LayoutAsset;
}
