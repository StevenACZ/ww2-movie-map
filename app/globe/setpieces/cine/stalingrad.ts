import { type Object3D, Vector3 } from "three";
import type { SoundCue } from "../audio";
import {
  Convoy,
  floe,
  katyusha,
  longboat,
  oar,
  RAIL,
  rocket,
  sled,
  still,
  t34,
} from "./convoy";
import type { Mood } from "./env";
import { Fx, type Window } from "./fx";
import { blast, chunks, dustwave, geyser, shellburst } from "./havoc";
import { junkers } from "./junkers";
import { Mirror } from "./mirror";
import { kurgan, kurganHeight, motherland, roundDance } from "./monuments";
import { Ocean } from "./ocean";
import {
  Crowd,
  distant,
  type Dress,
  figure,
  MOTHER,
  PRISONER,
  PRISONER_WRAPPED,
  RIFLEMAN,
  seated,
  speck,
  VISITOR,
  WHITE_SMOCK,
} from "./people";
import { Flight, fly, heading, type Leg } from "./planes";
import { Quarter, shell, type Site } from "./ruins";
import type { CineDef } from "./scene";
import {
  frameShot,
  type Key,
  noise,
  ramp,
  type Shot,
  shotIndex,
} from "./shots";
import { type Plume, Plumes } from "./smoke";
import { LAMPS, Snowfall, Snowfield, Yard } from "./snow";
import {
  birch,
  bluff,
  iceSheet,
  lamp,
  rubble,
  stack,
  tram,
  tussock,
} from "./steppe";
import { Streaks, type Tracer, tracers, Trails } from "./streaks";
import { box, rod } from "../../arsenal/parts";
import { Wash } from "./wash";
import { yak } from "./yak";

const M = 0.001;
const FALLS = 2.5;
const RIVER = 6.5;
const CITY = 13;
const GUNS = 19.5;
const PACE = 0.002;
const SALVO = 24;
const ARMOR = 31;
const LINK = 37.5;
const AIR = 43;
const STREET = 49.5;
const COLUMN = 56;
const TODAY = 64;
const END = 75;

const SMOKE = 0;
const SPRAY = 1;
const GLOW = 2;

type Triple = [number, number, number];

function pan(from: number, to: number, a: Triple, b: Triple): Key[] {
  return [
    [from, ...a],
    [to, ...b],
  ];
}

const MOODS: Mood[] = [
  {
    azimuth: 238,
    elevation: 20,
    sun: 0xffb27a,
    sunPower: 2.5,
    zenith: 0x54504e,
    horizon: 0xa67f5c,
    ground: 0x3a2f27,
    haze: 1.5,
    hazeHeight: 0.35,
  },
  {
    azimuth: 150,
    elevation: 38,
    sun: 0x7d93bd,
    sunPower: 0.55,
    zenith: 0x080b14,
    horizon: 0x2c1811,
    ground: 0x0d0b0b,
    haze: 0.7,
    hazeHeight: 0.2,
  },
  {
    azimuth: 128,
    elevation: 17,
    sun: 0xffe0bd,
    sunPower: 2.7,
    zenith: 0x5c7492,
    horizon: 0xc2c6c8,
    ground: 0x5c6167,
    haze: 0.85,
    hazeHeight: 0.18,
  },
  {
    azimuth: 118,
    elevation: 5,
    sun: 0xb9c4d6,
    sunPower: 0.8,
    zenith: 0x4a5668,
    horizon: 0x8a95a3,
    ground: 0x4a525c,
    haze: 9,
    hazeHeight: 0.08,
  },
  {
    azimuth: 118,
    elevation: 5,
    sun: 0xb9c4d6,
    sunPower: 0.7,
    zenith: 0x37424f,
    horizon: 0x717c8a,
    ground: 0x3f464f,
    haze: 4.4,
    hazeHeight: 0.09,
  },
  {
    azimuth: 32,
    elevation: 12,
    sun: 0xffdcb4,
    sunPower: 2.8,
    zenith: 0x60788f,
    horizon: 0xc4c5c2,
    ground: 0x5b6167,
    haze: 1.7,
    hazeHeight: 0.07,
  },
  {
    azimuth: 236,
    elevation: 11,
    sun: 0xffc48a,
    sunPower: 3,
    zenith: 0x5b7596,
    horizon: 0xd0bfa8,
    ground: 0x5c5f64,
    haze: 0.7,
    hazeHeight: 0.12,
  },
  {
    azimuth: 142,
    elevation: 19,
    sun: 0xffe8cc,
    sunPower: 2.9,
    zenith: 0x4c78a6,
    horizon: 0xc0cbd3,
    ground: 0x727a83,
    haze: 0.34,
    hazeHeight: 0.4,
  },
  {
    azimuth: 212,
    elevation: 12,
    sun: 0xffd9b0,
    sunPower: 1.9,
    zenith: 0x66788c,
    horizon: 0xbfc2c4,
    ground: 0x596069,
    haze: 2.3,
    hazeHeight: 0.12,
  },
  {
    azimuth: 118,
    elevation: 9.5,
    sun: 0xffdab0,
    sunPower: 3,
    zenith: 0x4f74a0,
    horizon: 0xc9c9c6,
    ground: 0x646c76,
    haze: 0.55,
    hazeHeight: 0.2,
  },
  {
    azimuth: 9,
    elevation: 10.5,
    sun: 0xffb884,
    sunPower: 3.1,
    zenith: 0x48699a,
    horizon: 0xe0b498,
    ground: 0x5f6470,
    haze: 0.5,
    hazeHeight: 0.3,
  },
];

const EXPOSURE = [1.35, 1.75, 1.35, 1.95, 1.6, 1.3, 1.25, 1.3, 1.4, 1.25, 1.2];
const SATURATION = [
  1.16, 1.2, 1.12, 1.02, 1.12, 1.1, 1.18, 1.18, 1.02, 1.1, 1.2,
];

const RUN_X = 0.0;
const RUN_Z = 0.0062;

const shots: Shot[] = [
  {
    at: 0,
    eye: pan(0, RIVER, [-0.0106, 0.0017, 0.0112], [-0.0022, 0.0023, 0.0138]),
    look: pan(0, RIVER, [-0.0008, 0.0029, 0], [-0.0022, 0.0036, -0.006]),
    fov: [
      [0, 44],
      [RIVER, 40],
    ],
    near: 0.0004,
    follow: pan(0, RIVER, [-0.0012, 0.0036, -0.002], [-0.0016, 0.0048, -0.014]),
  },
  { at: RIVER, eye: [], look: [], fov: [[0, 44]], near: 0.0004, tall: 0.88 },
  {
    at: CITY,
    eye: [
      [CITY, 0.016, 0.078, 0.37],
      [CITY + 1.9, 0.0085, 0.034, 0.215],
      [CITY + 3.7, 0.0052, 0.0072, 0.088],
      [CITY + 5, 0.0044, 0.0026, 0.0475],
      [GUNS, 0.0036, 0.0019, 0.0335],
    ],
    look: [
      [CITY, -0.006, 0.02, 0.12],
      [CITY + 1.9, -0.002, 0.008, 0.06],
      [CITY + 3.7, -0.0004, 0.0034, 0.012],
      [CITY + 5, -0.0008, 0.0028, 0],
      [GUNS, -0.0012, 0.0031, 0],
    ],
    fov: [
      [CITY, 44],
      [GUNS, 38],
    ],
    near: 0.0006,
    tall: 0.8,
    follow: [
      [CITY, 0, 0.012, 0.1],
      [CITY + 3.7, 0, 0.003, 0.012],
      [GUNS, -0.0006, 0.0026, 0.004],
    ],
  },
  { at: GUNS, eye: [], look: [], fov: [[0, 42]], near: 0.0004, tall: 0.9 },
  {
    at: SALVO,
    eye: pan(SALVO, ARMOR, [0.0232, 0.0018, 0.0142], [0.0262, 0.0044, 0.0205]),
    look: pan(
      SALVO,
      ARMOR,
      [0.0045, 0.0048, 0.0036],
      [-0.0065, 0.0098, 0.0078]
    ),
    fov: [
      [SALVO, 48],
      [ARMOR, 54],
    ],
    near: 0.0005,
    follow: pan(
      SALVO,
      ARMOR,
      [0.0085, 0.0046, 0.0036],
      [0.002, 0.0088, 0.0078]
    ),
  },
  { at: ARMOR, eye: [], look: [], fov: [[0, 40]], near: 0.0004 },
  {
    at: LINK,
    eye: pan(LINK, AIR, [0.0046, 0.0015, 0.0104], [-0.0004, 0.0017, 0.0072]),
    look: pan(LINK, AIR, [-0.0004, 0.0014, 0], [0.0001, 0.0013, -0.0005]),
    follow: pan(LINK, AIR, [0.0004, 0.0014, 0], [0.0011, 0.0013, -0.0005]),
    fov: [
      [LINK, 46],
      [AIR, 36],
    ],
    near: 0.0004,
    tall: 0.82,
  },
  { at: AIR, eye: [], look: [], fov: [[0, 42]], near: 0.001 },
  { at: STREET, eye: [], look: [], fov: [[0, 40]], near: 0.0003 },
  {
    at: COLUMN,
    eye: [
      [COLUMN, 0.0052, 0.00155, 0.019],
      [COLUMN + 3, 0.0056, 0.0021, 0.0205],
      [COLUMN + 5.6, 0.013, 0.012, 0.034],
      [TODAY, 0.026, 0.031, 0.052],
    ],
    look: [
      [COLUMN, -0.0006, 0.00125, 0.004],
      [COLUMN + 3, -0.0014, 0.0011, 0],
      [COLUMN + 5.6, -0.016, 0, -0.045],
      [TODAY, -0.05, 0, -0.15],
    ],
    fov: [
      [COLUMN, 40],
      [TODAY, 46],
    ],
    near: 0.0004,
  },
  {
    at: TODAY,
    eye: pan(TODAY, END, [0.0072, 0.0017, 0.3262], [0.006, 0.0027, 0.3178]),
    follow: pan(TODAY, END, [-0.0052, 0.0165, 0.16], [-0.0014, 0.0205, 0.14]),
    look: pan(TODAY, END, [0.0018, 0.0215, 0.1], [0.0004, 0.027, 0.08]),
    orbit: {
      at: new Vector3(0, 0.05, 0),
      pitch: [-0.2, 0.7],
      zoom: [0.35, 1.3],
    },
    fov: [
      [TODAY, 44],
      [END, 41],
    ],
    near: 0.0006,
  },
];

const TRUCKS = 9;
const GAP = 0.0092;
const truckX = (i: number) => 0.012 - i * GAP;
const RAILS = Array.from({ length: 16 }, (_, k) => ({
  x: ((k % 8) - 3.5) * 0.24,
  up: k < 8 ? 0.15 : -0.15,
}));
const firing = (i: number, k: number) =>
  SALVO +
  0.4 +
  ((i * 5) % TRUCKS) * 0.21 +
  k * 0.36 +
  (k ? 0.26 * (noise(i * 3.7 + k * 5.1) - 0.5) : 0);

const THRUST = 0.34;
const BURNOUT = 0.95;

function flown(age: number) {
  if (age <= 0) return 0;
  if (age < BURNOUT) return 0.5 * THRUST * age * age;
  return 0.5 * THRUST * BURNOUT ** 2 + THRUST * BURNOUT * (age - BURNOUT);
}

const UP = Math.sin(RAIL.tilt);
const OUT = Math.cos(RAIL.tilt);

function rocketAt(i: number, k: number, t: number, out: Triple): Triple {
  const { x, up } = RAILS[k]!;
  const s = flown(t - firing(i, k));
  const turn = (noise(i * 17 + k * 3) - 0.5) * 0.07;
  out[0] = truckX(i) + x * M + s * turn;
  out[1] =
    (RAIL.y + up * OUT + 0.5 * UP) * M +
    s * (UP + (noise(k * 5 + i) - 0.5) * 0.05);
  out[2] = (RAIL.z - up * UP + 0.5 * OUT) * M + s * OUT;
  return out;
}

