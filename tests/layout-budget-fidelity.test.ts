// g4d K3 C0's pure grader (`.agent/contracts/g4d.md` K3, `g4d-appraisal.md` Q2 + K3b): the PNG reader, R6's
// expectation, and the band / slab / mass predicates over images this suite rasterizes on its own grid.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import type { NetworkScene } from '../src/network/asset.ts';
import { focusSets } from '../src/network/focus.ts';
import { METRICS, boxOf, frameFull } from '../src/network/geometry.ts';
import {
  BAND_REACH,
  BOUNDS,
  R6,
  alphaOf,
  bandCheck,
  bandFaults,
  beyondClean,
  bounds,
  curve as curveOf,
  curveSlabs,
  expectLine,
  faultKey,
  gridCoverage,
  gridOf,
  legalFans,
  massFaults,
  massOf,
  missSplit,
  gapWithin,
  overlapCheck,
  quadraticDepth,
  quadraticHolds,
  resolvedKeys,
  sdf,
  seamWithin,
  slabs,
  solidMisses,
  solidsOf,
  standing,
  strokeFaults,
  syntheticScene,
} from '../tools/layout-budget/fidelity.mjs';
import {
  exemptOf,
  expectScene,
  fanRank,
  loadAssets,
  sceneCase,
  captureOf,
  sheetOf,
  subjects,
  viewModel,
  views,
  zoomOf,
} from '../tools/layout-budget/k3-scene.mjs';
import {
  TAP_SLOP,
  downAt,
  fingerSteps,
  gestureCamera,
  pointersDown,
} from '../tools/layout-budget/k3-gesture.mjs';
import {
  type TextCall,
  callFaults,
  compositeFaults,
  sheetFaults,
} from '../tools/layout-budget/k3-labels.mjs';
import {
  INVENTORY,
  K3_FAN_CONTROLS,
  K3_GL_FAN_CONTROLS,
  corroborated,
  fanCase,
  mirroredFan,
  fidelityPartial,
  headReach,
  K3_UNMEASURED,
  bestGold,
  c0Summary,
  c0Verdict,
  gradeControl,
  inventoryCase,
  themeGold,
} from '../tools/layout-budget/k3.mjs';
import { decodePng } from '../tools/layout-budget/png.mjs';
import type { Call, State } from '../tools/layout-probe/observe.ts';
import { grade } from '../tools/layout-probe/oracle.ts';
import { holds } from './support/property';

type Point = { x: number; y: number };
type Prim = Parameters<typeof sdf>[0];

const FG = [40, 90, 160];
const BG = [240, 236, 228];
const DOT = [200, 60, 50];
/** The colour gold of the shipped theme a fake harness grades against (k3u P10: never the page's). */
const GOLD = (name: string): number[] =>
  name === '--graph-edge' ? FG : name === '--surface-sunken' ? BG : DOT;

/** A PNG writer apart from the reader: per-row filters, then zlib (RFC 2083 §6). */
const encodePng = (
  width: number,
  height: number,
  channels: 3 | 4,
  px: Uint8Array,
  filters: number[],
) => {
  const stride = width * channels;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    const f = filters[y % filters.length] ?? 0;
    raw[y * (stride + 1)] = f;
    for (let i = 0; i < stride; i++) {
      const x = px[y * stride + i] ?? 0;
      const a = i >= channels ? (px[y * stride + i - channels] ?? 0) : 0;
      const b = y > 0 ? (px[(y - 1) * stride + i] ?? 0) : 0;
      const c = y > 0 && i >= channels ? (px[(y - 1) * stride + i - channels] ?? 0) : 0;
      const p = a + b - c;
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      const predicted = [0, a, b, (a + b) >> 1, paeth][f] ?? 0;
      raw[y * (stride + 1) + 1 + i] = (x - predicted) & 0xff;
    }
  }
  const chunk = (type: string, body: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length);
    head.write(type, 4, 'latin1');
    return Buffer.concat([head, body, Buffer.alloc(4)]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = channels === 4 ? 6 : 2;
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', ihdr),
      chunk('IDAT', deflateSync(raw)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
};

/** An image whose pixel colours mix fg over bg by `cover(px, py)`, rounded to codes. */
const paint = (
  width: number,
  height: number,
  layers: { colour: number[]; cover: (px: number, py: number) => number }[],
) => {
  const rgba = new Uint8Array(width * height * 4);
  for (let py = 0; py < height; py++)
    for (let px = 0; px < width; px++) {
      let rgb = [...BG];
      for (const { colour, cover } of layers) {
        const a = cover(px, py);
        rgb = rgb.map((v, k) => v + ((colour[k] ?? 0) - v) * a);
      }
      const i = 4 * (py * width + px);
      rgb.forEach((v, k) => (rgba[i + k] = Math.round(v)));
      rgba[i + 3] = 255;
    }
  return { width, height, rgba };
};

/** Coverage on a 16 × 16 grid — finer than, and offset from, the grader's 8 × 8. */
const fine = (inside: (x: number, y: number) => boolean) => (px: number, py: number) => {
  let n = 0;
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 16; j++) if (inside(px + (i + 0.5) / 16, py + (j + 0.5) / 16)) n += 1;
  return n / 256;
};
/** A horizontal butt stroke's exact box-filter coverage: overlap of the pixel with [y0 − h, y0 + h]. */
const hStroke = (x0: number, x1: number, y0: number, h: number) => (px: number, py: number) =>
  Math.max(0, Math.min(px + 1, x1) - Math.max(px, x0)) *
  Math.max(0, Math.min(py + 1, y0 + h) - Math.max(py, y0 - h));

describe('g4d K3 PNG reader', () => {
  it('F1 decodes every filter type, RGB and RGBA, to the bytes encoded', () => {
    holds(
      fc.property(
        fc.integer({ min: 1, max: 9 }),
        fc.integer({ min: 1, max: 7 }),
        fc.constantFrom<3 | 4>(3, 4),
        fc.array(fc.integer({ min: 0, max: 4 }), { minLength: 1, maxLength: 7 }),
        fc.infiniteStream(fc.nat(255)),
        (width, height, channels, filters, bytes) => {
          const px = Uint8Array.from(bytes.take(width * height * channels));
          const image = decodePng(encodePng(width, height, channels, px, filters));
          expect([image.width, image.height]).toEqual([width, height]);
          for (let p = 0; p < width * height; p++)
            for (let k = 0; k < 4; k++)
              expect(image.rgba[4 * p + k]).toBe(k < channels ? px[channels * p + k] : 255);
        },
      ),
    );
  });

  it('F2 refuses a non-PNG, an unsupported depth and a truncated chunk by name', () => {
    expect(() => decodePng(new Uint8Array(16))).toThrow('png: no PNG signature');
    const png = encodePng(2, 2, 3, new Uint8Array(12), [0]);
    const deep = png.slice();
    deep[24] = 16; // IHDR bit depth
    expect(() => decodePng(deep)).toThrow('png: depth 16, colour type 2, interlace 0 unsupported');
    expect(() => decodePng(png.slice(0, 40))).toThrow('png: truncated before IEND');
    expect(() => decodePng(png.slice(0, 44))).toThrow('png: truncated IDAT chunk');
  });

  /** A PNG file from its chunks, each CRC left zero as `encodePng` leaves it. */
  const pngOf = (chunks: [type: string, body: Uint8Array][]) =>
    new Uint8Array(
      Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        ...chunks.map(([type, body]) => {
          const head = Buffer.alloc(8);
          head.writeUInt32BE(body.length);
          head.write(type, 4, 'latin1');
          return Buffer.concat([head, body, Buffer.alloc(4)]);
        }),
      ]),
    );
  /** The chunks of a PNG `encodePng` wrote: IHDR, IDAT, IEND. */
  const chunksOf = (png: Uint8Array) => {
    const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
    const chunks: [type: string, body: Uint8Array][] = [];
    for (let at = 8; at < png.length; at += 12 + view.getUint32(at))
      chunks.push([
        String.fromCharCode(...png.subarray(at + 4, at + 8)),
        png.slice(at + 8, at + 8 + view.getUint32(at)),
      ]);
    return chunks;
  };

  it('F32 refuses by name: a signature one byte off, a colour type or interlace it does not read, a missing IHDR, a wrong inflated size and an unknown row filter', () => {
    const px = Uint8Array.from({ length: 12 }, (_, i) => 20 * i);
    const png = encodePng(2, 2, 3, px, [0]);
    // One byte of the signature wrong: the other seven still match.
    const signed = png.slice();
    signed[1] = 0x51;
    expect(() => decodePng(signed)).toThrow('png: no PNG signature');
    // IHDR byte 9 = colour type, byte 12 = interlace (file offsets 25 and 28).
    for (const colour of [0, 3, 4]) {
      const other = png.slice();
      other[25] = colour;
      expect(() => decodePng(other)).toThrow(
        `png: depth 8, colour type ${String(colour)}, interlace 0 unsupported`,
      );
    }
    const laced = png.slice();
    laced[28] = 1;
    expect(() => decodePng(laced)).toThrow('png: depth 8, colour type 2, interlace 1 unsupported');
    const [ihdr, idat, iend] = chunksOf(png);
    if (ihdr === undefined || idat === undefined || iend === undefined) throw new Error('chunks');
    expect(() => decodePng(pngOf([idat, iend]))).toThrow('png: no IHDR');
    // One row short: 7 inflated bytes where 2 rows of 1 + 6 are due.
    const short = deflateSync(Buffer.from([0, 1, 2, 3, 4, 5, 6]));
    expect(() => decodePng(pngOf([ihdr, ['IDAT', short], iend]))).toThrow(
      'png: 7 inflated bytes for 2×2',
    );
    // Row 1 names filter 5: the standard defines 0–4.
    const rows = Buffer.alloc(14);
    rows[7] = 5;
    expect(() => decodePng(pngOf([ihdr, ['IDAT', deflateSync(rows)], iend]))).toThrow(
      'png: row 1 filter 5',
    );
  });

  it('F33 reads past chunks it does not know and joins split IDAT chunks, to the bytes of the plain file', () => {
    const px = Uint8Array.from({ length: 3 * 4 * 4 }, (_, i) => (37 * i + 11) & 0xff);
    const png = encodePng(3, 4, 4, px, [4, 1, 2, 3]);
    const plain = decodePng(png);
    expect([...plain.rgba]).toEqual([...px]);
    const [ihdr, idat, iend] = chunksOf(png);
    if (ihdr === undefined || idat === undefined || iend === undefined) throw new Error('chunks');
    const text: [string, Uint8Array] = ['tEXt', Uint8Array.from([65, 0, 66])];
    const halves: [string, Uint8Array][] = [
      ['IDAT', idat[1].slice(0, 5)],
      ['IDAT', idat[1].slice(5)],
    ];
    const split = decodePng(
      pngOf([ihdr, ['sRGB', Uint8Array.from([0])], text, ...halves, text, iend]),
    );
    expect([split.width, split.height, ...split.rgba]).toEqual([3, 4, ...px]);
  });
});

describe("g4d K3 R6's expectation", () => {
  const point = fc.record({
    x: fc.double({ min: -400, max: 400, noNaN: true }),
    y: fc.double({ min: -400, max: 400, noNaN: true }),
  });
  it('F3 a line ends R + 1 off its target along the chord, under a 7 × 6 head along its last tangent', () => {
    holds(
      fc.property(
        point,
        point,
        fc.constantFrom(5, 9),
        fc.constantFrom(-1.5, -0.5, 0, 0.5, 1.5, 12.5),
        fc.constantFrom(1, -1),
        fc.constantFrom(1, 2, 3),
        (a, b, radius, bend, side, dpr) => {
          const length = Math.hypot(b.x - a.x, b.y - a.y);
          fc.pre(length > radius + 20);
          const line = expectLine({ a, b, radius, bend, side, dpr, lineWidth: 1.5 });
          const e = {
            x: b.x - ((b.x - a.x) / length) * (radius + 1),
            y: b.y - ((b.y - a.y) / length) * (radius + 1),
          };
          expect(line.tip.x).toBeCloseTo(e.x * dpr, 9);
          expect(line.tip.y).toBeCloseTo(e.y * dpr, 9);
          if (line.head.kind !== 'polygon') throw new Error('head is no polygon');
          const [tip, l, r] = line.head.p as [Point, Point, Point];
          expect(Math.hypot(l.x - r.x, l.y - r.y)).toBeCloseTo(6 * dpr, 9);
          const base = { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 };
          expect(Math.hypot(tip.x - base.x, tip.y - base.y)).toBeCloseTo(7 * dpr, 9);
          // The head points along the stroke's own last tangent.
          const s = line.stroke;
          const last = s.kind === 'curve' ? s.c : s.kind === 'stroke' ? s.a : null;
          if (last === null) throw new Error('stroke is neither straight nor curved');
          const t = { x: tip.x - last.x, y: tip.y - last.y };
          const cross = (t.x * (tip.y - base.y) - t.y * (tip.x - base.x)) / Math.hypot(t.x, t.y);
          expect(Math.abs(cross)).toBeLessThan(1e-6 * dpr * 7 + 1e-9);
          expect(s.kind).toBe(bend === 0 ? 'stroke' : 'curve');
          if (s.kind === 'curve') {
            // R6: the curve's middle sits |bend| × 10 off the chord's middle, across it.
            const mid = {
              x: 0.25 * s.a.x + 0.5 * s.c.x + 0.25 * s.b.x,
              y: 0.25 * s.a.y + 0.5 * s.c.y + 0.25 * s.b.y,
            };
            const chord = { x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 };
            expect(Math.hypot(mid.x - chord.x, mid.y - chord.y)).toBeCloseTo(
              Math.abs(bend) * 10 * dpr,
              6,
            );
            // Equal parametric pieces: each chord's middle within 0.01 device px of the curve there.
            const n = s.pieces.length;
            for (const [k, piece] of s.pieces.entries()) {
              const u = (k + 0.5) / n;
              const q = {
                x: (1 - u) ** 2 * s.a.x + 2 * (1 - u) * u * s.c.x + u * u * s.b.x,
                y: (1 - u) ** 2 * s.a.y + 2 * (1 - u) * u * s.c.y + u * u * s.b.y,
              };
              const m = { x: (piece.a.x + piece.b.x) / 2, y: (piece.a.y + piece.b.y) / 2 };
              expect(Math.hypot(q.x - m.x, q.y - m.y)).toBeLessThanOrEqual(0.01 + 1e-9);
            }
          }
        },
      ),
    );
  });

  it('P5.6 the other side R6 leaves open is the mirror image across the chord: expectLine at −bend reflects the stroke and head at bend, its middle on the other side (k3u part 5)', () => {
    holds(
      fc.property(
        point,
        point,
        fc.constantFrom(5, 9),
        fc.constantFrom(-1.5, -0.5, 0.5, 1.5, 12.5),
        fc.constantFrom(1, 2, 3),
        (a, b, radius, bend, dpr) => {
          const length = Math.hypot(b.x - a.x, b.y - a.y);
          fc.pre(length > radius + 20);
          const at = (v: number) => expectLine({ a, b, radius, bend: v, dpr, lineWidth: 1.5 });
          // The reflection across the chord's line, device px, computed here from a and b alone.
          const A = { x: a.x * dpr, y: a.y * dpr };
          const B = { x: b.x * dpr, y: b.y * dpr };
          const reflect = (p: Point) => {
            const dx = B.x - A.x;
            const dy = B.y - A.y;
            const t = ((p.x - A.x) * dx + (p.y - A.y) * dy) / (dx * dx + dy * dy);
            return { x: 2 * (A.x + dx * t) - p.x, y: 2 * (A.y + dy * t) - p.y };
          };
          const near = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6;
          const one = at(bend);
          const other = at(-bend);
          const s = one.stroke;
          const r = other.stroke;
          if (s.kind !== 'curve' || r.kind !== 'curve') throw new Error('a bent line is a curve');
          if (one.head.kind !== 'polygon' || other.head.kind !== 'polygon')
            throw new Error('a head is a polygon');
          expect([
            near(reflect(s.a), r.a),
            near(reflect(s.c), r.c),
            near(reflect(s.b), r.b),
          ]).toEqual([true, true, true]);
          // A reflection reverses orientation: the head's base corners trade places.
          const [t1, l1, r1] = one.head.p as [Point, Point, Point];
          const [t2, l2, r2] = other.head.p as [Point, Point, Point];
          expect([near(reflect(t1), t2), near(reflect(l1), r2), near(reflect(r1), l2)]).toEqual([
            true,
            true,
            true,
          ]);
          // Each side is a real one: the middles sit |bend| × 10 off the chord, on opposite sides.
          const side = (c: { a: Point; c: Point; b: Point }) => {
            const mid = {
              x: 0.25 * c.a.x + 0.5 * c.c.x + 0.25 * c.b.x,
              y: 0.25 * c.a.y + 0.5 * c.c.y + 0.25 * c.b.y,
            };
            return (
              ((B.x - A.x) * (mid.y - A.y) - (B.y - A.y) * (mid.x - A.x)) /
              Math.hypot(B.x - A.x, B.y - A.y)
            );
          };
          expect(side(s)).toBeCloseTo(-side(r), 6);
          expect(Math.abs(side(s))).toBeCloseTo(Math.abs(bend) * 10 * dpr, 6);
        },
      ),
    );
  });

  it('F4 signed distance: negative inside, the disk exact, 1-Lipschitz across primitives', () => {
    const prims: Prim[] = [
      { kind: 'disk', c: { x: 3, y: 4 }, r: 6 },
      { kind: 'stroke', a: { x: -10, y: 2 }, b: { x: 30, y: 14 }, h: 2.25 },
      {
        kind: 'polygon',
        p: [
          { x: 0, y: 0 },
          { x: 12, y: 3 },
          { x: 2, y: 9 },
        ],
      },
    ];
    expect(sdf(prims[0] as Prim, 3, 4)).toBe(-6);
    expect(sdf(prims[0] as Prim, 3, 14)).toBeCloseTo(4, 12);
    expect(sdf(prims[1] as Prim, 10, 8)).toBeCloseTo(-2.25, 9); // the centreline's middle
    expect(sdf(prims[2] as Prim, 5, 4)).toBeLessThan(0);
    expect(sdf(prims[2] as Prim, -5, 4)).toBeGreaterThan(0);
    holds(
      fc.property(fc.constantFrom(...prims), point, point, (p, u, v) => {
        const d = Math.hypot(u.x - v.x, u.y - v.y);
        expect(Math.abs(sdf(p, u.x, u.y) - sdf(p, v.x, v.y))).toBeLessThanOrEqual(d + 1e-9);
      }),
    );
  });

  it('F39 a point level with a polygon vertex reads its true side, under both windings', () => {
    const ring = [
      { x: 0, y: 0 },
      { x: 10, y: 5 },
      { x: 0, y: 10 },
    ];
    for (const p of [ring, [...ring].reverse()]) {
      const triangle: Prim = { kind: 'polygon', p };
      // y = 5 is the right vertex's own height; y = 0 and y = 10 the other two.
      expect(sdf(triangle, 2, 5)).toBeLessThan(0);
      expect(sdf(triangle, 11, 5)).toBeCloseTo(1, 12);
      expect(sdf(triangle, -1, 5)).toBeCloseTo(1, 12);
      expect(sdf(triangle, -3, 0)).toBeCloseTo(3, 12);
      expect(sdf(triangle, 4, 10)).toBeGreaterThan(0);
      expect(sdf(triangle, -2, 10)).toBeCloseTo(2, 12);
    }
  });

  it('F40 a line of no length is refused by name; the tangent is the chord for a straight line and the control-to-tip direction for a bent one', () => {
    const at = { a: { x: 10, y: 20 }, radius: 5, dpr: 2, lineWidth: 1.5 };
    expect(() => expectLine({ ...at, b: { x: 10, y: 20 }, bend: 0 })).toThrow(
      'a line needs two distinct points',
    );
    const straight = expectLine({ ...at, b: { x: 110, y: 20 }, bend: 0 });
    expect([straight.tangent.x, straight.tangent.y]).toEqual([1, 0]);
    // Bent one step: the control point sits 20 px off the chord's middle, the end R + 1 short of b.
    const bent = expectLine({ ...at, b: { x: 110, y: 20 }, bend: 1 });
    const length = Math.hypot(47, 20);
    expect(bent.tangent.x).toBeCloseTo(47 / length, 12);
    expect(bent.tangent.y).toBeCloseTo(-20 / length, 12);
    expect(bent.tip).toEqual({ x: 208, y: 40 });
  });
});

describe('g4d K3 curve gold', () => {
  it('F9 a curve = the swept normal segments ±h, butt at both ends, at tight and nearly reversing bends', () => {
    holds(
      fc.property(
        fc.double({ min: 8, max: 120, noNaN: true }),
        fc.double({ min: -250, max: 250, noNaN: true }),
        fc.constantFrom(0.75, 1.5, 2.25),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (chord, offset, h, u, v) => {
          const a = { x: 0, y: 0 };
          const b = { x: chord, y: 0 };
          const c = { x: chord / 2, y: offset };
          const curve = curveOf(a, c, b, h);
          const B = (t: number) => ({
            x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
            y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
          });
          const D = (t: number) => ({
            x: 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x),
            y: 2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y),
          });
          // A point anywhere in the curve's box, padded by h + 2.
          const xs = [a.x, b.x, c.x];
          const ys = [a.y, b.y, c.y];
          const p = {
            x: Math.min(...xs) - h - 2 + u * (Math.max(...xs) - Math.min(...xs) + 2 * h + 4),
            y: Math.min(...ys) - h - 2 + v * (Math.max(...ys) - Math.min(...ys) + 2 * h + 4),
          };
          // Oracle: p lies on the normal segment at t iff (p − B(t))·B'(t) = 0 and |p − B(t)| ≤ h.
          const f = (t: number) => {
            const q = B(t);
            const d = D(t);
            return (p.x - q.x) * d.x + (p.y - q.y) * d.y;
          };
          let inside = false;
          const steps = 4000;
          for (let i = 0; i < steps && !inside; i++) {
            let lo = i / steps;
            let hi = (i + 1) / steps;
            if (f(lo) === 0 || f(lo) * f(hi) < 0) {
              for (let k = 0; k < 40 && f(lo) !== 0; k++) {
                const mid = (lo + hi) / 2;
                if (f(lo) * f(mid) <= 0) hi = mid;
                else lo = mid;
              }
              const q = B(lo);
              inside = Math.hypot(p.x - q.x, p.y - q.y) <= h;
            }
          }
          const d = sdf(curve, p.x, p.y);
          if (Math.abs(d) > 0.05) expect(d <= 0).toBe(inside);
        },
      ),
    );
    // Points on a normal segment just inside its end, where a piecewise gold opens wedge gaps at tight bends.
    holds(
      fc.property(
        fc.double({ min: 8, max: 40, noNaN: true }),
        fc.double({ min: 100, max: 250, noNaN: true }),
        fc.constantFrom(0.75, 1.5, 2.25),
        fc.double({ min: 0.02, max: 0.98, noNaN: true }),
        fc.double({ min: 0.06, max: 0.4, noNaN: true }),
        fc.constantFrom(1, -1),
        (chord, offset, h, t, inset, side) => {
          const a = { x: 0, y: 0 };
          const b = { x: chord, y: 0 };
          const c = { x: chord / 2, y: offset };
          const curve = curveOf(a, c, b, h);
          const q = {
            x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
            y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
          };
          const dx = 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x);
          const dy = 2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y);
          const length = Math.hypot(dx, dy);
          const s = side * (h - inset);
          // On the normal segment at t, |s| < h: inside by definition.
          expect(sdf(curve, q.x - (dy / length) * s, q.y + (dx / length) * s)).toBeLessThanOrEqual(
            0,
          );
        },
      ),
    );
  });

  // R6 strokes are butt-capped (Canvas 2D's default cap): past its end point's plane a curve holds no ink,
  // however short its pieces are against its half width.
  it('F37 a curve ends at its end planes: no ink past a tip, and the distance to the cap read there, when the pieces are shorter than the half width', () => {
    // The 375 × 812 full view's line:3 at zoom 1.6 (device px, half width 2.25, pieces 1.68 px long).
    const a = { x: 657.3807127872219, y: 840.6296020933282 };
    const c = { x: 688.7129086744505, y: 828.740464060753 };
    const b = { x: 679.3134600299281, y: 860.9073487008961 };
    const pinned = curveOf(a, c, b, 2.25);
    const reach = Math.hypot(b.x - c.x, b.y - c.y);
    const out = { x: (b.x - c.x) / reach, y: (b.y - c.y) / reach };
    for (const s of [-0.5, 0, 0.25, 0.5, 1])
      expect([s, sdf(pinned, b.x + s * out.x, b.y + s * out.y)]).toEqual([s, expect.closeTo(s, 2)]);
    // The property's shrunk counterexample: a start point itself read 0.4 px inside.
    expect(sdf(curveOf({ x: 0, y: 0 }, { x: 4, y: 15 }, { x: 8, y: 0 }, 1.5), 0, 0)).toBeCloseTo(
      0,
      2,
    );
    holds(
      fc.property(
        fc.double({ min: 8, max: 60, noNaN: true }),
        fc.double({ min: 15, max: 90, noNaN: true }),
        fc.constantFrom(1, -1),
        fc.constantFrom(1.5, 2.25),
        fc.boolean(),
        fc.double({ min: -1.5, max: 2.5, noNaN: true }),
        fc.double({ min: -1, max: 1, noNaN: true }),
        (chord, size, sign, h, atEnd, s, v) => {
          const p0 = { x: 0, y: 0 };
          const p2 = { x: chord, y: 0 };
          const p1 = { x: chord / 2, y: sign * size };
          const curve = curveOf(p0, p1, p2, h);
          const B = (t: number) => ({
            x: (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x,
            y: (1 - t) ** 2 * p0.y + 2 * (1 - t) * t * p1.y + t * t * p2.y,
          });
          const D = (t: number) => ({
            x: 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x),
            y: 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y),
          });
          // A point beside one end: s along the tangent out of the stroke, w across it.
          const tip = atEnd ? p2 : p0;
          const from = D(atEnd ? 1 : 0);
          const speed = Math.hypot(from.x, from.y) * (atEnd ? 1 : -1);
          const u = { x: from.x / speed, y: from.y / speed };
          const w = v * (h + 1);
          const p = { x: tip.x + s * u.x - w * u.y, y: tip.y + s * u.y + w * u.x };
          // Oracle (F9's): p lies on the normal segment at t iff (p − B(t))·B'(t) = 0 and |p − B(t)| ≤ h.
          const f = (t: number) => {
            const q = B(t);
            const d = D(t);
            return (p.x - q.x) * d.x + (p.y - q.y) * d.y;
          };
          let inside = false;
          const steps = 4000;
          for (let i = 0; i < steps && !inside; i++) {
            let lo = i / steps;
            let hi = (i + 1) / steps;
            if (f(lo) === 0 || f(lo) * f(hi) < 0) {
              for (let k = 0; k < 40 && f(lo) !== 0; k++) {
                const mid = (lo + hi) / 2;
                if (f(lo) * f(mid) <= 0) hi = mid;
                else lo = mid;
              }
              const q = B(lo);
              inside = Math.hypot(p.x - q.x, p.y - q.y) <= h;
            }
          }
          const d = sdf(curve, p.x, p.y);
          if (Math.abs(d) > 0.05) expect(d <= 0).toBe(inside);
          // Past the cap, within the stroke's width, the nearest ink is the cap's own face.
          if (s >= 0.05 && Math.abs(w) <= h - 0.25) expect(d).toBeCloseTo(s, 1);
        },
      ),
    );
  });

  it('F42 a curve keeps its 0.01 px chord bound with a control point at negative coordinates, and a control point on an end leaves that end cut across the chord', () => {
    const a = { x: 100, y: 40 };
    const c = { x: -60, y: -90 };
    const b = { x: 140, y: 30 };
    const curve = curveOf(a, c, b, 1.5);
    if (curve.kind !== 'curve') throw new Error('no curve');
    const n = curve.pieces.length;
    for (const [k, piece] of curve.pieces.entries()) {
      const t = (k + 0.5) / n;
      const on = {
        x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
        y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
      };
      const middle = { x: (piece.a.x + piece.b.x) / 2, y: (piece.a.y + piece.b.y) / 2 };
      expect(Math.hypot(on.x - middle.x, on.y - middle.y)).toBeLessThanOrEqual(0.01);
    }
    // Control on the end point: the quadratic is the straight run a → b, so its end is cut across a → b.
    const flat = curveOf({ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 0 }, 2.25);
    expect(sdf(flat, 30.4, 0)).toBeCloseTo(0.4, 9);
    expect(sdf(flat, 29, 1)).toBeCloseTo(-1, 9);
    const back = curveOf({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 30, y: 0 }, 2.25);
    expect(sdf(back, -0.4, 0)).toBeCloseTo(0.4, 9);
  });
});

describe('g4d K3 curve slabs', () => {
  // A quadratic tube rasterized by this suite alone: 16 × 16 samples per pixel, each inside when it lies
  // within h of the curve by its own distance — the true stroke, independent of the gold's pieces.
  const quad = (a: Point, c: Point, b: Point) => {
    const B = (t: number) => ({
      x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
      y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
    });
    const D = (t: number) => ({
      x: 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x),
      y: 2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y),
    });
    const dd = { x: 2 * (a.x - 2 * c.x + b.x), y: 2 * (a.y - 2 * c.y + b.y) };
    // Distance to the curve: the best of 64 samples, then Newton on (B(t) − p)·B'(t) = 0 within [0, 1].
    const distance = (x: number, y: number) => {
      let t = 0;
      let best = Infinity;
      for (let i = 0; i <= 64; i++) {
        const q = B(i / 64);
        const d = Math.hypot(q.x - x, q.y - y);
        if (d < best) [best, t] = [d, i / 64];
      }
      for (let k = 0; k < 8; k++) {
        const q = B(t);
        const v = D(t);
        const f = (q.x - x) * v.x + (q.y - y) * v.y;
        const df = v.x * v.x + v.y * v.y + (q.x - x) * dd.x + (q.y - y) * dd.y;
        t = Math.min(1, Math.max(0, t - f / df));
      }
      const q = B(t);
      return Math.hypot(q.x - x, q.y - y);
    };
    /** The curve's ink at half width h on a width × height image, moved `shift` px down. */
    const tube = (width: number, height: number, h: number, shift = 0) => {
      const sample = fine((x, y) => distance(x, y - shift) <= h);
      // A pixel centre farther than h + 1 px from the curve is empty, nearer than h − 1 px full.
      const cover = (px: number, py: number) => {
        const d = distance(px + 0.5, py + 0.5 - shift);
        return d > h + 1 ? 0 : d < h - 1 ? 1 : sample(px, py);
      };
      return paint(width, height, [{ colour: FG, cover }]);
    };
    /** Arc length and radius of curvature at 4,001 parameters, from the curve's own derivatives. */
    const walk = () => {
      const out = [{ t: 0, s: 0, radius: Infinity, at: B(0) }];
      for (let i = 1; i <= 4000; i++) {
        const [t, last] = [i / 4000, out[i - 1]!];
        const [p, v] = [B(t), D(t)];
        const speed = Math.hypot(v.x, v.y);
        const cross = Math.abs(v.x * dd.y - v.y * dd.x);
        out.push({
          t,
          s: last.s + Math.hypot(p.x - last.at.x, p.y - last.at.y),
          radius: cross === 0 ? Infinity : speed ** 3 / cross,
          at: p,
        });
      }
      return out;
    };
    return { tube, walk };
  };
  const a = { x: 20, y: 100 };
  const c = { x: 150, y: -60 };
  const b = { x: 280, y: 100 };
  const tube = (h: number, shift = 0) => quad(a, c, b).tube(300, 130, h, shift);
  const gold = curveOf(a, c, b, 2.25);
  const at = { from: 40, to: 300, slab: 24, fg: FG, bg: BG };
  const measured = (image: ReturnType<typeof paint>) =>
    curveSlabs(image, { x: 0, y: 0 }, gold, [], at).filter((s) => s.measured);

  it(
    'F10 a stroke as wide as the gold reads within 0.05 px; 0.5 px thinner reads about 0.5; 1 px off reads its centre',
    { timeout: 30_000 },
    () => {
      const exact = measured(tube(2.25));
      expect(exact.length).toBeGreaterThanOrEqual(8);
      expect(Math.max(...exact.map((s) => s.width))).toBeLessThan(0.05);
      expect(Math.max(...exact.map((s) => s.centre))).toBeLessThan(0.05);
      const thin = measured(tube(2));
      for (const s of thin) expect(s.width).toBeGreaterThan(0.45);
      for (const s of thin) expect(s.width).toBeLessThan(0.55);
      // Moved 1 px down: the curve's normal turns along it, so the centre reads |cos| of 1 px, >= 0.5 here.
      const moved = measured(tube(2.25, 1));
      expect(Math.max(...moved.map((s) => s.centre))).toBeGreaterThan(0.9);
      expect(Math.min(...moved.map((s) => s.centre))).toBeGreaterThan(0.45);
    },
  );

  it(
    'F49 curve slabs, clause by clause: an exact stroke on an offset crop reads zero at every slab; a slab within 1 px of another primitive, or holding an exempt pixel, is occluded and no other; a tube that leaves the image clips its slab and one that touches the edge does not; a bend tighter than h + 3 is irregular; ink beyond h + 3 is not counted; a curved band reads zero; no ink reads the full width and no centre; the last row and column of the tube count; a pixel belongs to the slab its centre projects into; the centre is the offset along the normal',
    { timeout: 30_000 },
    () => {
      const h = 2.25;
      const base = { slab: 24, fg: FG, bg: BG };
      type Flag = 'measured' | 'occluded' | 'irregular' | 'clipped';
      const flags = (slabs: ReturnType<typeof curveSlabs>, key: Flag) => slabs.map((s) => s[key]);
      const zero = { x: 0, y: 0 };

      // A. A horizontal stroke through pixel centres, on a crop at offset (100, 200): every pixel centre
      // sits on a whole arc length, so each slab end falls on a column of centres.
      const offset = { x: 100, y: 200 };
      const flat = {
        kind: 'stroke' as const,
        a: { x: 110.5, y: 220.5 },
        b: { x: 290.5, y: 220.5 },
        h,
      };
      const crop = paint(200, 40, [{ colour: FG, cover: hStroke(10.5, 190.5, 20.5, h) }]);
      const six = { ...base, from: 12, to: 156 };
      const read = curveSlabs(crop, offset, flat, [], six);
      expect(read.length).toBe(6);
      for (const s of read) {
        expect(s).toMatchObject({
          measured: true,
          occluded: false,
          irregular: false,
          clipped: false,
        });
        expect(s.width).toBeLessThan(0.02);
        expect(s.centre).toBeLessThan(0.02);
      }
      // Less than one slab of arc reads nothing, exactly one reads one; a primitive without a centreline refuses.
      expect(curveSlabs(crop, offset, flat, [], { ...base, from: 12, to: 35 })).toEqual([]);
      expect(curveSlabs(crop, offset, flat, [], { ...base, from: 12, to: 36 }).length).toBe(1);
      expect(() =>
        curveSlabs(crop, offset, { kind: 'disk', c: { x: 150, y: 220 }, r: 5 }, [], six),
      ).toThrow('curveSlabs takes a stroke or a curve');

      // B. Occlusion. A disk on the line comes within 1 px of the pixel centres 156.5–169.5, all of slab 1
      // (centres 146.5–169.5); a disk above slab 3 stays 1.5 px clear of the tube's top row; one exempt
      // pixel sits at arc 118, in slab 4.
      const others: Prim[] = [
        { kind: 'disk', c: { x: 163.1, y: 220.5 }, r: 6 },
        { kind: 'disk', c: { x: 206.5, y: 208 }, r: 6 },
      ];
      const exempt = new Uint8Array(200 * 40);
      exempt[20 * 200 + 128] = 1;
      const hidden = curveSlabs(crop, offset, flat, others, { ...six, exempt });
      expect(flags(hidden, 'occluded')).toEqual([false, true, false, false, true, false]);
      expect(flags(hidden, 'measured')).toEqual([true, false, true, true, false, true]);
      for (const s of hidden.filter((x) => x.measured)) expect(s.width).toBeLessThan(0.02);
      // Exactly 1 px counts as within: a stroke whose top edge (y = 226.5) lies 1 px below the tube's last
      // row of centres (225.5), over columns of slab 3 alone, occludes that slab.
      const under: Prim[] = [
        { kind: 'stroke', a: { x: 198, y: 229 }, b: { x: 214, y: 229 }, h: 2.5 },
      ];
      expect(flags(curveSlabs(crop, offset, flat, under, six), 'occluded')).toEqual([
        false,
        false,
        false,
        true,
        false,
        false,
      ]);

      // C. Clipping, at exact touch: slabs of 24.5 px along a stroke entering a 35 px image 19.25 px
      // before its edge. The middle slab's tube (h + 3 = 5.25 px) touches both edges and stays inside.
      const touch = { ...base, slab: 24.5, from: 0, to: 73.5 };
      const tall = {
        kind: 'stroke' as const,
        a: { x: 30.5, y: -19.25 },
        b: { x: 30.5, y: 78.75 },
        h,
      };
      const upright = curveSlabs(
        paint(60, 35, [{ colour: FG, cover: (px, py) => hStroke(-19.25, 78.75, 30.5, h)(py, px) }]),
        zero,
        tall,
        [],
        touch,
      );
      expect(flags(upright, 'clipped')).toEqual([true, false, true]);
      expect(upright[1]?.width).toBeLessThan(0.02);
      const wide = {
        kind: 'stroke' as const,
        a: { x: -19.25, y: 30.5 },
        b: { x: 78.75, y: 30.5 },
        h,
      };
      const level = curveSlabs(
        paint(35, 60, [{ colour: FG, cover: hStroke(-19.25, 78.75, 30.5, h) }]),
        zero,
        wide,
        [],
        touch,
      );
      expect(flags(level, 'clipped')).toEqual([true, false, true]);
      expect(level[1]?.width).toBeLessThan(0.02);
      // One end is enough: a slab that starts 0.75 px inside the image at its near edge (from 20), or
      // ends 0.75 px inside it at its far edge (from 29), has its tube outside and the rest well inside.
      for (const [stroke, blank] of [
        [tall, paint(60, 35, [])],
        [wide, paint(35, 60, [])],
      ] as const)
        for (const from of [20, 29])
          expect(
            flags(
              curveSlabs(blank, zero, stroke, [], { ...touch, from, to: from + 24.5 }),
              'clipped',
            ),
          ).toEqual([true]);
      // On a curve too the slab's own end decides: a shallow curve whose slab ends (arc 64) 3.2 px from
      // the right edge, every earlier point farther from it, is clipped; on an image 3 px wider it is not.
      const [la, lc, lb] = [
        { x: 10, y: 30 },
        { x: 60, y: 20 },
        { x: 110, y: 30 },
      ];
      const endX =
        quad(la, lc, lb)
          .walk()
          .find((q) => q.s >= 64)?.at.x ?? 0;
      const across = (p: Point) => ({ x: p.x + 76.8 - endX, y: p.y });
      const lean = curveOf(across(la), across(lc), across(lb), h);
      const last = { ...base, from: 40, to: 64 };
      expect(flags(curveSlabs(paint(80, 60, []), zero, lean, [], last), 'clipped')).toEqual([true]);
      expect(flags(curveSlabs(paint(83, 60, []), zero, lean, [], last), 'clipped')).toEqual([
        false,
      ]);

      // D. A bulge: an arch whose apex (y = 5) comes within the tube's reach of the top edge while the
      // slab's two ends lie well inside — clipped; the same arch on an image reaching 10 px higher is not.
      const arch = curveOf({ x: 10, y: 30 }, { x: 60, y: -20 }, { x: 110, y: 30 }, h);
      const span =
        quad({ x: 10, y: 30 }, { x: 60, y: -20 }, { x: 110, y: 30 }).walk().at(-1)?.s ?? 0;
      const one = { ...base, slab: span / 2, from: 0.3 * span, to: 0.925 * span };
      expect(flags(curveSlabs(paint(120, 60, []), zero, arch, [], one), 'clipped')).toEqual([true]);
      expect(
        flags(curveSlabs(paint(120, 70, []), { x: 0, y: -10 }, arch, [], one), 'clipped'),
      ).toEqual([false]);

      // E. A tight bend, turned three ways off the axes: by the curve's own derivatives its radius of
      // curvature falls below h + 3 over arc 41.9–46.2 alone, inside the fifth and sixth slabs of 8 px.
      const eight = { ...base, slab: 8, from: 4, to: 84 };
      for (const angle of [0.5, 0.9, 2.2]) {
        const turn = (p: Point) => ({
          x: 70 + (p.x - 40) * Math.cos(angle) - (p.y - 40) * Math.sin(angle),
          y: 70 + (p.x - 40) * Math.sin(angle) + (p.y - 40) * Math.cos(angle),
        });
        const [ta, tc, tb] = [
          turn({ x: 25, y: 40 }),
          turn({ x: 40, y: -40 }),
          turn({ x: 55, y: 40 }),
        ];
        const path = quad(ta, tc, tb).walk();
        const want = Array.from({ length: 10 }, (_, i) =>
          path.some((q) => q.radius < h + 3 && q.s >= 4 + 8 * i && q.s < 12 + 8 * i),
        );
        expect(want).toEqual([false, false, false, false, true, true, false, false, false, false]);
        const bends = curveSlabs(paint(140, 140, []), zero, curveOf(ta, tc, tb, h), [], eight);
        expect(flags(bends, 'irregular')).toEqual(want);
        expect(flags(bends, 'clipped')).toEqual(want.map(() => false));
        expect(flags(bends, 'measured')).toEqual(want.map((tightHere) => !tightHere));
      }

      // F. A curved band (radius 15 px at its apex): its area sits off its centreline, and an exact
      // capture still reads zero width and centre; with no ink at all a 16 px slab reads the whole
      // width, 2h, and no centre.
      const [ba, bc, bb] = [
        { x: 20, y: 60 },
        { x: 50, y: 0 },
        { x: 80, y: 60 },
      ];
      const round = quad(ba, bc, bb);
      const mid = { ...base, slab: 16, from: 12, to: (round.walk().at(-1)?.s ?? 0) - 12 };
      const drawn = curveSlabs(round.tube(100, 70, h), zero, curveOf(ba, bc, bb, h), [], mid);
      expect(drawn.length).toBeGreaterThanOrEqual(3);
      for (const s of drawn) {
        expect(s.measured).toBe(true);
        expect(s.width).toBeLessThan(0.05);
        expect(s.centre).toBeLessThan(0.05);
      }
      for (const s of curveSlabs(paint(100, 70, []), zero, curveOf(ba, bc, bb, h), [], mid)) {
        // A slab holds the pixels whose centres project into it: each end moves the sum by half a pixel row at most.
        expect(Math.abs(s.width - 2 * h)).toBeLessThan((2 * h) / 16);
        expect(s.centre).toBe(Infinity);
      }

      // G. The tube ends at h + 3: a second stroke 12 px beside a slanted one, in the same colour and
      // inside its stretches' boxes, changes no slab of it.
      const slant = {
        kind: 'stroke' as const,
        a: { x: 20.3, y: 20.7 },
        b: { x: 180.3, y: 140.7 },
        h,
      };
      const beside = {
        kind: 'stroke' as const,
        a: { x: 13.1, y: 30.3 },
        b: { x: 173.1, y: 150.3 },
        h,
      };
      const inside = (s: typeof slant) => (x: number, y: number) => {
        const t = (x - s.a.x) * 0.8 + (y - s.a.y) * 0.6;
        return t >= 0 && t <= 200 && Math.abs(-(x - s.a.x) * 0.6 + (y - s.a.y) * 0.8) <= h;
      };
      const pair = paint(200, 170, [
        { colour: FG, cover: fine((x, y) => inside(slant)(x, y) || inside(beside)(x, y)) },
      ]);
      const apart = curveSlabs(pair, zero, slant, [beside], { ...base, from: 24, to: 168 });
      expect(apart.length).toBe(6);
      for (const s of apart) {
        expect(s.measured).toBe(true);
        expect(s.width).toBeLessThan(0.05);
        expect(s.centre).toBeLessThan(0.05);
      }

      // H. The tube's last row and column of pixels count, at the image's own edge: a stroke whose tube
      // touches the bottom edge (then the right edge), with one stray pixel of ink in that last row
      // (column) beside slab 2, reads that pixel's area there and nothing elsewhere.
      const low = {
        kind: 'stroke' as const,
        a: { x: 10.5, y: 34.75 },
        b: { x: 190.5, y: 34.75 },
        h,
      };
      const stray = (px: number, py: number) =>
        px === 80 && py === 39 ? 1 : hStroke(10.5, 190.5, 34.75, h)(px, py);
      const right = {
        kind: 'stroke' as const,
        a: { x: 34.75, y: 10.5 },
        b: { x: 34.75, y: 190.5 },
        h,
      };
      for (const edge of [
        curveSlabs(paint(200, 40, [{ colour: FG, cover: stray }]), zero, low, [], six),
        curveSlabs(
          paint(40, 200, [{ colour: FG, cover: (px, py) => stray(py, px) }]),
          zero,
          right,
          [],
          six,
        ),
      ]) {
        expect(flags(edge, 'measured')).toEqual([true, true, true, true, true, true]);
        expect(edge.map((s) => s.width > 0.02)).toEqual([false, false, true, false, false, false]);
        expect(edge[2]?.width).toBeCloseTo(1 / 24, 3);
      }

      // I. A pixel belongs to the slab its centre projects into, the slab's first arc length included:
      // with one column of the stroke missing where slab 0 starts (arc 12) and one where slab 2 starts
      // (arc 60), those two slabs read the missing column, 2h px² over 24 px, and the others nothing. A
      // slab's 46 partly covered pixels are each recovered within 0.0032 of their coverage (half a code
      // over the colour span), 0.006 px of width together.
      const notched = paint(200, 40, [
        {
          colour: FG,
          cover: (px, py) => (px === 22 || px === 70 ? 0 : hStroke(10.5, 190.5, 20.5, h)(px, py)),
        },
      ]);
      const cut = curveSlabs(notched, offset, flat, [], six);
      expect(cut.map((s) => s.width > 0.02)).toEqual([true, false, true, false, false, false]);
      for (const k of [0, 2])
        expect(Math.abs((cut[k]?.width ?? 0) - (2 * h) / 24)).toBeLessThan(0.006);

      // J. The centre is the offset along the stroke's normal: the slanted stroke drawn 0.6 px along its
      // normal (−0.6, 0.8) reads centre 0.6 px at every slab, and its width still.
      const moved = { ...slant, a: { x: slant.a.x - 0.36, y: slant.a.y + 0.48 } };
      const aside = curveSlabs(
        paint(200, 170, [{ colour: FG, cover: fine(inside(moved)) }]),
        zero,
        slant,
        [],
        { ...base, from: 24, to: 168 },
      );
      expect(aside.length).toBe(6);
      for (const s of aside) {
        expect(s.width).toBeLessThan(0.05);
        expect(Math.abs(s.centre - 0.6)).toBeLessThan(0.03);
      }
    },
  );
});

