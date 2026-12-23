// g6 (.agent/contracts/g6.md): the network's place on the page — nothing of it loads before the reader
// asks (A1), the trace the app holds (A2), Find in graph (A3), the source a trace names (A4). The
// canvas adapter and fcose are mocked; the app, the ladder, the section and the network page are real.

import axe from 'axe-core';
import { flushSync, mount, unmount, type Component } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from '../src/App.svelte';
import { DemoController, type DemoEngine } from '../src/demo/DemoController.svelte.js';
import type { ProofOutcome, ProofStep } from '../src/engine/client.js';
import { locale, messages } from '../src/i18n/locale.svelte.js';
import NetworkSection from '../src/network/NetworkSection.svelte';
import { NETWORK_ASSET_URL, NETWORK_LAYOUT_URL } from '../src/network/urls.ts';
import { proofCites } from '../src/provenance/model.js';
import { QUESTION_CATALOG, QUESTION_IDS } from '../src/questions/catalog.js';
import type { AnswerResult } from '../src/questions/service.js';

import { tiny, tinyLayout } from './network-fixture.ts';
import { answerSolution } from './support/marks-terms.js';

vi.mock('../src/network/canvas.ts', () => ({
  mountNetworkCanvas: () => ({
    show: () => undefined,
    kinds: () => undefined,
    highlight: () => undefined,
    zoomTo: () => undefined,
    camera: () => ({ zoom: 0.4, pan: { x: 0, y: 0 }, minZoom: 0.25, maxZoom: 1 }),
    motion: () => null,
    destroy: () => undefined,
  }),
}));
vi.mock('../src/network/focus.ts', () => ({
  FocusError: class extends Error {},
  layoutFocus: (input: { ids: readonly string[] }) => ({
    nodes: input.ids.map((id, at) => ({ id, x: at * 50, y: at * 7, W: 60, H: 16 })),
  }),
}));

const [QUESTION, OTHER] = QUESTION_IDS;
const DATE = '2020-01-31';
const t = () => messages.current;

/** A clause that cites `line` of `document`, its body the steps given. */
const clause = (line: number, document?: string, children: ProofStep[] = []): ProofStep => ({
  kind: 'clause',
  line,
  head: `h(${String(line)})`,
  predicate: 'h/1',
  ...(document === undefined ? {} : { document, sentence: 1 }),
  children,
});
const PREMISE: ProofStep = {
  kind: 'assumption',
  head: 'guideline_entity(a,b,c,d)',
  predicate: 'x/4',
};
/** Each line-free arm, a repeated line, a line below its parent's, and two documents. */
const FIRST: ProofStep[] = [
  { kind: 'context', goal: 'evaluation_date(20200131)' },
  clause(30, 'i1', [PREMISE, clause(10, 'r1'), { kind: 'negation', goal: 'n(1)' }]),
  clause(5),
  clause(10, 'r1'),
  { kind: 'comparison', goal: 'c(1)' },
];
const SECOND: ProofStep[] = [clause(90, 'i1')];

/** Answers with two sources at once; each proof waits for the case to settle it. */
class ProvingEngine implements DemoEngine {
  readonly proofs: ((outcome: ProofOutcome) => void)[] = [];
  asks = 0;
  boot() {
    return Promise.resolve({
      kind: 'booted' as const,
      contract: { schemaVersion: 1, documents: 492 },
    });
  }
  ask(id: unknown): Promise<AnswerResult> {
    this.asks += 1;
    if (id === OTHER) return new Promise(() => undefined);
    return Promise.resolve({
      kind: 'answer',
      id: QUESTION,
      serialized: 'canonical',
      solutions: [answerSolution('i1'), answerSolution('r1')],
    });
  }
  prove(): Promise<ProofOutcome> {
    return new Promise((resolve) => {
      this.proofs.push(resolve);
    });
  }
  dispose(): void {
    // No engine behind it.
  }
}

let root: HTMLElement;
let app: ReturnType<typeof mount> | undefined;
let demo: DemoController | undefined;
let fetched: string[];
let landed: { element: Element; block: unknown }[];

