import { describe, expect, it } from 'vitest';
import {
  descendantsOf,
  gpuChange,
  gpuProblems,
  gpuRecord,
  idleBetween,
  livesIn,
  parseLowPowerMode,
  parsePowerSource,
  parseProcessTable,
  parseThermal,
  profileOf,
} from '../tools/layout-budget/profile.mjs';

// c2m (.agent/contracts/c2m.md) M1–M4, M6, M8, M9 on macOS fixtures: the host form, the readers of pmset, thermalState,
// ps and os.cpus(), and E2 per host — every unread source null or NaN, never a value.

describe('c2m M1 the host form', () => {
  it('reads Linux on any arch and macOS on Apple silicon alone', () => {
    expect(profileOf('linux', 'x64')).toBe('linux');
    expect(profileOf('linux', 'arm64')).toBe('linux');
    expect(profileOf('darwin', 'arm64')).toBe('darwin');
    expect(() => profileOf('darwin', 'x64')).toThrow('unsupported host darwin/x64');
    expect(() => profileOf('win32', 'x64')).toThrow('unsupported host win32/x64');
  });
});

const BATT_AC =
  "Now drawing from 'AC Power'\n -InternalBattery-0 (id=27525219)\t100%; charged; 0:00 remaining present: true\n";
const BATT_BATTERY =
  "Now drawing from 'Battery Power'\n -InternalBattery-0 (id=27525219)\t87%; discharging; 5:12 remaining present: true\n";
const PMSET = (lpm: string) =>
  `System-wide power settings:\nCurrently in use:\n standby              1\n Sleep On Power Button 1\n hibernatefile        /var/vm/sleepimage\n powernap             1\n sleep                1 (sleep prevented by caffeinate)\n displaysleep         10\n${lpm} womp                 1\n`;

describe('c2m M6 pmset, strictly', () => {
  it('reads the power source from exactly one line', () => {
    expect(parsePowerSource(BATT_AC)).toBe(true);
    expect(parsePowerSource(BATT_BATTERY)).toBe(false);
    expect(parsePowerSource("Now drawing from 'UPS Power'\n")).toBeNull();
    expect(parsePowerSource(BATT_AC + BATT_BATTERY)).toBeNull();
    expect(parsePowerSource('')).toBeNull();
    expect(parsePowerSource(" Now drawing from 'AC Power'\n")).toBeNull();
  });
  it('reads lowpowermode 0 or 1 from exactly one line', () => {
    expect(parseLowPowerMode(PMSET(' lowpowermode         0\n'))).toBe('0');
    expect(parseLowPowerMode(PMSET(' lowpowermode         1\n'))).toBe('1');
    expect(parseLowPowerMode(PMSET(''))).toBeNull();
    expect(parseLowPowerMode(PMSET(' lowpowermode         2\n'))).toBeNull();
    expect(parseLowPowerMode(PMSET(' lowpowermode 0\n lowpowermode 0\n'))).toBeNull();
    expect(parseLowPowerMode(PMSET(' lowpowermode         0 (forced)\n'))).toBeNull();
  });
});

describe('c2m M8 thermalState, strictly', () => {
  it('reads 0–3 alone', () => {
    expect(parseThermal('0\n')).toBe(0);
    expect(parseThermal(' 2 ')).toBe(2);
    expect(parseThermal('3')).toBe(3);
    for (const bad of ['4', '-1', '', '1.0', 'nominal', '0\n1'])
      expect(parseThermal(bad), bad).toBeNull();
  });
});

const PS = [
  '    1     0 Ss   Wed Dec 17 06:00:01 2026',
  '  501     1 S    Wed Dec 17 06:00:05 2026',
  ' 4242   501 S+   Wed Dec 17 15:20:00 2026',
  ' 4243  4242 Z    Wed Dec 17 15:20:01 2026',
  ' 4250  4242 S    Thu Dec  4 09:01:02 2026',
  ' 4260  4250 Ss   Wed Dec 17 15:20:03 2026',
  ' 4300   501 R+   Wed Dec 17 15:21:00 2026',
  '',
].join('\n');

