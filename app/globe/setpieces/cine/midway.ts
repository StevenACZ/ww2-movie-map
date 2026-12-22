import { type Mesh, type Object3D, Vector3 } from "three";
import type { SoundCue } from "../audio";
import { aim } from "./aircraft";
import type { Mood } from "./env";
import { carrier, escort, KURE, type Paint } from "./fleet";
import { Fx } from "./fx";
import { Mirror } from "./mirror";
import { Ocean } from "./ocean";
import {
  dauntless,
  devastator,
  fly,
  Flight,
  heading,
  type Leg,
  plainMesh,
  shipMesh,
  zero,
} from "./planes";
import type { CineDef } from "./scene";
import {
  center,
  frameShot,
  type Key,
  noise,
  ramp,
  type Shot,
  shotIndex,
} from "./shots";
import { blade, fuse, spindle } from "./superfort";
import { Wash } from "./wash";

const M = 0.001;
const TORPEDO = 7;
const DITCH = 11;
const LOST = DITCH + 2.5;
const ALOFT = 14.5;
const PUSH = 18;
const DIVE = 21.2;
const FALL = 25.8;
const HITS = 28.4;
const COLUMNS = 35;
const YORKTOWN = 41;
const HIRYU = 47;
const REST = 52;
const END = 64;

const SPEED = 0.0145;
const YAW = 2.4;
const F: [number, number] = [Math.sin(YAW), Math.cos(YAW)];
const R: [number, number] = [-Math.cos(YAW), Math.sin(YAW)];
const RADIUS = 0.62;
const DECK = 19;
const DELAY = 1.25;

type Triple = [number, number, number];

function pan(from: number, to: number, a: Triple, b: Triple): Key[] {
  return [
    [from, ...a],
    [to, ...b],
  ];
}

function rel(ahead: number, right: number, y: number): Triple {
  return [F[0] * ahead + R[0] * right, y, F[1] * ahead + R[1] * right];
}

const EARLY: Mood = {
  azimuth: 96,
  elevation: 15,
  sun: 0xffe3c2,
  sunPower: 2.7,
  zenith: 0x2e5f9e,
  horizon: 0xc3cdd2,
  ground: 0x20313b,
  haze: 0.022,
  hazeHeight: 0.9,
};

const FORENOON: Mood = {
  azimuth: 112,
  elevation: 44,
  sun: 0xfff1dc,
  sunPower: 3.3,
  zenith: 0x1f58a6,
  horizon: 0xb6cbd8,
  ground: 0x1c3644,
  haze: 0.02,
  hazeHeight: 1.2,
};

const AFTERNOON: Mood = {
  azimuth: 248,
  elevation: 34,
  sun: 0xffe8c6,
  sunPower: 3.1,
  zenith: 0x3a69a0,
  horizon: 0xc4ccca,
  ground: 0x22343c,
  haze: 0.03,
  hazeHeight: 1,
};

const DUSK: Mood = {
  azimuth: 288,
  elevation: 5.5,
  sun: 0xff9a55,
  sunPower: 3,
  zenith: 0x2a3f68,
  horizon: 0xc98f70,
  ground: 0x1a232c,
  haze: 0.035,
  hazeHeight: 0.8,
};

const LAST: Mood = {
  azimuth: 290,
  elevation: 9,
  sun: 0xffc184,
  sunPower: 3.3,
  zenith: 0x355a8c,
  horizon: 0xd2b299,
  ground: 0x1c2c36,
  haze: 0.026,
  hazeHeight: 0.9,
};

const RUN_YAW = 0.35;
const RUN: [number, number] = [Math.sin(RUN_YAW), Math.cos(RUN_YAW)];
const RUN_SIDE: [number, number] = [-RUN[1], RUN[0]];
const RUN_SPEED = 0.058;

function lane(ahead: number, side: number, y: number): Triple {
  return [
    RUN[0] * ahead + RUN_SIDE[0] * side,
    y,
    RUN[1] * ahead + RUN_SIDE[1] * side,
  ];
}

const VIEW: Triple = [0.5, 0.42, 2.1];

const shots: Shot[] = [
  {
    at: 0,
    eye: pan(0, TORPEDO, rel(0.3, 0.088, 0.0075), rel(0.318, 0.082, 0.0085)),
    look: pan(0, TORPEDO, rel(0.1, 0.005, 0.0165), rel(0.18, 0.012, 0.0165)),
    fov: [
      [0, 40],
      [TORPEDO, 46],
    ],
    near: 0.001,
  },
  {
    at: TORPEDO,
    eye: [],
    look: [],
    fov: [[0, 40]],
    near: 0.001,
    focus: new Vector3(),
  },
  {
    at: DITCH,
    eye: pan(DITCH, ALOFT, lane(0.52, 0.035, 0.0045), lane(0.52, 0.035, 0.005)),
    look: pan(DITCH, ALOFT, lane(0.2, -0.01, 0.03), lane(0.24, -0.03, 0.024)),
    fov: [
      [DITCH, 34],
      [ALOFT, 40],
    ],
    near: 0.001,
  },
  { at: ALOFT, eye: [], look: [], fov: [[0, 40]], near: 0.002, far: 200 },
  { at: PUSH, eye: [], look: [], fov: [[0, 46]], near: 0.002, far: 200 },
  { at: DIVE, eye: [], look: [], fov: [[0, 48]], near: 0.001 },
  { at: FALL, eye: [], look: [], fov: [[0, 52]], near: 0.0008 },
  {
    at: HITS,
    eye: pan(HITS, COLUMNS, rel(0.2, 0.36, 0.014), rel(0.27, 0.35, 0.017)),
    look: [
      [HITS, ...rel(0.03, 0, 0.028)],
      [31, ...rel(0.05, 0, 0.045)],
      [COLUMNS, ...rel(0.09, 0, 0.064)],
    ],
    fov: [
      [HITS, 38],
      [COLUMNS, 44],
    ],
    near: 0.002,
  },
  {
    at: COLUMNS,
    eye: pan(COLUMNS, YORKTOWN, VIEW, [0.42, 0.5, 2.22]),
    look: pan(COLUMNS, YORKTOWN, [-0.25, 0.46, -0.4], [-0.22, 0.52, -0.4]),
    fov: [[0, 40]],
    near: 0.01,
  },
  {
    at: YORKTOWN,
    eye: pan(YORKTOWN, HIRYU, [-0.21, 0.026, 0.25], [-0.13, 0.031, 0.27]),
    look: pan(YORKTOWN, HIRYU, [0.0, 0.022, 0], [0.012, 0.026, 0]),
    fov: [[0, 42]],
    near: 0.002,
  },
  {
    at: HIRYU,
    eye: pan(HIRYU, REST, [0.3, 0.05, 0.19], [0.27, 0.064, 0.24]),
    look: pan(HIRYU, REST, [0, 0.034, -0.01], [-0.01, 0.045, -0.01]),
    fov: [[0, 42]],
    near: 0.002,
  },
  { at: REST, eye: [], look: [], fov: [[0, 40]], near: 0.0006 },
];

