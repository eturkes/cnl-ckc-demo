import { mountNetworkCanvas } from '../../src/network/canvas.ts';
import {
  BG,
  EDGE,
  HIGHLIGHT,
  near,
  rgbaAt,
  type Colour,
  type Image,
  type Point,
} from './oracle.ts';
import { expectedFrame, font, palette, type View } from './fixtures.ts';
import { BOX, trip, crossings, linesView, crowded, WIDE } from './move-fixtures.ts';
import { centreFault, commonX, ease, opaque, phase, placesFault, strand } from './move-gold.ts';

type Route = 'gl' | '2d';
type Geometry = 'auto' | '2d';
type Motion = { generation: number; serial: number; p: number; finished: boolean; route: Route };
// The red tree lacks these methods; the lane must still load there and grade each row.
type Features = {
  motion(): Motion | null;
  kinds(values: readonly string[]): void;
  highlight(values: readonly string[] | null): void;
};
type Capture = { L: Image; G: Image | undefined; ink: Image; next: number };
export type Drive = 'reduce' | 'allow' | 'dpr' | 'down' | 'drag' | 'up' | 'tap';
declare global {
  interface Window {
    moveDrive: (command: Drive) => Promise<void>;
  }
}

// A product predicate failure travels back by name. A broken fixture or browser API
// still escapes to the runner (exit 3), never credit for a firing predicate.
class Miss extends Error {}
function need(ok: boolean, cause: string): asserts ok {
  if (!ok) throw new Miss(cause);
}
function equal(before: Capture, after: Capture, where: string) {
  for (const key of ['G', 'L'] as const) {
    const a = before[key],
      b = after[key];
    if (!a && !b) continue;
    if (!a || !b || a.width !== b.width || a.height !== b.height)
      throw new Miss(where + ' ' + key + ': dimensions changed');
    for (let i = 0; i < a.data.length; i++)
      if (a.data[i] !== b.data[i])
        throw new Miss(
          where +
            ' ' +
            key +
            ': first changed byte ' +
            String(i) +
            ': ' +
            String(a.data[i]) +
            ' vs ' +
            String(b.data[i]),
        );
  }
}
const condition = '--concept-condition';
const other = '--concept-other';
const care = '--concept-care';
const opioid = '--concept-opioid';
const color = (key: string): Colour => {
  const c = palette()[key];
  if (!c) throw new Error('missing oracle token ' + key);
  return c;
};
function pixel(f: Capture, [x, y]: Point, c: Colour, where: string, exact = false) {
  const actual = rgbaAt(f.ink, Math.floor(x * devicePixelRatio), Math.floor(y * devicePixelRatio));
  need(
    actual[3] === 255 && (exact ? c.every((v, i) => v === actual[i]) : near(actual, c)),
    where + ' at ' + [x, y].join(',') + ': ' + actual.join('/') + ' ≠ ' + c.join('/'),
  );
}
function centre(f: Capture, x: number, where: string) {
  const error = centreFault(f.ink, devicePixelRatio, [x, 80], color(condition));
  if (error) throw new Miss(error + ' (' + where + ')');
}
const I = window.webglInstrument;
const resize = (host: HTMLElement, width: number, height: number) => {
  host.style.width = String(width) + 'px';
  host.style.height = String(height) + 'px';
};

/** One page per case and route. The host is mounted only after the clock stops.
 * tick() uses native RAF solely to drain font/observer notifications. */
