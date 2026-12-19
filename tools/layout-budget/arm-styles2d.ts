// Arm `styles2d` (k3st `## Positives`, untimed): the styled scene drawn by Canvas 2D — explicit disks at every centre
// glref-styles admits, exact tips included, each dash an arc-cut sub-quadratic the browser strokes with butt caps
// (`raster-prims.ts` `pathsOf`), each paint group one fill and one stroke a width, on Canvas 2D's CPU raster — an
// antialiasing and stroking model independent of glref's 7 × 7 mask. One 2D canvas and no labels: it draws full views alone (the isolated roster) at the
// fit `frameFull` gives, so its camera is the prediction by construction and reads as no claim. `?dash=native` = the
// native route (part 4c, a diagnostic cross-check, never a positive): each shaft one stroke under the browser's own dashing
// (`raster-prims.ts` `nativeCalls`); `?fault=<plant>` = one of `FORCED_2D_PLANTS` on that route.
import type { NetworkCamera, NetworkCanvasView } from '../../src/network/canvas.ts';
import { METRICS, frameFull } from '../../src/network/geometry.ts';
import { lineStyles } from './glref-styles.ts';
import {
  FORCED_2D_PLANTS,
  type Forced2dPlant,
  type NativeCall,
  type Op,
  nativeCalls,
  pathsOf,
} from './raster-prims.ts';
import { paintGroups, styledCache, styledScene } from './styled-scene.ts';

export { NETWORK_FONT } from '../../src/network/canvas.ts';

const traced = (ops: readonly Op[]) => {
  const path = new Path2D();
  for (const { op, args } of ops)
    if (op === 'moveTo') path.moveTo(...args);
    else if (op === 'lineTo') path.lineTo(...args);
    else if (op === 'quadraticCurveTo') path.quadraticCurveTo(...args);
    else path.closePath();
  return path;
};

export const mount = (host: HTMLElement, _onSelect: (id: string) => void) => {
  const params = new URLSearchParams(location.search);
  const fault = params.get('fault');
  if (fault !== null && !(FORCED_2D_PLANTS as readonly string[]).includes(fault))
    throw new Error(`arm styles2d: unknown fault ${fault} (it takes the forced-2D plants alone)`);
  const dash = params.get('dash');
  if (dash !== null && dash !== 'native')
    throw new Error(`arm styles2d: unknown dash route ${dash}`);
  const plant = fault as Forced2dPlant | null;
  const native = dash === 'native' || plant !== null;
  host.style.position = 'relative';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  host.append(canvas);
  // The CPU raster (`willReadFrequently`): its analytic coverage reads explicit polygons to within 1.6 % of a 1.5 px
  // dot's area, where the GPU path's sampled coverage strayed by up to 19 % (`raster-prims.ts` `ringOf`).
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) throw new Error('styles2d: no 2D context');
  const ctx = context;
  const token = (name: string) => {
    const value = getComputedStyle(host).getPropertyValue(name).trim();
    if (value === '') throw new Error(`styles2d: token ${name} unset`);
    return value;
  };
  const style = lineStyles('styles2d');
  const cache = styledCache();
  let view: NetworkCanvasView | null = null;
  let camera: NetworkCamera = {
    zoom: 1,
    pan: { x: 0, y: 0 },
    minZoom: 1,
    maxZoom: METRICS.maxZoom,
  };
  let pending = false;
  const run = (calls: readonly NativeCall[]) => {
    for (const c of calls)
      if (c.call === 'clip') {
        ctx.save();
        const [x0, y0, x1, y1] = c.rect;
        const box = new Path2D();
        box.rect(x0, y0, x1 - x0, y1 - y0);
        ctx.clip(box);
      } else if (c.call === 'restore') ctx.restore();
      else if (c.call === 'fill') {
        ctx.fillStyle = token(c.token);
        ctx.fill(traced(c.ops));
      } else {
        ctx.strokeStyle = token(c.token);
        ctx.lineWidth = c.width;
        ctx.setLineDash(c.dash);
        ctx.lineDashOffset = c.offset;
        ctx.lineCap = c.cap;
        ctx.stroke(traced(c.ops));
      }
  };
  const draw = () => {
    pending = false;
    const ratio = devicePixelRatio;
    canvas.width = Math.round(host.clientWidth * ratio);
    canvas.height = Math.round(host.clientHeight * ratio);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = token('--surface-sunken');
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (view === null) return;
    const scene = styledScene({
      view,
      camera,
      ratio,
      W: canvas.width,
      H: canvas.height,
      style,
      cache,
    });
    if (native) {
      run(nativeCalls(scene.lines, ratio, plant));
      for (const fill of scene.fills) {
        const prims = scene.dots.get(fill) ?? [];
        if (prims.length === 0) continue;
        ctx.fillStyle = token(fill);
        ctx.fill(traced(pathsOf(prims).fill));
      }
      return;
    }
    ctx.lineCap = 'butt';
    for (const group of paintGroups(scene)) {
      const colour = token(group.token);
      const { fill, strokes } = pathsOf(group.prims);
      ctx.strokeStyle = colour;
      for (const [width, ops] of strokes) {
        ctx.lineWidth = width;
        ctx.stroke(traced(ops));
      }
      if (fill.length > 0) {
        ctx.fillStyle = colour;
        ctx.fill(traced(fill));
      }
    }
  };
  const schedule = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(draw);
  };
  return {
    show: (next: NetworkCanvasView) => {
      if (next.kind !== 'full')
        throw new Error('styles2d: the isolated roster draws full views alone');
      style.show();
      view = next;
      const fit = frameFull(next.scene.layout, {
        width: host.clientWidth,
        height: host.clientHeight,
      });
      camera = { zoom: fit.zoom, pan: fit.pan, minZoom: fit.zoom, maxZoom: METRICS.maxZoom };
      schedule();
    },
    camera: () => camera,
    highlight: (ids: unknown) => {
      style.highlight(ids, view === null ? [] : view.scene.network.lines.map((l) => l.id));
      schedule();
    },
    kinds: (on: unknown) => {
      style.kinds(on);
      schedule();
    },
    destroy: () => {
      style.destroy();
      cache.lines.clear();
      canvas.remove();
    },
  };
};
