// Deterministic checks for the engine's four forbidden-surface predicates (m1u3 P6.2-P6.5).
//
// P6.2-P6.5 are decidable by a script, and `.agent/law/late.md` `Engineering` gives every
// tool-decidable rule to a deterministic check. Until this step existed they held
// "by construction" — that is, by nobody having broken them yet. Nothing else in
// `pnpm gate` decides any of the four: prettier, eslint, svelte-check, copy-check,
// contrast-check and kb:asset-check all look elsewhere.
//
// Fails closed: a check that cannot find its subject is an error, never a pass.
//
// Positive controls: `CONTROLS` perturbs one pinned surface per predicate, and a clean run
// re-runs this command once per row and requires each to exit 1 naming that predicate. The
// perturbation rides the file reader, so the control drives the whole check — sources
// discovered, files read, predicate graded, process exit — the way `tools/secret-check.mjs`
// drives secretlint on a planted token.

import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { requireFiring } from './control.mjs';
import { ROOT } from './kb/paths.mjs';

const SRC = join(ROOT, 'src');
const PACKAGE_TYPES = join(ROOT, 'node_modules', 'swipl-wasm', 'dist', 'common.d.ts');

/** The one module allowed to import the engine; everything else reaches it by message. */
const ENGINE_OWNER = 'src/engine/worker.ts';

/**
 * Members production code takes off `swipl-wasm` that its `.d.ts` does not declare.
 *
 * Load-bearing and ruled acceptable, which is also why the package is
 * exact-pinned: a version bump must re-verify each one against the shipped types.
 */
const ACCEPTED_UNDECLARED = {
  Query: ['[Symbol.iterator]', 'close'],
  Prolog: ['Compound', 'List', 'Rational', 'String', 'Var'],
};

/** `terms.ts`'s whole export surface, so no decode path escapes the P3 trap battery. */
const TERMS_EXPORTS = [
  'PlInteger',
  'PlTerm',
  'PlBindings',
  'PrologConstructors',
  'DecodeError',
  'decodeTerm',
  'decodeBindings',
  'OnceResult',
  'decodeOnce',
  'createEncoder',
];

/**
 * One perturbed pinned surface per predicate, keyed by the predicate it must redden.
 *
 * @type {{name: string, file: string, apply: (text: string) => string, expect: string}[]}
 */
const CONTROLS = [
  {
    name: 'P6.2',
    file: 'src/engine/client.ts',
    apply: (text) => text.replace(/goal: string,\s*budget: BudgetSpec,/, 'goal: string,'),
    expect: 'P6.2 EngineClient.query no longer requires a budget',
  },
  {
    name: 'P6.6',
    file: 'src/engine/client.ts',
    apply: (text) =>
      text.replace(
        /budget: BudgetSpec,\s*context: RunContext,\s*signal/,
        'budget: BudgetSpec, signal',
      ),
    expect: 'P6.6 EngineClient.query no longer requires a run context',
  },
  {
    name: 'P6.2 marks',
    file: 'src/questions/service.ts',
    apply: (text) =>
      text.replace(/marks\(\s*id: unknown,\s*budget: BudgetSpec,/, 'marks(id: unknown,'),
    expect: 'P6.2 AnswerService.marks no longer requires a budget',
  },
  {
    name: 'P6.3',
    file: 'src/engine/session.ts',
    apply: (text) => `import 'swipl-wasm';\n${text}`,
    expect: 'P6.3 swipl-wasm must be imported by',
  },
  {
    name: 'P6.4',
    file: 'src/engine/terms.ts',
    apply: (text) =>
      text.replace(
        /interface PrologConstructors([^{]*)\{/,
        'interface PrologConstructors$1{\n  zzControl(): void;',
      ),
    expect: 'P6.4 undeclared Prolog members are',
  },
  {
    name: 'P6.5',
    file: 'src/engine/terms.ts',
    apply: (text) => `${text}\nexport function zzControl() {}\n`,
    expect: 'P6.5 src/engine/terms.ts exports',
  },
];

/** The control this process is running under, if any. */
const CONTROL = CONTROLS.find(({ name }) => name === process.env['ENGINE_CHECK_CONTROL']);

/** @type {string[]} */
const problems = [];

/**
 * @param {boolean} ok
 * @param {string} message
 */
const check = (ok, message) => {
  if (!ok) problems.push(message);
};

/**
 * Refuse a control table that can execute no liveness mutation.
 *
 * @param {readonly unknown[]} controls
 * @returns {string[]}
 */
const gradeControls = (controls) =>
  controls.length === 0 ? ['CONTROLS table is empty, so no engine control can fire'] : [];

/**
 * @param {string} dir
 * @returns {string[]} absolute paths of every `.ts` and `.svelte` file below `dir`
 */
const sources = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.(ts|svelte)$/.test(entry.name) ? [path] : [];
  });

const rel = (/** @type {string} */ path) => relative(ROOT, path);
const read = (/** @type {string} */ path) => {
  const text = readFileSync(path, 'utf8');
  return CONTROL !== undefined && rel(path) === CONTROL.file ? CONTROL.apply(text) : text;
};

/**
 * Count top-level arguments in the call opening at `open`, which indexes its `(`.
 *
 * Regex cannot do this: a budget object literal, a nested call and an arrow body all
 * contain commas that belong to no argument of this call.
 *
 * @param {string} text
 * @param {number} open
 * @returns {number}
 */
const countArgs = (text, open) => {
  let depth = 0;
  let args = 1;
  let seen = false;
  for (let i = open; i < text.length; i += 1) {
    const c = text[i];
    if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') {
      depth -= 1;
      if (depth === 0) return seen ? args : 0;
    } else if (c === ',' && depth === 1) args += 1;
    else if (depth >= 1 && c !== undefined && !/\s/.test(c)) seen = true;
  }
  return -1;
};

