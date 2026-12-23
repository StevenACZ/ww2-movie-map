import {
  BufferAttribute,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  LatheGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import { box, rod, tube } from "../../arsenal/parts";
import { bag } from "./men";
import { bone } from "./monuments";
import { loft, type Ring } from "./planes";
import { noise, ramp } from "./shots";
import { fuse, type Smooth } from "./superfort";

const TRUNK = 0;
const LEG = 1;
const ARM = 2;
const HEAD = 3;
const CHEST = 4;
const HIP = 5;

type Level = [height: number, wide: number, deep: number, ahead?: number];
type Knot = [x: number, y: number, z: number, r: number, flat?: number];
type Tagged = [Smooth, kind: number, side: number];

export interface Outfit {
  cloth: number;
  trouser: number;
  shin: number;
  shoe: number;
  skin: number;
  hair: number;
  web?: number;
  belt?: number;
  head: "m1" | "type90" | "cap" | "bare" | "brim" | "cover";
  hat?: number;
  gear?: "marine" | "japan";
  open?: boolean;
  fine?: number;
  bareArms?: boolean;
  stout?: number;
}

export const MARINE: Outfit = {
  cloth: 0x6a7058,
  trouser: 0x626851,
  shin: 0x8d835f,
  shoe: 0x4a3626,
  skin: 0xb08568,
  hair: 0x3a2a1c,
  web: 0x857b56,
  belt: 0x7d734f,
  head: "m1",
  gear: "marine",
};

export const DEFENDER: Outfit = {
  cloth: 0x7b7146,
  trouser: 0x746a42,
  shin: 0x6b6340,
  shoe: 0x4b3625,
  skin: 0xb18a68,
  hair: 0x17120f,
  web: 0x51402c,
  belt: 0x4a3826,
  head: "type90",
  gear: "japan",
};

const M1: [r: number, y: number][] = [
  [0.118, 0.0],
  [0.139, -0.008],
  [0.143, 0.0],
  [0.133, 0.024],
  [0.128, 0.062],
  [0.115, 0.104],
  [0.088, 0.138],
  [0.046, 0.158],
  [0, 0.163],
];
const T90: [r: number, y: number][] = [
  [0.118, -0.022],
  [0.142, -0.036],
  [0.145, -0.028],
  [0.126, 0.006],
  [0.12, 0.052],
  [0.108, 0.096],
  [0.082, 0.13],
  [0.044, 0.148],
  [0, 0.153],
];

function mottled(geometry: BufferGeometry, tones: number[], scale: number) {
  const at = geometry.getAttribute("position");
  const palette = tones.map((hex) => new Color(hex));
  const colours = new Float32Array(at.count * 3);
  const blob = (x: number, y: number, z: number) =>
    Math.sin(x * scale + 2 * Math.sin(z * scale * 0.7)) +
    Math.sin(z * scale * 1.13 + 1.7 * Math.sin(y * scale * 0.9)) +
    Math.sin(y * scale * 1.31 + 1.3 * Math.sin(x * scale));
  for (let i = 0; i < at.count; i++) {
    const v = blob(at.getX(i), at.getY(i), at.getZ(i)) / 6 + 0.5;
    palette[
      Math.max(0, Math.min(tones.length - 1, Math.floor(v * tones.length)))
    ]!.toArray(colours, i * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colours, 3));
  return geometry;
}

export function soldierly(look: Outfit): BufferGeometry {
  const fine = look.fine ?? 1;
  const list: Tagged[] = [];
  const n = (sides: number) => Math.max(5, Math.round(sides * fine));
  const add = (geometry: BufferGeometry, hex: number, kind = TRUNK, side = 0) =>
    list.push([[geometry, hex], kind, side]);
  const tower = (levels: Level[], sides: number, square = 2.2) =>
    loft(
      levels.map(([z, w, h, ahead = 0]): Ring => ({
        z,
        w,
        h,
        y: -ahead,
        square,
      })),
      n(sides)
    ).rotateX(-Math.PI / 2);
  const rope = (
    knots: Knot[],
    sides = 8,
    up?: [number, number, number],
    steps = 3
  ) => bone(knots, n(sides), fine < 0.8 ? 2 : steps, up);
  const ball = (
    r: number,
    [x, y, z]: [number, number, number],
    [sx, sy, sz]: [number, number, number] = [1, 1, 1],
    sides = 12
  ) =>
    new SphereGeometry(r, n(sides), n(sides * 0.75))
      .scale(sx, sy, sz)
      .translate(x, y, z);
  const w = look.stout ?? 1;

  for (const side of [-1, 1]) {
    const x = side * 0.095;
    const marine = look.gear === "marine";
    const japan = look.gear === "japan";
    const loose = look.gear ? 1 : 1.02;
    add(
      tower(
        [
          [look.gear ? 0.3 : 0.07, 0.07 * loose, 0.08 * loose, -0.007],
          [look.gear ? 0.33 : 0.1, 0.073 * loose, 0.083 * loose, -0.006],
          [0.39, 0.077 * loose, 0.085 * loose, -0.003],
          [0.44, 0.073, 0.081, 0.002],
          [0.47, 0.071, 0.079, 0.006],
          [0.5, 0.072, 0.08, 0.008],
          [0.53, 0.073, 0.081, 0.009],
          [0.57, 0.076, 0.084, 0.007],
          [0.66, 0.086, 0.096, 0.005],
          [0.78, 0.095, 0.107, 0],
          [0.9, 0.099, 0.115, -0.006],
          [0.99, 0.086, 0.102, -0.006],
        ],
        14
      ).translate(x, 0, 0),
      look.trouser,
      LEG,
      side
    );
    if (look.gear) {
      const rows: Level[] = [[0.052, 0.05, 0.064, -0.012]];
      const wraps = japan ? 9 : 1;
      for (let i = 0; i <= wraps; i++) {
        const v = i / wraps;
        const y = 0.075 + v * 0.27;
        const r = 0.048 + 0.025 * Math.sin(Math.min(1, v * 1.15) * 1.6);
        rows.push([y, r, r * 1.14, -0.011]);
        if (japan && i < wraps)
          rows.push([y + 0.024, r + 0.0045, r * 1.14 + 0.0045, -0.011]);
      }
      rows.push([0.352, 0.06, 0.07, -0.008]);
      add(tower(rows, 14).translate(x, 0, 0), look.shin, LEG, side);
      if (marine && fine > 0.8)
        for (let i = 0; i < 6; i++)
          add(
            ball(
              0.007,
              [x + side * (0.055 + i * 0.0032), 0.1 + i * 0.043, 0.012],
              [0.6, 1, 1.6],
              6
            ),
            0x4a4230,
            LEG,
            side
          );
    }
    add(
      loft(
        [
          { z: -0.079, w: 0.026, h: 0.026, y: 0.05 },
          { z: -0.064, w: 0.041, h: 0.044, y: 0.056 },
          { z: -0.02, w: 0.045, h: 0.052, y: 0.062 },
          { z: 0.04, w: 0.046, h: 0.045, y: 0.058 },
          { z: 0.1, w: 0.052, h: 0.031, y: 0.045 },
          { z: 0.155, w: 0.048, h: 0.025, y: 0.038 },
          { z: 0.19, w: 0.032, h: 0.018, y: 0.034 },
          { z: 0.202, w: 0.014, h: 0.009, y: 0.031 },
        ],
        n(12)
      ).translate(x + side * 0.006, 0, 0),
      look.shoe,
      LEG,
      side
    );
    add(
      loft(
        [
          { z: -0.084, w: 0.026, h: 0.013, y: 0.013, square: 5 },
          { z: -0.066, w: 0.044, h: 0.013, y: 0.013, square: 5 },
          { z: 0.02, w: 0.042, h: 0.013, y: 0.013, square: 5 },
          { z: 0.1, w: 0.055, h: 0.013, y: 0.013, square: 5 },
          { z: 0.16, w: 0.05, h: 0.012, y: 0.013, square: 5 },
          { z: 0.206, w: 0.022, h: 0.01, y: 0.014, square: 5 },
        ],
        n(12)
      ).translate(x + side * 0.006, 0, 0),
      0x1d1713,
      LEG,
      side
    );
  }

  add(
    tower(
      [
        [0.845, 0.08, 0.075, -0.01],
        [0.875, 0.15, 0.118, -0.012],
        [0.94, 0.166, 0.127, -0.012],
        [1.03, 0.152, 0.112],
      ],
      16
    ),
    look.trouser
  );
  add(
    tower(
      [
        [0.79, 0.19 * w, 0.154 * w, -0.004],
        [0.798, 0.196 * w, 0.161 * w, -0.004],
        [0.84, 0.194 * w, 0.159 * w, -0.004],
        [0.89, 0.188 * w, 0.153 * w, -0.004],
        [0.95, 0.178 * w, 0.142 * w, -0.002],
        [1.01, 0.167 * w, 0.129 * w],
        [1.045, 0.165 * w, 0.127 * w],
        [1.072, 0.168 * w, 0.128 * w, 0.001],
        [1.13, 0.176 * w, 0.132 * w, 0.003],
        [1.22, 0.187 * w, 0.134 * w, 0.005],
        [1.3, 0.195, 0.13, 0.002],
        [1.36, 0.2, 0.119, -0.002],
        [1.405, 0.194, 0.103, -0.007],
        [1.44, 0.155, 0.086, -0.01],
        [1.466, 0.106, 0.076, -0.01],
        [1.484, 0.076, 0.067, -0.01],
      ],
      26,
      2.35
    ),
    look.cloth
  );
  if (fine > 0.8) {
    add(
      rope(
        [
          [0.004, 1.44, 0.082, 0.014, 0.3],
          [0.004, 1.3, 0.134, 0.014, 0.3],
          [0.004, 1.18, 0.141, 0.014, 0.3],
          [0.004, 1.05, 0.131, 0.014, 0.3],
          [0.004, 0.9, 0.151, 0.014, 0.3],
          [0.004, 0.81, 0.159, 0.012, 0.3],
        ],
        6,
        [0, 0, 1]
      ),
      new Color(look.cloth).multiplyScalar(0.82).getHex()
    );
    for (const side of [-1, 1])
      add(
        bag(0.1, 0.11, 0.02, side * 0.088, 1.27, 0.128, 8),
        new Color(look.cloth).multiplyScalar(0.9).getHex(),
        CHEST
      );
  }

  for (const side of [-1, 1]) {
    const x = side * 0.191;
    const sleeve = look.bareArms ? 1.13 : 0.876;
    add(
      tower(
        (
          [
            [0.876, 0.044, 0.048, 0.002],
            [0.89, 0.05, 0.054, 0.002],
            [0.95, 0.049, 0.054, 0.001],
            [1.03, 0.053, 0.059],
            [1.075, 0.055, 0.06],
            [1.105, 0.056, 0.061],
            [1.13, 0.057, 0.062],
            [1.155, 0.058, 0.063],
            [1.19, 0.059, 0.065],
            [1.27, 0.064, 0.071],
            [1.32, 0.066, 0.074],
            [1.365, 0.063, 0.071],
            [1.398, 0.052, 0.059],
            [1.418, 0.03, 0.036],
          ] as Level[]
        ).filter(([y]) => y >= sleeve),
        14
      ).translate(x, 0, 0),
      look.cloth,
      ARM,
      side
    );
    if (look.bareArms)
      add(
        tower(
          [
            [0.86, 0.027, 0.034],
            [0.92, 0.034, 0.037],
            [1.0, 0.042, 0.045],
            [1.08, 0.044, 0.048],
            [1.14, 0.044, 0.049],
            [1.2, 0.045, 0.05],
          ],
          12
        ).translate(x, 0, 0.002),
        look.skin,
        ARM,
        side
      );
    add(
      tower(
        [
          [0.845, 0.026, 0.036],
          [0.87, 0.028, 0.034],
          [0.9, 0.033, 0.037],
        ],
        10
      ).translate(x, 0, 0.002),
      look.skin,
      ARM,
      side
    );
    add(
      ball(0.05, [x, 0.808, 0.004], [0.52, 1.02, 0.86], 10),
      look.skin,
      ARM,
      side
    );
    for (let i = 0; i < 4; i++) {
      const z = -0.029 + i * 0.0205;
      const long = i === 0 ? 0.85 : i === 3 ? 0.95 : 1;
      add(
        rope(
          [
            [x + side * 0.007, 0.79, z, 0.0125],
            [x + side * 0.006, 0.79 - 0.036 * long, z, 0.0125],
            [x - side * 0.016, 0.79 - 0.054 * long, z, 0.0115],
            [x - side * 0.038, 0.79 - 0.038 * long, z, 0.0105],
            [x - side * 0.04, 0.79 - 0.016 * long, z, 0.009],
          ],
          6,
          [0, 0, 1],
          2
        ),
        look.skin,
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
          [x - side * 0.044, 0.756, 0.026, 0.01],
        ],
        6,
        [1, 0, 0],
        2
      ),
      look.skin,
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
    look.skin,
    HEAD
  );
  add(
    tower(
      [
        [1.445, 0.086, 0.079, -0.01],
        [1.474, 0.08, 0.078, -0.008],
        [1.506, 0.066, 0.07, -0.01],
        [1.512, 0.058, 0.061, -0.01],
      ],
      14
    ),
    look.cloth,
    CHEST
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
    look.skin,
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
    look.skin,
    HEAD
  );
  for (const side of [-1, 1])
    add(
      ball(0.026, [side * 0.077, 1.645, -0.002], [0.4, 1.1, 0.7], 8),
      look.skin,
      HEAD
    );
  if (fine > 0.8) {
    for (const side of [-1, 1]) {
      add(
        ball(0.0105, [side * 0.03, 1.667, 0.0945], [1.25, 0.6, 0.5], 8),
        0x2a1d16,
        HEAD
      );
      add(
        bag(0.036, 0.007, 0.011, side * 0.031, 1.684, 0.0945, 6),
        look.hair,
        HEAD
      );
    }
    add(bag(0.042, 0.005, 0.009, 0, 1.594, 0.0985, 6), 0x7d4a3c, HEAD);
  }
  if (look.head !== "m1" && look.head !== "type90")
    add(
      tower(
        [
          [1.6, 0.05, 0.04, -0.05],
          [1.64, 0.074, 0.073, -0.028],
          [1.69, 0.08, 0.093, -0.012],
          [1.735, 0.074, 0.095, -0.003],
          [1.775, 0.05, 0.068, -0.002],
          [1.79, 0.02, 0.03, -0.002],
        ],
        14
      ),
      look.hair,
      HEAD
    );
  else
    add(
      tower(
        [
          [1.59, 0.05, 0.04, -0.05],
          [1.63, 0.073, 0.074, -0.026],
          [1.7, 0.079, 0.09, -0.012],
        ],
        12
      ),
      look.hair,
      HEAD
    );

  if (look.head === "m1" || look.head === "type90" || look.head === "cover") {
    const curve = look.head === "type90" ? T90 : M1;
    const shell = new LatheGeometry(
      curve.map(([r, y]) => new Vector2(r, y)),
      n(22)
    )
      .scale(0.93, 1, 1.09)
      .rotateX(0.05)
      .translate(0, 1.7, 0);
    if (look.head === "m1") mottled(shell, [0x4d5a37, 0x6d6a45, 0x574a33], 46);
    add(
      shell,
      look.head === "type90" ? 0x5d5636 : (look.hat ?? 0x4a4f38),
      HEAD
    );
    if (look.head === "type90") {
      add(ball(0.011, [0, 1.735, 0.136], [1, 1, 0.4], 8), 0xa58c4a, HEAD);
      add(
        rope(
          [
            [-0.112, 1.68, 0, 0.0055],
            [-0.076, 1.59, 0.045, 0.0055],
            [0, 1.533, 0.082, 0.0055],
            [0.076, 1.59, 0.045, 0.0055],
            [0.112, 1.68, 0, 0.0055],
          ],
          5,
          [0, 1, 0]
        ),
        0x776b48,
        HEAD
      );
    } else if (fine > 0.8)
      add(
        rope(
          [
            [-0.112, 1.69, 0.01, 0.005, 0.5],
            [-0.07, 1.59, 0.036, 0.005, 0.5],
            [0, 1.528, 0.074, 0.005, 0.5],
            [0.07, 1.59, 0.036, 0.005, 0.5],
            [0.112, 1.69, 0.01, 0.005, 0.5],
          ],
          5,
          [0, 1, 0]
        ),
        0x6e6544,
        HEAD
      );
  }
  if (look.head === "cap" || look.head === "brim") {
    const hat = look.hat ?? look.cloth;
    add(
      tower(
        [
          [1.71, 0.079, 0.1, -0.002],
          [1.725, 0.084, 0.104, -0.002],
          [1.775, 0.08, 0.098, -0.002],
          [1.8, 0.062, 0.078, -0.002],
          [1.806, 0.02, 0.026, -0.002],
        ],
        18
      ),
      hat,
      HEAD
    );
    if (look.head === "cap")
      add(bag(0.13, 0.012, 0.085, 0, 1.712, 0.12, 12).rotateX(0), hat, HEAD);
    else
      add(
        new CylinderGeometry(0.15, 0.158, 0.01, n(22))
          .scale(0.94, 1, 1.06)
          .translate(0, 1.72, 0),
        hat,
        HEAD
      );
    if (look.gear === "japan") {
      add(ball(0.009, [0, 1.755, 0.1], [1, 1, 0.5], 8), 0xb59a4c, HEAD);
      for (const [x, z] of [
        [-0.062, -0.07],
        [-0.022, -0.096],
        [0.022, -0.096],
        [0.062, -0.07],
      ] as const)
        add(bag(0.042, 0.16, 0.006, x, 1.64, z, 6), hat, HEAD);
    }
  }

  if (look.belt)
    add(
      tower(
        [
          [1.0, 0.168, 0.131],
          [1.006, 0.176, 0.139],
          [1.05, 0.174, 0.137],
          [1.056, 0.166, 0.129],
        ],
        22,
        2.35
      ),
      look.belt,
      HIP
    );
  if (look.gear === "marine") {
    const web = look.web!;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const a = 0.32 + i * 0.36;
        add(
          bag(0.05, 0.075, 0.036, 0, 0, 0, 7)
            .rotateY(side * a)
            .translate(side * Math.sin(a) * 0.176, 1.022, Math.cos(a) * 0.145),
          web,
          HIP
        );
      }
      add(
        rope(
          [
            [side * 0.09, 1.05, 0.137, 0.017, 0.3],
            [side * 0.108, 1.2, 0.15, 0.017, 0.3],
            [side * 0.118, 1.34, 0.127, 0.017, 0.3],
            [side * 0.12, 1.43, 0.06, 0.017, 0.3],
            [side * 0.112, 1.442, -0.03, 0.017, 0.3],
            [side * 0.1, 1.38, -0.12, 0.017, 0.3],
          ],
          6,
          [0, 0.5, 1]
        ),
        web,
        CHEST
      );
    }
    add(bag(0.27, 0.33, 0.13, 0, 1.27, -0.19, 14), 0x7d7552, CHEST);
    add(bag(0.28, 0.12, 0.14, 0, 1.415, -0.19, 14), 0x746c4a, CHEST);
    for (const x of [-0.075, 0.075])
      add(bag(0.022, 0.35, 0.142, x, 1.27, -0.19, 6), 0x5f583a, CHEST);
    add(
      rope(
        [
          [-0.15, 1.3, -0.19, 0.045],
          [-0.17, 1.46, -0.19, 0.046],
          [0, 1.515, -0.19, 0.046],
          [0.17, 1.46, -0.19, 0.046],
          [0.15, 1.3, -0.19, 0.045],
        ],
        8,
        [0, 0, 1]
      ),
      0x5b6048,
      CHEST
    );
    if (fine > 0.8) {
      add(
        new CylinderGeometry(0.011, 0.011, 0.44, 6).translate(0, 1.24, -0.272),
        0x6b4f31,
        CHEST
      );
      add(bag(0.15, 0.19, 0.02, 0, 1.33, -0.27, 8), 0x5b6048, CHEST);
    }
    for (const side of [-1, 1])
      add(
        bag(0.12, 0.17, 0.085, side * 0.135, 0.92, -0.13, 9),
        side > 0 ? 0x7a724e : 0x6d6746,
        HIP
      );
    add(bag(0.05, 0.27, 0.03, -0.2, 0.88, 0.0, 6), 0x5e4a30, HIP);
  }
  if (look.gear === "japan") {
    const web = look.web!;
    for (const side of [-1, 1])
      add(bag(0.1, 0.07, 0.05, side * 0.08, 1.025, 0.146, 8), web, HIP);
    add(
      rope(
        [
          [-0.13, 1.42, 0.02, 0.014, 0.35],
          [-0.02, 1.3, 0.14, 0.014, 0.35],
          [0.1, 1.12, 0.14, 0.014, 0.35],
          [0.17, 1.0, 0.03, 0.014, 0.35],
        ],
        6,
        [0, 0.4, 1]
      ),
      0x6f6440,
      CHEST
    );
    add(bag(0.2, 0.19, 0.07, 0.17, 0.9, -0.06, 9), 0x7a7048, HIP);
    add(ball(0.075, [-0.18, 0.92, -0.05], [0.6, 1.2, 1], 10), 0x59563a, HIP);
  }
  return seal(list);
}

