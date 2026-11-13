// The worker's request dispatcher, factored out of the Worker shell.
//
// Vitest runs in Node, where the DOM `Worker` global is absent, so the engine
// logic lives here as a plain object a test can drive directly against the real
// saved image. `worker.ts` adds only message plumbing.
//
// The image loader is injected because the browser reaches it through Vite's
// CommonJS interop and Node reaches it through `createRequire`.

import {
  assertGoalAvoidsReserved,
  BudgetError,
  meteredGoal,
  readOutcome,
  validateBudget,
  wrapGoal,
} from './budget.js';
import { notify, PROOF_BUDGET_MAX } from './protocol.js';
import { guardGoal, READONLY_GOAL_MAX, READONLY_INTEGER_BYTES } from './readonly.js';
import type {
  BootPhase,
  BudgetSpec,
  EngineContract,
  EngineError,
  EngineRequest,
  EngineResponse,
  ProofInput,
  ProofOutcome,
  ProofStep,
  SolveResult,
  LimitKind,
  PlSolution,
  RunContext,
} from './protocol.js';

export type { SolveResult };
import {
  createEncoder,
  decodeOnce,
  DecodeError,
  type PlTerm,
  type PrologConstructors,
} from './terms.js';

interface PrologQuery {
  once(): unknown;
  [Symbol.iterator](): Iterator<unknown>;
  /**
   * Cuts the query and discards its foreign frame.
   *
   * Missing from the package's `.d.ts`, which declares only `next` and `once`, but
   * present at runtime and load-bearing: the driver abandons the iterator on a cap,
   * a cancel or a deadline, and an abandoned query left open makes every later query
   * on that engine fail. Optional here so a build without it degrades to a throw
   * rather than a silent leak.
   */
  close?(): void;
}

interface Prolog extends PrologConstructors {
  query(goal: string, bindings?: Record<string, unknown>): PrologQuery;
}

export interface Engine {
  prolog: Prolog;
  /** Emscripten's filesystem. Absent means runtime loading is refused, not improvised. */
  FS?: { writeFile(path: string, data: string): void };
}

export type ImageLoader = (image: Uint8Array) => Promise<Engine>;

export interface SessionOptions {
  loadImage: ImageLoader;
  /**
   * Boots the QLF fallback engine. Called only after the saved state failed to boot, because
   * it costs the full 6.2 MB engine plus the QLF that a sound image never needs.
   */
  loadFallback?: () => Promise<Engine>;
  /** Values the build recorded; the booted engine must agree with them. */
  expected: EngineContract;
  /**
   * Returns and clears every diagnostic line the engine emitted since the last call.
   * Without one, runtime loading is refused: a failing consult reports success and
   * leaves its clauses resident, so drained stderr is the only honest signal.
   */
  drain?: () => string[];
}

/** Matches `write_canonical`, so display text re-reads as the same term. */
const DISPLAY_OPTIONS = '[quoted(true),numbervars(true),ignore_ops(true)]';

/**
 * `term_string/3` reads the FIRST term and ignores the rest, so `g. assertz(x)` parses as `g`, and a
 * second term would show on the KB card while never running. The engine's own reader therefore
 * counts the terms the text holds — comments and layout as the reader sees them, nested block
 * comments included — retrying once with a closing full stop for text that ends without one.
 * Its variables are `_`-named, so the stream blob it opens never comes back as a binding.
 */
const countTerms = (suffix: string, text: string): string =>
  `catch(setup_call_cleanup(open_string(${text},_St${suffix}),` +
  `findall(x,(repeat,read_term(_St${suffix},_X${suffix},[]),` +
  `(_X${suffix}==end_of_file->!,fail;true)),_L${suffix}),close(_St${suffix})),` +
  `error(syntax_error(_),_),_L${suffix}=bad)`;

/**
 * Parse a read-only goal and render it back, in one query. `numbervars(false)` keeps a `'$VAR'(N)`
 * term from rendering as a variable, and `variable_names` keeps the caller's names, so the rendered
 * text re-reads to a variant of the checked term — with each arithmetic goal routed to its bounded
 * twin (`'$ro_rewrite'/2`, `tools/kb/readonly-arithmetic.mjs`), which rewrites nothing else.
 */
const READONLY_PARSE =
  "term_string(T,S,[variable_names(Vs)]),'$ro_rewrite'(T,R)," +
  'term_string(R,C,[quoted(true),ignore_ops(true),numbervars(false),variable_names(Vs)]),' +
  `${countTerms('0', 'S')},(_L0==bad->string_concat(S,"\\n.",_S1),` +
  `${countTerms('1', '_S1')},_L=_L1;_L=_L0),(_L==bad->N=bad;length(_L,N)).`;

const SCHEMA_GOAL = 'findall(V,guideline_schema_version(V),Vs),sort(Vs,Us),length(Us,N),Us=[S].';
const DOCUMENTS_GOAL = 'findall(D,guideline_document(D,_,_,_),Ds),length(Ds,N).';
const STACK_FLAG_GOAL = 'current_prolog_flag(stack_limit,V).';
const INTEGER_FLAG_GOAL = 'current_prolog_flag(max_integer_size,V).';
const INTEGER_CAP_GOAL = `set_prolog_flag(max_integer_size,${String(READONLY_INTEGER_BYTES)}).`;
/**
 * `size_t`'s maximum on the wasm32 build. An image boots with `max_integer_size` unset — integers
 * bounded by the stack alone — and the flag refuses to be unset again; this value restores that
 * state, after which the flag reads as absent.
 */
const INTEGER_UNCAP_GOAL = 'set_prolog_flag(max_integer_size,4294967295).';

const PROOF_TREE = 'ProofTree_';
const PROOF_STATE = 'ProofState_';
const PROOF_INTERNALS = new Set([PROOF_TREE, PROOF_STATE]);
const PROOF_VARIABLE = /^[A-Z][A-Za-z0-9_]*$/u;

