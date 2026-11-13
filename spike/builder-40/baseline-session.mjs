// src/engine/budget.ts
var BudgetError = class extends Error {
  name = "BudgetError";
};
var BUDGET_MAX = {
  stackBytes: 1073741824,
  depth: 1e7,
  inferences: 1e9,
  wallClockMs: 6e5,
  answerCap: 1e5
};
var FIELDS = Object.keys(BUDGET_MAX);
var RESERVED = [
  "BudgetDepth_",
  "BudgetInference_",
  "BudgetResource_",
  "BudgetStart_",
  "BudgetNow_",
  "BudgetSpent_",
  "BudgetFinal_",
  "BudgetResume_",
  "BudgetMark_",
  "BudgetMeter_"
];
var RESERVED_PATTERN = new RegExp(`\\b(?:${RESERVED.join("|")})`);
var RESOURCE_LIMIT = { stack: "stack", memory: "heap" };
function validateBudget(budget) {
  if (typeof budget !== "object" || budget === null)
    throw new BudgetError("budget spec is missing");
  const source = budget;
  const validated = {};
  for (const field of FIELDS) {
    const value = source[field];
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) {
      throw new BudgetError(
        `budget ${field} must be a positive safe integer, got ${String(value)}`
      );
    }
    if (value > BUDGET_MAX[field]) {
      throw new BudgetError(`budget ${field} exceeds its maximum ${BUDGET_MAX[field]}`);
    }
    validated[field] = value;
  }
  return validated;
}
function assertGoalAvoidsReserved(goal) {
  if (RESERVED_PATTERN.test(goal)) {
    throw new BudgetError(`goal may not name a reserved wrapper variable (${RESERVED.join(", ")})`);
  }
}
var bareTerm = (goal) => goal.trim().replace(/\.$/, "");
var wrapGoal = (goal, budget) => `catch(call_with_inference_limit(call_with_depth_limit((${bareTerm(goal)}),${budget.depth},BudgetDepth_),${budget.inferences},BudgetInference_),error(resource_error(BudgetResource_),_),true).`;
var meteredGoal = (goal, budget) => `statistics(inferences,BudgetStart_),nb_setval('BudgetMeter_',BudgetStart_),(${wrapGoal(goal, budget).slice(0, -1)},BudgetFinal_=false;BudgetFinal_=true),statistics(inferences,BudgetNow_),nb_getval('BudgetMeter_',BudgetResume_),BudgetSpent_ is BudgetNow_-BudgetResume_,(true;statistics(inferences,BudgetMark_),nb_setval('BudgetMeter_',BudgetMark_),fail).`;
var resourceText = (term) => {
  if (term.kind === "atom") return term.value;
  if (term.kind === "integer") return String(term.value);
  if (term.kind !== "compound") return term.kind;
  return `${term.functor}(${term.args.map(resourceText).join(",")})`;
};
function readOutcome(bindings) {
  const resource = bindings.BudgetResource_;
  if (resource?.kind === "atom") {
    const limit = RESOURCE_LIMIT[resource.value];
    return limit === void 0 ? { kind: "resource", resource: resource.value } : { kind: "limit", limit };
  }
  if (resource !== void 0 && resource.kind !== "variable") {
    return { kind: "resource", resource: resourceText(resource) };
  }
  const inference = bindings.BudgetInference_;
  if (inference?.kind === "atom" && inference.value === "inference_limit_exceeded") {
    return { kind: "limit", limit: "inference" };
  }
  const depth = bindings.BudgetDepth_;
  if (depth?.kind === "atom" && depth.value === "depth_limit_exceeded") {
    return { kind: "limit", limit: "depth" };
  }
  const user = {};
  for (const [name, term] of Object.entries(bindings)) {
    if (!RESERVED.includes(name)) user[name] = term;
  }
  const spent = bindings.BudgetSpent_;
  const final = bindings.BudgetFinal_;
  return {
    kind: "solution",
    bindings: user,
    spent: spent?.kind === "integer" ? Number(spent.value) : void 0,
    final: final?.kind === "atom" && final.value === "true"
  };
}

// src/engine/protocol.ts
var PROOF_BUDGET_MAX = Object.freeze({
  stackBytes: 16777216,
  depth: 256,
  inferences: 3e5,
  wallClockMs: 3e3,
  answerCap: 1
});
var notify = (listener, value) => {
  try {
    listener?.(value);
  } catch {
  }
};

