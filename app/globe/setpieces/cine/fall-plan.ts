import type { Mood } from "./env";
import type { Key, Reins, Shot } from "./shots";

export const SEELOW = 0;
export const RING45 = 6;
export const STREET = 11.5;
export const PAIR = 17.5;
export const CELLAR = 22;
export const SQUARE = 27;
export const STAIRS = 34;
export const BANNER = 38.5;
export const HUSH = 44.5;
export const COLUMN = 50;
export const SOUP = 55.5;
export const WRITING = 60.5;
export const TODAY = 64.5;
export const END = 73;

export const FIRE = 14.9;
export const NEAR_MISS = 19.2;
export const MAIN = 31.2;
export const KITCHEN = { x: -3.4, z: -33 };

const M = 0.001;
const metres = (keys: Key[]): Key[] =>
  keys.map(([at, x, y, z]) => [at, x * M, y * M, z * M]);

interface Take {
  at: number;
  name: { en: string; es: string };
  eye: Key[];
  look: Key[];
  fov: [at: number, value: number][];
  follow?: Key[];
  tall?: Shot["tall"];
  near?: number;
  far?: number;
  orbit?: Reins;
}

const take = ({
  eye,
  look,
  follow,
  near = 0.15,
  far = 6000,
  ...rest
}: Take): Shot => ({
  ...rest,
  eye: metres(eye),
  look: metres(look),
  ...(follow ? { follow: metres(follow) } : {}),
  near: near * M,
  far: far * M,
});

