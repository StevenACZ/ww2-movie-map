import type { Mood } from "./env";
import type { Leg } from "./planes";
import type { Key, Shot } from "./shots";
import { noise, ramp } from "./shots";
import { STRIP, SUMMIT, world } from "./iwo-island";

export { STONE } from "./iwo-island";

export const FLEET = 0;
export const WAVE = 6;
export const STRAFE = 11.5;
export const ABOARD = 16;
export const ASHORE = 21;
export const ASH = 27.2;
export const CAVE = 32.8;
export const FIRE = 38.8;
export const TUNNEL = 44.8;
export const FIRST = 50;
export const PHOTO = 55.5;
export const BOMBER = 62.7;
export const TODAY = 67.7;
export const END = 75;

export const SHUTTER = 59.4;
export const VOLLEY = 35.6;
export const TOUCHDOWN = 65.2;

export type Triple = [number, number, number];

export function at(u: number, d: number, y = 0): Triple {
  const [x, z] = world(u, d);
  return [x, y, z];
}

function pan(from: number, to: number, a: Triple, b: Triple): Key[] {
  return [
    [from, ...a],
    [to, ...b],
  ];
}

const MORNING: Mood = {
  azimuth: 116,
  elevation: 25,
  sun: 0xffe6c4,
  sunPower: 4,
  zenith: 0x3a68a4,
  horizon: 0xb8c8d2,
  ground: 0x35332e,
  haze: 0.045,
  hazeHeight: 0.6,
};

const SHORE: Mood = { ...MORNING, haze: 0.07, horizon: 0xbcc6c8 };

const SMOKED: Mood = {
  ...MORNING,
  azimuth: 128,
  elevation: 33,
  sun: 0xffe2bc,
  sunPower: 3.3,
  zenith: 0x5a7694,
  horizon: 0xb6b4aa,
  haze: 0.16,
  hazeHeight: 0.3,
};

const UNDER: Mood = {
  azimuth: 120,
  elevation: 60,
  sun: 0x000000,
  sunPower: 0,
  zenith: 0x0b0a09,
  horizon: 0x0d0a08,
  ground: 0x080605,
  haze: 0,
  hazeHeight: 1,
};

const FORENOON: Mood = {
  ...MORNING,
  azimuth: 146,
  elevation: 46,
  sun: 0xfff0d6,
  sunPower: 4.1,
  haze: 0.032,
  hazeHeight: 0.7,
};

const MIDDAY: Mood = {
  ...MORNING,
  azimuth: 196,
  elevation: 50,
  sun: 0xffedd2,
  sunPower: 4,
  haze: 0.036,
  horizon: 0xbecbd2,
};

const MARCH: Mood = {
  ...MORNING,
  azimuth: 128,
  elevation: 40,
  sun: 0xffe8c8,
  sunPower: 3.8,
  haze: 0.05,
};

const NOW: Mood = {
  ...MORNING,
  azimuth: 176,
  elevation: 38,
  sun: 0xfff0d8,
  sunPower: 3.7,
  zenith: 0x2f69b0,
  horizon: 0xbccfdb,
  ground: 0x33402a,
  haze: 0.028,
  hazeHeight: 0.9,
};

export const MOODS = [
  MORNING,
  MORNING,
  SHORE,
  SHORE,
  SHORE,
  SHORE,
  SMOKED,
  { ...SMOKED, azimuth: 112, elevation: 30 },
  UNDER,
  FORENOON,
  MIDDAY,
  MARCH,
  NOW,
];

export const COVER = [
  0.2, 0.2, 0.2, 0.2, 0.18, 0.18, 0.2, 0.24, 0, 0.16, 0.2, 0.5, 0.2,
];