describe('c2m M9 the process table', () => {
  it('parses pid, parent, start (spaces folded) and zombie state, leaving the ps child out', () => {
    const t = parseProcessTable(PS, 4300);
    expect(t).not.toBeNull();
    const table = t as NonNullable<typeof t>;
    expect([...table.keys()]).toEqual([1, 501, 4242, 4243, 4250, 4260]);
    expect(table.get(4250)).toEqual({
      ppid: 4242,
      start: 'Thu Dec 4 09:01:02 2026',
      zombie: false,
    });
    expect(table.get(4243)?.zombie).toBe(true);
  });
  it('reads unread on a malformed line, a repeated pid or no row', () => {
    expect(parseProcessTable(`${PS}garbage\n`)).toBeNull();
    expect(parseProcessTable(`${PS} 4242   501 S    Wed Dec 17 15:20:00 2026\n`)).toBeNull();
    expect(parseProcessTable('')).toBeNull();
    expect(parseProcessTable(' 4300   501 R+   Wed Dec 17 15:21:00 2026\n', 4300)).toBeNull();
    expect(parseProcessTable('  501     1 S    2026-12-17T06:00:05\n')).toBeNull();
  });
  it('finds descendants breadth first and follows a captured process by pid + start alone', () => {
    const table = parseProcessTable(PS) as NonNullable<ReturnType<typeof parseProcessTable>>;
    expect(descendantsOf(table, 4242).map((p) => p.pid)).toEqual([4243, 4250, 4260]);
    expect(descendantsOf(table, 9999)).toEqual([]);
    const helper = { pid: 4260, start: 'Wed Dec 17 15:20:03 2026' };
    expect(livesIn(table, helper)).toBe(true);
    // Reparented to launchd after the browser closed: still the same process.
    const reparented = parseProcessTable(PS.replace(' 4260  4250 Ss', ' 4260     1 Ss'));
    expect(livesIn(reparented as NonNullable<typeof reparented>, helper)).toBe(true);
    // A zombie, a reused pid (another start) and an absent pid are gone.
    expect(livesIn(table, { pid: 4243, start: 'Wed Dec 17 15:20:01 2026' })).toBe(false);
    expect(livesIn(table, { pid: 4260, start: 'Wed Dec 17 15:20:04 2026' })).toBe(false);
    expect(livesIn(table, { pid: 7777, start: 'Wed Dec 17 15:20:03 2026' })).toBe(false);
  });
});

const cpu = (user: number, sys: number, idle: number, irq = 0, nice = 0) => ({
  model: 'Apple M3',
  speed: 2400,
  times: { user, nice, sys, idle, irq },
});

describe('c2m M4 the idle share over os.cpus()', () => {
  const a = [cpu(100, 50, 1000), cpu(200, 100, 2000)];
  it('reads idle over all ticks of every CPU, irq busy', () => {
    expect(idleBetween(a, [cpu(110, 55, 1090), cpu(205, 105, 2090)])).toBeCloseTo(180 / 205, 12);
    expect(idleBetween(a, [cpu(100, 50, 1090, 10), cpu(200, 100, 2090)])).toBeCloseTo(
      180 / 190,
      12,
    );
  });
  it('admits exactly 90 % as 0.9', () => {
    expect(idleBetween([cpu(0, 0, 0)], [cpu(10, 0, 90)])).toBe(0.9);
  });
  it('reads NaN on a changed roster, a reset or invalid counter, or no time passed', () => {
    expect(idleBetween(a, [cpu(110, 55, 1090)])).toBeNaN();
    expect(idleBetween([], [])).toBeNaN();
    expect(idleBetween(a, [cpu(90, 55, 1090), cpu(205, 105, 2090)])).toBeNaN();
    expect(idleBetween(a, a)).toBeNaN();
    expect(idleBetween(a, [cpu(Number.NaN, 55, 1090), cpu(205, 105, 2090)])).toBeNaN();
    expect(idleBetween([cpu(-1, 0, 0)], [cpu(0, 0, 10)])).toBeNaN();
    expect(
      idleBetween(a, [
        { model: 'x', speed: 0, times: { user: 110, sys: 55, idle: 1090 } } as never,
        cpu(205, 105, 2090),
      ]),
    ).toBeNaN();
  });
});

