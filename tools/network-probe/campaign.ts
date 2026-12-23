// The rows of `pnpm network:check` (`.agent/contracts/g5.md` `## Campaign rows`): the shipped page driven by real input and
// read from its DOM, its platform calls and its screenshots, against the expectations of `model.ts`.

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Browser, CDPSession, Page } from 'playwright';

import type { DocumentKind } from '../../src/network/asset.ts';
import { decodePng } from '../layout-budget/png.mjs';
import { install, type Bar, type Word } from './instrument.ts';
import {
  KINDS,
  besideDot,
  cameraFault,
  cameraOf,
  clearDots,
  conceptView,
  exampleRule,
  fullView,
  kindStage,
  labelPoint,
  linePoints,
  network,
  traceOf,
  wordFaults,
  zoomed,
  type Camera,
  type Place,
  type Stage,
  type View,
} from './model.ts';

// eslint-disable-next-line security/detect-non-literal-fs-filename -- the installed axe-core's own path
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const SUBJECT = 'acute-pain';
const CONCEPT = 'opioid-therapy';
/** The one concept whose loop reading a later law supersedes (R4). */
const STRUCK = 'buprenorphine-prescribing-waiver';
const TRACED = 'cdc2022-opioid-rec01';
const ZOOM_STEP = 1.5;
const WHEEL_RATE = 0.0015;
/** The lane's own waits, ms: a loaded host slows the shell, which says nothing of the page. */
const PATIENCE = 120_000;

interface Open {
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  readonly touch?: boolean;
  readonly theme?: 'light' | 'dark';
  readonly lang?: 'en' | 'ja';
  /** The header's height as the page declares it, in place of its own. */
  readonly header?: string;
  /** The asset route the server breaks. */
  readonly broken?: 'network' | 'layout' | 'mismatch';
}
const DESK: Open = { width: 1280, height: 900, dpr: 1 };
/**
 * For the rows that read a 1.5 px line's own ink: its middle pixel lies whole inside it wherever the canvas snaps. The
 * header's height gives the drawing a fractional one: a canvas the browser stretches over it reads no line's own colour.
 */
const FINE: Open = { ...DESK, dpr: 3, header: '60.8px' };
const PHONE: Open = { width: 375, height: 812, dpr: 3, touch: true };

type Rgb = readonly [number, number, number];

interface Reading {
  readonly frames: number;
  readonly words: Word[];
  readonly bars: Bar[];
  /** The open view as the page names it. */
  readonly view: string;
  readonly notice: string | null;
  readonly route: string;
  readonly overflow: number;
  /** The canvas in the viewport, CSS px. */
  readonly left: number;
  readonly top: number;
  /** The lower edge of the header the page pins over its top. */
  readonly header: number;
  readonly stage: Stage;
}

class Session {
  readonly page: Page;
  readonly errors: string[];
  readonly requests: Map<string, number>;
  readonly #cdp: CDPSession;
  readonly #colours = new Map<string, Rgb>();

  constructor(page: Page, cdp: CDPSession, errors: string[], requests: Map<string, number>) {
    this.page = page;
    this.#cdp = cdp;
    this.errors = errors;
    this.requests = requests;
  }