describe('g4d K3 synthetic scenes', () => {
  // The adapter's input (src/network/asset.ts NetworkScene) and K3's isolated primitives: nothing but the
  // concepts and lines asked for, in the plain recommendation style, no label below the maximum zoom.
  it('F35 a synthetic scene holds the given concepts and lines alone, as plain recommendation lines, with no label up to the maximum zoom and its two envelopes in agreement', () => {
    const scene: NetworkScene = syntheticScene(
      [
        { id: 'a', x: 1, y: 2 },
        { id: 'b', x: -3, y: 4.5 },
      ],
      [
        ['a', 'b'],
        ['b', 'a'],
      ],
    );
    const { network, layout } = scene;
    expect(layout.envelope.network).toEqual(network.envelope);
    expect(network.classes).toEqual([]);
    expect(network.loops).toEqual([]);
    expect(network.concepts.map((c) => [c.id, c.class])).toEqual([
      ['a', null],
      ['b', null],
    ]);
    expect(network.lines.map((l) => [l.source, l.target])).toEqual([
      ['a', 'b'],
      ['b', 'a'],
    ]);
    expect(new Set(network.lines.map((l) => l.id)).size).toBe(2);
    for (const line of network.lines)
      expect([line.kind, line.superseded, line.guarded, line.occurrences]).toEqual([
        'recommendation',
        false,
        false,
        [],
      ]);
    expect(layout.nodes.map((n) => [n.id, n.x, n.y])).toEqual([
      ['a', 1, 2],
      ['b', -3, 4.5],
    ]);
    for (const node of layout.nodes) {
      expect(node.label).toEqual([]);
      expect(node.reveal).toBeGreaterThan(METRICS.maxZoom);
    }
    expect(layout.blocks).toEqual([]);
    expect(layout.focus).toEqual({});
  });
});

describe("g4d K3's predicates", () => {
  it('F5 alpha recovery: fg → 1, bg → 0, the midpoint → 0.5; equal endpoints refuse', () => {
    expect(alphaOf(FG, FG, BG)).toBe(1);
    expect(alphaOf(BG, FG, BG)).toBe(0);
    expect(alphaOf([140, 163, 194], FG, BG)).toBeCloseTo(0.5, 2);
    expect(() => alphaOf(FG, BG, BG)).toThrow('foreground and background are the same colour');
  });

  it('F6 slabs: an exact stroke passes; 1 px across, ±1 px width and an absent stroke each refuse', () => {
    const y0 = 20.5;
    const h = 2.25;
    const image = paint(120, 40, [{ colour: FG, cover: hStroke(5, 115, y0, h) }]);
    const at = { t0: 12, t1: 108, slab: 12, fg: FG, bg: BG };
    const stroke = { a: { x: 5, y: y0 }, b: { x: 115, y: y0 }, h };
    const clean = slabs(image, { x: 0, y: 0 }, stroke, at);
    expect(strokeFaults(clean)).toEqual([]);
    expect(Math.max(...clean.slabs.map((s) => s.width))).toBeLessThan(0.05);
    const across = strokeFaults(
      slabs(
        image,
        { x: 0, y: 0 },
        { ...stroke, a: { x: 5, y: y0 + 1 }, b: { x: 115, y: y0 + 1 } },
        at,
      ),
    );
    expect(across.some((f) => /^slab \d+ centre off/u.test(f))).toBe(true);
    for (const dh of [0.5, -0.5])
      expect(
        strokeFaults(slabs(image, { x: 0, y: 0 }, { ...stroke, h: h + dh }, at)).some((f) =>
          /^slab \d+ width off/u.test(f),
        ),
      ).toBe(true);
    const empty = paint(120, 40, []);
    expect(strokeFaults(slabs(empty, { x: 0, y: 0 }, stroke, at))).toContain(
      'slab 0 width off 4.500 px',
    );
  });

  // K3's bounds are inclusive ("slab width ≤ 0.35 and centre ≤ 0.45 device px", g4d.md K3).
  it('F34 slab bounds are inclusive: a slab exactly at 0.35 px width and 0.45 px centre passes, one past either is refused by name', () => {
    expect(strokeFaults({ slabs: [{ width: 0.35, centre: 0.45 }] })).toEqual([]);
    expect(
      strokeFaults({
        slabs: [
          { width: 0.351, centre: 0 },
          { width: 0, centre: 0.451 },
        ],
      }),
    ).toEqual(['slab 0 width off 0.351 px', 'slab 1 centre off 0.451 px']);
  });

  it('F36 slab windows partition the span: a stroke whose pixel centres fall on every slab end still reads eight exact slabs', () => {
    const y0 = 20.5;
    const h = 2.25;
    const image = paint(120, 40, [{ colour: FG, cover: hStroke(4.5, 115.5, y0, h) }]);
    const stroke = { a: { x: 4.5, y: y0 }, b: { x: 115.5, y: y0 }, h };
    const read = slabs(image, { x: 0, y: 0 }, stroke, {
      t0: 12,
      t1: 108,
      slab: 12,
      fg: FG,
      bg: BG,
    });
    expect(read.slabs).toHaveLength(8);
    expect(strokeFaults(read)).toEqual([]);
    expect(Math.max(...read.slabs.map((s) => s.width))).toBeLessThan(0.05);
  });

  // F30 + F31 paint with colours whose blue carries a third of the alpha, so a misread channel moves a reading.
  const INK = [30, 60, 220];
  const PAPER = [240, 230, 20];
  type Box = { x0: number; y0: number; x1: number; y1: number };
  /** The image of true coverages (one array per shape, summed) over PAPER, cropped to `box`. */
  const shot = (covers: Float64Array[], box: Box) => {
    const [width, height] = [box.x1 - box.x0, box.y1 - box.y0];
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      const alpha = Math.min(
        1,
        covers.reduce((sum, cover) => sum + (cover[i] ?? 0), 0),
      );
      INK.forEach(
        (v, k) => (rgba[4 * i + k] = Math.round((PAPER[k] ?? 0) * (1 - alpha) + v * alpha)),
      );
      rgba[4 * i + 3] = 255;
    }
    return { image: { width, height, rgba }, offset: { x: box.x0, y: box.y0 } };
  };

  it(
    'F30 slabs at oblique angles on an offset crop: an exact stroke reads zero at every slab, its caps included; measured d to one side and 2δ wider it reads d and 2δ; ink outside the tube and a crop through the stroke never count',
    { timeout: 60_000 },
    () => {
      const slab = 6;
      const t0 = -9;
      // Bounds with headroom over 3,000 runs: an exact stroke read ≤ 0.061 wide and ≤ 0.029 off centre; against a
      // moved, resized gold ≤ 0.224 and ≤ 0.150 — two unlike shapes file their rim pixels apart at the slab ends.
      const EXACT = { width: 0.1, centre: 0.05 };
      const MOVED = { width: 0.3, centre: 0.2 };
      /** A butt stroke as its own rectangle, by its four sides' half-planes: each device pixel's coverage, 16 × 16 samples at the rim. */
      const rect = (a: Point, theta: number, length: number, h: number, box: Box) => {
        const [ux, uy] = [Math.cos(theta), Math.sin(theta)];
        const b = { x: a.x + length * ux, y: a.y + length * uy };
        const corners = [
          [a.x - h * uy, a.y + h * ux],
          [b.x - h * uy, b.y + h * ux],
          [b.x + h * uy, b.y - h * ux],
          [a.x + h * uy, a.y - h * ux],
        ];
        // Per side: a point on it and its unit direction; a point's depth = its distance inside that line.
        const sides = new Float64Array(
          corners.flatMap(([px = 0, py = 0], k) => {
            const [qx = 0, qy = 0] = corners[(k + 1) % 4] ?? [];
            const run = Math.hypot(qx - px, qy - py);
            return [px, py, (qx - px) / run, (qy - py) / run];
          }),
        );
        const depth = (x: number, y: number) => {
          let least = Infinity;
          for (let k = 0; k < 16; k += 4) {
            const inside =
              (sides[k + 3] ?? 0) * (x - (sides[k] ?? 0)) -
              (sides[k + 2] ?? 0) * (y - (sides[k + 1] ?? 0));
            if (inside < least) least = inside;
          }
          return least;
        };
        const width = box.x1 - box.x0;
        const cover = new Float64Array(width * (box.y1 - box.y0));
        for (let i = 0; i < cover.length; i++) {
          const [X, Y] = [box.x0 + (i % width), box.y0 + Math.floor(i / width)];
          // A pixel reaches 0.71 px from its centre: deeper than that it is full, farther out empty.
          const centre = depth(X + 0.5, Y + 0.5);
          if (centre >= 0.75) cover[i] = 1;
          else if (centre > -0.75) {
            let n = 0;
            for (let u = 0; u < 16; u++)
              for (let v = 0; v < 16; v++)
                if (depth(X + (u + 0.5) / 16, Y + (v + 0.5) / 16) >= 0) n += 1;
            cover[i] = n / 256;
          }
        }
        return cover;
      };
      holds(
        fc.property(
          // Every measure on an integer grid: a red shrinks in a bounded number of steps to a short counterexample.
          fc.record({
            quadrant: fc.integer({ min: 0, max: 3 }),
            // Clear of the axes: there the 8 × 8 gold resolves an edge to 1/16 px (F31 takes the axes on its grid).
            lean: fc
              .integer({ min: 0, max: 400 })
              .map((k) => 0.2 + (k * (Math.PI / 2 - 0.4)) / 400),
            h: fc.integer({ min: 0, max: 80 }).map((k) => 1 + k / 40),
            ax: fc.integer({ min: -3000, max: 3000 }).map((k) => k / 10),
            ay: fc.integer({ min: -3000, max: 3000 }).map((k) => k / 10),
            length: fc.integer({ min: 240, max: 360 }).map((k) => k / 10),
            d: fc.integer({ min: 60, max: 150 }).map((k) => k / 100),
            dh: fc.integer({ min: 30, max: 60 }).map((k) => k / 100),
            left: fc.boolean(),
            thin: fc.boolean(),
            beside: fc.boolean(),
          }),
          ({ quadrant, lean, h, ax, ay, length, d, dh, left, thin, beside }) => {
            const theta = (quadrant * Math.PI) / 2 + lean;
            const [ux, uy] = [Math.cos(theta), Math.sin(theta)];
            const a = { x: ax, y: ay };
            const end = (from: Point, t: number) => ({ x: from.x + t * ux, y: from.y + t * uy });
            const across = (from: Point, n: number) => ({ x: from.x - n * uy, y: from.y + n * ux });
            const stroke = (from: Point, half: number) => ({
              a: from,
              b: end(from, length),
              h: half,
            });
            // The neighbour's near edge lies 3.5 px past this stroke's tube, clear of the moved reading's too.
            const reach = h + 3 + 3.5 + 1.5;
            const hull = [-12, length + 12].flatMap((t) =>
              [-(reach + 4), reach + 4].map((n) => across(end(a, t), n)),
            );
            const box = {
              x0: Math.floor(Math.min(...hull.map((p) => p.x))),
              y0: Math.floor(Math.min(...hull.map((p) => p.y))),
              x1: Math.ceil(Math.max(...hull.map((p) => p.x))),
              y1: Math.ceil(Math.max(...hull.map((p) => p.y))),
            };
            const whole = shot(
              [
                rect(a, theta, length, h, box),
                rect(across(end(a, 3), (beside ? 1 : -1) * reach), theta, length - 6, 1.5, box),
              ],
              box,
            );
            const at = { t0, t1: length + 9, slab, fg: INK, bg: PAPER };
            /** The length of slab k that lies on the stroke. */
            const on = (k: number) =>
              Math.max(0, Math.min(t0 + (k + 1) * slab, length) - Math.max(t0 + k * slab, 0));

            const exact = slabs(whole.image, whole.offset, stroke(a, h), at).slabs;
            expect(exact).toHaveLength(Math.floor((length + 18) / slab));
            exact.forEach((s, k) => {
              expect(s.width).toBeLessThan(EXACT.width);
              if (on(k) === slab) expect(s.centre).toBeLessThan(EXACT.centre);
              if (t0 + (k + 1) * slab <= -1) expect(s.centre).toBe(Infinity);
            });

            const moved = slabs(
              whole.image,
              whole.offset,
              stroke(across(a, left ? d : -d), h + (thin ? dh : -dh)),
              at,
            ).slabs;
            moved.forEach((s, k) => {
              expect(Math.abs(s.width - (2 * dh * on(k)) / slab)).toBeLessThan(MOVED.width);
              if (on(k) === slab) expect(Math.abs(s.centre - d)).toBeLessThan(MOVED.centre);
            });

            // A crop through the stroke's middle cuts the capture and the gold alike.
            const middle = end(a, length / 2);
            const width = Math.floor(middle.x) - box.x0;
            const height = Math.floor(middle.y) - box.y0;
            const rgba = new Uint8Array(width * height * 4);
            for (let y = 0; y < height; y++)
              rgba.set(
                whole.image.rgba.subarray(
                  4 * y * whole.image.width,
                  4 * (y * whole.image.width + width),
                ),
                4 * y * width,
              );
            for (const s of slabs({ width, height, rgba }, whole.offset, stroke(a, h), at).slabs)
              expect(s.width).toBeLessThan(EXACT.width);
          },
        ),
      );
    },
  );

  it(
    'F31 slabs along the axes, on the 1/8 px grid the gold resolves exactly: a stroke cut short, either way round, reads the length one side lacks at each slab and no centre where one side holds nothing',
    { timeout: 60_000 },
    () => {
      const slab = 8;
      const t0 = -12;
      /** An axis-aligned butt stroke's exact box-filter coverage over `box`: from (x0, y0) to (x1, y1), device px. */
      const bar = (x0: number, y0: number, x1: number, y1: number, box: Box) => {
        const width = box.x1 - box.x0;
        const cover = new Float64Array(width * (box.y1 - box.y0));
        for (let i = 0; i < cover.length; i++) {
          const [X, Y] = [box.x0 + (i % width), box.y0 + Math.floor(i / width)];
          cover[i] =
            Math.max(0, Math.min(X + 1, x1) - Math.max(X, x0)) *
            Math.max(0, Math.min(Y + 1, y1) - Math.max(Y, y0));
        }
        return cover;
      };
      holds(
        fc.property(
          fc.record({
            turn: fc.integer({ min: 0, max: 3 }),
            eighths: fc.integer({ min: 8, max: 24 }),
            phase: fc.integer({ min: 0, max: 7 }),
            ax: fc.integer({ min: -300, max: 300 }),
            ay: fc.integer({ min: -300, max: 300 }),
            length: fc.integer({ min: 24, max: 40 }),
            cut: fc.integer({ min: 30, max: 70 }),
          }),
          ({ turn, eighths, phase, ax, ay, length, cut }) => {
            // The stroke runs +x, +y, −x or −y from a pixel corner, its centreline `phase` eighths off the grid.
            const [ux = 1, uy = 0] =
              [
                [1, 0],
                [0, 1],
                [-1, 0],
                [0, -1],
              ][turn] ?? [];
            const h = eighths / 8;
            const a = { x: ax + (uy === 0 ? 0 : phase / 8), y: ay + (ux === 0 ? 0 : phase / 8) };
            const short = Math.round((cut / 100) * length * 8) / 8;
            const stroke = (to: number) => ({ a, b: { x: a.x + to * ux, y: a.y + to * uy }, h });
            const box = { x0: ax - 60, y0: ay - 60, x1: ax + 60, y1: ay + 60 };
            const drawn = (to: number) => {
              const b = stroke(to).b;
              return shot(
                [
                  bar(
                    Math.min(a.x, b.x) - Math.abs(uy) * h,
                    Math.min(a.y, b.y) - Math.abs(ux) * h,
                    Math.max(a.x, b.x) + Math.abs(uy) * h,
                    Math.max(a.y, b.y) + Math.abs(ux) * h,
                    box,
                  ),
                ],
                box,
              );
            };
            const at = { t0, t1: length + 12, slab, fg: INK, bg: PAPER };
            const on = (k: number, to: number) =>
              Math.max(0, Math.min(t0 + (k + 1) * slab, to) - Math.max(t0 + k * slab, 0));
            const whole = drawn(length);
            const cutShort = drawn(short);
            const lacking = slabs(cutShort.image, cutShort.offset, stroke(length), at).slabs;
            const extra = slabs(whole.image, whole.offset, stroke(short), at).slabs;
            for (const read of [lacking, extra]) {
              expect(read).toHaveLength(Math.floor((length + 24) / slab));
              read.forEach((s, k) => {
                expect(
                  Math.abs(s.width - (2 * h * (on(k, length) - on(k, short))) / slab),
                ).toBeLessThan(0.02);
                if (on(k, short) > 0) expect(s.centre).toBeLessThan(0.02);
                else expect(s.centre).toBe(Infinity);
              });
            }
          },
        ),
      );

      const one = shot([bar(10, 18, 70, 22, { x0: 0, y0: 0, x1: 80, y1: 40 })], {
        x0: 0,
        y0: 0,
        x1: 80,
        y1: 40,
      });
      const stroke = { a: { x: 10, y: 20 }, b: { x: 70, y: 20 }, h: 2 };
      const at = { slab, fg: INK, bg: PAPER };
      expect(slabs(one.image, one.offset, stroke, { ...at, t0: 20, t1: 28 }).slabs).toHaveLength(1);
      expect(() => slabs(one.image, one.offset, stroke, { ...at, t0: 20, t1: 27.9 })).toThrow(
        'no whole slab between t0 and t1',
      );
      expect(() =>
        slabs(one.image, one.offset, { ...stroke, b: stroke.a }, { ...at, t0: 20, t1: 28 }),
      ).toThrow('a stroke needs two distinct ends');
    },
  );

  it('F7 mass: an exact disk passes; moved 1 px it refuses on its centroid, absent on its mass', () => {
    const disk = { kind: 'disk' as const, c: { x: 20.3, y: 18.6 }, r: 9 };
    const window = (x: number, y: number) => Math.hypot(x - disk.c.x, y - disk.c.y) <= disk.r + 3;
    const read = (cx: number, cy: number) =>
      massOf(
        paint(44, 40, [
          { colour: DOT, cover: fine((x, y) => Math.hypot(x - cx, y - cy) <= disk.r) },
        ]),
        { x: 0, y: 0 },
        { window, gold: [disk], fg: DOT, bg: BG },
      );
    expect(massFaults('dot', read(20.3, 18.6))).toEqual([]);
    expect(massFaults('dot', read(21.3, 18.6))).toEqual([
      expect.stringMatching(/^dot: centroid off/u),
    ]);
    const absent = massOf(
      paint(44, 40, []),
      { x: 0, y: 0 },
      { window, gold: [disk], fg: DOT, bg: BG },
    );
    expect(massFaults('dot', absent)).toEqual([
      expect.stringMatching(/^dot: mass off/u),
      'dot: centroid off Infinity px',
    ]);
    expect(
      massFaults(
        'dot',
        massOf(
          paint(44, 40, []),
          { x: 0, y: 0 },
          { window: () => false, gold: [disk], fg: DOT, bg: BG },
        ),
      ),
    ).toContain('dot: empty window');
  });

  it('F50 mass, clause by clause: an offset crop reads the disk it holds, with or without the box of its window; a window holds the pixels whose centres it holds and no other; pixels within 1 px of an excluded primitive leave both sums, exactly 1 px included; ink without gold refuses as an empty window; the limit is 1 px² while a tenth of the gold is less and a tenth of the gold beyond, both bounds inclusive', () => {
    const ink = (c: Point, r: number) => fine((x, y) => Math.hypot(x - c.x, y - c.y) <= r);
    const zero = { x: 0, y: 0 };
    const area = Math.PI * 81;

    // 1. A crop at offset (100, 200): window and gold in device px, the image in its own.
    const offset = { x: 100, y: 200 };
    const disk = { kind: 'disk' as const, c: { x: 120.3, y: 218.4 }, r: 9 };
    const local = { x: 20.3, y: 18.4 };
    const crop = paint(44, 40, [{ colour: DOT, cover: ink(local, 9) }]);
    const window = (x: number, y: number) => Math.hypot(x - disk.c.x, y - disk.c.y) <= 12;
    const at = { window, gold: [disk], fg: DOT, bg: BG };
    const whole = massOf(crop, offset, at);
    let held = 0;
    for (let py = 0; py < 40; py++)
      for (let px = 0; px < 44; px++) if (window(px + 100.5, py + 200.5)) held += 1;
    expect(whole.pixels).toBe(held);
    expect(Math.abs(whole.gold - area)).toBeLessThan(0.5);
    expect(Math.abs(whole.mass - area)).toBeLessThan(0.5);
    expect(whole.centroid).toBeLessThan(0.02);
    expect(massFaults('dot', whole)).toEqual([]);
    // The window's own bounds change nothing: its first column (centre 108.5) and first row (206.5)
    // start less than half a pixel inside them.
    const box = { left: 108.3, right: 132.3, top: 206.4, bottom: 230.4 };
    expect(window(108.5, 218.5) && window(120.5, 206.5)).toBe(true);
    expect(massOf(crop, offset, { ...at, box })).toEqual(whole);

    // 2. A window is read at pixel centres, over the whole image: each half plane through a disk centred
    // on a pixel corner holds its own columns or rows and half the disk.
    const centred = { kind: 'disk' as const, c: { x: 20, y: 18 }, r: 9 };
    const halved = paint(44, 40, [{ colour: DOT, cover: ink(centred.c, 9) }]);
    const halves: [(x: number, y: number) => boolean, number][] = [
      [(x) => x < 20, 20 * 40],
      [(x) => x > 20, 24 * 40],
      [(_, y) => y < 18, 44 * 18],
      [(_, y) => y > 18, 44 * 22],
    ];
    for (const [side, pixels] of halves) {
      const m = massOf(halved, zero, { ...at, window: side, gold: [centred] });
      expect(m.pixels).toBe(pixels);
      expect(Math.abs(m.gold - area / 2)).toBeLessThan(0.5);
      expect(Math.abs(m.mass - area / 2)).toBeLessThan(0.5);
    }

    // 3. An excluded stroke across the disk, butt end inside it: every pixel whose centre lies within
    // 1 px of the stroke leaves both sums — the rows of centres exactly 1 px from its edges (212.5 and
    // 217.5) and the column 1 px past its end (127.5) included — and the exact capture still passes.
    const bar = { kind: 'stroke' as const, a: { x: 100, y: 215 }, b: { x: 126.5, y: 215 }, h: 1.5 };
    const clear = (x: number, y: number) =>
      Math.hypot(Math.max(100 - x, 0, x - 126.5), Math.max(Math.abs(y - 215) - 1.5, 0)) > 1;
    expect([
      clear(120.5, 212.5),
      clear(120.5, 211.5),
      clear(127.5, 215.5),
      clear(128.5, 215.5),
    ]).toEqual([false, true, false, true]);
    const cover = ink(local, 9);
    const kept = { pixels: 0, gold: 0 };
    for (let py = 0; py < 40; py++)
      for (let px = 0; px < 44; px++)
        if (window(px + 100.5, py + 200.5) && clear(px + 100.5, py + 200.5)) {
          kept.pixels += 1;
          kept.gold += cover(px, py);
        }
    const part = massOf(crop, offset, { ...at, exclude: [bar] });
    expect(part.pixels).toBe(kept.pixels);
    expect(kept.pixels).toBeLessThan(held - 100);
    expect(Math.abs(part.gold - kept.gold)).toBeLessThan(0.5);
    expect(Math.abs(part.mass - kept.gold)).toBeLessThan(0.5);
    expect(massFaults('dot', part)).toEqual([]);

    // 4. Ink where the gold has none: an empty window by name, beside its mass and its missing centroid.
    expect(massFaults('dot', massOf(crop, offset, { ...at, gold: [] }))).toEqual([
      'dot: empty window',
      expect.stringMatching(/^dot: mass off 25\d\.\d\d px² \(limit 1\.00\)$/u),
      'dot: centroid off Infinity px',
    ]);

    // 5. The limit. A dot of 7.07 px² (r = 1.5) passes 0.85 px² short and refuses 1.76 px² short: 1 px²,
    // not a tenth of its gold. The disk of 254.5 px² passes 16.7 px² short and refuses 32.8 px² short.
    const tiny = { kind: 'disk' as const, c: { x: 20.3, y: 18.6 }, r: 1.5 };
    const drawn = (gold: typeof tiny, r: number) =>
      massOf(paint(44, 40, [{ colour: DOT, cover: ink(gold.c, r) }]), zero, {
        ...at,
        window: (x, y) => Math.hypot(x - gold.c.x, y - gold.c.y) <= gold.r + 3,
        gold: [gold],
      });
    expect(drawn(tiny, 1.4069).limit).toBe(1);
    expect(massFaults('dot', drawn(tiny, 1.4069))).toEqual([]);
    expect(massFaults('dot', drawn(tiny, 1.3))).toEqual([
      expect.stringMatching(/^dot: mass off 1\.\d\d px² \(limit 1\.00\)$/u),
    ]);
    const large = { ...tiny, r: 9 };
    expect(Math.abs(drawn(large, 8.7).limit - area / 10)).toBeLessThan(0.05);
    expect(massFaults('dot', drawn(large, 8.7))).toEqual([]);
    expect(massFaults('dot', drawn(large, 8.4))).toEqual([
      expect.stringMatching(/^dot: mass off 3\d\.\d\d px² \(limit 25\.4\d\)$/u),
    ]);

    // 6. Both bounds are inclusive (K3: mass ≤ max(1 px², 10 %), centroid ≤ 0.45 px).
    const edge = { pixels: 9, mass: 8, gold: 9, error: 1, limit: 1, centroid: 0.45 };
    expect(massFaults('dot', edge)).toEqual([]);
    expect(massFaults('dot', { ...edge, error: 1.01 })).toEqual([
      'dot: mass off 1.01 px² (limit 1.00)',
    ]);
    expect(massFaults('dot', { ...edge, centroid: 0.451 })).toEqual(['dot: centroid off 0.451 px']);
  });

  it('F8 band: an exact scene passes; +2 codes on a solid pixel refuses there; the 1 px band and hidden contours never exempt a solid pixel', () => {
    const stroke = {
      kind: 'stroke' as const,
      a: { x: 2, y: 20.5 },
      b: { x: 78, y: 20.5 },
      h: 2.25,
    };
    const disk = { kind: 'disk' as const, c: { x: 40.5, y: 20.5 }, r: 12 };
    const inDisk = (x: number, y: number) => Math.hypot(x - disk.c.x, y - disk.c.y) <= disk.r;
    const image = paint(80, 40, [
      { colour: FG, cover: hStroke(2, 78, 20.5, 2.25) },
      { colour: DOT, cover: fine(inDisk) },
    ]);
    const groups = [
      { colour: FG, prims: [stroke] },
      { colour: DOT, prims: [disk] },
    ];
    const clean = bandCheck(image, { x: 0, y: 0 }, groups, BG);
    expect(clean.over).toBe(0);
    expect(clean.worst).toBeLessThanOrEqual(BOUNDS.band);
    // A stroke-interior pixel, a disk-interior pixel ON the hidden stroke contour, a background pixel.
    for (const [x, y] of [
      [10, 20],
      [40, 22],
      [60, 5],
    ] as const) {
      const planted = { ...image, rgba: image.rgba.slice() };
      planted.rgba[4 * (y * 80 + x)] = (planted.rgba[4 * (y * 80 + x)] ?? 0) + 2;
      const r = bandCheck(planted, { x: 0, y: 0 }, groups, BG);
      expect(r.over).toBe(1);
      expect(r.first).toMatchObject({ x, y });
    }
    // A pixel whose centre lies within 1 device px of the visible stroke edge is exempt.
    const edge = { ...image, rgba: image.rgba.slice() };
    edge.rgba[4 * (17 * 80 + 10)] = 0;
    expect(bandCheck(edge, { x: 0, y: 0 }, groups, BG).over).toBe(0);
  });

  it('F45 a band reading counts, places and names every solid pixel more than one code off its colour, at the image offset and under its own group', () => {
    const [W, H] = [40, 16];
    const offset = { x: 100, y: 50 };
    const stroke = { kind: 'stroke' as const, a: { x: 104, y: 58 }, b: { x: 120, y: 58 }, h: 4 };
    const disk = { kind: 'disk' as const, c: { x: 131.5, y: 58.5 }, r: 5 };
    const groups = [
      { colour: FG, prims: [stroke] },
      { colour: DOT, prims: [disk], name: 'dot' },
    ];
    const image = paint(W, H, [
      { colour: FG, cover: hStroke(4, 20, 8, 4) },
      {
        colour: DOT,
        cover: fine(
          (x, y) => Math.hypot(x + offset.x - disk.c.x, y + offset.y - disk.c.y) <= disk.r,
        ),
      },
    ]);
    const solids = solidsOf(W, H, offset, groups);
    expect(bandCheck(image, offset, groups, BG)).toMatchObject({
      over: 0,
      worst: 0,
      worstAt: null,
    });
    // Planted in scan order: [px, py, channel, codes]; the fourth moves every channel by one code (within the bound).
    const plants = [
      [5, 0, 0, -9],
      [0, 3, 0, 2],
      [10, 7, 1, -40],
      [8, 8, -1, 1],
      [31, 8, 2, 5],
      [12, 9, 2, 3],
      [38, 15, 1, -40],
    ] as const;
    expect(plants.map(([px, py]) => solids[py * W + px])).toEqual([0, 0, 1, 1, 2, 1, 0]);
    for (const [px, py, channel, codes] of plants)
      for (let c = 0; c < 3; c++)
        if (channel === c || channel < 0) image.rgba[4 * (py * W + px) + c]! += codes;
    const read = bandCheck(image, offset, groups, BG);
    expect(read.solid).toBe(Array.from(solids).filter((s) => s >= 0).length);
    expect([read.over, read.worst]).toEqual([6, 40]);
    // The worst is the first pixel that far off; the first is the first off pixel of the scan.
    expect(read.worstAt).toEqual({ x: 110, y: 57, want: 'group 0' });
    expect(read.first).toEqual({ x: 105, y: 50, want: 'background' });
    expect(read.off).toEqual([
      { x: 105.5, y: 50.5 },
      { x: 100.5, y: 53.5 },
      { x: 110.5, y: 57.5 },
      { x: 131.5, y: 58.5 },
      { x: 112.5, y: 59.5 },
      { x: 138.5, y: 65.5 },
    ]);
    expect([...read.keys]).toEqual([
      [5, 'background'],
      [3 * W, 'background'],
      [7 * W + 10, 'group 0'],
      [8 * W + 31, 'dot'],
      [9 * W + 12, 'group 0'],
      [15 * W + 38, 'background'],
    ]);
    expect(read.by).toEqual({
      background: { n: 3, worst: 40, first: { x: 105, y: 50 } },
      'group 0': { n: 2, worst: 40, first: { x: 110, y: 57 } },
      dot: { n: 1, worst: 5, first: { x: 131, y: 58 } },
    });
    // One fault per expected solid, each with its own off pixels.
    expect([...bandFaults(read)]).toEqual([
      [
        'band background: 3 solid pixels off by up to 40 codes, first at {"x":105,"y":50}',
        [5, 3 * W, 15 * W + 38],
      ],
      [
        'band group 0: 2 solid pixels off by up to 40 codes, first at {"x":110,"y":57}',
        [7 * W + 10, 9 * W + 12],
      ],
      ['band dot: 1 solid pixels off by up to 5 codes, first at {"x":131,"y":58}', [8 * W + 31]],
    ]);
    // An exempt pixel (label ink) is neither counted nor solid: without the stroke's worst pixel the last one leads.
    const exempt = new Uint8Array(W * H);
    exempt[7 * W + 10] = 1;
    const spared = bandCheck(image, offset, groups, BG, exempt);
    expect([spared.over, spared.solid]).toEqual([5, read.solid - 1]);
    expect(spared.worstAt).toEqual({ x: 138, y: 65, want: 'background' });
    // The listed centres stop at 4096; the count and the index list do not.
    const flood = bandCheck(
      paint(80, 60, [{ colour: FG, cover: () => 1 }]),
      { x: 0, y: 0 },
      [],
      BG,
    );
    expect([flood.over, flood.solid, flood.keys.size, flood.off.length]).toEqual([
      4800, 4800, 4800, 4096,
    ]);
    expect(flood.off[4095]).toEqual({ x: (4095 % 80) + 0.5, y: Math.floor(4095 / 80) + 0.5 });
  });

  it('F46 a fault key keeps predicate and place and drops the measured value, for each fault form the checker writes', () => {
    const rows: [string, string][] = [
      ['slab 3 width off 0.412 px', 'slab 3 width'],
      ['curve 0 slab 11 centre off 0.512 px', 'curve 0 slab 11 centre'],
      ['fan31 line 2 slab 4 width off 0.400 px', 'fan31 line 2 slab 4 width'],
      ['head: mass off 1.25 px² (limit 0.90)', 'head: mass'],
      ['dot: centroid off 0.612 px', 'dot: centroid'],
      ['dot: empty window', 'dot: empty window'],
      ['camera: reported off the predicted fit by 1.20e-3', 'camera: reported'],
      [
        'band edge: 12 solid pixels off by up to 40 codes, first at {"x":1,"y":2}',
        'band edge: solid pixels',
      ],
      [
        'band group 0: 1 solid pixels off by up to 2 codes, first at {"x":1,"y":2}',
        'band group 0: solid pixels',
      ],
      ["tip p: 3 solid pixels off in its head's reach", 'tip p: solid pixels'],
      ["tip q: 14 solid pixels off in its head's reach", 'tip q: solid pixels'],
      ["fan31 tip: 7 solid pixels off in its head's reach", 'fan31 tip: solid pixels'],
      ["heads: 5 solid pixels off within a head's reach", 'heads: solid pixels'],
      ['repeat: 12 bytes differ between two showings', 'repeat'],
      ['repeat: 7 bytes differ between two captures', 'repeat'],
      ['capture: 30 channels differ from the backing', 'capture'],
      ['labels input: the reference sheet holds no ink', 'labels input'],
      ['labels sheet: 4 px differ from the reference sheet, first at (1, 2)', 'labels sheet'],
      ["labels calls: 3 text calls for the reference's 4", 'labels calls'],
      [
        'labels composite: 9 px off the native overlay by up to 3 codes, first at (1, 2)',
        'labels composite',
      ],
      ['premise: the geometry canvas backs 144 × 160 px', 'premise'],
      ['premise in motion: the geometry canvas backs 144 × 160 px', 'premise in motion'],
      [
        'gesture: the frame drawn at the last pointer move differs from the captured one in 4 px by up to 9 codes, first at (1, 2)',
        'gesture: the frame drawn at the last pointer move differs',
      ],
      [
        'gesture: the frame drawn at the last pointer move is 10 × 10 px for the captured 20 × 20',
        'gesture: the frame drawn at the last pointer move is',
      ],
    ];
    for (const [fault, key] of rows) expect([fault, faultKey(fault)]).toEqual([fault, key]);
  });
});

