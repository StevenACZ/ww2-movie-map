import {
  BufferAttribute,
  BufferGeometry,
  Color,
  IcosahedronGeometry,
  Mesh,
  MeshLambertMaterial,
  Vector3,
} from "three";
import { box, type Part, profile } from "../../arsenal/parts";
import { BORE, DECK, PORTAL } from "./bridge";
import { type Inject, lit } from "./env";
import { noise, ramp } from "./shots";
import type { CineStage } from "./stage";
import { fuse, type Smooth } from "./superfort";

const M = 0.001;
const SPAN = 10;
const TOP = 400;
const REACH = 0.12;

export interface Valley {
  meters(x: number, z: number): number;
  river(x: number, z: number): number;
  cover(x: number, z: number): number;
}

export async function loadValley(url: string): Promise<Valley> {
  const blob = await (await fetch(url)).blob();
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  const size = bitmap.width;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const pixels = context.getImageData(0, 0, size, size).data;
  const planes = [0, 1, 2].map(() => new Float32Array(size * size));
  for (let i = 0; i < size * size; i++) {
    planes[0]![i] = TOP * (pixels[i * 4]! / 255) ** 2;
    planes[1]![i] = ((pixels[i * 4 + 1]! - 128) / 127) * REACH;
    planes[2]![i] = (pixels[i * 4 + 2]! - 128) / 127;
  }
  const fold = (v: number) => {
    const m = (((v / SPAN + 0.5) % 2) + 2) % 2;
    return (m > 1 ? 2 - m : m) * size - 0.5;
  };
  const read = (plane: Float32Array) => (x: number, z: number) => {
    const u = Math.max(0, Math.min(size - 1.001, fold(x)));
    const v = Math.max(0, Math.min(size - 1.001, fold(z)));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fx = u - i;
    const fy = v - j;
    const k = j * size + i;
    const a = plane[k]! * (1 - fx) + plane[k + 1]! * fx;
    const b = plane[k + size]! * (1 - fx) + plane[k + size + 1]! * fx;
    return a * (1 - fy) + b * fy;
  };
  return {
    meters: read(planes[0]!),
    river: read(planes[1]!),
    cover: read(planes[2]!),
  };
}

function lump(x: number, z: number) {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const u = x - i;
  const v = z - j;
  const s = u * u * (3 - 2 * u);
  const t = v * v * (3 - 2 * v);
  const n = (a: number, b: number) => noise(a * 1.37 + b * 57.31);
  return (
    (n(i, j) * (1 - s) + n(i + 1, j) * s) * (1 - t) +
    (n(i, j + 1) * (1 - s) + n(i + 1, j + 1) * s) * t -
    0.5
  );
}

const cliff = (h: number, x: number, z: number) => {
  const face =
    ramp(0.06, 0.16, x) *
    ramp(0.62, 0.42, x) *
    ramp(-0.12, -0.2, z) *
    ramp(-0.72, -0.55, z);
  if (face <= 0) return h;
  const steep =
    h < 62 ? h : h < 92 ? 62 + (h - 62) * 2.35 : 132.5 + (h - 92) * 0.24;
  return h + (Math.max(h, steep) - h) * face;
};

export interface Plot {
  x: number;
  z: number;
  first?: number;
  reach?: number;
  bored?: boolean;
  pits?: readonly (readonly [x: number, z: number, radius: number])[];
  today?: boolean;
}

export type Floor = (x: number, z: number) => number;

