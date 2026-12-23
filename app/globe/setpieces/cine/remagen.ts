import {
  BoxGeometry,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PointLight,
  SphereGeometry,
  Vector3,
} from "three";
import { box, profile, rod, tube } from "../../arsenal/parts";
import {
  GUN,
  greyed,
  MUZZLE,
  pershingGun,
  pershingHull,
  pershingTurret,
  type Spot,
  scatter,
  TURRET,
} from "./armor";
import {
  boreAt,
  clad,
  createBridge,
  DECK,
  END,
  insideOut,
  lining,
  loosePlank,
  PIER,
  PORTAL,
  rails,
  WOUND,
} from "./bridge";
import { person } from "./crew";
import { Crowd } from "./crowd";
import valleyUrl from "./dem/remagen.webp";
import type { Mood } from "./env";
import { Fx, type Window } from "./fx";
import { prop } from "./gadget";
import { GI, helmet, LANDSER, Squad } from "./gis";
import { blaster, bracing, sleeve, turning, winder } from "./hands";
import { Herd, sherman } from "./landing";
import { limb } from "./men";
import { Mirror } from "./mirror";
import { truck } from "./norman";
import { Ocean } from "./ocean";
import {
  copse,
  type Floor,
  floorOf,
  Ground,
  house,
  hut,
  leafTree,
  loadValley,
  steeple,
  winterTree,
} from "./rhine";
import { type Joints, Morph, sapper } from "./sappers";
import { type CineDef, fixed } from "./scene";
import { frameShot, noise, ramp, type Shot, shotIndex, track } from "./shots";
import { fuse, type Smooth } from "./superfort";
import { Wash } from "./wash";

const M = 0.001;
const D = DECK * M;
const OPEN = 0;
const KEY = 4;
const DEAD = 6;
const TANKS = 7.4;
const SHELLED = 10;
const FUSE = 12.6;
const BLAST = 16;
const STANDS = 19.4;
const RUN = 23.8;
const SIDE = 28;
const GAP = 31.4;
const UNDER = 34.6;
const EAST = 37.8;
const NIGHT = 42.8;
const SPAN = 47.2;
const PLUNGE = 50.4;
const FALL = 53.2;
const TODAY = 58;

const BOOM = 16.8;
const CRACK = 48.5;
const CRACK_NEAR = 49.4;
const CRACK_WIDE = 51.3;
const DROP = 2.95;
const crackAt = (t: number) =>
  t < PLUNGE ? CRACK : t < FALL ? CRACK_NEAR : CRACK_WIDE;

const ARRIVE = 13.75;
const LIT = 14.15;
const LEAVE = 14.75;
const THUD = 1.53;
const TWISTS = [4.45, 5.15, 6.35];
const SNIPS = [35.15, 37.05];
const CARBINE = [35.55, 36.05, 36.5];
const HEAVY = [0.0002, -0.0304] as const;

type P3 = [number, number, number];
const inBore = (d: number, s: number, y = 0): P3 => [
  (boreAt(d) + s) * M,
  D + y * M,
  (PORTAL - d) * M,
];

const BENT = 0.55;
const atBox = (x: number, y: number, z: number): P3 => {
  const [cx, cy, cz] = inBore(21.6, -1.7);
  const f = z + 0.56;
  return [
    cx + (x * Math.cos(BENT) + f * Math.sin(BENT)) * M,
    cy + y * M,
    cz + (f * Math.cos(BENT) - x * Math.sin(BENT)) * M,
  ];
};

const shots: Shot[] = [
  {
    at: OPEN,
    eye: [
      [0, -0.168, 0.0315, 0.058],
      [2.2, -0.094, 0.0245, 0.042],
      [4, -0.034, 0.0255, 0.027],
    ],
    look: [
      [0, 0, 0.021, -0.012],
      [4, 0, 0.0175, -0.026],
    ],
    fov: [
      [0, 42],
      [4, 50],
    ],
    near: 0.002,
    focus: new Vector3(0, 0.0165, -0.01),
    tall: [
      [0, 1.55],
      [4, 1.05],
    ],
  },
  {
    at: KEY,
    orbit: { yaw: 0.6, pitch: [0.05, 0.8], zoom: [0.5, 1.2], pan: 0.15 },
    eye: [
      [4, ...atBox(0.33, 0.57, 0.44)],
      [6, ...atBox(0.27, 0.53, 0.4)],
    ],
    look: [[0, ...atBox(0.03, 0.352, -0.005)]],
    fov: [[0, 34]],
    near: 0.00005,
  },
  {
    at: DEAD,
    orbit: { yaw: [-1.5, 1.2], pitch: [-0.3, 0.6], zoom: [0.4, 1], pan: 0.12 },
    eye: [
      [6, ...inBore(24, -0.7, 1.55)],
      [7.4, ...inBore(23.6, -0.6, 1.4)],
    ],
    look: [
      [6, ...inBore(16, -1.5, 0.95)],
      [7.4, ...inBore(12, -1.3, 1.2)],
    ],
    fov: [[0, 46]],
    near: 0.0002,
    focus: new Vector3(...inBore(20.5, -1.4, 1.1)),
  },
  {
    at: TANKS,
    eye: [
      [7.4, 0.1186, 0.0086, 0.1628],
      [10, 0.1165, 0.0082, 0.1612],
    ],
    look: [
      [7.4, 0.055, 0.0115, 0.098],
      [10, 0.05, 0.0122, 0.09],
    ],
    fov: [[0, 46]],
    near: 0.0005,
  },
  {
    at: SHELLED,
    eye: [
      [10, 0.0029, D + 0.0013, -0.2025],
      [12.6, 0.0025, D + 0.0016, -0.2075],
    ],
    look: [
      [10, -0.0006, D + 0.0036, -0.165],
      [12.6, -0.0002, D + 0.0042, -0.165],
    ],
    fov: [[0, 48]],
    near: 0.0003,
  },
  {
    at: FUSE,
    orbit: { pitch: [0.02, 1.3], zoom: [0.6, 2.2], pan: 0.3 },
    eye: [
      [12.6, -0.0013, D + 0.0013, -0.0675],
      [14.2, -0.0005, D + 0.0009, -0.0724],
      [16, -0.0002, D + 0.0008, -0.0727],
    ],
    look: [
      [12.6, 0.0003, D + 0.0012, -0.0835],
      [13.9, 0.0011, D + 0.0007, -0.0762],
      [14.9, 0.0011, D + 0.0006, -0.0764],
      [16, 0.0006, D + 0.0008, -0.082],
    ],
    fov: [[0, 46]],
    near: 0.0002,
  },
  {
    at: BLAST,
    eye: [
      [16, -0.054, 0.0056, -0.036],
      [19.4, -0.058, 0.005, -0.033],
    ],
    look: [
      [16, 0, 0.0185, -0.0755],
      [19.4, 0, 0.0205, -0.0755],
    ],
    fov: [[0, 46]],
    near: 0.001,
    focus: new Vector3(0, 0.019, -0.076),
  },
  {
    at: STANDS,
    eye: [
      [19.4, -0.1335, 0.0057, 0.143],
      [23.8, -0.1312, 0.0056, 0.1412],
    ],
    look: [
      [19.4, 0, 0.0205, -0.052],
      [23.8, 0, 0.0205, -0.048],
    ],
    fov: [
      [19.4, 30],
      [23.8, 27],
    ],
    near: 0.0008,
    focus: new Vector3(0, 0.0205, -0.062),
  },
  {
    at: RUN,
    orbit: { pitch: [0.02, 1.3], pan: 0.3 },
    eye: [
      [23.8, 0.0009, D + 0.0016, -0.026],
      [28, 0.0001, D + 0.0014, -0.0475],
    ],
    look: [
      [23.8, 0.0001, D + 0.0018, -0.06],
      [28, 0.0003, D + 0.0015, -0.078],
    ],
    fov: [[0, 54]],
    near: 0.0002,
  },
  {
    at: SIDE,
    orbit: { pitch: [0.02, 1.3], pan: 0.3 },
    eye: [
      [28, -0.0093, D + 0.0021, -0.0455],
      [31.4, -0.0086, D + 0.0023, -0.0635],
    ],
    look: [
      [28, 0, D + 0.0013, -0.0475],
      [31.4, 0, D + 0.0013, -0.066],
    ],
    fov: [[0, 42]],
    near: 0.0004,
  },
  {
    at: GAP,
    orbit: { pitch: [0.02, 1.3], pan: 0.3 },
    eye: [
      [31.4, 0.0019, D + 0.003, -0.0862],
      [34.6, 0.0012, D + 0.0022, -0.0882],
    ],
    look: [
      [31.4, -0.0004, D - 0.0002, -0.0755],
      [34.6, -0.0007, D + 0.0004, -0.0755],
    ],
    fov: [[0, 54]],
    near: 0.0002,
  },
  {
    at: UNDER,
    orbit: { pitch: [-0.5, 0.25], zoom: [0.4, 1.6], pan: 0.3 },
    eye: [
      [34.6, -0.0019, D - 0.0025, -0.0279],
      [37.8, -0.0012, D - 0.0022, -0.0276],
    ],
    look: [[0, 0.0001, D - 0.0023, -0.0306]],
    fov: [[0, 46]],
    near: 0.0002,
    focus: new Vector3(-0.0002, D - 0.0023, -0.0306),
    tall: 1.3,
  },
  {
    at: EAST,
    eye: [
      [37.8, 0.0018, D + 0.0008, -0.183],
      [42.8, 0.0024, D + 0.0011, -0.1862],
    ],
    look: [
      [37.8, -0.0006, D + 0.0026, -0.16],
      [42.8, -0.0002, D + 0.0028, -0.163],
    ],
    fov: [[0, 54]],
    near: 0.0002,
  },
  {
    at: NIGHT,
    orbit: { pitch: [0.02, 1.3], zoom: [0.65, 2.2], pan: 0.3 },
    eye: [
      [42.8, 0.0036, D + 0.0013, -0.0445],
      [47.2, 0.0033, D + 0.0016, -0.0465],
    ],
    look: [
      [42.8, -0.0002, D + 0.002, -0.026],
      [47.2, -0.0004, D + 0.0016, -0.034],
    ],
    fov: [[0, 48]],
    near: 0.0002,
  },
  {
    at: SPAN,
    orbit: { pitch: [0.02, 1.3], pan: 0.3 },
    eye: [
      [47.2, 0.0011, D + 0.0016, 0.1285],
      [50.4, 0.0014, D + 0.0019, 0.1345],
    ],
    look: [
      [47.2, -0.0004, D + 0.0024, 0.09],
      [50.4, -0.0002, D + 0.0022, 0.09],
    ],
    fov: [[0, 50]],
    near: 0.0002,
  },
  {
    at: PLUNGE,
    eye: [
      [50.4, -0.074, 0.0062, 0.078],
      [53.2, -0.079, 0.0068, 0.082],
    ],
    look: [
      [50.4, 0, 0.0185, 0.012],
      [53.2, -0.003, 0.0105, 0.008],
    ],
    fov: [[0, 54]],
    near: 0.001,
    focus: new Vector3(0, 0.0105, 0.012),
    tall: 0.8,
  },
  {
    at: FALL,
    eye: [
      [53.2, -0.222, 0.0245, 0.092],
      [58, -0.196, 0.0275, 0.083],
    ],
    look: [
      [53.2, 0, 0.014, -0.004],
      [58, 0, 0.009, -0.004],
    ],
    fov: [[0, 36]],
    near: 0.004,
    focus: new Vector3(0, 0.006, -0.012),
    tall: 0.86,
  },
  {
    at: TODAY,
    eye: [
      [58, 0.05, 0.0365, 0.236],
      [62, 0.044, 0.0385, 0.23],
    ],
    look: [
      [58, 0.004, 0.0165, 0.06],
      [62, 0.002, 0.0175, 0.04],
    ],
    fov: [[0, 40]],
    near: 0.001,
    focus: new Vector3(-0.004, 0.02, 0.12),
    tall: 1.15,
  },
];

