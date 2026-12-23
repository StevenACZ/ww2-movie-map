import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DataUtils,
  DoubleSide,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  MeshLambertMaterial,
  RGBAFormat,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import { type Inject, lit } from "./env";
import type { P3 } from "./mason";
import { noise, ramp } from "./shots";
import type { CineStage } from "./stage";

const TAU = Math.PI * 2;
const { toHalfFloat } = DataUtils;

function value(x: number, z: number) {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const u = x - i;
  const v = z - j;
  const s = u * u * (3 - 2 * u);
  const r = v * v * (3 - 2 * v);
  const at = (a: number, b: number) => noise(a * 17.31 + b * 71.7);
  return (
    (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - r) +
    (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * r
  );
}

export function swell(x: number, z: number) {
  const far = Math.hypot(x, z);
  return (
    0.0105 * Math.sin(x * 4.1 + 0.6) * Math.cos(z * 3.3 - 0.4) +
    0.006 * Math.sin(x * 9.7 + z * 6.1) +
    0.0016 * (value(x * 31, z * 31) - 0.5) +
    0.05 * ramp(1.2, 5, far) * (value(x * 0.9 + 5, z * 0.9) - 0.35)
  );
}

export interface Ditch {
  from: readonly [number, number];
  to: readonly [number, number];
  deep: number;
  wide: number;
}

export interface Hole {
  x: number;
  z: number;
  r: number;
  at?: number;
}

export interface Lane {
  from: number;
  to: number;
  half: number;
  track: number;
  at(t: number): readonly [x: number, z: number, yaw: number];
}

export interface Plot {
  x: number;
  z: number;
  span: number;
  crops(x: number, z: number): readonly [wheat: number, sun: number];
  lanes?: readonly Lane[];
  holes?: readonly Hole[];
  ditch?: Ditch;
  first?: number;
}

const TILE = 512;
const NEVER = 990;

function ditchAt(ditch: Ditch, x: number, z: number) {
  const [ax, az] = ditch.from;
  const [bx, bz] = ditch.to;
  const l = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / l;
  const uz = (bz - az) / l;
  const along = (x - ax) * ux + (z - az) * uz;
  const across = (x - ax) * uz - (z - az) * ux;
  const open = ramp(0, 0.006, along) * ramp(l, l - 0.006, along);
  const d = Math.abs(across + 0.0007 * Math.sin(along * 210));
  const cut = 1 - ramp(ditch.wide * 0.34, ditch.wide * 0.5, d);
  const bank =
    ramp(ditch.wide * 0.5, ditch.wide * 0.62, d) *
    (1 - ramp(ditch.wide * 0.7, ditch.wide * 1.25, d));
  return { cut: cut * open, bank: bank * open };
}

export function floorOf(plot: Plot) {
  return (x: number, z: number) => {
    let y = swell(x, z);
    if (plot.ditch) {
      const { cut, bank } = ditchAt(plot.ditch, x, z);
      y += bank * 0.0007 - cut * plot.ditch.deep;
    }
    for (const hole of plot.holes ?? []) {
      const d = Math.hypot(x - hole.x, z - hole.z) / hole.r;
      if (d < 1.7)
        y +=
          hole.r * (d < 1 ? -0.42 * (1 - d * d) : 0) +
          hole.r * 0.13 * Math.exp(-(((d - 1.08) / 0.2) ** 2));
    }
    return y;
  };
}

const SCAR = /* glsl */ `
uniform sampler2D tScar;
uniform vec4 uTile;
vec4 scar(vec2 p) {
  vec2 uv = (p - uTile.xy) / uTile.z + 0.5;
  vec2 e = abs(uv - 0.5);
  vec4 s = textureLod(tScar, uv, 0.0);
  float inside = step(max(e.x, e.y), 0.498);
  s.y *= inside * smoothstep(s.x, s.x + 0.12, uTime);
  s.zw *= inside;
  return s;
}
`;

const GROUND: Inject = {
  key: "kursk-ground",
  vertexHead: "attribute vec4 aField; varying vec4 vField;",
  vertex: "vField = aField;",
  fragmentHead: /* glsl */ `
varying vec4 vField;
uniform float uWet;
uniform float uBare;
uniform vec3 uWheat;
uniform vec3 uCrown;
${SCAR}
float gGrain;
vec4 soil(vec2 p, float rate, float layer, float foot) {
  return textureLod(tNoise, vec3(p * rate, layer), max(0.0, log2(max(foot, 1e-9) * 80.0 * rate) - 1.5));
}`,
  color: /* glsl */ `
{
  vec2 p = vCine.xz;
  float foot = length(fwidth(p));
  vec4 n0 = soil(p, 0.9, 0.31, foot);
  vec4 n1 = soil(p, 7.0, 0.72, foot);
  vec4 n2 = soil(p, 60.0, 0.13, foot);
  vec4 n3 = soil(p, 520.0, 0.52, foot);
  vec4 n4 = soil(p, 2600.0, 0.9, foot);
  float k3 = smoothstep(0.0011, 0.0003, foot);
  float k4 = smoothstep(0.0003, 0.00006, foot);
  float tone = clamp(0.5 + (n1.b - 0.5) * 0.35 + (n2.r - 0.6) * 0.5 + (n3.r - 0.6) * 0.7 * k3 + (n4.r - 0.6) * 0.7 * k4, 0.0, 1.0);
  vec3 earth = mix(vec3(0.045, 0.034, 0.025), vec3(0.2, 0.152, 0.1), tone);
  float straw = smoothstep(0.52, 0.7, n4.b * 0.55 + n3.g * 0.5) * k3;
  vec4 mark = scar(p);
  float crushed = mark.y;
  float torn = mark.z;
  float wheat = vField.x;
  float sun = vField.y;
  float dug = max(vField.z, uBare);
  vec3 grass = mix(vec3(0.115, 0.112, 0.048), vec3(0.32, 0.275, 0.135), clamp(n2.r * 0.8 + n1.b * 0.55 - 0.2 + (n3.r - 0.6) * 0.8 * k3, 0.0, 1.0));
  float rows = 0.5 + 0.5 * cos(p.x * 9000.0) * smoothstep(0.0003, 0.00008, foot);
  vec3 ripe = uWheat * (0.72 + 0.5 * n2.b + 0.16 * n0.b) * mix(1.0, 0.45, smoothstep(0.012, 0.003, foot) * (1.0 - vField.w));
  ripe *= 0.9 + 0.2 * n1.b;
  vec3 bloom = mix(vec3(0.085, 0.11, 0.035), uCrown, smoothstep(0.42, 0.72, n3.r * 0.4 * k3 + n2.b * 0.35 + 0.3) * 0.62) * (0.8 + 0.4 * n1.b);
  bloom = mix(bloom, vec3(0.05, 0.055, 0.024), smoothstep(0.004, 0.001, foot) * (1.0 - vField.w) * 0.75);
  vec3 land = mix(grass, ripe, smoothstep(0.35, 0.65, wheat + (n2.b - 0.5) * 0.3));
  land = mix(land, bloom, smoothstep(0.35, 0.65, sun + (n2.b - 0.5) * 0.3));
  vec3 mashed = mix(earth * 1.15, uWheat * 0.72 * (0.7 + 0.6 * n4.r), clamp(wheat * 0.75 * (0.45 + straw), 0.0, 0.8));
  mashed = mix(mashed, vec3(0.1, 0.11, 0.045) * (0.7 + 0.6 * n3.r), sun * 0.45 * n2.b);
  land = mix(land, mashed, crushed);
  land = mix(land, earth * 1.1, clamp(torn, 0.0, 1.0));
  land = mix(land, earth * vec3(1.3, 1.2, 1.1) + vec3(0.03, 0.022, 0.014), dug);
  land = mix(land, vec3(0.017, 0.015, 0.014) * (0.6 + 0.9 * n3.b), clamp(mark.w, 0.0, 1.0) * 0.93);
  land *= mix(1.0, 0.55, uWet);
  gGrain = max(max(crushed, torn), dug);
  diffuseColor.rgb = land;
}`,
  emissive: /* glsl */ `
{
  vec3 up = inverseTransformDirection(normal, viewMatrix);
  float foot = length(fwidth(vCine.xz));
  vec4 b3 = soil(vCine.xz, 480.0, 0.4, foot);
  vec4 b4 = soil(vCine.xz, 2300.0, 0.8, foot);
  float f3 = smoothstep(0.0006, 0.00015, foot);
  float f4 = smoothstep(0.00012, 0.00003, foot);
  up.xz += ((b3.ba - 0.5) * 0.75 * f3 + (b4.ba - 0.5) * 0.6 * f4) * (0.35 + 0.65 * gGrain);
  normal = normalize((viewMatrix * vec4(normalize(up), 0.0)).xyz);
}`,
  light: /* glsl */ `
if (uWet > 0.01) {
  vec3 toEye = normalize(cameraPosition - vCine);
  vec3 bounce = reflect(-toEye, cineNormal);
  bounce.y = abs(bounce.y);
  float fres = 0.03 + 0.7 * pow(1.0 - max(dot(toEye, cineNormal), 0.0), 5.0);
  outgoingLight += cineSky(bounce) * fres * uWet * (0.25 + 0.75 * gGrain);
}`,
};

interface Ground {
  mesh: Mesh;
  scar: DataTexture;
  heights: DataTexture;
  tile: Vector4;
}

class Sheet {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly colour: number[] = [];
  private readonly bend: number[] = [];
  private readonly tone = new Color();

  tri(a: P3, b: P3, c: P3, n: P3, low: number, high: number, top: number) {
    for (const p of [a, b, c]) {
      this.position.push(...p);
      this.normal.push(...n);
      this.tone
        .set(low)
        .lerp(TINT.set(high), Math.max(0, Math.min(1, p[1] / top)));
      this.colour.push(this.tone.r, this.tone.g, this.tone.b);
      this.bend.push(p[1]);
    }
  }

  quad(
    a: P3,
    b: P3,
    c: P3,
    d: P3,
    n: P3,
    low: number,
    high: number,
    top: number
  ) {
    this.tri(a, b, c, n, low, high, top);
    this.tri(a, c, d, n, low, high, top);
  }

  build() {
    const geometry = new InstancedBufferGeometry();
    for (const [name, data] of [
      ["position", this.position],
      ["normal", this.normal],
      ["color", this.colour],
    ] as const)
      geometry.setAttribute(
        name,
        new BufferAttribute(new Float32Array(data), 3)
      );
    return geometry;
  }
}

const TINT = new Color();

function wheatTuft(seed: number, stalks: number, spread: number, wide = 1) {
  const sheet = new Sheet();
  for (let i = 0; i < stalks; i++) {
    const r = (k: number) => noise(seed * 9.1 + i * 4.7 + k * 1.93);
    const x = (r(0) - 0.5) * spread;
    const z = (r(1) - 0.5) * spread;
    const h = 0.78 + 0.2 * r(2);
    const a = r(3) * TAU;
    const lean = 0.05 + 0.09 * r(4);
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const w = 0.0032 * wide;
    const sx = -dz * w;
    const sz = dx * w;
    const neck: P3 = [x + dx * lean, h, z + dz * lean];
    const n: P3 = [dx * 0.35, 0.92, dz * 0.35];
    sheet.quad(
      [x - sx, 0, z - sz],
      [x + sx, 0, z + sz],
      [neck[0] + sx * 0.7, neck[1], neck[2] + sz * 0.7],
      [neck[0] - sx * 0.7, neck[1], neck[2] - sz * 0.7],
      n,
      0x8a7740,
      0xd9bd74,
      0.8
    );
    const head = 0.095 + 0.03 * r(5);
    const droop = 0.045 + 0.05 * r(6);
    const tip: P3 = [
      neck[0] + dx * droop,
      neck[1] + head * 0.82,
      neck[2] + dz * droop,
    ];
    const q = 0.0064 * wide;
    for (let k = 0; k < (wide > 1.5 ? 2 : 3); k++) {
      const v = a + k * (wide > 1.5 ? 1.57 : 1.05);
      const ux = Math.cos(v) * q;
      const uz = Math.sin(v) * q;
      const belly: P3 = [
        (neck[0] + tip[0]) / 2,
        (neck[1] + tip[1]) / 2 + 0.006,
        (neck[2] + tip[2]) / 2,
      ];
      sheet.quad(
        neck,
        [belly[0] + ux, belly[1], belly[2] + uz],
        tip,
        [belly[0] - ux, belly[1], belly[2] - uz],
        n,
        k % 2 ? 0xa8854a : 0x8f6f38,
        0xe6cd8c,
        1.02
      );
    }
    const awns = wide > 1.5 ? 1 : 4;
    for (let k = 0; k < awns; k++) {
      const b = a + (k - (awns - 1) / 2) * 0.55;
      const root = 0.02 + 0.018 * k;
      const w2 = 0.0011 * wide;
      sheet.tri(
        [
          neck[0] - Math.sin(b) * w2,
          neck[1] + root,
          neck[2] + Math.cos(b) * w2,
        ],
        [
          neck[0] + Math.sin(b) * w2,
          neck[1] + root,
          neck[2] - Math.cos(b) * w2,
        ],
        [
          tip[0] + Math.cos(b) * (0.03 + 0.012 * k),
          tip[1] + 0.07,
          tip[2] + Math.sin(b) * (0.03 + 0.012 * k),
        ],
        n,
        0xb8944a,
        0xecd79a,
        1.1
      );
    }
    if (i % 2 === 0) {
      const b = r(7) * TAU;
      const lx = Math.cos(b);
      const lz = Math.sin(b);
      const at = 0.3 + 0.3 * r(8);
      const px = x + dx * lean * 0.3;
      const pz = z + dz * lean * 0.3;
      const v = 0.0075 * wide;
      const out: P3 = [px + lx * 0.13, at + 0.1, pz + lz * 0.13];
      const end: P3 = [px + lx * 0.24, at - 0.02, pz + lz * 0.24];
      sheet.quad(
        [px, at, pz],
        [out[0] - lz * v, out[1], out[2] + lx * v],
        end,
        [out[0] + lz * v, out[1], out[2] - lx * v],
        [lx * 0.3, 0.9, lz * 0.3],
        0x6d602c,
        0xa58e47,
        0.8
      );
    }
  }
  return sheet.build();
}

const LEAF_LOW = 0x34401f;
const LEAF_HIGH = 0x6c7f3f;
const LEAF: [along: number, half: number, drop: number][] = [
  [0, 0.12, 0],
  [0.06, 0.72, 0.16],
  [0.22, 1, 0.22],
  [0.45, 0.86, 0.2],
  [0.7, 0.5, 0.14],
  [0.88, 0.2, 0.06],
  [1, 0.01, 0],
];

function sunflower(seed: number, fine: boolean, wide = 1) {
  const sheet = new Sheet();
  const r = (k: number) => noise(seed * 5.3 + k * 2.17);
  const h = 1.5 + 0.18 * r(0);
  const w = 0.016 * wide;
  const top = 1.8;
  for (const [ax, az] of [
    [w, 0],
    [0, w],
  ] as const)
    sheet.quad(
      [-ax, 0, -az],
      [ax, 0, az],
      [ax * 0.7, h, az * 0.7 + 0.03],
      [-ax * 0.7, h, -az * 0.7 + 0.03],
      [0.2, 0.7, 0.7],
      0x4b5a26,
      0x7f9140,
      top
    );
  const leaves = fine ? 11 : 5;
  for (let i = 0; i < leaves; i++) {
    const a = i * 2.4 + seed;
    const at = 0.3 + (i / leaves) * (h - 0.45);
    const long =
      (fine ? 0.34 : 0.42) * (1.1 - 0.35 * (i / leaves)) * wide ** 0.5;
    const half = long * 0.42;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const root: P3 = [cx * 0.02, at, cz * 0.02];
    const stalk: P3 = [cx * 0.1, at + 0.05, cz * 0.1];
    const mid: P3 = [
      cx * (0.1 + long * 0.45),
      at + 0.06,
      cz * (0.1 + long * 0.45),
    ];
    const tip: P3 = [cx * (0.1 + long), at - 0.1, cz * (0.1 + long)];
    const left: P3 = [mid[0] - cz * half, mid[1] - 0.045, mid[2] + cx * half];
    const right: P3 = [mid[0] + cz * half, mid[1] - 0.045, mid[2] - cx * half];
    const n1: P3 = [-cz * 0.3 + cx * 0.15, 0.94, cx * 0.3 + cz * 0.15];
    const n2: P3 = [cz * 0.3 + cx * 0.15, 0.94, -cx * 0.3 + cz * 0.15];
    if (fine) {
      sheet.quad(
        root,
        [root[0], root[1] + 0.012, root[2]],
        [stalk[0], stalk[1] + 0.012, stalk[2]],
        stalk,
        [cz, 0.5, -cx],
        LEAF_LOW,
        LEAF_HIGH,
        top
      );
      const rows = LEAF.map(([u, half2, drop]) => {
        const d = 0.1 + long * u;
        const y = at + 0.05 + 0.05 * Math.sin(u * 3) - 0.2 * u * u;
        const o = half * half2 * (0.92 + 0.16 * r(i * 3 + u * 9));
        return [
          [cx * d, y, cz * d],
          [cx * d - cz * o, y - drop * half, cz * d + cx * o],
          [cx * d + cz * o, y - drop * half * 1.2, cz * d - cx * o],
        ] as [P3, P3, P3];
      });
      for (let k = 0; k < rows.length - 1; k++) {
        const p = rows[k]!;
        const q = rows[k + 1]!;
        sheet.quad(p[0], p[1], q[1], q[0], n1, LEAF_LOW, LEAF_HIGH, top);
        sheet.quad(p[0], q[0], q[2], p[2], n2, LEAF_LOW, LEAF_HIGH, top);
      }
      continue;
    }
    sheet.tri(stalk, left, mid, n1, LEAF_LOW, LEAF_HIGH, top);
    sheet.tri(left, tip, mid, n1, LEAF_LOW, LEAF_HIGH, top);
    sheet.tri(stalk, mid, right, n2, LEAF_LOW, LEAF_HIGH, top);
    sheet.tri(mid, tip, right, n2, LEAF_LOW, LEAF_HIGH, top);
  }
  const tilt = 0.34 + 0.3 * r(1);
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const face = (x: number, y: number, z: number): P3 => [
    x,
    h + 0.03 + y * c - z * s,
    0.075 + z * c + y * s,
  ];
  const front: P3 = [0, 0.35 - s * 0.6, c];
  const size = (0.082 + 0.025 * r(2)) * wide ** 0.6;
  const sides = fine ? 14 : 7;
  const spot = (a: number, d: number, z = 0) =>
    face(Math.cos(a) * d, Math.sin(a) * d, z);
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * TAU;
    const b = ((i + 1) / sides) * TAU;
    sheet.tri(
      spot(a, size * 0.55, 0.016),
      spot(b, size * 0.55, 0.016),
      face(0, 0, 0.004),
      front,
      0x241309,
      0x3a2411,
      top
    );
    sheet.quad(
      spot(a, size, 0.006),
      spot(b, size, 0.006),
      spot(b, size * 0.55, 0.016),
      spot(a, size * 0.55, 0.016),
      front,
      0x4a2c0e,
      0x6b430f,
      top
    );
  }
  const rings = fine ? 2 : 1;
  const petals = fine ? 17 : 9;
  for (let k = 0; k < rings; k++)
    for (let i = 0; i < petals; i++) {
      const a = ((i + k * 0.5) / petals) * TAU + r(i + 5) * 0.12;
      const long = size * (0.95 + 0.25 * r(i + 9 + k * 20));
      const half = (TAU / petals) * 0.62;
      const lift = 0.012 + 0.03 * r(i + 31) - k * 0.012;
      const inn = spot(a, size * 0.93, 0.004 - k * 0.004);
      const l = spot(a - half * 0.62, size + long * 0.45, lift);
      const rr = spot(a + half * 0.62, size + long * 0.45, lift);
      const tip = spot(a, size + long, lift * 0.4);
      sheet.quad(
        inn,
        l,
        tip,
        rr,
        front,
        0xd58a0c,
        k ? 0xd9950f : 0xf0b71c,
        top
      );
    }
  if (fine)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      sheet.tri(
        spot(a - 0.4, size * 0.9, -0.01),
        spot(a + 0.4, size * 0.9, -0.01),
        spot(a, size * 1.5, -0.03),
        [0, 0.3, -0.9],
        0x4a5f22,
        0x6c8433,
        top
      );
    }
  return sheet.build();
}

