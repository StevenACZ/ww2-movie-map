import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  MeshLambertMaterial,
  Vector4,
} from "three";
import { lit } from "./env";
import { type Mirror, MIRROR_GLSL } from "./mirror";
import { noise, ramp } from "./shots";
import { LAMP_GLSL, LAMP_HEAD, LAMPS } from "./snow";
import type { CineStage } from "./stage";
import { RIPPLE_GLSL } from "./wash";

export const ALONG = [0.8526, -0.5225] as const;
export const OUT = [0.5225, 0.8526] as const;
export const INLAND = Math.atan2(-OUT[0], -OUT[1]);
export const SEAWARD = Math.atan2(OUT[0], OUT[1]);
export const NORTHEAST = Math.atan2(ALONG[0], ALONG[1]);
export const SOUTHWEST = Math.atan2(-ALONG[0], -ALONG[1]);

const PEAK = { u: -1.26, d: 0.02, foot: 0.44, rim: 0.118, high: 0.169 };
export const STRIP = {
  d: -0.62,
  half: 0.034,
  from: -0.35,
  to: 1.35,
  low: 0.0445,
  high: 0.0645,
};
export const STONE = { u: -0.27, d: -0.118 };
const SPAN = 8.8;
const WEST = -2.4;
const NORTH = -7;

export function world(u: number, d: number): [x: number, z: number] {
  return [ALONG[0] * u + OUT[0] * d, ALONG[1] * u + OUT[1] * d];
}

export function coastal(x: number, z: number): [u: number, d: number] {
  return [x * ALONG[0] + z * ALONG[1], x * OUT[0] + z * OUT[1]];
}

export const [PEAK_X, PEAK_Z] = world(PEAK.u, PEAK.d);

export const SUMMIT = { u: PEAK.u + 0.1, d: PEAK.d - 0.052 };

function offshore(u: number, d: number) {
  const line = d + 0.012 * Math.sin(u * 5.1) * ramp(0.3, 1, Math.abs(u));
  const round = Math.hypot(u - PEAK.u, d - PEAK.d) - PEAK.foot;
  const k = 0.09;
  const h = Math.max(k - Math.abs(line - round), 0) / k;
  return Math.min(line, round) - h * h * k * 0.25;
}

function cone(u: number, d: number) {
  const x = u - PEAK.u;
  const y = d - PEAK.d;
  const r = Math.hypot(x, y);
  const a = Math.atan2(y, x);
  if (r > 0.62) return 0;
  const wander = 0.3 * Math.sin(a * 3 + 1) + 0.24 * Math.sin(a * 5 - 0.6);
  const rim = PEAK.rim * (1 + 0.09 * wander);
  const lip =
    PEAK.high -
    0.012 * (0.5 - 0.5 * Math.cos(a - Math.atan2(-0.052, 0.1))) +
    0.003 * Math.sin(a * 9 + 1.3);
  if (r < rim) {
    const v = r / rim;
    return lip - 0.026 * (1 - ramp(0.34, 1, v)) - 0.004 * ramp(0.7, 0.4, v);
  }
  const v = (r - rim) / (PEAK.foot * (1 + 0.03 * wander) - rim);
  if (v > 1.3) return 0;
  const slope = Math.max(0, 1 - v);
  const base = lip * (0.62 * slope ** 1.12 + 0.38 * slope ** 2.6);
  const cut = Math.sin(Math.min(1, v) * Math.PI) ** 0.8;
  const twist = a * 1 + 0.25 * Math.sin(v * 5 + a * 2);
  const gully =
    Math.abs(Math.sin(twist * 9.5 + 0.7 * Math.sin(twist * 4))) * 0.6 +
    Math.abs(Math.sin(twist * 21 + 1.1)) * 0.28 +
    Math.abs(Math.sin(twist * 43 + 2.3 * Math.sin(v * 9))) * 0.12;
  return Math.max(0, base + (gully - 0.62) * 0.021 * cut);
}

function ash(s: number, u: number) {
  const w = -s * 1000 + 1.6 * Math.sin(u * 61) + 0.9 * Math.sin(u * 143 + 1);
  if (w < 0) return Math.max(-0.02, 0.00011 * w);
  const m =
    2.1 * ramp(0, 13, w) +
    3.6 * ramp(19, 27.5, w) +
    3.4 * ramp(43, 53, w) +
    2.6 * ramp(82, 96, w) +
    0.022 * Math.max(0, w - 96) +
    0.03 * Math.min(w, 13);
  return m / 1000;
}