const TANKS: [x: number, z: number, yaw: number][] = [
  [0.0003, -0.004, 0],
  [-0.0145, -0.021, 0.03],
  [0.0165, -0.026, -0.03],
  [-0.033, -0.046, 0.02],
  [0.036, -0.052, -0.05],
  [-0.055, -0.078, 0.04],
  [0.06, -0.083, -0.03],
  [0.004, -0.082, 0],
  [-0.018, -0.112, 0],
  [0.03, -0.12, 0],
];
const TANK_SPEED = 0.0078;

const RIDERS: [x: number, y: number, z: number, yaw: number][] = [
  [-0.62, 1.76, -1.35, -1.4],
  [0.66, 1.76, -1.2, 1.5],
  [-0.1, 1.78, -2.05, 3.0],
  [0.5, 1.78, -1.9, 2.4],
  [-0.62, 1.76, -0.62, -1.7],
];

const PAIRS = Array.from({ length: 13 }, (_, i) => {
  const deep = i < 3 ? 0 : i < 8 ? 1 : 2;
  const x =
    [-1.5, 1.25, 3.6, -4.6, -2.7, 0.2, 2.7, 5.4, -6.5, -3.4, -0.6, 1.8, 4.7][
      i
    ]! * M;
  const z = ([0.9, 0.1, 1.2][i % 3]! - deep * 3.4) * M;
  return {
    x,
    z,
    from: (9 + 6 * noise(i * 3.1)) * M,
    speed: (3.3 + 0.9 * noise(i * 5.3)) * M,
    lag: 0.55 * noise(i * 7.7),
    turn: (noise(i * 2.3) - 0.5) * 0.7,
  };
});

const ROW = 0.00165;
const MARCH = 0.0011;

function lane(s: number, out: { x: number; z: number; yaw: number }) {
  const u = Math.max(0, s);
  out.x = -0.13 * (1 - Math.cos(u * 4.6)) - 0.02 * Math.sin(u * 9) * u;
  out.z = 0.012 - s;
  const dx =
    -0.13 * 4.6 * Math.sin(u * 4.6) -
    0.02 * (Math.sin(u * 9) + 9 * u * Math.cos(u * 9));
  out.yaw = Math.atan2(s > 0 ? -dx : 0, 1);
}

const FLOATS: Leg[][] = [
  [
    [AIR - 0.4, -0.02, 0.145, -0.3],
    [AIR + 1.4, -0.006, 0.1, -0.125],
    [AIR + 2.7, 0.003, 0.077, -0.05],
    [AIR + 3.6, 0.011, 0.083, 0.012],
    [AIR + 4.6, 0.03, 0.104, 0.09],
    [AIR + 6.6, 0.1, 0.17, 0.24],
  ],
  [
    [AIR + 1.2, -0.075, 0.15, -0.3],
    [AIR + 3.2, -0.045, 0.1, -0.12],
    [AIR + 4.4, -0.03, 0.078, -0.052],
    [AIR + 5.3, -0.024, 0.086, 0.01],
    [AIR + 6.4, -0.03, 0.12, 0.1],
  ],
];
const CRUISE = 0.056;
const HIT = AIR + 2.35;

const JUNKERS: Triple[] = [
  [0, 0.064, 0],
  [-0.031, 0.068, -0.036],
  [0.034, 0.061, -0.045],
  [-0.064, 0.072, -0.078],
  [0.006, 0.07, -0.098],
];

function transport(t: number, i: number): Triple {
  const [x, y, z] = JUNKERS[i]!;
  const s = t - AIR;
  const hurt = i === 0 ? Math.max(0, t - HIT - 0.5) : 0;
  return [
    x - 0.0009 * hurt * hurt,
    y + Math.sin(t * 0.9 + i * 2) * 0.0007 - 0.0017 * hurt * hurt,
    z + CRUISE * s - 0.0008 * hurt * hurt,
  ];
}

const cue = (
  at: number,
  kind: SoundCue["kind"],
  level: number,
  more: Partial<SoundCue> = {}
): SoundCue => ({ at, kind, level, ...more });

