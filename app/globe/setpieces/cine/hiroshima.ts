import { Color } from "three";
import { box, model } from "../../arsenal/parts";
import { applyBurst, type BurstSpec, shockTime } from "./burst";
import reliefUrl from "./dem/hiroshima.webp";
import { promotionHall } from "./dome";
import type { Mood } from "./env";
import { createGround } from "./ground";
import { Park } from "./park";
import { loadRelief, type Relief, reliefMesh, reliefTexture } from "./relief";
import { type CineDef, fixed } from "./scene";
import { Sortie, type SortieSpec } from "./sortie";
import { frameShot, noise, ramp, type Shot, shotIndex } from "./shots";
import { type Plume, Plumes } from "./smoke";
import {
  block,
  castle,
  homes,
  type Line,
  type Lot,
  Plan,
  rough,
  scatter,
  shore,
  tree,
} from "./town";
import { MeshLambertMaterial, Mesh } from "three";
import { lit } from "./env";

const HALL: [number, number] = [-0.1, -0.1];

const RIVERS: [width: number, line: Line][] = [
  [
    0.14,
    [
      [1.9, -9.5],
      [1.51, -7.13],
      [0.86, -4.92],
      [0.59, -3.26],
      [0.3, -2.3],
      [0.02, -1.75],
      [-0.2, -1.25],
      [-0.28, -0.8],
      [-0.22, -0.45],
      [-0.22, -0.28],
    ],
  ],
  [
    0.105,
    [
      [-0.2, -0.42],
      [-0.26, -0.22],
      [-0.4, 0.05],
      [-0.6, 0.45],
      [-0.72, 1.16],
      [-0.93, 2.05],
      [-1.02, 3.0],
      [-1.05, 4.6],
    ],
  ],
  [
    0.072,
    [
      [-0.2, -0.4],
      [-0.178, -0.2],
      [-0.172, 0],
      [-0.17, 0.25],
      [-0.2, 0.6],
      [-0.33, 1.16],
      [-0.42, 2.27],
      [-0.58, 3.1],
      [-0.7, 4.6],
    ],
  ],
  [
    0.08,
    [
      [-0.14, -1.3],
      [-0.55, -1.2],
      [-0.95, -0.65],
      [-1.2, 0.1],
      [-1.4, 0.7],
      [-1.57, 1.71],
      [-1.85, 2.82],
      [-2.05, 4.4],
    ],
  ],
  [
    0.075,
    [
      [0.2, -2.05],
      [0.62, -1.62],
      [1.1, -1.15],
      [1.46, -0.5],
      [1.5, 0.39],
      [1.1, 1.0],
      [0.86, 1.5],
      [0.75, 2.27],
      [0.5, 3.1],
      [0.15, 4.6],
    ],
  ],
  [
    0.08,
    [
      [1.2, -1.02],
      [1.7, -1.0],
      [2.25, -0.55],
      [2.5, 0.1],
      [2.52, 0.94],
      [2.2, 1.9],
      [1.95, 2.8],
      [1.95, 4.2],
    ],
  ],
  [
    0.09,
    [
      [0.25, -2.4],
      [-0.5, -1.95],
      [-1.2, -1.25],
      [-1.75, -0.5],
      [-2.25, 0.6],
      [-2.62, 1.9],
      [-2.85, 4.2],
    ],
  ],
];

const DELTA: Line = [
  [-3.5, -0.9],
  [-3.7, 1.4],
  [-3.2, 2.9],
  [-2.5, 3.2],
  [-1.6, 3.65],
  [-0.6, 3.9],
  [0.35, 3.75],
  [0.7, 4.75],
  [1.6, 5.1],
  [1.95, 4.1],
  [2.6, 3.0],
  [3.7, 2.4],
  [4.2, 0.6],
  [3.3, -1.6],
  [2.2, -2.4],
  [1.6, -5],
  [2.6, -9],
  [-0.2, -9],
  [-0.6, -4.6],
  [-1.6, -2.6],
];

