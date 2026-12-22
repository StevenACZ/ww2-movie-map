import {
  type BufferGeometry,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector3,
} from "three";
import {
  box,
  dome,
  type Part,
  part,
  plan,
  profile,
  rod,
  tube,
  wheel,
} from "../../arsenal/parts";
import { aim } from "./aircraft";
import { lit } from "./env";
import { strut } from "./fleet";
import { noise } from "./shots";
import type { CineStage } from "./stage";
import { fuse } from "./superfort";

const GREY = 0x6a757b;
const DECK = 0x565f63;
const OLIVE = 0x4b4c35;
const KHAKI = 0x5d5a41;
const HELMET = 0x3c3e2d;
const PACK = 0x6a6447;
const STEEL = 0x3a3431;
const CONCRETE = 0x8f8b80;

const position = new Vector3();
const scale = new Vector3();
const matrix = new Matrix4();
const rotation = new Quaternion();

export class Herd {
  readonly mesh: InstancedMesh;
  private used = 0;

  constructor(
    stage: CineStage,
    geometry: BufferGeometry,
    readonly count: number,
    private readonly unit = 0.001
  ) {
    this.mesh = new InstancedMesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true })),
      count
    );
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  begin() {
    this.used = 0;
  }

  put(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch = 0,
    roll = 0,
    size = 1
  ) {
    if (this.used >= this.count) return;
    rotation.copy(aim(yaw, pitch, roll));
    this.mesh.setMatrixAt(
      this.used++,
      matrix.compose(
        position.set(x, y, z),
        rotation,
        scale.setScalar(this.unit * size)
      )
    );
  }

  end() {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

function trooper(x: number, y: number, z: number, seed: number): Part[] {
  const lean = (noise(seed) - 0.5) * 0.24;
  const tall = 0.94 + noise(seed * 3.1) * 0.1;
  return [
    box(0.46, 0.66 * tall, 0.3, KHAKI, { x, y: y + 1.12, z, rz: lean }),
    box(0.38, 0.46, 0.22, PACK, { x, y: y + 1.2, z: z - 0.24, rz: lean }),
    box(0.4, 0.8, 0.28, OLIVE, { x, y: y + 0.4, z }),
    dome(0.17, HELMET, { x: x - lean * 0.6, y: y + 1.6 * tall, z }, 9),
    rod(0.1, 0.16, 0x9a7b62, { x: x - lean * 0.6, y: y + 1.53 * tall, z }, 7),
    rod(
      0.025,
      1.05,
      0x3d3226,
      { x: x + 0.24, y: y + 1.25, z: z + 0.16, rx: 0.3, rz: lean },
      4
    ),
  ];
}

export function higgins(loaded = true): BufferGeometry {
  const parts: Part[] = [
    box(2.9, 0.12, 9.4, DECK, { y: 0.36, z: -0.2 }),
    profile(
      [
        [-5.4, 0.3],
        [-5.4, -0.55],
        [2.6, -0.62],
        [5.1, 0.32],
        [5.1, 0.42],
        [-5.4, 0.42],
      ],
      3,
      GREY
    ),
    box(3, 1.55, 0.12, GREY, { y: 1.05, z: -5.36 }),
    box(2.9, 0.1, 2.5, DECK, { y: 1.35, z: -4.1 }),
    box(1.5, 0.75, 1.7, 0x5f696e, { y: 0.8, z: -2.4 }),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      profile(
        [
          [-5.4, 0.3],
          [5.15, 0.3],
          [5.15, 2.25],
          [2.4, 2.05],
          [-5.4, 1.75],
        ],
        0.12,
        GREY,
        { x: side * 1.5 }
      ),
      box(0.26, 0.1, 10.6, 0x7c878c, {
        x: side * 1.52,
        y: 1.98,
        z: -0.1,
        rx: -0.045,
      })
    );
    for (let i = 0; i < 8; i++)
      parts.push(
        box(0.1, 1.45, 0.1, DECK, {
          x: side * 1.41,
          y: 1.1,
          z: -3 + i * 1.1,
        })
      );
    parts.push(
      box(0.1, 0.62, 1.3, GREY, { x: side * 0.95, y: 1.7, z: -4.3 }),
      tube(0.05, 0.04, 1.1, 0x1d1f20, {
        x: side * 0.95,
        y: 2.2,
        z: -4,
        rx: -0.12,
      })
    );
  }
  parts.push(
    ...trooper(0.5, 0.75, -3.6, 91),
    box(0.7, 0.9, 0.3, 0x5f696e, { x: 0.5, y: 1.5, z: -3.15 })
  );
  if (loaded)
    for (let i = 0; i < 9; i++)
      for (const [k, x] of [-0.95, 0, 0.95].entries()) {
        if (i === 0 && k === 1) continue;
        parts.push(
          ...trooper(
            x + (noise(i * 7 + k) - 0.5) * 0.16,
            0.4,
            -1.3 + i * 0.68 + (noise(i * 5 + k * 3) - 0.5) * 0.2,
            i * 3 + k
          )
        );
      }
  return fuse([], parts);
}