describe("g4d K3's control rule (scientist-7 S4)", () => {
  const CSS = { width: 200, height: 160 };
  const DPR = 2;
  type Scene = Parameters<Parameters<typeof fanCase>[0]['show']>[0];
  /**
   * The `one3` fan as a renderer would composite it, painted from R6 at the fit the scene's corners
   * fix: three p → q lines at slots −1, 0, 1, their heads along the last tangent (or, planted, along
   * the chord), the dots over them.
   */
  const paintFan = (scene: Scene, chordHeads: boolean) => {
    const camera = frameFull(scene.layout, CSS);
    const at = (id: string) => {
      const n = scene.layout.nodes.find((m) => m.id === id);
      if (n === undefined) throw new Error(`no ${id}`);
      return { x: n.x * camera.zoom + camera.pan.x, y: n.y * camera.zoom + camera.pan.y };
    };
    const lines = [-1, 0, 1].map((bend) =>
      expectLine({
        a: at('p'),
        b: at('q'),
        radius: METRICS.dot / 2,
        bend,
        dpr: DPR,
        lineWidth: METRICS.lineWidth,
      }),
    );
    const tip = (lines[0] as (typeof lines)[number]).tip;
    const p = { x: at('p').x * DPR, y: at('p').y * DPR };
    const u = { x: (tip.x - p.x) / Math.hypot(tip.x - p.x, tip.y - p.y), y: 0 };
    const L = R6.arrowLength * DPR;
    const W = R6.arrowHalfWidth * DPR;
    const chord: Prim = {
      kind: 'polygon',
      p: [tip, { x: tip.x - u.x * L, y: tip.y + W }, { x: tip.x - u.x * L, y: tip.y - W }],
    };
    const edge = gridOf(
      lines.flatMap((l) => [l.stroke, chordHeads && l.stroke.kind === 'curve' ? chord : l.head]),
      0,
    );
    const dots = gridOf(
      scene.layout.nodes.map((n) => ({
        kind: 'disk' as const,
        c: { x: at(n.id).x * DPR, y: at(n.id).y * DPR },
        r: (METRICS.dot / 2) * DPR,
      })),
      0,
    );
    const image = paint(CSS.width * DPR, CSS.height * DPR, [
      { colour: FG, cover: (px, py) => gridCoverage(edge, px, py) },
      { colour: DOT, cover: (px, py) => gridCoverage(dots, px, py) },
    ]);
    return { image, tip };
  };
  /** `fanCase` over a page that composites `paintFan`, with `plant` moving pixels afterwards. */
  const graded = async (
    chordHeads: boolean,
    plant: (rgba: Uint8Array, key: (dx: number, dy: number) => number) => void = () => undefined,
  ) => {
    let shown: Scene | null = null;
    const page = {
      evaluate: (fn: unknown) => {
        if (String(fn).includes('hostBox')) return Promise.resolve({ x: 0, y: 0, ...CSS });
        return Promise.resolve(frameFull((shown as Scene).layout, CSS));
      },
      screenshot: () => {
        const { image, tip } = paintFan(shown as Scene, chordHeads);
        plant(
          image.rgba,
          (dx, dy) => 4 * (Math.floor(tip.y + dy) * image.width + Math.floor(tip.x + dx)),
        );
        return Promise.resolve(encodePng(image.width, image.height, 4, image.rgba, [0]));
      },
    };
    return fanCase(
      {
        page: page as never,
        dpr: DPR,
        show: (scene) => {
          shown = scene;
          return Promise.resolve();
        },
        gold: GOLD,
        refuse: (message) => {
          throw new Error(message);
        },
        integrity: false,
        drawn: () => Promise.resolve(),
        save: () => undefined,
      },
      'one3',
      0,
    );
  };
  const tipFault = K3_FAN_CONTROLS['wrong-tangent'].expect;
  const off = (rgba: Uint8Array, i: number) => {
    rgba[i] = (rgba[i] ?? 0) - 3;
  };

  it(
    'P5.5 a fan case reports the whole fan it passed under, and none when no gold passes (k3u part 5)',
    { timeout: 30_000 },
    async () => {
      const clean = await graded(false);
      expect([clean.assignment, clean.fan]).toEqual([[], { forward: [-1, 0, 1], reverse: [] }]);
      const wrong = await graded(true);
      expect([wrong.assignment, wrong.fan]).toEqual([null, null]);
    },
  );

  it(
    'F11 a tip control fires on a pixel the plant moved inside the head reach — never on a miss past it, nor on one the clean capture already makes',
    { timeout: 30_000 },
    async () => {
      const clean = await graded(false);
      expect(clean.faults).toEqual([]);
      // Heads along the chord: the planted fault itself fires at its tip.
      const wrong = await graded(true);
      expect(beyondClean(wrong, clean).some((f) => tipFault.test(f))).toBe(true);
      // One background pixel 18 px above the tip: past any head's reach (16.2 px at DPR 2), inside the
      // old (7 + 3) px window. The band names it; the tip takes no credit for it.
      const far = await graded(false, (rgba, key) => off(rgba, key(0, -18)));
      expect(far.faults.some((f) => f.startsWith('band background: 1 solid pixels off'))).toBe(
        true,
      );
      expect.soft(beyondClean(far, clean).filter((f) => tipFault.test(f))).toEqual([]);
      // A miss the clean capture already makes inside the reach vouches for nothing…
      const stale = await graded(false, (rgba, key) => off(rgba, key(0, -13)));
      expect(stale.faults.some((f) => tipFault.test(f))).toBe(true);
      expect(beyondClean(stale, stale)).toEqual([]);
      // …while a second, new miss beside it fires, whatever the clean capture misses elsewhere.
      const both = await graded(false, (rgba, key) => {
        off(rgba, key(0, -13));
        off(rgba, key(0, 13));
      });
      expect.soft(beyondClean(both, stale).some((f) => tipFault.test(f))).toBe(true);
      expect(headReach(DPR)).toBeLessThan(18);
      // A control without its clean case fires nothing.
      expect(beyondClean(wrong, undefined)).toEqual([]);
    },
  );

  it('F47 a metric fault counts only under a key its clean case lacks; a pixel fault only through a pixel the clean capture shows right', () => {
    const none = new Map<string, number[]>();
    const clean = {
      faults: ['slab 3 width off 0.360 px', 'dot: empty window'],
      off: new Set([7, 8]),
    };
    // The same predicate at the same place, measured larger: the clean case already reads it.
    expect(
      beyondClean(
        { faults: ['slab 3 width off 0.900 px', 'dot: empty window'], marks: none },
        clean,
      ),
    ).toEqual([]);
    // Another place, another predicate: each is the plant's.
    const metric = [
      'slab 4 width off 0.900 px',
      'slab 3 centre off 0.500 px',
      'head: mass off 2.00 px² (limit 1.00)',
    ];
    expect(
      beyondClean({ faults: ['slab 3 width off 0.900 px', ...metric], marks: none }, clean),
    ).toEqual(metric);
    // A pixel fault is read by its pixels, never by its key: one the clean capture shows right counts.
    const band = 'band edge: 2 solid pixels off by up to 40 codes, first at {"x":1,"y":2}';
    const cleanBand = { faults: [band], off: new Set([7, 8]) };
    expect(beyondClean({ faults: [band], marks: new Map([[band, [7, 8]]]) }, cleanBand)).toEqual(
      [],
    );
    expect(beyondClean({ faults: [band], marks: new Map([[band, [7, 9]]]) }, cleanBand)).toEqual([
      band,
    ]);
    expect(beyondClean({ faults: [band], marks: new Map([[band, [7, 9]]]) }, clean)).toEqual([
      band,
    ]);
    // Without its clean case a control fires nothing, metric or pixel.
    expect(
      beyondClean({ faults: [band, ...metric], marks: new Map([[band, [7, 9]]]) }, undefined),
    ).toEqual([]);
  });
});

describe("g4d K3 R6's legal fans", () => {
  it('F12 a pair draws n distinct paths over the multiset |k − (n − 1)/2|: one fan one-way, every side choice across directions', () => {
    // One-way: both sides of each magnitude, the middle once — exactly one fan.
    expect(legalFans(3, 0)).toEqual([{ forward: [-1, 0, 1], reverse: [] }]);
    expect(legalFans(26, 0)).toHaveLength(1);
    expect(legalFans(26, 0)[0]?.forward).toEqual(Array.from({ length: 26 }, (_, k) => k - 12.5));
    // 1/1: each line on either side — the same side included, the two paths differing by direction.
    expect(legalFans(1, 1)).toHaveLength(4);
    expect(legalFans(1, 1)).toContainEqual({ forward: [0.5], reverse: [0.5] });
    // 3/1: the reverse line takes 0.5 or 1.5 on either side; the forward 0.5s (or 1.5s) then split.
    expect(legalFans(3, 1)).toHaveLength(8);
    holds(
      fc.property(fc.integer({ min: 0, max: 5 }), fc.integer({ min: 0, max: 3 }), (f, r) => {
        const n = f + r;
        const want = Array.from({ length: n }, (_, k) => Math.abs(k - (n - 1) / 2)).sort(
          (a, b) => a - b,
        );
        const fans = legalFans(f, r);
        if (n > 0 && fans.length === 0) return false;
        const seen = new Set<string>();
        for (const fan of fans) {
          const magnitudes = [...fan.forward, ...fan.reverse].map(Math.abs).sort((a, b) => a - b);
          if (JSON.stringify(magnitudes) !== JSON.stringify(want)) return false;
          // Distinct paths: no two lines of one direction on one signed offset.
          if (new Set(fan.forward).size !== f || new Set(fan.reverse).size !== r) return false;
          const key = JSON.stringify(fan);
          if (seen.has(key)) return false;
          seen.add(key);
        }
        return true;
      }),
    );
  });
});

/** One recorded Canvas 2D call as the blind lane's oracle reads it (`tools/layout-probe/observe.ts`), CSS px under the DPR transform. */
const EDGE_TOKEN = 'edge';
const DOT_TOKEN = 'dot';
const recorded = (dpr: number, width: number) => {
  const state: State = {
    transform: [dpr, 0, 0, dpr, 0, 0],
    font: '',
    textRendering: 'auto',
    align: 'start',
    baseline: 'alphabetic',
    width,
    fill: EDGE_TOKEN,
    stroke: EDGE_TOKEN,
    alpha: 1,
    join: 'miter',
    dash: [],
    offset: 0,
    cap: 'butt',
  };
  const dot: State = { ...state, fill: DOT_TOKEN };
  const css = (p: Point) => [p.x / dpr, p.y / dpr];
  const call = (name: string, args: unknown[], s = state): Call => ({ name, args, state: s });
  return {
    frame: (w: number, h: number) => [call('setTransform', []), call('fillRect', [0, 0, w, h])],
    /** A line as the renderer would draw the expectation: its path stroked, its head filled. */
    line: (line: ReturnType<typeof expectLine>, headScale = 1): Call[] => {
      const s = line.stroke;
      if (s.kind !== 'stroke' && s.kind !== 'curve') throw new Error('a line strokes a path');
      if (line.head.kind !== 'polygon') throw new Error('a head is a polygon');
      const [tip = { x: 0, y: 0 }, ...base] = line.head.p;
      const head = [
        tip,
        ...base.map((q) => ({
          x: tip.x + (q.x - tip.x) * headScale,
          y: tip.y + (q.y - tip.y) * headScale,
        })),
      ];
      return [
        call('beginPath', []),
        call('moveTo', css(s.a)),
        s.kind === 'curve'
          ? call('quadraticCurveTo', [...css(s.c), ...css(s.b)])
          : call('lineTo', css(s.b)),
        call('stroke', []),
        call('beginPath', []),
        ...head.map((q, k) => call(k === 0 ? 'moveTo' : 'lineTo', css(q))),
        call('closePath', []),
        call('fill', []),
      ];
    },
    dot: (c: Point, r: number): Call[] => [
      call('beginPath', [], dot),
      call('arc', [c.x, c.y, r, 0, 2 * Math.PI], dot),
      call('fill', [], dot),
    ],
  };
};

describe("g4d K3 the gold against the blind lane's reading of R6 (scientist-7 S3a)", () => {
  const WIDTH = 2 * (R6.arrowLength + 30);
  /** The blind oracle's verdict on two concepts, `forward` lines a → b and `reverse` lines b → a, drawn at the given pair-frame offsets. */
  const pairVerdict = (
    forward: number[],
    reverse: number[],
    plant: { rim?: number; step?: number; head?: number } = {},
  ) => {
    const dpr = 2;
    const a = { x: 60, y: 90 };
    const b = { x: 60 + 4 * WIDTH, y: 90 + WIDTH };
    const radius = METRICS.dot / 2;
    const rec = recorded(dpr, METRICS.lineWidth);
    const lines = [
      ...forward.map((_, i) => ({ id: `f${String(i)}`, source: 'a', target: 'b' })),
      ...reverse.map((_, i) => ({ id: `r${String(i)}`, source: 'b', target: 'a' })),
    ];
    const drawn = [
      ...forward.map((bend) => ({ a, b, bend })),
      ...reverse.map((bend) => ({ a: b, b: a, bend: -bend })),
    ].map((l) =>
      expectLine({
        ...l,
        bend: l.bend * (plant.step ?? 1),
        radius: radius + (plant.rim ?? 0),
        dpr,
        lineWidth: METRICS.lineWidth,
      }),
    );
    // No label is due (reveal past every zoom): the text rules stay out of R3.
    const node = (id: string, p: Point) => ({ id, ...p, W: 0, H: 0, label: [], reveal: Infinity });
    return grade({
      calls: [
        ...rec.frame(6 * WIDTH, 3 * WIDTH),
        ...drawn.flatMap((l) => rec.line(l, plant.head ?? 1)),
        ...rec.dot(a, radius),
        ...rec.dot(b, radius),
      ],
      nodes: [node('a', a), node('b', b)],
      lines,
      subject: null,
      blocks: [],
      camera: { zoom: 1, pan: { x: 0, y: 0 }, minZoom: 1, maxZoom: 1 },
      width: 6 * WIDTH,
      height: 3 * WIDTH,
      dpr,
      font: '',
      colours: { '--graph-edge': EDGE_TOKEN, a: DOT_TOKEN, b: DOT_TOKEN },
      ink: {},
      at: 'F13',
    }).errors;
  };

  it('F13 legalFans is exactly the set of placements the blind oracle accepts, every placement of up to four lines; a rim, a step or a head off is refused', () => {
    let accepted = 0;
    for (let n = 1; n <= 4; n++) {
      const offsets = [
        ...new Set(
          Array.from({ length: n }, (_, k) => Math.abs(k - (n - 1) / 2)).flatMap((m) => [-m, m]),
        ),
      ].sort((x, y) => x - y);
      for (let f = 0; f <= n; f++) {
        const legal = new Set(legalFans(f, n - f).map((fan) => JSON.stringify(fan)));
        for (let code = 0; code < offsets.length ** n; code++) {
          const picks = Array.from(
            { length: n },
            (_, k) => offsets[Math.floor(code / offsets.length ** k) % offsets.length] ?? 0,
          );
          const forward = picks.slice(0, f);
          const reverse = picks.slice(f);
          const errors = pairVerdict(forward, reverse);
          const key = JSON.stringify({
            forward: [...forward].sort((x, y) => x - y),
            reverse: [...reverse].sort((x, y) => x - y),
          });
          const where = `${String(f)}/${String(n - f)} ${key}`;
          expect([where, errors.R6 === undefined], where).toEqual([where, legal.has(key)]);
          expect(errors.R3, where).toBeUndefined();
          if (legal.has(key)) accepted += 1;
        }
      }
    }
    // Vacuity guard: the legal placements were reached (a one-way n-fan alone has n! orderings).
    expect(accepted).toBeGreaterThan(100);
    // The agreement discriminates: R6's numbers each one off are refused by the same oracle.
    expect(pairVerdict([0], [], { rim: 1 }).R6).toBeDefined();
    expect(pairVerdict([0], [], { rim: -1 }).R6).toBeDefined();
    expect(pairVerdict([-0.5, 0.5], [], { step: 1.2 }).R6).toBeDefined();
    expect(pairVerdict([0], [], { head: 8 / 7 }).R6).toBeDefined();
  });

  it(
    'F14 the scene gold of every K3 view passes the blind oracle; the last legal fan passes and an illegal fan is refused where the mixed pairs show; the other two fidelity canvases hold at three views',
    { timeout: 30_000 },
    () => {
      const scene = loadAssets(fileURLToPath(new URL('..', import.meta.url)));
      const named = subjects(scene);
      const sets = new Map(focusSets(scene.network).map((s) => [s.key, s]));
      const sizes = new Map(scene.layout.nodes.map((n) => [n.id, n]));
      // Each oracle pass over the full view reads every line of the network: every view on one canvas under
      // the first legal fan, the last and an illegal fan on the views in `FANNED` (the full view's mixed
      // pairs are the same pairs at every camera), the other two canvases (their own DPR and fit camera)
      // at three views.
      const CANVASES = [
        { width: 343, height: 440, dpr: 3, every: true },
        { width: 288, height: 320, dpr: 2, every: false },
        { width: 1152, height: 660, dpr: 1, every: false },
      ];
      const SPOT = new Set(['fit', 'focus-acute', 'focus-rule']);
      const FANNED = new Set(['fit', 'fan31-head', 'focus-acute', 'focus-opioid', 'focus-rule']);
      let graded = 0;
      let mixedSeen = 0;
      // The static cameras: a gesture view's gold is the same gold at the camera its pointer log predicts (F24, F25).
      const fixed = views(named).filter(
        (v) => v.touch === undefined && v.resize === undefined && v.before === undefined,
      );
      for (const canvas of CANVASES)
        for (const view of fixed) {
          if (!canvas.every && !SPOT.has(view.key)) continue;
          const commanded =
            view.show === 'full'
              ? ({ kind: 'full' } as const)
              : ({
                  kind: 'focus',
                  subject: view.show.focus.startsWith('concept:')
                    ? view.show.focus.slice('concept:'.length)
                    : null,
                  nodes: scene.layout.focus[view.show.focus] ?? [],
                  lines: (sets.get(view.show.focus)?.lines ?? []).map((l) => l.id),
                } as const);
          const model = viewModel(scene, commanded, canvas);
          const camera = zoomOf(view, commanded.kind, canvas, model.camera)?.camera ?? model.camera;
          const lines = scene.network.lines.filter((l) => model.lineIds.has(l.id));
          expect(lines.length, view.key).toBeGreaterThan(0);
          const gold = expectScene({ nodes: model.nodes, lines, camera, dpr: canvas.dpr });
          const rec = recorded(canvas.dpr, METRICS.lineWidth);
          const verdict = (pick: (fans: ReturnType<typeof legalFans>) => (typeof fans)[number]) =>
            grade({
              calls: [
                ...rec.frame(canvas.width, canvas.height),
                ...[...gold.pairs.values()].flatMap((p) =>
                  gold
                    .placed(p, pick(legalFans(p.forward.length, p.reverse.length)))
                    .flatMap((x) => rec.line(x.line)),
                ),
                ...model.nodes.flatMap((n) => {
                  const p = gold.positions.get(n.id) ?? { x: 0, y: 0 };
                  return rec.dot(p, gold.radius(n.id));
                }),
              ],
              nodes: model.nodes.map((n) => ({
                ...n,
                W: sizes.get(n.id)?.W ?? 0,
                H: sizes.get(n.id)?.H ?? 0,
                label: [],
                reveal: Infinity,
              })),
              lines,
              subject: null,
              blocks: [],
              camera: { ...camera, minZoom: model.camera.zoom, maxZoom: METRICS.maxZoom },
              width: canvas.width,
              height: canvas.height,
              dpr: canvas.dpr,
              font: '',
              colours: {
                '--graph-edge': EDGE_TOKEN,
                ...Object.fromEntries(model.nodes.map((n) => [n.id, DOT_TOKEN])),
              },
              ink: {},
              at: view.key,
            });
          const at = `${view.key} ${String(canvas.width)}`;
          for (const pick of [
            (fans: ReturnType<typeof legalFans>) => fans[0],
            ...(canvas.every && FANNED.has(view.key)
              ? [(fans: ReturnType<typeof legalFans>) => fans.at(-1)]
              : []),
          ]) {
            const result = verdict((fans) => pick(fans) ?? { forward: [], reverse: [] });
            expect([at, result.errors.R6, result.errors.R3]).toEqual([at, undefined, undefined]);
            // Every expected line was read as a path from one concept to one target rim.
            expect([at, result.counts.paths]).toEqual([at, lines.length]);
            graded += 1;
          }
          // An illegal fan on a mixed pair (a forward line moved onto another forward line's signed slot,
          // or the lone forward line a whole step out) is refused wherever the view holds one.
          const mixed = [...gold.pairs.values()].find((p) => p.reverse.length > 0);
          if (canvas.every && FANNED.has(view.key) && mixed !== undefined) {
            mixedSeen += 1;
            const illegal = verdict((fans) => {
              const fan = fans[0] ?? { forward: [], reverse: [] };
              return fan.forward.length === mixed.forward.length &&
                fan.reverse.length === mixed.reverse.length
                ? { forward: fan.forward.map((v) => v + 1), reverse: fan.reverse }
                : fan;
            });
            expect([at, illegal.errors.R6 !== undefined]).toEqual([at, true]);
          }
        }
      expect(graded).toBe(13 + FANNED.size + 2 * SPOT.size);
      expect(mixedSeen).toBeGreaterThan(0);
    },
  );
});

describe('g4d K3 long lines and open fan slots (whole scenes)', () => {
  /** Exact coverage near a primitive's contour, 0 or 1 away from it. */
  const cover = (prim: Prim) => (px: number, py: number) => {
    const d = sdf(prim, px + 0.5, py + 0.5);
    return Math.abs(d) > 2 ? (d < 0 ? 1 : 0) : fine((x, y) => sdf(prim, x, y) <= 0)(px, py);
  };

  it(
    'F15 a line longer than the image: every slab whose tube lies on the image is measured, the rest read clipped',
    { timeout: 30_000 },
    () => {
      const at = { slab: 24, fg: FG, bg: BG };
      const straight: Prim = {
        kind: 'stroke',
        a: { x: -300, y: 20.5 },
        b: { x: 500, y: 99.3 },
        h: 2.25,
      };
      const bent = curveOf({ x: -420, y: 150 }, { x: 110, y: 20 }, { x: 640, y: 130 }, 2.25);
      for (const prim of [straight, bent]) {
        const image = paint(200, 120, [{ colour: FG, cover: cover(prim) }]);
        const total =
          prim.kind === 'curve'
            ? prim.pieces.reduce((s, p) => s + Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y), 0)
            : Math.hypot(800, 78.8);
        const read = curveSlabs(image, { x: 0, y: 0 }, prim, [], { ...at, from: 0, to: total });
        const measured = read.filter((s) => s.measured);
        // The image holds about 200 px of the line: seven whole 24-px slabs at least, one or two cut at each border.
        expect([prim.kind, measured.length >= 6 && measured.length <= 9]).toEqual([
          prim.kind,
          true,
        ]);
        for (const s of measured) expect(s.width).toBeLessThan(0.05);
        for (const s of measured) expect(s.centre).toBeLessThan(0.05);
        expect(read.filter((s) => !s.measured).every((s) => s.clipped)).toBe(true);
        // A slab is clipped by its own stretch alone: the measured ones sit together, the line's middle among them.
        const first = read.findIndex((s) => s.measured);
        expect(read.slice(first, first + measured.length).every((s) => s.measured)).toBe(true);
      }
    },
  );

  it('F16 fan evidence: the capture refutes an expectation only where two differ in their solids, by 4 pixels at least', () => {
    const [W, H, h] = [60, 24, 2.25];
    const expectation = (y: number) =>
      solidsOf(W, H, { x: 0, y: 0 }, [
        {
          colour: FG,
          prims: [{ kind: 'stroke', a: { x: 6, y }, b: { x: 54, y }, h }],
          name: 'edge',
        },
      ]);
    const image = paint(W, H, [{ colour: FG, cover: hStroke(6, 54, 9.5, h) }]);
    // 4 px apart: rows the one paints solid the other leaves background — the capture shows the first.
    expect(standing(image, [BG, FG], [expectation(9.5), expectation(13.5)])).toEqual([0]);
    expect(standing(image, [BG, FG], [expectation(13.5), expectation(9.5)])).toEqual([1]);
    // 0.4 px apart: no pixel is solid in both and differs, so neither refutes the other — even when a
    // pixel off its colour counts against one alone (solid there in the first, in the second's band).
    const noisy = { ...image, rgba: image.rgba.slice() };
    BG.forEach((v, c) => (noisy.rgba[4 * (8 * W + 30) + c] = v));
    const [first, second] = [expectation(9.5), expectation(9.9)];
    expect([first[8 * W + 30], second[8 * W + 30]]).toEqual([1, -1]);
    expect(standing(noisy, [BG, FG], [first, second])).toEqual([0, 1]);
    // Net evidence counts pixel by pixel: where the two differ in their solids, a capture matching
    // neither says nothing; three pixels matching the first leave both standing, a fourth refutes.
    const far = [expectation(9.5), expectation(15.5)] as const;
    const marks = (n: number) => {
      const out = paint(W, H, []);
      let marked = 0;
      for (let p = 0; p < W * H; p++) {
        const [a, b] = [far[0][p] ?? -1, far[1][p] ?? -1];
        if (a < 0 || b < 0 || a === b) continue;
        const colour = a === 1 && marked++ < n ? FG : DOT;
        colour.forEach((v, c) => (out.rgba[4 * p + c] = v));
      }
      return out;
    };
    expect(standing(marks(0), [BG, FG], far)).toEqual([0, 1]);
    expect(standing(marks(3), [BG, FG], far)).toEqual([0, 1]);
    expect(standing(marks(4), [BG, FG], far)).toEqual([0]);
  });

  it(
    'F18 a mixed pair is graded under the standing fan its capture fits best: a legal fan drawn exactly passes, whichever fans stand beside it',
    { timeout: 60_000 },
    async () => {
      type ViewArg = Parameters<typeof sceneCase>[2];
      const node = (id: string, x: number, y: number) => ({
        id,
        x,
        y,
        label: [id],
        W: 20,
        H: 16,
        reveal: 2,
        degree: 4,
        component: 0,
      });
      const line = (id: string, source: string, target: string) => ({
        id,
        source,
        target,
        reading: id,
        kind: 'recommendation' as const,
        superseded: false,
        guarded: false,
        occurrences: [],
      });
      // Three a → b lines and one b → a, 500 model px long: a path taken forward and the same slot taken
      // in reverse lie about a pixel apart near the pair's ends, inside the band of each other.
      const scene: SceneArg = {
        network: {
          schemaVersion: 1,
          envelope: {},
          classes: [],
          concepts: [
            { id: 'a', label: 'a', class: null },
            { id: 'b', label: 'b', class: null },
          ],
          lines: [
            line('f1', 'a', 'b'),
            line('f2', 'a', 'b'),
            line('f3', 'a', 'b'),
            line('r1', 'b', 'a'),
          ],
          loops: [],
        },
        layout: {
          schemaVersion: 1,
          envelope: { digest: '', parts: {}, network: {} },
          nodes: [node('a', 0, 0), node('b', 480, 140)],
          blocks: [],
          focus: {},
        },
      };
      const named = {
        fan31: { lines: scene.network.lines.map((l) => l.id) },
      } as unknown as Parameters<typeof sceneCase>[3];
      const drawn = { forward: [-1.5, -0.5, 1.5], reverse: [0.5] };
      expect(legalFans(3, 1)).toContainEqual(drawn);
      const graded = async (
        canvas: { width: number; height: number },
        dpr: number,
        subject: boolean,
      ) => {
        // Zoom 1 with the point (half the canvas + 30 px) along a → b at the canvas centre: both dots and
        // every head lie off the image, so the capture holds the four strokes alone.
        const along = (canvas.width / 2 + 30) / Math.hypot(480, 140);
        const m = { x: 480 * along, y: 140 * along };
        const view: ViewArg = {
          key: 'mid',
          show: 'full',
          zoom: () => 1,
          at: (c, fit, zoom) => {
            const k = zoom / fit.zoom;
            return {
              x: (c.width / 2 - m.x * zoom - fit.pan.x * k) / (1 - k),
              y: (c.height / 2 - m.y * zoom - fit.pan.y * k) / (1 - k),
            };
          },
          ...(subject ? { subject: 'fan31' as const } : {}),
        };
        const model = viewModel(scene, { kind: 'full' }, canvas);
        const camera = zoomOf(view, 'full', canvas, model.camera)?.camera;
        if (camera === undefined) throw new Error('the view commands no zoom');
        const { pairs, placed, positions, radius } = expectScene({
          nodes: model.nodes,
          lines: scene.network.lines,
          camera,
          dpr,
        });
        const [pair] = [...pairs.values()];
        if (pair === undefined) throw new Error('no pair');
        const region = { left: 0, top: 0, right: canvas.width * dpr, bottom: canvas.height * dpr };
        const edge = gridOf(
          placed(pair, drawn).flatMap((x) => [x.line.stroke, x.line.head]),
          0,
          region,
        );
        const dots = gridOf(
          model.nodes.map((n) => {
            const p = positions.get(n.id) ?? { x: 0, y: 0 };
            return {
              kind: 'disk' as const,
              c: { x: p.x * dpr, y: p.y * dpr },
              r: radius(n.id) * dpr,
            };
          }),
          0,
          region,
        );
        const image = paint(region.right, region.bottom, [
          { colour: FG, cover: (px, py) => gridCoverage(edge, px, py) },
          { colour: DOT, cover: (px, py) => gridCoverage(dots, px, py) },
        ]);
        const png = encodePng(image.width, image.height, 4, image.rgba, [0]);
        const page = {
          evaluate: (fn: unknown) => {
            const source = String(fn);
            if (source.includes('__budgetPremises')) return Promise.resolve([]);
            if (source.includes('hostBox')) return Promise.resolve({ x: 0, y: 0, ...canvas });
            if (source.includes('view()')) return Promise.resolve({ kind: 'full' });
            if (source.includes('camera()')) return Promise.resolve(camera);
            return Promise.resolve(0);
          },
          waitForFunction: () => Promise.resolve(),
          screenshot: () => Promise.resolve(png),
        };
        return sceneCase(
          {
            page: page as never,
            dpr,
            gold: GOLD,
            refuse: (message) => {
              throw new Error(message);
            },
            drawn: () => Promise.resolve(),
            save: () => undefined,
          },
          scene,
          view,
          named,
          { sheet: null, pinned: new Map() },
        );
      };
      // DPR 2: the capture refutes the mirrored fans alone; of those left, one reads every slab on its path.
      const subject = await graded({ width: 200, height: 140 }, 2, true);
      expect.soft(subject.faults).toEqual([]);
      expect(subject.measured).toBeGreaterThan(8);
      // DPR 1: a 1.5-px stroke has no solid core, so no fan is refuted — the solid pixels still pick.
      const thin = await graded({ width: 300, height: 220 }, 1, false);
      expect(thin.faults).toEqual([]);
    },
  );

  it('F17 a grid cut to a region reads every point of it as the whole primitives do, lines far longer than the region included', () => {
    const region = { left: 0, top: 0, right: 200, bottom: 120 };
    const coord = fc.double({ min: -3000, max: 3000, noNaN: true });
    const inside = fc.tuple(
      fc.double({ min: 0, max: 200, noNaN: true }),
      fc.double({ min: 0, max: 120, noNaN: true }),
    );
    holds(
      fc.property(
        fc.array(fc.tuple(coord, coord, coord, coord, coord, coord, fc.boolean()), {
          minLength: 1,
          maxLength: 5,
        }),
        fc.array(inside, { minLength: 30, maxLength: 30 }),
        fc.constantFrom(0, 1, 3),
        (lines, points, reach) => {
          const prims: Prim[] = lines
            .filter(([ax, ay, , , bx, by]) => Math.hypot(bx - ax, by - ay) > 1)
            .map(([ax, ay, cx, cy, bx, by, bent]) =>
              bent
                ? curveOf(
                    { x: ax, y: ay },
                    { x: (ax + bx) / 2 + cx / 40, y: (ay + by) / 2 + cy / 40 },
                    { x: bx, y: by },
                    2.25,
                  )
                : { kind: 'stroke', a: { x: ax, y: ay }, b: { x: bx, y: by }, h: 2.25 },
            );
          const grid = gridOf(prims, reach, region);
          for (const [x, y] of points) {
            const exact = Math.min(Infinity, ...prims.map((p) => sdf(p, x, y)));
            const read = grid.sdf(x, y);
            // Exact up to `reach`; past it a grid reads some distance past it, or Infinity.
            if (exact <= reach) expect(read).toBe(exact);
            else expect(read).toBeGreaterThan(reach);
          }
        },
      ),
    );
  });

  it('F38 a grid cut to a region keeps what lies just outside each of its edges: a stroke within h + reach, a disk within reach, at that distance exactly too', () => {
    const region = { left: 40, top: 30, right: 200, bottom: 120 };
    const h = 2.25;
    for (const reach of [1, 3])
      for (const gap of [0.5, reach]) {
        // Each edge: the primitive's ink sits `gap` outside it; the point read lies on the edge itself.
        const cases: [Prim, Prim, number, number][] = [
          [
            { kind: 'stroke', a: { x: 40 - gap - h, y: -500 }, b: { x: 40 - gap - h, y: 700 }, h },
            { kind: 'disk', c: { x: 40 - gap - 6, y: 70 }, r: 6 },
            40,
            70,
          ],
          [
            {
              kind: 'stroke',
              a: { x: 200 + gap + h, y: 700 },
              b: { x: 200 + gap + h, y: -500 },
              h,
            },
            { kind: 'disk', c: { x: 200 + gap + 6, y: 70 }, r: 6 },
            200,
            70,
          ],
          [
            { kind: 'stroke', a: { x: -500, y: 30 - gap - h }, b: { x: 700, y: 30 - gap - h }, h },
            { kind: 'disk', c: { x: 110, y: 30 - gap - 6 }, r: 6 },
            110,
            30,
          ],
          [
            {
              kind: 'stroke',
              a: { x: 700, y: 120 + gap + h },
              b: { x: -500, y: 120 + gap + h },
              h,
            },
            { kind: 'disk', c: { x: 110, y: 120 + gap + 6 }, r: 6 },
            110,
            120,
          ],
        ];
        for (const [stroke, disk, x, y] of cases)
          for (const prim of [stroke, disk])
            expect([prim.kind, reach, gap, x, y, gridOf([prim], reach, region).sdf(x, y)]).toEqual([
              prim.kind,
              reach,
              gap,
              x,
              y,
              gap,
            ]);
      }
  });

  it('F48 an end is cut across its control-to-tip tangent where the control point shares one coordinate with it; a grid files an atom under the next cell within its reach; coverage is the share of 8 × 8 sample centres', () => {
    // The control point sits straight above the start and level with the end: out of the stroke is
    // straight down at the start and straight right at the end, whatever the far end's direction.
    const [a, c, b] = [
      { x: 10, y: 50 },
      { x: 10, y: 10 },
      { x: 60, y: 10 },
    ];
    const bent = curveOf(a, c, b, 2.25);
    for (const s of [-0.5, 0.25, 0.5, 1])
      for (const w of [-1.5, 0, 1.5]) {
        expect([s, w, sdf(bent, a.x + w, a.y + s)]).toEqual([s, w, expect.closeTo(s, 2)]);
        expect([s, w, sdf(bent, b.x + s, b.y + w)]).toEqual([s, w, expect.closeTo(s, 2)]);
      }
    // Cells are 16 px: a disk whose box starts 0.5 px past a cell boundary is read 0.7 px from it in the
    // cell before (left, above), and one whose box ends 0.5 px short of a boundary in the cell after.
    const low = gridOf([{ kind: 'disk', c: { x: 19.5, y: 19.5 }, r: 3 }], 1);
    expect(low.sdf(15.8, 19.5)).toBeCloseTo(0.7, 9);
    expect(low.sdf(19.5, 15.8)).toBeCloseTo(0.7, 9);
    const high = gridOf([{ kind: 'disk', c: { x: 28.5, y: 28.5 }, r: 3 }], 1);
    expect(high.sdf(32.2, 28.5)).toBeCloseTo(0.7, 9);
    expect(high.sdf(28.5, 32.2)).toBeCloseTo(0.7, 9);
    // A box over x ≤ 20.25, 5.5 ≤ y ≤ 14.5: a pixel it covers to its quarter or half line reads that share exactly.
    const box = gridOf([{ kind: 'stroke', a: { x: 0, y: 10 }, b: { x: 20.25, y: 10 }, h: 4.5 }], 0);
    expect(
      [
        [10, 10],
        [20, 10],
        [10, 5],
        [10, 14],
        [20, 14],
        [21, 10],
        [10, 4],
      ].map(([px = 0, py = 0]) => gridCoverage(box, px, py)),
    ).toEqual([1, 0.25, 0.5, 0.5, 0.125, 0, 0]);
  });

  it('F41 the solid expectation moves with its offset: an image cut out of a larger one reads the same pixels', () => {
    const groups = [
      {
        colour: FG,
        prims: [
          { kind: 'stroke', a: { x: 3, y: 5 }, b: { x: 58, y: 31 }, h: 2.25 },
          { kind: 'disk', c: { x: 40, y: 12 }, r: 6 },
        ] as Prim[],
      },
    ];
    const whole = solidsOf(64, 40, { x: 0, y: 0 }, groups);
    const cut = solidsOf(30, 20, { x: 21, y: 9 }, groups);
    const moved = Array.from(cut, (_, i) => whole[(9 + Math.floor(i / 30)) * 64 + 21 + (i % 30)]);
    expect(Array.from(cut)).toEqual(moved);
    expect(new Set(cut)).toEqual(new Set([-1, 0, 1]));
  });

  it('F43 solid misses count each solid pixel more than one code off its colour, background and group alike, never a band or an exempt pixel; a solid without a colour is a miss', () => {
    // One row of eight pixels: what each should show (0 background, 1 the group, -1 inside a band), and what it shows.
    const solid = Int16Array.from([0, 0, 1, 1, -1, 1, 0, 1]);
    const shown = [
      BG, // right
      FG, // background showing the group's colour
      FG, // right
      BG, // the group missing
      DOT, // a band pixel: any colour passes
      FG.map((v, c) => v + (c === 1 ? -1 : 1)), // one code off on every channel: within the bound
      BG.map((v, c) => v + (c === 2 ? 2 : 0)), // two codes off on one channel
      BG, // the group missing under label ink (exempt below)
    ];
    const image = paint(8, 1, []);
    shown.forEach((colour, p) => {
      colour.forEach((v, c) => (image.rgba[4 * p + c] = v));
    });
    expect(solidMisses(image, [BG, FG], solid, Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 1]))).toBe(3);
    expect(solidMisses(image, [BG, FG], solid)).toBe(4);
    // A solid index the colour table does not hold cannot be confirmed: its four pixels all count,
    // beside the two background misses.
    expect(solidMisses(image, [BG], solid)).toBe(6);
  });

  it('F44 fan evidence on hand-made solids: ink one expectation alone holds refutes the other; a band pixel and an exempt pixel decide nothing; four pixels refute in either order; a cycle leaves all standing', () => {
    const [W, H, h] = [60, 24, 2.25];
    const none = solidsOf(W, H, { x: 0, y: 0 }, []);
    const edge = solidsOf(W, H, { x: 0, y: 0 }, [
      {
        colour: FG,
        prims: [{ kind: 'stroke', a: { x: 6, y: 9.5 }, b: { x: 54, y: 9.5 }, h }],
        name: 'edge',
      },
    ]);
    const drawn = paint(W, H, [{ colour: FG, cover: hStroke(6, 54, 9.5, h) }]);
    // One expectation holds a line, the other none: the capture decides between them, in either order.
    expect(standing(drawn, [BG, FG], [none, edge])).toEqual([1]);
    expect(standing(drawn, [BG, FG], [edge, none])).toEqual([0]);
    expect(standing(paint(W, H, []), [BG, FG], [none, edge])).toEqual([0]);
    expect(standing(paint(W, H, []), [BG, FG], [edge, none])).toEqual([1]);

    /** A one-row capture of n pixels in one colour, and a one-row expectation. */
    const row = (n: number, colour: number[]) => {
      const image = paint(n, 1, []);
      for (let p = 0; p < n; p++) colour.forEach((v, c) => (image.rgba[4 * p + c] = v));
      return image;
    };
    const of = (...solid: number[]) => Int16Array.from(solid);
    const [ink, blank] = [row(5, FG), row(5, BG)];
    // Solid in one expectation, inside the other's band: nothing is decided, whatever the pixel shows.
    for (const capture of [ink, blank]) {
      expect(standing(capture, [BG, FG], [of(1, 1, 1, 1, 1), of(-1, -1, -1, -1, -1)])).toEqual([
        0, 1,
      ]);
      expect(standing(capture, [BG, FG], [of(-1, -1, -1, -1, -1), of(0, 0, 0, 0, 0)])).toEqual([
        0, 1,
      ]);
    }
    // An exempt pixel (label ink) decides nothing: five differing pixels refute, four still do, three do not.
    const pair = [of(1, 1, 1, 1, 1), of(0, 0, 0, 0, 0)];
    expect(standing(ink, [BG, FG], pair)).toEqual([0]);
    expect(standing(ink, [BG, FG], pair, Uint8Array.from([1, 0, 0, 0, 0]))).toEqual([0]);
    expect(standing(ink, [BG, FG], pair, Uint8Array.from([1, 1, 0, 0, 0]))).toEqual([0, 1]);
    expect(standing(ink, [BG, FG], pair, Uint8Array.from([1, 1, 1, 1, 1]))).toEqual([0, 1]);
    // FAN_EVIDENCE binds alike whichever of the two comes first.
    expect(standing(row(4, FG), [BG, FG], [of(1, 1, 1, 1), of(0, 0, 0, 0)])).toEqual([0]);
    expect(standing(row(4, FG), [BG, FG], [of(0, 0, 0, 0), of(1, 1, 1, 1)])).toEqual([1]);
    expect(standing(row(3, FG), [BG, FG], [of(1, 1, 1), of(0, 0, 0)])).toEqual([0, 1]);
    expect(standing(row(3, FG), [BG, FG], [of(0, 0, 0), of(1, 1, 1)])).toEqual([0, 1]);
    // Three expectations, each refuted by another on its own four pixels (a cycle): none is left, so all stand.
    const cycle = [
      of(1, 1, 1, 1, -1, -1, -1, -1, 0, 0, 0, 0),
      of(0, 0, 0, 0, 1, 1, 1, 1, -1, -1, -1, -1),
      of(-1, -1, -1, -1, 0, 0, 0, 0, 1, 1, 1, 1),
    ];
    expect(standing(row(12, FG), [BG, FG], cycle)).toEqual([0, 1, 2]);
    expect(standing(row(12, FG), [BG, FG], cycle.slice(0, 2))).toEqual([0]);
  });
});