const scene: CineDef = {
  heavy: 30,
  shots,
  labels: [
    {
      text: { en: "BM-13 Katyusha", es: "BM-13 Katiusha" },
      from: GUNS + 0.5,
      to: SALVO - 0.2,
      at: (t, out) => out.set(truckX(3), 0.0046, 0),
    },
    {
      text: "T-34",
      from: ARMOR + 0.4,
      to: ARMOR + 4.4,
      at: (t, out) =>
        out.set(TANKS[0]![0], 0.0034, TANKS[0]![1] + TANK_SPEED * (t - ARMOR)),
    },
    {
      text: "Junkers Ju 52",
      from: AIR + 0.4,
      to: AIR + 2.4,
      at: (t, out) => {
        const [x, y, z] = transport(t, 0);
        out.set(x, y + 0.006, z);
      },
    },
    {
      text: { en: "Yak-1", es: "Yak-1" },
      from: AIR + 2.7,
      to: AIR + 4.3,
      at: (t, out) => {
        const p = fly(FLOATS[0]!, t, spare);
        out.set(p.x, p.y + 0.004, p.z + CRUISE * (t - AIR));
      },
    },
    {
      text: { en: "The Motherland Calls", es: "La Madre Patria llama" },
      from: TODAY + 1.2,
      to: TODAY + 6.4,
      at: (_t, out) => out.set(-0.0095, 0.113, 0.004),
    },
  ],
  cues: [
    cue(0, "fire", 0.95, { length: 6.8, offset: 2, fade: [0.25, 0.4] }),
    cue(1.05, "far", 0.5, { distance: 0.8, pan: 0.4 }),
    cue(2.1, "far", 0.42, { distance: 0.95, pan: -0.5, rate: 0.88 }),
    cue(0.3, "boots", 0.4, { length: 3.4, rate: 1.2, fade: [0, 1.2] }),
    cue(FALLS + 0.12, "collapse", 1, { length: 4.1, fade: [0, 0.6] }),
    cue(5.2, "boom", 0.42, { distance: 0.75, pan: 0.2, length: 1.6 }),
    cue(RIVER - 0.1, "shore", 0.28, {
      length: 6.9,
      offset: 4,
      distance: 0.25,
      fade: [0.3, 0.5],
    }),
    cue(RIVER, "fire", 0.28, {
      length: 6.7,
      offset: 9,
      distance: 1.1,
      fade: [0.4, 0.4],
    }),
    ...(
      [
        [6.75, 0.2, 0, 0.94, -0.5, 0.6],
        [7.35, 0.4, 2.1, 1, 0.12, 0.3],
        [9.25, 0.18, 4.2, 1.05, -0.5, 0.6],
        [9.85, 0.37, 4.2, 0.95, 0.12, 0.3],
        [11.7, 0.2, 2.1, 1.08, 0.5, 0.6],
        [12.3, 0.37, 0, 1.03, 0.12, 0.3],
      ] as const
    ).map(([at, level, offset, rate, pan, distance]) =>
      cue(at, "oar", level, {
        length: Math.min(1.95, CITY + 0.1 - at),
        offset,
        rate,
        fade: [0.02, 0.2],
        pan,
        distance,
      })
    ),
    ...(
      [
        [0.8, 0.5, -0.4, 1.12, 0.3, 1.1],
        [2.05, 0.85, 0.3, 0.82, 0.9, 0.8],
        [3.35, 0.66, -0.3, 1.28, 0.1, 1.2],
        [4.8, 0.42, 0.5, 0.74, 0.7, 0.9],
        [5.75, 0.6, -0.5, 1.02, 0.45, 0.7],
      ] as const
    ).flatMap(([after, level, side, rate, thump, spray]) => [
      cue(RIVER + after, "depth", level * thump, {
        length: 0.8,
        distance: 0.3,
        pan: side,
        rate,
        fade: [0, 0.45],
      }),
      cue(RIVER + after + 0.06, "splash", level * 0.6 * spray, {
        distance: 0.2,
        pan: side,
        rate: 0.4 + 0.6 * rate,
      }),
    ]),
    cue(7.9, "gunfire", 0.3, { distance: 1.15, length: 0.45, pan: 0.5 }),
    cue(10.6, "gunfire", 0.3, { distance: 1.2, length: 0.5, pan: -0.2 }),
    cue(CITY - 0.1, "wind", 0.8, {
      length: 6.8,
      offset: 3,
      fade: [0.25, 0.5],
    }),
    cue(CITY + 0.8, "fire", 0.36, {
      length: 5.9,
      offset: 6,
      distance: 0.7,
      fade: [2.6, 0.4],
    }),
    cue(CITY + 1.8, "gunfire", 0.34, {
      distance: 0.95,
      length: 0.5,
      pan: -0.3,
    }),
    cue(CITY + 1.85, "far", 0.4, { distance: 0.95, pan: 0.3 }),
    cue(CITY + 2.4, "troop", 0.5, {
      length: 4.2,
      rate: 1.4,
      fade: [1.2, 0.35],
    }),
    cue(CITY + 3, "boom", 0.8, { distance: 0.35, pan: -0.5, length: 1.3 }),
    cue(CITY + 3.6, "gunfire", 0.32, { distance: 0.5, length: 0.45, pan: 0.4 }),
    cue(CITY + 4.2, "blast", 0.95, { distance: 0.12, pan: 0.4, length: 0.8 }),
    cue(CITY + 5.4, "blast", 1, {
      distance: 0.06,
      pan: -0.4,
      length: 1.2,
      rate: 0.88,
    }),
    cue(CITY + 5.95, "gunfire", 0.4, { distance: 0.3, length: 0.42, pan: 0.2 }),
    cue(GUNS - 0.15, "wind", 0.85, {
      length: 5.1,
      offset: 9,
      rate: 0.86,
      fade: [0.4, 0.9],
    }),
    cue(GUNS + 0.1, "steps", 0.62, {
      length: 3.7,
      offset: 15.6,
      fade: [0.05, 1],
    }),
    ...RAILS.map((_, k) => {
      const at = firing(0, k);
      return cue(at, "rocket", k ? 0.6 + 0.36 * noise(k * 7) : 1, {
        length: Math.min(1.25, ARMOR + 0.25 - at),
        offset: 1.3 * ((k * 3) % 4),
        pan: 0.45 - 0.3 * noise(k * 3),
        rate: 0.88 + 0.26 * noise(k * 5),
        fade: [0.002, 0.25],
      });
    }),
    ...[1, 3, 2, 5, 4, 6, 3, 2, 1, 2].map((truck, n) => {
      const at = SALVO + 1 + n * 0.64 + 0.3 * (noise(n * 4.3) - 0.5);
      return cue(at, "rocket", (n > 7 ? 0.42 : 0.26) - truck * 0.015, {
        length: 1.1,
        offset: 1.3 * (n % 4),
        distance: 1.1 + truck * 0.13,
        pan: -0.2 - truck * 0.09,
        rate: 0.72 + 0.16 * noise(n * 11),
        fade: [0.002, 0.25],
      });
    }),
    cue(SALVO + 0.5, "blast-tail", 0.27, {
      length: 6.4,
      distance: 0.3,
      fade: [0, 0.8],
    }),
    ...(
      [
        [-0.35, 4.86, 0.55, 0.25, 0.05],
        [4.75, 5.78, 0.16, 0.05, 0.1],
        [5.07, 5.78, 0.2, 0.04, 0.1],
        [5.7, 6.7, 0.55, 0.12, 0.25],
      ] as const
    ).map(([from, to, level, rise, fall]) =>
      cue(ARMOR + from, "tracks", level, {
        length: to - from,
        offset: from + 0.35,
        fade: [rise, fall],
      })
    ),
    cue(ARMOR - 0.1, "wind", 0.45, {
      length: 6.7,
      offset: 5,
      fade: [0.3, 0.4],
    }),
    ...(
      [
        [0.73, 0.7, 0.86, -0.4],
        [3.13, 0.75, 1.12, -0.5],
        [5.47, 1.6, 1.2, -0.5],
      ] as const
    ).map(([after, level, rate, pan]) =>
      cue(ARMOR + after, "sand", level, {
        length: 0.42,
        rate,
        pan,
        fade: [0, 0.3],
      })
    ),
    cue(ARMOR + 0.62, "blast", 0.8, {
      distance: 0.15,
      pan: -0.4,
      length: 0.66,
      rate: 0.92,
      fade: [0, 0.5],
    }),
    cue(ARMOR + 1.45, "cannon", 0.8, {
      distance: 0.4,
      pan: -0.3,
      length: 0.46,
      fade: [0, 0.34],
    }),
    cue(ARMOR + 1.95, "sand", 0.9, {
      distance: 0.08,
      pan: 0.5,
      length: 0.78,
      fade: [0, 0.5],
    }),
    cue(ARMOR + 2.75, "cannon", 0.8, {
      distance: 0.35,
      pan: 0.4,
      length: 0.38,
      fade: [0, 0.3],
    }),
    cue(ARMOR + 3.02, "blast", 0.95, {
      rate: 1.06,
      distance: 0.04,
      pan: -0.5,
      length: 0.7,
      fade: [0, 0.5],
    }),
    cue(ARMOR + 4.45, "sand", 0.85, {
      distance: 0.12,
      pan: 0.5,
      rate: 0.9,
      length: 0.44,
      fade: [0, 0.32],
    }),
    cue(ARMOR + 4.95, "cannon", 1, {
      distance: 0.12,
      pan: -0.3,
      length: 0.46,
      fade: [0, 0.32],
    }),
    cue(ARMOR + 5.28, "blast", 1, {
      distance: 0.08,
      pan: -0.5,
      length: 1,
      rate: 0.84,
      fade: [0, 0.6],
    }),
    cue(LINK - 0.15, "wind", 0.85, {
      length: 5.8,
      offset: 12,
      rate: 0.94,
      fade: [0.3, 0.4],
    }),
    cue(LINK - 0.05, "troop", 1, { length: 4.1, rate: 1.3, fade: [0.1, 2] }),
    cue(AIR - 0.1, "heavy-prop", 0.75, {
      length: 6.7,
      offset: 4,
      rate: 1.1,
      fade: [0.2, 0.35],
    }),
    cue(AIR, "wind", 0.7, {
      length: 6.6,
      offset: 1,
      rate: 1.2,
      fade: [0.2, 0.3],
    }),
    cue(AIR + 1.3, "gunfire", 0.62, { distance: 0.18, length: 0.75, pan: 0.4 }),
    cue(HIT, "blast", 0.9, { length: 0.8, pan: 0.1 }),
    cue(HIT + 0.05, "fire", 0.9, {
      length: 4.2,
      offset: 11,
      rate: 1.15,
      fade: [0.1, 0.8],
    }),
    cue(AIR + 1.1, "flyby", 0.75, { length: 4.6, rate: 1.15, pan: 0.6 }),
    cue(AIR + 3.45, "gunfire", 0.5, { distance: 0.4, length: 0.6, pan: -0.4 }),
    cue(STREET - 0.1, "wind", 0.55, {
      length: 6.8,
      offset: 7,
      rate: 0.9,
      fade: [0.5, 0.6],
    }),
    cue(STREET, "steps", 0.5, { length: 6.5, fade: [0.05, 0.4] }),
    cue(STREET, "sled", 0.95, { length: 6.5, pan: 0.15 }),
    cue(COLUMN - 0.1, "troop", 1, {
      length: 7.6,
      rate: 0.82,
      offset: 3,
      fade: [0.4, 4],
    }),
    cue(COLUMN + 0.4, "wind", 0.95, {
      length: 8,
      offset: 2,
      rate: 1.05,
      fade: [4.5, 0.9],
    }),
    cue(TODAY - 0.3, "wind", 0.62, {
      length: 10.3,
      offset: 10,
      rate: 0.8,
      fade: [1.2, 2.4],
    }),
    cue(TODAY + 0.2, "steps", 0.34, {
      length: 8.7,
      offset: 6.7,
      distance: 0.15,
      fade: [0.8, 3],
    }),
  ],
  async build(stage) {
    const { env, scene: root, mobile } = stage;
    const sets: Object3D[][] = shots.map(() => []);
    const only = <T extends Object3D>(mesh: T, ...at: number[]): T => {
      for (const i of at) sets[i]!.push(mesh);
      return mesh;
    };
    const wash = new Wash();
    const water: Object3D[] = [];
    const mirror = new Mirror(stage, water);
    const ocean = new Ocean(stage, wash, mirror, {
      deep: 0x050b10,
      crest: 0x101f26,
      height: 0.32,
      wind: 70,
      foam: 0.1,
    });
    root.add(only(ocean.mesh, 1));
    water.push(ocean.mesh);
    const fx = new Fx(stage, mobile ? 1500 : 2600);
    scene.floor = (x, z, t) =>
      t >= TODAY
        ? Math.max(0, kurganHeight(Math.hypot(x, z) / M, Math.atan2(z, x))) * M
        : shotIndex(shots, t) === 1
          ? ocean.height(x, z)
          : 0;
    const streaks = new Streaks(stage, 420);
    const trails = new Trails(stage, TRUCKS * 16 + 60, THRUST, BURNOUT);
    await stage.breathe();

    const plaza = new Yard(0, 0.16, 0.42);
    layPlaza(plaza);
    const guns = new Yard(-0.02, 0, 0.09);
    const field = new Yard(0, -0.02, 0.13);
    const meet = new Yard(0, 0, 0.05);
    const plain = new Yard(0, 0.15, 0.7);
    const road = new Yard(-0.12, -0.28, 0.36);
    const hill = new Yard(0, 0.28, 0.2);
    layGuns(guns);
    layField(field);
    layMeet(meet);
    layPlain(plain);
    layRoad(road);
    layHill(hill);
    const yards = [
      plaza,
      plaza,
      plaza,
      guns,
      guns,
      field,
      meet,
      plain,
      plaza,
      road,
      hill,
    ];
    const textures = new Map(
      [...new Set(yards)].map((yard) => [yard, yard.texture(stage)])
    );
    const snow = only(
      new Snowfield(stage, textures.get(plaza)!) as unknown as Object3D
    ) as unknown as Snowfield;
    sets.forEach((set, i) => i !== 1 && set.push(snow.mesh));
    const flakes = new Snowfall(stage, mobile ? 1800 : 5200);
    await stage.breathe();

    const near = [
      shell({
        seed: 3,
        bays: 11,
        deep: 4,
        floors: 4,
        wall: 0xa99a80,
        loss: 0.34,
      }),
      shell({
        seed: 8,
        bays: 8,
        deep: 5,
        floors: 5,
        wall: 0x9c9384,
        loss: 0.46,
      }),
      shell({
        seed: 14,
        bays: 13,
        deep: 4,
        floors: 3,
        wall: 0x94866f,
        loss: 0.4,
      }),
    ];
    await stage.breathe();
    const far = [
      shell({
        seed: 21,
        bays: 10,
        deep: 4,
        floors: 4,
        wall: 0x968975,
        loss: 0.46,
        far: true,
      }),
      shell({
        seed: 33,
        bays: 7,
        deep: 5,
        floors: 5,
        wall: 0x8c8375,
        loss: 0.55,
        far: true,
      }),
    ];
    await stage.breathe();
    const quarters = (
      geometry: typeof near,
      sites: Site[],
      ...at: number[]
    ) => {
      geometry.forEach((shape, k) => {
        const own = sites.filter((_, i) => i % geometry.length === k);
        if (own.length)
          only(new Quarter(stage, shape.clone(), own).mesh, ...at);
      });
    };
    quarters(near, NEAR, 0, 2, 8);
    quarters(far, blocks(mobile ? 0.3 : 0.46), 0, 2, 8);
    quarters(far, SKYLINE, 1);
    quarters(far, EDGE, 9);
    await stage.breathe();

    const props = (
      geometry: ReturnType<typeof still>,
      sites: Site[],
      look: { lime?: number; frost?: number },
      ...at: number[]
    ) => {
      const mesh = new Convoy(stage, geometry, sites.length, look);
      mesh.begin();
      for (const { x, y = 0, z, yaw, size = 1 } of sites)
        mesh.put(x, y, z, yaw, 0, 0, size);
      mesh.end();
      only(mesh.mesh, ...at);
      return mesh;
    };
    const fountain = props(
      roundDance(),
      [{ x: 0, z: 0, yaw: 0.35 }],
      { frost: 0 },
      0,
      2,
      8
    );
    props(tram(), TRAMS, { frost: 0.9 }, 2, 8);
    props(stack(), STACKS, { frost: 0.4 }, 2, 8, 9);
    props(bluff(2400, 30), [{ x: 0, z: -0.17, yaw: 0 }], { frost: 0 }, 1);
    props(bluff(2400, 5), [{ x: 0, z: 0.42, yaw: Math.PI }], { frost: 0 }, 1);
    const ice = only(iceSheet(stage, 1.5, 6), 2);
    ice.position.set(1.12, -0.0288, 0);
    const fronts = STRIPS.map(({ from, to }) => {
      const front = new Quarter(
        stage,
        shell({
          seed: 8,
          bays: 8,
          deep: 5,
          floors: 5,
          wall: 0x9c9384,
          loss: 0,
          skin: [from, to],
        }),
        [FACADE]
      );
      only(front.mesh, 0);
      return front;
    });
    [2, 7, 13].forEach((seed, k) =>
      props(
        rubble(seed),
        HEAPS.filter((_, i) => i % 3 === k),
        { frost: 0.75 },
        2,
        8
      )
    );
    await stage.breathe();
    const grass = [1, 2, 3].map((k) => tussock(k));
    grass.forEach((geometry, k) => {
      const sites = (spread: number, z: number, count: number, clear: number) =>
        Array.from({ length: count }, (_, i): Site => {
          const patch = Math.floor(i / 7);
          const loose = i % 7 ? 0.022 * spread * (1 + noise(patch * 3)) : 0;
          const x =
            (noise(patch * 3.1 + k * 91) - 0.5) * spread +
            (noise(i * 2.3) - 0.5) * loose * 2;
          const w =
            z +
            (noise(patch * 5.7 + k * 37) - 0.5) * spread +
            (noise(i * 4.9) - 0.5) * loose * 2;
          return {
            x: Math.abs(x) < clear ? x + Math.sign(x || 1) * clear : x,
            z: w,
            yaw: i,
            size: 0.34 + 0.75 * noise(i * 7.1 + k) ** 2.2,
          };
        });
      const many = mobile ? 90 : 240;
      props(geometry, sites(0.09, 0.006, many, 0), { frost: 0.5 }, 3, 4);
      props(geometry.clone(), sites(0.12, 0.02, many, 0), { frost: 0.5 }, 5);
      props(geometry.clone(), sites(0.06, 0, many / 2, 0), { frost: 0.5 }, 6);
      props(geometry.clone(), sites(0.1, 0, many, 0.004), { frost: 0.4 }, 9);
    });
    [1, 2].forEach((k) => {
      const geometry = birch(k);
      props(
        geometry,
        TREES.filter((_, i) => i % 2 === k - 1),
        { frost: 0.7 },
        10
      );
      props(
        geometry.clone(),
        Array.from({ length: 46 }, (_, i) => ({
          x: (i % 2 ? 1 : -1) * (0.09 + 0.3 * noise(i * 3 + k)),
          z: (noise(i * 5 + k) - 0.35) * 0.9,
          yaw: i,
          size: 0.8 + 0.5 * noise(i),
        })),
        { frost: 0.7 },
        7
      );
    });
    props(lamp(), POSTS, { frost: 0.7 }, 10);
    props(
      motherland(),
      [{ x: 0, y: 0.0262, z: 0, yaw: 0 }],
      { frost: 0.35 },
      10
    );
    props(kurgan(), [{ x: 0, z: 0, yaw: 0 }], { frost: 0.8 }, 10);
    await stage.breathe();

    const boats = new Convoy(stage, longboat(), 6, { frost: 0 });
    const oars = new Convoy(stage, oar(), 24, { frost: 0 });
    const floes = [1, 2, 3].map(
      (k) => new Convoy(stage, floe(k), mobile ? 30 : 60, { frost: 0.4 })
    );
    const trucks = new Convoy(stage, katyusha(), TRUCKS + 8, {
      lime: 0.75,
      frost: 0.9,
    });
    const rockets = new Convoy(stage, rocket(), TRUCKS * 16, { frost: 0.2 });
    await stage.breathe();
    const tanks = new Convoy(stage, t34(), 12, { lime: 0.85, frost: 0.55 });
    const others = new Convoy(stage, t34(), 4, { lime: 0.12, frost: 0.7 });
    const sledge = new Convoy(stage, sled(), 1, { frost: 0.2 });
    const rope = new Convoy(
      stage,
      still([], [rod(0.007, 1, 0x57493a, {}, 5)]),
      2,
      { frost: 0 }
    );
    const pail = new Convoy(
      stage,
      still(
        [],
        [
          rod(0.14, 0.28, 0x5c6266, { y: 0.14 }, 12, 0.17),
          box(0.34, 0.015, 0.02, 0x3a3d3f, { y: 0.42 }),
        ]
      ),
      4,
      { frost: 0 }
    );
    await stage.breathe();
    const crowd = (geometry: ReturnType<typeof figure>, count: number) =>
      new Crowd(stage, geometry, count);
    const rifles = crowd(figure(RIFLEMAN), 40);
    const smocks = crowd(figure(WHITE_SMOCK), 40);
    const hugs = [RIFLEMAN, WHITE_SMOCK].map((dress) =>
      crowd(figure({ ...dress, hug: true }), PAIRS.length)
    );
    await stage.breathe();
    const sitting = crowd(seated({ ...RIFLEMAN, pack: undefined }), 60);
    const rowing = crowd(
      seated({ ...RIFLEMAN, pack: undefined, row: true }),
      24
    );
    const sittingWhite = crowd(seated({ ...WHITE_SMOCK, pack: undefined }), 60);
    const child = crowd(
      seated({ ...MOTHER, coat: 0x5a4438, head: 0x7c3f38, legs: 0x3a332e }),
      1
    );
    const mother = crowd(figure(MOTHER), 1);
    const women = crowd(figure({ ...MOTHER, coat: 0x4a4038, pull: false }), 4);
    await stage.breathe();
    const captives = [PRISONER, PRISONER_WRAPPED, COAT_THREE].map((dress) => [
      crowd(figure(dress), 60),
      crowd(distant(dress), mobile ? 90 : 170),
      crowd(speck(dress), mobile ? 260 : 460),
    ]);
    const guests = [
      VISITOR,
      { ...VISITOR, coat: 0x6b2f2f, head: 0x2f3440 },
      { ...VISITOR, coat: 0x4a4b3a, head: 0x3f3a35, hem: 0.5 },
    ].map((dress) => crowd(figure(dress), 3));
    for (const item of [mother, women, child, ...captives.flat()])
      item.uniforms.uFrost.value = 0.32;
    const crowds = [
      rifles,
      smocks,
      ...hugs,
      sitting,
      sittingWhite,
      rowing,
      child,
      mother,
      women,
      ...captives.flat(),
      ...guests,
    ];
    const convoys = [
      boats,
      oars,
      ...floes,
      trucks,
      rockets,
      tanks,
      others,
      sledge,
      rope,
      pail,
    ];
    await stage.breathe();
    const transports = new Flight(stage, junkers(), 6);
    const fighters = new Flight(stage, yak(), 2);
    const flights = [transports, fighters];

    const plumes = (list: Plume[], soot: number, ...at: number[]) => {
      const made = new Plumes(env, stage.lens, list, soot);
      stage.after.add(made.mesh);
      return { made, at };
    };
    const columns = [
      plumes(AUGUST_SMOKE, 0x3a332c, 0),
      plumes(NIGHT_SMOKE, 0x2a211c, 1),
      plumes(WINTER_SMOKE, 0x4a4743, 2, 8),
      plumes(LAST_SMOKE, 0x55514c, 9),
    ];
    burnings(fx);
    volley(fx);
    chase(fx);
    const shotsFired: [index: number, list: Tracer[]][] = [
      [1, riverFire()],
      [2, streetFire()],
      [7, skyFire()],
    ];
    const shine = (i: number, x: number, y: number, z: number, power: number) =>
      LAMPS.uLamps.value[i]!.set(x, y, z, power);

    const at = heading();
    const spot: Triple = [0, 0, 0];
    const start: Triple = [0, 0, 0];
    const step = { x: 0, z: 0, yaw: 0 };
    let last = -1;

    return (t: number) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      env.uTime.value = t;
      if (index !== last) {
        last = index;
        const shown = new Set(sets[index]);
        for (const set of sets)
          for (const mesh of set) mesh.visible = shown.has(mesh);
        stage.mood(MOODS[index]!, 0.05);
        const yard = yards[index]!;
        snow.place(yard, textures.get(yard)!, index === 7 ? 0.006 : 0);
        snow.uniforms.uThaw.value = index === 0 ? 1 : 0;
        snow.uniforms.uBare.value =
          [0, 0, 0.1, 0.3, 0.3, 0.34, 0.3, 0.3][index] ?? 0.12;
        snow.uniforms.uBank.value.set(1, 0, 0.07, index === 2 ? 0.03 : 0);
        snow.uniforms.uBankAt.value = 0.3;
        Quarter.frost.value = index === 0 || index === 1 ? 0 : 1;
        Quarter.ember.value = [2.6, 2.4][index] ?? 0;
        fountain.uniforms.uFrost.value = index === 0 ? 0 : 0.95;
        for (const { uniforms } of [tanks, others, trucks])
          uniforms.uRun.value = 0;
        const falling = FLAKES[index]!;
        flakes.set(falling[0], falling[1], falling[2], falling[3]);
        flakes.uniforms.uGlow.value = [0.5, 0.35][index] ?? 1;
      }
      wash.begin();
      streaks.begin();
      trails.begin();
      for (const glint of LAMPS.uLamps.value) glint.w = 0;
      for (const item of crowds) item.begin();
      for (const item of convoys) item.begin();
      for (const item of flights) item.begin();
      for (const { made, at: seen } of columns)
        made.update(t, seen.includes(index) ? 1 : 0);

      let glow = 0;
      let shake = 0;
      env.uBurstLight.value.setRGB(0, 0, 0);

      if (index === 0) {
        fronts.forEach((front, i) => {
          const s = Math.max(0, t - FALLS - STRIPS[i]!.lag);
          const lean =
            0.02 * ramp(FALLS - 0.5, FALLS, t) +
            1.54 * Math.min(1, s / 1.95) ** 2.6;
          front.topple(0, FACADE, lean);
        });
        for (let i = 0; i < 6; i++) {
          const along = 0.0046 * (t + 0.7 + i * 0.42);
          rifles.put(
            -0.0225 + along,
            0,
            -0.0098 - 0.0014 * (i % 3),
            Math.PI / 2 - 0.05,
            { walked: along, swing: 0.74, stoop: 0.32 }
          );
        }
        glow = 0.011 * (0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 7.3));
        env.uBurstPos.value.set(-0.006, 0.016, -0.05);
        shake =
          t > FALLS + 1.9 ? 0.0022 * Math.exp(-(t - FALLS - 1.9) * 2.2) : 0;
        for (const [when, , , , size] of BOMBS)
          if (t > when + 0.35)
            shake += 0.0007 * size * Math.exp(-(t - when - 0.35) * 3.2);
      } else if (index === 1) {
        const s = t - RIVER;
        FLEET.forEach(([x, z, lag], i) => row(t, x, z - 0.0016 * s, lag, i));
        floes.forEach((ice, k) => {
          for (let i = 0; i < ice.count; i++) {
            const n = i * 3 + k;
            const x = wrap(noise(n * 2.7) * 0.3 + 0.0009 * s, 0.3) - 0.15;
            const z = 0.02 - 0.19 * noise(n * 4.9) ** 1.2;
            if (clear(x, z, s)) continue;
            const size = 0.6 + 2.6 * noise(n * 6.1) ** 2;
            ice.put(
              x,
              ocean.height(x, z, 0.004) + 0.00002,
              z,
              n + s * 0.02 * (noise(n) - 0.5),
              0.01 * Math.sin(t + n),
              0.012 * Math.cos(t * 0.8 + n),
              size
            );
          }
        });
        const flare = 0.9 + 0.1 * Math.sin(t * 17) * Math.sin(t * 9.1);
        env.uBurstPos.value.set(
          -0.034 + 0.0009 * s,
          0.043 - 0.0014 * s,
          -0.095
        );
        env.uBurstLight.value.setRGB(
          0.03 * flare,
          0.0255 * flare,
          0.019 * flare
        );
        const [bx, bz] = [FLEET[0]![0], FLEET[0]![1] - 0.0016 * s];
        hold(
          shot,
          t,
          [bx + 0.0056 - 0.0002 * s, 0.0021 + 0.00006 * s, bz + 0.0074],
          [bx - 0.0012, 0.0025 + 0.00016 * s, bz - 0.0052]
        );
        shot.follow = [
          [t, bx - 0.0002, 0.0017, bz - 0.001],
          [t + 1, bx - 0.0002, 0.0017, bz - 0.001],
        ];
        for (const [when, , , size] of SPLASHES)
          if (t > when) shake += 0.0006 * size * Math.exp(-(t - when) * 3);
      } else if (index === 2) {
        SQUAD.forEach(([x, z, stop], i) => {
          const along = 0.0047 * (t - CITY);
          const left = Math.max(0, z - along - stop);
          const run = left > 0;
          const px = x * (0.45 + 0.55 * Math.min(1, left / 0.012 + 0.35));
          (i % 3 ? smocks : rifles).put(
            px,
            0,
            stop + left,
            Math.PI + 0.1 * Math.sin(i * 3),
            {
              walked: Math.min(along, z - stop) + i * 0.0004,
              swing: run ? 0.76 : 0.04,
              stoop: run ? 0.34 + 0.08 * noise(i) : 0.72,
            }
          );
        });
        for (const [when, x, z, size] of SHELLS)
          if (t > when) {
            shine(
              0,
              x,
              0.0016,
              z,
              0.00016 * size * Math.exp(-(t - when) / 0.1)
            );
            shake += 0.0009 * size * Math.exp(-(t - when) * 3);
          }
      } else if (index === 3 || index === 4) {
        for (let i = 0; i < TRUCKS; i++) trucks.put(truckX(i), 0, 0, 0);
        for (let i = 0; i < 8; i++)
          trucks.put(-0.11 + i * 0.0105, 0, 0.074 + i * 0.001, 0);
        for (let i = 0; i < TRUCKS; i++)
          for (let k = 0; k < 16; k++) {
            const age = t - firing(i, k);
            if (age > 2.4) continue;
            const [x, y, z] = rocketAt(i, k, t, spot);
            rockets.put(x, y, z, 0, RAIL.tilt, age > 0 ? age * 4 : 0);
          }
        if (index === 3) {
          const s = t - GUNS;
          const x = 0.0062 - PACE * s;
          smocks.put(RUN_X + x, 0, RUN_Z, -Math.PI / 2, {
            walked: PACE * s,
            swing: 0.52,
            stoop: 0.1,
          });
          shine(0, x - 0.0013, 0.0021, RUN_Z + 0.0016, 1e-6);
          for (let i = 0; i < TRUCKS; i++) {
            const gone = ramp(-0.0004, -0.0035, x - truckX(i));
            const away = Math.max(
              0,
              0.0024 * (s - (0.0062 - truckX(i)) / PACE - 0.35)
            );
            for (const hand of [-1, 1])
              rifles.put(
                truckX(i) + hand * 0.0019,
                0,
                0.0021 - hand * 0.0012 - away,
                gone > 0.5 && away > 0 ? Math.PI : -1.4 + hand * 0.7 + gone,
                { walked: away, swing: away > 0 ? 0.56 : 0.03, stoop: 0.1 }
              );
          }
          hold(
            shot,
            t,
            [x - 0.0016 - 0.0003 * s, 0.0017, RUN_Z + 0.0058 - 0.0002 * s],
            [x - 0.0002, 0.00165, RUN_Z - 0.0044]
          );
          shot.follow = [
            [t, x - 0.0001, 0.0014, RUN_Z],
            [t + 1, x - 0.0001, 0.0014, RUN_Z],
          ];
        } else {
          for (let i = 0; i < TRUCKS; i++)
            for (let k = 0; k < 16; k++) {
              const age = t - firing(i, k);
              if (age <= 0) continue;
              rocketAt(i, k, firing(i, k), start);
              rocketAt(i, k, t, spot);
              const aim: Triple = [
                spot[0] - start[0],
                spot[1] - start[1],
                spot[2] - start[2],
              ];
              trails.put(start, aim, age);
              if (age > BURNOUT) continue;
              const long = Math.hypot(...aim) || 1;
              const tail =
                (0.0032 + 0.0016 * noise(t * 60 + k)) * ramp(0, 0.06, age);
              const near: Triple = [
                spot[0] - (aim[0] / long) * 0.0008,
                spot[1] - (aim[1] / long) * 0.0008,
                spot[2] - (aim[2] / long) * 0.0008,
              ];
              const end: Triple = [
                near[0] - (aim[0] / long) * tail,
                near[1] - (aim[1] / long) * tail,
                near[2] - (aim[2] / long) * tail,
              ];
              streaks.put(end, near, 0.0003, [1, 0.62, 0.25], 9);
              streaks.put(end, near, 0.0011, [1, 0.36, 0.09], 1.1);
              if (age < 0.5) {
                const power = 0.00006 * Math.exp(-age / 0.2);
                const slot = i < 3 ? i : 3;
                if (power > LAMPS.uLamps.value[slot]!.w)
                  shine(
                    slot,
                    end[0],
                    Math.max(0.0012, end[1] - 0.001),
                    end[2],
                    power
                  );
              }
            }
          for (let i = 0; i < 46; i++) {
            const age = t - (SALVO + 0.9 + i * 0.12);
            if (age <= 0) continue;
            start[0] = -0.11 + ((i * 3) % 8) * 0.0105;
            start[1] = 0.003;
            start[2] = 0.074;
            const aim: Triple = [0, UP, OUT];
            trails.put(start, aim, age);
            if (age > BURNOUT) continue;
            const s = flown(age);
            streaks.put(
              [
                start[0],
                start[1] + (s - 0.004) * UP,
                start[2] + (s - 0.004) * OUT,
              ],
              [start[0], start[1] + s * UP, start[2] + s * OUT],
              0.0004,
              [1, 0.55, 0.2],
              7
            );
          }
          shake = 0.0009 * ramp(SALVO + 0.4, SALVO + 1.2, t);
        }
      } else if (index === 5) {
        const s = t - ARMOR;
        const run = TANK_SPEED * s;
        tanks.uniforms.uRun.value = run / M;
        TANKS.forEach(([x, z, yaw], i) => {
          const px = x + Math.sin(yaw) * run;
          const pz = z + Math.cos(yaw) * run;
          const pitch = 0.022 * Math.sin(s * 3.1 + i * 1.7);
          const roll = 0.016 * Math.sin(s * 2.3 + i * 2.9);
          const y = 0.00005 * Math.sin(s * 4 + i);
          tanks.put(px, y, pz, yaw, pitch, roll);
          const c = Math.cos(yaw);
          const n = Math.sin(yaw);
          if (i < 7)
            RIDERS.forEach(([rx, ry, rz, turn], k) => {
              if (noise(i * 7 + k) > 0.86) return;
              (k % 3 ? sittingWhite : sitting).put(
                px + (rx * c + rz * n) * M,
                y + (ry + pitch * rz - roll * rx) * M,
                pz + (rz * c - rx * n) * M,
                yaw + turn,
                { pitch: pitch - 0.08, roll }
              );
            });
        });
        for (let i = 0; i < 16; i++) {
          const along = 0.0031 * s;
          smocks.put(
            -0.045 + i * 0.0062 + 0.003 * noise(i),
            0,
            -0.034 - 0.02 * noise(i * 3) + along,
            0.05 * Math.sin(i),
            { walked: along + i * 0.0004, swing: 0.7, stoop: 0.24 }
          );
        }
        const [lx, lz] = [TANKS[0]![0], TANKS[0]![1] + run];
        hold(
          shot,
          t,
          [
            lx + 0.0052 - 0.0001 * s,
            0.00125 + 0.00005 * s,
            0.034 + 0.015 * ramp(0, 5.4, s),
          ],
          [lx + 0.0004, 0.0016, lz + 0.001]
        );
        shot.follow = [
          [t, lx + 0.0004 - 0.0012 * ramp(2.5, 5, s), 0.0016, lz + 0.001],
        ];
        shot.tall = 0.62 + 0.56 * ramp(ARMOR + 2.5, ARMOR + 5, t);
        for (const [when, x, z, size] of BARRAGE)
          if (t > when) {
            shine(
              0,
              x,
              0.0016,
              z,
              0.00016 * size * Math.exp(-(t - when) / 0.1)
            );
            shake += 0.001 * size * Math.exp(-(t - when - 0.05) * 3.4);
          }
        for (const [when, i] of MUZZLES)
          if (t > when && t < when + 0.5) {
            const [x, z] = TANKS[i]!;
            shine(
              1,
              x,
              0.0021,
              z + run + 0.005,
              0.0001 * Math.exp(-(t - when) / 0.07)
            );
          }
        shake += 0.0007 * ramp(ARMOR + 2.5, LINK, t);
      } else if (index === 6) {
        const s = t - LINK;
        tanks.put(0.0135, 0, -0.0125, -0.95);
        tanks.put(0.025, 0, -0.021, -0.8);
        others.put(-0.0128, 0, -0.0135, 0.9);
        others.put(-0.024, 0, -0.022, 0.75);
        for (let i = 0; i < 4; i++) {
          sitting.put(
            -0.0128 + 0.0009 * Math.sin(i * 2),
            0.00176,
            -0.0142 + 0.0008 * Math.cos(i * 3),
            0.6 + i
          );
          sittingWhite.put(
            0.0138 + 0.0008 * Math.sin(i * 2),
            0.00176,
            -0.0134 + 0.0008 * Math.cos(i * 3),
            -0.7 - i
          );
        }
        PAIRS.forEach(({ x, z, from, speed, lag, turn }, i) => {
          for (const hand of [-1, 1]) {
            const gone = speed * Math.max(0, s + 0.9 - lag);
            const left = Math.max(0, from - gone);
            const done = left <= 0;
            const c = Math.cos(turn);
            const n = Math.sin(turn);
            const reach = hand * (left + 0.00021);
            const px = x + reach * c;
            const pz = z - reach * n * (done ? 1 : 0.5) + (done ? 0 : 0);
            const yaw = (hand > 0 ? -Math.PI / 2 : Math.PI / 2) + turn;
            if (done)
              hugs[hand > 0 ? 1 : 0]!.put(px, 0, pz, yaw, {
                stoop: 0.07,
                roll:
                  0.05 *
                  Math.sin(s * 2.6 + i * 2) *
                  Math.exp(-(gone - from) * 90),
              });
            else
              (hand > 0 ? smocks : rifles).put(px, 0, pz, yaw, {
                walked: gone,
                swing: 0.3 + 0.46 * ramp(0, 0.0016, left),
                stoop: 0.16,
              });
          }
        });
        for (let i = 0; i < 12; i++) {
          const hand = i % 2 ? 1 : -1;
          const along = 0.0022 * s;
          (hand > 0 ? smocks : rifles).put(
            hand * (0.021 + 0.0022 * i - along),
            0,
            -0.0135 - 0.0014 * i,
            hand > 0 ? -Math.PI / 2 : Math.PI / 2,
            { walked: along + i * 0.0003, swing: 0.58, stoop: 0.12 }
          );
        }
      } else if (index === 7) {
        const s = t - AIR;
        JUNKERS.forEach((_, i) => {
          const [x, y, z] = transport(t, i);
          const hurt = i === 0 ? Math.max(0, t - HIT - 0.5) : 0;
          transports.put(
            x,
            y,
            z,
            -0.02 * hurt,
            0.012 - 0.03 * hurt,
            0.03 * Math.sin(t * 0.8 + i * 2) + 0.11 * hurt
          );
        });
        FLOATS.forEach((legs, i) => {
          if (t < legs[0]![0] || t > legs.at(-1)![0]) return;
          const p = fly(legs, t, at);
          fighters.put(
            p.x,
            p.y,
            p.z + CRUISE * s,
            p.yaw * 0.55,
            p.pitch * 0.6,
            p.roll * 0.35 + (i ? -0.2 : 0.16)
          );
        });
        const base = CRUISE * s;
        hold(
          shot,
          t,
          [0.036 - 0.0024 * s, 0.0715 + 0.0004 * s, base + 0.047 - 0.0018 * s],
          [-0.003, 0.0655 - 0.0011 * s, base - 0.013]
        );
        shot.follow = [
          [t, 0.001, 0.0655 - 0.0012 * s, base - 0.002],
          [t + 1, 0.001, 0.0655 - 0.0012 * s, base - 0.002],
        ];
        shake = 0.0006;
        if (t > HIT) {
          const [x, y, z] = transport(t, 0);
          glow = 0.0012;
          env.uBurstPos.value.set(x + 0.0037, y + 0.001, z + 0.0085);
        }
      } else if (index === 8) {
        const s = t - STREET;
        const walked = 0.00082 * s;
        const z = 0.262 + walked;
        const x = -0.0034;
        const gait = 0.36;
        const pull = 0.00007 * Math.sin((walked / 0.0013) * Math.PI * 2);
        mother.put(x, 0, z, 0, { walked, swing: gait, stoop: 0.24 });
        const back = z - 0.0022 + pull;
        sledge.put(x + 0.0001, 0, back, 0);
        child.put(x + 0.0001, 0.00022, back + 0.00004, 0, { size: 0.6 });
        const hand: Triple = [x - 0.00024, 0.00098, z - 0.00012];
        const tow: Triple = [x + 0.0001, 0.00012, back + 0.0006];
        const long = Math.hypot(hand[1] - tow[1], hand[2] - tow[2]);
        rope.put(
          (hand[0] + tow[0]) / 2,
          (hand[1] + tow[1]) / 2,
          (hand[2] + tow[2]) / 2,
          0,
          -Math.atan2(hand[2] - tow[2], hand[1] - tow[1]),
          0,
          long / M
        );
        for (const [i, [wx, wz, way]] of [
          [0.0062, 0.226, -1],
          [0.0078, 0.2245, -1],
          [-0.0105, 0.214, 1],
        ].entries()) {
          const along = 0.0009 * s;
          women.put(wx!, 0, wz! + way! * along, way! > 0 ? 0 : Math.PI, {
            walked: along + i * 0.0005,
            swing: 0.34,
            stoop: 0.12,
          });
          for (const side of [-1, 1])
            if (i < 2)
              pail.put(wx! + side * 0.0003, 0.00035, wz! + way! * along, 0);
        }
        hold(
          shot,
          t,
          [x + 0.0031 - 0.0001 * s, 0.00125, z + 0.0041 - 0.00012 * s],
          [x + 0.0002, 0.00098, z - 0.0011]
        );
        shot.follow = [
          [t, x + 0.00005, 0.0009, z - 0.0009],
          [t + 1, x + 0.00005, 0.0009, z - 0.0009],
        ];
      } else if (index === 9) {
        const s = MARCH * (t - COLUMN);
        const eye = shot.eye;
        const cx = eye[0]![1];
        const cz = eye[0]![3];
        const rows = mobile ? 230 : 330;
        for (let i = 0; i < rows; i++) {
          const along = (i - 22) * ROW;
          for (let j = 0; j < 4; j++) {
            const n = i * 4 + j;
            if (noise(n * 1.3) > 0.93) continue;
            const pace = 0.9 + 0.2 * noise(n * 2.1);
            const far = along - s - 0.0007 * noise(n * 3.7);
            lane(far, step);
            const side = ((j - 1.5) * 0.82 + 0.5 * (noise(n * 4.3) - 0.5)) * M;
            const x = step.x + side * Math.cos(step.yaw);
            const z = step.z - side * Math.sin(step.yaw);
            const d = Math.hypot(x - cx, z - cz);
            const kind = captives[Math.floor(noise(n * 5.9) * 2.99)]!;
            kind[d < 0.03 ? 0 : d < 0.11 ? 1 : 2]!.put(x, 0, z, step.yaw, {
              walked: s * pace + noise(n) * 0.004,
              swing: 0.32 + 0.06 * noise(n * 7),
              stoop: 0.16 + 0.2 * noise(n * 6.1),
              roll: 0.035 * Math.sin(t * 2 + n),
              size: 0.95 + 0.1 * noise(n * 8.3),
            });
          }
        }
        for (let i = 0; i < 9; i++) {
          lane(i * 0.03 - 0.02 - s, step);
          const side = (i % 2 ? 1 : -1) * 0.0034;
          (i % 2 ? rifles : smocks).put(step.x + side, 0, step.z, step.yaw, {
            walked: s + i * 0.0003,
            swing: 0.36,
          });
        }
      } else {
        const s = t - TODAY;
        GUESTS.forEach(([x, z, yaw, size, pace, k], i) => {
          const walked = pace * s;
          const px = x + Math.sin(yaw) * walked;
          const pz = z + Math.cos(yaw) * walked;
          const ground = Math.max(
            0,
            kurganHeight(Math.hypot(px, pz) / M, Math.atan2(pz, px))
          );
          guests[k]!.put(px, ground * M, pz, yaw, {
            walked: walked + i * 0.0004,
            swing: pace ? 0.36 : 0.02,
            size,
          });
        });
      }

      if (glow > 0) env.uBurstLight.value.setRGB(glow, glow * 0.52, glow * 0.2);
      for (const item of crowds) item.end();
      for (const item of convoys) item.end();
      for (const item of flights) item.end();
      for (const [seen, list] of shotsFired)
        if (seen === index) tracers(streaks, list, t);
      streaks.end();
      trails.end();
      const [sx, sz, reach, sy = 0] = shade(index, t);
      stage.shadow(sx, sz, reach, sy);
      frameShot(stage.camera, shot, t, shake);
      const eye = stage.camera.position;
      snow.update(eye.x, eye.z);
      flakes.update(t);
      if (index === 1) ocean.update(t);
      fx.update(t);
      mirror.on = index === 1;
      stage.exposure = EXPOSURE[index]!;
      stage.saturation = SATURATION[index]!;
      stage.vignette = index === 1 || index === 4 ? 0.3 : 0.22;
      stage.bloom = index === 1 || index === 4 ? 0.05 : 0.03;
      stage.flash = 0;
    };

    function row(t: number, x: number, z: number, lag: number, i: number) {
      const ride = ocean.ride(x, z, Math.PI, 0.0078, 0.0022);
      const y = ride.y - 0.00012;
      boats.put(x, y, z, Math.PI, ride.pitch, ride.roll);
      const phase = ((t + lag) / 2.5) * Math.PI * 2;
      const sweep = -0.5 * Math.cos(phase);
      const dip = 0.09 + 0.12 * Math.sin(phase);
      const lean = 0.2 * Math.cos(phase);
      const seat = (
        dx: number,
        dz: number,
        yaw: number,
        pitch = 0,
        oar = false
      ) =>
        (oar ? rowing : i % 2 ? sittingWhite : sitting).put(
          x - dx * M,
          y + 0.0005,
          z - dz * M,
          yaw,
          { pitch }
        );
      for (const [k, dz] of [-1.2, 1.2].entries())
        for (const side of [-1, 1]) {
          seat(side * 0.42, dz, 0, lean, true);
          oars.put(
            x - side * 1.02 * M,
            y + 0.00074,
            z - (dz - 0.45) * M,
            side < 0 ? sweep : Math.PI - sweep,
            0,
            -dip - 0.02 * k
          );
        }
      for (const [dx, dz] of [
        [-0.4, 0.05],
        [0.45, 0],
        [0, 2.2],
        [-0.45, 2.35],
        [0.1, -2.3],
        [0.5, -2.45],
      ] as const)
        seat(dx, dz, Math.PI + 0.4 * Math.sin(dx * 9 + i));
      wash.wake(x, z, Math.PI, 0.0078, 0.0022, 0.35, 0.02);
    }

    function clear(x: number, z: number, s: number) {
      return FLEET.some(
        ([bx, bz]) =>
          Math.abs(x - bx) < 0.0032 && Math.abs(z - (bz - 0.0016 * s)) < 0.0062
      );
    }
  },
};

