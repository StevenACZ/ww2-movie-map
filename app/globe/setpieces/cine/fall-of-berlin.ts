import {
  type BufferGeometry,
  Mesh,
  MeshLambertMaterial,
  type Object3D,
} from "three";
import { box } from "../../arsenal/parts";
import { fieldGun } from "./convoy";
import { Earth, type Soil } from "./earth";
import { lit } from "./env";
import { Glare, penAt, pool, Tanks, writtenWall } from "./fall-kit";
import {
  BANNER,
  CELLAR,
  COLUMN,
  END,
  FIRE,
  HUSH,
  KITCHEN,
  MAIN,
  MOODS,
  NEAR_MISS,
  PAIR,
  RING45,
  SEELOW,
  SOUP,
  SQUARE,
  STAIRS,
  STREET,
  shots,
  TODAY,
  WRITING,
} from "./fall-plan";
import {
  Folk,
  folk,
  free,
  HANDS,
  type Look,
  type Pose,
  rest,
  run,
  seated,
  type V3,
  walk,
} from "./folk";
import { Fx, type Window } from "./fx";
import { brandenburg } from "./gate";
import { helmet } from "./gis";
import { leafy } from "./grove";
import { blast, dustwave, shellburst } from "./havoc";
import {
  barricade,
  bowl,
  cellarRoom,
  cloth,
  crateTable,
  type Drape,
  fist,
  house45,
  kitchen,
  ladle,
  lampPost,
  mound,
  pail,
  stool,
  Walls,
} from "./kiez";
import { Herd } from "./landing";
import { Flight, fly, heading, type Leg } from "./planes";
import {
  CREST,
  flagGeometry,
  glassDome,
  pole,
  reichstag,
  STEPS,
} from "./reichstag";
import { Roofless } from "./roofless";
import type { Site } from "./ruins";
import { type CineDef, fixed } from "./scene";
import { frameShot, noise, ramp, shotIndex } from "./shots";
import { type Plume, Plumes } from "./smoke";
import { Yard } from "./snow";
import { Shards, spurt } from "./spall";
import { Streaks, type Tracer, tracers } from "./streaks";
import { fuse } from "./superfort";
import { wreckedTram } from "./tank85";
import { standing } from "./aircrew";
import { yak } from "./yak";

const M = 0.001;
const SMOKE = 0;
const GLOW = 2;
const SPECK = 3;
const PI = Math.PI;

const KHAKI = 0x857b57;
const DRAB = 0x6b6446;
const FIELD = 0x767c70;
const SLATE = 0x5c605d;

const SOVIET: Look = {
  coat: KHAKI,
  legs: DRAB,
  hat: "ssh40",
  hatHex: 0x59603f,
  belt: 0x4a3520,
  roll: 0x7a7358,
  gun: "ppsh",
};

const crouch = (t: number, seed: number, k: number): Pose => {
  const legs = standing(t, seed);
  legs.hip = [k, k * 0.82];
  legs.knee = [2 * k, 1.64 * k];
  legs.ankle = [k, 0.82 * k];
  legs.lift = -0.9 * (1 - Math.cos(k)) - 0.004;
  legs.lean = 0.1 + 0.42 * k;
  legs.nod = 0.05;
  return free(legs);
};

const stoop = ({ legs }: Pose, k = 0.36) => {
  legs.hip = [legs.hip[0] + k, legs.hip[1] + k];
  legs.knee = [legs.knee[0] + 2 * k, legs.knee[1] + 2 * k];
  legs.ankle = [legs.ankle[0] + k * 0.8, legs.ankle[1] + k * 0.8];
  legs.lift -= 0.9 * (1 - Math.cos(k));
  legs.lean += 0.42;
  legs.nod -= 0.3;
};

const shin = (y: number, floor: number) => Math.max(floor, y);
const stairs = (z: number) =>
  z >= STEPS.foot
    ? 0
    : z <= STEPS.head
      ? STEPS.high
      : (STEPS.high *
          Math.ceil(
            ((STEPS.foot - z) / (STEPS.foot - STEPS.head)) * STEPS.count
          )) /
        STEPS.count;
const DITCH = [95, 110] as const;
const trench = (z: number) =>
  ramp(DITCH[0] - 1.5, DITCH[0] + 3, z) * ramp(DITCH[1] + 1.5, DITCH[1] - 3, z);

const TANK = { x: -1.3, from: 16, to: -17 } as const;
const VICTIM = { x: 13, z: -61 };
const IMPACT = [6.2, -92] as const;

const YAKS: readonly (readonly Leg[])[] = [
  [
    [RING45 - 1, 1080, 300, 1230],
    [RING45 + 2, 640, 262, 900],
    [RING45 + 5.5, 60, 236, 610],
    [RING45 + 8, -380, 240, 420],
  ],
  [
    [RING45 - 1, 1150, 316, 1210],
    [RING45 + 2, 716, 276, 872],
    [RING45 + 5.5, 128, 250, 570],
    [RING45 + 8, -300, 250, 380],
  ],
];
const legs = YAKS.map((keys) =>
  keys.map(([t, x, y, z]): Leg => [t, x * M, y * M, z * M])
);

const SALVOS = Array.from({ length: 54 }, (_, i) => {
  const battery = Math.floor(i / 18);
  return {
    at: -1.1 + battery * 1.9 + (i % 18) * 0.13,
    x: [-150, 60, 190][battery]! + 22 * (noise(i * 3.1) - 0.5),
    drift: 34 * (noise(i * 5.7) - 0.4),
    high: 150 + 40 * noise(i * 7.7),
  };
});

const HITS: [at: number, x: number, y: number, s: number][] = [
  [27.5, -38, 17, 0.34],
  [28.35, 14, 25, 0.3],
  [29.1, 44, 12, 0.36],
  [29.9, -20, 12, 0.32],
  [30.5, -56, 27, 0.4],
  [32.7, 8, 15, 0.3],
  [33.3, -44, 22, 0.32],
];
const GUNS: [x: number, z: number, at: number][] = [
  [21, 137, 28.3],
  [33, 141, 29.05],
  [46, 138, 30.45],
];
const ARMOUR: [x: number, z: number, yaw: number, at: number][] = [
  [-46, 131, PI - 0.12, 27.45],
  [9, 127, PI + 0.06, 31.12],
];

const recoil = (age: number) =>
  age < 0 ? 0 : 0.55 * Math.exp(-age * 5) * Math.min(1, age * 40);

function cannon(
  fx: Fx,
  at: number,
  [x, y, z]: V3,
  yaw: number,
  window: Window,
  s = 1
) {
  const [from, to] = window;
  const dx = Math.sin(yaw);
  const dz = Math.cos(yaw);
  fx.add({
    kind: GLOW,
    birth: at,
    life: 0.12,
    x: x * M,
    y: y * M,
    z: z * M,
    size: 0.009 * s,
    grow: 0.004 * s,
    heat: 1,
    cool: 0.3,
    from,
    to,
  });
  for (let i = 0; i < 16; i++) {
    const v = (0.004 + 0.022 * noise(i * 3.7 + at)) * s;
    const a = (noise(i * 7.3 + at) - 0.5) * 0.7;
    fx.add({
      kind: SMOKE,
      birth: at + 0.02 * noise(i),
      life: 1.4 + 2 * noise(i * 5.1),
      x: (x + dx * 0.4) * M,
      y: y * M,
      z: (z + dz * 0.4) * M,
      vx: (dx + dz * a) * v,
      vz: (dz - dx * a) * v,
      vy: 0.0006 + 0.0016 * noise(i * 9.7),
      drag: 3.4,
      rise: 0.0006,
      size: 0.0005 * s,
      grow: (0.0016 + 0.0018 * noise(i * 2.1)) * s,
      heat: i < 6 ? 0.9 : 0,
      cool: 0.06,
      tone: 0.62,
      alpha: 0.5,
      from,
      to,
    });
  }
  dustwave(
    fx,
    at + 0.03,
    [x * M, 0, (z + dz * 0.5) * M],
    [0.002, 0.002],
    window,
    {
      count: 16,
      tone: 0.5,
      speed: 0.006,
      tall: 0.0012,
    }
  );
}

