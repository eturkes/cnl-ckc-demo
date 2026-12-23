// S3's expectation for one frame of a move into a focus view (`.agent/contracts/b3s.md`), device px: R6 + Y1–Y3's
// lines and dots at Y5's places, colours and paint order (`g4.md` `### Move into a focus view`), derived from the
// scene and both commanded views, never from the renderer. Labels are left out: each drawn label's box is exempt.

import { METRICS } from '../../src/network/geometry.ts';
import { expectScene } from './k3-scene.mjs';
import { eased, placeAt, placesOf, radiusOf } from './move.mjs';

/** @typedef {import('../../src/network/asset.ts').NetworkScene} NetworkScene */
/** @typedef {import('./fidelity.mjs').Group} Group */
/** @typedef {import('./fidelity.mjs').Image} Image */
/** @typedef {import('./move.mjs').Point} Point */
/** @typedef {{ camera: { zoom: number, pan: Point }, nodes: { id: string, x: number, y: number }[], order: string[] }} Model one view as `viewModel` reads it: its fit, its concepts, its lines in commanded order */
/** @typedef {{ edge: readonly number[], ground: readonly number[], fill: (id: string) => readonly number[] }} Paint */

/** Y5's opaque mix, per 8-bit channel. @param {readonly number[]} a @param {readonly number[]} b @param {number} e */
export const mixed = (a, b, e) => a.map((v, i) => Math.round(v + ((b[i] ?? 0) - v) * e));

/** @typedef {{ scene: NetworkScene, full: Model, focus: Model, subject: string | null, dpr: number, paint: Paint }} Move */
/** @typedef {{ id: string, c: Point, r: number, fill: string }} Dot */
/** @typedef {{ left: number, top: number, right: number, bottom: number }} Box */

/** @param {'before' | 'end' | number} at */
const progressOf = (at) => (at === 'before' ? 0 : at === 'end' ? 1 : at);

/**
 * The dots a frame of the move paints, in paint order — the leaving ones first, fading where they stood — and the box
 * each label or block it draws may ink, device px.
 *
 * @param {Move} move @param {'before' | 'end' | number} at
 */
export const moveDots = ({ scene, full, focus, subject, dpr, paint }, at) => {
  const p = progressOf(at);
  const from = placesOf(full.nodes, full.camera);
  const to = placesOf(focus.nodes, focus.camera);
  /** @param {ReadonlyMap<string, Point>} places @param {readonly string[]} ids @param {number} fade 0 = the token, 1 = the ground */
  const dotsAt = (places, ids, fade) =>
    ids.map((id) => {
      const place = /** @type {Point} */ (places.get(id));
      const colour = mixed(paint.fill(id), paint.ground, fade);
      return {
        id,
        c: { x: place.x * dpr, y: place.y * dpr },
        r: radiusOf(id) * dpr,
        colour,
        fill: colour.join(','),
      };
    });
  /** Production's dot order (R2): fill by fill, each where the full layout first shows it, layout order inside. @param {readonly string[]} ids */
  const painted = (ids) => {
    const drawn = new Set(ids);
    /** @type {Map<string, string[]>} */
    const fills = new Map();
    for (const { id } of scene.layout.nodes) {
      const fill = paint.fill(id).join(',');
      const members = fills.get(fill) ?? [];
      if (drawn.has(id)) members.push(id);
      fills.set(fill, members);
    }
    return [...fills.values()].flat();
  };
  const { zoom } = full.camera;
  const nodeOf = new Map(scene.layout.nodes.map((n) => [n.id, n]));
  const radius = METRICS.radius;
  /** Each label's box under its dot, and in the focus view (`subject`) its subject's block under that. @param {ReadonlyMap<string, Point>} places @param {readonly string[]} ids @param {string | null} [owner] @returns {Box[]} */
  const boxesOf = (places, ids, owner = null) =>
    ids.flatMap((id) => {
      const place = /** @type {Point} */ (places.get(id));
      const node = /** @type {NonNullable<ReturnType<typeof nodeOf.get>>} */ (nodeOf.get(id));
      const block = id === owner ? scene.layout.blocks.find((b) => b.id === id) : undefined;
      const top = place.y + radius + METRICS.labelGap;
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
        left: (place.x - b.W / 2) * dpr,
        right: (place.x + b.W / 2) * dpr,
        top: b.top * dpr,
        bottom: b.bottom * dpr,
      }));
    });
  const everyId = full.nodes.map((n) => n.id);
  const members = focus.nodes.map((n) => n.id);
  const revealed = everyId.filter((id) => (nodeOf.get(id)?.reveal ?? Infinity) <= zoom);
  if (at === 'before')
    return {
      places: from,
      leaving: [],
      dots: dotsAt(from, painted(everyId), 0),
      labels: boxesOf(from, revealed),
    };
  const kept = new Set(members);
  const missing = members.filter((id) => !from.has(id));
  if (missing.length > 0) throw new Error(`the full view draws no ${missing.join(', ')}`);
  const places = new Map(
    members.map((id) => [
      id,
      placeAt(/** @type {Point} */ (from.get(id)), /** @type {Point} */ (to.get(id)), p),
    ]),
  );
  const dots = dotsAt(places, painted(members), 0);
  const still = boxesOf(places, members, subject);
  if (at === 'end') return { places, leaving: [], dots, labels: still };
  return {
    places,
    leaving: dotsAt(from, painted(everyId.filter((id) => !kept.has(id))), eased(p)),
    dots,
    labels: [
      ...boxesOf(
        from,
        revealed.filter((id) => !kept.has(id)),
      ),
      ...still,
    ],
  };
};