const spare = heading();

const COAT_THREE: Dress = {
  ...PRISONER,
  coat: 0x59564c,
  legs: 0x45433c,
  head: 0x5a5850,
  hem: 0.56,
};

const BOMBS: [at: number, x: number, y: number, z: number, size: number][] = [
  [0.7, 0.062, 0.004, -0.12, 2.4],
  [1.7, -0.1, 0.004, -0.13, 2.1],
  [4.9, 0.03, 0.006, -0.1, 2.6],
];

const SPLASHES: [at: number, x: number, z: number, size: number][] = [
  [RIVER + 0.7, -0.021, -0.05, 0.85],
  [RIVER + 1.9, 0.0115, -0.044, 0.8],
  [RIVER + 3.2, -0.0125, -0.04, 0.85],
  [RIVER + 4.6, 0.026, -0.07, 1],
  [RIVER + 5.6, -0.03, -0.058, 0.9],
];

const SHELLS: [at: number, x: number, z: number, size: number][] = [
  [CITY + 1.5, 0.017, 0.15, 1.1],
  [CITY + 2.9, -0.0165, 0.052, 1.05],
  [CITY + 4.1, 0.0125, 0.004, 0.95],
  [CITY + 5.3, -0.0125, -0.007, 0.9],
];

const FACADE: Site = { x: 0.0035, z: -0.0487, yaw: 0 };
const STRIPS = [
  { from: 0, to: 3, lag: 0 },
  { from: 3, to: 6, lag: 0.16 },
  { from: 6, to: 8, lag: 0.42 },
];

