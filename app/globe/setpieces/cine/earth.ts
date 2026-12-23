import {
  type BufferAttribute,
  type CanvasTexture,
  Color,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Vector2,
  Vector3,
} from "three";
import { lit } from "./env";
import { LAMP_GLSL, LAMP_HEAD, LAMPS, type Yard } from "./snow";
import type { CineStage } from "./stage";

export interface Soil {
  yard: Yard;
  texture: CanvasTexture;
  pave?: number;
  grass?: number;
  wet?: number;
  deep?: number;
  dust?: number;
  low?: number;
  high?: number;
}

const HEAD = /* glsl */ `
uniform sampler2D tYard;
uniform vec3 uYard;
uniform vec2 uFocus;
uniform float uDeep;
uniform float uPave;
uniform float uGrass;
uniform float uWet;
uniform float uDust;
uniform vec3 uLow;
uniform vec3 uHigh;
vec4 yardAt(vec2 p) {
  vec2 uv = (p - uYard.xy) / (2.0 * uYard.z) + 0.5;
  vec2 edge = smoothstep(vec2(0.0), vec2(0.03), uv) * smoothstep(vec2(1.0), vec2(0.97), uv);
  return texture2D(tYard, uv) * edge.x * edge.y;
}`;

export class Earth {
  readonly mesh: Mesh;
  readonly uniforms;

