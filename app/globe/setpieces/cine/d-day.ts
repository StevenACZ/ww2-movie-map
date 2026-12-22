import { Color, type Mesh, type Object3D, Vector3 } from "three";
import type { SoundCue } from "../audio";
import reliefUrl from "./dem/omaha.webp";
import { aim } from "./aircraft";
import { barrage, chute, dakota, horsa, liberator } from "./airborne";
import {
  bluff,
  coastal,
  createCoast,
  EASTWARD,
  INLAND,
  LAWN,
  onShore,
  PLACE,
  Quilt,
  RESORT,
  sand,
  strand,
  SURF_GLSL,
  TIDE,
} from "./coast";
import type { Mood } from "./env";
import { battleship, escort, HAZE_GREY, type Paint } from "./fleet";
import { Fx, type Window } from "./fx";
import { flag } from "./harbor";
import {
  bascule,
  casemate,
  cross,
  hedgehog,
  Herd,
  higgins,
  higginsRamp,
  pine,
  sherman,
  soldier,
  stake,
  starStone,
  tankLighter,
} from "./landing";
import { Mirror } from "./mirror";
import {
  approach,
  church,
  mastPole,
  seaWall,
  stick,
  truck,
  villa,
} from "./norman";
import { Ocean } from "./ocean";
import { fly, Flight, heading, type Leg, plainMesh, shipMesh } from "./planes";
import { freighter } from "./relics";
import { loadRelief, reliefMesh, reliefTexture } from "./relief";
import type { CineDef } from "./scene";
import {
  frameShot,
  type Key,
  noise,
  ramp,
  type Shot,
  shotIndex,
} from "./shots";
import { type Lot, scatter, tree } from "./town";
import { Wash } from "./wash";

const M = 0.001;
const TOUCH = 5;
const COLUMN = 9.5;
const JUMP = 14;
const ARMADA = 19.5;
const GUNS = 25.5;
const ALOFT = 31.5;
const RUN = 36.5;
const SAND = 43;
const EAST = 50;
const EVENING = 57;
const REST = 64;
const END = 74;

type Triple = [number, number, number];

function pan(from: number, to: number, a: Triple, b: Triple): Key[] {
  return [
    [from, ...a],
    [to, ...b],
  ];
}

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

const MOON: Mood = {
  azimuth: 158,
  elevation: 17,
  sun: 0xc4d6ff,
  sunPower: 0.95,
  zenith: 0x0b1730,
  horizon: 0x2c3f63,
  ground: 0x0b1018,
  haze: 0.05,
  hazeHeight: 0.5,
};

const HIGH_MOON: Mood = {
  ...MOON,
  azimuth: 188,
  elevation: 21,
  haze: 0.06,
};

const DAWN: Mood = {
  azimuth: 58,
  elevation: 2.6,
  sun: 0xffb07c,
  sunPower: 2.4,
  zenith: 0x35568a,
  horizon: 0x9c9298,
  ground: 0x1c2630,
  haze: 0.05,
  hazeHeight: 0.5,
};

const GREY: Mood = {
  azimuth: 64,
  elevation: 13,
  sun: 0xffe3c8,
  sunPower: 2.1,
  zenith: 0x63788e,
  horizon: 0xb3bbbf,
  ground: 0x343c3c,
  haze: 0.075,
  hazeHeight: 0.45,
};

const ABOVE: Mood = {
  azimuth: 66,
  elevation: 14,
  sun: 0xffdcb4,
  sunPower: 3.2,
  zenith: 0x2a5796,
  horizon: 0xa9b9ca,
  ground: 0x3c4448,
  haze: 0.014,
  hazeHeight: 1.6,
};

const FORENOON: Mood = {
  azimuth: 88,
  elevation: 24,
  sun: 0xffe6c4,
  sunPower: 3.9,
  zenith: 0x4c76a6,
  horizon: 0xbcc8ce,
  ground: 0x3a3c34,
  haze: 0.06,
  hazeHeight: 0.6,
};

const SUNSET: Mood = {
  azimuth: 299,
  elevation: 8,
  sun: 0xffb884,
  sunPower: 2.9,
  zenith: 0x3b5f96,
  horizon: 0xc0aea4,
  ground: 0x242a24,
  haze: 0.04,
  hazeHeight: 0.6,
};

const TODAY: Mood = {
  azimuth: 246,
  elevation: 36,
  sun: 0xfff0d8,
  sunPower: 3.1,
  zenith: 0x2f69b0,
  horizon: 0xbccfdb,
  ground: 0x33402a,
  haze: 0.03,
  hazeHeight: 0.9,
};

const MOODS = [
  MOON,
  MOON,
  HIGH_MOON,
  HIGH_MOON,
  DAWN,
  GREY,
  ABOVE,
  GREY,
  GREY,
  FORENOON,
  SUNSET,
  TODAY,
];

const COVER = [0, 0, 0.44, 0.2, 0.34, 0.4, 0.5, 0.42, 0.42, 0.27, 0.26, 0.24];
const SLAB: [number, number][] = [
  [0.8, 1.4],
  [0.8, 1.4],
  [0.16, 0.42],
  [0.9, 1.5],
  [1.4, 2.2],
  [1.2, 1.9],
  [0.9, 1.6],
  [1.2, 1.9],
  [1.2, 1.9],
  [1.5, 2.3],
  [1.6, 2.3],
  [1.6, 2.4],
];

const PAINT: Paint = { ...HAZE_GREY, side: 0x59656e, upper: 0x707c84 };

const NEVADA = at(1.35, 3.4);
const nevada = frame(NEVADA[0], NEVADA[2], EASTWARD);

const shots: Shot[] = [
  { at: 0, eye: [], look: [], fov: [[0, 42]], near: 0.001 },
  {
    at: TOUCH,
    eye: [],
    look: [],
    fov: [
      [TOUCH, 25],
      [TOUCH + 1.2, 19],
      [TOUCH + 3.6, 18],
      [COLUMN, 16],
    ],
    near: 0.001,
    tall: [
      [TOUCH, 0.5],
      [TOUCH + 1.5, 0.44],
      [TOUCH + 2.6, 0.56],
      [TOUCH + 3.6, 0.74],
    ],
  },
  { at: COLUMN, eye: [], look: [], fov: [[0, 42]], near: 0.002 },
  {
    at: JUMP,
    eye: pan(JUMP, ARMADA, [0.004, 0.058, 0], [0.0, 0.034, 0.012]),
    look: pan(JUMP, ARMADA, [0.0, 0.058, 0.12], [-0.006, 0.028, 0.13]),
    fov: [
      [JUMP, 46],
      [ARMADA, 42],
    ],
    near: 0.001,
  },
  {
    at: ARMADA,
    eye: pan(ARMADA, GUNS, at(0, 4.3, 0.0052), at(0.012, 4.276, 0.0044)),
    look: pan(ARMADA, GUNS, at(0.34, 4.72, 0.026), at(0.42, 4.68, 0.034)),
    fov: [
      [ARMADA, 40],
      [GUNS, 36],
    ],
    near: 0.001,
    focus: new Vector3(...at(0.3, 4.7, 0.026)),
  },
  {
    at: GUNS,
    eye: pan(
      GUNS,
      ALOFT,
      nevada(0.2, 0.125, 0.015),
      nevada(0.17, 0.135, 0.018)
    ),
    look: pan(
      GUNS,
      ALOFT,
      nevada(0.012, 0.022, 0.017),
      nevada(0.0, 0.02, 0.018)
    ),
    fov: [
      [GUNS, 32],
      [ALOFT, 35],
    ],
    near: 0.002,
    follow: pan(
      GUNS,
      ALOFT,
      nevada(0.041, 0.02, 0.026),
      nevada(0.042, 0.02, 0.028)
    ),
    tall: [
      [GUNS, 1.28],
      [ALOFT, 1.42],
    ],
  },
  { at: ALOFT, eye: [], look: [], fov: [[0, 44]], near: 0.002, far: 200 },
  { at: RUN, eye: [], look: [], fov: [[0, 54]], near: 0.0004, far: 90 },
  {
    at: SAND,
    eye: pan(SAND, EAST, at(-0.15, 0.322, 0.0086), at(-0.118, 0.312, 0.0072)),
    look: pan(SAND, EAST, at(0.1, 0.235, 0.004), at(0.14, 0.2, 0.0055)),
    fov: [
      [SAND, 40],
      [EAST, 36],
    ],
    near: 0.001,
    far: 120,
    follow: pan(SAND, EAST, at(0.07, 0.314, 0.0036), at(0.08, 0.298, 0.0034)),
    tall: 0.5,
  },
  {
    at: EAST,
    eye: pan(EAST, EVENING, at(0.5, 0.266, 0.0048), at(0.496, 0.257, 0.0052)),
    look: pan(EAST, EVENING, at(0.44, 0.314, 0.0046), at(0.41, 0.228, 0.0066)),
    fov: [
      [EAST, 38],
      [EVENING, 42],
    ],
    near: 0.0008,
    far: 120,
    follow: pan(
      EAST - 1.2,
      EVENING + 0.4,
      at(0.436, 0.316, 0.0032),
      at(0.4675, 0.2445, 0.0046)
    ),
    tall: 0.62,
  },
  {
    at: EVENING,
    eye: pan(EVENING, REST, at(1.18, 0.56, 0.085), at(0.98, 0.54, 0.112)),
    look: pan(EVENING, REST, at(0.3, 0.27, 0.014), at(0.0, 0.2, 0.026)),
    fov: [
      [EVENING, 40],
      [REST, 44],
    ],
    near: 0.004,
  },
  {
    at: REST,
    eye: pan(
      REST,
      END,
      at(LAWN.u - 0.1762, LAWN.d + 0.0026, LAWN.y + 0.0016),
      at(LAWN.u - 0.178, LAWN.d - 0.002, LAWN.y + 0.0125)
    ),
    look: pan(
      REST,
      END,
      at(LAWN.u - 0.1, LAWN.d + 0.026, LAWN.y + 0.0014),
      at(LAWN.u - 0.09, LAWN.d + 0.052, LAWN.y + 0.006)
    ),
    fov: [[0, 40]],
    near: 0.0003,
    far: 90,
  },
];

