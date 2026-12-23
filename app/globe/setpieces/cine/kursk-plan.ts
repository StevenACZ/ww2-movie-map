import {
  type Hole,
  type Lane,
  type Plot,
  floorOf as layOf,
} from "./kursk-field";
import type { Model, Pose } from "./kursk-armor";
import { Vector3 } from "three";
import { noise, ramp, type Shot } from "./shots";

export type P3 = [number, number, number];
export type Floor = (x: number, z: number) => number;

export const M = 0.001;
export const EAST = Math.PI / 2;

export const DAWN = 0;
export const WATCH = 5.4;
export const SALVO = 10;
export const STEEL = 14.8;
export const RIDE = 20.2;
export const TIGER = 24.8;
export const HIT = 29.8;
export const IL2 = 35.2;
export const MELEE = 40.4;
export const DUEL = 46.6;
export const DITCH = 53.2;
export const STORM = 57.6;
export const TODAY = 63;
export const END = 71.5;

export const TIGER_FIRES = 27.25;
export const STRUCK = 31.15;
export const KILL = 50.95;

type Speed = readonly [at: number, metres: number];

export class Route {
  private readonly table: [number, number][] = [];
  private readonly step = 0.0005;
  readonly length: number;

  constructor(points: readonly (readonly [number, number])[]) {
    const n = points.length;
    const at = (i: number) => points[Math.max(0, Math.min(n - 1, i))]!;
    let [px, pz] = points[0]!;
    let walked = 0;
    this.table.push([px, pz]);
    for (let i = 0; i < n - 1; i++)
      for (let k = 1; k <= 160; k++) {
        const u = k / 160;
        const mix = (c: 0 | 1) => {
          const p = at(i - 1)[c];
          const a = at(i)[c];
          const b = at(i + 1)[c];
          const q = at(i + 2)[c];
          return (
            0.5 *
            (2 * a +
              (b - p) * u +
              (2 * p - 5 * a + 4 * b - q) * u * u +
              (3 * a - p - 3 * b + q) * u ** 3)
          );
        };
        const x = mix(0);
        const z = mix(1);
        walked += Math.hypot(x - px, z - pz);
        while (walked >= this.table.length * this.step) this.table.push([x, z]);
        px = x;
        pz = z;
      }
    this.length = (this.table.length - 1) * this.step;
  }

  private spot(s: number): [number, number] {
    const last = this.table.length - 1;
    const k = s / this.step;
    const i = Math.max(0, Math.min(last - 1, Math.floor(k)));
    const a = this.table[i]!;
    const b = this.table[i + 1]!;
    const f = k - i;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }

  at(s: number): [x: number, z: number, yaw: number] {
    const [x, z] = this.spot(s);
    const a = this.spot(s - 0.0016);
    const b = this.spot(s + 0.0016);
    return [x, z, Math.atan2(b[0] - a[0], b[1] - a[1])];
  }
}

export interface Drive {
  model: Model;
  route: Route;
  speed: readonly Speed[];
  seed: number;
  start?: number;
}

export function drive(
  model: Model,
  points: readonly (readonly [number, number])[],
  speed: readonly Speed[],
  seed: number,
  start = 0
): Drive {
  return { model, route: new Route(points), speed, seed, start };
}

export function rolled({ speed, start = 0 }: Drive, t: number) {
  const first = speed[0]!;
  if (t <= first[0]) return start + (t - first[0]) * first[1] * M;
  let s = 0;
  for (let i = 0; i < speed.length; i++) {
    const [at, v] = speed[i]!;
    const next = speed[i + 1];
    if (!next) return start + (s + (t - at) * v) * M;
    const end = Math.min(t, next[0]);
    const u = end - at;
    const slope = (next[1] - v) / (next[0] - at);
    s += v * u + 0.5 * slope * u * u;
    if (t <= next[0]) break;
  }
  return start + s * M;
}

export function pace({ speed }: Drive, t: number): [v: number, a: number] {
  if (t <= speed[0]![0]) return [speed[0]![1], 0];
  for (let i = 0; i < speed.length - 1; i++) {
    const [at, v] = speed[i]!;
    const [end, w] = speed[i + 1]!;
    if (t < end)
      return [v + ((w - v) * (t - at)) / (end - at), (w - v) / (end - at)];
  }
  return [speed.at(-1)![1], 0];
}