const TOWN: Line = [
  [-2.75, -0.8],
  [-2.95, 0.9],
  [-2.3, 2.1],
  [-1.2, 2.75],
  [0.1, 2.9],
  [0.8, 4.3],
  [1.55, 4.5],
  [1.7, 2.9],
  [2.4, 2.0],
  [3.1, 0.9],
  [3.0, -0.6],
  [2.1, -1.35],
  [1.1, -1.8],
  [0.6, -2.7],
  [0.1, -2.7],
  [-0.6, -2.0],
  [-1.7, -1.7],
];

const TILT = -0.09;
const turn = (x: number, z: number): [number, number] => [
  x * Math.cos(TILT) - z * Math.sin(TILT),
  x * Math.sin(TILT) + z * Math.cos(TILT),
];

const AVENUES: [number, Line][] = [
  [
    0.036,
    [
      [-3.2, -0.12],
      [-1.4, -0.16],
      [-0.5, -0.26],
      [-0.1, -0.3],
      [0.4, -0.05],
      [1.1, -0.02],
      [1.55, -0.12],
      [2.1, -0.38],
      [3.2, -0.2],
    ],
  ],
  [
    0.034,
    [
      [0.33, -0.05],
      [0.36, 0.8],
      [0.62, 1.7],
      [1.0, 2.7],
      [1.25, 4.5],
    ],
  ],
  [
    0.03,
    [
      [0.33, -0.05],
      [0.3, -0.9],
      [0.42, -1.75],
    ],
  ],
  [
    0.05,
    [
      [-2.6, 0.62],
      [-0.4, 0.62],
      [1.2, 0.58],
      [2.6, 0.62],
    ],
  ],
  [
    0.024,
    [
      [-0.75, -1.05],
      [-0.72, 0.4],
      [-1.0, 1.8],
      [-1.35, 2.6],
    ],
  ],
];

const BRIDGES: [x: number, z: number, length: number, yaw: number][] = [
  [-0.215, -0.315, 0.175, 0.05],
  [-0.172, 0.03, 0.1, 0.05],
  [-0.4, 0.02, 0.14, 0.42],
  [-0.73, 1.35, 0.14, 0.1],
  [-0.35, 1.35, 0.11, 0.1],
  [-1.13, -0.15, 0.13, 0],
  [-1.39, 0.62, 0.12, 0],
  [-1.98, -0.13, 0.14, 0],
  [-2.26, 0.62, 0.14, 0],
  [1.5, -0.1, 0.12, 0.1],
  [1.38, 0.6, 0.13, 0.3],
  [2.42, -0.3, 0.13, 0.1],
  [2.55, 0.62, 0.13, 0],
  [0.9, 1.4, 0.13, 0.3],
  [-0.02, -1.66, 0.2, 0.6],
  [-0.65, 0.62, 0.14, 0],
  [-0.2, 0.62, 0.1, 0],
];

const VILLAGES: [x: number, z: number, r: number][] = [
  [-3.4, -0.2, 0.42],
  [-3.9, 1.3, 0.3],
  [-4.4, 3.1, 0.4],
  [0.9, -5.1, 0.42],
  [0.1, -4.0, 0.3],
  [1.35, -2.7, 0.4],
  [2.3, -1.9, 0.35],
  [3.9, 0.2, 0.5],
  [4.4, 1.9, 0.45],
  [5.3, 2.9, 0.4],
  [-1.35, 3.1, 0.3],
  [-1.75, 3.45, 0.2],
  [2.3, 2.9, 0.35],
  [-2.4, 2.75, 0.25],
  [1.5, 4.7, 0.3],
];

