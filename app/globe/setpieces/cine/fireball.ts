import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  GLSL3,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
} from "three";
import { shockRadius, shockTime } from "./burst";
import { ENV_GLSL } from "./env";
import { ramp } from "./shots";
import type { CineStage } from "./stage";

const CENTRE = 0.0305;

export function shellRadius(age: number) {
  if (age <= 0) return 0;
  return age < 0.1
    ? 0.585 * age ** 0.4
    : 0.2329 + 0.075 * (1 - Math.exp(-(age - 0.1) / 0.45));
}

const shellVertex = /* glsl */ `
in vec3 aRing;
uniform float uR;
uniform float uAge;
uniform sampler3D tShape;
out vec3 vUnit;
out vec3 vWorld;
out float vKind;
out float vCrack;
void main() {
  float a = aRing.x;
  float h = aRing.y;
  vKind = aRing.z;
  vec2 dir = vec2(sin(a), cos(a));
  vec3 p;
  if (vKind < 0.5) {
    float r = sqrt(max(1.0 - h * h, 0.0));
    float base = -0.0305 / uR;
    float up = h - base;
    float belt = smoothstep(0.0011, 0.004, uAge) * smoothstep(0.2, 0.0, up) * step(0.0, up);
    r = max(r, belt * (1.0 + (0.2 - up) * 0.32));
    vUnit = vec3(dir.x * r, h, dir.y * r);
    p = vec3(0.0, 0.0305, 0.0) + vUnit * uR;
    vCrack = 1.0;
  } else {
    float grown = smoothstep(0.0012, 0.014, uAge);
    float u = h;
    float spread = mix(0.96, 1.04 + 0.3 * grown, u);
    vec3 cell = vec3(dir.x * spread, 0.3 + uAge * 1.6, dir.y * spread);
    vec4 n = textureLod(tShape, cell * 0.9, 0.0);
    vec4 m = textureLod(tShape, cell * vec3(2.6, 1.0, 2.6), 0.0);
    spread += (n.r - 0.6) * 0.34 * grown * u;
    float tall = 0.17 * grown * (1.0 - u * u) * (0.55 + (n.r - 0.5) * 0.7 + (m.r - 0.55) * 0.55);
    vCrack = u;
    vUnit = vec3(dir.x * spread, tall, dir.y * spread);
    p = vec3(dir.x * spread * uR, max(tall, 0.0) * uR, dir.y * spread * uR);
  }
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const shellFragment = /* glsl */ `
in vec3 vUnit;
in vec3 vWorld;
in float vKind;
in float vCrack;
out vec4 outColor;
${ENV_GLSL}
uniform float uR;
uniform float uAge;
uniform float uGain;
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  vec3 v = normalize(cameraPosition - vWorld);
  float ms = uAge * 1000.0;
  vec3 hot = vec3(1.0, 0.93, 0.8);
  vec3 warm = vec3(1.0, 0.66, 0.34);
  vec3 c;
  if (vKind < 0.5) {
    vec3 n = normalize(vUnit);
    float mu = clamp(dot(n, v), 0.0, 1.0);
    vec4 big = textureLod(tNoise, n * 0.33 + 0.2, 0.0);
    vec4 mid = textureLod(tNoise, n * 0.9 + 0.5, 0.0);
    vec4 fine = textureLod(tNoise, n * 3.7, 0.0);
    float up = (vWorld.y) / uR;
    float line = mix(-0.2, 2.1, smoothstep(2.6, 11.0, ms));
    float below = smoothstep(0.05, -0.02, up - line + (big.b - 0.5) * 0.22 + (mid.b - 0.5) * 0.1);
    float skin = 0.42 + 0.34 * below + (big.b - 0.5) * 0.5 + (mid.r - 0.6) * 0.22 + (fine.r - 0.6) * 0.1;
    skin = mix(1.05, skin, smoothstep(0.6, 9.0, ms));
    skin *= mix(1.0, 0.62, smoothstep(14.0, 60.0, ms));
    float rim = pow(1.0 - mu, 5.0);
    skin += rim * 1.15 + pow(1.0 - mu, 1.8) * 0.16;
    float spot = 0.0;
    for (int i = 0; i < 26; i++) {
      float k = float(i) + 1.0;
      float az = hash(k) * 6.2831853;
      float el = 0.04 + hash(k * 3.1) * 1.25;
      vec3 d = vec3(sin(az) * cos(el), sin(el), cos(az) * cos(el));
      float size = mix(0.012, 0.052, pow(hash(k * 7.7), 4.0)) * (1.0 + 0.5 * smoothstep(0.0, 20.0, ms));
      float away = length(n - d) + (fine.b - 0.5) * 0.03;
      spot = max(spot, smoothstep(size, size * 0.7, away) * (0.45 + 0.55 * hash(k * 5.3)));
    }
    spot = max(spot, smoothstep(0.73, 0.8, fine.r) * 0.35 * (1.0 - big.b));
    skin += spot * 0.95;
    float belt = smoothstep(0.2, 0.15, up) * smoothstep(1.6, 4.5, ms);
    skin = mix(skin, 0.98 - 0.35 * smoothstep(8.0, 55.0, ms) + (mid.b - 0.5) * 0.16, belt * 0.85);
    c = mix(warm, hot, clamp(skin, 0.0, 1.0)) * skin;
    c = mix(c, c * vec3(1.0, 0.72, 0.46), smoothstep(18.0, 62.0, ms) * 0.75);
  } else {
    vec3 cell = vec3(vUnit.x, 0.3 + uAge * 1.6, vUnit.z);
    vec4 mid = textureLod(tNoise, cell * vec3(2.6, 1.0, 2.6) + vec3(0.0, vUnit.y * 1.4, 0.0), 0.0);
    vec4 fine = textureLod(tNoise, cell * vec3(8.3, 1.0, 8.3) + vec3(0.0, vUnit.y * 5.0, 0.0), 0.0);
    float lump = smoothstep(0.34, 0.6, mid.r * 0.66 + fine.r * 0.3);
    lump *= mix(1.0, 0.55, smoothstep(0.6, 1.0, vCrack));
    c = mix(vec3(0.42, 0.1, 0.02), mix(warm, hot, lump), lump) * (0.3 + 0.8 * lump);
    c *= mix(1.0, 0.72, smoothstep(20.0, 62.0, ms));
  }
  float lum = dot(c, vec3(0.3, 0.5, 0.2));
  outColor = vec4(c * (0.35 + 1.1 * lum) * uGain, 1.0);
}
`;

function shellGeometry() {
  const ring: number[] = [];
  const index: number[] = [];
  const around = 224;
  const add = (rows: number, kind: number, at: (u: number) => number) => {
    const first = ring.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= around; i++)
        ring.push((i / around) * Math.PI * 2, at(j / rows), kind);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < around; i++) {
        const a = first + j * (around + 1) + i;
        index.push(
          a,
          a + 1,
          a + around + 1,
          a + 1,
          a + around + 2,
          a + around + 1
        );
      }
  };
  add(72, 0, (u) => Math.sin((u - 0.5) * Math.PI));
  add(30, 1, (u) => u);
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "aRing",
    new BufferAttribute(new Float32Array(ring), 3)
  );
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(ring.length), 3)
  );
  geometry.setIndex(index);
  return geometry;
}

export class Shell {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly uniforms;

  constructor(private readonly stage: CineStage) {
    this.uniforms = {
      uR: { value: 0.01 },
      uAge: { value: 0 },
      uGain: { value: 1 },
      tShape: stage.env.tNoise,
    };
    this.mesh = new Mesh(
      shellGeometry(),
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: `precision highp sampler3D;\n${shellVertex}`,
        fragmentShader: shellFragment,
        uniforms: { ...stage.env, ...this.uniforms },
        side: 2,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    stage.scene.add(this.mesh);
  }

  update(age: number, gain = 1) {
    this.mesh.visible = age > 0;
    if (age <= 0) return;
    const r = shellRadius(age);
    this.uniforms.uR.value = r;
    this.uniforms.uAge.value = age;
    this.uniforms.uGain.value = gain;
    const env = this.stage.env;
    env.uBurstPos.value.set(0, CENTRE + r * 0.35, 0);
    const power = 0.24 * gain * ramp(0, 0.0006, age);
    env.uBurstLight.value.setRGB(power, power * 0.72, power * 0.44);
    env.uShock.value = r;
  }
}

export class Shock {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly uniforms = { uPower: { value: 0 } };

  constructor(stage: CineStage) {
    this.mesh = new Mesh(
      new SphereGeometry(1, 96, 40, 0, Math.PI * 2, 0, Math.PI / 2),
      new ShaderMaterial({
        glslVersion: GLSL3,
        uniforms: this.uniforms,
        vertexShader: /* glsl */ `
