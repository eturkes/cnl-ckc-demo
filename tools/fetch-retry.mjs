// One GET with bounded retries: a hosted runner's connect to github.com can time out once
// (run 50425513350: `UND_ERR_CONNECT_TIMEOUT`), which would redden a gate step over the network.

/**
 * @typedef {{ ok: boolean, status: number, arrayBuffer(): Promise<ArrayBuffer> }} FetchResponse
 * @typedef {(url: string) => Promise<FetchResponse>} Fetcher
 */

/** HTTP statuses a retry can cure: rate limits and server-side failures. */
const TRANSIENT = new Set([408, 429, 500, 502, 503, 504]);

/**
 * The body of `url`, retried on a thrown network error or a transient status, the wait doubling
 * from `delay`; any other status refuses at once.
 *
 * @param {string} url
 * @param {{ attempts?: number, delay?: number, fetch?: Fetcher,
 *   sleep?: (ms: number) => Promise<void> }} [options]
 * @returns {Promise<Buffer>}
 */
export const fetchBytes = async (url, options = {}) => {
  const {
    attempts = 4,
    delay = 2000,
    fetch = /** @type {Fetcher} */ (globalThis.fetch),
    sleep = (ms) => new Promise((done) => setTimeout(done, ms)),
  } = options;
  /** @type {unknown} */
  let last;
  for (let k = 0; k < attempts; k++) {
    if (k > 0) await sleep(delay * 2 ** (k - 1));
    let response;
    try {
      response = await fetch(url);
    } catch (cause) {
      last = cause;
      continue;
    }
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    last = new Error(`HTTP ${String(response.status)}`);
    if (!TRANSIENT.has(response.status)) throw new Error(`${url}: HTTP ${String(response.status)}`);
  }
  const reason =
    last instanceof Error
      ? last.cause instanceof Error
        ? `${last.message}: ${last.cause.message}`
        : last.message
      : String(last);
  throw new Error(`${url}: ${String(attempts)} attempts failed, the last ${reason}`, {
    cause: last,
  });
};
