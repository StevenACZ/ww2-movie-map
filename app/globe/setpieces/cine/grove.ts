import {
  BufferAttribute,
  BufferGeometry,
  Color,
  IcosahedronGeometry,
  Vector3,
} from "three";
import { limb } from "./men";
import { noise } from "./shots";
import { fuse, type Smooth } from "./superfort";

type Lobe = readonly [x: number, y: number, z: number, r: number];

interface Species {
  lobes: readonly Lobe[];
  squash: number;
  low: number;
  high: number;
  bark: number;
  trunk: number;
}

const SPECIES: readonly Species[] = [
  {
    lobes: [
      [0, 0.62, 0, 0.27],
      [0.2, 0.52, 0.08, 0.2],
      [-0.2, 0.55, -0.07, 0.21],
      [0.05, 0.8, -0.04, 0.18],
      [-0.07, 0.47, 0.2, 0.19],
      [0.09, 0.5, -0.21, 0.19],
      [-0.12, 0.73, 0.1, 0.17],
    ],
    squash: 0.86,
    low: 0x1f2f10,
    high: 0x7d8f3a,
    bark: 0x4a3f31,
    trunk: 0.026,
  },
  {
    lobes: [
      [0, 0.4, 0, 0.12],
      [0.03, 0.53, 0.02, 0.125],
      [-0.03, 0.66, 0.01, 0.115],
      [0.02, 0.78, -0.02, 0.095],
      [0, 0.89, 0, 0.07],
      [-0.04, 0.32, -0.05, 0.09],
    ],
    squash: 1.25,
    low: 0x24360f,
    high: 0x8a9c48,
    bark: 0x55493a,
    trunk: 0.017,
  },
  {
    lobes: [
      [0, 0.42, 0, 0.36],
      [0.3, 0.3, 0.1, 0.28],
      [-0.3, 0.34, -0.12, 0.29],
      [0.05, 0.62, 0.05, 0.26],
      [-0.08, 0.28, 0.32, 0.27],
      [0.12, 0.3, -0.33, 0.27],
    ],
    squash: 0.8,
    low: 0x1c2b12,
    high: 0x6d8138,
    bark: 0x43392d,
    trunk: 0.03,
  },
];