  /** Waits until the page holds a view and three frames in a row draw nothing new, then reads it. */
  async read(): Promise<Reading> {
    const settled = await this.page.evaluate(async () => {
      const deadline = performance.now() + 15_000;
      let frames = -1;
      let still = 0;
      while (performance.now() < deadline) {
        await new Promise(requestAnimationFrame);
        const canvas = document.querySelector<HTMLElement>(
          '[data-network-canvas] canvas:last-of-type',
        );
        const waiting =
          document.querySelector(
            '[data-network-loading], [data-network-notice="loading"], [data-network-notice="arranging"]',
          ) !== null ||
          document.fonts.status !== 'loaded' ||
          canvas?.dataset['viewGeneration'] !== canvas?.dataset['drawnGeneration'];
        still = !waiting && frames === window.networkDrawing.frames ? still + 1 : 0;
        frames = window.networkDrawing.frames;
        if (still === 3) return true;
      }
      return false;
    });
    if (!settled) throw new Error('the page never came to rest');
    return this.page.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-view]');
      const host = document.querySelector<HTMLElement>('[data-network-canvas]');
      const rect = host?.getBoundingClientRect() ?? new DOMRect();
      const { view = 'none', pain, concept, rule } = root?.dataset ?? {};
      const { frames, words, bars } = window.networkDrawing;
      return {
        frames,
        words,
        bars,
        view: [view, pain ?? concept ?? rule].filter((part) => part !== undefined).join(' '),
        notice:
          document.querySelector<HTMLElement>('[data-network-notice]')?.dataset['networkNotice'] ??
          null,
        route:
          host?.querySelector<HTMLElement>('canvas:last-of-type')?.dataset['geometry'] ?? 'none',
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        left: rect.left,
        top: rect.top,
        header: document.querySelector('header')?.getBoundingClientRect().bottom ?? 0,
        stage: {
          width: host?.clientWidth ?? 0,
          height: host?.clientHeight ?? 0,
          covers: [...document.querySelectorAll('.stage .zoom, .stage .notice')].map((cover) => {
            const r = cover.getBoundingClientRect();
            return {
              left: r.left - rect.left,
              top: r.top - rect.top,
              right: r.right - rect.left,
              bottom: r.bottom - rect.top,
            };
          }),
        },
      };
    });
  }

  /** Brings the canvas under the page's header, whole. */
  async stage(): Promise<Reading> {
    await this.page.locator('[data-network-canvas]').evaluate((host) => {
      const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
      window.scrollBy(0, Math.floor(host.getBoundingClientRect().top - header) - 8);
    });
    return this.read();
  }

  /** An answer resting on one document's proof, its explanation open as a reader opens it. */
  async answer(document: string, lines: readonly number[]): Promise<void> {
    await this.page.evaluate((proof) => window.networkLane.answer(proof), { document, lines });
    await this.page.locator('.explanation > summary').click();
  }

  findInGraph(): Promise<Reading> {
    return this.click('[data-action="find-in-graph"]');
  }

  async colour(token: string): Promise<Rgb> {
    let rgb = this.#colours.get(token);
    if (rgb === undefined) {
      const hex = await this.page.evaluate((t) => window.networkLane.colour(t), token);
      const n = Number.parseInt(hex.slice(1), 16);
      rgb = [n >> 16, (n >> 8) & 255, n & 255];
      this.#colours.set(token, rgb);
    }
    return rgb;
  }

  /** The canvas as the screen shows it: a colour read at a canvas point, and its bytes. */
  async shot(at: Reading) {
    const view = this.page.viewportSize();
    if (view === null || at.top < at.header || at.top + at.stage.height > view.height)
      throw new Error('the canvas is not whole on the screen');
    const { width, rgba } = decodePng(await this.page.screenshot({ timeout: PATIENCE }));
    const dpr = width / view.width;
    const [x0, y0] = [Math.round(at.left * dpr), Math.round(at.top * dpr)];
    const rows: Uint8Array[] = [];
    for (let y = 0; y < Math.floor(at.stage.height * dpr); y += 1) {
      const from = 4 * ((y0 + y) * width + x0);
      rows.push(rgba.subarray(from, from + 4 * Math.floor(at.stage.width * dpr)));
    }
    return {
      bytes: Buffer.concat(rows),
      at: ({ x, y }: Place): Rgb => {
        const k = 4 * ((y0 + Math.floor(y * dpr)) * width + x0 + Math.floor(x * dpr));
        return [rgba[k] ?? 0, rgba[k + 1] ?? 0, rgba[k + 2] ?? 0];
      },
    };
  }

  touch(type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', points: readonly Place[]) {
    return this.#cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(({ x, y }, id) => ({ x, y, id })),
    });
  }

  async click(selector: string): Promise<Reading> {
    await this.page.locator(selector).first().click();
    return this.read();
  }

  async search(text: string, selector: string): Promise<Reading> {
    await this.page.locator('[data-network-search]').fill(text);
    return this.click(selector);
  }
}

const close = (a: Rgb, b: Rgb): boolean => a.every((v, i) => Math.abs(v - (b[i] ?? 0)) <= 2);
const hex = (c: Rgb): string => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');

const colourFault = async (
  s: Session,
  shot: Awaited<ReturnType<Session['shot']>>,
  at: Place,
  token: string,
  what: string,
): Promise<string[]> => {
  const [seen, wanted] = [shot.at(at), await s.colour(token)];
  return close(seen, wanted) ? [] : [`${what} reads ${hex(seen)}, wanted ${token} ${hex(wanted)}`];
};

/** The whole drawing at a camera: the camera its words stand at, every word and bar, and every clear dot's fill. */
const drawing = async (
  s: Session,
  view: View,
  camera: Camera,
  kinds?: ReadonlySet<DocumentKind>,
): Promise<string[]> => {
  const at = await s.stage();
  const faults = [
    ...[cameraFault(cameraOf(view, at.words), camera)].filter((fault) => fault !== null),
    ...wordFaults(view, camera, at.stage, at, kinds),
  ];
  if (at.route !== 'gl') faults.push(`drew by ${at.route}, not WebGL`);
  const dots = clearDots(view, camera, at.stage);
  if (dots.length < Math.min(3, view.places.size))
    faults.push(`only ${String(dots.length)} clear dots to read`);
  const shot = await s.shot(at);
  const wrong: string[] = [];
  for (const dot of dots) wrong.push(...(await colourFault(s, shot, dot, dot.token, dot.id)));
  if (wrong.length > 0)
    faults.push(
      `${String(wrong.length)} of ${String(dots.length)} dots wrong: ${wrong.slice(0, 2).join(', ')}`,
    );
  return faults;
};

const expectView = (actual: string, wanted: string, how: string): string[] =>
  actual === wanted ? [] : [`${how}: opened ${actual}, wanted ${wanted}`];

const pain = conceptView(SUBJECT);
const PAIN = `pain ${SUBJECT}`;
const openPain = (s: Session) => s.click(`[data-view-control="${SUBJECT}"]`);
const openFull = (s: Session) => s.click('[data-view-control="full"]');
const middle = ({ width, height }: Stage): Place => ({ x: width / 2, y: height / 2 });

