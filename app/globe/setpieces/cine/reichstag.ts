import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
} from "three";
import { box, HALF_PI, type Part, part, rod } from "../../arsenal/parts";
import { beam } from "./dome";
import { lit } from "./env";
import { Mason, type P3 } from "./mason";
import { bone } from "./monuments";
import { loft } from "./planes";
import { noise } from "./shots";
import type { CineStage } from "./stage";
import { fuse, type Smooth } from "./superfort";

const STONE = 0x9b907b;
const LIGHT = 0xaea38c;
const DARK = 0x191613;
const PLUG = 0x5f4a3c;
const IRON = 0x3a332d;

export const STEPS = { half: 17, foot: 27, head: 10.5, high: 7.2, count: 24 };
export const PORCH = { half: 16.5, front: 9.2, floor: 7.2, top: 19.2 };
export const CREST = { y: 33.4, z: 3.2 };
export const DOME = { z: -45, base: 27.5 };

type Map3 = (u: number, y: number, out: number) => P3;

export function reichstag(today: boolean): BufferGeometry {
  const stone = new Mason();
  const rnd = (n: number) => noise(n * 3.17 + 5);
  const hue = today ? 0xb3a890 : STONE;
  const pale = today ? 0xc2b8a0 : LIGHT;
  const pane = today ? 0x22303a : DARK;
  const slab = (
    map: Map3,
    [u0, u1]: [number, number],
    [y0, y1]: [number, number],
    [o0, o1]: [number, number],
    hex: number
  ) =>
    stone.hex(
      [
        map(u0, y0, o0),
        map(u1, y0, o0),
        map(u1, y0, o1),
        map(u0, y0, o1),
        map(u0, y1, o0),
        map(u1, y1, o0),
        map(u1, y1, o1),
        map(u0, y1, o1),
      ],
      hex
    );
  const front: Map3 = (u, y, o) => [u, y, o];
  const side =
    (s: number): Map3 =>
    (u, y, o) => [s * (64 + o), y, -44 + u];
  const rear: Map3 = (u, y, o) => [u, y, -88 - o];
  const shut = (n: number) => (today ? pane : rnd(n) > 0.42 ? PLUG : pane);

  const range = (
    map: Map3,
    from: number,
    to: number,
    count: number,
    n0: number
  ) => {
    const bay = (to - from) / count;
    for (let i = 0; i < count; i++) {
      const u0 = from + i * bay;
      const u1 = u0 + bay;
      const mid = (u0 + u1) / 2;
      const n = n0 + i * 13;
      const half = 1.75;
      for (const [y0, y1, w0, h0, h1] of [
        [0, 7.2, 1.35, 2.2, 5.3],
        [7.2, 16.2, half, 8.4, 14.9],
        [16.2, 20.4, 1.3, 17, 19.4],
      ] as const) {
        slab(map, [u0, mid - w0], [y0, y1], [-1.6, 0], hue);
        slab(map, [mid + w0, u1], [y0, y1], [-1.6, 0], hue);
        slab(map, [mid - w0, mid + w0], [y0, h0], [-1.6, 0], hue);
        slab(map, [mid - w0, mid + w0], [h1, y1], [-1.6, 0], hue);
        const plug = shut(n + y0);
        if (plug === PLUG) {
          slab(map, [mid - w0, mid + w0], [h0, h1 - 0.5], [-1.5, -0.9], PLUG);
          slab(
            map,
            [mid - 0.25, mid + 0.25],
            [h0 + (h1 - h0) * 0.45, h0 + (h1 - h0) * 0.6],
            [-0.9, -0.88],
            DARK
          );
        } else {
          slab(map, [mid - w0, mid + w0], [h0, h1], [-1.6, -1.35], pane);
          if (today) {
            slab(
              map,
              [mid - 0.09, mid + 0.09],
              [h0, h1],
              [-1.35, -1.2],
              0x4d4a44
            );
            slab(
              map,
              [mid - w0, mid + w0],
              [h0 + (h1 - h0) * 0.66, h0 + (h1 - h0) * 0.7],
              [-1.35, -1.2],
              0x4d4a44
            );
          }
        }
      }
      slab(map, [mid - 2.35, mid + 2.35], [7.9, 8.4], [0, 0.45], pale);
      slab(map, [mid - 2.5, mid + 2.5], [15.1, 15.75], [0, 0.6], pale);
      for (const s of [-1, 1])
        slab(
          map,
          [mid + s * 2.1 - 0.22, mid + s * 2.1 + 0.22],
          [8.4, 15.1],
          [0, 0.3],
          pale
        );
      for (const u of [u0 + 0.62, u1 - 0.62]) {
        slab(map, [u - 0.72, u + 0.72], [7.2, 8.1], [0, 1.25], hue);
        column(stone, map, u, 0.66, 8.1, 18.6, 0.6, 9, pale);
        slab(map, [u - 0.78, u + 0.78], [18.6, 19.5], [0, 1.3], pale);
      }
      for (let k = 1; k < 7; k++)
        slab(map, [u0, u1], [k * 1.02, k * 1.02 + 0.06], [0, 0.06], 0x6f6656);
    }
    slab(map, [from, to], [6.7, 7.3], [0, 1.4], pale);
    slab(map, [from, to], [20.4, 22.2], [-1.6, 1.0], hue);
    slab(map, [from, to], [22.2, 23.1], [-1.6, 1.9], pale);
    const n = Math.round((to - from) / 2.4);
    for (let i = 0; i < n; i++) {
      const u = from + ((i + 0.5) * (to - from)) / n;
      if (!today && rnd(n0 + i * 7.7) < 0.3) continue;
      slab(map, [u - 0.55, u + 0.55], [23.1, 24.9], [-0.6, 0.9], hue);
      slab(map, [u - 1.2, u + 1.2], [24.9, 25.4], [-0.7, 1.1], pale);
    }
  };
  range(front, -52, -17.5, 5, 10);
  range(front, 17.5, 52, 5, 90);
  range(side(-1), -29, 29, 7, 170);
  range(side(1), -29, 29, 7, 270);
  range(rear, -52, 52, 13, 370);

  for (const [sx, sz] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ] as const) {
    const cx = sx * 60.5;
    const cz = sz > 0 ? -5.5 : -82.5;
    const half = 8.5;
    for (const [ax, az] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ] as const) {
      const map: Map3 = (u, y, o) => [
        cx + ax * (half + o) + az * u,
        y,
        cz + az * (half + o) - ax * u,
      ];
      const n = 500 + cx + cz + ax * 7 + az * 3;
      for (const [y0, y1, w, h0, h1] of [
        [0, 7.2, 1.5, 2.2, 5.4],
        [7.2, 20.4, 2.1, 8.8, 17.4],
        [20.4, 33.5, 1.9, 24.6, 30.4],
      ] as const) {
        slab(map, [-half, -w], [y0, y1], [-1.6, 0], hue);
        slab(map, [w, half], [y0, y1], [-1.6, 0], hue);
        slab(map, [-w, w], [y0, h0], [-1.6, 0], hue);
        slab(map, [-w, w], [h1, y1], [-1.6, 0], hue);
        slab(map, [-w, w], [h0, h1], [-1.6, -1.2], shut(n + y0));
        slab(map, [-w - 0.7, w + 0.7], [h1, h1 + 0.8], [0, 0.6], pale);
        slab(map, [-w - 0.6, w + 0.6], [h0 - 0.5, h0], [0, 0.5], pale);
        for (const s of [-1, 1]) {
          slab(
            map,
            [s * 6.9 - 1.15, s * 6.9 + 1.15],
            [y0 + 0.3, y1],
            [0, 0.55],
            pale
          );
          if (y0 > 0)
            slab(
              map,
              [s * 4.2 - 0.6, s * 4.2 + 0.6],
              [y0 + 0.3, y1],
              [0, 0.4],
              hue
            );
        }
      }
      slab(map, [-half - 0.4, half + 0.4], [6.7, 7.3], [0, 1.0], pale);
      slab(map, [-half, half], [20.4, 22], [0, 1.0], hue);
      slab(map, [-half, half], [22, 22.9], [0, 1.6], pale);
      slab(map, [-half, half], [33.5, 35.2], [-1.6, 0.9], hue);
      slab(map, [-half, half], [35.2, 36.1], [-1.6, 1.7], pale);
      slab(map, [-half + 0.6, half - 0.6], [36.1, 40], [-1.9, -0.3], hue);
      slab(map, [-half + 0.4, half - 0.4], [40, 40.6], [-2, 0.1], pale);
      for (const s of [-1, 1])
        slab(
          map,
          [s * 7.4 - 0.9, s * 7.4 + 0.9],
          [36.1, 37.8],
          [-1.0, 0.9],
          pale
        );
    }
  }

  slab(front, [-64, 64], [22.4, 23], [-88, -1.6], today ? 0x77736a : 0x443d35);
  slab(front, [-17.5, 17.5], [0, 27], [-1.8, 0], hue);
  for (const u of [-9.4, 0, 9.4])
    slab(
      front,
      [u - 2.1, u + 2.1],
      [PORCH.floor, PORCH.floor + 7.2],
      [0, 0.12],
      today ? 0x1d262c : DARK
    );
  slab(front, [-17.5, 17.5], [0, PORCH.floor], [0, 10.5], hue);
  for (const s of [-1, 1]) {
    slab(
      front,
      [s * 15.2 - 1.6, s * 15.2 + 1.6],
      [PORCH.floor, PORCH.top],
      [0, 1.3],
      hue
    );
    slab(front, [s * 19.3 - 2.2, s * 19.3 + 2.2], [0, 8.2], [0, 26.5], hue);
    slab(front, [s * 19.3 - 2.5, s * 19.3 + 2.5], [8.2, 8.9], [-0, 27], pale);
  }
  for (let i = 0; i < 6; i++) {
    const u = (i - 2.5) * 5.75;
    slab(
      front,
      [u - 1.35, u + 1.35],
      [PORCH.floor, PORCH.floor + 0.5],
      [PORCH.front - 2.7, PORCH.front],
      pale
    );
    column(
      stone,
      front,
      u,
      PORCH.front - 1.35,
      PORCH.floor + 0.5,
      PORCH.top - 1.1,
      1.02,
      16,
      pale
    );
    slab(
      front,
      [u - 1.4, u + 1.4],
      [PORCH.top - 1.1, PORCH.top],
      [PORCH.front - 2.75, PORCH.front + 0.05],
      pale
    );
  }
  const half = PORCH.half;
  slab(front, [-half, half], [PORCH.top, 21.6], [0, PORCH.front], hue);
  slab(
    front,
    [-half - 0.7, half + 0.7],
    [21.6, 22.6],
    [0, PORCH.front + 0.9],
    pale
  );
  const peak = 28.4;
  stone.hex(
    [
      [-half, 22.6, 0],
      [half, 22.6, 0],
      [half, 22.6, PORCH.front - 0.6],
      [-half, 22.6, PORCH.front - 0.6],
      [-0.1, peak - 0.6, 0],
      [0.1, peak - 0.6, 0],
      [0.1, peak - 0.6, PORCH.front - 0.6],
      [-0.1, peak - 0.6, PORCH.front - 0.6],
    ],
    hue
  );
  for (const s of [-1, 1])
    stone.hex(
      [
        [s * (half + 0.8), 22.5, 0],
        [0, peak - 0.3, 0],
        [0, peak - 0.3, PORCH.front + 0.8],
        [s * (half + 0.8), 22.5, PORCH.front + 0.8],
        [s * (half + 0.8), 23.4, 0],
        [0, peak + 0.6, 0],
        [0, peak + 0.6, PORCH.front + 0.8],
        [s * (half + 0.8), 23.4, PORCH.front + 0.8],
      ],
      pale
    );
  for (let i = 0; i < 26; i++) {
    const u = (rnd(700 + i) - 0.5) * 22;
    const tall = (1 - Math.abs(u) / half) * 4.6;
    slab(
      front,
      [u - 0.5, u + 0.5],
      [22.8, 22.8 + tall * (0.5 + 0.4 * rnd(740 + i))],
      [PORCH.front - 0.6, PORCH.front - 0.1],
      pale
    );
  }
  slab(front, [-13, 13], [23, 31.2], [-8, -0.6], hue);
  slab(front, [-13.8, 13.8], [31.2, 32.2], [-8.6, 0.2], pale);
  if (!today) {
    slab(front, [-8.2, 8.2], [23, 29.3], [-1, 8.4], hue);
    slab(front, [-8.7, 8.7], [29.3, 30], [-1, 8.9], pale);
    slab(front, [-6.3, 6.3], [30, 32.7], [-1, 7.5], hue);
    slab(front, [-6.8, 6.8], [32.7, CREST.y], [-1, 8], pale);
  }

  for (let i = 0; i < STEPS.count; i++) {
    const z =
      STEPS.head +
      ((STEPS.foot - STEPS.head) * (STEPS.count - i)) / STEPS.count;
    const y = (STEPS.high * (i + 1)) / STEPS.count;
    slab(
      front,
      [-STEPS.half, STEPS.half],
      [y - 0.5, y],
      [10.4, z],
      i % 2 ? pale : hue
    );
  }
  if (!today)
    for (const [x, z] of [
      [-30, -20],
      [28, -26],
      [-34, -58],
      [36, -62],
      [6, -72],
    ] as const)
      stone.hex(
        [
          [x - 7, 22.8, z - 5],
          [x + 7, 22.8, z - 5],
          [x + 7, 22.8, z + 5],
          [x - 7, 22.8, z + 5],
          [x - 6, 26 + rnd(x) * 3, z - 4],
          [x + 5, 24.5, z - 4],
          [x + 6, 25 + rnd(z) * 2, z + 4],
          [x - 5, 24.4, z + 4],
        ],
        0x39322b
      );
  const drum: [number, number] = today ? [0, 0] : [19.5, 17];
  if (!today)
    for (const [ax, az] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ] as const) {
      const w = ax ? drum[1] : drum[0];
      const d = ax ? drum[0] : drum[1];
      const map: Map3 = (u, y, o) => [
        ax * (d + o) + az * u,
        y,
        DOME.z + az * (d + o) - ax * u,
      ];
      const count = 7;
      for (let i = 0; i < count; i++) {
        const u0 = -w + (i * 2 * w) / count;
        const u1 = u0 + (2 * w) / count;
        const mid = (u0 + u1) / 2;
        slab(map, [u0, mid - 1.5], [22, 33], [-1.2, 0], hue);
        slab(map, [mid + 1.5, u1], [22, 33], [-1.2, 0], hue);
        slab(map, [mid - 1.5, mid + 1.5], [31, 33], [-1.2, 0], hue);
        slab(map, [u0 - 0.5, u0 + 0.5], [22, 33], [0, 0.7], pale);
      }
      slab(map, [-w - 0.6, w + 0.6], [33, 34.4], [-1.4, 1.1], pale);
    }
  const hard: Part[] = today ? [] : skeleton();
  const soft: Smooth[] = [[stone.build(), hue], ...group(today)];
  return fuse(soft, hard);
}

