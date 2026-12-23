// Every word of the demo's own prose, as data, in English.
//
// The bucket split is editorial: an instruction holds one step per sentence, and a
// validator cannot tell an instruction from a description by reading a string.
// `tools/copy-check.mjs` grades this file for banned filler on every gate run and
// grades `ja.ts` for parity against it; sentence length stays a judgment.
//
// `TEXT` holds every string that interpolates a value. Sentence word order is decided
// inside the locale file, because Japanese reorders what English concatenates — a
// shared `${count} ${noun}` helper would force one language's word order onto the
// other. Not every entry is a whole sentence: a limit name that `runStopped`
// interpolates, a bare count rendered as its own label, and the two declared
// `…Before`/`…After` pairs that straddle a `<code>` element. What holds is the rule
// those follow — no code outside a locale file joins catalog fragments INTO a sentence.
//
// NOT here, and deliberately: question strings, ACE renderings, canonical Prolog
// values, document ids and engine error messages. Those are payload — the demo
// answers in the language its knowledge base is written in.

/** Imperative text. One instruction per sentence. */
export const INSTRUCTIONS = {
  graphCompareRun: 'Run a prepared question above to compare the graph with a live proof.',
  selectQuestion: 'Select a prepared clinical question.',
  runQuestion: 'Select Run to get a deterministic answer from the knowledge base.',
  notClinical: 'Do not use this demo to make clinical decisions.',
  readLicence: 'Read the font licences for the four typefaces below.',
  graphSearchHelp:
    'Select a result to move the map. Select Path to show the shortest semantic connection.',
  graphExpandHint: 'The view is capped for readability. Select Expand to reveal more.',
  chatAsk: 'Ask a question about opioid prescribing or pain care in your own words.',
  chatPrivacy: 'Leave out names, dates and other details that identify a patient.',
  chatOrPick: 'Or select a prepared question below.',
  networkSelect: 'Select a concept in the drawing or in a list to read its relationships.',
} as const;

