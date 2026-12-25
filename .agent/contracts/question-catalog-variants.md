# Prepared questions: variant fan-out (PROTOTYPE)

User request (`.agent/spec.md` `Phase`): rebuild the prepared-question list from the full knowledge base's topics; a
prototype of the new question list AND answer form, reviewed by the user, then its build. Today: 7 questions in one
drop-down, answers from 58 sentences of the 12 recommendations. Now: 75 questions in 12 topics over all 492 passages
(MAIN's draft, `prototype/question-catalog/questions.mjs`), 20 of them marked `core` = a short starting list.

Reader = a clinician or informatician judging whether a formal knowledge base can answer real guideline questions. They
want: find the right question fast; read the answer in seconds; see how strong each statement is; check it against the
guideline's own words; trust that logic derived it.

Two problems every variant solves by its own premise:

1. **The list**: 75 questions must stay findable, never a wall. Free text belongs to the chat above this section: a
   variant's search field filters the prepared questions and says so.
2. **The answer**: 4 to 90 statements an answer. Controlled English is precise and stiff ("If a patient has acute pain and
   …, clinicians should …"); `passage.source` = CDC's own prose. What leads, what folds away, how statements group = the
   premise.

## Common contract (every builder)

- Work in your worktree; write only `prototype/question-catalog/variants/<id>/` = `index.html` + `main.ts` + `App.svelte` +
  other files + `design.txt`; start by copying `prototype/question-catalog/template/`. Commit there on your branch.
- Data = `shared/data.ts` (read-only; its comments = the data dictionary). No new package, no network, no invented text:
  every clinical word on the page comes from the data. No summary, paraphrase or short answer of your own; labels,
  headings and helper text = yours.
- Bound by the user's rulings:
  - look = the demo's accepted theme: the role tokens + three font families of `src/app.css` alone (light + dark), no new
    colour; layout, grouping, interaction and density = open;
  - a statement never reads as a claim its source denies: negation + strength stay in the words, never colour alone;
  - each statement names its document kind in words (`KIND_LABEL`), per statement or per clear group: an implementation
    consideration never reads as a graded recommendation; the grade (`gradeText`) shows once per passage run;
  - a superseded statement shows struck through under a heading that it no longer applies, with `Superseded <date>` + the
    law, linked;
  - every answer carries one compact line that the recommendations do not apply under the listed conditions, naming the
    first ones, expandable to all (`exclusions`); never that they apply otherwise;
  - `form: 'sentence'` statements = the KB's own sentence → labelled as such once per answer; `role: 'example'` = a list
    beside its rule, never advice; `run.derived: false` → says the run did not prove it (superseded ones do not derive);
  - `run.example` = an example amount the engine calculated with: say `example` beside it;
  - the demo has no clinical use: nothing offers advice about a real patient.
- Every answer shows `recordedNote` in readable text. Selecting a statement opens its evidence: the passage verbatim, kind,
  section, page (link `pdfHref`), the controlled-language sentence and the run record (clauses, premises).
- States = the hash harness (`shared/data.ts` `HashState`): `#start`, `#find=`, `#q=`, `#q=&s=`; an unknown id → a visible
  message + a way back; `markReady()` in each. Back returns to the list.
- Semantic HTML, keyboard complete, visible focus, 320 px without horizontal overflow and a real phone layout, reduced
  motion honoured. English only. Copy = short plain sentences, active voice; a control names its outcome.
- `.agent/law/design.md` binds: read it first; plan in `design.txt` (wireframe, type scale, the one bold element, what makes
  it THIS page), avoid the generated-UI defaults it lists.
- Smoke: `pnpm exec vite --host 127.0.0.1 --port <port> --strictPort` in the worktree, then
  `PROTO_ORIGIN=http://127.0.0.1:<port> node prototype/question-catalog/capture.mjs <shots dir> <id>` → rc 0; look at
  every PNG, fix what looks wrong, twice at least; stop your server by PID at the end.

## Variants

Conventional:

| id | list | answer |
|---|---|---|
| `c01-index` | Every question on one page as a printed index: topics in columns, core questions set heavier. | One reading column, three parts by document kind: the recommendation, putting it into practice, the reasoning behind it. |
| `c02-two-pane` | Topic tree in a left pane that stays while answers change on the right; phone = a drawer. | Dense reference page: statements in a compact numbered list, facts beside each, evidence in a third column. |
| `c03-search-first` | One search field over the prepared questions with live grouped results; topics as quiet shortcuts beneath. | CDC's passage leads; under each passage the statements Prolog derived from it unfold. |
| `c04-short-list` | The 20 core questions alone; each topic offers its further questions on request. | A depth control: Recommendation, In practice, Everything; the answer grows in place. |
| `c05-topic-pages` | Twelve topic pages like a health-information site: landing, topic, question, breadcrumb. | A page per question with an on-page contents list, sections by passage, related questions at the end. |
| `c06-accordion` | One continuous list; a question opens its answer in place, several can stay open to compare. | Short by default: the first passages' statements, then one control for the rest. |
| `c07-table` | Filterable table of questions: topic, recommendation number, statement count. | A table: situation, what the guideline states, strength, source; sortable and groupable. |
| `c08-do-dont` | Topic tabs over a short list. | Sorted by what the statement asks: do, do not, may consider, good to know. |
| `c09-parallel` | Combobox grouped by topic: today's control, grown. | Parallel text: guideline prose on one side, derived statements aligned on the other, hover or focus pairs them. |
| `c10-situation` | Questions grouped by the situation the reader is in, topics as headings rewritten from their titles alone. | Grouped by the statement's condition: first what holds always, then "If …" groups, each with its statements. |

Deliberately unconventional:

| id | premise |
|---|---|
| `u01-care-course` | The course of care as the list: a drawn path from first visit through starting, dose, follow-up to taper, questions sitting at their moment; topics that belong to no moment run beside it. The answer opens at that moment and the path stays in view. |
| `u02-sentence-builder` | The reader composes one sentence from drop-in parts ("When should clinicians / offer / naloxone"): each choice narrows the 75 to those that still fit, until one remains and answers. Parts come from the questions' own words. |
| `u03-situation-facts` | The reader ticks facts (acute pain, aged 65 or older, takes benzodiazepines …) taken from statement conditions; questions reorder by how many statements name them, and in an answer the matching statements rise. The page says it matches words and advises on no patient. |
| `u04-guideline-margin` | The guideline itself is the list: its passages in page order as a long strip, questions in the margin where their passages sit; choosing one lights its passages along the strip and collects them. |
| `u05-question-trail` | One question leads to the next: columns grow to the right, each answer ends in its related questions, and the trail of choices stays visible and can be walked back. |
