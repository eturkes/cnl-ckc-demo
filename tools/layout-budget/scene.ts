// The network scene as the page loads it on activation: the two shipped assets, fetched by URL
// (never inlined), plus the geometry a frame check reads. Loaded only after the shell's tap.
import networkUrl from '@kb/graph/clinical-network.json?url&no-inline';
import layoutUrl from '@kb/graph/clinical-network-layout.json?url&no-inline';

import type { NetworkScene } from '../../src/network/asset.ts';

export { frameFocus, frameFull } from '../../src/network/geometry.ts';

const json = async (url: string): Promise<unknown> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${String(response.status)}`);
  return response.json();
};

export const loadScene = async (): Promise<NetworkScene> => {
  const [network, layout] = await Promise.all([json(networkUrl), json(layoutUrl)]);
  return {
    network: network as NetworkScene['network'],
    layout: layout as NetworkScene['layout'],
  };
};
