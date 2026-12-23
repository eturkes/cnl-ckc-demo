import type { Browser, Page } from 'playwright';
import type { Drive } from './move.ts';
import { install } from './instrument.ts';
import { CANVAS } from './fixtures.ts';
import { controlFault } from './oracle.ts';

type API = Window['webglProbe'];
type BrowserCase = (page: Page) => Promise<void>;
type Recorder = (name: string, condition: boolean, cause: string) => void;
const VIEW = { width: 380, height: 470 };
export const shellArgs = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

export function call<K extends keyof API>(
  page: Page,
  op: K,
  ...args: Parameters<API[K]>
): Promise<Awaited<ReturnType<API[K]>>> {
  // The callback runs on the probe page; only its serializable inputs/outputs cross CDP.
  return page.evaluate(
    ({ op, args }) => Reflect.apply(window.webglProbe[op], window.webglProbe, args) as unknown,
    { op, args },
  ) as Promise<Awaited<ReturnType<API[K]>>>;
}
export async function withPage(
  browser: Browser,
  url: string,
  body: BrowserCase,
  error: (message: string) => void,
): Promise<void> {
  const page = await browser.newPage({
    viewport: VIEW,
    deviceScaleFactor: CANVAS.dpr,
    reducedMotion: 'reduce',
  });
  page.on('pageerror', (e) => error(e.message));
  try {
    // ToString keeps the init script independent of transformed module imports.
    await page.addInitScript('window.webglInstrument = (' + install.toString() + ')()');
    await page.goto(url, { waitUntil: 'load', timeout: 15_000 });
    await page.waitForFunction('window.webglProbe !== undefined', undefined, { timeout: 5000 });
    await body(page);
  } finally {
    await page.close();
  }
}

const find = (rows: readonly string[]): string => rows.join('; ');
const viewport = { ...VIEW, mobile: false };
const errorText = (message: string): string => message.split('\n', 1)[0] ?? message;

export async function controls(browser: Browser, url: string): Promise<string[]> {
  const failures: string[] = [];
  const run = (test: BrowserCase) =>
    withPage(browser, url, test, (m) => failures.push('page error: ' + m));
  await run(async (p) => {
    await call(p, 'fixture', 'straight', 'auto', '');
    const clean = await call(p, 'allPixels');
    if (clean.length > 0) {
      failures.push('clean: ' + find(clean));
      return;
    }
    for (const [plant, expected] of [
      ['line', ['shaft', 'head']],
      ['dot', ['dot']],
    ] as const) {
      const result = await call(p, 'plant', plant);
      const fault = controlFault(clean, result.faults, expected, result.applied);
      if (fault) failures.push(plant + ': ' + fault);
    }
    await call(p, 'reset');
    await call(p, 'fixture', 'straight', 'auto', 'missing-labels');
    const labels = controlFault(
      clean,
      await call(p, 'allPixels'),
      ['labels'],
      ((await call(p, 'faults'))['missing-labels'] ?? 0) > 0,
    );
    if (labels) failures.push('missing-labels: ' + labels);
  });
  await run(async (p) => {
    await call(p, 'fixture', 'straight', 'auto', '');
    const clean = (await call(p, 'layers')).filter((r) => r.startsWith('route:'));
    await call(p, 'reset');
    await call(p, 'fixture', 'straight', 'auto', 'silent-fallback');
    const actual = (await call(p, 'layers')).filter((r) => r.startsWith('route:'));
    const fault = controlFault(
      clean,
      actual,
      ['route'],
      ((await call(p, 'faults'))['silent-fallback'] ?? 0) > 0,
    );
    if (fault) failures.push('silent-fallback: ' + fault);
  });
  return failures;
}

export async function moveControls(browser: Browser, url: string) {
  const failures: string[] = [];
  for (const route of ['auto', '2d'] as const) {
    const clean = await movingPage(browser, url, 'clock', route);
    const reset = await movingPage(browser, url, 'clock', route, true);
    const fault = controlFault(clean.faults, reset.faults, ['centre'], reset.applied);
    if (fault) failures.push('restarted clock ' + route + ': ' + fault);
  }
  return failures;
}

const moveRows = [
  'clock',
  'places',
  'order',
  'labels',
  'end',
  'cuts',
  'interrupt',
  'persist',
  'record',
  'hit',
  'styles',
  'capacity',
] as const;
type MoveRow = (typeof moveRows)[number];
const rowName = (row: MoveRow, route: string) =>
  'L' + String(19 + moveRows.indexOf(row)) + ' ' + row + '-' + route;
