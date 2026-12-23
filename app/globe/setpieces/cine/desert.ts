import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  Euler,
  IcosahedronGeometry,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  RGBAFormat,
  UnsignedByteType,
  Vector3,
} from "three";
import { type Inject, lit, litDepth } from "./env";
import { noise } from "./shots";
import type { CineStage } from "./stage";

const SPAN = 80;
const TOP = 1700;
const RADIUS_KM = 6371;
const REACH = 70;

export interface Basin {
  height(x: number, z: number): number;
  texture: DataTexture;
}

export function plain(x: number, z: number) {
  return -(x * x + z * z) / (2 * RADIUS_KM);
}

export async function loadBasin(url: string): Promise<Basin> {
  const blob = await (await fetch(url)).blob();
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  const n = bitmap.width;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = n;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const pixels = context.getImageData(0, 0, n, n).data;
  const raw = new Float32Array(n * n);
  for (let i = 0; i < raw.length; i++) {
    const v = pixels[i * 4]!;
    raw[i] = v < 3 ? 0 : TOP * (v / 255) ** 2;
  }
  const soft = new Float32Array(n * n);
  const clamp = (v: number) => Math.max(0, Math.min(n - 1, v));
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let sum = 0;
      let mass = 0;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const w = (2 - Math.abs(a)) * (2 - Math.abs(b));
          sum += raw[clamp(j + b) * n + clamp(i + a)]! * w;
          mass += w;
        }
      soft[j * n + i] = sum / mass;
    }
  const cell = (SPAN * 1000) / n;
  const at = (i: number, j: number) => soft[clamp(j) * n + clamp(i)]!;
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 4;
      let around = 0;
      for (const r of [2, 5])
        around += at(i + r, j) + at(i - r, j) + at(i, j + r) + at(i, j - r);
      const byte = (v: number) => Math.max(0, Math.min(255, v));
      data[k] = byte((255 * at(i, j)) / TOP);
      data[k + 1] = byte(128 + ((at(i, j) - around / 8) / 90) * 127);
      data[k + 2] = byte(
        128 - ((at(i + 1, j) - at(i - 1, j)) / (2 * cell)) * 64
      );
      data[k + 3] = byte(
        128 - ((at(i, j + 1) - at(i, j - 1)) / (2 * cell)) * 64
      );
    }
  const texture = new DataTexture(data, n, n, RGBAFormat, UnsignedByteType);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  const height = (x: number, z: number) => {
    const u = (x / SPAN + 0.5) * n - 0.5;
    const v = (z / SPAN + 0.5) * n - 0.5;
    if (u < 0 || v < 0 || u >= n - 1 || v >= n - 1) return 0;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fx = u - i;
    const fy = v - j;
    const h =
      (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) +
      (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
    return h / 1000;
  };
  return { height, texture };
}

