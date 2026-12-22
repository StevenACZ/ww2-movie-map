import { CylinderGeometry } from "three";
import { box, type Part, part, rod } from "../../arsenal/parts";
import { fin, loft, type PlaneSpec, radial, wing } from "./planes";
import { fuse, type Smooth, spindle } from "./superfort";

const PAINT = 0xffffff;
const GLASS = 0x22333c;
const DARK = 0x1c1e1f;

function engine(x: number, y: number, z: number, long: number): Smooth[] {
  return [
    [
      spindle(
        [
          [z - long, 0.2],
          [z - long * 0.7, 0.5],
          [z - 0.7, 0.68],
          [z - 0.1, 0.72],
          [z, 0.66],
          [z - 0.02, 0.55],
        ],
        20
      ).translate(x, y, 0),
      PAINT,
    ],
    ...radial(z - 0.02, 0.6, 0.16).map(([geometry, hex]): Smooth => [
      geometry.translate(x, y, 0),
      hex,
    ]),
  ];
}

export function junkers(): PlaneSpec {
  const parts: Smooth[] = [
    [
      loft(
        [
          { z: -9.6, w: 0.1, h: 0.42, y: 0.6, square: 3 },
          { z: -7.6, w: 0.42, h: 0.72, y: 0.44, square: 4 },
          { z: -4, w: 0.78, h: 1.06, y: 0.14, square: 5 },
          { z: 0, w: 0.84, h: 1.16, y: 0, square: 5 },
          { z: 4, w: 0.84, h: 1.16, y: 0, square: 5 },
          { z: 5.6, w: 0.78, h: 1.0, y: -0.1, square: 4 },
          { z: 6.9, w: 0.62, h: 0.76, y: -0.16, square: 2.6 },
          { z: 7.7, w: 0.5, h: 0.56, y: -0.18 },
        ],
        28
      ),
      PAINT,
    ],
    [
      loft(
        [
          { z: 3.6, w: 0.62, h: 0.1, y: 1.1 },
          { z: 4.3, w: 0.7, h: 0.62, y: 0.96, square: 3 },
          { z: 5.2, w: 0.66, h: 0.56, y: 0.8, square: 3 },
          { z: 5.9, w: 0.5, h: 0.1, y: 0.6 },
        ],
        18
      ),
      GLASS,
    ],
    ...wing([
      [0, 2.9, 5.6, -0.95, 0.17],
      [3.2, 2.7, 5.1, -0.78, 0.17],
      [8.6, 1.3, 3.5, -0.42, 0.15],
      [13.6, 0.1, 2.2, -0.08, 0.12],
      [14.5, -0.3, 1.5, -0.02, 0.1],
      [14.62, -0.8, 0.6, -0.01, 0.06],
    ]),
    ...wing([
      [0, -6.9, 2.4, 0.78, 0.1],
      [3.6, -7.2, 1.9, 0.78, 0.09],
      [4.7, -7.6, 1.2, 0.78, 0.08],
      [4.8, -7.9, 0.5, 0.78, 0.06],
    ]),
    fin([
      [0.9, -7.2, 2.6],
      [1.9, -7.7, 2.2],
      [2.9, -8.3, 1.5],
      [3.1, -8.7, 0.7],
    ]),
    ...engine(0, -0.18, 8.6, 1.4),
    ...engine(-3.65, -0.5, 4.5, 3.1),
    ...engine(3.65, -0.5, 4.5, 3.1),
  ];
  const hard: Part[] = [
    rod(0.03, 1, DARK, { y: 1.6, z: 2.2 }, 5),
    box(0.04, 1.1, 1.2, 0x33393c, { x: -0.84, y: 0.05, z: -2.6 }),
    part(new CylinderGeometry(0.2, 0.2, 0.14, 12), DARK, {
      rz: Math.PI / 2,
      y: -0.42,
      z: -7.4,
    }),
  ];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      hard.push(
        box(0.03, 0.4, 0.5, GLASS, {
          x: side * 0.835,
          y: 0.34,
          z: 2.6 - i * 1.02,
        })
      );
    hard.push(
      part(new CylinderGeometry(0.55, 0.55, 0.3, 20), DARK, {
        rz: Math.PI / 2,
        x: side * 1.98,
        y: -2.45,
        z: 1.9,
      }),
      rod(0.07, 1.7, 0x8b8f8c, { x: side * 1.86, y: -1.6, z: 1.9 }, 8),
      rod(
        0.05,
        1.9,
        0x8b8f8c,
        { x: side * 1.4, y: -1.7, z: 1.9, rz: side * 0.7 },
        6
      ),
      rod(
        0.05,
        1.9,
        0x8b8f8c,
        { x: side * 1.5, y: -1.7, z: 1.2, rz: side * 0.55, rx: 0.5 },
        6
      )
    );
  }
  return {
    key: "ju52",
    body: fuse(parts, hard),
    props: [
      [0, -0.18, 9, 1.45],
      [-3.65, -0.5, 4.9, 1.45],
      [3.65, -0.5, 4.9, 1.45],
    ],
    top: 0xa9afb2,
    second: 0x6e766f,
    under: 0x8d979c,
    mark: "cross",
    matte: 0.35,
    wing: [10.4, -0.5, 0.75],
    side: [-4.3, 0.12, 0.5],
  };
}
