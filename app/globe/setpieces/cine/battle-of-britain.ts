import {
  type BufferGeometry,
  DoubleSide,
  Mesh,
  MeshLambertMaterial,
  type Object3D,
} from "three";
import type { SoundCue } from "../audio";
import { barrage, chute } from "./airborne";
import {
  Aircrew,
  airfolk,
  between,
  sprinting,
  standing,
  strolling,
} from "./aircrew";
import { TODAY_DRESS } from "./berlin-kit";
import {
  airman,
  arrow,
  CHART,
  chart,
  chocks,
  clifftop,
  copse,
  curtain,
  dispersal,
  flagpole,
  gull,
  hangar,
  hub,
  LONDONERS,
  nameWall,
  opsRoom,
  plaque,
  plot,
  PLOTTER,
  Print,
  rake,
  sectorClock,
  shard,
  steelTower,
  thames,
  tote,
  trolley,
  tuft,
  vane,
  Weald,
  woodMast,
} from "./britain-kit";
import {
  ATTACK,
  CHASE,
  CLIMB,
  course,
  EVENING,
  EXPOSURE,
  HEADON,
  LONDON,
  MOODS,
  OPS,
  RAM,
  SCRAMBLE,
  shots,
  TAKEOFF,
  TODAY,
} from "./britain-plan";
import { borough } from "./borough";
import { Quilt } from "./coast";
import { Convoy } from "./convoy";
import { lit } from "./env";
import { messer, spitfire } from "./fighters";
import { Fx } from "./fx";
import { airscrew, dornier, HUB, hurricane, jumper, STANCE } from "./hurricane";
import { Mirror } from "./mirror";
import { Ocean } from "./ocean";
import { Crowd, type Dress, figure } from "./people";
import { Flight, fly, heading, type Leg } from "./planes";
import { whiteCliffs } from "./rescue";
import type { Site } from "./ruins";
import type { CineDef } from "./scene";
import { frameShot, noise, ramp, type Shot, shotIndex } from "./shots";
import { LAMPS } from "./snow";
import { Streaks, type Tracer, tracers } from "./streaks";
import { type Plait, Vapour } from "./vapour";
import { Wash } from "./wash";
import {
  bridge,
  bus,
  clockTower,
  embankment,
  palace,
  PAVEMENT,
  sandbags,
  terrace,
  trainshed,
  victoriaTower,
} from "./westminster";

const M = 0.001;
const SMOKE = 0;
const GLOW = 2;
const SPECK = 3;
const G = 0.00981;

type Triple = [number, number, number];

const SKY = 2.3;
const CRUISE = 0.09;
const CRASH = RAM + 2.4;
const BAIL = CRASH + 1.7;
const HEIGHT = 0.7;
const HURT = ATTACK + 3.2;
const BURST = HEADON + 2.7;
const LEAK = CHASE + 3.4;
const STARTS = [0.9, 2, 3.1, 4.3, 5.2].map((s) => SCRAMBLE + s);
const REST: Triple = [-0.6, 0.1198, -0.03];
const STATION: readonly [x: number, z: number] = [-0.84, 0.2];

const cue = (
  at: number,
  kind: SoundCue["kind"],
  level: number,
  more: Partial<SoundCue> = {}
): SoundCue => ({ at, kind, level, ...more });

const LINE: [x: number, z: number, yaw: number][] = [
  [0.0065, 0.002, 0.42],
  [-0.0115, -0.004, 0.46],
  [0.0245, -0.002, 0.38],
  [-0.0295, -0.01, 0.5],
  [0.0425, -0.006, 0.34],
];

const SLOWING = 0.0024;
const beside = (
  [x, z, yaw]: readonly [number, number, number],
  out: number,
  ahead: number
) =>
  [
    x + out * Math.cos(yaw) + ahead * Math.sin(yaw),
    z - out * Math.sin(yaw) + ahead * Math.cos(yaw),
  ] as const;
const RUNNERS: [
  x: number,
  z: number,
  to: number,
  side: number,
  wait: number,
][] = [
  [0.0012, 0.0325, 0, -1.5, 0],
  [-0.0036, 0.0318, 1, 1.6, 0.1],
  [0.0052, 0.0312, 2, -1, 0.3],
  [-0.0062, 0.0296, 3, 1.6, 0],
  [0.0032, 0.0356, 0, -1, 0.4],
  [-0.0012, 0.0368, 1, -1, 0.2],
  [0.0066, 0.0372, 4, -1, 0.5],
];

const SLOTS: Triple[] = Array.from({ length: 18 }, (_, i): Triple => {
  const v = Math.floor(i / 3);
  const k = i % 3;
  const hand = k === 0 ? 0 : k === 1 ? 1 : -1;
  return [
    hand * 0.023 + (v % 2 ? 0.034 : -0.012) * (v ? 1 : 0),
    -0.005 * v + (k ? 0.001 : 0),
    -0.046 * v - (k ? 0.02 : 0),
  ];
});

const VICTIM = 1;
const SECOND = 2;
const MEET: Triple = [0.9, SKY + 0.03, 0.6];
const PASSES: [after: number, x: number, y: number, exit: number][] = [
  [0.55, 0.0008, 0.0048, 1],
  [1.25, 0.0088, 0.0056, 1],
  [2.05, -0.0016, 0.0052, 1],
  [2.45, 0.0125, 0.0036, -1],
  [3.5, 0.0056, 0.0056, 1],
  [4.3, -0.0032, 0.0054, 1],
  [4.75, 0.0078, 0.0066, 1],
];

const ahead = (after: number) => 0.071 - 0.0093 * after;

const LEAD = 0.95;
const ROLL: [delay: number, x: number][] = [
  [0, 0],
  [0.36, 0.0115],
  [0.6, -0.0112],
  [0.95, 0.0068],
  [1.3, -0.0064],
  [2.05, -0.0012],
  [2.4, 0.0108],
  [2.65, -0.0124],
  [3, 0.0062],
  [3.35, -0.0072],
  [4, -0.0006],
  [4.3, 0.0112],
];
const LEADERS = [0, 3, 5, 8, 10];

type Salvo = [
  who: number,
  from: number,
  to: number,
  take: SoundCue["kind"],
  level: number,
  pan: number,
];

const SALVOS: Salvo[] = [
  [0, 0.2, 0.75, "brownings", 0.9, -0.3],
  [1, 0.95, 1.4, "brownings-b", 0.62, 0.2],
  [2, 1.6, 1.98, "brownings-c", 0.8, -0.2],
  [3, 2.65, 3.03, "brownings", 0.85, 0.3],
  [4, 3.6, 3.92, "brownings-b", 0.6, 0.1],
  [5, 4.5, 4.9, "brownings-c", 0.75, 0.35],
].map(([who, from, to, ...rest]) => [
  who,
  ATTACK + (from as number),
  ATTACK + (to as number),
  ...rest,
]) as Salvo[];

const VOLLEYS: Salvo[] = [
  [0, 0.13, 0.68, "brownings-c", 0.9, 0],
  [1, 0.86, 1.34, "brownings", 0.85, 0.25],
  [2, 1.62, 2.02, "brownings-b", 0.8, -0.15],
  [3, 2.2, 2.6, "brownings", 0.95, 0.4],
  [4, 3.12, 3.6, "brownings-c", 0.85, 0.15],
  [5, 3.9, 4.32, "brownings-d", 1.08, -0.2],
  [6, 4.5, 4.95, "brownings", 0.75, 0.3],
].map(([who, from, to, ...rest]) => [
  who,
  HEADON + (from as number),
  HEADON + (to as number),
  ...rest,
]) as Salvo[];

const REPLIES: [at: number, level: number, pan: number][] = [
  [ATTACK + 2.13, 0.85, -0.3],
  [ATTACK + 4.03, 0.7, -0.4],
  [ATTACK + 5.05, 0.65, -0.35],
  [HEADON + 2.72, 0.5, 0.2],
  [HEADON + 5.1, 0.75, 0],
];

const DIVES: [at: number, level: number, pan: number, rate: number][] = [
  [ATTACK + 0.85, 1, -0.2, 1],
  [ATTACK + 1.5, 0.65, 0.25, 1.09],
  [ATTACK + 2.1, 0.55, -0.3, 0.94],
  [ATTACK + 2.8, 0.6, 0.1, 1.05],
  [ATTACK + 4.45, 1.1, -0.15, 0.97],
  [ATTACK + 5.05, 0.85, -0.5, 1.07],
  [ATTACK + 5.8, 0.8, 0.45, 0.92],
  ...PASSES.map(([after], i): [number, number, number, number] => [
    HEADON + after,
    [1, 0.95, 1, 0.7, 1.05, 0, 0.75][i]!,
    [0, 0.35, -0.3, 0.6, 0.2, 0, 0.4][i]!,
    [0.96, 1.08, 1, 1.12, 0.93, 1, 0.98][i]!,
  ]).filter(([, level]) => level),
];
const WIDE = HEADON + PASSES[5]![0];

const drift = (keys: Leg[]): Leg[] =>
  keys.map(([s, x, y, z]) => [ATTACK + s, x, SKY + y, z + CRUISE * s]);

const RAID_A = [
  [0, 0, 0],
  [0.011, 0.004, 0.65],
  [-0.01, 0.003, 1.25],
  [0.004, 0.009, 1.95],
].map(([dx, dy, lag]) =>
  drift([
    [-0.5 + lag!, 0.088 + dx!, 0.056 + dy!, 0.24],
    [0.3 + lag!, 0.046 + dx!, 0.0245 + dy!, 0.082],
    [0.8 + lag!, 0.0275 + dx!, 0.0122 + dy!, 0.004],
    [1.05 + lag!, 0.0165 + dx!, 0.0072 + dy!, -0.032],
    [1.5 + lag!, -0.002 + dx!, 0.0105 + dy!, -0.1],
    [2.4 + lag!, -0.05 + dx!, 0.034 + dy!, -0.24],
  ])
);

const RAID_B = [
  [0, 0, 0],
  [-0.0105, 0.0045, 0.65],
  [0.0115, 0.006, 1.4],
].map(([dx, dy, lag]) =>
  drift([
    [-1.2 + lag!, -0.17 + dx!, 0.104 + dy!, -0.27],
    [1.2 + lag!, -0.045 + dx!, 0.048 + dy!, -0.128],
    [2.4 + lag!, 0.007 + dx!, 0.0245 + dy!, -0.076],
    [3.4 + lag!, 0.0225 + dx!, 0.0122 + dy!, -0.032],
    [4.1 + lag!, 0.0262 + dx!, 0.0098 + dy!, -0.001],
    [4.7 + lag!, 0.0315 + dx!, 0.0135 + dy!, 0.026],
    [6 + lag!, 0.046 + dx!, 0.034 + dy!, 0.09],
  ])
);

const FRONTAL = PASSES.map(([after, x, y, exit]) => {
  const eye = ahead(after);
  const meet = eye / 0.15;
  return (
    [
      [-1.1, x * 2.6, y * 2.4 - 0.004, eye + 0.17],
      [-0.5, x * 1.6, y * 1.5 - 0.005, eye + 0.076],
      [0, x, y - 0.0065, eye],
      [meet, x * 0.55, exit * 0.0068, 0],
      [meet + 0.5, x * 0.1, exit * 0.0225, -0.075],
      [meet + 1.1, -x * 0.5, exit * 0.056, -0.16],
    ] as const
  ).map(([s, dx, dy, dz]): Leg => [
    HEADON + after + s,
    MEET[0] + dx,
    MEET[1] + dy,
    MEET[2] + dz + CRUISE * (after + s),
  ]);
});

