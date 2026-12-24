---
paths:
  - "src/engine/**"
  - "tools/engine-check.mjs"
  - "tests/engine-*.ts"
---

# Engine runtime

## Term boundary

- Decode happens **JS-side, inside the worker**. Native values never reach the protocol
  boundary and never re-enter a query; re-encoding rebuilds through the engine's own
  `Compound`/`List`/`Rational`/`String`/`Var` constructors.
- **`JSON.stringify` over an engine value is a corruption path**: `'$guideline_id'/5`
  re-enters as arity 1 with `ref([1])`, and `1r3` serializes as `3r1`. Production code must
  never do it. `tests/engine-runtime-facts.test.ts` re-derives both, beside the encoder path
  that re-enters intact.
- Wrapper ABI, undocumented and read off the package: `$t:'s'` string, `'r'` rational, `'v'`
  variable, `'l'` improper list, `'t'` compound whose args sit in a ONE-ELEMENT envelope at
  `value[value.functor][0]`; `$tag` dicts. An unrecognized tag fails closed.
- **A decoded dict never re-encodes** (user ruling): swipl-wasm 8.0.7 has no supported way to
  re-enter a TAGGED dict, so `createEncoder` throws `DecodeError` rather than send
  `_{'$tag':tag,…}`, standalone or nested. No shipped answer term carries a dict.
  `tests/engine-term-identity.test.ts`.
- **A compound named `$t` decodes but never re-encodes**: the wrapper writes its arguments over
  the `$t` type tag, so `decodeTerm` reads the envelope there and `createEncoder` throws
  `DecodeError` rather than hand `toProlog` an untagged value. `tests/engine-term-identity.test.ts`.
- **A compound named `functor` decodes, and re-enters at arity 1 or more**: the wrapper stores
  the name under `functor`, then writes the argument envelope over it under the name's own key,
  so `decodeTerm` reads the envelope where the name was. `tests/engine-term-identity.test.ts`.
- **A zero-arity compound decodes but never re-enters**: the wrapper builds a zero-argument
  `Compound` as the atom of its name, so `createEncoder` refuses `foo()` by name rather than send
  `foo`. `tests/engine-term-identity.test.ts`.
- **A dict never takes a wrapper arm**: a dict reaches the decoder as a plain object — an anonymous
  one with no `$tag` — so its own keys can spell any compound shape above, a string name
  included, and a `'__proto__'` key sets its prototype. Every compound arm admits a value whose
  prototype OWNS the wrapper's `arity` method: no term decodes into a function, so such a dict
  fails closed.
- An improper list re-encodes as `List(prefix, '[|]'(last, Tail))`: the wrapper's `List` tests
  `if (tail)`, so an atom `''` or integer `0` tail passed straight to it collapses to `[]`,
  while a chain of `'[|]'/2` compounds recurses per cell and overflows on a long list.
  `tests/engine-term-identity.test.ts` grades 115 literal variants plus 10,000-cell lists.
- Integral floats decode as `integer`: SWI's `1.0` and `1` both arrive as JS `1`. The corpus
  has no floats. A declared limit (user ruling): recovering the type would take a fourth
  undeclared surface (`prolog.get_float`). `tests/engine-session.test.ts` pins both halves.
- Display text = `term_string/3` with `[quoted(true),numbervars(true),ignore_ops(true)]`,
  which matches `write_canonical` on all 7 real answers.
  `print_message` renders `Unknown message:` and is diagnostic-only.

## Failure modes that read as success

- **A malformed goal yields NO solution rather than raising**, so a zero-answer run and a
  broken goal are indistinguishable without a parse guard. `solve` parses the goal via
  `term_string/2` first.
- Goals arrive as whole clauses, so the wrapper strips the trailing full stop; leaving it in
  yields a syntax error that reads as zero answers.
- **An exception raised mid-run arrives as an iterator step without a `value`**: swipl-wasm
  hands back `{done: false, error: true, message}`, and a loop reading `value` alone took it for
  exhaustion, so every runtime error — `X is foo+1`, an unbound `atom_length/2` — settled
  `failure`, an empty answer. `stepValue` (`session.ts`) throws the message instead, in the
  query and the proof loop alike: the request settles error `prolog`, and answers streamed before
  the raising step stay streamed (`tests/engine-budgets.test.ts` P2.10).
