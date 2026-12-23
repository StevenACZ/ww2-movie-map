import { CylinderGeometry, type BufferGeometry, SphereGeometry } from "three";
import { box, HALF_PI, type Part, part, rod, tube } from "../../arsenal/parts";
import { Mason } from "./mason";
import { loft } from "./planes";
import { fuse, type Smooth } from "./superfort";

const GREEN = 0x4b4f3c;
const SHADE = 0x3e4232;
const DARK = 0x1c1c1a;
const STEEL = 0x3b3936;
const RUBBER = 0x1f1e1c;
const PLANK = 0x66563f;
const CANVAS = 0x6a6249;

export const RING = [0, 1.62, 0.32] as const;
export const TRUNNION = [0, 0.42, 1.02] as const;
export const MUZZLE = 5.05;
export const WHEELS = [-2.1, -1.14, -0.17, 0.78, 1.72] as const;
export const GAUGE = 1.23;
const FRONT = { z: 2.62, y: 0.72, r: 0.3 };
const REAR = { z: -2.86, y: 0.7, r: 0.35 };

export function hull85(): BufferGeometry {
  const stone = new Mason();
  stone.hex(
    [
      [-0.98, 0.42, -2.75],
      [0.98, 0.42, -2.75],
      [0.98, 0.42, 2.42],
      [-0.98, 0.42, 2.42],
      [-0.98, 1.06, -3.02],
      [0.98, 1.06, -3.02],
      [0.98, 1.06, 2.98],
      [-0.98, 1.06, 2.98],
    ],
    SHADE,
    GREEN
  );
  stone.hex(
    [
      [-1.5, 1.05, -3.02],
      [1.5, 1.05, -3.02],
      [1.5, 1.05, 2.96],
      [-1.5, 1.05, 2.96],
      [-1.03, 1.62, -2.1],
      [1.03, 1.62, -2.1],
      [1.03, 1.62, 1.82],
      [-1.03, 1.62, 1.82],
    ],
    GREEN
  );
  const hard: Part[] = [
    box(0.62, 0.08, 0.6, SHADE, { x: -0.38, y: 1.4, z: 2.36, rx: 0.8 }),
    box(0.3, 0.06, 0.06, DARK, { x: -0.38, y: 1.55, z: 2.23, rx: 0.8 }),
    part(new SphereGeometry(0.19, 14, 10), GREEN, { x: 0.44, y: 1.38, z: 2.4 }),
    tube(0.028, 0.022, 0.4, DARK, { x: 0.44, y: 1.4, z: 2.64 }),
    box(1.7, 0.05, 1.5, SHADE, { y: 1.65, z: -1.35 }),
    ...[-0.5, -0.25, 0, 0.25, 0.5].map((x) =>
      box(0.16, 0.03, 1.1, DARK, { x, y: 1.685, z: -1.4 })
    ),
    rod(0.2, 0.05, SHADE, { y: 1.35, z: -2.62, rx: -1.0 }, 18),
    rod(0.12, 0.42, DARK, { x: 0.46, y: 1.32, z: -2.72, rx: -1.15 }, 12),
    rod(0.12, 0.42, DARK, { x: -0.46, y: 1.32, z: -2.72, rx: -1.15 }, 12),
    box(2.5, 0.22, 0.12, STEEL, { y: 1.2, z: 2.82, rx: 0.9 }),
    part(new SphereGeometry(0.11, 12, 8), GREEN, { x: -1.02, y: 1.5, z: 2.02 }),
    part(new CylinderGeometry(0.09, 0.09, 0.02, 12), 0xb8b2a0, {
      rx: HALF_PI,
      x: -1.02,
      y: 1.5,
      z: 2.13,
    }),
    box(0.62, 0.3, 0.42, PLANK, { x: 0.5, y: 1.82, z: -2.02 }),
    box(1.0, 0.24, 0.5, CANVAS, { x: -0.42, y: 1.8, z: -2.02 }),
  ];
  for (const side of [-1, 1]) {
    hard.push(
      box(0.6, 0.035, 6.2, GREEN, { x: side * 1.26, y: 1.07, z: -0.04 }),
      box(0.58, 0.035, 0.5, GREEN, {
        x: side * 1.26,
        y: 0.98,
        z: 3.22,
        rx: 0.45,
      }),
      ...[-1.6, -0.5].map((z) =>
        part(new CylinderGeometry(0.2, 0.2, 0.95, 16), SHADE, {
          rx: HALF_PI,
          x: side * 1.42,
          y: 1.36,
          z,
        })
      ),
      box(0.04, 0.04, 1.4, STEEL, { x: side * 1.14, y: 1.58, z: 0.9 }),
      box(0.3, 0.16, 0.7, SHADE, { x: side * 1.42, y: 1.18, z: 1.35 })
    );
    const path = loop();
    for (let i = 0; i < path.length; i++) {
      const [z, y] = path[i]!;
      const [nz, ny] = path[(i + 1) % path.length]!;
      const l = Math.hypot(nz - z, ny - y);
      hard.push(
        box(0.44, 0.03, l * 1.04, 0x2a2826, {
          x: side * GAUGE,
          y: (y + ny) / 2,
          z: (z + nz) / 2,
          rx: -Math.atan2(ny - y, nz - z),
        })
      );
    }
  }
  return fuse([[stone.build(), GREEN]], hard);
}