const TWIST: [span: number, turn: number, climb: number][] = [
  [2.9, 0, 0],
  [2.3, 0.6, 0.05],
  [2.3, -0.6, -0.12],
  [3.2, 0.25, -0.4],
];

const PREY = course(CHASE - 2.9, [0, SKY + 0.22, -0.39], 0, 0.135, TWIST);

const HUNTER = course(
  CHASE - 2.44,
  [0.0025, SKY + 0.2225, -0.39],
  0,
  0.135,
  TWIST
);

const RIVALS = [
  course(CHASE - 1, [0.5, SKY + 0.42, 0.9], -2.2, 0.12, [
    [3, 0.4, 0],
    [6, -0.5, -0.05],
  ]),
  course(CHASE - 1.8, [0.5, SKY + 0.42, 0.9], -2.2, 0.12, [
    [3, 0.4, 0],
    [6, -0.48, -0.05],
  ]),
  course(CHASE - 1, [-0.7, SKY + 0.3, 0.6], 0.9, 0.12, [
    [2, 0, 0.1],
    [7, 0.6, 0.12],
  ]),
];

const ESCORT = Array.from({ length: 6 }, (_, i) =>
  course(
    CLIMB - 12.4,
    [
      -0.62 + i * 0.16 + 0.05 * noise(i),
      2.86 + 0.05 * noise(i * 3),
      2.9 + 0.3 * noise(i * 7),
    ],
    Math.PI + 0.12 * (noise(i * 5) - 0.5),
    0.12,
    [
      [7, 0.035 + 0.01 * noise(i), 0],
      [10, -0.02 - 0.015 * noise(i * 2), 0],
    ]
  )
);

const sweep = (
  at: number,
  span: number,
  height: number,
  [ax, az]: readonly [number, number],
  [bx, bz]: readonly [number, number],
  [cx, cz]: readonly [number, number]
): Leg[] =>
  Array.from({ length: 41 }, (_, i): Leg => {
    const u = i / 40;
    const v = 1 - u;
    return [
      LONDON + at + span * u,
      v * v * ax + 2 * u * v * bx + u * u * cx,
      height + 0.05 * u,
      v * v * az + 2 * u * v * bz + u * u * cz,
    ];
  });

const ARCS = [
  sweep(-52, 34, 2.5, [-4.6, -7.2], [-0.7, -1.9], [3.4, -7.4]),
  sweep(-50.6, 34, 2.56, [-4.5, -6.9], [-0.75, -1.55], [3.5, -7]),
  sweep(-34, 26, 2.35, [3.4, -8.4], [1.9, -3.4], [-2.4, -1.5]),
  sweep(-29, 25, 2.6, [-2.9, -8.6], [-2.1, -3.2], [1.4, -1.3]),
  sweep(-17, 25, 2.45, [0.7, -9], [0.5, -4.6], [3.6, -2.1]),
  sweep(-11, 20, 2.3, [-1.7, -6.8], [-0.5, -4.6], [1.5, -3.1]),
  sweep(-9.9, 20, 2.34, [-1.78, -6.7], [-0.6, -4.45], [1.4, -2.95]),
];

const AGED: [wide: number, spread: number, dense: number, fade: number][] = [
  [0.004, 0.046, 0.7, 0.014],
  [0.004, 0.038, 0.62, 0.016],
  [0.0034, 0.034, 0.75, 0.016],
  [0.003, 0.026, 0.72, 0.02],
  [0.0026, 0.02, 0.8, 0.026],
  [0.0022, 0.011, 0.9, 0.03],
  [0.0022, 0.01, 0.85, 0.034],
];

const PLAITS: Plait[] = [
  ...ESCORT.map((keys): Plait => ({
    shot: 4,
    keys,
    from: CLIMB - 12.4,
    to: ATTACK,
    wide: 0.0016,
    spread: 0.007,
    dense: 0.75,
    fade: 0.05,
  })),
  ...RIVALS.map((keys): Plait => ({
    shot: 7,
    keys,
    from: CHASE - 1,
    to: LONDON,
    wide: 0.0012,
    spread: 0.004,
    dense: 0.6,
    fade: 0.2,
  })),
  ...ARCS.map((keys, i): Plait => ({
    shot: 8,
    keys,
    from: keys[0]![0],
    to: Math.min(RAM, keys.at(-1)![0]),
    wide: AGED[i]![0],
    spread: AGED[i]![1],
    dense: AGED[i]![2],
    fade: AGED[i]![3],
  })),
  ...[0, 1, 2, 3].map((i): Plait => ({
    shot: 10,
    keys: course(
      EVENING - 34 + 3 * i,
      [-3.4 + 1.5 * i, 2.3 + 0.2 * i, -3.6 - 0.9 * i],
      1.25 - 0.5 * i,
      0.12,
      [
        [12, 0.05 - 0.035 * i, 0],
        [14, -0.07 + 0.03 * i, 0],
      ]
    ),
    from: EVENING - 34 + 3 * i,
    to: EVENING - 9 + 3 * i,
    wide: 0.006,
    spread: 0.034,
    dense: 0.26,
    fade: 0.006,
  })),
];

const HOLMES: Leg[] = [
  [-3.2, -0.062, 0.046, -0.215],
  [-2.2, -0.044, 0.031, -0.142],
  [-1.2, -0.024, 0.0155, -0.074],
  [-0.5, -0.0095, 0.0062, -0.0335],
  [0, 0.0005, 0.0022, -0.0085],
  [0.5, 0.0085, 0.0045, 0.012],
  [1.2, 0.012, 0.012, 0.03],
  [2, 0.006, 0.002, 0.052],
  [3, -0.012, -0.055, 0.075],
  [4.4, -0.034, -0.18, 0.1],
].map(([s, x, y, z]) => [
  CRASH + s!,
  x!,
  HEIGHT + y!,
  z! + 0.085 * Math.min(s!, 1.4),
]);

const LANDER: Leg[] = [
  [-1.4, 0.142, 0.0205, -0.058],
  [0, 0.088, 0.0118, -0.048],
  [1.2, 0.045, 0.0056, -0.041],
  [2.4, 0.009, 0.0021, -0.0365],
  [3.1, -0.008, 0.002, -0.035],
  [4.6, -0.032, 0.00198, -0.034],
  [6.5, -0.052, 0.00198, -0.0335],
  [9, -0.066, 0.00198, -0.0335],
].map(([s, x, y, z]) => [EVENING - 1.4 + s!, x!, y!, z!]);

const HOMEWARD = [
  [
    [0, 0.21, 0.052, -0.34],
    [4, 0.06, 0.044, -0.3],
    [8, -0.09, 0.037, -0.28],
  ],
  [
    [0, 0.27, 0.062, -0.4],
    [4, 0.115, 0.054, -0.36],
    [8, -0.04, 0.046, -0.34],
  ],
].map((keys) => keys.map(([s, x, y, z]): Leg => [EVENING + s!, x!, y!, z!]));

function lawn(cx: number, cz: number, wide: number, seed: number, y = 0) {
  return Array.from({ length: 520 }, (_, i): Site => {
    const r = wide * Math.sqrt((i + 0.5) / 520);
    const a = i * 2.39996 + seed;
    return {
      x: cx + Math.sin(a) * r,
      y,
      z: cz + Math.cos(a) * r,
      yaw: i * 1.7,
      size: 0.75 + 0.7 * noise(i + seed),
    };
  });
}