const GROUND: Inject = {
  key: "desert",
  fragmentHead: /* glsl */ `
uniform sampler2D tBasin;
uniform float uWet;
uniform float uGlass;
uniform float uAsh;
uniform float uRing;
uniform float uCut;
uniform float uDry;
uniform float uRough;
float gFoot;
float gPool;
float gMelt;
float gRock;
vec2 gSlope;
vec4 grit(vec2 p, float rate, float layer) {
  return textureLod(tNoise, vec3(p * rate, layer), max(0.0, log2(max(gFoot, 1e-9) * 80.0 * rate) - 1.5));
}
float lane(float across, float along, float to, float foot) {
  float d = abs(across);
  float on = step(0.004, along) * step(along, to);
  float track = smoothstep(0.0031 + foot, 0.0022, d) * smoothstep(0.03, 0.0015, foot);
  return on * track;
}`,
  color: /* glsl */ `
gFoot = length(fwidth(vCine.xz));
{
  vec2 gp = vCine.xz;
  float gr = length(gp);
  if (uCut > 0.0 && gr < uCut) discard;
  vec4 basin = texture2D(tBasin, gp / 80.0 + 0.5);
  float inside = step(max(abs(gp.x), abs(gp.y)), 39.9);
  gSlope = (basin.ba - 0.502) * 4.0 * inside;
  float steep = length(gSlope);
  vec4 n0 = grit(gp, 0.093, 0.31);
  vec4 n1 = grit(gp, 0.87, 0.72);
  vec4 n2 = grit(gp, 7.9, 0.13);
  vec4 n3 = grit(gp, 61.0, 0.52);
  vec4 n4 = grit(gp, 430.0, 0.9);
  float k2 = smoothstep(0.03, 0.008, gFoot);
  float k3 = smoothstep(0.004, 0.001, gFoot);
  vec4 n5 = grit(gp, 2900.0, 0.37);
  float k4 = smoothstep(0.0006, 0.00012, gFoot);
  float k5 = smoothstep(0.00003, 0.000006, gFoot);
  float tone = clamp(0.5 + (n0.b - 0.5) * 0.7 + (n1.b - 0.5) * 0.5 + (n2.r - 0.6) * 0.55 * k2 + (n3.r - 0.6) * 0.5 * k3 + (n4.r - 0.6) * 0.7 * k4 + (n5.r - 0.6) * 0.8 * k5, 0.0, 1.0);
  vec3 sand = mix(vec3(0.30, 0.21, 0.135), vec3(0.56, 0.44, 0.31), tone);
  float bush = smoothstep(0.46, 0.7, n2.b * 0.55 + n1.r * 0.5) * k2 + 0.4 * (1.0 - k2);
  sand = mix(sand, vec3(0.155, 0.15, 0.085), bush * (0.3 + 0.25 * n0.r) * uDry);
  gRock = smoothstep(0.05, 0.22, steep + basin.r * 0.25);
  float bed = vCine.y * 11.0 + (n1.b - 0.5) * 0.9 + (n2.b - 0.5) * 0.25 * k2;
  float strata = smoothstep(0.25, 0.75, abs(fract(bed) - 0.5) * 2.0);
  vec3 rock = mix(vec3(0.235, 0.18, 0.135), vec3(0.47, 0.385, 0.3), strata * 0.62 + (n2.r - 0.45) * 0.5 * k2);
  rock *= 0.5 + 1.0 * basin.g;
  float juniper = smoothstep(0.52, 0.64, n2.b * 0.6 + n1.r * 0.42) * smoothstep(1.2, 0.3, steep);
  rock = mix(rock, vec3(0.09, 0.1, 0.055), juniper * 0.6);
  vec3 land = mix(sand, rock, gRock);
  float road = lane(gp.x - 0.011 - 0.004 * sin(gp.y * 3.0), gp.y, 9.4, gFoot);
  road = max(road, lane(gp.y + 0.012 + 0.004 * sin(gp.x * 2.3), -gp.x, 9.4, gFoot));
  road = max(road, lane(gp.x + 0.009, -gp.y, 9.4, gFoot));
  road = max(road, lane((gp.x - gp.y * 0.83) * 0.77, gp.x, 2.6, gFoot));
  float yard = smoothstep(0.035, 0.018, gr + (n3.b - 0.5) * 0.012);
  float ruts = 0.5 + 0.5 * n3.b;
  land = mix(land, vec3(0.6, 0.485, 0.35) * (0.72 + 0.4 * ruts), max(road, yard * 0.75));
  land *= 1.0 - 0.42 * uWet * (0.5 + 0.8 * n2.b);
  gPool = uWet * smoothstep(0.55, 0.61, n2.b * 0.4 + n3.b * 0.38 + road * 0.07 + 0.14) * (1.0 - gRock) * smoothstep(0.006, 0.001, gFoot) * smoothstep(0.014, 0.07, (cameraPosition.y - vCine.y) / max(length(cameraPosition - vCine), 0.0001));
  float burnt = uAsh * smoothstep(1.15, 0.35, gr + (n1.b - 0.5) * 0.7) * smoothstep(gr - 0.05, gr + 0.1, uShock);
  float ray = textureLod(tNoise, vec3(gp / max(gr, 0.01) * 2.4, gr * 0.7), 0.0).r;
  land = mix(land, mix(vec3(0.2, 0.155, 0.115), vec3(0.42, 0.34, 0.26), clamp(ray * 1.5 - 0.35 + (n3.r - 0.6) * k3, 0.0, 1.0)), burnt * 0.85);
  gMelt = uGlass * smoothstep(0.34, 0.26, gr + (ray - 0.55) * 0.16 + (n2.b - 0.5) * 0.05);
  vec3 glass = mix(vec3(0.19, 0.27, 0.17), vec3(0.45, 0.56, 0.41), clamp(n3.r * 0.9 + (n4.r - 0.55) * 1.5 * k4 + (n5.r - 0.6) * 1.9 * k5 + n2.b * 0.4 - 0.42, 0.0, 1.0));
  glass = mix(glass, vec3(0.4, 0.33, 0.24), smoothstep(0.52, 0.68, n3.b * 0.6 + n2.r * 0.36 + (n4.b - 0.5) * 0.3 * k4 + (n5.b - 0.5) * 0.3 * k5) * 0.75);
  land = mix(land, glass, gMelt * 0.92);
  float ring = uRing * smoothstep(uShock - 0.5, uShock - 0.02, gr) * smoothstep(uShock + 0.02, uShock - 0.03, gr);
  land = mix(land, vec3(0.72, 0.6, 0.46), ring * 0.8 * (1.0 - gRock));
  diffuseColor.rgb = land;
}`,
  emissive: /* glsl */ `
{
  vec3 up = normalize(vec3(-gSlope.x * 1.2, 1.0, -gSlope.y * 1.2));
  vec4 b1 = grit(vCine.xz, 4.1, 0.2);
  vec4 b2 = grit(vCine.xz, 36.0, 0.6);
  vec4 b3 = grit(vCine.xz, 300.0, 0.4);
  vec4 b4 = grit(vCine.xz, 2300.0, 0.8);
  float f4 = smoothstep(0.00003, 0.000006, gFoot);
  float f1 = smoothstep(0.05, 0.01, gFoot);
  float f2 = smoothstep(0.006, 0.0012, gFoot);
  float f3 = smoothstep(0.0004, 0.00007, gFoot);
  up.xz += uRough * ((b1.ba - 0.5) * (0.3 + 1.3 * gRock) * f1 + (b2.ba - 0.5) * (0.42 + 0.7 * gRock) * f2 + (b3.ba - 0.5) * 0.62 * f3 + (b4.ba - 0.5) * 0.9 * f4);
  up = normalize(mix(up, vec3(0.0, 1.0, 0.0), gPool * 0.97));
  normal = normalize((viewMatrix * vec4(up, 0.0)).xyz);
}`,
  light: /* glsl */ `
{
  float shine = max(gPool, max(gMelt * 0.24, uWet * 0.07));
  if (shine > 0.002) {
    vec3 toEye = normalize(cameraPosition - vCine);
    vec3 wn = normalize(cineNormal + (gPool > 0.4 ? vec3(0.0) : (grit(vCine.xz, 700.0, 0.7).bar - 0.5) * 0.5 * smoothstep(0.0004, 0.0001, gFoot)));
    vec3 bounce = reflect(-toEye, wn);
    bounce.y = abs(bounce.y);
    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(toEye, wn), 0.0), 5.0);
    vec3 seen = cineSky(bounce) + uSunColor * pow(max(dot(bounce, uSunDir), 0.0), 240.0) * 6.0;
    vec3 bd = uBurstPos - vCine;
    float bl = max(length(bd), 0.05);
    seen += uBurstLight * pow(max(dot(bounce, bd / bl), 0.0), 900.0 / (1.0 + uCap.w * uCap.w * 900.0 / (bl * bl) * 8.0)) * 0.9;
    outgoingLight = mix(outgoingLight, outgoingLight * (1.0 - fres) + seen * fres, shine);
  }
}`,
};

