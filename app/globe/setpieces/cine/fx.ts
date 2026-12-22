import {
  AddEquation,
  BufferAttribute,
  CustomBlending,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
} from "three";
import { ENV_GLSL } from "./env";
import { noise } from "./shots";
import type { CineStage } from "./stage";

const M = 0.001;
const G = 0.00981;
const SMOKE = 0;
const SPRAY = 1;
const GLOW = 2;
const SPECK = 3;
const TRACER = 4;

type Spot = readonly [x: number, y: number, z: number];
export type Window = readonly [from: number, to: number];

interface Puff {
  kind: number;
  birth: number;
  life: number;
  from: number;
  to: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  fall: number;
  drift: number;
  rise: number;
  size: number;
  grow: number;
  heat: number;
  cool: number;
  tone: number;
  alpha: number;
  seed: number;
}

const vertex = /* glsl */ `
in vec2 corner;
in vec4 aPlace;
in vec4 aLook;
in vec4 aHeat;
out vec2 vQuad;
out vec4 vLook;
out vec4 vHeat;
out vec3 vMid;
out vec3 vWorld;
out float vSize;
uniform vec2 uView;
void main() {
  vQuad = corner;
  vLook = aLook;
  vHeat = aHeat;
  vMid = aPlace.xyz;
  vSize = aPlace.w;
  vec4 view = viewMatrix * vec4(aPlace.xyz, 1.0);
  if (aLook.x > 3.5) {
    vec3 along = mat3(viewMatrix) * vec3(sin(aHeat.z) * cos(aHeat.w), sin(aHeat.w), cos(aHeat.z) * cos(aHeat.w));
    vec3 side = normalize(cross(along, view.xyz) + 1e-9);
    float pixel = 2.0 * max(-view.z, 0.0) / (projectionMatrix[1][1] * uView.y);
    view.xyz += along * corner.x * aPlace.w * 60.0 + side * corner.y * max(aPlace.w, pixel * 1.1);
  } else view.xy += corner * aPlace.w;
  vWorld = (inverse(viewMatrix) * view).xyz;
  gl_Position = projectionMatrix * view;
}
`;

