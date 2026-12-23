import { Vector3 } from "three";
import { Aircrew, between, type Limbs, sprinting, standing } from "./aircrew";
import { scatter, type Spot } from "./armor";
import { belfry } from "./belfry";
import { Convoy, katyusha, RAIL, rocket } from "./convoy";
import { person } from "./crew";
import { Crowd } from "./crowd";
import type { Mood } from "./env";
import { Fx, type Window } from "./fx";
import { Armour, muzzleOf, type Pose, spotOn, vehicle } from "./kursk-armor";
import { Field, swell } from "./kursk-field";
import {
  crown,
  glasses,
  guardsman,
  held,
  pot,
  riding,
  tanker,
  watching,
} from "./kursk-men";
import {
  BOMBLETS,
  B,
  BRAKER,
  C,
  CHARGE,
  COLUMN,
  D,
  DAWN,
  DITCH,
  type Drive,
  DUEL,
  E,
  EAST,
  EDGE,
  F,
  FLANKERS,
  FLOORS,
  type Floor,
  G,
  GERMANS,
  H,
  HIT,
  HULKS,
  HUNTER,
  I,
  IL2,
  J,
  K,
  KILL,
  M,
  MELEE,
  type P3,
  pace,
  PASSERS,
  PLOTS,
  PLUNGE,
  plotOf,
  poseOf,
  PREY,
  PYRE,
  RAID,
  REAR,
  RIDE,
  rolled,
  ROW,
  SALVO,
  seat,
  shots,
  SOVIETS,
  STEEL,
  STORM,
  STRUCK,
  TIGER,
  TIGER_FIRES,
  TODAY,
  TURNERS,
  VICTIM,
  WATCH,
  WRECKS,
} from "./kursk-plan";
import { plainMesh, Flight } from "./planes";
import { copse } from "./rhine";
import { type CineDef, fixed } from "./scene";
import { frameShot, noise, ramp, shotIndex } from "./shots";
import { shturmovik } from "./shturmovik";
import { Rain } from "./storm";

const SMOKE = 0;
const GLOW = 2;
const STREAK = 4;
const DUST = 2.72;
const TAU = Math.PI * 2;

const FIRST_LIGHT: Mood = {
  azimuth: 292,
  elevation: 12,
  sun: 0xffcf9a,
  sunPower: 3.5,
  zenith: 0x5a7cab,
  horizon: 0xdcc9ab,
  ground: 0x74643f,
  haze: 2.2,
  hazeHeight: 0.022,
};
const MORNING: Mood = {
  azimuth: 288,
  elevation: 27,
  sun: 0xffe4bd,
  sunPower: 3.5,
  zenith: 0x4c76aa,
  horizon: 0xcdc7b4,
  ground: 0x7a6943,
  haze: 0.55,
  hazeHeight: 0.09,
};
const SIDE_SUN: Mood = { ...MORNING, azimuth: 222, elevation: 24 };
const DUSTY: Mood = {
  ...MORNING,
  azimuth: 300,
  elevation: 32,
  horizon: 0xcfc0a0,
  haze: 0.95,
  hazeHeight: 0.07,
};
const RAINY: Mood = {
  azimuth: 226,
  elevation: 30,
  sun: 0xdcdcd4,
  sunPower: 2.1,
  zenith: 0x5c6064,
  horizon: 0x9b9d9a,
  ground: 0x5c5442,
  haze: 1.5,
  hazeHeight: 0.3,
};
const SUMMER: Mood = {
  azimuth: 214,
  elevation: 38,
  sun: 0xffeed4,
  sunPower: 3.5,
  zenith: 0x2f68b2,
  horizon: 0xb7cedd,
  ground: 0x75703f,
  haze: 0.12,
  hazeHeight: 0.5,
};

const MOODS: Record<number, [mood: Mood, exposure: number, ambient: number]> = {
  [DAWN]: [FIRST_LIGHT, 1.5, 1.7],
  [WATCH]: [{ ...FIRST_LIGHT, azimuth: 214, elevation: 17 }, 1.65, 1.8],
  [SALVO]: [{ ...MORNING, azimuth: 212, elevation: 21 }, 1.45, 1.6],
  [STEEL]: [MORNING, 1.45, 1.7],
  [RIDE]: [SIDE_SUN, 1.4, 1.6],
  [TIGER]: [{ ...DUSTY, azimuth: 232 }, 1.4, 1.6],
  [HIT]: [{ ...DUSTY, azimuth: 246 }, 1.42, 1.6],
  [IL2]: [{ ...DUSTY, azimuth: 40 }, 1.45, 1.8],
  [MELEE]: [DUSTY, 1.45, 1.7],
  [DUEL]: [{ ...DUSTY, azimuth: 236, elevation: 34 }, 1.42, 1.6],
  [DITCH]: [{ ...DUSTY, azimuth: 205, elevation: 36 }, 1.42, 1.7],
  [STORM]: [RAINY, 2.1, 2.6],
  [TODAY]: [SUMMER, 1.35, 1.6],
};

const CRASH = DITCH + 2.74;

const RINGS: Record<number, [wheat: number, sun: number, weed: number]> = {
  [DAWN]: [1, 0, 1],
  [WATCH]: [0, 3, 3],
  [SALVO]: [2, 3, 0],
  [STEEL]: [0, 3, 0],
  [RIDE]: [0, 3, 0],
  [TIGER]: [3, 0, 0],
  [HIT]: [0, 2, 0],
  [IL2]: [0, 0, 1],
  [MELEE]: [1, 2, 3],
  [DUEL]: [1, 2, 0],
  [DITCH]: [0, 3, 0],
  [STORM]: [0, 3, 0],
  [TODAY]: [1, 0, 0],
};

const wrap = (a: number) => a - TAU * Math.round(a / TAU);
const bearing = (pose: Pose, x: number, z: number) =>
  wrap(Math.atan2(x - pose.x, z - pose.z) - pose.yaw);
const after = (t: number, at: number, k: number) =>
  t < at ? 0 : Math.exp(-(t - at) / k);
const kick = (t: number, at: number) =>
  t < at ? 0 : 0.42 * ramp(at, at + 0.05, t) * (1 - ramp(at + 0.12, at + 1, t));

const HERO = 6;
const SCAN = -0.6;
const TRUCKS = 5;
const TILT = RAIL.tilt;
const RAILS = Array.from({ length: 16 }, (_, k) => ({
  x: ((k % 8) - 3.5) * 0.24,
  up: k < 8 ? 0.15 : -0.15,
}));
const truckAt = (i: number): [number, number] => [
  B.x - 0.001 + 0.0011 * (noise(i * 3.3) - 0.5),
  B.z + 0.0005 - i * 0.0125,
];
const launch = (i: number, k: number) =>
  SALVO +
  0.45 +
  [0, 0.7, 0.35, 1.05, 0.5][i]! +
  k * 0.235 +
  (k ? 0.12 * (noise(i * 3.7 + k * 5.1) - 0.5) : 0);
const flown = (age: number) =>
  age <= 0
    ? 0
    : age < 0.8
      ? 0.5 * 0.36 * age * age
      : 0.1152 + 0.288 * (age - 0.8);
function rocketAt(i: number, k: number, t: number): P3 {
  const { x, up } = RAILS[k]!;
  const s = flown(t - launch(i, k));
  const [tx, tz] = truckAt(i);
  const floor = FLOORS[1]!(tx, tz);
  const turn = (noise(i * 17 + k * 3) - 0.5) * 0.06;
  return [
    tx +
      (RAIL.z - up * Math.sin(TILT) + 0.5 * Math.cos(TILT)) * M +
      s * Math.cos(TILT),
    floor +
      (RAIL.y + up * Math.cos(TILT) + 0.5 * Math.sin(TILT)) * M +
      s * (Math.sin(TILT) + (noise(k * 5 + i) - 0.5) * 0.04),
    tz - x * M - s * turn,
  ];
}

interface Round {
  by: Drive;
  foe: Drive;
  at: number;
  land: number;
  hit: boolean;
}
const nearest = (
  of: Drive,
  foes: readonly Drive[],
  t: number,
  skew: number
) => {
  const [x, z] = of.route.at(rolled(of, t));
  return [...foes]
    .map((foe) => {
      const [fx, fz] = foe.route.at(rolled(foe, t));
      return { foe, d: Math.hypot(fx - x, (fz - z) * 1.6) };
    })
    .sort((a, b) => a.d - b.d)[skew]!;
};
const ROUNDS: Round[] = [
  ...SOVIETS.map((by, i) => [by, GERMANS, i] as const),
  ...GERMANS.map((by, i) => [by, SOVIETS, i + 60] as const),
]
  .flatMap(([by, foes, i]) => {
    const at = MELEE + 0.35 + 5.6 * noise(i * 4.9 + 0.4);
    const { foe, d } = nearest(by, foes, at, noise(i * 2.2) > 0.6 ? 1 : 0);
    return noise(i * 9.7) > 0.32
      ? [{ by, foe, at, land: at + d / 0.7, hit: noise(i * 6.3) > 0.5 }]
      : [];
  })
  .sort((a, b) => a.at - b.at);
const LOST = ROUNDS.filter((r) => r.hit && r.at < MELEE + 4.4)
  .filter(({ foe }, i, all) => all.findIndex((r) => r.foe === foe) === i)
  .slice(0, 4);

const RIDERS: P3[] = [
  [0.98, 0.83, -0.5],
  [-0.98, 0.83, -0.55],
  [0.98, 0.83, -1.12],
  [-0.98, 0.83, -1.15],
  [0.98, 0.83, -1.74],
  [-0.98, 0.83, -1.76],
];

