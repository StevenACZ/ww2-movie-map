import {
  type BufferGeometry,
  type CanvasTexture,
  Color,
  type DataTexture,
  Mesh,
  MeshLambertMaterial,
  Vector4,
} from "three";
import { type Env, lit } from "./env";
import { type Mirror, MIRROR_GLSL } from "./mirror";
import { RIPPLE_GLSL, WASH_GLSL, type Wash } from "./wash";

export interface GroundLook {
  forest: [number, number];
  field: [number, number];
  water: number;
  half: number;
}

const HARBOUR = /* glsl */ `
if (gWater > 0.0) {
  vec3 toEye = cameraPosition - vCine;
  float away = length(toEye);
  toEye /= away;
  vec2 q = vCine.xz;
  vec2 dx = dFdx(q);
  vec2 dy = dFdy(q);
  float wide = max(length(dx), length(dy));
  float foot = sqrt(max(length(dx) * length(dy), 1e-14));
  float gust;
  vec2 heave;
  float churn = washFoam(q, heave);
  vec2 slope = ripples(q, foot, gust) + heave;
  float rough = smoothstep(0.0008, 0.02, wide);
  vec3 wn = normalize(vec3(slope.x, 1.0, slope.y));
  vec3 bounce = reflect(-toEye, wn);
  bounce.y = abs(bounce.y) + 0.05 + 0.12 * rough * (0.4 + 0.6 * gust);
  bounce = normalize(bounce);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(toEye, wn), 0.0), 5.0);
  fres = min(fres, mix(0.8, 0.52, max(rough, gust * 0.7)));
  vec3 mirror = mirrored(cineSky(bounce), vCine, slope);
  float gl = max(dot(bounce, uSunDir), 0.0);
  mirror += uSunColor * (pow(gl, 60.0) * 0.4 * rough + pow(gl, 300.0) * 1.6 + pow(gl, 1400.0) * 9.0 * (1.0 - rough)) * cineSun;
  vec3 bd = uBurstPos - vCine;
  mirror += uBurstLight * pow(max(dot(bounce, normalize(bd)), 0.0), 70.0) * 0.6;
  vec4 silt = textureLod(tNoise, vec3(q * 1.3, 0.55), 0.0);
  vec3 ambient = uZenith * 0.7 + uHorizon * 0.5 + uSunColor * 0.14 * cineSun;
  vec3 body = uDeep * ambient * (0.75 + 0.5 * silt.b);
  if (dot(uWreck.zw, uWreck.zw) > 0.5) {
    vec2 d = q - uWreck.xy + slope * 0.004;
    float along = dot(d, uWreck.zw) / 0.09;
    float across = dot(d, vec2(uWreck.w, -uWreck.z)) / 0.0152;
    float form = sqrt(clamp(1.0 - pow(max(abs(along) - 0.3, 0.0) / 0.7, 2.0), 0.0, 1.0));
    float side = abs(across) / max(form, 0.01);
    float hull = smoothstep(1.12, 0.78, side) * smoothstep(1.02, 0.96, abs(along));
    float rim = smoothstep(0.7, 0.9, side) * smoothstep(1.06, 0.94, side);
    vec4 rust = textureLod(tNoise, vec3(q * 39.0, 0.4), 0.0);
    vec4 weed = textureLod(tNoise, vec3(q * 170.0, 0.8), rippleLod(170.0, foot));
    float bays = 0.0;
    for (int i = 0; i < 4; i++) {
      float at = i == 0 ? 0.5 : i == 1 ? 0.34 : i == 2 ? -0.49 : -0.66;
      float r = length(vec2((along - at) * 0.09, across * 0.0152)) / 0.0062;
      bays = max(bays, smoothstep(1.15, 0.95, r));
    }
    float torn = smoothstep(0.24, 0.44, along + (rust.b - 0.5) * 0.5);
    vec3 plate = mix(vec3(0.05, 0.13, 0.1), vec3(0.3, 0.17, 0.075), clamp(rust.r * 1.3 - 0.3 + weed.b * 0.35, 0.0, 1.0));
    plate = mix(plate, vec3(0.34, 0.25, 0.13), rim * 0.6);
    plate *= (0.55 + 0.7 * weed.r) * (1.0 - 0.78 * bays) * (1.0 - 0.5 * torn);
    float depth = 0.62 * (0.72 + 0.4 * rust.b) * (1.0 - 0.35 * torn);
    body = mix(body, plate * ambient * 1.25 + uDeep * ambient * 0.5, hull * depth);
    body += vec3(0.02, 0.05, 0.045) * ambient * smoothstep(2.4, 1.0, side) * (1.0 - hull) * step(abs(along), 1.05);
  }
  vec3 sea = body * (1.0 - fres) + mirror * fres;
  sea = mix(sea, vec3(0.84, 0.88, 0.89) * (uZenith * 0.5 + uHorizon * 0.32 + uSunColor * 0.26 * cineSun * max(uSunDir.y, 0.2)), churn * 0.9);
  outgoingLight = mix(outgoingLight, sea, gWater);
}`;

