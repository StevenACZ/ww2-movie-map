import {
  Color,
  DoubleSide,
  Mesh,
  MeshLambertMaterial,
  PointLight,
  Vector3,
} from "three";
import type { Mood } from "./env";
import { lit } from "./env";
import { churn, Land, lay, MINES } from "./flanders";
import { Fx } from "./fx";
import { blades, leafy } from "./grove";
import { prop } from "./gadget";
import { person } from "./crew";
import { Crowd } from "./crowd";
import { Herd } from "./landing";
import { Company, type Kit } from "./men";
import { type Blast, erupt, glare, Heave } from "./mines";
import { Mirror, MIRROR_GLSL } from "./mirror";
import { type CineDef, fixed } from "./scene";
import {
  frameShot,
  noise,
  ramp,
  type Key,
  type Shot,
  shotIndex,
  track,
} from "./shots";
import type { CineStage } from "./stage";
import { Stars } from "./storm";
import * as S from "./sappers";
import * as T from "./trench";

const ROOM = 6.5;
const WAIT = 12;
const FIRE = 19;
const MINE = 21.5;
const HIGH = 29;
const GUNS = 34.5;
const RISE = 37.5;
const DAWN = 42;
const CRATER = 48.5;
const TODAY = 54.5;

const MAIN = 24.4;
const FLARE = 15.2;

const M = 0.001;
const AHEAD = [0.978, -0.2074] as const;
const POST = [-0.36, 0.076] as const;
const TURN = -1.3618;
const FACE = 1.7797;
const SILL = lay(POST[0], POST[1]);

function spot(s: number, n: number): [number, number] {
  return [
    POST[0] + (s * 0.2074 + n * AHEAD[0]) * M,
    POST[1] + (s * 0.978 + n * AHEAD[1]) * M,
  ];
}
function key(t: number, s: number, n: number, y: number): Key {
  const [x, z] = spot(s, n);
  return [t, x, SILL + y * M, z];
}
const OPEN = spot(0, 70);
const OPEN_Y = lay(OPEN[0], OPEN[1]);
function low(t: number, s: number, n: number, y: number): Key {
  const [x, z] = spot(s, n + 70);
  return [t, x, OPEN_Y + y * M, z];
}
const SLOPE = [0.75, -0.16] as const;
const SLOPE_Y = lay(SLOPE[0], SLOPE[1]);
const GUNLINE = [-2.6, -0.4] as const;
const GUN_Y = lay(GUNLINE[0], GUNLINE[1]);

const shots: Shot[] = [
  {
    at: 0,
    eye: [
      [0, 0.0001, 0.00098, -0.0012],
      [6.5, 0.00005, 0.00094, -0.00092],
    ],
    look: [[0, 0, 0.0007, 0.002]],
    orbit: {
      yaw: 0.14,
      pitch: [0, 0.2],
      zoom: [0.6, 1],
      pan: 0.1,
    },
    fov: [[0, 52]],
    near: 0.0001,
    far: 40,
  },
  {
    at: ROOM,
    eye: [
      [6.5, 0.0001, 0.00138, 0.0002],
      [8.2, 0.0001, 0.00142, 0.0014],
      [12, 0.0001, 0.00142, 0.0029],
    ],
    look: [
      [6.5, 0, 0.0009, -0.003],
      [12, 0, 0.0011, -0.001],
    ],
    orbit: {
      yaw: 0.12,
      pitch: [0, 0.25],
      zoom: [0.6, 1],
      pan: 0.1,
    },
    fov: [[0, 54]],
    near: 0.0001,
    far: 40,
  },
  {
    at: WAIT,
    eye: [key(12, 4.5, -5.2, 2.5), key(19, 2.2, -3.4, 1.9)],
    look: [key(12, -3, 22, -0.4), key(19, -2, 26, 1.4)],
    orbit: {
      at: new Vector3(spot(1, 7)[0], SILL + 0.0004, spot(1, 7)[1]),
    },
    fov: [[0, 46]],
    near: 0.0004,
    follow: [key(12, 0, 22, 0.6), key(19, -1, 26, 2.4)],
    tall: 0.82,
  },
  {
    at: FIRE,
    eye: [
      [19, 0.00105, 0.00138, -0.00185],
      [21.5, 0.00075, 0.00118, -0.00155],
    ],
    look: [
      [19, -0.00026, 0.001, 0.0004],
      [21.5, -0.0002, 0.0009, 0.0003],
    ],
    orbit: {
      yaw: [-0.3, 0.7],
      pitch: [-0.05, 0.33],
      zoom: [0.5, 1.05],
      pan: 0.2,
    },
    fov: [[0, 45]],
    near: 0.0001,
    far: 40,
  },
  {
    at: MINE,
    eye: [key(21.5, 2.4, -4.6, 1.75), key(29, 1.6, -5.4, 1.95)],
    look: [key(21.5, 0, 368, 34), key(24.4, 0, 368, 40), key(29, 0, 368, 74)],
    fov: [
      [21.5, 40],
      [29, 47],
    ],
    near: 0.0006,
    tall: 0.86,
  },
  {
    at: HIGH,
    eye: [
      [29, -0.8, 0.19, 0.75],
      [34.5, -0.72, 0.25, 0.6],
    ],
    look: [
      [29, 1.3, 0.04, -0.61],
      [34.5, 0.95, 0.04, -1.26],
    ],
    fov: [
      [29, 34],
      [34.5, 32],
    ],
    near: 0.01,
    follow: [
      [29, 0.26, 0.03, 0.19],
      [30, 0.093, 0.03, -0.098],
      [32.5, 0.1, 0.03, -0.19],
      [34.5, 0.05, 0.03, -0.32],
    ],
    tall: 0.68,
  },
  {
    at: GUNS,
    eye: [
      [34.5, -2.6045, GUN_Y + 0.0019, -0.3937],
      [37.5, -2.6037, GUN_Y + 0.0017, -0.3942],
    ],
    look: [[34.5, -2.5972, GUN_Y + 0.0013, -0.4085]],
    fov: [[0, 46]],
    near: 0.0004,
    follow: [[34.5, -2.599, GUN_Y + 0.0015, -0.4045]],
    tall: 0.86,
  },
  {
    at: RISE,
    eye: [low(37.5, 0.6, -1.5, 0.75), low(42, 0.4, 0.5, 1.35)],
    look: [low(37.5, 0, 60, 13), low(42, 0, 60, 14)],
    orbit: {
      at: new Vector3(spot(0, 78)[0], OPEN_Y + 0.0009, spot(0, 78)[1]),
    },
    fov: [
      [37.5, 48],
      [42, 44],
    ],
    near: 0.0002,
    tall: 0.78,
  },
  {
    at: DAWN,
    eye: [
      [42, 0.7452, SLOPE_Y + 0.0017, -0.1535],
      [48.5, 0.7508, SLOPE_Y + 0.0022, -0.1512],
    ],
    look: [
      [42, 0.7545, SLOPE_Y + 0.0013, -0.1622],
      [48.5, 0.768, SLOPE_Y + 0.0016, -0.1662],
    ],
    fov: [[0, 46]],
    near: 0.0004,
    follow: [
      [42, 0.7532, SLOPE_Y + 0.0021, -0.1615],
      [48.5, 0.7628, SLOPE_Y + 0.0026, -0.1622],
    ],
    tall: 0.92,
  },
  {
    at: CRATER,
    eye: [
      [48.5, -0.0472, -0.0016, 0.0196],
      [50.3, -0.0482, -0.0004, 0.0205],
      [54.5, -0.068, 0.024, 0.044],
    ],
    look: [
      [48.5, 0.004, -0.0062, -0.004],
      [54.5, 0, -0.012, 0],
    ],
    fov: [
      [48.5, 50],
      [54.5, 46],
    ],
    near: 0.0006,
    follow: [
      [48.5, -0.008, -0.0036, 0.0142],
      [50.5, -0.006, -0.0052, 0.011],
      [54.5, 0, -0.01, 0],
    ],
    tall: 0.84,
  },
  {
    at: TODAY,
    eye: [
      [54.5, -0.052, 0.0022, 0.022],
      [68, -0.044, 0.0029, 0.026],
    ],
    look: [
      [54.5, 0.02, 0.0024, -0.008],
      [68, 0.02, 0.0026, -0.006],
    ],
    orbit: {
      at: new Vector3(-0.0381, 0.0014, 0.017),
    },
    fov: [
      [54.5, 44],
      [68, 40],
    ],
    near: 0.0004,
    follow: [
      [54.5, -0.028, 0.003, 0.0085],
      [60, -0.027, 0.0031, 0.0122],
      [68, -0.0255, 0.0032, 0.0092],
    ],
    tall: 0.72,
  },
];

