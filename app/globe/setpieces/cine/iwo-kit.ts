import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  type InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import {
  box,
  type Part,
  part,
  profile,
  rod,
  star,
  tube,
} from "../../arsenal/parts";
import { aim } from "./aircraft";
import { lit } from "./env";
import { hood, loft, type PlaneSpec, radial, wing, fin } from "./planes";
import { noise, ramp } from "./shots";
import { LAMP_GLSL, LAMP_HEAD, LAMPS } from "./snow";
import type { CineStage } from "./stage";
import { fuse, type Smooth, spindle } from "./superfort";
import { Props } from "./troupe";

const HULL = 0x596058;
const HULL_DARK = 0x474d47;
const HULL_PALE = 0x6d7468;
const TRACK = 0x2c2a28;
const RUST = 0x51463c;

const BELT: [z: number, y: number][] = [
  [-3.86, 1.16],
  [-3.5, 1.62],
  [-2.9, 1.78],
  [2.5, 1.78],
  [3.4, 1.56],
  [3.9, 1.14],
  [3.78, 0.7],
  [3.1, 0.24],
  [2.55, 0.06],
  [-2.8, 0.06],
  [-3.45, 0.34],
  [-3.82, 0.76],
];

const LINKS = BELT.map((a, i) => {
  const b = BELT[(i + 1) % BELT.length]!;
  return {
    a,
    b,
    long: Math.hypot(b[0] - a[0], b[1] - a[1]),
    turn: Math.atan2(b[1] - a[1], b[0] - a[0]),
  };
});
const LOOP = LINKS.reduce((sum, link) => sum + link.long, 0);
const CLEATS = 62;

function onBelt(s: number): [z: number, y: number, turn: number] {
  let v = ((s % LOOP) + LOOP) % LOOP;
  for (const { a, b, long, turn } of LINKS) {
    if (v <= long) {
      const f = v / long;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, turn];
    }
    v -= long;
  }
  return [BELT[0]![0], BELT[0]![1], 0];
}

function cleat(): BufferGeometry {
  return fuse(
    [],
    [
      box(0.42, 0.045, 0.2, TRACK, {}),
      box(0.4, 0.1, 0.03, RUST, { y: 0.06, z: 0.04 }),
      box(0.03, 0.09, 0.14, RUST, { x: -0.19, y: 0.06, z: -0.02 }),
      box(0.03, 0.09, 0.14, RUST, { x: 0.19, y: 0.06, z: -0.02 }),
    ]
  );
}

const spun = new Quaternion();
const lean = new Quaternion();
const whole = new Matrix4();
const each = new Matrix4();
const at = new Vector3();
const size = new Vector3();
const ACROSS = new Vector3(1, 0, 0);

export class Treads extends Props {
  constructor(stage: CineStage, vehicles: number) {
    super(stage, cleat(), vehicles * 2 * CLEATS);
  }

  run(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    roll: number,
    travel: number
  ) {
    whole.compose(
      at.set(x, y, z),
      spun.copy(aim(yaw, pitch, roll)),
      size.setScalar(0.001)
    );
    for (const side of [-1, 1])
      for (let i = 0; i < CLEATS; i++) {
        const [cz, cy, turn] = onBelt((i / CLEATS) * LOOP - travel);
        each.compose(
          at.set(side * 1.34, cy, cz),
          lean.setFromAxisAngle(ACROSS, -turn),
          size.setScalar(1)
        );
        this.put(each.premultiply(whole));
      }
  }
}

function lowerHull(parts: Part[], still: boolean) {
  for (const side of [-1, 1]) {
    const x = side * 1.34;
    const inner = BELT.map(
      ([z, y]) => [z * 0.972, 0.92 + (y - 0.92) * 0.94] as [number, number]
    );
    parts.push(
      profile(inner, 0.52, HULL, { x }),
      profile(
        BELT.map(
          ([z, y]) => [z * 0.86, 0.94 + (y - 0.94) * 0.62] as [number, number]
        ),
        0.56,
        HULL_PALE,
        { x }
      )
    );
    for (let i = 0; i < 9; i++)
      parts.push(
        part(
          new CylinderGeometry(0.13, 0.13, 0.5, 10).rotateZ(Math.PI / 2),
          HULL_DARK,
          { x, y: 0.24, z: -2.6 + i * 0.64 }
        )
      );
    if (still)
      for (let i = 0; i < CLEATS; i += 2) {
        const [cz, cy, turn] = onBelt((i / CLEATS) * LOOP);
        parts.push(
          box(0.42, 0.09, 0.2, i % 4 ? TRACK : RUST, {
            x,
            y: cy,
            z: cz,
            rx: -turn,
          })
        );
      }
  }
}

