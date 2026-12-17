import { describe, expect, it } from 'vitest';
import { darwinHost } from '../tools/layout-budget/host.mjs';
import {
  attemptClass,
  attemptOf,
  recalibrate,
  referenceUsable,
  sessionEnd,
  sessionOpen,
} from '../tools/layout-budget/runner.mjs';

// c2m (.agent/contracts/c2m.md) M7 + M8 in the C2 runner: a macOS attempt's power endpoints and thermal brackets, the
// thermal deadline, the BASE premise of a recalibration and a macOS reference's thermal witnesses.

const tel = (o: Record<string, unknown> = {}) => ({
  platform: 'darwin',
  noTurbo: null,
  ac: true,
  lowPowerMode: '0',
  throttle: [0],
  ...o,
});
const adm = (o: Record<string, unknown> = {}) => ({
  admitted: true,
  failed: null,
  referenceId: 'r',
  telemetry: tel(),
  ...o,
});
const MAC = { count: 1, referenceId: 'r', platform: 'darwin' as const };
const att = (o: Record<string, unknown> = {}) =>
  ({ code: 'ok', units: [{}], before: adm(), after: adm(), modes: null, ...o }) as never;
const voidAfter = (t: Record<string, unknown> = {}) =>
  adm({ admitted: false, failed: 'idle', telemetry: tel(t) });

describe('c2m M7 power endpoints on macOS', () => {
  it('binds a nominal attempt on AC with no mode sampled', () => {
    expect(attemptClass(att(), MAC)).toEqual({ cls: 'bound', reason: null });
    expect(
      attemptClass(
        att({
          before: adm({ telemetry: tel({ ac: false, lowPowerMode: '1' }) }),
          after: adm({ telemetry: tel({ ac: false, lowPowerMode: '1' }) }),
        }),
        MAC,
      ),
    ).toEqual({ cls: 'bound', reason: null });
  });
  it('reads mode on a sampled mode vector, a Linux-shaped bracket or unread power', () => {
    for (const modes of [[], [null], ['0']])
      expect(attemptClass(att({ modes }), MAC)).toEqual({ cls: 'terminal', reason: 'mode' });
    expect(
      attemptClass(att({ before: adm({ telemetry: { noTurbo: null, throttle: [0] } }) }), MAC)
        .reason,
    ).toBe('mode');
    expect(
      attemptClass(
        att({
          before: adm({ telemetry: tel({ ac: null }) }),
          after: adm({ telemetry: tel({ ac: null }) }),
        }),
        MAC,
      ).reason,
    ).toBe('mode');
    expect(
      attemptClass(att({ after: adm({ telemetry: tel({ lowPowerMode: '1' }) }) }), MAC).reason,
    ).toBe('mode');
  });
  it('a power change the after-check refused reads closure, ahead of mode and of an idle void', () => {
    const after = adm({ admitted: false, failed: 'closure', telemetry: tel({ ac: false }) });
    expect(attemptClass(att({ code: 'host-after', after }), MAC)).toEqual({
      cls: 'terminal',
      reason: 'closure',
    });
  });
  it('a Linux slot reads a mode that is no array as mode, and keeps its turbo vector', () => {
    const linux = { count: 1, referenceId: 'r' };
    const lin = (noTurbo: string) => adm({ telemetry: { noTurbo, throttle: [3, 0] } });
    expect(attemptClass(att({ before: lin('1'), after: lin('1'), modes: null }), linux)).toEqual({
      cls: 'terminal',
      reason: 'mode',
    });
    expect(
      attemptClass(att({ before: lin('1'), after: lin('1'), modes: ['1', '1'] }), linux),
    ).toEqual({ cls: 'bound', reason: null });
    expect(
      attemptClass(att({ before: lin('1'), after: lin('1'), modes: ['1', '0'] }), linux).reason,
    ).toBe('mode');
  });
});

describe('c2m M8 thermal brackets on macOS', () => {
  it('a warm before-check that met its deadline reads before-thermal-deadline, restartable', () => {
    const warm = adm({ admitted: false, failed: 'thermal' });
    expect(attemptClass(att({ code: 'host-before', before: warm, after: null }), MAC)).toEqual({
      cls: 'terminal',
      reason: 'before-thermal-deadline',
    });
    expect(
      attemptClass(
        att({ code: 'host-before', before: adm({ admitted: false, failed: 'idle' }), after: null }),
        MAC,
      ).reason,
    ).toBe('before-idle-deadline');
    expect(sessionEnd('before-thermal-deadline', 1)).toBe('restart');
    expect(sessionEnd('before-thermal-deadline', 3)).toBe('final');
    expect(sessionEnd('thermal', 1)).toBe('final');
  });
  it('after a nominal start: warm reads throttle and unread reads unread, each ahead of an idle void', () => {
    expect(
      attemptClass(att({ code: 'host-after', after: voidAfter({ throttle: [1] }) }), MAC),
    ).toEqual({
      cls: 'terminal',
      reason: 'throttle',
    });
    expect(
      attemptClass(att({ code: 'host-after', after: voidAfter({ throttle: [null] }) }), MAC),
    ).toEqual({
      cls: 'terminal',
      reason: 'unread',
    });
    expect(attemptClass(att({ code: 'host-after', after: voidAfter() }), MAC)).toEqual({
      cls: 'host',
      reason: 'idle',
    });
    expect(
      attemptClass(att({ after: adm({ telemetry: tel({ throttle: [2] }) }) }), MAC).reason,
    ).toBe('throttle');
  });
});

