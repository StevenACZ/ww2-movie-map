import {
  type BufferGeometry,
  CanvasTexture,
  type DataTexture,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";
import { type Env, lit } from "./env";
import { type Mirror, MIRROR_GLSL } from "./mirror";
import type { Relief } from "./relief";
import { noise, ramp } from "./shots";
import { RIPPLE_GLSL } from "./wash";

const ALONG: [number, number] = [0.9317, 0.3633];
const OUT: [number, number] = [0.3633, -0.9317];
const START = 0.22;
export const TIDE = 0.33;
export const INLAND = Math.atan2(-OUT[0], -OUT[1]);
export const EASTWARD = Math.atan2(ALONG[0], ALONG[1]);
export const LAWN = { u: 1.15, d: -0.46, wide: 0.24, deep: 0.085, y: 0.0505 };

export const RESORT = 0.2;

export const PLACE = {
  omaha: 0,
  canal: 1,
  marsh: 2,
  resort: 3,
  dunes: 4,
} as const;
export const CANAL = 0.0165;

function bend(u: number) {
  if (u < 0) {
    const v = Math.max(u, -4.7);
    return 0.05 + 0.055 * v * v + (u - v) * -0.517;
  }
  const v = Math.min(u, 4.7);
  return 0.05 + 0.0035 * v * v * v + (u - v) * 0.232;
}

export function coastal(x: number, z: number): [u: number, d: number] {
  const s = x * OUT[0] + (z - START) * OUT[1];
  const u = x * ALONG[0] + (z - START) * ALONG[1];
  return [u, s - bend(u)];
}

export function onShore(u: number, d: number): [x: number, z: number] {
  const s = d + bend(u);
  return [ALONG[0] * u + OUT[0] * s, START + ALONG[1] * u + OUT[1] * s];
}

export function sand(d: number) {
  return Math.max(-9, Math.min(4.6, 3.6 * (1 - d / TIDE))) / 1000;
}

export function strand(d: number) {
  return (
    Math.max(-9, Math.min(4.6, 3.6 * (1 - (d - RESORT) / (TIDE - RESORT)))) /
    1000
  );
}

export function dune(u: number, d: number) {
  const band =
    ramp(-0.02, -0.075, d) * ramp(-0.44, -0.24, d) * ramp(-0.62, -0.4, u);
  if (band <= 0) return sand(d);
  const crest =
    3.6 +
    2.3 * Math.sin(u * 43 + 1.7 * Math.sin(u * 17) + d * 20) +
    1.8 * Math.sin(d * 63 + 2 * Math.sin(u * 29)) +
    1.1 * Math.sin(u * 97 - d * 71);
  return sand(d) + (band * crest) / 1000;
}

const DUNE_GLSL = /* glsl */ `
float duneAt(vec2 c) {
  float band = smoothstep(-0.02, -0.075, c.y) * smoothstep(-0.44, -0.24, c.y) * smoothstep(-0.62, -0.4, c.x);
  return band * (3.6 + 2.3 * sin(c.x * 43.0 + 1.7 * sin(c.x * 17.0) + c.y * 20.0) + 1.8 * sin(c.y * 63.0 + 2.0 * sin(c.x * 29.0)) + 1.1 * sin(c.x * 97.0 - c.y * 71.0)) * 0.001;
}
`;

export function bluff(relief: Relief) {
  return (x: number, z: number, dem = relief.height(x, z)) => {
    const [u, d] = coastal(x, z);
    const near = ramp(5.6, 4.6, Math.abs(u));
    const k = ramp(-0.1, -0.018, d) * near;
    let h = dem > 0.0004 ? dem : d > 0 ? -0.009 : 0.0006;
    h = h * (1 - k) + sand(d) * k;
    const edge = Math.max(
      Math.abs(u - LAWN.u) - LAWN.wide,
      Math.abs(d - LAWN.d) - LAWN.deep
    );
    const lawn = ramp(0.07, 0.022, edge);
    return h * (1 - lawn) + LAWN.y * lawn;
  };
}

const CELLS = 20;
const TILE = 3.2;

export class Quilt {
  readonly texture: CanvasTexture;
  readonly hedges: [ax: number, az: number, bx: number, bz: number][] = [];

  constructor(size: number) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const pen = canvas.getContext("2d")!;
    const cell = TILE / CELLS;
    const k = size / TILE;
    const corner = (i: number, j: number): [number, number] => {
      const a = ((i % CELLS) + CELLS) % CELLS;
      const b = ((j % CELLS) + CELLS) % CELLS;
      return [
        (i + (noise(a * 7.1 + b * 13.7) - 0.5) * 0.72) * cell,
        (j + (noise(a * 3.3 + b * 5.9 + 40) - 0.5) * 0.72) * cell,
      ];
    };
    const crops = [
      "#5d7437",
      "#6a7f3d",
      "#566c33",
      "#74843f",
      "#8d8a50",
      "#9a9257",
      "#7b6a4d",
      "#4d6630",
    ];
    for (let j = -1; j <= CELLS; j++)
      for (let i = -1; i <= CELLS; i++) {
        const a = ((i % CELLS) + CELLS) % CELLS;
        const b = ((j % CELLS) + CELLS) % CELLS;
        const pick = noise(a * 11.3 + b * 3.7 + 9);
        pen.beginPath();
        for (const [n, [x, z]] of [
          corner(i, j),
          corner(i + 1, j),
          corner(i + 1, j + 1),
          corner(i, j + 1),
        ].entries())
          if (n) pen.lineTo(x * k, z * k);
          else pen.moveTo(x * k, z * k);
        pen.closePath();
        pen.fillStyle = crops[Math.floor(pick * crops.length)]!;
        pen.fill();
      }
    const stroke = (width: number, style: string, lanes: boolean) => {
      pen.lineWidth = width * k;
      pen.strokeStyle = style;
      for (let j = -1; j <= CELLS; j++)
        for (let i = -1; i <= CELLS; i++)
          for (const [di, dj] of [
            [1, 0],
            [0, 1],
          ] as const) {
            const a = ((i % CELLS) + CELLS) % CELLS;
            const b = ((j % CELLS) + CELLS) % CELLS;
            const lane = noise(a * 5.7 + b * 9.1 + di * 31) > 0.82;
            if (lanes && !lane) continue;
            const from = corner(i, j);
            const to = corner(i + di, j + dj);
            pen.beginPath();
            pen.moveTo(from[0] * k, from[1] * k);
            pen.lineTo(to[0] * k, to[1] * k);
            pen.stroke();
            if (!lanes && !lane && i >= 0 && j >= 0 && i < CELLS && j < CELLS)
              this.hedges.push([
                from[0] - TILE / 2,
                from[1] - TILE / 2,
                to[0] - TILE / 2,
                to[1] - TILE / 2,
              ]);
          }
    };
    stroke(0.0095, "#26351a", false);
    stroke(0.0055, "#8b7f66", true);
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.flipY = false;
    this.texture.wrapS = this.texture.wrapT = RepeatWrapping;
    this.texture.anisotropy = 8;
  }

  *walk(step: number, seed: number): Generator<[number, number, number]> {
    let i = seed;
    for (const [ax, az, bx, bz] of this.hedges) {
      const count = Math.floor(Math.hypot(bx - ax, bz - az) / step);
      for (let n = 0; n < count; n++) {
        const u = (n + noise(i * 3.1)) / count;
        i++;
        yield [ax + (bx - ax) * u, az + (bz - az) * u, noise(i * 7.7)];
      }
    }
  }
}