function paint(plan: Plan, relief: Relief) {
  const { colour, mask } = plan;
  shore(
    plan,
    relief,
    (x, z, h) => h <= 0 || (z > 2.9 && x > -3.6 && x < 2.9 && h < 0.009)
  );
  plan.area(rough(DELTA, 0.07, 5), null, "#000");
  const town = rough(TOWN, 0.17, 9);
  for (const [w, line] of [
    [0.7, 0.16],
    [0.34, 0.3],
  ] as const) {
    colour.globalAlpha = line;
    plan.line([...town, town[0]!], w, "#8f8669", null);
  }
  for (const [x, z, r] of VILLAGES) {
    const ring: Line = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      return [x + Math.cos(a) * r, z + Math.sin(a) * r * 0.8];
    });
    colour.globalAlpha = 0.45;
    plan.area(rough(ring, 0.16, x * 9), "#8d866c", "#0c0");
  }
  colour.globalAlpha = 1;
  plan.area(town, "#8b8271", "#0f0");
  colour.save();
  mask.save();
  for (const context of [colour, mask]) {
    context.beginPath();
    town.forEach(([x, z], i) =>
      i ? context.lineTo(x, z) : context.moveTo(x, z)
    );
    context.clip();
  }
  for (let g = -60; g <= 60; g++) {
    const p = g * 0.09;
    const w = g % 4 === 0 ? 0.015 : 0.0085;
    plan.line([turn(p, -6), turn(p, 6)], w, "#aba28d", null);
    plan.line([turn(-6, p), turn(6, p)], w, "#aba28d", null);
  }
  colour.restore();
  mask.restore();
  for (const [width, line] of AVENUES)
    plan.line(line, width, "#b6ad98", "#000");
  plan.area(
    [
      [0.12, -1.15],
      [0.72, -1.1],
      [0.74, -0.42],
      [0.16, -0.38],
    ],
    "#a39a78",
    "#000"
  );
  plan.area(
    [
      [0.36, -0.98],
      [0.66, -0.96],
      [0.67, -0.6],
      [0.37, -0.6],
    ],
    "#6f7a4c",
    "#00f"
  );
  plan.line(
    [
      [0.34, -1.0],
      [0.68, -0.99],
      [0.69, -0.58],
      [0.35, -0.57],
      [0.34, -0.99],
    ],
    0.035,
    "#56694a",
    "#f00"
  );
  plan.area(
    [
      [-0.42, 2.45],
      [0.05, 2.5],
      [0.2, 3.7],
      [-0.5, 3.75],
    ],
    "#a19a74",
    "#000"
  );
  for (const context of [colour, mask]) {
    context.save();
    context.beginPath();
    DELTA.forEach(([x, z], i) =>
      i ? context.lineTo(x, z) : context.moveTo(x, z)
    );
    context.clip();
  }
  for (const [width, line] of RIVERS)
    plan.line(line, width + 0.05, "#74784f", "#00f");
  for (const [width, line] of RIVERS)
    plan.line(line, width + 0.014, "#a39a87", "#000");
  colour.restore();
  mask.restore();
  for (const [width, line] of RIVERS) plan.line(line, width, "#4b5a50", "#f00");
}

const shots: Shot[] = [
  {
    at: 0,
    eye: [
      [0, -5.4, 1.5, 4.3],
      [5, -3.9, 1.02, 3.3],
    ],
    look: [
      [0, 0.5, 0, -0.5],
      [5, 0.35, 0, -0.35],
    ],
    fov: [
      [0, 33],
      [5, 30],
    ],
  },
  {
    at: 4.6,
    eye: [
      [4.6, -0.68, 0.21, 0.34],
      [8.8, -0.47, 0.125, 0.07],
    ],
    look: [
      [4.6, -0.1, 0, -0.2],
      [8.8, -0.11, 0.004, -0.19],
    ],
    fov: [[0, 34]],
    near: 0.01,
  },
];

const BURST = 25;

const SORTIE: SortieSpec = {
  bomb: "little-boy",
  first: 2,
  close: 8.8,
  over: 13.4,
  drop: 17.4,
  ride: 20,
  release: 18,
  burst: BURST,
  burstHeight: 0.58,
  x: 5.6,
  speed: 0.15,
  height: 9.47,
  trail: {
    from: 45,
    to: 51.5,
    at: [15.33, 9.379, 12.36],
    speed: [0.327, -0.31],
    yaw: 2.35,
  },
};

const SPEC: BurstSpec = {
  height: 0.58,
  climb: 12.4,
  tau: 95,
  lean: [-1.7, -2.3],
  glow: 130,
};

