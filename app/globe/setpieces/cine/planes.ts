import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  Vector4,
} from "three";
import { box, type Part, part, rod } from "../../arsenal/parts";
import { aim } from "./aircraft";
import { lit } from "./env";
import type { CineStage } from "./stage";
import { blade, fuse, type Smooth, spindle } from "./superfort";

const PAINT = 0xffffff;
const GLASS = 0x22333c;
const FRAME = 0x2e362f;
const DARK = 0x1c1e1f;
const TYRE = 0x141414;

export type Mark = "sun" | "star" | "raf" | "cross" | "red" | "stripes";
const MARKS: Record<Mark, number> = {
  sun: 1,
  star: 2,
  raf: 3,
  cross: 4,
  red: 5,
  stripes: 6,
};

export interface PlaneSpec {
  key: string;
  body: BufferGeometry;
  props: [x: number, y: number, z: number, r: number][];
  top: number;
  second?: number;
  under: number;
  cowl?: number;
  mark: Mark;
  early?: boolean;
  wing: [x: number, z: number, r: number];
  side: [z: number, y: number, r: number];
  band?: [z: number, width: number, colour: number];
  matte?: number;
  stripes?: [x: number, wide: number, z: number, deep: number];
}

export interface Ring {
  z: number;
  w: number;
  h: number;
  y?: number;
  square?: number;
}