export const SHORE_GLSL = /* glsl */ `
vec2 coastal(vec2 p) {
  vec2 q = p - vec2(0.0, ${START});
  float u = dot(q, vec2(${ALONG[0]}, ${ALONG[1]}));
  float s = dot(q, vec2(${OUT[0]}, ${OUT[1]}));
  float v = clamp(u, -4.7, 4.7);
  float c = 0.05 + (v < 0.0 ? 0.055 * v * v - (u - v) * 0.517 : 0.0035 * v * v * v + (u - v) * 0.232);
  return vec2(u, s - c);
}
`;

export const SURF_GLSL = /* glsl */ `
${SHORE_GLSL}
uniform float uSurf;
uniform float uSilt;
vec4 surfAt(vec2 p, float gap) {
  if (uSurf < 0.05) return vec4(0.0, 0.0, 1.0, uSilt);
  vec2 c = coastal(p);
  float w = c.y - ${TIDE};
  float near = smoothstep(6.5, 5.5, abs(c.x));
  if (w > 0.9 || near <= 0.0) return vec4(0.0, 0.0, 1.0, uSilt);
  float calm = mix(1.0, 0.09 + 0.91 * smoothstep(0.02, 0.55, w), near);
  vec4 n = textureLod(tNoise, vec3(p * 1.7, 0.2 + uTime * 0.004), 0.0);
  vec4 m = textureLod(tNoise, vec3(p * 7.0, 0.6 + uTime * 0.012), 0.0);
  float bank = smoothstep(0.29 + (n.a - 0.5) * 0.12, 0.12, w);
  float beat = w / 0.037 + uTime / 6.2 + (n.b - 0.5) * 2.4 + (m.b - 0.5) * 0.35;
  float f = fract(beat);
  float each = 0.45 + 0.55 * fract(sin(floor(beat) * 37.7) * 437.5);
  float live = bank * smoothstep(-0.012, 0.06, w) * each * near;
  float rise = smoothstep(0.0, 0.13, f) * pow(1.0 - f, 2.4) * 1.5;
  float broken = smoothstep(0.2, 0.1, w + (m.r - 0.6) * 0.09);
  float foam = live * broken * smoothstep(0.0, 0.05, f) * exp(-f * 3.4) * 1.5 * mix(0.35, 1.0, smoothstep(0.5, 0.68, n.r * 0.65 + m.g * 0.35)) * min(1.0, uSurf);
  foam = max(foam, near * smoothstep(0.075, 0.0, w) * (0.35 + 0.65 * exp(-f * 2.2)) * mix(0.5, 1.0, smoothstep(0.018, 0.0, w)));
  return vec4(uSurf * live * rise * 0.00125 * smoothstep(0.03, 0.01, gap), foam, calm, exp(-max(w, 0.0) / 0.07) * near);
}
`;