const SQUAD: [x: number, z: number, stop: number][] = Array.from(
  { length: 17 },
  (_, i) => [
    i < 8
      ? (i % 2 ? 1 : -1) * (0.0011 + 0.0031 * noise(i * 3.3)) + (i % 5) * 0.0003
      : i % 3
        ? -0.0012 - 0.0065 * noise(i * 3.3)
        : 0.0088 + 0.003 * noise(i * 5.1),
    0.0335 + i * 0.0019 + 0.001 * noise(i * 7),
    i < 7 ? 0.0046 + 0.0007 * (i % 2) : -1,
  ]
);

const HEAPS: Site[] = Array.from({ length: 48 }, (_, i): Site => {
  const side = i % 2 ? 1 : -1;
  const z = -0.036 + 0.29 * (i / 48) + 0.008 * noise(i * 5);
  const open = z < 0.09;
  return {
    x:
      side *
      (open ? 0.0125 + 0.036 * noise(i * 3) : 0.0125 + 0.007 * noise(i * 3)),
    z,
    yaw: i * 1.7,
    size: 0.55 + 0.75 * noise(i * 11),
  };
});

const BARRAGE: [at: number, x: number, z: number, size: number][] = [
  [ARMOR + 0.7, -0.0115, 0.004, 1.15],
  [ARMOR + 1.9, 0.0125, 0.008, 1.2],
  [ARMOR + 3.1, -0.0085, 0.019, 1],
  [ARMOR + 4.4, 0.019, 0.016, 1.25],
  [ARMOR + 5.4, -0.017, 0.026, 1.1],
];

