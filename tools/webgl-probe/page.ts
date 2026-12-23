import '../../src/app.css';
import './probe.css';

import type { LayoutAsset, NetworkAsset } from '../../src/network/asset.ts';
import { mountNetworkCanvas } from '../../src/network/canvas.ts';
import { type Frame } from '../../src/network/geometry.ts';
import {
  BG,
  EDGE,
  TEXT,
  gradeLabels,
  gradePixels,
  near,
  picture,
  rgbaAt,
  type Colour,
  type Geometry,
  type Point,
} from './oracle.ts';
import {
  CANVAS,
  expectedFrame,
  fixture,
  font,
  painView,
  palette,
  pointOf,
  type Fixture,
  type View,
} from './fixtures.ts';
import { moveCase } from './move.ts';
import type { Census, Fault } from './instrument.ts';

const I = window.webglInstrument;
const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('missing probe mount');
const root = app;
let host = root;
let adapter: ReturnType<typeof mountNetworkCanvas> | undefined;
let view: View = fixture('straight');
const selections: string[] = [];
const failures: string[] = [];
let heldFrame: Uint8Array | null = null;
let gNode: HTMLCanvasElement | undefined;
let extension: WEBGL_lose_context | null = null;
const pos = (h: HTMLElement): string =>
  h.style.position + '/' + h.style.getPropertyPriority('position');
const last = <T>(xs: readonly T[]): T | undefined => xs.at(-1);
const contexts = () => {
  const canvases = [...host.querySelectorAll('canvas')];
  return { g: canvases.find((c) => I.gls.has(c)), l: canvases.at(-1) };
};
const state = () => {
  const row = I.census(host);
  return { row, route: last(row)?.route ?? null, reason: last(row)?.reason ?? null };
};
const canvasSize = () => ({ width: host.clientWidth, height: host.clientHeight });
const faultCount = (f: string): number => I.faultHits.get(f) ?? 0;
const hist = () => I.history.slice();
async function until(pred: () => boolean, ms = 1900): Promise<boolean> {
  const stop = performance.now() + ms;
  do {
    if (pred()) return true;
    await I.tick(1);
  } while (performance.now() < stop);
  return pred();
}
const drawn = (): boolean => {
  const { l } = contexts();
  return l !== undefined && (l.dataset['drawnGeneration'] !== undefined || failures.length > 0);
};
const outcome = () => ({
  ...state(),
  failures: [...failures],
  calls: hist(),
  position: pos(host),
  cssSize: canvasSize(),
  dpr: devicePixelRatio,
});
const rectEqual = (a: readonly number[], b: readonly number[]): boolean =>
  a.length === b.length && a.every((v, j) => v === b[j]);
export function routeErrors(row: Census, width: number, height: number, dpr: number): string[] {
  const [g, l] = row;
  if (
    !g ||
    !l ||
    row.length !== 2 ||
    g.type !== 'webgl2' ||
    l.type !== '2d' ||
    l.route !== 'gl' ||
    l.reason !== null ||
    g.style.visibility !== 'visible' ||
    l.style.visibility !== 'visible'
  )
    return [
      'route: expected visible G (WebGL2) before L (2D, gl without reason); read ' +
        JSON.stringify(
          row.map(({ type, route, reason, visibility }) => ({ type, route, reason, visibility })),
        ),
    ];
  const fault: string[] = [];
  if (
    !rectEqual(g.rect, l.rect) ||
    g.rect[2] !== width ||
    g.rect[3] !== height ||
    g.width !== Math.round(width * dpr) ||
    l.width !== g.width ||
    g.height !== Math.round(height * dpr) ||
    l.height !== g.height
  )
    fault.push('layers: CSS boxes/backings differ from host × DPR');
  if (
    g.style.position !== 'absolute' ||
    g.style.inset !== '0px' ||
    g.style.display !== 'block' ||
    g.style.pointerEvents !== 'none' ||
    g.style.zIndex !== 'auto' ||
    l.style.position !== 'relative' ||
    l.style.touchAction !== 'none' ||
    l.style.zIndex !== 'auto'
  )
    fault.push('layers: placement, tree stacking or input surface');
  if (!g.glAttrsOK || l.alpha2d !== true || l.desynchronized2d === true || l.requested !== null)
    fault.push('layers: native context attributes');
  return fault;
}
const framePicture = (v: View, frame = expectedFrame(v, canvasSize())) =>
  picture(v.scene, v.nodes, v.lines, frame, v.subject);