const HEAD = /* glsl */ `
uniform sampler2D tWorld;
uniform sampler2D tQuilt;
uniform float uPlace;
uniform float uLawn;
uniform float uWind;
float gWater;
float gWet;
vec3 gBump;
${SHORE_GLSL}
${DUNE_GLSL}
${RIPPLE_GLSL}
${MIRROR_GLSL}
vec4 grainAt(vec2 p, float f, float foot, float slice) {
  return textureLod(tNoise, vec3(p * f, slice), max(log2(foot * f * 80.0) - 0.5, 0.0));
}`;

const COLOUR = /* glsl */ `
{
  vec2 gp = vCine.xz;
  float foot = min(max(length(dFdx(gp)), length(dFdy(gp))), 1.6 * sqrt(length(dFdx(gp)) * length(dFdy(gp))));
  vec4 n0 = grainAt(gp, 0.23, foot, 0.3);
  vec4 n1 = grainAt(gp, 1.3, foot, 0.7);
  vec4 n2 = grainAt(gp, 7.1, foot, 0.1);
  vec4 n3 = grainAt(gp, 41.0, foot, 0.5);
  vec4 n4 = grainAt(gp, 233.0, foot, 0.8);
  vec4 n5 = grainAt(gp, 1310.0, foot, 0.2);
  vec4 n6 = grainAt(gp, 6100.0, foot, 0.45);
  float fine = (n3.r - 0.6) * 0.5 + (n4.r - 0.6) * 0.75 + (n5.r - 0.6) * 0.8 + (n6.r - 0.6) * 0.7;
  vec3 field = texture2D(tQuilt, gp / ${TILE} + 0.5).rgb;
  float hedge = smoothstep(0.085, 0.045, dot(field, vec3(0.3, 0.6, 0.1)));
  if (uPlace > 3.5) field = mix(field, vec3(0.115, 0.135, 0.062), 0.2 + 0.4 * smoothstep(0.0006, 0.004, foot));
  field *= 0.78 + 0.36 * n1.b + 0.3 * n0.b + (n2.r - 0.6) * 0.7 + fine * 0.8;
  vec3 land = field;
  gWater = 0.0;
  gWet = 0.0;
  gBump = vec3(0.0, 0.0, 0.0);
  float rough = 0.5;
  if (uPlace > 0.5 && uPlace < 2.5) {
    if (uPlace < 1.5) {
      float x = gp.x + (n2.b - 0.5) * 0.002;
      gWater = smoothstep(${CANAL} + 0.0004, ${CANAL} - 0.0002, abs(x));
      float bank = smoothstep(0.03, 0.02, abs(x));
      land = mix(land, vec3(0.2, 0.19, 0.12) * (0.8 + fine), bank * 0.7);
      float path = smoothstep(0.0022, 0.0014, abs(abs(x) - 0.0235));
      float road = smoothstep(0.0052, 0.0042, abs(gp.y + (n2.a - 0.5) * 0.001)) * step(0.02, abs(gp.x));
      land = mix(land, vec3(0.34, 0.31, 0.25) * (0.85 + fine * 0.6), max(path * 0.8, road));
      float river = gp.x - 0.52 - 0.09 * sin(gp.y * 3.1) - 0.05 * sin(gp.y * 7.3 + 1.0);
      gWater = max(gWater, smoothstep(0.027, 0.0262, abs(river)));
    } else {
      float level = n0.b * 0.62 + n1.b * 0.42 + (n2.b - 0.5) * 0.14 + (n3.r - 0.6) * 0.05;
      gWater = smoothstep(0.7, 0.66, level + hedge * 0.12) * (1.0 - hedge * smoothstep(0.004, 0.0015, foot));
      land = mix(land, vec3(0.15, 0.17, 0.08) * (0.9 + fine), smoothstep(0.8, 0.68, level) * 0.75);
      float reeds = smoothstep(0.62, 0.72, n3.r) * smoothstep(0.6, 0.67, level) * gWater;
      gWater *= 1.0 - reeds * 0.85;
    }
    land = mix(vec3(dot(land, vec3(0.3, 0.6, 0.1))), land, 0.3) * vec3(0.86, 0.98, 1.08);
  } else {
    vec2 c = coastal(gp);
    bool resort = uPlace > 2.5 && uPlace < 3.5;
    bool dunes = uPlace > 3.5;
    if (resort) c.y = (c.y - ${RESORT}) * (c.y > ${RESORT} ? ${TIDE / (TIDE - RESORT)} : 1.0);
    float near = smoothstep(5.6, 4.8, abs(c.x));
    vec4 world = texture2D(tWorld, gp / 52.0 + 0.5);
    vec2 slope = (world.ba - 0.502) * 2.0 * step(uPlace, 0.5);
    float edge = c.y + (n2.b - 0.5) * 0.016 + (n3.b - 0.5) * 0.005;
    float beach = smoothstep(-0.04, -0.029, edge) * near;
    float brow = smoothstep(-0.42, -0.24, c.y + (n1.b - 0.5) * 0.14) * near * step(uPlace, 0.5);
    brow = max(brow, smoothstep(0.1, 0.2, length(slope)));
    vec3 scrub = mix(vec3(0.05, 0.08, 0.025), vec3(0.24, 0.24, 0.1), clamp(n2.b * 1.5 - 0.35 + (n3.r - 0.6) * 1.4 + (n4.r - 0.6) * 0.6, 0.0, 1.0));
    scrub = mix(scrub, vec3(0.38, 0.32, 0.2) * (0.9 + fine), smoothstep(0.62, 0.76, n1.r * 0.5 + n2.g * 0.5) * 0.65);
    land = mix(land, scrub * (0.62 + 0.75 * world.g), brow);
    gBump.xz = -slope * 1.1 + (n3.ba - 0.5) * 0.7 + (n4.ba - 0.5) * 0.5;
    if (dunes) {
      const float e = 0.0016;
      float rise = duneAt(c);
      vec2 g = vec2(duneAt(c + vec2(e, 0.0)) - rise, duneAt(c + vec2(0.0, e)) - rise) / e;
      gBump.xz -= g.x * vec2(${ALONG[0]}, ${ALONG[1]}) + g.y * vec2(${OUT[0]}, ${OUT[1]});
      float tuft = smoothstep(0.5, 0.68, n3.r * 0.5 + n2.b * 0.3 + n4.r * 0.3 + rise * 14.0);
      vec3 pale = vec3(0.5, 0.42, 0.29) * (0.86 + fine * 0.5);
      vec3 marram = vec3(0.17, 0.19, 0.085) * (0.75 + fine + 0.5 * n4.g);
      land = mix(land, mix(pale, marram, tuft), smoothstep(-0.42, -0.3, c.y + (n1.b - 0.5) * 0.1) * near * smoothstep(-0.7, -0.45, c.x));
      land = mix(land, vec3(0.27, 0.255, 0.23) * (0.9 + fine * 0.5), smoothstep(-0.45, -0.7, c.x) * smoothstep(-0.13, -0.11, c.y) * near);
    }
    if (resort) {
      float street = smoothstep(-0.0665, -0.064, c.y) * smoothstep(-0.0405, -0.043, c.y);
      vec3 turf = vec3(0.19, 0.23, 0.09) * (0.8 + fine + 0.4 * n2.b);
      land = mix(land, turf, smoothstep(-0.2, -0.12, c.y));
      land = mix(land, vec3(0.3, 0.285, 0.25) * (0.9 + fine * 0.5), street);
    }
    if (beach > 0.0) {
      vec2 lie = vec2(c.x, c.y + ((n1.a - 0.5) * 0.05 + (n2.a - 0.5) * 0.03) * step(2.5, uPlace));
      vec4 run = grainAt(vec2(lie.x * 2.1, lie.y * 13.0), 1.0, foot * 13.0, 0.35);
      vec4 rib = grainAt(vec2(lie.x * 55.0, lie.y * 260.0), 1.0, foot * 260.0, 0.65);
      float down = clamp(c.y / ${TIDE}, 0.0, 1.0);
      vec3 dry = vec3(0.47, 0.385, 0.255);
      vec3 damp = vec3(0.225, 0.18, 0.122);
      float soak = smoothstep(0.16, 0.62, down + (run.b - 0.5) * 0.5 + (n2.b - 0.5) * 0.12);
      vec3 grit = mix(dry, damp, soak) * (0.9 + 0.22 * (n2.r - 0.6) + fine * 0.42 + (rib.r - 0.6) * (uPlace > 2.5 ? 0.2 : 0.42));
      float comb = sin(gp.x * 5200.0 - gp.y * 14600.0 + (n2.b - 0.5) * 60.0 + (n3.b - 0.5) * 9.0 + (n4.b - 0.5) * 2.0);
      comb *= smoothstep(0.00012, 0.00003, foot) * smoothstep(0.42, 0.62, n3.a * 0.6 + n2.a * 0.4) * smoothstep(0.1, 0.4, down);
      grit *= 1.0 + 0.13 * comb + ((n5.r - 0.6) * 0.5 + (n6.r - 0.6) * 0.6 + (n4.g - 0.5) * 0.4) * smoothstep(0.00012, 0.00002, foot);
      grit = mix(grit, vec3(0.62, 0.58, 0.5), smoothstep(0.7, 0.8, n5.g * 0.7 + n6.r * 0.3) * smoothstep(0.00006, 0.00002, foot) * 0.6);
      float stones = smoothstep(0.012, -0.004, edge) * smoothstep(-0.045, -0.03, edge) * (dunes ? 0.0 : 1.0);
      grit = mix(grit, mix(vec3(0.16, 0.155, 0.15), vec3(0.46, 0.44, 0.4), clamp(n4.r * 1.7 - 0.6 + (n5.r - 0.6), 0.0, 1.0)), stones * 0.85);
      float wrack = smoothstep(0.004, 0.0, abs(c.y - 0.05 - (n1.b - 0.5) * 0.03 - (n3.b - 0.5) * 0.004)) * smoothstep(0.5, 0.75, n3.r);
      grit = mix(grit, vec3(0.05, 0.045, 0.03), wrack * 0.7);
      land = mix(land, grit, beach);
      float pool = smoothstep(0.56, 0.68, run.b + (n3.r - 0.6) * 0.12) * smoothstep(0.24, 0.5, down) * (1.0 - smoothstep(0.93, 1.0, down) * 0.4) * (uPlace > 2.5 ? 0.45 : 1.0);
      gWet = beach * clamp(soak * 0.32 + pool + smoothstep(0.86, 1.02, down) * 0.8, 0.0, 1.0);
      land *= 1.0 - 0.25 * gWet;
      gBump = mix(gBump, vec3((rib.b - 0.5) * 0.5 + (n4.b - 0.5) * 0.35, 0.0, (rib.a - 0.5) * 0.5 + (n4.a - 0.5) * 0.35 + comb * 0.1) * (1.0 - pool), beach);
    }
    if (uLawn > 0.5) {
      float inside = smoothstep(0.03, 0.018, max(abs(c.x - ${LAWN.u}) - ${LAWN.wide}, abs(c.y + ${-LAWN.d}) - ${LAWN.deep}));
      float mown = smoothstep(-0.25, 0.25, sin(c.y * 1650.0 + (n3.b - 0.5) * 0.7));
      vec3 turf = mix(vec3(0.075, 0.118, 0.034), vec3(0.108, 0.16, 0.048), mown) * (0.82 + 0.3 * n2.b + fine * 0.75);
      land = mix(land, turf, inside);
      gBump = mix(gBump, vec3((n5.b - 0.5) * 0.7, 0.0, (n5.a - 0.5) * 0.7), inside);
    }
  }
  diffuseColor.rgb = mix(max(land, 0.0), vec3(0.02, 0.035, 0.035), gWater);
}`;