type SceneArg = Parameters<typeof sceneCase>[1];
/** The smallest whole scene: two concepts and one line, on a 200 × 140 canvas at DPR 2. */
const TINY = (() => {
  const canvas = { width: 200, height: 140 };
  const dpr = 2;
  const node = (id: string, x: number, y: number) => ({
    id,
    x,
    y,
    label: [id],
    W: 20,
    H: 16,
    reveal: 2,
    degree: 1,
    component: 0,
  });
  const scene: SceneArg = {
    network: {
      schemaVersion: 1,
      envelope: {},
      classes: [],
      concepts: [
        { id: 'a', label: 'a', class: null },
        { id: 'b', label: 'b', class: null },
      ],
      lines: [
        {
          id: 'l1',
          source: 'a',
          target: 'b',
          reading: 'l1',
          kind: 'recommendation' as const,
          superseded: false,
          guarded: false,
          occurrences: [],
        },
      ],
      loops: [],
    },
    layout: {
      schemaVersion: 1,
      envelope: { digest: '', parts: {}, network: {} },
      nodes: [node('a', 0, 0), node('b', 300, 90)],
      blocks: [],
      focus: {},
    },
  };
  return { canvas, dpr, scene };
})();

describe('g4d K3c labels', () => {
  /** A transparent sheet with one opaque 6 × 3 block of ink and a half-covered rim pixel. */
  const sheet = (width = 12, height = 8) => {
    const rgba = new Uint8Array(width * height * 4);
    for (let y = 2; y < 5; y++)
      for (let x = 3; x < 9; x++) rgba.set([20, 24, 31, 255], 4 * (y * width + x));
    rgba.set([20, 24, 31, 128], 4 * (5 * width + 3));
    return { width, height, rgba };
  };

  it('F19 the label sheet equals the reference sheet byte for byte: one alpha code, another size, no sheet and an inkless reference each refuse by name', () => {
    expect(sheetFaults(sheet(), sheet())).toEqual([]);
    const off = sheet();
    off.rgba[4 * (5 * 12 + 3) + 3] = 129;
    expect(sheetFaults(off, sheet())).toEqual([
      'labels sheet: 1 px differ from the reference sheet, first at {"x":3,"y":5}',
    ]);
    const moved = sheet();
    moved.rgba.copyWithin(4, 0);
    expect(sheetFaults(moved, sheet())[0]).toMatch(/^labels sheet: \d+ px differ/u);
    expect(sheetFaults(sheet(12, 9), sheet())).toEqual([
      "labels sheet: 12 × 9 px for the reference's 12 × 8",
    ]);
    expect(sheetFaults(null, sheet())).toEqual([
      'labels sheet: the arm holds no readable label sheet',
    ]);
    const blank = { width: 12, height: 8, rgba: new Uint8Array(12 * 8 * 4) };
    expect(sheetFaults(blank, blank)).toEqual(['labels input: the reference sheet holds no ink']);
  });

  const call = (over: Partial<TextCall> = {}): TextCall => ({
    op: 'fillText',
    text: 'opioid therapy',
    x: 40,
    y: 25,
    font: '600 13px "Atkinson Hyperlegible Next"',
    textRendering: 'geometricPrecision',
    fillStyle: '#14181f',
    strokeStyle: '#eef1f4',
    lineWidth: 6,
    lineJoin: 'round',
    textAlign: 'center',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    transform: [3, 0, 0, 3, 0, 0],
    ...over,
  });
  const label = (text: string, x: number, y: number) => [
    call({ op: 'strokeText', text, x, y }),
    call({ text, x, y }),
  ];
  const frame = () => [...label('acute pain', 40, 25), ...label('opioid therapy', 90, 61.5)];

  it('F20 the label text calls equal the reference calls in order: a shift, a swap, a missing call and a changed style each refuse; the same ink through another transform passes', () => {
    expect(callFaults(frame(), frame())).toEqual([]);
    // The same device position, glyph scale and stroke width, written through a translated transform.
    const translated = frame().map((c) => ({
      ...c,
      x: c.x - 10,
      y: c.y - 4,
      transform: [3, 0, 0, 3, 30, 12],
    }));
    expect(callFaults(translated, frame())).toEqual([]);
    // Half a device px along x: a stale camera's label.
    const stale = frame().map((c) => ({ ...c, x: c.x + 0.5 / 3 }));
    expect(callFaults(stale, frame())).toEqual([
      'labels calls: 4 of 4 calls differ from the reference, first call 0 (strokeText "acute pain") in position',
    ]);
    // Two labels painted in the other order: every pixel may agree where they do not overlap.
    const swapped = [...frame().slice(2), ...frame().slice(0, 2)];
    expect(callFaults(swapped, frame())[0]).toMatch(
      /^labels calls: 4 of 4 calls differ from the reference, first call 0 \(strokeText "opioid therapy"\) in text, position$/u,
    );
    expect(callFaults(frame().slice(0, 3), frame())).toEqual([
      "labels calls: 3 text calls for the reference's 4",
    ]);
    const fields: [Partial<TextCall>, string][] = [
      [{ fillStyle: '#14181e' }, 'fillStyle'],
      [{ font: '600 13px sans-serif' }, 'font'],
      [{ textAlign: 'left' }, 'textAlign'],
      [{ textBaseline: 'top' }, 'textBaseline'],
      [{ globalAlpha: 0.99 }, 'globalAlpha'],
      [{ textRendering: 'auto' }, 'textRendering'],
      [{ transform: [2, 0, 0, 2, 0, 0], x: 60, y: 37.5 }, 'scale'],
    ];
    for (const [over, field] of fields) {
      const changed = frame();
      changed[1] = { ...(changed[1] as TextCall), ...over };
      expect([field, callFaults(changed, frame())]).toEqual([
        field,
        [
          `labels calls: 1 of 4 calls differ from the reference, first call 1 (fillText "acute pain") in ${field}`,
        ],
      ]);
    }
    // A halo's own state: its colour, width and join; a fill's stroke state decides no ink.
    for (const [over, field] of [
      [{ strokeStyle: '#eef1f5' }, 'strokeStyle'],
      [{ lineWidth: 5 }, 'lineWidth'],
      [{ lineJoin: 'miter' }, 'lineJoin'],
    ] as [Partial<TextCall>, string][]) {
      const halo = frame();
      halo[0] = { ...(halo[0] as TextCall), ...over };
      expect(callFaults(halo, frame())[0]).toContain(
        `first call 0 (strokeText "acute pain") in ${field}`,
      );
      const fill = frame();
      fill[1] = { ...(fill[1] as TextCall), ...over };
      expect(callFaults(fill, frame())).toEqual([]);
    }
    expect(callFaults([], [])).toEqual(['labels input: the reference recorded no text call']);
  });

  it('F21 the composite equals the native overlay within one code a channel: one code is counted, two refuse at their pixel', () => {
    const flat = () => paint(10, 6, []);
    expect(compositeFaults(flat(), flat())).toEqual({ faults: [], differ: 0, over: 0, worst: 0 });
    const one = flat();
    one.rgba[4 * 7 + 1] = (one.rgba[4 * 7 + 1] ?? 0) - 1;
    expect(compositeFaults(one, flat())).toEqual({ faults: [], differ: 1, over: 0, worst: 1 });
    const two = flat();
    two.rgba[4 * 23 + 2] = (two.rgba[4 * 23 + 2] ?? 0) + 2;
    two.rgba[4 * 7 + 1] = (two.rgba[4 * 7 + 1] ?? 0) - 1;
    expect(compositeFaults(two, flat())).toEqual({
      faults: [
        'labels composite: 1 px off the native overlay by up to 2 codes, first at {"x":3,"y":2}',
      ],
      differ: 2,
      over: 1,
      worst: 2,
    });
    expect(compositeFaults(paint(10, 7, []), flat()).faults).toEqual([
      "labels composite: 10 × 7 px for the overlay's 10 × 6",
    ]);
  });

  it(
    'F22 a two-layer arm is graded on its geometry alone and on its labels apart: a clean arm passes; a gap under label ink, a moved sheet, a missing call and an arm without a label layer each refuse by name',
    { timeout: 60_000 },
    async () => {
      type ViewArg = Parameters<typeof sceneCase>[2];
      type Image = { width: number; height: number; rgba: Uint8Array };
      const { canvas, dpr, scene } = TINY;
      const view: ViewArg = { key: 'fit', show: 'full' };
      const named = {} as unknown as Parameters<typeof sceneCase>[3];
      const { camera, nodes } = viewModel(scene, { kind: 'full' }, canvas);
      const { pairs, placed, positions, radius } = expectScene({
        nodes,
        lines: scene.network.lines,
        camera,
        dpr,
      });
      const [pair] = [...pairs.values()];
      if (pair === undefined) throw new Error('no pair');
      const [drawn] = placed(pair, { forward: [0], reverse: [] });
      if (drawn === undefined || drawn.line.stroke.kind !== 'stroke') throw new Error('no stroke');
      const region = { left: 0, top: 0, right: canvas.width * dpr, bottom: canvas.height * dpr };
      const edge = gridOf([drawn.line.stroke, drawn.line.head], 0, region);
      const dots = gridOf(
        nodes.map((n) => {
          const p = positions.get(n.id) ?? { x: 0, y: 0 };
          return {
            kind: 'disk' as const,
            c: { x: p.x * dpr, y: p.y * dpr },
            r: radius(n.id) * dpr,
          };
        }),
        0,
        region,
      );
      const geometry: Image = paint(region.right, region.bottom, [
        { colour: FG, cover: (px, py) => gridCoverage(edge, px, py) },
        { colour: DOT, cover: (px, py) => gridCoverage(dots, px, py) },
      ]);
      // One label's ink lies over the middle of the line: the composite shows no stroke there.
      const { a, b } = drawn.line.stroke;
      const mid = { x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2) };
      const INK = [20, 24, 31, 255];
      const sheetAt = (dx: number): Image => {
        const rgba = new Uint8Array(geometry.width * geometry.height * 4);
        for (let y = mid.y - 9; y <= mid.y + 9; y++)
          for (let x = mid.x - 20 + dx; x <= mid.x + 20 + dx; x++)
            rgba.set(INK, 4 * (y * geometry.width + x));
        return { width: geometry.width, height: geometry.height, rgba };
      };
      const reference = sheetAt(0);
      const over = (base: Image, top: Image | null): Image => {
        const rgba = Uint8Array.from(base.rgba);
        if (top !== null)
          for (let p = 0; p < base.width * base.height; p++)
            if (top.rgba[4 * p + 3] === 255) rgba.set(top.rgba.subarray(4 * p, 4 * p + 4), 4 * p);
        return { width: base.width, height: base.height, rgba };
      };
      // The same geometry with the stroke cut where the label covers it.
      const gapped: Image = { ...geometry, rgba: Uint8Array.from(geometry.rgba) };
      for (let y = mid.y - 7; y <= mid.y + 7; y++)
        for (let x = mid.x - 14; x <= mid.x + 14; x++)
          gapped.rgba.set([...BG, 255], 4 * (y * gapped.width + x));
      expect(over(gapped, reference).rgba).toEqual(over(geometry, reference).rgba);

      const arm = (plant: {
        geometry?: Image;
        sheet?: Image | null;
        calls?: TextCall[];
        separable?: boolean;
      }) => {
        const state = { hidden: false, overlay: null as Image | null };
        const own = plant.sheet === undefined ? reference : plant.sheet;
        return {
          evaluate: (fn: unknown, arg?: unknown) => {
            const source = String(fn);
            if (source.includes('__budgetPremises')) return Promise.resolve([]);
            if (source.includes('hostBox')) return Promise.resolve({ x: 0, y: 0, ...canvas });
            if (source.includes('view()')) return Promise.resolve({ kind: 'full' });
            if (source.includes('camera()')) return Promise.resolve(camera);
            if (source.includes('sheet()'))
              return Promise.resolve(
                own === null
                  ? null
                  : {
                      width: own.width,
                      height: own.height,
                      data: Buffer.from(own.rgba).toString('base64'),
                    },
              );
            if (source.includes('labelCalls()')) return Promise.resolve(plant.calls ?? frame());
            if (source.includes('hideLabels')) {
              if (plant.separable === false) return Promise.resolve(false);
              state.hidden = arg === true;
              return Promise.resolve(true);
            }
            if (source.includes('overlay')) {
              const [data, width, height] = arg as [string | null, number, number];
              state.overlay =
                data === null
                  ? null
                  : { width, height, rgba: Uint8Array.from(Buffer.from(data, 'base64')) };
              return Promise.resolve(null);
            }
            return Promise.resolve(0);
          },
          waitForFunction: () => Promise.resolve(),
          screenshot: () => {
            const shown = over(
              plant.geometry ?? geometry,
              state.overlay ?? (state.hidden ? null : own),
            );
            return Promise.resolve(encodePng(shown.width, shown.height, 4, shown.rgba, [0]));
          },
        };
      };
      const graded = (plant: Parameters<typeof arm>[0], labelled = true) =>
        sceneCase(
          {
            page: arm(plant) as never,
            dpr,
            gold: GOLD,
            refuse: (message) => {
              throw new Error(message);
            },
            drawn: () => Promise.resolve(),
            save: () => undefined,
          },
          scene,
          view,
          named,
          {
            sheet: reference,
            pinned: new Map(),
            labels: labelled ? { calls: frame() } : null,
          },
        );
      const clean = await graded({});
      expect(clean.faults).toEqual([]);
      expect(clean.labels).toEqual({
        separable: true,
        sheet: [],
        calls: [],
        composite: { differ: 0, over: 0, worst: 0 },
      });
      // One layer read under the sheet's ink hides the gap; the geometry layer read alone shows it.
      expect((await graded({ geometry: gapped }, false)).faults).toEqual([]);
      const gap = await graded({ geometry: gapped });
      expect(gap.faults.map(faultKey)).toEqual(['band edge: solid pixels']);
      const moved = await graded({ sheet: sheetAt(3) });
      expect(moved.faults.map(faultKey)).toEqual(['labels sheet', 'labels composite']);
      expect((await graded({ calls: frame().slice(0, 3) })).faults).toEqual([
        "labels calls: 3 text calls for the reference's 4",
      ]);
      expect((await graded({ separable: false, sheet: null })).faults).toEqual([
        'labels sheet: the arm holds no readable label sheet',
        'labels: the arm holds no label layer to hide apart from its geometry',
      ]);
    },
  );
});

describe('g4d K3 scene heads and view requirements (Intel qualification finds)', () => {
  type ViewArg = Parameters<typeof sceneCase>[2];
  type NamedArg = Parameters<typeof sceneCase>[3];
  type Image = { width: number; height: number; rgba: Uint8Array };
  const canvas = { width: 200, height: 140 };
  const dpr = 2;
  const sceneOf = (
    points: Record<string, [number, number]>,
    lines: [id: string, source: string, target: string][],
  ): SceneArg => ({
    network: {
      schemaVersion: 1,
      envelope: {},
      classes: [],
      concepts: Object.keys(points).map((id) => ({ id, label: id, class: null })),
      lines: lines.map(([id, source, target]) => ({
        id,
        source,
        target,
        reading: id,
        kind: 'recommendation' as const,
        superseded: false,
        guarded: false,
        occurrences: [],
      })),
      loops: [],
    },
    layout: {
      schemaVersion: 1,
      envelope: { digest: '', parts: {}, network: {} },
      nodes: Object.entries(points).map(([id, [x, y]]) => ({
        id,
        x,
        y,
        label: [id],
        W: 20,
        H: 16,
        reveal: 2,
        degree: 1,
        component: 0,
      })),
      blocks: [],
      focus: {},
    },
  });
  /** The scene's fit view as R6 expects it, less one line's head, or with one line's middle erased. */
  const drawn = (
    scene: SceneArg,
    omit: { head?: string; gap?: string } = {},
    dot: number[] = DOT,
  ) => {
    const { camera, nodes } = viewModel(scene, { kind: 'full' }, canvas);
    const { pairs, placed, positions, radius } = expectScene({
      nodes,
      lines: scene.network.lines,
      camera,
      dpr,
    });
    const region = { left: 0, top: 0, right: canvas.width * dpr, bottom: canvas.height * dpr };
    const all = [...pairs.values()].flatMap((p) => {
      const [fan] = legalFans(p.forward.length, p.reverse.length);
      if (fan === undefined) throw new Error('no legal fan');
      return placed(p, fan);
    });
    const edge = gridOf(
      all.flatMap((x) => (x.id === omit.head ? [x.line.stroke] : [x.line.stroke, x.line.head])),
      0,
      region,
    );
    const dots = gridOf(
      nodes.map((n) => {
        const p = positions.get(n.id) ?? { x: 0, y: 0 };
        return { kind: 'disk' as const, c: { x: p.x * dpr, y: p.y * dpr }, r: radius(n.id) * dpr };
      }),
      0,
      region,
    );
    const image: Image = paint(region.right, region.bottom, [
      { colour: FG, cover: (px, py) => gridCoverage(edge, px, py) },
      { colour: dot, cover: (px, py) => gridCoverage(dots, px, py) },
    ]);
    const tips = new Map(all.map((x) => [x.id, x.line.tip]));
    const gap = all.find((x) => x.id === omit.gap)?.line.stroke;
    if (gap?.kind === 'stroke') {
      const mid = {
        x: Math.round((gap.a.x + gap.b.x) / 2),
        y: Math.round((gap.a.y + gap.b.y) / 2),
      };
      for (let y = mid.y - 7; y <= mid.y + 7; y++)
        for (let x = mid.x - 14; x <= mid.x + 14; x++)
          image.rgba.set([...BG, 255], 4 * (y * image.width + x));
    }
    return { image, camera, tips };
  };
  const graded = (
    scene: SceneArg,
    view: ViewArg,
    named: unknown,
    shown: { image: Image; camera: unknown },
    resolved: (name: string) => number[] = GOLD,
  ) =>
    sceneCase(
      {
        page: {
          evaluate: (fn: unknown, arg?: unknown) => {
            const source = String(fn);
            if (source.includes('token')) return Promise.resolve(resolved(String(arg)));
            if (source.includes('__budgetPremises')) return Promise.resolve([]);
            if (source.includes('hostBox')) return Promise.resolve({ x: 0, y: 0, ...canvas });
            if (source.includes('view()')) return Promise.resolve({ kind: 'full' });
            if (source.includes('camera()')) return Promise.resolve(shown.camera);
            return Promise.resolve(0);
          },
          waitForFunction: () => Promise.resolve(),
          screenshot: () =>
            Promise.resolve(
              encodePng(shown.image.width, shown.image.height, 4, shown.image.rgba, [0]),
            ),
        } as never,
        dpr,
        gold: GOLD,
        refuse: (message) => {
          throw new Error(message);
        },
        drawn: () => Promise.resolve(),
        save: () => undefined,
      },
      scene,
      view,
      named as NamedArg,
      { sheet: null, pinned: new Map() },
    );

  it(
    "F28 a solid miss within a drawn head's reach is named as the heads', whichever line the head ends: a line outside the view's subject drawn without its head is refused by that name through a pixel the clean capture shows right; a gap in the middle of a stroke is not",
    { timeout: 60_000 },
    async () => {
      const scene = sceneOf({ a: [0, 0], b: [300, 0], c: [0, 120], d: [300, 120] }, [
        ['l1', 'a', 'b'],
        ['l2', 'c', 'd'],
      ]);
      const view: ViewArg = { key: 'fit', show: 'full', subject: 'arrow' };
      const named = { arrow: { lines: ['l1'] } };
      const whole = drawn(scene);
      const clean = await graded(scene, view, named, whole);
      expect(clean.faults).toEqual([]);
      // The subject's line is whole: the other line's head is missing.
      const lost = await graded(scene, view, named, drawn(scene, { head: 'l2' }));
      expect(lost.faults.map(faultKey)).toEqual(['band edge: solid pixels', 'heads: solid pixels']);
      const fault = lost.faults.find((f) => f.startsWith('heads: ')) ?? '';
      const pixels = lost.marks.get(fault) ?? [];
      expect(fault).toBe(`heads: ${String(pixels.length)} solid pixels off within a head's reach`);
      expect(pixels.length).toBeGreaterThan(0);
      const tip = whole.tips.get('l2') ?? { x: NaN, y: NaN };
      const width = canvas.width * dpr;
      for (const key of pixels)
        expect(
          Math.hypot((key % width) + 0.5 - tip.x, Math.floor(key / width) + 0.5 - tip.y),
        ).toBeLessThanOrEqual(headReach(dpr));
      // The control rule counts it: every listed pixel is one the clean capture shows right.
      expect(beyondClean(lost, clean).map(faultKey)).toEqual([
        'band edge: solid pixels',
        'heads: solid pixels',
      ]);
      // A miss farther than a head's reach from every tip is the band's alone.
      const gap = await graded(scene, view, named, drawn(scene, { gap: 'l2' }));
      expect(gap.faults.map(faultKey)).toEqual(['band edge: solid pixels']);
    },
  );

  it(
    'F29 a view states the slabs it must hold: a subject too short to hold a slab is refused by default and passes in a view that asks for none; of the shipped views the tail of the 3/1 pair alone asks for none',
    { timeout: 60_000 },
    async () => {
      const scene = sceneOf({ a: [0, 0], b: [36, 0], c: [300, 120] }, [
        ['l1', 'a', 'b'],
        ['l2', 'a', 'c'],
      ]);
      const named = { arrow: { lines: ['l1'] } };
      const whole = drawn(scene);
      const byDefault = await graded(
        scene,
        { key: 'fit', show: 'full', subject: 'arrow' },
        named,
        whole,
      );
      expect(byDefault.measured).toBe(0);
      expect(byDefault.faults).toEqual(['arrow: no measurable slab']);
      const none = await graded(
        scene,
        { key: 'fit', show: 'full', subject: 'arrow', slabs: 0 },
        named,
        whole,
      );
      expect(none.faults).toEqual([]);
      const shipped = loadAssets(fileURLToPath(new URL('..', import.meta.url)));
      expect(
        views(subjects(shipped))
          .filter((v) => v.slabs !== undefined)
          .map((v) => [v.key, v.slabs]),
      ).toEqual([['fan31-tail', 0]]);
    },
  );

  it(
    "k3u P10 the colour gold is the shipped theme's token, never the page's: a dot fill the page overrides by +10 red, drawn and resolved alike, is refused by the band; the shipped fill drawn passes",
    { timeout: 60_000 },
    async () => {
      const scene = sceneOf({ a: [0, 0], b: [300, 0] }, [['l1', 'a', 'b']]);
      // No subject: the dots' band alone reads the fill (a subject's tip reach would name it twice).
      const view: ViewArg = { key: 'fit', show: 'full' };
      const named = {};
      expect((await graded(scene, view, named, drawn(scene))).faults).toEqual([]);
      const local = [(DOT[0] ?? 0) + 10, DOT[1] ?? 0, DOT[2] ?? 0];
      const override = (name: string) => (name === '--concept-other' ? local : GOLD(name));
      const moved = await graded(scene, view, named, drawn(scene, {}, local), override);
      expect(moved.faults).toEqual([
        expect.stringMatching(/^band dots concept-other: \d+ solid pixels off by up to 10 codes/u),
      ]);
    },
  );
});