function column(
  stone: Mason,
  map: Map3,
  u: number,
  out: number,
  y0: number,
  y1: number,
  r: number,
  sides: number,
  hex: number
) {
  const ring = (y: number, k: number) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      return map(u + Math.cos(a) * r * k, y, out + Math.sin(a) * r * k);
    });
  const levels = [
    ring(y0, 1.18),
    ring(y0 + 0.3, 1.18),
    ring(y0 + 0.42, 1),
    ring(y0 + (y1 - y0) * 0.4, 0.98),
    ring(y1 - 0.9, 0.85),
    ring(y1 - 0.2, 1.24),
    ring(y1, 1.24),
  ];
  const [a, b, c] = [map(0, 0, 0), map(1, 0, 0), map(0, 0, 1)];
  const flip =
    (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) < 0;
  for (let k = 0; k < levels.length - 1; k++)
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const p = levels[k]!;
      const q = levels[k + 1]!;
      if (flip) stone.quad(p[i]!, p[j]!, q[j]!, q[i]!, hex);
      else stone.quad(p[j]!, p[i]!, q[i]!, q[j]!, hex);
    }
}

function skeleton(): Part[] {
  const parts: Part[] = [];
  const point = (sx: number, sz: number, u: number): P3 => {
    const y = 34.4 + 30.5 * Math.sin(u * HALF_PI) ** 0.9;
    const r = Math.cos(u * HALF_PI) ** 0.72;
    return [sx * (4 + 15 * r), y, DOME.z + sz * (4 + 12.6 * r)];
  };
  const around = (s: number): [number, number] => {
    const k = ((s % 4) + 4) % 4;
    const f = (k % 1) * 2 - 1;
    return k < 1 ? [f, 1] : k < 2 ? [1, -f] : k < 3 ? [-f, -1] : [-1, f];
  };
  const steps = 9;
  const spokes = 28;
  for (let i = 0; i < spokes; i++) {
    const [sx, sz] = around((i / spokes) * 4);
    const main = i % 7 === 0;
    for (let k = 0; k < steps; k++) {
      if (!main && noise(i * 5.1 + k * 3.3) < 0.13) continue;
      parts.push(
        beam(
          point(sx, sz, k / steps),
          point(sx, sz, (k + 1) / steps),
          main ? 0.34 : 0.17,
          IRON
        )
      );
    }
  }
  for (let k = 1; k <= steps; k++)
    for (let i = 0; i < spokes; i++) {
      if (noise(i * 3.7 + k * 9.1) < 0.24) continue;
      const [ax, az] = around((i / spokes) * 4);
      const [bx, bz] = around(((i + 1) / spokes) * 4);
      parts.push(
        beam(point(ax, az, k / steps), point(bx, bz, k / steps), 0.13, IRON)
      );
    }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * 3.6;
    const z = DOME.z + Math.sin(a) * 3.6;
    parts.push(
      beam([x, 64.4, z], [x, 71, z], 0.26, IRON),
      beam([x, 71, z], [0, 75.5, DOME.z], 0.16, IRON)
    );
  }
  parts.push(
    rod(4.3, 0.7, IRON, { y: 64.8, z: DOME.z }, 16),
    rod(4.1, 0.6, IRON, { y: 71, z: DOME.z }, 16)
  );
  return parts;
}