export interface Pit {
  x: number;
  z: number;
  r: number;
}

const CELL = 0.03;

export interface Island {
  height(x: number, z: number): number;
  rough(x: number, z: number): number;
}

export async function loadIsland(url: string): Promise<Island> {
  const blob = await (await fetch(url)).blob();
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  const size = bitmap.width;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  pen.drawImage(bitmap, 0, 0);
  bitmap.close();
  const pixels = pen.getImageData(0, 0, size, size).data;
  const meters = new Float32Array(size * size);
  for (let i = 0; i < meters.length; i++)
    meters[i] = (pixels[i * 4]! * 256 + pixels[i * 4 + 1]!) * 0.2;
  const dem = (x: number, z: number) => {
    const u = ((x - WEST) / SPAN) * size - 0.5;
    const v = ((z - NORTH) / SPAN) * size - 0.5;
    if (u < 0 || v < 0 || u >= size - 1 || v >= size - 1) return 0;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const f = u - i;
    const g = v - j;
    const k = j * size + i;
    return (
      (meters[k]! * (1 - f) + meters[k + 1]! * f) * (1 - g) +
      (meters[k + size]! * (1 - f) + meters[k + size + 1]! * f) * g
    );
  };
  const pits = new Map<number, Pit[]>();
  const slot = (x: number, z: number) =>
    Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
  for (let i = 0; i < 620; i++) {
    const near = i % 3 === 0;
    const u = near ? -0.7 + noise(i * 3.7) * 2 : -1.6 + noise(i * 3.7) * 5;
    const d = near
      ? -0.05 - noise(i * 5.9) * 0.3
      : -0.06 - noise(i * 5.9) ** 1.4 * 1.5;
    if (Math.abs(u) < 0.045 && d > -0.075) continue;
    if (Math.hypot(u - STONE.u, d - STONE.d) < 0.05) continue;
    if (Math.abs(d - STRIP.d) < STRIP.half + 0.02 && u < STRIP.to) continue;
    const [x, z] = world(u, d);
    const pit = { x, z, r: (2.2 + 5.4 * noise(i * 9.1) ** 2.4) / 1000 };
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const key = slot(x + a * CELL, z + b * CELL);
        const list = pits.get(key);
        if (list) list.push(pit);
        else pits.set(key, [pit]);
      }
  }
  const rough = (x: number, z: number) => {
    const [u, d] = coastal(x, z);
    const s = offshore(u, d);
    const west = ramp(-0.62, -0.95, u);
    const inland = ramp(-0.07, -0.26, s);
    const broad = Math.max(0, dem(x, z) - 4) * 0.00092;
    let h = ash(s, u);
    if (s < 0) h = h * (1 - inland) + Math.max(h * 0.6, broad) * inland;
    if (d < -0.6 && dem(x, z) < 1.2 && s < 0) h = -0.012;
    const strip =
      ramp(STRIP.half + 0.085, STRIP.half + 0.045, Math.abs(d - STRIP.d)) *
      ramp(STRIP.from - 0.06, STRIP.from, u) *
      ramp(STRIP.to + 0.06, STRIP.to, u);
    if (strip > 0)
      h =
        h * (1 - strip) +
        strip *
          (STRIP.low +
            (STRIP.high - STRIP.low) *
              ((u - STRIP.from) / (STRIP.to - STRIP.from)));
    const mass = cone(u, d);
    if (west > 0)
      h =
        h * (1 - west) +
        (s > 0
          ? Math.max(-0.02, -0.06 * s)
          : Math.max(Math.min(0.0012, -0.2 * s), h * 0.5)) *
          west;
    if (mass > 0) {
      const k = 0.012;
      const e = Math.max(k - Math.abs(h - mass), 0) / k;
      h = Math.max(h, mass) + e * e * k * 0.25;
    }
    return h;
  };
  const height = (x: number, z: number) => {
    let h = rough(x, z);
    const list = pits.get(slot(x, z));
    if (list && h > 0.0026)
      for (const pit of list) {
        const v = Math.hypot(x - pit.x, z - pit.z) / pit.r;
        if (v < 1.7)
          h +=
            pit.r *
            (v < 1 ? -0.34 * (1 - v * v) + 0.12 * v ** 4 : 0) *
            ramp(0.0026, 0.0042, h);
        if (v >= 1 && v < 1.7) h += pit.r * 0.12 * (1 - (v - 1) / 0.7) ** 2;
      }
    return h;
  };
  return { height, rough };
}

