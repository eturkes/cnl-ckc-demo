import { METRICS } from '../geometry.ts';

export type Edge = readonly [
  ax: number,
  ay: number,
  bx: number,
  by: number,
  rim: number,
  bend: number,
];

const HALF = METRICS.lineWidth / 2;
const CHORD_ERROR = 0.05;
const JOIN_ERROR = 0.025;

/** Reused pan-independent buffer. The next build supersedes its used prefix. */
export const edgeMesh = () => {
  const mesh = { xy: new Float32Array(65536), used: 0 };
  const poly = new Float64Array(12);
  const spare = new Float64Array(12);
  let baseX = 0,
    baseY = 0,
    ux = 0,
    uy = 0;
  let firstX = 0,
    firstY = 0,
    lastX = 0,
    lastY = 0,
    lastLimit = 0;
  let chord = 0,
    bend = 0,
    epsilon2 = 0,
    maxJoinStep = 0,
    minJoinDot = 0;
  let prevNx = 0,
    prevNy = 0,
    havePrev = false;

  const projectX = (x: number, y: number) => baseX + ux * x - uy * y;
  const projectY = (x: number, y: number) => baseY + uy * x + ux * y;
  const reserve = (n: number) => {
    const start = mesh.used;
    mesh.used += n;
    if (mesh.used > mesh.xy.length) {
      const next = new Float32Array(mesh.xy.length * 2);
      next.set(mesh.xy);
      mesh.xy = next;
    }
    return start;
  };
  const polygon = (p: Float64Array, n: number) => {
    if (n < 3) return;
    let at = reserve((n - 2) * 6);
    const out = mesh.xy;
    const ax = projectX(p[0] as number, p[1] as number);
    const ay = projectY(p[0] as number, p[1] as number);
    let bx = projectX(p[2] as number, p[3] as number);
    let by = projectY(p[2] as number, p[3] as number);
    for (let i = 2; i < n; i++) {
      const x = p[2 * i] as number,
        y = p[2 * i + 1] as number;
      const cx = projectX(x, y),
        cy = projectY(x, y);
      out[at++] = ax;
      out[at++] = ay;
      out[at++] = bx;
      out[at++] = by;
      out[at++] = cx;
      out[at++] = cy;
      bx = cx;
      by = cy;
    }
  };
  const clip = (
    p: Float64Array,
    into: Float64Array,
    n: number,
    nx: number,
    ny: number,
    d: number,
  ) => {
    let out = 0;
    let x = p[(n - 1) * 2] as number,
      y = p[(n - 1) * 2 + 1] as number;
    let f = x * nx + y * ny - d;
    for (let i = 0; i < n; i++) {
      const u = p[2 * i] as number,
        v = p[2 * i + 1] as number;
      const g = u * nx + v * ny - d;
      if (f < 0 !== g < 0) {
        const t = f / (f - g);
        into[out++] = x + (u - x) * t;
        into[out++] = y + (v - y) * t;
      }
      if (g >= 0) {
        into[out++] = u;
        into[out++] = v;
      }
      x = u;
      y = v;
      f = g;
    }
    return out / 2;
  };
  const ink = (n: number, needsClip: boolean) => {
    if (!needsClip) polygon(poly, n);
    else {
      const count = clip(poly, spare, n, firstX, firstY, 0);
      if (count >= 3) polygon(poly, clip(spare, poly, count, lastX, lastY, lastLimit));
    }
  };
  const nearCap = (x: number, y: number) =>
    x * firstX + y * firstY < HALF || x * lastX + y * lastY - lastLimit < HALF;

  // A round join only contributes its outer sector. Emit a single triangle if the sector's chord
  // is already within the screen-space error; larger turns need more samples along the arc.
  const roundJoin = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
    const cross = ax * by - ay * bx;
    const dot = ax * bx + ay * by;
    if (cross === 0 && dot >= 0) return;
    const single = dot >= minJoinDot;
    const direction = single ? cross : Math.atan2(cross, dot);
    const outer = direction > 0 ? -1 : 1;
    let sx = outer * ax,
      sy = outer * ay;
    const steps = single ? 1 : Math.ceil(Math.abs(direction) / maxJoinStep);
    const clipped = nearCap(x, y);
    const start = steps > 1 ? Math.atan2(sy, sx) : 0;
    for (let i = 1; i <= steps; i++) {
      const angle = start + (direction * i) / steps;
      const tx = i === steps ? outer * bx : HALF * Math.cos(angle);
      const ty = i === steps ? outer * by : HALF * Math.sin(angle);
      poly[0] = x;
      poly[1] = y;
      poly[2] = x + sx;
      poly[3] = y + sy;
      poly[4] = x + tx;
      poly[5] = y + ty;
      ink(3, clipped);
      sx = tx;
      sy = ty;
    }
  };

  const piece = (x: number, y: number, a: number, b: number) => {
    const dx = a - x,
      dy = b - y;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length === 0) return;
    const nx = (-dy * HALF) / length,
      ny = (dx * HALF) / length;
    const clipped = nearCap(x, y) || nearCap(a, b);
    // Match join sector vertices on both half-quads: raster snapping can crack a T-junction.
    if (clipped) {
      for (let side = -1; side <= 1; side += 2) {
        poly[0] = x;
        poly[1] = y;
        poly[2] = a;
        poly[3] = b;
        poly[4] = a + side * nx;
        poly[5] = b + side * ny;
        poly[6] = x + side * nx;
        poly[7] = y + side * ny;
        ink(4, true);
      }
    } else {
      const ax = projectX(x, y),
        ay = projectY(x, y);
      const bx = projectX(a, b),
        by = projectY(a, b);
      let at = reserve(24);
      const out = mesh.xy;
      for (let side = -1; side <= 1; side += 2) {
        const cx = projectX(a + side * nx, b + side * ny);
        const cy = projectY(a + side * nx, b + side * ny);
        const dx = projectX(x + side * nx, y + side * ny);
        const dy = projectY(x + side * nx, y + side * ny);
        out[at++] = ax;
        out[at++] = ay;
        out[at++] = bx;
        out[at++] = by;
        out[at++] = cx;
        out[at++] = cy;
        out[at++] = ax;
        out[at++] = ay;
        out[at++] = cx;
        out[at++] = cy;
        out[at++] = dx;
        out[at++] = dy;
      }
    }
    if (havePrev) roundJoin(x, y, prevNx, prevNy, nx, ny);
    // Only the wedge between the true butt plane and the first chord's butt plane is missing.
    else roundJoin(0, 0, -firstY * HALF, firstX * HALF, nx, ny);
    prevNx = nx;
    prevNy = ny;
    havePrev = true;
  };

  const curve = (l: number, r: number, x: number, y: number, a: number, b: number) => {
    const dx = a - x,
      dy = b - y;
    const len2 = dx * dx + dy * dy;
    const sag = (bend * (r - l) ** 2) / 2;
    // Each half of the quadratic is monotone along its chord. Project the exact midpoint error
    // onto the perpendicular: near-vertical portions of a tight fan need fewer subdivisions.
    if (len2 === 0 || sag * sag * dx * dx > epsilon2 * len2) {
      const m = (l + r) / 2;
      const mx = chord * m,
        my = 2 * bend * m * (1 - m);
      curve(l, m, x, y, mx, my);
      curve(m, r, mx, my, a, b);
    } else piece(x, y, a, b);
  };

  return (edges: readonly Edge[], zoom: number, dpr: number) => {
    mesh.used = 0;
    epsilon2 = (CHORD_ERROR / dpr) ** 2;
    maxJoinStep = 2 * Math.acos(1 - Math.min(1, JOIN_ERROR / (HALF * dpr)));
    minJoinDot = HALF ** 2 * Math.cos(maxJoinStep);
    for (const [ax, ay, bx, by, rim, offset] of edges) {
      const dx = bx - ax,
        dy = by - ay;
      const length = Math.sqrt(dx * dx + dy * dy);
      if (length === 0) continue;
      baseX = ax * zoom;
      baseY = ay * zoom;
      ux = dx / length;
      uy = dy / length;
      chord = length * zoom - (rim + 1);
      bend = offset;
      const tangentLength = Math.sqrt(chord * chord + 4 * bend * bend);
      const tx = bend === 0 ? 1 : chord / tangentLength;
      const ty = bend === 0 ? 0 : (-2 * bend) / tangentLength;
      const endX = chord - 7 * tx,
        endY = -7 * ty;
      poly[0] = chord;
      poly[1] = 0;
      poly[2] = endX + 3 * ty;
      poly[3] = endY - 3 * tx;
      poly[4] = endX - 3 * ty;
      poly[5] = endY + 3 * tx;
      polygon(poly, 3);
      if (bend === 0) {
        if (chord === 0) continue;
        poly[0] = 0;
        poly[1] = HALF;
        poly[2] = chord;
        poly[3] = HALF;
        poly[4] = chord;
        poly[5] = -HALF;
        poly[6] = 0;
        poly[7] = -HALF;
        polygon(poly, 4);
      } else {
        firstX = tx;
        firstY = -ty;
        lastX = -tx;
        lastY = -ty;
        lastLimit = lastX * chord;
        havePrev = false;
        curve(0, 1, 0, 0, chord, 0);
        roundJoin(chord, 0, -lastY * HALF, lastX * HALF, -prevNx, -prevNy);
      }
    }
    return mesh;
  };
};
