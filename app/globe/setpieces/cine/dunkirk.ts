import type { Object3D } from "three";
import type { SoundCue } from "../audio";
import {
  createCoast,
  dune,
  EASTWARD,
  INLAND,
  coastal,
  onShore,
  PLACE,
  Quilt,
  sand,
  SURF_GLSL,
  TIDE,
} from "./coast";
import type { Mood } from "./env";
import { spitfire, stuka } from "./fighters";
import { Fx, type Window } from "./fx";
import { Herd } from "./landing";
import { Company } from "./men";
import { Mirror } from "./mirror";
import { church, stick, truck, villa } from "./norman";
import { Ocean } from "./ocean";
import { fly, Flight, heading, type Heading, type Leg } from "./planes";
import { type Relief, reliefMesh, reliefTexture } from "./relief";
import {
  barge,
  cruiser,
  destroyer,
  gangway,
  lamp,
  lantern,
  lifeboat,
  litter,
  moleBay,
  oilTank,
  rifle,
  trawler,
  whaler,
  whiteCliffs,
} from "./rescue";
import type { CineDef } from "./scene";
import {
  frameShot,
  type Key,
  noise,
  ramp,
  type Shot,
  shotIndex,
} from "./shots";
import { Wash } from "./wash";

const M = 0.001;
const RAID = 5.4;
const MOLE = 10;
const BERTH = 15;
const SHIPS = 20;
const WADE = 26.5;
const PEEL = 33;
const DIVE = 35.4;
const ZIGZAG = 38.4;
const COVER = 44;
const GUNS = 47.6;
const DOWN = 52.6;
const CONVOY = 56;
const DOVER = 60.5;
const DUSK = 65;
const END = 74;

const OUTWARD = INLAND + Math.PI;

type Triple = [number, number, number];

function at(u: number, d: number, y = 0): Triple {
  const [x, z] = onShore(u, d);
  return [x, y, z];
}

function frame(x: number, z: number, yaw: number) {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return (ahead: number, right: number, y: number): Triple => [
    x + s * ahead - c * right,
    y,
    z + c * ahead + s * right,
  ];
}

const flat = ([x, , z]: Triple): [number, number] => [x, z];

const [moleX, , moleZ] = at(-0.92, 0.1);
const mole = frame(moleX, moleZ, OUTWARD);
const [fleetX, , fleetZ] = at(0.12, 0.62);
const fleet = frame(fleetX, fleetZ, OUTWARD);
const [skyX, , skyZ] = at(-0.4, 1.7);
const sky = frame(skyX, skyZ, OUTWARD);
const [duelX, , duelZ] = at(-0.2, 3.1);
const duel = frame(duelX, duelZ, OUTWARD - 1.9);
const FAR: [number, number] = [46, -70];
const strait = frame(FAR[0], FAR[1], 0);

const HELMET = at(0.0372, 0.2012);
function grave(toSun: number, aside: number, y: number): Triple {
  const a = (296 * Math.PI) / 180;
  return [
    HELMET[0] + Math.sin(a) * toSun + Math.cos(a) * aside,
    y,
    HELMET[2] - Math.cos(a) * toSun + Math.sin(a) * aside,
  ];
}

const MORNING: Mood = {
  azimuth: 128,
  elevation: 24,
  sun: 0xffecd2,
  sunPower: 3.1,
  zenith: 0x3f6ea6,
  horizon: 0xb6c4cb,
  ground: 0x3a3a33,
  haze: 0.045,
  hazeHeight: 0.9,
};

const HIGH: Mood = {
  ...MORNING,
  elevation: 34,
  zenith: 0x2f62a4,
  horizon: 0xaec3d2,
  haze: 0.022,
  hazeHeight: 1.6,
};

const GOLD: Mood = {
  azimuth: 300,
  elevation: 13,
  sun: 0xffcf96,
  sunPower: 3.5,
  zenith: 0x3f6ea6,
  horizon: 0xdcc3a0,
  ground: 0x2e3636,
  haze: 0.05,
  hazeHeight: 0.8,
};

const SUNDOWN: Mood = {
  azimuth: 296,
  elevation: 4.4,
  sun: 0xff9a5a,
  sunPower: 2.5,
  zenith: 0x2c4672,
  horizon: 0xd49a78,
  ground: 0x2a2426,
  haze: 0.032,
  hazeHeight: 0.6,
};

const MOODS = [
  MORNING,
  MORNING,
  MORNING,
  MORNING,
  MORNING,
  MORNING,
  HIGH,
  HIGH,
  HIGH,
  HIGH,
  HIGH,
  HIGH,
  GOLD,
  GOLD,
  SUNDOWN,
];
const CLOUD = [
  0.36, 0.36, 0.34, 0.34, 0.36, 0.36, 0.2, 0.38, 0.3, 0.24, 0.24, 0.26, 0.34,
  0.34, 0.36,
];

const shots: Shot[] = [
  {
    at: 0,
    eye: [
      [0, ...at(0.068, -0.004, 0.0112)],
      [2.7, ...at(0.055, 0.042, 0.0068)],
      [RAID, ...at(0.0425, 0.084, 0.0046)],
    ],
    look: [
      [0, ...at(-0.25, 0.115, 0.0015)],
      [RAID, ...at(-0.3, 0.165, 0.0085)],
    ],
    follow: [
      [0, ...at(-0.25, 0.062, 0.0015)],
      [RAID, ...at(-0.3, 0.075, 0.0125)],
    ],
    fov: [[0, 44]],
    near: 0.0006,
  },
  { at: RAID, eye: [], look: [], fov: [[0, 46]], near: 0.0003 },
  { at: MOLE, eye: [], look: [], fov: [[0, 40]], near: 0.0003 },
  {
    at: BERTH,
    eye: [
      [BERTH, ...mole(0.822, 0.034, 0.0162)],
      [SHIPS, ...mole(0.81, 0.037, 0.0138)],
    ],
    look: [
      [BERTH, ...mole(0.742, 0.0045, 0.0076)],
      [SHIPS, ...mole(0.737, 0.0055, 0.0072)],
    ],
    fov: [[0, 40]],
    near: 0.001,
  },
  { at: SHIPS, eye: [], look: [], fov: [[0, 38]], near: 0.0006 },
  {
    at: WADE,
    eye: [
      [WADE, ...at(0.0325, 0.4302, 0.0021)],
      [PEEL, ...at(0.0298, 0.4316, 0.0018)],
    ],
    look: [
      [WADE, ...at(0.0175, 0.4346, 0.0012)],
      [PEEL, ...at(0.0175, 0.4358, 0.0012)],
    ],
    follow: [
      [WADE, ...at(0.0175, 0.4385, 0.0012)],
      [PEEL, ...at(0.0175, 0.4396, 0.0012)],
    ],
    fov: [[0, 46]],
    near: 0.0003,
  },
  { at: PEEL, eye: [], look: [], fov: [[0, 42]], near: 0.001 },
  { at: DIVE, eye: [], look: [], fov: [[0, 46]], near: 0.0008 },
  { at: ZIGZAG, eye: [], look: [], fov: [[0, 42]], near: 0.001 },
  { at: COVER, eye: [], look: [], fov: [[0, 40]], near: 0.0008 },
  { at: GUNS, eye: [], look: [], fov: [[0, 38]], near: 0.0008 },
  { at: DOWN, eye: [], look: [], fov: [[0, 40]], near: 0.001 },
  { at: CONVOY, eye: [], look: [], fov: [[0, 38]], near: 0.001 },
  { at: DOVER, eye: [], look: [], fov: [[0, 32]], near: 0.001 },
  {
    at: DUSK,
    eye: [
      [DUSK, ...grave(-0.0105, -0.0021, 0.0032)],
      [END, ...grave(-0.0047, -0.0011, 0.00275)],
    ],
    look: [
      [DUSK, ...grave(0.02, 0.0042, 0.0032)],
      [END, ...grave(0.02, 0.0052, 0.0029)],
    ],
    fov: [
      [DUSK, 38],
      [END, 33],
    ],
    near: 0.0003,
  },
];

const PLUNGE: Leg[] = [
  [DIVE - 2, ...sky(-0.68, 0.01, 1.72)],
  [DIVE, ...sky(-0.52, 0.006, 1.42)],
  [DIVE + 1.6, ...sky(-0.37, 0.002, 1.05)],
  [DIVE + 3, ...sky(-0.22, 0, 0.68)],
  [ZIGZAG + 1, ...sky(-0.1, 0, 0.36)],
  [ZIGZAG + 1.9, ...sky(0.0, -0.01, 0.17)],
  [ZIGZAG + 2.8, ...sky(0.13, -0.03, 0.115)],
  [ZIGZAG + 4.2, ...sky(0.32, -0.09, 0.14)],
  [ZIGZAG + 7, ...sky(0.68, -0.26, 0.24)],
];
const LOOSE = DIVE + 1.75;

const LEADER: Leg[] = [
  [PEEL - 2, ...sky(-1.02, 0, 2.6)],
  [PEEL, ...sky(-0.85, 0, 2.6)],
  [PEEL + 0.9, ...sky(-0.774, 0, 2.598)],
  [PEEL + 1.7, ...sky(-0.716, 0.008, 2.55)],
  [PEEL + 2.6, ...sky(-0.655, 0.016, 2.4)],
  [PEEL + 3.4, ...sky(-0.6, 0.02, 2.2)],
];