const GLIDE: Leg[] = [
  [-1, -0.165, 0.165, 1.07],
  [0, -0.155, 0.153, 1.024],
  [2.5, -0.13, 0.124, 0.91],
  [5, -0.104, 0.097, 0.795],
  [6, -0.092, 0.086, 0.75],
];

const LANDING: Leg[] = [
  [TOUCH - 1, 0.082, 0.043, 0.375],
  [TOUCH, 0.078, 0.027, 0.328],
  [TOUCH + 0.9, 0.0705, 0.0098, 0.258],
  [TOUCH + 1.5, 0.065, 0.0024, 0.205],
  [TOUCH + 2.2, 0.058, 0.0021, 0.142],
  [TOUCH + 2.9, 0.051, 0.0018, 0.088],
  [TOUCH + 3.6, 0.0465, 0.0017, 0.059],
  [TOUCH + 4.3, 0.0455, 0.0017, 0.053],
  [TOUCH + 5.2, 0.0455, 0.0017, 0.0525],
];

const SALVOS: [at: number, z: number, y: number, guns: number][] = [
  [26.5, 46, 10.6, 3],
  [26.72, 31, 15.4, 2],
  [28.7, -45, 13.2, 2],
  [28.92, -60, 7.6, 3],
  [30.6, 46, 10.6, 3],
  [30.78, 31, 15.4, 2],
];

const ASHORE: [number, number, number, number, number, number][] = [
  [0.44, 0.318, 0.474, 0.246, EAST - 1.2, EVENING + 0.4],
  [0.398, 0.322, 0.424, 0.262, EAST + 1.4, EVENING + 2],
  [0.42, 0.262, 0.404, 0.206, EAST - 3, EVENING + 2],
  [0.352, 0.258, 0.344, 0.2, EAST - 2, EVENING + 3],
  [0.28, 0.3, 0.27, 0.23, EAST - 2, EVENING + 1],
  [0.236, 0.25, 0.222, 0.2, EAST - 2, EVENING + 4],
];

const RAMP = 41.6;
const BOAT_U = 0.42;

function boatOut(t: number) {
  return 0.034 + 0.0162 * Math.max(0, RAMP + 0.2 - t);
}

function lean(t: number, seed: number) {
  return {
    y:
      (Math.sin(t * 1.5 + seed) * 0.26 + Math.sin(t * 2.7 + seed * 2) * 0.12) *
      M,
    pitch: Math.sin(t * 1.5 + seed + 1.2) * 0.034,
    roll: Math.sin(t * 1.1 + seed * 1.7) * 0.03,
  };
}

const spot = new Vector3();