function mount(parts: Part[], x: number, y: number, z: number, shield = true) {
  parts.push(
    rod(0.035, 0.42, HULL_DARK, { x, y: y + 0.21, z }, 8),
    tube(0.017, 0.014, 0.95, 0x1d1e1e, { x, y: y + 0.46, z: z + 0.55 }, 8),
    box(0.1, 0.12, 0.5, 0x242625, { x, y: y + 0.45, z: z - 0.05 }),
    box(0.1, 0.16, 0.2, 0x5b5f45, { x: x + 0.12, y: y + 0.42, z })
  );
  if (shield)
    parts.push(
      box(0.84, 0.05, 0.04, HULL_DARK, { x, y: y + 0.34, z: z + 0.22 }),
      box(0.05, 0.2, 0.05, HULL_DARK, { x: x - 0.12, y: y + 0.26, z: z + 0.2 }),
      box(0.05, 0.2, 0.05, HULL_DARK, { x: x + 0.12, y: y + 0.26, z: z + 0.2 }),
      box(0.36, 0.42, 0.02, HULL, { x: x - 0.24, y: y + 0.5, z: z + 0.24 }),
      box(0.36, 0.42, 0.02, HULL, { x: x + 0.24, y: y + 0.5, z: z + 0.24 })
    );
}

export function amtrac(still = false): BufferGeometry {
  const parts: Part[] = [
    profile(
      [
        [-3.72, 0.34],
        [-3.9, 0.7],
        [2.6, 0.7],
        [3.62, 1.5],
        [3.72, 1.12],
        [3.05, 0.34],
      ],
      2.1,
      HULL
    ),
    box(2.1, 0.06, 5.2, HULL_DARK, { y: 0.73, z: -1.28 }),
    profile(
      [
        [1.3, 0.7],
        [1.3, 2.46],
        [1.95, 2.46],
        [2.5, 1.86],
        [3.62, 1.5],
        [2.6, 0.7],
      ],
      2.1,
      HULL
    ),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      profile(
        [
          [-3.88, 0.7],
          [-3.88, 2.28],
          [-3.6, 2.44],
          [1.5, 2.46],
          [1.5, 0.7],
        ],
        0.07,
        HULL,
        { x: side * 1.09 }
      ),
      box(0.13, 0.07, 5.3, HULL_PALE, { x: side * 1.1, y: 2.46, z: -1.1 }),
      box(0.56, 0.05, 6.2, HULL_PALE, { x: side * 1.36, y: 1.88, z: -0.2 }),
      box(0.05, 0.13, 5.9, HULL_DARK, { x: side * 1.63, y: 1.9, z: -0.2 }),
      box(0.42, 0.3, 0.05, HULL_DARK, {
        x: side * 0.52,
        y: 2.17,
        z: 2.24,
        rx: -0.83,
      })
    );
    for (let i = 0; i < 6; i++)
      parts.push(
        box(0.06, 1.6, 0.08, HULL_DARK, {
          x: side * 1.03,
          y: 1.55,
          z: -3.4 + i * 0.9,
        })
      );
  }
  parts.push(
    star(0.34, 0xd4d3c8, { x: -1.665, y: 1.3, z: -0.1, ry: -Math.PI / 2 }),
    star(0.34, 0xd4d3c8, { x: 1.665, y: 1.3, z: -0.1, ry: Math.PI / 2 }),
    rod(0.05, 0.4, 0xb8b6aa, { x: 0.86, y: 2.6, z: 1.6 }, 8)
  );
  mount(parts, -0.62, 2.46, 1.5);
  mount(parts, 0.62, 2.46, 1.5);
  lowerHull(parts, still);
  return fuse([], parts);
}

export const TAILGATE = { y: 0.72, z: -3.9 };