/** Explanatory text. */
export const DESCRIPTIONS = {
  wordmark: 'Clinical Knowledge Compiler',

  documentTitle: 'Controlled Natural Language - Clinical Knowledge Compiler (CNL CKC) Demo',

  documentDescription:
    'Explore live Prolog answers, source provenance, and semantic relationships in a compiled CDC clinical guideline.',

  heroEyebrow: 'Controlled language · Prolog · WebAssembly',

  lede:
    'Run prepared questions against a compiled version of the CDC guideline. ' +
    'The browser proves each answer as you run it, from the guideline and the ' +
    'clinical context the question supplies. Every answer traces back to its source.',

  prototypeNote: 'Research prototype. Not clinical guidance.',

  aboutSummary: 'About this demo',
  prologSummary: 'Canonical Prolog answer',
  licenceSummary: 'Typefaces',

  purpose:
    'This is a prepared demonstration of a knowledge compiler. It is not a clinical tool, and it gives no medical advice.',

  fixedCatalog:
    'The question list is fixed. Each topic selects source-aligned controlled clauses from the verified knowledge-base export and runs as a Prolog query.',

  projection:
    'The source guideline is projected into controlled language and Prolog. Results render every selected controlled clause through fixed, content-independent rules.',

  clauseRendering:
    'The engine returned structured controlled-language clauses. Fixed rendering rules preserve their conditions, modality, negation, actions and qualifiers.',

  answerAssembly:
    'All proved recommendations are combined into one answer. Numbered citations retain the source relationship for each rendered statement.',

  sourcePassage:
    'This is wording from the guideline itself. The same Prolog result carries it, unchanged.',
  sourceUnavailable:
    'This result has no structured source passage. Its canonical Prolog value remains available below.',

  workingAnswer: 'Proving the answer against the compiled guideline…',

  proofStepOrigin:
    'The engine derived this proof again through its bounded proof interpreter. ' +
    'It is not a stored result.',
  proofPremiseOrigin:
    'A guideline clause applies to every clinician. Each premise below supplies the clinical ' +
    'context that the question describes. The knowledge base does not state a premise, so a ' +
    'premise has no source line.',
  proofNegationOrigin:
    'The engine searched the knowledge base for this goal and derived nothing. The clause ' +
    'needs that absence, so the proof records it.',
  proofComparisonOrigin:
    'The engine compared a value with a threshold that the clause states. The comparison ' +
    'belongs to the knowledge-base schema, not to a guideline sentence, so it has no source line.',

  reviewUnreviewed: 'No human adjudication is recorded for this compiled document.',
  reviewRecorded: 'This is the review label recorded by the knowledge-base export.',

  graphIntro:
    'Explore clinical concepts and actions connected across the compiled knowledge base. ' +
    'The map starts with opioid therapy. Answer links highlight the relationships in ' +
    'the sentences that answer cites.',

  graphLoadNote:
    'The graph data and layout engine load when you select this control or an answer link.',

  corpusIntro:
    'Browse every compiled guideline document by the coverage region its evidence records. ' +
    'Open a document to read its source passage and to see its guideline page.',

  corpusLoadNote: 'The document list loads when you select this control.',

  corpusPassage: 'This is wording from the guideline itself, as this document records it.',

  corpusSupersededNote:
    "Each statement below is quoted as the knowledge base's controlled-language sentence. The knowledge base records each supersession as a fixed fact, so this list does not depend on the evaluation date.",

  graphDerivation:
    'The primary concept is ranked mechanically from terms and semantic roles in the question and deterministic answer.',

  graphMutedBranches:
    'Muted branches show how the concept connects elsewhere in the knowledge base.',

  // No corpus number is written here. The count is read from the booted engine and
  // substituted by `TEXT.engineReady`, so shipped copy can never state a size the
  // engine does not report.
  unreviewed:
    'Every compiled document carries the label unreviewed. No person has adjudicated any of them. ' +
    'The other labels in that vocabulary are approved, rejected, contested and stale.',

  prolog:
    'The Prolog engine renders each value below in canonical syntax. The demo sorts those values into the exported answer format.',

  chatDisclosure:
    'A GPT model answers through a bridge on this computer. ' +
    'Each Prolog goal it writes runs read-only in the engine on this page.',
  chatLegend:
    'Each part of an answer names its source. ' +
    'KB: a Prolog query ran on this page, and its card shows the goal and the solutions. ' +
    'Web: a page that the search in this turn returned. Model: what the model knows on its own. ' +
    'Unverified: the source that the model claimed is not in the record of this conversation.',
  chatLimit:
    'A KB tag shows that the cited query ran. ' +
    'Compare the sentence with the solutions in its card, because the model wrote the wording.',
  chatCardNote: 'The Prolog engine rendered these solutions in canonical syntax.',

  attribution:
    'Source: CDC. The Centers for Disease Control and Prevention developed the source material.',

  freeAvailability: 'The source material is available on the agency website at no charge.',

  nonendorsement:
    'Use of this material does not imply endorsement by the Centers for Disease Control and Prevention. ' +
    'It does not imply endorsement by the Department of Health and Human Services. ' +
    'It does not imply endorsement by the United States Government.',

  fonts:
    'This demo sets text in Atkinson Hyperlegible Next, Atkinson Hyperlegible Mono, Literata and BIZ UDPGothic. ' +
    'Each typeface ships under the SIL Open Font License 1.1.',

  networkInvite:
    'See how the rules of the guideline relate clinical concepts: pain types, treatments, risks and safeguards. To see the rules behind an answer, select Find in graph in its evidence.',
  networkLoadNote: 'The network loads when you select this control or Find in graph.',
  networkIntro:
    'Each dot is a clinical concept. Each line is one relationship that a rule of the guideline states. The lists on this page hold the same relationships.',
  networkLoading: 'Loading the clinical concept network.',
  networkDrawingLoading: 'Loading the drawing.',
  networkDrawingMismatch:
    'The drawing was built from another version of the network, so it is not shown. The lists and the table below hold the relationships.',
  networkNothingDrawn: 'This view draws no concept. Its content is listed below.',
  networkArranging: 'Arranging the concepts of this answer.',
  networkNoKinds: 'No document kind is selected, so no relationship shows.',
  networkEmptyView: 'The selected document kinds hold no relationship for this view.',
  networkHowToRead:
    'A line starts from the concept that a rule is about. This is the subject of the rule when the subject is a clinical concept. Otherwise, the line starts from a patient situation or a treatment in course that the rule names. The line ends at what the rule acts on. Its words say what the rule states. Each relationship shows the whole sentence of its rule, with the full condition.',
  networkLoopNote:
    'Advice about a concept is what a rule states about that concept when the statement ends at no other concept. It is not a relationship of the concept to itself.',
  networkCodebookNote:
    'The knowledge base states no clinical categories. Two coders assigned these categories by hand for this demo.',
  networkNoClass: 'No category fits this concept.',
  networkSharedNote:
    'This sentence makes one joint claim about its concepts. The network draws no separate line for a part of it.',
  networkFormGrade:
    'This sentence states the grade of its recommendation. The network draws no line from it.',
  networkFormExclusion: 'This sentence states a scope exclusion. The boundaries view shows it.',
  networkFormEventless:
    'This sentence states that something does not exist. It shows as a statement on its concept.',
  networkFormFallback:
    'The network reads no relationship from this sentence. It shows as a statement.',
  networkBoundariesIntro:
    'The guideline states conditions under which its recommendations do not apply. The absence of a condition is no proof that a patient belongs to the population of the guideline.',
  networkSupersededNote:
    'The knowledge base records each supersession as a fixed fact, so these marks do not depend on the evaluation date.',
  networkNoSuperseded: 'No relationship of the selected document kinds is superseded.',
  networkTraceNote: 'These relationships come from the rules that the proof of this source used.',
  networkTraceEmpty: 'The proof of this source used no rule that the network draws.',
  networkScopeRuleNote: 'The scope exclusions of the guideline apply to this rule.',
} as const;

