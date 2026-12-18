// `tools/layout-budget/display.mjs` + the own-screen probe's switches (`.agent/contracts/scr.md`): the screen a window sits
// on, read without the page's emulation, its fault against the run's named display, the viewer count, and the switches'
// refusals through the real harness, each before any build or launch.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, describe, expect, it } from 'vitest';

import {
  displayFault,
  parseScreens,
  viewerCount,
  windowScreen,
} from '../tools/layout-budget/display.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const TMP = mkdtempSync(join(tmpdir(), 'display-test-'));
afterAll(() => {
  rmSync(TMP, { recursive: true, force: true });
});

// The menu-bar screen first (AppKit's order): a built-in panel at its default scaled size, a virtual display above it.
const panel = {
  id: 1,
  name: 'Built-in Retina Display',
  builtin: true,
  x: 0,
  y: 0,
  width: 1470,
  height: 956,
  scale: 2,
  fps: 60,
};
const virtual = {
  id: 13,
  name: '',
  builtin: false,
  x: 0,
  y: 956,
  width: 1920,
  height: 1080,
  scale: 1,
  fps: 60,
};

describe('display reads', () => {
  it("S1 parses AppKit's screen list, a string rate included, and refuses a non-list or a field that is no number", () => {
    expect(
      parseScreens(
        '[{"id":13,"name":"","builtin":false,"x":0,"y":0,"width":1920,"height":1080,"scale":1,"fps":"60"}]',
      ),
    ).toEqual([{ ...virtual, y: 0 }]);
    expect(() => parseScreens('{}')).toThrow(/no list/u);
    expect(() =>
      parseScreens(
        '[{"id":1,"name":"","builtin":true,"x":0,"y":0,"width":"wide","height":1,"scale":1,"fps":60}]',
      ),
    ).toThrow(/screen 0 has no number width/u);
  });

  it("S2 maps a window centre, Chrome y down from the menu-bar screen's top, onto AppKit's frames, y up from its bottom", () => {
    // Centre (200, 500) from the top of the 956-high panel = AppKit y 456: on the panel.
    expect(windowScreen([panel, virtual], { left: 0, top: 50, width: 400, height: 900 })?.id).toBe(
      1,
    );
    // Centre at Chrome y −500 = AppKit y 1456: on the display above.
    expect(
      windowScreen([panel, virtual], { left: 0, top: -950, width: 400, height: 900 })?.id,
    ).toBe(13);
    expect(
      windowScreen([panel, virtual], { left: 5000, top: 0, width: 10, height: 10 }),
    ).toBeNull();
    expect(windowScreen([], { left: 0, top: 0, width: 10, height: 10 })).toBeNull();
  });

  it('S3 refuses a window off its named display by name: the built-in panel at 60 Hz, or no panel online for virtual', () => {
    expect(displayFault('builtin', [panel, virtual], panel)).toBeNull();
    expect(displayFault('builtin', [panel, virtual], virtual)).toMatch(/not the built-in panel/u);
    expect(displayFault('virtual', [virtual], virtual)).toBeNull();
    expect(displayFault('virtual', [panel, virtual], virtual)).toMatch(/built-in panel is online/u);
    expect(displayFault('builtin', [{ ...panel, fps: 120 }], { ...panel, fps: 120 })).toMatch(
      /120 fps/u,
    );
    expect(displayFault('virtual', [virtual], null)).toMatch(/no online screen/u);
  });

  it('S4 counts incoming screen-sharing connections alone, never outgoing ones, listeners or other ports', () => {
    const text = [
      'Active Internet connections (including servers)',
      'Proto Recv-Q Send-Q  Local Address          Foreign Address        (state)',
      'tcp4       0      0  192.168.1.20.5900      192.168.1.9.51234      ESTABLISHED',
      'tcp6       0      0  fe80::1%lo0.5900       fe80::1%lo0.60000      ESTABLISHED',
      'tcp4       0      0  192.168.1.20.51000     10.0.0.4.5900          ESTABLISHED',
      'tcp4       0      0  *.5900                 *.*                    LISTEN',
      'tcp4       0      0  192.168.1.20.59000     10.0.0.4.443           ESTABLISHED',
    ].join('\n');
    expect(viewerCount(text)).toBe(2);
    expect(viewerCount('')).toBe(0);
  });
});

describe('the probe switches', () => {
  const harness = (...args: string[]) =>
    spawnSync(
      process.execPath,
      [join(ROOT, 'tools/layout-budget.mjs'), ...args, '--out', join(TMP, 'out')],
      {
        cwd: ROOT,
        encoding: 'utf8',
        timeout: 60_000,
      },
    );

  it(
    'S5 a switch outside B2, a rate under 1, an unknown scene, scenario or display, and a minimal focus view each refuse by name before any work',
    { timeout: 120_000 },
    () => {
      for (const [args, message] of [
        [['--cpu-rate', '0.5', '--budget', 'B2'], /--cpu-rate 0\.5 is no rate/u],
        [['--scene', 'tiny', '--budget', 'B2'], /--scene tiny is not full or minimal/u],
        [['--scenario', 'spin', '--budget', 'B2'], /unknown scenario spin/u],
        [['--display', 'tv', '--budget', 'B2'], /--display tv is not builtin or virtual/u],
        [['--cpu-rate', '1', '--budget', 'B3'], /run B2 alone/u],
        [['--scene', 'minimal', '--budget', 'B2', '--c2', 'webgl'], /run B2 alone/u],
        [['--scene', 'minimal', '--budget', 'B2'], /no focus view/u],
      ] as const) {
        const r = harness(...args);
        expect(r.status, `${args.join(' ')}: ${r.stderr}`).toBe(3);
        expect(r.stderr).toMatch(message);
      }
      if (process.platform !== 'darwin') {
        const r = harness('--display', 'builtin', '--budget', 'B2', '--scenario', 'pan');
        expect(r.status).toBe(3);
        expect(r.stderr).toMatch(/--display reads macOS screens alone/u);
      }
    },
  );
});
