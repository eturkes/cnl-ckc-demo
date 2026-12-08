// k3s (`.agent/contracts/k3s.md`): the one-surface label checker's pure readings — how the host shows its
// canvases (S3), the label transfer a one-surface arm's page recorded (S1) and the screen against the
// geometry tapped just before the label composite (S2).
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  geometryMotionFaults,
  inMotion,
  isOneSurface,
  tapFaults,
  topologyFaults,
  topologyOf,
  transferFaults,
} from '../tools/layout-budget/k3-labels.mjs';
import { holds } from './support/property';

type Kind = '2d' | 'webgl' | 'other';
const canvas = (kind: Kind, visible = true) => ({ kind, visible });

describe('k3s S3 the host topology reads visible canvases alone', () => {
  it('T1 one visible WebGL canvas is one-surface, an invisible 2D canvas beside it no layer', () => {
    expect(topologyOf([canvas('webgl')])).toEqual({ topology: 'one-surface', labels: -1 });
    expect(topologyOf([canvas('webgl'), canvas('2d', false)])).toEqual({
      topology: 'one-surface',
      labels: -1,
    });
  });

  it('T2 the sole visible 2D canvas beside another visible canvas is the label layer', () => {
    expect(topologyOf([canvas('webgl'), canvas('2d')])).toEqual({
      topology: 'two-layer',
      labels: 1,
    });
    expect(topologyOf([canvas('webgl'), canvas('webgl'), canvas('2d')])).toEqual({
      topology: 'two-layer',
      labels: 2,
    });
    expect(topologyOf([canvas('2d'), canvas('webgl', false), canvas('webgl')])).toEqual({
      topology: 'two-layer',
      labels: 0,
    });
  });

  it('T3 one visible 2D canvas is single-2d; two visible 2D canvases, none, or one of no known kind is no topology', () => {
    expect(topologyOf([canvas('2d')])).toEqual({ topology: 'single-2d', labels: -1 });
    expect(topologyOf([canvas('webgl', false), canvas('2d')])).toEqual({
      topology: 'single-2d',
      labels: -1,
    });
    expect(topologyOf([canvas('webgl'), canvas('2d'), canvas('2d')])).toEqual({
      topology: 'other',
      labels: -1,
    });
    expect(topologyOf([])).toEqual({ topology: 'other', labels: -1 });
    expect(topologyOf([canvas('webgl', false)])).toEqual({ topology: 'other', labels: -1 });
    expect(topologyOf([canvas('other')])).toEqual({ topology: 'other', labels: -1 });
  });

  it('T4 where every canvas is visible the label layer is the old reading: the sole 2D canvas among two or more', () => {
    holds(
      fc.property(
        fc.array(fc.constantFrom<Kind>('2d', 'webgl', 'other'), { maxLength: 6 }),
        (kinds) => {
          const flat = kinds.flatMap((k, i) => (k === '2d' ? [i] : []));
          const old = kinds.length >= 2 && flat.length === 1 ? (flat[0] ?? -1) : -1;
          expect(topologyOf(kinds.map((k) => canvas(k))).labels).toBe(old);
          return true;
        },
      ),
    );
  });
});

/** The clean one-surface record: one shown WebGL canvas, the painter's canvas hidden, one composite. */
const composite = (over: Record<string, unknown> = {}) => ({
  canvas: 0,
  lag: 0,
  after: 0,
  invalidated: false,
  inCallback: true,
  backing: { width: 686, height: 880 },
  viewport: [0, 0, 686, 880],
  box: { width: 343, height: 440 },
  dpr: 2,
  ...over,
});
const oneSurface = [canvas('webgl'), canvas('2d', false)];
const record = (
  composites: unknown[] = [composite()],
  canvases: unknown = oneSurface,
  refusals: unknown = [],
) => ({
  canvases,
  composites,
  refusals,
});

