import fc from 'fast-check';
import { assert, describe, expect, it } from 'vitest';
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
import { batt, cpu, macGpu, MAC_START, nominal, psRows, settings } from './support/c2m-fixtures';
import { holds } from './support/property';

describe('T1 profile and power readers', () => {
  it('M1 keeps Linux and admits darwin arm64', () => {
    expect(profileOf('linux', 'x64')).toBe('linux');
    expect(profileOf('linux', 'arm64')).toBe('linux');
    expect(profileOf('darwin', 'arm64')).toBe('darwin');
  });
  it('M1 names every unsupported platform/architecture pair', () => {
    const badHost = fc
      .tuple(fc.stringMatching(/^[a-z][a-z0-9]{1,10}$/), fc.constantFrom('arm64', 'x64', 'ia32'))
      .filter(
        ([platform, arch]) => platform !== 'linux' && (platform !== 'darwin' || arch !== 'arm64'),
      );
    holds(
      fc.property(
        fc.oneof(badHost, fc.constant(['darwin', 'x64']), fc.constant(['win32', 'arm64'])),
        ([platform, arch]) => {
          expect(() => profileOf(platform, arch)).toThrow(`unsupported host ${platform}/${arch}`);
        },
      ),
    );
  });
  it.each([
    ['AC', batt, true],
    ['battery', batt.replace('AC Power', 'Battery Power'), false],
    ['two different source lines', batt + "\nNow drawing from 'Battery Power'", null],
    ['two identical source lines', batt + "\nNow drawing from 'AC Power'", null],
    ['no source line', batt.slice(batt.indexOf('\n')), null],
    ['unknown source', batt.replace('AC Power', 'UPS Power'), null],
    ['trailing data on the source line', batt.replace("'AC Power'", "'AC Power' unknown"), null],
  ] as const)('M6 power source: %s', (_name, text, expected) => {
    expect(parsePowerSource(text)).toBe(expected);
  });
  it.each([
    ['0', settings, '0'],
    ['1', settings.replace(/lowpowermode +0/u, 'lowpowermode   1'), '1'],
    ['two lines', settings + '\n lowpowermode 0', null],
    ['no line', settings.replace(/^.*lowpowermode.*$/mu, ''), null],
    ['outside domain', settings.replace(/lowpowermode +0/u, 'lowpowermode 2'), null],
    ['trailing data', settings.replace(/lowpowermode +0/u, 'lowpowermode 0 unknown'), null],
  ] as const)('M6 low power mode: %s', (_name, text, expected) => {
    expect(parseLowPowerMode(text)).toBe(expected);
  });
  it.each([
    [nominal, 0],
    [' 1\r\n', 1],
    ['2', 2],
    ['3', 3],
    ['4', null],
    ['-1', null],
    ['', null],
    ['01', null],
    ['1.0', null],
    ['1\n2', null],
  ] as const)('M8 strictly parses thermal text %j', (text, expected) =>
    expect(parseThermal(text)).toBe(expected),
  );
  it('M8 only a trimmed decimal digit 0–3 gives a thermal reading', () => {
    const readings = new Map([
      ['0', 0],
      ['1', 1],
      ['2', 2],
      ['3', 3],
    ]);
    holds(
      fc.property(fc.oneof(fc.string(), fc.integer({ min: -8, max: 8 }).map(String)), (text) => {
        expect(parseThermal(text)).toBe(readings.get(text.trim()) ?? null);
      }),
    );
  });
});