export function tailgate(): BufferGeometry {
  return fuse(
    [],
    [
      box(2.0, 1.62, 0.09, HULL, { y: 0.81 }),
      ...[-0.6, 0, 0.6].map((x) =>
        box(0.09, 1.5, 0.05, HULL_DARK, { x, y: 0.81, z: 0.06 })
      ),
      ...[0.3, 0.62, 0.94, 1.26].map((y) =>
        box(1.8, 0.05, 0.05, HULL_DARK, { y, z: 0.07 })
      ),
    ]
  );
}

export function gunAmtrac(still = false): BufferGeometry {
  const parts: Part[] = [
    profile(
      [
        [-3.72, 0.34],
        [-3.9, 1.2],
        [-3.6, 2.02],
        [1.7, 2.02],
        [2.5, 1.8],
        [3.62, 1.5],
        [3.72, 1.12],
        [3.05, 0.34],
      ],
      2.12,
      HULL
    ),
    box(0.44, 0.24, 0.05, HULL_DARK, { x: -0.5, y: 1.95, z: 2.08, rx: -1.15 }),
    box(0.44, 0.24, 0.05, HULL_DARK, { x: 0.5, y: 1.95, z: 2.08, rx: -1.15 }),
    box(1.5, 0.12, 1.3, HULL_DARK, { y: 2.06, z: -2.7 }),
    tube(0.1, 0.085, 0.95, HULL_DARK, { y: 2.5, z: 1.45 }, 12),
    tube(0.15, 0.15, 0.4, HULL, { y: 2.5, z: 0.95 }, 12),
    box(0.9, 0.62, 0.18, HULL, { y: 2.48, z: 0.76 }),
  ];
  for (const side of [-1, 1])
    parts.push(
      box(0.56, 0.05, 6.2, HULL_PALE, { x: side * 1.36, y: 1.88, z: -0.2 }),
      box(0.05, 0.13, 5.9, HULL_DARK, { x: side * 1.63, y: 1.9, z: -0.2 }),
      star(0.34, 0xd4d3c8, {
        x: side * 1.665,
        y: 1.3,
        z: -0.1,
        ry: (side * Math.PI) / 2,
      })
    );
  mount(parts, 0, 2.78, -1.05, false);
  lowerHull(parts, still);
  const drum = new CylinderGeometry(0.88, 1.02, 0.74, 20, 1, true).translate(
    0,
    2.4,
    -0.2
  );
  const within = new CylinderGeometry(0.8, 0.8, 0.05, 18).translate(
    0,
    2.5,
    -0.2
  );
  return fuse(
    [
      [drum, HULL],
      [within, 0x2a2c29],
    ],
    parts
  );
}

