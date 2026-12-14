import type { NetworkCamera } from '../canvas.ts';
import { edgeTessellator } from './tessellate.ts';

export type RGB = readonly [number, number, number];
export interface Slice {
  readonly camera: NetworkCamera;
  readonly ratio: number;
  readonly graph: Geometry;
}
export interface Geometry {
  readonly dots: Float32Array;
  readonly edges: Float32Array;
  readonly background: RGB;
  readonly edgeColor: RGB;
}

const vertex = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 u_viewport;
uniform vec3 u_camera;
out vec3 v_rgb;
void place(vec2 pixel) {
  gl_Position = vec4((pixel / u_viewport * 2.0 - 1.0) * vec2(1,-1), 0, 1);
}
`;
const fragment = /* glsl */ `#version 300 es
precision highp float;
in vec3 v_rgb;
out vec4 color;
void main() { color = vec4(v_rgb,1); }
`;
const edgeVertex = /* glsl */ `
layout(location=0) in vec2 a_point;
uniform vec3 u_rgb;
void main() {
  v_rgb = u_rgb;
  place(a_point + u_camera.xy);
}
`;
const dotVertex = /* glsl */ `
layout(location=0) in vec2 a_circle;
layout(location=1) in vec3 a_node;
layout(location=2) in vec3 a_color;
void main() {
  v_rgb = a_color;
  place(a_node.xy * u_camera.z + u_camera.xy + a_circle * a_node.z);
}
`;

const copyVertex = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  gl_Position = vec4(p * 4.0 - 1.0, 0, 1);
}
`;
const copyFragment = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D u_resolved;
out vec4 color;
void main() { color = texelFetch(u_resolved, ivec2(gl_FragCoord.xy), 0); }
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

function link(gl: WebGL2RenderingContext, vert: string, frag: string) {
  const program = gl.createProgram();
  if (program === null) throw new Error('sigma: no program');
  const vs = compile(gl, gl.VERTEX_SHADER, vert);
  const fs = compile(gl, gl.FRAGMENT_SHADER, frag);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true)
    throw new Error('sigma: ' + gl.getProgramInfoLog(program));
  return program;
}

function pass(gl: WebGL2RenderingContext, shader: string) {
  const program = link(gl, vertex + shader, fragment);
  const va = gl.createVertexArray();
  const instances = gl.createBuffer();
  if (va === null || instances === null) throw new Error('sigma: no batch');
  const camera = gl.getUniformLocation(program, 'u_camera');
  const viewport = gl.getUniformLocation(program, 'u_viewport');
  return {
    instances,
    uniform: (name: string) => gl.getUniformLocation(program, name),
    bind: () => gl.bindVertexArray(va),
    use(frame: Slice) {
      gl.useProgram(program);
      gl.bindVertexArray(va);
      const { zoom, pan } = frame.camera;
      gl.uniform3f(camera, pan.x, pan.y, zoom);
      gl.uniform2f(
        viewport,
        gl.drawingBufferWidth / frame.ratio,
        gl.drawingBufferHeight / frame.ratio,
      );
    },
    upload(data: Float32Array) {
      gl.bindBuffer(gl.ARRAY_BUFFER, instances);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    },
    kill() {
      gl.deleteBuffer(instances);
      gl.deleteVertexArray(va);
      gl.deleteProgram(program);
    },
  };
}

const DOT_SIDES = 64; // At radius 9 CSS px and DPR 3, inward sagitta < 0.033 device px.
const circle = new Float32Array(2 * (DOT_SIDES + 2));
for (let i = 0; i <= DOT_SIDES; i += 1) {
  const angle = (Math.PI * 2 * i) / DOT_SIDES;
  circle.set([Math.cos(angle), Math.sin(angle)], 2 * (i + 1));
}