const scene: CineDef = {
  heavy: 32,
  shots,
  labels: [
    {
      text: "Hawker Hurricane",
      from: TAKEOFF + 0.2,
      to: TAKEOFF + 1.75,
      at: (t, out) => {
        const [x, y, z] = rolling(t, 3);
        out.set(x, y + 0.004, z);
      },
    },
    {
      text: "Dornier Do 17",
      from: ATTACK + 0.4,
      to: ATTACK + 2.8,
      at: (t, out) => out.set(0, SKY + 0.006, CRUISE * (t - ATTACK)),
    },
    {
      text: "Messerschmitt Bf 109",
      from: CHASE + 0.5,
      to: CHASE + 3,
      at: (t, out) => {
        fly(PREY, t, mark);
        out.set(mark.x, mark.y + 0.004, mark.z);
      },
    },
  ],
  cues: [
    cue(0, "shore", 0.8, { length: 6.35, offset: 2, fade: [0.5, 0.4] }),
    cue(0, "wind", 0.32, { length: 6.3, offset: 3, fade: [0.5, 0.4] }),
    cue(0, "merlin-dive", 1.05, { rate: 0.86, distance: 0.08, pan: 0.15 }),
    cue(0.7, "spitfire", 0.62, {
      length: 5.6,
      offset: 2,
      rate: 0.94,
      distance: 0.4,
      pan: 0.3,
      fade: [0.7, 4.6],
    }),
    cue(OPS - 0.05, "plotting", 1, { length: 6.35, fade: [0, 0.4] }),
    cue(SCRAMBLE - 0.05, "hand-bell", 0.9, {
      length: 3.2,
      distance: 0.4,
      pan: -0.45,
      fade: [0, 1.9],
    }),
    cue(SCRAMBLE - 0.1, "turf", 0.62, { length: 6, fade: [0, 1.6] }),
    ...(
      [
        [0, 1.2, 0.06, 0.2, 1],
        [1, 1.3, 0.2, -0.5, 0.97],
        [2, 1.25, 0.18, 0.55, 1.03],
      ] as const
    ).map(([i, level, distance, pan, rate]) =>
      cue(STARTS[i]! - 0.5, "merlin-start", level, {
        distance,
        pan,
        rate,
        length: TAKEOFF + 0.4 - STARTS[i]! + 0.5,
        fade: [0, 0.5],
      })
    ),
    cue(TAKEOFF - 0.7, "spitfire", 0.2, {
      length: CLIMB - TAKEOFF + 1,
      offset: 5,
      rate: 0.8,
      distance: 0.5,
      fade: [0.4, 0.4],
    }),
    cue(TAKEOFF - 0.28, "wind", 0.22, {
      length: CLIMB - TAKEOFF + 0.6,
      offset: 7,
      fade: [0.25, 0.4],
    }),
    ...(
      [
        ["merlin-near", 1, -0.25],
        ["merlin-high", 1.1, 0.45],
        ["merlin-low", 1.05, -0.3],
        ["merlin-high", 1.1, 0.4],
        ["merlin-near", 1.05, 0.1],
      ] as const
    ).map(([kind, level, pan], i) =>
      cue(TAKEOFF + LEAD + ROLL[LEADERS[i]!]![0] - 0.88, kind, level, {
        distance: 0.03,
        pan,
        rate: [1, 1, 0.97, 1.05, 1.02][i]!,
        length: i === 4 ? 1.2 : 1.75,
        fade: [0.15, i === 4 ? 0.25 : 0.8],
      })
    ),
    cue(CLIMB - 0.28, "merlin", 1, {
      length: ATTACK - CLIMB + 0.68,
      offset: 1,
      distance: 0.08,
      fade: [0.25, 0.4],
    }),
    cue(CLIMB - 0.28, "wind", 0.7, {
      length: ATTACK - CLIMB + 0.68,
      offset: 9,
      rate: 1.1,
      fade: [0.3, 0.4],
    }),
    cue(ATTACK - 0.4, "heavy-prop", 1.2, {
      length: HEADON - ATTACK + 0.75,
      offset: 4,
      rate: 1.1,
      distance: 0.12,
      fade: [0.3, 0.4],
    }),
    cue(ATTACK - 0.28, "wind", 0.4, {
      length: HEADON - ATTACK + 0.6,
      offset: 5,
      rate: 1.15,
      fade: [0.3, 0.4],
    }),
    ...DIVES.map(([at, level, pan, rate]) =>
      cue(at - 0.56 / rate, "merlin-dive", 0.82 * level, {
        rate,
        pan,
        distance: 0.05,
        length: 1.7,
        fade: [0, 0.8],
      })
    ),
    cue(WIDE - 0.42, "merlin-wide", 1, {
      pan: -0.45,
      distance: 0.05,
      length: 2.5,
      fade: [0, 1.2],
    }),
    ...[...SALVOS, ...VOLLEYS].map(([, from, to, kind, level, pan]) =>
      cue(from - 0.02, kind, level, {
        distance: 0.07,
        pan,
        length: to - from + 0.08,
        fade: [0, 0.07],
      })
    ),
    ...REPLIES.map(([at, level, pan]) =>
      cue(at, "mg-nose", level, {
        distance: 0.12,
        pan,
        length: 0.42,
        fade: [0, 0.08],
      })
    ),
    cue(HURT - 0.02, "hull", 1.75, { rate: 1.3, length: 0.6, distance: 0.03 }),
    cue(HURT + 0.02, "boom", 0.3, { rate: 1.25, distance: 0.2, length: 0.8 }),
    cue(HURT + 0.05, "fire", 1.7, {
      length: HEADON - HURT + 0.3,
      offset: 3,
      rate: 1.1,
      pan: 0.2,
      fade: [0.25, 0.4],
    }),
    cue(HURT + 2, "wind", 0.9, {
      length: HEADON - HURT - 1.7,
      offset: 11,
      rate: 1.3,
      fade: [1.2, 0.4],
    }),
    cue(HEADON + 4.4, "heavy-prop", 1.9, {
      length: CHASE - HEADON - 4.05,
      offset: 3,
      rate: 0.9,
      distance: 0.03,
      fade: [1.5, 0.35],
    }),
    cue(HEADON - 0.4, "heavy-prop", 2.1, {
      length: CHASE - HEADON + 0.75,
      offset: 8,
      rate: 0.97,
      distance: 0.08,
      fade: [4.6, 0.35],
    }),
    cue(HEADON - 0.4, "heavy-prop", 0.6, {
      length: 4,
      offset: 1,
      rate: 1.04,
      distance: 0.2,
      fade: [0.3, 3],
    }),
    cue(HEADON - 0.28, "wind", 0.5, {
      length: CHASE - HEADON + 0.6,
      offset: 1,
      rate: 1.05,
      fade: [0.3, 0.4],
    }),
    cue(BURST - 0.02, "hull", 1.85, {
      rate: 1.12,
      length: 0.7,
      distance: 0.03,
    }),
    cue(BURST + 0.02, "boom", 0.32, { rate: 1.1, distance: 0.2, length: 0.8 }),
    cue(BURST + 0.05, "fire", 1.35, {
      length: 3.3,
      offset: 9,
      rate: 0.98,
      pan: -0.35,
      fade: [0.25, 1.4],
    }),
    cue(CHASE - 0.28, "spitfire", 1.1, {
      length: LONDON - CHASE + 0.6,
      offset: 2,
      rate: 1.06,
      distance: 0.04,
      fade: [0.25, 0.4],
    }),
    cue(CHASE - 0.28, "daimler", 0.75, {
      length: LONDON - CHASE + 0.6,
      offset: 1,
      rate: 1.06,
      distance: 0.2,
      pan: 0.45,
      fade: [2.6, 0.4],
    }),
    cue(CHASE - 0.28, "wind", 0.8, {
      length: LONDON - CHASE + 0.6,
      offset: 7,
      rate: 1.3,
      fade: [0.3, 0.4],
    }),
    ...(
      [
        [0.98, 0.6, "brownings"],
        [2.88, 0.75, "brownings-c"],
        [4.38, 0.48, "brownings-b"],
      ] as const
    ).map(([after, length, kind]) =>
      cue(CHASE + after, kind, 1.05, {
        length,
        distance: 0.03,
        fade: [0, 0.1],
      })
    ),
    cue(LEAK - 0.1, "hull", 0.55, {
      rate: 1.5,
      length: 0.4,
      distance: 0.3,
      pan: 0.2,
    }),
    cue(LONDON - 0.28, "dogfight", 0.4, {
      length: RAM - LONDON + 0.6,
      distance: 0.6,
      fade: [0, 0.4],
    }),
    cue(LONDON - 0.28, "shore", 0.75, {
      length: RAM - LONDON + 0.6,
      offset: 8,
      rate: 1.25,
      fade: [0.3, 0.4],
    }),
    cue(LONDON - 0.28, "town", 0.4, {
      length: RAM - LONDON + 0.6,
      offset: 4,
      fade: [0.4, 0.4],
    }),
    cue(LONDON - 0.1, "walk", 0.62, {
      length: RAM - LONDON + 0.2,
      offset: 1,
      pan: -0.4,
      fade: [0.3, 0.4],
    }),
    cue(RAM - 0.28, "heavy-prop", 0.85, {
      length: 2.95,
      offset: 9,
      rate: 1.08,
      distance: 0.1,
      fade: [0.25, 0.3],
    }),
    cue(RAM - 0.28, "spitfire", 1.5, {
      length: 2.95,
      offset: 6,
      rate: 1.12,
      distance: 0.05,
      pan: 0.15,
      fade: [1.35, 0.35],
    }),
    cue(RAM + 0.33, "brownings", 0.6, {
      distance: 0.25,
      length: 0.34,
      fade: [0, 0.08],
    }),
    cue(CRASH - 0.02, "rend", 1.2, { distance: 0.02 }),
    cue(CRASH, "boom", 0.4, { distance: 0.25, length: 0.9 }),
    cue(CRASH + 0.12, "spitfire", 0.9, {
      length: 2.3,
      offset: 9,
      rate: 0.8,
      distance: 0.12,
      pan: -0.3,
      fade: [0.2, 1.9],
    }),
    cue(CRASH + 0.12, "wind", 1.25, {
      length: 2.4,
      offset: 10,
      rate: 1.32,
      fade: [0.35, 1.5],
    }),
    cue(BAIL + 0.42, "canopy", 1.2, { distance: 0.05, pan: 0.05 }),
    cue(BAIL + 0.3, "wind", 0.62, {
      length: 2.95,
      offset: 2,
      rate: 0.9,
      fade: [0.9, 0.4],
    }),
    cue(BAIL + 0.5, "dogfight", 0.34, {
      distance: 0.9,
      length: 2.7,
      fade: [0, 0.5],
    }),
    cue(EVENING - 0.28, "rooks", 0.6, {
      length: TODAY - EVENING + 0.6,
      fade: [0, 0.5],
    }),
    cue(EVENING - 0.28, "wind", 0.3, {
      length: TODAY - EVENING + 0.6,
      offset: 6,
      rate: 0.92,
      fade: [0.4, 0.5],
    }),
    cue(EVENING - 0.05, "merlin-idle", 1.3, { distance: 0.1, pan: 0.1 }),
    cue(EVENING + 2.2, "merlin-idle", 1.25, {
      rate: 0.95,
      distance: 0.16,
      pan: 0.25,
      length: 2.35,
      fade: [0, 0.5],
    }),
    cue(TODAY - 0.28, "halyard", 0.68, { length: 5, fade: [0, 2] }),
    cue(TODAY - 0.28, "shore", 0.42, {
      length: 4.9,
      offset: 5,
      distance: 0.6,
      fade: [0.5, 2.2],
    }),
    cue(TODAY + 0.5, "gulls", 1, {
      length: 4,
      distance: 0.2,
      pan: -0.25,
      fade: [0.5, 1.8],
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
      deep: 0x07303f,
      crest: 0x2a7a80,
      height: 1.1,
      wind: 40,
      foam: 0.7,
    });
    root.add(ocean.mesh);
    water.push(only(ocean.mesh, 0, 8, 11));
    const swell = ocean.uniforms.uWave.value.map((wave) => wave.w);
    const quilt = new Quilt(mobile ? 512 : 1024);
    stage.keep(quilt.texture);
    await stage.breathe();
    const land = new Weald(stage, quilt);
    only(land.mesh, 0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11);
    const chalk = whiteCliffs(mobile ? 420 : 760);
    const coast = lit(env, new MeshLambertMaterial({ vertexColors: true }), {
      key: "chalk",
      color: /* glsl */ `
{
  vec4 a = textureLod(tNoise, vCine * vec3(17.0, 31.0, 17.0), 0.0);
  vec4 b = textureLod(tNoise, vCine * vec3(90.0, 160.0, 90.0), 0.0);
  diffuseColor.rgb *= 0.68 + 0.38 * a.b + 0.3 * (b.r - 0.3);
}`,
    });
    for (const [x, z, flip] of [
      [0, 0, 1],
      [4.55, 0.22, -1],
      [-4.62, -0.05, -1],
    ] as const) {
      const mesh = new Mesh(chalk, coast);
      mesh.position.set(x, 0, z);
      mesh.scale.x = flip;
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(only(mesh, 0, 11));
    }
    coast.side = DoubleSide;
    await stage.breathe();
    const fx = new Fx(stage, mobile ? 1300 : 2200);
    scene.floor = (x, z, t) => {
      const index = shotIndex(shots, t);
      if (index === 1) return 1.2 * M;
      if (index === 8) return PAVEMENT * M;
      if (index === 11) return REST[1];
      if (index !== 0) return 0;
      const edge = Math.sin(x * 2.6) * 0.1 + Math.sin(x * 6.3 + 1) * 0.045;
      return z > edge - 0.02 ? clifftop(x, z) : ocean.height(x, z);
    };
    const streaks = new Streaks(stage, 260);
    const vapour = new Vapour(stage, PLAITS);
    await stage.breathe();

    const props = (
      geometry: BufferGeometry,
      sites: Site[],
      ...at: number[]
    ) => {
      const mesh = new Convoy(stage, geometry, sites.length, { frost: 0 });
      mesh.begin();
      for (const { x, y = 0, z, yaw, size = 1 } of sites)
        mesh.put(x, y, z, yaw, 0, 0, size);
      mesh.end();
      only(mesh.mesh, ...at);
      return mesh;
    };
    const towers = [0, 1, 2, 3].map((i) => 0.17 + i * 0.055);
    props(
      steelTower(),
      towers.map((x) => ({ x, y: clifftop(x, 0.2), z: 0.2, yaw: 0 })),
      0
    );
    props(
      curtain(55),
      towers
        .slice(1)
        .map((x) => ({ x: x - 0.0275, y: clifftop(x, 0.2), z: 0.2, yaw: 0 })),
      0
    );
    props(
      woodMast(),
      [0, 1, 2, 3].map((i) => {
        const x = 0.44 + (i % 2) * 0.045;
        const z = 0.3 + Math.floor(i / 2) * 0.05;
        return { x, y: clifftop(x, z), z, yaw: 0 };
      }),
      0
    );
    props(opsRoom(), [{ x: 0, z: 0, yaw: 0 }], 1);
    await stage.breathe();
    props(
      dispersal(),
      [
        { x: -0.0205, z: 0.0225, yaw: 0.75 },
        { x: 0.031, z: -0.03, yaw: -0.4 },
      ],
      2,
      10
    );
    props(
      hangar(),
      [
        { x: -0.16, z: -0.24, yaw: 0.5 },
        { x: 0.17, z: -0.32, yaw: -0.35 },
      ],
      2,
      3,
      10
    );
    props(copse(3), HEDGE, 2, 3, 9);
    props(tuft(1), lawn(0.001, 0.03, 0.022, 1), 2);
    props(tuft(2), lawn(0.004, -0.178, 0.03, 4), 3);
    props(tuft(3), lawn(0.001, 0.002, 0.02, 8), 10);
    props(tuft(4), lawn(REST[0], REST[2], 0.03, 5, REST[1]), 11);
    await stage.breathe();
    props(palace(), [{ x: 0, y: 0.004, z: -0.008, yaw: 0 }], 8);
    props(clockTower(), [{ x: 0.146, y: 0.004, z: -0.03, yaw: 0 }], 8);
    props(victoriaTower(), [{ x: -0.12, y: 0.004, z: -0.05, yaw: 0 }], 8);
    await stage.breathe();
    props(bridge(), [{ x: 0.186, z: 0, yaw: 0 }], 8);
    props(embankment(), [{ x: 0, z: 0.243, yaw: 0 }], 8);
    props(sandbags(), [{ x: 0.0592, y: PAVEMENT * M, z: 0.2423, yaw: 0 }], 8);
    props(
      terrace(1),
      Array.from({ length: 44 }, (_, i) => ({
        x: -0.5 + (i % 22) * 0.048,
        y: 0.003,
        z: -0.14 - Math.floor(i / 22) * 0.06,
        yaw: 0,
      })),
      8
    );
    await stage.breathe();
    const { texture, rows } = borough(mobile ? 1024 : 2048);
    stage.keep(texture);
    land.uniforms.tCity.value = texture;
    await stage.breathe();
    const [vx, vz] = STATION;
    const roofs = rows
      .filter(
        ({ x, z }) =>
          Math.abs(x - thames(z)) > 0.135 &&
          !(Math.abs(x - vx) < 0.07 && Math.abs(z - vz - 0.013) < 0.15)
      )
      .map((site) => ({ site, far: Math.hypot(site.x - vx, site.z - vz) }))
      .sort((p, q) => p.far - q.far)
      .slice(0, mobile ? 450 : 1000)
      .map(({ site }) => site);
    [2, 5].forEach((seed, k) =>
      props(
        terrace(seed, true),
        roofs.filter((_, i) => i % 2 === k),
        9
      )
    );
    props(trainshed(), [{ x: vx, z: vz, yaw: 0 }], 9);

    await stage.breathe();
    props(hub(), [{ x: REST[0], y: REST[1], z: REST[2], yaw: 0 }], 11);
    props(
      airman(),
      [
        {
          x: REST[0],
          y: REST[1] + 0.00084,
          z: REST[2],
          yaw: Math.PI,
          size: 1.5,
        },
      ],
      11
    );
    props(
      vane(),
      [0, 1, 2].map((i) => ({
        x: REST[0],
        y: REST[1],
        z: REST[2],
        yaw: Math.PI / 3 + i * 2.0944,
      })),
      11
    );
    props(
      nameWall(),
      [{ x: REST[0] - 0.031, y: REST[1], z: REST[2] + 0.03, yaw: 2.4 }],
      11
    );
    props(
      flagpole(),
      [{ x: REST[0] - 0.021, y: REST[1], z: REST[2] - 0.03, yaw: 0 }],
      11
    );
    await stage.breathe();

    const print = (
      size: readonly [number, number],
      pixels: readonly [number, number],
      ink: typeof chart,
      [x, y, z]: Triple,
      flat = false
    ) => {
      const { mesh } = new Print(stage, size, pixels, ink);
      mesh.scale.setScalar(M);
      mesh.position.set(x, y, z);
      if (flat) mesh.rotation.x = -Math.PI / 2;
      only(mesh, 1);
    };
    print([4.3, 4.7], [1024, 1120], chart, [0, CHART.y * M - 0.00001, 0], true);
    print([1.05, 1.05], [512, 512], sectorClock, [-0.0045, 0.0036, -0.00455]);
    print([6.4, 3], [1024, 512], tote, [0.0002, 0.00335, -0.00449]);

    const movers = <T extends Record<string, [BufferGeometry, number]>>(
      list: T
    ) =>
      Object.fromEntries(
        Object.entries(list).map(([key, [geometry, count]]) => [
          key,
          new Convoy(stage, geometry, count, { frost: 0 }),
        ])
      ) as unknown as Record<keyof T, Convoy>;
    const things = movers({
      rake: [rake(), 3],
      foe: [plaque(true), 3],
      own: [plaque(false), 5],
      dart: [arrow(0xb3271e), 12],
      chock: [chocks(), 7],
      trolley: [trolley(), 4],
      screw: [airscrew(), 7],
      bus: [bus(), 4],
      balloon: [barrage(), 16],
      shard: [shard(3), 18],
      flake: [shard(8), 16],
      chute: [chute(), 1],
      jumper: [jumper(), 1],
      gull: [gull(), 7],
    });
    await stage.breathe();
    const crowd = (geometry: BufferGeometry, count: number) => {
      const made = new Crowd(stage, geometry, count);
      made.uniforms.uFrost.value = 0;
      return made;
    };
    const people = (dresses: Dress[], count: number) =>
      dresses.map((dress) => crowd(figure(dress), count));
    const pilots = new Aircrew(stage, airfolk(), 7);
    const ground = new Aircrew(
      stage,
      airfolk({ flying: false, fine: 0.7 }),
      10
    );
    const plotters = PLOTTER.map((dress) =>
      crowd(figure({ ...dress, hug: true }), 5)
    );
    const watchers = people(PLOTTER, 4);
    await stage.breathe();
    const locals = people(LONDONERS, 4);
    const today = people(TODAY_DRESS, 5);
    const crowds = [
      pilots,
      ground,
      ...plotters,
      ...watchers,
      ...locals,
      ...today,
    ];
    await stage.breathe();
    const hurri = new Flight(stage, hurricane(), 9);
    const wheels = new Flight(stage, hurricane({ gear: true }), 12);
    const parked = new Flight(
      stage,
      hurricane({ gear: true, turning: false }),
      7
    );
    await stage.breathe();
    const spits = new Flight(stage, spitfire(), 12);
    const foes = new Flight(stage, messer(), 12);
    const bombers = new Flight(stage, dornier("whole"), 27);
    const front = new Flight(stage, dornier("front"), 1);
    const tail = new Flight(stage, dornier("tail"), 1);
    const flights = [hurri, wheels, parked, spits, foes, bombers, front, tail];
    await stage.breathe();

    const shells: Tracer[] = [];
    const goals = [ranked(0), quarry, ranked(0), quarry, ranked(0), ranked(3)];
    for (const [who, from, to] of SALVOS)
      volley(
        shells,
        [...RAID_A.slice(0, 3), ...RAID_B][who]!,
        from,
        to,
        goals[who]!
      );
    const meeting: Tracer[] = [];
    for (const [who, from, to] of VOLLEYS)
      volley(meeting, FRONTAL[who]!, from, to, prow(who));
    const chasing: Tracer[] = [];
    volley(chasing, HUNTER, CHASE + 1, CHASE + 1.55, hunted);
    volley(chasing, HUNTER, CHASE + 2.9, CHASE + 3.6, hunted);
    volley(chasing, HUNTER, CHASE + 4.4, CHASE + 4.8, hunted);
    const ram: Tracer[] = [];
    volley(ram, HOLMES, RAM + 0.35, RAM + 0.65);
    starting(fx);
    wounded(fx);
    shattered(fx);
    const early = [ATTACK, HEADON] as const;
    const later = [HEADON, CHASE] as const;
    sparks(fx, ranked(0), ATTACK + 0.35, 9, early);
    sparks(fx, quarry, ATTACK + 1.1, 8, early);
    sparks(fx, ranked(0), ATTACK + 1.75, 7, early);
    sparks(fx, ranked(0), ATTACK + 3.65, 7, early);
    for (const [i, count] of [
      [0, 9],
      [1, 7],
      [4, 8],
      [5, 8],
      [6, 7],
    ] as const)
      sparks(fx, prow(i), VOLLEYS[i]![1] + 0.12, count, later);
    leaking(fx);
    collision(fx);
    const at = heading();
    const other = heading();

    const shine = (i: number, x: number, y: number, z: number, power: number) =>
      LAMPS.uLamps.value[i]!.set(x, y, z, power);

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
        env.uBurstLight.value.setRGB(0, 0, 0);
        env.uGap.value = env.uHole.value = env.uShock.value = 0;
        env.uCover.value = COVER[index]!;
        env.uSlab.value.set(...SLAB[index]!);
        fx.wind[0] = 0.002;
        fx.wind[1] = -0.001;
        const river = index === 8;
        ocean.uniforms.uWave.value.forEach((wave, i) => {
          wave.w = swell[i]! * (river ? 0.24 : 1);
        });
        ocean.uniforms.uCaps.value = river ? 0 : 0.7;
        ocean.uniforms.uSeaDeep.value.set(river ? 0x1d2a26 : 0x07303f);
        ocean.uniforms.uSeaCrest.value.set(river ? 0x3d4a3c : 0x2a7a80);
        const { uField, uEdge, uSide, uCity } = land.uniforms;
        const grass = index === 2 || index === 3 || index === 10;
        uField.value.set(
          index === 11 ? REST[0] : 0,
          0,
          index === 11 ? 0.5 : 0.75,
          grass || index === 11 ? 1 : 0
        );
        uEdge.value =
          index === 0
            ? 1.2
            : index === 8
              ? -0.002
              : index === 11
                ? REST[2] - 0.062
                : -1e3;
        uSide.value = river ? -1 : 1;
        uCity.value = index === 8 || index === 9 ? 1 : 0;
        land.mesh.position.y =
          index === 0
            ? 0.12
            : index === 8
              ? 0.0036
              : index === 11
                ? REST[1]
                : 0;
      }
      wash.begin();
      streaks.begin();
      for (const glint of LAMPS.uLamps.value) glint.w = 0;
      for (const item of crowds) item.begin();
      for (const item of Object.values(things)) item.begin();
      for (const item of flights) item.begin();
      let shake = 0;
      let bank = 0;

      if (index === 0) {
        for (const [i, [dx, dy, dz, lag]] of [
          [0, 0, 0, 0],
          [-0.03, 0.012, 0.022, 0.32],
        ].entries()) {
          fly(PATROL, t - lag!, at);
          spits.put(
            at.x + dx!,
            at.y + dy!,
            at.z + dz!,
            at.yaw,
            at.pitch,
            at.roll + 0.05 * Math.sin(t * 1.1 + i)
          );
        }
        for (let i = 0; i < 24; i++) {
          const [x, y, z] = SLOTS[i % 18]!;
          bombers.put(
            2.7 - 0.09 * t + z * 1.4 + (i > 17 ? 0.35 : 0),
            0.95 + y * 2,
            1.5 - x * 2.4,
            -Math.PI / 2
          );
        }
      } else if (index === 1) {
        room(t);
      } else if (index === 2) {
        scramble(t, shot);
      } else if (index === 3) {
        for (let i = 0; i < 12; i++) {
          const [x, y, z, pitch] = rolling(t, i);
          wheels.put(
            x,
            y,
            z,
            0,
            pitch,
            0.03 * Math.sin(t * 1.6 + i * 2) * ramp(0.004, 0.006, y)
          );
        }
        for (const [i, [x, z, yaw]] of [
          [0.05, -0.27, -0.9],
          [0.066, -0.285, -0.9],
        ].entries()) {
          parked.put(x!, STANCE.y * M, z!, yaw!, STANCE.pitch);
          propeller(x!, STANCE.y * M, z!, yaw!, i * 2);
        }
        for (const [i, [x, z]] of [
          [0.031, -0.197],
          [0.0328, -0.1975],
          [-0.029, -0.2],
        ].entries())
          ground.put(
            x!,
            0,
            z!,
            x! > 0 ? -1.2 - 0.3 * i : 1.3,
            standing(t, i + 2)
          );
        const raised = ramp(TAKEOFF, TAKEOFF + 0.9, t);
        const goal: Triple = [0, 0.0058 + 0.0054 * raised, -0.2235];
        for (const i of LEADERS) {
          const [x, y, z] = rolling(t, i);
          const near = ramp(-0.262, -0.205, z) * (1 - ramp(-0.186, -0.167, z));
          goal[0] += (x * 0.7 - goal[0]) * near;
          goal[1] += (y + 0.004 - goal[1]) * near;
          goal[2] += (Math.min(z, -0.186) - goal[2]) * near;
          shake += 0.006 * Math.exp(-(((z + 0.16) / 0.011) ** 2));
        }
        hold(shot, t, [0.0034, 0.0012, -0.1605], goal);
        follow(shot, t, [goal[0] + 0.0012, goal[1] + 0.0042 * raised, goal[2]]);
      } else if (index === 4) {
        climb(t, shot);
      } else if (index === 5) {
        attack(t, shot);
        shake = 0.0005;
      } else if (index === 6) {
        shake = meet(t, shot);
      } else if (index === 7) {
        bank = chase(t, shot);
        shake = 0.0007;
      } else if (index === 8) {
        thamesBank(t);
      } else if (index === 9) {
        shake = victoria(t, shot);
      } else if (index === 10) {
        dusk(t, shot);
      } else {
        memorial(t, shot);
      }

      for (const item of crowds) item.end();
      for (const item of Object.values(things)) item.end();
      for (const item of flights) item.end();
      streaks.end();
      const [sx, sz, wide, sy = 0] = shade(index, t);
      stage.shadow(sx, sz, wide, sy);
      frameShot(stage.camera, shot, t, shake);
      if (bank) {
        stage.camera.rotateZ(bank);
        stage.camera.updateMatrixWorld();
      }
      const eye = stage.camera.position;
      land.update(eye.x, eye.z);
      if (index === 0 || index === 8 || index === 11) ocean.update(t);
      vapour.update(t, index);
      fx.update(t);
      mirror.on = index === 0 || index === 8;
      stage.exposure = EXPOSURE[index]!;
      stage.saturation = index === 1 ? 1.02 : index === 10 ? 1.1 : 1.2;
      stage.vignette = index === 1 || index === 10 ? 0.3 : 0.2;
      stage.bloom = index === 10 ? 0.045 : 0.028;
      stage.flash = 0;
      stage.tint.setRGB(...(index === 1 ? COOL : PLAIN));
    };

    function propeller(
      x: number,
      y: number,
      z: number,
      yaw: number,
      turned: number
    ) {
      const c = Math.cos(STANCE.pitch);
      const s = Math.sin(STANCE.pitch);
      const reach = (HUB.z * c - HUB.y * s) * M;
      things.screw.put(
        x + Math.sin(yaw) * reach,
        y + (HUB.z * s + HUB.y * c) * M,
        z + Math.cos(yaw) * reach,
        yaw,
        STANCE.pitch,
        turned
      );
    }

    function room(t: number) {
      const s = t - OPS;
      const top = CHART.y * M;
      const flicker = 0.985 + 0.015 * Math.sin(t * 9);
      for (const [i, x] of [-0.0019, 0.0019].entries())
        shine(i, x, 0.0034, -0.0002, 1.5e-5 * flicker);
      const moves = (
        from: readonly [number, number],
        to: readonly [number, number],
        beats: number[]
      ): [number, number, number] => {
        let done = 0;
        let going = 0;
        for (const at of beats) {
          done += ramp(at, at + 0.75, s);
          going = Math.max(going, 1 - Math.abs((s - at - 0.37) / 0.45));
        }
        const u = done / beats.length;
        const [a, b] = plot(...from);
        const [c, d] = plot(...to);
        return [
          (a + (c - a) * u) * M,
          (b + (d - b) * u) * M,
          Math.max(0, going),
        ];
      };
      const raid = moves([1.95, 50.9], [0.62, 51.28], [0.5, 1.9, 3.3, 4.7]);
      const guard = moves([-0.1, 51.18], [0.32, 51.24], [1.2, 3.9]);
      const north = moves([0.2, 51.68], [0.3, 51.45], [2.6]);
      things.foe.put(raid[0], top, raid[1], 0.5);
      things.own.put(guard[0], top, guard[1], -0.3);
      things.own.put(north[0], top, north[1], 0.2);
      const [ox, oz] = plot(-0.85, 50.95);
      things.own.put(ox * M, top, oz * M, -0.2);
      for (let i = 0; i < 6; i++) {
        const u = (i + 0.5) / 6;
        const [a, b] = plot(1.95 - 1.33 * u, 50.9 + 0.38 * u);
        if (a * M > raid[0] + 0.00012)
          things.dart.put(a * M, top + 0.000002, b * M, -1.18);
      }
      const reach = (
        [px, pz, going]: readonly [number, number, number],
        sx: number,
        sz: number,
        who: number
      ) => {
        const yaw = Math.atan2(sx - px, sz - pz);
        things.rake.put(px, top + 0.00004, pz, yaw, 0.1);
        plotters[who]!.put(
          sx + Math.sin(yaw) * 0.0002,
          0,
          sz + Math.cos(yaw) * 0.0002,
          yaw + Math.PI + 0.08,
          { stoop: 0.1 + 0.16 * going, swing: 0.03 }
        );
      };
      reach(raid, 0.00262, 0.0002 + 0.0003 * ramp(0, 5, s), 1);
      reach(guard, -0.00262, -0.0002, 0);
      for (const [x, z, yaw, who, lean] of [
        [0.0027, -0.0013, -1.35, 0, 0.05],
        [-0.0027, 0.0013, 1.75, 1, 0.12],
        [0.0009, -0.00285, 0.1, 1, 0.06],
        [-0.0012, -0.0029, 0.2, 0, 0.1],
      ] as const)
        (z < -0.0028 ? watchers : plotters)[who]!.put(x, 0, z, yaw, {
          stoop: lean + 0.02 * Math.sin(t * 0.9 + x * 900),
          swing: 0.03,
        });
      ground.put(-0.0049, 0.00105, -0.0014, 1.4, standing(t, 4));
    }

    function scramble(t: number, shot: Shot) {
      const s = t - SCRAMBLE;
      LINE.forEach((place, i) => {
        const [x, z, yaw] = place;
        const started = t - STARTS[i]!;
        const y = STANCE.y * M;
        const buzz = started > 0 ? 0.0018 * Math.sin(t * 57 + i) : 0;
        if (started > 1.1) wheels.put(x, y, z, yaw, STANCE.pitch, buzz);
        else {
          parked.put(x, y, z, yaw, STANCE.pitch, buzz);
          propeller(x, y, z, yaw, i * 1.7 + 9 * Math.max(0, started) ** 2.2);
        }
        things.chock.put(x, 0, z + 0.0002, yaw);
        const [tx, tz] = beside(place, 0.0064, 0.0004);
        ground.put(
          tx,
          0,
          tz,
          yaw + 2.5,
          standing(t, i),
          1,
          0.92 + 0.06 * (i % 3)
        );
        if (i < 4)
          things.trolley.put(
            x + 0.0021 * Math.cos(yaw) + 0.0022 * Math.sin(yaw),
            0,
            z - 0.0021 * Math.sin(yaw) + 0.0026 * Math.cos(yaw),
            yaw + 1.2
          );
        const [hx, hz] = beside(place, -0.0011, 0.0019);
        ground.put(
          hx,
          0,
          hz,
          yaw + 1.4,
          standing(t, i + 7, 0.8),
          0.98,
          1 - 0.05 * (i % 2)
        );
      });
      RUNNERS.forEach(([x, z, to, side, wait], i) => {
        const [gx, gz] = beside(LINE[to]!, side * 0.0026, 0.00185);
        const long = Math.hypot(gx - x, gz - z);
        const pace = 0.0056 * (0.94 + 0.12 * noise(i));
        const size = 0.97 + 0.07 * noise(i * 5.3 + 2);
        const free = pace * (s - wait + 0.55);
        const late = Math.max(0, free - long + SLOWING) / SLOWING;
        const run = late ? long - SLOWING * Math.exp(-late) : free;
        const stride = (pace / (1.5 + 0.2 * noise(i * 3.7 + 1)) / size) * 1000;
        const running = sprinting(stride, run / (stride * size * M) + i * 0.37);
        pilots.put(
          x + ((gx - x) * run) / long,
          0,
          z + ((gz - z) * run) / long,
          Math.atan2(gx - x, gz - z),
          late
            ? between(
                running,
                standing(t, i, i ? 0.4 : 0.9),
                ramp(0.3, 1.7, late)
              )
            : running,
          size,
          0.93 + 0.12 * noise(i * 2.9 + 3)
        );
      });
      hold(
        shot,
        t,
        [0.0024 - 0.0002 * s, 0.00125 + 0.00006 * s, 0.0382 - 0.0036 * s],
        [0.0012 + 0.0004 * s, 0.0021, 0.002]
      );
      follow(shot, t, [0.0028 + 0.0004 * s, 0.003, 0.002]);
    }

    function climb(t: number, shot: Shot) {
      const s = t - CLIMB + 3.4;
      const run = 0.098 * s;
      const up = SKY + 0.012 * s;
      for (const [i, [x, y, z]] of WEDGE.entries()) {
        const peel = i < 4 ? Math.max(0, s - 5.05 - 0.3 * i) : 0;
        (i < 4 ? hurri : spits).put(
          x + 0.0009 * Math.sin(t * 0.7 + i * 2) - 0.012 * peel * peel,
          up + y + 0.0008 * Math.sin(t * 0.9 + i) - 0.006 * peel * peel,
          z + run,
          -0.3 * peel,
          0.12 - 0.3 * peel,
          0.045 * Math.sin(t * 0.8 + i * 1.9) - 1.25 * ramp(0, 0.75, peel)
        );
      }
      for (const [i, [x, y, z]] of [...SLOTS, ...SLOTS.slice(0, 6)].entries())
        bombers.put(
          -0.07 + x * 1.25 + (i > 17 ? 0.16 : 0),
          SKY + 0.125 + y,
          1.4 - CRUISE * s - z * 1.15,
          Math.PI + 0.01 * Math.sin(i * 3),
          0,
          0.03 * Math.sin(t * 0.6 + i)
        );
      ESCORT.forEach((keys) => {
        fly(keys, t, at);
        foes.put(at.x, at.y, at.z, at.yaw, at.pitch, at.roll);
      });
      hold(
        shot,
        t,
        [
          0.0265 - 0.0012 * s,
          up + 0.0085 - 0.0006 * s,
          run - 0.043 + 0.0012 * s,
        ],
        [-0.014, up + 0.0035 + 0.0011 * s, run + 0.05]
      );
      follow(shot, t, [0.0035, up + 0.0035 + 0.0008 * s, run + 0.03]);
    }

    function attack(t: number, shot: Shot) {
      const s = t - ATTACK;
      const run = CRUISE * s;
      SLOTS.forEach(([x, y, z], i) => {
        if (i === VICTIM) {
          const [px, py, pz, yaw, pitch, roll] = limping(t);
          bombers.put(px, py, pz, yaw, pitch, roll);
          return;
        }
        bombers.put(
          x + 0.0008 * Math.sin(t * 0.7 + i * 2),
          SKY + y + 0.0009 * Math.sin(t * 0.9 + i),
          z + run,
          0,
          0,
          0.04 * Math.sin(t * 0.8 + i * 1.7)
        );
      });
      for (const keys of [...RAID_A, ...RAID_B]) {
        fly(keys, t, at);
        if (t < keys[0]![0] - 0.4 || t > keys.at(-1)![0] + 0.3) continue;
        hurri.put(at.x, at.y, at.z, at.yaw, at.pitch, at.roll);
      }
      tracers(streaks, shells, t);
      for (let i = 0; i < 27; i++) {
        const from = REPLIES[Math.floor(i / 9)]![0] + (i % 9) * 0.045;
        const age = t - from;
        if (age < 0 || age > 0.32) continue;
        const [x, y, z] = SLOTS[[0, 1, 4, 5][i % 4]!]!;
        fly(RAID_B[i % 3]!, from + 0.2, other);
        const dx = other.x - x;
        const dy = other.y + 0.004 * (noise(i) - 0.5) - SKY - y;
        const dz = other.z - z - run;
        const long = Math.hypot(dx, dy, dz) || 1;
        const a = 0.5 * age;
        streaks.put(
          [
            x + (dx / long) * a,
            SKY + y + 0.001 + (dy / long) * a,
            z + run + (dz / long) * a,
          ],
          [
            x + (dx / long) * (a + 0.014),
            SKY + y + 0.001 + (dy / long) * (a + 0.014),
            z + run + (dz / long) * (a + 0.014),
          ],
          0.00007,
          [1, 0.5, 0.2],
          3
        );
      }
      const sag = ramp(3.3, 6.6, s);
      hold(
        shot,
        t,
        [
          0.0425 - 0.0011 * s,
          SKY + 0.0082 + 0.0009 * s,
          run + 0.0225 - 0.0007 * s,
        ],
        [0.0118 + 0.011 * sag, SKY + 0.0036 - 0.0165 * sag, run - 0.014]
      );
      const [qx, qy, qz] = quarry(t);
      follow(shot, t, [qx - 0.0035, qy + 0.0062 - 0.0045 * sag, qz]);
    }

    function meet(t: number, shot: Shot): number {
      const s = t - HEADON;
      const [mx, my, mz] = MEET;
      const run = mz + CRUISE * s;
      SLOTS.forEach(([x, y, z], i) => {
        if (i === VICTIM) return;
        if (i === SECOND) {
          const [px, py, pz, yaw, pitch, roll] = stricken(t);
          bombers.put(px, py, pz, yaw, pitch, roll);
          return;
        }
        bombers.put(
          mx + x + 0.0008 * Math.sin(t * 0.7 + i * 2),
          my + y + 0.0009 * Math.sin(t * 0.9 + i),
          run + z,
          0,
          0,
          0.045 * Math.sin(t * 0.85 + i * 1.7)
        );
      });
      const eye: Triple = [
        mx + 0.0052 - 0.0006 * s,
        my - 0.0065 + 0.0002 * s,
        run + ahead(s),
      ];
      let jolt = 0;
      FRONTAL.forEach((keys, i) => {
        const [after] = PASSES[i]!;
        jolt += 0.0035 * Math.exp(-(((s - after) / 0.11) ** 2));
        if (t < keys[0]![0] || t > keys.at(-1)![0]) return;
        fly(keys, t, at);
        hurri.put(at.x, at.y, at.z, Math.PI, at.pitch, banked(keys, t) * 0.4);
      });
      tracers(streaks, meeting, t);
      for (let i = 0; i < 44; i++) {
        const from = HEADON + 0.1 + i * 0.13;
        const age = t - from;
        if (age < 0 || age > 0.3) continue;
        const [x, y, z] = SLOTS[[0, 4, 3, 0, 5][i % 5]!]!;
        const goal = [
          eye[0] + 0.018 * (noise(i) - 0.5),
          eye[1] + 0.003 + 0.012 * noise(i * 3),
          eye[2] + 0.02,
        ] as const;
        const dx = goal[0] - mx - x;
        const dy = goal[1] - my - y;
        const dz = goal[2] - run - z;
        const long = Math.hypot(dx, dy, dz) || 1;
        const a = 0.42 * age;
        const spot = (r: number): Triple => [
          mx + x + (dx / long) * r,
          my + y + (dy / long) * r,
          run + z + 0.006 + (dz / long) * r,
        ];
        streaks.put(spot(a), spot(a + 0.013), 0.00008, [1, 0.55, 0.22], 5);
      }
      const near = ramp(3.6, 6.4, s);
      const [bx, by, bz] = stricken(t);
      const pull = 0.42 * ramp(2.7, 3.5, s) * (1 - ramp(4.4, 5.6, s));
      const aim: Triple = [
        mx - 0.003 + 0.003 * near,
        my - 0.0022 + 0.0042 * near,
        run - 0.012 + 0.012 * near,
      ];
      const look: Triple = [
        aim[0] + (bx - aim[0]) * pull,
        aim[1] + (by - aim[1]) * pull,
        aim[2] + (bz - aim[2]) * pull,
      ];
      hold(shot, t, eye, look);
      follow(shot, t, [look[0], look[1] + 0.0012, look[2]]);
      return 0.0005 + jolt;
    }

    function chase(t: number, shot: Shot) {
      fly(PREY, t, at);
      const px = at.x;
      const py = at.y;
      const pz = at.z;
      foes.put(at.x, at.y, at.z, at.yaw, at.pitch, banked(PREY, t));
      fly(HUNTER, t, at);
      const roll = banked(HUNTER, t);
      spits.put(at.x, at.y, at.z, at.yaw, at.pitch, roll);
      const sx = at.x;
      const sy = at.y;
      const sz = at.z;
      RIVALS.forEach((keys, i) => {
        fly(keys, t, at);
        (i === 1 ? hurri : foes).put(
          at.x,
          at.y,
          at.z,
          at.yaw,
          at.pitch,
          at.roll
        );
      });
      tracers(streaks, chasing, t);
      fly(HUNTER, t - 0.15, other);
      const side = Math.cos(other.yaw);
      const long = Math.sin(other.yaw);
      const swap = 0.0062 * (1 - 2 * ramp(CHASE + 2.2, CHASE + 3.9, t));
      hold(
        shot,
        t,
        [other.x + swap * side, other.y + 0.0046, other.z - swap * long],
        [
          sx + (px - sx) * 0.45,
          sy + (py - sy) * 0.45 + 0.0005,
          sz + (pz - sz) * 0.45,
        ]
      );
      follow(shot, t, [
        sx + (px - sx) * 0.16,
        sy + (py - sy) * 0.3 + 0.0014,
        sz + (pz - sz) * 0.16,
      ]);
      return -roll * 0.32;
    }

    function thamesBank(t: number) {
      const s = t - LONDON;
      for (const [x, z, go, yaw] of [
        [0.183, 0.03, 0.0075, 0],
        [0.189, 0.21, -0.0085, Math.PI],
        [0.189, 0.12, -0.0085, Math.PI],
      ] as const)
        things.bus.put(x, 0.0098, z + go * s, yaw);
      BALLOONS.forEach(([x, y, z], i) =>
        things.balloon.put(
          x + 0.002 * Math.sin(t * 0.3 + i),
          y + 0.001 * Math.sin(t * 0.45 + i * 2),
          z,
          0.9 + 0.12 * Math.sin(t * 0.25 + i),
          0.05 + 0.02 * Math.sin(t * 0.5 + i)
        )
      );
      BYSTANDERS.forEach(([x, z, wear, size, walk], i) =>
        locals[wear]!.put(
          x + walk * s,
          PAVEMENT * M,
          z,
          walk ? (walk > 0 ? Math.PI / 2 : -Math.PI / 2) : Math.PI + YAWS[i]!,
          {
            walked: Math.abs(walk) * s,
            swing: walk ? 0.42 : 0.02,
            stoop: walk ? 0.04 : -0.13 * ramp(0.4, 1.6, s - 0.2 * i),
            size,
          }
        )
      );
      ARCS.forEach((keys, i) => {
        if (t > keys.at(-1)![0]) return;
        fly(keys, t, at);
        (i % 2 ? foes : spits).put(at.x, at.y, at.z, at.yaw, at.pitch, at.roll);
      });
    }

    function victoria(t: number, shot: Shot) {
      const s = t - CRASH;
      const early = t - RAM;
      const lead = 0.085 * s;
      if (s < 0) {
        bombers.put(
          0,
          HEIGHT + 0.0006 * Math.sin(t),
          lead,
          0,
          0,
          0.05 * Math.sin(t * 1.1)
        );
      } else {
        const [x, y, z, yaw, pitch, roll] = falling(s);
        front.put(x, y, z, yaw, pitch, roll);
        const slow = (1 - Math.exp(-1.1 * s)) / 1.1;
        const drop = 0.042 * (s - (1 - Math.exp(-1.6 * s)) / 1.6);
        tail.put(
          -0.004 * slow,
          HEIGHT + 0.005 * slow - drop,
          0.07 * slow,
          1.9 * s,
          3.1 * s,
          0.8 * s
        );
        SHARDS.forEach(([vx, vy, vz, spin], i) => {
          const far = (1 - Math.exp(-1.3 * s)) / 1.3;
          (i % 2 ? things.shard : things.flake).put(
            vx * far,
            HEIGHT + vy * far - 0.026 * Math.max(0, s - 0.35 * far),
            -0.0085 + (0.07 + vz) * far,
            spin * s,
            spin * 1.3 * s,
            i,
            0.55 + 0.7 * noise(i * 3)
          );
        });
      }
      fly(HOLMES, t, at);
      const spun = Math.max(0, s - 0.35);
      hurri.put(
        at.x,
        at.y,
        at.z,
        at.yaw,
        at.pitch,
        s < 0.35 ? at.roll : 0.5 * spun + 1.35 * spun * spun
      );
      tracers(streaks, ram, t);
      const age = t - BAIL;
      if (age > 0) {
        fly(HOLMES, BAIL, other);
        const slow = (1 - Math.exp(-1.7 * age)) / 1.7;
        const x = other.x + 0.006 * slow;
        const z = other.z + 0.008 * slow;
        const open = ramp(0.55, 1.35, age);
        const y =
          other.y +
          0.004 * age -
          0.004 * age * age * (1 - open) -
          0.0066 * age * open;
        CANOPY[0] = x;
        CANOPY[1] = y;
        CANOPY[2] = z;
        if (age < 0.5) things.jumper.put(x, y, z, age * 3, age * 5, 0);
        else
          things.chute.put(
            x,
            y,
            z,
            0.5,
            0.24 * Math.sin(age * 2.1) * Math.exp(-age * 0.3),
            0.16 * Math.sin(age * 1.7 + 1),
            0.22 + 0.78 * open
          );
      }
      const after = ramp(0.2, 2.4, s);
      const eye: Triple = [
        0.0255 + 0.0225 * after - 0.001 * early,
        HEIGHT + 0.0125 + 0.0035 * after + 0.0008 * Math.min(early, 3),
        lead + 0.0205 + (0.168 - lead - 0.0205) * after,
      ];
      const [bx, by, bz] = falling(Math.max(0, s));
      const share = 0.5 * ramp(0.1, 1.1, age);
      const aim = (part: number): Triple => {
        if (s < 0)
          return part > 0
            ? [-0.0025, HEIGHT + 0.003, lead - 0.011]
            : [-0.006, HEIGHT + 0.003, lead - 0.016];
        const way = (x: number, y: number, z: number): Triple => {
          const far = Math.hypot(x - eye[0], y - eye[1], z - eye[2]);
          return [(x - eye[0]) / far, (y - eye[1]) / far, (z - eye[2]) / far];
        };
        const u = ramp(0, 0.7, s);
        const wreck = way(
          -0.006 + (bx + 0.006) * u,
          HEIGHT + 0.003 + (by - HEIGHT - 0.003) * u,
          bz - 0.016 * (1 - u)
        );
        const silk = way(...CANOPY);
        return wreck.map(
          (w, i) => eye[i]! + 0.05 * (w + (silk[i]! - w) * part)
        ) as Triple;
      };
      hold(shot, t, eye, aim(share));
      follow(shot, t, aim(0.001 + share * 1.15));
      return s > 0 ? 0.0065 * Math.exp(-s * 3.4) : 0;
    }

    function dusk(t: number, shot: Shot) {
      const s = t - EVENING;
      for (const [x, z, yaw] of HOME) {
        parked.put(x, STANCE.y * M, z, yaw, STANCE.pitch);
        propeller(x, STANCE.y * M, z, yaw, x * 300);
        things.chock.put(x, 0, z, yaw);
      }
      things.chock.put(0.0004, 0, -0.0052, 0.3);
      things.trolley.put(-0.0026, 0, -0.0044, 2.4);
      fly(LANDER, t, at);
      const down = ramp(EVENING + 2.7, EVENING + 3.5, t);
      wheels.put(
        at.x,
        at.y,
        at.z,
        at.yaw,
        at.pitch * (1 - down) + 0.07 + (STANCE.pitch - 0.07) * down,
        0.03 * Math.sin(t * 1.4) * (1 - down)
      );
      fly(LANDER, t - 2.3, at);
      wheels.put(
        at.x,
        at.y,
        at.z - 0.017,
        at.yaw,
        at.pitch + 0.07 * ramp(0, 3, s),
        0.035 * Math.sin(t * 1.7 + 1)
      );
      for (const keys of HOMEWARD) {
        fly(keys, t, at);
        wheels.put(at.x, at.y, at.z, at.yaw, at.pitch, at.roll + 0.03);
      }
      ground.put(
        0.0016,
        0,
        0.0052,
        Math.PI + 0.16 - 0.3 * ramp(1, 5, s),
        standing(t, 5)
      );
      const walk = 0.0011 * Math.min(s, 3.2);
      ground.put(
        -0.0034 + walk * 0.2,
        0,
        0.0058 - walk,
        Math.PI - 0.18,
        between(
          strolling(1.24, walk / (1.24 * M)),
          standing(t, 8),
          ramp(2.9, 3.4, s)
        )
      );
      for (const [i, [x, z, yaw]] of (
        [
          [0.0128, -0.0012, -2.2],
          [-0.0148, -0.0002, 2.6],
          [0.0205, -0.0065, 2.9],
        ] as const
      ).entries())
        ground.put(x, 0, z, yaw, standing(t, i + 11));
      pilots.put(
        0.0088 - 0.0014 * s,
        0,
        0.0012,
        -Math.PI / 2 - 0.05,
        strolling(1.36, (0.0014 * s) / (1.36 * M))
      );
      hold(
        shot,
        t,
        [0.0034 - 0.00018 * s, 0.00155 + 0.00004 * s, 0.0138 - 0.0003 * s],
        [0.0008 - 0.0002 * s, 0.0032, -0.0055]
      );
      follow(shot, t, [0.0012, 0.0031, -0.0055]);
    }

    function memorial(t: number, shot: Shot) {
      const s = t - TODAY;
      const [cx, cy, cz] = REST;
      VISITORS.forEach(([dx, dz, yaw, wear, size, pace], i) => {
        const run = pace * s;
        today[wear]!.put(
          cx + dx + Math.sin(yaw) * run,
          cy + (Math.hypot(dx, dz) < 0.0046 ? 0.0001 : 0),
          cz + dz + Math.cos(yaw) * run,
          yaw,
          { walked: run + i * 0.0004, swing: pace ? 0.34 : 0.02, size }
        );
      });
      for (let i = 0; i < 6; i++) {
        const a = 0.42 * t + i * 1.9;
        const r = 0.012 + 0.006 * noise(i);
        const beat = Math.sin(t * 3 + i * 2);
        things.gull.put(
          cx - 0.02 + 0.018 * i * 0.6 + Math.sin(a) * r,
          cy + 0.0035 + 0.0022 * noise(i * 3) + 0.0008 * Math.sin(a * 1.3),
          cz - 0.045 - 0.012 * noise(i * 5) + Math.cos(a) * r,
          a + Math.PI / 2,
          0.05 * beat,
          -0.35 + 0.1 * beat,
          1.5
        );
      }
      const u = 0.34 + 0.62 * ramp(-1.6, 6, s);
      const angle = 1.05 + 1.62 * u;
      const r = 0.0062 + 0.0046 * u;
      hold(
        shot,
        t,
        [
          cx + Math.sin(angle) * r,
          cy + 0.0021 + 0.0034 * u,
          cz - Math.cos(angle) * r,
        ],
        [cx - 0.0004 * u, cy + 0.0016 + 0.0012 * u, cz - 0.0026 * u]
      );
    }
  },
};