export function floorOf(valley: Valley, plot: Plot) {
  const { bored = false, pits = [], today = false } = plot;
  return (x: number, z: number, fine = 1) => {
    const wet = valley.river(x, z);
    let h = cliff(valley.meters(x, z), x, z);
    if (wet > 0) h = -Math.min(4.5, wet * 130);
    else {
      const d = -wet * 1000;
      h = Math.max(h, 3.1 * ramp(0, 15, d) + 3.6 * ramp(15, 60, d));
      if (fine > 0)
        h +=
          fine *
          (lump(x * 90, z * 90) * 0.9 +
            lump(x * 310, z * 310) * 0.35 +
            lump(x * 1100, z * 1100) * 0.12) *
          ramp(0, 10, d);
      if (h > 58 && fine > 0)
        h +=
          fine *
          lump(x * 170, z * 170) *
          7 *
          ramp(58, 80, h) *
          ramp(0.05, 0.16, x);
    }
    const mx = Math.abs(x) * 1000;
    const mz = z * 1000;
    if (mz > 158 && mz < 1300 && wet <= 0) {
      const level = DECK - 0.55 - Math.max(0, mz - 180) * 0.0065;
      const side = level - Math.max(0, mx - 6.6) / 1.55;
      const front = level - Math.max(0, 176 - mz) * 1.1;
      h = Math.max(h, Math.min(side, front));
    }
    if (mz < -158 && mz > -262) {
      const level = DECK - 0.55;
      const inner = mz > PORTAL ? 12 : BORE.half + 0.4;
      if (mz > PORTAL) {
        const bank = level + Math.max(0, mx - inner) * 0.9;
        const side = level - Math.max(0, mx - 10) / 1.3;
        const front = level - Math.max(0, mz + 176) * 1.1;
        h = Math.min(Math.max(h, Math.min(side, front)), Math.max(bank, front));
      } else if (bored && mx < 16) h = Math.min(h, level - 0.05);
      else {
        const roof =
          DECK + 10.4 + (PORTAL - mz) * 1.15 + Math.max(0, mx - 12) * 0.8;
        const cut = Math.min(Math.max(h, DECK + 9), roof);
        h += (cut - h) * ramp(46, 15, mx);
      }
    }
    if (!today)
      for (const [px, pz, r] of pits) {
        const u = Math.hypot(x - px, z - pz) / r;
        if (u < 2.4)
          h +=
            r *
            1000 *
            ((u < 1 ? -0.36 * (1 - u * u) : 0) +
              0.1 * Math.exp(-(((u - 1.15) / 0.3) ** 2)));
      }
    return h * M;
  };
}