/** A canvas point on a whole viewport px: a wheel event carries no fraction, and a zoom to 1 multiplies one by 17. */
const snap =
  (at: Reading) =>
  ({ x, y }: Place): Place => ({
    x: Math.round(at.left + x) - at.left,
    y: Math.round(at.top + y) - at.top,
  });

/** One wheel step about a snapped canvas point. */
const wheel = async (s: Session, at: Reading, point: Place, delta: number): Promise<Reading> => {
  await s.page.mouse.move(at.left + point.x, at.top + point.y);
  await s.page.mouse.wheel(0, delta);
  return s.read();
};

/** The first drawn relation's rule in the open list. */
const RULE = '[data-network-panel] li[data-form="line"] [data-rule-control]';

/** The states a reader reaches, each opened by the page's own controls from the one before it. */
const STATES: readonly {
  readonly name: string;
  readonly view: string;
  /** What stands over a view that draws nothing. */
  readonly notice?: string;
  readonly open: (s: Session) => Promise<Reading>;
}[] = [
  { name: 'first view', view: PAIN, open: (s) => s.read() },
  { name: 'full network', view: 'full', open: openFull },
  {
    name: 'concept',
    view: `concept ${CONCEPT}`,
    open: (s) => s.search('opioid therapy', `[data-search-result="${CONCEPT}"]`),
  },
  { name: 'rule', view: 'rule', open: (s) => s.click(RULE) },
  {
    name: 'rule of examples alone',
    view: `rule ${exampleRule.sentence}`,
    notice: 'nothing',
    open: (s) => s.search(exampleRule.word, `.found [data-rule-control="${exampleRule.sentence}"]`),
  },
  {
    name: 'boundaries',
    view: 'boundaries',
    open: (s) => s.click('[data-view-control="boundaries"]'),
  },
  {
    name: 'trace',
    view: 'trace',
    open: async (s) => {
      await s.answer(TRACED, traceOf(TRACED).lines);
      return s.findInGraph();
    },
  },
  {
    name: 'table',
    view: PAIN,
    open: async (s) => {
      await openPain(s);
      return s.click('[data-network-table] summary');
    },
  },
];

const axeFaults = async (s: Session): Promise<string[]> => {
  await s.page.evaluate(AXE);
  const broken = await s.page.evaluate(async () => {
    const { axe } = window as unknown as {
      axe: {
        run(root: string): Promise<{
          violations: { id: string; nodes: { target: string[] }[] }[];
        }>;
      };
    };
    const { violations } = await axe.run('.network');
    return violations.map(({ id, nodes }) => `${id} at ${String(nodes[0]?.target)}`);
  });
  return broken.map((fault) => `axe: ${fault}`);
};

const sweep =
  (axe: boolean) =>
  async (s: Session): Promise<string[]> => {
    const faults: string[] = [];
    for (const { name, view, notice = null, open } of STATES) {
      const at = await open(s);
      const here = expectView(
        view === 'rule' ? (at.view.split(' ')[0] ?? '') : at.view,
        view,
        name,
      );
      if (at.overflow > 0) here.push(`${name}: ${String(at.overflow)} px past the viewport`);
      if (at.notice !== notice)
        here.push(`${name}: the notice reads ${String(at.notice)}, wanted ${String(notice)}`);
      if (at.route !== 'gl') here.push(`${name}: drew by ${at.route}, not WebGL`);
      const { shown, below } = await s.page.evaluate(() => {
        const top = (selector: string) =>
          document.querySelector(selector)?.getBoundingClientRect().top ?? 0;
        return {
          shown: [...document.querySelectorAll('[data-network-canvas] canvas')].filter((canvas) =>
            canvas.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
          ).length,
          below: top('[data-boundary-target]') - top('.stage'),
        };
      });
      if (name === 'table') {
        const [split] = await s.page.evaluate(() =>
          [...document.querySelectorAll('[data-network-table] td')].flatMap((cell) => {
            const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
            const words: string[] = [];
            for (let text = walker.nextNode(); text !== null; text = walker.nextNode())
              for (const { 0: word, index } of (text.textContent ?? '').matchAll(/[^\s-]+/gu)) {
                const range = document.createRange();
                range.setStart(text, index);
                range.setEnd(text, index + word.length);
                if (range.getClientRects().length > 1) words.push(word);
              }
            return words;
          }),
        );
        if (split !== undefined) here.push(`table: a line breaks inside "${split}"`);
      }
      const canvases = name === 'boundaries' ? 0 : 2;
      if (shown !== canvases)
        here.push(`${name}: ${String(shown)} canvases show, wanted ${String(canvases)}`);
      if (name === 'boundaries' && below > 40)
        here.push(`${name}: the diagram starts ${String(Math.round(below))} px down its frame`);
      if (name === 'first view') {
        // Where Find in graph lands: the network's top under the page's header.
        const { heading, canvas, header, height } = await s.page.evaluate(() => {
          document.querySelector('.network')?.scrollIntoView({ block: 'start' });
          const box = (selector: string) =>
            document.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
          return {
            heading: box('.network h2').top,
            canvas: box('[data-network-canvas]').top,
            header: box('header').bottom,
            height: window.innerHeight,
          };
        });
        if (heading < header) here.push('first screen: the page header covers the heading');
        if (canvas + 200 > height)
          here.push(`first screen: the canvas starts ${String(Math.round(canvas))} px down`);
      }
      if (axe) here.push(...(await axeFaults(s)).map((fault) => `${name}: ${fault}`));
      faults.push(...here);
    }
    for (const [asset, count] of s.requests)
      if (count !== 1) faults.push(`${asset} fetched ${String(count)} times`);
    return faults;
  };