const pixels = (g: HTMLCanvasElement | undefined) =>
  g === undefined ? undefined : I.nextImage.get(g);
const colour = (token: string): Colour => {
  const c = palette()[token];
  if (!c) throw new Error('missing oracle token: ' + token);
  return c;
};
const sample = (c: HTMLCanvasElement | undefined, p: Point): Colour | null => {
  const im = pixels(c)?.image;
  return im
    ? rgbaAt(im, Math.floor(p[0] * devicePixelRatio), Math.floor(p[1] * devicePixelRatio))
    : null;
};
const hasColour = (c: HTMLCanvasElement | undefined, p: Point, token: string): boolean => {
  const px = sample(c, p);
  return px !== null && near(px, colour(token));
};
function addHost(width: number, height: number, position: string): void {
  host = document.createElement('div');
  host.style.width = String(width) + 'px';
  host.style.height = String(height) + 'px';
  if (position)
    host.style.setProperty('position', 'static', position === 'important' ? 'important' : '');
  root.append(host);
  I.host(host);
}
const frameInfo = (row: Census) => row.map((c) => [c.view, c.drawn]);
const oldBoth = (calls: ReturnType<typeof hist>, first: number): boolean =>
  calls.every((m) => m.seen.drawn === null || Number(m.seen.drawn) === first);
function mountFixture(
  which: Fixture,
  geometry: 'auto' | '2d',
  fault: Fault,
  zero = false,
  position = '',
): void {
  I.setFault(fault);
  addHost(zero ? 0 : CANVAS.width, CANVAS.height, position);
  view = fixture(which);
  const options = { geometry, onFailure: (e: Error) => failures.push(e.message) };
  adapter = mountNetworkCanvas(host, (id) => selections.push(id), options);
  adapter.show(view);
}
function moved(dx: number, dy: number): Frame {
  const f = expectedFrame(view, canvasSize());
  return { ...f, pan: { x: f.pan.x + dx, y: f.pan.y + dy } };
}
async function nextFrame(): Promise<void> {
  await I.tick(3);
}
const reasonOK = (expected: string): boolean =>
  state().route === '2d' && state().reason === expected;
const show = () => adapter?.show(view);
const lostEvents = () => (gNode === undefined ? undefined : I.notices.get(gNode));
function acquire(): WEBGL_lose_context {
  const { g } = contexts();
  if (!g) throw new Error('product route: no geometry canvas');
  gNode = g;
  extension = I.gls.get(g)?.getExtension('WEBGL_lose_context') ?? null;
  if (!extension) throw new Error('prerequisite: WEBGL_lose_context unavailable');
  return extension;
}
async function lose(): Promise<boolean> {
  const before = lostEvents()?.lost.length ?? 0;
  (extension ?? acquire()).loseContext();
  return until(() => (lostEvents()?.lost.length ?? 0) > before, 1200);
}
async function restore(): Promise<boolean> {
  if (!extension) return false;
  const before = lostEvents()?.restored.length ?? 0;
  extension.restoreContext();
  return until(() => (lostEvents()?.restored.length ?? 0) > before, 4500);
}
function imFor(type: 'g' | 'l') {
  return pixels(contexts()[type]);
}
function canvasShift(dx: number, dy: number): boolean {
  const p = pointOf(view, 'a', moved(dx, dy));
  return hasColour(state().route === 'gl' ? contexts().g : contexts().l, p, '--concept-other');
}
function frameGLHits(): boolean {
  return !I.history.some((m) => m.type === 'gl' && m.name === 'enable' && m.n === 0x0be2);
}
function reset() {
  adapter?.destroy();
  adapter = undefined;
  root.replaceChildren();
  host = root;
  I.host(root);
  I.setFault('');
  I.erase(null);
  I.pause(false);
  document.documentElement.dataset['theme'] = 'light';
  selections.length = 0;
  failures.length = 0;
  I.history.length = 0;
}