const DAY: Mood = {
  azimuth: 232,
  elevation: 22,
  sun: 0xffe2bd,
  sunPower: 3.1,
  zenith: 0x5c7590,
  horizon: 0xbfc3c0,
  ground: 0x4a4732,
  haze: 0.085,
  hazeHeight: 0.35,
};
const SMOKY: Mood = { ...DAY, haze: 0.2, sunPower: 3.3 };
const SIDE_LIGHT: Mood = { ...SMOKY, azimuth: 285, elevation: 15 };
const DARKNESS: Mood = {
  azimuth: 215,
  elevation: 28,
  sun: 0xb7cbf2,
  sunPower: 3.4,
  zenith: 0x1d2d4a,
  horizon: 0x4a5f7c,
  ground: 0x20262c,
  haze: 0.3,
  hazeHeight: 0.2,
};
const GREY: Mood = {
  azimuth: 250,
  elevation: 30,
  sun: 0xf6ead4,
  sunPower: 2.7,
  zenith: 0x74838f,
  horizon: 0xb9bfc0,
  ground: 0x4b4a3b,
  haze: 0.1,
  hazeHeight: 0.4,
};
const SPRING: Mood = {
  azimuth: 235,
  elevation: 34,
  sun: 0xffecd0,
  sunPower: 3.4,
  zenith: 0x3b6ca8,
  horizon: 0xb7cad3,
  ground: 0x4a5a34,
  haze: 0.06,
  hazeHeight: 0.5,
};

const crouch = (
  hands: Joints["hands"],
  elbows: Joints["elbows"],
  face: number,
  sink = 0
): Joints => ({
  hip: [0, 0.52 - sink, 0],
  chest: [0, 0.98 - sink, 0.2],
  head: [0, 1.3 - sink, 0.33],
  face,
  elbows,
  hands,
  knees: [
    [-0.17, 0.62, 0.42],
    [0.2, 0.14, 0.26],
  ],
  feet: [
    [-0.18, 0.08, 0.34],
    [0.19, 0.07, -0.18],
  ],
});

const upright = (
  hands: Joints["hands"],
  elbows: Joints["elbows"],
  face: number
): Joints => ({
  hip: [0, 0.98, 0],
  chest: [0, 1.4, 0.05],
  head: [0, 1.72, 0.1],
  face,
  elbows,
  hands,
  knees: [
    [-0.13, 0.53, 0.09],
    [0.15, 0.53, 0.03],
  ],
  feet: [
    [-0.15, 0.08, 0.06],
    [0.17, 0.08, -0.12],
  ],
});

const pot = (j: Joints, german: boolean): Smooth => [
  helmet(german)
    .rotateX(0.05 - (j.face ?? 0) * 0.2)
    .translate(j.head[0], j.head[1] + 0.035, j.head[2] - 0.01),
  german ? LANDSER.helmet : GI.helmet,
];

const KEYMAN = { shirt: 0x4b5046, trousers: 0x3f433b };
const keyman = (u: number) => {
  const j: Joints = {
    ...crouch(
      [
        [-0.1, 0.42 + 0.02 * u, 0.56],
        [0.1 - 0.05 * u, 0.42 + 0.02 * u, 0.56 + 0.03 * u],
      ],
      [
        [-0.32, 0.66, 0.32],
        [0.33 - 0.03 * u, 0.66 + 0.05 * u, 0.33],
      ],
      -0.5 + 0.62 * u
    ),
    head: [0, 1.235, 0.35],
  };
  return sapper(j, KEYMAN, [pot(j, true)]);
};
const lighter = (u: number) => {
  const j = crouch(
    [
      [-0.07, 0.24 + 0.1 * u, 0.52],
      [0.07, 0.26 + 0.12 * u, 0.5 - 0.06 * u],
    ],
    [
      [-0.33, 0.5, 0.34],
      [0.33, 0.52 + 0.06 * u, 0.3],
    ],
    -0.6 + 0.25 * u,
    0.12
  );
  return sapper(j, KEYMAN, [pot(j, true)]);
};
const DRAB = { shirt: GI.cloth, trousers: GI.coat };
const cutter = (u: number) => {
  const grip = 0.13 - 0.095 * u;
  const duck = 0.09 * u;
  const j: Joints = {
    hip: [0.02 + 0.05 * u, 0.94 - duck, -0.04],
    chest: [-0.03 + 0.03 * u, 1.34 - duck, 0.06 + 0.05 * u],
    head: [-0.06 + 0.07 * u, 1.65 - duck, 0.13 + 0.05 * u],
    face: 0.4 - 0.25 * u,
    elbows: [
      [-0.36 - 0.03 * u, 1.36 - 0.06 * u, 0.22],
      [0.36 + 0.03 * u, 1.36 - 0.06 * u, 0.22],
    ],
    hands: [
      [-grip, 1.6 - 0.05 * u, 0.44],
      [grip, 1.6 - 0.05 * u, 0.44],
    ],
    knees: [
      [-0.2, 0.52, 0.16 + 0.06 * u],
      [0.2, 0.5, -0.02 + 0.06 * u],
    ],
    feet: [
      [-0.24, 0.08, 0.14],
      [0.24, 0.08, -0.22],
    ],
  };
  const arm = (s: number): Smooth => [
    new CylinderGeometry(0.014, 0.014, 0.44, 6)
      .rotateZ(s * (0.3 - 0.2 * u))
      .translate(s * grip * 0.62, 1.8 - 0.05 * u, 0.46),
    0x7a2f22,
  ];
  return sapper(j, DRAB, [pot(j, false), arm(-1), arm(1)]);
};
const shooter = (u: number) => {
  const back = -0.05 * u;
  const j: Joints = {
    hip: [0, 0.92, -0.06 + back * 0.4],
    chest: [0.02, 1.33, 0.04 + back],
    head: [0.05, 1.62, 0.12 + back],
    face: 0.08 - 0.06 * u,
    elbows: [
      [-0.24, 1.2, 0.32 + back],
      [0.34, 1.28, 0.12 + back],
    ],
    hands: [
      [0.02, 1.4 + 0.02 * u, 0.56 + back],
      [0.1, 1.38 + 0.01 * u, 0.26 + back],
    ],
    knees: [
      [-0.14, 0.5, 0.26],
      [0.17, 0.5, -0.08],
    ],
    feet: [
      [-0.16, 0.08, 0.3],
      [0.2, 0.08, -0.3],
    ],
  };
  const gun = (
    z: number,
    l: number,
    w: number,
    h: number,
    hex: number,
    y = 0
  ): Smooth => [
    new BoxGeometry(w, h, l).translate(0.07, 1.44 + y + 0.03 * u * z, z + back),
    hex,
  ];
  return sapper(j, DRAB, [
    pot(j, false),
    gun(0.16, 0.28, 0.04, 0.09, 0x523722, -0.04),
    gun(0.48, 0.42, 0.036, 0.05, 0x523722),
    gun(0.76, 0.3, 0.017, 0.017, 0x232425, 0.012),
    gun(0.38, 0.05, 0.022, 0.13, 0x232425, -0.08),
  ]);
};

const charge = () =>
  fuse(
    [],
    [
      ...[0, 1, 2].flatMap((i) =>
        [0, 1].map((k) =>
          box(0.42, 0.24, 0.24, i % 2 ? 0x7d7352 : 0x877b58, {
            x: i * 0.44 - 0.44,
            y: 0.12 + k * 0.25,
            z: 0,
          })
        )
      ),
      box(1.36, 0.03, 0.26, 0x2c2a24, { y: 0.25 }),
      box(0.04, 0.52, 0.27, 0x2c2a24, { x: -0.3, y: 0.25 }),
      box(0.04, 0.52, 0.27, 0x2c2a24, { x: 0.3, y: 0.25 }),
    ]
  );

const cable = () =>
  fuse([
    [
      limb([
        [0, 0.12, 0, 0.017],
        [0.02, -0.5, 0.03, 0.017],
        [-0.06, -1.3, 0.05, 0.017],
        [0.08, -2.2, -0.04, 0.017],
        [-0.02, -3.1, 0.06, 0.017],
      ]),
      0x14120f,
    ],
  ]);

const feed = (side: number) =>
  fuse([
    [
      limb([
        [side * 2.6, 1.95, -2.55, 0.017],
        [side * 2, 1.55, -1.8, 0.017],
        [side * 1.2, 1.5, -0.7, 0.017],
        [side * 0.2, 2.06, 0, 0.017],
      ]),
      0x14120f,
    ],
  ]);

const rivership = () =>
  fuse(
    [],
    [
      profile(
        [
          [-50, 0.4],
          [-51, 3.2],
          [46, 3.2],
          [52, 4.4],
          [48, -1],
          [-48, -1],
        ],
        11,
        0x1f3a4a
      ),
      box(9.4, 1.4, 74, 0x7f8a8c, { y: 3.9, z: 6 }),
      ...Array.from({ length: 9 }, (_, i) =>
        box(9.6, 0.25, 0.5, 0x586265, { y: 4.7, z: -28 + i * 8.4 })
      ),
      box(9, 3.4, 11, 0xd9d8cf, { y: 4.7, z: -42 }),
      box(5.6, 2.5, 4.6, 0xe4e2d8, { y: 7.5, z: -39 }),
      box(5.7, 1.1, 4.7, 0x1c2b33, { y: 7.8, z: -39 }),
      box(6, 0.25, 5, 0xd9d8cf, { y: 8.8, z: -39 }),
      rod(0.09, 6, 0xc9c8bf, { y: 6.6, z: 47 }, 6),
      rod(0.07, 3, 0xc9c8bf, { y: 10.2, z: -39 }, 6),
      ...[-1, 1].map((s) => box(0.12, 1, 96, 0xd2d1c6, { x: s * 5.4, y: 4 })),
      tube(0.5, 0.5, 1.6, 0xb8b6aa, { y: 4.4, z: 46 }),
    ]
  );

const ARMOR = [
  { x: 0.108, z: 0.1535, yaw: Math.PI + 0.36, shots: [7.85, 9.55] },
  { x: 0.08, z: 0.151, yaw: Math.PI + 0.27, shots: [8.45] },
  { x: 0.053, z: 0.149, yaw: Math.PI + 0.17, shots: [8.95] },
];
const HITS: P3[] = [
  [-0.035, 0.0175, -0.2],
  [0.012, 0.0185, -0.176],
  [-0.07, 0.013, -0.215],
  [0.03, 0.024, -0.215],
  [-0.012, 0.018, -0.182],
];

const recoil = (age: number) =>
  age < 0 ? 0 : ramp(0, 0.05, age) * (1 - ramp(0.12, 0.7, age));

const lane = (seed: number, z: number) => {
  const own = (noise(seed * 7.3) - 0.5) * 6;
  const near = Math.exp(-(((z * 1000 - WOUND.z) / 6) ** 2));
  return (own * (1 - near) + (-2.7 + 0.7 * noise(seed)) * near) * M;
};

interface Man {
  ahead: number;
  pace: number;
  seed: number;
  halt?: number;
  rise?: number;
  dive?: boolean;
}
const squad = (
  salt: number,
  ahead: number[],
  halts: Record<number, [halt: number, rise: number, dive: boolean]> = {}
): Man[] =>
  ahead.map((far, i) => ({
    ahead: far,
    pace: 5.5 + 0.9 * noise(i * 3.7 + salt),
    seed: i + salt,
    halt: halts[i]?.[0],
    rise: halts[i]?.[1],
    dive: halts[i]?.[2],
  }));
const RUSH = squad(1, [3.4, 5.2, 8, 10.5, 13, 16, 19, 23, 27, 32], {
  1: [1.5, 9, true],
  3: [0.7, 2.3, false],
  6: [1.9, 9, true],
  10: [2.6, 9, false],
});
const FLANK = squad(
  21,
  [-11, -7.5, -5, -2.4, 0.4, 2.8, 5.6, 9, -15, -19, -23],
  { 2: [1.1, 9, true], 5: [0.5, 1.9, false], 8: [2.2, 9, false] }
);
const LEAPS = squad(
  41,
  [3.2, 0.2, -2.2, -5, -7.6, -10.4, -13, -16.5, -19.5, -23]
);
const CLIMBERS = squad(
  61,
  [9, 6.5, 3, 0.5, -2.5, -5, -8.5, -11, -14.5, -17, -20, -24, -28],
  { 2: [1.6, 9, true], 5: [2.2, 9, false], 8: [3.6, 9, true] }
);