const fragment = /* glsl */ `
in vec2 vQuad;
in vec4 vLook;
in vec4 vHeat;
in vec3 vMid;
in vec3 vWorld;
in float vSize;
out vec4 outColor;
${ENV_GLSL}
uniform sampler2D tDepth;
uniform vec2 uView;
uniform vec2 uClip;
float linear(float z) {
  return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
}
vec3 ember(float t) {
  vec3 c = mix(vec3(0.3, 0.025, 0.004), vec3(1.0, 0.25, 0.035), smoothstep(0.0, 0.45, t));
  c = mix(c, vec3(1.0, 0.62, 0.2), smoothstep(0.4, 0.78, t));
  return mix(c, vec3(1.0, 0.92, 0.72), smoothstep(0.78, 1.0, t));
}
void main() {
  if (vLook.x > 3.5) {
    float own = linear(gl_FragCoord.z);
    float seen = linear(texture(tDepth, gl_FragCoord.xy / uView).r);
    float a = smoothstep(-1.0, 0.75, vQuad.x) * smoothstep(1.0, 0.9, vQuad.x) * smoothstep(1.0, 0.25, abs(vQuad.y)) * vLook.w * step(0.0, seen - own);
    outColor = vec4(mix(ember(vHeat.x), vec3(1.0, 0.9, 0.7), 0.25) * 9.0 * a, a * 0.85);
    return;
  }
  float r2 = dot(vQuad, vQuad);
  if (r2 > 1.0) discard;
  float kind = vLook.x;
  float age = vLook.y;
  float seed = vLook.z;
  float alpha = vLook.w;
  float own = linear(gl_FragCoord.z);
  float scene = linear(texture(tDepth, gl_FragCoord.xy / uView).r);
  if (scene < own - vSize * 0.9) discard;
  float soft = smoothstep(-vSize * 0.25, vSize * 0.55, scene - own + vSize * 0.3 * (1.0 - r2));
  if (kind > 2.5) {
    float a = smoothstep(1.0, 0.3, r2) * alpha * step(0.0, scene - own);
    vec3 c = mix(vec3(0.028, 0.026, 0.024), ember(vHeat.x) * 7.0, step(0.04, vHeat.x));
    outColor = vec4(cineAerial(c, vWorld, cameraPosition) * a, a);
    return;
  }
  if (kind > 1.5) {
    float g = exp(-r2 * 5.5) - 0.004;
    outColor = vec4(ember(vHeat.x) * vHeat.x * max(g, 0.0) * alpha * 9.0 * soft, 0.0);
    return;
  }
  float turn = seed * 6.2832 + age * (fract(seed * 7.3) - 0.5) * 1.1;
  float cs = cos(turn);
  float sn = sin(turn);
  vec2 q = vec2(vQuad.x * cs - vQuad.y * sn, vQuad.x * sn + vQuad.y * cs);
  bool spray = kind > 0.5;
  vec3 u = vec3(q * (spray ? 0.42 : 0.3), age * 0.22) + seed * vec3(3.1, 5.7, 7.9);
  vec4 n = textureLod(tNoise, u, 0.0);
  vec4 m = textureLod(tNoise, u * 2.6 + n.a * 0.16, 0.0);
  float r = sqrt(r2);
  float puff = n.r * 0.7 + m.r * 0.46 - 0.64;
  float d = (1.0 - r) * 1.7 + puff * (spray ? 2.5 : 1.9) - 0.34 - age * age * (spray ? 0.95 : 0.6);
  float dens = smoothstep(0.0, spray ? 0.8 : 0.62, d);
  alpha *= dens * soft * smoothstep(1.0, 0.86, r);
  if (alpha < 0.004) discard;
  vec3 local = normalize(vec3(vQuad * 1.05 + (vec2(n.a, m.b) - 0.5) * 1.5, sqrt(max(1.0 - r2, 0.0)) + 0.25));
  vec3 normal = normalize(transpose(mat3(viewMatrix)) * local);
  float wrap = clamp((dot(normal, uSunDir) + 0.55) / 1.55, 0.0, 1.0);
  float crease = mix(0.5, 1.12, clamp(m.r * 1.25 - 0.18, 0.0, 1.0));
  float mask = cineSunMask(vMid);
  float tone = vHeat.y;
  vec3 albedo = tone > 1.5 ? mix(vec3(0.075, 0.055, 0.038), vec3(0.6, 0.49, 0.335), clamp(tone - 2.0, 0.0, 1.0)) : mix(vec3(0.018, 0.017, 0.017), vec3(0.88, 0.9, 0.91), tone);
  vec3 ambient = mix(uGround * 0.5 + uHorizon * 0.18, uZenith * 0.62 + uHorizon * 0.42, normal.y * 0.5 + 0.5);
  float back = pow(max(dot(normalize(vMid - cameraPosition), uSunDir), 0.0), 4.0) * (1.0 - dens) * 0.9;
  vec3 color = albedo * (uSunColor * 0.29 * (wrap * wrap * crease + back) * mask + ambient * mix(0.7, 1.0, crease));
  vec3 toBurst = uBurstPos - vMid;
  color += (albedo + 0.03) * uBurstLight * 0.32 * (0.35 + 0.65 * max(dot(normal, normalize(toBurst)), 0.0)) / (dot(toBurst, toBurst) + vSize * vSize);
  if (vHeat.x > 0.01) {
    float glow = clamp(vHeat.x * (0.55 + 1.05 * smoothstep(0.4, 0.85, n.r * 0.55 + m.r * 0.5)) * (0.55 + 0.6 * (1.0 - r)), 0.0, 1.0);
    float lit = smoothstep(0.12, 0.5, glow);
    color = mix(color, ember(glow) * (0.6 + 13.0 * glow * glow), lit);
  }
  color = cineAerial(color, vMid, cameraPosition);
  outColor = vec4(color * alpha, alpha);
}
`;