function weed(seed: number, count: number) {
  const sheet = new Sheet();
  for (let i = 0; i < count; i++) {
    const r = (k: number) => noise(seed * 3.7 + i * 6.1 + k * 1.37);
    const a = r(0) * TAU;
    const d = 0.16 * Math.sqrt(r(1));
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const h = 0.16 + 0.34 * r(2) ** 1.6;
    const b = r(3) * TAU;
    const lean = h * (0.3 + 0.5 * r(4));
    const w = 0.0065;
    const n: P3 = [Math.cos(b) * 0.3, 0.92, Math.sin(b) * 0.3];
    const mx = x + Math.cos(b) * lean * 0.35;
    const mz = z + Math.sin(b) * lean * 0.35;
    const sx = -Math.sin(b) * w;
    const sz = Math.cos(b) * w;
    sheet.quad(
      [x - sx, 0, z - sz],
      [x + sx, 0, z + sz],
      [mx + sx * 0.8, h * 0.62, mz + sz * 0.8],
      [mx - sx * 0.8, h * 0.62, mz - sz * 0.8],
      n,
      0x5a5a30,
      0xa79c5c,
      0.42
    );
    sheet.tri(
      [mx - sx * 0.8, h * 0.62, mz - sz * 0.8],
      [mx + sx * 0.8, h * 0.62, mz + sz * 0.8],
      [x + Math.cos(b) * lean, h, z + Math.sin(b) * lean],
      n,
      0x5a5a30,
      0xc2b27a,
      0.42
    );
  }
  return sheet.build();
}

