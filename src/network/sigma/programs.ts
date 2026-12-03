import type { NetworkCamera } from '../canvas.ts';
import { METRICS } from '../geometry.ts';

export type RGB = readonly [number, number, number];
export interface Slice {
  readonly camera: NetworkCamera;
  readonly width: number;
  readonly height: number;
  readonly ratio: number;
  readonly graph: Geometry;
}
export interface Geometry {
  readonly dots: Float32Array;
  readonly edges: Float32Array;
  readonly background: RGB;
  readonly edgeColor: RGB;
}

const vertices = /* glsl */ `
  uniform vec2 u_viewport;
  uniform vec3 u_camera;
  uniform float u_ratio;
  const vec2 QUAD[4] = vec2[4](vec2(0,0), vec2(1,0), vec2(0,1), vec2(1,1));
  vec2 projected(vec2 v) { return v * u_camera.z + u_camera.xy; }
  void place(vec2 pixel) {
    gl_Position = vec4((pixel / u_viewport * 2.0 - 1.0) * vec2(1,-1), 0, 1);
  }
`;
const start = '#version 300 es\nprecision highp float;\n';
const dotVertex = /* glsl */ `
  layout(location=0) in vec3 a_node;
  layout(location=1) in vec3 a_color;
  out vec2 v_point;
  flat out vec4 v_dot;
  void main() {
    v_dot = vec4(a_color, a_node.z);
    v_point = (QUAD[gl_VertexID] * 2.0 - 1.0) * (a_node.z + 1.0 / u_ratio);
    place(projected(a_node.xy) + v_point);
  }
`;
const dotFragment = /* glsl */ `
  in vec2 v_point;
  flat in vec4 v_dot;
  uniform float u_ratio;
  out vec4 color;
  void main() {
    float coverage = clamp(0.5 + (v_dot.w - length(v_point)) * u_ratio, 0.0, 1.0);
    color = vec4(v_dot.xyz * coverage, coverage);
  }
`;
const edgeVertex = /* glsl */ `
  layout(location=0) in vec4 a_points;
  layout(location=1) in vec2 a_style;
  uniform bool u_head;
  out vec2 v_point;
  flat out vec2 v_curve;
  const float HALF_WIDTH = ${String(METRICS.lineWidth / 2)};
  const float ARROW_LENGTH = 7.0;
  const float ARROW_HALF_WIDTH = 3.0;
  void main() {
    vec2 from = projected(a_points.xy);
    vec2 to = projected(a_points.zw);
    float lengthPx = length(to - from);
    if (lengthPx == 0.0) { gl_Position = vec4(2, 2, 0, 1); return; }
    vec2 axis = (to - from) / lengthPx;
    vec2 normal = vec2(-axis.y, axis.x);
    float span = lengthPx - a_style.x - 1.0;
    float bend = a_style.y;
    vec2 end = from + span * axis;
    float fringe = 1.0 / u_ratio;
    if (u_head) {
      vec2 last = bend == 0.0 ? axis : normalize(axis * span * 0.5 - 2.0 * bend * normal);
      v_point = mix(vec2(-ARROW_LENGTH - fringe, -ARROW_HALF_WIDTH - fringe),
                    vec2(fringe, ARROW_HALF_WIDTH + fringe), QUAD[gl_VertexID]);
      place(end + last * v_point.x + vec2(-last.y,last.x) * v_point.y);
    } else {
      // The bound is in chord space, not axis-aligned screen space. Exact quadratic distance
      // below handles short, reversing and highly curved paths without strip folds or joins.
      if (span == 0.0 && bend == 0.0) { gl_Position = vec4(2, 2, 0, 1); return; }
      float padding = HALF_WIDTH + fringe;
      v_curve = vec2(span * 0.5, bend);
      v_point = mix(vec2(-abs(v_curve.x) - padding, min(0.0,bend) - padding),
                    vec2(abs(v_curve.x) + padding, max(0.0,bend) + padding), QUAD[gl_VertexID]);
      place((from + end) * 0.5 + axis * v_point.x + normal * v_point.y);
    }
  }
`;
const edgeFragment = /* glsl */ `
  in vec2 v_point;
  flat in vec2 v_curve;
  uniform float u_ratio;
  uniform bool u_head;
  uniform bool u_union;
  uniform vec3 u_surface;
  uniform vec3 u_edge;
  out vec4 color;
  const float HALF_WIDTH = ${String(METRICS.lineWidth / 2)};
  // Equivalent to the signed distances to a 7 x 6 triangle's three half-planes.
  float arrow(vec2 p) { return min(p.x + 7.0, (-3.0 * p.x - 7.0 * abs(p.y)) / sqrt(58.0)); }
  float root(float x) { return sign(x) * pow(abs(x), 1.0 / 3.0); }
  float curveInterior(vec2 p, float a, float b, float t) {
    if (abs(t) >= 1.0) return -1e6;
    return HALF_WIDTH - length(p - vec2(a * t, b * (1.0 - t * t)));
  }
  float curveCap(vec2 p, float a, float b) {
    vec2 q = p - vec2(a,0);
    vec2 outward = normalize(vec2(a,-2.0*b));
    return min(HALF_WIDTH - length(q), -dot(q, outward));
  }
  float stroke(vec2 p) {
    float a = v_curve.x, b = v_curve.y;
    if (b == 0.0) return min(abs(a) - abs(p.x), HALF_WIDTH - abs(p.y));
    // B(t)=(a*t,b*(1-t²)), t∈[-1,1]. Stationary distance roots satisfy
    // t³ + ((a²-2b²+2b*y)/(2b²))*t - a*x/(2b²) = 0.
    float c = (a*a - 2.0*b*(b-p.y)) / (6.0*b*b);
    float d = -a*p.x/(4.0*b*b);
    float disc = c*c*c + d*d;
    float nearest = max(curveCap(p,a,b), curveCap(vec2(-p.x,p.y),a,b));
    if (disc > 0.0) {
      float u = root(-d - (d < 0.0 ? -sqrt(disc) : sqrt(disc)));
      return max(nearest, curveInterior(p,a,b,u == 0.0 ? 0.0 : u-c/u));
    }
    float r = sqrt(-c);
    if (r == 0.0) return max(nearest,curveInterior(p,a,b,0.0));
    float angle = acos(clamp(-d/(r*r*r),-1.0,1.0))/3.0;
    float x = cos(angle), y = sqrt(3.0)*sin(angle);
    return max(nearest, max(curveInterior(p,a,b,2.0*r*x),
      max(curveInterior(p,a,b,r*(-x+y)),curveInterior(p,a,b,r*(-x-y)))));
  }
  void main() {
    float coverage = clamp(0.5 + (u_head ? arrow(v_point) : stroke(v_point)) * u_ratio, 0.0, 1.0);
    if (u_union) color = vec4(mix(u_surface,u_edge,coverage),1);
    else color = vec4(u_edge*coverage,coverage);
  }
`;

