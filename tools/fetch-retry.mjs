/** Stub: c40dfc3's fetch, once. @param {string} url @param {{ fetch?: (u: string) => Promise<{ ok: boolean, status: number, arrayBuffer(): Promise<ArrayBuffer> }> }} [options] */
export const fetchBytes = async (url, options = {}) => {
  const { fetch = /** @type {any} */ (globalThis.fetch) } = options;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${String(response.status)}`);
  return Buffer.from(await response.arrayBuffer());
};
