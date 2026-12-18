export function meshLine(
  _shape: Float64Array,
  _dpr: number,
  out: { xy: Float32Array; used: number },
): void {
  // A remote triangle makes the containment assertions fire, not the import.
  const triangle = [0, 9999, 2, 9999, 0, 10001];
  const xy = new Float32Array(out.used + 12);
  xy.set(out.xy.subarray(0, out.used));
  xy[0] = 91;
  xy.set(triangle, out.used);
  xy.set(triangle, out.used + 6);
  out.xy = xy;
  out.used += 12;
}
