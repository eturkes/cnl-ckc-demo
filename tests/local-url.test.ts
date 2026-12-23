// The URL a lane reads off the server it spawned (`tools/browser.mjs` `localUrl`).
import { describe, expect, it } from 'vitest';

import { localUrl } from '../tools/browser.mjs';

const ESC = String.fromCharCode(27);

describe('localUrl', () => {
  it('U1 reads the URL a coloured vite banner prints', () => {
    const banner = `  ${ESC}[32m➜${ESC}[39m  ${ESC}[1mLocal${ESC}[22m:   ${ESC}[36mhttp://localhost:${ESC}[1m5173${ESC}[22m/${ESC}[39m\n`;
    expect(localUrl(banner)).toBe('http://localhost:5173/');
  });

  it('U2 reads a plain banner, the loopback address included, and nothing before the URL is whole', () => {
    expect(localUrl('  ➜  Local:   http://127.0.0.1:4173/\n')).toBe('http://127.0.0.1:4173/');
    expect(localUrl('  ➜  Local:   http://localhost:41')).toBeUndefined();
    expect(localUrl('  ➜  Network: http://10.0.0.4:5173/\n')).toBeUndefined();
  });
});