describe('g4d K3d gestures', () => {
  type Sample = Parameters<typeof gestureCamera>[2][number];
  const limits = { minZoom: 0.2, maxZoom: 1 };
  const coord = fc.double({ min: -400, max: 400, noNaN: true });
  const point = fc.record({ x: coord, y: coord });
  const start = fc.record({
    zoom: fc.double({ min: 0.3, max: 0.6, noNaN: true }),
    pan: point,
  });

  it('F23 a touch script lands on the camera the input clause states: a drag pans by its whole displacement once past the slop, a pinch keeps the model point under its first midpoint under its last and scales by the spread ratio, whatever the path between; the limits clamp', () => {
    // One pointer: under the slop nothing moves; past it the pan is the displacement since touch-down,
    // through any waypoints.
    holds(
      fc.property(
        start,
        point,
        fc.array(point, { maxLength: 6 }),
        point,
        (from, down, way, end) => {
          const events: Sample[] = [
            { type: 'down', id: 7, ...down },
            ...way.map((p) => ({ type: 'move' as const, id: 7, ...p })),
            { type: 'move', id: 7, ...end },
          ];
          const moved = [...way, end].some(
            (p) => Math.hypot(p.x - down.x, p.y - down.y) >= TAP_SLOP,
          );
          const camera = gestureCamera(from, limits, events);
          expect(camera.zoom).toBe(from.zoom);
          expect(camera.pan.x).toBeCloseTo(moved ? from.pan.x + end.x - down.x : from.pan.x, 6);
          expect(camera.pan.y).toBeCloseTo(moved ? from.pan.y + end.y - down.y : from.pan.y, 6);
          // A release changes nothing; no pointer stays down after it.
          const released = [...events, { type: 'up' as const, id: 7, ...end }];
          expect(gestureCamera(from, limits, released)).toEqual(camera);
          expect(pointersDown(events)).toEqual(new Map([[7, end]]));
          expect(pointersDown(released)).toEqual(new Map());
        },
      ),
    );
    // Two pointers, delivered one at a time in any interleaving: while no limit is met the camera is the
    // one similarity that scales by the spread ratio and carries the first midpoint's model point to the
    // last midpoint.
    const spreadStep = fc.record({
      m: fc.record({
        x: fc.double({ min: 60, max: 280, noNaN: true }),
        y: fc.double({ min: 60, max: 380, noNaN: true }),
      }),
      half: fc.double({ min: 30, max: 45, noNaN: true }),
      angle: fc.double({ min: 0, max: Math.PI, noNaN: true }),
      first: fc.boolean(),
    });
    holds(
      fc.property(start, fc.array(spreadStep, { minLength: 2, maxLength: 6 }), (from, steps) => {
        const ends = (s: (typeof steps)[number]) => [
          { x: s.m.x - s.half * Math.cos(s.angle), y: s.m.y - s.half * Math.sin(s.angle) },
          { x: s.m.x + s.half * Math.cos(s.angle), y: s.m.y + s.half * Math.sin(s.angle) },
        ];
        const [first, ...rest] = steps;
        if (first === undefined) return;
        const [a0, b0] = ends(first);
        const events: Sample[] = [
          { type: 'down', id: 1, ...(a0 ?? { x: 0, y: 0 }) },
          { type: 'down', id: 2, ...(b0 ?? { x: 0, y: 0 }) },
        ];
        for (const s of rest) {
          const [a, b] = ends(s);
          const moves: Sample[] = [
            { type: 'move', id: 1, ...(a ?? { x: 0, y: 0 }) },
            { type: 'move', id: 2, ...(b ?? { x: 0, y: 0 }) },
          ];
          events.push(...(s.first ? moves : moves.reverse()));
        }
        const last = steps.at(-1) ?? first;
        const k = last.half / first.half;
        // No limit in reach: one pointer moved before the other can spread the pair far past its ends.
        const camera = gestureCamera(from, { minZoom: 0, maxZoom: Infinity }, events);
        expect(camera.zoom).toBeCloseTo(from.zoom * k, 9);
        expect(camera.pan.x).toBeCloseTo(last.m.x - (first.m.x - from.pan.x) * k, 6);
        expect(camera.pan.y).toBeCloseTo(last.m.y - (first.m.y - from.pan.y) * k, 6);
      }),
    );
    // The limits clamp: a pinch far past either end stops at it, and the midpoint's motion still pans.
    const pinch = (ratio: number): Sample[] => [
      { type: 'down', id: 1, x: 100, y: 200 },
      { type: 'down', id: 2, x: 200, y: 200 },
      { type: 'move', id: 1, x: 150 - 50 * ratio, y: 200 },
      { type: 'move', id: 2, x: 150 + 50 * ratio, y: 200 },
    ];
    const from = { zoom: 0.5, pan: { x: 10, y: -20 } };
    expect(gestureCamera(from, limits, pinch(4)).zoom).toBe(1);
    expect(gestureCamera(from, limits, pinch(0.1)).zoom).toBe(0.2);
    // At a zoom fixed by its limits (a focus view) two pointers pan by their midpoint alone.
    const fixed = gestureCamera({ zoom: 1, pan: { x: 0, y: 0 } }, { minZoom: 1, maxZoom: 1 }, [
      { type: 'down', id: 1, x: 100, y: 200 },
      { type: 'down', id: 2, x: 200, y: 200 },
      { type: 'move', id: 1, x: 80, y: 230 },
      { type: 'move', id: 2, x: 260, y: 250 },
    ]);
    expect(fixed.zoom).toBe(1);
    expect(fixed.pan.x).toBeCloseTo(20, 9);
    expect(fixed.pan.y).toBeCloseTo(40, 9);
  });

  type Camera = { zoom: number; pan: Point };
  type Step = {
    type: 'touchStart' | 'touchMove' | 'touchEnd';
    points: { id: number; x: number; y: number }[];
  };
  type ViewArg = Parameters<typeof sceneCase>[2];
  /**
   * A touch script as a page receives it: one pointer event per changed point, in point order, under
   * pointer ids of the browser's own; a touchEnd lifts every pointer. `merged` names the steps (0-based)
   * whose touch moves Chrome merges into one event: their points arrive last first.
   */
  const delivered = (
    steps: readonly Step[],
    origin: Point = { x: 0, y: 0 },
    merged: (step: number) => boolean = () => false,
  ): Sample[] => {
    const active = new Map<number, Point>();
    const log: Sample[] = [];
    for (const [i, step] of steps.entries()) {
      if (step.type === 'touchEnd') {
        for (const [id, p] of active) log.push({ type: 'up', id: 100 + id, ...p });
        active.clear();
        continue;
      }
      for (const p of step.type === 'touchMove' && merged(i)
        ? [...step.points].reverse()
        : step.points) {
        const at = { x: p.x - origin.x, y: p.y - origin.y };
        const was = active.get(p.id);
        if (was === undefined) log.push({ type: 'down', id: 100 + p.id, ...at });
        else if (was.x !== at.x || was.y !== at.y)
          log.push({ type: 'move', id: 100 + p.id, ...at });
        active.set(p.id, at);
      }
    }
    return log;
  };

  /**
   * F24's and F27's stage: the tiny scene on a mock page whose arm paints it at the camera `paint` names,
   * a harness whose touches the page logs, and one held drag with its closed-form camera.
   */
  const kit = () => {
    const { canvas, dpr, scene } = TINY;
    const HOST = { x: 10, y: 20 };
    const fitOf = (size: typeof canvas) => viewModel(scene, { kind: 'full' }, size);
    const fit = fitOf(canvas).camera;
    /** The tiny scene as the gold paints it at a camera, on a canvas of the given size. */
    const imageAt = (camera: Camera, size: typeof canvas) => {
      const { nodes } = fitOf(size);
      const { pairs, placed, positions, radius } = expectScene({
        nodes,
        lines: scene.network.lines,
        camera,
        dpr,
      });
      const [pair] = [...pairs.values()];
      const [line] = pair === undefined ? [] : placed(pair, { forward: [0], reverse: [] });
      if (line === undefined) throw new Error('no line');
      const region = { left: 0, top: 0, right: size.width * dpr, bottom: size.height * dpr };
      const edge = gridOf([line.line.stroke, line.line.head], 0, region);
      const dots = gridOf(
        nodes.map((n) => {
          const p = positions.get(n.id) ?? { x: 0, y: 0 };
          return {
            kind: 'disk' as const,
            c: { x: p.x * dpr, y: p.y * dpr },
            r: radius(n.id) * dpr,
          };
        }),
        0,
        region,
      );
      return paint(region.right, region.bottom, [
        { colour: FG, cover: (px, py) => gridCoverage(edge, px, py) },
        { colour: DOT, cover: (px, py) => gridCoverage(dots, px, py) },
      ]);
    };
    const blank = (size: typeof canvas) => ({
      width: size.width * dpr,
      height: size.height * dpr,
      rgba: new Uint8Array(size.width * dpr * size.height * dpr * 4),
    });
    /**
     * A page whose arm paints the scene at the camera `paint` names and reports `report`; its pointer
     * log holds what the harness's touches deliver, less the step `lose` names.
     */
    const arm = (plant: {
      paint: (size: typeof canvas) => Camera;
      report?: (size: typeof canvas) => Camera;
      /** k3u P5: the touch step (0-based) the page never receives; every other step lands. */
      lose?: number;
      /** The touch steps (0-based) whose moves reach the page merged, the last finger first. */
      merged?: (step: number) => boolean;
      premises?: string[];
      touchless?: boolean;
      /** The frame drawn at the last pointer move: null = none, a camera = that frame; default = the painted one. */
      response?: ((size: typeof canvas) => Camera) | null;
      /** Premises unmet at that draw. */
      moving?: string[];
    }) => {
      const state = {
        size: canvas,
        steps: [] as Step[],
        order: [] as string[],
        resizes: [] as [number | null, number | null][],
        /** Each film switch with the touch steps sent before it; the pointer-log lengths asked of the film. */
        film: [] as [boolean, number][],
        asked: [] as number[],
      };
      let from = 0;
      const page = {
        evaluate: (fn: unknown, arg?: unknown) => {
          const source = String(fn);
          if (source.includes('filmed')) {
            state.asked.push(Number(arg));
            // The frame filed under the log length the last move left: every event but the lifts.
            const moves = delivered(state.steps.slice(from), HOST, plant.merged).filter(
              (e) => e.type !== 'up',
            );
            if (plant.response === null || arg !== moves.length) return Promise.resolve(null);
            const frame = imageAt((plant.response ?? plant.paint)(state.size), state.size);
            return Promise.resolve({
              width: frame.width,
              height: frame.height,
              data: Buffer.from(frame.rgba).toString('base64'),
              premises: plant.moving ?? [],
            });
          }
          if (source.includes('film(')) {
            state.film.push([arg === true, state.steps.length]);
            return Promise.resolve(0);
          }
          if (source.includes('pointerLog')) {
            if (arg === true) from = state.steps.length;
            return Promise.resolve(delivered(state.steps.slice(from), HOST, plant.merged));
          }
          if (source.includes('resize')) {
            const [w, h] = arg as [number | null, number | null];
            state.resizes.push([w, h]);
            state.order.push('resize');
            state.size = w === null || h === null ? canvas : { width: w, height: h };
            return Promise.resolve(0);
          }
          if (source.includes('__budgetPremises')) return Promise.resolve(plant.premises ?? []);
          if (source.includes('showFocus')) {
            state.order.push(`show ${String(arg)}`);
            return Promise.resolve(1);
          }
          if (source.includes('showReal')) {
            state.order.push('show full');
            return Promise.resolve(2);
          }
          if (source.includes('hostBox')) return Promise.resolve({ ...HOST, ...state.size });
          if (source.includes('view()')) return Promise.resolve({ kind: 'full' });
          if (source.includes('camera()'))
            return Promise.resolve((plant.report ?? plant.paint)(state.size));
          if (source.includes('backing()'))
            return Promise.resolve(Buffer.from(blank(state.size).rgba).toString('base64'));
          if (source.includes('labelCalls()')) return Promise.resolve([]);
          return Promise.resolve(0);
        },
        waitForFunction: () => Promise.resolve(),
        screenshot: () => {
          state.order.push('shot');
          const shown = imageAt(plant.paint(state.size), state.size);
          return Promise.resolve(encodePng(shown.width, shown.height, 4, shown.rgba, [0]));
        },
      };
      let sent = 0;
      const touch = (type: Step['type'], points: Step['points']) => {
        if (sent !== plant.lose) state.steps.push({ type, points });
        sent += 1;
        state.order.push(type);
        return Promise.resolve();
      };
      return {
        state,
        h: {
          page: page as never,
          dpr,
          gold: GOLD,
          refuse: (message: string): never => {
            throw new Error(message);
          },
          drawn: () => Promise.resolve(),
          save: () => undefined,
          ...(plant.touchless === true ? {} : { touch }),
        },
      };
    };
    const named = {} as unknown as Parameters<typeof sceneCase>[3];
    const graded = (
      page: ReturnType<typeof arm>,
      view: ViewArg,
      read: Camera | null,
      size = canvas,
    ) =>
      sceneCase(page.h, scene, view, named, {
        sheet: { ...blank(size), ...(read === null ? {} : { camera: read }) },
        pinned: new Map(),
      });

    // One pointer, 30.5 px left and 17.25 px down in four moves: the pan takes the whole displacement.
    const P0 = { x: 120, y: 80 };
    const P1 = { x: 89.5, y: 97.25 };
    const drag: Step[] = [
      { type: 'touchStart', points: [{ id: 0, ...P0 }] },
      ...[1, 2, 3, 4].map((k) => ({
        type: 'touchMove' as const,
        points: [{ id: 0, x: P0.x + ((P1.x - P0.x) * k) / 4, y: P0.y + ((P1.y - P0.y) * k) / 4 }],
      })),
    ];
    const dragged = {
      zoom: fit.zoom,
      pan: { x: fit.pan.x + P1.x - P0.x, y: fit.pan.y + P1.y - P0.y },
    };
    const held: ViewArg = { key: 'drag-held', show: 'full', touch: () => drag };
    return { canvas, dpr, scene, HOST, fit, fitOf, arm, graded, P0, P1, drag, dragged, held };
  };

  it(
    'F24 a gesture view is graded at the camera its delivered pointer log predicts: a drag and a pinch drawn at the closed-form camera pass, held until the captures are read; the frame from before the gesture, a log short of the last move, a reference sheet read at another camera, a premise the page reports and a harness without touch each refuse by name; a resized host is graded at its own fit and restored',
    { timeout: 120_000 },
    async () => {
      const { canvas, dpr, scene, HOST, fit, fitOf, arm, graded, P0, drag, dragged, held } = kit();
      const clean = arm({ paint: () => dragged });
      const result = await graded(clean, held, dragged);
      expect(result.faults).toEqual([]);
      expect(result.camera.zoom).toBe(fit.zoom);
      expect(result.camera.pan.x).toBeCloseTo(dragged.pan.x, 9);
      expect(result.camera.pan.y).toBeCloseTo(dragged.pan.y, 9);
      // The touches go out in client px; the pointers stay down until the last capture, then lift.
      expect(clean.state.steps[0]).toEqual({
        type: 'touchStart',
        points: [{ id: 0, x: HOST.x + P0.x, y: HOST.y + P0.y }],
      });
      expect(clean.state.order).toEqual([
        'show full',
        'touchStart',
        'touchMove',
        'touchMove',
        'touchMove',
        'touchMove',
        'shot',
        'shot',
        'touchEnd',
      ]);
      expect(clean.state.steps.at(-1)).toEqual({ type: 'touchEnd', points: [] });

      // The frame from before the gesture (no intermediate frame, or a stale one after release): the band.
      const stale = await graded(arm({ paint: () => fit, report: () => dragged }), held, dragged);
      expect(stale.faults.map(faultKey)).toContain('band edge: solid pixels');
      expect(stale.faults.filter((f) => f.startsWith('camera: '))).toEqual([]);
      // The arm's own report earns nothing: a camera reported where the script lands, under a stale
      // frame, changes no verdict; a frame at the right camera under a wrong report is a camera fault.
      const misreported = await graded(
        arm({ paint: () => dragged, report: () => fit }),
        held,
        dragged,
      );
      expect(misreported.faults.map((f) => f.split(':')[0])).toEqual(['camera']);

      // The last move never reaches the page (k3u P5: refused by the step it left undelivered).
      await expect(graded(arm({ paint: () => dragged, lose: 4 }), held, dragged)).rejects.toThrow(
        'input: step 4 was not delivered as commanded',
      );
      await expect(graded(arm({ paint: () => dragged }), held, fit)).rejects.toThrow(
        /^input: the reference sheet was read at another camera \(drag-held, 3\.05e\+1 apart\)$/u,
      );
      await expect(
        graded(arm({ paint: () => dragged, touchless: true }), held, dragged),
      ).rejects.toThrow('input: the harness delivers no touch');
      const premise = 'the geometry canvas backs 200×140 for 400×280 device px';
      const broken = await graded(
        arm({ paint: () => dragged, premises: [premise] }),
        held,
        dragged,
      );
      expect(broken.faults).toEqual([`premise: ${premise}`]);
      expect(broken.faults.map(faultKey)).toEqual(['premise']);

      // A settled view lifts its pointers itself, before the captures; nothing is left to release.
      const settled: ViewArg = {
        key: 'drag-settled',
        show: 'full',
        touch: () => [...drag, { type: 'touchEnd', points: [] }],
      };
      const released = arm({ paint: () => dragged });
      expect((await graded(released, settled, dragged)).faults).toEqual([]);
      expect(released.state.order.slice(-3)).toEqual(['touchEnd', 'shot', 'shot']);

      // Two pointers about (90, 70), delivered one at a time: ×1.3 with the midpoint moved to (99.5, 63.75).
      const M0 = { x: 90, y: 70 };
      const M1 = { x: 99.5, y: 63.75 };
      const K = 1.3;
      expect(fit.zoom * K).toBeLessThan(METRICS.maxZoom);
      const two = (m: Point, s: number) => [
        { id: 0, x: m.x - 22 * s, y: m.y - 12 * s },
        { id: 1, x: m.x + 22 * s, y: m.y + 12 * s },
      ];
      const pinch: Step[] = [
        { type: 'touchStart', points: two(M0, 1) },
        ...[1, 2, 3].map((k) => ({
          type: 'touchMove' as const,
          points: two(
            { x: M0.x + ((M1.x - M0.x) * k) / 3, y: M0.y + ((M1.y - M0.y) * k) / 3 },
            1 + ((K - 1) * k) / 3,
          ),
        })),
      ];
      const pinched = {
        zoom: fit.zoom * K,
        pan: { x: M1.x - (M0.x - fit.pan.x) * K, y: M1.y - (M0.y - fit.pan.y) * K },
      };
      const spread = await graded(
        arm({ paint: () => pinched }),
        { key: 'pinch-out-held', show: 'full', touch: () => pinch },
        pinched,
      );
      expect(spread.faults).toEqual([]);
      expect(spread.camera.zoom).toBeCloseTo(pinched.zoom, 9);
      expect(spread.camera.pan.x).toBeCloseTo(pinched.pan.x, 6);
      expect(spread.camera.pan.y).toBeCloseTo(pinched.pan.y, 6);

      // A resized host refits: the view is graded on the new box at its own fit, and the size restored.
      const small = { width: canvas.width - 37, height: canvas.height - 52 };
      const resized = arm({ paint: (size) => fitOf(size).camera });
      const refit = await graded(
        resized,
        { key: 'resize', show: 'full', resize: () => small },
        fitOf(small).camera,
        small,
      );
      expect(refit.faults).toEqual([]);
      expect(refit.camera).toEqual(fitOf(small).camera);
      expect(refit.image.width).toBe(small.width * dpr);
      expect(resized.state.resizes).toEqual([
        [small.width, small.height],
        [null, null],
      ]);
      expect(resized.state.order).toEqual(['show full', 'resize', 'shot', 'shot', 'resize']);

      // A view shown after another: the focus view first, then the view itself.
      const twice = arm({ paint: () => fit });
      await graded(twice, { key: 'refocus', before: { focus: 'concept:a' }, show: 'full' }, fit);
      expect(twice.state.order.slice(0, 2)).toEqual(['show concept:a', 'show full']);

      // The reference sheet is read under the same script, at the camera the log predicts — never at
      // one the reference renderer merely reports.
      const reference = arm({ paint: () => dragged });
      const sheet = await sheetOf(reference.h, scene, held);
      expect(sheet.camera.pan.x).toBeCloseTo(dragged.pan.x, 9);
      expect([sheet.width, sheet.height]).toEqual([canvas.width * dpr, canvas.height * dpr]);
      expect(reference.state.order.at(-1)).toBe('touchEnd');
      // k3p: the Canvas 2D bytes a candidate's are measured against = the same view's settled capture, taken once.
      const bare = arm({ paint: () => dragged });
      const bytes = await captureOf(bare.h, scene, held);
      expect(bytes).toEqual((await graded(arm({ paint: () => dragged }), held, dragged)).image);
      expect(bare.state.order.slice(-2)).toEqual(['shot', 'touchEnd']);
      await expect(
        sheetOf(arm({ paint: () => dragged, report: () => fit }).h, scene, held),
      ).rejects.toThrow('input: the reference renderer sits off the predicted camera');
    },
  );

  it('k3st (9) a script moves one finger a step, in its own order: whichever moves Chrome merges, the page logs the same events, and each script step still ends at its own points', () => {
    const place = fc.record({
      x: fc.integer({ min: 0, max: 6 }),
      y: fc.integer({ min: 0, max: 6 }),
    });
    const hand = fc.array(place, { minLength: 1, maxLength: 3 });
    const merges = fc.array(fc.boolean(), { minLength: 24, maxLength: 24 });
    const seen = { shared: 0, still: 0 };
    holds(
      fc.property(
        hand.chain((first) =>
          fc.tuple(
            fc.constant(first),
            fc.array(fc.array(place, { minLength: first.length, maxLength: first.length }), {
              maxLength: 5,
            }),
          ),
        ),
        merges,
        fc.boolean(),
        ([first, rest], merge, lift) => {
          const at = (points: readonly Point[]) => points.map((p, id) => ({ id, ...p }));
          const script: Step[] = [
            { type: 'touchStart', points: at(first) },
            ...rest.map((points) => ({ type: 'touchMove' as const, points: at(points) })),
            ...(lift ? [{ type: 'touchEnd' as const, points: [] }] : []),
          ];
          const steps = fingerSteps(script);
          // The events the script states: a finger at a time, in point order, none for a finger at rest.
          expect(delivered(steps)).toEqual(delivered(script));
          expect(delivered(steps, undefined, (i) => merge[i] === true)).toEqual(delivered(script));
          let from: Step['points'] = [];
          let k = 0;
          for (const step of script) {
            const moved = step.points.filter((p, i) => {
              const was = from[i];
              return was === undefined || was.x !== p.x || was.y !== p.y;
            }).length;
            const n = step.type === 'touchMove' ? moved : 1;
            if (step.type === 'touchMove') seen[moved > 1 ? 'shared' : 'still'] += 1;
            k += n;
            if (n > 0) expect(steps[k - 1]).toEqual(step);
            from = step.points;
          }
          expect(steps).toHaveLength(k);
        },
      ),
    );
    expect(Math.min(seen.shared, seen.still)).toBeGreaterThan(50);
  });

  it(
    'k3st (9) a pinch past the fit ends on the fit zoom, its reference sheet and its candidate on one camera, whichever of its moves the browser merges',
    { timeout: 120_000 },
    async () => {
      const { scene, fit, arm, graded } = kit();
      const M = { x: 80, y: 63 };
      const hand = (dx: number, dy: number, k: number) => [
        { id: 0, x: M.x + dx - 22 * k, y: M.y + dy - 12 * k },
        { id: 1, x: M.x + dx + 22 * k, y: M.y + dy + 12 * k },
      ];
      // `pinch-floor-settled`'s two legs: out to ×1.2, then in to ×0.9, six moves each.
      const legs = (
        [
          [0, 0, 1],
          [6.5, 4.25, 1.2],
          [-3.75, -2.5, 0.9],
        ] as const
      ).map(([dx, dy, k]) => hand(dx, dy, k));
      const glide = (from: Step['points'], to: Step['points']): Step[] =>
        [1, 2, 3, 4, 5, 6].map((n) => ({
          type: 'touchMove',
          points: from.map((p, i) => {
            const q = to[i] ?? p;
            return { id: p.id, x: p.x + ((q.x - p.x) * n) / 6, y: p.y + ((q.y - p.y) * n) / 6 };
          }),
        }));
      const [first = [], out = [], back = []] = legs;
      const script: Step[] = [
        { type: 'touchStart', points: first },
        ...glide(first, out),
        ...glide(out, back),
        { type: 'touchEnd', points: [] },
      ];
      const view: ViewArg = { key: 'pinch-floor-settled', show: 'full', touch: () => script };
      // The zoom stops at the fit; the model point under the first midpoint ends under the last one.
      const floored = { zoom: fit.zoom, pan: { x: fit.pan.x - 3.75, y: fit.pan.y - 2.5 } };
      // A page that merges none of its moves, all of them, or all but the last: a frame fell between that one's fingers.
      const deliveries = [() => false, () => true, (i: number) => i !== 12];
      const cameras: Camera[] = [];
      for (const merged of deliveries)
        cameras.push((await sheetOf(arm({ paint: () => floored, merged }).h, scene, view)).camera);
      for (const camera of cameras) {
        expect(camera.zoom).toBe(fit.zoom);
        expect(camera.pan.x).toBeCloseTo(floored.pan.x, 9);
        expect(camera.pan.y).toBeCloseTo(floored.pan.y, 9);
      }
      const candidate = arm({ paint: () => floored, merged: () => true });
      expect((await graded(candidate, view, cameras[2] ?? null)).faults).toEqual([]);
    },
  );

  it(
    "k3u P5 each touch step is checked as it lands: a drag whose middle move never reaches the page ends on the script's last point and its camera, and is still refused by that step",
    { timeout: 60_000 },
    async () => {
      const { arm, graded, dragged, held } = kit();
      // Step 0 is the touch-down; steps 1–4 the moves. The page loses move 2 and logs every other step.
      const lost = arm({ paint: () => dragged, lose: 2 });
      await expect(graded(lost, held, dragged)).rejects.toThrow(
        'input: step 2 was not delivered as commanded',
      );
      // The steps after the lost one are never sent.
      expect(lost.state.order).toEqual(['show full', 'touchStart', 'touchMove', 'touchMove']);
    },
  );
  it(
    'F27 the frame drawn at the last pointer move is the frame captured: a view whose arm draws nothing after that move, one whose in-motion frame differs from the captured one, and a premise unmet at that draw each refuse by name, held or settled; a view without touch is never filmed',
    { timeout: 120_000 },
    async () => {
      const { fit, arm, graded, drag, dragged, held } = kit();
      const settled: ViewArg = {
        key: 'drag-settled',
        show: 'full',
        touch: () => [...drag, { type: 'touchEnd', points: [] }],
      };
      // The film runs over the last move alone: on after the step before it, off once its frame is read.
      const clean = arm({ paint: () => dragged });
      expect((await graded(clean, held, dragged)).faults).toEqual([]);
      expect(clean.state.film).toEqual([
        [true, drag.length - 1],
        [false, drag.length],
      ]);
      expect(clean.state.asked).toEqual([drag.length]);
      const lifted = arm({ paint: () => dragged });
      expect((await graded(lifted, settled, dragged)).faults).toEqual([]);
      expect(lifted.state.film).toEqual([
        [true, drag.length - 1],
        [false, drag.length],
      ]);
      // The lift adds an event to the log; the frame is the one filed under the last move.
      expect(lifted.state.asked).toEqual([drag.length]);
      for (const view of [held, settled]) {
        const none = await graded(arm({ paint: () => dragged, response: null }), view, dragged);
        expect([view.key, none.faults]).toEqual([
          view.key,
          ['gesture: no frame drawn after the last pointer move'],
        ]);
        // A preview in motion, the right frame once the input rests: the capture alone would pass it.
        const preview = await graded(
          arm({ paint: () => dragged, response: () => fit }),
          view,
          dragged,
        );
        expect([view.key, preview.faults.length]).toEqual([view.key, 1]);
        expect(preview.faults[0]).toMatch(
          /^gesture: the frame drawn at the last pointer move differs from the captured one in \d+ px by up to \d+ codes, first at \{"x":\d+,"y":\d+\}$/u,
        );
        expect(preview.faults.map(faultKey)).toEqual([
          'gesture: the frame drawn at the last pointer move differs',
        ]);
        const premise = 'the geometry canvas backs 200×140 for 400×280 device px';
        const moving = await graded(
          arm({ paint: () => dragged, moving: [premise] }),
          view,
          dragged,
        );
        expect([view.key, moving.faults]).toEqual([view.key, [`premise in motion: ${premise}`]]);
        expect(moving.faults.map(faultKey)).toEqual(['premise in motion']);
      }
      const still = arm({ paint: () => fit, response: null });
      expect((await graded(still, { key: 'fit', show: 'full' }, fit)).faults).toEqual([]);
      expect([still.state.film, still.state.asked]).toEqual([[], []]);
    },
  );

  it('F25 the gesture views: each script stays on its canvas, a held view ends with its pointers down and a settled one lifted, and under whole delivery the drags, pinches, reveal crossings and the block pan land on the cameras their names state, on all three fidelity canvases', () => {
    const scene = loadAssets(fileURLToPath(new URL('..', import.meta.url)));
    const named = subjects(scene);
    const sets = new Map(focusSets(scene.network).map((s) => [s.key, s]));
    const list = views(named);
    const byKey = new Map(list.map((v) => [v.key, v]));
    const GESTURES = [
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
    // k3st (2c): the styled whole scenes follow the gestures (`layout-budget-scene-cases.test.ts` SC2 reads them).
    expect(list.slice(13).map((v) => v.key)).toEqual([
      ...GESTURES,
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
    ]);
    expect(byKey.get('refocus')).toEqual({
      key: 'refocus',
      before: { focus: 'concept:acute-pain' },
      show: 'full',
    });
    for (const canvas of [
      { width: 288, height: 320 },
      { width: 343, height: 440 },
      { width: 1152, height: 660 },
    ]) {
      const tag = String(canvas.width);
      const land = (key: string) => {
        const view = byKey.get(key);
        if (view === undefined) throw new Error(`no view ${key}`);
        const commanded =
          view.show === 'full'
            ? ({ kind: 'full' } as const)
            : ({
                kind: 'focus',
                subject: view.show.focus.startsWith('concept:')
                  ? view.show.focus.slice('concept:'.length)
                  : null,
                nodes: scene.layout.focus[view.show.focus] ?? [],
                lines: (sets.get(view.show.focus)?.lines ?? []).map((l) => l.id),
              } as const);
        const model = viewModel(scene, commanded, canvas);
        const start = zoomOf(view, commanded.kind, canvas, model.camera)?.camera ?? model.camera;
        const steps: Step[] = view.touch?.(canvas, start) ?? [];
        expect([tag, key, steps.length > 0]).toEqual([tag, key, true]);
        for (const step of steps)
          for (const p of step.points)
            expect([
              tag,
              key,
              p.x >= 1 && p.y >= 1 && p.x <= canvas.width - 1 && p.y <= canvas.height - 1,
            ]).toEqual([tag, key, true]);
        const log = delivered(steps);
        const limits =
          commanded.kind === 'full'
            ? { minZoom: model.camera.zoom, maxZoom: METRICS.maxZoom }
            : { minZoom: 1, maxZoom: 1 };
        const down = pointersDown(log).size;
        // The key names the state: pointers down on a held view, none on a settled one.
        expect([tag, key, down > 0]).toEqual([tag, key, key.endsWith('-held')]);
        expect([tag, key, steps.at(-1)?.type === 'touchEnd']).toEqual([
          tag,
          key,
          key.endsWith('-settled'),
        ]);
        return {
          fit: model.camera,
          start,
          steps,
          log,
          down,
          camera: gestureCamera(start, limits, log),
        };
      };
      const near = (got: Camera, zoom: number, pan: Point, at: string) => {
        expect([at, got.zoom / zoom]).toEqual([at, expect.closeTo(1, 9)]);
        expect([at, got.pan.x, got.pan.y]).toEqual([
          at,
          expect.closeTo(pan.x, 6),
          expect.closeTo(pan.y, 6),
        ]);
      };
      // Drags at ×1.6: the whole displacement since touch-down, fractional, there and back.
      const drag = land('drag-held');
      expect([tag, drag.start.zoom / drag.fit.zoom]).toEqual([tag, expect.closeTo(1.6, 9)]);
      near(
        drag.camera,
        drag.start.zoom,
        { x: drag.start.pan.x - 47.5, y: drag.start.pan.y + 31.25 },
        `${tag} drag`,
      );
      const firstMove = drag.log[1];
      const touchDown = drag.log[0];
      expect(
        Math.hypot(
          (firstMove?.x ?? 0) - (touchDown?.x ?? 0),
          (firstMove?.y ?? 0) - (touchDown?.y ?? 0),
        ),
      ).toBeGreaterThanOrEqual(TAP_SLOP);
      const back = land('drag-back-held');
      expect(back.steps.slice(0, drag.steps.length)).toEqual(drag.steps);
      near(
        back.camera,
        drag.start.zoom,
        { x: drag.start.pan.x + 12.25, y: drag.start.pan.y - 8.5 },
        `${tag} drag back`,
      );
      const dragSettled = land('drag-settled');
      expect(dragSettled.steps).toEqual([...drag.steps, { type: 'touchEnd', points: [] }]);
      expect(dragSettled.camera).toEqual(drag.camera);
      // Pinches from the fit about (0.4 w, 0.45 h): out to ×1.3, back in to ×1.1, the midpoint moving.
      const m0 = { x: 0.4 * canvas.width, y: 0.45 * canvas.height };
      const about = (fit: Camera, k: number, m: Point) => ({
        x: m.x - (m0.x - fit.pan.x) * k,
        y: m.y - (m0.y - fit.pan.y) * k,
      });
      const out = land('pinch-out-held');
      expect(out.down).toBe(2);
      near(
        out.camera,
        out.fit.zoom * 1.3,
        about(out.fit, 1.3, { x: m0.x + 9.5, y: m0.y - 6.25 }),
        `${tag} pinch out`,
      );
      const inward = land('pinch-in-held');
      expect(inward.steps.slice(0, out.steps.length)).toEqual(out.steps);
      near(
        inward.camera,
        out.fit.zoom * 1.1,
        about(out.fit, 1.1, { x: m0.x - 4.25, y: m0.y + 3.5 }),
        `${tag} pinch in`,
      );
      const pinchSettled = land('pinch-settled');
      expect(pinchSettled.steps).toEqual([...inward.steps, { type: 'touchEnd', points: [] }]);
      expect(pinchSettled.camera).toEqual(inward.camera);
      // A pinch past the fit stops at it exactly; the midpoint's motion still pans.
      const floor = land('pinch-floor-settled');
      expect([tag, floor.camera.zoom]).toEqual([tag, floor.fit.zoom]);
      expect(
        Math.hypot(floor.camera.pan.x - floor.fit.pan.x, floor.camera.pan.y - floor.fit.pan.y),
      ).toBeGreaterThan(1);
      // Just above and just below one reveal zoom: exactly the concepts of that one reveal flip, and the
      // subject stays under the pinch's fixed midpoint, in the canvas's central half.
      const above = land('reveal-above-held');
      const below = land('reveal-below-held');
      expect(below.steps.slice(0, above.steps.length)).toEqual(above.steps);
      const flipped = scene.layout.nodes.filter(
        (n) => n.reveal <= above.camera.zoom && n.reveal > below.camera.zoom,
      );
      expect([tag, flipped.length > 0, new Set(flipped.map((n) => n.reveal)).size]).toEqual([
        tag,
        true,
        1,
      ]);
      const r = flipped[0]?.reveal ?? 0;
      expect([tag, above.camera.zoom / r]).toEqual([tag, expect.closeTo(1.001, 6)]);
      expect([tag, below.camera.zoom / r]).toEqual([tag, expect.closeTo(0.999, 6)]);
      expect(
        flipped.some((n) => {
          const fitAt = {
            x: n.x * above.fit.zoom + above.fit.pan.x,
            y: n.y * above.fit.zoom + above.fit.pan.y,
          };
          const now = {
            x: n.x * above.camera.zoom + above.camera.pan.x,
            y: n.y * above.camera.zoom + above.camera.pan.y,
          };
          return (
            Math.hypot(now.x - fitAt.x, now.y - fitAt.y) < 1e-6 &&
            now.x >= 0.25 * canvas.width &&
            now.x <= 0.75 * canvas.width &&
            now.y >= 0.25 * canvas.height &&
            now.y <= 0.75 * canvas.height
          );
        }),
      ).toBe(true);
      // The subject's block panned until its last reading sits three quarters down the canvas, 13.5 px
      // aside, at the focus view's fixed zoom.
      const block = land('block-pan-held');
      const subject = (scene.layout.focus['concept:opioid-therapy'] ?? []).find(
        ([id]) => id === 'opioid-therapy',
      );
      const size = scene.layout.nodes.find((n) => n.id === 'opioid-therapy');
      const loops = scene.layout.blocks.find((b) => b.id === 'opioid-therapy');
      if (subject === undefined || size === undefined || loops === undefined)
        throw new Error('no subject block');
      const bottom = subject[2] + boxOf(size, loops).bottom;
      expect([tag, block.camera.zoom, block.camera.pan.x, bottom + block.camera.pan.y]).toEqual([
        tag,
        1,
        expect.closeTo(block.start.pan.x - 13.5, 6),
        expect.closeTo(0.75 * canvas.height, 6),
      ]);
      const blockSettled = land('block-pan-settled');
      expect(blockSettled.camera).toEqual(block.camera);
      expect(byKey.get('resize')?.resize?.(canvas)).toEqual({
        width: canvas.width - 37,
        height: canvas.height - 52,
      });
    }
  });
});

describe('g4d K3e GL inventory', () => {
  it('F26 a coincident twin adds exactly the GL submission its original added: an arm drawing every instance passes on a line, both fans and a dot; an arm dropping coincident instances, one whose draw counts ignore its instances and one submitting nothing each refuse by name', async () => {
    type Scene = Parameters<Parameters<typeof inventoryCase>[0]['show']>[0];
    /** An arm whose last frame submitted `count(scene)` vertices for the scene it was shown. */
    const arm = (count: (scene: Scene) => number | null) => {
      let shown: Scene | null = null;
      const shows: Scene[] = [];
      return {
        shows,
        h: {
          page: {
            evaluate: (fn: unknown) => {
              const vertices =
                String(fn).includes('glSubmitted') && shown !== null ? count(shown) : null;
              return Promise.resolve(vertices === null ? null : { frame: 7, calls: 3, vertices });
            },
          } as never,
          dpr: 2,
          show: (scene: Scene) => {
            shown = scene;
            shows.push(scene);
            return Promise.resolve();
          },
          gold: GOLD,
          refuse: (message: string): never => {
            throw new Error(message);
          },
          integrity: false,
          drawn: () => Promise.resolve(),
          save: () => undefined,
        },
      };
    };
    const placeOf = (scene: Scene) => {
      const at = new Map(scene.layout.nodes.map((n) => [n.id, `${String(n.x)},${String(n.y)}`]));
      return (id: string) => at.get(id) ?? id;
    };
    // Six vertices a dot, twelve a line (its stroke and its head), every instance drawn.
    const every = (scene: Scene) => 6 * scene.layout.nodes.length + 12 * scene.network.lines.length;
    // The same arm dropping an instance that coincides with an earlier one: a dot at a taken place, a
    // line with the ends, direction and rank in its pair of a line already drawn.
    const distinct = (scene: Scene) => {
      const place = placeOf(scene);
      const rank = new Map<string, number>();
      const lines = new Set(
        scene.network.lines.map((l) => {
          const pair = `${l.source}>${l.target}`;
          const k = rank.get(pair) ?? 0;
          rank.set(pair, k + 1);
          return `${place(l.source)}>${place(l.target)}#${String(k)}`;
        }),
      );
      return 6 * new Set(scene.layout.nodes.map((n) => place(n.id))).size + 12 * lines.size;
    };
    expect([...INVENTORY]).toEqual(['single', 'wide26', 'mixed31', 'dot']);
    const UNIT = { single: 12, wide26: 26 * 12, mixed31: 4 * 12, dot: 6 };
    for (const kind of INVENTORY) {
      const honest = arm(every);
      const clean = await inventoryCase(honest.h, kind);
      expect([kind, clean.name, clean.faults]).toEqual([kind, `inventory-${kind}`, []]);
      // Three scenes: without the subject, with it, with its twin; each step adds the same submission.
      expect(honest.shows.length).toBe(3);
      const [t0 = 0, t1 = 0, t2 = 0] = clean.counts.map((c) => c ?? NaN);
      expect([kind, t1 - t0, t2 - t1]).toEqual([kind, UNIT[kind], UNIT[kind]]);
      // The twin is truly coincident: an arm that drops coincident instances adds nothing for it.
      const dropped = await inventoryCase(arm(distinct).h, kind);
      expect([kind, dropped.faults]).toEqual([
        kind,
        [
          `inventory: the coincident twin of ${kind} adds 0 submitted vertices for its ${String(UNIT[kind])}`,
        ],
      ]);
      const flat = await inventoryCase(arm(() => 4096).h, kind);
      expect([kind, flat.faults]).toEqual([kind, [`inventory: ${kind} adds no submitted vertex`]]);
      const silent = await inventoryCase(arm(() => null).h, kind);
      expect([kind, silent.faults]).toEqual([
        kind,
        ['inventory: no submission read on a graph WebGL context'],
      ]);
    }
    // One instance short on the twin alone (a batch cut one early): still named, with both counts.
    const short = await inventoryCase(
      arm((scene) => every(scene) - (scene.network.lines.length === 52 ? 12 : 0)).h,
      'wide26',
    );
    expect(short.faults).toEqual([
      'inventory: the coincident twin of wide26 adds 300 submitted vertices for its 312',
    ]);
  });
});

// Survivors of g4h's Stryker run that consultant-16 ruled specified against MAIN's reading (review GI-5,
// `.agent/contracts/mnt5-stryker.md` `## g4h`): each case's expectation comes from K3's text or an independent
// computation in the case, never from the grader's own output.
describe('g4d K3 survivors ruled specified (review GI-5)', () => {
  const at = (x: number, y: number) => ({ x, y });
  const plain = (width: number, height: number, fill: number) => ({
    width,
    height,
    rgba: new Uint8Array(width * height * 4).fill(fill),
  });
  const ink = { fg: [255, 255, 255], bg: [0, 0, 0] };
  const piecesOf = (p: ReturnType<typeof curveOf>) => {
    if (p.kind !== 'curve') throw new Error('expected a curve');
    return p.pieces;
  };
  const arcLength = (p: ReturnType<typeof curveOf>) =>
    piecesOf(p).reduce((s, q) => s + Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y), 0);
  /** The centreline point at arc length s, walked over the curve's own chords. */
  const pointAtArc = (p: ReturnType<typeof curveOf>, s: number) => {
    let walked = 0;
    for (const q of piecesOf(p)) {
      const length = Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y);
      if (walked + length >= s) {
        const t = (s - walked) / length;
        return at(q.a.x + (q.b.x - q.a.x) * t, q.a.y + (q.b.y - q.a.y) * t);
      }
      walked += length;
    }
    throw new Error('past the curve');
  };
  /** A quadratic's control point `bend` px off its chord's midpoint, on the chord's left. */
  const bent = (a: { x: number; y: number }, b: { x: number; y: number }, bend: number) => {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    return at(
      (a.x + b.x) / 2 - ((b.y - a.y) / length) * bend,
      (a.y + b.y) / 2 + ((b.x - a.x) / length) * bend,
    );
  };

  it('F51 a measured curve slab reads the same once the image grows around it: a pixel off the image never stands in for one on it (H78, H79)', () => {
    // A slab is measured only when its tube lies inside the image, so every pixel it reads is in both images.
    for (const [a, b, bend] of [
      [at(4, -5), at(18, 34), 50],
      [at(27, 20), at(12, 12), -60],
      [at(-3, 7), at(6, 42), -60],
    ] as const) {
      const line = curveOf(a, bent(a, b, bend), b, 0.75);
      const reading = { ...ink, from: 0, to: Math.floor(arcLength(line) / 8) * 8, slab: 8 };
      const small = curveSlabs(plain(20, 40, 255), at(0, 0), line, [], reading);
      const large = curveSlabs(plain(180, 200, 255), at(-80, -80), line, [], reading);
      const measured = small.flatMap((s, i) => (s.measured ? [i] : []));
      expect(measured.length).toBeGreaterThan(0);
      for (const i of measured) {
        expect([i, small[i]?.width]).toEqual([i, expect.closeTo(large[i]?.width ?? NaN, 9)]);
        expect([i, small[i]?.centre]).toEqual([i, expect.closeTo(large[i]?.centre ?? NaN, 9)]);
      }
    }
  });

  it('F52 a slab is clipped exactly when the tube around its own stretch leaves the image, its start read on the curve (H83)', () => {
    // x grows along this curve, so the stretch's leftmost point is its start; reach = h + 3.
    const line = curveOf(at(20, 60), at(50, 0), at(80, 60), 0.75);
    const start = pointAtArc(line, 5);
    const reading = { ...ink, from: 5, to: 13, slab: 8 };
    const clippedAt = (margin: number) =>
      curveSlabs(plain(100, 80, 0), at(start.x - 3.75 - margin, 0), line, [], reading)[0]?.clipped;
    expect([clippedAt(0.02), clippedAt(-0.02)]).toEqual([false, true]);
  });

  it('F53 a slab is irregular when any of its nine samples, both ends included, reads a radius of curvature under h + 3 (H87)', () => {
    // g4d.md: the Bézier parameter taken as the arc fraction, at nine samples a slab.
    const [a, c, b, h] = [at(25, 100), at(40, 20), at(55, 100), 2.25];
    const line = curveOf(a, c, b, h);
    const total = arcLength(line);
    const radius = (t: number) => {
      const dx = 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x);
      const dy = 2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y);
      const ddx = 2 * (a.x - 2 * c.x + b.x);
      const ddy = 2 * (a.y - 2 * c.y + b.y);
      return Math.hypot(dx, dy) ** 3 / Math.abs(dx * ddy - dy * ddx);
    };
    const nine = (from: number) => Array.from({ length: 9 }, (_, i) => radius((from + i) / total));
    const read = (from: number) =>
      curveSlabs(plain(80, 120, 0), at(0, 0), line, [], { ...ink, from, to: from + 8, slab: 8 })[0]
        ?.irregular;
    // Only the last sample of [30.2, 38.2] falls under the reach; every sample of [22.2, 30.2] stays above it.
    expect(nine(30.2).map((r) => r < h + 3)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      true,
    ]);
    expect(nine(22.2).some((r) => r < h + 3)).toBe(false);
    expect([read(30.2), read(22.2)]).toEqual([true, false]);
  });

  it('F54 a curve whose chord ends where it started reads its centreline inside, where two of its points coincide (H61)', () => {
    // R6: the line runs to R_target + 1 from the target, so a target 6 px off with radius 5 ends on its source.
    const { stroke } = expectLine({
      a: at(20, 20),
      b: at(26, 20),
      radius: 5,
      bend: 1.5,
      dpr: 1,
      lineWidth: 1.5,
    });
    const still = piecesOf(stroke).filter((q) => q.a.x === q.b.x && q.a.y === q.b.y);
    expect(still.length).toBeGreaterThan(0);
    for (const q of still) expect(sdf(stroke, q.a.x, q.a.y)).toBeCloseTo(-0.75, 9);
  });

  it('F66 a piece of no length stands for its own point alone: reflected across either axis, that point reads its distance outside the curve (H61, consultant-16 r2 C2)', () => {
    const { stroke } = expectLine({
      a: at(20, 20),
      b: at(26, 20),
      radius: 5,
      bend: 1.5,
      dpr: 1,
      lineWidth: 1.5,
    });
    const pieces = piecesOf(stroke);
    const still = pieces.filter((q) => q.a.x === q.b.x && q.a.y === q.b.y);
    expect(still.length).toBeGreaterThan(0);
    // Each piece lies within h of the box of its two points, so no point is nearer the union than its gap to
    // the box of every point less the widest h.
    const xs = pieces.flatMap((q) => [q.a.x, q.b.x]);
    const ys = pieces.flatMap((q) => [q.a.y, q.b.y]);
    const h = Math.max(...pieces.map((q) => q.h));
    const floor = (x: number, y: number) =>
      Math.max(Math.min(...xs) - x, x - Math.max(...xs), Math.min(...ys) - y, y - Math.max(...ys)) -
      h;
    for (const q of still)
      for (const [x, y] of [
        [-q.a.x, q.a.y],
        [q.a.x, -q.a.y],
      ] as const) {
        expect(floor(x, y)).toBeGreaterThan(30);
        expect(sdf(stroke, x, y)).toBeGreaterThan(floor(x, y) - 1e-9);
      }
  });

  it('F55 the bounds of a primitive hold its whole visible contour: both edges of an axis-aligned stroke either way round, the dilated apex of a curve past its ends (H32)', () => {
    const h = 2.25;
    const holds = (box: ReturnType<typeof bounds>, q: { x: number; y: number }) =>
      q.x >= box.left && q.x <= box.right && q.y >= box.top && q.y <= box.bottom;
    for (const [a, b] of [
      [at(10, 10), at(40, 10)],
      [at(40, 10), at(10, 10)],
      [at(10, 10), at(10, 40)],
      [at(10, 40), at(10, 10)],
    ] as const) {
      const box = bounds({ kind: 'stroke', a, b, h });
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const [nx, ny] = [-(b.y - a.y) / length, (b.x - a.x) / length];
      const corners = [a, b].flatMap((q) => [
        at(q.x + nx * h, q.y + ny * h),
        at(q.x - nx * h, q.y - ny * h),
      ]);
      expect(corners.filter((q) => !holds(box, q))).toEqual([]);
    }
    const [a, c, b] = [at(10, 10), at(50, 90), at(90, 10)];
    const box = bounds(curveOf(a, c, b, h));
    expect(Object.values(box).every(Number.isFinite)).toBe(true);
    const outside = Array.from({ length: 65 }, (_, k) => k / 64).flatMap((t) => {
      const q = at(
        (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
        (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
      );
      const [dx, dy] = [
        2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x),
        2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y),
      ];
      const speed = Math.hypot(dx, dy);
      return [
        at(q.x - (dy / speed) * h, q.y + (dx / speed) * h),
        at(q.x + (dy / speed) * h, q.y - (dx / speed) * h),
      ].filter((e) => !holds(box, e));
    });
    expect(outside).toEqual([]);
    // A polygon's bounds are its vertices' own; a disk's, its centre ± its radius.
    const triangle = [at(10, 10), at(40, 15), at(20, 35)];
    expect(bounds({ kind: 'polygon', p: triangle })).toEqual({
      left: 10,
      right: 40,
      top: 10,
      bottom: 35,
    });
    expect(bounds({ kind: 'disk', c: at(50, 50), r: 5 })).toEqual({
      left: 45,
      right: 55,
      top: 45,
      bottom: 55,
    });
  });
});