export function corsair(): PlaneSpec {
  const top = hood(
    [
      { z: -1.7, w: 0.16, h: 0.08, y: 0.62 },
      { z: -1.25, w: 0.32, h: 0.34, y: 0.6 },
      { z: -0.7, w: 0.34, h: 0.46, y: 0.58 },
      { z: -0.2, w: 0.31, h: 0.42, y: 0.58 },
      { z: 0.16, w: 0.22, h: 0.08, y: 0.62 },
    ],
    [-1.2, -0.72, -0.24]
  );
  const parts: Smooth[] = [
    [
      loft([
        { z: -5.3, w: 0.05, h: 0.12, y: 0.28 },
        { z: -4.3, w: 0.2, h: 0.34, y: 0.22 },
        { z: -3.0, w: 0.4, h: 0.55, y: 0.14 },
        { z: -1.4, w: 0.58, h: 0.72, y: 0.05 },
        { z: 0.4, w: 0.64, h: 0.74, y: 0 },
        { z: 1.8, w: 0.66, h: 0.72, y: 0 },
        { z: 2.8, w: 0.7, h: 0.72, y: 0 },
        { z: 3.35, w: 0.7, h: 0.71, y: 0 },
        { z: 3.7, w: 0.62, h: 0.62, y: 0 },
      ]),
      0xffffff,
    ],
    ...radial(3.72, 0.6, 0.2),
    ...wing(
      [
        [0.4, 0.62, 2.7, -0.3, 0.16],
        [1.2, 0.62, 2.68, -0.78, 0.15],
        [1.75, 0.6, 2.66, -0.98, 0.15],
        [2.25, 0.58, 2.6, -0.96, 0.14],
        [3.2, 0.5, 2.4, -0.76, 0.13],
        [4.4, 0.36, 2.08, -0.5, 0.12],
        [5.4, 0.16, 1.66, -0.29, 0.1],
        [6.0, -0.1, 1.02, -0.17, 0.08],
        [6.24, -0.34, 0.4, -0.12, 0.06],
      ],
      0xffffff
    ),
    ...wing(
      [
        [0, -4.0, 1.45, 0.42, 0.1],
        [1.0, -4.05, 1.3, 0.42, 0.09],
        [1.9, -4.2, 0.98, 0.42, 0.08],
        [2.4, -4.4, 0.5, 0.42, 0.06],
      ],
      0xffffff
    ),
    [
      fin([
        [0.3, -3.5, 1.9],
        [0.9, -3.9, 1.6],
        [1.4, -4.1, 1.25],
        [1.75, -4.3, 0.8],
        [1.88, -4.5, 0.4],
      ])[0],
      0xffffff,
    ],
    top.smooth,
  ];
  const hard: Part[] = [...top.hard];
  for (const side of [-1, 1]) {
    for (const x of [3.0, 3.35, 3.7])
      hard.push(
        tube(
          0.03,
          0.03,
          0.4,
          0x1c1d1e,
          { x: side * x, y: -0.76 + (x - 3) * 0.2, z: 1.75 },
          6
        )
      );
    for (const x of [2.6, 3.0, 3.4, 3.8])
      hard.push(
        tube(
          0.055,
          0.05,
          1.5,
          0x777a74,
          { x: side * x, y: -1.12 + (x - 2.6) * 0.2, z: 0.6 },
          6
        )
      );
  }
  return {
    key: "corsair",
    body: fuse(parts, hard),
    props: [[0, 0, 4.0, 2.0]],
    top: 0x1a2c47,
    under: 0x1f3350,
    cowl: 0x1a2c47,
    mark: "star",
    wing: [4.35, -0.3, 0.66],
    side: [-2.35, 0.1, 0.5],
    matte: 1,
  };
}

export function lst(): BufferGeometry {
  const hull = 0x5f6a6d;
  const deck = 0x4a5254;
  const parts: Part[] = [
    profile(
      [
        [-49, 1],
        [-50, 7.4],
        [38, 7.6],
        [49, 9.4],
        [49.6, 8],
        [46, -1],
        [-46, -1],
      ],
      15,
      hull
    ),
    box(14.4, 0.3, 82, deck, { y: 7.7, z: -6 }),
    box(13, 5, 13, hull, { y: 10, z: -39 }),
    box(9, 3, 8, hull, { y: 14, z: -38 }),
    box(6, 2, 5, 0x737d80, { y: 16.4, z: -38 }),
    rod(0.25, 14, deck, { y: 21, z: -39 }, 6),
    rod(0.2, 12, deck, { y: 13, z: 20 }, 6),
    box(3, 3, 4, hull, { y: 9.4, z: 42 }),
  ];
  for (const [x, z] of [
    [-5, 34],
    [5, 34],
    [-5.6, -28],
    [5.6, -28],
    [0, 45],
  ] as const)
    parts.push(
      rod(1.5, 1.2, hull, { x, y: 8.8, z }, 10),
      tube(0.12, 0.09, 2.6, 0x2c2f30, { x, y: 10.2, z: z + 1, rx: -0.6 }, 5)
    );
  for (let i = 0; i < 26; i++)
    parts.push(
      box(2.3, 2.2, 5.2 - 2 * noise(i * 3.1), i % 3 ? 0x4d523d : 0x5a5f4a, {
        x: -4.4 + (i % 3) * 4.4,
        y: 9,
        z: -25 + Math.floor(i / 3) * 6.8,
      })
    );
  return fuse([], parts);
}