function axis(
  from: number,
  to: number,
  fine: [at: number, half: number, step: number, grow: number][],
  most: number,
  scale: number
) {
  const list = [from];
  let v = from;
  while (v < to) {
    let step = most;
    for (const [at, half, tight, grow] of fine)
      step = Math.min(
        step,
        tight + Math.max(0, Math.abs(v - at) - half) * grow
      );
    v += step * scale;
    list.push(Math.min(v, to));
  }
  return Float32Array.from(list);
}

function sheet(
  us: Float32Array,
  ds: Float32Array,
  height: (x: number, z: number, u: number, d: number) => number,
  skirt = 0
) {
  const n = us.length;
  const m = ds.length;
  const position = new Float32Array(n * m * 3);
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const [x, z] = world(us[i]!, ds[j]!);
      const k = (j * n + i) * 3;
      position[k] = x;
      position[k + 1] = height(x, z, us[i]!, ds[j]!) - (x * x + z * z) / 12742;
      position[k + 2] = z;
    }
  const index = new Uint32Array((n - 1) * (m - 1) * 6);
  let o = 0;
  for (let j = 0; j < m - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      index.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], o);
      o += 6;
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.computeVertexNormals();
  if (skirt > 0)
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++)
        if (i === 0 || j === 0 || i === n - 1 || j === m - 1)
          position[(j * n + i) * 3 + 1]! -= skirt;
  return geometry;
}

export type Plot = [u: number, d: number, wide: number, deep: number];

export function islandMesh(island: Island, plots: Plot[], coarse = 1) {
  const us = axis(
    -2.2,
    7.6,
    [
      [0, 0.12, 0.003, 0.03],
      [PEAK.u, 0.46, 0.0075, 0.05],
    ],
    0.07,
    coarse
  );
  const ds = axis(
    -4.6,
    0.75,
    [
      [-0.035, 0.05, 0.0016, 0.035],
      [PEAK.d, 0.46, 0.0085, 0.05],
    ],
    0.07,
    coarse
  );
  return sheet(us, ds, (x, z, u, d) => {
    let h = island.height(x, z);
    for (const [pu, pd, wide, deep] of plots)
      if (
        Math.abs(u - pu) < wide - 0.0036 * coarse &&
        Math.abs(d - pd) < deep - 0.0036 * coarse
      )
        h -= 0.004;
    return h;
  });
}

export function plotMesh(
  [u, d, wide, deep]: Plot,
  step: number,
  height: (x: number, z: number) => number
) {
  const line = (mid: number, half: number) => {
    const n = Math.round((half * 2) / step);
    return Float32Array.from(
      { length: n + 1 },
      (_, i) => mid - half + (i / n) * half * 2
    );
  };
  return sheet(
    line(u, wide),
    line(d, deep),
    (x, z) => height(x, z) + 0.00001,
    0.003
  );
}

const SHORE = /* glsl */ `
float offshore(vec2 p, out vec2 c) {
  c = vec2(dot(p, vec2(${ALONG[0]}, ${ALONG[1]})), dot(p, vec2(${OUT[0]}, ${OUT[1]})));
  float line = c.y + 0.012 * sin(c.x * 5.1) * smoothstep(0.3, 1.0, abs(c.x));
  float round_ = length(c - vec2(${PEAK.u}, ${PEAK.d})) - ${PEAK.foot};
  float h = max(0.09 - abs(line - round_), 0.0) / 0.09;
  return min(line, round_) - h * h * 0.0225;
}
float strandAt(vec2 c, float w) {
  float m = -w * 1000.0 + 1.6 * sin(c.x * 61.0) + 0.9 * sin(c.x * 143.0 + 1.0);
  float h = m > 0.0 ? 2.1 * smoothstep(0.0, 13.0, m) + 0.03 * min(m, 13.0) : 0.11 * m;
  float rocky = w > 0.0 ? -60.0 * w : max(min(1.2, -200.0 * w), h * 0.5);
  return mix(rocky, h, smoothstep(-0.95, -0.62, c.x));
}
`;