const mark = heading();
const CANOPY: Triple = [0, HEIGHT, 0.16];

const PLAIN: Triple = [1, 1, 1];
const COOL: Triple = [0.92, 0.99, 1.12];

const COVER = [0.2, 0, 0.22, 0.22, 0.33, 0.33, 0.33, 0.35, 0, 0, 0.2, 0.16];

const SLAB: [number, number][] = [
  [1.6, 2.5],
  [1.6, 2.5],
  [1.7, 2.6],
  [1.7, 2.6],
  [1.25, 1.95],
  [1.25, 1.95],
  [1.25, 1.95],
  [1.3, 2.05],
  [1.6, 2.5],
  [1.6, 2.5],
  [1.8, 2.5],
  [1.8, 2.7],
];

const PATROL: Leg[] = [
  [-1, -0.7, 0.034, -0.475],
  [1, -0.505, 0.061, -0.355],
  [3, -0.285, 0.113, -0.218],
  [5, -0.055, 0.166, -0.062],
  [7, 0.18, 0.215, 0.1],
];

const HEDGE: Site[] = Array.from({ length: 56 }, (_, i) => ({
  x: -0.55 + i * 0.02,
  y: -0.0016,

  z: -0.42 - 0.05 * Math.sin(i * 0.31) - 0.012 * noise(i),
  yaw: i * 1.3,
  size: 0.8 + 0.5 * noise(i * 2.1),
}));