const MUZZLES: [at: number, tank: number][] = [
  [ARMOR + 1.4, 1],
  [ARMOR + 2.7, 2],
  [ARMOR + 3.2, 3],
  [ARMOR + 4.4, 4],
  [ARMOR + 4.9, 1],
];

const FLEET: [x: number, z: number, lag: number][] = [
  [0, 0, 0],
  [-0.0165, -0.0135, 0.7],
  [0.0125, -0.0245, 1.5],
  [-0.032, -0.041, 1.1],
  [0.001, -0.058, 2],
];

const FLAKES: [number, number, Triple, number][] = [
  [0.4, 0.05, [0.0016, -0.0007, 0.0004], 0.000022],
  [0.3, 0.05, [0.0018, -0.0012, 0.0004], 0.000014],
  [0.5, 0.05, [0.0026, -0.0014, 0.0008], 0.000018],
  [1, 0.036, [0.0042, -0.0017, 0.0012], 0.000019],
  [0.9, 0.05, [0.0042, -0.0017, 0.0012], 0.000019],
  [0.6, 0.045, [0.005, -0.0012, 0.001], 0.000016],
  [0.35, 0.04, [0.0014, -0.001, 0.0005], 0.000015],
  [0, 0.05, [0, 0, 0], 0],
  [0.85, 0.024, [0.0011, -0.0011, 0.0004], 0.000014],
  [0.3, 0.04, [0.0024, -0.0008, 0.0008], 0.000014],
  [0.16, 0.04, [0.0004, -0.0006, 0.0002], 0.000013],
];

const NEAR: Site[] = [
  { x: -0.034, z: -0.0525, yaw: 0 },
  { x: 0.0035, z: -0.057, yaw: 0 },
  { x: 0.044, z: -0.054, yaw: 0 },
  { x: -0.075, z: 0.024, yaw: Math.PI / 2 },
  { x: 0.078, z: -0.012, yaw: -Math.PI / 2 },
  { x: -0.074, z: -0.02, yaw: Math.PI / 2 },
  { x: 0.076, z: 0.03, yaw: -Math.PI / 2 },
  { x: 0.05, z: 0.088, yaw: Math.PI },
  { x: -0.052, z: 0.088, yaw: Math.PI },
  ...Array.from({ length: 14 }, (_, i): Site => {
    const side = i % 2 ? 1 : -1;
    return {
      x: side * (0.0265 + 0.003 * noise(i * 3)),
      z: 0.128 + Math.floor(i / 2) * 0.046 + 0.006 * noise(i),
      yaw: (side * -Math.PI) / 2,
      tall: 0.85 + 0.35 * noise(i * 9),
    };
  }),
];

function blocks(reach: number): Site[] {
  const out: Site[] = [];
  for (let i = -6; i <= 6; i++)
    for (let j = -7; j <= 10; j++) {
      const n = i * 31 + j * 7 + 400;
      const x = i * 0.062 + (noise(n) - 0.5) * 0.012;
      const z = j * 0.058 + (noise(n * 3) - 0.5) * 0.01;
      if (Math.abs(x) < 0.1 && z > -0.075 && z < 0.11) continue;
      if (Math.abs(x) < 0.055 && z > 0.09) continue;
      if (Math.hypot(x, z - 0.06) > reach || x > 0.27) continue;
      if (noise(n * 5) > 0.9) continue;
      out.push({
        x,
        z,
        yaw: noise(n * 7) > 0.5 ? 0 : Math.PI / 2,
        size: 0.92 + 0.2 * noise(n * 11),
        tall: 0.7 + 0.5 * noise(n * 13),
      });
    }
  return out;
}

const SKYLINE: Site[] = Array.from({ length: 34 }, (_, i) => {
  const back = i % 2;
  return {
    x: (Math.floor(i / 2) - 8) * 0.049 + 0.02 * noise(i) + back * 0.02,
    y: 0.0296,
    z: -0.256 - back * 0.06 - 0.02 * noise(i * 3),
    yaw: 0,
    tall: 0.8 + 0.7 * noise(i * 7),
  };
});

const EDGE: Site[] = Array.from({ length: 40 }, (_, i) => ({
  x: (Math.floor(i / 2) - 10) * 0.07 + 0.03 * noise(i) - 0.1,
  z: -0.6 - (i % 2) * 0.08 - 0.05 * noise(i * 3),
  yaw: noise(i * 5) > 0.5 ? 0 : Math.PI / 2,
  tall: 0.7 + 0.7 * noise(i * 7),
}));

const TRAMS: Site[] = [
  { x: 0.0085, z: 0.172, yaw: 0.05 },
  { x: 0.0102, z: 0.183, yaw: 0.22 },
  { x: 0.0125, z: 0.244, yaw: -0.08 },
];

