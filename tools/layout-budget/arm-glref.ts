// Arm `glref` (g4d K3's GL positive, untimed): an independent WebGL2 rasterizer of the harness's own R6
// expectation — a 7 × 7 sample grid offset from the grader's 8 × 8, so its antialiasing differs — on a
// live default framebuffer under an empty transparent Canvas 2D sibling, both drawn in one callback.
// It must pass K3 as the Canvas 2D reference does: what it proves is the two-layer capture path and
// the grader's tolerance of other AA, never a candidate's fidelity.
import type { NetworkCanvasView } from '../../src/network/canvas.ts';
import { ANCHORS, METRICS, frameFocus, frameFull } from '../../src/network/geometry.ts';
import { expectLine } from './fidelity.mjs';

export { NETWORK_FONT } from '../../src/network/canvas.ts';

const VERTEX = `#version 300 es
uniform vec2 size;
in vec2 corner;
void main() {
  gl_Position = vec4(corner.x / size.x * 2.0 - 1.0, 1.0 - corner.y / size.y * 2.0, 0.0, 1.0);
}`;

// kind 0 = butt box a → b (half width h), 1 = triangle a b c, 2 = disk at a (radius h),
// 3 = quadratic a (control c) b as 64 equal parametric pieces, round inside, butt at both ends.
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;
uniform int kind;
uniform vec2 a;
uniform vec2 b;
uniform vec2 c;
uniform float h;
uniform vec3 colour;
out vec4 outColour;
float cross2(vec2 u, vec2 v) { return u.x * v.y - u.y * v.x; }
bool box(vec2 p, vec2 s, vec2 e, float w, bool startCap, bool endCap) {
  vec2 d = e - s;
  float l = length(d);
  vec2 u = d / l;
  float t = dot(p - s, u);
  float n = abs(cross2(u, p - s));
  if (t >= 0.0 && t <= l) return n <= w;
  if (t < 0.0) return !startCap && length(p - s) <= w;
  return !endCap && length(p - e) <= w;
}
vec2 bez(float t) { return (1.0 - t) * (1.0 - t) * a + 2.0 * (1.0 - t) * t * c + t * t * b; }
bool inside(vec2 p) {
  if (kind == 0) return box(p, a, b, h, true, true);
  if (kind == 1) {
    float d1 = cross2(b - a, p - a);
    float d2 = cross2(c - b, p - b);
    float d3 = cross2(a - c, p - c);
    return !((d1 < 0.0 || d2 < 0.0 || d3 < 0.0) && (d1 > 0.0 || d2 > 0.0 || d3 > 0.0));
  }
  if (kind == 2) return length(p - a) <= h;
  for (int i = 0; i < 64; i++) {
    if (box(p, bez(float(i) / 64.0), bez(float(i + 1) / 64.0), h, i == 0, i == 63)) return true;
  }
  return false;
}
void main() {
  vec2 corner = vec2(gl_FragCoord.x - 0.5, size.y - gl_FragCoord.y - 0.5);
  int n = 0;
  for (int i = 0; i < 7; i++)
    for (int j = 0; j < 7; j++)
      if (inside(corner + vec2((float(i) + 0.37) / 7.0, (float(j) + 0.61) / 7.0))) n += 1;
  outColour = vec4(colour, float(n) / 49.0);
}`;

type P = { x: number; y: number };
type Prim =
  | { kind: 'stroke'; a: P; b: P; h: number }
  | { kind: 'curve'; a: P; c: P; b: P; h: number }
  | { kind: 'polygon'; p: P[] }
  | { kind: 'disk'; c: P; r: number };

export const mount = (host: HTMLElement, _onSelect: (id: string) => void) => {
  const layer = () => {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    return canvas;
  };
  host.style.position = 'relative';
  const geometryCanvas = layer();
  const labelCanvas = layer();
  host.append(geometryCanvas, labelCanvas);
  const gl = geometryCanvas.getContext('webgl2', { antialias: false, stencil: true });
  const labels = labelCanvas.getContext('2d');
  if (gl === null || labels === null) throw new Error('glref: a layer has no context');
  const shader = (type: number, source: string) => {
    const s = gl.createShader(type);
    if (s === null) throw new Error('glref: no shader');
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS) !== true)
      throw new Error(`glref: ${gl.getShaderInfoLog(s) ?? 'shader failed'}`);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true)
    throw new Error(`glref: ${gl.getProgramInfoLog(program) ?? 'link failed'}`);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = {
    size: at('size'),
    kind: at('kind'),
    a: at('a'),
    b: at('b'),
    c: at('c'),
    h: at('h'),
    colour: at('colour'),
  };
  const buffer = gl.createBuffer();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const cornerAt = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(cornerAt);
  gl.vertexAttribPointer(cornerAt, 2, gl.FLOAT, false, 0, 0);

  const probe = document.createElement('canvas').getContext('2d');
  /** A CSS colour token → [r, g, b] in 0…1, through the 2D context's own parser. */
  const token = (name: string): [number, number, number] => {
    const value = getComputedStyle(host).getPropertyValue(name).trim();
    if (probe === null || value === '') throw new Error(`glref: token ${name} unset`);
    probe.fillStyle = value;
    const hex = String(probe.fillStyle);
    if (!/^#[0-9a-f]{6}$/u.test(hex))
      throw new Error(`glref: token ${name} is not opaque (${hex})`);
    return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as [
      number,
      number,
      number,
    ];
  };

  let view: NetworkCanvasView | null = null;
  let camera = { zoom: 1, pan: { x: 0, y: 0 } };
  let bounds = { min: 1, max: 1 };
  let pending = false;
  const width = () => host.clientWidth;
  const height = () => host.clientHeight;

  const draw = () => {
    pending = false;
    const ratio = devicePixelRatio;
    for (const canvas of [geometryCanvas, labelCanvas]) {
      canvas.width = Math.round(width() * ratio);
      canvas.height = Math.round(height() * ratio);
    }
    labels.clearRect(0, 0, labelCanvas.width, labelCanvas.height);
    const background = token('--surface-sunken');
    gl.viewport(0, 0, geometryCanvas.width, geometryCanvas.height);
    gl.clearColor(background[0], background[1], background[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (view === null) return;
    const { scene } = view;
    const shown = view.kind === 'full' ? null : new Set(view.lines);
    const edge = token('--graph-edge');
    const classOf = new Map(scene.network.concepts.map((n) => [n.id, n.class]));
    const filled = new Map(scene.network.classes.map((c) => [c.id, c.filled]));
    const nodes = new Map(
      view.kind === 'full'
        ? scene.layout.nodes.map((n) => [n.id, { x: n.x, y: n.y }])
        : view.nodes.map(([id, x, y]) => [id, { x, y }]),
    );
    const point = (id: string): P => {
      const n = nodes.get(id);
      if (n === undefined) throw new Error(`glref: unknown concept ${id}`);
      return { x: n.x * camera.zoom + camera.pan.x, y: n.y * camera.zoom + camera.pan.y };
    };
    const radius = (id: string) =>
      ((ANCHORS as readonly string[]).includes(id) ? METRICS.anchorDot : METRICS.dot) / 2;
    // R6: the n lines of one unordered pair take slots k − (n − 1)/2, signed in the pair's first direction.
    const pairs = new Map<string, { source: string; count: number }>();
    const lines = scene.network.lines.filter((l) => shown === null || shown.has(l.id));
    const slots = lines.map((l) => {
      const key = [l.source, l.target].sort().join('\u0000');
      const pair = pairs.get(key) ?? { source: l.source, count: 0 };
      pairs.set(key, pair);
      pair.count += 1;
      return { key, k: pair.count - 1, flip: l.source !== pair.source };
    });
    const strokes: Prim[] = [];
    const heads: Prim[] = [];
    for (const [i, l] of lines.entries()) {
      const slot = slots[i];
      const pair = slot === undefined ? undefined : pairs.get(slot.key);
      if (slot === undefined || pair === undefined) continue;
      const bend = (slot.k - (pair.count - 1) / 2) * (slot.flip ? -1 : 1);
      const line = expectLine({
        a: point(l.source),
        b: point(l.target),
        radius: radius(l.target),
        bend,
        dpr: ratio,
        lineWidth: METRICS.lineWidth,
      });
      strokes.push(line.stroke);
      heads.push(line.head);
    }
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.EQUAL, 0, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    gl.uniform2f(u.size, geometryCanvas.width, geometryCanvas.height);
    /** The quad(s) a primitive shades: one box, or one per curve piece (64, as the shader's loop). */
    const quads = (p: Prim): number[] => {
      const box = (points: P[], pad: number) => {
        const left = Math.min(...points.map((q) => q.x)) - pad;
        const right = Math.max(...points.map((q) => q.x)) + pad;
        const top = Math.min(...points.map((q) => q.y)) - pad;
        const bottom = Math.max(...points.map((q) => q.y)) + pad;
        return [left, top, right, top, left, bottom, left, bottom, right, top, right, bottom];
      };
      if (p.kind !== 'curve') {
        const points = p.kind === 'polygon' ? p.p : p.kind === 'disk' ? [p.c] : [p.a, p.b];
        return box(points, (p.kind === 'disk' ? p.r : p.kind === 'polygon' ? 0 : p.h) + 2);
      }
      const at = (t: number) => ({
        x: (1 - t) * (1 - t) * p.a.x + 2 * (1 - t) * t * p.c.x + t * t * p.b.x,
        y: (1 - t) * (1 - t) * p.a.y + 2 * (1 - t) * t * p.c.y + t * t * p.b.y,
      });
      return Array.from({ length: 64 }, (_, i) =>
        box([at(i / 64), at((i + 1) / 64)], p.h + 2),
      ).flat();
    };
    const paint = (p: Prim, colour: [number, number, number]) => {
      const corners = quads(p);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STREAM_DRAW);
      const [a = { x: 0, y: 0 }, b = { x: 0, y: 0 }, c = { x: 0, y: 0 }] =
        p.kind === 'curve'
          ? [p.a, p.b, p.c]
          : p.kind === 'polygon'
            ? p.p
            : p.kind === 'disk'
              ? [p.c]
              : [p.a, p.b];
      gl.uniform1i(u.kind, { stroke: 0, polygon: 1, disk: 2, curve: 3 }[p.kind]);
      gl.uniform2f(u.a, a.x, a.y);
      gl.uniform2f(u.b, b.x, b.y);
      gl.uniform2f(u.c, c.x, c.y);
      gl.uniform1f(u.h, p.kind === 'disk' ? p.r : p.kind === 'polygon' ? 0 : p.h);
      gl.uniform3f(u.colour, colour[0], colour[1], colour[2]);
      // A curve's piece quads overlap: the stencil lets each pixel shade once, with the whole curve's coverage.
      gl.clear(gl.STENCIL_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, corners.length / 2);
    };
    for (const p of strokes) paint(p, edge);
    for (const p of heads) paint(p, edge);
    for (const id of nodes.keys()) {
      const n = { id };
      const cls = classOf.get(n.id) ?? null;
      const fill = token(
        cls !== null && filled.get(cls) === true ? `--concept-${cls}` : '--concept-other',
      );
      const at = point(n.id);
      paint(
        { kind: 'disk', c: { x: at.x * ratio, y: at.y * ratio }, r: radius(n.id) * ratio },
        fill,
      );
    }
  };
  const schedule = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(draw);
  };
  return {
    show: (next: NetworkCanvasView) => {
      view = next;
      const canvas = { width: width(), height: height() };
      if (next.kind === 'full') {
        camera = frameFull(next.scene.layout, canvas);
        bounds = { min: camera.zoom, max: METRICS.maxZoom };
      } else {
        const sizes = new Map(next.scene.layout.nodes.map((n) => [n.id, { W: n.W, H: n.H }]));
        const block =
          next.subject === null
            ? null
            : (next.scene.layout.blocks.find((b) => b.id === next.subject) ?? null);
        camera = frameFocus(
          { subject: next.subject, nodes: next.nodes.map(([id, x, y]) => ({ id, x, y })) },
          sizes,
          block,
          canvas,
        );
        bounds = { min: 1, max: 1 };
      }
      schedule();
    },
    camera: () => ({
      ...camera,
      pan: { ...camera.pan },
      minZoom: camera.zoom,
      maxZoom: METRICS.maxZoom,
    }),
    zoomTo: (next: number, at = { x: width() / 2, y: height() / 2 }) => {
      const zoom = Math.min(bounds.max, Math.max(bounds.min, next));
      camera = {
        zoom,
        pan: {
          x: at.x - ((at.x - camera.pan.x) * zoom) / camera.zoom,
          y: at.y - ((at.y - camera.pan.y) * zoom) / camera.zoom,
        },
      };
      schedule();
    },
    destroy: () => {
      geometryCanvas.remove();
      labelCanvas.remove();
    },
  };
};
