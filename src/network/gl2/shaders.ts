import { METRICS } from '../geometry.ts';

// Attributes stay in model px except radii and fan offsets. The camera projects once; extrusion,
// clipping and coverage then use CSS px (the AA fringe alone depends on DPR).
const camera = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 box;
uniform vec2 pan;
uniform float zoom;
uniform float dpr;
vec2 perp(vec2 v) { return vec2(-v.y, v.x); }
vec4 project(vec2 p) {
  return vec4(p * vec2(2.0, -2.0) / box + vec2(-1.0, 1.0), 0.0, 1.0);
}
vec2 corner(int i) { return vec2((i % 2) * 2 - 1, (i / 2) * 2 - 1); }
`;

const edge = /* glsl */ `
layout(location = 0) in vec4 ends;
layout(location = 1) in vec2 shape; // target radius, signed control-point offset
void edgeFrame(out vec2 a, out vec2 axis, out float chord, out float bend) {
  a = ends.xy * zoom + pan;
  vec2 centres = (ends.zw - ends.xy) * zoom;
  float span = length(centres);
  axis = span > 0.0 ? centres / span : vec2(1.0, 0.0);
  chord = span - (shape.x + 1.0);
  bend = shape.y;
}
`;

const ink = /* glsl */ `#version 300 es
precision highp float;
uniform vec3 colour;
uniform float dpr;
// rgb = the cleared colour; a = 1 while line ink joins as a coverage union (blend equation MIN or MAX).
uniform vec4 ground;
out vec4 pixel;
// Line ink of one colour. Under the union the layer keeps the strongest coverage a pixel received;
// repeated alpha blends would thin a pixel that two primitives each cover in part.
vec4 inked(vec3 rgb, float amount) {
  return ground.a == 1.0 ? vec4(mix(ground.rgb, rgb, amount), 1.0) : vec4(rgb, amount);
}
// Linear coverage across the pixel's projected footprint. Its maximum is sqrt(2) device px;
// the proxy geometry extends one full device px past the ink.
float coverage(float inside, vec2 unitNormal) {
  return clamp(0.5 + inside * dpr / (abs(unitNormal.x) + abs(unitNormal.y)), 0.0, 1.0);
}
`;

const halfWidth = `const float halfWidth = ${String(METRICS.lineWidth / 2)};
`;

export const stroke = {
  vertex:
    camera +
    edge +
    halfWidth +
    /* glsl */ `
uniform int segments;
out float across;
out float param;
flat out vec2 start;
flat out vec2 axis;
flat out float chord;
flat out float bend;
flat out int tight;
void main() {
  edgeFrame(start, axis, chord, bend);
  float pad = halfWidth + 1.0 / dpr;
  // The offset ribbon folds when the curvature radius drops below pad. If its normals turn
  // too far in one segment, its width also shrinks. Shade that quadratic in a small proxy quad.
  float slope = abs(chord);
  tight = bend != 0.0 && (slope * slope < 4.0 * abs(bend) * pad ||
    slope * float(segments) < 4.0 * abs(bend) / 0.3) ? 1 : 0;
  if (tight == 1) {
    vec2 c = corner(min(gl_VertexID, 3)) * 0.5 + 0.5;
    vec2 low = vec2(min(chord, 0.0), min(bend * 0.5, 0.0)) - pad;
    vec2 high = vec2(max(chord, 0.0), max(bend * 0.5, 0.0)) + pad;
    vec2 q = mix(low, high, c);
    gl_Position = project(start + axis * q.x + perp(axis) * q.y);
    across = 0.0;
    param = 0.0;
    return;
  }
  int row = gl_VertexID / 2;
  float t = clamp(float(row - 1) / float(segments), 0.0, 1.0);
  vec2 q = vec2(t * chord, 2.0 * bend * t * (1.0 - t));
  vec2 tangent = vec2(chord, 2.0 * bend * (1.0 - 2.0 * t));
  vec2 dir = chord == 0.0 && bend == 0.0 ? vec2(1.0, 0.0) : normalize(tangent);
  // The first and last extra sections cover the antialiasing fringe at the butt caps.
  if (row == 0) q -= dir / dpr;
  if (row == segments + 2) q += dir / dpr;
  across = pad * float(gl_VertexID % 2 * 2 - 1);
  q += perp(dir) * across;
  param = t;
  gl_Position = project(start + axis * q.x + perp(axis) * q.y);
}
`,
  fragment:
    ink +
    halfWidth +
    /* glsl */ `