const WEDGE: Triple[] = [
  [0, 0, 0],
  [-0.0175, -0.0012, -0.0135],
  [0.0185, 0.0006, -0.0125],
  [-0.036, -0.002, -0.028],
  [-0.062, 0.013, 0.034],
  [-0.078, 0.0135, 0.022],
  [-0.047, 0.0145, 0.021],
  [0.055, 0.016, 0.07],
  [0.07, 0.0165, 0.057],
];

const BALLOONS: Triple[] = [
  [-0.34, 0.215, -0.16],
  [-0.19, 0.245, -0.3],
  [-0.05, 0.205, -0.22],
  [0.09, 0.25, -0.4],
  [0.235, 0.2, -0.12],
  [0.37, 0.235, -0.34],
  [0.52, 0.21, -0.2],
  [-0.5, 0.24, -0.4],
  [0.02, 0.26, -0.75],
  [0.26, 0.27, -0.85],
  [-0.28, 0.27, -0.9],
  [0.62, 0.26, -0.7],
];

const BYSTANDERS: [
  x: number,
  z: number,
  wear: number,
  size: number,
  walk: number,
][] = [
  [0.0622, 0.2454, 1, 1, 0],
  [0.0629, 0.2452, 0, 0.97, 0],
  [0.0635, 0.2456, 3, 0.66, 0],
  [0.0691, 0.2453, 2, 1, 0],
  [0.0702, 0.2455, 3, 0.96, 0],
  [0.0572, 0.2472, 2, 0.98, 0.0008],
];