describe('c2m the attempt a batch record projects', () => {
  it('keeps a macOS null, reads [] where no ticker ran, passes a Linux vector through', () => {
    const b = { code: 'ok', units: [], before: null, after: null };
    expect(attemptOf({ ...b, contention: { modes: null } }).modes).toBeNull();
    expect(attemptOf({ ...b, contention: null }).modes).toEqual([]);
    expect(attemptOf({ ...b, contention: { modes: ['1', null] } }).modes).toEqual(['1', null]);
    expect(attemptOf({ ...b, contention: null })).toEqual({ ...b, modes: [] });
  });
});

/** recalibrate over a fake macOS host: `thermal` answers each thermalState read in turn (BASE, then each block twice). */
const calibrateMac = async (o: { thermal?: string[]; batt?: string; medians?: number[] } = {}) => {
  let read = 0;
  let block = 0;
  const thermal = o.thermal ?? ['0'];
  const host = darwinHost({
    exec: (cmd: string, args: string[]) => {
      if (cmd === 'osascript')
        return { status: 0, stdout: thermal[Math.min(read++, thermal.length - 1)] ?? '', pid: 1 };
      if (cmd === 'pmset')
        return {
          status: 0,
          stdout:
            args[1] === 'batt'
              ? (o.batt ?? "Now drawing from 'AC Power'\n")
              : ' lowpowermode         0\n',
          pid: 1,
        };
      return { status: 1, stdout: '', pid: 1 };
    },
    host: () => 'mac',
  });
  const store = new Map<string, unknown>();
  const result = await recalibrate(
    {
      now: () => 0,
      wall: () => '2026-12-17T00:00:00.000Z',
      sleep: () => Promise.resolve(),
      idle: () => Promise.resolve(0.95),
      calibrate: () => {
        const m = o.medians?.[block++] ?? 224.5;
        return { median: m, runs: [m - 0.2, m - 0.1, m, m + 0.1, m + 0.2] };
      },
      throttle: () => host.telemetry().throttle,
      closure: () => host.closure(host.telemetry()),
      ...(host.premise === undefined ? {} : { premise: host.premise }),
      store: {
        exists: (k) => store.has(k),
        read: (k) => store.get(k),
        write: (k, v) => store.set(k, v),
        rename: (a, b) => {
          store.set(b, store.get(a));
          store.delete(a);
        },
      },
    },
    { settle: 0 },
  );
  return { result, reference: store.get('reference') };
};

describe('c2m M6 + M8 the macOS recalibration', () => {
  it('promotes a reference whose every block read nominal on AC', async () => {
    const { result, reference } = await calibrateMac();
    expect(result.pass).toBe(true);
    expect(referenceUsable(reference)).toBeNull();
  });
  it('refuses a warm BASE (the steady hot reference) without retry', async () => {
    const { result, reference } = await calibrateMac({ thermal: ['1'] });
    expect(result).toMatchObject({ pass: false, canRetry: false, reason: 'thermal' });
    expect(result.record.blocks).toEqual([]);
    expect(reference).toBeUndefined();
    expect((await calibrateMac({ thermal: ['3'] })).result.reason).toBe('thermal');
  });
  it('refuses unread power or thermal state at BASE without retry', async () => {
    expect((await calibrateMac({ batt: '' })).result).toMatchObject({
      pass: false,
      canRetry: false,
      reason: 'unread',
    });
    expect((await calibrateMac({ thermal: [''] })).result).toMatchObject({
      pass: false,
      canRetry: false,
      reason: 'unread',
    });
  });
  it('a block, the candidate or the held-out turning warm reads throttle', async () => {
    // Reads: BASE twice (throttle, closure), then each block twice.
    for (const at of [2, 8, 10])
      expect(
        (await calibrateMac({ thermal: [...Array.from({ length: at }, () => '0'), '1'] })).result
          .reason,
        String(at),
      ).toBe('throttle');
  });
  it('a macOS reference without its thermal or power witnesses is unusable', async () => {
    const { reference } = await calibrateMac();
    const ref = reference as {
      closure: Record<string, unknown>;
      protocol: Record<string, Record<string, unknown>>;
    };
    const warm = structuredClone(ref);
    (warm.protocol['candidate'] as Record<string, unknown>)['throttle'] = [1];
    expect(referenceUsable(warm)).toBe('inconsistent: thermal');
    const bare = structuredClone(ref);
    delete (bare.protocol['heldOut'] as Record<string, unknown>)['throttle'];
    expect(referenceUsable(bare)).toBe('inconsistent: thermal');
    const unread = structuredClone(ref);
    unread.closure['ac'] = null;
    (unread.protocol['candidate'] as Record<string, unknown>)['closure'] = unread.closure;
    expect(referenceUsable(unread)).toBe('inconsistent: power');
    // N005 (consultant-26): an unread low-power mode beside a readable source is unusable too.
    const unreadMode = structuredClone(ref);
    unreadMode.closure['lowPowerMode'] = null;
    (unreadMode.protocol['candidate'] as Record<string, unknown>)['closure'] = unreadMode.closure;
    expect(referenceUsable(unreadMode)).toBe('inconsistent: power');
  });
});

describe('c2m M1 a C2 session opens on its own platform alone', () => {
  it('refuses a macOS manifest after a Linux session 1, admission skipped included', () => {
    const sessions = [
      { k: 1, state: 'terminal', restart: true, reason: 'slot-void-cap', alive: false },
    ];
    const linux = { arms: ['gl2'], referenceId: null, referenceMode: null };
    expect(sessionOpen(sessions, { ...linux, platform: 'darwin' }, linux)).toEqual({
      refused: "the manifest differs from session 1's at platform",
    });
    expect(sessionOpen(sessions, linux, linux)).toEqual({ k: 2 });
  });
});
