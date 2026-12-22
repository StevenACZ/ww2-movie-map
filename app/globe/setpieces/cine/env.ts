import {
  Color,
  type IUniform,
  type Material,
  MeshDepthMaterial,
  RGBADepthPacking,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
} from "three";

export interface Mood {
  azimuth: number;
  elevation: number;
  sun: number;
  sunPower: number;
  zenith: number;
  horizon: number;
  ground: number;
  haze: number;
  hazeHeight: number;
}

export function createEnv() {
  return {
    uTime: { value: 0 },
    uSunDir: { value: new Vector3(0, 1, 0) },
    uSunColor: { value: new Color(1, 1, 1) },
    uZenith: { value: new Color(0.2, 0.4, 0.8) },
    uHorizon: { value: new Color(0.7, 0.8, 0.9) },
    uGround: { value: new Color(0.3, 0.3, 0.25) },
    uHaze: { value: 0.02 },
    uHazeHeight: { value: 1.6 },
    uBurstPos: { value: new Vector3(0, 0.6, 0) },
    uBurstLight: { value: new Color(0, 0, 0) },
    uShock: { value: 0 },
    uCap: { value: new Vector4(0, -10, 0, 0.001) },
    uStem: { value: new Vector4(0.1, 0.1, 0, 0) },
    uCover: { value: 0 },
    uSlab: { value: new Vector2(1.8, 2.5) },
    uHole: { value: 0 },
    uGap: { value: 0 },
    uGapSize: { value: new Vector2(2.2, 6) },
    tNoise: { value: null as Texture | null },
  };
}

export type Env = ReturnType<typeof createEnv>;

export function applyMood(env: Env, mood: Mood) {
  const a = (mood.azimuth * Math.PI) / 180;
  const e = (mood.elevation * Math.PI) / 180;
  env.uSunDir.value.set(
    Math.sin(a) * Math.cos(e),
    Math.sin(e),
    -Math.cos(a) * Math.cos(e)
  );
  env.uSunColor.value.set(mood.sun).multiplyScalar(mood.sunPower);
  env.uZenith.value.set(mood.zenith);
  env.uHorizon.value.set(mood.horizon);
  env.uGround.value.set(mood.ground);
  env.uHaze.value = mood.haze;
  env.uHazeHeight.value = mood.hazeHeight;
}

export const ENV_GLSL = /* glsl */ `
precision highp sampler3D;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform float uHaze;
uniform float uHazeHeight;
uniform vec3 uBurstPos;
uniform vec3 uBurstLight;
uniform float uShock;
uniform vec4 uCap;
uniform vec4 uStem;
uniform float uCover;
uniform vec2 uSlab;
uniform float uHole;
uniform float uGap;
uniform vec2 uGapSize;
uniform sampler3D tNoise;
vec3 cineSky(vec3 d) {
  float h = max(d.y, 0.0);
  float mu = max(dot(d, uSunDir), 0.0);
  vec3 c = mix(uHorizon, uZenith, 1.0 - exp(-h * 3.4));
  c += uSunColor * (pow(mu, 6.0) * 0.022 * (1.0 - h * 0.7) + pow(mu, 48.0) * 0.045 + pow(mu, 420.0) * 0.16);
  return c;
}
vec3 cineAerial(vec3 color, vec3 world, vec3 eye) {
  vec3 v = world - eye;
  float d = length(v);
  vec3 dir = v / max(d, 1e-5);
  float b = 1.0 / uHazeHeight;
  float k = dir.y * b;
  float path = abs(k) > 1e-4 ? (1.0 - exp(-clamp(d * k, -40.0, 40.0))) / k : d;
  float od = uHaze * exp(-max(eye.y, 0.0) * b) * path;
  vec3 ext = exp(-od * vec3(0.72, 1.0, 1.42));
  vec3 air = cineSky(normalize(vec3(dir.x, max(dir.y, 0.02), dir.z)));
  float bd = length(uBurstPos - eye);
  air += uBurstLight * 0.012 * pow(max(dot(dir, (uBurstPos - eye) / bd), 0.0), 5.0) / (0.4 + bd * 0.12);
  return color * ext + air * (1.0 - ext);
}
float cineCover(vec3 p, float lod) {
  float h = (p.y - uSlab.x) / (uSlab.y - uSlab.x);
  if (h <= 0.0 || h >= 1.0 || uCover <= 0.0) return 0.0;
  vec3 u = vec3(p.x + uTime * 0.006, p.y * 1.5, p.z) * 0.1;
  vec4 n = textureLod(tNoise, u, lod);
  float cover = uCover * mix(1.0, smoothstep(uGapSize.x, uGapSize.y, length(p.xz + vec2(-0.6, 0.4))), uGap);
  if (uShock > 0.0) {
    float r = length(p - uBurstPos);
    cover *= 1.0 - uHole * smoothstep(uShock, uShock - 0.7, r);
    cover += 0.1 * uHole * smoothstep(uShock - 0.35, uShock, r) * smoothstep(uShock + 0.12, uShock, r) * smoothstep(4.0, 2.5, uShock);
  }
  float base = n.b * 0.62 + n.r * 0.5;
  return smoothstep(1.0 - cover, 1.24 - cover, base * (0.72 + 0.28 * smoothstep(0.0, 0.14, h) * smoothstep(1.0, 0.3, h)) + 0.12);
}
float cineSunMask(vec3 p) {
  float m = 1.0;
  if (uCover > 0.0 && p.y < uSlab.x) {
    float t = (mix(uSlab.x, uSlab.y, 0.35) - p.y) / max(uSunDir.y, 0.08);
    m *= 1.0 - 0.72 * cineCover(p + uSunDir * t, 0.0);
  }
  if (uCap.y > 0.0) {
    vec3 c = uCap.xyz - p;
    float along = max(dot(c, uSunDir), 0.0);
    float miss = length(c - uSunDir * along);
    m *= 1.0 - 0.82 * smoothstep(uCap.w * 1.15, uCap.w * 0.6, miss) * step(0.01, along);
    vec2 s = normalize(uSunDir.xz);
    vec2 toStem = -p.xz;
    float a = dot(toStem, s);
    float side = abs(toStem.x * s.y - toStem.y * s.x);
    float hit = a / max(length(uSunDir.xz), 0.05) * uSunDir.y + p.y;
    m *= 1.0 - 0.7 * uStem.w * smoothstep(uStem.x * 1.5, uStem.x * 0.5, side) * step(0.0, a) * smoothstep(uStem.z, uStem.z * 0.8, hit);
  }
  return m;
}
`;

