import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { flushSync, mount, unmount, type Component } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { locale } from '../src/i18n/locale.svelte.js';

import { ROOT } from './acceptance-gi-bag.js';

const componentPath = '../src/network/ClinicalNetwork.svelte';
const canvasPath = join(ROOT, 'src/network/canvas.ts');
const indexPath = '../src/network/index.ts';
const assetPath = join(ROOT, 'kb/generated/graph/clinical-network.json');
const layoutPath = join(ROOT, 'kb/generated/graph/clinical-network-layout.json');
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const walk = (value: unknown): unknown[] => [
  value,
  ...(Array.isArray(value)
    ? value.flatMap(walk)
    : isRecord(value)
      ? Object.values(value).flatMap(walk)
      : []),
];
const text = (node: Node | null): string => node?.textContent?.replace(/\s+/gu, ' ').trim() ?? '';
const normalize = (value: string): string => value.toLowerCase().replaceAll('-', ' ').trim();
let root: HTMLElement;
let app: ReturnType<typeof mount> | undefined;
let onSelect: ((conceptId: string) => void) | undefined;
let inputAsset: unknown;
let refused: string[] = [];
// The whole adapter surface (`src/network/canvas.ts` `NetworkCanvas`), so the page can draw and zoom.
const show = vi.fn<(view: unknown) => void>();
const zoomTo = vi.fn<(zoom: number, at?: { x: number; y: number }) => void>();
const camera = vi.fn(() => ({ zoom: 0.5, pan: { x: 0, y: 0 }, minZoom: 0.25, maxZoom: 1 }));
const destroy = vi.fn<() => void>();
const kinds = vi.fn<(on: readonly string[]) => void>();
const highlight = vi.fn<(ids: readonly string[] | null) => void>();
const motion = vi.fn(() => null);
const open = async (): Promise<void> => {
  expect(
    existsSync(join(ROOT, 'src/network/ClinicalNetwork.svelte')),
    'the declared ClinicalNetwork component exists',
  ).toBe(true);
  expect(existsSync(assetPath), 'the declared network asset exists').toBe(true);
  inputAsset = JSON.parse(readFileSync(assetPath, 'utf8')) as unknown;
  vi.doMock(canvasPath, () => ({
    mountNetworkCanvas: (_container: HTMLElement, selected: (conceptId: string) => void) => {
      onSelect = selected;
      return { show, highlight, kinds, zoomTo, camera, motion, destroy };
    },
  }));
  // eslint-disable-next-line no-unsanitized/method -- Fixed test-local path; deferred import keeps absent seams inside test execution.
  const index: unknown = await import(indexPath);
  if (
    !isRecord(index) ||
    typeof index.NETWORK_ASSET_URL !== 'string' ||
    typeof index.NETWORK_LAYOUT_URL !== 'string'
  )
    throw new Error('NETWORK_ASSET_URL or NETWORK_LAYOUT_URL export missing');
  // Both routes the page reads, so A8 grades a page whose drawing loaded; any other request is
  // refused and named after the drawing settles.
  const routes = new Map([
    [index.NETWORK_ASSET_URL, JSON.stringify(inputAsset)],
    [index.NETWORK_LAYOUT_URL, readFileSync(layoutPath, 'utf8')],
  ]);
  vi.stubGlobal('fetch', (input: RequestInfo | URL) => {
    const href = input instanceof Request ? input.url : String(input);
    const body = routes.get(href);
    if (body === undefined) refused.push(href);
    return Promise.resolve(
      body === undefined
        ? new Response(null, { status: 404 })
        : new Response(body, { status: 200, headers: { 'content-type': 'application/json' } }),
    );
  });
  // eslint-disable-next-line no-unsanitized/method -- Fixed test-local path; deferred import keeps absent seams inside test execution.
  const module: unknown = await import(componentPath);
  if (!isRecord(module) || typeof module.default !== 'function')
    throw new Error('ClinicalNetwork default export missing');
  app = mount(module.default as Component, { target: root });
  flushSync();
  await vi.waitFor(() => expect(root.querySelector('[data-network]')).not.toBeNull());
  await vi.waitFor(() => {
    expect(show, 'the first view reaches the canvas').toHaveBeenCalled();
    expect(root.querySelector('[data-network-notice]'), 'no drawing notice').toBeNull();
  });
  expect(refused, 'requests outside the two network routes').toEqual([]);
};
const one = <T extends Element = HTMLElement>(selector: string): T => {
  const nodes = root.querySelectorAll<T>(selector);
  expect(nodes.length, selector).toBe(1);
  return nodes[0]!;
};
const buttonMatching = (pattern: RegExp): HTMLElement => {
  const node = [...root.querySelectorAll('button,[role="button"],a')].find((element) =>
    pattern.test(text(element)),
  );
  if (!(node instanceof HTMLElement))
    throw new Error(`network control missing: ${String(pattern)}`);
  return node;
};
const tap = (node: HTMLElement): void => {
  node.click();
  flushSync();
};
const selectPain = (): void => {
  const concept = walk(inputAsset)
    .filter(isRecord)
    .find(
      (row) =>
        typeof row.id === 'string' &&
        Object.values(row).some(
          (value) => typeof value === 'string' && normalize(value) === 'acute pain',
        ),
    );
  expect(concept, 'acute pain concept in the asset').toBeDefined();
  expect(onSelect, 'canvas selection callback').toBeTypeOf('function');
  if (concept === undefined || typeof concept.id !== 'string' || onSelect === undefined)
    throw new Error('acute pain selection unavailable');
  onSelect(concept.id);
  flushSync();
};
beforeEach(() => {
  locale.set('en');
  root = document.createElement('div');
  document.body.append(root);
  onSelect = undefined;
  refused = [];
  show.mockClear();
  zoomTo.mockClear();
  camera.mockClear();
  destroy.mockClear();
});
afterEach(async () => {
  if (app !== undefined) await unmount(app);
  app = undefined;
  root.remove();
  vi.doUnmock(canvasPath);
  vi.unstubAllGlobals();
  locale.set('en');
  localStorage.clear();
});