describe('k3s S1 the label transfer of a one-surface arm', () => {
  it('T5 another topology carries no transfer reading, whatever its composites', () => {
    for (const canvases of [
      [canvas('webgl'), canvas('2d')],
      [canvas('2d')],
      [canvas('webgl'), canvas('webgl')],
      [],
    ])
      for (const composites of [[], [composite({ lag: 3 })]])
        expect(transferFaults(record(composites, canvases))).toEqual([]);
  });

  it('T6 a sheet uploaded in the callback that composites it last, over the whole device-size buffer, is clean', () => {
    expect(transferFaults(record())).toEqual([]);
    expect(
      transferFaults(
        record([
          composite({
            backing: { width: 963, height: 1320 },
            viewport: [0, 0, 963, 1320],
            box: { width: 321, height: 440 },
            dpr: 3,
          }),
        ]),
      ),
    ).toEqual([]);
  });

  it('T7 no composite, two composites, or one into a canvas the host does not show each refuse by name', () => {
    expect(transferFaults(record([]))).toEqual([
      'labels transfer: no draw in the frame composites a 2D label sheet into the shown canvas',
    ]);
    expect(transferFaults(record([composite(), composite()]))).toEqual([
      'labels transfer: 2 draws composite a 2D label sheet in one frame',
    ]);
    expect(
      transferFaults(record([composite({ canvas: 1 })], [canvas('webgl', false), canvas('webgl')])),
    ).toEqual([]);
    expect(
      transferFaults(record([composite({ canvas: 0 })], [canvas('webgl', false), canvas('webgl')])),
    ).toEqual([
      'labels transfer: the sheet is composited into host canvas 0, not the shown canvas 1',
    ]);
  });

  it('T8 a stale upload, an overwritten texture, writes after the composite, a short backing and a part viewport each refuse by name', () => {
    expect(transferFaults(record([composite({ lag: 1 })]))).toEqual([
      'labels transfer: the composited sheet was uploaded 1 frame callbacks before its draw',
    ]);
    expect(transferFaults(record([composite({ invalidated: true })]))).toEqual([
      "labels transfer: another write reached the sheet's texture after its upload",
    ]);
    expect(transferFaults(record([composite({ inCallback: false })]))).toEqual([
      'labels transfer: the label composite ran outside a frame callback',
    ]);
    expect(transferFaults(record([composite({ after: 2 })]))).toEqual([
      'labels transfer: 2 writes to the shown canvas follow the label composite',
    ]);
    expect(
      transferFaults(
        record([composite({ backing: { width: 343, height: 440 }, viewport: [0, 0, 343, 440] })]),
      ),
    ).toEqual(['labels transfer: the shown canvas backs 343 × 440 px for 686 × 880 device px']);
    expect(transferFaults(record([composite({ viewport: [0, 0, 686, 879] })]))).toEqual([
      "labels transfer: the composite's viewport [0,0,686,879] is not the whole canvas",
    ]);
    expect(transferFaults(record([composite({ lag: 2, after: 1 })]))).toHaveLength(2);
  });

  it('T9 a record the page could not have written refuses: no census, a malformed composite, a non-finite field', () => {
    for (const bad of [null, undefined, 3, {}, { canvases: 'x', composites: [] }])
      expect(transferFaults(bad)).toEqual([
        'labels transfer: the page recorded no readable canvas census',
      ]);
    expect(transferFaults({ canvases: [{ kind: 'svg', visible: true }], composites: [] })).toEqual([
      'labels transfer: the page recorded no readable canvas census',
    ]);
    for (const over of [
      { lag: Number.NaN },
      { lag: 0.5 },
      { after: undefined },
      { invalidated: 0 },
      { inCallback: undefined },
      { dpr: Number.POSITIVE_INFINITY },
      { backing: { width: 686 } },
      { viewport: [0, 0, 686] },
      { viewport: [0, 0, 686, Number.NaN] },
      { box: null },
    ])
      expect(transferFaults(record([composite(over)]))).toEqual([
        'labels transfer: the page recorded a malformed composite',
      ]);
    expect(transferFaults(record(['x']))).toEqual([
      'labels transfer: the page recorded a malformed composite',
    ]);
    for (const refusals of [undefined, 'x', [3]])
      expect(transferFaults({ ...record(), refusals })).toEqual([
        'labels transfer: the page recorded a malformed composite',
      ]);
  });

  it('T9b an upload the page could not read as a sheet names itself, beside any other reading', () => {
    const offscreen = 'an OffscreenCanvas was uploaded, a sheet the page cannot read';
    expect(transferFaults(record([composite()], oneSurface, [offscreen]))).toEqual([
      `labels transfer: ${offscreen}`,
    ]);
    expect(transferFaults(record([], oneSurface, [offscreen]))).toEqual([
      `labels transfer: ${offscreen}`,
      'labels transfer: no draw in the frame composites a 2D label sheet into the shown canvas',
    ]);
    expect(transferFaults(record([], [canvas('webgl'), canvas('2d')], [offscreen]))).toEqual([]);
  });

  it('T10 a response frame names its own reading', () => {
    expect(transferFaults(record([composite({ lag: 1 })]), 'labels transfer in motion')).toEqual([
      'labels transfer in motion: the composited sheet was uploaded 1 frame callbacks before its draw',
    ]);
  });

  it('T11 any one field moved off the clean record refuses, and only a clean record reads clean', () => {
    holds(
      fc.property(
        fc.oneof(
          fc.record({ lag: fc.integer({ min: 1, max: 9 }) }),
          fc.record({ after: fc.integer({ min: 1, max: 9 }) }),
          fc.constant({ invalidated: true }),
          fc.constant({ inCallback: false }),
          fc.record({
            backing: fc.record({
              width: fc.integer({ min: 0, max: 2000 }).filter((w) => w !== 686),
              height: fc.constant(880),
            }),
          }),
          fc.record({
            viewport: fc
              .tuple(fc.nat(4), fc.nat(4), fc.nat(700), fc.nat(900))
              .filter((v) => v.join() !== '0,0,686,880'),
          }),
          fc.record({ dpr: fc.constantFrom(1, 1.5, 3) }),
        ),
        (over) => {
          expect(transferFaults(record([composite(over)])).length).toBeGreaterThan(0);
          return true;
        },
      ),
    );
  });
});