export function loft(rings: Ring[], sides = 26): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  for (const { z, w, h, y = 0, square = 2 } of rings)
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const p = 2 / square;
      position.push(
        Math.sign(c) * Math.abs(c) ** p * w,
        y + Math.sign(s) * Math.abs(s) ** p * h,
        z
      );
    }
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < sides; j++) {
      const n = (j + 1) % sides;
      const a = i * sides + j;
      const b = i * sides + n;
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  for (const [ring, flip] of [
    [0, true],
    [rings.length - 1, false],
  ] as const) {
    const mid = position.length / 3;
    const { z, y = 0 } = rings[ring]!;
    position.push(0, y, z);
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
  return geometry;
}

type Rib = [x: number, z: number, chord: number, y: number, thick?: number];

export function wing(ribs: Rib[], hex = PAINT): Smooth[] {
  return [-1, 1].map((side) => [
    blade(
      ribs.map(([x, z, chord, y, thick = 0.13]) => ({
        at: [side * x, y, z] as [number, number, number],
        chord,
        thick,
      }))
    ),
    hex,
  ]);
}

export function fin(ribs: [y: number, z: number, chord: number][]): Smooth {
  return [
    blade(
      ribs.map(([y, z, chord]) => ({ at: [0, y, z], chord, thick: 0.09 })),
      true
    ),
    PAINT,
  ];
}

export function hood(
  rings: Ring[],
  bars: number[]
): { smooth: Smooth; hard: Part[] } {
  const hard: Part[] = [];
  for (const z of bars) {
    const i = Math.max(
      0,
      rings.findIndex((r, k) => k > 0 && r.z >= z && rings[k - 1]!.z <= z) - 1
    );
    const a = rings[i]!;
    const b = rings[i + 1]!;
    const u = (z - a.z) / (b.z - a.z);
    const w = a.w + (b.w - a.w) * u;
    const h = a.h + (b.h - a.h) * u;
    const y = (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * u;
    for (let k = 0; k <= 7; k++) {
      const p = (k / 7) * Math.PI;
      hard.push(
        box((w * Math.PI) / 7.4, 0.04, 0.06, FRAME, {
          x: Math.cos(p) * w,
          y: y + Math.sin(p) * h,
          z,
          rz: p + Math.PI / 2,
        })
      );
    }
  }
  return { smooth: [loft(rings, 20), GLASS], hard };
}

export function radial(z: number, r: number, spinner: number): Smooth[] {
  const parts: Smooth[] = [
    [
      spindle(
        [
          [z - 0.32, r * 0.9],
          [z - 0.3, 0],
        ],
        20
      ),
      DARK,
    ],
    [
      spindle(
        [
          [z - 0.3, 0.26],
          [z + 0.05, 0.2],
          [z + 0.16, spinner],
          [z + 0.34, spinner * 0.7],
          [z + 0.46, 0],
        ],
        14
      ),
      0x8d8f8a,
    ],
  ];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    parts.push([
      spindle(
        [
          [-0.1, 0],
          [-0.1, 0.075],
          [0.1, 0.075],
          [0.1, 0],
        ],
        7
      ).translate(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, z - 0.24),
      0x4c4d4b,
    ]);
  }
  return parts;
}

export function gear(
  x: number,
  z: number,
  y: number,
  spat: number,
  hex = PAINT
) {
  const parts: Smooth[] = [];
  const hard: Part[] = [];
  for (const side of [-1, 1]) {
    parts.push([
      loft(
        [
          { z: z - 0.85, w: 0.05, h: 0.07, y: y - 0.1 },
          { z: z - 0.4, w: 0.17, h: 0.3, y: y },
          { z: z + 0.1, w: 0.2, h: 0.4, y: y + 0.02 },
          { z: z + 0.42, w: 0.12, h: 0.24, y: y + 0.03 },
        ],
        12
      ).translate(side * x, 0, 0),
      hex,
    ]);
    hard.push(
      rod(0.1, spat, 0x9a9c94, { x: side * x, y: y + spat / 2, z }, 8),
      rod(0.3, 0.16, TYRE, { rz: Math.PI / 2 }, 14)
    );
    hard[hard.length - 1]![0].translate(side * x, y - 0.24, z);
  }
  return { parts, hard };
}

function legs(x: number, z: number, y: number, tail: number): Part[] {
  const parts: Part[] = [
    rod(0.05, 0.5, 0x9a9c94, { y: -0.05, z: tail }, 6),
    part(new CylinderGeometry(0.13, 0.13, 0.1, 10), TYRE, {
      rz: Math.PI / 2,
      y: -0.32,
      z: tail,
    }),
  ];
  for (const side of [-1, 1])
    parts.push(
      rod(0.075, -y - 0.2, 0x9a9c94, { x: side * x, y: y / 2 - 0.15, z }, 8),
      box(0.05, 0.95, 0.5, 0xa9aa97, {
        x: side * (x + 0.11),
        y: y / 2 - 0.05,
        z,
      }),
      part(new CylinderGeometry(0.32, 0.32, 0.17, 16), TYRE, {
        rz: Math.PI / 2,
        x: side * x,
        y,
        z,
      })
    );
  return parts;
}

export function kate(torpedo = true): PlaneSpec {
  const top = hood(
    [
      { z: -1.6, w: 0.3, h: 0.1, y: 0.62 },
      { z: -1.2, w: 0.44, h: 0.44, y: 0.6 },
      { z: 0.8, w: 0.47, h: 0.62, y: 0.58 },
      { z: 1.75, w: 0.46, h: 0.62, y: 0.58 },
      { z: 2.3, w: 0.4, h: 0.12, y: 0.6 },
    ],
    [-1.1, -0.6, -0.1, 0.4, 0.9, 1.4, 1.8]
  );
  const parts: Smooth[] = [
    [
      loft([
        { z: -5.1, w: 0.05, h: 0.12, y: 0.32 },
        { z: -4.4, w: 0.19, h: 0.3, y: 0.24 },
        { z: -3, w: 0.38, h: 0.5, y: 0.12 },
        { z: -1.4, w: 0.54, h: 0.68, y: 0.02 },
        { z: 0.6, w: 0.62, h: 0.78, y: -0.02 },
        { z: 2.4, w: 0.66, h: 0.76, y: 0 },
        { z: 3.05, w: 0.68, h: 0.74, y: 0 },
      ]),
      PAINT,
    ],
    [
      loft([
        { z: 3.02, w: 0.71, h: 0.74 },
        { z: 3.5, w: 0.73, h: 0.76 },
        { z: 3.95, w: 0.69, h: 0.72 },
        { z: 4.1, w: 0.6, h: 0.62 },
        { z: 4.02, w: 0.5, h: 0.52 },
      ]),
      0x1d2022,
    ],
    ...radial(4.12, 0.62, 0.24),
    ...wing([
      [0, 1.75, 3.1, -0.42, 0.14],
      [2.4, 1.6, 2.9, -0.32, 0.13],
      [5.6, 1.05, 2.05, 0.02, 0.12],
      [7.1, 0.62, 1.4, 0.18, 0.1],
      [7.6, 0.3, 0.8, 0.23, 0.08],
      [7.76, -0.05, 0.3, 0.25, 0.06],
    ]),
    ...wing([
      [0, -3.25, 1.5, 0.42, 0.1],
      [2, -3.5, 1.15, 0.43, 0.09],
      [2.75, -3.7, 0.75, 0.43, 0.08],
      [2.95, -3.95, 0.3, 0.43, 0.06],
    ]),
    fin([
      [0.2, -2.9, 2.2],
      [0.8, -3.45, 1.62],
      [1.5, -3.85, 1.15],
      [1.95, -4.1, 0.75],
      [2.05, -4.35, 0.32],
    ]),
    top.smooth,
  ];
  const hard = [
    ...top.hard,
    rod(0.02, 1.1, DARK, { y: 1.02, z: -1.75, rx: 1.35 }, 5),
    rod(0.025, 0.9, FRAME, { y: 1.5, z: 0.1, rx: -0.12 }, 5),
  ];
  if (torpedo)
    parts.push([
      spindle([
        [-2.6, 0.02],
        [-2.3, 0.14],
        [-1.7, 0.225],
        [2.2, 0.225],
        [2.6, 0.19],
        [2.8, 0.09],
        [2.84, 0],
      ]).translate(0, -1.02, 0.5),
      0x5a6064,
    ]);
  return {
    key: torpedo ? "kate" : "kate-light",
    body: fuse(parts, hard),
    props: [[0, 0, 4.28, 1.65]],
    top: 0x2f3e2c,
    under: 0x8d9591,
    mark: "sun",
    wing: [5.35, 0.25, 0.66],
    side: [-2.35, 0.14, 0.42],
    band: [-3.35, 0.32, 0xa62a20],
  };
}

export function val(bomb = true): PlaneSpec {
  const top = hood(
    [
      { z: -2.1, w: 0.26, h: 0.1, y: 0.62 },
      { z: -1.7, w: 0.42, h: 0.44, y: 0.6 },
      { z: 0.4, w: 0.45, h: 0.66, y: 0.58 },
      { z: 1.1, w: 0.44, h: 0.66, y: 0.58 },
      { z: 1.7, w: 0.38, h: 0.12, y: 0.6 },
    ],
    [-1.6, -1.1, -0.5, 0, 0.6, 1.1]
  );
  const wheels = gear(1.42, 1.15, -1.45, 1.1);
  const parts: Smooth[] = [
    [
      loft([
        { z: -5, w: 0.05, h: 0.12, y: 0.3 },
        { z: -4.2, w: 0.2, h: 0.32, y: 0.22 },
        { z: -2.8, w: 0.38, h: 0.52, y: 0.1 },
        { z: -1.2, w: 0.53, h: 0.68, y: 0.02 },
        { z: 0.8, w: 0.6, h: 0.78, y: -0.02 },
        { z: 2.6, w: 0.62, h: 0.74, y: 0 },
      ]),
      PAINT,
    ],
    [
      loft([
        { z: 2.55, w: 0.7, h: 0.76 },
        { z: 3.1, w: 0.74, h: 0.79 },
        { z: 3.75, w: 0.7, h: 0.74 },
        { z: 3.95, w: 0.6, h: 0.62 },
        { z: 3.86, w: 0.48, h: 0.5 },
      ]),
      0x1d2022,
    ],
    ...radial(3.96, 0.62, 0.23),
    ...wing([
      [0, 1.65, 2.85, -0.46, 0.15],
      [1.8, 1.62, 2.75, -0.42, 0.14],
      [4.6, 1.2, 2.1, -0.08, 0.12],
      [6.2, 0.72, 1.45, 0.14, 0.1],
      [6.95, 0.28, 0.82, 0.24, 0.08],
      [7.18, -0.1, 0.3, 0.27, 0.06],
    ]),
    ...wing([
      [0, -3, 1.5, 0.3, 0.1],
      [1.7, -3.2, 1.18, 0.31, 0.09],
      [2.35, -3.45, 0.75, 0.31, 0.08],
      [2.55, -3.7, 0.28, 0.31, 0.06],
    ]),
    fin([
      [0.2, -2.2, 2.8],
      [0.75, -3.2, 1.8],
      [1.35, -3.7, 1.25],
      [1.72, -3.95, 0.85],
      [1.82, -4.2, 0.35],
    ]),
    ...wheels.parts,
    top.smooth,
  ];
  const hard = [
    ...top.hard,
    ...wheels.hard,
    ...[-1, 1].map((side) =>
      box(1.9, 0.05, 0.2, 0x5c635c, { x: side * 3, y: -0.72, z: 0.72, rz: 0 })
    ),
  ];
  if (bomb)
    parts.push([
      spindle([
        [-1, 0.03],
        [-0.6, 0.15],
        [0.3, 0.18],
        [0.7, 0.11],
        [0.85, 0],
      ]).translate(0, -1, 0.5),
      0x4a4e50,
    ]);
  return {
    key: bomb ? "val" : "val-light",
    body: fuse(parts, hard),
    props: [[0, 0, 4.12, 1.5]],
    top: 0x9aa093,
    under: 0xa3a89d,
    mark: "sun",
    wing: [5, 0.3, 0.64],
    side: [-2.2, 0.12, 0.42],
    band: [-3.2, 0.32, 0xa62a20],
  };
}

const NAVY_TOP = 0x43576a;
const NAVY_UNDER = 0x959ea3;
const NAVY_MATTE = 0.3;
const BRAKE_RED = 0x8f1f1c;

export function dauntless(brakes = false, bomb = true): PlaneSpec {
  const top = hood(
    [
      { z: -2.35, w: 0.3, h: 0.1, y: 0.62 },
      { z: -1.9, w: 0.44, h: 0.42, y: 0.6 },
      { z: 0.3, w: 0.47, h: 0.64, y: 0.58 },
      { z: 1, w: 0.45, h: 0.66, y: 0.58 },
      { z: 1.6, w: 0.38, h: 0.12, y: 0.6 },
    ],
    [-1.8, -1.3, -0.75, -0.2, 0.3, 0.7, 1.05]
  );
  const parts: Smooth[] = [
    [
      loft([
        { z: -5.3, w: 0.06, h: 0.14, y: 0.34 },
        { z: -4.4, w: 0.2, h: 0.35, y: 0.27 },
        { z: -3, w: 0.42, h: 0.57, y: 0.15 },
        { z: -1.4, w: 0.57, h: 0.73, y: 0.05 },
        { z: 0.6, w: 0.64, h: 0.81, y: 0 },
        { z: 2.2, w: 0.66, h: 0.79, y: 0 },
      ]),
      PAINT,
    ],
    [
      loft([
        { z: 2.14, w: 0.75, h: 0.8 },
        { z: 2.8, w: 0.8, h: 0.84 },
        { z: 3.45, w: 0.77, h: 0.8 },
        { z: 3.7, w: 0.67, h: 0.69 },
        { z: 3.6, w: 0.55, h: 0.57 },
      ]),
      PAINT,
    ],
    ...radial(3.72, 0.68, 0.16),
    ...wing([
      [0, 1.5, 2.95, -0.52, 0.15],
      [1.75, 1.5, 2.85, -0.52, 0.15],
      [4.5, 1.02, 2.05, -0.16, 0.12],
      [5.8, 0.66, 1.35, 0.04, 0.1],
      [6.2, 0.3, 0.75, 0.1, 0.08],
      [6.33, -0.05, 0.28, 0.12, 0.06],
    ]),
    ...wing([
      [0, -3.25, 1.7, 0.42, 0.1],
      [1.9, -3.45, 1.25, 0.43, 0.09],
      [2.6, -3.75, 0.75, 0.43, 0.08],
      [2.8, -4, 0.28, 0.43, 0.06],
    ]),
    fin([
      [0.25, -2.3, 3],
      [0.8, -3.4, 1.85],
      [1.4, -3.8, 1.3],
      [1.8, -4.05, 0.85],
      [1.93, -4.3, 0.34],
    ]),
    top.smooth,
  ];
  const hard: Part[] = [
    ...top.hard,
    rod(0.022, 1.2, DARK, { y: 1.16, z: -2.1, rx: 1.2, x: 0.07 }, 5),
    rod(0.022, 1.2, DARK, { y: 1.16, z: -2.1, rx: 1.2, x: -0.07 }, 5),
    rod(0.025, 1, FRAME, { y: 1.3, z: 1.9, rx: -0.1 }, 5),
    ...[-1, 1].map((side) =>
      box(0.3, 0.2, 0.9, 0x3b464d, { x: side * 1.2, y: -0.78, z: 1.5 })
    ),
  ];
  const slope = brakes ? 0.72 : 0.02;
  for (const side of [-1, 1])
    for (let k = 0; k < 5; k++) {
      const run = 0.08 + k * 0.17;
      const y = (u: number) => -0.52 + (u - 1.75) * 0.13;
      const layers = brakes ? [0.012, -0.012] : [0];
      for (const layer of layers) {
        const inside = layer < 0;
        for (const face of [-1, 1])
          hard.push(
            box(
              2.6,
              0.022,
              0.115,
              inside ? BRAKE_RED : face > 0 ? NAVY_TOP : NAVY_UNDER,
              {
                x: side * 3.15,
                y:
                  y(3.15) +
                  (face > 0 ? 0.1 : -0.07) +
                  face * (Math.sin(slope) * run + Math.cos(slope) * layer),
                z: -0.42 - Math.cos(slope) * run + Math.sin(slope) * layer,
                rx: face * slope,
                rz: side * 0.13,
              }
            )
          );
        if (side > 0)
          hard.push(
            box(3.1, 0.022, 0.115, inside ? BRAKE_RED : NAVY_UNDER, {
              y: -0.62 - Math.sin(slope) * run - Math.cos(slope) * layer,
              z: -0.5 - Math.cos(slope) * run + Math.sin(slope) * layer,
              rx: -slope,
            })
          );
      }
    }
  if (bomb)
    parts.push([
      spindle([
        [-0.95, 0.02],
        [-0.6, 0.16],
        [-0.2, 0.235],
        [0.55, 0.235],
        [0.85, 0.14],
        [0.98, 0],
      ]).translate(0, -1.08, 0.35),
      0x4f4d38,
    ]);
  return {
    key: `sbd-${brakes}-${bomb}`,
    body: fuse(parts, hard),
    props: [[0, 0, 3.92, 1.64]],
    top: NAVY_TOP,
    under: NAVY_UNDER,
    matte: NAVY_MATTE,
    mark: "star",
    wing: [4.55, -0.05, 0.74],
    side: [-2.35, 0.14, 0.46],
  };
}

export function devastator(): PlaneSpec {
  const top = hood(
    [
      { z: -2.9, w: 0.3, h: 0.1, y: 0.7 },
      { z: -2.4, w: 0.46, h: 0.44, y: 0.68 },
      { z: 0.6, w: 0.5, h: 0.62, y: 0.66 },
      { z: 1.45, w: 0.47, h: 0.62, y: 0.66 },
      { z: 2.05, w: 0.4, h: 0.12, y: 0.68 },
    ],
    [-2.3, -1.8, -1.3, -0.8, -0.3, 0.2, 0.7, 1.1, 1.5]
  );
  return {
    key: "tbd",
    body: fuse(
      [
        [
          loft([
            { z: -5.9, w: 0.06, h: 0.16, y: 0.46 },
            { z: -4.8, w: 0.24, h: 0.42, y: 0.34 },
            { z: -3, w: 0.48, h: 0.68, y: 0.18 },
            { z: -1.2, w: 0.62, h: 0.88, y: 0.06 },
            { z: 0.8, w: 0.68, h: 0.93, y: 0.02 },
            { z: 2.4, w: 0.68, h: 0.86, y: 0 },
          ]),
          PAINT,
        ],
        [
          loft([
            { z: 2.34, w: 0.74, h: 0.84 },
            { z: 3, w: 0.79, h: 0.87 },
            { z: 3.6, w: 0.75, h: 0.81 },
            { z: 3.82, w: 0.64, h: 0.69 },
            { z: 3.72, w: 0.52, h: 0.57 },
          ]),
          PAINT,
        ],
        ...radial(3.84, 0.68, 0.2),
        ...wing([
          [0, 1.7, 3.4, -0.58, 0.16],
          [2.4, 1.7, 3.25, -0.58, 0.16],
          [5.4, 1.2, 2.5, -0.22, 0.13],
          [6.9, 0.8, 1.75, -0.04, 0.11],
          [7.4, 0.4, 1.05, 0.02, 0.08],
          [7.62, -0.05, 0.36, 0.05, 0.06],
        ]),
        ...wing([
          [0, -3.7, 1.8, 0.5, 0.1],
          [2.1, -3.9, 1.4, 0.51, 0.09],
          [2.9, -4.2, 0.85, 0.51, 0.08],
          [3.15, -4.5, 0.32, 0.51, 0.06],
        ]),
        fin([
          [0.35, -3.1, 2.7],
          [1, -3.8, 2],
          [1.65, -4.15, 1.5],
          [2.15, -4.45, 1],
          [2.32, -4.8, 0.4],
        ]),
        [
          spindle([
            [-2.1, 0.02],
            [-1.8, 0.15],
            [-1.3, 0.28],
            [1.5, 0.285],
            [1.85, 0.2],
            [2, 0],
          ])
            .rotateX(0.05)
            .translate(0, -1.08, 0.3),
          0x8d9196,
        ],
        top.smooth,
      ],
      [
        ...top.hard,
        rod(0.022, 1.2, DARK, { y: 1.2, z: -2.75, rx: 1.25 }, 5),
        rod(0.025, 0.9, FRAME, { y: 1.5, z: 1.9, rx: -0.1 }, 5),
      ]
    ),
    props: [[0, 0, 4.02, 1.6]],
    top: NAVY_TOP,
    under: NAVY_UNDER,
    matte: NAVY_MATTE,
    mark: "star",
    wing: [5.5, 0, 0.84],
    side: [-2.7, 0.18, 0.5],
  };
}

export function zero(down = false): PlaneSpec {
  const top = hood(
    [
      { z: -1.7, w: 0.22, h: 0.12, y: 0.5 },
      { z: -1, w: 0.38, h: 0.5, y: 0.46 },
      { z: 0.1, w: 0.42, h: 0.66, y: 0.42 },
      { z: 0.75, w: 0.41, h: 0.6, y: 0.42 },
      { z: 1.35, w: 0.34, h: 0.12, y: 0.46 },
    ],
    [-0.95, -0.5, -0.05, 0.4, 0.8]
  );
  return {
    key: down ? "zero-down" : "zero",
    body: fuse(
      [
        [
          loft([
            { z: -5.05, w: 0.02, h: 0.05, y: 0.16 },
            { z: -4.3, w: 0.14, h: 0.24, y: 0.12 },
            { z: -2.8, w: 0.32, h: 0.46, y: 0.04 },
            { z: -1, w: 0.48, h: 0.62, y: 0 },
            { z: 0.8, w: 0.55, h: 0.68, y: -0.02 },
            { z: 2.2, w: 0.56, h: 0.62, y: 0 },
          ]),
          PAINT,
        ],
        [
          loft([
            { z: 2.16, w: 0.6, h: 0.64 },
            { z: 2.7, w: 0.63, h: 0.67 },
            { z: 3.2, w: 0.59, h: 0.62 },
            { z: 3.36, w: 0.5, h: 0.52 },
            { z: 3.28, w: 0.4, h: 0.42 },
          ]),
          0x16191d,
        ],
        ...radial(3.38, 0.52, 0.22),
        ...wing([
          [0, 1.55, 2.5, -0.34, 0.14],
          [1.2, 1.5, 2.38, -0.28, 0.13],
          [4, 1.12, 1.62, 0, 0.11],
          [5.3, 0.86, 1.15, 0.13, 0.09],
          [5.85, 0.6, 0.72, 0.19, 0.08],
          [6, 0.3, 0.28, 0.21, 0.06],
        ]),
        ...wing([
          [0, -3.1, 1.25, 0.22, 0.1],
          [1.6, -3.4, 0.95, 0.22, 0.09],
          [2.15, -3.6, 0.55, 0.22, 0.08],
          [2.28, -3.8, 0.2, 0.22, 0.06],
        ]),
        fin([
          [0.1, -2.6, 2.1],
          [0.6, -3.35, 1.4],
          [1.15, -3.7, 1],
          [1.5, -3.95, 0.62],
          [1.58, -4.15, 0.26],
        ]),
        [
          spindle([
            [-0.9, 0],
            [-0.6, 0.16],
            [0.2, 0.27],
            [0.7, 0.18],
            [0.86, 0],
          ]).translate(0, -0.98, 0.6),
          PAINT,
        ],
        top.smooth,
      ],
      [
        ...top.hard,
        ...(down ? legs(1.75, 1.35, -1.55, -4.2) : []),
        rod(0.02, 0.75, FRAME, { y: 1.3, z: -0.75 }, 5),
        ...[-1, 1].map((side) =>
          rod(0.05, 0.6, DARK, {
            x: side * 1.95,
            y: -0.24,
            z: 1.5,
            rx: Math.PI / 2,
          })
        ),
      ]
    ),
    props: [[0, 0, 3.52, 1.45]],
    top: 0xa9aa97,
    under: 0xb2b3a2,
    mark: "sun",
    wing: [4.4, 0.35, 0.52],
    side: [-1.95, 0.05, 0.38],
    band: [-2.75, 0.24, 0xa62a20],
  };
}

const HEAD = /* glsl */ `
varying vec3 vBody;
varying vec3 vFace;
uniform vec4 uWingMark;
uniform vec4 uSideMark;
uniform vec4 uBand;
uniform vec3 uBandTone;
uniform vec3 uTop;
uniform vec3 uSecond;
uniform vec3 uUnder;
uniform vec4 uStripes;
uniform float uSheen;
float starShape(vec2 p, float r) {
  float a = atan(p.x, p.y);
  float s = 6.2831853 / 5.0;
  a = mod(a + s * 0.5, s) - s * 0.5;
  vec2 q = length(p) * vec2(abs(sin(a)), cos(a));
  vec2 tip = vec2(0.0, r);
  vec2 dent = r * 0.382 * vec2(sin(s * 0.5), cos(s * 0.5));
  vec2 e = dent - tip;
  vec2 d = q - tip;
  return (d.y * e.x - d.x * e.y) / length(e);
}
vec4 badge(vec2 p, float r, float kind) {
  float d = length(p);
  float w = max(length(fwidth(p)), 1e-5);
  #define EDGE(k) smoothstep(w, -w, k)
  if (kind < 1.5) {
    vec4 c = vec4(vec3(0.72, 0.7, 0.62), EDGE(d - r * 1.12));
    return mix(c, vec4(0.34, 0.012, 0.012, 1.0), EDGE(d - r));
  }
  if (kind < 2.5) {
    vec4 c = vec4(vec3(0.028, 0.05, 0.13), EDGE(d - r));
    return mix(c, vec4(0.76, 0.76, 0.72, 1.0), EDGE(starShape(p, r)));
  }
  if (kind < 3.5) {
    vec4 c = vec4(vec3(0.03, 0.05, 0.16), EDGE(d - r));
    if (kind > 3.3) c = mix(vec4(vec3(0.62, 0.42, 0.05), EDGE(d - r)), c, EDGE(d - r * 0.82));
    float ring = step(0.5, uSideMark.w) * (1.0 - step(3.1, kind) * step(kind, 3.3));
    c = mix(c, vec4(0.76, 0.76, 0.72, 1.0), EDGE(d - r * (kind > 3.3 ? 0.56 : 0.68)) * ring);
    return mix(c, vec4(0.38, 0.03, 0.03, 1.0), EDGE(d - r * (kind > 3.3 ? 0.3 : 0.4)));
  }
  if (kind < 4.5) {
    vec2 q = abs(p);
    float big = min(q.x, q.y);
    float far = max(q.x, q.y);
    vec4 c = vec4(vec3(0.76, 0.76, 0.72), EDGE(big - r * 0.4) * EDGE(far - r));
    return mix(c, vec4(vec3(0.02), 1.0), EDGE(big - r * 0.24) * EDGE(far - r * 1.001));
  }
  if (kind < 5.5) return vec4(vec3(0.5, 0.03, 0.025), EDGE(starShape(p, r)));
  vec2 q = abs(p);
  vec4 c = vec4(vec3(0.76, 0.76, 0.72), EDGE(max(q.y - r * 0.26, q.x - r * 2.0)));
  c = mix(c, vec4(0.028, 0.05, 0.13, 1.0), EDGE(d - r));
  return mix(c, vec4(0.76, 0.76, 0.72, 1.0), EDGE(starShape(p, r)));
}
`;

const COLOUR = /* glsl */ `
{
  float paint = step(0.97, min(vColor.r, min(vColor.g, vColor.b)));
  float fine = length(fwidth(vBody));
  if (paint > 0.5) {
    vec3 n = normalize(vFace);
    vec4 wear = textureLod(tNoise, vBody * 0.31, 0.0);
    vec4 grain = textureLod(tNoise, vBody * 1.9 + 0.3, 0.0);
    vec4 split = textureLod(tNoise, vec3(vBody.xz * 0.075, 0.6), 0.0);
    float upper = smoothstep(-0.32, -0.12, n.y);
    vec3 above = mix(uTop, uSecond, smoothstep(0.5, 0.53, split.b));
    bool early = uSideMark.w > 1.5;
    vec3 below = early ? mix(vec3(0.62), vec3(0.018), smoothstep(-0.01, 0.01, vBody.x)) : uUnder;
    vec3 tone = mix(below, above, upper);
    if (uStripes.y > 0.0) {
      float sx = (abs(vBody.x) - uStripes.x) / uStripes.y;
      float sz = (-vBody.z - uStripes.z) / uStripes.w;
      float on = step(1.0, abs(n.y) * 2.2);
      float k = on > 0.5 ? sx : sz;
      if (k > 0.0 && k < 5.0 && (on > 0.5 || abs(vBody.x) < 1.35)) tone = mod(floor(k), 2.0) < 0.5 ? vec3(0.76) : vec3(0.03);
    }
    if (uBand.y > 0.0 && abs(vBody.x) < 1.1) {
      float b = abs(vBody.z - uBand.x) - uBand.y * 0.5;
      tone = mix(tone, uBandTone, smoothstep(0.02, -0.02, b));
    }
    if (abs(n.y) > 0.6) {
      vec4 mark = badge(vec2(abs(vBody.x) - uWingMark.x, vBody.z - uWingMark.y), uWingMark.z, uWingMark.w + (early && n.y > 0.0 ? 0.2 : 0.0));
      tone = mix(tone, mark.rgb, mark.a);
    } else if (abs(n.x) > 0.55 && abs(vBody.x) < 1.5) {
      vec4 mark = badge(vBody.zy - uSideMark.xy, uSideMark.z, uWingMark.w + (early ? 0.4 : 0.0));
      tone = mix(tone, mark.rgb, mark.a);
      if (early && vBody.y > 0.62 && vBody.z < -4.5 && vBody.z > -5.22) {
        float third = (-4.5 - vBody.z) / 0.24;
        tone = third < 1.0 ? vec3(0.38, 0.03, 0.03) : third < 2.0 ? vec3(0.72) : vec3(0.03, 0.05, 0.16);
      }
    }
    float show = smoothstep(0.035, 0.008, fine);
    vec2 cell = abs(n.y) > 0.6 ? vec2(vBody.x * 1.15, vBody.z * 1.7) : vec2(vBody.z * 1.05, vBody.y * 1.6);
    vec2 seam = abs(fract(cell) - 0.5) * 2.0;
    float line = max(smoothstep(0.955, 0.985, seam.x), smoothstep(0.955, 0.985, seam.y));
    float chip = smoothstep(0.66, 0.76, grain.g * 0.5 + wear.b * 0.5) * smoothstep(0.0, 0.5, n.y);
    tone *= (0.8 + 0.4 * wear.b) * (1.0 - 0.38 * line * show);
    tone = mix(tone, vec3(0.42, 0.43, 0.42), chip * 0.42 * show);
    tone *= 1.0 - 0.35 * smoothstep(0.75, 0.35, abs(vBody.x) + abs(vBody.z - 1.9) * 0.22) * smoothstep(0.3, -0.5, vBody.y);
    diffuseColor.rgb = tone;
  }
}`;

const SHEEN = /* glsl */ `
{
  vec3 toEye = normalize(cameraPosition - vCine);
  vec3 bounce = reflect(-toEye, cineNormal);
  float fres = 0.045 + 0.55 * pow(1.0 - max(dot(toEye, cineNormal), 0.0), 5.0);
  float glassy = step(max(vColor.r, max(vColor.g, vColor.b)), 0.06) * step(0.008, vColor.b) * step(vColor.r * 1.5, vColor.b);
  fres = mix(fres * uSheen, 0.12 + 0.75 * pow(1.0 - max(dot(toEye, cineNormal), 0.0), 3.0), glassy);
  vec3 seen = bounce.y > 0.0 ? cineSky(bounce) : mix(uHorizon, uGround, smoothstep(0.0, 0.3, -bounce.y));
  float g = max(dot(bounce, uSunDir), 0.0);
  seen += uSunColor * (pow(g, 30.0) * 0.7 + pow(g, 300.0) * 7.0 * (0.25 + glassy)) * cineSun;
  outgoingLight += seen * fres;
}`;

const position = new Vector3();
const scale = new Vector3();
const matrix = new Matrix4();
const rotation = new Quaternion();

export class Flight {
  readonly body: InstancedMesh;
  readonly discs: InstancedMesh;
  private used = 0;

  constructor(
    stage: CineStage,
    readonly spec: PlaneSpec,
    readonly count: number,
    options: { size?: number; whole?: boolean } = {}
  ) {
    const uniforms = {
      uWingMark: { value: new Vector4(...spec.wing, MARKS[spec.mark]) },
      uSideMark: {
        value: new Vector4(
          ...spec.side,
          spec.early ? 2 : spec.mark === "raf" ? 1 : 0
        ),
      },
      uBand: {
        value: new Vector4(spec.band?.[0] ?? 0, spec.band?.[1] ?? 0, 0, 0),
      },
      uBandTone: { value: new Color(spec.band?.[2] ?? 0) },
      uTop: { value: new Color(spec.top) },
      uSecond: { value: new Color(spec.second ?? spec.top) },
      uUnder: { value: new Color(spec.under) },
      uSheen: { value: spec.matte ?? 1 },
      uStripes: { value: new Vector4(...(spec.stripes ?? [0, 0, 0, 0])) },
    };
    this.body = new InstancedMesh(
      spec.body,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
        key: "plane",
        uniforms,
        vertexHead: "varying vec3 vBody;\nvarying vec3 vFace;",
        vertex: "vBody = position;\nvFace = normal;",
        fragmentHead: HEAD,
        color: COLOUR,
        light: SHEEN,
      }),
      count
    );
    this.body.castShadow = this.body.receiveShadow = true;
    const discs = spec.props.map(([x, y, z, r]) =>
      new CircleGeometry(r, 36).translate(x, y, z)
    );
    const blur = fuse(discs.map((disc) => [disc, 0xffffff]));
    this.discs = new InstancedMesh(
      blur,
      new MeshBasicMaterial({
        color: 0x1d211f,
        transparent: true,
        opacity: 0.2,
        side: DoubleSide,
        depthWrite: false,
      }),
      count
    );
    this.discs.instanceMatrix = this.body.instanceMatrix;
    this.body.frustumCulled = this.discs.frustumCulled = false;
    scale.setScalar((options.size ?? 1) * 0.001);
    this.unit = scale.x;
    stage.scene.add(this.body, this.discs);
  }

  private readonly unit: number;

  begin() {
    this.used = 0;
  }

  put(x: number, y: number, z: number, yaw: number, pitch = 0, roll = 0) {
    if (this.used >= this.count) return;
    rotation.copy(aim(yaw, pitch, roll));
    this.body.setMatrixAt(
      this.used++,
      matrix.compose(
        position.set(x, y, z),
        rotation,
        scale.setScalar(this.unit)
      )
    );
  }

  end() {
    this.body.count = this.discs.count = this.used;
    this.body.visible = this.discs.visible = this.used > 0;
    this.body.instanceMatrix.needsUpdate = true;
  }
}