function aboard(
  [x, y, z]: Triple,
  yaw: number,
  pitch: number,
  roll: number,
  local: Triple
): Triple {
  spot
    .set(...local)
    .multiplyScalar(M)
    .applyQuaternion(aim(yaw, pitch, roll));
  return [spot.x + x, spot.y + y, spot.z + z];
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

function cohort(i: number): [back: number, side: number, rise: number] {
  const flight = Math.floor(i / 3);
  const k = i % 3;
  const wingman = k === 0 ? 0 : k === 1 ? 1 : -1;
  const lead = flight % 3;
  const group = Math.floor(flight / 3);
  const step = lead === 0 ? 0 : lead === 1 ? 1 : -1;
  return [
    group * 0.21 + (lead ? 0.052 : 0) + (k ? 0.027 : 0),
    step * 0.066 + wingman * 0.03,
    -group * 0.006 + (k ? 0.0014 : 0) + noise(i * 3.3) * 0.002,
  ];
}

const cue = (
  when: number,
  kind: SoundCue["kind"],
  level: number,
  more: Partial<SoundCue> = {}
): SoundCue => ({ at: when, kind, level, ...more });

const scene: CineDef = {
  heavy: SAND + 2,
  shots,
  labels: [
    {
      text: "Pegasus Bridge",
      from: TOUCH + 0.6,
      to: COLUMN - 0.4,
      at: (_t, out) => out.set(0.004, 0.0095, 0),
    },
    {
      text: "USS Nevada",
      from: GUNS + 0.3,
      to: ALOFT - 0.8,
      at: (_t, out) => out.set(...nevada(0.012, 0, 0.056)),
    },
  ],
  cues: [
    cue(0, "wind", 1.35, {
      length: 7.2,
      offset: 2,
      rate: 1.15,
      fade: [1, 1.9],
    }),
    cue(TOUCH + 1.5, "skid", 0.8, { distance: 0.35, pan: 0.2 }),
    cue(COLUMN - 0.4, "heavy-prop", 1, {
      length: 5.6,
      rate: 1.04,
      offset: 3,
      fade: [0.8, 1],
    }),
    cue(COLUMN - 0.2, "wind", 0.55, { length: 5, offset: 8, fade: [0.8, 0.8] }),
    cue(COLUMN + 1.1, "far", 0.62, { distance: 0.5, pan: -0.4 }),
    cue(COLUMN + 2.7, "far", 0.52, { distance: 0.7, pan: 0.5 }),
    cue(COLUMN + 3.8, "far", 0.6, { distance: 0.45, pan: 0.1 }),
    cue(JUMP - 0.3, "heavy-prop", 0.6, {
      length: 5.4,
      rate: 1.06,
      offset: 9,
      distance: 0.5,
      fade: [1.1, 3.4],
    }),
    cue(JUMP - 0.1, "wind", 0.5, { length: 5.8, offset: 4, fade: [0.8, 0.9] }),
    cue(JUMP + 1.4, "gunfire", 0.34, { length: 0.7, distance: 1.5, pan: -0.5 }),
    cue(JUMP + 3.5, "gunfire", 0.3, { length: 0.6, distance: 1.8, pan: 0.5 }),
    cue(JUMP + 2.6, "far", 0.36, { distance: 1.1, pan: 0.3 }),
    cue(ARMADA - 0.9, "swell", 0.8, {
      length: 13.7,
      offset: 1,
      fade: [1.2, 0.9],
    }),
    cue(ARMADA + 2.1, "sea", 0.8, {
      length: 4.4,
      offset: 6.2,
      fade: [2, 1.1],
    }),
    cue(ARMADA - 0.2, "wind", 0.5, { length: 6.4, offset: 6, fade: [1, 0.8] }),
    cue(ARMADA - 0.2, "engine", 1.25, {
      length: 6.4,
      distance: 0.12,
      pan: 0.2,
      fade: [4.4, 1.1],
    }),
    ...[26.5, 28.7, 30.6].flatMap((when, i) => [
      cue(when + 0.5, "boom", 0.95, {
        length: 1.6,
        distance: 0.08,
        pan: i === 1 ? -0.3 : 0.1,
        fade: [0, 1.2],
      }),
      cue(when + 0.52, "blast", 0.6, {
        length: 0.9,
        distance: 0.12,
        fade: [0, 0.7],
      }),
      cue(when + 0.74, "boom", 0.42, {
        length: 1,
        distance: 0.16,
        rate: 0.92,
        fade: [0, 0.8],
      }),
    ]),
    cue(31.2, "blast-tail", 0.3, { length: 1.4, fade: [0, 1.1] }),
    cue(ALOFT - 0.2, "drone", 0.42, { length: 5.6, fade: [0.7, 0.8] }),
    cue(ALOFT - 0.1, "heavy-prop", 0.55, {
      length: 5.4,
      rate: 0.98,
      offset: 6,
      fade: [0.6, 0.8],
    }),
    cue(ALOFT, "wind", 0.7, { length: 5.2, offset: 1, fade: [0.7, 0.7] }),
    cue(RUN - 0.3, "engine", 0.8, { length: 7, offset: 3, fade: [0.6, 0.7] }),
    cue(RUN - 0.2, "surf", 0.75, { length: 7, offset: 5, fade: [0.7, 0.8] }),
    ...[37.2, 38.3, 39.2, 40.3].flatMap((when, i) => [
      cue(when + 0.16, "splash", [0.6, 0.4, 0.44, 0.62][i]!, {
        distance: [0.05, 0.4, 0.25, 0.02][i]!,
        length: [1.5, 0.7, 1, 2][i]!,
        pan: i % 2 ? -0.5 : 0.5,
        rate: [1.08, 1.28, 0.9, 0.8][i]!,
        fade: [0, 0.5],
      }),
      cue(when + 0.12, "depth", [0.32, 0.18, 0.2, 0.36][i]!, {
        length: 0.5,
        rate: [1, 1.2, 0.88, 0.94][i]!,
        fade: [0, 0.3],
      }),
    ]),
    cue(37.7, "gunfire", 0.34, { length: 0.5, distance: 0.7, pan: 0.2 }),
    cue(39.6, "gunfire", 0.36, { length: 0.4, distance: 0.6, pan: -0.2 }),
    cue(RAMP, "ramp", 0.9),
    cue(RAMP + 0.8, "splash", 0.34, { length: 0.6, rate: 1.2, fade: [0, 0.4] }),
    cue(SAND - 0.3, "surf", 0.42, { length: 7.6, offset: 9, fade: [0.8, 0.9] }),
    cue(SAND - 0.2, "wind", 0.36, { length: 7.4, offset: 3, fade: [0.8, 0.9] }),
    cue(43.9 + 0.5, "splash", 0.2, {
      distance: 0.3,
      length: 0.8,
      pan: -0.5,
      fade: [0, 0.5],
    }),
    ...[44.6, 46.4, 48.1].flatMap((when, i) => [
      cue(when + 0.8, "boom", 0.42, {
        distance: 0.4,
        pan: 0.3 - i * 0.2,
        length: 1.1,
        fade: [0, 0.7],
      }),
      cue(when + 0.8, "sand", 0.62, {
        distance: 0.3,
        pan: 0.3 - i * 0.2,
        rate: [1, 0.92, 1.06][i]!,
      }),
    ]),
    cue(43.4, "gunfire", 0.4, { length: 0.6, distance: 0.6, pan: 0.4 }),
    cue(46.3, "gunfire", 0.32, { length: 0.4, distance: 0.8, pan: 0.5 }),
    cue(EAST - 0.4, "shore", 0.4, {
      length: 8.4,
      offset: 5,
      distance: 0.5,
      fade: [0.9, 1.3],
    }),
    cue(EAST - 0.2, "tank", 0.8, { pan: 0.1 }),
    cue(EAST + 2.2, "far", 0.4, { distance: 1.4, pan: 0.6 }),
    cue(EAST + 5, "far", 0.34, { distance: 1.7, pan: 0.4 }),
    cue(EVENING - 0.9, "shore", 1.05, {
      length: 9.2,
      offset: 11,
      distance: 0.9,
      fade: [1.4, 1.6],
    }),
    cue(EVENING - 0.9, "wind", 0.55, {
      length: 8.5,
      offset: 7,
      fade: [1.4, 1.4],
    }),
    cue(EVENING + 2.4, "far", 0.4, { distance: 2.2, pan: -0.5 }),
    cue(REST - 1.4, "wind", 0.7, {
      length: 10.6,
      offset: 2,
      fade: [1.4, 4.4],
    }),
    cue(REST - 0.5, "sea", 0.4, {
      length: 9.8,
      offset: 9,
      distance: 0.5,
      fade: [2.4, 4.2],
    }),
  ],
  async build(stage) {
    const { env, scene: root } = stage;
    const relief = await loadRelief(reliefUrl, 200);
    const quilt = new Quilt(stage.mobile ? 1024 : 2048);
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
    await stage.breathe();
    const ground = bluff(relief);
    scene.floor = (x, z) => Math.max(0, ground(x, z));
    const add = <T extends Object3D>(mesh: T) => {
      root.add(mesh);
      return mesh;
    };
    const omaha = add(
      coast.land(reliefMesh(relief, stage.mobile ? 280 : 420, 40, ground))
    );
    await stage.breathe();
    const plain = add(coast.land(reliefMesh(relief, 120, 40, () => 0)));
    const resort = add(
      coast.land(
        reliefMesh(relief, stage.mobile ? 200 : 300, 40, (x, z) => level(x, z))
      )
    );
    water.push(omaha, plain, resort);
    const ocean = new Ocean(stage, wash, mirror, {
      deep: 0x0d2a31,
      crest: 0x39706c,
      height: 1.5,
      wind: 262,
      foam: 0.85,
      surf: SURF_GLSL,
    });
    add(ocean.mesh);
    water.push(ocean.mesh);
    const fx = new Fx(stage, stage.mobile ? 1500 : 2600);

    await stage.breathe();
    const gliders = new Flight(stage, horsa(), 3);
    const transports = new Flight(stage, dakota(), 27);
    const heavies = new Flight(stage, liberator(), 12);
    const flights = [gliders, transports, heavies];
    await stage.breathe();
    const canopies = new Herd(stage, chute(), 34);
    const balloons = new Herd(stage, barrage(), 26);
    const boats = new Herd(stage, higgins(), 26);
    const emptied = new Herd(stage, higgins(false), 14);
    const ramps = new Herd(stage, higginsRamp(), 30);
    const lighters = new Herd(stage, tankLighter(false), 12);
    const opened = new Herd(stage, tankLighter(true), 14);
    await stage.breathe();
    const tanks = new Herd(stage, sherman(), 18);
    const trucks = new Herd(stage, truck(), 46);
    const walkers = new Herd(stage, soldier(), 130);
    const sheltered = new Herd(stage, soldier(true), 90);
    const crosses = new Herd(stage, hedgehog(), 130);
    const stakes = new Herd(stage, stake(), 90);
    const forts = new Herd(stage, casemate(), 4);
    const bombs = new Herd(stage, stick(), 160);
    const cargo = new Herd(stage, freighter(), 26, 0.14);
    const destroyers = new Herd(stage, escort(114, PAINT), 26);
    const herds = [
      canopies,
      balloons,
      boats,
      emptied,
      ramps,
      lighters,
      opened,
      tanks,
      trucks,
      walkers,
      sheltered,
      crosses,
      stakes,
      forts,
      bombs,
      cargo,
      destroyers,
    ];

    await stage.breathe();
    const span = add(plainMesh(stage, bascule()));
    span.position.y = -3.2 * M;
    span.rotation.y = -Math.PI / 2;
    const ramped = add(plainMesh(stage, approach()));
    ramped.rotation.y = Math.PI / 2;
    const cafe = add(plainMesh(stage, villa(4)));
    cafe.position.set(-0.071, 0, 0.014);
    cafe.rotation.y = 0.05;
    const barn = add(plainMesh(stage, villa(9)));
    barn.position.set(-0.094, 0, -0.018);
    const pegasus = [span, ramped, cafe, barn];

    await stage.breathe();
    const guns = battleship({
      guns: [3, 2, 2, 3],
      masts: "tripod",
      funnels: 1,
      paint: PAINT,
      train: -Math.PI / 2,
      lift: 0.17,
    });
    await stage.breathe();
    const flagship = [guns.hull, guns.aft, guns.fore].map((part, i) =>
      add(shipMesh(stage, part, i ? 0 : 1))
    );

    await stage.breathe();
    const seafront: Mesh[] = [];
    for (let k = 0; k < 5; k++) {
      const lots: Lot[] = [];
      for (let i = k; i < 60; i += 5) {
        const u = -0.62 + i * 0.019 + noise(i * 3.7) * 0.004;
        const deep = i > 44 ? 1 : 0;
        lots.push(
          lot(
            u + (deep ? -0.42 : 0),
            RESORT - 0.08 - deep * 0.036 - noise(i * 1.9) * 0.006,
            0.0045,
            INLAND + Math.PI + (noise(i * 5.3) - 0.5) * 0.08,
            1,
            1.35
          )
        );
      }
      for (let i = k; i < 90; i += 5)
        lots.push(
          lot(
            -1 + noise(i * 2.3) * 1.7,
            RESORT - 0.15 - noise(i * 4.1) * 0.28,
            0.0045,
            INLAND + noise(i * 6.7) * 6.28,
            0.95,
            1.2
          )
        );
      seafront.push(add(scatter(env, villa(k + 1), lots)));
    }
    const spire = add(plainMesh(stage, church()));
    spire.position.set(...at(0.2, RESORT - 0.15, 0.0045));
    spire.rotation.y = INLAND + 1.2;
    const walls = add(
      scatter(
        env,
        seaWall(),
        Array.from({ length: 44 }, (_, i) =>
          lot(
            -0.98 + i * 0.0396,
            RESORT - 0.036,
            0.0037,
            INLAND + Math.PI,
            1,
            1.15
          )
        )
      )
    );
    const town = [...seafront, spire, walls];

    await stage.breathe();
    const farms: Lot[] = [];
    const yard: Lot[] = [];
    const wood: Lot[] = [];
    for (const [x, z, pick] of quilt.walk(0.0085, 3)) {
      const near = Math.hypot(x, z);
      const s = (4.4 + pick * 5.2) * M;
      if (near < 1.1 && Math.abs(x) > 0.05 && Math.abs(z) > 0.012 && pick < 0.8)
        yard.push(tuft(x, 0, z, pick, s * 1.15));
    }
    for (const [x, z, pick] of quilt.walk(stage.mobile ? 0.016 : 0.0095, 11))
      for (const oz of [0, 3.2])
        for (const ox of [-3.2, 0, 3.2]) {
          const px = x + ox;
          const pz = z + oz;
          const [u, d] = coastal(px, pz);
          if (d > -0.36 || d < -1.5 || Math.abs(u) > 2.6) continue;
          if (Math.abs(u - LAWN.u) < 0.34 && d > -0.62) continue;
          const y = relief.height(px, pz);
          wood.push(tuft(px, y - 0.0006, pz, pick, (4 + pick * 5) * M));
        }
    for (let i = 0; i < 60; i++) {
      const u = -2.2 + noise(i * 2.9) * 4.4;
      const d = -0.5 - noise(i * 4.3) * 0.9;
      if (Math.abs(u - LAWN.u) < 0.4 && d > -0.7) continue;
      const [x, , z] = at(u, d);
      farms.push({
        ...lot(u, d, relief.height(x, z) - 0.0004, noise(i) * 6.28, 1, 1.2),
      });
    }
    const hamlets = add(scatter(env, villa(7), farms));
    const poplars: Lot[] = [];
    for (let i = 0; i < 120; i++) {
      const z = -0.7 + i * 0.019;
      if (Math.abs(z) < 0.03) continue;
      if (i % 2 && z > -0.1 && z < 0.24) continue;
      const x = (i % 2 ? 1 : -1) * 0.031;
      const s = (7 + noise(i * 1.7) * 4) * M;
      poplars.push({
        ...tuft(x, 0, z, noise(i * 5.1), s),
        sx: s * 0.5,
        sz: s * 0.5,
        sy: s * 1.7,
      });
    }
    const canalTrees = add(scatter(env, tree(), poplars));
    const hedgerow = add(scatter(env, tree(), yard));
    const bocage = add(scatter(env, tree(), wood));

    await stage.breathe();
    const stones = add(scatter(env, cross(), graves(false), { shadow: true }));
    const stars = add(scatter(env, starStone(), graves(true)));
    const pines = add(scatter(env, pine(), pineRows()));
    const pole = add(plainMesh(stage, mastPole()));
    const banner = add(flag(stage));
    const [px, , pz] = at(LAWN.u + 0.17, LAWN.d + 0.028);
    pole.position.set(px, LAWN.y, pz);
    banner.position.set(px, LAWN.y + 21.6 * M, pz);
    banner.scale.setScalar(1.5 * M);
    banner.rotation.y = -0.9;
    const cemetery = [stones, stars, pines, pole, banner];

    await stage.breathe();
    const w = (index: number): Window => [
      shots[index]!.at,
      shots[index + 1]?.at ?? END,
    ];
    const streak = (
      when: number,
      [x, y, z]: Triple,
      [vx, vy, vz]: Triple,
      window: Window,
      { life = 1.2, size = 0.0005, heat = 0.95 } = {}
    ) =>
      fx.add({
        kind: 3,
        birth: when,
        life,
        x,
        y,
        z,
        vx,
        vy,
        vz,
        drag: 0.06,
        drift: 0,
        size,
        grow: 0,
        heat,
        cool: 9,
        from: window[0],
        to: window[1],
      });

    for (let when = TOUCH + 1.5; when < TOUCH + 3.6; when += 0.045) {
      const p = fly(LANDING, when, heading());
      const strong = 1 - (when - TOUCH - 1.5) / 2.4;
      fx.add({
        kind: 0,
        birth: when,
        life: 2.6,
        x: p.x + (noise(when * 71) - 0.5) * 0.003,
        y: 0.0004,
        z: p.z + 0.003,
        vy: 0.0012,
        vz: -0.004,
        drag: 1.4,
        size: 0.0007,
        grow: 0.0042 * strong,
        tone: 0.3,
        alpha: 0.4 * strong,
        from: TOUCH,
        to: COLUMN,
      });
      for (let i = 0; i < 2; i++)
        fx.add({
          kind: 3,
          birth: when,
          life: 0.45,
          x: p.x,
          y: 0.0004,
          z: p.z + 0.002,
          vx: (noise(when * 97 + i) - 0.5) * 0.02,
          vz: -0.01 - noise(when * 53 + i) * 0.02,
          vy: 0.003 + noise(when * 31 + i) * 0.007,
          drag: 0.6,
          fall: 1,
          drift: 0,
          size: 0.00006,
          grow: 0,
          heat: strong > 0.35 ? 0.9 : 0,
          cool: 0.8,
          from: TOUCH,
          to: COLUMN,
        });
    }

    for (const [k, [gx, gz]] of [
      [-0.5, 1.5],
      [0.9, 1.9],
      [0.25, 2.6],
      [-1.4, 2.2],
    ].entries())
      for (let burst = 0; burst < 4; burst++) {
        const start = COLUMN - 0.6 + k * 0.37 + burst * 1.4;
        const window = w(2);
        const tilt = (noise(k * 7 + burst) - 0.5) * 0.24;
        for (let i = 0; i < 9; i++)
          streak(
            start + i * 0.085,
            [gx! + (start - COLUMN) * 0.062, 0, gz!],
            [0.1 + tilt * 0.3, 0.42, -0.2 - tilt * 0.3],
            window,
            { life: 2.1, size: 0.0011 }
          );
      }
    for (let i = 0; i < 26; i++)
      fx.flak(
        COLUMN - 1.4 + i * 0.23,
        [
          0.062 * (i * 0.23) - 0.55 + noise(i * 3.3) * 1.25,
          0.5 + noise(i * 5.7) * 0.32,
          0.05 + noise(i * 7.9) * 0.9,
        ],
        1.7,
        w(2)
      );
    for (let k = 0; k < 9; k++) {
      const start = JUMP - 0.5 + k * 0.62;
      const gx = -0.42 + noise(k * 3.9) * 0.8;
      const gz = 0.36 + noise(k * 2.3) * 0.5;
      const vx = (noise(k * 5.1) - 0.5) * 0.12;
      const vz = -0.03 - noise(k * 8.7) * 0.07;
      for (let i = 0; i < 8; i++)
        streak(start + i * 0.09, [gx, 0.001, gz], [vx, 0.2, vz], w(3), {
          life: 1.9,
          size: 0.0006,
        });
      fx.flak(
        start + 1.1,
        [gx + vx * 2, 0.21 + noise(k) * 0.1, gz + vz * 2],
        1.1,
        w(3)
      );
    }

    for (const [when, z, y, count] of SALVOS)
      for (let g = 0; g < count; g++) {
        const x = (g - (count - 1) / 2) * 0.0026;
        const muzzle = nevada(z * M + x, 0.0225, (y + 5.2) * M);
        const out = nevada(z * M + x, 1.0225, (y + 5.2) * M);
        const [dx, dz] = [out[0] - muzzle[0], out[2] - muzzle[2]];
        const born = when + g * 0.03;
        const [from, to] = w(5);
        fx.add({
          kind: 2,
          birth: born,
          life: 0.42,
          x: muzzle[0] + dx * 0.008,
          y: muzzle[1] + 0.001,
          z: muzzle[2] + dz * 0.008,
          size: 0.0135,
          grow: 0.007,
          heat: 1,
          cool: 0.7,
          from,
          to,
        });
        for (let i = 0; i < 12; i++) {
          const u = i / 12;
          const v = 0.05 + 0.24 * u;
          const a = (noise(when * 31 + g * 7 + i) - 0.5) * 0.5;
          fx.add({
            kind: 0,
            birth: born + u * 0.03,
            life: 4.6 + noise(i * 3.1 + g) * 2.6,
            x: muzzle[0],
            y: muzzle[1],
            z: muzzle[2],
            vx: dx * v - dz * v * a,
            vz: dz * v + dx * v * a,
            vy: v * (0.17 + (noise(i * 9.1 + g) - 0.4) * 0.35),
            drag: 4.2,
            rise: 0.0016,
            size: 0.0022 + 0.003 * u,
            grow: 0.0125 + 0.008 * u,
            heat: 1,
            cool: 0.24 + 0.16 * (1 - u),
            tone: 0.33,
            alpha: 0.72,
            from,
            to,
          });
        }
      }

    const near = w(7);
    for (const [k, side, ahead, s] of [
      [37.2, 0.05, 0.05, 0.55],
      [38.3, -0.045, 0.02, 0.42],
      [39.2, 0.075, 0.06, 0.6],
      [40.3, -0.06, 0.04, 0.55],
    ] as const)
      fx.splash(
        k,
        at(BOAT_U + side, TIDE + boatOut(k) - ahead - 0.012, 0),
        s,
        near
      );
    for (let when = RUN - 0.6; when < RAMP + 0.2; when += 0.115) {
      const pulse = 0.5 + 0.5 * Math.sin(when * 1.5 + 2.4);
      const [bx, , bz] = at(BOAT_U, TIDE + boatOut(when) - 0.0052);
      for (const side of [-1, 1])
        fx.add({
          kind: 1,
          birth: when,
          life: 1.25,
          x: bx + Math.cos(INLAND) * 0.0015 * side,
          y: 0.0004,
          z: bz - Math.sin(INLAND) * 0.0015 * side,
          vx: Math.cos(INLAND) * 0.0026 * side,
          vz: -Math.sin(INLAND) * 0.0026 * side,
          vy: 0.0034 + 0.0045 * pulse * noise(when * 13 + side),
          drag: 0.4,
          fall: 0.9,
          drift: 0.4,
          size: 0.0004,
          grow: 0.0024 * (0.5 + pulse),
          tone: 0.95,
          alpha: 0.8 * (0.35 + pulse),
          from: near[0],
          to: near[1],
        });
    }

    for (const index of [7, 8]) {
      const [from, to] = w(index);
      for (const [u, d, s, tone] of [
        [0.62, -0.19, 1.15, 0.36],
        [0.18, -0.24, 0.85, 0.42],
        [1.05, -0.16, 1.2, 0.3],
        [-0.42, -0.2, 0.9, 0.4],
      ] as const) {
        const [x, , z] = at(u, d);
        fx.blaze([x, ground(x, z), z], from, to, s, {
          tone,
          lead: 40,
          every: 0.55,
          life: 38,
          flames: s > 1 ? 0.35 : 0,
          rise: 0.75,
          spread: 0.02,
        });
      }
      const pits: [number, number][] = [
        [0.34, -0.1],
        [0.6, -0.12],
        [0.12, -0.13],
      ];
      for (const [k, [gu, gd]] of pits.entries())
        for (let burst = 0; burst < 4; burst++) {
          const start = from - 0.2 + k * 0.75 + burst * 1.95;
          const [gx, , gz] = at(gu, gd);
          const gy = ground(gx, gz) + 0.0016;
          const [tx, , tz] = at(
            gu - 0.16 + noise(k * 3 + burst) * 0.24,
            0.2 + noise(k * 9 + burst * 5) * 0.12
          );
          const l = Math.hypot(tx - gx, tz - gz);
          for (let i = 0; i < 6; i++)
            streak(
              start + i * 0.08,
              [gx, gy, gz],
              [
                ((tx - gx) / l) * 0.52,
                ((0.0012 - gy) / l) * 0.52,
                ((tz - gz) / l) * 0.52,
              ],
              [from, to],
              { life: l / 0.54, size: 0.00034 }
            );
        }
    }
    for (const [when, u, d, s] of [
      [43.9, 0.2, 0.36, 0.5],
      [45.3, 0.08, 0.375, 0.6],
      [47.2, 0.3, 0.352, 0.5],
      [48.7, -0.02, 0.37, 0.55],
    ] as const)
      fx.splash(when, at(u, d), s, w(8));
    for (const [when, u, d, s] of [
      [44.6, 0.32, 0.17, 0.5],
      [46.4, 0.17, 0.09, 0.45],
      [48.1, 0.44, 0.12, 0.6],
    ] as const) {
      const [x, , z] = at(u, d);
      fx.bomb(when, [x, sand(d), z], s, {
        tone: 0.24,
        smoke: 0.7,
        glare: 0.25,
        window: w(8),
      });
    }

    for (const [u, d, s, tone] of [
      [-0.2, 0.02, 1.3, 0.16],
      [0.16, -0.12, 0.8, 0.3],
    ] as const) {
      const [x, , z] = at(u, d);
      fx.blaze([x, 0.006, z], EAST, EVENING, s, {
        tone,
        lead: 50,
        every: 0.6,
        life: 46,
        flames: 0,
        rise: 0.9,
        spread: 0.012,
      });
    }
    for (const [u, d, s, tone] of [
      [-0.9, -1.2, 2.2, 0.1],
      [0.35, -0.95, 1.5, 0.2],
      [-2, -0.7, 1.8, 0.14],
    ] as const) {
      const [x, , z] = at(u, d);
      fx.blaze([x, relief.height(x, z), z], EVENING, REST, s, {
        tone,
        lead: 80,
        every: 0.8,
        life: 74,
        flames: 0.2,
        rise: 1.1,
        spread: 0.02,
      });
    }

    const men = squads();
    const hulls = armada();
    const here = heading();
    const daylight = [omaha, bocage, hamlets];
    let look = -1;

    return (t) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      env.uTime.value = t;
      const cut = look !== index;
      if (cut) {
        look = index;
        stage.mood(MOODS[index]!, 1);
        env.uCover.value = COVER[index]!;
        env.uSlab.value.set(...SLAB[index]!);
        env.uGap.value = env.uHole.value = env.uShock.value = 0;
        env.uBurstLight.value.setRGB(0, 0, 0);
        fx.wind[0] = index >= 7 && index <= 9 ? 0.0042 : 0.003;
        fx.wind[1] = index >= 7 && index <= 9 ? 0.0012 : 0.001;
        const night = index < 4;
        plain.visible = night;
        resort.visible = index === 9;
        for (const mesh of daylight) mesh.visible = !night && index !== 9;
        ocean.mesh.visible = !night;
        ocean.uniforms.uSurf.value = night ? 0 : index === 7 ? 0.4 : 1;
        coast.uniforms.uPlace.value = night
          ? index < 2
            ? PLACE.canal
            : PLACE.marsh
          : index === 9
            ? PLACE.resort
            : PLACE.omaha;
        ocean.uniforms.uCaps.value = index === 4 ? 0.45 : 0.85;
        coast.uniforms.uLawn.value = index === 11 ? 1 : 0;
        coast.uniforms.uWind.value = night ? 0.55 : 1;
        for (const mesh of pegasus) mesh.visible = index < 2;
        canalTrees.visible = index < 2;
        hedgerow.visible = night;
        for (const mesh of flagship) mesh.visible = index === 5 || index === 4;
        for (const mesh of town) mesh.visible = index === 9;
        for (const mesh of cemetery) mesh.visible = index === 11;
        if (index === 1) stage.shadow(0.03, 0.06, 0.13);
        else if (index === 4) stage.shadow(...flat(at(0.06, 4.36)), 0.1);
        else if (index === 5) stage.shadow(NEVADA[0], NEVADA[2], 0.12);
        else if (index === 8) stage.shadow(...flat(at(0.04, 0.17)), 0.32);
        else if (index === 9) stage.shadow(...flat(at(0.42, 0.25)), 0.13);
        else if (index === 10) stage.shadow(...flat(at(0.5, 0.2)), 1.3);
        else if (index === 11)
          stage.shadow(...flat(at(LAWN.u - 0.12, LAWN.d + 0.02)), 0.07, LAWN.y);
      }

      wash.begin();
      for (const item of [...flights, ...herds]) item.begin();

      if (index === 0) {
        const p = fly(GLIDE, t, here);
        gliders.put(
          p.x,
          p.y,
          p.z,
          p.yaw,
          p.pitch + 0.05,
          0.04 * Math.sin(t * 0.9)
        );
        const eye: Triple = [p.x - 0.021, p.y + 0.0065, p.z - 0.037];
        hold(shot, t, eye, [p.x + 0.006, p.y + 0.0004, p.z + 0.02]);
        stage.shadow(p.x, p.z, 0.03, p.y);
        for (const lag of [7.2, 13]) {
          const q = fly(GLIDE, 0, here);
          gliders.put(
            q.x - 0.0102 * (lag - t) + 0.03,
            q.y + 0.0116 * (lag - t),
            q.z + 0.0458 * (lag - t),
            q.yaw,
            q.pitch + 0.05
          );
        }
      } else if (index === 1) {
        const p = fly(LANDING, t, here);
        const slide = ramp(TOUCH + 1.4, TOUCH + 2, t);
        const stop = ramp(TOUCH + 3, TOUCH + 4.1, t);
        gliders.put(
          p.x,
          p.y,
          p.z,
          p.yaw + 0.06 * Math.sin(t * 3) * slide * (1 - stop) - 0.12 * stop,
          p.pitch * (1 - slide) + 0.05 * (1 - slide) - 0.028 * stop,
          0.03 * Math.sin(t * 5.5) * slide * (1 - stop) + 0.035 * stop
        );
        const lead = fly(LANDING, Math.min(t + 0.12, COLUMN), here);
        const settle = ramp(TOUCH + 2.6, TOUCH + 4.4, t);
        hold(
          shot,
          t,
          [
            -0.036 + 0.0016 * (t - TOUCH),
            0.0125 - 0.0005 * (t - TOUCH),
            -0.028 + 0.0014 * (t - TOUCH),
          ],
          [lead.x - 0.006 * settle, lead.y + 0.0016 - 0.0026 * settle, lead.z]
        );
        stage.sun.shadow.needsUpdate = true;
      } else if (index === 2) {
        const go = 0.062 * (t - COLUMN);
        for (let i = 0; i < 27; i++) {
          const [back, side, rise] = cohort(i);
          transports.put(
            go - back,
            0.62 + rise + Math.sin(t * 0.9 + i * 1.7) * 0.0008,
            side,
            Math.PI / 2,
            0.02,
            Math.sin(t * 0.8 + i * 2.1) * 0.035
          );
        }
        hold(
          shot,
          t,
          [go + 0.05, 0.629, -0.092],
          [go - 0.03 + 0.003 * (t - COLUMN), 0.616, 0.03]
        );
        stage.shadow(go - 0.03, 0, 0.12, 0.62);
      } else if (index === 3) {
        for (let i = 0; i < 34; i++) {
          const [x, y, z, size] = drop(i);
          const s = t - JUMP;
          const h = y - 0.0056 * s;
          if (h < 0.0002) continue;
          canopies.put(
            x + 0.0022 * s,
            h,
            z,
            noise(i * 3.1) * 6.28,
            Math.sin(t * 1.1 + i * 2.3) * 0.13,
            Math.cos(t * 0.9 + i * 1.7) * 0.13,
            size
          );
        }
        for (let i = 0; i < 9; i++) {
          const [back, side, rise] = cohort(i);
          transports.put(
            -0.16 + 0.062 * (t - JUMP) - back,
            0.185 + rise,
            0.3 + side * 0.8,
            Math.PI / 2,
            0.02,
            Math.sin(t + i * 2.1) * 0.05
          );
        }
        stage.shadow(0, 0.1, 0.16, 0.04);
      } else if (index === 4) {
        for (const ship of hulls) {
          const s = ship.speed * (t - ARMADA);
          const [x, , z] = at(ship.u, ship.d);
          const px = x + Math.sin(ship.yaw) * s;
          const pz = z + Math.cos(ship.yaw) * s;
          const l =
            ship.kind === "boat" ? 0.011 : ship.kind === "lct" ? 0.056 : 0.12;
          const r = ocean.ride(px, pz, ship.yaw, l, l * 0.14);
          const soft = ship.kind === "boat" ? 1 : 0.7;
          const herd =
            ship.kind === "boat"
              ? boats
              : ship.kind === "lct"
                ? lighters
                : ship.kind === "cargo"
                  ? cargo
                  : destroyers;
          const sink = ship.kind === "boat" ? 0.00062 : 0;
          herd.put(px, r.y * soft - sink, pz, ship.yaw, r.pitch, r.roll);
          if (ship.kind === "boat" && ship.wake)
            wash.spot(
              px + Math.sin(ship.yaw) * 0.0028,
              pz + Math.cos(ship.yaw) * 0.0028,
              0.0036,
              0.7
            );
          if (ship.kind === "boat")
            ramps.put(
              ...aboard(
                [px, r.y - sink, pz],
                ship.yaw,
                r.pitch,
                r.roll,
                [0, 0.4, 5.1]
              ),
              ship.yaw,
              r.pitch,
              r.roll
            );
          if (ship.wake)
            wash.wake(px, pz, ship.yaw, l, l * 0.13, 1, l * (l < 0.02 ? 9 : 5));
          if (ship.balloon)
            balloons.put(
              px + 0.004,
              0.196 + Math.sin(t * 0.6 + ship.u * 9) * 0.0012,
              pz - 0.002,
              1.9 + Math.sin(t * 0.3 + ship.u * 5) * 0.12,
              0.08
            );
        }
        poseFlagship(at(0.95, 5.15), EASTWARD + 0.5, 0);
        for (let i = 0; i < 9; i++) {
          const [back, side, rise] = cohort(i);
          const f = frame(
            ...flat(at(0.62, 4.84 + 0.065 * (t - ARMADA))),
            INLAND + Math.PI
          );
          transports.put(
            ...f(-back, side, 0.24 + rise),
            INLAND + Math.PI,
            0.01,
            Math.sin(t + i) * 0.03
          );
        }
      } else if (index === 5) {
        let kick = 0;
        for (const [when] of SALVOS)
          if (t > when)
            kick += Math.exp(-(t - when) * 1.5) * Math.sin((t - when) * 3.4);
        poseFlagship(NEVADA, EASTWARD, kick * 0.006);
        for (const [when, z] of SALVOS)
          if (t > when)
            wash.spot(
              ...flat(nevada(z * M, 0.043, 0)),
              0.012 + 0.012 * ramp(0, 1.2, t - when),
              0.62 * (1 - ramp(0.2, 2.4, t - when))
            );
        for (const [k, [a, r, yaw]] of [
          [-0.9, -0.5, 0.3],
          [0.7, -1.1, 0],
          [-0.35, -1.4, 0.1],
          [1.5, -0.2, 0],
        ].entries()) {
          const [x, , z] = nevada(a! + 0.006 * (t - GUNS), r!, 0);
          destroyers.put(x, 0, z, EASTWARD + yaw!);
          if (k < 3) wash.wake(x, z, EASTWARD + yaw!, 0.114, 0.0105, 0.7, 0.5);
        }
      } else if (index === 6) {
        const go = 0.075 * (t - ALOFT);
        const [bx, , bz] = at(0.1, 1.1);
        const f = frame(bx, bz, INLAND);
        for (let i = 0; i < 12; i++) {
          const [back, side, rise] = cohort(i);
          heavies.put(
            ...f(
              go - back * 1.15,
              side * 1.2,
              2.3 + rise * 1.4 + Math.sin(t * 0.8 + i * 1.9) * 0.0008
            ),
            INLAND,
            0.015,
            Math.sin(t * 0.7 + i * 2.7) * 0.03
          );
          for (let b = 0; b < 12; b++) {
            const start = ALOFT + 0.9 + (i % 9) * 0.05 + b * 0.16;
            const s = t - start;
            if (s < 0 || i > 11) continue;
            const from = 0.075 * (start - ALOFT) - back * 1.15;
            bombs.put(
              ...f(
                from + 0.072 * s,
                side * 1.2 + (b % 2 ? 0.0006 : -0.0006),
                2.299 +
                  rise * 1.4 +
                  Math.sin(start * 0.8 + i * 1.9) * 0.0008 -
                  0.0049 * s * s
              ),
              INLAND,
              -Math.min(1.1, 0.16 * s)
            );
          }
        }
        hold(
          shot,
          t,
          f(go - 0.128 + 0.004 * (t - ALOFT), -0.062, 2.326),
          f(go + 0.02, 0.006, 2.27)
        );
        const [sx, sy, sz] = f(go, 0, 2.3);
        stage.shadow(sx, sz, 0.12, sy);
      } else if (index === 7) {
        const pos = at(BOAT_U, TIDE + boatOut(t));
        const { y, pitch, roll } = lean(t, 0);
        pos[1] = y + 0.0005;
        const surge =
          0.05 *
          Math.exp(-Math.max(0, t - RAMP - 0.2) * 5) *
          ramp(RAMP + 0.1, RAMP + 0.3, t);
        const tilt = pitch - surge;
        boats.put(...pos, INLAND, tilt, roll);
        const open = 1.42 * ramp(RAMP, RAMP + 0.75, t) ** 1.6;
        ramps.put(
          ...aboard(pos, INLAND, tilt, roll, [0, 0.4, 5.1]),
          INLAND,
          tilt - open,
          roll
        );
        hold(
          shot,
          t,
          aboard(pos, INLAND, tilt * 0.8, roll * 0.8, [-0.55, 3.02, -5.05]),
          aboard(pos, INLAND, tilt * 0.35, roll * 0.5, [0.1, 2.42, 6])
        );
        wash.wake(pos[0], pos[2], INLAND, 0.0112, 0.0032, 1, 0.12);
        for (const [k, [du, back]] of [
          [0.034, 0.016],
          [-0.03, 0.006],
          [0.078, -0.004],
          [-0.082, 0.022],
          [-0.13, -0.008],
          [0.13, 0.012],
        ].entries()) {
          const other = at(BOAT_U + du!, TIDE + boatOut(t) + back!);
          const move = lean(t, k + 2);
          other[1] = move.y + 0.0004;
          boats.put(...other, INLAND, move.pitch, move.roll);
          ramps.put(
            ...aboard(other, INLAND, move.pitch, move.roll, [0, 0.4, 5.1]),
            INLAND,
            move.pitch,
            move.roll
          );
          wash.wake(other[0], other[2], INLAND, 0.0112, 0.0032, 1, 0.12);
        }
        stage.shadow(pos[0] + 0.0, pos[2] + 0.004, 0.016, 0.001);
        obstacles();
        for (const man of men) muster(man, SAND + 1.5);
      } else if (index === 8) {
        obstacles();
        for (const man of men) muster(man, t);
        for (let i = 0; i < 8; i++) {
          const u = -0.06 + i * 0.062 + noise(i * 3.3) * 0.02;
          const out =
            0.002 +
            noise(i * 7.1) * 0.016 +
            (i > 5 ? 0.045 * (1 - ramp(SAND, SAND + 6, t)) : 0);
          const pos = at(u, TIDE + out);
          const move = lean(t * 0.8, i);
          pos[1] = move.y * 0.7 + 0.0002;
          const yaw = INLAND + (noise(i * 5.9) - 0.5) * 0.24;
          const down = i > 5 ? ramp(SAND + 5.6, SAND + 6.4, t) : 1;
          emptied.put(...pos, yaw, move.pitch * 0.6, move.roll);
          ramps.put(
            ...aboard(pos, yaw, move.pitch * 0.6, move.roll, [0, 0.4, 5.1]),
            yaw,
            -1.42 * down,
            move.roll
          );
          wash.wake(pos[0], pos[2], yaw, 0.0112, 0.0032, 0.6, 0.03);
        }
        for (const [u, d, yaw] of [
          [0.28, 0.14, 0.2],
          [0.4, 0.2, -0.3],
        ] as const) {
          const [x, , z] = at(u, d);
          tanks.put(x, sand(d), z, INLAND + yaw);
        }
        offshore(t, 0.9);
        stage.sun.shadow.needsUpdate = true;
      } else if (index === 9) {
        for (const [k, u] of [0.436, 0.395, 0.34, 0.27, 0.18, 0.06].entries()) {
          const pos = at(u, TIDE + 0.02 + noise(k * 3.7) * 0.006);
          opened.put(
            pos[0],
            0.0006,
            pos[2],
            INLAND + (noise(k * 5) - 0.5) * 0.12
          );
          wash.wake(pos[0], pos[2], INLAND, 0.056, 0.0116, 0.5, 0.06);
          if (k > 1)
            balloons.put(
              pos[0],
              0.192,
              pos[2],
              2 + Math.sin(t * 0.3 + k) * 0.1,
              0.06
            );
        }
        for (const [k, [u0, d0, u1, d1, from, to]] of ASHORE.entries()) {
          const s = Math.max(0, (t - from) / (to - from));
          const d = d0 + (d1 - d0) * s;
          const a = at(u0 + (u1 - u0) * s, d);
          const [ex, , ez] = at(u1, d1);
          const [sx, , sz] = at(u0, d0);
          tanks.put(
            a[0],
            strand(d),
            a[2],
            Math.atan2(ex - sx, ez - sz),
            0.026 + (s > 0 ? Math.sin(t * 5 + k * 2) * 0.004 : 0),
            Math.sin(t * 3.7 + k) * 0.004
          );
        }
        for (let i = 0; i < 44; i++) {
          const speed = 0.0014 + noise(i * 2.7) * 0.0006;
          const d = 0.322 - noise(i * 3.1) * 0.12 - speed * (t - EAST);
          const u = 0.47 - noise(i * 7.3) ** 1.3 * 0.36;
          if (d < 0.172 || Math.abs(d - 0.262) + Math.abs(u - 0.5) < 0.026)
            continue;
          const [x, , z] = at(u, d);
          walkers.put(
            x,
            strand(d) + Math.abs(Math.sin(t * 6 + i * 2)) * 0.00005,
            z,
            INLAND + (noise(i * 4.9) - 0.5) * 0.5,
            0.06,
            Math.sin(t * 6 + i * 2) * 0.05
          );
        }
        for (let i = 0; i < 7; i++) {
          const d = 0.19 + noise(i * 3) * 0.05;
          const [x, , z] = at(0.32 - i * 0.075, d);
          trucks.put(x, strand(d), z, EASTWARD + (i % 2 ? 0.2 : Math.PI));
        }
        for (let i = 0; i < 64; i++) {
          const u = 0.48 - i * 0.0128 + noise(i * 2.3) * 0.006;
          const d = 0.262 + (i % 3) * 0.013 + noise(i * 4.1) * 0.008;
          if (i < 9 && i % 4) continue;
          const [x, , z] = at(u, d);
          crosses.put(x, strand(d) - 0.0001, z, noise(i * 9.7) * 6.28);
        }
        offshore(t, 1);
        stage.sun.shadow.needsUpdate = true;
      } else if (index === 10) {
        for (let i = 0; i < 14; i++) {
          const u = -1.3 + i * 0.2 + noise(i * 3.7) * 0.09;
          const pos = at(u, TIDE + 0.02 + noise(i * 5.1) * 0.012);
          opened.put(
            pos[0],
            0.0006,
            pos[2],
            INLAND + (noise(i * 2.3) - 0.5) * 0.2
          );
          if (i < 8)
            wash.wake(pos[0], pos[2], INLAND, 0.056, 0.0116, 0.4, 0.05);
          if (i % 2 === 0)
            balloons.put(
              pos[0],
              0.198,
              pos[2],
              2.4 + Math.sin(t * 0.3 + i) * 0.1,
              0.06
            );
        }
        for (let i = 0; i < 46; i++) {
          const u =
            -0.9 + noise(i * 1.7) * 2.3 + (i % 3 ? 0.002 * (t - EVENING) : 0);
          const d = 0.02 + (i % 4) * 0.045 + noise(i * 3.9) * 0.02;
          const [x, , z] = at(u, d);
          trucks.put(x, sand(d), z, i % 3 ? EASTWARD : INLAND + noise(i) * 0.6);
        }
        for (let i = 0; i < 18; i++) {
          const d = 0.05 + noise(i * 5.3) * 0.2;
          const [x, , z] = at(-0.5 + noise(i * 2.1) * 1.8, d);
          tanks.put(x, sand(d), z, INLAND + noise(i * 3) * 2);
        }
        offshore(t, 0);
      }

      for (const item of [...flights, ...herds]) item.end();

      let glow = 0;
      if (index === 2 || index === 3) {
        for (let i = 0; i < 12; i++) {
          const when = shot.at + i * 0.47 + noise(i * 3) * 0.2;
          if (t < when) continue;
          const flash = 0.022 * Math.exp(-(t - when) / 0.09);
          if (flash < glow) continue;
          glow = flash;
          env.uBurstPos.value.set(
            -0.5 + noise(i * 5) * 1.2,
            index === 2 ? 0.3 : 0.22,
            0.3 + noise(i * 7) * 0.8
          );
        }
      } else if (index === 5)
        for (const [when, z, y] of SALVOS)
          if (t > when) {
            const flash = 0.017 * Math.exp(-(t - when) / 0.12);
            if (flash < glow) continue;
            glow = flash;
            env.uBurstPos.value.set(...nevada(z * M, 0.034, (y + 7) * M));
          }
      env.uBurstLight.value.setRGB(glow, glow * 0.62, glow * 0.28);

      let shake = index === 0 ? 0.0004 : index === 7 ? 0.0009 : 0;
      if (index === 1)
        shake =
          0.0006 *
          ramp(TOUCH + 1.4, TOUCH + 1.7, t) *
          ramp(TOUCH + 4, TOUCH + 2.4, t);
      if (index === 5)
        for (const [when] of SALVOS)
          if (t > when + 0.35)
            shake += 0.0035 * Math.exp(-(t - when - 0.35) * 5);
      frameShot(stage.camera, shot, t, shake);
      ocean.update(t);
      fx.update(t);

      mirror.on = index < 4 || index === 5;
      stage.exposure =
        index === 2
          ? 2.5
          : index === 1
            ? 3.8
            : index < 4
              ? 3.1
              : index === 6
                ? 1.2
                : index === 4
                  ? 1.75
                  : index === 10
                    ? 1.6
                    : 1.5;
      stage.saturation =
        index < 4
          ? 1.05
          : index === 7 || index === 8
            ? 0.98
            : index === 4 || index === 5 || index === 10
              ? 1.06
              : 1.2;
      stage.vignette = index < 4 ? 0.34 : index >= 7 && index <= 8 ? 0.3 : 0.2;
      stage.bloom = index < 4 ? 0.055 : index === 5 ? 0.045 : 0.03;
      stage.flash = 0;
    };

    function poseFlagship([x, , z]: Triple, yaw: number, roll: number) {
      const r = ocean.ride(x, z, yaw, 0.18, 0.03);
      for (const mesh of flagship) {
        mesh.position.set(x, r.y * 0.4, z);
        mesh.rotation.set(-r.pitch * 0.5, yaw, r.roll * 0.4 + roll, "YXZ");
      }
      wash.wake(x, z, yaw, 0.185, 0.032, 0.5, 0.3);
    }

    function offshore(t: number, lift: number) {
      for (let i = 0; i < 22; i++) {
        const u = -2.6 + noise(i * 2.9) * 5.6;
        const d = 0.95 + noise(i * 4.7) * 2.6;
        const [x, , z] = at(u, d);
        const yaw = INLAND + (noise(i * 6.1) - 0.5) * 1.4;
        (i % 3 === 0 ? destroyers : cargo).put(x, 0, z, yaw);
        if (i % 2)
          balloons.put(
            x,
            0.21 + lift * 0.01,
            z,
            2 + Math.sin(t * 0.3 + i) * 0.1,
            0.06
          );
      }
    }

    function obstacles(from = -9) {
      for (let i = 0; i < 118; i++) {
        const u = -0.42 + i * 0.0135 + noise(i * 2.3) * 0.006;
        if (u < from) continue;
        const d = 0.205 + (i % 3) * 0.02 + noise(i * 4.1) * 0.009;
        const [x, , z] = at(u, d);
        crosses.put(x, sand(d) - 0.0001, z, noise(i * 9.7) * 6.28);
      }
      for (let i = 0; i < 80; i++) {
        const u = -0.42 + i * 0.02 + noise(i * 3.3) * 0.006;
        if (u < from) continue;
        const d = 0.272 + (i % 2) * 0.017 + noise(i * 5.1) * 0.006;
        const [x, , z] = at(u, d);
        stakes.put(
          x,
          sand(d) - 0.0001,
          z,
          INLAND + Math.PI + (noise(i) - 0.5) * 0.4
        );
      }
      for (const [u, d, turn] of [
        [0.34, -0.1, 0.7],
        [0.6, -0.12, 0.9],
        [0.12, -0.13, 0.4],
      ] as const) {
        const [x, , z] = at(u, d);
        forts.put(x, ground(x, z) - 0.0008, z, INLAND + Math.PI + turn);
      }
    }

    function muster(man: Man, t: number) {
      const run = Math.max(0, t - man.start) * man.speed;
      const d = Math.max(man.stop, man.d - run);
      const moving = d > man.stop && run > 0;
      const [x, , z] = at(man.u + man.drift * (man.d - d), d);
      const y = sand(d);
      if (moving || run === 0)
        walkers.put(
          x,
          y +
            (moving ? Math.abs(Math.sin(t * 8 + man.u * 90)) * 0.00007 : 0) -
            0.0001,
          z,
          INLAND + man.drift * 0.6,
          moving ? 0.1 : 0,
          moving ? Math.sin(t * 8 + man.u * 90) * 0.06 : 0
        );
      else sheltered.put(x, y, z, INLAND + man.drift);
    }

    function level(x: number, z: number) {
      const [, d] = coastal(x, z);
      return d < RESORT - 0.03 ? 0.0045 : Math.min(0.0045, strand(d));
    }
  },
};