export function createGround(
  env: Env,
  geometry: BufferGeometry,
  world: DataTexture,
  mask: DataTexture,
  plan: CanvasTexture,
  look: GroundLook,
  wash?: Wash,
  mirror?: Mirror
) {
  const uniforms = {
    tWorld: { value: world },
    tMask: { value: mask },
    tPlan: { value: plan },
    uHalf: { value: look.half },
    uForestA: { value: new Color(look.forest[0]) },
    uForestB: { value: new Color(look.forest[1]) },
    uFieldA: { value: new Color(look.field[0]) },
    uFieldB: { value: new Color(look.field[1]) },
    uDeep: { value: new Color(look.water) },
    uAsh: { value: 0 },
    uFires: { value: 0 },
    uRing: { value: 0 },
    uRuin: { value: 2 },
    uWreck: { value: new Vector4() },
    ...wash?.uniforms,
    ...mirror?.uniforms,
  };
  const material = lit(env, new MeshLambertMaterial({ color: 0xffffff }), {
    key: wash ? "ground-wash" : "ground",
    uniforms,
    fragmentHead: /* glsl */ `
uniform sampler2D tWorld;
uniform sampler2D tMask;
uniform sampler2D tPlan;
uniform float uHalf;
uniform vec3 uForestA;
uniform vec3 uForestB;
uniform vec3 uFieldA;
uniform vec3 uFieldB;
uniform vec3 uDeep;
uniform float uAsh;
uniform float uFires;
uniform float uRing;
uniform float uRuin;
float gWater;
float gAsh;
vec2 gSlope;
uniform vec4 uWreck;
${wash ? WASH_GLSL + RIPPLE_GLSL + MIRROR_GLSL : ""}`,
    color: /* glsl */ `
float gFoot = length(fwidth(vCine.xz));
{
  vec2 gp = vCine.xz;
  float foot = gFoot;
  vec4 world = texture2D(tWorld, gp / 52.0 + 0.5);
  vec2 puv = gp / (2.0 * uHalf) + 0.5;
  float inner = smoothstep(uHalf, uHalf * 0.94, max(abs(gp.x), abs(gp.y)));
  vec4 mask = texture2D(tMask, puv);
  gWater = smoothstep(0.4, 0.6, mix(world.r, mask.r, inner));
  gSlope = (world.ba - 0.502) * 2.0;
  float steep = length(gSlope);
  vec4 n0 = textureLod(tNoise, vec3(gp * 0.21, 0.3), 0.0);
  vec4 n1 = textureLod(tNoise, vec3(gp * 1.1, 0.7), 0.0);
  vec4 n2 = textureLod(tNoise, vec3(gp * 5.3, 0.1), 0.0);
  vec4 n3 = textureLod(tNoise, vec3(gp * 27.0, 0.5), 0.0);
  float k2 = smoothstep(0.05, 0.012, foot);
  float k3 = smoothstep(0.011, 0.0025, foot);
  float tone = n1.b * 0.6 + n0.b * 0.4 + (n2.r - 0.6) * 0.9 * k2 + (n3.r - 0.6) * 0.8 * k3;
  vec3 forest = mix(uForestA, uForestB, clamp(tone, 0.0, 1.0));
  forest *= 0.55 + 0.9 * world.g;
  vec2 cell = floor(gp * vec2(7.0, 11.0) + n1.ba * 0.8);
  float lot = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  vec3 field = mix(uFieldA, uFieldB, mix(0.5, lot, k2)) * (0.85 + 0.3 * n1.b);
  float flatness = smoothstep(0.1, 0.03, steep) * smoothstep(0.05, 0.03, vCine.y + dot(gp, gp) / 12742.0);
  vec3 land = mix(forest, field, flatness * 0.85);
  vec4 plan = texture2D(tPlan, puv);
  vec3 town = plan.rgb * (0.86 + 0.32 * (n2.b * k2 + 0.5 * (1.0 - k2)) + (n3.r - 0.6) * 0.5 * k3);
  land = mix(land, town, plan.a * inner);
  float gr = length(gp);
  gAsh = uAsh * smoothstep(uRuin + 1.5, uRuin * 0.75, gr + (n0.b - 0.5) * 1.6 + (n1.b - 0.5) * 0.8) * smoothstep(gr - 0.05, gr + 0.2, uShock);
  float grit = 0.5 + (n1.b - 0.5) * 0.9 + (n2.r - 0.6) * 1.1 * k2 + (n3.g - 0.6) * 1.5 * k3;
  vec3 ash = mix(vec3(0.06, 0.054, 0.048), vec3(0.33, 0.3, 0.262), clamp(grit, 0.0, 1.0));
  land = mix(land, mix(ash, ash * 0.5 + town * 0.42, 0.45 * plan.a), gAsh);
  float ring = uRing * (0.55 * smoothstep(uShock - 0.7, uShock - 0.03, gr) + 0.45 * smoothstep(uShock - 0.1, uShock - 0.02, gr)) * smoothstep(uShock + 0.03, uShock - 0.05, gr);
  land = mix(land, vec3(0.58, 0.51, 0.42), ring * mix(0.34, 0.85, max(flatness, plan.a * inner)) * (1.0 - gWater));
  diffuseColor.rgb = mix(land, uDeep, gWater);
}`,
    emissive: /* glsl */ `
{
  vec3 up = normalize(vec3(-gSlope.x * 1.25, 1.0, -gSlope.y * 1.25));
  vec4 b = textureLod(tNoise, vec3(vCine.xz * 9.0, 0.2), 0.0);
  float near = smoothstep(0.03, 0.006, length(fwidth(vCine.xz)));
  up.xz += (b.ba - 0.5) * (0.35 + gAsh * 0.7) * near * (1.0 - gWater);
  normal = normalize((viewMatrix * vec4(normalize(up), 0.0)).xyz);
  if (uFires > 0.0) {
    vec4 f = textureLod(tNoise, vec3(vCine.xz * 1.9, 0.6), 0.0);
    vec4 g = textureLod(tNoise, vec3(vCine.xz * 31.0, uTime * 0.16), 0.0);
    float fire = smoothstep(0.64, 0.8, f.a * 0.5 + g.b * 0.52) * smoothstep(uRuin + 0.9, uRuin * 0.6, length(vCine.xz)) * gAsh * (1.0 - gWater);
    totalEmissiveRadiance += vec3(1.0, 0.27, 0.05) * fire * uFires * (0.6 + g.r);
  }
}`,
    light: wash
      ? HARBOUR
      : /* glsl */ `
if (gWater > 0.0) {
  vec3 toEye = cameraPosition - vCine;
  float away = length(toEye);
  toEye /= away;
  vec2 q = vCine.xz;
  mat2 turnA = mat2(0.8, 0.6, -0.6, 0.8);
  mat2 turnB = mat2(0.42, -0.91, 0.91, 0.42);
  vec4 w0 = textureLod(tNoise, vec3(q * 0.23 + vec2(uTime * 0.002, 0.0), uTime * 0.006), 0.0);
  vec4 w1 = textureLod(tNoise, vec3(turnA * q * 1.7 - vec2(0.0, uTime * 0.012), uTime * 0.02), 0.0);
  vec4 w2 = textureLod(tNoise, vec3(turnB * q * 9.3 + uTime * 0.04, uTime * 0.05), 0.0);
  vec4 w3 = textureLod(tNoise, vec3(turnA * q * 47.0 + uTime * 0.12, uTime * 0.13), 0.0);
  float s1 = smoothstep(0.05, 0.012, gFoot);
  float s2 = smoothstep(0.01, 0.0025, gFoot);
  float s3 = smoothstep(0.002, 0.0005, gFoot);
  vec2 slope = (w0.ba - 0.5) * 0.02 + (w1.ba - 0.5) * 0.05 * s1 + (w2.ba - 0.5) * 0.13 * s2 + (w3.ba - 0.5) * 0.2 * s3;
  vec3 wn = normalize(vec3(slope.x, 1.0, slope.y));
  vec3 bounce = reflect(-toEye, wn);
  bounce.y = abs(bounce.y) + 0.16 * (1.0 - s2 * 0.6);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(toEye, wn), 0.0), 5.0);
  fres = min(fres, 0.5 + 0.2 * s2);
  vec3 mirror = cineSky(normalize(bounce));
  float gl = max(dot(normalize(bounce), uSunDir), 0.0);
  mirror += uSunColor * (pow(gl, 60.0) * 0.55 + pow(gl, 420.0) * 3.2) * cineSun;
  vec3 bd = normalize(uBurstPos - vCine);
  mirror += uBurstLight * pow(max(dot(normalize(bounce), bd), 0.0), 70.0) * 0.6;
  vec3 body = uDeep * (uZenith * 0.7 + uHorizon * 0.5 + uSunColor * 0.12 * cineSun) * (0.8 + 0.5 * w0.b);
  vec3 sea = body + mirror * fres;
  outgoingLight = mix(outgoingLight, sea, gWater);
}`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}