// k3u P1: the union band only moves a pixel from band to solid — never loosens a solid or a background reading the
// pre-k3u rule (each primitive's own contour: |d| ≤ 1 → band) gave, so no working predicate loosens.
describe('g4d K3 band on the union (k3u P1)', () => {
  const ownContour = (
    width: number,
    height: number,
    offset: { x: number; y: number },
    groups: Parameters<typeof solidsOf>[3],
  ) => {
    const region = {
      left: offset.x,
      top: offset.y,
      right: offset.x + width,
      bottom: offset.y + height,
    };
    const layers = groups
      .map((g, k) => ({ grid: gridOf(g.prims, 1, region), index: k + 1 }))
      .reverse();
    const out = new Int16Array(width * height);
    for (let py = 0; py < height; py++)
      for (let px = 0; px < width; px++) {
        let want = 0;
        for (const layer of layers) {
          const d = layer.grid.sdf(px + offset.x + 0.5, py + offset.y + 0.5);
          if (Math.abs(d) <= 1) {
            want = -1;
            break;
          }
          if (d < 0) {
            want = layer.index;
            break;
          }
        }
        out[py * width + px] = want;
      }
    return out;
  };
  const coord = fc.double({ min: -4, max: 28, noNaN: true });
  const point = fc.record({ x: coord, y: coord });
  const half = fc.constantFrom(0.75, 1.5, 2.25);
  const primitive = fc.oneof(
    fc
      .record({ a: point, b: point, h: half })
      .filter(({ a, b }) => Math.hypot(b.x - a.x, b.y - a.y) > 0.5)
      .map(({ a, b, h }) => ({ kind: 'stroke' as const, a, b, h })),
    fc
      .record({ c: point, r: fc.double({ min: 0.5, max: 6, noNaN: true }) })
      .map(({ c, r }) => ({ kind: 'disk' as const, c, r })),
    fc
      .record({ a: point, c: point, b: point, h: half })
      .filter(({ a, b }) => Math.hypot(b.x - a.x, b.y - a.y) > 0.5)
      .map(({ a, c, b, h }) => curveOf(a, c, b, h)),
  );
  const group = fc
    .array(primitive, { minLength: 1, maxLength: 4 })
    .map((prims) => ({ colour: [0, 0, 0], prims }));

  it('F56 the band looks for an outside sample within 1 px plus the gold lattice covering radius', () => {
    expect(BAND_REACH).toBe(1 + Math.SQRT2 / 16);
  });

  it('F57 a seam whose union contour lies 1 px off reads band in eight directions, and solid at 1.1 px', () => {
    // Two touching strokes, h = 3: the centre sits on their seam (each own distance 0), D px from the union edge.
    const c = { x: 12.5, y: 12.5 };
    for (let k = 0; k < 8; k++) {
      const [ux, uy] = [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)];
      const read = (D: number) => {
        const p0 = { x: c.x + -uy * (D - 3), y: c.y + ux * (D - 3) };
        const prims = [-1, 1].map((s) => ({
          kind: 'stroke' as const,
          a: p0,
          b: { x: p0.x + s * 10 * ux, y: p0.y + s * 10 * uy },
          h: 3,
        }));
        return solidsOf(24, 24, { x: 0, y: 0 }, [{ colour: [0, 0, 0], prims }])[12 * 24 + 12];
      };
      expect([k, read(1), read(1.1)]).toEqual([k, -1, 1]);
    }
  });

  it('F58 a centre outside the union reads band, even in a hole narrower than the gold lattice', () => {
    // Four rectangles leave a 0.1 px square hole around the pixel centre (12.5, 12.5).
    const [c, g, f] = [12.5, 0.05, 5];
    const box = (l: number, t: number, r: number, b: number) => ({
      kind: 'polygon' as const,
      p: [
        { x: l, y: t },
        { x: r, y: t },
        { x: r, y: b },
        { x: l, y: b },
      ],
    });
    const prims = [
      box(c - f, c - f, c - g, c + f),
      box(c + g, c - f, c + f, c + f),
      box(c - g, c - f, c + g, c - g),
      box(c - g, c + g, c + g, c + f),
    ];
    expect(solidsOf(24, 24, { x: 0, y: 0 }, [{ colour: [0, 0, 0], prims }])[12 * 24 + 12]).toBe(-1);
  });

  it('B1 every pixel reads as the own-contour rule read it, or solid where that rule read band', () => {
    holds(
      fc.property(
        fc.array(group, { minLength: 1, maxLength: 2 }),
        fc.record({
          x: fc.double({ min: -1, max: 1, noNaN: true }),
          y: fc.double({ min: -1, max: 1, noNaN: true }),
        }),
        (groups, offset) => {
          const before = ownContour(24, 24, offset, groups);
          const after = solidsOf(24, 24, offset, groups);
          for (let p = 0; p < before.length; p++)
            if (before[p] !== after[p] && !(before[p] === -1 && (after[p] ?? 0) > 0)) return false;
          return true;
        },
      ),
    );
  });
});

// k3u GI-10: the band's rule is a visible contour within 1 px of R6's own shapes, which the gold lattice reads only
// to 1/8 px and through the curves' chords — glref's 2-code misses where fan lines converge. A missed solid is
// therefore waived exactly where a point outside R6's union lies within 1 px, kept where none does, and filed
// `unresolved` where the gold cannot decide. Each expectation is the geometry's own.
describe('g4d K3 band waives a miss only on a gap of R6 within 1 px (k3u GI-10)', () => {
  const fg = [120, 131, 143];
  const bg = [238, 241, 244];
  const rect = (l: number, t: number, r: number, b: number) => ({
    kind: 'polygon' as const,
    p: [
      { x: l, y: t },
      { x: r, y: t },
      { x: r, y: b },
      { x: l, y: b },
    ],
  });
  /** Two 20-px rectangles split by a gap `w` wide whose near edge lies `delta` px off (0.5, 0.5), turned by `theta` about it. */
  const split = (delta: number, w: number, theta = 0) => {
    const [c, s] = [Math.cos(theta), Math.sin(theta)];
    const at = (u: number, v: number) => ({ x: 0.5 + u * c - v * s, y: 0.5 + u * s + v * c });
    const box = (v0: number, v1: number) => ({
      kind: 'polygon' as const,
      p: [at(-10, v0), at(10, v0), at(10, v1), at(-10, v1)],
    });
    return [box(delta - 5, delta), box(delta + w, delta + w + 5)];
  };
  /** The one pixel (0, 0) of the group's union, read in `rgb`. */
  const read = (prims: Parameters<typeof solidsOf>[3][number]['prims'], rgb = bg) =>
    bandCheck(
      { width: 1, height: 1, rgba: Uint8Array.from([...rgb, 255]) },
      { x: 0, y: 0 },
      [{ name: 'edge', colour: fg, prims }],
      bg,
    );
  const verdict = (b: ReturnType<typeof read>) =>
    b.gaps > 0 ? 'waived' : b.unresolved > 0 ? 'unresolved' : b.over > 0 ? 'fault' : 'clean';

  it('F59 a missed solid with a 0.05 px gap between the lattice rows is waived 0.475 px off, a fault 1.005 px off', () => {
    // Gold rows sit 0.4375 and 0.5625, then 0.9375 and 1.0625 px off the centre: neither gap holds one.
    expect([verdict(read(split(0.475, 0.05))), verdict(read(split(1.005, 0.05)))]).toEqual([
      'waived',
      'fault',
    ]);
  });

  it('F60 a missed solid is a fault exactly when no gap at least 0.004 px wide opens within 1 px', () => {
    holds(
      fc.property(
        fc.double({ min: 0, max: 1.3, noNaN: true }).filter((d) => Math.abs(d - 1) > 1e-3),
        fc.double({ min: 0.004, max: 0.12, noNaN: true }),
        fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }),
        (delta, w, theta) => (read(split(delta, w, theta)).over === 0) === delta <= 1,
      ),
    );
  });

  it('F61 the search reaches 1 px, never BAND_REACH: a gap 0.95–0.99 px off waives the miss, one 1.01–1.05 px off leaves the fault', () => {
    expect([verdict(read(split(0.95, 0.04))), verdict(read(split(1.01, 0.04)))]).toEqual([
      'waived',
      'fault',
    ]);
    // A slit whose edge lies exactly 1 px off opens beyond the closed disc: the miss stands.
    expect(verdict(read(split(1, 0.025)))).toBe('fault');
  });

  // scientist-9 (.scratch/agents/scientist-9/seams.mjs): an R6-nominal half-slot curve at DPR 3 — 400 px chord, its
  // middle 15 px off, h = 2.25 — beside a straight stroke as wide, 39 chord pieces.
  const nominal = (mid: number, sign: number) =>
    curveOf(
      { x: -199.5, y: mid - sign * 15 },
      { x: 0.5, y: mid + sign * 15 },
      { x: 200.5, y: mid - sign * 15 },
      2.25,
    );
  const straight = (top: number) => ({
    kind: 'stroke' as const,
    a: { x: -200, y: top - 2.25 },
    b: { x: 201, y: top - 2.25 },
    h: 2.25,
  });

  it("F62 where R6's curve and a straight stroke overlap across the disc, a 2-code miss stands though the chords open a gap", () => {
    // True curve bottom ≤ 0.250375 over the disc, the straight's top 0.253; the chords put the bottom at 0.2599.
    const prims = [nominal(2.5, -1), straight(0.253)];
    expect([verdict(read(prims, fg)), verdict(read(prims, [122, 131, 143]))]).toEqual([
      'clean',
      'fault',
    ]);
  });

  it('F63 a 0.005 px slit of R6 that the chords cover waives the miss', () => {
    // True curve bottom 0.259 at the centre, the straight's top 0.254; the chords put the bottom at 0.2491.
    expect(verdict(read([nominal(2.509, 1), straight(0.254)]))).toBe('waived');
  });

  it('F65 fan ranking counts a missed solid only where the band keeps it: a gap of R6 within 1 px drops it', () => {
    const prims = split(0.475, 0.05);
    const groups = [{ name: 'edge', colour: fg, prims }];
    const image = { width: 1, height: 1, rgba: Uint8Array.from([...bg, 255]) };
    const solid = solidsOf(1, 1, { x: 0, y: 0 }, groups);
    expect([
      solid[0],
      solidMisses(image, [bg, fg], solid),
      solidMisses(image, [bg, fg], solid, undefined, { offset: { x: 0, y: 0 }, groups }),
    ]).toEqual([1, 1, 0]);
  });

  it('F64 a miss on the seam of two rectangles that only touch reads unresolved, never waived: no depth bound certifies a seam', () => {
    const b = read([rect(-5, -5, 0.5, 5), rect(0.5, -5, 5, 5)]);
    expect([verdict(b), b.gaps, Object.keys(b.by)]).toEqual(['unresolved', 0, ['unresolved']]);
  });
});

// k3u part 3b: GI-10's readers against oracles of their own — R6's stroke read from its definition by dense
// sampling, depth bounds probed around their point, gap searches over geometry built with its answer, and the
// band's bookkeeping against a pixel count of its own.
describe('k3u 3b the band and its gap search against independent oracles', () => {
  type Quad = { a: Point; c: Point; b: Point; h: number };
  type Prims = Parameters<typeof gridOf>[0];
  const fg = [120, 131, 143];
  const fill = [40, 160, 90];
  const bg = [238, 241, 244];
  const rect = (l: number, t: number, r: number, b: number) => ({
    kind: 'polygon' as const,
    p: [
      { x: l, y: t },
      { x: r, y: t },
      { x: r, y: b },
      { x: l, y: b },
    ],
  });
  const on = (q: Quad, t: number): Point => ({
    x: (1 - t) ** 2 * q.a.x + 2 * t * (1 - t) * q.c.x + t * t * q.b.x,
    y: (1 - t) ** 2 * q.a.y + 2 * t * (1 - t) * q.c.y + t * t * q.b.y,
  });
  /** B′(t) / |B′(t)|, B′ linear in t, so read past both ends alike. */
  const tangent = (q: Quad, t: number): Point => {
    const x = (1 - t) * (q.c.x - q.a.x) + t * (q.b.x - q.c.x);
    const y = (1 - t) * (q.c.y - q.a.y) + t * (q.b.y - q.c.y);
    const n = Math.hypot(x, y);
    return { x: x / n, y: y / n };
  };
  /** B(t) moved `s` along the normal and `u` along the tangent. */
  const off = (q: Quad, t: number, s: number, u = 0): Point => {
    const p = on(q, t);
    const d = tangent(q, t);
    return { x: p.x - s * d.y + u * d.x, y: p.y + s * d.x + u * d.y };
  };
  /**
   * R6's stroke from its definition — the closed normal segments ±h along B(t), t ∈ [0, 1] — read by
   * sampling (x, y)'s offset along the tangent 2048 times and bisecting each sign change. Null where two
   * roots could hide between samples (a dip of the offset short of zero within the sampling's own steps) or
   * where (x, y) lies within 1e-7 px of deciding.
   */
  const inStroke = (q: Quad, x: number, y: number): boolean | null => {
    const N = 2048;
    const margin = 1e-7;
    // Unnormalized: B′ never vanishes, so the sign is the offset's and the dip guard scales with it.
    const f = (t: number) => {
      const p = on(q, t);
      return (
        (x - p.x) * ((1 - t) * (q.c.x - q.a.x) + t * (q.b.x - q.c.x)) +
        (y - p.y) * ((1 - t) * (q.c.y - q.a.y) + t * (q.b.y - q.c.y))
      );
    };
    const v = Array.from({ length: N + 1 }, (_, i) => f(i / N));
    const at = (i: number) => v[i] ?? NaN;
    if (Math.abs(at(0)) < margin || Math.abs(at(N)) < margin) return null;
    let near = Infinity;
    for (let i = 0; i < N; i++) {
      const u = at(i);
      const w = at(i + 1);
      if (Math.sign(u) !== Math.sign(w)) {
        let lo = i / N;
        let hi = (i + 1) / N;
        for (let k = 0; k < 60; k++) {
          const mid = (lo + hi) / 2;
          if (Math.sign(f(mid)) === Math.sign(u)) lo = mid;
          else hi = mid;
        }
        const p = on(q, (lo + hi) / 2);
        near = Math.min(near, Math.hypot(x - p.x, y - p.y));
      } else if (
        i > 0 &&
        Math.sign(at(i - 1)) === Math.sign(u) &&
        Math.abs(u) <= Math.min(Math.abs(at(i - 1)), Math.abs(w)) &&
        Math.abs(u) < 2 * Math.max(Math.abs(u - at(i - 1)), Math.abs(w - u)) + margin
      )
        return null;
    }
    return Math.abs(near - q.h) < margin ? null : near < q.h;
  };
  const num = (lo: number, hi: number) =>
    fc.integer({ min: Math.round(lo * 1000), max: Math.round(hi * 1000) }).map((i) => i / 1000);
  const point = (r: number) => fc.record({ x: num(-r, r), y: num(-r, r) });
  const whole = (r: number) =>
    fc.record({ x: fc.integer({ min: -r, max: r }), y: fc.integer({ min: -r, max: r }) });
  /** B′ never near zero: no cusp. */
  const regular = (q: Quad) =>
    Array.from({ length: 101 }, (_, i) => i / 100).every(
      (t) =>
        Math.hypot(
          (1 - t) * (q.c.x - q.a.x) + t * (q.b.x - q.c.x),
          (1 - t) * (q.c.y - q.a.y) + t * (q.b.y - q.c.y),
        ) > 0.5,
    );
  /** Any regular quadratic, bends tighter than its half width included, or a straight one: its control point at the chord's midpoint exactly. */
  const anyQuad: fc.Arbitrary<Quad> = fc
    .oneof(
      fc.record({ a: point(30), c: point(30), b: point(30), h: num(0.3, 4) }),
      fc
        .record({ a: whole(30), b: whole(30), h: num(0.3, 4) })
        .map(({ a, b, h }) => ({ a, c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, b, h })),
    )
    .filter(regular);
  /** A mild bend, R6's kind: a 20–80 px chord, the control point within a quarter span of its midpoint. */
  const mildQuad: fc.Arbitrary<Quad> = fc
    .record({
      x: num(-20, 20),
      y: num(-20, 20),
      span: num(20, 80),
      turn: num(0, 2 * Math.PI),
      sag: num(-0.25, 0.25),
      lean: num(-0.2, 0.2),
      h: num(0.3, 3),
    })
    .map(({ x, y, span, turn, sag, lean, h }) => {
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const at = (u: number, v: number) => ({ x: x + u * c - v * s, y: y + u * s + v * c });
      return { a: at(0, 0), c: at(span * (0.5 + lean), span * sag), b: at(span, 0), h };
    });
  const gap = (prims: Prims, x: number, y: number) =>
    gapWithin(gridOf(prims, 1, { left: x - 3, top: y - 3, right: x + 3, bottom: y + 3 }), x, y);

  it('3b Q1 quadraticHolds reads every regular quadratic as R6 defines its stroke: near the line, past its ends and across its bend', () => {
    const seen = { in: 0, out: 0 };
    holds(
      fc.property(
        anyQuad,
        num(-0.15, 1.15),
        num(-2, 2),
        num(-1, 1),
        num(0, 1),
        num(0, 1),
        fc.boolean(),
        (q, t, s, u, fx, fy, far) => {
          // Near: B(t) moved up to 2h across the line and h along it. Far: anywhere in its box grown by h + 2.
          const xs = [q.a.x, q.c.x, q.b.x];
          const ys = [q.a.y, q.c.y, q.b.y];
          const grow = q.h + 2;
          const p = far
            ? {
                x: Math.min(...xs) - grow + fx * (Math.max(...xs) - Math.min(...xs) + 2 * grow),
                y: Math.min(...ys) - grow + fy * (Math.max(...ys) - Math.min(...ys) + 2 * grow),
              }
            : off(q, t, s * q.h, u * q.h);
          const want = inStroke(q, p.x, p.y);
          fc.pre(want !== null);
          seen[want ? 'in' : 'out'] += 1;
          return quadraticHolds(q, p.x, p.y) === (want ? 'in' : 'out');
        },
      ),
    );
    expect(Math.min(seen.in, seen.out)).toBeGreaterThan(25);
  });

  it('3b Q1b on hairpins tighter than h, up to three normals through a point, quadraticHolds still reads R6', () => {
    const hairpin: fc.Arbitrary<Quad> = fc
      .record({
        x: num(-20, 20),
        y: num(-20, 20),
        L: num(0.3, 4),
        k: num(1, 20),
        lean: num(-1, 1),
        turn: num(0, 2 * Math.PI),
        h: num(0.3, 4),
      })
      .map(({ x, y, L, k, lean, turn, h }) => {
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        const at = (u: number, v: number) => ({ x: x + u * c - v * s, y: y + u * s + v * c });
        return { a: at(-L, k), c: at(lean * L, -k), b: at(L, k), h };
      })
      .filter(regular);
    const seen = { in: 0, out: 0 };
    holds(
      fc.property(
        hairpin,
        num(-0.15, 1.15),
        num(-2, 2),
        num(-1, 1),
        num(0, 1),
        num(0, 1),
        fc.boolean(),
        (q, t, s, u, fx, fy, far) => {
          const xs = [q.a.x, q.c.x, q.b.x];
          const ys = [q.a.y, q.c.y, q.b.y];
          const grow = q.h + 1;
          const p = far
            ? {
                x: Math.min(...xs) - grow + fx * (Math.max(...xs) - Math.min(...xs) + 2 * grow),
                y: Math.min(...ys) - grow + fy * (Math.max(...ys) - Math.min(...ys) + 2 * grow),
              }
            : off(q, t, s * q.h, u * q.h);
          const want = inStroke(q, p.x, p.y);
          fc.pre(want !== null);
          seen[want ? 'in' : 'out'] += 1;
          return quadraticHolds(q, p.x, p.y) === (want ? 'in' : 'out');
        },
      ),
    );
    expect(Math.min(seen.in, seen.out)).toBeGreaterThan(25);
  });

  it("3b Q2 a point on an end's normal is inside within h, outside past it or behind the end: the closed segment at t = 0", () => {
    // B′(0) runs along x, so the point's offset along it is exactly 0 on the end's normal.
    const q = { a: { x: 0, y: 0 }, c: { x: 10, y: 0 }, b: { x: 20, y: 7 }, h: 2 };
    expect([
      quadraticHolds(q, 0, 1.5),
      quadraticHolds(q, 0, -1.5),
      quadraticHolds(q, 0, 2.5),
      quadraticHolds(q, -0.001, 1.5),
    ]).toEqual(['in', 'in', 'out', 'out']);
    // Exactly h off — on the end's normal, and on a straight line's midpoint normal — is within EDGE of deciding.
    const flat = { a: { x: 0, y: 0 }, c: { x: 10, y: 0 }, b: { x: 20, y: 0 }, h: 2 };
    expect([quadraticHolds(q, 0, 2), quadraticHolds(flat, 10, 2)]).toEqual(['edge', 'edge']);
  });

  it("3b Q2c a point only the curve's extension past its end reaches along a normal lies outside", () => {
    // A critical point of the offset past t = 1 bounds no root of R6's own: the extension's normal at t = ~1.025
    // passes 3.46 px from the point, inside h, while no normal over [0, 1] passes through it (probe750).
    const q = {
      a: { x: 0.29, y: 1.29 },
      c: { x: -0.45, y: -0.74 },
      b: { x: 0.93, y: -0.94 },
      h: 3.88,
    };
    expect([quadraticHolds(q, 1.37, 2.49), inStroke(q, 1.37, 2.49)]).toEqual(['out', false]);
  });

  it('3b Q2b at the centre of curvature of a bend tighter than h, where two normals merge, the point never reads outside', () => {
    // y = αx² as a quadratic over x ∈ [−L, L]; the point sits ρ(x0) < h along x0's normal, R6 inside.
    const reads = [
      [1, 0.45, 0.3, 3],
      [2, 0.3, 0.2, 2],
      [1, 0.45, -0.3, 3],
    ].map(([alpha = 0, L = 0, x0 = 0, h = 0]) => {
      const k = alpha * L * L;
      const q = { a: { x: -L, y: k }, c: { x: 0, y: -k }, b: { x: L, y: k }, h };
      const m = 2 * alpha * x0;
      const n = Math.hypot(1, m);
      const rho = (1 + m * m) ** 1.5 / (2 * alpha);
      return quadraticHolds(q, x0 - (m / n) * rho, alpha * x0 * x0 + rho / n);
    });
    expect(reads.filter((r) => r === 'out')).toEqual([]);
  });

  it('3b Q2d at the centre of curvature of a bend gentler than h, farther than h from every point of the curve, the point reads outside (consultant-16 r2 T5)', () => {
    // Q2b's construction with ρ(x0) = ~3.16 > h: x(t) = 2t − 1 stays in [−1, 1], and the point sits 1.7 px past it.
    const q = { a: { x: -1, y: 5 }, c: { x: 0, y: -5 }, b: { x: 1, y: 5 }, h: 0.75 };
    const p = { x: -2.7000000000000006, y: 1.4500000000000002 };
    expect(
      Array.from({ length: 2049 }, (_, i) => Math.abs(on(q, i / 2048).x)).every((x) => x <= 1),
    ).toBe(true);
    // Two normals meet at the point, so the sampling oracle declines (null); the bound decides it.
    expect(Math.abs(p.x) - 1).toBeGreaterThan(q.h);
    expect(quadraticHolds(q, p.x, p.y)).toBe('out');
  });

  it('3b Q10 a capture that shows nothing of a solid stroke keeps every solid pixel as a miss under the rescue: no gap of R6 lies within 1 px of one (consultant-16 r2 T2)', () => {
    const groups = [
      {
        colour: [255, 255, 255],
        prims: [{ kind: 'stroke' as const, a: { x: 0, y: 5 }, b: { x: 10, y: 5 }, h: 3 }],
      },
    ];
    const image = { width: 10, height: 10, rgba: new Uint8Array(400) };
    const solid = solidsOf(10, 10, { x: 0, y: 0 }, groups);
    const solids = solid.filter((v) => v > 0).length;
    expect(solids).toBeGreaterThan(0);
    expect(
      solidMisses(
        image,
        [
          [0, 0, 0],
          [255, 255, 255],
        ],
        solid,
        undefined,
        { offset: { x: 0, y: 0 }, groups },
      ),
    ).toBe(solids);
  });

  it('3b Q3 quadraticDepth bounds depth soundly on any regular quadratic: every point within it lies inside', () => {
    let deep = 0;
    holds(
      fc.property(anyQuad, num(0, 1), num(-1, 1), num(-0.5, 0.5), (q, t, s, u) => {
        const p = off(q, t, s * q.h, u * q.h);
        const depth = quadraticDepth(q, p.x, p.y);
        fc.pre(depth > 1e-3);
        deep += 1;
        const ring = Array.from({ length: 8 }, (_, k) => ({
          x: p.x + 0.98 * depth * Math.cos((k * Math.PI) / 4),
          y: p.y + 0.98 * depth * Math.sin((k * Math.PI) / 4),
        }));
        return [p, ...ring].every((r) => inStroke(q, r.x, r.y) !== false);
      }),
    );
    expect(deep).toBeGreaterThan(100);
  });

  it("3b Q4 on a mild bend, R6's kind, the bound is tight: a point 3 % past it lies outside", () => {
    // Directions by bit-reversed index, so the outside arc turns up within a few reads.
    const ring = Array.from({ length: 256 }, (_, k) => {
      let r = 0;
      for (let b = 0; b < 8; b++) r |= ((k >> b) & 1) << (7 - b);
      return (2 * Math.PI * r) / 256;
    });
    holds(
      fc.property(mildQuad, num(0, 1), num(-1, 1), num(-0.5, 0.5), (q, t, s, u) => {
        const p = off(q, t, s * q.h, u * q.h);
        const depth = quadraticDepth(q, p.x, p.y);
        fc.pre(depth > 1e-3);
        const r = 1.03 * depth + 1e-6;
        return ring.some(
          (a) => inStroke(q, p.x + r * Math.cos(a), p.y + r * Math.sin(a)) === false,
        );
      }),
    );
  });

  it('3b Q5 gapWithin finds a slit between straight shapes exactly when its near edge lies within 1 px, in any direction, at any position', () => {
    const seen = { gap: 0, none: 0 };
    holds(
      fc.property(
        num(0, 64),
        num(0, 64),
        num(0, 2 * Math.PI),
        fc.oneof(num(0, 0.99), num(1.01, 1.45)),
        num(0.01, 0.1),
        fc.boolean(),
        fc.boolean(),
        (x, y, turn, delta, w, nearStroke, farStroke) => {
          const [c, s] = [Math.cos(turn), Math.sin(turn)];
          const at = (u: number, v: number) => ({ x: x + u * c - v * s, y: y + u * s + v * c });
          // One shape across v ∈ [v0, v1], 8 px long: a polygon, or a stroke along its centreline.
          const across = (v0: number, v1: number, stroke: boolean): Prims[number] =>
            stroke
              ? {
                  kind: 'stroke',
                  a: at(-4, (v0 + v1) / 2),
                  b: at(4, (v0 + v1) / 2),
                  h: (v1 - v0) / 2,
                }
              : { kind: 'polygon', p: [at(-4, v0), at(4, v0), at(4, v1), at(-4, v1)] };
          const want = delta < 1 ? 'gap' : 'none';
          seen[want] += 1;
          const prims = [
            across(delta - 4, delta, nearStroke),
            across(delta + w, delta + w + 4, farStroke),
          ];
          return gap(prims, x, y) === want;
        },
      ),
    );
    expect(Math.min(seen.gap, seen.none)).toBeGreaterThan(40);
  });

  it("3b Q5b across overlapping shapes, whose own depths understate the union's, the search finds the slit exactly when it lies within 1 px", () => {
    const seen = { gap: 0, none: 0 };
    holds(
      fc.property(
        num(0, 64),
        num(0, 64),
        num(0, 2 * Math.PI),
        fc.oneof(num(0.3, 0.99), num(1.01, 1.4)),
        num(0.01, 0.1),
        num(0.05, 0.6),
        num(0, 1),
        (x, y, turn, delta, w, split, overlap) => {
          const [c, s] = [Math.cos(turn), Math.sin(turn)];
          const at = (u: number, v: number) => ({ x: x + u * c - v * s, y: y + u * s + v * c });
          const across = (v0: number, v1: number) => ({
            kind: 'polygon' as const,
            p: [at(-4, v0), at(4, v0), at(4, v1), at(-4, v1)],
          });
          // The near side = two shapes overlapping between v0 and v1, both short of the slit: the point's own
          // depth (v1) understates the union's (delta), so the search runs and must certify the rest.
          const v0 = split * delta;
          const v1 = v0 + 0.02 + overlap * (delta - v0 - 0.04);
          const want = delta < 1 ? 'gap' : 'none';
          seen[want] += 1;
          const prims = [across(-4, v1), across(v0, delta), across(delta + w, delta + w + 4)];
          return gap(prims, x, y) === want;
        },
      ),
    );
    expect(Math.min(seen.gap, seen.none)).toBeGreaterThan(40);
  });

  it("3b Q6 inside one mild bend, gapWithin finds R6's outside exactly when the stroke's side or an end lies within 1 px", () => {
    const seen = { gap: 0, none: 0 };
    holds(
      fc.property(mildQuad, num(0, 1), num(-1, 1), (q, t, s) => {
        // Built with its answer: the point sits s·h off B(t) along t's normal, so its side lies h(1 − |s|)
        // away; each butt end cuts across its end's tangent.
        const p = off(q, t, s * q.h);
        const [t0, t1] = [tangent(q, 0), tangent(q, 1)];
        const reach = Math.min(
          q.h * (1 - Math.abs(s)),
          (p.x - q.a.x) * t0.x + (p.y - q.a.y) * t0.y,
          (q.b.x - p.x) * t1.x + (q.b.y - p.y) * t1.y,
        );
        fc.pre(reach > 0 && Math.abs(reach - 1) > 0.01);
        const want = reach < 1 ? 'gap' : 'none';
        seen[want] += 1;
        return gap([curveOf(q.a, q.c, q.b, q.h)], p.x, p.y) === want;
      }),
    );
    expect(Math.min(seen.gap, seen.none)).toBeGreaterThan(20);
  });

  it('3b Q7 a seam no depth bound certifies reads floor, past the cell budget or down at the floor cell size; a slit beside it reads gap', () => {
    // 0.99995 px off, 0.02 px of seam inside the disc outruns GAP_BUDGET; 0.999995 px off, 0.006 px of it
    // reaches GAP_FLOOR first.
    const seam = (d: number) => [rect(-5, -5, 5, 0.5 + d), rect(-5, 0.5 + d, 5, 5)];
    const slit = [rect(-5, -5, 5, 1.49995), rect(-5, 1.5, 5, 5)];
    expect([
      gap(seam(0.99995), 0.5, 0.5),
      gap(seam(0.999995), 0.5, 0.5),
      gap(slit, 0.5, 0.5),
    ]).toEqual(['floor', 'floor', 'gap']);
  });

  it('3b Q8 the band counts each miss once by its own solid, and solidMisses with its rescue keeps exactly what the band keeps, at any offset', () => {
    const seen = { gaps: 0, edge: 0, care: 0, background: 0, exact: 0 };
    holds(
      fc.property(
        fc.record({
          W: fc.integer({ min: 3, max: 6 }),
          H: fc.integer({ min: 3, max: 6 }),
          ox: fc.integer({ min: -10, max: 60 }),
          oy: fc.integer({ min: -10, max: 60 }),
        }),
        fc.record({
          fx: num(0.2, 0.8),
          fy: num(0.2, 0.8),
          turn: num(0, 2 * Math.PI),
          w: num(0.01, 0.1),
          long: num(1, 5),
          second: fc.boolean(),
          gx: num(0, 1),
          gy: num(0, 1),
        }),
        fc.array(fc.integer({ min: 0, max: 4 }), { minLength: 36, maxLength: 36 }),
        fc.array(fc.integer({ min: 0, max: 4 }), { minLength: 36, maxLength: 36 }),
        ({ W, H, ox, oy }, { fx, fy, turn, w, long, second, gx, gy }, paint, skip) => {
          // The edge group: two shapes split by a slit thinner than the gold lattice sees, across the image.
          const [c, s] = [Math.cos(turn), Math.sin(turn)];
          const [cx, cy] = [ox + fx * W, oy + fy * H];
          const at = (u: number, v: number) => ({ x: cx + u * c - v * s, y: cy + u * s + v * c });
          const across = (v0: number, v1: number) => ({
            kind: 'polygon' as const,
            p: [at(-long, v0), at(long, v0), at(long, v1), at(-long, v1)],
          });
          const [gl, gt] = [ox + gx * (W - 3), oy + gy * (H - 3)];
          const groups = [
            { name: 'edge', colour: fg, prims: [across(-6, 0), across(w, w + 6)] },
            ...(second
              ? [{ name: 'care', colour: fill, prims: [rect(gl, gt, gl + 3.4, gt + 3.4)] }]
              : []),
          ];
          const offset = { x: ox, y: oy };
          const solid = solidsOf(W, H, offset, groups);
          const colours = [bg, ...groups.map((g) => g.colour)];
          const names = ['background', 'edge', 'care'] as const;
          const exempt = Uint8Array.from({ length: W * H }, (_, k) => (skip[k] === 0 ? 1 : 0));
          const rgba = new Uint8Array(4 * W * H);
          const count = { background: 0, edge: 0, care: 0, graded: 0 };
          for (let k = 0; k < W * H; k++) {
            const want = solid[k] ?? -1;
            const [r = 0, g = 0, b = 0] = colours[Math.max(want, 0)] ?? bg;
            // Exact, 1 code off (within the band's tolerance), 2 codes off, another solid's colour, black.
            const shown = [
              [r, g, b],
              [r + (r > 127 ? -1 : 1), g, b],
              [r, g + (g > 127 ? -2 : 2), b],
              colours[(Math.max(want, 0) + 1) % colours.length] ?? bg,
              [0, 0, 0],
            ][paint[k] ?? 0] ?? [r, g, b];
            rgba.set([...shown, 255], 4 * k);
            if (want < 0 || exempt[k] === 1) continue;
            count.graded += 1;
            const error = Math.max(...[r, g, b].map((v, i) => Math.abs((shown[i] ?? 0) - v)));
            const name = names[want];
            if (error > BOUNDS.band && name !== undefined) count[name] += 1;
          }
          const image = { width: W, height: H, rgba };
          const band = bandCheck(image, offset, groups, bg, exempt);
          const n = (label: string) => band.by[label]?.n ?? 0;
          seen.gaps += band.gaps;
          seen.edge += n('edge');
          seen.care += n('care');
          seen.background += n('background');
          seen.exact += band.solid;
          return (
            n('background') === count.background &&
            n('care') === count.care &&
            n('edge') + n('unresolved') + band.gaps === count.edge &&
            band.unresolved === n('unresolved') &&
            band.over === count.background + count.care + n('edge') + n('unresolved') &&
            band.solid + band.gaps === count.graded &&
            solidMisses(image, colours, solid, exempt, { offset, groups }) === band.over
          );
        },
      ),
    );
    expect(Object.values(seen).every((v) => v > 0)).toBe(true);
  });

  it('3b Q9 resolvedKeys leaves out exactly the misses filed unresolved', () => {
    // Pixel 0 sits on two rectangles' touching seam, pixel 2 two px inside the right one.
    const image = {
      width: 3,
      height: 1,
      rgba: Uint8Array.from([...bg, 255, ...fg, 255, ...bg, 255]),
    };
    const band = bandCheck(
      image,
      { x: 0, y: 0 },
      [{ name: 'edge', colour: fg, prims: [rect(-5, -5, 0.5, 5), rect(0.5, -5, 8, 5)] }],
      bg,
    );
    expect([[...band.keys].sort(([a], [b]) => a - b), resolvedKeys(band)]).toEqual([
      [
        [0, 'unresolved'],
        [2, 'edge'],
      ],
      [2],
    ]);
  });
});

