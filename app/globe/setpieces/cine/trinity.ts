import { Color, PointLight, Vector3 } from "three";
import reliefUrl from "./dem/trinity.webp";
import {
  createDesert,
  createDish,
  dishDepth,
  loadBasin,
  type Patch,
  plain,
  scrub,
} from "./desert";
import { shockRadius } from "./burst";
import type { Mood } from "./env";
import { groundBurst, groundCloud, heard, Shell, Shock } from "./fireball";
import { Fx } from "./fx";
import {
  bulb,
  bunker,
  cabin,
  chair,
  DECK,
  fence,
  flex,
  gadget,
  jeep,
  jib,
  leadTank,
  mattresses,
  obelisk,
  prop,
  rope,
  searchlight,
  tower,
} from "./gadget";
import { person, reader, SCIENTIST, SOLDIER } from "./crew";
import { sherman } from "./landing";
import { truck } from "./norman";
import { Crowd } from "./crowd";
import { type CineDef, fixed } from "./scene";
import { frameShot, noise, ramp, type Shot, shotIndex } from "./shots";
import { Beam, Bolts, Rain, Stars, type Strike } from "./storm";

const HOIST = 5;
const NIGHT = 10;
const STORM = 15;
const SHELTER = 19;
const STILL = 24;
const ZERO = 26.5;
const LIGHT = 30.5;
const NEAR = 37;
const VALLEY = 43;
const WAIT = 49.5;
const RISE = 58.6;
const GLASS = 63.6;
const TODAY = 69;

const POST: [number, number] = [0.03, 9.15];
const ARRIVAL = LIGHT + heard(POST[1]);
const FLOOR = DECK / 1000 + 0.00011;
const SOUTH = plain(0.015, 9.18);

const shots: Shot[] = [
  {
    at: 0,
    eye: [
      [0, -0.176, 0.0068, 0.0045],
      [5, -0.112, 0.0031, 0.0068],
    ],
    look: [
      [0, -0.105, 0.0092, -0.0125],
      [5, -0.036, 0.0128, -0.0085],
    ],
    follow: [
      [0, -0.146, 0.0035, -0.0112],
      [2.4, -0.108, 0.0062, -0.0104],
      [5, -0.012, 0.013, -0.002],
    ],
    fov: [
      [0, 40],
      [5, 36],
    ],
    near: 0.0006,
  },
  {
    at: HOIST,
    eye: [
      [5, -0.0038, 0.0015, 0.0112],
      [7.4, -0.003, 0.0056, 0.0104],
      [10, -0.0018, 0.0152, 0.0092],
    ],
    look: [
      [5, 0.0002, 0.0031, 0],
      [7.4, 0, 0.0079, 0],
      [10, 0, 0.0149, 0],
    ],
    fov: [
      [5, 44],
      [10, 48],
    ],
    near: 0.0004,
    far: 90,
  },
  {
    at: NIGHT,
    eye: [
      [10, 0.0019, FLOOR + 0.00172, 0.00195],
      [15, 0.00148, FLOOR + 0.00152, 0.00202],
    ],
    look: [
      [10, -0.0009, FLOOR + 0.00108, 0.0005],
      [15, -0.001, FLOOR + 0.00104, 0.00066],
    ],
    orbit: {
      yaw: [-0.04, 0.4],
      pitch: [-0.1, 0.5],
      zoom: [0.55, 1.05],
      pan: 0.2,
    },
    fov: [
      [10, 52],
      [15, 47],
    ],
    near: 0.00012,
    far: 60,
  },
  {
    at: STORM,
    eye: [
      [15, -0.135, 0.0042, 0.052],
      [19, -0.112, 0.0052, 0.044],
    ],
    look: [
      [15, 0, 0.026, 0],
      [19, 0, 0.0255, 0],
    ],
    fov: [[0, 36]],
    near: 0.0006,
  },
  {
    at: SHELTER,
    eye: [
      [19, 0.0068, SOUTH + 0.0023, 9.1775],
      [24, 0.0092, SOUTH + 0.0018, 9.1725],
    ],
    look: [
      [19, 0.0225, SOUTH + 0.0046, 9.14],
      [24, 0.0205, SOUTH + 0.0034, 9.14],
    ],
    follow: [
      [19, 0.0225, SOUTH + 0.0036, 9.149],
      [24, 0.0215, SOUTH + 0.0026, 9.15],
    ],
    fov: [[0, 40]],
    near: 0.0003,
  },
  {
    at: STILL,
    eye: [
      [24, -0.083, 0.0028, 0.05],
      [26.5, -0.073, 0.0028, 0.044],
    ],
    look: [
      [24, 0, 0.0205, 0],
      [26.5, 0, 0.0208, 0],
    ],
    fov: [[0, 31]],
    near: 0.0006,
  },
  {
    at: ZERO,
    eye: [
      [26.5, 0.12, 0.014, 0.72],
      [30.5, 0.135, 0.016, 0.76],
    ],
    look: [
      [26.5, 0, 0.055, 0],
      [30.5, 0, 0.092, 0],
    ],
    fov: [
      [26.5, 26],
      [30.5, 33],
    ],
    near: 0.004,
  },
  {
    at: LIGHT,
    eye: [
      [30.5, 0.0125, SOUTH + 0.0026, 9.206],
      [37, 0.0145, SOUTH + 0.0026, 9.201],
    ],
    look: [
      [30.5, 0.05, 0.36, 0],
      [37, 0.03, 0.46, 0],
    ],
    fov: [
      [30.5, 14],
      [37, 12.4],
    ],
    near: 0.002,
  },
  {
    at: NEAR,
    eye: [
      [37, -1.75, 0.1, 1.25],
      [43, -1.95, 0.17, 1.02],
    ],
    look: [
      [37, 0, 0.36, 0],
      [43, 0, 0.6, 0],
    ],
    fov: [
      [37, 34],
      [43, 41],
    ],
    near: 0.01,
  },
  {
    at: VALLEY,
    eye: [
      [43, -2.75, 0.5, 1.7],
      [49.5, -2.05, 0.92, 2.65],
    ],
    look: [
      [43, 0.1, 0.62, 0],
      [49.5, 0.1, 0.86, 0],
    ],
    fov: [
      [43, 34],
      [49.5, 37],
    ],
    near: 0.02,
  },
  {
    at: WAIT,
    eye: [
      [49.5, 0.0132, SOUTH + 0.0013, 9.1845],
      [58.6, 0.0139, SOUTH + 0.0013, 9.1815],
    ],
    look: [
      [49.5, 0.1, 0.72, 0],
      [55, 0.1, 0.8, 0],
      [58.6, 0.1, 0.84, 0],
    ],
    fov: [
      [49.5, 20],
      [58.6, 22.5],
    ],
    near: 0.002,
  },
  {
    at: RISE,
    eye: [
      [58.6, -17, 0.9, 13],
      [63.6, -18.5, 1.2, 11],
    ],
    look: [
      [58.6, 0.6, 3.7, 0],
      [63.6, 1.4, 5.7, -1.2],
    ],
    fov: [
      [58.6, 31],
      [63.6, 40],
    ],
    near: 0.05,
  },
  {
    at: GLASS,
    eye: [
      [63.6, -0.0335, -0.0011, 0.0065],
      [65.6, -0.0325, -0.0002, 0.0095],
      [69, -0.034, 0.0125, 0.034],
    ],
    look: [
      [63.6, -0.0215, -0.0016, -0.0115],
      [65.6, -0.0185, -0.0012, -0.0125],
      [69, -0.008, 0.0004, -0.02],
    ],
    follow: [
      [63.6, -0.026, -0.0012, -0.012],
      [65.6, -0.02, -0.0008, -0.0125],
      [69, -0.0095, 0.0004, -0.02],
    ],
    fov: [
      [63.6, 38],
      [69, 44],
    ],
    near: 0.0004,
  },
  {
    at: TODAY,
    eye: [
      [69, -0.0085, 0.0016, 0.0145],
      [76, -0.0052, 0.0017, 0.0098],
    ],
    look: [
      [69, 0.0006, 0.0021, 0],
      [76, 0.0004, 0.0021, 0],
    ],
    fov: [
      [69, 36],
      [76, 34],
    ],
    near: 0.0005,
  },
];