describe('T2 process table, descendants and liveness', () => {
  const child = `  901 393 S ${MAC_START}`;
  it('M9 the captured ps rows are readable, excluding the commanded ps child', () => {
    const table = parseProcessTable(psRows, 395);
    expect(table).toBeInstanceOf(Map);
    expect(table).toEqual(
      new Map<number, unknown>([
        [1, { ppid: 0, start: 'Tue Nov 17 19:57:48 2026', zombie: false }],
        ...[393, 397, 401].map((pid): [number, unknown] => [
          pid,
          { ppid: 1, start: MAC_START, zombie: false },
        ]),
      ]),
    );
  });
  it.each([
    '',
    '  \n',
    psRows + '\ninvalid',
    psRows + '\n903 1 S',
    psRows + '\n903 XX S ' + MAC_START,
  ])('M9 empty or malformed table %j is unread', (text) =>
    expect(parseProcessTable(text, 999)).toBeNull(),
  );
  it('M9 takes transitive descendants only and retains identity when reparented', () => {
    const poll = (line: string) => {
      const table = parseProcessTable(psRows + '\n' + line, 999);
      assert(table, 'ps fixture must be readable');
      return table;
    };
    const initial = poll(child);
    expect(descendantsOf(initial, 393)).toEqual([{ pid: 901, start: MAC_START }]);
    const identity = { pid: 901, start: MAC_START };
    expect(livesIn(poll(child.replace('393', '1')), identity)).toBe(true);
    expect(livesIn(poll(child.replace('19:59:26', '19:59:27')), identity)).toBe(false);
    expect(livesIn(poll(child.replace(' S ', ' Z+ ')), identity)).toBe(false);
    const afterExit = parseProcessTable(psRows, 999);
    assert(afterExit, 'remaining ps rows must be readable');
    expect(livesIn(afterExit, identity)).toBe(false);
    // MAIN ruling on tester-18 T2 (c2m.md): M9's unread table keeps a captured process alive for that poll.
    expect(livesIn(null, identity)).toBe(true);
  });
  it('M9 round-trips generated ps rows and agrees with a labelled-tree descendant oracle', () => {
    const shape = fc.array(
      fc.record({ underRoot: fc.boolean(), parent: fc.nat(), zombie: fc.boolean() }),
      { minLength: 1, maxLength: 24 },
    );
    holds(
      fc.property(shape, (entries) => {
        // Two labelled trees. Attach each row to a same-labelled earlier row or to its root.
        const records = entries.map(({ underRoot, parent, zombie }, i) => {
          const parents = [
            underRoot ? 25 : 26,
            ...entries
              .slice(0, i)
              .flatMap((row, j) => (row.underRoot === underRoot ? [100 + j] : [])),
          ];
          return {
            pid: 100 + i,
            ppid: parents[parent % parents.length] ?? 0,
            start: MAC_START,
            zombie,
            underRoot,
          };
        });
        const text = [
          `25 1 Ss ${MAC_START}`,
          `26 1 Ss ${MAC_START}`,
          ...records.map(
            ({ pid, ppid, start, zombie }) => `${pid} ${ppid} ${zombie ? 'Z+' : 'S'} ${start}`,
          ),
        ]
          .reverse()
          .join('\n');
        const table = parseProcessTable(text, 999);
        expect(table).toEqual(
          new Map<number, unknown>([
            ...[25, 26].map((pid): [number, unknown] => [
              pid,
              { ppid: 1, start: MAC_START, zombie: false },
            ]),
            ...records.map(({ pid, ppid, start, zombie }): [number, unknown] => [
              pid,
              { ppid, start, zombie },
            ]),
          ]),
        );
        assert(table, 'generated ps fixture must be readable');
        const liveDescendants = descendantsOf(table, 25).filter(
          (id: { pid: number; start: string }) => livesIn(table, id),
        );
        expect(new Set(liveDescendants)).toEqual(
          new Set(
            records
              .filter((r) => r.underRoot && !r.zombie)
              .map(({ pid, start }) => ({ pid, start })),
          ),
        );
      }),
    );
  });
});