export function higginsRamp(): BufferGeometry {
  return fuse(
    [],
    [
      box(2.7, 2.1, 0.12, GREY, { y: 1.05 }),
      ...[-0.9, 0, 0.9].map((x) =>
        box(0.12, 2, 0.08, DECK, { x, y: 1.05, z: -0.09 })
      ),
      ...[0.35, 0.9, 1.45].map((y) =>
        box(2.5, 0.08, 0.08, DECK, { y, z: -0.09 })
      ),
    ]
  );
}

export function tankLighter(open: boolean): BufferGeometry {
  const parts: Part[] = [
    profile(
      [
        [-28, 0.2],
        [-27, -1.1],
        [18, -1.1],
        [27.5, 0.7],
        [27.5, 1.2],
        [-28, 1.2],
      ],
      11.6,
      GREY
    ),
    box(8.6, 0.1, 40, 0x454d50, { y: 1.26, z: 6.5 }),
    box(11.4, 3.2, 12, GREY, { y: 2.6, z: -21.8 }),
    box(6.2, 2.7, 4.4, 0x75808a, { y: 5.4, z: -20 }),
    box(5.2, 1.4, 3.2, 0x75808a, { y: 7.3, z: -20 }),
    box(4.8, 0.45, 0.1, 0x1b2225, { y: 7.5, z: -18.36 }),
    rod(0.09, 7, STEEL, { y: 11, z: -21 }, 6),
    rod(0.7, 2, 0x5a6468, { x: 1.6, y: 6.4, z: -24 }, 12),
    box(8.4, 0.3, 6.6, 0x4d5558, {
      y: open ? 0.45 : 3.7,
      z: open ? 30.4 : 27.8,
      rx: open ? 0.24 : -1.42,
    }),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      box(1.4, 2.8, 42, GREY, { x: side * 5.05, y: 2.4, z: 6.5 }),
      box(1.7, 0.14, 42, 0x7e898d, { x: side * 5.05, y: 3.86, z: 6.5 }),
      rod(1.3, 1.1, 0x67737a, { x: side * 4.2, y: 4.8, z: -26 }, 14),
      tube(0.09, 0.07, 2.4, 0x1d1f20, {
        x: side * 4.2,
        y: 5.7,
        z: -26,
        rx: -0.7,
      })
    );
    for (let i = 0; i < 9; i++)
      parts.push(
        rod(0.05, 1, 0x889297, { x: side * 5.8, y: 4.4, z: -12 + i * 4.6 }, 4)
      );
  }
  return fuse([], parts);
}

function star(radius: number) {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? radius * 0.382 : radius;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new ShapeGeometry(shape);
}

