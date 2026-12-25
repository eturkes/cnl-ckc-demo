// The fan-out roster the contact page shows; premises mirror .agent/contracts/question-catalog-variants.md.
export interface Variant { id: string; title: string; unconventional: boolean; list: string; answer: string; finalist?: string }
export const VARIANTS: Variant[] = [
  { id: 'c01-index', title: 'Printed index', unconventional: false, list: 'All questions on one page, topics in columns.', answer: 'One reading column: recommendation, practice, reasoning.', finalist: 'Best at showing all 75 questions at once.' },
  { id: 'c02-two-pane', title: 'Two panes', unconventional: false, list: 'A topic tree that stays beside the answer.', answer: 'A dense numbered list with evidence in a third column.' },
  { id: 'c03-search-first', title: 'Search first', unconventional: false, list: 'One field that filters the prepared questions.', answer: 'The guideline’s own passage leads; its derived statements unfold beneath.' },
  { id: 'c04-short-list', title: 'Short list', unconventional: false, list: 'Twenty starting questions, more on request.', answer: 'A depth control from the recommendation to everything.', finalist: 'Shortest answers: near-identical statements read as one sentence with the changed words marked.' },
  { id: 'c05-topic-pages', title: 'Topic pages', unconventional: false, list: 'Twelve topic pages, as on a health-information site.', answer: 'A page per question with an on-page contents list.' },
  { id: 'c06-accordion', title: 'Open in place', unconventional: false, list: 'One continuous list.', answer: 'Opens inside the list; several answers can stay open.' },
  { id: 'c07-table', title: 'Tables', unconventional: false, list: 'A filterable table of questions.', answer: 'A table of situation, statement, strength and source.' },
  { id: 'c08-do-dont', title: 'Should and should not', unconventional: false, list: 'Topic tabs over a short list.', answer: 'Sorted by what each statement asks for.', finalist: 'Fastest view of what the guideline asks for and what it advises against.' },
  { id: 'c09-parallel', title: 'Parallel text', unconventional: false, list: 'Today’s drop-down, grouped by topic.', answer: 'Guideline prose beside the statements derived from it.', finalist: 'Clearest check of each statement against the guideline’s own words.' },
  { id: 'c10-situation', title: 'By situation', unconventional: false, list: 'Questions grouped by the reader’s situation.', answer: 'Grouped by condition: what always holds, then each “If”.' },
  { id: 'u01-care-course', title: 'Course of care', unconventional: true, list: 'A drawn path from first visit to taper.', answer: 'Opens at its moment; the path stays in view.', finalist: 'Places every question at its moment in a patient’s care. The line’s height is a sketch, not data.' },
  { id: 'u02-sentence-builder', title: 'Sentence builder', unconventional: true, list: 'Compose a question from its parts.', answer: 'Appears once one question remains.' },
  { id: 'u03-situation-facts', title: 'Tick condition words', unconventional: true, list: 'Tick words from the conditions; questions reorder by matching statements.', answer: 'Matching statements rise to the top.' },
  { id: 'u04-guideline-margin', title: 'Guideline margin', unconventional: true, list: 'The guideline as a strip, questions in its margin.', answer: 'Lights and collects its passages along the strip.', finalist: 'Shows where in the guideline every answer comes from.' },
  { id: 'u05-question-trail', title: 'Question trail', unconventional: true, list: 'Each answer leads to the next question.', answer: 'Columns grow to the right; the trail stays visible.' },
];
