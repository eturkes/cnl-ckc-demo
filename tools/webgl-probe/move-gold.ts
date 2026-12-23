import {
  BG,
  EDGE,
  circle,
  goldAt,
  near,
  quadratic,
  rgbaAt,
  straight,
  triangle,
  type Colour,
  type Image,
  type Point,
} from './oracle.ts';

export const phase = (dt: number): number => Math.max(0, Math.min(1, dt / 300));
export const ease = (dt: number): number => 1 - (1 - phase(dt)) ** 3;
export const commonX = (e: number): number => 64 + 192 * e;
export function opaque(a: Colour, b: Colour, e: number): Colour {
  const channel = (i: 0 | 1 | 2) => Math.round(a[i] + (b[i] - a[i]) * e);
  return [channel(0), channel(1), channel(2), 255];
}

// The interior pixels of the lone moving dot. Centroid, not a hit on one point:
// a wide disk painted a few pixels late would also cover the expected centre.
export function centreFault(
  image: Image,
  dpr: number,
  [cx, cy]: Point,
  fill: Colour,
): string | null {
  let sx = 0,
    sy = 0,
    n = 0;
  for (let y = Math.floor((cy - 10) * dpr); y < (cy + 10) * dpr; y++)
    for (let x = Math.floor((cx - 10) * dpr); x < (cx + 10) * dpr; x++) {
      if (!near(rgbaAt(image, x, y), fill)) continue;
      sx += x + 0.5;
      sy += y + 0.5;
      n++;
    }
  const x = sx / n / dpr,
    y = sy / n / dpr;
  if (n > 0 && Math.hypot(x - cx, y - cy) <= 0.25) return null;
  return (
    'centre: expected ' + [cx, cy].join(',') + ', read ' + (n ? [x, y].join(',') : 'no interior')
  );
}

/** Horizontal fan b → c, indexed in that order. In F, bc is at −5 and old at +5.
 * Only bc changes, to G's single straight shaft. Both target radii = 5. */
export function strand(e: number, leaving = false) {
  const t = leaving ? 0 : e;
  const x = 52 + 24 * t,
    y = 168 + 43 * t,
    end = 276 - 4 * t - 6;
  const bend = leaving ? 5 : -5 * (1 - t);
  const mid: Point = [(x + end) / 2, y + bend];
  const angle = Math.atan2(-2 * bend, (end - x) / 2);
  const u = Math.cos(angle),
    v = Math.sin(angle);
  const base: Point = [end - 7 * u, y - 7 * v];
  const head = triangle('head', [
    [end, y],
    [base[0] - 3 * v, base[1] + 3 * u],
    [base[0] + 3 * v, base[1] - 3 * u],
  ]);
  const shaft =
    bend === 0
      ? straight('shaft', [x, y], [end, y])
      : quadratic('shaft', [x, y], [mid[0], y + 2 * bend], [end, y]);
  return { mid, head, shaft, end, y };
}

/** U6 in three isolated windows: 10 px dot, 1.5 px shaft, 7 × 6 head. The
 * shaft also enters the head window. Every class needs both ink and a surround. */
export function placesFault(
  image: Image,
  dpr: number,
  e: number,
  background: Colour,
  edge: Colour,
  fill: Colour,
): string | null {
  const { mid, head, shaft, end, y } = strand(e);
  const dot = circle('a', 'fill', [commonX(e), 80], 5);
  for (const [cx, cy, kind] of [
    [commonX(e), 80, 'dot'],
    [...mid, 'shaft'],
    [end - 5, y, 'head'],
  ] as const) {
    let ink = 0,
      clear = 0;
    for (let j = Math.floor((cy - 7) * dpr); j < (cy + 7) * dpr; j++)
      for (let i = Math.floor((cx - 7) * dpr); i < (cx + 7) * dpr; i++) {
        // The target dot begins 1 px beyond the tip.
        if (kind === 'head' && (i + 0.5) / dpr > end + 0.5) continue;
        const gold = goldAt([shaft, head, dot], [(i + 0.5) / dpr, (j + 0.5) / dpr], 1 / dpr);
        if (!gold) continue;
        const colour = gold.token === BG ? background : gold.token === EDGE ? edge : fill;
        const actual = rgbaAt(image, i, j);
        if (!near(actual, colour))
          return (
            kind +
            ' window ' +
            [i, j].join(',') +
            ': ' +
            actual.join('/') +
            ' ≠ ' +
            colour.join('/')
          );
        if (gold.kind === kind) ink++;
        if (gold.kind === 'background') clear++;
      }
    if (!ink || !clear) return kind + ': VACUOUS';
  }
  return null;
}