export function sherman(): BufferGeometry {
  const parts: Part[] = [
    profile(
      [
        [-2.85, 1.05],
        [-2.95, 1.85],
        [1.35, 1.95],
        [2.6, 1.15],
        [2.85, 0.75],
        [2.3, 0.45],
        [-2.5, 0.45],
      ],
      1.75,
      OLIVE
    ),
    profile(
      [
        [-2.95, 1.2],
        [-2.95, 1.85],
        [1.35, 1.95],
        [2.45, 1.2],
      ],
      2.62,
      OLIVE
    ),
    part(new CylinderGeometry(0.98, 1.12, 0.78, 18), OLIVE, {
      y: 2.32,
      z: 0.15,
      sz: 1.16,
    }),
    dome(0.98, OLIVE, { y: 2.68, z: 0.15, sy: 0.22, sz: 1.16 }, 16),
    box(1, 0.52, 0.36, OLIVE, { y: 2.36, z: 1.3 }),
    tube(0.085, 0.065, 2.3, 0x35362a, { y: 2.38, z: 2.5 }),
    rod(0.28, 0.14, 0x3d3e2c, { x: 0.36, y: 2.92, z: -0.1 }, 12),
    tube(0.04, 0.03, 1.1, 0x1c1c1a, { x: 0.36, y: 3.2, z: -0.4, rx: -0.2 }),
    box(0.9, 0.36, 0.3, PACK, { y: 2.5, z: -1.2 }),
    box(1.9, 0.34, 0.5, PACK, { y: 2.05, z: -2.5 }),
    rod(0.012, 2.4, 0x1c1c1a, { x: -0.6, y: 3.9, z: -0.7 }, 3),
    box(0.95, 1.5, 0.42, 0x46472f, { x: 0.55, y: 2.55, z: -2.72, rx: -0.08 }),
    box(0.95, 1.2, 0.42, 0x46472f, { x: -0.55, y: 2.4, z: -2.72, rx: -0.08 }),
    box(1.02, 0.34, 0.6, 0x3a3b29, { x: 0.55, y: 3.36, z: -2.86, rx: -0.3 }),
    box(1.02, 0.34, 0.6, 0x3a3b29, { x: -0.55, y: 3.06, z: -2.86, rx: -0.3 }),
    rod(0.27, 0.12, 0x3d3e2c, { x: 0.5, y: 2.0, z: 1.05 }, 12),
    rod(0.27, 0.12, 0x3d3e2c, { x: -0.5, y: 2.0, z: 1.05 }, 12),
    dome(0.13, 0x3d3e2c, { x: -0.62, y: 1.62, z: 1.85 }, 9),
    tube(0.03, 0.025, 0.5, 0x1c1c1a, { x: -0.62, y: 1.66, z: 2.05 }),
    box(2.4, 0.07, 0.34, 0x5a5a44, { y: 1.2, z: 2.42, rx: 0.9 }),
    part(star(0.42), 0xc9c8bb, { y: 1.62, z: 1.93, rx: -0.98 }),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      profile(
        [
          [-2.75, 0.72],
          [-2.2, 0.06],
          [1.95, 0.06],
          [2.75, 0.66],
          [2.6, 1.08],
          [-2.6, 1.08],
        ],
        0.42,
        0x24231f,
        { x: side * 1.09 }
      )
    );
    for (let i = 0; i < 6; i++)
      parts.push(
        wheel(0.27, 0.1, 0x272622, {
          x: side * 1.32,
          y: 0.36,
          z: -1.75 + i * 0.7,
        }),
        wheel(0.19, 0.14, 0x4e4f39, {
          x: side * 1.32,
          y: 0.36,
          z: -1.75 + i * 0.7,
        }),
        wheel(0.06, 0.19, 0x2f3024, {
          x: side * 1.32,
          y: 0.36,
          z: -1.75 + i * 0.7,
        })
      );
    for (let i = 0; i < 3; i++)
      parts.push(
        box(0.12, 0.42, 0.34, 0x45462f, {
          x: side * 1.33,
          y: 0.72,
          z: -1.4 + i * 1.4,
        }),
        box(0.1, 0.13, 0.86, 0x3b3c2a, {
          x: side * 1.33,
          y: 0.5,
          z: -1.4 + i * 1.4,
        }),
        wheel(0.09, 0.12, 0x3b3c2a, {
          x: side * 1.33,
          y: 0.98,
          z: -1.62 + i * 1.4,
        })
      );
    for (let i = 0; i < 26; i++)
      parts.push(
        box(0.45, 0.05, 0.085, 0x3a3833, {
          x: side * 1.09,
          y: 0.045,
          z: -2.1 + i * 0.157,
        }),
        box(0.45, 0.05, 0.085, 0x3a3833, {
          x: side * 1.09,
          y: 1.1,
          z: -2.5 + i * 0.2,
        })
      );
    parts.push(
      box(0.03, 0.44, 0.74, 0x54553d, { x: side * 1.325, y: 1.58, z: 0.55 }),
      box(0.03, 0.44, 0.7, 0x54553d, { x: side * 1.325, y: 1.58, z: -0.72 }),
      part(star(0.27), 0xc9c8bb, {
        x: side * 1.33,
        y: 1.56,
        z: -1.7,
        ry: (side * Math.PI) / 2,
      }),
      part(star(0.24), 0xc9c8bb, {
        x: side * 1.09,
        y: 2.33,
        z: 0.1,
        ry: (side * Math.PI) / 2,
      }),
      box(0.5, 0.05, 5.1, 0x45462f, { x: side * 1.12, y: 1.19, z: -0.25 }),
      box(0.1, 0.1, 1.5, 0x5b4a33, { x: side * 1.2, y: 1.93, z: -1.1 }),
      dome(0.09, 0xb9b8a8, { x: side * 0.92, y: 1.68, z: 1.92 }, 8),
      wheel(0.33, 0.1, 0x55563f, { x: side * 1.32, y: 0.7, z: 2.3 }),
      wheel(0.3, 0.1, 0x55563f, { x: side * 1.32, y: 0.68, z: -2.35 })
    );
  }
  return fuse([], parts);
}