const SWASH = /* glsl */ `
float swashAt(vec2 p, float lag) {
  vec4 n = textureLod(tNoise, vec3(p * 2.3, 0.2 + uTime * 0.004), 0.0);
  vec4 k = textureLod(tNoise, vec3(p * 13.0, 0.35 + uTime * 0.006), 0.0);
  vec4 j = textureLod(tNoise, vec3(p * 61.0, 0.8 + uTime * 0.012), 0.0);
  float a = (uTime - lag) * 1.16 + (n.b - 0.5) * 9.0;
  float s = 0.5 + 0.5 * sin(a + 0.5 * sin(a));
  return 0.06 + 0.42 * s + ((k.b - 0.5) * 0.5 + (j.b - 0.5) * 0.12) * (0.35 + 0.65 * s);
}
float swashFoam(vec2 p, float deep, float away) {
  vec4 l = textureLod(tNoise, vec3(p * 61.0 + vec2(0.0, uTime * 0.012), 0.4 + uTime * 0.02), max(log2(away * 0.001 * 61.0 * 80.0), 0.0));
  vec4 o = textureLod(tNoise, vec3(p * 330.0, 0.1 + uTime * 0.05), max(log2(away * 0.001 * 330.0 * 80.0), 0.0));
  float web = abs(l.b - 0.5) * 1.6 + abs(o.b - 0.5) * 1.3;
  float lead = smoothstep(-0.003, 0.006, deep) * smoothstep(0.06, 0.008, deep);
  float belt = smoothstep(0.02, 0.085, deep) * smoothstep(0.62, 0.12, deep) * (0.6 + 0.5 * smoothstep(0.4, 0.62, l.r));
  float a = max(lead * 0.9, belt * 0.8);
  float lace = 1.0 - smoothstep(0.03, 0.34, web - (a - 0.5) * 0.4) * 0.9;
  return a * mix(lace, 0.6, smoothstep(0.25, 1.1, away));
}
`;

const TRACKED = /* glsl */ `
#ifndef attribute
float trackedFoam(vec2 p) {
  float foam = 0.0;
  for (int i = 0; i < 12; i++) {
    vec4 b = uWakeB[i];
    if (b.z >= 0.0) continue;
    vec4 a = uWakeA[i];
    vec2 d = p - a.xy;
    float back = b.x * 0.5 - dot(d, a.zw);
    float side = dot(d, vec2(a.w, -a.z));
    if (back < -b.y || back > b.x + b.w || abs(side) > b.y * 4.0) continue;
    float away = length(cameraPosition - vec3(p.x, 0.0, p.y));
    vec4 n = textureLod(tNoise, vec3(p * 23.0, 0.3 + uTime * 0.01), 0.0);
    vec4 m = textureLod(tNoise, vec3(p * 97.0, 0.7 + uTime * 0.03), max(log2(away * 0.001 * 97.0 * 80.0), 0.0));
    vec4 o = textureLod(tNoise, vec3(p * 310.0, 0.1 + uTime * 0.06), max(log2(away * 0.001 * 310.0 * 80.0), 0.0));
    float t = back - b.x * 0.94;
    float loose = smoothstep(0.0, 0.03, t);
    float x = abs(side + (n.b - 0.5) * 0.007 * loose);
    float wide = b.y * 0.42 + max(t, 0.0) * 0.045 + (m.a - 0.5) * 0.003;
    float tail = smoothstep(wide, wide * 0.3, x) * smoothstep(0.0, 0.0012, t) * exp(-max(t, 0.0) / (b.w * 0.36)) * smoothstep(b.w, b.w * 0.55, t);
    float skirt = smoothstep(b.y * 0.95, b.y * 0.5, x + (m.a - 0.5) * 0.0016) * step(t, 0.0) * smoothstep(-b.y * 0.5, b.x * 0.2, back) * 0.7;
    float dense = max(tail, skirt) * -b.z;
    float web = m.b * 0.6 + o.b * 0.4 + (n.a - 0.5) * 0.35 * loose;
    float holes = smoothstep(0.0, 0.3, web - mix(0.56, 0.24, dense));
    foam = max(foam, smoothstep(0.02, 0.3, dense) * holes * (0.3 + 0.62 * dense));
  }
  return foam;
}
#endif
`;