- **Runtime `consult` fails OPEN on its result**: a syntax error and a failing directive both
  return `bindings success:true`, throw nothing, and leave clauses loaded. Only drained
  stderr (`printErr` + `on_output`) reveals it, and the engine is already dirty by then — so
  a diagnostic poisons the session rather than the request.
- `EngineSession.consult` needs `SessionOptions.drain`, which returns `string[]`. Without it
  the consult is refused, and `handle` reports that as an error response a test ignoring the
  return value passes straight over.

## Undeclared APIs

Production calls three undeclared `swipl-wasm` surfaces, all load-bearing and all ruled
acceptable: `query[Symbol.iterator]()` and `query.close?()` (`common.d.ts` `Query` declares
`next`/`once` alone), and the `Compound`/`List`/`Rational`/`String`/`Var` constructors off
`prolog` (`Prolog` declares `call`/`forEach`/`query` alone). The package under-declares its
own surface → the package stays exact-pinned and every bump re-verifies these against the
shipped `.d.ts`. `engine:check` pins the allowlist.

**`Query.close()` is load-bearing.** Abandoning an iterator on a cap, cancel or deadline
leaves its frame open, and every later query then resolves outside the KB:
`guideline_schema_version(V)` reports an unknown `system:` procedure instead of binding
(`tests/engine-runtime-facts.test.ts`).

## Budgets

- Split enforcement. Prolog owns stack, depth and each step's inferences: `stack_limit` reducible
  1073741824 → 8388608 B, catchable `error(resource_error(stack),stack_overflow{…})` inside
  the step that overflows; `depth_limit_exceeded`; `inference_limit_exceeded`.
- **A depth stop anywhere in a goal ends the run**: `call_with_depth_limit/3` only fails the frame
  past the limit, so a negation, an if-then-else or a `findall` round it goes on as if that goal
  were false. Its result is then an integer past the limit, which `readOutcome` reads as
  `limit:'depth'`; read as an answer, `\+ guideline_document(_,_,_,_)` proved at a depth limit of 12–15
  (`tests/engine-budgets.test.ts` P2.11–P2.13).
- **No in-Prolog wall clock.** The build reports `threads=false`; `library(time)` raises
  `existence_error(source_sink,library(time))`; `call_with_time_limit/2` and `alarm/4` raise
  procedure existence errors (`tests/engine-runtime-facts.test.ts`).
- Prolog limits do not bound a query: `repeat` under the full wrapper answers forever without
  tripping one. The JS answer cap and deadline terminate it — `pnpm engine:probe` R38
  re-derives both in a real browser.
- `answer-cap` is reported only after the driver proves one solution past the cap and
  discards it: a run holding exactly `answerCap` answers is honest exhaustion and reports
  `solutions`. Hitting the cap therefore costs one extra solution step.
