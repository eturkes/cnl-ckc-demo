type XY = readonly [number, number];
const read = (shape: Float64Array, i: number): XY => [shape[i] ?? NaN, shape[i + 1] ?? NaN];
const delta = ([x, y]: XY, [u, v]: XY): XY => [x - u, y - v];
const average = ([x, y]: XY, [u, v]: XY): XY => [x / 2 + u / 2, y / 2 + v / 2];
const unit = ([x, y]: XY): XY => {
  const r = Math.hypot(x, y);
  return [x / r, y / r];
};

export function meshLine(
  shape: Float64Array,
  dpr: number,
  out: { xy: Float32Array; used: number },
): void {
  const put = (a: XY, b: XY, c: XY): void => {
    if (out.used + 6 > out.xy.length) {
      const xy = new Float32Array(Math.max(out.xy.length * 2, out.used + 6));
      xy.set(out.xy.subarray(0, out.used));
      out.xy = xy;
    }
    out.xy.set([...a, ...b, ...c], out.used);
    out.used += 6;
  };
  const side = ([x, y]: XY, [u, v]: XY, r: number): XY => [x - v * r, y + u * r];
  const strip = (a: XY, b: XY, headingA: XY, headingB: XY): void => {
    const l = side(a, headingA, 0.75);
    const r = side(a, headingA, -0.75);
    const s = side(b, headingB, 0.75);
    const t = side(b, headingB, -0.75);
    put(l, r, s);
    put(r, s, t);
  };
  const a = read(shape, 0);
  const b = read(shape, 2);
  const c = read(shape, 4);
  const span = delta(b, a);
  if (Number.isNaN(c[0]) || (span[0] === 0 && span[1] === 0)) {
    const end = Number.isNaN(c[0]) ? b : average(a, c);
    if (end[0] !== a[0] || end[1] !== a[1]) {
      const heading = unit(delta(end, a));
      strip(a, end, heading, heading);
    }
  } else {
    // de Casteljau subdivision until midpoint and turning-angle errors are both small.
    const draw = (p: XY, q: XY, r: XY, h0: XY, h1: XY, depth: number): void => {
      const l = average(p, q);
      const s = average(q, r);
      const mid = average(l, s);
      const shift = delta(mid, average(p, r));
      const turn = delta(h0, h1);
      if (depth < 30 && (Math.hypot(...shift) * dpr > 0.06 || Math.hypot(...turn) > 0.075)) {
        const hm = unit(delta(s, l));
        draw(p, l, mid, h0, hm, depth + 1);
        draw(mid, s, r, hm, h1, depth + 1);
      } else strip(p, r, h0, h1);
    };
    draw(a, c, b, unit(delta(c, a)), unit(delta(b, c)), 0);
  }
  put(b, read(shape, 6), read(shape, 8));
}
