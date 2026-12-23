// The Canvas 2D half of a frame (`.agent/contracts/g4.md` `## Canvas adapter`): the geometry where WebGL does not draw
// it, and the labels on either route. Pure over the context handed in: no state is read back, and every call sits under
// the adapter's DPR transform.

import { METRICS, boxOf, type Size } from './geometry.ts';
import { shaftPieces, strikeAxes, type PieceSink, type Region } from './pattern.ts';
import { ARROW_LENGTH, lineShape } from './strokes.ts';
import type { BlockReading, Layer, Model, ModelLine } from './view.ts';

const { font, outline, radius, labelGap } = METRICS;

/** The canvas font as `document.fonts` names it: no label draws before this face loads. */
export const NETWORK_FONT = `${String(font.weight)} ${String(font.size)}px "${font.family}"`;
/**
 * Alphabetic baseline below a line's top. The shipped face's ink over every label and reading
 * line at 13 px rises ≤ 9.607 px and falls ≤ 2.574 px (HarfBuzz glyph extents), so a baseline at
 * 10 keeps all ink inside the line's 13 px band.
 */
export const BASELINE = 10;
const LINE_STEP = font.size * font.lineHeight;
/** CSS px past the canvas a piece may lie and still show: over a highlighted stroke's half-width. */
const EDGE = 4;

const shape = new Float64Array(10);
const bars = new Float64Array(8);

/** One layer: each strand's strokes, heads and line disks, then the concept dots group by group. */
export const paintLayer = (ctx: CanvasRenderingContext2D, layer: Layer, size: Region): void => {
  const { model, x, y, scale, lines, bend, strands, dots } = layer.shape;
  const { pan } = layer;
  const region: Region = {
    left: size.left - EDGE,
    top: size.top - EDGE,
    right: size.right + EDGE,
    bottom: size.bottom + EDGE,
  };
  const sx = (i: number) => (x[i] as number) * scale + pan.x;
  const sy = (i: number) => (y[i] as number) * scale + pan.y;
  const near = (px: number, py: number, reach: number) =>
    px >= size.left - reach &&
    py >= size.top - reach &&
    px <= size.right + reach &&
    py <= size.bottom + reach;

  for (const [n, { half, members }] of strands.entries()) {
    if (members.length === 0) continue;
    const colour = layer.strands[n] as string;
    const heads: number[] = [];
    const disks: number[] = [];
    const sink: PieceSink = {
      run: (ax, ay, cx, cy, bx, by) => {
        ctx.moveTo(ax, ay);
        if (Number.isNaN(cx)) ctx.lineTo(bx, by);
        else ctx.quadraticCurveTo(cx, cy, bx, by);
      },
      dot: (px, py) => {
        disks.push(px, py);
      },
    };
    ctx.strokeStyle = colour;
    ctx.fillStyle = colour;
    ctx.lineWidth = 2 * half;
    ctx.beginPath();
    for (const k of members) {
      const line = model.lines[lines[k] as number] as ModelLine;
      const { source, target } = line;
      const rim = (model.radius[target] as number) + 1;
      if (!lineShape(sx(source), sy(source), sx(target), sy(target), rim, bend[k] as number, shape))
        continue;
      shaftPieces(shape, line.kind, region, sink);
      if (line.superseded) {
        strikeAxes(shape, bars);
        for (const i of [0, 4]) {
          ctx.moveTo(bars[i] as number, bars[i + 1] as number);
          ctx.lineTo(bars[i + 2] as number, bars[i + 3] as number);
        }
      }
      if (near(shape[2] as number, shape[3] as number, 2 * ARROW_LENGTH))
        for (const i of [2, 3, 6, 7, 8, 9]) heads.push(shape[i] as number);
    }
    ctx.stroke();
    // `fill` closes each triangle; an explicit closePath measured ~14 ms a frame.
    ctx.beginPath();
    for (let k = 0; k < heads.length; k += 6) {
      ctx.moveTo(heads[k] as number, heads[k + 1] as number);
      ctx.lineTo(heads[k + 2] as number, heads[k + 3] as number);
      ctx.lineTo(heads[k + 4] as number, heads[k + 5] as number);
    }
    ctx.fill();
    // Apart from the heads: a disk and a head wound against each other cancel under one nonzero fill.
    if (disks.length === 0) continue;
    ctx.beginPath();
    for (let k = 0; k < disks.length; k += 2) {
      const px = disks[k] as number;
      const py = disks[k + 1] as number;
      ctx.moveTo(px + half, py);
      ctx.arc(px, py, half, 0, 2 * Math.PI);
    }
    ctx.fill();
  }

  for (const [n, { nodes }] of dots.entries()) {
    ctx.fillStyle = layer.dots[n] as string;
    ctx.beginPath();
    for (const i of nodes) {
      const px = sx(i);
      const py = sy(i);
      const r = model.radius[i] as number;
      if (!near(px, py, r)) continue;
      ctx.moveTo(px + r, py);
      ctx.arc(px, py, r, 0, 2 * Math.PI);
    }
    ctx.fill();
  }
};

