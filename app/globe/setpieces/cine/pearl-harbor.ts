import {
  Color,
  Group,
  type Mesh,
  MeshLambertMaterial,
  type Object3D,
  Vector3,
} from "three";
import reliefUrl from "./dem/oahu.webp";
import harbourUrl from "./dem/pearl.webp";
import { lit, type Mood } from "./env";
import {
  battleship,
  type BattleshipLook,
  carrier,
  escort,
  HAZE_GREY,
  strut,
  tank,
} from "./fleet";
import { Fx } from "./fx";
import { createGround } from "./ground";
import {
  barbette,
  flag,
  hangar,
  launch,
  memorial,
  palm,
  quay,
  signalTower,
  underside,
} from "./harbor";
import { Mirror } from "./mirror";
import { Ocean } from "./ocean";
import {
  fly,
  Flight,
  heading,
  type Heading,
  kate,
  type Leg,
  plainMesh,
  shipMesh,
  val,
  zero,
} from "./planes";
import { freighter, hammerCrane } from "./relics";
import { loadRelief, reliefMesh, reliefTexture } from "./relief";
import type { SoundCue } from "../audio";
import type { CineDef } from "./scene";
import {
  frameShot,
  type Key,
  noise,
  ramp,
  type Shot,
  shotIndex,
} from "./shots";
import { fuse, spindle } from "./superfort";
import {
  block,
  factory,
  homes,
  type Line,
  type Lot,
  Plan,
  scatter,
  shore,
  tree,
} from "./town";
import { Wash } from "./wash";

const M = 0.001;
const HALF = 5.2;
const U: [number, number] = [0.76, -0.65];
const N: [number, number] = [0.65, 0.76];
const YAW = -0.863;
const SAILING = Math.PI / 2;

const FLEET = 4.2;
const CROSSING = 8;
const CALM = 14;
const RUN = 18.5;
const HITS = 23.5;
const HIGH = 28;
const MAGAZINE = 31;
const BLAST = 32.4;
const COLUMN = 35.6;
const AFTER = 41;
const REST = 51;
const END = 62;

const RANGE = 0.42;
const ARRIVAL = RANGE / 0.34;
const DECK = 19;
const TORPEDO = 0.0216;

function row(u: number, n: number): [number, number] {
  return [0.88 + U[0] * u + N[0] * n, -0.1 + U[1] * u + N[1] * n];
}

function spot(u: number, n: number, y: number): [number, number, number] {
  const [x, z] = row(u, n);
  return [x, y, z];
}

function pan(
  from: number,
  to: number,
  a: [number, number, number],
  b: [number, number, number]
): Key[] {
  return [
    [from, ...a],
    [to, ...b],
  ];
}

const DAWN: Mood = {
  azimuth: 113,
  elevation: 6,
  sun: 0xffb273,
  sunPower: 3.4,
  zenith: 0x2f4a78,
  horizon: 0xcf9f82,
  ground: 0x1c2630,
  haze: 0.03,
  hazeHeight: 0.7,
};

const ALOFT: Mood = {
  azimuth: 120,
  elevation: 13,
  sun: 0xffd3a0,
  sunPower: 3.4,
  zenith: 0x2f5c9c,
  horizon: 0xbcc3c8,
  ground: 0x39462f,
  haze: 0.03,
  hazeHeight: 1.1,
};

const MORNING: Mood = {
  azimuth: 124,
  elevation: 18,
  sun: 0xffdfb6,
  sunPower: 3.5,
  zenith: 0x33659f,
  horizon: 0xb9cad2,
  ground: 0x4a5138,
  haze: 0.026,
  hazeHeight: 1,
};

const SMOKED: Mood = {
  azimuth: 128,
  elevation: 24,
  sun: 0xffcf9a,
  sunPower: 2.5,
  zenith: 0x4a5a6c,
  horizon: 0xa3a099,
  ground: 0x35352c,
  haze: 0.1,
  hazeHeight: 0.7,
};

const TODAY: Mood = {
  azimuth: 104,
  elevation: 27,
  sun: 0xffecd0,
  sunPower: 3.3,
  zenith: 0x2f69ab,
  horizon: 0xc3d6e0,
  ground: 0x4d553a,
  haze: 0.02,
  hazeHeight: 1.1,
};

const shots: Shot[] = [
  {
    at: 0,
    eye: pan(0, FLEET, [0.29, 0.027, 0.034], [0.318, 0.0265, 0.026]),
    look: [
      [0, 0.12, 0.019, 0],
      [2, 0.15, 0.022, 0],
      [FLEET, 0.19, 0.0265, 0],
    ],
    fov: [
      [0, 27],
      [FLEET, 36],
    ],
    near: 0.002,
    focus: new Vector3(0.2, 0.0245, -0.002),
  },
  {
    at: FLEET,
    eye: pan(FLEET, CROSSING, [-0.66, 0.125, -0.31], [-0.5, 0.14, -0.26]),
    look: pan(FLEET, CROSSING, [0.5, 0.045, 0.14], [0.7, 0.06, 0.18]),
    fov: [[0, 36]],
    near: 0.004,
  },
  {
    at: CROSSING,
    eye: pan(
      CROSSING,
      CALM,
      [-2.646, 3.0235, -13.643],
      [-2.653, 3.019, -13.132]
    ),
    look: pan(CROSSING, CALM, [-2.612, 3.004, -13.5], [-2.614, 2.994, -13.0]),
    fov: [
      [CROSSING, 38],
      [CALM, 42],
    ],
    near: 0.003,
    far: 170,
  },
  {
    at: CALM,
    eye: pan(CALM, RUN, spot(0.5, 0.15, 0.07), spot(0.38, 0.115, 0.036)),
    look: pan(CALM, RUN, spot(-0.3, -0.105, -0.02), spot(-0.34, -0.085, 0.004)),
    fov: [
      [CALM, 34],
      [RUN, 36],
    ],
    near: 0.01,
  },
  {
    at: RUN,
    eye: [],
    look: [],
    fov: [
      [RUN, 30],
      [HITS, 34],
    ],
    near: 0.002,
    focus: new Vector3(),
  },
  {
    at: HITS,
    eye: pan(HITS, HIGH, spot(-0.335, 0.19, 0.0075), spot(-0.315, 0.205, 0.01)),
    look: pan(HITS, HIGH, spot(-0.42, 0.04, 0.019), spot(-0.4, 0.04, 0.034)),
    fov: [
      [HITS, 44],
      [HIGH, 48],
    ],
    near: 0.001,
  },
  {
    at: HIGH,
    eye: [],
    look: [],
    fov: [[0, 50]],
    near: 0.002,
    focus: new Vector3(),
  },
  {
    at: MAGAZINE,
    eye: pan(
      MAGAZINE,
      COLUMN,
      spot(-0.24, 0.34, 0.02),
      spot(-0.25, 0.345, 0.021)
    ),
    look: [
      [MAGAZINE, ...spot(-0.035, 0, 0.024)],
      [BLAST, ...spot(-0.035, 0, 0.026)],
      [BLAST + 1, ...spot(-0.04, 0, 0.085)],
      [COLUMN, ...spot(-0.04, 0, 0.12)],
    ],
    fov: [
      [MAGAZINE, 30],
      [BLAST, 30],
      [BLAST + 1, 46],
      [COLUMN, 52],
    ],
    near: 0.002,
  },
  {
    at: COLUMN,
    eye: pan(COLUMN, AFTER, [1.72, 0.3, 1.5], [1.52, 0.34, 1.5]),
    look: pan(COLUMN, AFTER, [0.72, 0.17, -0.02], [0.72, 0.25, -0.02]),
    fov: [[0, 42]],
    near: 0.01,
  },
  {
    at: AFTER,
    eye: [
      [AFTER, ...spot(-0.63, 0.17, 0.022)],
      [46, ...spot(-0.42, 0.23, 0.026)],
      [REST, ...spot(-0.2, 0.29, 0.032)],
    ],
    look: [
      [AFTER, ...spot(-0.44, 0.03, 0.008)],
      [46, ...spot(-0.23, 0.01, 0.024)],
      [REST, ...spot(-0.01, 0, 0.046)],
    ],
    fov: [
      [AFTER, 40],
      [REST, 44],
    ],
    near: 0.002,
  },
  {
    at: REST,
    eye: [
      [REST, ...spot(-0.13, 0.078, 0.05)],
      [57, ...spot(-0.108, 0.07, 0.024)],
      [END, ...spot(-0.088, 0.05, 0.0135)],
    ],
    look: [
      [REST, ...spot(0.0, -0.002, 0)],
      [END, ...spot(0.006, -0.004, 0.006)],
    ],
    fov: [
      [REST, 40],
      [END, 38],
    ],
    near: 0.001,
  },
];

