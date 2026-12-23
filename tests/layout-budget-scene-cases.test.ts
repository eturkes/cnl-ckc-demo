// k3st (2c) whole-scene cases (`.agent/contracts/k3st.md` `## Cases`, `## Grading`): the styled views' subjects
// and scripts on the shipped assets, what each pose leaves to read on every fidelity canvas (no case vacuous), the
// fixed-pose and matched-frame graders, the C0 verdict's instrument bucket, and the script order through `command`
// on a scripted page (`matchedFrame`).
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { beforeEach, describe, expect, it } from 'vitest';
import { ANCHORS, METRICS, focusSets } from '../src/network/geometry.ts';
import { gestureCamera } from '../tools/layout-budget/k3-gesture.mjs';
import { c0Summary, c0Verdict } from '../tools/layout-budget/k3.mjs';
import {
  clearVerdict,
  expectScene,
  fixedPose,
  loadAssets,
  matchedFrame,
  matchedViews,
  subjects,
  viewModel,
  views,
  zoomOf,
} from '../tools/layout-budget/k3-scene.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const scene = loadAssets(ROOT);
// The subjects and views build per case, so a mutant that throws there fails the cases using them, never the collection.
// Each case builds its own: Stryker runs for a mutant the cases that executed its line, so a value held over would leave
// every later case out.
const resets: (() => void)[] = [];
const once = <T>(f: () => T) => {
  let held: { value: T } | undefined;
  resets.push(() => (held = undefined));
  return () => (held ??= { value: f() }).value;
};
beforeEach(() => {
  for (const reset of resets) reset();
});
const named = once(() => subjects(scene));
const list = once(() => views(named()));
const byKey = once(() => new Map(list().map((v) => [v.key, v])));
const sets = new Map(focusSets(scene.network).map((f) => [f.key, f]));
const lineOf = new Map(scene.network.lines.map((l) => [l.id, l]));
const nodeOf = new Map(scene.layout.nodes.map((n) => [n.id, n]));
const rank = new Map(scene.layout.nodes.map((n, i) => [n.id, i]));
const CANVASES = [
  { width: 288, height: 320, dpr: 2 },
  { width: 343, height: 440, dpr: 3 },
  { width: 1152, height: 660, dpr: 1 },
] as const;
const STYLED_KEYS = [
  'kinds-pan',
  'strike-lit',
  'strike-cleared',
  'seq-pose',
  'seq-lit',
  'seq-kind-off',
  'seq-kind-on',
  'seq-kinds-empty',
  'seq-focus',
  'seq-full',
  'seq-restored',
  'drag-lit-held',
  'drag-lit-settled',
  'pinch-lit-held',
  'pinch-lit-settled',
];

type View = ReturnType<typeof views>[number];
type Canvas = { width: number; height: number; dpr: number };
type P = { x: number; y: number };
type Camera = { zoom: number; pan: P };

const viewOf = (key: string): View => {
  const v = byKey().get(key);
  if (v === undefined) throw new Error(`no view ${key}`);
  return v;
};

const commandedOf = (show: View['show']) =>
  show === 'full'
    ? ({ kind: 'full' } as const)
    : ({
        kind: 'focus',
        subject: show.focus.startsWith('concept:') ? show.focus.slice('concept:'.length) : null,
        nodes: scene.layout.focus[show.focus] ?? [],
        lines: (sets.get(show.focus)?.lines ?? []).map((l) => l.id),
      } as const);

/** The page's log of a touch script delivered whole (`TouchStep` → pointer events). */
const deliver = (steps: ReturnType<NonNullable<View['touch']>>) => {
  const log: { type: 'down' | 'move' | 'up'; id: number; x: number; y: number }[] = [];
  const down = new Map<number, P>();
  for (const s of steps) {
    if (s.type === 'touchEnd') {
      for (const [id, p] of down) log.push({ type: 'up', id, ...p });
      down.clear();
      continue;
    }
    for (const p of s.points) {
      log.push({ type: down.has(p.id) ? 'move' : 'down', id: p.id, x: p.x, y: p.y });
      down.set(p.id, { x: p.x, y: p.y });
    }
  }
  return log;
};

/** A view's pose as `command` predicts it: the commanded view's fit, its zoom, then its delivered touch. */
const poseOf = (view: View, canvas: Canvas) => {
  const commanded = commandedOf(view.show);
  const model = viewModel(scene, commanded, canvas);
  let camera: Camera = zoomOf(view, commanded.kind, canvas, model.camera)?.camera ?? model.camera;
  if (view.touch !== undefined)
    camera = gestureCamera(
      camera,
      commanded.kind === 'full'
        ? { minZoom: model.camera.zoom, maxZoom: METRICS.maxZoom }
        : { minZoom: 1, maxZoom: 1 },
      deliver(view.touch(canvas, camera)),
    );
  return {
    model,
    camera,
    // `undefined` = the full view; a focus view's subject or `null` (a rule's).
    subject: commanded.kind === 'focus' ? commanded.subject : undefined,
  };
};

/** The styled gold's placed lines at a pose: the kinds drawn, the lit set, each pair under U3. */
const placedAt = (
  pose: ReturnType<typeof poseOf>,
  dpr: number,
  lit: readonly string[],
  drawn: (kind: string) => boolean = () => true,
) => {
  const lines = pose.model.order
    .map((id) => lineOf.get(id))
    .filter((l) => l !== undefined && drawn(l.kind)) as (typeof scene.network.lines)[number][];
  const g = expectScene({
    nodes: pose.model.nodes,
    lines,
    camera: pose.camera,
    dpr,
    style: { lit: new Set(lit), rank },
  });
  return new Map(
    [...g.pairs.values()].flatMap((p) => {
      const u3 = g.optionsOf(p)[0];
      if (u3 === undefined) throw new Error('a pair with no option');
      return g.placed(p, u3).map((x) => [x.id, x] as const);
    }),
  );
};

/**
 * Whether a device-px point can read as resolved ink: on the canvas and 2 device px clear of every dot, every label
 * that may show and a subject's block — a focus view's labels all, the full view's from 0.1 % below their reveal zoom.
 * A label hangs below its dot as `boxOf` stacks them (`labelGap` under the largest dot's radius), `W` wide; the
 * block below it.
 */
const clearAt = (pose: ReturnType<typeof poseOf>, canvas: Canvas) => {
  const { zoom, pan } = pose.camera;
  const d = canvas.dpr;
  const marks = pose.model.nodes.map((n) => {
    const size = nodeOf.get(n.id);
    if (size === undefined) throw new Error(`no node ${n.id}`);
    const block =
      n.id === pose.subject ? (scene.layout.blocks.find((b) => b.id === n.id) ?? null) : null;
    const s = { x: n.x * zoom + pan.x, y: n.y * zoom + pan.y };
    const r = ((ANCHORS as readonly string[]).includes(n.id) ? METRICS.anchorDot : METRICS.dot) / 2;
    const top = s.y + METRICS.radius + METRICS.labelGap;
    const rect = (w: number, t: number, h: number) => ({
      l: (s.x - w / 2) * d - 2,
      r: (s.x + w / 2) * d + 2,
      t: t * d - 2,
      b: (t + h) * d + 2,
    });
    const shown = pose.subject !== undefined || zoom >= nodeOf.get(n.id)!.reveal * 0.999;
    return {
      c: { x: s.x * d, y: s.y * d },
      r: r * d + 2,
      rects: [
        ...(shown ? [rect(size.W, top, size.H)] : []),
        ...(block === null ? [] : [rect(block.W, top + size.H + METRICS.labelGap, block.H)]),
      ],
    };
  });
  // Each mark filed under every 64-px cell its extent touches, so a point reads only the marks near it.
  const CELL = 64;
  const grid = new Map<string, typeof marks>();
  for (const m of marks) {
    const xs = [m.c.x - m.r, m.c.x + m.r, ...m.rects.flatMap((b) => [b.l, b.r])];
    const ys = [m.c.y - m.r, m.c.y + m.r, ...m.rects.flatMap((b) => [b.t, b.b])];
    for (
      let gx = Math.floor(Math.min(...xs) / CELL);
      gx <= Math.floor(Math.max(...xs) / CELL);
      gx++
    )
      for (
        let gy = Math.floor(Math.min(...ys) / CELL);
        gy <= Math.floor(Math.max(...ys) / CELL);
        gy++
      ) {
        const key = `${String(gx)},${String(gy)}`;
        grid.set(key, [...(grid.get(key) ?? []), m]);
      }
  }
  return (p: P) =>
    p.x >= 2 &&
    p.y >= 2 &&
    p.x <= canvas.width * d - 2 &&
    p.y <= canvas.height * d - 2 &&
    (grid.get(`${String(Math.floor(p.x / CELL))},${String(Math.floor(p.y / CELL))}`) ?? []).every(
      (m) =>
        Math.hypot(p.x - m.c.x, p.y - m.c.y) > m.r &&
        m.rects.every((b) => p.x < b.l || p.x > b.r || p.y < b.t || p.y > b.b),
    );
};

type Prim =
  ReturnType<typeof placedAt> extends Map<string, infer X>
    ? X extends { prims: (infer Q)[] }
      ? Q
      : never
    : never;

/** Points inside a primitive, device px: along a stroke or each curve piece's chord, a disk's centre, a quad's interior. */
const samples = (prim: Prim): P[] => {
  const along = (a: P, b: P) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.5));
    return Array.from({ length: n + 1 }, (_, i) => ({
      x: a.x + ((b.x - a.x) * i) / n,
      y: a.y + ((b.y - a.y) * i) / n,
    }));
  };
  if (prim.kind === 'stroke') return along(prim.a, prim.b);
  if (prim.kind === 'curve') return prim.pieces.flatMap((q) => along(q.a, q.b));
  if (prim.kind === 'disk') return [prim.c];
  const [p0, p1, p2, p3] = prim.p;
  if (p0 === undefined || p1 === undefined || p2 === undefined || p3 === undefined) return [];
  const lerp = (a: P, b: P, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const out: P[] = [];
  for (let u = 0.1; u < 0.95; u += 0.1)
    for (let v = 0.25; v < 0.8; v += 0.25) out.push(lerp(lerp(p0, p1, u), lerp(p3, p2, u), v));
  return out;
};

