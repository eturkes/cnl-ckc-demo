// Stands in for `src/provenance/assets.ts` on the network lanes' pages (`appLane` in `app-lane.mjs`): that module asks a dev
// server for one module a document, 492 at every page load, and no network lane opens evidence.

import type * as Shipped from '../src/provenance/assets.ts';

const absent = (): Promise<never> =>
  Promise.reject(new Error('a network lane ships no evidence documents'));

export const guidelinePdfUrl: typeof Shipped.guidelinePdfUrl = '';
export const hasEvidenceDocument: typeof Shipped.hasEvidenceDocument = () => false;
export const loadCorpusIndex: typeof Shipped.loadCorpusIndex = absent;
export const loadEvidenceDocument: typeof Shipped.loadEvidenceDocument = absent;
