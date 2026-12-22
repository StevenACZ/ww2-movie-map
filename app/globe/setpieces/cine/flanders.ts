import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from "three";
import { type Inject, lit } from "./env";
import { noise, ramp } from "./shots";
import type { CineStage } from "./stage";

const LON = 70.36;
const LAT = 111.2;
const HOME: [number, number] = [2.86167, 50.77583];
const FIRED: [lon: number, lat: number, radius: number][] = [
  [2.86167, 50.77583, 38],
  [2.86389, 50.77972, 36],
  [2.86583, 50.78306, 32],
  [2.865, 50.77111, 35],
  [2.86444, 50.77056, 33],
  [2.86722, 50.7725, 31],
  [2.86556, 50.78833, 33],
  [2.86556, 50.78944, 33],
  [2.86944, 50.79722, 28],
  [2.86778, 50.79694, 16],
  [2.86806, 50.79806, 21],
  [2.89194, 50.80889, 27],
  [2.92889, 50.82389, 29],
  [2.92861, 50.82222, 40],
  [2.87692, 50.764, 30],
  [2.90389, 50.74861, 28],
  [2.90472, 50.7475, 32],
  [2.9125, 50.74333, 30],
  [2.91306, 50.74167, 35],
];

export interface MineSite {
  x: number;
  z: number;
  r: number;
}

export const MINES: MineSite[] = FIRED.map(([lon, lat, r]) => ({
  x: (lon - HOME[0]) * LON,
  z: (HOME[1] - lat) * LAT,
  r: r / 1000,
}));

function bend(z: number) {
  const c = Math.max(-7, Math.min(6, z));
  const slope = 0.4114 * c + 0.212;
  return { x: 0.2057 * c * c + 0.212 * c + slope * (z - c), slope };
}

export function beyond(x: number, z: number) {
  const { x: front, slope } = bend(z);
  return (x - front) / Math.hypot(1, slope);
}

function swell(x: number, z: number) {
  const d = beyond(x, z);
  const rise = ramp(-0.5, 0.85, d);
  const crest =
    rise * (0.062 + 0.012 * Math.sin(2.1 * z + 1) + 0.008 * Math.sin(4.3 * z)) -
    0.034 * ramp(1.5, 4.5, d);
  return (
    crest +
    0.0042 * Math.sin(x * 1.7 + z * 0.6) +
    0.0035 * Math.sin(z * 1.3 - x * 0.5 + 1.2) +
    0.0016 * Math.sin(x * 6.1 + 2) * Math.cos(z * 5.3)
  );
}

const BASE = swell(0, 0) + 0.0033;

export function lay(x: number, z: number) {
  return swell(x, z) - BASE - (x * x + z * z) / 12742;
}

export function battered(d: number) {
  return ramp(1.7, 0.75, Math.abs(d - 0.12));
}

const TILE = 0.256;
const N = 1024;
const TURN = [Math.cos(0.64), Math.sin(0.64)] as const;
const WIDE = 3.1;

export interface Mud {
  texture: DataTexture;
  at(x: number, z: number): number;
}