function seal(list: Tagged[]) {
  return fuse(
    list.map(([[geometry, hex], kind, side]): Smooth => {
      const at = geometry.getAttribute("position");
      const tags = new Float32Array(at.count * 3);
      const arm = side < 0 ? 3 : 6;
      const leg = side < 0 ? 9 : 12;
      for (let i = 0; i < at.count; i++) {
        const x = at.getX(i);
        const y = at.getY(i);
        let a = 0;
        let b = 0;
        let w = 0;
        if (kind === TRUNK) {
          if (y > 0.95) {
            b = 1;
            w = ramp(0.95, 1.12, y);
          } else {
            b = x < 0 ? 9 : 12;
            w = 0.82 * ramp(0.95, 0.8, y) * ramp(0.0, 0.07, Math.abs(x));
          }
        } else if (kind === LEG) {
          if (y > 0.86) {
            a = 0;
            b = leg;
            w = ramp(1.0, 0.86, y);
          } else if (y > 0.3) {
            a = leg;
            b = leg + 1;
            w = ramp(0.57, 0.43, y);
          } else {
            a = leg + 1;
            b = leg + 2;
            w = ramp(0.14, 0.07, y);
          }
        } else if (kind === ARM) {
          if (y > 1.3) {
            a = 1;
            b = arm;
            w = ramp(1.45, 1.33, y);
          } else if (y > 0.95) {
            a = arm;
            b = arm + 1;
            w = ramp(1.195, 1.065, y);
          } else {
            a = arm + 1;
            b = arm + 2;
            w = ramp(0.9, 0.845, y);
          }
        } else if (kind === HEAD) {
          a = 1;
          b = 2;
          w = ramp(1.44, 1.53, y);
        } else if (kind === CHEST) a = b = 1;
        tags[i * 3] = a;
        tags[i * 3 + 1] = b;
        tags[i * 3 + 2] = w;
      }
      geometry.setAttribute("aBone", new BufferAttribute(tags, 3));
      return [geometry, hex];
    })
  );
}