/** The pinned Chromium's SystemInfo on the M3 (c2m Gap). */
const MAC = {
  devices: [{ vendorId: 0x106b, deviceId: 0, driverVendor: '', driverVersion: '' }],
  featureStatus: { gpu_compositing: 'enabled', rasterization: 'enabled', '2d_canvas': 'enabled' },
  auxAttributes: {
    glRenderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Version 26.6.2 (Build 25G83))',
    glImplementationParts: '(gl=egl-angle,angle=metal)',
    displayType: 'ANGLE_METAL',
    skiaBackendType: 'GraphiteDawnMetal',
  },
};
const INTEL = {
  devices: [{ vendorId: 0x8086, deviceId: 0x191b, driverVendor: 'Mesa', driverVersion: '25.1' }],
  featureStatus: { gpu_compositing: 'enabled', rasterization: 'enabled', '2d_canvas': 'enabled' },
  auxAttributes: {
    glRenderer: 'ANGLE (Intel, Mesa Intel(R) HD Graphics 530 (SKL GT2), OpenGL ES 3.2)',
    glImplementationParts: '(gl=egl-angle,angle=opengles)',
    displayType: 'ANGLE_OPENGLES_EGL',
    skiaBackendType: 'GaneshGL',
  },
};
const SWIFT = {
  devices: [{ vendorId: 0x1ae0, deviceId: 0xc0de }],
  featureStatus: { gpu_compositing: 'enabled', rasterization: 'enabled', '2d_canvas': 'enabled' },
  auxAttributes: {
    glRenderer: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)',
    glImplementationParts: '(gl=egl-angle,angle=swiftshader)',
  },
};
const withAux = (gpu: typeof MAC, aux: Record<string, string>) => ({
  ...gpu,
  auxAttributes: { ...gpu.auxAttributes, ...aux },
});

describe('c2m M3 E2 per host', () => {
  it('admits each host its own hardware path alone', () => {
    expect(gpuProblems(MAC, 'darwin')).toEqual([]);
    expect(gpuProblems(INTEL, 'linux')).toEqual([]);
    expect(gpuProblems(INTEL, 'darwin')).toEqual([
      'vendor 32902',
      `renderer ${INTEL.auxAttributes.glRenderer}`,
      'GL implementation (gl=egl-angle,angle=opengles)',
    ]);
    expect(gpuProblems(MAC, 'linux')).toEqual([
      'vendor 4203',
      `renderer ${MAC.auxAttributes.glRenderer}`,
    ]);
  });
  it('refuses a software path whatever its flags read', () => {
    expect(gpuProblems(SWIFT, 'darwin')).toContain('software GL');
    expect(gpuProblems(SWIFT, 'linux')).toContain('software GL');
    expect(
      gpuProblems(
        withAux(MAC, { glImplementationParts: '(gl=egl-angle,angle=metal,software)' }),
        'darwin',
      ),
    ).toEqual(['software GL']);
  });
  it('reads angle=metal as a bounded token and Apple + Metal as words', () => {
    for (const parts of [
      '(gl=egl-angle,angle=metalx)',
      '(gl=egl-angle,xangle=metal)',
      '',
      '(gl=egl-angle)',
    ])
      expect(gpuProblems(withAux(MAC, { glImplementationParts: parts }), 'darwin'), parts).toEqual([
        `GL implementation ${parts}`,
      ]);
    expect(gpuProblems(withAux(MAC, { glImplementationParts: 'angle=metal' }), 'darwin')).toEqual(
      [],
    );
    expect(
      gpuProblems(withAux(MAC, { glRenderer: 'ANGLE (Applesauce, Metalwork)' }), 'darwin'),
    ).toEqual(['renderer ANGLE (Applesauce, Metalwork)']);
    expect(
      gpuProblems(withAux(MAC, { glRenderer: 'ANGLE (Apple, llvmpipe Metal)' }), 'darwin'),
    ).toEqual(['renderer ANGLE (Apple, llvmpipe Metal)']);
  });
  it('names each flag not enabled and a missing device', () => {
    const off = {
      ...MAC,
      featureStatus: { gpu_compositing: 'disabled_software', rasterization: 'enabled' },
    };
    expect(gpuProblems(off, 'darwin')).toEqual([
      'gpu_compositing disabled_software',
      '2d_canvas undefined',
    ]);
    expect(gpuProblems({ ...MAC, devices: [] }, 'darwin')).toEqual(['vendor undefined']);
    expect(gpuProblems({}, 'darwin')).toEqual([
      'gpu_compositing undefined',
      'rasterization undefined',
      '2d_canvas undefined',
      'vendor undefined',
      'renderer ',
      'GL implementation ',
    ]);
  });
});