export const shots: Shot[] = [
  take({
    at: SEELOW,
    name: { en: "Seelow Heights, before dawn", es: "Seelow, antes del alba" },
    eye: [
      [0, 1.5, 1.25, 16],
      [6, 0.2, 1.1, 10.5],
    ],
    look: [
      [0, -1, 5.4, -60],
      [6, 1, 5, -60],
    ],
    fov: [
      [0, 40],
      [6, 35],
    ],
    orbit: { yaw: 0.6, pitch: [0.01, 0.5], zoom: [0.5, 1.4], pan: 0.2 },
  }),
  take({
    at: RING45,
    name: { en: "The ring closes", es: "El cerco" },
    eye: [
      [RING45, 900, 285, 1210],
      [STREET, 540, 190, 770],
    ],
    look: [
      [RING45, 190, 10, 240],
      [STREET, 60, 0, 60],
    ],
    fov: [
      [RING45, 40],
      [STREET, 36],
    ],
    near: 1,
    far: 30000,
    orbit: { yaw: 0.9, pitch: [0.08, 0.9], zoom: [0.5, 1.4], pan: 0.3 },
  }),
  take({
    at: STREET,
    name: { en: "House by house", es: "Casa por casa" },
    eye: [
      [STREET, 3.9, 1.25, 12],
      [14.5, 3.4, 1.35, 3.6],
      [PAIR, 2.7, 1.55, -1.6],
    ],
    look: [
      [STREET, -1.6, 2.4, -20],
      [14.5, 1.4, 4.2, -34],
      [PAIR, 4.2, 5.2, -46],
    ],
    fov: [
      [STREET, 46],
      [PAIR, 40],
    ],
    follow: [
      [STREET, -0.9, 2.4, 0],
      [14.5, 0.7, 3.4, -22],
      [PAIR, 3.6, 5, -46],
    ],
    orbit: { yaw: 0.6, pitch: [0.0, 0.7], zoom: [0.5, 1.3], pan: 0.2 },
  }),
  take({
    at: PAIR,
    name: { en: "The boy and the old man", es: "El chico y el viejo" },
    eye: [
      [PAIR, -2.5, 1.72, -72.3],
      [CELLAR, -1.75, 1.6, -72.75],
    ],
    look: [
      [PAIR, 0.3, 1.18, -76.3],
      [CELLAR, 0.22, 1.12, -76.3],
    ],
    fov: [
      [PAIR, 33],
      [CELLAR, 30],
    ],
    orbit: { yaw: 0.7, pitch: [0.05, 0.6], zoom: [0.6, 1.5], pan: 0.15 },
  }),
  take({
    at: CELLAR,
    name: { en: "From the cellar", es: "Desde el sótano" },
    eye: [
      [CELLAR, 1.6, -0.22, 2.2],
      [SQUARE, 0.42, -0.06, 0.45],
    ],
    look: [
      [CELLAR, -0.5, -0.4, -1.7],
      [SQUARE, -0.04, 0.14, -2.6],
    ],
    fov: [
      [CELLAR, 46],
      [SQUARE, 42],
    ],
    near: 0.08,
    orbit: {
      yaw: [-0.35, 0.35],
      pitch: [-0.15, -0.05],
      zoom: [0.6, 1.05],
      pan: 0.03,
    },
  }),
  take({
    at: SQUARE,
    name: { en: "Across the open square", es: "La plaza abierta" },
    eye: [
      [SQUARE, -17, 2.0, 146],
      [STAIRS, -8, 2.7, 124],
    ],
    look: [
      [SQUARE, 1, 12, 20],
      [STAIRS, 4, 15.5, 5],
    ],
    fov: [
      [SQUARE, 44],
      [STAIRS, 43],
    ],
    orbit: { yaw: 0.7, pitch: [0.0, 0.6], zoom: [0.4, 1.4], pan: 0.25 },
  }),
  take({
    at: STAIRS,
    name: { en: "The steps", es: "La escalinata" },
    eye: [
      [STAIRS, 6.5, 1.8, 45],
      [BANNER, 4.4, 5.6, 32],
    ],
    look: [
      [STAIRS, -1, 7.6, 10],
      [BANNER, -0.6, 10.4, 4],
    ],
    fov: [
      [STAIRS, 44],
      [BANNER, 40],
    ],
    orbit: { yaw: 0.6, pitch: [-0.2, 0.6], zoom: [0.6, 1.3], pan: 0.2 },
  }),
  take({
    at: BANNER,
    name: { en: "A flag in the dark", es: "Una bandera en la noche" },
    eye: [
      [BANNER, -56, 2.2, 138],
      [HUSH, -50, 2.4, 131],
    ],
    look: [
      [BANNER, 1.4, 35.2, 4],
      [HUSH, 2.2, 36.2, 4],
    ],
    fov: [
      [BANNER, 10.5],
      [HUSH, 7.2],
    ],
    tall: 1.25,
    orbit: { yaw: 0.8, pitch: [-0.35, 0.5], zoom: [0.4, 1.5], pan: 0.2 },
  }),
  take({
    at: HUSH,
    name: { en: "The guns fall silent", es: "Callan los cañones" },
    eye: [
      [HUSH, -2.15, 1.5, -72.6],
      [COLUMN, -1.75, 1.72, -73.3],
    ],
    look: [
      [HUSH, -0.55, 1.12, -77],
      [COLUMN, 0.5, 2.1, -96],
    ],
    fov: [
      [HUSH, 38],
      [COLUMN, 42],
    ],
    orbit: { yaw: 0.7, pitch: [0.02, 0.6], zoom: [0.6, 1.5], pan: 0.2 },
  }),
  take({
    at: COLUMN,
    name: { en: "Into captivity", es: "Hacia el cautiverio" },
    eye: [
      [COLUMN, 7.6, 1.7, 54],
      [SOUP, 5.4, 1.95, 48],
    ],
    look: [
      [COLUMN, -3.4, 8.4, 0],
      [SOUP, -3.2, 9.2, 0],
    ],
    fov: [
      [COLUMN, 40],
      [SOUP, 39],
    ],
    follow: [
      [COLUMN, -3, 8.6, 8],
      [SOUP, -3, 9, 8],
    ],
    orbit: { yaw: 0.7, pitch: [0.0, 0.6], zoom: [0.5, 1.4], pan: 0.2 },
  }),
  take({
    at: SOUP,
    name: { en: "Soup", es: "La sopa" },
    eye: [
      [SOUP, KITCHEN.x - 0.1, 1.62, KITCHEN.z + 4.7],
      [WRITING, KITCHEN.x + 0.3, 1.5, KITCHEN.z + 3.75],
    ],
    look: [
      [SOUP, KITCHEN.x + 0.62, 1.24, KITCHEN.z],
      [WRITING, KITCHEN.x + 0.55, 1.14, KITCHEN.z],
    ],
    fov: [
      [SOUP, 38],
      [WRITING, 35],
    ],
    follow: [
      [SOUP, KITCHEN.x + 0.36, 1.2, KITCHEN.z],
      [WRITING, KITCHEN.x + 0.4, 1.12, KITCHEN.z],
    ],
    tall: 1.34,
    orbit: { yaw: 0.7, pitch: [0.0, 0.6], zoom: [0.6, 1.5], pan: 0.15 },
  }),
  take({
    at: WRITING,
    name: { en: "Names on the wall", es: "Lo escrito en la pared" },
    eye: [
      [WRITING, 1.06, 1.58, 1.24],
      [TODAY, 0.94, 1.55, 1.12],
    ],
    look: [
      [WRITING, -0.12, 1.52, 0.05],
      [TODAY, 0.02, 1.5, 0.05],
    ],
    fov: [
      [WRITING, 36],
      [TODAY, 33],
    ],
    follow: [
      [WRITING, -0.3, 1.5, 0.05],
      [TODAY, -0.06, 1.48, 0.05],
    ],
    tall: 1.34,
    near: 0.08,
    orbit: {
      yaw: [-0.4, 0.5],
      pitch: [-0.1, 0.4],
      zoom: [0.6, 1.4],
      pan: 0.1,
    },
  }),
  take({
    at: TODAY,
    name: { en: "Today", es: "Hoy" },
    eye: [
      [TODAY, -52, 1.75, 116],
      [68, -46, 5, 113],
      [END, -34, 27, 108],
    ],
    look: [
      [TODAY, -4, 16, 0],
      [68, -2, 19, -4],
      [END, 2, 25, -20],
    ],
    fov: [
      [TODAY, 46],
      [END, 42],
    ],
    orbit: {
      yaw: [-0.55, 0.9],
      pitch: [0.0, 0.7],
      zoom: [0.4, 1.5],
      pan: 0.25,
    },
  }),
];

