// The page the lane drives (`.agent/contracts/g5.md` R7, `g6.md` A7): the shipped app over the shipped assets, its answers in
// the lane's hands (`tools/app-lane.ts`).

import { unmount } from 'svelte';

import '../../src/app.css';
import { locale } from '../../src/i18n/locale.svelte.js';
import { NETWORK_ASSET_URL } from '../../src/network/urls.ts';
import { mountLaneApp, type LaneProof } from '../app-lane.ts';

export interface NetworkLane {
  /** Settles an answer resting on this proof, or starts a run that never settles. */
  answer(proof: LaneProof | null): Promise<void>;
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
const { app, answer } = mountLaneApp(target);

const plant = query.get('plant');
const BOXES: Readonly<Record<string, string>> = {
  wide: 'width: 200vw',
  low: 'height: 400px',
  pale: 'color: #bbb; background: #fff',
};
const css = plant === null ? undefined : BOXES[plant];
if (css !== undefined)
  // Under the network's heading, once the reader has asked for it.
  new MutationObserver((_records, observer) => {
    const heading = target.querySelector('.network h2');
    if (heading === null) return;
    observer.disconnect();
    const box = document.createElement('p');
    box.style.cssText = css;
    box.textContent = plant;
    heading.after(box);
  }).observe(target, { childList: true, subtree: true });
if (plant === 'no-request')
  addEventListener(
    'click',
    (event) => {
      if (event.target instanceof Element && event.target.closest('[data-action="find-in-graph"]'))
        event.stopImmediatePropagation();
    },
    true,
  );
const ink = document.createElement('canvas').getContext('2d');

window.networkLane = {
  answer,
  unmount: () => unmount(app),
  colour(token) {
    if (ink === null) throw new Error('no 2D context');
    ink.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
    return ink.fillStyle;
  },
};
if (plant === 'refetch') void fetch(NETWORK_ASSET_URL);