const CROP: Inject = {
  key: "kursk-crop",
  vertexHead: /* glsl */ `
attribute vec4 aSeat;
uniform sampler2D tHeight;
uniform vec3 uAnchor;
uniform vec3 uRing;
uniform vec3 uHole2;
uniform vec4 uKind;
uniform vec4 uGust;
uniform vec4 uBlow;
uniform float uFace;
varying float vHigh;
varying float vTone;
${SCAR}
float cropTurn;
vec3 cropAt;
float cropSize;
float cropDown;
vec2 cropBend;
void seat() {
  vec2 p = uAnchor.xy + mod(aSeat.xy * uRing.x - uAnchor.xy + uRing.x * 0.5, uRing.x) - uRing.x * 0.5;
  vec2 uv = (p - uTile.xy) / uTile.z + 0.5;
  vec4 h = textureLod(tHeight, uv, 0.0);
  float inside = step(max(abs(uv.x - 0.5), abs(uv.y - 0.5)), 0.497);
  float grow = uKind.x * h.y + uKind.y * h.z + uKind.z * (1.0 - max(h.y, h.z)) * (1.0 - h.w);
  float far = length(p - uAnchor.xy);
  float keep = step(fract(aSeat.w * 7.13), grow) * inside;
  keep *= smoothstep(uRing.y, uRing.y * 0.86, far) * (uRing.z > 0.0 ? smoothstep(uRing.z * 0.84, uRing.z, length(p - uHole2.xy)) : 1.0);
  vec4 mark = scar(p);
  float burn = mark.w;
  cropDown = clamp(max(mark.y, mark.z * 1.3), 0.0, 1.0);
  keep *= smoothstep(0.00035, 0.0007, distance(vec3(p.x, h.x + 0.0009, p.y), cameraPosition));
  keep *= step(burn, 0.55 + 0.3 * aSeat.w) * step(mark.z, 0.75);
  cropSize = keep * (0.86 + 0.28 * fract(aSeat.w * 3.7));
  cropAt = vec3(p.x, h.x, p.y);
  cropTurn = uFace > -10.0 ? uFace + (aSeat.z - 0.5) * 0.9 : aSeat.z * 6.2832;
  float wave = sin(p.x * uGust.x + p.y * uGust.y - uTime * uGust.z) * 0.55 + sin(p.x * uGust.x * 2.7 - p.y * uGust.y * 1.9 - uTime * uGust.z * 1.7 + aSeat.w * 2.0) * 0.3;
  float flutter = sin(uTime * (3.1 + aSeat.w * 1.7) + aSeat.z * 20.0) * 0.16;
  cropBend = vec2(0.83, 0.55) * uGust.w * (0.55 + wave + flutter);
  vec2 off = p - uBlow.xy;
  float d = length(off);
  cropBend += off / max(d, 1e-5) * uBlow.w * exp(-pow(d / max(uBlow.z, 1e-5), 2.0));
}`,
  normal: /* glsl */ `
seat();
{
  float c = cos(cropTurn);
  float s = sin(cropTurn);
  objectNormal = vec3(objectNormal.x * c + objectNormal.z * s, objectNormal.y, objectNormal.z * c - objectNormal.x * s);
}`,
  vertex: /* glsl */ `
{
  float c = cos(cropTurn);
  float s = sin(cropTurn);
  vec3 q = vec3(position.x * c + position.z * s, position.y, position.z * c - position.x * s) * cropSize;
  float high = q.y;
  float along = high * high * 0.75;
  vec2 lie = vec2(cos(aSeat.w * 40.0), sin(aSeat.w * 40.0)) * 0.55 + vec2(0.4, 0.3);
  q.xz += cropBend * along * (1.0 - cropDown);
  q.y -= dot(cropBend, cropBend) * along * 0.35 * (1.0 - cropDown);
  q.xz += normalize(lie) * high * 0.92 * cropDown;
  q.y = mix(q.y, 0.02 + high * 0.07 + 0.03 * aSeat.z, cropDown);
  transformed = cropAt + q * 0.001;
  vHigh = position.y * uKind.w * (1.0 - cropDown * 0.4);
  vTone = 0.8 + 0.4 * aSeat.w;
}`,
  fragmentHead:
    "varying float vHigh;\nvarying float vTone;\nuniform float uWet;",
  color: /* glsl */ `
diffuseColor.rgb *= vTone * mix(0.3, 1.12, smoothstep(0.02, 0.8, vHigh)) * mix(1.0, 0.75, uWet);`,
  light: /* glsl */ `
{
  vec3 away = normalize(vCine - cameraPosition);
  float glow = pow(max(dot(away, uSunDir), 0.0), 3.0) * smoothstep(0.3, 0.95, vHigh);
  outgoingLight += diffuseColor.rgb * uSunColor * glow * 0.32 * cineSun;
}`,
};