const EYE = shots[8]!.eye;

const INSIDE: Mood = {
  azimuth: 192,
  elevation: 45,
  sun: 0,
  sunPower: 0,
  zenith: 0x07080a,
  horizon: 0x0a0a0a,
  ground: 0x070604,
  haze: 0,
  hazeHeight: 0.4,
};
const NIGHT: Mood = {
  azimuth: 192,
  elevation: 15,
  sun: 0xa9bfe6,
  sunPower: 0.85,
  zenith: 0x0b1424,
  horizon: 0x25334a,
  ground: 0x0c0d10,
  haze: 0.05,
  hazeHeight: 0.3,
};
const ALOFT: Mood = { ...NIGHT, sunPower: 0.95, haze: 0.035 };
const FIRST: Mood = {
  azimuth: 52,
  elevation: 6,
  sun: 0xffc48a,
  sunPower: 3.4,
  zenith: 0x3d5a8c,
  horizon: 0xc9a68c,
  ground: 0x4a3c2e,
  haze: 0.14,
  hazeHeight: 0.12,
};
const EARLY: Mood = {
  azimuth: 70,
  elevation: 16,
  sun: 0xffdcb0,
  sunPower: 3.3,
  zenith: 0x3c659e,
  horizon: 0xbfb8ac,
  ground: 0x54452f,
  haze: 0.07,
  hazeHeight: 0.2,
};
const NOW: Mood = {
  azimuth: 232,
  elevation: 31,
  sun: 0xffe6c4,
  sunPower: 3.3,
  zenith: 0x3566a4,
  horizon: 0xb9c7cf,
  ground: 0x46502e,
  haze: 0.05,
  hazeHeight: 0.4,
};

const mine = (
  i: number,
  at: number,
  rich: number,
  from: number,
  to: number,
  size = 1
): Blast => {
  const { x, z } = MINES[i]!;
  return {
    x,
    y: lay(x, z),
    z,
    at,
    rich,
    size,
    fire: from === HIGH ? 2.4 : 1,
    window: [from, to],
  };
};
const BLASTS: Blast[] = [
  mine(5, 22.3, 0.5, MINE, HIGH),
  mine(1, 23.1, 0.5, MINE, HIGH),
  mine(0, MAIN, 1.5, MINE, HIGH, 1.15),
  mine(4, 29.02, 0.55, HIGH, GUNS, 1),
  mine(3, 29.2, 0.45, HIGH, GUNS, 1),
  mine(0, 29.55, 1, HIGH, GUNS, 1.2),
  mine(5, 29.9, 0.6, HIGH, GUNS, 1.05),
  mine(1, 30.35, 0.7, HIGH, GUNS, 1.15),
  mine(2, 30.8, 0.5, HIGH, GUNS, 1.15),
  mine(6, 31.3, 0.4, HIGH, GUNS, 1.15),
  mine(7, 31.5, 0.4, HIGH, GUNS, 1.15),
  mine(8, 32.0, 0.36, HIGH, GUNS, 1.2),
  mine(9, 32.15, 0.2, HIGH, GUNS, 1.2),
  mine(10, 32.3, 0.2, HIGH, GUNS, 1.2),
  mine(11, 32.7, 0.36, HIGH, GUNS, 1.35),
  mine(13, 33.1, 0.4, HIGH, GUNS, 1.5),
  mine(12, 33.3, 0.3, HIGH, GUNS, 1.4),
  mine(0, 33.2, 1.3, RISE, DAWN, 1.15),
];

const WWI: Kit = {
  cloth: 0x625839,
  coat: 0x625839,
  web: 0x7d7049,
  helmet: 0x4c4a35,
  skin: 0xa07a60,
  boot: 0x1d1a17,
  wood: 0x4a3221,
  steel: 0x2a2b2c,
  hair: 0x2c2118,
};

const recoil = (age: number) =>
  age < 0 ? 0 : ramp(0, 0.05, age) * (1 - ramp(0.12, 0.75, age));
const SHOTS_GUN = Array.from({ length: 6 }, (_, i) => [
  34.75 + i * 0.27,
  36.55 + i * 0.2,
]);
const GUN_VOICES = [
  ["gun", "gun-b"],
  ["gun-b", "gun-c"],
  ["gun-c", "gun"],
  ["gun", "gun-b"],
  ["gun-b", "gun-e"],
  ["gun-d", "gun"],
] as const;
const flareAt = (t: number, out: Vector3) => {
  const up = ramp(FLARE - 1.5, FLARE, t);
  const [x, z] = spot(-60 + 34 * ramp(FLARE - 1.5, FIRE + 1, t), 190);
  return out.set(
    x,
    SILL + (6 + 88 * up - 34 * ramp(FLARE, FIRE + 1, t)) * M,
    z
  );
};
const flareGlow = (t: number) =>
  ramp(FLARE - 0.1, FLARE + 0.25, t) *
  (1 - ramp(18, 19, t)) *
  (0.94 + 0.06 * Math.sin(t * 37) * Math.sin(t * 13));