const TURN = 0.0365;
const KNOTS = 0.0155;
const HEADING = OUTWARD + 0.35;
const [warX, , warZ] = sky(0.03, 0.012, 0);

function weave(t: number) {
  const s = t - ZIGZAG - 2.5;
  const yaw = HEADING + TURN * s;
  const r = KNOTS / TURN;
  return {
    x: warX - r * (Math.cos(yaw) - Math.cos(HEADING)),
    z: warZ + r * (Math.sin(yaw) - Math.sin(HEADING)),
    yaw,
  };
}

function weaving(t: number) {
  const s = weave(t);
  return frame(s.x, s.z, s.yaw);
}

const FALLS: [at: number, ahead: number, right: number, size: number][] = [
  [ZIGZAG + 0.55, -0.075, 0.03, 1.7],
  [ZIGZAG + 1.2, 0.055, -0.036, 2],
  [ZIGZAG + 1.75, 0.02, 0.033, 2.3],
  [ZIGZAG + 2.7, 0.105, -0.022, 1.8],
  [ZIGZAG + 3.3, -0.03, -0.042, 2.2],
  [ZIGZAG + 4.1, 0.075, 0.03, 2.1],
  [ZIGZAG + 4.8, 0.0, -0.034, 1.8],
];

const SECTION: Leg[] = [
  [COVER - 1, ...duel(-0.62, -0.09, 0.72)],
  [COVER, ...duel(-0.51, -0.09, 0.7)],
  [COVER + 1.5, ...duel(-0.345, -0.075, 0.655)],
  [COVER + 2.6, ...duel(-0.23, -0.03, 0.575)],
  [GUNS, ...duel(-0.13, 0.004, 0.47)],
  [GUNS + 1.6, ...duel(0.045, 0.002, 0.39)],
  [GUNS + 3.4, ...duel(0.222, 0.022, 0.362)],
  [DOWN, ...duel(0.374, 0.034, 0.372)],
  [DOWN + 1.2, ...duel(0.54, -0.035, 0.35)],
  [DOWN + 2.4, ...duel(0.66, -0.1, 0.42)],
  [CONVOY, ...duel(0.78, -0.22, 0.55)],
];

const PREY: Leg[] = [
  [COVER - 1, ...duel(-0.26, 0.02, 0.44)],
  [COVER + 2, ...duel(-0.11, 0.012, 0.436)],
  [GUNS, ...duel(-0.035, 0.006, 0.425)],
  [GUNS + 1.6, ...duel(0.118, 0.0, 0.379)],
  [GUNS + 2.6, ...duel(0.21, 0.016, 0.352)],
  [GUNS + 3.6, ...duel(0.306, 0.006, 0.335)],
  [DOWN, ...duel(0.452, -0.004, 0.31)],
  [DOWN + 1, ...duel(0.535, 0.006, 0.24)],
  [DOWN + 2, ...duel(0.605, 0.022, 0.115)],
  [DOWN + 2.7, ...duel(0.645, 0.034, 0)],
];
const HIT = GUNS + 3;
const SEA = DOWN + 2.7;

const BURSTS: Window[] = [
  [GUNS + 0.8, GUNS + 1.7],
  [GUNS + 2.4, GUNS + 3.5],
];

const CRAFT: [kind: number, ahead: number, right: number, speed: number][] = [
  [0, 0.004, -0.0105, 1],
  [1, 0.0135, 0.006, 1.06],
  [3, -0.03, 0.022, 0.96],
  [2, -0.052, -0.026, 0.92],
  [0, -0.066, 0.007, 1.04],
  [1, -0.085, 0.041, 1.02],
  [2, -0.13, 0.026, 1],
  [3, -0.155, -0.047, 0.95],
  [0, -0.115, -0.012, 1.03],
  [1, -0.18, 0.006, 1],
];

const CONVOYS: [kind: number, ahead: number, right: number][] = [
  [4, 0, 0],
  [4, -0.27, -0.12],
  [2, 0.005, 0.064],
  [0, 0.056, -0.022],
  [1, 0.024, -0.066],
  [3, -0.144, 0.045],
  [2, 0.14, 0.05],
  [0, -0.025, -0.07],
  [1, -0.15, -0.055],
  [2, -0.31, 0.06],
];

interface Man {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  pose: number;
  tone: number;
  size: number;
  drop: number;
}

function queues(thin: number): Man[] {
  const men: Man[] = [];
  let i = 0;
  const post = (u: number, d: number, yaw: number) => {
    i++;
    const [x, , z] = at(u, d);
    men.push({
      x,
      y: dune(u, d),
      z,
      yaw: yaw + (noise(i * 3.7) - 0.5) * 0.9,
      phase: noise(i * 5.9) * 40,
      pose: Math.floor(noise(i * 9.1) * 5),
      tone: 0.72 + noise(i * 2.3) * 0.5,
      size: 0.95 + noise(i * 7.1) * 0.1,
      drop: noise(i * 4.3),
    });
  };
  for (const [u, from] of [
    [0.021, -0.02],
    [-0.055, 0.01],
    [-0.13, 0.0],
    [-0.3, 0.02],
    [0.2, -0.01],
    [-0.5, 0.03],
  ] as const)
    for (let d = from; d < 0.438; d += 0.0021 * thin) {
      const bent = u + 0.006 * Math.sin(d * 19 + u * 40);
      for (let k = 0; k < 3; k++)
        if (noise(i * 1.9 + k) > 0.12)
          post(
            bent + (k - 1) * 0.0011 + (noise(i * 2.7 + k) - 0.5) * 0.0006,
            d + (noise(i * 6.7 + k) - 0.5) * 0.0012,
            OUTWARD
          );
        else i++;
    }
  for (let g = 0; g < 26; g++) {
    const u = -0.62 + noise(g * 3.1) * 1.1;
    const d = 0.0 + noise(g * 7.7) * 0.2;
    if (Math.abs(u - 0.03) < 0.035) continue;
    for (let k = 0; k < 7; k++)
      post(
        u + (noise(g + k * 3.3) - 0.5) * 0.008,
        d + (noise(g + k * 5.1) - 0.5) * 0.008,
        noise(g * k) * 6.28
      );
  }
  return men;
}

function hold(
  shot: Shot,
  t: number,
  eye: Triple,
  look: Triple,
  upright?: Triple
) {
  if (upright)
    shot.follow = [
      [t, ...upright],
      [t + 1, ...upright],
    ];
  shot.eye = [
    [t, ...eye],
    [t + 1, ...eye],
  ];
  shot.look = [
    [t, ...look],
    [t + 1, ...look],
  ];
}

