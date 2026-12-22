import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  SphereGeometry,
  Vector3,
} from "three";
import { box, type Part, part } from "../../arsenal/parts";
import { still } from "./convoy";
import { Mason } from "./mason";
import { noise } from "./shots";
import type { Smooth } from "./superfort";

type Knot = [x: number, y: number, z: number, r: number, flat?: number];

const ahead = new Vector3();
const side = new Vector3();
const over = new Vector3();
const spot = new Vector3();

export function bone(
  knots: Knot[],
  sides = 12,
  steps = 4,
  up: [number, number, number] = [0, 0, 1]
): BufferGeometry {
  const at = (u: number, k: number) => {
    const i = Math.min(knots.length - 2, Math.floor(u));
    const f = u - i;
    const p = knots[Math.max(0, i - 1)]![k] ?? 1;
    const a = knots[i]![k] ?? 1;
    const b = knots[i + 1]![k] ?? 1;
    const q = knots[Math.min(knots.length - 1, i + 2)]![k] ?? 1;
    return (
      0.5 *
      (2 * a +
        (b - p) * f +
        (2 * p - 5 * a + 4 * b - q) * f * f +
        (3 * a - p - 3 * b + q) * f ** 3)
    );
  };
  const rings = (knots.length - 1) * steps + 1;
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < rings; i++) {
    const u = Math.min(knots.length - 1.0001, i / steps);
    const h = 0.02;
    const lo = Math.max(0, u - h);
    const hi = Math.min(knots.length - 1.0001, u + h);
    ahead
      .set(at(hi, 0) - at(lo, 0), at(hi, 1) - at(lo, 1), at(hi, 2) - at(lo, 2))
      .normalize();
    side.crossVectors(ahead, over.set(...up));
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    over.crossVectors(side, ahead).normalize();
    const r = Math.max(0.0001, at(u, 3));
    const flat = at(u, 4);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      spot
        .set(at(u, 0), at(u, 1), at(u, 2))
        .addScaledVector(side, Math.cos(a) * r)
        .addScaledVector(over, Math.sin(a) * r * flat);
      position.push(spot.x, spot.y, spot.z);
    }
  }
  for (let i = 0; i < rings - 1; i++)
    for (let j = 0; j < sides; j++) {
      const n = (j + 1) % sides;
      const a = i * sides + j;
      const b = i * sides + n;
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  for (const [ring, flip] of [
    [0, false],
    [rings - 1, true],
  ] as const) {
    const mid = position.length / 3;
    const u = ring ? knots.length - 1.0001 : 0;
    position.push(at(u, 0), at(u, 1), at(u, 2));
    for (let j = 0; j < sides; j++) {
      const a = ring * sides + j;
      const b = ring * sides + ((j + 1) % sides);
      if (flip) index.push(mid, b, a);
      else index.push(mid, a, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const normal = geometry.getAttribute("normal");
  const place = geometry.getAttribute("position");
  let sum = 0;
  const ring = Math.floor(rings / 2) * sides;
  const mid = [0, 0, 0];
  for (let j = 0; j < sides; j++) {
    mid[0]! += place.getX(ring + j) / sides;
    mid[1]! += place.getY(ring + j) / sides;
    mid[2]! += place.getZ(ring + j) / sides;
  }
  for (let j = 0; j < sides; j++)
    sum +=
      normal.getX(ring + j) * (place.getX(ring + j) - mid[0]!) +
      normal.getY(ring + j) * (place.getY(ring + j) - mid[1]!) +
      normal.getZ(ring + j) * (place.getZ(ring + j) - mid[2]!);
  if (sum < 0) {
    for (let i = 0; i < index.length; i += 3) {
      const swap = index[i + 1]!;
      index[i + 1] = index[i + 2]!;
      index[i + 2] = swap;
    }
    geometry.setIndex(index);
    geometry.computeVertexNormals();
  }
  return geometry;
}

const PLASTER = 0xa9a59b;
const WORN = 0x938e83;

function orb(
  r: number,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1
) {
  return new SphereGeometry(r, 16, 12).scale(sx, sy, sz).translate(x, y, z);
}

function child(k: number, ring: number): Smooth[] {
  const girl = k % 2 === 0;
  const lift = [0.55, 0.15, 0.7, 0.3, 0.6, 0.2][k]!;
  const lean = [-0.12, 0.08, -0.05, 0.12, -0.1, 0.05][k]!;
  const reach = ring * Math.sin(Math.PI / 6);
  const inward = ring * (1 - Math.cos(Math.PI / 6));
  const out: BufferGeometry[] = [
    bone(
      [
        [0, 0.6, 0, 0.15, 0.8],
        [lean * 0.3, 0.78, -0.02, 0.135, 0.8],
        [lean * 0.7, 0.96, -0.04, 0.155, 0.78],
        [lean, 1.08, -0.05, 0.11, 0.8],
        [lean * 1.1, 1.15, -0.04, 0.055],
      ],
      16
    ),
    orb(0.13, lean * 1.2, 1.28, -0.02, 0.92, 1.08, 1),
    orb(0.137, lean * 1.2, 1.315, -0.05, 0.98, 0.95, 0.98),
    bone([
      [0.08, 0.62, 0, 0.085],
      [0.1, 0.34, 0.03, 0.06],
      [0.1, 0.06, -0.02, 0.043],
      [0.1, 0.03, 0.09, 0.04],
    ]),
    bone([
      [-0.08, 0.62, 0, 0.085],
      [-0.12, 0.4 + lift * 0.1, 0.1 + lift * 0.22, 0.062],
      [-0.16, 0.12 + lift * 0.2, -0.08 + lift * 0.2, 0.043],
      [-0.17, 0.08 + lift * 0.18, 0.04 + lift * 0.26, 0.038],
    ]),
  ];
  for (const hand of [-1, 1])
    out.push(
      bone(
        [
          [lean + hand * 0.12, 1.06, -0.05, 0.05],
          [lean * 0.6 + hand * 0.36, 0.95, inward * 0.3, 0.038],
          [
            hand * reach,
            1.0 + 0.07 * Math.sin(((hand > 0 ? k + 5 : k) % 6) * 2),
            inward,
            0.036,
          ],
        ],
        9
      )
    );
  if (girl)
    out.push(
      bone(
        [
          [0, 0.86, -0.02, 0.15, 0.85],
          [0, 0.7, 0, 0.22, 0.85],
          [-lean, 0.5, -0.02, 0.33, 0.82],
          [-lean, 0.48, -0.02, 0.3, 0.82],
        ],
        18
      ),
      orb(0.06, lean * 1.2 - 0.1, 1.38, -0.08, 1.5, 0.7, 0.5)
    );
  const a = (k / 6) * Math.PI * 2;
  return out.map((geometry): Smooth => [
    geometry
      .rotateY(Math.PI)
      .translate(0, 0, ring)
      .rotateY(a)
      .translate(0, 1.02, 0),
    k % 3 ? PLASTER : WORN,
  ]);
}

export function roundDance(): BufferGeometry {
  const ring = 1.62;
  const soft: Smooth[] = Array.from({ length: 6 }, (_, k) =>
    child(k, ring)
  ).flat();
  const croc: Knot[] = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    const a = 3.6 - u * 4.4;
    const r = 0.92 - 0.45 * u;
    croc.push([
      Math.cos(a) * r,
      1.1 + 0.05 + 0.13 * Math.sin(u * 3.1),
      Math.sin(a) * r,
      0.03 + 0.2 * Math.sin(Math.min(1, u * 1.15) * 1.7) ** 1.3,
      0.75,
    ]);
  }
  soft.push([bone(croc, 14, 4, [0, 1, 0]), 0x7f7e74]);
  const [hx, hy, hz] = croc.at(-1)!;
  soft.push(
    [
      bone(
        [
          [hx, hy, hz, 0.19, 0.75],
          [hx * 0.6, hy + 0.22, hz * 0.4, 0.17, 0.7],
          [hx * 0.2, hy + 0.55, hz * -0.3, 0.11, 0.6],
          [hx * -0.1, hy + 0.82, hz * -0.7, 0.07, 0.6],
        ],
        12
      ),
      0x7f7e74,
    ],
    [
      bone(
        [
          [hx * 0.7, hy + 0.05, hz * 0.5, 0.15, 0.6],
          [hx * -0.1, hy + 0.2, hz * -0.6, 0.11, 0.5],
          [hx * -0.7, hy + 0.36, hz * -1.5, 0.06, 0.5],
        ],
        12
      ),
      0x77766c,
    ]
  );
  const hard: Part[] = [
    part(new CylinderGeometry(2.15, 2.3, 0.9, 40), 0x8a857a, { y: 0.55 }),
    part(new CylinderGeometry(2.25, 2.25, 0.12, 40), 0x99948a, { y: 0.98 }),
    part(new CylinderGeometry(3.6, 3.7, 0.12, 48), 0x4a4a46, { y: 0.08 }),
  ];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    if (i === 7 || i === 8 || i === 26) continue;
    hard.push(
      box(0.66, 0.5, 0.36, noise(i) > 0.5 ? 0x8a857a : 0x7d786e, {
        ry: Math.PI / 2 - a,
        x: Math.cos(a) * 3.9,
        z: Math.sin(a) * 3.9,
        y: 0.25,
      })
    );
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    soft.push([
      orb(0.24, Math.cos(a) * 3.1, 0.26, Math.sin(a) * 3.1, 1.1, 0.72, 1.1),
      0x7f7e74,
    ]);
  }
  for (let i = 0; i < 26; i++) {
    const a = noise(i * 3) * 6.28;
    const r = 4.3 + noise(i * 5) * 5;
    const s = 0.08 + 0.24 * noise(i * 7) ** 2.4;
    hard.push(
      box(s * 1.6, s, s, i % 4 ? 0x5a554d : 0x4e4139, {
        ry: a * 3,
        rx: noise(i) - 0.5,
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        y: s * 0.3,
      })
    );
  }
  return still(soft, hard);
}

function drape(
  levels: [y: number, w: number, d: number, x?: number, z?: number][],
  pleats: number,
  deep: number,
  sides = 84
): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  levels.forEach(([y, w, d, x = 0, z = 0], i) => {
    const loose = deep * (1 - i / (levels.length - 1)) ** 0.8;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const fold =
        1 +
        loose *
          (0.6 * Math.cos(a * pleats + y * 0.05) +
            0.4 * Math.cos(a * (pleats * 1.7) + 1.3 - y * 0.08));
      position.push(x + Math.cos(a) * w * fold, y, z + Math.sin(a) * d * fold);
    }
  });
  for (let i = 0; i < levels.length - 1; i++)
    for (let j = 0; j < sides; j++) {
      const n = (j + 1) % sides;
      const a = i * sides + j;
      const b = i * sides + n;
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const CONCRETE = 0x8f8d86;

export function motherland(): BufferGeometry {
  const soft: Smooth[] = [
    [
      drape(
        [
          [0, 6.6, 6.2, 0.4, 0.6],
          [5, 5.9, 5.6, 0.4, 0.7],
          [11, 5.3, 4.9, 0.3, 0.6],
          [17, 4.8, 4.1, 0.1, 0.3],
          [22, 4.2, 3.4, 0, 0.1],
          [26, 3.3, 2.6, 0, 0],
          [28.5, 3.1, 2.4, 0, 0.1],
          [31.5, 3.6, 2.7, 0, 0.3],
          [34.5, 3.8, 2.5, 0, 0.3],
          [36.6, 3.2, 2.1, 0, 0.2],
          [38, 1.7, 1.5, 0, 0.3],
          [39.4, 1.25, 1.25, 0.1, 0.5],
          [41, 1.2, 1.2, 0.2, 0.7],
        ],
        11,
        0.13
      ),
      CONCRETE,
    ],
    [orb(2.5, 0.4, 43.1, 1, 0.86, 1.16, 1), CONCRETE],
    [orb(2.95, 0.2, 43.9, 0.1, 0.94, 0.94, 1.06), CONCRETE],
    [
      bone(
        [
          [0, 43.8, -1, 2.3],
          [-0.8, 42.8, -3.6, 1.9, 0.75],
          [-1.7, 41.8, -6.2, 1.2, 0.6],
          [-2.6, 41.8, -8.6, 0.15],
        ],
        12
      ),
      CONCRETE,
    ],
    [
      bone(
        [
          [-3, 35.4, 0.2, 1.7],
          [-5, 38.6, 0.4, 1.45],
          [-6.2, 43.2, 0.8, 1.2],
          [-7, 48, 1.3, 0.95],
          [-7.5, 51.2, 1.7, 1.0],
          [-7.6, 52.4, 1.8, 0.7],
        ],
        16
      ),
      CONCRETE,
    ],
    [
      bone(
        [
          [3, 35.4, 0.1, 1.7],
          [6.6, 35.8, -0.6, 1.4],
          [10.8, 37, -1.4, 1.1],
          [15, 38.9, -2.2, 0.8],
          [17.2, 40, -2.6, 0.75, 0.5],
          [19.2, 41.3, -2.9, 0.3, 0.5],
        ],
        16
      ),
      CONCRETE,
    ],
    [
      bone(
        [
          [3.4, 36.2, -1.2, 1.6, 0.35],
          [6, 33.6, -4.6, 2.5, 0.3],
          [8.6, 29.8, -8.2, 3.1, 0.22],
          [10, 25.4, -12.6, 3.4, 0.18],
          [12.6, 22.4, -16.6, 2.9, 0.16],
          [14.6, 21.4, -19.6, 0.6, 0.2],
        ],
        20,
        6
      ),
      CONCRETE,
    ],
    [
      bone(
        [
          [-3.2, 36, -1.2, 1.5, 0.35],
          [-4.2, 31.6, -4.4, 2.3, 0.28],
          [-3.6, 25.6, -7.4, 2.8, 0.2],
          [-4.6, 19.6, -10.8, 2.6, 0.18],
          [-3.6, 15.4, -14, 0.5, 0.2],
        ],
        20,
        6
      ),
      CONCRETE,
    ],
  ];
  const mason = new Mason();
  const base = [-7.6, 51.6, 1.8] as const;
  const tip = [-10.4, 85, 4.4] as const;
  const at = (u: number, w: number, d: number): [number, number, number] => [
    base[0] + (tip[0] - base[0]) * u + w,
    base[1] + (tip[1] - base[1]) * u - w * 0.08,
    base[2] + (tip[2] - base[2]) * u + d,
  ];
  for (const [a, b, wa, wb, d] of [
    [-0.1, 0.02, 0.5, 0.5, 0.45],
    [0.02, 0.045, 3.1, 3.1, 0.6],
    [0.045, 0.9, 1.45, 1.05, 0.3],
    [0.9, 1, 1.05, 0.06, 0.22],
  ] as const)
    mason.hex(
      [
        at(a, -wa, -d),
        at(a, wa, -d),
        at(a, wa, d),
        at(a, -wa, d),
        at(b, -wb, -d),
        at(b, wb, -d),
        at(b, wb, d),
        at(b, -wb, d),
      ],
      0x9a9d9e
    );
  soft.push([mason.build(), 0xffffff]);
  return still(soft, [box(17, 2, 17, 0x7f7d77, { y: -1 })]);
}

export function kurgan(): BufferGeometry {
  const rings = 26;
  const sides = 72;
  const mason = new Mason();
  const high = (r: number, a: number) => {
    const u = Math.max(0, 1 - r / 210);
    const s = u * u * (3 - 2 * u);
    return (
      26 * Math.min(1, s * 1.12) +
      0.9 * Math.sin(a * 5 + r * 0.05) * Math.min(1, r / 60) * u
    );
  };
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      const p = (k: number, l: number): [number, number, number] => {
        const r = 210 * (k / rings) ** 1.1;
        const a = (l / sides) * Math.PI * 2;
        return [Math.cos(a) * r, high(r, a) - 0.4, Math.sin(a) * r];
      };
      mason.quad(p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), p(i, j), 0xb9c1c9);
    }
  const geometry = mason.build();
  const place = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal") as BufferAttribute;
  for (let i = 0; i < place.count; i++) {
    const x = place.getX(i);
    const z = place.getZ(i);
    const h = (u: number, v: number) =>
      high(Math.hypot(u, v), Math.atan2(v, u));
    spot
      .set(h(x - 1, z) - h(x + 1, z), 2, h(x, z - 1) - h(x, z + 1))
      .normalize();
    normal.setXYZ(i, spot.x, spot.y, spot.z);
  }
  return still([[geometry, 0xffffff]]);
}

export function kurganHeight(r: number, a: number) {
  const u = Math.max(0, 1 - r / 210);
  const s = u * u * (3 - 2 * u);
  return (
    26 * Math.min(1, s * 1.12) +
    0.9 * Math.sin(a * 5 + r * 0.05) * Math.min(1, r / 60) * u -
    0.4
  );
}