export const shots: Shot[] = [
  {
    at: FLEET,
    eye: pan(FLEET, WAVE, at(0.17, 2.49, 0.0045), at(0.155, 2.47, 0.03)),
    look: pan(FLEET, WAVE, at(0.105, 2.2, 0.022), at(0.082, 2.18, 0.028)),
    fov: [
      [FLEET, 41],
      [WAVE, 38],
    ],
    near: 0.002,
    tall: 1.05,
  },
  {
    at: WAVE,
    eye: pan(WAVE, STRAFE, at(0.118, 0.66, 0.0105), at(0.08, 0.606, 0.0175)),
    look: pan(WAVE, STRAFE, at(-0.1, 0.46, 0.0075), at(-0.2, 0.4, 0.008)),
    fov: [
      [WAVE, 38],
      [STRAFE, 42],
    ],
    near: 0.001,
    tall: 0.8,
  },
  {
    at: STRAFE,
    eye: pan(STRAFE, ABOARD, at(0.16, 0.09, 0.0042), at(0.164, 0.088, 0.0044)),
    look: pan(STRAFE, ABOARD, at(-0.2, -0.015, 0.026), at(-0.14, 0.012, 0.031)),
    fov: [
      [STRAFE, 34],
      [ABOARD, 46],
    ],
    near: 0.001,
    tall: 0.8,
  },
  { at: ABOARD, eye: [], look: [], fov: [[0, 52]], near: 0.0003, tall: 0.86 },
  {
    at: ASHORE,
    eye: [],
    look: [],
    fov: [
      [ASHORE, 44],
      [ASH, 40],
    ],
    near: 0.0004,
    tall: 0.86,
  },
  {
    at: ASH,
    eye: [],
    look: [],
    fov: [
      [ASH, 38],
      [ASH + 2.4, 38],
      [CAVE, 46],
    ],
    near: 0.0002,
    tall: 0.9,
  },
  { at: CAVE, eye: [], look: [], fov: [[0, 44]], near: 0.0003, tall: 1.05 },
  { at: FIRE, eye: [], look: [], fov: [[0, 46]], near: 0.0004, tall: 0.86 },
  {
    at: TUNNEL,
    eye: pan(
      TUNNEL,
      FIRST,
      [0.00072, 0.00142, 0.00185],
      [0.00068, 0.00128, 0.0027]
    ),
    look: pan(
      TUNNEL,
      FIRST,
      [0.00042, 0.00082, 0.0046],
      [0.0004, 0.00082, 0.00475]
    ),
    fov: [
      [TUNNEL, 50],
      [FIRST, 46],
    ],
    near: 0.0002,
    far: 1,
    tall: 0.82,
  },
  { at: FIRST, eye: [], look: [], fov: [[0, 42]], near: 0.0006, tall: 0.86 },
  { at: PHOTO, eye: [], look: [], fov: [[0, 40]], near: 0.0004, tall: 1.08 },
  {
    at: BOMBER,
    eye: [],
    look: [],
    fov: [
      [BOMBER, 25],
      [TOUCHDOWN, 30],
      [TODAY, 42],
    ],
    near: 0.0006,
    tall: 0.86,
  },
  {
    at: TODAY,
    eye: [],
    look: [],
    fov: [[0, 40]],
    near: 0.0004,
    tall: [
      [TODAY + 2.4, 0.9],
      [END, 1.2],
    ],
  },
];

export const FLAGSHIP = { u: 0.17, d: 2.22, speed: 0.0042 };

export const SALVOS: [at: number, z: number, y: number, guns: number][] = [
  [0.9, 46, 10.6, 3],
  [1.14, 31, 15.4, 2],
  [2.9, -45, 13.2, 2],
  [3.16, -60, 7.6, 3],
  [4.7, 46, 10.6, 3],
  [4.92, 31, 15.4, 2],
];

export const DIVE: Leg[] = [
  [STRAFE - 3.3, ...at(-0.56, 0.0, 0.112)],
  [STRAFE - 2.3, ...at(-0.43, 0.008, 0.079)],
  [STRAFE - 1.3, ...at(-0.3, 0.018, 0.05)],
  [STRAFE - 0.3, ...at(-0.17, 0.032, 0.0285)],
  [STRAFE + 0.7, ...at(-0.04, 0.048, 0.0185)],
  [STRAFE + 1.7, ...at(0.09, 0.066, 0.019)],
  [STRAFE + 2.7, ...at(0.22, 0.09, 0.034)],
  [STRAFE + 3.7, ...at(0.34, 0.12, 0.06)],
  [STRAFE + 4.7, ...at(0.46, 0.15, 0.09)],
];

export const MORTARS: [at: number, u: number, d: number, size: number][] = [
  [TOUCHDOWN + 0.8, -0.15, -0.652, 0.5],
  [TOUCHDOWN + 1.35, 0.055, -0.478, 0.4],
  [TOUCHDOWN + 1.95, -0.09, -0.655, 0.46],
];