export function mountainGun(): BufferGeometry {
  const paint = 0x5c5638;
  const dark = 0x35322a;
  const parts: Part[] = [
    box(1.5, 0.62, 0.05, paint, { y: 1.0, z: 0.46, rx: -0.12 }),
    box(0.6, 0.42, 0.05, paint, { x: -0.45, y: 1.5, z: 0.4, rx: -0.12 }),
    box(0.6, 0.42, 0.05, paint, { x: 0.45, y: 1.5, z: 0.4, rx: -0.12 }),
    box(0.3, 0.2, 1.7, paint, { y: 0.86, z: 0.35 }),
    rod(0.05, 1.3, dark, { y: 0.52, rz: Math.PI / 2 }, 8),
    box(0.1, 0.12, 2.1, paint, { x: -0.22, y: 0.4, z: -1.1, rx: -0.18 }),
    box(0.1, 0.12, 2.1, paint, { x: 0.22, y: 0.4, z: -1.1, rx: -0.18 }),
    box(0.7, 0.3, 0.08, dark, { y: 0.18, z: -2.12 }),
    rod(0.09, 0.03, dark, { x: -0.42, y: 0.98, z: 0.0, rz: Math.PI / 2 }, 12),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      part(
        new CylinderGeometry(0.52, 0.52, 0.07, 26, 1, true).rotateZ(
          Math.PI / 2
        ),
        dark,
        { x: side * 0.66, y: 0.52 }
      ),
      part(
        new CylinderGeometry(0.46, 0.46, 0.05, 26, 1, true)
          .scale(-1, 1, 1)
          .rotateZ(Math.PI / 2),
        paint,
        { x: side * 0.66, y: 0.52 }
      ),
      part(
        new CylinderGeometry(0.1, 0.1, 0.16, 12).rotateZ(Math.PI / 2),
        dark,
        { x: side * 0.66, y: 0.52 }
      )
    );
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      parts.push(
        box(0.035, 0.42, 0.04, 0x6b5c3c, {
          x: side * 0.66,
          y: 0.52 + Math.cos(a) * 0.27,
          z: Math.sin(a) * 0.27,
          rx: a,
        })
      );
    }
  }
  return fuse([], parts);
}

export function gunTube(): BufferGeometry {
  return fuse(
    [
      [
        spindle(
          [
            [-0.62, 0],
            [-0.62, 0.105],
            [-0.3, 0.11],
            [0.1, 0.088],
            [1.5, 0.062],
            [1.62, 0.07],
            [1.72, 0.07],
            [1.72, 0.038],
            [1.6, 0.036],
          ],
          18
        ),
        0x403d31,
      ],
    ],
    [box(0.24, 0.24, 0.24, 0x3a372c, { z: -0.6 })]
  );
}

export function shellCase(): BufferGeometry {
  return fuse([
    [
      spindle(
        [
          [-0.24, 0],
          [-0.24, 0.043],
          [0.04, 0.04],
        ],
        12
      ),
      0xa88a45,
    ],
    [
      spindle(
        [
          [0.04, 0.038],
          [0.16, 0.034],
          [0.25, 0.016],
          [0.28, 0],
        ],
        12
      ),
      0x4c4a3a,
    ],
  ]);
}

interface Bore {
  long: number;
  half: number;
  high: number;
  sway?: number;
  seed?: number;
  hex: number;
  ends?: [near: boolean, far: boolean];
}