async function movingPage(
  browser: Browser,
  url: string,
  row: MoveRow,
  route: 'auto' | '2d',
  plant = false,
) {
  const faults: string[] = [];
  let applied = false;
  await withPage(
    browser,
    url,
    async (p) => {
      await p.emulateMedia({ reducedMotion: 'no-preference' });
      // Keep the session alive until all DPR=2 captures have been read.
      const cdp = await p.context().newCDPSession(p);
      // 4096 CSS px at the other cases' DPR 3 fails W2's size check before the mesh.
      if (row === 'capacity')
        await cdp.send('Emulation.setDeviceMetricsOverride', { ...viewport, deviceScaleFactor: 1 });
      await p.exposeFunction('moveDrive', async (cmd: Drive) => {
        switch (cmd) {
          case 'reduce':
          case 'allow':
            await p.emulateMedia({ reducedMotion: cmd === 'reduce' ? 'reduce' : 'no-preference' });
            break;
          case 'down':
            await p.mouse.move(256, 80);
            await p.mouse.down();
            break;
          case 'up':
            await p.mouse.up();
            break;
          case 'drag':
            await p.mouse.move(270, 89);
            break;
          case 'tap':
            await p.mouse.click(256, 80);
            break;
          case 'dpr': {
            await cdp.send('Emulation.setDeviceMetricsOverride', {
              ...viewport,
              width: VIEW.width + 1,
              deviceScaleFactor: 2,
            });
            await p.waitForFunction('devicePixelRatio === 2', undefined, {
              polling: 25,
              timeout: 1500,
            });
            break;
          }
          default:
            throw new Error('unknown motion command');
        }
      });
      const result = await call(p, 'moveCase', row, route, plant);
      faults.push(...result.faults);
      applied = result.applied;
      await cdp.detach();
    },
    (m) => faults.push('page error: ' + errorText(m)),
  );
  return { faults, applied };
}
export async function moveCampaign(browser: Browser, url: string, check: Recorder) {
  for (const row of moveRows) {
    for (const route of ['auto', '2d'] as const) {
      if (row === 'capacity' && route === '2d') continue; // admission belongs to GL alone
      const r = await movingPage(browser, url, row, route);
      check(rowName(row, route), r.faults.length === 0, find(r.faults));
    }
  }
}

