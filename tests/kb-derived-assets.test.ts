import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { verifyBag } from '../tools/kb/bag.mjs';
import { deriveProvenance } from '../tools/kb/provenance.mjs';
import { payloadSource, ROOT } from '../tools/kb/paths.mjs';

interface EvidenceChunk {
  schemaVersion: number;
  id: string;
  label: string;
  region: { id: string; sourceFile: string; page: number; section: string };
  source: { text: string };
  ace: { text: string; sentences: { number: number; text: string }[] };
  alignment: {
    unit: string;
    spans: { group: number; side: 'source' | 'ace'; start: number; end: number; text: string }[];
  };
  projection: { region: string; kept: string; dropped: string };
  clauses: { line: number; sentence: number | null; predicate: string; text: string }[];
}

const archives = readdirSync(join(ROOT, 'kb')).filter((name) => name.endsWith('.tar.gz'));
if (archives.length !== 1) throw new Error(`expected one KB bag, found ${String(archives.length)}`);
const { files } = verifyBag(readFileSync(join(ROOT, 'kb', archives[0] as string)));
const provenance = deriveProvenance(files);

const evidence = (id: string): EvidenceChunk => {
  const chunk = provenance.chunks.find(({ document }) => document === id);
  if (chunk === undefined) throw new Error(`missing test evidence ${id}`);
  return chunk.model as EvidenceChunk;
};

describe('bag-derived provenance assets', () => {
  it('joins every document and exact combined-source clause once', () => {
    expect(provenance.stats).toMatchObject({ documents: 492, clauses: 18_845 });
    expect(provenance.chunks).toHaveLength(492);
    expect(new Set(provenance.chunks.map(({ path }) => path)).size).toBe(492);

    const combined = payloadSource(files).source.split('\n');
    const lines = new Set<number>();
    for (const clause of provenance.clauses) {
      expect(lines.has(clause.line), `duplicate combined line ${String(clause.line)}`).toBe(false);
      lines.add(clause.line);
      expect(combined[clause.line - 1]).toBe(clause.text);
    }
    expect(
      provenance.chunks.reduce(
        (total, chunk) => total + (chunk.model as EvidenceChunk).clauses.length,
        0,
      ),
    ).toBe(provenance.stats.clauses);
  });

  it('resolves an ordinal source passage, physical page, sentences, and code-point spans', () => {
    const chunk = evidence('cdc2022-opioid-rec01');
    expect(chunk.region).toEqual({
      id: 'B3-02',
      sourceFile: 'source/box3-extraction.txt',
      page: 13,
      section: 'BOX 3 > Recommendation 1',
    });
    expect(chunk.source.text).toBe(
      'Nonopioid therapies are at least as effective as opioids for many common types of acute pain. Clinicians should maximize use of nonpharmacologic and nonopioid pharmacologic therapies as appropriate for the specific condition and patient and only consider opioid therapy for acute pain if benefits are anticipated to outweigh risks to the patient. Before prescribing opioid therapy for acute pain, clinicians should discuss with patients the realistic benefits and known risks of opioid therapy (recommendation category: B; evidence type: 3).',
    );
    expect(chunk.ace.sentences.map(({ text }) => text)).toEqual(chunk.ace.text.split('\n'));
    expect(chunk.ace.sentences.map(({ number }) => number)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(chunk.projection.region).toBe(chunk.region.id);
    expect(chunk.label).toBe('unreviewed');

    for (const span of chunk.alignment.spans) {
      const value = span.side === 'ace' ? chunk.ace.text : chunk.source.text;
      expect(Array.from(value).slice(span.start, span.end).join('')).toBe(span.text);
    }
  });

  it('copies the verified PDF bytes and serializes deterministically', () => {
    expect(
      Buffer.from(provenance.pdf.bytes).equals(Buffer.from(files.get(provenance.pdf.source) ?? [])),
    ).toBe(true);
    const again = deriveProvenance(files);
    expect(again.index.bytes.equals(provenance.index.bytes)).toBe(true);
    expect(
      again.chunks.every(({ bytes }, index) => {
        const expected = provenance.chunks[index];
        return expected !== undefined && bytes.equals(expected.bytes);
      }),
    ).toBe(true);
  });

  it('refuses an unsafe source path and a dishonest alignment offset before emission', () => {
    const coverage = [...files.keys()].find((path) => path.endsWith('/coverage.tsv'));
    if (coverage === undefined) throw new Error('coverage fixture missing');
    const unsafe = new Map(files);
    unsafe.set(
      coverage,
      Buffer.from(
        Buffer.from(files.get(coverage) ?? [])
          .toString('utf8')
          .replace('source/box3-extraction.txt', 'source/../box3-extraction.txt'),
      ),
    );
    expect(() => deriveProvenance(unsafe)).toThrow(/unsafe-source-path/u);

    const alignment = [...files.keys()].find((path) =>
      path.endsWith('/align/cdc2022-opioid-rec01.tsv'),
    );
    if (alignment === undefined) throw new Error('alignment fixture missing');
    const badOffset = new Map(files);
    badOffset.set(
      alignment,
      Buffer.from(
        Buffer.from(files.get(alignment) ?? [])
          .toString('utf8')
          .replace(/^([^\t]+\t[^\t]+\t)[0-9]+/u, (_match, prefix: string) => `${prefix}999999`),
      ),
    );
    expect(() => deriveProvenance(badOffset)).toThrow(/alignment-span/u);
  });

  it('admits every uncovered class the upstream coverage grammar declares, and no other', () => {
    const coverage = [...files.keys()].find((path) => path.endsWith('/coverage.tsv'));
    if (coverage === undefined) throw new Error('coverage fixture missing');
    const original = Buffer.from(files.get(coverage) ?? []).toString('utf8');
    const reclass = (text: string, cls: string): string => {
      const next = text.replace('\tuncovered(heading: ', `\tuncovered(${cls}: `);
      expect(next, cls).not.toBe(text);
      return next;
    };
    // One derivation grades all seven: a full pass costs ~0.35 s, and the suite's accepted load
    // envelope is 2.9× a 5000 ms timeout. The bag carries five classes; two heading rows take the rest.
    const all = reclass(reclass(original, 'notice'), 'inexpressible');
    for (const cls of [
      'heading',
      'process',
      'external',
      'aim',
      'descriptive',
      'notice',
      'inexpressible',
    ]) {
      expect(all, cls).toContain(`\tuncovered(${cls}: `);
    }
    expect(() => deriveProvenance(new Map(files).set(coverage, Buffer.from(all)))).not.toThrow();
    const undeclared = new Map(files).set(coverage, Buffer.from(reclass(original, 'ineffable')));
    expect(() => deriveProvenance(undeclared)).toThrow(/coverage-status/u);
  });
});
