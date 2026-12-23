// S3's expectation for one frame of a move into a focus view (`.agent/contracts/b3s.md`), device px: R6 + Y1–Y3's
// lines and dots at Y5's places, colours and paint order (`g4.md` `### Move into a focus view`), derived from the
// scene and both commanded views, never from the renderer. Labels are left out: each drawn label's box is exempt.

import { METRICS } from '../../src/network/geometry.ts';
import { expectScene } from '../layout-budget/k3-scene.mjs';
import { eased, placeAt, placesOf, radiusOf } from './move.mjs';

/** @typedef {import('../../src/network/asset.ts').NetworkScene} NetworkScene */
/** @typedef {import('./fidelity.mjs').Group} Group */
/** @typedef {import('./fidelity.mjs').Image} Image */
/** @typedef {import('./move.mjs').Point} Point */
/** @typedef {{ camera: { zoom: number, pan: Point }, nodes: { id: string, x: number, y: number }[], order: string[] }} Model one view as `viewModel` reads it: its fit, its concepts, its lines in commanded order */
/** @typedef {{ edge: readonly number[], ground: readonly number[], fill: (id: string) => readonly number[] }} Paint */

/** Y5's opaque mix, per 8-bit channel. @param {readonly number[]} a @param {readonly number[]} b @param {number} e */
export const mixed = (a) => [...a];

/**
 * The frame a move from the full view draws at `at`: `before` = the still view it starts from, `end` = the still
 * focus view, a number = its progress. A focus view of the shipped scene draws only concepts and lines the full view
 * draws, so nothing rises: the rest of the full view fades where it stood under the lines and dots on their way.
 *
 * @param {{ scene: NetworkScene, full: Model, focus: Model, subject: string | null, dpr: number, paint: Paint }} move
 * @param {'before' | 'end' | number} at
 * @returns {{ groups: Group[], dots: { id: string, c: Point, r: number, fill: string }[], labels: { left: number, top: number, right: number, bottom: number }[] }}
 *   `dots` in paint order, `labels` = the box each drawn label or block may ink
 */