const labels = async (s: Session): Promise<string[]> => {
  const faults: string[] = [];
  const at = await s.stage();
  const add = (where: string, found: readonly string[]) => {
    faults.push(...found.map((fault) => `${where}: ${fault}`));
  };
  add('pain view', await drawing(s, pain, pain.frame(at.stage)));
  await openFull(s);
  let camera = fullView.frame(at.stage);
  add('fit', await drawing(s, fullView, camera));
  for (const step of [1, 2]) {
    await s.click('[data-action="network-zoom-in"]');
    camera = zoomed(camera, Math.min(1, camera.zoom * ZOOM_STEP), middle(at.stage));
    add(`zoom in ${String(step)}`, await drawing(s, fullView, camera));
  }
  await s.click('[data-action="network-zoom-out"]');
  camera = zoomed(camera, camera.zoom / ZOOM_STEP, middle(at.stage));
  add('zoom out', await drawing(s, fullView, camera));
  await s.click('[data-action="network-zoom-fit"]');
  const { zoom } = fullView.frame(at.stage);
  camera = zoomed(camera, zoom, middle(at.stage));
  add('back to the fit zoom', await drawing(s, fullView, camera));
  return faults;
};

/** Taps, drags and holds by the mouse, at both sides of each threshold. */
const selection = async (s: Session): Promise<string[]> => {
  const faults: string[] = [];
  let at = await s.stage();
  const camera = pain.frame(at.stage);
  const { mouse } = s.page;
  const press = async (from: Place, to: Place = from, hold = 0) => {
    at = await s.stage();
    await mouse.move(at.left + from.x, at.top + from.y);
    await mouse.down();
    if (to !== from) await mouse.move(at.left + to.x, at.top + to.y);
    if (hold > 0) await s.page.waitForTimeout(hold);
    await mouse.up();
    return s.read();
  };
  const candidates = clearDots(pain, camera, at.stage).flatMap((dot) => {
    if (dot.id === SUBJECT) return [];
    const near = besideDot(pain, camera, at.stage, dot, dot.r + 5);
    const far = besideDot(pain, camera, at.stage, dot, dot.r + 7);
    const label = labelPoint(pain, camera, at.stage, dot.id);
    return near === null || far === null || label === null ? [] : [{ dot, near, far, label }];
  });
  const [first] = candidates;
  if (first === undefined) throw new Error('no dot of the pain view stands clear');
  const { dot, near, far, label } = first;
  const wanted = `concept ${dot.id}`;
  for (const [how, from, to] of [
    ['a tap on a dot', dot, dot],
    ['a tap on its label', label, label],
    ['a tap 5 px off its rim', near, near],
    ['a tap that moves 5 px', dot, { x: dot.x + 5, y: dot.y }],
  ] as const) {
    faults.push(...expectView((await press(from, from === to ? from : to)).view, wanted, how));
    await openPain(s);
  }
  faults.push(...expectView((await press(far)).view, PAIN, 'a tap 7 px off its rim'));
  faults.push(...expectView((await press(dot, dot, 800)).view, PAIN, 'a press held 800 ms'));
  const moved = await press(dot, { x: dot.x + 7, y: dot.y });
  faults.push(...expectView(moved.view, PAIN, 'a press that moves 7 px'));
  const pan = cameraFault(cameraOf(pain, moved.words), { ...camera, x: camera.x + 7 });
  if (pan !== null) faults.push(`a press that moves 7 px: ${pan}`);
  const listed = await s.click(`[data-network-panel] [data-concept-control="${dot.id}"]`);
  faults.push(...expectView(listed.view, wanted, 'a concept in the list'));
  const focused = await s.page.evaluate(
    () => document.activeElement === document.querySelector('[data-network-heading]'),
  );
  if (!focused) faults.push('a concept in the list: the heading holds no focus');
  await openFull(s);
  const fit = fullView.frame(at.stage);
  at = await s.stage();
  const [mapped] = clearDots(fullView, fit, at.stage);
  if (mapped === undefined) throw new Error('no dot of the full view stands clear');
  const onMap = await press(mapped);
  const kind = ['acute-pain', 'subacute-pain', 'chronic-pain'].includes(mapped.id)
    ? 'pain'
    : 'concept';
  faults.push(...expectView(onMap.view, `${kind} ${mapped.id}`, 'a tap on the full network'));
  return faults;
};