const scene: CineDef = {
  heavy: MAIN,
  shots,
  labels: [
    {
      text: { en: "Hill 60, 7 km away", es: "Colina 60, a 7 km" },
      from: 32.4,
      to: 34.3,
      at: fixed(MINES[13]!.x, 0.16, MINES[13]!.z),
    },
  ],
  cues: [
    { at: 0, kind: "dig", level: 0.95 },
    {
      at: 0,
      kind: "wind",
      length: 12,
      level: 0.2,
      distance: 2.4,
      offset: 4,
      fade: [0.3, 0.2],
    },
    {
      at: ROOM,
      kind: "sacks",
      length: WAIT - ROOM + 0.25,
      level: 0.9,
      fade: [0, 0.3],
    },
    { at: WAIT - 0.1, kind: "nightbird", level: 0.34, distance: 0.6 },
    {
      at: WAIT - 0.1,
      kind: "wind",
      length: 7.3,
      level: 0.34,
      offset: 3,
      fade: [0.5, 0.2],
    },
    {
      at: FLARE - 0.95,
      kind: "gust",
      length: 0.9,
      level: 0.1,
      distance: 0.5,
      fade: [0, 0.5],
    },
    {
      at: FLARE - 0.95,
      kind: "far",
      length: 1.6,
      level: 0.16,
      distance: 0.7,
      fade: [0, 0.8],
    },
    {
      at: FLARE + 0.55,
      kind: "far",
      length: 2,
      level: 0.3,
      distance: 0.5,
      rate: 1.25,
      fade: [0, 1.2],
    },
    { at: FIRE, kind: "signal", level: 1 },
    {
      at: MINE - 0.05,
      kind: "wind",
      length: 3.9,
      level: 0.3,
      offset: 6,
      fade: [0.3, 0.5],
    },
    {
      at: MAIN + 0.15,
      kind: "rumble",
      length: 1.4,
      level: 0.2,
      fade: [0, 0.4],
    },
    {
      at: MAIN + 0.2,
      kind: "clods",
      length: 0.85,
      level: 0.13,
      distance: 0.6,
      fade: [0, 0.3],
    },
    {
      at: MAIN + 0.25,
      kind: "far",
      length: 0.9,
      level: 0.3,
      distance: 0.45,
      fade: [0, 0.7],
    },
    {
      at: MAIN + 0.8,
      kind: "far",
      length: 0.7,
      level: 0.3,
      distance: 0.4,
      rate: 0.9,
      fade: [0, 0.45],
    },
    { at: MAIN + 1.07, kind: "mine", length: 6, level: 1, fade: [0, 1.8] },
    { at: MAIN + 1.07, kind: "blast", length: 3, level: 0.75, fade: [0, 1.6] },
    {
      at: MAIN + 2.4,
      kind: "clods",
      length: 2.3,
      level: 0.5,
      distance: 0.3,
      fade: [0, 0.6],
    },
    {
      at: HIGH - 0.3,
      kind: "wind",
      length: 6,
      level: 0.5,
      offset: 9,
      fade: [0.8, 0.3],
    },
    {
      at: HIGH + 2.95,
      kind: "echo",
      length: 0.7,
      level: 0.2,
      distance: 0.8,
      fade: [0, 0.5],
    },
    {
      at: HIGH + 3.2,
      kind: "echo",
      length: 0.55,
      level: 0.17,
      distance: 0.6,
      rate: 1.14,
      fade: [0, 0.5],
    },
    { at: HIGH + 3.8, kind: "peal", level: 0.5, distance: 0.7 },
    {
      at: HIGH + 4.6,
      kind: "echo",
      length: 1.1,
      level: 0.22,
      distance: 0.8,
      rate: 0.82,
      fade: [0, 0.7],
    },
    ...SHOTS_GUN.flatMap((list, i) =>
      list.map((at, k) => ({
        at,
        kind: GUN_VOICES[i]![k]!,
        level: 0.7 * 10 ** ((-3 - 0.8 * i) / 20),
        distance: 0.1 + 0.13 * i,
        rate: 1 - 0.035 * ((i * 2 + k) % 3),
      }))
    ),
    { at: RISE - 0.05, kind: "clods", level: 0.5 },
    {
      at: RISE - 0.1,
      kind: "barrage",
      length: 4.8,
      level: 0.2,
      distance: 1.5,
      fade: [0, 0.8],
    },
    { at: RISE + 0.7, kind: "whistle", level: 0.9, distance: 0.15 },
    { at: RISE + 1.1, kind: "charge", length: 3.4, level: 0.9, fade: [0, 0.5] },
    {
      at: DAWN - 0.1,
      kind: "crawl",
      length: 6.7,
      level: 0.62,
      rate: 0.86,
      fade: [0, 0.9],
    },
    {
      at: DAWN,
      kind: "barrage",
      length: 7,
      level: 0.46,
      distance: 0.35,
      fade: [0, 1.2],
    },
    {
      at: CRATER - 0.3,
      kind: "wind",
      length: 6.6,
      level: 0.4,
      offset: 1,
      fade: [0.6, 1.2],
    },
    { at: CRATER + 0.9, kind: "echo", level: 0.17, distance: 1.7 },
    { at: CRATER + 2.7, kind: "echo", level: 0.13, distance: 1.9, rate: 0.85 },
    { at: CRATER + 4.1, kind: "echo", level: 0.1, distance: 2.1, rate: 0.92 },
    {
      at: TODAY - 0.8,
      kind: "pond",
      length: 13.6,
      level: 0.32,
      fade: [0.9, 4],
    },
    { at: TODAY + 0.2, kind: "grass", level: 0.5 },
  ],
  async build(stage) {
    const { env } = stage;
    const mud = churn();
    const land = new Land(stage, mud, stage.mobile ? 200 : 260);
    await stage.breathe();
    const spread = (s: number, n: number) =>
      ramp(11, 5.5, Math.abs(n + 2)) * ramp(64, 52, Math.abs(s));
    const front = land.add({
      x: POST[0],
      z: POST[1],
      shape: (x, z, h) => {
        const dx = (x - POST[0]) / M;
        const dz = (z - POST[1]) / M;
        const s = dx * 0.2074 + dz * 0.978;
        const n = dx * AHEAD[0] + dz * AHEAD[1];
        if (Math.abs(n) > 14 || Math.abs(s) > 66) return h;
        const flat = h + (SILL - h) * spread(s, n);
        return T.inTrench(s, n) ? SILL - 0.0028 : flat;
      },
    });
    await stage.breathe();
    const open = land.add({ x: OPEN[0], z: OPEN[1], first: 0.0002 });
    const high = land.add({ x: 0.3, z: -0.6, first: 0.006, reach: 24 });
    await stage.breathe();
    const farm = land.add({ x: GUNLINE[0], z: GUNLINE[1], first: 0.0004 });
    const old = (x: number) =>
      ramp(1.25, 0.75, Math.abs((x - 0.7585) / M)) * 0.0015;
    const slope = land.add({
      x: SLOPE[0],
      z: SLOPE[1],
      first: 0.0003,
      shape: (x, z, h) =>
        SLOPE_Y +
        (h - SLOPE_Y) *
          (0.16 + 0.5 * ramp(0.004, 0.013, Math.abs(z + 0.1615))) -
        old(x + 0.0012 * Math.sin(z * 90)),
    });
    await stage.breathe();
    const bowl = land.add({
      x: -0.03,
      z: 0.0125,
      first: 0.0005,
      mined: true,
    });
    const garden = land.add({
      x: 0,
      z: 0,
      calm: 1,
      shape: (x, z, h) => {
        const r = Math.hypot(x, z) + 0.0016 * Math.sin(Math.atan2(z, x) * 5);
        return r < 0.039
          ? -0.0016 * (1 - (r / 0.039) ** 2) - 0.00012
          : 0.0009 * ramp(0.039, 0.043, r) +
              (h + 0.0045) * ramp(0.044, 0.09, r);
      },
    });
    const floors = [
      null,
      null,
      front,
      null,
      front,
      high,
      farm,
      open,
      slope,
      bowl,
      garden,
    ];
    const plots = [-1, -1, 0, -1, 0, 2, 3, 1, 4, 5, 6];
    scene.floor = (x, z, t) => floors[shotIndex(shots, t)]?.(x, z) ?? 0;
    await stage.breathe();

    const tunnel = [
      prop(stage, S.gallery(), 0, 0, 0),
      prop(stage, S.clayFace(), 0, 0, 0),
      prop(stage, S.cross(), 0, 0, 0),
      prop(stage, S.bench(), 0, 0, 0),
    ];
    const cart = prop(stage, S.trolley(), 0, 0, 0);
    const clod = prop(stage, S.lump(5, 0.1), 0, 0, 0);
    const kick = S.kicker(stage);
    const bag = S.bagger(stage);
    const tram = S.trammer(stage);
    tram.mesh.rotation.y = Math.PI;
    const vault = [
      prop(stage, S.chamber(), 0, 0, 0),
      prop(stage, S.leads(), 0, 0, 0),
    ];
    const passage = prop(stage, S.chamber(false), 0, 0, 0.006);
    const tins = new Herd(stage, S.tin(), 640);
    const plug = new Herd(stage, T.sack(), 180);
    const stowers = [S.stower(stage), S.stower(stage)];
    stowers[1]!.mesh.scale.x = -M;
    const firer = S.firer(stage);
    const chief = S.officer(stage);
    chief.mesh.position.set(-0.00082, 0, 0.00092);
    chief.mesh.rotation.y = -0.45;
    const box = prop(stage, S.exploder(), 0, 0, 0);
    const wicks = [0, 1].map(() => prop(stage, S.candle(), 0, 0, 0));
    const flames = [0, 1].map(() => {
      const mesh = new Mesh(
        S.flame(),
        lit(
          stage.env,
          new MeshLambertMaterial({
            color: 0xffe9c0,
            emissive: new Color(9, 6, 3),
          })
        )
      );
      mesh.scale.setScalar(M);
      stage.scene.add(mesh);
      return mesh;
    });
    const lamps = [0, 1].map(() => new PointLight(0xffd9a8, 0, 0.007, 2));
    stage.scene.add(...lamps);
    await stage.breathe();

    const walls = prop(stage, T.trenchWalls(), POST[0], SILL, POST[1], TURN);
    const sacks = new Herd(stage, T.sack(), 1100);
    sacks.begin();
    for (const [s, y, n, yaw, size] of T.sacks())
      sacks.put(...at3(spot(s, n), SILL + y * M), TURN + yaw, 0, 0, size);
    sacks.end();
    const boards = new Herd(stage, T.duckboard(), 60);
    boards.begin();
    for (let s = -43; s < 49; s += 1.96)
      if (T.inTrench(s, 0, 0.3))
        boards.put(
          ...at3(spot(s, -0.1), SILL + T.DUCK * M),
          TURN + Math.PI / 2
        );
    boards.end();
    const wires = new Herd(stage, T.wire(2), 90);
    const stumps = [1, 2, 3].map((seed) => new Herd(stage, T.stump(seed), 40));
    await stage.breathe();
    const tank = prop(stage, T.markFour(), 0, 0, 0);
    const shoes = new Herd(stage, T.shoe(), 180);
    const others = new Herd(stage, T.markFour(), 4);
    const carriages = new Herd(stage, T.carriage(), 6);
    const barrels = new Herd(stage, T.barrel(), 6);
    const piles = new Herd(stage, T.shells(), 12);
    const mark = stage.scene.children.length;
    const army = new Company(
      stage,
      [
        { arms: "port", kit: WWI },
        { arms: "slung", kit: WWI, pack: false },
      ],
      [14, 22, 150]
    );
    const crewmen = new Company(
      stage,
      [{ arms: "free", kit: WWI, pack: false }],
      [14, 20, 20]
    );
    for (const child of stage.scene.children.slice(mark))
      ((child as Mesh).material as MeshLambertMaterial).side = DoubleSide;
    await stage.breathe();
    const pond = new Mesh(
      T.pond(41),
      new MeshLambertMaterial({ color: 0x0b1210 })
    );
    const mirror = new Mirror(stage, [pond]);
    lit(env, pond.material as MeshLambertMaterial, {
      key: "pond",
      uniforms: mirror.uniforms,
      fragmentHead: MIRROR_GLSL,
      light: `
{
  vec3 toEye = normalize(cameraPosition - vCine);
  vec4 r1 = textureLod(tNoise, vec3(vCine.xz * 55.0, uTime * 0.05), 0.0);
  vec4 r2 = textureLod(tNoise, vec3(vCine.zx * 190.0, uTime * 0.09), 0.0);
  vec2 lean = ((r1.ba - 0.5) * 0.05 + (r2.ba - 0.5) * 0.04);
  vec3 n = normalize(vec3(lean.x, 1.0, lean.y));
  vec3 bounce = reflect(-toEye, n);
  bounce.y = abs(bounce.y);
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(toEye, n), 0.0), 5.0);
  outgoingLight = mix(outgoingLight * 0.6, mirrored(cineSky(bounce), vCine, lean), clamp(fres * 1.15, 0.0, 0.9));
}`,
    });
    pond.scale.setScalar(M);
    pond.position.y = -0.00001;
    stage.scene.add(pond);
    const grove = plant(stage, garden);
    await stage.breathe();
    const guests = [0x4a6577, 0x8a7660].map(
      (shirt) =>
        new Crowd(
          stage,
          person({
            shirt,
            trousers: 0x3b3f46,
            hair: 0x4a3424,
            boots: 0x5a5248,
          }),
          2
        )
    );
    await stage.breathe();
    const heave = new Heave(stage, 0, 0, high);
    const stars = new Stars(stage);
    const fx = new Fx(stage, 4600);
    fx.wind[0] = 0.0022;
    fx.wind[1] = -0.0012;
    for (const blast of BLASTS) erupt(fx, blast);
    smoke(fx, farm, slope, open);
    await stage.breathe();

    const flare = new Vector3();
    const toward = new Vector3();
    let last = -1;
    return (t) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      const on = (...list: number[]) => list.includes(index);
      env.uTime.value = t;
      if (last !== index) {
        last = index;
        land.show(plots[index]!);
        for (const mesh of [...tunnel, cart, kick.mesh, bag.mesh, tram.mesh])
          mesh.visible = on(0);
        for (const mesh of [...vault, ...stowers.map((item) => item.mesh)])
          mesh.visible = on(1);
        vault[0]!.visible = on(1, 3);
        passage.visible = on(1, 3);
        firer.mesh.visible = chief.mesh.visible = box.visible = on(3);
        walls.visible = sacks.mesh.visible = boards.mesh.visible = on(2, 4);
        tank.visible = on(8);
        pond.visible = on(10);
        for (const mesh of grove) mesh.visible = on(10);
        stage.mood(
          [
            INSIDE,
            INSIDE,
            NIGHT,
            INSIDE,
            NIGHT,
            ALOFT,
            NIGHT,
            NIGHT,
            FIRST,
            EARLY,
            NOW,
          ][index]!,
          1
        );
        env.uCover.value = on(0, 1, 3)
          ? 0
          : on(10)
            ? 0.36
            : on(8, 9)
              ? 0.4
              : 0.3;
        env.uSlab.value.set(2.4, 3.2);
        land.uniforms.uGreen.value = on(10) ? 1 : 0;
        land.uniforms.uWet.value = on(8, 10) ? 0 : on(9) ? 0.14 : 1;
        mirror.on = on(10);
        tins.begin();
        if (on(1))
          for (const [x, y, z, yaw] of S.tins())
            tins.put(x * M, y * M, z * M, yaw);
        tins.end();
        scenery(index, wires, stumps, { front, open, slope, bowl });
        const [a, b] = on(0)
          ? [
              [-0.42, 0.98, 0.85],
              [0.42, 1.0, 4.2],
            ]
          : on(1)
            ? [
                [-1.1, 1.5, -2.4],
                [0.9, 1.35, 2.2],
              ]
            : [
                [0.75, 1.0, -0.35],
                [-0.9, 1.2, 0.9],
              ];
        [a, b].forEach((p, i) => {
          wicks[i]!.position.set(p![0]! * M, p![1]! * M, p![2]! * M);
          flames[i]!.position.copy(wicks[i]!.position);
          lamps[i]!.position.set(p![0]! * M, (p![1]! + 0.17) * M, p![2]! * M);
        });
        if (on(0)) lamps[1]!.position.set(0.0002, 0.0012, -0.0005);
      }
      const inside = on(0, 1, 3);
      for (const item of [...wicks, ...flames]) item.visible = inside;
      lamps.forEach((lamp, i) => {
        lamp.intensity = inside
          ? (0.02 + 0.0012 * Math.sin(t * 17 + i * 4) * Math.sin(t * 7.3)) *
            (index === 0 && i ? 0.35 : 1)
          : 0;
      });
      frameShot(stage.camera, shot, t, shake(t));
      const eye = stage.camera.position;
      const under = floors[index]?.(eye.x, eye.z);
      if (under !== undefined && !on(2, 4))
        eye.y = Math.max(eye.y, under + 0.0004);

      if (index === 0) {
        const p = (t % 1.5) / 1.5;
        kick.pose(ramp(0.25, 0.36, p) - ramp(0.55, 0.95, p));
        clod.visible = p > 0.36 && p < 0.8;
        clod.position.set(
          0.00008,
          (0.46 - 0.5 * 9.81 * Math.min((p - 0.36) * 1.5, 0.27) ** 2) * M,
          0.00018
        );
        bag.pose(0.5 - 0.5 * Math.cos(t * 2.1));
        const z = 0.0044 + 0.0004 * t;
        cart.position.z = z + 0.0009;
        tram.mesh.position.z = z;
        tram.pose(0.5 + 0.5 * Math.sin(t * 3.4));
      } else clod.visible = false;
      if (index === 1) seal(t - ROOM, plug, stowers);
      else {
        plug.begin();
        plug.end();
      }
      if (index === 3) {
        firer.pose(ramp(20.62, 20.8, t));
        chief.pose(ramp(20.3, 20.52, t));
      }

      let best = 0;
      env.uBurstLight.value.setRGB(0, 0, 0);
      for (const blast of BLASTS) {
        const [from, to] = blast.window!;
        if (t < from || t >= to) continue;
        const power = glare(t - blast.at) * blast.size;
        const reach =
          index === 5
            ? 1
            : 0.02 + (blast.x - eye.x) ** 2 + (blast.z - eye.z) ** 2;
        if (power / reach <= best) continue;
        best = power / reach;
        env.uBurstPos.value.set(
          blast.x,
          blast.y + 0.012 + 0.022 * ramp(0, 3, t - blast.at),
          blast.z
        );
        env.uBurstLight.value
          .setRGB(1.5, 0.62, 0.2)
          .multiplyScalar(power * [0.045, 0.32, 0, 0.32][index - 4]!);
      }
      if (index === 6)
        SHOTS_GUN.forEach((list, i) => {
          for (const at of list) {
            const k = t >= at ? Math.exp(-(t - at) * 14) : 0;
            if (k <= best) continue;
            best = k;
            env.uBurstPos.value.set(
              GUNLINE[0] + 0.0035,
              GUN_Y + 0.002,
              GUNLINE[1] - i * 0.009
            );
            env.uBurstLight.value
              .setRGB(1, 0.62, 0.28)
              .multiplyScalar(k * 0.003);
          }
        });
      const field = [0, 0, 0.03, 0.004, 0.03, 3, 0.03, 0.03, 0.03, 0.09, 0.09][
        index
      ]!;
      const [cx, cz] = on(2, 4)
        ? spot(0, 9)
        : on(7)
          ? spot(0, 80)
          : on(6)
            ? [GUNLINE[0], GUNLINE[1] - 0.015]
            : on(8)
              ? [0.758, -0.162]
              : [0, 0];
      if (field) stage.shadow(cx!, cz!, field, floors[index]?.(cx!, cz!) ?? 0);
      const burning = index === 2 ? flareGlow(t) : 0;
      if (inside) stage.sun.color.setRGB(0, 0, 0);
      else if (burning > 0.04) {
        aimSun(stage.sun, toward.copy(flareAt(t, flare)), field);
        stage.sun.color.setRGB(1, 0.94, 0.82).multiplyScalar(4.2 * burning);
      } else if (on(4, 7) && best > 0.25) {
        aimSun(stage.sun, toward.copy(env.uBurstPos.value), field);
        stage.sun.color
          .setRGB(1, 0.42, 0.13)
          .multiplyScalar(Math.min(5, best * 0.55));
      } else stage.sun.color.copy(env.uSunColor.value);

      stage.ambient.intensity = on(2, 6)
        ? 5.5
        : on(8)
          ? 2.8
          : on(9)
            ? 2.5
            : 1.5;
      heave.update(index === 4 ? t - MAIN + 0.75 : -1);
      stars.update(on(2, 4, 5, 6, 7) ? 0.9 : 0);
      machines(index, t, slope, {
        tank,
        shoes,
        others,
        carriages,
        barrels,
        piles,
      });
      army.begin([eye.x, eye.y, eye.z]);
      crewmen.begin([eye.x, eye.y, eye.z]);
      people(index, t, { front, open, farm, slope, bowl }, army, crewmen);
      army.end();
      crewmen.end();
      for (const crowd of guests) crowd.begin();
      if (index === 10) {
        const s = t - TODAY;
        const pace = 0.00075;
        const gone = pace * (s < 7 ? s : 7 + 0.5 * ramp(7, 8, s));
        const still = ramp(6.9, 7.8, s);
        guests.forEach((crowd, i) => {
          const r = 0.0418 + 0.0003 * i;
          const a = 2.8 - gone / 0.042 + 0.017 * i;
          const x = Math.cos(a) * r;
          const z = Math.sin(a) * r;
          crowd.put(x, garden(x, z), z, Math.PI - a + 1.4 * still, {
            swing: 0.34 * (1 - still),
            walked: gone + 0.0004 * i,
          });
        });
      }
      for (const crowd of guests) crowd.end();
      fx.update(t);
      stage.exposure = [2.2, 2.2, 3.1, 2.2, 2.3, 2.6, 3.1, 2.2, 1.7, 1.45, 1.3][
        index
      ]!;
      stage.saturation = inside ? 1 : on(10) ? 1.2 : 1.12;
      stage.vignette = index < 8 ? 0.38 : 0.24;
      stage.bloom = index < 8 ? 0.05 : 0.03;
      stage.flash = 0;
    };
  },
};