const AFTERNOON: Mood = {
  azimuth: 232,
  elevation: 38,
  sun: 0xffe3bd,
  sunPower: 3.5,
  zenith: 0x2f5c9c,
  horizon: 0xb7c4cc,
  ground: 0x7a6448,
  haze: 0.014,
  hazeHeight: 1.2,
};
const TEMPEST: Mood = {
  azimuth: 270,
  elevation: 25,
  sun: 0x000000,
  sunPower: 0,
  zenith: 0x05070b,
  horizon: 0x10141c,
  ground: 0x07080a,
  haze: 0.06,
  hazeHeight: 1,
};
const BEFORE: Mood = {
  azimuth: 62,
  elevation: -7,
  sun: 0xf59a72,
  sunPower: 0.13,
  zenith: 0x070d1c,
  horizon: 0x1d2740,
  ground: 0x0b0c10,
  haze: 0.016,
  hazeHeight: 1,
};
const SUNRISE: Mood = {
  azimuth: 63,
  elevation: -2.4,
  sun: 0xffa468,
  sunPower: 4.4,
  zenith: 0x1b2f55,
  horizon: 0x74707c,
  ground: 0x1e1d20,
  haze: 0.01,
  hazeHeight: 1.4,
};
const MORNING: Mood = {
  azimuth: 98,
  elevation: 21,
  sun: 0xffe0b4,
  sunPower: 3.3,
  zenith: 0x355f98,
  horizon: 0xc0bdb0,
  ground: 0x6d5a43,
  haze: 0.03,
  hazeHeight: 0.7,
};
const EVENING: Mood = {
  azimuth: 268,
  elevation: 13,
  sun: 0xffc489,
  sunPower: 3.6,
  zenith: 0x2c4f8a,
  horizon: 0xc2b3a4,
  ground: 0x6b553f,
  haze: 0.016,
  hazeHeight: 1,
};

const STRIKES: Strike[] = [
  { at: 10.7, x: -3.1, z: 0.9, top: 1.5, foot: 0, power: 0.85 },
  { at: 12.9, x: -2.2, z: 1.35, top: 1.4, foot: 0, power: 1 },
  { at: 15.35, x: 6.6, z: -1.9, top: 2.5, foot: 0.62, power: 0.9 },
  { at: 17.1, x: 4.9, z: -3.3, top: 2.3, foot: 0.05, power: 1.05 },
  { at: 18.35, x: 7.4, z: -4.8, top: 2.6, foot: 0.7, power: 0.8 },
];

