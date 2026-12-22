import type { BufferGeometry } from "three";
import {
  ball,
  box,
  cone,
  dome,
  model,
  type Part,
  plan,
  rod,
} from "../../arsenal/parts";
import { beam } from "./dome";
import { noise } from "./shots";

const M = 0.001;
const BRICK = 0xa07a68;
const DARK = 0x846253;
const STONE = 0xb7aa92;
const SLATE = 0x4b5056;

interface Arcade {
  height: number;
  bays: number;
  sill: number;
  spring: number;
  width: number;
  depth?: number;
  hex?: number;
  base?: number;
  glass?: boolean;
  keep?: (u: number) => number;
}

function arcade(
  parts: Part[],
  a: [number, number],
  b: [number, number],
  wall: Arcade
) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  const step = wall.keep ? 0.32 : 0.5;
  const count = Math.round(length / step);
  const bay = length / wall.bays;
  const depth = wall.depth ?? 0.9;
  const hex = wall.hex ?? BRICK;
  const base = wall.base ?? 0;
  const put = (
    from: number,
    to: number,
    y0: number,
    y1: number,
    d: number,
    tint: number
  ) => {
    if (y1 - y0 < 0.05) return;
    const u = (from + to) / 2 / length;
    parts.push(
      box((to - from) * M, (y1 - y0) * M, d * M, tint, {
        x: (a[0] + (b[0] - a[0]) * u) * M,
        y: (base + (y0 + y1) / 2) * M,
        z: (a[1] + (b[1] - a[1]) * u) * M,
        ry,
      })
    );
  };
  let run = -1;
  const flush = (to: number) => {
    if (run >= 0) put(run, to, 0, wall.height, depth, hex);
    run = -1;
  };
  for (let i = 0; i < count; i++) {
    const s = i * step;
    const mid = s + step / 2;
    const off = Math.abs((mid % bay) - bay / 2);
    const top = wall.height * (wall.keep?.(mid / length) ?? 1);
    const open = off < wall.width / 2;
    if (!open && !wall.keep) {
      if (run < 0) run = s;
      continue;
    }
    flush(s);
    if (!open) {
      put(s, s + step, 0, top, depth, i % 3 ? hex : DARK);
      continue;
    }
    const crown = wall.spring + Math.sqrt((wall.width / 2) ** 2 - off ** 2);
    put(s, s + step, 0, Math.min(top, wall.sill), depth, hex);
    if (top > crown) put(s, s + step, crown, top, depth, hex);
    if (wall.glass) put(s, s + step, wall.sill, crown, depth * 0.3, 0x2a3238);
  }
  flush(length);
}

function tower(parts: Part[], x: number, z: number) {
  const half = 3.4;
  const corners: [number, number][] = [
    [x - half, z + half],
    [x + half, z + half],
    [x + half, z - half],
    [x - half, z - half],
  ];
  corners.forEach((corner, i) => {
    const next = corners[(i + 1) % 4]!;
    arcade(parts, corner, next, {
      height: 9,
      bays: 1,
      sill: 3,
      spring: 5.6,
      width: 1.6,
      glass: true,
    });
    arcade(parts, corner, next, {
      base: 9,
      height: 8.2,
      bays: 2,
      sill: 1.6,
      spring: 5,
      width: 1.5,
      glass: true,
    });
    arcade(parts, corner, next, {
      base: 17.2,
      height: 6.4,
      bays: 2,
      sill: 0.8,
      spring: 3.6,
      width: 1.7,
    });
    parts.push(
      rod(0.5 * M, 24 * M, DARK, {
        x: corner[0] * M,
        y: 12 * M,
        z: corner[1] * M,
      })
    );
  });
  for (const y of [9, 17.2, 23.6])
    parts.push(
      box(7.6 * M, 0.5 * M, 7.6 * M, STONE, { x: x * M, y: y * M, z: z * M })
    );
  parts.push(
    rod(3 * M, 1.8 * M, STONE, { x: x * M, y: 24.6 * M, z: z * M }, 12),
    dome(3.1 * M, SLATE, { x: x * M, y: 25.4 * M, z: z * M, sy: 1.15 }, 16),
    rod(0.5 * M, 1.4 * M, STONE, { x: x * M, y: 29.2 * M, z: z * M }, 8),
    box(0.14 * M, 2 * M, 0.14 * M, 0xd8cfb8, {
      x: x * M,
      y: 30.8 * M,
      z: z * M,
    }),
    box(1.1 * M, 0.14 * M, 0.14 * M, 0xd8cfb8, {
      x: x * M,
      y: 31.1 * M,
      z: z * M,
    })
  );
}

