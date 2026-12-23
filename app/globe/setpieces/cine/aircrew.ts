import {
  BufferAttribute,
  type BufferGeometry,
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { aim } from "./aircraft";
import { type Inject, lit, litDepth } from "./env";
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
const PACK = 4;

const TUNIC = 0x535b67;
const TROUSER = 0x4a515d;
const RINGS = 0x9aa6b4;
const SKIN = 0xb58f78;
const HAIR = 0x35261b;
const HIDE = 0x40332a;
const HIDE_DARK = 0x2e221c;
const FLEECE = 0xb8aa8a;
const SOLE = 0x1b1613;
const GLOVE = 0x4f3c2c;
const VEST = 0xcf9a22;
const VEST_TAPE = 0x9c7019;
const SCARF = 0xcdc5b1;
const WEB = 0xb9ae90;
const CANVAS = 0x8c8561;
const CANVAS_DARK = 0x67613f;
const METAL = 0x8d8e8a;
const BLACK = 0x191817;

type Level = [height: number, wide: number, deep: number, ahead?: number];
type Knot = [x: number, y: number, z: number, r: number, flat?: number];
type Tagged = [Smooth, kind: number, side: number];

export interface Wear {
  flying?: boolean;
  fine?: number;
}

export function airfolk({
  flying = true,
  fine = 1,
}: Wear = {}): BufferGeometry {
  const list: Tagged[] = [];
  const n = (sides: number) => Math.max(5, Math.round(sides * fine));
  const add = (geometry: BufferGeometry, hex: number, kind = BODY, side = 0) =>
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

  for (const side of [-1, 1]) {
    const x = side * 0.095;
    add(
      tower(
        flying
          ? [
              [0.31, 0.058, 0.062, -0.006],
              [0.375, 0.077, 0.082, -0.004],
              [0.405, 0.079, 0.084, -0.002],
              [0.44, 0.071, 0.077, 0.002],
              [0.47, 0.069, 0.076, 0.005],
              [0.5, 0.07, 0.078, 0.007],
              [0.53, 0.071, 0.079, 0.008],
              [0.57, 0.074, 0.082, 0.007],
              [0.66, 0.084, 0.093, 0.005],
              [0.78, 0.093, 0.104, 0],
              [0.9, 0.096, 0.112, -0.006],
              [0.98, 0.084, 0.1, -0.006],
            ]
          : [
              [0.075, 0.066, 0.084, 0.002],
              [0.1, 0.066, 0.082, -0.002],
              [0.2, 0.067, 0.077, -0.007],
              [0.32, 0.069, 0.077, -0.007],
              [0.42, 0.069, 0.077, 0.001],
              [0.47, 0.069, 0.077, 0.005],
              [0.5, 0.07, 0.078, 0.007],
              [0.53, 0.071, 0.079, 0.008],
              [0.57, 0.074, 0.082, 0.007],
              [0.66, 0.084, 0.093, 0.005],
              [0.78, 0.093, 0.104, 0],
              [0.9, 0.096, 0.112, -0.006],
              [0.98, 0.084, 0.1, -0.006],
            ],
        14
      ).translate(x, 0, 0),
      TROUSER,
      LEG,
      side
    );
    const hide = flying ? HIDE : BLACK;
    add(
      tower(
        flying
          ? [
              [0.045, 0.043, 0.055, -0.016],
              [0.085, 0.05, 0.062, -0.012],
              [0.13, 0.052, 0.062, -0.01],
              [0.2, 0.061, 0.071, -0.014],
              [0.28, 0.07, 0.08, -0.013],
              [0.34, 0.074, 0.083, -0.007],
              [0.35, 0.06, 0.07, -0.007],
            ]
          : [
              [0.045, 0.041, 0.052, -0.016],
              [0.085, 0.046, 0.056, -0.012],
              [0.16, 0.05, 0.058, -0.01],
            ],
        14
      ).translate(x, 0, 0),
      hide,
      LEG,
      side
    );
    if (flying)
      add(
        tower(
          [
            [0.326, 0.075, 0.084, -0.007],
            [0.336, 0.087, 0.096, -0.006],
            [0.358, 0.091, 0.1, -0.005],
            [0.378, 0.087, 0.096, -0.004],
            [0.388, 0.074, 0.082, -0.004],
          ],
          14
        ).translate(x, 0, 0),
        FLEECE,
        LEG,
        side
      );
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
      hide,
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
      SOLE,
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
    TROUSER
  );
  add(
    tower(
      [
        [0.788, 0.186, 0.15, -0.004],
        [0.796, 0.192, 0.157, -0.004],
        [0.84, 0.19, 0.155, -0.004],
        [0.89, 0.185, 0.149, -0.004],
        [0.95, 0.174, 0.136, -0.002],
        [1.01, 0.162, 0.121],
        [1.045, 0.16, 0.119],
        [1.072, 0.162, 0.12, 0.001],
        [1.13, 0.169, 0.123, 0.003],
        [1.22, 0.181, 0.127, 0.005],
        [1.3, 0.191, 0.125, 0.002],
        [1.36, 0.199, 0.115, -0.002],
        [1.405, 0.193, 0.1, -0.007],
        [1.44, 0.154, 0.084, -0.01],
        [1.466, 0.104, 0.074, -0.01],
        [1.484, 0.074, 0.066, -0.01],
      ],
      26,
      2.35
    ),
    TUNIC
  );
  add(
    tower(
      [
        [1.0, 0.166, 0.126],
        [1.006, 0.17, 0.13],
        [1.042, 0.168, 0.128],
        [1.048, 0.163, 0.123],
      ],
      22,
      2.35
    ),
    0x434a55
  );
  add(bag(0.05, 0.045, 0.012, 0, 1.024, 0.13, 8), 0xa08a4c);

  for (const side of [-1, 1]) {
    const x = side * 0.191;
    add(
      tower(
        [
          [0.876, 0.046, 0.05, 0.002],
          [0.886, 0.052, 0.056, 0.002],
          [0.95, 0.049, 0.054, 0.001],
          [1.03, 0.052, 0.058],
          [1.075, 0.054, 0.059],
          [1.105, 0.055, 0.06],
          [1.13, 0.056, 0.061],
          [1.155, 0.056, 0.062],
          [1.19, 0.057, 0.063],
          [1.27, 0.062, 0.069],
          [1.32, 0.064, 0.072],
          [1.365, 0.061, 0.069],
          [1.398, 0.05, 0.057],
          [1.418, 0.028, 0.034],
        ],
        14
      ).translate(x, 0, 0),
      TUNIC,
      ARM,
      side
    );
    if (fine > 0.8)
      add(
        tower(
          [
            [0.936, 0.05, 0.055, 0.001],
            [0.938, 0.0525, 0.0575, 0.001],
            [0.952, 0.0525, 0.0575, 0.001],
            [0.954, 0.05, 0.055, 0.001],
          ],
          14
        ).translate(x, 0, 0),
        RINGS,
        ARM,
        side
      );
    const palm = flying ? GLOVE : SKIN;
    add(
      tower(
        [
          [0.845, 0.026, 0.036],
          [0.87, 0.028, 0.034],
          [0.9, 0.034, 0.038],
        ],
        10
      ).translate(x, 0, 0.002),
      palm,
      ARM,
      side
    );
    if (flying)
      add(
        tower(
          [
            [0.862, 0.036, 0.042],
            [0.872, 0.044, 0.05],
            [0.915, 0.058, 0.063],
            [0.922, 0.054, 0.059],
          ],
          14
        ).translate(x, 0, 0.002),
        palm,
        ARM,
        side
      );
    add(ball(0.05, [x, 0.808, 0.004], [0.52, 1.02, 0.86], 10), palm, ARM, side);
    for (let i = 0; i < 4; i++) {
      const z = -0.029 + i * 0.0205;
      const long = i === 0 ? 0.85 : i === 3 ? 0.95 : 1;
      add(
        rope(
          [
            [x + side * 0.007, 0.79, z, 0.0125],
            [x + side * 0.008, 0.79 - 0.036 * long, z, 0.0125],
            [x - side * 0.012, 0.79 - 0.058 * long, z, 0.0115],
            [x - side * 0.033, 0.79 - 0.044 * long, z, 0.0105],
            [x - side * 0.034, 0.79 - 0.022 * long, z, 0.009],
          ],
          6,
          [0, 0, 1],
          2
        ),
        palm,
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
      palm,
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
    SKIN,
    HEAD
  );
  if (flying)
    add(
      tower(
        [
          [1.452, 0.074, 0.076, -0.008],
          [1.47, 0.08, 0.082, -0.006],
          [1.488, 0.076, 0.079, -0.005],
          [1.506, 0.06, 0.066, -0.006],
        ],
        14
      ),
      SCARF
    );
  else
    add(
      tower(
        [
          [1.45, 0.082, 0.076, -0.01],
          [1.478, 0.076, 0.075, -0.008],
          [1.51, 0.064, 0.067, -0.01],
          [1.514, 0.057, 0.06, -0.01],
        ],
        14
      ),
      TUNIC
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
    SKIN,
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
    SKIN,
    HEAD
  );
  if (fine > 0.8) {
    for (const side of [-1, 1]) {
      add(
        ball(0.0105, [side * 0.03, 1.667, 0.0945], [1.25, 0.6, 0.5], 8),
        0x2a1d16,
        HEAD
      );
      add(bag(0.036, 0.008, 0.012, side * 0.031, 1.686, 0.0945, 6), HAIR, HEAD);
    }
    add(bag(0.044, 0.006, 0.01, 0, 1.594, 0.0985, 6), 0x7d4a3c, HEAD);
  }

  if (!flying) {
    add(
      tower(
        [
          [1.6, 0.05, 0.04, -0.05],
          [1.64, 0.073, 0.072, -0.028],
          [1.69, 0.078, 0.09, -0.012],
          [1.735, 0.071, 0.09, -0.003],
          [1.775, 0.044, 0.06, -0.002],
        ],
        14
      ),
      HAIR,
      HEAD
    );
    for (const side of [-1, 1])
      add(
        ball(0.026, [side * 0.077, 1.645, -0.002], [0.4, 1.1, 0.7], 8),
        SKIN,
        HEAD
      );
    add(
      loft(
        [
          { z: -0.118, w: 0.012, h: 0.03, y: 0.008 },
          { z: -0.1, w: 0.046, h: 0.04, y: 0.006 },
          { z: -0.04, w: 0.074, h: 0.047, y: 0.004 },
          { z: 0.03, w: 0.075, h: 0.047, y: 0.004 },
          { z: 0.09, w: 0.05, h: 0.041, y: 0.004 },
          { z: 0.116, w: 0.012, h: 0.028, y: 0.006 },
        ],
        n(14)
      )
        .rotateZ(0.16)
        .translate(-0.012, 1.768, 0.002),
      0x454d5a,
      HEAD
    );
    return seal(list);
  }

  add(
    tower(
      [
        [1.528, 0.056, 0.05, -0.036],
        [1.55, 0.071, 0.068, -0.029],
        [1.59, 0.08, 0.08, -0.023],
        [1.64, 0.083, 0.089, -0.017],
        [1.685, 0.0835, 0.099, -0.008],
        [1.722, 0.08, 0.102, -0.001],
        [1.754, 0.068, 0.09, 0],
        [1.782, 0.044, 0.062, -0.002],
        [1.795, 0.016, 0.024, -0.004],
      ],
      20
    ),
    HIDE,
    HEAD
  );
  add(
    rope(
      [
        [0, 1.72, 0.1, 0.006],
        [0, 1.772, 0.07, 0.006],
        [0, 1.799, -0.002, 0.006],
        [0, 1.772, -0.073, 0.006],
        [0, 1.69, -0.111, 0.006],
        [0, 1.58, -0.106, 0.006],
      ],
      5,
      [1, 0, 0]
    ),
    HIDE_DARK,
    HEAD
  );
  for (const side of [-1, 1]) {
    add(
      ball(0.041, [side * 0.082, 1.638, -0.004], [0.62, 1.2, 1], 12),
      HIDE_DARK,
      HEAD
    );
    add(
      ball(0.026, [side * 0.1, 1.638, -0.004], [0.5, 1.1, 1], 10),
      BLACK,
      HEAD
    );
    add(
      ball(0.034, [side * 0.036, 1.737, 0.086], [1.02, 0.78, 0.62], 12),
      0x2b2723,
      HEAD
    );
    add(
      ball(0.027, [side * 0.037, 1.739, 0.097], [1.02, 0.76, 0.55], 12),
      0x71868c,
      HEAD
    );
    add(
      rope(
        [
          [side * 0.079, 1.6, 0.03, 0.009, 0.4],
          [side * 0.066, 1.555, 0.05, 0.009, 0.4],
          [side * 0.03, 1.526, 0.072, 0.009, 0.4],
          [0, 1.519, 0.078, 0.009, 0.4],
        ],
        5,
        [0, 1, 0]
      ),
      HIDE_DARK,
      HEAD
    );
  }
  add(
    tower(
      [
        [1.711, 0.082, 0.102, -0.003],
        [1.713, 0.0855, 0.106, -0.003],
        [1.735, 0.0805, 0.101, -0.003],
        [1.737, 0.076, 0.097, -0.003],
      ],
      20
    ),
    0x221e1a,
    HEAD
  );

  add(
    tower(
      [
        [1.066, 0.16, 0.118, 0.001],
        [1.072, 0.176, 0.135, 0.001],
        [1.13, 0.181, 0.138, 0.003],
        [1.22, 0.187, 0.143, 0.005],
        [1.3, 0.189, 0.142, 0.002],
        [1.36, 0.186, 0.135, -0.002],
        [1.405, 0.175, 0.121, -0.007],
        [1.44, 0.152, 0.104, -0.01],
        [1.466, 0.112, 0.087, -0.01],
      ],
      26,
      2.35
    ),
    VEST
  );
  add(
    tower(
      [
        [1.122, 0.176, 0.133, 0.002],
        [1.124, 0.1845, 0.1415, 0.002],
        [1.15, 0.1865, 0.1435, 0.003],
        [1.152, 0.178, 0.135, 0.003],
      ],
      26,
      2.35
    ),
    VEST_TAPE
  );
  add(
    rope(
      [
        [-0.07, 1.44, 0.072, 0.03],
        [-0.096, 1.468, 0.025, 0.033],
        [-0.084, 1.482, -0.045, 0.034],
        [0, 1.488, -0.083, 0.035],
        [0.084, 1.482, -0.045, 0.034],
        [0.096, 1.468, 0.025, 0.033],
        [0.07, 1.44, 0.072, 0.03],
      ],
      9,
      [0, 1, 0]
    ),
    VEST
  );
  for (const side of [-1, 1]) {
    add(
      rope(
        [
          [side * 0.07, 1.45, 0.066, 0.034, 0.8],
          [side * 0.074, 1.39, 0.105, 0.052, 0.8],
          [side * 0.078, 1.29, 0.128, 0.066, 0.75],
          [side * 0.078, 1.18, 0.13, 0.066, 0.75],
          [side * 0.076, 1.1, 0.118, 0.052, 0.7],
          [side * 0.074, 1.068, 0.104, 0.025, 0.7],
        ],
        12,
        [0, 0, 1]
      ),
      VEST
    );
    add(
      rope(
        [
          [side * 0.022, 1.09, 0.176, 0.021, 0.32],
          [side * 0.06, 1.2, 0.187, 0.021, 0.32],
          [side * 0.096, 1.32, 0.177, 0.021, 0.32],
          [side * 0.108, 1.41, 0.128, 0.021, 0.32],
          [side * 0.108, 1.458, 0.055, 0.021, 0.32],
          [side * 0.106, 1.466, 0.0, 0.021, 0.32],
        ],
        6,
        [0, 0.5, 1]
      ),
      WEB
    );
    add(
      rope(
        [
          [side * 0.106, 1.466, 0.006, 0.021, 0.32],
          [side * 0.102, 1.455, -0.052, 0.021, 0.32],
          [side * 0.088, 1.4, -0.121, 0.021, 0.32],
          [side * 0.056, 1.3, -0.143, 0.021, 0.32],
          [side * 0.016, 1.2, -0.143, 0.021, 0.32],
          [side * -0.032, 1.1, -0.143, 0.021, 0.32],
          [side * -0.07, 1.01, -0.143, 0.021, 0.32],
          [side * -0.09, 0.94, -0.165, 0.021, 0.32],
        ],
        6,
        [0, 0.5, -1]
      ),
      WEB
    );
    add(
      rope(
        [
          [side * 0.168, 0.86, -0.19, 0.019, 0.35],
          [side * 0.206, 0.76, -0.15, 0.019, 0.35],
          [side * 0.216, 0.62, -0.12, 0.019, 0.35],
          [side * 0.205, 0.535, -0.125, 0.019, 0.35],
          [side * 0.18, 0.52, -0.16, 0.019, 0.35],
          [side * 0.166, 0.58, -0.2, 0.019, 0.35],
          [side * 0.16, 0.66, -0.22, 0.019, 0.35],
        ],
        6,
        [1, 0, 0]
      ),
      WEB,
      PACK
    );
    add(
      ball(0.022, [side * 0.206, 0.524, -0.135], [0.6, 1.1, 1], 8),
      METAL,
      PACK
    );
  }
  add(ball(0.036, [0, 1.095, 0.186], [1, 1, 0.42], 12), METAL);
  add(
    tower(
      [
        [1.03, 0.16, 0.119],
        [1.032, 0.17, 0.129],
        [1.06, 0.171, 0.13],
        [1.062, 0.16, 0.119],
      ],
      26,
      2.35
    ),
    WEB
  );
  add(bag(0.35, 0.34, 0.15, 0, 0.775, -0.238, 18), CANVAS, PACK);
  add(bag(0.33, 0.3, 0.05, 0, 0.775, -0.158, 14), CANVAS_DARK, PACK);
  add(bag(0.364, 0.022, 0.158, 0, 0.775, -0.239, 18), CANVAS_DARK, PACK);
  add(bag(0.024, 0.35, 0.158, 0, 0.775, -0.239, 8), CANVAS_DARK, PACK);
  add(ball(0.05, [0.082, 1.53, 0.088], [0.8, 0.9, 0.75], 10), 0x5d6655, HEAD);
  add(
    rope(
      [
        [0.09, 1.61, 0.0, 0.007],
        [0.11, 1.52, 0.06, 0.007],
        [0.13, 1.4, 0.125, 0.007],
        [0.14, 1.25, 0.155, 0.007],
        [0.15, 1.12, 0.13, 0.007],
      ],
      5,
      [1, 0, 0]
    ),
    BLACK
  );
  return seal(list);
}

function seal(list: Tagged[]) {
  return fuse(
    list.map(([[geometry, hex], kind, side]): Smooth => {
      const count = geometry.getAttribute("position").count;
      const tags = new Float32Array(count * 2);
      for (let i = 0; i < count; i++) {
        tags[i * 2] = kind;
        tags[i * 2 + 1] = side;
      }
      geometry.setAttribute("aLimb", new BufferAttribute(tags, 2));
      return [geometry, hex];
    })
  );
}

const HIP = 0.93;
const KNEE = 0.5;
const ANKLE = 0.09;
const THIGH = HIP - KNEE;
const SHIN = KNEE - ANKLE;
const TAU = Math.PI * 2;

export interface Limbs {
  hip: [number, number];
  knee: [number, number];
  ankle: [number, number];
  shoulder: [number, number];
  elbow: [number, number];
  lean: number;
  twist: number;
  lift: number;
  nod: number;
  pack: number;
  sway: number;
  look: number;
}

interface Gait {
  reach: number;
  push: number;
  heel: number;
  low: number;
  rise: number;
  swing: [at: number, hip: number, knee: number, ankle: number][];
  lean: number;
  arm: [mean: number, swing: number];
  elbow: [mean: number, swing: number];
  twist: number;
  sway: number;
}

const SPRINT: Gait = {
  reach: 0.37,
  push: 0.78,
  heel: 0.95,
  low: 0.88,
  rise: 0.034,
  swing: [
    [0.36, 0.16, 1.86, -0.3],
    [0.7, 0.9, 1.22, -0.02],
    [0.9, 0.7, 0.42, 0.06],
  ],
  lean: 0.21,
  arm: [-0.02, 0.68],
  elbow: [1.62, 0.26],
  twist: 0.17,
  sway: 0.012,
};

const WALK: Gait = {
  reach: 0.36,
  push: 0.7,
  heel: 0.72,
  low: 0.899,
  rise: 0.018,
  swing: [
    [0.35, 0.24, 1.1, -0.02],
    [0.7, 0.52, 0.72, 0.08],
    [0.92, 0.47, 0.18, 0.1],
  ],
  lean: 0.05,
  arm: [0.0, 0.34],
  elbow: [0.32, 0.12],
  twist: 0.07,
  sway: 0.016,
};

function planted(gait: Gait, u: number, high: number) {
  const roll = gait.heel * Math.max(0, (u - 0.38) / 0.62) ** 1.5;
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  const z = gait.reach - gait.push * u - 0.12 * c + 0.075 * s;
  const y = 0.015 + 0.075 * c + 0.12 * s;
  const down = high - y;
  const far = Math.min(Math.hypot(z, down), (THIGH + SHIN) * 0.995);
  const knee =
    Math.PI -
    Math.acos((THIGH * THIGH + SHIN * SHIN - far * far) / (2 * THIGH * SHIN));
  const hip =
    Math.atan2(z, down) +
    Math.acos(
      Math.min(1, (THIGH * THIGH + far * far - SHIN * SHIN) / (2 * THIGH * far))
    );
  return [hip, knee, -roll - hip + knee] as const;
}

function height(gait: Gait, duty: number, phase: number) {
  const half = (phase * 2) % 1;
  const ground = duty * 2;
  if (ground >= 1) return gait.low + gait.rise * Math.cos((half - duty) * TAU);
  if (half < ground)
    return (
      gait.low -
      ((4 * gait.rise * ground) / (Math.PI * (1 - ground))) *
        Math.sin((half / ground) * Math.PI)
    );
  const w = (half - ground) / (1 - ground);
  return gait.low + 4 * gait.rise * w * (1 - w);
}

function leg(gait: Gait, duty: number, phase: number) {
  const at = (p: number) =>
    planted(gait, p / duty, height(gait, duty, ((p % 1) + 1) % 1));
  if (phase <= duty) return at(phase);
  const span = 1 - duty;
  const w = (phase - duty) / span;
  const e = 0.002;
  const off = at(duty);
  const before = at(duty - e);
  const on = at(0);
  const after = at(e);
  const keys = [[0, ...off], ...gait.swing, [1, ...on]] as [
    number,
    number,
    number,
    number,
  ][];
  const slope = (i: number, k: number) => {
    if (i === 0) return 0.35 * ((off[k - 1]! - before[k - 1]!) / e) * span;
    if (i === keys.length - 1) return ((after[k - 1]! - on[k - 1]!) / e) * span;
    const a = keys[i - 1]!;
    const b = keys[i]!;
    const c = keys[i + 1]!;
    const p = (b[k]! - a[k]!) / (b[0] - a[0]);
    const q = (c[k]! - b[k]!) / (c[0] - b[0]);
    return (p * (c[0] - b[0]) + q * (b[0] - a[0])) / (c[0] - a[0]);
  };
  let i = 0;
  while (i < keys.length - 2 && w > keys[i + 1]![0]) i++;
  const a = keys[i]!;
  const b = keys[i + 1]!;
  const run = b[0] - a[0];
  const u = (w - a[0]) / run;
  const cap = (value: number, k: number) => {
    const most = (2.4 * Math.abs(b[k]! - a[k]!)) / run + 0.4;
    return Math.max(-most, Math.min(most, value));
  };
  return [1, 2, 3].map((k) => {
    const m = cap(slope(i, k), k) * run;
    const n = cap(slope(i + 1, k), k) * run;
    return (
      (2 * u ** 3 - 3 * u * u + 1) * a[k]! +
      (u ** 3 - 2 * u * u + u) * m +
      (3 * u * u - 2 * u ** 3) * b[k]! +
      (u ** 3 - u * u) * n
    );
  }) as [number, number, number];
}

function striding(gait: Gait, stride: number, phase: number): Limbs {
  const duty = gait.push / stride;
  const turn = ((phase % 1) + 1) % 1;
  const high = height(gait, duty, turn);
  const near = leg(gait, duty, turn);
  const off = leg(gait, duty, (turn + 0.5) % 1);
  const beat = Math.cos(TAU * (turn - 0.25));
  const bend = Math.cos(TAU * (turn - 0.31));
  const back = Math.max(-near[0], -off[0], 0);
  return {
    hip: [near[0], off[0]],
    knee: [near[1], off[1]],
    ankle: [near[2], off[2]],
    shoulder: [
      gait.arm[0] + gait.arm[1] * beat,
      gait.arm[0] - gait.arm[1] * beat,
    ],
    elbow: [
      gait.elbow[0] + gait.elbow[1] * bend,
      gait.elbow[0] - gait.elbow[1] * bend,
    ],
    lean: gait.lean + 0.02 * Math.cos(2 * TAU * (turn - duty / 2)),
    twist: gait.twist * beat,
    lift: high - HIP,
    nod: gait.lean * 0.75,
    pack: 0.1 + back * 0.85 + 0.05 * Math.sin(2 * TAU * turn),
    sway: -gait.sway * Math.cos(TAU * (turn - duty / 2)),
    look: 0,
  };
}

export function sprinting(stride: number, phase: number) {
  return striding(SPRINT, stride, phase);
}

export function strolling(stride: number, phase: number) {
  return striding(WALK, stride, phase);
}

export function standing(t: number, seed: number, work = 0): Limbs {
  const breath = Math.sin(t * 1.5 + seed * 2.7);
  const shift = Math.sin(t * 0.43 + seed * 1.9);
  const busy = 0.09 * Math.sin(t * 2.3 + seed);
  return {
    hip: [0.05, -0.02],
    knee: [0.07, 0.03],
    ankle: [0.02, 0.05],
    shoulder: [
      0.1 + 0.02 * breath + (1.05 + busy) * work,
      0.04 - 0.02 * breath + (1.2 - busy) * work,
    ],
    elbow: [0.26 + (0.55 - busy) * work, 0.34 + (0.4 + busy) * work],
    lean: 0.02 + 0.008 * breath + 0.12 * work,
    twist: 0.05 * shift,
    lift: -0.004,
    nod: 0.02 + 0.04 * shift - 0.05 * work,
    pack: 0.06,
    sway: 0.008 * shift,
    look: 0.4 * Math.sin(t * 0.31 + seed * 3.7),
  };
}

export function between(a: Limbs, b: Limbs, k: number): Limbs {
  const mix = (p: number, q: number) => p + (q - p) * k;
  const both = (p: [number, number], q: [number, number]) =>
    [mix(p[0], q[0]), mix(p[1], q[1])] as [number, number];
  return {
    hip: both(a.hip, b.hip),
    knee: both(a.knee, b.knee),
    ankle: both(a.ankle, b.ankle),
    shoulder: both(a.shoulder, b.shoulder),
    elbow: both(a.elbow, b.elbow),
    lean: mix(a.lean, b.lean),
    twist: mix(a.twist, b.twist),
    lift: mix(a.lift, b.lift),
    nod: mix(a.nod, b.nod),
    pack: mix(a.pack, b.pack),
    sway: mix(a.sway, b.sway),
    look: mix(a.look, b.look),
  };
}

const RIG = /* glsl */ `
attribute vec2 aLimb;
attribute vec4 aLegs;
attribute vec4 aArms;
attribute vec4 aFeet;
attribute vec4 aTrunk;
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
void tilt(inout vec3 p, inout vec3 n, vec3 o, float a) {
  float c = cos(a);
  float s = sin(a);
  p -= o;
  p.xy = vec2(p.x * c - p.y * s, p.y * c + p.x * s);
  p += o;
  n.xy = vec2(n.x * c - n.y * s, n.y * c + n.x * s);
}
void rig(inout vec3 p, inout vec3 n) {
  float kind = aLimb.x;
  float side = aLimb.y;
  float high = p.y;
  float trunk = 0.0;
  float lean = aTrunk.x;
  if (kind < 0.5) {
    if (high < 0.95) {
      float half_ = smoothstep(-0.07, 0.07, p.x);
      vec2 hips = vec2(aLegs.x, aLegs.z);
      vec2 ahead = max(hips, 0.0);
      vec2 behind = min(hips, 0.0);
      float front = smoothstep(-0.06, 0.09, p.z);
      vec2 pull = mix(behind, ahead, front);
      flex(p, n, vec3(p.x, ${HIP}, 0.0), 0.9 * mix(pull.x, pull.y, half_) * smoothstep(0.95, 0.8, high));
    }
    trunk = smoothstep(0.9, 1.16, high);
  } else if (kind < 1.5) {
    vec2 bend = side < 0.0 ? aLegs.xy : aLegs.zw;
    float foot = side < 0.0 ? aFeet.x : aFeet.y;
    flex(p, n, vec3(p.x, ${ANKLE}, -0.008), foot * smoothstep(0.15, 0.075, high));
    flex(p, n, vec3(p.x, ${KNEE}, 0.0), -bend.y * smoothstep(0.59, 0.41, high));
    flex(p, n, vec3(p.x, ${HIP}, 0.0), bend.x);
  } else if (kind < 2.5) {
    vec2 bend = side < 0.0 ? aArms.xy : aArms.zw;
    float low = smoothstep(1.195, 1.065, high);
    vec3 elbow = vec3(side * 0.191, 1.13, 0.0);
    vec3 shoulder = vec3(side * 0.186, 1.39, 0.0);
    flex(p, n, elbow, bend.y * low);
    float bent = smoothstep(0.5, 1.3, bend.y);
    spin(p, n, elbow, -side * low * bent * mix(-0.08, 0.5, smoothstep(-0.55, 0.45, bend.x)));
    tilt(p, n, elbow, side * low * mix(-0.17, 0.0, bent));
    tilt(p, n, shoulder, side * mix(0.2, 0.25, bent));
    flex(p, n, shoulder, bend.x);
    trunk = 1.0;
  } else if (kind < 3.5) {
    float up = smoothstep(1.46, 1.56, high);
    spin(p, n, vec3(0.0, 0.0, -0.005), aFeet.w * up);
    flex(p, n, vec3(0.0, 1.51, -0.01), aTrunk.w * up);
    trunk = 1.0;
  } else {
    flex(p, n, vec3(0.0, 0.97, -0.14), -aFeet.z);
    trunk = 0.25;
  }
  if (kind < 0.5 || kind > 1.5) {
    spin(p, n, vec3(0.0), aTrunk.y * mix(-0.35, 1.0, trunk));
    flex(p, n, vec3(0.0, 0.97, 0.0), -lean * trunk);
  }
  p.y += aTrunk.z;
  if (kind > 0.5 && kind < 1.5 && high < 0.16) p.y = max(p.y, 0.002);
}
`;

const INJECT: Inject = {
  key: "aircrew",
  vertexHead: RIG,
  normal: "vec3 posed = position; rig(posed, objectNormal);",
  vertex:
    "vBody = position; vec3 upward = vec3(0.0, 1.0, 0.0); rig(transformed, upward);",
  fragmentHead: `varying vec3 vBody;\n${LAMP_HEAD}`,
  color: /* glsl */ `
{
  vec4 fold = textureLod(tNoise, vec3(vBody.x * 1.5, vBody.y * 0.55, vBody.z * 1.5), 0.0);
  vec4 weave = textureLod(tNoise, vBody * 4.1, 0.0);
  float near = smoothstep(0.02, 0.004, length(fwidth(vBody)));
  diffuseColor.rgb *= mix(1.0, 0.7 + 0.36 * fold.r + 0.2 * weave.b, near);
}`,
  light: LAMP_GLSL,
};

const position = new Vector3();
const scale = new Vector3();
const matrix = new Matrix4();
const rotation = new Quaternion();
const tint = new Color();

export class Aircrew {
  readonly mesh: InstancedMesh;
  private readonly rows: InstancedBufferAttribute[];
  private used = 0;

  constructor(
    stage: CineStage,
    geometry: BufferGeometry,
    readonly count: number
  ) {
    this.rows = ["aLegs", "aArms", "aFeet", "aTrunk"].map((name) => {
      const row = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
      row.setUsage(35048);
      geometry.setAttribute(name, row);
      return row;
    });
    this.mesh = new InstancedMesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
        ...INJECT,
        uniforms: { ...LAMPS },
      }),
      count
    );
    this.mesh.customDepthMaterial = litDepth(stage.env, {
      key: "aircrew",
      vertexHead: RIG,
      vertex: INJECT.vertex,
    });
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, tint.set(0xffffff));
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
    limbs: Limbs,
    size = 1,
    tone = 1
  ) {
    if (this.used >= this.count) return;
    const i = this.used++;
    const [legs, arms, feet, trunk] = this.rows as [
      InstancedBufferAttribute,
      InstancedBufferAttribute,
      InstancedBufferAttribute,
      InstancedBufferAttribute,
    ];
    const { hip, knee, ankle, shoulder, elbow } = limbs;
    legs.setXYZW(i, hip[0], knee[0], hip[1], knee[1]);
    arms.setXYZW(i, shoulder[0], elbow[0], shoulder[1], elbow[1]);
    feet.setXYZW(i, ankle[0], ankle[1], limbs.pack, limbs.look);
    trunk.setXYZW(i, limbs.lean, limbs.twist, limbs.lift, limbs.nod);
    rotation.copy(aim(yaw, 0, 0));
    this.mesh.setMatrixAt(
      i,
      matrix.compose(
        position.set(
          x + Math.cos(yaw) * limbs.sway * 0.001,
          y,
          z - Math.sin(yaw) * limbs.sway * 0.001
        ),
        rotation,
        scale.setScalar(0.001 * size)
      )
    );
    this.mesh.setColorAt(i, tint.setRGB(tone, tone, tone));
  }

  end() {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const row of this.rows) row.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
