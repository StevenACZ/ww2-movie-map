import {
  BufferAttribute,
  type BufferGeometry,
  CylinderGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";
import { aim } from "./aircraft";
import { type Limbs, sprinting, standing, strolling } from "./aircrew";
import { type Inject, lit, litDepth } from "./env";
import { helmet } from "./gis";
import { bag } from "./men";
import { bone } from "./monuments";
import { loft, type Ring } from "./planes";
import { LAMP_GLSL, LAMP_HEAD, LAMPS } from "./snow";
import type { CineStage } from "./stage";
import { fuse, type Smooth } from "./superfort";

const BODY = 0;
const LEG = 1;
const ARM = 2;
const HEAD = 3;
const GEAR = 5;

export type V3 = [number, number, number];
type Level = [height: number, wide: number, deep: number, ahead?: number];
type Knot = [x: number, y: number, z: number, r: number, flat?: number];

export interface Look {
  coat: number;
  legs: number;
  skin?: number;
  hair?: number;
  boots?: "high" | "shoe" | "bare";
  hem?: number;
  flare?: number;
  bulk?: number;
  collar?: number;
  belt?: number;
  hat?: "ssh40" | "pilotka" | "m42" | "field" | "scarf" | "felt" | "flat";
  hatHex?: number;
  long?: boolean;
  roll?: number;
  gun?: "ppsh" | "rifle" | "slung";
  band?: number;
  sack?: number;
  satchel?: number;
  apron?: number;
  fine?: number;
}

const WOOD = 0x5a3820;
const IRON = 0x26272a;

export function ppsh(): Smooth[] {
  const shell = (r: number, l: number, z: number) =>
    new CylinderGeometry(r, r, l, 10).rotateX(Math.PI / 2).translate(0, 0, z);
  return [
    [
      loft(
        [
          { z: -0.36, w: 0.02, h: 0.062, y: -0.035, square: 3 },
          { z: -0.3, w: 0.022, h: 0.058, y: -0.03, square: 3 },
          { z: -0.12, w: 0.02, h: 0.034, y: -0.012, square: 3 },
          { z: 0.1, w: 0.024, h: 0.03, y: -0.01, square: 3 },
          { z: 0.2, w: 0.02, h: 0.024, y: -0.008, square: 3 },
        ],
        10
      ),
      WOOD,
    ],
    [shell(0.022, 0.32, 0.06).translate(0, 0.022, 0), IRON],
    [shell(0.02, 0.28, 0.33).translate(0, 0.02, 0), 0x303134],
    [
      new CylinderGeometry(0.078, 0.078, 0.062, 18)
        .rotateX(Math.PI / 2)
        .translate(0, -0.085, 0.16),
      IRON,
    ],
  ];
}

export function rifle(): Smooth[] {
  return [
    [
      loft(
        [
          { z: -0.42, w: 0.019, h: 0.06, y: -0.04, square: 3 },
          { z: -0.32, w: 0.021, h: 0.05, y: -0.032, square: 3 },
          { z: -0.16, w: 0.019, h: 0.026, y: -0.008, square: 3 },
          { z: 0.05, w: 0.022, h: 0.03, y: -0.004, square: 3 },
          { z: 0.62, w: 0.015, h: 0.018, y: 0, square: 3 },
        ],
        10
      ),
      WOOD,
    ],
    [
      new CylinderGeometry(0.009, 0.011, 0.86, 8)
        .rotateX(Math.PI / 2)
        .translate(0, 0.018, 0.42),
      IRON,
    ],
    [
      new CylinderGeometry(0.014, 0.014, 0.2, 8)
        .rotateX(Math.PI / 2)
        .translate(0, 0.022, -0.04),
      IRON,
    ],
  ];
}

const from = new Vector3();
const to = new Vector3();
const ahead = new Vector3(0, 0, 1);
const spin = new Quaternion();
const held = new Matrix4();

function hold(parts: Smooth[], butt: V3, muzzle: V3, grip = 0): Smooth[] {
  from.set(...butt);
  to.set(...muzzle)
    .sub(from)
    .normalize();
  spin.setFromUnitVectors(ahead, to);
  from.addScaledVector(to, grip);
  held.compose(from, spin, new Vector3(1, 1, 1));
  return parts.map(([geometry, hex]) => [geometry.applyMatrix4(held), hex]);
}

export function folk(look: Look): BufferGeometry {
  const {
    coat,
    legs,
    skin = 0xb58f78,
    hair = 0x3a2a1c,
    boots = "high",
    hem = 0.79,
    flare = 0,
    bulk = 0,
    collar = coat,
    belt,
    hat,
    hatHex = coat,
    long = false,
    roll,
    gun,
    band,
    sack,
    satchel,
    apron,
    fine = 1,
  } = look;
  const list: [Smooth, number, number, number][] = [];
  const n = (sides: number) => Math.max(5, Math.round(sides * fine));
  const add = (
    geometry: BufferGeometry,
    hex: number,
    kind = BODY,
    side = 0,
    dye = 0
  ) => list.push([[geometry, hex], kind, side, dye]);
  const tower = (levels: Level[], sides: number, square = 2.2) =>
    loft(
      levels.map(([z, w, h, far = 0]): Ring => ({ z, w, h, y: -far, square })),
      n(sides)
    ).rotateX(-Math.PI / 2);
  const rope = (knots: Knot[], sides = 8, up?: V3, steps = 3) =>
    bone(knots, n(sides), fine < 0.8 ? 2 : steps, up);
  const ball = (r: number, [x, y, z]: V3, [a, b, c]: V3 = [1, 1, 1], s = 12) =>
    new SphereGeometry(r, n(s), n(s * 0.75)).scale(a, b, c).translate(x, y, z);

  const thin = hem < 0.7 ? 0.74 : 1;
  for (const side of [-1, 1]) {
    const x = side * 0.095;
    const bare = boots === "bare";
    add(
      tower(
        [
          [0.075, bare ? 0.04 : 0.062, bare ? 0.046 : 0.078, 0.002],
          [0.12, bare ? 0.043 : 0.062, bare ? 0.049 : 0.074, -0.004],
          [0.3, bare ? 0.056 : 0.067, bare ? 0.064 : 0.077, -0.008],
          [0.42, bare ? 0.056 : 0.069, bare ? 0.062 : 0.077, 0.001],
          [0.5, 0.068, 0.076, 0.007],
          [0.57, 0.074 * thin, 0.082 * thin, 0.007],
          [0.66, 0.084 * thin, 0.093 * thin, 0.005],
          [0.78, 0.093 * thin, 0.104 * thin, 0],
          [0.9, 0.096 * thin, 0.112 * thin, -0.006],
          [0.98, 0.084 * thin, 0.1 * thin, -0.006],
        ],
        14
      ).translate(x, 0, 0),
      legs,
      LEG,
      side,
      bare ? 0 : 0.35
    );
    const hide = boots === "high" ? 0x1f1a16 : 0x33241a;
    if (boots === "high")
      add(
        tower(
          [
            [0.045, 0.044, 0.056, -0.016],
            [0.085, 0.052, 0.064, -0.012],
            [0.13, 0.056, 0.066, -0.01],
            [0.16, 0.065, 0.074, -0.012],
            [0.28, 0.074, 0.084, -0.012],
            [0.37, 0.08, 0.09, -0.006],
            [0.378, 0.066, 0.076, -0.006],
          ],
          14
        ).translate(x, 0, 0),
        hide,
        LEG,
        side
      );
    else
      add(
        tower(
          [
            [0.045, 0.04, 0.052, -0.016],
            [0.085, 0.046, 0.056, -0.012],
            [0.12, 0.048, 0.056, -0.01],
          ],
          12
        ).translate(x, 0, 0),
        hide,
        LEG,
        side
      );
    add(
      loft(
        [
          { z: -0.082, w: 0.026, h: 0.03, y: 0.034 },
          { z: -0.064, w: 0.043, h: 0.05, y: 0.05 },
          { z: -0.02, w: 0.046, h: 0.056, y: 0.057 },
          { z: 0.04, w: 0.047, h: 0.05, y: 0.053 },
          { z: 0.1, w: 0.054, h: 0.036, y: 0.04 },
          { z: 0.16, w: 0.05, h: 0.03, y: 0.033 },
          { z: 0.195, w: 0.032, h: 0.022, y: 0.028 },
          { z: 0.206, w: 0.014, h: 0.012, y: 0.026 },
        ],
        n(12)
      ).translate(x + side * 0.006, 0, 0),
      hide,
      LEG,
      side
    );
  }

  const b = bulk;
  const drop: Level[] = [];
  if (hem < 0.78)
    for (let i = 0; i < 6; i++) {
      const u = i / 6;
      const y = hem + (0.79 - hem) * u;
      const out = flare * (1 - u) ** 1.3;
      drop.push([
        y,
        0.19 + b + out + 0.012 * (1 - u),
        0.157 + b + out * 0.9 + 0.01 * (1 - u),
        -0.004,
      ]);
    }
  add(
    tower(
      [
        ...(drop.length
          ? ([[hem - 0.004, 0.16 + b, 0.13 + b, -0.004], ...drop] as Level[])
          : ([[0.784, 0.17 + b, 0.13 + b, -0.004]] as Level[])),
        [0.8, 0.192 + b, 0.157 + b, -0.004],
        [0.84, 0.19 + b, 0.155 + b, -0.004],
        [0.89, 0.186 + b, 0.15 + b, -0.004],
        [0.95, 0.176 + b, 0.138 + b, -0.002],
        [1.01, 0.164 + b, 0.123 + b],
        [1.045, 0.161 + b, 0.12 + b],
        [1.09, 0.165 + b, 0.122 + b, 0.001],
        [1.15, 0.172 + b, 0.125 + b, 0.004],
        [1.22, 0.181 + b, 0.128 + b, 0.005],
        [1.3, 0.191 + b, 0.126 + b, 0.002],
        [1.36, 0.199 + b * 0.8, 0.116 + b * 0.8, -0.002],
        [1.405, 0.193 + b * 0.5, 0.101 + b * 0.6, -0.007],
        [1.44, 0.154, 0.086, -0.01],
        [1.466, 0.104, 0.075, -0.01],
        [1.484, 0.074, 0.066, -0.01],
      ],
      26,
      2.35
    ),
    coat,
    BODY,
    0,
    1
  );
  add(
    tower(
      [
        [0.845, 0.08, 0.075, -0.01],
        [0.88, 0.15, 0.12, -0.012],
        [0.94, 0.166, 0.127, -0.012],
        [1.03, 0.152, 0.112],
      ],
      14
    ),
    legs
  );
  if (hem > 0.2 && hem < 0.78)
    add(
      tower(
        [
          [hem + 0.01, 0.14 + b, 0.11 + b],
          [hem + 0.02, 0.15 + b + flare * 0.8, 0.12 + b + flare * 0.7],
        ],
        12
      ),
      0x15120f
    );
  if (belt !== undefined) {
    add(
      tower(
        [
          [1.0, 0.166 + b, 0.126 + b],
          [1.006, 0.171 + b, 0.131 + b],
          [1.046, 0.169 + b, 0.129 + b],
          [1.052, 0.163 + b, 0.123 + b],
        ],
        22,
        2.35
      ),
      belt
    );
    add(bag(0.05, 0.045, 0.012, 0, 1.026, 0.132 + b, 8), 0x8d7a4c);
    if (gun === "ppsh")
      add(bag(0.15, 0.17, 0.06, 0.12, 0.98, 0.14 + b, 14), 0x5e5a3e);
    if (gun === "rifle")
      for (const s of [-1, 1])
        add(bag(0.1, 0.08, 0.05, s * 0.1, 1.0, 0.145 + b, 8), 0x3a2a1c);
  }
  if (fine > 0.8 && !apron)
    for (let i = 0; i < 4; i++)
      add(
        ball(
          0.009,
          [0.004, 1.12 + i * 0.075, 0.127 + b * 0.95 + (i > 2 ? -0.008 : 0)],
          [1, 1, 0.5],
          6
        ),
        0x3c3527
      );
  if (apron !== undefined)
    add(
      tower(
        [
          [Math.max(0.42, hem - 0.05), 0.15, 0.02, 0.17 + b + flare * 0.9],
          [0.8, 0.155, 0.02, 0.152 + b],
          [1.02, 0.12, 0.018, 0.118 + b],
          [1.28, 0.09, 0.016, 0.122 + b],
          [1.3, 0.08, 0.01, 0.12 + b],
        ],
        10,
        4
      ),
      apron
    );

  for (const side of [-1, 1]) {
    const x = side * 0.191;
    const c = b * 0.45;
    add(
      tower(
        [
          [0.876, 0.044 + c, 0.048 + c, 0.002],
          [0.886, 0.05 + c, 0.054 + c, 0.002],
          [0.95, 0.049 + c, 0.054 + c, 0.001],
          [1.03, 0.052 + c, 0.058 + c],
          [1.075, 0.054 + c, 0.059 + c],
          [1.105, 0.055 + c, 0.06 + c],
          [1.13, 0.056 + c, 0.061 + c],
          [1.155, 0.056 + c, 0.062 + c],
          [1.19, 0.057 + c, 0.063 + c],
          [1.27, 0.062 + c, 0.069 + c],
          [1.32, 0.064 + c, 0.072 + c],
          [1.365, 0.061 + c, 0.069 + c],
          [1.398, 0.05, 0.057],
          [1.418, 0.028, 0.034],
        ],
        14
      ).translate(x, 0, 0),
      coat,
      ARM,
      side,
      1
    );
    if (band !== undefined && side === 1)
      add(
        tower(
          [
            [1.21, 0.055 + c, 0.06 + c],
            [1.212, 0.063 + c, 0.069 + c],
            [1.292, 0.067 + c, 0.074 + c],
            [1.294, 0.058 + c, 0.063 + c],
          ],
          14
        ).translate(x, 0, 0),
        band,
        ARM,
        side
      );
    add(
      tower(
        [
          [0.845, 0.026, 0.036],
          [0.87, 0.028, 0.034],
          [0.9, 0.034, 0.038],
        ],
        10
      ).translate(x, 0, 0.002),
      skin,
      ARM,
      side
    );
    add(ball(0.05, [x, 0.808, 0.004], [0.52, 1.02, 0.86], 10), skin, ARM, side);
    if (fine < 0.8) continue;
    for (let i = 0; i < 4; i++) {
      const z = -0.029 + i * 0.0205;
      const l = i === 0 ? 0.85 : i === 3 ? 0.95 : 1;
      add(
        rope(
          [
            [x + side * 0.007, 0.79, z, 0.0125],
            [x + side * 0.008, 0.79 - 0.036 * l, z, 0.0125],
            [x - side * 0.012, 0.79 - 0.058 * l, z, 0.0115],
            [x - side * 0.033, 0.79 - 0.044 * l, z, 0.0105],
            [x - side * 0.034, 0.79 - 0.022 * l, z, 0.009],
          ],
          6,
          [0, 0, 1],
          2
        ),
        skin,
        ARM,
        side
      );
    }
    add(
      rope(
        [
          [x - side * 0.004, 0.836, 0.032, 0.015],
          [x - side * 0.014, 0.8, 0.052, 0.0135],
          [x - side * 0.032, 0.768, 0.046, 0.012],
          [x - side * 0.042, 0.754, 0.026, 0.01],
        ],
        6,
        [1, 0, 0],
        2
      ),
      skin,
      ARM,
      side
    );
  }

  add(
    tower(
      [
        [1.43, 0.058, 0.062, -0.014],
        [1.49, 0.053, 0.058, -0.008],
        [1.55, 0.051, 0.058, -0.004],
        [1.59, 0.05, 0.056, -0.004],
      ],
      12
    ),
    skin,
    HEAD
  );
  add(
    tower(
      [
        [1.45, 0.084, 0.078, -0.01],
        [1.478, 0.079, 0.077, -0.008],
        [1.505, 0.067, 0.069, -0.01],
        [1.509, 0.058, 0.061, -0.01],
      ],
      14
    ),
    collar
  );
  add(
    tower(
      [
        [1.527, 0.024, 0.02, 0.066],
        [1.545, 0.045, 0.05, 0.043],
        [1.575, 0.057, 0.071, 0.026],
        [1.61, 0.065, 0.085, 0.015],
        [1.655, 0.071, 0.093, 0.008],
        [1.705, 0.071, 0.094, 0.004],
        [1.745, 0.058, 0.078, 0.002],
        [1.765, 0.036, 0.05, 0],
      ],
      16
    ),
    skin,
    HEAD
  );
  add(
    rope(
      [
        [0, 1.672, 0.096, 0.008],
        [0, 1.645, 0.112, 0.012],
        [0, 1.632, 0.114, 0.0135],
        [0, 1.624, 0.102, 0.01],
      ],
      7,
      [1, 0, 0],
      2
    ),
    skin,
    HEAD
  );
  if (fine > 0.8) {
    for (const side of [-1, 1]) {
      add(
        ball(0.0105, [side * 0.03, 1.667, 0.0945], [1.25, 0.6, 0.5], 8),
        0x2a1d16,
        HEAD
      );
      add(bag(0.036, 0.008, 0.012, side * 0.031, 1.686, 0.0945, 6), hair, HEAD);
      add(
        ball(0.026, [side * 0.077, 1.645, -0.002], [0.4, 1.1, 0.7], 8),
        skin,
        HEAD
      );
    }
    add(bag(0.044, 0.006, 0.01, 0, 1.594, 0.0985, 6), 0x7d4a3c, HEAD);
  }
  add(
    tower(
      [
        [1.6, 0.05, 0.04, -0.05],
        [1.64, 0.073, 0.072, -0.028],
        [1.69, 0.078, 0.09, -0.012],
        [1.735, 0.073, 0.093, -0.002],
        [1.775, 0.046, 0.064, -0.002],
        [1.79, 0.015, 0.02, -0.004],
      ],
      14
    ),
    hair,
    HEAD
  );
  if (long)
    add(
      tower(
        [
          [1.47, 0.05, 0.022, -0.09],
          [1.52, 0.078, 0.036, -0.082],
          [1.6, 0.085, 0.058, -0.05],
          [1.68, 0.084, 0.08, -0.026],
          [1.75, 0.068, 0.082, -0.012],
          [1.79, 0.03, 0.04, -0.006],
        ],
        14
      ),
      hair,
      HEAD
    );

  if (hat === "ssh40" || hat === "m42") {
    if (hat === "m42")
      add(helmet(true, n(18)).translate(0, 1.704, 0.004), hatHex, HEAD);
    else
      add(
        new LatheGeometry(
          (
            [
              [0.12, -0.012],
              [0.139, -0.02],
              [0.141, -0.013],
              [0.131, 0.016],
              [0.127, 0.05],
              [0.116, 0.092],
              [0.09, 0.128],
              [0.047, 0.149],
              [0, 0.154],
            ] as const
          ).map(([r, y]) => new Vector2(r, y)),
          n(20)
        )
          .scale(0.92, 1, 1.03)
          .rotateX(-0.05)
          .translate(0, 1.703, 0),
        hatHex,
        HEAD
      );
    for (const side of [-1, 1])
      add(
        rope(
          [
            [side * 0.092, 1.69, 0.01, 0.006, 0.5],
            [side * 0.074, 1.6, 0.03, 0.006, 0.5],
            [side * 0.036, 1.528, 0.06, 0.006, 0.5],
            [0, 1.516, 0.066, 0.006, 0.5],
          ],
          5,
          [0, 1, 0]
        ),
        0x2e2118,
        HEAD
      );
  }
  if (hat === "pilotka" || hat === "field")
    add(
      loft(
        [
          { z: -0.12, w: 0.01, h: 0.03, y: 0.01 },
          { z: -0.1, w: 0.05, h: 0.045, y: 0.01 },
          { z: -0.03, w: 0.078, h: 0.055, y: 0.012 },
          { z: 0.04, w: 0.077, h: 0.052, y: 0.012 },
          { z: 0.095, w: 0.05, h: 0.044, y: 0.008 },
          { z: 0.118, w: 0.012, h: 0.03, y: 0.006 },
        ],
        n(14)
      )
        .rotateZ(hat === "pilotka" ? 0.2 : 0)
        .rotateX(-0.06)
        .translate(hat === "pilotka" ? -0.014 : 0, 1.762, 0.002),
      hatHex,
      HEAD
    );
  if (hat === "field" || hat === "flat")
    add(
      loft(
        [
          { z: 0.07, w: 0.062, h: 0.006, y: 0.004 },
          { z: 0.12, w: 0.056, h: 0.006, y: -0.006 },
          { z: 0.158, w: 0.03, h: 0.005, y: -0.016 },
        ],
        n(12)
      ).translate(0, 1.722, 0),
      hatHex,
      HEAD
    );
  if (hat === "flat")
    add(
      tower(
        [
          [1.71, 0.076, 0.096, 0],
          [1.725, 0.084, 0.104, 0.002],
          [1.755, 0.104, 0.122, 0.008],
          [1.785, 0.094, 0.112, 0.006],
          [1.8, 0.03, 0.04, 0],
        ],
        18
      ),
      hatHex,
      HEAD
    );
  if (hat === "felt")
    add(
      tower(
        [
          [1.708, 0.1, 0.12, 0],
          [1.712, 0.132, 0.156, 0.004],
          [1.72, 0.136, 0.16, 0.004],
          [1.726, 0.086, 0.106, 0],
          [1.75, 0.084, 0.104, 0],
          [1.83, 0.074, 0.092, 0],
          [1.846, 0.05, 0.07, 0],
          [1.838, 0.01, 0.02, 0],
        ],
        20
      ),
      hatHex,
      HEAD
    );
  if (hat === "scarf") {
    add(
      tower(
        [
          [1.5, 0.05, 0.03, -0.06],
          [1.54, 0.076, 0.062, -0.02],
          [1.6, 0.084, 0.082, -0.022],
          [1.66, 0.088, 0.096, -0.016],
          [1.72, 0.087, 0.104, -0.006],
          [1.77, 0.066, 0.084, -0.002],
          [1.805, 0.02, 0.03, -0.004],
        ],
        18
      ),
      hatHex,
      HEAD,
      0,
      0
    );
    add(ball(0.026, [0, 1.518, 0.07], [1.1, 0.8, 0.7], 8), hatHex, HEAD);
  }

  if (roll !== undefined)
    add(
      new TorusGeometry(0.235, 0.052, n(9), n(26))
        .scale(0.8, 1.18, 0.74)
        .rotateZ(0.62)
        .rotateX(-0.03)
        .translate(0.008, 1.2, 0.012),
      roll,
      GEAR
    );
  if (sack !== undefined) {
    add(ball(0.17, [0, 1.2, -0.2], [0.92, 1.12, 0.62], 14), sack, GEAR);
    add(ball(0.06, [0, 1.38, -0.18], [1, 0.8, 0.8], 8), sack, GEAR);
    for (const side of [-1, 1])
      add(
        rope(
          [
            [side * 0.09, 1.38, -0.16, 0.016, 0.35],
            [side * 0.11, 1.468, -0.04, 0.016, 0.35],
            [side * 0.125, 1.41, 0.1, 0.016, 0.35],
            [side * 0.15, 1.22, 0.11, 0.016, 0.35],
            [side * 0.18, 1.1, 0.0, 0.016, 0.35],
          ],
          6,
          [1, 0, 0]
        ),
        0x4a4430,
        GEAR
      );
  }
  if (satchel !== undefined) {
    add(bag(0.09, 0.2, 0.26, -0.235 - b, 0.9, -0.02, 12), satchel, GEAR);
    add(
      rope(
        [
          [-0.2 - b, 1.0, 0.04, 0.014, 0.35],
          [-0.08, 1.2, 0.14 + b, 0.014, 0.35],
          [0.08, 1.42, 0.09, 0.014, 0.35],
          [0.1, 1.462, -0.02, 0.014, 0.35],
          [0.02, 1.32, -0.13 - b, 0.014, 0.35],
          [-0.17 - b, 1.02, -0.1, 0.014, 0.35],
        ],
        6,
        [0, 0, 1]
      ),
      satchel,
      GEAR
    );
  }
  if (gun === "ppsh")
    for (const [geometry, hex] of hold(ppsh(), PPSH.butt, PPSH.muzzle, 0.36))
      add(geometry, hex, GEAR);
  if (gun === "rifle")
    for (const [geometry, hex] of hold(rifle(), PORT.butt, PORT.muzzle, 0.42))
      add(geometry, hex, GEAR);
  if (gun === "slung")
    for (const [geometry, hex] of hold(
      rifle(),
      [-0.12, 0.86, -0.17],
      [-0.16, 2, -0.12],
      0.42
    ))
      add(geometry, hex, GEAR);
  return seal(list);
}

export const PPSH = {
  butt: [-0.2, 1.02, 0.12] as V3,
  muzzle: [0.17, 1.2, 0.5] as V3,
};
export const PORT = {
  butt: [-0.2, 0.92, 0.16] as V3,
  muzzle: [0.24, 1.62, 0.34] as V3,
};
export const HANDS = {
  ppsh: [
    [-0.075, 1.075, 0.235],
    [0.045, 1.13, 0.37],
  ] as [V3, V3],
  rifle: [
    [-0.07, 1.1, 0.2],
    [0.065, 1.33, 0.265],
  ] as [V3, V3],
};

function seal(list: [Smooth, number, number, number][]) {
  return fuse(
    list.map(([[geometry, hex], kind, side, dye]): Smooth => {
      const count = geometry.getAttribute("position").count;
      const tags = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) tags.set([kind, side, dye], i * 3);
      geometry.setAttribute("aLimb", new BufferAttribute(tags, 3));
      return [geometry, hex];
    })
  );
}