type Cue = CineDef["cues"][number];
type Extra = Omit<Partial<Cue>, "at" | "kind" | "level">;
const cue = (
  at: number,
  kind: Cue["kind"],
  level: number,
  extra: Extra = {}
): Cue => ({ at, kind, level, ...extra });
const bed = (
  from: number,
  to: number,
  kind: Cue["kind"],
  level: number,
  extra: Extra = {}
) =>
  cue(Math.max(0, from - 0.2), kind, level, {
    length: to - Math.max(0, from - 0.2) + 0.12,
    fade: [0.2, 0.25],
    ...extra,
  });
const GUNS = ["gun-b", "gun-d", "gun-c", "gun-e", "gun"] as const;
const earth = (
  at: number,
  level: number,
  distance: number,
  rate = 1
): Cue[] => [
  cue(at, "blast", level, { length: 0.7, distance, rate, fade: [0, 0.5] }),
  cue(at + 0.12, "clods", level * 0.7, {
    length: 1.3,
    distance: distance * 0.6,
    rate,
    fade: [0, 0.6],
  }),
];

const TAKES: [Cue["kind"], number][] = [
  ["rocket", 0],
  ["rocket-b", 1],
  ["rocket", 2],
  ["rocket-b", 0],
  ["rocket-b", 3],
  ["rocket", 1],
  ["rocket-b", 2],
  ["rocket", 3],
  ["rocket-b", 1],
  ["rocket", 0],
  ["rocket-b", 0],
];

const cues: CineDef["cues"] = [
  bed(DAWN, WATCH, "larks", 0.85, { fade: [0.4, 0.3] }),
  bed(DAWN, WATCH, "wheat", 0.35, { offset: 3 }),
  bed(1.6, WATCH, "diesel", 0.3, { distance: 1.3, fade: [1.6, 0.25] }),
  bed(WATCH, SALVO, "diesel", 0.62),
  bed(WATCH, SALVO, "wheat", 0.3, { offset: 8 }),
  cue(6.6, "far", 0.3, { length: 2, distance: 1.5, fade: [0, 1.2] }),
  bed(SALVO, STEEL, "wheat", 0.3, { offset: 1 }),
  ...RAILS.map((_, k) => {
    const at = launch(0, k);
    const [kind, take] = TAKES[k % TAKES.length]!;
    return cue(at, kind, k ? 0.42 + 0.34 * noise(k * 7) : 0.9, {
      length: Math.min(0.75 + 0.45 * noise(k * 9), STEEL + 0.2 - at),
      offset: 1.3 * take,
      pan: -0.35 + 0.3 * noise(k * 3),
      rate: 0.84 + 0.34 * noise(k * 5.7),
      fade: [0.002, 0.25],
    });
  }),
  ...[1, 2, 3, 4].flatMap((truck) =>
    [0, 4, 8, 12].map((k, i) => {
      const at = launch(truck, k);
      const [kind, take] = TAKES[(truck * 3 + i * 5 + 1) % TAKES.length]!;
      return cue(at, kind, 0.2 - truck * 0.025, {
        length: Math.min(0.7 + 0.4 * noise(truck * 5 + k), STEEL + 0.2 - at),
        offset: 1.3 * take,
        distance: 0.9 + truck * 0.25,
        pan: 0.05 + truck * 0.06,
        rate: 0.72 + 0.26 * noise(truck * 11 + k),
        fade: [0.002, 0.3],
      });
    })
  ),
  bed(STEEL, RIDE, "t34", 0.26, { distance: 0.75, fade: [0.2, 0.2] }),
  cue(STEEL + 0.3, "t34-pass", 0.62, { pan: 0.25 }),
  cue(STEEL + 1.3, "gun-b", 0.5, { distance: 0.5, pan: -0.2 }),
  cue(STEEL + 2.35, "gun", 1, { pan: 0.1 }),
  cue(STEEL + 2.35, "snap", 0.4),
  cue(STEEL + 3.3, "gun-d", 0.55, { distance: 0.45, pan: 0.3 }),
  cue(STEEL + 4.3, "gun-c", 0.6, { distance: 0.45, pan: 0.2 }),
  ...earth(STEEL + 0.9, 0.42, 0.6),
  ...earth(STEEL + 2.75, 0.4, 0.7, 1.12),
  ...earth(STEEL + 3.9, 0.45, 0.55, 0.9),
  bed(RIDE, TIGER, "t34", 0.95, { offset: 4 }),
  ...earth(RIDE + 0.9, 0.46, 0.5, 1.05),
  ...earth(RIDE + 2.5, 0.5, 0.45, 0.94),
  ...earth(RIDE + 3.6, 0.42, 0.6, 1.16),
  bed(TIGER, HIT, "wheat", 0.55, { offset: 6 }),
  bed(TIGER, HIT, "diesel", 0.34, { rate: 0.72, offset: 2 }),
  cue(TIGER_FIRES, "gun", 1, { rate: 0.88 }),
  cue(TIGER_FIRES, "snap", 0.6),
  cue(TIGER_FIRES + 0.12, "far", 0.5, {
    length: 2,
    distance: 0.5,
    fade: [0, 1.4],
  }),
  cue(28.7, "gun-c", 0.5, { distance: 0.6, pan: -0.3 }),
  bed(HIT, STRUCK + 0.1, "t34", 0.6, { distance: 0.35, offset: 1 }),
  bed(STRUCK + 0.3, IL2, "t34", 0.26, { distance: 1, offset: 5 }),
  cue(HIT + 0.75, "gun-d", 0.55, { distance: 0.4, pan: -0.3 }),
  cue(STRUCK, "plate", 0.62),
  cue(STRUCK + 0.02, "blast", 0.55, {
    length: 0.6,
    distance: 0.2,
    fade: [0, 0.45],
  }),
  bed(STRUCK + 1, IL2, "fire", 0.85, { fade: [0.5, 0.25], pan: -0.2 }),
  cue(STRUCK + 0.85, "grass", 0.8, { length: 2.9, pan: 0.2, fade: [0, 0.5] }),
  cue(HIT + 2.55, "gun-b", 0.5, { distance: 0.5, pan: -0.4 }),
  cue(HIT + 3.5, "gun-c", 0.5, { distance: 0.5, pan: 0.2 }),
  cue(HIT + 4.55, "gun-d", 0.55, { distance: 0.45, pan: 0.4, rate: 1.06 }),
  ...earth(HIT + 0.35, 0.4, 0.6),
  ...earth(HIT + 2.15, 0.5, 0.35, 1.1),
  ...earth(HIT + 3.2, 0.46, 0.45, 0.92),
  bed(IL2, MELEE, "tracks", 0.3, { distance: 0.6 }),
  bed(IL2, MELEE, "wheat", 0.25, { offset: 10 }),
  ...RAID.map(({ over }, i) =>
    cue(over - 1.5, "sturm", [0.44, 0.25, 0.27, 0.44, 0.32][i]!, {
      rate: [1, 1.07, 0.94, 1.03, 0.97][i]!,
      pan: [0.2, 0.5, -0.4, 0.4, -0.3][i]!,
      length: Math.min(3.1, MELEE + 0.15 - over + 1.5),
      fade: [0, 1.2],
    })
  ),
  cue(IL2 + 0.5, "mg-nose", 0.42, { distance: 0.5 }),
  cue(IL2 + 0.95, "mg-nose", 0.34, { distance: 0.6, rate: 1.1 }),
  cue(IL2 + 2.7, "mg-nose", 0.5, { distance: 0.35, rate: 0.94 }),
  cue(RAID[0]!.over - 1.43, "carpet", 0.5, { pan: -0.15 }),
  cue(RAID[1]!.over - 1.43, "carpet", 0.29, {
    pan: 0.3,
    rate: 1.08,
    distance: 0.3,
  }),
  cue(RAID[2]!.over - 1.43, "carpet", 0.33, {
    pan: -0.4,
    rate: 0.93,
    distance: 0.25,
  }),
  bed(IL2 + 2.2, MELEE, "fire", 0.4, { distance: 0.4, fade: [0.8, 0.25] }),
  bed(MELEE, DUEL, "t34", 0.36, { distance: 0.8, offset: 7 }),
  bed(MELEE, DUEL, "tracks", 0.26, { distance: 0.9, offset: 3 }),
  bed(MELEE, DUEL, "fire", 0.22, { distance: 0.8, offset: 6 }),
  ...ROUNDS.flatMap((r, i): Cue[] => {
    const [x, z] = r.by.route.at(rolled(r.by, r.at));
    const near = 1 - ramp(0.03, 0.15, Math.hypot(x - G.x, z - G.z - 0.045));
    const spot = {
      distance: 0.75 - 0.45 * near,
      pan: Math.max(-0.7, Math.min(0.7, (x - G.x) / 0.06)),
    };
    return [
      cue(r.at, GUNS[i % 4]!, 0.17 + 0.27 * near, {
        ...spot,
        rate: 0.92 + 0.2 * noise(i * 3.3),
        length: 1.1,
        fade: [0, 0.6],
      }),
      r.hit
        ? cue(r.land, "armor", 0.2 + 0.2 * near, spot)
        : cue(r.land + 0.08, "clods", 0.2 + 0.25 * near, {
            ...spot,
            length: 1,
            fade: [0, 0.5],
          }),
    ];
  }),
  bed(DUEL, DUEL + 1.05, "t34-duel", 0.36, { offset: 0, fade: [0.2, 0.2] }),
  bed(DUEL + 1.35, KILL - 0.4, "t34-duel", 0.8, {
    offset: 1.6,
    fade: [0.7, 0.7],
  }),
  bed(KILL - 0.9, DITCH, "diesel", 0.36, { fade: [0.5, 0.25] }),
  cue(DUEL + 1.05, "gun", 1, { distance: 0.12, rate: 0.9, pan: -0.3 }),
  cue(DUEL + 1.2, "far", 0.35, { length: 1.8, distance: 0.7, fade: [0, 1.2] }),
  cue(KILL, "gun", 1.2, { rate: 1.05, pan: 0.2, length: 0.5, fade: [0, 0.32] }),
  cue(KILL + 0.05, "armor", 1.1, { pan: -0.2, length: 0.45, fade: [0, 0.32] }),
  cue(KILL + 0.42, "cookoff", 0.85, { length: 1.8, fade: [0, 1.1], pan: -0.2 }),
  cue(KILL + 0.5, "rend", 0.4, { pan: -0.2 }),
  bed(KILL + 0.7, DITCH, "fire", 0.7, { fade: [0.4, 0.25], pan: -0.2 }),
  bed(DITCH, CRASH - 0.15, "t34-duel", 0.5, { offset: 6.2, fade: [0.2, 0.3] }),
  bed(DITCH, STORM, "wheat", 0.25, { offset: 4 }),
  ...earth(DITCH + 0.8, 0.45, 0.55),
  ...earth(DITCH + 1.7, 0.45, 0.5, 1.1),
  cue(CRASH, "ditch", 0.82),
  cue(CRASH + 0.35, "skid", 0.4, { length: 0.8, fade: [0, 0.4], pan: 0.2 }),
  ...earth(DITCH + 3.5, 0.3, 0.8, 0.9),
  bed(CRASH + 0.7, STORM, "diesel", 0.4, { fade: [0.3, 0.3], rate: 0.86 }),
  bed(STORM, TODAY, "rain", 0.75),
  bed(STORM, TODAY, "wind", 0.2, { offset: 5 }),
  bed(STORM, TODAY, "tin-rain", 0.16, { offset: 1 }),
  cue(58.5, "thunder", 0.5, { distance: 0.7 }),
  cue(59.6, "canopy", 0.12, { length: 1, fade: [0, 0.5] }),
  bed(TODAY, 71.4, "larks", 0.42, { offset: 7, fade: [0.3, 2.6] }),
  bed(TODAY, 71.4, "wheat", 0.4, { offset: 2, fade: [0.3, 2.4] }),
  cue(TODAY + 1.3, "zvon", 1, { distance: 0.2 }),
];