export function cathedral(): BufferGeometry {
  const parts: Part[] = [];
  tower(parts, -9.2, 0);
  tower(parts, 9.2, 0);
  arcade(parts, [-6, 2.6], [6, 2.6], {
    height: 8,
    bays: 3,
    sill: 0,
    spring: 3.4,
    width: 2.4,
    glass: true,
  });
  arcade(parts, [-6, 2.6], [6, 2.6], {
    base: 8,
    height: 7.4,
    bays: 1,
    sill: 1.4,
    spring: 3.4,
    width: 4,
    glass: true,
  });
  parts.push(
    box(12 * M, 0.5 * M, 1.3 * M, STONE, { y: 8 * M, z: 2.7 * M }),
    box(12 * M, 0.5 * M, 1.3 * M, STONE, { y: 15.4 * M, z: 2.7 * M })
  );
  for (const side of [-1, 1]) {
    const x = side * 12;
    arcade(parts, [x, -4], [x, -56], {
      height: 8,
      bays: 9,
      sill: 2.4,
      spring: 5,
      width: 2,
      glass: true,
    });
    arcade(parts, [side * 7, -4], [side * 7, -56], {
      base: 9.4,
      height: 5,
      bays: 9,
      sill: 1.2,
      spring: 2.6,
      width: 1.6,
      glass: true,
    });
    for (let i = 0; i <= 9; i++)
      parts.push(
        box(1.5 * M, 7.2 * M, 0.9 * M, DARK, {
          x: side * 12.7 * M,
          y: 3.6 * M,
          z: (-4 - (i * 52) / 9) * M,
        })
      );
    parts.push(
      box(6 * M, 0.35 * M, 53 * M, SLATE, {
        x: side * 9.7 * M,
        y: 8.9 * M,
        z: -30 * M,
        rz: side * -0.3,
      })
    );
  }
  parts.push(
    box(14.6 * M, 0.4 * M, 54 * M, STONE, { y: 14.4 * M, z: -30 * M }),
    box(9.4 * M, 0.35 * M, 54 * M, SLATE, {
      x: -3.9 * M,
      y: 17 * M,
      z: -30 * M,
      rz: 0.6,
    }),
    box(9.4 * M, 0.35 * M, 54 * M, SLATE, {
      x: 3.9 * M,
      y: 17 * M,
      z: -30 * M,
      rz: -0.6,
    }),
    rod(7 * M, 13 * M, BRICK, { y: 6.5 * M, z: -57 * M }, 14),
    cone(7.6 * M, 4.4 * M, SLATE, { y: 15.2 * M, z: -57 * M }, 14)
  );
  return model(parts);
}

function drift(v: number) {
  const i = Math.floor(v);
  const f = v - i;
  return noise(i) + (noise(i + 1) - noise(i)) * f * f * (3 - 2 * f);
}

export function cathedralRuin(): BufferGeometry {
  const parts: Part[] = [];
  const crumble =
    (seed: number, low: number, high: number, fall = 1) =>
    (u: number) =>
      Math.max(
        0.05,
        low +
          (high - low) * Math.max(0, 1 - Math.abs(u - 0.5) * 2 * fall) +
          (drift(u * 7 + seed) - 0.5) * 0.42 +
          (drift(u * 21 + seed * 3) - 0.5) * 0.16 +
          (noise(Math.floor(u * 90) + seed * 5) - 0.5) * 0.045
      );
  arcade(parts, [-12.6, 2.6], [12.6, 2.6], {
    height: 15,
    bays: 5,
    sill: 0,
    spring: 3.6,
    width: 2.7,
    depth: 1.5,
    keep: crumble(4, 0.28, 0.86, 0.9),
  });
  arcade(parts, [12, 1], [12, -34], {
    height: 13,
    bays: 6,
    sill: 2.4,
    spring: 5.2,
    width: 2.2,
    depth: 1.2,
    keep: (u) => Math.max(0.04, crumble(9, 0.3, 0.62)(u) * (1.35 - u * 1.1)),
  });
  arcade(parts, [-12, 1], [-12, -18], {
    height: 9,
    bays: 3,
    sill: 2.4,
    spring: 5.2,
    width: 2.2,
    depth: 1.2,
    keep: (u) => Math.max(0.04, 0.5 * (1 - u) + noise(u * 30 + 2) * 0.24),
  });
  for (let i = 0; i < 9; i++) {
    const h = 0.8 + noise(i * 5.1) ** 2 * 6;
    parts.push(
      rod(
        0.62 * M,
        h * M,
        STONE,
        {
          x: (i % 2 ? 6.4 : -6.4) * M,
          y: (h / 2) * M,
          z: (-5 - Math.floor(i / 2) * 7) * M,
          rz: (noise(i) - 0.5) * 0.08,
        },
        9
      )
    );
  }
  for (const side of [-1, 1])
    parts.push(
      box(1.9 * M, 1.1 * M, 1.9 * M, STONE, {
        x: side * 15.4 * M,
        y: 0.55 * M,
        z: 5.4 * M,
      })
    );
  return model(parts);
}