function requireImageFrame(g: ReturnType<typeof imFor>, l: ReturnType<typeof imFor>): string[] {
  if (!g || !l || g.frame === 0 || g.frame !== l.frame)
    return ['snapshot: G and L not captured in one callback'];
  return [];
}
function allPixels(shape: Geometry): string[] {
  const g = imFor('g');
  const l = imFor('l');
  const misses = requireImageFrame(g, l);
  if (g) misses.push(...gradePixels(g.image, shape.shapes, devicePixelRatio, palette()));
  if (l) misses.push(...gradeLabels(l.image, shape.labels, devicePixelRatio, colour(TEXT)));
  return misses;
}
const closeTo = (
  c: HTMLCanvasElement | undefined,
  [x, y]: Point,
  token: string,
  r: number,
): boolean => {
  for (const dx of [-r, 0, r])
    for (const dy of [-r, 0, r]) if (hasColour(c, [x + dx, y + dy], token)) return true;
  return false;
};

const API = {
  moveCase,
  async page(fail: boolean) {
    I.setFault(fail ? 'double' : '');
    const { NETWORK_ASSET_URL, NETWORK_LAYOUT_URL } = await import('../../src/network/urls.ts');
    const { mountLaneApp } = await import('../app-lane.ts');
    mountLaneApp(root);
    root.querySelector<HTMLElement>('[data-action="explore-graph"]')?.click();
    const ok = await until(
      () =>
        document.querySelector('[data-network][data-view="pain"][data-pain="acute-pain"]') !== null,
      8000,
    );
    const pageHost = root.querySelector<HTMLElement>('[data-network-canvas]');
    if (!ok || !pageHost)
      return {
        route: ['route: acute pain view unavailable'],
        picture: ['picture: acute pain view unavailable'],
        failure: ['failure: acute pain view unavailable'],
      };
    host = pageHost;
    if (fail) {
      const notice = await until(() =>
        Boolean(
          root
            .querySelector('[data-network-notice]')
            ?.textContent?.includes('planted a 2D draw failure'),
        ),
      );
      const list = Boolean(root.querySelector('[data-network-panel] [data-group] li'));
      root.querySelector<HTMLElement>('[data-network-table] summary')?.click();
      const table = await until(() => root.querySelector('[data-network-table] tbody tr') !== null);
      const rows = I.census(host);
      const hidden = rows.length > 0 && rows.every((r) => r.style.visibility === 'hidden');
      return {
        route: [],
        picture: [],
        failure:
          notice &&
          list &&
          table &&
          hidden &&
          faultCount('throw-2d') >= 1 &&
          faultCount('no-webgl2') >= 1
            ? []
            : [
                'failure: ' +
                  JSON.stringify({
                    notice,
                    list,
                    table,
                    hidden,
                    throws: faultCount('throw-2d'),
                    denies: faultCount('no-webgl2'),
                  }),
              ],
      };
    }
    await font();
    await until(drawn);
    const size = canvasSize();
    const route = routeErrors(I.census(host), 343, 440, devicePixelRatio);
    if (route.length > 0) return { route, picture: ['picture: no valid G/L capture'], failure: [] };
    const [network, layout] = await Promise.all([
      fetch(NETWORK_ASSET_URL).then((r) => {
        if (!r.ok) throw new Error('oracle network asset ' + String(r.status));
        return r.json() as Promise<NetworkAsset>;
      }),
      fetch(NETWORK_LAYOUT_URL).then((r) => {
        if (!r.ok) throw new Error('oracle layout asset ' + String(r.status));
        return r.json() as Promise<LayoutAsset>;
      }),
    ]);
    const p = painView(network, layout);
    const shape = framePicture(p, expectedFrame(p, size));
    const g = imFor('g');
    const l = imFor('l');
    const issues = requireImageFrame(g, l);
    if (g)
      issues.push(
        ...gradePixels(
          g.image,
          shape.shapes,
          devicePixelRatio,
          palette(),
          ['dot', 'shaft', 'head'],
          true,
        ),
      );
    if (l)
      issues.push(
        ...gradeLabels(
          l.image,
          shape.labels.filter((label) => !label.id.endsWith('/block')),
          devicePixelRatio,
          colour(TEXT),
          true,
        ),
      );
    return { route, picture: issues, failure: [] };
  },
  async fixture(
    which: Fixture,
    geometry: 'auto' | '2d',
    fault: Fault,
    zero = false,
    position = '',
  ) {
    await font();
    mountFixture(which, geometry, fault, zero, position);
    if (zero) await nextFrame();
    else await until(drawn);
    return outcome();
  },
  async ready() {
    await until(drawn);
    await I.tick(1);
    return outcome();
  },
  startWithFontPending() {
    mountFixture('straight', 'auto', '');
    return outcome();
  },
  async blankBeforeFont() {
    await nextFrame();
    return outcome();
  },
  headless() {
    const gl = document.createElement('canvas').getContext('webgl2', { antialias: false });
    if (!gl) return { renderer: null, samples: null, code: null };
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debug ? (gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) as unknown) : null;
    const rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, 16, 16);
    const code = gl.getError();
    const samples = gl.getRenderbufferParameter(
      gl.RENDERBUFFER,
      gl.RENDERBUFFER_SAMPLES,
    ) as unknown;
    gl.deleteRenderbuffer(rb);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { renderer, samples, code };
  },
  layers() {
    const out = outcome();
    const issues = routeErrors(out.row, CANVAS.width, CANVAS.height, devicePixelRatio);
    if (out.position !== 'relative/important')
      issues.push('layers: host inline position not relative/important');
    return issues;
  },
  async forced() {
    await API.fixture('straight', '2d', '');
    const { row } = state();
    return (
      row.length === 1 &&
      row[0]?.type === '2d' &&
      reasonOK('forced') &&
      !hist().some((m) => m.name === 'getContext' && m.type === 'gl')
    );
  },
  async zero() {
    const a = await API.fixture('straight', 'auto', '', true);
    const deferred =
      a.row.length === 2 &&
      a.row.every((c) => c.drawn === null && c.reason === null) &&
      !a.calls.some((m) => m.name !== 'getContext') &&
      a.calls.length === 0;
    await API.resize(CANVAS.width, CANVAS.height);
    return deferred && state().route === 'gl';
  },
  async resize(width: number, height: number, fault: Fault = '') {
    const start = I.history.length;
    I.setFault(fault);
    host.style.width = String(width) + 'px';
    host.style.height = String(height) + 'px';
    await until(
      () =>
        I.history.length > start &&
        last(state().row)?.width === Math.round(width * devicePixelRatio),
    );
    await I.tick(1);
    return outcome();
  },
  allPixels() {
    const route = routeErrors(state().row, CANVAS.width, CANVAS.height, devicePixelRatio).filter(
      (e) => e.startsWith('route:'),
    );
    if (route.length > 0) return route;
    return allPixels(framePicture(view));
  },
  async plant(type: 'line' | 'dot') {
    const f = expectedFrame(view, canvasSize());
    const [x, y] = pointOf(view, type === 'line' ? 'a' : 'solo', f);
    const [end] = pointOf(view, 'b', f);
    const d = devicePixelRatio;
    const width = type === 'line' ? end - x - 10 : 14;
    const left = type === 'line' ? x + 5 : x - 7;
    I.erase({
      x: Math.floor(left * d),
      y: Math.floor((y - 7) * d),
      w: Math.ceil(width * d),
      h: Math.ceil(14 * d),
      colour: colour(BG),
    });
    show();
    await nextFrame();
    I.erase(null);
    return { faults: API.allPixels(), applied: faultCount('erase') > 0 };
  },
  fan(dx = 0, dy = 0) {
    const f = moved(dx, dy);
    const { g } = contexts();
    const misses: string[] = [];
    for (const { id, mid, head } of framePicture(view, f).fans) {
      if (!closeTo(g, mid, EDGE, 0.35)) misses.push(id + ': midpoint absent');
      if (!hasColour(g, head, EDGE)) misses.push(id + ': directional head absent');
    }
    return misses;
  },
  /** Y1–Y4 on the GL route: the frame against the styled gold, for the lines commanded drawn and lit. */
  styled(lit: readonly string[] = [], lines: readonly string[] = view.lines) {
    const frame = expectedFrame(view, canvasSize());
    const shape = picture(view.scene, view.nodes, lines, frame, view.subject, new Set(lit));
    const g = imFor('g');
    const l = imFor('l');
    const misses = [
      ...(state().route === 'gl' ? [] : ['route: ' + String(state().route)]),
      ...requireImageFrame(g, l),
    ];
    const required = ['background', 'shaft', 'head', 'dot'] as const;
    if (g)
      misses.push(...gradePixels(g.image, shape.shapes, devicePixelRatio, palette(), required));
    if (l) misses.push(...gradeLabels(l.image, shape.labels, devicePixelRatio, colour(TEXT)));
    return misses;
  },
  /** Commands one style method; its refusal's message, '' where it took the value. */
  async style(method: 'highlight' | 'kinds', value: readonly string[] | null) {
    const target = adapter as Partial<Record<typeof method, (value: unknown) => void>> | undefined;
    if (typeof target?.[method] !== 'function') return 'the adapter has no ' + method;
    try {
      target[method](value);
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
    await nextFrame();
    return '';
  },
  /** Keeps G's last frame, or reads how many bytes the present one differs from it by. */
  held(keep: boolean) {
    const data = imFor('g')?.image.data;
    if (!data) return -1;
    if (keep) {
      heldFrame = Uint8Array.from(data);
      return 0;
    }
    const before = heldFrame;
    return before?.length === data.length ? before.filter((v, i) => v !== data[i]).length : -1;
  },
  blend: frameGLHits,
  async snapshot() {
    const baseline = last(state().row);
    if (baseline?.route !== 'gl' || baseline.drawn === null)
      return ['snapshot: baseline lacks a GL drawn generation'];
    const before = Number(baseline.drawn);
    const start = I.history.length;
    view = fixture('straight', 12);
    show();
    const beforeDraw = frameInfo(state().row);
    await nextFrame();
    const after = state().row;
    const changes = hist().slice(start);
    const frames = requireImageFrame(imFor('g'), imFor('l'));
    const late = !oldBoth(changes, before) || beforeDraw.some((r) => r[1] !== String(before));
    if (
      late ||
      after.length !== 2 ||
      after.some((r) => r.drawn !== String(before + 1) || r.view !== r.drawn)
    )
      frames.push('snapshot: generations committed early, separately or not together');
    if (
      changes.some((c) => c.frame === 0) ||
      !changes.some((m) => m.type === '2d' && m.name === 'clearRect') ||
      changes.some((m) => m.type === '2d' && ['fillRect', 'arc', 'fill', 'stroke'].includes(m.name))
    )
      frames.push('snapshot: allocation/draw outside callback or L not label-only');
    frames.push(...allPixels(framePicture(view)).map((f) => 'snapshot: second view ' + f));
    const previous = last(state().row)?.drawn;
    const failed = I.history.length;
    I.setFault('frame');
    show();
    await nextFrame();
    const rows = hist().slice(failed);
    const probe = rows.find(
      (m) =>
        m.type === 'gl' &&
        [
          'clear',
          'clearBufferfv',
          'drawArrays',
          'drawElements',
          'drawArraysInstanced',
          'drawElementsInstanced',
          'blitFramebuffer',
        ].includes(m.name),
    );
    const fallback = rows.find((m) => m.type === '2d' && m.name === 'fillRect');
    if (!(
      faultCount('frame') > 0 &&
      reasonOK('frame') &&
      probe &&
      fallback &&
      probe.frame !== 0 &&
      probe.frame === fallback.frame &&
      fallback.seen.drawn === previous &&
      last(state().row)?.drawn === String(Number(previous) + 1)
    ))
      frames.push('snapshot: later GL throw did not commit 2D in the same callback');
    return frames;
  },
  async theme() {
    const before = state().route;
    const old = colour(BG);
    const p = pointOf(view, 'a', expectedFrame(view, canvasSize()));
    const oldDot = colour('--concept-other');
    document.documentElement.dataset['theme'] = 'dark';
    const tokenChanges = !near(old, colour(BG)) && !near(oldDot, colour('--concept-other'));
    await nextFrame();
    const c = before === 'gl' ? contexts().g : contexts().l;
    const flips =
      state().route === before && hasColour(c, [2, 2], BG) && hasColour(c, p, '--concept-other');
    document.documentElement.style.setProperty(EDGE, 'initial', 'important');
    document.documentElement.dataset['theme'] = 'light';
    await nextFrame();
    const afterBad = sample(c, [2, 2]);
    let rejected = false;
    try {
      show();
    } catch (err) {
      rejected = String(err).includes(EDGE);
    }
    document.documentElement.style.removeProperty(EDGE);
    return tokenChanges && flips && afterBad !== null && !near(afterBad, old) && rejected;
  },
  shift(dx: number, dy: number) {
    I.capturePixels(true);
    return canvasShift(dx, dy);
  },
  geometryRoute() {
    return state().route;
  },
  dpr() {
    return { dpr: devicePixelRatio, row: state().row, calls: hist() };
  },
  ground() {
    return I.resourceCounts(host);
  },
  raw() {
    return outcome();
  },
  async destroy() {
    const before = state().row.length;
    adapter?.destroy();
    adapter = undefined;
    await nextFrame();
    return {
      before,
      position: pos(host),
      nodes: host.childNodes.length,
      resources: I.resourceCounts(host),
    };
  },
  async totalFailure() {
    const first = state().route;
    const throwsBefore = faultCount('throw-2d');
    I.setFault('throw-2d');
    show();
    await nextFrame();
    let rejection = '';
    try {
      show();
    } catch (err) {
      rejection = err instanceof Error ? err.message : String(err);
    }
    adapter?.zoomTo(0.5);
    await nextFrame();
    return {
      first,
      errors: [...failures],
      rejection,
      hidden: state().row.length > 0 && state().row.every((r) => r.style.visibility === 'hidden'),
      plant: faultCount('throw-2d') - throwsBefore,
      resource: I.resourceCounts(host),
    };
  },
  async showWhileWaiting() {
    const before = state().row;
    view = fixture('straight', 12);
    show();
    await nextFrame();
    const [g, l] = state().row;
    return Boolean(
      g &&
      l &&
      before[0]?.drawn === g.drawn &&
      g.view === l.view &&
      l.drawn === String(Number(before[1]?.drawn) + 1) &&
      l.route === '2d' &&
      l.reason === 'lost' &&
      g.style.visibility === 'hidden',
    );
  },
  async lose() {
    return lose();
  },
  async recovery() {
    return restore();
  },
  async tick() {
    await nextFrame();
    return outcome();
  },
  async latch() {
    await until(() => reasonOK('restore-timeout'), 3500);
    return {
      ...state(),
      lostPrevented: lostEvents()?.lost.every((e) => e.defaultPrevented) ?? false,
    };
  },
  secondDetection() {
    if (!gNode) return false;
    const e = new Event('webglcontextlost', { cancelable: true });
    gNode.dispatchEvent(e);
    return e.defaultPrevented;
  },
  times() {
    return {
      lod: lostEvents()?.times ?? [],
      now: performance.now(),
      restores: lostEvents()?.restored.length ?? 0,
    };
  },
  pause(on: boolean) {
    I.pause(on);
  },
  deferDeadline(on: boolean) {
    I.deferDeadline(on);
  },
  setFault(fault: Fault) {
    I.setFault(fault);
  },
  async sinceLoss(ms: number) {
    const time = lostEvents()?.times.at(-1);
    return time !== undefined && (await until(() => performance.now() - time >= ms, ms + 600));
  },
  reasons() {
    return {
      ...state(),
      lostPrevented: lostEvents()?.lost.every((e) => e.defaultPrevented) ?? false,
    };
  },
  faults() {
    return Object.fromEntries(I.faultHits);
  },
  selections() {
    return selections.slice();
  },
  reset,
};

declare global {
  interface Window {
    webglProbe: typeof API;
  }
}
window.webglProbe = API;
