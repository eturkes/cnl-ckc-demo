// STUB (g5 component red).

/** A settled answer's live proof, as the page hands it over (gi-interfaces.md). */
export interface NetworkTrace {
  readonly question: string;
  /** The proof's clause lines. */
  readonly lines: readonly number[];
  readonly evaluationDate: string | null;
}