const NAVY: Paint = {
  side: 0x46545f,
  deck: 0x39434a,
  upper: 0x56646e,
  boot: 0x17191b,
  below: 0x43322d,
  dark: 0x1a1e21,
};

const IJN: Paint = { ...KURE, upper: 0x70777a };

function circling(t: number): { x: number; z: number; yaw: number } {
  const w = SPEED / RADIUS;
  const turn = Math.min(0, t - HITS) * w;
  const straight = Math.max(0, t - HITS) * SPEED * 0.8;
  const cx = R[0] * RADIUS;
  const cz = R[1] * RADIUS;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return {
    x: cx - RADIUS * (R[0] * c - F[0] * s) + F[0] * straight,
    z: cz - RADIUS * (R[1] * c - F[1] * s) + F[1] * straight,
    yaw: YAW - turn,
  };
}

const LEAD: Leg[] = [
  [PUSH, ...rel(-2.35, -0.02, 4.42)],
  [PUSH + 1.4, ...rel(-2.2, -0.02, 4.42)],
  [PUSH + 2.3, ...rel(-2.09, 0.0, 4.36)],
  [PUSH + 3.4, ...rel(-1.98, 0.01, 4.1)],
];

const PLUNGE: Leg[] = [
  [DIVE - 1.4, ...rel(-0.8, -0.02, 2.05)],
  [DIVE, ...rel(-0.66, -0.014, 1.68)],
  [DIVE + 2.4, ...rel(-0.42, -0.004, 1.03)],
  [FALL, ...rel(-0.2, 0, 0.44)],
  [FALL + 1.2, ...rel(-0.04, 0.002, 0.2)],
  [FALL + 2.4, ...rel(0.2, 0.01, 0.12)],
  [FALL + 4, ...rel(0.52, 0.05, 0.1)],
];

const AWAY: Leg[] = [
  [HITS - 1, ...rel(-0.3, 0.05, 0.28)],
  [HITS + 0.6, ...rel(-0.06, 0.09, 0.08)],
  [HITS + 1.8, ...rel(0.12, 0.17, 0.034)],
  [HITS + 2.9, ...rel(0.24, 0.29, 0.024)],
  [HITS + 3.9, ...rel(0.33, 0.42, 0.026)],
];

const STRIKES: [at: number, ahead: number, right: number, size: number][] = [
  [28.62, -0.072, 0.002, 2.5],
  [29.75, 0.05, -0.003, 2.7],
  [30.9, -0.012, 0.004, 3],
];

const MISSES: [at: number, ahead: number, right: number, size: number][] = [
  [29.2, 0.11, 0.046, 2.3],
  [30.35, -0.03, 0.052, 2.5],
];

const HANGAR = 32.5;

const WRECKS: [x: number, z: number, yaw: number][] = [
  [0, 0, YAW],
  [1, -1.6, 0.9],
  [-1.3, -1.5, -2.5],
];

function albatross() {
  const wings = [-1, 1].map((side) =>
    blade(
      (
        [
          [0, 0.13, 0.25, 0, 0.12],
          [0.28, 0.14, 0.215, 0.035, 0.1],
          [0.55, 0.15, 0.185, 0.03, 0.09],
          [0.85, 0.085, 0.13, -0.015, 0.08],
          [1.02, -0.01, 0.04, -0.05, 0.07],
        ] as const
      ).map(([x, z, chord, y, thick]) => ({
        at: [side * x, y + 0.02, z] as Triple,
        chord,
        thick,
      }))
    )
  );
  return fuse([
    [
      spindle(
        [
          [-0.4, 0.02],
          [-0.28, 0.06],
          [-0.08, 0.095],
          [0.12, 0.1],
          [0.24, 0.065],
          [0.32, 0.058],
          [0.4, 0.045],
          [0.44, 0.018],
        ],
        14
      ),
      0xe9e7df,
    ],
    [
      spindle(
        [
          [0.42, 0.02],
          [0.5, 0.014],
          [0.55, 0.004],
        ],
        8
      ).translate(0, -0.006, 0),
      0xc99a6c,
    ],
    [
      blade([
        { at: [-0.11, 0.012, -0.3], chord: 0.17, thick: 0.05 },
        { at: [0.11, 0.012, -0.3], chord: 0.17, thick: 0.05 },
      ]),
      0x3a332d,
    ],
    ...wings.map((wing): [typeof wing, number] => [wing, 0x3d3630]),
  ]);
}

const cue = (
  at: number,
  kind: SoundCue["kind"],
  level: number,
  more: Partial<SoundCue> = {}
): SoundCue => ({ at, kind, level, ...more });

