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
//
// k3st: it draws Y1–Y4 (`g4.md` `### Line styles`) from its own arc length (`glref-styles.ts`), each paint
// group rasterized in one call, each line's styled primitives kept per shape and moved by a pan.
//
// Fixture `glsheet` (k3s, `mountSheet`): the same geometry, its labels painted on a 2D sheet that each
// callback uploads into a texture and composites last (`texelFetch` 1:1, premultiplied upload, ONE /
// ONE_MINUS_SRC_ALPHA, alpha kept 1) — one visible canvas. The painter's canvas sits in the host at opacity 0
// (gestures and pointer log real), or with `?sheet=detached` in a container of the host's size off the host
// (still views alone). `?fault=` plants one of `SHEET_FAULTS`.
import type { NetworkCanvasView } from '../../src/network/canvas.ts';
import { ANCHORS, METRICS } from '../../src/network/geometry.ts';
import { mountFault } from './arm-faults.ts';
import { expectLine } from './fidelity.mjs';
import { HIGHLIGHT_WIDTH, KINDS, type P, type Prim, styledLine } from './glref-styles.ts';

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
/**
 * k3s's sheet controls (`.agent/contracts/k3s.md` S6): a shifted copy uploaded (`decoy`), a sheet 1 px narrow
 * (`size`), the touch-down sheet uploaded while a pointer is down (`late`), the painter's own two plants;
 * the composite shifted a texel, unflipped, resampled a quarter texel with linear filtering, uploaded
 * unpremultiplied, decoded as sRGB, or lifting every pixel 3 codes (`tint`); uploaded and never composited,
 * composited into a framebuffer nothing shows, composited before the geometry, a 1 px clear after it,
 * uploaded once (`cached`), a pixel upload into its texture after it (`overwrite`), the first callback after
 * a move sampling the previous upload (`first-stale`); one device px of geometry under opaque label ink
 * (`hidden`). Round 2 (scientist-11 A2, A4), one per record path: the upload and composite run outside any
 * frame callback (`outside`); a 1 px clear outside any callback after the frame (`outside-write`); the
 * composite's viewport 1 px narrow (`viewport`); the geometry canvas backed 1 px narrow (`backing`); the
 * composite program also sampling a second texture, at weight 0 (`two-sources`); the sheet uploaded from an
 * OffscreenCanvas (`offscreen-upload`); the sheet's texture kept attached to a framebuffer and cleared there
 * 1 px after each upload (`attached`); a 1 px `clearBufferfv` after the composite (`clearbuffer`); storage
 * allocated, then a sheet 1 px narrow sub-uploaded at the origin (`partial`).
 */
