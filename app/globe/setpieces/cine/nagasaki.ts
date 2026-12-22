import {
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PointLight,
  SphereGeometry,
  Vector3,
} from "three";
import { applyBurst, type BurstSpec, shockTime } from "./burst";
import reliefUrl from "./dem/nagasaki.webp";
import { lit, type Mood } from "./env";
import { createGround } from "./ground";
import {
  bellFrame,
  burntCamphor,
  cathedral,
  cathedralRuin,
  churchBell,
  freighter,
  halfTorii,
  hammerCrane,
  rubble,
} from "./relics";
import { loadRelief, type Relief, reliefMesh, reliefTexture } from "./relief";
import { type CineDef, fixed } from "./scene";
import { frameShot, noise, ramp, type Shot, shotIndex } from "./shots";
import { type Plume, Plumes } from "./smoke";
import { Sortie, type SortieSpec } from "./sortie";
import {
  block,
  chimney,
  factory,
  homes,
  type Line,
  type Lot,
  Plan,
  rough,
  scatter,
  shore,
  tree,
} from "./town";

const M = 0.001;
const CHURCH: [number, number] = [0.5, -0.29];
const CHURCH_YAW = -1.15;
const SHRINE: [number, number] = [0.5, 0.7];
const HALF = 6.4;

const URAKAMI: Line = [
  [0.5, -4.2],
  [0.25, -3.1],
  [0.1, -2.3],
  [-0.03, -1.65],
  [0.02, -1.15],
  [-0.13, -0.7],
  [-0.17, -0.2],
  [-0.15, 0.3],
  [-0.21, 0.9],
  [-0.27, 1.5],
  [-0.22, 2.1],
  [-0.1, 2.55],
  [0.02, 3.0],
];

const NAKASHIMA: Line = [
  [2.9, 2.5],
  [2.2, 2.75],
  [1.7, 3.05],
  [1.25, 3.4],
  [0.85, 3.65],
  [0.5, 3.75],
];

const HARBOR: Line = [
  [-0.22, 2.75],
  [0.12, 2.62],
  [0.4, 2.85],
  [0.6, 3.25],
  [0.62, 3.75],
  [0.4, 4.25],
  [-0.05, 4.9],
  [-0.6, 5.3],
  [-0.7, 4.6],
  [-0.45, 3.9],
  [-0.2, 3.35],
];

const VALLEY: Line = [
  [-0.55, -2.2],
  [0.5, -2.4],
  [0.75, -1.4],
  [0.95, -0.7],
  [0.8, 0.1],
  [0.62, 0.9],
  [0.7, 1.7],
  [0.85, 2.3],
  [0.3, 2.6],
  [-0.45, 2.4],
  [-0.55, 1.4],
  [-0.9, 0.7],
  [-1.15, 0.05],
  [-0.9, -0.7],
  [-0.8, -1.5],
];

const OLD_TOWN: Line = [
  [0.45, 2.3],
  [1.2, 2.15],
  [2.2, 2.2],
  [2.75, 2.6],
  [2.3, 3.3],
  [2.3, 4.0],
  [1.7, 4.5],
  [1.0, 4.4],
  [0.65, 4.2],
  [0.66, 3.2],
];

const WEST_BANK: Line = [
  [-0.35, 2.4],
  [-0.25, 3.0],
  [-0.45, 3.7],
  [-0.7, 4.4],
  [-0.95, 5.0],
  [-1.25, 4.8],
  [-1.0, 3.8],
  [-0.85, 3.0],
  [-0.7, 2.4],
];

const ROADS: [number, Line][] = [
  [
    0.02,
    [
      [0.16, -2.9],
      [0.16, -1.6],
      [0.08, -0.8],
      [0.02, 0],
      [0.06, 0.9],
      [0.16, 1.7],
      [0.46, 2.3],
      [0.78, 2.9],
      [1.0, 3.4],
      [1.1, 4.2],
    ],
  ],
  [
    0.014,
    [
      [0.02, -0.05],
      [0.26, -0.16],
      [0.46, -0.24],
      [0.7, -0.45],
      [0.85, -0.9],
    ],
  ],
  [
    0.013,
    [
      [-0.95, 0.3],
      [-0.5, 0.12],
      [-0.17, 0.05],
      [0.04, 0.05],
    ],
  ],
  [
    0.013,
    [
      [0.05, 0.62],
      [0.3, 0.68],
      [0.5, 0.74],
    ],
  ],
  [
    0.014,
    [
      [0.75, 2.9],
      [1.5, 2.8],
      [2.4, 2.55],
    ],
  ],
];

const RAIL: Line = [
  [0.3, -3],
  [0.26, -1.8],
  [0.2, -1.0],
  [0.1, -0.2],
  [0.13, 0.8],
  [0.3, 1.7],
  [0.56, 2.35],
];