const scene: CineDef = {
  heavy: 30.4,
  shots,
  labels: [
    {
      text: "Akagi",
      from: 1.2,
      to: 5.4,
      at: (t, out) => out.set(...rel(0.02 + SPEED * t, 0, 0.052)),
    },
    {
      text: "Kaga",
      from: COLUMNS + 0.5,
      to: YORKTOWN - 0.3,
      at: (_t, out) => out.set(WRECKS[0]![0], 0.05, WRECKS[0]![1]),
    },
    {
      text: "Akagi",
      from: COLUMNS + 0.9,
      to: YORKTOWN - 0.3,
      at: (_t, out) => out.set(WRECKS[1]![0], 0.05, WRECKS[1]![1]),
    },
    {
      text: "Soryu",
      from: COLUMNS + 1.3,
      to: YORKTOWN - 0.3,
      at: (_t, out) => out.set(WRECKS[2]![0], 0.05, WRECKS[2]![1]),
    },
    {
      text: "USS Yorktown",
      from: YORKTOWN + 0.5,
      to: YORKTOWN + 4.4,
      at: (_t, out) => out.set(0, 0.062, 0),
    },
    {
      text: "Hiryu",
      from: HIRYU + 0.4,
      to: HIRYU + 3.6,
      at: (_t, out) => out.set(0, 0.052, 0),
    },
  ],
  cues: [
    cue(0, "surf", 0.85, { length: 8, offset: 3, fade: [1, 1.4] }),
    cue(0, "wind", 0.35, { length: 7.6, offset: 6, fade: [1, 1] }),
    cue(0.6, "heavy-prop", 0.34, {
      length: 6.8,
      rate: 1.24,
      distance: 0.6,
      fade: [3.6, 0.8],
    }),
    cue(6.2, "radial-pass", 0.8, { rate: 1.28, pan: 0.4 }),
    cue(TORPEDO - 0.1, "heavy-prop", 1, {
      length: 4.4,
      rate: 1.08,
      offset: 2,
      fade: [0.25, 0.5],
    }),
    cue(TORPEDO, "wind", 0.75, { length: 4.2, offset: 1, fade: [0.4, 0.5] }),
    cue(TORPEDO + 0.5, "gunfire", 0.62, { distance: 0.15, pan: -0.4 }),
    cue(TORPEDO + 1.6, "far", 0.42, { distance: 0.9, pan: 0.3 }),
    cue(TORPEDO + 2.25, "gunfire", 0.7, { distance: 0.1, pan: 0.5 }),
    cue(TORPEDO + 3.3, "far", 0.36, { distance: 1.2, pan: -0.3 }),
    cue(DITCH - 0.2, "surf", 0.6, { length: 4, offset: 8, fade: [0.5, 0.5] }),
    cue(DITCH - 0.1, "heavy-prop", 0.62, {
      length: 3.9,
      rate: 1.12,
      offset: 7,
      distance: 0.12,
      fade: [1.9, 0.35],
    }),
    cue(DITCH + 0.2, "gunfire", 0.46, {
      length: 0.75,
      distance: 0.45,
      pan: 0.3,
    }),
    cue(DITCH + 1.75, "gunfire", 0.42, {
      length: 0.6,
      distance: 0.4,
      pan: -0.2,
    }),
    cue(LOST + 0.3, "depth", 0.3, { length: 0.9, fade: [0, 0.5] }),
    cue(LOST + 0.34, "splash", 1, { distance: 0.08 }),
    cue(ALOFT - 0.2, "drone", 1, { length: 4, fade: [0.6, 0.6] }),
    cue(ALOFT - 0.1, "heavy-prop", 0.5, {
      length: 3.9,
      rate: 1.05,
      offset: 5,
      fade: [0.5, 0.6],
    }),
    cue(ALOFT, "wind", 0.6, { length: 4, offset: 9, fade: [0.6, 0.6] }),
    cue(PUSH - 0.4, "heavy-prop", 0.85, {
      length: 3.9,
      rate: 1.16,
      offset: 1,
      fade: [0.7, 0.5],
    }),
    cue(PUSH - 0.2, "wind", 1, { length: 3.8, offset: 3, fade: [2, 0.6] }),
    cue(DIVE - 0.3, "heavy-prop", 1.15, {
      length: 5,
      rate: 1.36,
      offset: 8,
      fade: [0.5, 0.12],
    }),
    cue(DIVE - 0.2, "wind", 2, {
      length: 4.9,
      rate: 1.3,
      offset: 6,
      fade: [3.6, 0.15],
    }),
    cue(DIVE + 0.7, "far", 0.4, { distance: 0.7, pan: -0.5 }),
    cue(DIVE + 2, "far", 0.46, { distance: 0.6, pan: 0.5 }),
    cue(DIVE + 3.2, "far", 0.44, { distance: 0.5, pan: -0.2 }),
    cue(FALL, "wind", 1.35, {
      length: 2.7,
      rate: 1.55,
      offset: 2,
      fade: [0.12, 0.2],
    }),
    cue(HITS - 0.2, "radial-pass", 0.72, { rate: 1.28, pan: -0.3 }),
    cue(HITS - 0.1, "surf", 0.62, { length: 7.3, offset: 5, fade: [0.4, 1] }),
    ...STRIKES.flatMap(([at, , , size], i) => [
      cue(at + DELAY, "boom", 0.3 * size, {
        distance: 0.22,
        pan: i - 1 ? 0.25 : -0.3,
        length: i === 2 ? 2 : 0.75,
        fade: [0, i === 2 ? 1 : 0.4],
      }),
      cue(at + DELAY + 0.03, "depth", 0.13 * size, {
        length: 0.6,
        fade: [0, 0.35],
      }),
    ]),
    ...MISSES.flatMap(([at, , , size], i) => [
      cue(at + DELAY, "splash", 0.46 * size, {
        pan: i ? -0.45 : 0.45,
        rate: i ? 0.9 : 1.15,
        distance: 0.03,
      }),
      cue(at + DELAY - 0.04, "depth", 0.08 * size, { length: 0.35 }),
    ]),
    cue(HANGAR + DELAY, "blast", 0.95, { distance: 0.3 }),
    cue(HANGAR + DELAY + 0.05, "rumble", 0.8),
    cue(HANGAR + DELAY + 0.5, "blast-tail", 0.7),
    cue(COLUMNS - 0.2, "wind", 0.6, { length: 6.6, offset: 4, fade: [1, 1] }),
    cue(COLUMNS, "fire", 0.5, {
      length: 6.4,
      distance: 1.5,
      offset: 3,
      fade: [1.4, 1],
    }),
    cue(COLUMNS + 0.3, "heavy-prop", 0.62, {
      length: 6,
      rate: 1.14,
      offset: 10,
      distance: 0.3,
      fade: [5, 0.5],
    }),
    cue(COLUMNS + 1.9, "far", 0.6, { distance: 1.7, pan: -0.4 }),
    cue(COLUMNS + 4.4, "far", 0.42, { distance: 2.2, pan: 0.5 }),
    cue(YORKTOWN - 0.3, "sea", 0.5, {
      length: 6.7,
      offset: 2,
      distance: 0.2,
      fade: [0.9, 0.9],
    }),
    cue(YORKTOWN - 0.2, "wind", 0.5, { length: 6.6, offset: 8, fade: [1, 1] }),
    cue(YORKTOWN, "fire", 0.42, {
      length: 6.4,
      distance: 0.6,
      offset: 9,
      fade: [1, 1],
    }),
    cue(YORKTOWN + 0.4, "engine", 0.3, {
      length: 6,
      distance: 0.8,
      pan: 0.4,
      fade: [1.6, 1.8],
    }),
    cue(HIRYU - 0.3, "fire", 1.05, {
      length: 5.8,
      distance: 0.2,
      offset: 5,
      fade: [0.9, 1.3],
    }),
    cue(HIRYU - 0.2, "surf", 0.4, { length: 5.8, offset: 1, fade: [1, 1.2] }),
    cue(HIRYU + 0.2, "blast-tail", 0.3, { distance: 1 }),
    cue(REST - 0.8, "surf", 0.8, { length: 12, offset: 6, fade: [2, 4.2] }),
    cue(REST - 0.6, "wind", 0.6, { length: 11.6, offset: 2, fade: [2.2, 4.2] }),
  ],
  async build(stage) {
    const { env, scene: root } = stage;
    const wash = new Wash();
    const water: Object3D[] = [];
    const mirror = new Mirror(stage, water);
    const ocean = new Ocean(stage, wash, mirror, {
      deep: 0x062338,
      crest: 0x1c6a7c,
      height: 1.9,
      wind: 118,
      foam: 0.95,
    });
    scene.floor = (x, z) => ocean.height(x, z);
    root.add(ocean.mesh);
    water.push(ocean.mesh);
    const fx = new Fx(stage, stage.mobile ? 1500 : 2600);

    await stage.breathe();
    const add = <T extends Object3D>(mesh: T) => {
      root.add(mesh);
      return mesh;
    };
    const akagi = add(
      shipMesh(
        stage,
        carrier({
          length: 260,
          beam: 31,
          deck: DECK,
          island: "port",
          size: 1,
          funnel: "down",
          paint: IJN,
          sun: true,
        })
      )
    );
    await stage.breathe();
    const kagaLook = {
      length: 248,
      beam: 32,
      deck: DECK,
      island: "starboard",
      size: 1,
      funnel: "down",
      paint: IJN,
      sun: true,
    } as const;
    const kaga = add(shipMesh(stage, carrier(kagaLook)));
    await stage.breathe();
    const kagaBurnt = add(
      shipMesh(stage, carrier({ ...kagaLook, burnt: "holes" }))
    );
    await stage.breathe();
    const small = {
      length: 227,
      beam: 23,
      deck: DECK - 2,
      size: 0.95,
      funnel: "down",
      paint: IJN,
      sun: true,
    } as const;
    const soryu = add(
      shipMesh(stage, carrier({ ...small, island: "starboard" }))
    );
    await stage.breathe();
    const hiryu = add(
      shipMesh(stage, carrier({ ...small, island: "port", burnt: "fore" }))
    );
    await stage.breathe();
    const yorktown = add(
      shipMesh(
        stage,
        carrier({
          length: 247,
          beam: 26,
          deck: DECK - 1,
          island: "starboard",
          size: 1,
          funnel: "island",
          paint: NAVY,
          open: true,
          burnt: "struck",
        })
      )
    );
    await stage.breathe();
    const plan = escort(118);
    const screen = Array.from({ length: 5 }, () =>
      add(shipMesh(stage, plan, 0))
    );
    const picket = escort(106, NAVY);
    const guards = Array.from({ length: 3 }, () =>
      add(shipMesh(stage, picket, 0))
    );
    const everyShip: Mesh[] = [
      akagi,
      kaga,
      kagaBurnt,
      soryu,
      hiryu,
      yorktown,
      ...screen,
      ...guards,
    ];

    await stage.breathe();
    const loaded = new Flight(stage, dauntless(false, true), 16);
    const diving = new Flight(stage, dauntless(true, true), 6);
    const empty = new Flight(stage, dauntless(true, false), 6);
    const light = new Flight(stage, dauntless(false, false), 8);
    const torpedoes = new Flight(stage, devastator(), 8);
    const zeros = new Flight(stage, zero(), 9);
    const parked = new Flight(stage, zero(true), 9);
    const flights = [loaded, diving, empty, light, torpedoes, zeros, parked];

    const fins = [0, 1].flatMap((k) =>
      [-1, 1].map((side): [ReturnType<typeof blade>, number] => [
        blade(
          [
            { at: [0, 0, -0.4], chord: 0.44, thick: 0.05 },
            { at: [0, side * 0.36, -0.52], chord: 0.42, thick: 0.05 },
          ],
          true
        ).rotateZ((k * Math.PI) / 2 + Math.PI / 4),
        0x4a4934,
      ])
    );
    const bomb = add(
      plainMesh(
        stage,
        fuse([
          [
            spindle([
              [-0.55, 0.05],
              [-0.3, 0.17],
              [0.1, 0.235],
              [0.6, 0.23],
              [0.86, 0.14],
              [0.98, 0],
            ]),
            0x5a5840,
          ],
          ...fins,
        ])
      )
    );

    await stage.breathe();
    const seabird = albatross();
    const birds = Array.from({ length: 6 }, () =>
      add(plainMesh(stage, seabird))
    );

    const run = [TORPEDO, DITCH] as const;
    const ditch = [DITCH, ALOFT] as const;
    for (let i = 0; i < 26; i++) {
      const first = i < 15;
      const when = first ? TORPEDO + i * 0.27 : DITCH + (i - 15) * 0.31;
      const ahead = 0.06 + 0.058 * (when - TORPEDO) + noise(i * 3.3) * 0.22;
      fx.splash(
        when,
        lane(ahead, (noise(i * 5.9) - 0.5) * 0.3, 0),
        0.16 + noise(i * 2.1) * 0.24,
        first ? run : ditch
      );
    }
    for (let i = 0; i < 20; i++) {
      const first = i < 12;
      const when = first ? TORPEDO - 1 + i * 0.4 : DITCH - 1 + (i - 12) * 0.5;
      fx.flak(
        when,
        lane(
          0.35 + noise(i * 3.7) * 0.6,
          (noise(i * 6.1) - 0.5) * 0.6,
          0.05 + noise(i * 8.3) * 0.12
        ),
        1.3,
        first ? run : ditch
      );
    }
    for (const [from, to, chase, side] of [
      [TORPEDO + 0.5, TORPEDO + 1.3, 0, -0.045],
      [TORPEDO + 2.2, TORPEDO + 3.1, 1, 0.05],
      [DITCH + 0.2, DITCH + 1, 2, 0.045],
      [DITCH + 1.9, DITCH + 2.7, 2, -0.02],
    ] as const)
      for (let when = from; when < to; when += 0.055) {
        const [x, y, z] = lane(
          -0.12 + RUN_SPEED * (when - TORPEDO) + chase * 0.01,
          side + (noise(when * 91) - 0.5) * 0.004,
          0.058
        );
        fx.add({
          kind: 3,
          birth: when,
          life: 0.8,
          x,
          y,
          z,
          vx: RUN[0] * 0.42,
          vz: RUN[1] * 0.42,
          vy: -0.075,
          drag: 0.05,
          drift: 0,
          size: 0.00055,
          grow: 0,
          heat: 0.95,
          cool: 9,
          from: from < DITCH ? run[0] : ditch[0],
          to: from < DITCH ? run[1] : ditch[1],
        });
      }
    fx.trail(
      (when, out) => {
        const [x, y, z] = stricken(when);
        out[0] = x;
        out[1] = y;
        out[2] = z;
      },
      DITCH - 0.6,
      LOST,
      1.25,
      { heat: 0.7, every: 0.03, life: 4.2, tone: 0.07, alpha: 0.85 }
    );
    fx.splash(LOST, stricken(LOST), 1.1, ditch);

    const falling = [DIVE, FALL] as const;
    const flying = [FALL, HITS] as const;
    for (let i = 0; i < 34; i++) {
      const u = i / 34;
      const y = 1.5 - 1.2 * u;
      fx.flak(
        DIVE - 0.8 + i * 0.16,
        rel(
          -0.24 - 0.33 * y + (noise(i * 3.1) - 0.5) * 0.26,
          (noise(i * 5.3) > 0.5 ? 1 : -1) * (0.03 + noise(i * 7.7) * 0.13),
          y
        ),
        1.5,
        i < 26 ? falling : flying
      );
    }

    const hits = [HITS, COLUMNS] as const;
    const drift = [F[0] * SPEED * 0.8, F[1] * SPEED * 0.8] as const;
    const moved = (when: number, a: number, r: number, y: number): Triple =>
      rel(a + SPEED * 0.8 * (when - HITS), r, y);
    for (const [when, a, r, s] of STRIKES) {
      const spot = moved(when, a, r, 0.02);
      fx.bomb(when, spot, s, { window: hits, smoke: 1.3, glare: 0.2 });
      fx.debris(when, spot, s * 1.2, 34, hits);
      fx.blaze(moved(when, a, r, 0.018), when + 0.3, COLUMNS, 1.7, {
        lead: 0,
        rise: 1.9,
        every: 0.13,
        life: 13,
        move: drift,
        spread: 0.008,
      });
    }
    for (const [when, a, r, s] of MISSES)
      fx.splash(when, moved(when, a, r, 0), s, hits);
    fx.bomb(HANGAR, moved(HANGAR, 0.01, 0.002, 0.022), 5, {
      window: hits,
      smoke: 1.6,
      glare: 0.16,
    });
    fx.debris(HANGAR, moved(HANGAR, 0.01, 0, 0.022), 4, 60, hits);
    for (let i = 0; i < 16; i++)
      fx.flak(
        HITS - 2 + i * 0.35,
        rel(
          -0.4 + noise(i * 3.9) * 0.9,
          -0.3 + noise(i * 5.1) * 0.3,
          0.12 + noise(i * 7.1) * 0.24
        ),
        1.5,
        hits
      );

    for (const [k, [x, z, yaw]] of WRECKS.entries()) {
      const c = Math.cos(yaw);
      const n = Math.sin(yaw);
      for (const [a, s] of [
        [-0.06, 4.2],
        [0.045, 3.2],
      ] as const)
        fx.blaze([x + n * a, 0.018, z + c * a], COLUMNS, YORKTOWN, s, {
          rise: 3.4,
          lead: 92 - k * 8,
          every: 0.5,
          life: 94,
          flames: 1.3,
          spread: 0.012,
        });
    }

    const ys = Math.sin(YORK_YAW);
    const yc = Math.cos(YORK_YAW);
    for (const [a, s, tone] of [
      [0.012, 0.9, 0.16],
      [-0.04, 0.7, 0.1],
    ] as const)
      fx.blaze([ys * a, 0.021, yc * a], YORKTOWN, HIRYU, s, {
        rise: 1.5,
        lead: 40,
        every: 0.3,
        life: 36,
        flames: 0.25,
        tone,
      });
    const hs = Math.sin(HIRYU_YAW);
    const hc = Math.cos(HIRYU_YAW);
    for (const [a, s, flames] of [
      [0.07, 1.9, 1.5],
      [0.045, 1.5, 1.4],
      [0.09, 1.2, 1.3],
      [-0.02, 1.2, 0.8],
    ] as const)
      fx.blaze([hs * a, 0.0165, hc * a], HIRYU, REST, s, {
        rise: 1.9,
        lead: 36,
        every: 0.26,
        life: 32,
        flames,
        spread: 0.009,
      });

    const at = heading();
    const other = heading();
    const hide = () => {
      for (const ship of everyShip) ship.visible = false;
    };
    const sail = (
      mesh: Mesh,
      x: number,
      z: number,
      yaw: number,
      l: number,
      b: number,
      speed = 1,
      bend = 0,
      roll = 0,
      sink = 0
    ) => {
      const r = ocean.ride(x, z, yaw, l, b);
      mesh.visible = true;
      mesh.position.set(x, r.y * 0.7 - sink, z);
      mesh.rotation.set(-r.pitch, yaw, r.roll + roll, "YXZ");
      wash.wake(x, z, yaw, l, b, speed, l * 6 * speed, bend);
    };
    const onDeck = (ship: Mesh, x: number, z: number, y = DECK) => {
      ship.updateMatrixWorld();
      return spot.set(x, y, z).applyMatrix4(ship.matrixWorld);
    };
    const spot = new Vector3();

    let look = -1;
    return (t) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      const cut = look !== index;
      env.uTime.value = t;
      if (cut) {
        look = index;
        stage.mood(
          index === 0
            ? EARLY
            : index < 9
              ? FORENOON
              : index === 9
                ? AFTERNOON
                : index === 10
                  ? DUSK
                  : LAST,
          1
        );
        env.uCover.value =
          index === 3 || index === 4
            ? 0.36
            : index === 5
              ? 0.2
              : index === 8
                ? 0.26
                : 0;
        env.uSlab.value.set(index === 8 ? 1.05 : 0.8, index === 8 ? 1.7 : 1.45);
        env.uGap.value = env.uHole.value = env.uShock.value = 0;
        fx.wind[0] = index === 7 ? -0.004 : index === 8 ? -0.0052 : -0.003;
        fx.wind[1] = index === 7 ? -0.002 : index === 8 ? 0.0016 : 0.0015;
        for (const bird of birds) bird.visible = index === 11;
        bomb.visible = index === 6;
        if (index === 0) stage.shadow(...flat(rel(0.05, 0, 0)), 0.2);
        else if (index === 8) stage.shadow(0, 0, 2.6);
        else if (index === 9 || index === 10) stage.shadow(0, 0, 0.17);
      }

      wash.begin();
      hide();
      for (const flight of flights) flight.begin();

      if (index === 0) {
        const s = SPEED * t;
        sail(akagi, ...flat(rel(s, 0, 0)), YAW, 0.26, 0.031, 1);
        sail(kaga, ...flat(rel(s - 0.35, -1.05, 0)), YAW, 0.248, 0.032);
        sail(soryu, ...flat(rel(s + 0.95, -0.85, 0)), YAW, 0.227, 0.023);
        for (const [i, [a, r]] of [
          [0.55, -0.42],
          [-0.5, -0.5],
          [1.3, -0.35],
          [0.2, -1.7],
        ].entries())
          sail(screen[i]!, ...flat(rel(s + a!, r!, 0)), YAW, 0.118, 0.011);
        for (let i = 0; i < 5; i++) {
          const p = onDeck(akagi, i % 2 ? 6 : -6, -40 - i * 9);
          parked.put(p.x, p.y + 1.62 * M, p.z, YAW, 0.19, 0);
        }
        for (let i = 0; i < 3; i++) {
          const [x, y, z] = rel(
            -0.62 + 0.105 * t - i * 0.03,
            -0.035 - (i % 2) * 0.03,
            0.062 + i * 0.007
          );
          zeros.put(x, y, z, YAW, 0.02, Math.sin(t * 0.8 + i) * 0.06 - 0.05);
        }
      } else if (index === 1 || index === 2) {
        const tail = RUN_YAW + 1.75;
        const [sx, , sz] = lane(1.42, 0.12, 0);
        const out = SPEED * (t - TORPEDO);
        sail(
          soryu,
          sx + Math.sin(tail) * out,
          sz + Math.cos(tail) * out,
          tail,
          0.227,
          0.023,
          1,
          1.1
        );
        sail(screen[0]!, ...flat(lane(1.05, -0.42, 0)), tail, 0.118, 0.011);
        sail(screen[1]!, ...flat(lane(1.7, 0.75, 0)), tail, 0.118, 0.011);
        for (let i = 0; i < 6; i++) {
          if (i === 2) continue;
          const [x, y, z] = squadron(t, i);
          torpedoes.put(
            x,
            y,
            z,
            RUN_YAW,
            0.01,
            Math.sin(t * 0.9 + i * 1.9) * 0.05
          );
        }
        if (t < LOST) {
          const [x, y, z] = stricken(t);
          const drop = ramp(DITCH - 0.2, LOST, t);
          torpedoes.put(
            x,
            y,
            z,
            RUN_YAW + 0.25 * drop,
            -0.2 * drop,
            0.5 * drop
          );
        }
        for (const [i, legs] of HUNT.entries()) {
          const p = fly(legs, t, other);
          if (t < legs[0]![0] || t > legs.at(-1)![0]) continue;
          zeros.put(p.x, p.y, p.z, p.yaw, p.pitch, p.roll * 0.6 + i * 0.02);
        }
      } else if (index === 3 || index === 4) {
        fleetBelow(t);
        const lead = cruise(t);
        for (let i = 0; i < 12; i++) {
          const v = Math.floor(i / 3);
          const k = i % 3;
          const hand = k === 0 ? 0 : k === 1 ? 1 : -1;
          const back = v * 0.034 + (k ? 0.015 : 0);
          const side = hand * 0.0165 + (v % 2 ? 0.022 : 0) + v * 0.004;
          const rise = -v * 0.004 + (k ? 0.0012 : 0);
          if (index === 3) {
            const [x, y, z] = rel(
              lead.a - back,
              lead.r + side,
              4.42 + rise + Math.sin(t * 1.1 + i * 2.3) * 0.0004
            );
            loaded.put(x, y, z, YAW, 0.015, Math.sin(t * 0.9 + i) * 0.03);
          } else {
            const p = fly(LEAD, t - back / 0.1 - v * 0.25, other);
            const steep = p.pitch < -0.5;
            (steep ? diving : loaded).put(
              p.x + R[0] * side,
              p.y + rise,
              p.z + R[1] * side,
              p.yaw,
              p.pitch,
              p.roll + (i % 2 ? 0.03 : -0.02) + 0.5 * bump(p.pitch)
            );
          }
        }
      } else if (index === 5 || index === 6) {
        fleetBelow(t);
        for (const [i, [lag, side]] of [
          [0, 0],
          [-1.7, 0.024],
          [1.5, -0.022],
          [-3, -0.02],
        ].entries()) {
          const p = fly(PLUNGE, t - lag!, other);
          (t - lag! > FALL ? empty : diving).put(
            p.x + R[0] * side!,
            p.y,
            p.z + R[1] * side!,
            p.yaw,
            p.pitch,
            p.roll * 0.2 + Math.sin(t * 1.3 + i) * 0.05
          );
        }
      } else if (index === 7) {
        const k = circling(t);
        const hurt = t > STRIKES[0]![0] + 0.45;
        const shift = SPEED * 0.8 * (t - HITS);
        const list = 0.035 * ramp(HITS + 1, COLUMNS, t);
        sail(hurt ? kagaBurnt : kaga, k.x, k.z, YAW, 0.248, 0.032, 1, 0, -list);
        sail(screen[0]!, ...flat(rel(0.5 + shift, -0.8, 0)), YAW, 0.118, 0.011);
        sail(akagi, ...flat(rel(1.5 + shift, -2.1, 0)), YAW + 0.9, 0.26, 0.031);
        if (t < STRIKES[0]![0] + 0.05)
          for (let i = 0; i < 3; i++) {
            const p = onDeck(kaga, i % 2 ? 6 : -6, -62 - i * 11);
            parked.put(p.x, p.y + 1.62 * M, p.z, YAW, 0.19, 0);
          }
        for (const [lag, side] of [
          [0, 0],
          [1.9, 0.05],
        ]) {
          const p = fly(AWAY, t - lag!, other);
          light.put(
            p.x + F[0] * side!,
            p.y,
            p.z + F[1] * side!,
            p.yaw,
            p.pitch,
            p.roll
          );
        }
        for (const [when, a, r, s] of MISSES)
          if (t > when)
            wash.spot(
              ...flat(moved(when, a, r, 0)),
              (0.014 + 0.018 * ramp(0, 1.6, t - when)) * s,
              1 - 0.5 * ramp(2, 6, t - when)
            );
      } else if (index === 8) {
        for (const [i, mesh] of [kagaBurnt, akagi, soryu].entries()) {
          const [x, z, yaw] = WRECKS[i]!;
          const l = i === 2 ? 0.227 : 0.255;
          sail(mesh, x, z, yaw, l, 0.031, 0.35, i ? 0.7 : 0);
        }
        for (const [i, [x, z, yaw]] of [
          [0.55, 0.5, 2.2],
          [-0.6, -0.4, -0.6],
          [1.7, -1.5, 1.4],
          [-1.1, -2.1, -1.8],
        ].entries())
          sail(screen[i]!, x!, z!, yaw!, 0.118, 0.011, 1, i % 2 ? 0.9 : -0.9);
        for (let i = 0; i < 5; i++) {
          const gone = 0.5 - 0.078 * (t - COLUMNS) + i * 0.05;
          const wide = 0.045 + (i % 2) * 0.03 + i * 0.006;
          light.put(
            VIEW[0] - 0.287 * gone + 0.958 * wide,
            VIEW[1] + 0.024 + (i % 3) * 0.009,
            VIEW[2] - 0.958 * gone - 0.287 * wide,
            0.29,
            0.03,
            0.08 + Math.sin(t + i * 2) * 0.05
          );
        }
      } else if (index === 9) {
        sail(yorktown, 0, 0, YORK_YAW, 0.247, 0.026, 0, 0, -0.32, 0.0015);
        for (const [i, [x, z, yaw, go]] of [
          [0.28, -0.24, 2.3, 0.4],
          [-0.42, -0.36, -0.8, 0.8],
          [0.75, 0.05, 0.4, 0.8],
        ].entries()) {
          const s = SPEED * go! * (t - YORKTOWN) * 0.6;
          sail(
            guards[i]!,
            x! + Math.sin(yaw!) * s,
            z! + Math.cos(yaw!) * s,
            yaw!,
            0.106,
            0.0098,
            go
          );
        }
      } else if (index === 10) {
        sail(hiryu, 0, 0, HIRYU_YAW, 0.227, 0.023, 0.12, 0, 0.06);
        sail(screen[0]!, -0.62, -0.05, 0.4, 0.118, 0.011, 0.5);
        sail(screen[1]!, -0.5, -0.75, 1.2, 0.118, 0.011, 0.5);
      }

      if (index === 1) {
        const [px, py, pz] = squadron(t, 0);
        const [ox, , oz] = lane(-0.05 + 0.004 * (t - TORPEDO), 0.013, 0);
        const eye: Triple = [px + ox, py + 0.0075, pz + oz];
        const [tx, , tz] = lane(0.14, 0.012, 0);
        hold(shot, t, eye, [px + tx, py - 0.004, pz + tz]);
        const [gx, , gz] = lane(0.012, -0.001, 0);
        shot.focus!.set(px + gx, py - 0.001, pz + gz);
      } else if (index === 3) {
        const lead = cruise(t);
        const s = t - ALOFT;
        hold(
          shot,
          t,
          rel(lead.a + 0.046 - s * 0.004, lead.r + 0.03 - s * 0.003, 4.4235),
          rel(lead.a - 0.03, lead.r + 0.003, 4.4115)
        );
      } else if (index === 4) {
        const s = t - PUSH;
        const p = fly(LEAD, t, at);
        const eye = rel(-2.394 + 0.092 * s, -0.012, 4.4335);
        const down = ramp(0.6, 2.6, s);
        const ahead = rel(-2.394 + 0.092 * s + 0.05, -0.014, 4.4335 - 0.03);
        hold(shot, t, eye, [
          ahead[0] + (p.x - ahead[0]) * down * 0.85,
          ahead[1] + (p.y - ahead[1]) * down * 0.85,
          ahead[2] + (p.z - ahead[2]) * down * 0.85,
        ]);
      } else if (index === 5) {
        const p = fly(PLUNGE, t, at);
        center(shot, p.x, p.y, p.z);
        behind(
          shot,
          t,
          [p.x, p.y, p.z],
          p.yaw,
          p.pitch,
          0.023,
          0.0072,
          0.05,
          0.0015
        );
      } else if (index === 6) {
        const u = (t - FALL) / (HITS - FALL);
        const h = 0.01;
        const a = drop(u - h);
        const b = drop(u + h);
        const [x, y, z] = drop(u);
        const flatness = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
        const pitch = Math.atan2(b[1] - a[1], flatness);
        bomb.position.set(x, y, z);
        bomb.quaternion.copy(aim(yaw, pitch, u * 0.8));
        behind(shot, t, [x, y, z], yaw, pitch, 0.0062, 0.0013, 0.03, 0.0002);
        center(shot, x, y, z);
      } else if (index === 11) {
        const s = t - REST;
        birds.forEach((bird, i) => {
          const [bx, by, bz, bank, climb] = soar(s, i);
          bird.position.set(bx, by, bz);
          bird.quaternion.copy(aim(BIRD_YAW + bank * 0.35, climb, bank));
        });
        const slow = 6.6;
        const track =
          s < slow ? s : slow + 2.2 * (1 - Math.exp(-(s - slow) / 2.2));
        const [cx, , cz] = path(track, 0, 0);
        hold(
          shot,
          t,
          [cx - GAZE[0] * 0.0064, 0.0063, cz - GAZE[1] * 0.0064],
          [
            cx + GAZE[0] * 0.02 + SUNWARD[0] * 0.0024,
            0.0046 + 0.00025 * s,
            cz + GAZE[1] * 0.02 + SUNWARD[1] * 0.0024,
          ]
        );
      }

      for (const flight of flights) flight.end();
      if (index === 1) stage.shadow(...flat(squadron(t, 0)), 0.14, 0.02);
      else if (index === 2) stage.shadow(...flat(lane(0.35, 0, 0)), 0.2);
      else if (index === 3) {
        const [x, y, z] = rel(cruise(t).a - 0.03, 0, 4.42);
        stage.shadow(x, z, 0.09, y);
      } else if (index === 4) stage.shadow(at.x, at.z, 0.09, at.y);
      else if (index === 5) stage.shadow(at.x, at.z, 0.06, at.y);
      else if (index === 6) stage.shadow(...flat(circlingAt(t)), 0.15);
      else if (index === 7) stage.shadow(...flat(rel(0.05, 0.06, 0)), 0.24);
      else if (index === 11)
        stage.shadow(birds[0]!.position.x, birds[0]!.position.z, 0.012, 0.004);
      else stage.sun.shadow.needsUpdate = true;

      let glow = 0;
      if (index === 7) {
        for (const [when, a, r, s] of [
          ...STRIKES,
          [HANGAR, 0.01, 0, 5] as const,
        ])
          if (t > when) {
            const flash = 0.012 * s * Math.exp(-(t - when) / 0.22);
            if (flash > glow) {
              glow = flash;
              const [x, y, z] = moved(when, a, r, 0.034);
              env.uBurstPos.value.set(x, y, z);
            }
          }
        if (t > STRIKES[0]![0]) {
          const steady =
            0.004 * (0.85 + 0.15 * Math.sin(t * 12) * Math.sin(t * 7));
          if (steady > glow) {
            glow = steady;
            env.uBurstPos.value.set(...moved(t, 0, 0.012, 0.03));
          }
        }
      } else if (index === 10) {
        glow = 0.0075 * (0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 7.3));
        env.uBurstPos.value.set(hs * 0.07 + 0.01, 0.03, hc * 0.07 + 0.008);
      }
      env.uBurstLight.value.setRGB(glow, glow * 0.52, glow * 0.2);

      let shake = index === 5 ? 0.0012 : index === 1 ? 0.0004 : 0;
      if (index === 6) shake = 0.0006;
      if (index === 7)
        for (const [when, , , s] of [...STRIKES, [HANGAR, 0, 0, 5] as const])
          if (t > when + DELAY)
            shake += 0.0013 * s * Math.exp(-(t - when - DELAY) * 2.6);
      frameShot(stage.camera, shot, t, shake);
      ocean.update(t);
      fx.update(t);

      mirror.on = index === 0 || index === 2 || index === 7 || index >= 9;
      stage.exposure = index === 0 ? 1.55 : index === 10 ? 1.7 : 1.5;
      stage.saturation = index === 9 || index === 10 ? 1.12 : 1.24;
      stage.vignette = index === 9 || index === 10 ? 0.3 : 0.2;
      stage.bloom = index === 10 || index === 11 ? 0.045 : 0.026;
      stage.flash = 0;
    };

    function fleetBelow(t: number) {
      const k = circling(t);
      sail(kaga, k.x, k.z, k.yaw, 0.248, 0.032, 1, 1 / RADIUS);
      for (let i = 0; i < 3; i++) {
        const p = onDeck(kaga, i % 2 ? 6 : -6, -62 - i * 11);
        parked.put(p.x, p.y + 1.62 * M, p.z, k.yaw, 0.19, 0);
      }
      const s = SPEED * (t - DIVE);
      sail(akagi, 1.15 + s, -2.2, 1.57, 0.26, 0.031, 1, -0.9);
      sail(soryu, -1.75 - s * 0.6, -1.35 - s * 0.7, -2.5, 0.227, 0.023, 1, 1.2);
      sail(screen[0]!, 0.62, 0.35 + s, 0, 0.118, 0.011, 1, -0.6);
      sail(screen[1]!, -0.75, 0.1 - s, 3.14, 0.118, 0.011, 1, 0.8);
      sail(screen[2]!, 0.5 + s, -1.35, 1.57, 0.118, 0.011, 1, 0.7);
      sail(screen[3]!, -0.5 - s, -2.6, -1.57, 0.118, 0.011, 1, -0.8);
    }
  },
};