const touches = async (s: Session): Promise<string[]> => {
  const faults: string[] = [];
  let at = await s.stage();
  const view = conceptView(SUBJECT);
  const dot = clearDots(view, view.frame(at.stage), at.stage).find((d) => d.id !== SUBJECT);
  if (dot === undefined) throw new Error('no dot of the pain view stands clear on a phone');
  const finger = { x: at.left + dot.x, y: at.top + dot.y };
  await s.touch('touchStart', [finger]);
  await s.touch('touchCancel', []);
  at = await s.read();
  faults.push(...expectView(at.view, PAIN, 'a cancelled touch'));
  await s.touch('touchStart', [finger]);
  await s.touch('touchEnd', []);
  await s.page.waitForTimeout(50);
  at = await s.read();
  faults.push(...expectView(at.view, `concept ${dot.id}`, 'a touch'));
  await openFull(s);
  at = await s.stage();
  const fit = fullView.frame(at.stage);
  const from = { x: Math.round(at.stage.width / 2), y: Math.round(at.stage.height / 2) };
  const hand = (step: number): Place[] =>
    [-1, 1].map((side) => ({
      x: Math.round(at.left) + from.x + 10 * step + side * (30 + 60 * step),
      y: Math.round(at.top) + from.y + 20 * step,
    }));
  await s.touch('touchStart', hand(0));
  for (const step of [0.25, 0.5, 0.75, 1]) await s.touch('touchMove', hand(step));
  await s.touch('touchEnd', []);
  await s.page.waitForTimeout(50);
  const start = {
    x: from.x + Math.round(at.left) - at.left,
    y: from.y + Math.round(at.top) - at.top,
  };
  const grown = zoomed(fit, 3 * fit.zoom, start);
  faults.push(
    ...(await drawing(s, fullView, { ...grown, x: grown.x + 10, y: grown.y + 20 })).map(
      (fault) => `a pinch to 3×: ${fault}`,
    ),
  );
  return faults;
};

/** R1: a chip takes its kind's lines off the full view and brings them back, the camera untouched. */
const kinds = async (s: Session): Promise<string[]> => {
  const faults: string[] = [];
  await openFull(s);
  const at = await s.stage();
  const { at: point, camera, points } = kindStage(fullView.frame(at.stage), at.stage, snap(at));
  // Under an emulated device ratio the browser divides a wheel's delta by it.
  await wheel(s, at, point, -4000 * FINE.dpr);
  faults.push(...(await drawing(s, fullView, camera)).map((fault) => `zoom 1: ${fault}`));
  const lines = async (when: string, off: DocumentKind | null) => {
    const now = await s.stage();
    const moved = cameraFault(cameraOf(fullView, now.words), camera);
    if (moved !== null) faults.push(`${when}: ${moved}`);
    const shot = await s.shot(now);
    for (const { line, ...place } of points) {
      const token = line.kind === off ? '--surface-sunken' : '--graph-edge';
      faults.push(
        ...(await colourFault(s, shot, place, token, `${when}: ${line.kind} ${line.id}`)),
      );
    }
  };
  await lines('every kind on', null);
  for (const kind of KINDS) {
    await s.click(`[data-kind-filter="${kind}"]`);
    await lines(`${kind} off`, kind);
    await s.click(`[data-kind-filter="${kind}"]`);
  }
  await lines('every kind back', null);
  return faults;
};

/** R2: the line under the reader's pointer, or holding the reader's focus, and nothing else, turns to the highlight. */
const highlight = async (s: Session): Promise<string[]> => {
  const faults: string[] = [];
  await s.click('[data-network-table] summary');
  const at = await s.stage();
  const points = linePoints(pain, pain.frame(at.stage), at.stage);
  const listed = await s.page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-network-panel] li[data-relation]')].map(
      (item) => item.dataset['relation'],
    ),
  );
  const own = points.find((p) => listed.includes(p.line.id));
  const other = points.find((p) => p !== own);
  if (own === undefined || other === undefined)
    throw new Error('no listed relation has a clear line beside another');
  const lit = async (how: string, token: string) => {
    const now = await s.read();
    const shot = await s.shot(now);
    faults.push(
      ...(await colourFault(s, shot, own, token, `${how}: ${own.line.id}`)),
      ...(await colourFault(s, shot, other, '--graph-edge', `${how}: ${other.line.id}`)),
    );
    return shot.bytes;
  };
  // The drawing is pinned beside the list: it stays whole while the relation comes into view.
  const relation = s.page.locator(`[data-network-panel] li[data-relation="${own.line.id}"]`);
  await relation.scrollIntoViewIfNeeded();
  const before = await lit('at rest', '--graph-edge');
  const item = await relation.boundingBox();
  if (item === null) throw new Error('the relation holds no box');
  await s.page.mouse.move(item.x + 4, item.y + 4);
  await lit('under the pointer', '--graph-highlight');
  await s.page.mouse.move(1, 1);
  const after = await lit('the pointer gone', '--graph-edge');
  if (!before.equals(after))
    faults.push('the pointer gone: the drawing keeps a trace of the highlight');
  const row = s.page.locator(`[data-table-row="${own.line.id}"] button`).first();
  await row.evaluate((button: HTMLElement) => {
    button.focus({ preventScroll: true });
  });
  await lit('its table row in focus', '--graph-highlight');
  await row.evaluate((button: HTMLElement) => {
    button.blur();
  });
  await lit('the focus gone', '--graph-edge');
  return faults;
};

