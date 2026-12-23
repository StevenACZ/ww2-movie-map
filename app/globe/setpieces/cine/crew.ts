import {
  BufferAttribute,
  type BufferGeometry,
  CylinderGeometry,
  SphereGeometry,
} from "three";
import { box, type Part } from "../../arsenal/parts";
import { loft } from "./planes";
import { fuse, type Smooth } from "./superfort";

const SKIN = 0xa9785c;

type Level = [height: number, wide: number, deep: number, ahead?: number];

function tower(levels: Level[], sides = 14) {
  return loft(
    levels.map(([z, w, h, ahead = 0]) => ({ z, w, h, y: -ahead })),
    sides
  ).rotateX(-Math.PI / 2);
}

function ball(r: number, x: number, y: number, z: number, s = [1, 1, 1]) {
  return new SphereGeometry(r, 14, 10)
    .scale(s[0]!, s[1]!, s[2]!)
    .translate(x, y, z);
}

function tag<T extends BufferGeometry>(geometry: T, limb: number): T {
  const count = geometry.getAttribute("position").count;
  geometry.setAttribute(
    "aLimb",
    new BufferAttribute(new Float32Array(count).fill(limb), 1)
  );
  return geometry;
}

export interface Kit {
  shirt: number;
  trousers: number;
  boots?: number;
  hair?: number;
  hat?: "brim" | "cap" | "helmet";
  felt?: number;
  coat?: boolean;
  arms?: "down" | "up" | "book" | "eyes" | "hips";
  skirt?: boolean;
}

function head(
  out: [BufferGeometry, number, number][],
  y: number,
  z: number,
  kit: Kit
) {
  const { hat, felt = 0x5a4a36, hair = 0x2e221a } = kit;
  out.push([
    tower(
      [
        [y - 0.17, 0.062, 0.066, z],
        [y - 0.05, 0.056, 0.06, z + 0.01],
      ],
      10
    ),
    SKIN,
    0,
  ]);
  out.push([ball(0.1, 0, y, z + 0.02, [0.84, 1.16, 0.98]), SKIN, 0]);
  out.push([ball(0.03, 0, y - 0.02, z + 0.118, [0.7, 1.1, 0.8]), SKIN, 0]);
  out.push([ball(0.106, 0, y + 0.03, z - 0.012, [0.9, 1.04, 1]), hair, 0]);
  if (hat === "brim") {
    out.push([
      new CylinderGeometry(0.2, 0.205, 0.012, 22)
        .scale(0.92, 1, 1.08)
        .rotateX(0.08)
        .translate(0, y + 0.075, z + 0.015),
      felt,
      0,
    ]);
    out.push([
      tower(
        [
          [y + 0.07, 0.108, 0.124, z],
          [y + 0.13, 0.102, 0.118, z],
          [y + 0.175, 0.082, 0.098, z],
          [y + 0.18, 0.02, 0.03, z],
        ],
        16
      ),
      felt,
      0,
    ]);
  } else if (hat === "cap") {
    out.push([
      ball(0.112, 0, y + 0.062, z - 0.004, [0.94, 0.72, 1.06]),
      felt,
      0,
    ]);
    out.push([ball(0.07, 0, y + 0.062, z + 0.12, [1.05, 0.16, 0.9]), felt, 0]);
  } else if (hat === "helmet")
    out.push([ball(0.142, 0, y + 0.045, z, [0.96, 0.82, 1.1]), felt, 0]);
}

function limbs(out: [BufferGeometry, number, number][], kit: Kit) {
  const { shirt, arms = "down" } = kit;
  for (const [side, limb] of [
    [-1, 3],
    [1, 4],
  ] as const) {
    const sleeve = tower(
      [
        [0.86, 0.036, 0.04, 0.05],
        [1.0, 0.045, 0.048, 0.03],
        [1.13, 0.052, 0.054, 0.005],
        [1.28, 0.06, 0.066],
        [1.4, 0.06, 0.068],
        [1.45, 0.03, 0.036],
      ],
      11
    );
    const hand = ball(0.046, 0, 0.81, 0.065, [0.7, 1.35, 1]);
    const placed = (g: BufferGeometry) => {
      if (arms === "down")
        return g
          .translate(0, -1.4, 0)
          .rotateZ(side * 0.12)
          .translate(side * 0.2, 1.4, 0);
      if (arms === "up")
        return g
          .translate(0, -1.4, 0)
          .rotateX(-2.5 - side * 0.12)
          .rotateZ(-side * 0.16)
          .translate(side * 0.2, 1.4, 0);
      if (arms === "eyes")
        return g
          .translate(0, -1.4, 0)
          .rotateX(-2.25)
          .rotateZ(side * 0.34)
          .scale(1, 0.62, 0.62)
          .translate(side * 0.19, 1.4, 0.02);
      return g
        .translate(0, -1.4, 0)
        .rotateX(-0.75)
        .rotateZ(-side * 0.24)
        .translate(side * 0.2, 1.4, 0);
    };
    const tagged = arms === "down" ? limb : 0;
    out.push([placed(sleeve), shirt, tagged]);
    out.push([placed(hand), SKIN, tagged]);
  }
}