export function churn(): Mud {
  const h = new Float32Array(N * N);
  const cell = (TILE * 1000) / N;
  const stamp = (
    cx: number,
    cz: number,
    r: number,
    deep: number,
    keep: number
  ) => {
    const reach = Math.ceil((r * 1.75) / cell);
    for (let j = -reach; j <= reach; j++)
      for (let i = -reach; i <= reach; i++) {
        const u = (Math.hypot(i, j) * cell) / r;
        if (u > 1.75) continue;
        const k = ((cz + j) & (N - 1)) * N + ((cx + i) & (N - 1));
        const bowl = u < 1 ? deep * (u * u - 1) : 0;
        const lip = 0.34 * deep * Math.exp(-(((u - 1.08) / 0.24) ** 2));
        h[k] = h[k]! * (keep + (1 - keep) * ramp(0.75, 1.3, u)) + bowl + lip;
      }
  };
  for (let i = 0; i < 2100; i++) {
    const r = 1.1 + 5.6 * noise(i * 3.7 + 1) ** 3.2;
    stamp(
      Math.floor(noise(i * 1.31) * N),
      Math.floor(noise(i * 2.17 + 5) * N),
      r,
      r * (0.3 + 0.16 * noise(i * 5.1)),
      0.25
    );
  }
  for (let i = 0; i < 9000; i++) {
    const r = 0.3 + 0.7 * noise(i * 4.3 + 2) ** 2;
    stamp(
      Math.floor(noise(i * 1.93 + 3) * N),
      Math.floor(noise(i * 2.71 + 9) * N),
      r,
      -0.26 * r * noise(i * 6.1),
      1
    );
  }
  const data = new Uint8Array(N * N * 4);
  const get = (i: number, j: number) => h[(j & (N - 1)) * N + (i & (N - 1))]!;
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = (j * N + i) * 4;
      const own = get(i, j);
      const around =
        (get(i + 6, j) + get(i - 6, j) + get(i, j + 6) + get(i, j - 6)) / 4;
      data[k] = byte(128 + ((get(i + 1, j) - get(i - 1, j)) / (2 * cell)) * 84);
      data[k + 1] = byte(
        128 + ((get(i, j + 1) - get(i, j - 1)) / (2 * cell)) * 84
      );
      data[k + 2] = byte(170 + own * 60);
      data[k + 3] = byte(128 + (own - around) * 130);
    }
  const texture = new DataTexture(data, N, N, RGBAFormat, UnsignedByteType);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  const one = (x: number, z: number) => {
    const u = (x / TILE) * N - 0.5;
    const v = (z / TILE) * N - 0.5;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fx = u - i;
    const fz = v - j;
    return (
      (get(i, j) * (1 - fx) + get(i + 1, j) * fx) * (1 - fz) +
      (get(i, j + 1) * (1 - fx) + get(i + 1, j + 1) * fx) * fz
    );
  };
  return {
    texture,
    at: (x, z) =>
      (one(x, z) +
        1.5 *
          one(
            (x * TURN[0] + z * TURN[1]) / WIDE,
            (z * TURN[0] - x * TURN[1]) / WIDE
          )) /
      1000,
  };
}

export function mineDepth(r: number, from: number) {
  const u = from / r;
  if (u > 2.6) return 0;
  const bowl = u < 1 ? -0.32 * (1 - u * u) ** 0.82 : 0;
  return r * (bowl + 0.115 * Math.exp(-(((u - 1.13) / 0.27) ** 2)));
}

export interface Plot {
  x: number;
  z: number;
  first?: number;
  reach?: number;
  mined?: boolean;
  calm?: number;
  shape?(x: number, z: number, h: number): number;
}

export function floorOf(mud: Mud, plot: Plot) {
  const { mined = false, calm = 0, shape } = plot;
  return (x: number, z: number, fine = 1) => {
    let h = lay(x, z);
    let rough = battered(beyond(x, z)) * (1 - calm) * fine;
    if (mined)
      for (const mine of MINES) {
        const away = Math.hypot(x - mine.x, z - mine.z);
        if (away > mine.r * 2.6) continue;
        h += mineDepth(mine.r, away);
        rough *= 0.35 + 0.65 * ramp(1, 2.4, away / mine.r);
      }
    if (rough > 0.01) h += mud.at(x, z) * rough;
    return shape ? shape(x, z, h) : h;
  };
}