export const SURF_GLSL = /* glsl */ `
${SHORE}
${SWASH}
uniform float uSurf;
uniform float uSilt;
${TRACKED}
vec4 shoreAt(vec2 p, float gap) {
  vec2 c;
  float w = offshore(p, c);
  float near = smoothstep(4.4, 3.6, c.x) * smoothstep(-1.9, -1.7, c.x);
  if (w > 0.6 || w < -0.06 || near <= 0.0 || uSurf < 0.05) return vec4(0.0, 0.0, 1.0, 0.0);
  float calm = mix(1.0, 0.16 + 0.84 * smoothstep(0.01, 0.2, w), near);
  vec4 n = textureLod(tNoise, vec3(p * 2.3, 0.2 + uTime * 0.004), 0.0);
  vec4 m = textureLod(tNoise, vec3(p * 9.0, 0.6 + uTime * 0.012), 0.0);
  float bank = smoothstep(0.11 + (n.a - 0.5) * 0.05, 0.05, w);
  float beat = w / 0.026 + uTime / 5.4 + (n.b - 0.5) * 1.6 + (m.b - 0.5) * 0.35;
  float f = fract(beat);
  float each = 0.5 + 0.5 * fract(sin(floor(beat) * 37.7) * 437.5);
  float live = bank * smoothstep(0.003, 0.02, w) * each * near;
  calm *= mix(1.0, smoothstep(-0.001, 0.016, w), near);
  float rise = smoothstep(0.0, 0.16, f) * pow(1.0 - f, 2.2) * 1.6;
  float broken = smoothstep(0.06, 0.03, w + (m.r - 0.6) * 0.03);
  float foam = live * broken * smoothstep(0.0, 0.05, f) * exp(-f * 3.0) * 1.7 * mix(0.35, 1.0, smoothstep(0.5, 0.68, n.r * 0.6 + m.g * 0.4));
  float level = w < 0.035 ? swashAt(p, 0.0) : 0.06;
  float deep = level - strandAt(c, w);
  foam = max(foam, near * smoothstep(0.024, 0.004, w) * (0.3 + 0.45 * exp(-f * 2.0)));
  float far_ = length(cameraPosition - vec3(p.x, 0.0, p.y));
  vec4 l = textureLod(tNoise, vec3(p * 47.0 + vec2(0.0, uTime * 0.01), 0.4 + uTime * 0.02), max(log2(far_ * 0.001 * 47.0 * 80.0), 0.0));
  vec4 o = textureLod(tNoise, vec3(p * 260.0, 0.1 + uTime * 0.05), max(log2(far_ * 0.001 * 260.0 * 80.0), 0.0));
  float web = abs(l.b - 0.5) * 1.5 + abs(o.b - 0.5) * 1.1;
  float lace = 1.0 - smoothstep(0.05, 0.42, web - (foam - 0.45) * 0.42) * 0.82;
  foam = min(foam, 0.92) * mix(lace, 0.62, smoothstep(0.25, 1.1, far_));
  foam = max(foam * smoothstep(0.02, 0.5, deep), deep < 0.62 ? near * swashFoam(p, deep, far_) : 0.0);
  return vec4(uSurf * live * rise * 0.0014 * smoothstep(0.03, 0.01, gap) + 0.001 * (level * smoothstep(0.03, 0.004, w) - 0.1 * smoothstep(0.3, 0.02, deep)) * near, foam, calm, (0.5 * exp(-max(w, 0.0) / 0.02) + 0.5 * smoothstep(0.4, 0.05, deep)) * near);
}
vec4 surfAt(vec2 p, float gap) {
  vec4 shoal = shoreAt(p, gap);
#ifndef attribute
  shoal.y = max(shoal.y, trackedFoam(p));
#endif
  return shoal;
}
`;

const HEAD = /* glsl */ `
uniform float uGreen;
uniform float uTrod;
uniform float uWorn;
uniform vec4 uRuts[6];
varying vec3 vUp;
float gWet;
float gFilm;
float gFoam;
float gRut;
${SHORE}
${SWASH}
float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
${RIPPLE_GLSL}
${MIRROR_GLSL}
${LAMP_HEAD}
vec4 grainAt(vec3 p, float f, float foot) {
  return textureLod(tNoise, p * f, max(log2(foot * f * 80.0) - 0.5, 0.0));
}`;