function worldAge(t: number) {
  if (t < LIGHT || t >= GLASS) return 0;
  if (t < RISE) return t - LIGHT;
  return 150 + (t - RISE) * 105;
}

function sphereHeight(t: number) {
  return 0.0016 + 0.0148 * ramp(HOIST - 0.6, NIGHT + 1.2, t);
}

function filmAge(t: number) {
  const u = Math.max(0, Math.min(1, (t - ZERO - 0.12) / 3.75));
  return 0.062 * u ** 2.2;
}

const PATCHES: (Patch & { shows: number[] })[] = [
  {
    x: -0.09,
    z: 0.02,
    inner: 0.02,
    outer: 0.24,
    count: 3000,
    kind: "creosote",
    shows: [0, 3, 5],
  },
  {
    x: -0.12,
    z: 0.03,
    inner: 0.0,
    outer: 0.09,
    count: 1700,
    kind: "tuft",
    shows: [0, 3, 5],
  },
  {
    x: -0.1,
    z: 0.03,
    inner: 0.004,
    outer: 0.2,
    count: 260,
    kind: "yucca",
    shows: [0, 3, 5],
  },
  {
    x: 0,
    z: 0,
    inner: 0.009,
    outer: 0.2,
    count: 1500,
    kind: "creosote",
    shows: [1],
  },
  {
    x: 0.1,
    z: 0.62,
    inner: 0.03,
    outer: 0.5,
    count: 1500,
    kind: "creosote",
    shows: [6],
  },
  {
    x: 0.012,
    z: 9.165,
    inner: 0.005,
    outer: 0.3,
    count: 2600,
    kind: "creosote",
    shows: [4, 7, 10],
  },
  {
    x: 0.012,
    z: 9.17,
    inner: 0.0015,
    outer: 0.07,
    count: 1300,
    kind: "tuft",
    shows: [4, 7, 10],
  },
  {
    x: 0.012,
    z: 9.16,
    inner: 0.012,
    outer: 0.17,
    count: 130,
    kind: "yucca",
    shows: [4, 7, 10],
  },
  {
    x: 0,
    z: 0,
    inner: 0.003,
    outer: 0.05,
    count: 1500,
    kind: "tuft",
    shows: [13],
  },
  {
    x: 0,
    z: 0,
    inner: 0.058,
    outer: 0.4,
    count: 2200,
    kind: "creosote",
    shows: [13],
  },
  {
    x: 0,
    z: 0,
    inner: 0.06,
    outer: 0.25,
    count: 120,
    kind: "yucca",
    shows: [13],
  },
  {
    x: -0.01,
    z: 0.02,
    inner: 0.002,
    outer: 0.16,
    count: 1500,
    kind: "stone",
    size: [0.05, 0.34],
    lie: (x, z) => dishDepth(Math.hypot(x, z)) + plain(x, z),
    shows: [12],
  },
  {
    x: 0,
    z: 0,
    inner: 0.002,
    outer: 0.05,
    count: 420,
    kind: "stone",
    size: [0.04, 0.16],
    shows: [1, 13],
  },
];