/** The clear points a shaft must hold to read: a dotted line's disks count one each (3), a dash or solid stroke's every 0.5 px (8). */
const enough = (id: string) => (lineOf.get(id)?.kind === 'supporting' ? 3 : 8);

/** A placed line's shaft (its pattern, no strike, no head) and its strike bars. */
const partsOf = (x: { id: string; prims: Prim[] }) => {
  const struck = lineOf.get(x.id)?.superseded === true;
  return {
    shaft: x.prims.slice(0, struck ? -3 : -1),
    strike: struck ? x.prims.slice(-3, -1) : [],
  };
};

describe('k3st whole-scene subjects and scripts', () => {
  it("SC1 the subjects: a superseded line in the fewest-line view holding every kind, three lines lit there one per kind; C5's mixed two-way fan and its focus view; Y4's fan beside a recommendation line", () => {
    expect(named().strike).toEqual({
      focus: 'concept:opioid-use-disorder',
      line: 'line:489',
      lit: ['line:489', 'line:497', 'line:599'],
    });
    const held = new Set(sets.get(named().strike.focus)?.lines.map((l) => l.id));
    expect(named().strike.lit.every((id) => held.has(id))).toBe(true);
    expect(lineOf.get(named().strike.line)?.superseded).toBe(true);
    expect(named().strike.lit.map((id) => lineOf.get(id)?.kind)).toEqual([
      'implementation',
      'recommendation',
      'supporting',
    ]);
    const fan = named().seq.lines.map((id) => lineOf.get(id));
    const ends = new Set(fan.flatMap((l) => [l?.source, l?.target]));
    expect(ends.size).toBe(2);
    const first = fan[0]?.source;
    const one = fan.filter((l) => l?.source === first).length;
    expect([one >= 2 || fan.length - one >= 2, fan.length - one > 0]).toEqual([true, true]);
    const [stays, hides] = named().seq.lit.map((id) => lineOf.get(id)?.kind);
    expect(named().seq.off).not.toContain(hides);
    expect(named().seq.off).toContain(stays);
    expect(named().seq.every).toEqual(['implementation', 'recommendation', 'supporting']);
    const focus = new Set(sets.get(named().seq.focus)?.lines.map((l) => l.id));
    expect(named().seq.lines.every((id) => focus.has(id))).toBe(true);
    const kinds = new Set(named().kindFan.lines.map((id) => lineOf.get(id)?.kind));
    expect([kinds.has('recommendation'), kinds.size > 1]).toEqual([true, true]);
    expect(named().recommendations.length).toBe(
      scene.network.lines.filter((l) => l.kind === 'recommendation').length,
    );
    expect(() =>
      subjects({
        ...scene,
        network: {
          ...scene.network,
          lines: scene.network.lines.map((l) => ({ ...l, superseded: false })),
        },
      }),
    ).toThrow("the assets lack a superseded line whose concept's view holds every kind");
  });

  it("SC2 the styled views follow the gestures, each posed by a delivered drag or pinch; C5 adds one step a view; the matched frames share the strike view's script", () => {
    expect(
      list()
        .slice(26)
        .map((v) => v.key),
    ).toEqual(STYLED_KEYS);
    for (const key of STYLED_KEYS) expect(viewOf(key).touch, key).toBeDefined();
    const seq = STYLED_KEYS.filter((k) => k.startsWith('seq-')).map(viewOf);
    for (const [i, v] of seq.entries()) {
      const then = v.then ?? [];
      expect(then.length, v.key).toBe(i);
      if (i > 0) expect(then.slice(0, -1), v.key).toEqual(seq[i - 1]?.then ?? []);
    }
    expect(seq.map((v) => v.then?.at(-1) ?? null)).toEqual([
      null,
      { highlight: named().seq.lit },
      { kinds: named().seq.off },
      { kinds: named().seq.every },
      { kinds: [] },
      { show: { focus: named().seq.focus } },
      { show: 'full' },
      { kinds: named().seq.every },
    ]);
    expect(viewOf('kinds-pan').then).toEqual([{ kinds: ['recommendation'] }]);
    expect(viewOf('strike-lit').pre).toEqual([{ highlight: named().strike.lit }]);
    expect(viewOf('strike-cleared').then).toEqual([{ highlight: null }]);
    for (const key of ['drag-lit-held', 'drag-lit-settled', 'pinch-lit-held', 'pinch-lit-settled'])
      expect(viewOf(key).pre, key).toEqual([{ highlight: named().recommendations }]);
    const m = matchedViews(named());
    const canvas = CANVASES[0];
    const fit = poseOf(viewOf('strike-lit'), canvas).model.camera;
    const script = (v: View) => v.touch?.(canvas, fit) ?? null;
    const drag = script(viewOf('strike-lit'));
    for (const v of [m.a, m.again, m.noop, m.cleared]) {
      expect(v.show, v.key).toEqual({ focus: named().strike.focus });
      expect(script(v), v.key).toEqual(drag);
    }
    expect([m.a.pre, m.a.then, m.noop.then, m.cleared.pre, m.cleared.then]).toEqual([
      undefined,
      undefined,
      [{ highlight: null }],
      [{ highlight: named().strike.lit }],
      [{ highlight: null }],
    ]);
    expect([script(m.sticky), script(m.fresh)]).toEqual([null, null]);
    expect([m.sticky.pre, m.sticky.then, m.fresh.pre, m.fresh.then]).toEqual([
      [{ highlight: named().strike.lit }],
      [{ show: { focus: named().strike.focus } }],
      undefined,
      [{ show: { focus: named().strike.focus } }],
    ]);
  });

  it.each(CANVASES.map((c) => [String(c.width), c] as const))(
    "SC3 (%s) no styled case is vacuous: the lit lines and the strike read clear of dots and labels, and a lit line crosses an unlit one in the clear; C5's fan is labelled and re-spreads; Y4's fan reads before and after it moves its recommendation line",
    (tag, canvas) => {
      {
        // The superseded line's view, three lines lit, panned.
        const strike = poseOf(viewOf('strike-lit'), canvas);
        const clear = clearAt(strike, canvas);
        const placed = placedAt(strike, canvas.dpr, named().strike.lit);
        for (const id of named().strike.lit) {
          const x = placed.get(id);
          if (x === undefined) throw new Error(`${tag}: ${id} not placed`);
          const read = partsOf(x).shaft.flatMap(samples).filter(clear).length;
          expect(read, `${tag} ${id} shaft`).toBeGreaterThanOrEqual(enough(id));
        }
        const struck = placed.get(named().strike.line);
        if (struck === undefined) throw new Error('no strike');
        for (const [i, bar] of partsOf(struck).strike.entries())
          expect(
            samples(bar).filter(clear).length,
            `${tag} strike bar ${String(i)}`,
          ).toBeGreaterThanOrEqual(8);

        // C5: the fan at its interior pose, labelled, both lit lines read; switching their kind off re-spreads it.
        const seq = poseOf(viewOf('seq-pose'), canvas);
        const fit = seq.model.camera;
        expect(seq.camera.zoom, tag).toBeGreaterThan(fit.zoom);
        expect(seq.camera.zoom, tag).toBeLessThan(METRICS.maxZoom);
        expect(seq.camera.zoom, tag).toBeGreaterThanOrEqual(named().seq.reveal);
        const seqClear = clearAt(seq, canvas);
        const all = placedAt(seq, canvas.dpr, named().seq.lit);
        for (const id of named().seq.lit) {
          const x = all.get(id);
          if (x === undefined) throw new Error(`${tag}: ${id} not placed`);
          expect(
            partsOf(x).shaft.flatMap(samples).filter(seqClear).length,
            `${tag} ${id}`,
          ).toBeGreaterThanOrEqual(enough(id));
        }
        const off = placedAt(seq, canvas.dpr, named().seq.lit, (k) => named().seq.off.includes(k));
        const [stays, hides] = named().seq.lit;
        expect(off.has(hides ?? ''), tag).toBe(false);
        const moved = (a?: { line: { stroke: Prim } }, b?: { line: { stroke: Prim } }) => {
          const [pa, pb] = [a ? samples(a.line.stroke) : [], b ? samples(b.line.stroke) : []];
          const mid = (ps: P[]) => ps[Math.floor(ps.length / 2)] ?? { x: NaN, y: NaN };
          return Math.hypot(mid(pa).x - mid(pb).x, mid(pa).y - mid(pb).y);
        };
        expect(
          moved(all.get(stays ?? ''), off.get(stays ?? '')),
          `${tag} re-spread`,
        ).toBeGreaterThan(5 * canvas.dpr);

        // Y4: the recommendation line of its fan reads before and after `kinds(['recommendation'])` re-spreads it, and the
        // lines the filter hides read across the view (kind-drawn's witness).
        const kp = poseOf(viewOf('kinds-pan'), canvas);
        const kpClear = clearAt(kp, canvas);
        const every = placedAt(kp, canvas.dpr, []);
        const recOnly = placedAt(kp, canvas.dpr, [], (k) => k === 'recommendation');
        const rec = named().kindFan.lines.filter((id) => lineOf.get(id)?.kind === 'recommendation');
        const readIn = (placed: ReturnType<typeof placedAt>, id: string) => {
          const x = placed.get(id);
          return x === undefined ? 0 : partsOf(x).shaft.flatMap(samples).filter(kpClear).length;
        };
        expect(
          Math.max(...rec.map((id) => readIn(every, id))),
          `${tag} fan before`,
        ).toBeGreaterThanOrEqual(8);
        expect(
          Math.max(...rec.map((id) => readIn(recOnly, id))),
          `${tag} fan after`,
        ).toBeGreaterThanOrEqual(8);
        expect(
          Math.max(...rec.map((id) => moved(every.get(id), recOnly.get(id)))),
          `${tag} kind fan`,
        ).toBeGreaterThan(2 * canvas.dpr);
        const hidden = [...every.keys()].filter((id) => lineOf.get(id)?.kind !== 'recommendation');
        let hiddenRead = 0;
        for (const id of hidden) if ((hiddenRead += readIn(every, id)) >= 40) break;
        expect(hiddenRead, `${tag} hidden kinds`).toBeGreaterThanOrEqual(40);

        // The gestures' highlight: the recommendation lines read at the settled drag.
        const dragged = poseOf(viewOf('drag-lit-settled'), canvas);
        const dClear = clearAt(dragged, canvas);
        const draggedPlaced = placedAt(dragged, canvas.dpr, named().recommendations);
        const lits = [...draggedPlaced.values()].filter((x) => x.lit);
        expect(
          lits.flatMap((x) => partsOf(x).shaft.flatMap(samples)).filter(dClear).length,
          `${tag} drag-lit`,
        ).toBeGreaterThanOrEqual(40);
        // hl-under's witness: a lit (solid) line crossing an unlit one where the crossing reads clear (the first found).
        const onCanvas = (ps: P[]) =>
          ps.filter(
            (_, i, all) =>
              (i % 8 === 0 || i === all.length - 1) &&
              [all[i], all[i - 8] ?? all[i], all[i + 8] ?? all[i]].some(
                (q) =>
                  q !== undefined &&
                  q.x >= 0 &&
                  q.y >= 0 &&
                  q.x <= canvas.width * canvas.dpr &&
                  q.y <= canvas.height * canvas.dpr,
              ),
          );
        const chords = (xs: { line: { stroke: Prim } }[]) =>
          xs.map((x) => onCanvas(samples(x.line.stroke))).filter((ps) => ps.length > 1);
        const unlitChords = chords([...draggedPlaced.values()].filter((x) => !x.lit));
        let crossings = 0;
        search: for (const pa of chords(lits))
          for (const pb of unlitChords)
            for (let i = 1; i < pa.length; i++)
              for (let j = 1; j < pb.length; j++) {
                const [p, q, r, s] = [pa[i - 1], pa[i], pb[j - 1], pb[j]] as [P, P, P, P];
                const det = (q.x - p.x) * (s.y - r.y) - (q.y - p.y) * (s.x - r.x);
                if (det === 0) continue;
                const t = ((r.x - p.x) * (s.y - r.y) - (r.y - p.y) * (s.x - r.x)) / det;
                const u = ((r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x)) / det;
                if (t < 0 || t > 1 || u < 0 || u > 1) continue;
                if (!dClear({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t })) continue;
                crossings += 1;
                break search;
              }
        expect(crossings, `${tag} lit-over-unlit crossings`).toBeGreaterThanOrEqual(1);
      }
    },
  );
});

