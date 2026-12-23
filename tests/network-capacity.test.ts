// The capacity sentinel (`.agent/contracts/g4d-ruling.md` R-P6 (4)): the work the shipped network asks of the WebGL route at
// its worst views — near-1 zoom pans across regions, the densest fan, the largest move — against the 64 MiB a layer the
// adapter holds before it falls back (`.agent/contracts/g4.md` `### Styled generation`). A bag that grows into the
// bound fails here first, long before a reader's map drops to Canvas 2D.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkScene } from '../src/network/asset';
import { focusSets, frameFocus, frameFull, type Canvas, type Frame } from '../src/network/geometry';
import { layerMesher, type LayerMesh } from '../src/network/gl/layer';
import { moveOf, movingLayers, placedAt, placedOf } from '../src/network/motion';
import { DOCUMENT_KINDS, modelOf, stateOf, stillShape, type State } from '../src/network/view';

const asset = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../kb/generated/graph/${name}`, import.meta.url), 'utf8'));
const scene = {
  network: asset('clinical-network.json'),
  layout: asset('clinical-network-layout.json'),
} as NetworkScene;
const model = modelOf(scene);
const every = new Set(DOCUMENT_KINDS);
const full = stateOf({ kind: 'full', scene }, model, every);
const dark = new Set<number>();
const CANVASES: readonly (Canvas & { dpr: number })[] = [
  { width: 288, height: 320, dpr: 2 },
  { width: 343, height: 440, dpr: 3 },
  { width: 375, height: 812, dpr: 3 },
  { width: 1152, height: 660, dpr: 1 },
  { width: 1920, height: 1080, dpr: 2 },
];
const busiest = [...scene.layout.nodes].sort((a, b) => b.degree - a.degree).slice(0, 4);

interface Work {
  readonly triangles: number;
  readonly disks: number;
  readonly bytes: number;
}
const workOf = (mesh: LayerMesh): Work => ({
  triangles: mesh.triangles.used / 6,
  disks: mesh.disks.used / 3,
  bytes: 4 * (mesh.triangles.used + mesh.disks.used),
});
const more = (a: Work, b: Work) => (a.bytes >= b.bytes ? a : b);
const NOTHING: Work = { triangles: 0, disks: 0, bytes: 0 };
const viewOf = ({ width, height }: Canvas, { x, y }: Frame['pan']) => ({
  ...{ left: -x, top: -y, right: width - x, bottom: height - y },
});
/** The camera at `zoom` with a layout point at the canvas's middle. */
const on = (canvas: Canvas, zoom: number, at: { x: number; y: number }): Frame => ({
  zoom,
  pan: { x: canvas.width / 2 - at.x * zoom, y: canvas.height / 2 - at.y * zoom },
});

/** 8 MiB: an eighth of a layer's limit. */
const BOUND = 8 * 2 ** 20;

describe('capacity', () => {
  it('C1 the full view, at every zoom and round its busiest concepts, asks for under an eighth of a layer', () => {
    let worst = NOTHING;
    let least = Infinity;
    for (const canvas of CANVASES) {
      const fit = frameFull(scene.layout, canvas);
      for (const zoom of [fit.zoom, 0.05, 0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 1])
        for (const at of busiest) {
          if (zoom < fit.zoom) continue;
          const { pan } = zoom === fit.zoom ? fit : on(canvas, zoom, at);
          const work = workOf(
            layerMesher()(stillShape(full, dark, zoom), canvas.dpr, viewOf(canvas, pan)),
          );
          worst = more(worst, work);
          least = Math.min(least, work.disks);
        }
    }
    expect(worst.bytes).toBeLessThan(BOUND);
    // Every view draws at least the concepts' own dots, and the worst one the pattern's thousands.
    expect(least).toBeGreaterThanOrEqual(scene.layout.nodes.length);
    expect(worst.disks).toBeGreaterThan(50_000);
  }, 60_000);

  it('C2 a pan at zoom 1 crosses regions under the bound, and keeps one mesh between crossings', () => {
    let worst = NOTHING;
    for (const canvas of CANVASES) {
      const meshOf = layerMesher();
      const shape = stillShape(full, dark, 1);
      const [at] = busiest;
      if (at === undefined) throw new Error('no concept');
      const start = on(canvas, 1, at).pan;
      let built = 0;
      let last: LayerMesh | null = null;
      // 40 px a step across three canvas widths.
      const steps = Math.ceil((3 * canvas.width) / 40);
      for (let k = 0; k <= steps; k += 1) {
        const mesh = meshOf(shape, canvas.dpr, viewOf(canvas, { x: start.x - 40 * k, y: start.y }));
        if (mesh !== last) {
          built += 1;
          worst = more(worst, workOf(mesh));
        }
        last = mesh;
      }
      // One build at the start, one past its 48 px, then one each half canvas.
      expect(built).toBeGreaterThan(4);
      expect(built).toBeLessThanOrEqual(
        2 + Math.ceil((3 * canvas.width) / (canvas.width / 2 - 40)),
      );
    }
    expect(worst.bytes).toBeLessThan(BOUND);
  }, 60_000);

  it('C3 the densest fan, lit, centred at zoom 1, stays under the bound', () => {
    const pairs = new Map<string, number[]>();
    for (const [i, { source, target }] of model.lines.entries()) {
      const key = [source, target].sort((a, b) => a - b).join(' ');
      pairs.set(key, [...(pairs.get(key) ?? []), i]);
    }
    const fan = [...pairs.values()].sort((a, b) => b.length - a.length)[0] ?? [];
    expect(fan.length).toBeGreaterThan(20);
    const line = model.lines[fan[0] ?? -1];
    if (line === undefined) throw new Error('no fan');
    const middle = {
      x: ((full.x[line.source] ?? NaN) + (full.x[line.target] ?? NaN)) / 2,
      y: ((full.y[line.source] ?? NaN) + (full.y[line.target] ?? NaN)) / 2,
    };
    for (const canvas of CANVASES) {
      const mesh = layerMesher()(
        stillShape(full, new Set(fan), 1),
        canvas.dpr,
        viewOf(canvas, on(canvas, 1, middle).pan),
      );
      expect(workOf(mesh).bytes).toBeLessThan(BOUND);
      const lit = mesh.strands[1];
      expect((lit?.triangles.count ?? 0) + (lit?.disks.count ?? 0)).toBeGreaterThan(0);
    }
  });

  it('C4 the largest move, from the fitted map into the biggest focus view, stays under the bound at its start, middle and end', () => {
    const sets = focusSets(scene.network);
    const [largest] = sets.sort((a, b) => b.lines.length - a.lines.length);
    if (largest === undefined) throw new Error('no focus view');
    const places = scene.layout.focus[largest.key];
    if (places === undefined) throw new Error(`no layout for ${largest.key}`);
    const state: State = stateOf(
      {
        kind: 'focus',
        scene,
        subject: largest.subject,
        nodes: places,
        lines: largest.lines.map(({ id }) => id),
      },
      model,
      every,
    );
    let worst = NOTHING;
    for (const canvas of CANVASES) {
      const target = frameFocus(
        { subject: largest.subject, nodes: places.map(([id, x, y]) => ({ id, x, y })) },
        model.sizes,
        largest.subject === null ? null : (model.blocks.get(largest.subject) ?? null),
        canvas,
      );
      const middle = busiest[0] ?? { x: 0, y: 0 };
      // From the fit, and from beside the subject at zoom 1, where the most ink leaves.
      for (const from of [frameFull(scene.layout, canvas), on(canvas, 1, middle)]) {
        const move = moveOf(placedOf(full, from), placedOf(state, target), 0);
        if (move === null) throw new Error('nothing moves');
        for (const e of [0, 0.5, 1]) {
          const layers = movingLayers(move, placedAt(move, e), e, dark, () => '#808080');
          let bytes = 0;
          for (const { shape, pan } of layers) {
            const work = workOf(layerMesher()(shape, canvas.dpr, viewOf(canvas, pan)));
            bytes += work.bytes;
            worst = more(worst, work);
          }
          expect(bytes).toBeLessThan(BOUND);
        }
      }
    }
    expect(worst.bytes).toBeGreaterThan(0);
  }, 60_000);
});