interface Man {
  u: number;
  d: number;
  stop: number;
  start: number;
  speed: number;
  drift: number;
}

function squads(): Man[] {
  return Array.from({ length: 104 }, (_, i) => {
    const boat = i % 8;
    const early = i < 58;
    const shelter = noise(i * 6.7);
    return {
      u: -0.06 + boat * 0.062 + (noise(i * 3.9) - 0.5) * 0.034,
      d: early ? 0.3 - noise(i * 2.1) * 0.26 : TIDE - 0.004 - noise(i) * 0.02,
      stop: early
        ? shelter < 0.45
          ? 0.004 + noise(i * 8.3) * 0.012
          : 0.2 + noise(i * 4.7) * 0.05
        : 0.2 + noise(i * 4.7) * 0.06,
      start: early ? SAND - 6 : SAND - 1 + noise(i * 5.3) * 5,
      speed: 0.0021 + noise(i * 7.7) * 0.0012,
      drift: (noise(i * 9.1) - 0.5) * 0.4,
    };
  }).map((man) => ({ ...man, d: Math.max(man.d, man.stop) }));
}

interface Hull {
  kind: "boat" | "lct" | "cargo" | "escort";
  u: number;
  d: number;
  yaw: number;
  speed: number;
  wake?: boolean;
  balloon?: boolean;
}

