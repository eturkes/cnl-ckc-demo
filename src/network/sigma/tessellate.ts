import { METRICS } from '../geometry.ts';

const HALF_WIDTH = METRICS.lineWidth / 2;
const CHORD_ERROR = 0.045; // Device px, centreline.
const JOIN_ERROR = 0.02; // Device px, round join.

/** Reuses the vertex buffer and clip scratch across zooms; the caller uploads the slice before reuse. */
export function edgeTessellator(edges: Float32Array, ratio: number) {
  // The chordal centreline and inscribed join can both lose coverage at a seam. Take their
  // outer envelope plus subpixel raster rounding, retaining the exact butt planes.
  const h = HALF_WIDTH + (CHORD_ERROR + JOIN_ERROR + 0.01) / ratio;
  const step = 2 * Math.acos(1 - JOIN_ERROR / (h * ratio));
  const cosStep = Math.cos(step);
  const capacity = 2 * (Math.ceil(Math.PI / step) + 8);
  const polygon = new Float64Array(capacity);
  const clipped = new Float64Array(capacity);
  let buffer = new Float32Array(Math.max(32768, edges.length * 38));
  let used = 0;
  let x: number, y: number, ux: number, uy: number;
  let span: number, sx: number, sy: number, ex: number, ey: number;

  function reserve(n: number) {
    if (used + n <= buffer.length) return;
    const next = new Float32Array(Math.max(used + n, buffer.length * 2));
    next.set(buffer);
    buffer = next;
  }
  function vertex(px: number, py: number) {
    buffer[used++] = x + ux * px - uy * py;
    buffer[used++] = y + uy * px + ux * py;
  }
  function triangle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
    reserve(6);
    vertex(ax, ay);
    vertex(bx, by);
    vertex(cx, cy);
  }
  function clip(
    src: Float64Array,
    dst: Float64Array,
    n: number,
    dx: number,
    dy: number,
    offset: number,
  ) {
    if (n === 0) return 0;
    let written = 0;
    let ax = src[n - 2] as number;
    let ay = src[n - 1] as number;
    let da = dx * ax + dy * ay - offset;
    for (let i = 0; i < n; i += 2) {
      const bx = src[i] as number;
      const by = src[i + 1] as number;
      const db = dx * bx + dy * by - offset;
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        dst[written++] = ax + (bx - ax) * t;
        dst[written++] = ay + (by - ay) * t;
      }
      if (db >= 0) {
        dst[written++] = bx;
        dst[written++] = by;
      }
      ax = bx;
      ay = by;
      da = db;
    }
    return written;
  }
  function emit(n: number, needsClip: boolean) {
    if (needsClip) {
      // True butt planes: the interior joins of a tight bend can reach past a cap.
      n = clip(polygon, clipped, n, sx, sy, 0);
      n = clip(clipped, polygon, n, -ex, -ey, -ex * span);
    }
    reserve(3 * n - 12);
    for (let j = 4; j < n; j += 2) {
      vertex(polygon[0] as number, polygon[1] as number);
      vertex(polygon[j - 2] as number, polygon[j - 1] as number);
      vertex(polygon[j] as number, polygon[j + 1] as number);
    }
  }
  function quad(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
    dx: number,
    dy: number,
    needsClip: boolean,
  ) {
    if (needsClip) {
      polygon[0] = ax;
      polygon[1] = ay;
      polygon[2] = bx;
      polygon[3] = by;
      polygon[4] = cx;
      polygon[5] = cy;
      polygon[6] = dx;
      polygon[7] = dy;
      emit(8, true);
    } else {
      reserve(12);
      vertex(ax, ay);
      vertex(bx, by);
      vertex(cx, cy);
      vertex(ax, ay);
      vertex(cx, cy);
      vertex(dx, dy);
    }
  }
  // An endpoint's offsets are within h of it. A quad with both endpoints this far in, or a
  // round join at such an endpoint, cannot cross either cap plane.
  const interior = (px: number, py: number) =>
    sx * px + sy * py >= h && -ex * (px - span) - ey * py >= h;
  const lines: {
    ax: number;
    ay: number;
    dx: number;
    dy: number;
    radius: number;
    bend: number;
    n: number;
  }[] = [];
  for (let i = 0; i < edges.length; i += 6) {
    const ax = edges[i] as number;
    const ay = edges[i + 1] as number;
    const dx = (edges[i + 2] as number) - ax;
    const dy = (edges[i + 3] as number) - ay;
    if (dx === 0 && dy === 0) continue;
    const radius = edges[i + 4] as number;
    const bend = edges[i + 5] as number;
    // Q(t)=(span*t,4*bend*t*(1-t)): maximum segment sagitta = |bend| / n².
    // Even n retains the apex joint of a reversing path.
    const n = 2 * Math.max(1, Math.ceil(Math.sqrt((Math.abs(bend) * ratio) / CHORD_ERROR) / 2));
    lines.push({ ax, ay, dx, dy, radius, bend, n });
  }
  return (zoom: number) => {
    used = 0;
    for (const line of lines) {
      const dx = line.dx * zoom;
      const dy = line.dy * zoom;
      const distance = Math.hypot(dx, dy);
      if (distance === 0) continue;
      x = line.ax * zoom;
      y = line.ay * zoom;
      ux = dx / distance;
      uy = dy / distance;
      span = distance - line.radius - 1;
      const { bend, n } = line;
      if (bend === 0) {
        triangle(span, 0, span - 7, 3, span - 7, -3);
        if (span !== 0) {
          reserve(12);
          vertex(0, HALF_WIDTH);
          vertex(0, -HALF_WIDTH);
          vertex(span, -HALF_WIDTH);
          vertex(0, HALF_WIDTH);
          vertex(span, -HALF_WIDTH);
          vertex(span, HALF_WIDTH);
        }
        continue;
      }
      const cap = Math.hypot(span, 4 * bend);
      sx = span / cap;
      sy = (4 * bend) / cap;
      ex = sx;
      ey = -sy;
      const baseX = span - 7 * ex;
      const baseY = -7 * ey;
      triangle(span, 0, baseX - 3 * ey, baseY + 3 * ex, baseX + 3 * ey, baseY - 3 * ex);
      let ax = 0;
      let ay = 0;
      let tx = 0;
      let ty = 0;
      let aInside = false;
      for (let j = 1; j <= n; j += 1) {
        const t = j / n;
        const bx = span * t;
        const by = 4 * bend * t * (1 - t);
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy);
        const nx = dx / len;
        const ny = dy / len;
        const bInside = interior(bx, by);
        if (j > 1) {
          const cross = tx * ny - ty * nx;
          const cos = tx * nx + ty * ny;
          if (cross !== 0 || cos < 0) {
            const flat = cos >= cosStep;
            const turn = flat ? 0 : Math.atan2(cross, cos);
            const side = -Math.sign(flat ? cross : turn) * h;
            if (flat && aInside) {
              triangle(ax, ay, ax - ty * side, ay + tx * side, ax - ny * side, ay + nx * side);
            } else {
              polygon[0] = ax;
              polygon[1] = ay;
              polygon[2] = ax - ty * side;
              polygon[3] = ay + tx * side;
              const count = flat ? 1 : Math.ceil(Math.abs(turn) / step);
              for (let k = 1; k < count; k += 1) {
                const angle = (turn * k) / count;
                const c = Math.cos(angle);
                const s = Math.sin(angle);
                polygon[2 * k + 2] = ax - (tx * s + ty * c) * side;
                polygon[2 * k + 3] = ay + (tx * c - ty * s) * side;
              }
              polygon[2 * count + 2] = ax - ny * side;
              polygon[2 * count + 3] = ay + nx * side;
              emit(2 * count + 4, !aInside);
            }
          }
        }
        const anx = -(j === 1 ? sy : ny) * h;
        const any = (j === 1 ? sx : nx) * h;
        const bnx = -(j === n ? ey : ny) * h;
        const bny = (j === n ? ex : nx) * h;
        // End each half-quad at the same centre vertex as its join. A T-junction can
        // crack when the rasterizer snaps that centre off a full-width quad's edge.
        const needsClip = !aInside || !bInside;
        quad(ax + anx, ay + any, ax, ay, bx, by, bx + bnx, by + bny, needsClip);
        quad(ax, ay, ax - anx, ay - any, bx - bnx, by - bny, bx, by, needsClip);
        ax = bx;
        ay = by;
        tx = nx;
        ty = ny;
        aInside = bInside;
      }
    }
    return buffer.subarray(0, used);
  };
}
