import { linkProgram } from '../gl2/geometry-layer.ts';

const source = {
  vertex: /* glsl */ `#version 300 es
void main() {
  gl_Position = vec4(vec2((gl_VertexID % 2) * 2 - 1, (gl_VertexID / 2) * 2 - 1), 0.0, 1.0);
}`,
  fragment: /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D labels;
out vec4 pixel;
void main() {
  pixel = texelFetch(labels, ivec2(gl_FragCoord.xy), 0);
}`,
};

/** Transfer the very same backing the two-layer arm paints, without readback or rescaling. */
export const labelComposite = (gl: WebGL2RenderingContext, sheet: HTMLCanvasElement) => {
  const program = linkProgram(gl, 'label composite', source);
  const texture = gl.createTexture();
  if (texture === null) {
    gl.deleteProgram(program);
    throw new Error('network GL: no label texture');
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  // Canvas row zero is its top. Flip on upload so gl_FragCoord addresses matching device pixels.
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program, 'labels'), 0);
  let width = 0;
  let height = 0;
  return {
    draw() {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (sheet.width !== width || sheet.height !== height) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
        width = sheet.width;
        height = sheet.height;
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      }
      // Geometry leaves the viewport at the full backing, a default framebuffer and no bound VAO.
      gl.useProgram(program);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    destroy() {
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    },
  };
};
