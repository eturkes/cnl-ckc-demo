// `pnpm contrast:check` — prove every colour pair the UI actually renders meets
// its WCAG 2.2 threshold.
//
// The pairs are DECLARED rather than discovered. A checker that walks the
// rendered DOM cannot run in this gate, because the jsdom project has no canvas
// and axe-core reports every `color-contrast` result as `incomplete`. Declaring
// the pairs also keeps the check honest in the other direction: a combination
// that never co-occurs on screen is not evidence of anything, so it is absent.
//
// Usage: node tools/contrast.mjs

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { requireFiring } from './control.mjs';
import { FILLED } from './kb/network-codebook.mjs';
import { ROOT } from './kb/paths.mjs';

const CSS = join(ROOT, 'src/app.css');

/** SC 1.4.3 normal text. */
const NORMAL = 4.5;
/** SC 1.4.3 large text (24px up, or 18.66px up bold) and SC 1.4.11 non-text. */
const LARGE = 3;

/**
 * The clinical network's concept fills (`.agent/contracts/g3.md`): one per codebook class that
 * carries its own fill, then `--concept-other`, shared by every other class and by no class.
 */
export const CLASS_FILLS = Object.freeze([
  ...FILLED.map((id) => `--concept-${id}`),
  '--concept-other',
]);

/**
 * Every foreground/background pair the shipped UI renders, with the use site it
 * stands for. `min` is the threshold that applies to that site, not the highest
 * one available: holding a 1px border to 4.5:1 would force a darker rule than
 * the design needs and prove nothing SC 1.4.11 asks for.
 *
 * @type {{fg: string, bg: string, min: number, where: string}[]}
 */
const PAIRS = [
  { fg: '--text', bg: '--surface', min: NORMAL, where: 'body text on the page' },
  { fg: '--text-muted', bg: '--surface', min: NORMAL, where: 'status line, colophon, legend' },
  { fg: '--text', bg: '--surface-raised', min: NORMAL, where: 'combobox and listbox text' },
  { fg: '--text-muted', bg: '--surface-raised', min: NORMAL, where: 'combobox prompt and caret' },
  { fg: '--text', bg: '--surface-sunken', min: NORMAL, where: 'disclosure body text' },
  { fg: '--text-muted', bg: '--surface-sunken', min: NORMAL, where: 'disclosure secondary text' },
  { fg: '--action-text', bg: '--action', min: NORMAL, where: 'Run and Cancel button labels' },
  { fg: '--action-text', bg: '--warn', min: NORMAL, where: 'Retry button label' },
  { fg: '--action', bg: '--surface', min: NORMAL, where: 'the h1 wordmark and links' },
  { fg: '--action', bg: '--surface-raised', min: NORMAL, where: 'disclosure summary marker' },
  { fg: '--warn', bg: '--surface', min: NORMAL, where: 'alert text beside its rule' },
  {
    fg: '--warn',
    bg: '--surface-raised',
    min: NORMAL,
    where: 'notice in an opened corpus document',
  },
  { fg: '--border', bg: '--surface', min: LARGE, where: 'field and panel borders' },
  { fg: '--border', bg: '--surface-raised', min: LARGE, where: 'listbox border against its fill' },
  { fg: '--action', bg: '--surface-raised', min: LARGE, where: 'active option fill boundary' },
  { fg: '--focus-ring', bg: '--surface', min: LARGE, where: 'focus indicator on the page' },
  { fg: '--focus-ring', bg: '--surface-raised', min: LARGE, where: 'focus indicator on a field' },
  {
    fg: '--focus-ring',
    bg: '--surface-sunken',
    min: LARGE,
    where: 'focus on a chat tag, card or source link',
  },
  { fg: '--text-muted', bg: '--surface-sunken', min: LARGE, where: 'chat model tag border' },
  { fg: '--action-text', bg: '--action', min: LARGE, where: 'selected option text on its fill' },
  // The graph canvas. A node label is small bold text on its own fill, so it takes NORMAL;
  // the fill itself is a graphical object on the canvas and takes LARGE. Both themes are
  // graded, which is what holds the dark palette to the same bar as the light one.
  { fg: '--graph-label', bg: '--graph-document', min: NORMAL, where: 'label on a source node' },
  { fg: '--graph-label', bg: '--graph-entity', min: NORMAL, where: 'label on a concept node' },
  { fg: '--graph-label', bg: '--graph-event', min: NORMAL, where: 'label on an action node' },
  { fg: '--graph-label', bg: '--graph-operator', min: NORMAL, where: 'label on a modality node' },
  { fg: '--graph-label', bg: '--graph-value', min: NORMAL, where: 'label on an attribute node' },
  { fg: '--graph-label', bg: '--graph-path', min: NORMAL, where: 'label on a proof-path node' },
  { fg: '--graph-label', bg: '--action', min: NORMAL, where: 'label on the selected node' },
  { fg: '--graph-document', bg: '--surface-sunken', min: LARGE, where: 'source node on canvas' },
  { fg: '--graph-entity', bg: '--surface-sunken', min: LARGE, where: 'concept node on canvas' },
  { fg: '--graph-event', bg: '--surface-sunken', min: LARGE, where: 'action node on canvas' },
  { fg: '--graph-operator', bg: '--surface-sunken', min: LARGE, where: 'modality node on canvas' },
  { fg: '--graph-value', bg: '--surface-sunken', min: LARGE, where: 'attribute node on canvas' },
  { fg: '--graph-path', bg: '--surface-sunken', min: LARGE, where: 'the proof path on canvas' },
  { fg: '--graph-edge', bg: '--surface-sunken', min: LARGE, where: 'relation strokes on canvas' },
  {
    fg: '--graph-highlight',
    bg: '--surface-sunken',
    min: LARGE,
    where: 'highlighted relation strokes on canvas',
  },
  { fg: '--action', bg: '--surface-sunken', min: LARGE, where: 'the selected node on canvas' },
  {
    fg: '--graph-path',
    bg: '--surface-raised',
    min: NORMAL,
    where: 'proof edge label on its pill',
  },
  // The clinical network's concept fills: graphical objects on the canvas. Each label sits
  // below its node on its own `--surface-raised` background, so no label is graded on a fill.
  ...CLASS_FILLS.map((fg) => ({
    fg,
    bg: '--surface-sunken',
    min: LARGE,
    where: 'concept node on the clinical network',
  })),
];