const WOOD = 0x5a3c22;
const STEEL = 0x2b2d2e;

export function garand(): BufferGeometry {
  return fuse(
    [
      [
        loft(
          [
            { z: -0.37, w: 0.021, h: 0.062, y: -0.052, square: 3 },
            { z: -0.34, w: 0.022, h: 0.06, y: -0.05, square: 3 },
            { z: -0.18, w: 0.02, h: 0.042, y: -0.028, square: 3 },
            { z: -0.06, w: 0.018, h: 0.025, y: -0.018, square: 3 },
            { z: 0.0, w: 0.02, h: 0.024, y: -0.006, square: 3 },
            { z: 0.08, w: 0.024, h: 0.032, y: 0.002, square: 3 },
            { z: 0.3, w: 0.023, h: 0.027, y: 0.006, square: 3 },
            { z: 0.46, w: 0.021, h: 0.022, y: 0.008, square: 3 },
          ],
          10
        ),
        WOOD,
      ],
      [
        loft(
          [
            { z: 0.47, w: 0.018, h: 0.02, y: 0.012 },
            { z: 0.6, w: 0.016, h: 0.018, y: 0.014 },
          ],
          8
        ),
        WOOD,
      ],
    ],
    [
      tube(0.0085, 0.0085, 0.74, STEEL, { y: 0.026, z: 0.42 }, 7),
      box(0.03, 0.03, 0.2, STEEL, { y: 0.032, z: 0.1 }),
      box(0.008, 0.03, 0.02, STEEL, { y: 0.05, z: 0.74 }),
      box(0.012, 0.02, 0.02, STEEL, { y: 0.056, z: 0.02 }),
      box(0.016, 0.026, 0.05, STEEL, { y: -0.04, z: 0.045 }),
      box(0.03, 0.012, 0.03, STEEL, { x: 0.022, y: 0.034, z: 0.13 }),
    ]
  );
}

