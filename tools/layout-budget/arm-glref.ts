// Arm `glref` (g4d K3's GL positive, untimed): an independent WebGL2 rasterizer of the harness's own R6
// expectation — a 7 × 7 sample grid offset from the grader's 8 × 8, so its antialiasing differs, each
// paint group's union composited once (the grader's groups: the lines with their heads, then one per dot
// fill; a seam inside a group is no contour, k3u GI-6) — on a
// live default framebuffer under a transparent Canvas 2D sibling on which the shipped renderer paints
// its labels alone (K3c), both drawn in one callback. It must pass K3 as the Canvas 2D reference does:
// what it proves is the two-layer capture path, the label checks and the grader's tolerance of other
// AA, never a candidate's fidelity. `?fault=` plants one label defect (K3c's controls) or one gesture
// preview (K3d's): labels left at their touch-down frame, or the geometry at half resolution, while a
// pointer is down, or a cheaper frame at each pointer move that a full redraw replaces 80 ms after the
// last one; or one GL-only defect (K3e's): a head never drawn, the geometry composited into a
// framebuffer nothing shows, coincident instances dropped; or the legal positive (k3u part 5): every
// line on R6's other side, each fan mirrored across its chord.
import type { NetworkCanvasView } from '../../src/network/canvas.ts';
import { ANCHORS, METRICS } from '../../src/network/geometry.ts';
import { mountFault } from './arm-faults.ts';
import { expectLine } from './fidelity.mjs';

/**
 * K3c's label controls: a moved sheet, two labels painted in the other order, a label canvas composited
 * 1 device px aside. K3d's previews: `late-labels`, `half-res` (while a pointer is down), `preview` (no
 * heads) and `preview-res` (half resolution) at each pointer move. K3e's GL-only defects: `gpu-no-head`
 * (the head nearest the canvas centre is never drawn), `offscreen` (every group composites into a
 * framebuffer nothing ever shows), `dedup` (an instance coinciding with an earlier one is dropped). K3b's
 * legal positive: `reflect` (every line's bend negated).
 */
const GL_FAULTS = [
  'stale-labels',
  'misordered-labels',
  'shifted-labels',
  'late-labels',
  'half-res',
  'preview',
  'preview-res',
  'gpu-no-head',
  'offscreen',
  'dedup',
  'reflect',
] as const;
/** The plants the label painter itself takes (`arm-faults.ts`). */
const PAINTER_FAULTS = ['stale-labels', 'misordered-labels'] as const;

export { NETWORK_FONT } from '../../src/network/canvas.ts';

const VERTEX = `#version 300 es
uniform vec2 size;
in vec2 corner;
void main() {
  gl_Position = vec4(corner.x / size.x * 2.0 - 1.0, 1.0 - corner.y / size.y * 2.0, 0.0, 1.0);
}`;

/** Samples a device pixel holds per axis; the shaders read it through `${GRID}`. */
const GRID = 7;

// The mask pass: each texel is one sample, GRID × GRID per device pixel at offsets
// ((i + 0.37) / GRID, (j + 0.61) / GRID) from its top-left corner, set where any primitive of the group
// covers it — a union, so two primitives' shared samples count once.
// kind 0 = butt box a → b (half width h), 1 = triangle a b c, 2 = disk at a (radius h),
// 3 = quadratic a (control c) b as 64 equal parametric pieces, round at the joints, butt at both ends:
// within h of an end point nothing lies past that end's plane (a joint's round would, on pieces under h).
const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 size;
uniform int kind;
uniform vec2 a;
uniform vec2 b;
uniform vec2 c;
uniform float h;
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
bool pastEnd(vec2 p, vec2 tip) { return length(p - tip) < h && dot(p - tip, tip - c) > 0.0; }
bool inside(vec2 p) {
  if (kind == 0) return box(p, a, b, h, true, true);
  if (kind == 1) {
    float d1 = cross2(b - a, p - a);
    float d2 = cross2(c - b, p - b);
    float d3 = cross2(a - c, p - c);
    return !((d1 < 0.0 || d2 < 0.0 || d3 < 0.0) && (d1 > 0.0 || d2 > 0.0 || d3 > 0.0));
  }
  if (kind == 2) return length(p - a) <= h;
  if (pastEnd(p, a) || pastEnd(p, b)) return false;
  for (int i = 0; i < 64; i++) {
    if (box(p, bez(float(i) / 64.0), bez(float(i + 1) / 64.0), h, i == 0, i == 63)) return true;
  }
  return false;
}
void main() {
  ivec2 texel = ivec2(gl_FragCoord.xy);
  ivec2 pixel = texel / ${GRID};
  ivec2 s = texel - pixel * ${GRID};
  // Rows count up from the bottom: the pixel's top-down row is size.y - 1 - pixel.y, its sample row
  // GRID - 1 - s.y.
  vec2 corner = vec2(float(pixel.x), size.y - 1.0 - float(pixel.y));
  vec2 p = corner + vec2((float(s.x) + 0.37) / float(${GRID}), (float(${GRID} - 1 - s.y) + 0.61) / float(${GRID}));
  if (!inside(p)) discard;
  outColour = vec4(1.0);
}`;

// The resolve pass: a device pixel's coverage = its samples set in the mask / GRID², composited once.
const RESOLVE = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D mask;
uniform vec3 colour;
out vec4 outColour;
void main() {
  ivec2 base = ivec2(gl_FragCoord.xy) * ${GRID};
  float n = 0.0;
  for (int i = 0; i < ${GRID}; i++)
    for (int j = 0; j < ${GRID}; j++) n += texelFetch(mask, base + ivec2(i, j), 0).r;
  outColour = vec4(colour, n / float(${GRID * GRID}));
}`;