/** One concept's words at its dot's place: its label and its loop readings, each at its own strength (0 = not drawn). */
export interface Words {
  readonly node: number;
  readonly x: number;
  readonly y: number;
  readonly label: number;
  readonly block: number;
  readonly readings: readonly BlockReading[];
}

/** A struck row's bar: through the middle of the face's lower case, which stands 6.5 px tall at 13 px. */
const STRUCK_RISE = 3.2;
const STRUCK_WIDTH = 1.2;

/** The words below their dots; each halo is stroked before its text, covering the lines beneath. */
export const paintWords = (
  ctx: CanvasRenderingContext2D,
  model: Model,
  words: Iterable<Words>,
  size: Region,
  colour: (token: string) => string,
): void => {
  ctx.font = NETWORK_FONT;
  // Unhinted advances, the ones HarfBuzz sizes the model with: a hinting engine (stock Linux
  // Chromium) otherwise rounds each glyph's advance, and "MME unit per day" draws 106 px wide
  // for its 104.83 px box, 0.58 px past it on each side.
  ctx.textRendering = 'geometricPrecision';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2 * outline;
  ctx.strokeStyle = colour('--surface-sunken');
  let alpha = 1;
  const text = (
    rows: readonly string[],
    px: number,
    top: number,
    token: string,
    strength: number,
  ) => {
    if (strength !== alpha) ctx.globalAlpha = alpha = strength;
    ctx.fillStyle = colour(token);
    for (const [k, row] of rows.entries()) ctx.strokeText(row, px, top + BASELINE + k * LINE_STEP);
    for (const [k, row] of rows.entries()) ctx.fillText(row, px, top + BASELINE + k * LINE_STEP);
  };
  for (const { node, x: px, y: py, label, block, readings } of words) {
    const id = model.ids[node] as string;
    const own = model.sizes.get(id) as Size;
    const loop = block > 0 ? model.blocks.get(id) : undefined;
    const box = boxOf(own, loop ?? null);
    if (
      px + box.right < size.left ||
      px + box.left > size.right ||
      py + box.bottom < size.top ||
      py + box.top > size.bottom
    )
      continue;
    // The label box's top (its halo's top) sits `R + labelGap` below the point, as the model's.
    const top = py + radius + labelGap + outline;
    if (label > 0) text(model.labels[node] ?? [], px, top, '--text', label);
    if (loop === undefined || readings.length === 0) continue;
    const first = top + own.H + labelGap;
    text(
      readings.flatMap(({ lines }) => lines),
      px,
      first,
      '--text-muted',
      block,
    );
    let k = 0;
    for (const { lines, struck } of readings)
      for (const row of lines) {
        if (struck) {
          const wide = ctx.measureText(row).width;
          const middle = first + BASELINE + k * LINE_STEP - STRUCK_RISE;
          ctx.fillRect(px - wide / 2, middle - STRUCK_WIDTH / 2, wide, STRUCK_WIDTH);
        }
        k += 1;
      }
  }
  if (alpha !== 1) ctx.globalAlpha = 1;
};