const RIG = /* glsl */ `
attribute vec3 aLimb;
attribute vec4 aLegs;
attribute vec4 aFeet;
attribute vec4 aTrunk;
attribute vec4 aRight;
attribute vec4 aLeft;
attribute vec4 aDye;
varying vec3 vBody;
void flex(inout vec3 p, inout vec3 n, vec3 o, float a) {
  float c = cos(a);
  float s = sin(a);
  p -= o;
  p.yz = vec2(p.y * c + p.z * s, p.z * c - p.y * s);
  p += o;
  n.yz = vec2(n.y * c + n.z * s, n.z * c - n.y * s);
}
void spin(inout vec3 p, inout vec3 n, vec3 o, float a) {
  float c = cos(a);
  float s = sin(a);
  p -= o;
  p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s);
  p += o;
  n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s);
}
void reach(inout vec3 p, inout vec3 n, float side, vec4 hand) {
  vec3 root = vec3(side * 0.186, 1.385, -0.004);
  vec3 to = hand.xyz - root;
  float l = clamp(length(to), 0.16, 0.596);
  vec3 d = normalize(to);
  float a = (0.0676 - 0.1156 + l * l) / (2.0 * l);
  float h = sqrt(max(0.0676 - a * a, 0.0));
  vec3 pole = vec3(side * (0.42 + hand.w), -0.75, -0.5);
  pole = normalize(pole - d * dot(pole, d));
  vec3 elbow = root + d * a + pole * h;
  vec3 tip = root + d * l;
  vec3 ax = normalize(cross(d, pole));
  vec3 uy = normalize(root - elbow);
  vec3 uz = cross(ax, uy);
  vec3 fy = normalize(elbow - tip);
  vec3 fz = cross(ax, fy);
  float low = smoothstep(1.2, 1.06, p.y);
  vec3 q = p - vec3(side * 0.191, 1.39, 0.0);
  vec3 r = p - vec3(side * 0.191, 1.13, 0.0);
  vec3 up = root + ax * q.x + uy * q.y + uz * q.z;
  vec3 fore = elbow + ax * r.x + fy * r.y + fz * r.z;
  p = mix(up, fore, low);
  n = normalize(mix(ax * n.x + uy * n.y + uz * n.z, ax * n.x + fy * n.y + fz * n.z, low));
}
void rig(inout vec3 p, inout vec3 n) {
  float kind = aLimb.x;
  float side = aLimb.y;
  float high = p.y;
  float trunk = 0.0;
  if (kind < 0.5) {
    if (high < 0.95) {
      float half_ = smoothstep(-0.08, 0.08, p.x);
      vec2 hips = vec2(aLegs.x, aLegs.z);
      float front = smoothstep(-0.06, 0.09, p.z);
      vec2 pull = mix(min(hips, 0.0), max(hips, 0.0), front);
      float most = mix(min(pull.x, pull.y), max(pull.x, pull.y), front);
      float own = mix(mix(pull.x, pull.y, half_), most, 0.35);
      flex(p, n, vec3(p.x, 0.93, 0.0), 0.99 * own * smoothstep(0.95, 0.8, high));
    }
    trunk = smoothstep(0.9, 1.16, high);
  } else if (kind < 1.5) {
    vec2 bend = side < 0.0 ? aLegs.xy : aLegs.zw;
    float foot = side < 0.0 ? aFeet.x : aFeet.y;
    flex(p, n, vec3(p.x, 0.09, -0.008), foot * smoothstep(0.15, 0.075, high));
    flex(p, n, vec3(p.x, 0.5, 0.0), -bend.y * smoothstep(0.59, 0.41, high));
    flex(p, n, vec3(p.x, 0.93, 0.0), bend.x);
  } else if (kind < 2.5) {
    reach(p, n, side, side < 0.0 ? aRight : aLeft);
    trunk = 1.0;
  } else if (kind < 3.5) {
    float up = smoothstep(1.46, 1.56, high);
    spin(p, n, vec3(0.0, 0.0, -0.005), aFeet.w * up);
    flex(p, n, vec3(0.0, 1.51, -0.01), aTrunk.w * up);
    trunk = 1.0;
  } else {
    trunk = 1.0;
  }
  if (kind < 0.5 || kind > 1.5) {
    spin(p, n, vec3(0.0), aTrunk.y * mix(-0.35, 1.0, trunk));
    flex(p, n, vec3(0.0, 0.97, 0.0), -aTrunk.x * trunk);
  }
  p.y += aTrunk.z;
}
`;