function armada(): Hull[] {
  const list: Hull[] = [];
  for (const [i, [u, d]] of [
    [0.03, 4.352],
    [0.05, 4.378],
    [0.018, 4.402],
    [0.084, 4.396],
    [0.058, 4.424],
    [0.112, 4.436],
    [0.03, 4.462],
    [0.14, 4.47],
    [0.086, 4.49],
    [0.19, 4.5],
    [0.15, 4.53],
    [0.23, 4.55],
  ].entries())
    list.push({
      kind: "boat",
      u: u!,
      d: d!,
      yaw: INLAND + (noise(i * 5.3) - 0.5) * 0.14,
      speed: 0.0085,
      wake: i < 9,
    });
  for (const [i, [u, d]] of [
    [0.24, 4.44],
    [0.33, 4.52],
    [0.2, 4.62],
    [0.46, 4.56],
    [0.36, 4.68],
  ].entries())
    list.push({
      kind: "lct",
      u: u!,
      d: d!,
      yaw: INLAND + 0.03,
      speed: 0.005,
      wake: i < 2,
      balloon: i > 1,
    });
  for (const [i, [u, d]] of [
    [0.13, 4.64],
    [0.4, 4.6],
    [0.3, 4.86],
    [0.62, 4.72],
    [0.55, 5.02],
    [0.18, 5.05],
  ].entries())
    list.push({
      kind: "cargo",
      u: u!,
      d: d!,
      yaw: EASTWARD + 0.35 + (noise(i * 8.1) - 0.5) * 0.3,
      speed: 0,
      balloon: i > 1,
    });
  for (let i = 0; i < 18; i++)
    list.push({
      kind: "cargo",
      u: 0.3 + (i % 6) * 0.3 + noise(i * 3.7) * 0.18,
      d: 5.25 + Math.floor(i / 6) * 0.45 + noise(i * 5.9) * 0.24,
      yaw: EASTWARD + 0.35 + (noise(i * 8.1) - 0.5) * 0.3,
      speed: 0,
      balloon: i % 2 === 0,
    });
  for (let i = 0; i < 10; i++)
    list.push({
      kind: "escort",
      u: 0.45 + (i % 4) * 0.42 + noise(i * 7.3) * 0.2,
      d: 4.5 + Math.floor(i / 4) * 0.6 + noise(i * 2.3) * 0.2,
      yaw: EASTWARD + (i % 2 ? 0.2 : Math.PI - 0.25),
      speed: 0.007,
      wake: i === 0,
    });
  return list;
}

