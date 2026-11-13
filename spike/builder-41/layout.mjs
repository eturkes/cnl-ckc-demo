import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import cytoscape from 'cytoscape';
import fcose from 'cytoscape-fcose';
import fontverter from 'fontverter';
import { Blob, Face, Font, Buffer, Variation, shape } from 'harfbuzzjs';

cytoscape.use(fcose);
const network = JSON.parse(readFileSync(new URL('./network.json', import.meta.url)));
const fontPath = new URL('../../node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2', import.meta.url);
const raw = readFileSync(fontPath);
const sfnt = await fontverter.convert(raw, 'sfnt');
const rawCmap = new Face(new Blob(raw)).collectUnicodes().length;
const face = new Face(new Blob(sfnt));
const font = new Font(face);
font.setVariations([new Variation('wght', 400)]);
const FONT_PX = 12, WRAP_PX = 110, PAINS = ['acute-pain', 'subacute-pain', 'chronic-pain'];
const widths = new Map();
const width = (text) => {
  if (!widths.has(text)) {
    const b = new Buffer(); b.addText(text); b.guessSegmentProperties(); shape(font, b);
    widths.set(text, b.getGlyphPositions().reduce((sum, g) => sum + g.xAdvance, 0) / face.upem * FONT_PX);
  }
  return widths.get(text);
};
const wrap = (text) => {
  const lines = []; let line = '';
  for (const word of text.split(/\s+/u)) {
    const next = line ? `${line} ${word}` : word;
    if (line && width(next) > WRAP_PX) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return { text: lines.join('\n'), width: Math.max(...lines.map(width)), height: lines.length * FONT_PX };
};
const nodes = network.nodes.map((n) => ({ ...n, label: wrap(n.id.replaceAll('-', ' ')) }));
const elements = [...nodes.map((n) => ({ data: { id: n.id, w: n.label.width + 12, h: n.label.height + 12 } })), ...network.lines.map((e) => ({ data: e }))];
const cy = cytoscape({ headless: true, styleEnabled: true, elements, style: [{ selector: 'node', style: { width: 'data(w)', height: 'data(h)' } }], layout: { name: 'preset' } });
const random = Math.random; let t = 1;
Math.random = () => { t = (t + 0x6d2b79f5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const start = performance.now();
try {
  cy.layout({ name: 'fcose', animate: false, fit: false, randomize: true, quality: 'proof', nodeDimensionsIncludeLabels: false, nodeRepulsion: () => 900000, idealEdgeLength: () => 260, edgeElasticity: () => 0.15, nodeSeparation: 140, gravity: 0.05, numIter: 5000, fixedNodeConstraint: PAINS.map((nodeId, i) => ({ nodeId, position: { x: (i - 1) * 1000, y: -1200 } })) }).run();
} finally { Math.random = random; }
const layoutMs = performance.now() - start;
console.log(JSON.stringify({ event: 'layout-end', layoutMs, nodes: nodes.length, lines: network.lines.length, loops: network.lines.filter((e) => e.source === e.target).length, rawCmap, sfntCmap: face.collectUnicodes().length }));
for (const n of nodes) n.position = { ...cy.getElementById(n.id).position() };
// Each pair ceases overlapping at min(horizontal separation zoom, vertical separation zoom).
// A lower-priority label waits through every higher-priority label that is itself visible.
const priority = [...nodes].sort((a, b) => {
  const ia = PAINS.indexOf(a.id), ib = PAINS.indexOf(b.id);
  return (ia < 0 ? 3 : ia) - (ib < 0 ? 3 : ib) || b.degree - a.degree || a.id.localeCompare(b.id, 'en');
});
for (let i = 0; i < priority.length; i++) {
  const a = priority[i]; let z = 0;
  for (let j = 0; j < i; j++) {
    const b = priority[j];
    const dx = Math.abs(a.position.x - b.position.x), dy = Math.abs(a.position.y - b.position.y);
    const zx = dx ? ((a.label.width + b.label.width) / 2 + 8) / dx : Infinity;
    const zy = dy ? ((a.label.height + b.label.height) / 2 + 8) / dy : Infinity;
    const separation = Math.min(zx, zy);
    if (separation > b.revealZoom) z = Math.max(z, separation);
  }
  a.revealZoom = z;
}
const out = { font: { family: 'Atkinson Hyperlegible Next', weight: 400, px: FONT_PX, wrapPx: WRAP_PX, rawCmap, sfntCmap: face.collectUnicodes().length }, nodes, lines: network.lines, painRow: PAINS.map((id) => ({ id, ...nodes.find((n) => n.id === id).position })) };
writeFileSync(process.argv[2] ?? new URL('./layout.json', import.meta.url), JSON.stringify(out));
if (process.env.KEEP_CORE !== '1') cy.destroy();
console.log(JSON.stringify({ event: 'done', destroyed: cy.destroyed(), totalMs: performance.now() - start }));