export function seat(
  floor: Floor,
  x: number,
  z: number,
  yaw: number,
  long = 1.75,
  wide = 1.2
) {
  const fx = Math.sin(yaw) * long * M;
  const fz = Math.cos(yaw) * long * M;
  const sx = Math.cos(yaw) * wide * M;
  const sz = -Math.sin(yaw) * wide * M;
  const front = floor(x + fx, z + fz);
  const rear = floor(x - fx, z - fz);
  const left = floor(x + sx, z + sz);
  const right = floor(x - sx, z - sz);
  return {
    y: (front + rear + left + right) / 4,
    pitch: Math.atan2(front - rear, 2 * long * M),
    roll: Math.atan2(left - right, 2 * wide * M),
  };
}

export function poseOf(d: Drive, floor: Floor, t: number): Pose {
  const s = rolled(d, t);
  const [x, z, yaw] = d.route.at(s);
  const [v, a] = pace(d, t);
  const run = s / M;
  const { y, pitch, roll } = seat(floor, x, z, yaw);
  const live = Math.min(1, v / 5);
  return {
    x,
    y,
    z,
    yaw,
    pitch:
      pitch +
      a * 0.011 +
      live *
        (0.011 * Math.sin(run * 0.9 + d.seed) +
          0.007 * Math.sin(run * 1.7 + d.seed * 3)),
    roll: roll + live * 0.008 * Math.sin(run * 1.1 + d.seed * 5),
    run,
    dust: 0.75,
  };
}

const GAUGE: Record<Model, [half: number, track: number]> = {
  t34: [0.0012, 0.0005],
  tiger: [0.00142, 0.0007],
  panzer: [0.00122, 0.0004],
};

export function laneOf(d: Drive, from: number, to: number): Lane {
  const [half, track] = GAUGE[d.model];
  return { from, to, half, track, at: (t) => d.route.at(rolled(d, t)) };
}

const soft = (a: number, b: number, c: number, d: number, v: number) =>
  ramp(a, b, v) * (1 - ramp(c, d, v));

const holesAt = (
  seed: number,
  x: number,
  z: number,
  spread: number,
  count: number,
  keep: (x: number, z: number) => boolean = () => true,
  scale = 1
): Hole[] =>
  Array.from({ length: count }, (_, i) => ({
    x: x + (noise(seed + i * 3.7) - 0.5) * spread,
    z: z + (noise(seed + i * 5.3 + 1) - 0.5) * spread,
    r: (0.0013 + 0.0022 * noise(seed + i * 7.9) ** 2) * scale,
  })).filter((h) => keep(h.x - x, h.z - z));

export const A = { x: -0.25, z: 0.6 };
export const B = { x: -0.5, z: -0.2 };
export const C = { x: 0.285, z: 0 };
export const D = { x: 0.6, z: 0.3 };
export const E = { x: 0.75, z: 0 };
export const F = { x: 0.3, z: -0.4 };
export const G = { x: 0.02, z: 0.3 };
export const H = { x: -0.3, z: 0 };
export const I = { x: 0.75, z: 0.62 };
export const J = { x: -0.9, z: 0.62 };
export const K = { x: 0.0, z: -0.34 };

export const ROW = [
  -0.092, -0.076, -0.06, -0.044, -0.029, -0.0135, 0.002, 0.018, 0.033, 0.0475,
  0.063, 0.079,
].map((x, i) =>
  drive(
    "t34",
    [
      [A.x + x, A.z - 0.043 + 0.004 * (noise(i * 3.3) - 0.5)],
      [A.x + x + 0.2, A.z - 0.043],
    ],
    [[0, 0]],
    i
  )
);
export const REAR = [
  -0.085, -0.066, -0.05, -0.03, -0.012, 0.006, 0.026, 0.044,
].map((x, i) =>
  drive(
    "t34",
    [
      [A.x + x, A.z - 0.066],
      [A.x + x + 0.2, A.z - 0.066],
    ],
    [[0, 0]],
    i + 20
  )
);

const line = (x: number, z: number, drift: number): [number, number][] => [
  [x, z],
  [x + 0.06, z + drift * 0.4],
  [x + 0.16, z + drift],
];

const LEAD = 0.015;
export const CHARGE = (
  [
    [0.249, 0.0135, 0.0, 9.1],
    [0.2345, -0.0035, 0.0, 9.3],
    [0.224, -0.0205, -0.004, 9],
    [0.2325, -0.037, -0.006, 9.2],
    [0.211, -0.0065, 0.001, 9],
    [0.216, 0.0305, 0.002, 9.2],
    [0.203, -0.052, -0.005, 9.4],
    [0.198, 0.0125, 0.002, 8.8],
    [0.193, -0.028, -0.002, 9.3],
    [0.184, -0.0125, 0, 9.4],
    [0.187, -0.07, -0.004, 9.1],
    [0.176, 0.004, 0.001, 9],
    [0.172, -0.045, -0.004, 9.4],
    [0.166, -0.022, 0, 9.3],
    [0.2085, -0.0365, -0.003, 9.2],
    [0.241, -0.0575, -0.006, 9.1],
    [0.1985, 0.0015, 0.003, 9.2],
    [0.18, 0.0205, 0.001, 9.1],
    [0.2205, -0.076, -0.004, 9.2],
    [0.163, -0.06, -0.002, 9.4],
  ] as const
).map(([x, z, drift, v], i) =>
  drive("t34", line(x + LEAD, z, drift), [[STEEL, v]], i + 40)
);