const scene: CineDef = {
  heavy: BOOM,
  shots,
  labels: [
    {
      text: { en: "Ludendorff Bridge", es: "Puente Ludendorff" },
      from: 0.4,
      to: 3.2,
      at: fixed(0, 0.05, 0),
    },
    {
      text: { en: "Peace museum", es: "Museo de la Paz" },
      from: 58.6,
      to: 61.7,
      at: fixed(0, 0.036, 0.165),
    },
  ],
  cues: [
    { at: 0, kind: "river", length: 4.2, level: 0.5, fade: [0.05, 0.3] },
    {
      at: 0,
      kind: "boots",
      length: 4.1,
      level: 0.3,
      distance: 0.7,
      offset: 0.4,
      fade: [0.2, 0.2],
    },
    {
      at: 0,
      kind: "truck",
      length: 4.1,
      level: 0.3,
      distance: 0.8,
      fade: [0.1, 0.2],
    },
    { at: 0.05, kind: "splash", level: 0.2, distance: 0.7, rate: 0.9 },
    {
      at: 0.8,
      kind: "far",
      length: 1.6,
      level: 0.5,
      distance: 0.5,
      fade: [0, 1.1],
    },
    { at: 0.95, kind: "splash", level: 0.25, distance: 0.4, rate: 1.08 },
    {
      at: 1.6,
      kind: "blast",
      length: 1.5,
      level: 0.42,
      distance: 0.9,
      rate: 0.92,
      fade: [0, 1],
    },
    { at: 2.4, kind: "splash", level: 0.3, rate: 0.96 },
    {
      at: 2.45,
      kind: "far",
      length: 1.6,
      level: 0.42,
      distance: 0.7,
      rate: 1.2,
      fade: [0, 0.7],
    },
    {
      at: 3.25,
      kind: "splash",
      length: 1,
      level: 0.31,
      rate: 1.14,
      fade: [0, 0.4],
    },
    { at: KEY, kind: "tunnel", length: 3.5, level: 0.45, fade: [0.05, 0.15] },
    { at: KEY, kind: "key", level: 1 },
    {
      at: DEAD + 0.1,
      kind: "far",
      length: 1.7,
      level: 0.16,
      distance: 1.6,
      rate: 0.85,
      fade: [0, 0.9],
    },
    { at: TANKS, kind: "tank", length: 2.75, level: 0.45, fade: [0.05, 0.2] },
    {
      at: TANKS,
      kind: "river",
      length: 2.7,
      level: 0.3,
      offset: 5,
      fade: [0.05, 0.2],
    },
    { at: 7.86, kind: "gun", level: 1 },
    { at: 8.51, kind: "gun-b", level: 0.6, distance: 0.3 },
    {
      at: 8.95,
      kind: "far",
      length: 1.4,
      level: 0.3,
      distance: 0.6,
      rate: 1.1,
      fade: [0, 0.8],
    },
    { at: 9.07, kind: "gun-d", level: 0.55, distance: 0.3 },
    { at: 9.56, kind: "gun-c", length: 1.4, level: 0.95, fade: [0, 0.6] },
    {
      at: SHELLED,
      kind: "boots",
      length: 2.6,
      level: 0.98,
      offset: 2.6,
      fade: [0.03, 0.15],
    },
    {
      at: SHELLED,
      kind: "wind",
      length: 2.6,
      level: 0.2,
      offset: 3,
      fade: [0.05, 0.1],
    },
    {
      at: 10.36,
      kind: "blast",
      length: 0.4,
      level: 0.34,
      distance: 0.25,
      rate: 1.12,
      fade: [0, 0.3],
    },
    { at: 11.36, kind: "gun-e", level: 0.28 },
    {
      at: 11.36,
      kind: "blast",
      length: 0.4,
      level: 0.35,
      distance: 0.15,
      rate: 0.95,
      fade: [0, 0.3],
    },
    {
      at: 12.09,
      kind: "blast",
      length: 0.4,
      level: 0.42,
      rate: 1.24,
      fade: [0, 0.3],
    },
    {
      at: 12.2,
      kind: "clods",
      length: 0.6,
      level: 0.3,
      offset: 0.4,
      fade: [0.02, 0.3],
    },
    { at: FUSE, kind: "lone", level: 1 },
    {
      at: FUSE,
      kind: "river",
      length: 3.5,
      level: 0.22,
      offset: 2,
      fade: [0.05, 0.1],
    },
    {
      at: 12.68,
      kind: "gunfire",
      length: 0.75,
      level: 0.32,
      distance: 0.7,
      rate: 0.9,
      fade: [0, 0.2],
    },
    {
      at: 13,
      kind: "pings",
      length: 0.9,
      level: 0.5,
      offset: 4.9,
      fade: [0.01, 0.2],
    },
    {
      at: 14.02,
      kind: "gunfire",
      length: 0.45,
      level: 0.24,
      distance: 0.9,
      rate: 1.02,
      offset: 0.3,
      fade: [0.01, 0.15],
    },
    { at: LIT, kind: "fuse", length: 2.6, level: 0.6, fade: [0, 0.3] },
    {
      at: 14.9,
      kind: "pings",
      length: 0.7,
      level: 0.38,
      offset: 9.3,
      fade: [0.01, 0.2],
    },
    { at: BOOM + 0.14, kind: "snap", level: 1.35 },
    { at: BOOM + 0.14, kind: "boom", level: 0.55 },
    {
      at: BOOM + 0.14,
      kind: "blast",
      length: 0.8,
      level: 0.8,
      rate: 0.88,
      fade: [0, 0.6],
    },
    {
      at: BOOM + 0.2,
      kind: "blast-tail",
      length: 5.5,
      level: 0.12,
      fade: [0.1, 2.6],
    },
    { at: BOOM + 0.16, kind: "heave", level: 0.95 },
    {
      at: BOOM + 1.1,
      kind: "clods",
      length: 2.2,
      level: 0.4,
      offset: 0.5,
      fade: [0.1, 0.6],
    },
    {
      at: STANDS,
      kind: "river",
      length: 4.5,
      level: 0.36,
      offset: 6,
      fade: [0.6, 0.2],
    },
    {
      at: 20.3,
      kind: "grass",
      length: 3.55,
      level: 0.75,
      offset: 1,
      fade: [0.15, 0.1],
    },
    { at: STANDS, kind: "plops", level: 0.62, distance: 0.3 },
    { at: RUN, kind: "bursts", level: 0.46 },
    { at: RUN, kind: "dash", length: 10.85, level: 1.1, fade: [0.02, 0.05] },
    { at: RUN, kind: "pings", length: 10.8, level: 0.62, fade: [0.02, 0.1] },
    { at: RUN, kind: "river", length: 10.8, level: 0.16, fade: [0.05, 0.1] },
    {
      at: 27,
      kind: "far",
      length: 2.2,
      level: 0.26,
      distance: 0.9,
      rate: 0.9,
      fade: [0, 1.4],
    },
    { at: UNDER, kind: "wires", level: 1 },
    {
      at: UNDER,
      kind: "river",
      length: 3.3,
      level: 0.5,
      offset: 8,
      fade: [0.05, 0.15],
    },
    {
      at: UNDER,
      kind: "dash",
      length: 3.2,
      level: 0.26,
      distance: 1.7,
      offset: 4.4,
      fade: [0.05, 0.2],
    },
    { at: 39.03, kind: "nades", level: 0.95 },
    {
      at: EAST,
      kind: "boots",
      length: 5,
      level: 0.95,
      offset: 0.6,
      fade: [0.03, 0.15],
    },
    {
      at: EAST,
      kind: "wind",
      length: 5,
      level: 0.18,
      offset: 6,
      fade: [0.05, 0.15],
    },
    {
      at: 37.95,
      kind: "gunfire",
      length: 0.9,
      level: 0.75,
      rate: 1.07,
      fade: [0, 0.2],
    },
    {
      at: 38.6,
      kind: "pings",
      length: 0.8,
      level: 0.5,
      offset: 7.05,
      fade: [0.01, 0.2],
    },
    {
      at: 39.35,
      kind: "clods",
      length: 1.1,
      level: 0.34,
      offset: 1.2,
      fade: [0.03, 0.5],
    },
    {
      at: 40.1,
      kind: "gunfire",
      length: 0.6,
      level: 0.5,
      distance: 0.2,
      rate: 0.94,
      offset: 0.35,
      fade: [0.01, 0.15],
    },
    {
      at: 41.15,
      kind: "clods",
      length: 0.9,
      level: 0.24,
      offset: 2.6,
      fade: [0.03, 0.5],
    },
    { at: NIGHT, kind: "column", level: 0.95 },
    {
      at: SPAN,
      kind: "river",
      length: 3.3,
      level: 0.34,
      offset: 1,
      fade: [0.05, 0.2],
    },
    {
      at: SPAN,
      kind: "fuse",
      length: 1.35,
      level: 0.2,
      rate: 1.2,
      offset: 0.2,
      fade: [0.03, 0.1],
    },
    { at: CRACK - 0.1, kind: "wreck", level: 0.9 },
    {
      at: 48.75,
      kind: "dash",
      length: 1.75,
      level: 0.8,
      offset: 4.4,
      fade: [0.08, 0.1],
    },
    { at: 52.55, kind: "depth", length: 4.4, level: 0.62, fade: [0.02, 2.2] },
    { at: 52.55, kind: "surge", level: 0.6 },
    { at: 52.5, kind: "shore", length: 5.8, level: 0.6, fade: [0.4, 2.4] },
    {
      at: 56.6,
      kind: "river",
      length: 5.4,
      level: 0.8,
      offset: 3,
      fade: [1.3, 1.3],
    },
    {
      at: TODAY,
      kind: "wind",
      length: 4,
      level: 0.16,
      offset: 9,
      fade: [0.5, 1.3],
    },
  ],
  async build(stage) {
    const { env, scene: root, mobile } = stage;
    const valley = await loadValley(valleyUrl);
    const ground = new Ground(stage, valley, mobile ? 240 : 400);
    const pits = Array.from({ length: 34 }, (_, i) => {
      const side = i % 3 ? 1 : -1;
      return [
        (noise(i * 3.1) - 0.5) * 0.5,
        side * (0.17 + 0.2 * noise(i * 5.7 + 2)),
        0.0025 + 0.0035 * noise(i * 7.9),
      ] as const;
    }).filter(
      ([x, z]) =>
        Math.abs(x) > 0.026 && !(z > 0 && x > 0.02 && x < 0.16 && z < 0.21)
    );
    const plots = [
      { x: 0, z: 0, first: 0.0011, pits },
      { x: 0.095, z: 0.158, first: 0.0004, pits },
      { x: 0, z: -0.24, first: 0.0005, bored: true },
      { x: 0.03, z: 0.19, first: 0.0006, today: true },
      { x: -0.26, z: 0.06, first: 0.003, pits },
      { x: -0.13, z: 0.142, first: 0.0005, pits },
    ];
    const floors: Floor[] = [];
    for (const plot of plots) {
      floors.push(ground.add(plot));
      await stage.breathe();
    }
    const PLOT = shots.map(
      ({ at }) =>
        ({
          [KEY]: 2,
          [DEAD]: 2,
          [TANKS]: 1,
          [STANDS]: 5,
          [FALL]: 4,
          [TODAY]: 3,
        })[at] ?? 0
    );
    const lay = floorOf(valley, { x: 0, z: 0 });
    const aboard = [FUSE, RUN, SIDE, GAP, NIGHT, SPAN];
    scene.floor = (x, z, t) => {
      const index = shotIndex(shots, t);
      const land = Math.max(0, floors[PLOT[index]!]!(x, z));
      const deck = Math.abs(x) < 0.0055 && aboard.includes(shots[index]!.at);
      return deck ? Math.max(land, D) : land;
    };

    const bridge = await createBridge(stage);
    const metres = (mesh: Mesh, y = D, z = 0) => {
      mesh.scale.setScalar(M);
      mesh.position.set(0, y, z * M);
      root.add(mesh);
      return mesh;
    };
    const vault = metres(
      insideOut(clad(stage, lining(84), "masonry")),
      D,
      PORTAL
    );
    const tracks = [
      metres(clad(stage, rails(END, 520, true), "iron")),
      metres(clad(stage, rails(-316, -END, true), "iron")),
    ];
    await stage.breathe();

    const homes: Spot[][] = [[], [], [], []];
    const villas: Spot[][] = [[], [], []];
    const open = (x: number, z: number) =>
      Math.hypot(x + 0.13, z - 0.142) > 0.03 &&
      Math.abs(x) > 0.032 &&
      valley.river(x, z) < -0.022 &&
      !(x > -0.02 && x < 0.2 && z > 0.12 && z < 0.27);
    for (let i = -64; i < 60; i++)
      for (let j = -34; j < 34; j++) {
        const n = i * 71.3 + j * 13.7;
        const x = i * 0.024 + (noise(n) - 0.5) * 0.01;
        const z = j * 0.027 + (noise(n + 1) - 0.5) * 0.009;
        if (valley.cover(x, z) > -0.12 || !open(x, z)) continue;
        if (noise(n + 2) > (z > 0 ? 0.62 : 0.7)) continue;
        const y = lay(x, z);
        const yaw =
          Math.round(noise(n + 3) * 3) * (Math.PI / 2) +
          0.35 +
          0.24 * (noise(n + 4) - 0.5);
        const spot: Spot = [x, y, z, yaw, 1, 0.75 + 0.45 * noise(n + 5)];
        if (Math.hypot(x, z) < 0.42)
          villas[Math.floor(noise(n + 6) * 5) % 3]!.push(spot);
        else homes[Math.floor(noise(n + 6) * 4) % 4]!.push(spot);
      }
    const town = [
      ...homes.map((spots, k) => scatter(stage, hut(k * 5 + 2), spots)),
      ...villas.map((spots, k) =>
        scatter(stage, house(k * 3 + 1, false), spots)
      ),
    ];
    await stage.breathe();
    const churches = scatter(stage, steeple(), [
      [-0.62, lay(-0.62, 0.27), 0.27, 0.5, 1.15, 1],
      [-0.31, lay(-0.31, -0.3), -0.3, 2.2, 1, 0.9],
    ]);

    const bare: Spot[][] = [[], []];
    const near: Spot[][] = [[], []];
    const regions: [number, number, number, number, number][] = [
      [-0.1, 1.3, -1.0, -0.14, mobile ? 520 : 1100],
      [-2.0, -0.7, 0.32, 1.3, mobile ? 220 : 460],
    ];
    let salt = 0;
    for (const [x0, x1, z0, z1, want] of regions) {
      let got = 0;
      for (let i = 0; i < want * 14 && got < want; i++) {
        salt += 1.317;
        const x = x0 + (x1 - x0) * noise(salt);
        const z = z0 + (z1 - z0) * noise(salt + 0.41);
        const y = lay(x, z);
        if (y < 0.022 || valley.cover(x, z) < 0.5 * noise(salt + 0.83) - 0.02)
          continue;
        const slope =
          Math.hypot(lay(x + 0.008, z) - y, lay(x, z + 0.008) - y) / 0.008;
        if (slope > 1.25 || (Math.abs(x) < 0.03 && z > -0.32)) continue;
        got++;
        bare[got % 2]!.push([
          x,
          y,
          z,
          noise(salt + 0.2) * 6.28,
          0.8 + 0.5 * noise(salt + 0.6),
          0.7 + 0.6 * noise(salt + 0.7),
        ]);
      }
    }
    for (let i = 0; i < 260; i++) {
      const x = -0.55 + 1.1 * noise(i * 2.3 + 0.7);
      const z = (i % 3 ? 1 : -1) * (0.13 + 0.24 * noise(i * 3.9 + 0.2));
      if (!open(x, z) || lay(x, z) > 0.07) continue;
      if (z > 0 && x > 0.02 && x < 0.24 && z < 0.3) continue;
      near[i % 2]!.push([
        x,
        lay(x, z) - 0.0002,
        z,
        i,
        0.6 + 0.6 * noise(i * 1.9),
        0.8 + 0.4 * noise(i * 4.1),
      ]);
    }
    const woods = [
      ...bare.map((spots, k) =>
        scatter(stage, copse(k + 1, false), spots, false)
      ),
      ...near.map((spots, k) => scatter(stage, winterTree(k * 2 + 3), spots)),
    ];
    await stage.breathe();
    const leaves = [
      ...bare.map((spots, k) =>
        scatter(stage, copse(k + 1, true), spots, false)
      ),
      ...near.map((spots, k) => scatter(stage, leafTree(k + 2), spots)),
    ];
    await stage.breathe();

    const hidden: Object3D[] = [...woods.slice(2), ...leaves.slice(2)];
    const wash = new Wash();
    const mirror = new Mirror(stage, hidden);
    const ocean = new Ocean(stage, wash, mirror, {
      deep: 0x2b3228,
      crest: 0x5c6450,
      height: 0.06,
      wind: 300,
      foam: 0.05,
    });
    root.add(ocean.mesh);
    hidden.push(ocean.mesh);
    const fx = new Fx(stage, mobile ? 1500 : 2800);
    await stage.breathe();

    const gis = new Squad(
      stage,
      [
        { arms: "port", kit: GI },
        { arms: "up", kit: GI },
        { arms: "free", kit: GI },
        { arms: "slung", kit: GI },
      ],
      [8, 14, 20]
    );
    await stage.breathe();
    const germans = new Squad(
      stage,
      [
        { arms: "slung", kit: LANDSER },
        { arms: "free", kit: LANDSER },
        { arms: "slung", coat: true, kit: LANDSER },
      ],
      [8, 40, 120],
      [0.016, 0.06],
      true
    );
    await stage.breathe();
    const folk = [
      { shirt: 0x3b3531, trousers: 0x2b2826, coat: true, hat: "brim" as const },
      { shirt: 0x5a4a3f, trousers: 0x463a33, skirt: true, hair: 0x4b3a2a },
      { shirt: 0x474d52, trousers: 0x33363a, coat: true, hat: "cap" as const },
      { shirt: 0x64514a, trousers: 0x3a3330, skirt: true, hair: 0x9a8f80 },
      { shirt: 0x9a3f33, trousers: 0x2c3a52, hair: 0x4a3424 },
      { shirt: 0x3f6480, trousers: 0x5a5648, hair: 0x2c2118 },
    ].map((kit) => new Crowd(stage, person(kit), 8));
    await stage.breathe();
    const hulls = new Herd(stage, pershingHull(), 3);
    const turrets = new Herd(stage, pershingTurret(), 3);
    const guns = new Herd(stage, pershingGun(), 3);
    const shermans = new Herd(stage, sherman(), 9);
    await stage.breathe();
    const lorries = new Herd(stage, greyed(truck(), 0x4a504d), 9);
    const boards = new Herd(stage, loosePlank(), 120);
    const captain = new Morph(stage, keyman(0), keyman(1));
    const corporal = new Morph(stage, lighter(0), lighter(1));
    const snipper = new Morph(stage, cutter(0), cutter(1));
    const gunner = new Morph(stage, shooter(0), shooter(1));
    await stage.breathe();
    const boxAt = atBox(0, 0, 0);
    const box0 = prop(stage, blaster(), ...boxAt, BENT);
    const key0 = prop(stage, winder(), ...boxAt, BENT);
    const right = prop(stage, turning(), ...boxAt, BENT);
    await stage.breathe();
    const left = prop(stage, bracing(), ...boxAt, BENT);
    const cuffs = [2, 5].map((seed) =>
      prop(stage, sleeve(seed, 0x565b4e), 0, 0, 0)
    );
    await stage.breathe();
    const charges = new Herd(stage, charge(), 4);
    const wires = new Herd(stage, cable(), 3);
    const stage0 = prop(
      stage,
      fuse(
        [],
        [
          box(7.6, 0.06, 0.3, 0x6b5b45, { z: -0.17 }),
          box(7.6, 0.06, 0.3, 0x75654d, { z: 0.17 }),
          ...[-3.4, 3.4].map((x) => rod(0.02, 3, 0x2c2d2a, { x, y: 1.5 }, 5)),
        ]
      ),
      0,
      0,
      0
    );
    const feeds = [1, -1].map((s) => prop(stage, feed(s), 0, 0, 0));
    const heavy = prop(
      stage,
      fuse([
        [
          limb([
            [0, 0.1, 0, 0.034],
            [0.02, -0.7, 0.02, 0.034],
            [-0.01, -1.4, 0, 0.034],
            [0, -2.1, 0, 0.034],
          ]),
          0x14120f,
        ],
      ]),
      0,
      0,
      0
    );
    const ship = new Herd(stage, rivership(), 1);

    const glows = Array.from({ length: 22 }, () => {
      const mesh = new Mesh(
        new SphereGeometry(0.00005, 8, 6),
        new MeshBasicMaterial({ color: 0xffc37a })
      );
      mesh.material.color.multiplyScalar(5);
      mesh.visible = false;
      root.add(mesh);
      return mesh;
    });
    const lamps = Array.from({ length: 3 }, () => {
      const light = new PointLight(0xffb866, 0, 0.012, 2);
      root.add(light);
      return light;
    });

    const span = (from: number, to: number): Window => [from, to];
    const over = span(OPEN, KEY);
    for (const [x, z, s] of [
      [-0.12, -0.24, 0.9],
      [0.34, -0.26, 0.8],
      [-0.36, -0.36, 0.7],
    ] as const)
      fx.blaze([x, lay(x, z), z], over[0], over[1], s, {
        tone: 0.12,
        flames: 0.35,
        every: 0.6,
        life: 26,
        lead: 24,
      });
    for (const [at, x, z, s] of [
      [-0.55, -0.05, -0.056, 0.5],
      [-0.15, -0.042, 0.022, 0.4],
      [0.7, -0.021, -0.034, 0.32],
      [1.35, -0.024, 0.012, 0.26],
      [1.75, 0.035, -0.02, 0.5],
      [2.3, -0.016, -0.062, 0.26],
      [2.75, 0.03, -0.05, 0.42],
      [3.2, -0.0175, -0.034, 0.16],
      [3.55, 0.028, -0.024, 0.34],
    ] as const)
      fx.splash(at, [x, 0, z], s, over);
    for (const [at, x, z, s] of [
      [0.45, -0.05, -0.17, 0.75],
      [1.15, 0.045, -0.18, 0.7],
      [1.95, -0.028, -0.19, 0.6],
      [2.95, 0.03, -0.17, 0.6],
    ] as const)
      fx.bomb(at, [x, lay(x, z), z], s, {
        tone: 0.16,
        smoke: 0.7,
        glare: 0.4,
        window: over,
      });

    const phosphor = (
      at: number,
      hit: P3,
      window: Window,
      s = 1,
      count = 34
    ) => {
      fx.flash(at, hit, 0.8 * s, 0.14);
      for (let n = 0; n < count; n++) {
        const a = noise(n * 2.9 + at) * 6.28;
        const u = noise(n * 4.7 + at);
        const streak = n > count * 0.6;
        fx.add({
          kind: 0,
          birth: at + (streak ? 0 : 0.02 * n * u),
          life: streak ? 1.5 + u : 7 + 5 * u,
          x: hit[0],
          y: hit[1],
          z: hit[2],
          vx: Math.cos(a) * (streak ? 0.044 : 0.014) * (0.4 + u) * s,
          vy: (streak ? 0.036 : 0.012) * (0.3 + noise(n + at)) * s,
          vz: Math.sin(a) * (streak ? 0.044 : 0.014) * (0.4 + u) * s,
          drag: streak ? 1.5 : 1.3,
          rise: 0.0022,
          size: (streak ? 0.0028 : 0.0052) * s,
          grow: (streak ? 0.0042 : 0.013) * s,
          tone: 1.4,
          alpha: streak ? 0.4 : 0.8,
          from: window[0],
          to: window[1],
        });
      }
    };
    const spark = (at: number, p: P3, window: Window, count = 5) => {
      fx.flash(at, p, 0.018, 0.07);
      for (let n = 0; n < count; n++)
        fx.add({
          kind: 3,
          birth: at,
          life: 0.35 + 0.3 * noise(n + at),
          x: p[0],
          y: p[1],
          z: p[2],
          vx: (noise(n * 3 + at) - 0.5) * 0.009,
          vy: (noise(n * 5 + at) - 0.2) * 0.006,
          vz: (noise(n * 7 + at) - 0.3) * 0.009,
          drag: 1,
          fall: 1,
          drift: 0,
          size: 0.000016,
          grow: 0,
          heat: 1,
          cool: 1.2,
          from: window[0],
          to: window[1],
        });
    };
    const chips = (at: number, x: number, z: number, window: Window) => {
      for (let n = 0; n < 4; n++)
        fx.add({
          kind: 0,
          birth: at,
          life: 0.7 + 0.5 * noise(n + at),
          x,
          y: D + 0.00004,
          z,
          vx: (noise(n * 3 + at) - 0.5) * 0.0014,
          vy: 0.0014 + 0.0016 * noise(n * 5 + at),
          vz: 0.0004 + 0.001 * noise(n * 7 + at),
          drag: 2.4,
          size: 0.00007,
          grow: 0.00042,
          tone: 0.42,
          alpha: 0.6,
          from: window[0],
          to: window[1],
        });
    };

    ARMOR.forEach((tank, i) => {
      const y = floors[2]!(tank.x, tank.z);
      tank.shots.forEach((at, k) => {
        const hit = HITS[(i + k * 3) % HITS.length]!;
        const sin = Math.sin(tank.yaw);
        const cos = Math.cos(tank.yaw);
        const from: P3 = [
          tank.x + sin * MUZZLE[2] * M,
          y + (MUZZLE[1] + 0.35) * M,
          tank.z + cos * MUZZLE[2] * M,
        ];
        const window = span(TANKS, SHELLED);
        fx.flash(at, from, 0.27, 0.1);
        for (let n = 0; n < 16; n++) {
          const u = noise(n * 3.1 + at);
          const v = noise(n * 5.3 + at) - 0.5;
          const w = noise(n * 7.7 + at) - 0.5;
          const push = n < 8 ? 0.016 * u + 0.004 : 0.003;
          const side = n < 8 ? 0.012 : 0.03;
          fx.add({
            kind: 0,
            birth: at + 0.01,
            life: 1.6 + 1.6 * u,
            x: from[0],
            y: from[1] - (n < 8 ? 0 : 0.0012),
            z: from[2],
            vx: sin * push + cos * v * side,
            vy: 0.002 + w * 0.006,
            vz: cos * push - sin * v * side,
            drag: 2.6,
            size: 0.0009,
            grow: 0.0032,
            heat: n < 3 ? 0.5 : 0,
            cool: 0.12,
            tone: n < 8 ? 0.75 : 0.5,
            alpha: 0.55,
            from: window[0],
            to: window[1],
          });
        }
        fx.tracer(at, from, hit, 0.72, window, { life: 0.42, size: 0.0002 });
        phosphor(at + 0.42, hit, window);
      });
    });
    const shelled = span(SHELLED, FUSE);
    for (const [at, x, y, z, k] of [
      [9.4, 0.024, D + 0.001, -0.166, 0.5],
      [10.3, -0.0155, D + 0.0002, -0.1815, 0.3],
      [11.3, 0.0125, D + 0.0002, -0.1835, 0.26],
      [12.05, -0.0085, D + 0.0002, -0.1895, 0.2],
    ] as const)
      phosphor(at, [x, y, z], shelled, k, 40);
    for (const [x, y, z] of HITS.slice(0, 3))
      fx.blaze([x, y, z], RUN, UNDER, 0.55, {
        tone: 0.9,
        flames: 0,
        every: 0.5,
        life: 16,
        lead: 14,
      });

    const near0 = span(FUSE, BLAST);
    for (let i = 0; i < 26; i++) {
      const at = FUSE + 0.05 + i * 0.127 + 0.05 * noise(i);
      const x = (noise(i * 3.3) - 0.5) * 0.0055;
      const y = D + (0.4 + 2.6 * noise(i * 5.9)) * M;
      fx.tracer(at, [x * 0.5, y + 0.0003, -0.02], [x, y, -0.09], 0.62, near0, {
        life: 0.3,
        size: 0.00004,
      });
      if (i % 3 === 0)
        spark(
          at + 0.11,
          [(i % 2 ? 1 : -1) * 0.0044, y, -0.075 - 0.009 * noise(i * 7)],
          near0
        );
      if (i % 3 === 1)
        chips(
          at + 0.1,
          (noise(i * 4.1) - 0.5) * 0.005,
          -0.0755 - 0.006 * noise(i * 2.7),
          near0
        );
    }
    for (let i = 0; i < 110; i++)
      fx.add({
        kind: 0,
        birth: LIT + i * 0.018,
        life: 0.9,
        x: 0.0012,
        y: D + 0.00022,
        z: -0.0757,
        vx: (noise(i) - 0.5) * 0.0006,
        vy: 0.0005 + 0.0005 * noise(i * 3),
        vz: (noise(i * 5) - 0.5) * 0.0006,
        drag: 1,
        size: 0.00004,
        grow: 0.00035,
        heat: 0,
        cool: 5,
        tone: 0.9,
        alpha: 0.32,
        from: near0[0],
        to: near0[1],
      });

    const after = span(BLAST, RUN);
    const early = span(BLAST, STANDS);
    const late = span(STANDS, RUN);
    phosphor(BLAST - 2, [-0.045, 0.0165, -0.19], after, 0.7, 26);
    const seat: P3 = [0.0035, 0.0135, WOUND.z * M];
    fx.bomb(BOOM, seat, 1.05, {
      tone: 0.05,
      smoke: 1.2,
      glare: 0.55,
      grit: 0.35,
      window: early,
    });
    fx.bomb(BOOM - 0.9, [0.002, 0.0155, WOUND.z * M], 0.95, {
      tone: 0.09,
      smoke: 0.75,
      glare: 0,
      grit: 0,
      window: late,
    });
    fx.bomb(BOOM + 0.06, [-0.003, 0.012, WOUND.z * M - 0.005], 0.75, {
      tone: 0.08,
      smoke: 1.2,
      window: early,
    });
    fx.debris(BOOM, seat, 0.9, 120, after, 0.34);
    fx.splash(BOOM + 0.1, [0.004, 0, -0.07], 0.55, after);
    for (let n = 0; n < 40; n++) {
      const a = noise(n * 4.3) * 6.28;
      fx.add({
        kind: 0,
        birth: BOOM + THUD + 0.05 * noise(n),
        life: 1.6 + noise(n * 3),
        x: 0.0045 * Math.cos(a),
        y: 0.0122,
        z: -PIER * M + 0.0025 * Math.sin(a),
        vx: Math.cos(a) * 0.012,
        vy: 0.001,
        vz: Math.sin(a) * 0.012,
        drag: 2.6,
        size: 0.0008,
        grow: 0.0042,
        tone: 0.5,
        alpha: 0.5,
        from: after[0],
        to: after[1],
      });
    }
    for (let n = 0; n < 120; n++) {
      const a = noise(n * 2.3) * 6.28;
      const u = noise(n * 4.1);
      const down = n % 3 === 0;
      fx.add({
        kind: 0,
        birth: BOOM + 0.02 + 0.25 * u,
        life: 2.4 + 1.5 * noise(n * 6.1),
        x: seat[0],
        y: seat[1],
        z: seat[2],
        vx: Math.cos(a) * 0.034 * u,
        vy: down ? -0.02 * u : 0.006 + 0.028 * noise(n * 8.3),
        vz: Math.sin(a) * 0.034 * u,
        drag: 1.5,
        rise: 0.0016,
        size: 0.0056,
        grow: 0.013,
        heat: n < 14 ? 0.5 : 0,
        cool: 0.5,
        tone: 0.035 + 0.12 * noise(n * 9.7) ** 2,
        alpha: 0.85,
        from: after[0],
        to: after[1],
      });
    }

    const flying = Array.from({ length: 110 }, (_, i) => {
      const a = noise(i * 3.7) * 6.28;
      const out = 3 + 17 * noise(i * 5.1) ** 1.4;
      const up = 7 + 29 * noise(i * 6.7);
      const x = 1.6 + (noise(i * 8.1) - 0.5) * 6;
      const z = WOUND.z + (noise(i * 9.3) - 0.5) * 11;
      const fall = (up + Math.sqrt(up * up + 2 * 9.8 * DECK)) / 9.8;
      return {
        x,
        z,
        up,
        fall,
        vx: Math.cos(a) * out,
        vz: Math.sin(a) * out,
        spin: (noise(i * 2.9) - 0.5) * 13,
        roll: (noise(i * 4.9) - 0.5) * 11,
        size: 0.7 + 1.1 * noise(i * 7.7),
      };
    });
    flying.forEach((p, i) => {
      if (i % 2 || p.fall > 6) return;
      fx.splash(
        BOOM + p.fall,
        [(p.x + p.vx * p.fall) * M, 0, (p.z + p.vz * p.fall) * M],
        0.1 + 0.08 * noise(i * 3.3),
        after
      );
    });

    const volley = (
      from: number,
      to: number,
      every: number,
      aim: (t: number, i: number) => P3
    ) => {
      const window = span(from, to);
      let i = 0;
      for (
        let t = from - 0.25;
        t < to;
        t += every * (0.6 + 0.8 * noise(i * 1.7 + from))
      ) {
        i++;
        const burst = Math.floor(i / 7);
        if (noise(burst * 5.1 + from) < 0.24) continue;
        const muzzle: P3 = [(burst % 2 ? 1 : -1) * 0.0088, D + 0.0098, -0.1632];
        const to3 = aim(t, i);
        const away = Math.hypot(
          to3[0] - muzzle[0],
          to3[1] - muzzle[1],
          to3[2] - muzzle[2]
        );
        fx.tracer(t, muzzle, to3, 0.42, window, {
          life: away / 0.4,
          size: 0.000062,
        });
        if (i % 2) fx.flash(t, muzzle, 0.04, 0.05);
        if (to3[1] < D + 0.0003) chips(t + away / 0.41, to3[0], to3[2], window);
        else if (Math.abs(to3[0]) > 0.0043) spark(t + away / 0.41, to3, window);
      }
    };
    const aimed = (z: (t: number) => number, spread: number) => {
      return (t: number, i: number): P3 => {
        const at = z(t) + (noise(i * 5.7 + t) - 0.5) * spread;
        const k = i % 3;
        const side = noise(i * 3.1 + t) < 0.5 ? 1 : -1;
        return [
          k === 0 ? side * 0.0047 : (noise(i * 7.3 + t) - 0.5) * 0.0068,
          k === 1 ? D + 0.0001 : D + (0.7 + 2.4 * noise(i * 4.3 + t)) * M,
          at,
        ];
      };
    };
    volley(
      RUN,
      SIDE,
      0.066,
      aimed((t) => -0.04 - 0.0052 * (t - RUN), 0.022)
    );
    volley(
      SIDE,
      GAP,
      0.06,
      aimed((t) => -0.0465 - 0.0054 * (t - SIDE), 0.014)
    );
    volley(
      GAP,
      UNDER,
      0.07,
      aimed(() => -0.069, 0.016)
    );
    fx.blaze([0.0045, 0.0128, WOUND.z * M - 0.001], RUN, GAP, 0.09, {
      tone: 0.3,
      flames: 0.6,
      every: 0.14,
      life: 7,
      lead: 8,
      spread: 0.02,
    });
    fx.blaze([0.0052, 0.0125, WOUND.z * M + 0.001], GAP, UNDER, 0.03, {
      tone: 0.4,
      flames: 0.5,
      every: 0.12,
      life: 3,
      lead: 4,
      spread: 0.03,
    });

    const below = span(UNDER, EAST);
    for (let i = 0; i < 13; i++) {
      const at = UNDER + 0.15 + i * 0.24 + 0.1 * noise(i);
      const to3: P3 = [
        (noise(i * 3.3) - 0.5) * 0.007,
        D - (1.3 + 1.6 * noise(i * 5.1)) * M,
        -0.0325 - 0.002 * noise(i),
      ];
      fx.tracer(at, [0.012, D - 0.006, -0.16], to3, 0.42, below, {
        life: 0.3,
        size: 0.00005,
      });
      if (i % 2) spark(at + 0.305, to3, below, 7);
    }
    for (const at of CARBINE) {
      const [x, y, z] = [HEAVY[0], D - 2.11 * M, HEAVY[1]];
      fx.flash(at, [x - 0.00048, y, z - 0.0001], 0.022, 0.06);
      spark(at + 0.02, [x, y, z], below, 9);
    }

    const gate = span(EAST, NIGHT);
    for (let i = 0; i < 90; i++) {
      const u = noise(i * 3.3);
      fx.add({
        kind: 0,
        birth: EAST - 5 + i * 0.105,
        life: 6 + 3 * u,
        x: (noise(i * 5.1) - 0.5) * 0.009,
        y: D + 0.0004,
        z: -0.153 + (noise(i * 7.9) - 0.5) * 0.008,
        vx: (noise(i * 2.1) - 0.5) * 0.0016,
        vy: 0.0007 + 0.0012 * noise(i * 6.1),
        vz: 0.0006,
        drag: 0.3,
        rise: 0.0002,
        size: 0.0013,
        grow: 0.0013,
        tone: 0.75,
        alpha: 0.42,
        from: gate[0],
        to: gate[1],
      });
    }
    for (let i = 0; i < 24; i++) {
      const at = EAST + 0.1 + i * 0.19 + 0.08 * noise(i);
      const from: P3 = [
        (noise(i * 3) - 0.5) * 0.016,
        D + (1.4 + 1.6 * noise(i * 9)) * M,
        -0.09,
      ];
      const to3: P3 = [
        i % 3 ? (i % 2 ? 1 : -1) * 0.0066 : (noise(i * 5) - 0.5) * 0.012,
        D + (3 + 7 * noise(i * 7)) * M,
        -0.1615,
      ];
      fx.tracer(at, from, to3, 0.42, gate, {
        life: i % 3 ? 0.172 : 0.3,
        size: 0.00006,
      });
      if (i % 3) spark(at + 0.172, to3, gate, 7);
    }
    for (const [at, x, y, s] of [
      [39.1, 0.0094, D + 0.0088, 1],
      [40.9, -0.0094, D + 0.0082, 0.8],
    ] as const) {
      fx.flash(at, [x, y, -0.1712], 0.32 * s, 0.16);
      fx.debris(at, [x, y, -0.1712], 0.06 * s, 30, gate, 0.5);
      for (let n = 0; n < 34; n++)
        fx.add({
          kind: 0,
          birth: at + 0.02 * n * noise(n + at),
          life: 2.6 + 2 * noise(n * 3 + at),
          x,
          y: y + (noise(n * 5) - 0.5) * 0.001,
          z: -0.1712,
          vx: (noise(n * 7 + at) - 0.5) * 0.008,
          vy: 0.001 + 0.003 * noise(n * 11),
          vz: -0.002 - 0.012 * noise(n * 13 + at),
          drag: 2.2,
          rise: 0.0008,
          size: 0.0006,
          grow: 0.0032,
          heat: n < 6 ? 0.8 : 0,
          cool: 0.3,
          tone: 0.14 + 0.2 * noise(n * 17),
          alpha: 0.8,
          from: gate[0],
          to: gate[1],
        });
    }

    const work = span(SPAN, PLUNGE);
    for (const [x, z] of [
      [-0.0033, 0.1165],
      [0.0036, 0.1105],
    ] as const)
      for (let i = 0; i < 90; i++)
        fx.add({
          kind: 3,
          birth: SPAN - 0.3 + i * 0.0165,
          life: 0.4 + 0.3 * noise(i),
          x,
          y: D + 0.0009,
          z,
          vx: (noise(i * 3) - 0.5) * 0.004,
          vy: 0.0022 * noise(i * 5),
          vz: (noise(i * 7) - 0.5) * 0.004,
          drag: 0.6,
          fall: 1,
          drift: 0,
          size: 0.000014,
          grow: 0,
          heat: 1,
          cool: 1.4,
          from: work[0],
          to: work[1],
        });
    for (let i = 0; i < 46; i++) {
      const at = CRACK - 0.25 + 1.9 * noise(i * 3.7);
      const p: P3 = [
        (i % 2 ? 1 : -1) * 0.0047,
        D + (1 + 6 * noise(i * 5.3)) * M,
        0.112 - 0.06 * noise(i * 7.1),
      ];
      if (i % 3 === 0) spark(at, p, work, 6);
      fx.add({
        kind: 0,
        birth: at,
        life: 2 + noise(i),
        x: p[0],
        y: p[1],
        z: p[2],
        vx: (noise(i * 3) - 0.5) * 0.002,
        vy: -0.0012,
        vz: (noise(i * 9) - 0.5) * 0.002,
        drag: 1.4,
        size: 0.0002,
        grow: 0.0013,
        tone: 0.55,
        alpha: 0.42,
        from: work[0],
        to: work[1],
      });
    }

    const ruin = (crack: number, window: Window, detail: number) => {
      const land = crack + DROP;
      for (let i = 0; i < 26; i++) {
        const u = i / 25;
        fx.splash(
          land + 0.5 * Math.abs(noise(i * 3.1) - 0.4),
          [(noise(i) - 0.7) * 0.02, 0, (-PIER + 2 * PIER * u) * M],
          0.13 + 0.1 * noise(i * 5),
          window
        );
      }
      for (const s of [-1, 1])
        for (let i = 0; i < 12; i++)
          fx.splash(
            crack + 2.2 + 0.09 * i,
            [(noise(i * 2 + s) - 0.5) * 0.008, 0, s * (PIER + 4 + i * 3.4) * M],
            0.07 + 0.07 * noise(i * 3 + s),
            window
          );
      for (let i = 0; i < 230; i++) {
        const side = i % 5 === 0;
        const u = noise(i * 3.3);
        const wide = noise(i * 6.7) - 0.5;
        const z = side
          ? (i % 2 ? 1 : -1) * (PIER + 40 * noise(i * 4.9))
          : (noise(i * 4.9) - 0.5) * 2 * PIER;
        const force = side ? 0.6 : 1;
        fx.add({
          kind: 0,
          birth: (side ? crack + 2.4 : land - 0.12) + 0.7 * u * u,
          life: 2.6 + 2.6 * noise(i * 8.7),
          x: -0.005 + wide * 0.012,
          y: 0.0004,
          z: z * M,
          vx: (wide * 0.022 - 0.004) * force,
          vy: (0.006 + 0.026 * noise(i * 2.7) ** 1.6) * force,
          vz: (noise(i * 9.1) - 0.5) * 0.01,
          drag: 1.1,
          fall: 0.42,
          size: 0.0026 * detail,
          grow: 0.0062 * detail,
          tone: 1.3,
          alpha: 0.5,
          from: window[0],
          to: window[1],
        });
      }
      for (let i = 0; i < 110; i++) {
        const pier = i % 2 ? 1 : -1;
        const u = noise(i * 3.7);
        fx.add({
          kind: 0,
          birth: crack + 0.1 + 2.1 * u,
          life: 4 + 3 * noise(i * 2.9),
          x: (noise(i * 5.3) - 0.5) * 0.014,
          y: (6 + 9 * noise(i * 6.1)) * M,
          z: pier * (PIER + (noise(i * 7.1) - 0.5) * 12) * M,
          vx: (noise(i * 8.3) - 0.5) * 0.008,
          vy: 0.002 * noise(i * 9.1),
          vz: (noise(i * 4.3) - 0.5) * 0.008,
          drag: 0.7,
          rise: 0.0008,
          size: 0.0022 * detail,
          grow: 0.0034 * detail,
          tone: 0.62,
          alpha: 0.5,
          from: window[0],
          to: window[1],
        });
      }
    };
    ruin(CRACK_NEAR, span(PLUNGE, FALL), 0.8);
    ruin(CRACK_WIDE, span(FALL, TODAY), 1);

    const eye = new Vector3();
    const look = new Vector3();
    const drop = (group: typeof bridge.west, z: number, angle: number) => {
      group.rotation.x = angle;
      group.position.set(0, z * Math.sin(angle), z * (1 - Math.cos(angle)));
    };
    let sag = 0;
    const collapse = (t: number) => {
      const crack = crackAt(t);
      const c = (t - crack) * (t < PLUNGE ? 1.25 : 1);
      const creep = ramp(0, 0.95, c);
      const free = Math.max(0, c - 0.75);
      const deep = Math.min(4.9 * free * free, 19.5);
      const settle = 4.2 * ramp(DROP - 0.05, DROP + 2.6, c);
      const roll =
        0.06 * creep + 0.62 * ramp(0.7, 2.95, c) + 0.3 * ramp(2.7, 5.4, c);
      bridge.mid.position.set(
        c > 0 ? -7 * ramp(0.7, 3.2, c) : 0,
        c > 0 ? -(0.5 * creep + deep + settle) : 0,
        0
      );
      bridge.mid.rotation.set(
        0.115 * ramp(0.4, 1.9, c) - 0.075 * ramp(2.1, 3.3, c),
        0.03 * ramp(1, 4, c),
        c > 0 ? roll : 0
      );
      const slide = (from: number) =>
        0.225 * ramp(from, from + 1.7, c) ** 1.5 - 0.012 * ramp(2.4, 2.7, c);
      sag = c > 0 ? Math.max(0, slide(0.95)) * (t < PLUNGE ? 0.36 : 1) : 0;
      drop(bridge.west, END, -sag);
      drop(bridge.east, -END, c > 0 ? Math.max(0, slide(0.75)) : 0);
    };

    return (t) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      const is = (at: number) => shot.at === at;
      const today = is(TODAY);
      const night = is(NIGHT);
      const blown = is(BLAST) || is(STANDS);
      const bored = is(KEY) || is(DEAD);
      const floor = floors[PLOT[index]!]!;
      eye.set(
        track(shot.eye, 1, t),
        track(shot.eye, 2, t),
        track(shot.eye, 3, t)
      );
      look.set(
        track(shot.look, 1, t),
        track(shot.look, 2, t),
        track(shot.look, 3, t)
      );
      env.uTime.value = t;

      stage.mood(
        today
          ? SPRING
          : night
            ? DARKNESS
            : t >= SPAN
              ? GREY
              : is(OPEN)
                ? DAY
                : is(UNDER) || is(SIDE)
                  ? SIDE_LIGHT
                  : SMOKY,
        is(OPEN) ? 0.6 : is(FALL) || today ? 0.5 : 0.24
      );
      stage.exposure = night
        ? 2.9
        : bored
          ? 1.6
          : is(UNDER)
            ? 1.9
            : is(EAST)
              ? 2.05
              : is(SHELLED) || is(SPAN)
                ? 1.8
                : is(FALL) || is(PLUNGE)
                  ? 1.75
                  : is(TANKS) || is(STANDS)
                    ? 1.65
                    : is(KEY)
                      ? 2
                      : 1.55;
      stage.ambient.intensity = night
        ? 1.5
        : bored
          ? 0.6
          : is(UNDER) || is(EAST) || is(SHELLED)
            ? 2.4
            : is(TANKS) || is(SIDE) || is(SPAN)
              ? 1.8
              : 1.35;
      env.uCover.value = today ? 0.24 : night ? 0.55 : t >= SPAN ? 0.62 : 0.5;
      const gunfire = night
        ? 2.6 *
          (Math.exp(-(((t - 43.5) / 0.09) ** 2)) +
            Math.exp(-(((t - 43.75) / 0.07) ** 2)) +
            Math.exp(-(((t - 45.3) / 0.1) ** 2)) +
            0.7 * Math.exp(-(((t - 45.7) / 0.08) ** 2)))
        : 0;
      const boom = blown && t > BOOM ? 0.9 * Math.exp(-(t - BOOM) / 0.13) : 0;
      env.uBurstPos.value.set(
        boom ? 0.003 : 0.5,
        boom ? 0.016 : 0.3,
        boom ? WOUND.z * M : -2.5
      );
      env.uBurstLight.value
        .setRGB(1, 0.72, 0.42)
        .multiplyScalar(boom * 1.1 + gunfire);

      ground.show(PLOT[index]!);
      ground.uniforms.uSpring.value = today ? 1 : 0;
      for (const mesh of woods) mesh.visible = !today && !bored;
      for (const mesh of leaves) mesh.visible = today;
      for (const mesh of [...town, churches]) mesh.visible = !bored;
      vault.visible = bored;
      tracks[0]!.visible = !today && !bored;
      tracks[1]!.visible = !today;
      bridge.root.visible = !today;
      bridge.stone[2]!.visible = bridge.stone[3]!.visible = !today;
      const torn = t >= BOOM + 0.04 && t < NIGHT;
      bridge.whole.visible = !torn;
      bridge.broken.visible = torn;
      collapse(t);
      if (blown && t > BOOM + 0.03) {
        const age = t - BOOM - 0.03;
        const first = Math.max(0, 7.5 * age - 4.9 * age * age);
        const again = age - THUD;
        const bounce =
          again > 0 ? Math.max(0, 2.1 * again - 4.9 * again * again) : 0;
        const heave = first + bounce;
        const ring =
          again > 0 ? 0.12 * Math.exp(-again * 3) * Math.sin(again * 31) : 0;
        drop(bridge.mid, PIER, (heave + ring) / (2 * PIER));
        bridge.mid.rotation.z =
          0.02 * Math.sin(Math.min(1, age / THUD) * Math.PI) +
          0.006 * Math.exp(-age * 2) * Math.sin(age * 13);
        drop(bridge.east, -END, -(heave + ring) / (END - PIER));
      }

      gis.begin([eye.x, eye.y, eye.z]);
      germans.begin([eye.x, eye.y, eye.z]);
      for (const crowd of folk) crowd.begin();
      hulls.begin();
      turrets.begin();
      guns.begin();
      shermans.begin();
      lorries.begin();
      boards.begin();
      charges.begin();
      wires.begin();
      ship.begin();
      wash.begin();
      const lit: [P3, number][] = [];
      const bulbs: P3[] = [];

      if (is(OPEN)) {
        for (let i = 0; i < 216; i++) {
          const side = i % 2 ? 1 : -1;
          const pace = 3.1 + 0.9 * noise(i * 4.7);
          const u =
            (((i * 1.64 + pace * t + 1.3 * noise(i * 3.3)) % 354) + 354) % 354;
          if (noise(i * 9.1) < 0.1) continue;
          germans.put(
            (side * 2.7 + 1.5 * (noise(i * 5.7) - 0.5)) * M,
            D,
            (190 - u) * M,
            Math.PI + 0.1 * (noise(i) - 0.5),
            i,
            { stride: 0.85, phase: t * 8 + i * 1.9, stoop: 0.3 }
          );
        }
        for (let i = 0; i < 9; i++) {
          const z = 180 - ((i * 38.5 + 4.2 * t) % 348);
          lorries.put(0.1 * M, D + 0.0001, z * M, Math.PI);
        }
      }

      if (is(SHELLED)) {
        const age = t - SHELLED;
        for (let i = 0; i < 34; i++) {
          const pace = 4.8 + 1.2 * noise(i * 3.7);
          const z = -191 + i * 1.5 - pace * age;
          if (z < -230) continue;
          const own = (noise(i * 7.1) - 0.5) * 5.4;
          const x = own + (own > 1.2 ? 3.2 : -1.6) * ramp(-186, -200, z);
          const folks = i % 6 === 2;
          const yaw = Math.PI + 0.24 * (noise(i * 2.3) - 0.5);
          const gait = {
            stride: 1,
            phase: t * 8.8 + i * 2.1,
            stoop: 0.34 + 0.2 * noise(i * 5.9),
          };
          if (folks)
            folk[i % 4]!.put(x * M, D, z * M, yaw, {
              walked: pace * age * M,
              swing: 0.5,
              stoop: 0.12,
            });
          else germans.put(x * M, D, z * M, yaw, i, gait);
        }
      }

      captain.mesh.visible = is(DEAD);
      box0.visible = key0.visible = bored;
      right.visible = left.visible = is(KEY);
      for (const cuff of cuffs) cuff.visible = is(KEY);
      if (is(KEY)) {
        const turn = (at: number, hold: number) =>
          ramp(at, at + 0.11, t) * (1 - ramp(at + hold, at + hold + 0.2, t));
        const wrench = turn(TWISTS[0]!, 0.3) + 1.12 * turn(TWISTS[1]!, 0.55);
        const spin = -0.42 + 0.95 * wrench;
        const strain =
          0.012 * wrench * Math.sin(t * 61) + 0.006 * Math.sin(t * 5.3);
        key0.rotation.y = BENT + spin;
        right.rotation.y = BENT + spin * 0.94 + strain;
        const rest = ramp(5.78, 6, t);
        const jolt = BENT - 0.045 * turn(TWISTS[1]! + 0.05, 0.5);
        box0.rotation.y = left.rotation.y = jolt;
        right.position.y =
          boxAt[1] + (0.0012 * wrench - 0.002 + 0.012 * rest) * M;
        const wrists: [P3, P3][] = [
          [
            [
              -0.004 * Math.cos(spin) - 0.128 * Math.sin(spin),
              0.448 + 0.012 * rest,
              0.004 * Math.sin(spin) - 0.128 * Math.cos(spin),
            ],
            [-0.17, 0.66, -0.52],
          ],
          [
            [0.186, 0.361, -0.153],
            [0.27, 0.56, -0.56],
          ],
        ];
        for (const [i, [hand, elbow]] of wrists.entries()) {
          const cuff = cuffs[i]!;
          cuff.position.set(...atBox(...hand));
          cuff.lookAt(...atBox(...elbow));
        }
      }
      if (bored) {
        const [cx, cy, cz] = inBore(21.6, -1.7);
        captain.mesh.position.set(cx, cy, cz);
        captain.mesh.rotation.y = BENT;
        const twist = (at: number) =>
          0.42 * ramp(at, at + 0.1, t) * (1 - ramp(at + 0.28, at + 0.45, t));
        captain.pose(
          TWISTS.reduce((sum, at) => sum + twist(at), 0) +
            0.9 * ramp(6.8, 7.2, t)
        );
        if (is(DEAD)) box0.rotation.y = BENT;
        if (is(DEAD)) key0.rotation.y = BENT - 0.42 + 0.95 * twist(TWISTS[2]!);
        for (let i = 0; i < 22; i++) {
          const side = i % 2 ? 1 : -1;
          const d = 3 + i * 1.05 + 0.5 * noise(i * 3);
          if (side < 0 && d > 17 && d < 25) continue;
          const [x, y, z] = inBore(d, side * (3.5 + 0.5 * noise(i * 5)));
          folk[i % 4]!.put(x, y, z, -side * 1.3 + 0.8 * (noise(i * 7) - 0.5), {
            stoop: 0.05 + 0.1 * noise(i * 11),
            size: i % 5 === 3 ? 0.68 : 0.94 + 0.08 * noise(i * 13),
          });
        }
        for (let i = 0; i < 9; i++) {
          const d = -34 - i * 5.2 + 4.3 * (t - KEY + 2) + 2 * noise(i * 3.1);
          const s = i % 2 ? 1.1 : -0.35 + 0.4 * noise(i);
          if (d > 34) continue;
          const [x, y, z] = inBore(Math.max(d, 0), s);
          germans.put(x, y, d < 0 ? (PORTAL - d) * M : z, Math.PI + 0.1, i, {
            stride: 0.95,
            phase: t * 8.6 + i * 2.1,
            stoop: 0.3,
          });
        }
        for (const s of [-1.1, -0.2]) {
          const [x, y, z] = inBore(19.6 + s, -2.7 - s * 0.3);
          germans.put(x, y, z, 0.5 - s * 0.4, 0, { stoop: 0.2 });
        }
        if (is(KEY)) lit.push([atBox(0.75, 0.95, 0.1), 0.0011]);
        for (const [d, s] of [
          [is(KEY) ? 19.6 : 21.4, is(KEY) ? -2.3 : -3.6],
          [9, 4],
          [2, -4],
        ] as const) {
          const at = inBore(d, s, 2.35);
          bulbs.push(at);
          lit.push([
            [at[0] + (s < 0 ? 0.0007 : -0.0007), at[1] - 0.0002, at[2]],
            d > 15 ? 0.016 : 0.012,
          ]);
        }
      }

      if (is(TANKS)) {
        ARMOR.forEach((tank) => {
          const y = floor(tank.x, tank.z);
          const sin = Math.sin(tank.yaw);
          const cos = Math.cos(tank.yaw);
          const kick = tank.shots.reduce((sum, at) => sum + recoil(t - at), 0);
          const back = (z: number, by: number, up: number): P3 => [
            tank.x + sin * (z - by) * M,
            y + up * M,
            tank.z + cos * (z - by) * M,
          ];
          hulls.put(...back(0, 0.16 * kick, 0), tank.yaw, -0.012 * kick);
          turrets.put(
            ...back(TURRET[2], 0.16 * kick, TURRET[1]),
            tank.yaw,
            -0.012 * kick
          );
          guns.put(
            ...back(
              TURRET[2] + GUN[2],
              0.16 * kick + 0.42 * kick,
              TURRET[1] + GUN[1]
            ),
            tank.yaw,
            -0.05
          );
        });
        for (let i = 0; i < 8; i++) {
          const go = i % 4 !== 3;
          const x = 0.1145 - i * 0.0042 - 0.0042 * (t - TANKS) * (go ? 1 : 0);
          const z = 0.1592 + 0.0026 * noise(i * 3);
          gis.put(
            x,
            floor(x, z),
            z,
            go ? -Math.PI / 2 - 0.3 : Math.PI + 0.3,
            0,
            {
              stride: go ? 0.8 : 0,
              phase: t * 7 + i,
              stoop: go ? 0.32 : 0.4,
            }
          );
        }
      }

      corporal.mesh.visible = false;
      if (is(FUSE)) {
        const arrive = ARRIVE;
        const leave = LEAVE;
        if (t < arrive) {
          const z = -0.0762 - 0.0056 * (arrive - t);
          const x = 0.0012 - 0.0022 * ramp(0.4, 1.9, arrive - t);
          germans.put(x, D, z, 0.16 * ramp(0.2, 1, arrive - t), 1, {
            stride: 1.05,
            phase: t * 9.4,
            stoop: 0.42 + 0.2 * ramp(0.4, 0, arrive - t),
          });
        } else if (t < leave) {
          corporal.mesh.visible = true;
          corporal.mesh.position.set(0.0012, D, -0.0762);
          corporal.mesh.rotation.y = 0;
          corporal.pose(
            ramp(LIT - 0.2, LIT, t) * (1 - 0.4 * ramp(LIT + 0.1, LIT + 0.4, t))
          );
        } else {
          const age = t - leave;
          germans.put(
            0.0012 - 0.001 * age,
            D,
            -0.0764 - 0.0052 * age,
            Math.PI + 0.1,
            1,
            { stride: 1.05, phase: age * 9.4, stoop: 0.4 }
          );
        }
        if (t > LIT)
          lit.push([
            [0.0012, D + 0.00035, -0.0755],
            0.004 * (0.8 + 0.2 * Math.sin(t * 61)),
          ]);
      }

      if (blown && t > BOOM) {
        const age = t - BOOM;
        for (const [i, p] of flying.entries()) {
          if (age > p.fall) {
            const x = (p.x + p.vx * p.fall) * M;
            const z = (p.z + p.vz * p.fall) * M;
            const bob = age - p.fall;
            boards.put(
              x + 0.0006 * bob,
              0.00003,
              z,
              p.spin * p.fall,
              0,
              0,
              p.size
            );
            continue;
          }
          boards.put(
            (p.x + p.vx * age) * M,
            D + (p.up * age - 4.9 * age * age) * M,
            (p.z + p.vz * age) * M,
            p.spin * age,
            p.roll * age,
            i,
            p.size
          );
        }
        wash.spot(
          0,
          -0.074,
          0.012 + 0.022 * ramp(0, 3, age),
          0.9 * ramp(0, 0.4, age) * (1 - ramp(2, 6, age))
        );
      }

      const rush = (
        men: Man[],
        age: number,
        start: number,
        limit = -1,
        part = false
      ) => {
        for (const man of men) {
          const halt = man.halt ?? 99;
          const rise = man.rise ?? 99;
          const run = Math.min(age, halt) + Math.max(0, age - rise);
          const down =
            ramp(halt - 0.12, halt + 0.3, age) *
            (1 - ramp(rise - 0.1, rise + 0.4, age));
          const z = start - (man.ahead + man.pace * run) * M;
          if (z < limit) continue;
          const own = lane(man.seed, z);
          const side = own > 0.0016 ? 1 : -1;
          const clear = 0.0021 + side * (1.35 + 0.5 * noise(man.seed)) * M;
          const x = part ? own + (clear - own) * ramp(-0.169, -0.1805, z) : own;
          gis.put(
            x,
            D + (man.dive ? 0.00016 * down : 0),
            z,
            Math.PI + 0.12 * (noise(man.seed * 3) - 0.5),
            man.halt === undefined && man.seed % 5 === 3 ? 2 : 0,
            {
              stride: 1.05 * (1 - down) + (man.dive ? 0.2 * down : 0),
              phase: (man.pace * run) / 0.56 + man.seed * 2.3,
              stoop: man.dive
                ? 0.42 * (1 - down)
                : 0.4 + 0.12 * noise(man.seed * 5) + 0.42 * down,
              pitch: man.dive ? -1.46 * down : 0,
            }
          );
        }
      };
      if (is(RUN)) rush(RUSH, t - RUN, -0.026);
      if (is(SIDE)) rush(FLANK, t - SIDE, -0.0475);
      if (is(GAP))
        for (const man of LEAPS) {
          const age = t - GAP;
          const z = -0.0712 - (man.ahead + man.pace * age) * M;
          const leaper = man.seed % 3 === 2;
          const u = Math.min(1, Math.max(0, (-0.0725 - z) / 0.0068));
          const air = leaper ? 4 * u * (1 - u) : 0;
          gis.put(
            leaper ? (-0.9 - 0.3 * noise(man.seed)) * M : lane(man.seed, z),
            D + 0.00062 * air,
            z,
            Math.PI,
            man.seed % 4 === 3 ? 2 : 0,
            {
              stride: 1.05 + 0.5 * air,
              phase: ((man.ahead + man.pace * age) / 0.56) * (1 - 0.3 * air),
              stoop: 0.4 - 0.2 * air,
            }
          );
        }

      stage0.visible = is(UNDER);
      snipper.mesh.visible = gunner.mesh.visible = is(UNDER);
      for (const m of feeds) m.visible = is(UNDER);
      if (is(UNDER)) {
        const y = D - 3.55 * M;
        const sway = Math.sin(t * 2.3) * 0.012;
        stage0.position.set(0, y, -0.0305);
        stage0.rotation.z = sway * 0.3;

        const turn = ramp(35.75, 36.3, t);
        const yaw = -0.75 - 0.75 * turn;
        const px = 0.00125 - 0.0003 * turn;
        snipper.mesh.position.set(px, y + 0.00003, -0.0306);
        snipper.mesh.rotation.set(0.06 * turn, yaw, sway * 2);
        const bite = SNIPS.reduce(
          (sum, at) =>
            sum + ramp(at - 0.16, at, t) * (1 - ramp(at + 0.18, at + 0.5, t)),
          0
        );
        const fidget = 0.16 + 0.14 * Math.sin(t * 6.1) * (1 - bite);
        snipper.pose(Math.min(1, fidget + bite));
        SNIPS.forEach((at, k) => {
          const face = -0.75 - 0.75 * k;
          const x = 0.00125 - 0.0003 * k + Math.sin(face) * 0.00046;
          const z = -0.0306 + Math.cos(face) * 0.00046;
          const fallen = Math.max(0, t - at);
          wires.put(
            x + 0.00025 * fallen,
            y + 0.00178 - 4.9 * fallen * fallen * M,
            z,
            0,
            0.6 * fallen,
            0.5 * fallen
          );
          feeds[k]!.position.set(x, y - 0.00004, z);
          feeds[k]!.rotation.z = fallen
            ? 0.1 * Math.exp(-fallen * 1.4) * Math.sin(fallen * 7)
            : 0;
        });

        const kick = CARBINE.reduce(
          (sum, at) =>
            sum + ramp(at, at + 0.03, t) * (1 - ramp(at + 0.05, at + 0.28, t)),
          0
        );
        gunner.mesh.position.set(HEAVY[0] - 0.00136, y + 0.00003, -0.03075);
        gunner.mesh.rotation.set(0, 1.32, -sway * 1.5);
        gunner.pose(Math.min(1, kick + 0.08 + 0.06 * Math.sin(t * 3.1)));
        const cutAt = CARBINE[2]!;
        const fallen = Math.max(0, t - cutAt);
        const jerk = CARBINE.reduce(
          (sum, at) =>
            t > at
              ? sum + 0.03 * Math.exp(-(t - at) * 4) * Math.sin((t - at) * 26)
              : sum,
          0
        );
        wires.put(
          HEAVY[0],
          y + (1.44 - 4.9 * fallen * fallen) * M,
          HEAVY[1],
          0,
          0.5 * fallen,
          jerk - 0.7 * fallen,
          1.9
        );
        heavy.visible = true;
        heavy.position.set(HEAVY[0], D - 0.0001, HEAVY[1]);
        heavy.rotation.z =
          jerk +
          (fallen ? 0.5 * Math.exp(-fallen * 0.9) * Math.sin(fallen * 4.2) : 0);
        lit.push([[-0.0022, D - 0.0031, -0.0275], 0.034]);
        charges.put(-0.0026, D - 0.0019, -0.0332, 0.1);
        charges.put(0.0027, D - 0.0019, -0.0332, -0.1);
      } else heavy.visible = false;

      if (is(EAST)) rush(CLIMBERS, t - EAST, -0.165, -0.2, true);

      if (is(STANDS)) {
        const ahead = [0.596, -0.803];
        const heading = Math.atan2(0.596, -0.803);
        for (let i = 0; i < 17; i++) {
          const late = (i < 9 ? 20.2 : 19.9) + 0.8 * noise(i * 9.7);
          const up = ramp(late, late + 0.55, t);
          const go = Math.max(0, t - late - 0.4);
          const f = 0.0085 + 0.0085 * noise(i * 3.1);
          const w =
            ((i < 9 ? i - 4 : 4.4 - i) * 1.75 + 2.2 * (noise(i * 5.3) - 0.5)) *
              M +
            0.0049 * go;
          const x = -0.1322 + ahead[0]! * f - ahead[1]! * w;
          const z = 0.1418 + ahead[1]! * f + ahead[0]! * w;
          const at = floor(x, z);
          const tilt = Math.atan2(
            floor(x + ahead[0]! * 0.0017, z + ahead[1]! * 0.0017) - at,
            0.0017
          );
          gis.put(x, at + 0.00016 * (1 - up), z, heading - 1.35 * up, 0, {
            stoop: 0.4 * up,
            stride: go > 0 ? 1 : 0.2,
            phase: go * 9 + i * 2,
            pitch: (tilt - 1.46) * (1 - up),
          });
        }
      }

      if (is(SPAN)) {
        const alarm = CRACK + 0.12;
        for (let i = 0; i < 9; i++) {
          const z0 = 101 + i * 2.7 + 1.2 * noise(i * 3);
          const x0 = (i % 2 ? 1 : -1) * (1.6 + 1.6 * noise(i * 5));
          const start = alarm + 0.34 * noise(i * 7);
          const age = Math.max(0, t - start);
          const pace = 5.2 + 0.7 * noise(i * 11);
          const run = age < 0.4 ? pace * age * age * 1.25 : pace * (age - 0.2);
          const z = z0 + run;
          if (z > 139) continue;
          const yaw = Math.PI * (i % 3 ? 0.7 : 1.2) * (1 - ramp(0, 0.3, age));
          gis.put(
            x0 * M * (1 - 0.3 * ramp(100, 122, z)),
            D - (END - z) * Math.sin(sag) * M,
            z * M,
            yaw,
            2,
            {
              stride: age ? 1.05 : 0,
              phase: run / 0.56 + i * 1.3,
              stoop: age
                ? 0.3
                : i % 2
                  ? 0.44
                  : 0.16 + 0.06 * Math.sin(t * 4 + i),
            }
          );
        }
        for (const [x, z] of [
          [-0.0033, 0.1165],
          [0.0036, 0.1105],
        ] as const) {
          bulbs.push([x, D + 0.0009, z]);
          lit.push([[x, D + 0.0011, z], 0.02 + 0.012 * Math.sin(t * 71)]);
        }
      }

      if (night) {
        for (let i = 0; i < 9; i++) {
          const z = (-27 + i * 17 - 2.6 * (t - NIGHT)) * M;
          shermans.put(0.0001 * Math.sin(i), D + 0.00005, z, Math.PI);
          for (const s of [-1, 1])
            bulbs.push([s * 0.00092, D + 0.00172, z - 0.00205]);
          if (i < 2) lit.push([[0, D + 0.0017, z - 0.0042], 0.05]);
          if (i < 3) {
            gis.put((i % 2 ? 1 : -1) * 0.0017, D, z - 0.0055, Math.PI, 3, {
              stride: 0.42,
              phase: t * 5.5 + i,
              stoop: 0.15,
            });
            const lamp: P3 = [
              (i % 2 ? 1 : -1) * 0.00142,
              D + 0.0008,
              z - 0.0053,
            ];
            bulbs.push(lamp);
            lit.push([lamp, 0.02]);
          }
        }
      }

      if ((is(FALL) || is(PLUNGE)) && t > crackAt(t) + 2) {
        const age = t - crackAt(t) - DROP;
        for (let i = 0; i < 7; i++)
          wash.spot(
            (noise(i) - 0.5) * 0.02 - 0.008,
            (i - 3) * 0.024,
            0.012 + 0.024 * ramp(0, 3.4, age),
            0.95 * ramp(-0.8, 0.3, age) * (1 - 0.6 * ramp(1.5, 6, age))
          );
      }

      if (today) {
        const x = 0.115 - 0.0105 * (t - TODAY);
        ship.put(x, 0, -0.012, -Math.PI / 2);
        wash.wake(x, -0.012, -Math.PI / 2, 0.102, 0.011, 0.45, 0.3);
        for (let i = 0; i < 2; i++) {
          const px = 0.0035 + i * 0.0011;
          const pz = 0.1905 - 0.00055 * (t - TODAY) + i * 0.0003;
          folk[4 + i]!.put(px, D, pz, Math.PI + 0.1 * i, {
            walked: 0.00055 * (t - TODAY),
            swing: 0.22,
          });
        }
      }

      gis.end();
      germans.end();
      for (const crowd of folk) crowd.end();
      hulls.end();
      turrets.end();
      guns.end();
      shermans.end();
      lorries.end();
      boards.end();
      charges.end();
      wires.end();
      ship.end();
      glows.forEach((mesh, i) => {
        const at = bulbs[i];
        mesh.visible = !!at;
        if (at) mesh.position.set(...at);
      });
      lamps.forEach((light, i) => {
        const on = lit[i];
        light.intensity = on ? on[1] : 0;
        light.color.set(is(UNDER) ? 0xd6dfe6 : 0xffb866);
        if (on) light.position.set(...on[0]);
      });

      const heard = (at: number, delay: number, s: number) =>
        t > at + delay ? s * Math.exp(-(t - at - delay) * 3.2) : 0;
      frameShot(
        stage.camera,
        shot,
        t,
        (is(BLAST)
          ? heard(BOOM, 0.16, 0.0062) + heard(BOOM + THUD, 0.16, 0.003)
          : 0) +
          (is(OPEN) ? heard(0.25, 0.3, 0.001) + heard(2.3, 0.1, 0.0016) : 0) +
          (is(TANKS)
            ? ARMOR[0]!.shots.reduce(
                (s, at) => s + heard(at, 0.05, 0.0034),
                0
              ) + heard(ARMOR[1]!.shots[0]!, 0.12, 0.002)
            : 0) +
          (is(SHELLED)
            ? heard(11.3, 0.07, 0.003) + heard(11.95, 0.05, 0.003)
            : 0) +
          (is(EAST) ? heard(39.1, 0.05, 0.002) : 0) +
          (is(SPAN)
            ? heard(CRACK, 0.05, 0.004) + 0.0016 * ramp(CRACK, 50, t)
            : 0) +
          (is(PLUNGE) ? heard(CRACK_NEAR + DROP, 0.25, 0.004) : 0) +
          (is(FALL) ? heard(CRACK_WIDE + DROP, 0.8, 0.0016) : 0) +
          (is(RUN) || is(SIDE) || is(GAP) || is(EAST) ? 0.0012 : 0)
      );
      const reach = is(OPEN)
        ? 0.24
        : bored
          ? 0.03
          : is(TANKS) || is(SHELLED)
            ? 0.07
            : is(FUSE) || is(UNDER) || is(GAP)
              ? 0.022
              : is(RUN) || is(EAST) || is(SIDE) || is(SPAN) || night
                ? 0.045
                : is(BLAST) || is(PLUNGE)
                  ? 0.12
                  : 0.22;
      const mid =
        is(SIDE) || is(BLAST) || is(PLUNGE) ? 0.9 : reach > 0.2 ? 1 : 0.3;
      stage.shadow(
        eye.x + (look.x - eye.x) * mid,
        eye.z + (look.z - eye.z) * mid,
        reach,
        0.012
      );
      ocean.uniforms.uCaps.value = 0;
      ocean.update(t);
      mirror.on = !bored && !is(FUSE) && !is(EAST) && !is(SHELLED);
      fx.wind[0] = blown ? 0.0052 : 0.0016;
      fx.wind[1] = -0.0008;
      fx.update(t);
    };
  },
};

export default scene;