const RELEASE = [20.1, 21, 20.55];
const AIM: [u: number, n: number][] = [
  [-0.505, 0.054],
  [-0.438, 0.054],
  [-0.235, 0.054],
];

const RUNS: Leg[][] = AIM.map(([u, n], i) => {
  const drop = RELEASE[i]!;
  const from = (t: number) => n + 0.55 + 0.078 * (drop - t);
  return [
    [drop - 8, ...spot(u + 0.03, from(drop - 8), 0.15)],
    [drop - 3.4, ...spot(u + 0.008, from(drop - 3.4), 0.062)],
    [drop - 1.2, ...spot(u, from(drop - 1.2), 0.021)],
    [drop, ...spot(u, from(drop), 0.018)],
    [drop + 2.4, ...spot(u, from(drop + 2.4), 0.02)],
    [drop + 5, ...spot(u + 0.02, from(drop + 5), 0.052)],
    [drop + 8, ...spot(u + 0.12, from(drop + 8), 0.14)],
    [drop + 12, ...spot(u + 0.36, from(drop + 12), 0.27)],
  ] as Leg[];
});

const SLUNG = new Vector3(0, -0.00102, 0.0005);

function steady(run: Leg[], t: number, drop: number, out: Heading) {
  fly(run, t, out);
  out.roll *= ramp(0.5, 2.4, Math.abs(t - drop));
  return out;
}

const STRIKES: [at: number, u: number, size: number][] = [
  [24.9, -0.468, 2],
  [25.9, -0.415, 2.3],
  [26.9, -0.24, 2.1],
];

const HIGH_FROM: [number, number, number] = [-0.167, 3.02, 0.796];
const HIGH_SPEED = 0.066;

const FORD: Line = [
  [-0.92, -0.05],
  [-0.62, -0.42],
  [-0.2, -0.76],
  [0.02, -0.74],
  [0.3, -0.5],
  [0.62, -0.42],
  [0.74, -0.3],
  [0.7, -0.12],
  [0.22, 0.28],
  [-0.02, 0.62],
  [-0.5, 0.86],
  [-0.72, 0.8],
  [-0.94, 0.3],
];

const RUNWAY: Line = [
  [-0.68, 0.56],
  [0.36, -0.36],
];

const YARD: Line = [
  [1.12, 0.92],
  [1.5, 1.32],
  [1.72, 1.45],
  [2.3, 1.5],
  [2.5, 2.1],
  [1.9, 2.6],
  [1.05, 2.3],
  [0.72, 1.7],
  [0.62, 1.16],
  [0.88, 1.02],
];

const BASE: Line = [
  [1.08, 0.34],
  [1.16, 0.12],
  [1.34, -0.1],
  [1.74, -0.36],
  [2.12, -0.42],
  [2.3, 0.2],
  [2.36, 0.9],
  [1.72, 1.0],
  [1.56, 0.72],
  [1.42, 0.92],
  [1.14, 0.9],
  [1.04, 0.66],
];

const STREETS: Line[] = [];
for (let i = 0; i < 6; i++)
  STREETS.push(
    [
      [1.1 + i * 0.17, 0.36 - i * 0.13],
      [1.4 + i * 0.17, 0.86 - i * 0.06],
    ],
    [
      [1.08 + i * 0.075, 0.42 + i * 0.09],
      [2.1 + i * 0.03, -0.24 + i * 0.13],
    ]
  );

const TANKS: [number, number][] = [];
for (let i = 0; i < 5; i++)
  for (let j = 0; j < 4; j++) {
    TANKS.push([1.98 + i * 0.1 + j * 0.012, 0.34 + j * 0.1]);
    if (j < 3) TANKS.push([2.5 + i * 0.105, 0.95 + j * 0.11]);
  }

const ROADS: [number, Line][] = [
  [
    0.02,
    [
      [2.0, 1.0],
      [1.95, 0.2],
      [2.35, -0.6],
      [2.4, -1.6],
      [1.6, -2.3],
      [0.2, -2.9],
      [-1.4, -3.6],
    ],
  ],
  [
    0.018,
    [
      [1.2, 1.35],
      [1.9, 1.85],
      [2.9, 2.1],
      [5, 2.5],
    ],
  ],
  [
    0.014,
    [
      [0.9, 1.5],
      [1.6, 2.1],
      [1.5, 2.9],
    ],
  ],
  [
    0.012,
    [
      [1.7, 1.45],
      [1.55, 2.2],
    ],
  ],
  [
    0.012,
    [
      [-0.7, 0.75],
      [0.1, 0.36],
      [0.64, -0.12],
      [0.5, -0.36],
      [0.1, -0.62],
    ],
  ],
];

async function paint(plan: Plan, url: string) {
  const { mask, colour } = plan;
  const bitmap = await createImageBitmap(await (await fetch(url)).blob());
  mask.drawImage(bitmap, -HALF, -HALF, HALF * 2, HALF * 2);
  mask.globalCompositeOperation = "multiply";
  mask.fillStyle = "#f00";
  mask.fillRect(-HALF, -HALF, HALF * 2, HALF * 2);
  mask.globalCompositeOperation = "lighter";
  bitmap.close();
  plan.area(FORD, "#7d8154", "#0f0");
  plan.area(YARD, "#a39c88", "#0f0");
  plan.area(BASE, "#80805a", "#0f0");
  for (let i = 0; i < 170; i++) {
    const [x, z] = [
      [-0.1, 0.1],
      [1.5, 1.8],
      [1.6, 0.4],
    ][i % 3]!;
    const a = noise(i * 3.1) * 6.28;
    const r = noise(i * 7.7) * 0.75;
    const s = 0.03 + noise(i * 5.3) * 0.07;
    const px = x! + Math.cos(a) * r;
    const pz = z! + Math.sin(a) * r * 0.8;
    colour.globalAlpha = 0.35;
    plan.area(
      [
        [px - s, pz - s * 0.7],
        [px + s * 0.9, pz - s],
        [px + s, pz + s * 0.8],
        [px - s * 0.8, pz + s],
      ],
      i % 3 ? "#8f8a5c" : "#6a7446",
      null
    );
  }
  colour.globalAlpha = 1;
  plan.line(RUNWAY, 0.17, "#8d8a6c", null);
  plan.line(RUNWAY, 0.075, "#6f6e68", null);
  plan.line(RUNWAY, 0.0035, "#c9c6b6", null);
  for (const [w, l, x, z, a] of [
    [0.14, 0.36, -0.5, 0.72, 0.83],
    [0.12, 0.24, 0.16, 0.26, -0.72],
    [0.1, 0.22, -0.12, -0.6, 0.6],
  ] as const) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    plan.area(
      (
        [
          [-w, -l],
          [w, -l],
          [w, l],
          [-w, l],
        ] as Line
      ).map(([p, q]) => [
        x + (p * c + q * s) * 0.5,
        z + (-p * s + q * c) * 0.5,
      ]),
      "#b4b0a2",
      null
    );
  }
  for (const [width, line] of ROADS) plan.line(line, width, "#b3a892", null);
  for (const line of STREETS) plan.line(line, 0.011, "#aba38e", null);
  for (const [x, z] of TANKS)
    plan.area(
      Array.from({ length: 12 }, (_, i) => [
        x + Math.cos(i * 0.524) * 0.036,
        z + Math.sin(i * 0.524) * 0.036,
      ]),
      "#8c8468",
      null
    );
  for (const [x, z] of [
    [1.28, 1.14],
    [1.4, 1.24],
    [1.08, 1.2],
  ] as const)
    plan.area(
      [
        [x - 0.016, z - 0.17],
        [x + 0.022, z - 0.155],
        [x - 0.03, z + 0.13],
        [x - 0.068, z + 0.115],
      ],
      "#4b5a50",
      "#f00"
    );
  mask.globalCompositeOperation = "source-over";
}