export const LURKER = drive(
  "tiger",
  [
    [D.x + 0.06, D.z - 0.004],
    [D.x + 0.025, D.z - 0.0008],
    [D.x, D.z],
  ],
  [
    [0, 0],
    [1, 0],
  ],
  3,
  0.0601
);
export const FLANKERS = [
  drive(
    "panzer",
    [
      [D.x + 0.05, D.z - 0.032],
      [D.x - 0.04, D.z - 0.035],
    ],
    [[TIGER, 3.4]],
    7
  ),
  drive(
    "panzer",
    [
      [D.x + 0.078, D.z - 0.054],
      [D.x - 0.03, D.z - 0.052],
    ],
    [[TIGER, 3.8]],
    9
  ),
];

export const PYRE = { x: D.x + 0.0008, z: D.z - 0.0212, yaw: 1.15 };

export const VICTIM = drive(
  "t34",
  [
    [E.x - 0.018, E.z - 0.001],
    [E.x - 0.0015, E.z],
    [E.x + 0.0185, E.z + 0.0008],
  ],
  [
    [HIT, 8.6],
    [STRUCK, 8.4],
    [STRUCK + 1.5, 0],
  ],
  61
);
export const PASSERS = [
  drive(
    "t34",
    [
      [E.x - 0.054, E.z - 0.0105],
      [E.x - 0.02, E.z - 0.0125],
      [E.x + 0.03, E.z - 0.0145],
    ],
    [[HIT, 9.6]],
    63
  ),
  drive(
    "t34",
    [
      [E.x - 0.076, E.z + 0.002],
      [E.x - 0.036, E.z - 0.002],
      [E.x - 0.016, E.z - 0.0085],
      [E.x + 0.03, E.z - 0.0095],
    ],
    [[HIT, 9.9]],
    65
  ),
  drive(
    "t34",
    [
      [E.x - 0.04, E.z - 0.034],
      [E.x + 0.05, E.z - 0.036],
    ],
    [[HIT, 9.2]],
    67
  ),
  drive(
    "t34",
    [
      [E.x - 0.066, E.z - 0.05],
      [E.x + 0.05, E.z - 0.05],
    ],
    [[HIT, 9.7]],
    69
  ),
];

export const COLUMN = Array.from({ length: 7 }, (_, i) =>
  drive(
    "panzer",
    [
      [F.x + 0.03 - i * 0.0185, F.z - 0.001 + 0.0032 * (noise(i * 7.1) - 0.5)],
      [F.x - 0.06 - i * 0.0185, F.z - 0.001],
    ],
    [[IL2, 3.6 + 0.3 * noise(i * 3)]],
    i + 80,
    0.022
  )
);
export const RAID = [
  { z: 0.0015, over: IL2 + 1.95 },
  { z: -0.0125, over: IL2 + 2.35 },
  { z: 0.012, over: IL2 + 2.8 },
  { z: -0.0055, over: IL2 + 4.15 },
  { z: 0.0075, over: IL2 + 4.5 },
].map((p) => ({ ...p, high: 0.022, speed: 0.082 }));
export const BOMBLETS = RAID.slice(0, 3).flatMap(({ z, over, speed }, i) =>
  Array.from({ length: 21 }, (_, k) => {
    const x = -0.128 + k * 0.0056 + 0.002 * noise(k * 3.1 + i);
    return {
      x: F.x + x,
      z: F.z + z * 0.8 + 0.0075 * (noise(k * 5.7 + i * 11) - 0.5),
      at: over + x / speed + 0.12 + 0.06 * noise(k * 9.1 + i),
      plane: i,
    };
  })
);