export function horse(hex: number, lift = 0): Smooth[] {
  const leg = (x: number, z: number, bend: number, up: number) =>
    bone(
      [
        [x, 1.35, z, 0.15],
        [x, 0.95, z + bend * 0.32, 0.1],
        [x, 0.72 + up * 0.32, z + bend * 0.42, 0.07],
        [x, 0.38 + up * 0.36, z + bend * 0.2, 0.052],
        [x, 0.1 + up * 0.4, z + bend * 0.14, 0.055],
        [x, 0 + up * 0.4, z + bend * 0.26, 0.075],
      ],
      8,
      3,
      [1, 0, 0]
    );
  return [
    [
      loft(
        [
          { z: -0.86, w: 0.14, h: 0.18, y: 1.52 },
          { z: -0.72, w: 0.27, h: 0.33, y: 1.5 },
          { z: -0.4, w: 0.3, h: 0.36, y: 1.46 },
          { z: 0.05, w: 0.29, h: 0.35, y: 1.42 },
          { z: 0.45, w: 0.27, h: 0.38, y: 1.44 },
          { z: 0.72, w: 0.2, h: 0.32, y: 1.5 },
          { z: 0.84, w: 0.08, h: 0.16, y: 1.54 },
        ],
        16
      ),
      hex,
    ],
    [
      bone(
        [
          [0, 1.44, 0.5, 0.36, 0.66],
          [0, 1.7, 0.78, 0.28, 0.62],
          [0, 1.92, 0.97, 0.21, 0.62],
          [0, 2.06, 1.07, 0.16, 0.7],
        ],
        12,
        4,
        [1, 0, 0]
      ),
      hex,
    ],
    [
      bone(
        [
          [0, 2.14, 1.02, 0.1],
          [0, 2.06, 1.17, 0.15, 0.75],
          [0, 1.87, 1.33, 0.115, 0.75],
          [0, 1.7, 1.46, 0.088],
          [0, 1.62, 1.52, 0.05],
        ],
        10,
        4,
        [1, 0, 0]
      ),
      hex,
    ],
    [
      bone(
        [
          [0, 1.74, 0.32, 0.09, 0.5],
          [0, 1.98, 0.62, 0.13, 0.4],
          [0, 2.17, 0.86, 0.12, 0.4],
          [0, 2.24, 1.03, 0.06, 0.6],
        ],
        8,
        4,
        [1, 0, 0]
      ),
      hex,
    ],
    ...[-1, 1].map((s): Smooth => [
      bone(
        [
          [s * 0.06, 2.14, 1.02, 0.03],
          [s * 0.07, 2.25, 1.04, 0.01],
        ],
        6,
        2,
        [1, 0, 0]
      ),
      hex,
    ]),
    [
      bone(
        [
          [0, 1.62, -0.84, 0.05],
          [0, 1.5, -1.05, 0.08],
          [0, 1.1, -1.12, 0.09],
          [0, 0.75, -1.05, 0.03],
        ],
        8,
        3,
        [1, 0, 0]
      ),
      hex,
    ],
    [leg(-0.16, 0.56, lift ? 0.9 : 0.05, lift), hex],
    [leg(0.16, 0.56, -0.06, 0), hex],
    [leg(-0.16, -0.62, -0.1, 0), hex],
    [leg(0.16, -0.62, 0.06, lift * 0.25), hex],
  ];
}