export function bore({
  long,
  half,
  high,
  sway = 0,
  seed = 0,
  hex,
  ends = [true, true],
}: Bore): BufferGeometry {
  const rows = Math.round(long / 0.16);
  const sides = 40;
  const position: number[] = [];
  const index: number[] = [];
  const colours: number[] = [];
  const base = new Color(hex);
  const pick = new Color();
  const chip = (a: number, z: number) =>
    0.5 * noise(Math.floor(a * 2.6 + seed) * 7.1 + Math.floor(z * 2.3) * 3.3) +
    0.32 * noise(Math.floor(a * 5.1) * 3.7 + Math.floor(z * 4.9 + seed) * 9.1) +
    0.18 * noise(a * 33.1 + z * 71.7);
  for (let i = 0; i <= rows; i++) {
    const z = (i / rows) * long;
    const off = sway * Math.sin((z / long) * Math.PI * 1.4);
    for (let j = 0; j <= sides; j++) {
      const v = j / sides;
      let x: number;
      let y: number;
      const wall = high - half;
      const run = 2 * wall + Math.PI * half + 2 * half;
      const s = v * run;
      if (s < wall) [x, y] = [half, s];
      else if (s < wall + Math.PI * half) {
        const a = (s - wall) / half;
        [x, y] = [Math.cos(a) * half, wall + Math.sin(a) * half];
      } else if (s < 2 * wall + Math.PI * half)
        [x, y] = [-half, wall - (s - wall - Math.PI * half)];
      else [x, y] = [-half + (s - 2 * wall - Math.PI * half), 0];
      const floor = s >= 2 * wall + Math.PI * half - 1e-6;
      const c = chip(v * run, z);
      const push = floor || j === 0 || j === sides ? 0 : (c - 0.5) * 0.24;
      const l = Math.hypot(x, y - wall) || 1;
      position.push(
        x + (x / l) * push + off,
        floor ? (c - 0.5) * 0.05 : y + ((y - wall) / l) * push,
        z
      );
      pick.copy(base).multiplyScalar(0.72 + 0.6 * c);
      if (floor) pick.multiplyScalar(0.8);
      colours.push(pick.r, pick.g, pick.b);
    }
  }
  const n = sides + 1;
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * n + j;
      index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  for (const [end, on] of ends.entries())
    if (on) {
      const row = end ? rows * n : 0;
      const mid = position.length / 3;
      const off = end ? sway * Math.sin(Math.PI * 1.4) : 0;
      position.push(off, high * 0.5, end ? long + 0.2 : -0.2);
      colours.push(base.r * 0.6, base.g * 0.6, base.b * 0.6);
      for (let j = 0; j < sides; j++)
        if (end) index.push(mid, row + j + 1, row + j);
        else index.push(mid, row + j, row + j + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setAttribute(
    "color",
    new BufferAttribute(new Float32Array(colours), 3)
  );
  geometry.setIndex(index);
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

export function boulder(seed: number, hex: number, flatness = 0.7) {
  const geometry = new SphereGeometry(1, 13, 9);
  const p = geometry.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k =
      0.78 +
      0.2 * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 + seed * 2) +
      0.13 * Math.sin(y * 5.3 + x * 4.1 + seed * 3) +
      0.08 * Math.sin(z * 9.1 + y * 7 + seed);
    p.setXYZ(i, x * k, y * k * flatness, z * k);
  }
  const flat = geometry.toNonIndexed();
  flat.deleteAttribute("uv");
  flat.deleteAttribute("normal");
  flat.computeVertexNormals();
  return fuse([[flat, hex]]);
}

export function lampMesh(stage: CineStage, geometry: BufferGeometry) {
  const mesh = new Mesh(
    geometry,
    lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
      key: "iwo-lamp",
      uniforms: { ...LAMPS },
      fragmentHead: LAMP_HEAD,
      light: LAMP_GLSL,
    })
  );
  mesh.scale.setScalar(0.001);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

export function lantern(): BufferGeometry {
  return fuse(
    [
      [new SphereGeometry(0.045, 10, 8).translate(0, 0.12, 0), 0xffe0a0],
      [
        new CylinderGeometry(0.05, 0.065, 0.05, 12).translate(0, 0.03, 0),
        0x3a352c,
      ],
      [
        new CylinderGeometry(0.02, 0.055, 0.05, 12).translate(0, 0.19, 0),
        0x3a352c,
      ],
    ],
    [
      box(0.006, 0.17, 0.006, 0x3a352c, { x: -0.062, y: 0.11 }),
      box(0.006, 0.17, 0.006, 0x3a352c, { x: 0.062, y: 0.11 }),
      box(0.13, 0.006, 0.006, 0x3a352c, { y: 0.27 }),
      box(0.006, 0.08, 0.006, 0x3a352c, { x: -0.062, y: 0.235 }),
      box(0.006, 0.08, 0.006, 0x3a352c, { x: 0.062, y: 0.235 }),
    ]
  );
}

export function pipe(long: number, r = 0.038): BufferGeometry {
  return fuse([
    [new CylinderGeometry(r, r, long, 12).translate(0, long / 2, 0), 0x6e6a62],
    [
      new CylinderGeometry(r * 1.25, r * 1.25, 0.09, 12).translate(
        0,
        long * 0.52,
        0
      ),
      0x5a564f,
    ],
    [
      new LatheGeometry(
        [
          [r * 1.2, 0],
          [r * 1.2, 0.03],
          [0, 0.034],
        ].map(([a, b]) => new Vector2(a, b)),
        12
      ).translate(0, long - 0.01, 0),
      0x5a564f,
    ],
  ]);
}