const NORMAL = /* glsl */ `
{
  vec2 gp = vCine.xz;
  float foot = max(length(dFdx(gp)), length(dFdy(gp)));
  if (uPlace > 0.5 && uPlace < 2.5) {
    vec4 b = grainAt(gp, 37.0, foot, 0.4);
    vec4 c = grainAt(gp, 310.0, foot, 0.1);
    gBump = vec3((b.b - 0.5) + (c.b - 0.5), 0.0, (b.a - 0.5) + (c.a - 0.5)) * 0.8;
  }
  normal = normalize((viewMatrix * vec4(normalize(vec3(gBump.x * (1.0 - gWater), 1.0, gBump.z * (1.0 - gWater))), 0.0)).xyz);
}`;

const LIGHT = /* glsl */ `
{
  float shine = max(gWater, gWet);
  if (shine > 0.002) {
    vec3 toEye = normalize(cameraPosition - vCine);
    vec2 q = vCine.xz;
    vec2 dx = dFdx(q);
    vec2 dy = dFdy(q);
    float wide = max(length(dx), length(dy));
    float foot = sqrt(max(length(dx) * length(dy), 1e-14));
    float gust;
    vec2 slope = ripples(q, foot, gust) * uWind;
    float rough = smoothstep(0.0008, 0.02, wide);
    slope = mix(gBump.xz * 0.1, slope, step(0.001, gWater));
    vec3 wn = normalize(vec3(slope.x, 1.0, slope.y));
    vec3 bounce = reflect(-toEye, wn);
    bounce.y = abs(bounce.y) + 0.03 + 0.1 * rough;
    bounce = normalize(bounce);
    float fres = 0.02 + 0.98 * pow(1.0 - max(dot(toEye, wn), 0.0), 5.0);
    fres = min(fres, 0.78);
    vec3 seen = mirrored(cineSky(bounce), vCine, slope);
    float gl = max(dot(bounce, uSunDir), 0.0);
    seen += uSunColor * (pow(gl, 60.0) * 0.35 * rough + pow(gl, 300.0) * 1.3 + pow(gl, 1400.0) * 7.0 * (1.0 - rough)) * cineSun;
    vec3 bd = uBurstPos - vCine;
    seen += uBurstLight * pow(max(dot(bounce, normalize(bd)), 0.0), 70.0) * 0.6;
    vec3 body = vec3(0.014, 0.024, 0.022) * (uZenith * 0.7 + uHorizon * 0.5 + uSunColor * 0.12 * cineSun);
    outgoingLight = mix(outgoingLight, body, gWater);
    outgoingLight = mix(outgoingLight, seen, fres * shine);
  }
}`;

export function createCoast(
  env: Env,
  world: DataTexture,
  quilt: Quilt,
  mirror: Mirror
) {
  const uniforms = {
    tWorld: { value: world },
    tQuilt: { value: quilt.texture },
    uPlace: { value: 0 },
    uLawn: { value: 0 },
    uWind: { value: 1 },
    ...mirror.uniforms,
  };
  const material = lit(env, new MeshLambertMaterial({ color: 0xffffff }), {
    key: "coast",
    uniforms,
    fragmentHead: HEAD,
    color: COLOUR,
    emissive: NORMAL,
    light: LIGHT,
  });
  const land = (geometry: BufferGeometry) => {
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  };
  return { land, uniforms };
}