out vec3 vOut;
out vec3 vAt;
void main() {
  vOut = position;
  vAt = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`,
        fragmentShader: /* glsl */ `
in vec3 vOut;
in vec3 vAt;
out vec4 outColor;
uniform float uPower;
void main() {
  float graze = 1.0 - abs(dot(normalize(vOut), normalize(cameraPosition - vAt)));
  outColor = vec4(vec3(1.0, 0.93, 0.84) * (pow(graze, 14.0) + 0.05 * pow(graze, 3.0)) * uPower, 1.0);
}`,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    stage.scene.add(this.mesh);
  }

  update(radius: number, power: number) {
    this.mesh.visible = power > 0.002;
    this.mesh.scale.setScalar(Math.max(radius, 0.001));
    this.uniforms.uPower.value = power;
  }
}

function patched(
  source: string,
  pairs: readonly (readonly [string, string])[]
) {
  let out = source;
  for (const [from, to] of pairs) {
    if (!out.includes(from))
      throw new Error(`volume patch: ${from.slice(0, 40)}`);
    out = out.replace(from, () => to);
  }
  return out;
}

export function groundCloud(stage: CineStage) {
  const uniforms = {
    uViolet: { value: 0 },
    uDawn: { value: -10 },
    uTwist: { value: 0 },
    uLobe: { value: 0 },
    uFire: { value: 0 },
    uKnob: { value: 0 },
    uShift: { value: 0 },
    uSoft: { value: 0 },
  };
  const material = stage.volume.material;
  Object.assign(material.uniforms, uniforms);
  material.fragmentShader = patched(material.fragmentShader, [
    [
      "uniform float uFar;",
      "uniform float uFar;\nuniform float uViolet;\nuniform float uDawn;\nuniform float uTwist;\nuniform float uLobe;\nuniform float uFire;\nuniform float uKnob;\nuniform float uShift;\nuniform float uSoft;\nfloat gGrain = 0.6;",
    ],
    [
      "float dCap = mix(smin(dTube, dDome, R * 0.3)",
      "float dCrown = length(vec3(q.x - R * 0.08, (q.y - H - R * 0.46) * 1.02, q.z + R * 0.06)) - R * 0.66;\n  dDome = mix(dDome, smin(dDome, dCrown, R * 0.42), uLobe);\n  float dCap = mix(smin(dTube, dDome, R * 0.3)",
    ],
    [
      "vec3 u = vec3(q.x, q.y * 0.7 - uRise, q.z) / max(uStem.x * 5.2, 0.34);",
      "float screw = q.y * uTwist / max(uStem.x, 0.05);\n    float cw = cos(screw);\n    float sw = sin(screw);\n    vec3 u = vec3(q.x * cw - q.z * sw, q.y * 0.42 - uRise, q.x * sw + q.z * cw) / max(uStem.x * 4.2, 0.3);",
    ],
    [
      "float puff = 0.6 - n.r + (n.b - 0.5) * 0.55;",
      "float puff = 0.6 - n.r + (n.b - 0.5) * 0.55;\n    float knob = n.r;\n    float gate = max(smoothstep(R * 0.5, R * 0.08, dCap), uBall);",
    ],
    [
      "puff += (0.56 - m.r) * 0.36 * (1.0 - 0.85 * uBall);",
      "puff += (0.56 - m.r) * 0.36 * (1.0 - 0.85 * uBall);\n      knob = n.r * 0.5 + m.r * 0.52;",
    ],
    [
      "heat = uHeat * mix(smoothstep(0.76, 0.42, n.r + dTube / uTube.y * 0.2), 1.0, uBall * uBall * 0.75)",
      "gGrain = knob;\n    float ember1 = 0.05 + 1.05 * smoothstep(0.6, 0.38, knob);\n    float ember2 = 0.16 + 1.05 * smoothstep(0.46, 0.74, knob) * smoothstep(-1.15, 0.1, (q.y - H) / R);\n    heat = uHeat * gate * mix(mix(ember1, ember2, uKnob), 1.0, uBall * uBall * 0.75)",
    ],
    [
      "vec4 n = textureLod(tNoise, rolled * (0.62 / R) + 0.13, 0.0);",
      "vec4 n = textureLod(tNoise, rolled * (0.62 / R) + 0.13 + uShift, 0.0);",
    ],
    [
      "float puff = 0.58 - n.r + (n.b - 0.5) * 0.7;\n    if (fine) puff += (0.56 - textureLod(tNoise, u * 3.1 + 0.4, 0.0).r) * 0.4;",
      "float puff = 0.58 - n.r + (n.b - 0.5) * 0.6;\n    if (fine) {\n      float curl = textureLod(tNoise, u * 3.1 + 0.4, 0.0).r;\n      puff += (0.56 - curl) * 0.55;\n      if (dStem < dCap) gGrain = n.r * 0.45 + curl * 0.6;\n    }",
    ],
    [
      "float body = smoothstep(top, top * 0.35, p.y) * smoothstep(1.03, mix(0.94, 0.72, smoke), ring);",
      "float flank = 1.0 - smoothstep(0.22, 1.0, ring + (n.b - 0.5) * 0.5);\n  float tuft = textureLod(tNoise, vec3(p.x + 0.3, 0.4, p.z + 0.1) * 0.95, 0.0).r;\n  top *= mix(1.0, (0.22 + 2.1 * flank) * (0.25 + 1.6 * smoothstep(0.3, 0.75, tuft)), uSoft);\n  float body = smoothstep(top, top * mix(0.35, 0.05, uSoft), p.y) * smoothstep(1.03, mix(mix(0.94, 0.72, smoke), 0.35, uSoft), ring) * mix(1.0, 0.06 + 0.94 * flank, uSoft);",
    ],
    ["float inside = 0.0;", "float inside = 0.0;\n    float grain = 0.6;"],
    [
      "float low = skirt(p);",
      "float low = skirt(p);\n      grain = gGrain;\n      if (low > 0.02) grain = mix(grain, textureLod(tNoise, vec3(p.x, p.y * 1.3 - uRise * 0.7, p.z) * 2.6, 0.0).r, clamp(low / (dens + low + 1e-3), 0.0, 1.0));",
    ],
    ["* limb * mix(4.2,", "* limb * mix(4.2 + 5.2 * uFire,"],
    [
      "(dot(toBurst, toBurst) + 0.06 + R * R * 2.6 * (1.0 - uBall));",
      "(dot(toBurst, toBurst) + 0.06 + R * R * 2.6 * (1.0 - uBall));\n      if (inM) glow *= mix(1.0, mix(0.1, 0.16 + 1.5 * smoothstep(0.42, 0.74, grain), dust), uFire * (1.0 - uBall));\n      if (inM) glow *= mix(1.0, 0.07 + 0.93 * exp(-dot(p.xz, p.xz) * 5.0), uSoft * dust);",
    ],
    [
      "if (p.y < uSkirt.y * 2.4) stride",
      "if (p.y < uSkirt.y * 2.4 && dot(p.xz, p.xz) < uSkirt.x * uSkirt.x * 1.75) stride",
    ],
    [
      "float m0 = 1e5;",
      `if (uViolet > 0.0 && uCap.y > 0.0) {
    vec3 oc = uCap.xyz - ro;
    float along = dot(oc, rd);
    float miss = length(oc - rd * along) / uCap.w;
    float open = step(0.0, along) * smoothstep(-uCap.w, uCap.w * 0.5, tScene - along);
    halo += vec3(0.42, 0.2, 0.86) * uViolet * open * (0.5 * exp(-max(miss - 0.9, 0.0) * 1.5) + 0.2 * exp(-max(miss - 0.9, 0.0) * 0.6));
  }
  float m0 = 1e5;`,
    ],
    [
      "vec3 around = mix(",
      "sun *= smoothstep(uDawn - 3.4, uDawn + 2.2, p.y);\n      vec3 around = mix(",
    ],
  ]);
  return uniforms;
}

export type CloudUniforms = ReturnType<typeof groundCloud>;

export const SOUND_KM = 0.34;

export function heard(distance: number) {
  return shockTime(distance);
}

const tint = new Color();

export function groundBurst(
  stage: CineStage,
  extra: CloudUniforms,
  age: number,
  base = 0
) {
  const { env, volume } = stage;
  if (age <= 0) {
    env.uCap.value.set(0, -10, 0, 0.001);
    env.uStem.value.set(0.1, 0.1, 0, 0);
    env.uBurstLight.value.setRGB(0, 0, 0);
    env.uShock.value = 0;
    env.uHole.value = 0;
    volume.skirt.set(0, 0.1, 0, 0);
    volume.heat = 0;
    extra.uViolet.value = 0;
    return;
  }
  const late = Math.log(1 + Math.exp((age - 2.6) * 1.6)) / 1.6;
  const up = 11.3 * (1 - Math.exp(-late / 190));
  const y = CENTRE + 0.16 * ramp(0.6, 5, age) + up;
  const spread = 0.3 + 0.2 * up ** 0.92;
  const R = shellRadius(age) + (spread - 0.3) * ramp(2, 6, age);
  const drift = ramp(60, 700, age);
  env.uCap.value.set(3.4 * drift, y, -3.1 * drift, R);
  env.uShock.value = shockRadius(age);
  env.uHole.value = ramp(4, 14, age) * 0.85;
  const thick = 0.085 + 0.052 * up + 0.02 * ramp(3, 12, age);
  env.uStem.value.set(
    thick,
    Math.max(thick, R * 0.44),
    Math.min(y, 0.02 + y * ramp(1.6, 5, age)),
    ramp(1.4, 4, age)
  );
  volume.tube.set(R * 0.6, R * 0.47);
  volume.ball = 1 - ramp(1.9, 6.2, age);
  volume.roll =
    -1.2 * (Math.log1p(age / 3) - Math.log1p(base / 3)) + (base ? 1.2 : 0);
  volume.rise = 0.7 * Math.log1p(age / 4) * (1 + up * 0.18);
  volume.heat =
    1.14 * Math.exp(-age / 5) + 0.6 * Math.exp(-age / 24) * ramp(1, 5, age);
  extra.uTwist.value = -0.2 * ramp(4, 20, age) * Math.exp(-up * 0.5);
  extra.uLobe.value = ramp(4, 9, age) * (1 - ramp(60, 200, age));
  extra.uFire.value = ramp(1.5, 4, age) * (1 - ramp(30, 90, age));
  extra.uKnob.value = 1 - ramp(7, 15, age);
  extra.uShift.value = 0.31;
  extra.uSoft.value = age < 6.5 ? 1 : 0;
  extra.uViolet.value =
    0.16 * ramp(2.4, 6, age) * Math.exp(-Math.max(0, age - 6) / 11);
  const reach = Math.min(
    shockRadius(age) * 0.94,
    0.62 + 0.014 * Math.min(age, 60) + 0.35 * ramp(3, 30, age)
  );
  volume.skirt.set(
    reach,
    0.055 + 0.075 * ramp(1, 9, age) + 0.4 * ramp(40, 260, age),
    12 *
      ramp(0.1, 0.8, age) *
      (1 - 0.4 * ramp(6, 18, age)) *
      (1 - 0.5 * ramp(60, 300, age)),
    ramp(1.4, 10, age)
  );
  const glow =
    118 *
    ramp(0, 0.05, age) *
    (Math.exp(-age / 0.55) +
      0.2 * Math.exp(-age / 2.4) +
      0.03 * Math.exp(-age / 12));
  const cool = ramp(0.4, 6, age);
  const pale = ramp(24, 110, age);
  volume.capTint.setRGB(
    0.4 + 0.5 * pale,
    0.3 + 0.56 * pale,
    0.27 + 0.55 * pale
  );
  volume.dustTint.copy(tint.setRGB(0.5, 0.39, 0.29));
  env.uBurstPos.value.set(0, y, 0);
  env.uBurstLight.value.setRGB(
    glow,
    glow * (0.93 - 0.5 * cool),
    glow * (0.84 - 0.7 * cool)
  );
}