function plant(stage: CineStage, floor: Floor) {
  const cards = stage.mobile ? 900 : 1900;
  const kinds = [0, 1, 2].map(
    (kind) =>
      new Herd(stage, leafy(kind, cards, stage.mobile ? 0.043 : 0.031), 46, 1)
  );
  const reeds = new Herd(
    stage,
    blades(4, 34, 1.7, 0.035, 0.42, 0x3d4a1f, 0x9a9a58),
    110
  );
  const tufts = new Herd(
    stage,
    blades(9, 30, 0.26, 0.012, 0.3, 0x2f4312, 0x8ea04a),
    stage.mobile ? 260 : 620
  );
  const all = [...kinds, reeds, tufts];
  for (const herd of all) herd.begin();
  const gap = (a: number) =>
    Math.abs(Math.atan2(Math.sin(a - 2.72), Math.cos(a - 2.72)));
  for (let i = 0; i < 118; i++) {
    const a = (i / 118) * Math.PI * 2 + noise(i) * 0.07;
    const deep = noise(i * 3.1);
    const r = 0.0465 + 0.04 * deep ** 1.3;
    if (gap(a) < 0.62) continue;
    const kind = deep < 0.3 ? 2 : noise(i * 7.9) > 0.74 ? 1 : 0;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const tall = [9 + 7 * noise(i * 5.7), 15 + 6 * noise(i * 5.7), 3.6][kind]!;
    kinds[kind]!.put(
      x,
      floor(x, z) - 0.0002,
      z,
      i * 2.4,
      0,
      0,
      (tall + (kind === 2 ? 2.4 * noise(i * 2.2) : 0)) * M
    );
  }
  for (let i = 0; i < 110; i++) {
    const a = noise(i * 1.7) * Math.PI * 2;
    if (gap(a) < 0.5 || Math.sin(a * 5 + 1) < -0.2) continue;
    const r = 0.0388 + 0.0012 * noise(i * 4.4) + 0.0016 * Math.sin(a * 5) * -1;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    reeds.put(x, Math.max(floor(x, z), -0.0003), z, i, 0, 0, 0.8 + noise(i));
  }
  for (let i = 0; i < 620; i++) {
    const x = -0.049 + 0.013 * (noise(i * 1.3) - 0.25);
    const z = 0.0225 + 0.016 * (noise(i * 2.9) - 0.55);
    if (Math.hypot(x, z) < 0.0425) continue;
    tufts.put(x, floor(x, z) - 0.00002, z, i, 0, 0, 0.55 + 0.8 * noise(i * 8));
  }
  for (const herd of all) herd.end();
  reeds.mesh.castShadow = tufts.mesh.castShadow = false;
  return all.map((herd) => herd.mesh);
}