const gestures = async (s: Session): Promise<string[]> => {
  const faults: string[] = [];
  const add = async (where: string, camera: Camera) => {
    faults.push(...(await drawing(s, fullView, camera)).map((fault) => `${where}: ${fault}`));
  };
  await openFull(s);
  let at = await s.stage();
  const fit = fullView.frame(at.stage);
  const spot = snap(at)({ x: 0.3 * at.stage.width, y: 0.6 * at.stage.height });
  const scrolled = () => s.page.evaluate(() => window.scrollY);
  const top = await scrolled();
  await wheel(s, at, spot, -300);
  let camera = zoomed(fit, fit.zoom * Math.exp(300 * WHEEL_RATE), spot);
  await add('the wheel about the cursor', camera);
  if ((await scrolled()) !== top) faults.push('the wheel about the cursor: the page scrolled');
  at = await s.stage();
  await s.page.mouse.move(at.left + spot.x, at.top + spot.y);
  await s.page.mouse.down();
  await s.page.mouse.move(at.left + spot.x + 20, at.top + spot.y + 10);
  await s.page.mouse.move(at.left + spot.x + 40, at.top + spot.y - 25);
  await s.page.mouse.up();
  camera = { ...camera, x: camera.x + 40, y: camera.y - 25 };
  await add('a drag', camera);
  // About a dot, so the zoom-1 stage shows names to read the camera from.
  const [dot] = clearDots(fullView, camera, at.stage);
  if (dot === undefined) throw new Error('no dot of the full view stands clear');
  const anchor = snap(at)(dot);
  await wheel(s, await s.stage(), anchor, -6000);
  camera = zoomed(camera, 1, anchor);
  await add('the largest zoom', camera);
  await wheel(s, await s.stage(), anchor, -300);
  await add('past the largest zoom', camera);
  await wheel(s, await s.stage(), spot, 9000);
  camera = zoomed(camera, fit.zoom, spot);
  const back = cameraFault(cameraOf(fullView, (await s.read()).words), camera);
  if (back !== null) faults.push(`the smallest zoom: ${back}`);
  await openPain(s);
  await openFull(s);
  await s.page.setViewportSize({ width: 1000, height: 900 });
  at = await s.stage();
  await add('a narrower window', fullView.frame(at.stage));
  return faults;
};

/** R4: the superseded reading under its concept is struck through, and a switched-off kind's reading goes. */
const struck = async (s: Session): Promise<string[]> => {
  const faults: string[] = [];
  const view = conceptView(STRUCK);
  await s.search(STRUCK.replaceAll('-', ' '), `[data-search-result="${STRUCK}"]`);
  let at = await s.stage();
  const camera = view.frame(at.stage);
  faults.push(...(await drawing(s, view, camera)));
  if (
    !wordFaults(view, camera, at.stage, { words: at.words, bars: [] }).some((f) =>
      f.includes('strike'),
    )
  )
    faults.push('the asset strikes no reading here');
  at = await s.stage();
  const shot = await s.shot(at);
  for (const [left, top, wide, high] of at.bars)
    for (let k = 1; k < 24; k += 1)
      faults.push(
        ...(await colourFault(
          s,
          shot,
          { x: left + (k * wide) / 24, y: top + high / 2 },
          '--text-muted',
          `the strike at ${String(k)}/24`,
        )),
      );
  for (const kind of KINDS) {
    if (!network.loops.some((l) => l.concept === STRUCK && l.kind === kind)) continue;
    await s.click(`[data-kind-filter="${kind}"]`);
    const on = new Set(KINDS.filter((k) => k !== kind));
    faults.push(...(await drawing(s, view, camera, on)).map((fault) => `${kind} off: ${fault}`));
    await s.click(`[data-kind-filter="${kind}"]`);
  }
  return faults;
};

const listFaults = (s: Session): Promise<string[]> =>
  s.page.evaluate(() => {
    const faults: string[] = [];
    if (document.querySelectorAll('[data-network-panel] li[data-relation]').length === 0)
      faults.push('the list is gone with the drawing');
    document.querySelector<HTMLElement>('[data-network-table] summary')?.click();
    return faults;
  });