const GROUND: Inject = {
  key: "flanders",
  vertexHead: "attribute vec4 aLand; varying vec4 vLand;",
  vertex: "vLand = aLand;",
  fragmentHead: /* glsl */ `
varying vec4 vLand;
uniform sampler2D tMud;
uniform float uGreen;
uniform float uWet;
float gFoot;
float gPool;
vec2 gSlope;
vec4 clay(vec2 p, float rate, float layer) {
  return textureLod(tNoise, vec3(p * rate, layer), max(0.0, log2(max(gFoot, 1e-9) * 80.0 * rate) - 1.5));
}
float ditch(float d, float at, float s, float wide) {
  float zig = 0.0035 * smoothstep(0.35, 0.5, abs(fract(s * 26.0) - 0.5)) + 0.02 * sin(s * 5.1 + at * 40.0) + 0.012 * sin(s * 13.0 + at * 9.0);
  float a = abs(d - at - zig);
  return smoothstep(wide * 2.6 + gFoot, wide, a) - 1.7 * smoothstep(wide * 0.55 + gFoot * 0.6, wide * 0.3, a) * smoothstep(0.004, 0.0008, gFoot);
}`,
  color: /* glsl */ `
gFoot = length(fwidth(vCine.xz));
{
  vec2 gp = vCine.xz;
  vec4 a = texture2D(tMud, gp / 0.256);
  vec2 q = vec2(gp.x * 0.80210 + gp.y * 0.59720, gp.y * 0.80210 - gp.x * 0.59720) / 0.7936;
  vec4 b = texture2D(tMud, q);
  vec2 sb = (b.rg - 0.502) * 3.04;
  sb = vec2(sb.x * 0.80210 - sb.y * 0.59720, sb.y * 0.80210 + sb.x * 0.59720);
  float war = vLand.y;
  float fresh = vLand.z;
  gSlope = ((a.rg - 0.502) * 3.04 + sb * 0.5) * war;
  float low = (a.b - 0.667) * 4.25 + (b.b - 0.667) * 6.4;
  float cavity = (a.a - 0.502) * 1.96 + (b.a - 0.502) * 1.2;
  vec4 n0 = clay(gp, 0.21, 0.31);
  vec4 n1 = clay(gp, 1.9, 0.72);
  vec4 n2 = clay(gp, 17.0, 0.13);
  vec4 n3 = clay(gp, 160.0, 0.52);
  vec4 n4 = clay(gp, 1400.0, 0.9);
  float k2 = smoothstep(0.02, 0.004, gFoot);
  float k3 = smoothstep(0.0016, 0.0004, gFoot);
  float k4 = smoothstep(0.00018, 0.00004, gFoot);
  float tone = clamp(0.45 + (n1.b - 0.5) * 0.5 + (n2.r - 0.6) * 0.5 * k2 + (n3.r - 0.6) * 0.55 * k3 + (n4.r - 0.6) * 0.6 * k4 + cavity * 0.32, 0.0, 1.0);
  vec3 mud = mix(vec3(0.115, 0.083, 0.055), vec3(0.34, 0.268, 0.185), tone);
  mud *= 1.0 - 0.3 * smoothstep(-0.2, -2.2, low) * war;
  vec3 blue = mix(vec3(0.15, 0.135, 0.115), vec3(0.42, 0.375, 0.305), clamp(tone + (n2.b - 0.5) * 0.5, 0.0, 1.0));
  mud = mix(mud, blue, fresh * smoothstep(0.25, 0.7, n1.r * 0.5 + n2.b * 0.4 + fresh * 0.35));
  vec2 plot = vec2(gp.x * 0.93 + gp.y * 0.36, gp.y * 0.93 - gp.x * 0.36) / vec2(0.21, 0.13);
  plot.x += floor(plot.y) * 0.37;
  float pick = fract(sin(dot(floor(plot), vec2(127.1, 311.7))) * 43758.5);
  vec2 edge = min(fract(plot), 1.0 - fract(plot)) * vec2(0.21, 0.13);
  float hedge = smoothstep(0.004 + gFoot, 0.0015, min(edge.x, edge.y) + (n2.b - 0.5) * 0.003);
  vec3 crop = pick < 0.35 ? vec3(0.125, 0.17, 0.05) : pick < 0.6 ? vec3(0.185, 0.21, 0.075) : pick < 0.82 ? vec3(0.27, 0.25, 0.115) : vec3(0.2, 0.15, 0.095);
  crop *= 0.75 + 0.5 * n2.r * k2 + 0.3 * (1.0 - k2);
  crop = mix(crop, vec3(0.045, 0.07, 0.025), hedge * 0.9);
  float weeds = smoothstep(0.5, 0.72, n2.b * 0.5 + n1.r * 0.55 + (0.62 - war) * 1.4);
  vec3 land = mix(mix(mud, vec3(0.15, 0.17, 0.065) * (0.6 + 0.8 * n3.r), weeds * 0.55 * (1.0 - fresh)), crop, smoothstep(0.35, 0.02, war));
  vec3 turf = mix(vec3(0.1, 0.15, 0.04), vec3(0.24, 0.29, 0.1), clamp(n3.r * 0.8 * k3 + n2.b * 0.7 + (n4.r - 0.5) * 0.9 * k4 - 0.15, 0.0, 1.0));
  land = mix(land, mix(turf, crop, smoothstep(0.075, 0.1, length(gp))), uGreen);
  float d = vLand.x;
  float dug = 0.0;
  for (int i = 0; i < 6; i++) {
    float at = i < 3 ? 0.03 + float(i) * 0.17 : -0.36 - float(i - 3) * 0.19;
    dug += ditch(d, at, gp.y, 0.0021);
  }
  dug += 0.7 * ditch(gp.y + 0.05 * sin(d * 7.0), floor(gp.y / 0.31) * 0.31 + 0.15, d, 0.0016) * step(abs(d), 0.75);
  dug *= (1.0 - uGreen) * vLand.w * smoothstep(0.1, 0.5, war) * (1.0 - fresh);
  land = mix(land, vec3(0.39, 0.325, 0.235) * (0.7 + 0.5 * n2.r), clamp(dug, 0.0, 1.0) * 0.62);
  land *= 1.0 - 0.82 * clamp(-dug, 0.0, 1.0);
  gPool = uWet * war * (1.0 - fresh) * smoothstep(-1.5, -1.8, low + (n1.b - 0.5) * 2.4) * smoothstep(0.01, 0.002, gFoot);
  land = mix(land, vec3(0.05, 0.045, 0.035), gPool);
  diffuseColor.rgb = land;
}`,
  emissive: /* glsl */ `
{
  vec3 up = inverseTransformDirection(normal, viewMatrix);
  vec4 b2 = clay(vCine.xz, 52.0, 0.6);
  vec4 b3 = clay(vCine.xz, 420.0, 0.4);
  vec4 b4 = clay(vCine.xz, 3000.0, 0.8);
  float f2 = smoothstep(0.005, 0.0012, gFoot);
  float f3 = smoothstep(0.0005, 0.0001, gFoot);
  float f4 = smoothstep(0.00006, 0.000012, gFoot);
  vec2 lumps = (b2.ba - 0.5) * 0.65 * f2 + (b3.ba - 0.5) * 0.6 * f3 + (b4.ba - 0.5) * 0.5 * f4;
  up.xz += (lumps * mix(1.0, 0.45, uGreen) - gSlope) * (1.0 - gPool) * up.y;
  up = normalize(mix(up, vec3(0.0, 1.0, 0.0), gPool * 0.96));
  normal = normalize((viewMatrix * vec4(up, 0.0)).xyz);
}`,
  light: /* glsl */ `
{
  float shine = max(gPool, 0.09 * uWet * (1.0 - uGreen));
  if (shine > 0.002) {
    vec3 toEye = normalize(cameraPosition - vCine);
    vec3 bounce = reflect(-toEye, cineNormal);
    bounce.y = abs(bounce.y);
    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(toEye, cineNormal), 0.0), 5.0);
    vec3 seen = cineSky(bounce) + uSunColor * pow(max(dot(bounce, uSunDir), 0.0), 180.0) * 5.0;
    vec3 bd = uBurstPos - vCine;
    seen += uBurstLight * pow(max(dot(bounce, normalize(bd)), 0.0), 24.0) * 0.5 / (0.05 + dot(bd, bd));
    outgoingLight = mix(outgoingLight, outgoingLight * (1.0 - fres) + seen * fres, shine);
  }
}`,
};