- **The inference budget bounds the whole request.** `call_with_inference_limit/3` re-arms on
  backtracking, so alone it bounds one step. `meteredGoal` reports each step's own inferences
  (`BudgetSpent_`) with every answer and once more after exhaustion (`BudgetFinal_ = true`);
  the driver sums them and stops at the first record past the budget with `limit:'inference'`,
  discarding that record. A step is metered from the moment the engine resumes the goal — the
  resume point is stamped into the `BudgetMeter_` global on backtracking — so the display
  render between steps never enters the total, which counts the goal plus the wrapper's few
  inferences per step. The marker leaves a choice point after the final record, so a run ends AT
  that record: one more step would yield with the query still open, and the next request would
  be refused `busy` (`Run context`; `pnpm engine:probe`'s R41 control reads that request).
  Proofs keep the per-step `wrapGoal`.
- **Answers stream** (d17): `solve` renders each answer between steps and hands it at once to
  its listener, which `handle` posts as a non-terminal `partial` under the query's id;
  `EngineClient.query(…, onSolution)` and `AnswerService.ask(…, onSolution)` deliver them, a
  partial for any other request = a protocol violation. A `solutions`, `limit` or `cancelled`
  terminal carries every answer it streamed; an `error` terminal carries none and fails closed;
  the client's hard watchdog, which never hears a terminal, settles with the answers streamed
  before the stuck step. `tests/solution-streaming.test.ts`, rendered `tests/solution-streaming.dom.test.ts`.
- **The wall-clock deadline bounds display rendering too** (m1u3 P3.3), answers and proof steps
  alike: the first display that ends past it stops rendering and the run, only solutions
  rendered whole before it return or stream, and the request reports `limit:'wall-clock'`. An
  answer renders before the next step runs, so a later stop — `heap` included, which makes the
  client recreate the worker — always lands after the last render and keeps its kind.
  `tests/engine-render-deadline.test.ts`.
- **A proof is cached per session**, keyed by goal + run context + selected bindings + clamped
  budget, so re-selecting a proved solution runs no meta-interpreter call and returns a copy of the
  same proof. Every `solve` (any goal may assert or retract) clears the cache on entry and exit, every
  `consult` on entry; a hit re-checks the map and the engine after its cancel-admission yield, so a
  query, load or poisoning that lands mid-request is never answered from a stale entry. The
  meta-interpreter reads clauses alone, so a derivation never mutates. A recreated worker is a
  new session, hence a new cache. `tests/engine-proof-cache.test.ts`.
- The wrapper reserves `BudgetDepth_`, `BudgetInference_`, `BudgetResource_`,
  `BudgetStart_`, `BudgetNow_`, `BudgetSpent_`, `BudgetFinal_`, `BudgetResume_`, `BudgetMark_`
  and the `BudgetMeter_` global key; a goal naming one is rejected.
- The saved image starts at a 1 GiB unified stack limit, reducible
  (`tests/engine-runtime-facts.test.ts`). Asserted state persists across queries in one engine
  (`pnpm engine:probe` R41).
- **A read-only query caps big integers at `READONLY_INTEGER_BYTES`** (`src/engine/readonly.ts`),
  SWI's `max_integer_size` at its floor of 1000 bytes, set before the query and lifted after it,
  both read back. Uncapped, one 25,000-digit `guideline_quotient/6` held a single step for
  minutes. The twins below refuse such an operand first; the cap stays behind them for every
  integer they never see, and trips `resource_error(tripwire(max_integer_size,1000))`. The flag
  boots unset and refuses to be unset again: `size_t`'s maximum, 4294967295 on wasm32, restores
  the unset state. `tests/engine-readonly-budget.test.ts` G9.
- **A read-only goal's arithmetic runs through bounded twins** (`tools/kb/readonly-arithmetic.mjs`,
  compiled into the image after the proof source): the read-only parse routes each `is/2`, each
  comparison and each schema arithmetic or comparison built-in in a goal position — the
  positions `readonly.ts` `CONTROL` names, nothing in a data position — to a twin that evaluates
  one operation per inference over integers within 62 bits and floats. The inference budget
  priced every `is/2` at one inference whatever its operands, so under the cap alone a loop of
  big-integer arithmetic spent 5,000,000 inferences in 37–138 s on the i7-8650U; a twin's
  operation costs a bounded time, so the budget bounds the step again. Where a twin admits an
  expression it returns `is/2`'s value; an operand or result past the bound raises
  `resource_error(read_only_arithmetic)`. This bounds arithmetic alone: a single built-in over a
  huge structure (`msort/2` over millions) stays one heavy step under the client's hard
  deadline. `tests/readonly-arithmetic.test.ts`, `tests/engine-readonly-budget.test.ts` G9.
- **Any caught resource term other than `stack` or `memory` is an unclassified resource error,
  never a solution**: the wrapper's recovery leaves the user's variables unbound, so reading a
  compound `BudgetResource_` as a solution would hand back an answer no goal derived
  (`tests/engine-budgets.test.ts` P2.8).

## Run context