export const FLIGHT: [lag: number, side: number, rise: number][] = [
  [0, 0, 0],
  [0.75, -0.022, 0.003],
  [1.6, 0.013, 0.002],
  [2.35, -0.026, 0.006],
];

export const BEACHED = { u: 0, d: -0.0072 };

export function nearing(t: number) {
  const s = ramp(ASHORE - 2.4, ASHORE + 3.1, t);
  return BEACHED.d + 0.043 * (1 - s) ** 1.35;
}

export const GATE = ASHORE + 3.2;

export const NEST = { u: -0.93, d: -0.012, deep: 0.0058 };

export const HITS: [at: number, u: number, d: number, size: number][] = [
  [FIRE + 0.35, -0.04, -0.0165, 0.66],
  [FIRE + 1.15, -0.085, -0.021, 0.7],
  [FIRE + 1.7, -0.021, 0.012, 0.5],
  [FIRE + 2.3, -0.045, -0.0175, 0.7],
  [FIRE + 3.05, -0.024, -0.0235, 0.42],
  [FIRE + 3.6, -0.13, -0.015, 0.9],
  [FIRE + 4.2, -0.036, -0.0185, 0.72],
  [FIRE + 4.9, -0.07, 0.008, 0.6],
  [FIRE + 5.4, -0.03, -0.0125, 0.46],
];

export const THUDS = [TUNNEL + 1.2, TUNNEL + 3.3];

export const PEAKS = {
  first: { u: SUMMIT.u, d: SUMMIT.d },
  second: { u: SUMMIT.u + 0.0012, d: SUMMIT.d + 0.002 },
};

export function rise(t: number) {
  const a = ramp(PHOTO - 0.8, SHUTTER, t);
  const b = ramp(SHUTTER + 0.5, SHUTTER + 2.7, t);
  return ((20 + 32 * a + 33 * b) * Math.PI) / 180;
}

export const GLIDE: Leg[] = [
  [BOMBER - 1, ...at(-0.275, STRIP.d, 0)],
  [BOMBER, ...at(-0.198, STRIP.d, 0)],
  [BOMBER + 1.2, ...at(-0.109, STRIP.d, 0)],
  [TOUCHDOWN - 0.4, ...at(-0.0468, STRIP.d, 0)],
  [TOUCHDOWN, ...at(-0.02, STRIP.d, 0)],
  [TOUCHDOWN + 1.2, ...at(0.052, STRIP.d, 0)],
  [TODAY + 0.5, ...at(0.133, STRIP.d, 0)],
];

export interface Hull {
  kind: "escort" | "cargo" | "lst";
  u: number;
  d: number;
  yaw: number;
  speed: number;
}

export function armada(): Hull[] {
  const list: Hull[] = [];
  const add = (
    kind: Hull["kind"],
    count: number,
    near: number,
    far: number,
    seed: number
  ) => {
    for (let i = 0; i < count; i++) {
      const u = -2.6 + ((i + noise(i * 3.7 + seed) * 0.8) / count) * 6;
      const d = near + noise(i * 5.9 + seed) * (far - near);
      if (Math.abs(u) < 0.42 && d > 1.9 && d < 2.8) continue;
      list.push({
        kind,
        u,
        d,
        yaw: noise(i * 8.3 + seed) < 0.5 ? 0.1 : Math.PI - 0.15,
        speed: kind === "escort" ? 0.005 : 0,
      });
    }
  };
  add("escort", 17, 0.95, 1.8, 1);
  add("lst", 16, 1.25, 2.6, 4);
  add("cargo", 26, 1.9, 5.4, 7);
  for (const [i, [kind, u, d]] of (
    [
      ["escort", -0.16, 1.86],
      ["lst", -0.3, 1.98],
      ["escort", -0.52, 1.7],
      ["cargo", -0.42, 1.55],
      ["lst", 0.02, 1.62],
      ["escort", 0.36, 1.78],
      ["lst", -0.62, 1.95],
    ] as const
  ).entries())
    list.unshift({
      kind,
      u,
      d,
      yaw: i % 3 === 1 ? 0.2 : Math.PI + 0.12,
      speed: kind === "escort" ? 0.005 : 0.002,
    });
  return list;
}