const scene: CineDef = {
  heavy: LIGHT + 7,
  shots,
  labels: [
    {
      text: { en: "Steel tower, 30 m", es: "Torre de acero, 30 m" },
      from: 1.2,
      to: 4.7,
      at: fixed(0, 0.0355, 0),
    },
    {
      text: { en: "Tower, 9.1 km away", es: "Torre, a 9,1 km" },
      from: 20,
      to: 23.6,
      at: fixed(0, 0.06, 0),
    },
  ],
  cues: [
    { at: 0, kind: "truck", length: 5.25, level: 0.75, fade: [0.5, 0.35] },
    { at: 0, kind: "desert", length: 10.2, level: 0.55, fade: [0.8, 0.4] },
    {
      at: HOIST - 0.1,
      kind: "hoist",
      length: 5.2,
      level: 0.8,
      fade: [0.2, 0.2],
    },
    {
      at: NIGHT - 0.05,
      kind: "tin-rain",
      length: 5.15,
      level: 0.7,
      fade: [0.1, 0.12],
    },
    { at: NIGHT + 0.6, kind: "thunder", level: 0.4, distance: 0.7 },
    {
      at: STORM - 0.05,
      kind: "rain",
      length: 4.2,
      level: 0.62,
      fade: [0.12, 0.3],
    },
    {
      at: STORM,
      kind: "wind",
      length: 4.4,
      level: 0.6,
      offset: 3,
      fade: [0.3, 0.6],
    },
    {
      at: STORM + 1.35,
      kind: "crack",
      length: 3.4,
      level: 0.5,
      distance: 1,
      fade: [0, 1.3],
    },
    { at: SHELTER, kind: "alarm", level: 0.4, distance: 0.5 },
    {
      at: SHELTER,
      kind: "toads",
      length: ZERO - SHELTER,
      level: 0.8,
      fade: [1.2, 0.05],
    },
    {
      at: SHELTER,
      kind: "desert",
      length: ZERO - SHELTER,
      level: 0.35,
      offset: 6,
      fade: [0.5, 0.05],
    },
    { at: SHELTER + 2.27, kind: "far", level: 0.2, distance: 0.5 },
    {
      at: ZERO,
      kind: "reel",
      length: LIGHT - ZERO,
      level: 1,
      fade: [0.04, 0.04],
    },
    {
      at: LIGHT + 0.4,
      kind: "desert",
      length: WAIT - LIGHT + 1,
      level: 0.3,
      distance: 1,
      offset: 2,
      fade: [5, 1.6],
    },
    {
      at: WAIT - 1,
      kind: "wind",
      length: ARRIVAL - WAIT + 1.2,
      level: 0.5,
      offset: 7,
      fade: [1.6, 0.3],
    },
    { at: ARRIVAL, kind: "blast", level: 1, distance: 0.45 },
    { at: ARRIVAL + 0.05, kind: "gust", level: 1 },
    { at: ARRIVAL + 0.08, kind: "rumble", level: 0.9 },
    { at: ARRIVAL + 0.5, kind: "roll", level: 0.95 },
    { at: ARRIVAL + 3.3, kind: "echo", level: 0.74, distance: 0.9 },
    { at: ARRIVAL + 5.2, kind: "echo", level: 0.42, distance: 1.3, rate: 0.86 },
    {
      at: RISE - 0.6,
      kind: "wind",
      length: 6,
      level: 0.42,
      offset: 11,
      fade: [1.4, 0.8],
    },
    { at: GLASS - 0.05, kind: "crawl", level: 0.33 },
    {
      at: GLASS - 0.4,
      kind: "desert",
      length: 6.4,
      level: 0.4,
      offset: 9,
      fade: [0.6, 1.2],
    },
    { at: TODAY, kind: "visit", level: 0.95 },
    {
      at: TODAY - 0.8,
      kind: "desert",
      length: 7,
      level: 0.5,
      offset: 1,
      fade: [1, 3.4],
    },
  ],
  async build(stage) {
    const { env, scene: root } = stage;
    const basin = await loadBasin(reliefUrl);
    scene.floor = (x, z) => basin.height(x, z) + plain(x, z);
    const desert = createDesert(stage, basin, stage.mobile ? 200 : 280);
    const dish = createDish(stage, desert, 0.4);
    await stage.breathe();
    const breeze = { value: 1 };
    const share = stage.mobile ? 0.55 : 1;
    const plants = PATCHES.map((patch) => ({
      shows: patch.shows,
      mesh: scrub(
        stage,
        { ...patch, count: Math.round(patch.count * share) },
        breeze
      ),
    }));
    await stage.breathe();
    const frame = prop(stage, tower(), 0, 0, 0);
    const shack = prop(stage, cabin(), 0, 0, 0);
    const arm = prop(stage, jib(), 0, 0, 0);
    const line = prop(stage, rope(), 0, 0, 0);
    const bare = prop(stage, gadget(false), 0, 0, 0, 0.4);
    const wired = prop(stage, gadget(true), 0, FLOOR + 0.00118, 0, 1.15);
    const pads = prop(stage, mattresses(), 0, 0, 0);
    const seat = prop(stage, chair(), -0.00118, FLOOR, 0.00128, 2.25);
    const cord = prop(stage, flex(), -0.0005, FLOOR + 0.00196, 0.00098);
    const lamp = prop(stage, bulb(), -0.0005, FLOOR + 0.00196, 0.00098);
    (lamp.material as { emissive?: Color }).emissive?.setRGB(3, 2.1, 1.1);
    const sitter = prop(
      stage,
      reader({ shirt: 0x8d8a78, trousers: 0x5d5236, hair: 0x2a1e16 }),
      -0.00118,
      FLOOR,
      0.00128,
      2.25
    );
    await stage.breathe();
    const post = prop(stage, bunker(), POST[0], plain(...POST), POST[1]);
    const lights = [
      prop(stage, searchlight(), -0.062, 0, -0.05, 0.9),
      prop(stage, searchlight(), 0.04, 0, 0.085, 3.6),
    ];
    const cars = [
      prop(stage, truck(), 0, 0, 0),
      prop(stage, jeep(), 0, 0, 0),
      prop(stage, truck(), 0.045, plain(0.045, 9.163), 9.163, -0.5),
      prop(stage, jeep(), 0.0, plain(0, 9.15), 9.15, 2.7),
    ];
    const tank = prop(stage, leadTank(sherman()), 0, 0, 0);
    const stoneMark = prop(stage, obelisk(), 0, 0, 0);
    const ring = prop(stage, fence(48), 0, 0, 0);
    await stage.breathe();
    const men = new Crowd(stage, person(SCIENTIST), 14);
    const guards = new Crowd(stage, person(SOLDIER), 14);
    const hands = new Crowd(
      stage,
      person({
        shirt: 0xb9ab8c,
        trousers: 0x5f553d,
        hat: "cap",
        felt: 0x6b5a3f,
        arms: "up",
      }),
      6
    );
    const watchers = new Crowd(
      stage,
      person({
        shirt: 0x9a8e74,
        trousers: 0x4e4636,
        hair: 0x3a2c20,
        arms: "eyes",
      }),
      12
    );
    const guests = new Crowd(
      stage,
      person({
        shirt: 0x3f6485,
        trousers: 0x3b3f46,
        hair: 0x4a3424,
        boots: 0x8a8378,
      }),
      5
    );
    const guests2 = new Crowd(
      stage,
      person({
        shirt: 0xb4573f,
        trousers: 0x8c7d61,
        hat: "brim",
        felt: 0xcbb98f,
        boots: 0x6a5a48,
      }),
      4
    );
    const crowds = [men, guards, hands, watchers, guests, guests2];
    for (const crowd of crowds) crowd.uniforms.uFrost.value = 0;
    await stage.breathe();
    const glow = new PointLight(0xffc27a, 0, 0, 2);
    glow.position.set(-0.0005, FLOOR + 0.0019, 0.00098);
    root.add(glow);
    const rain = new Rain(stage, stage.mobile ? 4200 : 10000);
    const bolts = new Bolts(stage, STRIKES);
    const stars = new Stars(stage);
    const aimAt = new Vector3(0, DECK / 1000 + 0.0012, 0);
    const beams = [
      new Beam(stage, new Vector3(-0.062, 0.0021, -0.05), aimAt, 0.0016),
      new Beam(stage, new Vector3(0.04, 0.0021, 0.085), aimAt, 0.0016),
    ];
    const extra = groundCloud(stage);
    const shell = new Shell(stage);
    const wave = new Shock(stage);
    const fx = new Fx(stage, 2600);
    dust(fx);
    await stage.breathe();

    const tint = new Color();
    const east = new Vector3();
    const wall = new Vector3(0, FLOOR + 0.0014, 0);
    let look = -1;

    return (t) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      const age = worldAge(t);
      const film = index === 6 ? filmAge(t) : 0;
      env.uTime.value = t;
      if (look !== index) {
        look = index;
        const at = (...list: number[]) => list.includes(index);
        for (const { shows, mesh } of plants)
          mesh.visible = shows.includes(index);
        frame.visible = at(0, 1, 2, 3, 4, 5, 6);
        shack.visible = at(0, 1, 2, 3, 5, 6);
        arm.visible = at(0, 1, 3, 5, 6);
        line.visible = bare.visible = pads.visible = at(1);
        wired.visible = seat.visible = sitter.visible = cord.visible = at(2);
        lamp.visible = at(2, 4);
        lamp.scale.setScalar(at(4) ? 0.003 : 0.001);
        lamp.position.set(
          ...((at(4)
            ? [0.0268, SOUTH + 0.0021, 9.1546]
            : [-0.0005, FLOOR + 0.00196, 0.00098]) as [number, number, number])
        );
        post.visible = at(4, 7, 10);
        for (const item of lights) item.visible = at(3, 5);
        cars[0]!.visible = at(0, 1);
        cars[1]!.visible = at(0, 1);
        cars[2]!.visible = cars[3]!.visible = at(4, 7, 10);
        tank.visible = dish.visible = at(12);
        stoneMark.visible = ring.visible = at(13);
        const mood =
          index < 2
            ? AFTERNOON
            : index < 4
              ? TEMPEST
              : index < 11
                ? BEFORE
                : index === 11
                  ? SUNRISE
                  : index === 12
                    ? MORNING
                    : EVENING;
        stage.mood(mood, 1);
        const cover = [
          0.34, 0.34, 0.8, 0.8, 0.46, 0.4, 0, 0.5, 0.44, 0.5, 0.52, 0.3, 0.12,
          0.3,
        ];
        env.uCover.value = cover[index]!;
        env.uSlab.value.set(
          ...((index > 1 && index < 4 ? [1.7, 2.6] : [3.3, 4.3]) as [
            number,
            number,
          ])
        );
        env.uGap.value = 0;
        env.uHole.value = 0;
        desert.uniforms.uWet.value =
          index > 1 && index < 6
            ? 1
            : at(7)
              ? 0.02
              : index > 5 && index < 11
                ? 0.06
                : 0;
        desert.uniforms.uRough.value = at(7, 10) ? 0.18 : at(11) ? 0.25 : 1;
        glow.distance = at(4) ? 0.0125 : 0.0044;
        glow.position.set(
          ...((at(4)
            ? [0.0262, SOUTH + 0.0023, 9.1552]
            : [-0.0005, FLOOR + 0.0019, 0.00098]) as [number, number, number])
        );
        desert.uniforms.uGlass.value = at(12) ? 1 : 0;
        desert.uniforms.uCut.value = at(12) ? 0.398 : 0;
        desert.uniforms.uAsh.value = age > 0 || at(12) ? 1 : at(13) ? 0.22 : 0;
        env.uShock.value = at(12, 13) ? 60 : 0;
        extra.uDawn.value = at(11) ? 5.4 : -10;
      }
      frameShot(stage.camera, shot, t, shakeAt(t));

      shell.update(film, 5.2 - 2.2 * ramp(0.004, 0.05, film));
      if (index !== 6) {
        const start =
          index === 11 ? worldAge(RISE) : index >= 7 ? worldAge(shot.at) : 0;
        if (index >= 7 && index <= 11) groundBurst(stage, extra, age, start);
        else if (index >= 12) {
          groundBurst(stage, extra, 0);
          env.uShock.value = 60;
        } else groundBurst(stage, extra, 0);
      } else {
        env.uCap.value.set(0, -10, 0, 0.001);
        frame.visible = shack.visible = arm.visible = film < 0.0009;
      }
      desert.uniforms.uRing.value =
        age > 0 && age < 40 ? 1 - ramp(27, 34, age) : 0;
      wave.update(
        shockRadius(age),
        age > 0.05 && index < 11 ? 0.42 * Math.exp(-age / 2.6) : 0
      );

      const strike = bolts.update(t);
      const storm = index === 2 || index === 3 ? strike.power : 0;
      const wet = index === 2 || index === 3 ? 1 : 0;
      rain.update(
        t,
        wet * (index === 2 ? 0.8 : 1),
        index === 2 ? 0.022 : 0.04,
        0.06 + 0.75 * storm,
        index === 2 ? wall : undefined
      );
      if (storm > 0.004 && strike.strike) {
        const s = strike.strike;
        env.uBurstPos.value.set(s.x, s.top * 0.5 + 2.3, s.z);
        const k = 26 * storm;
        env.uBurstLight.value.setRGB(k * 0.8, k * 0.88, k * 1.15);
        east.set(s.x, s.top * 0.75, s.z).normalize();
      } else if (index < 4) env.uBurstLight.value.setRGB(0, 0, 0);

      if (index === 2 || index === 3) {
        const x = 0;
        stage.shadow(
          x,
          0,
          index === 2 ? 0.0042 : 0.12,
          index === 2 ? FLOOR : 0
        );
        if (storm > 0.004) {
          stage.sun.position
            .copy(east)
            .multiplyScalar(index === 2 ? 0.0126 : 0.36)
            .add(stage.sun.target.position);
          stage.sun.color
            .setRGB(0.8, 0.9, 1.15)
            .multiplyScalar((index === 2 ? 1.1 : 2.6) * storm);
        } else stage.sun.color.setRGB(0, 0, 0);
      } else if (index >= 4 && index <= 10) {
        const foot = index === 4 || index === 7 || index === 10;
        const x = foot ? 0.018 : 0;
        const z = foot ? 9.165 : 0;
        const reach = foot ? 0.045 : index === 5 ? 0.05 : 1.4;
        stage.shadow(x, z, reach, plain(x, z));
        const light = env.uBurstLight.value;
        if (foot && age > 0) {
          east.set(-x, env.uCap.value.y - plain(x, z), -z).normalize();
          east.y = Math.max(east.y, 0.03);
          stage.sun.position
            .copy(east)
            .multiplyScalar(reach * 3)
            .add(stage.sun.target.position);
          stage.sun.color.copy(light).multiplyScalar(0.11);
        } else stage.sun.color.setRGB(0, 0, 0);
      } else {
        const reach = [0.13, 0.016, 0, 0, 0, 0, 0, 0, 0, 0, 0, 12, 0.055, 0.02][
          index
        ]!;
        const [x, z] =
          index === 0
            ? [-0.06, 0.01]
            : index === 12
              ? [-0.01, 0.02]
              : index === 13
                ? [-0.001, 0.003]
                : [0, 0];
        stage.shadow(x, z, reach);
      }

      for (const beam of beams)
        beam.update(
          t,
          index === 3 ? 0.17 : index === 5 ? 0.05 : 0,
          index === 3 ? 1 : 0
        );
      stars.update(index === 5 ? 1.2 : index === 4 ? 0.8 : 0);
      glow.intensity =
        index === 2
          ? 0.014 * (0.96 + 0.04 * Math.sin(t * 31))
          : index === 4
            ? 0.02
            : 0;
      breeze.value = index === 3 ? 2.2 : index > 3 && index < 11 ? 0.25 : 1;

      if (index === 1) {
        const y = sphereHeight(t);
        bare.position.set(
          0.00006 * Math.sin(t * 1.3),
          y,
          0.00005 * Math.sin(t * 1.7)
        );
        bare.rotation.y = 0.4 + t * 0.12;
        line.position.set(bare.position.x, y + 0.00118, bare.position.z);
        line.scale.set(0.001, DECK / 1000 + 0.0024 - y - 0.00118, 0.001);
      }
      if (index < 2) {
        const x = TRUCK + SPEED * t;
        cars[0]!.position.set(
          index ? 0.021 : x,
          0.00004 * Math.sin(t * 9) * (index ? 0 : 1),
          index ? -0.007 : -0.0125
        );
        cars[0]!.rotation.y = index ? 2.2 : Math.PI / 2;
        cars[1]!.position.set(index ? -0.012 : 0.013, 0, index ? -0.011 : 0.01);
        cars[1]!.rotation.y = index ? 0.6 : 2.4;
      }
      if (index === 12) {
        const x = -0.0265 + 0.0031 * (t - GLASS);
        const z = -0.012 - 0.0004 * (t - GLASS);
        const y = dishDepth(Math.hypot(x, z));
        const ahead = dishDepth(Math.hypot(x + 0.003, z));
        tank.position.set(x, y, z);
        tank.rotation.set(0, Math.PI / 2, Math.atan2(ahead - y, 0.003), "YXZ");
      }

      for (const crowd of crowds) crowd.begin();
      people(index, t, { men, guards, hands, watchers, guests, guests2 });
      for (const crowd of crowds) crowd.end();
      fx.update(t);

      stage.exposure = [
        1.25, 1.35, 2.1, 1.9, 2.6, 2.4, 0.62, 2.1, 1.55, 1.7, 2.7, 1.7, 1.35,
        1.3,
      ][index]!;
      stage.saturation = index === 12 ? 1.1 : index === 2 ? 1.05 : 1.24;
      stage.vignette = index > 1 && index < 7 ? 0.42 : 0.24;
      stage.bloom = index === 6 ? 0.075 : index === 2 ? 0.06 : 0.035;
      stage.flash = 0;
      if (index === 6) stage.flash = 0;
      if (age > 0 && age < 60) {
        const top = stage.exposure;
        const shut = ramp(0, 0.12, age) * (1 - ramp(1.4, 7.5, age));
        stage.exposure = top - (top - 0.62) * shut;
        stage.flash = 0.96 * (1 - ramp(0.04, 0.7, age));
      }
      if (index >= 7 && index <= 10) {
        const day = age > 0 ? Math.exp(-age / 2.3) : 0;
        env.uZenith.value
          .set(BEFORE.zenith)
          .add(tint.setRGB(0.5, 0.85, 1.7).multiplyScalar(day));
        env.uHorizon.value
          .set(BEFORE.horizon)
          .add(tint.setRGB(1.7, 1.95, 2.3).multiplyScalar(day));
        env.uGround.value
          .set(BEFORE.ground)
          .add(tint.setRGB(1.5, 1.15, 0.8).multiplyScalar(day));
        stage.ambient.color
          .set(BEFORE.zenith)
          .lerp(tint.set(BEFORE.horizon), 0.45)
          .add(tint.setRGB(1.9, 1.62, 1.3).multiplyScalar(day));
        stage.ambient.groundColor.copy(env.uGround.value);
      }
    };
  },
};