The page's evaluation date reaches a run as run context (`src/engine/context.ts`,
`.agent/contracts/n1.md`), never as an asserted fact: the KB states `guideline_evaluation_date/1`
as one fact of the whole composition, so the program that loads it supplies it per run.

- `RunContext = { evaluationDate: 'YYYY-MM-DD' | null }` is a REQUIRED argument after the budget on
  `EngineClient.query` + `.prove`, `AnswerService.ask` + `.marks`, `DemoEngine` and the worker
  protocol. The budget is validated first, then the context admitted: a real Gregorian day, year
  0001–9999, as a frozen copy, else error `context` before any Prolog. `engine:check` P6.6 pins
  the parameter and every `src` call site.
- Every goal runs as `clinical_run(none|date(YYYYMMDD), Goal)` inside the budget wrapper
  (`tools/kb/proof.mjs`): `setup_call_cleanup` sets the global `'$clinical_run_context'` and
  restores the prior value on every exit — success, failure, cap, limit, error, cancel, close. A
  fresh engine sets it to `none` before it is published. `guideline_evaluation_date(D)` reads it
  natively; the interpreter's own arm reads it for proofs.
- **One request at a time.** A query, proof or consult arriving while another is open is refused
  `busy` before it is parsed: admitted, it would run nested in the open frame, outside the KB and
  under the open request's date. Every shipped caller serializes through the demo controller's
  one queue, so `busy` names a caller defect.
- A dated proof opens with ONE `{ kind: 'context', goal: 'evaluation_date(N)' }` record, however
  many derivations read the date; every leaf must equal the admitted date. An undated proof
  carries none.
- The read-only guard refuses `clinical_run/2` and every global-variable builtin in a model goal;
  a model goal may read the date, never set it.
- A run captures the page date once: the demo controller at admission for the answer, its marks
  and its proofs (`runDate` keeps it), a chat turn at send for every goal of the turn and its
  cards. `tests/run-context.test.ts`, `tests/acceptance-gi-context.test.ts`.

## Cancellation

- **A worker timer cannot fire inside a synchronous step**, so the hard deadline is main-thread
  only, at `wallClockMs + 500 ms`: `pnpm engine:probe` R39
  ends a worker stuck in one step at that deadline while a 25 ms main-thread interval keeps
  firing.
- `solve` yields a MACROTASK between solutions; a microtask yield admits no posted message
  and cannot deliver a cancel. Granularity = one solution step: a cancel lands between steps,
  never inside one, and the step it waited for still streams its answer. Browser delivery is
  proven by `pnpm browser:check`.
- Cancellation surface = an optional `AbortSignal` after the budget and the run context on
  `EngineClient.query` and `AnswerService.ask`. `EngineClient`'s correlation id stays private.