export function person(kit: Kit): BufferGeometry {
  const { shirt, trousers, boots = 0x2d241c } = kit;
  const out: [BufferGeometry, number, number][] = [];
  const hard: Part[] = [];
  for (const [side, limb] of [
    [-1, 1],
    [1, 2],
  ] as const) {
    out.push([
      tower(
        [
          [0.07, 0.066, 0.078, 0.005],
          [0.3, 0.064, 0.074],
          [0.48, 0.07, 0.08, 0.008],
          [0.72, 0.088, 0.1],
          [0.93, 0.1, 0.116],
        ],
        12
      ).translate(side * 0.095, 0, 0),
      trousers,
      limb,
    ]);
    out.push([
      tower(
        [
          [0, 0.05, 0.135, 0.05],
          [0.05, 0.052, 0.135, 0.05],
          [0.1, 0.05, 0.085, 0.01],
          [0.14, 0.05, 0.06, 0],
        ],
        10
      ).translate(side * 0.1, 0, 0),
      boots,
      limb,
    ]);
  }
  const low = kit.coat ? 0.6 : 0.88;
  out.push([
    tower(
      [
        [low, kit.coat ? 0.22 : 0.17, kit.coat ? 0.165 : 0.122],
        [0.95, 0.172, 0.124],
        [1.05, 0.163, 0.114],
        [1.2, 0.185, 0.128, 0.008],
        [1.34, 0.198, 0.128, 0.004],
        [1.43, 0.15, 0.1],
        [1.48, 0.075, 0.07],
      ],
      18
    ),
    shirt,
    0,
  ]);
  if (!kit.coat)
    out.push([
      tower(
        [
          [0.92, 0.176, 0.128],
          [0.965, 0.175, 0.127],
        ],
        18
      ),
      0x2a2019,
      0,
    ]);
  limbs(out, kit);
  head(out, 1.62, 0.01, kit);
  if (kit.arms === "book") {
    hard.push(box(0.2, 0.012, 0.15, 0x7a2f28, { y: 1.02, z: 0.4, rx: 0.7 }));
    hard.push(
      box(0.18, 0.016, 0.135, 0xe9e2cd, { y: 1.032, z: 0.402, rx: 0.7 })
    );
  }
  return fuse(
    out.map(([g, hex, limb]): Smooth => [tag(g, limb), hex]),
    hard.map(([g, color]): Part => [tag(g, 0), color])
  );
}

export function reader(kit: Kit): BufferGeometry {
  const { shirt, trousers, boots = 0x2d241c } = kit;
  const out: [BufferGeometry, number, number][] = [];
  out.push([
    tower(
      [
        [0.47, 0.17, 0.135, -0.06],
        [0.62, 0.168, 0.122, -0.06],
        [0.78, 0.185, 0.13, -0.03],
        [0.94, 0.198, 0.128, 0.0],
        [1.03, 0.15, 0.1, 0.02],
        [1.08, 0.075, 0.07, 0.03],
      ],
      18
    ),
    shirt,
    0,
  ]);
  for (const side of [-1, 1]) {
    out.push([
      loft(
        [
          { z: -0.08, w: 0.1, h: 0.095 },
          { z: 0.18, w: 0.088, h: 0.085 },
          { z: 0.4, w: 0.07, h: 0.072 },
          { z: 0.46, w: 0.04, h: 0.045 },
        ],
        12
      )
        .rotateY(side * 0.1)
        .translate(side * 0.1, 0.54, 0.02),
      trousers,
      0,
    ]);
    out.push([
      tower(
        [
          [0.08, 0.06, 0.07, 0.46],
          [0.3, 0.062, 0.07, 0.45],
          [0.5, 0.07, 0.074, 0.43],
          [0.57, 0.05, 0.055, 0.42],
        ],
        11
      ).translate(side * 0.145, 0, 0),
      trousers,
      0,
    ]);
    out.push([
      ball(0.075, side * 0.15, 0.05, 0.52, [0.75, 0.62, 1.7]),
      boots,
      0,
    ]);
    out.push([
      loft(
        [
          { z: 0, w: 0.062, h: 0.066 },
          { z: 0.26, w: 0.05, h: 0.052 },
          { z: 0.3, w: 0.03, h: 0.03 },
        ],
        10
      )
        .rotateX(1.05)
        .rotateY(-side * 0.16)
        .translate(side * 0.205, 0.97, 0.0),
      shirt,
      0,
    ]);
    out.push([
      loft(
        [
          { z: 0, w: 0.05, h: 0.05 },
          { z: 0.24, w: 0.038, h: 0.038 },
        ],
        10
      )
        .rotateX(-0.12)
        .rotateY(-side * 0.55)
        .translate(side * 0.17, 0.73, 0.14),
      shirt,
      0,
    ]);
    out.push([ball(0.042, side * 0.055, 0.765, 0.37, [1, 0.8, 1.2]), SKIN, 0]);
  }
  head(out, 1.2, 0.085, kit);
  const page = (side: number) =>
    box(0.115, 0.008, 0.17, 0xe9e2cd, {
      x: side * 0.056,
      y: 0.8,
      z: 0.4,
      rx: 0.5,
      rz: side * 0.12,
    });
  return fuse(
    out.map(([g, hex, limb]): Smooth => [tag(g, limb), hex]),
    [
      page(-1),
      page(1),
      box(0.24, 0.006, 0.18, 0x6d2a24, { y: 0.788, z: 0.402, rx: 0.5 }),
    ].map(([g, color]): Part => [tag(g, 0), color])
  );
}

export const SCIENTIST: Kit = {
  shirt: 0xc9c2ae,
  trousers: 0x6f6146,
  hat: "brim",
  felt: 0x6a5539,
};
export const SOLDIER: Kit = {
  shirt: 0x77704d,
  trousers: 0x6d6646,
  boots: 0x3a2b1d,
  hat: "cap",
  felt: 0x5f5a3d,
};