const at3 = ([x, z]: [number, number], y: number): [number, number, number] => [
  x,
  y,
  z,
];

function aimSun(
  sun: { position: Vector3; target: { position: Vector3 } },
  from: Vector3,
  reach: number
) {
  from.sub(sun.target.position).normalize();
  from.y = Math.max(from.y, 0.06);
  sun.position
    .copy(from)
    .multiplyScalar(reach * 3)
    .add(sun.target.position);
}

function shake(t: number) {
  let k = 0;
  if (t >= MINE && t < HIGH)
    for (const [at, size] of [
      [24.7, 0.002],
      [25.3, 0.002],
      [25.55, 0.011],
    ] as const)
      if (t > at) k += size * Math.exp((at - t) * 1.6);
  if (t >= GUNS && t < RISE)
    for (const list of SHOTS_GUN)
      for (const at of list) if (t > at) k += 0.004 * Math.exp((at - t) * 9);
  return k;
}

function seal(s: number, plug: Herd, men: ReturnType<typeof S.stower>[]) {
  plug.begin();
  for (let row = 0; row < 12; row++)
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.53 + (row % 2) * 0.24;
      if (Math.abs(x) < 0.62 && row > 4) continue;
      plug.put(
        x * M,
        (0.09 + row * 0.172) * M,
        (0.12 + 0.05 * noise(row * 9 + i)) * M,
        Math.PI / 2 + (noise(i + row * 3) - 0.5) * 0.15
      );
    }
  men.forEach((man, who) => {
    const beat = (s - 0.5 - who * 0.62) / 1.24;
    const k = Math.floor(beat);
    const u = beat - k;
    man.mesh.position.z = 0.0001;
    man.pose(beat < 0 ? 0 : ramp(0.05, 0.42, u) - ramp(0.6, 0.95, u));
    for (let j = 0; j <= Math.min(k, 5); j++) {
      const carry = j === k ? ramp(0.05, 0.42, u) : 1;
      const side = who ? 1 : -1;
      const y = 0.95 + j * 0.172;
      plug.put(
        side * (0.3 + (1 - carry) * 0.05) * M,
        (y - (1 - carry) * 0.3) * M,
        (0.14 + (1 - carry) * 0.55) * M,
        Math.PI / 2 + side * 0.06
      );
    }
  });
  plug.end();
}

