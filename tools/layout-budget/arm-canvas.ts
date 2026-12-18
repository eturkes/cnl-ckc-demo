// Arm A: MAIN's Canvas 2D renderer on its forced 2D route — K3's Canvas 2D reference and the timed 2D arm.
import { mountNetworkCanvas } from '../../src/network/canvas.ts';

export { NETWORK_FONT } from '../../src/network/canvas.ts';

export const mount: typeof mountNetworkCanvas = (container, onSelect) =>
  mountNetworkCanvas(container, onSelect, { geometry: '2d' });
