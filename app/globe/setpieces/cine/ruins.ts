import {
  type BufferGeometry,
  type InstancedMesh,
  InstancedMesh as Instances,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from "three";
import { aim } from "./aircraft";
import { lit } from "./env";
import { Mason, type P3 } from "./mason";
import { noise } from "./shots";
import { FROST_GLSL } from "./snow";
import type { CineStage } from "./stage";

export interface BlockLook {
  seed: number;
  bays: number;
  deep: number;
  floors: number;
  wall: number;
  loss: number;
  far?: boolean;
  skin?: [from: number, to: number];
}

const BAY = 3.1;
const STOREY = 3.7;
const THICK = 0.55;
const SOOT = 0x17140f;
const SLAB = 0x5d5952;
const BRICK = 0x5e4638;

export function shell({
  seed,
  bays,
  deep,
  floors,
  wall,
  loss,
  far = false,
  skin,
}: BlockLook): BufferGeometry {
  const mason = new Mason();
  const rnd = (k: number) => noise(seed * 17.3 + k * 1.91);
  const w = bays * BAY;
  const d = deep * BAY;
  const full = floors * STOREY + 0.9;
  const gap = [rnd(1) * w, rnd(2) * w];
  const wave = (x: number, k: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const e = f * f * (3 - 2 * f);
    return rnd(k + i) * (1 - e) + rnd(k + i + 1) * e;
  };
  const crest = (u: number, side: number) => {
    let h = full;
    for (const [i, at] of gap.entries()) {
      const wide = (0.16 + 0.26 * rnd(side * 7 + i)) * w;
      const bite = Math.max(0, 1 - Math.abs(u - at) / wide);
      h -=
        full *
        loss *
        (0.7 + 0.6 * rnd(side * 13 + i)) *
        bite ** 0.7 *
        (0.75 + 0.5 * wave(u * 0.9, side * 57));
    }
    h -= full * loss * 0.34 * Math.max(0, wave(u * 0.23, side * 91) - 0.45);
    if (h < full - 0.2) h += (wave(u * 1.6, side * 101) - 0.5) * 1.3;
    return Math.max(1.1, Math.min(full, h));
  };
  const face = (
    count: number,
    side: number,
    map: (u: number, out: number, y: number) => P3
  ) => {
    const pier = 0.86;
    const slab = (
      u0: number,
      u1: number,
      y0: number,
      a: number,
      b: number,
      low: number,
      high: number,
      thick = THICK
    ) => {
      if (Math.max(a, b) <= y0 + 0.05) return;
      a = Math.max(a, y0 + 0.02);
      b = Math.max(b, y0 + 0.02);
      mason.hex(
        [
          map(u0, 0, y0),
          map(u1, 0, y0),
          map(u1, thick, y0),
          map(u0, thick, y0),
          map(u0, 0, a),
          map(u1, 0, b),
          map(u1, thick, b),
          map(u0, thick, a),
        ],
        low,
        high
      );
    };
    const [start, stop] = skin ?? [0, count];
    for (let i = start; i <= stop; i++) {
      const u0 = Math.max(start * BAY, i * BAY - pier);
      const u1 = Math.min(stop * BAY, i * BAY + pier);
      const mid = (u0 + u1) / 2;
      const top = crest(mid, side);
      slab(u0, mid, 0, crest(u0, side), top, wall, wall);
      slab(mid, u1, 0, top, crest(u1, side), wall, wall);
      if (!far && i > start && i < stop)
        slab(
          mid - 0.34,
          mid + 0.34,
          0,
          top - 0.5,
          top - 0.7,
          wall,
          wall,
          -0.14
        );
    }
    for (let i = start; i < stop; i++) {
      const u0 = i * BAY + pier;
      const u1 = (i + 1) * BAY - pier;
      const left = crest(u0, side);
      const right = crest(u1, side);
      const top = Math.min(left, right);
      for (let k = 0; k <= floors; k++) {
        const y0 = k === 0 ? 0 : k * STOREY - 0.62;
        const y1 = k === floors ? full : k * STOREY + 0.92;
        if (y0 > top - 0.3) break;
        if (k < floors && !skin && rnd(side * 307 + i * 23 + k * 11) < 0.55) {
          const low = y1 - 0.05;
          const high = Math.min((k + 1) * STOREY - 0.6, top - 0.2);
          if (high > low + 0.5)
            mason.quad(
              map(u0, THICK * 0.8, low),
              map(u1, THICK * 0.8, low),
              map(u1, THICK * 0.8, high),
              map(u0, THICK * 0.8, high),
              0x0d0b09,
              0x16130f
            );
        }
        if (rnd(side * 211 + i * 17 + k * 5) < loss * 0.16 && k > 0) continue;
        const cut = Math.min(y1, left);
        slab(u0, u1, y0, cut, Math.min(y1, right), k ? SOOT : wall, wall);
        if (!far && k > 0 && k < floors && cut > y1 - 0.1)
          slab(u0 - 0.08, u1 + 0.08, y1 - 0.12, y1, y1, wall, wall, -0.16);
      }
    }
    if (!far)
      for (let k = 1; k <= floors; k += floors - 1)
        for (let i = start; i < stop; i++) {
          const y = k === 1 ? STOREY + 0.2 : full - 0.5;
          const u0 = i * BAY;
          const u1 = u0 + BAY;
          if (Math.min(crest(u0, side), crest(u1, side)) < y + 0.4) continue;
          mason.hex(
            [
              map(u0, -0.3, y),
              map(u1, -0.3, y),
              map(u1, 0.02, y),
              map(u0, 0.02, y),
              map(u0, -0.34, y + 0.3),
              map(u1, -0.34, y + 0.3),
              map(u1, 0.02, y + 0.3),
              map(u0, 0.02, y + 0.3),
            ],
            wall
          );
        }
  };
  face(bays, 1, (u, out, y) => [u - w / 2, y, d / 2 - out]);
  if (skin) return mason.build().translate(0, 0, -d / 2);
  face(bays, 2, (u, out, y) => [w / 2 - u, y, -d / 2 + out]);
  face(deep, 3, (u, out, y) => [w / 2 - out, y, d / 2 - u]);
  face(deep, 4, (u, out, y) => [-w / 2 + out, y, u - d / 2]);
  for (let i = 2; i < bays; i += far ? 4 : 2) {
    const x = i * BAY - w / 2;
    const top = crest(i * BAY, 5) * (0.55 + 0.4 * rnd(i * 41));
    const step = far ? d : d / 3;
    for (let z = -d / 2 + THICK; z < d / 2 - THICK - 0.1; z += step) {
      const z1 = Math.min(d / 2 - THICK, z + step);
      const a = top * (0.72 + 0.4 * rnd(i * 5 + z));
      const b = top * (0.72 + 0.4 * rnd(i * 5 + z1));
      mason.hex(
        [
          [x + 0.18, 0, z],
          [x - 0.18, 0, z],
          [x - 0.18, 0, z1],
          [x + 0.18, 0, z1],
          [x + 0.18, a, z],
          [x - 0.18, a, z],
          [x - 0.18, b, z1],
          [x + 0.18, b, z1],
        ],
        BRICK,
        0x40342c
      );
    }
  }
  for (let k = 1; k < floors; k++)
    for (let i = 0; i < bays; i += 2) {
      if (rnd(k * 61 + i * 7) < 0.28 + loss * 0.75) continue;
      const x0 = i * BAY - w / 2 + 0.2;
      const x1 = Math.min(w / 2 - 0.4, x0 + BAY * 2 - 0.4);
      const y = k * STOREY;
      if (crest((i + 1) * BAY, 1) < y + 1) continue;
      const back = rnd(k + i * 3) > 0.5 ? -1 : 1;
      const z0 = (back * d) / 2 - back * THICK;
      const z1 = z0 - back * d * (0.25 + 0.5 * rnd(k * 3 + i));
      const sag = 0.3 + 1.6 * rnd(k * 9 + i);
      const lo = Math.min(z0, z1);
      const hi = Math.max(z0, z1);
      const yl = lo === z1 ? y - sag : y;
      const yh = hi === z1 ? y - sag : y;
      mason.hex(
        [
          [x1, yl - 0.26, lo],
          [x0, yl - 0.26, lo],
          [x0, yh - 0.26, hi],
          [x1, yh - 0.26, hi],
          [x1, yl, lo],
          [x0, yl, lo],
          [x0, yh, hi],
          [x1, yh, hi],
        ],
        SLAB
      );
    }
  const n = far ? 5 : 9;
  const heap = (x: number, z: number) => {
    const edge =
      Math.min(1, (w / 2 + 3 - Math.abs(x)) / 5) *
      Math.min(1, (d / 2 + 3 - Math.abs(z)) / 5);
    return Math.max(
      -0.2,
      edge * (0.7 + 2.6 * loss * (0.4 + noise(x * 0.7 + z * 1.3 + seed)))
    );
  };
  for (let i = 0; i < n * 2; i++)
    for (let j = 0; j < n; j++) {
      const x0 = -w / 2 - 3 + ((w + 6) * i) / (n * 2);
      const x1 = -w / 2 - 3 + ((w + 6) * (i + 1)) / (n * 2);
      const z0 = -d / 2 - 3 + ((d + 6) * j) / n;
      const z1 = -d / 2 - 3 + ((d + 6) * (j + 1)) / n;
      mason.quad(
        [x0, heap(x0, z1), z1],
        [x1, heap(x1, z1), z1],
        [x1, heap(x1, z0), z0],
        [x0, heap(x0, z0), z0],
        0x4d4238
      );
    }
  if (!far)
    for (let i = 0; i < 46; i++) {
      const x = (rnd(i * 3 + 400) - 0.5) * (w + 5);
      const z = (rnd(i * 5 + 500) - 0.5) * (d + 5);
      const y = heap(x, z);
      const s = 0.25 + 0.9 * rnd(i + 600) ** 3;
      const long = rnd(i + 700) > 0.72 ? 3.4 : 1;
      const a = rnd(i + 800) * 6.3;
      const tilt = (rnd(i + 900) - 0.5) * 1.4;
      const c = Math.cos(a);
      const q = Math.sin(a);
      const corner = (u: number, v: number, k: number): P3 => {
        const lx = u * s * long * Math.cos(tilt) - k * s * 0.6 * Math.sin(tilt);
        const ly = u * s * long * Math.sin(tilt) + k * s * 0.6 * Math.cos(tilt);
        return [x + lx * c - v * s * q, y + ly, z + lx * q + v * s * c];
      };
      mason.hex(
        [
          corner(0.5, -0.5, 0),
          corner(-0.5, -0.5, 0),
          corner(-0.5, 0.5, 0),
          corner(0.5, 0.5, 0),
          corner(0.5, -0.5, 1),
          corner(-0.5, -0.5, 1),
          corner(-0.5, 0.5, 1),
          corner(0.5, 0.5, 1),
        ],
        long > 1 ? 0x231d18 : rnd(i + 950) > 0.5 ? BRICK : SLAB
      );
    }
  return mason.build();
}

const position = new Vector3();
const scale = new Vector3();
const matrix = new Matrix4();
const rotation = new Quaternion();

export interface Site {
  x: number;
  y?: number;
  z: number;
  yaw: number;
  size?: number;
  tall?: number;
}

const turn = new Quaternion();
const lateral = new Vector3(1, 0, 0);

export class Quarter {
  readonly mesh: InstancedMesh;
  static frost = { value: 1 };
  static ember = { value: 0 };

  constructor(stage: CineStage, geometry: BufferGeometry, sites: Site[]) {
    this.mesh = new Instances(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
        key: "ruin",
        uniforms: { uFrost: Quarter.frost, uEmber: Quarter.ember },
        vertexHead: "varying vec3 vBody;\nvarying vec3 vFace;",
        vertex: "vBody = position;\nvFace = normal;",
        fragmentHead:
          "varying vec3 vBody;\nvarying vec3 vFace;\nuniform float uFrost;\nuniform float uEmber;",
        color: /* glsl */ `
{
  vec2 q = vec2(vBody.x + vBody.z, vBody.y);
  float wide = length(fwidth(vBody));
  vec4 a = textureLod(tNoise, vec3(q * 0.021, 0.3 + vBody.z * 0.004), 0.0);
  vec4 b = textureLod(tNoise, vec3(q * vec2(0.09, 0.06), 0.6), 0.0);
  float bare = smoothstep(0.6, 0.68, a.r * 0.62 + b.r * 0.4);
  float near = smoothstep(0.3, 0.06, wide);
  vec2 course = vec2(q.x / 0.52 + 0.5 * floor(mod(q.y / 0.16, 2.0)), q.y / 0.16);
  vec2 joint = abs(fract(course) - 0.5);
  float lines = max(smoothstep(0.38, 0.47, joint.y), smoothstep(0.44, 0.49, joint.x));
  float lot = fract(sin(dot(floor(course), vec2(12.9898, 78.233))) * 43758.5453);
  vec3 brick = mix(vec3(0.17, 0.088, 0.06), vec3(0.27, 0.15, 0.105), mix(0.5, lot, near));
  brick = mix(brick, vec3(0.22, 0.2, 0.18), lines * near * 0.75);
  float masonry = step(0.06, dot(diffuseColor.rgb, vec3(0.33)));
  diffuseColor.rgb = mix(diffuseColor.rgb, brick, bare * masonry * 0.92);
  vec4 pock = textureLod(tNoise, vec3(q * 0.7, 0.2), 0.0);
  diffuseColor.rgb *= (0.68 + 0.5 * b.b) * (1.0 - 0.28 * smoothstep(0.7, 0.8, pock.r) * smoothstep(0.5, 0.1, wide));
  diffuseColor.rgb *= 1.0 - 0.55 * smoothstep(0.5, 0.78, a.b);
}`,
        emissive: /* glsl */ `
${FROST_GLSL}
if (uEmber > 0.0) {
  float inner = smoothstep(-0.02, -0.2, dot(vFace.xz, vBody.xz) / max(length(vBody.xz), 0.1));
  float lintel = smoothstep(0.3, 0.8, -vFace.y);
  vec4 lick = textureLod(tNoise, vec3(vBody.xz * 0.05, vCine.x * 3.0 + vBody.y * 0.04 - uTime * 0.09), 0.0);
  vec4 room = textureLod(tNoise, vec3(floor(vBody.xz / 6.2) * 0.17 + vCine.xz * 0.6, floor(vBody.y / 3.7) * 0.31), 0.0);
  float burn = smoothstep(0.42, 0.72, room.r * 0.65 + lick.r * 0.45) * (0.45 + 0.9 * lick.b);
  totalEmissiveRadiance += vec3(1.0, 0.27, 0.045) * burn * max(inner, lintel) * uEmber;
}`,
      }),
      sites.length
    );
    sites.forEach(({ x, y = 0, z, yaw, size = 1, tall = 1 }, i) => {
      rotation.copy(aim(yaw, 0, 0));
      this.mesh.setMatrixAt(
        i,
        matrix.compose(
          position.set(x, y, z),
          rotation,
          scale.set(0.001 * size, 0.001 * size * tall, 0.001 * size)
        )
      );
    });
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  topple(i: number, { x, y = 0, z, yaw }: Site, tilt: number) {
    rotation
      .copy(aim(yaw, 0, 0))
      .multiply(turn.setFromAxisAngle(lateral, tilt));
    this.mesh.setMatrixAt(
      i,
      matrix.compose(position.set(x, y, z), rotation, scale.setScalar(0.001))
    );
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