type P = { x: number; y: number };
type Prim =
  | { kind: 'stroke'; a: P; b: P; h: number }
  | { kind: 'curve'; a: P; c: P; b: P; h: number }
  | { kind: 'polygon'; p: P[] }
  | { kind: 'disk'; c: P; r: number };

export const mount = (host: HTMLElement, onSelect: (id: string) => void) => {
  const named = new URLSearchParams(location.search).get('fault');
  const fault = GL_FAULTS.find((f) => f === named) ?? null;
  if (named !== null && fault === null)
    throw new Error(`arm glref: unknown fault ${JSON.stringify(named)}`);
  host.style.position = 'relative';
  const geometryCanvas = document.createElement('canvas');
  geometryCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  host.append(geometryCanvas);
  const gl = geometryCanvas.getContext('webgl2', { antialias: false });
  if (gl === null) throw new Error('glref: the geometry layer has no context');
  const shader = (type: number, source: string) => {
    const s = gl.createShader(type);
    if (s === null) throw new Error('glref: no shader');
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS) !== true)
      throw new Error(`glref: ${gl.getShaderInfoLog(s) ?? 'shader failed'}`);
    return s;
  };
  /** Both programs read `corner` at location 0, so one vertex array serves them. */
  const link = (fragment: string) => {
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
    gl.bindAttribLocation(program, 0, 'corner');
    gl.linkProgram(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true)
      throw new Error(`glref: ${gl.getProgramInfoLog(program) ?? 'link failed'}`);
    return program;
  };
  const program = link(FRAGMENT);
  const resolver = link(RESOLVE);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = {
    size: at('size'),
    kind: at('kind'),
    a: at('a'),
    b: at('b'),
    c: at('c'),
    h: at('h'),
  };
  const v = {
    size: gl.getUniformLocation(resolver, 'size'),
    mask: gl.getUniformLocation(resolver, 'mask'),
    colour: gl.getUniformLocation(resolver, 'colour'),
  };
  const buffer = gl.createBuffer();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  /** The sample mask, GRID × the canvas each way: one R8 texel a sample. */
  let mask: {
    texture: WebGLTexture;
    framebuffer: WebGLFramebuffer;
    width: number;
    height: number;
  } | null = null;
  const maskOf = (w: number, h: number) => {
    if (mask !== null && mask.width === w && mask.height === h) return mask;
    if (mask !== null) {
      gl.deleteFramebuffer(mask.framebuffer);
      gl.deleteTexture(mask.texture);
    }
    const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
    const limit = Math.min(
      Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)),
      dims[0] ?? 0,
      dims[1] ?? 0,
    );
    if (w * GRID > limit || h * GRID > limit)
      throw new Error(
        `glref: a ${String(w)} × ${String(h)} canvas needs a ${String(w * GRID)} × ${String(h * GRID)} sample mask, past the GPU's ${String(limit)}`,
      );
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, w * GRID, h * GRID);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    mask = { texture, framebuffer, width: w, height: h };
    return mask;
  };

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
  let pending = false;
  /** offscreen: the framebuffer the geometry is lost in. */
  let stray: { framebuffer: WebGLFramebuffer; width: number; height: number } | null = null;
  const width = () => host.clientWidth;
  const height = () => host.clientHeight;

  // The label layer: the shipped renderer through `mountFault`, labels alone, on its own canvas after
  // the geometry canvas. Its frame requests are routed into this arm's one callback (P1 counts a graph
  // draw only when both layers drew in it): a request made while this arm calls the painter, or for
  // the draw callback learnt there, schedules the arm's frame, which draws the geometry and then calls it.
  let labelDraw: FrameRequestCallback | null = null;
  let routing = false;
  const frame = window.requestAnimationFrame.bind(window);
  const schedule = () => {
    if (pending) return;
    pending = true;
    frame(draw);
  };
  window.requestAnimationFrame = (callback) => {
    if (!routing && callback !== labelDraw) return frame(callback);
    labelDraw = callback;
    schedule();
    // No frame of the page's own: the painter only tests its handle against 0, and cancelling this one cancels nothing.
    return -1;
  };
  const routed = <T>(run: () => T): T => {
    routing = true;
    try {
      return run();
    } finally {
      routing = false;
    }
  };
  const painter = routed(() =>
    mountFault(PAINTER_FAULTS.find((f) => f === fault) ?? null, true)(host, onSelect),
  );
  const labelCanvas = host.lastElementChild;
  if (!(labelCanvas instanceof HTMLCanvasElement) || labelCanvas === geometryCanvas)
    throw new Error('glref: the label painter mounted no canvas');
  // Beside the absolute geometry canvas a static label canvas would paint under it.
  labelCanvas.style.position = 'absolute';
  labelCanvas.style.inset = '0';
  if (fault === 'shifted-labels')
    labelCanvas.style.transform = `translate(${String(1 / devicePixelRatio)}px, 0)`;
  // K3d's previews: the pointers down now (capture phase: counted before the painter's handlers run),
  // and the label layer as it stood when the first one touched down.
  let pointersHeld = 0;
  const snapshot = document.createElement('canvas');
  if (fault === 'late-labels' || fault === 'half-res') {
    host.addEventListener(
      'pointerdown',
      () => {
        if (pointersHeld === 0) {
          snapshot.width = labelCanvas.width;
          snapshot.height = labelCanvas.height;
          snapshot.getContext('2d')?.drawImage(labelCanvas, 0, 0);
        }
        pointersHeld += 1;
      },
      { capture: true },
    );
    for (const type of ['pointerup', 'pointercancel'])
      host.addEventListener(type, () => (pointersHeld = Math.max(0, pointersHeld - 1)), {
        capture: true,
      });
  }
  /** late-labels: the label layer keeps its touch-down frame while a pointer is down. */
  const stale = () => {
    const ctx = labelCanvas.getContext('2d');
    if (fault !== 'late-labels' || pointersHeld === 0 || ctx === null) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(snapshot, 0, 0);
    ctx.restore();
  };

  // preview, preview-res: the first frame after a pointer move is the cheap one; 80 ms after the last
  // move a full frame replaces it, pointers down or not.
  let moved = false;
  let refine = 0;
  if (fault === 'preview' || fault === 'preview-res')
    host.addEventListener(
      'pointermove',
      () => {
        moved = true;
        window.clearTimeout(refine);
        refine = window.setTimeout(schedule, 80);
      },
      { capture: true },
    );

  function draw(time: number) {
    pending = false;
    const cheap = moved;
    moved = false;
    geometry(cheap);
    labelDraw?.(time);
    stale();
  }
  const geometry = (cheap: boolean) => {
    // half-res, preview-res: half the device resolution, stretched to the box.
    const halved = (fault === 'half-res' && pointersHeld > 0) || (fault === 'preview-res' && cheap);
    const ratio = devicePixelRatio / (halved ? 2 : 1);
    geometryCanvas.width = Math.round(width() * ratio);
    geometryCanvas.height = Math.round(height() * ratio);
    // The camera is the painter's own: one camera for both layers, graded against the harness's prediction.
    const camera = painter.camera();
    const background = token('--surface-sunken');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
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
    const tips: P[] = [];
    // dedup: the places and paths already drawn.
    const taken = new Set<string>();
    const coincident = (key: string) => {
      if (fault !== 'dedup') return false;
      if (taken.has(key)) return true;
      taken.add(key);
      return false;
    };
    for (const [i, l] of lines.entries()) {
      const slot = slots[i];
      const pair = slot === undefined ? undefined : pairs.get(slot.key);
      if (slot === undefined || pair === undefined) continue;
      const bend =
        (slot.k - (pair.count - 1) / 2) * (slot.flip ? -1 : 1) * (fault === 'reflect' ? -1 : 1);
      if (coincident(JSON.stringify([point(l.source), point(l.target), bend]))) continue;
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
      tips.push(line.tip);
    }
    if (fault === 'gpu-no-head' && tips.length > 0) {
      const centre = { x: geometryCanvas.width / 2, y: geometryCanvas.height / 2 };
      const far = (q: P) => Math.hypot(q.x - centre.x, q.y - centre.y);
      const nearest = tips.reduce((best, q, k) => (far(q) < far(tips[best] ?? q) ? k : best), 0);
      heads.splice(nearest, 1);
    }
    if (fault === 'preview' && cheap) heads.length = 0;
    gl.bindVertexArray(vao);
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
    const rasterize = (p: Prim) => {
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
      gl.drawArrays(gl.TRIANGLES, 0, corners.length / 2);
    };
    if (fault === 'offscreen') {
      // A texture of the canvas's size that nothing ever samples: the page still sees every draw call.
      if (
        stray === null ||
        stray.width !== geometryCanvas.width ||
        stray.height !== geometryCanvas.height
      ) {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          geometryCanvas.width,
          geometryCanvas.height,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          null,
        );
        const framebuffer = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        stray = { framebuffer, width: geometryCanvas.width, height: geometryCanvas.height };
      }
    }
    const target = fault === 'offscreen' && stray !== null ? stray.framebuffer : null;
    // Every fill the scene's classes name composites whether a dot carries it or not, so a frame's
    // submission follows its instances alone (K3e's inventory).
    const fills = [
      ...new Set([
        ...scene.network.classes.filter((c) => c.filled).map((c) => `--concept-${c.id}`),
        '--concept-other',
      ]),
    ];
    const dots = new Map(fills.map((f): [string, Prim[]] => [f, []]));
    for (const id of nodes.keys()) {
      const place = point(id);
      if (coincident(`${String(place.x)},${String(place.y)}`)) continue;
      const cls = classOf.get(id) ?? null;
      const fill =
        cls !== null && filled.get(cls) === true ? `--concept-${cls}` : '--concept-other';
      dots.get(fill)?.push({
        kind: 'disk',
        c: { x: place.x * ratio, y: place.y * ratio },
        r: radius(id) * ratio,
      });
    }
    const groups = [
      { colour: edge, prims: [...strokes, ...heads] },
      ...fills.map((f) => ({ colour: token(f), prims: dots.get(f) ?? [] })),
    ];
    const sheet = maskOf(geometryCanvas.width, geometryCanvas.height);
    const whole = new Float32Array([
      0,
      0,
      geometryCanvas.width,
      0,
      0,
      geometryCanvas.height,
      0,
      geometryCanvas.height,
      geometryCanvas.width,
      0,
      geometryCanvas.width,
      geometryCanvas.height,
    ]);
    for (const group of groups) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.framebuffer);
      gl.viewport(0, 0, sheet.width * GRID, sheet.height * GRID);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.uniform2f(u.size, geometryCanvas.width, geometryCanvas.height);
      for (const p of group.prims) rasterize(p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, geometryCanvas.width, geometryCanvas.height);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.useProgram(resolver);
      gl.uniform2f(v.size, geometryCanvas.width, geometryCanvas.height);
      gl.uniform1i(v.mask, 0);
      gl.uniform3f(v.colour, group.colour[0], group.colour[1], group.colour[2]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sheet.texture);
      gl.bufferData(gl.ARRAY_BUFFER, whole, gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      // Unbound before the next group's mask pass renders into the same texture.
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  return {
    show: (next: NetworkCanvasView) => {
      routed(() => {
        painter.show(next);
      });
      view = next;
      schedule();
    },
    camera: () => painter.camera(),
    zoomTo: (next: number, at?: { readonly x: number; readonly y: number }) => {
      routed(() => {
        painter.zoomTo(next, at);
      });
      schedule();
    },
    destroy: () => {
      window.requestAnimationFrame = frame;
      geometryCanvas.remove();
      painter.destroy();
    },
  };
};