interface Ring {
  span: number;
  near: number;
  kind: [wheat: number, sun: number, weed: number];
  top: number;
  face: number;
}

class Crop {
  readonly mesh: Mesh;
  readonly anchor = new Vector3();
  readonly reach: number;
  private readonly full: number;
  private readonly ring: Vector3;
  private readonly hole: number;

  constructor(
    stage: CineStage,
    field: Field,
    geometry: InstancedBufferGeometry,
    count: number,
    ring: Ring,
    inner: Crop | null
  ) {
    this.reach = ring.span / 2;
    this.hole = ring.near;
    this.ring = new Vector3(ring.span, ring.span / 2, ring.near);
    const side = Math.ceil(Math.sqrt(count));
    this.full = side * side;
    const seat = new Float32Array(this.full * 4);
    const order = Array.from({ length: this.full }, (_, i) => i).sort(
      (a, b) => noise(a * 1.7) - noise(b * 1.7)
    );
    order.forEach((cell, i) => {
      const x = cell % side;
      const z = Math.floor(cell / side);
      seat.set(
        [
          (x + 0.1 + 0.8 * noise(cell * 3.1 + 1)) / side,
          (z + 0.1 + 0.8 * noise(cell * 5.7 + 2)) / side,
          noise(cell * 7.3 + 3),
          noise(cell * 11.9 + 4),
        ],
        i * 4
      );
    });
    geometry.setAttribute("aSeat", new InstancedBufferAttribute(seat, 4));
    geometry.instanceCount = this.full;
    const uniforms = {
      ...field.shared,
      uAnchor: { value: this.anchor },
      uHole2: { value: (inner ?? this).anchor },
      uRing: { value: this.ring },
      uKind: { value: new Vector4(...ring.kind, 1 / ring.top) },
      uFace: ring.face < -10 ? { value: -20 } : field.facing,
    };
    this.mesh = new Mesh(
      geometry,
      lit(
        stage.env,
        new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
        { ...CROP, uniforms }
      )
    );
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    stage.scene.add(this.mesh);
  }

