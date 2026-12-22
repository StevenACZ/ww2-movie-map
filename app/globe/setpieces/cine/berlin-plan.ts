import { Vector3 } from "three";
import type { Mood } from "./env";
import type { Key, Shot } from "./shots";

export const DECK = 6;
export const STREET = 12;
export const TOWER = 18;
export const RAID = 23.5;
export const BAY = 31;
export const HURT = 36;
export const BLAZE = 41.5;
export const SNAP = 44.9;
export const REFUGE = 49;
export const ASHES = 55;
export const TODAY = 62;
export const END = 72;

type Triple = [number, number, number];

export function pan(from: number, to: number, a: Triple, b: Triple): Key[] {
  return [
    [from, ...a],
    [to, ...b],
  ];
}

const night = {
  azimuth: 250,
  elevation: 28,
  sun: 0x6f86b5,
  zenith: 0x070b16,
  horizon: 0x1a2030,
  ground: 0x181b22,
};

export const MOODS: Mood[] = [
  {
    azimuth: 252,
    elevation: 3,
    sun: 0xff9a62,
    sunPower: 0.9,
    zenith: 0x1a2c52,
    horizon: 0x8a7382,
    ground: 0x343640,
    haze: 0.5,
    hazeHeight: 0.2,
  },
  {
    azimuth: 238,
    elevation: 8,
    sun: 0xffb48c,
    sunPower: 0.85,
    zenith: 0x182a56,
    horizon: 0x7c7690,
    ground: 0x2f3650,
    haze: 0.16,
    hazeHeight: 1,
  },
  { ...night, sunPower: 0.55, haze: 0.9, hazeHeight: 0.2 },
  { ...night, sunPower: 0.4, haze: 0.5, hazeHeight: 0.3 },
  { ...night, sunPower: 0.25, haze: 0.05, hazeHeight: 1 },
  { ...night, sunPower: 0.25, haze: 0.05, hazeHeight: 1 },
  { ...night, sunPower: 0.25, haze: 0.05, hazeHeight: 1 },
  {
    ...night,
    sunPower: 0.3,
    zenith: 0x1c0f0d,
    horizon: 0x7a3316,
    ground: 0x2a1610,
    haze: 2.2,
    hazeHeight: 0.16,
  },
  { ...night, sunPower: 0, haze: 0, hazeHeight: 1 },
  {
    azimuth: 205,
    elevation: 12,
    sun: 0xe8c9a6,
    sunPower: 2.5,
    zenith: 0x74777b,
    horizon: 0xb3a697,
    ground: 0x5a544c,
    haze: 2.9,
    hazeHeight: 0.12,
  },
  {
    azimuth: 250,
    elevation: 5,
    sun: 0xffa878,
    sunPower: 0.8,
    zenith: 0x16284e,
    horizon: 0x77738a,
    ground: 0x343844,
    haze: 0.45,
    hazeHeight: 0.4,
  },
];

export const EXPOSURE = [
  1.5, 1.5, 1.85, 1.6, 1.36, 1.5, 1.4, 1.5, 1.4, 1.75, 1.75,
];

export const shots: Shot[] = [
  { at: 0, eye: [], look: [], fov: [[0, 36]], near: 0.0005, tall: 0.86 },
  { at: DECK, eye: [], look: [], fov: [[0, 42]], near: 0.001, tall: 0.8 },
  {
    at: STREET,
    orbit: { yaw: [-0.4, 0.75], zoom: [0.25, 1.2] },
    eye: pan(STREET, TOWER, [0.0052, 0.0016, 0.046], [0.0034, 0.0022, 0.0405]),
    look: pan(STREET, TOWER, [-0.0016, 0.0072, 0], [-0.0022, 0.013, -0.03]),
    follow: pan(
      STREET,
      TOWER,
      [-0.0002, 0.0046, 0.02],
      [-0.0006, 0.017, -0.05]
    ),
    fov: [
      [STREET, 48],
      [TOWER, 46],
    ],
    near: 0.0004,
    tall: 0.86,
  },
  {
    at: TOWER,
    eye: pan(TOWER, RAID, [0.0168, 0.0412, 0.0152], [0.0182, 0.0408, 0.0128]),
    look: pan(TOWER, RAID, [0.0278, 0.0434, 0.0258], [0.029, 0.0452, 0.027]),
    fov: [
      [TOWER, 54],
      [RAID, 58],
    ],
    near: 0.0004,
    tall: 0.85,
  },
  { at: RAID, eye: [], look: [], fov: [[0, 46]], near: 0.002, tall: 0.85 },
  { at: BAY, eye: [], look: [], fov: [[0, 50]], near: 0.0006, tall: 0.85 },
  { at: HURT, eye: [], look: [], fov: [[0, 42]], near: 0.001, tall: 0.85 },
  {
    at: BLAZE,
    orbit: {
      at: new Vector3(0, 0.014, 0.004),
      yaw: [-0.32, 0.2],
      zoom: [0.3, 1],
    },
    eye: pan(BLAZE, REFUGE, [0.0046, 0.0018, 0.05], [0.0022, 0.0026, 0.043]),
    look: pan(
      BLAZE,
      REFUGE,
      [-0.0012, 0.0165, -0.03],
      [-0.0016, 0.0335, -0.06]
    ),
    follow: pan(BLAZE, REFUGE, [-0.0002, 0.02, -0.06], [0, 0.031, -0.09]),
    fov: [
      [BLAZE, 50],
      [SNAP - 0.4, 37],
      [REFUGE, 34],
    ],
    near: 0.0004,
    tall: 0.84,
  },
  {
    at: REFUGE,
    orbit: {
      yaw: [-0.22, 0.7],
      pitch: [-0.14, 0.26],
      zoom: [0.4, 1.05],
      pan: 0.15,
    },
    eye: pan(
      REFUGE,
      ASHES,
      [0.0004, 0.00155, 0.0058],
      [0.0002, 0.0014, 0.0043]
    ),
    look: pan(
      REFUGE,
      ASHES,
      [-0.0006, 0.001, -0.004],
      [-0.0012, 0.0009, -0.002]
    ),
    follow: pan(
      REFUGE,
      ASHES,
      [-0.0014, 0.00095, 0.002],
      [-0.0017, 0.0009, 0.0014]
    ),
    fov: [
      [REFUGE, 56],
      [ASHES, 48],
    ],
    near: 0.0002,
    tall: 0.84,
  },
  {
    at: ASHES,
    orbit: { yaw: [-1.6, 0.5], zoom: [0.25, 1.1] },
    eye: [],
    look: [],
    fov: [[0, 44]],
    near: 0.0004,
    tall: 1.12,
  },
  {
    at: TODAY,
    eye: pan(TODAY, END, [0.052, 0.0017, 0.088], [0.046, 0.0024, 0.079]),
    look: pan(TODAY, END, [-0.002, 0.03, 0], [-0.003, 0.0345, 0]),
    follow: pan(TODAY, END, [0.004, 0.034, 0], [0.003, 0.037, 0]),
    fov: [
      [TODAY, 56],
      [END, 53],
    ],
    near: 0.0005,
    tall: 0.86,
  },
];