const noNetwork = async (s: Session): Promise<string[]> => {
  const { page } = s;
  const shown = await page
    .waitForSelector('[data-network-failure]', { timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  if (!shown) return ['no failure shown for an asset that never came'];
  const faults: string[] = [];
  if ((await page.locator('[data-network]').count()) > 0)
    faults.push('a view stands beside the failure');
  await page.unrouteAll();
  const at = await s.click('[data-action="network-retry"]');
  faults.push(...expectView(at.view, PAIN, 'the retry'));
  faults.push(...(await drawing(s, pain, pain.frame(at.stage))).map((f) => `the retry: ${f}`));
  return faults;
};

const noDrawing =
  (notice: 'unavailable' | 'mismatch') =>
  async (s: Session): Promise<string[]> => {
    const at = await s.read();
    const faults =
      at.notice === notice ? [] : [`the notice reads ${String(at.notice)}, wanted ${notice}`];
    faults.push(...(await listFaults(s)));
    await s.read();
    if ((await s.page.locator('[data-table-row]').count()) === 0)
      faults.push('the table is gone with the drawing');
    return faults;
  };

const trace = async (s: Session): Promise<string[]> => {
  const faults: string[] = [];
  const { lines, relations, rows } = traceOf(TRACED);
  await s.answer(TRACED, lines);
  faults.push(...expectView((await s.read()).view, PAIN, 'a trace held'));
  const at = await s.findInGraph();
  faults.push(...expectView(at.view, 'trace', 'the trace asked for'));
  const landing = await s.page.evaluate(() => ({
    top: document.querySelector('.network')?.getBoundingClientRect().top ?? 0,
    focused: document.activeElement === document.querySelector('[data-network-heading]'),
  }));
  if (landing.top < at.header || landing.top > at.header + 40)
    faults.push(`the trace asked for: the network's top lands at ${String(landing.top)} px`);
  if (!landing.focused) faults.push('the trace asked for: the heading holds no focus');
  const listed = await s.page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-network-panel] li[data-relation]')].map(
      (item) => item.dataset['relation'],
    ),
  );
  const missing = relations.filter((id) => !listed.includes(id));
  if (missing.length > 0)
    faults.push(`${String(missing.length)} traced relations unlisted: ${missing.join(' ')}`);
  const drawn = at.words.map(([text]) => text).sort();
  if (drawn.join('\n') !== rows.join('\n'))
    faults.push(
      `drew ${String(drawn.length)} label rows for the ${String(rows.length)} of the traced concepts`,
    );
  await s.page.evaluate(() => window.networkLane.answer(null));
  faults.push(...expectView((await s.read()).view, PAIN, 'the trace taken back'));
  return faults;
};

const unmounted = async (s: Session): Promise<string[]> => {
  const { page } = s;
  await openFull(s);
  const geometry = await page.evaluateHandle(() =>
    document.querySelector<HTMLCanvasElement>('[data-network-canvas] canvas')?.getContext('webgl2'),
  );
  await page.evaluate(() => window.networkLane.unmount());
  const left = await page.locator('#app canvas').count();
  const frames = () => page.evaluate(() => window.networkDrawing.frames);
  const before = await frames();
  await page.evaluate(() => {
    document.documentElement.dataset['theme'] = 'dark';
  });
  await page.setViewportSize({ width: 900, height: 700 });
  await page.waitForTimeout(300);
  const after = await frames();
  const lost = await geometry.evaluate((gl) => gl?.isContextLost() ?? null);
  return [
    ...(lost === true ? [] : ['the WebGL context outlives the page']),
    ...(left === 0 ? [] : [`${String(left)} canvases stay after the page goes`]),
    ...(after === before ? [] : [`${String(after - before)} frames drawn after the page went`]),
  ];
};

interface Row {
  readonly open: Open;
  run(s: Session): Promise<string[]>;
}
const at320 = { width: 320, height: 568, dpr: 2, touch: true } as const;

export const ROWS: Readonly<Record<string, Row>> = {
  'N1 states 320 en': { open: at320, run: sweep(true) },
  'N1 states 320 ja': { open: { ...at320, lang: 'ja' }, run: sweep(false) },
  'N1 states 375 en dark': { open: { ...PHONE, theme: 'dark' }, run: sweep(true) },
  'N1 states 375 ja': { open: { ...PHONE, lang: 'ja' }, run: sweep(false) },
  'N1 states 1280 en': { open: DESK, run: sweep(false) },
  'N1 states 1280 ja dark': { open: { ...DESK, lang: 'ja', theme: 'dark' }, run: sweep(true) },
  'N2 labels 1280': { open: DESK, run: labels },
  'N2 labels 375 dark': { open: { ...PHONE, theme: 'dark' }, run: labels },
  'N3 selection by mouse': { open: DESK, run: selection },
  'N3 touch': { open: PHONE, run: touches },
  'N4 document kinds': { open: FINE, run: kinds },
  'N5 highlight': { open: FINE, run: highlight },
  'N6 wheel, drag, clamps, resize': { open: DESK, run: gestures },
  'N7 struck reading': { open: FINE, run: struck },
  'N8 no network asset': { open: { ...DESK, broken: 'network' }, run: noNetwork },
  'N8 no layout': { open: { ...DESK, broken: 'layout' }, run: noDrawing('unavailable') },
  'N8 another layout': { open: { ...DESK, broken: 'mismatch' }, run: noDrawing('mismatch') },
  'N9 trace': { open: DESK, run: trace },
  'N10 unmount': { open: DESK, run: unmounted },
};