export function turret85(): BufferGeometry {
  const soft: Smooth[] = [
    [
      loft(
        [
          { z: 0, w: 0.86, h: 1.3, y: 0.1, square: 2.6 },
          { z: 0.1, w: 0.96, h: 1.42, y: 0.12, square: 2.8 },
          { z: 0.38, w: 1.0, h: 1.44, y: 0.12, square: 2.9 },
          { z: 0.68, w: 0.84, h: 1.26, y: 0.12, square: 2.9 },
          { z: 0.78, w: 0.72, h: 1.1, y: 0.12, square: 2.8 },
        ],
        30
      ).rotateX(-HALF_PI),
      GREEN,
    ],
    [
      new SphereGeometry(0.42, 18, 12)
        .scale(1.05, 0.84, 0.9)
        .translate(0, 0.42, 1.08),
      GREEN,
    ],
  ];
  const hard: Part[] = [
    rod(0.95, 0.1, SHADE, { y: 0, z: 0 }, 24),
    rod(0.36, 0.26, GREEN, { x: 0.42, y: 0.86, z: -0.12 }, 20),
    rod(0.33, 0.04, SHADE, { x: 0.42, y: 1.0, z: -0.12 }, 20),
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = i * 1.256 + 0.4;
      return box(0.16, 0.05, 0.03, DARK, {
        x: 0.42 + Math.sin(a) * 0.355,
        y: 0.9,
        z: -0.12 + Math.cos(a) * 0.355,
        ry: a,
      });
    }),
    box(0.46, 0.05, 0.44, SHADE, { x: -0.38, y: 0.81, z: 0.22, rx: 0.02 }),
    part(new SphereGeometry(0.14, 12, 8), SHADE, {
      x: -0.3,
      y: 0.76,
      z: -0.72,
    }),
    part(new SphereGeometry(0.14, 12, 8), SHADE, {
      x: 0.24,
      y: 0.76,
      z: -0.82,
    }),
    rod(0.07, 0.16, DARK, { x: -0.36, y: 0.88, z: 0.62 }, 10),
  ];
  for (const side of [-1, 1])
    for (const [y, z] of [
      [0.52, 0.55],
      [0.5, -0.45],
      [0.5, -1.0],
    ] as const)
      hard.push(
        box(0.035, 0.035, 0.42, STEEL, {
          x: side * (z < -0.8 ? 0.86 : 1.0),
          y,
          z,
          ry: z < -0.8 ? -side * 0.42 : 0,
        })
      );
  return fuse(soft, hard);
}

export function gun85(): BufferGeometry {
  return fuse(
    [
      [
        loft(
          [
            { z: 0.1, w: 0.2, h: 0.24, square: 3 },
            { z: 0.42, w: 0.17, h: 0.2, square: 2.6 },
            { z: 0.7, w: 0.12, h: 0.13 },
          ],
          16
        ),
        GREEN,
      ],
    ],
    [
      tube(0.092, 0.07, 1.6, GREEN, { z: 1.3 }, 16),
      tube(0.07, 0.058, 1.9, GREEN, { z: 3.0 }, 16),
      tube(0.064, 0.064, 0.16, SHADE, { z: 3.95 }, 16),
      tube(0.042, 0.042, 0.02, DARK, { z: 4.035 }, 12),
    ]
  );
}

export function wheel85(): BufferGeometry {
  const hard: Part[] = [];
  for (const s of [-1, 1]) {
    const x = s * 0.115;
    hard.push(
      part(new CylinderGeometry(0.42, 0.42, 0.16, 26), RUBBER, {
        rz: HALF_PI,
        x,
      }),
      part(new CylinderGeometry(0.335, 0.335, 0.17, 26), GREEN, {
        rz: HALF_PI,
        x,
      }),
      part(new CylinderGeometry(0.1, 0.12, 0.22, 14), SHADE, {
        rz: HALF_PI,
        x: x * 1.1,
      }),
      ...Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return part(new CylinderGeometry(0.052, 0.052, 0.178, 10), DARK, {
          rz: HALF_PI,
          x,
          y: Math.cos(a) * 0.215,
          z: Math.sin(a) * 0.215,
        });
      })
    );
  }
  return fuse([], hard);
}