function group(today: boolean): Smooth[] {
  if (today) return [];
  const BRONZE = 0x4c5145;
  const out: Smooth[] = [];
  const put = (
    list: Smooth[],
    x: number,
    y: number,
    z: number,
    k: number,
    yaw = 0
  ) => {
    for (const [geometry, hex] of list)
      out.push([geometry.scale(k, k, k).rotateY(yaw).translate(x, y, z), hex]);
  };
  put(horse(BRONZE, 1), 0, CREST.y, CREST.z, 2.1);
  const rider = (): Smooth[] => [
    [
      loft(
        [
          { z: 0, w: 0.26, h: 0.3 },
          { z: 0.4, w: 0.17, h: 0.13 },
          { z: 0.85, w: 0.24, h: 0.14 },
          { z: 1.0, w: 0.07, h: 0.07 },
          { z: 1.1, w: 0.1, h: 0.11 },
          { z: 1.3, w: 0.05, h: 0.06 },
        ],
        12
      ).rotateX(-HALF_PI),
      BRONZE,
    ],
    [
      bone(
        [
          [0.22, 0.86, 0, 0.07],
          [0.46, 0.94, 0.16, 0.055],
          [0.58, 1.26, 0.24, 0.05],
        ],
        8,
        3
      ),
      BRONZE,
    ],
  ];
  put(rider(), 0, CREST.y + 3.5, CREST.z - 0.1, 2.1);
  const guard = (s: number): Smooth[] => [
    [
      loft(
        [
          { z: 0, w: 0.3, h: 0.28 },
          { z: 0.9, w: 0.2, h: 0.17 },
          { z: 1.4, w: 0.25, h: 0.15 },
          { z: 1.55, w: 0.07, h: 0.07 },
          { z: 1.66, w: 0.1, h: 0.11 },
          { z: 1.86, w: 0.05, h: 0.06 },
        ],
        12
      ).rotateX(-HALF_PI),
      BRONZE,
    ],
    [
      bone(
        [
          [s * 0.2, 1.38, 0, 0.07],
          [s * 0.42, 1.2, 0.2, 0.055],
          [s * 0.3, 1.3, 0.42, 0.05],
        ],
        8,
        3
      ),
      BRONZE,
    ],
  ];
  for (const s of [-1, 1])
    put(guard(s), s * 3.2, CREST.y, CREST.z + 1.2, 2, s * 0.3);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      for (const cz of [-5.5, -82.5])
        for (const q of [-1, 1])
          put(
            guard(q),
            sx * 60.5 + q * 7.4,
            37.8,
            cz + sz * 7.4,
            1.7,
            sz > 0 ? 0 : Math.PI
          );
  return out;
}

