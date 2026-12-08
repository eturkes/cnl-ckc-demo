import { dot, head, stroke } from './shaders.ts';

type RGB = readonly [number, number, number];
export type Edge = readonly [
  ax: number,
  ay: number,
  bx: number,
  by: number,
  rim: number,
  bend: number,
];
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

const programOf = (
  gl: WebGL2RenderingContext,
  name: string,
  source: { vertex: string; fragment: string },
) => {
  const program = linkProgram(gl, name, source);
  return {
    program,
    box: gl.getUniformLocation(program, 'box'),
    pan: gl.getUniformLocation(program, 'pan'),
    zoom: gl.getUniformLocation(program, 'zoom'),
    dpr: gl.getUniformLocation(program, 'dpr'),
    segments: gl.getUniformLocation(program, 'segments'),
    colour: gl.getUniformLocation(program, 'colour'),
    ground: gl.getUniformLocation(program, 'ground'),
  };
};

interface Batch {
  readonly segments: number;
  readonly count: number;
  readonly vao: WebGLVertexArrayObject;
}

export const geometryLayer = (gl: WebGL2RenderingContext) => {
  const programs: ReturnType<typeof programOf>[] = [];
  const buffers: WebGLBuffer[] = [];
  const arrays: WebGLVertexArrayObject[] = [];
  const destroy = () => {
    for (const { program } of programs) gl.deleteProgram(program);
    for (const buffer of buffers) gl.deleteBuffer(buffer);
    for (const vao of arrays) gl.deleteVertexArray(vao);
  };
  const program = (name: string, source: { vertex: string; fragment: string }) => {
    const item = programOf(gl, name, source);
    programs.push(item);
    return item;
  };
  const buffer = () => {
    const item = gl.createBuffer();
    if (item === null) throw new Error('network GL: no instance buffer');
    buffers.push(item);
    return item;
  };
  const vao = () => {
    const item = gl.createVertexArray();
    if (item === null) throw new Error('network GL: no vertex array');
    arrays.push(item);
    return item;
  };
  const stride = 6 * Float32Array.BYTES_PER_ELEMENT;
  const bindInstances = (
    items: WebGLBuffer,
    array: WebGLVertexArrayObject,
    tuple: readonly [number, number],
    offset = 0,
  ) => {
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, items);
    let byte = offset * stride;
    tuple.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, byte);
      gl.vertexAttribDivisor(i, 1);
      byte += size * Float32Array.BYTES_PER_ELEMENT;
    });
  };
  try {
    const strokes = program('strokes', stroke);
    const heads = program('heads', head);
    const dots = program('dots', dot);
    const edgeBuffer = buffer();
    const dotBuffer = buffer();
    const allEdges = vao();
    const allDots = vao();
    const buckets = new Map<number, WebGLVertexArrayObject>();
    bindInstances(edgeBuffer, allEdges, [4, 2]);
    bindInstances(dotBuffer, allDots, [3, 3]);
    gl.bindVertexArray(null);

    let batches: Batch[] = [];
    let edgeCount = 0;
    let dotCount = 0;
    let bg: RGB = [0, 0, 0];
    let line: RGB = [0, 0, 0];
    let ratio = 0;
    let edges: readonly Edge[] = [];
    const uploadEdges = (dpr: number) => {
      const groups = new Map<number, Edge[]>();
      for (const item of edges) {
        // Quadratic centerline error <= |offset| / (2 N²) CSS px (Wang bound). Reserve the
        // rest of the 0.25 device px contour allowance for ribbon approximation and float error.
        const wanted = Math.max(1, Math.sqrt((Math.abs(item[5]) * dpr) / (2 * 0.0625)));
        const segments = 2 ** Math.ceil(Math.log2(wanted));
        const batch = groups.get(segments);
        if (batch === undefined) groups.set(segments, [item]);
        else batch.push(item);
      }
      const data = new Float32Array(edges.length * 6);
      let offset = 0;
      batches = [];
      for (const [segments, group] of groups) {
        let array = buckets.get(segments);
        if (array === undefined) {
          array = vao();
          buckets.set(segments, array);
        }
        bindInstances(edgeBuffer, array, [4, 2], offset);
        batches.push({ segments, count: group.length, vao: array });
        for (const [i, item] of group.entries()) data.set(item, (offset + i) * 6);
        offset += group.length;
      }
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, edgeBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      edgeCount = offset;
      ratio = dpr;
    };
    return {
      setView(
        nextEdges: readonly Edge[],
        nextDots: readonly Dot[],
        background: RGB,
        strokeColour: RGB,
        dpr: number,
      ) {
        edges = nextEdges;
        bg = background;
        line = strokeColour;
        uploadEdges(dpr);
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
        if (dpr !== ratio) uploadEdges(dpr);
        gl.viewport(0, 0, width, height);
        gl.clearColor(...bg, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        // Strokes and heads share one colour over the cleared ground: where that colour is ordered against
        // the ground channel by channel, MIN or MAX joins their coverages as a union, as one Canvas path
        // would. Mixed tokens fall back to alpha blends.
        const lighter = line.every((channel, i) => channel >= (bg[i] ?? 0));
        const darker = line.every((channel, i) => channel <= (bg[i] ?? 0));
        const union = lighter || darker;
        const use = (item: typeof strokes, joined = false) => {
          gl.useProgram(item.program);
          gl.uniform2f(item.box, width / dpr, height / dpr);
          gl.uniform2f(item.pan, pan.x, pan.y);
          gl.uniform1f(item.zoom, zoom);
          gl.uniform1f(item.dpr, dpr);
          gl.uniform3f(item.colour, ...line);
          gl.uniform4f(item.ground, ...bg, joined ? 1 : 0);
        };
        if (union) gl.blendEquation(lighter ? gl.MAX : gl.MIN);
        use(strokes, union);
        for (const batch of batches) {
          gl.bindVertexArray(batch.vao);
          gl.uniform1i(strokes.segments, batch.segments);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (batch.segments + 3), batch.count);
        }
        if (edgeCount !== 0) {
          use(heads, union);
          gl.bindVertexArray(allEdges);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, edgeCount);
        }
        gl.blendEquation(gl.FUNC_ADD);
        if (dotCount !== 0) {
          use(dots);
          gl.bindVertexArray(allDots);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, dotCount);
        }
        gl.bindVertexArray(null);
        return true;
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
};