export class Fx {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly puffs: Puff[] = [];
  private readonly place: Float32Array;
  private readonly look: Float32Array;
  private readonly heat: Float32Array;
  private readonly order: { d: number; i: number }[] = [];
  private readonly scratch: Float32Array;
  private sorted = false;
  private seed = 1;
  readonly wind: [number, number] = [0.003, -0.001];

  constructor(
    private readonly stage: CineStage,
    private readonly capacity = 2600
  ) {
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute(
      "corner",
      new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)
    );
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(12), 3)
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.place = new Float32Array(capacity * 4);
    this.look = new Float32Array(capacity * 4);
    this.heat = new Float32Array(capacity * 4);
    this.scratch = new Float32Array(capacity * 4);
    for (const [name, data] of [
      ["aPlace", this.place],
      ["aLook", this.look],
      ["aHeat", this.heat],
    ] as const)
      geometry.setAttribute(
        name,
        new InstancedBufferAttribute(data, 4).setUsage(35048)
      );
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: { ...stage.env, ...stage.lens },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    stage.after.add(this.mesh);
  }

  private next() {
    this.seed += 1.37;
    return noise(this.seed);
  }

  private spread(range: number) {
    return (this.next() - 0.5) * 2 * range;
  }

  add(puff: Partial<Puff> & { kind: number; birth: number; life: number }) {
    this.sorted = false;
    this.puffs.push({
      from: -1e9,
      to: 1e9,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      drag: 1,
      fall: 0,
      drift: 1,
      rise: 0,
      size: 0.01,
      grow: 0.02,
      heat: 0,
      cool: 1,
      tone: 0.2,
      alpha: 1,
      seed: this.next(),
      ...puff,
    });
  }

  bomb(
    at: number,
    [x, y, z]: Spot,
    s = 1,
    {
      tone = 0.07,
      smoke = 1,
      glare = 1,
      grit = 1,
      window = [-1e9, 1e9] as Window,
    } = {}
  ) {
    const [from, to] = window;
    this.add({
      kind: GLOW,
      birth: at,
      life: 0.32 * Math.sqrt(s),
      x,
      y: y + 0.006 * s,
      z,
      size: 0.09 * s * glare,
      grow: 0.03 * s * glare,
      heat: 1,
      cool: 0.6,
      from,
      to,
    });
    const many = Math.round(12 + 6 * Math.min(4, s));
    for (let i = 0; i < many; i++) {
      const a = this.next() * Math.PI * 2;
      const e = this.next() ** 0.7;
      const v = (0.012 + 0.03 * this.next()) * Math.sqrt(s) * 1.6;
      this.add({
        kind: SMOKE,
        birth: at + this.next() * 0.09,
        life: (1.5 + 1.6 * this.next()) * Math.sqrt(s),
        x: x + this.spread(0.003 * s),
        y: y + 0.003 * s,
        z: z + this.spread(0.003 * s),
        vx: Math.cos(a) * v * (1.1 - e * 0.6),
        vz: Math.sin(a) * v * (1.1 - e * 0.6),
        vy: v * (0.35 + 1.15 * e),
        drag: 2.4,
        rise: 0.004 * s,
        size: 0.0055 * s,
        grow: 0.013 * s * (0.7 + 0.6 * this.next()),
        heat: 1,
        cool: 0.42 * Math.sqrt(s) * (0.6 + 0.8 * this.next()),
        tone,
        alpha: 0.96,
        from,
        to,
      });
    }
    for (let i = 0; i < 9 * smoke; i++)
      this.add({
        kind: SMOKE,
        birth: at + 0.25 + this.next() * 0.9,
        life: (6 + 5 * this.next()) * Math.sqrt(s),
        x: x + this.spread(0.008 * s),
        y: y + (0.008 + 0.016 * this.next()) * s,
        z: z + this.spread(0.008 * s),
        vy: 0.011 * Math.sqrt(s),
        drag: 0.7,
        rise: 0.0045 * s,
        size: 0.01 * s,
        grow: 0.028 * s,
        tone: tone + 0.05,
        alpha: 0.72,
        from,
        to,
      });
    this.debris(at, [x, y, z], s, 16, window, grit);
  }

  debris(
    at: number,
    [x, y, z]: Spot,
    s: number,
    count: number,
    window: Window = [-1e9, 1e9],
    grit = 1
  ) {
    for (let i = 0; i < count; i++) {
      const a = this.next() * Math.PI * 2;
      const v = (0.018 + 0.036 * this.next()) * Math.sqrt(s) * 1.25;
      const up = 0.35 + this.next();
      const hot = this.next() > 0.55;
      this.add({
        kind: SPECK,
        birth: at,
        life: 3.2 + 2 * this.next(),
        x,
        y: y + 0.004 * s,
        z,
        vx: Math.cos(a) * v,
        vz: Math.sin(a) * v,
        vy: v * up,
        drag: 0.35,
        fall: 1,
        drift: 0,
        size: (0.00022 + 0.0007 * this.next() ** 2) * Math.sqrt(s) * grit,
        grow: 0,
        heat: hot ? 0.9 : 0,
        cool: 1.4,
        from: window[0],
        to: window[1],
      });
    }
  }

  splash(
    at: number,
    [x, y, z]: Spot,
    s = 1,
    window: Window = [-1e9, 1e9],
    tone = 0.92
  ) {
    const count = Math.round(20 + 16 * Math.min(2.5, s));
    for (let i = 0; i < count; i++) {
      const core = i < count * 0.6;
      const a = this.next() * Math.PI * 2;
      const u = this.next();
      const up = (core ? 0.018 + 0.026 * u : 0.009 + 0.012 * u) * Math.sqrt(s);
      const out = (core ? 0.0022 : 0.0085) * Math.sqrt(s) * this.next();
      this.add({
        kind: SPRAY,
        birth: at + (core ? 0.12 * this.next() : 0.05 * this.next()),
        life: ((2 * up) / G) * 0.82 + 0.7,
        x: x + this.spread(0.0025 * s),
        y,
        z: z + this.spread(0.0025 * s),
        vx: Math.cos(a) * out,
        vz: Math.sin(a) * out,
        vy: up,
        drag: 0.12,
        fall: 1,
        drift: 0.35,
        size: 0.0026 * s,
        grow: (core ? 0.0075 : 0.009) * s * (0.7 + 0.6 * this.next()),
        tone,
        alpha: 0.95,
        from: window[0],
        to: window[1],
      });
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + this.next();
      this.add({
        kind: SPRAY,
        birth: at + 0.35 + 0.5 * this.next(),
        life: 4 + 2 * this.next(),
        x: x + Math.cos(a) * 0.006 * s,
        y: y + 0.004 * s,
        z: z + Math.sin(a) * 0.006 * s,
        vx: Math.cos(a) * 0.004 * s,
        vz: Math.sin(a) * 0.004 * s,
        vy: 0.002,
        drag: 0.9,
        size: 0.007 * s,
        grow: 0.013 * s,
        tone: 0.9,
        alpha: 0.42,
        from: window[0],
        to: window[1],
      });
    }
  }

  blaze(
    [x, y, z]: Spot,
    from: number,
    to: number,
    s = 1,
    {
      tone = 0.04,
      lead = 26,
      every = 0.34,
      life = 24,
      flames = 1,
      rise = 1,
      spread = 0.006,
      move = [0, 0] as readonly [number, number],
    } = {}
  ) {
    const window = { from, to };
    for (let t = from - lead; t < to; t += every * (0.75 + 0.5 * this.next()))
      this.add({
        kind: SMOKE,
        birth: t,
        life: life * (0.8 + 0.4 * this.next()),
        x: x + this.spread(spread * s) + move[0] * (t - from),
        y: y + 0.004 * s,
        z: z + this.spread(spread * s) + move[1] * (t - from),
        vx: this.spread(0.0016) + move[0] * 0.5,
        vz: this.spread(0.0016) + move[1] * 0.5,
        vy: 0.012 * rise * (0.8 + 0.4 * this.next()),
        drag: 0.09,
        rise: 0.0035 * rise,
        size: 0.0075 * s,
        grow: 0.05 * s,
        heat: 0.62 * flames,
        cool: 0.75,
        tone: tone * (0.7 + 0.7 * this.next()),
        alpha: 0.93,
        ...window,
      });
    if (flames <= 0) return;
    for (let t = from - 2; t < to; t += 0.1 / flames)
      this.add({
        kind: SMOKE,
        birth: t,
        life: 0.75 + 0.75 * this.next(),
        x: x + this.spread(spread * 1.25 * s) + move[0] * (t - from),
        y: y + 0.001 * s,
        z: z + this.spread(spread * 1.25 * s) + move[1] * (t - from),
        vx: this.spread(0.0015) + move[0],
        vz: this.spread(0.0015) + move[1],
        vy: (0.006 + 0.009 * this.next()) * Math.sqrt(s),
        drag: 0.5,
        size: 0.0045 * s,
        grow: 0.0035 * s,
        heat: 1,
        cool: 0.75,
        tone: 0.03,
        alpha: 0.9,
        ...window,
      });
  }

  trail(
    path: (t: number, out: [number, number, number]) => void,
    from: number,
    to: number,
    s = 1,
    {
      tone = 0.06,
      every = 0.05,
      life = 3.5,
      heat = 0,
      alpha = 0.7,
      window = [-1e9, 1e9] as Window,
    } = {}
  ) {
    const at: [number, number, number] = [0, 0, 0];
    for (let t = from; t < to; t += every) {
      path(t, at);
      this.add({
        kind: SMOKE,
        birth: t,
        life: life * (0.7 + 0.6 * this.next()),
        x: at[0],
        y: at[1],
        z: at[2],
        vx: this.spread(0.0012),
        vy: this.spread(0.0012),
        vz: this.spread(0.0012),
        drag: 0.8,
        size: 0.0016 * s,
        grow: 0.0065 * s,
        heat,
        cool: 0.4,
        tone,
        alpha,
        from: window[0],
        to: window[1],
      });
    }
  }

  tracer(
    at: number,
    [x, y, z]: Spot,
    [tx, ty, tz]: Spot,
    speed: number,
    window: Window = [-1e9, 1e9],
    { life = 1, size = 0.00011, heat = 0.9 } = {}
  ) {
    const l = Math.hypot(tx - x, ty - y, tz - z) || 1;
    this.add({
      kind: TRACER,
      birth: at,
      life,
      x,
      y,
      z,
      vx: ((tx - x) / l) * speed,
      vy: ((ty - y) / l) * speed,
      vz: ((tz - z) / l) * speed,
      drag: 0.12,
      fall: 1,
      drift: 0,
      size,
      grow: 0,
      heat,
      cool: 9,
      from: window[0],
      to: window[1],
    });
  }

  flak(at: number, [x, y, z]: Spot, s = 1, window: Window = [-1e9, 1e9]) {
    const [from, to] = window;
    this.add({
      kind: GLOW,
      birth: at,
      life: 0.14,
      x,
      y,
      z,
      size: 0.009 * s,
      grow: 0,
      heat: 1,
      cool: 0.3,
      from,
      to,
    });
    for (let i = 0; i < 5; i++) {
      const a = this.next() * Math.PI * 2;
      this.add({
        kind: SMOKE,
        birth: at,
        life: 7 + 5 * this.next(),
        x,
        y,
        z,
        vx: Math.cos(a) * 0.014 * s,
        vz: Math.sin(a) * 0.014 * s,
        vy: this.spread(0.012) * s,
        drag: 3.4,
        size: 0.0025 * s,
        grow: 0.0078 * s,
        heat: 0.9,
        cool: 0.12,
        tone: 0.045,
        alpha: 0.85,
        from,
        to,
      });
    }
  }

  flash(at: number, [x, y, z]: Spot, s = 1, life = 0.12) {
    this.add({
      kind: GLOW,
      birth: at,
      life,
      x,
      y,
      z,
      size: 0.012 * s,
      grow: 0.006 * s,
      heat: 1,
      cool: 0.4,
      alpha: 0.8,
    });
  }

  update(t: number) {
    if (!this.sorted) {
      this.puffs.sort((a, b) => a.birth - b.birth);
      this.sorted = true;
    }
    const eye = this.stage.camera.position;
    const e = this.stage.camera.matrixWorld.elements;
    const fx = -e[8]!;
    const fy = -e[9]!;
    const fz = -e[10]!;
    const order = this.order;
    const scratch = this.scratch;
    let count = 0;
    for (const [i, puff] of this.puffs.entries()) {
      if (puff.birth > t) break;
      const age = t - puff.birth;
      if (age >= puff.life || t < puff.from || t >= puff.to) continue;
      if (count >= this.capacity) break;
      const k = puff.drag;
      const reach = (1 - Math.exp(-k * age)) / k;
      const drift = puff.drift * (age - reach);
      const x = puff.x + puff.vx * reach + this.wind[0] * drift;
      const z = puff.z + puff.vz * reach + this.wind[1] * drift;
      const y =
        puff.y +
        puff.vy * reach +
        puff.rise * (age - reach) -
        0.5 * G * puff.fall * age * age;
      const size =
        puff.size +
        puff.grow *
          (puff.kind === SMOKE
            ? (1 - Math.exp((-3.2 * age) / puff.life)) * 1.04
            : age / puff.life);
      const d = (x - eye.x) * fx + (y - eye.y) * fy + (z - eye.z) * fz;
      if (d < -size) continue;
      const slot = (order[count] ??= { d: 0, i: 0 });
      slot.d = d;
      slot.i = i;
      scratch[count * 4] = x;
      scratch[count * 4 + 1] = y;
      scratch[count * 4 + 2] = z;
      scratch[count * 4 + 3] = size;
      (slot as { s?: number }).s = count;
      count++;
    }
    order.length = count;
    order.sort((a, b) => b.d - a.d);
    for (let j = 0; j < count; j++) {
      const slot = order[j]! as { d: number; i: number; s: number };
      const puff = this.puffs[slot.i]!;
      const age = t - puff.birth;
      const u = age / puff.life;
      const o = j * 4;
      const s = slot.s * 4;
      this.place[o] = scratch[s]!;
      this.place[o + 1] = scratch[s + 1]!;
      this.place[o + 2] = scratch[s + 2]!;
      const size = scratch[s + 3]!;
      this.place[o + 3] = size;
      const near = Math.max(0, Math.min(1, (slot.d - size * 0.35) / size));
      this.look[o] = puff.kind;
      this.look[o + 1] = u;
      this.look[o + 2] = puff.seed;
      this.look[o + 3] =
        puff.alpha *
        (puff.kind === GLOW
          ? (1 - u) ** 2
          : puff.kind >= SPECK
            ? Math.min(1, (1 - u) * 6)
            : Math.min(1, u * 14) * Math.min(1, (1 - u) * 2.2) * near);
      this.heat[o] =
        puff.heat > 0 ? puff.heat * Math.exp((-age / puff.cool) * 1.5) : 0;
      this.heat[o + 1] = puff.tone;
      if (puff.kind === TRACER) {
        const slow = Math.exp(-puff.drag * age);
        const vy = puff.vy * slow - G * puff.fall * age;
        this.heat[o + 2] = Math.atan2(puff.vx, puff.vz);
        this.heat[o + 3] = Math.atan2(vy, Math.hypot(puff.vx, puff.vz) * slow);
      }
    }
    const geometry = this.mesh.geometry;
    geometry.instanceCount = count;
    this.mesh.visible = count > 0;
    for (const name of ["aPlace", "aLook", "aHeat"]) {
      const attribute = geometry.getAttribute(name) as InstancedBufferAttribute;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * 4);
      attribute.needsUpdate = count > 0;
    }
  }
}

export const METRE = M;