export type Leg = readonly [t: number, x: number, y: number, z: number];

export interface Heading {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
}

function curve(keys: readonly Leg[], t: number, axis: 1 | 2 | 3) {
  const n = keys.length;
  let i = 0;
  while (i < n - 2 && keys[i + 1]![0] <= t) i++;
  const a = keys[i]!;
  const b = keys[i + 1]!;
  const slope = (k: number) => {
    const p = keys[Math.max(0, k - 1)]!;
    const q = keys[Math.min(n - 1, k + 1)]!;
    return (q[axis] - p[axis]) / (q[0] - p[0]);
  };
  const span = b[0] - a[0];
  const u = (t - a[0]) / span;
  if (u < 0) return a[axis] + slope(i) * (t - a[0]);
  if (u > 1) return b[axis] + slope(i + 1) * (t - b[0]);
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * a[axis] +
    (u3 - 2 * u2 + u) * slope(i) * span +
    (3 * u2 - 2 * u3) * b[axis] +
    (u3 - u2) * slope(i + 1) * span
  );
}

export function fly(keys: readonly Leg[], t: number, out: Heading) {
  const h = 0.06;
  const px = curve(keys, t - h, 1);
  const pz = curve(keys, t - h, 3);
  const nx = curve(keys, t + h, 1);
  const nz = curve(keys, t + h, 3);
  out.x = curve(keys, t, 1);
  out.y = curve(keys, t, 2);
  out.z = curve(keys, t, 3);
  const vx = (nx - px) / (2 * h);
  const vz = (nz - pz) / (2 * h);
  const vy = (curve(keys, t + h, 2) - curve(keys, t - h, 2)) / (2 * h);
  const flat = Math.hypot(vx, vz) || 1e-6;
  const ax = (nx - 2 * out.x + px) / (h * h);
  const az = (nz - 2 * out.z + pz) / (h * h);
  const side = (ax * vz - az * vx) / flat;
  out.yaw = Math.atan2(vx, vz);
  out.pitch = Math.atan2(vy, flat);
  out.roll = Math.max(-1.25, Math.min(1.25, -Math.atan(side / 0.0098)));
  return out;
}

