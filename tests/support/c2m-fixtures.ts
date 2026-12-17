import type { CpuInfo } from 'node:os';

// Compact captures of macOS's LC_ALL=C, TZ=UTC reader formats.
export const batt =
  "Now drawing from 'AC Power'\n -InternalBattery-0 (id=1)\t78%; AC attached; not charging present: true";
export const settings =
  'System-wide power settings:\n SleepDisabled\t\t1\nCurrently in use:\n standby              1\n Sleep On Power Button 1\n hibernatefile        /var/vm/sleepimage\n powernap             1\n networkoversleep     0\n disksleep            10\n sleep                0 (sleep prevented by screensharingd, powerd, caffeinate, caffeinate)\n hibernatemode        3\n ttyskeepawake        1\n displaysleep         0 (display sleep prevented by caffeinate)\n tcpkeepalive         1\n lowpowermode         0\n womp                 1';
export const nominal = '0';

export const darwinClosure = {
  host: 'fixture',
  node: process.version,
  workload: 'f'.repeat(64),
  platform: 'darwin',
  ac: true,
  lowPowerMode: '0',
} as const;

export const darwinReading = (
  thermal: number | null = 0,
  ac: boolean | null = true,
  lowPowerMode: string | null = '0',
) => ({
  platform: 'darwin',
  load1: 1.25,
  mhz: null,
  governor: null,
  ac,
  lowPowerMode,
  noTurbo: null,
  thermal,
  throttle: [thermal],
  throttleCount: null,
  maxTempC: null,
});

export const macReference = (closure: object = darwinClosure) => {
  const sample = (start: number) => ({
    start,
    idle: [0.94, 0.96],
    median: 400,
    runs: [402, 398, 401, 399, 400],
    closure,
    throttle: [0] as (number | null)[] | undefined,
  });
  return {
    version: 1,
    median: 400,
    runs: [399, 401, 400, 402, 398],
    closure,
    at: '2026-01-01T00:00:00Z',
    protocol: {
      version: 1,
      options: { settle: 0, gap: 60000, spread: 1.02, tolerance: 0.05, idleMin: 0.9 },
      archived: null,
      stale: null,
      blocks: [sample(0), sample(60000), sample(120000)],
      candidate: sample(180000),
      heldOut: sample(240000),
      spread: 1,
      drift: 0,
      verdict: 'pass',
      reason: null,
      canRetry: false,
    },
  };
};
export const psRows =
  '    1     0 Ss   Tue Nov 17 19:57:48 2026\n  393     1 Ss   Tue Nov 17 19:59:26 2026\n  395     1 Ss   Tue Nov 17 19:59:26 2026\n  397     1 Ss   Tue Nov 17 19:59:26 2026\n  401     1 Ss   Tue Nov 17 19:59:26 2026';
export const MAC_START = 'Tue Nov 17 19:59:26 2026';

// The capture kept selected SystemInfo fields. Restore the CDP envelope and the
// Skia/display attributes named by c2m M3; the device ID is synthetic.
export const macGpu = {
  devices: [{ vendorId: 4203, deviceId: 7 }],
  featureStatus: { gpu_compositing: 'enabled', rasterization: 'enabled', '2d_canvas': 'enabled' },
  auxAttributes: {
    glRenderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Version 26.6.2 (Build 25G83))',
    glImplementationParts: '(gl=egl-angle,angle=metal)',
    skiaBackendType: 'GraphiteDawnMetal',
    displayType: 'ANGLE_METAL',
  },
};

export const cpu = (idle: number, user = 0, nice = 0, sys = 0, irq = 0): CpuInfo => ({
  model: 'test CPU',
  speed: 1200,
  times: { idle, user, nice, sys, irq },
});