// src/engine/readonly.ts
var READONLY_GOAL_MAX = 2048;
var READONLY_INTEGER_BYTES = 1e3;
var CONTROL = /* @__PURE__ */ new Map([
  [",/2", [0, 1]],
  [";/2", [0, 1]],
  ["->/2", [0, 1]],
  ["*->/2", [0, 1]],
  ["\\+/1", [0]],
  ["not/1", [0]],
  ["once/1", [0]],
  ["ignore/1", [0]],
  ["forall/2", [0, 1]],
  ["findall/3", [1]],
  ["findall/4", [1]],
  ["bagof/3", [1]],
  ["setof/3", [1]],
  ["^/2", [1]]
]);
var ATOMS = /* @__PURE__ */ new Set(["true", "fail", "false", "!"]);
var KB = /* @__PURE__ */ new Set([
  "guideline_arg/4",
  "guideline_cardinality/5",
  "guideline_document/4",
  "guideline_entity/4",
  "guideline_evaluation_date/1",
  "guideline_event/3",
  "guideline_exclusion/1",
  "guideline_frequency/5",
  "guideline_grade/5",
  "guideline_interval/6",
  "guideline_operator/3",
  "guideline_order/4",
  "guideline_pp/4",
  "guideline_preference/4",
  "guideline_property/4",
  "guideline_qualifier/4",
  "guideline_range/3",
  "guideline_recurrence/4",
  "guideline_recurrence_window/7",
  "guideline_schema_version/1",
  "guideline_supersession/4",
  "guideline_unit/3",
  "clinical_advice/3",
  "clinical_advice/4",
  "clinical_rule/3",
  "clinical_premise/4",
  "clinical_gate/4",
  "clinical_source/3",
  "clinical_passage/2",
  "clinical_context/3",
  "clinical_derive/4"
]);
var BUILTINS = /* @__PURE__ */ new Set([
  "=/2",
  "\\=/2",
  "==/2",
  "\\==/2",
  "@</2",
  "@>/2",
  "@=</2",
  "@>=/2",
  "compare/3",
  "is/2",
  "=:=/2",
  "=\\=/2",
  "</2",
  ">/2",
  "=</2",
  ">=/2",
  "succ/2",
  "plus/3",
  "between/3",
  "var/1",
  "nonvar/1",
  "atom/1",
  "number/1",
  "integer/1",
  "float/1",
  "atomic/1",
  "compound/1",
  "callable/1",
  "is_list/1",
  "string/1",
  "ground/1",
  "memberchk/2",
  "length/2",
  "msort/2",
  "sort/2",
  "sort/4",
  "keysort/2",
  "max_list/2",
  "min_list/2",
  "$member/2",
  "$append/3",
  "sub_string/5",
  "string_concat/3",
  "split_string/4",
  "string_lower/2",
  "string_upper/2",
  "string_code/3",
  "string_codes/2",
  "string_length/2",
  "sub_atom_icasechk/3",
  "atom_length/2",
  "text_to_string/2",
  "copy_term/2",
  "term_variables/2",
  "arg/3",
  "=../2",
  // The schema's comparison and arithmetic built-ins: integer arithmetic over ground arguments, no
  // atom built. They read no KB clause, so they never count as the goal's KB read. Their cost grows
  // with the operands, as `is/2`'s does, so `READONLY_INTEGER_BYTES` bounds every operand.
  "guideline_satisfies/4",
  "guideline_satisfies/6",
  "guideline_product/6",
  "guideline_quotient/6"
]);
var RENDERER_NAME = /^_G?\d+$/u;
var refuse = (reason) => ({ ok: false, reason });
var ALLOWED = { ok: true };
var indicator = (term) => {
  if (term.kind === "atom") return `${term.value}/0`;
  if (term.kind === "compound") return `${term.functor}/${String(term.args.length)}`;
  return void 0;
};
var walk = (goal, reach) => {
  if (goal.kind === "variable") return refuse("a variable in goal position");
  if (goal.kind === "atom") {
    return ATOMS.has(goal.value) ? ALLOWED : refuse(`${goal.value}/0 is not on the read-only allowlist`);
  }
  if (goal.kind !== "compound") return refuse(`a ${goal.kind} in goal position`);
  const name = `${goal.functor}/${String(goal.args.length)}`;
  if (name === ":/2") return refuse("a module-qualified goal (:/2)");
  const goals = CONTROL.get(name);
  if (goals !== void 0) {
    for (const index of goals) {
      const sub = goal.args[index];
      if (sub === void 0) return refuse(`${name} lacks argument ${String(index + 1)}`);
      const verdict = walk(sub, reach);
      if (!verdict.ok) return verdict;
    }
    return ALLOWED;
  }
  if (name === "clause/2") {
    const head = goal.args[0];
    const read = head === void 0 ? void 0 : indicator(head);
    if (read === void 0 || !KB.has(read)) {
      return refuse("clause/2 reads a KB entry point alone, named by a non-variable head");
    }
    reach.kb = true;
    return ALLOWED;
  }
  if (KB.has(name)) {
    reach.kb = true;
    return ALLOWED;
  }
  if (BUILTINS.has(name)) return ALLOWED;
  return refuse(`${name} is not on the read-only allowlist`);
};
var NEVER = /* @__PURE__ */ new Set(["fail", "false"]);
var readsOnEveryPath = (goal) => {
  if (goal.kind !== "compound") return false;
  const [first, second] = goal.args;
  const reads = (term) => term !== void 0 && readsOnEveryPath(term);
  const branch = (term) => term?.kind === "atom" && NEVER.has(term.value) || reads(term);
  switch (`${goal.functor}/${String(goal.args.length)}`) {
    case ",/2":
    case "->/2":
    case "*->/2":
      return reads(first) || reads(second);
    case ";/2": {
      const guarded = first?.kind === "compound" && (first.functor === "->" || first.functor === "*->") && first.args.length === 2;
      return (guarded ? reads(first) : branch(first)) && branch(second);
    }
    case "once/1":
      return reads(first);
    case "^/2":
    case "findall/3":
    case "findall/4":
    case "bagof/3":
    case "setof/3":
      return reads(second);
    case "clause/2":
      return true;
    default:
      return KB.has(`${goal.functor}/${String(goal.args.length)}`);
  }
};
function guardGoal(goal, variableNames2) {
  const merged = variableNames2.find((name) => RENDERER_NAME.test(name));
  if (merged !== void 0) return refuse(`variable name ${merged} is reserved for the renderer`);
  const reach = { kb: false };
  const verdict = walk(goal, reach);
  if (!verdict.ok) return verdict;
  if (!reach.kb) return refuse("the goal reads no KB predicate");
  if (!readsOnEveryPath(goal)) {
    return refuse("the goal can succeed without reading a KB predicate");
  }
  return verdict;
}