/**
 * @param {string} css
 * @param {RegExp} selector
 * @param {string} name
 * @returns {Map<string, string>}
 */
const tokenBlock = (css, selector, name) => {
  const body = selector.exec(css)?.[1];
  if (body === undefined) throw new Error(`${CSS}: no ${name} block`);
  /** @type {Map<string, string>} */
  const tokens = new Map();
  for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    if (name !== undefined && value !== undefined) tokens.set(name, value.trim());
  }
  return tokens;
};

/**
 * `#rgb` and `#rrggbb` only. Any other notation throws rather than degrading to
 * a guess, so an unparseable colour can never read as a passing pair.
 *
 * @param {string} value @param {string} name @returns {[number, number, number]}
 */
export const rgb = (value, name) => {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(value.trim())?.[1];
  if (hex === undefined) throw new Error(`${name}: ${value} is not a hex colour`);
  // `replace` rather than a spread: spreading the match group loses its string
  // type, and the doubling callback then reads as `any`.
  const digits = hex.length === 3 ? hex.replace(/./g, (d) => d + d) : hex;
  /** @param {number} i @returns {number} */
  const channel = (i) => Number.parseInt(digits.slice(i * 2, i * 2 + 2), 16);
  return [channel(0), channel(1), channel(2)];
};

/**
 * WCAG relative luminance: sRGB channels linearized, then weighted.
 *
 * @param {number[]} channels @returns {number}
 */
const luminance = (channels) => {
  /** @param {number} c @returns {number} */
  const linear = (c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [r = 0, g = 0, b = 0] = channels;
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
};

/** @param {number[]} a @param {number[]} b @returns {number} */
const contrast = (a, b) => {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/**
 * Every declared pair, graded in each theme it is given.
 *
 * @param {[string, Map<string, string>][]} themes @returns {string[]}
 */
const gradePairs = (themes) => {
  /** @type {string[]} */
  const failures = [];
  for (const [theme, tokens] of themes) {
    for (const { fg, bg, min, where } of PAIRS) {
      const [fgValue, bgValue] = [tokens.get(fg), tokens.get(bg)];
      if (fgValue === undefined) throw new Error(`${fg} is not defined for ${theme}`);
      if (bgValue === undefined) throw new Error(`${bg} is not defined for ${theme}`);
      // Floor rather than round: 4.4999 must not report as 4.5 and pass.
      const ratio = Math.floor(contrast(rgb(fgValue, fg), rgb(bgValue, bg)) * 100) / 100;
      if (ratio < min) {
        failures.push(`${theme}: ${fg} on ${bg} = ${ratio}:1, need ${min}:1 — ${where}`);
      }
    }
  }
  return failures;
};

/**
 * Both themes' tokens out of `src/app.css`: the dark block overrides the light one.
 *
 * @returns {{light: Map<string, string>, dark: Map<string, string>}}
 */
export const themeTokens = () => {
  const css = readFileSync(CSS, 'utf8');
  const light = tokenBlock(css, /:root\s*\{([^}]*)\}/, ':root');
  const darkOverrides = tokenBlock(
    css,
    /:root\[data-theme=['"]dark['"]\]\s*\{([^}]*)\}/,
    'dark theme',
  );
  const dark = new Map(light);
  for (const [name, value] of darkOverrides) dark.set(name, value);
  return { light, dark };
};

const main = () => {
  const { light, dark } = themeTokens();
  if (PAIRS.length === 0) throw new Error('the pair table is empty');

  // Control: the shipped tokens with one foreground collapsed onto its own background. It
  // grades 1:1, so a run that reports no failure here has stopped grading the real palette.
  const collapsed = new Map(light).set('--text', light.get('--surface') ?? '');
  const control = requireFiring(
    'contrast',
    { mutation: '--text collapsed onto --surface', expect: ['light: --text on --surface = 1:1'] },
    () => gradePairs([['light', collapsed]]),
  );

  /** @type {[string, Map<string, string>][]} */
  const themes = [
    ['light', light],
    ['dark', dark],
  ];
  const failures = gradePairs(themes);

  const unused = [...light.keys()].filter(
    (name) =>
      !name.startsWith('--font-') &&
      name !== '--page-top' &&
      !PAIRS.some((p) => p.fg === name || p.bg === name),
  );
  if (unused.length > 0) failures.push(`colour tokens in no pair: ${unused.join(', ')}`);

  if (failures.length > 0) {
    console.error(`contrast: ${failures.length} failure(s)`);
    for (const line of failures) console.error(`  ${line}`);
    process.exit(1);
  }
  console.log(`contrast: ${String(PAIRS.length * 2)} light/dark pairs pass, control: ${control}`);
};

if (process.argv[1] === import.meta.filename) main();
