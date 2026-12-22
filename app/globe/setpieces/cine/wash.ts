import { Vector4 } from "three";

const WAKES = 12;
const SPOTS = 14;

export const WASH_GLSL = /* glsl */ `
uniform vec4 uWakeA[${WAKES}];
uniform vec4 uWakeB[${WAKES}];
uniform vec4 uSpot[${SPOTS}];
uniform float uBend[${WAKES}];
float washFoam(vec2 p, out vec2 heave) {
  float foam = 0.0;
  heave = vec2(0.0);
  vec4 n = textureLod(tNoise, vec3(p * 9.0, uTime * 0.02), 0.0);
  vec4 m = textureLod(tNoise, vec3(p * 41.0, uTime * 0.05), 0.0);
  vec4 l = textureLod(tNoise, vec3(p * 131.0, uTime * 0.09), 0.0);
  float torn = n.r * 0.45 + m.r * 0.4 + l.r * 0.35 - 0.62;
  for (int i = 0; i < ${WAKES}; i++) {
    vec4 b = uWakeB[i];
    if (b.z <= 0.0) continue;
    vec4 a = uWakeA[i];
    vec2 d = p - a.xy;
    float ahead = dot(d, a.zw);
    float side = dot(d, vec2(a.w, -a.z));
    if (uBend[i] != 0.0) {
      float turn = 1.0 / uBend[i];
      float hand = sign(turn);
      vec2 arm2 = vec2(-ahead, hand * (turn - side));
      ahead = -atan(arm2.x, arm2.y) * abs(turn);
      side = turn - hand * length(arm2);
    }
    float back = b.x * 0.5 - ahead;
    if (back < -b.y || back > b.x + b.w) continue;
    float x = abs(side);
    float beam = b.y * 0.5;
    float along = clamp(back / b.x, 0.0, 1.0);
    float hullEdge = beam * sqrt(clamp(along * 5.0, 0.0, 1.0));
    float arm = hullEdge + max(back, 0.0) * 0.2 * smoothstep(0.0, 0.5, along);
    float width = b.y * 0.09 + max(back, 0.0) * 0.035;
    float crest = exp(-pow((x - arm - width) / width, 2.0)) * exp(-max(back, 0.0) / (b.x * 0.9)) * smoothstep(-0.02, 0.05, along);
    float skirtFoam = smoothstep(beam * 1.75, beam * 0.95, x) * step(back, b.x) * smoothstep(-0.02, 0.08, along) * 0.75;
    float t = back - b.x * 0.93;
    float wide = beam * 0.95 + max(t, 0.0) * 0.05;
    float trail = smoothstep(wide, wide * 0.35, x) * smoothstep(0.0, b.y * 0.4, t) * exp(-max(t, 0.0) / (b.w * 0.42)) * smoothstep(b.w, b.w * 0.6, t);
    float cusp = smoothstep(0.42, 0.3, x / max(back, 0.001)) * exp(-max(t, 0.0) / (b.w * 0.5));
    float wave = sin((back - x * 0.6) * 6.2832 / max(b.x * 0.16, 0.004)) * cusp * b.z;
    heave += (a.zw * 0.1 + vec2(a.w, -a.z) * sign(side) * 0.07) * wave * step(0.0, back);
    foam = max(foam, b.z * max(max(crest * 1.15, skirtFoam), trail * 0.95));
  }
  for (int i = 0; i < ${SPOTS}; i++) {
    vec4 s = uSpot[i];
    if (s.w <= 0.0) continue;
    float r = length(p - s.xy) / s.z;
    foam = max(foam, s.w * smoothstep(1.0, 0.45, r));
    heave += normalize(p - s.xy + 1e-6) * sin(r * 19.0) * smoothstep(1.7, 0.8, r) * smoothstep(0.3, 0.8, r) * s.w * 0.12;
  }
  return clamp(smoothstep(0.0, 0.42, foam + torn * 1.1 - 0.34) * step(0.02, foam) * min(1.0, foam * 1.5), 0.0, 1.0);
}
`;