const all = <T extends Element = HTMLElement>(selector: string): T[] => [
  ...root.querySelectorAll<T>(selector),
];
const one = <T extends Element = HTMLElement>(selector: string): T => {
  const [node, ...more] = all<T>(selector);
  if (node === undefined || more.length > 0)
    throw new Error(`${selector}: ${String(more.length + (node === undefined ? 0 : 1))} nodes`);
  return node;
};
const text = (node: Node): string => node.textContent?.replace(/\s+/gu, ' ').trim() ?? '';
const tap = (selector: string): void => {
  const node = one(selector);
  node.focus();
  node.click();
  flushSync();
};
const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 12; turn += 1) await Promise.resolve();
  flushSync();
};
const json = (value: unknown): Response => new Response(JSON.stringify(value));
const ofNetwork = (): string[] =>
  fetched.filter((href) => href === NETWORK_ASSET_URL || href === NETWORK_LAYOUT_URL);
const viewName = (): string | null => one('[data-network]').getAttribute('data-view');
const relations = (): (string | null)[] =>
  all('[data-network-panel] [data-relation]').map((item) => item.getAttribute('data-relation'));
const drawn = (): Promise<void> =>
  vi.waitFor(() => {
    flushSync();
    expect(all('[data-network]')).toHaveLength(1);
  });

/** The app over a settled answer whose first proof is in. */
const answered = async (steps: ProofStep[] = FIRST): Promise<ProvingEngine> => {
  const engine = new ProvingEngine();
  demo = new DemoController(engine);
  app = mount(App, { target: root, props: { controller: demo } });
  await settle();
  demo.evaluationDate = DATE;
  demo.select(QUESTION);
  void demo.run();
  await settle();
  await prove(engine, steps);
  return engine;
};
const prove = async (engine: ProvingEngine, steps: ProofStep[]): Promise<void> => {
  await vi.waitFor(() => expect(engine.proofs.length).toBeGreaterThan(0));
  engine.proofs.shift()?.({ kind: 'proof', steps });
  await settle();
};
const section = (load?: () => Promise<{ default: Component }>): void => {
  app = mount(NetworkSection, { target: root, props: load === undefined ? {} : { load } });
  flushSync();
};
const arrived = { default: (await import('../src/network/ClinicalNetwork.svelte')).default };

beforeEach(() => {
  locale.set('en');
  root = document.body.appendChild(document.createElement('div'));
  fetched = [];
  landed = [];
  const asset = tiny();
  vi.stubGlobal('fetch', (input: RequestInfo | URL) => {
    const href = input instanceof Request ? input.url : String(input);
    fetched.push(href);
    if (href === NETWORK_ASSET_URL) return Promise.resolve(json(asset));
    if (href === NETWORK_LAYOUT_URL) return Promise.resolve(json(tinyLayout(asset)));
    return Promise.reject(new Error(`unexpected fetch ${href}`));
  });
  Element.prototype.scrollIntoView = function (this: Element, options) {
    landed.push({ element: this, block: (options as ScrollIntoViewOptions).block });
  };
});
afterEach(async () => {
  if (app !== undefined) await unmount(app);
  app = undefined;
  demo?.dispose();
  demo = undefined;
  root.remove();
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  vi.unstubAllGlobals();
  locale.set('en');
  localStorage.clear();
});