const INJECT: Inject = {
  key: "folk",
  vertexHead: RIG,
  normal: "vec3 posed = position; rig(posed, objectNormal);",
  vertex:
    "vBody = position; vec3 upward = vec3(0.0, 1.0, 0.0); rig(transformed, upward); vColor.rgb *= mix(vec3(1.0), aDye.rgb, aLimb.z);",
  fragmentHead: `varying vec3 vBody;\n${LAMP_HEAD}`,
  color: /* glsl */ `
{
  vec4 fold = textureLod(tNoise, vec3(vBody.x * 1.5, vBody.y * 0.55, vBody.z * 1.5), 0.0);
  vec4 weave = textureLod(tNoise, vBody * 4.1, 0.0);
  float near = smoothstep(0.02, 0.004, length(fwidth(vBody)));
  diffuseColor.rgb *= mix(0.95, 0.68 + 0.38 * fold.r + 0.2 * weave.b, near);
  float dust = smoothstep(0.75, 0.1, vBody.y) * (0.35 + 0.5 * fold.b);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.18, 0.15), dust * 0.4);
}`,
  light: LAMP_GLSL,
};

const position = new Vector3();
const scale = new Vector3();
const matrix = new Matrix4();
const rotation = new Quaternion();

export interface Pose {
  legs: Limbs;
  right: V3;
  left: V3;
  open?: [right: number, left: number];
}