const SHEET_FAULTS = [
  'decoy',
  'size',
  'late',
  'stale-labels',
  'misordered-labels',
  'shift',
  'flip',
  'resample',
  'straight',
  'colour',
  'tint',
  'none',
  'offscreen',
  'under',
  'cleared',
  'cached',
  'overwrite',
  'first-stale',
  'hidden',
  'outside',
  'outside-write',
  'viewport',
  'backing',
  'two-sources',
  'offscreen-upload',
  'attached',
  'clearbuffer',
  'partial',
  'blank-preview',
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
// covers it — a union, so two primitives' shared samples count once. A group rasterizes in one call: each
// primitive's quads carry its shape as flat attributes (a styled full view holds tens of thousands).
// kind 0 = butt box a → b (half width h), 1 = triangle a b c, 2 = disk at a (radius h),
// 3 = quadratic a (control c) b as 64 equal parametric pieces, round at the joints, butt at both ends:
// within h of an end point nothing lies past that end's plane (a joint's round would, on pieces under h);
// 4 = the union of the quadratic's normal segments ±h over [t0, t1] (k3st Y1's curved dash run), exact:
// p lies on the normal at t iff g(t) = (p − P(t))·P′(t) / 2 = 0, a cubic, which g′'s roots split into
// monotone pieces of one root each, found by bisection — no plane cuts the union, so a run that folds
// back past its own end keeps that ink.
const PRIM_VERTEX = `#version 300 es
uniform vec2 size;
in vec2 corner;
in float shape;
in vec2 pa;
in vec2 pb;
in vec2 pc;
in vec3 extent;
flat out int kind;
flat out vec2 a;
flat out vec2 b;
flat out vec2 c;
flat out float h;
flat out float t0;
flat out float t1;
void main() {
  kind = int(shape + 0.5);
  a = pa;
  b = pb;
  c = pc;
  h = extent.x;
  t0 = extent.y;
  t1 = extent.z;
  gl_Position = vec4(corner.x / size.x * 2.0 - 1.0, 1.0 - corner.y / size.y * 2.0, 0.0, 1.0);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 size;
flat in int kind;
flat in vec2 a;
flat in vec2 b;
flat in vec2 c;
flat in float h;
flat in float t0;
flat in float t1;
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
// d = p − a, A = c − a, B = a − 2c + b: P(t) − a = t (2A + tB), P′(t) / 2 = A + tB.
float foot(vec2 d, vec2 A, vec2 B, float t) { return dot(d - t * (2.0 * A + t * B), A + t * B); }
bool reaches(vec2 d, vec2 A, vec2 B, float t) {
  vec2 q = d - t * (2.0 * A + t * B);
  return dot(q, q) <= h * h;
}
bool sweep(vec2 p) {
  vec2 A = c - a;
  vec2 B = a - 2.0 * c + b;
  vec2 d = p - a;
  // g′(t) = 0 ⇔ 3 B·B t² + 6 A·B t + 2 A·A − d·B = 0.
  float qa = 3.0 * dot(B, B);
  float qb = 6.0 * dot(A, B);
  float qc = 2.0 * dot(A, A) - dot(d, B);
  float r1 = t1;
  float r2 = t1;
  if (qa == 0.0) {
    if (qb != 0.0) r1 = -qc / qb;
  } else {
    float disc = qb * qb - 4.0 * qa * qc;
    if (disc >= 0.0) {
      float q = -0.5 * (qb + (qb < 0.0 ? -1.0 : 1.0) * sqrt(disc));
      r1 = q / qa;
      r2 = q != 0.0 ? qc / q : r1;
    }
  }
  float cut[4];
  cut[0] = t0;
  cut[1] = clamp(min(r1, r2), t0, t1);
  cut[2] = clamp(max(r1, r2), t0, t1);
  cut[3] = t1;
  for (int i = 0; i < 3; i++) {
    float u = cut[i];
    float v = cut[i + 1];
    float gu = foot(d, A, B, u);
    float gv = foot(d, A, B, v);
    if ((gu == 0.0 && reaches(d, A, B, u)) || (gv == 0.0 && reaches(d, A, B, v))) return true;
    if ((gu < 0.0) == (gv < 0.0)) continue;
    for (int k = 0; k < 32; k++) {
      float m = 0.5 * (u + v);
      if ((foot(d, A, B, m) < 0.0) == (gu < 0.0)) u = m;
      else v = m;
    }
    if (reaches(d, A, B, u) || reaches(d, A, B, v)) return true;
  }
  return false;
}
bool inside(vec2 p) {
  if (kind == 0) return box(p, a, b, h, true, true);
  if (kind == 1) {
    float d1 = cross2(b - a, p - a);
    float d2 = cross2(c - b, p - b);
    float d3 = cross2(a - c, p - c);
    return !((d1 < 0.0 || d2 < 0.0 || d3 < 0.0) && (d1 > 0.0 || d2 > 0.0 || d3 > 0.0));
  }
  if (kind == 2) return length(p - a) <= h;
  if (kind == 4) return sweep(p);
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

// The label composite: the sheet's texel under each device pixel (rows uploaded top-down, so the texel row
// is the pixel's top-down row), its premultiplied colour composited once. `shift`, `flip`, `resample` and
// `lift` are the sheet controls' plants, all zero in a clean draw.
const COMPOSITE = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D sheet;
uniform ivec2 shift;
uniform int flip;
uniform int resample;
uniform float lift;
out vec4 outColour;
void main() {
  ivec2 size = textureSize(sheet, 0);
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 t = ivec2(p.x, flip == 1 ? p.y : size.y - 1 - p.y) - shift;
  vec4 c = resample == 1
    ? texture(sheet, (vec2(t) + 0.75) / vec2(size))
    : texelFetch(sheet, t, 0);
  outColour = vec4(c.rgb + lift, c.a);
}`;
/** two-sources (glsheet): the composite also samples a second texture, weighted 0 so the picture stays. */
const COMPOSITE_TWO = COMPOSITE.replace(
  'uniform float lift;',
  'uniform float lift;\nuniform highp sampler2D extra;\nuniform float weight;',
).replace(
  'outColour = vec4(c.rgb + lift, c.a);',
  'outColour = vec4(c.rgb + lift, c.a) + weight * texelFetch(extra, ivec2(0), 0);',
);

/** The mask program's vertex attributes in location order, with their float counts: kind, a, b, c, (h, t0, t1). */
const PRIM_ATTRIBUTES = [
  ['corner', 2],
  ['shape', 1],
  ['pa', 2],
  ['pb', 2],
  ['pc', 2],
  ['extent', 3],
] as const;
const STRIDE = PRIM_ATTRIBUTES.reduce((n, [, size]) => n + size, 0);
/** The quads a sweep shades: its run in quarters, each boxed with its own blossom control. */
const SWEEP_PIECES = 4;

type Quadratic = { a: P; c: P; b: P };
const bezier = (q: Quadratic, t: number): P => ({
  x: (1 - t) * (1 - t) * q.a.x + 2 * (1 - t) * t * q.c.x + t * t * q.b.x,
  y: (1 - t) * (1 - t) * q.a.y + 2 * (1 - t) * t * q.c.y + t * t * q.b.y,
});
/** The control point of q's stretch over [u, v]. */
const blossom = (q: Quadratic, u: number, v: number): P => {
  const m = (1 - u) * v + u * (1 - v);
  return {
    x: (1 - u) * (1 - v) * q.a.x + m * q.c.x + u * v * q.b.x,
    y: (1 - u) * (1 - v) * q.a.y + m * q.c.y + u * v * q.b.y,
  };
};
const shifted = (p: Prim, dx: number, dy: number): Prim => {
  const m = (q: P): P => ({ x: q.x + dx, y: q.y + dy });
  switch (p.kind) {
    case 'stroke':
      return { ...p, a: m(p.a), b: m(p.b) };
    case 'curve':
    case 'sweep':
      return { ...p, a: m(p.a), c: m(p.c), b: m(p.b) };
    case 'polygon':
      return { kind: 'polygon', p: p.p.map(m) };
    case 'disk':
      return { ...p, c: m(p.c) };
  }
};
/** A copy of prims moved by (dx, dy) device px. */
const movedBy = (prims: readonly Prim[], dx: number, dy: number) =>
  dx === 0 && dy === 0 ? [...prims] : prims.map((p) => shifted(p, dx, dy));
const quadsOf = (p: Prim) => (p.kind === 'curve' ? 64 : p.kind === 'sweep' ? SWEEP_PIECES : 1);
/**
 * A group's mask-pass vertices: the quads each primitive shades (one box, or one per curve piece as the
 * shader's loop, or per sweep quarter), six vertices a quad, each the corner then the primitive's shape.
 */
const packed = (prims: readonly Prim[]) => {
  const out = new Float32Array(prims.reduce((n, p) => n + quadsOf(p), 0) * 6 * STRIDE);
  let n = 0;
  const quad = (points: readonly P[], pad: number, shape: readonly number[]) => {
    const xs = points.map((q) => q.x);
    const ys = points.map((q) => q.y);
    const [l, r] = [Math.min(...xs) - pad, Math.max(...xs) + pad];
    const [t, b] = [Math.min(...ys) - pad, Math.max(...ys) + pad];
    for (const [x, y] of [
      [l, t],
      [r, t],
      [l, b],
      [l, b],
      [r, t],
      [r, b],
    ] as const) {
      out[n++] = x;
      out[n++] = y;
      for (const s of shape) out[n++] = s;
    }
  };
  for (const p of prims) {
    if (p.kind === 'stroke')
      quad([p.a, p.b], p.h + 2, [0, p.a.x, p.a.y, p.b.x, p.b.y, 0, 0, p.h, 0, 0]);
    else if (p.kind === 'polygon') {
      const [a, b, c] = p.p;
      if (p.p.length !== 3 || a === undefined || b === undefined || c === undefined)
        throw new Error(`glref: a polygon of ${String(p.p.length)} corners`);
      quad(p.p, 2, [1, a.x, a.y, b.x, b.y, c.x, c.y, 0, 0, 0]);
    } else if (p.kind === 'disk') quad([p.c], p.r + 2, [2, p.c.x, p.c.y, 0, 0, 0, 0, p.r, 0, 0]);
    else if (p.kind === 'curve') {
      const shape = [3, p.a.x, p.a.y, p.b.x, p.b.y, p.c.x, p.c.y, p.h, 0, 1];
      for (let i = 0; i < 64; i++)
        quad([bezier(p, i / 64), bezier(p, (i + 1) / 64)], p.h + 2, shape);
    } else {
      // The run's own stretch of P: over [0, 1] its normal segments are P's over [t0, t1], in small coordinates.
      const sub = { a: bezier(p, p.t0), c: blossom(p, p.t0, p.t1), b: bezier(p, p.t1) };
      const shape = [4, sub.a.x, sub.a.y, sub.b.x, sub.b.y, sub.c.x, sub.c.y, p.h, 0, 1];
      for (let i = 0; i < SWEEP_PIECES; i++) {
        const [u, v] = [i / SWEEP_PIECES, (i + 1) / SWEEP_PIECES];
        quad([bezier(sub, u), blossom(sub, u, v), bezier(sub, v)], p.h + 2, shape);
      }
    }
  }
  return out;
};

const mountWith =
  (sheet: 'host' | 'detached' | null) => (host: HTMLElement, onSelect: (id: string) => void) => {
    const named = new URLSearchParams(location.search).get('fault');
    const plant =
      (sheet === null ? GL_FAULTS : SHEET_FAULTS).find((f: string) => f === named) ?? null;
    if (named !== null && plant === null)
      throw new Error(
        `arm ${sheet === null ? 'glref' : 'glsheet'}: unknown fault ${JSON.stringify(named)}`,
      );
    // The geometry's and the painter's plants are glref's; the sheet's are glsheet's.
    const fault = sheet === null ? (plant as (typeof GL_FAULTS)[number] | null) : null;
    const sheetFault = sheet === null ? null : (plant as (typeof SHEET_FAULTS)[number] | null);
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
    /** Every program reads `corner` at location 0; the mask program also its primitive's shape. */
    const link = (
      fragment: string,
      vertex = VERTEX,
      attributes: readonly string[] = ['corner'],
    ) => {
      const program = gl.createProgram();
      gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
      for (const [i, name] of attributes.entries()) gl.bindAttribLocation(program, i, name);
      gl.linkProgram(program);
      if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true)
        throw new Error(`glref: ${gl.getProgramInfoLog(program) ?? 'link failed'}`);
      return program;
    };
    const program = link(
      FRAGMENT,
      PRIM_VERTEX,
      PRIM_ATTRIBUTES.map(([name]) => name),
    );
    const resolver = link(RESOLVE);
    const sizeAt = gl.getUniformLocation(program, 'size');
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
    const primBuffer = gl.createBuffer();
    const primVao = gl.createVertexArray();
    gl.bindVertexArray(primVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, primBuffer);
    let offset = 0;
    for (const [i, [, size]] of PRIM_ATTRIBUTES.entries()) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
      offset += size;
    }
    gl.bindVertexArray(vao);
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
    /** Y3: the highlighted line ids; `show` clears them. */
    let highlighted: ReadonlySet<string> | null = null;
    /** Y4: the kinds the full view draws (null = every kind), held across its `show`s. */
    let kindsOn: ReadonlySet<string> | null = null;
    /** Each line's styled primitives for one shape (ends, zoom, DPR, slot, kind, highlight), and their scene. */
    const styled = new Map<string, { key: string; at: P; prims: Prim[] }>();
    let styledScene: unknown = null;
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
    // glsheet's detached painter: a container of the host's size, off the host and off the screen.
    const shelf = sheet === 'detached' ? document.createElement('div') : null;
    if (shelf !== null) {
      const fit = () => {
        Object.assign(shelf.style, {
          position: 'fixed',
          left: '-100000px',
          top: '0',
          width: `${String(host.clientWidth)}px`,
          height: `${String(host.clientHeight)}px`,
        });
      };
      fit();
      new ResizeObserver(fit).observe(host);
      document.body.append(shelf);
    }
    const painter = routed(() =>
      mountFault(PAINTER_FAULTS.find((f) => f === plant) ?? null, true)(shelf ?? host, onSelect),
    );
    const labelCanvas = (shelf ?? host).lastElementChild;
    if (!(labelCanvas instanceof HTMLCanvasElement) || labelCanvas === geometryCanvas)
      throw new Error('glref: the label painter mounted no canvas');
    // glsheet: the painter's canvas stays in the host for its gestures, never on the screen.
    if (sheet === 'host') labelCanvas.style.opacity = '0';
    // Beside the absolute geometry canvas a static label canvas would paint under it.
    labelCanvas.style.position = 'absolute';
    labelCanvas.style.inset = '0';
    if (fault === 'shifted-labels')
      labelCanvas.style.transform = `translate(${String(1 / devicePixelRatio)}px, 0)`;
    // K3d's previews: the pointers down now (capture phase: counted before the painter's handlers run),
    // and the label layer as it stood when the first one touched down.
    let pointersHeld = 0;
    const snapshot = document.createElement('canvas');
    if (fault === 'late-labels' || fault === 'half-res' || sheetFault === 'late') {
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
      if ((fault !== 'late-labels' && sheetFault !== 'late') || pointersHeld === 0 || ctx === null)
        return;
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
    /** The views shown so far: the page's open shows the first. */
    let shows = 0;
    if (
      fault === 'preview' ||
      fault === 'preview-res' ||
      sheetFault === 'first-stale' ||
      sheetFault === 'blank-preview'
    )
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
      // blank-preview: the first callback after a move only clears the canvas through clearBufferfv; the
      // full frame follows 80 ms later.
      if (sheetFault === 'blank-preview' && cheap) {
        blank();
        return;
      }
      if (sheetFault === 'under') {
        labelDraw?.(time);
        composite(cheap);
        geometry(cheap);
        return;
      }
      geometry(cheap);
      labelDraw?.(time);
      stale();
      if (sheet === null) return;
      hide();
      if (sheetFault === 'outside') {
        window.setTimeout(() => {
          composite(cheap);
        }, 0);
        return;
      }
      composite(cheap);
      if (sheetFault === 'outside-write') window.setTimeout(smear, 0);
    }
    const geometry = (cheap: boolean) => {
      // half-res, preview-res: half the device resolution, stretched to the box.
      const halved =
        (fault === 'half-res' && pointersHeld > 0) || (fault === 'preview-res' && cheap);
      const ratio = devicePixelRatio / (halved ? 2 : 1);
      // backing: from the first commanded view on (the open shows one), so the page's open checks read a sound
      // canvas and the transfer reading grades the plant (scientist-11 r2 A4).
      geometryCanvas.width =
        Math.round(width() * ratio) - (sheetFault === 'backing' && shows >= 2 ? 1 : 0);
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
      const classOf = new Map(scene.network.concepts.map((n) => [n.id, n.class]));
      const filled = new Map(scene.network.classes.map((c) => [c.id, c.filled]));
      const nodes = new Map(
        view.kind === 'full'
          ? scene.layout.nodes.map((n) => [n.id, { x: n.x, y: n.y }])
          : view.nodes.map(([id, x, y]) => [id, { x, y }]),
      );
      const place = (id: string): P => {
        const n = nodes.get(id);
        if (n === undefined) throw new Error(`glref: unknown concept ${id}`);
        return n;
      };
      const point = (id: string): P => {
        const n = place(id);
        return { x: n.x * camera.zoom + camera.pan.x, y: n.y * camera.zoom + camera.pan.y };
      };
      const radius = (id: string) =>
        ((ANCHORS as readonly string[]).includes(id) ? METRICS.anchorDot : METRICS.dot) / 2;
      // U3 (`src/network/strokes.ts` `fanOffsets`): the drawn lines in commanded order — the full view's after
      // the kind filter (Y4), a focus view's as its `show` names them — the k-th of a pair's n at k − (n − 1)/2,
      // signed by the pair's layout order.
      const order = new Map(scene.layout.nodes.map((n, i) => [n.id, i]));
      const rank = (id: string) => {
        const i = order.get(id);
        if (i === undefined) throw new Error(`glref: unknown concept ${id}`);
        return i;
      };
      const byId = new Map(scene.network.lines.map((l) => [l.id, l]));
      const lines =
        view.kind === 'full'
          ? scene.network.lines.filter((l) => kindsOn === null || kindsOn.has(l.kind))
          : view.lines.map((id) => {
              const l = byId.get(id);
              if (l === undefined) throw new Error(`glref: unknown line ${id}`);
              return l;
            });
      const fans = new Map<string, number[]>();
      for (const [i, l] of lines.entries()) {
        const [s, t] = [rank(l.source), rank(l.target)];
        const key = s < t ? `${String(s)} ${String(t)}` : `${String(t)} ${String(s)}`;
        const members = fans.get(key);
        if (members === undefined) fans.set(key, [i]);
        else members.push(i);
      }
      const bends = new Float64Array(lines.length);
      for (const members of fans.values())
        for (const [k, i] of members.entries()) {
          const l = lines[i];
          if (l === undefined) continue;
          bends[i] =
            (k - (members.length - 1) / 2) *
            (rank(l.source) < rank(l.target) ? 1 : -1) *
            (fault === 'reflect' ? -1 : 1);
        }
      if (styledScene !== scene) {
        styledScene = scene;
        styled.clear();
      }
      const W = geometryCanvas.width;
      const H = geometryCanvas.height;
      // dedup: the places and paths already drawn.
      const taken = new Set<string>();
      const coincident = (key: string) => {
        if (fault !== 'dedup') return false;
        if (taken.has(key)) return true;
        taken.add(key);
        return false;
      };
      const drawn: { lit: boolean; prims: Prim[]; head: Prim | null; tip: P }[] = [];
      for (const [i, l] of lines.entries()) {
        const bend = bends[i] ?? 0;
        const [a, b] = [point(l.source), point(l.target)];
        if (coincident(JSON.stringify([a, b, bend]))) continue;
        const lit = highlighted?.has(l.id) === true;
        const r6 = expectLine({
          a,
          b,
          radius: radius(l.target),
          bend,
          dpr: ratio,
          lineWidth: lit ? HIGHLIGHT_WIDTH : METRICS.lineWidth,
        });
        // A line whose hull, strike reach and head miss the canvas adds nothing to it.
        const [stroke, cap] = [r6.stroke as Prim, r6.head as Prim];
        const hull = [
          ...(stroke.kind === 'curve'
            ? [stroke.a, stroke.c, stroke.b]
            : stroke.kind === 'stroke'
              ? [stroke.a, stroke.b]
              : []),
          ...(cap.kind === 'polygon' ? cap.p : []),
        ];
        const reach = (4 + (lit ? HIGHLIGHT_WIDTH : METRICS.lineWidth)) * ratio + 2;
        if (
          Math.max(...hull.map((q) => q.x)) < -reach ||
          Math.min(...hull.map((q) => q.x)) > W + reach ||
          Math.max(...hull.map((q) => q.y)) < -reach ||
          Math.min(...hull.map((q) => q.y)) > H + reach
        )
          continue;
        const [na, nb] = [place(l.source), place(l.target)];
        const key = JSON.stringify([
          na,
          nb,
          camera.zoom,
          ratio,
          bend,
          radius(l.target),
          l.kind,
          l.superseded,
          lit,
        ]);
        let entry = styled.get(l.id);
        if (entry?.key !== key) {
          entry = {
            key,
            at: a,
            prims: styledLine(
              {
                a,
                b,
                radius: radius(l.target),
                bend,
                kind: l.kind,
                superseded: l.superseded,
                highlighted: lit,
              },
              ratio,
              METRICS.lineWidth,
            ),
          };
          styled.set(l.id, entry);
        }
        const prims = movedBy(entry.prims, (a.x - entry.at.x) * ratio, (a.y - entry.at.y) * ratio);
        const head = prims.pop() ?? null;
        drawn.push({ lit, prims, head, tip: r6.tip });
      }
      if (fault === 'gpu-no-head' && drawn.length > 0) {
        const centre = { x: W / 2, y: H / 2 };
        const far = (q: P) => Math.hypot(q.x - centre.x, q.y - centre.y);
        const nearest = drawn.reduce(
          (best, d) => (far(d.tip) < far(best.tip) ? d : best),
          drawn[0] as (typeof drawn)[number],
        );
        nearest.head = null;
      }
      const headless = fault === 'preview' && cheap;
      const lineGroup = (lit: boolean): Prim[] =>
        drawn
          .filter((d) => d.lit === lit)
          .flatMap((d) => (headless || d.head === null ? d.prims : [...d.prims, d.head]));
      if (fault === 'offscreen') {
        // A texture of the canvas's size that nothing ever samples: the page still sees every draw call.
        if (stray === null || stray.width !== W || stray.height !== H) {
          const texture = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          const framebuffer = gl.createFramebuffer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
          stray = { framebuffer, width: W, height: H };
        }
      }
      const target = fault === 'offscreen' && stray !== null ? stray.framebuffer : null;
      // Every fill the scene's classes name composites whether a dot carries it or not, and so does the
      // highlight group, so a frame's submission follows its instances alone (K3e's inventory).
      const fills = [
        ...new Set([
          ...scene.network.classes.filter((c) => c.filled).map((c) => `--concept-${c.id}`),
          '--concept-other',
        ]),
      ];
      const dots = new Map(fills.map((f): [string, Prim[]] => [f, []]));
      for (const id of nodes.keys()) {
        const at = point(id);
        if (coincident(`${String(at.x)},${String(at.y)}`)) continue;
        const cls = classOf.get(id) ?? null;
        const fill =
          cls !== null && filled.get(cls) === true ? `--concept-${cls}` : '--concept-other';
        dots.get(fill)?.push({
          kind: 'disk',
          c: { x: at.x * ratio, y: at.y * ratio },
          r: radius(id) * ratio,
        });
      }
      // k3st order (`g4.md` `### Line styles`): the unhighlighted lines, then the highlighted ones, then the dots.
      const groups = [
        { colour: token('--graph-edge'), prims: lineGroup(false) },
        { colour: token('--graph-highlight'), prims: lineGroup(true) },
        ...fills.map((f) => ({ colour: token(f), prims: dots.get(f) ?? [] })),
      ];
      const sheet = maskOf(W, H);
      const whole = new Float32Array([0, 0, W, 0, 0, H, 0, H, W, 0, W, H]);
      for (const group of groups) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.framebuffer);
        gl.viewport(0, 0, sheet.width * GRID, sheet.height * GRID);
        gl.disable(gl.BLEND);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        const data = packed(group.prims);
        if (data.length > 0) {
          gl.useProgram(program);
          gl.uniform2f(sizeAt, W, H);
          gl.bindVertexArray(primVao);
          gl.bindBuffer(gl.ARRAY_BUFFER, primBuffer);
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
          gl.drawArrays(gl.TRIANGLES, 0, data.length / STRIDE);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.viewport(0, 0, W, H);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        gl.useProgram(resolver);
        gl.uniform2f(v.size, W, H);
        gl.uniform1i(v.mask, 0);
        gl.uniform3f(v.colour, group.colour[0], group.colour[1], group.colour[2]);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, sheet.texture);
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, whole, gl.STREAM_DRAW);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        // Unbound before the next group's mask pass renders into the same texture.
        gl.bindTexture(gl.TEXTURE_2D, null);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
    // glsheet: the sheet's texture and its composite program.
    const compositor =
      sheet === null ? null : link(sheetFault === 'two-sources' ? COMPOSITE_TWO : COMPOSITE);
    const sheetTexture = sheet === null ? null : gl.createTexture();
    /** two-sources: the second texture the composite samples. */
    const extraTexture = sheetFault === 'two-sources' ? gl.createTexture() : null;
    if (extraTexture !== null) {
      gl.bindTexture(gl.TEXTURE_2D, extraTexture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(4),
      );
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    /** attached: the framebuffer the sheet's texture stays attached to. */
    let sheetTarget: WebGLFramebuffer | null = null;
    /** offscreen (glsheet): the framebuffer the sheet is lost in. */
    let lost: { framebuffer: WebGLFramebuffer; width: number; height: number } | null = null;
    let uploaded = false;
    const scratch = document.createElement('canvas');
    /** decoy, size: a copy of the painter's sheet, moved 1 device px right or cut 1 px narrow. */
    const copy = (dx: number, narrow: number) => {
      scratch.width = labelCanvas.width - narrow;
      scratch.height = labelCanvas.height;
      const ctx = scratch.getContext('2d');
      if (ctx === null) throw new Error('glsheet: no scratch context');
      ctx.clearRect(0, 0, scratch.width, scratch.height);
      ctx.drawImage(labelCanvas, dx, 0);
      return scratch;
    };
    const composite = (cheap: boolean) => {
      if (compositor === null) return;
      const w = geometryCanvas.width;
      const h = geometryCanvas.height;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sheetTexture);
      const skip = (sheetFault === 'cached' && uploaded) || (sheetFault === 'first-stale' && cheap);
      if (!skip) {
        const source =
          sheetFault === 'decoy' ? copy(1, 0) : sheetFault === 'size' ? copy(0, 1) : labelCanvas;
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, sheetFault !== 'straight');
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        if (sheetFault === 'partial') {
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA8,
            labelCanvas.width,
            labelCanvas.height,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            null,
          );
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, copy(0, 1));
        } else if (sheetFault === 'offscreen-upload') {
          const off = new OffscreenCanvas(labelCanvas.width, labelCanvas.height);
          off.getContext('2d')?.drawImage(labelCanvas, 0, 0);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, off);
        } else
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            sheetFault === 'colour' ? gl.SRGB8_ALPHA8 : gl.RGBA8,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            source,
          );
        const filter = sheetFault === 'resample' ? gl.LINEAR : gl.NEAREST;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (sheetFault === 'overwrite')
          gl.texSubImage2D(
            gl.TEXTURE_2D,
            0,
            0,
            0,
            1,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            new Uint8Array(4),
          );
        if (sheetFault === 'attached') {
          if (sheetTarget === null) {
            sheetTarget = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, sheetTarget);
            gl.framebufferTexture2D(
              gl.FRAMEBUFFER,
              gl.COLOR_ATTACHMENT0,
              gl.TEXTURE_2D,
              sheetTexture,
              0,
            );
          } else gl.bindFramebuffer(gl.FRAMEBUFFER, sheetTarget);
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(0, 0, 1, 1);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.disable(gl.SCISSOR_TEST);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }
        uploaded = true;
      }
      if (sheetFault === 'none') {
        gl.bindTexture(gl.TEXTURE_2D, null);
        return;
      }
      let target: WebGLFramebuffer | null = null;
      if (sheetFault === 'offscreen') {
        if (lost === null || lost.width !== w || lost.height !== h) {
          const texture = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          const framebuffer = gl.createFramebuffer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
          lost = { framebuffer, width: w, height: h };
          gl.bindTexture(gl.TEXTURE_2D, sheetTexture);
        }
        target = lost.framebuffer;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, sheetFault === 'viewport' ? w - 1 : w, h);
      gl.useProgram(compositor);
      if (extraTexture !== null) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, extraTexture);
        gl.uniform1i(gl.getUniformLocation(compositor, 'extra'), 1);
        gl.uniform1f(gl.getUniformLocation(compositor, 'weight'), 0);
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.uniform2f(gl.getUniformLocation(compositor, 'size'), w, h);
      gl.uniform1i(gl.getUniformLocation(compositor, 'sheet'), 0);
      gl.uniform2i(gl.getUniformLocation(compositor, 'shift'), sheetFault === 'shift' ? 1 : 0, 0);
      gl.uniform1i(gl.getUniformLocation(compositor, 'flip'), sheetFault === 'flip' ? 1 : 0);
      gl.uniform1i(
        gl.getUniformLocation(compositor, 'resample'),
        sheetFault === 'resample' ? 1 : 0,
      );
      gl.uniform1f(gl.getUniformLocation(compositor, 'lift'), sheetFault === 'tint' ? 3 / 255 : 0);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([0, 0, w, 0, 0, h, 0, h, w, 0, w, h]),
        gl.STREAM_DRAW,
      );
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bindTexture(gl.TEXTURE_2D, null);
      if (extraTexture !== null) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (sheetFault === 'clearbuffer') {
        const background = token('--surface-sunken');
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, h - 1, 1, 1);
        gl.clearBufferfv(gl.COLOR, 0, [background[0], background[1], background[2], 1]);
        gl.disable(gl.SCISSOR_TEST);
      }
      if (sheetFault === 'cleared') {
        // One device px at the top-left corner, cleared to the background after the composite.
        const background = token('--surface-sunken');
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, h - 1, 1, 1);
        gl.clearColor(background[0], background[1], background[2], 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.disable(gl.SCISSOR_TEST);
      }
    };
    /**
     * hidden (glsheet): one device px of edge colour planted on the geometry where the sheet's ink is opaque
     * and the geometry within 2 px is background alone — the first such pixel in reading order; none, no plant.
     */
    /** blank-preview: the whole canvas cleared to the background through clearBufferfv alone. */
    const blank = () => {
      const background = token('--surface-sunken');
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearBufferfv(gl.COLOR, 0, [background[0], background[1], background[2], 1]);
    };
    /** outside-write: a 1 px clear to the background, run outside any frame callback. */
    const smear = () => {
      const background = token('--surface-sunken');
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, 1, 1);
      gl.clearColor(background[0], background[1], background[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.SCISSOR_TEST);
    };
    /** Where `hidden` planted in this frame, top-down device px; null when no pixel qualified. */
    const planted = (at: { x: number; y: number } | null) => {
      (window as unknown as { __k3sPlant?: { x: number; y: number } | null }).__k3sPlant = at;
    };
    const hide = () => {
      if (sheetFault !== 'hidden') return;
      planted(null);
      const w = geometryCanvas.width;
      const h = geometryCanvas.height;
      const ink = copy(0, 0).getContext('2d', { willReadFrequently: true });
      if (ink === null) return;
      const alpha = ink.getImageData(0, 0, w, h).data;
      const drawn = new Uint8Array(w * h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, drawn);
      const bg = token('--surface-sunken').map((c) => Math.round(c * 255));
      /** The geometry's pixel at top-down (x, y) is background. */
      const plain = (x: number, y: number) => {
        const k = 4 * ((h - 1 - y) * w + x);
        return drawn[k] === bg[0] && drawn[k + 1] === bg[1] && drawn[k + 2] === bg[2];
      };
      for (let y = 2; y < h - 2; y++)
        for (let x = 2; x < w - 2; x++) {
          if (alpha[4 * (y * w + x) + 3] !== 255) continue;
          let clear = true;
          for (let dy = -2; dy <= 2 && clear; dy++)
            for (let dx = -2; dx <= 2 && clear; dx++) clear = plain(x + dx, y + dy);
          if (!clear) continue;
          const edge = token('--graph-edge');
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(x, h - 1 - y, 1, 1);
          gl.clearColor(edge[0], edge[1], edge[2], 1);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.disable(gl.SCISSOR_TEST);
          planted({ x, y });
          return;
        }
    };
    return {
      show: (next: NetworkCanvasView) => {
        shows += 1;
        highlighted = null;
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
      /** Y3: ids validated as one array against the view's lines (the full view's whole set, `kinds` aside). */
      highlight: (ids: unknown) => {
        if (ids !== null) {
          if (!Array.isArray(ids))
            throw new TypeError('glref: highlight takes an array of line ids or null');
          const known = new Set<unknown>(
            view === null
              ? []
              : view.kind === 'full'
                ? view.scene.network.lines.map((l) => l.id)
                : view.lines,
          );
          const unknown: unknown = ids.find((id) => !known.has(id));
          if (unknown !== undefined)
            throw new Error(
              `glref: highlight names no line of the view: ${JSON.stringify(unknown)}`,
            );
        }
        highlighted = ids === null ? null : new Set(ids as string[]);
        schedule();
      },
      /** Y4: the kinds the full view draws; a focus view draws every line it names. */
      kinds: (on: unknown) => {
        if (!Array.isArray(on))
          throw new TypeError('glref: kinds takes an array of document kinds');
        const unknown: unknown = on.find((k) => !(KINDS as readonly unknown[]).includes(k));
        if (unknown !== undefined)
          throw new Error(`glref: unknown line kind ${JSON.stringify(unknown)}`);
        kindsOn = new Set(on as string[]);
        schedule();
      },
      destroy: () => {
        highlighted = null;
        kindsOn = null;
        styled.clear();
        window.requestAnimationFrame = frame;
        geometryCanvas.remove();
        painter.destroy();
        shelf?.remove();
      },
    };
  };

export const mount = mountWith(null);

/** Fixture `glsheet` (k3s): `?sheet=detached` paints the labels off the host, else in it at opacity 0. */
export const mountSheet = (host: HTMLElement, onSelect: (id: string) => void) => {
  const named = new URLSearchParams(location.search).get('sheet');
  if (named !== null && named !== 'detached')
    throw new Error(`arm glsheet: unknown sheet ${JSON.stringify(named)}`);
  return mountWith(named === null ? 'host' : 'detached')(host, onSelect);
};