describe('A1 asked for first', () => {
  it('A1.1 names the network and offers it, and neither loads its component nor its assets', () => {
    const load = vi.fn(() => Promise.resolve(arrived));
    section(load);
    expect(text(one('h2'))).toBe(t().LABELS.networkHeading);
    expect(text(one('[data-network-invite]'))).toContain(t().DESCRIPTIONS.networkInvite);
    expect(text(one('[data-network-load-note]'))).toBe(t().DESCRIPTIONS.networkLoadNote);
    expect(all('[role="status"], [role="alert"]')).toHaveLength(0);
    expect(text(one('[data-action="explore-graph"]'))).toBe(t().LABELS.networkExplore);
    expect(load).not.toHaveBeenCalled();
    expect(fetched).toEqual([]);
    expect(all('[data-network], [data-network-loading]')).toHaveLength(0);
  });

  it('A1.2 loads the component once, keeps the control meanwhile, then hands the focus over', async () => {
    let arrive: (value: typeof arrived) => void = () => undefined;
    const load = vi.fn(
      () =>
        new Promise<typeof arrived>((resolve) => {
          arrive = resolve;
        }),
    );
    section(load);
    tap('[data-action="explore-graph"]');
    expect(text(one('[role="status"]'))).toBe(t().DESCRIPTIONS.networkLoading);
    tap('[data-action="explore-graph"]');
    expect(load).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(one('[data-action="explore-graph"]'));
    arrive(arrived);
    await drawn();
    expect(all('[data-network-invite]')).toHaveLength(0);
    expect(document.activeElement).toBe(one('section.network'));
    expect(ofNetwork().sort()).toEqual([NETWORK_ASSET_URL, NETWORK_LAYOUT_URL].sort());
    expect(viewName()).toBe('pain');
  });

  it('A1.3 leaves the focus of a reader who moved on where it is', async () => {
    const elsewhere = root.appendChild(document.createElement('input'));
    let arrive: (value: typeof arrived) => void = () => undefined;
    section(
      () =>
        new Promise((resolve) => {
          arrive = resolve;
        }),
    );
    tap('[data-action="explore-graph"]');
    elsewhere.focus();
    arrive(arrived);
    await drawn();
    expect(document.activeElement).toBe(elsewhere);
  });

  it('A1.4 names a component that never arrived, and Try again loads it', async () => {
    const load = vi
      .fn<() => Promise<typeof arrived>>()
      .mockRejectedValueOnce(new Error('chunk gone'))
      .mockResolvedValue(arrived);
    section(load);
    tap('[data-action="explore-graph"]');
    await settle();
    expect(text(one('[role="alert"]'))).toBe(t().TEXT.networkLoadFailed('chunk gone'));
    expect(text(one('[data-action="explore-graph"]'))).toBe(t().LABELS.networkTryAgain);
    expect(all('[data-network]')).toHaveLength(0);
    tap('[data-action="explore-graph"]');
    await drawn();
    expect(load).toHaveBeenCalledTimes(2);
    expect(all('[role="alert"]')).toHaveLength(0);
  });

  it.each(['en', 'ja'] as const)(
    'A1.5 axe finds no violation before the network (%s)',
    async (lang) => {
      locale.set(lang);
      section(() => Promise.reject(new Error('chunk gone')));
      const violations = async () =>
        (await axe.run(root, { rules: { 'color-contrast': { enabled: false } } })).violations.map(
          ({ id }) => id,
        );
      expect(await violations()).toEqual([]);
      tap('[data-action="explore-graph"]');
      await settle();
      expect(one('[role="alert"]')).toBeDefined();
      expect(await violations()).toEqual([]);
    },
  );
});