const WORKS: [x: number, z: number, w: number, l: number, h: number][] = [
  [-0.09, 1.0, 0.05, 0.17, 0.017],
  [-0.03, 1.02, 0.05, 0.2, 0.019],
  [0.035, 1.05, 0.045, 0.16, 0.016],
  [-0.12, 1.24, 0.06, 0.2, 0.02],
  [-0.05, 1.27, 0.05, 0.22, 0.018],
  [0.02, 1.27, 0.06, 0.18, 0.022],
  [-0.12, 1.5, 0.06, 0.22, 0.017],
  [-0.045, 1.53, 0.06, 0.2, 0.02],
  [0.04, 1.5, 0.05, 0.2, 0.016],
  [0.02, 1.74, 0.07, 0.16, 0.018],
  [-0.07, 1.78, 0.06, 0.18, 0.019],
  [0.07, -1.38, 0.06, 0.2, 0.018],
  [0.14, -1.36, 0.05, 0.22, 0.02],
  [0.08, -1.13, 0.06, 0.18, 0.017],
  [0.15, -1.1, 0.06, 0.17, 0.019],
  [-0.5, 3.0, 0.06, 0.2, 0.02],
  [-0.56, 3.3, 0.07, 0.24, 0.024],
  [-0.68, 3.62, 0.07, 0.24, 0.022],
];

function paint(plan: Plan, relief: Relief) {
  const { colour } = plan;
  shore(plan, relief, (_x, _z, h) => h <= 0);
  for (const [area, tone, w] of [
    [VALLEY, "#8b8168", 0.26],
    [OLD_TOWN, "#8b8271", 0.2],
    [WEST_BANK, "#8b8271", 0.14],
  ] as const) {
    const edge = rough(area, 0.12, 9);
    colour.globalAlpha = 0.3;
    plan.line([...edge, edge[0]!], w, "#8f8669", null);
    colour.globalAlpha = 0.9;
    plan.area(edge, tone, "#0f0");
    colour.globalAlpha = 1;
  }
  for (let i = 0; i < 240; i++) {
    const x = -1.1 + noise(i * 3.7) * 2.1;
    const z = -2.3 + noise(i * 5.9) * 2.4;
    if (Math.hypot(x, z) < 0.35 || plan.at(x, z)[1] < 40) continue;
    const a = noise(i * 2.3) * 3;
    const s = 0.03 + noise(i * 8.1) * 0.05;
    const patch: Line = [
      [-1, -0.7],
      [1, -0.6],
      [0.9, 0.7],
      [-1.1, 0.6],
    ].map(([u, v]) => [
      x + (u! * Math.cos(a) - v! * Math.sin(a)) * s,
      z + (u! * Math.sin(a) + v! * Math.cos(a)) * s,
    ]);
    plan.area(patch, i % 3 ? "#7c8349" : "#94905a", i % 4 ? "#000" : null);
  }
  for (const [x, z, w, l] of WORKS)
    plan.area(
      [
        [x - w * 0.8, z - l * 0.6],
        [x + w * 0.8, z - l * 0.6],
        [x + w * 0.8, z + l * 0.6],
        [x - w * 0.8, z + l * 0.6],
      ],
      "#8f8878",
      "#000"
    );
  for (const [width, line] of ROADS) plan.line(line, width, "#b0a68e", "#000");
  plan.line(RAIL, 0.016, "#77705f", "#000");
  plan.line(RAIL, 0.003, "#4c4a46", null);
  for (const [line, width] of [
    [URAKAMI, 0.05],
    [NAKASHIMA, 0.022],
  ] as const) {
    plan.line(line, width + 0.022, "#8d8672", "#000");
    plan.line(line, width, "#4b5a50", "#f00");
  }
  plan.area(HARBOR, "#4b5a50", "#f00");
}

const BURST = 26;
const FAST = 39.2;
const ALOFT = 46;
const RUINS = 52.5;
const CHURCHYARD = 58.4;
const EVE = 64;

const SORTIE: SortieSpec = {
  bomb: "fat-man",
  first: 2,
  close: 8.8,
  over: 13.4,
  drop: 17.6,
  ride: 20.4,
  release: 18.4,
  burst: BURST,
  burstHeight: 0.503,
  x: 5.6,
  speed: 0.15,
  height: 8.8,
  trail: {
    from: ALOFT,
    to: RUINS,
    at: [15.33, 9.379, 12.36],
    speed: [0.327, -0.31],
    yaw: 2.35,
  },
};

const SPEC: BurstSpec = {
  height: 0.503,
  climb: 13,
  tau: 92,
  lean: [-1.8, -2],
  glow: 145,
};

const MIDDAY: Mood = {
  azimuth: 128,
  elevation: 62,
  sun: 0xfff0d6,
  sunPower: 3.2,
  zenith: 0x3d6ba8,
  horizon: 0xb9c8d1,
  ground: 0x55543f,
  haze: 0.036,
  hazeHeight: 1.3,
};

const AFTER: Mood = {
  azimuth: 262,
  elevation: 17,
  sun: 0xffa567,
  sunPower: 1.9,
  zenith: 0x4d4a49,
  horizon: 0xa98a70,
  ground: 0x2c2823,
  haze: 0.2,
  hazeHeight: 0.7,
};