const YORK_YAW = -1.85;
const HIRYU_YAW = 1.45;

function flat([x, , z]: Triple): [number, number] {
  return [x, z];
}

function circlingAt(t: number): Triple {
  const k = circling(t);
  return [k.x, 0, k.z];
}

function bump(pitch: number) {
  const u = Math.max(0, Math.min(1, -pitch / 1.1));
  return 4 * u * (1 - u);
}

function cruise(t: number) {
  return { a: -2.35 - 0.085 * (PUSH - t), r: -0.02 };
}

function squadron(t: number, i: number): Triple {
  const hand = i % 2 ? 1 : -1;
  const rank = Math.ceil(i / 2);
  return lane(
    0.008 + RUN_SPEED * (t - TORPEDO) - rank * 0.013,
    hand * rank * 0.034,
    0.0265 + Math.sin(t * 1.2 + i * 2.1) * 0.0009 + rank * 0.0012
  );
}

function stricken(t: number): Triple {
  const [x, y, z] = squadron(t, 2);
  const s = Math.max(0, t - DITCH + 0.2);
  const fall = Math.min(y, 0.0037 * s * s);
  const drag = 0.0035 * s * s;
  return [x - RUN[0] * drag, y - fall, z - RUN[1] * drag];
}

const HUNT: Leg[][] = [
  [
    [TORPEDO - 1, ...lane(-0.36, -0.05, 0.17)],
    [TORPEDO + 0.8, ...lane(-0.15, -0.043, 0.075)],
    [TORPEDO + 2.2, ...lane(0.05, -0.05, 0.048)],
    [TORPEDO + 3.4, ...lane(0.24, -0.11, 0.075)],
    [TORPEDO + 4.6, ...lane(0.4, -0.24, 0.14)],
  ],
  [
    [TORPEDO + 0.6, ...lane(-0.36, 0.05, 0.18)],
    [TORPEDO + 2.4, ...lane(-0.08, 0.046, 0.074)],
    [TORPEDO + 4, ...lane(0.16, 0.05, 0.05)],
    [TORPEDO + 5.4, ...lane(0.38, 0.12, 0.08)],
    [TORPEDO + 6.6, ...lane(0.5, 0.26, 0.15)],
  ],
  [
    [DITCH - 1.2, ...lane(-0.15, 0.05, 0.17)],
    [DITCH + 0.6, ...lane(0.12, 0.04, 0.066)],
    [DITCH + 2, ...lane(0.32, 0.045, 0.045)],
    [DITCH + 3, ...lane(0.48, 0.06, 0.055)],
    [DITCH + 4, ...lane(0.62, 0.1, 0.09)],
  ],
];