describe('T3 macOS CPU share', () => {
  it('M4 reads exactly 90% over an unequal contribution from two CPUs', () => {
    expect(idleBetween([cpu(500, 200), cpu(33)], [cpu(580, 207, 1, 1, 1), cpu(43)])).toBe(0.9);
  });
  it.each([
    ['empty', [], []],
    ['changed roster', [cpu(20)], [cpu(21), cpu(30)]],
    ['counter reset despite net gain', [cpu(20, 4)], [cpu(100, 3)]],
    ['zero delta', [cpu(20)], [cpu(20)]],
    ['negative counter', [cpu(-1)], [cpu(20)]],
    ['non-finite counter', [cpu(10)], [cpu(20, 0, Infinity)]],
    ['non-finite base', [cpu(10, NaN)], [cpu(20)]],
  ] as const)('M4 %s is unread', (_name, a, b) => expect(idleBetween([...a], [...b])).toBeNaN());
  it('M4 equals the share of all generated counter deltas, not the mean of per-core ratios', () => {
    const deltas = fc.array(
      fc.tuple(fc.nat(1000), fc.nat(500), fc.nat(900), fc.nat(700), fc.nat(300)),
      { minLength: 1, maxLength: 16 },
    );
    holds(
      fc.property(deltas, fc.nat(10000), (cores, offset) => {
        const measured = idleBetween(
          cores.map(() => cpu(offset, offset, offset, offset, offset)),
          cores.map(([idle, user, nice, sys, irq]) =>
            cpu(idle + offset, user + offset, nice + offset, sys + offset, irq + offset),
          ),
        );
        const total = cores.flat().reduce((a, b) => a + b, 0);
        const idle = cores.reduce((a, [delta]) => a + delta, 0);
        if (total) expect(measured).toBeCloseTo(idle / total, 12);
        else expect(measured).toBeNaN();
      }),
    );
  });
});

describe('T4 launch GPU and GPU identity', () => {
  const gpu = (aux: Partial<typeof macGpu.auxAttributes> = {}) => ({
    ...macGpu,
    auxAttributes: { ...macGpu.auxAttributes, ...aux },
  });
  it('M3 accepts the captured Apple Metal path on darwin and not on Linux', () => {
    expect(gpuProblems(gpu(), 'darwin')).toEqual([]);
    expect(gpuProblems(gpu(), 'linux')).not.toEqual([]);
  });
  it.each(Object.keys(macGpu.featureStatus))(
    'M3 requires enabled %s even on Apple Metal',
    (flag) => {
      expect(
        gpuProblems(
          { ...gpu(), featureStatus: { ...macGpu.featureStatus, [flag]: 'disabled_software' } },
          'darwin',
        ),
      ).not.toHaveLength(0);
    },
  );
  it('M3 requires Apple PCI vendor even with all three flags', () => {
    expect(
      gpuProblems({ ...gpu(), devices: [{ vendorId: 0x8086, deviceId: 7 }] }, 'darwin'),
    ).not.toHaveLength(0);
  });
  it.each([
    'ANGLE (Intel, Metal)',
    'ANGLE (Apple, OpenGL)',
    'ANGLE (PineApple, Metal)',
    'ANGLE (Apple, HeavyMetal)',
    'ANGLE (Apple, Metal SwiftShader)',
    'ANGLE (Apple, Metal llvmpipe)',
  ])('M3 renderer %s is refused even with hardware flags', (glRenderer) => {
    expect(gpuProblems(gpu({ glRenderer }), 'darwin')).not.toHaveLength(0);
  });
  it.each([
    '(gl=egl-angle,angle=opengl)',
    '(gl=egl-angle,angle=metal2)',
    '(gl=egl-angle,myangle=metal)',
    '(angle=metal,software)',
    '(angle=metal,swiftshader)',
  ])('M3 implementation %s is refused even with hardware flags', (glImplementationParts) => {
    expect(gpuProblems(gpu({ glImplementationParts }), 'darwin')).not.toHaveLength(0);
  });
  it('M1 b compares all six identity fields, not feature order or object identity', () => {
    const initial = gpuRecord(gpu());
    expect(gpuChange(initial, gpuRecord(structuredClone(gpu())))).toBeNull();
    expect(
      gpuChange(
        initial,
        gpuRecord({ ...gpu(), featureStatus: { ...macGpu.featureStatus, unrelated: 'off' } }),
      ),
    ).toBeNull();
    const changes = [
      ['vendor', { ...gpu(), devices: [{ vendorId: 0x8086, deviceId: 7 }] }],
      ['device', { ...gpu(), devices: [{ vendorId: 0x106b, deviceId: 8 }] }],
      ['renderer', gpu({ glRenderer: 'Apple Metal alternate' })],
      ['implementation', gpu({ glImplementationParts: '(angle=metal)' })],
      ['skia', gpu({ skiaBackendType: 'GaneshGL' })],
      ['display', gpu({ displayType: 'ANGLE_OPENGL' })],
    ] as const;
    for (const [field, changed] of changes) {
      expect(gpuChange(initial, gpuRecord(changed as never)), field).not.toBeNull();
    }
  });
});
