// Catalog names for the network's own vocabulary. Each takes the bundle a component derived, so a
// locale switch renames in place; an id the catalog does not know shows as the asset holds it.

import type { Messages } from '../i18n/en.js';

import type { DocumentKind, SentenceForm } from './asset.ts';

/** The document kind a relationship comes from. */
export const kindName = (t: Messages, kind: DocumentKind): string =>
  kind === 'recommendation'
    ? t.LABELS.networkFromRecommendation
    : kind === 'implementation'
      ? t.LABELS.networkFromImplementation
      : t.LABELS.networkFromSupporting;

/** A kind chip: the documents it switches. */
export const chipName = (t: Messages, kind: DocumentKind): string =>
  kind === 'recommendation'
    ? t.LABELS.networkKindRecommendation
    : kind === 'implementation'
      ? t.LABELS.networkKindImplementation
      : t.LABELS.networkKindSupporting;

/** A codebook class (.agent/contracts/g3.md). */
export const className = (t: Messages, id: string): string => {
  switch (id) {
    case 'condition':
      return t.LABELS.networkClassCondition;
    case 'opioid':
      return t.LABELS.networkClassOpioid;
    case 'nonopioid':
      return t.LABELS.networkClassNonopioid;
    case 'substance':
      return t.LABELS.networkClassSubstance;
    case 'weighing':
      return t.LABELS.networkClassWeighing;
    case 'safeguard':
      return t.LABELS.networkClassSafeguard;
    case 'people':
      return t.LABELS.networkClassPeople;
    case 'trait':
      return t.LABELS.networkClassTrait;
    case 'care':
      return t.LABELS.networkClassCare;
    case 'access':
      return t.LABELS.networkClassAccess;
    case 'guideline':
      return t.LABELS.networkClassGuideline;
    case 'measure':
      return t.LABELS.networkClassMeasure;
    default:
      return id;
  }
};

/** What a sentence is when the network draws no relationship from it; null for advice. */
export const formNote = (t: Messages, form: SentenceForm): string | null => {
  switch (form) {
    case 'grade':
      return t.DESCRIPTIONS.networkFormGrade;
    case 'exclusion':
      return t.DESCRIPTIONS.networkFormExclusion;
    case 'eventless':
      return t.DESCRIPTIONS.networkFormEventless;
    case 'fallback':
      return t.DESCRIPTIONS.networkFormFallback;
    default:
      return null;
  }
};