export function heading(): Heading {
  return { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
}

const HULL = /* glsl */ `
{
  vec3 face = normalize(cross(dFdx(vBody), dFdy(vBody)));
  float fine = length(fwidth(vBody));
  vec4 grime = textureLod(tNoise, vBody * vec3(0.021, 0.006, 0.021), 0.0);
  vec4 speck = textureLod(tNoise, vBody * 0.13, 0.0);
  float wood = step(vColor.b * 1.35, vColor.r) * step(0.05, vColor.r) * step(vColor.r, 0.4);
  if (abs(face.y) > 0.6) {
    float plank = abs(fract(vBody.x * 2.2) - 0.5) * 2.0;
    float butt = abs(fract(vBody.z * 0.16 + floor(vBody.x * 2.2) * 0.37) - 0.5) * 2.0;
    float show = smoothstep(0.24, 0.06, fine);
    float line = max(smoothstep(0.8, 0.95, plank), smoothstep(0.985, 0.998, butt));
    float tone = fract(sin(floor(vBody.x * 2.2) * 91.7 + floor(vBody.z * 0.16 + floor(vBody.x * 2.2) * 0.37) * 37.3) * 4375.5);
    diffuseColor.rgb *= mix(1.0, (1.0 - 0.45 * line) * (0.84 + 0.32 * tone), wood * show);
    diffuseColor.rgb *= 0.74 + 0.5 * speck.b;
  } else {
    vec2 cell = vec2(vBody.z / 6.4 + floor(vBody.y / 2.3) * 0.5, vBody.y / 2.3);
    vec2 seam = abs(fract(cell) - 0.5) * 2.0;
    float show = smoothstep(0.22, 0.05, fine);
    float line = max(smoothstep(0.975, 0.99, seam.x), smoothstep(0.955, 0.98, seam.y));
    float plate = fract(sin(dot(floor(cell), vec2(41.3, 17.7))) * 4375.5);
    diffuseColor.rgb *= (0.68 + 0.5 * grime.b + 0.12 * speck.r) * (1.0 - 0.22 * line * show) * (0.96 + 0.08 * plate);
    float rust = smoothstep(0.62, 0.82, grime.r * 0.6 + speck.a * 0.4) * smoothstep(9.0, 1.0, vBody.y) * step(0.0, vBody.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.055, 0.03), rust * 0.4 * uPorts);
    vec2 port = vec2(fract(vBody.z / 3.1) - 0.5, (vBody.y - 4.1) / 3.1);
    float hole = smoothstep(0.1, 0.075, length(port)) * step(abs(vBody.z), 78.0) * uPorts * smoothstep(0.5, 0.16, fine);
    diffuseColor.rgb *= 1.0 - 0.85 * hole;
  }
}`;

export function shipMesh(
  stage: CineStage,
  geometry: BufferGeometry,
  ports = 1
) {
  const mesh = new Mesh(
    geometry,
    lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
      key: "ship",
      uniforms: { uPorts: { value: ports } },
      vertexHead: "varying vec3 vBody;",
      vertex: "vBody = position;",
      fragmentHead: "varying vec3 vBody;\nuniform float uPorts;",
      color: HULL,
    })
  );
  mesh.scale.setScalar(0.001);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function plainMesh(stage: CineStage, geometry: BufferGeometry) {
  const mesh = new Mesh(
    geometry,
    lit(stage.env, new MeshLambertMaterial({ vertexColors: true }))
  );
  mesh.scale.setScalar(0.001);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