  constructor(stage: CineStage, first: Soil) {
    const geometry = new PlaneGeometry(2, 2, 260, 260).rotateX(-Math.PI / 2);
    const at = geometry.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i);
      const z = at.getZ(i);
      const far = Math.max(Math.abs(x), Math.abs(z), 1e-6);
      const reach = (0.02 * far + 0.12 * far ** 3 + 30 * far ** 9) / far;
      at.setXYZ(i, x * reach, 0, z * reach);
    }
    this.uniforms = {
      tYard: { value: first.texture },
      uYard: { value: new Vector3(0, 0, 1) },
      uFocus: { value: new Vector2() },
      uDeep: { value: 0 },
      uPave: { value: 0 },
      uGrass: { value: 0 },
      uWet: { value: 0 },
      uDust: { value: 0.5 },
      uLow: { value: new Color() },
      uHigh: { value: new Color() },
      ...LAMPS,
    };
    const material = lit(
      stage.env,
      new MeshLambertMaterial({ color: 0xffffff }),
      {
        key: "earth",
        uniforms: this.uniforms,
        vertexHead: HEAD,
        vertex: /* glsl */ `
transformed.xz += uFocus;
transformed.y -= uDeep * yardAt(transformed.xz).g;`,
        fragmentHead: `${HEAD}\nvec4 gYard;\nfloat gNear;\nfloat gSeam;\n${LAMP_HEAD}`,
        color: /* glsl */ `
{
  vec2 p = vCine.xz;
  gYard = yardAt(p);
  gNear = length(fwidth(p));
  vec4 n0 = textureLod(tNoise, vec3(p * 1.7, 0.2), 0.0);
  vec4 n1 = textureLod(tNoise, vec3(p * 13.0, 0.6), 0.0);
  vec4 n2 = textureLod(tNoise, vec3(p * 97.0, 0.4), 0.0);
  vec4 n3 = textureLod(tNoise, vec3(p * 610.0, 0.9), 0.0);
  float k2 = smoothstep(0.004, 0.0008, gNear);
  float k3 = smoothstep(0.0006, 0.0001, gNear);
  float mix0 = clamp(n1.b * 0.55 + n0.b * 0.25 + 0.3 * n2.b * k2 + (n3.r - 0.6) * 0.5 * k3, 0.0, 1.0);
  vec3 soil = mix(uLow, uHigh, mix0);
  vec2 sett = p * 1000.0 / vec2(0.2, 0.2);
  sett.x += 0.5 * floor(mod(sett.y, 2.0));
  vec2 seam = abs(fract(sett) - 0.5);
  float lot = fract(sin(dot(floor(sett), vec2(12.9898, 78.233))) * 43758.5453);
  float show = smoothstep(0.00012, 0.00002, gNear);
  gSeam = max(smoothstep(0.36, 0.48, seam.x), smoothstep(0.34, 0.47, seam.y)) * show;
  vec3 stone = vec3(0.19, 0.185, 0.18) * mix(1.0, (0.72 + 0.5 * lot) * (1.0 - 0.6 * gSeam), show);
  float bury = clamp(gYard.r * 1.2 + smoothstep(0.75 - 0.5 * uDust, 0.95 - 0.35 * uDust, n1.r * 0.6 + n2.r * 0.4) * uDust, 0.0, 1.0);
  vec3 land = mix(soil, mix(stone, soil * 1.08, bury), uPave);
  gSeam *= uPave * (1.0 - bury);
  if (uGrass > 0.0) {
    float mow = 0.5 + 0.5 * sin(p.x * 1000.0 * 0.35);
    vec3 lawn = mix(vec3(0.075, 0.13, 0.035), vec3(0.17, 0.25, 0.075), clamp(n1.b * 0.4 + n2.b * 0.45 * k2 + n3.r * 0.3 * k3 + 0.08 * mow, 0.0, 1.0));
    land = mix(land, lawn, uGrass * (1.0 - gYard.r));
    land = mix(land, vec3(0.43, 0.41, 0.37) * (0.9 + 0.2 * n2.b), uGrass * gYard.r);
  }
  land *= 1.0 - 0.72 * gYard.b * (0.65 + 0.6 * n1.b);
  land *= 1.0 - 0.45 * gYard.g * (1.0 - uGrass);
  diffuseColor.rgb = land;
}`,
        emissive: /* glsl */ `
{
  vec2 p = vCine.xz;
  float k1 = smoothstep(0.012, 0.002, gNear);
  float k2 = smoothstep(0.0016, 0.0003, gNear);
  float k3 = smoothstep(0.0003, 0.00005, gNear);
  vec4 b = textureLod(tNoise, vec3(p * 55.0, 0.7), 0.0);
  vec4 c = textureLod(tNoise, vec3(p * 330.0, 0.1), 0.0);
  float rough = 1.0 - 0.7 * uPave * (1.0 - gYard.r);
  vec2 tilt = (b.ba - 0.5) * 0.5 * k2 * rough + (c.ba - 0.5) * 0.55 * k3 * rough;
  float e = max(gNear, 0.0008);
  float px = yardAt(p + vec2(e, 0.0)).g;
  float pz = yardAt(p + vec2(0.0, e)).g;
  tilt += clamp(vec2(px - gYard.g, pz - gYard.g) * uDeep / e, -0.9, 0.9);
  vec3 up = normalize(vec3(tilt.x, 1.0, tilt.y));
  normal = normalize((viewMatrix * vec4(up, 0.0)).xyz);
}`,
        light: /* glsl */ `
if (uWet > 0.0) {
  vec4 pool = textureLod(tNoise, vec3(vCine.xz * 38.0, 0.35), 0.0);
  float wet = uWet * smoothstep(0.62, 0.75, pool.r + 0.5 * gYard.g) * (1.0 - gYard.r);
  vec3 look = normalize(vCine - cameraPosition);
  vec3 bounce = reflect(look, vec3(0.0, 1.0, 0.0));
  float fres = 0.04 + 0.96 * pow(1.0 - max(-look.y, 0.0), 5.0);
  outgoingLight = mix(outgoingLight, outgoingLight * 0.45 + cineSky(bounce) * fres, wet);
}
${LAMP_GLSL}`,
      }
    );
    this.mesh = new Mesh(geometry, material);
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  set(soil: Soil) {
    const u = this.uniforms;
    u.tYard.value = soil.texture;
    u.uYard.value.set(soil.yard.x, soil.yard.z, soil.yard.half);
    u.uDeep.value = soil.deep ?? 0;
    u.uPave.value = soil.pave ?? 0;
    u.uGrass.value = soil.grass ?? 0;
    u.uWet.value = soil.wet ?? 0;
    u.uDust.value = soil.dust ?? 0.5;
    u.uLow.value.set(soil.low ?? 0x4a4339);
    u.uHigh.value.set(soil.high ?? 0x8b8171);
  }

  update(x: number, z: number) {
    const step = 0.0002;
    this.uniforms.uFocus.value.set(
      Math.round(x / step) * step,
      Math.round(z / step) * step
    );
  }
}