const arm = (limbs: Limbs, side: -1 | 1): V3 => {
  const i = side < 0 ? 0 : 1;
  const s = limbs.shoulder[i]!;
  const e = s + limbs.elbow[i]!;
  const bent = Math.min(1, Math.max(0, (limbs.elbow[i]! - 0.4) / 0.9));
  return [
    side * (0.235 - 0.11 * bent),
    1.385 - 0.26 * Math.cos(s) - 0.33 * Math.cos(e),
    0.26 * Math.sin(s) + 0.33 * Math.sin(e),
  ];
};

export function free(legs: Limbs): Pose {
  return { legs, right: arm(legs, -1), left: arm(legs, 1) };
}

export function armed(legs: Limbs, gun: "ppsh" | "rifle"): Pose {
  const [right, left] = HANDS[gun];
  return { legs, right, left };
}

export function run(stride: number, phase: number, gun?: "ppsh" | "rifle") {
  const legs = sprinting(stride, phase);
  if (!gun) return free(legs);
  legs.twist *= 0.5;
  return armed(legs, gun);
}

export function walk(stride: number, phase: number, gun?: "ppsh" | "rifle") {
  const legs = strolling(stride, phase);
  if (!gun) return free(legs);
  legs.twist *= 0.6;
  return armed(legs, gun);
}