export async function moveCase(id: string, geometry: Geometry, restart = false) {
  await font();
  const host = document.createElement('div');
  document.body.append(host);
  I.host(host);
  resize(host, BOX.width, BOX.height);
  const initial = I.resourceCounts(host);
  const route: Route = geometry === 'auto' ? 'gl' : '2d';
  const picks: string[] = [];
  const failures: string[] = [];
  let adapter: (ReturnType<typeof mountNetworkCanvas> & Features) | undefined;
  let start = 1000;
  let applied = false;
  function now(dt: number) {
    I.clock(start + dt, id === 'capacity');
  }
  function api() {
    if (!adapter) throw new Error('no mount');
    return adapter;
  }
  function release() {
    adapter?.destroy();
    adapter = undefined;
  }
  function mount() {
    release();
    start += 1000;
    now(0);
    adapter = mountNetworkCanvas(host, (id) => picks.push(id), {
      ...(geometry === 'auto' ? {} : { geometry }),
      onFailure: (e) => failures.push(e.message),
    }) as typeof adapter & Features;
  }
  function surface() {
    const l = host.querySelector('canvas:last-of-type');
    if (!(l instanceof HTMLCanvasElement)) throw new Miss('no L');
    return l;
  }
  function show(v: View) {
    start += 1000;
    now(0);
    api().show(v);
  }
  function draw(
    dt: number,
    via = route,
    reason: string | null = via === 'gl' ? null : 'forced',
    delivered = dt,
  ): Capture {
    // The RAF timestamp is NOT performance.now() on entry to the callback.
    now(Math.max(0, dt) + 8);
    const turn = I.step(start + delivered);
    need(
      turn.count === 1,
      'T=' + String(dt) + ' ms: expected one frame request, got ' + String(turn.count),
    );
    const l = surface();
    const rows = I.census(host);
    const end = rows.at(-1);
    need(
      end?.route === via && end.reason === reason,
      'T=' +
        String(dt) +
        ' ms: expected ' +
        [via, reason].join('/') +
        ', got ' +
        [end?.route, end?.reason].join('/'),
    );
    need(
      end.drawn !== null && end.drawn === end.view && end.style.visibility === 'visible',
      'L did not submit this generation',
    );
    need(
      rows.length === (via === 'gl' || reason === 'lost' ? 2 : 1),
      'wrong canvas count ' + String(rows.length),
    );
    function read(c: HTMLCanvasElement | undefined): Image {
      const seen = c && I.nextImage.get(c);
      if (!seen || seen.frame !== turn.frame)
        throw new Miss('layer did not repaint in this callback');
      need(
        seen.image.width === host.clientWidth * devicePixelRatio &&
          seen.image.height === host.clientHeight * devicePixelRatio,
        'backing did not follow host × DPR',
      );
      return seen.image;
    }
    const L = read(l);
    const G =
      via === 'gl'
        ? read([...host.querySelectorAll('canvas')].find((c) => I.gls.has(c)))
        : undefined;
    return { G, L, ink: G ?? L, next: turn.pending };
  }
  async function first(v: View) {
    mount();
    show(v);
    await I.tick(2);
    const f = draw(0);
    need(f.next === 0, 'unexpected motion on first show');
    return f;
  }
  function still(f: Capture, where: string) {
    need(f.next === 0, where + ': adapter requested another frame');
  }
  function moving(f: Capture, dt: number, where: string) {
    centre(f, commonX(ease(dt)), where);
    need(f.next === 1, where + ': no single successor at ' + String(dt) + ' ms');
  }
  const t = trip();
  async function begin(dt = 75) {
    await first(t.first);
    show(t.next);
    const f = draw(dt);
    moving(f, dt, 'mid-move');
    return f;
  }
  async function context(restore?: WEBGL_lose_context) {
    const g = [...host.querySelectorAll('canvas')].find((c) => I.gls.has(c));
    if (!g) throw new Miss('no G to switch');
    const counts = I.notices.get(g);
    const ext = restore ?? I.gls.get(g)?.getExtension('WEBGL_lose_context');
    if (!ext || !counts) throw new Error('WEBGL_lose_context not available');
    const events = restore ? counts.restored : counts.lost;
    const n = events.length;
    if (restore) ext.restoreContext();
    else ext.loseContext();
    const stop = I.wall() + 4500;
    while (events.length === n && I.wall() < stop) await I.tick(1);
    need(events.length === n + 1, restore ? 'no restore event' : 'no loss event');
    return ext;
  }
  async function clock() {
    await first(t.first);
    show(t.next);
    for (const dt of [-50, 0, 75, 150, 299, 300]) {
      // Plant: at the late callback, supply the timestamp of the start again.
      const reset = restart && dt === 75;
      const f = draw(dt, route, route === 'gl' ? null : 'forced', reset ? 0 : dt);
      if (reset) applied = true;
      if (dt < 300) moving(f, dt, 'T=' + String(dt));
      else {
        centre(f, 256, 'T=300');
        still(f, 'T=300');
      }
    }
    show(t.first);
    const late = draw(375);
    centre(late, 64, 'first callback T=375');
    still(late, 'first callback T=375');
  }
  async function places() {
    await first(t.first);
    show(t.next);
    for (const dt of [75, 150]) {
      const e = ease(dt);
      const f = draw(dt);
      const miss = placesFault(
        f.ink,
        devicePixelRatio,
        e,
        color(BG),
        color(EDGE),
        color(condition),
      );
      if (miss) throw new Miss(miss);
      pixel(f, [300, 80], opaque(color(opioid), color(BG), e), 'leaving dot');
      pixel(f, [92, 80], opaque(color(BG), color(care), e), 'new dot');
      pixel(f, strand(e, true).mid, opaque(color(EDGE), color(BG), e), 'leaving fan frozen');
      pixel(f, [264.5, 169.4], opaque(color(EDGE), color(BG), e), 'leaving head frozen');
    }
  }
  async function order() {
    const { first: f, next } = crossings();
    await first(f);
    show(next);
    const frame = draw(75),
      e = ease(75);
    const out = (token: string) => opaque(color(token), color(BG), e);
    const enter = (token: string) => opaque(color(BG), color(token), e);
    pixel(frame, [75, 122], out(EDGE), 'leaving line', true);
    pixel(frame, [244, 122], out(other), 'leaving dot over leaving line', true);
    pixel(frame, [120, 122], enter(EDGE), 'new line over leaving dot', true);
    pixel(frame, [120, 174], color(EDGE), 'common line over new line', true);
    pixel(frame, [195, 174], enter(care), 'new dot over common line', true);
    pixel(frame, [198.5, 174], color(condition), 'common dot over new dot', true);
    pixel(frame, [120, 70], enter(EDGE), 'new line', true);
    pixel(frame, [117, 122], out(opioid), 'leaving dot', true);
    need(
      !I.history.some((m) => m.type === 'gl' && m.name === 'enable' && m.n === 0x0be2),
      'enable(BLEND) during move',
    );
  }
  async function labels() {
    const e = ease(75),
      x = commonX(e);
    function mark(label: string, x: number, y: number, alpha: number) {
      for (const op of ['strokeText', 'fillText']) {
        const rows = I.text.filter((r) => r.label === label && r.op === op);
        const r = rows[0];
        need(
          rows.length === 1 &&
            !!r &&
            Math.abs(r.alpha - alpha) < 1e-6 &&
            Math.abs(r.x - x) < 1e-3 &&
            Math.abs(r.y - y) < 1e-3,
          op +
            ' ' +
            label +
            ' expected x,y,alpha ' +
            [x, y, alpha].join(',') +
            ', got ' +
            JSON.stringify(rows),
        );
      }
    }
    await first(t.first);
    show(t.next);
    draw(75);
    mark('l', 300, 106, 1 - e);
    mark('l!', 300, 129, 1 - e);
    mark('a', x, 106, 1);
    mark('n', 92, 106, e);
    mark('n!', 92, 129, e);
    mark('b', 52 + 24 * e, 168 + 43 * e + 26, 1);
    const exits = I.text.map((r) => ['l', 'l!'].includes(r.label));
    need(exits.lastIndexOf(true) < exits.indexOf(false), 'leaving labels mixed into new labels');
    await first({ ...t.first, subject: 'a' });
    show({ ...t.next, subject: 'a' });
    draw(75);
    mark('a!', x, 129, 1);
    await first({ ...t.first, subject: 'a' });
    show(t.next);
    draw(75);
    mark('a!', x, 129, 1 - e);
    mark('n!', 92, 129, e);
    // From full: the concept is common but its label was below reveal.
    const { full, next } = trip();
    const scene = {
      ...full.scene,
      layout: {
        ...full.scene.layout,
        nodes: full.scene.layout.nodes.map((n) => (n.id === 'a' ? { ...n, reveal: 1 } : n)),
      },
    };
    const map = { ...full, scene };
    const pose = expectedFrame(map, BOX);
    if (pose.zoom >= 1) throw new Error('vacuous hidden-label case');
    await first(map);
    need(!I.text.some((r) => r.label === 'a'), 'label shown before reveal');
    show({ ...next, scene });
    draw(75);
    const [fx, fy] = [64 * pose.zoom + pose.pan.x, 80 * pose.zoom + pose.pan.y];
    mark('a', fx + (256 - fx) * e, fy + (80 - fy) * e + 26, e);
  }
  async function end() {
    await first(t.first);
    show(t.next);
    const mid = draw(75);
    need(mid.next === 1, 'no pending final frame after T=75');
    const finish = draw(300);
    still(finish, 'T=300');
    centre(finish, 256, 'end');
    await window.moveDrive('reduce');
    const fresh = await first(t.next);
    equal(fresh, finish, 'end vs fresh reduced-motion mount');
  }
  async function cuts() {
    const solo: View = { ...t.first, nodes: [['l', 0, 0]], lines: [] };
    const targets: [string, View, View][] = [
      ['full', t.first, t.full],
      ['reduce', t.first, t.next],
      ['new scene', t.first, { ...t.next, scene: { ...t.next.scene } }],
      ['disjoint', solo, t.next],
      ['undrawn', t.first, t.next],
      [
        'equal',
        t.first,
        {
          ...t.first,
          nodes: t.first.nodes.map(([id, x, y]) => [id, x, y]),
          lines: [...t.first.lines],
        },
      ],
    ];
    for (const [why, from, to] of targets) {
      const gold = await first(to);
      await first(from);
      if (why === 'reduce') await window.moveDrive('reduce');
      if (why === 'undrawn') show({ ...t.first, subject: 'a' });
      show(to);
      const cut = draw(75);
      still(cut, why);
      equal(gold, cut, why);
      if (why === 'reduce') await window.moveDrive('allow');
    }
    // Nothing moving ever would pass every negative. The same pair without
    // reduced motion, identity break or intervening show must actually move.
    await first(t.first);
    show(t.next);
    need(draw(75).next === 1, 'cuts vacuous: uncut twin requested no second frame');
  }
  async function interrupt() {
    const gold = await first(t.next);
    for (const why of ['down', 'wheel', 'zoomTo', 'resize'] as const) {
      await begin();
      if (why === 'down') await window.moveDrive('down');
      if (why === 'wheel')
        surface().dispatchEvent(
          new WheelEvent('wheel', {
            deltaY: 80,
            clientX: 40,
            clientY: 110,
            cancelable: true,
            bubbles: true,
          }),
        );
      if (why === 'zoomTo') api().zoomTo(0.4);
      if (why === 'resize') {
        resize(host, BOX.width + 20, BOX.height);
        await I.tick(2);
      }
      const after = draw(115);
      still(after, why);
      if (why === 'resize') {
        centre(after, 266, 'refit');
        equal(await first(t.next), after, 'resized end view');
        resize(host, BOX.width, BOX.height);
      } else equal(gold, after, why);
      if (why === 'down') {
        await window.moveDrive('drag');
        pixel(draw(140), [270, 89], color(condition), 'drag applied to end camera');
        await window.moveDrive('up');
      }
    }
    await begin();
    // Leave a gap after +75. Starting from the extrapolated place at +150 is wrong.
    now(150);
    api().show({ ...t.first, nodes: t.first.nodes.filter(([id]) => id !== 'l'), subject: null });
    start += 150;
    const at0 = draw(0);
    const lastX = commonX(ease(75));
    centre(at0, lastX, 'restart at last submission');
    pixel(at0, [300, 80], color(BG), 'old leaving parts dropped');
    centre(draw(75), lastX + (64 - lastX) * ease(75), 'restart continuation');
    show(t.full);
    const cut = draw(75);
    still(cut, 'full mid-move');
    equal(await first(t.full), cut, 'full mid-move');
    await begin();
    release();
    await I.tick(1);
    const dead = I.resourceCounts(host);
    for (const key of [
      'frames',
      'canvasListeners',
      'globalListeners',
      'timers',
      'observers',
    ] as const)
      need(
        dead[key] === initial[key],
        'destroy left ' + key + ': ' + String(initial[key]) + ' → ' + String(dead[key]),
      );
    need(host.childNodes.length === 0, 'destroy left canvases');
    await begin();
    I.setFault('throw-2d');
    const failed = I.step(start + 98);
    need(
      failed.count === 1 &&
        failed.pending === 0 &&
        failures.length === 1 &&
        failures[0]?.includes('planted a 2D draw failure') === true &&
        I.census(host).every((c) => c.style.visibility === 'hidden'),
      'W10 mid-move failure did not stop the clock and hide both layers',
    );
  }
  async function dark() {
    const light = color(BG);
    document.documentElement.dataset['theme'] = 'dark';
    await I.tick(1);
    if (near(color(BG), light)) throw new Error('theme did not change');
  }
  async function ratio() {
    await window.moveDrive('dpr');
    await I.tick(2);
    if (devicePixelRatio !== 2) throw new Error('CDP DPR change failed');
  }
  async function persist() {
    await begin(36);
    const paint = (f: Capture, dt: number, lit: boolean, why: string) => {
      moving(f, dt, why);
      pixel(f, [2, 2], color(BG), why + ' background');
      pixel(f, strand(ease(dt)).mid, color(lit ? HIGHLIGHT : EDGE), why + ' line');
      pixel(f, [300, 80], opaque(color(opioid), color(BG), ease(dt)), why + ' departure');
    };
    await dark();
    paint(draw(58), 58, false, 'theme');
    await ratio();
    paint(draw(78), 78, false, 'DPR');
    api().kinds(['implementation']);
    paint(draw(98), 98, false, 'kinds');
    api().highlight(['bc']);
    paint(draw(118), 118, true, 'highlight');
    if (geometry === 'auto') {
      const ext = await context();
      paint(draw(138, '2d', 'lost'), 138, true, 'loss');
      await context(ext);
      paint(draw(158), 158, true, 'restore');
      I.setFault('frame');
      paint(draw(178, '2d', 'frame'), 178, true, 'latch');
      I.setFault('');
      paint(draw(198, '2d', 'frame'), 198, true, 'after latch');
      still(draw(300, '2d', 'frame'), 'latched end');
    } else still(draw(300), 'forced end');
  }
  function recordAt(generation: number, serial: number, p: number, via = route) {
    const m = api().motion();
    const expected = { generation, serial, p, finished: p === 1, route: via };
    need(
      m !== null &&
        Object.isFrozen(m) &&
        Object.keys(m).length === 5 &&
        m.generation === generation &&
        m.serial === serial &&
        m.p === p &&
        m.finished === (p === 1) &&
        m.route === via,
      'expected frozen ' + JSON.stringify(expected) + ', got ' + JSON.stringify(m),
    );
  }
  async function record() {
    mount();
    need(typeof api().motion === 'function', 'no motion()');
    need(api().motion() === null, 'motion before show');
    show(t.first);
    await I.tick(2);
    need(api().motion() === null, 'motion before first frame');
    const g = Number(surface().dataset['viewGeneration']);
    draw(0);
    recordAt(g, 1, 1);
    show(t.next);
    recordAt(g, 1, 1);
    for (const [i, dt] of [-50, 0, 75, 150, 299, 300].entries()) {
      draw(dt);
      recordAt(g + 1, i + 1, phase(dt));
    }
    show(t.first);
    recordAt(g + 1, 6, 1);
    draw(50);
    recordAt(g + 2, 1, phase(50));
    if (geometry === 'auto') {
      await context();
      recordAt(g + 2, 1, phase(50));
      draw(105, '2d', 'lost');
      recordAt(g + 2, 2, phase(105), '2d');
    }
  }
  async function hit() {
    function endCamera() {
      const c = api().camera();
      need(
        c.zoom === 1 && c.minZoom === 1 && c.maxZoom === 1 && c.pan.x === 17 && c.pan.y === 11,
        'camera not at end: ' + JSON.stringify(c),
      );
    }
    await first(t.first);
    show(t.next);
    endCamera();
    const f = draw(75);
    endCamera();
    pixel(f, [256, 80], color(BG), 'tap destination must still be empty in the moving picture');
    await window.moveDrive('tap');
    need(picks.length === 1 && picks[0] === 'a', 'tap at end selected ' + JSON.stringify(picks));
    const done = draw(100);
    still(done, 'tap');
    centre(done, 256, 'tap');
    endCamera();
  }
  async function styles() {
    await window.moveDrive('reduce');
    const { full, next } = linesView();
    const plain = await first(full);
    const a = api();
    need(
      typeof a.highlight === 'function' && typeof a.kinds === 'function',
      'missing highlight or kinds',
    );
    const initialFull = expectedFrame(full, BOX);
    const at = (
      frame: Capture,
      where: string,
      bright: string[],
      visible: string[],
      pose = initialFull,
    ) => {
      const x = 65 * pose.zoom + pose.pan.x;
      for (const [id, y] of [
        ['solid', 72],
        ['dash', 137],
        ['dots', 202],
      ] as const) {
        const py = y * pose.zoom + pose.pan.y;
        const ink = color(bright.includes(id) ? HIGHLIGHT : EDGE);
        const c = visible.includes(id) ? ink : color(BG);
        pixel(frame, [x + 32, py], c, where + ' ' + id);
        pixel(frame, [x + 38, py], id === 'solid' ? c : color(BG), where + ' gap ' + id);
      }
      pixel(frame, [x, 72 * pose.zoom + pose.pan.y], color(condition), where + ' dot');
    };
    const all = ['recommendation', 'implementation', 'supporting'];
    const ids = ['solid', 'dash', 'dots'];
    at(plain, 'initial', [], ids);
    a.highlight(['solid', 'dash']);
    at(draw(15), 'lit', ['solid', 'dash'], ids);
    a.highlight(null);
    equal(plain, draw(30), 'clear');
    a.highlight(['solid', 'dash']);
    a.kinds(['recommendation']);
    at(draw(45), 'hidden already named', ['solid'], ['solid']);
    a.highlight(ids);
    at(draw(60), 'named while hidden', ['solid'], ['solid']);
    a.kinds(all);
    at(draw(75), 'restored', ids, ids);
    a.kinds(['recommendation', 'implementation']);
    const lit = ['solid', 'dash'];
    const before = draw(90);
    at(before, 'two kinds', lit, lit);
    const refused = (f: () => void, want: string, frame: Capture, dt: number) => {
      let reason = '';
      try {
        f();
      } catch (e) {
        reason = String(e);
      }
      need(reason.includes(want), 'missing refusal by name ' + want + ': ' + reason);
      if (I.resourceCounts(host).frames) equal(frame, draw(dt), 'refused ' + want);
    };
    refused(() => a.highlight(['dots', 'absent-id']), 'absent-id', before, 100);
    refused(() => a.kinds(['supporting', 'absent-kind']), 'absent-kind', before, 110);
    // Repaint even a refusal that requested no frame, exposing a partial state write.
    await dark();
    at(draw(130), 'dark', lit, lit);
    await ratio();
    at(draw(145), 'DPR', lit, lit);
    await window.moveDrive('down');
    await window.moveDrive('drag');
    await window.moveDrive('up');
    at(draw(160), 'pan', lit, lit, {
      ...initialFull,
      pan: { x: initialFull.pan.x + 14, y: initialFull.pan.y + 9 },
    });
    a.zoomTo(1, { x: 0, y: 0 });
    at(draw(175), 'zoom', lit, lit, {
      zoom: 1,
      pan: {
        x: (initialFull.pan.x + 14) / initialFull.zoom,
        y: (initialFull.pan.y + 9) / initialFull.zoom,
      },
    });
    show(full);
    at(draw(0), 'show full', [], lit);
    a.highlight(ids);
    at(draw(15), 'before focus', lit, lit);
    show(next);
    at(draw(0), 'focus shows every named line', [], ids, { zoom: 1, pan: { x: 0, y: 0 } });
    show({ ...next, lines: ['solid'] });
    a.highlight(['solid']);
    const only = draw(0);
    refused(() => a.highlight(['dash']), 'dash', only, 10);
    show(full);
    at(draw(0), 'back to full', [], lit);
    a.highlight(ids);
    at(draw(15), 'named again', lit, lit);
    if (geometry === 'auto') {
      const ext = await context();
      at(draw(30, '2d', 'lost'), 'lost', lit, lit);
      await context(ext);
      at(draw(45), 'restored', lit, lit);
      I.setFault('frame');
      a.zoomTo(1, { x: 0, y: 0 });
      const zoom = {
        zoom: 1,
        pan: { x: initialFull.pan.x / initialFull.zoom, y: initialFull.pan.y / initialFull.zoom },
      };
      at(draw(60, '2d', 'frame'), 'latch', lit, lit, zoom);
      I.setFault('');
      a.kinds(all);
      at(draw(75, '2d', 'frame'), 'unhidden after latch', ids, ids, zoom);
    }
  }
  async function capacity() {
    resize(host, WIDE.width, WIDE.height);
    for (const padOnly of [true, false]) {
      const view = crowded(padOnly);
      mount();
      show(view);
      await I.tick(2);
      const f = padOnly ? draw(0) : draw(0, '2d', 'capacity');
      pixel(f, [2048, 21], color(condition), 'subject after capacity decision');
      if (!padOnly) {
        pixel(f, [107, 9], color(EDGE), 'viewport dash after fallback');
        pixel(f, [112, 9], color(BG), 'viewport gap after fallback');
        resize(host, BOX.width, BOX.height);
        show(t.first);
        await I.tick(2);
        centre(draw(0, '2d', 'capacity'), 64, 'capacity latch on a small scene');
      }
    }
  }
  const rows: Record<string, () => Promise<void>> = {
    clock,
    places,
    order,
    labels,
    end,
    cuts,
    interrupt,
    persist,
    record,
    hit,
    styles,
    capacity,
  };
  try {
    const run = rows[id];
    if (!run) throw new Error('unknown move row ' + id);
    await run();
    return { faults: [] as string[], applied };
  } catch (err) {
    if (err instanceof Miss) return { faults: [err.message], applied };
    throw err;
  } finally {
    release();
    host.remove();
  }
}