export function colours(stage: CineStage, wide: number, deep: number) {
  const uniforms = {
    uTop: { value: new Vector3() },
    uDown: { value: new Vector3(0, -1, 0) },
    uFly: { value: new Vector3(1, 0, 0) },
    uSize: { value: new Vector2(wide / 1000, deep / 1000) },
    uSlack: { value: 0 },
  };
  const geometry = new PlaneGeometry(1, 1, 40, 16).translate(0.5, -0.5, 0);
  const mesh = new Mesh(
    geometry,
    lit(
      stage.env,
      new MeshLambertMaterial({ color: 0xffffff, side: DoubleSide }),
      {
        key: "iwo-flag",
        uniforms,
        vertexHead: /* glsl */ `
varying vec2 vCloth;
uniform vec3 uTop;
uniform vec3 uDown;
uniform vec3 uFly;
uniform vec2 uSize;
uniform float uSlack;
vec3 clothAt(vec2 c) {
  vec3 across = normalize(cross(uFly, uDown));
  float u = c.x;
  float w = uSize.x;
  float a = u * 7.4 - uTime * 11.0 + c.y * 1.3;
  float b = u * 13.0 - uTime * 17.0 - c.y * 2.1;
  float swing = (sin(a) * 0.075 + sin(b) * 0.03) * w * smoothstep(0.0, 0.35, u) * (1.0 + 0.7 * uSlack);
  float lift = sin(a * 0.5 + 0.7) * 0.035 * w * u;
  vec3 p = uTop + uDown * (c.y * uSize.y);
  p += uFly * (u * w * (0.955 - 0.18 * uSlack));
  p.y -= w * u * u * (0.09 + 0.5 * uSlack) + lift;
  return p + across * swing;
}`,
        normal: /* glsl */ `
vec2 cc = vec2(position.x, -position.y);
vec3 c0 = clothAt(cc);
objectNormal = normalize(cross(clothAt(cc + vec2(0.0, 0.02)) - c0, clothAt(cc + vec2(0.02, 0.0)) - c0));`,
        vertex: /* glsl */ `
vCloth = vec2(position.x, -position.y);
transformed = clothAt(vCloth);`,
        fragmentHead: "varying vec2 vCloth;",
        color: /* glsl */ `
{
  float stripe = mod(floor(vCloth.y * 13.0), 2.0);
  vec3 cloth = mix(vec3(0.44, 0.03, 0.045), vec3(0.8, 0.79, 0.76), stripe);
  if (vCloth.x < 0.4 && vCloth.y < 7.0 / 13.0) {
    vec2 cell = vec2(vCloth.x / 0.4 * 8.0, vCloth.y * 13.0 / 7.0 * 6.0);
    vec2 q = fract(cell) - 0.5;
    float a = atan(q.x, -q.y);
    float r = length(q) * (1.0 + 0.34 * cos(a * 5.0));
    float soft = clamp(length(fwidth(cell)), 0.02, 0.5);
    float dot5 = smoothstep(0.3 + soft, 0.3 - soft, r);
    cloth = mix(vec3(0.022, 0.036, 0.13), vec3(0.8, 0.79, 0.76), dot5 * 0.92);
  }
  float hem = smoothstep(0.012, 0.006, vCloth.x);
  diffuseColor.rgb = mix(cloth, vec3(0.7, 0.68, 0.62), hem);
}`,
        light: /* glsl */ `
{
  vec3 v = normalize(cameraPosition - vCine);
  float through = max(dot(-v, uSunDir), 0.0);
  outgoingLight += diffuseColor.rgb * uSunColor * (0.05 + 0.22 * through) * cineSun;
}`,
      }
    )
  );
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  stage.scene.add(mesh);
  return { mesh, uniforms };
}

export function reunionStone(): BufferGeometry {
  const granite = 0x8b8780;
  const slab = new BoxGeometry(2.5, 1.55, 0.34, 6, 5, 1);
  const p = slab.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    if (y > 0.7) p.setY(i, y + 0.12 * Math.cos((x / 1.25) * 1.4) - 0.05);
    p.setZ(i, p.getZ(i) * (1 - 0.18 * ramp(-0.7, 0.8, y)));
  }
  slab.computeVertexNormals();
  return fuse(
    [[slab.translate(0, 1.32, 0), granite]],
    [
      box(3.1, 0.3, 1.1, 0x77736c, { y: 0.42 }),
      box(4.4, 0.3, 2.3, 0x9a968d, { y: 0.14 }),
    ]
  );
}