export function createDesert(stage: CineStage, basin: Basin, cells = 280) {
  const n = cells + 1;
  const axis = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = (i / cells) * 2 - 1;
    axis[i] = REACH * (0.25 * u + 0.75 * u ** 7);
  }
  const position = new Float32Array(n * n * 3);
  const normal = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 3;
      const x = axis[i]!;
      const z = axis[j]!;
      position[k] = x;
      position[k + 1] = basin.height(x, z) + plain(x, z);
      position[k + 2] = z;
      normal[k + 1] = 1;
    }
  const index = new Uint32Array(cells * cells * 6);
  let o = 0;
  for (let j = 0; j < cells; j++)
    for (let i = 0; i < cells; i++) {
      const a = j * n + i;
      index.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], o);
      o += 6;
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("normal", new BufferAttribute(normal, 3));
  geometry.setIndex(new BufferAttribute(index, 1));
  const uniforms = {
    tBasin: { value: stage.keep(basin.texture) },
    uWet: { value: 0 },
    uGlass: { value: 0 },
    uAsh: { value: 0 },
    uRing: { value: 0 },
    uCut: { value: 0 },
    uDry: { value: 1 },
    uRough: { value: 1 },
  };
  const material = lit(
    stage.env,
    new MeshLambertMaterial({ color: 0xffffff }),
    { ...GROUND, uniforms }
  );
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  stage.scene.add(mesh);
  return { mesh, uniforms, material };
}