const STACKS: Site[] = [
  { x: -0.12, z: -0.44, yaw: 0 },
  { x: -0.09, z: -0.45, yaw: 0.4 },
  { x: -0.06, z: -0.44, yaw: 0 },
  { x: -0.03, z: -0.46, yaw: 0.2 },
  { x: 0.08, z: -0.5, yaw: 0 },
  { x: 0.11, z: -0.52, yaw: 0 },
];

const TREES: Site[] = Array.from({ length: 54 }, (_, i) => {
  const row = i < 24;
  const side = i % 2 ? 1 : -1;
  return row
    ? {
        x: side * (0.0135 + 0.001 * noise(i)),
        z: 0.225 + Math.floor(i / 2) * 0.0125,
        yaw: i * 1.3,
        size: 0.9 + 0.25 * noise(i * 3),
      }
    : {
        x: side * (0.04 + 0.2 * noise(i * 5)),
        z: 0.23 + 0.26 * noise(i * 7),
        yaw: i,
        size: 0.8 + 0.5 * noise(i * 9),
      };
}).filter(({ x, z }) => !(x > 0 && z > 0.265));

const POSTS: Site[] = Array.from({ length: 12 }, (_, i) => ({
  x: (i % 2 ? 1 : -1) * 0.0072,
  z: 0.222 + Math.floor(i / 2) * 0.022,
  yaw: 0,
})).filter(({ x, z }) => !(x > 0 && z > 0.27));

const GUESTS: [
  x: number,
  z: number,
  yaw: number,
  size: number,
  pace: number,
  kind: number,
][] = [
  [0.0033, 0.3178, Math.PI, 1, 0.0009, 0],
  [0.0046, 0.318, Math.PI, 0.95, 0.0009, 1],
  [0.004, 0.3176, Math.PI, 0.64, 0.0009, 2],
  [-0.0036, 0.287, Math.PI, 1, 0, 2],
  [-0.0012, 0.262, Math.PI, 0.98, 0.0007, 1],
  [-0.0019, 0.2622, Math.PI, 1.02, 0.0007, 0],
  [0.0026, 0.236, Math.PI, 1, 0.0008, 2],
];

const AUGUST_SMOKE: Plume[] = [
  {
    x: -0.13,
    y: 0,
    z: -0.16,
    height: 0.3,
    width: 0.05,
    lean: [0.35, -0.1],
    fire: 1,
  },
  {
    x: -0.03,
    y: 0,
    z: -0.2,
    height: 0.4,
    width: 0.07,
    lean: [0.4, -0.1],
    fire: 1,
  },
  {
    x: 0.09,
    y: 0,
    z: -0.17,
    height: 0.32,
    width: 0.055,
    lean: [0.35, -0.1],
    fire: 1,
  },
  {
    x: 0.24,
    y: 0,
    z: -0.3,
    height: 0.5,
    width: 0.09,
    lean: [0.4, -0.1],
    fire: 1,
  },
  {
    x: -0.3,
    y: 0,
    z: -0.32,
    height: 0.55,
    width: 0.1,
    lean: [0.4, -0.1],
    fire: 1,
  },
  {
    x: 0.2,
    y: 0,
    z: 0.2,
    height: 0.4,
    width: 0.07,
    lean: [0.35, -0.1],
    fire: 1,
  },
  {
    x: -0.22,
    y: 0,
    z: 0.15,
    height: 0.4,
    width: 0.07,
    lean: [0.35, -0.1],
    fire: 1,
  },
];

const NIGHT_SMOKE: Plume[] = [-0.34, -0.2, -0.085, 0.03, 0.14, 0.27, 0.4].map(
  (x, i) => ({
    x,
    y: 0.03,
    z: -0.3 - 0.05 * (i % 2),
    height: 0.18 + 0.12 * noise(i * 3),
    width: 0.036 + 0.02 * noise(i * 5),
    lean: [0.5, 0] as [number, number],
    fire: 1.5,
    density: 0.75,
  })
);

const WINTER_SMOKE: Plume[] = [
  {
    x: -0.14,
    y: 0,
    z: -0.12,
    height: 0.17,
    width: 0.024,
    lean: [0.6, 0.1],
    fire: 0.6,
    density: 0.7,
  },
  {
    x: 0.13,
    y: 0,
    z: -0.22,
    height: 0.24,
    width: 0.034,
    lean: [0.6, 0.1],
    fire: 0.5,
    density: 0.7,
  },
  {
    x: -0.05,
    y: 0,
    z: -0.36,
    height: 0.28,
    width: 0.045,
    lean: [0.6, 0.1],
    fire: 0.5,
    density: 0.7,
  },
  {
    x: -0.26,
    y: 0,
    z: -0.28,
    height: 0.26,
    width: 0.04,
    lean: [0.6, 0.1],
    fire: 0.4,
    density: 0.7,
  },
];

const LAST_SMOKE: Plume[] = [
  {
    x: -0.34,
    y: 0,
    z: -0.66,
    height: 0.2,
    width: 0.026,
    lean: [0.7, 0],
    density: 0.55,
  },
  {
    x: 0.12,
    y: 0,
    z: -0.68,
    height: 0.24,
    width: 0.03,
    lean: [0.7, 0],
    density: 0.55,
  },
];

function wrap(v: number, size: number) {
  return ((v % size) + size) % size;
}

function hold(shot: Shot, t: number, eye: Triple, look: Triple) {
  shot.eye = [
    [t, ...eye],
    [t + 1, ...eye],
  ];
  shot.look = [
    [t, ...look],
    [t + 1, ...look],
  ];
}

function shade(
  index: number,
  t: number
): [x: number, z: number, reach: number, y?: number] {
  switch (index) {
    case 0:
      return [0, -0.02, 0.05];
    case 1:
      return [0, -0.008, 0.02];
    case 2: {
      const u = ramp(CITY, GUNS, t);
      return [0, 0.16 - 0.13 * u, 0.24 - 0.16 * u];
    }
    case 3:
      return [0.0062 - PACE * (t - GUNS), 0.002, 0.022];
    case 4:
      return [-0.01, 0, 0.06];
    case 5:
      return [0, TANKS[0]![1] + TANK_SPEED * (t - ARMOR) - 0.012, 0.042];
    case 6:
      return [0, -0.004, 0.024];
    case 7:
      return [0, CRUISE * (t - AIR) - 0.02, 0.13, 0.03];
    case 8:
      return [0, 0.25, 0.05];
    case 9: {
      const u = ramp(COLUMN + 3, TODAY, t);
      return [-0.02 * u, 0.004 - 0.07 * u, 0.02 + 0.1 * u];
    }
    default:
      return [0, 0.27, 0.07];
  }
}

function burnings(fx: Fx) {
  const august: Window = [0, RIVER];
  for (const [at, x, y, z, size] of BOMBS)
    blast(fx, at, [x, y, z], size, august, { tone: 0.1 });
  for (const [x, y, z, s] of [
    [-0.043, 0.0115, -0.0475, 0.85],
    [-0.029, 0.013, -0.052, 1.1],
    [0.001, 0.0165, -0.056, 1.15],
    [0.012, 0.0055, -0.0505, 0.7],
    [0.04, 0.0105, -0.052, 1.05],
    [-0.069, 0.009, -0.014, 1],
    [0.072, 0.012, -0.018, 1],
  ] as const)
    fx.blaze([x, y, z], ...august, s, {
      flames: 1.5,
      lead: 12,
      every: 0.42,
      life: 11,
      spread: 0.004,
    });
  const dust = FALLS + 1.95;
  dustwave(fx, dust, [0.0035, 0, -0.036], [0.026, 0.016], august, {
    count: 62,
  });
  dustwave(fx, FALLS + 0.5, [0.0035, 0, -0.048], [0.026, 0.002], august, {
    count: 22,
    speed: 0.004,
    tall: 0.0035,
    tone: 0.24,
  });
  chunks(fx, dust, [0.0035, 0.0004, -0.034], 1.4, 46, august, {
    hot: 0.2,
    speed: 0.0085,
  });
  for (let i = 0; i < 120; i++)
    fx.add({
      kind: 3,
      birth: (i / 120) * (RIVER + 4) - 4,
      life: 4 + 2 * noise(i),
      x: (noise(i * 3) - 0.6) * 0.09,
      y: 0.004 + 0.008 * noise(i * 5),
      z: -0.048 + 0.012 * noise(i * 7),
      vx: 0.004,
      vz: 0.006,
      vy: 0.005,
      drag: 0.4,
      rise: 0.001,
      drift: 1.5,
      size: 0.00007 + 0.00008 * noise(i * 9),
      grow: 0,
      heat: 0.95,
      cool: 4.5,
      from: august[0],
      to: august[1],
    });

  const night: Window = [RIVER, CITY];
  for (const [x, z, s] of [
    [-0.15, -0.262, 2.2],
    [-0.045, -0.255, 2.6],
    [0.052, -0.262, 2.1],
    [0.15, -0.258, 2.4],
  ] as const)
    fx.blaze([x, 0.034, z], ...night, s, {
      flames: 1,
      lead: 14,
      every: 0.6,
      life: 14,
      spread: 0.008,
    });
  for (const [at, x, z, size] of SPLASHES) {
    geyser(fx, at, [x, 0, z], size, night, 0.34);
    fx.add({
      kind: GLOW,
      birth: at,
      life: 0.16,
      x,
      y: 0.001,
      z,
      size: 0.005 * size,
      grow: 0,
      heat: 0.9,
      cool: 0.3,
      from: night[0],
      to: night[1],
    });
  }
  for (let i = 0; i < 70; i++) {
    const at = RIVER - 0.3 + i * 0.1;
    const s = at - RIVER;
    fx.add({
      kind: GLOW,
      birth: at,
      life: 0.14,
      x: -0.034 + 0.0009 * s,
      y: 0.043 - 0.0014 * s,
      z: -0.095,
      size: 0.002,
      grow: 0,
      heat: 1,
      cool: 1,
      alpha: 2.2,
      from: night[0],
      to: night[1],
    });
  }
  const winter: Window = [CITY, GUNS];
  for (const [at, x, z, size] of SHELLS)
    shellburst(fx, at, [x, 0, z], size, winter);
  for (const { at, to, speed, from } of streetFire()) {
    if (to[1] > 0.0008) continue;
    const land =
      at +
      Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / speed;
    for (let k = 0; k < 3; k++)
      fx.add({
        kind: SPRAY,
        birth: land,
        life: 0.5 + 0.3 * noise(k + land),
        x: to[0],
        y: 0,
        z: to[2],
        vx: (noise(k * 3 + land) - 0.5) * 0.0012,
        vy: 0.0035 + 0.002 * noise(k * 5 + land),
        drag: 0.6,
        fall: 1,
        size: 0.00012,
        grow: 0.00055,
        tone: 0.8,
        alpha: 0.8,
        from: winter[0],
        to: winter[1],
      });
  }
  fx.blaze([-0.03, 0.0055, -0.0495], ...winter, 0.8, {
    flames: 1.2,
    lead: 10,
    every: 0.5,
    life: 10,
  });
}

function burst(
  start: number,
  count: number,
  gap: number,
  from: Triple,
  to: Triple,
  drift: Triple,
  look: Pick<Tracer, "speed" | "wide" | "tint" | "drag">
): Tracer[] {
  return Array.from({ length: count }, (_, k) => ({
    at: start + k * gap,
    from,
    to: [
      to[0] + drift[0] * k + (noise(start + k) - 0.5) * 0.0012,
      to[1] + drift[1] * k,
      to[2] + drift[2] * k + (noise(start * 3 + k) - 0.5) * 0.0012,
    ],
    ...look,
  }));
}

function riverFire(): Tracer[] {
  return (
    [
      [0.2, -0.07, -0.02],
      [1.4, 0.09, 0.02],
      [2.6, -0.02, 0.012],
      [4.1, -0.11, -0.03],
      [5.2, 0.06, 0.008],
    ] as const
  ).flatMap(([at, x, tx], i) =>
    burst(
      RIVER + at,
      11,
      0.085,
      [x, 0.0285, -0.262],
      [tx, 0.0006, -0.012],
      [0.004, 0.0002, -0.001],
      {
        speed: 0.3,
        wide: 0.00016,
        tint: i % 2 ? [0.55, 1, 0.5] : [1, 0.42, 0.14],
      }
    )
  );
}