const LANE = 0.0096;
export const SOVIETS = Array.from({ length: 26 }, (_, i) => {
  const lane = i % 13;
  const wave = Math.floor(i / 13);
  const z = G.z - 0.074 + lane * LANE + 0.0012 * (noise(i * 3.1) - 0.5);
  const x = G.x - 0.015 - wave * 0.034 - 0.03 * noise(i * 5.3 + 2);
  const swerve = 0.0026 * (noise(i * 7.7) - 0.5);
  const v = 7.6 + 2 * noise(i * 2.9);
  return drive(
    "t34",
    [
      [x, z],
      [x + 0.05, z + swerve],
      [x + 0.13, z + swerve * 0.4],
    ],
    [[MELEE, v]],
    i + 100
  );
});
export const GERMANS = Array.from({ length: 13 }, (_, i) => {
  const z = G.z - 0.0692 + i * LANE + 0.0004 * (noise(i * 4.3) - 0.5);
  const x = G.x + 0.008 + 0.046 * noise(i * 6.1 + 1);
  const stop = noise(i * 8.3) > 0.55;
  const v = 3.2 + 1.6 * noise(i * 2.3);
  return drive(
    i === 4 ? "tiger" : "panzer",
    [
      [x, z],
      [x - 0.04, z + 0.0016 * (noise(i) - 0.5)],
      [x - 0.1, z],
    ],
    stop
      ? [
          [MELEE + 1 + noise(i), v],
          [MELEE + 2.6 + noise(i), 0],
        ]
      : [[MELEE, v]],
    i + 140
  );
});
export const WRECKS: {
  model: Model;
  x: number;
  z: number;
  yaw: number;
  smoke: number;
}[] = [
  { model: "t34", x: -0.04, z: -0.088, yaw: 1.2, smoke: 0.26 },
  { model: "panzer", x: 0.058, z: -0.096, yaw: -1.9, smoke: 0.3 },
  { model: "t34", x: 0.012, z: -0.082, yaw: 2.1, smoke: 0.2 },
  { model: "panzer", x: 0.085, z: -0.03, yaw: -1.2, smoke: 0.2 },
];

const around = (from: number, to: number, r0: number, r1: number) =>
  Array.from({ length: 9 }, (_, i): [number, number] => {
    const u = i / 8;
    const a = ((from + (to - from) * u) * Math.PI) / 180;
    const r = r0 + (r1 - r0) * u;
    return [H.x + Math.cos(a) * r, H.z + Math.sin(a) * r];
  });
export const HUNTER = drive(
  "t34",
  around(172, 26, 0.0195, 0.0082),
  [
    [DUEL, 9],
    [DUEL + 2.7, 8.6],
    [DUEL + 3.9, 0],
  ],
  171,
  0.002
);
export const PREY = { x: H.x, z: H.z, yaw: -EAST };

export const EDGE = I.x + 0.004;
export const PLUNGE = drive(
  "t34",
  [
    [EDGE - 0.036, I.z - 0.0018],
    [EDGE - 0.01, I.z - 0.0012],
    [EDGE + 0.02, I.z - 0.001],
  ],
  [
    [DITCH, 9.4],
    [DITCH + 2.05, 8.8],
    [DITCH + 2.5, 3.2],
    [DITCH + 2.85, 0],
  ],
  181,
  0.015
);
export const BRAKER = drive(
  "t34",
  [
    [EDGE - 0.06, I.z - 0.0125],
    [EDGE - 0.02, I.z - 0.0105],
    [EDGE + 0.02, I.z - 0.0085],
  ],
  [
    [DITCH, 9.2],
    [DITCH + 2.3, 9],
    [DITCH + 3.55, 0],
  ],
  183,
  0.0288
);
export const TURNERS = [
  drive(
    "t34",
    [
      [EDGE - 0.075, I.z - 0.026],
      [EDGE - 0.036, I.z - 0.027],
      [EDGE - 0.014, I.z - 0.036],
      [EDGE - 0.011, I.z - 0.07],
    ],
    [[DITCH, 8.6]],
    185,
    0.012
  ),
  drive(
    "t34",
    [
      [EDGE - 0.08, I.z + 0.012],
      [EDGE - 0.036, I.z + 0.011],
      [EDGE - 0.014, I.z + 0.017],
      [EDGE - 0.01, I.z + 0.05],
    ],
    [[DITCH, 8.4]],
    187,
    0.012
  ),
];

export const HULKS: {
  model: Model;
  x: number;
  z: number;
  yaw: number;
  turret: number;
  gun: number;
}[] = [
  { model: "t34", x: 0.0045, z: -0.0125, yaw: 1.1, turret: 0.5, gun: -0.05 },
  { model: "panzer", x: -0.0125, z: -0.024, yaw: -1.7, turret: 0.7, gun: -0.1 },
  { model: "t34", x: 0.024, z: -0.036, yaw: 2.2, turret: -0.6, gun: -0.06 },
  { model: "t34", x: -0.036, z: -0.052, yaw: 1.4, turret: 0.1, gun: -0.04 },
  { model: "panzer", x: 0.054, z: -0.06, yaw: -1.1, turret: -0.3, gun: 0.02 },
];