const YAWS = [0.12, -0.1, 0.2, -0.25, 0.1, 0];

const SHARDS: [vx: number, vy: number, vz: number, spin: number][] = Array.from(
  { length: 26 },
  (_, i) => [
    (noise(i * 3.1) - 0.42) * 0.034,
    (noise(i * 5.3) - 0.35) * 0.03,
    (noise(i * 7.7) - 0.6) * 0.045,
    (noise(i * 9.1) - 0.5) * 16,
  ]
);

const HOME: [x: number, z: number, yaw: number][] = [
  [-0.0128, -0.0085, 0.6],
  [0.0142, -0.0095, -0.5],
  [0.0305, -0.015, -0.45],
  [-0.0285, -0.0135, 0.65],
  [0.0515, -0.018, 0.25],
];

const VISITORS: [
  dx: number,
  dz: number,
  yaw: number,
  wear: number,
  size: number,
  pace: number,
][] = [
  [0.0128, -0.0128, -2.5, 0, 1, 0.0008],
  [0.0136, -0.0134, -2.5, 1, 0.95, 0.0008],
  [-0.0072, -0.0192, 3.05, 2, 1, 0],
  [-0.0081, -0.0191, 2.9, 3, 0.62, 0],
  [-0.0255, 0.0215, 2.4, 1, 0.97, 0],
  [-0.0275, 0.0242, 2.3, 0, 1, 0.0002],
  [0.0035, -0.0335, 2.8, 3, 0.96, 0],
];