function compile(gl: WebGL2RenderingContext, kind: GLenum, source: string) {
  const shader = gl.createShader(kind);
  if (shader === null) throw new Error('sigma: no shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS) !== true) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error('sigma: ' + log);
  }
  return shader;
}

const batch = (
  gl: WebGL2RenderingContext,
  vert: string,
  frag: string,
  sizes: readonly number[],
) => {
  const program = gl.createProgram();
  const va = gl.createVertexArray();
  const buffer = gl.createBuffer();
  if (program === null || va === null || buffer === null) throw new Error('sigma: no batch');
  const vs = compile(gl, gl.VERTEX_SHADER, start + vertices + vert);
  const fs = compile(gl, gl.FRAGMENT_SHADER, start + frag);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true)
    throw new Error('sigma: ' + gl.getProgramInfoLog(program));
  const stride = sizes.reduce((sum, size) => sum + size, 0);
  gl.bindVertexArray(va);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  let offset = 0;
  for (const [i, size] of sizes.entries()) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 4 * stride, 4 * offset);
    gl.vertexAttribDivisor(i, 1);
    offset += size;
  }
  gl.bindVertexArray(null);
  const camera = gl.getUniformLocation(program, 'u_camera');
  const viewport = gl.getUniformLocation(program, 'u_viewport');
  const ratio = gl.getUniformLocation(program, 'u_ratio');
  let last: Float32Array | null = null;
  return {
    uniform: (name: string) => gl.getUniformLocation(program, name),
    use(frame: Slice, data: Float32Array) {
      gl.useProgram(program);
      gl.bindVertexArray(va);
      if (last !== data) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        last = data;
      }
      const { zoom, pan } = frame.camera;
      gl.uniform3f(camera, pan.x, pan.y, zoom);
      gl.uniform2f(viewport, frame.width, frame.height);
      gl.uniform1f(ratio, frame.ratio);
    },
    draw() {
      if (last !== null && last.length > 0)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, last.length / stride);
    },
    kill: () => {
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(va);
      gl.deleteProgram(program);
    },
  };
};

export const edgeProgram = (gl: WebGL2RenderingContext, get: () => Slice | null) => {
  const batcher = batch(gl, edgeVertex, edgeFragment, [4, 2]);
  const head = batcher.uniform('u_head');
  const union = batcher.uniform('u_union');
  const surface = batcher.uniform('u_surface');
  const edge = batcher.uniform('u_edge');
  return {
    render() {
      const frame = get();
      if (frame === null) return;
      const { background, edgeColor, edges } = frame.graph;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.disable(gl.DEPTH_TEST);
      gl.clearColor(...background, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      // The Canvas stroke is one path: use a coverage union (not repeated alpha blends) when
      // the two colours are component-wise ordered. Switch to normal blending for mixed tokens.
      const lighter = background.every((v, i) => v <= (edgeColor[i] ?? 0));
      const darker = background.every((v, i) => v >= (edgeColor[i] ?? 0));
      if (lighter || darker) gl.blendEquation(lighter ? gl.MAX : gl.MIN);
      batcher.use(frame, edges);
      gl.uniform1i(union, Number(lighter || darker));
      gl.uniform3f(surface, ...background);
      gl.uniform3f(edge, ...edgeColor);
      gl.uniform1i(head, 0);
      batcher.draw();
      gl.uniform1i(head, 1);
      batcher.draw();
      gl.blendEquation(gl.FUNC_ADD);
      gl.bindVertexArray(null);
    },
    kill: batcher.kill,
  };
};

export const dotProgram = (gl: WebGL2RenderingContext, get: () => Slice | null) => {
  const batcher = batch(gl, dotVertex, dotFragment, [3, 3]);
  return {
    render() {
      const frame = get();
      if (frame === null) return;
      batcher.use(frame, frame.graph.dots);
      batcher.draw();
      gl.bindVertexArray(null);
    },
    kill: batcher.kill,
  };
};
