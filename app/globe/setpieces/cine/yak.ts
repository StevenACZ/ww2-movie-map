import { CylinderGeometry } from "three";
import { box, type Part, part, rod } from "../../arsenal/parts";
import { fin, hood, loft, type PlaneSpec, wing } from "./planes";
import { fuse, type Smooth, spindle } from "./superfort";

const PAINT = 0xffffff;
const DARK = 0x1c1e1f;

export function yak(): PlaneSpec {
  const canopy = hood(
    [
      { z: -1.5, w: 0.16, h: 0.05, y: 0.52 },
      { z: -0.9, w: 0.3, h: 0.36, y: 0.5 },
      { z: -0.1, w: 0.33, h: 0.46, y: 0.48 },
      { z: 0.5, w: 0.27, h: 0.3, y: 0.48 },
      { z: 0.95, w: 0.12, h: 0.05, y: 0.48 },
    ],
    [-0.8, -0.1, 0.5]
  );
  const parts: Smooth[] = [
    [
      loft(
        [
          { z: -4.6, w: 0.05, h: 0.12, y: 0.24 },
          { z: -3.6, w: 0.2, h: 0.3, y: 0.18 },
          { z: -2, w: 0.38, h: 0.5, y: 0.1 },
          { z: -0.4, w: 0.45, h: 0.62, y: 0.02 },
          { z: 1.4, w: 0.44, h: 0.6, y: 0 },
          { z: 2.7, w: 0.39, h: 0.5, y: 0.02 },
          { z: 3.5, w: 0.3, h: 0.36, y: 0.04 },
        ],
        24
      ),
      PAINT,
    ],
    [
      spindle(
        [
          [3.48, 0.3],
          [3.75, 0.25],
          [4.05, 0.13],
          [4.2, 0.02],
        ],
        20
      ).translate(0, 0.04, 0),
      0x7c1f1a,
    ],
    canopy.smooth,
    ...wing([
      [0, 1.45, 2.35, -0.32, 0.15],
      [1.4, 1.35, 2.15, -0.24, 0.14],
      [3.6, 1.0, 1.55, -0.04, 0.12],
      [4.7, 0.7, 1.0, 0.07, 0.1],
      [5.0, 0.4, 0.5, 0.09, 0.07],
    ]),
    ...wing([
      [0, -3.5, 1.1, 0.34, 0.09],
      [1.2, -3.65, 0.85, 0.34, 0.08],
      [1.7, -3.9, 0.45, 0.34, 0.06],
    ]),
    fin([
      [0.25, -3.3, 1.5],
      [0.9, -3.6, 1.2],
      [1.4, -3.95, 0.8],
      [1.55, -4.2, 0.35],
    ]),
    [
      loft(
        [
          { z: -1.5, w: 0.1, h: 0.04, y: -0.6 },
          { z: -0.6, w: 0.3, h: 0.22, y: -0.62 },
          { z: 0.3, w: 0.32, h: 0.24, y: -0.6 },
          { z: 0.5, w: 0.28, h: 0.2, y: -0.58 },
        ],
        16
      ),
      PAINT,
    ],
  ];
  const hard: Part[] = [
    ...canopy.hard,
    rod(0.018, 0.6, DARK, { y: 1.0, z: -1.7 }, 5),
    part(new CylinderGeometry(0.1, 0.1, 0.07, 10), DARK, {
      rz: Math.PI / 2,
      y: -0.08,
      z: -4,
    }),
  ];
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++)
      hard.push(
        box(0.05, 0.07, 0.17, DARK, {
          x: side * 0.4,
          y: 0.2,
          z: 1.5 + i * 0.25,
        })
      );
  return {
    key: "yak1",
    body: fuse(parts, hard),
    props: [[0, 0.04, 3.85, 1.5]],
    top: 0xc4c9ca,
    second: 0xa9b0b0,
    under: 0x86a0b4,
    mark: "red",
    matte: 0.5,
    wing: [3.3, 0.35, 0.42],
    side: [-2.4, 0.14, 0.3],
  };
}