for (const problem of gradeControls(CONTROLS)) check(false, problem);

const files = sources(SRC);
check(files.length > 0, 'engine-check found no sources under src/');

// P6.2 — no unbudgeted query surface reaches the engine.
//
// Two halves: the two public entry points must REQUIRE a budget, and no call site may
// omit one. Requiring it in the signature is what a type-checker enforces; scanning the
// call sites is what catches a caller passing `undefined` through a widened parameter. Both
// patterns admit any line breaks and trailing optional parameters after `signal`.
const clientSource = read(join(SRC, 'engine', 'client.ts'));
const serviceSource = read(join(SRC, 'questions', 'service.ts'));
// P6.6 (n1, user-approved re-pin of P6.2's arity): the run context follows the budget,
// required, so no call site can run a goal under a date it never chose (`.agent/contracts/n1.md`).
/** @type {(name: string, first: string) => RegExp} */
const ENTRY = (name, first) =>
  new RegExp(
    `\\b${name}\\(\\s*${first}: [^,]+,\\s*budget: BudgetSpec,\\s*context: RunContext,\\s*signal\\?: AbortSignal[,)]`,
  );
for (const [source, owner, name, first] of /** @type {[string, string, string, string][]} */ ([
  [clientSource, 'EngineClient', 'query', 'goal'],
  [clientSource, 'EngineClient', 'prove', 'input'],
  [serviceSource, 'AnswerService', 'ask', 'id'],
  [serviceSource, 'AnswerService', 'marks', 'id'],
])) {
  const declared = ENTRY(name, first).test(source);
  check(
    new RegExp(`\\b${name}\\(\\s*${first}: [^,]+,\\s*budget: BudgetSpec,`).test(source),
    `P6.2 ${owner}.${name} no longer requires a budget as its second parameter`,
  );
  check(declared, `P6.6 ${owner}.${name} no longer requires a run context after its budget`);
}
for (const file of files) {
  const text = read(file);
  // `engine.prolog.query` is the raw SWI handle inside the worker, below the budget
  // boundary; every other receiver is the budgeted client or service.
  for (const match of text.matchAll(/([A-Za-z0-9_$.#[\]]*?)\.(query|ask|marks|prove)\(/g)) {
    const [whole, receiver = '', method] = match;
    if (receiver.endsWith('prolog')) continue;
    const open = match.index + whole.length - 1;
    const args = countArgs(text, open);
    check(
      args >= 2,
      `P6.2 ${rel(file)} calls ${receiver}.${method ?? '?'}() with ${args} argument(s); a budget is required`,
    );
    check(
      args >= 3,
      `P6.6 ${rel(file)} calls ${receiver}.${method ?? '?'}() with ${args} argument(s); a run context is required`,
    );
  }
}

// P6.3 — the worker stays the sole owner of `swipl-wasm`.
// A bare side-effect `import 'swipl-wasm'` carries no `from`, and it pulls the whole
// engine onto whichever thread evaluates it — the mutation harness caught this form
// escaping an earlier `from`-anchored pattern.
const IMPORTS_ENGINE = /\b(?:from|import|require)\s*\(?\s*['"]swipl-wasm/;
const importers = files.filter((file) => IMPORTS_ENGINE.test(read(file))).map(rel);
check(
  importers.length === 1 && importers[0] === ENGINE_OWNER,
  `P6.3 swipl-wasm must be imported by ${ENGINE_OWNER} alone, found [${importers.join(', ')}]`,
);

// P6.4 — every undeclared runtime member is one this project already accepted.
//
// Derived, not transcribed: the declared set is read out of the installed package and
// the used set out of this project's own interfaces, so the check fails both when a new
// undeclared call appears and when a version bump changes what the package declares.
const packageTypes = read(PACKAGE_TYPES);
/**
 * @param {string} name
 * @returns {string[]} member names the package declares on that type
 */
const declaredMembers = (name) => {
  const body = new RegExp(`type ${name} = \\{([\\s\\S]*?)\\n\\};`).exec(packageTypes)?.[1];
  if (body === undefined) {
    problems.push(`P6.4 ${rel(PACKAGE_TYPES)} declares no type ${name}`);
    return [];
  }
  return [...body.matchAll(/^ {2}(\w+)[(<]/gm)].map((m) => m[1] ?? '');
};
/**
 * @param {string} source
 * @param {string} name
 * @returns {string[]} member names this project's interface depends on
 */
const usedMembers = (source, name) => {
  const body = new RegExp(`interface ${name}[^{]*\\{([\\s\\S]*?)\\n\\}`).exec(source)?.[1];
  if (body === undefined) {
    problems.push(`P6.4 this project declares no interface ${name}`);
    return [];
  }
  return [...body.matchAll(/^ {2}(\[Symbol\.\w+\]|\w+)\??[(:<]/gm)].map((m) => m[1] ?? '');
};
const sessionSource = read(join(SRC, 'engine', 'session.ts'));
const termsSource = read(join(SRC, 'engine', 'terms.ts'));
for (const [type, used] of /** @type {[keyof typeof ACCEPTED_UNDECLARED, string[]][]} */ ([
  ['Query', usedMembers(sessionSource, 'PrologQuery')],
  ['Prolog', usedMembers(termsSource, 'PrologConstructors')],
])) {
  const declared = new Set(declaredMembers(type));
  const undeclared = used.filter((member) => !declared.has(member)).sort();
  const accepted = [...ACCEPTED_UNDECLARED[type]].sort();
  check(
    undeclared.join(',') === accepted.join(','),
    `P6.4 undeclared ${type} members are [${undeclared.join(', ')}], accepted [${accepted.join(', ')}]`,
  );
}

// P6.5 — the decode boundary's export surface is pinned.
//
// The pin keeps every decode and encode path inside the P3 trap battery, and a new
// export is exactly how one would escape it.
const termsExports = [...termsSource.matchAll(/^export (?:type|interface|class|function) (\w+)/gm)]
  .map((m) => m[1] ?? '')
  .sort();
check(
  termsExports.join(',') === [...TERMS_EXPORTS].sort().join(','),
  `P6.5 src/engine/terms.ts exports [${termsExports.join(', ')}], pinned [${[...TERMS_EXPORTS].sort().join(', ')}]`,
);

if (problems.length > 0) {
  for (const problem of problems) console.error(`engine-check: ${problem}`);
  process.exit(1);
}

// A control run has said all it can say: it reports the clean tree and its parent grades the
// exit status. Only the outer run proves the four predicates can still fail.
let controlsFired = 0;
if (CONTROL === undefined) {
  requireFiring(
    'engine-check',
    { mutation: 'the CONTROLS table emptied', expect: ['CONTROLS table is empty'] },
    () => gradeControls([]),
  );
  controlsFired += 1;
  for (const { name, file, expect } of CONTROLS) {
    requireFiring(
      'engine-check',
      { mutation: `${name} perturbed in ${file}`, expect: [expect] },
      () => {
        const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {
          cwd: ROOT,
          encoding: 'utf8',
          env: { ...process.env, ENGINE_CHECK_CONTROL: name },
        });
        // Exit 0 under a perturbed surface means the predicate stopped deciding: report
        // nothing, so the expectation cannot be met.
        return run.status === 0 ? [] : [`${run.stdout}${run.stderr}`];
      },
    );
    controlsFired += 1;
  }
}

console.log(
  `engine-check: ${String(files.length)} sources, P6.2-P6.6 hold ` +
    `(swipl-wasm owned by ${ENGINE_OWNER}, ${String(termsExports.length)} pinned terms exports), ` +
    `${String(controlsFired)} controls fired`,
);