uniform vec2 box;
in float across;
in float param;
flat in vec2 start;
flat in vec2 axis;
flat in float chord;
flat in float bend;
flat in int tight;
vec2 world(vec2 v) { return axis * v.x + vec2(-axis.y, axis.x) * v.y; }
vec2 normal(vec2 v) { return vec2(-v.y, v.x); }
float cap(vec2 p, vec2 dir) { return coverage(dot(p, dir), world(dir)); }
float capCoverage(vec2 p, vec2 dir) {
  vec2 n = normal(dir);
  return min(cap(p, dir), coverage(halfWidth - abs(dot(p, n)), world(n)));
}
float cubic(float u, float a, float b, float c) { return (a * u * u + b) * u + c; }
float tightCoverage(vec2 p, vec2 first, vec2 last) {
  // In midpoint coordinates u=2t−1, Q(u)=(s·u, h·(1−u²)). Stationary squared
  // distances solve a cubic; its derivative splits the domain into monotone intervals.
  float s = chord * 0.5;
  float h = bend * 0.5;
  p.x -= s;
  // Cull proxy pixels outside the curve's possible x interval at this y before solving cubics.
  // A one-device-pixel fringe covers every nonzero AA sample and the cap calculation below.
  float pad = halfWidth + 1.0 / dpr;
  float y0 = (p.y - pad) / h;
  float y1 = (p.y + pad) / h;
  float minY = min(y0, y1);
  float maxY = max(y0, y1);
  if (minY > 1.0 || maxY < 0.0) return 0.0;
  float minX = abs(s) * sqrt(max(0.0, 1.0 - maxY));
  float maxX = abs(s) * sqrt(min(1.0, 1.0 - minY));
  if (abs(p.x) < minX - pad || abs(p.x) > maxX + pad) return 0.0;
  float a = 2.0 * h * h;
  float b = s * s + 2.0 * h * (p.y - h);
  float c = -s * p.x;
  float divider = min(1.0, sqrt(max(0.0, -b / (3.0 * a))));
  float amount = 0.0;
  for (int i = 0; i < 3; ++i) {
    float lo = i == 0 ? -1.0 : i == 1 ? -divider : divider;
    float hi = i == 0 ? -divider : i == 1 ? divider : 1.0;
    float f = cubic(lo, a, b, c);
    float g = cubic(hi, a, b, c);
    if (lo == hi || f * g > 0.0) continue;
    if (f == 0.0) hi = lo;
    else if (g == 0.0) lo = hi;
    for (int j = 0; j < 15; ++j) {
      float mid = (lo + hi) * 0.5;
      float value = cubic(mid, a, b, c);
      if (value == 0.0) { lo = mid; hi = mid; break; }
      if ((value > 0.0) == (f > 0.0)) lo = mid;
      else hi = mid;
    }
    float u = (lo + hi) * 0.5;
    if (u <= -1.0 || u >= 1.0) continue;
    vec2 delta = p - vec2(s * u, h * (1.0 - u * u));
    float d = length(delta);
    vec2 n = d > 0.0 ? delta / d : normal(first);
    amount = max(amount, coverage(halfWidth - d, world(n)));
  }
  // An endpoint contributes only its butt-cap fringe, not a semicircle around the endpoint.
  vec2 from = p + vec2(s, 0.0);
  vec2 to = p - vec2(s, 0.0);
  if (abs(dot(from, first)) <= 1.0 / dpr) amount = max(amount, capCoverage(from, first));
  if (abs(dot(to, last)) <= 1.0 / dpr) amount = max(amount, capCoverage(to, -last));
  return amount;
}
void main() {
  if (chord == 0.0 && bend == 0.0) discard;
  vec2 screen = vec2(gl_FragCoord.x, box.y * dpr - gl_FragCoord.y) / dpr - start;
  vec2 p = vec2(dot(screen, axis), dot(screen, normal(axis)));
  vec2 first = normalize(vec2(chord, 2.0 * bend));
  vec2 last = normalize(vec2(chord, -2.0 * bend));
  float amount;
  if (tight == 1) amount = tightCoverage(p, first, last);
  else {
    vec2 dir = normalize(vec2(chord, 2.0 * bend * (1.0 - 2.0 * param)));
    amount = coverage(halfWidth - abs(across), world(normal(dir)));
    if (param < 0.5) amount = min(amount, cap(p, first));
    if (param >= 0.5) amount = min(amount, cap(vec2(chord, 0.0) - p, last));
  }
  pixel = inked(colour, amount);
}
`,
};

export const head = {
  vertex:
    camera +
    edge +
    /* glsl */ `