type Blade = [
  x: number,
  z: number,
  yaw: number,
  tilt: number,
  length: number,
  width: number,
  low: number,
  high: number,
  from?: number,
];

function blades(list: Blade[]) {
  const position: number[] = [];
  const colour: number[] = [];
  const a = new Color();
  const b = new Color();
  for (const [x, z, yaw, tilt, length, width, low, high, from = 0] of list) {
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const out = Math.sin(tilt) * length;
    const up = Math.cos(tilt) * length;
    a.set(low);
    b.set(high);
    const px = -dz * width;
    const pz = dx * width;
    const mid = 0.55;
    const mx = x + dx * out * mid * 0.8;
    const mz = z + dz * out * mid * 0.8;
    const my = from + up * mid * 1.08;
    position.push(
      x - px,
      from,
      z - pz,
      x + px,
      from,
      z + pz,
      mx + px * 0.8,
      my,
      mz + pz * 0.8,
      x - px,
      from,
      z - pz,
      mx + px * 0.8,
      my,
      mz + pz * 0.8,
      mx - px * 0.8,
      my,
      mz - pz * 0.8,
      mx - px * 0.8,
      my,
      mz - pz * 0.8,
      mx + px * 0.8,
      my,
      mz + pz * 0.8,
      x + dx * out,
      from + up,
      z + dz * out
    );
    for (const c of [a, a, b, a, b, b, b, b, b]) colour.push(c.r, c.g, c.b);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setAttribute(
    "color",
    new BufferAttribute(new Float32Array(colour), 3)
  );
  geometry.computeVertexNormals();
  const normal = geometry.getAttribute("normal");
  for (let i = 0; i < normal.count; i++) {
    const y = Math.abs(normal.getY(i)) * 0.4 + 0.6;
    const nx = normal.getX(i) * 0.6;
    const nz = normal.getZ(i) * 0.6;
    const l = Math.hypot(nx, y, nz);
    normal.setXYZ(i, nx / l, y / l, nz / l);
  }
  return geometry;
}

export function yucca(seed: number) {
  const list: Blade[] = [];
  for (let i = 0; i < 46; i++) {
    const s = noise(seed * 7 + i * 1.7);
    list.push([
      0,
      0,
      i * 2.399,
      0.12 + (i / 46) * 1.42,
      0.62 + s * 0.3,
      0.021,
      0x4c5632,
      s > 0.75 ? 0xa39a6a : 0x7e8a56,
      0.06,
    ]);
  }
  if (seed % 2 < 1)
    for (let i = 0; i < 26; i++) {
      const y = i < 4 ? 0 : 1 + (i / 26) * 0.95;
      list.push([
        0,
        0,
        i * 2.1,
        i < 4 ? 0.02 : 0.95,
        i < 4 ? 2 : 0.13,
        i < 4 ? 0.017 : 0.03,
        0x6d5a3c,
        0x9b8558,
        y,
      ]);
    }
  return blades(list);
}

export function creosote(seed: number) {
  const list: Blade[] = [];
  for (let i = 0; i < 15; i++) {
    const yaw = i * 2.399 + noise(seed + i) * 0.7;
    const tilt = 0.18 + noise(seed * 3 + i) * 0.72;
    const length = 0.75 + noise(seed * 5 + i) * 0.5;
    list.push([0, 0, yaw, tilt, length, 0.012, 0x2b241c, 0x3d3324]);
    for (let j = 0; j < 9; j++) {
      const u = 0.42 + (j / 9) * 0.6;
      const reach = Math.sin(tilt) * length * u;
      const up = Math.cos(tilt) * length * u;
      list.push([
        Math.sin(yaw) * reach * 0.94,
        Math.cos(yaw) * reach * 0.94,
        noise(seed * 11 + i * 9 + j) * 6.28,
        0.5 + noise(i * 3 + j * 5) * 0.9,
        0.13 + noise(j * 7 + i) * 0.1,
        0.034,
        0x39401f,
        0x6a7038,
        up * 0.99,
      ]);
    }
  }
  return blades(list);
}

export function tuft(seed: number) {
  const list: Blade[] = [];
  for (let i = 0; i < 30; i++)
    list.push([
      (noise(seed + i) - 0.5) * 0.14,
      (noise(seed * 2 + i) - 0.5) * 0.14,
      i * 2.399,
      0.08 + noise(seed * 3 + i) * 0.7,
      0.2 + noise(seed * 5 + i) * 0.24,
      0.0055,
      0x6c5f3c,
      0xb8a470,
    ]);
  return blades(list);
}

export function stone(seed: number) {
  const geometry = new IcosahedronGeometry(0.5, 1);
  const at = geometry.getAttribute("position");
  const colour = new Float32Array(at.count * 3);
  const tint = new Color(0x8a7760);
  for (let i = 0; i < at.count; i++) {
    const k =
      0.72 +
      0.5 *
        noise(
          seed +
            Math.round(at.getX(i) * 20) +
            Math.round(at.getY(i) * 20) * 5 +
            Math.round(at.getZ(i) * 20) * 11
        );
    at.setXYZ(i, at.getX(i) * k, at.getY(i) * k * 0.6 + 0.12, at.getZ(i) * k);
    tint.toArray(colour, i * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colour, 3));
  geometry.deleteAttribute("uv");
  geometry.computeVertexNormals();
  return geometry;
}

const SWAY: Inject = {
  key: "scrub",
  vertexHead: "uniform float uBreeze;",
  vertex: /* glsl */ `
#ifdef USE_INSTANCING
{
  vec3 origin = instanceMatrix[3].xyz;
  float r = length(origin.xz);
  float since = uShock - r;
  float hit = smoothstep(0.0, 0.004, since) * exp(-max(since, 0.0) * 5.5);
  vec2 away = origin.xz / max(r, 0.02);
  float ph = origin.x * 900.0 + origin.z * 700.0;
  vec2 push = away * hit * 1.5 + vec2(sin(uTime * 2.1 + ph), cos(uTime * 1.7 + ph * 1.3)) * 0.05 * uBreeze + vec2(0.06, -0.03) * uBreeze * (1.0 + sin(uTime * 0.9 + ph * 0.1));
  float s2 = dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
  vec2 local = vec2(dot(vec3(push.x, 0.0, push.y), instanceMatrix[0].xyz), dot(vec3(push.x, 0.0, push.y), instanceMatrix[2].xyz)) / sqrt(s2);
  float h = max(position.y, 0.0);
  transformed.xz += local * h * h / (0.4 + h);
  transformed.y *= 1.0 - 0.35 * min(length(push), 1.2);
}
#endif`,
};

export interface Patch {
  x: number;
  z: number;
  inner: number;
  outer: number;
  count: number;
  kind: "yucca" | "creosote" | "tuft" | "stone";
  size?: [number, number];
  keep?: (x: number, z: number) => boolean;
  lie?: (x: number, z: number) => number;
}

const MAKE = { yucca, creosote, tuft, stone };

export function scrub(
  stage: CineStage,
  patch: Patch,
  breeze: { value: number }
) {
  const list: Matrix4[] = [];
  const position = new Vector3();
  const rotation = new Quaternion();
  const euler = new Euler();
  const scale = new Vector3();
  const [least, most] = patch.size ?? [0.75, 1.35];
  const salt = patch.kind.length * 31 + patch.x * 7 + patch.count;
  for (let i = 0; i < patch.count * 2 && list.length < patch.count; i++) {
    const a = noise(i * 1.37 + salt) * Math.PI * 2;
    const u = noise(i * 2.11 + salt * 1.7);
    const r = patch.inner + (patch.outer - patch.inner) * u ** 0.62;
    const x = patch.x + Math.cos(a) * r;
    const z = patch.z + Math.sin(a) * r;
    if (Math.abs(x - 0.011) < 0.005 && z > 0) continue;
    if (Math.abs(z + 0.012) < 0.005 && x < 0) continue;
    if (patch.keep && !patch.keep(x, z)) continue;
    const s = least + (most - least) * noise(i * 5.3 + salt);
    list.push(
      new Matrix4().compose(
        position.set(x, patch.lie ? patch.lie(x, z) : plain(x, z) - 0.00001, z),
        rotation.setFromEuler(
          euler.set(
            (noise(i * 3.1) - 0.5) * 0.16,
            noise(i * 7.7) * 6.28,
            (noise(i * 4.3) - 0.5) * 0.16
          )
        ),
        scale.setScalar(0.001 * s)
      )
    );
  }
  const inject: Inject = { ...SWAY, uniforms: { uBreeze: breeze } };
  const still = patch.kind === "stone";
  const mesh = new InstancedMesh(
    MAKE[patch.kind](salt % 13),
    lit(
      stage.env,
      new MeshLambertMaterial({ vertexColors: true, side: still ? 0 : 2 }),
      still ? { key: "plain" } : inject
    ),
    list.length
  );
  list.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  if (!still) {
    mesh.customDepthMaterial = litDepth(stage.env, inject);
    mesh.customDepthMaterial.side = 2;
  }
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  stage.scene.add(mesh);
  return mesh;
}

export function createDish(
  stage: CineStage,
  desert: ReturnType<typeof createDesert>,
  reach: number
) {
  const rows = 90;
  const around = 160;
  const position: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const r = reach * (j / rows) ** 1.7;
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      position.push(x, dishDepth(r) + plain(x, z), z);
    }
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < around; i++) {
      const a = j * (around + 1) + i;
      index.push(
        a,
        a + around + 1,
        a + 1,
        a + 1,
        a + around + 1,
        a + around + 2
      );
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new Mesh(
    geometry,
    lit(stage.env, new MeshLambertMaterial({ color: 0xffffff }), {
      ...GROUND,
      emissive: GROUND.emissive!.replace(
        "normal = normalize((viewMatrix * vec4(up, 0.0)).xyz);",
        "normal = normalize(normal + (viewMatrix * vec4(up - vec3(0.0, 1.0, 0.0), 0.0)).xyz);"
      ),
      key: "desert-dish",
      uniforms: { ...desert.uniforms, uCut: { value: 0 } },
    })
  );
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  stage.scene.add(mesh);
  return mesh;
}

export function dishDepth(r: number) {
  const bowl = Math.max(0, 1 - (r / 0.043) ** 2);
  const pan = Math.max(0, 1 - (r / 0.19) ** 2);
  return -0.0014 * bowl ** 1.4 - 0.0012 * pan ** 2;
}