const MORNING: Mood = {
  azimuth: 95,
  elevation: 34,
  sun: 0xffe9c8,
  sunPower: 3.3,
  zenith: 0x3c68a6,
  horizon: 0xb4c6d2,
  ground: 0x565340,
  haze: 0.03,
  hazeHeight: 1.5,
};

const RUIN: Mood = {
  azimuth: 235,
  elevation: 26,
  sun: 0xffb37a,
  sunPower: 1.5,
  zenith: 0x4a4741,
  horizon: 0x9a8570,
  ground: 0x2c2823,
  haze: 0.17,
  hazeHeight: 0.8,
};

const DUSK: Mood = {
  azimuth: 285,
  elevation: 3,
  sun: 0xff9c6a,
  sunPower: 0.05,
  zenith: 0x0c1a33,
  horizon: 0x5a5868,
  ground: 0x0b0d10,
  haze: 0.25,
  hazeHeight: 0.3,
};

const GROUND_CAMERA: [number, number, number] = [-1.62, 0.135, 4.17];
const ARRIVAL = shockTime(Math.hypot(...GROUND_CAMERA));
const FAST = 38;
const RUINS = 51.5;
const PARK = 61.5;

shots.push(
  { at: 8.8, eye: [], look: [] },
  { at: 13.4, eye: [], look: [] },
  { at: 17.4, eye: [], look: [] },
  { at: 20, eye: [], look: [] },
  {
    at: BURST,
    eye: [
      [25, ...GROUND_CAMERA],
      [38, -1.6, 0.14, 4.13],
    ],
    look: [
      [25, 0, 0.46, 0],
      [28, 0, 0.62, 0],
      [38, 0, 1.2, 0],
    ],
    fov: [
      [25, 33],
      [38, 44],
    ],
  },
  {
    at: 28.2,
    eye: [
      [28.2, -2.5, 1.35, 2.35],
      [31.4, -2.7, 1.5, 2.5],
    ],
    look: [
      [28.2, 0, 0.32, 0],
      [31.4, 0, 0.42, 0],
    ],
    fov: [[0, 42]],
  },
  {
    at: 31.4,
    eye: [
      [31.4, ...GROUND_CAMERA],
      [38, -1.6, 0.14, 4.13],
    ],
    look: [
      [31.4, 0, 0.82, 0],
      [38, 0, 1.24, 0],
    ],
    fov: [
      [31.4, 40],
      [38, 37],
    ],
  },
  {
    at: FAST,
    eye: [
      [38, -3.4, 0.2, 9.6],
      [45, -4.0, 0.3, 11.8],
    ],
    look: [
      [38, 0, 3.4, 0],
      [45, 0, 5.4, 0],
    ],
    fov: [
      [38, 46],
      [45, 54],
    ],
  },
  {
    at: 45,
    eye: [
      [45, 15.5, 9.35, 12.5],
      [51.5, 17.5, 9.35, 10.5],
    ],
    look: [
      [45, 0, 7.4, 0],
      [51.5, 0, 8.3, 0],
    ],
    fov: [
      [45, 40],
      [51.5, 42],
    ],
  },
  {
    at: RUINS,
    eye: [
      [51.5, 0.5, 0.1, 0.42],
      [61.5, 0.0, 0.017, -0.035],
    ],
    look: [
      [51.5, -0.12, 0.02, -0.16],
      [61.5, -0.1, 0.0125, -0.1],
    ],
    fov: [
      [51.5, 40],
      [61.5, 36],
    ],
    near: 0.003,
    far: 90,
  },
  {
    at: PARK,
    eye: [
      [61.5, -0.049, 0.0021, 0.075],
      [74, -0.043, 0.0038, 0.056],
    ],
    look: [
      [61.5, 0.012, 0.0105, 0],
      [74, 0.013, 0.0115, 0],
    ],
    fov: [
      [61.5, 38],
      [74, 36],
    ],
    near: 0.0006,
    far: 30,
  }
);

