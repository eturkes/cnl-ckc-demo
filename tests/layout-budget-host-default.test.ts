import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { REFERENCE, awaitAdmission } from '../tools/layout-budget/host.mjs';

// c2r R2 + R4 through awaitAdmission's DEFAULT check, the one the C2 batch and B1–B4 call (consultant-23 R2): the host's
// own reads are served from memory — the reference bytes, two /proc/stat snapshots 5 s apart, a two-CPU /sys — and the
// clock is faked, so nothing touches the real host or store.

const files = new Map<string, () => string>();
vi.mock('node:fs', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:fs')>();
  const missing = (path: unknown) =>
    Object.assign(new Error(`ENOENT: ${String(path)}`), { code: 'ENOENT' });
  const readFileSync = (path: unknown, encoding?: unknown) => {
    const serve = files.get(String(path));
    if (serve === undefined) throw missing(path);
    return encoding === undefined ? Buffer.from(serve()) : serve();
  };
  const readdirSync = (path: unknown) =>
    String(path) === '/sys/devices/system/cpu' ? ['cpu0', 'cpu1'] : [];
  return { ...real, default: { ...real, readFileSync, readdirSync }, readFileSync, readdirSync };
});

describe('c2r R4 awaitAdmission default check', () => {
  it('runs the real admission: a typed refusal naming the reference by its bytes', async () => {
    const bytes = '{"median": 300';
    let reads = 0;
    files.set(REFERENCE, () => bytes);
    files.set('/proc/stat', () =>
      reads++ === 0 ? 'cpu  100 0 100 800 0 0 0 0 0 0\n' : 'cpu  110 0 110 1780 0 0 0 0 0 0\n',
    );
    files.set('/sys/devices/system/cpu/intel_pstate/no_turbo', () => '0\n');
    vi.useFakeTimers();
    try {
      const pending = awaitAdmission(Date.now() - 1, () => undefined);
      await vi.advanceTimersByTimeAsync(5000);
      const a = await pending;
      expect(a).toMatchObject({
        admitted: false,
        failed: 'reference',
        reason: 'host reference malformed: json (run --calibrate)',
        referenceId: createHash('sha256').update(bytes).digest('hex'),
        idle: 0.98,
      });
      expect(reads).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