const COLOUR = /* glsl */ `
{
  vec3 q = vCine;
  float foot = max(length(dFdx(q)), length(dFdy(q)));
  foot = min(foot, 1.8 * sqrt(length(dFdx(q)) * length(dFdy(q))));
  vec2 c;
  float w = offshore(q.xz, c);
  vec3 up = normalize(vUp);
  float steep = 1.0 - up.y;
  vec4 n0 = grainAt(q, 1.1, foot);
  vec4 n1 = grainAt(q, 6.3, foot);
  vec4 n2 = grainAt(q, 31.0, foot);
  vec4 n3 = grainAt(q, 170.0, foot);
  vec4 n4 = grainAt(q, 940.0, foot);
  vec4 n5 = grainAt(q, 5200.0, foot);
  float fine = (n2.r - 0.6) * 0.45 + (n3.r - 0.6) * 0.7 + (n4.r - 0.6) * 0.8 + (n5.r - 0.6) * 0.8;
  float peak = smoothstep(0.62, 0.42, length(c - vec2(${PEAK.u}, ${PEAK.d})) + (n1.b - 0.5) * 0.09);
  peak *= 1.0 - 0.92 * smoothstep(-0.085, -0.04, w) * smoothstep(0.37, 0.45, length(c - vec2(${PEAK.u}, ${PEAK.d}))) * (1.0 - uGreen);
  float beach = smoothstep(mix(-0.17, -0.075, uGreen), mix(-0.09, -0.045, uGreen), w + (n1.b - 0.5) * 0.09) * (1.0 - peak);
  float strand = smoothstep(-0.03, -0.012, w + (n2.b - 0.5) * 0.008);
  vec3 black = vec3(0.105, 0.098, 0.092) * (0.92 + fine * 0.62 + (n1.r - 0.6) * 0.3);
  black = mix(black, vec3(0.19, 0.176, 0.158), smoothstep(0.55, 0.8, n1.b * 0.6 + n3.b * 0.4) * 0.4);
  vec3 dust = mix(vec3(0.245, 0.215, 0.165), vec3(0.155, 0.14, 0.118), clamp(n1.r * 1.4 - 0.5 + (n0.b - 0.5) * 0.8, 0.0, 1.0)) * (0.92 + fine * 0.55);
  vec3 scrub = vec3(0.105, 0.115, 0.055) * (0.8 + fine);
  float bush = smoothstep(0.62, 0.72, n2.r * 0.5 + n1.g * 0.5) * smoothstep(0.3, 0.12, steep);
  dust = mix(dust, scrub, bush * (0.35 + 0.65 * uGreen) * (1.0 - 0.6 * peak * (1.0 - uGreen)));
  float bed = sin(q.y * 900.0 + n2.b * 7.0 + n1.b * 5.0) * smoothstep(0.004, 0.0009, foot);
  vec3 rock = mix(vec3(0.225, 0.185, 0.14), vec3(0.1, 0.086, 0.074), clamp(0.5 + 0.3 * bed + (n2.r - 0.6) * 1.8 + (n3.r - 0.6) * 0.8, 0.0, 1.0));
  vec3 cone = mix(dust * vec3(0.94, 0.86, 0.8), rock, smoothstep(0.1, 0.34, steep + (n2.b - 0.5) * 0.2));
  cone *= 0.86 + 0.5 * (n1.g - 0.35);
  vec3 grass = mix(vec3(0.06, 0.1, 0.03), vec3(0.17, 0.19, 0.075), clamp(n2.b * 1.3 - 0.3 + (n3.r - 0.6) * 1.5, 0.0, 1.0)) * (0.9 + fine * 0.6);
  float grown = uGreen * smoothstep(0.62, 0.3, steep + (n2.r - 0.6) * 0.7) * smoothstep(0.3, 0.55, n1.b + 0.25);
  cone = mix(cone, grass, grown * 0.92);
  dust = mix(dust, grass, grown * smoothstep(-0.05, -0.09, w));
  float lane = smoothstep(${STRIP.half}, ${STRIP.half - 0.006}, abs(c.y - (${STRIP.d}))) * smoothstep(${STRIP.from - 0.01}, ${STRIP.from}, c.x) * smoothstep(${STRIP.to + 0.01}, ${STRIP.to}, c.x);
  dust *= 1.0 - 0.34 * smoothstep(0.16, 0.05, abs(c.y - (${STRIP.d}))) * (1.0 - uGreen);
  float ruts = 0.5 + 0.5 * sin(c.y * 1400.0 + n1.b * 6.0);
  dust = mix(dust, vec3(0.34, 0.3, 0.232) * (0.88 + fine * 0.4 - 0.12 * ruts * smoothstep(0.003, 0.0005, foot)), lane * 0.85 * (1.0 - uGreen));
  vec3 land = mix(dust, black, beach);
  land = mix(land, cone, peak);
  float tall = q.y * 1000.0;
  float shoreline = smoothstep(-0.03, -0.02, w) * smoothstep(4.4, 3.6, c.x) * smoothstep(-1.9, -1.7, c.x);
  float soak = shoreline * smoothstep(0.95, 0.5, tall + (n2.b - 0.5) * 0.5 + (n3.b - 0.5) * 0.2);
  float deep = -1.0;
  float late = -1.0;
  gFoam = 0.0;
  if (soak > 0.0) {
    deep = swashAt(q.xz, 0.0) - tall;
    late = max(deep, max(swashAt(q.xz, 0.8), swashAt(q.xz, 1.6) - 0.03) - tall);
    gFoam = swashFoam(q.xz, deep, length(cameraPosition - q));
    vec4 rest = textureLod(tNoise, vec3(q.xz * 190.0, 0.3), max(log2(foot * 190.0 * 80.0), 0.0));
    gFoam = max(gFoam, 0.5 * smoothstep(0.0, 0.05, late) * smoothstep(0.0, -0.05, deep) * smoothstep(0.1, 0.02, abs(rest.b - 0.5) + abs(n3.a - 0.5) * 0.4));
  }
  gFilm = soak * smoothstep(-0.004, 0.012, deep);
  gRut = 0.0;
  float under = 1.0;
  for (int i = 0; i < 6; i++) {
    vec4 r = uRuts[i];
    if (r.z <= 0.0) continue;
    float x = (c.x - r.x) * 1000.0;
    float z = (c.y - r.y) * 1000.0;
    float band = smoothstep(0.34, 0.2, abs(abs(x) - 1.34 + (n4.b - 0.5) * 0.1));
    gRut = max(gRut, band * smoothstep(-2.7, -2.2, z) * r.z * (1.0 - gFilm) * smoothstep(0.12, 0.5, tall));
    under *= 1.0 - 0.74 * smoothstep(2.0, 1.2, abs(x)) * smoothstep(3.9, 2.4, abs(z)) * r.z;
  }
  float cleats = 0.5 + 0.5 * sin(c.y * 1000.0 * 19.6);
  land *= under * (1.0 - gRut * (0.3 + 0.34 * cleats * smoothstep(0.00012, 0.00004, foot)));
  if (uWorn > 0.0) {
    float m = -w * 1000.0;
    float strip = smoothstep(2.0, 6.0, m) * smoothstep(120.0, 60.0, m) * uWorn;
    float wide = foot * 1000.0;
    if (strip > 0.0)
    for (int i = 0; i < 3; i++) {
      float size = i == 0 ? 19.0 : i == 1 ? 27.0 : 9.0;
      float x = c.x * 1000.0 + float(i) * 7.3 + 5.0 * sin(m * 0.035 + c.x * 21.0 + float(i) * 2.0) + (n1.b - 0.5) * 16.0;
      float id = floor(x / size);
      float r = hash1(id + float(i) * 51.0);
      float off = x - (id + 0.35 + 0.3 * r) * size;
      float reach = smoothstep(0.0, 9.0, 24.0 + 76.0 * hash1(id * 1.7 + float(i)) - m);
      float half_ = i == 2 ? 0.4 : 0.34;
      float edge = i == 2 ? abs(off) : abs(abs(off) - 1.34);
      float mark = smoothstep(half_ + max(wide, 0.12), half_ - 0.12, edge) * min(1.0, 0.9 / max(wide, 0.5));
      if (i == 2) mark *= 0.6 * smoothstep(0.35, 0.6, n4.r + 0.12);
      land *= 1.0 - 0.52 * mark * reach * strip;
    }
    vec2 field = vec2(c.x * 1000.0, m) / 21.0;
    vec2 cell = floor(field);
    if (strip > 0.0)
    for (int a = -1; a <= 1; a++)
      for (int b = -1; b <= 1; b++) {
        vec2 k = cell + vec2(float(a), float(b));
        float h = hash1(k.x * 7.1 + k.y * 131.7);
        if (h < 0.42) continue;
        vec2 mid = k + 0.5 + 0.6 * (vec2(hash1(h * 91.0), hash1(h * 57.0)) - 0.5);
        vec2 to = (field - mid) * 21.0;
        float size = 1.5 + 4.2 * hash1(h * 33.0) * hash1(h * 71.0) + 0.6;
        float v = length(to) / size + (n3.b - 0.5) * 0.5;
        float ray = 0.6 + 0.4 * sin(atan(to.y, to.x) * 9.0 + h * 40.0);
        land *= 1.0 - strip * 0.62 * smoothstep(1.0, 0.45, v);
        land *= 1.0 - strip * 0.3 * ray * smoothstep(2.9, 1.2, v) * smoothstep(1.15, 1.4, v);
        land = mix(land, vec3(0.3, 0.275, 0.24), strip * 0.42 * smoothstep(0.75, 1.0, v) * smoothstep(1.4, 1.05, v));
      }
  }
  land = mix(land, vec3(0.034, 0.033, 0.034) * (0.9 + fine * 0.4), soak * (1.0 - 0.5 * peak));
  float tumble = smoothstep(0.7, 0.8, n4.g * 0.7 + n5.r * 0.3) * smoothstep(0.00012, 0.00003, foot);
  land = mix(land, vec3(0.26, 0.24, 0.21), tumble * beach * 0.4 * (1.0 - soak));
  gWet = max(gFilm, soak * smoothstep(-0.03, 0.06, late + (n3.b - 0.5) * 0.08) * 0.75);
  diffuseColor.rgb = max(land, 0.004);
}`;

