// Arm F: a synthetic two-layer renderer for the layer controls (g4i W3), never timed — a WebGL
// geometry canvas under a Canvas 2D label canvas, both redrawn in one rAF callback per shown view
// or camera move. `?fault=` plants one defect per control.
import type { NetworkCamera, NetworkCanvasView } from '../../src/network/canvas.ts';

export { NETWORK_FONT } from '../../src/network/canvas.ts';

const fault = new URLSearchParams(location.search).get('fault') ?? 'clean';

export const mount = (host: HTMLElement, _onSelect: (id: string) => void) => {
  const layer = () => {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    canvas.width = Math.round(host.clientWidth * devicePixelRatio);
    canvas.height = Math.round(host.clientHeight * devicePixelRatio);
    return canvas;
  };
  host.style.position = 'relative';
  const geometryCanvas = layer();
  const labelCanvas = layer();
  // The profile check reads the first canvas; the premise must catch a short second layer.
  if (fault === 'low-res') labelCanvas.width = Math.round(labelCanvas.width / 2);
  if (fault === 'z-order') host.append(labelCanvas, geometryCanvas);
  else host.append(geometryCanvas, labelCanvas);
  const requested: WebGLContextAttributes = {
    desynchronized: fault === 'desynchronized',
    preserveDrawingBuffer: fault === 'preserve',
  };
  const gl = geometryCanvas.getContext('webgl2', requested);
  // c2m M14: what was asked and what the browser returned, so a host that denies a plant shows it.
  (window as unknown as { __budgetFixture?: unknown }).__budgetFixture = {
    requested,
    returned: gl?.getContextAttributes() ?? null,
  };
  const labels =
    fault === 'offscreen'
      ? labelCanvas.transferControlToOffscreen().getContext('2d')
      : labelCanvas.getContext('2d');
  if (gl === null || labels === null) throw new Error('fixture: a layer has no context');
  let camera: NetworkCamera = { zoom: 0.5, pan: { x: 0, y: 0 }, minZoom: 0.1, maxZoom: 1 };
  let pending = false;
  const drawGeometry = () => {
    if (fault === 'no-geometry') return;
    gl.clearColor(0.2, 0.4, 0.6, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };
  const drawLabels = () => {
    if (fault === 'no-labels') return;
    labels.clearRect(0, 0, labelCanvas.width, labelCanvas.height);
    labels.fillText(`zoom ${String(camera.zoom)}`, 8, 16);
  };
  const schedule = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      drawGeometry();
      if (fault === 'split') requestAnimationFrame(drawLabels);
      else drawLabels();
    });
  };
  return {
    show: (_view: NetworkCanvasView) => {
      schedule();
    },
    camera: () => camera,
    zoomTo: (zoom: number) => {
      camera = { ...camera, zoom };
      schedule();
    },
    destroy: () => {
      geometryCanvas.remove();
      labelCanvas.remove();
    },
  };
};