export const MOODS: Record<number, Mood> = {
  [SEELOW]: {
    azimuth: 42,
    elevation: 9,
    sun: 0xcfe0ff,
    sunPower: 1.5,
    zenith: 0x05070d,
    horizon: 0x1b222e,
    ground: 0x0b0a09,
    haze: 4.2,
    hazeHeight: 0.02,
  },
  [RING45]: {
    azimuth: 262,
    elevation: 24,
    sun: 0xffd4a4,
    sunPower: 5,
    zenith: 0x4c637c,
    horizon: 0xc2a78c,
    ground: 0x3a332b,
    haze: 0.13,
    hazeHeight: 0.4,
  },
  [STREET]: {
    azimuth: 22,
    elevation: 33,
    sun: 0xffd3a0,
    sunPower: 4.6,
    zenith: 0x5f6a72,
    horizon: 0xada08e,
    ground: 0x453d33,
    haze: 2.6,
    hazeHeight: 0.05,
  },
  [PAIR]: {
    azimuth: 161,
    elevation: 36,
    sun: 0xffddb4,
    sunPower: 3.6,
    zenith: 0x6b7378,
    horizon: 0xaca394,
    ground: 0x4a4238,
    haze: 3.6,
    hazeHeight: 0.04,
  },
  [CELLAR]: {
    azimuth: 152,
    elevation: 41,
    sun: 0xffe6c4,
    sunPower: 3.6,
    zenith: 0x6f7880,
    horizon: 0xc2b8a6,
    ground: 0x1d1813,
    haze: 2.5,
    hazeHeight: 0.04,
  },
  [SQUARE]: {
    azimuth: 212,
    elevation: 15,
    sun: 0xffb479,
    sunPower: 4,
    zenith: 0x3a424d,
    horizon: 0x8c7468,
    ground: 0x2f2822,
    haze: 1.2,
    hazeHeight: 0.07,
  },
  [STAIRS]: {
    azimuth: 212,
    elevation: 11,
    sun: 0xffb27a,
    sunPower: 2.4,
    zenith: 0x3a414b,
    horizon: 0x82695b,
    ground: 0x2b2520,
    haze: 2,
    hazeHeight: 0.06,
  },
  [BANNER]: {
    azimuth: 215,
    elevation: 24,
    sun: 0xff8a48,
    sunPower: 0.36,
    zenith: 0x070910,
    horizon: 0x2b1a17,
    ground: 0x150d09,
    haze: 0.5,
    hazeHeight: 0.12,
  },
  [HUSH]: {
    azimuth: 118,
    elevation: 38,
    sun: 0xf4ecdf,
    sunPower: 1.7,
    zenith: 0x8d989e,
    horizon: 0xc3c4be,
    ground: 0x55504a,
    haze: 2.6,
    hazeHeight: 0.06,
  },
  [COLUMN]: {
    azimuth: 128,
    elevation: 36,
    sun: 0xf8ecd8,
    sunPower: 2.2,
    zenith: 0x87929a,
    horizon: 0xc2c2ba,
    ground: 0x524c45,
    haze: 1.1,
    hazeHeight: 0.1,
  },
  [SOUP]: {
    azimuth: 128,
    elevation: 40,
    sun: 0xfff0d8,
    sunPower: 2.5,
    zenith: 0x8996a0,
    horizon: 0xc6c4ba,
    ground: 0x554e45,
    haze: 2.6,
    hazeHeight: 0.06,
  },
  [WRITING]: {
    azimuth: 232,
    elevation: 38,
    sun: 0xffe2b8,
    sunPower: 2.7,
    zenith: 0x7d8c9a,
    horizon: 0xb9b5a8,
    ground: 0x5a5145,
    haze: 1,
    hazeHeight: 0.1,
  },
  [TODAY]: {
    azimuth: 226,
    elevation: 36,
    sun: 0xfff0d4,
    sunPower: 3.6,
    zenith: 0x2f66ab,
    horizon: 0xb5cfe2,
    ground: 0x5b6248,
    haze: 0.16,
    hazeHeight: 0.6,
  },
};
