// k3st `## layout:check` positive: the shipped forced-2D adapter with its line drawing replaced by glref's own styled
// geometry (`glref-styles.ts`, its own numeric arc length — never `styles.mjs`, the oracle's gold), drawn natively
// (`raster-prims.ts` `nativeCalls`: one stroke of R6's path under setLineDash) or explicitly (each run, disk and bar
// its own piece). The frame, camera, dots and labels stay the product's: the shim draws its own lines at the frame's
// first line stroke and drops every stroke and fill of the product's up to its first concept dot. Plants: glref's style + state plants, the forced-2D
// plants, `halo-dash` (a dash left set for the labels' halos).
import { expectLine } from '../layout-budget/fidelity.mjs';
import {
  lineStyles,
  styledLineParts,
  STATE_PLANTS,
  STYLE_PLANTS,
  type Prim,
  type StatePlant,
  type StylePlant,
} from '../layout-budget/glref-styles.js';
import {
  FORCED_2D_PLANTS,
  nativeCalls,
  pathsOf,
  type Forced2dPlant,
  type NativeLine,
  type Op,
} from '../layout-budget/raster-prims.js';
import type { NetworkScene } from '../../src/network/asset.js';
import type { NetworkCanvas, NetworkCanvasView } from '../../src/network/canvas.js';
import { fanOffsets } from '../../src/network/strokes.js';
import { LINE_DISK_MAX } from './bundles.js';

export const SHIM_PLANTS = ['halo-dash'] as const;
export type Plant = Forced2dPlant | StylePlant | StatePlant | (typeof SHIM_PLANTS)[number];
export const PLANTS: readonly string[] = [
  ...FORCED_2D_PLANTS,
  ...STYLE_PLANTS,
  ...STATE_PLANTS,
  ...SHIM_PLANTS,
];
export interface Styled extends NetworkCanvas {
  /** Starts the restyling: the boot's frames draw the product's own lines. */
  arm(): void;
  highlight(ids: readonly string[] | null): void;
  kinds(on: readonly string[]): void;
}

const ANCHORS = new Set(['acute-pain', 'subacute-pain', 'chronic-pain']);
const radiusOf = (id: string) => (ANCHORS.has(id) ? 9 : 5);

