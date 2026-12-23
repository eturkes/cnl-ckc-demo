// The mutant table `pnpm mutate` runs: each entry restores one fixed defect's pre-fix behaviour
// and names the check that closes it, which must go red. A green row is a fix nothing binds.
// An `inv` entry instead plants a wrong implementation or input for one check in
// `.agent/contracts/mnt5-inventory.md`: that check's firing record, rerunnable.
//
// `check` is a vitest file plus a `-t` name filter, or a whole command for a defect a gate step
// closes. The filter is a regex: `$` anchors, so `named $t` selects nothing. Every `old` must
// occur exactly once in its file; a stale anchor stops the run.

/**
 * @typedef {{ path: string, old: string, new: string }} Edit
 * @typedef {{ label: string, edits: Edit[], check: { test: string, name: string } | string[] }} Mutant
 */

/** @type {Mutant[]} */
export const MUTANTS = [
  {
    label: 'R03 cap counted before the extra step',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: "            } else if (solutions.length >= budget.answerCap) {\n              // Proving one solution past the cap and discarding it is the only thing\n              // that separates a truncated run from a run holding exactly `answerCap`\n              // answers, which owes the caller honest exhaustion instead.\n              stopped = 'answer-cap';\n            } else {",
        new: '            } else {',
      },
      {
        path: 'src/engine/session.ts',
        old: '        if (stopped !== undefined || exhausted || step.done === true) break;',
        new: "        if (stopped !== undefined || exhausted || step.done === true) break;\n        if (solutions.length >= budget.answerCap) {\n          stopped = 'answer-cap';\n          break;\n        }",
      },
    ],
    check: { test: 'tests/engine-budgets.test.ts', name: 'exact-fit cap' },
  },
  {
    label: 'R23 shlib tolerated at every phase',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: "this.#failClosed(engine, 'runtime load');",
        new: "this.#failClosed(engine, 'runtime load', TOLERATED);",
      },
    ],
    check: { test: 'tests/engine-budgets.test.ts', name: 'qsave shlib text' },
  },
  {
    label: 'R09 heap limit reuses the worker',
    edits: [
      {
        path: 'src/engine/client.ts',
        old: "heap outcome before its replacement engine has re-verified the contract.\n        if (response.limit === 'heap') await this.#recreate();\n",
        new: 'heap outcome before its replacement engine has re-verified the contract.\n',
      },
    ],
    check: { test: 'tests/engine-budgets.test.ts', name: 'heap limit' },
  },
  {
    label: 'chat-c2 an aborted runtime keeps its worker',
    edits: [
      {
        path: 'src/engine/client.ts',
        old: "        return { kind: 'cancelled', solutions: response.solutions };\n      case 'error':\n        // An aborted runtime is retired like a heap trip: the caller resumes on its replacement.\n        if (response.error.code === 'aborted') await this.#recreate();\n",
        new: "        return { kind: 'cancelled', solutions: response.solutions };\n      case 'error':\n",
      },
    ],
    check: {
      test: 'tests/engine-abort-client.test.ts',
      name: "A5 'query' 'aborted error' waits for exactly one booted replacement",
    },
  },
  {
    label: 'c06 undeclared query set accepted',
    edits: [
      {
        path: 'tools/kb/exports.mjs',
        old: '  if (unexpected.length > 0 || missing.length > 0) {',
        new: '  if (false) {',
      },
    ],
    check: { test: 'tests/legacy-export-lane.test.ts', name: 'D2' },
  },
  {
    label: 'c12 row sort by rendered bytes',
    edits: [
      {
        path: 'src/questions/serialize.ts',
        old: '  rows.sort(compareRows);',
        new: "  rows.sort((a, b) => compareText(a.text.join(','), b.text.join(',')));",
      },
    ],
    check: { test: 'tests/questions-live.test.ts', name: 'term order rather than' },
  },
  {
    label: 'c12 duplicate collapse removed',
    edits: [
      {
        path: 'src/questions/serialize.ts',
        old: '  const unique = rows.filter(\n    (row, index) => index === 0 || compareRows(row, rows[index - 1] as Row) !== 0,\n  );',
        new: '  const unique = rows;',
      },
    ],
    check: { test: 'tests/questions-live.test.ts', name: 'duplicate proofs' },
  },
  {
    label: 'R01 consult armed with no deadline',
    edits: [
      {
        path: 'src/engine/client.ts',
        old: "{ kind: 'consult', source }, CONSULT_DEADLINE_MS)",
        new: "{ kind: 'consult', source })",
      },
    ],
    check: { test: 'tests/engine-budgets.test.ts', name: 'arms one deadline' },
  },
  {
    label: 'R08 early cancel dropped',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: '    this.#cancelling = this.#deferred.delete(id);\n    const started = Date.now();\n    // The deadline bounds display rendering too',
        new: '    this.#cancelling = false;\n    const started = Date.now();\n    // The deadline bounds display rendering too',
      },
    ],
    check: { test: 'tests/engine-budgets.test.ts', name: 'defers a cancel' },
  },
  {
    label: 'R29 messageerror unhandled',
    edits: [
      {
        path: 'src/engine/client.ts',
        old: "    worker.addEventListener('messageerror', () => {\n      if (generation === this.#generation) this.#abort('client could not deserialize a response');\n    });\n",
        new: '',
      },
    ],
    check: { test: 'tests/engine-cancel.test.ts', name: 'messageerror' },
  },
  {
    label: 'R29 post failure escapes as a rejection',
    edits: [
      {
        path: 'src/engine/client.ts',
        old: '      try {\n        worker.postMessage({ ...request, id });\n      } catch (cause) {\n        this.#settle(id, protocolError(id, cause));\n        return;\n      }',
        new: '      worker.postMessage({ ...request, id });',
      },
    ],
    check: { test: 'tests/engine-cancel.test.ts', name: 'postMessage' },
  },
  {
    label: 'R29 retired watchdog resets the live generation',
    edits: [
      {
        path: 'src/engine/client.ts',
        old: '  #onDeadline(id: string): void {\n    if (!this.#pending.has(id)) return;\n',
        new: '  #onDeadline(id: string): void {\n',
      },
    ],
    check: { test: 'tests/engine-cancel.test.ts', name: 'retired generation' },
  },
  {
    label: 'c19 reach scan narrowed off src',
    edits: [
      {
        path: 'tools/kb/check.mjs',
        old: "const PRODUCTION_ROOTS = ['src',",
        new: "const PRODUCTION_ROOTS = ['public',",
      },
    ],
    check: { test: 'tests/kb-reach.test.ts', name: 'fails kb:asset-check' },
  },
  {
    label: 'U03 interior NUL truncated into an accepted name',
    edits: [
      {
        path: 'tools/kb/bag.mjs',
        old: "      const terminated = raw[size - 1] === 0;\n      longName = Buffer.from(terminated ? raw.subarray(0, size - 1) : raw).toString('utf8');",
        new: "      const end = raw.indexOf(0);\n      longName = Buffer.from(end === -1 ? raw : raw.subarray(0, end)).toString('utf8');",
      },
    ],
    check: { test: 'tests/kb-bag.test.ts', name: 'NUL inside a GNU long name' },
  },
  {
    label: 'U08 gzip failure escapes untyped',
    edits: [
      {
        path: 'tools/kb/bag.mjs',
        old: 'const tar = inflate(gzBytes);',
        new: 'const tar = gunzipSync(gzBytes);',
      },
    ],
    check: { test: 'tests/kb-bag.test.ts', name: 'truncated gzip' },
  },
  {
    label: 'U11 document count floored at >= 1',
    edits: [
      {
        path: 'tools/kb/produce.mjs',
        old: "  requireEveryDocument(contract, source, 'image build');\n",
        new: '',
      },
    ],
    check: { test: 'tests/kb-produce.test.ts', name: 'fewer documents' },
  },
  {
    label: 'U12 qsave ERROR tolerated as save noise',
    edits: [
      {
        path: 'tools/kb/produce.mjs',
        old: 'const SAVE_NOISE = /^Warning:.*(?:qsave\\.pl:\\d+:|library\\(shlib\\))/u;',
        new: 'const SAVE_NOISE = /qsave\\.pl:\\d+:|library\\(shlib\\)/u;',
      },
    ],
    check: { test: 'tests/kb-produce.test.ts', name: 'qsave shlib warnings' },
  },
  {
    label: 'L25 recognized binding falls back to raw display',
    edits: [
      {
        path: 'src/questions/humanize.ts',
        old: '  return { text: humanizeGuidelineId(term, display), items: [], structured: false };',
        new: '  return { text: display, items: [], structured: false };',
      },
    ],
    check: { test: 'tests/demo-controller.dom.test.ts', name: 'recognized guideline id' },
  },
  {
    label: 'ui listbox click handler without its compiler exemption',
    edits: [
      {
        path: 'src/questions/QuestionCombobox.svelte',
        old: '    <!-- svelte-ignore a11y_click_events_have_key_events -->\n    <ul\n',
        new: '    <ul\n',
      },
    ],
    check: ['pnpm', 'check'],
  },
  {
    label: 'L28 dead public member revived',
    edits: [
      {
        path: 'src/demo/DemoController.svelte.ts',
        old: '  select(id: QuestionId | null): void {',
        new: "  get solutions(): readonly PlSolution[] {\n    return this.state.kind === 'settled' ? solutionsOf(this.state.result) : [];\n  }\n\n  select(id: QuestionId | null): void {",
      },
    ],
    check: { test: 'tests/demo-api.test.ts', name: 'declared controller members' },
  },
  {
    label: 'E03 corpus count written back into copy',
    edits: [
      {
        path: 'src/i18n/en.ts',
        old: "    `The engine reports ${plural(documents, 'compiled document')}.`,",
        new: "    'The engine reports 337 compiled documents.',",
      },
    ],
    check: { test: 'tests/about-copy.dom.test.ts', name: 'E03' },
  },
  {
    label: 'E05 boot no longer single-flighted',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: '    this.#booting ??= this.#bootOnce(image, report).finally(() => {\n      this.#booting = undefined;\n    });\n    return this.#booting;\n',
        new: '    return this.#bootOnce(image, report);\n',
      },
    ],
    check: { test: 'tests/engine-session.test.ts', name: 'loads the image once' },
  },
  {
    label: 'E10 worker-failure broadcast ignored',
    edits: [
      {
        path: 'src/engine/client.ts',
        old: "      if (response.id === WORKER_FAILURE_ID) {\n        this.#abort(\n          response.kind === 'error' ? response.error.message : `worker reported ${response.kind}`,\n        );\n        return;\n      }\n",
        new: '',
      },
    ],
    check: { test: 'tests/engine-cancel.test.ts', name: 'worker reports a failure of its own' },
  },
  {
    label: 'E16 encoder mints an unnamed variable',
    edits: [
      {
        path: 'src/engine/terms.ts',
        old: '        return new constructors.Var(name);',
        new: '        return new constructors.Var();',
      },
    ],
    check: { test: 'tests/engine-session.test.ts', name: 're-enters a shared variable' },
  },
  {
    label: 'E18 dict branch reachable behind a $t wrapper',
    edits: [
      {
        path: 'src/engine/terms.ts',
        old: "  if (value.$t === undefined && typeof value.$tag === 'string' && value.$tag !== 'bindings') {",
        new: "  if (typeof value.$tag === 'string' && value.$tag !== 'bindings') {",
      },
    ],
    check: {
      test: 'tests/engine-session.test.ts',
      name: 'fails closed on a value it does not recognize',
    },
  },
  {
    label: 'E19 serialization scan removed from the gate',
    edits: [
      {
        path: 'tools/kb/check.mjs',
        old: "for (const root of SERIALIZE_ROOTS) {\n  for (const path of walk(join(ROOT, root))) {\n    if (SERIALIZE.test(readFileSync(path, 'latin1'))) fail(`JSON serialization in ${relative(ROOT, path)}`);\n  }\n}\n\n",
        new: '',
      },
    ],
    check: { test: 'tests/kb-reach.test.ts', name: 'fails kb:asset-check on a serializing call' },
  },
  {
    label: 'E22 client drops the solutions it received',
    edits: [
      {
        path: 'src/engine/client.ts',
        old: "      case 'solutions':\n        return { kind: 'solutions', solutions: response.solutions };",
        new: "      case 'solutions':\n        return { kind: 'solutions', solutions: [] };",
      },
    ],
    check: {
      test: 'tests/engine-client-live.test.ts',
      name: 'seven category-A solutions through EngineClient',
    },
  },
  {
    label: 'R34 hard reset keeps the old worker alive',
    edits: [
      {
        path: 'src/engine/client.ts',
        old: '    this.#worker?.terminate();\n    this.#worker = undefined;\n    // Retiring the generation before settling keeps a late response from the dead',
        new: '    this.#worker = undefined;\n    // Retiring the generation before settling keeps a late response from the dead',
      },
    ],
    check: { test: 'tests/engine-client-live.test.ts', name: 'drops an asserted overlay' },
  },
  {
    label: 'I07 closed ArrowUp opens at the selection',
    edits: [
      {
        path: 'src/questions/QuestionCombobox.svelte',
        old: "      if (key === 'ArrowDown' || key === 'Enter' || key === ' ') {\n        event.preventDefault();\n        show();\n      } else if (key === 'ArrowUp' || key === 'Home' || key === 'End') {\n        // K2 + K4: these three open at a fixed end, not at the selection.\n        event.preventDefault();\n        show();\n        activeIndex = key === 'End' ? LAST : 0;",
        new: "      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {\n        event.preventDefault();\n        show();\n      } else if (key === 'Home' || key === 'End') {\n        event.preventDefault();\n        show();\n        activeIndex = key === 'Home' ? 0 : LAST;",
      },
    ],
    check: { test: 'tests/question-combobox.dom.test.ts', name: 'K2 opens on ArrowUp' },
  },
  {
    label: 'I09 fresh prefix searches after the active option',
    edits: [
      {
        path: 'src/questions/QuestionCombobox.svelte',
        old: '    const first = scan(prefix, 0);',
        new: '    const first = scan(prefix, after);',
      },
    ],
    check: {
      test: 'tests/question-combobox.dom.test.ts',
      name: 'K5 opens a fresh prefix at the first match',
    },
  },
  {
    label: 'I23 typeahead window shortened to 1 ms',
    edits: [
      {
        path: 'src/questions/QuestionCombobox.svelte',
        old: 'const TYPEAHEAD_MS = 500;',
        new: 'const TYPEAHEAD_MS = 1;',
      },
    ],
    check: { test: 'tests/question-combobox.dom.test.ts', name: 'K5 holds the prefix buffer' },
  },
  {
    label: 'I23 typeahead window stretched to 599 ms',
    edits: [
      {
        path: 'src/questions/QuestionCombobox.svelte',
        old: 'const TYPEAHEAD_MS = 500;',
        new: 'const TYPEAHEAD_MS = 599;',
      },
    ],
    check: { test: 'tests/question-combobox.dom.test.ts', name: 'K5 holds the prefix buffer' },
  },
  {
    label: 'I03 question-literal scan removed from the gate',
    edits: [
      {
        path: 'tools/kb/check.mjs',
        old: "for (const root of QUESTION_ROOTS) {\n  for (const path of walk(join(ROOT, root))) {\n    const source = readFileSync(path, 'latin1');\n    for (const question of questions) {\n      if (source.includes(question)) fail(`catalog question text in ${relative(ROOT, path)}`);\n    }\n  }\n}\n",
        new: '',
      },
    ],
    check: { test: 'tests/kb-reach.test.ts', name: 'copied question sentence' },
  },
  {
    label: 'R35 reset reports ready without verifying the replacement',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: '    if (\n      contract.schemaVersion !== expected.schemaVersion ||\n      contract.documents !== expected.documents\n    ) {',
        new: '    if (false) {',
      },
    ],
    check: { test: 'tests/engine-recovery.test.ts', name: 'REPLACEMENT engine' },
  },
  {
    label: 'R35 readOutcome tests depth before inference',
    edits: [
      {
        path: 'src/engine/budget.ts',
        old: "  const inference = bindings.BudgetInference_;\n  if (inference?.kind === 'atom' && inference.value === 'inference_limit_exceeded') {\n    return { kind: 'limit', limit: 'inference' };\n  }\n  const depth = bindings.BudgetDepth_;\n  if (depth?.kind === 'atom' && depth.value === 'depth_limit_exceeded') {\n    return { kind: 'limit', limit: 'depth' };\n  }\n",
        new: "  const depth = bindings.BudgetDepth_;\n  if (depth?.kind === 'atom' && depth.value === 'depth_limit_exceeded') {\n    return { kind: 'limit', limit: 'depth' };\n  }\n  const inference = bindings.BudgetInference_;\n  if (inference?.kind === 'atom' && inference.value === 'inference_limit_exceeded') {\n    return { kind: 'limit', limit: 'inference' };\n  }\n",
      },
    ],
    check: { test: 'tests/engine-recovery.test.ts', name: 'outer inference limit' },
  },
  {
    label: 'R35 main-thread module imports swipl-wasm',
    edits: [
      {
        path: 'src/engine/terms.ts',
        old: 'export type PlInteger',
        new: "import 'swipl-wasm';\n\nexport type PlInteger",
      },
    ],
    check: ['node', 'tools/engine-check.mjs'],
  },
  {
    label: 'R35 an unpinned export escapes the decode trap battery',
    edits: [
      {
        path: 'src/engine/terms.ts',
        old: 'export class DecodeError',
        new: 'export function sneak(): void {}\n\nexport class DecodeError',
      },
    ],
    check: ['node', 'tools/engine-check.mjs'],
  },
  {
    label: 'U7-26 a font pin loosened to a range',
    edits: [
      {
        path: 'package.json',
        old: '"@fontsource-variable/literata": "5.3.0"',
        new: '"@fontsource-variable/literata": "^5.3.0"',
      },
    ],
    check: ['node', 'tools/presentation-check.mjs'],
  },
  {
    label: 'U7-26 a face loses font-display swap',
    edits: [
      {
        path: 'src/app.css',
        old: "  font-display: swap;\n  src: url('@fontsource-variable/literata/files/literata-latin-wght-normal.woff2')",
        new: "  src: url('@fontsource-variable/literata/files/literata-latin-wght-normal.woff2')",
      },
    ],
    check: ['node', 'tools/presentation-check.mjs'],
  },
  {
    label: 'U7-26 a face fetches its font from a CDN',
    edits: [
      {
        path: 'src/app.css',
        old: "url('@fontsource-variable/literata/files/literata-latin-wght-normal.woff2')",
        new: "url('https://fonts.gstatic.com/s/literata/literata-latin.woff2')",
      },
    ],
    check: ['node', 'tools/presentation-check.mjs'],
  },
  {
    label: 'U7-26 a face ships a subset outside latin',
    edits: [
      {
        path: 'src/app.css',
        old: 'literata-latin-ext-wght-normal.woff2',
        new: 'literata-cyrillic-wght-normal.woff2',
      },
    ],
    check: ['node', 'tools/presentation-check.mjs'],
  },
  {
    label: 'U7-26 a face names a file the package does not contain',
    edits: [
      {
        path: 'src/app.css',
        old: 'literata-latin-ext-wght-normal.woff2',
        new: 'literata-latin-ext-wght-bold.woff2',
      },
    ],
    check: ['node', 'tools/presentation-check.mjs'],
  },
  {
    label: "U7-26 a family carries the package's Variable suffix",
    edits: [
      {
        path: 'src/app.css',
        old: "font-family: 'Atkinson Hyperlegible Mono';\n  font-style: normal;\n  font-weight: 200 800;\n  font-display: swap;\n  src: url('@fontsource-variable/atkinson-hyperlegible-mono/files/atkinson-hyperlegible-mono-latin-wght-normal.woff2')",
        new: "font-family: 'Atkinson Hyperlegible Mono Variable';\n  font-style: normal;\n  font-weight: 200 800;\n  font-display: swap;\n  src: url('@fontsource-variable/atkinson-hyperlegible-mono/files/atkinson-hyperlegible-mono-latin-wght-normal.woff2')",
      },
    ],
    check: ['node', 'tools/presentation-check.mjs'],
  },
  {
    label: 'U7-26 two faces resolve to one file, leaving latin-ext unshipped',
    edits: [
      {
        path: 'src/app.css',
        old: 'atkinson-hyperlegible-mono-latin-ext-wght-normal.woff2',
        new: 'atkinson-hyperlegible-mono-latin-wght-normal.woff2',
      },
    ],
    check: ['node', 'tools/presentation-check.mjs'],
  },
  {
    label: 'U7-26 a shipped OFL drifts from the package it came from',
    edits: [
      {
        path: 'public/licenses/literata.txt',
        old: 'literata) Literata-Italic',
        new: 'literata) Literata-Oblique',
      },
    ],
    check: ['node', 'tools/presentation-check.mjs'],
  },
  {
    label: 'U7-20 the combobox field loses overflow containment',
    edits: [
      {
        path: 'src/questions/QuestionCombobox.svelte',
        old: '    overflow-wrap: anywhere;\n    cursor: pointer;\n  }\n\n  .box:focus-visible',
        new: '    cursor: pointer;\n  }\n\n  .box:focus-visible',
      },
    ],
    check: ['node', 'tools/presentation-check.mjs'],
  },
  {
    label: 'U7-20 a live status surface loses overflow containment',
    edits: [
      {
        path: 'src/demo/RunControls.svelte',
        old: '    line-height: 1.45;\n    overflow-wrap: anywhere;\n  }\n\n  .status {',
        new: '    line-height: 1.45;\n  }\n\n  .status {',
      },
    ],
    check: ['node', 'tools/presentation-check.mjs'],
  },
  {
    label: 'C3 a failed page draw keeps Load page viewer disabled',
    edits: [
      {
        path: 'src/provenance/PageViewer.svelte',
        old: "    disabled={open && viewer.kind !== 'failed'}",
        new: '    disabled={open}',
      },
    ],
    check: {
      test: 'tests/page-viewer.dom.test.ts',
      name: 'a failed draw re-enables Load page viewer',
    },
  },
  {
    label: 'copy-quotes copy:check reads single-quoted English literals alone',
    edits: [
      {
        path: 'tools/copy-check.mjs',
        old: '    /(?:^|\\n)\\s*(?:\\/\\*\\*[\\s\\S]*?\\*\\/\\s*)?([\\w]+):\\s*((?:(?:\'(?:[^\'\\\\]|\\\\.)*\'|"(?:[^"\\\\]|\\\\.)*")(?:\\s*\\+)?\\s*)+)/g;',
        new: "    /(?:^|\\n)\\s*(?:\\/\\*\\*[\\s\\S]*?\\*\\/\\s*)?([\\w]+):\\s*((?:'(?:[^'\\\\]|\\\\.)*'(?:\\s*\\+)?\\s*)+)/g;",
      },
      {
        path: 'tools/copy-check.mjs',
        old: "    const text = [...group.matchAll(/'((?:[^'\\\\]|\\\\.)*)'|\"((?:[^\"\\\\]|\\\\.)*)\"/g)]\n      .map(([, single, double]) => single ?? double ?? '')\n      .join('');",
        new: "    const text = [...group.matchAll(/'((?:[^'\\\\]|\\\\.)*)'/g)].map(([, s]) => s ?? '').join('');",
      },
      {
        path: 'tools/copy-check.mjs',
        old: "  for (const [, quoted, double] of rest.matchAll(\n    /(?:^|[^\\w'\"])(?:(?:'|`)((?:[^'`\\\\\\n]|\\\\.){12,})(?:'|`)|\"((?:[^\"\\\\\\n]|\\\\.){12,})\")/g,\n  )) {\n    const text = quoted ?? double;\n    if (text !== undefined) out.push({ key: '<literal>', text });\n  }",
        new: "  for (const [, text] of rest.matchAll(/(?:^|[^\\w'])(?:'|`)((?:[^'`\\\\\\n]|\\\\.){12,})(?:'|`)/g)) {\n    if (text !== undefined) out.push({ key: '<literal>', text });\n  }",
      },
    ],
    check: ['node', 'tools/copy-check.mjs'],
  },
  {
    label: 'copy-quotes the Japanese register reads single-quoted bodies alone',
    edits: [
      {
        path: 'tools/copy-check.mjs',
        old: "const stringBodies = (slice) =>\n  [...slice.matchAll(/'((?:[^'\\\\]|\\\\.)*)'|\"((?:[^\"\\\\]|\\\\.)*)\"|`((?:[^`\\\\]|\\\\.)*)`/g)].map(\n    ([, quoted, double, template]) => quoted ?? double ?? template ?? '',\n  );",
        new: "const stringBodies = (slice) =>\n  [...slice.matchAll(/'((?:[^'\\\\]|\\\\.)*)'|`((?:[^`\\\\]|\\\\.)*)`/g)].map(\n    ([, quoted, template]) => quoted ?? template ?? '',\n  );",
      },
    ],
    check: ['node', 'tools/copy-check.mjs'],
  },
  {
    label: 'inv format:check: a source line the formatter would rewrite',
    edits: [
      {
        path: 'src/main.ts',
        old: "const target = document.getElementById('app');",
        new: 'const target = document.getElementById( "app" );',
      },
    ],
    check: ['pnpm', 'exec', 'prettier', '--check', '.'],
  },
  {
    label: 'inv lint: a component renders catalog text through an {@html} sink',
    edits: [
      {
        path: 'src/demo/AboutPanel.svelte',
        old: '<p>{t.DESCRIPTIONS.purpose}</p>',
        new: '<p>{@html t.DESCRIPTIONS.purpose}</p>',
      },
    ],
    check: ['pnpm', 'lint'],
  },
  {
    label: 'inv check: the app mounts on a number instead of its target element',
    edits: [
      {
        path: 'src/main.ts',
        old: 'export default mount(App, { target });',
        new: 'export default mount(App, { target: 1 });',
      },
    ],
    check: ['pnpm', 'check'],
  },
  {
    label: 'inv test:browser: the typeahead window shortened to 100 ms',
    edits: [
      {
        path: 'src/questions/QuestionCombobox.svelte',
        old: 'const TYPEAHEAD_MS = 500;',
        new: 'const TYPEAHEAD_MS = 100;',
      },
    ],
    check: ['pnpm', 'test:browser', 'tests/question-combobox.browser.test.ts'],
  },
  {
    label: 'inv kb-release: the vendored-tree grader passes a changed byte',
    edits: [
      {
        path: 'tools/kb/release.mjs',
        old: 'else if (gitBlobSha(bytes) !== sha) out.push(',
        new: 'else if (gitBlobSha(bytes) !== sha && false) out.push(',
      },
    ],
    check: { test: 'tests/kb-release.test.ts', name: 'R2 the vendored upstream tree equals' },
  },
  {
    label: 'inv upstream-ui: the port lets an orphan ACE or Prolog file ride along',
    edits: [
      {
        path: 'tools/kb/provenance.mjs',
        old: "refuse('file-orphan', path);",
        new: 'void path;',
      },
    ],
    check: { test: 'tests/upstream-ui-corpus.test.ts', name: 'U3 red/orphan-ace' },
  },
  {
    label: 'inv proof-identity: a provenance chunk keys a clause by the wrong line',
    edits: [
      {
        path: 'kb/generated/provenance/documents/cdc2022-opioid-rec01-imp01.json',
        old: '"line": 48,',
        new: '"line": 47,',
      },
    ],
    check: { test: 'tests/proof-identity.test.ts', name: 'keys every schema clause by a unique' },
  },
  {
    label:
      'inv chat-server-fake: the fake refuses a missing outputSchema without naming the contract',
    edits: [
      {
        path: 'tests/support/fake-codex.mjs',
        old: "      assert('outputSchema' in params, 'turn/start must carry the contract outputSchema');",
        new: "      assert('outputSchema' in params);",
      },
    ],
    check: { test: 'tests/chat-server-fake.test.ts', name: 'B1 B2 fake control' },
  },

  {
    label: 'inv chat-engine: model goal drops readonly option',
    edits: [
      {
        path: 'src/demo/DemoController.svelte.ts',
        old: 'client.query(goal, budget, context, signal, undefined, { readonly: true })',
        new: 'client.query(goal, budget, context, signal)',
      },
    ],
    check: { test: 'tests/chat-engine.test.ts', name: 'D7 createDemoEngine' },
  },
  {
    label: 'inv clinical-differential: premise ordinals start at one',
    edits: [
      {
        path: 'tools/kb/clinical.mjs',
        old: '`clinical_premise(${key},${String(ordinal)},(${groundTerm(goal, variables, skolem)})).`,',
        new: '`clinical_premise(${key},${String(ordinal + 1)},(${groundTerm(goal, variables, skolem)})).`,',
      },
    ],
    check: { test: 'tests/clinical-differential.test.ts', name: 'D2: preserves premise order' },
  },
  {
    label: 'inv corpus-browser.dom: section omitted from filter',
    edits: [
      {
        path: 'src/provenance/CorpusBrowser.svelte',
        old: '[row.id, row.region.id, row.region.section].some((field) =>',
        new: '[row.id, row.region.id].some((field) =>',
      },
    ],
    check: {
      test: 'tests/corpus-browser.dom.test.ts',
      name: 'filters by document, region or section',
    },
  },
  {
    label: 'inv demo-abort.dom: settled run cannot start again',
    edits: [
      {
        path: 'src/demo/DemoController.svelte.ts',
        old: "    const live = this.state.kind !== 'booting' && this.state.kind !== 'boot-error';",
        new: "    const live = this.state.kind === 'idle';",
      },
    ],
    check: { test: 'tests/demo-abort.dom.test.ts', name: 'A7 shows the heap limit' },
  },
  {
    label: 'inv demo-lifecycle: settled result leaves run active',
    edits: [
      {
        path: 'src/demo/DemoController.svelte.ts',
        old: "      this.state = { kind: 'settled', id, result };",
        new: "      this.state = { kind: 'running', id };",
      },
    ],
    check: { test: 'tests/demo-lifecycle.test.ts', name: 'R3 enters running synchronously' },
  },
  {
    label: 'inv demo-proof-controller: stale proof completion overwrites selection',
    edits: [
      {
        path: 'src/demo/DemoController.svelte.ts',
        old: '    if (this.#disposed || controller.signal.aborted || token !== this.#proofToken) return;',
        new: '    if (this.#disposed) return;',
      },
    ],
    check: {
      test: 'tests/demo-proof-controller.test.ts',
      name: 'aborts a prior selection and suppresses its stale completion',
    },
  },
  {
    label: 'inv boot-phases: unexpected progress ignored silently',
    edits: [
      {
        path: 'src/engine/client.ts',
        old: "          this.onProtocolViolation?.({\n            code: 'protocol',\n            message: `${response.kind} for ${response.id}, which reports none`,\n          });",
        new: '          void response;',
      },
    ],
    check: { test: 'tests/boot-phases.test.ts', name: 'progress for a request that reports none' },
  },
  {
    label: 'inv census: latin-ext face duplicates latin file',
    edits: [
      {
        path: 'src/app.css',
        old: 'literata-latin-ext-wght-normal.woff2',
        new: 'literata-latin-wght-normal.woff2',
      },
    ],
    check: {
      test: 'tests/census.test.ts',
      name: 'every figure the rules state equals its derivation',
    },
  },
  {
    label: 'inv palette-check: protan simulated with the identity matrix',
    edits: [
      {
        path: 'tools/palette-check.mjs',
        old: '    [0.152286, 1.052583, -0.204868],\n    [0.114503, 0.786281, 0.099216],\n    [-0.003882, -0.048116, 1.051998],',
        new: '    [1, 0, 0],\n    [0, 1, 0],\n    [0, 0, 1],',
      },
    ],
    check: { test: 'tests/palette-check.test.ts', name: 'P1 matches coloraide' },
  },
  {
    label: 'inv chat-client: malformed event line skipped',
    edits: [
      {
        path: 'src/chat/client.ts',
        old: "          if (event === undefined) return 'protocol';",
        new: '          if (event === undefined) continue;',
      },
    ],
    check: { test: 'tests/chat-client.test.ts', name: 'D8 malformed event line fails protocol' },
  },
  {
    label: 'inv chat-controller: malformed answer earns model label',
    edits: [
      {
        path: 'src/chat/ChatController.svelte.ts',
        old: "? [{ text: answer, source: 'model', queries: [], urls: [], label: 'unverified' }]",
        new: "? [{ text: answer, source: 'model', queries: [], urls: [], label: 'model' }]",
      },
    ],
    check: {
      test: 'tests/chat-controller.test.ts',
      name: 'D5 malformed final answer is exactly one raw unverified segment',
    },
  },
  {
    label: 'inv chat-events: answer missing text admitted',
    edits: [
      {
        path: 'src/chat/events.ts',
        old: 'return isText(value.text) ? { type: value.type, text: value.text } : undefined;',
        new: 'return isText(value.text) || value.text === undefined ? { type: value.type, text: value.text } : undefined;',
      },
    ],
    check: {
      test: 'tests/chat-events.test.ts',
      name: 'D1 rejects every missing required field and every non-string replacement',
    },
  },
  {
    label: 'inv chat-binding: query card drops engine outcome',
    edits: [
      {
        path: 'src/chat/ChatController.svelte.ts',
        old: '      card(call, { call, goal, evaluationDate: context.evaluationDate, outcome, result });',
        new: '      card(call, { call, goal, evaluationDate: context.evaluationDate, result });',
      },
    ],
    check: {
      test: 'tests/chat-binding.test.ts',
      name: 'D4 real controller cards and posted result change',
    },
  },
  {
    label: 'inv chat-panel.dom: source links accept every scheme',
    edits: [
      {
        path: 'src/chat/ChatPanel.svelte',
        old: "      return protocol === 'https:' || protocol === 'http:' ? url : '';",
        new: '      return url;',
      },
    ],
    check: {
      test: 'tests/chat-panel.dom.test.ts',
      name: 'V2 a search result URL that is not http',
    },
  },
  {
    label: 'inv chat-provenance: extra segment fields admitted',
    edits: [
      {
        path: 'src/chat/provenance.ts',
        old: '  return own.length === keys.length && keys.every((key) => own.includes(key));',
        new: '  return keys.every((key) => own.includes(key));',
      },
    ],
    check: {
      test: 'tests/chat-provenance.test.ts',
      name: 'D3 parseAnswer rejects every missing, mistyped or extra segment field',
    },
  },
  {
    label: 'inv chat-queue.dom: model goal runs before boot',
    edits: [
      {
        path: 'src/demo/DemoController.svelte.ts',
        old: '    if (run === undefined || !booted || this.#disposed) return undefined;',
        new: '    if (run === undefined || this.#disposed) return undefined;',
      },
    ],
    check: { test: 'tests/chat-queue.dom.test.ts', name: 'D7 no ready engine yields undefined' },
  },
  {
    label: 'inv chat-result: refused goal reported as executed',
    edits: [
      {
        path: 'src/chat/result.ts',
        old: '      return { ok: false, text: text.slice(0, TOOL_RESULT_MAX), shown: 0, total: 0 };',
        new: '      return { ok: true, text: text.slice(0, TOOL_RESULT_MAX), shown: 0, total: 0 };',
      },
    ],
    check: {
      test: 'tests/chat-result.test.ts',
      name: 'D2 real guard refusal returns the engine message',
    },
  },
  {
    label: 'inv clinical-answer-live: partial document answer admitted',
    edits: [
      {
        path: 'tools/kb/proof.mjs',
        old: 'clinical_derive(Doc,S,Rule,P), !, clinical_derived(Ss,Doc,T).\n',
        new: 'clinical_derive(Doc,S,Rule,P), !, clinical_derived(Ss,Doc,T).\nclinical_derived([_|Ss],Doc,T) :- clinical_derived(Ss,Doc,T).\n',
      },
    ],
    check: {
      test: 'tests/clinical-answer-live.test.ts',
      name: 'A6 withholding one document premises',
    },
  },
  {
    label: 'inv clinical-binding: erased clause leaves partial answer',
    edits: [
      {
        path: 'tools/kb/proof.mjs',
        old: 'clinical_derive(Doc,S,Rule,P), !, clinical_derived(Ss,Doc,T).\n',
        new: 'clinical_derive(Doc,S,Rule,P), !, clinical_derived(Ss,Doc,T).\nclinical_derived([_|Ss],Doc,T) :- clinical_derived(Ss,Doc,T).\n',
      },
    ],
    check: { test: 'tests/clinical-binding.test.ts', name: 'E2 erasing one cited clause' },
  },
  {
    label: 'inv clinical-gate-live: emitted gate lines offset by one',
    edits: [
      {
        path: 'tools/kb/clinical.mjs',
        old: "grounded.map(({ line }) => String(line)).join(',')",
        new: "grounded.map(({ line }) => String(line + 1)).join(',')",
      },
    ],
    check: { test: 'tests/clinical-gate-live.test.ts', name: 'T15 exact-site refutation' },
  },
  {
    label: 'inv clinical-proof-live: erased clause retains partial proof',
    edits: [
      {
        path: 'tools/kb/proof.mjs',
        old: 'clinical_derive(Doc,S,Rule,P), !, clinical_derived(Ss,Doc,T).\n',
        new: 'clinical_derive(Doc,S,Rule,P), !, clinical_derived(Ss,Doc,T).\nclinical_derived([_|Ss],Doc,T) :- clinical_derived(Ss,Doc,T).\n',
      },
    ],
    check: { test: 'tests/clinical-proof-live.test.ts', name: 'B5 erasing a cited clause line' },
  },
  {
    label: 'inv clinical-records: multiple antecedents admitted',
    edits: [
      {
        path: 'tools/kb/clinical.mjs',
        old: '        if (bodies.length !== 1) {',
        new: '        if (bodies.length === 0) {',
      },
    ],
    check: { test: 'tests/clinical-records.test.ts', name: 'T5 one antecedent per sentence' },
  },
  {
    label: 'inv corpus-index: unsupported schema admitted',
    edits: [
      {
        path: 'src/provenance/model.ts',
        old: "  if (root.schemaVersion !== 1) throw new Error('corpus index has an unsupported schema');",
        new: "  if (root.schemaVersion === 0) throw new Error('corpus index has an unsupported schema');",
      },
    ],
    check: {
      test: 'tests/corpus-index.test.ts',
      name: 'refuses a malformed row rather than listing it',
    },
  },
  {
    label: 'inv engine-readonly-client: drops requested readonly flag',
    edits: [
      {
        path: 'src/engine/client.ts',
        old: "        ? { kind: 'query', goal, budget: spec, context: admitted, readonly: true }",
        new: "        ? { kind: 'query', goal, budget: spec, context: admitted }",
      },
    ],
    check: {
      test: 'tests/engine-readonly-client.test.ts',
      name: 'G8 posts readonly true only when explicitly selected',
    },
  },
  {
    label: 'inv graph-live: neighborhood depth cutoff off by one',
    edits: [
      {
        path: 'src/graph/model.ts',
        old: '      if (current === undefined || current.depth >= depth) continue;\n      const candidates = this.incident(current.id)',
        new: '      if (current === undefined || current.depth + 1 >= depth) continue;\n      const candidates = this.incident(current.id)',
      },
    ],
    check: {
      test: 'tests/graph-live.test.ts',
      name: 'opens a bounded, connected document neighborhood',
    },
  },
  {
    label: 'inv engine-abort-live: heap trap loses heap classification',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: "      this.#aborted = lines.some((line) => OUT_OF_MEMORY.test(line)) ? 'heap' : 'aborted';",
        new: "      this.#aborted = 'aborted';",
      },
    ],
    check: { test: 'tests/engine-abort-live.test.ts', name: 'A2 reports heap limit' },
  },
  {
    label: 'inv engine-abort-session: later requests reuse aborted runtime',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: '  #require(): Engine {\n    if (this.#aborted !== undefined) throw new RuntimeAborted(ABORTED);',
        new: '  #require(): Engine {',
      },
    ],
    check: {
      test: 'tests/engine-abort-session.test.ts',
      name: 'A4 preserves the aborted invariant',
    },
  },
  {
    label: 'inv engine-fallback: fallback document count unchecked',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: '      contract.schemaVersion !== expected.schemaVersion ||\n      contract.documents !== expected.documents',
        new: '      contract.schemaVersion !== expected.schemaVersion',
      },
    ],
    check: { test: 'tests/engine-fallback.test.ts', name: 'F5 fallback documents mismatch' },
  },
  {
    label: 'inv engine-heap: allocator trap becomes generic abort',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: "      this.#aborted = lines.some((line) => OUT_OF_MEMORY.test(line)) ? 'heap' : 'aborted';",
        new: "      this.#aborted = 'aborted';",
      },
    ],
    check: { test: 'tests/engine-heap.test.ts', name: 'A1 returns heap limit' },
  },
  {
    label: 'inv engine-readonly-budget: atom builder joins builtin allowlist',
    edits: [
      {
        path: 'src/engine/readonly.ts',
        old: "const BUILTINS = new Set([\n  '=/2',",
        new: "const BUILTINS = new Set([\n  'atom_concat/3',\n  '=/2',",
      },
    ],
    check: { test: 'tests/engine-readonly-budget.test.ts', name: 'G1 refuses 32 atom doublings' },
  },
  {
    label: 'inv engine-readonly-guard: disjunction needs only one KB branch',
    edits: [
      {
        path: 'src/engine/readonly.ts',
        old: '      return (guarded ? reads(first) : branch(first)) && branch(second);',
        new: '      return (guarded ? reads(first) : branch(first)) || branch(second);',
      },
    ],
    check: {
      test: 'tests/engine-readonly-guard.test.ts',
      name: 'G10 requires a KB read on every way',
    },
  },
  {
    label: 'inv engine-readonly-session: accepts truthy readonly flags',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: "  if (flag !== true) throw new GuardRefusal('the readonly flag must be true when present');",
        new: "  if (!flag) throw new GuardRefusal('the readonly flag must be true when present');",
      },
    ],
    check: {
      test: 'tests/engine-readonly-session.test.ts',
      name: 'G7 rejects malformed posted readonly',
    },
  },
  {
    label: 'inv engine-runtime-facts: integers reencode as atoms',
    edits: [
      {
        path: 'src/engine/terms.ts',
        old: "      case 'atom':\n      case 'integer':\n      case 'float':\n        return term.value;",
        new: "      case 'integer':\n        return String(term.value);\n      case 'atom':\n      case 'float':\n        return term.value;",
      },
    ],
    check: {
      test: 'tests/engine-runtime-facts.test.ts',
      name: 'corrupts a guideline id round-tripped through JSON',
    },
  },
  {
    label: 'inv engine-u2-port: unmatched response is silently dropped',
    edits: [
      {
        path: 'src/engine/client.ts',
        old: "        this.onProtocolViolation?.({\n          code: 'protocol',\n          message: `response ${response.id} matched no pending request`,\n        });\n        return;",
        new: '        return;',
      },
    ],
    check: { test: 'tests/engine-u2-port.test.ts', name: 'P2.2 reports an unmatched response id' },
  },
  {
    label: 'inv engine-u3-port: maximum budget is excluded',
    edits: [
      {
        path: 'src/engine/budget.ts',
        old: '    if (value > BUDGET_MAX[field]) {',
        new: '    if (value >= BUDGET_MAX[field]) {',
      },
    ],
    check: { test: 'tests/engine-u3-port.test.ts', name: 'P1.2 — zero' },
  },
  {
    label: 'inv graph-condition-merges: kept scope replaced by folded scope',
    edits: [
      {
        path: 'tools/kb/graph.mjs',
        old: '              keptWorld: conditionWorlds.get(key) ?? -1,',
        new: '              keptWorld: world(clause, call),',
      },
    ],
    check: { test: 'tests/graph-condition-merges.test.ts', name: 'records 13 negated folds' },
  },
  {
    label: 'inv graph-annotations: threshold scope taken from the comparison goal',
    edits: [
      {
        path: 'tools/kb/graph.mjs',
        old: "            'condition bound of',\n            card.call,",
        new: "            'condition bound of',\n            call,",
      },
    ],
    check: { test: 'tests/graph-annotations.test.ts', name: 'A4 holds every threshold' },
  },
  {
    label: 'inv graph-model: scope terminal reference unchecked',
    edits: [
      {
        path: 'src/graph/model.ts',
        old: '    if (scope.chain.at(-1) !== scope.reference) {\n      throw new GraphDataError(`scopes[${String(index)}].chain must end with its reference`);\n    }\n',
        new: '',
      },
    ],
    check: {
      test: 'tests/graph-model.test.ts',
      name: 'rejects scope chain with the wrong terminal reference by field',
    },
  },
  {
    label: 'inv graph-scope: empty scope table accepted',
    edits: [
      {
        path: 'tools/kb/graph.mjs',
        old: "    return ['scopes table is empty, so graph scope validation grades no record'];",
        new: '    return [];',
      },
    ],
    check: { test: 'tests/graph-scope.test.ts', name: 'validates the emitted scope shape' },
  },
  {
    label: 'inv graph-semantics.review: argument source role unchecked',
    edits: [
      {
        path: 'src/graph/model.ts',
        old: "  argument: ['event'],\n  preposition: ['event'],",
        new: "  preposition: ['event'],",
      },
    ],
    check: { test: 'tests/graph-semantics.review.test.ts', name: 'rejects an argument edge' },
  },
  {
    label: 'inv graph-shortcut-justification: far scope copied from near end',
    edits: [
      {
        path: 'src/graph/model.ts',
        old: '        farScopeOperators: targetScope,',
        new: '        farScopeOperators: nearScope,',
      },
    ],
    check: {
      test: 'tests/graph-shortcut-justification.test.ts',
      name: 'records the 54 shortcuts whose endpoint scopes contradict',
    },
  },
  {
    label: 'inv i18n.dom: document language stays English',
    edits: [
      {
        path: 'src/i18n/locale.svelte.ts',
        old: '  document.documentElement.lang = next;',
        new: "  document.documentElement.lang = 'en';",
      },
    ],
    check: {
      test: 'tests/i18n.dom.test.ts',
      name: 'switches the interface, the lang attribute and the document title',
    },
  },
  {
    label: 'inv m1u5-port.dom: active option scroll aligns at start',
    edits: [
      {
        path: 'src/questions/QuestionCombobox.svelte',
        old: "    document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: 'nearest' });",
        new: "    document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: 'start' });",
      },
    ],
    check: {
      test: 'tests/m1u5-port.dom.test.ts',
      name: 'B1 every active-option change scrolls that option with nearest block alignment',
    },
  },
  {
    label: 'inv m1u7-port.dom: first font licence link omitted',
    edits: [
      {
        path: 'src/demo/AboutPanel.svelte',
        old: '    {#each FONT_LICENCES as licence (licence.href)}',
        new: '    {#each FONT_LICENCES.slice(1) as licence (licence.href)}',
      },
    ],
    check: {
      test: 'tests/m1u7-port.dom.test.ts',
      name: 'A7 links every contracted font licence from the disclosure',
    },
  },
  {
    label: 'inv provenance-ladder.dom: graph focus drops proof lines',
    edits: [
      {
        path: 'src/provenance/model.ts',
        old: '    lines: [...new Set(clauses.map((step) => step.line))].sort((left, right) => left - right),',
        new: '    lines: [],',
      },
    ],
    check: {
      test: 'tests/provenance-ladder.dom.test.ts',
      name: 'links the proof to the graph and pairs keyboard-selected alignment spans',
    },
  },
  {
    label: 'inv network-section.dom: the trace goes while the next source is proved',
    edits: [
      {
        path: 'src/App.svelte',
        old: "    } else if (provenance.kind !== 'loading') held = null;",
        new: '    } else held = null;',
      },
    ],
    check: {
      test: 'tests/network-section.dom.test.ts',
      name: 'A2.4 the next source keeps the trace view while its proof runs, then shows in place',
    },
  },
  {
    label: 'inv question-combobox.browser: active descendant never exposed',
    edits: [
      {
        path: 'src/questions/QuestionCombobox.svelte',
        old: '      aria-activedescendant={open ? optionId(activeIndex) : undefined}',
        new: '      aria-activedescendant={undefined}',
      },
    ],
    check: ['pnpm', 'test:browser', 'tests/question-combobox.browser.test.ts'],
  },
  {
    label: 'inv trace-failure.dom: failed proof shown as unavailable',
    edits: [
      {
        path: 'src/provenance/ProvenanceLadder.svelte',
        old: "      case 'failure':\n        return TEXT.traceFailure();",
        new: "      case 'failure':\n        return TEXT.traceUnavailable();",
      },
    ],
    check: {
      test: 'tests/trace-failure.dom.test.ts',
      name: 'renders TEXT.traceFailure when the proof request fails, in both locales',
    },
  },
  {
    label: 'inv kb-live: reported document count off by one',
    edits: [
      {
        path: 'tools/kb/produce.mjs',
        old: "    documents: Number(documents['N']),",
        new: "    documents: Number(documents['N']) + 1,",
      },
    ],
    check: { test: 'tests/kb-live.test.ts', name: 'loads the saved state into a live engine' },
  },
  {
    label: 'inv licences: package name substitutes for licence text',
    edits: [
      {
        path: 'tools/licences.mjs',
        old: '    .filter((notice) => !text.includes(section(notice)))',
        new: '    .filter((notice) => !text.includes(notice.name))',
      },
    ],
    check: {
      test: 'tests/licences.test.ts',
      name: 'carries each package licence file verbatim and refuses one it omits',
    },
  },
  {
    label: 'inv m1u7-port: a non-role root token planted',
    edits: [
      {
        path: 'src/app.css',
        old: '  --surface: #f5f7f9;',
        new: '  --surface: #f5f7f9;\n  --zz-unrolled: #000;',
      },
    ],
    check: { test: 'tests/m1u7-port.test.ts', name: 'T1 defines only role-named root tokens' },
  },
  {
    label: 'inv mutant-anchors: exported-query mutant retains a stale anchor',
    edits: [
      {
        path: 'tools/mutants.mjs',
        old: "        old: '  if (unexpected.length > 0 || missing.length > 0) {',\n",
        new: "        old: '  if (unexpected.length > 0 || missing.length > 0) { /* retired anchor */',\n",
      },
    ],
    check: {
      test: 'tests/mutant-anchors.test.ts',
      name: 'finds every mutant anchor exactly once in the tree',
    },
  },
  {
    label: 'inv proof-live: inference exhaustion reported as depth',
    edits: [
      {
        path: 'src/engine/budget.ts',
        old: "    return { kind: 'limit', limit: 'inference' };",
        new: "    return { kind: 'limit', limit: 'depth' };",
      },
    ],
    check: {
      test: 'tests/proof-live.test.ts',
      name: 'surfaces a proof budget trip as a typed limit',
    },
  },
  {
    label: 'inv provenance-model: overlapping spans are accepted',
    edits: [
      {
        path: 'src/provenance/model.ts',
        old: '    if (span.start < cursor || span.end > points.length)',
        new: '    if (span.end > points.length)',
      },
    ],
    check: {
      test: 'tests/provenance-model.test.ts',
      name: 'rejects overlapping, out-of-bounds, and text-mismatched spans',
    },
  },
  {
    label: 'inv question-link.dom: unknown id falls back to first question',
    edits: [
      {
        path: 'src/questions/link.ts',
        old: '  return QUESTION_IDS.find((known) => known === id) ?? null;',
        new: '  return QUESTION_IDS.find((known) => known === id) ?? QUESTION_IDS[0];',
      },
    ],
    check: {
      test: 'tests/question-link.dom.test.ts',
      name: 'ignores an id outside the catalog and strips it without a history entry',
    },
  },
  {
    label: 'inv questions-u4-port: service accepts case-folded ids',
    edits: [
      {
        path: 'src/questions/service.ts',
        old: "    if (!isQuestionId(id)) return { kind: 'rejected', reason: 'unknown-id' };\n    const entry = QUESTION_CATALOG[id];",
        new: "    if (typeof id === 'string') id = id.toLowerCase();\n    if (!isQuestionId(id)) return { kind: 'rejected', reason: 'unknown-id' };\n    const entry = QUESTION_CATALOG[id];",
      },
    ],
    check: {
      test: 'tests/questions-u4-port.test.ts',
      name: 't.case P1.1/P1.3 rejects case folds and punctuation variants',
    },
  },
  {
    label: 'inv semantic-graph.dom: client HTTP errors pass response guard',
    edits: [
      {
        path: 'src/graph/SemanticGraph.svelte',
        old: '      if (!response.ok) throw new Error(`graph asset returned HTTP ${String(response.status)}`);',
        new: '      if (response.status >= 500) throw new Error(`graph asset returned HTTP ${String(response.status)}`);',
      },
    ],
    check: {
      test: 'tests/semantic-graph.dom.test.ts',
      name: 'reports a failed asset request and retries from an explicit control',
    },
  },
  {
    label: 'inv solution-streaming.dom: latest answer replaces earlier answers',
    edits: [
      {
        path: 'src/demo/DemoController.svelte.ts',
        old: '      this.state = { ...state, solutions: [...(state.solutions ?? []), solution] };',
        new: '      this.state = { ...state, solutions: [solution] };',
      },
    ],
    check: {
      test: 'tests/solution-streaming.dom.test.ts',
      name: 'shows each streamed answer while the run is busy, then the settled answer',
    },
  },
  {
    label: 'inv validate-report: unknown no longer marks a placeholder',
    edits: [
      {
        path: 'tools/validate-report.mjs',
        old: "const PLACEHOLDER = new Set(['unknown', 'todo', 'tbd', 'n/a', 'na', '-', '?', '']);",
        new: "const PLACEHOLDER = new Set(['todo', 'tbd', 'n/a', 'na', '-', '?', '']);",
      },
    ],
    check: { test: 'tests/validate-report.test.ts', name: 'refuses a seeded all-unknown skeleton' },
  },
  {
    label: 'inv smoke: package licence omits LLVM exception',
    edits: [
      {
        path: 'package.json',
        old: '  "license": "Apache-2.0 WITH LLVM-exception",',
        new: '  "license": "Apache-2.0",',
      },
    ],
    check: {
      test: 'tests/smoke.test.ts',
      name: 'carries the project name and the LICENSE identifier',
    },
  },
  {
    label: "inv inventory: the inventory drops the validate-report suite's row",
    edits: [
      {
        path: '.agent/contracts/mnt5-inventory.md',
        old: '| `tests/validate-report.test.ts` | off | report grader counts unknown placeholders as filled findings | mutate | `inv validate-report: unknown no longer marks a placeholder` |\n',
        new: '',
      },
    ],
    check: { test: 'tests/inventory.test.ts', name: 'lists every suite, gate step and lane' },
  },
  {
    label: "inv toolchain-pins: the TypeScript pin reads another package's manifest",
    edits: [
      {
        path: 'tests/toolchain-pins.test.ts',
        old: "expect(capFailures(manifest('typescript-eslint'), manifest('typescript'))).toEqual([]);",
        new: "expect(capFailures(manifest('typescript-eslint'), manifest('eslint'))).toEqual([]);",
      },
    ],
    check: { test: 'tests/toolchain-pins.test.ts', name: 'caps TypeScript below 6.1' },
  },
  {
    label: 'spec-check-suite a ticked row passes without its SHA',
    edits: [
      {
        path: 'tools/spec-check.mjs',
        old: 'else if (!/^- \\[x\\] [0-9a-f]{7,40} /u.test(item)) {',
        new: 'else if (!/^- \\[x\\] /u.test(item)) {',
      },
    ],
    check: { test: 'tests/spec-check.test.ts', name: 'its SHA control on a planted row' },
  },
  {
    label: 'spec-check-suite an open unit passes as a plain bullet',
    edits: [
      {
        path: 'tools/spec-check.mjs',
        old: "if (item.startsWith('- [ ] ')) continue;",
        new: "if (!item.startsWith('- [x] ')) continue;",
      },
    ],
    check: { test: 'tests/spec-check.test.ts', name: 'its open-unit controls on a planted row' },
  },
  {
    label: "inv axe-contrast.browser: the probe's pair made readable",
    edits: [
      {
        path: 'tests/support/axe-contrast.ts',
        old: '\'<p style="color:#777;background:#787878">nearly invisible text</p>\'',
        new: '\'<p style="color:#000;background:#fff">plainly readable text</p>\'',
      },
    ],
    check: ['pnpm', 'test:browser', 'tests/axe-contrast.browser.test.ts'],
  },
  {
    label: "m10 a compound named $t is handed to the wrapper's encoder",
    edits: [
      {
        path: 'src/engine/terms.ts',
        old: "        // The wrapper's `toProlog` reads `$t` as the type tag, which this name's arguments\n        // overwrite. Refused, as a dict is.\n        if (term.functor === '$t') {\n          throw new DecodeError('a compound named $t cannot re-enter the engine');\n        }\n",
        new: '',
      },
    ],
    check: { test: 'tests/engine-term-identity.test.ts', name: 'refuses its re-entry by name' },
  },
  {
    label: 'm4 a compound named functor fails to decode',
    edits: [
      {
        path: 'src/engine/terms.ts',
        old: "  // A compound NAMED `functor` writes its arguments over the name it was just given. A dict\n  // spelling the same keys is no wrapper compound, so it stays out and fails closed below.\n  if (value.$t === 't' && Array.isArray(value.functor) && wrapperCompound(value)) {\n    return compound('functor', value.functor);\n  }\n",
        new: '',
      },
    ],
    check: { test: 'tests/engine-term-identity.test.ts', name: 'compound named functor' },
  },
  {
    label: 'm18 close leaves a retired child running',
    edits: [
      {
        path: 'server/chat.mjs',
        old: '    this.#onExit(child);\n    this.#dismiss(child);\n  }',
        new: '    this.#onExit(child);\n    void child.close();\n  }',
      },
    ],
    check: { test: 'tests/chat-server.test.ts', name: 'close awaits every child' },
  },
  {
    label: 'f1 a dict spelling a compound named functor takes its arm',
    edits: [
      {
        path: 'src/engine/terms.ts',
        old: "if (value.$t === 't' && Array.isArray(value.functor) && wrapperCompound(value)) {",
        new: "if (value.$t === 't' && Array.isArray(value.functor)) {",
      },
    ],
    check: { test: 'tests/engine-term-identity.test.ts', name: 'dict whose keys spell' },
  },
  {
    label: 'f1 a dict spelling a compound named $t takes its arm',
    edits: [
      {
        path: 'src/engine/terms.ts',
        old: "if (Array.isArray(value.$t) && value.functor === '$t' && wrapperCompound(value)) {",
        new: "if (Array.isArray(value.$t) && value.functor === '$t') {",
      },
    ],
    check: { test: 'tests/engine-term-identity.test.ts', name: 'dict whose keys spell' },
  },
  {
    label: 'f2 a second close skips the first close drain',
    edits: [
      {
        path: 'server/chat.mjs',
        old: '    this.#closing ??= this.#drain();\n    return this.#closing;',
        new: '    if (this.#closing) return Promise.resolve();\n    this.#closing = this.#drain();\n    return this.#closing;',
      },
    ],
    check: { test: 'tests/chat-server.test.ts', name: 'second close waits' },
  },
  {
    label: 'm21 a zero-arity compound re-enters as an atom',
    edits: [
      {
        path: 'src/engine/terms.ts',
        old: '        if (term.args.length === 0) {\n          throw new DecodeError(\n            `a zero-arity compound cannot re-enter the engine (${term.functor})`,\n          );\n        }\n',
        new: '',
      },
    ],
    check: { test: 'tests/engine-term-identity.test.ts', name: 'zero-arity compound' },
  },
  {
    label: 'm15 claims:check reads the first line of each Artifacts bullet alone',
    edits: [
      {
        path: 'tools/claims-sweep.mjs',
        old: "  for (const unit of units(artifacts?.[1] ?? '')) {\n    if (unit.text.startsWith('- ')) {\n      rows.push({\n        source: 'spec',\n        at: '.agent/spec.md Artifacts',\n        hash: digest(unit.text),\n        claim: cell(unit.text),",
        new: "  for (const line of (artifacts?.[1] ?? '').split('\\n')) {\n    if (line.trim().startsWith('- ')) {\n      rows.push({\n        source: 'spec',\n        at: '.agent/spec.md Artifacts',\n        hash: digest(line.trim()),\n        claim: cell(line.trim()),",
      },
    ],
    check: ['node', 'tools/claims-sweep.mjs'],
  },
  {
    label: 'inv proof-comparison: the decoder reads a comparison as a negation',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: "steps.push({ kind: 'comparison', goal: this.#display(engine, display(goal), late) });",
        new: "steps.push({ kind: 'negation', goal: this.#display(engine, display(goal), late) });",
      },
    ],
    check: { test: 'tests/proof-comparison.test.ts', name: 'K5' },
  },
  {
    label: 'm14 claims:check reads rules frontmatter as prose',
    edits: [{ path: 'tools/claims-sweep.mjs', old: '    if (index < body) return;\n', new: '' }],
    check: ['node', 'tools/claims-sweep.mjs'],
  },
  {
    label: 'n13 a dict spelling a compound with a string name takes the first arm',
    edits: [
      {
        path: 'src/engine/terms.ts',
        old: "if (value.$t === 't' && typeof value.functor === 'string' && wrapperCompound(value)) {",
        new: "if (value.$t === 't' && typeof value.functor === 'string') {",
      },
    ],
    check: { test: 'tests/engine-term-identity.test.ts', name: 'string name' },
  },
  {
    label: 'n17 the repeated-index control repeats a line the real queue lacks',
    edits: [
      {
        path: 'tools/claims-sweep.mjs',
        old: "  const indexed = rewriteIndex(queue.replace('\\n## Index — ', `\\n${plantedRow}\\n## Index — `));\n",
        new: '  const indexed = queue;\n',
      },
    ],
    check: ['node', 'tools/claims-sweep.mjs'],
  },
  {
    label: 'mv5 chromiumfish resolver scans one level',
    edits: [
      {
        path: 'tools/browser.mjs',
        old: '    for (const dir of [root, ...sets.map((set) => join(root, set))]) {',
        new: '    for (const dir of [root]) {',
      },
    ],
    check: { test: 'tests/chromiumfish-resolve.test.ts', name: 'pnpm 11' },
  },
  {
    label: 'n20-close C2-1 ci:gate trusts the run record over a failed watch',
    edits: [
      {
        path: 'tools/ci-gate.mjs',
        old: 'if (watch.error !== undefined || watch.status === null) {',
        new: 'if (false) {',
      },
      {
        path: 'tools/ci-gate.mjs',
        old: "if (watch.status !== 0 || conclusion !== 'success' || jobs.length === 0 || red.length > 0) {",
        new: "if (conclusion !== 'success' || red.length > 0) {",
      },
    ],
    check: { test: 'tests/ci-gate.test.ts', name: 'killed watch' },
  },
  {
    label: 'n20-close G1-1 shell:check discovery misses ash scripts',
    edits: [
      {
        path: 'tools/shell-check.mjs',
        old: 'return /^#!.*[/ ](?:ba|da|k|a)?sh\\b/u.test(head);',
        new: 'return /^#!.*[/ ](?:ba|da|k)?sh\\b/u.test(head);',
      },
    ],
    check: ['pnpm', 'shell:check'],
  },
  {
    label: 'inv gate-ledger: a red row enters classified',
    edits: [
      {
        path: 'tools/gate-ledger.mjs',
        old: "class: red === undefined ? '-' : PENDING,",
        new: "class: '-',",
      },
    ],
    check: { test: 'tests/gate-ledger.test.ts', name: 'L1' },
  },
  {
    label: 'sync-refresh L5a a ledger row cut short keeps its missing class',
    edits: [
      {
        path: 'tools/gate-ledger.mjs',
        old: 'return cells.length === COLUMNS.length && KNOWN.has(row.class)',
        new: 'return true',
      },
    ],
    check: { test: 'tests/gate-ledger.test.ts', name: 'L6' },
  },
  {
    label: 'sync-refresh L5a an unreadable ledger reads empty',
    edits: [
      {
        path: 'tools/gate-ledger.mjs',
        old: "if (cause instanceof Error && 'code' in cause && cause.code === 'ENOENT') return '';",
        new: "return '';",
      },
    ],
    check: { test: 'tests/gate-ledger.test.ts', name: 'L6' },
  },
  {
    label: 'sync-refresh L5b a harness red beside green jobs lands nowhere',
    edits: [
      {
        path: 'tools/ci-gate.mjs',
        old: '  if (red.length === 0) {',
        new: '  if (false) {',
      },
    ],
    check: { test: 'tests/ci-gate.test.ts', name: 'every harness red lands pending' },
  },
  {
    label: 'sync-refresh L5b a run view read outside its recorded step lands nowhere',
    edits: [
      {
        path: 'tools/ci-gate.mjs',
        old: "const { status, conclusion, jobs } = recorded('run view unreadable', () =>\n  viewOf(JSON.parse(run('gh', 'run', 'view', String(id), '--json', 'status,conclusion,jobs'))),\n);",
        new: "const { status, conclusion, jobs } = viewOf(\n  recorded('run view unreadable', () =>\n    JSON.parse(run('gh', 'run', 'view', String(id), '--json', 'status,conclusion,jobs')),\n  ),\n);",
      },
    ],
    check: { test: 'tests/ci-gate.test.ts', name: 'every harness red lands pending' },
  },
  {
    label: 'inv frames: sentence records dropped',
    edits: [
      {
        path: 'tools/kb/frames.mjs',
        old: '      records.push({ document: site.document, sentence: site.sentence, line: site.line, name: head.name, args: head.args });\n',
        new: '',
      },
    ],
    check: { test: 'tests/frames.test.ts', name: 'F1' },
  },
  {
    label: 'inv frames: variants keyed on the sentence alone',
    edits: [
      {
        path: 'tools/kb/frames.mjs',
        old: 'const groupKey = `${sentenceKey}\\u0000${renderBody(canonical.body)}`;',
        new: 'const groupKey = sentenceKey;',
      },
    ],
    check: { test: 'tests/frames.test.ts', name: 'F3' },
  },
  {
    label: 'inv frames: a chain skips negation',
    edits: [
      {
        path: 'tools/kb/frames.mjs',
        old: '    chain.unshift(box.operator);',
        new: "    if (box.operator !== '-') chain.unshift(box.operator);",
      },
    ],
    check: { test: 'tests/frames.test.ts', name: 'F4' },
  },
  {
    label: 'inv frames: the scope guard left off its head',
    edits: [
      {
        path: 'tools/kb/frames.mjs',
        old: 'guards: { scope: scope[0] ?? null, supersession: supersession[0] ?? null },',
        new: 'guards: { scope: null, supersession: supersession[0] ?? null },',
      },
    ],
    check: { test: 'tests/frames.test.ts', name: 'F5' },
  },
  {
    label: 'inv frames: a grouped negation rendered without its brackets',
    edits: [
      {
        path: 'tools/kb/frames.mjs',
        old: '          : `\\\\+ (${renderBody(item.naf)})`,',
        new: '          : `\\\\+ ${renderBody(item.naf)}`,',
      },
    ],
    check: { test: 'tests/frames.test.ts', name: 'F6' },
  },
  {
    label: 'inv frames: first sentences skipped',
    edits: [
      {
        path: 'tools/kb/frames.mjs',
        old: '    if (site.sentence === null) continue;',
        new: '    if (site.sentence === null || site.sentence === 1) continue;',
      },
    ],
    check: { test: 'tests/frames.test.ts', name: 'F7' },
  },
  {
    label: 'inv frames: a grouped negation keeps its first goal alone',
    edits: [
      {
        path: 'tools/kb/frames.mjs',
        old: 'return { naf: grouped ? items(inner.slice(1, -1)) : [{ literal: literal(inner) }] };',
        new: 'return { naf: grouped ? items(inner.slice(1, -1)).slice(0, 1) : [{ literal: literal(inner) }] };',
      },
    ],
    check: { test: 'tests/frames.test.ts', name: 'F2a' },
  },
  {
    label: 'inv run-context: every year admits a 29 February',
    edits: [
      {
        path: 'src/engine/context.ts',
        old: 'const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;',
        new: 'const leap = true;',
      },
    ],
    check: { test: 'tests/run-context.test.ts', name: 'R1' },
  },
  {
    label: 'inv run-context: the engine reads the day after the admitted date',
    edits: [
      {
        path: 'src/engine/context.ts',
        old: "    : `date(${String(Number(context.evaluationDate.replaceAll('-', '')))})`;",
        new: "    : `date(${String(Number(context.evaluationDate.replaceAll('-', '')) + 1)})`;",
      },
    ],
    check: { test: 'tests/run-context.test.ts', name: 'R3' },
  },
  {
    label: 'inv run-context: a run sets the date and never restores it',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: '  `clinical_run(${contextTerm(context)},(${bareGoal(goal)}))`;',
        new: "  `(nb_setval('${RUN_CONTEXT_KEY}',${contextTerm(context)}),(${bareGoal(goal)}))`;",
      },
    ],
    check: {
      test: 'tests/run-context.test.ts',
      name: 'R4 the raw context is restored after success',
    },
  },
  {
    label: 'inv run-context: a dated proof opens with no run record',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: "  return expected === null ? source : [{ kind: 'context', goal: expected }, ...source];",
        new: '  return source;',
      },
    ],
    check: { test: 'tests/run-context.test.ts', name: 'R6' },
  },
  {
    label: 'inv run-context: a proof drops its date leaves undecoded',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: "      if (item.functor === 'context' && item.args.length === 1) {",
        new: "      if (item.functor === 'context' && item.args.length === 99) {",
      },
    ],
    check: { test: 'tests/run-context.test.ts', name: 'R6 a proof that reads the date twice' },
  },
  {
    label: 'inv run-context: each read of the date stays a proof step',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: "          throw new DecodeError('proof read a date the run was not given');\n        return [];",
        new: "          throw new DecodeError('proof read a date the run was not given');\n        return [step];",
      },
    ],
    check: { test: 'tests/run-context.test.ts', name: 'R6 a proof that reads the date twice' },
  },
  {
    label: 'inv run-context: a model goal may set a global variable',
    edits: [
      {
        path: 'src/engine/readonly.ts',
        old: '  if (BUILTINS.has(name)) return ALLOWED;',
        new: "  if (BUILTINS.has(name) || name.endsWith('setval/2')) return ALLOWED;",
      },
    ],
    check: { test: 'tests/run-context.test.ts', name: 'R7' },
  },
  {
    label: 'inv run-context: the marks read the page date after the run began',
    edits: [
      {
        path: 'src/demo/DemoController.svelte.ts',
        old: '      if (first !== undefined) void this.#mark(id, context);',
        new: '      if (first !== undefined) void this.#mark(id, Object.freeze({ evaluationDate: this.evaluationDate }));',
      },
    ],
    check: { test: 'tests/run-context.test.ts', name: 'R8' },
  },
  {
    label: 'inv run-context: each chat goal reads the page date when it runs',
    edits: [
      {
        path: 'src/chat/ChatController.svelte.ts',
        old: 'outcome = (await this.#host.runGoal(goal, context, run.signal)) ?? NOT_READY;',
        new: 'outcome = (await this.#host.runGoal(goal, Object.freeze({ evaluationDate: this.#host.evaluationDate }), run.signal)) ?? NOT_READY;',
      },
    ],
    check: { test: 'tests/run-context.test.ts', name: 'R9' },
  },
  {
    label: 'inv run-context: a second open request runs instead of being refused busy',
    edits: [
      {
        path: 'src/engine/session.ts',
        old: '      if (this.#open !== undefined) {\n        return {',
        new: "      if (this.#open !== undefined && request.kind === 'consult') {\n        return {",
      },
    ],
    check: { test: 'tests/run-context.test.ts', name: 'R5' },
  },
  {
    label: 'inv run-context: an admitted context aliases the caller',
    edits: [
      {
        path: 'src/engine/context.ts',
        old: '  return Object.freeze({ evaluationDate: date });',
        new: '  return value as RunContext;',
      },
    ],
    check: { test: 'tests/run-context.test.ts', name: 'R2' },
  },
  {
    label: 'inv records: a superseded statement reads its derived flag inverted',
    edits: [
      {
        path: 'src/questions/records.ts',
        old: "      derived: flag === 'true',",
        new: "      derived: flag !== 'true',",
      },
    ],
    check: { test: 'tests/acceptance-gi-records.test.ts', name: 'A3.1' },
  },
  {
    label: 'inv records: a decode failure reads as an empty record set',
    edits: [
      {
        path: 'src/questions/records.ts',
        old: "    return { kind: 'error', error: { code: 'decode', message: `${goal}: ${cause.message}` } };",
        new: "    return { kind, goal, value: decode({ kind: 'list', items: [] }) };",
      },
    ],
    check: { test: 'tests/records.test.ts', name: 'decodes the compiled shapes' },
  },
  {
    label: 'inv records: an unknown question id reads as an empty family',
    edits: [
      {
        path: 'src/questions/service.ts',
        old: "      return { kind: 'error', error: { code: 'protocol', message: 'not a catalog question id' } };",
        new: "      return { kind: 'superseded', goal: '', statements: [] };",
      },
    ],
    check: { test: 'tests/records.test.ts', name: 'R1' },
  },
  {
    label: 'inv records: a record date loses its dashes',
    edits: [
      {
        path: 'src/questions/records.ts',
        old: '  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;',
        new: '  return digits;',
      },
    ],
    check: { test: 'tests/acceptance-gi-records.test.ts', name: 'A3.4' },
  },
  {
    label: 'inv acceptance-gi-network: a coverage row names the wrong sentence',
    edits: [
      {
        path: 'kb/generated/graph/clinical-network.json',
        old: '{"document":"cdc2022-opioid-rec01","sentence":1,"text":"A recommendation is a category-B-recommendation',
        new: '{"document":"cdc2022-opioid-rec01","sentence":2,"text":"A recommendation is a category-B-recommendation',
      },
    ],
    check: { test: 'tests/acceptance-gi-network.test.ts', name: 'A7.2' },
  },
  {
    label: 'inv acceptance-gi-network: a boundary condition drifts from the live scope read',
    edits: [
      {
        path: 'kb/generated/graph/clinical-network.json',
        old: '{"id":"cdc2022-opioid-s10-04:1","text":"If a patient has an age and the age includes less than 18 years',
        new: '{"id":"cdc2022-opioid-s10-04:1","text":"If a patient has an age and the age includes less than 17 years',
      },
    ],
    check: { test: 'tests/acceptance-gi-network.test.ts', name: 'A7.4' },
  },
  {
    label: "g2 N9 an operator's scope guard never reaches the occurrences under it",
    edits: [
      {
        path: 'tools/kb/network.mjs',
        old: 'const guarded = [...heads, ...chainHeads];',
        new: 'const guarded = [...heads];',
      },
    ],
    check: { test: 'tests/network-projection.test.ts', name: 'N9 ' },
  },
  {
    label: 'inv network-projection: a sentence loses its coverage record',
    edits: [
      {
        path: 'tools/kb/network.mjs',
        old: 'coverage: [...coverage.values()].sort(byDocument),',
        new: 'coverage: [...coverage.values()].slice(1).sort(byDocument),',
      },
    ],
    check: { test: 'tests/network-projection.test.ts', name: 'N1 ' },
  },
  {
    label: 'inv network-projection: an event nested under its parent stays a main event',
    edits: [{ path: 'tools/kb/network.mjs', old: 'if (same || nested) {', new: 'if (same) {' }],
    check: { test: 'tests/network-projection.test.ts', name: 'N2 ' },
  },
  {
    label: 'inv network-projection: an inner negation leaves the reading',
    edits: [
      {
        path: 'tools/kb/network.mjs',
        old: "...chain.map((op, index) => (op === '-' ? (index === 0 ? 'it is false that' : 'not') : op)),",
        new: "...chain.filter((op, index) => op !== '-' || index === 0).map((op) => (op === '-' ? 'it is false that' : op)),",
      },
    ],
    check: { test: 'tests/network-projection.test.ts', name: 'N3 ' },
  },
  {
    label: 'inv network-projection: a negated or negation-as-failure condition starts a line',
    edits: [
      {
        path: 'tools/kb/network.mjs',
        old: "({ side, context, negated }) => side === 'body' && context === 'actual' && !negated,",
        new: "({ side }) => side === 'body',",
      },
    ],
    check: { test: 'tests/network-projection.test.ts', name: 'N4 ' },
  },
  {
    label:
      'inv network-projection: any for-phrase noun, a duration included, becomes an S3 situation',
    edits: [
      {
        path: 'tools/kb/network.mjs',
        old: 'candidate !== undefined && tables.SITUATIONS.has(candidate)',
        new: 'candidate !== undefined',
      },
    ],
    check: { test: 'tests/network-projection.test.ts', name: 'N5 ' },
  },
  {
    label: 'inv network-projection: an owned phrase leaves the payload',
    edits: [
      {
        path: 'tools/kb/network.mjs',
        old: 'payload: heads.filter((h) => !consumed.has(h)).map((h) => payloadItem(view, h)),',
        new: "payload: heads.filter((h) => !consumed.has(h) && h.name !== 'guideline_pp').map((h) => payloadItem(view, h)),",
      },
    ],
    check: { test: 'tests/network-projection.test.ts', name: 'N6 ' },
  },
  {
    label: 'inv network-projection: a joint negation or possibility splits into per-event lines',
    edits: [
      {
        path: 'tools/kb/network.mjs',
        old: 'const shared = new Map([...byBox].filter(([, refs]) => refs.length >= 2));',
        new: 'const shared = new Map([...byBox].filter(([, refs]) => refs.length >= 99));',
      },
    ],
    check: { test: 'tests/network-projection.test.ts', name: 'N7 ' },
  },
  {
    label: 'inv network-projection: line identity ignores guards and supersession',
    edits: [
      {
        path: 'tools/kb/network.mjs',
        old: '      guards: occurrence.guards,\n      superseded: occurrence.superseded,\n',
        new: '      // guards + supersession out of the identity\n',
      },
    ],
    check: { test: 'tests/network-projection.test.ts', name: 'N8 ' },
  },
  {
    label: 'inv network-projection: an example sentence draws as a loop',
    edits: [{ path: 'tools/kb/network.mjs', old: "? 'example'", new: "? 'loop'" }],
    check: { test: 'tests/network-projection.test.ts', name: 'N10 ' },
  },
  {
    label: 'inv network-projection: a coverage record shows a reduced condition span',
    edits: [
      {
        path: 'tools/kb/network.mjs',
        old: 'coverage: [...coverage.values()].sort(byDocument),',
        new: "coverage: [...coverage.values()].map((c) => ({ ...c, text: c.text.split(' then ')[0] ?? c.text })).sort(byDocument),",
      },
    ],
    check: { test: 'tests/network-projection.test.ts', name: 'N11 ' },
  },
  {
    label:
      'inv network-projection: a census candidate sits in neither its table nor its exclusions',
    edits: [{ path: 'tools/kb/network-tables.mjs', old: "    'last to',\n", new: '' }],
    check: { test: 'tests/network-projection.test.ts', name: 'N12 ' },
  },
  {
    label: 'inv g2r: an earlier referent loses its Deps, so split variants alias',
    edits: [
      {
        path: 'tools/kb/frames.mjs',
        old: "return `${slot}@S${String(id.sentence)}[${id.deps.map((dep) => referent(frame, dep)).join(',')}]`;",
        new: 'return `${slot}@S${String(id.sentence)}[]`;',
      },
    ],
    check: { test: 'tests/network-fields.test.ts', name: 'G2R-D9 ' },
  },
  {
    label: 'inv g2r: an unbound earlier Deps variable passes the frames reader',
    edits: [
      {
        path: 'tools/kb/frames.mjs',
        old: 'if (free >= 0) {',
        new: 'if (free < -1) {',
      },
    ],
    check: { test: 'tests/frames.test.ts', name: 'G2R-D10 ' },
  },
  {
    label: 'inv g2r: a range pairs by its subject alone, never by its interval',
    edits: [
      {
        path: 'tools/kb/network.mjs',
        old: "if (!owned.has(low) && !(head.name === 'guideline_range' && ranged().has(low))) continue;",
        new: 'if (!owned.has(low)) continue;',
      },
    ],
    check: { test: 'tests/network-fields.test.ts', name: 'G2R-D1 ' },
  },
  {
    label: 'inv g2r: the clause reader refuses an earlier referent',
    edits: [
      {
        path: 'tools/kb/provenance.mjs',
        old: "(role !== 'product' && citedSentence !== sentence)",
        new: 'citedSentence !== sentence',
      },
    ],
    check: { test: 'tests/network-fields.test.ts', name: 'G2R-D8 ' },
  },
  {
    label: "inv g2r: the clause reader admits another document's id",
    edits: [
      {
        path: 'tools/kb/provenance.mjs',
        old: 'cited !== document ||',
        new: 'false ||',
      },
    ],
    check: { test: 'tests/frames.test.ts', name: 'G2R-D5 ' },
  },
  {
    label: "inv g2r: the clause reader admits a later sentence's id",
    edits: [
      {
        path: 'tools/kb/provenance.mjs',
        old: 'citedSentence > sentence ||',
        new: 'false ||',
      },
    ],
    check: { test: 'tests/frames.test.ts', name: 'G2R-D5 ' },
  },
  {
    label: "inv g2r: the clause reader admits another sentence's context",
    edits: [
      {
        path: 'tools/kb/provenance.mjs',
        old: "(role !== 'product' && citedSentence !== sentence)",
        new: 'false',
      },
    ],
    check: { test: 'tests/frames.test.ts', name: 'G2R-D5 ' },
  },
  {
    label: 'inv network-layout: a cache hit with its anchors off one row passes',
    edits: [
      {
        path: 'tools/kb/layout.mjs',
        old: "if (!(acute.y === subacute.y && subacute.y === chronic.y)) problems.push('the anchors do not share one row');",
        new: "if (false) problems.push('the anchors do not share one row');",
      },
    ],
    check: {
      test: 'tests/network-layout.test.ts',
      name: 'G12 cache hit grades G1-G5 and refuses planted bad-row',
    },
  },
  {
    label: 'inv network-layout: a child holding a timer after its layout is never refused',
    edits: [
      {
        path: 'tools/kb/layout.mjs',
        old: 'after = setTimeout(() => kill(`post-layout exit deadline ${String(postLayoutMs)} ms`), postLayoutMs);',
        new: 'after = setTimeout(() => undefined, postLayoutMs);',
      },
    ],
    check: { test: 'tests/network-layout.test.ts', name: 'G11 held timer after layout-end' },
  },
  {
    label: 'inv network-layout: a focus edge may point up',
    edits: [
      { path: 'src/network/focus.ts', old: '      if (t.y <= s.y) {', new: '      if (false) {' },
    ],
    check: {
      test: 'tests/network-layout.test.ts',
      name: 'G8 layoutFocus preserves generated sets',
    },
  },
  {
    label: 'inv network-layout: the separation zoom drops the pair gap',
    edits: [
      {
        path: 'src/network/geometry.ts',
        old: '((A.right - A.left + B.right - B.left) / 2 + pairGap) / dx;',
        new: '((A.right - A.left + B.right - B.left) / 2) / dx;',
      },
    ],
    check: {
      test: 'tests/network-layout.test.ts',
      name: 'G6 separation matches independent rectangles',
    },
  },
  {
    label: 'inv layout:check: a label shows only past its reveal zoom',
    edits: [
      {
        path: 'src/network/motion.ts',
        old: '(reveal[i] as number) <= zoom',
        new: '(reveal[i] as number) < zoom',
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    // At a focus view's fixed zoom 1 every label has revealed, so dropping `forced` alone is an
    // equivalent mutant; dropping the members' labels is the defect an always-shown read catches.
    label: "inv layout:check: a focus view draws its subject's label alone",
    edits: [
      {
        path: 'src/network/motion.ts',
        old: '    ? state.drawn\n',
        new: '    ? new Set(state.nodes.filter((i) => i === state.subject))\n',
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: 'inv layout:check: the label size scales with the zoom',
    edits: [
      {
        path: 'src/network/canvas.ts',
        old: 'const size = { left: 0, top: 0, right: width, bottom: height };',
        new: 'const size = { left: 0, top: 0, right: width, bottom: height, zoom };',
      },
      {
        path: 'src/network/paint.ts',
        old: '  ctx.font = NETWORK_FONT;',
        new: '  ctx.font = `${String(font.weight)} ${String(font.size * (size as Region & { zoom: number }).zoom)}px "${font.family}"`;',
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: 'inv layout:check: the loop block drops its label gap',
    edits: [
      {
        path: 'src/network/paint.ts',
        old: 'top + own.H + labelGap',
        new: 'top + own.H',
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: 'inv layout:check: the page lacks the shipped latin face',
    edits: [
      {
        path: 'src/app.css',
        old: "  font-family: 'Atkinson Hyperlegible Next';\n  font-style: normal;\n  font-weight: 200 800;\n  font-display: swap;\n  src: url('@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2')",
        new: "  font-family: 'Atkinson Hyperlegible Next Control';\n  font-style: normal;\n  font-weight: 200 800;\n  font-display: swap;\n  src: url('@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2')",
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: 'inv layout:check: the loop block keeps its first three lines',
    edits: [
      {
        path: 'src/network/view.ts',
        old: 'readings: b.readings.map((rows)',
        new: 'readings: b.readings.slice(0, 3).map((rows)',
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: 'inv layout:check: labels draw in the canvas colour',
    edits: [
      {
        path: 'src/network/paint.ts',
        old: "'--text', label",
        new: "'--surface-sunken', label",
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: 'inv layout:check: the frame drops the device pixel ratio',
    edits: [
      {
        path: 'src/network/canvas.ts',
        old: "        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);\n        ctx.fillStyle = colour('--surface-sunken');",
        new: "        ctx.setTransform(1, 0, 0, 1, 0, 0);\n        ctx.fillStyle = colour('--surface-sunken');",
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: 'inv layout:check: parallel lines draw straight',
    edits: [
      {
        path: 'src/network/paint.ts',
        old: '        if (Number.isNaN(cx)) ctx.lineTo(bx, by);\n        else ctx.quadraticCurveTo(cx, cy, bx, by);',
        new: '        ctx.lineTo(bx, by);',
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: 'inv layout:check: arrowheads are never filled',
    edits: [
      {
        path: 'src/network/paint.ts',
        old: '      ctx.lineTo(heads[k + 4] as number, heads[k + 5] as number);\n    }\n    ctx.fill();',
        new: '      ctx.lineTo(heads[k + 4] as number, heads[k + 5] as number);\n    }',
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: 'inv layout:check: labels draw with hinted advances',
    edits: [
      {
        path: 'src/network/paint.ts',
        old: "  ctx.textRendering = 'geometricPrecision';\n",
        new: '',
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: "g4b a curve bends off the points' centres and ends along its tangent",
    edits: [
      {
        path: 'src/network/strokes.ts',
        old: '  const ex = bx - ((bx - ax) / length) * rim;\n  const ey = by - ((by - ay) / length) * rim;\n',
        new: '',
      },
      {
        path: 'src/network/strokes.ts',
        old: '  const cx = (ax + ex) / 2 - ((by - ay) / length) * offset;\n  const cy = (ay + ey) / 2 + ((bx - ax) / length) * offset;',
        new: '  const cx = (ax + bx) / 2 - ((by - ay) / length) * offset;\n  const cy = (ay + by) / 2 + ((bx - ax) / length) * offset;\n  const pl = Math.hypot(bx - cx, by - cy) || 1;\n  const ex = bx - ((bx - cx) / pl) * rim;\n  const ey = by - ((by - cy) / pl) * rim;',
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: 'g4b a focus view counts parallel lines over the whole network',
    edits: [
      {
        path: 'src/network/view.ts',
        old: '  return { ...state, lines, bend: fanOffsets(lines.map((i) => model.lines[i] as ModelLine)) };',
        new: '  const every = fanOffsets(model.lines);\n  return { ...state, lines, bend: Float64Array.from(lines, (i) => every[i] as number) };',
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: 'g4b a dot touching the canvas edge is culled',
    edits: [
      {
        path: 'src/network/paint.ts',
        old: '    px >= size.left - reach &&\n    py >= size.top - reach &&\n    px <= size.right + reach &&\n    py <= size.bottom + reach;',
        new: '    px > size.left - reach &&\n    py > size.top - reach &&\n    px < size.right + reach &&\n    py < size.bottom + reach;',
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: "g4b a zero-length line's arrowhead follows its collapsed curve",
    edits: [
      {
        path: 'src/network/strokes.ts',
        old: '  const tl = bent === 0 ? 0 : Math.hypot(ex - cx, ey - cy);\n  const ux = tl > 0 ? (ex - cx) / tl : (bx - ax) / length;\n  const uy = tl > 0 ? (ey - cy) / tl : (by - ay) / length;',
        new: '  const tl = Math.hypot(ex - cx, ey - cy);\n  const ux = (ex - cx) / tl;\n  const uy = (ey - cy) / tl;',
      },
    ],
    check: ['node', 'tools/layout-check.mjs', '--fail-fast', '--leg', 'geometry'],
  },
  {
    label: 'inv network-layer: a highlighted run is meshed at the plain width',
    edits: [
      {
        path: 'src/network/gl/layer.ts',
        old: '          meshRun(triangles, dpr, half, retrace, ax, ay, cx, cy, bx, by);',
        new: '          meshRun(triangles, dpr, 0.75, retrace, ax, ay, cx, cy, bx, by);',
      },
    ],
    check: { test: 'tests/network-layer.test.ts', name: 'L1 ' },
  },
  {
    label: 'inv network-capacity: a pan past its region builds for the viewport alone',
    edits: [
      {
        path: 'src/network/gl/layer.ts',
        old: 'grown(view, (view.right - view.left) / 2, (view.bottom - view.top) / 2)',
        new: 'grown(view, 0, 0)',
      },
    ],
    check: { test: 'tests/network-capacity.test.ts', name: 'C2 ' },
  },
  {
    label: 'inv network-codebook: an uncoded concept passes classify',
    edits: [
      {
        path: 'tools/kb/network.mjs',
        old: 'if (uncoded.length > 0) throw',
        new: 'if (uncoded.length > 1) throw',
      },
    ],
    check: { test: 'tests/network-codebook.test.ts', name: 'K1 ' },
  },
  {
    label: 'inv network-codebook: the asset carries no concept its class',
    edits: [
      {
        path: 'tools/kb/network.mjs',
        old: 'class: CODEBOOK[concept.id] ?? null',
        new: 'class: null',
      },
    ],
    check: { test: 'tests/network-codebook.test.ts', name: 'K2 ' },
  },
  {
    label: 'inv network-codebook: a codebook entry departs from its coding record',
    edits: [
      {
        path: 'tools/kb/network-codebook.mjs',
        old: "  'AUDIT-C': 'safeguard',",
        new: "  'AUDIT-C': 'measure',",
      },
    ],
    check: { test: 'tests/network-codebook.test.ts', name: 'K4 ' },
  },
  {
    label: "inv characterization-engine: a question answers with another question's marks goal",
    edits: [
      {
        path: 'kb/generated/question-catalog.json',
        old: "clinical_marks('when-to-use-opioids',Source,Marks)",
        new: "clinical_marks('starting-opioid-therapy',Source,Marks)",
      },
    ],
    check: { test: 'tests/characterization-engine.test.ts', name: 'C2 when-to-use-opioids' },
  },
  {
    label: 'inv characterization-surfaces: the recommendation passage altered',
    edits: [
      {
        path: 'kb/generated/provenance/documents/cdc2022-opioid-rec01.json',
        old: 'Nonopioid therapies are at least as effective as opioids for',
        new: 'Nonopioid therapies are at least as effective as opioid for',
      },
    ],
    check: { test: 'tests/characterization-surfaces.dom.test.ts', name: 'C6' },
  },
  {
    label: 'inv layout-budget: a draw presents at its first reporter, whatever its state',
    edits: [
      {
        path: 'tools/layout-budget/trace.mjs',
        old: "    const shown = own.filter((r) => r.state === 'STATE_PRESENTED_ALL');",
        new: '    const shown = own.slice(0, 1);',
      },
    ],
    check: {
      test: 'tests/layout-budget.test.ts',
      name: 'T1 real delayed-draw fixture links to later ALL, not earlier partial/dropped siblings',
    },
  },
  {
    label: 'inv layout-budget: an interval under half a period holds no frame',
    edits: [
      {
        path: 'tools/layout-budget/stats.mjs',
        old: '    const n = Math.max(1, Math.round(delta / period));',
        new: '    const n = Math.round(delta / period);',
      },
    ],
    check: {
      test: 'tests/layout-budget.test.ts',
      name: 'S4 each sub-half-period interval still holds a frame, and an empty interval list misses none',
    },
  },
  {
    label: 'inv layout-budget: a gesture window takes draws another leg owns',
    edits: [
      {
        path: 'tools/layout-budget/windows.mjs',
        old: '      (d) => d.presented !== null && d.gen >= 0 && owners.get(d.seq) === i,',
        new: '      (d) => d.presented !== null && d.gen >= 0 && owners.has(d.seq),',
      },
    ],
    check: {
      test: 'tests/layout-budget.test.ts',
      name: 'W1 null, absent and other-leg owners never enter a leg, even when their frames match its moves',
    },
  },
  {
    label: 'inv layout-budget: a leg tail starts at the match tolerance, not one period',
    edits: [
      {
        path: 'tools/layout-budget/windows.mjs',
        old: '      /** @type {number} */ (d.presented) > latest + period * 1000;',
        new: '      /** @type {number} */ (d.presented) > latest + TOLERANCE;',
      },
    ],
    check: {
      test: 'tests/layout-budget.test.ts',
      name: 'W5 tail excludes exactly T but includes T plus 1us, using latest move END not begin',
    },
  },
  {
    label: 'inv layout-budget: a frame counts once any graph layer drew',
    edits: [
      {
        path: 'tools/layout-budget/p1.mjs',
        old: 'live.length > 0 && live.every((c) => drawn.has(c.canvas))',
        new: 'live.length > 0 && live.some((c) => drawn.has(c.canvas))',
      },
    ],
    check: {
      test: 'tests/layout-budget-layers.dom.test.ts',
      name: 'L3 one layer of two drawn alone is no graph draw',
    },
  },
  {
    label: 'inv layout-budget: the premise read-back reports nothing',
    edits: [
      { path: 'tools/layout-budget/p1.mjs', old: '    return unmet;\n', new: '    return [];\n' },
    ],
    check: {
      test: 'tests/layout-budget-layers.dom.test.ts',
      name: 'W4 the label canvas must follow the geometry canvas',
    },
  },
  {
    label: 'inv layout-budget: the first response ends at the first focus frame, moved or not',
    edits: [
      {
        path: 'tools/layout-budget/move.mjs',
        old: 'shown((f) => moved(f.p))',
        new: 'shown((f) => f.p >= 0)',
      },
    ],
    check: {
      test: 'tests/layout-budget-move.test.ts',
      name: 'the onset needs 1 device px: a subject whose travel stays below it at a frame waits for the next',
    },
  },
  {
    label: 'inv layout-budget: a frame record is believed, its clock never recomputed',
    edits: [
      {
        path: 'tools/layout-budget/move.mjs',
        old: 'const [from, to] = startsOf(p, time, clock);',
        new: 'const [from, to] = [-Infinity, Infinity];',
      },
    ],
    check: {
      test: 'tests/layout-budget-move.test.ts',
      name: 'refuses a clock of its own: an accelerated one, one started outside the call, one restarted on a frame',
    },
  },
  {
    label: 'inv layout-budget: a generation reads finished at its first draw',
    edits: [
      {
        path: 'tools/layout-budget/p1.mjs',
        old: 'if (finished.has(gen) || motion?.finished === false) return;',
        new: 'if (finished.has(gen)) return;',
      },
    ],
    check: {
      test: 'tests/layout-budget-motion.dom.test.ts',
      name: "answers with the first finished draw of the generation asked, before or after it, never another view's",
    },
  },
  {
    label: "inv cadence: the scorer drops each leg's last interval",
    edits: [
      {
        path: 'tools/layout-budget/cadence.mjs',
        old: '      for (let k = 1; k < w.presented.length; k++)',
        new: '      for (let k = 1; k < w.presented.length - 1; k++)',
      },
    ],
    check: {
      test: 'tests/layout-budget-cadence.test.ts',
      name: 'L3 the post-release interval is graded',
    },
  },
  {
    label: 'inv kb-build-cache: the cache rule ignores the layout closure',
    edits: [
      {
        path: 'tools/kb/build-cache.mjs',
        old: "  ['graphSchema', 'graph schema'],\n  ['layoutClosure', 'layout closure'],",
        new: "  ['graphSchema', 'graph schema'],",
      },
    ],
    check: {
      test: 'tests/kb-build-cache.test.ts',
      name: 'C4 a layout closure moved by a lockfile-only change misses by name',
    },
  },
];