// src/engine/terms.ts
var DecodeError = class extends Error {
  name = "DecodeError";
};
var isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var asInteger = (value, field) => {
  if (typeof value === "bigint" || typeof value === "number" && Number.isSafeInteger(value))
    return value;
  throw new DecodeError(`${field} must be a safe integer or bigint`);
};
var compound = (functor, packed) => {
  if (!Array.isArray(packed) || packed.length !== 1 || !Array.isArray(packed[0])) {
    throw new DecodeError(`compound ${functor} lacks swipl-wasm's one-element argument envelope`);
  }
  return { kind: "compound", functor, args: packed[0].map(decodeTerm) };
};
var wrapperCompound = (value) => {
  const proto = Object.getPrototypeOf(value);
  return typeof proto === "object" && proto !== null && Object.hasOwn(proto, "arity") && typeof proto.arity === "function";
};
function decodeTerm(value) {
  if (typeof value === "string") return { kind: "atom", value };
  if (typeof value === "bigint") return { kind: "integer", value };
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new DecodeError("number must be finite");
    return Number.isSafeInteger(value) ? { kind: "integer", value } : { kind: "float", value };
  }
  if (Array.isArray(value)) return { kind: "list", items: value.map(decodeTerm) };
  if (!isRecord(value)) throw new DecodeError(`unsupported native value: ${String(value)}`);
  if (value.$t === "s" && typeof value.v === "string") return { kind: "string", value: value.v };
  if (value.$t === "r") {
    return {
      kind: "rational",
      numerator: asInteger(value.n, "rational numerator"),
      denominator: asInteger(value.d, "rational denominator")
    };
  }
  if (value.$t === "v" && typeof value.v === "number" && Number.isSafeInteger(value.v)) {
    return { kind: "variable", id: value.v };
  }
  if (value.$t === "l" && Array.isArray(value.v) && "t" in value) {
    return { kind: "improper-list", items: value.v.map(decodeTerm), tail: decodeTerm(value.t) };
  }
  if (value.$t === "t" && typeof value.functor === "string" && wrapperCompound(value)) {
    return compound(value.functor, value[value.functor]);
  }
  if (value.$t === "t" && Array.isArray(value.functor) && wrapperCompound(value)) {
    return compound("functor", value.functor);
  }
  if (Array.isArray(value.$t) && value.functor === "$t" && wrapperCompound(value)) {
    return compound("$t", value.$t);
  }
  if (value.$t === void 0 && typeof value.$tag === "string" && value.$tag !== "bindings") {
    const entries = {};
    for (const [key, item] of Object.entries(value))
      if (key !== "$tag") entries[key] = decodeTerm(item);
    return { kind: "dict", tag: value.$tag, entries };
  }
  throw new DecodeError(`unsupported native tag: ${String(value.$t ?? value.$tag)}`);
}
function decodeBindings(value) {
  if (!isRecord(value) || value.$tag !== "bindings" || value.success !== void 0 && value.success !== true) {
    throw new DecodeError("expected successful swipl-wasm bindings");
  }
  const bindings = {};
  for (const [name, term] of Object.entries(value)) {
    if (name !== "$tag" && name !== "success") bindings[name] = decodeTerm(term);
  }
  return bindings;
}
function decodeOnce(value) {
  if (!isRecord(value)) throw new DecodeError("expected swipl-wasm query result");
  if (value.error === true && typeof value.message === "string") {
    return { kind: "prolog-error", message: value.message };
  }
  if (value.success === false) return { kind: "failure" };
  return { kind: "bindings", bindings: decodeBindings(value) };
}
function createEncoder(constructors) {
  const names = /* @__PURE__ */ new Map();
  const encode = (term) => {
    switch (term.kind) {
      case "atom":
      case "integer":
      case "float":
        return term.value;
      case "string":
        return new constructors.String(term.value);
      case "rational":
        return new constructors.Rational(term.numerator, term.denominator);
      case "list":
        return term.items.map(encode);
      case "improper-list": {
        const items = term.items.map(encode);
        const last = items.pop();
        const tail = encode(term.tail);
        return last === void 0 ? tail : new constructors.List(items, new constructors.Compound("[|]", last, tail));
      }
      case "compound":
        if (term.functor === "$t") {
          throw new DecodeError("a compound named $t cannot re-enter the engine");
        }
        if (term.args.length === 0) {
          throw new DecodeError(
            `a zero-arity compound cannot re-enter the engine (${term.functor})`
          );
        }
        return new constructors.Compound(term.functor, ...term.args.map(encode));
      case "variable": {
        let name = names.get(term.id);
        if (name === void 0) {
          name = names.size + 1;
          names.set(term.id, name);
        }
        return new constructors.Var(name);
      }
      case "dict":
        throw new DecodeError(`a dict cannot re-enter the engine with its tag (${term.tag})`);
      default: {
        const exhaustive = term;
        throw new DecodeError(`unsupported term kind: ${String(exhaustive)}`);
      }
    }
  };
  return encode;
}

