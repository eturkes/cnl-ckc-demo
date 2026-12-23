/**
 * An address a page may turn into a link: a web address alone. A `javascript:` or `data:` URL, a
 * relative path or malformed text is null and shows as text.
 */
export const webLink = (url: string): string | null => {
  try {
    const { protocol } = new URL(url);
    return protocol === 'https:' || protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
};