describe('gi acceptance A8 — network page with the canvas adapter mocked', () => {
  it('A8.1 opens on acute pain direct relationships, not the full network', async () => {
    await open();
    const network = one('[data-network]');
    expect(network.getAttribute('data-view')).toBe('pain');
    expect(network.getAttribute('data-pain')).toBe('acute-pain');
    expect(root.querySelector('[data-view="full"]')).toBeNull();
  });

  it('A8.2 starts with all three document kinds on and each chip changes its own state', async () => {
    await open();
    for (const kind of ['recommendation', 'implementation', 'supporting']) {
      const chip = one<HTMLButtonElement>(`[data-kind-filter="${kind}"]`);
      expect(chip.getAttribute('aria-pressed')).toBe('true');
      tap(chip);
      expect(chip.getAttribute('aria-pressed')).toBe('false');
      for (const other of ['recommendation', 'implementation', 'supporting'].filter(
        (value) => value !== kind,
      ))
        expect(one(`[data-kind-filter="${other}"]`).getAttribute('aria-pressed')).toBe('true');
      tap(chip);
      expect(chip.getAttribute('aria-pressed')).toBe('true');
    }
  });

  it('A8.3 opens a boundaries view with exclusion meaning, then returns to the full network', async () => {
    await open();
    tap(buttonMatching(/boundar/iu));
    expect(one('[data-network]').getAttribute('data-view')).toBe('boundaries');
    expect(text(root)).toMatch(/recommendations? do not apply/iu);
    tap(buttonMatching(/full network/iu));
    expect(one('[data-network]').getAttribute('data-view')).toBe('full');
  });

  it('A8.4 shows the scope-exclusion note for selected advice carrying the scope guard', async () => {
    await open();
    const guarded = walk(inputAsset)
      .filter(isRecord)
      .filter((row) => isRecord(row.guards) && Boolean(row.guards.scope));
    expect(guarded.length, 'guard-bearing occurrences in the export').toBeGreaterThan(0);
    selectPain();
    expect(text(root)).toMatch(/scope exclusions apply|recommendations? do not apply/iu);
  });
});

describe('gi acceptance A9 — clinical codebook disclosure', () => {
  it('A9.2 tells the reader that the knowledge base states no clinical categories', async () => {
    await open();
    expect(text(root)).toMatch(
      /knowledge base.*(?:does not (?:state|define)|states no|has no).*categor|categor.*(?:not|no).*knowledge base/iu,
    );
  });
});