type Floor = (x: number, z: number) => number;

function scenery(
  index: number,
  wires: Herd,
  stumps: Herd[],
  f: Record<"front" | "open" | "slope" | "bowl", Floor>
) {
  wires.begin();
  for (const herd of stumps) herd.begin();
  const plot =
    index === 2 || index === 4
      ? f.front
      : index === 7
        ? f.open
        : index === 8
          ? f.slope
          : index === 9
            ? f.bowl
            : null;
  if (plot) {
    const [ox, oz] =
      index === 8
        ? SLOPE
        : index === 9
          ? ([0, 0] as const)
          : spot(0, index === 7 ? 70 : 0);
    if (index < 9)
      for (let i = 0; i < 60; i++) {
        const s = (i % 30) * 4.6 - 66 + noise(i) * 2;
        const n =
          (index === 8 ? -26 : 26) + (i > 29 ? 7 : 0) + noise(i * 3) * 3;
        if (index !== 8 && Math.abs(s) < 4) continue;
        const x = ox + (s * 0.2074 + n * AHEAD[0]) * M;
        const z = oz + (s * 0.978 + n * AHEAD[1]) * M;
        wires.put(
          x,
          plot(x, z) - 0.0001,
          z,
          TURN + Math.PI / 2 + (noise(i * 7) - 0.5) * 0.3
        );
      }
    for (let i = 0; i < 90; i++) {
      const a = noise(i * 2.3) * Math.PI * 2;
      const r = 0.045 + 0.4 * noise(i * 4.1);
      const x = ox + Math.cos(a) * r;
      const z = oz + Math.sin(a) * r;
      if (index === 9 && r < 0.09) continue;
      stumps[i % 3]!.put(
        x,
        plot(x, z) - 0.0003,
        z,
        i,
        0,
        (noise(i * 9) - 0.5) * 0.3
      );
    }
  }
  wires.end();
  for (const herd of stumps) herd.end();
}

interface Machines {
  tank: Mesh;
  shoes: Herd;
  others: Herd;
  carriages: Herd;
  barrels: Herd;
  piles: Herd;
}