export function arisaka(): BufferGeometry {
  return fuse(
    [
      [
        loft(
          [
            { z: -0.37, w: 0.02, h: 0.058, y: -0.05, square: 3 },
            { z: -0.2, w: 0.019, h: 0.042, y: -0.03, square: 3 },
            { z: -0.05, w: 0.017, h: 0.022, y: -0.012, square: 3 },
            { z: 0.05, w: 0.021, h: 0.028, y: 0, square: 3 },
            { z: 0.35, w: 0.019, h: 0.022, y: 0.006, square: 3 },
            { z: 0.68, w: 0.015, h: 0.017, y: 0.01, square: 3 },
          ],
          10
        ),
        0x6d4526,
      ],
    ],
    [
      tube(0.008, 0.008, 0.72, STEEL, { y: 0.026, z: 0.45 }, 7),
      tube(0.012, 0.012, 0.2, STEEL, { y: 0.03, z: 0.05 }, 8),
      box(0.05, 0.01, 0.01, STEEL, { x: 0.025, y: 0.026, z: -0.02 }),
    ]
  );
}

export function speedGraphic(): BufferGeometry {
  const lens = new TorusGeometry(0.075, 0.006, 6, 20)
    .scale(1, 1, 3)
    .translate(0.17, 0.05, 0.06);
  return fuse(
    [
      [lens, 0xb9bbb8],
      [
        loft(
          [
            { z: 0.02, w: 0.055, h: 0.055, square: 5 },
            { z: 0.05, w: 0.047, h: 0.047, square: 5 },
            { z: 0.06, w: 0.051, h: 0.051, square: 5 },
            { z: 0.09, w: 0.041, h: 0.041, square: 5 },
            { z: 0.1, w: 0.045, h: 0.045, square: 5 },
            { z: 0.12, w: 0.036, h: 0.036, square: 5 },
          ],
          16
        ),
        0x171717,
      ],
    ],
    [
      box(0.17, 0.18, 0.09, 0x1d1c1b, { z: -0.03 }),
      box(0.15, 0.01, 0.14, 0x8a8c88, { y: -0.08, z: 0.08 }),
      tube(0.024, 0.024, 0.05, 0x9a9c98, { z: 0.14 }, 14),
      box(0.09, 0.05, 0.004, 0x2a2a28, { y: 0.12, z: 0.01 }),
      rod(0.014, 0.17, 0xa5a7a3, { x: 0.12, y: 0.0, z: 0.0 }, 8),
    ]
  );
}

export function cineCamera(): BufferGeometry {
  return fuse(
    [],
    [
      box(0.07, 0.17, 0.2, 0x4a4c42, {}),
      tube(0.022, 0.022, 0.09, 0x1c1d1c, { y: 0.04, z: 0.14 }, 12),
      tube(0.016, 0.014, 0.05, 0x1c1d1c, { y: 0.075, z: 0.12 }, 10),
      box(0.03, 0.1, 0.04, 0x1c1d1c, { y: -0.13, z: 0.02 }),
    ]
  );
}

export function dust(seed: number) {
  return 0.9 + 0.2 * noise(seed * 7.7);
}