export function rubble(): BufferGeometry {
  return model([box(1, 1, 1, 0xffffff, { y: 0.4, rz: 0.16, rx: 0.1 })]);
}

export function halfTorii(): BufferGeometry {
  const grey = 0x8f8b82;
  const warm = 0xa09a8d;
  return model([
    rod(0.33 * M, 4.6 * M, grey, { x: 1.55 * M, y: 2.3 * M }, 12, 0.27 * M),
    rod(0.5 * M, 0.5 * M, warm, { x: 1.55 * M, y: 0.25 * M }, 12),
    box(2.5 * M, 0.34 * M, 0.3 * M, grey, { x: 1.35 * M, y: 3.62 * M }),
    box(2.75 * M, 0.34 * M, 0.46 * M, warm, { x: 1.35 * M, y: 4.62 * M }),
    box(2.95 * M, 0.3 * M, 0.62 * M, grey, {
      x: 1.42 * M,
      y: 4.92 * M,
      rz: 0.035,
    }),
    box(0.34 * M, 0.72 * M, 0.2 * M, warm, { x: 0.32 * M, y: 4.13 * M }),
    rod(0.33 * M, 2.7 * M, grey, {
      x: -1.9 * M,
      y: 0.3 * M,
      z: 1.5 * M,
      rz: Math.PI / 2 - 0.05,
      ry: 0.5,
    }),
    rod(0.33 * M, 1.5 * M, warm, {
      x: -3.7 * M,
      y: 0.28 * M,
      z: -0.5 * M,
      rz: Math.PI / 2,
      ry: -0.7,
    }),
    box(1.9 * M, 0.4 * M, 0.5 * M, warm, {
      x: -1.2 * M,
      y: 0.2 * M,
      z: -1.6 * M,
      ry: 0.9,
      rz: 0.06,
    }),
    box(5.4 * M, 0.16 * M, 1.6 * M, 0x7d786d, { y: 0.02 * M }),
  ]);
}

export function burntCamphor(seed: number): BufferGeometry {
  const parts: Part[] = [];
  const bark = 0x29231e;
  const ash = 0x4a4038;
  const grow = (
    from: [number, number, number],
    yaw: number,
    pitch: number,
    length: number,
    radius: number,
    depth: number,
    key: number
  ) => {
    const steps = depth === 0 ? 5 : 3;
    let at = from;
    let r = radius;
    for (let i = 0; i < steps; i++) {
      const bend = (noise(key * 7.3 + i) - 0.5) * 0.34;
      const l = length / steps;
      const to: [number, number, number] = [
        at[0] + Math.cos(yaw + bend) * Math.cos(pitch + bend) * l,
        at[1] + Math.sin(pitch + bend * 0.6) * l,
        at[2] + Math.sin(yaw + bend) * Math.cos(pitch + bend) * l,
      ];
      parts.push(beam(at, to, r, i % 2 ? bark : ash, depth ? 5 : 9));
      at = to;
      r *= depth ? 0.8 : 0.9;
      if (depth < 2 && i >= (depth ? 1 : 2) && noise(key * 3.1 + i) > 0.22)
        for (let k = 0; k < (depth ? 1 : 2); k++)
          grow(
            at,
            yaw + noise(key + i * 5 + k * 11) * 6.28,
            0.5 + noise(key * 2 + i + k) * 0.6,
            length * (0.34 + noise(key + k + i * 3) * 0.16),
            r * 0.55,
            depth + 1,
            key * 5 + i * 13 + k * 29 + 1
          );
    }
  };
  grow([0, -0.3 * M, 0], seed, 1.42, 15 * M, 1.15 * M, 0, seed);
  return model(parts);
}

export function bellFrame(): BufferGeometry {
  const wood = 0x6a5238;
  const parts: Part[] = [];
  const top: [number, number, number] = [0, 3.7 * M, 0];
  for (const [x, z] of [
    [-1.5, 1.05],
    [1.55, 0.95],
    [0.1, -1.75],
  ] as const)
    parts.push(
      beam(
        [x * M, 0, z * M],
        [x * -0.12 * M, 3.95 * M, z * -0.12 * M],
        0.085 * M,
        wood,
        8
      )
    );
  for (let i = 0; i < 5; i++)
    parts.push(
      rod(
        0.17 * M,
        0.05 * M,
        0xb09a72,
        { y: top[1] - 0.14 * M + i * 0.055 * M },
        10
      )
    );
  return model(parts);
}