const NIGHT: Mood = {
  azimuth: 118,
  elevation: 38,
  sun: 0x9db7e8,
  sunPower: 0.62,
  zenith: 0x14244a,
  horizon: 0x3a4a6c,
  ground: 0x07090d,
  haze: 0.2,
  hazeHeight: 0.4,
};

const GROUND_CAMERA: [number, number, number] = [0.02, 0.05, 3.92];
const ARRIVAL = shockTime(Math.hypot(...GROUND_CAMERA));

const shots: Shot[] = [
  {
    at: 0,
    eye: [
      [0, 0.95, 0.92, 5.9],
      [4.8, 0.62, 0.66, 4.7],
    ],
    look: [
      [0, 0.1, 0, 1.4],
      [4.8, 0.05, 0, 0.6],
    ],
    fov: [
      [0, 36],
      [4.8, 33],
    ],
  },
  { at: 4.6, eye: [], look: [], fov: [[0, 38]], near: 0.004 },
  { at: SORTIE.close, eye: [], look: [] },
  { at: SORTIE.over, eye: [], look: [] },
  { at: SORTIE.drop, eye: [], look: [] },
  { at: SORTIE.ride, eye: [], look: [] },
  {
    at: BURST,
    eye: [
      [BURST, ...GROUND_CAMERA],
      [FAST, 0.03, 0.055, 3.88],
    ],
    look: [
      [BURST, 0.02, 0.36, 0],
      [29, 0.02, 0.52, 0],
      [FAST, 0.02, 1.1, 0],
    ],
    fov: [
      [BURST, 36],
      [FAST, 42],
    ],
  },
  {
    at: 29.4,
    eye: [
      [29.4, 2.1, 1.25, 2.3],
      [32.8, 2.35, 1.42, 2.45],
    ],
    look: [
      [29.4, -0.05, 0.3, 0],
      [32.8, -0.05, 0.46, 0],
    ],
    fov: [[0, 42]],
  },
  {
    at: 32.8,
    eye: [
      [32.8, ...GROUND_CAMERA],
      [FAST, 0.03, 0.055, 3.88],
    ],
    look: [
      [32.8, 0.02, 0.78, 0],
      [FAST, 0.02, 1.2, 0],
    ],
    fov: [
      [32.8, 42],
      [FAST, 40],
    ],
  },
  {
    at: FAST,
    eye: [
      [FAST, -4.6, 0.12, 8.7],
      [ALOFT, -6.4, 0.2, 11.7],
    ],
    look: [
      [FAST, 0, 3.6, 0],
      [ALOFT, 0, 6, 0],
    ],
    fov: [
      [FAST, 50],
      [ALOFT, 58],
    ],
  },
  {
    at: ALOFT,
    eye: [
      [ALOFT, 15.5, 9.35, 12.5],
      [RUINS, 17.5, 9.35, 10.5],
    ],
    look: [
      [ALOFT, 0, 7.2, 0],
      [RUINS, 0, 8.2, 0],
    ],
    fov: [
      [ALOFT, 40],
      [RUINS, 42],
    ],
  },
  { at: RUINS, eye: [], look: [], near: 0.0006, far: 60 },
  { at: CHURCHYARD, eye: [], look: [], near: 0.002, far: 60 },
  { at: EVE, eye: [], look: [], near: 0.0005, far: 60 },
];

function worldAge(t: number) {
  if (t < BURST) return 0;
  if (t < FAST) return t - BURST;
  if (t < ALOFT) return 44 + (t - FAST) * 17;
  if (t < RUINS) return 180 + (t - ALOFT) * 24;
  return 9000;
}