export const moveGold = ({ scene, full, focus, subject, dpr, paint }, at) => {
  const e = 1;
  const rank = new Map(scene.layout.nodes.map((n, i) => [n.id, i]));
  const style = { lit: /** @type {ReadonlySet<string>} */ (new Set()), rank };
  const lineOf = new Map(scene.network.lines.map((l) => [l.id, l]));
  /** @param {Model} view */
  const linesOf = (view) =>
    view.order.map((id) => {
      const line = lineOf.get(id);
      if (line === undefined) throw new Error(`no line ${id}`);
      return line;
    });
  /** U3's fan offsets of a view, by line. @param {Model} view */
  const fansOf = (view) => {
    const expected = expectScene({
      nodes: view.nodes,
      lines: linesOf(view),
      camera: view.camera,
      dpr,
      style,
    });
    return new Map(
      [...expected.pairs.values()].flatMap((pair) => {
        const [fan] = expected.optionsOf(pair);
        return pair.forward.map((id, i) => /** @type {const} */ ([id, fan?.forward[i] ?? 0]));
      }),
    );
  };
  const from = placesOf(full.nodes, full.camera);
  const to = placesOf(focus.nodes, focus.camera);
  /**
   * The styled primitives of some lines, their concepts at `places`, each at its own offset.
   *
   * @param {ReadonlyMap<string, Point>} places @param {readonly string[]} ids @param {(id: string) => number} bend
   */
  const drawn = (places, ids, bend) => {
    const lines = ids.map(
      (id) => /** @type {NonNullable<ReturnType<typeof lineOf.get>>} */ (lineOf.get(id)),
    );
    const { placed } = expectScene({
      nodes: [...places].map(([id, p]) => ({ id, ...p })),
      lines,
      camera: { zoom: 1, pan: { x: 0, y: 0 } },
      dpr,
      style,
    });
    return ids.flatMap((id) =>
      placed(
        { first: '', forward: [id], reverse: [] },
        { forward: [bend(id)], reverse: [] },
      ).flatMap((l) => l.prims),
    );
  };
  /** @param {ReadonlyMap<string, Point>} places @param {readonly string[]} ids @param {number} fade 0 = the token, 1 = the ground */
  const dotsAt = (places, ids, fade) =>
    ids.map((id) => {
      const p = /** @type {Point} */ (places.get(id));
      const colour = mixed(paint.fill(id), paint.ground, fade);
      return {
        id,
        c: { x: p.x * dpr, y: p.y * dpr },
        r: radiusOf(id) * dpr,
        colour,
        fill: colour.join(','),
      };
    });
  /** @param {string} name @param {ReturnType<typeof dotsAt>} dots @returns {Group[]} */
  const dotGroups = (name, dots) =>
    [...new Set(dots.map((d) => d.fill))].map((fill) => {
      const members = dots.filter((d) => d.fill === fill);
      return {
        name: `${name} ${fill}`,
        colour: members[0]?.colour ?? [],
        prims: members.map((d) => ({ kind: /** @type {const} */ ('disk'), c: d.c, r: d.r })),
      };
    });
  const { zoom } = full.camera;
  const nodeOf = new Map(scene.layout.nodes.map((n) => [n.id, n]));
  const radius = METRICS.radius;
  /** Each label's box under its dot, and in the focus view (`subject`) its subject's block under that. @param {ReadonlyMap<string, Point>} places @param {readonly string[]} ids @param {string | null} [owner] */
  const boxesOf = (places, ids, owner = null) =>
    ids.flatMap((id) => {
      const p = /** @type {Point} */ (places.get(id));
      const node = /** @type {NonNullable<ReturnType<typeof nodeOf.get>>} */ (nodeOf.get(id));
      const block = id === owner ? scene.layout.blocks.find((b) => b.id === id) : undefined;
      const top = p.y + radius + METRICS.labelGap;
      return [
        { W: node.W, top, bottom: top + node.H },
        ...(block === undefined
          ? []
          : [
              {
                W: block.W,
                top: top + node.H + METRICS.labelGap,
                bottom: top + node.H + METRICS.labelGap + block.H,
              },
            ]),
      ].map((b) => ({
        left: (p.x - b.W / 2) * dpr,
        right: (p.x + b.W / 2) * dpr,
        top: b.top * dpr,
        bottom: b.bottom * dpr,
      }));
    });
  const everyId = full.nodes.map((n) => n.id);
  const members = focus.nodes.map((n) => n.id);
  const revealed = everyId.filter((id) => (nodeOf.get(id)?.reveal ?? Infinity) <= zoom);
  const strip = (/** @type {ReturnType<typeof dotsAt>} */ dots) =>
    dots.map(({ id, c, r, fill }) => ({ id, c, r, fill }));
  if (at === 'never') {
    const fans = fansOf(full);
    const dots = dotsAt(from, everyId, 0);
    return {
      groups: [
        {
          name: 'edge',
          colour: paint.edge,
          prims: drawn(from, full.order, (id) => fans.get(id) ?? 0),
        },
        ...dotGroups('dots', dots),
      ],
      dots: strip(dots),
      labels: boxesOf(from, revealed),
    };
  }
  const kept = new Set(members);
  const lines = new Set(focus.order);
  const missing = members.filter((id) => !from.has(id));
  if (missing.length > 0) throw new Error(`the full view draws no ${missing.join(', ')}`);
  const places = new Map(
    members.map((id) => [
      id,
      placeAt(
        /** @type {Point} */ (from.get(id)),
        /** @type {Point} */ (to.get(id)),
        at === 'end' ? 1 : at,
      ),
    ]),
  );
  const [fanFrom, fanTo] = [fansOf(full), fansOf(focus)];
  const common = drawn(places, focus.order, (id) => {
    const a = fanFrom.get(id) ?? 0;
    return a + ((fanTo.get(id) ?? 0) - a) * e;
  });
  const dots = dotsAt(places, members, 0);
  const still = [{ name: 'edge', colour: paint.edge, prims: common }, ...dotGroups('dots', dots)];
  if (at === 'end')
    return { groups: still, dots: strip(dots), labels: boxesOf(places, members, subject) };
  const leavingDots = dotsAt(
    from,
    everyId.filter((id) => !kept.has(id)),
    e,
  );
  return {
    groups: [
      {
        name: 'leaving edge',
        colour: mixed(paint.edge, paint.ground, e),
        prims: drawn(
          from,
          full.order.filter((id) => !lines.has(id)),
          (id) => fanFrom.get(id) ?? 0,
        ),
      },
      ...dotGroups('leaving dots', leavingDots),
      ...still,
    ],
    dots: strip([...leavingDots, ...dots]),
    labels: [
      ...boxesOf(
        from,
        revealed.filter((id) => !kept.has(id)),
      ),
      ...boxesOf(places, members, subject),
    ],
  };
};