export function soldier(prone = false): BufferGeometry {
  if (prone)
    return fuse(
      [],
      [
        box(0.46, 0.26, 0.72, KHAKI, { y: 0.17, z: 0.1 }),
        box(0.36, 0.22, 0.42, PACK, { y: 0.38, z: 0.06 }),
        box(0.17, 0.18, 0.86, OLIVE, { x: -0.16, y: 0.1, z: -0.66, ry: 0.12 }),
        box(0.17, 0.18, 0.86, OLIVE, { x: 0.18, y: 0.1, z: -0.62, ry: -0.2 }),
        dome(0.17, HELMET, { y: 0.24, z: 0.62 }, 9),
        box(0.05, 0.07, 1.05, 0x3d3226, { x: 0.22, y: 0.2, z: 0.85 }),
      ]
    );
  return fuse(
    [],
    [
      box(0.46, 0.64, 0.3, KHAKI, { y: 1.1, z: 0.12, rx: 0.42 }),
      box(0.38, 0.46, 0.24, PACK, { y: 1.24, z: -0.14, rx: 0.42 }),
      box(0.18, 0.48, 0.22, OLIVE, { x: -0.12, y: 0.64, z: 0.12, rx: -0.6 }),
      box(0.15, 0.46, 0.17, OLIVE, { x: -0.12, y: 0.23, z: 0.18, rx: 0.3 }),
      box(0.18, 0.5, 0.22, OLIVE, { x: 0.12, y: 0.62, z: -0.1, rx: 0.45 }),
      box(0.15, 0.46, 0.17, OLIVE, { x: 0.12, y: 0.24, z: -0.34, rx: 0.7 }),
      dome(0.17, HELMET, { y: 1.5, z: 0.32 }, 9),
      rod(0.1, 0.16, 0x9a7b62, { y: 1.44, z: 0.31 }, 7),
      box(0.05, 0.07, 1.05, 0x3d3226, { y: 1.06, z: 0.42, ry: 0.7, rz: 0.2 }),
    ]
  );
}

export function hedgehog(): BufferGeometry {
  const parts: Part[] = [];
  for (const [rx, rz] of [
    [0.95, 0],
    [-0.5, 0.82],
    [-0.5, -0.82],
  ] as const)
    for (const [w, l] of [
      [0.2, 0.05],
      [0.05, 0.2],
    ] as const)
      parts.push(box(w, 2.5, l, STEEL, { y: 0.86, rx, rz }));
  return fuse([], parts);
}

export function stake(): BufferGeometry {
  return fuse(
    [],
    [
      rod(0.15, 4.6, 0x4d4030, { y: 1.5, z: 0.4, rx: -0.62 }, 7),
      rod(0.12, 3, 0x4d4030, { x: 0.5, y: 0.8, z: -0.4, rx: -0.3, rz: 0.5 }, 6),
      rod(
        0.12,
        3,
        0x4d4030,
        {
          x: -0.5,
          y: 0.8,
          z: -0.4,
          rx: -0.3,
          rz: -0.5,
        },
        6
      ),
      rod(0.2, 0.12, 0x2a2826, { y: 3.4, z: -0.95, rx: -0.62 }, 10),
    ]
  );
}

export function casemate(): BufferGeometry {
  const roof: [number, number][] = [
    [-7, -6],
    [7, -6],
    [8, 4],
    [5.4, 7],
    [-5.4, 7],
    [-8, 4],
  ];
  return fuse(
    [],
    [
      plan(roof, 1.6, CONCRETE, { y: 3.3 }),
      box(3.8, 3.4, 9, CONCRETE, { x: -5, y: 1.7, z: 0.6 }),
      box(3.8, 3.4, 9, CONCRETE, { x: 5, y: 1.7, z: 0.6 }),
      box(9, 1.3, 1.6, CONCRETE, { y: 0.6, z: 4.2 }),
      box(6.4, 2.2, 0.4, 0x14140f, { y: 2.3, z: 2.6 }),
      box(7.4, 0.5, 1.2, 0x7d796f, { y: 3.4, z: 6.4 }),
      tube(0.16, 0.1, 3.6, 0x23241f, { y: 2.2, z: 5 }),
      ...[-1, 1].map((side) =>
        box(6, 3.6, 13, 0x6e6b4b, {
          x: side * 9.4,
          y: 0.6,
          z: -1,
          rz: side * -0.42,
        })
      ),
    ]
  );
}

