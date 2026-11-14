// The subject is the public producer, not an oracle. NETWORK_PLANT supplies present-but-wrong
// generated data to the unchanged graders. No disk bytes or producer implementation are read.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyBag } from '../../tools/kb/bag.mjs';
import { deriveClinicalNetwork } from '../../tools/kb/network.mjs';
import * as tables from '../../tools/kb/network-tables.mjs';

export const PLANTED: string | null = null;
export const plant = (id: string): boolean => (process.env['NETWORK_PLANT'] ?? PLANTED) === id;
export type Network = ReturnType<typeof deriveClinicalNetwork>;
export type Occurrence = Network['occurrences'][number];
export const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const archive = readdirSync(join(root, 'kb')).find((s) => s.endsWith('.tar.gz'));
if (archive === undefined) throw new Error('network subject: bag missing');
export const files = verifyBag(readFileSync(join(root, 'kb', archive))).files;
export const envelope = { input: '0'.repeat(64), producer: '1'.repeat(64), tables: '2'.repeat(64) };
export const subjectTables = (): typeof tables => {
  if (!plant('N12')) return tables;
  const PATIENT_ROLES = new Set(tables.PATIENT_ROLES);
  PATIENT_ROLES.delete('patient');
  return { ...tables, PATIENT_ROLES };
};
export const project = (input = files): Network => {
  const asset = deriveClinicalNetwork(input, envelope, subjectTables());
  if (plant('N1')) asset.coverage.pop();
  if (plant('N2')) asset.occurrences.pop();
  if (plant('N3')) {
    const o = asset.occurrences.find((x) => x.reading.includes('should not'));
    if (o !== undefined) o.reading = o.reading.replace('should not', 'should');
  }
  if (plant('N4')) {
    const o = asset.occurrences.find((x) => x.document === 'network-negation');
    if (o !== undefined) o.sources = ['negated-pain'];
  }
  if (plant('N5')) {
    const o = asset.occurrences.find((x) => x.document.endsWith('s47-16'));
    if (o !== undefined) {
      o.sources = ['hour'];
      o.rule.sources = 'S3';
    }
  }
  if (plant('N6')) {
    const o = asset.occurrences.find((x) => x.payload.some((p) => p.name === 'pp'));
    if (o !== undefined) o.payload = o.payload.filter((p) => p.name !== 'pp');
  }
  if (plant('N7')) {
    const o = asset.occurrences.find((x) => x.bucket === 'shared');
    if (o !== undefined) o.bucket = 'line';
  }
  if (plant('N8') && input !== files && asset.lines.length > 1) {
    const first = asset.lines[0];
    const second = asset.lines[1];
    if (first !== undefined && second !== undefined) {
      first.occurrences.push(...second.occurrences);
      asset.lines.splice(1, 1);
    }
  }
  if (plant('N9')) asset.boundaries.conditions.pop();
  if (plant('N10')) {
    const item = asset.examples[0]?.items[0];
    if (item !== undefined) asset.concepts.push({ id: item, label: item.replaceAll('-', ' ') });
  }
  if (plant('N11')) {
    const c = asset.coverage[0];
    if (c !== undefined) c.text = 'Reduced condition.';
  }
  return asset;
};

export const synthetic = (
  document: string,
  sentences: { text: string; clauses: string[] }[],
): Map<string, Uint8Array> => {
  const encode = (s: string): Uint8Array => new TextEncoder().encode(s);
  const pl = sentences
    .map((s, i) => `% S${String(i + 1)}: ${s.text}\n${s.clauses.join('\n')}\n`)
    .join('\n');
  return new Map([
    [`data/guidelines/network/pl/${document}.pl`, encode(pl)],
    [
      'data/guidelines/network/coverage.tsv',
      encode(
        `id\tfile\tpage\tsection\tstatus\nR1\tsource.txt\tp1\tRecommendation 1\tace(${document})\n`,
      ),
    ],
  ]);
};
export const gid = (document: string, sentence: number, kind: 'ref' | 'box', n: number): string =>
  `'$guideline_id'(${kind === 'box' ? 'context' : 'product'},'${document}',${String(sentence)},${kind}(${String(n)}),[])`;
export const fact = (name: string, ...args: string[]): string =>
  `guideline_${name}(${args.join(',')}).`;