function mix(a: Triple, b: Triple, k: number): Triple {
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function axes({ yaw, pitch }: Heading) {
  const c = Math.cos(pitch);
  const s = Math.sin(pitch);
  const f: Triple = [Math.sin(yaw) * c, s, Math.cos(yaw) * c];
  const u: Triple = [-Math.sin(yaw) * s, c, -Math.cos(yaw) * s];
  const r: Triple = [-Math.cos(yaw), 0, Math.sin(yaw)];
  return (p: Heading, ahead: number, right: number, up: number): Triple => [
    p.x + f[0] * ahead + r[0] * right + u[0] * up,
    p.y + f[1] * ahead + r[1] * right + u[1] * up,
    p.z + f[2] * ahead + r[2] * right + u[2] * up,
  ];
}

const cue = (
  when: number,
  kind: SoundCue["kind"],
  level: number,
  more: Partial<SoundCue> = {}
): SoundCue => ({ at: when, kind, level, ...more });

const scene: CineDef = {
  heavy: ZIGZAG + 3,
  shots,
  labels: [
    {
      text: { en: "East Mole", es: "Espigón este" },
      from: BERTH + 0.5,
      to: SHIPS - 0.5,
      at: (_t, out) => out.set(...mole(0.68, 0, 0.0125)),
    },
    {
      text: { en: "Dover", es: "Dover" },
      from: DOVER + 1,
      to: DUSK - 0.6,
      at: (_t, out) => out.set(...strait(0.76, -0.06, 0.114)),
    },
  ],
  cues: [
    cue(0, "shore", 0.62, { length: 10.6, offset: 3, fade: [1, 0.9] }),
    cue(0, "wind", 0.5, { length: 5.8, offset: 4, fade: [1, 0.8] }),
    cue(0, "drone", 0.3, { length: 5, distance: 0.7, fade: [1.2, 1.4] }),
    cue(2.8, "far", 0.5, { distance: 0.8, pan: 0.3 }),
    cue(3.9, "sand", 0.42, { distance: 0.75, pan: 0.45 }),
    cue(RAID - 2, "siren", 0.8, {
      length: 4.05,
      pan: -0.1,
      fade: [0.2, 0.45],
    }),
    cue(RAID + 2.2, "boom", 0.85, {
      distance: 0.2,
      length: 0.75,
      fade: [0, 0.5],
    }),
    cue(RAID + 2.2, "sand", 1.15, {
      distance: 0.05,
      length: 0.55,
      fade: [0, 0.3],
    }),
    cue(RAID + 2.5, "sand", 0.6, {
      distance: 0.1,
      offset: 0.3,
      length: 1.5,
      fade: [0.12, 0.9],
    }),
    cue(RAID + 2.86, "blast", 0.85, {
      length: 0.6,
      pan: 0.2,
      rate: 1.25,
      fade: [0, 0.4],
    }),
    cue(RAID + 2.87, "sand", 1, { distance: 0.1, pan: 0.2, rate: 1.24 }),
    cue(RAID + 2.86, "boom", 0.45, {
      distance: 0.4,
      length: 0.8,
      rate: 1.18,
      fade: [0, 0.5],
    }),
    cue(RAID + 3.9, "far", 0.4, { distance: 0.8, pan: 0.3 }),
    cue(MOLE - 0.5, "boots", 0.74, { pan: 0.05 }),
    cue(MOLE - 0.4, "sea", 0.5, { length: 23, offset: 4, fade: [0.8, 0.9] }),
    ...(
      [
        [MOLE + 1.8, 0.7, 0.35],
        [MOLE + 3.5, 0.75, -0.4],
        [MOLE + 4.8, 0.45, 0.4],
        [BERTH + 1.3, 0.7, -0.45],
        [BERTH + 2.8, 0.6, 0.3],
        [BERTH + 3.9, 0.75, -0.2],
        [SHIPS + 1.5, 0.55, 0.45],
        [SHIPS + 3.2, 0.7, -0.4],
        [SHIPS + 4.8, 0.6, 0.35],
        [WADE + 2, 0.18, -0.4],
        [WADE + 4.4, 0.16, 0.35],
      ] as const
    ).flatMap(([when, level, pan], i) => {
      const rate = [
        0.9, 1.12, 0.8, 1.02, 0.86, 1.2, 0.96, 0.78, 1.08, 0.84, 0.94,
      ][i]!;
      const distance = i > 8 ? 0.9 : 0.2;
      return [
        cue(when, "depth", level * 0.6, {
          length: 0.4,
          pan,
          rate: 1.9 - rate,
          fade: [0, 0.28],
        }),
        cue(when + 0.06, "splash", level, {
          length: 0.5,
          pan,
          distance,
          rate,
          fade: [0, 0.3],
        }),
        cue(when + 0.3, i % 2 ? "fall" : "splash", level * 0.5, {
          length: 0.75,
          offset: i % 2 ? 0.1 + 0.07 * i : 0.25 + 0.02 * i,
          pan,
          distance,
          rate: 1.95 - rate,
          fade: [0.14, 0.5],
        }),
      ];
    }),
    cue(BERTH - 0.4, "boots", 0.5, {
      length: 5.2,
      offset: 0.6,
      distance: 0.4,
      pan: 0.3,
      fade: [0.6, 0.9],
    }),
    cue(BERTH - 0.9, "siren", 0.6, { distance: 0.5, pan: 0.3, rate: 1.05 }),
    cue(BERTH + 0.25, "gunfire", 0.44, { length: 0.6, distance: 0.4 }),
    cue(BERTH + 1.95, "gunfire", 0.42, {
      length: 0.55,
      distance: 0.4,
      rate: 0.94,
    }),
    cue(BERTH + 3.6, "gunfire", 0.4, { length: 0.5, distance: 0.45 }),
    cue(SHIPS - 0.3, "engine", 1.05, {
      length: 7,
      offset: 2,
      pan: -0.15,
      fade: [0.6, 0.9],
    }),
    cue(SHIPS + 2.1, "far", 0.36, { distance: 1.2, pan: 0.4 }),
    cue(WADE - 0.4, "engine", 0.42, {
      length: 7.2,
      offset: 8,
      distance: 0.5,
      pan: 0.4,
      fade: [0.8, 0.9],
    }),
    cue(WADE - 0.3, "surf", 0.7, { length: 7.1, offset: 4, fade: [0.8, 0.5] }),
    cue(PEEL - 0.4, "drone", 1, { length: 3.4, offset: 2, fade: [0.5, 0.6] }),
    cue(PEEL - 0.2, "wind", 0.85, { length: 6, offset: 2, fade: [0.6, 0.6] }),
    cue(DIVE - 1.2, "siren", 1.3, {
      length: 4.2,
      rate: 0.94,
      fade: [0, 0.5],
    }),
    cue(ZIGZAG - 0.3, "sea", 0.5, { length: 6.1, offset: 9, fade: [0.4, 0.8] }),
    cue(ZIGZAG + 0.1, "siren", 0.36, { distance: 0.5, pan: -0.2, rate: 1.04 }),
    ...FALLS.flatMap(([when, ahead, right, size], i) => {
      const pan = ahead * -5;
      const distance = right > 0 ? 0.02 : 0.2;
      const rate = [0.88, 1, 0.8, 1.06, 0.92, 0.84, 1.12][i]!;
      return [
        cue(when + 0.2, "depth", 0.36 * size, {
          length: 0.42,
          pan,
          rate: 1.9 - rate,
          fade: [0, 0.25],
        }),
        cue(when + 0.24, "splash", 0.6 * size, {
          length: 0.45,
          pan,
          distance,
          rate,
          fade: [0, 0.2],
        }),
        cue(when + 0.46, "splash", 0.3 * size, {
          length: 0.42,
          offset: 0.24,
          pan,
          distance,
          rate,
          fade: [0.06, 0.32],
        }),
      ];
    }),
    cue(ZIGZAG + 1.98, "boom", 0.6, { length: 0.6, fade: [0, 0.4] }),
    cue(ZIGZAG + 0.2, "gunfire", 0.62, { length: 0.6, distance: 0.12 }),
    cue(ZIGZAG + 2.25, "gunfire", 0.56, { length: 0.5, distance: 0.12 }),
    cue(ZIGZAG + 3.75, "gunfire", 0.6, {
      length: 0.6,
      distance: 0.12,
      rate: 0.95,
    }),
    cue(COVER - 0.3, "wind", 0.95, {
      length: 12.2,
      offset: 5,
      fade: [0.6, 0.9],
    }),
    cue(COVER - 0.5, "flyby", 1.05),
    cue(GUNS + 0.8, "gunfire", 1, { length: 0.9, fade: [0, 0.12] }),
    cue(GUNS + 2.4, "gunfire", 1, { length: 1.1, rate: 1.03, fade: [0, 0.14] }),
    cue(HIT + 0.05, "blast", 0.42, { length: 1, fade: [0, 0.7] }),
    cue(HIT + 0.1, "fire", 0.8, {
      length: SEA - HIT,
      offset: 3,
      fade: [0.2, 0.5],
    }),
    cue(GUNS + 1.7, "flyby", 0.8, { rate: 0.96, pan: 0.2 }),
    cue(SEA + 0.32, "boom", 0.95, {
      distance: 0.12,
      length: 1.7,
      fade: [0, 1.1],
    }),
    cue(SEA + 0.36, "splash", 0.9, { distance: 0.1, length: 1.7, rate: 0.84 }),
    cue(CONVOY - 0.5, "sea", 0.85, { length: 10, offset: 2, fade: [0.9, 1.2] }),
    cue(CONVOY - 0.4, "engine", 0.95, {
      length: 9.6,
      offset: 5,
      distance: 0.15,
      rate: 0.8,
      fade: [1, 4.6],
    }),
    cue(CONVOY - 0.3, "drone", 0.2, {
      length: 4.4,
      distance: 1.1,
      pan: 0.3,
      fade: [1.2, 2],
    }),
    cue(DOVER - 0.6, "gulls", 0.47, {
      length: 6.2,
      pan: 0.2,
      fade: [0.6, 1.4],
    }),
    cue(DUSK - 0.7, "shore", 0.95, {
      length: 9.7,
      offset: 8,
      fade: [1.2, 4.2],
    }),
    cue(DUSK - 0.5, "wind", 0.8, { length: 9.5, offset: 6, fade: [1.2, 4.4] }),
    cue(DUSK + 2.3, "far", 0.75, { distance: 1.1, pan: -0.5 }),
    cue(DUSK + 4.6, "far", 0.55, { distance: 1.5, pan: -0.4 }),
  ],
  async build(stage) {
    const { env, scene: root } = stage;
    const relief: Relief = {
      size: 1,
      span: 52,
      meters: new Float32Array(1),
      height: () => 0,
    };
    const quilt = new Quilt(stage.mobile ? 512 : 1024);
    stage.keep(quilt.texture);
    await stage.breathe();
    const water: Object3D[] = [];
    const mirror = new Mirror(stage, water);
    const wash = new Wash();
    const coast = createCoast(
      env,
      stage.keep(reliefTexture(relief)),
      quilt,
      mirror
    );
    const add = <T extends Object3D>(mesh: T) => {
      root.add(mesh);
      return mesh;
    };
    const shoreland = add(
      coast.land(
        reliefMesh(relief, stage.mobile ? 260 : 420, 24, (x, z) =>
          dune(...coastal(x, z))
        )
      )
    );
    await stage.breathe();
    const ocean = new Ocean(stage, wash, mirror, {
      deep: 0x12323a,
      crest: 0x4a7a72,
      height: 0.55,
      wind: 262,
      foam: 0.5,
      surf: SURF_GLSL,
    });
    add(ocean.mesh);
    water.push(shoreland, ocean.mesh);
    const fx = new Fx(stage, stage.mobile ? 1500 : 2600);
    scene.floor = (x, z) =>
      Math.max(ocean.height(x, z), dune(...coastal(x, z)));

    await stage.breathe();
    const spits = new Flight(stage, spitfire(), 6);
    await stage.breathe();
    const bombers = new Flight(stage, stuka(), 12);
    const spent = new Flight(stage, stuka(false), 8);
    const flights = [spits, bombers, spent];
    await stage.breathe();
    const laden = new Herd(stage, destroyer(true), 3);
    await stage.breathe();
    const escorts = new Herd(stage, destroyer(false), 8);
    const boats = [cruiser(), lifeboat(), trawler(), barge()].map(
      (geometry) => new Herd(stage, geometry, 9)
    );
    await stage.breathe();
    const whalers = new Herd(stage, whaler(), 4);
    const bays = new Herd(stage, moleBay(), 120);
    const lamps = new Herd(stage, lamp(), 12);
    const planks = new Herd(stage, gangway(), 3);
    await stage.breathe();
    const homes = [2, 5, 9].map((seed) => new Herd(stage, villa(seed), 70));
    const steeples = new Herd(stage, church(), 3);
    const light = new Herd(stage, lantern(), 1);
    const tanks = new Herd(stage, oilTank(), 6);
    const trucks = new Herd(stage, truck(), 40);
    const bombs = new Herd(stage, stick(), 10);
    await stage.breathe();
    const relics = new Herd(stage, litter(), 40);
    const rifles = new Herd(stage, rifle(), 26);
    const cliffs = new Herd(stage, whiteCliffs(stage.mobile ? 420 : 760), 1, 1);
    const herds = [
      laden,
      escorts,
      ...boats,
      whalers,
      bays,
      lamps,
      planks,
      ...homes,
      steeples,
      light,
      tanks,
      trucks,
      bombs,
      relics,
      rifles,
      cliffs,
    ];
    await stage.breathe();
    const army = new Company(
      stage,
      [
        {},
        { coat: true },
        { arms: "free", pack: false },
        { coat: true, arms: "free" },
        { arms: "free", bandage: true, pack: false },
      ],
      stage.mobile ? [16, 60, 1000] : [30, 140, 2100]
    );
    await stage.breathe();
    const waders = new Company(
      stage,
      [
        { arms: "up", pack: false },
        { arms: "up", coat: true, pack: false },
      ],
      [22, 30, 60],
      [0.03, 0.08]
    );
    const crews = [army, waders];

    const w = (index: number): Window => [
      shots[index]!.at,
      shots[index + 1]?.at ?? END + 1,
    ];
    for (const [u, d, s, tone] of [
      [-2.25, -0.42, 6.4, 0.012],
      [-1.95, -0.3, 5, 0.02],
      [-1.5, -0.36, 3.2, 0.05],
    ] as const)
      fx.blaze(at(u, d, 0.006), 0, CONVOY, s, {
        tone,
        lead: 100,
        every: 1.05,
        life: 96,
        flames: 0.22,
        rise: 2.3,
        spread: 0.012,
      });

    for (const [when, u, d, s] of [
      [1.1, -0.19, 0.6, 1.5],
      [2.6, 0.02, 0.68, 1.3],
      [4, -0.3, 0.56, 1.7],
    ] as const)
      fx.splash(when, at(u, d), s, w(0));
    for (const [when, u, d, s] of [
      [3.1, -0.2, 0.26, 0.9],
      [RAID + 1.9, -0.05, 0.2, 1],
      [RAID + 2.35, -0.098, 0.25, 1.15],
    ] as const) {
      const window = when < RAID ? w(0) : w(1);
      fx.bomb(when, at(u, d, sand(d)), s * 0.6, {
        tone: 2.12,
        smoke: 1.1,
        glare: 0.5,
        grit: 0.42,
        window,
      });
      fx.splash(when, at(u, d, sand(d)), s * 1.15, window, 2.28);
    }
    fx.splash(RAID + 2.9, at(-0.16, 0.44), 1.6, w(1));

    for (const [when, a, r, s] of [
      [MOLE + 1.5, 0.375, -0.026, 1.2],
      [MOLE + 3.1, 0.34, 0.03, 1.5],
      [MOLE + 4.2, 0.28, -0.05, 1.7],
    ] as const)
      fx.splash(when, mole(a, r, 0), s, w(2));
    for (const [when, a, r, s] of [
      [BERTH + 0.9, 0.66, 0.055, 2],
      [BERTH + 2.3, 0.6, -0.04, 1.8],
      [BERTH + 3.4, 0.78, 0.062, 1.7],
    ] as const)
      fx.splash(when, mole(a, r, 0), s, w(3));
    for (const [when, a, r, s] of [
      [SHIPS + 1, -0.12, 0.075, 1.6],
      [SHIPS + 2.7, -0.1, -0.055, 1.9],
      [SHIPS + 4.4, -0.05, 0.07, 1.7],
    ] as const)
      fx.splash(when, fleet(a, r, 0), s, w(4));
    for (const [when, u, d, s] of [
      [WADE + 1.7, 0.07, 0.4, 1.1],
      [WADE + 4.1, -0.035, 0.4, 1.3],
    ] as const)
      fx.splash(when, at(u, d), s, w(5));

    const puffs = (
      index: number,
      many: number,
      where: (i: number) => Triple,
      s = 1
    ) => {
      const [from, to] = w(index);
      for (let i = 0; i < many; i++)
        fx.flak(
          from - 1.5 + ((to - from + 1) * i) / many + noise(i * 3.1) * 0.3,
          where(i),
          s,
          w(index)
        );
    };
    const cluster =
      (
        base: (a: number, r: number, y: number) => Triple,
        a: number,
        r: number,
        y: number,
        wide: number,
        tall: number
      ) =>
      (i: number) =>
        base(
          a + (noise(i * 3.7) - 0.5) * wide,
          r + (noise(i * 5.3) - 0.5) * wide,
          y + (noise(i * 8.9) - 0.5) * tall
        );
    puffs(3, 9, cluster(mole, 0.35, -0.1, 0.3, 0.5, 0.12), 1.1);
    puffs(4, 9, cluster(fleet, -0.75, 0.1, 0.32, 0.8, 0.14), 1.2);
    puffs(6, 10, cluster(sky, -0.6, 0.12, 2.5, 0.35, 0.16));
    puffs(7, 16, cluster(sky, -0.34, 0.02, 0.95, 0.3, 0.7), 0.9);
    puffs(8, 14, cluster(sky, 0.1, 0.05, 0.26, 0.4, 0.16));

    const battery = (
      index: number,
      many: number,
      from: (t: number) => Triple,
      toward: (i: number) => Triple
    ) => {
      const [start, stop] = w(index);
      for (let b = 0; b < many; b++) {
        const when = start - 0.6 + ((stop - start) * b) / many;
        const aimed = toward(b);
        for (let i = 0; i < 7; i++) {
          const birth = when + i * 0.075;
          const wide = (k: number) => (noise(b * 7 + i * 3.1 + k) - 0.5) * 0.02;
          fx.tracer(
            birth,
            from(birth),
            [aimed[0] + wide(1), aimed[1] + wide(2), aimed[2] + wide(3)],
            0.6,
            w(index),
            { life: 1.1 }
          );
        }
      }
    };
    battery(
      3,
      6,
      () => mole(0.725, 0.0102, 0.0072),
      cluster(mole, 0.35, -0.1, 0.3, 0.3, 0.1)
    );
    battery(
      8,
      18,
      (t) => weaving(t)(-0.012, 0, 0.0076),
      cluster(sky, 0.06, 0.02, 0.25, 0.22, 0.12)
    );
    battery(
      8,
      15,
      (t) => weaving(t)(0.018, 0, 0.0105),
      cluster(sky, -0.05, 0, 0.35, 0.2, 0.12)
    );

    for (const [when, a, r, s] of FALLS)
      fx.splash(when, weaving(when)(a, r, 0), s, w(8));
    for (let when = ZIGZAG - 1; when < COVER; when += 0.04) {
      const ship = weaving(when);
      const [ox, , oz] = ship(0, 0, 0);
      for (const side of [-1, 1]) {
        const [x, , z] = ship(0.0452, side * 0.0006, 0);
        const out = side * (0.0022 + 0.0022 * noise(when * 17 + side));
        const [vx, , vz] = ship(KNOTS * (0.55 + 0.3 * noise(when * 7)), out, 0);
        fx.add({
          kind: 1,
          birth: when,
          life: 1 + 0.6 * noise(when * 31 + side),
          x,
          y: 0.0008,
          z,
          vx: vx - ox,
          vy: 0.0035 + 0.0045 * noise(when * 13 + side),
          vz: vz - oz,
          drag: 0.3,
          fall: 0.9,
          drift: 0.4,
          size: 0.0006,
          grow: 0.0034,
          tone: 0.95,
          alpha: 0.75,
          from: w(8)[0],
          to: w(8)[1],
        });
      }
    }

    const chase = heading();
    const prey = heading();
    for (const [from, to] of BURSTS)
      for (let when = from; when < to; when += 0.045) {
        const p = fly(SECTION, when, chase);
        const q = fly(PREY, when + 0.09, prey);
        const place = axes(p);
        for (const side of [-1, 1]) {
          const muzzle = place(p, 0.0012, side * 0.0029, -0.0002);
          const wide = (noise(when * 57 + side) - 0.5) * 0.0022;
          const high = (noise(when * 91 + side) - 0.5) * 0.0018;
          fx.tracer(
            when,
            muzzle,
            [q.x + wide, q.y + high, q.z + wide],
            0.85,
            w(10),
            { life: 0.3, size: 0.0001 }
          );
        }
        if (when > from + 0.35 && noise(when * 23) > 0.45) {
          const hit = axes(q)(
            q,
            (noise(when * 3) - 0.6) * 0.006,
            (noise(when * 5) - 0.5) * 0.007,
            0.0004
          );
          fx.flash(when + 0.1, hit, 0.09, 0.07);
        }
      }
    for (let when = GUNS + 0.2; when < GUNS + 2.7; when += 0.085) {
      if (noise(Math.floor(when * 1.7)) < 0.35) continue;
      const p = fly(PREY, when, prey);
      const q = fly(SECTION, when, chase);
      const from = axes(p)(p, -0.0016, 0, 0.0011);
      const wide = (noise(when * 41) - 0.5) * 0.008;
      fx.tracer(
        when,
        from,
        [q.x + wide, q.y + 0.003 + wide * 0.5, q.z - wide],
        0.65,
        w(10),
        { life: 0.36, size: 0.00008 }
      );
    }
    const tail = (t: number, out: Triple) => {
      const p = fly(PREY, t, prey);
      const [x, y, z] = axes(p)(p, 0.001, 0, -0.0002);
      out[0] = x;
      out[1] = y;
      out[2] = z;
    };
    for (const [index, size] of [
      [10, 0.55],
      [11, 0.95],
    ] as const)
      fx.trail(tail, HIT, SEA, size, {
        tone: 0.03,
        every: 0.018,
        life: 5.5,
        heat: 0.92,
        alpha: 0.85,
        window: w(index),
      });
    fx.trail(tail, HIT - 1.1, HIT, 0.4, {
      tone: 0.75,
      every: 0.03,
      life: 1.6,
      alpha: 0.4,
      window: w(10),
    });
    fx.splash(SEA, duel(0.645, 0.034, 0), 1.7, w(11));
    fx.bomb(SEA + 0.05, duel(0.645, 0.034, 0.001), 0.6, {
      tone: 0.05,
      glare: 0.32,
      window: w(11),
    });

    for (const [u, d, s, tone] of [
      [-0.55, -0.12, 1.6, 0.06],
      [-1.6, -0.3, 3.4, 0.03],
      [-2.2, -0.4, 4.4, 0.02],
    ] as const)
      fx.blaze(at(u, d, 0.004), DUSK, END, s, {
        tone,
        lead: 90,
        every: 1,
        life: 84,
        flames: s < 2 ? 0.3 : 0.15,
        rise: 1.7,
        spread: 0.01,
      });
    fx.blaze(at(-0.09, 0.05, 0.004), DUSK, END, 0.5, {
      tone: 0.1,
      lead: 30,
      every: 0.5,
      life: 26,
      flames: 0.4,
      rise: 0.8,
      spread: 0.004,
    });

    const men = queues(stage.mobile ? 1.8 : 1);
    const here = heading();
    const there = heading();
    let look = -1;

    return (t) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      env.uTime.value = t;
      if (look !== index) {
        look = index;
        stage.mood(MOODS[index]!, 1);
        env.uCover.value = CLOUD[index]!;
        env.uSlab.value.set(3.6, 4.6);
        env.uGap.value = env.uHole.value = env.uShock.value = 0;
        env.uBurstLight.value.setRGB(0, 0, 0);
        fx.wind[0] = 0.0034;
        fx.wind[1] = 0.0004;
        const channel = index === 12 || index === 13;
        shoreland.visible = !channel;
        coast.uniforms.uPlace.value = PLACE.dunes;
        ocean.uniforms.uSurf.value = channel ? 0 : index === 5 ? 0.3 : 1;
        ocean.uniforms.uSilt.value = 0;
        ocean.uniforms.uCaps.value = index >= 12 ? 0.3 : 0.4;
        if (index >= 12) stage.ambient.intensity = 2.2;
      }
      if (index === 0) stage.shadow(...flat(at(0, 0.18)), 0.2);
      else if (index === 1) stage.shadow(...flat(at(0.0, 0.13)), 0.09);
      else if (index === 2) stage.shadow(...flat(mole(0.4, 0, 0)), 0.05);
      else if (index === 3) stage.shadow(...flat(mole(0.76, 0, 0)), 0.1);
      else if (index === 5) stage.shadow(...flat(at(0.014, 0.44)), 0.02);
      else if (index === 14) stage.shadow(...flat(at(0.025, 0.2)), 0.05, 0.001);

      wash.begin();
      for (const item of [...flights, ...herds]) item.begin();

      let shake = 0;
      if (index === 1) raid(t, shot);
      else if (index === 2) tramp(t, shot);
      else if (index === 4) flotilla(t, shot);
      else if (index === 6) peel(t, shot);
      else if (index === 7) plunge(t, shot);
      else if (index === 8) zigzag(t, shot);
      else if (index === 9) section(t, shot);
      else if (index === 10) guns(t, shot);
      else if (index === 11) down(t, shot);
      else if (index === 12) convoy(t, shot);
      else if (index === 13) dover(t, shot);

      const eye = eyeAt(shot, t);
      for (const crew of crews) crew.begin(eye);
      if (index < 6) {
        beach(t, index);
        harbour(t, index);
        offing(t);
        if (index === 0) {
          overhead(t);
          file(t);
        }
        if (index === 2) column(t);
        if (index === 3) berth(t);
        if (index === 5) wade(t);
      } else if (index < 12) {
        harbour(t, index);
        offing(t);
      } else if (index === 14) left();
      for (const crew of crews) crew.end();
      for (const item of [...flights, ...herds]) item.end();

      let glow = 0;
      const spark = (when: number, place: Triple, power: number) => {
        if (t <= when) return;
        const flash = power * Math.exp(-(t - when) / 0.13);
        if (flash <= glow) return;
        glow = flash;
        env.uBurstPos.value.set(...place);
      };
      if (index === 1) {
        spark(RAID + 1.9, at(-0.05, 0.2, 0.01), 0.012);
        spark(RAID + 2.35, at(-0.098, 0.25, 0.01), 0.014);
        for (const when of [RAID + 1.9, RAID + 2.35])
          if (t > when + 0.12)
            shake += 0.012 * Math.exp(-(t - when - 0.12) * 4.2);
      } else if (index === 0) spark(3.1, at(-0.2, 0.26, 0.01), 0.012);
      else if (index === 8)
        for (const [when] of FALLS)
          if (t > when + 0.1)
            shake += 0.004 * Math.exp(-(t - when - 0.1) * 4.5);
      if (index === 7) shake += 0.0016;
      if (index === 10)
        for (const [from, to] of BURSTS)
          if (t > from && t < to) shake += 0.0014;
      env.uBurstLight.value.setRGB(glow, glow * 0.62, glow * 0.28);

      frameShot(stage.camera, shot, t, shake);
      ocean.update(t);
      fx.update(t);
      mirror.on = false;
      stage.exposure = index === 14 ? 1.62 : index >= 12 ? 1.5 : 1.6;
      stage.saturation = index === 14 ? 1.06 : 1.16;
      stage.vignette = index === 14 ? 0.3 : 0.2;
      stage.bloom = 0.03;
      stage.flash = 0;
    };

    function eyeAt(shot: Shot, t: number): Triple {
      const keys = shot.eye;
      const a = keys[0]!;
      const b = keys[keys.length - 1]!;
      const u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0] || 1)));
      return mix([a[1], a[2], a[3]], [b[1], b[2], b[3]], u);
    }

    function beach(t: number, index: number) {
      const [wx, , wz] = at(0.02, 0.43);
      for (const man of men) {
        let pitch = 0;
        let lift = 0;
        if (index === 1) {
          const down = ramp(
            RAID + 0.9 + man.drop * 0.8,
            RAID + 1.4 + man.drop * 0.8,
            t
          );
          pitch = -1.46 * down;
          lift = 0.00016 * down;
        }
        if (index === 5 && Math.hypot(man.x - wx, man.z - wz) < 0.05) continue;
        army.put(man.x, man.y + lift, man.z, man.yaw, man.pose, {
          phase: man.phase,
          tone: man.tone,
          size: man.size,
          stoop: 0.04,
          pitch,
        });
      }
      for (let i = 0; i < 11; i++)
        trucks.put(
          ...at(0.31, 0.318 + i * 0.0076, sand(0.318 + i * 0.0076) - 0.0002),
          OUTWARD + (noise(i * 3.3) - 0.5) * 0.05
        );
      for (let i = 0; i < 20; i++) {
        const u = -0.6 + noise(i * 4.9) * 1.1;
        const d = -0.015 + noise(i * 8.3) * 0.05;
        if (Math.abs(u - 0.045) < 0.03) continue;
        trucks.put(...at(u, d, dune(u, d)), noise(i * 6.1) * 6.28);
      }
      for (let i = 0; i < 26; i++) {
        const u = -0.3 + noise(i * 5.3) * 0.62;
        const d = 0.03 + noise(i * 9.7) * 0.24;
        relics.put(...at(u, d, sand(d)), noise(i) * 6.28);
      }
    }

    function file(t: number) {
      for (let i = 0; i < 124; i++) {
        const gone = 0.0012 * t + noise(i * 3.1) * 0.0005;
        const d = -0.075 + Math.floor(i / 2) * 0.0021 + gone;
        const u = 0.0335 + (i % 2) * 0.0014 + (noise(i * 5.7) - 0.5) * 0.0004;
        army.put(
          ...at(u, d, dune(u, d)),
          OUTWARD + (noise(i * 2.1) - 0.5) * 0.16,
          Math.floor(noise(i * 9.1) * 5),
          {
            phase: gone * 3930 + noise(i * 1.3) * 6.28,
            stride: 0.86,
            stoop: 0.12,
            tone: 0.74 + noise(i * 2.3) * 0.45,
            size: 0.95 + noise(i * 7.1) * 0.1,
          }
        );
      }
    }

    function harbour(t: number, index: number) {
      for (let i = 0; i < 112; i++)
        bays.put(...mole(i * 0.012, 0, 0), OUTWARD, 0, 0);
      for (let i = 0; i < 11; i++)
        lamps.put(...mole(0.06 + i * 0.12, 0, 0), OUTWARD);
      light.put(...at(-1.36, -0.07, 0.004), 0);
      for (let i = 0; i < 6; i++)
        tanks.put(
          ...at(-1.9 - (i % 3) * 0.13, -0.27 - (i % 2) * 0.13, 0.004),
          0
        );
      steeples.put(...at(-1.62, -0.42, 0.004), 0.6, 0, 0, 1.6);
      steeples.put(...at(-0.98, -0.26, 0.004), 2.2);
      for (let i = 0; i < 200; i++) {
        const deep = i % 4;
        const u = -2.35 + noise(i * 3.7) * (deep ? 1.85 : 1.72);
        const d =
          deep === 0 ? -0.055 : -0.09 - deep * 0.045 - noise(i * 7.3) * 0.12;
        homes[i % 3]!.put(
          ...at(u, d, 0.0042),
          OUTWARD + Math.floor(noise(i * 2.9) * 2) * Math.PI
        );
      }
      if (index === 2 || index === 3) return;
      const [x, , z] = mole(0.74, 0.0102, 0);
      laden.put(x, 0, z, OUTWARD);
    }

    function offing(t: number) {
      for (const [i, [u, d, yaw, big]] of [
        [-0.35, 1.25, 0.5, 1],
        [0.55, 1.05, -0.8, 1],
        [0.1, 1.9, 2.6, 1],
        [1.35, 1.5, 0.3, 1],
        [-0.12, 0.86, 1.9, 0],
        [0.36, 0.8, -0.5, 0],
        [-0.42, 0.72, 0.9, 0],
        [0.7, 0.72, 2.2, 0],
        [-0.6, 1.02, 3, 0],
        [0.18, 1.12, 1.2, 0],
        [0.95, 0.9, 0, 0],
      ].entries()) {
        const go = (t - 30) * (big ? 0.0028 : 0.0021);
        const facing = OUTWARD + yaw!;
        const [x0, , z0] = at(u!, d!);
        const x = x0 + Math.sin(facing) * go;
        const z = z0 + Math.cos(facing) * go;
        const r = ocean.ride(x, z, facing, 0.03, 0.007);
        if (big) escorts.put(x, 0, z, facing);
        else boats[i % 4]!.put(x, r.y * 0.8, z, facing, r.pitch * 0.6, r.roll);
      }
    }

    function overhead(t: number) {
      for (let i = 0; i < 3; i++) {
        const [x, , z] = at(0.5 - 0.11 * t - i * 0.05, 0.9 + i * 0.05);
        bombers.put(
          x,
          0.34 + i * 0.012,
          z,
          EASTWARD + Math.PI,
          0.02,
          Math.sin(t + i) * 0.05
        );
      }
    }

    function raid(t: number, shot: Shot) {
      hold(
        shot,
        t,
        at(0.0325, 0.105 + 0.0006 * (t - RAID), 0.0042),
        at(-0.03, 0.158 + 0.002 * (t - RAID), 0.0066),
        at(-0.03, 0.174, 0.0066)
      );
      const legs: Leg[] = [
        [RAID - 1.5, ...at(0.36, -0.08, 0.42)],
        [RAID, ...at(0.19, 0.03, 0.19)],
        [RAID + 0.9, ...at(0.085, 0.11, 0.098)],
        [RAID + 1.8, ...at(-0.03, 0.2, 0.072)],
        [RAID + 3, ...at(-0.19, 0.33, 0.1)],
        [RAID + 5, ...at(-0.46, 0.52, 0.24)],
      ];
      const p = fly(legs, t, here);
      spent.put(p.x, p.y, p.z, p.yaw, p.pitch, p.roll * 0.5);
      for (const [when, u, d] of [
        [RAID + 1.9, -0.05, 0.2],
        [RAID + 2.35, -0.098, 0.25],
        [RAID + 2.9, -0.16, 0.44],
      ] as const) {
        const left = when - t;
        if (left <= 0 || left > 2.4) continue;
        const [x, , z] = at(u + 0.062 * left, d - 0.045 * left);
        bombs.put(
          x,
          sand(d) + 0.098 * left - 0.0049 * left * left * 0.4,
          z,
          Math.atan2(at(u, d)[0] - x, at(u, d)[2] - z),
          -0.9,
          0,
          1.7
        );
      }
    }

    function tramp(t: number, shot: Shot) {
      const s = t - MOLE;
      hold(
        shot,
        t,
        mole(0.4705 + 0.0008 * s, 0.0008 - 0.0003 * s, 0.00925 - 0.0001 * s),
        mole(0.452 + 0.0008 * s, 0.0001, 0.00765)
      );
    }

    function column(t: number) {
      const span = 0.24;
      const pace = 0.00125;
      for (let i = 0; i < 423; i++) {
        const rank = Math.floor(i / 3);
        const k = (i % 3) - 1;
        const base = rank * 0.0017 + (noise(i * 3.1) - 0.5) * 0.0006;
        const gone = base + pace * (t - MOLE);
        const a = 0.255 + (((gone % span) + span) % span);
        if (noise(i * 8.7) > 0.93) continue;
        const flinch = [MOLE + 1.55, MOLE + 3.15].reduce(
          (sum, when) =>
            sum + ramp(when, when + 0.2, t) * ramp(when + 1.1, when + 0.4, t),
          0
        );
        army.put(
          ...mole(a, k * 0.00092 + (noise(i * 5.7) - 0.5) * 0.0003, 0.00604),
          OUTWARD + (noise(i * 2.1) - 0.5) * 0.12,
          Math.floor(noise(i * 9.1) * 5),
          {
            phase: (base + pace * t) * 3930 + noise(i * 1.3) * 6.28,
            stride: 0.86,
            stoop: 0.1 + 0.34 * flinch,
            tone: 0.74 + noise(i * 2.3) * 0.45,
            size: 0.95 + noise(i * 7.1) * 0.1,
          }
        );
      }
    }

    function berth(t: number) {
      const [x, , z] = mole(0.74, 0.0102, 0);
      const r = ocean.ride(x, z, OUTWARD, 0.095, 0.009);
      laden.put(x, r.y * 0.6, z, OUTWARD, 0, r.roll * 0.4);
      const [x2, , z2] = mole(1.02 + 0.0035 * (t - BERTH), 0.052, 0);
      laden.put(x2, 0, z2, OUTWARD + 0.12);
      wash.wake(x2, z2, OUTWARD + 0.12, 0.095, 0.009, 0.6, 0.3);
      for (const a of [0.718, 0.752])
        planks.put(
          ...mole(a, 0.0036, 0.00485),
          OUTWARD - Math.PI / 2,
          -0.42,
          0,
          0.86
        );
      for (let i = 0; i < 12; i++) {
        const u = ((((t - BERTH) * 0.24 + i / 6) % 1) + 1) % 1;
        const a = i % 2 ? 0.718 : 0.752;
        army.put(
          ...mole(a, 0.0011 + 0.0049 * u, 0.00604 - 0.0023 * u),
          OUTWARD - Math.PI / 2,
          i,
          { phase: u * 19 + i, stride: 0.6, stoop: 0.12, tone: 0.9 }
        );
      }
      for (let i = 0; i < 330; i++) {
        const rank = Math.floor(i / 3);
        const a = 0.64 + rank * 0.0016;
        army.put(
          ...mole(
            a + (noise(i * 3.1) - 0.5) * 0.0007,
            ((i % 3) - 1) * 0.00092 + (noise(i * 5.7) - 0.5) * 0.0004,
            0.00604
          ),
          OUTWARD + (noise(i * 2.1) - 0.5) * 0.7,
          Math.floor(noise(i * 9.1) * 5),
          {
            phase: noise(i * 5.9) * 40,
            tone: 0.74 + noise(i * 2.3) * 0.45,
            size: 0.95 + noise(i * 7.1) * 0.1,
          }
        );
      }
      const p = fly(
        [
          [BERTH - 1, ...mole(-0.3, -0.45, 0.62)],
          [BERTH + 0.6, ...mole(0.16, -0.22, 0.33)],
          [BERTH + 2, ...mole(0.46, -0.05, 0.17)],
          [BERTH + 3.2, ...mole(0.74, 0.07, 0.16)],
          [SHIPS + 1, ...mole(1.1, 0.25, 0.27)],
        ],
        t,
        here
      );
      spent.put(p.x, p.y, p.z, p.yaw, p.pitch, p.roll * 0.6);
    }

    function craft(
      kind: number,
      [x, , z]: Triple,
      yaw: number,
      t: number,
      seed: number,
      strength = 0.8
    ) {
      const [l, b] = [
        [0.014, 0.0035],
        [0.013, 0.0035],
        [0.031, 0.0068],
        [0.026, 0.0062],
        [0.095, 0.0088],
      ][kind]!;
      const r = ocean.ride(x, z, yaw, l!, b!);
      const herd = kind === 4 ? laden : boats[kind]!;
      const calm = kind === 4 ? 0.5 : 1;
      herd.put(
        x,
        r.y * calm,
        z,
        yaw,
        r.pitch * calm + (kind === 4 ? 0 : Math.sin(t * 1.4 + seed) * 0.018),
        r.roll * calm +
          (kind === 4 ? 0 : Math.sin(t * 1.05 + seed * 2.1) * 0.035) +
          (kind === 3 ? 0.07 : 0)
      );
      wash.wake(x, z, yaw, l!, b!, strength, l! * 5);
    }

    function flotilla(t: number, shot: Shot) {
      const s = t - SHIPS;
      for (const [i, [kind, a, r, speed]] of CRAFT.entries())
        craft(
          kind,
          fleet(a + 0.0046 * speed * s, r, 0),
          OUTWARD + (noise(i * 3.3) - 0.5) * 0.12,
          t,
          i
        );
      hold(
        shot,
        t,
        fleet(0.0325 + 0.0052 * s, 0.0015 - 0.0009 * s, 0.0031),
        fleet(-0.03 + 0.0046 * s, 0.0025, 0.0052),
        fleet(-0.001 + 0.0046 * s, -0.0086, 0.0046)
      );
      stage.shadow(...flat(fleet(-0.01 + 0.0046 * s, 0, 0)), 0.045);
    }

    function wade(t: number) {
      const s = t - WADE;
      const [bx, , bz] = at(0.0195, 0.4425);
      const r = ocean.ride(bx, bz, EASTWARD, 0.0084, 0.0022);
      whalers.put(bx, r.y, bz, EASTWARD, r.pitch, r.roll * 1.6);
      const [lx, , lz] = at(0.034, 0.4545);
      const q = ocean.ride(lx, lz, EASTWARD - 0.5, 0.013, 0.0035);
      boats[1]!.put(lx, q.y, lz, EASTWARD - 0.5, q.pitch, q.roll);
      const [cx, , cz] = at(-0.03, 0.4785);
      const k = ocean.ride(cx, cz, 0.4, 0.014, 0.0035);
      boats[0]!.put(cx, k.y, cz, EASTWARD + 2.4, k.pitch, k.roll);
      wash.spot(bx, bz, 0.006, 0.35);
      for (let i = 0; i < 44; i++) {
        const lane = i % 2;
        const rank = Math.floor(i / 2);
        const d = 0.4385 - rank * 0.00155 + 0.00022 * s;
        const u =
          0.0165 +
          lane * 0.0042 +
          (noise(i * 3.3) - 0.5) * 0.0008 +
          rank * 0.00012;
        const deep = sand(d);
        waders.put(
          ...at(u, d, Math.max(deep, -0.00125)),
          OUTWARD + (noise(i * 2.9) - 0.5) * 0.3,
          i,
          {
            phase: s * 1.6 + noise(i * 4.7) * 6.28,
            stride: 0.34,
            stoop: 0.05,
            tone: 0.72 + noise(i * 1.9) * 0.4,
            size: 0.96 + noise(i * 6.1) * 0.09,
            roll: Math.sin(s * 1.2 + i) * 0.03,
          }
        );
      }
    }

    function stukas(t: number, i: number): Triple {
      const trio = Math.floor(i / 3);
      const k = i % 3;
      return sky(
        -0.85 + 0.0855 * (t - PEEL) - trio * 0.055 - (k ? 0.02 : 0),
        (trio === 0 ? 0 : trio === 1 ? 0.045 : -0.05) +
          (k === 0 ? 0 : k === 1 ? 0.021 : -0.021),
        2.6 +
          trio * 0.004 +
          (k ? 0.002 : 0) +
          Math.sin(t * 1.1 + i * 1.9) * 0.0007
      );
    }

    function peel(t: number, shot: Shot) {
      const p = fly(LEADER, t, here);
      const roll = 1.15 * ramp(0.5, 1.3, t - PEEL) * ramp(2.6, 1.7, t - PEEL);
      bombers.put(p.x, p.y, p.z, p.yaw, p.pitch, p.roll * 0.3 + roll);
      for (let i = 1; i < 9; i++) {
        const lag = i < 3 ? 0.75 * i : 9;
        const [x, y, z] = stukas(t, i);
        if (t - lag > PEEL + 0.4) {
          const q = fly(LEADER, t - lag, there);
          const from = stukas(PEEL + 0.4 + lag, i);
          const base = fly(LEADER, PEEL + 0.4, heading());
          const r = 1.15 * ramp(0.5, 1.3, t - lag - PEEL);
          const z0 = fly(LEADER, t - lag, there);
          bombers.put(
            z0.x + from[0] - base.x,
            z0.y + from[1] - base.y,
            z0.z + from[2] - base.z,
            q.yaw,
            q.pitch,
            r * ramp(2.6, 1.7, t - lag - PEEL)
          );
        } else
          bombers.put(
            x,
            y,
            z,
            OUTWARD,
            0.015,
            Math.sin(t * 0.8 + i * 2.7) * 0.035
          );
      }
      const [lx, ly, lz] = stukas(t, 0);
      const s = t - PEEL;
      const down = ramp(0.6, 1.2, s);
      const [ox, , oz] = sky(0.021 + s * 0.002, 0.026, 0);
      const [bx, , bz] = sky(0, 0, 0);
      const look = mix([lx, ly - 0.001, lz], [p.x, p.y, p.z], down);
      const chase = ramp(0.7, 1.6, s);
      const wide = 1 + 0.7 * ramp(1.2, 2.4, s);
      const [cx, , cz] = sky(0.013 * wide, 0.024 * wide, 0);
      hold(
        shot,
        t,
        mix(
          [lx + ox - bx, ly + 0.0085, lz + oz - bz],
          [p.x + cx - bx, p.y + 0.0125 * wide, p.z + cz - bz],
          chase
        ),
        look
      );
      stage.shadow(lx, lz, 0.05, ly);
    }

    function wing(t: number, gaps: readonly number[]) {
      for (const [i, side] of [0, 0.016, -0.014, 0.012].entries()) {
        const lag = gaps[i]!;
        const p = fly(PLUNGE, t - lag, there);
        if (t - lag < DIVE - 2) continue;
        const gone = t - lag > LOOSE;
        const c = Math.cos(OUTWARD);
        const s = Math.sin(OUTWARD);
        (gone ? spent : bombers).put(
          p.x - c * side,
          p.y,
          p.z + s * side,
          p.yaw,
          p.pitch,
          p.roll * 0.3 + Math.sin(t * 1.3 + i) * 0.05
        );
        const fall = t - lag - LOOSE;
        if (fall > 0 && fall < 3) {
          const q = fly(PLUNGE, LOOSE, there);
          const v = 0.262;
          const sp = Math.cos(q.pitch) * v;
          const y =
            q.y - 0.00112 + Math.sin(q.pitch) * v * fall - 0.0049 * fall * fall;
          if (y > 0)
            bombs.put(
              q.x + Math.sin(q.yaw) * sp * fall - c * side,
              y,
              q.z + Math.cos(q.yaw) * sp * fall + s * side,
              q.yaw,
              q.pitch - 0.06 * fall,
              0,
              1.75
            );
        }
      }
    }

    function plunge(t: number, shot: Shot) {
      wing(t, [0, 0.34, 0.62, 1.05]);
      const p = fly(PLUNGE, t, here);
      const place = axes(p);
      const s = (t - DIVE) / (ZIGZAG - DIVE);
      hold(
        shot,
        t,
        place(p, 0.0205 - 0.004 * s, 0.0085 + 0.002 * s, -0.0058 + 0.001 * s),
        place(p, -0.006, -0.0004, 0.0006)
      );
      stage.shadow(p.x, p.z, 0.016, p.y);
      warship(t);
    }

    function warship(t: number) {
      const s = weave(t);
      const r = ocean.ride(s.x, s.z, s.yaw, 0.095, 0.009);
      laden.put(
        s.x,
        r.y * 0.6,
        s.z,
        s.yaw,
        r.pitch * 0.8 + 0.006 * Math.sin(t * 1.3),
        r.roll * 0.5 + 0.085 + 0.012 * Math.sin(t * 0.9)
      );
      wash.wake(s.x, s.z, s.yaw, 0.095, 0.0095, 1, 0.55, TURN / KNOTS);
    }

    function zigzag(t: number, shot: Shot) {
      wing(t, [0, 1.55, 2.9, 4.3]);
      warship(t);
      const s = t - ZIGZAG;
      const ship = weaving(t);
      hold(
        shot,
        t,
        ship(0.092 - 0.0085 * s, 0.062 - 0.001 * s, 0.0105 + 0.0006 * s),
        ship(0.004 - 0.001 * s, -0.002, 0.0098)
      );
      stage.shadow(...flat(ship(0, 0, 0)), 0.075);
      for (const [when, a, r, size] of FALLS)
        if (t > when)
          wash.spot(
            ...flat(weaving(when)(a, r, 0)),
            (0.008 + 0.013 * ramp(0, 1.8, t - when)) * size * 0.8,
            0.95 * (1 - ramp(2, 6, t - when))
          );
    }

    function fighters(t: number, trail = 0) {
      for (const [lag, side, rise] of [
        [0, 0, 0],
        [0.13, 0.0125, 0.0014],
        [0.15, -0.0135, 0.0018],
      ] as const) {
        const p = fly(SECTION, t - lag - (lag ? trail : 0), there);
        const place = axes(p);
        const [x, y, z] = place(p, 0, side, rise);
        spits.put(
          x,
          y + Math.sin(t * 1.3 + side * 300) * 0.0004,
          z,
          p.yaw,
          p.pitch,
          p.roll * 0.42 + Math.sin(t * 0.9 + side * 200) * 0.03
        );
      }
    }

    function quarry(t: number) {
      const p = fly(PREY, t, there);
      const hurt = ramp(HIT, DOWN + 0.8, t);
      const jink = Math.sin(t * 2.4) * 0.34 * (1 - hurt);
      spent.put(
        p.x,
        p.y,
        p.z,
        p.yaw,
        p.pitch,
        p.roll * 0.4 + jink + 1.5 * ramp(DOWN - 0.4, SEA, t)
      );
      const q = fly(PREY, t - 0.45, there);
      if (t < DOWN) {
        const place = axes(q);
        const [x, y, z] = place(q, 0.09, 0.05, 0.022);
        spent.put(x, y, z, q.yaw, q.pitch, 0.1 * Math.sin(t * 1.7));
        const [x2, y2, z2] = place(q, 0.13, -0.045, 0.03);
        spent.put(x2, y2, z2, q.yaw, q.pitch, 0.1 * Math.sin(t * 1.4 + 2));
      }
    }

    function section(t: number, shot: Shot) {
      fighters(t);
      quarry(t);
      const p = fly(SECTION, t, here);
      const s = t - COVER;
      const place = axes({ ...p, pitch: p.pitch * 0.55 });
      hold(
        shot,
        t,
        place(p, 0.0205 - 0.0014 * s, -0.0142 - 0.0007 * s, 0.003 + 0.0011 * s),
        place(p, -0.004, 0.0015, 0.0002)
      );
      stage.shadow(p.x, p.z, 0.03, p.y);
    }

    function guns(t: number, shot: Shot) {
      fighters(t, 0.32);
      quarry(t);
      const p = fly(SECTION, t, here);
      const q = fly(PREY, t, there);
      const place = axes(p);
      hold(
        shot,
        t,
        place(p, -0.0265, 0.0108, 0.0056),
        mix(place(p, 0.02, 0, 0.0012), [q.x, q.y, q.z], 0.5),
        mix(place(p, 0.01, 0, 0.0002), [q.x, q.y, q.z], 0.34)
      );
      stage.shadow(p.x, p.z, 0.02, p.y);
    }

    function down(t: number, shot: Shot) {
      fighters(t);
      if (t < SEA) quarry(t);
      const q = fly(PREY, Math.min(t, SEA), there);
      const s = t - DOWN;
      const late = ramp(2.5, 3.2, s);
      const [ax, , az] = duel(0, 0, 0);
      const [nx, , nz] = duel(0.052, -0.034, 0);
      const p = fly(SECTION, t, here);
      hold(
        shot,
        t,
        mix(
          [q.x + nx - ax, q.y + 0.006 + 0.01 * s, q.z + nz - az],
          duel(0.762 - 0.004 * s, -0.05, 0.034 - 0.002 * s),
          ramp(0.5, 2.3, s)
        ),
        mix([q.x, q.y + 0.004, q.z], [q.x, 0.022, q.z], late)
      );
      stage.shadow(q.x, q.z, 0.03, q.y);
    }

    function convoy(t: number, shot: Shot) {
      const s = t - CONVOY;
      const go = 0.0105 * s;
      for (const [i, [kind, a, r]] of CONVOYS.entries())
        craft(
          kind,
          strait(-3 + a + go, r, 0),
          (noise(i * 5) - 0.5) * 0.1,
          t,
          i
        );
      for (let i = 0; i < 3; i++) {
        const [x, y, z] = strait(
          -3.3 + 0.1 * s - (i ? 0.022 : 0),
          0.012 + (i === 0 ? 0 : i === 1 ? 0.018 : -0.018),
          0.05 + i * 0.002
        );
        spits.put(x, y, z, 0, 0.01, Math.sin(t * 1.2 + i * 2) * 0.05);
      }
      hold(
        shot,
        t,
        strait(-2.915 + go * 0.9, -0.088 + 0.003 * s, 0.0098),
        strait(-3.01 + go, 0.004, 0.0125)
      );
      stage.shadow(...flat(strait(-3 + go, 0.01, 0)), 0.14);
    }

    function dover(t: number, shot: Shot) {
      const s = t - DOVER;
      const go = 0.0085 * s;
      cliffs.put(...strait(0.78, 0, 0), 0);
      for (const [i, [kind, a, r]] of CONVOYS.entries()) {
        if (i === 1) continue;
        craft(kind, strait(a + go, r, 0), (noise(i * 5) - 0.5) * 0.1, t, i);
      }
      hold(
        shot,
        t,
        strait(-0.115 + go * 1.15, -0.03 + 0.0012 * s, 0.0205 - 0.0007 * s),
        strait(0.12 + go, 0.016, 0.0175)
      );
      stage.shadow(...flat(strait(go, 0.01, 0)), 0.11);
    }

    function left() {
      for (let i = 0; i < 24; i++) {
        const u = 0.0415 - noise(i * 3.7) * 0.06 - (i > 12 ? 0.05 : 0);
        const d = 0.2005 + (noise(i * 6.1) - 0.3) * 0.045;
        rifles.put(
          ...at(u, d, sand(d) - 0.00012),
          noise(i * 9.1) * 6.28,
          (noise(i * 2.3) - 0.5) * 0.24,
          (noise(i * 4.9) - 0.5) * 0.24
        );
      }
      rifles.put(...at(0.0372, 0.2012, sand(0.2012) - 0.0001), 1.2, 0.05, 0.07);
      for (let i = 0; i < 38; i++) {
        const u = 0.05 - noise(i * 5.3) * 0.26;
        const d = 0.12 + noise(i * 9.7) * 0.18;
        relics.put(...at(u, d, sand(d)), noise(i) * 6.28);
      }
      for (let i = 0; i < 11; i++)
        trucks.put(
          ...at(
            -0.2,
            0.27 + i * 0.0078,
            sand(0.27 + i * 0.0078) - 0.0003 - i * 0.00002
          ),
          OUTWARD + (noise(i * 3.3) - 0.5) * 0.12,
          0,
          (noise(i * 7.9) - 0.5) * 0.12
        );
      for (let i = 0; i < 16; i++) {
        const u = -0.04 - noise(i * 4.9) * 0.6;
        const d = -0.01 + noise(i * 8.3) * 0.13;
        trucks.put(...at(u, d, dune(u, d)), noise(i * 6.1) * 6.28);
      }
      const [bx, , bz] = at(-0.005, 0.318);
      whalers.put(bx, sand(0.318) - 0.0001, bz, EASTWARD + 0.7, 0, 0.3);
      const [cx, , cz] = at(-0.16, 0.36);
      boats[2]!.put(cx, -0.0006, cz, EASTWARD + 2.2, 0.04, -0.2);
      for (let i = 0; i < 112; i++) bays.put(...mole(i * 0.012, 0, 0), OUTWARD);
      light.put(...at(-1.36, -0.07, 0.004), 0);
      for (let i = 0; i < 120; i++) {
        const deep = i % 4;
        const u = -2.35 + noise(i * 3.7) * (deep ? 1.85 : 1.72);
        const d =
          deep === 0 ? -0.055 : -0.09 - deep * 0.045 - noise(i * 7.3) * 0.12;
        homes[i % 3]!.put(...at(u, d, 0.0042), OUTWARD);
      }
    }
  },
};

export default scene;