/**
 * The frame a move from the full view draws at `at`: `before` = the still view it starts from, `end` = the still
 * focus view, a number = its progress. A focus view of the shipped scene draws only concepts and lines the full view
 * draws, so nothing rises: the rest of the full view fades where it stood under the lines and dots on their way.
 *
 * @param {Move} move
 * @param {'before' | 'end' | number} at
 * @returns {{ groups: Group[], dots: Dot[], labels: Box[] }}
 *   `dots` in paint order, `labels` = the box each drawn label or block may ink
 */
export const moveGold = (move, at) => {
  const { scene, full, focus, dpr, paint } = move;
  const e = eased(progressOf(at));
  const { places, leaving, dots, labels } = moveDots(move, at);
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
  /**
   * The styled primitives of some lines, their concepts at `where`, each at its own offset.
   *
   * @param {ReadonlyMap<string, Point>} where @param {readonly string[]} ids @param {(id: string) => number} bend
   */
  const drawn = (where, ids, bend) => {
    const lines = ids.map(
      (id) => /** @type {NonNullable<ReturnType<typeof lineOf.get>>} */ (lineOf.get(id)),
    );
    const { placed } = expectScene({
      nodes: [...where].map(([id, p]) => ({ id, ...p })),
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
  /** @param {string} name @param {typeof dots} painted @returns {Group[]} */
  const dotGroups = (name, painted) =>
    [...new Set(painted.map((d) => d.fill))].map((fill) => {
      const members = painted.filter((d) => d.fill === fill);
      return {
        name: `${name} ${fill}`,
        colour: members[0]?.colour ?? [],
        prims: members.map((d) => ({ kind: /** @type {const} */ ('disk'), c: d.c, r: d.r })),
      };
    });
  const strip = [...leaving, ...dots].map(({ id, c, r, fill }) => ({ id, c, r, fill }));
  const fanFrom = fansOf(full);
  const bendFrom = (/** @type {string} */ id) => fanFrom.get(id) ?? 0;
  const fanTo = at === 'before' ? fanFrom : fansOf(focus);
  const common = drawn(places, at === 'before' ? full.order : focus.order, (id) => {
    const a = bendFrom(id);
    return a + ((fanTo.get(id) ?? 0) - a) * e;
  });
  const still = [{ name: 'edge', colour: paint.edge, prims: common }, ...dotGroups('dots', dots)];
  if (at === 'before' || at === 'end') return { groups: still, dots: strip, labels };
  const lines = new Set(focus.order);
  return {
    groups: [
      {
        name: 'leaving edge',
        colour: mixed(paint.edge, paint.ground, e),
        prims: drawn(
          placesOf(full.nodes, full.camera),
          full.order.filter((id) => !lines.has(id)),
          bendFrom,
        ),
      },
      ...dotGroups('leaving dots', leaving),
      ...still,
    ],
    dots: strip,
    labels,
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
      if (right > left) mask.fill(1, y * width + left, y * width + right);
  }
  return mask;
};

/** S3's non-vacuity bar, fixed before any timed run: this many pixels, each this many codes off the pre-tap frame. */
export const INK = Object.freeze({ pixels: 4, codes: 16 });

/**
 * The pixels of a frame that can show nothing but a concept's dot: inside its disk by 1 px, under no label box and no
 * dot painted after it; none for a concept the frame does not draw.
 *
 * @param {{ dots: readonly Dot[], mask: Uint8Array, id: string }} frame `dots` in paint order, `mask` = `labelMask`
 * @param {{ width: number, height: number }} size
 * @returns {Generator<number, void>} image indices
 */
const clearPixels = function* ({ dots, mask, id }, { width, height }) {
  const k = dots.findIndex((d) => d.id === id);
  const dot = dots[k];
  if (dot === undefined) return;
  const { c, r } = dot;
  const over = dots.slice(k + 1);
  for (let y = Math.max(0, Math.floor(c.y - r)); y < Math.min(height, c.y + r); y++)
    for (let x = Math.max(0, Math.floor(c.x - r)); x < Math.min(width, c.x + r); x++) {
      const i = y * width + x;
      if (mask[i] === 1 || Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) > r - 1) continue;
      if (over.some((o) => Math.hypot(x + 0.5 - o.c.x, y + 0.5 - o.c.y) <= o.r + 1)) continue;
      yield i;
    }
};

/**
 * The clear pixels of a concept's dot that no dot of its fill stood on before the tap, to 1 px: where that dot shows, it
 * came there. Colour alone cannot say so, since a covered dot uncovered where it stood changes its pixels too.
 *
 * @param {{ dots: readonly Dot[], mask: Uint8Array, id: string }} frame @param {readonly Dot[]} prior the pre-tap frame's dots
 * @param {{ width: number, height: number }} size
 * @returns {Generator<number, void>} image indices
 */
const newPixels = function* (frame, prior, size) {
  const own = frame.dots.find((d) => d.id === frame.id);
  const stood = prior.filter(
    (d) =>
      own !== undefined &&
      d.fill === own.fill &&
      Math.hypot(d.c.x - own.c.x, d.c.y - own.c.y) <= d.r + own.r + 1,
  );
  for (const i of clearPixels(frame, size)) {
    const [x, y] = [(i % size.width) + 0.5, Math.floor(i / size.width) + 0.5];
    if (stood.every((d) => Math.hypot(x - d.c.x, y - d.c.y) > d.r + 1)) yield i;
  }
};

/**
 * S3's non-vacuity: the pixels of a frame that show the subject's dot where it came to (`newPixels`), within 1 code of its
 * fill and at least `INK.codes` off the same pixel of the frame before the tap.
 *
 * @param {Image} image @param {Image} baseline
 * @param {{ dots: readonly Dot[], mask: Uint8Array, id: string, fill: readonly number[], prior: readonly Dot[] }} subject
 */
export const changedInk = (image, baseline, subject) => {
  let n = 0;
  for (const i of newPixels(subject, subject.prior, image)) {
    let off = 0;
    let change = 0;
    for (let c = 0; c < 3; c++) {
      const now = image.rgba[4 * i + c] ?? 0;
      off = Math.max(off, Math.abs(now - (subject.fill[c] ?? 0)));
      change = Math.max(change, Math.abs(now - (baseline.rgba[4 * i + c] ?? 0)));
    }
    if (off <= 1 && change >= INK.codes) n += 1;
  }
  return n;
};

/**
 * S4 + S6: the concept whose motion a frame of the move shows at its progress — the first of `travellers` that shows
 * `INK.pixels` of new ink there (`newPixels`, so at least 2 device px off its place) — or null: a dot that moves unseen
 * never stands for the first response.
 *
 * @param {Move} move @param {{ width: number, height: number }} size device px
 * @param {readonly { id: string, displacement: number }[]} travellers farthest first
 * @returns {(p: number) => { id: string, displacement: number } | null}
 */
export const seenMoving = (move, size, travellers) => {
  const { dots: prior } = moveDots(move, 'before');
  /** One reading a progress: a cell's trials share their view. @type {Map<number, { id: string, displacement: number } | null>} */
  const read = new Map();
  return (p) => {
    const known = read.get(p);
    if (known !== undefined) return known;
    const { leaving, dots, labels } = moveDots(move, p === 1 ? 'end' : p);
    const frame = { dots: [...leaving, ...dots], mask: labelMask(labels, size) };
    const seen =
      travellers.find(
        ({ id }) => [...newPixels({ ...frame, id }, prior, size)].length >= INK.pixels,
      ) ?? null;
    read.set(p, seen);
    return seen;
  };
};