- Hard cancel = terminate → respawn → boot. Any UI claim about its cost must use the browser
  figure: `pnpm engine:probe` R41 runs five cycles each time and prints their range. Each cycle
  drops the overlay and re-reads the manifest's documents from the replacement engine. Post-termination worker CPU stays unmeasured. `pnpm
  browser:check` kills a hostile `repeat,fail` through the client deadline in a real browser on
  every run: exactly one respawn by the time the caller resumes, and the replacement reports the
  manifest's document count.
- **A WASM trap aborts the runtime in BOTH hosts.** A runaway `assertz`, or an atom builder
  doubling text (`atom_concat/3`), never raises `resource_error(memory)`: the allocator prints
  FATAL `Could not allocate memory: Out of memory` and the runtime throws
  `WebAssembly.RuntimeError` `Aborted()`. Its state is undefined afterwards — the next query died
  in one Node run and answered the whole corpus in another — so the session never calls it again
  (`.agent/contracts/chat-c2.md`): the trapping query or proof settles `limit` `'heap'` when the
  drained FATAL line names memory, else error `aborted`; every later request is refused
  `aborted`; `EngineClient` recreates the worker before that caller resumes. `pnpm exec vitest
  run tests/engine-heap.test.ts` drives the real trip fast, reserving 1900 MB with one untouched
  `_malloc` first; `pnpm engine:probe` R45 proves the recreation in a real browser.
- **A failed boot retires its worker.** The worker caches its image fetch, so a rejected fetch
  stays rejected and a retry on that worker can only fail again; `EngineClient.boot()` resolving
  an error terminates the worker, and the next `boot()` — the UI's Retry — spawns a fresh one.
  The hung-boot watchdog keeps its own single automatic recreation.
- `EngineClient.query`, `prove` and `consult` await that recreation on `limit:'heap'` or error
  `aborted`, so a caller sees the outcome only once the replacement verified the contract or failed. The wall-clock deadline
  fires its reset instead, because there the caller is already settled.
- **Every reset boots under `BOOT_DEADLINE_MS` and retires a failed replacement** (user ruling):
  explicit, wall-clock or heap, single-flighted so a recreation joins a reset in flight. A
  replacement that hangs is ended at the deadline, one that answers its boot with an error is
  terminated like a failed `boot()`'s worker, and the next request spawns a fresh one.
  `tests/engine-budgets.test.ts`, `tests/engine-recovery.test.ts` P4.4.

## Boot phases

- `progress` = a NON-terminal response (beside a query's `partial`): a boot's phase under its id,
  posted before its `booted` or `error`. The worker reports `fetch` once the image's headers pass
  the status check; the session reports `load` before `loadImage` and `verify` before each
  contract read, so a saved state that loads reports `verify`, and a failed one goes on to
  `fallback` and the fallback's own `verify`. Only the request that starts the image fetch
  reports `fetch`, and a boot joining one in flight hears no phase. A hung boot's recreated
  attempt opens with the client's own `restart`, then reports its phases again.
- `bytes` rides `fetch` only on an identity `Content-Length` (`src/engine/image.ts`
  `declaredBytes`): an encoded length counts the transfer, not the image. No phase carries a
  percentage.
- `EngineClient.boot(onProgress)` alone takes them. Progress for any other request = a protocol
  violation, never a settlement. A throwing listener loses its phase and changes no outcome. `tests/boot-phases.test.ts`,
  rendered order `tests/boot-phases.dom.test.ts`, real browser `pnpm browser:check`.

## Hosting

Node has no DOM `Worker`, so `EngineSession` holds the logic behind an injected image loader
and `worker.ts` is message plumbing only. Tests drive the session.

**QLF fallback** (`.agent/contracts/mnt-d10.md`). A saved state that fails to boot — the load
rejects, emits a diagnostic, or disagrees with the manifest — boots the full `swipl-bundle` plus
`kb.qlf` instead, through `SessionOptions.loadFallback`; a failed PVM fetch stays a `boot` error.
The image's diagnostics drain first, and both failing reports both. "Ships no bytes" = transfers
(user ruling): `dist/` holds the fallback chunk and the QLF, and a sound session fetches neither —
`tools/bundle.mjs` `fallbackSplit` keeps the full engine out of every eager chunk, and the
service worker keeps both out of its precache. `tests/engine-fallback.test.ts` F1–F5.

The engine rides the worker chunk alone, beside a hashed `kb-<hash>.pvm`: no chunk
`index.html` loads carries an engine marker (`pnpm smoke`, with the worker chunk read as the
entry as its firing input). No COOP/COEP is needed — smoke boots the built worker from a plain
static server. `loadImageDefault` calls direct `eval`, so a strict CSP host would have to allow
it (`tests/engine-runtime-facts.test.ts`).

## Shipped bounds

| bound | value | why |
|---|---|---|
| `HARD_GRACE_MS` (`client.ts`) | 500 ms | slack between the worker's soft deadline and the client's hard one, so a soft trip reports with its engine intact before termination answers |
| `BOOT_DEADLINE_MS` (`client.ts`) | 30 000 ms | per boot attempt; one automatic recreate on a hung boot, then a typed `boot` error |
| `DEFERRED_CANCELS` (`session.ts`) | 8 | held early cancels; one query runs at a time, so only the newest can still be in flight |
| `READONLY_INTEGER_BYTES` (`readonly.ts`) | 1000 B | `max_integer_size`'s floor: the largest integer a read-only goal builds, so no operand holds a step for minutes |