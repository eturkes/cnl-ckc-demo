import { edgeMesh, type Edge } from './edge-mesh.ts';
import { dot, edge, present } from './shaders.ts';

export type { Edge } from './edge-mesh.ts';

type RGB = readonly [number, number, number];
export type Dot = readonly [x: number, y: number, radius: number, ...colour: RGB];

export const opaqueRGB = (ctx: CanvasRenderingContext2D, value: string): RGB => {
  ctx.fillStyle = '#000000';
  ctx.fillStyle = value;
  const rgb = ctx.fillStyle;
  if (typeof rgb !== 'string' || !/^#[0-9a-f]{6}$/u.test(rgb))
    throw new Error('network GL geometry requires opaque sRGB colours: ' + value);
  // An invalid CSS colour leaves fillStyle unchanged. Setting a different sentinel detects that
  // without a readback or a new context, and still admits every valid opaque black spelling.
  if (rgb === '#000000') {
    ctx.fillStyle = '#ffffff';
    ctx.fillStyle = value;
    if (String(ctx.fillStyle) !== rgb) throw new Error('invalid network GL colour: ' + value);
  }
  const n = Number.parseInt(rgb.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export const linkProgram = (
  gl: WebGL2RenderingContext,
  name: string,
  source: { vertex: string; fragment: string },
) => {
  const program = gl.createProgram();
  if (program === null) throw new Error('network GL: no ' + name + ' program');
  try {
    for (const [type, code] of [
      [gl.VERTEX_SHADER, source.vertex],
      [gl.FRAGMENT_SHADER, source.fragment],
    ] as const) {
      const shader = gl.createShader(type);
      if (shader === null) throw new Error('network GL: no shader');
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    // Checking link once avoids forcing a compilation round trip for each shader.
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(
        'network GL ' +
          name +
          ': ' +
          (gl.getProgramInfoLog(program) ?? '') +
          '\n' +
          gl
            .getAttachedShaders(program)
            ?.map((shader) => gl.getShaderInfoLog(shader))
            .join('\n'),
      );
    return program;
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  }
};

const DOT_SIDES = 64; // sagitta ≤ 0.033 device px at radius 9 CSS px and DPR 3
const dotFan = () => {
  const points = new Float32Array(2 * (DOT_SIDES + 2));
  for (let i = 0; i <= DOT_SIDES; i++) {
    const a = (2 * Math.PI * (i % DOT_SIDES)) / DOT_SIDES;
    points[2 * (i + 1)] = Math.cos(a);
    points[2 * (i + 1) + 1] = Math.sin(a);
  }
  return points;
};

export const geometryLayer = (gl: WebGL2RenderingContext) => {
  const programs: WebGLProgram[] = [];
  const buffers: WebGLBuffer[] = [];
  const arrays: WebGLVertexArrayObject[] = [];
  const color = gl.createRenderbuffer();
  const frame = gl.createFramebuffer();
  const resolved = gl.createTexture();
  const resolveFrame = gl.createFramebuffer();
  const destroy = () => {
    for (const program of programs) gl.deleteProgram(program);
    for (const buffer of buffers) gl.deleteBuffer(buffer);
    for (const vao of arrays) gl.deleteVertexArray(vao);
    gl.deleteRenderbuffer(color);
    gl.deleteFramebuffer(frame);
    gl.deleteFramebuffer(resolveFrame);
    gl.deleteTexture(resolved);
  };
  const program = (name: string, source: { vertex: string; fragment: string }) => {
    const item = linkProgram(gl, name, source);
    programs.push(item);
    return {
      program: item,
      box: gl.getUniformLocation(item, 'box'),
      pan: gl.getUniformLocation(item, 'pan'),
    };
  };
  const buffer = () => {
    const item = gl.createBuffer();
    if (item === null) throw new Error('network GL: no vertex buffer');
    buffers.push(item);
    return item;
  };
  const vao = () => {
    const item = gl.createVertexArray();
    if (item === null) throw new Error('network GL: no vertex array');
    arrays.push(item);
    gl.bindVertexArray(item);
    return item;
  };
  const attribute = (i: number, size: number, stride = 0, offset = 0) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, offset);
  };
  try {
    if (frame === null || color === null || resolved === null || resolveFrame === null)
      throw new Error('network GL: no multisample target');
    const multisamples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    if (multisamples < 2) throw new Error('network GL: no multisample raster');
    const lines = program('edges', edge);
    const dots = program('dots', dot);
    const lineColour = gl.getUniformLocation(lines.program, 'colour');
    const dotZoom = gl.getUniformLocation(dots.program, 'zoom');
    const presenter = program('present', present).program;
    gl.useProgram(presenter);
    gl.uniform1i(gl.getUniformLocation(presenter, 'resolved'), 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, resolved);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    const edgesVao = vao();
    const edgeBuffer = buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, edgeBuffer);
    attribute(0, 2);
    const dotsVao = vao();
    const disk = dotFan();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer());
    gl.bufferData(gl.ARRAY_BUFFER, disk, gl.STATIC_DRAW);
    attribute(0, 2);
    const dotBuffer = buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
    const vec3 = 3 * Float32Array.BYTES_PER_ELEMENT;
    attribute(1, 3, 2 * vec3);
    attribute(2, 3, 2 * vec3, vec3);
    gl.vertexAttribDivisor(1, 1);
    gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);

    const buildMesh = edgeMesh();
    let edges: readonly Edge[] = [];
    let vertices = 0;
    let dotCount = 0;
    let bg: RGB = [0, 0, 0];
    let ink: RGB = [0, 0, 0];
    let meshZoom = 0;
    let meshRatio = 0;
    let bufferWidth = 0;
    let bufferHeight = 0;
    return {
      setView(nextEdges: readonly Edge[], nextDots: readonly Dot[], background: RGB, stroke: RGB) {
        edges = nextEdges;
        bg = background;
        ink = stroke;
        meshRatio = 0;
        const data = new Float32Array(nextDots.length * 6);
        for (const [i, item] of nextDots.entries()) data.set(item, i * 6);
        gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        dotCount = nextDots.length;
      },
      draw(zoom: number, pan: { x: number; y: number }, dpr: number): boolean {
        if (gl.isContextLost()) return false;
        const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
        if (width === 0 || height === 0) return false;
        // Only zoom changes screen-fixed stroke geometry; a pan moves both meshes by uniform alone.
        if (zoom !== meshZoom || dpr !== meshRatio) {
          const mesh = buildMesh(edges, zoom, dpr);
          gl.bindBuffer(gl.ARRAY_BUFFER, edgeBuffer);
          if (mesh.used !== 0)
            gl.bufferData(gl.ARRAY_BUFFER, mesh.xy, gl.STATIC_DRAW, 0, mesh.used);
          vertices = mesh.used / 2;
          meshZoom = zoom;
          meshRatio = dpr;
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        const resized = width !== bufferWidth || height !== bufferHeight;
        if (resized) {
          gl.bindRenderbuffer(gl.RENDERBUFFER, color);
          gl.renderbufferStorageMultisample(gl.RENDERBUFFER, multisamples, gl.RGBA8, width, height);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
          gl.bindRenderbuffer(gl.RENDERBUFFER, null);
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
            throw new Error('network GL: incomplete multisample target');
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, resolved);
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
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolveFrame);
          gl.framebufferTexture2D(
            gl.DRAW_FRAMEBUFFER,
            gl.COLOR_ATTACHMENT0,
            gl.TEXTURE_2D,
            resolved,
            0,
          );
          if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
            throw new Error('network GL: incomplete resolve target');
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame);
          bufferWidth = width;
          bufferHeight = height;
        }
        gl.viewport(0, 0, width, height);
        gl.clearColor(...bg, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        // Replacing an opaque sample with the same ink is idempotent. Later fills replace earlier
        // fills only at samples they cover; the resolve runs after every group has drawn.
        gl.disable(gl.BLEND);
        gl.disable(gl.DITHER);
        const use = (item: typeof lines, array: WebGLVertexArrayObject) => {
          gl.useProgram(item.program);
          gl.bindVertexArray(array);
          gl.uniform2f(item.box, width / dpr, height / dpr);
          gl.uniform2f(item.pan, pan.x, pan.y);
        };
        if (vertices !== 0) {
          use(lines, edgesVao);
          gl.uniform3f(lineColour, ...ink);
          gl.drawArrays(gl.TRIANGLES, 0, vertices);
        }
        if (dotCount !== 0) {
          use(dots, dotsVao);
          gl.uniform1f(dotZoom, zoom);
          gl.drawArraysInstanced(gl.TRIANGLE_FAN, 0, disk.length / 2, dotCount);
        }
        gl.bindVertexArray(null);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolveFrame);
        gl.blitFramebuffer(
          0,
          0,
          width,
          height,
          0,
          0,
          width,
          height,
          gl.COLOR_BUFFER_BIT,
          gl.NEAREST,
        );
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, resolved);
        gl.useProgram(presenter);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0);
        if (resized && gl.getError() !== gl.NO_ERROR)
          throw new Error('network GL: multisample resolve failed');
        return true;
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
};