describe('k3u 3b the C0 verdict and control reads keep unresolved misses apart', () => {
  const clean = { name: 'fit', phase: 0, faults: [], off: new Set<number>() };
  const planted = (faults: string[]) => ({
    name: 'fit',
    phase: 0,
    faults,
    marks: new Map(faults.map((f) => [f, [7]])),
  });
  const open = 'band unresolved: 1 solid pixels off by up to 2 codes';

  it('3b K1 a capped case is capped alone, whatever its faults: never also undecided', () => {
    const capped = { faults: [open], rest: 'capped' as const };
    expect(c0Verdict([capped], 0)).toEqual({
      verdict: 'inconclusive',
      failed: [],
      capped: [capped],
      undecided: [],
    });
  });

  it('3b K2 unresolved misses make a control vacuous only as a legal positive, and only when they are all it adds', () => {
    expect([
      gradeControl({ expect: '^band ', cases: [planted([open])] }, [clean]).vacuous,
      gradeControl({ expect: null, cases: [planted([open, 'band edge: 3 solid pixels'])] }, [clean])
        .vacuous,
    ]).toEqual([[], []]);
  });

  it('3b K3 among faulted fans the fewest resolved faults rank first, then the fewest faults, in either order; the first faultless one wins', () => {
    const three = { faults: [open, open, 'band edge: 1 solid pixels off'] };
    const two = { faults: ['band edge: 1 solid pixels off', open] };
    const none = { faults: [] };
    const again = { faults: [] };
    expect([bestGold([three, two]), bestGold([two, three])]).toEqual([two, two]);
    expect(bestGold([three, none, again])).toBe(none);
  });

  it('3b K4 the verdict line names every undecided case, comma-separated', () => {
    expect(
      c0Summary([{}, {}, {}], {
        failed: [],
        capped: [],
        undecided: [{ name: 'fit' }, { name: 'zoom2' }],
      }),
    ).toBe(
      `1/3 cases within K3's bounds; band unresolved: fit, zoom2; unmeasured: ${K3_UNMEASURED.join('; ')}`,
    );
  });
});

describe('k3u part 4 fans ranked by misses that refute before misses left undecided (consultant-16 r2 F1)', () => {
  const fg = [120, 131, 143];
  const bg = [238, 241, 244];
  const rect = (l: number, t: number, r: number, b: number) => ({
    kind: 'polygon' as const,
    p: [
      { x: l, y: t },
      { x: r, y: t },
      { x: r, y: b },
      { x: l, y: b },
    ],
  });

  it('F1.1 a fan only undecided misses leave open outranks one a kept miss refutes; a fan with no miss ranks first, the metric first of all', () => {
    // g4d-appraisal Q2: ambiguous coverage is inconclusive, never a fail, so the option it leaves open is read.
    const A = { name: 'A', metric: 0, kept: 1, unresolved: 0 };
    const B = { name: 'B', metric: 0, kept: 0, unresolved: 2 };
    const clean = { name: 'clean', metric: 0, kept: 0, unresolved: 0 };
    const subject = { name: 'subject', metric: 1, kept: 0, unresolved: 0 };
    const names = (xs: (typeof A)[]) => [...xs].sort(fanRank).map((x) => x.name);
    expect([names([A, B]), names([B, A]), names([A, subject, B, clean])]).toEqual([
      ['B', 'A'],
      ['B', 'A'],
      ['clean', 'B', 'A', 'subject'],
    ]);
  });

  it('F1.2 missSplit files a miss on a seam no depth bound certifies as unresolved, one inside a shape as kept, one by a slit of R6 as neither', () => {
    // Q9's seam: pixel 0 sits on two rectangles' touching edge, pixel 2 two px inside the right one; both miss.
    const seam = [{ name: 'edge', colour: fg, prims: [rect(-5, -5, 0.5, 5), rect(0.5, -5, 8, 5)] }];
    const image = {
      width: 3,
      height: 1,
      rgba: Uint8Array.from([...bg, 255, ...fg, 255, ...bg, 255]),
    };
    const solid = solidsOf(3, 1, { x: 0, y: 0 }, seam);
    const rescue = { offset: { x: 0, y: 0 }, groups: seam };
    // Q7's slit, 0.00005 px wide at y = 1.5: the pixel centred 1 px above it misses, waived.
    const slit = [
      { name: 'edge', colour: fg, prims: [rect(-5, -5, 5, 1.49995), rect(-5, 1.5, 5, 5)] },
    ];
    const one = { width: 1, height: 1, rgba: Uint8Array.from([...bg, 255]) };
    const slitSolid = solidsOf(1, 1, { x: 0, y: 0 }, slit);
    expect([
      [...solid],
      missSplit(image, [bg, fg], solid, undefined, rescue),
      solidMisses(image, [bg, fg], solid, undefined, rescue),
      missSplit(image, [bg, fg], solid),
      [...slitSolid],
      missSplit(one, [bg, fg], slitSolid, undefined, { offset: { x: 0, y: 0 }, groups: slit }),
      missSplit(one, [bg, fg], slitSolid),
    ]).toEqual([
      [1, 1, 1],
      { kept: 1, unresolved: 1 },
      2,
      { kept: 2, unresolved: 0 },
      [1],
      { kept: 0, unresolved: 0 },
      { kept: 1, unresolved: 0 },
    ]);
  });

  it('F1.3 the scene grader reads a pair under the first fan fanRank orders, over each option split by missSplit', () => {
    const source = readFileSync(
      fileURLToPath(new URL('../tools/layout-budget/k3-scene.mjs', import.meta.url)),
      'utf8',
    );
    expect(source).toMatch(/\.\.\.missSplit\(\s*local,\s*solidColours,/u);
    expect(source).toMatch(
      /\.sort\(fanRank\);\n\s+choose\(key, p, ranked\[0\]\?\.fan \?\? NONE\);/u,
    );
  });
});

describe('k3u part 5 legal positives vouch only beside a settled ideal and under a witness (scientist-9 r3)', () => {
  // The requalification on 449f427: Canvas 2D's clean opposite2@0 on the 320 light cell missed the union band at
  // its own pixels; its mirror missed the same counts at the mirrored pixels, read as added by `beyondClean`.
  const edge4 = 'band edge: 4 solid pixels off by up to 22 codes, first at {"x":202,"y":317}';
  const tipP = "tip p: 2 solid pixels off in its head's reach";
  const open = 'band unresolved: 4 solid pixels off by up to 2 codes';
  const clean = { name: 'opposite2', phase: 0, faults: [] as string[], off: new Set<number>() };
  const offIdeal = { ...clean, faults: [edge4, tipP], off: new Set([7, 8]) };
  const positive = (faults: string[], pixels: number[]) => ({
    name: 'opposite2',
    phase: 0,
    faults,
    marks: new Map(faults.map((f) => [f, pixels])),
  });

  it('P5.1 a legal positive beside a clean case that reads any fault, decided or unresolved, or never rests, vouches for nothing; beside a settled ideal one it is read as before', () => {
    const moved = gradeControl({ expect: null, cases: [positive([edge4, tipP], [9, 10])] }, [
      offIdeal,
    ]);
    const shared = gradeControl({ expect: null, cases: [positive([edge4, tipP], [7, 8])] }, [
      offIdeal,
    ]);
    const unresolved = { ...clean, faults: [open], off: new Set([7, 8]) };
    const sharedOpen = gradeControl({ expect: null, cases: [positive([open], [7, 8])] }, [
      unresolved,
    ]);
    const restless = gradeControl({ expect: null, cases: [positive([], [])] }, [
      { ...clean, rest: 'capped' },
    ]);
    const unrested = gradeControl(
      { expect: null, cases: [{ ...positive([], []), rest: 'capped' }] },
      [clean],
    );
    expect([
      moved.vacuous,
      shared.vacuous,
      sharedOpen.vacuous,
      restless.vacuous,
      unrested.vacuous,
    ]).toEqual([
      ['opposite2@0 has a clean case off the ideal'],
      ['opposite2@0 has a clean case off the ideal'],
      ['opposite2@0 has a clean case off the ideal'],
      ['opposite2@0 has a clean case off the ideal'],
      ['opposite2@0 never rests'],
    ]);
    // Beside a settled ideal clean case: passes adding nothing, missed adding a decided fault.
    const sound = gradeControl({ expect: null, cases: [positive([], [])] }, [clean]);
    const added = gradeControl({ expect: null, cases: [positive([edge4], [9])] }, [clean]);
    expect([sound.missed.length, sound.vacuous, added.missed.length, added.vacuous]).toEqual([
      0,
      [],
      1,
      [],
    ]);
    // A planted fault beside the same off-ideal clean case is graded as before: its own pixels refuse it.
    const planted = gradeControl({ expect: '^tip [pq]: ', cases: [positive([tipP], [9])] }, [
      offIdeal,
    ]);
    expect([planted.missed.length, planted.vacuous]).toEqual([0, []]);
  });

  it('P5.2 a control naming a witness reads a case whose capture never shows the plant as vacuous, the witness reading the case and its own clean case', () => {
    const read = (landed: () => boolean) =>
      gradeControl({ expect: null, cases: [positive([], [])], landed }, [clean]).vacuous;
    expect([read(() => true), read(() => false)]).toEqual([
      [],
      ['opposite2@0: the plant never landed'],
    ]);
    const seen: object[] = [];
    gradeControl(
      {
        expect: null,
        cases: [positive([], [])],
        landed: (c, k) => {
          seen.push(c, k);
          return true;
        },
      },
      [clean, { ...clean, phase: 0.5 }],
    );
    expect(seen).toEqual([positive([], []), clean]);
  });

  it('k3st M1 a control its manifest reads vacuous, or one graded beside a clean case whose instrument read unstable, vouches for nothing; a planted fault there is still refused', () => {
    const planted = { expect: '^tip [pq]: ', cases: [positive([tipP], [9])] };
    expect([
      gradeControl({ ...planted, manifest: ['straight-imp: the plant moves no pixel'] }, [clean])
        .vacuous,
      gradeControl(planted, [{ ...clean, instrument: ['A/A: 3 px differ'] }]).vacuous,
      gradeControl(planted, [{ ...clean, instrument: [] }]).vacuous,
      gradeControl({ ...planted, manifest: [] }, [clean]).vacuous,
    ]).toEqual([
      ['manifest: straight-imp: the plant moves no pixel'],
      ['opposite2@0 has a clean case whose instrument read unstable'],
      [],
      [],
    ]);
    expect(
      gradeControl(planted, [{ ...clean, instrument: ['A/A: 3 px differ'] }]).missed.length,
    ).toBe(0);
  });

  it('P5.3 mirroredFan: the capture reads under its clean fan mirrored across the chord, forward and reverse offsets negated as sets; a clean fan that is its own mirror witnesses nothing', () => {
    const fan = (forward: number[], reverse: number[]) => ({ fan: { forward, reverse } });
    const clean31 = fan([-1.5, -0.5, 0.5], [1.5]);
    expect([
      mirroredFan(fan([1.5, 0.5, -0.5], [-1.5]), clean31),
      mirroredFan(fan([-0.5, 0.5, 1.5], [-1.5]), clean31),
      mirroredFan(clean31, clean31),
      mirroredFan(fan([-1.5, -0.5, 0.5], [-1.5]), clean31),
      mirroredFan(fan([-0.5, 0.5, 1.5], [1.5]), clean31),
      mirroredFan({ fan: null }, clean31),
      mirroredFan(fan([-0.5, 0.5, 1.5], [-1.5]), { fan: null }),
      mirroredFan({}, clean31),
      mirroredFan(fan([-1, 0, 1], []), fan([-1, 0, 1], [])),
      mirroredFan(fan([0.5], [0.5]), fan([-0.5], [-0.5])),
      mirroredFan(fan([0.5], [-0.5]), fan([-0.5], [0.5])),
    ]).toEqual([true, true, false, false, false, false, false, false, false, true, true]);
  });

  it('P5.4 the mirrored-fan positive is registered before grading: Canvas 2D on the DPR 1 canvas alone, the GL positive on every canvas, both under the witness', () => {
    expect(K3_FAN_CONTROLS.reflect).toEqual({
      expect: null,
      fans: ['opposite2', 'mixed31'],
      viewports: ['1152'],
      landed: mirroredFan,
    });
    expect(K3_GL_FAN_CONTROLS).toEqual({
      reflect: { expect: null, fans: ['opposite2', 'mixed31'], landed: mirroredFan },
    });
    // Every other fan control is a planted fault on Canvas 2D, on every canvas.
    expect(
      Object.entries(K3_FAN_CONTROLS)
        .filter(([fault]) => fault !== 'reflect')
        .filter(([, spec]) => spec.expect === null || 'viewports' in spec || 'landed' in spec),
    ).toEqual([]);
  });

  it('P5.7 a roster names every case a control must grade: a case missing or added is named, never counted n of n', () => {
    const roster = ['opposite2@0', 'opposite2@0.5', 'mixed31@0', 'mixed31@0.5'];
    const cleans = roster.map((k) => {
      const [name = '', phase = '0'] = k.split('@');
      return { ...clean, name, phase: Number(phase) };
    });
    const graded = (keys: string[]) =>
      gradeControl(
        {
          expect: null,
          roster,
          cases: keys.map((k) => {
            const [name = '', phase = '0'] = k.split('@');
            return { ...positive([], []), name, phase: Number(phase) };
          }),
        },
        cleans,
      ).vacuous;
    expect([graded(roster), graded(['mixed31@0.5']), graded([...roster, 'opposite2@0'])]).toEqual([
      [],
      ['roster: expected mixed31@0, mixed31@0.5, opposite2@0, opposite2@0.5; graded mixed31@0.5'],
      [
        'roster: expected mixed31@0, mixed31@0.5, opposite2@0, opposite2@0.5; graded mixed31@0, mixed31@0.5, opposite2@0, opposite2@0, opposite2@0.5',
      ],
    ]);
  });

  it('P5.8 a refusal is corroborated by a matching fault under a key its clean case lacks or by more pixels under one it has; one that only moves the clean misses is reported', () => {
    const tip = /^tip [pq]: /u;
    const heads = "heads: 16 solid pixels off within a head's reach";
    const base = { faults: [edge4, tipP, heads] };
    expect([
      corroborated({ faults: ['tip q: centroid off 3.434 px'] }, base, tip),
      corroborated({ faults: ["tip p: 3 solid pixels off in its head's reach"] }, base, tip),
      corroborated({ faults: [tipP] }, base, tip),
      corroborated({ faults: ["tip p: 1 solid pixels off in its head's reach"] }, base, tip),
      corroborated({ faults: ['band edge: 9 solid pixels off'] }, base, tip),
      corroborated({ faults: ["tip q: 2 solid pixels off in its head's reach"] }, base, tip),
      corroborated({ faults: ['band unresolved: 9 solid pixels off'] }, { faults: [] }, /^band /u),
      corroborated(
        { faults: ["heads: 25 solid pixels off within a head's reach"] },
        base,
        /^heads: /u,
      ),
    ]).toEqual([true, true, false, false, false, true, false, true]);
    // Reported through gradeControl beside the verdict: refused, yet named.
    const moved = gradeControl({ expect: '^tip [pq]: ', cases: [positive([tipP], [9])] }, [
      { ...clean, faults: [tipP], off: new Set([7]) },
    ]);
    expect([moved.missed.length, moved.vacuous, moved.uncorroborated]).toEqual([
      0,
      [],
      ['opposite2@0'],
    ]);
  });
});

describe('k3u P11 a cut run is partial', () => {
  const whole = { scenesOnly: false, theme: undefined, views: undefined, viewports: [] };
  it('P11 a viewport cut is a development run; the three viewports named or none named are whole', () => {
    expect(fidelityPartial(whole)).toBe(false);
    expect(fidelityPartial({ ...whole, viewports: ['375'] })).toBe(true);
    expect(fidelityPartial({ ...whole, viewports: ['320', '375'] })).toBe(true);
    expect(fidelityPartial({ ...whole, viewports: ['1152', '320', '375'] })).toBe(false);
    expect(fidelityPartial({ ...whole, theme: 'light' })).toBe(true);
    expect(fidelityPartial({ ...whole, views: ['fit'] })).toBe(true);
    expect(fidelityPartial({ ...whole, scenesOnly: true })).toBe(true);
    expect(fidelityPartial({ ...whole, controlsOnly: true })).toBe(true);
  });
});

describe('k3u P10 the colour gold reads src/app.css', () => {
  // An independent reading of the stylesheet: each theme's own rule block, its six-digit hex split by hand.
  const css = readFileSync(new URL('../src/app.css', import.meta.url), 'utf8');
  const hexIn = (selector: string, name: string) => {
    const from = css.indexOf(`${selector} {`);
    const block = css.slice(from, css.indexOf('}', from));
    const at = block.indexOf(`${name}: #`);
    if (from < 0 || at < 0) throw new Error(`no ${name} under ${selector}`);
    const hex = block.slice(at + name.length + 3, at + name.length + 9);
    return [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  };
  it('P10 each theme reads its own block, and a token the theme lacks is refused by name', () => {
    const blocks = { light: ':root', dark: ":root[data-theme='dark']" } as const;
    for (const theme of ['light', 'dark'] as const)
      for (const name of ['--graph-edge', '--surface-sunken', '--concept-care', '--concept-other'])
        expect([theme, name, themeGold(theme)(name)]).toEqual([
          theme,
          name,
          hexIn(blocks[theme], name),
        ]);
    expect(() => themeGold('dark')('--no-such-token')).toThrow(
      "gold: src/app.css's dark theme defines no --no-such-token",
    );
  });
});

describe('k3u P12 overlapping dots admit either fill, never a third colour or the background', () => {
  const RED = [200, 0, 0];
  const BLUE = [0, 0, 200];
  const GREEN = [0, 160, 0];
  const canvas = { width: 64, height: 64 };
  const dpr = 2;
  /** Two classed concepts `a` (red) and `b` (blue) `gap` layout units apart, the corners holding the fit. */
  const sceneOf = (gap: number): SceneArg => {
    const s = syntheticScene(
      [
        { id: 'far1', x: -600, y: -600 },
        { id: 'far2', x: 600, y: 600 },
        { id: 'a', x: 0, y: 0 },
        { id: 'b', x: gap, y: 0 },
      ],
      [],
    ) as unknown as SceneArg;
    return {
      ...s,
      network: {
        ...s.network,
        classes: [
          { id: 'red', filled: true },
          { id: 'blue', filled: true },
        ] as SceneArg['network']['classes'],
        concepts: s.network.concepts.map((c) => ({
          ...c,
          class: c.id === 'a' ? 'red' : c.id === 'b' ? 'blue' : null,
        })),
      },
    };
  };
  const gold = (name: string) =>
    name === '--concept-red' ? RED : name === '--concept-blue' ? BLUE : GOLD(name);
  /** The fit view, each dot painted at its exact coverage in `order`; `lens` paints a and b's shared area last. */
  const graded = (
    gap: number,
    order: ('a' | 'b')[],
    lens: number[] | null = null,
    inked = false,
  ) => {
    const scene = sceneOf(gap);
    const { camera, nodes } = viewModel(scene, { kind: 'full' }, canvas);
    const { positions, radius } = expectScene({ nodes, lines: [], camera, dpr });
    const disk = (id: string) => {
      const p = positions.get(id) ?? { x: NaN, y: NaN };
      const r = radius(id) * dpr;
      return (x: number, y: number) => Math.hypot(x - p.x * dpr, y - p.y * dpr) <= r;
    };
    const colourOf = { a: RED, b: BLUE };
    const image = paint(canvas.width * dpr, canvas.height * dpr, [
      { colour: DOT, cover: fine((x, y) => disk('far1')(x, y) || disk('far2')(x, y)) },
      ...order.map((id) => ({ colour: colourOf[id], cover: fine(disk(id)) })),
      ...(lens === null
        ? []
        : [{ colour: lens, cover: fine((x, y) => disk('a')(x, y) && disk('b')(x, y)) }]),
    ]);
    const png = encodePng(image.width, image.height, 4, image.rgba, [0]);
    return sceneCase(
      {
        page: {
          evaluate: (fn: unknown) => {
            const source = String(fn);
            if (source.includes('__budgetPremises')) return Promise.resolve([]);
            if (source.includes('hostBox')) return Promise.resolve({ x: 0, y: 0, ...canvas });
            if (source.includes('view()')) return Promise.resolve({ kind: 'full' });
            if (source.includes('camera()')) return Promise.resolve(camera);
            return Promise.resolve(0);
          },
          waitForFunction: () => Promise.resolve(),
          screenshot: () => Promise.resolve(png),
        } as never,
        dpr,
        gold,
        refuse: (message) => {
          throw new Error(message);
        },
        drawn: () => Promise.resolve(),
        save: () => undefined,
      },
      scene,
      { key: 'fit', show: 'full' },
      {} as Parameters<typeof sceneCase>[3],
      {
        // Label ink over every pixel: the band and the overlap rule leave the whole image to the labels.
        sheet: inked
          ? {
              width: image.width,
              height: image.height,
              rgba: new Uint8Array(image.width * image.height * 4).fill(255),
            }
          : null,
        pinned: new Map(),
      },
    );
  };
  const refused: unknown = expect.stringMatching(
    /^band dot overlaps: \d+ solid pixels off by up to \d+ codes/u,
  );

  it(
    'P12 coincident dots pass in either order and are refused painted a third colour or left out',
    { timeout: 60_000 },
    async () => {
      const redTop = await graded(0, ['b', 'a']);
      const blueTop = await graded(0, ['a', 'b']);
      const third = await graded(0, ['b', 'a'], GREEN);
      // Both dots left out: the lens reads the background, a colour no draw order gives it.
      const none = await graded(0, []);
      expect([redTop.faults, blueTop.faults, third.faults, none.faults]).toEqual([
        [],
        [],
        [refused],
        [refused],
      ]);
      expect(redTop.overlaps).toBeGreaterThan(20);
    },
  );

  it(
    'P12 dots overlapping in part pass in either order, a contour inside the other dot left open; the shared area painted a third colour is refused there alone',
    { timeout: 60_000 },
    async () => {
      // 60 layout units at the fit zoom: dots of 10 CSS px about 3 device px apart.
      const ab = await graded(60, ['a', 'b']);
      const ba = await graded(60, ['b', 'a']);
      const third = await graded(60, ['a', 'b'], GREEN);
      expect([ab.faults, ba.faults, third.faults]).toEqual([[], [], [refused]]);
      expect([ab.overlaps, ba.overlaps].every((n) => n > 0)).toBe(true);
    },
  );

  it(
    "P12 an overlap miss marks its pixels, which join the case's off pixels; label ink over an overlap leaves it ungraded",
    { timeout: 60_000 },
    async () => {
      const third = await graded(0, ['b', 'a'], GREEN);
      const [fault = ''] = third.faults;
      const marked = third.marks.get(fault) ?? [];
      expect(marked.length).toBeGreaterThan(0);
      expect(marked.every((k) => third.off.has(k))).toBe(true);
      expect((await graded(0, ['b', 'a'], GREEN, true)).faults).toEqual([]);
    },
  );

  it('P12 overlapCheck grades as a brute-force reading of its contract does, wherever the dots fall across its cells', () => {
    const W = 130;
    const fills = [
      [200, 0, 0],
      [0, 0, 200],
      [0, 160, 0],
    ];
    const oracle = (
      image: { width: number; rgba: Uint8Array },
      pixels: number[],
      dots: { c: { x: number; y: number }; r: number; colour: number[] }[],
    ) => {
      let graded = 0;
      let worst = 0;
      let first: { x: number; y: number } | null = null;
      const keys: number[] = [];
      for (const key of pixels) {
        const px = key % image.width;
        const py = Math.floor(key / image.width);
        const at = (d: (typeof dots)[number]) => Math.hypot(px + 0.5 - d.c.x, py + 0.5 - d.c.y);
        const reaching = dots.filter((d) => at(d) <= d.r + BAND_REACH);
        if (reaching.length === 0 || reaching.some((d) => at(d) >= d.r - BAND_REACH)) continue;
        graded += 1;
        const error = Math.min(
          ...reaching.map((d) =>
            Math.max(
              ...[0, 1, 2].map((c) =>
                Math.abs((image.rgba[4 * key + c] ?? 0) - (d.colour[c] ?? 0)),
              ),
            ),
          ),
        );
        if (error > BOUNDS.band) {
          keys.push(key);
          worst = Math.max(worst, error);
          first ??= { x: px, y: py };
        }
      }
      return { graded, keys, worst, first };
    };
    holds(
      fc.property(
        fc.array(
          fc.record({
            x: fc.double({ min: -16, max: W + 16, noNaN: true }),
            y: fc.double({ min: -16, max: W + 16, noNaN: true }),
            r: fc.double({ min: 0.5, max: 14, noNaN: true }),
            fill: fc.integer({ min: 0, max: 2 }),
            dx: fc.double({ min: -1, max: 1, noNaN: true }),
            dy: fc.double({ min: -1, max: 1, noNaN: true }),
            s: fc.double({ min: 0.5, max: 14, noNaN: true }),
          }),
          { minLength: 1, maxLength: 3 },
        ),
        fc.integer({ min: 0, max: 5 }),
        (raw, shift) => {
          // Every pixel, so a dot the cell lookup loses near a cell's edge is always met.
          const pixels = Array.from({ length: W * W }, (_, k) => k);
          const dots = raw.flatMap((d) => [
            { c: { x: d.x, y: d.y }, r: d.r, colour: fills[d.fill] ?? [0, 0, 0] },
            {
              c: { x: d.x + d.dx * (d.r + d.s), y: d.y + d.dy * (d.r + d.s) },
              r: d.s,
              colour: fills[(d.fill + 1) % 3] ?? [0, 0, 0],
            },
          ]);
          // Each pixel a fill, a fill one code off, or a colour no dot gives.
          const rgba = new Uint8Array(W * W * 4);
          for (let k = 0; k < W * W; k++) {
            const pick = (k * 7 + shift) % 5;
            const base = fills[pick % 3] ?? [0, 0, 0];
            const colour =
              pick === 3
                ? [base[0] ?? 0, (base[1] ?? 0) + 1, base[2] ?? 0]
                : pick === 4
                  ? [90, 90, 90]
                  : base;
            rgba.set([...colour, 255], 4 * k);
          }
          const image = { width: W, height: W, rgba };
          expect(overlapCheck(image, pixels, dots)).toEqual(oracle(image, pixels, dots));
        },
      ),
    );
  });

  it('P12 exemptOf leaves label ink (dilated 1 px) and every overlap of two differently filled dots (+ 1 px) to other checks, and hands the overlaps no ink covers to overlapCheck', () => {
    const W = 130;
    const H = 100;
    type Raw = {
      x: number;
      y: number;
      r: number;
      dx: number;
      dy: number;
      s: number;
      fill: string;
    }[];
    const check = (raw: Raw, ink: number[] | null) => {
      const dots = raw.flatMap((d) => [
        { c: { x: d.x, y: d.y }, r: d.r, fill: d.fill },
        {
          c: { x: d.x + d.dx * (d.r + d.s), y: d.y + d.dy * (d.r + d.s) },
          r: d.s,
          fill: d.fill === '--concept-a' ? '--concept-b' : '--concept-a',
        },
      ]);
      const sheet =
        ink === null
          ? null
          : (() => {
              const rgba = new Uint8Array(W * H * 4);
              for (const k of ink) rgba[4 * k + 3] = 255;
              return { width: W, height: H, rgba };
            })();
      const { mask, overlaps } = exemptOf(sheet, { width: W, height: H }, dots);
      const inked = (px: number, py: number) =>
        ink !== null &&
        ink.some((k) => Math.abs((k % W) - px) <= 1 && Math.abs(Math.floor(k / W) - py) <= 1);
      const lens = (px: number, py: number) =>
        dots.some((a, i) =>
          dots.some(
            (b, j) =>
              j > i &&
              a.fill !== b.fill &&
              Math.hypot(px + 0.5 - a.c.x, py + 0.5 - a.c.y) <= a.r + 1 &&
              Math.hypot(px + 0.5 - b.c.x, py + 0.5 - b.c.y) <= b.r + 1,
          ),
        );
      const want: number[] = [];
      const wantOverlaps: number[] = [];
      for (let k = 0; k < W * H; k++) {
        const px = k % W;
        const py = Math.floor(k / W);
        const l = lens(px, py);
        const i = inked(px, py);
        want.push(l || i ? 1 : 0);
        if (l && !i) wantOverlaps.push(k);
      }
      expect([...mask]).toEqual(want);
      expect(overlaps).toEqual(wantOverlaps);
    };
    // Shrunk counterexamples and their mirrors: a pair whose far edges sit in different cells, and pairs
    // whose overlap lies within 2 px of a cell's edge.
    const pinned: Raw[] = [
      [
        {
          x: 0,
          y: 0,
          r: 7.000000000000067,
          dx: 0,
          dy: 0.9999999999999987,
          s: 11.999999999999979,
          fill: '--concept-a',
        },
      ],
      [{ x: 0, y: 0, r: 7, dx: 1, dy: 0, s: 12, fill: '--concept-a' }],
      [{ x: 25.5, y: 50, r: 6, dx: 1, dy: 0, s: 6, fill: '--concept-a' }],
      [{ x: 50, y: 25.5, r: 6, dx: 0, dy: 1, s: 6, fill: '--concept-a' }],
      // An overlap on the image's last column and row and past them: the clip keeps the edge pixels and
      // never wraps a mark onto the next row.
      [{ x: 129, y: 50, r: 6, dx: 1 / 3, dy: 0, s: 6, fill: '--concept-a' }],
      [{ x: 50, y: 99, r: 6, dx: 0, dy: 1 / 3, s: 6, fill: '--concept-a' }],
    ];
    for (const raw of pinned) check(raw, null);
    holds(
      fc.property(
        // Dots in near pairs (a small one often inside a large one), across the 32 px cells' edges and
        // past the image's: wherever an overlap falls, the cell walk and the clip must keep all of it.
        fc.array(
          fc.record({
            x: fc.double({ min: -14, max: W + 14, noNaN: true }),
            y: fc.double({ min: -14, max: H + 14, noNaN: true }),
            r: fc.double({ min: 1, max: 12, noNaN: true }),
            dx: fc.double({ min: -1, max: 1, noNaN: true }),
            dy: fc.double({ min: -1, max: 1, noNaN: true }),
            s: fc.double({ min: 1, max: 12, noNaN: true }),
            fill: fc.constantFrom('--concept-a', '--concept-b', '--concept-c'),
          }),
          { minLength: 0, maxLength: 4 },
        ),
        fc.option(fc.array(fc.integer({ min: 0, max: W * H - 1 }), { maxLength: 12 })),
        check,
      ),
    );
  });
});

describe('k3u P6 a rest wait reports what it saw', () => {
  const canvas = { width: 64, height: 64 };
  const dpr = 1;
  const scene = syntheticScene(
    [
      { id: 'a', x: 0, y: 0 },
      { id: 'b', x: 300, y: 0 },
    ],
    [],
  ) as unknown as SceneArg;
  const harnessOf = (repaints: boolean, paintsNow?: () => number) => {
    const { camera, nodes } = viewModel(scene, { kind: 'full' }, canvas);
    const { positions, radius } = expectScene({ nodes, lines: [], camera, dpr });
    const image = paint(canvas.width, canvas.height, [
      {
        colour: DOT,
        cover: fine((x, y) =>
          nodes.some((n) => {
            const p = positions.get(n.id) ?? { x: NaN, y: NaN };
            return Math.hypot(x - p.x, y - p.y) <= radius(n.id);
          }),
        ),
      },
    ]);
    const png = encodePng(image.width, image.height, 4, image.rgba, [0]);
    let paints = 0;
    const harness = {
      page: {
        evaluate: (fn: unknown) => {
          const source = String(fn);
          // A page that redraws every frame paints between any two reads.
          if (source.includes('paints()'))
            return Promise.resolve(paintsNow?.() ?? (repaints ? (paints += 1) : 0));
          if (source.includes('backing()')) return Promise.resolve('');
          if (source.includes('labelCalls()')) return Promise.resolve([]);
          if (source.includes('__budgetPremises')) return Promise.resolve([]);
          if (source.includes('hostBox')) return Promise.resolve({ x: 0, y: 0, ...canvas });
          if (source.includes('view()')) return Promise.resolve({ kind: 'full' });
          if (source.includes('camera()')) return Promise.resolve(camera);
          return Promise.resolve(0);
        },
        waitForFunction: () => Promise.resolve(),
        screenshot: () => Promise.resolve(png),
      } as never,
      dpr,
      gold: GOLD,
      refuse: (message: string): never => {
        throw new Error(message);
      },
      drawn: () => Promise.resolve(),
      save: () => undefined,
    };
    return harness;
  };
  const view = { key: 'fit', show: 'full' } as const;
  const graded = (repaints: boolean) =>
    sceneCase(harnessOf(repaints), scene, view, {} as Parameters<typeof sceneCase>[3], {
      sheet: null,
      pinned: new Map(),
    });

  it(
    'P6 a reference sheet read where the page never rests is refused',
    { timeout: 30_000 },
    async () => {
      await expect(sheetOf(harnessOf(true), scene, view)).rejects.toThrow(
        'input: the reference sheet never came to rest',
      );
      await expect(sheetOf(harnessOf(false), scene, view)).resolves.toBeDefined();
    },
  );

  it(
    'P6 a page that stops painting reads rest observed; one that paints every frame reads rest capped, its equal captures no fault',
    { timeout: 30_000 },
    async () => {
      const still = await graded(false);
      const busy = await graded(true);
      expect([still.rest, still.faults, busy.rest, busy.faults]).toEqual([
        'observed',
        [],
        'capped',
        [],
      ]);
    },
  );

  it('P6 a page quiet over its first 300 ms window reads rest observed, though it paints at every read after (consultant-16 r2 K9)', async () => {
    // Fake time: the reads fall at 0, 300, 600 … ms. The count holds at 7 through the first window, then rises.
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });
    try {
      const t0 = Date.now();
      const paintsNow = () => {
        const t = Date.now() - t0;
        return t < 450 ? 7 : 7 + Math.floor(t / 300);
      };
      const graded = sceneCase(
        harnessOf(true, paintsNow),
        scene,
        view,
        {} as Parameters<typeof sceneCase>[3],
        {
          sheet: null,
          pinned: new Map(),
        },
      );
      await vi.advanceTimersByTimeAsync(5000);
      expect((await graded).rest).toBe('observed');
    } finally {
      vi.useRealTimers();
    }
  });

  it('P6 a capped case is unresolved, never a fail: its faults set apart, the cell inconclusive unless a resolved case fails', () => {
    const ok = { faults: [], rest: 'observed' as const };
    const bad = { faults: ['band edge: 3 solid pixels off'], rest: 'observed' as const };
    const cappedBad = { faults: ['band edge: 3 solid pixels off'], rest: 'capped' as const };
    const cappedOk = { faults: [], rest: 'capped' as const };
    const noRest = { faults: [] };
    expect(c0Verdict([ok, noRest], 0).verdict).toBe('pass');
    expect(c0Verdict([ok, cappedBad], 0)).toEqual({
      verdict: 'inconclusive',
      failed: [],
      capped: [cappedBad],
      undecided: [],
    });
    expect(c0Verdict([cappedOk], 0).verdict).toBe('inconclusive');
    expect(c0Verdict([bad, cappedBad], 0)).toEqual({
      verdict: 'fail',
      failed: [bad],
      capped: [cappedBad],
      undecided: [],
    });
    expect(c0Verdict([ok], 1).verdict).toBe('inconclusive');
  });

  it('GI-10 a case whose every fault is a band miss no gap decision settles is unresolved: the cell inconclusive unless a resolved case fails', () => {
    const ok = { faults: [], rest: 'observed' as const };
    const bad = { faults: ['band edge: 3 solid pixels off'], rest: 'observed' as const };
    const open = { faults: ['band unresolved: 1 solid pixels off'], rest: 'observed' as const };
    const mixed = {
      faults: ['band unresolved: 1 solid pixels off', 'heads: 1 solid pixels off'],
      rest: 'observed' as const,
    };
    expect(c0Verdict([ok, open], 0)).toEqual({
      verdict: 'inconclusive',
      failed: [],
      capped: [],
      undecided: [open],
    });
    expect(c0Verdict([bad, open], 0).verdict).toBe('fail');
    expect(c0Verdict([mixed], 0)).toEqual({
      verdict: 'fail',
      failed: [mixed],
      capped: [],
      undecided: [],
    });
    expect(c0Summary([{}, {}, {}], { failed: [], capped: [], undecided: [{ name: 'fit' }] })).toBe(
      `2/3 cases within K3's bounds; band unresolved: fit; unmeasured: ${K3_UNMEASURED.join('; ')}`,
    );
  });

  it('k3u every C0 verdict line names the failing, the unresolved and the five predicates C0 leaves unmeasured (k3st 4b2b: fold-cut)', () => {
    const line = c0Summary([{}, {}, {}, {}], {
      failed: [{ name: 'fit', phase: 0 }],
      capped: [{ name: 'drag-held' }],
      undecided: [],
    });
    expect(line).toBe(
      "2/4 cases within K3's bounds; failing: fit@0; rest: capped (unresolved): drag-held; unmeasured: caps ≤ 0.45 px; the continuous centreline/contour maximum ≤ 0.25 px; one fan assignment per pair across a cell's cameras; R6's band edge where the lattice and the curves' chords misplace it: a contour 1–1.088 px off or a slit only the chords open reads band, an edge they move past 1 px reads solid; a patterned run's ink where the run folds within its own span (`fold-cut`: no whole-scene or roster case reads the clipped fold as a resolved miss)",
    );
    expect(K3_UNMEASURED).toHaveLength(5);
    expect(
      c0Summary([{}, {}, {}, {}, {}], {
        failed: [
          { name: 'fit', phase: 0 },
          { name: 'h', phase: 0.5 },
        ],
        capped: [{ name: 'drag-held' }, { name: 'pinch-out-held' }],
        undecided: [],
      }),
    ).toBe(
      `1/5 cases within K3's bounds; failing: fit@0, h@0.5; rest: capped (unresolved): drag-held, pinch-out-held; unmeasured: ${K3_UNMEASURED.join('; ')}`,
    );
    expect(c0Summary([{}], { failed: [], capped: [], undecided: [] })).toBe(
      `1/1 cases within K3's bounds; unmeasured: ${K3_UNMEASURED.join('; ')}`,
    );
  });
});

