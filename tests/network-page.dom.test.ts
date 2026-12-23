// g5 (.agent/contracts/g5.md): the network page over a mocked canvas adapter — load and failure
// states (P1, F1–F3), handles (P2), the first view (P3), kind chips (P4), relation items (P5), the
// views (P6), boundaries (P7), selection (P8), the trace input (P9), the legend (P10), the table
// (P11), the canvas calls (P12), copy and accessibility in both locales (P13). Expectations come from
// the contract, the constructed asset and the catalogs, never from the page's own model.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import axe from 'axe-core';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EN } from '../src/i18n/en.js';
import { JA } from '../src/i18n/ja.js';
import { locale, messages } from '../src/i18n/locale.svelte.js';
import type { LayoutAsset, NetworkAsset } from '../src/network/asset.ts';
import ClinicalNetwork from '../src/network/ClinicalNetwork.svelte';
import { NETWORK_ASSET_URL, NETWORK_LAYOUT_URL, type NetworkTrace } from '../src/network/index.ts';

import { LAW, TEXT, occurrence, tiny, tinyLayout } from './network-fixture.ts';
import { reactiveProps, type NetworkProps } from './support/network-props.svelte.ts';

const canvas = vi.hoisted(() => ({
  mounts: 0,
  onSelect: undefined as ((id: string) => void) | undefined,
  fail: '',
  shown: [] as unknown[],
  /** Every call but the camera's, in order. */
  calls: [] as unknown[][],
  zooms: [] as number[],
  destroyed: 0,
  camera: { zoom: 0.4, pan: { x: 0, y: 0 }, minZoom: 0.25, maxZoom: 1 },
}));
vi.mock('../src/network/canvas.ts', () => ({
  mountNetworkCanvas: (_container: HTMLElement, selected: (id: string) => void) => {
    canvas.mounts += 1;
    canvas.onSelect = selected;
    return {
      show: (view: unknown) => {
        if (canvas.fail !== '') throw new Error(canvas.fail);
        canvas.shown.push(view);
        canvas.calls.push(['show', (view as { kind: string }).kind]);
      },
      kinds: (on: readonly string[]) => canvas.calls.push(['kinds', ...on]),
      highlight: (ids: readonly string[] | null) => canvas.calls.push(['highlight', ids]),
      zoomTo: (zoom: number) => canvas.zooms.push(zoom),
      camera: () => canvas.camera,
      destroy: () => {
        canvas.destroyed += 1;
      },
    };
  },
}));

// The trace layout stands in for fcose: the page owes it the input and draws what it returns.
const focus = vi.hoisted(() => ({
  loads: 0,
  fail: '',
  inputs: [] as { subject: string | null; ids: readonly string[] }[],
}));
vi.mock('../src/network/focus.ts', () => {
  focus.loads += 1;
  class FocusError extends Error {
    override name = 'FocusError';
  }
  return {
    FocusError,
    layoutFocus: (input: { subject: string | null; ids: readonly string[] }) => {
      focus.inputs.push(input);
      if (focus.fail !== '') throw new FocusError(focus.fail);
      return { nodes: input.ids.map((id, at) => ({ id, x: at * 50, y: at * 7, W: 60, H: 16 })) };
    },
  };
});

const ROOT = join(import.meta.dirname, '..');
const sorted = <T extends { readonly id: string }>(rows: readonly T[]): T[] =>
  [...rows].sort((a, b) => (a.id < b.id ? -1 : 1));
/** The constructed asset with the three pain types the view controls open. */
const pageAsset = (): NetworkAsset => {
  const asset = tiny();
  return {
    ...asset,
    concepts: sorted([
      ...asset.concepts,
      { id: 'chronic-pain', label: 'chronic pain', class: 'condition' },
      { id: 'subacute-pain', label: 'subacute pain', class: 'condition' },
    ]),
  };
};
const json = (value: unknown, status = 200): Response =>
  new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  });
type Route = () => Promise<Response>;
interface Served {
  /** The asset both routes serve, when a case needs more than the constructed one. */
  readonly asset?: NetworkAsset;
  readonly network?: Route;
  readonly layout?: Route;
}

let root: HTMLElement;
let app: ReturnType<typeof mount> | undefined;
let fetched: string[];
let props: NetworkProps;

const serve = (routes: Served = {}): { asset: NetworkAsset; layout: LayoutAsset } => {
  const asset = routes.asset ?? pageAsset();
  const layout = tinyLayout(asset);
  const network = routes.network ?? (() => Promise.resolve(json(asset)));
  const drawn = routes.layout ?? (() => Promise.resolve(json(layout)));
  vi.stubGlobal('fetch', (input: RequestInfo | URL) => {
    const href = input instanceof Request ? input.url : String(input);
    fetched.push(href);
    if (href === NETWORK_ASSET_URL) return network();
    if (href === NETWORK_LAYOUT_URL) return drawn();
    return Promise.reject(new Error(`unexpected fetch ${href}`));
  });
  return { asset, layout };
};
const all = <T extends Element = HTMLElement>(selector: string, within: ParentNode = root): T[] => [
  ...within.querySelectorAll<T>(selector),
];
const one = <T extends Element = HTMLElement>(selector: string, within: ParentNode = root): T => {
  const nodes = all<T>(selector, within);
  expect(nodes.length, selector).toBe(1);
  const [node] = nodes;
  if (node === undefined) throw new Error(`missing ${selector}`);
  return node;
};
const none = (selector: string): void => {
  expect(all(selector), selector).toHaveLength(0);
};
const text = (node: Node | null | undefined): string =>
  node?.textContent?.replace(/\s+/gu, ' ').trim() ?? '';
const tap = (node: HTMLElement): void => {
  node.click();
  flushSync();
};
const network = (): HTMLElement => one('[data-network]');
const notice = (): string | null =>
  root.querySelector('[data-network-notice]')?.getAttribute('data-network-notice') ?? null;
const relations = (within: ParentNode = root): string[] =>
  all('[data-relation]', within).map((item) => item.getAttribute('data-relation') ?? '');
const lastShown = (): unknown => canvas.shown.at(-1);
const mountPage = (initial: Partial<NetworkProps> = {}): void => {
  props = reactiveProps({ trace: null, traceRequest: 0, ...initial });
  app = mount(ClinicalNetwork, { target: root, props });
  flushSync();
};
const ready = async (): Promise<void> => {
  await vi.waitFor(() => expect(root.querySelector('[data-network]')).not.toBeNull());
  flushSync();
};
/** Mounted, both assets in, the first view drawn. */
const open = async (
  initial: Partial<NetworkProps> = {},
  routes: Served = {},
): Promise<{ asset: NetworkAsset; layout: LayoutAsset }> => {
  const served = serve(routes);
  mountPage(initial);
  await ready();
  await vi.waitFor(() => expect(notice()).not.toBe('loading'));
  flushSync();
  return served;
};
const view = (id: string): void => tap(one(`[data-view-control="${id}"]`));
const select = (id: string): void => {
  canvas.onSelect?.(id);
  flushSync();
};
const t = () => messages.current;
const TRACE: NetworkTrace = {
  question: 'Which rules does this proof cite?',
  source: 'r1',
  lines: [10, 30],
  evaluationDate: '2020-01-31',
};