describe('k3st fixed-pose and matched-frame graders', () => {
  const image = (w: number, h: number, fill: (x: number, y: number) => number[]) => {
    const rgba = new Uint8Array(4 * w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rgba.set(fill(x, y), 4 * (y * w + x));
    return { width: w, height: h, rgba };
  };
  const plain = () => image(40, 30, () => [240, 236, 228, 255]);
  const camera = { zoom: 0.5, pan: { x: 3, y: -4 } };
  const read = (over: Partial<Parameters<typeof fixedPose>[0]> = {}) => ({
    camera,
    sheet: plain(),
    calls: [{ text: 'a', x: 1, y: 2 }],
    image: plain(),
    ...over,
  });
  const dots = [{ c: { x: 20, y: 15 }, r: 6 }];

  it('SC4 a style change at a fixed pose: the camera, the label sheet and calls, and every dot interior unchanged; a line pixel outside the dots is free to change', () => {
    const faults = (...args: Parameters<typeof fixedPose>) => fixedPose(...args).faults;
    expect(fixedPose(read(), read(), dots)).toEqual({
      faults: [],
      // r − 1.5 = 4.5: 2 × (8 + 8 + 8 + 6) pixel centres at |dx| = 0.5, 1.5, 2.5, 3.5.
      dots: 60,
      sheet: 'equal',
      calls: 'equal',
    });
    // An arm with no label sheet apart from its geometry: unmeasured there, never a change.
    expect(fixedPose(read({ sheet: null }), read({ sheet: null }), dots)).toEqual({
      faults: [],
      // r − 1.5 = 4.5: 2 × (8 + 8 + 8 + 6) pixel centres at |dx| = 0.5, 1.5, 2.5, 3.5.
      dots: 60,
      sheet: 'none',
      calls: 'equal',
    });
    expect(faults(read(), read({ sheet: null }), dots)).toEqual([
      'fixed pose: the label sheet appeared, vanished or changed size across a style change',
    ]);
    const lineMoved = image(40, 30, (x, y) =>
      y === 2 && x < 10 ? [20, 20, 20, 255] : [240, 236, 228, 255],
    );
    expect(faults(read(), read({ image: lineMoved }), dots)).toEqual([]);
    expect(faults(read(), read({ camera: { zoom: 0.5, pan: { x: 3.01, y: -4 } } }), dots)).toEqual([
      'fixed pose: the camera moved by 1.00e-2 across a style change',
    ]);
    expect(faults(read(), read({ camera: null }), dots)).toEqual([
      'fixed pose: the arm reports no camera',
    ]);
    const label = image(40, 30, (x, y) =>
      x === 5 && y === 5 ? [0, 0, 0, 255] : [240, 236, 228, 255],
    );
    expect(faults(read(), read({ sheet: label }), dots)).toEqual([
      'fixed pose: 1 label sheet px changed across a style change',
    ]);
    expect(faults(read(), read({ calls: [{ text: 'b', x: 1, y: 2 }] }), dots)).toEqual([
      'fixed pose: the label text calls changed across a style change',
    ]);
    // A pixel 2 px inside the dot's rim changes; one on the rim's 1.5 px band does not count.
    const dot = image(40, 30, (x, y) =>
      (x === 20 && y === 11) || (x === 25 && y === 15) ? [9, 9, 9, 255] : [240, 236, 228, 255],
    );
    expect(faults(read(), read({ image: dot }), dots)).toEqual([
      'fixed pose: 1 dot px changed across a style change',
    ]);
  });

  type Frame = Parameters<typeof clearVerdict>[0]['a'];
  const frame = (key: string, over: Partial<Frame> = {}, shade = 240): Frame => ({
    key,
    rest: 'observed',
    composite: image(8, 6, () => [shade, shade, shade, 255]),
    geometry: image(8, 6, () => [shade, shade, shade, 255]),
    lit: null,
    state: {
      gen: 2,
      style: { highlight: null, kinds: null },
      view: { kind: 'full' },
      arm: 'glref',
      palette: ['#1', '#2', '#3'],
      log: [['down', 1, 2]],
      layers: [
        ['webgl', true],
        ['2d', true],
      ],
      size: [8, 6],
      camera: { zoom: 1, pan: { x: 0, y: 0 } },
    },
    ...over,
  });
  const set = (
    over: Partial<Record<'a' | 'again' | 'noop' | 'cleared' | 'sticky' | 'fresh', Frame>> = {},
  ) => ({
    a: frame('a'),
    again: frame('again'),
    noop: frame('noop'),
    cleared: frame('cleared', { lit: image(8, 6, () => [9, 9, 9, 255]) }),
    sticky: frame('sticky'),
    fresh: frame('fresh'),
    ...over,
  });
  const verdicts = (f: ReturnType<typeof set>) =>
    clearVerdict(f).map((c) => ({
      name: c.name,
      rest: c.rest,
      instrument: c.instrument,
      faults: c.faults,
    }));

  it('SC5 the matched frames: equal frames pass; a residue after the clear and a highlight that survives show fail by name; an unstable instrument reads unresolved, never a fault', () => {
    expect(verdicts(set())).toEqual([
      { name: 'strike-clear', rest: 'observed', instrument: [], faults: [] },
      { name: 'strike-show', rest: 'observed', instrument: [], faults: [] },
    ]);
    const residue = verdicts(
      set({ cleared: frame('cleared', { lit: image(8, 6, () => [9, 9, 9, 255]) }, 239) }),
    );
    expect(residue[0]?.faults).toEqual([
      'hl clear: the cleared frame differs from the frame never highlighted: 48 composite px, 48 G px differ',
    ]);
    expect(residue[0]?.instrument).toEqual([]);
    expect(verdicts(set({ sticky: frame('sticky', {}, 239) }))[1]?.faults).toEqual([
      'show: the highlight survived show: 48 composite px, 48 G px differ',
    ]);
    // A/A, the round trip, the state the compare holds, a capped rest and an unseen highlight leave both cases unresolved.
    const unstable = verdicts(set({ again: frame('again', {}, 239) }));
    expect(unstable.map((c) => c.instrument)).toEqual([
      ['A/A: 48 composite px, 48 G px differ'],
      ['A/A: 48 composite px, 48 G px differ'],
    ]);
    expect(verdicts(set({ noop: frame('noop', {}, 239) }))[0]?.instrument).toEqual([
      'round trip: 48 composite px, 48 G px differ',
    ]);
    const gen = verdicts(
      set({
        cleared: frame('cleared', {
          lit: image(8, 6, () => [9, 9, 9, 255]),
          state: { ...frame('x').state, gen: 3 },
        }),
      }),
    );
    expect(gen[0]?.instrument).toEqual(['clear: the states differ in gen']);
    expect(gen[1]?.instrument).toEqual([]);
    expect(verdicts(set({ cleared: frame('cleared') }))[0]?.instrument).toEqual([
      'clear: the highlight never showed',
    ]);
    const capped = verdicts(set({ fresh: frame('fresh', { rest: 'capped' }) }));
    expect(capped[1]).toEqual({
      name: 'strike-show',
      rest: 'capped',
      instrument: ['rest: fresh capped'],
      faults: [],
    });
    const cameraOff = frame('x').state;
    expect(
      verdicts(
        set({
          fresh: frame('fresh', {
            state: { ...cameraOff, camera: { zoom: 1, pan: { x: 0.5, y: 0 } } },
          }),
        }),
      )[1]?.instrument,
    ).toEqual(['show: the states differ in camera']);
    // The WebGL route lost between two frames: another rasterizer's pixels, never a surviving highlight.
    expect(
      verdicts(
        set({ fresh: frame('fresh', { state: { ...cameraOff, layers: [['2d', true]] } }) }),
      )[1]?.instrument,
    ).toEqual(['show: the states differ in layers']);
    expect(verdicts(set({ fresh: frame('fresh', { geometry: null }) }))[1]?.faults).toEqual([
      'show: the highlight survived show: 0 composite px, every G px differ',
    ]);
  });

  it('SC6 a case whose instrument read unstable leaves the C0 cell inconclusive, named apart from failing ones', () => {
    const cases = [
      { name: 'a', phase: 0, faults: [] as string[] },
      {
        name: 'strike-clear',
        phase: 0,
        faults: ['hl clear: x'],
        instrument: ['A/A: 1 composite px, 0 G px differ'],
      },
    ];
    const r = c0Verdict(cases, 0);
    expect([r.verdict, r.failed.length, r.undecided.length, r.capped.length]).toEqual([
      'inconclusive',
      0,
      0,
      0,
    ]);
    expect(c0Summary(cases, r)).toMatch(
      /^1\/2 cases within K3's bounds; instrument unresolved: strike-clear; unmeasured: /u,
    );
    const failing = c0Verdict([...cases, { name: 'b', phase: 0, faults: ['band edge: x'] }], 0);
    expect([failing.verdict, failing.failed.map((c) => c.name)]).toEqual(['fail', ['b']]);
  });
});

describe('k3st view steps through command (a scripted page)', () => {
  /** A PNG the harness's reader decodes: one filter-0 IDAT, CRCs unread. */
  const png = (w: number, h: number, rgba: Uint8Array) => {
    const raw = Buffer.alloc(h * (1 + 4 * w));
    for (let y = 0; y < h; y++)
      Buffer.from(rgba.subarray(4 * w * y, 4 * w * (y + 1))).copy(raw, y * (1 + 4 * w) + 1);
    const chunk = (type: string, body: Buffer) => {
      const head = Buffer.alloc(8);
      head.writeUInt32BE(body.length);
      head.write(type, 4, 'latin1');
      return Buffer.concat([head, body, Buffer.alloc(4)]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w);
    ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    return Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', ihdr),
      chunk('IDAT', deflateSync(raw)),
      chunk('IEND', Buffer.alloc(0)),
    ]);
  };
  const BOX = { x: 0, y: 0, width: 60, height: 40 };

  /**
   * A page that logs every command; its pixels shade by the highlight it holds. With `shipped`, it draws and waits as
   * the shipped adapter does: `kinds` on a focus view changes no picture and draws nothing (Y4), and a draw awaited
   * after a step that drew none times out.
   */
  const scripted = (
    start: { kinds: string[] | null } = { kinds: null },
    { shipped = false } = {},
  ) => {
    const calls: string[] = [];
    const state = {
      gen: 1,
      marks: 0,
      lit: null as string[] | null,
      kinds: start.kinds,
      view: { kind: 'full' } as unknown,
      down: new Map<number, P>(),
      log: [] as { type: 'down' | 'move' | 'up'; id: number; x: number; y: number }[],
    };
    const draw = () => {
      state.marks += 1;
    };
    const page = {
      evaluate: (fn: unknown, arg?: unknown) => {
        const src = String(fn);
        if (src.includes('__budgetGen'))
          return Promise.resolve({
            gen: state.gen,
            style: { highlight: state.lit, kinds: state.kinds },
            view: state.view,
            ...(src.includes('.canvases') ? { layers: [['webgl', true]] } : {}),
            arm: 'glref',
            palette: [],
            log: state.log.map((e) => [e.type, e.x, e.y]),
          });
        if (src.includes('s.highlight')) {
          const [step] = arg as [{ highlight?: string[] | null; kinds?: string[] }, boolean];
          const before = state.marks;
          if (step.kinds !== undefined) {
            calls.push(`kinds ${step.kinds.join(',')}`);
            state.kinds = step.kinds;
            if (shipped && (state.view as { kind: string }).kind === 'focus')
              return Promise.resolve(before);
          } else {
            calls.push(
              `highlight ${step.highlight === null || step.highlight === undefined ? 'null' : step.highlight.join(',')}`,
            );
            state.lit = step.highlight ?? null;
          }
          draw();
          return Promise.resolve(before);
        }
        if (src.includes('budget.style()'))
          return Promise.resolve({ highlight: state.lit, kinds: state.kinds });
        if (src.includes('showReal') || src.includes('showFocus')) {
          const key = typeof arg === 'string' ? arg : 'full';
          calls.push(`show ${key}`);
          state.gen += 1;
          state.lit = null;
          state.view =
            key === 'full'
              ? { kind: 'full' }
              : {
                  kind: 'focus',
                  subject: key.slice('concept:'.length),
                  nodes: scene.layout.focus[key] ?? [],
                  lines: (sets.get(key)?.lines ?? []).map((l) => l.id),
                };
          draw();
          return Promise.resolve(state.gen);
        }
        if (src.includes('hostBox')) return Promise.resolve(BOX);
        if (src.includes('budget.view()')) return Promise.resolve(state.view);
        if (src.includes('pointerLog')) {
          if (arg === true) state.log = [];
          return Promise.resolve(state.log.map((e) => ({ ...e })));
        }
        if (src.includes('budget.camera()'))
          return Promise.resolve({ zoom: 1, pan: { x: 0, y: 0 } });
        if (src.includes('budget.transfer()')) return Promise.resolve(null);
        if (src.includes('budget.sheet()') || src.includes('labelCalls'))
          return Promise.resolve(src.includes('labelCalls') ? [] : null);
        if (src.includes('hideLabels')) return Promise.resolve(true);
        if (src.includes('paints')) return Promise.resolve(state.marks);
        if (src.includes('drawMarks')) return Promise.resolve(state.marks);
        if (src.includes('filmed(')) return Promise.resolve(null);
        return Promise.resolve(null);
      },
      waitForFunction: (fn: unknown, arg?: unknown) =>
        shipped && String(fn).includes('drawMarks') && state.marks <= Number(arg)
          ? Promise.reject(new Error('no draw followed the step'))
          : Promise.resolve(),
      screenshot: () => {
        const shade = state.lit === null ? 240 : 30;
        return Promise.resolve(
          png(BOX.width, BOX.height, new Uint8Array(4 * BOX.width * BOX.height).fill(shade)),
        );
      },
    };
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      points: { id: number; x: number; y: number }[],
    ) => {
      calls.push(type);
      if (type === 'touchEnd') {
        for (const [id, p] of state.down) state.log.push({ type: 'up', id, ...p });
        state.down.clear();
      } else
        for (const p of points) {
          state.log.push({
            type: state.down.has(p.id) ? 'move' : 'down',
            id: p.id,
            x: p.x,
            y: p.y,
          });
          state.down.set(p.id, { x: p.x, y: p.y });
        }
      draw();
      return Promise.resolve();
    };
    const harness = (arm: string) => ({
      page: page as never,
      dpr: 1,
      arm,
      drawn: () => Promise.resolve(),
      refuse: (message: string): never => {
        throw new Error(message);
      },
      save: () => undefined,
      touch,
      gold: () => [0, 0, 0],
    });
    return { calls, state, harness };
  };
  const touches = (calls: string[]) => calls.filter((c) => c.startsWith('touch')).length;

  it(
    'SC7 on an arm that draws the styles, a highlight runs before the pan and the clear after it, read against the frame before; elsewhere the camera steps run alone',
    { timeout: 20_000 },
    async () => {
      const m = matchedViews(named());
      const glref = scripted();
      const f = await matchedFrame(glref.harness('glref'), scene, m.cleared);
      const lit = named().strike.lit.join(',');
      const n = touches(glref.calls);
      expect(n).toBeGreaterThan(2);
      expect(glref.calls.filter((c) => !c.startsWith('touch'))).toEqual([
        `show ${named().strike.focus}`,
        `highlight ${lit}`,
        'highlight null',
      ]);
      expect(glref.calls.indexOf(`highlight ${lit}`)).toBeLessThan(
        glref.calls.indexOf('touchStart'),
      );
      expect(glref.calls.indexOf('highlight null')).toBeGreaterThan(
        glref.calls.lastIndexOf('touchEnd'),
      );
      expect([f.lit?.rgba[0], f.composite.rgba[0], f.state.style, f.state.layers]).toEqual([
        30,
        240,
        { highlight: null, kinds: null },
        [['webgl', true]],
      ]);
      // The frozen Cytoscape adapter draws no style: no fidelity arm, so outside the registry's styled list.
      const plain = scripted();
      const g = await matchedFrame(plain.harness('cytoscape'), scene, m.cleared);
      expect(plain.calls.filter((c) => !c.startsWith('touch'))).toEqual([
        `show ${named().strike.focus}`,
      ]);
      expect(touches(plain.calls)).toBe(n);
      expect(g.lit).toBeNull();
      expect(g.state.camera).toEqual(f.state.camera);
    },
  );

  it(
    'SC8 a kinds step restores every kind on release; a filter an earlier view left is refused; a show step re-poses the view at its own fit',
    { timeout: 20_000 },
    async () => {
      const page = scripted();
      await matchedFrame(page.harness('glref'), scene, viewOf('kinds-pan'));
      expect(page.calls.filter((c) => !c.startsWith('touch'))).toEqual([
        'show full',
        'kinds recommendation',
        `kinds ${named().seq.every.join(',')}`,
      ]);
      expect(page.calls.indexOf('kinds recommendation')).toBeGreaterThan(
        page.calls.lastIndexOf('touchEnd'),
      );
      await expect(
        matchedFrame(
          scripted({ kinds: ['recommendation'] }).harness('glref'),
          scene,
          viewOf('fit'),
        ),
      ).rejects.toThrow('input: a kinds filter an earlier view left (recommendation)');
      // Unstyled arms never command kinds, so a filter cannot leak there.
      const m = matchedViews(named());
      const sticky = await matchedFrame(scripted().harness('glref'), scene, m.sticky);
      const fit = viewModel(scene, commandedOf({ focus: named().strike.focus }), BOX).camera;
      expect([sticky.state.gen, sticky.state.camera]).toEqual([3, fit]);
    },
  );

  it(
    'SC16 a view that ends on a focus view restores every kind on release without awaiting a draw the adapter never makes',
    { timeout: 20_000 },
    async () => {
      const page = scripted({ kinds: null }, { shipped: true });
      await matchedFrame(page.harness('webgl'), scene, viewOf('seq-focus'));
      const every = `kinds ${named().seq.every.join(',')}`;
      expect(page.calls.at(-1)).toBe(every);
      expect(page.state.kinds).toEqual(named().seq.every);
    },
  );
});