const scene: CineDef = {
  heavy: MAIN,
  shots,
  labels: [
    {
      text: { en: "Reichstag", es: "Reichstag" },
      from: RING45 + 1,
      to: STREET - 0.8,
      at: fixed(0.04, 0.07, 0),
    },
    {
      text: { en: "Brandenburg Gate", es: "Puerta de Brandeburgo" },
      from: COLUMN + 0.6,
      to: COLUMN + 3.4,
      at: fixed(0, 0.029, 0),
    },
  ],
  cues: [
    {
      at: 0,
      kind: "rumble",
      length: 6.1,
      level: 0.3,
      distance: 0.8,
      fade: [0.05, 0.4],
    },
    {
      at: 0,
      kind: "rocket",
      length: 1.5,
      level: 0.34,
      distance: 0.75,
      fade: [0.03, 0.7],
    },
    {
      at: 0.8,
      kind: "rocket",
      length: 2.9,
      level: 0.5,
      distance: 0.55,
      pan: 0.2,
      rate: 1.12,
      fade: [0.12, 1.1],
    },
    {
      at: 2.7,
      kind: "rocket",
      length: 3.2,
      level: 0.55,
      distance: 0.45,
      pan: 0.45,
      rate: 0.94,
      offset: 2.1,
      fade: [0.12, 1.2],
    },
    {
      at: 0,
      kind: "charge",
      length: 4.2,
      level: 0.42,
      distance: 0.25,
      fade: [0.1, 0.4],
    },
    {
      at: 3.9,
      kind: "charge",
      length: 2.1,
      level: 0.42,
      distance: 0.25,
      offset: 1.1,
      rate: 0.94,
      fade: [0.3, 0.2],
    },
    {
      at: 0.3,
      kind: "tracks",
      length: 5.7,
      level: 0.24,
      distance: 0.75,
      fade: [0.8, 0.3],
    },
    {
      at: 0.92,
      kind: "far",
      length: 2,
      level: 0.5,
      distance: 0.35,
      pan: -0.4,
      fade: [0, 1],
    },
    {
      at: 2.13,
      kind: "blast",
      length: 1.7,
      level: 0.42,
      distance: 0.55,
      pan: 0.35,
      rate: 0.9,
      fade: [0, 1.1],
    },
    {
      at: 3.32,
      kind: "boom",
      length: 1.8,
      level: 0.5,
      distance: 0.2,
      pan: -0.25,
      rate: 1.12,
      fade: [0, 1.1],
    },
    {
      at: 3.75,
      kind: "clods",
      length: 1.8,
      level: 0.36,
      pan: -0.25,
      fade: [0, 0.7],
    },
    {
      at: 4.38,
      kind: "far",
      length: 1.6,
      level: 0.5,
      distance: 0.4,
      pan: 0.2,
      rate: 1.16,
      fade: [0, 0.8],
    },
    {
      at: 5.24,
      kind: "blast",
      length: 0.9,
      level: 0.34,
      distance: 0.7,
      pan: -0.45,
      rate: 0.84,
      fade: [0, 0.5],
    },

    { at: RING45, kind: "wind", length: 5.5, level: 0.3, fade: [0.1, 0.3] },
    {
      at: RING45,
      kind: "barrage",
      length: 5.5,
      level: 0.4,
      distance: 0.9,
      offset: 1.6,
      fade: [0.2, 0.5],
    },
    {
      at: 6.55,
      kind: "merlin-wide",
      level: 0.4,
      rate: 0.93,
      pan: 0.2,
      distance: 0.1,
      fade: [0.05, 0.6],
    },
    {
      at: 7.0,
      kind: "merlin-wide",
      length: 2.6,
      level: 0.27,
      rate: 0.85,
      pan: -0.15,
      distance: 0.3,
      fade: [0.1, 0.9],
    },
    {
      at: 8.35,
      kind: "echo",
      level: 0.42,
      distance: 0.45,
      pan: 0.2,
      fade: [0, 1],
    },
    {
      at: 9.3,
      kind: "far",
      length: 2,
      level: 0.42,
      distance: 0.6,
      pan: -0.3,
      rate: 0.9,
      fade: [0, 1.1],
    },
    {
      at: 10.1,
      kind: "echo",
      length: 1.4,
      level: 0.36,
      distance: 0.6,
      rate: 0.84,
      fade: [0, 0.7],
    },

    {
      at: STREET,
      kind: "treads",
      length: 3.3,
      level: 0.6,
      pan: -0.3,
      offset: 3.5,
      fade: [0.08, 0.9],
    },
    {
      at: 14.2,
      kind: "tracks",
      length: 3.3,
      level: 0.14,
      distance: 0.45,
      rate: 0.72,
      pan: -0.2,
      fade: [0.4, 0.4],
    },
    {
      at: STREET,
      kind: "boots",
      length: 3.4,
      level: 0.55,
      pan: 0.35,
      offset: 0.6,
      fade: [0.06, 0.4],
    },
    {
      at: STREET,
      kind: "fire",
      length: 6,
      level: 0.16,
      distance: 0.4,
      fade: [0.2, 0.3],
    },
    {
      at: 12.55,
      kind: "rattle-a",
      level: 0.32,
      distance: 0.65,
      pan: 0.2,
    },
    {
      at: 13.9,
      kind: "rattle-b",
      level: 0.34,
      distance: 0.6,
      pan: -0.3,
    },
    { at: FIRE, kind: "cannon", level: 0.67, rate: 0.96, pan: -0.1 },
    {
      at: FIRE,
      kind: "boom",
      length: 1.2,
      level: 0.32,
      rate: 0.9,
      fade: [0, 0.8],
    },
    {
      at: FIRE + 0.12,
      kind: "echo",
      length: 1.4,
      level: 0.42,
      pan: 0.35,
      rate: 1.1,
      fade: [0, 0.8],
    },
    { at: FIRE + 0.5, kind: "masonry", level: 0.6, pan: 0.3 },
    {
      at: FIRE + 0.62,
      kind: "collapse",
      length: 1.95,
      level: 0.6,
      pan: 0.3,
      rate: 1.08,
      distance: 0.15,
      fade: [0.02, 0.5],
    },

    {
      at: PAIR,
      kind: "fire",
      length: 4.5,
      level: 0.2,
      distance: 0.2,
      offset: 5,
      fade: [0.15, 0.4],
    },
    {
      at: PAIR,
      kind: "barrage",
      length: 1.7,
      level: 0.24,
      distance: 0.95,
      offset: 4.4,
      fade: [0.2, 0.4],
    },
    {
      at: 18.1,
      kind: "rattle-c",
      level: 0.22,
      distance: 0.8,
      pan: 0.5,
    },
    {
      at: NEAR_MISS,
      kind: "blast",
      length: 1.9,
      level: 0.74,
      pan: -0.3,
      rate: 1.12,
      fade: [0, 1.1],
    },
    { at: NEAR_MISS, kind: "flak-b", level: 0.5, pan: -0.3 },
    {
      at: NEAR_MISS + 0.55,
      kind: "clods",
      length: 2.1,
      level: 0.6,
      pan: -0.2,
      rate: 1.1,
      fade: [0.02, 0.9],
    },
    { at: 21, kind: "grit", length: 1, level: 0.3, pan: -0.1, fade: [0, 0.4] },

    {
      at: CELLAR,
      kind: "rumble",
      length: 5,
      level: 0.24,
      distance: 0.6,
      fade: [0.05, 0.3],
    },
    {
      at: CELLAR,
      kind: "boots",
      length: 3.2,
      level: 0.42,
      distance: 0.5,
      offset: 2.6,
      rate: 0.95,
      fade: [0.05, 0.7],
    },
    {
      at: CELLAR,
      kind: "tread-under",
      level: 0.11,
    },
    {
      at: 24.7,
      kind: "grit",
      length: 1.6,
      level: 0.55,
      rate: 0.9,
      fade: [0.01, 0.6],
    },
    {
      at: 25.75,
      kind: "grit",
      length: 1.2,
      level: 0.5,
      rate: 1.12,
      offset: 0.3,
      pan: 0.2,
      fade: [0.01, 0.5],
    },
    {
      at: 23.4,
      kind: "echo",
      length: 1.6,
      level: 0.3,
      distance: 0.9,
      rate: 0.74,
      fade: [0, 0.9],
    },

    {
      at: SQUARE,
      kind: "charge",
      length: 3.9,
      level: 0.28,
      offset: 0.2,
      rate: 1.04,
      fade: [0.05, 0.4],
    },
    {
      at: 32.2,
      kind: "charge",
      length: 1.8,
      level: 0.27,
      offset: 1.5,
      rate: 0.97,
      fade: [0.4, 0.25],
    },
    {
      at: SQUARE,
      kind: "tracks",
      length: 3.6,
      level: 0.18,
      distance: 0.4,
      rate: 0.92,
      pan: 0.2,
      fade: [0.1, 0.5],
    },
    {
      at: 27.45,
      kind: "cannon",
      level: 0.42,
      distance: 0.3,
      pan: -0.6,
      rate: 0.9,
    },
    {
      at: 27.95,
      kind: "blast",
      length: 1.1,
      level: 0.34,
      distance: 0.4,
      pan: -0.5,
      rate: 1.2,
      fade: [0, 0.6],
    },
    { at: 28.3, kind: "gun-b", level: 0.4, distance: 0.15, pan: 0.45 },
    { at: 29.05, kind: "gun-d", level: 0.42, distance: 0.15, pan: 0.6 },
    {
      at: 29.55,
      kind: "far",
      length: 1.2,
      level: 0.5,
      distance: 0.15,
      pan: 0.5,
      rate: 1.24,
      fade: [0, 0.6],
    },
    {
      at: 30.18,
      kind: "nade-a",
      length: 0.87,
      level: 0.34,
      distance: 0.35,
      pan: -0.4,
      fade: [0, 0.4],
    },
    {
      at: 30.45,
      kind: "gun-c",
      length: 0.62,
      level: 0.32,
      distance: 0.2,
      pan: 0.65,
      fade: [0, 0.2],
    },
    {
      at: 28.55,
      kind: "rattle-d",
      level: 0.32,
      distance: 0.45,
    },
    {
      at: 29.75,
      kind: "rattle-e",
      level: 0.3,
      distance: 0.5,
      pan: -0.3,
    },
    { at: MAIN, kind: "snap", level: 1, pan: 0.2, rate: 0.92 },
    {
      at: MAIN,
      kind: "blast",
      level: 1,
      pan: 0.15,
      rate: 0.86,
      fade: [0, 1.2],
    },
    { at: MAIN + 0.02, kind: "flak-a", level: 1, pan: 0.15 },
    {
      at: MAIN + 0.35,
      kind: "echo",
      level: 0.5,
      pan: -0.35,
      rate: 0.9,
      fade: [0, 1.2],
    },
    {
      at: MAIN + 0.85,
      kind: "collapse",
      length: 1.9,
      level: 0.5,
      distance: 0.25,
      pan: 0.2,
      offset: 0.4,
      fade: [0.05, 0.8],
    },
    {
      at: 32.98,
      kind: "nade-b",
      level: 0.36,
      distance: 0.3,
      pan: 0.4,
    },
    {
      at: 33.35,
      kind: "rattle-f",
      level: 0.3,
      distance: 0.45,
    },

    {
      at: STAIRS,
      kind: "boots",
      length: 4.7,
      level: 0.66,
      offset: 1.4,
      rate: 1.06,
      fade: [0.05, 0.5],
    },
    {
      at: 34.55,
      kind: "rattle-g",
      level: 0.52,
      distance: 0.15,
      pan: -0.2,
    },
    {
      at: 35.18,
      kind: "nade-c",
      level: 0.62,
      pan: 0.25,
    },
    {
      at: 36.15,
      kind: "gunfire",
      length: 0.55,
      level: 0.4,
      distance: 0.25,
      pan: 0.2,
      fade: [0.005, 0.15],
    },
    { at: 36.9, kind: "flak-c", level: 0.6, pan: -0.3 },
    {
      at: 36.95,
      kind: "masonry",
      length: 1.2,
      level: 0.4,
      pan: -0.3,
      rate: 1.1,
      fade: [0, 0.4],
    },
    {
      at: 37.7,
      kind: "rattle-h",
      level: 0.33,
      distance: 0.35,
    },

    {
      at: BANNER - 0.3,
      kind: "fire",
      length: 6.3,
      level: 0.42,
      distance: 0.15,
      offset: 8,
      fade: [0.45, 0.6],
    },
    {
      at: BANNER + 0.3,
      kind: "banner",
      length: 5.6,
      level: 0.8,
      pan: 0.15,
      fade: [0.3, 0.4],
    },
    {
      at: 39.65,
      kind: "roll",
      length: 4.4,
      level: 0.3,
      distance: 0.6,
      fade: [0.3, 1.6],
    },
    {
      at: 40.5,
      kind: "far",
      length: 2,
      level: 0.3,
      distance: 0.8,
      pan: -0.5,
      rate: 0.9,
      fade: [0, 1.2],
    },
    {
      at: 42.1,
      kind: "echo",
      length: 2,
      level: 0.26,
      distance: 0.8,
      pan: 0.6,
      rate: 0.8,
      fade: [0, 1.2],
    },

    {
      at: HUSH,
      kind: "wind",
      length: 11,
      level: 0.2,
      distance: 0.1,
      offset: 6,
      fade: [0.7, 0.8],
    },
    {
      at: HUSH + 0.5,
      kind: "blackbird",
      length: 10.4,
      level: 0.95,
      pan: 0.35,
      distance: 0.08,
      fade: [0.05, 1.2],
    },
    {
      at: HUSH + 0.1,
      kind: "walk",
      length: 5.4,
      level: 0.34,
      rate: 0.9,
      fade: [0.25, 0.6],
    },

    {
      at: COLUMN - 0.05,
      kind: "scuff",
      length: 5.6,
      level: 0.75,
      pan: -0.25,
      fade: [0.25, 0.35],
    },

    { at: SOUP, kind: "soup", level: 0.95 },
    {
      at: SOUP,
      kind: "town",
      length: 5.05,
      level: 0.2,
      distance: 0.35,
      offset: 3,
      fade: [0.2, 0.3],
    },
    {
      at: SOUP,
      kind: "fire",
      length: 5,
      level: 0.13,
      offset: 3,
      fade: [0.2, 0.3],
    },

    { at: WRITING, kind: "coal", level: 0.8, pan: -0.05 },
    {
      at: WRITING,
      kind: "wind",
      length: 4.05,
      level: 0.18,
      offset: 2,
      fade: [0.2, 0.25],
    },
    {
      at: WRITING,
      kind: "scuff",
      length: 4,
      level: 0.16,
      distance: 0.7,
      offset: 3,
      fade: [0.3, 0.3],
    },

    { at: TODAY, kind: "park", length: 8.5, level: 0.7, fade: [0.25, 2.2] },
  ],
  async build(stage) {
    const env = stage.env;
    const sets = new Map<string, Object3D[]>();
    const own = (key: string, ...list: Object3D[]) => {
      sets.set(key, [...(sets.get(key) ?? []), ...list]);
    };
    const herds: { begin(): void; end(): void }[] = [];
    const herd = (geometry: BufferGeometry, count: number) => {
      const item = new Herd(stage, geometry, count);
      herds.push(item);
      return item;
    };
    const wood = (geometry: BufferGeometry, count: number) => {
      const item = new Herd(stage, geometry, count, 1);
      herds.push(item);
      return item;
    };
    const crowd = (look: Look, count: number) => {
      const item = new Folk(stage, folk(look), count);
      herds.push(item);
      return item;
    };

    const field = new Yard(0, -0.06, 0.13);
    const street = new Yard(0, -0.06, 0.13);
    const plaza = new Yard(0, 0.1, 0.17);
    const pariser = new Yard(0, 0.01, 0.09);
    const lawn = new Yard(0, 0.09, 0.17);
    for (let i = 0; i < 46; i++) {
      const x = 0.2 * (noise(i * 3.1) - 0.5);
      const z = -0.17 + 0.18 * noise(i * 7.3);
      const r = 0.002 + 0.0036 * noise(i * 5.9);
      if (Math.abs(x) < 0.007 && z > -0.05) continue;
      field.spot(x, z, r, "rgba(0,200,0,.8)");
      field.spot(x, z, r * 2, "rgba(0,0,120,.5)");
    }
    for (const x of [-0.016, 0.014, 0.034])
      for (const s of [-1, 1])
        field.ruts(
          [
            [x + s * 0.00123, -0.19],
            [x + s * 0.00123, 0.06],
          ],
          0.0005,
          "rgba(0,90,60,1)"
        );
    for (const s of [-1, 1]) {
      street.ruts(
        [
          [s * 0.0122, -0.19],
          [s * 0.0122, 0.07],
        ],
        0.0042,
        "rgba(190,0,0,1)",
        9
      );
      for (let i = 0; i < 60; i++)
        street.spot(
          s * (0.0055 + 0.007 * noise(i * 3.7 + s)),
          0.06 - 0.24 * noise(i * 5.3 + s),
          0.0008 + 0.0018 * noise(i * 9.1),
          `rgba(${Math.round(90 + 150 * noise(i))},0,40,.8)`
        );
    }
    for (const [x, z, r] of [
      [4.4, -27, 2.4],
      [-5.6, -46, 2.8],
      [6.4, -96, 2.6],
      [-6, -112, 3],
    ] as const) {
      street.spot(x * M, z * M, r * M, "rgba(0,235,0,.9)");
      street.spot(x * M, z * M, r * 1.8 * M, "rgba(120,0,90,.6)");
    }
    plaza.ruts(
      [
        [-0.17, 0.1025],
        [0.17, 0.1025],
      ],
      0.013,
      "rgba(0,255,0,1)",
      6
    );
    for (let i = 0; i < 110; i++) {
      const x = 0.3 * (noise(i * 2.9) - 0.5);
      const z = 0.034 + 0.2 * noise(i * 6.1);
      if (z > 0.09 && z < 0.115) continue;
      const r = 0.0014 + 0.0034 * noise(i * 4.7) ** 2;
      plaza.spot(x, z, r, "rgba(0,170,0,.75)");
      plaza.spot(x, z, r * 2, "rgba(60,0,110,.5)");
    }
    for (let i = 0; i < 50; i++)
      pariser.spot(
        0.14 * (noise(i * 3.3) - 0.5),
        0.05 - 0.07 * noise(i * 8.1),
        0.001 + 0.003 * noise(i * 5.7),
        `rgba(${Math.round(60 + 130 * noise(i * 2))},0,50,.7)`
      );
    lawn.ruts(
      [
        [-0.17, 0.036],
        [0.17, 0.036],
      ],
      0.017,
      "rgba(255,0,0,1)",
      2
    );
    for (const x of [-0.03, 0.03])
      lawn.ruts(
        [
          [x, 0.03],
          [x, 0.26],
        ],
        0.006,
        "rgba(255,0,0,1)",
        2
      );
    lawn.ruts(
      [
        [-0.17, 0.142],
        [0.17, 0.142],
      ],
      0.007,
      "rgba(255,0,0,1)",
      2
    );
    const mud = { low: 0x3b342b, high: 0x7c7160 };
    const SOILS: Record<string, Soil> = {
      field: {
        yard: field,
        texture: field.texture(stage),
        deep: 0.0011,
        low: 0x2e281f,
        high: 0x665b48,
      },
      street: {
        yard: street,
        texture: street.texture(stage),
        pave: 1,
        deep: 0.0009,
        wet: 0.28,
        dust: 0.55,
      },
      plaza: {
        yard: plaza,
        texture: plaza.texture(stage),
        deep: 0.0016,
        dust: 0.5,
        ...mud,
      },
      pariser: {
        yard: pariser,
        texture: pariser.texture(stage),
        pave: 1,
        dust: 0.45,
        wet: 0.2,
      },
      lawn: { yard: lawn, texture: lawn.texture(stage), grass: 1 },
    };
    const earth = new Earth(stage, SOILS.field!);

    const tanks = new Tanks(stage, 4);
    herds.push(tanks);
    const shards = new Shards(stage, 60);
    herds.push(shards);
    const ppsh = crowd({ ...SOVIET, fine: 0.8 }, 40);
    const rifles = crowd(
      { ...SOVIET, gun: "rifle", roll: 0x6e6650, sack: 0x6a6248, fine: 0.8 },
      46
    );
    const resting = crowd(
      { coat: KHAKI, legs: DRAB, hat: "pilotka", belt: 0x4a3520 },
      5
    );
    const oldLook: Look = {
      coat: 0x6a6760,
      legs: 0x4b4a47,
      boots: "shoe",
      hem: 0.5,
      flare: 0.05,
      bulk: 0.02,
      hair: 0x9a968e,
      skin: 0xb0907c,
    };
    const old = crowd(
      { ...oldLook, hat: "felt", hatHex: 0x3d3a36, band: 0xc9c3b2 },
      1
    );
    const boy = crowd(
      {
        coat: 0x7f8272,
        legs: 0x5c5a50,
        boots: "shoe",
        hem: 0.6,
        flare: 0.05,
        hat: "m42",
        hatHex: 0x565c50,
        band: 0xc9c3b2,
        belt: 0x3c2c1e,
      },
      1
    );
    const oldFree = crowd(oldLook, 1);
    const boyFree = crowd(
      {
        coat: 0x7f8272,
        legs: 0x5c5a50,
        boots: "shoe",
        hem: 0.6,
        flare: 0.05,
        hair: 0x7a5a36,
      },
      1
    );
    const women = crowd(
      {
        coat: 0x59646a,
        legs: 0x5b4b41,
        boots: "shoe",
        hem: 0.46,
        flare: 0.07,
        hat: "scarf",
        hatHex: 0x8c9478,
        fine: 0.9,
      },
      12
    );
    const women2 = crowd(
      {
        coat: 0x7b5f50,
        legs: 0x5b4b41,
        boots: "shoe",
        hem: 0.44,
        flare: 0.08,
        hair: 0x5b4230,
        long: true,
        fine: 0.9,
      },
      10
    );
    const child = crowd(
      {
        coat: 0x8a4a42,
        legs: 0x6d6a62,
        boots: "shoe",
        hem: 0.55,
        flare: 0.09,
        hair: 0x8a6a42,
        long: true,
      },
      3
    );
    const captives = [
      crowd(
        { coat: FIELD, legs: SLATE, hat: "field", hatHex: 0x686e62, fine: 0.7 },
        40
      ),
      crowd(
        {
          coat: 0x83857a,
          legs: 0x5a5d58,
          hem: 0.5,
          flare: 0.05,
          hair: 0x4a3828,
          fine: 0.7,
        },
        40
      ),
    ];
    const cook = crowd(
      {
        coat: 0x8a8160,
        legs: DRAB,
        hat: "pilotka",
        apron: 0xcfc9b8,
        belt: 0x4a3520,
      },
      1
    );
    const guests = [
      crowd(
        {
          coat: 0x3f5674,
          legs: 0x3a3d45,
          boots: "shoe",
          hem: 0.78,
          hair: 0x3a2a1c,
          fine: 0.75,
        },
        20
      ),
      crowd(
        {
          coat: 0xa85a45,
          legs: 0x4b5566,
          boots: "shoe",
          hem: 0.78,
          hair: 0x7a5636,
          long: true,
          fine: 0.75,
        },
        20
      ),
      crowd(
        {
          coat: 0xcfc6b2,
          legs: 0x5e5648,
          boots: "shoe",
          hem: 0.7,
          hair: 0x9a938a,
          fine: 0.75,
        },
        20
      ),
    ];

    const glare = new Glare(stage, 24);
    herds.push(glare);
    const streaks = new Streaks(stage, 260);
    herds.push(streaks);
    const fx = new Fx(stage, 2600);

    const city = new Roofless(stage, [0.62, 0.85]);
    own("city", ...city.meshes);
    await stage.breathe();
    const yaks = new Flight(stage, yak(), 2);
    herds.push(yaks);

    const sites: Site[][] = [[], [], [], []];
    for (let k = 0; k < 11; k++) {
      const z = (24 - k * 20.4) * M;
      sites[(k * 3) % 4]!.push({ x: -0.013, z, yaw: PI / 2 });
      if (k !== 4)
        sites[(k * 3 + 2) % 4]!.push({ x: 0.013, z: z - 0.004, yaw: -PI / 2 });
    }
    for (let k = 0; k < 3; k++)
      sites[(k + 1) % 4]!.push({ x: (k - 1) * 0.0204, z: -0.205, yaw: 0 });
    const looks = [
      [1, 7, 4, 0.5],
      [2, 7, 5, 0.75],
      [3, 7, 4, 0.3],
      [4, 7, 4, 0.9],
    ] as const;
    const houses = looks.map(
      ([seed, bays, floors, loss], i) =>
        new Walls(stage, house45({ seed, bays, floors, loss }), sites[i]!)
    );
    await stage.breathe();
    const victimAt = [{ x: VICTIM.x * M, z: VICTIM.z * M, yaw: -PI / 2 }];
    const victim = new Walls(
      stage,
      house45({ seed: 7, bays: 7, floors: 4, loss: 0.28 }),
      victimAt
    );
    const felled = new Walls(
      stage,
      house45({ seed: 7, bays: 7, floors: 4, loss: 1.05 }),
      victimAt
    );
    const heaps = new Walls(
      stage,
      mound(1),
      Array.from({ length: 22 }, (_, k) => ({
        x: (k % 2 ? 1 : -1) * (0.0108 + 0.0012 * noise(k * 3)),
        z: 0.012 - k * 0.0094,
        yaw: k * 1.3,
        size: 0.7 + 0.5 * noise(k * 7),
      })).filter(({ x, z }) => !(x < 0 && z < -0.026 && z > -0.04))
    );
    heaps.uniforms.uBrick.value.set(0.9, 1.05, 1.1);
    const works = new Walls(stage, barricade(), [
      { x: 0, z: -0.075, yaw: 0 },
      { x: -0.0071, z: -0.0757, yaw: 0.12 },
      { x: 0.0072, z: -0.0754, yaw: 3.0 },
    ]);
    works.uniforms.uScar.value = 0;
    const posts = new Walls(stage, lampPost(1), [
      { x: -0.0088, z: -0.021, yaw: 0.2 },
      { x: 0.0088, z: -0.05, yaw: 2.9 },
      { x: -0.0088, z: -0.092, yaw: 0.5 },
      { x: 0.0088, z: -0.124, yaw: 3.4 },
    ]);
    posts.uniforms.uScar.value = 0;
    own("street", ...houses.map(({ mesh }) => mesh), heaps.mesh, posts.mesh);
    own("works", works.mesh);
    const tram = herd(wreckedTram(), 1);
    const chunk = herd(
      fuse(
        [],
        [
          box(1.5, 0.9, 0.6, 0x8d826c, {}),
          box(0.7, 0.8, 0.62, 0x7a5443, { x: 0.8, y: -0.2 }),
        ]
      ),
      34
    );
    const fists = herd(fist(), 3);
    const lids = new Mesh(
      helmet(true, 24),
      lit(env, new MeshLambertMaterial({ color: 0x565c50, side: 2 }), {
        key: "lid",
        color:
          "diffuseColor.rgb *= 0.7 + 0.5 * textureLod(tNoise, vCine * 9000.0, 0.0).b;",
      })
    );
    lids.scale.setScalar(M);
    lids.position.set(-0.98 * M, 1.12 * M, -75.0 * M);
    lids.rotation.set(0.16, 0.7, -0.2);
    lids.castShadow = lids.receiveShadow = true;
    stage.scene.add(lids);
    own("lids", lids);
    const drapes: Drape[] = [];
    for (let k = 3; k < 9; k++)
      for (const s of [-1, 1])
        for (let i = 0; i < 7; i++) {
          if (noise(k * 7.7 + i * 3.1 + s) < 0.22) continue;
          const low = noise(k * 3.3 + i * 5.9) > 0.45 ? 0 : 1;
          drapes.push({
            x: s * 12.72 * M,
            y: (5.5 + low * 3.75) * M,
            z: (24 - k * 20.4 - (s > 0 ? 4 : 0) + (i - 3) * 2.9) * M,
            yaw: (-s * PI) / 2,
            wide: 1.3 + 0.5 * noise(k * 5 + i),
            high: 2 + 1.2 * noise(k + i),
          });
        }
    own("hush", cloth(stage, null, drapes, 0xf6f2e8));

    const cellar = new Walls(stage, cellarRoom(), [{ x: 0, z: 0, yaw: 0 }]);
    const across = new Walls(
      stage,
      house45({ seed: 9, bays: 9, floors: 4, loss: 0.6 }),
      [
        { x: 0.002, z: -0.021, yaw: 0 },
        { x: -0.0245, z: -0.021, yaw: 0 },
        { x: 0.0285, z: -0.021, yaw: 0 },
      ]
    );
    own("cellar", cellar.mesh, across.mesh);
    const table = herd(crateTable(), 2);
    const bench = herd(stool(), 3);

    const old45 = new Walls(stage, reichstag(false), [{ x: 0, z: 0, yaw: 0 }]);
    old45.uniforms.uBrick.value.set(1.6, 2.2, 2.6);
    own("reichstag", old45.mesh);
    const small = new Walls(stage, reichstag(false), [
      { x: 0, z: 0, yaw: -PI / 2 },
    ]);
    small.uniforms.uBrick.value.set(1.6, 2.2, 2.6);
    own("city", small.mesh);
    const gateFar = new Walls(stage, brandenburg(), [
      { x: 0.13, z: 0.3, yaw: PI / 2 },
    ]);
    own("city", gateFar.mesh);
    await stage.breathe();
    const ditch = pool(stage, 340, 17);
    ditch.position.set(0, -0.75 * M, 0.1025);
    own("square", ditch);
    const debris = new Walls(
      stage,
      mound(3, 3, 1.1),
      Array.from({ length: 26 }, (_, k) => ({
        x: 0.2 * (noise(k * 3.7) - 0.5),
        z: 0.03 + 0.05 * noise(k * 5.1) + (k % 3 ? 0 : 0.09),
        yaw: k,
        size: 0.5 + 0.8 * noise(k * 9.1),
      })).filter(({ x, z }) => Math.abs(x) > 0.016 || z > 0.05)
    );
    debris.uniforms.uBrick.value.set(0.9, 1.05, 1.1);
    own("square", debris.mesh);
    const guns = herd(fieldGun(), 3);
    const red = cloth(
      stage,
      null,
      [{ x: 0, y: 0, z: 0, yaw: -0.25, wide: 2.5, high: 1.45 }],
      0xb0241c,
      true,
      0.3
    );
    red.receiveShadow = false;
    const staff = herd(pole(4.7, 0.05), 1);
    own("banner", red);

    const gate = new Walls(stage, brandenburg(), [{ x: 0, z: 0, yaw: 0 }]);
    const beside = new Walls(
      stage,
      house45({ seed: 11, bays: 8, floors: 4, loss: 0.7 }),
      [
        { x: -0.05, z: -0.002, yaw: 0.02 },
        { x: 0.052, z: -0.004, yaw: -0.02 },
        { x: -0.075, z: 0.001, yaw: 0.02 },
        { x: 0.077, z: -0.001, yaw: 0 },
        ...Array.from({ length: 7 }, (_, k) => ({
          x: (k - 3) * 0.027 + 0.004 * noise(k),
          z: -0.082 - 0.03 * noise(k * 3.1),
          yaw: 0.1 * (noise(k * 5) - 0.5),
        })),
      ]
    );
    const mess = new Walls(
      stage,
      mound(5, 3, 1),
      Array.from({ length: 14 }, (_, k) => ({
        x: (k % 2 ? 1 : -1) * (0.017 + 0.03 * noise(k * 3.1)),
        z: 0.004 + 0.022 * noise(k * 7.9),
        yaw: k,
        size: 0.6 + 0.6 * noise(k * 5.3),
      }))
    );
    mess.uniforms.uBrick.value.set(0.9, 1.05, 1.1);
    own("gate", gate.mesh, beside.mesh, mess.mesh);

    const stove = herd(kitchen(), 1);
    const pails = herd(pail(), 6);
    const bowls = herd(bowl(), 3);
    const spoon = herd(ladle(), 1);
    const wall = writtenWall(stage);
    own("wall", wall.mesh);
    const coal = herd(fuse([], [box(0.018, 0.018, 0.07, 0x151413, {})]), 1);

    const now = new Walls(stage, reichstag(true), [{ x: 0, z: 0, yaw: 0 }]);
    now.uniforms.uScar.value = 0;
    now.uniforms.uSoot.value = 0.22;
    own("today", now.mesh, ...glassDome(stage));
    const flags = cloth(
      stage,
      flagGeometry([0x16150f, 0xb3201c, 0xd9a520]).translate(0, 0, 0),
      [
        {
          x: -0.0605,
          y: 0.0502,
          z: -0.0055,
          yaw: PI / 2 + 0.3,
          wide: 4.6,
          high: 2.8,
        },
        {
          x: 0.0605,
          y: 0.0502,
          z: -0.0055,
          yaw: PI / 2 + 0.3,
          wide: 4.6,
          high: 2.8,
        },
      ],
      0xffffff,
      true
    );
    own("today", flags);
    const masts = herd(pole(12), 2);
    const trees = [0, 1, 2].map((kind) =>
      wood(
        leafy(kind, stage.mobile ? 700 : 1300, stage.mobile ? 0.048 : 0.036),
        16
      )
    );
    const thicket = [0, 1].map((kind) => wood(leafy(kind, 260, 0.08), 36));
    await stage.breathe();

    const plume = (list: Plume[], soot?: number) => {
      const item = new Plumes(env, stage.lens, list, soot);
      stage.after.add(item.mesh);
      return item;
    };
    const smoke = {
      city: plume(
        [
          [-1500, 300, 620, 95, 1],
          [-900, -900, 760, 120, 1],
          [300, -1300, 820, 130, 1],
          [1500, -700, 700, 120, 1],
          [1050, 120, 380, 52, 1],
          [-420, 1420, 460, 60, 0.8],
          [-1900, 1300, 640, 110, 1],
          [620, -480, 420, 60, 1],
          [2300, 300, 800, 150, 1],
          [-340, -560, 330, 44, 1],
        ].map(([x, z, height, width, fire]) => ({
          x: x! * M,
          y: 0.012,
          z: z! * M,
          height: height! * M,
          width: width! * M,
          lean: [0.42, 0.2] as [number, number],
          density: 0.78,
          fire,
        }))
      ),
      street: plume(
        [
          [-22, -150, 90, 15, 1],
          [27, -186, 120, 19, 1],
          [2, -260, 160, 26, 1],
          [34, -90, 70, 9, 1],
        ].map(([x, z, height, width, fire]) => ({
          x: x! * M,
          y: 0.006,
          z: z! * M,
          height: height! * M,
          width: width! * M,
          lean: [0.25, 0.1] as [number, number],
          density: 0.72,
          fire,
        }))
      ),
      square: plume(
        [
          [-52, -62, 150, 21, 1],
          [38, -80, 190, 25, 1],
          [150, -120, 210, 32, 1],
          [-190, -90, 230, 34, 1],
          [-6, -96, 130, 17, 0.7],
        ].map(([x, z, height, width, fire]) => ({
          x: x! * M,
          y: (Math.abs(x!) < 60 ? 20 : 4) * M,
          z: z! * M,
          height: height! * M,
          width: width! * M,
          lean: [0.5, -0.1] as [number, number],
          density: 0.8,
          fire,
        }))
      ),
    };

    const during = (at: number): Window => {
      const i = shots.findIndex((shot) => shot.at === at);
      return [at, shots[i + 1]?.at ?? END + 1];
    };

    const seelow = during(SEELOW);
    for (let i = 0; i < 64; i++)
      fx.add({
        kind: SMOKE,
        birth: -6 + 6.5 * noise(i * 3.1),
        life: 13,
        x: 0.2 * (noise(i * 5.3) - 0.5),
        y: (1 + 4 * noise(i * 2.7)) * M,
        z: (-30 - 170 * noise(i * 7.1)) * M,
        vx: 0.0012,
        size: 0.007,
        grow: 0.011,
        drag: 0.1,
        tone: 0.5,
        alpha: 0.2,
        from: seelow[0],
        to: seelow[1],
      });
    for (const [at, x, z, s] of [
      [0.9, -24, -46, 1],
      [2.1, 21, -64, 1.1],
      [3.3, -12, -34, 0.8],
      [4.35, 12, -44, 1],
      [5.2, -30, -72, 1.2],
    ] as const)
      shellburst(fx, at, [x * M, 0, z * M], s, seelow, { snow: 0 });

    const ring = during(RING45);
    for (let i = 0; i < 40; i++) {
      const at = RING45 + 0.1 + 5.3 * noise(i * 3.7);
      const a = PI * (0.62 + 0.9 * noise(i * 5.9));
      const r = 1.5 + 1.9 * noise(i * 7.7);
      const x = 0.4 + Math.sin(a) * r;
      const z = 0.4 + Math.cos(a) * r;
      fx.add({
        kind: GLOW,
        birth: at,
        life: 0.34,
        x,
        y: 0.02,
        z,
        size: 0.045,
        grow: 0.02,
        heat: 1,
        cool: 0.5,
        from: ring[0],
        to: ring[1],
      });
      for (let k = 0; k < 3; k++)
        fx.add({
          kind: SMOKE,
          birth: at + 0.05 * k,
          life: 5,
          x,
          y: 0.02 + 0.012 * k,
          z,
          vy: 0.012,
          drag: 0.6,
          size: 0.012,
          grow: 0.03,
          tone: 0.16,
          alpha: 0.7,
          from: ring[0],
          to: ring[1],
        });
    }
    for (const [at, x, z] of [
      [7.1, 250, 420],
      [8.2, 430, 260],
      [9.1, 90, 520],
      [9.9, 330, 90],
      [10.6, 210, 330],
    ] as const)
      blast(fx, at, [x * M, 0.012, z * M], 0.7, ring, {
        tone: 0.24,
        glare: 0.5,
      });

    const fight = during(STREET);
    const aimAt = Math.atan2(VICTIM.x - 1.5 - TANK.x, VICTIM.z - TANK.to);
    const muzzle: V3 = [
      TANK.x + Math.sin(aimAt) * 6.1,
      2.12,
      TANK.to - 0.32 + Math.cos(aimAt) * 6.1,
    ];
    cannon(fx, FIRE, muzzle, aimAt, fight, 1.25);
    const struck: V3 = [12.4 * M, 11 * M, (VICTIM.z + 2) * M];
    blast(fx, FIRE + 0.07, struck, 0.34, fight, {
      tone: 0.42,
      fire: 0.8,
      glare: 0.4,
    });
    shards.toss({
      at: FIRE + 0.08,
      from: [11.4, 11, VICTIM.z + 2],
      count: 60,
      up: [1, 9],
      out: 3.4,
      push: [-9, 0],
      size: [0.24, 0.8],
      spread: 2,
      window: fight,
    });
    for (let i = 0; i < 60; i++) {
      const u = noise(i * 3.3);
      fx.add({
        kind: SMOKE,
        birth: FIRE + 0.12 + 1.1 * noise(i * 5.1),
        life: 3.4,
        x: (12.6 - 2.5 * noise(i * 7.7)) * M,
        y: (2 + 14 * u) * M,
        z: (VICTIM.z + 17 * (noise(i * 2.3) - 0.5)) * M,
        vx: -0.0022 * noise(i * 9.7),
        vy: -0.0028,
        drag: 0.8,
        size: 0.0017,
        grow: 0.0042,
        tone: 0.56,
        alpha: 0.75,
        from: fight[0],
        to: fight[1],
      });
    }
    dustwave(
      fx,
      FIRE + 1.15,
      [0.0095, 0, VICTIM.z * M],
      [0.005, 0.017],
      fight,
      { count: 70, tone: 0.55, speed: 0.007, tall: 0.003 }
    );
    for (let i = 0; i < 40; i++)
      fx.add({
        kind: SMOKE,
        birth: STREET - 0.6 + 3.6 * noise(i * 3.9),
        life: 2.4,
        x: (TANK.x + (i % 2 ? 1.2 : -1.2)) * M,
        y: 0.0003,
        z: (TANK.from + 2 - 33 * noise(i * 3.9)) * M,
        vy: 0.0005,
        drag: 0.8,
        size: 0.0004,
        grow: 0.0015,
        tone: 0.5,
        alpha: 0.22,
        from: fight[0],
        to: fight[1],
      });

    const pair = during(PAIR);
    const [hx, hz] = IMPACT;
    fx.add({
      kind: GLOW,
      birth: NEAR_MISS,
      life: 0.1,
      x: hx * M,
      y: 0.7 * M,
      z: hz * M,
      size: 0.0026,
      grow: 0.0008,
      heat: 1,
      cool: 0.2,
      from: pair[0],
      to: pair[1],
    });
    for (let i = 0; i < 46; i++) {
      const a = noise(i * 3.3) * PI * 2;
      const up = 0.003 + 0.0125 * noise(i * 5.7) ** 1.3;
      const lean = 0.1 + 0.16 * noise(i * 7.9);
      fx.add({
        kind: SMOKE,
        birth: NEAR_MISS + 0.06 * noise(i * 2.1),
        life: 0.55 + (up / 0.0155) * 1.05 + 0.3 * noise(i * 9.1),
        x: (hx + 0.8 * (noise(i * 4.3) - 0.5)) * M,
        z: (hz + 0.8 * (noise(i * 6.1) - 0.5)) * M,
        vx: Math.cos(a) * up * lean,
        vz: Math.sin(a) * up * lean,
        vy: up,
        drag: 0.6,
        fall: 0.85,
        drift: 0.15,
        size: 0.00032,
        grow: 0.0011 + 0.0008 * noise(i * 8.3),
        heat: i < 4 ? 0.8 : 0,
        cool: 0.06,
        tone: 0.05 + 0.08 * noise(i * 1.7),
        alpha: 0.92,
        from: pair[0],
        to: pair[1],
      });
    }
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * PI * 2;
      const out = 0.0022 + 0.0024 * noise(i * 3.7);
      fx.add({
        kind: SMOKE,
        birth: NEAR_MISS + 0.08 + 0.2 * noise(i * 5.3),
        life: 1.3 + 0.9 * noise(i * 7.1),
        x: hx * M,
        y: 0.0002,
        z: hz * M,
        vx: Math.cos(a) * out,
        vz: Math.sin(a) * out,
        vy: 0.0003,
        drag: 2.2,
        drift: 0.2,
        size: 0.0004,
        grow: 0.0012,
        tone: 0.24,
        alpha: 0.34,
        from: pair[0],
        to: pair[1],
      });
    }
    shards.toss({
      at: NEAR_MISS,
      from: [hx, 0.2, hz],
      count: 48,
      up: [2.6, 9.5],
      out: 3.4,
      size: [0.1, 0.36],
      window: pair,
    });

    const below = during(CELLAR);
    for (let i = 0; i < 90; i++) {
      const at = 24.4 + 2.4 * noise(i * 3.1);
      const x = 4.4 * (noise(i * 5.3) - 0.5);
      const z = -2 + 3.2 * noise(i * 7.9);
      const grain = i % 3 > 0;
      fx.add({
        kind: grain ? SPECK : SMOKE,
        birth: at,
        life: grain ? 0.55 : 1.9,
        x: x * M,
        y: 0.68 * M,
        z: z * M,
        vy: grain ? 0 : -0.00025,
        fall: grain ? 1 : 0,
        drag: 0.2,
        drift: 0.05,
        size: grain ? 0.000007 : 0.00024,
        grow: grain ? 0 : 0.0006,
        tone: 0.6,
        alpha: grain ? 1 : 0.02,
        from: below[0],
        to: below[1],
      });
    }

    const storm = during(SQUARE);
    for (const [at, x, y, s] of HITS) {
      blast(fx, at, [x * M, y * M, 3 * M], s, storm, {
        tone: 0.36,
        fire: 0.85,
        glare: 0.42,
      });
      shards.toss({
        at,
        from: [x, y, 3],
        count: 12,
        up: [0.5, 5],
        out: 2.4,
        push: [0, 5],
        size: [0.25, 0.7],
        spread: 2,
        window: storm,
      });
    }
    const main: V3 = [27 * M, 21 * M, 3 * M];
    blast(fx, MAIN, main, 1.25, storm, { tone: 0.24, glare: 0.3 });
    shards.toss({
      at: MAIN,
      from: [27, 21, 3],
      count: 72,
      up: [1, 11],
      out: 7,
      push: [0, 9],
      size: [0.3, 1.1],
      spread: 4,
      window: storm,
    });
    dustwave(fx, MAIN + 0.9, [0.027, 0, 0.012], [0.03, 0.01], storm, {
      count: 70,
      tone: 0.42,
      speed: 0.012,
      tall: 0.008,
    });
    for (const [at, x, z, s] of [
      [27.9, -30, 105, 1],
      [29.5, 35, 80, 1.15],
      [30.2, -36, 92, 1],
      [32.2, -28, 66, 1.1],
      [33, 27, 78, 1],
    ] as const) {
      spurt(fx, at, [x, z], s, Math.sign(x), storm);
      shards.toss({
        at,
        from: [x, 0.2, z],
        count: 26,
        up: [2.6, 8.5],
        out: 3,
        size: [0.12, 0.42],
        window: storm,
      });
    }
    for (const [x, z, at] of GUNS)
      cannon(fx, at, [x, 1.75, z - 3.2], PI, storm, 0.9);
    for (const [x, z, yaw, at] of ARMOUR)
      cannon(
        fx,
        at,
        [x + Math.sin(yaw) * 6.2, 2.12, z + Math.cos(yaw) * 6.2],
        yaw,
        storm,
        1.25
      );
    const fire: Tracer[] = [];
    for (let i = 0; i < 90; i++) {
      const burst = Math.floor(i / 6);
      const at = SQUARE + 0.1 + 6.6 * noise(burst * 3.7) + (i % 6) * 0.085;
      const x = 96 * (noise(burst * 5.3) - 0.5);
      const aim = 70 * (noise(burst * 7.9) - 0.5) + 2.4 * (noise(i) - 0.5);
      fire.push({
        at,
        from: [x * M, (4 + 14 * noise(burst * 2.3)) * M, 1 * M],
        to: [
          aim * M,
          0.4 * M,
          (62 + 60 * noise(burst * 9.1) + 5 * noise(i * 3)) * M,
        ],
        speed: 0.42,
        wide: 0.00007,
        tint: burst % 3 ? [1, 0.62, 0.2] : [0.5, 1, 0.42],
      });
    }
    for (let i = 0; i < 48; i++) {
      const burst = Math.floor(i / 6);
      const at = SQUARE + 0.4 + 6 * noise(burst * 4.9 + 40) + (i % 6) * 0.09;
      const x = -40 + 80 * noise(burst * 6.1);
      fire.push({
        at,
        from: [x * M, 1.4 * M, (118 + 14 * noise(burst * 3)) * M],
        to: [
          (x * 0.7 + 3 * noise(i)) * M,
          (6 + 16 * noise(burst * 8.7) + noise(i * 5)) * M,
          1.5 * M,
        ],
        speed: 0.42,
        wide: 0.00007,
        tint: [1, 0.3, 0.12],
      });
    }
    const steps = during(STAIRS);
    const FLASH = Array.from({ length: 15 }, (_, i) => ({
      at: STAIRS + 0.35 + 3.9 * noise(i * 3.7),
      x: [-6, 0, 6][i % 3]!,
    }));
    for (const { at, x } of FLASH) {
      fx.add({
        kind: GLOW,
        birth: at,
        life: 0.1,
        x: x * M,
        y: 9.2 * M,
        z: 1.2 * M,
        size: 0.0024,
        grow: 0.001,
        heat: 1,
        cool: 0.3,
        from: steps[0],
        to: steps[1],
      });
      for (let k = 0; k < 3; k++)
        fx.add({
          kind: SMOKE,
          birth: at + 0.05 * k,
          life: 3.4,
          x: x * M,
          y: (9 + k) * M,
          z: 2 * M,
          vz: 0.0016,
          vy: 0.0008,
          drag: 0.8,
          size: 0.0008,
          grow: 0.0026,
          tone: 0.4,
          alpha: 0.36,
          from: steps[0],
          to: steps[1],
        });
    }
    for (const at of [35.2, 36.9])
      blast(fx, at, [(at > 36 ? -9 : 7.5) * M, 9 * M, 1.5 * M], 0.16, steps, {
        tone: 0.4,
        glare: 0.5,
      });
    const night = during(BANNER);
    for (let i = 0; i < 110; i++)
      fx.add({
        kind: SPECK,
        birth: BANNER - 4 + 9.6 * noise(i * 3.7),
        life: 4.6,
        x: (-34 + 74 * noise(i * 5.3)) * M,
        y: (18 + 16 * noise(i * 7.1)) * M,
        z: (-34 + 24 * noise(i * 2.9)) * M,
        vx: 0.0016 * (0.4 + noise(i)),
        vy: 0.0016 + 0.0022 * noise(i * 9.7),
        drag: 0.05,
        size: 0.00006 + 0.00005 * noise(i * 4.1),
        grow: 0,
        heat: 0.75,
        cool: 6,
        from: night[0],
        to: night[1],
      });
    for (const at of [39.7, 41.2, 42.9, 43.6])
      fx.add({
        kind: GLOW,
        birth: at,
        life: 0.28,
        x: (at > 42 ? 120 : -80) * M,
        y: 0.02,
        z: -0.42,
        size: 0.16,
        grow: 0.02,
        heat: 0.8,
        cool: 0.5,
        from: night[0],
        to: night[1],
      });
    const broth = during(SOUP);
    const kx = KITCHEN.x * M;
    const kz = KITCHEN.z * M;
    for (let i = 0; i < 96; i++) {
      const chimney = i % 3 === 0;
      fx.add({
        kind: SMOKE,
        birth: SOUP - 2.5 + 7.6 * noise(i * 3.7),
        life: 2.7,
        x: kx + (chimney ? 0.31 : 0.42 * (noise(i) - 0.5)) * M,
        y: (chimney ? 2.44 : 1.29) * M,
        z: kz + (chimney ? -0.45 : 0.3 * (noise(i * 5) - 0.5)) * M,
        vx: 0.00012,
        vy: chimney ? 0.001 : 0.00034,
        drag: 0.35,
        size: chimney ? 0.00009 : 0.00013,
        grow: chimney ? 0.0005 : 0.00034,
        tone: chimney ? 0.42 : 0.9,
        alpha: chimney ? 0.26 : 0.055,
        from: broth[0],
        to: broth[1],
      });
    }

    const lamps = houses[0]!.uniforms.uLamps.value;
    const place = heading();
    const go = (
      crew: Folk,
      x: number,
      z: number,
      yaw: number,
      speed: number,
      clock: number,
      {
        y = 0,
        size = 1,
        gun,
        stride = speed > 2.2 ? 2.1 : 1.4,
        seed = 0,
        dye,
        shape,
        lift,
      }: {
        y?: number;
        size?: number;
        gun?: "ppsh" | "rifle";
        stride?: number;
        seed?: number;
        dye?: V3;
        shape?: (pose: Pose) => void;
        lift?: (x: number, z: number) => number;
      } = {}
    ) => {
      const d = speed * clock;
      const px = x + Math.sin(yaw) * d;
      const pz = z + Math.cos(yaw) * d;
      const phase = d / (stride * size) + noise(seed * 3.3 + 1);
      const pose =
        speed > 2.2 ? run(stride, phase, gun) : walk(stride, phase, gun);
      shape?.(pose);
      crew.put(
        px * M,
        (y + (lift?.(px, pz) ?? 0)) * M,
        pz * M,
        yaw,
        pose,
        size,
        dye
      );
      return [px, pz] as const;
    };
    const tint = (i: number, range = 0.3): V3 => {
      const k = 1 - range / 2 + range * noise(i * 7.7);
      return [
        k * (0.97 + 0.06 * noise(i * 3.1)),
        k,
        k * (0.94 + 0.1 * noise(i * 5.9)),
      ];
    };

    scene.floor = (x, z, t) => {
      const at = shots[shotIndex(shots, t)]!.at;
      if (at === CELLAR) return -1.45 * M;
      if (at === STAIRS || at === SQUARE)
        return Math.abs(x) < STEPS.half * M ? shin(0, stairs(z / M)) * M : 0;
      return 0;
    };

    return (t) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      const at = shot.at;
      const is = (key: number) => at === key;
      const age = t - at;
      env.uTime.value = t;
      stage.mood(MOODS[at]!);
      stage.exposure =
        (
          {
            [SEELOW]: 1.9,
            [RING45]: 1.75,
            [STREET]: 2,
            [PAIR]: 1.9,
            [CELLAR]: 2.5,
            [SQUARE]: 2.2,
            [STAIRS]: 2.1,
            [BANNER]: 2.5,
            [HUSH]: 2.1,
            [COLUMN]: 2,
            [SOUP]: 1.95,
            [WRITING]: 1.9,
            [TODAY]: 1.6,
          } as Record<number, number>
        )[at] ?? 1.65;
      stage.saturation = is(TODAY) ? 1.12 : t >= HUSH ? 0.92 : 1;
      stage.contrast = is(CELLAR) ? 1.46 : is(TODAY) ? 1.26 : 1.34;
      stage.bloom = is(SEELOW) ? 0.05 : 0.032;
      stage.ambient.intensity = is(CELLAR)
        ? 0.34
        : is(SEELOW)
          ? 1.2
          : is(STREET) || is(PAIR)
            ? 1.9
            : 1.5;
      env.uCover.value = is(TODAY) ? 0.2 : 0;
      const [sx, sz, reach] = (
        {
          [SEELOW]: [0, -0.03, 0.06],
          [RING45]: [0.35, 0.45, 0.75],
          [STREET]: [0, -0.03, 0.06],
          [PAIR]: [0, -0.079, 0.016],
          [CELLAR]: [0, -0.002, 0.011],
          [SQUARE]: [0, 0.075, 0.13],
          [STAIRS]: [0, 0.018, 0.036],
          [BANNER]: [0, 0, 0.045],
          [HUSH]: [0, -0.086, 0.024],
          [COLUMN]: [-0.002, 0.024, 0.045],
          [SOUP]: [kx + 0.002, kz, 0.009],
          [WRITING]: [0, 0.0006, 0.0026],
          [TODAY]: [0, 0.05, 0.14],
        } as Record<number, [number, number, number]>
      )[at]!;
      stage.shadow(sx, sz, reach);

      const streetOn = is(STREET) || is(PAIR) || is(HUSH) || is(SOUP);
      const visible: Record<string, boolean> = {
        city: is(RING45),
        street: streetOn,
        works: streetOn,
        lids: is(HUSH) || is(SOUP),
        hush: is(HUSH) || is(SOUP),
        cellar: is(CELLAR),
        reichstag: is(SQUARE) || is(STAIRS) || is(BANNER),
        square: is(SQUARE) || is(STAIRS) || is(BANNER),
        banner: is(BANNER),
        gate: is(COLUMN),
        wall: is(WRITING),
        today: is(TODAY),
      };
      for (const [key, list] of sets)
        for (const item of list) item.visible = visible[key]!;
      const fallen = t > FIRE + 0.34;
      victim.mesh.visible = streetOn && !fallen;
      felled.mesh.visible = streetOn && fallen;
      earth.mesh.visible = !is(RING45);
      const soil =
        SOILS[
          is(SEELOW)
            ? "field"
            : visible.square
              ? "plaza"
              : is(COLUMN)
                ? "pariser"
                : is(TODAY)
                  ? "lawn"
                  : "street"
        ]!;
      earth.set(soil);
      if (is(SQUARE)) earth.update(0, 0.112);
      else if (is(PAIR) || is(HUSH)) earth.update(0, -0.077);
      else if (is(STREET)) earth.update(0, -0.01);
      else if (is(SOUP)) earth.update(kx, kz);
      else if (is(COLUMN)) earth.update(0.004, 0.018);
      else if (is(TODAY)) earth.update(-0.05, 0.1);
      else earth.update(0, 0);
      old45.uniforms.uEmber.value = is(BANNER) ? 1.1 : is(SQUARE) ? 0.9 : 0.6;
      for (const house of [...houses, victim, felled])
        house.uniforms.uEmber.value = is(STREET) ? 0.5 : is(PAIR) ? 0.3 : 0;
      smoke.city.update(t * 1.4, is(RING45) ? 0.85 : 0);
      smoke.street.update(
        t,
        is(STREET) || is(PAIR) ? 0.75 : is(HUSH) || is(SOUP) ? 0.22 : 0
      );
      smoke.square.update(
        t,
        is(SQUARE) || is(STAIRS) ? 0.72 : is(BANNER) ? 0.85 : 0
      );

      let shake = 0;
      for (const lamp of lamps) lamp.set(0, -9, 0, 0);
      env.uBurstLight.value.setRGB(0, 0, 0);
      const flashAt = (
        when: number,
        x: number,
        y: number,
        z: number,
        power: number,
        fade = 0.12
      ) => {
        const since = t - when;
        if (since < 0 || since > fade * 6) return;
        env.uBurstPos.value.set(x * M, y * M, z * M);
        env.uBurstLight.value
          .setRGB(1, 0.62, 0.3)
          .multiplyScalar(power * Math.exp(-since / fade));
      };
      const jolt = (when: number, power: number, fade = 0.35) => {
        if (t > when) shake += power * Math.exp(-(t - when) / fade);
      };

      for (const item of herds) item.begin();
      shards.draw(t);

      if (is(SEELOW)) {
        for (let i = 0; i < 9; i++) {
          const x = (i - 4) * 47 + 14 * (noise(i * 3.1) - 0.5);
          const beat = 0.93 + 0.07 * Math.sin(t * 9 + i * 2.1);
          const swing = 0.75 + 0.25 * Math.sin(t * 0.5 + i * 1.7);
          glare.put(
            x,
            2.4,
            -232 - 26 * noise(i * 5.3),
            92,
            [0.8, 0.9, 1],
            1.15 * beat * swing
          );
        }
        for (let i = 0; i < 52; i++) {
          const row = Math.floor(i / 13);
          const x = (((i * 7) % 13) - 6) * 5.4 + 3 * (noise(i * 3.7) - 0.5);
          const z = -9 - row * 17 - 13 * noise(i * 5.1);
          const lane = Math.abs(x) < 2.6 && z > -30 ? (x < 0 ? -2.8 : 3) : 0;
          const crew = i % 3 ? ppsh : rifles;
          go(
            crew,
            x + lane,
            z,
            0.07 * (noise(i * 9.1) - 0.5),
            3 + 0.9 * noise(i * 2.3),
            age,
            {
              gun: i % 3 ? "ppsh" : "rifle",
              seed: i,
              size: 0.95 + 0.1 * noise(i * 6.1),
            }
          );
        }
        for (const [k, x, z] of [
          [0, -16, -52],
          [1, 14, -76],
          [2, 34, -63],
        ] as const) {
          const d = 5.4 * age;
          tanks.put({
            x,
            z: z + d,
            yaw: 0,
            run: d,
            rock: 0.012 * Math.sin(t * 3 + k * 2),
            turret: 0.12 * Math.sin(t * 0.5 + k),
          });
        }
        for (const { at: when, x, drift, high } of SALVOS) {
          const s = t - when;
          if (s < 0 || s > 3.4) continue;
          const spot = (u: number): V3 => {
            const d = 235 * u;
            return [
              (x + drift * u) * M,
              (14 + high * (1 - Math.exp(-u * 0.9))) * M,
              (-560 + d) * M,
            ];
          };
          streaks.put(
            spot(Math.max(0, s - 0.12)),
            spot(s),
            0.0005,
            [1, 0.46, 0.14],
            5.5 * Math.min(1, s * 5) * ramp(3.4, 2.6, s)
          );
        }
        for (const [when, x, z] of [
          [0.9, -24, -46],
          [2.1, 21, -64],
          [3.3, -12, -34],
          [4.35, 12, -44],
          [5.2, -30, -72],
        ] as const) {
          flashAt(when, x, 2, z, 0.0022);
          jolt(when, 0.0022);
        }
      }

      if (is(RING45))
        for (const keys of legs) {
          fly(keys, t, place);
          yaks.put(
            place.x,
            place.y,
            place.z,
            place.yaw,
            place.pitch,
            place.roll
          );
        }

      if (is(STREET)) {
        const k = ramp(STREET - 1.2, 14.3, t);
        const z = TANK.from + (TANK.to - TANK.from) * k;
        const since = t - FIRE;
        const kick = recoil(since);
        tanks.put({
          x: TANK.x,
          z,
          yaw: PI,
          run: TANK.from - z,
          turret: (aimAt - PI) * ramp(12.4, 14.4, t),
          gun: 0.16 * ramp(13, 14.6, t),
          kick,
          rock:
            0.05 * kick * 2 +
            0.018 *
              Math.exp(-Math.max(0, t - 14.2) * 3) *
              Math.sin((t - 14.2) * 9) *
              (t > 14.2 ? 1 : 0),
        });
        tram.put(-7.4 * M, 0, -44 * M, 0.34, 0, 0.06);
        for (let i = 0; i < 19; i++) {
          const right = i % 2 === 0;
          const x = right
            ? 5.7 + 1.9 * noise(i * 3.1)
            : -6 - 2.2 * noise(i * 3.1);
          const z0 = right ? 17 - i * 3 : 12 - i * 3;
          const slow = 0.55 + 0.45 * noise(i * 5.7);
          go(
            i % 3 ? ppsh : rifles,
            x,
            z0,
            PI + 0.03 * (noise(i) - 0.5),
            2.9 * slow + 0.8,
            age,
            {
              gun: i % 3 ? "ppsh" : "rifle",
              seed: i,
              stride: 1.75,
              shape: ({ legs }) => {
                legs.lean += 0.16;
              },
            }
          );
        }
        const drop = t - FIRE - 0.16;
        if (drop > 0)
          for (let i = 0; i < 34; i++) {
            const wait = 0.55 * noise(i * 3.7);
            const s = Math.max(0, drop - wait);
            if (s === 0) continue;
            const y0 = 5 + 11 * noise(i * 5.3);
            const size = 0.35 + 0.9 * noise(i * 7.1) ** 2;
            const y = Math.max(0.25 * size, y0 - 4.9 * s * s);
            const land = Math.sqrt((y0 - 0.25 * size) / 4.9);
            const u = Math.min(s, land);
            chunk.put(
              (12.7 - (0.8 + 3.4 * noise(i * 2.9)) * u) * M,
              y * M,
              (VICTIM.z +
                15 * (noise(i * 9.7) - 0.5) +
                (noise(i * 4.3) - 0.5) * 2 * u) *
                M,
              i + u * 1.4,
              u * 2.6 * (noise(i * 6.7) - 0.5),
              u * 2.2 * (noise(i * 8.3) - 0.5),
              size
            );
          }
        flashAt(FIRE, muzzle[0], muzzle[1], muzzle[2], 0.00016, 0.07);
        jolt(FIRE, 0.008, 0.3);
        jolt(FIRE + 1.2, 0.0025, 0.5);
        shake += 0.0007 * ramp(12, 13.2, t) * ramp(14.4, 13.4, t);
      }

      if (is(PAIR)) {
        const duck =
          ramp(NEAR_MISS + 0.08, NEAR_MISS + 0.34, t) *
          (1 - 0.72 * ramp(20.6, 21.7, t));
        const k = 0.36 + 0.62 * duck;
        const elder = crouch(t, 2, k);
        const lad = crouch(t, 5, k * 0.94);
        elder.legs.look = -0.55 + 0.35 * ramp(20.8, 21.6, t) * 1;
        elder.legs.look = 0.1 + 0.6 * ramp(20.7, 21.4, t) - 0.35 * duck;
        elder.legs.nod += 0.3 * duck;
        lad.legs.look = -0.25 * (1 - duck) - 0.2;
        lad.legs.nod += 0.34 * duck;
        const mix = (a: V3, b: V3, u: number): V3 => [
          a[0] + (b[0] - a[0]) * u,
          a[1] + (b[1] - a[1]) * u,
          a[2] + (b[2] - a[2]) * u,
        ];
        const embrace = ramp(NEAR_MISS + 0.1, NEAR_MISS + 0.5, t);
        elder.right = mix([-0.16, 1.12, 0.38], [-0.2, 1.15, 0.36], duck);
        elder.left = mix([0.16, 1.1, 0.4], [0.62, 1.24, 0.02], embrace);
        lad.right = mix([-0.1, 1.12, 0.34], [-0.13, 1.66, 0.1], duck);
        lad.left = mix([0.1, 1.24, 0.38], [0.13, 1.66, 0.1], duck);
        old.put(-0.12 * M, 0, -76.35 * M, 0.02, elder, 1);
        boy.put(0.46 * M, 0, -76.22 * M, 0.02 - 0.12 * duck, lad, 0.86);
        fists.put(1.15 * M, 1.02 * M, -75.6 * M, 0.3, 0.62);
        for (let i = 0; i < 4; i++) {
          const x = [-6.6, -4.6, 4.7, 6.9][i]!;
          captives[1]!.put(
            x * M,
            0,
            -76.6 * M,
            0.1 * (noise(i) - 0.5),
            crouch(t, i, 0.5 + 0.4 * duck),
            0.98,
            tint(i)
          );
        }
        flashAt(NEAR_MISS, IMPACT[0], 2.6, IMPACT[1] + 7, 0.00016, 0.06);
        jolt(NEAR_MISS, 0.009, 0.32);
      }

      if (is(CELLAR)) {
        table.put(-1.15 * M, -1.55 * M, -0.75 * M, 0.3);
        table.put(-0.35 * M, -1.55 * M, -2.2 * M, 0);
        bench.put(-1.95 * M, -1.55 * M, 0.05 * M, 0.75);
        bench.put(1.5 * M, -1.55 * M, -1.6 * M, 1.4);
        const flick =
          0.9 +
          0.1 * Math.sin(t * 13) * Math.sin(t * 7.3) -
          0.25 * Math.exp(-(((t - 25.4) / 0.25) ** 2));
        lamps[1]!.set(0, 0.4 * M, -2.45 * M, 0.0000009);
        lamps[0]!.set(-1.13 * M, -0.6 * M, -0.72 * M, 0.0000021 * flick);
        glare.put(-1.13, -0.752, -0.756, 0.2, [1, 0.55, 0.2], 0.7 * flick);
        const small = rest(t, 3);
        small.right = [-0.2, 1.42, 0.36];
        small.left = [0.18, 1.42, 0.36];
        small.legs.nod = -0.08;
        small.legs.look = 0.2 * Math.sin(t * 0.8);
        child.put(-0.36 * M, -0.9 * M, -2.18 * M, PI, small, 0.62);
        const mother = rest(t, 1);
        mother.left = [0.36, 1.3, 0.3];
        mother.right = [-0.1, 1.08, 0.3];
        mother.legs.look = 0.45;
        mother.legs.nod = -0.18;
        women.put(0.42 * M, -1.55 * M, -1.7 * M, PI + 0.62, mother, 0.97);
        const gran = seated(t, 4);
        gran.legs.nod = 0.3 - 0.25 * ramp(24.6, 25.2, t);
        women2.put(
          -1.98 * M,
          -1.55 * M,
          0.08 * M,
          2.3,
          gran,
          0.95,
          [1.1, 1.08, 1.05]
        );
        for (let i = 0; i < 9; i++) {
          const x = -5.5 - i * 1.9 - 0.8 * noise(i * 3.1);
          go(
            i % 2 ? ppsh : rifles,
            x,
            -4.3 - 1.1 * noise(i * 7.3),
            PI / 2,
            4.2,
            age,
            { gun: i % 2 ? "ppsh" : "rifle", seed: i }
          );
        }
        const d = 5 * (t - 24.2);
        tanks.put({
          x: -8.5 + d,
          z: -8.2,
          yaw: PI / 2,
          run: d,
          rock: 0.01 * Math.sin(t * 5),
        });
        shake += 0.0022 * ramp(24.3, 25.4, t);
      }

      if (is(SQUARE)) {
        const wade = (_x: number, z: number) => -1.25 * trench(z);
        for (let i = 0; i < 60; i++) {
          const x =
            i % 2 ? -30 + 46 * noise(i * 3.7) : -52 + 100 * noise(i * 3.7);
          const z =
            i % 2
              ? 108 + 46 * noise(i * 5.3 + 2)
              : 58 + 80 * noise(i * 5.3 + 2);
          if (Math.abs(x + 17) < 2.2 && z > 124) continue;
          const slow = 1 - 0.35 * trench(z - 3.6 * age);
          const close = z > 112;
          const down = !close && noise(i * 9.3) > 0.88;
          if (down) {
            const pose = crouch(t, i, 1);
            [pose.right, pose.left] = HANDS.ppsh;
            pose.legs.lean += 0.16;
            ppsh.put(x * M, wade(x, z) * M, z * M, PI, pose, 1);
            continue;
          }
          const long = close || i % 3 === 0;
          go(
            long ? rifles : ppsh,
            x,
            z,
            PI + 0.12 * (noise(i * 7.9) - 0.5),
            (3.5 + 0.8 * noise(i)) * slow,
            age,
            {
              gun: long ? "rifle" : "ppsh",
              seed: i,
              stride: 1.8,
              lift: wade,
              shape: stoop,
            }
          );
        }
        for (const [x, z, yaw, when] of ARMOUR) {
          const kick = recoil(t - when);
          tanks.put({ x, z, yaw, kick, gun: 0.06, rock: 0.05 * kick });
        }
        const d = 3.4 * age;
        tanks.put({
          x: 1.5,
          z: 143 - d,
          yaw: PI,
          run: d,
          rock: 0.012 * Math.sin(t * 4),
          turret: 0.1,
        });
        GUNS.forEach(([x, z, when], i) => {
          guns.put(
            x * M,
            0,
            (z + recoil(t - when) * 0.7) * M,
            PI,
            0.02 * recoil(t - when)
          );
          for (const [ox, oz, yaw] of [
            [-1.3, 1.6, PI - 0.3],
            [1.2, 1.9, PI + 0.4],
            [0.2, 3.2, PI],
          ] as const)
            resting.put(
              (x + ox) * M,
              0,
              (z + oz) * M,
              yaw,
              crouch(t, i + ox, 0.75),
              1
            );
        });
        tracers(streaks, fire, t);
        for (const [when, x, y, s] of HITS) {
          flashAt(when, x, y, 6, 0.0006 * s, 0.09);
          jolt(when, 0.0014, 0.25);
        }
        for (const [, , when] of GUNS) jolt(when, 0.002, 0.2);
        for (const [, , , when] of ARMOUR) jolt(when, 0.0035, 0.25);
        flashAt(MAIN, 27, 21, 9, 0.0042, 0.16);
        jolt(MAIN, 0.011, 0.55);
      }

      if (is(STAIRS)) {
        for (let i = 0; i < 24; i++) {
          const x = -11 + 22 * noise(i * 3.7) + (i % 5 ? 0 : 1);
          const z = 14 + 32 * noise(i * 5.3 + 1);
          const speed = 2.75 + 0.7 * noise(i * 7.1);
          const depth = z - speed * age;
          const door = [-6, 0, 6][i % 3]!;
          const k = ramp(12, 3, depth);
          if (depth < 0.6) continue;
          const hidden = x * (1 - k) + door * k;
          const long = z > 26 || i % 3 === 0;
          go(long ? rifles : ppsh, hidden, z, PI, speed, age, {
            gun: long ? "rifle" : "ppsh",
            seed: i,
            stride: 1.7,
            lift: (_x, zz) => stairs(zz),
            shape: ({ legs }) => {
              legs.lean += 0.28;
              legs.nod -= 0.16;
            },
          });
        }
        for (const [i, x] of [-13.4, 12.9].entries())
          rifles.put(x * M, 0, (29 + i) * M, PI, crouch(t, i, 0.8), 1);
        for (const { at: when, x } of FLASH)
          flashAt(when, x, 9.4, 2.4, 0.000045, 0.05);
        for (const when of [35.2, 36.9]) {
          flashAt(when, when > 36 ? -9 : 7.5, 9, 3, 0.00016, 0.09);
          jolt(when, 0.0045, 0.3);
        }
        shake += 0.0006;
      }

      if (is(BANNER)) {
        const y = CREST.y;
        const rise = ramp(39.6, 41.6, t);
        const tilt = 1.15 * (1 - rise);
        const fx0 = 2.3;
        staff.put(fx0 * M, (y + 0.3) * M, (CREST.z + 1.6) * M, PI / 2, -tilt);
        const tip = 4.2;
        red.position.set(
          (fx0 + Math.sin(tilt) * tip) * M,
          (y + 0.3 + Math.cos(tilt) * tip - 0.3) * M,
          (CREST.z + 1.6) * M
        );
        const holder = rest(t, 1);
        holder.right = [-0.12, 1.3 + 0.18 * rise, 0.42];
        holder.left = [0.06, 1.05 + 0.18 * rise, 0.42];
        resting.put(
          (fx0 - 0.45) * M,
          y * M,
          (CREST.z + 1.6) * M,
          PI / 2,
          holder,
          1
        );
        const helper = rest(t, 4);
        helper.right = [-0.1, 1.5 + 0.2 * rise, 0.44];
        helper.left = [0.1, 1.35 + 0.2 * rise, 0.44];
        ppsh.put(
          (fx0 + 0.75) * M,
          y * M,
          (CREST.z + 1.9) * M,
          -PI / 2 - 0.2,
          helper,
          1
        );
        rifles.put(
          (fx0 - 2.5) * M,
          y * M,
          (CREST.z + 2.1) * M,
          0.4,
          crouch(t, 6, 0.85),
          1
        );
        resting.put(
          (fx0 + 2.6) * M,
          y * M,
          (CREST.z + 1.7) * M,
          -0.5,
          crouch(t, 8, 0.6),
          1
        );
        lamps[1]!.set(
          -0.012,
          0.03,
          0.022,
          0.00012 * (0.85 + 0.15 * Math.sin(t * 7) * Math.sin(t * 4.3))
        );
      }

      if (is(HUSH)) {
        const step = age + 1.4;
        go(oldFree, 0.3, -78.4, PI + 0.03, 1.0, step, {
          stride: 1.25,
          seed: 2,
          shape: (pose) => {
            pose.left = [0.5, 1.26, 0.06];
            pose.legs.lean = 0.1;
            pose.legs.look = 0.3;
          },
        });
        go(boyFree, -0.3, -78.4, PI + 0.03, 1.0, step, {
          stride: 1.35,
          size: 0.86,
          seed: 2.4,
        });
        fists.put(-0.35 * M, 1.08 * M, -75.05 * M, 1.25, 0.06);
        for (let i = 0; i < 13; i++) {
          const s = i % 2 ? 1 : -1;
          const z = -86 - i * 5.2;
          const x = s * (8.6 - 3 * noise(i * 3.3));
          const crew = i % 3 ? women : women2;
          if (i % 4 === 1)
            go(
              crew,
              s * 9.8,
              z,
              (-s * PI) / 2 + 0.5 * (noise(i) - 0.5),
              0.75,
              age,
              { stride: 1.15, seed: i, dye: tint(i, 0.4), size: 0.96 }
            );
          else {
            const pose = rest(t, i);
            pose.legs.nod = -0.12 * noise(i * 5);
            crew.put(
              x * M,
              0,
              z * M,
              -s * (0.6 + noise(i * 7)),
              pose,
              0.94 + 0.08 * noise(i * 9),
              tint(i, 0.4)
            );
          }
          if (i % 5 === 2)
            child.put(
              (x - s * 0.6) * M,
              0,
              (z + 0.2) * M,
              -s * 0.8,
              rest(t, i * 3),
              0.6,
              tint(i, 0.3)
            );
        }
        tram.put(7.4 * M, 0, -104 * M, 0.24, 0, 0.05);
      }

      if (is(COLUMN)) {
        for (let i = 0; i < 80; i++) {
          const row = Math.floor(i / 4);
          const file = (i % 4) - 1.5;
          const z = 42 - row * 1.9 + 0.35 * (noise(i * 3.7) - 0.5);
          const x = -1.2 + file * 0.86 + 0.26 * (noise(i * 5.3) - 0.5);
          go(captives[i % 5 < 2 ? 1 : 0]!, x, z, 0, 0.95, age, {
            stride: 1.18,
            seed: i,
            size: 0.94 + 0.1 * noise(i * 7.7),
            dye: tint(i, 0.36),
            shape: ({ legs }) => {
              legs.nod = 0.12 + 0.3 * noise(i * 9.1);
              legs.lean = 0.05 + 0.06 * noise(i * 2.9);
              legs.look = 0.5 * (noise(i * 4.3) - 0.5);
            },
          });
        }
        for (const [i, z] of [36, 22, 6].entries())
          go(ppsh, i % 2 ? 2.4 : -4.4, z, 0, 0.95, age, {
            stride: 1.25,
            gun: "ppsh",
            seed: i * 5,
          });
        tanks.put({ x: -11.5, z: 27, yaw: 0.62, turret: 0.5 });
        const seats: [number, number, number, number][] = [
          [-0.75, 1.62, 1.78, 0.1],
          [0.35, 1.62, 1.86, -0.25],
          [-1.1, 1.62, -1.6, -1.5],
        ];
        for (const [i, [lx, ly, lz, turn]] of seats.entries()) {
          const cos = Math.cos(0.62);
          const sin = Math.sin(0.62);
          const pose = seated(t, i * 3);
          pose.legs.look = 0.4 * Math.sin(t * 0.4 + i * 2);
          resting.put(
            (-11.5 + cos * lx + sin * lz) * M,
            (ly - 0.51) * M,
            (27 - sin * lx + cos * lz) * M,
            0.62 + turn,
            pose,
            1
          );
        }
        for (let i = 0; i < 7; i++) {
          const pose = rest(t, i);
          (i % 2 ? women : women2).put(
            (8.2 + 0.9 * noise(i * 3) + i * 0.7) * M,
            0,
            (33 - i * 2.1) * M,
            -1.2 - 0.5 * noise(i * 7),
            pose,
            0.95,
            tint(i, 0.4)
          );
        }
      }

      if (is(SOUP)) {
        const pot = 0.86;
        stove.put(kx, 0, kz, 0, 0, 0, pot);
        const lady: V3 = [1.2, 0, 1.16];
        const girl: V3 = [1.02, 0, 1.66];
        const ladyYaw = -PI / 2 - 0.12;
        const girlYaw = -PI / 2 - 0.3;
        const ahead = (who: V3, facing: number, d: number, y: number): V3 => [
          who[0] + Math.sin(facing) * d,
          y,
          who[2] + Math.cos(facing) * d,
        ];
        const bowlA = ahead(lady, ladyYaw, 0.43, 1.03);
        const bowlB = ahead(girl, girlYaw, 0.32, 0.79);
        const blend = (u: V3, v: V3, k: number): V3 => [
          u[0] + (v[0] - u[0]) * k,
          u[1] + (v[1] - u[1]) * k,
          u[2] + (v[2] - u[2]) * k,
        ];
        const chefAt: V3 = [-0.46, 0, 1.02];
        const face = PI / 2 + 0.24;
        let grip: V3 = [-0.02, 1.56, 0.8];
        let cup: V3 = [0.12, 1.34, 0.22];
        let tilt = 0;
        let dip = 0;
        let serve = 0;
        for (const [start, target] of [
          [55.5, bowlA],
          [58.15, bowlB],
        ] as const) {
          const u = t - start;
          const down = ramp(0, 0.42, u) * (1 - ramp(0.62, 1.0, u));
          const over = ramp(0.92, 1.5, u) * (1 - ramp(2.1, 2.6, u));
          grip = blend(grip, [0.0, 1.42, 0.72], down);
          cup = blend(cup, [0.1, 1.08, 0.18], down);
          const above: V3 = [target[0] - 0.02, target[1] + 0.13, target[2]];
          grip = blend(
            grip,
            [above[0] - 0.52, above[1] + 0.3, above[2] - 0.12],
            over
          );
          cup = blend(cup, above, over);
          tilt += 0.75 * ramp(1.52, 1.74, u) * (1 - ramp(1.95, 2.2, u));
          dip += down;
          serve += over;
        }
        const chef = rest(t, 2);
        chef.legs.lean = 0.1 + 0.07 * dip + 0.09 * serve;
        chef.legs.look = 0.25 * (1 - serve) - 0.15 * serve;
        chef.legs.nod = 0.2 + 0.08 * serve;
        const [gx, gy, gz] = [
          grip[0] - chefAt[0],
          grip[1],
          grip[2] - chefAt[2],
        ];
        chef.right = [
          Math.cos(face) * gx - Math.sin(face) * gz,
          gy,
          Math.sin(face) * gx + Math.cos(face) * gz,
        ];
        chef.left = [0.2, 1.04, 0.26];
        cook.put(kx + chefAt[0] * M, 0, kz + chefAt[2] * M, face, chef, 1);
        const reach: V3 = [
          cup[0] - grip[0],
          cup[1] - grip[1],
          cup[2] - grip[2],
        ];
        spoon.put(
          kx + grip[0] * M,
          grip[1] * M,
          kz + grip[2] * M,
          Math.atan2(reach[0], reach[2]),
          Math.atan2(reach[1], Math.hypot(reach[0], reach[2])),
          1.1 * tilt
        );
        const mother = rest(t, 7);
        mother.right = [-0.07, 1.08, 0.37];
        mother.left = [0.09, 1.08, 0.37];
        mother.legs.nod = 0.2;
        mother.legs.look = 0.5 * ramp(57.7, 58.4, t);
        women.put(
          kx + lady[0] * M,
          0,
          kz + lady[2] * M,
          ladyYaw,
          mother,
          0.97,
          [1.05, 0.98, 0.95]
        );
        const kid = rest(t, 9);
        kid.right = [-0.07, 1.1, 0.39];
        kid.left = [0.09, 1.1, 0.39];
        kid.legs.nod = -0.2 + 0.36 * ramp(60, 60.5, t);
        child.put(kx + girl[0] * M, 0, kz + girl[2] * M, girlYaw, kid, 0.7);
        bowls.put(kx + bowlA[0] * M, bowlA[1] * M, kz + bowlA[2] * M, 0);
        bowls.put(kx + bowlB[0] * M, bowlB[1] * M, kz + bowlB[2] * M, 0);
        for (let i = 0; i < 9; i++) {
          const x = 1.95 + 0.34 * i + 0.1 * Math.sin(i * 1.7);
          const z = 0.62 - 0.82 * i;
          const pose = rest(t, i * 2.3);
          pose.legs.look = 0.5 * (noise(i * 3) - 0.5);
          pose.legs.nod = 0.1 * noise(i);
          const qx = kx + x * M;
          const qz = kz + z * M;
          const facing = -0.42 + 0.3 * (noise(i * 5) - 0.5);
          if (i === 1 || i === 6) oldFree.put(qx, 0, qz, facing, pose, 0.98);
          else
            (i % 2 ? women : women2).put(
              qx,
              0,
              qz,
              facing,
              pose,
              0.95 + 0.06 * noise(i),
              tint(i, 0.4)
            );
          if (i % 2 === 0) {
            const side = pose.right;
            pails.put(
              qx +
                (Math.cos(facing) * side[0] + Math.sin(facing) * side[2]) * M,
              (side[1] - 0.42) * M,
              qz +
                (-Math.sin(facing) * side[0] + Math.cos(facing) * side[2]) * M,
              facing
            );
          }
        }
        resting.put(kx - 1.75 * M, 0, kz - 0.35 * M, 1.2, rest(t, 3), 1);
        lamps[2]!.set(
          kx,
          0.0005,
          kz + 0.0007,
          0.00000022 * (0.85 + 0.15 * Math.sin(t * 11))
        );
      }

      if (is(WRITING)) {
        const u = Math.max(0, Math.min(1, (t - WRITING - 0.25) / 3.35));
        const [px, py, lift] = penAt(u);
        wall.uniforms.uInk.value = u;
        const slant: V3 = [0.34, -0.36, 0.87];
        const off = 0.003 + 0.02 * lift;
        const along = (d: number): V3 => [
          px + slant[0] * d,
          py + slant[1] * d,
          off + slant[2] * d,
        ];
        const bodyX = px * 0.72 - 0.26;
        const bodyZ = 0.47;
        const pose = rest(t, 2);
        pose.legs.look = -0.12;
        pose.legs.nod = 0.1;
        pose.legs.lean = 0.02;
        pose.legs.sway = 0;
        pose.legs.twist = 0;
        const grip = along(0.062);
        pose.right = [
          -(grip[0] - bodyX),
          grip[1] - 0.03,
          bodyZ - grip[2] - 0.03,
        ];
        pose.left = [0.2, 0.96, 0.12];
        resting.put(bodyX * M, 0, bodyZ * M, PI, pose, 1);
        const mid = along(0.035);
        coal.put(
          mid[0] * M,
          mid[1] * M,
          mid[2] * M,
          Math.atan2(slant[0], slant[2]),
          -0.368
        );
      }

      if (is(TODAY)) {
        for (let i = 0; i < 48; i++) {
          const kind = i % 3;
          const crew = guests[kind]!;
          const dye: V3 = [
            0.6 + 0.8 * noise(i * 3.1),
            0.6 + 0.8 * noise(i * 5.3),
            0.6 + 0.8 * noise(i * 7.9),
          ];
          const size = i % 9 === 4 ? 0.66 : 0.93 + 0.12 * noise(i * 4.3);
          if (i % 4 === 0) {
            const x = -44 + 88 * noise(i * 6.1);
            const z = 34 + 70 * noise(i * 2.7);
            crew.put(
              x * M,
              0,
              z * M,
              PI * 2 * noise(i * 8.3),
              rest(t, i),
              size,
              dye
            );
            continue;
          }
          const lane = i % 3 ? (i % 2 ? -30 : 30) : null;
          if (lane === null)
            go(
              crew,
              -70 + 140 * noise(i * 6.1),
              31 + 10 * noise(i * 2.7),
              i % 2 ? PI / 2 : -PI / 2,
              1.25,
              age,
              { stride: 1.4, size, dye, seed: i }
            );
          else
            go(
              crew,
              lane + 5 * (noise(i * 2.1) - 0.5),
              44 + 76 * noise(i * 6.1),
              i % 5 < 3 ? PI : 0,
              1.2,
              age,
              { stride: 1.4, size, dye, seed: i }
            );
        }
        for (let i = 0; i < 7; i++)
          guests[i % 3]!.put(
            (-9 + i * 3) * M,
            stairs(20 - (i % 3) * 3) * M,
            (20 - (i % 3) * 3) * M,
            i % 2 ? 0.3 : PI,
            rest(t, i),
            1
          );
        for (const x of [-60.5, 60.5]) masts.put(x * M, 40 * M, -5.5 * M, 0);
        for (let i = 0; i < 30; i++) {
          const s = i % 2 ? 1 : -1;
          const kind = noise(i * 4.9) > 0.8 ? 1 : 0;
          trees[kind]!.put(
            s * (0.09 + 0.02 * noise(i * 3.1)),
            0,
            0.125 - Math.floor(i / 2) * 0.0125,
            i * 2.1,
            0,
            0,
            (kind ? 16 : 12.5 + 4 * noise(i * 7)) * M
          );
        }
        for (let i = 0; i < 16; i++)
          trees[2]!.put(
            (i % 2 ? 1 : -1) * (74 + 9 * noise(i * 3.7)) * M,
            0,
            (24 - i * 6.5) * M,
            i,
            0,
            0,
            (2.6 + noise(i * 5)) * M
          );
        for (let i = 0; i < 64; i++) {
          const behind = i < 40;
          const x = behind
            ? -330 + i * 17
            : (i % 2 ? -1 : 1) * (130 + 40 * noise(i * 3.3));
          const z = behind ? -150 - 40 * noise(i * 5.1) : 150 - (i - 40) * 12;
          thicket[i % 3 ? 0 : 1]!.put(
            x * M,
            0,
            z * M,
            i * 1.7,
            0,
            0,
            (17 + 7 * noise(i * 7.7)) * M
          );
        }
      }

      for (const item of herds) item.end();
      frameShot(stage.camera, shot, t, shake);
      if (is(CELLAR)) earth.mesh.visible = stage.camera.position.y < 0;
      fx.update(t);
    };
  },
};

export default scene;