export function churchBell(): BufferGeometry {
  const bronze = 0x5f5a3c;
  const bright = 0x8a7c4c;
  const ring = (y: number, r: number, h: number, top: number, hex: number) =>
    rod(r * M, h * M, hex, { y: y * M }, 28, top * M);
  return model([
    ring(-1.36, 0.6, 0.1, 0.57, bright),
    ring(-1.22, 0.57, 0.18, 0.5, bronze),
    ring(-1.03, 0.5, 0.2, 0.435, bronze),
    ring(-0.8, 0.435, 0.26, 0.385, bronze),
    ring(-0.66, 0.395, 0.03, 0.395, bright),
    ring(-0.52, 0.385, 0.3, 0.34, bronze),
    ring(-0.36, 0.355, 0.03, 0.355, bright),
    ring(-0.29, 0.34, 0.14, 0.2, bronze),
    ball(0.1 * M, bright, { y: -1.4 * M }),
    rod(0.03 * M, 0.5 * M, 0x2b2b28, { y: -0.02 * M }, 6),
  ]);
}

export function freighter(): BufferGeometry {
  const hull: [number, number][] = [
    [-0.07, 0.48],
    [0.07, 0.48],
    [0.075, -0.3],
    [0.05, -0.42],
    [0, -0.5],
    [-0.05, -0.42],
    [-0.075, -0.3],
  ];
  const parts: Part[] = [
    plan(hull, 0.055, 0x3b4146),
    plan(hull, 0.012, 0x7d7466, { y: 0.055 }),
    box(0.1, 0.05, 0.15, 0xb8b1a0, { y: 0.09, z: -0.02 }),
    box(0.075, 0.03, 0.08, 0xa79f8c, { y: 0.13, z: 0.01 }),
    rod(0.022, 0.1, 0x2c2e30, { y: 0.18, z: -0.045 }, 10),
    box(0.11, 0.03, 0.07, 0xa79f8c, { y: 0.075, z: -0.4 }),
  ];
  for (const z of [0.27, -0.22])
    parts.push(
      rod(0.006, 0.26, 0x5a5448, { y: 0.19, z }, 6),
      beam([0, 0.1, z], [0.045, 0.24, z + 0.11], 0.004, 0x5a5448),
      beam([0, 0.1, z], [-0.045, 0.24, z - 0.11], 0.004, 0x5a5448)
    );
  return model(parts);
}

export function hammerCrane(): BufferGeometry {
  const steel = 0x59686a;
  const parts: Part[] = [];
  const legs: [number, number][] = [
    [-7, -7],
    [7, -7],
    [7, 7],
    [-7, 7],
  ];
  legs.forEach(([x, z], i) => {
    const [nx, nz] = legs[(i + 1) % 4]!;
    parts.push(
      beam(
        [x * M, 0, z * M],
        [x * 0.6 * M, 46 * M, z * 0.6 * M],
        0.8 * M,
        steel
      )
    );
    for (let f = 0; f < 4; f++) {
      const a = 1 - f * 0.1;
      const b = 1 - (f + 1) * 0.1;
      parts.push(
        beam(
          [x * a * M, f * 11.5 * M, z * a * M],
          [nx * b * M, (f + 1) * 11.5 * M, nz * b * M],
          0.32 * M,
          steel
        ),
        beam(
          [x * b * M, (f + 1) * 11.5 * M, z * b * M],
          [nx * b * M, (f + 1) * 11.5 * M, nz * b * M],
          0.36 * M,
          steel
        )
      );
    }
  });
  for (const x of [-2.6, 2.6]) {
    for (const y of [48, 55])
      parts.push(
        box(0.9 * M, 0.9 * M, 74 * M, steel, {
          x: x * M,
          y: y * M,
          z: 12 * M,
        })
      );
    for (let i = 0; i < 12; i++)
      parts.push(
        beam(
          [x * M, (i % 2 ? 55 : 48) * M, (-25 + i * 6.2) * M],
          [x * M, (i % 2 ? 48 : 55) * M, (-18.8 + i * 6.2) * M],
          0.3 * M,
          steel
        )
      );
  }
  parts.push(
    box(8 * M, 6 * M, 9 * M, 0x6d7674, { y: 51 * M, z: -21 * M }),
    box(9 * M, 2.4 * M, 9 * M, steel, { y: 46.5 * M })
  );
  return model(parts);
}
