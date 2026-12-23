// The WebGL2 geometry backend (`.agent/contracts/g4.md` `### Geometry backends` W2, W3, W9): every
// shape is opaque triangles in one colour per draw, layer after layer and strand after strand, drawn into a 4× multisampled RGBA8 target,
// resolved into an RGBA8 single-sample target, then copied into the default framebuffer — a
// multisample blit needs equal formats, and the default framebuffer, opened without alpha, need not
// be RGBA8. The adapter owns the lifecycle; this module allocates, draws and forgets.

import { METRICS } from '../geometry.ts';
import { LIT_HALF_WIDTH } from '../view.ts';
import type { LayerMesh, Range } from './layer.ts';

export type AdmissionReason = 'no-webgl2' | 'link' | 'size' | 'samples' | 'target' | 'capacity';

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
  readonly background: Rgb;
  /** Painted in order; the last one holds the view, one before it what a move leaves behind. */
  readonly layers: readonly {
    readonly pan: { readonly x: number; readonly y: number };
    readonly mesh: LayerMesh;
    /** Parallel to the mesh's strands and dots. */
    readonly strands: readonly Rgb[];
    readonly dots: readonly Rgb[];
  }[];
}

export interface GlGeometry {
  /** W2 (1)–(5) at a device size: context, programs once per context, size, samples, target. */
  allocate(width: number, height: number): void;
  /** One G pass: clear, each layer's strands (triangles, then line disks) and dots, resolve. */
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
/** Attribute slots. */
const CORNER = 0;
const DISK = 1;

// Triangles carry their corners in `a_corner` and leave `a_disk` at its constant (0, 0, 1); a disk is an instance of
// the unit polygon about its centre.
const VERTEX = `#version 300 es
in vec2 a_corner;
in vec3 a_disk;
uniform vec2 u_pan;
uniform vec2 u_scale;
void main() {
  gl_Position = vec4((a_disk.xy + a_corner * a_disk.z + u_pan) * u_scale + vec2(-1.0, 1.0), 0.0, 1.0);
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

/** One layer's buffers, kept while its mesh does not change. */
interface Slot {
  readonly triangleVao: WebGLVertexArrayObject;
  readonly diskVao: WebGLVertexArrayObject;
  readonly triangleBuffer: WebGLBuffer;
  readonly diskBuffer: WebGLBuffer;
  uploaded: LayerMesh | null;
}

interface Objects {
  readonly program: Program;
  /** The line disk's polygon, then the concept dot's. */
  readonly unitBuffer: WebGLBuffer;
  /** From the last layer back: the view's, then the one a move leaves. */
  readonly slots: readonly Slot[];
}

interface Target {
  readonly width: number;
  readonly height: number;
  readonly multisample: WebGLRenderbuffer;
  readonly resolve: WebGLRenderbuffer;
  readonly drawFbo: WebGLFramebuffer;
  readonly resolveFbo: WebGLFramebuffer;
}

/** Device px a disk's polygon may stray from its circle: concept dots, and the line disks beside a stroke's edge. */
const DOT_SAG = 0.05;
const LINE_DISK_SAG = 0.1;

/** Corners of a polygon whose sag on a circle of `radius` CSS px stays within `sag` device px. */
const sidesOf = (radius: number, sag: number, dpr: number): number =>
  Math.max(8, Math.ceil(Math.PI / Math.acos(1 - sag / dpr / radius)));

/** The equal-area polygon of `sides` corners about the unit circle, as a strip across it. */
const unitPolygon = (sides: number): number[] => {
  const radius = Math.sqrt((2 * Math.PI) / (sides * Math.sin((2 * Math.PI) / sides)));
  return Array.from({ length: sides }, (_, k) => {
    const turn = (2 * Math.PI * (k % 2 === 1 ? (k + 1) / 2 : -k / 2)) / sides;
    return [radius * Math.cos(turn), radius * Math.sin(turn)];
  }).flat();
};

export const glGeometry = (canvas: HTMLCanvasElement): GlGeometry => {
  let gl: WebGL2RenderingContext | null = null;
  let objects: Objects | null = null;
  let target: Target | null = null;
  /** The DPR the polygons were cut for, and their corners. */
  let unitDpr = 0;
  let small = 0;
  let large = 0;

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

  const link = (g: WebGL2RenderingContext): Program => {
    const v = compile(g, g.VERTEX_SHADER, VERTEX);
    let f: WebGLShader;
    try {
      f = compile(g, g.FRAGMENT_SHADER, FILL);
    } catch (error) {
      g.deleteShader(v);
      throw error;
    }
    const program = g.createProgram();
    g.bindAttribLocation(program, CORNER, 'a_corner');
    g.bindAttribLocation(program, DISK, 'a_disk');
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
    const program = link(g);
    const unitBuffer = g.createBuffer();
    const slots = [0, 1].map((): Slot => {
      const triangleVao = g.createVertexArray();
      const diskVao = g.createVertexArray();
      const triangleBuffer = g.createBuffer();
      const diskBuffer = g.createBuffer();
      g.bindVertexArray(triangleVao);
      g.bindBuffer(g.ARRAY_BUFFER, triangleBuffer);
      g.enableVertexAttribArray(CORNER);
      g.vertexAttribPointer(CORNER, 2, g.FLOAT, false, 0, 0);
      g.bindVertexArray(diskVao);
      g.bindBuffer(g.ARRAY_BUFFER, unitBuffer);
      g.enableVertexAttribArray(CORNER);
      g.vertexAttribPointer(CORNER, 2, g.FLOAT, false, 0, 0);
      g.enableVertexAttribArray(DISK);
      g.vertexAttribDivisor(DISK, 1);
      return { triangleVao, diskVao, triangleBuffer, diskBuffer, uploaded: null };
    });
    g.bindVertexArray(null);
    g.bindBuffer(g.ARRAY_BUFFER, null);
    return { program, unitBuffer, slots };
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
      if (frame.dpr !== unitDpr) {
        small = sidesOf(LIT_HALF_WIDTH, LINE_DISK_SAG, frame.dpr);
        large = sidesOf(METRICS.anchorDot / 2, DOT_SAG, frame.dpr);
        g.bindBuffer(g.ARRAY_BUFFER, o.unitBuffer);
        g.bufferData(
          g.ARRAY_BUFFER,
          Float32Array.from([...unitPolygon(small), ...unitPolygon(large)]),
          g.STATIC_DRAW,
        );
        unitDpr = frame.dpr;
      }
      const { program, pan, scale, colour } = o.program;
      g.useProgram(program);
      g.uniform2f(scale, (2 * frame.dpr) / t.width, (-2 * frame.dpr) / t.height);
      g.vertexAttrib3f(DISK, 0, 0, 1);
      for (const [i, layer] of frame.layers.entries()) {
        const slot = o.slots[frame.layers.length - 1 - i] as Slot;
        const { mesh } = layer;
        if (slot.uploaded !== mesh) {
          for (const [buffer, { xy, used }] of [
            [slot.triangleBuffer, mesh.triangles],
            [slot.diskBuffer, mesh.disks],
          ] as const) {
            g.bindBuffer(g.ARRAY_BUFFER, buffer);
            g.bufferData(g.ARRAY_BUFFER, xy.subarray(0, used), g.DYNAMIC_DRAW);
          }
          slot.uploaded = mesh;
        }
        g.uniform2f(pan, layer.pan.x, layer.pan.y);
        g.bindBuffer(g.ARRAY_BUFFER, slot.diskBuffer);
        const paint = (rgb: Rgb) => {
          g.uniform4f(colour, rgb[0], rgb[1], rgb[2], 1);
        };
        const disks = ({ first, count }: Range, corner: number, corners: number) => {
          if (count === 0) return;
          g.bindVertexArray(slot.diskVao);
          g.vertexAttribPointer(DISK, 3, g.FLOAT, false, 12, first * 12);
          g.drawArraysInstanced(g.TRIANGLE_STRIP, corner, corners, count);
        };
        for (const [k, strand] of mesh.strands.entries()) {
          paint(layer.strands[k] as Rgb);
          if (strand.triangles.count > 0) {
            g.bindVertexArray(slot.triangleVao);
            g.drawArrays(g.TRIANGLES, strand.triangles.first, strand.triangles.count);
          }
          disks(strand.disks, 0, small);
        }
        for (const [k, range] of mesh.dots.entries()) {
          paint(layer.dots[k] as Rgb);
          disks(range, small, large);
        }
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
      unitDpr = 0;
    },
    release() {
      const g = gl;
      if (g !== null && !g.isContextLost()) {
        if (target !== null) deleteTarget(g, target);
        if (objects !== null) {
          g.deleteProgram(objects.program.program);
          g.deleteBuffer(objects.unitBuffer);
          for (const slot of objects.slots) {
            g.deleteVertexArray(slot.triangleVao);
            g.deleteVertexArray(slot.diskVao);
            g.deleteBuffer(slot.triangleBuffer);
            g.deleteBuffer(slot.diskBuffer);
          }
        }
      }
      objects = null;
      target = null;
      unitDpr = 0;
    },
    context: () => gl,
  };
};
