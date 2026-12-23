// The network page the lane drives (`.agent/contracts/g5.md` R7): the shipped component over the shipped assets, its two
// props in the lane's hands, on a page of its own until g6 mounts it in `App.svelte`.

import { flushSync, mount, unmount } from 'svelte';

import '../../src/app.css';
import { locale } from '../../src/i18n/locale.svelte.js';
import ClinicalNetwork from '../../src/network/ClinicalNetwork.svelte';
import { NETWORK_ASSET_URL } from '../../src/network/urls.ts';

export interface NetworkLane {
  /** Hands the page a trace over a proof's clause lines, or takes it back. */
  trace(lines: readonly number[] | null): void;
  /** Raises the page's trace request. */
  request(): void;
  unmount(): Promise<void>;
  /** A colour token as the canvas resolves it, `#rrggbb`. */
  colour(token: string): string;
}

declare global {
  interface Window {
    networkLane: NetworkLane;
  }
}

const query = new URLSearchParams(location.search);
document.documentElement.dataset['theme'] = query.get('theme') ?? 'light';
locale.set(query.get('lang') === 'ja' ? 'ja' : 'en');
const target = document.getElementById('app');
if (target === null) throw new Error('no #app');

const props = $state<{
  trace: { question: string; lines: readonly number[]; evaluationDate: string | null } | null;
  traceRequest: number;
}>({ trace: null, traceRequest: 0 });
const mounted = mount(ClinicalNetwork, { target, props });

const plant = query.get('plant');
const BOXES: Readonly<Record<string, string>> = {
  wide: 'width: 200vw',
  low: 'height: 400px',
  pale: 'color: #bbb; background: #fff',
};
const css = plant === null ? undefined : BOXES[plant];
if (css !== undefined) {
  const box = document.createElement('p');
  box.style.cssText = css;
  box.textContent = plant;
  target.querySelector('h2')?.after(box);
}
const ink = document.createElement('canvas').getContext('2d');

window.networkLane = {
  trace(lines) {
    flushSync(() => {
      props.trace =
        lines === null
          ? null
          : { question: 'What does the lane trace?', lines, evaluationDate: null };
    });
  },
  request() {
    if (plant === 'no-request') return;
    flushSync(() => {
      props.traceRequest += 1;
    });
  },
  unmount: () => unmount(mounted),
  colour(token) {
    if (ink === null) throw new Error('no 2D context');
    ink.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
    return ink.fillStyle;
  },
};
if (plant === 'refetch') void fetch(NETWORK_ASSET_URL);
