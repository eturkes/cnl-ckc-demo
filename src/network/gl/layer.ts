// One layer's mesh for the WebGL backend (`.agent/contracts/g4.md` `### Styled generation`): what the pattern
// producer cuts from each line, meshed for the region of the plane near the view and kept until the layer's shape, the
// DPR or the view leaves it, so a pan, a theme change and a repaint build nothing.

import { METRICS } from '../geometry.ts';
import { shaftPieces, strikeAxes, type PieceSink, type Region } from '../pattern.ts';
import { ARROW_LENGTH, PARALLEL_STEP, lineShape } from '../strokes.ts';
import type { LayerShape, ModelLine } from '../view.ts';
import { MeshFull, meshHead, meshRun, reserve, type MeshBuffer } from './mesh.ts';

/** CSS px a region reaches past the view it is built for: a gesture's first moves stay inside it. */
const PAD = 48;
/** 64 MiB a layer: triangles, then disks, which a pattern needs 12 bytes each for. */
const TRIANGLE_SCALARS = 12 * 2 ** 20;
const DISK_SCALARS = 4 * 2 ** 20;
const EVERYWHERE: Region = {
  left: -Infinity,
  top: -Infinity,
  right: Infinity,
  bottom: Infinity,
};

/** A run of a buffer, in triangles' corners or in disks. */
export interface Range {
  readonly first: number;
  readonly count: number;
}

/** A new object for every build, over pooled buffers: the same one uploads nothing. */
export interface LayerMesh {
  /** Shafts, strikes and heads, strand after strand: CSS px, pan excluded. */
  readonly triangles: MeshBuffer;
  /** `[x, y, radius]` a disk: the strands' line disks, then the concept dots. */
  readonly disks: MeshBuffer;
  /** Parallel to the shape's strands. */
  readonly strands: readonly { readonly triangles: Range; readonly disks: Range }[];
  /** Parallel to the shape's dots, in disks. */
  readonly dots: readonly Range[];
}

/** The box every drawn part of a shape lies in, or a wider one. */
const boundsOf = ({ model, x, y, scale, lines, bend, dots }: LayerShape): Region => {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  const hold = (i: number) => {
    const px = (x[i] as number) * scale;
    const py = (y[i] as number) * scale;
    left = Math.min(left, px);
    right = Math.max(right, px);
    top = Math.min(top, py);
    bottom = Math.max(bottom, py);
  };
  for (const { nodes } of dots) for (const i of nodes) hold(i);
  let widest = 0;
  for (const [k, l] of lines.entries()) {
    const line = model.lines[l] as ModelLine;
    hold(line.source);
    hold(line.target);
    widest = Math.max(widest, Math.abs(bend[k] as number));
  }
  // A fan line's control point sits twice its offset out; a head, a strike and a dot reach less than a dot's width.
  const reach = 2 * widest * PARALLEL_STEP + ARROW_LENGTH + METRICS.anchorDot;
  return { left: left - reach, top: top - reach, right: right + reach, bottom: bottom + reach };
};

const holds = (outer: Region, inner: Region): boolean =>
  outer.left <= inner.left &&
  outer.top <= inner.top &&
  outer.right >= inner.right &&
  outer.bottom >= inner.bottom;

const grown = (r: Region, x: number, y: number): Region => ({
  left: r.left - x,
  top: r.top - y,
  right: r.right + x,
  bottom: r.bottom + y,
});

/**
 * A pooled mesh over the layers handed to it in turn: `meshOf(shape, dpr, view)` returns the mesh holding every piece
 * that meets `view` (the canvas in the shape's own coordinates). A mesh past 64 MiB throws `MeshFull`.
 */
export const layerMesher = (): ((shape: LayerShape, dpr: number, view: Region) => LayerMesh) => {
  const triangles: MeshBuffer = { xy: new Float32Array(0), used: 0, limit: TRIANGLE_SCALARS };
  const disks: MeshBuffer = { xy: new Float32Array(0), used: 0, limit: DISK_SCALARS };
  const line = new Float64Array(10);
  const bars = new Float64Array(8);
  let mesh: LayerMesh = { triangles, disks, strands: [], dots: [] };
  let built: { readonly shape: LayerShape; readonly dpr: number; readonly region: Region } | null =
    null;

  const disk = (x: number, y: number, r: number) => {
    const xy = reserve(disks, 3);
    const i = disks.used;
    xy[i] = x;
    xy[i + 1] = y;
    xy[i + 2] = r;
    disks.used = i + 3;
  };

  const build = (shape: LayerShape, dpr: number, region: Region): void => {
    // A build that throws leaves no mesh to keep.
    built = null;
    triangles.used = 0;
    disks.used = 0;
    const { model, x, y, scale, bend } = shape;
    const strands = shape.strands.map(({ half, members }) => {
      const firstTriangle = triangles.used / 2;
      const firstDisk = disks.used / 3;
      let retrace = false;
      const sink: PieceSink = {
        run: (ax, ay, cx, cy, bx, by) => {
          meshRun(triangles, dpr, half, retrace, ax, ay, cx, cy, bx, by);
        },
        dot: (px, py) => {
          disk(px, py, half);
        },
      };
      for (const k of members) {
        const l = model.lines[shape.lines[k] as number] as ModelLine;
        const { source, target } = l;
        if (
          !lineShape(
            (x[source] as number) * scale,
            (y[source] as number) * scale,
            (x[target] as number) * scale,
            (y[target] as number) * scale,
            (model.radius[target] as number) + 1,
            bend[k] as number,
            line,
          )
        )
          continue;
        retrace = line[0] === line[2] && line[1] === line[3];
        shaftPieces(line, l.kind, region, sink);
        if (l.superseded) {
          strikeAxes(line, bars);
          for (const i of [0, 4])
            meshRun(
              triangles,
              dpr,
              half,
              false,
              bars[i] as number,
              bars[i + 1] as number,
              NaN,
              NaN,
              bars[i + 2] as number,
              bars[i + 3] as number,
            );
        }
        const tipX = line[2] as number;
        const tipY = line[3] as number;
        if (
          tipX >= region.left - 2 * ARROW_LENGTH &&
          tipX <= region.right + 2 * ARROW_LENGTH &&
          tipY >= region.top - 2 * ARROW_LENGTH &&
          tipY <= region.bottom + 2 * ARROW_LENGTH
        )
          meshHead(triangles, line);
      }
      return {
        triangles: { first: firstTriangle, count: triangles.used / 2 - firstTriangle },
        disks: { first: firstDisk, count: disks.used / 3 - firstDisk },
      };
    });
    const dots = shape.dots.map(({ nodes }) => {
      const first = disks.used / 3;
      for (const i of nodes)
        disk((x[i] as number) * scale, (y[i] as number) * scale, model.radius[i] as number);
      return { first, count: disks.used / 3 - first };
    });
    mesh = { triangles, disks, strands, dots };
    built = { shape, dpr, region };
  };

  return (shape, dpr, view) => {
    const same = built?.shape === shape && built.dpr === dpr;
    if (same && holds((built as { region: Region }).region, view)) return mesh;
    // A pan that left the region goes on: half a view each way spares the next moves a build.
    const near = same
      ? grown(view, (view.right - view.left) / 2, (view.bottom - view.top) / 2)
      : grown(view, PAD, PAD);
    try {
      build(shape, dpr, holds(near, boundsOf(shape)) ? EVERYWHERE : near);
    } catch (error) {
      if (!(error instanceof MeshFull)) throw error;
      build(shape, dpr, view);
    }
    return mesh;
  };
};