function shakeAt(t: number) {
  const since = t - ARRIVAL;
  return since > 0 && t < RISE ? 0.012 * Math.exp(-since * 1.7) : 0;
}

const TRUCK = -0.15;
const SPEED = 0.0135;

function dust(fx: Fx) {
  fx.wind[0] = 0.0016;
  fx.wind[1] = -0.0006;
  for (let i = 0; i < 260; i++) {
    const birth = -5 + i * 0.038;
    fx.add({
      kind: 0,
      birth,
      life: 5.5,
      from: 0,
      to: HOIST,
      x: TRUCK + SPEED * birth - 0.0032,
      y: 0.0004,
      z: -0.0125 + (noise(i) - 0.5) * 0.0022,
      vx: 0.0035,
      vy: 0.0004 + noise(i * 3) * 0.0009,
      drag: 0.9,
      size: 0.0008,
      grow: 0.0042,
      tone: 0.62,
      alpha: 0.3,
    });
  }
  for (let i = 0; i < 760; i++) {
    const z = 6.6 + 2.72 * noise(i * 1.7) ** 0.6;
    const wide = 0.03 + (9.3 - z) * 0.34;
    const x = 0.012 + (noise(i * 2.9) - 0.5) * 2 * wide;
    const birth = LIGHT + heard(Math.hypot(x, z));
    const near = ramp(2.4, 0, 9.3 - z);
    fx.add({
      kind: 0,
      birth,
      life: 3.6 + noise(i * 7) * 2,
      from: WAIT,
      to: RISE,
      x,
      y: plain(x, z) + 0.0006,
      z,
      vz: 0.05 * (1 - 0.62 * near),
      vy: 0.012 - 0.0095 * near,
      drag: 1.6,
      size: 0.012 - 0.0108 * near,
      grow: 0.05 - 0.043 * near,
      tone: 1.45,
      alpha: 0.4 - 0.12 * near,
    });
  }
  for (let i = 0; i < 380; i++) {
    const gap = 0.045 + 1.5 * noise(i * 1.31) ** 1.5;
    const z = 9.183 - gap;
    const x = 0.013 + (noise(i * 4.7) - 0.5) * (0.03 + gap * 0.95);
    fx.add({
      kind: 0,
      birth: LIGHT + heard(Math.hypot(x, z)),
      life: 1.5 + noise(i * 3.3) * 1.3,
      from: WAIT,
      to: RISE,
      x,
      y: plain(x, z) + 0.004 * gap,
      z,
      vz: 0.035 + 0.05 * gap,
      vy: 0.006 * gap,
      drag: 0.9,
      size: 0.0012 + 0.011 * gap,
      grow: 0.0016 + 0.022 * gap,
      tone: 1.45,
      alpha: 0.72,
      heat: 0.27,
      cool: 0.12,
    });
  }
  const flare = (at: number, x: number, z: number, high: number) => {
    const path = (s: number, out: [number, number, number]) => {
      const u = Math.min(1, (s - at) / 1.5);
      out[0] = x + 0.006 * u;
      out[1] = SOUTH + 0.002 + high * (1 - (1 - u) ** 2);
      out[2] = z - 0.008 * u;
    };
    fx.trail(path, at, at + 1.5, 0.13, {
      tone: 0.7,
      every: 0.012,
      life: 2.2,
      heat: 0.6,
      alpha: 0.3,
    });
    fx.flash(at + 1.5, [x + 0.006, SOUTH + 0.002 + high, z - 0.008], 0.22, 1.9);
  };
  flare(SHELTER + 0.5, 0.012, 9.09, 0.034);
  for (let i = 0; i < 46; i++) {
    const birth = GLASS - 2 + i * 0.16;
    const x = -0.0265 + 0.0031 * (birth - GLASS) - 0.0026;
    fx.add({
      kind: 0,
      birth,
      life: 3.4,
      from: GLASS,
      to: TODAY,
      x,
      y: dishDepth(Math.hypot(x, 0.012)) + 0.0003,
      z: -0.012 + (noise(i) - 0.5) * 0.003,
      vy: 0.0008,
      drag: 1,
      size: 0.0006,
      grow: 0.0032,
      tone: 0.8,
      alpha: 0.11,
    });
  }
}