describe("k3st part (6e) consultant-36's specified rows: the scene subjects and scripts", () => {
  type Line = (typeof scene.network.lines)[number];
  type Node = (typeof scene.layout.nodes)[number];
  type Steps = ReturnType<NonNullable<View['touch']>>;
  const base = scene.network.lines[0];
  const first = scene.layout.nodes[0];
  if (base === undefined || first === undefined)
    throw new Error('the assets hold no line or no concept');
  const withLines = (lines: Line[]) => ({ ...scene, network: { ...scene.network, lines } });
  /** Concepts far off the layout, each a copy of the first concept's sizes and reveal. */
  const far = (ids: readonly string[]): Node[] =>
    ids.map((id, i) => ({ ...first, id, x: 1e7 + 1000 * i, y: 1e7 }));
  const synthetic = (id: string, source: string, target: string, kind: Line['kind']): Line => ({
    ...base,
    id,
    source,
    target,
    kind,
    superseded: false,
    occurrences: [],
  });
  /** An independent grouping: each unordered pair of concepts keyed by its two ids as a JSON pair. */
  const groups = (lines: readonly Line[]) => {
    const g = new Map<string, Line[]>();
    for (const l of lines) {
      const key = JSON.stringify([l.source, l.target].sort());
      g.set(key, [...(g.get(key) ?? []), l]);
    }
    return [...g.values()];
  };
  const oneWay = (ls: readonly Line[]) => new Set(ls.map((l) => l.source)).size === 1;
  const ids = (ls: readonly Line[]) => ls.map((l) => l.id);
  const endsOf = (lineIds: readonly string[]) =>
    new Set(
      lineIds.flatMap((id) => {
        const l = lineOf.get(id);
        return l === undefined ? [] : [l.source, l.target];
      }),
    );
  const at = (id: string) => {
    const n = nodeOf.get(id);
    if (n === undefined) throw new Error('no concept ' + id);
    return n;
  };
  const line = (id: string | undefined) => {
    const l = lineOf.get(id ?? '');
    if (l === undefined) throw new Error('no line ' + String(id));
    return l;
  };
  const project = (c: Camera, p: P) => ({ x: p.x * c.zoom + c.pan.x, y: p.y * c.zoom + c.pan.y });
  const inside = (c: { width: number; height: number }, p: P, margin = 0) =>
    p.x >= margin && p.y >= margin && p.x <= c.width - margin && p.y <= c.height - margin;
  const near = (a: P, b: P, tag: string) => {
    expect(a.x, tag + ' x').toBeCloseTo(b.x, 6);
    expect(a.y, tag + ' y').toBeCloseTo(b.y, 6);
  };
  /** The camera a view holds before its touch script: its commanded fit, then its zoom. */
  const startOf = (v: View, canvas: Canvas) => {
    const commanded = commandedOf(v.show);
    const model = viewModel(scene, commanded, canvas);
    return zoomOf(v, commanded.kind, canvas, model.camera)?.camera ?? model.camera;
  };
  const stepsOf = (key: string, canvas: Canvas): Steps => {
    const v = viewOf(key);
    if (v.touch === undefined) throw new Error(key + ' holds no touch script');
    return v.touch(canvas, startOf(v, canvas));
  };
  const spread = (s: Steps[number] | undefined) => {
    const [a, b] = s?.points ?? [];
    return a === undefined || b === undefined ? 0 : Math.hypot(a.x - b.x, a.y - b.y);
  };
  const lastPoint = (steps: Steps) => {
    const p = steps.filter((s) => s.type !== 'touchEnd').at(-1)?.points[0];
    if (p === undefined) throw new Error('a script with no point');
    return p;
  };

  it('SC9 (W1) the in-situ subjects by an independent grouping: the widest one-way pair, the 3/1 pair, a lone isolated arrow, a line entering with both ends out, a subject-null rule; no concatenation of ids forges a pair', () => {
    const all = groups(scene.network.lines);
    const widest = Math.max(...all.filter(oneWay).map((g) => g.length));
    expect(widest).toBe(26);
    expect(all.filter((g) => oneWay(g) && g.length === widest).map(ids)).toContainEqual(
      named().fan26.lines,
    );
    const mixed = all.filter((g) => !oneWay(g));
    const most = Math.max(...mixed.map((g) => g.length));
    const top = mixed.filter((g) => g.length === most);
    expect(top.map(ids)).toEqual([named().fan31.lines]);
    const fan31 = top[0] ?? [];
    const sources = [...new Set(fan31.map((l) => l.source))];
    expect(sources.map((s) => fan31.filter((l) => l.source === s).length).sort()).toEqual([1, 3]);
    // Each subject's place: its pair's first line, ends, middle and chord length.
    for (const sub of [named().fan26, named().fan31, named().arrow, named().entering]) {
      const l = line(sub.lines[0]);
      const [a, b] = [at(l.source), at(l.target)];
      expect(sub.at, l.id).toEqual({
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        length: Math.hypot(b.x - a.x, b.y - a.y),
        source: { x: a.x, y: a.y },
        target: { x: b.x, y: b.y },
      });
    }
    // The arrow: the one line of its pair, every other concept farther from its middle than its own length.
    const isolated = (nodes: readonly Node[], id: string | undefined) => {
      const l = line(id);
      const [a, b] = [at(l.source), at(l.target)];
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      return nodes.every(
        (n) => n.id === l.source || n.id === l.target || Math.hypot(n.x - m.x, n.y - m.y) > length,
      );
    };
    const arrow = named().arrow.lines;
    expect(arrow.length).toBe(1);
    expect(all.find((g) => g.some((l) => l.id === arrow[0]))?.length).toBe(1);
    expect(isolated(scene.layout.nodes, arrow[0])).toBe(true);
    // A spectator concept on its middle: the arrow moves to another lone line, isolated beside the spectator too.
    const spectator = { ...first, id: 'spectator', x: named().arrow.at.x, y: named().arrow.at.y };
    const nodes = [...scene.layout.nodes, spectator];
    const moved = subjects({ ...scene, layout: { ...scene.layout, nodes } }).arrow.lines;
    expect(moved).not.toEqual(arrow);
    expect(moved.length).toBe(1);
    expect(isolated(nodes, moved[0])).toBe(true);
    // The entering line: the one line of its pair, both ends off every canvas, its chord across it.
    const entering = named().entering.lines;
    expect(entering.length).toBe(1);
    expect(all.find((g) => g.some((l) => l.id === entering[0]))?.length).toBe(1);
    for (const canvas of CANVASES) {
      const camera = poseOf(viewOf('entering'), canvas).camera;
      const l = line(entering[0]);
      const [a, b] = [project(camera, at(l.source)), project(camera, at(l.target))];
      expect([inside(canvas, a), inside(canvas, b)], String(canvas.width)).toEqual([false, false]);
      const across = Array.from({ length: 1001 }, (_, i) => ({
        x: a.x + ((b.x - a.x) * i) / 1000,
        y: a.y + ((b.y - a.y) * i) / 1000,
      })).some((p) => inside(canvas, p));
      expect(across, String(canvas.width)).toBe(true);
    }
    // The rule: a rule's focus view, laid out, holding lines, its subject null.
    const rule = named().rule;
    expect(rule.startsWith('rule:')).toBe(true);
    expect(commandedOf({ focus: rule })).toMatchObject({ kind: 'focus', subject: null });
    expect((scene.layout.focus[rule] ?? []).length).toBeGreaterThan(0);
    expect(sets.get(rule)?.lines.length ?? 0).toBeGreaterThan(0);
    // q→rs ×13 and qr→s ×14 spell one id pair when concatenated: merged, they would outrank the 3/1 pair.
    const forged = [
      ...Array.from({ length: 13 }, (_, i) =>
        synthetic('forge:a' + String(i), 'q', 'rs', 'implementation'),
      ),
      ...Array.from({ length: 14 }, (_, i) =>
        synthetic('forge:b' + String(i), 'qr', 's', 'implementation'),
      ),
    ];
    const forgedScene = {
      ...withLines([...scene.network.lines, ...forged]),
      layout: { ...scene.layout, nodes: [...scene.layout.nodes, ...far(['q', 'rs', 'qr', 's'])] },
    };
    const s2 = subjects(forgedScene);
    expect([s2.fan26.lines, s2.fan31.lines]).toEqual([named().fan26.lines, named().fan31.lines]);
    for (const f of [s2.fan26, s2.fan31]) expect(endsOf(f.lines).size).toBe(2);
  });

  it('SC17 (S1) a pair of two lines never stands for the lone arrow or the entering line: ahead of every record, one short and isolated, one longer than every chord; each stands once it holds one line', () => {
    const place = (id: string, x: number): Node => ({ ...first, id, x, y: 1e7 });
    const ends = [place('p', 1e7), place('q', 1e7 + 100), place('r', -1e7), place('s', -1e7 + 1e4)];
    const chords = scene.network.lines.map((l) => {
      const [a, b] = [at(l.source), at(l.target)];
      return Math.hypot(b.x - a.x, b.y - a.y);
    });
    expect(Math.max(...chords)).toBeLessThan(1e4);
    const ahead = (each: readonly string[]) =>
      subjects({
        ...withLines([
          ...each.flatMap((n) => [
            synthetic('short:' + n, 'p', 'q', 'implementation'),
            synthetic('long:' + n, 'r', 's', 'implementation'),
          ]),
          ...scene.network.lines,
        ]),
        layout: { ...scene.layout, nodes: [...ends, ...scene.layout.nodes] },
      });
    const two = ahead(['1', '2']);
    expect([two.arrow, two.entering]).toEqual([named().arrow, named().entering]);
    const one = ahead(['1']);
    expect([one.arrow.lines, one.entering.lines]).toEqual([['short:1'], ['long:1']]);
  });

  it("SC10 (W2) the strike line: the fewest-line view holding every kind, whatever the records' order; a view lacking a kind never stands. C5's pair: the most lines among mixed two-way pairs with two lines one way, a 2+1 pair admitted; its commonest kind hidden", () => {
    const sup = scene.network.lines.filter((l) => l.superseded);
    const rest = scene.network.lines.filter((l) => !l.superseded);
    expect(subjects(withLines([...[...sup].reverse(), ...rest])).strike).toEqual(named().strike);
    const struck = line(named().strike.line);
    const viewOfLine = (l: Line) => (sets.get('concept:' + l.source)?.lines ?? []).map((x) => x.id);
    const held = new Set(viewOfLine(struck));
    for (const kind of ['recommendation', 'supporting']) {
      // The strike view's lines of one kind retagged: that view no longer holds every kind.
      const lines = scene.network.lines.map((l) =>
        held.has(l.id) && l.id !== struck.id && l.kind === kind
          ? { ...l, kind: 'implementation' as const }
          : l,
      );
      const kindOf = new Map(lines.map((l) => [l.id, l.kind]));
      const eligible = (l: Line) =>
        ['recommendation', 'supporting'].every((k) =>
          viewOfLine(l).some((id) => id !== l.id && kindOf.get(id) === k),
        );
      const got = subjects(withLines(lines)).strike;
      const chosen = line(got.line);
      expect([chosen.superseded, eligible(chosen), got.line === struck.id], kind).toEqual([
        true,
        true,
        false,
      ]);
      expect(got.focus).toBe('concept:' + chosen.source);
      const view = viewOfLine(chosen);
      const firstOf = (k: string) => view.find((id) => id !== chosen.id && kindOf.get(id) === k);
      expect(got.lit).toEqual([chosen.id, firstOf('recommendation'), firstOf('supporting')]);
      for (const l of sup)
        if (viewOfLine(l).length < view.length) expect(eligible(l), kind + ' ' + l.id).toBe(false);
    }
    // C5's candidates by the independent grouping.
    const c5 = (lines: readonly Line[]) => {
      const fit = groups(lines).filter((g) => {
        const dirs = [...new Set(g.map((l) => l.source))].map(
          (s) => g.filter((l) => l.source === s).length,
        );
        return (
          dirs.length === 2 && Math.max(...dirs) >= 2 && new Set(g.map((l) => l.kind)).size > 1
        );
      });
      const most = Math.max(...fit.map((g) => g.length));
      return fit.filter((g) => g.length === most).map(ids);
    };
    expect(c5(scene.network.lines)).toEqual([named().seq.lines]);
    // The opioid-therapy|subacute-pain 2+1 pair given a supporting line and placed first: still outranked.
    const pairOf = (a: string, b: string) =>
      scene.network.lines.filter(
        (l) => [l.source, l.target].sort().join('|') === [a, b].sort().join('|'),
      );
    const rival = pairOf('opioid-therapy', 'subacute-pain');
    expect([rival.length, oneWay(rival), new Set(rival.map((l) => l.kind)).size]).toEqual([
      3,
      false,
      1,
    ]);
    const [r0, ...rs] = rival;
    if (r0 === undefined) throw new Error('no rival pair');
    const compete = [
      { ...r0, kind: 'supporting' as const },
      ...rs,
      ...scene.network.lines.filter((l) => !rival.includes(l)),
    ];
    expect(c5(compete)).toEqual([named().seq.lines]);
    expect(subjects(withLines(compete)).seq.lines).toEqual(named().seq.lines);
    // One forward supporting line of the fan dropped: a 2+1 pair, still admitted.
    const fan = named().seq.lines.map(line);
    const fanFirst = fan[0]?.source;
    const dropped = fan.find((l) => l.kind === 'supporting' && l.source === fanFirst);
    if (dropped === undefined) throw new Error('the fan holds no forward supporting line');
    const fewer = scene.network.lines.filter((l) => l.id !== dropped.id);
    const left = named().seq.lines.filter((id) => id !== dropped.id);
    expect(c5(fewer)).toEqual([left]);
    expect(subjects(withLines(fewer)).seq.lines).toEqual(left);
    // Its commonest kind is the one switched off; one line of each lit.
    const counts = new Map<string, number>();
    for (const l of fan) counts.set(l.kind, (counts.get(l.kind) ?? 0) + 1);
    const ranked = [...counts].sort((a, b) => b[1] - a[1]);
    expect((ranked[0]?.[1] ?? 0) > (ranked[1]?.[1] ?? 0)).toBe(true);
    const commonest = ranked[0]?.[0];
    expect(named().seq.off).toEqual(named().seq.every.filter((k) => k !== commonest));
    const [stays, hides] = named().seq.lit.map(line);
    expect([fan.includes(stays as Line), fan.includes(hides as Line)]).toEqual([true, true]);
    expect([stays?.kind === commonest, hides?.kind === commonest]).toEqual([false, true]);
  });

  it("SC11 (W3) Y4's fan: a recommendation line beside the most lines of other kinds; each fan's reveal = its nearer-revealing end's; the reveal subjects; the tallest block's last reading; the recommendation lines by id", () => {
    const score = (g: readonly Line[]) => g.filter((l) => l.kind !== 'recommendation').length;
    const eligible = (g: readonly Line[]) =>
      g.some((l) => l.kind === 'recommendation') && new Set(g.map((l) => l.kind)).size > 1;
    const all = groups(scene.network.lines);
    const fan = all.find((g) => ids(g).join() === named().kindFan.lines.join());
    if (fan === undefined) throw new Error("Y4's fan is no pair of the network");
    expect([eligible(fan), score(fan)]).toEqual([
      true,
      Math.max(...all.filter(eligible).map(score)),
    ]);
    // Synthetic pairs first: 1 + 1, then 1 recommendation beside 4 others, a 5-line pair with no
    // recommendation, a pair of recommendations alone.
    const make = (tag: string, s: string, t: string, kinds: Line['kind'][]) =>
      kinds.map((k, i) => synthetic(tag + ':' + String(i), s, t, k));
    const four = make('four', 'kc', 'kd', [
      'recommendation',
      'implementation',
      'supporting',
      'implementation',
      'supporting',
    ]);
    const decoys = [
      ...make('one', 'ka', 'kb', ['recommendation', 'implementation']),
      ...four,
      ...make('none', 'ke', 'kf', [
        'implementation',
        'supporting',
        'implementation',
        'supporting',
        'implementation',
      ]),
      ...make(
        'recs',
        'kg',
        'kh',
        Array.from({ length: 6 }, (): Line['kind'] => 'recommendation'),
      ),
    ];
    const decoyScene = {
      ...withLines([...decoys, ...scene.network.lines]),
      layout: {
        ...scene.layout,
        nodes: [...scene.layout.nodes, ...far(['ka', 'kb', 'kc', 'kd', 'ke', 'kf', 'kg', 'kh'])],
      },
    };
    expect(subjects(decoyScene).kindFan.lines).toEqual(ids(four));
    // A fan's reveal: from it on, one end's label shows.
    for (const sub of [named().kindFan, named().seq]) {
      const l = line(sub.lines[0]);
      expect(sub.reveal, l.id).toBe(Math.min(at(l.source).reveal, at(l.target).reveal));
    }
    // The reveal subjects: each reachable below the maximum zoom, no other reveal zoom within 0.1 % of
    // its own, ascending; every concept whose reveal zoom stands 1 % from every other one listed.
    const reveals = named().reveals;
    expect(reveals.map((r) => r.reveal)).toEqual(
      reveals.map((r) => r.reveal).sort((a, b) => a - b),
    );
    for (const r of reveals) {
      const n = at(r.id);
      expect(r).toEqual({ id: n.id, x: n.x, y: n.y, reveal: n.reveal });
      expect(r.reveal * 1.001, r.id).toBeLessThanOrEqual(METRICS.maxZoom);
      const between = scene.layout.nodes.filter(
        (m) => m.reveal !== r.reveal && m.reveal > r.reveal * 0.999 && m.reveal < r.reveal * 1.001,
      );
      expect(
        between.map((m) => m.id),
        r.id,
      ).toEqual([]);
    }
    const listed = new Set(reveals.map((r) => r.id));
    const apart = scene.layout.nodes.filter(
      (n) =>
        n.reveal * 1.001 <= METRICS.maxZoom &&
        scene.layout.nodes.every(
          (m) => m.reveal === n.reveal || Math.abs(m.reveal / n.reveal - 1) >= 0.01,
        ),
    );
    expect(apart.length).toBeGreaterThan(0);
    expect(apart.filter((n) => !listed.has(n.id)).map((n) => n.id)).toEqual([]);
    // The tallest block, alone at its height: its end below its concept in that concept's view.
    const [tall, next] = [...scene.layout.blocks].sort((a, b) => b.H - a.H);
    if (tall === undefined || next === undefined) throw new Error('fewer than two blocks');
    expect(tall.H).toBeGreaterThan(next.H);
    const place = (scene.layout.focus['concept:' + tall.id] ?? []).find(([id]) => id === tall.id);
    if (place === undefined) throw new Error('the tallest block has no place in its view');
    expect(named().block).toEqual({
      focus: 'concept:' + tall.id,
      bottom:
        place[2] + METRICS.radius + METRICS.labelGap + at(tall.id).H + METRICS.labelGap + tall.H,
    });
    expect(named().recommendations).toEqual(
      scene.network.lines.filter((l) => l.kind === 'recommendation').map((l) => l.id),
    );
  });

  it.each(CANVASES.map((c) => [String(c.width), c] as const))(
    'SC12 (%s) (W4, W7) each zoom lands its model point: the anchor keeps its fit point at zoom 1; a subject lands on the centre or its tip on the canvas; C5 and Y4 centre their fans, an end labelled on the canvas; Y4 at the larger of six fits and its reveal',
    (tag, canvas) => {
      const fit = viewModel(scene, { kind: 'full' }, canvas).camera;
      const anchor = at(ANCHORS[0] ?? '');
      const z1 = poseOf(viewOf('zoom1-anchor'), canvas).camera;
      expect(z1.zoom, tag).toBe(1);
      near(project(z1, anchor), project(fit, anchor), tag + ' anchor');
      // A synthetic fit and an anchor off the axis move every term of the landing.
      const synth = { zoom: 0.25, pan: { x: 44, y: 60 } };
      const moved = { x: -4901, y: 37 };
      const s2 = {
        ...named(),
        anchor: { ...named().anchor, at: { ...named().anchor.at, ...moved } },
      };
      const v2 = views(s2).find((v) => v.key === 'zoom1-anchor');
      if (v2 === undefined) throw new Error('no zoom1-anchor view');
      const landed = zoomOf(v2, 'full', canvas, synth)?.camera;
      if (landed === undefined) throw new Error('zoom1-anchor holds no zoom');
      near(project(landed, moved), project(synth, moved), tag + ' synthetic anchor');
      const centre = { x: canvas.width / 2, y: canvas.height / 2 };
      for (const [key, sub] of [
        ['fan26-mid', named().fan26],
        ['arrow', named().arrow],
        ['entering', named().entering],
      ] as const) {
        const camera = poseOf(viewOf(key), canvas).camera;
        expect(camera.zoom, tag + ' ' + key).toBe(1);
        near(project(camera, sub.at), centre, tag + ' ' + key);
      }
      for (const [key, tip] of [
        ['fan26-head', named().fan26.at.target],
        ['fan31-head', named().fan31.at.target],
        ['fan31-tail', named().fan31.at.source],
        ['arrow', named().arrow.at.target],
      ] as const) {
        const camera = poseOf(viewOf(key), canvas).camera;
        expect(camera.zoom, tag + ' ' + key).toBe(1);
        const p = project(camera, tip);
        expect([Number.isFinite(p.x), Number.isFinite(p.y)], tag + ' ' + key).toEqual([true, true]);
        expect(inside(canvas, p, 8), tag + ' ' + key + ' tip').toBe(true);
      }
      for (const [key, sub] of [
        ['seq-pose', named().seq],
        ['kinds-pan', named().kindFan],
      ] as const) {
        const v = viewOf(key);
        near(project(startOf(v, canvas), sub.at), centre, tag + ' ' + key + ' centred');
        const camera = poseOf(v, canvas).camera;
        const l = line(sub.lines[0]);
        const shown = [at(l.source), at(l.target)].filter(
          (n) => camera.zoom >= n.reveal && inside(canvas, project(camera, n)),
        );
        expect(shown.length, tag + ' ' + key + ' labelled end').toBeGreaterThan(0);
      }
      const kl = line(named().kindFan.lines[0]);
      expect(startOf(viewOf('kinds-pan'), canvas).zoom, tag).toBeCloseTo(
        Math.min(
          METRICS.maxZoom,
          Math.max(6 * fit.zoom, 1.01 * Math.min(at(kl.source).reveal, at(kl.target).reveal)),
        ),
        12,
      );
    },
  );

  it.each(CANVASES.map((c) => [String(c.width), c] as const))(
    'SC13 (%s) (W4, W5, W6) the gestures as delivered: one finger drags off-centre by fractional px and reverses past its start; a pinch out, back in, and past the fit stops at the fit; a lone reveal crossed both ways; the block reached; each settled twin = its held script lifted',
    (tag, canvas) => {
      const roster = [
        'drag-held',
        'drag-back-held',
        'drag-settled',
        'pinch-out-held',
        'pinch-in-held',
        'pinch-settled',
        'pinch-floor-settled',
        'reveal-above-held',
        'reveal-below-held',
        'block-pan-held',
        'block-pan-settled',
        'resize',
        'refocus',
      ];
      const keys = list().map((v) => v.key);
      expect(new Set(keys).size).toBe(keys.length);
      expect(roster.filter((k) => !keys.includes(k))).toEqual([]);
      const pointers = (steps: Steps) =>
        new Set(steps.flatMap((s) => s.points.map((p) => p.id))).size;
      for (const key of keys.filter((k) => viewOf(k).touch !== undefined)) {
        const steps = stepsOf(key, canvas);
        const finite = steps.every((s) =>
          s.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
        );
        expect([finite, steps.length > 1], tag + ' ' + key).toEqual([true, true]);
        // Every script opens with its pointers down and keeps them on the canvas.
        expect([steps[0]?.type, (steps[0]?.points ?? []).length > 0], tag + ' ' + key).toEqual([
          'touchStart',
          true,
        ]);
        expect(
          steps.flatMap((s) => s.points).filter((p) => !inside(canvas, p, 1)),
          tag + ' ' + key,
        ).toEqual([]);
        const lifted = steps.at(-1)?.type === 'touchEnd';
        expect(lifted, tag + ' ' + key).toBe(!key.endsWith('-held'));
      }
      for (const [held, settled] of [
        ['drag-held', 'drag-settled'],
        ['pinch-in-held', 'pinch-settled'],
        ['block-pan-held', 'block-pan-settled'],
        ['drag-lit-held', 'drag-lit-settled'],
        ['pinch-lit-held', 'pinch-lit-settled'],
      ] as const) {
        expect(stepsOf(settled, canvas), tag + ' ' + settled).toEqual([
          ...stepsOf(held, canvas),
          { type: 'touchEnd', points: [] },
        ]);
        expect(poseOf(viewOf(settled), canvas).camera).toEqual(poseOf(viewOf(held), canvas).camera);
      }
      // The lit gestures replay the plain ones.
      expect(stepsOf('drag-lit-held', canvas)).toEqual(stepsOf('drag-held', canvas));
      expect(stepsOf('pinch-lit-held', canvas)).toEqual(stepsOf('pinch-in-held', canvas));
      // The drag: one finger, off the centre, fractional, past the slop; then back past its start.
      const out = stepsOf('drag-held', canvas);
      const back = stepsOf('drag-back-held', canvas);
      expect(pointers(out)).toBe(1);
      const start = out[0]?.points[0];
      if (start === undefined) throw new Error('a drag with no start');
      expect(start.x !== canvas.width / 2 || start.y !== canvas.height / 2).toBe(true);
      const there = lastPoint(out);
      expect(
        out
          .slice(1)
          .some((s) => s.points.some((p) => !Number.isInteger(p.x) || !Number.isInteger(p.y))),
      ).toBe(true);
      expect(Math.hypot(there.x - start.x, there.y - start.y)).toBeGreaterThan(6);
      expect(back.slice(0, out.length)).toEqual(out);
      const end = lastPoint(back);
      expect(
        (end.x - start.x) * (there.x - start.x) + (end.y - start.y) * (there.y - start.y),
        tag,
      ).toBeLessThan(0);
      const dragStart = startOf(viewOf('drag-held'), canvas);
      expect(poseOf(viewOf('drag-held'), canvas).camera.pan).not.toEqual(dragStart.pan);
      expect(viewOf('resize').show).toBe('full');
      // The pinches: two pointers; out widens and zooms in, in narrows it back, the floor clamps at the fit.
      const fit = viewModel(scene, { kind: 'full' }, canvas).camera;
      const pOut = stepsOf('pinch-out-held', canvas);
      const pIn = stepsOf('pinch-in-held', canvas);
      expect([pointers(pOut), pointers(pIn)]).toEqual([2, 2]);
      expect(spread(pOut.at(-1))).toBeGreaterThan(spread(pOut[0]));
      expect(pIn.slice(0, pOut.length)).toEqual(pOut);
      expect(spread(pIn.at(-1))).toBeLessThan(spread(pOut.at(-1)));
      const zOut = poseOf(viewOf('pinch-out-held'), canvas).camera.zoom;
      const zIn = poseOf(viewOf('pinch-in-held'), canvas).camera.zoom;
      expect([zOut > fit.zoom, zIn < zOut]).toEqual([true, true]);
      const floor = stepsOf('pinch-floor-settled', canvas).filter((s) => s.type !== 'touchEnd');
      expect(spread(floor.at(-1)) / spread(floor[0])).toBeLessThan(1);
      const floored = poseOf(viewOf('pinch-floor-settled'), canvas).camera;
      expect(floored.zoom).toBe(fit.zoom);
      expect(floored.pan).not.toEqual(fit.pan);
      // The reveal pinches: about one listed reveal, ending above it, then below it; no other reveal between.
      const above = stepsOf('reveal-above-held', canvas);
      const below = stepsOf('reveal-below-held', canvas);
      expect([pointers(above), pointers(below)]).toEqual([2, 2]);
      expect(below.slice(0, above.length)).toEqual(above);
      const [p0, p1] = above[0]?.points ?? [];
      if (p0 === undefined || p1 === undefined) throw new Error('a pinch with one pointer');
      const mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
      const subject = named().reveals.find(
        (r) => Math.hypot(project(fit, r).x - mid.x, project(fit, r).y - mid.y) < 1e-6,
      );
      if (subject === undefined) throw new Error(tag + ': the pinch is about no reveal subject');
      const zA = poseOf(viewOf('reveal-above-held'), canvas).camera.zoom;
      const zB = poseOf(viewOf('reveal-below-held'), canvas).camera.zoom;
      expect([zA > subject.reveal, zB < subject.reveal], tag).toEqual([true, true]);
      const flipped = scene.layout.nodes.filter((n) => n.reveal > zB && n.reveal <= zA);
      expect(
        flipped.every((n) => n.reveal === subject.reveal),
        tag,
      ).toBe(true);
      // The block: one finger brings its last reading onto the canvas.
      const block = stepsOf('block-pan-held', canvas);
      expect(pointers(block)).toBe(1);
      const panned = poseOf(viewOf('block-pan-held'), canvas).camera;
      expect(panned.pan).not.toEqual(startOf(viewOf('block-pan-held'), canvas).pan);
      const bottom = named().block.bottom * panned.zoom + panned.pan.y;
      expect([bottom > 0, bottom <= canvas.height], tag + ' block').toEqual([true, true]);
      // The resize: positive, a size of its own, a fit of its own; the refocus: a concept's view, then the full one.
      const resize = viewOf('resize').resize;
      if (resize === undefined) throw new Error('the resize view resizes nothing');
      const r = resize(canvas);
      expect([
        r.width > 0,
        r.height > 0,
        r.width !== canvas.width || r.height !== canvas.height,
      ]).toEqual([true, true, true]);
      expect(viewModel(scene, { kind: 'full' }, r).camera).not.toEqual(fit);
      const before = viewOf('refocus').before;
      expect([
        viewOf('refocus').show,
        before !== undefined && before.focus in scene.layout.focus,
      ]).toEqual(['full', true]);
    },
  );

  it('SC14 (W5, W7) synthetic poses: a pinch about a lone reveal ends 0.1 % above it and, reversed, 0.1 % below; a too-near, too-far or off-centre reveal is passed over; the block pan reaches a last reading below the canvas; kinds-pan zooms to the larger of six fits and its reveal', () => {
    const c = { width: 288, height: 320 };
    const fit = { zoom: 0.25, pan: { x: 44, y: 60 } };
    const trial = { id: 'trial', x: 400, y: 400, reveal: 0.375 };
    const s2 = {
      ...named(),
      reveals: [
        { id: 'beyond', x: 400, y: 400, reveal: 0.6 },
        { id: 'near', x: 400, y: 400, reveal: 0.26 },
        { id: 'aside', x: 10, y: 400, reveal: 0.3 },
        trial,
      ],
    };
    const posed = (key: string) => {
      const v = views(s2).find((x) => x.key === key);
      if (v?.touch === undefined) throw new Error('no ' + key);
      const steps = v.touch(c, fit);
      const log = deliver(steps);
      return {
        steps,
        log,
        camera: gestureCamera(fit, { minZoom: fit.zoom, maxZoom: METRICS.maxZoom }, log),
      };
    };
    for (const [key, expected] of [
      ['reveal-above-held', 0.375375],
      ['reveal-below-held', 0.374625],
    ] as const) {
      const p = posed(key);
      const flat = p.steps.filter((s) => s.type !== 'touchEnd');
      expect(fit.zoom * (spread(flat.at(-1)) / spread(flat[0])), key).toBeCloseTo(expected, 12);
      expect(p.camera.zoom, key).toBeCloseTo(expected, 12);
      near(project(p.camera, trial), { x: 144, y: 160 }, key);
      expect(
        [p.log.some((e) => e.type === 'up'), new Set(p.log.map((e) => e.id)).size],
        key,
      ).toEqual([false, 2]);
    }
    // The block: below the canvas at a pan of 80, on it after the drag.
    const camera = { zoom: 1, pan: { x: 0, y: 80 } };
    const touch = viewOf('block-pan-held').touch;
    if (touch === undefined) throw new Error('the block view holds no pan');
    const log = deliver(touch(c, camera));
    expect(new Set(log.map((e) => e.id)).size).toBe(1);
    const after = gestureCamera(camera, { minZoom: 1, maxZoom: 1 }, log);
    const bottom = named().block.bottom;
    expect(bottom + camera.pan.y).toBeGreaterThan(c.height);
    expect([bottom + after.pan.y > 0, bottom + after.pan.y <= c.height]).toEqual([true, true]);
    // kinds-pan: max(6 × fit, its reveal × 1.01).
    const kp = (reveal: number) =>
      views({ ...named(), kindFan: { ...named().kindFan, reveal } })
        .find((v) => v.key === 'kinds-pan')
        ?.zoom?.(0.05);
    expect(kp(0.4)).toBeCloseTo(0.404, 12);
    expect(kp(0.01)).toBeCloseTo(0.3, 12);
  });

  it("SC18 (W1–W3) decoys in every order: a wider pair running both ways is no one-way fan; a concept on the arrow's chord bars it; a struck line of a lit kind stands beside two others; the commonest kind goes, listed first or last; a label revealed at the maximum zoom alone is no reveal subject", () => {
    const mixed = Array.from({ length: 27 }, (_, i) => {
      const [s, t] = i === 0 ? ['y', 'x'] : ['x', 'y'];
      return synthetic('both:' + String(i), s ?? '', t ?? '', 'implementation');
    });
    const wide = {
      ...withLines([...mixed, ...scene.network.lines]),
      layout: { ...scene.layout, nodes: [...scene.layout.nodes, ...far(['x', 'y'])] },
    };
    expect([subjects(wide).fan26.lines, subjects(wide).fan31.lines]).toEqual([
      named().fan26.lines,
      ids(mixed),
    ]);

    const { at: chord, lines: arrow } = named().arrow;
    const bystander = {
      ...first,
      id: 'bystander',
      x: chord.x + 0.45 * (chord.target.x - chord.source.x),
      y: chord.y + 0.45 * (chord.target.y - chord.source.y),
    };
    const barred = subjects({
      ...scene,
      layout: { ...scene.layout, nodes: [...scene.layout.nodes, bystander] },
    }).arrow;
    expect(barred.lines).not.toEqual(arrow);

    const struck = line(named().strike.line);
    for (const kind of ['recommendation', 'supporting'] as const) {
      const same = subjects(
        withLines([{ ...struck, kind }, ...scene.network.lines.filter((l) => l.id !== struck.id)]),
      ).strike;
      expect([same.line, new Set(same.lit).size, same.lit[0]], kind).toEqual([
        struck.id,
        3,
        struck.id,
      ]);
    }

    const fan = named().seq.lines.map(line);
    const others = scene.network.lines.filter((l) => !fan.includes(l));
    const lone = fan.filter(
      (l) => l.kind === fan.find((x) => fan.filter((y) => y.kind === x.kind).length === 1)?.kind,
    );
    expect([fan.length, lone.length]).toEqual([4, 1]);
    const most = fan.filter((l) => !lone.includes(l));
    for (const order of [
      [...lone, ...most],
      [...most, ...lone],
    ])
      expect(subjects(withLines([...order, ...others])).seq.off, ids(order).join()).toEqual(
        named().seq.every.filter((k) => k !== most[0]?.kind),
      );

    const top = { ...first, id: 'top', x: 1e7, y: 1e7, reveal: METRICS.maxZoom };
    const under = scene.layout.nodes.map((n) => (n.reveal > 0.99 ? { ...n, reveal: 0.9 } : n));
    const last = subjects({
      ...scene,
      layout: { ...scene.layout, nodes: [...under, top] },
    }).reveals;
    expect([last.length > 0, last.some((r) => r.id === 'top')]).toEqual([true, false]);
  });

  it("SC15 (W7, W8) the named views: zoom1.25 and zoom1.6-off off the fit and off zoom 1, the latter off the centre and clipping a patterned line; three distinct focus views, the rule's subject-null; each subject view names its subject and tips. The matched frames: six distinct roles. R6's pairs: one per unordered pair of concepts, a 3/1 pair's eight fans", () => {
    for (const canvas of CANVASES) {
      const fit = viewModel(scene, { kind: 'full' }, canvas).camera;
      const tag = String(canvas.width);
      const z125 = poseOf(viewOf('zoom1.25'), canvas).camera;
      expect(z125.zoom, tag).toBeCloseTo(1.25 * fit.zoom, 12);
      const z16 = zoomOf(viewOf('zoom1.6-off'), 'full', canvas, fit);
      if (z16 === null) throw new Error('zoom1.6-off holds no zoom');
      expect(z16.zoom, tag).toBeCloseTo(1.6 * fit.zoom, 12);
      expect([
        z16.zoom !== 1,
        z16.point.x !== canvas.width / 2 || z16.point.y !== canvas.height / 2,
      ]).toEqual([true, true]);
      const clipped = scene.network.lines.filter(
        (l) =>
          l.kind !== 'recommendation' &&
          inside(canvas, project(z16.camera, at(l.source))) !==
            inside(canvas, project(z16.camera, at(l.target))),
      );
      expect(clipped.length, tag).toBeGreaterThan(0);
    }
    expect(
      list()
        .filter((v) => v.zoom !== undefined)
        .map((v) => [v.key, v.show]),
    ).toEqual(
      list()
        .filter((v) => v.zoom !== undefined)
        .map((v) => [v.key, 'full']),
    );
    expect(viewOf('fit').show).toBe('full');
    const focus = ['focus-acute', 'focus-opioid', 'focus-rule'].map((k) => viewOf(k).show);
    expect(focus).toEqual([
      { focus: 'concept:acute-pain' },
      { focus: 'concept:opioid-therapy' },
      { focus: named().rule },
    ]);
    for (const show of focus) {
      if (show === 'full') throw new Error('a focus view shows the full network');
      expect(show.focus in scene.layout.focus, show.focus).toBe(true);
    }
    expect(commandedOf(viewOf('focus-rule').show)).toMatchObject({ subject: null });
    const roles = ['fan26-head', 'fan26-mid', 'fan31-head', 'fan31-tail', 'arrow', 'entering'].map(
      (k) => {
        const v = viewOf(k);
        return [k, v.subject, v.tips ?? null, v.slabs ?? null];
      },
    );
    expect(roles).toEqual([
      ['fan26-head', 'fan26', 1, null],
      ['fan26-mid', 'fan26', null, null],
      ['fan31-head', 'fan31', 1, null],
      ['fan31-tail', 'fan31', 1, 0],
      ['arrow', 'arrow', 1, null],
      ['entering', 'entering', null, null],
    ]);
    const m = matchedViews(named());
    const keys = Object.values(m).map((v) => v.key);
    expect(Object.keys(m).sort()).toEqual(['a', 'again', 'cleared', 'fresh', 'noop', 'sticky']);
    expect([new Set(keys).size, keys.every((k) => k.length > 0)]).toEqual([6, true]);
    // R6's pairs over a synthetic scene: a→b ×3 beside b→a, a→c, and a→bc beside ab→c (one id string concatenated).
    const node = (id: string, x: number, y: number) => ({ id, x, y });
    const ln = (id: string, source: string, target: string) => ({
      id,
      source,
      target,
      kind: 'implementation',
      superseded: false,
    });
    const g = expectScene({
      nodes: [
        node('a', 0, 0),
        node('b', 100, 0),
        node('c', 200, 0),
        node('bc', 0, 100),
        node('ab', 100, 100),
      ],
      lines: [
        ln('f0', 'a', 'b'),
        ln('f1', 'a', 'b'),
        ln('f2', 'a', 'b'),
        ln('r0', 'b', 'a'),
        ln('t', 'a', 'c'),
        ln('x', 'a', 'bc'),
        ln('y', 'ab', 'c'),
      ],
      camera: { zoom: 1, pan: { x: 0, y: 0 } },
      dpr: 1,
      style: null,
    });
    const pairs = [...g.pairs.values()];
    expect(pairs.map((p) => [p.first, p.forward, p.reverse])).toEqual([
      ['a', ['f0', 'f1', 'f2'], ['r0']],
      ['a', ['t'], []],
      ['a', ['x'], []],
      ['ab', ['y'], []],
    ]);
    expect(pairs.map((p) => g.optionsOf(p).length)).toEqual([8, 1, 1, 1]);
  });
});
