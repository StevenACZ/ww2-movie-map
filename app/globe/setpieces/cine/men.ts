import {
  BufferAttribute,
  BufferGeometry,
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import { type Part, part } from "../../arsenal/parts";
import { aim } from "./aircraft";
import { lit, litDepth } from "./env";
import { loft, type Ring } from "./planes";
import { noise } from "./shots";
import type { CineStage } from "./stage";
import { fuse, type Smooth } from "./superfort";

const BODY = 0;
const LEG = 1;
const ARM = 2;
const SKIRT = 3;
const HEAD = 4;

export interface Kit {
  cloth: number;
  coat: number;
  web: number;
  helmet: number;
  skin: number;
  boot: number;
  wood: number;
  steel: number;
  hair: number;
}

export const BEF: Kit = {
  cloth: 0x5b5138,
  coat: 0x514732,
  web: 0x8a7e58,
  helmet: 0x4b4c37,
  skin: 0xa07a60,
  boot: 0x1d1a17,
  wood: 0x4a3221,
  steel: 0x2a2b2c,
  hair: 0x2c2118,
};

type Knot = [x: number, y: number, z: number, r: number];

export function limb(path: Knot[], sides = 7): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const n = path.length;
  const run = new Vector3();
  const across = new Vector3();
  const over = new Vector3();
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)]!;
    const b = path[Math.min(n - 1, i + 1)]!;
    run.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    across.set(Math.abs(run.x) > 0.8 ? 0 : 1, 0, Math.abs(run.x) > 0.8 ? 1 : 0);
    over.crossVectors(run, across).normalize();
    across.crossVectors(over, run).normalize();
    const [x, y, z, r] = path[i]!;
    for (let j = 0; j < sides; j++) {
      const t = (j / sides) * Math.PI * 2;
      const c = Math.cos(t) * r;
      const s = Math.sin(t) * r;
      position.push(
        x + across.x * c + over.x * s,
        y + across.y * c + over.y * s,
        z + across.z * c + over.z * s
      );
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  for (const [ring, flip] of [
    [0, true],
    [n - 1, false],
  ] as const) {
    const mid = position.length / 3;
    const [x, y, z] = path[ring]!;
    position.push(x, y, z);
    for (let j = 0; j < sides; j++) {
      const a = ring * sides + j;
      const b = ring * sides + ((j + 1) % sides);
      if (flip) index.push(mid, b, a);
      else index.push(mid, a, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function upright(rings: Ring[], sides = 10): BufferGeometry {
  return loft(rings, sides).rotateX(-Math.PI / 2);
}

export function bag(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  sides = 12
): BufferGeometry {
  const ring = (at: number, k: number): Ring => ({
    z: y + at * h,
    w: (w / 2) * k,
    h: (d / 2) * k,
    y: 0,
    square: 5,
  });
  return upright(
    [ring(-0.5, 0.84), ring(-0.42, 1), ring(0.42, 1), ring(0.5, 0.84)],
    sides
  ).translate(x, 0, z);
}

const BRIM = [
  [0.154, -0.016],
  [0.158, -0.006],
  [0.124, 0.012],
  [0.113, 0.034],
  [0.1, 0.066],
  [0.07, 0.094],
  [0.034, 0.107],
  [0, 0.11],
];

export function tinHat(sides = 14): BufferGeometry {
  return new LatheGeometry(
    BRIM.filter((_, i) => sides > 8 || [1, 3, 5, 7].includes(i)).map(
      ([r, y]) => new Vector2(r, y)
    ),
    sides
  );
}

export interface Pose {
  coat?: boolean;
  arms?: "slung" | "up" | "free" | "port";
  pack?: boolean;
  fine?: boolean;
  bare?: boolean;
  bandage?: boolean;
  kit?: Kit;
}

type Tagged = [Smooth | Part, kind: number, side?: number];

export function infantry(pose: Pose = {}): BufferGeometry {
  const {
    coat = false,
    arms = "slung",
    pack = true,
    fine = true,
    bare = false,
    bandage = false,
    kit = BEF,
  } = pose;
  const n = fine ? 10 : 6;
  const m = fine ? 7 : 5;
  const wool = coat ? kit.coat : kit.cloth;
  const list: Tagged[] = [];
  const add = (geometry: BufferGeometry, hex: number, kind = BODY, side = 0) =>
    list.push([[geometry, hex], kind, side]);

  for (const side of [-1, 1]) {
    const x = side * 0.1;
    add(
      loft(
        [
          { z: -0.11, w: 0.034, h: 0.03, y: 0.045 },
          { z: -0.06, w: 0.044, h: 0.05, y: 0.055 },
          { z: 0.05, w: 0.049, h: 0.042, y: 0.046 },
          { z: 0.15, w: 0.045, h: 0.028, y: 0.032 },
          { z: 0.185, w: 0.024, h: 0.016, y: 0.026 },
        ],
        m
      ).translate(x, 0, 0),
      kit.boot,
      LEG,
      side
    );
    add(
      limb(
        [
          [side * 0.09, 0.96, 0, 0.1],
          [x, 0.72, 0.006, 0.09],
          [x, 0.5, 0.012, 0.069],
          [x, 0.36, -0.008, 0.071],
          [x, 0.23, -0.006, 0.062],
          [x, 0.08, 0, 0.044],
        ],
        m
      ),
      kit.cloth,
      LEG,
      side
    );
    if (fine)
      add(
        limb(
          [
            [x, 0.235, -0.005, 0.064],
            [x, 0.1, 0, 0.057],
          ],
          m
        ),
        kit.web,
        LEG,
        side
      );
  }

  add(
    upright(
      [
        { z: 0.84, w: 0.15, h: 0.11 },
        { z: 0.94, w: 0.176, h: 0.126 },
        { z: 1.05, w: 0.168, h: 0.122 },
        { z: 1.2, w: 0.19, h: 0.132 },
        { z: 1.34, w: 0.21, h: 0.132 },
        { z: 1.42, w: 0.196, h: 0.116 },
        { z: 1.47, w: 0.13, h: 0.09 },
        { z: 1.51, w: 0.068, h: 0.068 },
      ].map((ring) => ({ ...ring, square: 2.3 })),
      n
    ),
    wool
  );
  if (coat)
    add(
      upright(
        [
          { z: 0.4, w: 0.236, h: 0.205 },
          { z: 0.58, w: 0.222, h: 0.19 },
          { z: 0.8, w: 0.202, h: 0.164 },
          { z: 1, w: 0.182, h: 0.136 },
          { z: 1.06, w: 0.178, h: 0.13 },
        ],
        n + 2
      ),
      wool,
      SKIRT
    );
  add(
    limb(
      [
        [0, 1.47, 0, coat ? 0.1 : 0.082],
        [0, 1.525, 0.006, coat ? 0.094 : 0.074],
      ],
      m + 1
    ),
    wool
  );

  const wide = coat ? 0.012 : 0;
  add(
    upright(
      [
        { z: 0.985, w: 0.187 + wide, h: 0.142 + wide },
        { z: 1.042, w: 0.184 + wide, h: 0.138 + wide },
      ],
      n
    ),
    kit.web
  );
  if (fine)
    for (const side of [-1, 1]) {
      add(
        limb(
          [
            [side * 0.1, 1.02, 0.128, 0.02],
            [side * 0.105, 1.2, 0.128, 0.02],
            [side * 0.105, 1.36, 0.122, 0.02],
            [side * 0.1, 1.45, 0.066, 0.02],
            [side * 0.1, 1.468, 0, 0.02],
            [side * 0.09, 1.42, -0.1, 0.02],
            [side * -0.02, 1.2, -0.132, 0.02],
            [side * -0.08, 1.02, -0.128, 0.02],
          ],
          4
        ),
        kit.web
      );
      add(bag(0.12, 0.17, 0.075, side * 0.1, 1.115, 0.158, 8), kit.web);
    }
  if (pack) {
    add(bag(0.3, 0.29, 0.13, 0, 1.27, -0.205, fine ? 12 : 8), kit.web);
    if (fine) {
      add(
        limb(
          [
            [-0.17, 1.085, -0.19, 0.03],
            [-0.15, 1.085, -0.19, 0.055],
            [0.15, 1.085, -0.19, 0.055],
            [0.17, 1.085, -0.19, 0.03],
          ],
          8
        ),
        0x6b6243
      );
      add(
        new SphereGeometry(1, 8, 6)
          .scale(0.055, 0.1, 0.075)
          .translate(-0.205, 0.93, -0.05),
        0x625a40
      );
      add(bag(0.11, 0.25, 0.24, 0.225, 0.93, -0.03, 10), kit.web);
    }
  }

  const sleeve = (knots: Knot[], kind: number, side: number) => {
    const [x, y, z] = knots[knots.length - 1]!;
    const [px, py, pz] = knots[knots.length - 2]!;
    const run = Math.hypot(x - px, y - py, z - pz);
    const k = 0.075 / run;
    add(limb(knots, m), wool, kind, side);
    add(
      limb(
        [
          [x, y, z, 0.034],
          [
            x + (x - px) * k * 0.5,
            y + (y - py) * k * 0.5,
            z + (z - pz) * k * 0.5,
            0.043,
          ],
          [
            x + (x - px) * k * 1.2,
            y + (y - py) * k * 1.2,
            z + (z - pz) * k * 1.2,
            0.03,
          ],
        ],
        m
      ),
      kit.skin,
      kind,
      side
    );
  };
  const shoulder = (side: number): Knot[] => [
    [side * 0.12, 1.418, 0, 0.066],
    [side * 0.172, 1.416, 0, 0.076],
    [side * 0.212, 1.385, 0, 0.077],
    [side * 0.232, 1.32, -0.002, 0.071],
  ];
  if (arms === "up") {
    for (const side of [-1, 1])
      sleeve(
        [
          ...shoulder(side),
          [side * 0.29, 1.55, 0.09, 0.058],
          [side * 0.27, 1.7, 0.12, 0.05],
          [side * 0.22, 1.86, 0.09, 0.042],
        ],
        BODY,
        side
      );
    add(
      limb(
        [
          [-0.5, 1.93, 0.08, 0.034],
          [-0.24, 1.95, 0.085, 0.022],
          [-0.1, 1.95, 0.085, 0.028],
          [0.4, 1.955, 0.085, 0.022],
        ],
        6
      ),
      kit.wood
    );
    add(
      limb(
        [
          [0.38, 1.96, 0.085, 0.012],
          [0.62, 1.965, 0.085, 0.011],
        ],
        5
      ),
      kit.steel
    );
  } else if (arms === "port") {
    sleeve(
      [
        ...shoulder(1),
        [0.29, 1.18, 0.0, 0.062],
        [0.29, 1.08, 0.06, 0.056],
        [0.17, 1.03, 0.235, 0.042],
      ],
      BODY,
      1
    );
    sleeve(
      [
        ...shoulder(-1),
        [-0.3, 1.2, 0.06, 0.06],
        [-0.3, 1.16, 0.13, 0.055],
        [-0.17, 1.27, 0.285, 0.042],
      ],
      BODY,
      -1
    );
    add(
      limb(
        [
          [0.36, 0.8, 0.14, 0.036],
          [0.25, 0.92, 0.2, 0.034],
          [0.14, 1.02, 0.245, 0.021],
          [0.04, 1.11, 0.27, 0.03],
          [-0.36, 1.47, 0.32, 0.021],
        ],
        6
      ),
      kit.wood
    );
    add(
      limb(
        [
          [-0.34, 1.455, 0.318, 0.013],
          [-0.45, 1.55, 0.33, 0.013],
          [-0.46, 1.56, 0.335, 0.016],
          [-0.76, 1.83, 0.365, 0.005],
        ],
        5
      ),
      0x7c8084
    );
  } else {
    sleeve(
      [
        ...shoulder(1),
        [0.246, 1.2, -0.012, 0.062],
        [0.25, 1.1, 0, 0.055],
        [0.24, 0.92, 0.055, 0.042],
      ],
      ARM,
      1
    );
    if (arms === "free")
      sleeve(
        [
          ...shoulder(-1),
          [-0.246, 1.2, -0.012, 0.062],
          [-0.25, 1.1, 0, 0.055],
          [-0.24, 0.92, 0.055, 0.042],
        ],
        ARM,
        -1
      );
    else {
      sleeve(
        [
          ...shoulder(-1),
          [-0.262, 1.22, -0.02, 0.062],
          [-0.255, 1.14, 0.03, 0.056],
          [-0.18, 1.22, 0.165, 0.042],
        ],
        BODY,
        -1
      );
      add(
        limb(
          [
            [-0.215, 0.84, -0.2, 0.03],
            [-0.21, 0.98, -0.195, 0.034],
            [-0.2, 1.12, -0.185, 0.02],
            [-0.196, 1.2, -0.18, 0.028],
            [-0.17, 1.76, -0.16, 0.021],
          ],
          6
        ),
        kit.wood
      );
      add(
        limb(
          [
            [-0.17, 1.72, -0.158, 0.014],
            [-0.16, 1.95, -0.15, 0.013],
          ],
          5
        ),
        kit.steel
      );
      if (fine)
        add(
          limb(
            [
              [-0.205, 1, -0.17, 0.012],
              [-0.19, 1.3, -0.05, 0.012],
              [-0.17, 1.455, 0.02, 0.013],
              [-0.165, 1.3, 0.17, 0.012],
            ],
            4
          ),
          kit.web
        );
    }
  }

  add(
    limb(
      [
        [0, 1.47, 0, 0.056],
        [0, 1.58, 0.01, 0.052],
      ],
      m
    ),
    kit.skin,
    HEAD
  );
  add(
    upright(
      [
        { z: 1.525, w: 0.026, h: 0.026, y: -0.056 },
        { z: 1.548, w: 0.05, h: 0.058, y: -0.034 },
        { z: 1.6, w: 0.066, h: 0.084, y: -0.016 },
        { z: 1.66, w: 0.073, h: 0.093, y: -0.004 },
        { z: 1.72, w: 0.07, h: 0.09, y: 0 },
        { z: 1.765, w: 0.045, h: 0.058, y: 0 },
      ],
      n
    ),
    kit.skin,
    HEAD
  );
  if (fine) {
    add(
      upright(
        [
          { z: 1.6, w: 0.058, h: 0.05, y: 0.045 },
          { z: 1.65, w: 0.077, h: 0.074, y: 0.026 },
          { z: 1.72, w: 0.076, h: 0.088, y: 0.012 },
          { z: 1.775, w: 0.05, h: 0.064, y: 0.006 },
        ],
        n
      ),
      kit.hair,
      HEAD
    );
    add(
      limb(
        [
          [0, 1.665, 0.09, 0.01],
          [0, 1.632, 0.108, 0.015],
          [0, 1.62, 0.1, 0.012],
        ],
        5
      ),
      kit.skin,
      HEAD
    );
    for (const side of [-1, 1])
      add(
        new SphereGeometry(1, 5, 4)
          .scale(0.012, 0.028, 0.018)
          .translate(side * 0.076, 1.645, -0.004),
        kit.skin,
        HEAD
      );
    add(bag(0.106, 0.016, 0.02, 0, 1.668, 0.083, 6), 0x4a3528, HEAD);
  }
  if (bandage)
    add(
      upright(
        [
          { z: 1.69, w: 0.08, h: 0.1 },
          { z: 1.745, w: 0.076, h: 0.095 },
        ],
        n
      ),
      0xb8b2a2,
      HEAD
    );
  else if (!bare) {
    add(
      tinHat(fine ? 16 : 9)
        .rotateX(0.05)
        .translate(0, 1.708, 0.006),
      kit.helmet,
      HEAD
    );
    if (fine)
      add(
        limb(
          [
            [0.082, 1.7, 0.012, 0.007],
            [0.066, 1.6, 0.03, 0.007],
            [0, 1.522, 0.056, 0.007],
            [-0.066, 1.6, 0.03, 0.007],
            [-0.082, 1.7, 0.012, 0.007],
          ],
          4
        ),
        kit.web,
        HEAD
      );
  }

  return merge(list);
}

function merge(list: Tagged[]) {
  const smooth: Smooth[] = [];
  for (const [[geometry, hex], kind, side = 0] of list) {
    geometry.deleteAttribute("uv");
    const count = geometry.getAttribute("position").count;
    const tags = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      tags[i * 2] = kind;
      tags[i * 2 + 1] = side;
    }
    geometry.setAttribute("aLimb", new BufferAttribute(tags, 2));
    smooth.push([geometry, hex as number]);
  }
  return fuse(smooth);
}

export function bystander(
  x: number,
  y: number,
  z: number,
  seed: number,
  kit = BEF,
  fine = false
): Part[] {
  const n = noise(seed);
  const tall = 0.95 + noise(seed * 3.1) * 0.1;
  const turn = (noise(seed * 5.3) - 0.5) * 2.4;
  const at = { x, y, z, ry: turn };
  const wool = n > 0.5 ? kit.cloth : kit.coat;
  const tone = 0.82 + noise(seed * 7.9) * 0.36;
  const tint = new Color(wool).multiplyScalar(tone).getHex();
  const sides = fine ? 8 : 6;
  const parts: Part[] = [
    part(
      upright(
        [
          { z: 0.1, w: 0.16, h: 0.13 },
          { z: 0.85, w: 0.175, h: 0.14 },
          { z: 1.3, w: 0.235, h: 0.15 },
          { z: 1.44, w: 0.17, h: 0.11 },
          { z: 1.52, w: 0.06, h: 0.06 },
        ].map((ring) => ({ ...ring, z: ring.z * tall })),
        sides
      ),
      tint,
      at
    ),
    part(new SphereGeometry(0.088, sides, 5).scale(0.86, 1.16, 1), kit.skin, {
      x,
      y: y + 1.6 * tall,
      z,
    }),
  ];
  if (n < 0.86)
    parts.push(
      part(tinHat(fine ? 12 : 8), kit.helmet, {
        x,
        y: y + 1.68 * tall,
        z,
        rx: (noise(seed * 2.3) - 0.5) * 0.2,
      })
    );
  else
    parts.push(
      part(new SphereGeometry(0.095, sides, 4), kit.hair, {
        x,
        y: y + 1.65 * tall,
        z,
        sy: 0.8,
      })
    );
  if (fine)
    for (const side of [-1, 1])
      parts.push(
        part(
          limb(
            [
              [side * 0.2, 1.38 * tall, 0, 0.07],
              [side * 0.26, 1.12 * tall, 0.03, 0.055],
              [side * 0.16, 0.98 * tall, 0.18, 0.042],
            ],
            5
          ),
          tint,
          at
        )
      );
  return parts;
}

const GAIT = /* glsl */ `
attribute vec2 aLimb;
attribute vec3 aGait;
vec2 swung(vec2 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
}
void gait(inout vec3 p, inout vec3 n) {
  float phase = aGait.x;
  float stride = aGait.y;
  float s = sin(phase);
  float c = cos(phase);
  float side = aLimb.y;
  float kind = aLimb.x;
  if (kind > 0.5 && kind < 1.5) {
    if (p.y < 0.52) {
      float knee = stride * (0.12 + 0.95 * max(0.0, side * c));
      p.yz = swung(p.yz - vec2(0.5, 0.0), knee) + vec2(0.5, 0.0);
      n.yz = swung(n.yz, knee);
    }
    float hip = -stride * (0.44 * side * s + 0.06);
    p.yz = swung(p.yz - vec2(0.94, 0.0), hip) + vec2(0.94, 0.0);
    n.yz = swung(n.yz, hip);
  } else if (kind > 1.5 && kind < 2.5) {
    float arm = stride * 0.36 * side * s + (1.0 - stride) * 0.04 * sin(uTime * 0.9 + phase * 3.0);
    p.yz = swung(p.yz - vec2(1.42, 0.0), arm) + vec2(1.42, 0.0);
    n.yz = swung(n.yz, arm);
  } else if (kind > 2.5 && kind < 3.5) {
    float low = clamp((1.0 - p.y) / 0.6, 0.0, 1.0);
    p.z += sign(p.z) * abs(s) * stride * 0.13 * low + 0.012 * low * sin(uTime * 1.9 + phase * 5.0 + p.x * 6.0);
  } else if (kind > 3.5) {
    float look = 0.55 * sin(uTime * 0.31 + phase * 4.0) * smoothstep(0.1, 0.6, abs(sin(uTime * 0.17 + phase * 7.0)));
    p.xz = swung(p.xz, look);
    n.xz = swung(n.xz, look);
    float nod = 0.08 + 0.07 * sin(uTime * 0.43 + phase * 2.0);
    p.yz = swung(p.yz - vec2(1.52, 0.0), nod) + vec2(1.52, 0.0);
    n.yz = swung(n.yz, nod);
  }
  p.x += (1.0 - stride) * 0.013 * sin(uTime * 0.8 + phase * 6.0) * p.y;
  p.z += (0.05 * stride + aGait.z) * p.y * p.y * 0.5;
  p.y += stride * 0.026 * (abs(c) - 0.6);
}
`;

const position = new Vector3();
const scale = new Vector3();
const matrix = new Matrix4();
const rotation = new Quaternion();
const cloth = new Color();

export class Ranks {
  readonly mesh: InstancedMesh;
  private readonly gait: InstancedBufferAttribute;
  private used = 0;

  constructor(
    stage: CineStage,
    geometry: BufferGeometry,
    readonly count: number,
    shadow = true
  ) {
    const inject = {
      key: "ranks",
      vertexHead: GAIT,
      normal: "vec3 stepped = position; gait(stepped, objectNormal);",
      vertex: "vec3 upward = vec3(0.0, 1.0, 0.0); gait(transformed, upward);",
    };
    this.mesh = new InstancedMesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), inject),
      count
    );
    this.gait = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    geometry.setAttribute("aGait", this.gait);
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = true;
    if (shadow)
      this.mesh.customDepthMaterial = litDepth(stage.env, {
        key: "ranks",
        vertexHead: GAIT,
        vertex: inject.vertex,
      });
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, cloth.set(0xffffff));
    stage.scene.add(this.mesh);
  }

  get full() {
    return this.used >= this.count;
  }

  begin() {
    this.used = 0;
  }

  put(
    x: number,
    y: number,
    z: number,
    yaw: number,
    {
      phase = 0,
      stride = 0,
      stoop = 0,
      size = 1,
      tone = 1,
      pitch = 0,
      roll = 0,
    }: Stance = {}
  ) {
    if (this.used >= this.count) return;
    const i = this.used++;
    rotation.copy(aim(yaw, pitch, roll));
    this.mesh.setMatrixAt(
      i,
      matrix.compose(
        position.set(x, y, z),
        rotation,
        scale.setScalar(0.001 * size)
      )
    );
    this.mesh.setColorAt(i, cloth.setRGB(tone, tone, tone * 0.97));
    this.gait.setXYZ(i, phase, stride, stoop);
  }

  end() {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.gait.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

export interface Stance {
  phase?: number;
  stride?: number;
  stoop?: number;
  size?: number;
  tone?: number;
  pitch?: number;
  roll?: number;
}

function figure(seed: number, kit: Kit) {
  const geometry = fuse([], bystander(0, 0, 0, seed, kit));
  geometry.setAttribute(
    "aLimb",
    new BufferAttribute(
      new Float32Array(geometry.getAttribute("position").count * 2),
      2
    )
  );
  return geometry;
}

export class Company {
  private readonly near: Ranks[];
  private readonly mid: Ranks[];
  private readonly far: Ranks[];
  private readonly eye = new Vector3();

  constructor(
    stage: CineStage,
    poses: Pose[],
    [near, mid, far]: readonly [number, number, number],
    private readonly reach: readonly [number, number] = [0.02, 0.075]
  ) {
    const kit = poses[0]?.kit ?? BEF;
    this.near = poses.map((pose) => new Ranks(stage, infantry(pose), near));
    this.mid = poses.map(
      (pose) => new Ranks(stage, infantry({ ...pose, fine: false }), mid)
    );
    this.far = [2.7, 7.7].map(
      (seed) => new Ranks(stage, figure(seed, kit), far)
    );
  }

  begin(eye: readonly [number, number, number]) {
    this.eye.set(...eye);
    for (const ranks of [...this.near, ...this.mid, ...this.far]) ranks.begin();
  }

  put(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pose: number,
    stance: Stance = {}
  ) {
    const away = Math.hypot(x - this.eye.x, y - this.eye.y, z - this.eye.z);
    const near = this.near[pose % this.near.length]!;
    const mid = this.mid[pose % this.mid.length]!;
    if (away < this.reach[0] && !near.full) near.put(x, y, z, yaw, stance);
    else if (away < this.reach[1] && !mid.full) mid.put(x, y, z, yaw, stance);
    else this.far[pose % 2]!.put(x, y, z, yaw, stance);
  }

  end() {
    for (const ranks of [...this.near, ...this.mid, ...this.far]) ranks.end();
  }
}
