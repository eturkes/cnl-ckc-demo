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
const ERROR = 0.05; // device px

/** Reused pan-independent buffer. The next build supersedes its used prefix. */
export const edgeMesh = () => {
  const mesh = { xy: new Float32Array(65536), used: 0 };
  const poly = new Float64Array(48);
  const spare = new Float64Array(48);
  const candidates = new Float64Array(32);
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
    error = 0,
    side = 1;

  const projectX = (x: number, y: number) => baseX + ux * x - uy * y;
  const projectY = (x: number, y: number) => baseY + uy * x + ux * y;
  const polygon = (p: Float64Array, n: number) => {
    if (n < 3) return;
    let at = mesh.used;
    mesh.used += (n - 2) * 6;
    if (mesh.used > mesh.xy.length) {
      const next = new Float32Array(mesh.xy.length * 2);
      next.set(mesh.xy);
      mesh.xy = next;
    }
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
  const ink = (n: number) => {
    for (let i = 0; i < n; i++) {
      const x = poly[2 * i] as number,
        y = poly[2 * i + 1] as number;
      if (x * firstX + y * firstY >= 0 && x * lastX + y * lastY >= lastLimit) continue;
      const count = clip(poly, spare, n, firstX, firstY, 0);
      if (count >= 3) polygon(poly, clip(spare, poly, count, lastX, lastY, lastLimit));
      return;
    }
    polygon(poly, n);
  };
  const put = (i: number, x: number, y: number) => {
    poly[2 * i] = x;
    poly[2 * i + 1] = y;
  };

  // Near a fold the inner offset doubles back. Bound the entire normal sweep instead: the
  // curve lies in the control triangle cut at its midpoint tangent, and its normals lie in
  // the bisector-aligned rectangle. The sum of these hulls contains every normal segment.
  const folded = (
    x: number,
    y: number,
    a: number,
    b: number,
    cx: number,
    cy: number,
    nx: number,
    ny: number,
    reach: number,
  ) => {
    let count = 0;
    for (let i = 0; i < 4; i++) {
      const px = i === 0 ? x : i === 1 ? (x + cx) / 2 : i === 2 ? (a + cx) / 2 : a;
      const py = i === 0 ? y : i === 1 ? (y + cy) / 2 : i === 2 ? (b + cy) / 2 : b;
      for (let s = -1; s <= 1; s += 2)
        for (let t = -1; t <= 1; t += 2) {
          const qx = px + s * HALF * nx - t * reach * ny;
          const qy = py + s * HALF * ny + t * reach * nx;
          let j = count++;
          for (; j > 0; j--) {
            const fx = candidates[2 * j - 2] as number,
              fy = candidates[2 * j - 1] as number;
            if (fx < qx || (fx === qx && fy <= qy)) break;
            candidates[2 * j] = fx;
            candidates[2 * j + 1] = fy;
          }
          candidates[2 * j] = qx;
          candidates[2 * j + 1] = qy;
        }
    }
    let n = 0,
      floor = 0;
    for (let sign = 1; sign >= -1; sign -= 2) {
      for (let j = sign > 0 ? 0 : 15; j >= 0 && j < 16; j += sign) {
        const qx = candidates[2 * j] as number,
          qy = candidates[2 * j + 1] as number;
        while (n >= floor + 2) {
          const ax = poly[2 * n - 4] as number,
            ay = poly[2 * n - 3] as number;
          const bx = poly[2 * n - 2] as number,
            by = poly[2 * n - 1] as number;
          if ((bx - ax) * (qy - ay) - (by - ay) * (qx - ax) > 0) break;
          n--;
        }
        put(n++, qx, qy);
      }
      if (sign > 0) floor = n - 1;
    }
    ink(n - 1);
  };

  const curve = (
    l: number,
    r: number,
    x: number,
    y: number,
    a: number,
    b: number,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
  ) => {
    const dot = u0 * u1 + v0 * v1;
    const turn = u0 * v1 - v0 * u1;
    const m = (l + r) / 2;
    if (dot > 0.5) {
      const vx = 2 * bend * (1 - 2 * Math.min(r, Math.max(l, 0.5)));
      const minSpeed2 = chord * chord + vx * vx;
      if (
        minSpeed2 * Math.sqrt(minSpeed2) > 4 * Math.abs(bend * chord) * HALF &&
        Math.abs(turn) > 1e-14
      ) {
        const nx0 = -side * HALF * v0,
          ny0 = side * HALF * u0,
          nx1 = -side * HALF * v1,
          ny1 = side * HALF * u1;
        const dx = a - x,
          dy = b - y,
          nx = nx1 - nx0,
          ny = ny1 - ny0;
        const ox = dx + nx,
          oy = dy + ny,
          ix = dx - nx,
          iy = dy - ny;
        const outerAt = (ox * v1 - oy * u1) / turn,
          innerAt = (ix * v1 - iy * u1) / turn;
        const outerHeight = Math.abs(outerAt * (ox * v0 - oy * u0)) / Math.sqrt(ox * ox + oy * oy);
        const innerHeight = Math.abs(innerAt * (ix * v0 - iy * u0)) / Math.sqrt(ix * ix + iy * iy);
        if (Math.max(outerHeight, innerHeight) <= error) {
          // Regular offset curves bend to the same side. The two endpoint tangents bound the
          // outside; the inner chord bounds the inside. Radial ends match neighboring intervals.
          put(0, x - nx0, y - ny0);
          put(1, a - nx1, b - ny1);
          put(2, a + nx1, b + ny1);
          put(3, x + nx0 + outerAt * u0, y + ny0 + outerAt * v0);
          put(4, x + nx0, y + ny0);
          ink(5);
          return;
        }
      } else {
        const dx = a - x,
          dy = b - y;
        const sag = (Math.abs(bend) * (r - l) ** 2) / 2;
        const len2 = dx * dx + dy * dy;
        const reach = HALF * Math.sqrt(Math.max(0, (1 - dot) / 2));
        const extent = Math.sqrt(HALF * HALF + reach * reach) - HALF;
        if (len2 > 0 && (sag * Math.abs(dx)) / Math.sqrt(len2) + extent <= error) {
          const len = Math.sqrt((u0 + u1) ** 2 + (v0 + v1) ** 2);
          folded(
            x,
            y,
            a,
            b,
            x + ((r - l) * chord) / 2,
            y + (r - l) * bend * (1 - 2 * l),
            -(v0 + v1) / len,
            (u0 + u1) / len,
            reach,
          );
          return;
        }
      }
    }
    const vy = 2 * bend * (1 - 2 * m),
      len = Math.sqrt(chord * chord + vy * vy),
      vx = chord / len,
      wy = vy / len;
    const mx = chord * m,
      my = 2 * bend * m * (1 - m);
    curve(l, m, x, y, mx, my, u0, v0, vx, wy);
    curve(m, r, mx, my, a, b, vx, wy, u1, v1);
  };

  const reversedAtApex = () => {
    // Coincident trimmed ends: a segment traversed twice, with only the cap at its turning point.
    const y = bend / 2;
    put(0, -HALF, 0);
    put(1, HALF, 0);
    put(2, HALF, y);
    put(3, -HALF, y);
    polygon(poly, 4);
    const steps = Math.ceil(Math.PI / (2 * Math.acos(HALF / (HALF + error))));
    const capRadius = HALF / Math.cos(Math.PI / (2 * steps));
    for (let i = 0; i < steps; i++) {
      const a = ((i + 0.5) * Math.PI) / steps;
      put(0, 0, y);
      put(
        1,
        i === 0 ? HALF : capRadius * Math.cos(a - Math.PI / steps),
        i === 0 ? y : y + Math.sign(bend) * capRadius * Math.sin(a - Math.PI / steps),
      );
      put(2, capRadius * Math.cos(a), y + Math.sign(bend) * capRadius * Math.sin(a));
      polygon(poly, 3);
    }
    put(0, 0, y);
    put(1, -HALF, y);
    put(
      2,
      -capRadius * Math.cos(Math.PI / (2 * steps)),
      y + Math.sign(bend) * capRadius * Math.sin(Math.PI / (2 * steps)),
    );
    polygon(poly, 3);
  };

  return (edges: readonly Edge[], zoom: number, dpr: number) => {
    mesh.used = 0;
    error = ERROR / dpr;
    for (const [ax, ay, bx, by, rim, offset] of edges) {
      const dx = bx - ax,
        dy = by - ay,
        length = Math.sqrt(dx * dx + dy * dy);
      if (length === 0) continue;
      baseX = ax * zoom;
      baseY = ay * zoom;
      ux = dx / length;
      uy = dy / length;
      chord = length * zoom - (rim + 1);
      bend = offset;
      const len = Math.sqrt(chord * chord + 4 * bend * bend);
      const tx = bend === 0 ? 1 : chord / len,
        ty = bend === 0 ? 0 : (-2 * bend) / len;
      const endX = chord - 7 * tx,
        endY = -7 * ty;
      put(0, chord, 0);
      put(1, endX + 3 * ty, endY - 3 * tx);
      put(2, endX - 3 * ty, endY + 3 * tx);
      polygon(poly, 3);
      if (bend === 0) {
        if (chord === 0) continue;
        put(0, 0, HALF);
        put(1, chord, HALF);
        put(2, chord, -HALF);
        put(3, 0, -HALF);
        polygon(poly, 4);
      } else if (chord === 0) reversedAtApex();
      else {
        firstX = tx;
        firstY = -ty;
        lastX = -tx;
        lastY = -ty;
        lastLimit = lastX * chord;
        side = Math.sign(bend * chord);
        curve(0, 1, 0, 0, chord, 0, tx, -ty, tx, ty);
      }
    }
    return mesh;
  };
};