export function idler85(): BufferGeometry {
  return fuse(
    [],
    [
      part(new CylinderGeometry(0.29, 0.29, 0.34, 22), GREEN, { rz: HALF_PI }),
      ...Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return box(0.35, 0.09, 0.13, DARK, {
          y: Math.cos(a) * 0.2,
          z: Math.sin(a) * 0.2,
          rx: a,
        });
      }),
    ]
  );
}

function loop(): [z: number, y: number][] {
  const path: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const a = HALF_PI - (i / 8) * Math.PI * 0.8;
    path.push([
      FRONT.z + Math.cos(a) * (FRONT.r + 0.05),
      FRONT.y + Math.sin(a) * (FRONT.r + 0.05),
    ]);
  }
  for (let i = 0; i <= 10; i++) path.push([1.95 - i * 0.415, 0.045]);
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI * 0.32 - (i / 8) * Math.PI * 1.18;
    path.push([
      REAR.z + Math.cos(a) * (REAR.r + 0.04),
      REAR.y + Math.sin(a) * (REAR.r + 0.04),
    ]);
  }
  for (const [z, y] of [
    [-2.1, 0.95],
    [-1.62, 0.9],
    [-1.14, 0.93],
    [-0.65, 0.89],
    [-0.17, 0.92],
    [0.3, 0.88],
    [0.78, 0.92],
    [1.25, 0.9],
    [1.72, 0.94],
    [2.2, 1.0],
  ] as const)
    path.push([z, y]);
  return path;
}

const PATH = loop();
const LENGTHS: number[] = [0];
for (let i = 0; i < PATH.length; i++) {
  const [z, y] = PATH[i]!;
  const [nz, ny] = PATH[(i + 1) % PATH.length]!;
  LENGTHS.push(LENGTHS[i]! + Math.hypot(nz - z, ny - y));
}
export const BELT = LENGTHS[LENGTHS.length - 1]!;
export const SHOES = 72;

export function shoeAt(s: number, out: { y: number; z: number; tilt: number }) {
  const u = ((s % BELT) + BELT) % BELT;
  let i = 0;
  while (i < PATH.length - 1 && LENGTHS[i + 1]! < u) i++;
  const [z, y] = PATH[i]!;
  const [nz, ny] = PATH[(i + 1) % PATH.length]!;
  const f = (u - LENGTHS[i]!) / (LENGTHS[i + 1]! - LENGTHS[i]!);
  out.z = z + (nz - z) * f;
  out.y = y + (ny - y) * f;
  out.tilt = Math.atan2(ny - y, nz - z);
  return out;
}

export function shoe85(): BufferGeometry {
  return fuse(
    [],
    [
      box(0.5, 0.032, 0.15, 0x4a4641, {}),
      box(0.5, 0.05, 0.03, 0x5a554e, { y: 0 }),
      box(0.12, 0.05, 0.12, 0x3a3733, { x: 0.12 }),
      box(0.12, 0.05, 0.12, 0x3a3733, { x: -0.12 }),
    ]
  );
}

export function wreckedTram(): BufferGeometry {
  const CREAM = 0x9c9071;
  const RUST = 0x5a3a28;
  const hard: Part[] = [
    box(2.2, 0.9, 10, CREAM, { y: 1.35 }),
    box(2.24, 0.12, 10.04, RUST, { y: 1.82 }),
    box(2.1, 0.3, 9.6, DARK, { y: 0.78 }),
    box(2.3, 0.12, 10.3, RUST, { y: 3.12, rz: 0.03 }),
    box(1.1, 0.3, 9, 0x6f6852, { y: 3.3 }),
  ];
  for (let i = 0; i <= 9; i++)
    for (const s of [-1, 1])
      hard.push(
        box(0.09, 1.25, 0.12, i % 4 ? CREAM : RUST, {
          x: s * 1.06,
          y: 2.45,
          z: -4.9 + i * 1.09,
        })
      );
  for (const z of [-4.95, 4.95])
    for (const x of [-0.5, 0.5])
      hard.push(box(0.09, 1.25, 0.1, CREAM, { x, y: 2.45, z }));
  for (const z of [-2.6, -1.4, 1.4, 2.6])
    for (const s of [-1, 1])
      hard.push(
        part(new CylinderGeometry(0.4, 0.4, 0.12, 16), STEEL, {
          rz: HALF_PI,
          x: s * 0.72,
          y: 0.42,
          z,
        })
      );
  return fuse([], hard);
}