const GROUND: Inject = {
  key: "rhine",
  vertexHead: "attribute vec4 aLand; varying vec4 vLand;",
  vertex: "vLand = aLand;",
  fragmentHead: /* glsl */ `
varying vec4 vLand;
uniform float uSpring;
uniform float uWet;
float gFoot;
float gRock;
vec4 clay(vec2 p, float rate, float layer) {
  return textureLod(tNoise, vec3(p * rate, layer), max(0.0, log2(max(gFoot, 1e-9) * 80.0 * rate) - 1.4));
}`,
  color: /* glsl */ `
gFoot = length(fwidth(vCine.xz));
{
  vec2 gp = vCine.xz;
  vec4 n0 = clay(gp, 0.9, 0.31);
  vec4 n1 = clay(gp, 5.1, 0.72);
  vec4 n2 = clay(gp, 31.0, 0.13);
  vec4 n3 = clay(gp, 210.0, 0.52);
  vec4 n4 = clay(gp, 1500.0, 0.9);
  float k2 = smoothstep(0.012, 0.002, gFoot);
  float k3 = smoothstep(0.0016, 0.0004, gFoot);
  float k4 = smoothstep(0.00018, 0.00004, gFoot);
  float wood = smoothstep(0.12, 0.55, vLand.y + (n2.b - 0.5) * 0.5 * k2);
  float town = smoothstep(0.1, 0.5, -vLand.y);
  vec2 plot = vec2(gp.x * 0.9 + gp.y * 0.43, gp.y * 0.9 - gp.x * 0.43) / vec2(0.17, 0.052);
  plot.x += floor(plot.y) * 0.37;
  float pick = fract(sin(dot(floor(plot), vec2(127.1, 311.7))) * 43758.5);
  vec3 dead = pick < 0.4 ? vec3(0.17, 0.165, 0.085) : pick < 0.7 ? vec3(0.215, 0.185, 0.115) : vec3(0.15, 0.115, 0.08);
  vec3 live = pick < 0.4 ? vec3(0.12, 0.185, 0.045) : pick < 0.7 ? vec3(0.17, 0.215, 0.07) : vec3(0.245, 0.225, 0.1);
  float speck = 0.72 + 0.4 * n1.r + 0.34 * (n2.r - 0.5) * k2 + 0.42 * (n3.r - 0.5) * k3 + 0.55 * (n4.r - 0.5) * k4;
  vec3 land = mix(dead, live, uSpring) * speck;
  land = mix(land, vec3(0.12, 0.095, 0.066) * speck, (1.0 - uSpring) * smoothstep(0.5, 0.72, n2.b * 0.55 + n1.b * 0.5) * 0.7);
  float tops = 0.55 + 0.85 * (n2.r * 0.55 + n3.r * 0.45 * k2);
  vec3 bare = mix(vec3(0.088, 0.075, 0.058), vec3(0.15, 0.125, 0.092), n1.b) * tops;
  vec3 leaf = mix(vec3(0.045, 0.085, 0.02), vec3(0.12, 0.165, 0.045), n2.b) * tops;
  land = mix(land, mix(bare, leaf, uSpring), wood);
  land = mix(land, vec3(0.21, 0.195, 0.17) * speck, town * 0.7);
  float shore = smoothstep(-0.034, -0.004, vLand.x + (n2.b - 0.5) * 0.018);
  vec3 stone = mix(vec3(0.15, 0.14, 0.12), vec3(0.33, 0.31, 0.27), clamp(n3.r * 1.3 * k3 + n4.b * 0.5 * k4 + 0.4 * (1.0 - k3) - 0.15, 0.0, 1.0));
  land = mix(land, stone * (0.55 + 0.45 * smoothstep(0.0002, 0.0016, vCine.y)), shore * mix(1.0, 0.55, uSpring));
  vec3 up = normalize(vLand.w > 0.5 ? vec3(0.0, 1.0, 0.0) : cross(dFdx(vCine), dFdy(vCine)));
  gRock = smoothstep(0.86, 0.7, abs(up.y) + (n2.b - 0.5) * 0.16) * smoothstep(0.045, 0.06, vCine.y);
  float column = clay(vec2(gp.x + gp.y, vCine.y * 0.16), 34.0, 0.4).r;
  float crack = clay(vec2(gp.x - gp.y, vCine.y * 0.3), 120.0, 0.8).r;
  vec3 basalt = mix(vec3(0.085, 0.077, 0.068), vec3(0.3, 0.262, 0.215), clamp(column * 0.9 + crack * 0.5 - 0.32, 0.0, 1.0));
  land = mix(land, basalt, gRock);
  float bed = vLand.z;
  vec3 ballast = mix(vec3(0.1, 0.092, 0.082), vec3(0.32, 0.29, 0.25), clamp(n4.r * k4 + n3.r * 0.5 + 0.12 * (1.0 - k4) - 0.12, 0.0, 1.0));
  land = mix(land, ballast, bed * 0.9);
  diffuseColor.rgb = land;
}`,
  emissive: /* glsl */ `
{
  vec3 up = inverseTransformDirection(normal, viewMatrix);
  vec4 b1 = clay(vec2(vCine.x * 0.8 + vCine.z * 0.6, vCine.z * 0.8 - vCine.x * 0.6), 13.0, 0.3);
  vec4 b2 = clay(vCine.xz, 90.0, 0.6);
  vec4 b3 = clay(vCine.xz, 560.0, 0.4);
  vec4 b4 = clay(vCine.xz, 3600.0, 0.8);
  float f1 = smoothstep(0.02, 0.004, gFoot);
  float f2 = smoothstep(0.004, 0.001, gFoot);
  float f3 = smoothstep(0.0005, 0.0001, gFoot);
  float f4 = smoothstep(0.00006, 0.000012, gFoot);
  float wood = smoothstep(0.12, 0.55, vLand.y);
  vec2 bumps = (b1.ba - 0.5) * 0.5 * wood * f1 + (b2.ba - 0.5) * (0.45 + 0.9 * wood + 1.3 * gRock) * f2 + (b3.ba - 0.5) * 0.6 * f3 + (b4.ba - 0.5) * 0.55 * f4;
  up.xz += bumps * max(up.y, 0.3);
  normal = normalize((viewMatrix * vec4(normalize(up), 0.0)).xyz);
}`,
};

export class Ground {
  readonly uniforms = { uSpring: { value: 0 }, uWet: { value: 0 } };
  private readonly material;
  private readonly plots: Mesh[] = [];

  constructor(
    private readonly stage: CineStage,
    private readonly valley: Valley,
    private readonly cells: number
  ) {
    this.material = lit(
      stage.env,
      new MeshLambertMaterial({ color: 0xffffff }),
      { ...GROUND, uniforms: this.uniforms }
    );
  }

