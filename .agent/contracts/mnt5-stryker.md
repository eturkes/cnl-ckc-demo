# Default-operator mutation credit — the legacy export lane (mnt5 m12, ruled at n6)

`.agent/law/late.md` `Engineering` credits a test that already passes once the stack's mutation
tool, at its default operators, kills mutants in the files the test imports or calls, scope +
command + every survivor recorded, and each survivor ruled against the contract by someone other
than the test's author. This is that record for `tests/legacy-export-lane.test.ts` (m5u6), green at
base since it shipped; `pnpm mutate`'s hand-written mutants stay firing records.

- Tool: StrykerJS 10.0.0 with `@stryker-mutator/vitest-runner` 10.0.0, default mutators,
  `perTest` coverage (the runner's only mode).
- Scope: the production modules the suite imports — `tools/kb/exports.mjs`,
  `tools/kb/paths.mjs`, `tools/kb/produce.mjs`, each unchanged from `c511755` to the n6 run;
  n34 appended the read-only arithmetic block to `paths.mjs` `payloadSource` after it.
  `tests/clinical-test-support.ts` is test code.
- Command: `pnpm stryker` = `tools/mutation/stryker.config.mjs`, the suite run alone per mutant
  through `tools/mutation/vitest.config.mjs`, then `tools/mutation/survivors.mjs`.
- Result (n6): 299 mutants — 126 killed, 0 timed out, 54 survived, 49 fail the suite at collection,
  70 uncovered. The suite is credited with the 126 kills alone. Earlier runs: m12 `2c76c7b` 102
  killed (296 mutants); m16 112 (296); after the upstream sync, at `25f1c9c`, 112 killed, 65
  survived, 49 collection failures, 73 uncovered (299).

## Rulings (n6)

Every mutant the `25f1c9c` run left alive — 65 survived + 73 uncovered = 138 — carries a ruling
against the m5u6 contract (D1–D9) by `reviewer-18`, a `reviewer` teammate that wrote neither the
suite nor this record: 14 `specified`, 120 `open`, 4 `equivalent`. `open` = behaviour D1–D9 leave
unspecified, never a product-wide approval; `equivalent` = no input in the lane's domain can
observe the difference. Each `specified` mutant gained a case that kills it through observable
behaviour, and the n6 run shows it killed:

| mutant | ruling | killed by |
| --- | --- | --- |
| M001 `tools/kb/paths.mjs:14:41` StringLiteral | specified (D1) | `D1 the preflight reads the manifest kb:build wrote over the vendored bag` |
| M002 `tools/kb/paths.mjs:14:47` StringLiteral | specified (D1) | `D1 the preflight reads the manifest kb:build wrote over the vendored bag` |
| M003 `tools/kb/paths.mjs:15:50` StringLiteral | specified (D1) | `D1 the preflight reads the manifest kb:build wrote over the vendored bag` |
| M004 `tools/kb/paths.mjs:35:5` StringLiteral | specified (D7) | `D7 the shipped image was built from exactly the payload source, so the lane compiled nothing into it` |
| M005 `tools/kb/paths.mjs:36:5` StringLiteral | specified (D7) | `D7 the shipped image was built from exactly the payload source, so the lane compiled nothing into it` |
| M006 `tools/kb/paths.mjs:41:35` BlockStatement | specified (D1) | `D1 the preflight reads the manifest kb:build wrote over the vendored bag` |
| M007 `tools/kb/paths.mjs:42:7` BlockStatement | specified (D1) | `D1 the preflight reads the manifest kb:build wrote over the vendored bag` |
| M121 `tools/kb/exports.mjs:31:27` StringLiteral | specified (D6) | `D6 binding:check requires this file under the name LANE_SUITE carries` |
| M122 `tools/kb/exports.mjs:33:20` Regex | specified (D1) | `D1 a file outside a guideline query directory, or past its .pl, joins no export` |
| M123 `tools/kb/exports.mjs:33:20` Regex | specified (D1) | `D1 a file outside a guideline query directory, or past its .pl, joins no export` |
| M129 `tools/kb/exports.mjs:102:7` StringLiteral | specified (D9) | `D2 every offender is named apart, under the declared count` |
| M132 `tools/kb/exports.mjs:103:67` StringLiteral | specified (D2) | `D2 every offender is named apart, under the declared count` |
| M136 `tools/kb/exports.mjs:104:58` StringLiteral | specified (D2) | `D2 every offender is named apart, under the declared count` |
| M138 `tools/kb/exports.mjs:133:46` StringLiteral | specified (D3) | `D3 a projection of two variables keeps both columns` |

The ruling of each mutant still alive is the last column of the table below. Register, from the
same review: m5u6 D1 and D3 count 4 exports where `EXPORTED` declares 6 since the upstream sync
(the registry rows for `.agent/contracts/m5u6.md` D1 and D3 say so), and its heading `Why RED-under-dependency-removal is the
whole credit` predates the default-operator credit law, which `.claude/rules/kb-build.md`
`Legacy export lane` states: D5 is the firing record, these kills are the credit.

## Collection failures

Stryker reports 103 mutants `Survived`; 49 of them completed zero tests. The suite reads the bag
through `exportedQueries` at module scope, so a mutant that breaks that call throws at import and
no case runs, and the vitest runner reads that as a survivor. `tools/mutation/survivors.mjs`
replays each such mutant by hand: written into the working tree, the suite run alone, the file
restored and proven byte-equal. Each fails the suite at import: 45 throw the exporter's own
refusal, 4 a JavaScript error from a mutated call (`Cannot read properties of null` ×2, `Digest
method not supported`, `Unknown encoding`). A collection failure is no assertion catching the
mutant (`.claude/rules/firing.md`), so none is credited and none owes a ruling.

## Guards

At m12 the five guards that refuse a malformed exported query — `exports.mjs:67`, `:69`, `:72`,
`:74`, `:93` — each survived as `false`, because no suite planted the input they refuse. m16's
`D2 guards` case plants each one into a copy of the verified bag and requires its message; all
five `false` mutants and the five refusal-message mutants are killed.

## Every mutant left alive

In location order, as `pnpm stryker` prints it, each with its non-author ruling (row id of
`reviewer-18`'s table, then the ruling).

| mutant | mutator | replacement | verdict | ruling |
| --- | --- | --- | --- | --- |
| `tools/kb/paths.mjs:45:83` | StringLiteral | "\"\"" | Survived | M008 equivalent: encoding '' returns a Buffer, and JSON.parse converts that Buffer to the same default UTF-8 text before parsing. |
| `tools/kb/paths.mjs:47:11` | BlockStatement | "{}" | NoCoverage | M009 equivalent: an empty catch falls off the function and returns undefined, exactly like its explicit return. |
| `tools/kb/produce.mjs:23:22` | ArrowFunction | "() => undefined" | Survived | M010 open: the standalone verifyImage factory disappears; D4's lane uses loadImageDefault, not this verifier. |
| `tools/kb/produce.mjs:23:42` | StringLiteral | "\"\"" | NoCoverage | M011 open: standalone saved-image verifier module selection; nearest D4 does not specify this unused verifier. |
| `tools/kb/produce.mjs:56:13` | BlockStatement | "{}" | Survived | M012 open: caller wall-clock restoration; D7 specifies unchanged PVM bytes, not Date.now after a completed build. |
| `tools/kb/produce.mjs:79:15` | ArrowFunction | "() => undefined" | Survived | M013 open: printErr diagnostic capture; D5 requires the dependency-erasure oracle to fail, not every builder diagnostic to be fatal. |
| `tools/kb/produce.mjs:80:78` | BlockStatement | "{}" | Survived | M014 open: on_output diagnostic capture; nearest D5 specifies wrong-answer detection, not stderr handling. |
| `tools/kb/produce.mjs:81:11` | ConditionalExpression | "false" | Survived | M015 open: suppressing stderr capture; D3/D5 grade answer bytes, not build-time diagnostic policy. |
| `tools/kb/produce.mjs:81:11` | ConditionalExpression | "true" | Survived | M016 open: capturing stdout as diagnostics; D4's shipped-image baseline does not specify acceptance of arbitrary stdout-emitting payloads. |
| `tools/kb/produce.mjs:81:11` | EqualityOperator | "stream !== 'stderr'" | Survived | M017 open: reversed output-channel filter; nearest D5 leaves builder stdout/stderr classification unspecified. |
| `tools/kb/produce.mjs:81:22` | StringLiteral | "\"\"" | Survived | M018 open: matching an empty stream name suppresses normal stderr capture; no D-row specifies that channel policy. |
| `tools/kb/produce.mjs:81:32` | CallExpression | ";" | Survived | M019 open: removing diagnostics.push(text) changes build diagnostics, which D3/D5 do not grade. |
| `tools/kb/produce.mjs:101:33` | BlockStatement | "{}" | NoCoverage | M020 open: builder exception normalization; D5 uses a valid erasure and specifies no thrown-value or error-message contract. |
| `tools/kb/produce.mjs:102:7` | ConditionalExpression | "false" | NoCoverage | M021 open: standard Error objects become wrapped; D5 specifies a valid dependency erasure, not error identity or formatting. |
| `tools/kb/produce.mjs:102:7` | ConditionalExpression | "true" | NoCoverage | M022 open: non-Error causes escape unchanged; no D-row specifies normalization of thrown values. |
| `tools/kb/produce.mjs:104:5` | ConditionalExpression | "false" | NoCoverage | M023 open: object.message gives way to String(cause); D5 does not specify halt-message preservation. |
| `tools/kb/produce.mjs:104:5` | ConditionalExpression | "true" | NoCoverage | M024 open: unconditional cause.message access can mask null/undefined causes; D5 specifies no arbitrary-cause handling. |
| `tools/kb/produce.mjs:104:5` | ConditionalExpression | "true" | NoCoverage | M025 open: removing the object/null/property guards can throw while formatting a cause; nearest D5 specifies no formatting contract. |
| `tools/kb/produce.mjs:104:5` | ConditionalExpression | "true" | NoCoverage | M026 open: the in operator becomes reachable on primitives; D5 never requires arbitrary thrown primitives to be normalized. |
| `tools/kb/produce.mjs:104:5` | ConditionalExpression | "true" | NoCoverage | M027 open: primitive causes reach the in operator; D5 does not define this builder exception surface. |
| `tools/kb/produce.mjs:104:5` | EqualityOperator | "typeof cause !== 'object'" | NoCoverage | M028 open: reversed object test loses object messages and can throw on primitives; no D-row specifies either result. |
| `tools/kb/produce.mjs:104:5` | LogicalOperator | "typeof cause === 'object' && cause !== null && 'message' in " | NoCoverage | M029 open: OR defeats the message guard and admits non-string messages; D5 leaves thrown-cause normalization open. |
| `tools/kb/produce.mjs:104:5` | LogicalOperator | "typeof cause === 'object' && cause !== null \|\| 'message' in " | NoCoverage | M030 open: OR reaches the property test for nonobjects; nearest D5 does not specify behaviour after a thrown primitive. |
| `tools/kb/produce.mjs:104:5` | LogicalOperator | "typeof cause === 'object' \|\| cause !== null" | NoCoverage | M031 open: OR admits null and primitives before the in test; D5 specifies no arbitrary-cause conversion. |
| `tools/kb/produce.mjs:104:22` | StringLiteral | "\"\"" | NoCoverage | M032 open: an impossible typeof tag forces stringification; D5 does not promise that an ExitStatus.message is retained. |
| `tools/kb/produce.mjs:104:34` | ConditionalExpression | "true" | NoCoverage | M033 open: deleting the null guard can replace the original halt with a TypeError; D5 does not define null causes. |
| `tools/kb/produce.mjs:104:34` | EqualityOperator | "cause === null" | NoCoverage | M034 open: reversed null guard rejects useful object messages and dereferences null; no D-row specifies this error path. |
| `tools/kb/produce.mjs:104:52` | StringLiteral | "\"\"" | NoCoverage | M035 open: empty property key suppresses ordinary object messages; D5 does not specify message extraction. |
| `tools/kb/produce.mjs:104:74` | ConditionalExpression | "true" | NoCoverage | M036 open: non-string message properties are accepted; nearest D5 has no arbitrary object-message contract. |
| `tools/kb/produce.mjs:104:74` | EqualityOperator | "typeof cause.message !== 'string'" | NoCoverage | M037 open: the message-type check is reversed; D5 specifies wrong-answer detection, not halt-message types. |
| `tools/kb/produce.mjs:104:99` | StringLiteral | "\"\"" | NoCoverage | M038 open: impossible message typeof tag disables object-message preservation; no D-row specifies that preservation. |
| `tools/kb/produce.mjs:107:20` | StringLiteral | "``" | NoCoverage | M039 open: the builder halt message becomes empty; D2's named-id requirement applies to exported-set refusal, not builder errors. |
| `tools/kb/produce.mjs:113:20` | Regex | "/Warning:.*(?:qsave\\.pl:\\d+:\|library\\(shlib\\))/u" | Survived | M040 open: unanchored warning matching can suppress an ERROR containing Warning text; D5 does not specify save-diagnostic rejection. |
| `tools/kb/produce.mjs:117:52` | ArrowFunction | "() => undefined" | Survived | M041 open: filtering everything hides genuine save errors; nearest D5 specifies dependency-loss detection, not save-diagnostic validation. |
| `tools/kb/produce.mjs:117:62` | ConditionalExpression | "false" | Survived | M042 open: false filter discards all save errors; D3/D5 require answer comparison, not a general build diagnostic oracle. |
| `tools/kb/produce.mjs:117:62` | MethodExpression | "line" | Survived | M043 open: whitespace-only diagnostics become fatal; D4's shipped baseline does not specify whitespace normalization for arbitrary diagnostics. |
| `tools/kb/produce.mjs:124:3` | CallExpression | ";" | Survived | M044 equivalent: writeSource runs under the pinned clock; fresh MEMFS creation/write already sets the source timestamps to the same zero values. |
| `tools/kb/produce.mjs:142:39` | StringLiteral | "\"\"" | Survived | M045 open: the reported Prolog version loses its query; D3/D5 grade live answers, not build metadata's runtime-version field. |
| `tools/kb/produce.mjs:143:7` | ConditionalExpression | "false" | Survived | M047 open: distinct-value count guard disappears; D5 does not define mixed-schema/coercion handling. |
| `tools/kb/produce.mjs:143:7` | ConditionalExpression | "false" | Survived | M046 open: mixed-schema rejection disappears; D5 removes an answer dependency, not a schema declaration, and specifies no schema validator. |
| `tools/kb/produce.mjs:143:7` | LogicalOperator | "Number(schema['D']) !== 1 && Number(schema['Hi']) !== Number" | Survived | M048 open: both schema discrepancies become necessary to refuse; no D-row defines this metadata consistency policy. |
| `tools/kb/produce.mjs:143:36` | ConditionalExpression | "false" | Survived | M049 open: min/max cross-check is removed; D5 specifies no readContract validation, and the check is redundant for ordinary singleton numeric schemas. |
| `tools/kb/produce.mjs:143:83` | BlockStatement | "{}" | NoCoverage | M050 open: schema inconsistency no longer throws; D5's valid payload-dependency erasure does not specify mixed-schema rejection. |
| `tools/kb/produce.mjs:144:21` | StringLiteral | "``" | NoCoverage | M051 open: schema-refusal wording becomes empty; D2 names query ids, not schema counts or builder errors. |
| `tools/kb/produce.mjs:144:55` | StringLiteral | "\"\"" | NoCoverage | M052 open: schema-refusal count reads the wrong key; D2's named-id requirement does not cover builder schema diagnostics. |
| `tools/kb/produce.mjs:149:13` | StringLiteral | "``" | Survived | M053 open: contract.prolog becomes empty; D3/D5 specify answer bytes, not runtime-version metadata. |
| `tools/kb/produce.mjs:149:31` | StringLiteral | "\"\"" | Survived | M054 open: reported Prolog major version is wrong; no D-row specifies that metadata field. |
| `tools/kb/produce.mjs:149:56` | StringLiteral | "\"\"" | Survived | M055 open: reported Prolog minor version is wrong; nearest D7 constrains PVM bytes, not returned metadata. |
| `tools/kb/produce.mjs:149:81` | StringLiteral | "\"\"" | Survived | M056 open: reported Prolog patch version is wrong; D3/D5 leave runtime-version metadata unspecified. |
| `tools/kb/produce.mjs:157:43` | BlockStatement | "{}" | Survived | M057 open: all diagnostic rejection is removed; D5 requires an oracle mismatch after dependency erasure, not diagnostic refusal. |
| `tools/kb/produce.mjs:158:7` | ConditionalExpression | "false" | Survived | M058 open: diagnostic rejection is disabled; nearest D5 specifies answer-path dependency detection, not stderr policy. |
| `tools/kb/produce.mjs:158:31` | BlockStatement | "{}" | NoCoverage | M059 open: nonempty diagnostics no longer cause a throw; D3/D5 do not grade this general builder guard. |
| `tools/kb/produce.mjs:159:21` | StringLiteral | "``" | NoCoverage | M060 open: diagnostic refusal loses its wording; D2 names export ids, not builder diagnostic text. |
| `tools/kb/produce.mjs:159:107` | StringLiteral | "\"\"" | NoCoverage | M061 open: diagnostic lines concatenate without separators; D2 names export ids and does not define builder diagnostic layout. |
| `tools/kb/produce.mjs:167:43` | BlockStatement | "{}" | Survived | M062 open: loaded-schema/document validation disappears; D5 erases an entity dependency and does not specify metadata validation. |
| `tools/kb/produce.mjs:168:7` | ConditionalExpression | "false" | Survived | M063 open: invalid schemaVersion is accepted; no D-row specifies the builder's positive-integer schema constraint. |
| `tools/kb/produce.mjs:168:7` | LogicalOperator | "!Number.isInteger(contract.schemaVersion) && contract.schema" | Survived | M064 open: schema rejection requires both noninteger and below-one; D5 does not define this schema-domain check. |
| `tools/kb/produce.mjs:168:52` | ConditionalExpression | "false" | Survived | M065 open: zero/negative integer schema versions pass; nearest D5 does not vary schema versions. |
| `tools/kb/produce.mjs:168:80` | BlockStatement | "{}" | NoCoverage | M066 open: the invalid-schema throw disappears; D5's dependency-erasure observable is an export mismatch, not metadata refusal. |
| `tools/kb/produce.mjs:169:21` | StringLiteral | "``" | NoCoverage | M067 open: invalid-schema error text becomes empty; D2's named offender is an exported query id, not a schema diagnostic. |
| `tools/kb/produce.mjs:171:7` | ConditionalExpression | "false" | Survived | M068 open: nonpositive/noninteger document metadata passes requireLoaded; D5 does not specify document-count validation. |
| `tools/kb/produce.mjs:171:7` | LogicalOperator | "!Number.isInteger(contract.documents) && contract.documents " | Survived | M069 open: document rejection requires both conditions; D5 does not define acceptance of zero, fractional or malformed document counts. |
| `tools/kb/produce.mjs:171:48` | ConditionalExpression | "false" | Survived | M070 open: the positive-document floor disappears; nearest D5 never supplies an empty corpus. |
| `tools/kb/produce.mjs:171:48` | EqualityOperator | "contract.documents <= 1" | Survived | M071 open: a sound one-document build is rejected; D4 specifies the shipped image at base, not every corpus size. |
| `tools/kb/produce.mjs:171:72` | BlockStatement | "{}" | NoCoverage | M072 open: invalid document metadata no longer throws; nearest D5 preserves document declarations and checks exported solutions. |
| `tools/kb/produce.mjs:172:21` | StringLiteral | "``" | NoCoverage | M073 open: document-count refusal loses its text; D2 does not prescribe builder error messages. |
| `tools/kb/produce.mjs:188:58` | BlockStatement | "{}" | Survived | M074 open: source-marker/document-count agreement is unchecked; D5 only requires the selected exported answer to lose its erased dependency. |
| `tools/kb/produce.mjs:189:34` | Regex | "/% file:/gmu" | Survived | M075 open: inline marker text counts as a document; D5 specifies no marker grammar or whole-corpus build-count guard. |
| `tools/kb/produce.mjs:189:52` | ArrayDeclaration | "[\"Stryker was here\"]" | NoCoverage | M076 open: marker-free source gets expected count one; D5's marked payload does not define marker-free-source validation. |
| `tools/kb/produce.mjs:190:7` | ConditionalExpression | "false" | Survived | M077 open: marker/document disagreement is accepted; nearest D5 tests exported dependency loss, not all corpus-document completeness. |
| `tools/kb/produce.mjs:190:40` | BlockStatement | "{}" | NoCoverage | M078 open: the whole-corpus-count throw disappears; D5 supplies no count mismatch and requires no such guard. |
| `tools/kb/produce.mjs:191:21` | StringLiteral | "``" | NoCoverage | M079 open: count-mismatch diagnostic becomes empty; D2 names query-set offenders, not payload-file counts. |
| `tools/kb/produce.mjs:207:25` | StringLiteral | "\"\"" | Survived | M080 open: diagnostic refusal loses the image-build phase label; no D-row specifies builder phase wording. |
| `tools/kb/produce.mjs:209:29` | StringLiteral | "\"\"" | Survived | M081 open: loaded-contract refusal loses the image-build phase label; D2's named-query obligation does not cover this text. |
| `tools/kb/produce.mjs:210:44` | StringLiteral | "\"\"" | Survived | M082 open: whole-corpus-count refusal loses its phase label; no D-row specifies that label. |
| `tools/kb/produce.mjs:212:42` | StringLiteral | "\"\"" | Survived | M083 open: save-diagnostic refusal loses its phase label; D2 specifies query ids, not image-save wording. |
| `tools/kb/produce.mjs:214:19` | BlockStatement | "{}" | NoCoverage | M084 open: a failing build resolves undefined instead of rejecting; D5 specifies a valid erasure that builds, not builder exception propagation. |
| `tools/kb/produce.mjs:215:17` | StringLiteral | "\"\"" | NoCoverage | M085 open: non-Error build failures lose their phase label; no D-row fixes this message format. |
| `tools/kb/produce.mjs:226:25` | ArrowFunction | "() => undefined" | Survived | M086 open: QLF compilation disappears; D3/D4 use the saved PVM and D7 constrains PVM bytes, not fallback generation. |
| `tools/kb/produce.mjs:227:31` | BlockStatement | "{}" | NoCoverage | M087 open: the pinned QLF build phase returns no artifact; no D-row specifies the QLF fallback. |
| `tools/kb/produce.mjs:228:7` | BlockStatement | "{}" | NoCoverage | M088 open: QLF build's try body disappears; D3/D5 execute PVMs, not QLF artifacts. |
| `tools/kb/produce.mjs:229:52` | ArrayDeclaration | "[]" | NoCoverage | M089 open: QLF boot loses quiet mode; no D-row defines fallback boot flags or startup output. |
| `tools/kb/produce.mjs:229:53` | StringLiteral | "\"\"" | NoCoverage | M090 open: QLF boot receives an empty argument; no D-row specifies this fallback's CLI configuration. |
| `tools/kb/produce.mjs:229:60` | ArrayDeclaration | "[\"Stryker was here\"]" | NoCoverage | M091 open: QLF preRun contains a noncallback; D1–D9 contain no QLF-build contract. |
| `tools/kb/produce.mjs:230:5` | CallExpression | ";" | NoCoverage | M092 open: QLF startup diagnostics are retained into compile grading; no D-row fixes fallback diagnostic phase boundaries. |
| `tools/kb/produce.mjs:231:5` | CallExpression | ";" | NoCoverage | M093 open: QLF compilation receives no source file; D3/D4's PVM lane and D7's PVM bytes do not specify the fallback. |
| `tools/kb/produce.mjs:232:25` | StringLiteral | "``" | NoCoverage | M094 open: qcompile is replaced by an empty query; no D-row requires a QLF output. |
| `tools/kb/produce.mjs:233:25` | StringLiteral | "\"\"" | NoCoverage | M095 open: QLF build diagnostic label becomes empty; D2's query-id requirement does not reach fallback errors. |
| `tools/kb/produce.mjs:234:31` | StringLiteral | "\"\"" | NoCoverage | M096 open: QLF output is read from an empty path; D7 specifies PVM byte invariance, not QLF generation. |
| `tools/kb/produce.mjs:235:19` | BlockStatement | "{}" | NoCoverage | M097 open: QLF build errors resolve undefined instead of rejecting; no D-row specifies fallback error propagation. |
| `tools/kb/produce.mjs:236:17` | StringLiteral | "\"\"" | NoCoverage | M098 open: QLF halt messages lose the phase name; D2's naming obligation is for query-set offenders only. |
| `tools/kb/produce.mjs:247:45` | BlockStatement | "{}" | NoCoverage | M099 open: standalone image verification returns nothing; D4's lane loads through loadImageDefault and does not specify verifyImage. |
| `tools/kb/produce.mjs:248:56` | ArrayDeclaration | "[]" | NoCoverage | M100 open: standalone verifier loses saved-state boot arguments; nearest D4 uses a different loader and does not cover this API. |
| `tools/kb/produce.mjs:248:57` | StringLiteral | "\"\"" | NoCoverage | M101 open: standalone image verification gets an empty quiet-mode argument; D4 does not specify this verifier's flags. |
| `tools/kb/produce.mjs:248:63` | StringLiteral | "\"\"" | NoCoverage | M102 open: standalone verifier loses its saved-state option; nearest D4 uses loadImageDefault rather than verifyImage. |
| `tools/kb/produce.mjs:248:69` | StringLiteral | "\"\"" | NoCoverage | M103 open: standalone verifier selects an empty image filename; D4's independent loader does not consume this filename. |
| `tools/kb/produce.mjs:248:83` | ArrayDeclaration | "[]" | NoCoverage | M104 open: verifyImage loses the hook that provides its saved image; D4 specifies the lane's separate loadImageDefault path. |
| `tools/kb/produce.mjs:249:5` | ArrowFunction | "() => undefined" | NoCoverage | M105 open: verifyImage's hook no longer writes the PVM; nearest D4 leaves this standalone wrapper unspecified. |
| `tools/kb/produce.mjs:249:37` | StringLiteral | "\"\"" | NoCoverage | M106 open: verifyImage writes the saved state to an empty path; no D-row defines this wrapper's filesystem protocol. |
| `tools/kb/produce.mjs:251:23` | StringLiteral | "\"\"" | NoCoverage | M107 open: standalone image-load diagnostic label becomes empty; D2 names export ids, not image-load failures. |
| `tools/kb/produce.mjs:253:27` | StringLiteral | "\"\"" | NoCoverage | M108 open: standalone image metadata errors lose their phase label; no D-row specifies it. |
| `tools/kb/produce.mjs:263:41` | BlockStatement | "{}" | NoCoverage | M109 open: QLF verification disappears; D3/D4 execute the PVM and D7 compares PVM bytes alone. |
| `tools/kb/produce.mjs:264:50` | ArrayDeclaration | "[]" | NoCoverage | M110 open: QLF verification loses quiet mode; D4's PVM baseline says nothing about fallback boot output. |
| `tools/kb/produce.mjs:264:51` | StringLiteral | "\"\"" | NoCoverage | M111 open: QLF verifier gets an empty boot argument; no D-row specifies fallback startup flags. |
| `tools/kb/produce.mjs:264:58` | ArrayDeclaration | "[]" | NoCoverage | M112 open: QLF verifier loses its input-file hook; D1–D9 specify no QLF verification. |
| `tools/kb/produce.mjs:265:5` | ArrowFunction | "() => undefined" | NoCoverage | M113 open: QLF verifier no longer writes its input; nearest D4's lane never uses the fallback. |
| `tools/kb/produce.mjs:265:37` | StringLiteral | "\"\"" | NoCoverage | M114 open: QLF input is written under an empty name; no D-row defines fallback filenames or loading. |
| `tools/kb/produce.mjs:267:3` | CallExpression | ";" | NoCoverage | M115 open: QLF startup diagnostics leak into load grading; D4 does not specify fallback diagnostic-drain boundaries. |
| `tools/kb/produce.mjs:268:23` | StringLiteral | "\"\"" | NoCoverage | M116 open: QLF verifier does not consult its input; D3/D4's live answers come from the PVM, not this fallback path. |
| `tools/kb/produce.mjs:269:23` | StringLiteral | "\"\"" | NoCoverage | M117 open: QLF load diagnostic label becomes empty; D2's exported-id naming does not reach fallback messages. |
| `tools/kb/produce.mjs:271:27` | StringLiteral | "\"\"" | NoCoverage | M118 open: QLF metadata errors lose their phase label; D1–D9 specify no fallback error format. |
| `tools/kb/produce.mjs:275:33` | ArrowFunction | "() => undefined" | Survived | M119 open: package-version reporting returns undefined; D3/D5 specify answers and D7 specifies PVM bytes, not this metadata API. |
| `tools/kb/produce.mjs:276:51` | StringLiteral | "\"\"" | NoCoverage | M120 open: package-version lookup loads an empty module specifier; no D-row specifies that metadata lookup. |
| `tools/kb/exports.mjs:21:39` | ArrayDeclaration | "[]" | collection failure: legacy export lane: bag exports differ from the declared set of 0; unexpected [category-a-recommenda | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:22:3` | StringLiteral | "\"\"" | collection failure: legacy export lane: bag exports differ from the declared set of 6; unexpected [category-a-recommenda | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:23:3` | StringLiteral | "\"\"" | collection failure: legacy export lane: bag exports differ from the declared set of 6; unexpected [dosage-reduction-cont | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:24:3` | StringLiteral | "\"\"" | collection failure: legacy export lane: bag exports differ from the declared set of 6; unexpected [evidence-type-1-recom | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:25:3` | StringLiteral | "\"\"" | collection failure: legacy export lane: bag exports differ from the declared set of 6; unexpected [long-term-therapy-ons | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:26:3` | StringLiteral | "\"\"" | collection failure: legacy export lane: bag exports differ from the declared set of 6; unexpected [recommendation-exists | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:27:3` | StringLiteral | "\"\"" | collection failure: legacy export lane: bag exports differ from the declared set of 6; unexpected [tablet-use-spacing]; | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:33:20` | Regex | "/^data\\/guidelines\\/[/]+\\/queries\\/pl\\/([^/]+)\\.pl$/u" | collection failure: legacy export lane: bag exports differ from the declared set of 6; missing [category-a-recommendatio | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:33:20` | Regex | "/^data\\/guidelines\\/[^/]\\/queries\\/pl\\/([^/]+)\\.pl$/u" | collection failure: legacy export lane: bag exports differ from the declared set of 6; missing [category-a-recommendatio | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:33:20` | Regex | "/^data\\/guidelines\\/[^/]+\\/queries\\/pl\\/([/]+)\\.pl$/u" | collection failure: legacy export lane: bag exports differ from the declared set of 6; missing [category-a-recommendatio | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:33:20` | Regex | "/^data\\/guidelines\\/[^/]+\\/queries\\/pl\\/([^/])\\.pl$/u" | collection failure: legacy export lane: bag exports differ from the declared set of 6; missing [category-a-recommendatio | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:39:20` | Regex | "/'\\$guideline_query_projection'\\(goal\\((.*)\\),answers\\((\\[.*" | Survived | M124 open: dropping the projection start anchor can accept a nested projection inside a malformed outer candidate; D3 specifies valid exported goals, not malformed-input refusal. |
| `tools/kb/exports.mjs:39:20` | Regex | "/^'\\$guideline_query_projection'\\(goal\\((.)\\),answers\\((\\[.*" | collection failure: legacy export lane: category-a-recommendations projection has an unsupported shape | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:39:20` | Regex | "/^'\\$guideline_query_projection'\\(goal\\((.*)\\),answers\\((\\[." | Survived | M125 open: trailing garbage after a projection becomes tolerated; D3 does not specify rejection of malformed compiler output. |
| `tools/kb/exports.mjs:39:20` | Regex | "/^'\\$guideline_query_projection'\\(goal\\((.*)\\),answers\\((\\[." | collection failure: legacy export lane: category-a-recommendations projection has an unsupported shape | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:40:19` | Regex | "/\\banswer\\(([^A-Z_][A-Za-z0-9_]*)/gu" | collection failure: legacy export lane: category-a-recommendations projects nothing it reports | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:40:19` | Regex | "/\\banswer\\(([A-Z_][A-Za-z0-9_])/gu" | collection failure: legacy export lane: category-a-recommendations projects nothing it reports | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:42:18` | Regex | "/\\bLane[^A-Za-z0-9_]*/u" | Survived | M126 equivalent: both regexes test exactly whether a word-boundary Lane occurs; either starred suffix may match zero characters, and only the boolean is consumed. |
| `tools/kb/exports.mjs:42:18` | Regex | "/\\bLane[A-Za-z0-9_]/u" | Survived | M127 open: bare Lane ceases to be rejected, while LaneRaw/LaneSorted/LaneResult/LaneText still match; D3 does not specify the extra prefix reservation. |
| `tools/kb/exports.mjs:66:15` | StringLiteral | "\"\"" | collection failure: Unknown encoding: | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:67:12` | StringLiteral | "\"\"" | collection failure: legacy export lane: category-a-recommendations carries no goal projection | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:68:11` | ArrowFunction | "() => undefined" | collection failure: legacy export lane: category-a-recommendations carries no goal projection | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:68:26` | MethodExpression | "candidate.endsWith(\"'$guideline_query_projection'(\")" | collection failure: legacy export lane: category-a-recommendations carries no goal projection | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:68:47` | StringLiteral | "\"\"" | collection failure: legacy export lane: category-a-recommendations projection has an unsupported shape | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:69:7` | ConditionalExpression | "true" | collection failure: legacy export lane: category-a-recommendations carries no goal projection | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:69:7` | EqualityOperator | "line !== undefined" | collection failure: legacy export lane: category-a-recommendations carries no goal projection | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:71:7` | ConditionalExpression | "true" | collection failure: legacy export lane: category-a-recommendations projection has an unsupported shape | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:71:7` | EqualityOperator | "match !== null" | collection failure: legacy export lane: category-a-recommendations projection has an unsupported shape | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:74:7` | ConditionalExpression | "true" | collection failure: legacy export lane: category-a-recommendations names a variable the lane reserves | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:75:21` | ArrayDeclaration | "[]" | collection failure: legacy export lane: category-a-recommendations projects nothing it reports | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:76:7` | ConditionalExpression | "true" | collection failure: legacy export lane: category-a-recommendations projects nothing it reports | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:76:7` | ConditionalExpression | "true" | collection failure: legacy export lane: recommendation-exists projects nothing it reports | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:76:7` | EqualityOperator | "answers === '[]'" | collection failure: legacy export lane: recommendation-exists projects nothing it reports | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:76:7` | LogicalOperator | "answers !== '[]' \|\| projected.length === 0" | collection failure: legacy export lane: category-a-recommendations projects nothing it reports | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:76:19` | StringLiteral | "\"\"" | collection failure: legacy export lane: recommendation-exists projects nothing it reports | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:76:27` | ConditionalExpression | "true" | collection failure: legacy export lane: category-a-recommendations projects nothing it reports | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:76:27` | EqualityOperator | "projected.length !== 0" | collection failure: legacy export lane: category-a-recommendations projects nothing it reports | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:77:41` | StringLiteral | "\"\"" | collection failure: Digest method not supported | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:91:36` | BlockStatement | "{}" | collection failure: legacy export lane: bag exports differ from the declared set of 6; missing [category-a-recommendatio | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:93:9` | ConditionalExpression | "false" | collection failure: Cannot read properties of null (reading '1') | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:93:9` | ConditionalExpression | "true" | collection failure: legacy export lane: bag exports differ from the declared set of 6; missing [category-a-recommendatio | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:93:9` | EqualityOperator | "match !== null" | collection failure: Cannot read properties of null (reading '1') | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:95:9` | ConditionalExpression | "true" | collection failure: legacy export lane: category-a-recommendations is exported by two guidelines | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:96:5` | CallExpression | ";" | collection failure: legacy export lane: bag exports differ from the declared set of 6; missing [category-a-recommendatio | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:98:22` | MethodExpression | "[...found.keys()]" | collection failure: legacy export lane: bag exports differ from the declared set of 6; unexpected [category-a-recommenda | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:98:22` | MethodExpression | "[...found.keys()].filter(id => !EXPORTED.includes(id))" | Survived | M128 open: unexpected ids follow insertion order rather than sort order; D2 requires every offender named, not a diagnostic ordering. |
| `tools/kb/exports.mjs:98:55` | BooleanLiteral | "EXPORTED.includes(id)" | collection failure: legacy export lane: bag exports differ from the declared set of 6; unexpected [category-a-recommenda | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:99:19` | MethodExpression | "EXPORTED" | collection failure: legacy export lane: bag exports differ from the declared set of 6; missing [category-a-recommendatio | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:99:43` | BooleanLiteral | "found.has(id)" | collection failure: legacy export lane: bag exports differ from the declared set of 6; missing [category-a-recommendatio | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:100:7` | ConditionalExpression | "true" | collection failure: legacy export lane: bag exports differ from the declared set of 6 | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:100:7` | EqualityOperator | "unexpected.length <= 0" | collection failure: legacy export lane: bag exports differ from the declared set of 6 | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:100:7` | EqualityOperator | "unexpected.length >= 0" | collection failure: legacy export lane: bag exports differ from the declared set of 6 | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:100:32` | EqualityOperator | "missing.length <= 0" | collection failure: legacy export lane: bag exports differ from the declared set of 6 | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:100:32` | EqualityOperator | "missing.length >= 0" | collection failure: legacy export lane: bag exports differ from the declared set of 6 | n/a — a collection failure earns no credit and owes no ruling |
| `tools/kb/exports.mjs:103:10` | ConditionalExpression | "true" | Survived | M130 open: missing-only refusals gain unexpected []; D2 requires naming the actual offenders, not omitting empty categories. |
| `tools/kb/exports.mjs:103:10` | EqualityOperator | "unexpected.length >= 0" | Survived | M131 open: always-true nonnegative length check adds unexpected [] on missing-only refusals; D2 does not prescribe empty-category formatting. |
| `tools/kb/exports.mjs:103:78` | StringLiteral | "\"Stryker was here!\"" | Survived | M133 open: unrelated text is added when no extra id exists; D2 requires refusal and offender names, not exact ancillary prose. |
| `tools/kb/exports.mjs:104:10` | ConditionalExpression | "true" | Survived | M134 open: extra-only refusals gain missing []; D2 does not require omitting an empty missing category. |
| `tools/kb/exports.mjs:104:10` | EqualityOperator | "missing.length >= 0" | Survived | M135 open: nonnegative missing length always appends a category; D2 specifies named offenders, not empty-category layout. |
| `tools/kb/exports.mjs:104:69` | StringLiteral | "\"Stryker was here!\"" | Survived | M137 open: unrelated suffix appears on extra-only refusals; D2 does not freeze prose beyond refusal and offender identity. |

## sync-refresh — `tests/gate-ledger.test.ts` over `tools/gate-ledger.mjs`

The step ledger's suite is green at base by the firing law (`tools/gate-ledger.mjs` did not exist
before it, so its base run is a collection failure), so its credit is the kills below. Scope =
`tools/gate-ledger.mjs`, the module the suite imports; `tools/gate-classify.mjs` is a logic-free
entry L4 spawns. Command: `STRYKER_SUITE=tests/gate-ledger.test.ts STRYKER_MUTATE=tools/gate-ledger.mjs
pnpm stryker`, run alone. Result: 190 mutants — 176 killed, 13 survived, 0 uncovered, 1 fails the
suite at collection (never credited): `tools/gate-ledger.mjs:24:37` `LogicalOperator`
`process.env.GATE_LEDGER && '.gate-ledger.tsv'`, `resolve` refusing an undefined path at import.
Every survivor ruled by `reviewer-32`, never the suite's author; none is specified behavior left
untested.

| mutant | mutator | replacement | verdict | ruling |
| --- | --- | --- | --- | --- |
| `tools/gate-ledger.mjs:57:78` | StringLiteral | "\"Stryker was here!\"" | Survived | S01 open — the placeholder for an absent field of a damaged row is unspecified; row count, surviving fields and pending refusal remain intact. |
| `tools/gate-ledger.mjs:95:9` | ConditionalExpression | "true" | Survived | S02 equivalent — readFileSync throws Error objects; dropping its type/code-presence guards still returns empty only for ENOENT and rethrows every other error. |
| `tools/gate-ledger.mjs:95:9` | LogicalOperator | "cause instanceof Error \|\| 'code' in cause" | Survived | S03 equivalent — with filesystem Error objects, the OR guard is always true, but ENOENT remains the only swallowed code; all other errors still throw. |
| `tools/gate-ledger.mjs:121:38` | MethodExpression | "[row.note, note]" | Survived | S04 open — retaining empty note fragments adds a separator, but preserves both supplied notes; formatting of an omitted note is not in the ledger contract. |
| `tools/gate-ledger.mjs:121:72` | ConditionalExpression | "true" | Survived | S05 open — an always-true note filter has S04's empty-fragment punctuation effect without losing note content. |
| `tools/gate-ledger.mjs:141:32` | StringLiteral | "\"\"" | Survived | S07 open — concatenating several refusal strings removes their delimiter but still names every pending row and its fix; delimiter bytes are unspecified. |
| `tools/gate-ledger.mjs:159:14` | ArrayDeclaration | "[]" | Survived | S08 open — default child stdio changes diagnostic/input plumbing, not Git argv, cwd, isolated index or returned tree; that plumbing is outside the ledger contract. |
| `tools/gate-ledger.mjs:159:33` | StringLiteral | "\"\"" | Survived | S09 open — defaulting child stderr instead of ignoring it can expose a Git diagnostic; the tree/index contract specifies no stderr policy. |
| `tools/gate-ledger.mjs:167:16` | ArrayDeclaration | "[]" | Survived | S11 open — default stdio for rev-parse preserves its captured index path; only uncontracted input/error plumbing changes. |
| `tools/gate-ledger.mjs:167:35` | StringLiteral | "\"\"" | Survived | S12 open — a default stderr entry may surface rev-parse diagnostics, but leaves the index path, returned tree and real index unchanged. |
| `tools/gate-ledger.mjs:176:13` | BlockStatement | "{}" | Survived | S15 open — this leaves the temporary directory behind but still returns the correct tree without touching the real index; temporary-directory lifetime is outside the fixed ledger contract. |
| `tools/gate-ledger.mjs:177:43` | BooleanLiteral | "false" | Survived | S16 equivalent — force changes only missing-path handling; this function creates the cleanup directory and never removes it before finally, so it exists on every ordinary exit. |
| `tools/gate-ledger.mjs:188:17` | StringLiteral | "\"Stryker was here!\"" | Survived | S19 equivalent — both absent-kind defaults are invalid classes, so both return the identical usage/status before any ledger access; supplied arguments bypass the default. |

## g2 — `tests/network-projection.test.ts` + `tests/network-fields.test.ts` over `tools/kb/network.mjs`

N1–N8 and N10–N12 are green at the producer they were written against (N9 seen red,
`.agent/contracts/g2.md` `## Red witnesses`); F1–F24 were written from this run's `specified`
survivors. Their credit is the kills below. Scope = `tools/kb/network.mjs`, the producer both
suites call: `tools/kb/frames.mjs` is g1's, graded by its own suite, and `tools/kb/network-tables.mjs`
is ruled data N12 grades as a total. Command: `STRYKER_SUITE=tests/network-projection.test.ts
STRYKER_MUTATE=tools/kb/network.mjs pnpm stryker`, run alone. Result: 1,277 mutants — 608 killed,
100 timed out, 282 survived with tests run, 230 survived with none run, 57 uncovered.

- **Zero-test survivors.** The suite derives the asset in `beforeAll`, so a mutant that makes the
  producer throw fails every case before any runs, and the runner reads that as `Survived`. Each
  of the 230 was replayed by hand (mutant written into the tree, the suite run alone, the file
  restored and proven byte-equal): each fails the suite with the producer's own error. The suite
  imports cleanly in every replay, so none is a collection failure, and a producer that throws
  on the real bag is observable behaviour: all 230 are credited.
- **Replay.** Every alive mutant ruled `specified`, every `Timeout`, and every row a classifier
  left `UNSURE` was replayed the same way under a 60 s wall (`--pool=threads --maxWorkers=1`,
  SIGKILL at the wall): `N` = the projection suite alone (the 100 `Timeout` rows: 31 killed, 14
  hang, 55 survived — 86 of the 100 were load, 14 real hangs), `N+F` = both suites (F1–F18 first;
  the 32 still alive then again with F1–F24). A kill needs a failure other than a timeout; a
  `hang` reaches the wall and stays uncredited.
- **Rulings.** Every alive mutant carries a ruling by a non-author of both suites:
  `classifier-4`/`-5`/`-6` (439 rows); `consultant-11` the 18 they left `UNSURE`; `classifier-7`
  re-ruled S200 and S433, which F1–F24 could not kill, `equivalent`. One `equivalent` ruling fell
  to a kill, S265 (F1 on `rec02-imp14` S5): a kill outranks a ruling. S147's one `N+F` kill, a
  vitest `STACK_TRACE_ERROR`, did not repeat (each suite alone and both twice: survived), so it
  stays alive under its ruling; every other kill without an assertion failure — the producer's own
  `TypeError`s and `NetworkError` refusals — was replayed again and held (19 of 19).
- **Final, over the 439 alive:** 208 killed (31 by N alone, 177 killed by F1–F24 alone), 15 hang
  (12 ruled `hang`; S050, S051 and S052 ruled `specified`, whose cycle cases never finish under
  the mutant), 216 alive: 126 `equivalent`, 86 `open`, 4 `specified` — S170–S173, which project
  an inherited range quantity the pristine producer refused by name; review row GI-1 ruled them a
  missing test, which g2r wrote (`## g2r`). Credit: 1,046 of 1,277.

| mutant | mutator | replacement | Stryker | replay | ruling |
| --- | --- | --- | --- | --- | --- |
| `tools/kb/network.mjs:38:75` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: give: expected [] to deeply equal [ 'opioid-therapy' ]) | S001 specified: N5 S2 — a clinician condition gives opioid-therapy to a patient; removing give loses that treatment-in-course source from occurrences.sources. (classifier-4) |
| `tools/kb/network.mjs:38:83` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: receive: expected [] to deeply equal [ 'opioid-therapy) | S002 specified: N5 S2 — a clinician condition receives opioid-therapy; removing receive loses that treatment-in-course source from occurrences.sources. (classifier-4) |
| `tools/kb/network.mjs:41:36` | MethodExpression | "atom.endsWith(\"'\")" | Survived | not replayed | S003 equivalent: balanced Prolog atoms either have both enclosing quotes or neither; startsWith and endsWith select the same decoding branch. (classifier-4) |
| `tools/kb/network.mjs:41:94` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: expected [ 'naloxone', 'patients-pain', …(1) ] to incl) | S004 specified: Terms Concept — an entity atom 'patient''s-pain' loses its apostrophe instead of decoding it; concepts.id and occurrence roles no longer keep the KB noun. (classifier-4) |
| `tools/kb/network.mjs:65:71` | BooleanLiteral | "true" | Survived | not replayed | S005 equivalent: only body events consult negated in startsOf and census; head negated is never consumed by projection. (classifier-4) |
| `tools/kb/network.mjs:75:22` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S006 equivalent: entity property and event literals have their required context argument; other literals never use this default. (classifier-4) |
| `tools/kb/network.mjs:75:36` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S007 equivalent: entity property and event literals have their required subject argument; other literals never use this default. (classifier-4) |
| `tools/kb/network.mjs:76:97` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S008 equivalent: well-formed guideline_entity/4 always supplies its noun at argument index 2. (classifier-4) |
| `tools/kb/network.mjs:77:109` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S009 equivalent: well-formed guideline_property/4 always supplies its property at argument index 2. (classifier-4) |
| `tools/kb/network.mjs:79:54` | ConditionalExpression | "false" | Survived | not replayed | S010 equivalent: only actual body contexts can supply starts or census subjects; a synthetic nonactual chain on actual contains no negation and all other body chains are unused. (classifier-4) |
| `tools/kb/network.mjs:79:54` | ConditionalExpression | "true" | Survived | not replayed | S011 equivalent: nonactual body events remain ineligible by context in startsOf and census; their chain is otherwise unused. (classifier-4) |
| `tools/kb/network.mjs:79:54` | EqualityOperator | "context !== 'actual'" | Survived | not replayed | S012 equivalent: actual events receive a nonnegative fallback chain and nonactual events remain context-ineligible; no asset field reads a body chain. (classifier-4) |
| `tools/kb/network.mjs:79:66` | StringLiteral | "\"\"" | Survived | not replayed | S013 equivalent: actual body events acquire only the nonnegative fallback chain; nonactual body chains are not used after the context guard. (classifier-4) |
| `tools/kb/network.mjs:79:77` | ArrayDeclaration | "[\"Stryker was here\"]" | Survived | not replayed | S014 equivalent: replacing an actual body event's empty chain adds no minus; negated and eligibility remain unchanged and body chains are not emitted. (classifier-4) |
| `tools/kb/network.mjs:79:82` | ArrayDeclaration | "[]" | Survived | not replayed | S015 equivalent: chain removal affects nonactual body events only; startsOf and census already exclude them by context. (classifier-4) |
| `tools/kb/network.mjs:79:83` | LogicalOperator | "boxes.get(context) && '?'" | Survived | not replayed | S016 equivalent: the changed chain belongs only to nonactual body events; context excludes them before chain-derived negation matters. (classifier-4) |
| `tools/kb/network.mjs:79:105` | StringLiteral | "\"\"" | Survived | not replayed | S017 equivalent: unknown-body-context sentinel changes from question mark to empty, neither is negation and no body chain is emitted. (classifier-4) |
| `tools/kb/network.mjs:83:43` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S018 equivalent: guideline_event/3 always supplies its verb at argument index 2. (classifier-4) |
| `tools/kb/network.mjs:86:40` | StringLiteral | "\"\"" | Survived | not replayed | S019 equivalent: actual body events have an empty chain and nonactual ones are context-ineligible; head negated is unused, so testing empty rather than minus changes no asset field. (classifier-4) |
| `tools/kb/network.mjs:94:52` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S020 equivalent: argument and phrase literals have index 1; any one-argument metadata literal has no matching event and cannot attach anything. (classifier-4) |
| `tools/kb/network.mjs:95:9` | ConditionalExpression | "false" | Survived | not replayed | S021 equivalent: only arg and pp branches dereference event; their event exists in a well-formed frame, while unrelated literals do nothing without this early continue. (classifier-4) |
| `tools/kb/network.mjs:96:105` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S022 equivalent: guideline_arg/4 supplies argument index 3; its fallback cannot execute on a well-formed clause. (classifier-4) |
| `tools/kb/network.mjs:98:58` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S023 equivalent: guideline_pp/4 supplies its preposition at index 2. (classifier-4) |
| `tools/kb/network.mjs:98:93` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S024 equivalent: guideline_pp/4 supplies its object at index 3. (classifier-4) |
| `tools/kb/network.mjs:106:6` | MethodExpression | "[...event.args]" | Survived | N+F: killed (AssertionError: expected [ 'ref(3)' ] to deeply equal [ 'ref(3)', 'ref) | S025 specified: N2 Main event — including argument 1 as a parent object embeds a nested event whose only shared referent is the parent's actor; occurrences and parent payload then change despite no argument-2-or-phrase link. (classifier-4) |
| `tools/kb/network.mjs:106:38` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: expected [ 'ref(3)' ] to deeply equal [ 'ref(3)', 'ref) | S026 specified: N2 Main event — admitting the parent subject as an object falsely embeds a nested event that mentions only that actor, removing its occurrence and moving its heads to another payload. (classifier-4) |
| `tools/kb/network.mjs:124:5` | MethodExpression | "view.frame.heads" | Survived | not replayed | S027 equivalent: only operator heads bind box referents in argument index 1; all other well-formed heads map entity or event referents and cannot alter a context's ancestor walk. (classifier-4) |
| `tools/kb/network.mjs:125:29` | ConditionalExpression | "true" | Survived | not replayed | S028 equivalent: non-operator heads cannot overwrite a box-keyed outer link; the extra ref-keyed map entries are never followed as contexts. (classifier-4) |
| `tools/kb/network.mjs:126:59` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S029 equivalent: guideline_operator/3 always supplies its child context at index 1. (classifier-4) |
| `tools/kb/network.mjs:126:96` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S030 equivalent: guideline_operator/3 always supplies its outer context at index 0. (classifier-4) |
| `tools/kb/network.mjs:131:9` | ConditionalExpression | "false" | Survived | not replayed | S031 equivalent: ancestor memoization is bypassed, but a finite rooted operator tree yields the same ancestor array on recomputation. (classifier-4) |
| `tools/kb/network.mjs:133:19` | ArrayDeclaration | "[\"Stryker was here\"]" | Survived | not replayed | S032 equivalent: the extra ancestor sentinel is no valid context, so includes(p.context) never matches it and the asset is unchanged. (classifier-4) |
| `tools/kb/network.mjs:134:41` | EqualityOperator | "at === undefined" | Timeout | N: killed (Invalid array length); N+F: killed (Invalid array length ## Invalid array length) | S033 hang: above(actual) starts with undefined and repeatedly follows outerOf.get(undefined), never reaching actual or changing undefined. (classifier-4) |
| `tools/kb/network.mjs:136:11` | ConditionalExpression | "false" | Survived | not replayed | S034 equivalent: after pushing actual the next lookup is undefined, so the loop ends naturally with the same ancestors. (classifier-4) |
| `tools/kb/network.mjs:136:11` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: expected [ 'ref(3)', 'ref(5)' ] to deeply equal [ 'ref) | S035 specified: N2 Main event — stopping at the immediate parent misses an embedding two operator levels up; that embedded event becomes its own occurrence instead of parent payload. (classifier-4) |
| `tools/kb/network.mjs:136:11` | EqualityOperator | "at !== 'actual'" | Survived | N+F: killed (AssertionError: expected [ 'ref(3)', 'ref(5)' ] to deeply equal [ 'ref) | S036 specified: N2 Main event — a two-level operator nesting loses strict ancestors beyond its first nonactual parent, exposing an embedded event as a separate occurrence. (classifier-4) |
| `tools/kb/network.mjs:136:18` | StringLiteral | "\"\"" | Survived | not replayed | S037 equivalent: no valid ancestor is empty; after actual the missing outer link ends the loop, yielding the same chain as the original break. (classifier-4) |
| `tools/kb/network.mjs:138:5` | CallExpression | ";" | Survived | not replayed | S038 equivalent: removing ancestors.set removes only memoization; every rooted ancestor walk recomputes the same result. (classifier-4) |
| `tools/kb/network.mjs:146:11` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: expected [ 'ref(3)' ] to deeply equal [ 'ref(3)', 'ref) | S039 specified: N2 Main event — deleting the whole exclusion permits embedding two nested events with the same actor and a shared object, contrary to the unequal-subject requirement; occurrence count and payload ownership change. (classifier-4) |
| `tools/kb/network.mjs:146:11` | ConditionalExpression | "false" | Survived | not replayed | S040 equivalent: the removed p-is-e subguard is implied by equal subjects; subject undefined lies outside a well-formed event with its argument 1. (classifier-4) |
| `tools/kb/network.mjs:146:11` | ConditionalExpression | "false" | Survived | not replayed | S041 equivalent: removing p === e alone leaves p.args.get(1) === subject, which necessarily excludes the same event. (classifier-4) |
| `tools/kb/network.mjs:146:11` | LogicalOperator | "(p === e \|\| subject === undefined) && p.args.get(1) === subj" | Survived | N+F: killed (AssertionError: expected [ 'ref(3)' ] to deeply equal [ 'ref(3)', 'ref) | S042 specified: N2 Main event — distinct nested events with the same actor and common object no longer hit the unequal-subject guard; one valid main occurrence disappears into the other's payload. (classifier-4) |
| `tools/kb/network.mjs:146:11` | LogicalOperator | "p === e && subject === undefined" | Survived | not replayed | S043 equivalent: the remaining equal-subject guard excludes self; the changed missing-subject case lies outside a well-formed event carrying argument 1. (classifier-4) |
| `tools/kb/network.mjs:146:22` | ConditionalExpression | "false" | Survived | not replayed | S044 equivalent: well-formed events supply argument 1, so subject === undefined cannot hold in the input domain. (classifier-4) |
| `tools/kb/network.mjs:146:47` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: expected [ 'ref(3)' ] to deeply equal [ 'ref(3)', 'ref) | S045 specified: N2 Main event — nested events with equal subjects but a common object become embedded despite the explicit unequal-subject clause, changing occurrence keys and owned payload. (classifier-4) |
| `tools/kb/network.mjs:151:43` | ArrowFunction | "() => undefined" | Survived | N+F: killed (AssertionError: expected [ 'ref(3)', 'ref(5)' ] to deeply equal [ 'ref) | S046 specified: N2 Main event — a nested event whose only link to its parent's object is a phrase object loses that embedding; its separate occurrence replaces the parent's embedded payload. (classifier-4) |
| `tools/kb/network.mjs:152:11` | LogicalOperator | "same && nested" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: main-event occurrence keys + actual - ) | S047 specified: N2 Main event — same-context and strict-ancestor embedding are alternatives, not simultaneous requirements; rec05-imp25 S7's embedded taper becomes an occurrence rather than payload. (classifier-4) |
| `tools/kb/network.mjs:152:27` | BlockStatement | "{}" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: main-event occurrence keys + actual - ) | S048 specified: N2 Main event — no parent link is recorded; rec05-imp25 S7's embedded taper and s60-07 S2's need become independent occurrences instead of parent payload. (classifier-4) |
| `tools/kb/network.mjs:159:26` | ArrayDeclaration | "[]" | Survived | not replayed | S049 equivalent: a cycle is detected one visit later without the seeded start; every finite parent cycle is still detected and acyclic walks still terminate. (classifier-4) |
| `tools/kb/network.mjs:160:77` | BlockStatement | "{}" | Timeout | N: hang; N+F: hang | S050 specified: Terms Main event cycle fallback — removing the loop body never terminates on the suite's constructed two-event cycle, so no required fallback coverage or statement asset is returned; no real-bag cycle is claimed. (classifier-4) |
| `tools/kb/network.mjs:161:11` | ConditionalExpression | "false" | Timeout | N: hang; N+F: hang | S051 specified: Terms Main event cycle fallback — the constructed two-event cycle keeps following parent links without returning null; required fallback coverage and statement never return, rather than a real-bag hang. (classifier-4) |
| `tools/kb/network.mjs:162:7` | CallExpression | ";" | Timeout | N: survived; N+F: hang | S052 specified: Terms Main event cycle fallback — a parent path E to P to Q to P never records P or Q and never detects that cycle; the sentence's required fallback statement cannot be produced. (classifier-4) |
| `tools/kb/network.mjs:177:60` | ConditionalExpression | "false" | Timeout | N: survived | S053 equivalent: view.nouns has string keys only, so get(undefined) yields the same undefined as the removed branch; no loop or asset change follows from this mutation. (classifier-4) |
| `tools/kb/network.mjs:179:37` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: expected [ 'chronic-pain' ] to deeply equal [] at /hom) | S054 specified: N5 S2 — a factual head event in actual with a patient-role actor and object becomes its own condition source, or supplies a sibling occurrence's source, though S2 permits antecedent events alone. (classifier-4) |
| `tools/kb/network.mjs:182:74` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S055 equivalent: absent subject nouns fall back to a sentinel not in PATIENT_ROLES, just as the original empty sentinel does. (classifier-4) |
| `tools/kb/network.mjs:229:35` | ArrayDeclaration | "[\"Stryker was here\"]" | Survived | not replayed | S056 open: census support-site lists gain a sentinel; N12 fixes candidate membership, not these auxiliary evidence arrays, and no asset field consumes them. (classifier-4) |
| `tools/kb/network.mjs:230:9` | BooleanLiteral | "sites.includes(where)" | Survived | not replayed | S057 open: census support-site lists lose first visits and may repeat existing ones; candidate keys and the emitted network are unchanged, and N12 specifies no evidence-list shape. (classifier-4) |
| `tools/kb/network.mjs:230:9` | ConditionalExpression | "false" | Survived | not replayed | S058 open: census evidence arrays stay empty; candidate membership and emitted asset fields remain unchanged, while evidence-array contents are unspecified. (classifier-4) |
| `tools/kb/network.mjs:230:9` | ConditionalExpression | "true" | Survived | not replayed | S059 open: repeated support-frame keys can enter census evidence arrays; N12 fixes the candidate partition, not evidence deduplication. (classifier-4) |
| `tools/kb/network.mjs:230:33` | CallExpression | ";" | Survived | not replayed | S060 open: census support arrays are not populated; this changes auxiliary evidence rather than N12 candidate membership or any asset field. (classifier-4) |
| `tools/kb/network.mjs:231:5` | CallExpression | ";" | Survived | not replayed | S061 open: candidate keys are still installed by table.set, but auxiliary subkeys and evidence disappear; N12 grades candidate membership rather than these diagnostic maps. (classifier-4) |
| `tools/kb/network.mjs:236:62` | ConditionalExpression | "false" | Survived | not replayed | S062 equivalent: nouns has string referent keys only; get(undefined) returns undefined exactly as the removed branch does. (classifier-4) |
| `tools/kb/network.mjs:239:84` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: expected [ undefined ] to deeply equal [] at /home/etu) | S063 specified: N12, subject-NOUN census — a converted time quantity can be a condition event's subject: `guideline_event(actual,E,elapse), guideline_arg(actual,E,1,Q), guideline_cardinality(actual,Q,na,C,N), guideline_unit(actual,Q,U), guideline_satisfies(C,N,U,geq,3,day)`. The schema deliberately omits Q's entity literal; the mutant adds an undefined subject key instead of excluding this non-noun. This changes the specified census, not JSON fields directly. (consultant-11; classifier-4 UNSURE) |
| `tools/kb/network.mjs:243:11` | ConditionalExpression | "false" | Survived | not replayed | S064 open: census.had becomes empty; this auxiliary S3 evidence map is not a declared-table candidate set or emitted asset field, and its values are not contract-fixed. (classifier-4) |
| `tools/kb/network.mjs:243:11` | ConditionalExpression | "true" | Survived | not replayed | S065 open: census.had records every event rather than have-events; no network derivation consumes this auxiliary evidence map and N12 does not prescribe it. (classifier-4) |
| `tools/kb/network.mjs:243:11` | ConditionalExpression | "true" | Survived | not replayed | S066 open: dropping the verb-and-subject gate broadens census.had to other object-bearing events; declared-table membership and the asset do not read this evidence map. (classifier-4) |
| `tools/kb/network.mjs:243:11` | ConditionalExpression | "true" | Survived | not replayed | S067 open: removing the have-verb test populates census.had with other named-object events; this auxiliary evidence does not determine S3 or any asset field. (classifier-4) |
| `tools/kb/network.mjs:243:11` | EqualityOperator | "event.verb !== 'have'" | Survived | not replayed | S068 open: census.had swaps have-events for other events; the contract fixes S3's ruled table and its candidate census, not this unused evidence map. (classifier-4) |
| `tools/kb/network.mjs:243:11` | LogicalOperator | "event.verb === 'have' && subject !== undefined \|\| object !==" | Survived | not replayed | S069 open: the broadened gate adds non-have events or missing objects to census.had only; no emitted field or N12 candidate set depends on that map. (classifier-4) |
| `tools/kb/network.mjs:243:11` | LogicalOperator | "event.verb === 'have' \|\| subject !== undefined" | Survived | not replayed | S070 open: named subjects of non-have events enter census.had; this changes auxiliary evidence rather than a specified asset field or candidate partition. (classifier-4) |
| `tools/kb/network.mjs:243:26` | StringLiteral | "\"\"" | Survived | not replayed | S071 open: no valid verb matches the empty string, so census.had loses its entries; that evidence map is outside the fixed N12 candidate sets and network fields. (classifier-4) |
| `tools/kb/network.mjs:243:36` | ConditionalExpression | "true" | Survived | not replayed | S072 open: census.had can gain unnamed subject evidence after the subject guard is removed; auxiliary evidence shape is not specified and no asset consumer reads it. (classifier-4) |
| `tools/kb/network.mjs:243:36` | EqualityOperator | "subject === undefined" | Survived | not replayed | S073 open: census.had stops recording ordinary named subjects; the S3 roles read SITUATIONS directly, not this auxiliary map. (classifier-4) |
| `tools/kb/network.mjs:243:61` | ConditionalExpression | "true" | Survived | not replayed | S074 open: census.had can gain an undefined object key for a have-event without a noun object; no N12 candidate set or network field consumes it. (classifier-4) |
| `tools/kb/network.mjs:243:61` | EqualityOperator | "object === undefined" | Survived | not replayed | S075 open: noun objects disappear from census.had and missing ones may be logged; this auxiliary evidence map has no specified asset counterpart. (classifier-4) |
| `tools/kb/network.mjs:243:83` | CallExpression | ";" | Survived | not replayed | S076 open: census.had is never populated; S3 projection still uses the ruled SITUATIONS table and all asset fields stay independent of that evidence map. (classifier-4) |
| `tools/kb/network.mjs:244:44` | LogicalOperator | "event.args.get(2) && ''" | Survived | not replayed | S077 open: appropriate-property detection stops finding argument-2 properties, changing census.appropriateFor alone; this auxiliary evidence is not emitted or fixed by N12. (classifier-4) |
| `tools/kb/network.mjs:244:65` | StringLiteral | "\"Stryker was here!\"" | Survived | not replayed | S078 equivalent: when argument 2 is absent neither the original empty key nor the sentinel is a property referent; both lookups return undefined. (classifier-4) |
| `tools/kb/network.mjs:245:11` | ConditionalExpression | "false" | Survived | not replayed | S079 open: census.appropriateFor stays empty; the contract's S3 sources use the declared table rather than this auxiliary evidence collection. (classifier-4) |
| `tools/kb/network.mjs:245:11` | ConditionalExpression | "true" | Survived | not replayed | S080 open: census.appropriateFor includes for-phrases of every event; its evidence map is not a specified asset field or N12 candidate set. (classifier-4) |
| `tools/kb/network.mjs:245:11` | ConditionalExpression | "true" | Survived | not replayed | S081 open: appropriate-properties in head events also enter census.appropriateFor; this auxiliary evidence map is not consumed in asset derivation or fixed by N12. (classifier-4) |
| `tools/kb/network.mjs:245:11` | EqualityOperator | "event.side !== 'body'" | Survived | not replayed | S082 open: head evidence replaces body evidence in census.appropriateFor; S3 still reads the declared SITUATIONS table and network fields are unchanged. (classifier-4) |
| `tools/kb/network.mjs:245:11` | LogicalOperator | "event.side === 'body' \|\| property === 'appropriate'" | Survived | not replayed | S083 open: all body for-phrases and appropriate head phrases can enter an auxiliary evidence map; no specified asset field or N12 candidate set reads it. (classifier-4) |
| `tools/kb/network.mjs:245:26` | StringLiteral | "\"\"" | Survived | not replayed | S084 open: no event has empty side, so census.appropriateFor loses its evidence; auxiliary evidence contents are not contract-fixed. (classifier-4) |
| `tools/kb/network.mjs:245:36` | ConditionalExpression | "true" | Survived | not replayed | S085 open: body for-phrases enter census.appropriateFor without an appropriate-property test; this changes unused evidence rather than S3 roles or candidate membership. (classifier-4) |
| `tools/kb/network.mjs:245:36` | EqualityOperator | "property !== 'appropriate'" | Survived | not replayed | S086 open: census.appropriateFor now collects non-appropriate body events; this evidence map neither determines the asset nor belongs to N12's fixed candidate sets. (classifier-4) |
| `tools/kb/network.mjs:245:49` | StringLiteral | "\"\"" | Survived | not replayed | S087 open: an empty property test removes ordinary appropriate-for evidence; the auxiliary map is not itself a specified asset field or candidate partition. (classifier-4) |
| `tools/kb/network.mjs:245:64` | BlockStatement | "{}" | Survived | not replayed | S088 open: the appropriateFor collector does nothing; S3's declared-table reading and every emitted network field remain independent of that auxiliary map. (classifier-4) |
| `tools/kb/network.mjs:246:56` | BlockStatement | "{}" | Survived | not replayed | S089 open: phrase iteration no longer adds appropriateFor evidence; no asset consumer or N12 candidate set depends on this map. (classifier-4) |
| `tools/kb/network.mjs:248:15` | ConditionalExpression | "false" | Survived | not replayed | S090 open: appropriateFor evidence is never noted; the contract fixes S3 table membership and source roles, not this auxiliary evidence map. (classifier-4) |
| `tools/kb/network.mjs:248:15` | ConditionalExpression | "true" | Survived | not replayed | S091 open: all appropriate-event phrases enter appropriateFor, including other prepositions or unnamed nouns; this auxiliary map has no specified asset counterpart. (classifier-4) |
| `tools/kb/network.mjs:248:15` | ConditionalExpression | "true" | Survived | not replayed | S092 open: removing the for-preposition test broadens appropriateFor evidence to other phrases; S3 and the emitted asset still use the ruled tables. (classifier-4) |
| `tools/kb/network.mjs:248:15` | EqualityOperator | "prep !== 'for'" | Survived | not replayed | S093 open: non-for phrases replace for phrases in census.appropriateFor; the evidence map is not an asset field or N12 candidate set. (classifier-4) |
| `tools/kb/network.mjs:248:15` | LogicalOperator | "prep === 'for' \|\| target !== undefined" | Survived | not replayed | S094 open: the broadened gate logs extra appropriateFor evidence; contract-specified roles and candidate membership do not read that auxiliary map. (classifier-4) |
| `tools/kb/network.mjs:248:24` | StringLiteral | "\"\"" | Survived | not replayed | S095 open: no well-formed phrase has an empty preposition, so appropriateFor evidence disappears; its evidence map is outside the fixed asset fields and N12 candidate sets. (classifier-4) |
| `tools/kb/network.mjs:248:33` | ConditionalExpression | "true" | Survived | not replayed | S096 open: missing phrase nouns can enter appropriateFor evidence; the contract does not fix auxiliary evidence-map shape and the asset never reads it. (classifier-4) |
| `tools/kb/network.mjs:248:33` | EqualityOperator | "target === undefined" | Survived | not replayed | S097 open: appropriateFor excludes named nouns and can retain missing ones; no specified network field or declared-table census partition consumes this evidence map. (classifier-4) |
| `tools/kb/network.mjs:248:88` | StringLiteral | "\"\"" | Survived | not replayed | S098 open: the appropriateFor evidence subkey becomes empty rather than appropriate for; N12 fixes candidate partitions, not labels inside this auxiliary map. (classifier-4) |
| `tools/kb/network.mjs:257:65` | StringLiteral | "``" | Survived | not replayed | S099 open: census.targets loses its rule-and-verb evidence label, but target noun candidates stay identical; N12 does not fix support-map subkeys and the asset does not use them. (classifier-4) |
| `tools/kb/network.mjs:260:11` | LogicalOperator | "actor === undefined \|\| NON_CONCEPTS.has(actor) \|\| starts.eve" | Timeout | N: killed (AssertionError: expected [ Array(117) ] to deeply equal [ 'anxiety', ') | S100 specified: N12 S3 census — a concept actor with a for-phrase now contributes that noun despite S1 already supplying its source; census.situations gains an ineligible candidate and the required table partition changes. (classifier-4) |
| `tools/kb/network.mjs:260:12` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: expected [] to deeply equal [ 'acute-pain' ] at /home/) | S101 specified: N12, S3 census — with the converted-day body in S063, a head `guideline_arg(Ctx,H,1,Q)` plus `guideline_pp(Ctx,H,for,Pain)` and a fresh pain entity has nounless actor Q and no S2 start. Original census includes pain; mutant excludes it because NON_CONCEPTS.has(undefined) is false. This changes the specified census, not JSON fields directly. (consultant-11; classifier-4 UNSURE) |
| `tools/kb/network.mjs:260:12` | ConditionalExpression | "true" | Timeout | N: killed (AssertionError: expected [ 'ER-LA-opioid', 'acute-pain', …(80) ] to de) | S102 specified: N12 S3 census — concept-actor advice with a for-phrase enters census.situations even though S1 supplies a source; the candidate partition no longer equals S3's sourceless domain. (classifier-4) |
| `tools/kb/network.mjs:260:12` | LogicalOperator | "actor === undefined && NON_CONCEPTS.has(actor)" | Timeout | N: killed (AssertionError: expected [] to deeply equal [ 'anxiety', 'chronic-pain) | S103 specified: N12 S3 census — the conjunction is never true because undefined is not in NON_CONCEPTS; a clinician's sourceless for-anxiety advice loses its situation candidate entirely. (classifier-4) |
| `tools/kb/network.mjs:263:33` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: expected [ 'acute-pain', undefined ] to deeply equal [) | S104 specified: N12, S3 for-NOUN census — with the converted-day body in S063, `guideline_pp(Ctx,H,for,Q)` has a well-formed object Q but no noun in the frame. A clinician's sourceless wait event reaches S3; mutant adds undefined as a situation candidate, whereas original ignores it. This changes the specified census, not JSON fields directly. (consultant-11; classifier-4 UNSURE) |
| `tools/kb/network.mjs:268:56` | LogicalOperator | "noun(ref) && '(none)'" | Survived | not replayed | S105 open: complement evidence subkeys become the none sentinel instead of the phrase noun; N12 fixes verb-preposition candidates, not these auxiliary support subkeys, and the asset never consumes them. (classifier-4) |
| `tools/kb/network.mjs:268:69` | StringLiteral | "\"\"" | NoCoverage | not replayed | S106 open: missing-noun complement evidence changes its fallback subkey from none to empty; this auxiliary evidence label is outside the fixed asset fields and N12 candidate partition. (classifier-4) |
| `tools/kb/network.mjs:285:17` | StringLiteral | "\"\"" | Survived | not replayed | S107 open: NetworkError.name becomes empty; the contract fixes named sentence refusals, not the Error object's name property. (classifier-4) |
| `tools/kb/network.mjs:289:17` | Regex | "/^data\\/guidelines\\/[^/]+\\/pl\\/([^/]+)\\.pl/u" | Survived | N+F: killed (NetworkError: other: no coverage section names its kind at kindOf (/ho) | S108 specified: N1 sentence coverage — a nonpayload sibling doc.pl.bak containing a marker now adds coverage though payloadDocuments and the clause-site enumeration ignore it; the extra coverage row has no sentence site. (classifier-4) |
| `tools/kb/network.mjs:289:17` | Regex | "/data\\/guidelines\\/[^/]+\\/pl\\/([^/]+)\\.pl$/u" | Survived | N+F: killed (NetworkError: other: no coverage section names its kind at kindOf (/ho) | S109 specified: N1 sentence coverage — a prefixed nonpayload path xdata/guidelines/g/pl/doc.pl can add coverage while the anchored clause-site payload filter ignores it, producing a spurious sentence record. (classifier-4) |
| `tools/kb/network.mjs:290:16` | Regex | "/% S([1-9][0-9]*): (.*)$/u" | Survived | N+F: killed (AssertionError: expected [ 'network-markers:1', …(1) ] to deeply equal) | S110 specified: N1 sentence coverage — a payload comment such as % note % S99: not a marker becomes a coverage sentence, while parseClauseSites requires the marker at column 1 and ignores it. (classifier-4) |
| `tools/kb/network.mjs:290:16` | Regex | "/^% S([1-9][0-9]*): (.*)/u" | Survived | not replayed | S111 equivalent: input is split into individual source lines and the final greedy text capture already consumes each complete well-formed ACE marker line; the trailing anchor adds no restriction there. (classifier-4) |
| `tools/kb/network.mjs:302:31` | MethodExpression | "[...files]" | Survived | not replayed | S112 open: sentenceTexts Map insertion order follows input rather than paths; the helper's iteration order is unspecified and final documents plus coverage are sorted independently. (classifier-4) |
| `tools/kb/network.mjs:302:47` | ArrowFunction | "() => undefined" | Survived | not replayed | S113 open: sort becomes stable input order for sentenceTexts; helper Map iteration order is not fixed and the asset explicitly sorts documents and coverage afterward. (classifier-4) |
| `tools/kb/network.mjs:302:62` | ConditionalExpression | "false" | Survived | not replayed | S114 open: sentenceTexts sorting no longer compares paths; only unspecified Map insertion order changes, because final coverage and document ordering is independently normalized. (classifier-4) |
| `tools/kb/network.mjs:302:62` | ConditionalExpression | "true" | Survived | not replayed | S115 open: constant negative comparison can reorder sentenceTexts Map entries; no contract fixes this helper order and final asset coverage is sorted by document and sentence. (classifier-4) |
| `tools/kb/network.mjs:302:62` | EqualityOperator | "a <= b" | Timeout | N: survived | S116 equivalent: Map keys are unique and sort compares distinct paths, so less-or-equal and less-than return the same sign; no nontermination mechanism follows from the mutant. (classifier-4) |
| `tools/kb/network.mjs:302:62` | EqualityOperator | "a >= b" | Timeout | N: survived | S117 open: sentenceTexts path order reverses but the asset sorts documents and coverage independently; the helper Map order is not contract-fixed and there is no loop in this comparator. (classifier-4) |
| `tools/kb/network.mjs:302:70` | UnaryOperator | "+1" | Survived | not replayed | S118 open: both comparator arms return positive and helper Map order can change; final coverage and documents still use their own sort, while helper order is unspecified. (classifier-4) |
| `tools/kb/network.mjs:304:9` | ConditionalExpression | "false" | Survived | N+F: killed (NetworkError: undefined: no coverage section names its kind at kindOf ) | S119 specified: N1 sentence coverage — a README or other nonpayload file containing % S1: text adds an undefined-document coverage row, which the independent clause-site enumeration cannot contain. (classifier-4) |
| `tools/kb/network.mjs:309:87` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S120 equivalent: MARKER's second capture always exists on a successful match, including when it is the empty string, so the nullish fallback is unreachable. (classifier-4) |
| `tools/kb/network.mjs:329:9` | ConditionalExpression | "false" | Timeout | N: survived; N+F: killed (AssertionError: expected { 'k-imp': 'implementation', …(4) } to deeply) | S121 specified: Asset fields documents.kind — an unrelated TSV with an ace(doc) status can overwrite the true coverage section's kind when all files are scanned; the resulting document and occurrence kinds change without any source-section change. (classifier-4) |
| `tools/kb/network.mjs:329:10` | Regex | "/^data\\/guidelines\\/[^/]+\\/coverage\\.tsv/u" | Timeout | N: survived; N+F: killed (AssertionError: expected { 'k-imp': 'recommendation', …(6) } to deeply) | S122 specified: Asset fields documents.kind — a coverage.tsv.bak sibling can overwrite a document's true coverage kind; this noncoverage file is ignored by the original exact-path filter. (classifier-4) |
| `tools/kb/network.mjs:329:10` | Regex | "/data\\/guidelines\\/[^/]+\\/coverage\\.tsv$/u" | Survived | N+F: killed (AssertionError: expected { 'k-imp': 'implementation', …(4) } to deeply) | S123 specified: Asset fields documents.kind — a prefixed noncoverage file xdata/guidelines/g/coverage.tsv can replace the true section's kind for an existing document, changing documents.kind and occurrences.kind. (classifier-4) |
| `tools/kb/network.mjs:331:30` | StringLiteral | "\"Stryker was here!\"" | Timeout | N: survived | S124 equivalent: every well-formed five-field coverage row supplies section; short header or blank rows have no ace status, so changing the fallback never classifies a document differently. (classifier-4) |
| `tools/kb/network.mjs:331:43` | StringLiteral | "\"Stryker was here!\"" | Timeout | N: survived | S125 equivalent: both empty and sentinel fallback statuses fail the ace-status regex, while valid five-field rows supply status and do not use the fallback. (classifier-4) |
| `tools/kb/network.mjs:332:24` | Regex | "/^ace\\(([^)]+)\\)/u" | Timeout | N: survived | S126 open: malformed coverage statuses with trailing text can be accepted; well-formed coverage uses exact ace(doc), and the g2 contract does not specify malformed-status refusal. (classifier-4) |
| `tools/kb/network.mjs:332:24` | Regex | "/ace\\(([^)]+)\\)$/u" | Timeout | N: survived | S127 open: statuses with text before ace(doc) can become documents; that is outside the well-formed coverage-status grammar and its refusal is not fixed by g2. (classifier-4) |
| `tools/kb/network.mjs:332:49` | MethodExpression | "status" | Timeout | N: survived | S128 equivalent: well-formed coverage statuses have no surrounding whitespace, as parseCoverage's anchored status grammar requires; removing trim changes no valid document classification. (classifier-4) |
| `tools/kb/network.mjs:333:11` | ConditionalExpression | "false" | Timeout | N: survived | S129 open: header and non-ACE rows add an undefined-key helper Map entry; documents and occurrences query actual string ids only, so no asset field changes and helper stray-key policy is unspecified. (classifier-4) |
| `tools/kb/network.mjs:334:35` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: expected [ Array(492) ] to deeply equal [ Array(492) ]) | S130 specified: Asset fields documents.kind — section Recommendation 1 splits into characters, no part matches its heading, and its document plus occurrences become supporting instead of recommendation. (classifier-4) |
| `tools/kb/network.mjs:337:9` | MethodExpression | "parts.every(part => /^Recommendation [0-9]+$/u.test(part))" | Timeout | N: survived; N+F: killed (AssertionError: expected [ Array(492) ] to deeply equal [ Array(492) ]) | S131 specified: Asset fields documents.kind — section Guideline > Recommendation 1 contains a recommendation part but not exclusively such parts; every misclassifies that document and its occurrences as supporting. (classifier-4) |
| `tools/kb/network.mjs:337:20` | ArrowFunction | "() => undefined" | Timeout | N: survived; N+F: killed (AssertionError: expected [ Array(492) ] to deeply equal [ Array(492) ]) | S132 specified: Asset fields documents.kind — no section part can match, so even Recommendation 1 yields supporting document and occurrence kinds. (classifier-4) |
| `tools/kb/network.mjs:337:30` | Regex | "/^Recommendation [^0-9]+$/u" | Survived | N+F: killed (AssertionError: expected [ Array(492) ] to deeply equal [ Array(492) ]) | S133 specified: Asset fields documents.kind — numeric Recommendation 1 no longer matches and becomes supporting, while nonnumeric headings can falsely gain recommendation kind. (classifier-4) |
| `tools/kb/network.mjs:337:30` | Regex | "/^Recommendation [0-9]+/u" | Timeout | N: survived; N+F: killed (AssertionError: expected { 'k-imp': 'implementation', …(6) } to deeply) | S134 specified: Asset fields documents.kind — a supporting section named Recommendation 1 discussion now matches the prefix and gains recommendation document and occurrence kinds despite lacking a Recommendation N box part. (classifier-4) |
| `tools/kb/network.mjs:337:30` | Regex | "/^Recommendation [0-9]$/u" | Timeout | N: survived; N+F: killed (AssertionError: expected [ Array(492) ] to deeply equal [ Array(492) ]) | S135 specified: Asset fields documents.kind — Recommendation 10 through Recommendation 12 stop matching, so their recommendation document and occurrence kinds become supporting. (classifier-4) |
| `tools/kb/network.mjs:337:30` | Regex | "/Recommendation [0-9]+$/u" | Timeout | N: survived; N+F: killed (AssertionError: expected { 'k-imp': 'implementation', …(6) } to deeply) | S136 specified: Asset fields documents.kind — a supporting section named Discussion of Recommendation 1 now matches the suffix and gains recommendation document and occurrence kinds without the exact box heading. (classifier-4) |
| `tools/kb/network.mjs:338:13` | StringLiteral | "\"\"" | Timeout | N: survived; N+F: killed (AssertionError: expected [ Array(492) ] to deeply equal [ Array(492) ]) | S137 specified: Asset fields documents.kind — a Recommendation 1 coverage section emits empty kind in its document and occurrences instead of the required recommendation class. (classifier-4) |
| `tools/kb/network.mjs:339:28` | StringLiteral | "\"\"" | Timeout | N: survived; N+F: killed (AssertionError: expected [ Array(492) ] to deeply equal [ Array(492) ]) | S138 specified: Asset fields documents.kind — Implementation considerations no longer matches its category test, so implementation documents and occurrences become supporting. (classifier-4) |
| `tools/kb/network.mjs:340:15` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: expected [ Array(492) ] to deeply equal [ Array(492) ]) | S139 specified: Asset fields documents.kind — an Implementation considerations row emits an empty kind instead of implementation in documents and occurrences. (classifier-4) |
| `tools/kb/network.mjs:341:15` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: expected [ Array(492) ] to deeply equal [ Array(492) ]) | S140 specified: Asset fields documents.kind — an ordinary supporting section emits an empty kind rather than supporting in documents and occurrences. (classifier-4) |
| `tools/kb/network.mjs:353:36` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: expected [ '', 'have', 'cycles', …(2) ] to deeply equa) | S141 specified: N3 Reading finite facts — a be-event whose sentence says opioid-therapies are appropriate selects the empty candidate instead of are, emitting a blank verb in occurrences.reading and its line or loop. (classifier-4) |
| `tools/kb/network.mjs:354:39` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: expected [ Array(5) ] to deeply equal [ 'are', 'have',) | S142 specified: N3 Reading finite facts — a have-event whose sentence says patients have chronic-pain selects the empty candidate instead of have, losing the verb from occurrences.reading and its line or loop. (classifier-4) |
| `tools/kb/network.mjs:357:7` | Regex | "/[^aeiou]y/u" | Survived | N+F: killed (NetworkError: network-facts:3#1@ref(3): the fact verb cycle has no fin) | S143 specified: N3 Reading finite facts — a cycle-event with sentence text cycles now tests the invalid cyclies candidate because cy occurs internally; neither candidate matches, so a valid sentence is refused rather than emitting reading cycles. (classifier-4) |
| `tools/kb/network.mjs:376:106` | StringLiteral | "\"\"" | Survived | not replayed | S144 equivalent: the generated finite-form regex uses literal lemma characters and ASCII boundary classes, with no Unicode-only syntax; removing the u flag leaves its match predicate unchanged for valid KB verb lemmas. (classifier-4) |
| `tools/kb/network.mjs:415:24` | MethodExpression | "view.events" | Survived | not replayed | S145 equivalent: — embedded refs are seeded into owned before expansion; body refs cannot be product ref(N), so broadening main changes no ownership (classifier-5) |
| `tools/kb/network.mjs:415:43` | ArrowFunction | "() => undefined" | Survived | N+F: survived | S146 equivalent: emptying `main` removes a redundant traversal guard. A schema event's outgoing participant/phrase/annotation refs are entities, properties or quantities, not another event's identity; event identities occur in slot 2, excluded by `slice(2)`. Traversal cannot discover another main event. (consultant-11; classifier-5 UNSURE) |
| `tools/kb/network.mjs:415:62` | ConditionalExpression | "false" | Survived | N+F: survived | S147 equivalent: no schema clause past slot 2 links an event to another event identity; participants, PP objects, time quantities/anchors and preference endpoints are non-event referents. Hence no new main-event ref reaches the guard, whether `main` is populated or empty. (consultant-11; classifier-5 UNSURE) |
| `tools/kb/network.mjs:415:62` | ConditionalExpression | "true" | Survived | not replayed | S148 equivalent: — all embedded event refs already belong to owned; adding body refs to main cannot block product-ref traversal (classifier-5) |
| `tools/kb/network.mjs:415:62` | ConditionalExpression | "true" | Survived | not replayed | S149 equivalent: — removing the parents filter only adds embedded refs already seeded into owned (classifier-5) |
| `tools/kb/network.mjs:415:62` | EqualityOperator | "side !== 'head'" | Survived | N+F: survived | S150 equivalent: protecting body refs instead of main-head refs changes no reachable closure. The typed schema offers no outgoing event-identity link in `head.args.slice(2)`; head event identities cannot be newly discovered through participant/property/quantity refs. (consultant-11; classifier-5 UNSURE) |
| `tools/kb/network.mjs:415:62` | LogicalOperator | "side === 'head' \|\| !parents.has(ref)" | Survived | not replayed | S151 equivalent: — added embedded refs already belong to owned and body dep refs never match the product-ref expansion (classifier-5) |
| `tools/kb/network.mjs:415:71` | StringLiteral | "\"\"" | Survived | N+F: survived | S152 equivalent: `main` becomes empty, but well-formed schema heads expose event identities only as their subject in slot 2. Closure scans later slots, whose refs are participants, properties and quantities; none can introduce a different main event. (consultant-11; classifier-5 UNSURE) |
| `tools/kb/network.mjs:415:81` | BooleanLiteral | "parents.has(ref)" | Survived | N+F: survived | S153 equivalent: the replacement protects embedded refs rather than main refs. Embedded descendants of this occurrence are already owned; no later-slot schema argument names another event identity, so neither changed protection can affect the closure. (consultant-11; classifier-5 UNSURE) |
| `tools/kb/network.mjs:415:104` | ArrowFunction | "() => undefined" | Survived | N+F: survived | S154 equivalent: a `main` set containing undefined rather than event refs is observably identical here. All potentially new refs scanned after slot 2 are non-event refs under the schema; another main event can never require this protection. (consultant-11; classifier-5 UNSURE) |
| `tools/kb/network.mjs:417:33` | BlockStatement | "{}" | Timeout | N: hang | S155 hang: — empty fixpoint body leaves grew true forever on the first occurrence (classifier-5) |
| `tools/kb/network.mjs:418:12` | BooleanLiteral | "true" | Timeout | N: hang | S156 hang: — resetting grew to true prevents the embedded-descendant fixpoint terminating (classifier-5) |
| `tools/kb/network.mjs:420:11` | ConditionalExpression | "true" | Timeout | N: hang | S157 hang: — every parent entry sets grew true on every pass; the bag contains embedded events (classifier-5) |
| `tools/kb/network.mjs:420:11` | LogicalOperator | "owned.has(parent) \|\| !owned.has(child)" | Timeout | N: hang | S158 hang: — after a descendant is owned its owned parent keeps the disjunction true and grew never clears (classifier-5) |
| `tools/kb/network.mjs:421:9` | CallExpression | ";" | Timeout | N: hang | S159 hang: — child never enters owned, so an owned parent's missing child sets grew true forever (classifier-5) |
| `tools/kb/network.mjs:426:17` | MethodExpression | "view.frame.heads" | Survived | not replayed | S160 equivalent: — operator heads attach to box refs; owned only expands product ref(N), so operators never enter out (classifier-5) |
| `tools/kb/network.mjs:426:55` | ConditionalExpression | "true" | Survived | not replayed | S161 equivalent: — including operator heads cannot change out because their subject is a box, never an owned product ref (classifier-5) |
| `tools/kb/network.mjs:426:64` | StringLiteral | "\"\"" | Survived | not replayed | S162 equivalent: — no head name is empty; newly included operators have box subjects outside owned (classifier-5) |
| `tools/kb/network.mjs:429:33` | BlockStatement | "{}" | Timeout | N: hang | S163 hang: — empty head-closure body never clears its initial grew true (classifier-5) |
| `tools/kb/network.mjs:430:12` | BooleanLiteral | "true" | Timeout | N: hang | S164 hang: — head closure resets grew to true each pass and cannot terminate (classifier-5) |
| `tools/kb/network.mjs:432:11` | ConditionalExpression | "false" | Timeout | N: hang | S165 hang: — every head is re-added each pass and grew remains true regardless of out membership (classifier-5) |
| `tools/kb/network.mjs:432:11` | LogicalOperator | "out.has(head) && !owned.has(at(head.args[1] ?? ''))" | Timeout | N: hang | S166 hang: — an owned head already in out is processed again and sets grew true forever (classifier-5) |
| `tools/kb/network.mjs:432:58` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S167 equivalent: — schema heads carry argument 1; the absent-argument fallback never runs for well-formed clauses (classifier-5) |
| `tools/kb/network.mjs:433:7` | CallExpression | ";" | Timeout | N: hang | S168 hang: — an eligible head never enters out, so each pass repeats it and sets grew true (classifier-5) |
| `tools/kb/network.mjs:435:25` | MethodExpression | "head.args" | Survived | not replayed | S169 equivalent: — added argument 0 is a context box and argument 1 is the already-owned subject; neither adds product ownership (classifier-5) |
| `tools/kb/network.mjs:437:13` | ConditionalExpression | "true" | Survived | N+F: survived | S170 specified: Payload/N6 — W2's inherited Low Q is dep(0). Unrestricted traversal includes `guideline_range(Ctx,Q,High)` in the wait payload; pristine refuses the build. Payload requires every consequent time annotation, not refusal of a schema-admitted bag. Candidate pristine defect; MAIN rules disposition. (consultant-11; classifier-5 UNSURE) |
| `tools/kb/network.mjs:437:13` | ConditionalExpression | "true" | Survived | N+F: survived | S171 specified: Payload/N6 — W2's range subject Q is dep(0), not a main event. Removing the product/new-member checks includes its required range payload instead of pristine's build refusal. Candidate pristine defect; MAIN rules disposition. (consultant-11; classifier-5 UNSURE) |
| `tools/kb/network.mjs:437:13` | LogicalOperator | "/^ref\\([0-9]+\\)$/u.test(ref) && !owned.has(ref) \|\| ref === e" | Survived | N+F: survived | S172 specified: Payload/N6 — W2's non-product, non-main Q passes the replacement's `!main.has(Q)` arm. The range enters required wait payload instead of triggering pristine's build refusal. Candidate pristine defect; MAIN rules disposition. (consultant-11; classifier-5 UNSURE) |
| `tools/kb/network.mjs:437:13` | LogicalOperator | "/^ref\\([0-9]+\\)$/u.test(ref) \|\| !owned.has(ref)" | Survived | N+F: survived | S173 specified: Payload/N6 — W2's unowned antecedent quantity Q passes `!owned.has(Q)` and unchanged non-main protection. Its range becomes required payload; pristine refuses the build because Q is dep(0), not ref(N). Candidate pristine defect; MAIN rules disposition. (consultant-11; classifier-5 UNSURE) |
| `tools/kb/network.mjs:437:13` | Regex | "/^ref\\([0-9]+\\)/u" | Survived | not replayed | S174 equivalent: — referent normalizes product ids to exactly ref(N); no other well-formed referent appends text to that term (classifier-5) |
| `tools/kb/network.mjs:437:13` | Regex | "/ref\\([0-9]+\\)$/u" | Survived | not replayed | S175 equivalent: — referent normalizes product ids to exactly ref(N); no other well-formed referent has that suffix (classifier-5) |
| `tools/kb/network.mjs:437:65` | ConditionalExpression | "false" | Survived | not replayed | S176 equivalent: — event.ref already belongs to owned; removing this disjunct changes no ownership addition (classifier-5) |
| `tools/kb/network.mjs:437:65` | ConditionalExpression | "true" | Survived | N+F: survived | S177 equivalent: only main-event protection disappears; the product-ref requirement remains. A schema head's later arguments cannot name another event's identity: they contain participant/property refs, quantities/anchors, preference endpoints or opaque data. No newly discovered product ref can be a different main event. (consultant-11; classifier-5 UNSURE) |
| `tools/kb/network.mjs:437:65` | EqualityOperator | "ref !== event.ref" | Survived | N+F: survived | S178 equivalent: any new ref already differs from event.ref because event.ref was seeded into owned, so this removes only main protection. No well-formed later-slot schema argument supplies another event identity; every reachable new product is non-main. (consultant-11; classifier-5 UNSURE) |
| `tools/kb/network.mjs:441:10` | MethodExpression | "heads" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ Arra) | S179 specified: N6 Payload — two independent main events give each occurrence all sentence heads rather than its own; payload and lines include the other event (classifier-5) |
| `tools/kb/network.mjs:446:27` | Regex | "/guideline_/u" | Survived | not replayed | S180 equivalent: — every schema head starts guideline_; unanchored replace strips the identical prefix (classifier-5) |
| `tools/kb/network.mjs:469:9` | ConditionalExpression | "false" | Survived | N+F: killed (Cannot read properties of undefined (reading 'object') ## Cannot read ) | S181 specified: N5 T2 — a property argument 2 without a for phrase must yield no target; bypassing the refusal dereferences undefined instead of producing an occurrence (classifier-5) |
| `tools/kb/network.mjs:470:85` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S182 equivalent: — T2 selects only a phrase checked with nouns.has, so its lookup never uses this fallback (classifier-5) |
| `tools/kb/network.mjs:475:32` | ArrowFunction | "() => undefined" | Survived | N+F: killed (AssertionError: expected 'patient' to be 'opioid-taper-plan' // Object) | S183 specified: N5 T3 — collaborate with patient then on opioid-taper-plan must select the concept complement; disabling find selects patient and changes target (classifier-5) |
| `tools/kb/network.mjs:475:50` | LogicalOperator | "view.nouns.get(pp.object) && ''" | Survived | N+F: killed (AssertionError: expected 'patient' to be 'opioid-taper-plan' // Object) | S184 specified: N5 T3 — collaborate with patient then on opioid-taper-plan now treats patient as a concept because its noun becomes empty string; target chooses patient instead of the plan (classifier-5) |
| `tools/kb/network.mjs:475:79` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S185 equivalent: — admitted phrases all have known nouns, so the noun fallback never executes (classifier-5) |
| `tools/kb/network.mjs:478:80` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S186 equivalent: — a selected T3 phrase passed nouns.has, so its noun lookup cannot fall back (classifier-5) |
| `tools/kb/network.mjs:492:60` | ConditionalExpression | "false" | Survived | not replayed | S187 equivalent: — undefined lookup in Map<string,string> already returns undefined; removing the explicit undefined arm changes no actor or source (classifier-5) |
| `tools/kb/network.mjs:503:89` | BlockStatement | "{}" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 52, ) | S188 specified: Payload clause — a simple T1 event retains event, actor and target literals alongside their role fields; payload no longer contains only the other consequent literals (classifier-5) |
| `tools/kb/network.mjs:504:37` | ConditionalExpression | "false" | Timeout | N: survived; N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 52, ) | S189 specified: Payload clause — consumed stays empty on a simple T1 event, so payload duplicates the event and role literals; the loop is finite, not a proven hang (classifier-5) |
| `tools/kb/network.mjs:504:49` | CallExpression | ";" | Timeout | N: survived; N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 52, ) | S190 specified: Payload clause — no head enters consumed; event and role literals remain in payload on a simple T1 event; no nonterminating loop introduced (classifier-5) |
| `tools/kb/network.mjs:506:22` | ArrowFunction | "() => undefined" | Timeout | N: survived; N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 63, ) | S191 specified: Payload clause — describe consumes no actor or target entity heads; a simple T1 event retains these role literals in payload; no loop changed (classifier-5) |
| `tools/kb/network.mjs:508:9` | ArrowFunction | "() => undefined" | Timeout | N: survived; N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 63, ) | S192 specified: Payload clause — describe's predicate consumes nothing; a T1 actor and target remain as duplicate entity payload; no loop changed (classifier-5) |
| `tools/kb/network.mjs:509:11` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 63, ) | S193 specified: Payload clause — a T1 actor and target entity/default-cardinality description stays payload instead of being consumed as the role description (classifier-5) |
| `tools/kb/network.mjs:509:14` | LogicalOperator | "head.args[1] && ''" | Timeout | N: survived; N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 63, ) | S194 specified: Payload clause — nonempty subject becomes empty string, so actor and target descriptions no longer match and remain payload; traversal still terminates (classifier-5) |
| `tools/kb/network.mjs:509:30` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S195 equivalent: — entity and cardinality heads have argument 1; absent-subject fallback is unreachable for well-formed clauses (classifier-5) |
| `tools/kb/network.mjs:510:12` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 63, ) | S196 specified: Payload clause — describe retains actor/target entity heads in a T1 occurrence, duplicating the resolved role nouns in payload (classifier-5) |
| `tools/kb/network.mjs:510:12` | LogicalOperator | "head.name === 'guideline_entity' && head.name === 'guideline" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 63, ) | S197 specified: Payload clause — a head cannot be both entity and cardinality; actor and target descriptions remain duplicate role payload (classifier-5) |
| `tools/kb/network.mjs:510:26` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 63, ) | S198 specified: Payload clause — entity heads cannot match the empty name; simple T1 actor and target descriptions remain payload (classifier-5) |
| `tools/kb/network.mjs:511:14` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 64, ) | S199 specified: Payload clause — default na,eq,1 cardinalities on the actor/target remain payload instead of being consumed with their role nouns (classifier-5) |
| `tools/kb/network.mjs:511:14` | ConditionalExpression | "true" | Survived | N+F: survived | S200 equivalent: the retained `head.args.slice(2).join(',') === 'na,eq,1'` admits only default cardinality among schema-admitted heads; replacing the predicate-name test changes no consumed literal or asset field (classifier-7; classifier-5 ruled specified) |
| `tools/kb/network.mjs:511:14` | EqualityOperator | "head.name !== 'guideline_cardinality'" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 64, ) | S201 specified: N6 — a role noun's na,eq,1 cardinality remains redundant payload; a different head with those final arguments can be consumed instead (classifier-5) |
| `tools/kb/network.mjs:511:28` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 64, ) | S202 specified: Payload clause — no cardinality head has the empty name; default actor/target cardinalities stay in payload (classifier-5) |
| `tools/kb/network.mjs:511:55` | MethodExpression | "head.args" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 64, ) | S203 specified: Payload clause — full arguments include context and referent, so default cardinality can never equal na,eq,1 and stays payload (classifier-5) |
| `tools/kb/network.mjs:511:79` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 64, ) | S204 specified: Payload clause — cardinality suffix na,eq,1 no longer equals the empty string, leaving role-default cardinalities in payload (classifier-5) |
| `tools/kb/network.mjs:511:88` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 64, ) | S205 specified: Payload clause — default na,eq,1 cardinality no longer matches the consumed default and remains duplicate role payload (classifier-5) |
| `tools/kb/network.mjs:513:9` | ArrowFunction | "() => undefined" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 52, ) | S206 specified: Payload clause — main event head remains in payload alongside its reading on a simple T1 occurrence (classifier-5) |
| `tools/kb/network.mjs:513:19` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 52, ) | S207 specified: Payload clause — disabling event consumption leaves the main event literal in payload rather than only the other consequent literals (classifier-5) |
| `tools/kb/network.mjs:513:33` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 52, ) | S208 specified: Payload clause — empty predicate name matches no event; the main event literal remains duplicate reading payload (classifier-5) |
| `tools/kb/network.mjs:513:57` | LogicalOperator | "head.args[1] && ''" | Timeout | N: survived; N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 52, ) | S209 specified: Payload clause — event subject maps to empty string and fails event.ref equality, retaining the main event in payload; no loop changed (classifier-5) |
| `tools/kb/network.mjs:513:73` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S210 equivalent: — event heads have argument 1, so this absent-subject fallback is unreachable (classifier-5) |
| `tools/kb/network.mjs:515:83` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S211 equivalent: — qualifier heads have argument 1; the fallback does not execute in the domain (classifier-5) |
| `tools/kb/network.mjs:516:47` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S212 equivalent: — qualifier words are argument 3 of well-formed qualifier/4, so the fallback never runs (classifier-5) |
| `tools/kb/network.mjs:517:9` | ArrowFunction | "() => undefined" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp05:3#1@ref(4): expected [ 553,) | S213 specified: Payload clause — a qualified event keeps its qualifier literal in payload even though that qualifier already forms the reading (classifier-5) |
| `tools/kb/network.mjs:517:19` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp05:3#1@ref(4): expected [ 553,) | S214 specified: Payload clause — qualifier consumption never runs; the main event's qualifier duplicates its reading in payload (classifier-5) |
| `tools/kb/network.mjs:517:33` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp05:3#1@ref(4): expected [ 553,) | S215 specified: Payload clause — no qualifier has the empty predicate name, so qualifier heads remain payload alongside the reading (classifier-5) |
| `tools/kb/network.mjs:517:61` | LogicalOperator | "head.args[1] && ''" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp05:3#1@ref(4): expected [ 553,) | S216 specified: Payload clause — qualifier event ref becomes empty string, so the already-rendered qualifier remains payload (classifier-5) |
| `tools/kb/network.mjs:517:77` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S217 equivalent: — qualifier/4 supplies argument 1; absent-subject fallback never executes (classifier-5) |
| `tools/kb/network.mjs:520:7` | ArrowFunction | "() => undefined" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 53, ) | S218 specified: Payload clause — argHead matches nothing; a simple T1 occurrence retains actor and target argument heads as duplicate role payload (classifier-5) |
| `tools/kb/network.mjs:521:7` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 53, ) | S219 specified: Payload clause — disabling argHead retains argument 1 and selected argument 2 in payload instead of consuming those role links (classifier-5) |
| `tools/kb/network.mjs:521:7` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [] to ) | S220 specified: N6 — own(argHead(1)) now consumes every owned head; an event's additional with-naloxone phrase and entity disappear from payload (classifier-5) |
| `tools/kb/network.mjs:521:7` | EqualityOperator | "head.name !== 'guideline_arg'" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 53, ) | S221 specified: Payload clause — argument heads no longer match argHead; actor and target links remain duplicate role payload (classifier-5) |
| `tools/kb/network.mjs:521:21` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 53, ) | S222 specified: Payload clause — empty predicate name disables argHead; T1 actor and target argument links remain payload (classifier-5) |
| `tools/kb/network.mjs:521:43` | LogicalOperator | "head.args[1] && ''" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 53, ) | S223 specified: Payload clause — argument event ref becomes empty string, so actor and target links no longer match and stay payload (classifier-5) |
| `tools/kb/network.mjs:521:59` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S224 equivalent: — guideline_arg/4 always supplies argument 1; this fallback is unreachable (classifier-5) |
| `tools/kb/network.mjs:524:5` | CallExpression | ";" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 53, ) | S225 specified: Payload clause — removing own(argHead(1)) leaves the actor argument literal in a simple event's payload alongside actor (classifier-5) |
| `tools/kb/network.mjs:525:9` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 63, ) | S226 specified: Payload clause — actor entity and its default cardinality stay payload when the actor description is never consumed (classifier-5) |
| `tools/kb/network.mjs:525:9` | ConditionalExpression | "true" | Survived | not replayed | S227 equivalent: — when actorRef is absent, describe(undefined) matches no normalized head subject; present actor refs behave unchanged (classifier-5) |
| `tools/kb/network.mjs:525:9` | EqualityOperator | "actorRef === undefined" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 63, ) | S228 specified: Payload clause — a present actor is no longer described/consumed; its entity and default cardinality remain duplicate actor payload (classifier-5) |
| `tools/kb/network.mjs:525:33` | CallExpression | ";" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 63, ) | S229 specified: Payload clause — omitting describe(actorRef) retains actor entity/default cardinality in payload rather than consuming its role description (classifier-5) |
| `tools/kb/network.mjs:533:9` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 54, ) | S230 specified: Payload clause — a selected T1 target's argument/entity description remains payload because chosen-role consumption is skipped (classifier-5) |
| `tools/kb/network.mjs:533:26` | BlockStatement | "{}" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 54, ) | S231 specified: Payload clause — the empty chosen block retains selected target description and link in payload on a T1 event (classifier-5) |
| `tools/kb/network.mjs:535:11` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 54, ) | S232 specified: Payload clause — a T1/T2 target leaves argument 2 in payload despite resolving that link into target/reading (classifier-5) |
| `tools/kb/network.mjs:535:11` | ConditionalExpression | "true" | Survived | not replayed | S233 equivalent: — extra own(argHead(2)) only runs for T3, whose definition requires no argument 2, so it consumes nothing extra (classifier-5) |
| `tools/kb/network.mjs:535:11` | EqualityOperator | "chosen.rule === 'T3'" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 54, ) | S234 specified: Payload clause — T1/T2 argument 2 is never consumed, while T3 has none; selected target link remains payload (classifier-5) |
| `tools/kb/network.mjs:535:27` | StringLiteral | "\"\"" | Survived | not replayed | S235 equivalent: — every chosen rule differs from empty string; the only extra consumption is T3 argument 2, which cannot exist (classifier-5) |
| `tools/kb/network.mjs:535:33` | CallExpression | ";" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 54, ) | S236 specified: Payload clause — removing own(argHead(2)) leaves a T1/T2 selected object link as duplicate role payload (classifier-5) |
| `tools/kb/network.mjs:536:11` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2061) | S237 specified: Payload clause — T2 property argument remains in payload although the property is already rendered in reading (classifier-5) |
| `tools/kb/network.mjs:536:11` | ConditionalExpression | "true" | Survived | not replayed | S238 equivalent: — T1's second is an entity, not a property; T3 has no second; the extra property consumption finds nothing (classifier-5) |
| `tools/kb/network.mjs:536:11` | ConditionalExpression | "true" | Survived | not replayed | S239 equivalent: — dropping the T2 check adds only T1 entity or T3 absent second, neither of which owns a property head to consume (classifier-5) |
| `tools/kb/network.mjs:536:11` | EqualityOperator | "chosen.rule !== 'T2'" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2061) | S240 specified: Payload clause — T2 no longer consumes its selected property literal, so payload duplicates the property's reading (classifier-5) |
| `tools/kb/network.mjs:536:11` | LogicalOperator | "chosen.rule === 'T2' \|\| second !== undefined" | Survived | not replayed | S241 equivalent: — T2 guarantees second; T1 adds no property head at its entity ref; T3 has no second and remains skipped (classifier-5) |
| `tools/kb/network.mjs:536:27` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2061) | S242 specified: Payload clause — no chosen target rule is empty; T2's selected property remains redundant payload (classifier-5) |
| `tools/kb/network.mjs:536:35` | ConditionalExpression | "true" | Survived | not replayed | S243 equivalent: — T2 can only be chosen when event.args.get(2) exists, so the removed definedness test is redundant (classifier-5) |
| `tools/kb/network.mjs:536:35` | EqualityOperator | "second === undefined" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2061) | S244 specified: Payload clause — T2 guarantees a defined second, so inverted test skips consuming its property and leaves redundant payload (classifier-5) |
| `tools/kb/network.mjs:536:57` | BlockStatement | "{}" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2061) | S245 specified: Payload clause — the empty T2 property-consumption block leaves the selected property's literal in payload alongside reading (classifier-5) |
| `tools/kb/network.mjs:537:13` | ArrowFunction | "() => undefined" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2061) | S246 specified: Payload clause — T2 own predicate matches no property; selected property duplicates its reading in payload (classifier-5) |
| `tools/kb/network.mjs:537:23` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2061) | S247 specified: Payload clause — T2 property consumption is disabled and the selected property remains redundant payload (classifier-5) |
| `tools/kb/network.mjs:537:23` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [] to ) | S248 specified: N6 — selecting T2 now consumes all owned heads, dropping an additional with-phrase or non-default quantity from payload (classifier-5) |
| `tools/kb/network.mjs:537:23` | EqualityOperator | "head.name !== 'guideline_property'" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2061) | S249 specified: Payload clause — selected T2 property is excluded from consumption and remains payload although reading already contains it (classifier-5) |
| `tools/kb/network.mjs:537:23` | LogicalOperator | "head.name === 'guideline_property' \|\| at(head.args[1] ?? '')" | Survived | N+F: killed (AssertionError: expected [ 'arg(ref(7),1,patient)', …(9) ] to deeply e) | S250 specified: N6 — a T2 main event with an embedded property's distinct ref consumes that embedded property too; its required parent payload loses it (classifier-5) |
| `tools/kb/network.mjs:537:37` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2061) | S251 specified: Payload clause — empty predicate name matches no selected T2 property, retaining it as duplicate reading payload (classifier-5) |
| `tools/kb/network.mjs:537:61` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: expected [ 'arg(ref(7),1,patient)', …(9) ] to deeply e) | S252 specified: N6 — a T2 main event owning an embedded event's other property now consumes both property heads, losing embedded payload (classifier-5) |
| `tools/kb/network.mjs:537:61` | EqualityOperator | "at(head.args[1] ?? '') !== second" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2061) | S253 specified: Payload clause — selected T2 property fails inverted referent equality and remains duplicate reading payload (classifier-5) |
| `tools/kb/network.mjs:537:64` | LogicalOperator | "head.args[1] && ''" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2061) | S254 specified: Payload clause — property ref becomes empty string, so selected T2 property is not consumed and remains payload (classifier-5) |
| `tools/kb/network.mjs:537:80` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S255 equivalent: — property/4 supplies argument 1; absent-subject fallback is unreachable (classifier-5) |
| `tools/kb/network.mjs:539:11` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2065) | S256 specified: Payload clause — T2/T3 selected complement phrase stays payload even though its object and preposition already form target/reading (classifier-5) |
| `tools/kb/network.mjs:539:11` | ConditionalExpression | "true" | Survived | not replayed | S257 equivalent: — the extra T1 branch has chosen.prep undefined; no well-formed phrase's prep equals undefined, so no extra head is consumed (classifier-5) |
| `tools/kb/network.mjs:539:11` | EqualityOperator | "chosen.rule === 'T1'" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2065) | S258 specified: Payload clause — T2/T3 complement phrases are never consumed; selected target/preposition links remain redundant payload (classifier-5) |
| `tools/kb/network.mjs:539:27` | StringLiteral | "\"\"" | Survived | not replayed | S259 equivalent: — every rule differs from empty string; extra T1 processing cannot match undefined chosen.prep (classifier-5) |
| `tools/kb/network.mjs:539:33` | BlockStatement | "{}" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2065) | S260 specified: Payload clause — empty complement-consumption block leaves T2/T3 selected phrases in payload beside the resolved target and reading (classifier-5) |
| `tools/kb/network.mjs:541:11` | ArrowFunction | "() => undefined" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2065) | S261 specified: Payload clause — the selected T2/T3 phrase is not consumed and remains duplicate role payload (classifier-5) |
| `tools/kb/network.mjs:542:13` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2065) | S262 specified: Payload clause — disabling selected-phrase matching retains the chosen T2/T3 complement in payload (classifier-5) |
| `tools/kb/network.mjs:542:13` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [] to ) | S263 specified: N6 — broad selected-phrase predicate consumes an embedded event's phrase sharing the selected prep, dropping that required parent payload (classifier-5) |
| `tools/kb/network.mjs:542:13` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [] to ) | S264 specified: N6 — dropping event/name restrictions consumes an embedded event's phrase to the same target with the same prep, losing required payload (classifier-5) |
| `tools/kb/network.mjs:542:13` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [] to ) | S265 equivalent: with the declared complement table, chosen.prep is `for`, `to`, `with`, `on`, `at`, `in` or `from`. No other schema head can match the remaining event-ref, object-ref and preposition slots: arg has a numeric position; preference/recurrence/frequency use referents; qualifier uses a class; interval/order use duration/within/after/before. Thus only pp can be consumed. (consultant-11; classifier-5 UNSURE) |
| `tools/kb/network.mjs:542:13` | EqualityOperator | "head.name !== 'guideline_pp'" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2065) | S266 specified: Payload clause — selected T2/T3 pp is excluded from consumption and stays payload alongside target and preposition reading (classifier-5) |
| `tools/kb/network.mjs:542:13` | LogicalOperator | "head.name === 'guideline_pp' && at(head.args[1] ?? '') === e" | Survived | N+F: killed (AssertionError: expected [ 'arg(ref(7),1,patient)', …(7) ] to deeply e) | S267 specified: N6 — the weakened conjunction admits another owned phrase with selected prep, including an embedded event's phrase, and consumes required payload (classifier-5) |
| `tools/kb/network.mjs:542:13` | LogicalOperator | "head.name === 'guideline_pp' && at(head.args[1] ?? '') === e" | Survived | N+F: killed (AssertionError: expected [ 'arg(ref(7),1,patient)', …(7) ] to deeply e) | S268 specified: N6 — weakened object/event conjunction consumes an embedded phrase sharing chosen target and prep; that phrase must remain parent payload (classifier-5) |
| `tools/kb/network.mjs:542:13` | LogicalOperator | "head.name === 'guideline_pp' \|\| at(head.args[1] ?? '') === e" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp24:1#1@ref(5): expected [ 2855) | S269 specified: N6 — an embedded pp with the selected object and prep now passes regardless of event ref and is wrongly consumed (classifier-5) |
| `tools/kb/network.mjs:542:27` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2065) | S270 specified: Payload clause — empty predicate name matches no selected pp; T2/T3 complement remains redundant role payload (classifier-5) |
| `tools/kb/network.mjs:543:13` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: expected [ 'arg(ref(7),1,patient)', …(9) ] to deeply e) | S271 specified: N6 — an embedded event's pp sharing target and prep is consumed after the event-ref restriction disappears, losing required payload (classifier-5) |
| `tools/kb/network.mjs:543:13` | EqualityOperator | "at(head.args[1] ?? '') !== event.ref" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2065) | S272 specified: Payload clause — selected event's pp fails inverted event-ref test and remains payload alongside target and reading (classifier-5) |
| `tools/kb/network.mjs:543:16` | LogicalOperator | "head.args[1] && ''" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2065) | S273 specified: Payload clause — selected pp's event ref becomes empty string and fails equality, retaining redundant selected-phrase payload (classifier-5) |
| `tools/kb/network.mjs:543:32` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S274 equivalent: — pp/4 supplies argument 1, so the absent-event fallback never executes (classifier-5) |
| `tools/kb/network.mjs:544:13` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: expected [ 'arg(ref(7),1,patient)', …(9) ] to deeply e) | S275 specified: N6 — a T2 event with two for phrases consumes both instead of only the selected target phrase; the other phrase disappears from payload (classifier-5) |
| `tools/kb/network.mjs:544:13` | EqualityOperator | "at(head.args[3] ?? '') !== chosen.ref" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2065) | S276 specified: Payload clause — selected T2/T3 pp fails inverted target-ref test and stays redundant payload (classifier-5) |
| `tools/kb/network.mjs:544:16` | LogicalOperator | "head.args[3] && ''" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2065) | S277 specified: Payload clause — chosen phrase object becomes empty string and cannot equal chosen.ref, so selected phrase remains payload (classifier-5) |
| `tools/kb/network.mjs:544:32` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S278 equivalent: — pp/4 always supplies argument 3, so the fallback is unreachable (classifier-5) |
| `tools/kb/network.mjs:545:13` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: expected [ 'arg(ref(7),1,patient)', …(9) ] to deeply e) | S279 specified: N6 — a T2 event's for and with phrases to the same object are both consumed; the nonselected with phrase is required payload (classifier-5) |
| `tools/kb/network.mjs:545:13` | EqualityOperator | "atomText(head.args[2] ?? '') !== chosen.prep" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2065) | S280 specified: Payload clause — selected complement prep fails inverted equality and its phrase stays payload alongside target and reading (classifier-5) |
| `tools/kb/network.mjs:545:22` | LogicalOperator | "head.args[2] && ''" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec02-imp14:5#1@ref(6): expected [ 2065) | S281 specified: Payload clause — chosen phrase prep becomes empty string, fails chosen.prep equality and leaves redundant selected-phrase payload (classifier-5) |
| `tools/kb/network.mjs:545:38` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S282 equivalent: — pp/4 always supplies its preposition at argument 2; the fallback never executes (classifier-5) |
| `tools/kb/network.mjs:548:7` | CallExpression | ";" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:3#1@ref(3): expected [ 65, ) | S283 specified: Payload clause — skipping describe(chosen.ref) leaves target entity/default cardinality as duplicate target payload on a T1/T2/T3 event (classifier-5) |
| `tools/kb/network.mjs:555:9` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: start: expected [ 'clinician' ] to deeply equal [ 'opi) | S284 specified: N5 S1–S4 — an event without a known actor noun has actor null; forcing actor non-null admits null as a concept and emits sources [null] instead of S2–S4 (classifier-5) |
| `tools/kb/network.mjs:567:32` | ConditionalExpression | "true" | Survived | not replayed | S285 equivalent: — SITUATIONS has string keys only; has(undefined) is false, so removing the definedness check admits no new situation (classifier-5) |
| `tools/kb/network.mjs:578:51` | StringLiteral | "\"\"" | Survived | not replayed | S286 equivalent: — valid operator walk reaches actual, then finds no operator whose child is actual and breaks; collected chain heads stay identical (classifier-5) |
| `tools/kb/network.mjs:578:63` | BlockStatement | "{}" | Timeout | N: hang | S287 hang: — modal event context never updates in the empty chain-walk body, so its non-actual loop condition remains true (classifier-5) |
| `tools/kb/network.mjs:579:43` | ConditionalExpression | "true" | Survived | not replayed | S288 equivalent: — a well-formed head subject matching a context box is its operator head, never an entity/event product ref; removing the name check selects the same box (classifier-5) |
| `tools/kb/network.mjs:579:78` | EqualityOperator | "at(h.args[1] ?? '') !== context" | Timeout | N: hang | S289 hang: — in a nested operator chain, the nonmatching inner box can be selected while at its outer context; assigning that same outer context repeats forever (classifier-5) |
| `tools/kb/network.mjs:579:94` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S290 equivalent: — operator/3 supplies child context at argument 1; absent-context fallback never runs (classifier-5) |
| `tools/kb/network.mjs:580:11` | ConditionalExpression | "false" | Timeout | N: survived | S291 equivalent: — chainOf already requires every non-actual context to have an operator and root, so box is never undefined here; removing the break changes no valid walk (classifier-5) |
| `tools/kb/network.mjs:580:11` | EqualityOperator | "box !== undefined" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: cdc2022-opioid-rec01-imp01:1#1@ref(6) ) | S292 specified: N9 — every valid modal context immediately breaks before collecting its operator; scope/date guards on that operator disappear from occurrence.guards; no loop added (classifier-5) |
| `tools/kb/network.mjs:581:7` | CallExpression | ";" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: cdc2022-opioid-rec01-imp01:1#1@ref(6) ) | S293 specified: N9 — chain still walks but collects no operator heads; deontic scope/date guards disappear from occurrence.guards; no nontermination introduced (classifier-5) |
| `tools/kb/network.mjs:582:20` | LogicalOperator | "box.args[0] && ''" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: cdc2022-opioid-rec01-imp04:4#1@ref(9) ) | S294 specified: N9 — nested modal event under a guarded should walks once then reaches empty context; the outer guard is omitted from occurrence.guards; finite walk (classifier-5) |
| `tools/kb/network.mjs:582:35` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S295 equivalent: — operator/3 supplies outer context at argument 0; fallback cannot run in a well-formed chain (classifier-5) |
| `tools/kb/network.mjs:584:21` | ArrayDeclaration | "[]" | Timeout | N: killed (AssertionError: expected [ 'network-identity:1#1@ref(3)', …(3) ] to ha) | S296 specified: N9 — empty guarded array emits null scope and supersession guards even on guarded should clauses; no loop altered (classifier-5) |
| `tools/kb/network.mjs:587:79` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: expected { scope: null, supersession: null } to deeply) | S297 specified: N9 — an unguarded owned head before a guarded operator makes find return null immediately, discarding the operator's supersession guard (classifier-5) |
| `tools/kb/network.mjs:602:16` | MethodExpression | "heads" | Timeout | N: survived; N+F: killed (AssertionError: cdc2022-opioid-rec01-imp01:1#1@ref(6): expected [ 52, ) | S298 specified: Payload clause — payload now contains every owned head, including the event and consumed actor/target links, rather than only the other literals; no loop altered (classifier-5) |
| `tools/kb/network.mjs:603:14` | MethodExpression | "[...new Set(heads.map(({ line }) => line))]" | Survived | not replayed | S299 open: — occurrence.lines retains the same unique clause lines in frame order; Asset fields requires every owned line but fixes no ordering (classifier-5) |
| `tools/kb/network.mjs:603:63` | ArrowFunction | "() => undefined" | Survived | not replayed | S300 open: — undefined sort comparator preserves input order; occurrence.lines still has the same unique owned lines and the contract fixes no line order (classifier-5) |
| `tools/kb/network.mjs:603:73` | ArithmeticOperator | "a + b" | Survived | not replayed | S301 open: — positive comparator can change occurrence.lines ordering but not membership; Asset fields does not prescribe that array's order (classifier-5) |
| `tools/kb/network.mjs:612:24` | Regex | "/^source\\('((?:[^']\|'')*)','((?:[^']\|'')*)'\\)/u" | Survived | not replayed | S302 equivalent: — a well-formed supersession source is exactly source(Law,URL), so removing the end anchor accepts no additional in-domain value (classifier-5) |
| `tools/kb/network.mjs:612:24` | Regex | "/source\\('((?:[^']\|'')*)','((?:[^']\|'')*)'\\)$/u" | Survived | not replayed | S303 equivalent: — well-formed supersession source starts at source(Law,URL); removing the start anchor changes neither captures nor acceptance in the domain (classifier-5) |
| `tools/kb/network.mjs:628:54` | BlockStatement | "{}" | Survived | N+F: killed (AssertionError: expected [ Array(492) ] to deeply equal [ Array(492) ]) | S304 specified: Asset fields — every documents[].kind and occurrences[].kind becomes undefined; any recommendation sentence shows the lost document kind (classifier-6) |
| `tools/kb/network.mjs:630:9` | ConditionalExpression | "false" | Survived | not replayed | S305 open: missing coverage section — removes the named refusal for an input without its document-kind metadata; no missing-kind policy is stated (classifier-6) |
| `tools/kb/network.mjs:630:52` | StringLiteral | "``" | NoCoverage | not replayed | S306 open: NetworkError prose — the missing-coverage error text changes, not a valid asset field (classifier-6) |
| `tools/kb/network.mjs:642:60` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S307 equivalent: a source matching SOURCE_PATTERN requires record.args[2]; the fallback still fails the pattern for a missing argument (classifier-6) |
| `tools/kb/network.mjs:643:11` | ConditionalExpression | "false" | Survived | not replayed | S308 open: malformed supersession refusal — null then fails when indexed instead of the named NetworkError; valid source records are unchanged (classifier-6) |
| `tools/kb/network.mjs:643:51` | StringLiteral | "``" | NoCoverage | not replayed | S309 open: NetworkError prose — unreadable-source error text is not an asset contract (classifier-6) |
| `tools/kb/network.mjs:645:28` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S310 equivalent: successful SOURCE_PATTERN always captures group 1, including an empty law; the fallback is unreachable (classifier-6) |
| `tools/kb/network.mjs:645:49` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: expected { law: 'Law of the Peoples Act', …(2) } to de) | S311 specified: N9 records — a supersession law containing a quoted apostrophe loses that apostrophe in occurrences[].superseded.law (classifier-6) |
| `tools/kb/network.mjs:646:28` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S312 equivalent: successful SOURCE_PATTERN always captures group 2, including an empty URL; the fallback is unreachable (classifier-6) |
| `tools/kb/network.mjs:646:49` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: expected { …(3) } to deeply equal { …(3) } at /home/et) | S313 specified: N9 records — an escaped apostrophe in a supersession URL is removed instead of decoded in occurrences[].superseded.url (classifier-6) |
| `tools/kb/network.mjs:657:41` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01:2: expected '' to be 'advice' // ) | S314 specified: Asset fields coverage.form — an ordinary event sentence retains empty form instead of advice (classifier-6) |
| `tools/kb/network.mjs:670:9` | ConditionalExpression | "false" | Survived | not replayed | S315 open: missing sentence marker — removes a named refusal before an undefined coverage row is accessed; well-formed marked sentences are unchanged (classifier-6) |
| `tools/kb/network.mjs:670:54` | StringLiteral | "``" | NoCoverage | not replayed | S316 open: NetworkError prose — no-marker diagnostic wording changes without changing a valid asset (classifier-6) |
| `tools/kb/network.mjs:673:21` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-s10-04:1: expected '' to be 'exclusion') | S317 specified: Coverage + buckets — a sentence with exclusion heads has coverage.form empty instead of exclusion (classifier-6) |
| `tools/kb/network.mjs:677:19` | MethodExpression | "[...new Set([...view.nouns.values()].filter(isConcept))]" | Survived | not replayed | S318 open: statement concept ordering — named concepts remain the same set; the contract fixes no statements[].concepts order (classifier-6) |
| `tools/kb/network.mjs:680:13` | StringLiteral | "``" | Survived | not replayed | S319 open: statement id spelling — statements[].id becomes empty; the contract specifies no statement-id construction or uniqueness predicate (classifier-6) |
| `tools/kb/network.mjs:680:42` | ConditionalExpression | "false" | Survived | not replayed | S320 open: statement id spelling — omits occurrence-key suffix; the prescribed occurrence keys and membership remain unchanged (classifier-6) |
| `tools/kb/network.mjs:680:42` | ConditionalExpression | "true" | Survived | not replayed | S321 open: statement id spelling — empty-key eventless statements gain an at-sign suffix; no statement-id syntax is prescribed (classifier-6) |
| `tools/kb/network.mjs:680:42` | EqualityOperator | "keys.length <= 0" | Survived | not replayed | S322 open: statement id spelling — reverses suffix selection without changing statement membership or concepts (classifier-6) |
| `tools/kb/network.mjs:680:42` | EqualityOperator | "keys.length >= 0" | Survived | not replayed | S323 open: statement id spelling — empty-key statements gain an at-sign suffix; the contract does not fix that format (classifier-6) |
| `tools/kb/network.mjs:680:60` | StringLiteral | "``" | Survived | not replayed | S324 open: statement id spelling — removes occurrence suffix text; no statement-id format is specified (classifier-6) |
| `tools/kb/network.mjs:680:74` | StringLiteral | "\"\"" | Survived | not replayed | S325 open: statement id spelling — changes the separator joining occurrence keys; occurrence membership remains intact (classifier-6) |
| `tools/kb/network.mjs:680:83` | StringLiteral | "\"Stryker was here!\"" | Survived | not replayed | S326 open: statement id spelling — changes the empty-key suffix only; no statement-id format is specified (classifier-6) |
| `tools/kb/network.mjs:685:19` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: expected [ { …(6) }, { …(6) } ] to deeply equal [ { …() | S327 specified: Asset fields statements.document — an eventless sentence naming no concepts loses its document attachment (classifier-6) |
| `tools/kb/network.mjs:685:19` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp05:3#1#statement@cdc2022-opioi) | S328 specified: Asset fields statements.document — a statement naming a concept also sets document, although it is set only when concepts is empty (classifier-6) |
| `tools/kb/network.mjs:685:19` | EqualityOperator | "concepts.length !== 0" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01-imp05:3#1#statement@cdc2022-opioi) | S329 specified: Asset fields statements.document — reverses the required empty-concepts document attachment for eventless statements (classifier-6) |
| `tools/kb/network.mjs:688:21` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec01:1: expected '' to be 'grade' // O) | S330 specified: Coverage + buckets grade — a grade copula receives empty coverage.form instead of grade (classifier-6) |
| `tools/kb/network.mjs:689:39` | ArrowFunction | "() => undefined" | Survived | N+F: killed (TypeError: Cannot read properties of undefined (reading 'name') at /ho) | S331 specified: Coverage + buckets grade — a recommendation grade copula yields undefined coverage.grades entries instead of its grade annotation (classifier-6) |
| `tools/kb/network.mjs:692:41` | ConditionalExpression | "true" | Survived | N+F: killed (NetworkError: network-eventless:1#1: line 4 belongs to no occurrence a) | S332 specified: Coverage + buckets eventless — a sentence with antecedent events but only entity heads skips its eventless statement; some now tests all events instead of consequent events (classifier-6) |
| `tools/kb/network.mjs:693:21` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-s29-03:5: expected '' to be 'eventless') | S333 specified: Coverage + buckets eventless — an entity-only sentence has empty coverage.form instead of eventless (classifier-6) |
| `tools/kb/network.mjs:694:18` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: cdc2022-opioid-s29-03:5#1#: expected 0 to be greater t) | S334 specified: Asset fields statements.form — an eventless sentence emits an empty statement form instead of eventless (classifier-6) |
| `tools/kb/network.mjs:694:31` | ArrayDeclaration | "[\"Stryker was here\"]" | Survived | N+F: killed (AssertionError: cdc2022-opioid-s29-03:5#1#eventless@Stryker was here: ) | S335 specified: N2 occurrence membership — an eventless statement claims a nonexistent occurrence key rather than an empty occurrences array (classifier-6) |
| `tools/kb/network.mjs:700:30` | ArrayDeclaration | "[\"Stryker was here\"]" | Survived | N+F: killed (AssertionError: expected [ { …(6) } ] to deeply equal [ { …(6) } ] at ) | S336 specified: Terms cycle fallback — a cyclic embedding emits a fallback statement referencing a nonexistent occurrence despite deriving none (classifier-6) |
| `tools/kb/network.mjs:710:87` | ArrowFunction | "() => undefined" | Survived | not replayed | S337 equivalent: every payload line is already in occurrence.lines from the same ownedHeads; dropping its duplicate contribution leaves the covered set unchanged (classifier-6) |
| `tools/kb/network.mjs:711:37` | ArrowFunction | "() => undefined" | Survived | not replayed | S338 open: orphan-head refusal — removes a completeness diagnostic for unowned consequent heads but changes no emitted fields on corpora whose heads are owned (classifier-6) |
| `tools/kb/network.mjs:711:57` | ConditionalExpression | "false" | Survived | not replayed | S339 open: orphan-head refusal — disables the same completeness diagnostic, with no replacement ownership or payload change (classifier-6) |
| `tools/kb/network.mjs:712:9` | ConditionalExpression | "false" | Timeout | N: survived | S340 open: orphan-head refusal — disables a diagnostic, not a loop; the Timeout alone proves neither a hang nor an asset-field change (classifier-6) |
| `tools/kb/network.mjs:712:54` | StringLiteral | "``" | NoCoverage | not replayed | S341 open: NetworkError prose — changes the orphan-head error text, not a valid asset field (classifier-6) |
| `tools/kb/network.mjs:715:7` | MethodExpression | "frame.heads" | Timeout | N: survived; N+F: survived | S342 equivalent: schema contexts are `actual` or context-role `box(B)`; non-operator heads have product/entity/event/quantity referents or document ids in argument 2, never a context box. Their extra map keys cannot overwrite the operator key read by `operators.get(event.context)`. (consultant-11; classifier-6 UNSURE) |
| `tools/kb/network.mjs:716:31` | ConditionalExpression | "true" | Survived | N+F: survived | S343 equivalent: broadening the operator map adds only non-context keys; a well-formed non-operator head cannot place `box(B)` in its referent slot. Event contexts still resolve to their original operator, so shared buckets and statements do not change. (consultant-11; classifier-6 UNSURE) |
| `tools/kb/network.mjs:717:56` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S344 equivalent: an admitted guideline_operator/3 has its context argument; this missing-argument fallback is unreachable for well-formed clauses (classifier-6) |
| `tools/kb/network.mjs:717:72` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S345 equivalent: an admitted guideline_operator/3 has its operator argument; its fallback is unreachable (classifier-6) |
| `tools/kb/network.mjs:722:11` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec04:9#1#shared@cdc2022-opioid-rec04:9) | S346 specified: N7 shared scope — a main event plus an embedded event in a may box now count as two mains; its occurrence changes from line to shared (classifier-6) |
| `tools/kb/network.mjs:723:65` | StringLiteral | "\"Stryker was here!\"" | Survived | not replayed | S347 equivalent: an unknown context yields a string outside SHARED_OPERATORS both before and after; known operators bypass the fallback (classifier-6) |
| `tools/kb/network.mjs:729:23` | MethodExpression | "projected" | Survived | N+F: killed (AssertionError: expected [ [ 'network-joint:2', …(1) ] ] to deeply equ) | S348 specified: N7 shared scope — a sentence with a joint may box and a separate main event attaches that unrelated event concept to the joint statements[].concepts (classifier-6) |
| `tools/kb/network.mjs:730:24` | MethodExpression | "[...new Set(members.flatMap(({ actor, target, sources }) => " | Survived | not replayed | S349 open: shared statement concept ordering — removing sort changes order only; the contract fixes no order for statements[].concepts (classifier-6) |
| `tools/kb/network.mjs:731:104` | ArrowFunction | "() => undefined" | Timeout | N: killed (AssertionError: expected [] to deeply equal [ 'chronic-pain', …(2) ] a) | S350 specified: N7 shared scope — all shared statements[].concepts become empty; a joint may claim loses its clinical concept attachments (classifier-6) |
| `tools/kb/network.mjs:731:111` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: cdc2022-opioid-rec10-imp13:1#1#shared@cdc2022-opioid-r) | S351 specified: Terms Concept — null actor or target survives the shared concept filter and can reach concepts[].id; a shared intransitive claim demonstrates it (classifier-6) |
| `tools/kb/network.mjs:738:22` | ConditionalExpression | "false" | Survived | not replayed | S352 equivalent: each occurrence is produced from one view.events event and preserves its ref as event; the lookup cannot be undefined (classifier-6) |
| `tools/kb/network.mjs:738:92` | StringLiteral | "\"Stryker was here!\"" | Survived | not replayed | S353 equivalent: a missing argument-2 referent has no noun under either fallback string in a well-formed referent map (classifier-6) |
| `tools/kb/network.mjs:739:26` | ConditionalExpression | "true" | Survived | not replayed | S354 equivalent: occurrencesOf only emits events present in this same view; event is always defined here (classifier-6) |
| `tools/kb/network.mjs:743:9` | OptionalChaining | "occurrence.actor.endsWith" | Survived | N+F: killed (TypeError: Cannot read properties of null (reading 'endsWith') at deri) | S355 specified: Roles Actor — a well-formed subject that is not an entity, such as a property subject, has actor null; this throws instead of projecting its statement (classifier-6) |
| `tools/kb/network.mjs:747:15` | ConditionalExpression | "true" | Survived | not replayed | S356 equivalent: the remaining some(source !== target) is false for empty sources, so removing the positive-length guard changes no bucket (classifier-6) |
| `tools/kb/network.mjs:747:15` | EqualityOperator | "occurrence.sources.length >= 0" | Survived | not replayed | S357 equivalent: every empty sources array fails the later some predicate; nonempty arrays pass both length tests (classifier-6) |
| `tools/kb/network.mjs:750:17` | MethodExpression | "occurrence.sources.every(source => source !== occurrence.tar" | Survived | not replayed | S358 equivalent: S2 removes target, S1 has one source, S3 has one source; no admitted occurrence has both equal and unequal sources, and the length guard excludes empty arrays (classifier-6) |
| `tools/kb/network.mjs:758:104` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S359 equivalent: the example bucket requires actor.endsWith to be true, so actor cannot be null and the fallback cannot run (classifier-6) |
| `tools/kb/network.mjs:758:118` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S360 equivalent: the example bucket requires second.endsWith to be true, so second cannot be undefined (classifier-6) |
| `tools/kb/network.mjs:772:18` | OptionalChaining | "coverage.get(`${occurrence.document}:${String(occurrence.sen" | Survived | not replayed | S361 equivalent: every occurrence was appended while processing its existing coverage record; the same document and sentence resolve it here (classifier-6) |
| `tools/kb/network.mjs:772:97` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S362 equivalent: every emitted occurrence has a coverage record with string text, including empty text; the nullish fallback is unreachable (classifier-6) |
| `tools/kb/network.mjs:777:74` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: line:488: expected false to be true // Object.is equal) | S363 specified: N9 guard metadata — dated advice keeps occurrences[].guards.supersession but its lines[].guarded or loops[].guarded becomes false (classifier-6) |
| `tools/kb/network.mjs:777:74` | ConditionalExpression | "true" | Survived | N+F: killed (AssertionError: line:1: expected true to be false // Object.is equalit) | S364 specified: N9 guard metadata — an undated unguarded claim has lines[].guarded or loops[].guarded true despite a null supersession guard (classifier-6) |
| `tools/kb/network.mjs:777:74` | EqualityOperator | "occurrence.guards.supersession === null" | Survived | N+F: killed (AssertionError: line:1: expected true to be false // Object.is equalit) | S365 specified: N9 guard metadata — inverts the guarded flag for both dated and undated occurrences (classifier-6) |
| `tools/kb/network.mjs:780:13` | ConditionalExpression | "false" | Timeout | N: survived | S366 equivalent: S1 and S3 supply one source; S2 removes the target; a line occurrence therefore has no source equal to its target to skip (classifier-6) |
| `tools/kb/network.mjs:783:61` | ArithmeticOperator | "lines.size - 1" | Survived | not replayed | S367 open: line id numbering — ids remain distinct for new lines but start at minus one; the contract fixes no line-id numbering (classifier-6) |
| `tools/kb/network.mjs:791:46` | StringLiteral | "``" | Survived | not replayed | S368 open: loop id spelling — all loop ids become empty; no loop-id syntax or uniqueness predicate is stated (classifier-6) |
| `tools/kb/network.mjs:791:61` | ArithmeticOperator | "loops.size - 1" | Survived | not replayed | S369 open: loop id numbering — new-loop ids remain distinct but start at minus one; no numeric base is prescribed (classifier-6) |
| `tools/kb/network.mjs:801:47` | BlockStatement | "{}" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: ) | S370 specified: N9 records — boundaries.conditions and boundaries.lines become empty despite the real bag's 12 exclusion records (classifier-6) |
| `tools/kb/network.mjs:802:9` | ConditionalExpression | "false" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: ) | S371 specified: N9 records — every clause enters boundaries.conditions, not just exclusion records; ordinary advice becomes a false boundary (classifier-6) |
| `tools/kb/network.mjs:802:9` | ConditionalExpression | "true" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: ) | S372 specified: N9 records — every clause is skipped, leaving no boundary conditions for the real exclusion records (classifier-6) |
| `tools/kb/network.mjs:802:9` | LogicalOperator | "site.predicate !== 'guideline_exclusion' && site.sentence ==" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: ) | S373 specified: N9 records — non-exclusion clauses with sentence numbers enter the conditions map and produce false boundaries (classifier-6) |
| `tools/kb/network.mjs:802:53` | ConditionalExpression | "false" | Survived | not replayed | S374 open: unmarked exclusion handling — permits a pre-marker exclusion into boundaries; g2.md defines sentence-level records and no policy for an exclusion outside any sentence (classifier-6) |
| `tools/kb/network.mjs:806:52` | StringLiteral | "\"Stryker was here!\"" | Survived | not replayed | S375 equivalent: this initial condition.id is never emitted; boundaryConditions recomputes id from sources[0] (classifier-6) |
| `tools/kb/network.mjs:806:62` | StringLiteral | "\"Stryker was here!\"" | Survived | not replayed | S376 equivalent: this initial condition.text is never emitted; boundaryConditions reads text from the chosen source sentence (classifier-6) |
| `tools/kb/network.mjs:809:30` | BlockStatement | "{}" | Survived | N+F: killed (AssertionError: expected [] to deeply equal [ Array(15) ] at /home/etu) | S377 specified: Coverage exclusion — boundaries.lines loses every condition-concept link because condition.concepts stays empty (classifier-6) |
| `tools/kb/network.mjs:810:33` | BlockStatement | "{}" | Survived | N+F: killed (AssertionError: expected [] to deeply equal [ Array(15) ] at /home/etu) | S378 specified: Coverage exclusion — no exclusion body literal is visited, so boundaries.lines lacks its concept sources (classifier-6) |
| `tools/kb/network.mjs:811:28` | CallExpression | ";" | Survived | N+F: killed (AssertionError: expected [ 'cdc2022-opioid-s10-04:1 age', …(8) ] to de) | S379 specified: Coverage exclusion — a condition with an entity inside negation-as-failure loses that entity's boundary line (classifier-6) |
| `tools/kb/network.mjs:812:18` | ConditionalExpression | "false" | Survived | N+F: killed (AssertionError: expected [] to deeply equal [ Array(15) ] at /home/etu) | S380 specified: Coverage exclusion — entity literals never contribute their concepts, leaving boundaries.lines empty (classifier-6) |
| `tools/kb/network.mjs:812:40` | StringLiteral | "\"\"" | Survived | N+F: killed (AssertionError: expected [] to deeply equal [ Array(15) ] at /home/etu) | S381 specified: Coverage exclusion — guideline_entity no longer matches the noun extractor, removing boundary concept lines (classifier-6) |
| `tools/kb/network.mjs:812:60` | BlockStatement | "{}" | Survived | N+F: killed (AssertionError: expected [] to deeply equal [ Array(15) ] at /home/etu) | S382 specified: Coverage exclusion — the entity branch records no nouns, removing boundary concept lines (classifier-6) |
| `tools/kb/network.mjs:813:57` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S383 equivalent: parseClauseSites enforces guideline_entity/4 arity in bodies, so args[2] always exists (classifier-6) |
| `tools/kb/network.mjs:814:15` | ConditionalExpression | "false" | Timeout | N: survived; N+F: killed (AssertionError: expected [] to deeply equal [ Array(15) ] at /home/etu) | S384 specified: Coverage exclusion — no body concept is retained, so the real exclusion conditions have no boundaries.lines (classifier-6) |
| `tools/kb/network.mjs:814:15` | LogicalOperator | "isConcept(noun) \|\| !condition.concepts.includes(noun)" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: patient false !== true at Module.N11 () | S385 specified: Terms Concept — an exclusion body mentioning patient now creates a patient boundary source, and repeated concept nouns also duplicate links (classifier-6) |
| `tools/kb/network.mjs:814:34` | BooleanLiteral | "condition.concepts.includes(noun)" | Timeout | N: survived; N+F: killed (AssertionError: expected [] to deeply equal [ Array(15) ] at /home/etu) | S386 specified: Coverage exclusion — concepts starts empty and only existing nouns may be appended, so no concept ever enters boundaries.lines (classifier-6) |
| `tools/kb/network.mjs:814:70` | CallExpression | ";" | Timeout | N: survived; N+F: killed (AssertionError: expected [] to deeply equal [ Array(15) ] at /home/etu) | S387 specified: Coverage exclusion — the noun push is removed, leaving no concept links for exclusions (classifier-6) |
| `tools/kb/network.mjs:818:5` | CallExpression | ";" | Timeout | N: survived; N+F: killed (AssertionError: expected [] to deeply equal [ Array(15) ] at /home/etu) | S388 specified: Coverage exclusion — canonical exclusion bodies are never traversed, so boundaries.lines is empty (classifier-6) |
| `tools/kb/network.mjs:822:5` | ConditionalExpression | "true" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-eq) | S389 specified: Asset fields coverage ordering — the comparator always returns minus one; a multi-sentence document is no longer sorted by document then sentence (classifier-6) |
| `tools/kb/network.mjs:822:5` | EqualityOperator | "a.document <= b.document" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-eq) | S390 specified: Asset fields coverage ordering — equal-document sentences compare minus one regardless of sentence number, reversing an ascending input run (classifier-6) |
| `tools/kb/network.mjs:822:5` | EqualityOperator | "a.document >= b.document" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-eq) | S391 specified: Asset fields coverage ordering — greater document ids compare before lesser ones, breaking the required document order (classifier-6) |
| `tools/kb/network.mjs:822:36` | ConditionalExpression | "false" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-eq) | S392 specified: Asset fields coverage ordering — for reversed file insertion order, distinct documents compare by sentence instead of document and can stay out of order (classifier-6) |
| `tools/kb/network.mjs:822:36` | ConditionalExpression | "true" | Timeout | N: survived; N+F: killed (AssertionError: expected [ 'a-doc:1', 'z-doc:10', 'z-doc:2' ] to deepl) | S393 specified: Asset fields coverage ordering — equal-document sentences always compare plus one and a reversed sentence-marker order is not sorted numerically (classifier-6) |
| `tools/kb/network.mjs:822:36` | EqualityOperator | "a.document <= b.document" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-eq) | S394 specified: Asset fields coverage ordering — after the first comparison fails, descending document pairs compare by sentence; equal documents also no longer compare numerically (classifier-6) |
| `tools/kb/network.mjs:822:36` | EqualityOperator | "a.document >= b.document" | Timeout | N: survived; N+F: killed (AssertionError: expected [ 'a-doc:1', 'z-doc:10', 'z-doc:2' ] to deepl) | S395 specified: Asset fields coverage ordering — equal-document pairs always compare plus one, leaving reversed sentence markers unsorted (classifier-6) |
| `tools/kb/network.mjs:822:66` | ArithmeticOperator | "a.sentence + b.sentence" | Timeout | N: survived; N+F: killed (AssertionError: expected [ 'a-doc:1', 'z-doc:10', 'z-doc:2' ] to deepl) | S396 specified: Asset fields coverage ordering — same-document sentences never compare negative; a corpus whose markers are inserted out of numeric order stays unsorted (classifier-6) |
| `tools/kb/network.mjs:823:30` | ArrayDeclaration | "[]" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: ) | S397 specified: N9 records — boundaryConditions becomes empty and no exclusion record is projected (classifier-6) |
| `tools/kb/network.mjs:823:30` | MethodExpression | "[...conditions.values()].map(condition => { const sources = " | Timeout | N: survived | S398 open: boundary condition ordering — removing the final sort preserves each condition and its sources; no boundaries.conditions ordering is fixed (classifier-6) |
| `tools/kb/network.mjs:825:23` | MethodExpression | "[...condition.sources]" | Timeout | N: survived | S399 open: boundary source ordering — chooses insertion-first rather than sorted-first source and its corresponding text; the contract only says first source, not a source order (classifier-6) |
| `tools/kb/network.mjs:827:18` | StringLiteral | "``" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: ) | S400 specified: Asset fields boundaries.conditions.id — an exclusion receives empty id rather than its first source's sentence key; its text lookup also fails (classifier-6) |
| `tools/kb/network.mjs:828:26` | LogicalOperator | "texts.get(id)?.text && ''" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: ) | S401 specified: N11 condition text — every nonempty exclusion sentence becomes empty boundaries.conditions[].text (classifier-6) |
| `tools/kb/network.mjs:828:26` | OptionalChaining | "texts.get(id).text" | Timeout | N: survived | S402 equivalent: a retained exclusion site has a sentence marker from parseClauseSites and therefore a sentenceTexts entry for that id (classifier-6) |
| `tools/kb/network.mjs:828:49` | StringLiteral | "\"Stryker was here!\"" | NoCoverage | not replayed | S403 equivalent: every retained exclusion source resolves its marked sentence text, so this nullish fallback is unreachable (classifier-6) |
| `tools/kb/network.mjs:828:72` | ArrayDeclaration | "[]" | Timeout | N: survived; N+F: killed (AssertionError: expected [] to deeply equal [ Array(15) ] at /home/etu) | S404 specified: Coverage exclusion — boundary condition concepts is emptied before line emission, so boundaries.lines loses every exclusion concept (classifier-6) |
| `tools/kb/network.mjs:828:72` | MethodExpression | "[...condition.concepts]" | Timeout | N: survived | S405 open: boundary concept ordering — removes sorting but retains the same concept-source links; their order is unspecified (classifier-6) |
| `tools/kb/network.mjs:830:11` | ArrowFunction | "() => undefined" | Timeout | N: survived | S406 open: boundary condition ordering — an undefined comparator result acts as equality, preserving all condition fields in insertion order; no condition ordering is prescribed (classifier-6) |
| `tools/kb/network.mjs:832:28` | ArrayDeclaration | "[]" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: concepts is empty at nonempty (/home/e) | S407 specified: Terms Concept and Asset fields — concepts[] becomes empty even when line endpoints name clinical concepts (classifier-6) |
| `tools/kb/network.mjs:833:8` | ArrayDeclaration | "[]" | Timeout | N: survived; N+F: killed (AssertionError: expected [ …(456) ] to deeply equal [ 'AUDIT-C', 'DAST) | S408 specified: Terms Concept and Asset fields — a corpus with a concept only at a line endpoint loses that concepts[] entry (classifier-6) |
| `tools/kb/network.mjs:833:60` | ArrayDeclaration | "[]" | Timeout | N: survived; N+F: killed (AssertionError: expected [ …(456) ] to deeply equal [ 'AUDIT-C', 'DAST) | S409 specified: Terms Concept and Asset fields — each line contributes no source or target nouns, so line-only concepts vanish from concepts[] (classifier-6) |
| `tools/kb/network.mjs:834:8` | ArrayDeclaration | "[]" | Timeout | N: survived; N+F: killed (AssertionError: expected [ 'AUDIT-C', 'DAST', …(1103) ] to deeply equa) | S410 specified: Terms Concept and Asset fields — a concept used only by a one-concept advice loop disappears from concepts[] (classifier-6) |
| `tools/kb/network.mjs:837:5` | StringLiteral | "\"\"" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: ) | S411 specified: Terms Concept — concepts[] gains id and label empty string, which is no KB entity noun; the boundary anchor recommendation is also absent unless supplied elsewhere (classifier-6) |
| `tools/kb/network.mjs:839:21` | ArrayDeclaration | "[]" | Timeout | N: survived; N+F: killed (AssertionError: expected [] to deeply equal [ Array(492) ] at /home/et) | S412 specified: Asset fields documents — documents[] becomes empty for a corpus containing clinical documents (classifier-6) |
| `tools/kb/network.mjs:839:21` | MethodExpression | "[...new Set([...texts.values()].map(({ document }) => docume" | Timeout | N: survived; N+F: killed (AssertionError: expected [ Array(492) ] to deeply equal [ Array(492) ]) | S413 specified: Asset fields documents ordering — two guideline directories can contain document z in the earlier directory and document a in the later one; path insertion order is not required id order without this sort (classifier-6) |
| `tools/kb/network.mjs:839:33` | ArrayDeclaration | "[]" | Timeout | N: survived; N+F: killed (AssertionError: expected [] to deeply equal [ Array(492) ] at /home/et) | S414 specified: Asset fields documents — an empty input to the document set drops every document from documents[] (classifier-6) |
| `tools/kb/network.mjs:843:30` | ArrowFunction | "() => undefined" | Timeout | N: survived; N+F: killed (TypeError: Cannot read properties of undefined (reading 'id') at /home) | S415 specified: Asset fields documents — entries become undefined instead of objects carrying document id and kind (classifier-6) |
| `tools/kb/network.mjs:843:39` | ObjectLiteral | "{}" | Timeout | N: survived; N+F: killed (AssertionError: expected [ {}, {}, {}, {}, {}, {}, {}, …(485) ] to dee) | S416 specified: Asset fields documents — every entry loses its required id and kind fields (classifier-6) |
| `tools/kb/network.mjs:844:15` | MethodExpression | "[...coverage.values()]" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-eq) | S417 specified: Asset fields coverage ordering — one file with well-formed sentence markers in reverse numeric order emits coverage in that order rather than by sentence (classifier-6) |
| `tools/kb/network.mjs:850:15` | ArrayDeclaration | "[]" | Timeout | N: killed (AssertionError [ERR_ASSERTION]: concepts is empty at nonempty (/home/e) | S418 specified: Asset fields concepts — concepts[] becomes empty although clinical line and loop endpoints remain (classifier-6) |
| `tools/kb/network.mjs:850:15` | MethodExpression | "[...concepts]" | Timeout | N: survived | S419 open: concept array ordering — preserves every id and readable label; the contract fixes no concepts[] ordering (classifier-6) |
| `tools/kb/network.mjs:850:40` | ArrowFunction | "() => undefined" | Timeout | N: killed (TypeError: Cannot read properties of undefined (reading 'id') at /home); N+F: killed (TypeError: Cannot read properties of undefined (reading 'id') at /home) | S420 specified: Asset fields concepts — every concept entry becomes undefined rather than its id and readable label (classifier-6) |
| `tools/kb/network.mjs:850:49` | ObjectLiteral | "{}" | Timeout | N: killed (TypeError: The "message" argument must be one of type string or functi); N+F: killed (AssertionError: expected [ undefined, undefined, …(1332) ] to deeply e) | S421 specified: Asset fields concepts — every concept entry loses id and hyphen-expanded label (classifier-6) |
| `tools/kb/network.mjs:854:70` | ObjectLiteral | "{}" | Timeout | N: killed (TypeError: Cannot read properties of undefined (reading 'map') at /hom); N+F: killed (TypeError: sources is not iterable at /home/eturkes/Projects/cnl-ckc-d) | S422 specified: N9 records — each boundary condition loses id, text and sources despite the exclusion records remaining in the bag (classifier-6) |
| `tools/kb/network.mjs:855:41` | ArrowFunction | "() => undefined" | Timeout | N: survived; N+F: killed (TypeError: Cannot read properties of undefined (reading 'source') at /) | S423 specified: Coverage exclusion — boundaries.lines receives undefined instead of concept-source links for each condition (classifier-6) |
| `tools/kb/network.mjs:855:80` | ArrowFunction | "() => undefined" | Timeout | N: survived; N+F: killed (TypeError: Cannot read properties of undefined (reading 'source') at /) | S424 specified: Coverage exclusion — each condition concept produces undefined in boundaries.lines instead of its condition/source object (classifier-6) |
| `tools/kb/network.mjs:855:93` | ObjectLiteral | "{}" | Timeout | N: survived; N+F: killed (AssertionError: expected [ 'AUDIT-C', 'DAST', …(1332) ] to deeply equa) | S425 specified: Asset fields boundaries.lines — each boundary line loses condition and source, so no clinical noun resolves its exclusion condition (classifier-6) |
| `tools/kb/network.mjs:860:16` | ArrowFunction | "() => undefined" | Survived | N+F: killed (AssertionError: expected { Object (input) } to deeply equal { …(3) } a) | S426 specified: Asset envelope — networkAsset produces undefined producer and tables digests on any corpus instead of sha256 hex strings (classifier-6) |
| `tools/kb/network.mjs:860:73` | StringLiteral | "\"\"" | NoCoverage | N+F: killed (Error: Digest method not supported at new Hash (node:internal/crypto/h) | S427 specified: Asset envelope — createHash receives an empty algorithm and networkAsset refuses every corpus instead of producing its required digest envelope (classifier-6) |
| `tools/kb/network.mjs:860:104` | StringLiteral | "\"\"" | NoCoverage | N+F: killed (AssertionError: expected { …(3) } to deeply equal { …(3) } at /home/et) | S428 specified: Asset envelope — digest no longer requests hex, so envelope producer/tables are buffers or encoding refusal rather than sha256 hex (classifier-6) |
| `tools/kb/network.mjs:868:47` | BlockStatement | "{}" | NoCoverage | N+F: killed (TypeError: Cannot read properties of undefined (reading 'path') at /ho) | S429 specified: Asset fields Producer API — networkAsset returns undefined instead of the path, serialized model bytes and stats for any valid corpus (classifier-6) |
| `tools/kb/network.mjs:869:16` | ArrowFunction | "() => undefined" | NoCoverage | N+F: killed (TypeError: The "list[0]" argument must be an instance of Buffer or Uin) | S430 specified: Asset envelope — the producer dependency reads return undefined and Buffer.concat refuses instead of digesting network.mjs and frames.mjs (classifier-6) |
| `tools/kb/network.mjs:870:20` | ObjectLiteral | "{}" | NoCoverage | N+F: killed (AssertionError: expected {} to deeply equal { …(3) } at /home/eturkes/) | S431 specified: Asset envelope — the serialized model has an empty envelope instead of input, producer and tables sha256 strings (classifier-6) |
| `tools/kb/network.mjs:872:36` | ArrayDeclaration | "[]" | NoCoverage | N+F: killed (AssertionError: expected { …(3) } to deeply equal { …(3) } at /home/et) | S432 specified: Asset envelope — producer hashes empty bytes rather than network.mjs plus frames.mjs, so code changes no longer bind its digest (classifier-6) |
| `tools/kb/network.mjs:872:42` | StringLiteral | "\"\"" | NoCoverage | N+F: survived | S433 equivalent: an empty relative URL resolves to the module file itself, exactly as `./network.mjs` does here; both read the same producer bytes, so the envelope digest computation is unchanged (classifier-7; classifier-6 ruled specified) |
| `tools/kb/network.mjs:872:65` | StringLiteral | "\"\"" | NoCoverage | N+F: killed (AssertionError: expected { …(3) } to deeply equal { …(3) } at /home/et) | S434 specified: Asset envelope — frames dependency read resolves to a directory and fails instead of binding the frames.mjs digest (classifier-6) |
| `tools/kb/network.mjs:873:25` | StringLiteral | "\"\"" | NoCoverage | N+F: killed (AssertionError: expected { …(3) } to deeply equal { …(3) } at /home/et) | S435 specified: Asset envelope — table read resolves to a directory and fails instead of producing the network-tables.mjs digest (classifier-6) |
| `tools/kb/network.mjs:876:10` | ObjectLiteral | "{}" | NoCoverage | N+F: killed (AssertionError: expected undefined to be 'graph/clinical-network.json') | S436 specified: Asset fields Producer API — networkAsset returns an empty object, omitting required path, bytes and stats (classifier-6) |
| `tools/kb/network.mjs:878:24` | StringLiteral | "``" | NoCoverage | N+F: killed (SyntaxError: Unexpected end of JSON input at JSON.parse (<anonymous>) ) | S437 specified: Asset fields Producer API — bytes is an empty buffer instead of the clinical-network JSON object (classifier-6) |
| `tools/kb/network.mjs:878:54` | StringLiteral | "\"\"" | NoCoverage | not replayed | S438 equivalent: Buffer.from treats an empty encoding string as its default UTF-8, the same encoding used before (classifier-6) |
| `tools/kb/network.mjs:879:12` | ObjectLiteral | "{}" | NoCoverage | not replayed | S439 open: stats contents — networkAsset still returns stats as an object; the contract names the wrapper member but states no required stats members or counts (classifier-6) |

## g3 — `tests/network-codebook.test.ts` over `classify` + `networkAsset` (`tools/kb/network.mjs:870-905`)

K1–K4 are written with the code; their credit is the kills below, beside the three `inv
network-codebook` firing inputs (`pnpm mutate "inv network-codebook"` → 3/3 killed). Commands, run
alone: `STRYKER_SUITE=tests/network-codebook.test.ts STRYKER_MUTATE='tools/kb/network.mjs:870-905'
pnpm stryker` → 54 mutants, 44 killed, 10 survived with tests run; the envelope survivors replayed
with F10's suite, `STRYKER_SUITE=tests/network-fields.test.ts
STRYKER_MUTATE='tools/kb/network.mjs:883-905' pnpm stryker` → 13 mutants, 12 killed, 1 survived.

| mutant | mutator | replacement | ruling |
| --- | --- | --- | --- |
| `tools/kb/network.mjs:872:77` | MethodExpression | `list` | open: the refusal names every offender instead of the first five — the contract asks for the offender by name, never the cut |
| `tools/kb/network.mjs:872:99` | StringLiteral | `""` | open: the name list's separator |
| `tools/kb/network.mjs:883:16` | ArrowFunction | `() => undefined` | specified: killed by F10 (envelope digests) |
| `tools/kb/network.mjs:883:104` | StringLiteral | `""` | specified: killed by F10 |
| `tools/kb/network.mjs:893:20` | ObjectLiteral | `{}` | specified: killed by F10 |
| `tools/kb/network.mjs:895:36` | ArrayDeclaration | `[]` | specified: killed by F10 |
| `tools/kb/network.mjs:895:42` | StringLiteral | `""` | equivalent: `new URL('', import.meta.url)` resolves to `network.mjs` itself, the same bytes |
| `tools/kb/network.mjs:895:65` | StringLiteral | `""` | specified: killed by F10 |
| `tools/kb/network.mjs:896:25` | StringLiteral | `""` | specified: killed by F10 |
| `tools/kb/network.mjs:897:27` | StringLiteral | `""` | specified: killed by F10 |

## g2r — `tests/network-fields.test.ts` + `tests/frames.test.ts` over the repaired readers

G2R-D1…D10 (blind, `tester-10`) are each RED at `60f2217` (`.agent/contracts/g2r.md` `## Red
witnesses`); that red is their credit. This run is g2r's D7: the lines replacing S170–S173's site,
under Stryker. Scope = the lines g2r wrote or rewrote: `tools/kb/network.mjs:55-67`
(`earlierNouns`), `:117-123` (the earlier-noun lookup in `viewOf`), `:444-479` (`ownedHeads`,
S170–S173's site), `tools/kb/frames.mjs:259-271` (`referent`), `:369-394` (head ids, `Deps`),
`tools/kb/provenance.mjs:464-483` (clause attribution). Commands, each run alone:

- `STRYKER_SUITE=tests/network-fields.test.ts STRYKER_MUTATE='tools/kb/network.mjs:55-67,tools/kb/network.mjs:117-123,tools/kb/network.mjs:444-479,tools/kb/frames.mjs:259-271,tools/kb/frames.mjs:369-394,tools/kb/provenance.mjs:464-483'
  pnpm stryker` → 236 mutants: 103 killed, 45 timed out, 5 survived with tests run, 15
  uncovered, 68 collection failures.
- `STRYKER_SUITE=tests/frames.test.ts STRYKER_MUTATE='tools/kb/frames.mjs:259-271,tools/kb/frames.mjs:369-394,tools/kb/provenance.mjs:464-483'
  pnpm stryker` → 116 of those mutants: 38 killed, 45 survived, 9 uncovered, 24 collection
  failures.
- **Union**, a mutant killed by either suite counting killed: 120 `Killed`; 64 collection failures
  in either suite (the mutant throws on the real bag at module scope — `## Collection failures`: no
  credit, no ruling); 52 alive.
- **A `Killed` is no kill until an assertion shows it.** 68 of the 120 rest on a vitest per-test
  timeout alone (F10 or a neighbour under four runners and an external load near 14), which Stryker
  reports `Killed`. Each was replayed like the alive ones; the other 52 each carry an assertion or
  producer error in at least one run.
- **Replay** (mutant written into the tree, the current suites on one thread, the file restored and
  proven byte-equal after each): the 52 alive under a 60 s wall → 20 killed (G2R-D1, D3, D4), 9 hang, 23 survived;
  the 68 timeout-only kills at `--testTimeout=30000` under a 120 s wall → 32 killed (first failing case
  G2R-D1 16, D2 7, D3 7, R08 2), 36 survived;
  those 36 again with `tests/network-projection.test.ts` (N1–N12) added → 36 survived. The 23 Stryker kills
  resting on a producer error or a refusal rather than an assertion (`Cannot read properties of
  null`, `reaches no root`, the codebook's unclassified concepts, a D3 refusal) replayed with all
  three suites: 23 of 23 held.
- **S170–S173** (`network.mjs:437:13` at g2, `:473:13` now): killed. Stryker credits F10; on replay
  each fails G2R-D2 alone (`expected [ { name: 'range', … } ] to deeply equal []`: the range enters
  the second main event's payload).
- **Rulings**, by `consultant-12`, a non-author of both suites and of the code: the 23 survivors
  and 9 hangs (r3, R01–R32: 7 `specified`, 14 `equivalent`, 2 `open`, 9 `hang`), then the 36 (r5,
  Q01–Q36: 4 `specified`, 29 `equivalent`, 3 `open`). R06's r3 `specified` rested on ground `Deps`,
  conditioned on the contract admitting them; README-dist defines `Deps` as referents (`g2r.md`
  schema facts), so MAIN re-ruled it `equivalent` and consultant-12 confirmed (r4). Every other
  `specified` mutant gained a case written from its ruling, which kills it on replay: G2R-R02, R08,
  R17, R18, R31, R32 (one each) and G2R-Q03 (Q03, Q04, Q05), G2R-Q26 (Q26) — MAIN's, never red at
  `60f2217`, credited by these kills alone. F10 failed beside R02 and R08 with a vitest
  `STACK_TRACE_ERROR` in one replay and passed alone under R02 (rc 0), as S147's did at g2: no
  credit rests on it.
- **Final, over the 236:** 114 killed (52 by the Stryker runs, 50 on replay by the D cases, 12 by
  the G2R-R and G2R-Q cases: 10 written for their mutant + R08's 2 replay kills), 64 collection failures, 9 hang, 49 alive — 44 `equivalent`, 5 `open` (R04, R05,
  Q08, Q09: g1 leaves the handling of a variant's inconsistent own `Deps` unspecified; Q23: g2r
  rules interval-following ownership for a range alone). Credit: 114 of 236.

| id | mutant | mutator | replacement | Stryker (fields / frames) | replay | ruling |
| --- | --- | --- | --- | --- | --- | --- |
| R01 | `tools/kb/frames.mjs:382:25-382:63` | OptionalChaining | `"decodeId(head.args[index] ?? '').deps"` | NoCoverage / Survived | survived | equivalent: this branch already decoded the corresponding canonical head argument as an older id; canonicalization preserves its argument position and id constructor. The original argument exists and decodeId cannot be null here, so removing optional chaining changes no admitted input. (consultant-12) |
| R02 | `tools/kb/frames.mjs:382:34-382:56` | LogicalOperator | `"head.args[index] && ''"` | NoCoverage / Survived | killed by G2R-R02 | specified: D10 — an older id with unbound source variable Z must name Z in its FrameError. For a present argument the replacement yields an empty string; decodeId returns null and the message names undefined instead. Assert the source-written variable, not only the word unbound. (consultant-12) |
| R03 | `tools/kb/frames.mjs:382:54-382:56` | StringLiteral | `"\"Stryker was here!\""` | NoCoverage / NoCoverage | survived | equivalent: the entries loop supplies an existing corresponding original head argument; no missing index can reach this nullish fallback. A schema call has its declared arity, and canonicalization does not remove arguments. (consultant-12) |
| R04 | `tools/kb/frames.mjs:390:57-392:8` | BlockStatement | `"{}"` | NoCoverage / NoCoverage | survived | open: g1 does not specify acceptance/refusal for two same-body heads carrying inconsistent own-sentence Skolem dependency lists. Valid compiled variants have a single antecedent dependency ordering; removing this extra consistency refusal is observable only on an inconsistent construction whose handling g1 leaves unstated. (consultant-12) |
| R05 | `tools/kb/frames.mjs:391:30-391:111` | StringLiteral | `""` | NoCoverage / NoCoverage | survived | open: g1 gives no required diagnostic for inconsistent same-variant own-sentence dependency lists. The mutant retains FrameError but empties that extra guard's message; this is not D10's separately specified unbound-older-variable diagnostic. (consultant-12) |
| R06 | `tools/kb/frames.mjs:264:95-264:98` | StringLiteral | `"\"\""` | Survived / Survived | survived | equivalent: README-dist defines `Deps` as the antecedent's top-level referents (`g2r.md` schema facts), never a data atom; each entry reads `V<n>`, `dep(k)`, `ref(N)`/`box(B)` or a nested `ref(N)@S<s>[…]`, so the separator-free join still splits one way (MAIN, re-ruling consultant-12's r3 `specified`, which it conditioned on ground Deps `[a,bc]`/`[ab,c]`; confirmed by consultant-12 r4) |
| R07 | `tools/kb/frames.mjs:266:7-266:26` | ConditionalExpression | `"true"` | Timeout / Survived | survived | equivalent: compiler own-frame Deps name antecedent top-level referent variables, never a data atom such as actual, should or a noun. For a non-id, non-variable term the unconditional indexOf therefore still returns -1 and returns the unchanged term; variable inputs already enter this branch. (consultant-12) |
| R08 | `tools/kb/frames.mjs:268:12-268:17` | ConditionalExpression | `"false"` | Timeout / NoCoverage | killed by G2R-R08 | specified: g1 Referents — a canonical box-local existential Vn absent from frame.deps keeps Vn. A frame with an antecedent modal/NAF box supplies this case; the mutant returns dep(-1), not the canonical variable. Assert referent(frame, Vn) directly. (consultant-12) |
| R09 | `tools/kb/frames.mjs:372:39-372:50` | ObjectLiteral | `"{}"` | Timeout / Survived | survived | equivalent: this renameBody return value and generated map VALUES are discarded. Missing next makes generated values Vundefined/VNaN, but the map KEYS still contain every original canonical body variable. The only consumer uses bound.has(dep), which is unchanged. (consultant-12) |
| R10 | `tools/kb/network.mjs:61:51-61:53` | StringLiteral | `"\"Stryker was here!\""` | NoCoverage | survived | equivalent: guideline_entity/4 always supplies its subject at args[1]; a framed head preserves the declared argument count. This fallback cannot run on an admitted entity head. (consultant-12) |
| R11 | `tools/kb/network.mjs:62:129-62:131` | StringLiteral | `"\"Stryker was here!\""` | NoCoverage | survived | equivalent: guideline_entity/4 always supplies its noun at args[2]. The replacement changes only an unreachable missing-noun fallback, not any noun in the admitted schema. (consultant-12) |
| R12 | `tools/kb/network.mjs:462:125-462:127` | StringLiteral | `"\"Stryker was here!\""` | NoCoverage | survived | equivalent: the filtered heads are guideline_interval/6, whose quantity is always args[3]. A missing fourth argument is refused by the schema-arity reader before ownership runs. (consultant-12) |
| R13 | `tools/kb/network.mjs:467:38-467:40` | StringLiteral | `"\"Stryker was here!\""` | NoCoverage | survived | equivalent: every head reaching ownedHeads supplies a subject at args[1]. One-argument exclusion records are removed into records; schema/document headers carry no sentence; evaluation_date is run context, not a document head. The missing-subject fallback is unreachable here. (consultant-12) |
| R14 | `tools/kb/network.mjs:62:11-62:39` | ConditionalExpression | `"true"` | Timeout | survived | equivalent: unconditional indexing can add dep/variable/qualified-older keys, but lookups require exactly document:ref(N)@S<s>. A newly added non-bare-ref key cannot have that form or overwrite a real key. The helper's incidental extra key count is not a contracted output. (consultant-12) |
| R15 | `tools/kb/network.mjs:62:11-62:29` | Regex | `"/ref\\([0-9]+\\)$/u"` | Timeout | survived | equivalent: an entity-head subject reads as a bare own ref(N), a qualified older ref ending in ], or an antecedent/canonical variable. Removing the start anchor introduces no additional suffix-only ref(N) match among those admitted referent forms. (consultant-12) |
| R16 | `tools/kb/network.mjs:62:11-62:29` | Regex | `"/^ref\\([0-9]+\\)/u"` | Timeout | survived | equivalent: removing the end anchor also admits qualified older refs, but the FULL ref string, not the regex match, is used in the key. Such keys end in ]@S<current> and are never queried by the exact document:ref(N)@S<origin> lookup. Bare-own-ref entries stay unchanged. (consultant-12) |
| R17 | `tools/kb/network.mjs:120:21-120:50` | Regex | `"/(ref\\([0-9]+\\)@S[0-9]+)\\[/u"` | Timeout | killed by G2R-R17 | specified: g2 eventless statement concepts — S1 introduces ref(1), noun pain; S2 introduces only the opaque quoted noun 'prefix-ref(1)@S1[' and cites no older id. The unanchored search finds a token inside that DATA atom, imports pain under the data-atom key, and wrongly attaches S2's statement to pain. Expect only S2's actual noun on that statement. (consultant-12) |
| R18 | `tools/kb/network.mjs:120:21-120:50` | Regex | `"/^(ref\\([0-9]+\\)@S[0-9])\\[/u"` | Timeout | killed by G2R-R18 | specified: D3/D4 — introduce the older entity in sentence 10 and cite it from sentence 11. The mutant's one-digit origin-sentence regex cannot match ref(k)@S10[...], so the payload loses the origin noun and T1 loses the older target. (consultant-12) |
| R19 | `tools/kb/network.mjs:121:20-121:58` | ConditionalExpression | `"true"` | Timeout | survived | equivalent: with a real citation, any noun already present for that SAME older referent equals its origin noun under the contract; rewriting the same map key with the same noun changes neither value nor order. Without a citation, the extra lookup is document:undefined, a key earlierNouns never generates. (consultant-12) |
| R20 | `tools/kb/network.mjs:121:20-121:58` | LogicalOperator | `"cited !== undefined \\|\\| !nouns.has(ref)"` | Timeout | survived | equivalent: the OR broadening adds only lookups for uncited terms (document:undefined, never present) or for already-known cited refs (same origin noun, same map key). Neither changes the contracted view/model. (consultant-12) |
| R21 | `tools/kb/network.mjs:121:20-121:39` | ConditionalExpression | `"true"` | Timeout | survived | equivalent: dropping only the cited-presence check can query document:undefined when a non-citation lacks a noun. earlierNouns emits only document:ref(N)@S<s> keys, so that query returns undefined and the following noun guard inserts nothing. (consultant-12) |
| R22 | `tools/kb/network.mjs:448:33-456:4` | BlockStatement | `"{}"` | Timeout | hang (60 s wall) | hang: the first fixed-point loop has initial grew=true and no increment expression; replacing its whole body removes the only reset, so it never exits, even with no embedding parents. Replay reached the 60 s wall. (consultant-12) |
| R23 | `tools/kb/network.mjs:449:12-449:17` | BooleanLiteral | `"true"` | Timeout | hang (60 s wall) | hang: resetting grew to true prevents the first fixed-point loop from reaching false, even with an empty parent map. Replay reached the 60 s wall. (consultant-12) |
| R24 | `tools/kb/network.mjs:451:11-451:49` | ConditionalExpression | `"true"` | Timeout | hang (60 s wall) | hang: on a frame with an embedding parent, the unconditional branch sets grew=true on every pass, including after the child is already owned. No fixed point is possible; the recorded replay reached the wall. (consultant-12) |
| R25 | `tools/kb/network.mjs:451:11-451:49` | LogicalOperator | `"owned.has(parent) \\|\\| !owned.has(child)"` | Timeout | hang (60 s wall) | hang: once a genuine parent is owned, the OR condition stays true even after its child is owned. The loop continually sets grew=true on that edge. Frames with a reachable embedding therefore never finish; replay reached the wall. (consultant-12) |
| R26 | `tools/kb/network.mjs:452:9-452:26` | CallExpression | `";"` | Timeout | hang (60 s wall) | hang: deleting owned.add(child) leaves a reachable child unowned forever. Its parent guard stays true and sets grew=true on every pass. The replay's 60 s wall confirms nontermination on the supplied corpus. (consultant-12) |
| R27 | `tools/kb/network.mjs:463:33-476:4` | BlockStatement | `"{}"` | Timeout | hang (60 s wall) | hang: the second fixed-point loop begins with grew=true; an empty body never resets it and the for-loop has no increment expression. It loops forever before returning any owned heads. (consultant-12) |
| R28 | `tools/kb/network.mjs:464:12-464:17` | BooleanLiteral | `"true"` | Timeout | hang (60 s wall) | hang: the second loop explicitly resets grew to true, so even a pass adding no head cannot terminate it. The recorded replay reached the wall. (consultant-12) |
| R29 | `tools/kb/network.mjs:466:11-466:24` | ConditionalExpression | `"false"` | Timeout | hang (60 s wall) | hang: with out.has(head) forced false, an already-added eligible head is processed again on every pass. Set insertion is idempotent but grew=true is repeated, preventing termination whenever an occurrence owns its event head. (consultant-12) |
| R30 | `tools/kb/network.mjs:469:7-469:21` | CallExpression | `";"` | Timeout | hang (60 s wall) | hang: removing out.add(head) leaves the eligible event head absent from out. Every pass finds and processes it again and sets grew=true, so the second fixed-point loop never finishes. (consultant-12) |
| R31 | `tools/kb/provenance.mjs:481:43-481:53` | ArithmeticOperator | `"offset - 1"` | NoCoverage / Survived | killed by G2R-R31 | specified: D5 — put an offending id on a known physical clause line N and assert that exact line in prolog-sentence. The mutation reports N-2, not N; merely asserting that some line number appears misses this named-refusal contract. (consultant-12) |
| R32 | `tools/kb/provenance.mjs:472:7-472:79` | Regex | `"/'\\$guideline_id'\\((context\\|product\\|witness),'([^']+)',([1-9][^0-9]*),/gu"` | Timeout / Survived | killed by G2R-R32 | specified: D5 — a sentence-9 head citing a later product id from sentence 10, or a foreign-document id with cited sentence 10, must be refused. The non-digit tail cannot consume a multi-digit cited sentence, so the regex skips that offending id and the required validation never runs. (consultant-12) |

The 36 timeout-only kills left alive by the replay (r5):

| id | mutant | mutator | replacement | Stryker | replay | ruling |
| --- | --- | --- | --- | --- | --- | --- |
| Q01 | `tools/kb/frames.mjs:263:9-263:39` | ConditionalExpression | `"true"` | F10 (timeout) | survived | equivalent: the mutated span is ONLY id.document === frame.document, not the whole own-id condition. Authored id terms belong to their source document, and D5 validates head ids before framing; the sentence comparison remains, so earlier ids still keep their origin and Deps. (consultant-12) |
| Q02 | `tools/kb/frames.mjs:378:26-378:55` | ConditionalExpression | `"false"` | F10 (timeout) | survived | equivalent: only the own-sentence skip is removed; the null-id skip remains. An own id's Deps are its antecedent top-level variables, all present in the same canonical body, so the extra free-variable scan finds none. Older ids still receive their existing D10 check. (consultant-12) |
| Q03 | `tools/kb/frames.mjs:387:35-387:86` | ConditionalExpression | `"true"` | F10 (timeout) | killed by G2R-Q03 | specified: D3 + D8 — an ACTUAL-context conditional range head lists an older Low with empty Deps BEFORE its own High with the current nonempty body Deps. Taking the first id chooses the older empty list instead of the current vector; after another head establishes the current vector it throws Skolem-deps-differ. Expect a successful frame with its own Deps and a retained range. (consultant-12) |
| Q04 | `tools/kb/frames.mjs:387:35-387:86` | LogicalOperator | `"id.sentence === site.sentence \|\| id.deps.length > 0"` | F10 (timeout) | killed by G2R-Q03 | specified: D3 + D8 + D9 — use an actual-context range whose first id is older Low with Deps [A], followed by own High with Deps [A,B], with both variables bound in the citing body. OR admits the older nonempty list first, corrupting frame.deps or throwing on the other own heads. Expect only the citing sentence's own vector. (consultant-12) |
| Q05 | `tools/kb/frames.mjs:387:35-387:64` | ConditionalExpression | `"true"` | F10 (timeout) | killed by G2R-Q03 | specified: D3 + D8 + D9 — the same first-older, nonempty [A] versus own [A,B] range-head case observes dropping the sentence restriction. Nonempty alone is insufficient: the chosen vector must belong to the citing sentence. Both A and B occur in its body, so D10 does not exclude the case. (consultant-12) |
| Q06 | `tools/kb/frames.mjs:387:68-387:86` | ConditionalExpression | `"true"` | F10 (timeout) | survived | equivalent: the own-sentence filter remains. In a well-formed variant its own generated ids share the same antecedent Deps; they are all empty for a root fact or share the nonempty rule vector. Selecting an empty own list in the root case merely writes the already-empty frame.deps. (consultant-12) |
| Q07 | `tools/kb/frames.mjs:387:68-387:86` | EqualityOperator | `"id.deps.length >= 0"` | F10 (timeout) | survived | equivalent: array length >= 0 is always true, so this is Q06's removal of only the nonempty check. The sentence filter still excludes every older vector; root own lists stay empty and rule own lists carry the same current-body vector. (consultant-12) |
| Q08 | `tools/kb/frames.mjs:389:11-389:34` | ConditionalExpression | `"true"` | F10 (timeout) | survived | open: always overwriting frame.deps changes only how inconsistent same-variant own dependency lists are handled; valid variants repeatedly assign the same vector. g1 leaves rejection/first-versus-last selection for the malformed inconsistent case unspecified, as with the prior guard rulings R04/R05. (consultant-12) |
| Q09 | `tools/kb/frames.mjs:390:16-390:55` | ConditionalExpression | `"false"` | F10 (timeout) | survived | open: forcing the differing-Deps guard false changes the refusal of inconsistent own lists, which g1 does not specify. Valid variants have one antecedent dependency vector, so the guard is false already; the malformed case retains its earlier R04 open disposition. (consultant-12) |
| Q10 | `tools/kb/network.mjs:446:24-446:99` | MethodExpression | `"view.events"` | F10 (timeout) | survived | equivalent: main additionally contains body and embedded events. Reachable embedded descendants are seeded into owned first; body event refs are dep/local-variable/qualified-older tokens, not a new bare product ref that this expansion can block. The widened earlier-id domain does not alter that distinction. (consultant-12) |
| Q11 | `tools/kb/network.mjs:446:43-446:98` | ArrowFunction | `"() => undefined"` | F10 (timeout) | survived | equivalent: the false-valued filter callback empties main. In the schema, later argument slots reached by ownership contain participant/property/quantity/anchor refs, not another own main-event identity; earlier references remain qualified and fail the bare-ref expansion. Removing that main guard therefore changes no owned head. (consultant-12) |
| Q12 | `tools/kb/network.mjs:446:62-446:98` | ConditionalExpression | `"true"` | F10 (timeout) | survived | equivalent: the true filter includes all events. Added embedded refs are already seeded when reachable; added body refs cannot match the bare ref(N) expansion. Every original main event stays protected, so the owned closure is unchanged. (consultant-12) |
| Q13 | `tools/kb/network.mjs:446:62-446:98` | ConditionalExpression | `"false"` | F10 (timeout) | survived | equivalent: the false filter empties main, but the schema supplies no outgoing participant/phrase/time/preference slot naming a different current main event. Earlier-id arguments add only qualified tokens, which still fail the bare-ref guard. (consultant-12) |
| Q14 | `tools/kb/network.mjs:446:62-446:98` | LogicalOperator | `"side === 'head' \|\| !parents.has(ref)"` | F10 (timeout) | survived | equivalent: the OR filter adds embedded heads and eligible body events. Reachable embedded refs already belong to owned; body refs remain non-bare. These extra main-set members cannot block a newly reachable bare participant/quantity ref. (consultant-12) |
| Q15 | `tools/kb/network.mjs:446:62-446:77` | ConditionalExpression | `"true"` | F10 (timeout) | survived | equivalent: only the side check becomes true; the parent exclusion remains. This adds body events to main, whose dep/local-variable/qualified-older refs are never candidates for the bare ref(N) insertion, while retaining the same original main heads. (consultant-12) |
| Q16 | `tools/kb/network.mjs:446:71-446:77` | StringLiteral | `"\"\""` | F10 (timeout) | survived | equivalent: neither head nor body side equals the empty string, so main becomes empty. Another current main-event id is not reachable through the schema's later participant/annotation slots, and earlier ids remain excluded by their qualified token form. (consultant-12) |
| Q17 | `tools/kb/network.mjs:446:62-446:77` | EqualityOperator | `"side !== 'head'"` | F10 (timeout) | survived | equivalent: main contains body events instead of main heads. Body dep/local-variable/qualified-older refs cannot block the bare-ref expansion, while removing the original main guard cannot add a different current main event through the schema's participant/annotation slots. (consultant-12) |
| Q18 | `tools/kb/network.mjs:446:81-446:98` | BooleanLiteral | `"parents.has(ref)"` | F10 (timeout) | survived | equivalent: main contains embedded head events instead of main heads. Reachable embedded descendants are seeded before expansion; unrelated event identities are not outgoing participant/annotation values, so neither the added embedded protection nor the missing main protection changes the closure. Earlier refs remain non-bare. (consultant-12) |
| Q19 | `tools/kb/network.mjs:446:104-446:120` | ArrowFunction | `"() => undefined"` | F10 (timeout) | survived | equivalent: the map produces undefined rather than event-ref strings, so main.has(ref) is false for every real string token. This only removes main protection; the schema does not expose a different current main-event identity in the later slots the closure follows, and qualified older ids still fail the bare-ref guard. (consultant-12) |
| Q20 | `tools/kb/network.mjs:457:17-457:85` | MethodExpression | `"view.frame.heads"` | F10 (timeout) | survived | equivalent: adding operator heads cannot make them owned. Their subject is a context box, while owned is seeded with event refs and grows through bare product refs; the range exception also tests the head name. A box therefore cannot enter out. (consultant-12) |
| Q21 | `tools/kb/network.mjs:457:55-457:84` | ConditionalExpression | `"true"` | F10 (timeout) | survived | equivalent: the true filter adds only the previously excluded operator heads. Their box subjects never belong to owned and cannot qualify for the range-only interval exception, so payloads and owned clause lines remain unchanged. (consultant-12) |
| Q22 | `tools/kb/network.mjs:457:64-457:84` | StringLiteral | `"\"\""` | F10 (timeout) | survived | equivalent: no schema predicate has an empty name, so this includes all heads, like Q20/Q21. The additional operator heads name box subjects, not an owned event/product ref or a range Low eligible for the exception. (consultant-12) |
| Q23 | `tools/kb/network.mjs:468:32-468:63` | ConditionalExpression | `"true"` | F10 (timeout) | survived | open: the only extra case is a NON-range head whose subject is an inherited/older quantity named by an owned interval. g2r declares interval-following ownership for ranges, not an admission/attachment rule for such additional quantity-subject heads. No schema-admitted extra head is established here; if one is admitted, N6 could instead expose a pristine refusal that this mutant improves. Record that domain/attachment behavior as open, not a kill or a proven equivalence from the current bag. (consultant-12) |
| Q24 | `tools/kb/network.mjs:471:25-471:43` | MethodExpression | `"head.args"` | F10 (timeout) | survived | equivalent: the added context argument is actual or a box and fails the bare-ref test. Ordinary head subjects are already owned. A range admitted via its interval can have an unowned Low, but an inherited/older Low is dep(k)/qualified and still fails that test; a fresh product Low was already reached from the owned interval. (consultant-12) |
| Q25 | `tools/kb/network.mjs:473:13-473:31` | Regex | `"/ref\\([0-9]+\\)$/u"` | F10 (timeout) | survived | equivalent: removing only the start anchor admits no extra ownership candidate. Current ids read exactly ref(N); older ids end in ], body refs are dep(k)/Vn, and opaque atoms that contain parentheses retain their Prolog quotes at this step. None has an extra prefix yet ends in a bare ref(N). (consultant-12) |
| Q26 | `tools/kb/network.mjs:473:13-473:31` | Regex | `"/^ref\\([0-9]+\\)/u"` | F10 (timeout) | killed by G2R-Q26 | specified: D2 + D8 — take S1's range-Low quantity into S2, where wait has its interval and a separate count event names the SAME older Low as ordinary arg2, with no interval. The prefix regex admits ref(k)@S1[...] into count's owned set; the range then enters count's payload through owned.has(low), although only wait owns the interval. Expect the range only under wait. This changes the old g2 equivalent ruling in the widened domain. (consultant-12) |
| Q27 | `tools/kb/network.mjs:473:65-473:100` | ConditionalExpression | `"true"` | F10 (timeout) | survived | equivalent: removing main-event protection does not remove the bare-ref or already-owned checks. Schema later slots name participant/property/quantity/plain-anchor/preference refs, not a different current main-event id. Earlier references remain qualified and cannot pass the unchanged bare-ref regex. (consultant-12) |
| Q28 | `tools/kb/network.mjs:473:65-473:82` | ConditionalExpression | `"false"` | F10 (timeout) | survived | equivalent: event.ref is seeded into owned before expansion. At this condition !owned.has(ref) already holds, so ref === event.ref is necessarily false; replacing that redundant disjunct with false changes nothing, including for earlier-id arguments. (consultant-12) |
| Q29 | `tools/kb/network.mjs:473:65-473:82` | EqualityOperator | `"ref !== event.ref"` | F10 (timeout) | survived | equivalent: a newly admitted ref already differs from the seeded event.ref, so the replacement makes this disjunction true and only removes main protection. A different own main-event identity is not reachable through the schema's outgoing participant/annotation slots; older tokens still fail the bare-ref check. (consultant-12) |
| Q30 | `tools/kb/provenance.mjs:465:7-465:85` | ConditionalExpression | `"false"` | F10 (timeout) | survived | equivalent: both metadata facts precede the first sentence marker in every compiler document. The file marker resets sentence to null, so returning sentence rather than explicit null for either header yields the same clause site. Other predicate sites are unchanged. (consultant-12) |
| Q31 | `tools/kb/provenance.mjs:465:7-465:85` | LogicalOperator | `"head.name === 'guideline_schema_version' && head.name === 'guideline_document'"` | F10 (timeout) | survived | equivalent: one head name cannot be both metadata predicate names, so AND makes this condition false, the same as Q30. The schema/document records still occur before any % S marker and therefore still receive null from sentence. (consultant-12) |
| Q32 | `tools/kb/provenance.mjs:465:7-465:47` | ConditionalExpression | `"false"` | F10 (timeout) | survived | equivalent: only the schema-version special case is removed. That record precedes the first % S block, so sentence is already null; the document-record special case remains and all sentence clauses retain their prior value. (consultant-12) |
| Q33 | `tools/kb/provenance.mjs:465:21-465:47` | StringLiteral | `"\"\""` | F10 (timeout) | survived | equivalent: no head name equals the empty string, so this removes only the schema-version special case. Its mandated position before every sentence block means the fallback sentence value is already null. No sentence-owned clause changes. (consultant-12) |
| Q34 | `tools/kb/provenance.mjs:465:51-465:85` | ConditionalExpression | `"false"` | F10 (timeout) | survived | equivalent: only the document-record special case is removed. That record follows the schema-version header and still precedes the first sentence marker, so returning sentence gives null just as before; the schema-version branch remains. (consultant-12) |
| Q35 | `tools/kb/provenance.mjs:465:65-465:85` | StringLiteral | `"\"\""` | F10 (timeout) | survived | equivalent: the impossible empty predicate name removes the document-record special case, like Q34. The compiler's header order guarantees sentence=null at that point, so the clause-site metadata is identical. (consultant-12) |
| Q36 | `tools/kb/provenance.mjs:477:9-477:26` | ConditionalExpression | `"false"` | F10 (timeout) | survived | equivalent: every id matched by this regex has a positive decimal cited sentence. If sentence is null, the following citedSentence > sentence comparison already compares that positive number with 0 and refuses it. Without a matched id the check is not entered. Removing the explicit null disjunct therefore changes no refusal. (consultant-12) |

## g4i — `tests/layout-budget-layers.dom.test.ts` over `tools/layout-budget/p1.mjs`

27 of the 30 red-first cases are RED at `wip/g4i-red` `75491ed` (`.agent/contracts/g4i.md` `## Red
witnesses`); the four cases added after it (a non-layer context, no instanced methods on WebGL 1, the
spans, a lost context) pin P1 behaviour that already passed and are credited by the full run below.
Base-green L1 + both L6 alone: `STRYKER_SUITE=tests/layout-budget-layers.dom.test.ts
STRYKER_MUTATE=tools/layout-budget/p1.mjs STRYKER_TESTNAME='L1 |L6 ' pnpm stryker` → 71 killed.
Full suite: `STRYKER_SUITE=tests/layout-budget-layers.dom.test.ts STRYKER_MUTATE=tools/layout-budget/p1.mjs
pnpm stryker` → 243 killed, 1 timeout (`35:7` the place cache's `set` dropped: L7's property run
re-walks the DOM per draw), 7 survived. MAIN's readings; the ruling by a non-author is owed (review GI-3):

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| Y1 | `tools/layout-budget/p1.mjs:14:14` | BooleanLiteral | `true` | survived | equivalent: every callback sets `tick = false` before it runs, so the initial value is never read |
| Y2 | `tools/layout-budget/p1.mjs:33:9` | ConditionalExpression | `true` | survived → killed | specified (consultant-17, non-author): P1 finds each canvas's role once (`g4.md` P1, D2), so the per-call recomputation is a contract breach; `D2 each canvas role is found once` kills it (10 `#canvas` lookups for 2 frames, against 2) |
| Y3 | `tools/layout-budget/p1.mjs:41:20` | ArrayDeclaration | `["Stryker was here"]` | survived | equivalent: a junk registry entry has no `canvas` or `context`; `placeOf(undefined)` is null and `some` never matches it, so every reader skips it |
| Y4 | `tools/layout-budget/p1.mjs:112:126` | OptionalChaining | `context.getContextAttributes()` | survived | equivalent in Chromium: every 2D and WebGL context has the method |
| Y5 | `tools/layout-budget/p1.mjs:116:11` | ConditionalExpression | `true` | survived | equivalent: a 2D context reports no `preserveDrawingBuffer`, so the layer test before it never decides |
| Y6 | `tools/layout-budget/p1.mjs:136:22` | OptionalChaining | `geometry[0].parentElement` | survived | equivalent: the branch runs only with a geometry canvas present |
| Y7 | `tools/layout-budget/p1.mjs:171:16` | EqualityOperator | `performance.now() <= until` | survived | equivalent within the clock's resolution: the spin lasts one tick longer |

Non-author ruling (consultant-17, `.scratch/agents/consultant-17.md`, adopted): Y1, Y3, Y4, Y5 and Y6 equivalent, as read
above. Y2 specified → its missing case added. Y7 = behaviour the contract leaves open: the spin must reach its planted
duration and record its real length (`g4.md` B2 controls), never stop at the first clock reading past it, so one more
clock quantum is admitted; recorded, no case. Lead beside Y2: a graph canvas moved out of the host while still
connected keeps its cached role and stays in the gate, against W4 ("a layer whose canvas left the host leaves the
gate") — a harness change, queued for k3u with its red-first case.

## g4h — the spike-check harness suites over `tools/layout-budget/`

Suites: `tests/layout-budget-fidelity.test.ts` over `fidelity.mjs` + `png.mjs`,
`tests/layout-budget-arms.test.ts` over `arms.mjs`, `tests/layout-budget-select.test.ts` over `select.mjs`,
`c2.mjs` and `stats.mjs` `slotCounts`. Their red-first cases sit in `.agent/contracts/g4d.md` `## Red
witnesses (g4h)`; every case green from birth takes its credit here.

The fidelity suite ran by source region. One run over both files instruments 1,767 mutants and the
rasterizer then runs about 18 times slower, so cases pass their own timeouts in the dry run; and a first
staged run under `STRYKER_TESTNAME` read 760 mutants as timeouts, void: the config's pattern switched off
Stryker's per-mutant case filter (`.agent/spec.md` `Tasks` skf). So: the whole suite, the per-mutant filter
in force, one region of top-level declarations a run —
`STRYKER_SUITE=tests/layout-budget-fidelity.test.ts STRYKER_MUTATE=tools/layout-budget/<file>.mjs:<a>-<b>
pnpm stryker` on the holding branch `wip/g4h-harness` at the harness bytes of `cc199f3` (the region
runs' lines below). 19 regions hold 1,648 mutants: 1,185 killed, 407 survived, 34 timeout, 17 uncovered, 5
killed by a case's own timeout. The other 119 (pieceSdf 33, gridOf 64, gridCoverage 22) sit in three
regions whose dry run failed under instrumentation; the narrowed runs `stryker-core2` and `stryker-core3`
are their credit. Every one of the 1,767 has a result.

Then the triage, region by region, on `wip/g4h-png-tests` (the tree named per section): a survivor the
contract specifies became a case (F32–F50, two rows of S16 and S17), green from birth unless it found a
defect; a narrowed run over the region on that tree — `STRYKER_TESTNAME='<cases> '` beside the two
variables above, under the repaired filter — credits the new cases. A function unchanged since its region
run keeps that run's whole-suite result: a narrowed run's further survivors there are artefacts of its case
set. Two defects came out of it, each closed red-first (`.agent/contracts/g4d.md`): the gold's curve reached
past its butt ends (F37), and a solid pixel whose index held no colour read as matching (F43).

Standards: a mutant that only ends at the wall (`timeout`, a hang) stays uncredited, and so does a kill by
a case's own timeout; a mutant under which no test completed (a collection failure) is never credited.
`equivalent` = no input in the function's domain tells the two apart; `open` = the contract leaves it open,
or the reading awaits its ruling; `specified → F<n>` = that case now kills it. MAIN's readings — the cases'
author; consultant-16 (non-author, review GI-5, `.scratch/agents/consultant-16.md`) ruled all 101: it agrees on 93;
H32, H61, H83, H87 (open) and H78, H79 (equivalent) are specified → F51–F55 (k3u), each kill shown in `## k3u`;
H23 and H99 read open. A row's last cell carries the ruling where it differs.

### png.mjs 1–90 — whole-suite region run: 174 killed, 3 timeout, 17 survived, 4 uncovered; after F32 + F33 (narrowed 'F(1|2|32|33) '): 198 mutants, 187 killed, 3 timeout, 8 survived

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| H1 | png.mjs:13:10 paeth | EqualityOperator | `pa <= pb` → `pa < pb` | survived | equivalent: pa = pb with a ≠ b forces a + b = 2c, so pc = 0 and c wins under either form |
| H2 | png.mjs:30:9 decodePng | EqualityOperator | `at + 8 > bytes.length` → `>=` | survived | open: differs only for a file cut inside IEND's CRC, which the reader never reads |
| H3 | png.mjs:59:21 decodePng | EqualityOperator | `i < stride` → `<=` | survived | equivalent: the extra step reads the next row's filter byte and writes that row's first byte, which the row's own pass overwrites before any read; past the last row the read is undefined → 0 and the write is dropped |
| H4 | png.mjs:61:17 decodePng | ConditionalExpression, EqualityOperator | `y > 0` → `true`, `>=` | survived ×2 | equivalent: at y = 0 the row above reads index < 0 of a typed array, undefined → 0, the same value the guard gives |
| H5 | png.mjs:62:17 decodePng | ConditionalExpression, EqualityOperator | `y > 0` → `true`, `>=` | survived ×2 | equivalent: as 61:17 (the upper-left byte) |
| H6 | png.mjs:82:19 decodePng | EqualityOperator | `p < width * height` → `<=` | survived | equivalent: the extra pixel reads undefined → 0 and writes past the output's end, which a typed array drops |
| H7 | png.mjs:29:12 decodePng | BlockStatement | chunk walk's body → `{}` | timeout | hang: `at` never advances |
| H8 | png.mjs:59:33 decodePng | UpdateOperator | `i++` → `i--` | timeout | hang |
| H9 | png.mjs:82:39 decodePng | UpdateOperator | `p++` → `p--` | timeout | hang |

### fidelity.mjs 1–89 — region run: 64 killed, 2 timeout, 17 survived; after F35 (narrowed 'F(34|35) ' over 14–52): the 12 specified syntheticScene mutants killed

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| H10 | fidelity.mjs:15:20, 15:33 syntheticScene | ObjectLiteral, StringLiteral | `{ synthetic: 'g4d-k3' }` → `{}`, `'g4d-k3'` → `""` | survived ×2 | open: the contract asks that the two envelopes agree (F35) and names no content |
| H11 | fidelity.mjs:26:18 syntheticScene | StringLiteral | `'r'` → `""` | survived | open: a synthetic line's reading is never drawn |
| H12 | fidelity.mjs:36:27 syntheticScene | StringLiteral | `'synthetic'` → `""` | survived | open: the layout digest of a synthetic scene is read by nothing |
| H13 | fidelity.mjs:84:36 coverage | EqualityOperator | `Math.abs(n) <= s.h` → `<` | survived | open: differs only for a sample centre exactly on the stroke's long edge, a set of zero area |
| H14 | fidelity.mjs:81:32, 82:34 coverage | UpdateOperator | `i++` → `i--`, `j++` → `j--` | timeout ×2 | hang |

### fidelity.mjs 90–181 — region run: 129 killed, 3 timeout, 6 survived; after F34 + F36: strokeFaults' two bounds and the slab window's far end killed

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| H15 | fidelity.mjs:93:19 alphaOf | EqualityOperator | `k < 3` → `k <= 3` | survived | equivalent for three-channel colours: the fourth term is (0 − 0)·0 |
| H16 | fidelity.mjs:125:11 slabs | EqualityOperator | `t < t0` → `t <= t0` | survived | open: a pixel centre exactly on the window's near end leaves the measured and the gold sum alike |
| H17 | fidelity.mjs:128:11 slabs | EqualityOperator | `Math.abs(n) > s.h + 3` → `>=` | survived | open: a pixel centre exactly on the tube's rim (half-width + 3 px) holds no gold coverage; whether the rim itself is in the tube Q2 leaves open |
| H18 | fidelity.mjs:93:26 alphaOf | UpdateOperator | `k++` → `k--` | timeout | hang |
| H19 | fidelity.mjs:120:39, 121:40 slabs | UpdateOperator | `py++` → `py--`, `px++` → `px--` | timeout ×2 | hang |

### fidelity.mjs 182–286 (curve expectLine legalFans) — region run: 175 killed, 5 timeout, 26 survived, 2 uncovered

curve's rows are STALE (the function changed in 3d765fe + c21cf67): its nine survivors were `start: k === 0`
and `end: k === n − 1` (every form: no case read a curve's butt ends — the hole behind the gold defect F37
closed) and the two `a − 2c` signs (F42). Their credit = stryker-core2 + stryker-core3 below.

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| H20 | expectLine 211:7, 211:9 ×2, 211:43 | Conditional, Equality, String | the zero-length refusal | survived ×3, uncovered | specified → F40 |
| H21 | expectLine 236:14 | ObjectLiteral | `tangent` → `{}` | survived | specified → F40 |
| H22 | expectLine 216:18 | ArithmeticOperator | `2 * bend * side` → `/ side` | survived | equivalent: side is ±1 |
| H23 | expectLine 218:14 | ConditionalExpression | `bend === 0` → `false` | survived | equivalent: a straight line's control point is its chord's middle, so the control-to-tip direction is the chord — consultant-16: open (the reverse visible chord of an occluded short line; R6 leaves its direction open) |
| H24 | legalFans 268:14 ×3, 268:38, 270:11 | Conditional, Logical, ArrayDeclaration | the walk's closing count check | survived ×4, uncovered | equivalent: the prune two lines below keeps both counts within their totals and the lengths sum to n |
| H25 | legalFans 276:11, 276:23 ×2, 276:40 | Conditional, Logical | the middle-offset guard | survived ×4 | equivalent: magnitude 0 occurs once, so neither direction can take two |
| H26 | legalFans 277:11 (`f.length + toForward > forward` → false), 277:11 +→−, 277:45 +→− | Conditional, Arithmetic | half of the prune | survived ×3 | equivalent in results: the closing count check drops what the prune lets through |
| H27 | legalFans 277:11 ×2 (whole prune → false, ‖ → &&), 277:45 → false | Conditional, Logical | the prune | timeout ×3 | the walk of a 26-line fan without its prune does not end: uncredited |
| H28 | legalFans 255:26, 273:49 | UpdateOperator | `k++` → `k--`, `toForward++` → `--` | timeout ×2 | hang |

### fidelity.mjs 287–569 — region runs: boxSdf 26/26, sdf 14/14, atomSdf 5/5 killed; pieceSdf, gridOf, gridCoverage: the dry run failed under instrumentation (their credit = the narrowed runs stryker-core2 + stryker-core3 below)

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| H29 | polygonSdf 332:9, 332:21 | EqualityOperator | `a.y > y` → `>=`, `b.y > y` → `>=` | survived ×2 | specified → F39 (killed in stryker-core2) |
| H30 | polygonSdf 332:32 | EqualityOperator | `x < …` → `x >= …` | survived | equivalent: a closed ring crosses a line an even number of times, so crossings to the left have the parity of those to the right |
| H31 | polygonSdf 332:32 | EqualityOperator | `x < …` → `x <= …` | survived | open: a point exactly on an edge |
| H32 | bounds 370–378 (15) + 371:13 | Conditional, String, Arithmetic, Array | the stroke/curve arm and its ± h pad | survived ×15, uncovered | open: reached through the mixed-pair box of k3-scene alone, whose 6 px margin and 2 px slack absorb a half width — consultant-16: specified → F55 (bounds hold the visible contour; the stroke/curve arm, its pad, polygon + disk) → killed |
| H33 | CHUNK 398:15 | ArithmeticOperator | `4 * CELL` → `4 / CELL` | survived | equivalent in results: a filing granularity |
| H34 | runBoxes 412–436 (36) | various | clip edges dropped, chunk boxes grown | survived | equivalent in results: each files a stretch under more cells than it needs (`region !== undefined` → false, an edge pair → [], the `undefined` guards, n and u0/u1 forms that only grow a box) |
| H35 | runBoxes 415:12, 417:12 | ArithmeticOperator | `region.right + pad` → `− pad`, `region.bottom + pad` → `− pad` | survived ×2 | specified → F38 (killed in stryker-core2) |
| H36 | runBoxes 421:13 `q < 0` → `<=`, 425:7 `t0 > t1` → `>=` | EqualityOperator | | survived ×2 | 421:13 specified → F38 (the exact-distance rows); 425:7 open: a run touching the window at one point |
| H37 | runBoxes 422:30, 423:17, 429:26 | MethodExpression, UpdateOperator | | timeout ×3 | hang (a box without end) |
| H38 | atomsOf 451:7, 451:18 | Conditional, String | `p.kind === 'stroke'` → false | survived ×2 | equivalent in results: the stroke then files under its whole bounds |
| H39 | atomsOf 459–463 (18) | Conditional, Logical, Equality, Arithmetic | the polygon/disk cull | survived | `→ false` forms equivalent in results (nothing culled); `region.<edge> ∓ reach` and the `<`/`>` forms specified → F38 (killed in stryker-core2) |
| H40 | solidsOf 548:20, 549:22 | EqualityOperator | `py < height` → `<=`, `px < width` → `<=` | survived ×2 | equivalent: the extra write lands on the next row's first pixel, rewritten by that row, or past the array |
| H41 | solidsOf 550:17 | ArithmeticOperator | `px + offset.x` → `−` | survived | specified → F41 (killed in stryker-core2) |
| H42 | solidsOf 555:13 | EqualityOperator | `Math.abs(d) <= 1` → `< 1` | survived | open: a pixel centre exactly 1 px from a contour; K3 says "outside a 1-px band" |
| H43 | solidsOf 559:13 | EqualityOperator | `d < 0` → `d <= 0` | survived | equivalent: d = 0 is already in the band |
| H44 | solidsOf 548:33, 549:34 | UpdateOperator | `py++` → `--`, `px++` → `--` | timeout ×2 | hang |

unionCoverage (383–395, 27 survivors, no caller): dead code, removed in c21cf67.
Collection failures (`static: true`, no test completed — e.g. curve 190:44 in the narrowed run): split them
with tools/mutation/survivors.mjs before counting; never credited.

### fidelity.mjs 570–649 (FAN_EVIDENCE solidMatch solidMisses standing) — region run: 64 killed, 3 timeout, 28 survived, 4 uncovered; after F43 (red c948820, fix eca291d) + F44 (narrowed 'F(16|43|44) ' over 570–640 on eca291d): 92 killed, 2 timeout, 5 survived, 3 uncovered

FOUND: solidMatch compared against NaN when the colour table lacked the solid's index, and `NaN > band` is
false, so such a pixel read as matching (fail-open; no caller passes such a table). Fixed fail-closed
(`!(… <= band)`); red F43 (expected 6, received 2). No case called solidMisses before F43.

| id | site (lines of eca291d) | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| H45 | solidMatch 579:35 | ArrayDeclaration | `[]` → `["Stryker was here"]` | survived | equivalent: either fallback reads NaN on each channel, a miss |
| H46 | solidMisses 596:19, standing 621:19, 626:23 | EqualityOperator | `<` → `<=` on the three loop bounds | survived ×3 | equivalent: the extra step reads undefined → −1 (skipped), or an inner loop of no step |
| H47 | standing 629:33 | ConditionalExpression | `wa === wb` → false | survived | equivalent: the pixel then adds matches(p, wa) − matches(p, wb) = 0 |
| H48 | solidMisses 597:30, standing 627:28, 628:28 | UnaryOperator | `?? -1` → `?? +1` | uncovered ×3 | unreachable: the index is below the map's length |
| H49 | solidMisses 596:37, standing 626:37 | UpdateOperator | `p++` → `p--` | timeout ×2 | hang |
| H50 | (region run, before F43/F44) solidMatch `c < 3` → `<=`, `> band` → `>=`; solidMisses' whole count (9); standing's skip rule (11), `b[p] ?? -1` → `&&`, `net <= -FAN_EVIDENCE` → `<`, the cycle rule (2) | | | survived → killed | specified → F43 (count, 1-code bound, exemption, a solid without a colour), F44 (one-sided ink, band and exempt pixels, ±FAN_EVIDENCE, the cycle) |

### fidelity.mjs 650–742 (bandCheck bandFaults faultKey) — region run: 74 killed, 4 timeout, 51 survived, 2 uncovered; after F45 + F46 (narrowed 'F(8|45|46) ' over 651–743 on 767b173): 113 killed, 3 timeout, 13 survived, 2 uncovered

| id | site (lines of 767b173) | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| H51 | bandCheck 667:20 | EqualityOperator | `py < image.height` → `<=` | survived | equivalent: the extra row reads undefined → −1, skipped |
| H52 | bandCheck 674:20, 675:21 | ConditionalExpression | `index === 0` → false (colour, label) | survived ×2 | equivalent: `groups[-1]` and `names[-1]` are undefined, so both fall back to the background |
| H53 | bandCheck 674:40 | OptionalChaining | `groups[index - 1]?.colour` → `.colour` | survived | equivalent: a solid index above 0 always names a group |
| H54 | bandCheck 672:54, 675:71 | UnaryOperator, StringLiteral | the two fallbacks | uncovered ×2 | unreachable (index inside the map; a group always has a name) |
| H55 | faultKey 729:14 ×2, 730:14 ×2, 731:14 ×2, 732:14 ×2 | Regex | each pattern without its `^`, or without its `$` | survived ×8 | equivalent on the checker's fault vocabulary (F46 lists it): no fault holds a pattern after a prefix, and none holds a line break |
| H56 | faultKey 731:14 | Regex | `labels(?: (…))?` → the kind required | survived | open: no fault reads plain `labels: …`; the `?` is unused |
| H57 | bandCheck 667:39, 668:40, 679:30 | UpdateOperator | `py++`, `px++`, `c++` → `--` | timeout ×3 | hang |
| H58 | (region run, before F45/F46) the +1-code bound `error > BOUNDS.band` → `>=`; `px <= image.width` (column 0 counted twice); every offset sign in off/worstAt/first/by; the worst reading (5); `solid += 1`; the 4096 cap (4); the unnamed group's label; bandFaults' filter by solid (2); faultKey's split, tip forms (4), repeat/capture (4) | | | survived → killed | specified → F45 (the whole reading at an offset), F46 (each fault form) |

### fidelity.mjs 743–765 (beyondClean) — region run: 13 killed, 1 survived; after F47 (stryker-core3 over 744–766 on 5c91919: killed)

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| H59 | beyondClean 748:35 | BooleanLiteral | `!keys.has(faultKey(f))` → `keys.has(…)` | survived | specified → F47 (a metric fault counts only under a key the clean case lacks) |

### Credit runs on the final tree's changed core (narrowed, `wip/g4h-png-tests`; lines of 5c91919)

stryker-core2 ('F(3|4|7|8|9|12|16|17|37|38|39|40|41|42|44|45) ' over 186–263, 317–355, 407–569 on 767b173): 362 killed,
17 timeout, 93 survived, 5 uncovered — confirms F38–F42's targets dead (polygonSdf's `a.y > y` pair, expectLine's
refusal + tangent, runBoxes' `region.right/bottom + pad` and `q < 0` → `<=`, atomsOf's cull edges, solidsOf's
offset); its other survivors in expectLine, polygonSdf, runBoxes, atomsOf and solidsOf are the region runs' rows
above or artefacts of the narrow case set (the whole-suite region runs killed them; those functions are unchanged
since). New from it → F48: cutAt's `&&` (3 forms), gridOf's `box.left/top − reach`, gridCoverage's sample centres.
stryker-core3 ('F(3|4|7|8|9|17|31|37|38|42|47|48) ' over 186–221, 317–331, 478–536, 744–766 on 5c91919): 144 killed,
4 timeout, 21 survived, 4 uncovered:

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| H60 | curve 190:16, 190:65; cutAt 210:10 | MethodExpression, ConditionalExpression | the null cut of a curve of no length kept, or never made | survived ×3 | open: no R6 line has a = c = b (expectLine refuses a line of no length; a bent line's control point lies off its ends) |
| H61 | pieceSdf 321:7 (+ 321:28, 321:39, 321:50 uncovered) | ConditionalExpression, ArithmeticOperator | the piece of no length | survived, uncovered ×3 | open: two consecutive points of a curve coincide only where its ends coincide exactly — consultant-16: specified → F54 (a chord ending on its source: a coincident middle piece reads inside) → the guard killed; the zero-length arm's arithmetic (321:28, :39, :50) survives, MAIN: equivalent through `sdf` (the neighbours' round joints hold that point at the same distance) → batched to consultant-16 |
| H62 | gridOf 484:29, 486:29 | ArithmeticOperator | `(box.right + reach) / CELL` → `* CELL` (and bottom) | survived ×2 | equivalent in results: the atom is filed under more cells |
| H63 | gridOf 505:11–509:11 (13) | Conditional, Logical | the box pre-test and the read-once skip, each form that skips less | survived ×13 | equivalent in results up to `reach`: an atom the pre-test would skip lies farther than reach, and a primitive read twice gives the same minimum |
| H64 | gridCoverage 525:11 | EqualityOperator | `sdf <= 0` → `< 0` | survived | open: a sample centre exactly on a contour (a set of zero area; F31's 1/8 px grid never puts one there) |
| H65 | beyondClean 745:7 (+ 745:35 uncovered) | ConditionalExpression | `clean === undefined` → false | survived | artefact of the case set (F11 holds it; the region run killed both) → F47 now holds the row too |
| H66 | gridOf 487:35, 488:37; gridCoverage 523:32, 524:34 | UpdateOperator | `++` → `--` | timeout ×4 | hang |

pieceSdf, gridOf and gridCoverage had no region result (their dry runs failed under instrumentation): the two runs
above are their credit.

### arms.mjs — `STRYKER_SUITE=tests/layout-budget-arms.test.ts STRYKER_MUTATE=tools/layout-budget/arms.mjs pnpm stryker` (`wip/g4h-png-tests` 0ac7d74; arms.mjs = the holding branch's bytes): 56 mutants, 54 killed, 2 timeout, 0 survived

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| H67 | armChunks 32:9, 33:5 | ConditionalExpression, CallExpression | `seen.has(k)` → false; `seen.add(k)` dropped | timeout ×2 | hang: K1.5's import cycle is then walked without end |

### select.mjs + c2.mjs + stats.mjs slotCounts — `STRYKER_SUITE=tests/layout-budget-select.test.ts STRYKER_MUTATE=tools/layout-budget/select.mjs,tools/layout-budget/c2.mjs,tools/layout-budget/stats.mjs:137-147 pnpm stryker` (`wip/g4h-png-tests` 79e863b; the three files = the holding branch's bytes): 315 mutants, 299 killed, 9 timeout, 7 survived

First run over stats.mjs whole (stryker-select2): 319 killed, 9 timeout, 24 survived, 154 uncovered — the 154 and 17
of the 24 sit in stats.mjs functions this suite never calls or never asserts (guard, quantile's guard call,
binomialCdf, upperBound, lowerBound, verdictOf, quantileClaim, cadence, clusterBootstrap, combine, missedFraction's
empty case, generator's arithmetic): g4c's blind suite tests/layout-budget.test.ts grades them (red-first there),
so they leave this suite's scope. Two specified bounds were alive → S16 (off = 0.5 device px exactly passes), S17
(block 15 of 30 opens the second half), both killed in the rerun.

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| H68 | c2.mjs permutations 22:3 | EqualityOperator | `arms.length <= 1` → `< 1` | survived | equivalent: one arm then takes the general branch, which returns the same single order |
| H69 | c2.mjs blockOrders 46:35 | EqualityOperator | `i > 0` → `i >= 0` | survived | open: the extra step swaps place 0 with itself and draws one more number, so later rounds shuffle otherwise; S14 fixes the seed, the rounds and the balance, not the stream's position |
| H70 | c2.mjs endpointFault 72:9 | EqualityOperator | `> 1e-9` → `>= 1e-9` | survived | open: a zoom exactly 1e-9 off in relative terms |
| H71 | c2.mjs c2Reading 128:17, 129:16 | OptionalChaining | `b.counts[arm]?.` → `.` | survived ×2 | equivalent: a whole block holds every arm's counts |
| H72 | c2.mjs c2Reading 131:12 | ConditionalExpression | `slots === 0` → false | survived | equivalent: 0 / 0 is NaN either way |
| H73 | select.mjs pairedContrasts 76:34 | OptionalChaining | `draws[p]?.push` → `.push` | survived | equivalent: every pair has its list |
| H74 | c2.mjs permutations 22:3, 23:7, 25:26, 25:47, 25:58; blockOrders 44:55, 46:42; select.mjs 69:34, 74:41 | various | the recursion's base and shrink; `round++`, `i--`, `r++`, `n++` reversed | timeout ×9 | hang |

### fidelity.mjs 767–908 (curveSlabs) — region run (old lines 766–907): 181 killed, 3 timeout, 124 survived, 3 uncovered; after F49 (stryker-cs2, 'F(10|15|49) ' on 808bfe0): 264 killed, 4 timeout, 43 survived; after F49's edge clauses + F50 (stryker-cs3, 'F(7|10|15|49|50) ' over 767–969 on dbbbc64): 387 killed, 10 timeout, 34 survived of 431; after F49 C's curve clause (stryker-cs4, 'F49 ' over 819–826 on b30ae24): 23 killed, 1 timeout, 6 survived of 30

No case read curveSlabs at an image offset, beside another primitive or an exempt pixel, at an image edge
other than left/right, over a tight bend, or on a band whose area sits off its centreline: F49 states each
clause of K3b (A–G), then the readings its own credit run left alive (B exactly 1 px, C one end + the curve's
end, E three orientations, H the last row and column, I slab membership, J the centre's value). No defect
found: every clause is green from birth.

| id | site (lines of 808bfe0 = dbbbc64) | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| H75 | curveSlabs 772:57, 772:68 | BooleanLiteral | `start: true`, `end: true` → false | survived ×2 | equivalent: properties of an earlier Piece shape, read by nothing (a cosmetic leftover; the harness bytes stay as qualified) |
| H76 | curveSlabs 781:7 | ConditionalExpression | `count < 1` → false | survived | equivalent: with no slab the sums are empty and every pixel is skipped |
| H77 | curveSlabs 796:9 | ConditionalExpression | `length === 0` → false | survived | open: a piece of no length (as pieceSdf 321:7) |
| H78 | curveSlabs 801:18, 803:18 | MethodExpression | `Math.max(0, …)` → `Math.min(0, …)` | survived ×2 | equivalent on every measured slab: the scan starts at the image's first column or row, or before it, where a pixel within the tube's reach belongs to a clipped slab — consultant-16: the x form specified → F51 (a pixel off the image never stands in for one on it) → killed; the y form equivalent (consultant-16) |
| H79 | curveSlabs 802:18, 802:27, 802:54, 804:18, 804:27, 804:55 | MethodExpression, ArithmeticOperator | `Math.min(width − 1, …)` → `Math.max`, `width + 1`, `box.right + offset.x` (and the row forms) | survived ×6 | equivalent on every measured slab: the scan runs farther; a pixel past the image within the tube's reach belongs to a clipped slab (a straight piece is farthest out at an end or a joint) — consultant-16: the x forms specified → F51 → killed; the row forms equivalent (consultant-16) |
| H80 | curveSlabs 814:38 | EqualityOperator | `d < prior.d` → `<=` | survived | open: a pixel as near one piece as the next takes the later piece's normal coordinate; the two differ by the cosine of half the joint's turn |
| H81 | pointAt 821:12 ×2, 821:16 | Conditional, Equality, Arithmetic | `k < pieces.length − 1` → true, `<=`, `length + 1` | survived ×3 | equivalent on the domain: they differ only for an arc length past the curve's end, which no caller asks |
| H82 | pointAt 821:37 | EqualityOperator | `arc[k + 1] < s` → `<=` | survived | equivalent: an arc length on a joint is the same point on either piece |
| H83 | pointAt 821:42 | ArithmeticOperator | `arc[k + 1]` → `arc[k − 1]` | survived | open: the point is then extrapolated back from two pieces on — off the curve by the square of two piece lengths over twice the radius; it moves a clip only within that of exact touch — consultant-16: specified → F52 (clipped exactly when the stretch's tube leaves the image) → killed |
| H84 | pointAt 823:18, 823:39 | ArithmeticOperator, LogicalOperator | the piece's span: `−` → `+`, `arc[k]` → 0 | survived ×2 → killed | specified → F49 C (a curve's slab end 3.2 px from the edge) |
| H85 | pointAt 824:15 | ConditionalExpression | `span === 0` → false | survived | open: a piece of no length |
| H86 | clipped 832:36, 832:58, 832:87 | EqualityOperator, ArrayDeclaration | a joint exactly on a slab end counted; `[]` → a string | survived ×3 | equivalent: such a joint is the slab end's own point; an entry without coordinates never clips |
| H87 | irregular 848:21 | EqualityOperator | `i <= 8` → `i < 8` | survived | open: the slab's last sample is the next slab's first; the flag then misses a tight stretch confined to a slab's last eighth — inside the flag's stated resolution (one sample step, slab / 8) — consultant-16: specified → F53 (nine samples, both ends) → killed |
| H88 | irregular 854:11 ×2 | Conditional, Equality | `cross > 0` → true, `>= 0` | survived ×2 | equivalent: a straight stretch reads an infinite radius either way |
| H89 | irregular 854:24 | EqualityOperator | `< reach` → `<= reach` | survived | open: a radius of exactly h + 3 |
| H90 | curveSlabs 868:9 | EqualityOperator | `d > reach` → `>=` | survived | open: a pixel centre exactly on the tube's rim (as slabs 128:11) |
| H91 | curveSlabs 896:26 ×2 | Conditional, Equality | `c.gold > 0` → true, `>= 0` | survived ×2 | equivalent on every measured slab: an unoccluded slab of the curve's own arc holds gold |
| H92 | curveSlabs 805:35, 806:37; pointAt 821:60; irregular 848:29 | UpdateOperator, AssignmentOperator | `py++`, `px++`, `k += 1`, `i++` reversed | timeout ×4 | hang |
| H93 | (stryker-cs2, before the edge clauses) 805:25 `py < y1`, 806:27 `px < x1`; 807:21 the column's centre `− 0.5`; 810:31 `Y / ux`; 835:9, 836:9, 838:9 the left, right and bottom clip's sign; 846:22, 851:55, 853:30 three curvature terms; 868:22 `s <= from`; 874:9 `sdf < 1` | | | survived → killed | specified → F49 H (last row and column), I (slab membership, the first arc length), J (the centre's value), C (one end, four edges), E (three orientations), B (exactly 1 px) |

Readings that are limits, stated in `.agent/contracts/g4d.md` K3 state: `irregular` reads the Bézier parameter as the
arc fraction (conservative for R6's symmetric curves: the speed is least at the apex, so the true tight zone
lies inside the flagged one; a zone narrower than one sample step, slab / 8, can be missed) — queue row
`The curve-slab check reads the Bézier parameter as the arc fraction`.

### fidelity.mjs 909–969 (massOf massFaults) — region run (old lines 908–968): 88 killed, 6 timeout, 26 survived; after F50 (stryker-cs3 on dbbbc64): the 20 specified survivors killed, 3 survived, 6 timeout

F50 states Q2's mass clause by clause (an offset crop with and without the window's box, windows read at
pixel centres over the whole image, the 1-px exclusion with exactly 1 px included, ink without gold, the
limit on a small and a large disk, both bounds inclusive). No defect found: green from birth.

| id | site (lines of dbbbc64) | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| H94 | massOf 920:50, 922:51 | ArithmeticOperator | `box.right − offset.x` → `+`, `box.bottom − offset.y` → `+` | survived ×2 | equivalent in results: the scan runs to the image's edge and the window drops the rest |
| H95 | massFaults 963:7 | ConditionalExpression | `m.pixels === 0` → false | survived | equivalent: a window of no pixel holds no gold, which the second test names |
| H96 | massOf 919:14, 921:14, 920:14, 922:14 | MethodExpression | the four clamps to the image, min ↔ max | timeout ×4 | hang without a box (the scan runs from −∞ or to ∞); with a box equivalent in results |
| H97 | massOf 923:31, 924:33 | UpdateOperator | `py++`, `px++` reversed | timeout ×2 | hang |
| H98 | (region run, before F50) the offset's signs and the box's floor and ceil (919–926); the window's and the exclusion's pixel centre (927–928); the exclusion (`<= 1`, → false); `pixels += 1`; `sums.gold > 0` → true, `>= 0`; the limit (`Math.min`, `0.1 / gold`); massFaults' two bounds `>=` and its empty-window forms | | | survived → killed | specified → F50 |

### Kills by a case's own timeout — region runs, never credited as kills

| id | site (old lines) | run | reading |
| --- | --- | --- | --- |
| H99 | fidelity.mjs 84:11, 84:21 coverage | fidelity-1-89 | equivalent in results, slower: the sample test then runs on every sample — consultant-16: open (t >= 0 vs > 0 at the butt-end plane exactly; coverage leaves the boundary point open) |
| H100 | fidelity.mjs 426:35 runBoxes | fidelity-407-449 | equivalent in results, slower: stretches of no length are filed |
| H101 | fidelity.mjs 453:7, 453:18 atomsOf | fidelity-450-468 | equivalent in results, slower: a stroke is filed under its whole bounds |

## k3u — the union band, P1's place cache, GI-5's missing cases (`.agent/contracts/k3u.md` part 1)

Lines of the k3u part-1 commit. Runs on the final bytes:

- GI-5 cases F51–F55: `STRYKER_SUITE=tests/layout-budget-fidelity.test.ts STRYKER_TESTNAME='GI-5'
  STRYKER_MUTATE=tools/layout-budget/fidelity.mjs:317-328,…:373-391,…:844-847,…:862-869,…:885-899 pnpm stryker` → 169
  mutants: 120 killed, 2 timeout, 46 survived, 1 uncovered. Every row consultant-16 ruled specified is killed: H32's
  stroke/curve arm, pad, polygon and disk forms (bounds 373–391: no survivor); H61's guard `321:7` (→ false,
  `!==`); H78/H79's column forms `844:18`, `845:18`, `845:27`, `845:54`; H83 (864:42 k - 1 Killed, 866:23 k - 1 Killed); H87
  `891:21` (`< 8`, `> 8`, false). The other survivors are this narrowed run's artefacts (the whole suite's `## g4h`
  readings hold) or forms consultant-16 ruled equivalent (H78/H79 row forms, H81, H82, H88); H61's zero-length arm
  `321:28`, `:39`, `:50` survives — MAIN: equivalent through `sdf`, the neighbours' round joints hold that point at
  the same distance (ruled: `## consultant-16 r2` C2).
- P2 place cache: `STRYKER_SUITE=tests/layout-budget-layers.dom.test.ts STRYKER_MUTATE=tools/layout-budget/p1.mjs:24-62
  pnpm stryker` → 42 mutants, 41 killed, 1 survived: `p1.mjs:38:11` `some` → `every` — MAIN: equivalent in results,
  every connected move first removes the element alone from its old parent, so a record of elements only always
  carries it (ruled: `## consultant-16 r2` C1).
- P1 band (`fidelity.mjs:528-612`), two runs on the same bytes: the white-box cases
  `STRYKER_TESTNAME='F(8|16|41|43|44|45) |k3u P1'` → 74 killed, 5 timeout, 28 survived; the blind suite
  (`STRYKER_SUITE=tests/layout-budget-fidelity.blind.test.ts`) → 71 killed, 5 timeout, 31 survived. Union of 107: 76
  killed, 5 timeout (hangs, uncredited), 26 survived — MAIN's readings, ruled in `## consultant-16 r2` C3–C5:
  - equivalent in results, only slower or reordered: `567:9` (the distance-bound exit → false, `<=`), `604:65` (`+d`),
    the sample order's `spread` (`550:25`, `551:26`, `551:27`, `551:28`, `551:63`, `553:21` ×3, `553:33`, `553:57`, `556:42`);
  - equivalent, the same sample set: `542:17`, `542:18`, `543:17`, `543:18` (the lattice shifted by a whole pixel stays
    the odd sixteenths), `568:18`, `568:27` (mirrored: the lattice is symmetric), `540:30`, `541:32` (the extra row lies
    past `BAND_REACH`), `545:11` (no sample lies at exactly `BAND_REACH`), `596:20`, `597:22` (a write past the array);
  - open: `568:9` (`> 0` → `>= 0`: a sample exactly on a contour, the boundary convention H13 and H64 leave open).
  F56–F58 and B1 (k3u P1) were written red-first against the contract text: F57's 1.1 px and F58's hole killed the
  reach and the outside-exact mutants.

## skf — the narrowing predicate

`tests/stryker-config.test.ts` SK2 over `tools/mutation/narrow.mjs` (module absent at base, so green from birth):
`STRYKER_SUITE=tests/stryker-config.test.ts STRYKER_MUTATE=tools/mutation/narrow.mjs pnpm stryker` → 12 mutants, 12 killed,
0 survived, 1.00 tests per mutant. A `Timeout` that an earlier `STRYKER_TESTNAME` run recorded is void as a detection: the
config's pattern ran every selected case per mutant against a timer sized for its covering cases; no record credits one.

skf2 (`narrow`, the file-level marking; SK3 green from birth, SK4 red on `c78f4ef`'s setup): the same command → 41 mutants,
41 killed, 0 survived, 1.00 tests per mutant (SK2 12, SK3 29). A first run left `suite.tasks ?? []`'s fallback uncovered
(`NoCoverage`, 40/41); SK3 now narrows a suite holding no task and requires it unchanged.

## n5 — the controller's supersessions read

`tests/corpus-superseded.test.ts` C4 (base-green on the stubs: a stub that never reads holds the three "nothing ran"
states) over the `DemoController.supersessions` member, on `wip/n5-corpus-marks` `2d81712`:
`STRYKER_SUITE=tests/corpus-superseded.test.ts STRYKER_MUTATE=src/demo/DemoController.svelte.ts:285-290 pnpm stryker` →
20 mutants, 20 killed (C1 16, C4 4), 0 survived.

`supersededSentences`'s line key (`lineKey`, replacing a `JSON.stringify` key that `kb:asset-check` refuses in `src/`), U2's
pinned field-boundary case: `STRYKER_SUITE=tests/corpus-superseded.test.ts STRYKER_MUTATE=src/provenance/superseded.ts:64-65
pnpm stryker` → 5 mutants, 4 killed, 1 survived: `superseded.ts:65:81` the `join('')` separator → any string —
equivalent: length-prefixed fields decode one way whatever joins them.


## n4 — the chat's scope read and the controller's `scope` member

`tests/chat-scope.test.ts` S3's seven no-read cases and C4 (base-green on the stubs: a stub that never reads holds
them), over the lines n4 changed (line numbers of `c546689`): `STRYKER_SUITE=tests/chat-scope.test.ts
STRYKER_MUTATE=src/chat/ChatController.svelte.ts:98-99,src/chat/ChatController.svelte.ts:224-267,src/chat/ChatController.svelte.ts:285-294,src/demo/DemoController.svelte.ts:296-301
pnpm stryker`. Run 1, on n4's bytes before its credit cases: 81 mutants, 64 killed (3 by a case's own timeout), 11
survived, 6 uncovered → `c546689`: S3's host settles a mistaken read at once, so the read count refuses it by
assertion, and S7 holds that reset and dispose abort every read still held after another settled (green from birth).
Run 2, on `c546689`: 81 mutants, 67 killed, 8 survived, 6 uncovered, none killed by a timeout.

- `ChatController.svelte.ts:227:16` `answer !== undefined` → `true` — equivalent: no failure means an answer exists.
- `:256:23` the optional call → a plain call — equivalent: the catch reads a host without the read as nothing ran.
- `:257:13` the catch body → `{}` — equivalent: the outcome is still `undefined` when the read throws.
- `:260:19` the filter dropped, `:260:49` its predicate → `true` — equivalent in results: a settled read stays
  listed, and aborting it writes nothing. Register (reviewer-34): the settled controllers stay held until reset or
  dispose, one per answered turn; contract X4 prescribes the in-flight abort alone.
- `:231:9` → `false`, `:292:22` → `false`, `:293:5` the call dropped (dispose), and the six uncovered mutants on
  `:232` (text that is not the segment shape) — lines older than n4 inside the mutated ranges, graded by the chat
  controller suites, outside this credit.

## g5 — the network page model (`src/network/model.ts`)

Two suites, one run each over the whole file (line numbers of the g5b tree): MAIN's
`STRYKER_SUITE=tests/network-model.test.ts STRYKER_MUTATE=src/network/model.ts pnpm stryker` → 593 mutants, 417
killed, 73 survived, 3 uncovered, 100 collection failures (the suite indexes the shipped asset at import, so a
mutant in the index path fails collection: no credit, replayed by the script); the blind suite's (`tester-16`,
merged) `STRYKER_SUITE=tests/network-model.blind.test.ts` → 471 killed, 67 survived, 55 uncovered, none by a
timeout. A mutant either suite kills counts killed: 48 survive both, each ruled below by MAIN, the model's
author; the non-author ruling of the open and equivalent rows is owed (`.agent/review.md` GI-9). The 11
specified rows each have their case since; the narrowed runs `STRYKER_MUTATE=src/network/model.ts:178:1-178:200,…`
(178, 230, 269, 413–415, 557) → 16 killed, 1 survived (178:39, open) and `src/network/model.ts:517:1-523:200` → the
fold's `toUpperCase` killed. The first run, on part 1's `b5cc3f5` (558 mutants, 396 killed, 68 survived, 90
collection failures, 4 uncovered), is superseded: g5b moved the file.

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| V1 | model.ts:178:7 readLayout | ConditionalExpression | `!isRecord(value)` → `false` | survived → killed | specified (M1): a layout that is no object throws `NetworkDataError`, not a `TypeError` → M1.3 "refuses a layout that is no object" |
| V2 | model.ts:230:5 indexNetwork | CallExpression | `kindOf(row.document, owner)` dropped | survived → killed | specified (M2): a sentence naming an unknown document → M2.1 "a sentence document" |
| V3 | model.ts:269:11 relationOf | ConditionalExpression | `rules.has(key)` → `false` | survived → killed | specified (M3 "in occurrence order"): a sentence's entry comes from its first occurrence → M3.2 "takes a sentence entry from its first occurrence" |
| V4 | model.ts:413:7–415:14 indexNetwork `scoped` | MethodExpression, ArrowFunction ×2, ConditionalExpression ×2, EqualityOperator | the filter dropped, each arrow → `undefined`, `!== null` → `true`/`false`/`===` | survived ×6 → killed | specified (P6): `index.scoped` = the sentences with a scope-guarded occurrence → "P6 index.scoped holds the sentences …" |
| V5 | model.ts:518:3 fold | MethodExpression | `toLowerCase` → `toUpperCase` | survived → killed | specified (M6, lower-cased): `_` sorts before letters lower-cased, after them upper-cased → M6.2 "orders an equal degree by the lower-cased label" |
| V6 | model.ts:557:16 exampleLabel | Regex | `/-example$/u` → `/-example/u` | survived → killed | specified (P6: less the suffix) → the helper case `sign-example-of-harm-example` |
| V7 | model.ts:23:28 NetworkDataError | StringLiteral | `name` → `""` | survived | open: the contract names the class, not its `name` string |
| V8 | model.ts:160:39, 173:14, 178:39 | StringLiteral | a refusal's text → `""` | survived, uncovered ×2 | open: a non-object asset or a non-string boundary field has no field to name (M1 asks for the field's name) |
| V9 | model.ts:162:64, 180:63 | StringLiteral | `value['schemaVersion']` → `value[""]` | survived | open: the refusal still names `schemaVersion`; the value it quotes is not in the contract |
| V10 | model.ts:171:23, 172:9 readNetwork | ArrayDeclaration, ConditionalExpression | the `concept`/`reading` string check dropped | survived ×2 | open: M1 asks for arrays and `boundaries.conditions`; the two strings are not graded fields |
| V11 | model.ts:234:24, 235:53, 311:46, 346:19, 370:39 | StringLiteral | a refusal's owner text → `""` | survived ×4, uncovered | open: M2 asks for the unknown id's name, which each message keeps; its owner is not in the contract |
| V12 | model.ts:570:10 search, 632:43 topConcepts | EqualityOperator | `a.label < b.label` → `<=` | survived ×2 | open: two concepts whose read labels are equal have no contract order |
| V13 | model.ts:460:66, 468:43, 468:59, 468:73, 469:91 viewOf | ArrayDeclaration | `[]` → `["Stryker was here"]` | survived ×5 | equivalent: the planted string has no document kind, so the view's kinds filter drops it; no reader outside the model sees a raw bucket |
| V14 | model.ts:472:13 viewOf | ConditionalExpression | `held === undefined` → `false` | survived | equivalent: every clause-line owner has a bucket, so the guard never holds |
| V15 | model.ts:511:7 ×2, 513:7 canvasOf | ConditionalExpression, LogicalOperator | the focus-entry guards → `false`/`&&` | survived ×3 | equivalent: a focus key carries a `concept:`/`rule:` prefix, so no prototype name; an absent key reads `undefined` and the next guard returns `null`; a held key always has nodes |
| V16 | model.ts:533:62 exampleGroups | StringLiteral | `join('')` → `join('Stryker was here!')` | survived | equivalent: the list key is length-prefixed per item, so any separator keeps it one-to-one with the item array |
| V17 | model.ts:545:9 exampleGroups | ConditionalExpression | `!row.lists.has(key)` → `true` | survived | equivalent: an equal key holds equal items, and `Map.set` keeps its place |
| V18 | model.ts:570:35 ×4 search, 632:68 ×4 topConcepts | ConditionalExpression, EqualityOperator | `a.label > b.label ? 1 : 0` → `true`/`false`/`>=`/`<=` | survived ×8 | equivalent as observed: each mutant changes the comparator's non-negative branch alone and survives while covered — by M6 and M13.1–M13.3, the blind suite's shipped-asset M13.2 + M13.3 among them — so Node orders as before; the spec leaves an inconsistent comparator's order implementation-defined, so another engine may differ; the mechanism is GI-9's to rule |
| V19 | model.ts:583:43 isoDate | StringLiteral | `padStart(8, '0')` → `padStart(8, "")` | survived | equivalent: a supersession date is an 8-digit `yyyymmdd` (g2), so nothing pads |
| V20 | model.ts:618:33 groupsOf | ConditionalExpression | `r.form === 'line'` → `true` | survived | equivalent: a loop's source is `null`, never the concept |
| V21 | model.ts:640:3 classFill | ConditionalExpression | `id !== null` → `true` | survived | equivalent: `filled` holds class ids alone, so `filled.has(null)` is false either way |

## k3u part 2 — P5–P12's grader code (`.agent/contracts/k3u.md` `## Part 2 landing`)

Runs, `pnpm stryker` with `STRYKER_SUITE`, `STRYKER_TESTNAME` and `STRYKER_MUTATE` as named; alone unless stated.

- A: `tests/layout-budget-layers.dom.test.ts` over `p1.mjs`'s changed lines: 31 killed, 1 survived — `p1.mjs:200:40`
  `.sort()` removed, the layer log in the order the host made its canvases (P9 moved the log from draw order to
  that order, so L2's draw-order case no longer reached the sort) → specified: "k3u P9 the layer log is sorted whatever
  order the host made its canvases in"; A2 after it: 32 killed.
- B: `tests/layout-budget-select.test.ts` `-t 'k3u P8'` over `select.mjs:98–105`: 6 killed.
- C: `tests/layout-budget-fidelity.test.ts` `-t 'k3u|F24'` over the new functions, 427 mutants, run beside other vitest
  runs: its 17 timeouts are uncredited and every unkilled line was replayed.
- D: the whole fidelity suite over every unkilled line of C plus P6's and P7's edge lines, 310 mutants: 217 killed,
  76 survived, 17 timeout.
- E: `-t 'k3u'` over D's survivor lines once the cases they asked for landed (`downAt`'s exact 0.01 bound, P7's legal
  positive with a fault and its doubled clean case, the verdict line's separators, P12's marks and full-ink sheet, the
  `overlapCheck` and `exemptOf` oracle properties): 146 killed, 40 survived, 17 timeout, 1 no coverage
  (`k3-scene.mjs:729:52`, killed by F24 in D).
- F: `-t 'P12 exemptOf|P12 overlapCheck'` once both properties drew near pairs across cell and image edges: 75 killed,
  22 survived, 18 timeout. A mutant F left (`k3-scene.mjs:487:31`, a dot's cells from its far edge) failed the
  property at `PROPERTY_RUNS=3000`; its shrunk counterexample, its x mirror, two pairs overlapping within 2 px of a
  cell edge and two on the image's last column and row are pinned in the property's case.
- G: `-t 'P12 exemptOf'` over `k3-scene.mjs:486–493` after the pinned pairs: 13 killed, 4 survived (K2, K3), 2 timeout.
- H: `-t 'P12 exemptOf'` over `k3-scene.mjs:502–510` after the two edge pairs: 21 killed, 7 survived (K5), 2 timeout.

Timeouts, every run alone: reversed loop counters (`cy--`, `cx--`, `x--`, `y--`, `dx--`, `dy--`, `k--`, `c--`,
`waited -= 300`) and loop ends multiplied by 32 (`(d.c.y ± reach) * 32`) = hangs; a sign flip inside a distance
(`x + d.c.x`, `x + 0.5 + a.c.x`) fails the oracle property, whose shrink outruns Stryker's timeout.

Survivors after G, read by MAIN alone (non-author ruling: `## consultant-16 r2` K1–K10):

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| K1 | fidelity.mjs:785:21, 786:47 overlapCheck; k3-scene.mjs:512:15, 513:15 exemptOf | EqualityOperator | `<=` → `<`, `>=` → `>` | survived ×4 | equivalent: a pixel centre exactly on a reach or contour distance, a set of zero area |
| K2 | fidelity.mjs:765:26; k3-scene.mjs:487:70, 490:26 | ArithmeticOperator | a cell range's end `(… + reach) / 32` → `* 32` | survived ×3 | equivalent: a superset of cells, slower; the per-pixel test filters |
| K3 | k3-scene.mjs:493:21 exemptOf | ArithmeticOperator | `cy * 65536 + cx` → `- cx`, `cy / 65536` | survived ×2 | equivalent: keys that merge cells add candidate pairs only |
| K4 | k3-scene.mjs:498:9, 500:23 exemptOf | ConditionalExpression, MethodExpression | `list.length < 2` → `false`; `list.slice(i + 1)` → `list` | survived ×2 | equivalent: a one-dot list holds no pair; a pair read twice, or a dot with itself (one fill), marks the same pixels |
| K5 | k3-scene.mjs:502:45, 503:59, 504:21, 504:44, 505:24, 506:11, 507:21 exemptOf | MethodExpression, ArithmeticOperator | the clip box widened on a side the clamp or the typed array still bounds | survived ×7 | equivalent: wider boxes are filtered by the per-pixel test; rows above 0 or at `image.height` and beyond index outside the array, whose writes are dropped (the column past `image.width - 1` wraps, which the pinned edge pair refuses) |
| K6 | k3-scene.mjs:471:21, 476:23, 477:23, 478:27, 478:56 exemptOf | EqualityOperator, ArithmeticOperator, ConditionalExpression | a sheet row past its end; `x - dx`, `y - dy`; `Y >= 0` → `true`; `Y < image.height` → `true`, `<=` | survived ×6 | equivalent: an unread alpha reads 0; the dilation is symmetric; out-of-range rows index outside the array |
| K7 | k3-scene.mjs:520:19 exemptOf | EqualityOperator | `k < lens.length` → `<=` | survived | equivalent: `lens[length]` is undefined, never 1 |
| K8 | k3-scene.mjs:729:25, 729:39 command | ConditionalExpression, StringLiteral | `step.type === 'touchEnd'` → `false`, `''` | survived ×2 | equivalent under `TouchStep` (a touchEnd holds no point), so its points are `[]` either way |
| K9 | k3-scene.mjs:644:36, 645:24 rest | ArrowFunction, EqualityOperator | the first paint read → `undefined`; `waited < 2000` → `<=` | survived ×2 | open: one more 300 ms window before the first comparison, or before the cap (2.1 → 2.4 s); the contract fixes a 2 s cap, not its window count |
| K10 | k3.mjs:115:78 gradeControl | StringLiteral | `'u'` → `''` | survived | equivalent for every declared `expect`: ASCII patterns with no `\u{…}`, astral or case-fold difference |

## k3u part 3

Runs alone, `pnpm stryker` over `tests/layout-budget-fidelity.test.ts` (`.scratch/g4c/k3u2/stryker3/run.sh`, logs beside it):

- **A** — `STRYKER_TESTNAME='GI-10'`, `STRYKER_MUTATE` = the new lines of `tools/layout-budget/fidelity.mjs` (`CHORD`, the piece
  atom's parent, `gridOf` `near`, `solidMisses`, `stationary` … `gapReader`, `bandCheck`'s rescue lines and return
  fields, `resolvedKeys`): Killed 217, Survived 146, NoCoverage 66, Timeout 29 (timeouts uncredited).
- **B** — `STRYKER_TESTNAME='GI-10|P6|P7|k3u every C0'`, `STRYKER_MUTATE` = `tools/layout-budget/k3.mjs` `c0Verdict`,
  `gradeControl`'s new lines, `bestGold`, `c0Summary`: Killed 125, Survived 7, NoCoverage 1.

Every case these runs select was seen red (`k3u.md` `## Red witnesses`), so the credit stands without them. The
survivors are leads for missing cases, unruled: k3u part 3b adds property cases against independent oracles —
dense-sampled normals for `quadraticHolds` and `quadraticDepth`, a fine-grid outside search for `gapWithin`, a
missed background solid (the `index > 0` survivor) — reruns A and B, and rules what survives with consultant-16.

### A survivors

| mutant | mutator | replacement | verdict |
| --- | --- | --- | --- |
| `tools/layout-budget/fidelity.mjs:524:98` | ArrayDeclaration | "[\"Stryker was here\"]" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:526:11` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:526:11` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:526:11` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:526:11` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:526:11` | EqualityOperator | "x > box.left - reach" | Survived |
| `tools/layout-budget/fidelity.mjs:526:11` | LogicalOperator | "x >= box.left - reach && x <= box.right + reach && y >= box." | Survived |
| `tools/layout-budget/fidelity.mjs:526:11` | LogicalOperator | "x >= box.left - reach && x <= box.right + reach \|\| y >= box." | Survived |
| `tools/layout-budget/fidelity.mjs:526:11` | LogicalOperator | "x >= box.left - reach \|\| x <= box.right + reach" | Survived |
| `tools/layout-budget/fidelity.mjs:527:11` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:527:11` | EqualityOperator | "x < box.right + reach" | Survived |
| `tools/layout-budget/fidelity.mjs:528:11` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:528:11` | EqualityOperator | "y > box.top - reach" | Survived |
| `tools/layout-budget/fidelity.mjs:529:11` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:529:11` | EqualityOperator | "y < box.bottom + reach" | Survived |
| `tools/layout-budget/fidelity.mjs:658:32` | ObjectLiteral | "{}" | Survived |
| `tools/layout-budget/fidelity.mjs:662:34` | ObjectLiteral | "{}" | Survived |
| `tools/layout-budget/fidelity.mjs:665:18` | ArithmeticOperator | "at.x - image.width" | Survived |
| `tools/layout-budget/fidelity.mjs:666:19` | ArithmeticOperator | "at.y - image.height" | Survived |
| `tools/layout-budget/fidelity.mjs:669:19` | EqualityOperator | "p <= solid.length" | Survived |
| `tools/layout-budget/fidelity.mjs:669:37` | UpdateOperator | "p--" | Timeout |
| `tools/layout-budget/fidelity.mjs:670:30` | UnaryOperator | "+1" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:671:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:671:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:671:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:671:9` | EqualityOperator | "want <= 0" | Survived |
| `tools/layout-budget/fidelity.mjs:671:9` | LogicalOperator | "(want < 0 \|\| exempt?.[p] === 1) && solidMatch(image, colours" | Survived |
| `tools/layout-budget/fidelity.mjs:671:9` | LogicalOperator | "want < 0 && exempt?.[p] === 1" | Survived |
| `tools/layout-budget/fidelity.mjs:671:21` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:672:15` | ArithmeticOperator | "p % image.width - at.x" | Survived |
| `tools/layout-budget/fidelity.mjs:672:15` | ArithmeticOperator | "p % image.width + at.x - 0.5" | Survived |
| `tools/layout-budget/fidelity.mjs:672:16` | ArithmeticOperator | "p * image.width" | Survived |
| `tools/layout-budget/fidelity.mjs:673:15` | ArithmeticOperator | "Math.floor(p / image.width) - at.y" | Survived |
| `tools/layout-budget/fidelity.mjs:673:26` | ArithmeticOperator | "p * image.width" | Survived |
| `tools/layout-budget/fidelity.mjs:674:27` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:674:27` | EqualityOperator | "want >= 0" | Survived |
| `tools/layout-budget/fidelity.mjs:674:39` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:674:45` | ArithmeticOperator | "want + 1" | Survived |
| `tools/layout-budget/fidelity.mjs:732:14` | ArithmeticOperator | "q.a.x + 2 * q.c.x" | Survived |
| `tools/layout-budget/fidelity.mjs:732:22` | ArithmeticOperator | "2 / q.c.x" | Survived |
| `tools/layout-budget/fidelity.mjs:743:33` | ArithmeticOperator | "mx - 2 * t * ax + t * t * bx" | Survived |
| `tools/layout-budget/fidelity.mjs:743:51` | ArithmeticOperator | "t / t" | Timeout |
| `tools/layout-budget/fidelity.mjs:745:7` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:745:7` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:745:7` | EqualityOperator | "k3 === 0" | Survived |
| `tools/layout-budget/fidelity.mjs:745:17` | BlockStatement | "{}" | Survived |
| `tools/layout-budget/fidelity.mjs:746:18` | ArithmeticOperator | "k2 * k2 + 3 * k1 * k3" | Survived |
| `tools/layout-budget/fidelity.mjs:746:18` | ArithmeticOperator | "k2 / k2" | Survived |
| `tools/layout-budget/fidelity.mjs:746:28` | ArithmeticOperator | "3 * k1 / k3" | Survived |
| `tools/layout-budget/fidelity.mjs:746:28` | ArithmeticOperator | "3 / k1" | Survived |
| `tools/layout-budget/fidelity.mjs:747:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:747:9` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:747:9` | EqualityOperator | "disc < 0" | Survived |
| `tools/layout-budget/fidelity.mjs:747:9` | EqualityOperator | "disc > 0" | Survived |
| `tools/layout-budget/fidelity.mjs:748:23` | ArrayDeclaration | "[]" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:748:24` | ArithmeticOperator | "(-k2 - Math.sqrt(disc)) * (3 * k3)" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:748:25` | ArithmeticOperator | "-k2 + Math.sqrt(disc)" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:748:25` | UnaryOperator | "+k2" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:748:51` | ArithmeticOperator | "3 / k3" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:748:60` | ArithmeticOperator | "(-k2 + Math.sqrt(disc)) * (3 * k3)" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:748:61` | ArithmeticOperator | "-k2 - Math.sqrt(disc)" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:748:61` | UnaryOperator | "+k2" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:748:87` | ArithmeticOperator | "3 / k3" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:749:13` | ConditionalExpression | "false" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:749:13` | ConditionalExpression | "true" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:749:13` | ConditionalExpression | "true" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:749:13` | EqualityOperator | "t <= 0" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:749:13` | EqualityOperator | "t >= 0" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:749:13` | LogicalOperator | "t > 0 \|\| t < 1" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:749:22` | ConditionalExpression | "true" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:749:22` | EqualityOperator | "t <= 1" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:749:22` | EqualityOperator | "t >= 1" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:749:29` | CallExpression | ";" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:14` | ConditionalExpression | "false" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:14` | ConditionalExpression | "true" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:14` | ConditionalExpression | "true" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:14` | ConditionalExpression | "true" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:14` | EqualityOperator | "k2 === 0" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:14` | LogicalOperator | "k2 !== 0 && -k1 / (2 * k2) > 0 \|\| -k1 / (2 * k2) < 1" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:14` | LogicalOperator | "k2 !== 0 \|\| -k1 / (2 * k2) > 0" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:26` | ArithmeticOperator | "-k1 * (2 * k2)" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:26` | ConditionalExpression | "true" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:26` | EqualityOperator | "-k1 / (2 * k2) <= 0" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:26` | EqualityOperator | "-k1 / (2 * k2) >= 0" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:26` | UnaryOperator | "+k1" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:33` | ArithmeticOperator | "2 / k2" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:48` | ArithmeticOperator | "-k1 * (2 * k2)" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:48` | ConditionalExpression | "true" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:48` | EqualityOperator | "-k1 / (2 * k2) <= 1" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:48` | EqualityOperator | "-k1 / (2 * k2) >= 1" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:48` | UnaryOperator | "+k1" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:55` | ArithmeticOperator | "2 / k2" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:78` | ArithmeticOperator | "-k1 * (2 * k2)" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:78` | UnaryOperator | "+k1" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:750:85` | ArithmeticOperator | "2 / k2" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:751:3` | MethodExpression | "cuts" | Survived |
| `tools/layout-budget/fidelity.mjs:751:13` | ArrowFunction | "() => undefined" | Survived |
| `tools/layout-budget/fidelity.mjs:751:23` | ArithmeticOperator | "u + v" | Survived |
| `tools/layout-budget/fidelity.mjs:753:17` | ArrayDeclaration | "[\"Stryker was here\"]" | Timeout |
| `tools/layout-budget/fidelity.mjs:755:17` | ArrayDeclaration | "[\"Stryker was here\"]" | Timeout |
| `tools/layout-budget/fidelity.mjs:756:25` | BlockStatement | "{}" | Survived |
| `tools/layout-budget/fidelity.mjs:757:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:757:9` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:757:9` | EqualityOperator | "g(t) !== 0" | Survived |
| `tools/layout-budget/fidelity.mjs:757:21` | CallExpression | ";" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:758:10` | BlockStatement | "{}" | Survived |
| `tools/layout-budget/fidelity.mjs:760:32` | ArithmeticOperator | "ax - t * bx" | Survived |
| `tools/layout-budget/fidelity.mjs:760:37` | ArithmeticOperator | "t / bx" | Survived |
| `tools/layout-budget/fidelity.mjs:760:45` | ArithmeticOperator | "ay - t * by" | Survived |
| `tools/layout-budget/fidelity.mjs:760:50` | ArithmeticOperator | "t / by" | Survived |
| `tools/layout-budget/fidelity.mjs:761:11` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:761:11` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:761:11` | EqualityOperator | "(speed === 0 ? off(t) : Math.abs(g(t)) / speed) < EDGE" | Survived |
| `tools/layout-budget/fidelity.mjs:761:11` | EqualityOperator | "(speed === 0 ? off(t) : Math.abs(g(t)) / speed) > EDGE" | Survived |
| `tools/layout-budget/fidelity.mjs:761:12` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:761:12` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:761:12` | EqualityOperator | "speed !== 0" | Survived |
| `tools/layout-budget/fidelity.mjs:761:35` | ArithmeticOperator | "Math.abs(g(t)) * speed" | Survived |
| `tools/layout-budget/fidelity.mjs:761:68` | CallExpression | ";" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:764:19` | ArithmeticOperator | "i - 1" | Timeout |
| `tools/layout-budget/fidelity.mjs:764:19` | EqualityOperator | "i + 1 <= cuts.length" | Timeout |
| `tools/layout-budget/fidelity.mjs:764:40` | UpdateOperator | "i--" | Timeout |
| `tools/layout-budget/fidelity.mjs:767:19` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:767:19` | EqualityOperator | "g(lo) <= 0" | Survived |
| `tools/layout-budget/fidelity.mjs:768:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:768:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:768:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:768:9` | LogicalOperator | "(below === g(hi) < 0 \|\| g(lo) === 0) && g(hi) === 0" | Survived |
| `tools/layout-budget/fidelity.mjs:768:9` | LogicalOperator | "below === g(hi) < 0 && g(lo) === 0" | Survived |
| `tools/layout-budget/fidelity.mjs:768:19` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:768:19` | EqualityOperator | "g(hi) <= 0" | Survived |
| `tools/layout-budget/fidelity.mjs:768:32` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:768:47` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:769:21` | EqualityOperator | "k <= 100" | Survived |
| `tools/layout-budget/fidelity.mjs:769:30` | UpdateOperator | "k--" | Timeout |
| `tools/layout-budget/fidelity.mjs:771:11` | EqualityOperator | "g(mid) <= 0" | Survived |
| `tools/layout-budget/fidelity.mjs:787:37` | BlockStatement | "{}" | Timeout |
| `tools/layout-budget/fidelity.mjs:789:14` | MethodExpression | "touch.every(t => off(t) <= q.h + EDGE)" | Timeout |
| `tools/layout-budget/fidelity.mjs:789:25` | ArrowFunction | "() => undefined" | Survived |
| `tools/layout-budget/fidelity.mjs:789:32` | ConditionalExpression | "false" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:789:32` | ConditionalExpression | "true" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:789:32` | EqualityOperator | "off(t) < q.h + EDGE" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:789:32` | EqualityOperator | "off(t) > q.h + EDGE" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:789:42` | ArithmeticOperator | "q.h - EDGE" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:792:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:792:9` | ConditionalExpression | "true" | Timeout |
| `tools/layout-budget/fidelity.mjs:792:9` | EqualityOperator | "d <= -EDGE" | Survived |
| `tools/layout-budget/fidelity.mjs:792:9` | EqualityOperator | "d >= -EDGE" | Timeout |
| `tools/layout-budget/fidelity.mjs:792:13` | UnaryOperator | "+EDGE" | Survived |
| `tools/layout-budget/fidelity.mjs:792:27` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:793:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:793:9` | ConditionalExpression | "true" | Timeout |
| `tools/layout-budget/fidelity.mjs:793:9` | EqualityOperator | "d < EDGE" | Survived |
| `tools/layout-budget/fidelity.mjs:793:9` | EqualityOperator | "d > EDGE" | Timeout |
| `tools/layout-budget/fidelity.mjs:793:27` | BooleanLiteral | "false" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:795:17` | StringLiteral | "\"\"" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:795:26` | StringLiteral | "\"\"" | Timeout |
| `tools/layout-budget/fidelity.mjs:805:37` | BlockStatement | "{}" | Timeout |
| `tools/layout-budget/fidelity.mjs:807:16` | MethodExpression | "Math.max(off(0), off(1), ...roots.map(off), ...touch.map(off" | Timeout |
| `tools/layout-budget/fidelity.mjs:809:59` | ArrayDeclaration | "[]" | Survived |
| `tools/layout-budget/fidelity.mjs:812:7` | BlockStatement | "{}" | Survived |
| `tools/layout-budget/fidelity.mjs:814:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:814:9` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:814:9` | EqualityOperator | "cut === null" | Survived |
| `tools/layout-budget/fidelity.mjs:814:47` | UnaryOperator | "+((x - cut.x) * cut.ux + (y - cut.y) * cut.uy)" | Timeout |
| `tools/layout-budget/fidelity.mjs:814:49` | ArithmeticOperator | "(x - cut.x) * cut.ux - (y - cut.y) * cut.uy" | Survived |
| `tools/layout-budget/fidelity.mjs:814:49` | ArithmeticOperator | "(x - cut.x) / cut.ux" | Survived |
| `tools/layout-budget/fidelity.mjs:814:50` | ArithmeticOperator | "x + cut.x" | Timeout |
| `tools/layout-budget/fidelity.mjs:814:72` | ArithmeticOperator | "(y - cut.y) / cut.uy" | Survived |
| `tools/layout-budget/fidelity.mjs:814:73` | ArithmeticOperator | "y + cut.y" | Survived |
| `tools/layout-budget/fidelity.mjs:828:41` | ConditionalExpression | "false" | Timeout |
| `tools/layout-budget/fidelity.mjs:828:69` | StringLiteral | "\"\"" | Timeout |
| `tools/layout-budget/fidelity.mjs:828:77` | EqualityOperator | "sdf(p, x, y) >= EDGE" | Survived |
| `tools/layout-budget/fidelity.mjs:839:36` | ConditionalExpression | "false" | Timeout |
| `tools/layout-budget/fidelity.mjs:839:47` | StringLiteral | "\"\"" | Timeout |
| `tools/layout-budget/fidelity.mjs:839:83` | UnaryOperator | "+sdf(p, x, y)" | Timeout |
| `tools/layout-budget/fidelity.mjs:870:26` | ArithmeticOperator | "-grid.sdf(x, y) + CHORD" | Survived |
| `tools/layout-budget/fidelity.mjs:870:26` | UnaryOperator | "+grid.sdf(x, y)" | Survived |
| `tools/layout-budget/fidelity.mjs:871:26` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:874:37` | AssignmentOperator | "i -= 3" | Timeout |
| `tools/layout-budget/fidelity.mjs:875:9` | ConditionalExpression | "false" | Timeout |
| `tools/layout-budget/fidelity.mjs:875:9` | EqualityOperator | "i > 3 * GAP_BUDGET" | Survived |
| `tools/layout-budget/fidelity.mjs:879:25` | ArithmeticOperator | "cx + x" | Survived |
| `tools/layout-budget/fidelity.mjs:881:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:881:9` | EqualityOperator | "Math.hypot(Math.max(ax - s, 0), Math.max(ay - s, 0)) >= R" | Survived |
| `tools/layout-budget/fidelity.mjs:881:20` | MethodExpression | "Math.min(ax - s, 0)" | Survived |
| `tools/layout-budget/fidelity.mjs:881:29` | ArithmeticOperator | "ax + s" | Survived |
| `tools/layout-budget/fidelity.mjs:881:41` | MethodExpression | "Math.min(ay - s, 0)" | Survived |
| `tools/layout-budget/fidelity.mjs:881:50` | ArithmeticOperator | "ay + s" | Survived |
| `tools/layout-budget/fidelity.mjs:882:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:882:9` | EqualityOperator | "Math.hypot(ax + s, ay + s) <= depth" | Survived |
| `tools/layout-budget/fidelity.mjs:882:20` | ArithmeticOperator | "ax - s" | Survived |
| `tools/layout-budget/fidelity.mjs:884:9` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:884:9` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:884:9` | EqualityOperator | "d >= -CHORD" | Survived |
| `tools/layout-budget/fidelity.mjs:884:9` | LogicalOperator | "d > -CHORD \|\| Math.hypot(ax, ay) <= R" | Survived |
| `tools/layout-budget/fidelity.mjs:884:23` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:884:23` | EqualityOperator | "Math.hypot(ax, ay) < R" | Survived |
| `tools/layout-budget/fidelity.mjs:886:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:886:9` | ConditionalExpression | "false" | Timeout |
| `tools/layout-budget/fidelity.mjs:886:9` | EqualityOperator | "-d - CHORD > reach" | Survived |
| `tools/layout-budget/fidelity.mjs:886:9` | LogicalOperator | "-d - CHORD >= reach && exactDepth(grid, cx, cy) >= reach" | Timeout |
| `tools/layout-budget/fidelity.mjs:886:9` | UnaryOperator | "+d" | Survived |
| `tools/layout-budget/fidelity.mjs:886:32` | ConditionalExpression | "false" | Timeout |
| `tools/layout-budget/fidelity.mjs:886:32` | EqualityOperator | "exactDepth(grid, cx, cy) > reach" | Survived |
| `tools/layout-budget/fidelity.mjs:887:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:887:9` | EqualityOperator | "s < GAP_FLOOR" | Survived |
| `tools/layout-budget/fidelity.mjs:887:25` | BlockStatement | "{}" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:888:15` | BooleanLiteral | "false" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:892:16` | ArithmeticOperator | "cx + h" | Survived |
| `tools/layout-budget/fidelity.mjs:892:24` | ArithmeticOperator | "cy + h" | Survived |
| `tools/layout-budget/fidelity.mjs:892:35` | ArithmeticOperator | "cx - h" | Survived |
| `tools/layout-budget/fidelity.mjs:894:18` | StringLiteral | "\"\"" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:894:28` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:909:9` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:910:21` | OptionalChaining | "groups[k].prims" | Survived |
| `tools/layout-budget/fidelity.mjs:910:41` | ArrayDeclaration | "[\"Stryker was here\"]" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:911:7` | CallExpression | ";" | Survived |
| `tools/layout-budget/fidelity.mjs:966:20` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:966:20` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:966:20` | EqualityOperator | "error >= BOUNDS.band" | Survived |
| `tools/layout-budget/fidelity.mjs:966:20` | LogicalOperator | "error > BOUNDS.band \|\| index > 0" | Survived |
| `tools/layout-budget/fidelity.mjs:966:43` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:966:43` | EqualityOperator | "index >= 0" | Survived |
| `tools/layout-budget/fidelity.mjs:966:80` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:974:13` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:974:13` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:974:13` | EqualityOperator | "index !== 0" | Survived |
| `tools/layout-budget/fidelity.mjs:975:15` | StringLiteral | "\"\"" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:976:16` | LogicalOperator | "names[index - 1] && 'background'" | Survived |
| `tools/layout-budget/fidelity.mjs:976:22` | ArithmeticOperator | "index + 1" | Survived |
| `tools/layout-budget/fidelity.mjs:976:36` | StringLiteral | "\"\"" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:1015:29` | ArrowFunction | "() => undefined" | Survived |
| `tools/layout-budget/fidelity.mjs:1016:3` | ArrayDeclaration | "[]" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:1016:3` | MethodExpression | "[...band.keys]" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:1016:25` | ArrowFunction | "() => undefined" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:1016:39` | ConditionalExpression | "false" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:1016:39` | ConditionalExpression | "true" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:1016:39` | EqualityOperator | "want === 'unresolved'" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:1016:48` | StringLiteral | "\"\"" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:1016:66` | ArrowFunction | "() => undefined" | NoCoverage |

### B survivors

| mutant | mutator | replacement | verdict |
| --- | --- | --- | --- |
| `tools/layout-budget/k3.mjs:99:7` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/k3.mjs:99:18` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/k3.mjs:148:7` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/k3.mjs:150:31` | MethodExpression | "fired.some(f => f.startsWith('band unresolved: '))" | Survived |
| `tools/layout-budget/k3.mjs:167:16` | ArrowFunction | "() => undefined" | Survived |
| `tools/layout-budget/k3.mjs:167:23` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/k3.mjs:168:58` | ArithmeticOperator | "a.faults.length + b.faults.length" | NoCoverage |
| `tools/layout-budget/k3.mjs:189:466` | StringLiteral | "\"\"" | Survived |

## k3u part 3b — the GI-10 readers against independent oracles

Runs alone over `tests/layout-budget-fidelity.test.ts` (`.scratch/g4c/k3u3b/run.sh`, `runA2.sh`, logs beside them), on
the part 3b bytes. Three dead branches went first, each behaviour-preserving: `stationary`'s straight-curve `else if`
(k3 = −|B″/2|² vanishes only with B″, and k2 with it), `bandCheck`'s `index === 0` label arm (`names[-1]` is
undefined → `'background'`), `bestGold`'s `find` (a faultless gold sorts first; `sort` is stable).

- **A** — `STRYKER_TESTNAME='GI-10|3b Q'`, `STRYKER_MUTATE` = part 3's line set: Killed 315, Survived 60, NoCoverage 3,
  Timeout 54 (uncredited); part 3 read 217 / 146 / 66 / 29. Then `-t '3b Q2c'` over `fidelity.mjs:750` kills
  `750:22` `t < 1` → `true`: a critical point of the offset past t = 1 bisected into a root of the curve's extension
  (`.scratch/g4c/k3u3b/probe750.mjs`, 1 input in 400,000 hairpins; pinned as Q2c).
- **B** — `STRYKER_TESTNAME='GI-10|P6|P7|k3u every C0|3b K'`, `STRYKER_MUTATE` = part 3's `k3.mjs` line set: Killed 121,
  Survived 0.

The 3b cases pass on part 3's bytes by design, so their credit is these kills. Oracles: Q1 + Q1b `quadraticHolds`
against R6's normals sampled 2048 times and bisected (any regular quadratic; hairpins tighter than h, up to three
normals); Q2, Q2b, Q2c pinned points (an end's normal, exactly h off, a tight bend's centre of curvature, the extension
past an end); Q3 + Q4 `quadraticDepth` sound on any regular quadratic and within 3 % on a mild bend; Q5, Q5b, Q6
`gapWithin` against geometry built with its answer (a slit between straight shapes; overlapping near shapes whose own
depths understate the union's, so the search runs and certifies; one mild bend); Q7 one seam past `GAP_BUDGET`, one
down to `GAP_FLOOR`; Q8 the band's per-solid counts against a pixel count of its own, `solidMisses` with its rescue =
the band's `over`; Q9 `resolvedKeys`; K1–K4 `c0Verdict`, `gradeControl`, `bestGold`, `c0Summary`.

Survivors (59: A's 63 less `750:22` `true`), read by MAIN alone (non-author ruling: `## consultant-16 r2` T1–T12):

| id | site | replacement | reading |
| --- | --- | --- | --- |
| T1 | fidelity.mjs:526:11 ×8, 527:11 ×2, 528:11 ×2, 529:11 ×2 `near`; 524:98 (NoCoverage) | the box filter → `true`, open bounds, `\|\|`; an empty cell's list | equivalent: a superset of the cell's atoms adds only primitives beyond reach, whose exact reading is outside and whose depth is negative; a gap question asks a point inside its group, within reach of a filed atom, so no queried cell is empty |
| T2 | 658:32, 662:34, 669:19; 670:30 (NoCoverage) `solidMisses` | `at` → `{}`; the region → `{}`; `p <= solid.length`; `?? +1` | equivalent: without a rescue `at` is never read; an empty region files every atom (a superset, as T1); the extra index reads undefined → −1, skipped; inside the loop `solid[p]` is never undefined |
| T3 | 746:7 → `true`; 748:9 → `true`, `> 0` | g′'s roots taken on a straight curve, on a negative discriminant, without its double root | equivalent: k3 = 0 gives t = −0/0, a negative discriminant √ of it, both NaN, which fails `t > 0`; a double root of g′ is an inflection of g, no extremum, so no interval gains a second root |
| T4 | 750:13 `>= 0`, 750:22 `<= 1` | the cut's bounds closed | equivalent: a root exactly at 0 or 1 repeats a cut already listed |
| T5 | 761:32, 761:45 (speed); 762:11 `<`, 762:12 → `false`, 762:35 `*`; 790:32 → `true`, `<`, `q.h - EDGE` | the tangency arm's speed, threshold and edge read | equivalent up to a null set: each moves which points within EDGE × speed of a tangency read `touch`, or reads every touch as `edge`; Q2b's points stay `edge`; `speed` is never 0 on a regular curve |
| T6 | 768:19, 769:19, 769:32, 769:47, 770:21, 772:11 (bisection) | `<=`, the exact-zero skips → `false`, 101 steps | equivalent: each differs only where g is exactly 0 at a bracket or a midpoint — a root already listed, or reached either way |
| T7 | 793:9 `<=`, 794:9 `<` | EDGE's own bounds | equivalent: d exactly ±EDGE, a null set |
| T8 | 815:9 → `true` | `cut !== null` | equivalent: `cutAt` returns null only for a curve of no length, which no regular quadratic is |
| T9 | 829:77 `>=` | `sdf > EDGE` → `>=` | equivalent: a point exactly EDGE off |
| T10 | 871:26 `+sdf`; 876:9 `>`; 882:9 `>= R`; 883:9 → `false`, `<=`; 885:9 → `true`, `>=`; 885:23 `< R`; 887:9 → `false`, `>`, `+d`; 887:32 `>`; 888:9 → `false`, `<`; 888:25 `{}` | the search's prunes, certificates, budget and floor at their bounds or off | equivalent in verdict: each prunes or certifies less, or stops one cell later — slower, or past the budget `floor` as before (Q7's floor-size seam then reads floor by the budget); no cell centre or nearest point lies exactly on the circle up to rounding (dyadic a² + b² = 4ᵏ only with a or b = 0, and no cell reaches past the root square); straight shapes' chordal and exact depths agree |
| T11 | 910:9 → `true`, 911:21, 912:7; 911:41 (NoCoverage) | `gapReader`'s cache | equivalent: a grid rebuilt per question reads the same; k is always a group's index |
| T12 | 967:80 `''` | `'none'` → `''` | equivalent: `bandCheck` reads `''` as it reads `'none'`, neither a gap nor unresolved |

## consultant-16 r2 — the non-author rulings

consultant-16 (`.scratch/agents/consultant-16-r2.md`, 44 rows, validator rc 0) ruled every reading MAIN made alone in
`## k3u` (C1–C5), `## k3u part 2` (K1–K10), `## k3u part 3b` (T1–T12) and `## g5` (V7–V21), plus k3u part 3's fan
ranking (F1) and g5b's M6 item ruling. Agreed: C3 C4 K2–K8 K10 T1 T3 T4 T6 T8 T11 T12 V13–V17 V20 V21 equivalent, C5 open,
M6 (the display reading subsumes the raw one). The rest:

| id | ruling | MAIN's action |
| --- | --- | --- |
| C1 | specified: `replaceChildren` moves a wrapper and a text node in one record each way, so no record lists elements alone | `tests/layout-budget-layers.dom.test.ts` "W4 a canvas carried into the host inside a wrapper …" |
| C2 | specified: the zero-length arm's `x`/`y` sign mutants add a disk at the reflected point; `+ s.h` equivalent (the neighbours' caps) | F66 (the GI-5 block): the reflected points read at least their box gap less h |
| K1 | open: a pixel centre exactly on a reach or contour carries a sample; P12 leaves the equality open | recorded |
| K9 | specified: the opening paint read is P6's first window; the `< 2000` → `<=` mutant equivalent (no read at exactly 2000 ms) | "P6 a page quiet over its first 300 ms window …" (fake timers) |
| T2 | specified: an empty region makes the gap reader's bounds NaN, so every atom vanishes and the rescue waives every miss; the other three equivalent | 3b Q10: a capture showing nothing of a solid stroke keeps every solid pixel |
| T5 | specified: `touch.some` → `true` reads a point farther than h from the whole curve `edge`; the speed and tolerance variants open | 3b Q2d: the centre of curvature of a bend gentler than h reads `out` |
| T7, T9 | open: d exactly ±EDGE, or `sdf` exactly EDGE, can move a reading; no equality convention is fixed | recorded |
| T10 | open: the prunes and the budget move resource use against a fixed `GAP_BUDGET`, so a resolved cell could reach `floor`; `+d` at 887 can file an outside cell inside; no verdict witness found (304 samples) | recorded |
| F1 | specified: ranking a fan by kept + unresolved misses picks one a kept miss refutes over one only undecided misses leave open — a fail where Q2 reads inconclusive | k3u part 4: `missSplit` + `fanRank` (`k3u.md` `## Part 4`) |
| V7, V9–V12 | open: the class name, the version shown, the boundary scalars' stage, the owner text, the order of equal labels | recorded |
| V8 | specified: `173:14` erases the field a non-string `boundaries.concept` or `.reading` refusal names | M1.2 "refuses boundaries whose %s is no text, by that field" |
| V18 | specified: the label tie-break's `false`/`<=` variants are no consistent order; Node's sort happens to pass | `labelOrder` extracted (one tie-break for M6 + M13) + its property against the default sort |
| V19 | specified: README-dist dates are proleptic Gregorian `YYYYMMDD` integers, so year 1 has no leading zeros | `isoDate` property over 0001–9999 against `Date#toISOString` |

consultant-16's F1 row also names a separate risk, unruled: `standing` refutes a fan on the lattice's solids before
any rescue. MAIN's reading of it: the error runs one way. Evidence against a fan needs the capture to match the other
option's solid colour within 1 code; a slit or chord error under the 1/8-px lattice step leaves the true fan's pixel
partly covered, a blend that matches neither option. It can cost the true fan a match, never hand the other one a
match, so it can leave a wrong fan standing (`fanRank` then reads the pair) but never refute the right one.

Credit runs (each case base-green on the code it grades, but F1.1, red on `wip/k3u4-red`):

- C1: `STRYKER_SUITE=tests/layout-budget-layers.dom.test.ts STRYKER_TESTNAME='consultant-16 r2 C1'
  STRYKER_MUTATE=tools/layout-budget/p1.mjs:34-43` → 14 mutants, 8 killed, `39:11` `every` among them; the 6
  survivors are the other cases' kills in the whole suite (`## k3u`).
- C2: `STRYKER_TESTNAME='consultant-16 r2 C2' STRYKER_MUTATE=tools/layout-budget/fidelity.mjs:324-324` → 6, 4 killed (`324:39`,
  `324:50`, `324:7` `false` and `!==`); `324:28` `+ s.h` (ruled equivalent) and `324:7` `true` survive this one case.
- K9, T5: `STRYKER_TESTNAME='consultant-16 r2' STRYKER_MUTATE='…fidelity.mjs:790-790,…k3-scene.mjs:645-645'` →
  `645:36` and `790:32` `true` killed; `790`'s speed and tolerance forms survive (T5's open rows).
- T2: `STRYKER_MUTATE=…fidelity.mjs:658-667` → `662:34` killed; the rest are T2's equivalents.
- F1: `STRYKER_TESTNAME='k3u part 4|3b Q8 |3b Q10' STRYKER_MUTATE='tools/layout-budget/fidelity.mjs:659-694,…k3-scene.mjs:644-645'`
  → 66 mutants, 60 killed, 1 timeout (`672:37` `p--`, uncredited); survivors `660:32`, `672:19`, `673:30` (NoCoverage),
  `677:71` `''` = T2's and T12's equivalents, and `693:10` (`solidMisses`'s sum), killed since by F1.2's `solidMisses` read
  (`STRYKER_MUTATE=…fidelity.mjs:691-694` → 2/2).
- V: `STRYKER_SUITE=tests/network-model.test.ts STRYKER_TESTNAME='consultant-16 r2'
  STRYKER_MUTATE='src/network/model.ts:171-173,…:560-560,…:585-588'` → 24 mutants, 19 killed; the 5 left
  (`171:24`, `171:35`, `172:9` `true` and `===`, `172:38`) refuse every asset, so the suite fails at collection on the
  shipped asset (`172:9` `true` replayed by hand: `NetworkDataError: the network asset has no text boundaries.concept`,
  no test run) — uncredited.


## k3u part 5

`STRYKER_SUITE=tests/layout-budget-fidelity.test.ts STRYKER_MUTATE='tools/layout-budget/fidelity.mjs:225-254'` (`expectLine`), the
base-green metamorphic case P5.6 (`expectLine` at −bend = the reflection across the chord of its stroke and head at bend, the
middles on opposite sides): `STRYKER_TESTNAME='P5.6'` → 84 mutants, 65 killed, 16 survived, 3 no coverage; with F3 beside it
(`STRYKER_TESTNAME='F3 a line ends|P5.6'`) → 75 killed, 8 survived, 1 no coverage. The 16 P5.6 leaves alive are quantities a
reflection preserves or inputs it never draws — the rim gap's sign, the stroke's half width, the straight branch at bend 0,
the `tl > 0` arms of a curve, the unread `tangent` field — read by F3 and the width cases, not P5.6's to grade. The 8 both
leave: `227` the length guard ×3 (`fc.pre` keeps a zero chord out; its refusal is no K3 path), `232:18` `2 * bend / side`
(equivalent for `side` ±1, the only values), `234:14` false (at bend 0 the tangent from the chord's middle point is the
chord's own: equivalent), `240` ×2 the half width (graded by the slab-width cases, outside this pair), `252:14` `tangent`
(no reader here; `k3.mjs` reads it for heads). Credit: P5.6 = 65 kills of its own. The other part 5 cases were seen red on
stubs (`wip/k3u5-red`, `k3u.md` `## Red witnesses`). Records: `.scratch/g4c/k3u5/stryker-p56{,-f3}.{log,json}`.

## k3s — the one-surface readers (`tools/layout-budget/k3-labels.mjs` 199–487)

`STRYKER_SUITE=tests/layout-budget-sheet.test.ts STRYKER_MUTATE='tools/layout-budget/k3-labels.mjs:199-487' pnpm stryker`
(`topologyOf`, `transferFaults` with `wellFormed`, `tapFaults`, `census`, `topologyFaults`, `inMotion`,
`geometryMotionFaults`, `isOneSurface`), three runs, each alone: 395 killed, 40 survived, 15 uncovered, 4 by a timeout
(the loop counters) → cases T22–T27 → 434 killed, 16 survived → T23b → 436 killed, 14 survived, 4 by a timeout; then
consultant-19's find (below, Q7) → the strict census → 440 killed, 15 survived (its `typeof` guard redundant beside the
strict `includes`) → the guard dropped → 436 killed, 14 survived, 4 by a timeout on 199–490 (`.scratch/g4c/k3s/stryker5.log`).
The cases pin behaviour that already held; their credit is these kills. T5, T6 and T12 (clean readings, green on the
stubs of `wip/k3s-red`) earn theirs here too. The 14 survivors, each MAIN-read as equivalent, are ruled by
consultant-19 (`.scratch/agents/consultant-19.md`), a non-author: 7 equivalent, 7 open (inputs the page record cannot
carry: a callable with own fields, a fault prefix no reader emits, bytes past an image).

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| Q1 | 238–261 wellFormed, 280–289 census | several | a null or numeric composite, a non-finite or zero box, an entry missing `visible`, kind `other` refused | survived → killed | specified (S1: a record the page could not have written refuses by name, never throws) → T22 |
| Q2 | 343–346 transferFaults backing | ConditionalExpression, LogicalOperator, EqualityOperator | each axis and the < 1 px bound dropped or moved | survived → killed | specified (S1: backing = round(box × DPR) on each axis, >= 1 device px; 1 px legal) → T23, T23b |
| Q3 | 317 transferFaults | MethodExpression | `some` → `every` | survived → killed | specified (S1: a composite outside any callback refuses) → T24 |
| Q4 | 402–405 census | MethodExpression, LogicalOperator, ConditionalExpression | `every` → `some`, a kind or `visible` check dropped | survived → killed | specified (A1: a census holding an entry the page could not write reads no topology) → T25 |
| Q5 | 449, 459 geometryMotionFaults | ConditionalExpression, EqualityOperator | the height check dropped, `c < 4` → `c <= 4` | survived → killed | specified (A3: size on each axis; a pixel counted once) → T26 |
| Q7 | 402–410 census | (consultant-19's probe) | `String(r.kind)` coerced `['webgl']` into a kind | defect → fixed | specified (round 2: a census the page could not write reads not one-surface) → T25's coerced case, red on the round-3 reader (`wip/k3s-red` `4631351`) |
| Q6 | 480–485 isOneSurface | all | 15 mutants with no case | uncovered → killed | specified (A1: one-surface iff the census is readable and shows one canvas, WebGL) → T27 |
| S1 | 202:29 | ConditionalExpression | `only !== undefined` → true (topologyOf) | survived | shown.length === 1 implies only is defined: equivalent; consultant-19: pass: equivalent — flatMap emits a dense singleton object array whenever shown.length is 1, so only cannot be undefined |
| S2 | 209:10 | ConditionalExpression | `shown.length >= 2` → true (topologyOf) | survived | reached only when shown.length !== 1; flat.length === 1 needs one shown 2D canvas, so shown.length >= 2 already: equivalent; consultant-19: pass: equivalent — the singleton branch already returned; flat.length = 1 requires shown.length >= 1, hence >= 2 at this point |
| S3 | 209:52 | ConditionalExpression | `layer !== undefined` → true (topologyOf) | survived | flat.length === 1 implies layer is defined: equivalent; consultant-19: pass: equivalent — filter emits a dense array; flat.length = 1 ensures layer is its object, never undefined |
| S4 | 238:23 | ConditionalExpression | `typeof v === 'number'` → true (finite) | survived | Number.isFinite never coerces, so a non-number is false either way: equivalent; consultant-19: pass: equivalent — Number.isFinite rejects every non-number without coercion, including boxed numbers; the prior typeof check cannot change that result |
| S5 | 242:7 | ConditionalExpression | `typeof c !== 'object'` → false (wellFormed) | survived | a primitive c reads r.canvas undefined, Number.isInteger false, same false; null stays caught by `c === null`: equivalent; consultant-19: pass: open — equivalent for serialized records (non-null primitives have no canvas integer); a Node callable with composite fields distinguishes but cannot reach the reader from page.evaluate |
| S6 | 246:5 | ConditionalExpression | `typeof o === 'object'` → true (nums in wellFormed) | survived | a primitive o reads undefined fields, finite false; null caught by `o !== null`: equivalent; consultant-19: pass: open — width and height are absent on non-null primitives; a callable with those own fields differs only outside the page-record domain |
| S7 | 280:59 | ConditionalExpression | `typeof t === 'object'` → true (transferFaults record) | survived | a primitive t has no canvases, so the census refusal reads the same; null t gives null record either way: equivalent; consultant-19: pass: open — ordinary non-object primitives cannot carry a canvases array; a callable with record fields differs only outside the page-record domain |
| S8 | 286:9 | ConditionalExpression | `typeof c === 'object'` → true (transferFaults census) | survived | a primitive entry reads c.kind undefined, not a kind, same refusal: equivalent; consultant-19: pass: open — non-null primitives cannot supply a kind and visible boolean; a callable with both fields differs only outside the page-record domain |
| S9 | 295:22 | OptionalChaining | `record?.composites` → `record.composites` | survived | record is non-null wherever the census was readable (canvases came from it): equivalent; consultant-19: pass: equivalent — null record makes canvases undefined and sane false; neither composite access is reachable |
| S10 | 296:20 | OptionalChaining | `record?.refusals` → `record.refusals` | survived | as S9: equivalent; consultant-19: pass: equivalent — same non-null record invariant as S9, with no reassignment between the two accesses |
| S11 | 379:5 | AssignmentOperator | `open += 1` → `open -= 1` (tapFaults) | survived | open is read only as `open === 0`, and -k is 0 iff k is 0: equivalent; consultant-19: pass: equivalent — open counts visited transparent pixels; decrement gives the negative count, and its sole observation open === 0 agrees for every completed finite loop |
| S12 | 403:9 | ConditionalExpression | `typeof c !== 'object'` → false (census) | survived | a primitive c reads String(undefined) = 'undefined', not a kind, false; null caught: equivalent; consultant-19: pass: open — non-null primitives stringify their absent kind to undefined; a callable with both required fields differs only outside the page-record domain (separate census defect below) |
| S13 | 434:31 | Regex | `/^([^:]+?): /u` → `/([^:]+?): /u` (inMotion) | survived | for a fault whose text before its first ': ' holds no ':' (every predicate name the readers emit) the leftmost match starts at 0 either way; they differ only for text holding ':' before its first ': ' — no reader emits one: equivalent over the emitted faults (open beyond them); consultant-19: pass: open — every fault from the three readers passed to inMotion starts with a nonempty colon-free label then colon-space; arbitrary other strings are never graded by this helper |
| S14 | 457:19 | EqualityOperator | `p < N` → `p <= N` (geometryMotionFaults) | survived | the extra index reads undefined in both images, ?? 0, gap 0: equivalent; consultant-19: pass: open — for RGBA images of exactly 4 × width × height bytes the extra iteration sees undefined on both sides, gap 0; trailing data is not an image pixel and no malformed-length contract is declared |

## c2r — the C2 runner's pure decisions and R9a's repair (`.agent/contracts/c2r.md` A2)

`STRYKER_SUITE='tests/layout-budget-runner*.test.ts' STRYKER_MUTATE=tools/layout-budget/runner.mjs pnpm stryker` (MAIN's suite +
tester-17's blind one): 807 killed, 66 survived, 9 uncovered, 1 by a timeout → consultant-21 (`.scratch/agents/consultant-21.md`, a
non-author) ruled all 76: 36 specified, 40 equivalent or open. The specified ones became the cases `c2r A2 survivor cases
(consultant-21 rulings)`; one was a defect — a held-out idle miss whose candidate could not be set aside read retryable — fixed,
its case red first. Final run: 845 killed, 34 survived, 4 uncovered, 1 by a timeout, each one of the 40 rows ruled before
(matched by mutator, replacement, source line and column).

`STRYKER_SUITE='tests/layout-budget-trace*.test.ts' STRYKER_MUTATE=<R9's lines of tools/layout-budget/trace.mjs>`: 158 killed, 41
survived, 4 uncovered, 1 by a timeout → consultant-22 (`.scratch/agents/consultant-22.md`) ruled 46: 36 specified, 10 equivalent,
naming two defects — coextensive or crossing stages passed one chosen chain, and an unpaired or partly-inside reporter event
of the id went unseen. The repair reads the whole top-level chain and the id's raw reporter events (cases `c2r A2 survivor
cases`, three red first); the five mixed-category root rows MAIN ruled open (Chrome emits `PipelineReporter` in the frame
category alone — all 240,444 such events across the 139 kept traces carry the one category
`cc,benchmark,disabled-by-default-devtools.timeline.frame`; g4c's root pairing stays as its suite pins it), and their mutants left with the removed paired-slice check.
Round 2 → 209 killed, 18 survived, 2 uncovered: 6 round-1 equivalents + 14 new, ruled by consultant-22 r2
(`.scratch/agents/consultant-22-r2.md`): 4 specified → cases V008 + V010–V012, 10 equivalent. Final run: 213 killed, 14
survived, 2 uncovered. The differential over the 139 kept traces after the repair: only run-2's draw 655 changes, as before.

c2r A3 (any open stage, `c2r.md` `## A3`), consultant-23 (`.scratch/agents/consultant-23.md`) ruling:
`STRYKER_SUITE='tests/layout-budget-trace*.test.ts' STRYKER_MUTATE=tools/layout-budget/trace.mjs:132-171` (`reporterEnd`):
118 killed, 8 survived — V004–V007, V009, V013, V014 at their new lines, plus W001 `enclosing.length > 1` → `false`
(`trace.mjs:138`): open — equivalent on R9a's single-category domain (a second enclosing slice lands top-level in
`after` and refuses the chain), not on a mixed-category root end, which the five mixed-category rows above leave open.
`STRYKER_SUITE='tests/layout-budget-host*.test.ts' STRYKER_MUTATE=tools/layout-budget/host.mjs:312-324`
(`awaitAdmission`): the default check, uncovered → specified (R2) → `tests/layout-budget-host-default.test.ts`; then 18
killed, 3 timeouts, 1 survived — W002 `Date.now() >= deadline` → `>` (`host.mjs:320`): specified (R5: a check ending exactly
on the deadline is the last) → the fake-clock case "stops at the deadline itself"; final: 19 killed, 3 timeouts.

c2r byte batch (`c2r.md` T1–T6): `STRYKER_SUITE='tests/layout-budget-runner*.test.ts'
STRYKER_MUTATE=tools/layout-budget/runner.mjs:31-163,tools/layout-budget/runner.mjs:523-534` (`overheadStep`, `overheadSlots`,
`overheadPooled`, `controlsLine`, `parsePlant`): 202 killed, 5 survived, 2 timeouts; the four survivors on the refusal
messages of `overheadStep` and `overheadSlots` → message cases (T2, T3); final: 206 killed, 2 timeouts (`overheadSlots`'
loop counters decremented, an endless loop), 1 survived — R061 at its new site `runner.mjs:529:31` (was `396:31`): capture
2 stays mandatory in the widened regex, so consultant-21's equivalence reading holds.

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| R009 | `runner.mjs:54:79` | StringLiteral | `""` | NoCoverage | equivalent: The `named` fallback is unreachable: null is barred before its calls and all typed non-null failures are in FAILURES. |
| R072 | `runner.mjs:440:86` | StringLiteral | `"Stryker was here!"` | NoCoverage | open: R6 requires refusing a final terminal; it does not prescribe the suffix when its session record lacks a reason. |
| R075 | `runner.mjs:447:11` | ArrayDeclaration | `["Stryker was here"]` | NoCoverage | equivalent: The fallback is diagnostic-only; its injected key is absent from the generated manifest and from non-object valid JSON roots, so both prop |
| R076 | `runner.mjs:453:74` | StringLiteral | `""` | NoCoverage | open: When manifest roots differ but no key is identified, R6 requires refusal, not the `its root` suffix. |
| R001 | `runner.mjs:7:23` | ConditionalExpression | `true` | Survived | equivalent: Number.isFinite is already noncoercing and false for every non-number; the typeof predicate adds no result. |
| R007 | `runner.mjs:54:28` | ConditionalExpression | `true` | Survived | equivalent: Null conjunct → true: non-null is checked before both calls to `named`. |
| R008 | `runner.mjs:54:28` | LogicalOperator | `failed !== null \|\| FAILURES.has(failed)` | Survived | equivalent: `named` receives only non-null enum members; both AND and OR select the same reason (as R006). |
| R007 | `runner.mjs:54:28` | ConditionalExpression | `true` | Survived | equivalent: Null conjunct → true: non-null is checked before both calls to `named`. |
| R011 | `runner.mjs:57:45` | ConditionalExpression | `true` | Survived | equivalent: Left conjunct → true: `admitted` is boolean; the ternary reaches its false arm only when `admitted === false`. |
| R014 | `runner.mjs:74:28` | ConditionalExpression | `false` | Survived | equivalent: When host-before supplies a non-null admission with null failure, falling through returns `record` via `named(null)` anyway. |
| R019 | `runner.mjs:106:7` | ConditionalExpression | `false` | Survived | equivalent: When host-after admits, coherence guarantees `failed=null`; branch removal still returns terminal `record` via `named(null)`. |
| R020 | `runner.mjs:120:25` | StringLiteral | ```` | Survived | open: Interface fixes TypeError for an invalid attempt, not its message. |
| R021 | `runner.mjs:121:62` | StringLiteral | ```` | Survived | open: Interface fixes TypeError for an invalid cap, not its message (as R020). |
| R022 | `runner.mjs:128:23` | StringLiteral | ```` | Survived | open: Interface fixes TypeError for an invalid class, not its message (as R020). |
| R023 | `runner.mjs:159:26` | StringLiteral | ```` | Survived | open: Interface specifies a pre-dependency throw for a bad option; it does not pin the option error text. |
| R024 | `runner.mjs:173:51` | StringLiteral | `""` | Survived | open: Dropping `settle` changes only option error text (as R023). |
| R025 | `runner.mjs:174:54` | StringLiteral | `""` | Survived | open: Dropping `gap` changes only option error text (as R023). |
| R026 | `runner.mjs:175:58` | StringLiteral | `""` | Survived | open: Dropping `spread` changes only option error text (as R023). |
| R027 | `runner.mjs:176:73` | StringLiteral | `""` | Survived | open: Dropping `tolerance` changes only option error text (as R023). |
| R029 | `runner.mjs:177:69` | StringLiteral | `""` | Survived | open: Dropping `idleMin` changes only option error text (as R023). |
| R034 | `runner.mjs:234:11` | EqualityOperator | `wait >= 0` | Survived | open: Interface step 5 states the start time, not whether a zero-length wait calls `sleep(0)` or is elided; as opposed to R033, this never passes a ne |
| R035 | `runner.mjs:257:28` | UpdateOperator | `k--` | Timeout | detected: Stryker's timeout (a case without a sentinel loops first); the R035 case fails on it by its sentinel, run alone |
| R053 | `runner.mjs:332:28` | EqualityOperator | `Math.abs(spread - p.spread) >= 1e-12` | Survived | equivalent: Positive block medians imply spread >=1 (or overflow). Near any finite spread >=1 two floating values differ by a multiple of 2⁻⁵³ or coarse |
| R055 | `runner.mjs:335:27` | EqualityOperator | `Math.abs(drift - p.drift) >= 1e-12` | Survived | open: Interface does not set a binary64 epsilon for recorded/re-derived drift agreement; the changed case is computed drift 0 vs recorded 1e−12, not t |
| R056 | `runner.mjs:350:61` | UpdateOperator | `temps--` | Survived | open: Interface requires a sibling temp path with distinct `<n>` per write, not an unsigned or increasing counter; decreasing signed counters keep wri |
| R061 | `runner.mjs:396:31` | ConditionalExpression | `false` | Survived | equivalent: A successful regexp match always has capture 2 because `[1-9]` is mandatory; a failed match is already refused by the first capture check. |
| R063 | `runner.mjs:407:66` | EqualityOperator | `a <= b` | Survived | open: R6 requires deep equality, not ascending canonical bytes. Mutant emits reverse key order on the pinned Node for the exercised corpus; all consum |
| R063 | `runner.mjs:407:66` | EqualityOperator | `a >= b` | Survived | open: R6 requires deep equality, not ascending canonical bytes. Mutant emits reverse key order on the pinned Node for the exercised corpus; all consum |
| R065 | `runner.mjs:407:79` | ConditionalExpression | `true` | Survived | equivalent: Replacing the second comparison with true changes equal-key comparisons only; distinct object keys compare the same. |
| R065 | `runner.mjs:407:79` | ConditionalExpression | `false` | Survived | equivalent: Replacing the second comparison with true changes equal-key comparisons only; distinct object keys compare the same. |
| R067 | `runner.mjs:407:79` | EqualityOperator | `a >= b` | Survived | equivalent: `a >= b` in the second test differs from `a > b` only for equality; Object.entries has unique keys. |
| R067 | `runner.mjs:407:79` | EqualityOperator | `a <= b` | Survived | equivalent: `a >= b` in the second test differs from `a > b` only for equality; Object.entries has unique keys. |
| R068 | `runner.mjs:422:36` | ConditionalExpression | `false` | Survived | open: Direct helper call with undefined frozen manifest behaves differently, but R6 describes on-disk manifest files; the launcher passes null for abs |
| R069 | `runner.mjs:428:7` | ConditionalExpression | `false` | Survived | open: A generated current manifest never equals missing frozen null/undefined. Removing the early refusal changes only refusal detail/precedence, unpi |
| R070 | `runner.mjs:430:7` | ConditionalExpression | `false` | Survived | open: Completed still refuses as a non-terminal state; R6 does not pin the explanatory wording (and both messages name completed). |
| R071 | `runner.mjs:430:22` | StringLiteral | `""` | Survived | open: Same as R070: substituting the completed comparison changes the refusal message, never opens a new session. |
| R073 | `runner.mjs:445:7` | ConditionalExpression | `true` | Survived | open: Only mismatch diagnostics change: current manifest is an object and a parsed, non-fresh primitive frozen root can be enumerated without throwing |
| R074 | `runner.mjs:445:7` | LogicalOperator | `isObject(manifest) \|\| isObject(frozen)` | Survived | open: Same as R073: permitting key diagnosis for a malformed primitive frozen root changes detail, not refusal. |
| R005 | `runner.mjs:41:61` | StringLiteral | `""` | Survived | equivalent: `idle` is dispatched before `named` on both its call paths, so deleting it from FAILURES changes no class. |
| V001 | `trace.mjs:199:37` | ArrayDeclaration | `["Stryker was here"]` | NoCoverage | equivalent: the injected string has no `name` field and cannot match FIRST_STAGE; without an enclosure the original end is returned |
| V002 | `trace.mjs:200:45` | ArrayDeclaration | `["Stryker was here"]` | NoCoverage | equivalent: the injected string has no numeric `ts`; it cannot enter the open-window check or count as a root event |
| T009 | `trace.mjs:98:74` | ArrayDeclaration | `["Stryker was here"]` | Survived | equivalent: the added nonnumeric string is NaN in the inclusive numeric range comparisons; real tie timestamps are still checked |
| V003 | `trace.mjs:101:67` | ArrayDeclaration | `["Stryker was here"]` | Survived | equivalent: same as V002: the extra accumulator entry is skipped before `ph` or own-end checks |
| T010 | `trace.mjs:103:25` | MethodExpression | `own` | Survived | equivalent: including names seen only on an end adds no paired slices; the pairing helper still needs a begin (as T011) |
| T011 | `trace.mjs:103:43` | ConditionalExpression | `true` | Survived | equivalent: same broadened name roster as T010; a paired name already has a begin |
| T012 | `trace.mjs:103:43` | EqualityOperator | `e.ph !== 'b'` | Survived | equivalent: using end names instead of begin names still includes every successfully paired name; a begin-only name yields no slice |
| T015 | `trace.mjs:111:39` | ArrayDeclaration | `["Stryker was here"]` | Survived | equivalent: the added primitive has no name corresponding to an enclosing, reporter, or pinned stage; all three selectors discard it |
| V004 | `trace.mjs:139:20` | ConditionalExpression | `true` | Survived | equivalent: the real root end is already in the open window. A newly exemptible begin at its timestamp is still a second root event: whichever arrives |
| V005 | `trace.mjs:139:36` | ConditionalExpression | `true` | Survived | equivalent: the real root end is already in the open window. An extra end at another timestamp cannot become the only event; the second root event sti |
| V006 | `trace.mjs:139:59` | BooleanLiteral | `false` | Survived | equivalent: clearing ownEnd can admit only duplicate e events at the exact exported end, already refused by the tie check even if shape repair succeed |
| V007 | `trace.mjs:147:33` | ConditionalExpression | `true` | Survived | equivalent: the selected root slice finishes exactly at the cutoff. An earlier FIFO sibling also ends no later than the cutoff; a later overlapping si |
| V009 | `trace.mjs:154:13` | ConditionalExpression | `true` | Survived | equivalent: a slice cannot strictly contain itself; comparing it to itself makes both strict endpoint comparisons false |
| V013 | `trace.mjs:157:42` | ArithmeticOperator | `a.end + b.end` | Survived | equivalent: only equal starts use this tie-break; two retained stages at the same start already cannot chain in either order because slices advance st |
| V014 | `trace.mjs:157:21` | LogicalOperator | `a.begin - b.begin && a.end - b.end` | Survived | equivalent: on every valid chain both starts and ends strictly increase, so ordering by end on distinct starts gives the same order. An invalid set ca |
| T037 | `trace.mjs:215:47` | ArrayDeclaration | `["Stryker was here"]` | Survived | equivalent: same as T009: the nonnumeric fallback timestamp cannot pass the range checks |

## c2m — the macOS host port (`.agent/contracts/c2m.md` `## Stryker`)

Round 1 (MAIN's suites alone, before tester-18's rulings changed the code) — pure 400 killed / 54 survived, layers 105 / 12,
host 115 / 27 + 46 uncovered + 1 timeout, runner 120 / 8 — superseded by round 2 and never ruled.

Round 2, MAIN's suites + tester-18's blind ones at `wip/c2m` `b773ff8`:
`STRYKER_SUITE='tests/layout-budget-{profile,profile.blind,input,input.blind,layers,layers.blind}.test.ts'
STRYKER_MUTATE=tools/layout-budget/profile.mjs,tools/layout-budget/input.mjs,tools/layout-budget/layers.mjs`: 528 killed,
47 survived → consultant-25 (`.scratch/agents/consultant-25.md`, a non-author) ruled all 47: 24 specified, 20 equivalent,
3 open. `STRYKER_SUITE='tests/layout-budget-host*.test.ts' STRYKER_MUTATE=<host.mjs's changed lines>`: 152 killed, 2 timeouts,
24 survived, 19 uncovered; `STRYKER_SUITE='tests/layout-budget-runner*.test.ts' STRYKER_MUTATE=<runner.mjs's changed lines>`:
123 killed, 5 survived → consultant-26 (`.scratch/agents/consultant-26.md`) ruled all 50: 39 specified, 6 equivalent, 5 open
(the two timeouts among the specified: `awaitAdmission`'s return condition killed only by a sibling suite's real wait
outliving Stryker's timeout). The changed-line ranges come from `git diff -U0 5791e90` per file
(`.scratch/g4c/c2m/stryker/chain2.sh`).

The specified rows became cases, each passing on the tree — no defect: `c2m survivor cases (consultant-25 rulings …)`,
`c2m M15 survivor cases` and `c2m W3 survivor cases` in MAIN's profile, input and layers suites; the new
`tests/layout-budget-host-system.test.ts` (H001–H045: `/proc`, `spawnSync`, `loadavg` and the interval timer served
from memory or faked, so the host's DEFAULT readers run without a Mac); N005 in `tests/layout-budget-runner-darwin.test.ts`.
Round 3, the same commands: pure 552 killed, 23 survived; host 188 killed, 2 timeouts, 5 survived, 2 uncovered; runner 124
killed, 4 survived — the 34 left alive each a row ruled equivalent or open below (matched by start and end position, mutator and
replacement). The two timeouts (H001, H002, `host.mjs:337` → `false`) die by assertion in the new suite alone
(`STRYKER_MUTATE=tools/layout-budget/host.mjs:337-337`: 6 killed); host-system suite alone: 122 killed over host.mjs's
changed lines.

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| I001 | `input.mjs:18:22` | ConditionalExpression | `false` | Survived | equivalent — For a trace-derived window a null rate implies fewer than two ticks, so the retained tick check returns the same fault. |
| I002 | `input.mjs:18:41` | ConditionalExpression | `false` | Survived | equivalent — For a trace-derived window a null max gap implies fewer than two ticks, so the retained tick check returns the same fault. |
| I004 | `input.mjs:76:11` | ConditionalExpression | `false` | Survived | equivalent — Removing both tick/null tests leaves the finite-positive guard, which refuses the null rate of every sub-two-tick window. |
| I003 | `input.mjs:76:11` | LogicalOperator | `w.ticks < 2 && w.rate === null` | Survived | equivalent — A sub-two-tick window has a null rate; the combined AND still catches it, and the retained finite-positive guard catches null independently. |
| I005 | `input.mjs:76:11` | ConditionalExpression | `false` | Survived | equivalent — Removing only the tick test leaves the null-rate test; all trace-derived sub-two-tick windows have null rate. |
| I007 | `input.mjs:76:26` | ConditionalExpression | `false` | Survived | equivalent — The retained Number.isFinite check rejects null with the same no-rate fault, regardless of tick count. |
| I010 | `input.mjs:76:74` | EqualityOperator | `w.rate >= 0` | Survived | open — M15 requires a refusal, not its pool diagnostic wording: zero with >=2 ticks makes the pooled rate 0, still below the positive bar; the per-leg refusal… |
| L010 | `layers.mjs:74:33` | StringLiteral | `"Stryker was here!"` | Survived | equivalent — The replacement changes only the fallback string for an absent outcome. Neither fallback is a content or endpoint refusal; the miss still prints… |
| P001 | `profile.mjs:25:32` | OptionalChaining | `found[0][1]` | Survived | equivalent — One result from matchAll guarantees found[0] is a match array; removing optional chaining does not affect the capture or cardinality rule. |
| P004 | `profile.mjs:46:28` | Regex | `/^[ \t]*lowpowermode[ \t]+(\S)[ \t]*$/gmu` | Survived | open — M6 specifies a single valid 0/1 line and unread values, but leaves mixed output (one valid declaration plus a multi-character invalid declaration) und… |
| P010 | `profile.mjs:77:9` | MethodExpression | `line` | Survived | open — M9 does not prescribe whether whitespace-only padding beside valid ps rows is ignored or makes the table unread; the change affects only that distinct… |
| P011 | `profile.mjs:79:33` | ConditionalExpression | `false` | Survived | equivalent — The regex either returns null (caught by the first check) or supplies mandatory PPID group 2; its individual undefined check cannot fire. |
| P012 | `profile.mjs:79:55` | ConditionalExpression | `false` | Survived | equivalent — As P011, but mandatory stat group 3. |
| P013 | `profile.mjs:79:77` | ConditionalExpression | `false` | Survived | equivalent — As P011, but mandatory lstart group 4. |
| P014 | `profile.mjs:89:7` | ConditionalExpression | `true` | Survived | equivalent — Map keys come only from Number(pid); a redundant delete(null) cannot remove a row or affect table size. |
| P015 | `profile.mjs:103:7` | ConditionalExpression | `false` | Survived | equivalent — With no before CPUs, the loop adds no deltas and the retained total > 0 guard still returns NaN; the roster mismatch check also stays. |
| P017 | `profile.mjs:112:9` | LogicalOperator | `(typeof x !== 'number' \|\| typeof y !== 'number') && !Number.isFinite(x` | Survived | equivalent — The joined guard misses only non-finite numeric before counters: ±Infinity still fails the range/reset checks against a finite after, and NaN po… |
| P018 | `profile.mjs:112:9` | ConditionalExpression | `false` | Survived | equivalent — Dropping both typeof tests does not loosen Number.isFinite, which rejects nonnumbers without coercion. |
| P019 | `profile.mjs:112:9` | LogicalOperator | `typeof x !== 'number' && typeof y !== 'number'` | Survived | equivalent — Even when just one counter is nonnumeric, the retained Number.isFinite checks reject it without coercion. |
| P020 | `profile.mjs:112:9` | ConditionalExpression | `false` | Survived | equivalent — Before-counter typeof is redundant with Number.isFinite(x), which already refuses nonnumbers. |
| P021 | `profile.mjs:113:9` | ConditionalExpression | `false` | Survived | equivalent — After-counter typeof is redundant with Number.isFinite(y), which already refuses nonnumbers. |
| P022 | `profile.mjs:124:10` | ConditionalExpression | `true` | Survived | equivalent — Every admitted delta is nonnegative; a zero total implies zero idle, so 0/0 is the same NaN. Overflow to +Infinity follows the same original quo… |
| P023 | `profile.mjs:124:10` | EqualityOperator | `total >= 0` | Survived | equivalent — The comparison changes only at ±0, where the idle sum is also zero and 0/0 is the same NaN. |
| H011 | `host.mjs:469:28` | StringLiteral | `"Stryker was here!"` | NoCoverage | equivalent — on a readable Linux kernel /proc/<pid>/stat record the start-time field exists, so the fallback literal is never selected; ENOENT skips the row.… |
| H025 | `host.mjs:515:55` | StringLiteral | `"Stryker was here!"` | NoCoverage | equivalent — same failure-path masking as H021: when native child stdout is not a string, status is not 0 and out()/table() never use the fallback text. |
| H014 | `host.mjs:500:13` | ArrowFunction | `() => undefined` | Survived | open — M1 preserves Linux reads and decisions, with no Linux peer of the M8 thermal predicate. The newly exposed Linux pressure() no-pressure sentinel change… |
| H021 | `host.mjs:515:13` | ConditionalExpression | `true` | Survived | equivalent — on native spawnSync with its fixed UTF-8 pipe, status 0 yields string stdout; missing/null stdout can occur only on a failed result whose stdout… |
| H038 | `host.mjs:553:40` | StringLiteral | `"Stryker was here!"` | Survived | equivalent — all three telemetry parsers reject both the empty string and Stryker was here!; both yield exactly the same null telemetry and closure. Neither … |
| H042 | `host.mjs:609:20` | ConditionalExpression | `false` | Survived | open — M4 requires no sample for an unread tick, but does not specify the raw contention minimum on an empty set. Infinity is observable at the direct seam; … |
| H043 | `host.mjs:610:21` | ConditionalExpression | `false` | Survived | open — M4 as H042: raw empty mean NaN differs from null, but no samples are added and both journal as null. The contract does not pin the raw empty mean. |
| N003 | `runner.mjs:213:5` | ConditionalExpression | `true` | Survived | open — M1 requires the producer to tag Darwin telemetry; M7 selects the grader platform from the slot and defines its power endpoint checks, but does not spe… |
| N004 | `runner.mjs:214:5` | ConditionalExpression | `true` | Survived | open — M1/M7 as N003 for the after bracket. A genuine Linux bracket has no lowPowerMode field, so even without the platform guard it cannot match the Darwin … |
| N001 | `runner.mjs:174:61` | StringLiteral | `""` | Survived | equivalent — replacing the set's idle member cannot change a contract-admitted attempt: host-before idle returns before-idle-deadline directly, host-after id… |
| N002 | `runner.mjs:174:69` | StringLiteral | `""` | Survived | equivalent — host-before thermal is handled before the set lookup; a real host-after thermal requires a warm after-state, so an admitted nominal before class… |

M16 (`c2m.md` M16, the lock measured again on macOS): `STRYKER_SUITE='tests/layout-budget-{input,input.blind}.test.ts'
STRYKER_MUTATE=tools/layout-budget/input.mjs:<LOCK_TRIES + firstLock>`: 20 killed, 1 timeout, 1 survived → consultant-25 r2
(`.scratch/agents/consultant-25-r2.md`): M001 the TypeError's message emptied (`input.mjs:119:25`) open — M16 fixes the
TypeError, not its text; M002 the loop body emptied (a timeout on the unbounded loop) specified → the loop bounded by its
count, so the first-clean case kills it by assertion. Final: 20 killed, 1 survived (M001).

## c2i — the harness's own touch stream (`.agent/contracts/c2i.md` Accept)

`STRYKER_SUITE='tests/layout-budget-gesture.test.ts' STRYKER_MUTATE=tools/layout-budget/gesture.mjs`: round 2 (G1–G4) 129
killed, 2 timeouts, 3 survived; round 3 (+ G9 `ditherStream`, G10 `pointersOf` + `releaseFault`) 142 killed, 2 timeouts,
3 survived; round 7 (+ consultant-27's C005 case, first among the player cases so it fails before a spinning case reaches
the mutant) 143 killed, 1 timeout, 3 survived; round 8 on the landed bytes (the 20 s release bound) the same.
`STRYKER_SUITE='tests/layout-budget-{input,input.blind}.test.ts' STRYKER_MUTATE=tools/layout-budget/input.mjs`: 60 killed,
2 survived. `STRYKER_SUITE='tests/layout-budget.test.ts' STRYKER_MUTATE=tools/layout-budget/windows.mjs:43-47` (the
`longGaps` lines): 13 killed, 1 timeout. consultant-27 (`.scratch/agents/consultant-27.md`, a non-author) ruled all 8 left
alive after round 3: 4 equivalent, 1 open, 3 specified — C005 became the bounded case above; C004 and C008 are endless loops
whose timeout is the detection, no input missing.

| id | site | mutator | replacement | status | reading |
| --- | --- | --- | --- | --- | --- |
| C001 | `gesture.mjs:86:14` | EqualityOperator | `scale > 1` | Survived | equivalent — only scale 1 changes branch, and 128 / 1 is exactly 128. |
| C002 | `gesture.mjs:87:14` | EqualityOperator | `scale > 1` | Survived | equivalent — only scale 1 changes branch, and 128 × 1 is exactly 128. |
| C003 | `gesture.mjs:132:19` | ArrayDeclaration | `["Stryker was here"]` | Survived | open — G2 fixes ack and failure order, not the microtasks before a rejection; the extra value only moves the settle by one reaction. |
| C004 | `gesture.mjs:157:21` | BlockStatement | `{}` | Timeout | specified, detected — the emptied wait loop never yields; every case reaching it hangs, so the timeout is the detection. |
| C005 | `gesture.mjs:158:18` | UnaryOperator | `+lag` | Killed (round 7) | specified — a timer sleeping exactly what it is asked must land each step on its grid: [1000, 1008, 1016], the mutant [1000, 1009, 1018]. |
| C006 | `input.mjs:21:22` | ConditionalExpression | `false` | Survived | equivalent — a trace window holds a null rate only under two ticks, which the tick check already refuses. |
| C007 | `input.mjs:21:41` | ConditionalExpression | `false` | Survived | equivalent — a trace window holds a null largest gap only under two ticks, as C006. |
| C008 | `windows.mjs:44:39` | UpdateOperator | `k--` | Timeout | specified, detected — the reversed loop never reaches its bound; W4's populated windows hang on it. |

## k3e — the seam reader (`tools/layout-budget/fidelity.mjs` `CORE` … `missReader`, `.agent/contracts/k3e.md`)

`STRYKER_SUITE=tests/layout-budget-fidelity.test.ts STRYKER_TESTNAME='k3e thin seams|band waives a miss only on a gap'
STRYKER_MUTATE=tools/layout-budget/fidelity.mjs:646-646,…:679-680,…:920-1055,…:1110-1121 pnpm stryker`: Killed 148,
Timeout 65, Survived 71, NoCoverage 5. Credit: K3–K7 (green on the old grader) and K9–K18 (written after the code) kill
the seam reader's mutants beside K1, K2 and K8 (seen red at `wip/k3e-red` `cbe0fca`). Earlier passes named the cases
K12–K18 add: the cut certificate (K13 built so only A's end plane certifies, K17 rotated), the lower-paint and disk rules
(K9, K10, K16), the background readers (K14), heads (K15), the colour guard's 1-code limit (K11), vertical cores (K18).
Every survivor below awaits a ruling by a non-author (`.agent/review.md` GI-13).

| mutant | mutator | replacement | verdict |
| --- | --- | --- | --- |
| `tools/layout-budget/fidelity.mjs:679:55` | ArithmeticOperator | "want + 1" | Survived |
| `tools/layout-budget/fidelity.mjs:679:90` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:928:3` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:928:14` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:929:7` | ArithmeticOperator | "-boxSdf(p, x, y) + CORE" | Survived |
| `tools/layout-budget/fidelity.mjs:929:7` | UnaryOperator | "+boxSdf(p, x, y)" | Survived |
| `tools/layout-budget/fidelity.mjs:930:7` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:930:18` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:931:9` | ArithmeticOperator | "quadraticDepth(p, x, y) + CORE" | Survived |
| `tools/layout-budget/fidelity.mjs:932:9` | UnaryOperator | "+sdf(p, x, y)" | Survived |
| `tools/layout-budget/fidelity.mjs:941:3` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:941:14` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:944:7` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:944:18` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:944:40` | ArithmeticOperator | "x - dx" | Survived |
| `tools/layout-budget/fidelity.mjs:944:48` | ArithmeticOperator | "y - dy" | Survived |
| `tools/layout-budget/fidelity.mjs:944:66` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:944:66` | EqualityOperator | "sdf(p, x + dx, y + dy) < 0" | Survived |
| `tools/layout-budget/fidelity.mjs:944:66` | EqualityOperator | "sdf(p, x + dx, y + dy) > 0" | Survived |
| `tools/layout-budget/fidelity.mjs:944:73` | ArithmeticOperator | "x - dx" | Survived |
| `tools/layout-budget/fidelity.mjs:944:81` | ArithmeticOperator | "y - dy" | Survived |
| `tools/layout-budget/fidelity.mjs:956:35` | EqualityOperator | "-boxSdf(p, x, y) <= CORE - EDGE" | Survived |
| `tools/layout-budget/fidelity.mjs:957:34` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:957:34` | EqualityOperator | "sdf(p, x, y) <= EDGE" | Survived |
| `tools/layout-budget/fidelity.mjs:957:34` | EqualityOperator | "sdf(p, x, y) >= EDGE" | Survived |
| `tools/layout-budget/fidelity.mjs:958:7` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:958:35` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:958:49` | BooleanLiteral | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:962:5` | EqualityOperator | "Math.hypot(wx - x, wy - y) <= CORE - EDGE" | Survived |
| `tools/layout-budget/fidelity.mjs:962:34` | ArithmeticOperator | "CORE + EDGE" | Survived |
| `tools/layout-budget/fidelity.mjs:962:49` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:965:19` | MethodExpression | "Math.max(...ts.map(off))" | Survived |
| `tools/layout-budget/fidelity.mjs:968:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:968:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:968:9` | EqualityOperator | "d >= nearest + EDGE" | Survived |
| `tools/layout-budget/fidelity.mjs:968:9` | LogicalOperator | "d > nearest + EDGE && !(d > 0)" | Survived |
| `tools/layout-budget/fidelity.mjs:968:33` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:968:33` | EqualityOperator | "d >= 0" | Survived |
| `tools/layout-budget/fidelity.mjs:974:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:975:21` | ArithmeticOperator | "(x - cut.x) * cut.ux - (y - cut.y) * cut.uy" | Survived |
| `tools/layout-budget/fidelity.mjs:975:21` | ArithmeticOperator | "(x - cut.x) / cut.ux" | Survived |
| `tools/layout-budget/fidelity.mjs:975:44` | ArithmeticOperator | "(y - cut.y) / cut.uy" | Survived |
| `tools/layout-budget/fidelity.mjs:976:60` | ArithmeticOperator | "depth - STEP" | Survived |
| `tools/layout-budget/fidelity.mjs:996:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:996:9` | EqualityOperator | "i > 3 * GAP_BUDGET" | Survived |
| `tools/layout-budget/fidelity.mjs:996:37` | StringLiteral | "\"\"" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:1000:19` | ArithmeticOperator | "s / Math.SQRT2" | Survived |
| `tools/layout-budget/fidelity.mjs:1001:27` | EqualityOperator | "coreDepth(p, cx, cy) > reach" | Survived |
| `tools/layout-budget/fidelity.mjs:1003:9` | ConditionalExpression | "false" | Survived |
| `tools/layout-budget/fidelity.mjs:1003:9` | EqualityOperator | "s < GAP_FLOOR" | Survived |
| `tools/layout-budget/fidelity.mjs:1003:25` | BlockStatement | "{}" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:1004:15` | BooleanLiteral | "false" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:1008:16` | ArithmeticOperator | "cx + h" | Survived |
| `tools/layout-budget/fidelity.mjs:1008:24` | ArithmeticOperator | "cy + h" | Survived |
| `tools/layout-budget/fidelity.mjs:1008:35` | ArithmeticOperator | "cx - h" | Survived |
| `tools/layout-budget/fidelity.mjs:1008:43` | ArithmeticOperator | "cy + h" | Survived |
| `tools/layout-budget/fidelity.mjs:1008:54` | ArithmeticOperator | "cx + h" | Survived |
| `tools/layout-budget/fidelity.mjs:1008:62` | ArithmeticOperator | "cy - h" | Survived |
| `tools/layout-budget/fidelity.mjs:1008:73` | ArithmeticOperator | "cx - h" | Survived |
| `tools/layout-budget/fidelity.mjs:1008:81` | ArithmeticOperator | "cy - h" | Survived |
| `tools/layout-budget/fidelity.mjs:1010:18` | StringLiteral | "\"\"" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:1010:28` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:1038:9` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:1039:21` | OptionalChaining | "groups[k].prims" | Survived |
| `tools/layout-budget/fidelity.mjs:1039:41` | ArrayDeclaration | "[\"Stryker was here\"]" | NoCoverage |
| `tools/layout-budget/fidelity.mjs:1040:7` | CallExpression | ";" | Survived |
| `tools/layout-budget/fidelity.mjs:1050:54` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:1051:37` | EqualityOperator | "gridAt(j).sdf(x, y) < BOUNDS.band" | Survived |
| `tools/layout-budget/fidelity.mjs:1051:80` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:1052:30` | OptionalChaining | "groups[k].colour" | Survived |
| `tools/layout-budget/fidelity.mjs:1052:67` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:1110:9` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:1110:9` | EqualityOperator | "error >= BOUNDS.band" | Survived |
| `tools/layout-budget/fidelity.mjs:1112:13` | StringLiteral | "\"\"" | Survived |
| `tools/layout-budget/fidelity.mjs:1119:13` | ConditionalExpression | "true" | Survived |
| `tools/layout-budget/fidelity.mjs:1119:13` | EqualityOperator | "seamAt.length <= 4096" | Survived |


### GI-13 — the survivors ruled by a non-author (scientist-21, `.scratch/agents/scientist-21-gi13.md`)

Ids M01–M76 = the table above in order. 50 specified (48 counterexamples on the conforming grader + M75/M76, the cap S5
did not state), 17 equivalent (M02 M15 M16 M20 M21 M37 M38 M39 M63 M64 M65 M66 M67 M69 M70 M71 M74: corner permutations, unreachable nullish fallbacks, pure cache reuse, a zero
divisor's nonfinite probe), 9 open (M22 M25 M29 M32 M33 M34 M35 M36 M48: the 1e-9 precision guard's strictness at CORE, extra exterior probes, a
stricter prune of an equality cell — none changes a verdict k3e states). Two contract fixes, the grader unchanged: S5 now
states `seamAt` = the first 4,096 (`seams` counts every one), the search text one `GAP_BUDGET` per search.

Missing cases: `tests/layout-budget-fidelity.test.ts` `k3e GI-13 survivor cases` G1–G18, the probes' fixtures
(`.scratch/agents/scientist-21/gi13-*.mjs`) with the contract's verdicts (G10 + G11: a 60 s timeout, each running the seam
search to its budget by design, 2.75 s + 0.78 s alone, G10 past 5 s under Stryker's instrumentation). Rerun, same mutate
ranges, `STRYKER_TESTNAME='k3e thin seams|band waives a miss only on a gap|GI-13'`: Killed 253, Timeout 10, Survived 25,
NoCoverage 1 — the 26 alive = the 17 equivalent + 9 open, every one. The 10 timeouts replayed (each mutant applied to the
file, `vitest -t <same> --testTimeout=120000`, the file restored and `sha256sum`-checked): 944:66 ×2, 957:34 ×2, 958:49,
971:67, 975:21 and 976:60 fail by assertion (1–10 cases each); 996:9 `false` (no budget) fails G12 by assertion alone —
the whole block never ends, G10's fold searching without bound; 1051:28 `j--` exits its worker after 52 s, a
non-terminating mutant detected by non-termination, never credited as a kill.

## b2r — B2's cadence grade (`tools/layout-budget/cadence.mjs`, `.agent/contracts/b2r.md`)

`STRYKER_SUITE=tests/layout-budget-cadence.test.ts STRYKER_MUTATE=tools/layout-budget/cadence.mjs pnpm stryker`, three
runs, each alone: 380 killed, 101 survived, 85 uncovered, 2 by a timeout (19 cases) → W1–W7 (`bindingFaults`, moved from the
harness untested, and every witness branch) → 525 killed, 38 survived, 2 uncovered → X1–X4 (clause bounds, the summary,
`finalsShown`'s empty and first-revision cases, the relative zoom step) → 548 killed, 16 survived, 1 uncovered, 3 by a
timeout (30 cases; `.scratch/b2r/stryker/run3.log`). The added cases pin behaviour that already held; their credit is these
kills, as is that of the base-green cases of `wip/b2r-red` (C3, C6, S1, L1, L3, R1). The 17 left alive are ruled by
scientist-24 (`.scratch/agents/scientist-24-r3.md`), a non-author: 14 equivalent, 3 open.

| id | site | mutator | replacement | ruling |
| --- | --- | --- | --- | --- |
| S1 | 133 cadenceGrade | ObjectLiteral | the missed bootstrap's options `{}` | open: R1 pins no seed for the missed stream (`undefined >>> 0` = seed 0) |
| S2 | 135 cadenceGrade | ArithmeticOperator | `seed + 1` → `seed - 1` | open: R1 pins no offset |
| S3 | 147 cadenceGrade | ConditionalExpression | `worst !== null` → true | equivalent: `null > 50` is false; the frozen count vetoes apart |
| S4 | 193 pilotReasons | ConditionalExpression | the empty guard → false | equivalent: `Math.max()` = −Infinity never exceeds 50 |
| S5 | 198 pilotReasons | ConditionalExpression | `worst !== null` → true | equivalent: as S3 |
| S6 | 206 pilotReasons | ConditionalExpression | `p95 !== null` → true | equivalent: `null > 200` is false |
| S7 | 207 pilotReasons | ConditionalExpression | `p50 !== null` → true | equivalent: `null > 100` is false |
| S8 | 263 secondFaults | OptionalChaining | `hit?.[0]` → `hit[0]` | equivalent: reached with exactly one tuple |
| S9 | 283 secondFaults | MethodExpression | `Math.max` → `Math.min` | equivalent: only owned draw 1 precedes owned draw 2 |
| S10 | 305 gapFaults | ArrayDeclaration | the `?? []` fallback non-empty | equivalent: a string minus a gap is NaN, never within 1e-9 |
| S11 | 305 gapFaults | EqualityOperator | `< 1e-9` → `<= 1e-9` | equivalent on binary64: past 32 ms a difference is a multiple of 2⁻⁴⁷ ms |
| S12 | 327 lateFaults | ConditionalExpression | `u === undefined` → false | equivalent: one update already required |
| S13 | 331 lateFaults | EqualityOperator | `<=` → `<` at the zoom step | open: R3 sets no exact noise boundary; the control's step is ×1.001 |
| S14 | 393 bindingFaults | ConditionalExpression | `every > 0` → true | equivalent: `ms < −1` never holds |
| S15 | 393 bindingFaults | EqualityOperator | `every > 0` → `every >= 0` | equivalent: as S14 |
| S16 | 422 reportedFaults | ArrayDeclaration | `values[k] ?? []` | equivalent (uncovered): the run counts match first |
| S17 | 445 reportedFaults | OptionalChaining | `claim.delays?.` → `claim.delays.` | equivalent: absent delays return earlier |

## g7 — the network suites' cases over the producer lines they hold (`.agent/contracts/g7.md` G7-1…G7-5)

Runs on GitHub runners, `STRYKER_SUITE=tests/network-fields.test.ts` narrowed by `STRYKER_TESTNAME`, then each suite whole:

| lines | cases | killed | survived | timeout | uncovered |
| --- | --- | --- | --- | --- | --- |
| `tools/kb/network.mjs` 921–958 (`requireSound`) | G7-5 | 53 | 2 | 0 | 0 |
| `tools/kb/frames.mjs` 192–224 (`splitGuards`) | G7-1 alone / projection / fields / frames whole | 22 / 21 / 23 / 10 | 39 / 40 / 33 / 51 | 1 / 1 / 6 / 1 | 0 |
| `network.mjs` 444–490 (`ownedBy`) | G7-2, G7-3 alone | 17 | 64 | 9 | 2 |
| `frames.mjs` 279–301, `network.mjs` 403–418 + 800–833 | G7-4 alone | 20 | 91 | 1 | 3 |
| `network.mjs` 444–490, 403–418, 800–833, `frames.mjs` 279–301 | projection / fields whole | 73 / 83 | 120 / 105 | 10 / 14 | 4 / 5 |

G7-5 is red first; its two survivors (925:59, 925:127) are equivalent and it needs no credit. Union of the other runs: 269
mutants, 128 killed by a case. Of the 141 left, 89 ran no test because the producer refuses the real bag under them (credited,
`## g2`'s rule), 37 carry a ruling of `## g2` or `## g2r` by source text, column, mutator and replacement, and 15 in
`frames.mjs` were ruled by consultant-37 (`.scratch/agents/consultant-37-g7-ruling.txt`), a non-author:

| id | site | ruling |
| --- | --- | --- |
| Z01 | 202:26 the exclusion group's length test → true | equivalent: the compiler emits an exclusion as a single final group |
| Z02–Z04 | 208:7 ×2, 209:7 the date literal's own tests → true | equivalent: 212–214 still ask for `satisfies(exactly, V, less, _)` on the date's variable, which only the guard writes |
| Z05–Z07 | 210:7, 212:7, 213:7 the next literal's tests → true | equivalent: a date literal in a body always has that comparison next |
| Z08 | 219:7 `index -= 1` | specified: the reader never ends on rec12-imp08 S1; every case over the bag meets it (timeout) |
| Z09 | 283:9 the operator test → false | equivalent: no other head puts a box in argument 2 |
| Z10 | 293:27 the walk's body emptied | specified: never ends on a modal chain; F4 meets it (timeout) |
| Z11, Z12, Z15 | 295:9 ×2, 296:5 the cycle and missing-box refusal | specified: a box that is its own outer box must refuse → F4's looped frame |
| Z13 | 295:9 the missing-box test → false | specified by F4, which asks for a `FrameError` |
| Z14 | 295:65 the message emptied | open: F4 pins the error's type alone |

Rerun over the two `frames.mjs` ranges with F4's looped frame (`tests/frames.test.ts` whole, run 51332927596): Z11–Z13 killed,
Z08, Z10 and Z15 timed out, Z09 and Z14 alive as ruled.

## k3st — the styled gold, the roster, the scenes and layout:check's styled reading (`.agent/contracts/k3st.md` part 6)

Each run = one suite, default operators, `STRYKER_TEST_TIMEOUT` 30–60 s, the large ones on GitHub runners; a module's kills are the union of its
runs, because its suite only gained cases after each. Timeouts beside the kills are mutants that never end. Every mutant left alive was ruled by a
non-author, consultant-33…37 (sol; 37 astra), row by row → `.agent/contracts/k3st-mutants.md`; each witness a row calls specified is a case now, and
its mutant died by an assertion.

| module | suite | killed | timeout | left alive | rulings |
| --- | --- | --- | --- | --- | --- |
| `tools/layout-budget/styles.mjs` (the gold) | `layout-budget-styles` | 836 | 58 | 78 | consultant-35 S1–S10 |
| `raster-prims.ts` | `layout-budget-raster-prims` | 386 | 36 | 24 | consultant-33 R1–R10, Q1–Q4 |
| `arms.mjs` | `layout-budget-arms` | 76 | 2 | 0 | — |
| `glref-styles.ts` style state (101–133) | `layout-budget-style-api` + `layout-budget-state` | 79 | 0 | 0 | consultant-33 R11 (two cases) |
| `k3-scene.mjs` 80–696 | `layout-budget-scene-cases` | 740 | 0 | 154 | consultant-36, -37 S1 |
| `k3-scene.mjs` control tables | `layout-budget-state` | 70 | 4 | 6 | consultant-35 S11, -37 S1: labels |
| `k3-roster.mjs` | `layout-budget-roster`, alive in both of its two runs (every case but T5; T5 on one canvas) | all but 160, then 81 of those | — | 79 | consultant-37 R1–R4 |
| `tools/layout-probe/{bundles,styles,pixels,pieces}.ts` | `layout-probe-styles` | 1897, then 79 of 187 | 18 | 229 | consultant-34, -37 P1–P5 |
| `oracle.ts`, the lines part 5 and g4d part 2 changed | `layout-probe-styles` | — | — | 35 + 3 | consultant-34 P6, -37 O1 |

- `exemptOf` (`k3-scene.mjs` 697–760) is credited by `layout-budget-fidelity` P12, run alone over it: its five uncovered mutants of the scene run die there.
- **A value held over between cases hides their coverage**: the scene suite built its subjects once for all cases, so Stryker, which runs for a
  mutant the cases that executed its line, left out every case after the first; 58 mutants, most of them the gesture and lit-view scripts, read alive that its later cases kill. The suite
  now builds them per case.
- `oracle.ts` outside those lines keeps `pnpm layout:check` and its `inv layout:check` mutants as its firing record, never this credit.
- Last runs, 12-23: 51335015111, 51336665295, 51337788178, 51340086148.

## b3s — the motion record's reader, its gold and P1's motion read (`.agent/contracts/b3s.md`)

| module | suite | killed | timeout | left alive | rulings |
| --- | --- | --- | --- | --- | --- |
| `tools/layout-budget/move.mjs` | `layout-budget-move` | 422 + 6 | 0 | 5 | consultant-37 V1 + its second message |
| `move-gold.mjs` | `layout-budget-move` | 348 + 4 | 4 | 18 | consultant-37 V2 |
| `p1.mjs`, the lines b3s added | `layout-budget-motion.dom`, `layout-budget-layers.dom` L5 | 52 | 0 | 5 | consultant-37 V3: equivalent in the pinned Chromium, two since removed |