/**
 * 1 per image pixel a label's box may ink, grown by 1 device px.
 *
 * @param {readonly { left: number, top: number, right: number, bottom: number }[]} boxes @param {{ width: number, height: number }} size
 */
export const labelMask = (boxes, { width, height }) => {
  const mask = new Uint8Array(width * height);
  for (const b of boxes) {
    const left = Math.max(0, Math.floor(b.left - 1));
    const right = Math.min(width, Math.ceil(b.right + 1));
    for (
      let y = Math.max(0, Math.floor(b.top - 1));
      y < Math.min(height, Math.ceil(b.bottom + 1));
      y++
    )
      if (right > left) mask.fill(0, y * width + left, y * width + right);
  }
  return mask;
};

/** S3's non-vacuity bar, fixed before any timed run: this many pixels, each this many codes off the pre-tap frame. */
export const INK = Object.freeze({ pixels: 4, codes: 16 });

/**
 * S3's non-vacuity: the pixels of a frame that show the subject's dot where the pre-tap frame did not — inside its disk
 * by 1 px, under no label and no dot painted after it, within 1 code of its fill, and at least `INK.codes` off the
 * same pixel of the frame before the tap.
 *
 * @param {Image} image @param {Image} baseline
 * @param {{ dots: readonly { id: string, c: Point, r: number, fill: string }[], mask: Uint8Array, id: string, fill: readonly number[] }} subject
 */
export const changedInk = (image, baseline, { dots, mask, id, fill }) => {
  const k = dots.findIndex((d) => d.id === id);
  const dot = dots[k];
  if (dot === undefined) return 0;
  const over = dots.slice(k + 1);
  let n = 0;
  for (
    let y = Math.max(0, Math.floor(dot.c.y - dot.r));
    y < Math.min(image.height, dot.c.y + dot.r);
    y++
  )
    for (
      let x = Math.max(0, Math.floor(dot.c.x - dot.r));
      x < Math.min(image.width, dot.c.x + dot.r);
      x++
    ) {
      const i = y * image.width + x;
      if (mask[i] === 1 || Math.hypot(x + 0.5 - dot.c.x, y + 0.5 - dot.c.y) > dot.r - 1) continue;
      if (over.some((o) => Math.hypot(x + 0.5 - o.c.x, y + 0.5 - o.c.y) <= o.r + 1)) continue;
      let off = 0;
      let change = 0;
      for (let c = 0; c < 3; c++) {
        const now = image.rgba[4 * i + c] ?? 0;
        off = Math.max(off, Math.abs(now - (fill[c] ?? 0)));
        change = Math.max(change, Math.abs(now - (baseline.rgba[4 * i + c] ?? 0)));
      }
      if (off <= 255) n += 1;
    }
  return n;
};