export function rest(t: number, seed: number) {
  return free(standing(t, seed));
}

export function seated(t: number, seed: number): Pose {
  const legs = standing(t, seed);
  legs.hip = [1.5, 1.46];
  legs.knee = [1.5, 1.38];
  legs.ankle = [0, 0];
  legs.lift = -0.42;
  legs.lean = 0.16 + 0.01 * Math.sin(t * 1.4 + seed);
  legs.nod = 0.16;
  return { legs, right: [-0.1, 0.98, 0.36], left: [0.1, 0.98, 0.37] };
}

export function kneeling(t: number, seed: number): Pose {
  const legs = standing(t, seed);
  legs.hip = [0.02, 1.42];
  legs.knee = [1.5, 1.42];
  legs.ankle = [-0.9, 0];
  legs.lift = -0.43;
  legs.lean = 0.1;
  return { legs, right: [-0.16, 1.05, 0.28], left: [0.14, 0.98, 0.36] };
}

export class Folk {
  readonly mesh: InstancedMesh;
  private readonly rows: InstancedBufferAttribute[];
  private used = 0;

  constructor(
    stage: CineStage,
    geometry: BufferGeometry,
    readonly count: number
  ) {
    this.rows = ["aLegs", "aFeet", "aTrunk", "aRight", "aLeft", "aDye"].map(
      (name) => {
        const row = new InstancedBufferAttribute(
          new Float32Array(count * 4),
          4
        );
        row.setUsage(35048);
        geometry.setAttribute(name, row);
        return row;
      }
    );
    this.mesh = new InstancedMesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
        ...INJECT,
        uniforms: { ...LAMPS },
      }),
      count
    );
    this.mesh.customDepthMaterial = litDepth(stage.env, {
      key: "folk",
      vertexHead: RIG,
      vertex:
        "vBody = position; vec3 upward = vec3(0.0, 1.0, 0.0); rig(transformed, upward);",
    });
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
    { legs, right, left, open }: Pose,
    size = 1,
    dye: V3 = [1, 1, 1]
  ) {
    if (this.used >= this.count) return;
    const i = this.used++;
    const [a, b, c, d, e, f] = this.rows as [
      InstancedBufferAttribute,
      InstancedBufferAttribute,
      InstancedBufferAttribute,
      InstancedBufferAttribute,
      InstancedBufferAttribute,
      InstancedBufferAttribute,
    ];
    const { hip, knee, ankle } = legs;
    a.setXYZW(i, hip[0], knee[0], hip[1], knee[1]);
    b.setXYZW(i, ankle[0], ankle[1], 0, legs.look);
    c.setXYZW(i, legs.lean, legs.twist, legs.lift, legs.nod);
    d.setXYZW(i, ...right, open?.[0] ?? 0);
    e.setXYZW(i, ...left, open?.[1] ?? 0);
    f.setXYZW(i, ...dye, 0);
    rotation.copy(aim(yaw, 0, 0));
    this.mesh.setMatrixAt(
      i,
      matrix.compose(
        position.set(
          x + Math.cos(yaw) * legs.sway * 0.001,
          y,
          z - Math.sin(yaw) * legs.sway * 0.001
        ),
        rotation,
        scale.setScalar(0.001 * size)
      )
    );
  }

  end() {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const row of this.rows) row.needsUpdate = true;
  }
}