const scene: CineDef = {
  heavy: KILL,
  shots,
  labels: [
    {
      text: { en: "Prokhorovka", es: "Projorovka" },
      from: 2.6,
      to: 5.2,
      at: fixed(-0.255, 0.0155, 0.557),
    },
    {
      text: { en: "Bell tower, 59 m", es: "Campanario, 59 m" },
      from: TODAY + 1.2,
      to: TODAY + 5,
      at: fixed(K.x, 0.0568, K.z - 0.112),
    },
  ],
  cues,
  async build(stage) {
    const { env, mobile } = stage;
    const field = new Field(stage, mobile ? 170 : 230);
    for (const plot of PLOTS) {
      field.add(plot);
      await stage.breathe();
    }
    scene.floor = (x, z, t) =>
      FLOORS[plotOf(shots[shotIndex(shots, t)]!.at)]!(x, z);

    const t34 = new Armour(stage, vehicle("t34"), [12, 34]);
    await stage.breathe();
    const tigers = new Armour(stage, vehicle("tiger"), [1, 1]);
    await stage.breathe();
    const panzers = new Armour(stage, vehicle("panzer"), [7, 16]);
    await stage.breathe();
    const crew = new Aircrew(stage, tanker(), 14);
    await stage.breathe();
    const men = new Aircrew(stage, guardsman(1), 14);
    await stage.breathe();
    const far = new Aircrew(stage, guardsman(0.55), 70);
    await stage.breathe();
    const mourner = new Aircrew(stage, guardsman(1, false), 1);
    const shell = plainMesh(stage, pot());
    const lens = plainMesh(stage, glasses());
    stage.scene.add(shell, lens);
    const trucks = new Convoy(stage, katyusha(), TRUCKS, { frost: 0 });
    const rockets = new Convoy(stage, rocket(), TRUCKS * 16, { frost: 0 });
    await stage.breathe();
    const planes = new Flight(stage, shturmovik(), 5);
    await stage.breathe();
    const tower = belfry(stage);
    const towerAt: P3 = [K.x, 0, K.z - 0.112];
    towerAt[1] = FLOORS[10]!(towerAt[0], towerAt[2]) - 0.0001;
    tower.position.set(...towerAt);
    const folk = [
      { shirt: 0x9a3f33, trousers: 0x2c3a52, hair: 0x4a3424 },
      { shirt: 0xd9d4c6, trousers: 0x5a5648, hair: 0x2c2118 },
      { shirt: 0x3f6480, trousers: 0x3a3330, skirt: true, hair: 0x9a8f80 },
      { shirt: 0x6d7f4c, trousers: 0x33363a, hair: 0x5b4028 },
    ].map((kit) => new Crowd(stage, person(kit), 5));
    await stage.breathe();
    const rain = new Rain(stage, mobile ? 2600 : 5200);

    const groves: Spot[][] = [[], []];
    for (let i = 0; i < 900; i++) {
      const belt = i % 9;
      const u = noise(i * 1.7 + 0.3);
      const across = belt % 2;
      const at = -1.75 + belt * 0.46;
      const x = across ? at + 0.02 * noise(i * 3.1) : -2.2 + 4.4 * u;
      const z = across ? -1.8 + 3.6 * u : at + 0.02 * noise(i * 3.1);
      if (PLOTS.some((p) => Math.hypot(p.x - x, p.z - z) < 0.27)) continue;
      if (noise(Math.floor(u * 14) + belt * 7.7) > 0.62) continue;
      groves[i % 2]!.push([
        x,
        swell(x, z) - 0.0004,
        z,
        noise(i * 2.1) * TAU,
        0.7 + 0.5 * noise(i * 4.7),
        0.5 + 0.35 * noise(i * 5.9),
      ]);
    }
    groves.forEach((spots, k) =>
      scatter(stage, copse(k + 1, true), spots, false)
    );
    await stage.breathe();

    const fx = new Fx(stage, mobile ? 1500 : 2800);
    let salt = 0;
    const roll = () => noise((salt += 1.61));
    const either = (r: number) => (roll() - 0.5) * 2 * r;
    const span = (from: number, to: number): Window => [from, to];

    const dust = (
      d: Drive,
      floor: Floor,
      [from, to]: Window,
      { every = 0.11, size = 1, alpha = 0.34, lead = 3 } = {}
    ) => {
      for (let t = from - lead; t < to; t += every * (0.8 + 0.4 * roll())) {
        const [v] = pace(d, t);
        if (v < 1) continue;
        const [x, z, yaw] = d.route.at(rolled(d, t) - 0.0028);
        const side = roll() < 0.5 ? 1 : -1;
        const px = x + Math.cos(yaw) * side * 0.0012;
        const pz = z - Math.sin(yaw) * side * 0.0012;
        fx.add({
          kind: SMOKE,
          birth: t,
          life: 2.2 + 1.6 * roll(),
          x: px,
          y: floor(px, pz) + 0.0004,
          z: pz,
          vx: Math.sin(yaw) * v * 0.3 * M + either(0.0008),
          vy: (0.0009 + 0.0012 * roll()) * Math.min(1, v / 8),
          vz: Math.cos(yaw) * v * 0.3 * M + either(0.0008),
          drag: 1.3,
          rise: 0.0002,
          size: 0.0008 * size,
          grow: (0.0024 + 0.0016 * roll()) * size,
          tone: DUST + 0.16 * roll(),
          alpha: alpha * Math.min(1, v / 7),
          from,
          to,
        });
      }
    };
    const breath = (
      d: Drive,
      floor: Floor,
      [from, to]: Window,
      every = 0.3,
      dense = 0.4
    ) => {
      for (let t = from - 2.5; t < to; t += every * (0.6 + 0.8 * roll())) {
        const [x, y, z] = spotOn(poseOf(d, floor, t), [
          roll() < 0.5 ? 0.5 : -0.5,
          1.1,
          -3.05,
        ]);
        const yaw = d.route.at(rolled(d, t))[2];
        fx.add({
          kind: SMOKE,
          birth: t,
          life: 1.7 + 1.1 * roll(),
          x,
          y,
          z,
          vx: -Math.sin(yaw) * 0.0022 + either(0.0003),
          vy: 0.0006,
          vz: -Math.cos(yaw) * 0.0022 + either(0.0003),
          drag: 1.6,
          rise: 0.0009,
          size: 0.0002,
          grow: 0.0017,
          tone: 0.3,
          alpha: dense,
          from,
          to,
        });
      }
    };
    const burn = (
      place: (t: number) => P3,
      born: number,
      [from, to]: Window,
      s = 1,
      { smoke = 1, flame = 1, high = 1 } = {}
    ) => {
      for (
        let t = Math.max(born, from - 9);
        t < to;
        t += (0.12 / smoke) * (0.7 + 0.6 * roll())
      ) {
        const [x, y, z] = place(t);
        const grown = Math.min(1, 0.35 + (t - born) * 0.4);
        fx.add({
          kind: SMOKE,
          birth: t,
          life: (6 + 3 * roll()) * high,
          x: x + either(0.0006 * s),
          y: y + 0.0004 * s,
          z: z + either(0.0006 * s),
          vx: either(0.0005),
          vy: 0.0034 * Math.sqrt(s),
          vz: either(0.0005),
          drag: 0.4,
          rise: 0.0024 * high,
          size: 0.0009 * s * grown,
          grow: 0.0066 * s * grown,
          heat: 0.55 * flame,
          cool: 0.4,
          tone: 0.03 + 0.05 * roll(),
          alpha: 0.86,
          from,
          to,
        });
      }
      if (flame <= 0) return;
      for (
        let t = Math.max(born, from - 1.2);
        t < to;
        t += (0.055 / flame) * (0.7 + 0.6 * roll())
      ) {
        const [x, y, z] = place(t);
        const grown = Math.min(1, 0.4 + (t - born) * 0.6);
        fx.add({
          kind: SMOKE,
          birth: t,
          life: 0.45 + 0.4 * roll(),
          x: x + either(0.0007 * s),
          y,
          z: z + either(0.0007 * s),
          vx: either(0.0004),
          vy: (0.0018 + 0.0022 * roll()) * Math.sqrt(s),
          vz: either(0.0004),
          drag: 0.6,
          size: 0.0006 * s * grown,
          grow: 0.0004 * s * grown,
          heat: 1,
          cool: 0.7,
          tone: 0.03,
          alpha: 0.88,
          from,
          to,
        });
      }
    };
    const fire = (
      at: number,
      [x, y, z]: P3,
      [dx, dy, dz]: P3,
      ground: number,
      s: number,
      [from, to]: Window,
      rich = 1,
      veil = 1
    ) => {
      fx.add({
        kind: GLOW,
        birth: at,
        life: 0.11,
        x: x + dx * 0.0009 * s,
        y: y + dy * 0.0009 * s,
        z: z + dz * 0.0009 * s,
        size: 0.0052 * s,
        grow: 0.0012 * s,
        heat: 0.74,
        cool: 0.6,
        alpha: 0.16 * veil,
        from,
        to,
      });
      fx.add({
        kind: GLOW,
        birth: at,
        life: 0.08,
        x: x + dx * 0.0005 * s,
        y: y + dy * 0.0005 * s,
        z: z + dz * 0.0005 * s,
        size: 0.0013 * s,
        grow: 0.0004 * s,
        heat: 0.95,
        cool: 0.5,
        alpha: 0.8,
        from,
        to,
      });
      const jets = Math.round(18 * rich);
      for (let i = 0; i < jets; i++) {
        const u = i / jets;
        const out = 0.05 * (1 - 0.85 * u) * s;
        fx.add({
          kind: SMOKE,
          birth: at + 0.03 * roll(),
          life: 1.1 + 1.5 * roll(),
          x: x + dx * 0.0004,
          y: y + dy * 0.0004,
          z: z + dz * 0.0004,
          vx: dx * out + either(0.006 * s),
          vy: dy * out + either(0.004 * s),
          vz: dz * out + either(0.006 * s),
          drag: 8,
          rise: 0.0004,
          size: 0.0004 * s,
          grow: (0.0016 + 0.0016 * roll()) * s,
          heat: u < 0.4 ? 1 : 0,
          cool: 0.09,
          tone: 0.42 + 0.2 * roll(),
          alpha: 0.52 * veil,
          from,
          to,
        });
      }
      for (let i = 0; i < 16 * rich; i++) {
        const a = roll() * TAU;
        const v = (0.008 + 0.016 * roll()) * s;
        fx.add({
          kind: SMOKE,
          birth: at + 0.03 + 0.06 * roll(),
          life: 1.6 + 1.5 * roll(),
          x: x + dx * 0.001 + Math.cos(a) * 0.0006,
          y: ground + 0.0002,
          z: z + dz * 0.001 + Math.sin(a) * 0.0006,
          vx: Math.cos(a) * v + dx * 0.006,
          vy: 0.001 + 0.001 * roll(),
          vz: Math.sin(a) * v + dz * 0.006,
          drag: 4.5,
          size: 0.0006 * s,
          grow: 0.0022 * s,
          tone: DUST + 0.1 * roll(),
          alpha: 0.4 * veil,
          from,
          to,
        });
      }
    };
    const strike = (
      at: number,
      [x, y, z]: P3,
      s: number,
      window: Window,
      sparks = 26,
      veil = 1
    ) => {
      const [from, to] = window;
      fx.add({
        kind: GLOW,
        birth: at,
        life: 0.13,
        x,
        y,
        z,
        size: 0.0044 * s,
        grow: 0.0014 * s,
        heat: 0.8,
        cool: 0.5,
        alpha: 0.32,
        from,
        to,
      });
      for (let i = 0; i < sparks; i++) {
        const a = roll() * TAU;
        const v = (0.008 + 0.02 * roll()) * Math.sqrt(s);
        fx.add({
          kind: STREAK,
          birth: at + 0.03 * roll(),
          life: 0.22 + 0.36 * roll() ** 2,
          x,
          y,
          z,
          vx: Math.cos(a) * v,
          vy: v * (0.7 * roll() - 0.05),
          vz: Math.sin(a) * v,
          drag: 2.6,
          fall: 1.6,
          drift: 0,
          size: 0.0000025 + 0.000004 * roll(),
          grow: 0,
          heat: 0.66,
          cool: 0.7,
          from,
          to,
        });
      }
      for (let i = 0; i < 14 * veil; i++)
        fx.add({
          kind: SMOKE,
          birth: at + 0.05 * roll(),
          life: 1.3 + 1.6 * roll(),
          x,
          y,
          z,
          vx: either(0.012 * s),
          vy: 0.004 * roll() * s,
          vz: either(0.012 * s),
          drag: 5,
          rise: 0.0012,
          size: 0.0005 * s,
          grow: 0.0024 * s,
          heat: i < 6 ? 0.9 : 0,
          cool: 0.16,
          tone: 0.1 + 0.16 * roll(),
          alpha: 0.74,
          from,
          to,
        });
    };
    const crumbs = (
      at: number,
      [x, y, z]: P3,
      s: number,
      count: number,
      [from, to]: Window
    ) => {
      for (let i = 0; i < count; i++) {
        const a = roll() * TAU;
        const v = (0.002 + 0.006 * roll()) * s;
        fx.add({
          kind: 3,
          birth: at,
          life: 1.6 + 1.2 * roll(),
          x,
          y: y + 0.0003,
          z,
          vx: Math.cos(a) * v,
          vy: (0.006 + 0.009 * roll()) * Math.sqrt(s),
          vz: Math.sin(a) * v,
          drag: 0.3,
          fall: 1,
          drift: 0,
          size: 0.00003 + 0.00006 * roll() ** 2,
          grow: 0,
          from,
          to,
        });
      }
    };
    const clod = (at: number, [x, y, z]: P3, s: number, window: Window) => {
      const [from, to] = window;
      fx.add({
        kind: GLOW,
        birth: at,
        life: 0.1,
        x,
        y: y + 0.0004,
        z,
        size: 0.0034 * s,
        grow: 0.001,
        heat: 0.75,
        cool: 0.4,
        alpha: 0.3,
        from,
        to,
      });
      for (let i = 0; i < 15; i++) {
        const a = roll() * TAU;
        const lift = roll();
        fx.add({
          kind: SMOKE,
          birth: at + 0.04 * roll(),
          life: 1.6 + 1.8 * roll(),
          x,
          y: y + 0.0002,
          z,
          vx: Math.cos(a) * 0.007 * (1.1 - lift) * s,
          vy: (0.004 + 0.02 * lift) * s,
          vz: Math.sin(a) * 0.007 * (1.1 - lift) * s,
          drag: 2.6,
          fall: 0.35,
          size: 0.0007 * s,
          grow: (0.0022 + 0.0018 * roll()) * s,
          heat: i < 4 ? 0.7 : 0,
          cool: 0.12,
          tone: 2.2 + 0.4 * roll(),
          alpha: 0.72,
          from,
          to,
        });
      }
      crumbs(at, [x, y, z], s, 14, window);
    };
    const rattle = (
      at: number,
      from: P3,
      to: P3,
      window: Window,
      count = 6,
      size = 0.00006
    ) => {
      const far3 = Math.hypot(
        to[0] - from[0],
        to[1] - from[1],
        to[2] - from[2]
      );
      for (let i = 0; i < count; i++)
        fx.tracer(
          at + i * 0.085,
          from,
          [
            to[0] + either(far3 * 0.02),
            to[1] + either(far3 * 0.008),
            to[2] + either(far3 * 0.02),
          ],
          0.5,
          window,
          { life: far3 / 0.46, size }
        );
    };

    const dawn = span(DAWN, WATCH);
    const watch = span(WATCH, SALVO);
    for (const [i, d] of ROW.entries()) {
      breath(d, FLOORS[0]!, dawn, 0.34, 0.26);
      if (i > 2 && i < 10) breath(d, FLOORS[0]!, watch, 0.26, 0.2);
    }
    for (const d of REAR) breath(d, FLOORS[0]!, dawn, 0.5, 0.3);
    await stage.breathe();

    const salvo = span(SALVO, STEEL);
    for (let i = 0; i < TRUCKS; i++)
      for (let k = 0; k < 16; k++) {
        const at = launch(i, k);
        if (at > STEEL) continue;
        const [x, y, z] = rocketAt(i, k, at);
        const step = i ? 0.06 : 0.035;
        for (let age = 0.02; age < 1.15; age += step) {
          const p = rocketAt(i, k, at + age);
          fx.add({
            kind: SMOKE,
            birth: at + age,
            life: 1.6 + 1.5 * roll(),
            x: p[0] - 0.0006,
            y: p[1] - 0.0002,
            z: p[2],
            vx: -0.004 * Math.max(0, 1 - age),
            vy: -0.0012 * Math.max(0, 1 - age),
            drag: 2,
            size: 0.00026,
            grow: 0.0009 + 0.0008 * roll(),
            heat: 0.9,
            cool: 0.07,
            tone: 0.78,
            alpha: 0.5,
            from: salvo[0],
            to: salvo[1],
          });
        }
        for (let n = 0; n < (i ? 2 : 4); n++)
          fx.add({
            kind: SMOKE,
            birth: at + 0.02 + 0.05 * roll(),
            life: 1.8 + 1.6 * roll(),
            x: x - 0.0028,
            y: y - 0.0013,
            z,
            vx: -0.011 - 0.01 * roll(),
            vy: 0.0006,
            vz: either(0.004),
            drag: 2.6,
            rise: 0.0003,
            size: 0.0006,
            grow: 0.0021,
            heat: n ? 0 : 0.8,
            cool: 0.08,
            tone: DUST,
            alpha: 0.24,
            from: salvo[0],
            to: salvo[1],
          });
        fx.add({
          kind: GLOW,
          birth: at,
          life: 0.22,
          x: x - 0.0009,
          y: y - 0.0003,
          z,
          size: 0.0022,
          grow: 0.001,
          heat: 1,
          cool: 0.5,
          alpha: 0.7,
          from: salvo[0],
          to: salvo[1],
        });
      }
    await stage.breathe();

    const steel = span(STEEL, RIDE);
    const ride = span(RIDE, TIGER);
    for (const [i, d] of CHARGE.entries()) {
      dust(d, FLOORS[2]!, steel, {
        every: i ? 0.11 : 0.09,
        size: i ? 1.1 : 0.7,
        alpha: i ? 0.3 : 0.17,
      });
      breath(d, FLOORS[2]!, steel, 0.4, 0.3);
      if (i !== 0)
        dust(d, FLOORS[2]!, ride, {
          every: i < 6 ? 0.06 : 0.12,
          size: i === 1 ? 0.75 : 1.1,
          alpha: i === 1 ? 0.3 : 0.36,
        });
    }
    breath(CHARGE[1]!, FLOORS[2]!, ride, 0.12, 0.3);
    const gunned = [
      [0, STEEL + 2.35],
      [2, STEEL + 3.3],
      [4, STEEL + 1.3],
      [3, STEEL + 4.3],
    ] as const;
    for (const [i, at] of gunned) {
      const pose = { ...poseOf(CHARGE[i]!, FLOORS[2]!, at), gun: 0.03 };
      const [p, v] = muzzleOf(t34.rig, pose, 0.2);
      fire(at, p, v, pose.y, 0.8, steel, 0.8);
    }
    for (const [at, x, z] of [
      [STEEL + 0.9, -0.022, -0.012],
      [STEEL + 2.75, -0.03, 0.003],
      [STEEL + 3.9, -0.004, -0.03],
      [RIDE + 0.9, 0.018, -0.03],
      [RIDE + 2.5, 0.046, -0.022],
      [RIDE + 3.6, 0.03, -0.04],
    ] as const)
      clod(
        at,
        [C.x + x, FLOORS[2]!(C.x + x, C.z + z), C.z + z],
        1.5,
        at < RIDE ? steel : ride
      );
    await stage.breathe();

    const tiger = span(TIGER, HIT);
    const tigerPose = (t: number): Pose => ({
      ...seat(FLOORS[3]!, D.x, D.z, -EAST),
      x: D.x,
      z: D.z,
      yaw: -EAST,
      turret:
        0.35 -
        0.85 * ramp(TIGER - 0.6, TIGER_FIRES - 0.35, t) +
        0.05 * ramp(28.2, 30, t),
      gun: 0.02 + 0.015 * Math.sin(t * 2) * ramp(TIGER_FIRES, TIGER, t),
      recoil: kick(t, TIGER_FIRES),
      dust: 0.55,
    });
    {
      const pose = tigerPose(TIGER_FIRES - 0.01);
      const [p, v] = muzzleOf(tigers.rig, pose, 0.1);
      fire(TIGER_FIRES, p, v, pose.y, 1.15, tiger, 0.9, 0.62);
      for (const side of [-1, 1])
        for (let i = 0; i < 9; i++)
          fx.add({
            kind: SMOKE,
            birth: TIGER_FIRES + 0.01 * i * 0.3,
            life: 0.9 + 1.2 * roll(),
            x: p[0],
            y: p[1],
            z: p[2],
            vx: -v[2] * side * (0.03 - 0.0026 * i) - v[0] * 0.006,
            vy: either(0.004),
            vz: v[0] * side * (0.03 - 0.0026 * i) - v[2] * 0.006,
            drag: 7,
            size: 0.0004,
            grow: 0.0022,
            heat: i < 5 ? 1 : 0,
            cool: 0.09,
            tone: 0.5,
            alpha: 0.3,
            from: tiger[0],
            to: tiger[1],
          });
      fx.tracer(
        TIGER_FIRES + 0.01,
        p,
        [p[0] + v[0], p[1] + v[1], p[2] + v[2]],
        0.8,
        tiger,
        { life: 0.6, size: 0.00006 }
      );
    }
    const pyre: Pose = {
      ...seat(FLOORS[3]!, PYRE.x, PYRE.z, PYRE.yaw),
      ...PYRE,
      turret: 0.5,
      gun: -0.07,
      burnt: 1,
    };
    for (const d of FLANKERS) dust(d, FLOORS[3]!, tiger, { every: 0.12 });
    const flank = { ...poseOf(FLANKERS[0]!, FLOORS[3]!, 28.7), turret: 0.12 };
    fire(28.7, ...muzzleOf(panzers.rig, flank, 0.1), flank.y, 0.9, tiger, 0.8);
    burn(() => spotOn(pyre, [0, 1.75, -1.5]), 0, tiger, 0.95, {
      flame: 1.5,
      high: 1.2,
    });
    await stage.breathe();

    const hit = span(HIT, IL2);
    const victim = (t: number): Pose => {
      const pose = poseOf(VICTIM, FLOORS[4]!, t);
      return {
        ...pose,
        turret: 0.1 - 0.35 * ramp(STRUCK, STRUCK + 1.2, t),
        gun: 0.02 - 0.08 * ramp(STRUCK + 0.2, STRUCK + 1.6, t),
        pitch: pose.pitch! + 0.03 * after(t, STRUCK, 0.16),
        burnt: 0.55 * ramp(STRUCK + 0.4, STRUCK + 4, t),
      };
    };
    const wound = spotOn(victim(STRUCK), [0.55, 1.45, 1.6]);
    fx.tracer(
      STRUCK - 0.2,
      [wound[0] + 0.15, wound[1] + 0.0009, wound[2] - 0.012],
      wound,
      0.78,
      hit,
      { life: 0.2, size: 0.00007 }
    );
    strike(STRUCK, wound, 1.15, hit, 46);
    burn((t) => spotOn(victim(t), [0, 1.35, -1.5]), STRUCK + 0.95, hit, 1.05, {
      flame: 1.4,
    });
    dust(VICTIM, FLOORS[4]!, hit, { every: 0.06, size: 0.9 });
    for (const d of PASSERS) dust(d, FLOORS[4]!, hit, { every: 0.08 });
    for (const [n, i, at] of [
      [0, 1, HIT + 0.75],
      [1, 0, HIT + 2.55],
      [2, 2, HIT + 3.5],
      [3, 1, HIT + 4.55],
    ] as const) {
      const pose = {
        ...poseOf(PASSERS[i]!, FLOORS[4]!, at),
        turret: 0.05 * n,
        gun: 0.02,
      };
      const [p, v] = muzzleOf(t34.rig, pose, 0.2);
      fire(at, p, v, pose.y, 0.85, hit, 0.8);
    }
    for (const [at, x, z] of [
      [HIT + 0.35, -0.012, -0.019],
      [HIT + 2.15, 0.009, -0.0085],
      [HIT + 3.2, -0.018, 0.003],
      [HIT + 4.1, 0.0125, -0.021],
    ] as const)
      clod(at, [E.x + x, FLOORS[4]!(E.x + x, E.z + z), E.z + z], 1.2, hit);
    await stage.breathe();

    const raid = span(IL2, MELEE);
    const deck = FLOORS[5]!(F.x, F.z);
    for (const { x, z, at } of BOMBLETS) {
      const y = FLOORS[5]!(x, z);
      const s = 0.75 + 0.5 * roll();
      clod(at, [x, y, z], s, raid);
      const fallen = Math.sqrt((2 * RAID[0]!.high) / 0.00981);
      for (const lag of [0, 0.04])
        fx.add({
          kind: 3,
          birth: at - fallen * 0.62,
          life: fallen * 0.62,
          x: x - RAID[0]!.speed * fallen * 0.62 - lag * 0.02,
          y: y + 0.00981 * 0.5 * (fallen ** 2 - (fallen * 0.38) ** 2),
          z,
          vx: RAID[0]!.speed,
          vy: -0.00981 * fallen * 0.38,
          vz: 0,
          drag: 0.0001,
          fall: 1,
          drift: 0,
          size: 0.0001,
          grow: 0,
          from: raid[0],
          to: raid[1],
        });
    }
    const caught = [
      [1, 0.75],
      [3, 1],
      [4, 0.8],
    ].map(([i, s]) => {
      const d = COLUMN[i!]!;
      const near = BOMBLETS.map((b) => {
        const [x, z] = d.route.at(rolled(d, b.at));
        return { at: b.at, d: Math.hypot(x - b.x, z - b.z) };
      }).sort((a, b) => a.d - b.d)[0]!;
      return { i: i!, s: s!, at: near.at };
    });
    const marching = (i: number, t: number): Pose => {
      const struck = caught.find((c) => c.i === i);
      const stop = struck
        ? { ...COLUMN[i]!, speed: [...COLUMN[i]!.speed] }
        : COLUMN[i]!;
      if (struck) {
        const v = stop.speed[0]![1];
        stop.speed = [
          [struck.at, v],
          [struck.at + 0.9, 0],
        ];
        stop.start = COLUMN[i]!.start! + v * (struck.at - IL2) * M;
      }
      const pose = poseOf(stop, FLOORS[5]!, t);
      return struck
        ? {
            ...pose,
            burnt: 0.6 * ramp(struck.at + 0.2, struck.at + 3, t),
            turret: 0.4 * ramp(struck.at, struck.at + 1.4, t),
          }
        : { ...pose, turret: 0.35 * Math.sin(i * 2.1 + t * 0.4) };
    };
    for (const { i, s, at } of caught) {
      strike(at + 0.02, spotOn(marching(i, at), [0.2, 1.9, -1.2]), 1.3, raid);
      burn((t) => spotOn(marching(i, t), [0, 1.7, -1.6]), at + 0.15, raid, s, {
        flame: 1.3,
      });
    }
    COLUMN.forEach((d, i) =>
      dust(d, FLOORS[5]!, raid, {
        every: 0.12,
        size: 0.9,
        alpha: i ? 0.3 : 0.2,
      })
    );
    for (const [i, p] of RAID.entries())
      for (let n = 0; n < 5; n++) {
        const at = p.over - 1.5 + n * 0.22;
        const x = F.x + (at - p.over) * p.speed;
        rattle(
          at,
          [
            x + 0.0035,
            deck + p.high - 0.0006,
            F.z + p.z + (n % 2 ? 0.0024 : -0.0024),
          ],
          [x + 0.12, FLOORS[5]!(x + 0.12, F.z), F.z + p.z * 0.4],
          raid,
          i ? 2 : 3,
          0.000045
        );
      }
    await stage.breathe();

    const melee = span(MELEE, DUEL);
    const lost = new Map(LOST.map(({ foe, land }) => [foe, land]));
    const clash = (d: Drive, t: number): Pose => {
      const end = lost.get(d);
      if (end === undefined || t < end) return poseOf(d, FLOORS[6]!, t);
      const [v] = pace(d, end);
      const k = Math.min(1.3, t - end);
      const s = rolled(d, end) + v * (k - (k * k) / 2.6) * M;
      const [x, z, yaw] = d.route.at(s);
      return {
        ...seat(FLOORS[6]!, x, z, yaw),
        x,
        z,
        yaw,
        run: s / M,
        burnt: ramp(end, end + 2.5, t),
      };
    };
    const target = new Map<Drive, Round>();
    for (const r of ROUNDS) if (!target.has(r.by)) target.set(r.by, r);
    const rigOf = (d: Drive) =>
      d.model === "t34"
        ? t34.rig
        : d.model === "tiger"
          ? tigers.rig
          : panzers.rig;
    const duelling = (d: Drive, t: number): Pose => {
      const pose = clash(d, t);
      const r = target.get(d);
      if (!r) return pose;
      const end = lost.get(d) ?? 1e9;
      const foe = clash(r.foe, Math.min(t, r.at));
      const at = Math.min(t, end);
      const own = at === t ? pose : clash(d, at);
      return {
        ...pose,
        turret: bearing(own, foe.x, foe.z) * ramp(r.at - 2.2, r.at - 0.3, at),
        gun: 0.01,
        recoil: at === t ? kick(t, r.at) : 0,
      };
    };
    for (const { by, foe, at, land, hit: struck } of ROUNDS) {
      if ((lost.get(by) ?? 1e9) < at) continue;
      const pose = duelling(by, at - 0.001);
      const [p, v] = muzzleOf(rigOf(by), pose, 0.2);
      fire(at, p, v, pose.y, 1.05, melee, 0.5, 0.75);
      const enemy = clash(foe, land);
      const mark: P3 = struck
        ? [enemy.x, enemy.y + 0.0015, enemy.z]
        : [
            enemy.x + either(0.006),
            enemy.y,
            enemy.z + 0.004 * (roll() < 0.5 ? -1 : 1),
          ];
      fx.tracer(at + 0.01, p, mark, 0.7, melee, {
        life: Math.max(0.03, land - at - 0.01),
        size: 0.00007,
      });
      if (struck) strike(land, mark, 1.2, melee, 14);
      else clod(land, mark, 1.1, melee);
    }
    for (const { foe, land } of LOST)
      burn(
        (t) => spotOn(clash(foe, t), [0, 1.6, -1.2]),
        land + 0.1,
        melee,
        0.85,
        { smoke: 0.8 }
      );
    for (const w of WRECKS)
      burn(
        () => [G.x + w.x, FLOORS[6]!(G.x + w.x, G.z + w.z) + 0.0016, G.z + w.z],
        0,
        melee,
        w.smoke * 4.6,
        { smoke: 0.8, flame: 0.8, high: 1.25 }
      );
    for (const d of SOVIETS)
      dust(d, FLOORS[6]!, melee, { every: 0.17, size: 1.25, alpha: 0.32 });
    for (const d of GERMANS)
      dust(d, FLOORS[6]!, melee, { every: 0.24, size: 1.15, alpha: 0.28 });
    for (let i = 0; i < 9; i++) {
      const by = i % 3 ? SOVIETS[(i * 5) % 26]! : GERMANS[(i * 4) % 13]!;
      const at = MELEE + 0.4 + i * 0.6;
      const from = clash(by, at);
      const foe = clash(nearest(by, i % 3 ? GERMANS : SOVIETS, at, 1).foe, at);
      rattle(
        at,
        [from.x, from.y + 0.0019, from.z],
        [foe.x, foe.y + 0.001, foe.z],
        melee,
        5,
        0.00009
      );
    }
    await stage.breathe();

    const duel = span(DUEL, DITCH);
    const hunter = (t: number): Pose => {
      const pose = poseOf(HUNTER, FLOORS[7]!, t);
      const lock = Math.min(t, KILL + 0.4);
      const own = lock === t ? pose : poseOf(HUNTER, FLOORS[7]!, lock);
      return {
        ...pose,
        turret: bearing(own, PREY.x + 0.0012, PREY.z),
        gun: 0.01,
        recoil: kick(t, KILL),
      };
    };
    const prey = (t: number): Pose => {
      const live = Math.min(t, KILL);
      const yaw = PREY.yaw + 0.34 * ramp(DUEL + 0.6, KILL, live);
      return {
        ...seat(FLOORS[7]!, PREY.x, PREY.z, yaw),
        x: PREY.x,
        z: PREY.z,
        yaw,
        skid: -2.6 * ramp(DUEL + 0.6, KILL, live),
        turret: 0.12 + 1.02 * ramp(DUEL - 1.5, KILL + 0.8, live),
        gun: 0.01 - 0.07 * ramp(KILL + 0.1, KILL + 1.2, t),
        burnt: 0.5 * ramp(KILL + 0.3, KILL + 2.4, t),
        dust: 0.6,
      };
    };
    const flankHit = spotOn(prey(KILL), [1.5, 1.25, -1.5]);
    {
      const pose = hunter(KILL - 0.001);
      const [p, v] = muzzleOf(t34.rig, pose, 0.15);
      fire(KILL, p, v, pose.y, 0.8, duel, 0.6, 0.4);
      strike(KILL + 0.03, flankHit, 1, duel, 70, 0.45);
      strike(
        KILL + 0.42,
        spotOn(prey(KILL + 0.4), [0.3, 2, -1.9]),
        1.3,
        duel,
        60,
        0.8
      );
      burn(
        () => spotOn(prey(KILL + 0.4), [0.2, 1.95, -1.9]),
        KILL + 0.45,
        duel,
        1.1,
        { flame: 1.6 }
      );
    }
    dust(HUNTER, FLOORS[7]!, duel, { every: 0.09, size: 0.55, alpha: 0.13 });
    {
      const at = DUEL + 1.05;
      const pose = prey(at);
      const [p, v] = muzzleOf(tigers.rig, pose, 0.1);
      fire(at, p, v, pose.y, 0.9, duel, 0.5, 0.42);
      fx.tracer(at, p, [p[0] + v[0], p[1] + v[1], p[2] + v[2]], 0.8, duel, {
        life: 0.4,
        size: 0.00004,
      });
    }
    for (const [x, z] of [
      [0.05, -0.06],
      [-0.055, -0.075],
    ] as const)
      burn(
        () => [H.x + x, FLOORS[7]!(H.x + x, H.z + z) + 0.0016, H.z + z],
        0,
        duel,
        1.3,
        { high: 1.2 }
      );
    await stage.breathe();

    const ditch = span(DITCH, STORM);
    const plunge = (t: number): Pose => {
      const s = rolled(PLUNGE, t);
      const [x, z, yaw] = PLUNGE.route.at(s);
      const lip = EDGE - 0.0005;
      const base = seat(FLOORS[8]!, Math.min(x, EDGE - 0.0032), z, yaw);
      const over = Math.max(0, x - lip) / M;
      const drop = 0.72 * ramp(-0.1, 1.42, (x - lip) / M);
      const tip = drop / 0.72;
      const wobble = 0.04 * after(t, CRASH, 0.3) * Math.sin((t - CRASH) * 13);
      const v = pace(PLUNGE, t)[0];
      return {
        ...base,
        x: x - over * (1 - Math.cos(drop)) * M,
        z,
        yaw,
        y: base.y - over * Math.sin(drop) * M,
        pitch:
          base.pitch * (1 - tip) -
          drop +
          wobble +
          0.012 * Math.min(1, v / 5) * Math.sin((s / M) * 0.9),
        roll: base.roll + 0.05 * tip,
        run: s / M,
        turret: 0.04,
        gun: 0.02 + 0.4 * tip,
        dust: 0.8,
      };
    };
    dust(PLUNGE, FLOORS[8]!, ditch, { every: 0.055, size: 0.95 });
    dust(BRAKER, FLOORS[8]!, ditch, { every: 0.055, size: 1 });
    for (const d of TURNERS) dust(d, FLOORS[8]!, ditch, { every: 0.09 });
    for (let i = 0; i < 26; i++) {
      const nose = spotOn(plunge(CRASH), [either(1.4), 0.3, 2.9]);
      const a = roll() * TAU;
      fx.add({
        kind: SMOKE,
        birth: CRASH - 0.04 + 0.2 * roll(),
        life: 0.9 + 1.1 * roll(),
        x: nose[0],
        y: nose[1],
        z: nose[2],
        vx: Math.cos(a) * 0.004 + 0.002,
        vy: 0.001 + 0.004 * roll(),
        vz: Math.sin(a) * 0.005 - 0.002,
        drag: 2.8,
        size: 0.0005,
        grow: 0.0015,
        tone: DUST - 0.1 * roll(),
        alpha: 0.34,
        from: ditch[0],
        to: ditch[1],
      });
    }
    crumbs(
      CRASH,
      [EDGE + 0.0032, FLOORS[8]!(EDGE + 0.0032, I.z) + 0.0004, I.z - 0.001],
      0.7,
      24,
      ditch
    );
    for (let i = 0; i < 14; i++) {
      const [x, z, yaw] = BRAKER.route.at(rolled(BRAKER, DITCH + 3.4) + 0.0026);
      fx.add({
        kind: SMOKE,
        birth: DITCH + 2.8 + 0.7 * roll(),
        life: 1.3 + 1.3 * roll(),
        x: x + either(0.0014),
        y: FLOORS[8]!(x - 0.002, z) + 0.0002,
        z: z + either(0.0014),
        vx: Math.sin(yaw) * 0.005,
        vy: 0.0012,
        vz: either(0.003),
        drag: 1.8,
        size: 0.0006,
        grow: 0.0022,
        tone: DUST,
        alpha: 0.26,
        from: ditch[0],
        to: ditch[1],
      });
    }
    for (const [at, x, z] of [
      [DITCH + 0.8, -0.03, -0.021],
      [DITCH + 1.7, -0.019, 0.0085],
      [DITCH + 3.5, -0.022, -0.03],
    ] as const)
      clod(at, [EDGE + x, FLOORS[8]!(EDGE + x, I.z + z), I.z + z], 1.4, ditch);
    await stage.breathe();

    const storm = span(STORM, TODAY);
    for (const [i, h] of HULKS.entries())
      burn(
        () => [J.x + h.x, FLOORS[9]!(J.x + h.x, J.z + h.z) + 0.0016, J.z + h.z],
        0,
        storm,
        [0.5, 0.75, 0.6, 0.9, 1][i]!,
        { flame: 0, smoke: 0.55, high: 0.9 }
      );

    const PLACE = new Vector3();
    const crewPose = (t: number): [Limbs, number] => {
      const up = 1 - ramp(WATCH + 2.15, WATCH + 2.95, t);
      const tuck = ramp(WATCH + 2.95, WATCH + 3.45, t);
      return [watching(t, up, tuck), ramp(WATCH + 3.4, WATCH + 4.3, t)];
    };
    const commander = (pose: Pose, limbs: Limbs, sink = 0, spin = 0) => {
      const [x, y, z] = spotOn(pose, [-0.31, 1.28 - 0.95 * sink, 0.46]);
      crew.put(x, y, z, pose.yaw + spin, limbs);
    };
    const aboard = (
      pose: Pose,
      t: number,
      seed: number,
      count: number,
      into: Aircrew
    ) => {
      for (let i = 0; i < count; i++) {
        const seat3 = RIDERS[i]!;
        const [x, y, z] = spotOn(pose, seat3);
        into.put(
          x,
          y,
          z,
          pose.yaw + Math.sign(seat3[0]) * (1.25 - 0.18 * noise(seed + i)),
          riding(t, seed + i * 1.7),
          1,
          0.92 + 0.16 * noise(seed * 3 + i)
        );
      }
    };

    return (t) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      const at = shot.at;
      const plot = plotOf(at);
      const floor = FLOORS[plot]!;
      const [mood, exposure, ambient] = MOODS[at]!;
      env.uTime.value = t;
      stage.mood(mood, 0.1);
      stage.exposure = exposure;
      stage.ambient.intensity = ambient;
      env.uCover.value =
        at === STORM ? 0.86 : at === TODAY ? 0.3 : at === DAWN ? 0.42 : 0.46;
      const shake =
        (at === SALVO ? 0.0014 : 0) +
        (at === STEEL ? 0.0006 + 0.0022 * ramp(17.5, RIDE, t) : 0) +
        (at === RIDE ? 0.0018 : 0) +
        (at === TIGER ? 0.011 * after(t, TIGER_FIRES, 0.22) : 0) +
        (at === HIT ? 0.006 * after(t, STRUCK, 0.2) + 0.0006 : 0) +
        (at === IL2
          ? 0.0034 * ramp(IL2 + 1.2, IL2 + 2.1, t) * ramp(MELEE, IL2 + 3, t)
          : 0) +
        (at === DUEL
          ? 0.0012 * ramp(KILL - 0.4, KILL - 1.4, t) +
            0.012 * after(t, KILL, 0.24) +
            0.006 * after(t, DUEL + 1.05, 0.2)
          : 0) +
        (at === DITCH ? 0.0009 + 0.007 * after(t, CRASH, 0.18) : 0);
      frameShot(stage.camera, shot, t, shake);
      const eye = stage.camera.position;

      field.show(plot);
      field.shared.uWet.value = at === STORM ? 0.85 : 0;
      field.wind(at === STORM ? 0.75 : at === TODAY ? 0.24 : 0.36);
      field.facing.value =
        at === DAWN ? 0.3 : at === TODAY ? 0.35 : at === TIGER ? -0.9 : -1.2;
      if (at === TIGER) {
        const [p] = muzzleOf(tigers.rig, tigerPose(TIGER_FIRES), 1.5);
        field.blow(p[0], p[2], 0.0085, 1.5 * after(t, TIGER_FIRES, 0.42));
      } else if (at === DUEL) {
        const [p] = muzzleOf(t34.rig, hunter(KILL), 1);
        field.blow(p[0], p[2], 0.006, 1.2 * after(t, KILL, 0.35));
      } else field.blow(0, 0, 0.001, 0);
      field.update(RINGS[at]);

      t34.begin();
      tigers.begin();
      panzers.begin();
      crew.begin();
      men.begin();
      far.begin();
      mourner.begin();
      trucks.begin();
      rockets.begin();
      planes.begin();
      for (const f of folk) f.begin();
      lens.visible = shell.visible = false;
      tower.visible = at === TODAY;
      rain.update(t, at === STORM ? 1 : 0, 0.02, 0.26);
      let reach = 0.04;
      let [sx, sz] = [PLOTS[plot]!.x, PLOTS[plot]!.z];

      if (at === DAWN || at === WATCH) {
        ROW.forEach((d, i) => {
          const pose = poseOf(d, floor, 0);
          pose.y += 0.00001 * Math.sin(t * 41 + i * 2);
          pose.turret = i === HERO ? 0 : 0.12 * (noise(i * 3) - 0.5);
          pose.dust = 0.5;
          t34.put(pose, 0.075);
          if (at === WATCH && i === HERO) {
            const [limbs, sink] = crewPose(t);
            commander(pose, limbs, sink, SCAN);
            const [gx, gy, gz] = held(limbs);
            const yaw = pose.yaw + SCAN;
            const [bx, by, bz] = spotOn(pose, [
              -0.31,
              1.28 - 0.95 * sink,
              0.46,
            ]);
            lens.visible = sink < 0.98;
            lens.position.set(
              bx + (Math.cos(yaw) * gx + Math.sin(yaw) * gz) * M,
              by + gy * M,
              bz + (Math.cos(yaw) * gz - Math.sin(yaw) * gx) * M
            );
            lens.rotation.set(0, yaw, 0);
          } else if (i % 2 || at === WATCH)
            commander(pose, standing(t, i), 0, 0.4 * (noise(i * 7) - 0.5));
          if (i % 3 === 1 && i !== HERO)
            aboard(pose, t * 0.25, i * 4.1, i === 4 ? 6 : 4, far);
        });
        REAR.forEach((d, i) => {
          const pose = poseOf(d, floor, 0);
          pose.turret = 0.1 * (noise(i * 5) - 0.5);
          t34.put(pose, 0.05);
        });
        sx += at === WATCH ? 0.002 : -0.002;
        sz -= at === WATCH ? 0.043 : 0.024;
        reach = at === WATCH ? 0.012 : 0.05;
      } else if (at === SALVO) {
        for (let i = 0; i < TRUCKS; i++) {
          const [x, z] = truckAt(i);
          const { y, pitch, roll: tilt } = seat(floor, x, z, EAST);
          const jolt = Math.sin(t * 37 + i) * 0.006;
          trucks.put(
            x,
            y,
            z,
            EAST,
            pitch + jolt * ramp(SALVO, SALVO + 1, t),
            tilt
          );
          for (let k = 0; k < 16; k++) {
            const age = t - launch(i, k);
            if (age > 2.2) continue;
            const [rx, ry, rz] = rocketAt(i, k, t);
            rockets.put(rx, ry, rz, EAST, TILT, age > 0 ? age * 4 : 0);
          }
        }
        sz -= 0.02;
        reach = 0.045;
      } else if (at === STEEL || at === RIDE) {
        CHARGE.forEach((d, i) => {
          const pose = poseOf(d, floor, t);
          const shoot =
            at === STEEL ? gunned.find(([g]) => g === i) : undefined;
          pose.gun = 0.03;
          pose.turret = shoot
            ? 0
            : 0.14 * (noise(i * 5.1) - 0.5) + 0.03 * Math.sin(t * 0.7 + i);
          pose.recoil = shoot ? kick(t, shoot[1]) : 0;
          t34.put(pose, 0.07);
          const close =
            i < 2 && Math.hypot(pose.x - eye.x, pose.z - eye.z) < 0.034;
          if (i < 9 || i === 14 || i === 16)
            aboard(pose, t, i * 5.3, 6, close ? men : far);
        });
        const lead = poseOf(CHARGE[1]!, floor, t);
        sx = at === RIDE ? lead.x : C.x - 0.009;
        sz = at === RIDE ? lead.z : C.z + 0.004;
        reach = at === RIDE ? 0.016 : 0.032;
      } else if (at === TIGER) {
        tigers.put(tigerPose(t));
        t34.put(pyre);
        FLANKERS.forEach((d, i) =>
          panzers.put({
            ...poseOf(d, floor, t),
            turret: 0.12,
            recoil: i ? 0 : kick(t, 28.7),
          })
        );
        sx -= 0.003;
        sz += 0.001;
        reach = 0.022;
      } else if (at === HIT) {
        const pose = victim(t);
        t34.put(pose);
        PASSERS.forEach((d, i) =>
          t34.put({ ...poseOf(d, floor, t), turret: 0.05 * i, gun: 0.02 })
        );
        for (let i = 0; i < 6; i++) {
          const leap = STRUCK + 0.32 + [0, 0.34, 0.14, 0.5, 0.25, 0.64][i]!;
          const place = RIDERS[i]!;
          const side = Math.sign(place[0]);
          const yaw0 = pose.yaw + side * 1.25;
          if (t < leap) {
            const [x, y, z] = spotOn(pose, place);
            men.put(x, y, z, yaw0, riding(t, i * 1.7));
            continue;
          }
          const [x0, y0, z0] = spotOn(victim(leap), place);
          const age = t - leap;
          const air = 0.52;
          const heading =
            EAST + side * (0.62 + 0.5 * noise(i * 3.3)) + (i % 2 ? 0.4 : 0);
          const speed = 0.0036 + 0.0009 * noise(i * 7);
          const far0 = age * speed;
          const x = x0 + Math.sin(heading) * far0;
          const z = z0 + Math.cos(heading) * far0;
          const land3 = floor(x, z);
          const y =
            age < air
              ? y0 +
                (land3 - y0) * (age / air) +
                0.00981 * 0.5 * age * (air - age)
              : land3;
          const phase = (far0 / M / 2.7 + i * 0.37) % 1;
          const run = sprinting(2.7, phase);
          men.put(
            x,
            y,
            z,
            yaw0 + wrap(heading - yaw0) * ramp(0, 0.4, age),
            age < air + 0.1
              ? between(riding(t, i * 1.7), run, ramp(0, air + 0.1, age))
              : run
          );
        }
        sx = pose.x;
        sz = pose.z + 0.002;
        reach = 0.024;
      } else if (at === IL2) {
        COLUMN.forEach((_, i) => panzers.put(marching(i, t)));
        for (const [i, p] of RAID.entries()) {
          const x = F.x + (t - p.over) * p.speed;
          planes.put(
            x,
            deck + p.high + 0.0008 * Math.sin(t * 1.3 + i),
            F.z + p.z + 0.0006 * Math.sin(t * 1.7 + i * 2),
            EAST,
            -0.07,
            0.05 * Math.sin(t * 1.1 + i * 2)
          );
        }
        sx -= 0.012;
        reach = 0.05;
      } else if (at === MELEE) {
        for (const d of SOVIETS) t34.put(duelling(d, t), 0.06);
        for (const d of GERMANS)
          (d.model === "tiger" ? tigers : panzers).put(duelling(d, t), 0.07);
        for (const w of WRECKS)
          (w.model === "t34" ? t34 : panzers).put(
            {
              ...seat(floor, G.x + w.x, G.z + w.z, w.yaw),
              x: G.x + w.x,
              z: G.z + w.z,
              yaw: w.yaw,
              turret: 0.4,
              gun: -0.05,
              burnt: 1,
            },
            0.05
          );
        SOVIETS.slice(0, 13).forEach((d, i) => {
          if (i % 2 && !lost.has(d)) aboard(clash(d, t), t, i * 3.9, 4, far);
        });
        reach = 0.085;
        sz -= 0.004;
      } else if (at === DUEL) {
        t34.put(hunter(t));
        tigers.put(prey(t));
        sx += 0.002;
        sz += 0.005;
        reach = 0.026;
      } else if (at === DITCH) {
        t34.put(plunge(t));
        t34.put({
          ...poseOf(BRAKER, floor, t),
          turret: -0.05,
          gun: 0.03,
        });
        for (const d of TURNERS) t34.put(poseOf(d, floor, t));
        sx = EDGE - 0.002;
        sz -= 0.002;
        reach = 0.028;
      } else if (at === STORM) {
        for (const h of HULKS)
          (h.model === "t34" ? t34 : panzers).put({
            ...seat(floor, J.x + h.x, J.z + h.z, h.yaw),
            x: J.x + h.x,
            z: J.z + h.z,
            yaw: h.yaw,
            turret: h.turret,
            gun: h.gun,
            burnt: 1,
          });
        const up = ramp(STORM + 1, STORM + 1.8, t);
        const off = ramp(STORM + 2, STORM + 3.1, t);
        const calm = standing(t, 2.3);
        const reachUp: Limbs = {
          ...calm,
          shoulder: [1.86, 1.86],
          elbow: [1.62, 1.62],
          nod: -0.06,
          look: 0,
          lean: 0.04,
        };
        const hold: Limbs = {
          ...calm,
          shoulder: [0.5, 0.5],
          elbow: [1.42, 1.42],
          nod: -0.34 - 0.02 * Math.sin(t * 0.8),
          look: 0,
          lean: 0.07,
        };
        const limbs = between(between(calm, reachUp, up), hold, off);
        const y = floor(J.x, J.z);
        const yaw = 0.42;
        mourner.put(J.x, y, J.z, yaw, limbs);
        const worn = crown(limbs);
        const grip = held(limbs);
        const k = ramp(STORM + 1.85, STORM + 2.35, t);
        PLACE.set(
          worn[0] + (grip[0] - worn[0]) * k,
          worn[1] + (grip[1] + 0.02 - worn[1]) * k,
          worn[2] +
            (grip[2] + 0.03 - worn[2]) * k +
            0.16 * Math.sin(Math.PI * k)
        );
        shell.visible = true;
        shell.rotation.set(
          (limbs.lean - limbs.nod) * (1 - k) + 0.25 * k,
          yaw,
          0,
          "YXZ"
        );
        shell.position.set(
          J.x + (Math.cos(yaw) * PLACE.x + Math.sin(yaw) * PLACE.z) * M,
          y + PLACE.y * M,
          J.z + (Math.cos(yaw) * PLACE.z - Math.sin(yaw) * PLACE.x) * M
        );
        for (let i = 0; i < 5; i++) {
          const walk = 0.0011 * (t - STORM);
          const x = J.x - 0.011 - i * 0.0021 + walk;
          const z = J.z - 0.0105 - 0.0012 * noise(i * 5);
          far.put(x, floor(x, z), z, EAST, {
            ...standing(t, i),
            ...stroll(walk + i * 0.0007),
          });
        }
        sz -= 0.004;
        reach = 0.014;
      } else if (at === TODAY) {
        for (let i = 0; i < 14; i++) {
          const away = i % 3 !== 1;
          const start = -0.004 - i * 0.0064;
          const walked = 0.00115 * (t - TODAY) * (0.9 + 0.2 * noise(i));
          const still = i % 5 === 4;
          const z = K.z + start + (still ? 0 : away ? -walked : walked);
          const x =
            K.x - 0.004 + (away ? 0.0005 : -0.0006) + 0.0004 * noise(i * 3);
          folk[i % 4]!.put(x, floor(x, z), z, away ? Math.PI : 0, {
            walked: still ? 0 : walked + i * 0.0004,
            swing: still ? 0.02 : 0.42,
          });
        }
        sz -= 0.06;
        reach = 0.09;
      }

      for (const kind of [
        t34,
        tigers,
        panzers,
        crew,
        men,
        far,
        mourner,
        trucks,
        rockets,
        planes,
        ...folk,
      ])
        kind.end();
      stage.shadow(sx, sz, reach, floor(sx, sz));
      fx.wind[0] = at === STORM ? 0.0022 : at === MELEE ? 0.0004 : -0.0006;
      fx.wind[1] = at === IL2 ? -0.0016 : at === STORM ? -0.0012 : -0.0021;
      fx.update(t);
    };
  },
};

function stroll(walked: number): Partial<Limbs> {
  const phase = walked / 0.0014;
  const a = Math.sin(phase * TAU);
  return {
    hip: [0.38 * a, -0.38 * a],
    knee: [0.1 + 0.35 * Math.max(0, -a), 0.1 + 0.35 * Math.max(0, a)],
    ankle: [0, 0],
    shoulder: [-0.2 * a, 0.2 * a],
  };
}

export default scene;