const patch = (x: number, z: number, rate: number, salt: number) =>
  0.5 +
  0.25 * Math.sin(x * rate + salt) * Math.cos(z * rate * 1.3 - salt) +
  0.25 * Math.sin((x + z) * rate * 0.57 + salt * 2);

export const PLOTS: Plot[] = [
  {
    ...A,
    span: 0.26,
    first: 0.0006,
    crops: (x, z) => {
      const v = z - A.z;
      const near = soft(-0.026, -0.021, 0.05, 0.056, v);
      const far = soft(-0.4, -0.38, -0.17, -0.16, v);
      const wheat =
        soft(-0.16, -0.155, -0.032, -0.028, v) + ramp(0.06, 0.066, v);
      return [
        Math.min(1, wheat + (1 - ramp(-0.42, -0.4, v))),
        Math.max(near, far * ramp(0.2, 0.5, patch(x, z, 4, 1))),
      ];
    },
    lanes: [...ROW, ...REAR].map((d) => ({
      ...laneOf(d, -40, 0),
      at: (t: number) => {
        const [x, z, yaw] = d.route.at(0);
        return [x + t * 0.004, z, yaw] as const;
      },
    })),
  },
  {
    ...B,
    span: 0.2,
    first: 0.0006,
    crops: (_x, z) => [
      1 - soft(-0.075, -0.07, 0.026, 0.03, z - B.z) * 0.999,
      0,
    ],
    holes: holesAt(3, B.x + 0.02, B.z, 0.12, 5),
  },
  {
    ...C,
    span: 0.3,
    first: 0.0007,
    crops: (x, z) => {
      const v = z - C.z;
      const sun = ramp(0.026, 0.03, v) * (1 - ramp(0.16, 0.17, v));
      const track =
        soft(-0.0062, -0.0052, 0.0032, 0.0042, v) +
        soft(0.0098, 0.0106, 0.0166, 0.0174, v);
      return [(1 - sun) * (1 - track), sun * (x > -1 ? 1 : 0)];
    },
    lanes: CHARGE.map((d) => laneOf(d, STEEL - 9, TIGER + 1)),
  },
  {
    ...D,
    span: 0.2,
    first: 0.0005,
    crops: (x, z) => {
      const u = x - D.x;
      const v = z - D.z;
      const sun = 1 - ramp(0.13, 0.15, Math.hypot(u, v));
      const edge = 0.0006 * Math.sin(u * 900) + 0.0004 * Math.sin(u * 2300);
      const clear =
        soft(-0.0135, -0.011, 0.0068, 0.0082, u) *
        soft(-0.0042, -0.0032, 0.0036, 0.0044, v + edge);
      const lens = 1 - ramp(0.0026, 0.0032, Math.hypot(u + 0.009, v - 0.0072));
      const scorched =
        1 -
        ramp(0.0036, 0.0046, Math.hypot(x - PYRE.x, z - PYRE.z) + edge * 0.6);
      return [1 - sun, sun * (1 - Math.max(clear, lens, scorched))];
    },
    lanes: [
      {
        ...laneOf(LURKER, -30, 0),
        at: (t) => LURKER.route.at(0.0601 + t * 0.002),
      },
      ...FLANKERS.map((d) => laneOf(d, TIGER - 14, HIT)),
      {
        from: 0,
        to: 12,
        half: 0.0012,
        track: 0.0005,
        at: (t) => [
          PYRE.x - Math.sin(PYRE.yaw) * (12 - t) * 0.003,
          PYRE.z - Math.cos(PYRE.yaw) * (12 - t) * 0.003,
          PYRE.yaw,
        ],
      },
    ],
  },
  {
    ...E,
    span: 0.2,
    first: 0.0005,
    crops: (x, z) => {
      const v = z - E.z;
      const sun = 1 - ramp(-0.058, -0.052, v);
      const strip = soft(-0.0048, -0.0036, 0.0082, 0.0094, v);
      return [
        (1 - sun) * (1 - strip),
        sun * ramp(0.3, 0.45, patch(x, z, 5, 3)),
      ];
    },
    lanes: [VICTIM, ...PASSERS].map((d) => laneOf(d, HIT - 9, IL2)),
    holes: holesAt(
      11,
      E.x,
      E.z + 0.012,
      0.09,
      7,
      (x, z) => z > 0.008 || x > 0.02
    ),
  },
  {
    ...F,
    span: 0.24,
    first: 0.0006,
    crops: (_x, z) => {
      const v = z - F.z;
      const road = soft(-0.0058, -0.0045, 0.003, 0.0044, v);
      const sun = ramp(0.0075, 0.0095, v) * (1 - ramp(0.09, 0.1, v));
      return [
        (1 - road) * (1 - ramp(0.0045, 0.0062, v) * (1 - ramp(0.1, 0.11, v))),
        sun,
      ];
    },
    lanes: COLUMN.map((d) => laneOf(d, IL2 - 25, MELEE)),
  },
  {
    ...G,
    span: 0.36,
    first: 0.0012,
    crops: (x, z) => {
      const sun =
        ramp(0.62, 0.72, patch(x, z, 21, 2)) *
        ramp(0.06, 0.075, Math.hypot(x - G.x, z - G.z)) *
        0.98;
      return [1 - sun, sun];
    },
    lanes: [...SOVIETS, ...GERMANS].map((d) => laneOf(d, MELEE - 10, DUEL)),
    holes: holesAt(23, G.x, G.z, 0.16, 30, () => true, 0.62),
  },
  {
    ...H,
    span: 0.16,
    first: 0.0005,
    crops: (x, z) => {
      const r = Math.hypot(x - H.x, z - H.z);
      const sun = ramp(0.034, 0.04, r) * ramp(0.4, 0.55, patch(x, z, 17, 4));
      const open = ramp(
        0.0265,
        0.0295,
        r + 0.0012 * Math.sin(x * 700 + z * 430)
      );
      return [(1 - sun) * open, sun];
    },
    lanes: [
      laneOf(HUNTER, DUEL - 5, KILL),
      {
        from: 0,
        to: 20,
        half: 0.00142,
        track: 0.0007,
        at: (t) => [H.x + 0.06 - t * 0.003, H.z + 0.0004 * Math.sin(t), -EAST],
      },
    ],
    holes: holesAt(31, H.x, H.z - 0.02, 0.05, 6, (_x, z) => z < -0.006),
  },
  {
    ...I,
    span: 0.18,
    first: 0.00045,
    crops: (x) => [1 - soft(-0.0075, -0.005, 0.0125, 0.015, x - EDGE), 0],
    ditch: {
      from: [EDGE + 0.0031, I.z - 0.09],
      to: [EDGE + 0.0031, I.z + 0.06],
      deep: 0.0026,
      wide: 0.0072,
    },
    lanes: [PLUNGE, BRAKER, ...TURNERS].map((d) => laneOf(d, DITCH - 8, STORM)),
  },
  {
    ...J,
    span: 0.16,
    first: 0.0005,
    crops: (x, z) => {
      const worn =
        1 - ramp(0.006, 0.0125, Math.hypot(x - J.x, (z - J.z) * 0.6));
      return [(1 - worn) * ramp(0.25, 0.4, patch(x, z, 60, 5)), 0];
    },
    lanes: HULKS.map((h) => ({
      from: 0,
      to: 12,
      half: 0.0012,
      track: 0.0005,
      at: (t: number) =>
        [
          J.x + h.x - Math.sin(h.yaw) * (12 - t) * 0.003,
          J.z + h.z - Math.cos(h.yaw) * (12 - t) * 0.003,
          h.yaw,
        ] as const,
    })),
    holes: holesAt(
      41,
      J.x,
      J.z - 0.03,
      0.09,
      13,
      (x, z) => Math.hypot(x, z + 0.03) > 0.02
    ),
  },
  {
    ...K,
    span: 0.26,
    first: 0.0006,
    crops: (x, z) => {
      const v = z - K.z;
      const u = x - K.x;
      const path = 1 - ramp(0.0016, 0.0024, Math.abs(u + 0.004));
      const yard = 1 - ramp(0.034, 0.038, Math.hypot(u - 0.0, v + 0.112));
      const sun = ramp(-0.012, -0.008, v) * (1 - ramp(0.1, 0.11, v));
      const wheat = 1 - ramp(-0.018, -0.014, v) + ramp(0.12, 0.13, v);
      const open = (1 - path) * (1 - yard);
      return [Math.min(1, wheat) * open, sun * open];
    },
  },
];

