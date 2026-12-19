// k3st (2c) whole-scene cases (`.agent/contracts/k3st.md` `## Cases`, `## Grading`): the styled views' subjects
// and scripts on the shipped assets, what each pose leaves to read on every fidelity canvas (no case vacuous), the
// fixed-pose and matched-frame graders, the C0 verdict's instrument bucket, and the script order through `command`
// on a scripted page (`matchedFrame`).
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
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
const once = <T>(f: () => T) => {
  let held: { value: T } | undefined;
  return () => (held ??= { value: f() }).value;
};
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

  /** A page that logs every command; its pixels shade by the highlight it holds. */
  const scripted = (start: { kinds: string[] | null } = { kinds: null }) => {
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
      waitForFunction: () => Promise.resolve(),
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
      expect([f.lit?.rgba[0], f.composite.rgba[0], f.state.style]).toEqual([
        30,
        240,
        { highlight: null, kinds: null },
      ]);
      const canvas = scripted();
      const g = await matchedFrame(canvas.harness('canvas'), scene, m.cleared);
      expect(canvas.calls.filter((c) => !c.startsWith('touch'))).toEqual([
        `show ${named().strike.focus}`,
      ]);
      expect(touches(canvas.calls)).toBe(n);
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
});