export interface Inject {
  key: string;
  uniforms?: Record<string, IUniform>;
  vertexHead?: string;
  vertex?: string;
  normal?: string;
  fragmentHead?: string;
  color?: string;
  emissive?: string;
  light?: string;
}

function patchVertex(shader: string, inject: Inject) {
  return shader
    .replace(
      "#include <common>",
      `#include <common>\nvarying vec3 vCine;\nuniform float uShock;\nuniform vec3 uBurstPos;\nuniform float uTime;\n${inject.vertexHead ?? ""}`
    )
    .replace(
      "#include <beginnormal_vertex>",
      `#include <beginnormal_vertex>\n${inject.normal ?? ""}`
    )
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>\n${inject.vertex ?? ""}`
    )
    .replace(
      "#include <project_vertex>",
      `#include <project_vertex>
vec4 cineWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
cineWorld = instanceMatrix * cineWorld;
#endif
vCine = (modelMatrix * cineWorld).xyz;`
    );
}

export function lit<T extends Material>(
  env: Env,
  material: T,
  inject: Inject = { key: "plain" }
): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, env, inject.uniforms);
    shader.vertexShader = patchVertex(shader.vertexShader, inject);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vCine;\n${ENV_GLSL}\n${inject.fragmentHead ?? ""}`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\n${inject.color ?? ""}`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\n${inject.emissive ?? ""}`
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
float cineSun = cineSunMask(vCine);
reflectedLight.directDiffuse *= cineSun;
reflectedLight.directSpecular *= cineSun;`
      )
      .replace(
        "#include <opaque_fragment>",
        `vec3 cineNormal = inverseTransformDirection(normal, viewMatrix);
vec3 toBurst = uBurstPos - vCine;
float burst2 = max(dot(toBurst, toBurst), 0.02);
outgoingLight += diffuseColor.rgb * uBurstLight * (0.12 + 0.88 * max(dot(cineNormal, toBurst / sqrt(burst2)), 0.0)) / burst2;
${inject.light ?? ""}
#include <opaque_fragment>
gl_FragColor.rgb = cineAerial(gl_FragColor.rgb, vCine, cameraPosition);`
      );
  };
  material.customProgramCacheKey = () => `cine:${inject.key}`;
  return material;
}

export function litDepth(env: Env, inject: Inject): MeshDepthMaterial {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, env, inject.uniforms);
    shader.vertexShader = patchVertex(shader.vertexShader, inject);
  };
  material.customProgramCacheKey = () => `cine-depth:${inject.key}`;
  return material;
}
