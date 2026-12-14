const projection = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 box;
uniform vec2 pan;
vec4 project(vec2 p) {
  return vec4((p + pan) * vec2(2.0, -2.0) / box + vec2(-1.0, 1.0), 0.0, 1.0);
}
`;

export const edge = {
  vertex:
    projection +
    /* glsl */ `
layout(location = 0) in vec2 point;
void main() { gl_Position = project(point); }
`,
  fragment: /* glsl */ `#version 300 es
precision highp float;
uniform vec3 colour;
out vec4 pixel;
void main() { pixel = vec4(colour, 1.0); }
`,
};

export const dot = {
  vertex:
    projection +
    /* glsl */ `
layout(location = 0) in vec2 unit;
layout(location = 1) in vec3 point;
layout(location = 2) in vec3 fill;
uniform float zoom;
flat out vec3 colour;
void main() {
  colour = fill;
  gl_Position = project(point.xy * zoom + unit * point.z);
}
`,
  fragment: /* glsl */ `#version 300 es
precision highp float;
flat in vec3 colour;
out vec4 pixel;
void main() { pixel = vec4(colour, 1.0); }
`,
};
// A multisample FBO resolves only to a matching format, which a browser owns for the canvas.
export const present = {
  vertex: /* glsl */ `#version 300 es
void main() {
  vec2 uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}
`,
  fragment: /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D resolved;
out vec4 pixel;
void main() { pixel = texelFetch(resolved, ivec2(gl_FragCoord.xy), 0); }
`,
};
