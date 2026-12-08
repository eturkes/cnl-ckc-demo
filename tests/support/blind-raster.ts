// Independent raster: signed analytic half-planes / circles, 8×8 device subpixel centres.
export type Point = { x: number; y: number };
export type Margin = (x: number, y: number) => number; // nonnegative inside; |margin| bounds contour distance
export type Image = { width: number; height: number; rgba: Uint8Array };
export const pt = (x: number, y: number): Point => ({ x, y });
export const plus = (p: Point, q: Point, scale = 1): Point =>
  pt(p.x + scale * q.x, p.y + scale * q.y);
export const sub = (p: Point, q: Point): Point => plus(p, q, -1);
export const dot = (p: Point, q: Point): number => p.x * q.x + p.y * q.y;
export const norm = (p: Point): number => Math.hypot(p.x, p.y);
export const unit = (p: Point): Point => pt(p.x / norm(p), p.y / norm(p));
export const normal = (p: Point): Point => pt(-p.y, p.x);
export const origin = pt(0, 0);
export const rectangle = (a: Point, b: Point, h: number): Margin => {
  const u = unit(sub(b, a)),
    length = norm(sub(b, a)),
    v = normal(u);
  return (x, y) => {
    const p = pt(x - a.x, y - a.y),
      t = dot(p, u);
    return Math.min(t, length - t, h - Math.abs(dot(p, v)));
  };
};
export const diskMargin =
  (c: Point, r: number): Margin =>
  (x, y) =>
    r - Math.hypot(x - c.x, y - c.y);
export const triangle = (a: Point, b: Point, c: Point): Margin => {
  const edges = [
    [a, b, c],
    [b, c, a],
    [c, a, b],
  ] as const;
  const planes = edges.map(([p, q, r]) => {
    const n = normal(unit(sub(q, p)));
    return { p, n: dot(sub(r, p), n) > 0 ? n : pt(-n.x, -n.y) };
  });
  return (x, y) => Math.min(...planes.map(({ p, n }) => (x - p.x) * n.x + (y - p.y) * n.y));
};
export const bezier = (a: Point, c: Point, b: Point, t: number): Point =>
  pt(
    (1 - t) ** 2 * a.x + 2 * t * (1 - t) * c.x + t * t * b.x,
    (1 - t) ** 2 * a.y + 2 * t * (1 - t) * c.y + t * t * b.y,
  );
export const areaSamples = (margin: Margin, px: number, py: number, samples = 8): number => {
  const centre = margin(px + 0.5, py + 0.5);
  if (centre > Math.SQRT1_2) return 1;
  if (centre < -Math.SQRT1_2) return 0;
  let n = 0;
  for (let j = 0; j < samples; j++)
    for (let i = 0; i < samples; i++)
      if (margin(px + (i + 0.5) / samples, py + (j + 0.5) / samples) >= 0) n++;
  return n / (samples * samples);
};
export const raster = (
  width: number,
  height: number,
  offset: Point,
  margin: Margin,
  fg: readonly number[],
  bg: readonly number[],
  samples = 8,
): Image => {
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const alpha = areaSamples(margin, x + offset.x, y + offset.y, samples),
        i = (y * width + x) * 4;
      for (let k = 0; k < 3; k++)
        rgba[i + k] = Math.round((bg[k] ?? 0) + alpha * ((fg[k] ?? 0) - (bg[k] ?? 0)));
      rgba[i + 3] = 255;
    }
  return { width, height, rgba };
};
export const paint = (image: Image, x: number, y: number, colour: readonly number[]): void =>
  image.rgba.set([...colour, 255], 4 * (y * image.width + x));