function streetFire(): Tracer[] {
  return (
    [
      [1.8, 0.025, 0.012, 0.135, -0.004, 0.05],
      [2.7, -0.026, 0.0118, -0.044, -0.0035, 0.021],
      [3.5, 0.008, 0.0125, -0.049, 0.003, 0.017],
      [4.3, -0.026, 0.0118, -0.044, 0.0022, 0.0205],
      [5, 0.0115, 0.0125, -0.049, -0.0036, 0.0125],
      [5.7, -0.018, 0.0085, -0.046, 0.0014, 0.013],
    ] as const
  ).flatMap(([at, x, y, z, tx, tz]) =>
    burst(
      CITY + at,
      8,
      0.08,
      [x, y, z],
      [tx, 0.0002, tz],
      [0.0006, 0, -0.0005],
      {
        speed: 0.34,
        wide: 0.00005,
        tint: [1, 0.55, 0.2],
      }
    )
  );
}

function skyFire(): Tracer[] {
  const p = heading();
  return FLOATS.flatMap((legs, i) =>
    Array.from({ length: 26 }, (_, k): Tracer => {
      const at = (i ? AIR + 3.3 : AIR + 1.25) + k * 0.048;
      fly(legs, at, p);
      const base = CRUISE * (at - AIR);
      const target = transport(at + 0.24, i ? 1 : 0);
      const from: Triple = [
        p.x + (k % 2 ? 0.0004 : -0.0004),
        p.y,
        p.z + base + 0.004,
      ];
      const aim: Triple = [
        target[0] + 0.0036 + (noise(k * 3) - 0.5) * 0.005,
        target[1] + (noise(k * 5) - 0.5) * 0.004,
        target[2],
      ];
      const past = 1.35;
      return {
        at,
        from,
        to: [
          from[0] + (aim[0] - from[0]) * past,
          from[1] + (aim[1] - from[1]) * past,
          from[2] + (aim[2] - from[2]) * past,
        ],
        speed:
          Math.hypot(aim[0] - from[0], aim[1] - from[1], aim[2] - from[2]) /
          0.26,
        wide: 0.00012,
        tint: [1, 0.6, 0.24],
      };
    })
  );
}

function volley(fx: Fx) {
  const window: Window = [SALVO, ARMOR];
  const [from, to] = window;
  for (let i = 0; i < TRUCKS; i++)
    for (let k = 0; k < 16; k++) {
      const at = firing(i, k);
      for (let a = 0; a < 4; a++)
        fx.add({
          kind: a ? SPRAY : SMOKE,
          birth: at + a * 0.03,
          life: 1.3 + 1.1 * noise(a + k * 3),
          x: truckX(i) + RAILS[k]!.x * M,
          y: 0.0012,
          z: -0.0042,
          vx: (noise(k * 3 + a) - 0.5) * 0.013,
          vy: 0.0012 + 0.0032 * noise(k + a * 5),
          vz: -0.018 - 0.024 * noise(k * 7 + a),
          drag: 3.2,
          size: 0.0011,
          grow: 0.0034,
          heat: a ? 0 : 0.7,
          cool: 0.07,
          tone: a ? 0.7 : 0.42,
          alpha: 0.52,
          from,
          to,
        });
    }
  const armor: Window = [ARMOR, LINK];
  for (const [at, x, z, size] of BARRAGE)
    shellburst(fx, at, [x, 0, z], size, armor);
  TANKS.slice(0, 7).forEach(([x, z, yaw], i) => {
    const every = i < 3 ? 0.07 : 0.13;
    for (let t = ARMOR - 1.4; t < LINK; t += every)
      for (const side of [-1, 1]) {
        const run = TANK_SPEED * (t - ARMOR);
        const n = noise(t * 31 + side + i * 7);
        fx.add({
          kind: SPRAY,
          birth: t,
          life: 1 + 0.9 * n,
          x: x + Math.sin(yaw) * run + side * 0.0012,
          y: 0.0003,
          z: z + Math.cos(yaw) * run - 0.0028,
          vx: side * 0.0012 * n + 0.0007,
          vy: 0.0018 + 0.0016 * noise(t * 17 + side),
          vz: -0.001,
          drag: 1.1,
          fall: 0.12,
          drift: 0.8,
          size: 0.0005,
          grow: 0.0021 + 0.001 * n,
          tone: 0.95,
          alpha: 0.55,
          from: armor[0],
          to: armor[1],
        });
      }
  });
  for (const [at, i] of MUZZLES) {
    const [x, z, yaw] = TANKS[i]!;
    const run = TANK_SPEED * (at - ARMOR);
    const px = x + Math.sin(yaw) * run;
    const pz = z + Math.cos(yaw) * run + 0.0045;
    fx.add({
      kind: GLOW,
      birth: at,
      life: 0.12,
      x: px,
      y: 0.0021,
      z: pz,
      size: 0.0052,
      grow: 0,
      heat: 1,
      cool: 0.4,
      from: armor[0],
      to: armor[1],
    });
    for (let k = 0; k < 9; k++)
      fx.add({
        kind: SMOKE,
        birth: at,
        life: 1 + noise(k),
        x: px,
        y: 0.0021,
        z: pz + k * 0.0003,
        vx: (noise(k * 3) - 0.5) * 0.012,
        vy: (noise(k * 5) - 0.4) * 0.006,
        vz: 0.03 * noise(k * 7),
        drag: 4,
        size: 0.0007,
        grow: 0.0024,
        heat: 0.9,
        cool: 0.09,
        tone: 0.7,
        alpha: 0.6,
        from: armor[0],
        to: armor[1],
      });
  }
}

function chase(fx: Fx) {
  const window: Window = [AIR, STREET];
  const [from, to] = window;
  for (let k = 0; k < 9; k++) {
    const at = HIT - 0.5 + k * 0.09;
    const [x, y, z] = transport(at, 0);
    fx.add({
      kind: GLOW,
      birth: at,
      life: 0.1,
      x: x + 0.0037 + (noise(k) - 0.5) * 0.003,
      y: y + 0.0004,
      z: z + 0.0045 - 0.004 * noise(k * 3),
      vz: CRUISE,
      drag: 0.01,
      drift: 0,
      size: 0.0009,
      grow: 0,
      heat: 1,
      cool: 0.4,
      from,
      to,
    });
  }
  for (let t = HIT; t < STREET; t += 0.022) {
    const [x, y, z] = transport(t, 0);
    const n = noise(t * 61);
    fx.add({
      kind: SMOKE,
      birth: t,
      life: 2 + 1.4 * n,
      x: x + 0.0037 + (n - 0.5) * 0.0006,
      y: y - 0.0002,
      z: z + 0.0034,
      vx: (noise(t * 13) - 0.5) * 0.002,
      vy: (noise(t * 17) - 0.5) * 0.002,
      vz: CRUISE * 0.25,
      drag: 1.6,
      size: 0.0007,
      grow: 0.006 + 0.003 * n,
      heat: 1,
      cool: 0.2,
      tone: 0.05,
      alpha: 0.85,
      from,
      to,
    });
  }
}

function layPlaza(yard: Yard) {
  for (const x of [0, -0.0034, 0.0042])
    yard.ruts(
      [
        [x, 0.6],
        [x, 0.02],
      ],
      0.0022,
      "rgba(150,26,20,1)",
      1
    );
  yard.ruts(
    [
      [0, 0.6],
      [0.001, 0.01],
    ],
    0.026,
    "rgba(70,0,18,1)",
    3
  );
  for (let i = -4; i <= 4; i++) {
    yard.ruts(
      [
        [-0.42, 0.09 + i * 0.058 + 0.03],
        [0.42, 0.09 + i * 0.058 + 0.03],
      ],
      0.008,
      "rgba(70,0,20,1)",
      3
    );
  }
  for (let i = 0; i < 46; i++) {
    const x = (noise(i * 3) - 0.5) * 0.5;
    const z = -0.2 + 0.75 * noise(i * 5);
    if (
      Math.hypot(x, z) < 0.014 ||
      (Math.abs(x) < 0.007 && z > 0.22 && z < 0.3)
    )
      continue;
    const r = 0.003 + 0.008 * noise(i * 7);
    yard.spot(x, z, r, "rgba(40,120,70,0.75)");
  }
}

function layGuns(yard: Yard) {
  for (let i = 0; i < TRUCKS; i++)
    for (const side of [-1, 1])
      yard.ruts(
        [
          [truckX(i) + side * 0.00086, 0.002],
          [truckX(i) + side * 0.00086 + 0.0004, -0.02],
          [truckX(i) + side * 0.00086 + 0.006, -0.07],
        ],
        0.00052,
        "rgba(190,60,0,1)"
      );
  yard.ruts(
    [
      [0.06, RUN_Z],
      [-0.1, RUN_Z],
    ],
    0.0016,
    "rgba(130,24,0,1)",
    2
  );
  for (let i = 0; i < TRUCKS; i++)
    yard.spot(truckX(i), -0.0052, 0.0034, "rgba(60,70,60,0.7)");
}

function layField(yard: Yard) {
  TANKS.forEach(([x, z, yaw]) => {
    for (const side of [-1.2, 1.2])
      yard.ruts(
        [
          [x + side * M - Math.sin(yaw) * 0.06, z - 0.06],
          [x + side * M, z],
        ],
        0.0005,
        "rgba(170,56,0,1)"
      );
  });
  for (let i = 0; i < 30; i++)
    yard.spot(
      (noise(i * 3) - 0.5) * 0.2,
      -0.1 + 0.18 * noise(i * 5),
      0.0016 + 0.0024 * noise(i * 7),
      "rgba(40,130,60,0.8)"
    );
}

function layMeet(yard: Yard) {
  for (const hand of [-1, 1])
    for (const side of [-0.0012, 0.0012])
      yard.ruts(
        [
          [hand * 0.05, -0.034 + side],
          [hand * 0.026, -0.0225 + side],
          [hand * 0.0133, -0.013 + side],
        ],
        0.0005,
        "rgba(170,60,0,1)"
      );
  for (let i = 0; i < 60; i++)
    yard.spot(
      (noise(i * 3) - 0.5) * 0.026,
      (noise(i * 5) - 0.5) * 0.013,
      0.0007 + 0.0011 * noise(i * 7),
      "rgba(110,18,0,0.6)"
    );
}

function layPlain(yard: Yard) {
  const wander = (x: number, sway: number) =>
    Array.from({ length: 24 }, (_, i): [number, number] => [
      x + sway * Math.sin(i * 0.5 + x * 40),
      -0.55 + i * 0.062,
    ]);
  for (const [x, sway] of [
    [-0.05, 0.03],
    [0.12, 0.05],
    [-0.24, 0.04],
  ] as const) {
    yard.ruts(wander(x, sway), 0.005, "rgba(120,50,0,1)", 1);
    yard.ruts(wander(x + 0.004, sway), 0.003, "rgba(120,30,0,1)", 1);
  }
  for (let i = 0; i < 70; i++)
    yard.spot(
      (noise(i * 3) - 0.5) * 1.1,
      -0.4 + 1.1 * noise(i * 5),
      0.004 + 0.007 * noise(i * 7),
      "rgba(30,120,60,0.75)"
    );
}

function layRoad(yard: Yard) {
  const step = { x: 0, z: 0, yaw: 0 };
  const line = Array.from({ length: 60 }, (_, i): [number, number] => {
    lane(i * 0.0125 - 0.06, step);
    return [step.x, step.z];
  });
  yard.ruts(line, 0.0046, "rgba(150,34,10,1)", 2);
  yard.ruts(line, 0.0075, "rgba(60,0,0,1)", 4);
}

function layHill(yard: Yard) {
  yard.ruts(
    [
      [0, 0.48],
      [0, 0.18],
    ],
    0.0105,
    "rgba(100,8,0,1)",
    2
  );
}

export default scene;