export const FLOORS = PLOTS.map(layOf);

const INDEX: Record<number, number> = {
  [DAWN]: 0,
  [WATCH]: 0,
  [SALVO]: 1,
  [STEEL]: 2,
  [RIDE]: 2,
  [TIGER]: 3,
  [HIT]: 4,
  [IL2]: 5,
  [MELEE]: 6,
  [DUEL]: 7,
  [DITCH]: 8,
  [STORM]: 9,
  [TODAY]: 10,
};

type Mark = readonly [at: number, x: number, h: number, z: number];

const keysOf = (at: number, marks: readonly Mark[]) => {
  const k = INDEX[at]!;
  const plot = PLOTS[k]!;
  return marks.map(([t, x, h, z]): [number, number, number, number] => [
    t,
    plot.x + x * M,
    FLOORS[k]!(plot.x + x * M, plot.z + z * M) + h * M,
    plot.z + z * M,
  ]);
};

const shot = (
  at: number,
  eye: readonly Mark[],
  look: readonly Mark[],
  fov: [number, number][],
  rest: Partial<Shot> = {}
): Shot => ({
  at,
  eye: keysOf(at, eye),
  look: keysOf(at, look),
  fov,
  near: 0.0003,
  ...rest,
});

const spot = (at: number, x: number, h: number, z: number) => {
  const [, fx, fy, fz] = keysOf(at, [[at, x, h, z]])[0]!;
  return new Vector3(fx, fy, fz);
};