function drop(i: number): [x: number, y: number, z: number, size: number] {
  if (i === 0) return [-0.0065, 0.0545, 0.029, 1];
  if (i === 1) return [0.0165, 0.0485, 0.052, 1];
  const far = 0.06 + noise(i * 3.7) ** 1.4 * 0.42;
  return [
    (noise(i * 5.3) - 0.5) * (0.12 + far * 1.15),
    0.028 + noise(i * 7.9) * 0.105,
    far,
    1,
  ];
}

function flat([x, , z]: Triple): [number, number] {
  return [x, z];
}

function lot(
  u: number,
  d: number,
  y: number,
  yaw: number,
  size: number,
  tone: number
): Lot {
  const [x, z] = onShore(u, d);
  const s = size * M;
  return {
    x,
    y,
    z,
    yaw,
    loss: 0,
    sx: s,
    sy: s,
    sz: s,
    tint: new Color(tone, tone, tone),
  };
}

function tuft(x: number, y: number, z: number, pick: number, s: number): Lot {
  const tone = 0.7 + ((pick * 7) % 1) * 0.5;
  return {
    x,
    y,
    z,
    yaw: pick * 40,
    loss: 0,
    sx: s * (1 + ((pick * 13) % 1) * 0.5),
    sy: s,
    sz: s * (1 + ((pick * 17) % 1) * 0.5),
    tint: new Color(tone, tone, tone * 0.94),
  };
}

