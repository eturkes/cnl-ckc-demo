// g2 N1–N12. Expectations = contract + verified bag + independent g1-frame role oracle.
import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  deriveFrames,
  canonicalClause,
  readClause,
  renderClause,
  referent,
} from '../tools/kb/frames.mjs';
import { census, NETWORK_PATH } from '../tools/kb/network.mjs';
import * as tables from '../tools/kb/network-tables.mjs';
import {
  atom,
  bodyEvents,
  chain,
  concept,
  consumed,
  embeddedUnder,
  key,
  oracleFrame,
  owned,
  reading,
  readable,
  roles,
  sentenceKey,
  shared,
  starts,
  unique,
  type Event,
  type OracleFrame,
} from './support/network-oracle.js';
import {
  envelope,
  fact,
  files,
  gid,
  project,
  subjectTables,
  synthetic,
  type Network,
  type Occurrence,
} from './support/network-subject.js';
import { holds } from './support/property.js';

const scan = (input: Map<string, Uint8Array>): Map<string, string> => {
  const out = new Map<string, string>();
  for (const [path, bytes] of input) {
    const document = /data\/guidelines\/[^/]+\/pl\/([^/]+)\.pl$/u.exec(path)?.[1];
    if (document === undefined) continue;
    for (const line of new TextDecoder('utf8', { fatal: true }).decode(bytes).split('\n')) {
      const m = /^% S([1-9][0-9]*): (.*)$/u.exec(line);
      if (m === null) continue;
      const k = `${document}:${m[1] ?? ''}`;
      expect(out.has(k), `duplicate input sentence ${k}`).toBe(false);
      out.set(k, m[2] ?? '');
    }
  }
  return out;
};
const texts = scan(files);
const framed = deriveFrames(files);
const oracle = framed.frames.map(oracleFrame);
const byFrame = new Map(
  oracle.map((o) => [`${sentenceKey(o.frame)}#${String(o.frame.variant)}`, o]),
);
const examplesOf = (o: OracleFrame, e: Event): string[] =>
  unique([
    o.nouns.get(e.subject ?? '') ?? '',
    ...e.args.filter((a) => a.args[2] === '2').map((a) => o.nouns.get(a.args[3] ?? '') ?? ''),
  ]);
const sentenceSpecial = (o: OracleFrame): boolean =>
  o.heads.some((h) => h.name === 'grade') ||
  framed.records.some(
    (r) => sentenceKey(r) === sentenceKey(o.frame) && r.name === 'guideline_exclusion',
  );
const expected = oracle.flatMap((o) =>
  sentenceSpecial(o) ? [] : o.main.map((e) => ({ o, e, key: key(o, e) })),
);
let asset: Network;
let occurrences: Map<string, Occurrence>;
beforeAll(() => {
  asset = project();
  occurrences = new Map(asset.occurrences.map((o) => [o.key, o]));
});
const source = (occ: Occurrence): { o: OracleFrame; e: Event } => {
  const o = byFrame.get(`${sentenceKey(occ)}#${String(occ.variant)}`);
  const e = o?.events.find((e) => e.id === occ.event);
  if (o === undefined || e === undefined) throw new Error(`unresolvable occurrence ${occ.key}`);
  return { o, e };
};
const fullEach = <T>(values: readonly T[], check: (v: T) => void): void => {
  expect(values.length).toBeGreaterThan(0);
  for (const v of values) check(v);
  holds(
    fc.property(fc.integer({ min: 0, max: values.length - 1 }), (i) => {
      check(values[i] as T);
    }),
  );
};
const syntheticClaim = (
  document: string,
  sentence: number,
  op: string,
  extraBody = '',
): { text: string; clauses: string[] } => {
  const r = (n: number): string => gid(document, sentence, 'ref', n);
  const b = gid(document, sentence, 'box', 1);
  const body = extraBody === '' ? '' : ` :- ${extraBody}`;
  const clause = (name: string, ...args: string[]): string =>
    fact(name, ...args).slice(0, -1) + body + '.';
  return {
    text: 'It is recommended that an opioid-therapy treats a chronic-pain.',
    clauses: [
      clause('operator', 'actual', b, op),
      clause('entity', b, r(1), "'opioid-therapy'", 'countable'),
      clause('entity', b, r(2), "'chronic-pain'", 'countable'),
      clause('event', b, r(3), 'treat'),
      clause('arg', b, r(3), '1', r(1)),
      clause('arg', b, r(3), '2', r(2)),
    ],
  };
};