function worldAge(t: number) {
  if (t < BURST) return 0;
  if (t < FAST) return t - BURST;
  if (t < 45) return 42 + (t - FAST) * 17;
  if (t < RUINS) return 175 + (t - 45) * 24;
  return 9000;
}

const scene: CineDef = {
  heavy: 30.6,
  shots,
  labels: [
    {
      text: { en: "Aioi Bridge", es: "Puente Aioi" },
      from: 5,
      to: 8.6,
      at: fixed(-0.215, 0.012, -0.315),
    },
    {
      text: {
        en: "Industrial Promotion Hall",
        es: "Salón de Promoción Industrial",
      },
      from: 5.4,
      to: 8.6,
      at: fixed(HALL[0], 0.03, HALL[1]),
    },
    {
      text: "Enola Gay",
      from: 9.2,
      to: 13.2,
      at: (t, out) => {
        Sortie.at(SORTIE, t, out);
        out.y += 0.009;
      },
    },
  ],
  cues: [
    { at: 0, kind: "cicadas", length: 11, level: 1, fade: [1.4, 4] },
    { at: 0, kind: "wind", length: 15, level: 0.55, fade: [1.4, 3] },
    { at: 4.6, kind: "drone", length: 5.4, level: 0.35, distance: 1.5 },
    { at: 7.8, kind: "heavy-prop", length: 8.6, level: 0.7, fade: [2, 1.2] },
    {
      at: 15.2,
      kind: "heavy-prop",
      length: 7,
      level: 0.5,
      distance: 1.3,
      offset: 8,
      fade: [1.2, 4],
    },
    {
      at: 14.6,
      kind: "wind",
      length: BURST - 14.6,
      level: 0.95,
      offset: 5,
      fade: [2.4, 0.09],
    },
    {
      at: BURST + 0.35,
      kind: "wind",
      length: ARRIVAL + 0.75,
      level: 0.62,
      distance: 1.1,
      offset: 10,
      fade: [2.6, 0.6],
    },
    { at: BURST + ARRIVAL, kind: "blast", level: 1, distance: 1.6 },
    { at: BURST + ARRIVAL + 0.1, kind: "rumble", level: 0.9 },
    { at: BURST + ARRIVAL + 0.6, kind: "blast-tail", level: 0.95, rate: 0.86 },
    { at: 39, kind: "wind", length: 14, level: 0.8, offset: 3, fade: [4, 3] },
    {
      at: 45.4,
      kind: "fire",
      length: 8.4,
      level: 0.5,
      distance: 1.5,
      offset: 6,
      fade: [4.5, 2.2],
    },
    {
      at: RUINS - 1.2,
      kind: "fire",
      length: 12,
      level: 0.8,
      distance: 0.5,
      fade: [2.2, 3],
    },
    {
      at: RUINS - 0.6,
      kind: "wind",
      length: 13,
      level: 0.8,
      offset: 8,
      fade: [2, 3],
    },
    {
      at: PARK - 1.4,
      kind: "sea",
      length: 13.9,
      level: 0.42,
      distance: 1.5,
      fade: [2.4, 4],
    },
    { at: PARK + 1.6, kind: "bonsho", level: 0.8, distance: 0.7 },
  ],
  async build(stage) {
    const { env, scene: root, after } = stage;
    const relief = await loadRelief(reliefUrl, 1150);
    scene.floor = (x, z) => Math.max(0, relief.height(x, z));
    const plan = new Plan(6.4, stage.mobile ? 1024 : 2048);
    paint(plan, relief);
    const inTown = (x: number, z: number) =>
      Math.max(0, 1 - Math.hypot(x / 3.3, (z - 0.6) / 4.2));
    const surface = (x: number, z: number, h: number) =>
      h < 0.009 || plan.at(x, z)[0] > 60
        ? 0
        : h * (1 - ramp(0, 0.25, inTown(x, z)) * (h < 0.03 ? 1 : 0));
    await stage.breathe();
    const { mask, colour } = plan.textures();
    const ground = createGround(
      env,
      reliefMesh(relief, stage.mobile ? 220 : 320, 90, surface),
      stage.keep(reliefTexture(relief)),
      stage.keep(mask),
      stage.keep(colour),
      {
        forest: [0x1c2914, 0x4c5a30],
        field: [0x6f7443, 0x8f8a58],
        water: 0x14272b,
        half: 6.4,
      }
    );
    root.add(ground.mesh);

    await stage.breathe();
    const lots: Lot[][] = [[], [], []];
    const tall: Lot[] = [];
    const trees: Lot[] = [];
    const spots: [number, number][] = [];
    for (let i = -80; i <= 80; i++)
      for (let j = -80; j <= 110; j++) {
        const bx = Math.floor(i / 2) * 0.09 + (i & 1 ? 0.0665 : 0.0235);
        const bz = Math.floor(j / 2) * 0.09 + (j & 1 ? 0.0665 : 0.0235);
        spots.push(turn(bx, bz));
      }
    const order = spots
      .map((spot, i) => [noise(i * 1.31), spot] as const)
      .sort((a, b) => a[0] - b[0]);
    const white = new Color(1, 1, 1);
    for (const [seed, [x, z]] of order) {
      const [water, free] = plan.at(x, z);
      if (water > 40 || free < 180) continue;
      if (free < 230 && noise(seed * 5.7) > 0.5) continue;
      let open = true;
      for (const [dx, dz] of [
        [0.02, 0],
        [-0.02, 0],
        [0, 0.02],
        [0, -0.02],
      ] as const)
        if (plan.at(x + dx, z + dz)[1] < 120) open = false;
      if (!open || Math.hypot(x - HALL[0], z - HALL[1]) < 0.05) continue;
      const r = Math.hypot(x, z);
      const edge = ramp(3.8, 1.4, r);
      const pick = noise(seed * 91.7);
      if (pick > 0.42 + edge * 0.56) continue;
      const loss =
        r < 1.85
          ? 1
          : Math.max(0, 1 - (r - 1.85) / 1.5) * (0.35 + noise(seed * 7) * 0.75);
      const y = relief.height(x, z) < 0.03 ? 0 : relief.height(x, z);
      const lot = {
        x,
        y,
        z,
        yaw: -TILT + Math.floor(seed * 400) * (Math.PI / 2),
        loss: Math.min(1, loss),
        sx: 1,
        sy: 0.9 + noise(seed * 33) * 0.3,
        sz: 1,
        tint: white
          .clone()
          .multiplyScalar(0.82 + noise(seed * 51) * 0.36)
          .lerp(new Color(1.05, 0.94, 0.8), noise(seed * 13) * 0.35),
      };
      if (r < 1.25 && pick < 0.052) {
        if (Math.hypot(x - HALL[0] - 0.1, z - HALL[1] - 0.08) < 0.17) continue;
        const s = 0.017 + noise(seed * 19) * 0.015;
        tall.push({
          ...lot,
          loss: r < 0.25 && pick < 0.02 ? 0.8 : 0.06,
          sx: s,
          sz: s * (0.8 + noise(seed * 23) * 0.5),
          sy: 0.011 + noise(seed * 29) * 0.017,
          yaw: -TILT,
        });
      } else lots[Math.floor(noise(seed * 77) * 3)]!.push(lot);
    }
    await stage.breathe();
    const crowd = lots.map((list, i) => {
      const mesh = scatter(env, homes(i + 1), list);
      root.add(mesh);
      return { mesh, total: list.length };
    });
    root.add(scatter(env, block(), tall, { windows: true }));
    await stage.breathe();
    for (let i = 0; i < 5200; i++) {
      const x = (noise(i * 1.9) - 0.5) * 7;
      const z = (noise(i * 2.7) - 0.45) * 8;
      const [water, , green] = plan.at(x, z);
      if (water > 20 || green < 120) continue;
      const s = 0.007 + noise(i * 5.1) * 0.007;
      trees.push({
        x,
        y: 0,
        z,
        yaw: i,
        loss: Math.hypot(x, z) < 1.7 ? 0.85 : 0,
        sx: s,
        sy: s,
        sz: s,
        tint: white.clone().multiplyScalar(0.8 + noise(i) * 0.5),
      });
    }
    for (let i = 0; i < 9000 && trees.length < 4200; i++) {
      const x = (noise(i * 4.1) - 0.5) * 11;
      const z = (noise(i * 6.3) - 0.5) * 11.4;
      const [water, free, green] = plan.at(x, z);
      if (water > 20 || green > 120) continue;
      const y = relief.height(x, z);
      const clump = noise(Math.floor(x * 5) * 7.1 + Math.floor(z * 5) * 3.3);
      if (y > 0.03 || clump < (free > 150 ? 0.45 : 0.72)) continue;
      const s = 0.006 + noise(i * 5.1) * 0.008;
      trees.push({
        x,
        y: y < 0.009 ? 0 : y,
        z,
        yaw: i,
        loss: Math.hypot(x, z) < 1.9 ? 0.9 : 0,
        sx: s * 1.2,
        sy: s,
        sz: s * 1.2,
        tint: white.clone().multiplyScalar(0.8 + noise(i) * 0.5),
      });
    }
    await stage.breathe();
    root.add(scatter(env, tree(), trees));
    root.add(
      scatter(env, castle(), [
        {
          x: 0.46,
          y: 0.002,
          z: -0.84,
          yaw: 0.1,
          loss: 1,
          sx: 1,
          sy: 1,
          sz: 1,
          tint: white,
        },
      ])
    );
    const span = model([
      box(1, 0.0022, 0.02, 0xa79f8f, { y: 0.0062 }),
      box(1, 0.0014, 0.0012, 0xc4bcab, { y: 0.0078, z: 0.0095 }),
      box(1, 0.0014, 0.0012, 0xc4bcab, { y: 0.0078, z: -0.0095 }),
      ...[-0.3, 0, 0.3].map((x) =>
        box(0.03, 0.006, 0.017, 0x857d6f, { x, y: 0.003 })
      ),
    ]);
    const plain = lit(env, new MeshLambertMaterial({ vertexColors: true }));
    for (const [x, z, length, yaw] of BRIDGES) {
      const mesh = new Mesh(span, plain);
      mesh.position.set(x, 0.0005, z);
      mesh.rotation.y = yaw;
      mesh.scale.set(length, 1, 1);
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
    }
    const stem = new Mesh(span, plain);
    stem.position.set(-0.222, 0.0006, -0.255);
    stem.rotation.y = Math.PI / 2 + 0.04;
    stem.scale.set(0.13, 1, 1);
    root.add(stem);

    await stage.breathe();
    const halls = [false, true].map((ruined) => {
      const mesh = new Mesh(promotionHall(ruined), plain);
      mesh.position.set(HALL[0], 0.0006, HALL[1]);
      mesh.rotation.y = 0.06;
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    });

    await stage.breathe();
    const debris: Lot[] = [];
    for (let i = 0; i < 9000; i++) {
      const a = noise(i * 1.37) * Math.PI * 2;
      const r = 0.03 + noise(i * 2.11) ** 0.7 * 0.75;
      const x = HALL[0] + Math.cos(a) * r;
      const z = HALL[1] + Math.sin(a) * r;
      if (plan.at(x, z)[0] > 60) continue;
      const beamlike = i % 3 === 0;
      const s = 0.0005 + noise(i * 3.3) ** 2 * 0.0016;
      debris.push({
        x,
        y: -0.0002,
        z,
        yaw: i * 1.7,
        loss: 0,
        sx: beamlike ? s * 3.4 : s * 1.4,
        sy: beamlike ? 0.0003 : s * (0.4 + noise(i * 7) * 0.7),
        sz: beamlike ? 0.00028 : s,
        tint: new Color(0xa39683).multiplyScalar(0.45 + noise(i * 9) * 0.9),
      });
    }
    const wreck = scatter(
      env,
      model([box(1, 1, 1, 0xffffff, { y: 0.5, rz: 0.12 })]),
      debris
    );
    root.add(wreck);

    await stage.breathe();
    const sortie = new Sortie(stage, SORTIE);

    const columns: Plume[] = [];
    for (let i = 0; i < 46; i++) {
      const a = noise(i * 3.9) * Math.PI * 2;
      const r = 0.22 + noise(i * 5.3) * 2.3;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      columns.push({
        x,
        y: 0,
        z,
        height: 0.35 + noise(i * 2.2) * 0.75,
        width: 0.045 + noise(i * 4.7) * 0.11,
        lean: [-0.32 - noise(i) * 0.2, -0.2],
        density: 0.6 + noise(i * 8) * 0.35,
        fire: 0.4 + noise(i * 6) * 0.8,
      });
    }
    const smoke = new Plumes(env, stage.lens, columns);
    after.add(smoke.mesh);
    await stage.breathe();
    const park = new Park(stage);

    let look = -1;
    let thinned = -1;
    const city = [
      ground.mesh,
      ...crowd.map((c) => c.mesh),
      ...root.children.filter(
        (child) => (child as Mesh).isMesh && child !== stage.sky
      ),
    ];

    return (t) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      const age = worldAge(t);
      const ruin = t >= RUINS && t < PARK;
      const night = t >= PARK;
      env.uTime.value = t;
      if (thinned !== stage.level) {
        thinned = stage.level;
        for (const { mesh, total } of crowd)
          mesh.count = Math.round(total * stage.quality.density);
        look = -1;
      }
      if (look !== index) {
        look = index;
        for (const mesh of city) mesh.visible = !night;
        halls[0]!.visible = !night && age < 0.4;
        halls[1]!.visible = !night && age >= 0.4;
        wreck.visible = ruin;
        park.show(night);
        const reach =
          index === 1
            ? 0.7
            : index >= 2 && index <= 5
              ? 0.12
              : ruin
                ? 0.8
                : 3.4;
        stage.mood(night ? DUSK : ruin ? RUIN : MORNING, reach);
        env.uCover.value = night ? 0 : ruin ? 0.62 : 0.3;
        env.uSlab.value.set(ruin ? 0.55 : 1.9, ruin ? 1.5 : 2.5);
        env.uGap.value = ruin ? 0 : 1;
      }
      if (age > 0) {
        halls[0]!.visible = !night && age < 0.4;
        halls[1]!.visible = !night && age >= 0.4;
        if (age < 12) stage.sun.shadow.needsUpdate = true;
      }
      if (ruin || night) {
        applyBurst(stage, SPEC, 0);
        env.uShock.value = 60;
        env.uHole.value = 0;
      } else applyBurst(stage, SPEC, age, t < FAST ? 0 : worldAge(shot.at));
      ground.uniforms.uAsh.value = age > 0 ? 1 : 0;
      ground.uniforms.uRing.value =
        age > 0 && age < 60 ? 1 - ramp(7, 16, age) : 0;
      ground.uniforms.uFires.value = ruin
        ? 0.07
        : 1.6 * ramp(3, 11, age) * (1 - ramp(40, 200, age));
      smoke.update(ruin ? 60 + t : age - 2, ruin ? 1 : 0);
      stage.rim = age > 0.05 && age < 14 ? 1 - ramp(3, 12, age) : 0;

      sortie.update(t, shot, index);

      const since = age - ARRIVAL;
      const shake = since > 0 && t < FAST ? 0.0055 * Math.exp(-since * 1.1) : 0;
      frameShot(stage.camera, shot, t, shake);

      stage.exposure = night ? 1.7 : ruin ? 1.7 : 1.8;
      stage.saturation = ruin ? 0.95 : 1.24;
      stage.vignette = ruin || night ? 0.4 : 0.2;
      stage.bloom = night ? 0.05 : 0.03;
      stage.flash = 0;
      if (age > 0 && age < 60) {
        const shut = ramp(0, 0.22, age) * (1 - ramp(1.4, 6.5, age));
        stage.exposure = 1.8 - 1.58 * shut;
        stage.flash = 0.94 * (1 - ramp(0.04, 0.95, age));
      }
      if (night) park.update(t);
    };
  },
};

export default scene;
