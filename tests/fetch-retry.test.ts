import { describe, expect, it } from 'vitest';

import { fetchBytes } from '../tools/fetch-retry.mjs';

/** A scripted fetch: each step throws its error or answers its status; calls and waits recorded. */
const scripted = (steps: (Error | number)[]) => {
  const calls: string[] = [];
  const waits: number[] = [];
  const fetch = (url: string) => {
    calls.push(url);
    const step = steps[calls.length - 1] ?? 200;
    if (step instanceof Error) return Promise.reject(step);
    return Promise.resolve({
      ok: step >= 200 && step < 300,
      status: step,
      arrayBuffer: () => Promise.resolve(new TextEncoder().encode('archive').buffer),
    });
  };
  const sleep = (ms: number) => {
    waits.push(ms);
    return Promise.resolve();
  };
  return { calls, waits, options: { fetch, sleep } };
};

/** Undici's shape on a runner whose connect timed out (run 50425513350). */
const timeout = () =>
  new TypeError('fetch failed', {
    cause: Object.assign(new Error('Connect Timeout Error'), { code: 'UND_ERR_CONNECT_TIMEOUT' }),
  });

const URL = 'https://github.com/koalaman/shellcheck/releases/download/v0.11.0/x.tar.gz';

describe('fetchBytes', () => {
  it('F1 retries a connect timeout and returns the body', async () => {
    const s = scripted([timeout(), 200]);
    const body = await fetchBytes(URL, s.options);
    expect(body.toString()).toBe('archive');
    expect(s.calls).toHaveLength(2);
    expect(s.waits).toEqual([2000]);
  });

  it('F2 retries transient statuses, the wait doubling', async () => {
    const s = scripted([503, 429, 502, 200]);
    expect((await fetchBytes(URL, s.options)).toString()).toBe('archive');
    expect(s.waits).toEqual([2000, 4000, 8000]);
  });

  it('F3 refuses a non-transient status at once, by its status', async () => {
    const s = scripted([404, 200]);
    await expect(fetchBytes(URL, s.options)).rejects.toThrow(`${URL}: HTTP 404`);
    expect(s.calls).toHaveLength(1);
  });

  it('F4 gives up after its attempts, naming the count and the last cause', async () => {
    const s = scripted([timeout(), timeout(), timeout(), timeout(), 200]);
    await expect(fetchBytes(URL, s.options)).rejects.toThrow(
      `${URL}: 4 attempts failed, the last fetch failed: Connect Timeout Error`,
    );
    expect(s.calls).toHaveLength(4);
  });
});