// src/engine/session.ts
var DISPLAY_OPTIONS = "[quoted(true),numbervars(true),ignore_ops(true)]";
var countTerms = (suffix, text) => `catch(setup_call_cleanup(open_string(${text},_St${suffix}),findall(x,(repeat,read_term(_St${suffix},_X${suffix},[]),(_X${suffix}==end_of_file->!,fail;true)),_L${suffix}),close(_St${suffix})),error(syntax_error(_),_),_L${suffix}=bad)`;
var READONLY_PARSE = `term_string(T,S,[variable_names(Vs)]),'$ro_rewrite'(T,R),term_string(R,C,[quoted(true),ignore_ops(true),numbervars(false),variable_names(Vs)]),${countTerms("0", "S")},(_L0==bad->string_concat(S,"\\n.",_S1),${countTerms("1", "_S1")},_L=_L1;_L=_L0),(_L==bad->N=bad;length(_L,N)).`;
var SCHEMA_GOAL = "findall(V,guideline_schema_version(V),Vs),sort(Vs,Us),length(Us,N),Us=[S].";
var DOCUMENTS_GOAL = "findall(D,guideline_document(D,_,_,_),Ds),length(Ds,N).";
var STACK_FLAG_GOAL = "current_prolog_flag(stack_limit,V).";
var INTEGER_FLAG_GOAL = "current_prolog_flag(max_integer_size,V).";
var INTEGER_CAP_GOAL = `set_prolog_flag(max_integer_size,${String(READONLY_INTEGER_BYTES)}).`;
var INTEGER_UNCAP_GOAL = "set_prolog_flag(max_integer_size,4294967295).";
var PROOF_TREE = "ProofTree_";
var PROOF_STATE = "ProofState_";
var PROOF_INTERNALS = /* @__PURE__ */ new Set([PROOF_TREE, PROOF_STATE]);
var PROOF_VARIABLE = /^[A-Z][A-Za-z0-9_]*$/u;
var CONSULT_PATH = "/u3-runtime-load.pl";
var ABORTED = "the engine runtime aborted; the client recreates the worker";
var OUT_OF_MEMORY = /Could not allocate memory|Out of memory/u;
var TOLERATED = /library\(shlib\)/;
var yieldToEvents = () => new Promise((resolve) => setTimeout(resolve, 0));
var DEFERRED_CANCELS = 8;
var message = (cause) => {
  try {
    return cause instanceof Error ? cause.message : String(cause);
  } catch {
    return "unprintable rejection";
  }
};
var fail = (code, cause) => ({
  code,
  message: message(cause)
});
var stepValue = (step) => {
  const raised = step;
  if (raised.error === true) throw new PrologFailure(String(raised.message));
  return step.value;
};
var requireInteger = (term, what) => {
  if (term?.kind !== "integer" || typeof term.value !== "number") {
    throw new Error(`engine did not report ${what} as an integer`);
  }
  return term.value;
};
var isRecord2 = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var proofBudget = (budget) => ({
  stackBytes: Math.min(budget.stackBytes, PROOF_BUDGET_MAX.stackBytes),
  depth: Math.min(budget.depth, PROOF_BUDGET_MAX.depth),
  inferences: Math.min(budget.inferences, PROOF_BUDGET_MAX.inferences),
  wallClockMs: Math.min(budget.wallClockMs, PROOF_BUDGET_MAX.wallClockMs),
  answerCap: 1
});
var bareGoal = (goal) => goal.trim().replace(/\.$/u, "");
var variableNames = (term) => {
  if (term?.kind !== "list") throw new DecodeError("goal variable_names is not a list");
  const names = /* @__PURE__ */ new Set();
  for (const item of term.items) {
    if (item.kind !== "compound" || item.functor !== "=" || item.args.length !== 2 || item.args[0]?.kind !== "atom") {
      throw new DecodeError("goal variable_names contains an invalid entry");
    }
    names.add(item.args[0].value);
  }
  return names;
};
var asSafeLine = (term) => {
  if (term?.kind !== "integer") throw new DecodeError("proof line is not an integer");
  const line = Number(term.value);
  if (!Number.isSafeInteger(line) || line < 1) throw new DecodeError(`invalid proof line ${line}`);
  return line;
};
var sourceId = (term) => {
  if (term.kind === "compound") {
    if (term.functor === "$guideline_id" && term.args.length === 5) {
      const document = term.args[1];
      const sentence = term.args[2];
      if ((document?.kind === "atom" || document?.kind === "string") && sentence?.kind === "integer") {
        const number = Number(sentence.value);
        if (Number.isSafeInteger(number)) return { document: document.value, sentence: number };
      }
    }
    for (const arg of term.args) {
      const found = sourceId(arg);
      if (found !== void 0) return found;
    }
    return void 0;
  }
  const nested = term.kind === "list" ? term.items : term.kind === "improper-list" ? [...term.items, term.tail] : term.kind === "dict" ? Object.values(term.entries) : [];
  for (const arg of nested) {
    const found = sourceId(arg);
    if (found !== void 0) return found;
  }
  return void 0;
};
var readProofInput = (input) => {
  if (!isRecord2(input)) throw new PrologFailure("proof input is missing");
  const source = input;
  const goal = source.goal;
  const constrained = source.constrainedGoal;
  if (typeof goal === "string" && constrained === void 0) {
    if (!isRecord2(source.selected)) throw new PrologFailure("proof selected bindings are missing");
    return {
      goal,
      selected: Object.fromEntries(
        Object.entries(source.selected).map(([name, value]) => {
          if (typeof value !== "string") {
            throw new PrologFailure(`selected binding ${name} is not canonical text`);
          }
          return [name, value];
        })
      )
    };
  }
  if (typeof constrained === "string" && goal === void 0 && source.selected === void 0) {
    return { goal: constrained, selected: void 0 };
  }
  throw new PrologFailure("proof input must contain selected bindings or one constrained goal");
};
var EngineSession = class {
  #engine;
  #contract;
  /** In-flight boot, so concurrent callers share one image load. */
  #booting;
  #active;
  #cancelling = false;
  /** Cancels that arrived before their query did; see `requestCancel`. */
  #deferred = /* @__PURE__ */ new Set();
  /** A failed runtime load leaves clauses resident, so its engine is never reused. */
  #poisoned;
  /**
   * Set once a WASM trap aborted the runtime, by its cause. The runtime's state is undefined
   * after a trap — one trapped runtime died, another answered the whole corpus — so nothing calls
   * into it again: every later request is refused `aborted` and the client recreates the worker.
   */
  #aborted;
  /**
   * Proofs this engine already derived, by goal + selected bindings + budget. A session holds
   * one image for its whole life, and every request that can change the engine — any `solve`
   * goal, any `consult` — clears the map on entry and exit, so a hit is a proof the loaded
   * knowledge base still derives. The meta-interpreter itself only reads clauses.
   */
  #proofs = /* @__PURE__ */ new Map();
  #options;
  constructor(options) {
    this.#options = options;
  }
  get booted() {
    return this.#engine !== void 0 && this.#aborted === void 0;
  }
  /**
   * Boot once; a later request reuses the same engine rather than reloading it.
   *
   * Caching the finished engine is not enough. Two boots issued before the first
   * resolves both miss that check and load the image twice, so the in-flight promise
   * is what single-flights them. It clears on settle, leaving a failed boot retryable.
   * `onPhase` hears the phases of the boot it starts; a joining caller hears none.
   */
  async boot(image, onPhase) {
    if (this.#aborted !== void 0) throw new RuntimeAborted(ABORTED);
    if (this.#engine !== void 0 && this.#contract !== void 0) return this.#contract;
    const report = (phase) => {
      notify(onPhase, phase);
    };
    this.#booting ??= this.#bootOnce(image, report).finally(() => {
      this.#booting = void 0;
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
  async #bootOnce(image, onPhase) {
    const { loadFallback, drain } = this.#options;
    try {
      onPhase("load");
      return this.#adopt(await this.#options.loadImage(image), "image load", onPhase, TOLERATED);
    } catch (cause) {
      const lines = drain?.() ?? [];
      if (loadFallback === void 0) throw cause;
      try {
        onPhase("fallback");
        return this.#adopt(await loadFallback(), "fallback load", onPhase);
      } catch (fallback) {
        drain?.();
        const failed = [message(cause), ...lines.map((line) => line.trim())].filter(Boolean);
        const both = `saved state failed (${failed.join(" / ")}); QLF fallback failed (${message(fallback)})`;
        const Kind = [ContractMismatch, ConsultFailure, PrologFailure].find(
          (kind) => fallback instanceof kind
        ) ?? Error;
        throw new Kind(both, { cause: fallback });
      }
    }
  }
  /** Accept an engine only once it is diagnostic-free and agrees with the manifest. */
  #adopt(engine, phase, onPhase, tolerated) {
    onPhase("verify");
    this.#failClosed(engine, phase, tolerated);
    const contract = readContract(engine);
    const { expected } = this.#options;
    if (contract.schemaVersion !== expected.schemaVersion || contract.documents !== expected.documents) {
      throw new ContractMismatch(
        `engine reports schema ${contract.schemaVersion} with ${contract.documents} documents, manifest records schema ${expected.schemaVersion} with ${expected.documents}`
      );
    }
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
  requestCancel(target) {
    if (this.#active === target) {
      this.#cancelling = true;
      return true;
    }
    this.#deferred.add(target);
    if (this.#deferred.size > DEFERRED_CANCELS) {
      this.#deferred.delete(this.#deferred.values().next().value);
    }
    return false;
  }
  /**
   * Run one goal under its budget and return every solution decoded. Each solution is rendered
   * between steps and handed to `onSolution` at once, before the run settles.
   */
  async solve(goal, budget, id = "", onSolution, parsed = false) {
    const engine = this.#require();
    assertGoalAvoidsReserved(goal);
    if (!parsed) {
      const read = decodeOnce(engine.prolog.query("term_string(T,S).", { S: goal }).once());
      if (read.kind !== "bindings") {
        throw new PrologFailure(
          read.kind === "prolog-error" ? read.message : `goal does not parse: ${goal}`
        );
      }
    }
    this.#proofs.clear();
    const restore = this.#lowerStack(engine, budget.stackBytes);
    let uncap = () => void 0;
    this.#active = id;
    this.#cancelling = this.#deferred.delete(id);
    const started = Date.now();
    const late = () => Date.now() - started > budget.wallClockMs;
    const encode = createEncoder(engine.prolog);
    const solutions = [];
    let spent = 0;
    let query;
    let stopped = this.#cancelling ? "cancelled" : void 0;
    let exhausted = false;
    try {
      if (parsed) uncap = this.#capIntegers(engine);
      query = engine.prolog.query(meteredGoal(goal, budget));
      const iterator = query[Symbol.iterator]();
      while (stopped === void 0) {
        const step = iterator.next();
        const value = stepValue(step);
        if (value !== void 0) {
          const result = decodeOnce(value);
          if (result.kind === "prolog-error") throw new PrologFailure(result.message);
          if (result.kind === "bindings") {
            const outcome = readOutcome(result.bindings);
            if (outcome.kind === "limit") {
              stopped = outcome.limit;
            } else if (outcome.kind === "resource") {
              throw new PrologFailure(`unclassified resource error: ${outcome.resource}`);
            } else if ((spent += outcome.spent ?? 0) > budget.inferences) {
              stopped = "inference";
            } else if (outcome.final) {
              exhausted = true;
            } else if (solutions.length >= budget.answerCap) {
              stopped = "answer-cap";
            } else {
              const display = {};
              for (const [name, term] of Object.entries(outcome.bindings)) {
                display[name] = this.#display(engine, encode(term), late);
              }
              const solution = { bindings: outcome.bindings, display };
              solutions.push(solution);
              notify(onSolution, solution);
            }
          }
        }
        if (exhausted && late()) stopped = "wall-clock";
        if (stopped !== void 0 || exhausted || step.done === true) break;
        await yieldToEvents();
        this.#require();
        if (this.#cancelling) {
          stopped = "cancelled";
          break;
        }
        if (late()) {
          stopped = "wall-clock";
          break;
        }
      }
    } catch (cause) {
      if (cause instanceof LateRender) stopped = "wall-clock";
      else if (cause instanceof WebAssembly.RuntimeError && this.#trap() === "heap") {
        stopped = "heap";
      } else if (cause instanceof WebAssembly.RuntimeError) throw new RuntimeAborted(ABORTED);
      else throw cause;
    } finally {
      if (this.#aborted === void 0) {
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
      this.#active = void 0;
      this.#cancelling = false;
      this.#proofs.clear();
    }
    if (stopped === "cancelled") return { kind: "cancelled", solutions };
    if (stopped !== void 0) return { kind: "limit", limit: stopped, solutions };
    return solutions.length === 0 ? { kind: "failure" } : { kind: "solutions", solutions };
  }
  /**
   * Re-prove exactly one selected solution and return only source-bearing nodes.
   *
   * The meta-interpreter is part of the saved state. Canonical selected values
   * enter as native query bindings after a ground `term_string/2` parse, so none
   * of their text is executable and no runtime consult contaminates the engine.
   */
  async prove(input, budget, id = "") {
    const engine = this.#require();
    const spec = proofBudget(validateBudget(budget));
    const { goal, selected } = readProofInput(input);
    assertGoalAvoidsReserved(goal);
    const key = [
      goal,
      ...Object.entries(selected ?? {}).sort(([a], [b]) => a < b ? -1 : 1).flat(),
      ...Object.entries(spec).flat().map(String)
    ].map((part) => `${String(part.length)}:${part}`).join("");
    const cached = this.#proofs.get(key);
    if (cached !== void 0) {
      this.#active = id;
      this.#cancelling = this.#deferred.delete(id);
      try {
        await yieldToEvents();
        if (this.#cancelling) return { kind: "cancelled" };
        this.#require();
        if (this.#proofs.get(key) === cached) {
          return { kind: "proof", steps: structuredClone(cached) };
        }
      } finally {
        this.#active = void 0;
        this.#cancelling = false;
      }
    }
    const parsed = decodeOnce(
      engine.prolog.query("term_string(T,S,[variable_names(Vs)]).", { S: goal }).once()
    );
    if (parsed.kind !== "bindings") {
      throw new PrologFailure(
        parsed.kind === "prolog-error" ? parsed.message : `goal does not parse: ${goal}`
      );
    }
    const names = variableNames(parsed.bindings.Vs);
    for (const internal of PROOF_INTERNALS) {
      if (names.has(internal)) {
        throw new PrologFailure(`goal may not name reserved proof variable ${internal}`);
      }
    }
    const initial = {};
    const encode = createEncoder(engine.prolog);
    for (const [name, canonical] of Object.entries(selected ?? {})) {
      if (!PROOF_VARIABLE.test(name)) {
        throw new PrologFailure(`selected binding name is not a Prolog variable: ${name}`);
      }
      if (!names.has(name)) throw new PrologFailure(`selected binding ${name} is absent from goal`);
      const rebound = decodeOnce(
        engine.prolog.query("term_string(T,S),ground(T).", { S: canonical }).once()
      );
      if (rebound.kind !== "bindings" || rebound.bindings.T === void 0) {
        throw new PrologFailure(
          rebound.kind === "prolog-error" ? rebound.message : `selected binding ${name} is not a ground canonical term`
        );
      }
      initial[name] = encode(rebound.bindings.T);
    }
    const constrained = bareGoal(goal);
    const metaGoal = `once(((mi((${constrained}),1,${PROOF_TREE}),${PROOF_STATE}=proved);(mi_limited((${constrained}),1),${PROOF_STATE}=limited)))`;
    const restore = this.#lowerStack(engine, spec.stackBytes);
    this.#active = id;
    this.#cancelling = this.#deferred.delete(id);
    const started = Date.now();
    const query = engine.prolog.query(wrapGoal(metaGoal, spec), initial);
    const iterator = query[Symbol.iterator]();
    let proof;
    let stopped = this.#cancelling ? "cancelled" : void 0;
    try {
      await yieldToEvents();
      if (this.#cancelling) stopped = "cancelled";
      if (stopped === void 0) this.#require();
      if (stopped === void 0) {
        const step = iterator.next();
        const value = stepValue(step);
        if (value !== void 0) {
          const result = decodeOnce(value);
          if (result.kind === "prolog-error") throw new PrologFailure(result.message);
          if (result.kind === "bindings") {
            const outcome = readOutcome(result.bindings);
            if (outcome.kind === "limit") {
              stopped = outcome.limit;
            } else if (outcome.kind === "resource") {
              throw new PrologFailure(`unclassified resource error: ${outcome.resource}`);
            } else {
              const state = outcome.bindings[PROOF_STATE];
              if (state?.kind !== "atom") {
                throw new DecodeError("proof result carries no state");
              }
              if (state.value === "limited") stopped = "depth";
              else if (state.value === "proved") {
                proof = outcome.bindings[PROOF_TREE];
                if (proof === void 0) throw new DecodeError("proved result carries no tree");
              } else throw new DecodeError(`unknown proof state ${state.value}`);
            }
          }
        }
        if (Date.now() - started > spec.wallClockMs) stopped ??= "wall-clock";
      }
    } catch (cause) {
      if (cause instanceof WebAssembly.RuntimeError) this.#trap();
      throw cause;
    } finally {
      if (this.#aborted === void 0) {
        query.close?.();
        restore();
      }
      this.#active = void 0;
      this.#cancelling = false;
    }
    if (stopped === "cancelled") return { kind: "cancelled" };
    if (stopped !== void 0) return { kind: "limit", limit: stopped };
    if (proof === void 0) return { kind: "failure" };
    try {
      const late = () => Date.now() - started > spec.wallClockMs;
      const steps = this.#proofSteps(engine, proof, late);
      this.#proofs.set(key, structuredClone(steps));
      return { kind: "proof", steps };
    } catch (cause) {
      if (cause instanceof LateRender) return { kind: "limit", limit: "wall-clock" };
      throw cause;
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
  consult(source) {
    const engine = this.#require();
    const { drain } = this.#options;
    if (drain === void 0) throw new ConsultFailure("runtime loading needs a diagnostic sink");
    if (engine.FS === void 0) throw new ConsultFailure("engine exposes no filesystem");
    this.#proofs.clear();
    drain();
    engine.FS.writeFile(CONSULT_PATH, source);
    const result = decodeOnce(engine.prolog.query(`consult('${CONSULT_PATH}').`).once());
    this.#failClosed(engine, "runtime load");
    if (result.kind === "prolog-error") throw new ConsultFailure(result.message);
    if (result.kind === "failure") throw new ConsultFailure("runtime load failed");
  }
  /**
   * Turn one request into exactly one terminal response; never throws. A boot also hands
   * `progress` its phases and a query its answers, as non-terminal responses under its id.
   */
  async handle(request, image, progress) {
    const { id } = request;
    try {
      switch (request.kind) {
        case "boot":
          return {
            id,
            kind: "booted",
            contract: await this.boot(
              image,
              (phase) => progress?.({ id, kind: "progress", phase })
            )
          };
        case "cancel":
          return { id, kind: "ack", accepted: this.requestCancel(request.target) };
        case "consult":
          this.consult(request.source);
          return { id, kind: "consulted" };
        case "query": {
          const budget = validateBudget(request.budget);
          const readonly = isReadonly(request);
          const goal = readonly ? this.#readonlyGoal(request.goal) : request.goal;
          const solved = await this.solve(
            goal,
            budget,
            id,
            (solution) => progress?.({ id, kind: "partial", solution }),
            readonly
          );
          return solved.kind === "failure" ? { id, kind: "failure" } : { id, ...solved };
        }
        case "proof": {
          const budget = validateBudget(request.budget);
          const proven = await this.prove(request.input, budget, id);
          if (proven.kind === "limit") {
            return { id, kind: "limit", limit: proven.limit, solutions: [] };
          }
          if (proven.kind === "cancelled") return { id, kind: "cancelled", solutions: [] };
          return { id, ...proven };
        }
        default: {
          const exhaustive = request;
          return exhaustive;
        }
      }
    } catch (cause) {
      if (cause instanceof WebAssembly.RuntimeError) {
        const heap = this.#trap() === "heap";
        if (heap && (request.kind === "query" || request.kind === "proof")) {
          return { id, kind: "limit", limit: "heap", solutions: [] };
        }
        return { id, kind: "error", error: fail("aborted", cause) };
      }
      return { id, kind: "error", error: classify(cause, request.kind) };
    }
  }
  /**
   * Record the trap that aborted the runtime; idempotent. Its stderr names the cause:
   * `Could not allocate memory: Out of memory` = the heap, anything else = `aborted`.
   */
  #trap() {
    if (this.#aborted === void 0) {
      const lines = this.#options.drain?.() ?? [];
      this.#aborted = lines.some((line) => OUT_OF_MEMORY.test(line)) ? "heap" : "aborted";
      this.#proofs.clear();
    }
    return this.#aborted;
  }
  /**
   * Admit a model-written goal and hand back the text that will run: the engine's own rendering
   * of the term the guard checked, never the caller's text. The cap comes first, because the
   * parse creates every atom the text spells, outside `stack_limit`.
   */
  #readonlyGoal(goal) {
    if (typeof goal !== "string") throw new GuardRefusal("the goal is not text");
    if (goal.trim() === "") throw new GuardRefusal("the goal is empty");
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
    if (parsed.kind !== "bindings") {
      throw new GuardRefusal(
        `the goal does not parse${parsed.kind === "prolog-error" ? ` (${parsed.message})` : ""}`
      );
    }
    const { T: term, Vs: names, C: rendered, N: terms } = parsed.bindings;
    if (term === void 0 || rendered?.kind !== "string" || terms === void 0) {
      throw new DecodeError("the read-only parse returned no term or rendering");
    }
    if (terms.kind !== "integer") throw new GuardRefusal("the goal text does not parse");
    if (terms.value !== 1) throw new GuardRefusal("the goal text holds more than one term");
    const verdict = guardGoal(term, [...variableNames(names)]);
    if (!verdict.ok) throw new GuardRefusal(verdict.reason);
    return rendered.value;
  }
  #require() {
    if (this.#aborted !== void 0) throw new RuntimeAborted(ABORTED);
    if (this.#poisoned !== void 0) throw new ConsultFailure(this.#poisoned);
    const engine = this.#engine;
    if (engine === void 0) throw new Error("engine is not booted");
    return engine;
  }
  /**
   * Narrow the stack for one query and hand back its undo.
   *
   * The undo runs from a `finally`, not from `setup_call_cleanup/3`, because the
   * driver abandons the iterator on a cap, a cancel or a deadline — exactly the paths
   * where in-Prolog cleanup never runs. The restored value is read back, so a failed
   * restore is a thrown error rather than a quietly crippled engine.
   */
  #lowerStack(engine, bytes) {
    const previous = requireInteger(this.#queryOne(engine, STACK_FLAG_GOAL).V, "stack limit");
    engine.prolog.query(`set_prolog_flag(stack_limit,${bytes}).`).once();
    return () => {
      engine.prolog.query(`set_prolog_flag(stack_limit,${previous}).`).once();
      const now = requireInteger(this.#queryOne(engine, STACK_FLAG_GOAL).V, "stack limit");
      if (now !== previous) throw new Error(`stack limit restored to ${now}, expected ${previous}`);
    };
  }
  /**
   * Cap the integers a read-only goal may build (`READONLY_INTEGER_BYTES`) and hand back the undo.
   * Both are read back, so a cap that did not take is a thrown error rather than an unbounded run.
   */
  #capIntegers(engine) {
    const uncap = () => {
      engine.prolog.query(INTEGER_UNCAP_GOAL).once();
      if (decodeOnce(engine.prolog.query(INTEGER_FLAG_GOAL).once()).kind !== "failure") {
        throw new Error("integer size cap outlived its read-only query");
      }
    };
    engine.prolog.query(INTEGER_CAP_GOAL).once();
    try {
      const cap = requireInteger(this.#queryOne(engine, INTEGER_FLAG_GOAL).V, "integer size cap");
      if (cap !== READONLY_INTEGER_BYTES) throw new Error(`integer size cap set to ${String(cap)}`);
    } catch (cause) {
      uncap();
      throw cause;
    }
    return uncap;
  }
  #queryOne(engine, goal) {
    const result = decodeOnce(engine.prolog.query(goal).once());
    if (result.kind !== "bindings") throw new PrologFailure(`no binding from ${goal}`);
    return result.bindings;
  }
  /**
   * Decode the MI's proof list into a structured-clone-safe tree.
   *
   * The interpreter discharges a goal four ways and each arrives as its own
   * functor: `node/3` resolved against a compiled clause, `assumption/1` was
   * granted as a query-local premise, `naf/1` was proved absent, `builtin/1` was a
   * comparison evaluated in place. Every arm is decoded — dropping one would
   * under-report what the derivation actually used.
   */
  #proofSteps(engine, term, late) {
    if (term.kind !== "list") throw new DecodeError("proof tree is not a list");
    const display = createEncoder(engine.prolog);
    const steps = [];
    for (const item of term.items) {
      if (item.kind !== "compound") throw new DecodeError("proof tree contains an invalid node");
      if (item.functor === "assumption" && item.args.length === 1) {
        const head2 = item.args[0];
        if (head2?.kind !== "compound") throw new DecodeError("assumption carries an invalid head");
        steps.push({
          kind: "assumption",
          head: this.#display(engine, display(head2), late),
          predicate: `${head2.functor}/${head2.args.length}`
        });
        continue;
      }
      if (item.functor === "naf" && item.args.length === 1) {
        const goal = item.args[0];
        if (goal === void 0) throw new DecodeError("negation carries no goal");
        steps.push({ kind: "negation", goal: this.#display(engine, display(goal), late) });
        continue;
      }
      if (item.functor === "builtin" && item.args.length === 1) {
        const goal = item.args[0];
        if (goal?.kind !== "compound") throw new DecodeError("comparison carries an invalid goal");
        steps.push({ kind: "comparison", goal: this.#display(engine, display(goal), late) });
        continue;
      }
      if (item.functor !== "node" || item.args.length !== 3) {
        throw new DecodeError("proof tree contains an invalid node");
      }
      const lineTerm = item.args[0];
      const head = item.args[1];
      const children = item.args[2];
      if (lineTerm?.kind !== "compound" || lineTerm.functor !== "line" || lineTerm.args.length !== 1 || head?.kind !== "compound" || children === void 0) {
        throw new DecodeError("proof node has an invalid line, head, or children");
      }
      const provenance = sourceId(head);
      steps.push({
        kind: "clause",
        line: asSafeLine(lineTerm.args[0]),
        head: this.#display(engine, display(head), late),
        predicate: `${head.functor}/${head.args.length}`,
        ...provenance ?? {},
        children: this.#proofSteps(engine, children, late)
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
  #failClosed(engine, phase, tolerated) {
    const lines = (this.#options.drain?.() ?? []).filter((line) => tolerated?.test(line) !== true);
    if (lines.length === 0) return;
    if (engine === this.#engine) this.#poisoned = `engine discarded after ${phase} diagnostics`;
    throw new ConsultFailure(`${phase} emitted diagnostics: ${lines.join(" / ")}`);
  }
  /**
   * Ask the engine to render a term; never assemble display text in JS. A render that ends
   * past the request's deadline throws `LateRender`, so the request stops at that display.
   */
  #display(engine, encoded, late) {
    const raw = engine.prolog.query(`term_string(T,S,${DISPLAY_OPTIONS}).`, { T: encoded }).once();
    const result = decodeOnce(raw);
    if (result.kind !== "bindings") throw new PrologFailure("term_string/3 produced no binding");
    const text = result.bindings.S;
    if (text?.kind !== "string" && text?.kind !== "atom") {
      throw new DecodeError("term_string/3 did not return text");
    }
    if (late()) throw new LateRender();
    return text.value;
  }
};
var LateRender = class extends Error {
  name = "LateRender";
};
var ContractMismatch = class extends Error {
  name = "ContractMismatch";
};
var PrologFailure = class extends Error {
  name = "PrologFailure";
};
var ConsultFailure = class extends Error {
  name = "ConsultFailure";
};
var RuntimeAborted = class extends Error {
  name = "RuntimeAborted";
};
var GuardRefusal = class extends Error {
  name = "GuardRefusal";
  constructor(reason) {
    super(`read-only query refused: ${reason}`);
  }
};
var isReadonly = (request) => {
  if (!("readonly" in request)) return false;
  const flag = request.readonly;
  if (flag !== true) throw new GuardRefusal("the readonly flag must be true when present");
  return true;
};
var classify = (cause, kind) => {
  if (cause instanceof RuntimeAborted) return fail("aborted", cause);
  if (cause instanceof GuardRefusal) return fail("guard", cause);
  if (cause instanceof ContractMismatch) return fail("contract", cause);
  if (cause instanceof BudgetError) return fail("budget", cause);
  if (cause instanceof ConsultFailure) return fail("consult", cause);
  if (cause instanceof DecodeError) return fail("decode", cause);
  if (cause instanceof PrologFailure) return fail("prolog", cause);
  return fail(kind === "boot" ? "boot" : "prolog", cause);
};
var readContract = (engine) => {
  const schema = decodeOnce(engine.prolog.query(SCHEMA_GOAL).once());
  if (schema.kind !== "bindings") {
    throw new ContractMismatch("engine reports no single schema version");
  }
  const documents = decodeOnce(engine.prolog.query(DOCUMENTS_GOAL).once());
  if (documents.kind !== "bindings") throw new ContractMismatch("engine reports no documents");
  return {
    schemaVersion: requireInteger(schema.bindings.S, "schema version"),
    documents: requireInteger(documents.bindings.N, "document count")
  };
};
export {
  ConsultFailure,
  ContractMismatch,
  EngineSession,
  GuardRefusal,
  PrologFailure,
  RuntimeAborted
};