function drop(u: number): Triple {
  const [ax, , az] = rel(-0.2, 0, 0);
  const [bx, , bz] = rel(-0.072, 0.002, 0);
  return [
    ax + (bx - ax) * u,
    0.44 - 0.42 * (0.72 * u + 0.28 * u * u),
    az + (bz - az) * u,
  ];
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

function behind(
  shot: Shot,
  t: number,
  [x, y, z]: Triple,
  yaw: number,
  pitch: number,
  back: number,
  over: number,
  ahead: number,
  lift: number
) {
  const c = Math.cos(pitch);
  const s = Math.sin(pitch);
  const fx = Math.sin(yaw) * c;
  const fz = Math.cos(yaw) * c;
  const ux = -Math.sin(yaw) * s;
  const uz = -Math.cos(yaw) * s;
  hold(
    shot,
    t,
    [
      x - fx * back + ux * over,
      y - s * back + c * over,
      z - fz * back + uz * over,
    ],
    [
      x + fx * ahead + ux * lift,
      y + s * ahead + c * lift,
      z + fz * ahead + uz * lift,
    ]
  );
}

const SUNWARD: [number, number] = [-0.94, -0.342];
const BIRD: [number, number] = [0.05, -0.9987];
const GAZE: [number, number] = [-0.656, -0.755];
const BIRD_YAW = Math.atan2(BIRD[0], BIRD[1]);
const GLIDE = 0.0105;

function path(s: number, along: number, side: number): Triple {
  return [
    BIRD[0] * (GLIDE * s + along) + SUNWARD[0] * side,
    0,
    BIRD[1] * (GLIDE * s + along) + SUNWARD[1] * side,
  ];
}

const FLOCK: [along: number, side: number, phase: number][] = [
  [0.0006, 0, 0],
  [0.0075, 0.0085, 1.9],
  [-0.0065, 0.016, 3.6],
  [0.019, 0.034, 5],
  [0.002, 0.052, 2.7],
  [0.036, 0.075, 0.8],
];

function soar(s: number, i: number): [number, number, number, number, number] {
  const [along, side, phase] = FLOCK[i]!;
  const w = 0.62;
  const a = s * w + phase;
  const [x, , z] = path(s, along, side + Math.sin(a) * 0.0011 * (1 + i * 0.4));
  const y = 0.0043 + Math.sin(a * 1.25 + 0.6) * 0.0011 + i * 0.0002;
  return [x, y, z, Math.cos(a) * 0.72, Math.cos(a * 1.25 + 0.6) * 0.09];
}

export default scene;