const CONSULT_PATH = '/u3-runtime-load.pl';

const ABORTED = 'the engine runtime aborted; the client recreates the worker';

/** The allocator's FATAL line on a heap trap (`.claude/rules/engine.md`). */
const OUT_OF_MEMORY = /Could not allocate memory|Out of memory/u;

/** Diagnostics `qsave_program` emits under WASM for reasons unrelated to the payload. */
const TOLERATED = /library\(shlib\)/;

/**
 * Hand the event loop a macrotask.
 *
 * A microtask yield does not admit posted messages, so it cannot deliver a cancel;
 * only returning to the task queue does. This is what makes cooperative abort real,
 * at a granularity of one solution step — 50.11 ms worst step over 80 sampled Node
 * steps on this corpus, a sample maximum rather than a per-goal or browser bound.
 */
const yieldToEvents = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** Held cancels awaiting their query. Small: one session runs one query at a time. */
const DEFERRED_CANCELS = 8;

/** Total over any rejection value: `String()`, a `message` getter or a tag getter can throw. */
const message = (cause: unknown): string => {
  try {
    return cause instanceof Error ? cause.message : String(cause);
  } catch {
    return 'unprintable rejection';
  }
};

const fail = (code: EngineError['code'], cause: unknown): EngineError => ({
  code,
  message: message(cause),
});

/**
 * One iterator step's value. swipl-wasm hands an exception raised mid-run back as a step
 * `{done: false, error: true, message}` with no `value`; read as an empty step, it would let the
 * run end as an honest failure.
 */
const stepValue = (step: IteratorResult<unknown>): unknown => {
  const raised = step as { error?: unknown; message?: unknown };
  if (raised.error === true) throw new PrologFailure(String(raised.message));
  return step.value;
};

const requireInteger = (term: PlTerm | undefined, what: string): number => {
  if (term?.kind !== 'integer' || typeof term.value !== 'number') {
    throw new Error(`engine did not report ${what} as an integer`);
  }
  return term.value;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Proof callers can lower a cap, but cannot enlarge the reviewed proof envelope. */
const proofBudget = (budget: BudgetSpec): BudgetSpec => ({
  stackBytes: Math.min(budget.stackBytes, PROOF_BUDGET_MAX.stackBytes),
  depth: Math.min(budget.depth, PROOF_BUDGET_MAX.depth),
  inferences: Math.min(budget.inferences, PROOF_BUDGET_MAX.inferences),
  wallClockMs: Math.min(budget.wallClockMs, PROOF_BUDGET_MAX.wallClockMs),
  answerCap: 1,
});

const bareGoal = (goal: string): string => goal.trim().replace(/\.$/u, '');

const UNDATED: RunContext = Object.freeze({ evaluationDate: null });
const runContext = (input: RunContext): Readonly<RunContext> => {
  const date = input?.evaluationDate;
  if (date === null) return UNDATED;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(date)) {
    throw new PrologFailure('evaluation date must be an ISO calendar date or null');
  }
  const instant = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(instant.getTime()) || instant.toISOString().slice(0, 10) !== date) {
    throw new PrologFailure('evaluation date is not a valid calendar date');
  }
  return Object.freeze({ evaluationDate: date });
};
const contextTerm = (context: RunContext): string =>
  context.evaluationDate === null ? 'none' : `date(${context.evaluationDate.replaceAll('-', '')})`;
const inContext = (context: RunContext, goal: string): string =>
  `clinical_run(${contextTerm(context)},(${bareGoal(goal)}))`;

/** Extract the names from term_string/3's `variable_names` option result. */
const variableNames = (term: PlTerm | undefined): Set<string> => {
  if (term?.kind !== 'list') throw new DecodeError('goal variable_names is not a list');
  const names = new Set<string>();
  for (const item of term.items) {
    if (
      item.kind !== 'compound' ||
      item.functor !== '=' ||
      item.args.length !== 2 ||
      item.args[0]?.kind !== 'atom'
    ) {
      throw new DecodeError('goal variable_names contains an invalid entry');
    }
    names.add(item.args[0].value);
  }
  return names;
};

const asSafeLine = (term: PlTerm | undefined): number => {
  if (term?.kind !== 'integer') throw new DecodeError('proof line is not an integer');
  const line = Number(term.value);
  if (!Number.isSafeInteger(line) || line < 1) throw new DecodeError(`invalid proof line ${line}`);
  return line;
};