function rolling(
  t: number,
  i: number
): [x: number, y: number, z: number, pitch: number] {
  const [delay, x] = ROLL[i]!;
  const s = t - TAKEOFF - LEAD - delay;
  const z = -0.1605 + 0.042 * s + 0.0021 * s * s;
  const air = Math.max(0, s + 0.76 + 0.12 * (i % 2));
  return [
    x,
    STANCE.y * M + 0.0017 * air * air + 0.0008 * air,
    z,
    STANCE.pitch * (1 - ramp(-3, -1.4, s)) + 0.02 + 0.06 * ramp(0, 0.9, air),
  ];
}

function limping(
  t: number
): [x: number, y: number, z: number, yaw: number, pitch: number, roll: number] {
  const [x, y, z] = SLOTS[VICTIM]!;
  const s = Math.max(0, t - HURT - 0.3);
  const run = CRUISE * (t - ATTACK);
  return [
    x + 0.0011 * s * s,
    SKY + y - 0.0024 * s * s,
    z + run + 0.0006 * s * s,
    0.09 * s,
    -0.07 * s,
    0.2 * s,
  ];
}

function stricken(
  t: number
): [x: number, y: number, z: number, yaw: number, pitch: number, roll: number] {
  const [x, y, z] = SLOTS[SECOND]!;
  const s = Math.max(0, t - BURST - 0.15);
  return [
    MEET[0] + x + 0.0012 * s * s,
    MEET[1] + y - 0.0022 * s * s,
    MEET[2] + z + CRUISE * (t - HEADON) + 0.0016 * s * s,
    0.1 * s,
    -0.1 * s,
    0.34 * s,
  ];
}