/** A w × h RGBA image filled with one colour, then the given pixels set. */
const image = (w: number, h: number, fill: number[], set: [number, number[]][] = []) => {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < w * h; p++) rgba.set(fill, 4 * p);
  for (const [p, c] of set) rgba.set(c, 4 * p);
  return { width: w, height: h, rgba };
};
const ink = [20, 20, 20, 255];
const none = [0, 0, 0, 0];
const ground = [240, 240, 240, 255];

describe('k3s S2 the screen against the geometry tapped before the composite', () => {
  // The reference sheet inks pixel 5; the screen shows that ink there over the tapped ground.
  const sheet = image(4, 3, none, [[5, ink]]);
  const tap = image(4, 3, ground);
  const screen = image(4, 3, ground, [[5, ink]]);

  it('T12 a screen equal to the tap wherever the labels leave the sheet transparent is clean, whatever the ink shows', () => {
    expect(tapFaults(screen, tap, sheet)).toEqual([]);
    expect(tapFaults(image(4, 3, ground, [[5, [1, 2, 3, 255]]]), tap, sheet)).toEqual([]);
  });

  it('T13 one pixel outside the ink one code off refuses with its count, gap and place', () => {
    const tinted = image(4, 3, ground, [
      [5, ink],
      [6, [240, 241, 240, 255]],
    ]);
    expect(tapFaults(tinted, tap, sheet)).toEqual([
      'labels geometry: 1 px outside the labels differ from the frame\'s geometry by up to 1 codes, first at {"x":2,"y":1}',
    ]);
    const lifted = image(4, 3, [243, 243, 243, 255], [[5, ink]]);
    expect(tapFaults(lifted, tap, sheet)).toEqual([
      'labels geometry: 11 px outside the labels differ from the frame\'s geometry by up to 3 codes, first at {"x":0,"y":0}',
    ]);
  });

  it('T14 a missing image or one of another size refuses by name, never by pixel', () => {
    expect(tapFaults(null, tap, sheet)).toEqual(['labels geometry: no screen capture']);
    expect(tapFaults(screen, null, sheet)).toEqual([
      'labels geometry: the page holds no geometry tap',
    ]);
    expect(tapFaults(screen, tap, null)).toEqual(['labels geometry: no reference sheet']);
    expect(tapFaults(screen, image(3, 3, ground), sheet)).toEqual([
      "labels geometry: the tap is 3 × 3 and the reference sheet 4 × 3 px for the screen's 4 × 3",
    ]);
    expect(tapFaults(screen, tap, image(4, 2, none))).toEqual([
      "labels geometry: the tap is 4 × 3 and the reference sheet 4 × 2 px for the screen's 4 × 3",
    ]);
  });

  it('T15 a sheet that leaves no pixel transparent grades nothing and says so', () => {
    expect(tapFaults(screen, tap, image(4, 3, ink))).toEqual([
      'labels geometry: the reference sheet leaves no pixel transparent',
    ]);
  });

  it('T16 any byte moved at a transparent pixel refuses; any byte moved under ink reads clean', () => {
    holds(
      fc.property(
        fc.uint8Array({ minLength: 4 * 6, maxLength: 4 * 6 }),
        fc.uint8Array({ minLength: 6, maxLength: 6 }),
        fc.nat({ max: 4 * 6 - 1 }),
        fc.integer({ min: 1, max: 255 }),
        (bytes, alphas, at, delta) => {
          const base = { width: 3, height: 2, rgba: Uint8ClampedArray.from(bytes) };
          const ref = { width: 3, height: 2, rgba: new Uint8ClampedArray(24) };
          alphas.forEach((a, p) => (ref.rgba[4 * p + 3] = a % 2 === 0 ? 0 : a));
          const moved = Uint8ClampedArray.from(bytes);
          moved[at] = ((moved[at] ?? 0) + delta) % 256;
          const open = (ref.rgba[4 * Math.floor(at / 4) + 3] ?? 0) === 0;
          const faults = tapFaults({ ...base, rgba: moved }, base, ref);
          if (!ref.rgba.some((v, i) => i % 4 === 3 && v === 0))
            expect(faults).toEqual([
              'labels geometry: the reference sheet leaves no pixel transparent',
            ]);
          else if (open)
            expect(faults).toEqual([expect.stringMatching(/^labels geometry: 1 px /u)]);
          else expect(faults).toEqual([]);
          return true;
        },
      ),
    );
  });
});