export function bascule(): BufferGeometry {
  const paint = 0x7d8785;
  const parts: Part[] = [
    box(7, 0.5, 34, 0x4c4f4d, { y: 4.6 }),
    box(5.4, 0.12, 60, 0x57544c, { y: 4.92 }),
    box(9, 6.6, 7, 0x8d877a, { y: 1.4, z: -20.4 }),
    box(9, 6.6, 6, 0x8d877a, { y: 1.4, z: 20 }),
    box(7.4, 3.6, 5.4, 0x6f7876, { y: 13.6, z: -20.6 }),
    box(3, 2.6, 3.4, 0xa9a593, { x: 6.2, y: 6.4, z: -15 }),
    box(3.4, 0.3, 3.8, 0x4a4238, { x: 6.2, y: 7.8, z: -15 }),
  ];
  for (const side of [-1, 1]) {
    const x = side * 3.5;
    parts.push(
      strut([x, 9.2, -13], [x, 6.6, 16.5], 0.42, paint, 4),
      strut([x, 9.2, -13], [x, 12.6, -20], 0.5, paint, 4),
      strut([x, 4.8, -16], [x, 12.6, -20], 0.6, paint, 4),
      strut([x, 4.8, -24], [x, 12.6, -21], 0.6, paint, 4),
      part(
        new CylinderGeometry(4.6, 4.6, 0.5, 26, 1, false, 0, Math.PI),
        paint,
        { rz: Math.PI / 2, rx: 0.6, x: side * 3.9, y: 8.4, z: -19.6 }
      )
    );
    for (let i = 0; i < 7; i++) {
      const z = -13 + i * 4.9;
      const h = 9.2 - ((z + 13) / 29.5) * 2.6;
      const next = 9.2 - ((z + 4.9 + 13) / 29.5) * 2.6;
      parts.push(strut([x, 4.8, z], [x, h, z], 0.22, paint, 4));
      if (i < 6)
        parts.push(
          strut(
            i % 2 ? [x, 4.8, z] : [x, h, z],
            i % 2 ? [x, next, z + 4.9] : [x, 4.8, z + 4.9],
            0.2,
            paint,
            4
          )
        );
    }
  }
  for (const z of [-13, -8.1])
    parts.push(box(7, 0.3, 0.3, paint, { y: 9.3, z }));
  return fuse([], parts);
}

export function cross(): BufferGeometry {
  const marble = 0xe9e7df;
  return fuse(
    [],
    [
      box(0.17, 1.12, 0.1, marble, { y: 0.56 }),
      box(0.68, 0.17, 0.1, marble, { y: 0.8 }),
    ]
  );
}

export function starStone(): BufferGeometry {
  const marble = 0xe9e7df;
  const tri = (flip: number) =>
    [0, 1, 2].map((k) => {
      const a = (k / 3) * Math.PI * 2 + flip;
      return box(0.6, 0.09, 0.1, marble, {
        x: Math.sin(a) * 0.17,
        y: 0.82 + Math.cos(a) * 0.17,
        rz: -a,
      });
    });
  return fuse(
    [],
    [box(0.15, 0.6, 0.1, marble, { y: 0.3 }), ...tri(0), ...tri(Math.PI)]
  );
}

export function pine(): BufferGeometry {
  const parts: Part[] = [rod(0.16, 3.4, 0x4a3a2c, { y: 1.7 }, 6, 0.1)];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const r = 0.5 + noise(i * 3.7) * 1.1;
    parts.push(
      part(new SphereGeometry(1, 7, 5), i % 2 ? 0x2c3a25 : 0x394a2c, {
        x: Math.cos(a) * r,
        y: 3.3 + noise(i * 1.9) * 1.6,
        z: Math.sin(a) * r,
        sx: 1.3,
        sy: 0.62,
        sz: 1.2,
      })
    );
  }
  return fuse([], parts);
}