const scene: CineDef = {
  heavy: 31.8,
  shots,
  labels: [
    {
      text: { en: "Urakami valley", es: "Valle de Urakami" },
      from: 0.9,
      to: 4.4,
      at: fixed(0, 0.1, 0),
    },
    {
      text: { en: "Urakami Cathedral", es: "Catedral de Urakami" },
      from: 5.2,
      to: 8.5,
      at: fixed(CHURCH[0], 0.058, CHURCH[1]),
    },
    {
      text: "Bockscar",
      from: 9.2,
      to: 13.2,
      at: (t, out) => {
        Sortie.at(SORTIE, t, out);
        out.y += 0.009;
      },
    },
  ],
  cues: [
    {
      at: 0,
      kind: "cicadas",
      length: 10.6,
      level: 0.75,
      offset: 7,
      fade: [1.4, 4],
    },
    {
      at: 0,
      kind: "wind",
      length: 15,
      level: 0.7,
      offset: 4,
      fade: [1.4, 3],
    },
    {
      at: 7.4,
      kind: "heavy-prop",
      length: 10,
      level: 0.6,
      offset: 5,
      fade: [4, 1.6],
    },
    {
      at: 16.4,
      kind: "heavy-prop",
      length: 6.4,
      level: 0.45,
      distance: 1.3,
      offset: 12,
      fade: [1.6, 4],
    },
    {
      at: 15,
      kind: "wind",
      length: BURST - 15,
      level: 0.95,
      offset: 9,
      fade: [2.4, 0.09],
    },
    {
      at: BURST + 0.35,
      kind: "wind",
      length: ARRIVAL + 0.75,
      level: 0.6,
      distance: 1.1,
      offset: 1,
      fade: [2.6, 0.6],
    },
    { at: BURST + ARRIVAL, kind: "blast", level: 1, distance: 1.3 },
    { at: BURST + ARRIVAL + 0.1, kind: "rumble", level: 0.9 },
    { at: BURST + ARRIVAL + 0.6, kind: "blast-tail", level: 0.95, rate: 0.8 },
    { at: BURST + ARRIVAL + 2.1, kind: "far", level: 0.5, distance: 2.4 },
    {
      at: FAST - 0.6,
      kind: "wind",
      length: 15,
      level: 0.85,
      offset: 6,
      fade: [4, 3],
    },
    {
      at: ALOFT + 1,
      kind: "fire",
      length: 8,
      level: 0.5,
      distance: 1.6,
      offset: 9,
      fade: [4, 2.4],
    },
    {
      at: RUINS - 1,
      kind: "fire",
      length: 8.4,
      level: 0.7,
      distance: 0.6,
      offset: 2,
      fade: [2.2, 4.4],
    },
    {
      at: RUINS - 0.6,
      kind: "wind",
      length: 14,
      level: 0.95,
      offset: 11,
      fade: [2, 3.4],
    },
    {
      at: EVE - 2,
      kind: "wind",
      length: 14,
      level: 0.55,
      distance: 0.7,
      offset: 3,
      fade: [2, 4],
    },
    { at: EVE + 1.4, kind: "toll", level: 0.62, distance: 0.3 },
    { at: EVE + 4.3, kind: "toll", level: 0.5, distance: 0.6, rate: 0.997 },
    { at: EVE + 6.7, kind: "toll", level: 0.4, distance: 0.9, rate: 1.002 },
  ],
  async build(stage) {
    const { env, scene: root, after } = stage;
    const relief = await loadRelief(reliefUrl, 1050);
    scene.floor = (x, z) => Math.max(0, relief.height(x, z));
    const plan = new Plan(HALF, stage.mobile ? 1024 : 2048);
    paint(plan, relief);
    const surface = (x: number, z: number, h: number) =>
      plan.at(x, z)[0] > 60 && h < 0.02 ? 0 : h;
    await stage.breathe();
    const { mask, colour } = plan.textures();
    const ground = createGround(
      env,
      reliefMesh(relief, stage.mobile ? 240 : 360, 90, surface),
      stage.keep(reliefTexture(relief)),
      stage.keep(mask),
      stage.keep(colour),
      {
        forest: [0x18270f, 0x4a5c2c],
        field: [0x6b7340, 0x8d8a56],
        water: 0x122a30,
        half: HALF,
      }
    );
    ground.uniforms.uRuin.value = 1.5;
    root.add(ground.mesh);

    const shielded = (x: number, y: number, z: number) => {
      for (let i = 1; i < 14; i++) {
        const u = i / 14;
        const line = SPEC.height * (1 - u) + (y + 0.008) * u;
        if (relief.height(x * u, z * u) > line) return true;
      }
      return false;
    };
    const slope = (x: number, z: number) =>
      Math.hypot(
        relief.height(x + 0.03, z) - relief.height(x - 0.03, z),
        relief.height(x, z + 0.03) - relief.height(x, z - 0.03)
      ) / 0.06;

    await stage.breathe();
    const white = new Color(1, 1, 1);
    const lots: Lot[][] = [[], [], []];
    const tall: Lot[] = [];
    const spots: { x: number; z: number; key: number }[] = [];
    for (let i = -70; i <= 70; i++)
      for (let j = -62; j <= 118; j++)
        spots.push({
          x: i * 0.0445 + (noise(i * 3.1 + j) - 0.5) * 0.008,
          z: j * 0.0445 + (noise(j * 2.7 + i) - 0.5) * 0.008,
          key: noise(i * 17.3 + j * 5.9),
        });
    spots.sort((a, b) => a.key - b.key);
    for (const { x, z, key } of spots) {
      const [water, free] = plan.at(x, z);
      if (water > 40 || free < 190) continue;
      if (
        Math.hypot(x - CHURCH[0], z - CHURCH[1]) < 0.075 ||
        Math.hypot(x - SHRINE[0], z - SHRINE[1]) < 0.03
      )
        continue;
      let open = true;
      for (const [dx, dz] of [
        [0.02, 0],
        [-0.02, 0],
        [0, 0.02],
        [0, -0.02],
      ] as const)
        if (plan.at(x + dx, z + dz)[1] < 110) open = false;
      if (!open) continue;
      const y = relief.height(x, z);
      const steep = slope(x, z);
      if (y > 0.085 || steep > 0.42) continue;
      const pick = noise(key * 91.7);
      const thick = z > 0.6 ? 0.95 : z > -0.7 ? 0.8 : 0.52;
      if (pick > thick * (1 - ramp(0.03, 0.09, y) * 0.6)) continue;
      const r = Math.hypot(x, z);
      const loss =
        r < 1.5
          ? 1
          : Math.max(0, 1 - (r - 1.5) / 1.5) * (0.4 + noise(key * 7) * 0.7);
      const yaw =
        (z > 2.3 ? 0.35 : -0.08 + x * 0.3) +
        Math.floor(key * 400) * (Math.PI / 2);
      const lot = {
        x,
        y: y - 0.0006 - steep * 0.004,
        z,
        yaw,
        loss: Math.min(1, loss) * (shielded(x, y, z) ? 0.22 : 1),
        sx: 1,
        sy: 0.9 + noise(key * 33) * 0.3,
        sz: 1,
        tint: white
          .clone()
          .multiplyScalar(0.8 + noise(key * 51) * 0.36)
          .lerp(new Color(1.05, 0.93, 0.78), noise(key * 13) * 0.4),
      };
      if (z > 2.5 && x > 0.5 && pick < 0.05) {
        const s = 0.016 + noise(key * 19) * 0.014;
        tall.push({
          ...lot,
          loss: 0,
          sx: s,
          sz: s * (0.8 + noise(key * 23) * 0.5),
          sy: 0.01 + noise(key * 29) * 0.013,
        });
      } else lots[Math.floor(noise(key * 77) * 3)]!.push(lot);
    }
    await stage.breathe();
    const crowd = lots.map((list, i) => {
      const mesh = scatter(env, homes(i + 1), list);
      root.add(mesh);
      return { mesh, total: list.length };
    });
    root.add(scatter(env, block(), tall, { windows: true }));

    const plant = (
      x: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      tint: Color,
      harm: number
    ): Lot => ({
      x,
      y: relief.height(x, z) - 0.0006,
      z,
      yaw: 0,
      loss: harm,
      sx,
      sy,
      sz,
      tint,
    });
    root.add(
      scatter(
        env,
        factory(),
        WORKS.map(([x, z, w, l, h]) =>
          plant(x, z, w, h, l, white.clone(), Math.hypot(x, z) < 2 ? 0.78 : 0.1)
        )
      ),
      scatter(
        env,
        chimney(),
        WORKS.filter((_, i) => i % 2 === 0).map(([x, z, w], i) =>
          plant(
            x + w * 0.75,
            z + 0.02,
            0.0056,
            0.036 + noise(i) * 0.014,
            0.0056,
            white.clone(),
            i % 3 && Math.hypot(x, z) < 1.4 ? 0.9 : 0
          )
        )
      )
    );

    await stage.breathe();
    const woods: Lot[] = [];
    for (let i = 0; i < 26000 && woods.length < 7600; i++) {
      const a = noise(i * 1.37) * Math.PI * 2;
      const r = 0.25 + noise(i * 2.71) ** 0.8 * 4.2;
      const x = Math.cos(a) * r;
      const z = 0.9 + Math.sin(a) * r;
      const [water, free] = plan.at(x, z);
      const y = relief.height(x, z);
      if (water > 20 || (free > 120 && noise(i * 9.1) > 0.12) || y < 0.004)
        continue;
      if (Math.hypot(x - CHURCH[0], z - CHURCH[1]) < 0.06) continue;
      const clump = noise(Math.floor(x * 7) * 7.1 + Math.floor(z * 7) * 3.3);
      if (y < 0.05 && clump < 0.55) continue;
      const s = 0.009 + noise(i * 5.1) * 0.011;
      const d = Math.hypot(x, z);
      woods.push({
        x,
        y: y - 0.0016,
        z,
        yaw: i,
        loss: d < 1.9 && !shielded(x, y, z) ? 0.92 : 0,
        sx: s * 1.25,
        sy: s,
        sz: s * 1.25,
        tint: white.clone().multiplyScalar(0.7 + noise(i) * 0.5),
      });
    }
    await stage.breathe();
    const garden: Lot[] = [];
    for (let i = 0; i < 34; i++) {
      const a = noise(i * 4.3) * Math.PI * 2;
      const r = 0.036 + noise(i * 7.9) * 0.045;
      const x = CHURCH[0] + Math.cos(a) * r;
      const z = CHURCH[1] + Math.sin(a) * r;
      if (
        Math.cos(a) * Math.sin(CHURCH_YAW) +
          Math.sin(a) * Math.cos(CHURCH_YAW) >
        0.35
      )
        continue;
      const s = 0.009 + noise(i * 5.1) * 0.006;
      garden.push({
        x,
        y: relief.height(x, z) - 0.0006,
        z,
        yaw: i,
        loss: 0.95,
        sx: s,
        sy: s,
        sz: s,
        tint: white.clone().multiplyScalar(0.8 + noise(i) * 0.4),
      });
    }
    const forest = scatter(env, tree(), woods);
    root.add(forest, scatter(env, tree(1), garden));

    await stage.breathe();
    const plain = lit(env, new MeshLambertMaterial({ vertexColors: true }));
    const masonry = lit(env, new MeshLambertMaterial({ vertexColors: true }), {
      key: "masonry",
      color: /* glsl */ `
{
  vec4 grain = textureLod(tNoise, vCine * 260.0, 0.0);
  vec4 stain = textureLod(tNoise, vCine * vec3(60.0, 26.0, 60.0), 0.0);
  float fine = length(fwidth(vCine));
  float course = abs(fract(vCine.y / 0.00026) - 0.5) * 2.0;
  diffuseColor.rgb *= 0.66 + 0.5 * grain.b + 0.24 * stain.r;
  diffuseColor.rgb *= 1.0 - 0.22 * smoothstep(0.72, 0.9, course) * smoothstep(0.00009, 0.00003, fine);
}`,
    });
    const churchY = relief.height(...CHURCH) + 0.0004;
    const shrineY = relief.height(...SHRINE) + 0.0002;
    const stand = (
      geometry: ReturnType<typeof cathedral>,
      material: MeshLambertMaterial,
      x: number,
      y: number,
      z: number,
      yaw: number
    ) => {
      const mesh = new Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.rotation.y = yaw;
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    };
    const whole = stand(
      cathedral(),
      masonry,
      CHURCH[0],
      churchY,
      CHURCH[1],
      CHURCH_YAW
    );
    const ruin = stand(
      cathedralRuin(),
      masonry,
      CHURCH[0],
      churchY,
      CHURCH[1],
      CHURCH_YAW
    );
    const gateYaw = 0.5;
    const gate = stand(
      halfTorii(),
      masonry,
      SHRINE[0],
      shrineY,
      SHRINE[1],
      gateYaw
    );
    const camphors = [
      [9, -13, 1],
      [-8.5, -15, 4],
    ].map(([dx, dz, seed]) => {
      const x =
        SHRINE[0] + (dx! * Math.cos(gateYaw) + dz! * Math.sin(gateYaw)) * M;
      const z =
        SHRINE[1] + (-dx! * Math.sin(gateYaw) + dz! * Math.cos(gateYaw)) * M;
      return stand(burntCamphor(seed!), masonry, x, relief.height(x, z), z, 0);
    });
    const crane = stand(hammerCrane(), plain, -0.34, 0.001, 3.62, 0.9);
    const ships = [
      [0.22, 3.28, 0.5, 0.115],
      [-0.12, 4.42, 0.2, 0.135],
      [0.34, 3.66, 2.6, 0.095],
      [-0.33, 4.75, 3.4, 0.125],
    ].map(([x, z, yaw, s]) => {
      const mesh = stand(freighter(), plain, x!, -0.0009, z!, yaw!);
      mesh.scale.setScalar(s!);
      return mesh;
    });

    const facing = (forward: number, side: number): [number, number] => [
      CHURCH[0] +
        (Math.sin(CHURCH_YAW) * forward + Math.cos(CHURCH_YAW) * side) * M,
      CHURCH[1] +
        (Math.cos(CHURCH_YAW) * forward - Math.sin(CHURCH_YAW) * side) * M,
    ];
    const paths: [number, number, number, number, number][] = [];
    const onPath = (x: number, z: number) =>
      paths.some(([ax, az, bx, bz, w]) => {
        const l = (bx - ax) ** 2 + (bz - az) ** 2;
        const u = Math.max(
          0,
          Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)
        );
        return (
          Math.hypot(x - ax - (bx - ax) * u, z - az - (bz - az) * u) < w * M
        );
      });
    await stage.breathe();
    const bricks: Lot[] = [];
    const heap = (
      cx: number,
      cz: number,
      count: number,
      reach: number,
      hue: number,
      seed: number,
      big: number
    ) => {
      for (let i = 0; i < count; i++) {
        const a = noise(i * 1.37 + seed) * Math.PI * 2;
        const r = 0.0012 + noise(i * 2.11 + seed) ** 1.5 * reach;
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        if (onPath(x, z)) continue;
        const lumber = i % 5 === 0;
        const s = (0.00011 + noise(i * 3.3 + seed) ** 4 * 0.0006) * big;
        bricks.push({
          x,
          y: relief.height(x, z) + 0.0002,
          z,
          yaw: i * 1.7,
          loss: 0,
          sx: lumber ? s * 5 : s * 1.5,
          sy: lumber ? 0.00016 : s * (0.5 + noise(i * 7) * 0.5),
          sz: lumber ? 0.00018 : s,
          tint: new Color(i % 3 ? hue : 0x8d8475).multiplyScalar(
            0.4 + noise(i * 9 + seed) * 0.85
          ),
        });
      }
    };
    const [bellX, bellZ] = facing(15, 3.4);
    {
      const [ax, az] = facing(26, -1);
      const [bx, bz] = facing(17, 2);
      paths.push([ax, az, bx, bz, 1.6], [bellX, bellZ, bellX, bellZ + M, 2]);
      const c = Math.cos(gateYaw);
      const n = Math.sin(gateYaw);
      paths.push([
        SHRINE[0] + (-4.4 * c + 14 * n) * M,
        SHRINE[1] + (4.4 * n + 14 * c) * M,
        SHRINE[0] + (0.4 * c - 14 * n) * M,
        SHRINE[1] + (-0.4 * n - 14 * c) * M,
        2.3,
      ]);
    }
    heap(CHURCH[0], CHURCH[1], 11000, 0.1, 0x94796a, 3, 1.15);
    heap(SHRINE[0], SHRINE[1], 5200, 0.06, 0x8b8278, 8, 0.8);
    heap(SHRINE[0], SHRINE[1], 5200, 0.4, 0x8f8271, 5, 2.4);
    await stage.breathe();
    const wreck = scatter(env, rubble(), bricks);
    root.add(wreck);

    const bellY = relief.height(bellX, bellZ) + 0.0003;
    const vigil = new Group();
    vigil.position.set(bellX, bellY, bellZ);
    vigil.rotation.y = CHURCH_YAW;
    const frame = new Mesh(bellFrame(), masonry);
    const swing = new Group();
    swing.position.y = 3.42 * M;
    const bell = new Mesh(
      churchBell(),
      lit(env, new MeshLambertMaterial({ vertexColors: true }), {
        key: "bronze",
        light: /* glsl */ `
{
  vec3 toEye = normalize(cameraPosition - vCine);
  vec3 bounce = reflect(-toEye, cineNormal);
  outgoingLight += diffuseColor.rgb * cineSky(normalize(vec3(bounce.x, abs(bounce.y), bounce.z))) * 1.3;
}`,
      })
    );
    frame.castShadow = bell.castShadow = true;
    frame.receiveShadow = bell.receiveShadow = true;
    swing.add(bell);
    vigil.add(frame, swing);
    const flame = new MeshBasicMaterial({ color: new Color(9, 4.6, 1.5) });
    const wick = new SphereGeometry(0.045 * M, 8, 8).scale(1, 1.7, 1);
    const candles: [number, number, number][] = [
      [-1.9, 0.42, 1.7],
      [-1.2, 0.36, 2.2],
      [1.7, 0.46, 1.9],
      [2.3, 0.34, 1.1],
      [0.3, 0.3, 2.5],
      [-2.6, 0.5, 0.4],
      [2.9, 0.4, -0.7],
    ];
    for (const [x, y, z] of candles) {
      const mesh = new Mesh(wick, flame);
      mesh.position.set(x * M, y * M, z * M);
      vigil.add(mesh);
    }
    root.add(vigil);
    const lamps = [
      [0.2, 0.9, 2.4, 1],
      [-2.4, 0.9, 1, 0.55],
      [2.6, 0.9, 0.4, 0.55],
      [0, 1.8, -11, 3.4],
    ].map(([x, y, z, power]) => {
      const light = new PointLight(0xffa860, 0, 0.09, 1.7);
      light.position.set(x! * M, y! * M, z! * M);
      light.userData.power = power;
      vigil.add(light);
      return light;
    });

    await stage.breathe();
    const sortie = new Sortie(stage, SORTIE);
    const columns: Plume[] = [];
    for (let i = 0; i < 40; i++) {
      const x = -0.75 + noise(i * 3.9) * 1.5;
      const z = -1.7 + noise(i * 5.3) * 3.7;
      if (
        Math.hypot(x - CHURCH[0], z - CHURCH[1]) < 0.11 ||
        Math.hypot(x - SHRINE[0], z - SHRINE[1]) < 0.12 ||
        plan.at(x, z)[0] > 40
      )
        continue;
      columns.push({
        x,
        y: relief.height(x, z),
        z,
        height: 0.3 + noise(i * 2.2) * 0.7,
        width: 0.04 + noise(i * 4.7) * 0.1,
        lean: [0.3 + noise(i) * 0.2, -0.24],
        density: 0.55 + noise(i * 8) * 0.35,
        fire: 0.35 + noise(i * 6) * 0.7,
      });
    }
    const smoke = new Plumes(env, stage.lens, columns);
    after.add(smoke.mesh);

    const gatePoint = (side: number, y: number, forward: number) =>
      new Vector3(
        SHRINE[0] +
          (side * Math.cos(gateYaw) + forward * Math.sin(gateYaw)) * M,
        shrineY + y * M,
        SHRINE[1] +
          (-side * Math.sin(gateYaw) + forward * Math.cos(gateYaw)) * M
      );
    const yard = (side: number, y: number, forward: number) => {
      const [x, z] = facing(forward, side);
      return new Vector3(x, churchY + y * M, z);
    };
    const move = (
      index: number,
      from: number,
      to: number,
      eyeA: Vector3,
      eyeB: Vector3,
      lookA: Vector3,
      lookB: Vector3,
      fovA: number,
      fovB: number
    ) => {
      const shot = shots[index]!;
      shot.eye = [
        [from, ...eyeA.toArray()],
        [to, ...eyeB.toArray()],
      ];
      shot.look = [
        [from, ...lookA.toArray()],
        [to, ...lookB.toArray()],
      ];
      shot.fov = [
        [from, fovA],
        [to, fovB],
      ];
    };
    move(
      1,
      4.6,
      SORTIE.close,
      yard(-58, 26, 62),
      yard(-24, 8, 47),
      yard(4, 10, -14),
      yard(1, 15, -8),
      40,
      42
    );
    move(
      11,
      RUINS,
      CHURCHYARD,
      gatePoint(-3.6, 1.5, 10.5),
      gatePoint(-1.6, 1.7, 9.2),
      gatePoint(1.2, 3.6, -6),
      gatePoint(1, 3.7, -6),
      44,
      41
    );
    move(
      12,
      CHURCHYARD,
      EVE,
      yard(-34, 9, 44),
      yard(-20, 4.4, 40),
      yard(2, 5.4, -6),
      yard(2, 5.8, -6),
      42,
      40
    );
    move(
      13,
      EVE,
      76,
      yard(-1.4, 1.5, 22.6),
      yard(0.2, 1.7, 21),
      yard(1.7, 3.2, 8),
      yard(2.1, 3.1, 8),
      42,
      39
    );

    shots[11]!.focus = gatePoint(0.9, 3, -2);
    shots[13]!.focus = yard(3.2, 2.7, 13);

    let look = -1;
    let thinned = -1;
    return (t) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      const age = worldAge(t);
      const ash = t >= RUINS && t < EVE;
      const night = t >= EVE;
      const near = ash || night;
      env.uTime.value = t;
      if (thinned !== stage.level) {
        thinned = stage.level;
        const { density } = stage.quality;
        for (const { mesh, total } of crowd)
          mesh.count = Math.round(total * density);
        forest.count = Math.round(woods.length * density);
        look = -1;
      }
      whole.visible = age < 0.55;
      ruin.visible = !whole.visible;
      gate.visible = near;
      for (const mesh of camphors) mesh.visible = near;
      wreck.visible = near;
      crane.visible = !near;
      for (const mesh of ships) mesh.visible = !near;
      vigil.visible = night;
      if (look !== index) {
        look = index;
        stage.mood(night ? NIGHT : ash ? AFTER : MIDDAY, 3);
        env.uCover.value = night ? 0 : ash ? 0.5 : 0.52;
        env.uSlab.value.set(ash ? 0.6 : 1.9, ash ? 1.5 : 2.6);
        env.uGap.value = ash ? 0 : 1;
        env.uGapSize.value.set(1.2, 3.8);
        if (index === 1) stage.shadow(...CHURCH, 0.16, churchY);
        else if (index === 11) stage.shadow(...SHRINE, 0.034, shrineY);
        else if (index === 12) stage.shadow(...CHURCH, 0.06, churchY);
        else if (night) stage.shadow(bellX, bellZ, 0.034, bellY);
      } else if (age > 0 && age < 12) stage.sun.shadow.needsUpdate = true;

      if (near) {
        applyBurst(stage, SPEC, 0);
        env.uShock.value = 60;
        env.uHole.value = 0;
      } else applyBurst(stage, SPEC, age, t < FAST ? 0 : worldAge(shot.at));
      ground.uniforms.uAsh.value = age > 0 ? 1 : 0;
      ground.uniforms.uRing.value =
        age > 0 && age < 60 ? 1 - ramp(7, 16, age) : 0;
      ground.uniforms.uFires.value = night
        ? 0
        : ash
          ? 0.05
          : 1.6 * ramp(3, 11, age) * (1 - ramp(40, 200, age));
      smoke.update(ash ? 60 + t : age - 2, ash ? 0.9 : 0);
      stage.rim = age > 0.05 && age < 14 ? 1 - ramp(3, 12, age) : 0;
      sortie.update(t, shot, index);

      const since = age - ARRIVAL;
      const shake = since > 0 && t < FAST ? 0.0055 * Math.exp(-since * 1.1) : 0;
      frameShot(stage.camera, shot, t, shake);

      if (night) {
        const s = t - EVE;
        const push = ramp(0.6, 1.9, s) * (1 - ramp(10.5, 12, s) * 0.5);
        swing.rotation.x =
          Math.sin(((s - 1.6) / 3.6) * Math.PI * 2 + 1.57) * 0.34 * push;
        lamps.forEach((light, i) => {
          light.intensity =
            0.0006 *
            light.userData.power *
            (0.86 + 0.14 * Math.sin(t * 9.1 + i * 2) * Math.sin(t * 5.3 + i));
        });
      } else for (const light of lamps) light.intensity = 0;

      stage.exposure = night ? 2.1 : ash ? 1.65 : 1.7;
      stage.saturation = ash ? 0.86 : night ? 0.94 : 1.24;
      stage.vignette = near ? 0.4 : 0.2;
      stage.bloom = night ? 0.06 : 0.03;
      stage.flash = 0;
      if (age > 0 && age < 60) {
        const shut = ramp(0, 0.22, age) * (1 - ramp(1.4, 6.5, age));
        stage.exposure = 1.7 - 1.5 * shut;
        stage.flash = 0.94 * (1 - ramp(0.04, 0.95, age));
      }
    };
  },
};

export default scene;