export async function campaign(browser: Browser, url: string, check: Recorder): Promise<void> {
  const run = (id: string, task: BrowserCase, uncaught = false) =>
    withPage(
      browser,
      url,
      async (p) => {
        await task(p);
        await call(p, 'tick');
      },
      (m) => check(id, false, (uncaught ? 'uncaught ' : 'page error ') + errorText(m)),
    );
  await run('L3 page-route', async (p) => {
    const r = await call(p, 'page', false);
    check('L3 page-route', r.route.length === 0, find(r.route));
    check('L4 page-picture', r.picture.length === 0, find(r.picture));
  });
  await run(
    'L5 page-double-failure',
    async (p) => {
      const r = await call(p, 'page', true);
      check(
        'L5 page-double-failure',
        r.failure.length === 0 && r.route.length === 0,
        find([...r.route, ...r.failure]),
      );
    },
    true,
  );

  let gl = false;
  await run('L6 layers', async (p) => {
    const baseline = await call(p, 'ground');
    const opened = await call(p, 'fixture', 'straight', 'auto', '', false, 'important');
    gl = opened.route === 'gl';
    const layers = await call(p, 'layers');
    check('L6 layers', layers.length === 0, find(layers));
    const pixels = await call(p, 'allPixels');
    check('L16 band-and-labels', pixels.length === 0, find(pixels));
    check(
      'L15 no-blend',
      gl && (await call(p, 'blend')),
      gl ? 'enable(BLEND) observed' : 'no GL draws to grade',
    );
    const dead = await call(p, 'destroy');
    check(
      'L6 host-position',
      dead.position === 'static/important',
      'restore important: ' + dead.position,
    );
    const after = dead.resources;
    check(
      'L12 destroy',
      dead.before === 2 &&
        dead.nodes === 0 &&
        after.canvasListeners === baseline.canvasListeners &&
        after.globalListeners === baseline.globalListeners &&
        after.observers === baseline.observers &&
        after.timers === baseline.timers &&
        after.frames === baseline.frames &&
        after.glObjects === baseline.glObjects &&
        after.releases === baseline.releases + 1 &&
        after.duplicateDeletes === 0 &&
        after.lostDeletes === 0,
      JSON.stringify(dead),
    );

    for (const [prior, expected] of [
      ['', '/'],
      ['normal', 'static/'],
    ] as const) {
      await call(p, 'reset');
      const r = await call(p, 'fixture', 'straight', 'auto', '', false, prior);
      const d = await call(p, 'destroy');
      check(
        'L6 host-position',
        r.position === 'relative/important' && d.position === expected,
        'prior ' + prior + ': ' + r.position + ' → ' + d.position,
      );
    }
    await call(p, 'reset');
    check(
      'L6 forced-2d',
      await call(p, 'forced'),
      'expected 2d/forced, exactly one 2D canvas and no GL request',
    );
  });

  await run('L7 allocation', async (p) => {
    for (const [fault, reason] of [
      ['no-webgl2', 'no-webgl2'],
      ['link', 'link'],
      ['samples-query', 'samples'],
      ['samples-read', 'samples'],
      ['size', 'size'],
      ['first-pass', 'target'],
    ] as const) {
      const r = await call(p, 'fixture', 'straight', 'auto', fault);
      const hit = ((await call(p, 'faults'))[fault] ?? 0) > 0;
      check(
        'L7 ' + fault,
        hit && r.route === '2d' && r.reason === reason && r.row.length === 1,
        JSON.stringify({ hit, route: r.route, reason: r.reason, canvases: r.row.length }),
      );
      await call(p, 'reset');
    }
    for (const fault of ['incomplete', 'oom'] as const) {
      const open = await call(p, 'fixture', 'straight', 'auto', '');
      const r = await call(p, 'resize', CANVAS.width + 16, CANVAS.height + 12, fault);
      const hit = ((await call(p, 'faults'))[fault] ?? 0) > 0;
      check(
        'L7 resize-' + fault,
        open.route === 'gl' &&
          hit &&
          r.route === '2d' &&
          r.reason === 'target' &&
          r.row.length === 1,
        JSON.stringify({ hit, route: r.route, reason: r.reason, canvases: r.row.length }),
      );
      await call(p, 'reset');
    }
    check(
      'L7 zero-size',
      await call(p, 'zero'),
      'zero size did not defer allocation/draw then admit GL',
    );
  });

  await run('L8 snapshot', async (p) => {
    await call(p, 'fixture', 'straight', 'auto', '');
    const faults = await call(p, 'snapshot');
    check('L8 snapshot', faults.length === 0, find(faults));
  });
  await run('L8 font-defer', async (p) => {
    let release!: () => void;
    const barrier = new Promise<void>((resolve) => {
      release = resolve;
    });
    let intercepted = 0;
    await p.route(/atkinson-hyperlegible-next-latin-wght-normal.woff2/i, async (route) => {
      intercepted++;
      await barrier;
      await route.continue();
    });
    try {
      await call(p, 'startWithFontPending');
      const before = await call(p, 'blankBeforeFont');
      check(
        'L8 font-defer',
        intercepted > 0 && before.calls.length === 0 && before.row.every((r) => r.drawn === null),
        'font not held or platform work before font load: ' +
          String(intercepted) +
          ' requests, ' +
          String(before.calls.length) +
          ' calls',
      );
    } finally {
      release();
    }
    const after = await call(p, 'ready');
    check(
      'L8 font-defer',
      after.route === 'gl' && after.row.every((r) => r.drawn !== null),
      'no new GL frame after font release',
    );
  });

  await run('L10 theme', async (p) => {
    for (const geometry of ['auto', '2d'] as const) {
      const open = await call(p, 'fixture', 'straight', geometry, '');
      check(
        'L10 theme-' + geometry,
        (geometry === 'auto' ? open.route === 'gl' : open.route === '2d') &&
          (await call(p, 'theme')),
        'theme did not repaint in place or partially committed a missing-token read',
      );
      await call(p, 'reset');
    }
  });
  await run('L13 total-failure', async (p) => {
    for (const geometry of ['auto', '2d'] as const) {
      const baseline = await call(p, 'ground');
      await call(p, 'fixture', 'straight', geometry, '');
      const r = await call(p, 'totalFailure');
      check(
        'L13 total-failure-' + geometry,
        (geometry === 'auto' ? r.first === 'gl' : r.first === '2d') &&
          r.errors.length === 1 &&
          r.plant >= 1 &&
          r.hidden &&
          r.rejection.startsWith('network drawing unavailable: ') &&
          r.rejection.includes('planted a 2D draw failure') &&
          r.resource.canvasListeners === baseline.canvasListeners &&
          r.resource.observers === baseline.observers &&
          r.resource.frames === baseline.frames &&
          r.resource.timers === baseline.timers,
        JSON.stringify(r),
      );
      await call(p, 'reset');
    }
  });

  if (!gl) {
    for (const label of [
      'L9 loss-lifecycle',
      'L10 dpr-only',
      'L11 loss-mid-drag',
      'L14 fan-two-cameras',
    ])
      check(label, false, 'requires an admitted GL frame; base default route did not admit');
    return;
  }
  await run('L14 fan-two-cameras', async (p) => {
    await call(p, 'fixture', 'fan', 'auto', '');
    const a = await call(p, 'fan');
    await p.mouse.move(250, 185);
    await p.mouse.down();
    await p.mouse.move(266, 202);
    await p.mouse.up();
    await call(p, 'tick');
    const b = await call(p, 'fan', 16, 17);
    check(
      'L14 fan-two-cameras',
      a.length === 0 && b.length === 0,
      find([...a.map((m) => 'initial/' + m), ...b.map((m) => 'panned/' + m)]),
    );
  });
  await run('L10 dpr-only', async (p) => {
    await call(p, 'fixture', 'straight', 'auto', '');
    await p.mouse.move(250, 188);
    await p.mouse.down();
    await p.mouse.move(262, 197);
    await call(p, 'tick');
    const a = await call(p, 'shift', 12, 9);
    const before = (await call(p, 'dpr')).calls.length;
    const cdp = await p.context().newCDPSession(p);
    try {
      const l = p.locator('html');
      await p.evaluate(() => {
        const root = document.documentElement;
        root.dataset['probeResolutionChanges'] = '0';
        matchMedia('(resolution: 3dppx)').addEventListener(
          'change',
          () => {
            root.dataset['probeResolutionChanges'] = '1';
          },
          { once: true },
        );
      });
      // Headless CDP updates devicePixelRatio but doesn't dispatch the resolution query's
      // change on a bare scale override. Nudge the viewport by one pixel, not the fixed host.
      // The same nudge alone must not produce an adapter frame.
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        ...viewport,
        width: VIEW.width + 1,
        deviceScaleFactor: 3,
      });
      await p.waitForFunction((w) => innerWidth === w, VIEW.width + 1, { timeout: 1200 });
      await call(p, 'tick');
      const nudge = await call(p, 'dpr');
      const resizeOnly = nudge.calls.length === before && nudge.dpr === 3;
      await cdp.send('Emulation.setDeviceMetricsOverride', { ...viewport, deviceScaleFactor: 2 });
      await p.waitForFunction(
        'devicePixelRatio === 2 && document.documentElement.dataset.probeResolutionChanges === "1"',
        undefined,
        { timeout: 1200 },
      );
      await call(p, 'tick');
      const after = await call(p, 'dpr');
      const b = await call(p, 'shift', 12, 9);
      await p.mouse.move(277, 213);
      await p.mouse.up();
      await call(p, 'tick');
      const c = await call(p, 'shift', 27, 25);
      const backings =
        after.row.length === 2 &&
        after.row.every((r) => r.width === CANVAS.width * 2 && r.height === CANVAS.height * 2);
      const fixedBox =
        nudge.row.length === 2 &&
        after.row.length === 2 &&
        after.row.every((r, i) => r.rect.every((v, j) => v === nudge.row[i]?.rect[j]));
      const writes = after.calls.slice(before).filter((r) => r.type === 'canvas');
      check(
        'L10 dpr-only',
        a &&
          b &&
          c &&
          resizeOnly &&
          fixedBox &&
          backings &&
          writes.length >= 4 &&
          writes.every((r) => r.frame !== 0) &&
          (await call(p, 'selections')).length === 0,
        JSON.stringify({
          a,
          b,
          c,
          backings,
          writes: writes.length,
          resizeOnly,
          fixedBox,
          dprSignal: await l.getAttribute('data-probe-resolution-changes'),
          dpr: after.dpr,
          dimensions: after.row.map((r) => [r.width, r.height, r.rect]),
        }),
      );
    } finally {
      await cdp.detach();
    }
  });
  await run('L11 loss-mid-drag', async (p) => {
    await call(p, 'fixture', 'straight', 'auto', '');
    await p.mouse.move(250, 188);
    await p.mouse.down();
    await p.mouse.move(262, 197);
    await call(p, 'tick');
    const a = await call(p, 'shift', 12, 9);
    const seen = await call(p, 'lose');
    await call(p, 'tick');
    const waiting = await call(p, 'reasons');
    const b = await call(p, 'shift', 12, 9);
    await p.mouse.move(279, 215);
    await p.mouse.up();
    await call(p, 'tick');
    const c = await call(p, 'shift', 29, 27);
    check(
      'L11 loss-mid-drag',
      seen &&
        a &&
        b &&
        c &&
        waiting.route === '2d' &&
        waiting.reason === 'lost' &&
        (await call(p, 'selections')).length === 0,
      JSON.stringify({ seen, a, b, c, route: waiting.route, reason: waiting.reason }),
    );
  });

  const start = async (p: Page): Promise<void> => {
    await call(p, 'fixture', 'straight', 'auto', '');
  };
  await run('L9 timely', async (p) => {
    await start(p);
    const opened = await call(p, 'reasons');
    const lost = await call(p, 'lose');
    await call(p, 'tick');
    const waiting = await call(p, 'reasons');
    const newGeneration = await call(p, 'showWhileWaiting');
    const restored = await call(p, 'recovery');
    await call(p, 'tick');
    const final = await call(p, 'reasons');
    const same =
      waiting.row[0]?.drawn === opened.row[0]?.drawn &&
      waiting.row[0]?.style.visibility === 'hidden';
    check(
      'L9 timely',
      lost &&
        waiting.lostPrevented &&
        waiting.route === '2d' &&
        waiting.reason === 'lost' &&
        same &&
        newGeneration &&
        restored &&
        final.route === 'gl' &&
        final.reason === null &&
        final.row.length === 2,
      JSON.stringify({ lost, waiting, restored, final }),
    );
  });
  await run('L9 never-and-duplicate', async (p) => {
    await start(p);
    const lost = await call(p, 'lose');
    const step = await call(p, 'sinceLoss', 900);
    const prevented = await call(p, 'secondDetection');
    await call(p, 'sinceLoss', 3250);
    const end = await call(p, 'reasons');
    check(
      'L9 never-and-duplicate',
      lost && step && prevented && end.reason === 'restore-timeout' && end.row.length === 1,
      JSON.stringify({ lost, prevented, reason: end.reason, count: end.row.length }),
    );
  });
  await run('L9 late-before-timer', async (p) => {
    await start(p);
    await call(p, 'deferDeadline', true);
    const lost = await call(p, 'lose');
    const age = await call(p, 'sinceLoss', 3025);
    const before = await call(p, 'reasons');
    const restored = await call(p, 'recovery');
    await call(p, 'tick');
    const after = await call(p, 'latch');
    check(
      'L9 late-before-timer',
      lost &&
        age &&
        before.reason === 'lost' &&
        restored &&
        after.reason === 'restore-timeout' &&
        after.row.length === 1,
      JSON.stringify({
        lost,
        age,
        before: before.reason,
        restored,
        after: after.reason,
        count: after.row.length,
      }),
    );
  });
  await run('L9 second-loss', async (p) => {
    await start(p);
    const first = await call(p, 'lose');
    await call(p, 'tick');
    await call(p, 'pause', true);
    const restore = await call(p, 'recovery');
    const second = await call(p, 'lose');
    await call(p, 'pause', false);
    await call(p, 'tick');
    const again = await call(p, 'reasons');
    const restore2 = await call(p, 'recovery');
    await call(p, 'tick');
    const end = await call(p, 'reasons');
    check(
      'L9 second-loss',
      first &&
        restore &&
        second &&
        again.reason === 'lost' &&
        restore2 &&
        end.route === 'gl' &&
        end.reason === null,
      JSON.stringify({ first, restore, second, again: again.reason, restore2, end: end.route }),
    );
  });
  await run('L9 restore-failed', async (p) => {
    await start(p);
    const lost = await call(p, 'lose');
    await call(p, 'tick');
    await call(p, 'setFault', 'incomplete');
    const restored = await call(p, 'recovery');
    await call(p, 'tick');
    const end = await call(p, 'reasons');
    check(
      'L9 restore-failed',
      lost &&
        restored &&
        end.reason === 'restore-failed' &&
        end.route === '2d' &&
        end.row.length === 1,
      JSON.stringify({ lost, restored, reason: end.reason, count: end.row.length }),
    );
  });
  for (const restore of [false, true]) {
    const name = 'L9 destroy-' + (restore ? 'restoring' : 'waiting');
    await run(name, async (p) => {
      const baseline = await call(p, 'ground');
      await start(p);
      const lost = await call(p, 'lose');
      await call(p, 'tick');
      await call(p, 'pause', true);
      const restored = restore ? await call(p, 'recovery') : true;
      const d = await call(p, 'destroy');
      const before = (await call(p, 'raw')).calls.length;
      await call(p, 'pause', false);
      if (!restore && lost) await call(p, 'recovery');
      await call(p, 'tick');
      const after = (await call(p, 'raw')).calls.length;
      const r = d.resources;
      check(
        name,
        lost &&
          restored &&
          before === after &&
          d.nodes === 0 &&
          r.canvasListeners === baseline.canvasListeners &&
          r.globalListeners === baseline.globalListeners &&
          r.observers === baseline.observers &&
          r.timers === baseline.timers &&
          r.frames === baseline.frames &&
          r.lostDeletes === 0 &&
          r.duplicateDeletes === 0,
        JSON.stringify({ lost, restored, before, after, d }),
      );
    });
  }

  await run('L18 styles', async (p) => {
    await call(p, 'fixture', 'styles', 'auto', '');
    const still = await call(p, 'styled');
    check('L18 styles', still.length === 0, find(still));
    await call(p, 'held', true);
    const lit = ['dotted', 'fan-solid', 'dashed'];
    const set = await call(p, 'style', 'highlight', lit);
    const bright = await call(p, 'styled', lit);
    check('L18 highlight', set === '' && bright.length === 0, find([set, ...bright]));
    const refusal = await call(p, 'style', 'highlight', ['fan-dotted', 'no-such-line']);
    await call(p, 'tick');
    const kept = await call(p, 'styled', lit);
    check(
      'L18 highlight-refused',
      refusal.includes('no-such-line') && kept.length === 0,
      find([refusal, ...kept]),
    );
    const lost = await call(p, 'lose');
    await call(p, 'tick');
    const fallback = await call(p, 'reasons');
    const restored = await call(p, 'recovery');
    await call(p, 'tick');
    const back = await call(p, 'styled', lit);
    check(
      'L18 highlight-restored',
      lost && restored && fallback.route === '2d' && back.length === 0,
      find([JSON.stringify({ lost, restored, fallback: fallback.route }), ...back]),
    );
    const cleared = await call(p, 'style', 'highlight', null);
    const off = await call(p, 'held', false);
    check(
      'L18 highlight-cleared',
      cleared === '' && off === 0,
      cleared + ' ' + String(off) + ' bytes differ from the frame never lit',
    );
  });
  await run('L18 kinds', async (p) => {
    await call(p, 'fixture', 'kinds', 'auto', '');
    const all = await call(p, 'styled');
    check('L18 kinds-all', all.length === 0, find(all));
    const lit = await call(p, 'style', 'highlight', ['dotted', 'fan-dashed']);
    const on = await call(p, 'style', 'kinds', ['recommendation', 'supporting']);
    const some = await call(p, 'styled', ['dotted'], ['dotted', 'fan-solid', 'fan-dotted']);
    check('L18 kinds', lit === '' && on === '' && some.length === 0, find([lit, on, ...some]));
    const refusal = await call(p, 'style', 'kinds', ['supporting', 'no-such-kind']);
    const restored = await call(p, 'style', 'kinds', [
      'recommendation',
      'implementation',
      'supporting',
    ]);
    const again = await call(p, 'styled', ['dotted', 'fan-dashed']);
    check(
      'L18 kinds-restored',
      refusal.includes('no-such-kind') && restored === '' && again.length === 0,
      find([refusal, restored, ...again]),
    );
  });
}
