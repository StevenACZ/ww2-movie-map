import {
  type BufferGeometry,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { box, HALF_PI, type Part, part, rod, tube } from "../../arsenal/parts";
import { aim } from "./aircraft";
import { lit } from "./env";
import { Mason, type P3 } from "./mason";
import { bag } from "./men";
import { bone } from "./monuments";
import type { Site } from "./ruins";
import { noise } from "./shots";
import { LAMP_GLSL, LAMP_HEAD, LAMPS } from "./snow";
import type { CineStage } from "./stage";
import { fuse, type Smooth } from "./superfort";

const THICK = 0.55;
const SOOT = 0x1a1613;
const TRIM = 0xa39a86;
const PAPER = [0x8f9a78, 0xa98f5e, 0x9a7468, 0x73858c, 0xa59a7c, 0x86705c];
const STUCCO = [0xa2957c, 0x968d7c, 0xa79b86, 0x8f8470, 0xa08a6a];

export interface HouseLook {
  seed: number;
  bays: number;
  floors: number;
  loss: number;
  deep?: number;
}

export function house45({
  seed,
  bays,
  floors,
  loss,
  deep = 11,
}: HouseLook): BufferGeometry {
  const stone = new Mason();
  const rnd = (k: number) => noise(seed * 19.7 + k * 1.93);
  const bay = 2.9;
  const w = bays * bay;
  const low = 4.6;
  const storey = 3.75;
  const full = low + floors * storey + 0.7;
  const wall = STUCCO[Math.floor(rnd(1) * STUCCO.length)]!;
  const gaps = [0, 1].map((i) => ({
    at: (rnd(3 + i) - 0.5) * w * 1.05,
    wide: (0.2 + 0.32 * rnd(5 + i)) * w,
    down: loss * (0.45 + 0.75 * rnd(7 + i)),
  }));
  const crest = (x: number, z = 0) => {
    let h = full;
    for (const { at, wide, down } of gaps) {
      const u = Math.max(0, 1 - Math.abs(x - at) / wide);
      h = Math.min(h, full * (1 - down * u * u * (3 - 2 * u)));
    }
    const step = Math.floor((x + z * 0.7) / 0.72);
    return Math.max(
      2.2,
      h * (1 + (z / deep) * 0.1 * loss) -
        (loss > 0.05 ? 1.5 * rnd(40 + step) * rnd(90 + step) : 0)
    );
  };
  const slab = (
    [x0, x1]: [number, number],
    [y0, y1]: [number, number],
    [z0, z1]: [number, number],
    hex: number,
    cut = true
  ) => {
    const top = (x: number) => (cut ? Math.min(y1, crest(x, z0)) : y1);
    const a = top(x0 + 0.01);
    const b = top(x1 - 0.01);
    if (Math.max(a, b) <= y0 + 0.05) return;
    stone.hex(
      [
        [x0, y0, z0],
        [x1, y0, z0],
        [x1, y0, z1],
        [x0, y0, z1],
        [x0, Math.max(y0, a), z0],
        [x1, Math.max(y0, b), z0],
        [x1, Math.max(y0, b), z1],
        [x0, Math.max(y0, a), z1],
      ],
      hex
    );
  };
  const face = (z: number, front: boolean) => {
    const zs: [number, number] = [z, z - THICK];
    for (let i = 0; i < bays; i++) {
      const x0 = -w / 2 + i * bay;
      const x1 = x0 + bay;
      const mid = (x0 + x1) / 2;
      for (let k = -1; k < floors; k++) {
        const y0 = k < 0 ? 0 : low + k * storey;
        const y1 = k < 0 ? low : k === floors - 1 ? full : y0 + storey;
        const door = k < 0 && i === Math.floor(bays / 2);
        const half = k < 0 ? 0.95 : 0.62;
        const sill = k < 0 ? (door ? 0 : 0.7) : y0 + 0.85;
        const head = k < 0 ? 3.5 : y0 + 3.05;
        const hue = front ? wall : 0x6a5243;
        slab([x0, mid - half], [y0, y1], zs, hue);
        slab([mid + half, x1], [y0, y1], zs, hue);
        if (sill > y0) slab([mid - half, mid + half], [y0, sill], zs, hue);
        if (crest(mid) > head + 0.3)
          slab([mid - half, mid + half], [head, y1], zs, hue);
        if (!front) continue;
        const up = crest(mid);
        if (k >= 0 && up > sill)
          slab(
            [mid - half - 0.2, mid + half + 0.2],
            [sill - 0.16, sill],
            [z + 0.2, z],
            TRIM,
            false
          );
        if (up > head + 0.6 && rnd(200 + i * 7 + k) > 0.18) {
          slab(
            [mid - half - 0.25, mid + half + 0.25],
            [head + 0.04, head + (k === 0 ? 0.42 : 0.26)],
            [z + (k === 0 ? 0.28 : 0.18), z],
            TRIM,
            false
          );
          if (k >= 0)
            for (const s of [-1, 1])
              slab(
                [mid + s * (half + 0.1) - 0.09, mid + s * (half + 0.1) + 0.09],
                [sill, head],
                [z + 0.09, z],
                TRIM,
                false
              );
        }
        if (k > 0 && k < 4 && up > head && rnd(300 + i * 3 + k * 11) > 0.76) {
          const torn = rnd(330 + i + k) > 0.5 ? 0.5 : 1;
          slab(
            [mid - 1.15, mid - 1.15 + 2.3 * torn],
            [y0 - 0.02, y0 + 0.16],
            [z + 1.05, z],
            TRIM,
            false
          );
          for (let r = 0; r < 9 * torn; r++)
            slab(
              [mid - 1.12 + r * 0.27, mid - 1.09 + r * 0.27],
              [y0 + 0.16, y0 + 1.0],
              [z + 1.03, z + 1.0],
              0x2b2825,
              false
            );
        }
        if (k < 0)
          for (const s of [-1, 1])
            slab(
              [mid + s * (bay / 2) - 0.2, mid + s * (bay / 2) + 0.2],
              [0, low - 0.4],
              [z + 0.14, z],
              TRIM
            );
      }
    }
    if (!front) return;
    for (const [y, out, tall] of [
      [low - 0.35, 0.3, 0.34],
      [low + storey * 3 - 0.2, 0.18, 0.2],
      [full - 0.55, 0.62, 0.5],
    ] as const)
      for (let i = 0; i < bays * 2; i++) {
        const x0 = -w / 2 + (i * bay) / 2;
        if (crest(x0 + 0.1) < y + tall || crest(x0 + bay / 2 - 0.1) < y + tall)
          continue;
        slab([x0, x0 + bay / 2], [y, y + tall], [z + out, z], TRIM, false);
      }
  };
  face(0, true);
  face(-deep, false);
  for (const s of [-1, 0, 1]) {
    const x = s ? (s * (w - THICK)) / 2 : (rnd(12) - 0.5) * w * 0.3;
    const n = 5;
    for (let j = 0; j < n; j++) {
      const z0 = -THICK - ((deep - THICK) * j) / n;
      const z1 = -THICK - ((deep - THICK) * (j + 1)) / n;
      for (let k = -1; k < floors; k++) {
        const y0 = k < 0 ? 0 : low + k * storey;
        const y1 = k < 0 ? low : y0 + storey;
        const reach = Math.min(
          crest(x * 0.98, z0),
          s ? full : full * (0.25 + 0.6 * rnd(60 + j))
        );
        if (reach <= y0) continue;
        slab(
          [x - THICK / 2, x + THICK / 2],
          [y0, Math.min(y1, reach)],
          [z0, z1],
          k < 0 ? 0x6b5a4c : PAPER[Math.floor(rnd(70 + k * 3 + s) * 6)]!,
          false
        );
      }
    }
  }
  for (let k = 0; k < floors; k++)
    for (let i = 0; i < bays; i++) {
      const x0 = -w / 2 + i * bay;
      const y = low + k * storey;
      const hang = rnd(400 + i * 5 + k * 17);
      if (crest(x0 + bay / 2) < y + 0.4 || hang < 0.25 + loss * 0.4) continue;
      const back = -THICK - (deep - 2 * THICK) * (0.3 + 0.7 * hang);
      slab([x0, x0 + bay], [y - 0.28, y], [-THICK, back], 0x57493a, false);
    }
  return stone.build();
}

export function mound(seed: number, wide = 4, high = 1.6): BufferGeometry {
  const stone = new Mason();
  const n = 13;
  const lift = (x: number, z: number) => {
    const r = Math.min(1, Math.hypot(x, z));
    const e = (1 - r * r) ** 1.4;
    const j = noise(Math.round(x * 6) * 3.1 + Math.round(z * 6) * 7.7 + seed);
    return high * e * (0.72 + 0.5 * j) - 0.06;
  };
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const at = (a: number, b: number): P3 => {
        const x = (a / n) * 2 - 1;
        const z = (b / n) * 2 - 1;
        return [x * wide, lift(x, z), z * wide * 0.7];
      };
      const tone = [0x6d6152, 0x7a6a58, 0x5f5448, 0x755846][
        Math.floor(noise(i * 7.1 + j * 3.3 + seed) * 4)
      ]!;
      const a = at(i, j);
      const b = at(i + 1, j);
      const c = at(i + 1, j + 1);
      const d = at(i, j + 1);
      stone.quad(d, c, b, a, tone);
    }
  for (let i = 0; i < 90; i++) {
    const r = noise(i * 3.7 + seed) ** 0.6;
    const a = noise(i * 5.3 + seed) * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = lift(x, z);
    const s = 0.08 + 0.34 * noise(i * 9.1 + seed) ** 3;
    const turn = noise(i * 2.9 + seed) * 3;
    const tilt = (noise(i * 4.1 + seed) - 0.5) * 1.2;
    const long = i % 11 === 0 ? 1.6 : 0.35 + 0.3 * noise(i);
    const corner = (u: number, v: number, q: number): P3 => {
      const lx = u * long * 0.5;
      const ly = v * s * 0.5;
      const lz = q * s * 0.7;
      const ry = ly * Math.cos(tilt) - lx * Math.sin(tilt);
      const rx = lx * Math.cos(tilt) + ly * Math.sin(tilt);
      return [
        x * wide + rx * Math.cos(turn) + lz * Math.sin(turn),
        y + ry + s * 0.3,
        z * wide * 0.7 - rx * Math.sin(turn) + lz * Math.cos(turn),
      ];
    };
    stone.hex(
      [
        corner(-1, -1, -1),
        corner(1, -1, -1),
        corner(1, -1, 1),
        corner(-1, -1, 1),
        corner(-1, 1, -1),
        corner(1, 1, -1),
        corner(1, 1, 1),
        corner(-1, 1, 1),
      ],
      i % 11 === 0 ? 0x4a3c2e : i % 3 ? 0x7d5443 : 0x8d8473
    );
  }
  return stone.build();
}