const PLOTS: [u: number, d: number][] = [];
for (let i = 0; i < 62; i++)
  for (let j = 0; j < 46; j++) {
    if (j === 22 || j === 23) continue;
    PLOTS.push([
      LAWN.u - 0.169 + i * 0.0046 + (i > 30 ? 0.006 : 0),
      LAWN.d - 0.058 + j * 0.0026,
    ]);
  }

function graves(star: boolean): Lot[] {
  return PLOTS.filter((_, i) => noise(i * 3.7 + 2) > 0.982 === star).map(
    ([u, d]) => lot(u, d, LAWN.y - 0.00002, EASTWARD, 1, 1.12)
  );
}

function pineRows(): Lot[] {
  const list: Lot[] = [];
  for (let i = 0; i < 64; i++) {
    const back = i % 2 === 0;
    const u = LAWN.u - 0.2 + noise(i * 2.3) * 0.44;
    const d = back
      ? LAWN.d - 0.07 - noise(i * 3.1) * 0.02
      : LAWN.d + 0.071 + noise(i * 5.7) * 0.012;
    if (!back && noise(i * 9.3) > 0.42) continue;
    list.push({
      ...lot(u, d, LAWN.y - 0.0002, i, 1.3 + noise(i * 4.1) * 1.1, 0.9),
    });
  }
  for (let i = 0; i < 22; i++)
    list.push(
      lot(
        LAWN.u + 0.135 + noise(i * 3.3) * 0.05,
        LAWN.d - 0.06 + noise(i * 7.1) * 0.13,
        LAWN.y - 0.0002,
        i,
        1.4 + noise(i * 2.7) * 1.2,
        0.9
      )
    );
  return list;
}

export default scene;