describe('c2m M1 b the batch-end GPU identity', () => {
  it('reads no change on equal identities and names each changed one', () => {
    expect(gpuChange(gpuRecord(MAC), gpuRecord(MAC))).toBeNull();
    expect(
      gpuChange(
        gpuRecord(MAC),
        gpuRecord({ ...MAC, devices: [{ ...MAC.devices[0], driverVersion: 'x' }] }),
      ),
    ).toBeNull();
    expect(
      gpuChange(gpuRecord(MAC), gpuRecord(withAux(MAC, { skiaBackendType: 'GaneshMetal' }))),
    ).toBe('skia GraphiteDawnMetal → GaneshMetal');
    expect(gpuChange(gpuRecord(MAC), gpuRecord(INTEL))).toMatch(
      /^vendorId 4203 → 32902; deviceId 0 → 6427; glRenderer .*; glImplementation .*; skia .*; displayType ANGLE_METAL → ANGLE_OPENGLES_EGL$/u,
    );
  });
});

describe('c2m survivor cases (consultant-25 rulings P002–P009, P016, P024–P027)', () => {
  it('P002, P003, P005: reads a sole lowpowermode line wherever it starts and whatever pads it', () => {
    expect(parseLowPowerMode('notlowpowermode 0')).toBeNull();
    expect(parseLowPowerMode('lowpowermode 1')).toBe('1');
    expect(parseLowPowerMode(' lowpowermode 1 ')).toBe('1');
  });
  it('P006, P007, P009: reads a ps line with anything before or after its four columns as unread', () => {
    for (const line of [
      'noise 1 0 Ss Tue Nov 17 19:57:48 2026',
      '1 0 Ss Tue Nov 17 19:57:48 2026 extra',
      '1 0 Ss Tue Nov 17 19:57:48 2026x',
    ])
      expect(parseProcessTable(line), line).toBeNull();
  });
  it('P008: reads the four ps columns whatever whitespace separates them', () => {
    expect(parseProcessTable('1 0  Ss Tue Nov 17 19:57:48 2026')).toEqual(
      new Map([[1, { ppid: 0, start: 'Tue Nov 17 19:57:48 2026', zombie: false }]]),
    );
  });
  it('P016: reads a counter that is no number as unread, never coerced', () => {
    const zero = { user: 0, nice: 0, sys: 0, idle: 0, irq: 0 };
    expect(
      idleBetween(
        [{ times: { ...zero, user: '0' as unknown as number } }],
        [{ times: { ...zero, user: 10, idle: 90 } }],
      ),
    ).toBeNaN();
  });
  it("P024–P027: keeps the start read's feature status and driver in the GPU record", () => {
    expect(
      gpuRecord({
        featureStatus: {
          gpu_compositing: 'enabled',
          rasterization: 'enabled',
          '2d_canvas': 'enabled',
        },
        devices: [{ vendorId: 0x8086, deviceId: 1, driverVendor: 'Mesa', driverVersion: '25.1' }],
      }),
    ).toMatchObject({
      gpu_compositing: 'enabled',
      rasterization: 'enabled',
      canvas2d: 'enabled',
      driver: 'Mesa 25.1',
    });
  });
});
