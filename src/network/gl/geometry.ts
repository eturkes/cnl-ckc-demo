// The WebGL2 geometry backend (`.agent/contracts/g4.md` `### Geometry backends` W2, W3, W9): every
// shape is opaque triangles in one colour per draw, drawn into a 4× multisampled RGBA8 target,
// resolved into an RGBA8 single-sample target, then copied into the default framebuffer — a
// multisample blit needs equal formats, and the default framebuffer, opened without alpha, need not
// be RGBA8. The adapter owns the lifecycle; this module allocates, draws and forgets.

export type AdmissionReason = 'no-webgl2' | 'link' | 'size' | 'samples' | 'target';

export class GeometryFailure extends Error {
  readonly reason: AdmissionReason;
  constructor(reason: AdmissionReason, message: string) {
    super(message);
    this.reason = reason;
  }
}

/** `[r, g, b]` in 0…1, from a token's `#rgb` or `#rrggbb`. */
export type Rgb = readonly [number, number, number];

export const rgbOf = (token: string): Rgb => {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/iu.exec(token.trim())?.[1];
  if (hex === undefined) throw new Error(`network colour is not #rgb or #rrggbb: ${token}`);
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
  return [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16) / 255) as unknown as Rgb;
};

export interface GeometryFrame {
  /** Device px of the backing; `dpr` maps CSS px onto it, as the 2D route's transform does. */
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  readonly pan: { readonly x: number; readonly y: number };
  readonly background: Rgb;
  readonly edge: Rgb;
  /** Bumped whenever `lines` or `dots` changed, so an unchanged mesh uploads nothing. */
  readonly revision: number;
  /** Stroke and head triangles, CSS px, pan excluded. */
  readonly lines: Float32Array;
  readonly lineScalars: number;
  /** `[x, y, radius]` per dot, CSS px, pan excluded, fill group after fill group. */
  readonly dots: Float32Array;
  readonly groups: readonly {
    readonly fill: Rgb;
    readonly first: number;
    readonly count: number;
  }[];
  /** The unit polygon's corner count: its sag on the largest dot stays within the tolerance. */
  readonly sides: number;
}

export interface GlGeometry {
  /** W2 (1)–(5) at a device size: context, programs once per context, size, samples, target. */
  allocate(width: number, height: number): void;
  /** One G pass: clear, lines + heads, dots group by group, resolve. */
  draw(frame: GeometryFrame): void;
  /** `getError()`: polled on an allocation's first pass alone (it blocks on the GPU process). */
  error(): number;
  lost(): boolean;
  /** Forgets every handle without a GL call: the context lost them. */
  drop(): void;
  /** Deletes every live object once, on a context not lost. */
  release(): void;
  /** The context, once W2 (1) created it. */
  context(): WebGL2RenderingContext | null;
}

const ATTRIBUTES: WebGLContextAttributes = {
  alpha: false,
  antialias: false,
  depth: false,
  stencil: false,
  premultipliedAlpha: true,
  preserveDrawingBuffer: false,
  desynchronized: false,
};

const SAMPLES = 4;