describe('k3u P7 a control is never vacuous', () => {
  const clean = { name: 'fit', phase: 0, faults: [], off: new Set<number>() };
  const planted = (faults: string[]) => ({
    name: 'fit',
    phase: 0,
    faults,
    marks: new Map(faults.map((f) => [f, [7]])),
  });
  it('P7 a control with no graded case, or a graded case without its clean case, is named vacuous; one graded over its clean case is not', () => {
    // No graded case at all: nothing to read, for a planted fault and a legal positive alike.
    expect(gradeControl({ expect: '^band ', cases: [] }, [clean]).vacuous).toEqual([
      'no graded case',
    ]);
    expect(gradeControl({ expect: null, cases: [] }, [clean]).vacuous).toEqual(['no graded case']);
    // A legal positive whose clean case is missing adds no fault beyond nothing: named, never a pass.
    const orphan = gradeControl({ expect: null, cases: [{ ...planted([]), name: 'zoom1.25' }] }, [
      clean,
    ]);
    expect([orphan.missed.length, orphan.vacuous]).toEqual([0, ['zoom1.25@0 has no clean case']]);
    const lost = gradeControl(
      { expect: '^band ', cases: [planted(['band edge: 3 solid pixels'])] },
      [{ ...clean, phase: 0.5 }],
    );
    expect([lost.missed.length, lost.vacuous]).toEqual([1, ['fit@0 has no clean case']]);
    // Graded over its clean case: a refused plant and a legal positive that adds nothing read sound.
    const refused = gradeControl(
      { expect: '^band ', cases: [planted(['band edge: 3 solid pixels'])] },
      [clean],
    );
    expect([refused.missed.length, refused.vacuous]).toEqual([0, []]);
    const legal = gradeControl({ expect: null, cases: [planted([])] }, [clean]);
    expect([legal.graded.length, legal.missed.length, legal.vacuous]).toEqual([1, 0, []]);
    // A legal positive that adds a fault beyond its clean case is missed.
    const illegal = gradeControl(
      { expect: null, cases: [planted(['band edge: 3 solid pixels'])] },
      [clean],
    );
    expect([illegal.missed.length, illegal.vacuous]).toEqual([1, []]);
    // Two clean cases of one name and phase leave the pairing arbitrary: named, never read.
    const twice = gradeControl({ expect: null, cases: [planted([])] }, [clean, clean]);
    expect([twice.missed.length, twice.vacuous]).toEqual([0, ['fit@0 has 2 clean cases']]);
    const plantedTwice = gradeControl(
      { expect: '^band ', cases: [planted(['band edge: 3 solid pixels'])] },
      [clean, clean],
    );
    expect([plantedTwice.missed.length, plantedTwice.vacuous]).toEqual([
      1,
      ['fit@0 has 2 clean cases'],
    ]);
  });

  it('GI-10 a band miss no gap decision settles neither refuses a plant nor fails a legal positive', () => {
    const open = 'band unresolved: 1 solid pixels off by up to 2 codes';
    const missed = (expect: string | null, faults: string[]) =>
      gradeControl({ expect, cases: [planted(faults)] }, [clean]).missed.length;
    expect([
      missed('^band ', [open]),
      missed('.', [open]),
      missed(null, [open]),
      missed('^band ', [open, 'band edge: 3 solid pixels']),
    ]).toEqual([1, 1, 0, 0]);
    // Nor does it pass a legal positive: that one vouches for nothing.
    expect(gradeControl({ expect: null, cases: [planted([open])] }, [clean]).vacuous).toEqual([
      'fit@0 adds only unresolved misses',
    ]);
  });

  it('GI-10 a fan reads under an assignment unresolved misses alone refute before one a resolved fault refutes, in either order', () => {
    const ok = { faults: [] };
    const open = { faults: ['band unresolved: 1 solid pixels off'] };
    const refuted = { faults: ['band edge: 1 solid pixels off'] };
    const two = { faults: ['band edge: 1 solid pixels off', 'tip p: mass'] };
    expect([
      bestGold([refuted, open]),
      bestGold([open, refuted]),
      bestGold([two, refuted]),
      bestGold([refuted, ok]),
    ]).toEqual([open, open, refuted, ok]);
  });
});

describe('k3u cap firing: a stroke run on to its target dot', () => {
  const canvas = { width: 200, height: 140 };
  const scene = {
    network: {
      schemaVersion: 1,
      envelope: {},
      classes: [],
      concepts: ['a', 'b'].map((id) => ({ id, label: id, class: null })),
      lines: [
        {
          id: 'l1',
          source: 'a',
          target: 'b',
          reading: 'l1',
          kind: 'recommendation' as const,
          superseded: false,
          guarded: false,
          occurrences: [],
        },
      ],
      loops: [],
    },
    layout: {
      schemaVersion: 1,
      envelope: { digest: '', parts: {}, network: {} },
      nodes: [
        ['a', 0, 0],
        ['b', 300, 40],
      ].map(([id, x, y]) => ({
        id: String(id),
        x: Number(x),
        y: Number(y),
        label: [String(id)],
        W: 20,
        H: 16,
        reveal: 2,
        degree: 1,
        component: 0,
      })),
      blocks: [],
      focus: {},
    },
  } as unknown as SceneArg;
  /** The fit view at `dpr`; `rim` runs the stroke on past its tip to the target dot's rim (the 1 CSS px gap). */
  const graded = (dpr: number, rim: boolean) => {
    const { camera, nodes } = viewModel(scene, { kind: 'full' }, canvas);
    const { pairs, placed, positions, radius } = expectScene({
      nodes,
      lines: scene.network.lines,
      camera,
      dpr,
    });
    const [pair] = [...pairs.values()];
    if (pair === undefined) throw new Error('no pair');
    const [x] = placed(pair, { forward: [0], reverse: [] });
    if (x === undefined || x.line.stroke.kind !== 'stroke') throw new Error('no straight line');
    const s = x.line.stroke;
    const t = positions.get('b') ?? { x: NaN, y: NaN };
    const n = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
    const r = radius('b') * dpr;
    const stroke = rim
      ? {
          ...s,
          b: { x: t.x * dpr - ((s.b.x - s.a.x) / n) * r, y: t.y * dpr - ((s.b.y - s.a.y) / n) * r },
        }
      : s;
    const region = { left: 0, top: 0, right: canvas.width * dpr, bottom: canvas.height * dpr };
    const edge = gridOf([stroke, x.line.head], 0, region);
    const dots = gridOf(
      nodes.map((m) => {
        const p = positions.get(m.id) ?? { x: 0, y: 0 };
        return { kind: 'disk' as const, c: { x: p.x * dpr, y: p.y * dpr }, r: radius(m.id) * dpr };
      }),
      0,
      region,
    );
    const image = paint(region.right, region.bottom, [
      { colour: FG, cover: (px, py) => gridCoverage(edge, px, py) },
      { colour: DOT, cover: (px, py) => gridCoverage(dots, px, py) },
    ]);
    const png = encodePng(image.width, image.height, 4, image.rgba, [0]);
    return sceneCase(
      {
        page: {
          evaluate: (fn: unknown) => {
            const source = String(fn);
            if (source.includes('__budgetPremises')) return Promise.resolve([]);
            if (source.includes('hostBox')) return Promise.resolve({ x: 0, y: 0, ...canvas });
            if (source.includes('view()')) return Promise.resolve({ kind: 'full' });
            if (source.includes('camera()')) return Promise.resolve(camera);
            return Promise.resolve(0);
          },
          waitForFunction: () => Promise.resolve(),
          screenshot: () => Promise.resolve(png),
        } as never,
        dpr,
        gold: GOLD,
        refuse: (message) => {
          throw new Error(message);
        },
        drawn: () => Promise.resolve(),
        save: () => undefined,
      },
      scene,
      { key: 'fit', show: 'full' },
      {} as Parameters<typeof sceneCase>[3],
      { sheet: null, pinned: new Map() },
    );
  };

  it(
    "k3u cap firing: the stroke run on through its 1 CSS px gap to the target's rim is refused at DPR 3 alone (the band's background, named the head's); at DPR 1 and 2 every pixel it adds lies within the band, so caps stay unmeasured",
    { timeout: 120_000 },
    async () => {
      const read = [];
      for (const dpr of [1, 2, 3]) {
        const clean = await graded(dpr, false);
        read.push([dpr, clean.faults, beyondClean(await graded(dpr, true), clean).map(faultKey)]);
      }
      expect(read).toEqual([
        [1, [], []],
        [2, [], []],
        [3, [], ['band background: solid pixels', 'heads: solid pixels']],
      ]);
    },
  );
});

describe('k3u P5 downAt', () => {
  type Sample = Parameters<typeof downAt>[0][number];
  const p = { x: 10, y: 20 };
  const q = { x: 40, y: 20 };
  const down = (id: number, at: { x: number; y: number }): Sample => ({ type: 'down', id, ...at });
  it('P5 the pointers left down match the step one to one by place, within 0.01 CSS px on each axis', () => {
    expect(downAt([down(1, p)], [p])).toBe(true);
    expect(downAt([down(1, { x: p.x + 0.005, y: p.y - 0.005 })], [p])).toBe(true);
    expect(downAt([], [])).toBe(true);
    // The bound itself is inside: 0.01 from 0 is exactly 0.01 on either axis.
    expect(downAt([down(1, { x: 0.01, y: 0 })], [{ x: 0, y: 0 }])).toBe(true);
    expect(downAt([down(1, { x: 0, y: 0.01 })], [{ x: 0, y: 0 }])).toBe(true);
    // A pointer the step never put down, one it left out, one off on either axis alone.
    expect(downAt([down(1, p), down(2, q)], [p])).toBe(false);
    expect(downAt([down(1, p)], [p, q])).toBe(false);
    expect(downAt([down(1, { x: p.x + 0.02, y: p.y })], [p])).toBe(false);
    expect(downAt([down(1, { x: p.x, y: p.y + 0.02 })], [p])).toBe(false);
    // Two points at one place need two pointers there: one pointer answers one point.
    expect(downAt([down(1, p), down(2, q)], [p, p])).toBe(false);
    expect(downAt([down(1, p), down(2, p)], [p, p])).toBe(true);
    // A lifted pointer is no longer down.
    expect(downAt([down(1, p), { type: 'up', id: 1, ...p }], [])).toBe(true);
  });
});

// k3e (`.agent/contracts/k3e.md`, scientist-21 E4): a missed solid where two shafts overlap by less than U2 admits, read
// one 4× sample short, is a seam; every wider overlap, lone shaft, wrong colour and deeper loss stays a fault.
describe('k3e thin seams', () => {
  const fg = [120, 131, 143];
  const bg = [238, 241, 244];
  /** The Mac's read at (330, 301): 3/4 of fg over bg, within a code of (3·fg + bg) / 4. */
  const short = [149, 159, 168];
  type Prims = Parameters<typeof solidsOf>[3][number]['prims'];
  const groupsOf = (prims: Prims) => [{ name: 'edge', colour: fg, prims }];
  const read = (prims: Prims, rgb: readonly number[]) =>
    bandCheck(
      { width: 1, height: 1, rgba: Uint8Array.from([...rgb, 255]) },
      { x: 0, y: 0 },
      groupsOf(prims),
      bg,
    );
  const verdict = (b: ReturnType<typeof read>) =>
    b.over === 0 ? 'pass' : b.unresolved > 0 ? 'unresolved' : 'fault';
  /** Two R6 curves, chord 400 device px, sag B, bowed toward each other so that at x = 0.125 their centrelines sit
   * 1.5 − o/2 above and below y = 0.625: overlap o at the third standard 4× site of pixel (0, 0). */
  const pair = (o: number, B = 10, t = 15 / 32) =>
    [1, -1].map((s) => {
      const y = 0.625 + s * (1.5 - o / 2 + B - B * (1 - 2 * t) ** 2);
      const x0 = 0.125 - 400 * t;
      return curveOf({ x: x0, y }, { x: x0 + 200, y: y - s * 2 * B }, { x: x0 + 400, y }, 1.5);
    });
  const shaft = (y: number, h = 1.5) => ({
    kind: 'stroke' as const,
    a: { x: -200, y },
    b: { x: 201, y },
    h,
  });

  it('K1 the thin pair read one sample short is a seam, waived and counted apart; read solid it passes', () => {
    const thin = read(pair(0.07), short);
    expect([verdict(thin), thin.gaps, (thin as { seams?: number }).seams]).toEqual(['pass', 0, 1]);
    expect(verdict(read(pair(0.07), fg))).toBe('pass');
  });

  it('K2 fan ranking reads the same verdict: missSplit waives the seam under rescue and keeps it without', () => {
    const groups = groupsOf(pair(0.07));
    const image = { width: 1, height: 1, rgba: Uint8Array.from([...short, 255]) };
    const solid = solidsOf(1, 1, { x: 0, y: 0 }, groups);
    expect([
      solid[0],
      missSplit(image, [bg, fg], solid, undefined, { offset: { x: 0, y: 0 }, groups }),
      missSplit(image, [bg, fg], solid),
    ]).toEqual([1, { kept: 0, unresolved: 0 }, { kept: 1, unresolved: 0 }]);
  });

  it('K3 the thin pair stays a fault read +2 on red alone, read 2/4, or read as the background', () => {
    expect(
      [[122, 131, 143], [179, 186, 194], bg].map((rgb) => verdict(read(pair(0.07), rgb))),
    ).toEqual(['fault', 'fault', 'fault']);
  });

  it('K4 a pair overlapping by 0.54 (cores overlap) read one sample short stays a fault', () => {
    expect(verdict(read(pair(0.54), short))).toBe('fault');
  });

  it('K5 two straight shafts whose cores touch exactly stay a fault, never unresolved', () => {
    expect(verdict(read([shaft(0.5 - 1.25), shaft(0.5 + 1.25)], short))).toBe('fault');
  });

  it('K6 a lone shaft keeps its interior: 1.10 deep read one sample short, 1.5 deep read as the background', () => {
    expect([verdict(read([shaft(0.9)], short)), verdict(read([shaft(0.5)], bg))]).toEqual([
      'fault',
      'fault',
    ]);
  });

  it('K7 a missing shaft beside another stays a fault', () => {
    expect(verdict(read([shaft(0.5), shaft(6.5)], bg))).toBe('fault');
  });

  it('K9 a group holding a dot near the pixel takes no seam waiver', () => {
    expect(
      verdict(
        read([...pair(0.07), { kind: 'disk' as const, c: { x: 0.5, y: 1.2 }, r: 0.3 }], short),
      ),
    ).toBe('fault');
  });

  it('K10 a lower paint within 1 px takes the waiver away: the colour beneath is no longer the background', () => {
    const band = bandCheck(
      { width: 1, height: 1, rgba: Uint8Array.from([...short, 255]) },
      { x: 0, y: 0 },
      [
        { name: 'under', colour: [200, 60, 60], prims: [shaft(0.5, 3)] },
        { name: 'edge', colour: fg, prims: pair(0.07) },
      ],
      bg,
    );
    expect([verdict(band), band.seams]).toEqual(['fault', 0]);
  });

  it('K11 the colour guard holds each channel within 1 code of the 3/4 blend, no further', () => {
    const fg2 = [120, 132, 144];
    const bg2 = [240, 240, 240];
    const at = (rgb: readonly number[]) =>
      verdict(
        bandCheck(
          { width: 1, height: 1, rgba: Uint8Array.from([...rgb, 255]) },
          { x: 0, y: 0 },
          [{ name: 'edge', colour: fg2, prims: pair(0.07) }],
          bg2,
        ),
      );
    // (3·fg2 + bg2) / 4 = [150, 159, 168] exactly.
    expect(
      [
        [151, 159, 168],
        [150, 158, 169],
        [152, 159, 168],
        [150, 161, 168],
        [150, 159, 166],
      ].map(at),
    ).toEqual(['pass', 'pass', 'fault', 'fault', 'fault']);
  });

  it('K12 a seam away from the origin is waived where it lies and logged with its centre and RGB', () => {
    const moved = pair(0.07).map((p) =>
      p.kind === 'curve'
        ? curveOf(
            { x: p.a.x + 7, y: p.a.y + 5 },
            { x: p.c.x + 7, y: p.c.y + 5 },
            { x: p.b.x + 7, y: p.b.y + 5 },
            p.h,
          )
        : p,
    );
    const band = bandCheck(
      {
        width: 3,
        height: 2,
        rgba: Uint8Array.from([
          ...fg,
          255,
          ...fg,
          255,
          ...fg,
          255,
          ...fg,
          255,
          ...short,
          255,
          ...fg,
          255,
        ]),
      },
      { x: 6, y: 4 },
      groupsOf(moved),
      bg,
    );
    expect([verdict(band), band.seams, band.seamAt]).toEqual([
      'pass',
      1,
      [{ x: 7.5, y: 5.5, rgb: short }],
    ]);
  });

  it("K13 a seam at a curve's butt end is certified across that end", () => {
    // A (h = 3) ends at x = 0.6; B runs past it vertically, its left edge at x = 0.3, its core from 0.55. Beyond A's
    // end B's core holds every point, so the only bare points lie in (0.35, 0.55): inside A, within CORE of its end
    // plane alone.
    const a = curveOf({ x: -200, y: 0.5 }, { x: -100, y: 1 }, { x: 0.6, y: 0.5 }, 3);
    const b = curveOf({ x: 1.55, y: -200 }, { x: 2.05, y: 0.5 }, { x: 1.55, y: 201 }, 1.5);
    expect([verdict(read([a, b], short)), verdict(read([a, b], fg))]).toEqual(['pass', 'pass']);
  });

  it('K14 a background solid read as ink stays a fault in both readers', () => {
    const groups = groupsOf([shaft(0.5)]);
    const image = { width: 1, height: 1, rgba: Uint8Array.from([...short, 255]) };
    const at = { x: 0, y: 4 };
    const solid = solidsOf(1, 1, at, groups);
    expect([
      solid[0],
      verdict(bandCheck(image, at, groups, bg)),
      missSplit(image, [bg, fg], solid, undefined, { offset: at, groups }),
    ]).toEqual([0, 'fault', { kept: 1, unresolved: 0 }]);
  });

  it('K15 a head covering the bare strip takes the seam away; one beside it leaves the seam', () => {
    const head = (l: number, r: number) => ({
      kind: 'polygon' as const,
      p: [
        { x: l, y: -2 },
        { x: r, y: -2 },
        { x: r, y: 3 },
        { x: l, y: 3 },
      ],
    });
    expect([
      verdict(read([...pair(0.07), head(-1, 2)], short)),
      verdict(read([...pair(0.07), head(-1, 0.05)], short)),
    ]).toEqual(['fault', 'pass']);
  });

  it('K16 a lower paint farther than 1 px leaves the waiver', () => {
    const band = bandCheck(
      { width: 1, height: 1, rgba: Uint8Array.from([...short, 255]) },
      { x: 0, y: 0 },
      [
        { name: 'under', colour: [200, 60, 60], prims: [shaft(50)] },
        { name: 'edge', colour: fg, prims: pair(0.07) },
      ],
      bg,
    );
    expect([verdict(band), band.seams]).toEqual(['pass', 1]);
  });

  it('K17 the butt-end seam rotated 0.6 rad about the pixel centre is still certified across that end', () => {
    const [c, s] = [Math.cos(0.6), Math.sin(0.6)];
    const r = (p: { x: number; y: number }) => ({
      x: 0.5 + (p.x - 0.5) * c - (p.y - 0.5) * s,
      y: 0.5 + (p.x - 0.5) * s + (p.y - 0.5) * c,
    });
    const a = curveOf(r({ x: -200, y: 0.5 }), r({ x: -100, y: 1 }), r({ x: 0.6, y: 0.5 }), 3);
    const b = curveOf(r({ x: 1.55, y: -200 }), r({ x: 2.05, y: 0.5 }), r({ x: 1.55, y: 201 }), 1.5);
    expect(verdict(read([a, b], short))).toBe('pass');
  });

  it('K18 vertical shafts: a bare strip between their cores is a seam, cores that touch stay a fault', () => {
    const upright = (x: number) => ({
      kind: 'stroke' as const,
      a: { x, y: -200 },
      b: { x, y: 201 },
      h: 1.5,
    });
    expect([
      verdict(read([upright(0.5 - 1.4), upright(0.5 + 1.4)], short)),
      verdict(read([upright(0.5 - 1.25), upright(0.5 + 1.25)], short)),
    ]).toEqual(['pass', 'fault']);
  });

  it('K8 two overlapping horizontal shafts read one sample short: waived exactly when a point of the pixel lies outside both cores', () => {
    const core = 0.25;
    holds(
      fc.property(
        fc.double({ min: 1.2, max: 2.5, noNaN: true }),
        fc.double({ min: -1.5, max: 1.5, noNaN: true }),
        fc.double({ min: 0.001, max: 0.999, noNaN: true }),
        (h, mid, f) => {
          // centrelines y1 < y2 overlapping by f of their joint width: the union is one band.
          const sep = 2 * h * (1 - f);
          const y1 = 0.5 + mid - sep / 2;
          const y2 = 0.5 + mid + sep / 2;
          const low = 0.5 - (y1 - h);
          const high = y2 + h - 0.5;
          // the centre must be solid: both union edges farther than the band's lattice reach.
          if (low < 1.1 || high < 1.1) return true;
          const c1 = [y1 - h + core, y1 + h - core];
          const c2 = [y2 - h + core, y2 + h - core];
          const edges = [c1[0], c1[1], c2[0], c2[1]].flatMap((e = 0) => [e, e - 1]);
          if (edges.some((e) => Math.abs(e) < 1e-3)) return true;
          const [l1 = 0, h1 = 0] = c1;
          const [l2 = 0, h2 = 0] = c2;
          const bare =
            Math.min(l1, l2) > 0 || Math.max(h1, h2) < 1 || (h1 < l2 && h1 < 1 && l2 > 0);
          const b = read([shaft(y1, h), shaft(y2, h)], short);
          return (
            verdict(b) === (bare ? 'pass' : 'fault') &&
            (b as { seams?: number }).seams === (bare ? 1 : 0)
          );
        },
      ),
    );
  });
});

describe('k3e GI-13 survivor cases (scientist-21 rulings; k3e S1–S5)', () => {
  const fg = [120, 131, 143];
  const bg = [238, 241, 244];
  const short = [149, 159, 168];
  type Prims = Parameters<typeof solidsOf>[3][number]['prims'];
  type Prim = Prims[number];
  const at = { x: 0, y: 0 };
  const axis = (y: number, h = 1.5): Prim => ({
    kind: 'stroke',
    a: { x: -20, y },
    b: { x: 21, y },
    h,
  });
  const tri = (x: number, y = 0.5): Prim => ({
    kind: 'polygon',
    p: [
      { x, y },
      { x: x + 14, y: y - 6 },
      { x: x + 14, y: y + 6 },
    ],
  });
  /** A head whose base runs along y and whose tip sits 14 below it. */
  const cap = (y: number): Prim => ({
    kind: 'polygon',
    p: [
      { x: 0.5, y: y + 14 },
      { x: -5.5, y },
      { x: 6.5, y },
    ],
  });
  const thin = () => [axis(0.5 - 1.465), axis(0.5 + 1.465)];
  /** Two shafts across the pixel centre along direction θ: the lower covers the normal through A, the upper starts at B. */
  const parallel = (A: number, B: number, theta: number, curved = false): Prim[] => {
    const [c, s] = [Math.cos(theta), Math.sin(theta)];
    const point = (x: number, y: number) => ({ x: 0.5 + x * c - y * s, y: 0.5 + x * s + y * c });
    return [-1, 1].map((sign) => {
      const v = (sign < 0 ? A : B) + sign * 1.5;
      return curved
        ? curveOf(
            point(-200, v + sign * 10),
            point(0, v - sign * 10),
            point(200, v + sign * 10),
            1.5,
          )
        : { kind: 'stroke' as const, a: point(-200, v), b: point(200, v), h: 1.5 };
    });
  };
  /** [nominal solid, seams, gaps, over, unresolved, solid, split kept, split unresolved] — both readers on one pixel. */
  const observe = (
    prims: Prims,
    rgb: readonly number[] = short,
    groups: { name: string; colour: number[]; prims: Prims }[] = [
      { name: 'edge', colour: fg, prims },
    ],
  ) => {
    const image = { width: 1, height: 1, rgba: Uint8Array.from([...rgb, 255]) };
    const band = bandCheck(image, at, groups, bg);
    const solid = solidsOf(1, 1, at, groups);
    const split = missSplit(image, [bg, ...groups.map((g) => g.colour)], solid, undefined, {
      offset: at,
      groups,
    });
    return [
      solid[0],
      (band as { seams?: number }).seams,
      band.gaps,
      band.over,
      band.unresolved,
      band.solid,
      split.kept,
      split.unresolved,
    ];
  };
  const SEAM = [1, 1, 0, 0, 0, 0, 0, 0];
  const KEPT = [1, 0, 0, 1, 0, 1, 1, 0];
  const FLOOR = [1, 0, 0, 1, 1, 1, 0, 1];

  it('G1 a lone shaft read one sample short stays a fault in both readers (S2: no seam inside one shaft)', () => {
    expect(observe([axis(0.5)])).toEqual(KEPT);
  });

  it('G2 two shafts whose cores leave only a corner of the pixel bare are a seam, straight and curved, at 45°', () => {
    expect([
      observe(parallel(0.82, 0.75, Math.PI / 4)),
      observe(parallel(0.82, 0.75, Math.PI / 4, true)),
    ]).toEqual([SEAM, SEAM]);
  });

  it('G3 a third shaft whose ideal (not core) reaches the pixel leaves the thin pair a seam', () => {
    expect(observe([...thin(), axis(2.98)])).toEqual(SEAM);
  });

  it('G4 a head whose exterior lies 0.9 px from the centre leaves the thin pair a seam', () => {
    expect(observe([...thin(), tri(1.4)])).toEqual(SEAM);
  });

  it('G5 a near-parallel pair bare along one edge is a seam, straight and curved (S1: eroded ideal, not the ideal)', () => {
    expect([observe(parallel(0.55, 0.48, 0)), observe(parallel(0.55, 0.48, 0, true))]).toEqual([
      SEAM,
      SEAM,
    ]);
  });

  it('G6 a head base abutting a shaft core exactly closes the bare strip: kept, never floor', () => {
    expect(observe([axis(-0.75), cap(0.5)])).toEqual(KEPT);
  });

  it("G7 a head covering the thin pair's whole bare strip keeps the fault", () => {
    expect([seamWithin([...thin(), cap(0.24)], 0.5, 0.5), observe([...thin(), cap(0.24)])]).toEqual(
      ['none', KEPT],
    );
  });

  it('G8 a curve 1 px off the centre that cannot cover the bare strip leaves the thin pair a seam', () => {
    const across = curveOf({ x: -200, y: 13 }, { x: 0.5, y: -7 }, { x: 201, y: 13 }, 1.5);
    expect(observe([...thin(), across])).toEqual(SEAM);
  });

  it("G9 a seam across a curve's butt end is certified at any rotation (S2 cut witness)", () => {
    const flat = (theta: number, off: number): Prims => {
      const [u, v] = [Math.cos(theta), Math.sin(theta)];
      const pt = (a: number, b: number) => ({ x: 0.5 + u * a - v * b, y: 0.5 + v * a + u * b });
      return [
        curveOf(pt(-200, off), pt(-100, off), pt(0.1, off), 2.25),
        { kind: 'stroke', a: pt(1.3, -200), b: pt(1.3, 200), h: 1.5 },
      ];
    };
    const bent = (theta: number, off: number): Prims => {
      const [u, v] = [Math.cos(theta), Math.sin(theta)];
      const pt = (a: number, b: number) => ({ x: 0.5 + u * a - v * b, y: 0.5 + v * a + u * b });
      const e = pt(0.1, off);
      const [B, D] = [15, 600];
      const angle = theta + Math.atan2(4 * B, D);
      const [C, S] = [Math.cos(angle), Math.sin(angle)];
      return [
        curveOf(
          { x: e.x - C * D, y: e.y - S * D },
          { x: e.x - (C * D) / 2 - S * 2 * B, y: e.y - (S * D) / 2 + C * 2 * B },
          e,
          2.25,
        ),
        { kind: 'stroke', a: pt(2.05, -200), b: pt(2.05, 200), h: 2.25 },
      ];
    };
    const cases = [
      flat(Math.PI / 4, 1),
      flat(Math.PI / 2, 0.1),
      flat(0, 0),
      bent(Math.PI / 4, 1),
      bent(Math.PI / 4, -1),
      bent(0.1, 0.65),
      bent(1.4, 0.65),
    ];
    expect(cases.map((c) => [seamWithin(c, 0.5, 0.5), observe(c)])).toEqual(
      cases.map(() => ['seam', SEAM]),
    );
  });

  // G10 + G11 run the seam search to its budget by design: 2.75 s + 0.78 s alone, G10 past 5 s under Stryker.
  it(
    'G10 a folded shaft covering the pixel stays undecided: floor, never a seam',
    { timeout: 60_000 },
    () => {
      const fold = curveOf({ x: -1.5, y: -5.1 }, { x: 0.5, y: 14.9 }, { x: 2.5, y: -5.1 }, 1.5);
      expect([seamWithin([fold], 0.5, 0.5), observe([fold])]).toEqual(['floor', FLOOR]);
    },
  );

  it(
    'G11 a witness 0.2500000005 from a curve end is no certificate (closer than CORE only)',
    { timeout: 60_000 },
    () => {
      const z = 0.5 + 0.2499990005;
      const R = Math.hypot(400, 40);
      const cut = curveOf(
        { x: 0.5 + 16000 / R, y: z - 160000 / R },
        { x: 0.5, y: z - R / 2 },
        { x: 0.5, y: z },
        1.5,
      );
      expect([
        seamWithin([cut, axis(1.7500001)], 0.5, 0.5),
        observe([cut, axis(1.7500001)]),
      ]).toEqual(['floor', FLOOR]);
    },
  );

  it('G12 a witness the search would reach at cell 65,537 is past GAP_BUDGET: floor, unresolved', () => {
    const L = 2 ** -16;
    const y = 0.5 + 3 * L;
    const prims: Prims = [
      axis(y - 1e-6 - 1.25),
      axis(y + 1e-6 + 1.25),
      { kind: 'stroke', a: { x: 2 * L - 1.25, y: -20 }, b: { x: 2 * L - 1.25, y: 21 }, h: 1.5 },
    ];
    expect([seamWithin(prims, 0.5, 0.5), observe(prims)]).toEqual(['floor', FLOOR]);
  });

  it('G13 a bare corner first sampled below GAP_FLOOR stops unresolved: floor, never a seam or a kept fault', () => {
    const t = Math.SQRT1_2 + 0.25 - 1e-6;
    const prims = parallel(t, t - 0.07, Math.PI / 4);
    expect([seamWithin(prims, 0.5, 0.5), observe(prims)]).toEqual(['floor', FLOOR]);
  });

  it('G14 each quadrant alone can hold the witness: the search visits all four children', () => {
    const quads = [3, -3, 1, -1].map((k) => parallel(0.82, 0.75, (k * Math.PI) / 4));
    expect(quads.map((q) => [seamWithin(q, 0.5, 0.5), observe(q)])).toEqual(
      quads.map(() => ['seam', SEAM]),
    );
  });

  it('G15 seamWithin answers none for a lone shaft, never an empty verdict', () => {
    expect(seamWithin([axis(0.5)], 0.5, 0.5)).toBe('none');
  });

  it('G16 a lower paint 1 px from the centre takes the waiver away (S3: within 1 px, inclusive)', () => {
    expect(
      observe([], short, [
        { name: 'under', colour: [200, 60, 60], prims: [axis(3)] },
        { name: 'edge', colour: fg, prims: thin() },
      ]),
    ).toEqual([2, 0, 0, 1, 0, 1, 1, 0]);
  });

  it('G17 a pixel 1 code off its solid is no miss: no gap search runs, the pixel counts solid', () => {
    const prims = [axis(-0.525), axis(2.525)];
    expect([observe(prims, [121, 131, 143]), observe(prims, fg)]).toEqual([
      [1, 0, 0, 0, 0, 1, 0, 0],
      [1, 0, 0, 0, 0, 1, 0, 0],
    ]);
  });

  it('G18 seamAt records the first 4,096 seams and seams counts every one (S5)', () => {
    const width = 4098;
    const image = {
      width,
      height: 1,
      rgba: Uint8Array.from(Array.from({ length: width }, () => [...short, 255]).flat()),
    };
    const prims = thin().map((p) =>
      p.kind === 'stroke' ? { ...p, b: { ...p.b, x: width + 20 } } : p,
    );
    const band = bandCheck(image, at, [{ name: 'edge', colour: fg, prims }], bg) as {
      seams: number;
      seamAt: { x: number; y: number; rgb: number[] }[];
    };
    expect([band.seams, band.seamAt.length, band.seamAt.at(-1)]).toEqual([
      4098,
      4096,
      { x: 4095.5, y: 0.5, rgb: short },
    ]);
  });
});