  update(
    x: number,
    z: number,
    density: number,
    wanted: boolean,
    innermost: boolean
  ) {
    this.anchor.set(x, z, 0);
    this.ring.z = innermost ? 0 : this.hole;
    (this.mesh.geometry as InstancedBufferGeometry).instanceCount = Math.floor(
      this.full * density
    );
    this.mesh.visible = wanted;
  }
}

export class Field {
  readonly shared;
  readonly facing = { value: 0 };
  readonly look = {
    uBare: { value: 0 },
    uWheat: { value: new Color(0xcdb06a) },
    uCrown: { value: new Color(0xb8984a) },
  };
  private readonly material;
  private readonly grounds: Ground[] = [];
  private readonly crops: { crop: Crop; kind: number; rank: number }[] = [];

  constructor(
    private readonly stage: CineStage,
    private readonly cells = 230
  ) {
    this.shared = {
      tScar: { value: null as DataTexture | null },
      tHeight: { value: null as DataTexture | null },
      uTile: { value: new Vector4(0, 0, 1, 0) },
      uGust: { value: new Vector4(210, 120, 2.6, 0.3) },
      uBlow: { value: new Vector4(0, 0, 0.001, 0) },
      uWet: { value: 0 },
    };
    this.material = lit(
      stage.env,
      new MeshLambertMaterial({ color: 0xffffff }),
      { ...GROUND, uniforms: { ...this.shared, ...this.look } }
    );
    let inner: Crop | null = null;
    const add = (
      geometry: InstancedBufferGeometry,
      count: number,
      kind: number,
      span: number,
      near: number,
      top: number,
      face = -20
    ) => {
      const kinds: [number, number, number] = [0, 0, 0];
      kinds[kind] = 1;
      inner = new Crop(
        stage,
        this,
        geometry,
        count,
        { span, near, kind: kinds, top, face },
        near ? inner : null
      );
      this.crops.push({
        kind,
        crop: inner,
        rank: this.crops.filter((c) => c.kind === kind).length,
      });
    };
    add(wheatTuft(1, 13, 0.36), 5184, 0, 0.026, 0, 1);
    add(wheatTuft(2, 9, 0.7, 2.3), 7396, 0, 0.074, 0.012, 1);
    add(wheatTuft(3, 7, 1.5, 5.6), 7396, 0, 0.2, 0.034, 1);
    add(sunflower(1, true), 1764, 1, 0.0276, 0, 1.6, 0);
    add(sunflower(2, false, 1.25), 5329, 1, 0.092, 0.0125, 1.6, 0);
    add(sunflower(3, false, 2.2), 5329, 1, 0.23, 0.042, 1.6, 0);
    add(weed(1, 22), 3600, 2, 0.026, 0, 0.4);
    add(weed(2, 14), 4900, 2, 0.07, 0.012, 0.4);
  }