export function plaque(japanese: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 560;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#3a3936";
  pen.fillRect(0, 0, 1024, 560);
  pen.fillStyle = "#c9c4b6";
  pen.textAlign = "center";
  if (japanese) {
    pen.font = "600 74px 'Noto Serif CJK JP','Hiragino Mincho ProN',serif";
    pen.fillText("名誉の再会", 512, 130);
    for (let c = 0; c < 15; c++)
      for (let r = 0; r < 8; r++) {
        if (noise(c * 3.1 + r) < 0.1) continue;
        const x = 120 + c * 56;
        const y = 190 + r * 42;
        pen.lineWidth = 3;
        pen.strokeStyle = "#a9a496";
        pen.beginPath();
        for (let s = 0; s < 4; s++) {
          const a = noise(c * 7 + r * 13 + s);
          pen.moveTo(x - 11, y - 10 + s * 7);
          pen.lineTo(x + 11, y - 10 + s * 7 + (a - 0.5) * 6);
        }
        pen.moveTo(x, y - 14);
        pen.lineTo(x + (noise(c + r * 5) - 0.5) * 12, y + 15);
        pen.stroke();
      }
  } else {
    pen.font = "600 66px Georgia, 'Times New Roman', serif";
    pen.fillText("REUNION OF HONOR", 512, 128);
    pen.strokeStyle = "#a9a496";
    pen.lineWidth = 5;
    for (let r = 0; r < 7; r++) {
      let x = 150 + 40 * noise(r * 3.3);
      const end = 874 - 40 * noise(r * 5.1);
      while (x < end) {
        const l = 24 + 70 * noise(x * 0.37 + r);
        pen.beginPath();
        pen.setLineDash([7, 5]);
        pen.moveTo(x, 200 + r * 48);
        pen.lineTo(Math.min(x + l, end), 200 + r * 48);
        pen.stroke();
        x += l + 18;
      }
    }
  }
  return canvas;
}

export function tussock(seed: number): BufferGeometry {
  const position: number[] = [];
  const colours: number[] = [];
  const a = new Color(0x4d5a24);
  const b = new Color(0xa09a55);
  const pick = new Color();
  for (let i = 0; i < 26; i++) {
    const r = noise(seed * 3.1 + i * 1.7) * 0.16;
    const t = noise(seed * 5.3 + i * 2.9) * Math.PI * 2;
    const x = Math.cos(t) * r;
    const z = Math.sin(t) * r;
    const long = 0.35 + 0.5 * noise(seed + i * 4.1);
    const out = 0.12 + 0.3 * noise(seed * 2 + i * 6.3);
    const dx = Math.cos(t) * out;
    const dz = Math.sin(t) * out;
    const w = 0.012;
    const nx = -Math.sin(t) * w;
    const nz = Math.cos(t) * w;
    const m = [x + dx * 0.35, long * 0.65, z + dz * 0.35] as const;
    const e = [x + dx, long, z + dz] as const;
    position.push(
      x - nx,
      0,
      z - nz,
      x + nx,
      0,
      z + nz,
      m[0] + nx,
      m[1],
      m[2] + nz,
      x - nx,
      0,
      z - nz,
      m[0] + nx,
      m[1],
      m[2] + nz,
      m[0] - nx,
      m[1],
      m[2] - nz,
      m[0] - nx,
      m[1],
      m[2] - nz,
      m[0] + nx,
      m[1],
      m[2] + nz,
      e[0],
      e[1],
      e[2]
    );
    for (let k = 0; k < 9; k++) {
      pick
        .copy(a)
        .lerp(
          b,
          [0, 0, 0.5, 0, 0.5, 0.5, 0.5, 0.5, 1][k]! *
            (0.5 + 0.5 * noise(i + seed))
        );
      if ([0, 1, 3].includes(k)) pick.multiplyScalar(0.5);
      colours.push(pick.r, pick.g, pick.b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setAttribute(
    "color",
    new BufferAttribute(new Float32Array(colours), 3)
  );
  const normal = new Float32Array(position.length);
  for (let i = 1; i < normal.length; i += 3) normal[i] = 1;
  geometry.setAttribute("normal", new BufferAttribute(normal, 3));
  return geometry;
}

export function twoSided(mesh: InstancedMesh) {
  (mesh.material as MeshLambertMaterial).side = DoubleSide;
  return mesh;
}