  add(plot: Plot): Floor {
    const { first = 0.0005, reach = 15 } = plot;
    const floor = floorOf(this.valley, plot);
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
        const fine = ramp(0.03, 0.006, cell);
        const y = floor(x, z, fine);
        position[k * 3] = x;
        position[k * 3 + 1] = y;
        position[k * 3 + 2] = z;
        const e = Math.max(0.0015, cell);
        const nx = (y - floor(x + e, z, fine)) / e;
        const nz = (y - floor(x, z + e, fine)) / e;
        const l = Math.hypot(nx, 1, nz);
        normal[k * 3] = nx / l;
        normal[k * 3 + 1] = 1 / l;
        normal[k * 3 + 2] = nz / l;
        const mx = Math.abs(x) * 1000;
        const mz = z * 1000;
        const line =
          ramp(8.6, 6.4, mx) *
          Math.max(
            ramp(158, 164, mz) * ramp(1200, 1100, mz),
            ramp(-158, -164, mz) * ramp(-330, -300, mz)
          ) *
          (plot.today ? 0.3 : 1);
        land.set(
          [
            this.valley.river(x, z),
            line > 0.4
              ? 0
              : this.valley.cover(x, z) *
                (mx < 14 && Math.abs(mz) < 240 ? 0 : 1),
            line,
            0,
          ],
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
    mesh.receiveShadow = mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.stage.scene.add(mesh);
    this.plots.push(mesh);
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
    return (x, z) => {
      const [i, u] = find(x - plot.x);
      const [j, v] = find(z - plot.z);
      const y = (a: number, b: number) =>
        position[((j + b) * n + i + a) * 3 + 1]!;
      return u + v < 1
        ? y(0, 0) * (1 - u - v) + y(1, 0) * u + y(0, 1) * v
        : y(1, 1) * (u + v - 1) + y(1, 0) * (1 - v) + y(0, 1) * (1 - u);
    };
  }

  show(index: number) {
    this.plots.forEach((mesh, i) => {
      mesh.visible = i === index;
    });
  }
}

const WALLS = [0xa89c86, 0x8f826e, 0xb7ab95, 0x7d7060, 0x9a7f68];
const ROOFS = [0x3f4347, 0x4b4e50, 0x363a3e, 0x54483f];

export function house(seed: number, ruined: boolean): BufferGeometry {
  const parts: Part[] = [];
  const w = 8 + 5 * noise(seed);
  const l = 7.5 + 4 * noise(seed + 1);
  const h = 5.6 + 3 * noise(seed + 2);
  const wall = WALLS[Math.floor(noise(seed + 3) * WALLS.length)]!;
  const roof = ROOFS[Math.floor(noise(seed + 4) * ROOFS.length)]!;
  if (ruined) {
    for (const s of [-1, 1]) {
      parts.push(
        box(0.4, h * (0.5 + 0.7 * noise(seed + s)), l, wall, {
          x: (s * w) / 2,
          y: h * 0.35,
        }),
        box(w, h * (0.35 + 0.7 * noise(seed + 5 + s)), 0.4, wall, {
          z: (s * l) / 2,
          y: h * 0.28,
        })
      );
    }
    for (let i = 0; i < 9; i++)
      parts.push(
        box(
          1.2 + 2.4 * noise(seed + i),
          0.5 + noise(i + seed * 3),
          1 + 2 * noise(seed + i * 2),
          i % 3 ? 0x8b8172 : 0x4c4238,
          {
            x: (noise(seed * 3 + i) - 0.5) * w * 1.2,
            y: 0.5,
            z: (noise(seed * 5 + i) - 0.5) * l * 1.2,
            ry: i,
            rz: (noise(i * 7 + seed) - 0.5) * 0.7,
          }
        )
      );
    return fuse([], parts);
  }
  parts.push(
    box(w, h, l, wall, { y: h / 2 }),
    profile(
      [
        [(-l / 2) * 1.12, h * 0.97],
        [0, h + l * 0.46],
        [(l / 2) * 1.12, h * 0.97],
      ],
      w * 1.08,
      roof
    ),
    box(0.9, 1.9, 0.7, 0x5b4539, { x: w * 0.24, y: h + l * 0.4, z: l * 0.1 })
  );
  const holes = Math.max(2, Math.round(w / 2.6));
  for (const level of [1.7, 4.4])
    for (let i = 0; i < holes; i++)
      for (const s of [-1, 1])
        parts.push(
          box(1, 1.35, 0.1, 0x1e1f20, {
            x: ((i + 0.5) / holes - 0.5) * w * 0.94,
            y: level,
            z: s * (l / 2 + 0.01),
          })
        );
  for (const level of [1.7, 4.4])
    for (const s of [-1, 1])
      for (const z of [-0.24, 0.24])
        parts.push(
          box(0.1, 1.35, 1, 0x1e1f20, {
            x: s * (w / 2 + 0.01),
            y: level,
            z: z * l,
          })
        );
  return fuse([], parts);
}

export function steeple(): BufferGeometry {
  return fuse(
    [],
    [
      box(7, 21, 7, 0x93866f, { y: 10.5 }),
      profile(
        [
          [-3.8, 21],
          [0, 36],
          [3.8, 21],
        ],
        0.6,
        0x3a3f44
      ),
      box(11, 10, 24, 0x9a8d77, { y: 5, z: 14 }),
      profile(
        [
          [2, 10],
          [2, 17],
          [26, 17],
          [26, 10],
        ],
        0.8,
        0x3a3f44
      ),
      profile(
        [
          [-6.2, 9.8],
          [0, 17],
          [6.2, 9.8],
        ],
        24.6,
        0x3f4448,
        { ry: Math.PI / 2, z: 14 }
      ),
      ...[0, 1].map((k) =>
        profile(
          [
            [-3.8, 21],
            [0, 35 - 0.1 * k],
            [3.8, 21],
          ],
          3.6 + 2.6 * k,
          0x3a3f44,
          { ry: k ? Math.PI / 2 : 0 }
        )
      ),
    ]
  );
}

const up = new Vector3(0, 1, 0);

function twig(
  out: number[],
  from: Vector3,
  to: Vector3,
  r0: number,
  r1: number
) {
  const along = to.clone().sub(from).normalize();
  const side = new Vector3().crossVectors(along, up);
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  side.normalize();
  const other = new Vector3().crossVectors(along, side);
  const ring = (at: Vector3, r: number, k: number) => {
    const a = (k / 3) * Math.PI * 2;
    return at
      .clone()
      .addScaledVector(side, Math.cos(a) * r)
      .addScaledVector(other, Math.sin(a) * r);
  };
  for (let k = 0; k < 3; k++) {
    const a = ring(from, r0, k);
    const b = ring(from, r0, k + 1);
    const c = ring(to, r1, k + 1);
    const d = ring(to, r1, k);
    for (const p of [a, c, b, a, d, c]) out.push(p.x, p.y, p.z);
  }
}

export function winterTree(seed: number, tall = 13): BufferGeometry {
  const out: number[] = [];
  let k = seed * 31;
  const next = () => noise((k += 1.37));
  const grow = (
    from: Vector3,
    way: Vector3,
    length: number,
    r: number,
    depth: number
  ) => {
    const to = from.clone().addScaledVector(way, length);
    twig(out, from, to, r, r * 0.62);
    if (!depth) return;
    const forks = depth > 2 ? 4 : 3;
    for (let i = 0; i < forks; i++) {
      const lean = 0.35 + 0.55 * next();
      const a = (i / forks) * Math.PI * 2 + next() * 1.4;
      const dir = way
        .clone()
        .add(new Vector3(Math.cos(a) * lean, 0.12, Math.sin(a) * lean))
        .normalize();
      grow(
        from.clone().lerp(to, 0.62 + 0.38 * next()),
        dir,
        length * (0.6 + 0.18 * next()),
        r * 0.55,
        depth - 1
      );
    }
  };
  grow(
    new Vector3(),
    new Vector3((next() - 0.5) * 0.12, 1, (next() - 0.5) * 0.12).normalize(),
    tall * 0.36,
    tall * 0.017,
    3
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(out), 3)
  );
  geometry.computeVertexNormals();
  return fuse([[geometry, 0x453a2e]]);
}