export function geometryProgram(gl: WebGL2RenderingContext, get: () => Slice | null) {
  const fbo = gl.createFramebuffer();
  const color = gl.createRenderbuffer();
  const rim = gl.createBuffer();
  const resolved = gl.createFramebuffer();
  const texture = gl.createTexture();
  if (fbo === null || color === null || rim === null || resolved === null || texture === null)
    throw new Error('sigma: no geometry target');
  const copy = link(gl, copyVertex, copyFragment);
  gl.useProgram(copy);
  gl.uniform1i(gl.getUniformLocation(copy, 'u_resolved'), 0);
  const supported = gl.getInternalformatParameter(
    gl.RENDERBUFFER,
    gl.RGBA8,
    gl.SAMPLES,
  ) as Int32Array;
  const samples = Math.max(...supported);
  if (samples < 2) throw new Error('sigma: multisampling is unavailable');

  const edges = pass(gl, edgeVertex);
  const edgeRgb = edges.uniform('u_rgb');
  edges.bind();
  gl.bindBuffer(gl.ARRAY_BUFFER, edges.instances);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const dots = pass(gl, dotVertex);
  dots.bind();
  gl.bindBuffer(gl.ARRAY_BUFFER, rim);
  gl.bufferData(gl.ARRAY_BUFFER, circle, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, dots.instances);
  for (const i of [1, 2]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, 12 * (i - 1));
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);

  let width = 0;
  let height = 0;
  let cached: Geometry | null = null;
  let zoom = 0;
  let ratio = 0;
  let edgeVertices = 0;
  let tessellate: ReturnType<typeof edgeTessellator> | null = null;
  return {
    render() {
      const frame = get();
      if (frame === null) return;
      const { graph } = frame;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      if (width !== gl.drawingBufferWidth || height !== gl.drawingBufferHeight) {
        width = gl.drawingBufferWidth;
        height = gl.drawingBufferHeight;
        gl.bindRenderbuffer(gl.RENDERBUFFER, color);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, width, height);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
          throw new Error('sigma: incomplete multisample geometry target');
        gl.bindRenderbuffer(gl.RENDERBUFFER, null);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          width,
          height,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          null,
        );
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolved);
        gl.framebufferTexture2D(
          gl.DRAW_FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          texture,
          0,
        );
        if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
          throw new Error('sigma: incomplete geometry resolve target');
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo);
        gl.bindTexture(gl.TEXTURE_2D, null);
      }
      gl.viewport(0, 0, width, height);
      gl.disable(gl.DEPTH_TEST);
      // Paint is opaque. A sample overwritten by the same group keeps exactly the same colour;
      // the resolve counts that sample once, even where strokes and heads cross.
      gl.disable(gl.BLEND);
      gl.clearColor(...graph.background, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const changed = cached !== graph || ratio !== frame.ratio;
      if (changed || tessellate === null) tessellate = edgeTessellator(graph.edges, frame.ratio);
      if (changed || zoom !== frame.camera.zoom) {
        zoom = frame.camera.zoom;
        ratio = frame.ratio;
        const mesh = tessellate(zoom);
        edges.upload(mesh);
        edgeVertices = mesh.length / 2;
      }
      if (edgeVertices > 0) {
        edges.use(frame);
        gl.uniform3f(edgeRgb, ...graph.edgeColor);
        gl.drawArrays(gl.TRIANGLES, 0, edgeVertices);
      }
      if (cached !== graph) dots.upload(graph.dots);
      cached = graph;
      if (graph.dots.length > 0) {
        dots.use(frame);
        gl.drawArraysInstanced(gl.TRIANGLE_FAN, 0, DOT_SIDES + 2, graph.dots.length / 6);
      }
      gl.bindVertexArray(null);
      // WebGL requires matching colour formats at a multisampled blit. Sigma owns the default
      // framebuffer, so resolve into a known RGBA8 texture and copy its texels to the screen.
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolved);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(copy);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.enable(gl.BLEND);
    },
    kill() {
      dots.kill();
      edges.kill();
      gl.deleteBuffer(rim);
      gl.deleteFramebuffer(fbo);
      gl.deleteRenderbuffer(color);
      gl.deleteFramebuffer(resolved);
      gl.deleteTexture(texture);
      gl.deleteProgram(copy);
    },
  };
}