/** Each plant, the row that must refuse it and by which fault. */
export const CONTROLS: readonly {
  readonly plant: string;
  readonly row: keyof typeof ROWS;
  readonly fault: RegExp;
}[] = [
  { plant: 'wide', row: 'N1 states 1280 en', fault: /px past the viewport$/u },
  { plant: 'low', row: 'N1 states 320 ja', fault: /^first screen: /u },
  { plant: 'refetch', row: 'N1 states 320 ja', fault: /network\.json fetched 2 times$/u },
  { plant: 'refetch', row: 'N1 states 1280 en', fault: /network\.json asked for before /u },
  { plant: 'pale', row: 'N1 states 320 en', fault: /^first view: axe: color-contrast /u },
  { plant: 'mislabel', row: 'N2 labels 1280', fault: /rows out of place: "/u },
  { plant: 'deaf', row: 'N3 selection by mouse', fault: /^a tap on a dot: opened / },
  { plant: 'cancel-tap', row: 'N3 touch', fault: /^a cancelled touch: opened /u },
  { plant: 'all-kinds', row: 'N4 document kinds', fault: /^supporting off: supporting /u },
  { plant: 'refit', row: 'N4 document kinds', fault: /^recommendation off: camera /u },
  { plant: 'dark', row: 'N5 highlight', fault: /^under the pointer: line:/u },
  {
    plant: 'dead-wheel',
    row: 'N6 wheel, drag, clamps, resize',
    fault: /^the wheel about the cursor: camera /u,
  },
  { plant: 'unstruck', row: 'N7 struck reading', fault: /^no strike bar through "/u },
  { plant: 'served', row: 'N8 no network asset', fault: /^no failure shown /u },
  { plant: 'served', row: 'N8 no layout', fault: /^the notice reads null, wanted unavailable$/u },
  { plant: 'served', row: 'N8 another layout', fault: /^the notice reads null, wanted mismatch$/u },
  { plant: 'no-request', row: 'N9 trace', fault: /^the trace asked for: opened / },
  { plant: 'leak', row: 'N10 unmount', fault: /^the WebGL context outlives the page$/u },
];

const ASSETS = /\/(clinical-network(?:-layout)?\.json)/u;

/** Opens a row's page and runs it; a page error is a fault of the row. */
export const runRow = async (
  browser: Browser,
  url: string,
  name: string,
  plant: string | null = null,
): Promise<string[]> => {
  const row = ROWS[name];
  if (row === undefined) throw new Error(`no row ${name}`);
  const {
    width,
    height,
    dpr,
    touch = false,
    theme = 'light',
    lang = 'en',
    header,
    broken,
  } = row.open;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    const errors: string[] = [];
    const requests = new Map<string, number>();
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('requestfailed', (request) => {
      if (broken === undefined)
        errors.push(`${request.url()} failed: ${String(request.failure()?.errorText)}`);
    });
    page.on('console', (message) => {
      if (message.type() === 'error' && broken === undefined) errors.push(message.text());
    });
    page.on('request', (request) => {
      const asset = ASSETS.exec(request.url())?.[1];
      if (request.resourceType() === 'fetch' && asset !== undefined)
        requests.set(asset, (requests.get(asset) ?? 0) + 1);
    });
    if (broken !== undefined && plant !== 'served')
      await page.route(ASSETS, async (route) => {
        const asset = ASSETS.exec(route.request().url())?.[1];
        const wanted =
          broken === 'network' ? 'clinical-network.json' : 'clinical-network-layout.json';
        if (route.request().resourceType() !== 'fetch' || asset !== wanted) await route.continue();
        else if (broken !== 'mismatch') await route.fulfill({ status: 500, body: '' });
        else {
          const layout = (await (await route.fetch()).json()) as {
            envelope: { network: Record<string, string> };
          };
          for (const part of Object.keys(layout.envelope.network))
            layout.envelope.network[part] = 'another';
          await route.fulfill({ json: layout });
        }
      });
    await page.addInitScript(`(${install.toString()})()`);
    const query = new URLSearchParams({ theme, lang, ...(plant === null ? {} : { plant }) });
    // A host whose interfaces change while a page loads aborts its requests: the page loads again.
    for (let left = 3; ; left -= 1) {
      await page.goto(`${url}?${query.toString()}`, { waitUntil: 'load', timeout: PATIENCE });
      if (await page.evaluate(() => 'networkLane' in window)) break;
      const [first = 'no page error'] = errors;
      if (left === 0 || !errors.some((error) => error.includes('ERR_NETWORK_CHANGED')))
        throw new Error(`the page never started: ${first}`);
      errors.length = 0;
      requests.clear();
    }
    const session = new Session(page, await context.newCDPSession(page), errors, requests);
    const early = [...requests.keys()].map((asset) => `${asset} asked for before the reader did`);
    if (header !== undefined)
      await page.locator('.site-shell').evaluate((shell: HTMLElement, value) => {
        shell.style.setProperty('--page-top', value);
      }, header);
    await page.locator('[data-action="explore-graph"]').click();
    await page.waitForSelector('.network', { timeout: PATIENCE });
    const faults = [...early, ...(await row.run(session))];
    return [...faults, ...errors.map((error) => `page error: ${error.split('\n', 1)[0] ?? ''}`)];
  } finally {
    await context.close();
  }
};