/** First source id nested in a clause head, following the interpreter's probe. */
const sourceId = (term: PlTerm): { document: string; sentence: number } | undefined => {
  if (term.kind === 'compound') {
    if (term.functor === '$guideline_id' && term.args.length === 5) {
      const document = term.args[1];
      const sentence = term.args[2];
      if (
        (document?.kind === 'atom' || document?.kind === 'string') &&
        sentence?.kind === 'integer'
      ) {
        const number = Number(sentence.value);
        if (Number.isSafeInteger(number)) return { document: document.value, sentence: number };
      }
    }
    for (const arg of term.args) {
      const found = sourceId(arg);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  const nested =
    term.kind === 'list'
      ? term.items
      : term.kind === 'improper-list'
        ? [...term.items, term.tail]
        : term.kind === 'dict'
          ? Object.values(term.entries)
          : [];
  for (const arg of nested) {
    const found = sourceId(arg);
    if (found !== undefined) return found;
  }
  return undefined;
};

const readProofInput = (
  input: ProofInput,
): { goal: string; selected: Readonly<Record<string, string>> | undefined } => {
  if (!isRecord(input)) throw new PrologFailure('proof input is missing');
  const source = input as Record<string, unknown>;
  const goal = source.goal;
  const constrained = source.constrainedGoal;
  if (typeof goal === 'string' && constrained === undefined) {
    if (!isRecord(source.selected)) throw new PrologFailure('proof selected bindings are missing');
    return {
      goal,
      selected: Object.fromEntries(
        Object.entries(source.selected).map(([name, value]) => {
          if (typeof value !== 'string') {
            throw new PrologFailure(`selected binding ${name} is not canonical text`);
          }
          return [name, value];
        }),
      ),
    };
  }
  if (typeof constrained === 'string' && goal === undefined && source.selected === undefined) {
    return { goal: constrained, selected: undefined };
  }
  throw new PrologFailure('proof input must contain selected bindings or one constrained goal');
};

export class EngineSession {
  #engine: Engine | undefined;
  #contract: EngineContract | undefined;
  /** In-flight boot, so concurrent callers share one image load. */
  #booting: Promise<EngineContract> | undefined;
  #active: string | undefined;
  #request: string | undefined;

  #admit(id: string): () => void {
    this.#checkIdle(id);
    this.#request = id || 'anonymous';
    return () => {
      this.#request = undefined;
    };
  }

  #checkIdle(id: string): void {
    if (this.#request !== undefined) {
      throw new BusyFailure(
        `engine busy: request ${id || 'anonymous'} refused while ${this.#request} is active`,
      );
    }
  }
  #cancelling = false;
  /** Cancels that arrived before their query did; see `requestCancel`. */
  readonly #deferred = new Set<string>();
  /** A failed runtime load leaves clauses resident, so its engine is never reused. */
  #poisoned: string | undefined;
  /**
   * Set once a WASM trap aborted the runtime, by its cause. The runtime's state is undefined
   * after a trap — one trapped runtime died, another answered the whole corpus — so nothing calls
   * into it again: every later request is refused `aborted` and the client recreates the worker.
   */
  #aborted: 'heap' | 'aborted' | undefined;
  /**
   * Proofs this engine already derived, by context + goal + selected bindings + budget. A session holds
   * one image for its whole life, and every request that can change the engine — any `solve`
   * goal, any `consult` — clears the map on entry and exit, so a hit is a proof the loaded
   * knowledge base still derives. The meta-interpreter itself only reads clauses.
   */
  readonly #proofs = new Map<string, ProofStep[]>();
  readonly #options: SessionOptions;

  constructor(options: SessionOptions) {
    this.#options = options;
  }

  get booted(): boolean {
    return this.#engine !== undefined && this.#aborted === undefined;
  }

  /**
   * Boot once; a later request reuses the same engine rather than reloading it.
   *
   * Caching the finished engine is not enough. Two boots issued before the first
   * resolves both miss that check and load the image twice, so the in-flight promise
   * is what single-flights them. It clears on settle, leaving a failed boot retryable.
   * `onPhase` hears the phases of the boot it starts; a joining caller hears none.
   */
  async boot(image: Uint8Array, onPhase?: (phase: BootPhase) => void): Promise<EngineContract> {
    if (this.#aborted !== undefined) throw new RuntimeAborted(ABORTED);
    if (this.#engine !== undefined && this.#contract !== undefined) return this.#contract;
    const report = (phase: BootPhase): void => {
      notify(onPhase, phase);
    };
    this.#booting ??= this.#bootOnce(image, report).finally(() => {
      this.#booting = undefined;
    });
    return this.#booting;
  }

  /**
   * Boot the saved state; on ANY failure of that path, boot the fallback instead.
   *
   * The image's own diagnostics are drained first, so a FATAL line from the failed load can
   * never fail the fallback's check. Both failing reports both: either cause alone would hide
   * whether the fallback was ever attempted.
   */
  async #bootOnce(image: Uint8Array, onPhase: (phase: BootPhase) => void): Promise<EngineContract> {
    const { loadFallback, drain } = this.#options;
    try {
      onPhase('load');
      return this.#adopt(await this.#options.loadImage(image), 'image load', onPhase, TOLERATED);
    } catch (cause) {
      // A rejected load says only `Aborted()`; the reason is in its FATAL lines. Draining them
      // also keeps them out of the next engine's own diagnostic check, here or on a retry.
      const lines = drain?.() ?? [];
      if (loadFallback === undefined) throw cause;
      try {
        onPhase('fallback');
        return this.#adopt(await loadFallback(), 'fallback load', onPhase);
      } catch (fallback) {
        drain?.();
        const failed = [message(cause), ...lines.map((line) => line.trim())].filter(Boolean);
        const both =
          `saved state failed (${failed.join(' / ')}); ` +
          `QLF fallback failed (${message(fallback)})`;
        // A new error, never the caught one: a frozen error or a getter-only `message`
        // (`DOMException`) refuses the write. The class carries the response code.
        const Kind =
          [ContractMismatch, ConsultFailure, PrologFailure].find(
            (kind) => fallback instanceof kind,
          ) ?? Error;
        throw new Kind(both, { cause: fallback });
      }
    }
  }

  /** Accept an engine only once it is diagnostic-free and agrees with the manifest. */
  #adopt(
    engine: Engine,
    phase: string,
    onPhase: (phase: BootPhase) => void,
    tolerated?: RegExp,
  ): EngineContract {
    onPhase('verify');
    this.#failClosed(engine, phase, tolerated);
    const contract = readContract(engine);
    const { expected } = this.#options;
    if (
      contract.schemaVersion !== expected.schemaVersion ||
      contract.documents !== expected.documents
    ) {
      throw new ContractMismatch(
        `engine reports schema ${contract.schemaVersion} with ${contract.documents} documents, ` +
          `manifest records schema ${expected.schemaVersion} with ${expected.documents}`,
      );
    }
    const initialized = decodeOnce(
      engine.prolog.query("nb_setval('$clinical_run_context',none).").once(),
    );
    if (initialized.kind !== 'bindings')
      throw new PrologFailure('run context initialization failed');
    this.#engine = engine;
    this.#contract = contract;
    return contract;
  }

  /**
   * Ask the running query to stop at its next solution boundary.
   *
   * Returns whether the target was the request actually in flight; an unknown or
   * already-settled id is reported, not silently accepted.
   *
   * A cancel can still outrun its query, because the worker awaits between receiving
   * the query message and entering `solve`. Such a target is held rather than dropped,
   * so the matching `solve` starts already cancelling instead of running to completion.
   */
  requestCancel(target: string): boolean {
    if (this.#active === target) {
      this.#cancelling = true;
      return true;
    }
    this.#deferred.add(target);
    // A target that never arrives would accumulate forever, and only the newest can
    // still be in flight. Holding an already-settled id costs nothing either, because
    // the client mints ids monotonically and never reuses one.
    if (this.#deferred.size > DEFERRED_CANCELS) {
      this.#deferred.delete(this.#deferred.values().next().value as string);
    }
    return false;
  }

  /**
   * Run one goal under its budget and return every solution decoded. Each solution is rendered
   * between steps and handed to `onSolution` at once, before the run settles.
   */
  async solve(
    goal: string,
    budget: BudgetSpec,
    id = '',
    onSolution?: (solution: PlSolution) => void,
    parsed = false,
    context: RunContext = UNDATED,
  ): Promise<SolveResult> {
    const release = this.#admit(id);
    try {
      const captured = runContext(context);
      const engine = this.#require();
      assertGoalAvoidsReserved(goal);
      // An unparsable goal yields no solution instead of raising, so without this
      // guard a malformed goal is indistinguishable from an honest zero-answer run. The
      // read-only path passes `parsed`: it runs the engine's own rendering of a term it parsed.
      if (!parsed) {
        const read = decodeOnce(engine.prolog.query('term_string(T,S).', { S: goal }).once());
        if (read.kind !== 'bindings') {
          throw new PrologFailure(
            read.kind === 'prolog-error' ? read.message : `goal does not parse: ${goal}`,
          );
        }
      }

      // Any goal may assert or retract, so no earlier proof survives a query, before or after.
      this.#proofs.clear();
      const restore = this.#lowerStack(engine, budget.stackBytes);
      let uncap = (): void => undefined;
      this.#active = id;
      this.#cancelling = this.#deferred.delete(id);
      const started = Date.now();
      // The deadline bounds display rendering too (m1u3 P3.3): rendering stops at the first display
      // that ends past it, and only solutions rendered whole before it return or stream.
      const late = (): boolean => Date.now() - started > budget.wallClockMs;
      const encode = createEncoder(engine.prolog);
      const solutions: PlSolution[] = [];
      let spent = 0;
      let query: ReturnType<Engine['prolog']['query']> | undefined;
      // A cancel held from before dispatch settles the run without proving a solution:
      // the caller asked to stop before any answer existed.
      let stopped: LimitKind | 'cancelled' | undefined = this.#cancelling ? 'cancelled' : undefined;
      let exhausted = false;
      try {
        if (parsed) uncap = this.#capIntegers(engine);
        query = engine.prolog.query(meteredGoal(inContext(captured, goal), budget));
        const iterator = query[Symbol.iterator]();
        while (stopped === undefined) {
          const step = iterator.next();
          const value = stepValue(step);
          // A final solution can arrive together with `done: true`; reading `value`
          // before `done` is what keeps the last answer.
          if (value !== undefined) {
            const result = decodeOnce(value);
            if (result.kind === 'prolog-error') throw new PrologFailure(result.message);
            if (result.kind === 'bindings') {
              const outcome = readOutcome(result.bindings);
              if (outcome.kind === 'limit') {
                stopped = outcome.limit;
              } else if (outcome.kind === 'resource') {
                throw new PrologFailure(`unclassified resource error: ${outcome.resource}`);
              } else if ((spent += outcome.spent ?? 0) > budget.inferences) {
                // The whole request outspent its budget across steps that each stayed inside it;
                // the solution or exhaustion that crossed the line is discarded with the run.
                stopped = 'inference';
              } else if (outcome.final) {
                // Exhausted inside budget: the terminal record carries the last step and no answer.
                // Only the meter's resume marker is left to backtrack into, so the run ends here
                // rather than yielding with its query still open to another request.
                exhausted = true;
              } else if (solutions.length >= budget.answerCap) {
                // Proving one solution past the cap and discarding it is the only thing
                // that separates a truncated run from a run holding exactly `answerCap`
                // answers, which owes the caller honest exhaustion instead.
                stopped = 'answer-cap';
              } else {
                // Rendering is an engine query of its own; the meter resumes after it.
                const display: Record<string, string> = {};
                for (const [name, term] of Object.entries(outcome.bindings)) {
                  display[name] = this.#display(engine, encode(term), late);
                }
                const solution = { bindings: outcome.bindings, display };
                solutions.push(solution);
                notify(onSolution, solution);
              }
            }
          }
          // The step that exhausted the goal is read against the deadline like any other step.
          if (exhausted && late()) stopped = 'wall-clock';
          if (stopped !== undefined || exhausted || step.done === true) break;
          // The only point where a posted cancel can land, and the only point where
          // elapsed time is observable: `next()` itself is synchronous and uninterruptible.
          await yieldToEvents();
          // A consult that poisoned the engine during the yield discards this run too.
          this.#require();
          if (this.#cancelling) {
            stopped = 'cancelled';
            break;
          }
          if (late()) {
            stopped = 'wall-clock';
            break;
          }
        }
      } catch (cause) {
        if (cause instanceof LateRender) stopped = 'wall-clock';
        // A heap trap keeps the answers rendered before it; any other trap answers `aborted`.
        else if (cause instanceof WebAssembly.RuntimeError && this.#trap() === 'heap') {
          stopped = 'heap';
        } else if (cause instanceof WebAssembly.RuntimeError) throw new RuntimeAborted(ABORTED);
        else throw cause;
      } finally {
        // A trapped runtime is never called again, its cleanup included.
        // Each undo runs whatever the one before it throws: an engine left capped or narrowed would
        // answer every later request under this one's limits.
        if (this.#aborted === undefined) {
          try {
            query?.close?.();
          } finally {
            try {
              uncap();
            } finally {
              restore();
            }
          }
        }
        this.#active = undefined;
        this.#cancelling = false;
        this.#proofs.clear();
      }

      if (stopped === 'cancelled') return { kind: 'cancelled', solutions };
      if (stopped !== undefined) return { kind: 'limit', limit: stopped, solutions };
      return solutions.length === 0 ? { kind: 'failure' } : { kind: 'solutions', solutions };
    } finally {
      release();
    }
  }

  /**
   * Re-prove exactly one selected solution and return only source-bearing nodes.
   *
   * The meta-interpreter is part of the saved state. Canonical selected values
   * enter as native query bindings after a ground `term_string/2` parse, so none
   * of their text is executable and no runtime consult contaminates the engine.
   */
  async prove(
    input: ProofInput,
    budget: BudgetSpec,
    id = '',
    context: RunContext = UNDATED,
  ): Promise<Exclude<ProofOutcome, { kind: 'error' }>> {
    const release = this.#admit(id);
    try {
      const captured = runContext(context);
      const engine = this.#require();
      const spec = proofBudget(validateBudget(budget));
      const { goal, selected } = readProofInput(input);
      assertGoalAvoidsReserved(goal);
      // The budget is part of the key: a tighter budget re-derives, so a budget trip still trips.
      // Length-prefixed parts, so no part can forge a boundary; the serialization ban in `src/`
      // (kb:asset-check) rules out a JSON-encoded key here.
      const key = [
        contextTerm(captured),
        goal,
        ...Object.entries(selected ?? {})
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .flat(),
        ...Object.entries(spec).flat().map(String),
      ]
        .map((part) => `${String(part.length)}:${part}`)
        .join('');
      const cached = this.#proofs.get(key);
      if (cached !== undefined) {
        // The derivation path's cancel admission, kept: a cancel posted ahead of this request or
        // directly behind it still settles it as `cancelled`.
        this.#active = id;
        this.#cancelling = this.#deferred.delete(id);
        try {
          await yieldToEvents();
          if (this.#cancelling) return { kind: 'cancelled' };
          // A consult that poisoned the engine during the yield ends this request too.
          this.#require();
          // A solve or consult that ran during the yield cleared the map: derive afresh below.
          if (this.#proofs.get(key) === cached) {
            return { kind: 'proof', steps: structuredClone(cached) };
          }
        } finally {
          this.#active = undefined;
          this.#cancelling = false;
        }
      }

      // Parse independently before wrapping. `term_string/2` otherwise turns bad
      // syntax into a zero-solution proof, indistinguishable from an honest failure.
      const parsed = decodeOnce(
        engine.prolog.query('term_string(T,S,[variable_names(Vs)]).', { S: goal }).once(),
      );
      if (parsed.kind !== 'bindings') {
        throw new PrologFailure(
          parsed.kind === 'prolog-error' ? parsed.message : `goal does not parse: ${goal}`,
        );
      }
      const names = variableNames(parsed.bindings.Vs);
      for (const internal of PROOF_INTERNALS) {
        if (names.has(internal)) {
          throw new PrologFailure(`goal may not name reserved proof variable ${internal}`);
        }
      }

      /** Native bindings passed to the one proof query. */
      const initial: Record<string, unknown> = {};
      const encode = createEncoder(engine.prolog);
      for (const [name, canonical] of Object.entries(selected ?? {})) {
        if (!PROOF_VARIABLE.test(name)) {
          throw new PrologFailure(`selected binding name is not a Prolog variable: ${name}`);
        }
        if (!names.has(name))
          throw new PrologFailure(`selected binding ${name} is absent from goal`);
        const rebound = decodeOnce(
          engine.prolog.query('term_string(T,S),ground(T).', { S: canonical }).once(),
        );
        if (rebound.kind !== 'bindings' || rebound.bindings.T === undefined) {
          throw new PrologFailure(
            rebound.kind === 'prolog-error'
              ? rebound.message
              : `selected binding ${name} is not a ground canonical term`,
          );
        }
        initial[name] = encode(rebound.bindings.T);
      }

      const constrained = bareGoal(goal);
      // The first arm derives the selected proof. The second preserves the MI's
      // third state: no proof because its own one-level schema cap was reached.
      const metaGoal =
        `once(((mi((${constrained}),1,${PROOF_TREE}),${PROOF_STATE}=proved);` +
        `(mi_limited((${constrained}),1),${PROOF_STATE}=limited)))`;

      const restore = this.#lowerStack(engine, spec.stackBytes);
      this.#active = id;
      this.#cancelling = this.#deferred.delete(id);
      const started = Date.now();
      const query = engine.prolog.query(wrapGoal(inContext(captured, metaGoal), spec), initial);
      const iterator = query[Symbol.iterator]();
      let proof: PlTerm | undefined;
      let stopped: LimitKind | 'cancelled' | undefined = this.#cancelling ? 'cancelled' : undefined;
      try {
        // Admit a cancel posted directly behind this request before entering the
        // one synchronous interpreter step. Once that step starts, only the hard
        // client watchdog can interrupt the worker.
        await yieldToEvents();
        if (this.#cancelling) stopped = 'cancelled';
        // A consult that poisoned the engine during the yield discards it for this request too.
        if (stopped === undefined) this.#require();
        if (stopped === undefined) {
          const step = iterator.next();
          const value = stepValue(step);
          if (value !== undefined) {
            const result = decodeOnce(value);
            if (result.kind === 'prolog-error') throw new PrologFailure(result.message);
            if (result.kind === 'bindings') {
              const outcome = readOutcome(result.bindings);
              if (outcome.kind === 'limit') {
                stopped = outcome.limit;
              } else if (outcome.kind === 'resource') {
                throw new PrologFailure(`unclassified resource error: ${outcome.resource}`);
              } else {
                const state = outcome.bindings[PROOF_STATE];
                if (state?.kind !== 'atom') {
                  throw new DecodeError('proof result carries no state');
                }
                if (state.value === 'limited') stopped = 'depth';
                else if (state.value === 'proved') {
                  proof = outcome.bindings[PROOF_TREE];
                  if (proof === undefined) throw new DecodeError('proved result carries no tree');
                } else throw new DecodeError(`unknown proof state ${state.value}`);
              }
            }
          }
          if (Date.now() - started > spec.wallClockMs) stopped ??= 'wall-clock';
        }
      } catch (cause) {
        if (cause instanceof WebAssembly.RuntimeError) this.#trap();
        throw cause;
      } finally {
        if (this.#aborted === undefined) {
          query.close?.();
          restore();
        }
        this.#active = undefined;
        this.#cancelling = false;
      }

      if (stopped === 'cancelled') return { kind: 'cancelled' };
      if (stopped !== undefined) return { kind: 'limit', limit: stopped };
      if (proof === undefined) return { kind: 'failure' };
      try {
        const late = (): boolean => Date.now() - started > spec.wallClockMs;
        const decoded = this.#proofSteps(engine, proof, late);
        const expected =
          captured.evaluationDate === null
            ? undefined
            : `evaluation_date(${captured.evaluationDate.replaceAll('-', '')})`;
        const removeDependencies = (items: ProofStep[]): ProofStep[] =>
          items.flatMap((step) => {
            if (step.kind === 'context') {
              if (step.goal !== expected)
                throw new DecodeError('proof date disagrees with admitted run context');
              return [];
            }
            return [
              step.kind === 'clause'
                ? { ...step, children: removeDependencies(step.children) }
                : step,
            ];
          });
        const sourceSteps = removeDependencies(decoded);
        const steps: ProofStep[] =
          expected === undefined
            ? sourceSteps
            : [{ kind: 'context', goal: expected }, ...sourceSteps];
        this.#proofs.set(key, structuredClone(steps));
        return { kind: 'proof', steps };
      } catch (cause) {
        if (cause instanceof LateRender) return { kind: 'limit', limit: 'wall-clock' };
        throw cause;
      }
    } finally {
      release();
    }
  }

  /**
   * Load Prolog text into the running engine, fail-closed on any diagnostic.
   *
   * The result value is worthless here: a syntax error and a failing directive both
   * return success, throw nothing, and leave their clauses loaded. Drained stderr is
   * the only signal, and because the load already mutated the engine, a diagnostic
   * poisons the session rather than merely failing the request.
   */
  consult(source: string): void {
    this.#checkIdle('consult');
    const engine = this.#require();
    const { drain } = this.#options;
    if (drain === undefined) throw new ConsultFailure('runtime loading needs a diagnostic sink');
    if (engine.FS === undefined) throw new ConsultFailure('engine exposes no filesystem');
    // Any load may change what the knowledge base derives, so no earlier proof survives it.
    this.#proofs.clear();
    drain();
    engine.FS.writeFile(CONSULT_PATH, source);
    const result = decodeOnce(engine.prolog.query(`consult('${CONSULT_PATH}').`).once());
    this.#failClosed(engine, 'runtime load');
    if (result.kind === 'prolog-error') throw new ConsultFailure(result.message);
    if (result.kind === 'failure') throw new ConsultFailure('runtime load failed');
  }

  /**
   * Turn one request into exactly one terminal response; never throws. A boot also hands
   * `progress` its phases and a query its answers, as non-terminal responses under its id.
   */
  async handle(
    request: EngineRequest,
    image: Uint8Array,
    progress?: (response: EngineResponse) => void,
  ): Promise<EngineResponse> {
    const { id } = request;
    try {
      if (request.kind === 'query' || request.kind === 'proof' || request.kind === 'consult')
        this.#checkIdle(id);
      switch (request.kind) {
        case 'boot':
          return {
            id,
            kind: 'booted',
            contract: await this.boot(image, (phase) =>
              progress?.({ id, kind: 'progress', phase }),
            ),
          };
        case 'cancel':
          return { id, kind: 'ack', accepted: this.requestCancel(request.target) };
        case 'consult':
          this.consult(request.source);
          return { id, kind: 'consulted' };
        case 'query': {
          // Revalidated here because the client is not the only thing that can post.
          const budget = validateBudget(request.budget);
          const readonly = isReadonly(request);
          const goal = readonly ? this.#readonlyGoal(request.goal) : request.goal;
          const solved = await this.solve(
            goal,
            budget,
            id,
            (solution) => progress?.({ id, kind: 'partial', solution }),
            readonly,
            request.context,
          );
          return solved.kind === 'failure' ? { id, kind: 'failure' } : { id, ...solved };
        }
        case 'proof': {
          const budget = validateBudget(request.budget);
          const proven = await this.prove(request.input, budget, id, request.context);
          if (proven.kind === 'limit') {
            return { id, kind: 'limit', limit: proven.limit, solutions: [] };
          }
          if (proven.kind === 'cancelled') return { id, kind: 'cancelled', solutions: [] };
          return { id, ...proven };
        }
        default: {
          const exhaustive: never = request;
          return exhaustive;
        }
      }
    } catch (cause) {
      // This request's own trap: the boot path never gets here with one, it fails over instead.
      if (cause instanceof WebAssembly.RuntimeError) {
        const heap = this.#trap() === 'heap';
        if (heap && (request.kind === 'query' || request.kind === 'proof')) {
          return { id, kind: 'limit', limit: 'heap', solutions: [] };
        }
        return { id, kind: 'error', error: fail('aborted', cause) };
      }
      return { id, kind: 'error', error: classify(cause, request.kind) };
    }
  }

  /**
   * Record the trap that aborted the runtime; idempotent. Its stderr names the cause:
   * `Could not allocate memory: Out of memory` = the heap, anything else = `aborted`.
   */
  #trap(): 'heap' | 'aborted' {
    if (this.#aborted === undefined) {
      const lines = this.#options.drain?.() ?? [];
      this.#aborted = lines.some((line) => OUT_OF_MEMORY.test(line)) ? 'heap' : 'aborted';
      this.#proofs.clear();
    }
    return this.#aborted;
  }

  /**
   * Admit a model-written goal and hand back the text that will run: the engine's own rendering
   * of the term the guard checked, never the caller's text. The cap comes first, because the
   * parse creates every atom the text spells, outside `stack_limit`.
   */
  #readonlyGoal(goal: unknown): string {
    if (typeof goal !== 'string') throw new GuardRefusal('the goal is not text');
    if (goal.trim() === '') throw new GuardRefusal('the goal is empty');
    if (goal.length > READONLY_GOAL_MAX) {
      throw new GuardRefusal(`the goal is longer than ${String(READONLY_GOAL_MAX)} characters`);
    }
    const engine = this.#require();
    let parsed;
    try {
      parsed = decodeOnce(engine.prolog.query(READONLY_PARSE, { S: goal }).once());
    } catch (cause) {
      if (!(cause instanceof DecodeError)) throw cause;
      throw new GuardRefusal(`the goal holds a term the decoder refuses (${cause.message})`);
    }
    if (parsed.kind !== 'bindings') {
      throw new GuardRefusal(
        `the goal does not parse${parsed.kind === 'prolog-error' ? ` (${parsed.message})` : ''}`,
      );
    }
    const { T: term, Vs: names, C: rendered, N: terms } = parsed.bindings;
    if (term === undefined || rendered?.kind !== 'string' || terms === undefined) {
      throw new DecodeError('the read-only parse returned no term or rendering');
    }
    if (terms.kind !== 'integer') throw new GuardRefusal('the goal text does not parse');
    if (terms.value !== 1) throw new GuardRefusal('the goal text holds more than one term');
    const verdict = guardGoal(term, [...variableNames(names)]);
    if (!verdict.ok) throw new GuardRefusal(verdict.reason);
    return rendered.value;
  }

  #require(): Engine {
    if (this.#aborted !== undefined) throw new RuntimeAborted(ABORTED);
    if (this.#poisoned !== undefined) throw new ConsultFailure(this.#poisoned);
    const engine = this.#engine;
    if (engine === undefined) throw new Error('engine is not booted');
    return engine;
  }

  /**
   * Narrow the stack for one query and hand back its undo.
   *
   * The flag lowers before query creation, so JS finally owns restoration even if creation
   * fails. Closing a started query also runs its Prolog cleanups. A worker kill runs neither
   * cleanup path and discards the runtime. Read-back refuses a failed stack restoration.
   */
  #lowerStack(engine: Engine, bytes: number): () => void {
    const previous = requireInteger(this.#queryOne(engine, STACK_FLAG_GOAL).V, 'stack limit');
    engine.prolog.query(`set_prolog_flag(stack_limit,${bytes}).`).once();
    return () => {
      engine.prolog.query(`set_prolog_flag(stack_limit,${previous}).`).once();
      const now = requireInteger(this.#queryOne(engine, STACK_FLAG_GOAL).V, 'stack limit');
      if (now !== previous) throw new Error(`stack limit restored to ${now}, expected ${previous}`);
    };
  }

  /**
   * Cap the integers a read-only goal may build (`READONLY_INTEGER_BYTES`) and hand back the undo.
   * Both are read back, so a cap that did not take is a thrown error rather than an unbounded run.
   */
  #capIntegers(engine: Engine): () => void {
    const uncap = (): void => {
      engine.prolog.query(INTEGER_UNCAP_GOAL).once();
      if (decodeOnce(engine.prolog.query(INTEGER_FLAG_GOAL).once()).kind !== 'failure') {
        throw new Error('integer size cap outlived its read-only query');
      }
    };
    engine.prolog.query(INTEGER_CAP_GOAL).once();
    try {
      const cap = requireInteger(this.#queryOne(engine, INTEGER_FLAG_GOAL).V, 'integer size cap');
      if (cap !== READONLY_INTEGER_BYTES) throw new Error(`integer size cap set to ${String(cap)}`);
    } catch (cause) {
      uncap();
      throw cause;
    }
    return uncap;
  }

  #queryOne(engine: Engine, goal: string): Record<string, PlTerm | undefined> {
    const result = decodeOnce(engine.prolog.query(goal).once());
    if (result.kind !== 'bindings') throw new PrologFailure(`no binding from ${goal}`);
    return result.bindings;
  }

  /**
   * Decode the MI's proof list into a structured-clone-safe tree.
   *
   * Preserve every discharge: clause, assumption, negation, comparison and run context.
   * Dropping an arm would hide a derivation's dependency.
   */
  #proofSteps(engine: Engine, term: PlTerm, late: () => boolean): ProofStep[] {
    if (term.kind !== 'list') throw new DecodeError('proof tree is not a list');
    const display = createEncoder(engine.prolog);
    const steps: ProofStep[] = [];
    for (const item of term.items) {
      if (item.kind !== 'compound') throw new DecodeError('proof tree contains an invalid node');
      if (item.functor === 'assumption' && item.args.length === 1) {
        const head = item.args[0];
        if (head?.kind !== 'compound') throw new DecodeError('assumption carries an invalid head');
        steps.push({
          kind: 'assumption',
          head: this.#display(engine, display(head), late),
          predicate: `${head.functor}/${head.args.length}`,
        });
        continue;
      }
      if (item.functor === 'naf' && item.args.length === 1) {
        const goal = item.args[0];
        if (goal === undefined) throw new DecodeError('negation carries no goal');
        steps.push({ kind: 'negation', goal: this.#display(engine, display(goal), late) });
        continue;
      }
      if (item.functor === 'context' && item.args.length === 1) {
        const goal = item.args[0];
        if (goal?.kind !== 'compound') throw new DecodeError('context carries an invalid goal');
        steps.push({ kind: 'context', goal: this.#display(engine, display(goal), late) });
        continue;
      }
      if (item.functor === 'builtin' && item.args.length === 1) {
        const goal = item.args[0];
        if (goal?.kind !== 'compound') throw new DecodeError('comparison carries an invalid goal');
        steps.push({ kind: 'comparison', goal: this.#display(engine, display(goal), late) });
        continue;
      }
      if (item.functor !== 'node' || item.args.length !== 3) {
        throw new DecodeError('proof tree contains an invalid node');
      }
      const lineTerm = item.args[0];
      const head = item.args[1];
      const children = item.args[2];
      if (
        lineTerm?.kind !== 'compound' ||
        lineTerm.functor !== 'line' ||
        lineTerm.args.length !== 1 ||
        head?.kind !== 'compound' ||
        children === undefined
      ) {
        throw new DecodeError('proof node has an invalid line, head, or children');
      }
      const provenance = sourceId(head);
      steps.push({
        kind: 'clause',
        line: asSafeLine(lineTerm.args[0]),
        head: this.#display(engine, display(head), late),
        predicate: `${head.functor}/${head.args.length}`,
        ...(provenance ?? {}),
        children: this.#proofSteps(engine, children, late),
      });
    }
    return steps;
  }

  /**
   * Any drained diagnostic is fatal, and it poisons the engine that produced it.
   *
   * `tolerated` is passed only where the noise is known to belong to that phase.
   * `qsave_program` emits the `library(shlib)` pair while writing the image, so the
   * same text out of a runtime consult is a real diagnostic, not build noise.
   */
  #failClosed(engine: Engine, phase: string, tolerated?: RegExp): void {
    const lines = (this.#options.drain?.() ?? []).filter((line) => tolerated?.test(line) !== true);
    if (lines.length === 0) return;
    if (engine === this.#engine) this.#poisoned = `engine discarded after ${phase} diagnostics`;
    throw new ConsultFailure(`${phase} emitted diagnostics: ${lines.join(' / ')}`);
  }

  /**
   * Ask the engine to render a term; never assemble display text in JS. A render that ends
   * past the request's deadline throws `LateRender`, so the request stops at that display.
   */
  #display(engine: Engine, encoded: unknown, late: () => boolean): string {
    const raw = engine.prolog.query(`term_string(T,S,${DISPLAY_OPTIONS}).`, { T: encoded }).once();
    const result = decodeOnce(raw);
    if (result.kind !== 'bindings') throw new PrologFailure('term_string/3 produced no binding');
    const text = result.bindings.S;
    if (text?.kind !== 'string' && text?.kind !== 'atom') {
      throw new DecodeError('term_string/3 did not return text');
    }
    if (late()) throw new LateRender();
    return text.value;
  }
}

/** A display ended past the request's deadline; caught inside the session, never sent. */
class LateRender extends Error {
  override name = 'LateRender';
}

export class ContractMismatch extends Error {
  override name = 'ContractMismatch';
}

export class BusyFailure extends Error {
  override name = 'BusyFailure';
}

export class PrologFailure extends Error {
  override name = 'PrologFailure';
}

export class ConsultFailure extends Error {
  override name = 'ConsultFailure';
}

/** A request on a session whose runtime trapped; nothing ran. */
export class RuntimeAborted extends Error {
  override name = 'RuntimeAborted';
}

/** A read-only goal the allowlist refuses; raised before anything runs. */
export class GuardRefusal extends Error {
  override name = 'GuardRefusal';

  constructor(reason: string) {
    super(`read-only query refused: ${reason}`);
  }
}

/**
 * Whether a posted query asked for the read-only path. Read off the raw request, because the
 * client is not the only thing that can post: any value but `true` is refused, never ignored.
 */
const isReadonly = (request: EngineRequest & { kind: 'query' }): boolean => {
  if (!('readonly' in request)) return false;
  const flag: unknown = request.readonly;
  if (flag !== true) throw new GuardRefusal('the readonly flag must be true when present');
  return true;
};

const classify = (cause: unknown, kind: EngineRequest['kind']): EngineError => {
  if (cause instanceof BusyFailure) return fail('busy', cause);
  if (cause instanceof RuntimeAborted) return fail('aborted', cause);
  if (cause instanceof GuardRefusal) return fail('guard', cause);
  if (cause instanceof ContractMismatch) return fail('contract', cause);
  if (cause instanceof BudgetError) return fail('budget', cause);
  if (cause instanceof ConsultFailure) return fail('consult', cause);
  if (cause instanceof DecodeError) return fail('decode', cause);
  if (cause instanceof PrologFailure) return fail('prolog', cause);
  return fail(kind === 'boot' ? 'boot' : 'prolog', cause);
};

/** Read schema and document count out of the engine; neither is a literal here. */
const readContract = (engine: Engine): EngineContract => {
  const schema = decodeOnce(engine.prolog.query(SCHEMA_GOAL).once());
  if (schema.kind !== 'bindings') {
    throw new ContractMismatch('engine reports no single schema version');
  }
  const documents = decodeOnce(engine.prolog.query(DOCUMENTS_GOAL).once());
  if (documents.kind !== 'bindings') throw new ContractMismatch('engine reports no documents');
  return {
    schemaVersion: requireInteger(schema.bindings.S, 'schema version'),
    documents: requireInteger(documents.bindings.N, 'document count'),
  };
};