export const RIPPLE_GLSL = /* glsl */ `
float rippleLod(float f, float foot) {
  return max(log2(foot * f * 80.0) - 0.6, 0.0);
}
float rippleKeep(float f, float foot) {
  return smoothstep(0.34, 0.09, foot * f);
}
float rippleSlice(vec2 p, float f) {
  return dot(p, vec2(0.387, 0.271)) * f;
}
vec2 ripples(vec2 p, float foot, out float gust) {
  const mat2 w = mat2(0.86, 0.51, -0.51, 0.86);
  vec2 q = w * p;
  vec4 broad = textureLod(tNoise, vec3(p * 0.62 + uTime * 0.0016, 0.3), 0.0);
  vec4 patchy = textureLod(tNoise, vec3(q * vec2(1.7, 4.6) + uTime * 0.004, 0.7), 0.0);
  gust = smoothstep(0.34, 0.68, broad.b * 0.55 + patchy.a * 0.45);
  vec2 bent = q + (patchy.ba - 0.5) * 0.005;
  vec4 a = textureLod(tNoise, vec3(bent * vec2(19.0, 7.0) - vec2(uTime * 0.085, 0.0), uTime * 0.03 + rippleSlice(p, 9.0)), rippleLod(19.0, foot));
  vec4 b = textureLod(tNoise, vec3(bent.yx * vec2(25.0, 61.0) - vec2(0.0, uTime * 0.15), uTime * 0.06 + rippleSlice(p, 38.0)), rippleLod(61.0, foot));
  vec4 c = textureLod(tNoise, vec3(bent * vec2(190.0, 88.0) - vec2(uTime * 0.27, 0.0), uTime * 0.11 + rippleSlice(p, 130.0)), rippleLod(190.0, foot));
  vec4 d = textureLod(tNoise, vec3(bent.yx * vec2(270.0, 560.0) - vec2(0.0, uTime * 0.47), uTime * 0.2 + rippleSlice(p, 390.0)), rippleLod(560.0, foot));
  vec2 s = (a.ba - 0.5) * 0.07 + (b.ba - 0.5) * 0.14 * mix(0.45, 1.0, gust) * rippleKeep(25.0, foot) + ((c.ba - 0.5) * 0.24 * rippleKeep(88.0, foot) + (d.ba - 0.5) * 0.26 * rippleKeep(270.0, foot)) * mix(0.22, 1.0, gust);
  s.y *= 0.55;
  return s * w;
}
`;

export class Wash {
  readonly uniforms = {
    uWakeA: { value: Array.from({ length: WAKES }, () => new Vector4()) },
    uWakeB: { value: Array.from({ length: WAKES }, () => new Vector4()) },
    uSpot: { value: Array.from({ length: SPOTS }, () => new Vector4()) },
    uBend: { value: new Float32Array(WAKES) },
  };
  private wakes = 0;
  private spots = 0;

  begin() {
    for (const row of this.uniforms.uWakeB.value) row.z = 0;
    for (const row of this.uniforms.uSpot.value) row.w = 0;
    this.wakes = this.spots = 0;
  }

  wake(
    x: number,
    z: number,
    yaw: number,
    length: number,
    beam: number,
    strength: number,
    trail: number,
    bend = 0
  ) {
    if (this.wakes >= WAKES || strength <= 0) return;
    this.uniforms.uWakeA.value[this.wakes]!.set(
      x,
      z,
      Math.sin(yaw),
      Math.cos(yaw)
    );
    this.uniforms.uBend.value[this.wakes] = bend;
    this.uniforms.uWakeB.value[this.wakes++]!.set(
      length,
      beam,
      strength,
      trail
    );
  }

  spot(x: number, z: number, radius: number, strength: number) {
    if (this.spots >= SPOTS || strength <= 0.01) return;
    this.uniforms.uSpot.value[this.spots++]!.set(x, z, radius, strength);
  }
}