function machines(index: number, t: number, slope: Floor, m: Machines) {
  for (const herd of [m.shoes, m.others, m.carriages, m.barrels, m.piles])
    herd.begin();
  if (index === 8) {
    const yaw = 1.62;
    const drive = (x: number, z: number) => {
      const heights = [-3.2, -1.6, 0, 1.6, 3.2].map((d) =>
        slope(x + d * M * Math.sin(yaw), z + d * M * Math.cos(yaw))
      );
      return {
        y: heights.reduce((a, b) => a + b) / 5,
        pitch: Math.atan(
          (2 * (heights[4]! - heights[0]!) + heights[3]! - heights[1]!) /
            (16 * M)
        ),
      };
    };
    const run = 1.55 * (t - DAWN);
    const x = 0.7525 + run * M;
    const z = -0.1615;
    const { y, pitch } = drive(x, z);
    m.tank.position.set(x, y, z);
    m.tank.rotation.set(-pitch, yaw, 0, "YXZ");
    m.tank.updateMatrixWorld();
    const p = new Vector3();
    for (const [sx, sy, sz, lean] of T.shoes(run)) {
      p.set(sx, sy, sz).applyMatrix4(m.tank.matrixWorld);
      m.shoes.put(p.x, p.y, p.z, yaw, pitch - lean);
    }
    for (const [dx, dz] of [
      [0.03, -0.045],
      [-0.02, -0.1],
      [0.07, 0.075],
    ] as const) {
      const ox = x + dx;
      const oz = z + dz;
      const way = drive(ox, oz);
      m.others.put(ox, way.y, oz, yaw, way.pitch);
    }
  }
  if (index === 6)
    SHOTS_GUN.forEach((list, i) => {
      const z = GUNLINE[1] - i * 0.009;
      const y = lay(GUNLINE[0], z);
      const back = Math.max(...list.map((at) => recoil(t - at)));
      m.carriages.put(GUNLINE[0] - 0.00012 * back, y, z, Math.PI / 2);
      m.barrels.put(
        GUNLINE[0] - (0.0001 + 0.0011 * back),
        y + 0.00098,
        z,
        Math.PI / 2,
        0.26
      );
      m.piles.put(GUNLINE[0] - 0.0012, y, z - 0.0017, Math.PI / 2);
      m.piles.put(GUNLINE[0] - 0.0021, y, z - 0.0019, Math.PI / 2 + 0.1);
    });
  for (const herd of [m.shoes, m.others, m.carriages, m.barrels, m.piles])
    herd.end();
}

function prone(floor: Floor, x: number, z: number) {
  const at = (far: number) =>
    floor(x + AHEAD[0] * far * M, z + AHEAD[1] * far * M);
  const feet = at(0);
  const head = at(1.7);
  return {
    tilt: Math.max(-0.3, Math.min(0.42, Math.atan2(head - feet, 1.7 * M))),
    lift:
      Math.max(0, at(0.85) - (feet + head) / 2) -
      0.6 * M * Math.max(0, Math.min(0.35, (feet - head) / (1.7 * M))),
  };
}

function flattest(floor: Floor, s: number, n: number) {
  let best = n;
  let least = 9;
  for (const step of [0, 0.7, -0.7, 1.4, -1.4, 2.1, 2.8, 3.5]) {
    const [x, z] = spot(s, n + step);
    const { tilt, lift } = prone(floor, x, z);
    const cost = Math.abs(tilt) + lift * 900 + Math.abs(step) * 0.02;
    if (cost < least) {
      least = cost;
      best = n + step;
    }
  }
  return best;
}

function people(
  index: number,
  t: number,
  f: Record<"front" | "open" | "farm" | "slope" | "bowl", Floor>,
  army: Company,
  crew: Company
) {
  if (index === 2 || index === 4) {
    const now = Math.min(t, FIRE);
    for (let i = 0; i < 30; i++) {
      const bay = i % 3;
      const s =
        bay === 0
          ? -5 + 1.75 * Math.floor(i / 3)
          : bay === 1
            ? -25.5 + 1.5 * Math.floor(i / 3)
            : 18.5 + 1.45 * Math.floor(i / 3);
      const go = 12.2 + 5.2 * noise(i * 3.7);
      const stay = i % 5 === 4;
      const u = now - go;
      if (u < 0 || stay) {
        const n = 0.64;
        army.put(...at3(spot(s, n), SILL + T.STEP * M), FACE, i, {
          phase: i * 1.7,
          stoop: 0.12,
        });
        continue;
      }
      const top = ramp(0, 1.2, u);
      const drop = Math.min(
        go + 1.2 + (4 + 10 * noise(i * 5.3)) / 1.9,
        Math.max(go + 1.25, FLARE + 0.1 + 0.3 * noise(i))
      );
      const run = 1.9 * Math.max(0, Math.min(now, drop) - go - 1.2);
      const down = ramp(drop, drop + 0.45, now);
      const n = 0.64 + 1.3 * top + run;
      const [x, z] = spot(s + (noise(i * 9) - 0.5) * run * 0.2, n);
      const ground = Math.max(f.front(x, z), n < 3 ? SILL + 0.00045 : -1);
      const y = top < 1 ? SILL + (T.STEP + (0.45 - T.STEP) * top) * M : ground;
      const bed = prone(f.front, x, z);
      const high = y + (0.00014 + bed.lift) * down;
      army.put(x, high, z, FACE + (noise(i * 2) - 0.5) * 0.3, i, {
        phase: top < 1 ? u * 5 : run * 2.6 + i,
        stride: 0.85 * (1 - down) + 0.25 * down,
        stoop: 0.5 * (1 - down),
        pitch: (bed.tilt - 1.46) * down,
      });
    }
  }
  if (index === 7)
    for (let i = 0; i < 46; i++) {
      const row = Math.floor(i / 12);
      const s =
        ((i % 12) - 5.5) * 2.1 +
        (noise(i * 3.1) - 0.5) * 1.3 +
        (i % 12 === 5 || i % 12 === 6 ? Math.sign((i % 12) - 5.5) * 0.9 : 0);
      const go = RISE + 0.9 + 0.9 * noise(i * 5.9) + row * 0.1;
      const up = ramp(go, go + 0.6, t);
      const run = 2.3 * Math.max(0, t - go - 0.45);
      const start = 72.4 + row * 4.2 + noise(i * 7.7) * 1.6;
      const [x, z] = spot(s, (row ? flattest(f.open, s, start) : start) + run);
      const bed = prone(f.open, x, z);
      army.put(
        x,
        f.open(x, z) + (0.00014 + bed.lift) * (1 - up),
        z,
        FACE + (noise(i) - 0.5) * 0.25,
        i,
        {
          phase: run * 2.4 + i,
          stride: 0.3 + 0.7 * up,
          stoop: 0.42 * up,
          pitch: (bed.tilt - 1.46) * (1 - up),
        }
      );
    }
  if (index === 6)
    for (let i = 0; i < 6; i++) {
      const z = GUNLINE[1] - i * 0.009;
      const beat = t * 2.2 + i;
      for (const [dx, dz, yaw, stoop] of [
        [-1.05, -0.62, 1.4, 0.5],
        [-1.5, 0.7, 1.8, 0.35],
        [-2.3, -0.6, 2.4, 0.2],
        [-3.1, 0.9, 1.57, 0],
      ] as const)
        crew.put(
          GUNLINE[0] + dx * M,
          f.farm(GUNLINE[0] + dx * M, z + dz * M),
          z + dz * M,
          yaw,
          0,
          { phase: beat + dx, stoop: stoop + 0.08 * Math.sin(beat * 1.3 + dx) }
        );
    }
  if (index === 8)
    for (let i = 0; i < 64; i++) {
      const run = 1.35 * (t - DAWN);
      const x = 0.7455 - 0.02 * noise(i * 3.3) + run * M + (i % 3) * 0.004;
      const z =
        -0.1615 + (i % 2 ? 1 : -1) * (0.0042 + 0.05 * noise(i * 1.7) ** 1.3);
      if (
        Math.hypot(x - track(EYE, 1, t), z - track(EYE, 3, t)) < 0.0034 ||
        (Math.abs(z + 0.1615) < 0.0034 && x < 0.77)
      )
        continue;
      army.put(x, f.slope(x, z), z, 1.6 + (noise(i) - 0.5) * 0.2, i, {
        phase: run * 2.5 + i * 1.3,
        stride: 0.72,
        stoop: 0.2,
      });
    }
  if (index === 9)
    for (let i = 0; i < 60; i++) {
      const watcher = [0.075, -0.035, -0.075, 0.15, -0.19, 0.24][i];
      const a =
        watcher === undefined ? noise(i * 2.9) * Math.PI * 2 : 2.75 + watcher;
      const walks = i > 5 && i % 4 === 0;
      const r =
        watcher !== undefined
          ? 0.0432 + 0.0012 * noise(i * 3)
          : walks
            ? 0.044 - 0.0011 * (t - CRATER) - 0.012 * noise(i)
            : 0.042 + 0.012 * noise(i * 4.7);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      army.put(
        x,
        f.bowl(x, z),
        z,
        Math.atan2(-x, -z),
        i,
        walks
          ? { phase: (t - CRATER) * 4 + i, stride: 0.5, stoop: 0.1 }
          : { phase: i }
      );
    }
}