/**
 * Chrome: headings, controls and accessible names, graded by the banned-filler sweep
 * and the parity check against `ja.ts`.
 *
 * `languageSwitch` is ASCII in BOTH locales on purpose. Naming the target language
 * in its own script would put Japanese glyphs on the English page, and the browser
 * would fetch the Japanese face to render three characters nobody in English mode
 * asked for.
 */
export const LABELS = {
  graphSelectedBefore: 'Selected from',
  graphSelectedAfter: '.',
  compareWithProof: 'Compare with the current proof',
  brandHome: 'CNL CKC demo home',
  navAria: 'Page',
  navQuery: 'Query',
  navGraph: 'Graph',
  navNotes: 'Notes',
  sourceMaterial: 'Source material',
  backToTop: 'Back to top',
  /** Introduces the guideline's own title, which is payload and stays English. */
  guidelineLabel: 'Guideline:',

  themeToLight: 'Use the light theme',
  themeToDark: 'Use the dark theme',
  themeLight: 'Light',
  themeDark: 'Dark',

  languageSwitch: 'Japanese',
  languageSwitchAria: 'Show this demo in Japanese',

  queryEyebrow: 'Query',
  askHeading: 'Ask the compiled guideline',
  questionLabel: 'Clinical question',
  questionPrompt: 'Choose a question',
  run: 'Run',
  cancel: 'Cancel',
  retry: 'Retry',

  answerHeading: 'Answer',
  answerTurn: 'Deterministic answer',
  answerAuthor: 'Clinical Knowledge Compiler',
  answerMode: 'Deterministic answer',
  explanationSummary: 'Sources and explanation',
  technicalSummary: 'Technical details',
  sourcePicker: 'Select a source to inspect',
  selectedEvidence: 'Selected evidence',
  marksQualifier: 'Qualifier',
  marksGrade: 'Grade',
  marksPreferred: 'Preferred',
  marksTime: 'Time',
  marksGoals: 'Prolog goal behind these annotations',
  evaluationDate: 'Evaluation date',
  superseded: 'Superseded',
  proofContext: 'run context: the evaluation date this run supplied, not a premise',

  evidenceEyebrow: 'Evidence',
  evidenceHeading: 'Proof to source',
  findInGraph: 'Find in graph',
  ladderSummary: 'Explore the six evidence steps',
  liveProof: 'Live Prolog proof',
  proofAssumed: 'assumed, not stated',
  proofAbsent: 'proved absent',
  proofCompared: 'checked by the schema',
  evidenceLoading: 'Loading the selected document evidence.',
  evidenceRetry: 'Retry evidence',
  compiledClause: 'Compiled clause',
  controlledSentence: 'Controlled sentence',
  coverageRegion: 'Coverage region',
  region: 'Region',
  section: 'Section',
  physicalPage: 'Physical page',
  alignedPassage: 'Aligned source passage',
  projectionKept: 'Projection kept:',
  projectionDropped: 'Projection changed or omitted:',
  guidelinePage: 'Guideline page',
  loadPageViewer: 'Load page viewer',
  openPageTab: 'Open page in a new tab',

  graphEyebrow: 'Graph',
  graphHeading: 'Semantic knowledge graph',
  graphExplore: 'Explore graph',
  graphShowAllRelations: 'Show all relationships',
  graphLoading: 'Loading the semantic graph.',
  corpusEyebrow: 'Sources',
  corpusHeading: 'Coverage by document',
  corpusBrowse: 'Browse every document',
  corpusLoading: 'Loading the document list.',
  corpusFilter: 'Filter by document, region or section',
  corpusOpen: 'Open',
  corpusClose: 'Close',
  corpusDocumentLoading: 'Loading the document evidence.',
  corpusSupersededHeading: 'Superseded statements',
  corpusSupersededOnly: 'Show only documents with superseded statements',
  graphTryAgain: 'Try again',
  graphAnswerMap: 'Answer map',
  graphDerivationSummary: 'How this map was derived',
  graphSearchLabel: 'Find a concept or action',
  graphSearchPlaceholder: 'Search clinical concepts and actions',
  graphRecenter: 'Recenter',
  graphFitAnswer: 'Fit answer map',
  graphExpand: 'Expand',
  graphSearchResults: 'Graph search results',
  graphNoMatches: 'No matching nodes.',
  graphPath: 'Path',
  graphPrimaryConcept: 'Primary concept',
  graphLegendFocus: 'Primary focus',
  graphLegendConcept: 'Concept',
  graphLegendAction: 'Action',
  graphLegendAttribute: 'Attribute',
  graphLegendAnswer: 'Current answer',
  graphShortestPath: 'Shortest path',
  graphClear: 'Clear',
  graphAccessibleView: 'Accessible graph view',
  graphNoRelationships: 'This node has no relationships.',
  graphNodeIndex: 'Nodes in this visual neighborhood',
  graphNoPath: 'No connecting path was found.',

  // Split around a `<code>` element: English leads with the phrase, Japanese
  // trails it. A single returned string cannot carry the element.

  chatLabel: 'Your question',
  chatSend: 'Send',
  chatStop: 'Stop',
  chatNew: 'New conversation',
  chatTranscript: 'Conversation',
  chatYou: 'You',
  chatAssistant: 'Assistant',
  chatTagKb: 'KB',
  chatTagWeb: 'Web',
  chatTagModel: 'Model',
  chatTagUnverified: 'Unverified',
  chatGoal: 'Goal',

  networkHeading: 'Clinical concept network',
  networkExplore: 'Explore the network',
  networkViews: 'Network view',
  networkFull: 'Full network',
  networkBoundaries: 'Boundaries',
  networkTrace: 'Answer trace',
  networkKinds: 'Show relationships from',
  networkKindRecommendation: 'Recommendations',
  networkKindImplementation: 'Implementation notes',
  networkKindSupporting: 'Supporting text',
  networkFromRecommendation: 'Recommendation',
  networkFromImplementation: 'Implementation note',
  networkFromSupporting: 'Supporting text',
  networkCanvasAria:
    'Drawing of the clinical concept network. The same relationships are listed on this page.',
  networkZoomIn: 'Zoom in',
  networkZoomOut: 'Zoom out',
  networkZoomFit: 'Fit the network',
  networkLegend: 'Key to the drawing',
  networkLegendClasses: 'Clinical categories',
  networkLegendLines: 'Lines',
  networkLineSuperseded: 'Superseded relationship',
  networkLineHighlight: 'Relationship you point at in a list',
  networkClassCondition: 'Pain and conditions',
  networkClassOpioid: 'Opioid treatment and dosing',
  networkClassNonopioid: 'Other treatment',
  networkClassSubstance: 'Other medicines and substances',
  networkClassWeighing: 'Benefits, risks, harms and goals',
  networkClassSafeguard: 'Tests and safeguards',
  networkClassPeople: 'People and organizations',
  networkClassTrait: 'Patient characteristics and preferences',
  networkClassCare: 'Care process and decisions',
  networkClassAccess: 'Access and equity',
  networkClassGuideline: 'Guideline and evidence',
  networkClassMeasure: 'Measures, units and tools',
  networkClassOther: 'Other categories, and concepts that fit no category',
  networkSearchLabel: 'Find a clinical concept',
  networkSearchResults: 'Matching concepts',
  networkSearchExamples: 'Example lists that name it',
  networkTryAgain: 'Try again',
  networkScope: 'Scope exclusions apply',
  networkScopeOpen: 'Show the scope exclusions',
  networkAdviceAbout: 'Advice about',
  networkNoStart: 'No starting concept',
  networkGradeSentence: 'Grade sentence of this document',
  networkMostConnected: 'Most connected concepts',
  networkTable: 'Relationships in this view as a table',
  networkColFrom: 'Starts from',
  networkColSays: 'Rule says',
  networkColTo: 'Acts on, or is about',
  networkColKind: 'Document kind',
  networkColRule: 'Rule',
  networkQuestion: 'Question',
  networkStatedIn: 'Stated in',
  networkConditionConcepts: 'Concepts in this condition',
  networkSuperseded: 'Superseded relationships',
} as const;