export const restyle = (
  adapter: NetworkCanvas,
  host: HTMLElement,
  scene: NetworkScene,
  form: 'native' | 'explicit',
  plant: Plant | null,
): Styled => {
  const canvas = host.querySelector('canvas');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) throw new Error('restyle: the forced-2D adapter drew no 2D canvas');
  const proto = CanvasRenderingContext2D.prototype;
  /* eslint-disable @typescript-eslint/unbound-method -- each runs on ctx through Reflect.apply */
  const [stroke, fill, fillRect, beginPath, arc] = [
    proto.stroke,
    proto.fill,
    proto.fillRect,
    proto.beginPath,
    proto.arc,
  ] as unknown as ((...args: unknown[]) => unknown)[];
  /* eslint-enable @typescript-eslint/unbound-method -- the calls below go through Reflect.apply */
  const call = (f: ((...args: unknown[]) => unknown) | undefined, args: unknown[] = []) =>
    Reflect.apply(f ?? (() => undefined), ctx, args);
  const style = lineStyles(
    'restyle',
    (STATE_PLANTS as readonly string[]).includes(plant ?? '') ? (plant as StatePlant) : null,
  );
  const stylePlant = (STYLE_PLANTS as readonly string[]).includes(plant ?? '')
    ? (plant as StylePlant)
    : null;
  const native = (FORCED_2D_PLANTS as readonly string[]).includes(plant ?? '')
    ? (plant as Forced2dPlant)
    : null;
  const index = new Map(scene.layout.nodes.map((n, i) => [n.id, i]));
  let view: NetworkCanvasView | null = null;
  /** glref's own arc length costs ~1e4 Simpson pieces a line: a pose's repeated frames reuse its parts. */
  const cache = new Map<string, ReturnType<typeof styledLineParts>>();
  let last: { zoom: number; x: number; y: number } | null = null;
  const token = (name: string) => {
    const probe = document.createElement('canvas').getContext('2d');
    if (!probe) throw new Error('restyle: no colour context');
    probe.fillStyle = getComputedStyle(host).getPropertyValue(name).trim();
    return probe.fillStyle;
  };
  const positions = (): Map<string, { x: number; y: number }> => {
    const v = view;
    if (!v) return new Map();
    return v.kind === 'full'
      ? new Map(scene.layout.nodes.map((n) => [n.id, { x: n.x, y: n.y }]))
      : new Map(v.nodes.map(([id, x, y]) => [id, { x, y }]));
  };
  const viewLines = () => {
    const v = view;
    if (!v) return [];
    if (v.kind === 'full') return scene.network.lines;
    const wanted = new Set(v.lines);
    return scene.network.lines.filter((l) => wanted.has(l.id));
  };
  const run = (ops: readonly Op[]) => {
    for (const o of ops)
      if (o.op === 'moveTo') ctx.moveTo(o.args[0] ?? 0, o.args[1] ?? 0);
      else if (o.op === 'lineTo') ctx.lineTo(o.args[0] ?? 0, o.args[1] ?? 0);
      else if (o.op === 'quadraticCurveTo')
        ctx.quadraticCurveTo(o.args[0] ?? 0, o.args[1] ?? 0, o.args[2] ?? 0, o.args[3] ?? 0);
      else ctx.closePath();
  };
  const paint = () => {
    const camera = adapter.camera();
    if (
      plant === 'hl-drop-pan' &&
      last !== null &&
      last.zoom === camera.zoom &&
      (last.x !== camera.pan.x || last.y !== camera.pan.y)
    )
      style.highlight(null, []);
    last = { zoom: camera.zoom, x: camera.pan.x, y: camera.pan.y };
    const at = positions();
    const all = viewLines();
    const filtering = view?.kind === 'full';
    const shown = filtering ? all.filter((l) => style.drawn(l.kind)) : all;
    const every = filtering && (plant === 'kind-drawn' || plant === 'kind-fan');
    const drawn = every && plant === 'kind-drawn' ? all : shown;
    const fanOf = (ls: typeof all) =>
      fanOffsets(
        ls.map((l) => ({ source: index.get(l.source) ?? 0, target: index.get(l.target) ?? 0 })),
      );
    const shownBend = fanOf(shown);
    const allBend = fanOf(all);
    const bendOf = (l: (typeof all)[number]) => {
      const i = shown.indexOf(l);
      return every || i < 0 ? (allBend[all.indexOf(l)] ?? 0) : (shownBend[i] ?? 0);
    };
    const edge = token('--graph-edge');
    const lit = token('--graph-highlight');
    const [W, H] = [host.clientWidth, host.clientHeight];
    const lines = drawn.flatMap((l) => {
      const a = at.get(l.source);
      const b = at.get(l.target);
      if (!a || !b) return [];
      const sa = { x: a.x * camera.zoom + camera.pan.x, y: a.y * camera.zoom + camera.pan.y };
      const sb = { x: b.x * camera.zoom + camera.pan.x, y: b.y * camera.zoom + camera.pan.y };
      if (sa.x === sb.x && sa.y === sb.y) return [];
      // Culled only where every reflection's hull, head and strike lie off the canvas (R6's culling).
      const reach = 2 * Math.abs(bendOf(l)) * 10 + 12;
      if (
        Math.max(sa.x, sb.x) + reach < 0 ||
        Math.min(sa.x, sb.x) - reach > W ||
        Math.max(sa.y, sb.y) + reach < 0 ||
        Math.min(sa.y, sb.y) - reach > H
      )
        return [];
      const highlighted = style.lit(l.id);
      const input = {
        a: sa,
        b: sb,
        radius: radiusOf(l.target),
        bend: bendOf(l),
        kind: l.kind,
        superseded: l.superseded,
        highlighted,
      };
      const w = highlighted ? (stylePlant === 'hl-width' ? 2 : 2.5) : style.wide(l.id) ? 2.5 : 1.5;
      const r6 = expectLine({
        a: sa,
        b: sb,
        radius: radiusOf(l.target),
        bend: bendOf(l),
        dpr: 1,
        lineWidth: w,
      });
      // The native form strokes R6's path itself: glref's arc length is read for a strike's bars alone.
      const needed = form === 'explicit' || l.superseded || stylePlant !== null;
      const key = JSON.stringify([l.id, sa, sb, input.bend, highlighted, style.wide(l.id)]);
      let parts = needed
        ? cache.get(key)
        : { shaft: [], strike: [], bars: [], head: r6.head as Prim };
      if (!parts) cache.set(key, (parts = styledLineParts(input, 1, 1.5, stylePlant)));
      return [{ l, highlighted, parts, path: r6.stroke, w }];
    });
    const order = plant === 'hl-under' ? [true, false] : [false, true];
    ctx.save();
    if (form === 'native') {
      const ordered = order.flatMap((on) => lines.filter((x) => x.highlighted === on));
      const nl: NativeLine[] = ordered.map((x) => ({
        kind: x.l.kind,
        lit: plant === 'hl-under' ? !x.highlighted : x.highlighted,
        path: x.path,
        bars: x.parts.bars,
        head: x.parts.head,
      }));
      for (const c of nativeCalls(nl, 1, native)) {
        if (c.call === 'clip') {
          ctx.save();
          ctx.beginPath();
          ctx.rect(c.rect[0], c.rect[1], c.rect[2] - c.rect[0], c.rect[3] - c.rect[1]);
          ctx.clip();
          continue;
        }
        if (c.call === 'restore') {
          ctx.restore();
          continue;
        }
        const colour = (c.token === '--graph-highlight') !== (plant === 'hl-under') ? lit : edge;
        ctx.beginPath();
        run(c.ops);
        if (c.call === 'fill') {
          ctx.fillStyle = colour;
          call(fill);
        } else {
          ctx.setLineDash(c.dash);
          ctx.lineDashOffset = c.offset;
          ctx.lineCap = c.cap;
          ctx.lineWidth = c.width;
          ctx.strokeStyle = colour;
          call(stroke);
        }
      }
    } else
      for (const on of order)
        for (const x of lines.filter((x) => x.highlighted === on)) {
          const colour = x.highlighted ? lit : edge;
          ctx.setLineDash([]);
          ctx.lineDashOffset = 0;
          ctx.lineCap = 'butt';
          ctx.strokeStyle = colour;
          ctx.fillStyle = colour;
          for (const prims of [x.parts.shaft, x.parts.strike, [x.parts.head]]) {
            const { fill: filled, strokes } = pathsOf(prims);
            for (const [width, ops] of strokes) {
              ctx.beginPath();
              run(ops);
              ctx.lineWidth = width;
              call(stroke);
            }
            if (filled.length) {
              ctx.beginPath();
              run(filled);
              call(fill);
            }
          }
        }
    ctx.restore();
    if (plant === 'halo-dash') ctx.setLineDash([6, 4]);
  };
  // The product's frame: background fillRect, its lines (strokes, heads, their disks), then concept dots and labels.
  let phase: 'idle' | 'lines' | 'swapped' = 'idle';
  /** The widest arc of the current path: a line's disk is under LINE_DISK_MAX, a concept's dot over it. */
  let widest = 0;
  /** Until the Y leg's first step the product's own lines draw: the boot's frames are graded by no Y row. */
  let armed = false;
  Object.defineProperty(ctx, 'fillRect', {
    configurable: true,
    value: (...args: unknown[]) => {
      // The background opens a frame at the canvas's corner; a struck reading's bar fills inside it.
      if (args[0] === 0 && args[1] === 0) phase = 'lines';
      return call(fillRect, args);
    },
  });
  Object.defineProperty(ctx, 'beginPath', {
    configurable: true,
    value: () => {
      widest = 0;
      return call(beginPath);
    },
  });
  Object.defineProperty(ctx, 'arc', {
    configurable: true,
    value: (...args: unknown[]) => {
      widest = Math.max(widest, Number(args[2]));
      return call(arc, args);
    },
  });
  Object.defineProperty(ctx, 'stroke', {
    configurable: true,
    value: (...args: unknown[]) => {
      if (phase === 'idle' || !armed) return call(stroke, args);
      if (phase === 'lines') {
        phase = 'swapped';
        paint();
        ctx.beginPath();
      }
      return undefined;
    },
  });
  Object.defineProperty(ctx, 'fill', {
    configurable: true,
    value: (...args: unknown[]) => {
      if (phase === 'swapped' && widest < LINE_DISK_MAX) return undefined;
      phase = 'idle';
      return call(fill, args);
    },
  });
  const redraw = () => {
    const c = adapter.camera();
    adapter.zoomTo(c.zoom, c.pan);
  };
  return {
    show(next) {
      style.show();
      view = next;
      adapter.show(next);
    },
    zoomTo: (z, at) => {
      adapter.zoomTo(z, at);
    },
    camera: () => adapter.camera(),
    motion: () => adapter.motion(),
    destroy: () => {
      adapter.destroy();
    },
    arm: () => {
      armed = true;
    },
    highlight(ids) {
      style.highlight(
        ids,
        viewLines().map((l) => l.id),
      );
      redraw();
    },
    kinds(on) {
      style.kinds(on);
      // A subject's block follows the kinds (g5 R4), drawn by the product under this form's lines.
      adapter.kinds(on as Parameters<NetworkCanvas['kinds']>[0]);
      if (plant === 'kind-refit' && view) adapter.show(view);
      redraw();
    },
  };
};