beforeEach(() => {
  locale.set('en');
  root = document.createElement('div');
  document.body.append(root);
  fetched = [];
  Object.assign(canvas, { mounts: 0, onSelect: undefined, fail: '', destroyed: 0 });
  canvas.shown.length = 0;
  canvas.calls.length = 0;
  canvas.zooms.length = 0;
  focus.fail = '';
  focus.inputs.length = 0;
  // jsdom lays nothing out, so it has none; where a request lands is `network-section`'s A3.
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(async () => {
  if (app !== undefined) await unmount(app);
  app = undefined;
  root.remove();
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  vi.unstubAllGlobals();
  locale.set('en');
  localStorage.clear();
});

describe('P1 load', () => {
  it('P1.1 fetches the network and its layout once each and shows no network before the asset', async () => {
    let release: (response: Response) => void = () => undefined;
    const { asset } = serve({
      network: () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    });
    mountPage();
    await vi.waitFor(() => expect(fetched).toHaveLength(2));
    expect([...fetched].sort()).toEqual([NETWORK_ASSET_URL, NETWORK_LAYOUT_URL].sort());
    none('[data-network]');
    expect(text(one('[data-network-loading]'))).toBe(t().DESCRIPTIONS.networkLoading);
    release(json(asset));
    await ready();
    none('[data-network-loading]');
    expect(fetched).toHaveLength(2);
  });

  it.each([
    ['a refused connection', () => Promise.reject(new Error('socket closed')), 'socket closed'],
    ['a server error', () => Promise.resolve(json({}, 503)), '503'],
    ['a missing asset', () => Promise.resolve(json({}, 404)), '404'],
    ['a body that is no JSON', () => Promise.resolve(new Response('<html>')), ''],
  ] as const)(
    'P1.2 %s is the page failure, and Try again fetches the network again',
    async (_name, failing, word) => {
      let broken = true;
      const { asset } = serve({
        network: () => (broken ? failing() : Promise.resolve(json(asset))),
      });
      mountPage();
      await vi.waitFor(() => expect(root.querySelector('[data-network-failure]')).not.toBeNull());
      none('[data-network]');
      none('[data-relation]');
      const failure = text(one('[data-network-failure]'));
      expect(failure).toContain(t().TEXT.networkLoadFailed('').trim());
      expect(failure).toContain(word);
      broken = false;
      const before = fetched.filter((href) => href === NETWORK_ASSET_URL).length;
      const retry = one('[data-action="network-retry"]');
      expect(text(retry)).toBe(t().LABELS.networkTryAgain);
      tap(retry);
      await ready();
      none('[data-network-failure]');
      expect(fetched.filter((href) => href === NETWORK_ASSET_URL)).toHaveLength(before + 1);
      expect(network().getAttribute('data-view')).toBe('pain');
    },
  );

  it.each([
    ['a refused connection', () => Promise.reject(new Error('layout gone'))],
    ['a server error', () => Promise.resolve(json({}, 404))],
    ['another schema version', () => Promise.resolve(json({ schemaVersion: 2 }))],
  ] as const)('P1.3 a layout lost to %s costs the drawing alone', async (_name, failing) => {
    await open({}, { layout: failing });
    expect(notice()).toBe('unavailable');
    expect(text(one('[data-network-notice]'))).toContain(
      t().TEXT.networkDrawingUnavailable('').trim(),
    );
    expect(canvas.mounts).toBe(1);
    expect(canvas.shown).toHaveLength(0);
    expect(relations()).toEqual(['line:1', 'line:2', 'line:4']);
    view('boundaries');
    expect(all('[data-boundary-condition]')).toHaveLength(1);
    view('full');
    one<HTMLDetailsElement>('[data-network-table]').open = true;
    one('[data-network-table]').dispatchEvent(new Event('toggle'));
    flushSync();
    expect(all('[data-table-row]')).toHaveLength(6);
  });

  it('P1.4 mounts the adapter once, before the layout arrives, and destroys it on unmount', async () => {
    let release: (response: Response) => void = () => undefined;
    const { layout } = serve({
      layout: () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    });
    mountPage();
    await ready();
    expect(canvas.mounts).toBe(1);
    expect(notice()).toBe('loading');
    expect(canvas.shown).toHaveLength(0);
    release(json(layout));
    await vi.waitFor(() => expect(canvas.shown).toHaveLength(1));
    expect(notice()).toBeNull();
    expect(canvas.mounts).toBe(1);
    if (app !== undefined) await unmount(app);
    app = undefined;
    expect(canvas.destroyed).toBe(1);
  });
});

describe('failure rows', () => {
  it('F1 an asset of another schema version is the page failure, by name', async () => {
    serve({ network: () => Promise.resolve(json({ ...pageAsset(), schemaVersion: 2 })) });
    mountPage();
    await vi.waitFor(() => expect(root.querySelector('[data-network-failure]')).not.toBeNull());
    expect(text(one('[data-network-failure]'))).toContain('schemaVersion 2');
    none('[data-network]');
    none('[data-relation]');
  });

  it('F1 an asset whose records dangle is the page failure, by name', async () => {
    const asset = pageAsset();
    const broken = { ...asset, loops: [{ ...asset.loops[0], concept: 'ghost' }] };
    serve({ network: () => Promise.resolve(json(broken)) });
    mountPage();
    await vi.waitFor(() => expect(root.querySelector('[data-network-failure]')).not.toBeNull());
    expect(text(one('[data-network-failure]'))).toContain('ghost');
    none('[data-network]');
  });

  it('F2 a layout of another network draws nothing and keeps the lists', async () => {
    const asset = pageAsset();
    const other = tinyLayout({ ...asset, envelope: { ...asset.envelope, input: 'zz' } });
    await open({}, { layout: () => Promise.resolve(json(other)) });
    expect(notice()).toBe('mismatch');
    expect(text(one('[data-network-notice]'))).toBe(t().DESCRIPTIONS.networkDrawingMismatch);
    expect(canvas.shown).toHaveLength(0);
    expect(relations()).toEqual(['line:1', 'line:2', 'line:4']);
    view('full');
    expect(canvas.shown).toHaveLength(0);
    none('[data-action="network-zoom-in"]');
  });

  it('F3 an adapter that throws from show costs the drawing alone, and a later view draws again', async () => {
    canvas.fail = 'no context';
    await open();
    expect(notice()).toBe('failed');
    expect(text(one('[data-network-notice]'))).toContain('no context');
    expect(relations()).toEqual(['line:1', 'line:2', 'line:4']);
    canvas.fail = '';
    view('full');
    expect(notice()).toBeNull();
    expect(lastShown()).toMatchObject({ kind: 'full' });
  });
});

describe('P2 + P3 handles and the first view', () => {
  it('P3.1 opens on acute pain, its relationships listed, the pain control pressed alone', async () => {
    await open();
    expect(network().getAttribute('data-view')).toBe('pain');
    expect(network().getAttribute('data-pain')).toBe('acute-pain');
    expect(relations()).toEqual(['line:1', 'line:2', 'line:4']);
    const controls = all('[data-view-control]');
    expect(controls.map((c) => c.getAttribute('data-view-control'))).toEqual([
      'acute-pain',
      'subacute-pain',
      'chronic-pain',
      'full',
      'boundaries',
    ]);
    expect(controls.map(text)).toEqual([
      'acute pain',
      'subacute pain',
      'chronic pain',
      t().LABELS.networkFull,
      t().LABELS.networkBoundaries,
    ]);
    expect(controls.map((c) => c.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
      'false',
      'false',
      'false',
    ]);
    expect(controls.every((c) => c instanceof HTMLButtonElement)).toBe(true);
  });

  it('P2.2 the page reads in one order: views, search, drawing, kinds, legend, panel, table', async () => {
    await open();
    const order = [
      '[data-view-control]',
      '[data-network-search]',
      '[data-network-canvas]',
      '[data-kind-filter]',
      '[data-legend-class]',
      '[data-network-panel]',
      '[data-network-table]',
    ];
    const nodes = order.map((selector) => {
      const node = root.querySelector(selector);
      if (node === null) throw new Error(`missing ${selector}`);
      return node;
    });
    const follows = nodes
      .slice(1)
      .map((node, at) =>
        (nodes[at]?.compareDocumentPosition(node) ?? 0) & Node.DOCUMENT_POSITION_FOLLOWING
          ? null
          : order[at + 1],
      );
    expect(follows.filter((selector) => selector !== null)).toEqual([]);
  });

  it('P2.1 each view carries its own handles and no other view handle', async () => {
    await open();
    const handles = (): Record<string, string | null> =>
      Object.fromEntries(
        ['data-view', 'data-pain', 'data-concept', 'data-rule'].map((name) => [
          name,
          network().getAttribute(name),
        ]),
      );
    view('chronic-pain');
    expect(handles()).toEqual({
      'data-view': 'pain',
      'data-pain': 'chronic-pain',
      'data-concept': null,
      'data-rule': null,
    });
    expect(one('[data-view-control="chronic-pain"]').getAttribute('aria-pressed')).toBe('true');
    expect(one('[data-view-control="acute-pain"]').getAttribute('aria-pressed')).toBe('false');
    view('full');
    expect(handles()).toEqual({
      'data-view': 'full',
      'data-pain': null,
      'data-concept': null,
      'data-rule': null,
    });
    select('naloxone');
    expect(handles()).toEqual({
      'data-view': 'concept',
      'data-pain': null,
      'data-concept': 'naloxone',
      'data-rule': null,
    });
    expect(all('[data-view-control][aria-pressed="true"]')).toHaveLength(0);
    tap(one('[data-relation="line:3"] [data-rule-control="r1:2"]'));
    expect(handles()).toEqual({
      'data-view': 'rule',
      'data-pain': null,
      'data-concept': null,
      'data-rule': 'r1:2',
    });
    view('boundaries');
    expect(handles()).toEqual({
      'data-view': 'boundaries',
      'data-pain': null,
      'data-concept': null,
      'data-rule': null,
    });
    expect(one('[data-view-control="boundaries"]').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('P4 kind chips', () => {
  it('P4.1 start pressed, name their kinds, and each toggles its own kind alone', async () => {
    await open();
    const chip = (kind: string): HTMLElement => one(`[data-kind-filter="${kind}"]`);
    expect(
      ['recommendation', 'implementation', 'supporting'].map((kind) => [
        text(chip(kind)),
        chip(kind).getAttribute('aria-pressed'),
      ]),
    ).toEqual([
      [t().LABELS.networkKindRecommendation, 'true'],
      [t().LABELS.networkKindImplementation, 'true'],
      [t().LABELS.networkKindSupporting, 'true'],
    ]);
    tap(chip('supporting'));
    expect(chip('supporting').getAttribute('aria-pressed')).toBe('false');
    expect(chip('recommendation').getAttribute('aria-pressed')).toBe('true');
    expect(chip('implementation').getAttribute('aria-pressed')).toBe('true');
  });

  it('P4.2 a kind switched off leaves the lists, the table and the drawn lines without it', async () => {
    await open();
    expect(lastShown()).toMatchObject({ kind: 'focus', lines: ['line:1', 'line:2', 'line:4'] });
    const shows = canvas.shown.length;
    tap(one('[data-kind-filter="supporting"]'));
    expect(relations()).toEqual(['line:1', 'line:2']);
    expect(canvas.shown).toHaveLength(shows + 1);
    expect(lastShown()).toMatchObject({
      kind: 'focus',
      subject: 'acute-pain',
      lines: ['line:1', 'line:2'],
    });
    one<HTMLDetailsElement>('[data-network-table]').open = true;
    one('[data-network-table]').dispatchEvent(new Event('toggle'));
    flushSync();
    expect(all('[data-table-row]').map((row) => row.getAttribute('data-table-row'))).toEqual([
      'line:1',
      'line:2',
    ]);
    tap(one('[data-kind-filter="supporting"]'));
    expect(relations()).toEqual(['line:1', 'line:2', 'line:4']);
  });

  it('P4.3 with no kind on, the list says so and holds no relation', async () => {
    await open();
    for (const kind of ['recommendation', 'implementation', 'supporting'])
      tap(one(`[data-kind-filter="${kind}"]`));
    none('[data-relation]');
    expect(text(one('[data-network-panel]'))).toContain(t().DESCRIPTIONS.networkNoKinds);
    expect(lastShown()).toMatchObject({ kind: 'focus', lines: [] });
  });
});

describe('P5 relation item', () => {
  it('P5.1 a line shows its source, its reading and its target as the asset holds them', async () => {
    await open();
    const item = one('[data-relation="line:1"]');
    expect(item.getAttribute('data-form')).toBe('line');
    expect(
      all('[data-concept-control]', item).map((c) => [c.dataset['conceptControl'], text(c)]),
    ).toEqual([
      ['acute-pain', 'acute pain'],
      ['opioid-therapy', 'opioid therapy'],
    ]);
    const reading = one('[data-reading]', item);
    expect(text(reading)).toBe('should not consider');
    expect(reading.tagName).toBe('SPAN');
    expect(text(one('[data-relation-kind]', item))).toBe(t().LABELS.networkFromRecommendation);
    expect(text(one('[data-scope-note]', item))).toBe(t().LABELS.networkScope);
    expect(all('[data-superseded-date]', item)).toHaveLength(0);
    expect(
      all('[data-rule-control]', item).map((c) => [c.dataset['ruleControl'], text(c)]),
    ).toEqual([['r1:1', t().TEXT.networkOpenRule('r1', 1)]]);
    expect(all('[data-starts-note]', item)).toHaveLength(0);
  });

  it('P5.2 a relation without the scope guard carries no scope note, and names its kind', async () => {
    await open();
    const item = one('[data-relation="line:4"]');
    expect(all('[data-scope-note]', item)).toHaveLength(0);
    expect(text(one('[data-relation-kind]', item))).toBe(t().LABELS.networkFromSupporting);
    expect(all('[data-rule-control]', item).map((c) => c.dataset['ruleControl'])).toEqual([
      's1:1',
      's1:2',
    ]);
  });

  it('P5.3 a rule with several starts says its lines are one rule', async () => {
    await open();
    const note = one('[data-relation="line:2"] [data-starts-note]');
    expect(text(note)).toBe(t().TEXT.networkStarts(['acute pain', 'naloxone']));
    expect(text(note)).toMatch(/one rule/iu);
    expect(text(note)).toMatch(/no relationship between/iu);
  });

  it('P5.4 a loop reads as advice about its concept, never the concept twice', async () => {
    await open();
    select('opioid-therapy');
    const item = one('[data-relation="loop:2"]');
    expect(item.getAttribute('data-form')).toBe('loop');
    expect(all('[data-concept-control]', item).map((c) => c.dataset['conceptControl'])).toEqual([
      'opioid-therapy',
    ]);
    expect(text(item)).toContain(t().LABELS.networkAdviceAbout);
    expect(text(one('[data-reading]', item))).toBe('should obtain');
    expect(text(one('[data-relation-kind]', item))).toBe(t().LABELS.networkFromImplementation);
  });

  it('P5.5 a superseded relation is struck and names its date, its law and the law link', async () => {
    await open();
    select('opioid-therapy');
    const item = one('[data-relation="loop:2"]');
    expect(one('[data-reading]', item).tagName).toBe('S');
    const mark = one('[data-superseded-date]', item);
    expect(mark.getAttribute('data-superseded-date')).toBe('2022-12-29');
    expect(text(mark)).toContain('2022-12-29');
    expect(text(mark)).toContain(t().LABELS.superseded);
    const link = one<HTMLAnchorElement>('a', mark);
    expect(link.getAttribute('href')).toBe(LAW.url);
    expect(text(link)).toBe(LAW.law);
    expect(text(one('[data-scope-note]', item))).toBe(t().LABELS.networkScope);
    expect(one('[data-relation="line:1"] [data-reading]').tagName).toBe('SPAN');
  });

  it('P5.6 a law whose address is no web address shows as text, never as a link', async () => {
    const asset = pageAsset();
    const hostile = {
      ...asset,
      occurrences: asset.occurrences.map((o) =>
        o.superseded === null
          ? o
          : { ...o, superseded: { ...o.superseded, url: 'javascript:alert(1)' } },
      ),
    };
    await open({}, { network: () => Promise.resolve(json(hostile)) });
    select('opioid-therapy');
    const mark = one('[data-relation="loop:2"] [data-superseded-date]');
    expect(all('a', mark)).toHaveLength(0);
    expect(text(mark)).toContain(LAW.law);
  });

  it('P5.7 a concept name and a rule reference are controls that open their views', async () => {
    await open();
    tap(one('[data-relation="line:1"] [data-concept-control="opioid-therapy"]'));
    expect(network().getAttribute('data-view')).toBe('concept');
    expect(network().getAttribute('data-concept')).toBe('opioid-therapy');
    tap(one('[data-relation="line:4"] [data-rule-control="s1:2"]'));
    expect(network().getAttribute('data-view')).toBe('rule');
    expect(network().getAttribute('data-rule')).toBe('s1:2');
    expect(
      all('[data-concept-control],[data-rule-control]').every(
        (c) => c instanceof HTMLButtonElement,
      ),
    ).toBe(true);
  });
  it('P5.9 a relation item shows the controlled sentence of each rule, before that rule control', async () => {
    await open();
    expect(all('[data-rule-text]', one('[data-relation="line:1"]')).map(text)).toEqual([
      TEXT['r1:1'],
    ]);
    const item = one('[data-relation="line:4"]');
    expect(all('[data-rule-text]', item).map(text)).toEqual([TEXT['s1:1'], TEXT['s1:2']]);
    expect(
      all('[data-rule-text], [data-rule-control]', item).map(
        (node) => node.dataset['ruleText'] ?? node.dataset['ruleControl'],
      ),
    ).toEqual(['s1:1', 's1:1', 's1:2', 's1:2']);
  });
});

describe('P6 views', () => {
  it('P6.1 a concept view names the concept, its category and its groups with their counts', async () => {
    await open();
    select('opioid-therapy');
    expect(text(one('[data-network-heading]'))).toBe('opioid therapy');
    expect(text(one('[data-concept-class]'))).toBe(
      t().TEXT.networkCategory(t().LABELS.networkClassOpioid),
    );
    const groups = all('[data-group]', one('[data-network-panel]')).map((g) => [
      g.getAttribute('data-group'),
      g.getAttribute('data-count'),
      relations(g),
    ]);
    expect(groups).toEqual([
      ['about', '1', ['loop:2']],
      ['to', '2', ['line:1', 'line:4']],
    ]);
    expect(text(one('[data-group="about"] h4'))).toBe(
      t().TEXT.networkAboutHeading('opioid therapy', 1),
    );
    expect(text(one('[data-group="to"] h4'))).toBe(t().TEXT.networkToHeading('opioid therapy', 2));
    select('naloxone');
    expect(
      all('[data-group]', one('[data-network-panel]')).map((g) => [
        g.getAttribute('data-group'),
        g.getAttribute('data-count'),
      ]),
    ).toEqual([
      ['from', '1'],
      ['about', '1'],
      ['statements', '1'],
    ]);
    expect(text(one('[data-group="from"] h4'))).toBe(t().TEXT.networkFromHeading('naloxone', 1));
    expect(text(one('[data-group="statements"] h4'))).toBe(t().TEXT.networkStatementsHeading(1));
  });

  it('P6.2 a concept that fits no category says so, and shows the statement that names it', async () => {
    await open();
    tap(one('[data-network-search]'));
    const field = one<HTMLInputElement>('[data-network-search]');
    field.value = 'odd';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    flushSync();
    tap(one('[data-search-result="odd"]'));
    expect(network().getAttribute('data-concept')).toBe('odd');
    expect(text(one('[data-concept-class]'))).toBe(t().DESCRIPTIONS.networkNoClass);
    const statement = one('[data-statement="st:1"]');
    expect(text(statement)).toContain(TEXT['s1:3']);
    expect(all('[data-shared-note]', statement)).toHaveLength(0);
    none('[data-relation]');
  });

  it('P6.3 a shared statement shows its whole sentence once and says it is one joint claim', async () => {
    await open();
    select('naloxone');
    const statement = one('[data-statement="st:2"]');
    expect(text(statement)).toContain(TEXT['s1:4']);
    expect(text(one('[data-shared-note]', statement))).toBe(t().DESCRIPTIONS.networkSharedNote);
    expect(
      all('[data-concept-control]', statement).map((c) => c.dataset['conceptControl']),
    ).toEqual(['naloxone', 'follow-up']);
    expect(one('[data-rule-control]', statement).dataset['ruleControl']).toBe('s1:4');
  });

  it('P6.4 a rule view shows the reference, the kind, the whole controlled sentence and its relations', async () => {
    await open();
    tap(one('[data-relation="line:2"] [data-rule-control="r1:2"]'));
    expect(text(one('[data-network-heading]'))).toBe(t().TEXT.networkRuleHeading('r1', 2));
    expect(text(one('[data-rule-kind]'))).toBe(t().LABELS.networkFromRecommendation);
    const sentence = one('[data-rule-sentence]');
    expect(text(sentence)).toBe(TEXT['r1:2']);
    expect(text(one('[data-network-panel]'))).toContain(t().LABELS.controlledSentence);
    expect(relations()).toEqual(['line:2', 'line:3']);
    expect(one('[data-group="relations"]').getAttribute('data-count')).toBe('2');
    none('[data-rule-form]');
    none('[data-action="network-open-boundaries"]');
    expect(lastShown()).toMatchObject({
      kind: 'focus',
      subject: null,
      lines: ['line:2', 'line:3'],
    });
  });

  it('P6.5 a rule under the scope guard has a control that opens the boundaries view', async () => {
    await open();
    tap(one('[data-relation="line:1"] [data-rule-control="r1:1"]'));
    const control = one('[data-action="network-open-boundaries"]');
    expect(text(control)).toBe(t().LABELS.networkScopeOpen);
    tap(control);
    expect(network().getAttribute('data-view')).toBe('boundaries');
  });

  it('P6.6 a rule view lists the examples its sentence lists, as the reader sees them', async () => {
    await open();
    tap(one('[data-network-search]'));
    const field = one<HTMLInputElement>('[data-network-search]');
    field.value = 'slow breath';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    flushSync();
    const hit = one('[data-example-list="i1:2"]');
    expect(text(hit)).toContain(t().TEXT.networkExamples(['overdose sign', 'slow breathing']));
    tap(one('[data-rule-control="i1:2"]', hit));
    expect(network().getAttribute('data-rule')).toBe('i1:2');
    expect(text(one('[data-rule-sentence]'))).toBe(TEXT['i1:2']);
    expect(text(one('[data-group="examples"] [data-example-list="i1:2"]'))).toContain(
      t().TEXT.networkExamples(['overdose sign', 'slow breathing']),
    );
    none('[data-relation]');
    expect(notice()).toBe('nothing');
  });

  it.each([
    ['grade', 'r1:3', 'networkFormGrade'],
    ['eventless', 's1:3', 'networkFormEventless'],
    ['exclusion', 's1:5', 'networkFormExclusion'],
  ] as const)('P6.7 a %s sentence says what it is', async (form, key, entry) => {
    await open();
    if (form === 'exclusion') {
      view('boundaries');
      tap(one('[data-boundary-condition] [data-rule-control="s1:5"]'));
    } else if (form === 'eventless') {
      select('odd');
      tap(one('[data-statement="st:1"] [data-rule-control="s1:3"]'));
    } else {
      tap(one('[data-relation="line:1"] [data-rule-control="r1:1"]'));
      tap(one('[data-rule-grade] [data-rule-control="r1:3"]'));
    }
    expect(network().getAttribute('data-rule')).toBe(key);
    const note = one('[data-rule-form]');
    expect(note.getAttribute('data-rule-form')).toBe(form);
    expect(text(note)).toBe(t().DESCRIPTIONS[entry]);
    expect(text(one('[data-rule-sentence]'))).toBe(TEXT[key]);
    none('[data-relation]');
  });

  it('P6.9 a rule view shows the grade sentence of its document, and a document without one shows none', async () => {
    await open();
    tap(one('[data-relation="line:1"] [data-rule-control="r1:1"]'));
    const grade = one('[data-rule-grade]');
    expect(text(grade)).toContain(t().LABELS.networkGradeSentence);
    expect(text(grade)).toContain(TEXT['r1:3']);
    tap(one('[data-rule-control="r1:3"]', grade));
    // The grade sentence does not cite itself.
    none('[data-rule-grade]');
    select('acute-pain');
    tap(one('[data-relation="line:4"] [data-rule-control="s1:1"]'));
    none('[data-rule-grade]');
  });

  it('P6.10 a sentence with several example lists shows one item, each distinct list once', async () => {
    const base = pageAsset();
    const second = occurrence('i1', 2, 2, { bucket: 'example', reading: 'include', lines: [41] });
    const third = occurrence('i1', 2, 3, { bucket: 'example', reading: 'include', lines: [42] });
    await open(
      {},
      {
        asset: {
          ...base,
          occurrences: [...base.occurrences, second, third],
          examples: [
            ...base.examples,
            {
              occurrence: second.key,
              sentence: 'i1:2',
              items: ['overdose-sign-example', 'pinpoint-pupil-example'],
            },
            {
              occurrence: third.key,
              sentence: 'i1:2',
              items: ['overdose-sign-example', 'slow-breathing-example'],
            },
          ],
        },
      },
    );
    const lists = [
      t().TEXT.networkExamples(['overdose sign', 'slow breathing']),
      t().TEXT.networkExamples(['overdose sign', 'pinpoint pupil']),
    ];
    const field = one<HTMLInputElement>('[data-network-search]');
    field.value = 'overdose sign';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    flushSync();
    const hit = one('[data-example-list="i1:2"]');
    expect(all('p', hit).map(text)).toEqual(lists);
    tap(one('[data-rule-control="i1:2"]', hit));
    const group = one('[data-group="examples"]');
    expect(group.getAttribute('data-count')).toBe('2');
    expect(text(one('h4', group))).toBe(t().TEXT.networkExamplesHeading(2));
    expect(all('p', one('[data-example-list="i1:2"]', group)).map(text)).toEqual(lists);
  });

  it('P6.11 a rule view shows its sentence once: its relation items repeat no sentence', async () => {
    await open();
    tap(one('[data-relation="line:1"] [data-rule-control="r1:1"]'));
    expect(network().getAttribute('data-rule')).toBe('r1:1');
    expect(text(one('[data-rule-sentence]'))).toBe(TEXT['r1:1']);
    expect(relations()).toEqual(['line:1']);
    none('[data-rule-text]');
    view('acute-pain');
    expect(all('[data-rule-text]', one('[data-relation="line:1"]')).map(text)).toEqual([
      TEXT['r1:1'],
    ]);
  });

  it('P6.12 a rule view offers no control to the rule already open, and keeps the others', async () => {
    await open();
    tap(one('[data-relation="line:4"] [data-rule-control="s1:1"]'));
    expect(network().getAttribute('data-rule')).toBe('s1:1');
    const item = one('[data-relation="line:4"]');
    expect(all('[data-rule-control]', item).map((c) => c.dataset['ruleControl'])).toEqual(['s1:2']);
    expect(all('[data-rule-text]', item).map((p) => p.dataset['ruleText'])).toEqual(['s1:2']);
    tap(one('[data-rule-control="s1:2"]', item));
    expect(network().getAttribute('data-rule')).toBe('s1:2');
    expect(
      all('[data-rule-control]', one('[data-relation="line:4"]')).map(
        (c) => c.dataset['ruleControl'],
      ),
    ).toEqual(['s1:1']);
  });

  it('P6.13 a guarded sentence keeps its scope note and boundaries control whatever the kinds', async () => {
    await open();
    tap(one('[data-relation="line:1"] [data-rule-control="r1:1"]'));
    one('[data-action="network-open-boundaries"]');
    tap(one('[data-kind-filter="recommendation"]'));
    expect(network().getAttribute('data-rule')).toBe('r1:1');
    expect(text(one('[data-rule-sentence]'))).toBe(TEXT['r1:1']);
    one('[data-action="network-open-boundaries"]');
  });

  it('P6.13 a guarded sentence whose occurrences are statements alone keeps its scope note', async () => {
    const asset = pageAsset();
    await open(
      {},
      {
        asset: {
          ...asset,
          occurrences: asset.occurrences.map((o) =>
            o.bucket === 'shared' ? { ...o, guards: { ...o.guards, scope: "'g'" } } : o,
          ),
        },
      },
    );
    select('naloxone');
    tap(one('[data-statement="st:2"] [data-rule-control="s1:4"]'));
    expect(network().getAttribute('data-rule')).toBe('s1:4');
    one('[data-action="network-open-boundaries"]');
  });

  it('P6.8 the full view counts the network and offers the most connected concepts', async () => {
    await open();
    view('full');
    expect(text(one('[data-network-heading]'))).toBe(t().LABELS.networkFull);
    expect(text(one('[data-network-counts]'))).toBe(t().TEXT.networkFullCounts(8, 6, 3));
    expect(
      all('[data-group="top"] [data-concept-control]').map((c) => c.dataset['conceptControl']),
    ).toEqual(['acute-pain', 'follow-up', 'opioid-therapy', 'naloxone']);
    none('[data-relation]');
    tap(one('[data-kind-filter="supporting"]'));
    expect(text(one('[data-network-counts]'))).toBe(t().TEXT.networkFullCounts(8, 5, 2));
    tap(one('[data-group="top"] [data-concept-control="follow-up"]'));
    expect(network().getAttribute('data-concept')).toBe('follow-up');
  });
});

describe('P7 boundaries', () => {
  it('P7.1 draws the recommendation concept once and each condition under the asset reading', async () => {
    const { asset } = await open();
    view('boundaries');
    const diagram = one('[data-network-boundaries]');
    expect(text(one('[data-boundary-target]', diagram))).toBe('recommendation');
    const condition = one('[data-boundary-condition="s1:5"]', diagram);
    expect(text(one('[data-boundary-reading]', condition))).toBe(asset.boundaries.reading);
    expect(text(one('[data-boundary-text]', condition))).toBe(
      t().TEXT.networkBoundaryCondition('a patient has an acute-pain', TEXT['s1:5'] ?? ''),
    );
    expect(all('[data-rule-control]', condition).map((c) => c.dataset['ruleControl'])).toEqual([
      's1:5',
    ]);
    expect(
      all('[data-concept-control]', condition).map((c) => c.dataset['conceptControl']),
    ).toEqual(['acute-pain']);
    expect(text(one('[data-network-heading]'))).toBe(t().LABELS.networkBoundaries);
    expect(text(one('[data-network-panel]'))).toContain(t().DESCRIPTIONS.networkBoundariesIntro);
    expect(notice()).toBeNull();
    expect(canvas.mounts).toBe(1);
    expect(canvas.destroyed).toBe(0);
  });

  it('P7.2 a condition whose sentence has another form shows the whole sentence', async () => {
    const asset = pageAsset();
    const whole = 'A recommendation never applies to a patient who has an acute-pain.';
    const other = {
      ...asset,
      boundaries: {
        ...asset.boundaries,
        conditions: asset.boundaries.conditions.map((c) => ({ ...c, text: whole })),
      },
    };
    await open({}, { network: () => Promise.resolve(json(other)) });
    view('boundaries');
    expect(text(one('[data-boundary-text]'))).toBe(t().TEXT.networkBoundaryCondition(null, whole));
    expect(text(one('[data-boundary-text]'))).toContain(whole);
  });

  it('P7.3 never says the recommendations apply otherwise', async () => {
    await open();
    view('boundaries');
    const page = text(root);
    expect(page).toMatch(/recommendations do not apply/u);
    expect(page).not.toMatch(/otherwise|recommendations apply\b|do apply/iu);
  });

  it('P7.4 lists the superseded relations of the kinds on, with their law and date', async () => {
    await open();
    view('boundaries');
    const group = one('[data-group="superseded"]');
    expect(group.getAttribute('data-count')).toBe('1');
    expect(relations(group)).toEqual(['loop:2']);
    expect(one('[data-superseded-date]', group).getAttribute('data-superseded-date')).toBe(
      '2022-12-29',
    );
    expect(text(group)).toContain(LAW.law);
    tap(one('[data-kind-filter="implementation"]'));
    none('[data-group="superseded"] [data-relation]');
    expect(all('[data-boundary-condition]')).toHaveLength(1);
  });

  it('P7.5 the boundaries view calls nothing on the canvas', async () => {
    await open();
    const shows = canvas.shown.length;
    view('boundaries');
    expect(canvas.shown).toHaveLength(shows);
    none('[data-action="network-zoom-in"]');
  });
});

describe('P8 selection', () => {
  it('P8.1 a canvas selection opens that concept, and a pain type opens its pain view', async () => {
    await open();
    select('naloxone');
    expect(network().getAttribute('data-view')).toBe('concept');
    expect(network().getAttribute('data-concept')).toBe('naloxone');
    select('chronic-pain');
    expect(network().getAttribute('data-view')).toBe('pain');
    expect(network().getAttribute('data-pain')).toBe('chronic-pain');
    select('chronic-pain');
    expect(network().getAttribute('data-view')).toBe('pain');
    expect(network().getAttribute('data-pain')).toBe('chronic-pain');
  });

  it('P8.2 an unknown id changes nothing', async () => {
    await open();
    const shows = canvas.shown.length;
    select('no-such-concept');
    expect(network().getAttribute('data-view')).toBe('pain');
    expect(network().getAttribute('data-pain')).toBe('acute-pain');
    expect(canvas.shown).toHaveLength(shows);
  });

  it('P8.3 search finds a concept by its label and opens it', async () => {
    await open();
    const field = one<HTMLInputElement>('[data-network-search]');
    field.value = 'PAIN';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    flushSync();
    expect(all('[data-search-result]').map((r) => r.dataset['searchResult'])).toEqual([
      'acute-pain',
      'chronic-pain',
      'subacute-pain',
    ]);
    expect(text(one('[data-search-count]'))).toBe(t().TEXT.networkSearchCount(3, 3));
    tap(one('[data-search-result="subacute-pain"]'));
    expect(network().getAttribute('data-pain')).toBe('subacute-pain');
    field.value = 'zzz';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    flushSync();
    none('[data-search-result]');
    expect(text(one('[data-search-count]'))).toBe(t().TEXT.networkSearchCount(0, 0));
    field.value = '';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    flushSync();
    none('[data-search-count]');
  });
});

describe('P9 trace input', () => {
  it('P9.1 a trace alone never moves the reader; a request opens it', async () => {
    await open();
    expect(focus.loads).toBe(0);
    props.trace = TRACE;
    flushSync();
    expect(network().getAttribute('data-view')).toBe('pain');
    expect(text(one('[data-view-control="trace"]'))).toBe(t().LABELS.networkTrace);
    expect(focus.loads).toBe(0);
    props.traceRequest = 1;
    flushSync();
    expect(network().getAttribute('data-view')).toBe('trace');
    expect(one('[data-view-control="trace"]').getAttribute('aria-pressed')).toBe('true');
    expect(text(one('[data-network-heading]'))).toBe(t().LABELS.networkTrace);
    expect(text(one('[data-trace-question]'))).toContain(TRACE.question);
    expect(text(one('[data-trace-date]'))).toBe(t().TEXT.answerDate('2020-01-31'));
    expect(relations()).toEqual(['line:1', 'loop:1']);
  });

  it('P9.2 lays the trace out through the focus module, loaded on the first trace alone', async () => {
    const { layout } = await open({ trace: TRACE });
    // The module is instantiated once a file (P9.1 saw it unloaded); the input log is per test.
    expect(focus.inputs).toHaveLength(0);
    props.traceRequest = 1;
    flushSync();
    await vi.waitFor(() => expect(lastShown()).toMatchObject({ kind: 'focus', subject: null }));
    expect(focus.loads).toBe(1);
    expect(focus.inputs).toEqual([
      {
        subject: null,
        ids: ['acute-pain', 'naloxone', 'opioid-therapy'],
        lines: [{ source: 'acute-pain', target: 'opioid-therapy' }],
      },
    ]);
    expect(lastShown()).toMatchObject({
      kind: 'focus',
      subject: null,
      nodes: [
        ['acute-pain', 0, 0],
        ['naloxone', 50, 7],
        ['opioid-therapy', 100, 14],
      ],
      lines: ['line:1'],
    });
    expect((lastShown() as { scene: { layout: LayoutAsset } }).scene.layout.envelope).toEqual(
      layout.envelope,
    );
    expect(notice()).toBeNull();
  });

  it('P9.3 a kind switched off redraws the trace without laying it out again', async () => {
    await open({ trace: TRACE, traceRequest: 1 });
    await vi.waitFor(() => expect(lastShown()).toMatchObject({ kind: 'focus', subject: null }));
    tap(one('[data-kind-filter="recommendation"]'));
    expect(relations()).toEqual(['loop:1']);
    expect(lastShown()).toMatchObject({ kind: 'focus', subject: null, lines: [] });
    expect((lastShown() as { nodes: unknown[] }).nodes).toHaveLength(3);
    expect(focus.inputs).toHaveLength(1);
  });

  it('P9.4 a mount with a request already made opens the trace once the asset is ready', async () => {
    await open({ trace: TRACE, traceRequest: 3 });
    expect(network().getAttribute('data-view')).toBe('trace');
    expect(relations()).toEqual(['line:1', 'loop:1']);
  });

  it('P9.5 a new trace shows in place, and no trace returns to the pain view last opened', async () => {
    await open({ trace: TRACE, traceRequest: 1 });
    view('chronic-pain');
    props.traceRequest = 2;
    flushSync();
    expect(network().getAttribute('data-view')).toBe('trace');
    props.trace = {
      question: 'Another question?',
      source: 'i1',
      lines: [90],
      evaluationDate: null,
    };
    flushSync();
    expect(network().getAttribute('data-view')).toBe('trace');
    expect(text(one('[data-trace-question]'))).toContain('Another question?');
    expect(text(one('[data-trace-date]'))).toBe(t().TEXT.answerDate(null));
    expect(relations()).toEqual(['loop:2']);
    await vi.waitFor(() =>
      expect(lastShown()).toMatchObject({ kind: 'focus', nodes: [['opioid-therapy', 0, 0]] }),
    );
    props.trace = null;
    flushSync();
    expect(network().getAttribute('data-view')).toBe('pain');
    expect(network().getAttribute('data-pain')).toBe('chronic-pain');
    none('[data-view-control="trace"]');
  });

  it('P9.6 a trace that selects nothing says so and draws nothing', async () => {
    await open({ trace: { ...TRACE, lines: [999, 1000] }, traceRequest: 1 });
    expect(text(one('[data-trace-empty]'))).toBe(t().DESCRIPTIONS.networkTraceEmpty);
    none('[data-relation]');
    expect(notice()).toBe('nothing');
    expect(focus.inputs).toHaveLength(0);
  });

  it('P9.7 a layout the focus module refuses costs the drawing and keeps the list', async () => {
    focus.fail = 'no label box';
    await open({ trace: TRACE, traceRequest: 1 });
    await vi.waitFor(() => expect(notice()).toBe('failed'));
    expect(text(one('[data-network-notice]'))).toContain('no label box');
    expect(relations()).toEqual(['line:1', 'loop:1']);
  });

  it('P9.8 a trace shows the statements and the example lists its lines select', async () => {
    await open({ trace: { ...TRACE, lines: [40, 71] }, traceRequest: 1 });
    expect(all('[data-statement]').map((s) => s.getAttribute('data-statement'))).toEqual(['st:2']);
    expect(all('[data-example-list]').map((e) => e.getAttribute('data-example-list'))).toEqual([
      'i1:2',
    ]);
    none('[data-trace-empty]');
  });
});

describe('P10 legend', () => {
  it('P10.1 names each filled class with its fill, the rest in one row, and says who made them', async () => {
    await open();
    const rows = all('[data-legend-class]');
    expect(rows.map((row) => [row.getAttribute('data-legend-class'), text(row)])).toEqual([
      ['condition', t().LABELS.networkClassCondition],
      ['opioid', t().LABELS.networkClassOpioid],
      ['safeguard', t().LABELS.networkClassSafeguard],
      ['care', t().LABELS.networkClassCare],
      ['other', t().LABELS.networkClassOther],
    ]);
    expect(rows.map((row) => one('[data-fill]', row).getAttribute('data-fill'))).toEqual([
      '--concept-condition',
      '--concept-opioid',
      '--concept-safeguard',
      '--concept-care',
      '--concept-other',
    ]);
    expect(text(one('[data-codebook-note]'))).toBe(t().DESCRIPTIONS.networkCodebookNote);
    expect(EN.DESCRIPTIONS.networkCodebookNote).toMatch(
      /knowledge base states no clinical categor/iu,
    );
    expect(EN.DESCRIPTIONS.networkCodebookNote).toMatch(/AI coders/u);
  });

  it('P10.2 a concept control carries the fill of its class', async () => {
    await open();
    const item = one('[data-relation="line:1"]');
    expect(
      all('[data-concept-control]', item).map((c) =>
        one('[data-fill]', c).getAttribute('data-fill'),
      ),
    ).toEqual(['--concept-condition', '--concept-opioid']);
    view('boundaries');
    expect(one('[data-boundary-target] [data-fill]').getAttribute('data-fill')).toBe(
      '--concept-other',
    );
  });
  it('P10.3 the legend is a disclosure named for the categories, open where the screen is unknown', async () => {
    await open();
    const legend = one<HTMLDetailsElement>('details[data-network-legend]');
    expect(legend.open).toBe(true);
    expect(text(one('summary', legend))).toBe(t().LABELS.networkLegend);
    expect(all('[data-legend-class]', legend)).toHaveLength(5);
  });

  it.each([
    [false, 'closed on a narrow screen'],
    [true, 'open on a wide screen'],
  ])('P10.4 the legend opens %s: it is %s, its classes in the page', async (matches) => {
    vi.stubGlobal('matchMedia', (media: string) => ({ matches, media }));
    await open();
    const legend = one<HTMLDetailsElement>('details[data-network-legend]');
    expect(legend.open).toBe(matches);
    expect(all('[data-legend-class]', legend)).toHaveLength(5);
  });
});

describe('P11 table', () => {
  it('P11.1 renders its rows when opened: source, relationship, target, kind and sentence', async () => {
    await open();
    select('opioid-therapy');
    const table = one<HTMLDetailsElement>('[data-network-table]');
    expect(text(one('summary', table))).toBe(t().LABELS.networkTable);
    none('[data-table-row]');
    table.open = true;
    table.dispatchEvent(new Event('toggle'));
    flushSync();
    expect(all('th', table).map(text)).toEqual([
      t().LABELS.networkColFrom,
      t().LABELS.networkColSays,
      t().LABELS.networkColTo,
      t().LABELS.networkColKind,
      t().LABELS.networkColRule,
    ]);
    const cells = all('[data-table-row]', table).map((row) => [
      row.getAttribute('data-table-row'),
      ...all('td', row).slice(0, 4).map(text),
      all('td:last-child [data-rule-control]', row).map(text),
    ]);
    expect(cells).toEqual([
      [
        'line:1',
        'acute pain',
        'should not consider',
        'opioid therapy',
        t().LABELS.networkFromRecommendation,
        [t().TEXT.networkRule('r1', 1)],
      ],
      [
        'line:4',
        'acute pain',
        'can lead to',
        'opioid therapy',
        t().LABELS.networkFromSupporting,
        [t().TEXT.networkRule('s1', 1), t().TEXT.networkRule('s1', 2)],
      ],
      [
        'loop:2',
        t().LABELS.networkNoStart,
        'should obtain',
        'opioid therapy',
        t().LABELS.networkFromImplementation,
        [t().TEXT.networkRule('i1', 3)],
      ],
    ]);
    expect(all('td', one('[data-table-row="line:1"]', table))).toHaveLength(5);
  });
});

describe('P12 canvas calls', () => {
  it('P12.1 shows the first view once the scene exists, with the layout entry and the view lines', async () => {
    const { layout } = await open();
    expect(canvas.shown).toHaveLength(1);
    expect(lastShown()).toMatchObject({
      kind: 'focus',
      subject: 'acute-pain',
      nodes: layout.focus['concept:acute-pain'],
      lines: ['line:1', 'line:2', 'line:4'],
    });
  });

  it('P12.2 shows each view that draws, once per change, and the full view as the scene', async () => {
    await open();
    view('full');
    expect(canvas.shown).toHaveLength(2);
    expect(Object.keys(lastShown() as object).sort()).toEqual(['kind', 'scene']);
    expect(lastShown()).toMatchObject({ kind: 'full' });
    view('acute-pain');
    expect(canvas.shown).toHaveLength(3);
    view('acute-pain');
    expect(canvas.shown).toHaveLength(3);
  });

  it('P12.3 a view without a layout entry shows its notice and calls nothing', async () => {
    await open();
    const shows = canvas.shown.length;
    select('naloxone');
    expect(notice()).toBe('nothing');
    expect(text(one('[data-network-notice]'))).toBe(t().DESCRIPTIONS.networkNothingDrawn);
    expect(canvas.shown).toHaveLength(shows);
    expect(relations()).toEqual(['line:3', 'loop:1']);
    view('acute-pain');
    expect(notice()).toBeNull();
    expect(canvas.shown).toHaveLength(shows + 1);
  });

  it('P12.4 zoom controls exist on the full view alone and step from the camera inside its limits', async () => {
    await open();
    none('[data-action="network-zoom-in"]');
    view('full');
    const [zoomIn, zoomOut, fit] = ['in', 'out', 'fit'].map((name) =>
      one(`[data-action="network-zoom-${name}"]`),
    );
    if (zoomIn === undefined || zoomOut === undefined || fit === undefined) throw new Error('zoom');
    expect([zoomIn, zoomOut, fit].map((c) => c.getAttribute('aria-label'))).toEqual([
      t().LABELS.networkZoomIn,
      t().LABELS.networkZoomOut,
      t().LABELS.networkZoomFit,
    ]);
    canvas.camera = { ...canvas.camera, zoom: 0.4 };
    tap(zoomIn);
    canvas.camera = { ...canvas.camera, zoom: 0.8 };
    tap(zoomIn);
    canvas.camera = { ...canvas.camera, zoom: 0.3 };
    tap(zoomOut);
    tap(fit);
    expect(canvas.zooms).toHaveLength(4);
    const [first = 0, second = 0, third = 0, fourth = 0] = canvas.zooms;
    expect(first).toBeCloseTo(0.6, 9);
    expect(second).toBe(1);
    expect(third).toBe(0.25);
    expect(fourth).toBe(0.25);
    view('acute-pain');
    none('[data-action="network-zoom-in"]');
  });
});

describe('R1 kinds on the canvas', () => {
  const chip = (kind: string): void => tap(one(`[data-kind-filter="${kind}"]`));

  it('R1.1 hands the adapter every kind at the mount, before the first view', async () => {
    await open();
    expect(canvas.calls).toEqual([
      ['kinds', 'recommendation', 'implementation', 'supporting'],
      ['show', 'focus'],
    ]);
  });

  it('R1.2 on the full view a chip filters through the adapter and shows nothing again', async () => {
    await open();
    view('full');
    canvas.calls.length = 0;
    chip('implementation');
    expect(canvas.calls).toEqual([['kinds', 'recommendation', 'supporting']]);
    chip('recommendation');
    chip('supporting');
    chip('recommendation');
    expect(canvas.calls.slice(1)).toEqual([
      ['kinds', 'supporting'],
      ['kinds'],
      ['kinds', 'recommendation'],
    ]);
  });

  it('R1.3 on a focus view the kinds reach the adapter before the view they filter', async () => {
    await open();
    canvas.calls.length = 0;
    chip('supporting');
    expect(canvas.calls).toEqual([
      ['kinds', 'recommendation', 'implementation'],
      ['show', 'focus'],
    ]);
  });
});

describe('R2 highlight', () => {
  const pointer = (node: HTMLElement, type: string, pointerType = 'mouse'): void => {
    const event = new MouseEvent(type, { bubbles: false });
    Object.defineProperty(event, 'pointerType', { value: pointerType });
    node.dispatchEvent(event);
    flushSync();
  };
  const item = (id: string): HTMLElement => one(`[data-relation="${id}"]`);
  const lights = (): unknown[] =>
    canvas.calls.filter(([name]) => name === 'highlight').map(([, ids]) => ids);

  it('R2.1 a list item under the pointer lights its line until the pointer leaves', async () => {
    await open();
    expect(lights()).toEqual([]);
    pointer(item('line:2'), 'pointerenter');
    expect(lights()).toEqual([['line:2']]);
    pointer(item('line:2'), 'pointerleave');
    expect(lights()).toEqual([['line:2'], null]);
  });

  it('R2.2 focus inside an item lights its line, and the pointer wins while it points', async () => {
    await open();
    const [control] = all('button', item('line:1'));
    control?.focus();
    flushSync();
    expect(lights()).toEqual([['line:1']]);
    pointer(item('line:4'), 'pointerenter');
    pointer(item('line:4'), 'pointerleave');
    expect(lights()).toEqual([['line:1'], ['line:4'], ['line:1']]);
    control?.blur();
    flushSync();
    expect(lights().at(-1)).toBeNull();
  });

  it('R2.3 a table row lights its line on the full view', async () => {
    await open();
    view('full');
    one<HTMLDetailsElement>('[data-network-table]').open = true;
    one('[data-network-table]').dispatchEvent(new Event('toggle'));
    flushSync();
    canvas.calls.length = 0;
    pointer(one('[data-table-row="line:3"]'), 'pointerenter');
    expect(lights()).toEqual([['line:3']]);
    pointer(one('[data-table-row="line:3"]'), 'pointerleave');
    pointer(one('[data-table-row="loop:1"]'), 'pointerenter');
    expect(lights()).toEqual([['line:3'], null]);
  });

  it('R2.4 a loop, a touch, and a view without a drawing light nothing', async () => {
    await open();
    pointer(item('line:1'), 'pointerenter', 'touch');
    select('naloxone');
    expect(notice()).toBe('nothing');
    pointer(item('line:3'), 'pointerenter');
    pointer(item('loop:1'), 'pointerenter');
    view('boundaries');
    pointer(item('loop:2'), 'pointerenter');
    expect(lights()).toEqual([]);
  });

  it('R2.5 a new view starts unlit, and a chip that redraws the view lights the held item again', async () => {
    await open();
    pointer(item('line:1'), 'pointerenter');
    canvas.calls.length = 0;
    tap(one('[data-kind-filter="implementation"]'));
    expect(canvas.calls).toEqual([
      ['kinds', 'recommendation', 'supporting'],
      ['show', 'focus'],
      ['highlight', ['line:1']],
    ]);
    tap(one('[data-kind-filter="recommendation"]'));
    expect(canvas.calls.slice(3)).toEqual([
      ['kinds', 'supporting'],
      ['show', 'focus'],
    ]);
    canvas.calls.length = 0;
    view('full');
    expect(canvas.calls).toEqual([['show', 'full']]);
  });

  it('R2.6 a drawing that failed takes no highlight', async () => {
    await open();
    canvas.fail = 'no palette';
    view('full');
    expect(notice()).toBe('failed');
    view('acute-pain');
    pointer(item('line:1'), 'pointerenter');
    expect(lights()).toEqual([]);
    canvas.fail = '';
  });
});

describe('R3 key to the lines', () => {
  const strokes = (within: HTMLElement): (string | null)[][] =>
    all<SVGLineElement>('line', within).map((l) => [
      l.getAttribute('stroke-width'),
      l.getAttribute('stroke-dasharray'),
      l.getAttribute('stroke-linecap'),
    ]);

  it('R3.1 each chip carries its kind of line as the canvas draws it', async () => {
    await open();
    const samples = ['recommendation', 'implementation', 'supporting'].map((kind) =>
      one('[data-line-sample]', one(`[data-kind-filter="${kind}"]`)),
    );
    // Y1: solid; 6 px on, 4 px off; a dot 1.5 px wide every 4 px. Each 1.5 px wide.
    expect(samples.map(strokes)).toEqual([
      [['1.5', null, 'butt']],
      [['1.5', '6 4', 'butt']],
      [['1.5', '0 4', 'round']],
    ]);
    for (const sample of samples) expect(sample.getAttribute('aria-hidden')).toBe('true');
  });

  it('R3.2 the key names the struck line and the heavy one beside the categories', async () => {
    await open();
    const legend = one('details[data-network-legend]');
    const rows = all('[data-legend-line]', legend);
    expect(rows.map((row) => [row.getAttribute('data-legend-line'), text(row)])).toEqual([
      ['superseded', t().LABELS.networkLineSuperseded],
      ['highlight', t().LABELS.networkLineHighlight],
    ]);
    const [struck, heavy] = rows;
    if (struck === undefined || heavy === undefined) throw new Error('rows');
    // Y2: two 8 px bars through the middle at 60 degrees either way. Y3: 2.5 px wide.
    const [line, ...bars] = all<SVGLineElement>('line', struck);
    const at = (l: Element | undefined, name: string): number => Number(l?.getAttribute(name));
    const middle = (at(line, 'x1') + at(line, 'x2')) / 2;
    expect(bars).toHaveLength(2);
    for (const [k, bar] of bars.entries()) {
      const [dx, dy] = [at(bar, 'x2') - at(bar, 'x1'), at(bar, 'y2') - at(bar, 'y1')];
      expect(Math.hypot(dx, dy)).toBeCloseTo(8, 9);
      expect(dy / dx).toBeCloseTo((k === 0 ? 1 : -1) * Math.sqrt(3), 9);
      expect((at(bar, 'x1') + at(bar, 'x2')) / 2).toBeCloseTo(middle, 9);
      expect((at(bar, 'y1') + at(bar, 'y2')) / 2).toBeCloseTo(at(line, 'y1'), 9);
      expect(bar.getAttribute('stroke-width')).toBe('1.5');
    }
    expect(strokes(heavy)).toEqual([['2.5', null, 'butt']]);
    expect(all('h3', legend).map(text)).toEqual([
      t().LABELS.networkLegendClasses,
      t().LABELS.networkLegendLines,
    ]);
  });
});

describe('P13 copy and accessibility', () => {
  it('P13.1 the canvas host is an image whose label says the relationships are listed', async () => {
    await open();
    const host = one('[data-network-canvas]');
    expect(host.getAttribute('role')).toBe('img');
    expect(host.getAttribute('aria-label')).toBe(t().LABELS.networkCanvasAria);
    expect(EN.LABELS.networkCanvasAria).toMatch(/listed/iu);
  });

  it('P13.2 in Japanese the chrome translates and the knowledge base text stays as it is', async () => {
    locale.set('ja');
    await open();
    expect(JA.LABELS.networkFull).not.toBe(EN.LABELS.networkFull);
    expect(text(one('[data-view-control="full"]'))).toBe(JA.LABELS.networkFull);
    expect(text(one('[data-view-control="acute-pain"]'))).toBe('acute pain');
    expect(text(one('[data-kind-filter="recommendation"]'))).toBe(
      JA.LABELS.networkKindRecommendation,
    );
    const item = one('[data-relation="line:1"]');
    expect(text(one('[data-reading]', item))).toBe('should not consider');
    expect(text(one('[data-scope-note]', item))).toBe(JA.LABELS.networkScope);
    expect(text(one('[data-rule-control]', item))).toBe(JA.TEXT.networkOpenRule('r1', 1));
    tap(one('[data-rule-control]', item));
    expect(text(one('[data-rule-sentence]'))).toBe(TEXT['r1:1']);
    expect(text(one('[data-codebook-note]'))).toBe(JA.DESCRIPTIONS.networkCodebookNote);
    locale.set('en');
    flushSync();
    expect(text(one('[data-view-control="full"]'))).toBe(EN.LABELS.networkFull);
  });

  it('P13.3 a view opened from inside the panel moves focus to its heading', async () => {
    await open();
    const control = one('[data-relation="line:1"] [data-concept-control="opioid-therapy"]');
    control.focus();
    tap(control);
    await vi.waitFor(() => expect(document.activeElement).toBe(one('[data-network-heading]')));
    const pressed = one('[data-view-control="full"]');
    pressed.focus();
    tap(pressed);
    await Promise.resolve();
    expect(document.activeElement).toBe(pressed);
  });

  it.each(['en', 'ja'] as const)('P13.4 axe finds no violation in any view (%s)', async (lang) => {
    locale.set(lang);
    await open({ trace: TRACE });
    const options = { rules: { 'color-contrast': { enabled: false } } };
    const clean = async (): Promise<void> => {
      expect((await axe.run(root, options)).violations).toEqual([]);
    };
    await clean();
    select('opioid-therapy');
    await clean();
    tap(one('[data-relation="line:4"] [data-rule-control="s1:1"]'));
    await clean();
    view('full');
    one<HTMLDetailsElement>('[data-network-table]').open = true;
    one('[data-network-table]').dispatchEvent(new Event('toggle'));
    flushSync();
    await clean();
    view('boundaries');
    await clean();
    props.traceRequest = 1;
    flushSync();
    await clean();
  });
});

describe('the shipped asset', () => {
  const shipped = JSON.parse(
    readFileSync(join(ROOT, 'kb/generated/graph/clinical-network.json'), 'utf8'),
  ) as NetworkAsset;
  const shippedLayout = JSON.parse(
    readFileSync(join(ROOT, 'kb/generated/graph/clinical-network-layout.json'), 'utf8'),
  ) as LayoutAsset;
  const routes: Served = {
    network: () => Promise.resolve(json(shipped)),
    layout: () => Promise.resolve(json(shippedLayout)),
  };

  it('P3.2 opens on acute pain with every relationship of its view listed or behind the more control', async () => {
    await open({}, routes);
    expect(network().getAttribute('data-pain')).toBe('acute-pain');
    const incident = shipped.lines.filter(
      (line) => line.source === 'acute-pain' || line.target === 'acute-pain',
    );
    const loops = shipped.loops.filter((loop) => loop.concept === 'acute-pain');
    const counts = new Map(
      all('[data-group]', one('[data-network-panel]')).map((g) => [
        g.getAttribute('data-group'),
        Number(g.getAttribute('data-count')),
      ]),
    );
    expect((counts.get('from') ?? 0) + (counts.get('to') ?? 0)).toBe(incident.length);
    expect(counts.get('about') ?? 0).toBe(loops.length);
    expect(lastShown()).toMatchObject({
      kind: 'focus',
      subject: 'acute-pain',
      lines: incident.map((line) => line.id),
    });
  });

  it('P5.8 a group longer than 30 shows 30 and a control that shows 30 more', async () => {
    await open({}, routes);
    const degree = new Map<string, number>();
    for (const line of shipped.lines) degree.set(line.source, (degree.get(line.source) ?? 0) + 1);
    const [busiest, lines = 0] = [...degree].sort(([, a], [, b]) => b - a)[0] ?? [];
    if (busiest === undefined || lines <= 60) throw new Error('no concept starts over 60 lines');
    select(busiest);
    const group = one('[data-group="from"]');
    expect(group.getAttribute('data-count')).toBe(String(lines));
    expect(relations(group)).toHaveLength(30);
    const more = one('[data-action="network-more"]', group);
    expect(text(more)).toBe(t().TEXT.networkShowMore(30, lines));
    tap(more);
    expect(relations(group)).toHaveLength(60);
    expect(relations(group).slice(0, 30)).toEqual(
      shipped.lines
        .filter((line) => line.source === busiest)
        .slice(0, 30)
        .map((line) => line.id),
    );
  });

  it('P11.2 the table shows 200 rows at a time', async () => {
    await open({}, routes);
    view('full');
    const table = one<HTMLDetailsElement>('[data-network-table]');
    table.open = true;
    table.dispatchEvent(new Event('toggle'));
    flushSync();
    const total = shipped.lines.length + shipped.loops.length;
    expect(all('[data-table-row]', table)).toHaveLength(200);
    const more = one('[data-action="network-table-more"]', table);
    expect(text(more)).toBe(t().TEXT.networkShowMore(200, total));
    tap(more);
    expect(all('[data-table-row]', table)).toHaveLength(400);
    expect(
      all('[data-table-row]', table)
        .slice(0, 3)
        .map((row) => row.getAttribute('data-table-row')),
    ).toEqual(shipped.lines.slice(0, 3).map((line) => line.id));
  });

  it('P7.6 the boundaries view holds every condition of the asset with each of its sources', async () => {
    await open({}, routes);
    view('boundaries');
    const conditions = all('[data-boundary-condition]');
    expect(conditions.map((c) => c.getAttribute('data-boundary-condition'))).toEqual(
      shipped.boundaries.conditions.map((c) => c.id),
    );
    conditions.forEach((condition, at) => {
      const record = shipped.boundaries.conditions[at];
      expect(all('[data-rule-control]', condition).map((c) => c.dataset['ruleControl'])).toEqual(
        record?.sources.map((s) => `${s.document}:${String(s.sentence)}`),
      );
    });
    expect(all('[data-boundary-target]')).toHaveLength(1);
    expect(relations(one('[data-group="superseded"]'))).toEqual(
      [...shipped.lines, ...shipped.loops].filter((l) => l.superseded).map((l) => l.id),
    );
  });
});