const WALL_COLOUR = /* glsl */ `
{
  float wide = length(fwidth(vBody));
  vec2 q = vec2(vBody.x + vBody.z * 0.93, vBody.y);
  vec4 a = textureLod(tNoise, vec3(q * 0.027 + vLot * 0.37, 0.3 + vBody.z * 0.004), 0.0);
  vec4 b = textureLod(tNoise, vec3(q * vec2(0.13, 0.09) + vLot, 0.6), 0.0);
  vec4 pock = textureLod(tNoise, vec3(q * 0.61, 0.2 + vLot), 0.0);
  vec4 fine = textureLod(tNoise, vec3(q * 2.7, 0.8), 0.0);
  float near = smoothstep(0.3, 0.05, wide);
  float close = smoothstep(0.05, 0.01, wide);
  float plaster = step(0.075, dot(diffuseColor.rgb, vec3(0.33)));
  float hit = smoothstep(0.7, 0.735, pock.r * 0.8 + a.g * 0.22) * uScar;
  float bare = clamp(smoothstep(0.585, 0.615, a.r * 0.6 + b.r * 0.42 + (fine.r - 0.6) * 0.1 * near) * uScar + hit, 0.0, 1.0);
  vec2 course = vec2(q.x / 0.27 + 0.5 * floor(mod(q.y / 0.085, 2.0)), q.y / 0.085);
  vec2 joint = abs(fract(course) - 0.5);
  float lines = max(smoothstep(0.36, 0.46, joint.y), smoothstep(0.43, 0.48, joint.x));
  float lot = fract(sin(dot(floor(course), vec2(12.9898, 78.233))) * 43758.5453);
  vec3 brick = mix(vec3(0.15, 0.078, 0.054), vec3(0.27, 0.15, 0.1), mix(0.5, lot, close));
  brick = mix(brick, vec3(0.24, 0.22, 0.19), lines * close * 0.7);
  diffuseColor.rgb *= 0.8 + 0.34 * b.b + 0.12 * (fine.r - 0.5) * near;
  diffuseColor.rgb = mix(diffuseColor.rgb, brick * uBrick, bare * plaster);
  float rim = smoothstep(0.66, 0.7, pock.r * 0.8 + a.g * 0.22) - hit;
  diffuseColor.rgb *= 1.0 + 0.35 * rim * near * uScar;
  float drip = smoothstep(0.42, 0.75, a.b * 0.62 + b.a * 0.42);
  diffuseColor.rgb *= 1.0 - uSoot * drip * 0.75;
}`;