describe('k3s round 2 (scientist-11 A1–A3) the declared topology, record shapes and the response frame', () => {
  it('T17 a census entry the page could not write and a non-positive box or ratio refuse by name, never throw', () => {
    expect(transferFaults(record([composite()], [null, canvas('webgl')]))).toEqual([
      'labels transfer: the page recorded no readable canvas census',
    ]);
    for (const over of [
      { box: { width: -343, height: -440 }, dpr: -2 },
      { box: { width: 0, height: 440 } },
      { dpr: 0 },
    ])
      expect(transferFaults(record([composite(over)]))).toEqual([
        'labels transfer: the page recorded a malformed composite',
      ]);
  });

  it('T18 the host refuses wherever its census reads another topology than the arm declares', () => {
    expect(topologyFaults('one-surface', oneSurface)).toEqual([]);
    expect(topologyFaults('one-surface', [canvas('webgl'), canvas('2d')])).toEqual([
      'topology: the host shows two-layer, the arm declares one-surface',
    ]);
    expect(topologyFaults('two-layer', [canvas('webgl')], 'topology in motion')).toEqual([
      'topology in motion: the host shows one-surface, the arm declares two-layer',
    ]);
    expect(topologyFaults('single-2d', [null])).toEqual([
      'topology: the page recorded no readable canvas census',
    ]);
    holds(
      fc.property(
        fc.constantFrom('one-surface', 'two-layer', 'single-2d'),
        fc.array(
          fc.record({ kind: fc.constantFrom<Kind>('2d', 'webgl', 'other'), visible: fc.boolean() }),
          {
            maxLength: 5,
          },
        ),
        (declared, canvases) => {
          const faults = topologyFaults(declared, canvases);
          expect(faults.length === 0).toBe(topologyOf(canvases).topology === declared);
          return true;
        },
      ),
    );
  });

  it('T19 a response frame names its own reading of every label predicate', () => {
    expect(
      inMotion(['labels sheet: 3 px off', 'labels calls: 2 calls', 'labels geometry: 1 px off']),
    ).toEqual([
      'labels sheet in motion: 3 px off',
      'labels calls in motion: 2 calls',
      'labels geometry in motion: 1 px off',
    ]);
    expect(inMotion([])).toEqual([]);
  });

  it('T20 the response geometry must equal the settled geometry within 1 code a channel', () => {
    const at = (w: number, h: number, v = 10) => ({
      width: w,
      height: h,
      rgba: new Uint8ClampedArray(4 * w * h).fill(v),
    });
    const settled = at(3, 2);
    expect(geometryMotionFaults(at(3, 2), settled)).toEqual([]);
    const near = at(3, 2);
    near.rgba[5] = 11;
    expect(geometryMotionFaults(near, settled)).toEqual([]);
    const off = at(3, 2);
    off.rgba[4 * 4 + 2] = 13;
    expect(geometryMotionFaults(off, settled)).toEqual([
      'labels geometry in motion: 1 px differ from the settled geometry by up to 3 codes, first at {"x":1,"y":1}',
    ]);
    expect(geometryMotionFaults(at(2, 2), settled)).toEqual([
      'labels geometry in motion: the response geometry is 2 × 2 px, the settled 3 × 2',
    ]);
    expect(geometryMotionFaults(null, settled)).toEqual([
      'labels geometry in motion: the response frame holds no geometry tap',
    ]);
    expect(geometryMotionFaults(settled, null)).toEqual([
      'labels geometry in motion: the settled frame holds no geometry tap',
    ]);
    holds(
      fc.property(
        fc.uint8Array({ minLength: 24, maxLength: 24 }),
        fc.nat({ max: 23 }),
        fc.integer({ min: -255, max: 255 }),
        (bytes, i, delta) => {
          const base = { width: 3, height: 2, rgba: Uint8ClampedArray.from(bytes) };
          const moved = Uint8ClampedArray.from(bytes);
          moved[i] = Math.min(255, Math.max(0, (moved[i] ?? 0) + delta));
          const gap = Math.abs((moved[i] ?? 0) - (bytes[i] ?? 0));
          expect(geometryMotionFaults({ ...base, rgba: moved }, base).length).toBe(gap > 1 ? 1 : 0);
          return true;
        },
      ),
    );
  });

  it('T21 several composites in one frame still name one that ran outside any frame callback', () => {
    expect(
      transferFaults(record([composite({ inCallback: false }), composite({ inCallback: false })])),
    ).toEqual([
      'labels transfer: 2 draws composite a 2D label sheet in one frame',
      'labels transfer: the label composite ran outside a frame callback',
    ]);
    expect(transferFaults(record([composite(), composite()]))).toEqual([
      'labels transfer: 2 draws composite a 2D label sheet in one frame',
    ]);
  });

  it('T22 a composite or census entry the page could not have written refuses by name', () => {
    const malformed = 'labels transfer: the page recorded a malformed composite';
    for (const bad of [null, 42, composite({ box: { width: Infinity, height: 440 } })])
      expect(transferFaults(record([bad]))).toEqual([malformed]);
    expect(transferFaults(record([composite({ box: { width: 343, height: 0 } })]))).toEqual([
      malformed,
    ]);
    expect(
      transferFaults(record([composite()], [canvas('webgl'), canvas('other', false)])),
    ).toEqual([]);
    expect(transferFaults(record([composite()], [{ kind: 'webgl' }]))).toEqual([
      'labels transfer: the page recorded no readable canvas census',
    ]);
  });

  it('T23 the backing must equal the box at the ratio on each axis and hold at least 1 device px', () => {
    const backs = (b: [number, number], e: [number, number]) =>
      `labels transfer: the shown canvas backs ${String(b[0])} × ${String(b[1])} px for ${String(e[0])} × ${String(e[1])} device px`;
    expect(
      transferFaults(
        record([composite({ backing: { width: 685, height: 880 }, viewport: [0, 0, 685, 880] })]),
      ),
    ).toEqual([backs([685, 880], [686, 880])]);
    expect(
      transferFaults(
        record([composite({ backing: { width: 686, height: 879 }, viewport: [0, 0, 686, 879] })]),
      ),
    ).toEqual([backs([686, 879], [686, 880])]);
    expect(
      transferFaults(
        record([
          composite({
            box: { width: 0.2, height: 440 },
            dpr: 1,
            backing: { width: 0, height: 440 },
            viewport: [0, 0, 0, 440],
          }),
        ]),
      ),
    ).toEqual([backs([0, 440], [0, 440])]);
    expect(
      transferFaults(
        record([
          composite({
            box: { width: 343, height: 0.2 },
            dpr: 1,
            backing: { width: 343, height: 0 },
            viewport: [0, 0, 343, 0],
          }),
        ]),
      ),
    ).toEqual([backs([343, 0], [343, 0])]);
  });

  it('T23b a backing of exactly 1 device px on either axis is no fault', () => {
    for (const [box, backing] of [
      [
        { width: 0.5, height: 440 },
        { width: 1, height: 880 },
      ],
      [
        { width: 343, height: 0.5 },
        { width: 686, height: 1 },
      ],
    ] as const)
      expect(
        transferFaults(
          record([
            composite({ box, dpr: 2, backing, viewport: [0, 0, backing.width, backing.height] }),
          ]),
        ),
      ).toEqual([]);
  });

  it('T24 one composite outside any callback among several in the frame is named', () => {
    expect(transferFaults(record([composite(), composite({ inCallback: false })]))).toEqual([
      'labels transfer: 2 draws composite a 2D label sheet in one frame',
      'labels transfer: the label composite ran outside a frame callback',
    ]);
  });

  it('T25 a census holding any entry the page could not write reads no topology', () => {
    const none = ['topology: the page recorded no readable canvas census'];
    expect(topologyFaults('one-surface', [canvas('webgl'), null])).toEqual(none);
    expect(topologyFaults('one-surface', [{ kind: 'foo', visible: true }])).toEqual(none);
    expect(topologyFaults('one-surface', [{ kind: 'webgl' }])).toEqual(none);
    expect(topologyFaults('one-surface', 'webgl')).toEqual(none);
    // A kind of another type never coerces into a kind (consultant-19).
    const coerced = [canvas('webgl'), { kind: ['webgl'], visible: false }];
    expect(topologyFaults('one-surface', coerced)).toEqual(none);
    expect(isOneSurface(record([], coerced))).toBe(false);
    expect(transferFaults(record([composite()], coerced))).toEqual([
      'labels transfer: the page recorded no readable canvas census',
    ]);
  });

  it('T26 the response geometry differs by height alone, or at one channel on a pixel boundary', () => {
    const at = (w: number, h: number) => ({
      width: w,
      height: h,
      rgba: new Uint8ClampedArray(4 * w * h).fill(10),
    });
    expect(geometryMotionFaults(at(3, 1), at(3, 2))).toEqual([
      'labels geometry in motion: the response geometry is 3 × 1 px, the settled 3 × 2',
    ]);
    const red = at(3, 2);
    red.rgba[4] = 20;
    expect(geometryMotionFaults(red, at(3, 2))).toEqual([
      'labels geometry in motion: 1 px differ from the settled geometry by up to 10 codes, first at {"x":1,"y":0}',
    ]);
  });

  it('T27 a record is one-surface iff its census is readable and shows one canvas, WebGL', () => {
    expect(isOneSurface(record())).toBe(true);
    expect(isOneSurface(record([], [canvas('webgl')]))).toBe(true);
    for (const canvases of [
      [canvas('webgl'), canvas('2d')],
      [canvas('2d')],
      [],
      [canvas('webgl'), null],
      [{ kind: 'webgl' }],
    ])
      expect(isOneSurface(record([], canvases))).toBe(false);
    for (const t of [null, undefined, 0, 'x', {}, { canvases: 'webgl' }])
      expect(isOneSurface(t)).toBe(false);
  });
});
