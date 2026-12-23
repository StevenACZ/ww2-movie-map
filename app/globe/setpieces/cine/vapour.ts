import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  GLSL3,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector3,
} from "three";
import { ENV_GLSL } from "./env";
import { fly, heading, type Leg } from "./planes";
import { noise } from "./shots";
import type { CineStage } from "./stage";

export interface Plait {
  shot: number;
  keys: readonly Leg[];
  from: number;
  to: number;
  step?: number;
  wide?: number;
  spread?: number;
  dense?: number;
  fade?: number;
  tone?: number;
  offset?: readonly [x: number, y: number, z: number];
}

const vertex = /* glsl */ `
in vec3 aAhead;
in vec4 aBorn;
in vec4 aLook;
uniform float uClock;
uniform float uShot;
uniform vec3 uBreeze;
out vec3 vWorld;
out vec4 vTrail;
out vec2 vTone;
void main() {
  float age = uClock - aBorn.x;
  float live = step(abs(aBorn.w - uShot), 0.1) * step(0.0, age);
  float grown = 1.0 - exp(-max(age, 0.0) * 0.32);
  vec3 mid = position + uBreeze * max(age, 0.0);
  vec3 view = normalize(cameraPosition - mid);
  vec3 side = cross(aAhead, view);
  side /= max(length(side), 0.04);
  float wide = mix(aLook.x, aLook.y, grown);
  mid.y += (sin(aBorn.z * 0.17) * 0.5 + sin(aBorn.z * 0.061 + 2.0)) * wide * 0.4 * grown;
  vWorld = mid + side * aBorn.y * wide;
  vTrail = vec4(aBorn.y, aBorn.z, max(age, 0.0), aLook.z * live * exp(-max(age, 0.0) * aLook.w));
  vTone = vec2(wide, uv.x);
  gl_Position = live > 0.5 ? projectionMatrix * viewMatrix * vec4(vWorld, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const fragment = /* glsl */ `
in vec3 vWorld;
in vec4 vTrail;
in vec2 vTone;
out vec4 outColor;
uniform sampler2D tDepth;
uniform vec2 uView;
uniform vec2 uClip;
${ENV_GLSL}
float linear(float z) {
  return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
}
void main() {
  float own = linear(gl_FragCoord.z);
  float scene = linear(texture(tDepth, gl_FragCoord.xy / uView).r);
  if (scene < own) discard;
  vec3 u = vec3(vTrail.y * 0.31, vTrail.x * 0.18 + vTrail.z * 0.012, vTone.y);
  vec4 n = textureLod(tNoise, u, 0.0);
  vec4 m = textureLod(tNoise, u * vec3(3.7, 2.3, 1.0) + 0.3, 0.0);
  float ragged = smoothstep(0.4, 7.0, vTrail.z);
  float body = 1.0 - vTrail.x * vTrail.x;
  float dens = smoothstep(0.0, 0.8, body * 1.1 + ((n.r * 0.7 + m.r * 0.5) - 0.66) * (0.5 + 1.5 * ragged) - 0.08);
  float torn = textureLod(tNoise, vec3(vTrail.y * 0.043, vTrail.x * 0.09 + vTone.y, 0.4), 0.0).r;
  dens *= mix(1.0, smoothstep(0.26, 0.62, torn), 0.75 * smoothstep(6.0, 26.0, vTrail.z));
  float a = clamp(dens * vTrail.w * smoothstep(0.0, 0.16, vTrail.z), 0.0, 1.0);
  if (a < 0.003) discard;
  float mu = max(dot(normalize(vWorld - cameraPosition), uSunDir), 0.0);
  vec3 white = uSunColor * (0.2 + 0.1 * m.r + 0.16 * pow(mu, 5.0)) + uZenith * 0.5 + uHorizon * 0.5;
  vec3 c = mix(vec3(0.045), white * (0.86 + 0.26 * n.b), vTone.y > 1.5 ? 0.0 : 1.0);
  c = cineAerial(c, vWorld, cameraPosition);
  outColor = vec4(c * a, a);
}
`;

const p = new Vector3();

export class Vapour {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  readonly clock = { value: 0 };
  readonly shot = { value: 0 };
  readonly breeze = { value: new Vector3(0.0012, 0, -0.0006) };

  constructor(stage: CineStage, list: readonly Plait[]) {
    const position: number[] = [];
    const ahead: number[] = [];
    const born: number[] = [];
    const look: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    const h = heading();
    list.forEach((plait, id) => {
      const {
        shot,
        keys,
        from,
        to,
        step = 0.08,
        wide = 0.0012,
        spread = 0.012,
        dense = 0.8,
        fade = 0.02,
        tone = 0,
        offset = [0, 0, 0],
      } = plait;
      let run = 0;
      let base = -1;
      const last = new Vector3();
      for (let t = from; t <= to + 1e-6; t += step) {
        fly(keys, t, h);
        const c = Math.cos(h.yaw);
        const s = Math.sin(h.yaw);
        const cr = Math.cos(h.roll);
        const sr = Math.sin(h.roll);
        const ox = offset[0] * cr;
        const oy = offset[1] + offset[0] * sr;
        p.set(
          h.x + ox * c + offset[2] * s,
          h.y + oy,
          h.z - ox * s + offset[2] * c
        );
        if (base >= 0) run += p.distanceTo(last) * 60;
        last.copy(p);
        const cp = Math.cos(h.pitch);
        for (const side of [-1, 1]) {
          position.push(p.x, p.y, p.z);
          ahead.push(s * cp, Math.sin(h.pitch), c * cp);
          born.push(t, side, run + noise(id) * 40, shot);
          look.push(wide, spread, dense, fade);
          uv.push(tone ? 2 : noise(id * 3.3), 0);
        }
        const at = position.length / 3 - 2;
        if (base >= 0) index.push(base, base + 1, at, base + 1, at + 1, at);
        base = at;
      }
    });
    const geometry = new BufferGeometry();
    for (const [name, data, size] of [
      ["position", position, 3],
      ["aAhead", ahead, 3],
      ["aBorn", born, 4],
      ["aLook", look, 4],
      ["uv", uv, 2],
    ] as const)
      geometry.setAttribute(
        name,
        new BufferAttribute(new Float32Array(data), size)
      );
    geometry.setIndex(index);
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          ...stage.env,
          ...stage.lens,
          uClock: this.clock,
          uShot: this.shot,
          uBreeze: this.breeze,
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    stage.after.add(this.mesh);
  }

  update(t: number, shot: number) {
    this.clock.value = t;
    this.shot.value = shot;
  }
}