type Cast = Record<
  "men" | "guards" | "hands" | "watchers" | "guests" | "guests2",
  Crowd
>;

function people(index: number, t: number, cast: Cast) {
  const { men, guards, hands, watchers, guests, guests2 } = cast;
  if (index === 1) {
    hands.put(0.0017, 0, 0.0021, 3.9);
    hands.put(-0.0019, 0, 0.0022, 2.5);
    hands.put(-0.0021, 0, -0.0019, 0.8);
    men.put(0.0047, 0, 0.0033, 4.1);
    men.put(0.0056, 0, 0.0009, 3.4, { swing: 0.06, walked: t * 0.0002 });
    guards.put(-0.0072, 0, -0.0048, 1.1);
    guards.put(0.0075, 0, -0.0062, -0.9);
    men.put(-0.0056 + 0.0009 * (t - HOIST), 0, -0.0041, 1.6, {
      swing: 0.42,
      walked: 0.0009 * (t - HOIST),
    });
  }
  if (index === 0) {
    for (let i = 0; i < 6; i++)
      men.put(
        0.006 * Math.sin(i * 2.4 + 1),
        0,
        0.006 * Math.cos(i * 2.4),
        i * 2.4 + 3,
        { swing: 0.05 }
      );
  }
  if (index === 4 || index === 7) {
    const down = index === 4 ? ramp(SHELTER + 1.6, SHELTER + 3.6, t) : 1;
    for (let i = 0; i < 7; i++) {
      const x = 0.0125 + (i % 4) * 0.0021 + noise(i * 3) * 0.0006;
      const z = 9.1605 + Math.floor(i / 4) * 0.0032 + noise(i * 5) * 0.0007;
      const own = Math.max(0, Math.min(1, down * 1.5 - (i % 3) * 0.25));
      const crowd = i % 3 === 1 ? guards : men;
      crowd.put(x, plain(x, z) + 0.00012 * own, z, 0.1 * (noise(i) - 0.5), {
        pitch: (-Math.PI / 2) * ramp(0, 1, own),
      });
    }
    if (index === 4) {
      const walk = Math.min(1, (t - SHELTER) / 4.2);
      for (let i = 0; i < 3; i++) {
        const u = Math.min(1, walk + i * 0.12);
        const x = 0.018 + 0.0095 * u - i * 0.0012;
        const z = 9.1585 - 0.0022 * u + i * 0.0009;
        guards.put(x, plain(x, z), z, 1.8, {
          swing: u < 1 ? 0.55 : 0.05,
          stoop: 0.14,
          walked: 0.0098 * u,
        });
      }
    }
  }
  if (index === 10) {
    const since = t - ARRIVAL;
    for (let i = 0; i < 11; i++) {
      const x =
        0.0098 +
        i * 0.00068 +
        (noise(i * 3) - 0.5) * 0.0005 +
        (i > 5 ? 0.0011 : 0);
      const z = 9.1635 + noise(i * 5) * 0.0042;
      const crowd = i % 3 === 0 ? watchers : i % 3 === 1 ? men : guards;
      const fall = i === 4 ? 1 : 0;
      const gust =
        since > 0 ? Math.exp(-since * 1.05) * Math.min(1, since * 7) : 0;
      const pitch = fall
        ? 1.35 * ramp(0.05, 0.85, since)
        : 0.72 * gust * (0.6 + 0.7 * noise(i * 7));
      crowd.put(
        x + 0.0004 * gust,
        plain(x, z),
        z + (fall ? 0.0006 : 0.0003) * ramp(0, 0.7, since),
        Math.PI + (noise(i) - 0.5) * 0.4,
        {
          pitch,
          swing: 0.06 + 0.3 * gust,
          walked: 0.0003 * ramp(0, 0.8, since),
        }
      );
    }
  }
  if (index === 13) {
    const s = t - TODAY;
    guests.put(-0.0026, 0, 0.0029, 2.45);
    guests2.put(-0.0019, 0, 0.0034, 2.7);
    guests.put(0.0034, 0, 0.0012, -1.9);
    guests2.put(0.0062 - 0.0007 * s, 0, 0.0054 - 0.0002 * s, -1.85, {
      swing: 0.36,
      walked: 0.00073 * s,
    });
    guests.put(0.0071 - 0.0007 * s, 0, 0.0056 - 0.0002 * s, -1.85, {
      swing: 0.36,
      walked: 0.00073 * s + 0.0003,
    });
  }
}

export default scene;