const LINE_VERTEX = `#version 300 es
in vec2 a_position;
uniform vec2 u_pan;
uniform vec2 u_scale;
void main() {
  gl_Position = vec4((a_position + u_pan) * u_scale + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

const DOT_VERTEX = `#version 300 es
in vec2 a_unit;
in vec3 a_dot;
uniform vec2 u_pan;
uniform vec2 u_scale;
void main() {
  gl_Position = vec4((a_dot.xy + a_unit * a_dot.z + u_pan) * u_scale + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

const FILL = `#version 300 es
precision highp float;
uniform vec4 u_colour;
out vec4 colour;
void main() {
  colour = u_colour;
}`;

interface Program {
  readonly program: WebGLProgram;
  readonly pan: WebGLUniformLocation | null;
  readonly scale: WebGLUniformLocation | null;
  readonly colour: WebGLUniformLocation | null;
}

interface Objects {
  readonly lines: Program;
  readonly dots: Program;
  readonly lineVao: WebGLVertexArrayObject;
  readonly dotVao: WebGLVertexArrayObject;
  readonly lineBuffer: WebGLBuffer;
  readonly unitBuffer: WebGLBuffer;
  readonly dotBuffer: WebGLBuffer;
}

interface Target {
  readonly width: number;
  readonly height: number;
  readonly multisample: WebGLRenderbuffer;
  readonly resolve: WebGLRenderbuffer;
  readonly drawFbo: WebGLFramebuffer;
  readonly resolveFbo: WebGLFramebuffer;
}

/** The equal-area polygon of `sides` corners about the unit circle, as a triangle list. */
const unitPolygon = (sides: number): Float32Array => {
  const radius = Math.sqrt((2 * Math.PI) / (sides * Math.sin((2 * Math.PI) / sides)));
  const out = new Float32Array(sides * 6);
  for (let k = 0; k < sides; k += 1) {
    const a = (2 * Math.PI * k) / sides;
    const b = (2 * Math.PI * (k + 1)) / sides;
    out.set(
      [
        0,
        0,
        radius * Math.cos(a),
        radius * Math.sin(a),
        radius * Math.cos(b),
        radius * Math.sin(b),
      ],
      k * 6,
    );
  }
  return out;
};

export const glGeometry = (canvas: HTMLCanvasElement): GlGeometry => {
  let gl: WebGL2RenderingContext | null = null;
  let objects: Objects | null = null;
  let target: Target | null = null;
  let uploaded = -1;
  let unitSides = 0;

  const failIfError = (stage: string): void => {
    const code = (gl as WebGL2RenderingContext).getError();
    if (code !== 0) throw new GeometryFailure('target', `${stage}: GL error ${String(code)}`);
  };

  const compile = (g: WebGL2RenderingContext, type: number, source: string): WebGLShader => {
    const shader = g.createShader(type);
    if (shader === null) throw new GeometryFailure('link', 'createShader returned null');
    g.shaderSource(shader, source);
    g.compileShader(shader);
    if (g.getShaderParameter(shader, g.COMPILE_STATUS) !== true) {
      const log = g.getShaderInfoLog(shader) ?? '';
      g.deleteShader(shader);
      throw new GeometryFailure('link', `a shader does not compile: ${log}`);
    }
    return shader;
  };

  const link = (
    g: WebGL2RenderingContext,
    vertex: string,
    attributes: readonly string[],
  ): Program => {
    const v = compile(g, g.VERTEX_SHADER, vertex);
    let f: WebGLShader;
    try {
      f = compile(g, g.FRAGMENT_SHADER, FILL);
    } catch (error) {
      g.deleteShader(v);
      throw error;
    }
    const program = g.createProgram();
    for (const [i, name] of attributes.entries()) g.bindAttribLocation(program, i, name);
    g.attachShader(program, v);
    g.attachShader(program, f);
    g.linkProgram(program);
    g.deleteShader(v);
    g.deleteShader(f);
    if (g.getProgramParameter(program, g.LINK_STATUS) !== true) {
      const log = g.getProgramInfoLog(program) ?? '';
      g.deleteProgram(program);
      throw new GeometryFailure('link', `a program does not link: ${log}`);
    }
    return {
      program,
      pan: g.getUniformLocation(program, 'u_pan'),
      scale: g.getUniformLocation(program, 'u_scale'),
      colour: g.getUniformLocation(program, 'u_colour'),
    };
  };

  const build = (g: WebGL2RenderingContext): Objects => {
    const lines = link(g, LINE_VERTEX, ['a_position']);
    let dots: Program;
    try {
      dots = link(g, DOT_VERTEX, ['a_unit', 'a_dot']);
    } catch (error) {
      g.deleteProgram(lines.program);
      throw error;
    }
    const lineVao = g.createVertexArray();
    const dotVao = g.createVertexArray();
    const lineBuffer = g.createBuffer();
    const unitBuffer = g.createBuffer();
    const dotBuffer = g.createBuffer();
    g.bindVertexArray(lineVao);
    g.bindBuffer(g.ARRAY_BUFFER, lineBuffer);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.bindVertexArray(dotVao);
    g.bindBuffer(g.ARRAY_BUFFER, unitBuffer);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.bindBuffer(g.ARRAY_BUFFER, dotBuffer);
    g.enableVertexAttribArray(1);
    g.vertexAttribDivisor(1, 1);
    g.bindVertexArray(null);
    g.bindBuffer(g.ARRAY_BUFFER, null);
    return { lines, dots, lineVao, dotVao, lineBuffer, unitBuffer, dotBuffer };
  };

  const deleteTarget = (g: WebGL2RenderingContext, t: Target): void => {
    g.deleteFramebuffer(t.drawFbo);
    g.deleteFramebuffer(t.resolveFbo);
    g.deleteRenderbuffer(t.multisample);
    g.deleteRenderbuffer(t.resolve);
  };

  const allocateTarget = (g: WebGL2RenderingContext, width: number, height: number): Target => {
    const counts = g.getInternalformatParameter(
      g.RENDERBUFFER,
      g.RGBA8,
      g.SAMPLES,
    ) as Int32Array | null;
    if (counts === null || !Array.from(counts).some((c) => c >= SAMPLES))
      throw new GeometryFailure(
        'samples',
        `RGBA8 lists no count of ${String(SAMPLES)} samples or more`,
      );
    const multisample = g.createRenderbuffer();
    const resolve = g.createRenderbuffer();
    const drawFbo = g.createFramebuffer();
    const resolveFbo = g.createFramebuffer();
    const partial: Target = { width, height, multisample, resolve, drawFbo, resolveFbo };
    try {
      failIfError('create');
      g.bindRenderbuffer(g.RENDERBUFFER, multisample);
      g.renderbufferStorageMultisample(g.RENDERBUFFER, SAMPLES, g.RGBA8, width, height);
      failIfError('multisample storage');
      const samples = g.getRenderbufferParameter(g.RENDERBUFFER, g.RENDERBUFFER_SAMPLES) as number;
      if (!(samples >= SAMPLES))
        throw new GeometryFailure('samples', `the target holds ${String(samples)} samples`);
      g.bindRenderbuffer(g.RENDERBUFFER, resolve);
      g.renderbufferStorage(g.RENDERBUFFER, g.RGBA8, width, height);
      failIfError('resolve storage');
      for (const [fbo, buffer, name] of [
        [drawFbo, multisample, 'multisample'],
        [resolveFbo, resolve, 'resolve'],
      ] as const) {
        g.bindFramebuffer(g.FRAMEBUFFER, fbo);
        g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, buffer);
        const status = g.checkFramebufferStatus(g.FRAMEBUFFER);
        if (status !== g.FRAMEBUFFER_COMPLETE)
          throw new GeometryFailure(
            'target',
            `the ${name} framebuffer is incomplete: ${String(status)}`,
          );
        failIfError(`${name} framebuffer`);
      }
    } catch (error) {
      deleteTarget(g, partial);
      throw error;
    } finally {
      g.bindRenderbuffer(g.RENDERBUFFER, null);
      g.bindFramebuffer(g.FRAMEBUFFER, null);
    }
    return partial;
  };

  return {
    allocate(width, height) {
      if (gl === null) {
        const context = canvas.getContext('webgl2', ATTRIBUTES);
        if (context === null) throw new GeometryFailure('no-webgl2', 'no WebGL2 context');
        gl = context;
      }
      const g = gl;
      objects ??= build(g);
      const limit = Math.min(
        g.getParameter(g.MAX_RENDERBUFFER_SIZE) as number,
        g.getParameter(g.MAX_TEXTURE_SIZE) as number,
      );
      const viewport = g.getParameter(g.MAX_VIEWPORT_DIMS) as Int32Array;
      if (
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width <= 0 ||
        height <= 0 ||
        width > Math.min(limit, viewport[0] as number) ||
        height > Math.min(limit, viewport[1] as number) ||
        g.drawingBufferWidth !== width ||
        g.drawingBufferHeight !== height
      )
        throw new GeometryFailure(
          'size',
          `a ${String(width)} × ${String(height)} backing draws ${String(g.drawingBufferWidth)} × ${String(g.drawingBufferHeight)} within ${String(limit)}`,
        );
      if (target !== null) {
        deleteTarget(g, target);
        target = null;
      }
      target = allocateTarget(g, width, height);
    },
    draw(frame) {
      const g = gl;
      const o = objects;
      const t = target;
      if (g === null || o === null || t === null)
        throw new Error('geometry drawn before allocation');
      g.bindFramebuffer(g.FRAMEBUFFER, t.drawFbo);
      g.viewport(0, 0, t.width, t.height);
      g.disable(g.BLEND);
      g.disable(g.DITHER);
      g.clearColor(frame.background[0], frame.background[1], frame.background[2], 1);
      g.clear(g.COLOR_BUFFER_BIT);
      if (frame.sides !== unitSides) {
        g.bindBuffer(g.ARRAY_BUFFER, o.unitBuffer);
        g.bufferData(g.ARRAY_BUFFER, unitPolygon(frame.sides), g.STATIC_DRAW);
        unitSides = frame.sides;
      }
      if (frame.revision !== uploaded) {
        g.bindBuffer(g.ARRAY_BUFFER, o.lineBuffer);
        g.bufferData(g.ARRAY_BUFFER, frame.lines.subarray(0, frame.lineScalars), g.DYNAMIC_DRAW);
        g.bindBuffer(g.ARRAY_BUFFER, o.dotBuffer);
        g.bufferData(g.ARRAY_BUFFER, frame.dots, g.DYNAMIC_DRAW);
        uploaded = frame.revision;
      }
      const sx = (2 * frame.dpr) / t.width;
      const sy = (-2 * frame.dpr) / t.height;
      g.useProgram(o.lines.program);
      g.uniform2f(o.lines.pan, frame.pan.x, frame.pan.y);
      g.uniform2f(o.lines.scale, sx, sy);
      g.uniform4f(o.lines.colour, frame.edge[0], frame.edge[1], frame.edge[2], 1);
      g.bindVertexArray(o.lineVao);
      if (frame.lineScalars > 0) g.drawArrays(g.TRIANGLES, 0, frame.lineScalars / 2);
      g.useProgram(o.dots.program);
      g.uniform2f(o.dots.pan, frame.pan.x, frame.pan.y);
      g.uniform2f(o.dots.scale, sx, sy);
      g.bindVertexArray(o.dotVao);
      g.bindBuffer(g.ARRAY_BUFFER, o.dotBuffer);
      for (const { fill, first, count } of frame.groups) {
        if (count === 0) continue;
        g.uniform4f(o.dots.colour, fill[0], fill[1], fill[2], 1);
        g.vertexAttribPointer(1, 3, g.FLOAT, false, 12, first * 12);
        g.drawArraysInstanced(g.TRIANGLES, 0, frame.sides * 3, count);
      }
      g.bindVertexArray(null);
      g.bindBuffer(g.ARRAY_BUFFER, null);
      g.bindFramebuffer(g.READ_FRAMEBUFFER, t.drawFbo);
      g.bindFramebuffer(g.DRAW_FRAMEBUFFER, t.resolveFbo);
      g.blitFramebuffer(
        0,
        0,
        t.width,
        t.height,
        0,
        0,
        t.width,
        t.height,
        g.COLOR_BUFFER_BIT,
        g.NEAREST,
      );
      g.bindFramebuffer(g.READ_FRAMEBUFFER, t.resolveFbo);
      g.bindFramebuffer(g.DRAW_FRAMEBUFFER, null);
      g.blitFramebuffer(
        0,
        0,
        t.width,
        t.height,
        0,
        0,
        t.width,
        t.height,
        g.COLOR_BUFFER_BIT,
        g.NEAREST,
      );
      g.bindFramebuffer(g.FRAMEBUFFER, null);
    },
    error: () => (gl === null ? 0 : gl.getError()),
    lost: () => gl !== null && gl.isContextLost(),
    drop() {
      objects = null;
      target = null;
      uploaded = -1;
      unitSides = 0;
    },
    release() {
      const g = gl;
      if (g !== null && !g.isContextLost()) {
        if (target !== null) deleteTarget(g, target);
        if (objects !== null) {
          g.deleteProgram(objects.lines.program);
          g.deleteProgram(objects.dots.program);
          g.deleteVertexArray(objects.lineVao);
          g.deleteVertexArray(objects.dotVao);
          g.deleteBuffer(objects.lineBuffer);
          g.deleteBuffer(objects.unitBuffer);
          g.deleteBuffer(objects.dotBuffer);
        }
      }
      objects = null;
      target = null;
      uploaded = -1;
      unitSides = 0;
    },
    context: () => gl,
  };
};