export class Walls {
  readonly mesh: InstancedMesh;
  readonly uniforms = {
    uScar: { value: 1 },
    uSoot: { value: 1 },
    uEmber: { value: 0 },
    uBrick: { value: new Vector3(1, 1, 1) },
    ...LAMPS,
  };

  constructor(
    stage: CineStage,
    geometry: BufferGeometry,
    sites: readonly Site[],
    unit = 0.001
  ) {
    this.mesh = new InstancedMesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
        key: "kiez",
        uniforms: this.uniforms,
        vertexHead: "varying vec3 vBody;\nvarying float vLot;",
        vertex:
          "vBody = position;\nvLot = fract(instanceMatrix[3].x * 91.7 + instanceMatrix[3].z * 57.3);",
        fragmentHead: `varying vec3 vBody;\nvarying float vLot;\nuniform float uScar;\nuniform float uSoot;\nuniform float uEmber;\nuniform vec3 uBrick;\n${LAMP_HEAD}`,
        color: WALL_COLOUR,
        emissive: /* glsl */ `
if (uEmber > 0.0) {
  vec4 lick = textureLod(tNoise, vec3(vBody.xz * 0.05, vCine.x * 3.0 + vBody.y * 0.04 - uTime * 0.09), 0.0);
  vec4 room = textureLod(tNoise, vec3(floor(vBody.xz / 5.8) * 0.17 + vLot, floor(vBody.y / 3.75) * 0.31), 0.0);
  float inner = smoothstep(-0.2, -1.6, vBody.z);
  float burn = smoothstep(0.52, 0.78, room.r * 0.65 + lick.r * 0.45) * (0.15 + 1.1 * lick.b * lick.b) * exp(-max(fract((vBody.y - 4.6) / 3.75), 0.0) * 1.3);
  totalEmissiveRadiance += vec3(1.0, 0.27, 0.045) * burn * inner * uEmber;
}`,
        light: LAMP_GLSL,
      }),
      Math.max(1, sites.length)
    );
    sites.forEach((site, i) => this.set(i, site, unit));
    this.mesh.count = sites.length;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  set(i: number, { x, y = 0, z, yaw, size = 1, tall = 1 }: Site, unit = 0.001) {
    this.mesh.setMatrixAt(
      i,
      matrix.compose(
        position.set(x, y, z),
        rotation.copy(aim(yaw, 0, 0)),
        scale.set(unit * size, unit * size * tall, unit * size)
      )
    );
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const position = new Vector3();
const scale = new Vector3();
const matrix = new Matrix4();
const rotation = new Quaternion();

export interface Drape {
  x: number;
  y: number;
  z: number;
  yaw: number;
  wide: number;
  high: number;
}

export function cloth(
  stage: CineStage,
  colour: BufferGeometry | null,
  drapes: readonly Drape[],
  hex: number,
  flying = false,
  glow = 0
) {
  const geometry = colour ?? new PlaneGeometry(1, 1, 14, 10);
  if (!colour) geometry.translate(flying ? 0.5 : 0, flying ? 0 : -0.5, 0);
  const mesh = new InstancedMesh(
    geometry,
    lit(
      stage.env,
      new MeshLambertMaterial({ color: hex, side: 2, vertexColors: !!colour }),
      {
        key: flying ? "flying" : "hanging",
        vertexHead: "varying vec2 vWeave;\nuniform float uGlow;",
        vertex: flying
          ? `vWeave = position.xy;
float seed = instanceMatrix[3].x * 9000.0;
float k = position.x;
float gust = 1.0 + 0.9 * step(0.001, uGlow);
transformed.z += (sin(k * 7.0 - uTime * 6.1 + seed + position.y * 1.2) * 0.11 + sin(k * 12.0 - uTime * 9.3 + position.y * 3.0 + seed) * 0.045) * smoothstep(0.0, 0.35, k) * 1.4 * gust;
transformed.x -= 0.07 * k * (gust - 1.0) * (1.0 + sin(uTime * 3.1 + position.y * 2.0));
transformed.y -= 0.16 * k * k + (0.03 * sin(k * 5.0 - uTime * 4.0 + seed) + 0.07 * (gust - 1.0) * sin(k * 6.0 - uTime * 5.2)) * k;`
          : `vWeave = position.xy;
float seed = mod(instanceMatrix[3].x * 5000.0 + instanceMatrix[3].y * 9000.0 + instanceMatrix[3].z * 3100.0, 61.0);
float low = -position.y;
float across = position.x;
float breeze = sin(uTime * 1.3 + seed) + 0.5 * sin(uTime * 2.3 + seed * 1.9 + across * 2.0);
transformed.x *= 1.0 - low * (0.05 + 0.13 * fract(seed * 0.37));
transformed.x += low * (0.13 * sin(seed * 2.3) + 0.05 * breeze);
transformed.y -= (0.05 + 0.07 * fract(seed * 0.71)) * (1.0 - 4.0 * across * across) * (1.0 - 0.4 * low);
transformed.y += across * 0.1 * sin(seed * 3.1);
transformed.y -= low * low * (0.1 * across * sin(seed * 1.3) + 0.035 * sin(across * 4.0 + seed * 1.7) + 0.022 * sin(across * 15.0 + seed * 2.1));
transformed.z += 0.2 + (sin(across * 9.0 + seed) * 0.09 + sin(across * 18.0 + seed * 1.7) * 0.035) * (0.25 + low) + 0.11 * low * (1.1 + breeze);`,
        uniforms: { uGlow: { value: glow } },
        fragmentHead: "varying vec2 vWeave;\nuniform float uGlow;",
        color:
          "diffuseColor.rgb *= 0.82 + 0.3 * textureLod(tNoise, vec3(vWeave * 0.8 + vCine.xz * 40.0, 0.4), 0.0).b;",
        emissive: /* glsl */ `
{
  vec3 facet = normalize(cross(dFdx(vCine), dFdy(vCine)));
  if (dot(facet, cameraPosition - vCine) < 0.0) facet = -facet;
  normal = normalize(mix(normal, (viewMatrix * vec4(facet, 0.0)).xyz, 0.85));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.5, 0.26) * uGlow * (0.16 + 1.1 * pow(max(0.0, dot(facet, normalize(vec3(-0.75, -0.2, 0.62)))), 1.6));
}`,
      }
    ),
    Math.max(1, drapes.length)
  );
  drapes.forEach(({ x, y, z, yaw, wide, high }, i) =>
    mesh.setMatrixAt(
      i,
      matrix.compose(
        position.set(x, y, z),
        rotation.copy(aim(yaw, 0, 0)),
        scale.set(wide * 0.001, high * 0.001, flying ? wide * 0.001 : 0.001)
      )
    )
  );
  mesh.count = drapes.length;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  stage.scene.add(mesh);
  return mesh;
}

export function barricade(): BufferGeometry {
  const hard: Part[] = [];
  const soft: Smooth[] = [];
  for (let i = 0; i < 150; i++) {
    const u = noise(i * 3.1);
    const x = (u - 0.5) * 7.4;
    const row = Math.floor(noise(i * 7.7) * 4);
    hard.push(
      box(
        0.2 + 0.14 * noise(i),
        0.17,
        0.2,
        [0x4a4844, 0x57534c, 0x3f3d3a][i % 3]!,
        {
          x,
          y: 0.09 + row * 0.17,
          z: (noise(i * 5.3) - 0.5) * (1.0 - row * 0.2),
          ry: noise(i * 9.1) * 0.8,
        }
      )
    );
  }
  for (let i = 0; i < 13; i++)
    hard.push(
      box(0.14, 0.05, 1.8 + noise(i), [0x5a4632, 0x4a3a2a, 0x6a553c][i % 3]!, {
        x: (i / 12 - 0.5) * 7,
        y: 0.72 + 0.2 * noise(i * 3),
        z: 0.1,
        rx: -0.3 + 0.6 * noise(i * 5),
        ry: (noise(i * 7) - 0.5) * 2.2,
      })
    );
  for (let i = 0; i < 14; i++)
    soft.push([
      bag(0.62, 0.2, 0.34, 0, 0, 0, 10)
        .rotateY((noise(i * 3.3) - 0.5) * 0.4)
        .translate(
          -3 + (i % 7) * 0.68 + (i > 6 ? 0.3 : 0),
          0.78 + (i > 6 ? 0.2 : 0),
          0.02
        ),
      i % 2 ? 0x74694f : 0x6a6049,
    ]);
  for (const s of [-1, 1])
    hard.push(
      part(new TorusGeometry(0.58, 0.045, 8, 28), 0x4a3826, {
        x: 2.4 + s * 0.1,
        y: 0.95,
        z: s * 0.5,
        ry: 0.2,
        rx: 0.25,
      })
    );
  for (let k = 0; k < 5; k++)
    hard.push(
      box(0.04, 1.12, 0.04, 0x4a3826, {
        x: 2.5,
        y: 0.95,
        z: 0.5,
        rz: (k / 5) * Math.PI,
        ry: 0.2,
        rx: 0.25,
      })
    );
  return fuse(soft, hard);
}

export function fist(): BufferGeometry {
  return fuse(
    [
      [
        new SphereGeometry(0.072, 14, 10).scale(1, 1, 1.9).translate(0, 0, 0.5),
        0x6a6547,
      ],
    ],
    [
      tube(0.024, 0.024, 0.86, 0x77704f, { z: 0 }, 12),
      tube(0.05, 0.024, 0.14, 0x6a6547, { z: 0.38 }, 12),
      box(0.012, 0.07, 0.03, 0x3a3830, { y: 0.045, z: 0.1 }),
    ]
  );
}

export function lampPost(bent = 0): BufferGeometry {
  return fuse(
    [
      [
        bone(
          [
            [0, 0, 0, 0.09],
            [0, 2, 0.02, 0.055],
            [0.1 * bent, 3.6, 0.03, 0.045],
            [0.7 * bent, 4.6, 0.04, 0.04],
          ],
          9,
          4,
          [1, 0, 0]
        ),
        0x2c2f2c,
      ],
    ],
    [
      rod(0.16, 0.5, 0x2c2f2c, { y: 0.25 }, 10, 0.1),
      part(new CylinderGeometry(0.2, 0.12, 0.46, 6), 0x3a3f3b, {
        x: 0.78 * bent,
        y: 4.86,
        z: 0.04,
        rz: -0.5 * bent,
      }),
    ]
  );
}

export function kitchen(): BufferGeometry {
  const GREEN = 0x4d5238;
  const hard: Part[] = [
    part(new CylinderGeometry(0.52, 0.48, 0.72, 26), GREEN, { y: 1.12 }),
    part(new CylinderGeometry(0.55, 0.55, 0.05, 26), 0x5a5f45, { y: 1.49 }),
    part(new CylinderGeometry(0.46, 0.46, 0.02, 26), 0x776a4e, { y: 1.5 }),
    box(1.16, 0.5, 1.16, 0x3a3c2e, { y: 0.62 }),
    box(0.4, 0.28, 0.02, 0x1c1b18, { y: 0.6, z: 0.59 }),
    rod(0.075, 1.5, 0x2a2926, { x: 0.36, y: 2.0, z: -0.52 }, 12),
    rod(0.12, 0.08, 0x2a2926, { x: 0.36, y: 2.78, z: -0.52 }, 12),
    part(new CylinderGeometry(0.5, 0.5, 0.05, 26), 0x5a5f45, {
      y: 1.86,
      z: -0.52,
      rx: 1.25,
    }),
    box(0.08, 0.08, 2.5, 0x4a3a28, { x: -0.5, y: 0.5, z: -1.4, rx: 0.12 }),
    box(0.08, 0.08, 2.5, 0x4a3a28, { x: 0.5, y: 0.5, z: -1.4, rx: 0.12 }),
  ];
  for (const s of [-1, 1]) {
    hard.push(
      part(new TorusGeometry(0.5, 0.04, 8, 30), 0x33302b, {
        ry: HALF_PI,
        x: s * 0.72,
        y: 0.54,
      }),
      part(new CylinderGeometry(0.08, 0.08, 0.16, 12), 0x33302b, {
        rz: HALF_PI,
        x: s * 0.72,
        y: 0.54,
      })
    );
    for (let k = 0; k < 6; k++)
      hard.push(
        box(0.035, 0.98, 0.045, 0x4a3a28, {
          x: s * 0.72,
          y: 0.54,
          rx: (k / 6) * Math.PI,
        })
      );
  }
  return fuse([], hard);
}

export function pail(hex = 0x9b9a92): BufferGeometry {
  return fuse(
    [],
    [
      part(new CylinderGeometry(0.135, 0.1, 0.24, 18, 1, true), hex, {
        y: 0.12,
      }),
      part(new CylinderGeometry(0.1, 0.1, 0.01, 18), hex, { y: 0.01 }),
      part(new CylinderGeometry(0.12, 0.12, 0.005, 18), 0x7d6238, { y: 0.17 }),
      part(new TorusGeometry(0.135, 0.008, 6, 22), 0x74736c, {
        rx: HALF_PI,
        y: 0.24,
      }),
      part(new TorusGeometry(0.135, 0.006, 6, 18, Math.PI), 0x55544e, {
        y: 0.24,
      }),
    ]
  );
}

export function bowl(hex = 0xb9b4a4): BufferGeometry {
  return fuse(
    [],
    [
      part(new CylinderGeometry(0.095, 0.05, 0.06, 18, 1, true), hex, {
        y: 0.03,
      }),
      part(new CylinderGeometry(0.05, 0.05, 0.006, 14), hex, { y: 0.003 }),
      part(new CylinderGeometry(0.082, 0.082, 0.004, 18), 0x776a4e, {
        y: 0.045,
      }),
    ]
  );
}

export function ladle(): BufferGeometry {
  return fuse(
    [],
    [
      tube(0.009, 0.009, 0.62, 0x6d6c66, { z: 0.31 }, 8),
      part(
        new SphereGeometry(0.06, 14, 8, 0, Math.PI * 2, HALF_PI, HALF_PI),
        0x7d7c75,
        { y: 0.01, z: 0.66 }
      ),
      part(new CylinderGeometry(0.052, 0.052, 0.004, 14), 0x6f6248, {
        y: 0.004,
        z: 0.66,
      }),
    ]
  );
}

export function cellarRoom(): BufferGeometry {
  const stone = new Mason();
  const WALL = 0x6c6154;
  const wide = 2.9;
  const front = -2.6;
  const back = 3.4;
  const foot = -1.55;
  const top = 0.86;
  const [l, r, lo, hi] = [-1.05, 1.05, 0.05, 0.62];
  const slab = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    hex: number
  ) =>
    stone.hex(
      [
        [x0, y0, z0],
        [x1, y0, z0],
        [x1, y0, z1],
        [x0, y0, z1],
        [x0, y1, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      hex
    );
  slab(-wide - 0.9, l, foot, top + 0.6, front - 0.56, front - 0.4, WALL);
  slab(r, wide + 0.9, foot, top + 0.6, front - 0.56, front - 0.4, WALL);
  slab(
    -wide - 0.9,
    wide + 0.9,
    top + 0.35,
    top + 0.6,
    front - 0.6,
    back + 0.9,
    WALL
  );
  slab(-wide - 0.4, l, foot, top + 0.2, front - 0.55, front, WALL);
  slab(r, wide + 0.4, foot, top + 0.2, front - 0.55, front, WALL);
  slab(l - 0.02, r + 0.02, foot, lo, front - 0.55, front, WALL);
  slab(l - 0.02, r + 0.02, hi, top + 0.2, front - 0.55, front, WALL);
  slab(-wide - 0.4, -wide, foot, top + 0.2, front - 0.1, back + 0.4, WALL);
  slab(wide, wide + 0.4, foot, top + 0.2, front - 0.1, back + 0.4, WALL);
  slab(-wide - 0.4, wide + 0.4, foot, top + 0.2, back, back + 0.4, WALL);
  slab(-wide - 0.4, wide + 0.4, foot - 0.2, foot, front, back, 0x4a4238);
  slab(
    -wide - 0.4,
    wide + 0.4,
    top,
    top + 0.3,
    front - 0.6,
    back + 0.4,
    0x5d5346
  );
  for (let i = 0; i < 4; i++)
    slab(
      -wide,
      wide,
      top - 0.17,
      top,
      front + 0.7 + i * 1.5,
      front + 0.88 + i * 1.5,
      0x3f3022
    );
  for (let i = 0; i < 5; i++)
    slab(
      l + 0.22 + i * 0.415,
      l + 0.242 + i * 0.415,
      lo,
      hi,
      front - 0.34,
      front - 0.318,
      0x23211f
    );
  return stone.build();
}

export function crateTable(): BufferGeometry {
  return fuse(
    [],
    [
      box(0.72, 0.05, 0.5, 0x6a5136, { y: 0.62 }),
      ...[-1, 1].flatMap((s) => [
        box(0.05, 0.6, 0.46, 0x5a4530, { x: s * 0.3, y: 0.3 }),
        box(0.6, 0.1, 0.03, 0x5a4530, { y: 0.36, z: s * 0.22 }),
      ]),
      part(new CylinderGeometry(0.06, 0.07, 0.012, 16), 0x8d887a, {
        x: 0.02,
        y: 0.652,
      }),
      part(new CylinderGeometry(0.018, 0.022, 0.12, 12), 0xd8ceb0, {
        x: 0.02,
        y: 0.71,
      }),
      part(new CylinderGeometry(0.042, 0.036, 0.09, 16), 0xa9a493, {
        x: -0.22,
        y: 0.69,
        z: 0.08,
      }),
    ]
  );
}

export function stool(): BufferGeometry {
  return fuse(
    [],
    [
      box(1.5, 0.05, 0.34, 0x5d4730, { y: 0.45 }),
      ...[-1, 1].map((s) =>
        box(0.06, 0.45, 0.3, 0x4d3a27, { x: s * 0.6, y: 0.22 })
      ),
    ]
  );
}

export { SOOT };