interface Hulk {
  hull: Mesh;
  aft: Mesh;
  fore: Mesh;
  u: number;
  n: number;
}

const local = new Vector3();

function aboard(ship: Object3D, x: number, y: number, z: number) {
  ship.updateMatrixWorld();
  return local.set(x, y, z).applyMatrix4(ship.matrixWorld);
}

const scene: CineDef = {
  heavy: 33.2,
  shots,
  labels: [
    {
      text: { en: "Ford Island", es: "Isla Ford" },
      from: 14.6,
      to: 18.2,
      at: (_t, out) => out.set(0.05, 0.05, -0.12),
    },
    {
      text: { en: "Battleship Row", es: "Fila de Acorazados" },
      from: 14.9,
      to: 18.2,
      at: (_t, out) => out.set(...spot(-0.33, 0.02, 0.055)),
    },
    {
      text: "USS Oklahoma",
      from: 23.7,
      to: 25.6,
      at: (_t, out) => out.set(...spot(-0.438, 0.038, 0.056)),
    },
    {
      text: "USS Arizona",
      from: 31.1,
      to: 32.3,
      at: (_t, out) => out.set(...spot(-0.02, 0, 0.062)),
    },
    {
      text: { en: "USS Arizona Memorial", es: "Monumento al USS Arizona" },
      from: 52.4,
      to: 57,
      at: (_t, out) => out.set(...spot(0, 0, 0.0125)),
    },
  ],
  cues: [
    {
      at: 0,
      kind: "surf",
      level: 0.85,
      length: 8.6,
      offset: 2,
      fade: [1, 1.6],
    },
    {
      at: 0,
      kind: "heavy-prop",
      level: 0.42,
      length: 8.8,
      rate: 1.22,
      distance: 0.45,
      fade: [0.8, 3],
    },
    { at: 0.1, kind: "radial-pass", level: 0.95, pan: -0.5 },
    {
      at: CROSSING - 0.9,
      kind: "drone",
      level: 1.1,
      length: 7.7,
      fade: [1.4, 1.3],
    },
    {
      at: CROSSING - 0.6,
      kind: "heavy-prop",
      level: 0.55,
      length: 7.3,
      rate: 1.12,
      offset: 5,
      fade: [1, 1.3],
    },
    {
      at: CROSSING - 0.4,
      kind: "wind",
      level: 0.7,
      length: 6.8,
      fade: [0.9, 0.8],
    },
    {
      at: CALM - 0.2,
      kind: "sea",
      level: 0.55,
      length: 4.9,
      distance: 0.4,
      fade: [0.8, 0.5],
    },
    {
      at: CALM - 0.1,
      kind: "wind",
      level: 0.3,
      length: 4.9,
      offset: 8,
      fade: [0.8, 0.6],
    },
    {
      at: 15.4,
      kind: "drone",
      level: 0.5,
      length: 3.5,
      distance: 1.3,
      offset: 3,
      fade: [2.6, 0.4],
    },
    {
      at: RUN - 0.1,
      kind: "heavy-prop",
      level: 1.15,
      length: 5.4,
      rate: 1.26,
      offset: 2,
      fade: [0.25, 0.5],
    },
    {
      at: RUN,
      kind: "wind",
      level: 0.85,
      length: 5.2,
      offset: 4,
      fade: [0.4, 0.5],
    },
    { at: 21.5, kind: "radial-pass", level: 0.95, pan: 0.6 },
    { at: HITS - 0.2, kind: "sea", level: 0.55, length: 4.9, fade: [0.4, 0.8] },
    { at: 23.6, kind: "gunfire", level: 0.26, distance: 0.8, pan: -0.5 },
    { at: 27.7, kind: "gunfire", level: 0.2, distance: 1, pan: 0.5 },
    { at: 25.75, kind: "hull", level: 0.85, distance: 0.12, pan: -0.15 },
    { at: 26.5, kind: "fall", level: 0.7, distance: 0.15, pan: -0.1 },
    { at: 27.75, kind: "fall", level: 0.55, distance: 0.2, pan: 0.2 },
    ...STRIKES.flatMap(([at, , size]): SoundCue[] => [
      { at: at + 0.44, kind: "depth", level: 0.22 * size },
      { at: at + 0.46, kind: "boom", level: 0.24 * size, distance: 0.25 },
    ]),
    {
      at: HIGH - 0.3,
      kind: "drone",
      level: 0.9,
      length: 5.4,
      distance: 0.5,
      offset: 1,
      fade: [0.5, 2.4],
    },
    {
      at: HIGH - 0.2,
      kind: "wind",
      level: 0.95,
      length: 6,
      offset: 9,
      fade: [0.5, 0.9],
    },
    { at: 29.3, kind: "far", level: 0.4, distance: 2 },
    { at: BLAST + ARRIVAL, kind: "blast", level: 1, distance: 0.35 },
    { at: BLAST + ARRIVAL + 0.05, kind: "depth", level: 0.9 },
    { at: BLAST + ARRIVAL + 0.1, kind: "rumble", level: 0.95 },
    { at: BLAST + ARRIVAL + 0.6, kind: "blast-tail", level: 0.8 },
    {
      at: COLUMN + 0.4,
      kind: "drone",
      level: 0.55,
      length: 5.6,
      distance: 0.9,
      offset: 4,
      fade: [1.4, 1.2],
    },
    {
      at: COLUMN,
      kind: "fire",
      level: 0.6,
      length: 5.8,
      distance: 1.3,
      offset: 3,
      fade: [1.6, 0.8],
    },
    { at: 36.7, kind: "gunfire", level: 0.4, distance: 1.2, pan: -0.4 },
    { at: 37.6, kind: "far", level: 0.7, distance: 1.4, pan: 0.3 },
    { at: 38.3, kind: "gunfire", level: 0.36, distance: 1.3, pan: 0.5 },
    { at: 39.5, kind: "far", level: 0.6, distance: 1.7, pan: -0.5 },
    { at: 40.1, kind: "gunfire", level: 0.32, distance: 1.4, pan: 0.1 },
    {
      at: AFTER - 0.4,
      kind: "fire",
      level: 1.05,
      length: 10.8,
      distance: 0.3,
      offset: 7,
      fade: [1.2, 1.4],
    },
    {
      at: AFTER - 0.2,
      kind: "sea",
      level: 0.4,
      length: 10.6,
      distance: 0.3,
      offset: 2,
      fade: [1, 1.2],
    },
    {
      at: AFTER + 0.4,
      kind: "engine",
      level: 0.42,
      length: 8,
      distance: 0.6,
      pan: 0.3,
      fade: [1.6, 3],
    },
    { at: 44.2, kind: "far", level: 0.5, distance: 2.2, pan: -0.4 },
    { at: 48.1, kind: "far", level: 0.36, distance: 2.6, pan: 0.4 },
    {
      at: REST - 0.3,
      kind: "sea",
      level: 0.6,
      length: 11.3,
      distance: 0.7,
      offset: 9,
      fade: [2, 3.6],
    },
    {
      at: REST - 0.3,
      kind: "wind",
      level: 0.62,
      length: 11.3,
      distance: 0.5,
      offset: 2,
      fade: [2.2, 3.6],
    },
  ],
  async build(stage) {
    const { env, scene: root } = stage;
    const relief = await loadRelief(reliefUrl, 1250);
    scene.floor = (x, z) => Math.max(0, relief.height(x, z));
    const plan = new Plan(HALF, stage.mobile ? 1024 : 2048);
    shore(plan, relief, () => false);
    await paint(plan, harbourUrl);
    await stage.breathe();
    const { mask, colour } = plan.textures();
    const wash = new Wash();
    const land = new Group();
    const deep = new Group();
    const water: Object3D[] = [];
    const mirror = new Mirror(stage, water);
    root.add(land, deep);
    const ground = createGround(
      env,
      reliefMesh(relief, stage.mobile ? 260 : 400, 90, (x, z, h) =>
        plan.at(x, z)[0] > 60 && h < 0.03 ? 0 : h
      ),
      stage.keep(reliefTexture(relief)),
      stage.keep(mask),
      stage.keep(colour),
      {
        forest: [0x1b2c12, 0x4c6230],
        field: [0x5a6b37, 0x7d734a],
        water: 0x0d3138,
        half: HALF,
      },
      wash,
      mirror
    );
    land.add(ground.mesh);
    water.push(ground.mesh);
    const ocean = new Ocean(stage, wash, mirror, {
      deep: 0x0a2430,
      crest: 0x2b6a6c,
      height: 2.6,
      wind: 262,
      foam: 0.8,
    });
    deep.add(ocean.mesh);
    water.push(ocean.mesh);
    const fx = new Fx(stage, stage.mobile ? 1500 : 2600);
    fx.wind[0] = -0.0045;
    fx.wind[1] = 0.003;

    await stage.breathe();
    const kidoButai = [
      carrier({
        length: 260,
        beam: 31,
        deck: DECK,
        island: "port",
        size: 1,
        funnel: "down",
      }),
      carrier({
        length: 257,
        beam: 27,
        deck: DECK - 2,
        island: "starboard",
        size: 1.05,
        funnel: "down",
      }),
    ];
    await stage.breathe();
    const fleet: [mesh: Mesh, x: number, z: number, l: number, b: number][] =
      [];
    const sail = (mesh: Mesh, x: number, z: number, l: number, b: number) => {
      deep.add(mesh);
      fleet.push([mesh, x, z, l, b]);
    };
    [
      [0, 0, 0],
      [-0.1, 0.95, 1],
      [1.15, 0.08, 0],
      [1.05, 1.0, 1],
      [2.3, 0.02, 1],
      [2.2, 0.96, 1],
    ].forEach(([x, z, kind]) =>
      sail(shipMesh(stage, kidoButai[kind!]!), x!, z!, 0.26, 0.031)
    );
    const screen = escort(118);
    for (const [x, z] of [
      [-0.75, 0.42],
      [0.5, -0.62],
      [1.8, -0.7],
      [0.6, 1.72],
      [3.3, 0.5],
    ])
      sail(shipMesh(stage, screen, 0), x!, z!, 0.118, 0.011);

    await stage.breathe();
    const looks: BattleshipLook[] = [
      { guns: [3, 3, 3, 3], masts: "tripod", funnels: 1 },
      { guns: [3, 2, 2, 3], masts: "tripod", funnels: 1 },
      { guns: [3, 3, 3, 3], masts: "cage", funnels: 2, clipper: true },
      { guns: [2, 2, 2, 2], masts: "cage", funnels: 2, clipper: true },
    ];
    const built: ReturnType<typeof battleship>[] = [];
    for (const look of looks) {
      built.push(battleship(look));
      await stage.breathe();
    }
    const moor = (kind: number, u: number, n: number): Hulk => {
      const { hull, aft, fore } = built[kind]!;
      const hulk = {
        hull: shipMesh(stage, hull),
        aft: shipMesh(stage, aft, 0),
        fore: shipMesh(stage, fore, 0),
        u,
        n,
      };
      land.add(hulk.hull, hulk.aft, hulk.fore);
      return hulk;
    };
    const pose = (hulk: Hulk, y = 0, pitch = 0, roll = 0) => {
      const [x, z] = row(hulk.u, hulk.n);
      for (const mesh of [hulk.hull, hulk.aft, hulk.fore]) {
        mesh.position.set(x, y, z);
        mesh.rotation.set(-pitch, YAW, roll, "YXZ");
      }
    };
    const nevada = moor(1, 0.223, 0);
    const arizona = moor(0, 0, 0);
    const tennessee = moor(2, -0.217, 0);
    const westVirginia = moor(3, -0.217, 0.038);
    const maryland = moor(3, -0.438, 0);
    const oklahoma = moor(1, -0.438, 0.038);
    const california = moor(2, -0.888, 0);
    const row1941 = [
      nevada,
      arizona,
      tennessee,
      westVirginia,
      maryland,
      oklahoma,
      california,
    ];
    for (const hulk of row1941) pose(hulk);
    const keel = plainMesh(stage, underside());
    land.add(keel);

    const plain = lit(env, new MeshLambertMaterial({ vertexColors: true }));
    const cargo = freighter();
    const vestal = plainMesh(stage, cargo);
    vestal.scale.set(0.15, 0.13, 0.142);
    vestal.position.set(...spot(0.03, 0.034, -0.001));
    vestal.rotation.y = YAW + Math.PI;
    const neosho = plainMesh(stage, cargo);
    neosho.scale.set(0.17, 0.12, 0.168);
    neosho.position.set(...spot(-0.664, 0, -0.001));
    neosho.rotation.y = YAW;
    land.add(vestal, neosho);

    await stage.breathe();
    const pier = quay();
    for (const u of [0.223, 0, -0.217, -0.438, -0.664, -0.888])
      for (const s of [-0.052, 0.052]) {
        const mesh = plainMesh(stage, pier);
        const [x, z] = row(u + s, -0.026);
        mesh.position.set(x, 0, z);
        mesh.rotation.y = YAW;
        land.add(mesh);
      }
    const small = escort(106, HAZE_GREY);
    const nests: [number, number, number][] = [
      [1.0, -1.25, 0.5],
      [0.55, -1.55, 0.45],
      [0.1, -1.75, 0.5],
      [1.62, -0.95, 0.4],
    ];
    const idle: Mesh[] = [];
    for (const [x, z, yaw] of nests)
      for (let i = 0; i < 3; i++) {
        const mesh = shipMesh(stage, small, 0);
        mesh.position.set(
          x + Math.cos(yaw) * i * 0.0125,
          0,
          z - Math.sin(yaw) * i * 0.0125
        );
        mesh.rotation.y = yaw;
        land.add(mesh);
        idle.push(mesh);
      }

    await stage.breathe();
    const white = new Color(1, 1, 1);
    const hangars: Lot[] = (
      [
        [-0.56, 0.62, 0.83, 0.075, 0.055],
        [-0.47, 0.52, 0.83, 0.075, 0.055],
        [-0.38, 0.72, 0.83, 0.07, 0.05],
        [0.1, 0.2, -0.72, 0.07, 0.05],
        [0.2, 0.11, -0.72, 0.07, 0.05],
        [-0.1, -0.56, 0.6, 0.06, 0.045],
        [1.62, 2.35, 0.7, 0.08, 0.06],
        [1.72, 2.26, 0.7, 0.08, 0.06],
        [1.82, 2.17, 0.7, 0.08, 0.06],
      ] as const
    ).map(([x, z, yaw, w, l]) => ({
      x,
      y: relief.height(x, z),
      z,
      yaw,
      loss: 0,
      sx: w,
      sy: 0.024,
      sz: l,
      tint: white,
    }));
    land.add(scatter(env, hangar(), hangars));
    const shops: Lot[] = [];
    const blocks: Lot[] = [];
    const houses: Lot[] = [];
    const lot = (
      x: number,
      z: number,
      yaw: number,
      sx: number,
      sy: number,
      sz: number,
      tone: number
    ): Lot => ({
      x,
      y: relief.height(x, z) - 0.0004,
      z,
      yaw,
      loss: 0,
      sx,
      sy,
      sz,
      tint: white.clone().multiplyScalar(tone),
    });
    const wetNear = (x: number, z: number, r: number) =>
      [
        [0, 0],
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
      ].some(([a, b]) => plan.at(x + a!, z + b!)[0] > 40);
    for (let i = 0; i < 260; i++) {
      const x = 0.7 + noise(i * 3.7) * 1.8;
      const z = 1.0 + noise(i * 6.1) * 1.5;
      if (plan.at(x, z)[1] < 200 || wetNear(x, z, 0.05)) continue;
      const s = 0.02 + noise(i * 2.9) * 0.05;
      const yaw = -0.72 + (i % 2) * 1.571;
      if (i % 3 === 0)
        shops.push(lot(x, z, yaw, s, 0.011 + noise(i) * 0.008, s * 1.6, 1.15));
      else
        blocks.push(
          lot(x, z, yaw, s * 0.7, 0.007 + noise(i) * 0.012, s * 1.1, 1.05)
        );
    }
    const street = (x: number, z: number) =>
      STREETS.some(([a, b]) => {
        const [ax, az] = a!;
        const [bx, bz] = b!;
        const l = Math.hypot(bx - ax, bz - az);
        return (
          Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l < 0.0135
        );
      });
    for (let i = 0; i < 620; i++) {
      const x = 1.05 + noise(i * 3.7) * 1.25;
      const z = -0.4 + noise(i * 6.1) * 1.4;
      if (plan.at(x, z)[1] < 200 || wetNear(x, z, 0.026) || street(x, z))
        continue;
      if (TANKS.some(([a, b]) => Math.hypot(x - a, z - b) < 0.05)) continue;
      const s = 0.013 + noise(i * 2.9) * 0.018;
      const yaw = 1.03 + (i % 2) * 1.571;
      const pick = noise(i * 8.3);
      if (pick < 0.2)
        shops.push(lot(x, z, yaw, s, 0.009, s * 2.1, 1.1 + noise(i) * 0.3));
      else if (pick < 0.62)
        blocks.push(
          lot(x, z, yaw, s * 0.6, 0.0055 + noise(i) * 0.007, s * 1.5, 1.15)
        );
      else houses.push(lot(x, z, yaw, 0.72, 1.05, 0.72, 1.5));
    }
    for (let i = 0; i < 60; i++) {
      const u = -0.6 + noise(i * 4.1) * 0.95;
      const [x, z] = row(u, -0.105 - noise(i * 2.3) * 0.06);
      if (plan.at(x, z)[1] < 200 || wetNear(x, z, 0.03)) continue;
      (i % 4 ? houses : blocks).push(
        i % 4
          ? lot(x, z, YAW + (i % 2) * 1.571, 0.8, 1.1, 0.8, 1.5)
          : lot(x, z, YAW, 0.022, 0.009, 0.036, 1.2)
      );
    }
    for (let i = 0; i < 900; i++) {
      const x = -4 + noise(i * 1.9) * 8.6;
      const z = -4.6 + noise(i * 3.3) * 9;
      const y = relief.height(x, z);
      const clump = noise(
        Math.floor(x * 2.2) * 5.3 + Math.floor(z * 2.2) * 9.1
      );
      if (clump < 0.72 || y > 0.09 || y < 0.001 || wetNear(x, z, 0.05))
        continue;
      if (plan.at(x, z)[1] > 100) continue;
      houses.push(lot(x, z, 0.4 + (i % 2) * 1.571, 1, 1, 1, 1.4));
    }
    land.add(
      scatter(env, factory(), shops),
      scatter(env, block(), blocks),
      scatter(env, homes(2), houses)
    );
    land.add(
      scatter(
        env,
        tank(),
        TANKS.map(([x, z]) => lot(x, z, 0, 0.021, 0.021, 0.021, 1.35))
      )
    );

    await stage.breathe();
    const palms: Lot[] = [];
    const groves: Lot[] = [];
    for (let i = 0; i < 9000 && palms.length < 420; i++) {
      const u = -1.05 + noise(i * 1.37) * 1.45;
      const [x, z] = row(u, -0.05 - noise(i * 2.71) ** 1.6 * 0.24);
      if (plan.at(x, z)[0] > 20 || wetNear(x, z, 0.006)) continue;
      const s = 0.011 + noise(i * 5.1) * 0.008;
      palms.push({ ...lot(x, z, i, s, s, s, 0.9 + noise(i) * 0.5) });
    }
    for (let i = 0; i < 30000 && groves.length < 4600; i++) {
      const near = i % 5 === 0;
      const camp = i % 7 === 1;
      const x = camp
        ? 1.05 + noise(i * 1.7) * 1.25
        : near
          ? -0.9 + noise(i * 1.7) * 1.7
          : -5 + noise(i * 1.7) * 10;
      const z = camp
        ? -0.4 + noise(i * 2.9) * 1.4
        : near
          ? -0.8 + noise(i * 2.9) * 1.7
          : -5 + noise(i * 2.9) * 9.4;
      const [water, free] = plan.at(x, z);
      if (water > 20 || (free > 120 && !near && !camp)) continue;
      if (camp && (street(x, z) || noise(i * 4.7) > 0.4)) continue;
      const clump = noise(Math.floor(x * 6) * 7.1 + Math.floor(z * 6) * 3.3);
      if (!camp && clump < (near ? 0.62 : 0.66)) continue;
      const c = Math.cos(-0.724);
      const s0 = Math.sin(-0.724);
      if (near && Math.abs((x + 0.16) * s0 - (z - 0.1) * c) < 0.1) continue;
      const s = 0.009 + noise(i * 5.1) * 0.009;
      groves.push(lot(x, z, i, s * 1.3, s, s * 1.3, 0.75 + noise(i) * 0.5));
    }
    const palmTrees = scatter(env, palm(), palms);
    const forest = scatter(env, tree(), groves);
    land.add(palmTrees, forest);
    const tower = plainMesh(stage, signalTower());
    tower.position.set(...spot(-0.52, -0.2, 0));
    const crane = plainMesh(stage, hammerCrane());
    crane.scale.setScalar(1);
    crane.position.set(1.16, 0.002, 1.0);
    crane.rotation.y = 2.2;
    land.add(tower, crane);

    await stage.breathe();
    const cutter = launch();
    const boats = Array.from({ length: 3 }, () => {
      const mesh = plainMesh(stage, cutter);
      land.add(mesh);
      return mesh;
    });

    const vigil = new Group();
    const [mx, mz] = row(0, 0);
    vigil.position.set(mx, 0, mz);
    vigil.rotation.y = YAW + Math.PI / 2;
    const shrine = plainMesh(stage, memorial());
    const relic = plainMesh(stage, barbette());
    relic.position.set(...spot(0.044, 0, 0));
    relic.rotation.y = YAW;
    const mast = plainMesh(
      stage,
      fuse([], [strut([0, 0, 0], [0, 25.4, 0], 0.13, 0xe4e2da, 8)])
    );
    const cloth = flag(stage);
    vigil.add(shrine, mast);
    mast.position.set(-0.0062, 0, 0.004);
    cloth.position.set(...spot(0, 0, 0.0252));
    land.add(vigil, relic, cloth);

    await stage.breathe();
    const kates = new Flight(stage, kate(true), 14);
    const lightKates = new Flight(stage, kate(false), 12);
    const vals = new Flight(stage, val(), 30);
    const zeros = new Flight(stage, zero(), 14);
    const parked = new Flight(stage, zero(true), 10);
    const flights = [kates, lightKates, vals, zeros, parked];
    const torpedo = plainMesh(
      stage,
      fuse([
        [
          spindle([
            [-2.7, 0.02],
            [-2.3, 0.14],
            [-1.7, 0.225],
            [2.2, 0.225],
            [2.6, 0.19],
            [2.84, 0],
          ]),
          0x6a7074,
        ],
      ])
    );
    const fish = [torpedo, torpedo.clone(), torpedo.clone()];
    const shell = plainMesh(
      stage,
      fuse(
        [
          [
            spindle([
              [-1.5, 0.03],
              [-0.8, 0.17],
              [0.4, 0.205],
              [0.9, 0.13],
              [1.15, 0],
            ]),
            0x8b8d86,
          ],
        ],
        []
      )
    );
    const shells = Array.from({ length: 5 }, (_, i) =>
      i ? shell.clone() : shell
    );
    land.add(...fish, ...shells);

    for (const [i, drop] of RELEASE.entries()) {
      const [u, n] = AIM[i]!;
      fx.splash(drop + 1.9, spot(u, n + 0.55 - 0.135, 0), 0.42, [RUN, HITS]);
    }
    const strikeWindow = [HITS, HIGH] as const;
    for (const [at, u, s] of STRIKES) {
      fx.splash(at, spot(u, 0.057, 0), s, strikeWindow);
      fx.bomb(at + 0.03, spot(u, 0.056, 0.002), s * 0.42, {
        window: strikeWindow,
        smoke: 0.6,
        tone: 0.12,
      });
    }
    for (let i = 0; i < 16; i++)
      fx.flak(
        24.6 + i * 0.2,
        spot(
          -0.9 + noise(i * 3.1) * 1.1,
          -0.3 + noise(i * 5.7) * 0.4,
          0.16 + noise(i * 7.3) * 0.2
        ),
        1.4,
        strikeWindow
      );
    const magazine = [BLAST - 0.2, COLUMN] as const;
    fx.bomb(BLAST, spot(-0.045, 0, 0.01), 6.4, {
      window: magazine,
      smoke: 1.6,
      glare: 0.3,
    });
    fx.bomb(BLAST + 0.16, spot(-0.03, 0.004, 0.03), 4.2, {
      window: magazine,
      glare: 0.3,
    });
    for (let i = 0; i < 46; i++) {
      const k = i / 46;
      fx.add({
        kind: 0,
        birth: BLAST + 0.05 + noise(i * 3.3) * 0.35,
        life: 4.2,
        x: spot(-0.045, 0, 0)[0] + (noise(i * 5.1) - 0.5) * 0.02,
        y: 0.012,
        z: spot(-0.045, 0, 0)[2] + (noise(i * 6.7) - 0.5) * 0.02,
        vx: (noise(i * 7.9) - 0.5) * 0.06,
        vz: (noise(i * 9.1) - 0.5) * 0.06,
        vy: 0.12 + 0.3 * k,
        drag: 1.35,
        rise: 0.02,
        size: 0.02,
        grow: 0.075,
        heat: 1,
        cool: 0.9 + noise(i) * 0.9,
        tone: 0.05,
        alpha: 0.95,
        from: magazine[0],
        to: magazine[1],
      });
    }
    fx.debris(BLAST, spot(-0.045, 0, 0.02), 5, 70, magazine);
    fx.blaze(spot(-0.045, 0, 0.004), BLAST + 1.2, COLUMN, 3.4, {
      lead: 0,
      rise: 2.4,
      every: 0.14,
      life: 14,
    });
    fx.blaze(spot(-0.045, 0, 0.002), COLUMN, AFTER, 4.4, {
      rise: 2.6,
      lead: 84,
      every: 0.36,
      life: 88,
      flames: 1.2,
    });
    fx.blaze(spot(-0.235, 0.04, 0.008), COLUMN, AFTER, 1.6, {
      rise: 1.7,
      lead: 60,
      life: 60,
      every: 0.5,
    });
    fx.blaze(spot(0.2, 0, 0.01), COLUMN, AFTER, 1.1, {
      rise: 1.5,
      lead: 50,
      life: 50,
      every: 0.6,
    });
    for (const [x, z, s] of [
      [-0.5, 0.6, 1.8],
      [1.7, 2.3, 2],
    ] as const)
      fx.blaze([x, 0.006, z], COLUMN, AFTER, s, {
        rise: 1.4,
        lead: 60,
        life: 60,
        every: 0.6,
      });
    for (let i = 0; i < 22; i++)
      fx.flak(
        COLUMN - 5 + i * 0.45,
        [
          -0.6 + noise(i * 3.1) * 2.2,
          0.35 + noise(i * 7.3) * 0.45,
          -1 + noise(i * 5.7) * 1.4,
        ],
        2.2,
        [COLUMN, AFTER]
      );
    fx.blaze(spot(-0.05, 0.004, 0.003), AFTER, REST, 2.8, {
      rise: 2.1,
      lead: 30,
      every: 0.24,
      life: 26,
      flames: 1.3,
      spread: 0.008,
    });
    fx.blaze(spot(0.01, 0.002, 0.006), AFTER, REST, 1.5, {
      rise: 1.8,
      lead: 24,
    });
    fx.blaze(spot(-0.2, 0.04, 0.006), AFTER, REST, 1.2, {
      rise: 1.6,
      lead: 24,
      life: 20,
    });
    for (let i = 0; i < 9; i++)
      fx.blaze(
        spot(-0.13 + noise(i * 3.7) * 0.2, 0.022 + noise(i * 5.9) * 0.035, 0),
        AFTER,
        REST,
        0.5 + noise(i * 2.2) * 0.5,
        {
          rise: 1.2,
          lead: 14,
          life: 12,
          every: 0.6,
          flames: 0.8,
          spread: 0.014,
        }
      );

    const at = heading();
    const near = heading();
    const slung = heading();
    const lead = (t: number, out = at) => fly(RUNS[1]!, t, out);
    const runShot = shots[4]!;
    const highShot = shots[6]!;
    const highAt = (t: number, i: number): [number, number, number] => {
      const along = HIGH_SPEED * (t - HIGH);
      const side = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.021;
      const back = Math.ceil(i / 2) * 0.017;
      return [
        HIGH_FROM[0] + U[0] * (along - back) + N[0] * side,
        HIGH_FROM[1] - Math.ceil(i / 2) * 0.002,
        HIGH_FROM[2] + U[1] * (along - back) + N[1] * side,
      ];
    };
    const DROP = HIGH + 0.9;

    const drawPlanes = (t: number, index: number) => {
      for (const flight of flights) flight.begin();
      if (index === 0) {
        const ship = fleet[0]![0];
        const { x: pitch } = ship.rotation;
        for (const [i, start] of [-4.5, -2.2, 0.1].entries()) {
          const s = t - start;
          const run = s > 0 ? 0.5 * 7.6 * s * s : 0;
          const z = 2 + run;
          const off = Math.max(0, z - 122);
          const p = aboard(ship, 0.4, DECK, Math.min(z, 128));
          const ahead = Math.max(0, z - 128) * M;
          const tail = 0.19 * (1 - ramp(0.6, 2.4, s));
          const lift = off > 0 ? 0.000022 * off ** 1.32 : 0;
          (z > 260 ? zeros : parked).put(
            p.x + ahead,
            p.y + (1.72 + 0.1 * (1 - tail / 0.19)) * M + lift,
            p.z,
            SAILING,
            tail - pitch * (off > 0 ? 0 : 1) + (off > 0 ? 0.09 : 0),
            i === 1 ? 0.02 : -0.02
          );
        }
        for (let i = 0; i < 4; i++) {
          const p = aboard(ship, i % 2 ? 5.8 : -5.8, DECK, -16 - i * 9);
          parked.put(p.x, p.y + 1.62 * M, p.z, SAILING, 0.19 - pitch, 0);
        }
        for (let i = 0; i < 12; i++) {
          const p = aboard(ship, i % 2 ? 6.6 : -6.6, DECK, -54 - i * 5.8);
          vals.put(p.x, p.y + 1.66 * M, p.z, SAILING, 0.2 - pitch, 0);
        }
      } else if (index === 1) {
        for (const k of [0, 1, 2, 3]) {
          const ship = fleet[k]![0];
          for (let i = 0; i < 5; i++) {
            const p = aboard(
              ship,
              i % 2 ? 6.4 : -6.4,
              DECK - (k % 2) * 2,
              -40 - i * 13
            );
            vals.put(p.x, p.y + 1.7 * M, p.z, SAILING, 0.2, 0);
          }
        }
        for (let i = 0; i < 12; i++) {
          const s = t - FLEET + i * 1.9;
          const x = -1.5 + s * 0.062 + noise(i * 3) * 0.3;
          const flight = i % 3 ? vals : zeros;
          flight.put(
            x,
            0.16 + i * 0.011 + s * 0.0035,
            -0.42 + (i % 4) * 0.13 + noise(i * 7) * 0.05,
            SAILING + 0.1,
            0.06,
            -0.05
          );
        }
      } else if (index === 2) {
        const s = t - CROSSING;
        const heave = (i: number) => Math.sin(t * 0.9 + i * 2.1) * 0.0007;
        const slot = (
          flight: Flight,
          i: number,
          x: number,
          y: number,
          z: number
        ) =>
          flight.put(
            -2.62 + x,
            3.0 + y + heave(i),
            -13.52 + z + s * 0.083,
            0.03,
            0.02,
            Math.sin(t * 0.7 + i) * 0.03
          );
        for (let v = 0; v < 4; v++)
          for (let i = 0; i < 3; i++) {
            const side = i === 0 ? 0 : i === 1 ? 1 : -1;
            const [vx, vz, vy] = [
              [-0.006, -0.056, 0.006],
              [-0.075, 0.07, 0.004],
              [0.07, 0.09, 0.002],
              [-0.01, 0.18, 0.006],
            ][v]!;
            slot(
              kates,
              v * 3 + i,
              vx! + side * 0.019,
              vy! + (i ? 0.002 : 0),
              vz! - (i ? 0.017 : 0)
            );
          }
        for (let i = 0; i < 24; i++)
          slot(
            vals,
            20 + i,
            0.2 + (i % 6) * 0.036 + Math.floor(i / 6) * 0.06,
            0.05 + (i % 3) * 0.004,
            0.32 + Math.floor(i / 6) * 0.11 - (i % 6) * 0.018
          );
        for (let i = 0; i < 9; i++)
          slot(
            zeros,
            50 + i,
            -0.24 + (i % 3) * 0.026 - Math.floor(i / 3) * 0.05,
            0.062 + (i % 3) * 0.004,
            0.2 + Math.floor(i / 3) * 0.1 - (i % 3) * 0.016
          );
      } else if (index === 3) {
        for (let i = 0; i < 9; i++)
          vals.put(
            0.9 - i * 0.045,
            0.62 + (i % 3) * 0.012,
            -1.6 + (t - CALM) * 0.075 - (i % 3) * 0.03,
            0.25,
            0,
            0
          );
        for (const run of RUNS.slice(0, 2)) {
          const p = fly(run, t, near);
          if (t > 15.5) kates.put(p.x, p.y, p.z, p.yaw, p.pitch, p.roll);
        }
      } else if (index === 4 || index === 5) {
        RUNS.forEach((run, i) => {
          const p = steady(run, t, RELEASE[i]!, near);
          (t < RELEASE[i]! ? kates : lightKates).put(
            p.x,
            p.y,
            p.z,
            p.yaw,
            p.pitch,
            p.roll
          );
        });
        if (index === 5)
          for (let i = 0; i < 2; i++) {
            const p = fly(RUNS[i]!, t - 3.4 - i * 1.2, near);
            (i ? lightKates : kates).put(
              p.x + 0.05,
              p.y + 0.006,
              p.z,
              p.yaw,
              p.pitch,
              p.roll
            );
          }
      } else if (index === 6) {
        const heading = Math.atan2(U[0], U[1]);
        for (let i = 0; i < 5; i++)
          lightKates.put(
            ...highAt(t, i),
            heading,
            0,
            Math.sin(t * 0.8 + i * 1.7) * 0.025
          );
      } else if (index === 8) {
        for (let i = 0; i < 9; i++) {
          const a = 0.5 + i * 0.7 + (t - COLUMN) * 0.12;
          const r = 0.55 + (i % 3) * 0.2;
          vals.put(
            0.5 + Math.cos(a) * r,
            0.3 + (i % 4) * 0.07,
            0.1 + Math.sin(a) * r * 0.8,
            -a,
            0,
            0.4
          );
        }
      }
      for (const flight of flights) flight.end();
    };

    let look = -1;
    let level = -1;
    const modern = [vigil, relic, cloth] as Object3D[];
    const wartime = [
      keel,
      vestal,
      neosho,
      crane,
      ...boats,
      ...idle,
      ...row1941.flatMap((h) => [h.hull, h.aft, h.fore]),
    ] as Object3D[];
    return (t) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      const sea = index < 2;
      const rest = index === shots.length - 1;
      env.uTime.value = t;
      land.visible = !sea;
      deep.visible = sea;
      if (level !== stage.level) {
        level = stage.level;
        const { density } = stage.quality;
        forest.count = Math.round(groves.length * density);
        palmTrees.count = Math.round(palms.length * Math.max(0.6, density));
        look = -1;
      }

      const blast = t - BLAST;
      const sunk = index >= 8;
      if (look !== index) {
        look = index;
        for (const mesh of modern) mesh.visible = rest;
        for (const mesh of wartime) mesh.visible = !rest;
        stage.mood(
          sea
            ? DAWN
            : index === 2
              ? ALOFT
              : rest
                ? TODAY
                : sunk
                  ? SMOKED
                  : MORNING,
          1
        );
        env.uCover.value = index === 2 ? 0.44 : index === 6 ? 0.2 : 0;
        env.uSlab.value.set(1.15, index === 6 ? 1.5 : 1.9);
        env.uGap.value = 0;
        env.uHole.value = 0;
        ground.uniforms.uWreck.value.set(
          ...row(0, 0),
          rest ? -U[0] : 0,
          rest ? -U[1] : 0
        );
        oklahoma.aft.visible = oklahoma.fore.visible = !rest && index < 9;
        pose(tennessee);
        pose(westVirginia, sunk ? -0.0062 : 0, 0, sunk ? 0.03 : 0);
        pose(
          oklahoma,
          index === 9 ? -0.0035 : 0,
          0,
          index === 9 ? 2.62 : index === 8 ? 0.6 : 0
        );
        keel.visible = index === 9;
        keel.position.copy(oklahoma.hull.position);
        keel.rotation.copy(oklahoma.hull.rotation);
        for (const mesh of fish) mesh.visible = index === 4;
        for (const mesh of shells) mesh.visible = index === 6;
        if (index === 0) stage.shadow(0.06, 0, 0.17, 0.01);
        else if (index === 1) stage.shadow(0.4, 0.4, 1.4);
        else if (index === 2) stage.shadow(-2.6, -13.4, 0.3, 3);
        else if (index === 3) stage.shadow(0.62, 0.12, 0.72);
        else if (index === 4) stage.shadow(...row(-0.4, 0.2), 0.5);
        else if (index === 5) stage.shadow(...row(-0.38, 0.02), 0.16);
        else if (index === 6) stage.shadow(...row(0, 0), 0.9);
        else if (index === 7) stage.shadow(...row(-0.03, 0.01), 0.16);
        else if (index === 8) stage.shadow(0.7, 0.2, 0.8);
        else if (index === 9) stage.shadow(...row(-0.24, 0.02), 0.34);
        else stage.shadow(mx, mz, 0.075);
      } else if (index === 0 || index === 2 || index === 4 || index === 7)
        stage.sun.shadow.needsUpdate = true;

      if (index === 5) {
        const list = ramp(25.2, HIGH, t);
        pose(oklahoma, -0.0006 * list, 0, 0.16 * list);
        pose(westVirginia, 0, 0, 0.05 * ramp(27, HIGH, t));
        stage.sun.shadow.needsUpdate = true;
      }
      if (index >= 7 && !rest) {
        const fall = sunk ? 1 : ramp(0.4, 2.8, blast);
        pose(arizona, -0.0068 * fall, -0.022 * fall, 0);
        const { fore } = arizona;
        fore.rotation.x = 0.022 * fall + 0.34 * fall;
        fore.position.y = -0.0068 * fall - 0.0035 * fall;
        const [x, z] = row(-0.005 * fall, 0);
        fore.position.x = x;
        fore.position.z = z;
        vestal.rotation.z = 0.05 * fall;
      } else if (!rest) pose(arizona);

      wash.begin();
      if (sea) {
        for (const [i, [mesh, x0, z, l, b]] of fleet.entries()) {
          const x = x0 + 0.0138 * (index ? t - FLEET : t);
          const r = ocean.ride(x, z, SAILING, l, b);
          mesh.position.set(x, r.y * 0.8, z);
          mesh.rotation.set(-r.pitch * 1.3, SAILING, r.roll, "YXZ");
          if (i < 12) wash.wake(x, z, SAILING, l, b, 1, l * 5.5);
        }
      } else if (index === 4) {
        RELEASE.forEach((drop, i) => {
          const [u, n] = AIM[i]!;
          const s = t - drop;
          const mesh = fish[i]!;
          mesh.visible = s > 0 && s < 1.92;
          if (s <= 0) return;
          const p = steady(RUNS[i]!, drop, drop, slung);
          const loose = Math.max(0, 1 - s / 0.8) ** 2;
          mesh.rotation.set(-p.pitch + 0.17 * s, p.yaw, p.roll * loose, "YXZ");
          mesh.position.copy(SLUNG).applyEuler(mesh.rotation);
          const [x, z] = row(0, -0.074 * Math.min(s, 1.9));
          const [ox, oz] = row(0, 0);
          mesh.position.x += p.x + x - ox;
          mesh.position.y += p.y - (p.y - 0.0008) * (s / 1.9) ** 2;
          mesh.position.z += p.z + z - oz;
          if (s > 1.9) {
            const swim = (s - 1.9) * TORPEDO;
            const [tx, tz] = row(u, n + 0.55 - 0.1406 - swim);
            wash.wake(
              tx,
              tz,
              Math.PI + Math.atan2(N[0], N[1]),
              0.006,
              0.0022,
              0.9,
              Math.max(0.01, swim)
            );
            wash.spot(
              ...row(u, n + 0.55 - 0.137),
              0.012 + 0.004 * (s - 1.9),
              0.9 * (1 - ramp(3, 7, s))
            );
          }
        });
      } else if (index === 5) {
        for (const [hit, u, s] of STRIKES) {
          const left = hit - t;
          const to = Math.PI + Math.atan2(N[0], N[1]);
          if (left > 0) {
            const [x, z] = row(u, 0.056 + left * TORPEDO);
            wash.wake(x, z, to, 0.006, 0.0026, 1, 0.24);
          } else {
            const [x, z] = row(u, 0.056);
            wash.wake(x, z, to, 0.006, 0.0026, 1 - ramp(0.4, 2.4, -left), 0.24);
            wash.spot(
              ...row(u, 0.062),
              (0.012 + 0.02 * ramp(0, 1.6, -left)) * s,
              1 - 0.5 * ramp(1.5, 5, -left)
            );
          }
        }
      } else if (index === 7 && blast > 0) {
        wash.spot(
          ...row(-0.05, 0.02),
          0.03 + 0.07 * ramp(0, 1.4, blast),
          0.8 * (1 - ramp(1, 4, blast))
        );
      }
      if (index === 9)
        boats.forEach((boat, i) => {
          const [u, n, du, dn] = [
            [-0.36, 0.13, 0.0052, -0.0016],
            [-0.16, 0.17, -0.0044, -0.002],
            [-0.5, 0.17, 0.0048, 0.0006],
          ][i]!;
          const s = t - AFTER;
          const [x, z] = row(u! + du! * s, n! + dn! * s);
          const [px, pz] = row(u! + du! * (s - 1), n! + dn! * (s - 1));
          const yaw = Math.atan2(x - px, z - pz);
          boat.position.set(x, Math.sin(t * 2 + i) * 0.0001, z);
          boat.rotation.set(
            -0.03,
            yaw,
            Math.sin(t * 1.4 + i * 2) * 0.03,
            "YXZ"
          );
          wash.wake(x, z, yaw, 0.0135, 0.0038, 0.8, 0.09);
        });
      else for (const boat of boats) boat.visible = false;
      if (index === 9) for (const boat of boats) boat.visible = true;

      if (index === 4) {
        const p = lead(t);
        const back = 0.07 - 0.016 * ramp(RUN, HITS, t);
        const side = 0.012;
        const [ox, oz] = [N[0] * back + U[0] * side, N[1] * back + U[1] * side];
        const ey = p.y + 0.0075;
        runShot.eye = [
          [t, p.x + ox, ey, p.z + oz],
          [t + 1, p.x + ox, ey, p.z + oz],
        ];
        const tx = p.x - N[0] * 0.13 + U[0] * 0.007;
        const tz = p.z - N[1] * 0.13 + U[1] * 0.007;
        const ty = ey - 0.0145;
        runShot.focus!.set(p.x - N[0] * 0.06, ty, p.z - N[1] * 0.06);
        runShot.look = [
          [t, tx, ty, tz],
          [t + 1, tx, ty, tz],
        ];
      } else if (index === 6) {
        const [x, y, z] = highAt(t, 0);
        const eye: [number, number, number] = [
          x - U[0] * 0.0165 + N[0] * 0.005,
          y + 0.0062,
          z - U[1] * 0.0165 + N[1] * 0.005,
        ];
        highShot.eye = [
          [t, ...eye],
          [t + 1, ...eye],
        ];
        const tilt = 0.6 + 0.6 * ramp(HIGH + 0.5, MAGAZINE - 0.3, t);
        const out = Math.cos(tilt) * 0.04;
        const target: [number, number, number] = [
          eye[0] + U[0] * out,
          eye[1] - Math.sin(tilt) * 0.04,
          eye[2] + U[1] * out,
        ];
        highShot.focus!.set(
          target[0] - N[0] * 0.009,
          target[1],
          target[2] - N[1] * 0.009
        );
        highShot.look = [
          [t, ...target],
          [t + 1, ...target],
        ];
        shells.forEach((mesh, i) => {
          const f = Math.max(0, t - DROP - i * 0.12);
          const [bx, by, bz] = highAt(t, i);
          const fell = 0.5 * 0.0098 * f * f * 1.5;
          mesh.position.set(
            bx - U[0] * f * 0.002,
            by - 0.00125 - fell,
            bz - U[1] * f * 0.002
          );
          mesh.rotation.set(
            0.5 * ramp(0, 2.2, f),
            Math.atan2(U[0], U[1]),
            0,
            "YXZ"
          );
        });
      }

      const flash = blast > 0 && index === 7 ? blast : -1;
      env.uBurstPos.value.set(
        ...spot(-0.045, 0.004, 0.05 + 0.05 * ramp(0, 1.5, Math.max(0, blast)))
      );
      if (flash >= 0) {
        const glow =
          0.5 *
          ramp(0, 0.05, flash) *
          (Math.exp(-flash / 0.35) + 0.22 * Math.exp(-flash / 1.6));
        env.uBurstLight.value.setRGB(glow, glow * 0.56, glow * 0.24);
        env.uShock.value = 0.36 * flash + 0.03;
        stage.rim = 0.8 * (1 - ramp(0.2, 1.3, flash));
      } else {
        const hit =
          index === 5
            ? STRIKES.reduce(
                (sum, [at]) => sum + (t > at ? Math.exp((at - t) / 0.12) : 0),
                0
              )
            : 0;
        if (hit > 0.01) {
          const last = STRIKES.filter(([at]) => t > at).at(-1)!;
          env.uBurstPos.value.set(...spot(last[1], 0.06, 0.008));
          env.uBurstLight.value.setRGB(0.012 * hit, 0.007 * hit, 0.003 * hit);
        } else if (index === 9) {
          const flick = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 7.3);
          env.uBurstPos.value.set(...spot(-0.05, 0.02, 0.012));
          env.uBurstLight.value.setRGB(
            0.011 * flick,
            0.0044 * flick,
            0.0012 * flick
          );
        } else env.uBurstLight.value.setRGB(0, 0, 0);
        env.uShock.value = 0;
        stage.rim = 0;
      }

      const since = blast - ARRIVAL;
      let shake = index === 7 && since > 0 ? 0.006 * Math.exp(-since * 1.6) : 0;
      if (index === 5)
        for (const [at] of STRIKES)
          if (t > at + 0.5) shake += 0.0028 * Math.exp(-(t - at - 0.5) * 3);
      if (index === 4) shake = 0.00035;
      frameShot(stage.camera, shot, t, shake);
      if (sea) ocean.update(t);
      drawPlanes(t, index);
      fx.update(t);

      mirror.on = index !== 1 && index !== 2 && index !== 6;
      stage.exposure = sea
        ? 1.6
        : index === 2
          ? 1.45
          : rest
            ? 1.5
            : sunk
              ? 1.6
              : 1.56;
      stage.saturation = sunk && !rest ? 1.06 : 1.24;
      stage.vignette = sunk && !rest ? 0.32 : 0.2;
      stage.bloom = sea ? 0.05 : flash >= 0 ? 0.018 : 0.03;
      stage.flash = flash >= 0 ? 0.26 * (1 - ramp(0.02, 0.4, flash)) : 0;
      if (flash >= 0)
        stage.exposure =
          1.56 - 0.7 * ramp(0, 0.2, flash) * (1 - ramp(0.8, 3, flash));
    };
  },
};

export default scene;