const ranked =
  (slot: number) =>
  (t: number): Triple => {
    const [x, y, z] = SLOTS[slot]!;
    return [x, SKY + y + 0.0006, z + CRUISE * (t - ATTACK)];
  };

const prow =
  (i: number) =>
  (t: number): Triple => {
    if (i === 2 || i === 3) {
      const [x, y, z] = stricken(t);
      return [x, y, z + 0.004];
    }
    const [x, y, z] = SLOTS[[0, 0, 2, 2, 4, 3, 0][i]!]!;
    return [
      MEET[0] + x,
      MEET[1] + y + 0.001,
      MEET[2] + z + CRUISE * (t - HEADON) + 0.004,
    ];
  };

function falling(
  s: number
): [x: number, y: number, z: number, yaw: number, pitch: number, roll: number] {
  const slow = (1 - Math.exp(-0.34 * s)) / 0.34;
  return [
    -0.0058 * s * s,
    HEIGHT - 0.5 * G * s * s * 0.86,
    0.085 * slow,
    -0.5 * Math.max(0, s - 0.4),
    -0.05 * s - 0.9 * ramp(0.1, 2.6, s),
    -0.3 * s - 0.5 * s * s,
  ];
}

function banked(keys: readonly Leg[], t: number) {
  let sum = 0;
  for (let i = -4; i <= 4; i++) {
    fly(keys, t + i * 0.12, mark);
    sum += mark.roll * (5 - Math.abs(i));
  }
  return sum / 25;
}

function quarry(t: number): Triple {
  const [x, y, z] = limping(t);
  return [x + 0.002, y, z];
}

function hunted(t: number): Triple {
  const at = heading();
  fly(PREY, t, at);
  return [at.x, at.y, at.z];
}

function volley(
  list: Tracer[],
  keys: readonly Leg[],
  from: number,
  to: number,
  target?: (t: number) => Triple
) {
  const h = heading();
  let i = list.length;
  for (let at = from; at < to; at += 0.05) {
    fly(keys, at, h);
    if (target) {
      const goal = target(at + 0.1);
      const dx = goal[0] - h.x;
      const dz = goal[2] - h.z;
      h.yaw = Math.atan2(dx, dz);
      h.pitch = Math.atan2(goal[1] - h.y, Math.hypot(dx, dz));
    }
    const c = Math.cos(h.yaw);
    const s = Math.sin(h.yaw);
    const cp = Math.cos(h.pitch);
    for (const hand of [-1, 1]) {
      const out = hand * 0.0023;
      const x = h.x + out * c * Math.cos(h.roll) + s * 0.002;
      const y = h.y + out * Math.sin(h.roll);
      const z = h.z - out * s * Math.cos(h.roll) + c * 0.002;
      const wild = 0.009;
      list.push({
        at,
        from: [x, y, z],
        to: [
          x + (s * cp + wild * (noise(i * 3.1) - 0.5)) * 0.42,
          y + (Math.sin(h.pitch) + wild * (noise(i * 5.7) - 0.5)) * 0.42,
          z + (c * cp + wild * (noise(i * 7.3) - 0.5)) * 0.42,
        ],
        speed: 0.72,
        wide: 0.0001,
        tint: [1, 0.72, 0.36],
      });
      i++;
    }
  }
}

function starting(fx: Fx) {
  LINE.forEach(([x, z, yaw], i) => {
    const at = STARTS[i]!;
    for (let k = 0; k < 26; k++) {
      const hand = k % 2 ? 1 : -1;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      fx.add({
        kind: SMOKE,
        birth: at + 0.25 + k * 0.055 + 0.05 * noise(k + i * 9),
        life: 1.5 + noise(k * 3 + i),
        x: x + s * 0.0019 + hand * 0.00055 * c,
        y: 0.0023,
        z: z + c * 0.0019 - hand * 0.00055 * s,
        vx: -s * 0.006 + hand * 0.0014 * c,
        vy: 0.0003,
        vz: -c * 0.006 - hand * 0.0014 * s,
        drag: 1.4,
        rise: 0.0002,
        size: 0.00035,
        grow: 0.0019,
        tone: 0.62,
        alpha: 0.42 * (1 - k / 34),
        from: SCRAMBLE,
        to: TAKEOFF,
      });
    }
  });
}

function wounded(fx: Fx) {
  const window = [ATTACK, HEADON] as const;
  const wing = (t: number, out: Triple) => {
    const [x, y, z, , , roll] = limping(t);
    out[0] = x + 0.0026 * Math.cos(roll);
    out[1] = y + 0.0026 * Math.sin(roll);
    out[2] = z + 0.0005;
  };
  fx.trail(wing, HURT, HEADON, 0.75, {
    tone: 0.05,
    every: 0.017,
    life: 2.6,
    heat: 0.55,
    alpha: 0.72,
    window,
  });
  const at: Triple = [0, 0, 0];
  for (let i = 0; i < 9; i++) {
    const birth = HURT - 0.35 + i * 0.06;
    wing(birth, at);
    fx.add({
      kind: GLOW,
      birth,
      life: 0.13,
      x: at[0] + 0.004 * (noise(i) - 0.5),
      y: at[1] + 0.001 * noise(i * 3),
      z: at[2] + 0.004 * (noise(i * 5) - 0.5),
      vz: CRUISE,
      drag: 0.01,
      size: 0.0011,
      grow: 0.0004,
      heat: 1,
      cool: 0.3,
      from: window[0],
      to: window[1],
    });
  }
}

function sparks(
  fx: Fx,
  place: (t: number) => Triple,
  start: number,
  count: number,
  window: readonly [number, number]
) {
  for (let i = 0; i < count; i++) {
    const birth = start + i * 0.055;
    const [x, y, z] = place(birth);
    fx.add({
      kind: GLOW,
      birth,
      life: 0.1,
      x: x + 0.009 * (noise(i * 3.7 + start) - 0.5),
      y: y + 0.0009 * noise(i * 3),
      z: z + 0.004 * (noise(i * 5) - 0.5),
      vz: CRUISE,
      drag: 0.01,
      size: 0.0006,
      grow: 0.0004,
      heat: 1,
      cool: 0.3,
      from: window[0],
      to: window[1],
    });
  }
}

function shattered(fx: Fx) {
  const window = [HEADON, CHASE] as const;
  const spot = (t: number, out: Triple) => {
    const [x, y, z, , , roll] = stricken(t);
    out[0] = x + 0.0026 * Math.cos(roll);
    out[1] = y + 0.0026 * Math.sin(roll);
    out[2] = z + 0.002;
  };
  fx.trail(spot, BURST, CHASE, 0.7, {
    tone: 0.05,
    every: 0.017,
    life: 2.4,
    heat: 0.6,
    alpha: 0.72,
    window,
  });
  const at: Triple = [0, 0, 0];
  for (let i = 0; i < 12; i++) {
    const birth = BURST - 0.5 + i * 0.06;
    spot(birth, at);
    fx.add({
      kind: GLOW,
      birth,
      life: 0.13,
      x: at[0] - 0.0036 * noise(i),
      y: at[1] + 0.001 * noise(i * 3),
      z: at[2] + 0.004 * noise(i * 5),
      vz: CRUISE,
      drag: 0.01,
      size: 0.0012,
      grow: 0.0005,
      heat: 1,
      cool: 0.3,
      from: window[0],
      to: window[1],
    });
  }
  for (let i = 0; i < 40; i++) {
    spot(BURST, at);
    fx.add({
      kind: SPECK,
      birth: BURST + 0.02 * (i % 4),
      life: 0.9 + noise(i),
      x: at[0] - 0.002 * noise(i * 2),
      y: at[1],
      z: at[2] + 0.002,
      vx: 0.014 * (noise(i * 3.3) - 0.5),
      vy: 0.012 * (noise(i * 7.1) - 0.3),
      vz: CRUISE - 0.05 * noise(i * 5.9),
      drag: 0.7,
      fall: 0.6,
      drift: 0,
      size: 0.00008 + 0.00012 * noise(i * 2.3),
      grow: 0,
      from: window[0],
      to: window[1],
    });
  }
}

function leaking(fx: Fx) {
  const window = [CHASE, LONDON] as const;
  const at = heading();
  const cooler = (t: number, out: Triple) => {
    fly(PREY, t, at);
    out[0] = at.x;
    out[1] = at.y - 0.0004;
    out[2] = at.z;
  };
  fx.trail(cooler, LEAK, LONDON, 0.42, {
    tone: 0.92,
    every: 0.012,
    life: 2.2,
    alpha: 0.62,
    window,
  });
  for (let i = 0; i < 8; i++) {
    const birth = LEAK - 0.3 + i * 0.07;
    fly(PREY, birth, at);
    fx.add({
      kind: GLOW,
      birth,
      life: 0.12,
      x: at.x + 0.003 * (noise(i) - 0.5),
      y: at.y,
      z: at.z + 0.003 * (noise(i * 5) - 0.5),
      vx: Math.sin(at.yaw) * 0.13,
      vz: Math.cos(at.yaw) * 0.13,
      drag: 0.01,
      size: 0.0008,
      grow: 0.0003,
      heat: 1,
      cool: 0.3,
      from: window[0],
      to: window[1],
    });
  }
}

function collision(fx: Fx) {
  const window = [RAM, EVENING] as const;
  for (let i = 0; i < 70; i++) {
    const a = noise(i * 3.3) * 6.28;
    const v = 0.004 + 0.022 * noise(i * 7.1);
    fx.add({
      kind: SPECK,
      birth: CRASH,
      life: 1.4 + 1.6 * noise(i),
      x: 0,
      y: HEIGHT + 0.0008,
      z: -0.0085,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      vz: 0.045 + 0.05 * noise(i * 5.9),
      drag: 1.1,
      fall: 0.7,
      drift: 0,
      size: 0.00006 + 0.0001 * noise(i * 2.3),
      grow: 0,
      from: window[0],
      to: window[1],
    });
  }
  fx.trail(
    (t, out) => {
      const [x, y, z] = falling(t - CRASH);
      out[0] = x;
      out[1] = y;
      out[2] = z;
    },
    CRASH + 0.35,
    EVENING,
    0.5,
    { tone: 0.3, every: 0.03, life: 1.7, alpha: 0.34, window }
  );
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

function follow(shot: Shot, t: number, at: Triple) {
  shot.follow = [
    [t, ...at],
    [t + 1, ...at],
  ];
}

function shade(
  index: number,
  t: number
): [x: number, z: number, reach: number, y?: number] {
  switch (index) {
    case 0:
      return [0.32, 0.25, 0.5];
    case 1:
      return [0, 0, 0.01];
    case 2:
      return [0.003, 0.014, 0.042];
    case 3:
      return [0, -0.23, 0.095];
    case 4:
      return [-0.01, 0.098 * (t - CLIMB + 3.4) - 0.005, 0.045, SKY + 0.04];
    case 5:
      return [0.012, CRUISE * (t - ATTACK) - 0.014, 0.062, SKY];
    case 6:
      return [MEET[0], MEET[2] + CRUISE * (t - HEADON) + 0.01, 0.075, MEET[1]];
    case 7: {
      fly(HUNTER, t, mark);
      return [mark.x, mark.z, 0.02, mark.y];
    }
    case 8:
      return [0.04, 0.08, 0.24];
    case 9:
      return t < CRASH + 1.2
        ? [0.01, 0.085 * (t - CRASH), 0.04, HEIGHT]
        : [0.05, 0.12, 0.42];
    case 10:
      return [0, -0.004, 0.036];
    default:
      return [REST[0], REST[2], 0.026, REST[1]];
  }
}

export default scene;