  add(plot: Plot) {
    const { first = 0.00045, span } = plot;
    const reach = 14;
    const floor = floorOf(plot);
    const n = this.cells + 1;
    const half = this.cells / 2;
    let growth = 1.05;
    for (let i = 0; i < 40; i++)
      growth = ((reach / first) * (growth - 1) + 1) ** (1 / half);
    const step = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const k = Math.abs(i - half);
      step[i] =
        (Math.sign(i - half) * first * (growth ** k - 1)) / (growth - 1);
    }
    const position = new Float32Array(n * n * 3);
    const normal = new Float32Array(n * n * 3);
    const field = new Float32Array(n * n * 4);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        const x = plot.x + step[i]!;
        const z = plot.z + step[j]!;
        const away = Math.max(Math.abs(step[i]!), Math.abs(step[j]!));
        const [wheat, sun] = plot.crops(x, z);
        const canopy = ramp(0.075, 0.13, away);
        const lift = canopy * (wheat * 0.00072 + sun * 0.0012);
        position[k * 3] = x;
        position[k * 3 + 1] = floor(x, z) + lift;
        position[k * 3 + 2] = z;
        const e = Math.max(0.0012, away * 0.05);
        const nx = (floor(x - e, z) - floor(x + e, z)) / (2 * e);
        const nz = (floor(x, z - e) - floor(x, z + e)) / (2 * e);
        const l = Math.hypot(nx, 1, nz);
        normal.set([nx / l, 1 / l, nz / l], k * 3);
        let dug = 0;
        if (plot.ditch) {
          const { cut, bank } = ditchAt(plot.ditch, x, z);
          dug = Math.max(cut, bank);
        }
        field.set([wheat, sun, dug, canopy], k * 4);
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
    geometry.setAttribute("aField", new BufferAttribute(field, 4));
    geometry.setIndex(new BufferAttribute(index, 1));
    const mesh = new Mesh(geometry, this.material);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.stage.scene.add(mesh);
    this.grounds.push({
      mesh,
      ...this.bake(plot, floor),
      tile: new Vector4(plot.x, plot.z, span, 0),
    });
    return floor;
  }

  private bake(plot: Plot, floor: (x: number, z: number) => number) {
    const { span } = plot;
    const cell = span / TILE;
    const time = new Float32Array(TILE * TILE).fill(NEVER);
    const mask = new Float32Array(TILE * TILE);
    const torn = new Float32Array(TILE * TILE);
    const burn = new Float32Array(TILE * TILE);
    const west = plot.x - span / 2;
    const north = plot.z - span / 2;
    const stamp = (
      x: number,
      z: number,
      r: number,
      at: number,
      much: number,
      into: Float32Array
    ) => {
      const u = (x - west) / cell - 0.5;
      const v = (z - north) / cell - 0.5;
      const reach = r / cell + 1.5;
      for (let j = Math.ceil(v - reach); j <= v + reach; j++)
        for (let i = Math.ceil(u - reach); i <= u + reach; i++) {
          if (i < 0 || j < 0 || i >= TILE || j >= TILE) continue;
          const d = Math.hypot(i - u, j - v) * cell;
          const k = j * TILE + i;
          const near = much * (1 - ramp(r - cell * 0.4, r + cell * 0.8, d));
          into[k] = Math.max(into[k]!, near);
          if (at < NEVER && d < r + cell * 1.5)
            time[k] = Math.min(time[k]!, at);
        }
    };
    for (const lane of plot.lanes ?? []) {
      const dt = 0.02;
      let px = Number.NaN;
      let pz = Number.NaN;
      for (let t = lane.from; t <= lane.to; t += dt) {
        const [x, z, yaw] = lane.at(t);
        if (Math.hypot(x - px, z - pz) < cell * 0.5) continue;
        px = x;
        pz = z;
        const sx = Math.cos(yaw) * lane.half;
        const sz = -Math.sin(yaw) * lane.half;
        const fx = Math.sin(yaw) * 0.0026;
        const fz = Math.cos(yaw) * 0.0026;
        for (const side of [-1, 1])
          stamp(
            x + sx * side + fx,
            z + sz * side + fz,
            lane.track / 2,
            t,
            1,
            mask
          );
        stamp(x + fx, z + fz, lane.half * 0.7, t, 0.55, mask);
      }
    }
    for (const hole of plot.holes ?? []) {
      stamp(hole.x, hole.z, hole.r * 1.25, NEVER, 1, torn);
      stamp(hole.x, hole.z, hole.r * 0.8, NEVER, 0.35, burn);
    }
    const scar = new Uint16Array(TILE * TILE * 4);
    const heights = new Uint16Array(TILE * TILE * 4);
    for (let j = 0; j < TILE; j++)
      for (let i = 0; i < TILE; i++) {
        const k = j * TILE + i;
        const x = west + (i + 0.5) * cell;
        const z = north + (j + 0.5) * cell;
        const [wheat, sun] = plot.crops(x, z);
        const dug = plot.ditch ? ditchAt(plot.ditch, x, z) : null;
        scar[k * 4] = toHalfFloat(time[k]!);
        scar[k * 4 + 1] = toHalfFloat(mask[k]!);
        scar[k * 4 + 2] = toHalfFloat(torn[k]!);
        scar[k * 4 + 3] = toHalfFloat(burn[k]!);
        heights[k * 4] = toHalfFloat(floor(x, z));
        heights[k * 4 + 1] = toHalfFloat(wheat);
        heights[k * 4 + 2] = toHalfFloat(sun);
        heights[k * 4 + 3] = toHalfFloat(
          dug ? Math.min(1, dug.cut + dug.bank) : 0
        );
      }
    const pack = (data: Uint16Array) => {
      const texture = new DataTexture(
        data,
        TILE,
        TILE,
        RGBAFormat,
        HalfFloatType
      );
      texture.magFilter = texture.minFilter = LinearFilter;
      texture.needsUpdate = true;
      return this.stage.keep(texture);
    };
    return { scar: pack(scar), heights: pack(heights) };
  }

  show(index: number) {
    this.grounds.forEach(({ mesh }, i) => {
      mesh.visible = i === index;
    });
    const ground = this.grounds[index]!;
    this.shared.tScar.value = ground.scar;
    this.shared.tHeight.value = ground.heights;
    this.shared.uTile.value.copy(ground.tile);
  }

  wind(force: number, speed = 2.6) {
    this.shared.uGust.value.z = speed;
    this.shared.uGust.value.w = force;
  }

  blow(x: number, z: number, radius: number, force: number) {
    this.shared.uBlow.value.set(x, z, radius, force);
  }

  update(
    first: readonly [wheat: number, sun: number, weed: number] = [0, 0, 0],
    spot?: readonly [x: number, z: number]
  ) {
    const { camera, quality, mobile } = this.stage;
    const e = camera.matrixWorld.elements;
    AHEAD.set(-e[8]!, -e[10]!);
    if (AHEAD.lengthSq() > 1e-6) AHEAD.normalize();
    const density = Math.max(0.35, quality.density * (mobile ? 0.8 : 1));
    for (const { crop, kind, rank } of this.crops) {
      const x = spot
        ? spot[0]
        : camera.position.x + AHEAD.x * crop.reach * 0.62;
      const z = spot
        ? spot[1]
        : camera.position.z + AHEAD.y * crop.reach * 0.62;
      const from = first[kind]!;
      crop.update(x, z, density, rank >= from, rank === from);
    }
  }
}

const AHEAD = new Vector2();