export function glassDome(stage: CineStage) {
  const R = 19.6;
  const H = 23.5;
  const at = (a: number, u: number): P3 => {
    const y = DOME.base + H * Math.sin(u * HALF_PI) ** 0.96;
    const r = R * Math.max(0.17, Math.cos(u * HALF_PI) ** 0.86);
    return [Math.cos(a) * r, y, DOME.z + Math.sin(a) * r];
  };
  const hard: Part[] = [
    part(new CylinderGeometry(21.4, 21.4, 1.2, 56), 0xb9b5aa, {
      y: DOME.base - 0.6,
      z: DOME.z,
    }),
    part(new CylinderGeometry(20.2, 21.0, 4, 56), 0xa9a498, {
      y: DOME.base - 3,
      z: DOME.z,
    }),
  ];
  const ribs = 24;
  const rows = 15;
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2;
    for (let k = 0; k < 12; k++)
      hard.push(
        beam(at(a, k / 12.6), at(a, (k + 1) / 12.6), 0.17, 0xc3c7c8, 4)
      );
  }
  for (let k = 1; k <= rows; k++)
    for (let i = 0; i < ribs * 2; i++)
      hard.push(
        beam(
          at((i / ribs / 2) * Math.PI * 2, k / (rows + 0.8)),
          at(((i + 1) / ribs / 2) * Math.PI * 2, k / (rows + 0.8)),
          0.075,
          0xb4babc,
          3
        )
      );
  const ramp: [P3, P3][] = [];
  for (const s of [0, Math.PI])
    for (let i = 0; i < 74; i++) {
      const path = (u: number, inner: number): P3 => {
        const [, y] = at(0, 0);
        const v = u * 0.62;
        const r = Math.hypot(at(0, v)[0], at(0, v)[2] - DOME.z) - 0.9 - inner;
        const a = s + u * Math.PI * 1.72;
        return [Math.cos(a) * r, y + u * 16.4, DOME.z + Math.sin(a) * r];
      };
      ramp.push([path(i / 74, 0), path(i / 74, 1.9)]);
    }
  const deck = new Mason();
  for (let i = 0; i < ramp.length - 1; i++) {
    if (i === 73) continue;
    const [a, b] = ramp[i]!;
    const [d, c] = ramp[i + 1]!;
    const low = (p: P3): P3 => [p[0], p[1] - 0.35, p[2]];
    const high = (p: P3): P3 => [p[0], p[1] + 1.05, p[2]];
    deck.hex([low(a), low(b), low(c), low(d), a, b, c, d], 0xa8a69e);
    deck.quad(a, d, high(d), high(a), 0x9aa3a6);
    deck.quad(high(a), high(d), d, a, 0x9aa3a6);
  }
  const frame = new Mesh(
    fuse([[deck.build(), 0xffffff]], hard).scale(0.001, 0.001, 0.001),
    lit(stage.env, new MeshLambertMaterial({ vertexColors: true }))
  );
  const facets = new CylinderGeometry(7.4, 1.4, 21, 30, 12, true)
    .translate(0, DOME.base + 9.6, DOME.z)
    .toNonIndexed()
    .scale(0.001, 0.001, 0.001);
  facets.computeVertexNormals();
  const mirror = new Mesh(
    facets,
    lit(stage.env, new MeshLambertMaterial({ color: 0x6d7a82 }), {
      key: "mirrors",
      emissive:
        "{ vec3 look = normalize(vCine - cameraPosition); vec3 up = inverseTransformDirection(normal, viewMatrix); totalEmissiveRadiance += cineSky(reflect(look, up)) * 0.8 + pow(max(dot(reflect(look, up), uSunDir), 0.0), 30.0) * uSunColor * 0.8; }",
    })
  );
  const skin = new BufferGeometry();
  const spots: number[] = [];
  const quads = 48;
  const face = (a: P3, b: P3, c: P3, d: P3) => {
    for (const p of [a, b, c, a, c, d]) spots.push(...p.map((n) => n * 0.001));
  };
  for (let k = 0; k < 14; k++)
    for (let i = 0; i < quads; i++) {
      const a = (i / quads) * Math.PI * 2;
      const b = ((i + 1) / quads) * Math.PI * 2;
      face(
        at(a, k / 14.7),
        at(b, k / 14.7),
        at(b, (k + 1) / 14.7),
        at(a, (k + 1) / 14.7)
      );
    }
  skin.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(spots), 3)
  );
  skin.computeVertexNormals();
  const glass = new Mesh(
    skin,
    lit(
      stage.env,
      new MeshLambertMaterial({
        color: 0xffffff,
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
      }),
      {
        key: "glass",
        vertexHead: "varying vec3 vFace;",
        vertex: "vFace = normal;",
        fragmentHead: "varying vec3 vFace;",
        color: `
{
  vec3 look = normalize(vCine - cameraPosition);
  vec3 up = normalize(vFace);
  if (dot(up, look) > 0.0) up = -up;
  float graze = pow(1.0 - abs(dot(look, up)), 3.0);
  vec3 seen = cineSky(reflect(look, up)) + uSunColor * pow(max(dot(reflect(look, up), uSunDir), 0.0), 260.0) * 3.0;
  diffuseColor = vec4(mix(vec3(0.3, 0.42, 0.45), seen, 0.75), 0.1 + 0.6 * graze);
}`,
        light: "outgoingLight = diffuseColor.rgb;",
      }
    )
  );
  glass.renderOrder = 3;
  for (const mesh of [frame, mirror, glass]) {
    mesh.frustumCulled = false;
    stage.scene.add(mesh);
  }
  frame.castShadow = true;
  return [frame, mirror, glass];
}

export function flagGeometry(rows: number[]): BufferGeometry {
  const list: Smooth[] = [];
  const n = 16;
  rows.forEach((hex, k) => {
    const stone = new Mason();
    const y0 = 0.5 - (k + 1) / rows.length;
    const y1 = 0.5 - k / rows.length;
    for (let i = 0; i < n; i++)
      stone.quad(
        [i / n, y0, 0],
        [(i + 1) / n, y0, 0],
        [(i + 1) / n, y1, 0],
        [i / n, y1, 0],
        hex
      );
    list.push([stone.build(), hex]);
  });
  return fuse(list);
}

export function pole(high: number, r = 0.13): BufferGeometry {
  return fuse(
    [[new SphereGeometry(r * 1.7, 10, 8).translate(0, high, 0), 0xb7b09a]],
    [rod(r, high, 0xc9c6bc, { y: high / 2 }, 10, r * 0.55)]
  );
}

export function bannerTone(hex: number) {
  return new Color(hex);
}

export { box };