export function leafy(kind: number, cards: number, card = 0.031) {
  const { lobes, squash, low, high, bark, trunk } = SPECIES[kind]!;
  let seed = kind * 71.3 + 3;
  const next = () => {
    seed += 1.732;
    return noise(seed);
  };
  const total = lobes.reduce((sum, lobe) => sum + lobe[3] ** 2, 0);
  const position: number[] = [];
  const normal: number[] = [];
  const colour: number[] = [];
  const dark = new Color(low);
  const pale = new Color(high);
  const tint = new Color();
  const out = new Vector3();
  const face = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const centre = new Vector3();
  const corner = new Vector3();
  for (const [lx, ly, lz, r] of lobes) {
    const many = Math.round((cards * r * r) / total);
    for (let i = 0; i < many; i++) {
      const y = 1 - (2 * (i + 0.5)) / many;
      const ring = Math.sqrt(1 - y * y);
      const turn = i * 2.39996 + next() * 0.7;
      out.set(Math.cos(turn) * ring, y, Math.sin(turn) * ring);
      const swell =
        0.86 +
        0.2 * Math.sin(out.x * 7 + lx * 40) * Math.sin(out.y * 6 + ly * 30) +
        0.24 * (next() - 0.35);
      centre.set(
        lx + out.x * r * swell,
        ly + out.y * r * swell * squash,
        lz + out.z * r * swell
      );
      if (
        lobes.some(
          ([ox, oy, oz, or]) =>
            or !== r &&
            Math.hypot(centre.x - ox, (centre.y - oy) / squash, centre.z - oz) <
              or * 0.72
        )
      )
        continue;
      face
        .set(next() - 0.5, next() - 0.5, next() - 0.5)
        .multiplyScalar(1.5)
        .add(out)
        .normalize();
      a.set(next() - 0.5, next() - 0.5, next() - 0.5)
        .cross(face)
        .normalize();
      b.crossVectors(face, a);
      const size = card * (0.6 + 0.8 * next());
      const light =
        0.16 +
        0.5 * Math.max(0, Math.min(1, (swell - 0.7) / 0.45)) +
        0.34 * Math.max(0, out.y) +
        0.24 * (next() - 0.5);
      tint
        .copy(dark)
        .lerp(pale, Math.max(0, Math.min(1, light)))
        .multiplyScalar(0.85 + 0.3 * next());
      out
        .addScaledVector(face, 0.45)
        .add(corner.set(0, 0.3, 0))
        .normalize();
      const points = [
        [-1, -0.25],
        [0.1, -0.75],
        [1, 0.15],
        [-0.1, 0.8],
      ] as const;
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const [u, v] = points[k]!;
        corner
          .copy(centre)
          .addScaledVector(a, u * size)
          .addScaledVector(b, v * size);
        position.push(corner.x, corner.y, corner.z);
        normal.push(out.x, out.y, out.z);
        colour.push(tint.r, tint.g, tint.b);
      }
    }
  }
  const leaves = new BufferGeometry();
  for (const [name, data] of [
    ["position", position],
    ["normal", normal],
    ["color", colour],
  ] as const)
    leaves.setAttribute(name, new BufferAttribute(new Float32Array(data), 3));
  const parts: Smooth[] = [[leaves, 0xffffff]];
  for (const [x, y, z, r] of lobes) {
    parts.push([
      new IcosahedronGeometry(r * 0.72, 1)
        .scale(1, squash, 1)
        .translate(x, y, z),
      new Color(low).multiplyScalar(0.55).getHex(),
    ]);
    const fork = Math.max(0.12, y * 0.5);
    parts.push([
      limb(
        [
          [0, fork * 0.7, 0, trunk * 0.7],
          [x * 0.4, fork + (y - fork) * 0.5, z * 0.4, trunk * 0.5],
          [x * 0.9, y, z * 0.9, trunk * 0.25],
        ],
        5
      ),
      bark,
    ]);
  }
  parts.push([
    limb(
      [
        [0, -0.03, 0, trunk * 1.7],
        [0.004, 0.04, 0.002, trunk * 1.15],
        [-0.006, 0.25, 0.004, trunk * 0.9],
        [0, 0.5, 0, trunk * 0.6],
      ],
      8
    ),
    bark,
  ]);
  return fuse(parts);
}

export function blades(
  seed: number,
  many: number,
  tall: number,
  wide: number,
  spread: number,
  low: number,
  high: number
) {
  const position: number[] = [];
  const normal: number[] = [];
  const colour: number[] = [];
  const dark = new Color(low);
  const pale = new Color(high);
  const tint = new Color();
  for (let i = 0; i < many; i++) {
    const at = (k: number) => noise(seed * 13.7 + i * 5.3 + k * 2.9);
    const angle = at(0) * Math.PI * 2;
    const r = spread * Math.sqrt(at(1));
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const h = tall * (0.5 + 0.5 * at(2));
    const turn = at(3) * Math.PI;
    const wx = Math.cos(turn) * wide * 0.5;
    const wz = Math.sin(turn) * wide * 0.5;
    const lx = (at(4) - 0.5) * h * 0.55 + x * 0.35;
    const lz = (at(5) - 0.5) * h * 0.55 + z * 0.35;
    const rows = [
      [0, 1],
      [0.55, 0.8],
      [1, 0.08],
    ] as const;
    const point = (row: number, side: number) => {
      const [u, w] = rows[row]!;
      tint.copy(dark).lerp(pale, u * (0.6 + 0.4 * at(6)));
      position.push(
        x + lx * u * u + wx * w * side,
        h * u,
        z + lz * u * u + wz * w * side
      );
      normal.push(-wz * 0.4, 1, wx * 0.4);
      colour.push(tint.r, tint.g, tint.b);
    };
    for (let k = 0; k < 2; k++)
      for (const flip of [1, -1]) {
        for (const [row, side] of [
          [k, -1],
          [k, 1],
          [k + 1, 1],
          [k, -1],
          [k + 1, 1],
          [k + 1, -1],
        ] as const)
          point(row, side * flip);
      }
  }
  const geometry = new BufferGeometry();
  for (const [name, data] of [
    ["position", position],
    ["normal", normal],
    ["color", colour],
  ] as const)
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(data), 3));
  return geometry;
}