describe('A2 the trace the app holds', () => {
  it('A2.1 a proof cites its first document and each clause line once, ascending', () => {
    expect(proofCites(FIRST)).toEqual({ document: 'i1', lines: [5, 10, 30] });
    expect(proofCites([PREMISE, clause(7)])).toEqual({ document: undefined, lines: [7] });
  });

  it('A2.2 a settled answer with its proof loads nothing of the network', async () => {
    await answered();
    expect(one('[data-action="find-in-graph"]')).toBeDefined();
    expect(one('[data-action="explore-graph"]')).toBeDefined();
    expect(ofNetwork()).toEqual([]);
    expect(landed).toEqual([]);
  });

  it('A2.3 the network opened by its own control holds the trace without showing it', async () => {
    await answered();
    tap('[data-action="explore-graph"]');
    await drawn();
    expect(viewName()).toBe('pain');
    const control = one('[data-view-control="trace"]');
    tap('[data-view-control="trace"]');
    expect(viewName()).toBe('trace');
    expect(relations()).toEqual(['line:1', 'loop:1']);
    // The reader's own step inside the network: nothing scrolls, the control keeps the focus.
    expect(landed).toEqual([]);
    expect(document.activeElement).toBe(control);
  });

  it('A2.4 the next source keeps the trace view while its proof runs, then shows in place', async () => {
    const engine = await answered();
    tap('[data-action="find-in-graph"]');
    await drawn();
    expect(relations()).toEqual(['line:1', 'loop:1']);
    demo?.selectSolution(1);
    await settle();
    expect(demo?.provenance.kind).toBe('loading');
    expect(viewName()).toBe('trace');
    expect(relations()).toEqual(['line:1', 'loop:1']);
    await prove(engine, SECOND);
    expect(viewName()).toBe('trace');
    expect(relations()).toEqual(['loop:2']);
  });

  it('A2.5 a failed proof, then a new run, hold no trace', async () => {
    const engine = await answered();
    tap('[data-action="find-in-graph"]');
    await drawn();
    demo?.selectSolution(1);
    await vi.waitFor(() => expect(engine.proofs).toHaveLength(1));
    engine.proofs.shift()?.({ kind: 'failure' });
    await settle();
    expect(viewName()).toBe('pain');
    expect(all('[data-view-control="trace"]')).toHaveLength(0);
    demo?.selectSolution(0);
    await prove(engine, FIRST);
    expect(viewName()).toBe('pain');
    tap('[data-action="find-in-graph"]');
    expect(viewName()).toBe('trace');
    demo?.select(OTHER ?? null);
    void demo?.run();
    await settle();
    expect(demo?.state.kind).toBe('running');
    expect(viewName()).toBe('pain');
    expect(all('[data-view-control="trace"]')).toHaveLength(0);
  });
});

describe('A3 Find in graph', () => {
  it('A3.1 activates the section and lands the reader on the trace', async () => {
    await answered();
    tap('[data-action="find-in-graph"]');
    await drawn();
    expect(viewName()).toBe('trace');
    expect(relations()).toEqual(['line:1', 'loop:1']);
    expect(document.activeElement).toBe(one('[data-network-heading]'));
    expect(landed.map(({ element }) => element.id || element.className.split(' ')[0])).toEqual([
      'graph',
      'network',
    ]);
    expect(landed.every(({ block }) => block === 'start')).toBe(true);
    expect(ofNetwork()).toHaveLength(2);
  });

  it('A3.2 lands again at each request, from another view and with the trace already open', async () => {
    await answered();
    tap('[data-action="find-in-graph"]');
    await drawn();
    tap('[data-view-control="full"]');
    for (const lands of [2, 3]) {
      tap('[data-action="find-in-graph"]');
      expect(viewName()).toBe('trace');
      expect(document.activeElement).toBe(one('[data-network-heading]'));
      expect(landed.filter(({ element }) => element === one('section.network'))).toHaveLength(
        lands,
      );
    }
    expect(ofNetwork()).toHaveLength(2);
  });
});

describe('A4 the trace names its source', () => {
  it.each(['en', 'ja'] as const)(
    'A4.1 question, source, date and the source’s note (%s)',
    async (lang) => {
      locale.set(lang);
      const engine = await answered();
      tap('[data-action="find-in-graph"]');
      await drawn();
      expect(text(one('[data-trace-question]'))).toBe(QUESTION_CATALOG[QUESTION].question);
      expect(text(one('[data-trace-source]'))).toBe(t().TEXT.networkTraceSource('i1'));
      expect(text(one('[data-trace-date]'))).toBe(t().TEXT.answerDate(DATE));
      expect(text(one('[data-network-panel]'))).toContain(t().DESCRIPTIONS.networkTraceNote);
      demo?.selectSolution(1);
      await prove(engine, [clause(20, 'r1')]);
      expect(text(one('[data-trace-source]'))).toBe(t().TEXT.networkTraceSource('r1'));
      expect(relations()).toEqual(['line:2', 'line:3']);
    },
  );
});