const chase = CHARGE[1]!;
const rideKeys = (side: readonly [number, number, number][]) =>
  side.map(([t, along, off]): Mark => {
    const [x, z] = chase.route.at(rolled(chase, t));
    return [t, (x - C.x) / M + along, 0, (z - C.z) / M + off];
  });
const lifted = (marks: Mark[], h: readonly number[]) =>
  marks.map(([t, x, , z], i): Mark => [t, x, h[i]!, z]);

const hunted = (t: number, back: number, wide: number, h: number): Mark => {
  const [x, z, yaw] = HUNTER.route.at(rolled(HUNTER, t));
  return [
    t,
    (x - H.x) / M - Math.sin(yaw) * back + Math.cos(yaw) * wide,
    h,
    (z - H.z) / M - Math.cos(yaw) * back - Math.sin(yaw) * wide,
  ];
};

const between = (t: number, share: number, h: number): Mark => {
  const [x, z] = HUNTER.route.at(rolled(HUNTER, t));
  return [t, ((x - H.x) / M) * (1 - share), h, ((z - H.z) / M) * (1 - share)];
};

export const shots: Shot[] = [
  shot(
    DAWN,
    [
      [DAWN, -6, 1.18, 13],
      [1.9, -4.5, 1.5, 11.4],
      [4.3, -1.5, 4.3, 9],
      [WATCH, -0.6, 4.7, 8.4],
    ],
    [
      [DAWN, -12, 1.55, 0],
      [1.9, -9, 1.7, -8],
      [4.3, -5, 1.6, -43],
      [WATCH, -4, 1.6, -43],
    ],
    [
      [0, 44],
      [WATCH, 40],
    ],
    {
      name: { en: "Dawn among the sunflowers", es: "Amanecer entre girasoles" },
      tall: 1,
    }
  ),
  shot(
    WATCH,
    [
      [WATCH, 1.35, 3.05, -40.5],
      [SALVO, 1.75, 2.92, -40.8],
    ],
    [
      [WATCH, 2.7, 2.62, -42.9],
      [SALVO, 2.65, 2.56, -42.9],
    ],
    [[0, 34]],
    {
      name: { en: "The commander watches", es: "El comandante observa" },
      focus: spot(WATCH, 2.05, 2.45, -42.7),
      near: 0.0002,
      orbit: { zoom: [0.5, 2], pan: 0.2 },
    }
  ),
  shot(
    SALVO,
    [
      [SALVO, 4, 1.9, 10.8],
      [STEEL, 6.5, 2.3, 12.4],
    ],
    [
      [SALVO, 0.4, 4.1, -6],
      [STEEL, 3.4, 5.6, -7],
    ],
    [[0, 50]],
    {
      name: { en: "Rocket salvo", es: "Salva de cohetes" },
      focus: spot(SALVO, 0.4, 3.6, 0),
      tall: 1.2,
    }
  ),
  shot(
    STEEL,
    [
      [STEEL, 9, 2.6, 21],
      [RIDE, 8, 2.8, 21.6],
    ],
    [
      [STEEL, -28, -0.9, 5],
      [17.2, -16, -0.3, 3],
      [RIDE, 1, 0, -7],
    ],
    [
      [STEEL, 36],
      [RIDE, 44],
    ],
    { name: { en: "Steel! Steel! Steel!", es: "¡Acero! ¡Acero! ¡Acero!" } }
  ),
  shot(
    RIDE,
    lifted(
      rideKeys([
        [RIDE, 4.4, 8.4],
        [22.4, 1.2, 7.4],
        [TIGER, -3.6, 7.8],
      ]),
      [1.7, 1.9, 2.5]
    ),
    lifted(
      rideKeys([
        [RIDE, 0.2, 0],
        [22.4, -0.3, 0],
        [TIGER, 0.6, 0],
      ]),
      [1.35, 1.4, 1.35]
    ),
    [[0, 50]],
    {
      name: { en: "Riding the T-34", es: "Sobre el T-34" },
      orbit: { zoom: [0.6, 2.2], pan: 0.3 },
    }
  ),
  shot(
    TIGER,
    [
      [TIGER, -9.6, 2.75, 7.7],
      [HIT, -8.4, 2.55, 6.8],
    ],
    [
      [TIGER, -1.5, 1.4, -0.3],
      [HIT, -1.8, 1.45, -0.5],
    ],
    [[0, 44]],
    { name: { en: "The Tiger waits", es: "El Tiger espera" } }
  ),
  shot(
    HIT,
    [
      [HIT, 7.5, 2.1, 13.2],
      [32, 6, 2.2, 12.4],
      [IL2, 4.6, 2.5, 12.8],
    ],
    [
      [HIT, -10, 1.3, -1],
      [STRUCK, -2.6, 1.3, -0.4],
      [32.4, 0.6, 1.3, 0.4],
      [IL2, 0.8, 1.6, 0.2],
    ],
    [[0, 42]],
    { name: { en: "A T-34 is hit", es: "Un T-34 alcanzado" } }
  ),
  shot(
    IL2,
    [
      [IL2, 19, 2.3, 9.4],
      [MELEE, 20.5, 2.6, 10],
    ],
    [
      [IL2, -40, 8, -2],
      [37, -24, 6.6, -1],
      [MELEE, -22, 5.2, -2],
    ],
    [[0, 44]],
    { name: { en: "Sturmoviks at low level", es: "Shturmovik a baja altura" } }
  ),
  shot(
    MELEE,
    [
      [MELEE, -12, 18, 51],
      [DUEL, 7, 14.5, 44],
    ],
    [
      [MELEE, -3, 0, 0],
      [DUEL, 2, 0, -1],
    ],
    [[0, 40]],
    {
      name: { en: "The two sides collide", es: "Los dos bandos chocan" },
      near: 0.002,
      tall: 0.85,
    }
  ),
  shot(
    DUEL,
    [
      hunted(DUEL, 9.6, -4.4, 3.4),
      hunted(DUEL + 1.4, 9.2, -4.4, 3.3),
      hunted(DUEL + 2.8, 8.8, -4, 3.2),
      hunted(DUEL + 3.95, 8.6, -3.6, 3.1),
      hunted(DITCH - 0.01, 8.1, -3.4, 3.15),
    ],
    [
      between(DUEL, 0.42, 1.3),
      between(DUEL + 1.4, 0.42, 1.3),
      between(DUEL + 2.8, 0.5, 1.3),
      between(DUEL + 3.95, 0.58, 1.4),
      between(DITCH - 0.01, 0.68, 1.7),
    ],
    [
      [DUEL, 46],
      [KILL - 1.2, 42],
      [KILL, 38],
    ],
    {
      name: { en: "Point-blank duel", es: "Duelo a quemarropa" },
      tall: 1.6,
      orbit: { zoom: [0.5, 2.2], pan: 0.3 },
    }
  ),
  shot(
    DITCH,
    [
      [DITCH, 13.6, 1.5, 10.8],
      [STORM, 12.8, 1.6, 9.6],
    ],
    [
      [DITCH, -8, 1.1, -3],
      [DITCH + 1.9, 2.4, 0.6, -1.6],
      [DITCH + 2.8, 5.2, 0.1, -1.4],
      [STORM, 5.6, 0.2, -1.4],
    ],
    [[0, 46]],
    { name: { en: "The anti-tank ditch", es: "La zanja antitanque" } }
  ),
  shot(
    STORM,
    [
      [STORM, 1.45, 1.6, 2.7],
      [TODAY, 1.1, 1.58, 2.2],
    ],
    [
      [STORM, 0.32, 1.36, 0],
      [TODAY, 0.26, 1.38, 0],
    ],
    [[0, 40]],
    {
      name: { en: "Rain in the afternoon", es: "Lluvia por la tarde" },
      near: 0.0002,
      orbit: { zoom: [0.5, 2], pan: 0.2 },
    }
  ),
  shot(
    TODAY,
    [
      [TODAY, 4.5, 2.1, 27],
      [67.5, 0.6, 3, 20],
      [END, -2.4, 3.9, 14.5],
    ],
    [
      [TODAY, 1.5, 24, -112],
      [END, 0, 25, -112],
    ],
    [[0, 42]],
    {
      name: { en: "Prokhorovka today", es: "Projorovka hoy" },
      near: 0.0005,
      tall: 1.1,
    }
  ),
];

export const plotOf = (at: number) => INDEX[at] ?? 0;