describe('clinical network contract', () => {
  it('N1 every bag sentence has exactly one coverage record and the asset keeps its input envelope', () => {
    const actual = asset.coverage.map(sentenceKey);
    expect(new Set(actual).size).toBe(actual.length);
    expect([...actual].sort()).toEqual([...texts.keys()].sort());
    expect(asset.schemaVersion).toBe(1);
    expect(asset.envelope).toEqual(envelope);
    expect(NETWORK_PATH).toBe('graph/clinical-network.json');
    const order = [...asset.coverage].sort(
      (a, b) => a.document.localeCompare(b.document) || a.sentence - b.sentence,
    );
    expect(asset.coverage).toEqual(order);
    const variants = new Map<string, number>();
    for (const o of oracle)
      variants.set(sentenceKey(o.frame), (variants.get(sentenceKey(o.frame)) ?? 0) + 1);
    const keys = new Map<string, string[]>();
    for (const o of asset.occurrences)
      keys.set(sentenceKey(o), [...(keys.get(sentenceKey(o)) ?? []), o.key]);
    fullEach(asset.coverage, (c) => {
      expect(c.variants, sentenceKey(c)).toBe(variants.get(sentenceKey(c)) ?? 0);
      expect([...c.occurrences].sort(), sentenceKey(c)).toEqual(
        [...(keys.get(sentenceKey(c)) ?? [])].sort(),
      );
    });
  });

  it('N2 every main event has one bucket and embedded events remain in the parent payload', () => {
    expect(asset.occurrences.map((o) => o.key).sort()).toEqual(expected.map((o) => o.key).sort());
    expect(occurrences.size).toBe(asset.occurrences.length);
    fullEach(expected, ({ o, e, key: k }) => {
      const actual = occurrences.get(k);
      expect(actual, k).toBeDefined();
      expect(actual?.bucket, k).toBe(roles(o, e).bucket);
      for (const embedded of embeddedUnder(o, e)) {
        expect(occurrences.has(key(o, embedded)), key(o, embedded)).toBe(false);
        expect(
          actual?.payload.some((h) => h.line === embedded.head.line),
          k,
        ).toBe(true);
      }
      const locations = {
        line: asset.lines.filter((x) => x.occurrences.includes(k)).length,
        loop: asset.loops.filter((x) => x.occurrences.includes(k)).length,
        shared: asset.statements.filter((x) => x.form === 'shared' && x.occurrences.includes(k))
          .length,
        statement: asset.statements.filter(
          (x) => x.form === 'statement' && x.occurrences.includes(k),
        ).length,
        example: asset.examples.filter((x) => x.occurrence === k).length,
      };
      for (const [bucket, count] of Object.entries(locations))
        expect(count > 0, `${k} in ${bucket}`).toBe(bucket === actual?.bucket);
    });
    for (const [suffix, n, embeddedVerb] of [
      ['rec05-imp25', 7, 'taper'],
      ['s60-07', 2, 'need'],
    ] as const) {
      const f = oracle.find((o) => o.frame.document.endsWith(suffix) && o.frame.sentence === n);
      expect(f).toBeDefined();
      expect(f?.events.some((e) => e.verb === embeddedVerb)).toBe(true);
      expect(f?.main.some((e) => e.verb === embeddedVerb)).toBe(false);
    }
    const instruction = oracle.find(
      (o) => o.frame.document.endsWith('s18-07') && o.frame.sentence === 1,
    );
    expect(instruction?.main.map((e) => e.verb)).toContain('misapply');
    const document = 'network-cycle';
    const b = gid(document, 1, 'box', 1);
    const r = (n: number): string => gid(document, 1, 'ref', n);
    const cycle = project(
      synthetic(document, [
        {
          text: 'It is recommended that an opioid-therapy treats a chronic-pain that worsens the opioid-therapy.',
          clauses: [
            fact('operator', 'actual', b, 'should'),
            fact('entity', b, r(1), "'opioid-therapy'", 'countable'),
            fact('entity', b, r(2), "'chronic-pain'", 'countable'),
            fact('event', b, r(3), 'treat'),
            fact('arg', b, r(3), '1', r(1)),
            fact('arg', b, r(3), '2', r(2)),
            fact('event', b, r(4), 'worsen'),
            fact('arg', b, r(4), '1', r(2)),
            fact('arg', b, r(4), '2', r(1)),
          ],
        },
      ]),
    );
    expect(cycle.coverage[0]?.form).toBe('fallback');
    expect(cycle.occurrences).toHaveLength(0);
    expect(cycle.statements).toHaveLength(1);
    expect(cycle.statements[0]?.form).toBe('fallback');
    expect(cycle.statements[0]?.concepts.slice().sort()).toEqual([
      'chronic-pain',
      'opioid-therapy',
    ]);
  });

  it('N3 every line loop and statement reading preserves its ordered chain and qualifiers', () => {
    fullEach(asset.occurrences, (occ) => {
      const { o, e } = source(occ);
      expect(occ.chain, occ.key).toEqual(chain(o, e));
      expect(occ.reading, occ.key).toBe(reading(o, e, texts.get(sentenceKey(occ)) ?? ''));
    });
    fullEach([...asset.lines, ...asset.loops], (line) => {
      expect(line.occurrences.length, line.id).toBeGreaterThan(0);
      for (const k of line.occurrences) expect(line.reading, k).toBe(occurrences.get(k)?.reading);
    });
    const negative = asset.occurrences.filter((o) => o.chain[0] === 'should' && o.chain[1] === '-');
    expect(negative.length).toBeGreaterThan(0);
    for (const o of negative) expect(o.reading, o.key).toMatch(/^should not /u);
    const document = 'network-finite';
    const claim = syntheticClaim(document, 1, 'should');
    claim.text = 'An opioid-therapy treats a chronic-pain.';
    claim.clauses = claim.clauses
      .slice(1)
      .map((line) => line.replaceAll(gid(document, 1, 'box', 1), 'actual'));
    expect(project(synthetic(document, [claim])).occurrences[0]?.reading).toBe('treats');
    claim.text = 'The source states something else.';
    expect(() => project(synthetic(document, [claim]))).toThrow('network-finite:1');
  });

  it('N4 neither a negation box nor negation-as-failure can supply a source', () => {
    const document = 'network-negation';
    const b = gid(document, 1, 'box', 1);
    const r = (n: number): string => gid(document, 1, 'ref', n);
    const body = [
      'guideline_entity(actual,C,clinician,countable)',
      'guideline_entity(actual,P,patient,countable)',
      "guideline_entity(actual,X,'positive-pain',countable)",
      'guideline_event(actual,H,have)',
      'guideline_arg(actual,H,1,P)',
      'guideline_arg(actual,H,2,X)',
      'guideline_operator(actual,B,-)',
      "guideline_entity(B,Y,'negated-pain',countable)",
      'guideline_event(B,N,have)',
      'guideline_arg(B,N,1,P)',
      'guideline_arg(B,N,2,Y)',
      "\\+ (guideline_entity(actual,Z,'naf-pain',countable), guideline_event(actual,Q,have), guideline_arg(actual,Q,1,P), guideline_arg(actual,Q,2,Z))",
    ].join(', ');
    const clause = (name: string, ...args: string[]): string =>
      `${fact(name, ...args).slice(0, -1)} :- ${body}.`;
    const model = project(
      synthetic(document, [
        {
          text: 'If a patient has a positive-pain then it is recommended that a clinician considers an opioid-therapy.',
          clauses: [
            clause('operator', 'actual', b, 'should'),
            clause('entity', b, r(1), "'opioid-therapy'", 'countable'),
            clause('event', b, r(2), 'consider'),
            clause('arg', b, r(2), '1', 'C'),
            clause('arg', b, r(2), '2', r(1)),
          ],
        },
      ]),
    );
    expect(model.occurrences).toHaveLength(1);
    expect(model.occurrences[0]?.sources).toEqual(['positive-pain']);
    fullEach(asset.occurrences, (occ) => {
      const { o, e } = source(occ);
      if (roles(o, e).rule.sources === 'S2')
        expect(occ.sources, occ.key).toEqual(starts(o).filter((s) => s !== occ.target));
    });
  });

  it('N5 independent T1 T2 T3 and S1 S2 S3 S4 oracle reproduces every occurrence', () => {
    fullEach(asset.occurrences, (occ) => {
      const { o, e } = source(occ);
      const r = roles(o, e);
      expect(
        {
          actor: occ.actor,
          target: occ.target,
          sources: occ.sources,
          rule: occ.rule,
          bucket: occ.bucket,
        },
        occ.key,
      ).toEqual({
        actor: r.actor,
        target: r.target,
        sources: r.sources,
        rule: r.rule,
        bucket: r.bucket,
      });
    });
    // Generated claims move actor, object, starts, quantities and modal structure independently.
    holds(
      fc.property(
        fc.record({
          actor: fc.constantFrom('clinician', 'patient', 'opioid-therapy'),
          target: fc.constantFrom('chronic-pain', 'patient', 'duration', 'opioid-therapy'),
          starts: fc.uniqueArray(fc.constantFrom('acute-pain', 'chronic-pain', 'opioid-therapy'), {
            maxLength: 3,
          }),
          negative: fc.boolean(),
          quantity: fc.integer({ min: 2, max: 500 }),
        }),
        (claim) => {
          const document = 'network-generated';
          const r = (n: number): string => gid(document, 1, 'ref', n);
          const outer = gid(document, 1, 'box', 1);
          const context = claim.negative ? gid(document, 1, 'box', 2) : outer;
          const body = [
            'guideline_entity(actual,P,patient,countable)',
            ...claim.starts.flatMap((noun, i) => [
              `guideline_entity(actual,X${String(i)},'${noun}',countable)`,
              `guideline_event(actual,H${String(i)},have)`,
              `guideline_arg(actual,H${String(i)},1,P)`,
              `guideline_arg(actual,H${String(i)},2,X${String(i)})`,
            ]),
          ].join(', ');
          const h = (name: string, ...args: string[]): string =>
            `${fact(name, ...args).slice(0, -1)} :- ${body}.`;
          const input = synthetic(document, [
            {
              text: 'It is recommended that a clinician considers an opioid-therapy.',
              clauses: [
                h('operator', 'actual', outer, 'should'),
                ...(claim.negative ? [h('operator', outer, context, '-')] : []),
                h('entity', context, r(1), `'${claim.actor}'`, 'countable'),
                h('entity', context, r(2), `'${claim.target}'`, 'countable'),
                h('cardinality', context, r(2), 'na', 'geq', String(claim.quantity)),
                h('event', context, r(3), 'consider'),
                h('arg', context, r(3), '1', r(1)),
                h('arg', context, r(3), '2', r(2)),
              ],
            },
          ]);
          const reference = deriveFrames(input).frames.map(oracleFrame)[0];
          const event = reference?.main[0];
          if (reference === undefined || event === undefined)
            throw new Error('generated claim has no event');
          const actual = project(input).occurrences[0];
          const expected = roles(reference, event);
          expect(actual).toBeDefined();
          expect({
            actor: actual?.actor,
            target: actual?.target,
            sources: actual?.sources,
            rule: actual?.rule,
            bucket: actual?.bucket,
          }).toEqual({
            actor: expected.actor,
            target: expected.target,
            sources: expected.sources,
            rule: expected.rule,
            bucket: expected.bucket,
          });
          expect(actual?.reading).toBe(`${claim.negative ? 'should not' : 'should'} consider`);
          expect(
            actual?.payload.some(
              (p) => p.name === 'cardinality' && p.args.includes(String(claim.quantity)),
            ),
          ).toBe(true);
        },
      ),
    );
    for (const t of ['T1', 'T2', 'T3'])
      expect(asset.occurrences.some((o) => o.rule.target === t)).toBe(true);
    for (const s of ['S1', 'S2', 'S3', 'S4'])
      expect(asset.occurrences.some((o) => o.rule.sources === s)).toBe(true);
    const duration = asset.occurrences.filter((o) => o.document.endsWith('s47-16'));
    expect(duration.length).toBeGreaterThan(0);
    for (const o of duration)
      expect(
        o.sources.some((s) => tables.TIME_WORD.test(s)),
        o.key,
      ).toBe(false);
  });

  it('N6 owned consequent literals are consumed once or retained with their complete payload', () => {
    fullEach(asset.occurrences, (occ) => {
      const { o, e } = source(occ);
      const used = consumed(o, e);
      const own = owned(o, e);
      for (const h of own) {
        expect(occ.lines, `${occ.key} owned ${String(h.line)}`).toContain(h.line);
        if (used.has(h.line)) continue;
        const p = occ.payload.find((p) => p.line === h.line);
        expect(p, `${occ.key} payload ${String(h.line)} ${h.name}`).toBeDefined();
        expect(p?.name, occ.key).toBe(h.name);
        expect(p?.args, `${occ.key} args ${String(h.line)}`).toEqual(
          h.args.slice(1).map((a) => o.nouns.get(a) ?? o.properties.get(a) ?? a),
        );
      }
      expect(new Set(occ.lines).size, occ.key).toBe(occ.lines.length);
      expect(new Set(occ.payload.map((p) => p.line)).size, occ.key).toBe(occ.payload.length);
    });
  });

  it('N7 joint negation or possibility becomes one shared statement rather than per-event lines', () => {
    const document = 'network-shared';
    const cases = ['-', 'may', 'can', 'should', 'must'].map((op, i) => {
      const n = i + 1;
      const b = gid(document, n, 'box', 1);
      const r = (k: number): string => gid(document, n, 'ref', k);
      return {
        text:
          op === '-'
            ? 'It is false that an opioid-therapy treats a chronic-pain and prevents a severe-pain.'
            : `An opioid-therapy ${op} treat a chronic-pain and prevent a severe-pain.`,
        clauses: [
          fact('operator', 'actual', b, op),
          fact('entity', b, r(1), "'opioid-therapy'", 'countable'),
          fact('entity', b, r(2), "'chronic-pain'", 'countable'),
          fact('entity', b, r(3), "'severe-pain'", 'countable'),
          ...[
            ['treat', 4, 2],
            ['prevent', 5, 3],
          ].flatMap(([v, id, obj]) => [
            fact('event', b, r(Number(id)), String(v)),
            fact('arg', b, r(Number(id)), '1', r(1)),
            fact('arg', b, r(Number(id)), '2', r(Number(obj))),
          ]),
        ],
      };
    });
    const model = project(synthetic(document, cases));
    for (let sentence = 1; sentence <= 5; sentence += 1) {
      const os = model.occurrences.filter((o) => o.sentence === sentence);
      expect(os).toHaveLength(2);
      for (const o of os) expect(o.bucket).toBe(sentence <= 3 ? 'shared' : 'line');
      if (sentence <= 3) {
        const statements = model.statements.filter(
          (s) => s.sentence === `${document}:${String(sentence)}`,
        );
        expect(statements).toHaveLength(1);
        expect(statements[0]?.occurrences.slice().sort()).toEqual(os.map((o) => o.key).sort());
        expect(statements[0]?.concepts.slice().sort()).toEqual(
          ['opioid-therapy', 'chronic-pain', 'severe-pain'].sort(),
        );
        expect(
          model.lines.some((l) => l.occurrences.some((k) => os.some((o) => o.key === k))),
        ).toBe(false);
      }
    }
    fullEach(
      expected.filter(({ o, e }) => shared(o, e)),
      ({ key: k }) => expect(occurrences.get(k)?.bucket, k).toBe('shared'),
    );
  });

  it('N8 guard supersession payload condition and document kind participate in complete line identity', () => {
    // Equal ACE text + roles + reading. Only metadata or payload changes; guards must not vanish.
    const document = 'network-identity';
    const base = syntheticClaim(document, 1, 'should');
    const scope = syntheticClaim(document, 2, 'should', "\\+ guideline_exclusion('scope')");
    const dated = syntheticClaim(
      document,
      3,
      'should',
      'guideline_evaluation_date(D), guideline_satisfies(exactly,D,less,20221229)',
    );
    const superseded = syntheticClaim(document, 4, 'should');
    superseded.clauses.push(
      fact(
        'supersession',
        "'network-identity'",
        '4',
        "source('new-law','https://example.org/law')",
        '20221229',
      ),
    );
    const duplicate = syntheticClaim(document, 5, 'should');
    const payload = syntheticClaim(document, 6, 'should');
    payload.clauses.push(
      fact(
        'pp',
        gid(document, 6, 'box', 1),
        gid(document, 6, 'ref', 3),
        'with',
        gid(document, 6, 'ref', 4),
      ),
      fact(
        'entity',
        gid(document, 6, 'box', 1),
        gid(document, 6, 'ref', 4),
        "'naloxone'",
        'countable',
      ),
    );
    const condition = syntheticClaim(
      document,
      7,
      'should',
      "guideline_entity(actual,A,'patient',countable)",
    );
    condition.text =
      'If there is a patient then it is recommended that an opioid-therapy treats a chronic-pain.';
    const model = project(
      synthetic(document, [base, scope, dated, superseded, duplicate, payload, condition]),
    );
    const owner = (sentence: number): Network['lines'][number] => {
      const k = model.occurrences.find((o) => o.sentence === sentence)?.key;
      const line = model.lines.find((l) => k !== undefined && l.occurrences.includes(k));
      if (line === undefined) throw new Error(`N8 missing line for sentence ${String(sentence)}`);
      return line;
    };
    expect(owner(1).id).toBe(owner(5).id);
    expect(owner(1).occurrences).toHaveLength(2);
    expect(new Set([1, 2, 3, 4, 6, 7].map((n) => owner(n).id)).size).toBe(6);
    // The real asset's merge provenance is total: every listed key exists and keeps its ends.
    fullEach(asset.lines, (line) => {
      for (const k of line.occurrences) {
        const occ = occurrences.get(k);
        expect(occ, k).toBeDefined();
        expect(occ?.sources, k).toContain(line.source);
        expect(occ?.target, k).toBe(line.target);
        expect(occ?.kind, k).toBe(line.kind);
        expect(occ?.superseded !== null, k).toBe(line.superseded);
      }
    });
  });

  it('N9 every exclusion supersession and guard survives without an evaluation-date exemption', () => {
    const exclusion = framed.records.filter((r) => r.name === 'guideline_exclusion');
    const supersession = framed.records.filter((r) => r.name === 'guideline_supersession');
    expect(exclusion).toHaveLength(12);
    expect(asset.boundaries.conditions).toHaveLength(8);
    expect(asset.boundaries.concept).toBe('recommendation');
    expect(asset.boundaries.reading).toBe('recommendations do not apply');
    expect(asset.boundaries.conditions.flatMap((c) => c.sources.map(sentenceKey)).sort()).toEqual(
      exclusion.map(sentenceKey).sort(),
    );
    // Records with alpha-equivalent clause bodies share a condition, never English-text keys.
    const bodyKey = (r: (typeof exclusion)[number]): string => {
      const path = [...files.keys()].find((p) => p.endsWith(`/pl/${r.document}.pl`));
      const lines = new TextDecoder().decode(files.get(path ?? '')).split('\n');
      let s = 0;
      const text = lines.find((line) => {
        const m = /^% S([0-9]+):/u.exec(line);
        if (m !== null) s = Number(m[1]);
        return s === r.sentence && line.startsWith('guideline_exclusion(');
      });
      if (text === undefined) throw new Error('exclusion clause missing');
      const { head, body } = readClause(text);
      const canonical = canonicalClause(head, body);
      return renderClause(canonical.head, canonical.body);
    };
    const groups = new Map<string, string[]>();
    for (const r of exclusion)
      groups.set(bodyKey(r), [...(groups.get(bodyKey(r)) ?? []), sentenceKey(r)]);
    expect(
      asset.boundaries.conditions.map((c) => c.sources.map(sentenceKey).sort().join('\0')).sort(),
    ).toEqual([...groups.values()].map((g) => g.sort().join('\0')).sort());
    fullEach(asset.boundaries.conditions, (c) => {
      expect(c.id).toBe(sentenceKey(c.sources[0] as { document: string; sentence: number }));
      expect(c.text).toBe(texts.get(c.id));
    });
    expect(supersession).toHaveLength(3);
    for (const r of supersession) {
      const os = asset.occurrences.filter((o) => sentenceKey(o) === sentenceKey(r));
      expect(os.length, sentenceKey(r)).toBeGreaterThan(0);
      const recordSource = /^source\('((?:[^']|'')*)','((?:[^']|'')*)'\)$/u.exec(r.args[2] ?? '');
      expect(recordSource, sentenceKey(r)).not.toBeNull();
      for (const o of os)
        expect(o.superseded, o.key).toEqual({
          law: (recordSource?.[1] ?? '').replaceAll("''", "'"),
          url: (recordSource?.[2] ?? '').replaceAll("''", "'"),
          date: Number(r.args[3]),
        });
    }
    fullEach(asset.occurrences, (occ) => {
      const { o, e } = source(occ);
      const ancestors = new Set<string>([e.context]);
      let ctx = e.context;
      while (ctx !== 'actual') {
        const parent = o.contexts.get(ctx)?.parent;
        if (parent === undefined) break;
        ancestors.add(parent);
        ctx = parent;
      }
      const guards = o.frame.heads.filter(
        (h) => h.name === 'guideline_operator' && ancestors.has(referent(o.frame, h.args[1] ?? '')),
      );
      const scope = unique(
        guards.map((h) => h.guards.scope).filter((s): s is string => s !== null),
      );
      const dates = unique(
        guards.map((h) => h.guards.supersession).filter((s): s is string => s !== null),
      );
      expect(occ.guards.scope === null, occ.key).toBe(scope.length === 0);
      if (scope.length > 0) expect(atom(String(occ.guards.scope)), occ.key).toBe(atom(scope[0]));
      expect(occ.guards.supersession === null, occ.key).toBe(dates.length === 0);
      if (dates.length > 0) expect(Number(occ.guards.supersession), occ.key).toBe(Number(dates[0]));
    });
  });

  it('N10 every example stays sentence-reachable and item-searchable without becoming a concept', () => {
    const cases = expected.filter(({ o, e }) => roles(o, e).bucket === 'example');
    expect(asset.examples).toHaveLength(cases.length);
    fullEach(cases, ({ o, e, key: k }) => {
      const example = asset.examples.find((x) => x.occurrence === k);
      expect(example, k).toBeDefined();
      expect(example?.sentence, k).toBe(sentenceKey(o.frame));
      expect(example?.items.slice().sort(), k).toEqual(examplesOf(o, e).sort());
      expect(
        asset.coverage.find((c) => sentenceKey(c) === sentenceKey(o.frame))?.occurrences,
        k,
      ).toContain(k);
      for (const item of example?.items ?? []) {
        expect(
          asset.examples.filter((x) => x.items.includes(item)).map((x) => x.occurrence),
          item,
        ).toContain(k);
        expect(
          asset.concepts.some((c) => c.id === item),
          item,
        ).toBe(false);
      }
      expect(
        asset.lines.some((l) => l.occurrences.includes(k)),
        k,
      ).toBe(false);
      expect(
        asset.loops.some((l) => l.occurrences.includes(k)),
        k,
      ).toBe(false);
    });
    expect(asset.examples.some((x) => x.sentence === 'cdc2022-opioid-rec05:9')).toBe(true);
    expect(asset.examples.some((x) => x.sentence === 'cdc2022-opioid-rec05:10')).toBe(true);
  });

  it('N11 every condition is its own complete controlled-language sentence and concepts keep KB nouns', () => {
    fullEach(asset.coverage, (c) => expect(c.text, sentenceKey(c)).toBe(texts.get(sentenceKey(c))));
    fullEach(asset.concepts, (c) => {
      expect(c.label, c.id).toBe(readable(c.id));
      expect(concept(c.id), c.id).toBe(true);
    });
    const sourceNouns = new Set(oracle.flatMap((o) => [...o.nouns.values()]));
    for (const c of asset.concepts) expect(sourceNouns.has(c.id), c.id).toBe(true);
  });

  it('N12 declared tables equal their independent census partition without overlaps or dual concept complements', () => {
    const subjects = new Set<string>();
    const complements = new Set<string>();
    const situations = new Set<string>();
    const time = new Set<string>();
    for (const o of oracle) {
      for (const e of bodyEvents(o).filter((e) => e.context === 'actual' && !e.head.negated)) {
        const noun = o.nouns.get(e.subject ?? '');
        if (noun !== undefined) subjects.add(noun);
      }
      for (const e of o.main) {
        const r = roles(o, e);
        if (e.args.every((a) => a.args[2] !== '2')) {
          for (const p of e.phrases) complements.add(`${e.verb} ${p.args[2] ?? ''}`);
          expect(
            e.phrases.filter(
              (p) =>
                tables.COMPLEMENTS.has(`${e.verb} ${p.args[2] ?? ''}`) &&
                concept(o.nouns.get(p.args[3] ?? '') ?? null),
            ).length,
            key(o, e),
          ).toBeLessThanOrEqual(1);
        }
        if (!concept(r.actor) && starts(o).filter((s) => s !== r.target).length === 0)
          for (const p of e.phrases.filter((p) => p.args[2] === 'for')) {
            const noun = o.nouns.get(p.args[3] ?? '');
            if (noun !== undefined) situations.add(noun);
          }
        // Read candidate targets before time-data rejection.
        const object = e.args.find((a) => a.args[2] === '2');
        const nouns =
          object !== undefined && o.nouns.has(object.args[3] ?? '')
            ? [o.nouns.get(object.args[3] ?? '')]
            : object !== undefined && o.properties.has(object.args[3] ?? '')
              ? e.phrases
                  .filter((p) => p.args[2] === 'for')
                  .map((p) => o.nouns.get(p.args[3] ?? ''))
              : object === undefined
                ? e.phrases
                    .filter((p) => tables.COMPLEMENTS.has(`${e.verb} ${p.args[2] ?? ''}`))
                    .map((p) => o.nouns.get(p.args[3] ?? ''))
                : [];
        for (const n of nouns) if (n !== undefined && tables.TIME_WORD.test(n)) time.add(n);
      }
    }
    const actual = subjectTables();
    const partition = (
      name: string,
      candidates: Set<string>,
      included: Iterable<string>,
      excluded: Record<string, string[]>,
    ): void => {
      const yes = [...included];
      const no = Object.values(excluded).flat();
      expect(new Set([...yes, ...no]).size, `${name} overlaps or duplicates`).toBe(
        yes.length + no.length,
      );
      expect([...yes, ...no].sort(), name).toEqual([...candidates].sort());
    };
    partition('patient roles', subjects, actual.PATIENT_ROLES, actual.PATIENT_ROLE_EXCLUSIONS);
    partition('complements', complements, actual.COMPLEMENTS, actual.COMPLEMENT_EXCLUSIONS);
    partition('situations', situations, actual.SITUATIONS.keys(), actual.SITUATION_EXCLUSIONS);
    partition('time data', time, actual.TIME_DATA, actual.TIME_DATA_EXCLUSIONS);
    const publicCensus = census(framed.frames, tables);
    expect([...publicCensus.subjects.keys()].sort()).toEqual([...subjects].sort());
    expect([...publicCensus.complements.keys()].sort()).toEqual([...complements].sort());
    expect([...publicCensus.situations.keys()].sort()).toEqual([...situations].sort());
    expect([...publicCensus.targets.keys()].filter((n) => tables.TIME_WORD.test(n)).sort()).toEqual(
      [...time].sort(),
    );
    holds(
      fc.property(fc.constantFrom(...subjects), (noun) => {
        expect(
          actual.PATIENT_ROLES.has(noun) ||
            Object.values(actual.PATIENT_ROLE_EXCLUSIONS).flat().includes(noun),
          noun,
        ).toBe(true);
      }),
    );
  });
});