out vec2 local;
flat out vec2 tangent;
void main() {
  vec2 a, axis;
  float chord, bend;
  edgeFrame(a, axis, chord, bend);
  // Straight heads keep the direction to the target, even if the trimmed stroke reverses.
  tangent = bend == 0.0 ? axis : normalize(chord * axis - 2.0 * bend * perp(axis));
  float pad = 1.0 / dpr;
  local = vec2(-3.5, 0.0) + corner(gl_VertexID) * (vec2(3.5, 3.0) + pad);
  gl_Position = project(a + axis * chord + local.x * tangent + local.y * perp(tangent));
}
`,
  fragment:
    ink +
    /* glsl */ `
in vec2 local;
flat in vec2 tangent;
// Offset from the nearest point of segment a → b.
vec2 off(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return p - a - e * clamp(dot(p - a, e) / dot(e, e), 0.0, 1.0);
}
void main() {
  // Euclidean distance to the triangle, apex at the origin: a minimum of half-plane coverages reads
  // short past a corner by the sine of its half-angle, which inks pixels up to 1.8 device px off the tip.
  vec2 apex = vec2(0.0), port = vec2(-7.0, 3.0), star = vec2(-7.0, -3.0);
  vec2 near = off(local, apex, port);
  vec2 other = off(local, port, star);
  if (dot(other, other) < dot(near, near)) near = other;
  other = off(local, star, apex);
  if (dot(other, other) < dot(near, near)) near = other;
  float gap = length(near);
  bool inside = local.x > -7.0 && 3.0 * local.x + 7.0 * abs(local.y) < 0.0;
  vec2 unit = gap > 0.0 ? near / gap : vec2(1.0, 0.0);
  vec2 side = vec2(-tangent.y, tangent.x);
  pixel = inked(colour, coverage(inside ? gap : -gap, unit.x * tangent + unit.y * side));
}
`,
};

export const dot = {
  vertex:
    camera +
    /* glsl */ `
layout(location = 0) in vec3 point;
layout(location = 1) in vec3 fill;
out vec2 local;
flat out float radius;
flat out vec3 rgb;
void main() {
  radius = point.z;
  rgb = fill;
  local = corner(gl_VertexID) * (radius + 1.0 / dpr);
  gl_Position = project(point.xy * zoom + pan + local);
}
`,
  fragment:
    ink +
    /* glsl */ `
in vec2 local;
flat in float radius;
flat in vec3 rgb;
void main() {
  float r = length(local);
  pixel = vec4(rgb, coverage(radius - r, r > 0.0 ? local / r : vec2(1.0, 0.0)));
}
`,
};
