// The offline worker's fetch rule (`tools/offline-sw.mjs`), run as the browser runs it: the generated script in a scope of
// its own over a store that can refuse. `pnpm browser:check` grades the worker in a real browser on the paths that work.

import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

import { serviceWorker } from '../tools/offline-sw.mjs';

const ORIGIN = 'https://demo.example/';
const ASSET = `${ORIGIN}assets/guideline-abc.pdf`;

interface Answered {
  readonly response: Response;
  readonly stored: readonly string[];
}

/** One asset request through the worker: what the page receives, and what the store holds once the event ends. */
const ask = async (answer: Response, put: () => Promise<void>): Promise<Answered> => {
  const listeners = new Map<string, (event: unknown) => void>();
  const stored: string[] = [];
  const held: Promise<unknown>[] = [];
  const cache = {
    match: () => Promise.resolve(undefined),
    put: async (request: { url: string }) => {
      await put();
      stored.push(request.url);
    },
  };
  runInNewContext(serviceWorker(['assets/index-1.js']), {
    URL,
    Response,
    location: { origin: new URL(ORIGIN).origin },
    fetch: () => Promise.resolve(answer),
    caches: { open: () => Promise.resolve(cache) },
    self: {
      registration: { scope: ORIGIN },
      addEventListener: (type: string, listener: (event: unknown) => void) =>
        listeners.set(type, listener),
    },
  });
  let responded: Promise<Response> | undefined;
  listeners.get('fetch')?.({
    request: { url: ASSET, method: 'GET', mode: 'cors' },
    respondWith: (response: Promise<Response>) => {
      responded = response;
    },
    waitUntil: (work: Promise<unknown>) => held.push(work),
  });
  if (responded === undefined) throw new Error('the worker left the asset request alone');
  const response = await responded;
  await Promise.all(held);
  return { response, stored };
};

describe('offline worker', () => {
  it('OW1 a store that refuses an asset costs the page nothing', async () => {
    const whole = await ask(new Response('whole'), () => Promise.resolve());
    expect(await whole.response.text()).toBe('whole');
    expect(whole.stored).toEqual([ASSET]);
    const refused = await ask(new Response('whole'), () =>
      Promise.reject(new DOMException('Quota exceeded.', 'QuotaExceededError')),
    );
    expect(await refused.response.text()).toBe('whole');
    expect(refused.stored).toEqual([]);
  });

  it('OW2 an answer that is no whole asset reaches the page and never the store', async () => {
    for (const status of [206, 404]) {
      const { response, stored } = await ask(new Response('part', { status }), () =>
        status === 206
          ? Promise.reject(new TypeError('Partial response (status code 206) is unsupported'))
          : Promise.resolve(),
      );
      expect(response.status).toBe(status);
      expect(await response.text()).toBe('part');
      expect(stored).toEqual([]);
    }
  });
});