export function leafTree(seed: number): BufferGeometry {
  const list: Smooth[] = [];
  const base = new Color(0x3f5a22);
  for (let i = 0; i < 6; i++) {
    const ball = new IcosahedronGeometry(1, 2);
    const p = ball.getAttribute("position");
    for (let v = 0; v < p.count; v++) {
      const s =
        1 +
        0.42 *
          (noise(
            Math.round(p.getX(v) * 9) * 3.1 +
              Math.round(p.getY(v) * 9) * 7.7 +
              Math.round(p.getZ(v) * 9) * 1.3 +
              i +
              seed
          ) -
            0.5);
      p.setXYZ(v, p.getX(v) * s, p.getY(v) * s, p.getZ(v) * s);
    }
    ball.computeVertexNormals();
    const a = noise(seed + i) * 6.28;
    const r = i ? 2.3 : 0;
    const size = 2.6 + 1.6 * noise(seed * 3 + i);
    ball
      .scale(size, size * 0.86, size)
      .translate(
        Math.cos(a) * r,
        6 + 4.4 * noise(seed * 5 + i),
        Math.sin(a) * r
      );
    list.push([
      ball,
      base
        .clone()
        .multiplyScalar(0.7 + 0.6 * noise(seed + i * 2))
        .getHex(),
    ]);
  }
  return fuse(list, [box(0.4, 6, 0.4, 0x3a2e22, { y: 3 })]);
}