const NORMAL = /* glsl */ `
{
  vec3 q = vCine;
  float foot = max(length(dFdx(q)), length(dFdy(q)));
  vec3 up = normalize(vUp);
  vec4 a = grainAt(q, 24.0, foot);
  vec4 b = grainAt(q, 150.0, foot);
  vec4 e = grainAt(q, 1150.0, foot);
  vec4 g = grainAt(q, 5600.0, foot);
  float k = 1.0 - 0.8 * gWet;
  vec2 bump = (a.ba - 0.5) * 0.24 + (b.ba - 0.5) * 0.62 + ((e.ba - 0.5) * (0.6 + 0.9 * uTrod) + (g.ba - 0.5) * 0.7) * smoothstep(0.0002, 0.00004, foot);
  bump += vec2(${OUT[0]}, ${OUT[1]}) * gRut * 0.55 * cos(dot(q.xz, vec2(${OUT[0]}, ${OUT[1]})) * 1000.0 * 19.6) * smoothstep(0.00012, 0.00004, foot);
  up = normalize(up + vec3(bump.x, 0.0, bump.y) * k);
  normal = normalize((viewMatrix * vec4(up, 0.0)).xyz);
}`;

const LIGHT = /* glsl */ `
{
  vec3 toEye = normalize(cameraPosition - vCine);
  if (gWet > 0.003) {
    vec2 q = vCine.xz;
    float mid = sqrt(max(length(dFdx(q)) * length(dFdy(q)), 1e-14));
    float gust;
    vec2 slope = ripples(q, mid, gust) * 0.12;
    vec3 wn = normalize(vec3(slope.x, 1.0, slope.y));
    vec3 bounce = reflect(-toEye, wn);
    bounce.y = abs(bounce.y) + 0.03;
    bounce = normalize(bounce);
    float fres = min(0.03 + 0.97 * pow(1.0 - max(dot(toEye, wn), 0.0), 5.0), mix(0.34, 0.5, gFilm));
    vec3 sky_ = mix(cineSky(bounce), uHorizon * 0.8, 0.35);
    vec3 seen = mix(sky_ * 0.8, mirrored(sky_, vCine, slope), 0.22);
    seen += uSunColor * pow(max(dot(bounce, uSunDir), 0.0), 220.0) * 1.2 * cineSun;
    outgoingLight = mix(outgoingLight, seen, fres * gWet);
  }
  if (gFoam > 0.0) {
    vec3 ambient_ = uZenith * 0.62 + uHorizon * 0.42;
    vec3 white = vec3(0.84, 0.88, 0.89) * (ambient_ * 0.72 + uSunColor * 0.27 * max(uSunDir.y, 0.0) * cineSun);
    outgoingLight = mix(outgoingLight, white, smoothstep(0.08, 0.75, gFoam + 0.06) * 0.93);
  }
}
${LAMP_GLSL}`;

export function groundwork(stage: CineStage, mirror: Mirror) {
  const uniforms = {
    uGreen: { value: 0 },
    uTrod: { value: 1 },
    uWorn: { value: 0 },
    uRuts: { value: Array.from({ length: 6 }, () => new Vector4()) },
    ...LAMPS,
    ...mirror.uniforms,
  };
  const material = lit(
    stage.env,
    new MeshLambertMaterial({ color: 0xffffff }),
    {
      key: "iwo-ground",
      uniforms,
      vertexHead: "varying vec3 vUp;",
      vertex: "vUp = normal;",
      fragmentHead: HEAD,
      color: COLOUR,
      emissive: NORMAL,
      light: LIGHT,
    }
  );
  const land = (geometry: BufferGeometry) => {
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    stage.scene.add(mesh);
    return mesh;
  };
  return { land, uniforms };
}