/** English plural agreement. Japanese has no equivalent, so `ja.ts` omits it. */
const plural = (n: number, singular: string, many = `${singular}s`): string =>
  `${String(n)} ${n === 1 ? singular : many}`;

/**
 * Interpolated prose. Each entry owns a complete sentence in its own word order.
 *
 * Engine-authored values — limit codes, error codes, error messages, document ids,
 * review labels — arrive already rendered and pass through verbatim.
 */
export const TEXT = {
  answerYes: () => 'Answer: yes.',
  answerYesSummary: () =>
    'Yes. The knowledge base proves it, given the clinical context in the question.',
  answerReady: () => 'Answer ready.',
  answerNo: () => 'Answer: no.',
  answerNoSummary: () => 'No. The knowledge base found no proof.',
  noProof: () => 'No proof found.',
  noProofSummary: () => 'No proof found. The result is empty.',
  noAnswerYet: () => 'No answer yet.',

  limitStack: () => 'the stack limit',
  limitDepth: () => 'the depth limit',
  limitInference: () => 'the inference limit',
  limitWallClock: () => 'the time limit',
  limitAnswerCap: () => 'the answer limit',
  limitHeap: () => 'the memory limit',

  runStopped: (limitText: string, limitCode: string, partial: number) =>
    `The run stopped at ${limitText} (${limitCode}) with ${plural(partial, 'partial answer')}.`,
  runCancelled: (partial: number) => `Cancelled with ${plural(partial, 'partial answer')}.`,
  runFailed: (code: string, message: string) => `The run failed (${code}). ${message}`,
  runFailedSummary: () => 'The run failed.',
  questionRejected: () => 'That question is not in the catalog, so it was never run.',
  questionRejectedSummary: () => 'The question was rejected.',

  engineStarting: () => 'Starting the Prolog engine.',
  engineFetching: (bytes?: number) =>
    bytes === undefined
      ? 'Downloading the compiled knowledge base.'
      : `Downloading the compiled knowledge base (${String(Math.round(bytes / 1000))} kB).`,
  engineLoading: () => 'Loading the compiled knowledge base into the Prolog engine.',
  engineFallback: () => 'The saved engine state did not load. Loading the fallback engine.',
  engineVerifying: () => 'Checking the loaded knowledge base against the build manifest.',
  engineRestarting: () => 'The Prolog engine did not start in time. Starting it again.',
  engineFailed: (message: string) => `The Prolog engine did not start. ${message}`,
  engineFailedSummary: () => 'The engine is unavailable. Select Retry to start it again.',
  engineReady: (documents: number, schemaVersion: string) =>
    `Knowledge base ready: ${plural(documents, 'compiled document')} at schema ${schemaVersion}. ` +
    'Pick a question and run it.',
  engineDocuments: (documents: number) =>
    `The engine reports ${plural(documents, 'compiled document')}.`,
  runningQuestion: (question: string) => `Running ${question}`,
  cancellingRun: () => 'Cancelling the run.',

  inspectSource: (index: number) => `Inspect source ${String(index)} for this statement`,
  inspectSourceDocument: (index: number, document: string | undefined) =>
    `Inspect source ${String(index)}${document === undefined ? '' : `, ${document}`}`,
  sourceOrdinal: (index: number) => `Source ${String(index)}`,
  sourceCount: (n: number) => plural(n, 'source'),
  evaluationDateHint: () =>
    'One date for every new run on this page. Leave it empty for no evaluation date.',
  evaluationDateInvalid: () =>
    'Enter a full date, or clear the field for no evaluation date. The previous date stays in use.',
  dateChanged: (date: string | null) =>
    `The answer shown was evaluated ${date === null ? 'with no evaluation date' : `for ${date}`}. Run it again to use the new date.`,
  answerDate: (date: string | null) =>
    date === null ? 'Evaluated with no evaluation date.' : `Evaluated for ${date}.`,
  scopeLine: (items: readonly (string | null)[], more: number) => {
    const parts = items.map((span) =>
      span === null ? 'under a condition the guideline states' : `if ${span}`,
    );
    if (more > 0)
      parts.push(
        `under ${String(more)} more ${more === 1 ? 'condition' : 'conditions'} the guideline states`,
      );
    return `These recommendations do not apply ${parts.join(', or ')}.`;
  },
  scopeNote: () =>
    "Each condition below is quoted from the knowledge base's controlled-language sentence that states it, followed by every source sentence that states it.",
  scopeSources: (refs: readonly { document: string; sentence: number }[]) =>
    `Stated in ${refs.map(({ document, sentence }) => `${document}, sentence ${String(sentence)}`).join('; ')}.`,
  scopeUnavailable: () =>
    'The scope exclusions for this answer could not be read from the knowledge base.',
  supersededHeading: (derived: boolean) =>
    derived
      ? 'Statements derived for this evaluation date'
      : 'No longer applying: superseded statements',
  supersededNote: (derived: boolean) =>
    derived
      ? "Each statement below is quoted as the knowledge base's controlled-language sentence. They derive under their own premises because this run's evaluation date precedes their supersession; they are historical records, not further answers to the question."
      : "Each statement below is quoted as the knowledge base's controlled-language sentence. Each was superseded on the date shown, and none derives for this run.",
  supersededUnavailable: () =>
    'The superseded statements for this answer could not be read from the knowledge base.',
  marksMissing: (missing: number, total: number) =>
    `Annotations from ${String(missing)} of ${plural(total, 'source document')} could not be ` +
    `shown. No statement shows annotations from ${missing === 1 ? 'that document' : 'those documents'}.`,

  traceIdle: () => 'Select a citation to trace that part of the answer.',
  traceLoading: () => 'Re-proving the selected source contribution.',
  traceFailure: () => 'The selected source contribution could not be re-proved.',
  traceCancelled: () => 'The proof trace was cancelled.',
  traceUnavailable: () => 'Proof tracing is unavailable.',
  traceLimit: (limitCode: string) => `The proof trace stopped at the ${limitCode} limit.`,
  traceError: (code: string, message: string) => `The proof trace failed (${code}). ${message}`,
  traceReady: (steps: number) =>
    `${plural(steps, 'guideline clause')} proved this part of the answer in this run.`,

  proofStepCount: (n: number) => plural(n, 'proof step'),
  proofPremiseCount: (n: number) => plural(n, 'assumed premise'),
  proofNegationCount: (n: number) => plural(n, 'goal proved absent'),
  proofComparisonCount: (n: number) => plural(n, 'checked comparison'),
  proofStepLine: (line: number) => `line ${String(line)}`,
  clauseJoin: (n: number) => `${plural(n, 'exact clause')} joined by source line.`,
  alignAce: (phrase: string) => `Align controlled phrase: ${phrase}`,
  alignSource: (phrase: string) => `Align source phrase: ${phrase}`,
  reviewStatus: (label: string) => `Review status: ${label}.`,
  passagePage: (page: number) => `The passage maps to physical PDF page ${String(page)}.`,
  pageViewerTitle: (page: number) => `CDC guideline, physical page ${String(page)}`,
  pageRendering: () => 'Rendering the guideline page.',
  corpusCount: (documents: number) =>
    `${plural(documents, 'compiled document')}, each with its coverage region.`,
  corpusShown: (shown: number, total: number) =>
    `Showing ${String(shown)} of ${String(total)} documents.`,
  corpusOpenDocument: (document: string) => `Open ${document}`,
  corpusCloseDocument: (document: string) => `Close ${document}`,
  corpusRegionPage: (region: string, page: number) =>
    `Region ${region}, physical page ${String(page)}`,
  corpusFailed: (message: string) => `The document list did not load. ${message}`,
  corpusDocumentFailed: (message: string) => `The document evidence did not load. ${message}`,
  corpusSupersededRow: (statements: number) => plural(statements, 'superseded statement'),
  corpusSupersededSummary: (statements: number, documents: number) =>
    `The knowledge base records ${plural(statements, 'superseded statement')} in ${plural(documents, 'document')}.`,
  corpusSupersededUnavailable: () =>
    'The superseded marks could not be shown. A statement without a mark can still be superseded.',
  passageHighlighted: (page: number) => `The passage is highlighted on page ${String(page)}.`,
  passageContinues: (page: number) =>
    `The passage starts on page ${String(page)} and continues on page ${String(page + 1)}. ` +
    'The part on this page is highlighted.',
  passageNotFound: (page: number) =>
    `The passage text was not found on page ${String(page)}, so nothing is highlighted.`,
  pageViewerFailed: (message: string) => `The page viewer could not draw the page. ${message}`,

  graphCounts: (concepts: number, links: number) =>
    `${concepts.toLocaleString()} concepts/actions · ${links.toLocaleString()} semantic links`,
  graphPrimaryIs: (label: string) => `${label} is the primary concept.`,
  graphHighlightPaths: (n: number) =>
    `Orange paths are the ${plural(n, 'relationship')} in the sentences this answer ` +
    'contribution cites.',
  // Split around a `<code>` element, which a single returned string cannot carry.
  // Both halves take the count because English puts it before the document id and
  // Japanese puts it after.
  graphHighlightOriginBefore: (sentences: number) =>
    `The highlight comes from ${plural(sentences, 'controlled sentence')} in`,
  graphHighlightOriginAfter: (_sentences: number) => '.',
  graphHiddenScaffolding: (nodes: number, edges: number) =>
    `${String(nodes)} source-detail nodes and ${String(edges)} source-detail relationships are ` +
    'not shown as distinct highlighted map items. These totals include negation and modality ' +
    'scopes, provenance records, disconnected clinical details and repeated source relationships. ' +
    'All remain inspectable in the proof view.',
  graphDirectRelations: (n: number) => `${plural(n, 'direct semantic relationship')}`,
  graphSearchMatches: (shown: number, total: number) =>
    `Showing ${shown.toLocaleString()} of ${total.toLocaleString()} matches.`,
  graphNodeLocation: (document: string, sentence: number | undefined) =>
    sentence === undefined ? document : `${document} · sentence ${String(sentence)}`,
  graphPathTo: (label: string) => `to ${label}`,
  graphPathLength: (relationships: number) =>
    `Shortest path: ${plural(relationships, 'relationship')}.`,
  graphRelationsFrom: (label: string) => `Relationships from ${label}`,
  graphViewDepth: (nodes: number, edges: number, depth: number) =>
    `Showing ${nodes.toLocaleString()} concepts/actions and ${edges.toLocaleString()} ` +
    `semantic relationships at depth ${String(depth)}.`,
  graphViewAnswer: (nodes: number, edges: number, highlighted: number) =>
    `Showing ${nodes.toLocaleString()} concepts/actions and ${edges.toLocaleString()} ` +
    `semantic relationships, with ${String(highlighted)} highlighted for the current answer.`,
  graphViewOmissions: (nodes: number, edges: number, splitRelations: number) =>
    `The current limit omits ${plural(nodes, 'node')} and ${plural(edges, 'edge-view row')}. ` +
    `${plural(splitRelations, 'shown relation identity', 'shown relation identities')} ` +
    `${splitRelations === 1 ? 'is' : 'are'} missing at least one scope variant.`,
  graphRelationsTruncated: (shown: number, total: number, splitRelations: number) =>
    `Showing ${String(shown)} of ${String(total)} direct relationships. ` +
    `The limit omits ${plural(total - shown, 'edge-view row')}. ` +
    `${plural(splitRelations, 'shown relation identity', 'shown relation identities')} ` +
    `${splitRelations === 1 ? 'is' : 'are'} missing at least one scope variant. ` +
    'Use search to reach any node.',
  graphCanvasUnavailable: (message: string) =>
    `The visual graph is unavailable. Use the complete HTML navigation below. ${message}`,
  graphLoadFailed: (message: string) => `The semantic graph did not load. ${message}`,

  chatAnswering: () => 'The assistant is answering.',
  chatAnswered: () => 'The answer is ready.',
  chatCancelled: () => 'The reply was stopped.',
  chatTurnEnded: () => 'This turn ended without an answer.',
  chatQueries: (n: number) => `Knowledge-base queries: ${String(n)}`,
  chatSources: (n: number) => `Web sources: ${String(n)}`,
  chatCardRunning: () => 'running',
  chatCardSolutions: (n: number) => plural(n, 'solution'),
  chatCardFailure: () => 'no solutions',
  chatCardLimit: (limit: string, n: number) =>
    `stopped at the ${limit} limit after ${plural(n, 'solution')}`,
  chatCardRefused: () => 'refused by the read-only guard',
  chatCardError: (code: string) => `failed (${code})`,
  chatCardCancelled: () => 'cancelled',
  chatModelRead: (shown: number, total: number) =>
    `The model read ${String(shown)} of ${plural(total, 'solution')}.`,
  chatClaimed: (source: string) => `claimed source: ${source}`,
  chatAuth: () =>
    'The chat model is not logged in. ' +
    'Log in once with CODEX_HOME=~/.config/cnl-ckc-demo/codex codex login. Then send again.',
  chatNetwork: () =>
    'The chat bridge did not respond. Start it with pnpm chat:dev. Then send again.',
  chatServer: () =>
    'The chat bridge failed. If it is not running, start it with pnpm chat:dev. Then send again.',
  chatProtocol: () => 'The chat bridge sent a reply that this page cannot read. Send again.',
  chatBusy: () => 'A reply is still running in this conversation. Wait for it, then send again.',
  chatExpired: () =>
    'The conversation ended on the bridge. Select New conversation. Then send again.',
  chatCodex: (message: string) => `The chat model reported an error. ${message}`,
  chatTimeout: () => 'The chat model took too long to answer. Send again.',
  chatInterrupted: () => 'The reply was interrupted. Send again.',

  networkLoadFailed: (message: string) => `The clinical concept network did not load. ${message}`,
  networkDrawingUnavailable: (message: string) =>
    `The drawing is unavailable. The lists and the table below hold the same relationships. ${message}`,
  networkTraceSource: (document: string) => `Source: ${document}`,
  networkCategory: (name: string) => `Category: ${name}`,
  networkFromHeading: (label: string, n: number) => `Lines from ${label} (${String(n)})`,
  networkAboutHeading: (label: string, n: number) => `Advice about ${label} (${String(n)})`,
  networkToHeading: (label: string, n: number) => `Lines to ${label} (${String(n)})`,
  networkStatementsHeading: (n: number) => `Statements (${String(n)})`,
  networkRelationsHeading: (n: number) => `Relationships (${String(n)})`,
  networkExamplesHeading: (n: number) => `Example lists (${String(n)})`,
  networkRule: (document: string, sentence: number) => `${document}, sentence ${String(sentence)}`,
  networkOpenRule: (document: string, sentence: number) =>
    `Read the rule: ${document}, sentence ${String(sentence)}`,
  networkRuleHeading: (document: string, sentence: number) =>
    `Rule: ${document}, sentence ${String(sentence)}`,
  networkStarts: (labels: readonly string[]) =>
    `This is one rule, drawn from each of: ${labels.join(', ')}. Its lines state no relationship between these concepts.`,
  networkExamples: (items: readonly string[]) =>
    `Examples this sentence lists: ${items.join(', ')}.`,
  networkFullCounts: (concepts: number, relations: number, documents: number) =>
    `The network holds ${plural(concepts, 'concept')}. This view lists ${plural(relations, 'relationship')} from ${plural(documents, 'document')}.`,
  networkBoundaryCondition: (span: string | null, sentence: string) =>
    span === null ? `under the condition that this sentence states: ${sentence}` : `if ${span}`,
  networkSearchCount: (shown: number, total: number) =>
    total === 0
      ? 'No concept matches.'
      : `Showing ${String(shown)} of ${plural(total, 'matching concept')}.`,
  networkShowMore: (shown: number, total: number) =>
    `Show more (${String(shown)} of ${String(total)} shown)`,
} as const;

/**
 * Locale contract. Every key is required and every value widens to `string`, so a
 * missing or misnamed key in `ja.ts` is a `pnpm check` failure rather than a string
 * that silently falls back to English at run time. An EXTRA key stays structurally
 * assignable — `ja.ts` reaches this type through four bucket identifiers rather than
 * one object literal — so `copy:check` key parity is what names that one.
 */
export interface Messages {
  INSTRUCTIONS: Record<keyof typeof INSTRUCTIONS, string>;
  DESCRIPTIONS: Record<keyof typeof DESCRIPTIONS, string>;
  LABELS: Record<keyof typeof LABELS, string>;
  TEXT: { [K in keyof typeof TEXT]: (...args: Parameters<(typeof TEXT)[K]>) => string };
}

export const EN: Messages = { INSTRUCTIONS, DESCRIPTIONS, LABELS, TEXT };

