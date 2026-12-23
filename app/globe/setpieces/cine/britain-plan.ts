import type { Mood } from "./env";
import type { Leg } from "./planes";
import type { Key, Shot } from "./shots";

export const OPS = 6;
export const SCRAMBLE = 12;
export const TAKEOFF = 18;
export const CLIMB = 23;
export const ATTACK = 26;
export const HEADON = 33;
export const CHASE = 39.5;
export const LONDON = 45.5;
export const RAM = 51;
export const EVENING = 58;
export const TODAY = 62.2;
export const END = 67;

type Triple = [number, number, number];

export function pan(from: number, to: number, a: Triple, b: Triple): Key[] {
  return [
    [from, ...a],
    [to, ...b],
  ];
}

export function course(
  at: number,
  [x, y, z]: Triple,
  yaw: number,
  speed: number,
  legs: readonly [span: number, turn: number, climb: number][]
): Leg[] {
  const keys: Leg[] = [[at, x, y, z]];
  const step = 0.05;
  let t = at;
  let since = 0;
  let turn = 0;
  let rise = legs[0]?.[2] ?? 0;
  for (const [span, rate, climb] of legs)
    for (let u = 0; u < span - 1e-6; u += step) {
      turn += (rate - turn) * 0.09;
      rise += (climb - rise) * 0.07;
      yaw += turn * step;
      x += Math.sin(yaw) * Math.cos(rise) * speed * step;
      z += Math.cos(yaw) * Math.cos(rise) * speed * step;
      y += Math.sin(rise) * speed * step;
      t += step;
      if (++since % 6 === 0) keys.push([t, x, y, z]);
    }
  return keys;
}

const day = {
  azimuth: 150,
  elevation: 40,
  sun: 0xfff0dc,
  sunPower: 3,
  zenith: 0x3a69a8,
  horizon: 0xb0c6da,
  ground: 0x565c48,
  haze: 0.05,
  hazeHeight: 1,
};

const aloft = {
  ...day,
  zenith: 0x2f61a6,
  horizon: 0xb4cbe0,
  ground: 0x6b7466,
  haze: 0.035,
  hazeHeight: 1.6,
};

export const MOODS: Mood[] = [
  { ...day, azimuth: 35, elevation: 30, haze: 0.07 },
  {
    ...day,
    sunPower: 0,
    zenith: 0x1a2026,
    horizon: 0x22272b,
    ground: 0x16171a,
    haze: 0,
  },
  { ...day, azimuth: 118, elevation: 34, sunPower: 3.1 },
  { ...day, azimuth: 118, elevation: 34, sunPower: 3.1 },
  { ...aloft, azimuth: 118, elevation: 42 },
  { ...aloft, azimuth: 40, elevation: 38 },
  { ...aloft, azimuth: 52, elevation: 34 },
  { ...aloft, azimuth: 70, elevation: 36 },
  { ...day, azimuth: 148, elevation: 42, haze: 0.06 },
  { ...day, azimuth: 118, elevation: 46, haze: 0.045, hazeHeight: 1.4 },
  {
    ...day,
    azimuth: 338,
    elevation: 9,
    sun: 0xffb877,
    sunPower: 2.3,
    zenith: 0x3a5580,
    horizon: 0xd2b196,
    haze: 0.12,
  },
  {
    ...day,
    azimuth: 70,
    elevation: 24,
    sun: 0xffe2bd,
    sunPower: 2.9,
    zenith: 0x4476b0,
    horizon: 0xc3d0da,
    haze: 0.05,
  },
];

export const EXPOSURE = [
  1.45, 1.8, 1.5, 1.5, 1.45, 1.45, 1.45, 1.45, 1.4, 1.5, 1.6, 1.45,
];

const free = (at: number, fov: number, near: number, tall: number): Shot => ({
  at,
  eye: [],
  look: [],
  fov: [[0, fov]],
  near,
  tall,
});

export const shots: Shot[] = [
  {
    at: 0,
    eye: [
      [0, -0.62, 0.028, -0.42],
      [3, -0.34, 0.1, -0.25],
      [OPS, -0.03, 0.168, -0.06],
    ],
    look: [
      [0, 0.1, 0.075, 0.1],
      [3, 0.2, 0.13, 0.18],
      [OPS, 0.27, 0.155, 0.225],
    ],
    follow: [
      [0, 0.1, 0.09, 0.13],
      [OPS, 0.24, 0.158, 0.22],
    ],
    fov: [
      [0, 42],
      [OPS, 38],
    ],
    near: 0.002,
    tall: 0.8,
  },
  {
    at: OPS,
    orbit: { yaw: 0.45, pitch: [0.05, 0.6], zoom: [0.5, 1], pan: 0.15 },
    eye: pan(OPS, SCRAMBLE, [0.0008, 0.0031, 0.0049], [0.0021, 0.0022, 0.0031]),
    look: pan(
      OPS,
      SCRAMBLE,
      [0.0003, 0.0013, -0.0012],
      [0.0007, 0.00085, -0.0009]
    ),
    follow: pan(
      OPS,
      SCRAMBLE,
      [0.0012, 0.0011, -0.0006],
      [0.0011, 0.0009, -0.0006]
    ),
    fov: [
      [OPS, 52],
      [SCRAMBLE, 44],
    ],
    near: 0.0002,
    tall: 0.86,
  },
  free(SCRAMBLE, 44, 0.0003, 0.84),
  {
    at: TAKEOFF,
    eye: [],
    look: [],
    fov: [
      [TAKEOFF, 23],
      [TAKEOFF + 1, 40],
      [CLIMB, 38],
    ],
    near: 0.0004,
    tall: 0.86,
  },
  free(CLIMB, 42, 0.001, 0.84),
  free(ATTACK, 46, 0.001, 0.84),
  free(HEADON, 46, 0.0008, 0.84),
  free(CHASE, 44, 0.001, 0.84),
  {
    at: LONDON,
    orbit: { yaw: 0.4, pitch: [-0.45, 0.2], zoom: [0.5, 1], pan: 0.15 },
    eye: pan(LONDON, RAM, [0.0662, 0.0062, 0.2545], [0.0668, 0.0064, 0.2522]),
    look: [
      [LONDON, 0.05, 0.037, 0],
      [LONDON + 2, 0.052, 0.052, 0],
      [RAM, 0.064, 0.098, 0],
    ],
    follow: [
      [LONDON, 0.112, 0.06, 0],
      [RAM, 0.112, 0.1, 0],
    ],
    fov: [
      [LONDON, 52],
      [RAM, 56],
    ],
    near: 0.0004,
    tall: 0.9,
  },
  free(RAM, 44, 0.001, 0.86),
  free(EVENING, 44, 0.0003, 0.86),
  free(TODAY, 46, 0.0004, 0.9),
];