export class Land {
  readonly uniforms;
  private readonly material;
  private readonly plots: { mesh: Mesh; floor: ReturnType<typeof floorOf> }[] =
    [];

  constructor(
    private readonly stage: CineStage,
    readonly mud: Mud,
    private readonly cells = 260
  ) {
    this.uniforms = {
      tMud: { value: stage.keep(mud.texture) },
      uGreen: { value: 0 },
      uWet: { value: 1 },
    };
    this.material = lit(
      stage.env,
      new MeshLambertMaterial({ color: 0xffffff }),
      { ...GROUND, uniforms: this.uniforms }
    );
  }

  add(plot: Plot) {
    const { first = 0.0004, reach = 16, mined = false } = plot;
    const floor = floorOf(this.mud, plot);
    const half = this.cells / 2;
    const n = this.cells + 1;
    let growth = 1.05;
    for (let i = 0; i < 40; i++)
      growth = ((reach / first) * (growth - 1) + 1) ** (1 / half);
    const step = new Float32Array(n);
    const wide = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const k = Math.abs(i - half);
      step[i] =
        (Math.sign(i - half) * first * (growth ** k - 1)) / (growth - 1);
      wide[i] = first * growth ** k;
    }
    const position = new Float32Array(n * n * 3);
    const normal = new Float32Array(n * n * 3);
    const land = new Float32Array(n * n * 4);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        const x = plot.x + step[i]!;
        const z = plot.z + step[j]!;
        const cell = Math.max(wide[i]!, wide[j]!);
        const fine = ramp(0.007, 0.0016, cell);
        position[k * 3] = x;
        position[k * 3 + 1] = floor(x, z, fine);
        position[k * 3 + 2] = z;
        const e = Math.max(0.002, cell);
        const y0 = floor(x, z, 0);
        const nx = (y0 - floor(x + e, z, 0)) / e;
        const nz = (y0 - floor(x, z + e, 0)) / e;
        const l = Math.hypot(nx, 1, nz);
        normal[k * 3] = nx / l;
        normal[k * 3 + 1] = 1 / l;
        normal[k * 3 + 2] = nz / l;
        const d = beyond(x, z);
        let fresh = 0;
        if (mined)
          for (const mine of MINES) {
            const away = Math.hypot(x - mine.x, z - mine.z) / mine.r;
            if (away < 3.4)
              fresh = Math.max(
                fresh,
                1 -
                  ramp(
                    1.35,
                    2.4 + noise(Math.round(Math.atan2(z, x) * 9)) * 0.9,
                    away
                  )
              );
          }
        land.set(
          [d, battered(d) * (1 - (plot.calm ?? 0)), fresh, plot.calm ? 0 : 1],
          k * 4
        );
      }
    const index = new Uint32Array(this.cells * this.cells * 6);
    let o = 0;
    for (let j = 0; j < this.cells; j++)
      for (let i = 0; i < this.cells; i++) {
        const a = j * n + i;
        index.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], o);
        o += 6;
      }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(position, 3));
    geometry.setAttribute("normal", new BufferAttribute(normal, 3));
    geometry.setAttribute("aLand", new BufferAttribute(land, 4));
    geometry.setIndex(new BufferAttribute(index, 1));
    const mesh = new Mesh(geometry, this.material);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.stage.scene.add(mesh);
    this.plots.push({ mesh, floor });
    const find = (d: number) => {
      const k =
        Math.log(1 + (Math.abs(d) * (growth - 1)) / first) / Math.log(growth);
      const at = half + Math.sign(d) * k;
      const i = Math.max(0, Math.min(this.cells - 1, Math.floor(at)));
      return [
        i,
        Math.max(0, Math.min(1, (d - step[i]!) / (step[i + 1]! - step[i]!))),
      ] as const;
    };
    return (x: number, z: number) => {
      const [i, u] = find(x - plot.x);
      const [j, v] = find(z - plot.z);
      const y = (a: number, b: number) =>
        position[((j + b) * n + i + a) * 3 + 1]!;
      const p = y(1, 0);
      const q = y(0, 1);
      return u + v < 1
        ? y(0, 0) * (1 - u - v) + p * u + q * v
        : y(1, 1) * (u + v - 1) + p * (1 - v) + q * (1 - u);
    };
  }

  show(index: number) {
    this.plots.forEach(({ mesh }, i) => {
      mesh.visible = i === index;
    });
  }
}
