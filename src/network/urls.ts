// The network's two assets, hashed and never inlined: the page fetches each when it mounts.
import NETWORK_LAYOUT_URL from '@kb/graph/clinical-network-layout.json?url&no-inline';
import NETWORK_ASSET_URL from '@kb/graph/clinical-network.json?url&no-inline';

export { NETWORK_ASSET_URL, NETWORK_LAYOUT_URL };