function spike(out: number[], from: Vector3, to: Vector3, r: number) {
  const along = to.clone().sub(from).normalize();
  const side = new Vector3().crossVectors(along, up);
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  side.normalize();
  const other = new Vector3().crossVectors(along, side);
  const rim = [0, 1, 2].map((k) => {
    const a = (k / 3) * Math.PI * 2;
    return from
      .clone()
      .addScaledVector(side, Math.cos(a) * r)
      .addScaledVector(other, Math.sin(a) * r);
  });
  for (let k = 0; k < 3; k++)
    for (const p of [rim[k]!, to, rim[(k + 1) % 3]!]) out.push(p.x, p.y, p.z);
}

export function copse(seed: number, green: boolean): BufferGeometry {
  const wood: number[] = [];
  const crown: number[] = [];
  let k = seed * 17;
  const next = () => noise((k += 1.73));
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + next();
    const r = 7.5 * Math.sqrt((i + 0.2) / 5);
    const foot = new Vector3(Math.cos(a) * r, -1.5, Math.sin(a) * r);
    const tall = 8.5 + 4.5 * next();
    const top = foot
      .clone()
      .add(new Vector3((next() - 0.5) * 2, tall + 1.5, (next() - 0.5) * 2));
    spike(wood, foot, top, 0.22);
    for (let j = 0; j < 6; j++) {
      const from = foot.clone().lerp(top, 0.3 + 0.55 * (j / 6));
      const b = j * 2.4 + next();
      const wide = tall * (0.34 - 0.03 * j);
      const tip = from
        .clone()
        .add(
          new Vector3(
            Math.cos(b) * wide,
            tall * (0.2 + 0.16 * next()),
            Math.sin(b) * wide
          )
        );
      if (green) {
        const side = new Vector3(-Math.sin(b), 0.2, Math.cos(b));
        const p = from.clone().addScaledVector(side, 1.7);
        const q = from.clone().addScaledVector(side, -1.7);
        const lift = from.clone().add(new Vector3(0, 3, 0));
        for (const v of [p, q, tip, q, p, tip, p, tip, lift, tip, q, lift])
          crown.push(v.x, v.y, v.z);
        continue;
      }
      spike(wood, from, tip, 0.12);
      for (let n = 0; n < 3; n++) {
        const c = b + (n - 1) * 0.9 + next() * 0.5;
        const at = from.clone().lerp(tip, 0.35 + 0.28 * n);
        spike(
          wood,
          at,
          at
            .clone()
            .add(
              new Vector3(
                Math.cos(c) * wide * 0.55,
                tall * (0.12 + 0.12 * next()),
                Math.sin(c) * wide * 0.55
              )
            ),
          0.085
        );
      }
    }
  }
  const made = (list: number[]) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(list), 3)
    );
    const n = new Float32Array(list.length);
    for (let i = 0; i < list.length; i += 3) {
      const l = Math.hypot(list[i]!, 7, list[i + 2]!);
      n.set([list[i]! / l, 7 / l, list[i + 2]! / l], i);
    }
    geometry.setAttribute("normal", new BufferAttribute(n, 3));
    return geometry;
  };
  const parts: Smooth[] = [[made(wood), green ? 0x3a3024 : 0x57493b]];
  if (green) parts.push([made(crown), 0x476426]);
  return fuse(parts);
}

export function hut(seed: number): BufferGeometry {
  const w = 8 + 6 * noise(seed);
  const l = 8 + 3 * noise(seed + 1);
  const h = 5.6 + 3.4 * noise(seed + 2);
  const wall = WALLS[Math.floor(noise(seed + 3) * WALLS.length)]!;
  const roof = ROOFS[Math.floor(noise(seed + 4) * ROOFS.length)]!;
  const parts: Part[] = [
    box(w, h + 3, l, wall, { y: h / 2 - 1.5 }),
    profile(
      [
        [(-l / 2) * 1.12, h * 0.97],
        [0, h + l * 0.48],
        [(l / 2) * 1.12, h * 0.97],
      ],
      w * 1.08,
      roof
    ),
  ];
  for (const s of [-1, 1])
    for (const level of [0.28, 0.72])
      for (const x of [-0.28, 0, 0.28])
        parts.push(
          box(1.05, 1.4, 0.08, 0x232425, {
            x: x * w,
            y: h * level,
            z: (s * l) / 2,
          })
        );
  return fuse([], parts);
}