function smoke(fx: Fx, farm: Floor, slope: Floor, open: Floor) {
  const at: [number, number, number] = [0, 0, 0];
  const hold = new Vector3();
  const path = (s: number, out: [number, number, number]) => {
    flareAt(s, hold);
    out[0] = hold.x;
    out[1] = hold.y;
    out[2] = hold.z;
  };
  fx.trail(path, FLARE - 1.5, FLARE, 0.5, {
    every: 0.03,
    heat: 0.8,
    life: 1.6,
    alpha: 0.35,
    window: [WAIT, FIRE],
  });
  for (let s = FLARE; s < FIRE; s += 0.04) {
    path(s, at);
    fx.add({
      kind: 2,
      birth: s,
      life: 0.12,
      x: at[0],
      y: at[1],
      z: at[2],
      size: 0.0062 * flareGlow(s) + 0.0005,
      grow: 0,
      heat: 1,
      cool: 1,
      alpha: 0.9,
      from: WAIT,
      to: FIRE,
    });
  }
  for (let i = 0; i < 230; i++) {
    const z = -6 + 9 * noise(i * 1.9);
    const front = z < 0 ? 0.2057 * z * z + 0.212 * z : 0.3 * z;
    const x = front - 1.9 - 1.6 * noise(i * 3.3);
    fx.flash(
      33 + 1.5 * noise(i * 5.1),
      [x, lay(x, z) + 0.004, z],
      1.1 + noise(i),
      0.14
    );
  }
  SHOTS_GUN.forEach((list, i) => {
    const z = GUNLINE[1] - i * 0.009;
    for (const [k, when] of list.entries()) {
      const x = GUNLINE[0] + 0.0023;
      const y = farm(GUNLINE[0], z) + 0.0016;
      for (const [size, alpha, heat] of [
        [0.0011, 0.5, 1],
        [0.0032, 0.1, 0.85],
        [0.009, 0.011, 0.75],
      ] as const)
        fx.add({
          kind: 2,
          birth: when,
          life: 0.16,
          from: GUNS,
          to: RISE,
          x: x + 0.0005,
          y,
          z,
          size,
          grow: size * 2,
          heat,
          cool: 0.6,
          alpha,
        });
      for (let j = 0; j < 16; j++) {
        const u = noise(i * 31 + j * 7 + k * 3);
        fx.add({
          kind: 0,
          birth: when,
          life: 1.6 + 2.4 * u,
          from: GUNS,
          to: RISE,
          x,
          y,
          z,
          vx: 0.004 + 0.03 * u,
          vy: 0.002 + 0.007 * noise(j * 3 + i),
          vz: (noise(j * 5 + i) - 0.5) * 0.009,
          drag: 3.2,
          size: 0.0006,
          grow: 0.0034 + 0.003 * u,
          heat: 1,
          cool: 0.12,
          tone: 0.55,
          alpha: 0.6,
        });
      }
    }
  });
  for (let i = 0; i < 70; i++) {
    const [x, z] = spot((noise(i * 2.7) - 0.5) * 26, 72 + 24 * noise(i * 4.9));
    const land = RISE + 4.6 * noise(i * 6.1);
    const y = open(x, z);
    fx.add({
      kind: 3,
      birth: land - 1.1,
      life: 1.12,
      from: RISE,
      to: DAWN,
      x,
      y: y + 0.0325,
      z,
      vy: -0.0241,
      drag: 0,
      fall: 1,
      drift: 0,
      size: 0.00006 + 0.00014 * noise(i) ** 2,
      grow: 0,
    });
    for (let j = 0; j < 3; j++)
      fx.add({
        kind: 0,
        birth: land,
        life: 1.3,
        from: RISE,
        to: DAWN,
        x,
        y: y + 0.0001,
        z,
        vy: 0.0014 * j,
        vx: (noise(i + j) - 0.5) * 0.002,
        drag: 2,
        size: 0.0002,
        grow: 0.0011,
        tone: 2.1,
        alpha: 0.5,
      });
  }
  for (let i = 0; i < 46; i++) {
    const when = DAWN - 1.4 + i * 0.17;
    const lift = when > 45.2 ? 0.07 : 0;
    const x = 0.86 + lift + 0.05 * noise(i * 3.9);
    const z = -0.42 + 0.46 * noise(i * 2.3);
    fx.bomb(when, [x, slope(x, z), z], 0.62 + 0.4 * noise(i), {
      tone: 2.04,
      smoke: 0.25,
      glare: 0.6,
      window: [DAWN, CRATER],
    });
    fx.splash(
      when,
      [x, slope(x, z), z],
      1.3 + 0.8 * noise(i),
      [DAWN, CRATER],
      2.03
    );
  }
  for (let i = 0; i < 80; i++)
    fx.add({
      kind: 0,
      birth: CRATER - 9 + i * 0.19,
      life: 9,
      from: CRATER,
      to: TODAY,
      x: (noise(i * 3) - 0.5) * 0.022,
      y: -0.0105,
      z: (noise(i * 5) - 0.5) * 0.022,
      vy: 0.0022,
      drag: 0.2,
      rise: 0.0012,
      drift: 0.4,
      size: 0.002,
      grow: 0.017,
      tone: 0.5,
      alpha: 0.1,
    });
}

export default scene;
