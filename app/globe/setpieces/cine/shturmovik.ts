import { CylinderGeometry, SphereGeometry } from "three";
import { box, type Part, part, rod, tube } from "../../arsenal/parts";
import { fin, hood, loft, type PlaneSpec, wing } from "./planes";
import { fuse, type Smooth, spindle } from "./superfort";

const PAINT = 0xffffff;
const DARK = 0x1a1b1b;

export function shturmovik(): PlaneSpec {
  const canopy = hood(
    [
      { z: -1.9, w: 0.24, h: 0.08, y: 0.62 },
      { z: -1.55, w: 0.38, h: 0.5, y: 0.6 },
      { z: -0.4, w: 0.4, h: 0.56, y: 0.6 },
      { z: 0.6, w: 0.39, h: 0.54, y: 0.6 },
      { z: 1.15, w: 0.32, h: 0.36, y: 0.6 },
      { z: 1.65, w: 0.14, h: 0.05, y: 0.62 },
    ],
    [-0.95, -0.2, 0.55, 1.15]
  );
  const smooth: Smooth[] = [
    [
      loft(
        [
          { z: -6.2, w: 0.06, h: 0.16, y: 0.42 },
          { z: -5.2, w: 0.2, h: 0.32, y: 0.36 },
          { z: -3.4, w: 0.4, h: 0.54, y: 0.22 },
          { z: -1.7, w: 0.54, h: 0.72, y: 0.08 },
          { z: 0.2, w: 0.6, h: 0.82, y: 0 },
          { z: 1.8, w: 0.6, h: 0.82, y: -0.02 },
          { z: 3.2, w: 0.55, h: 0.7, y: 0.02 },
          { z: 4.2, w: 0.44, h: 0.54, y: 0.06 },
          { z: 4.75, w: 0.33, h: 0.38, y: 0.08 },
        ],
        28
      ),
      PAINT,
    ],
    [
      spindle(
        [
          [4.72, 0.33],
          [5.0, 0.28],
          [5.3, 0.16],
          [5.45, 0.02],
        ],
        20
      ).translate(0, 0.08, 0),
      0x2c3a30,
    ],
    [
      loft(
        [
          { z: 1.9, w: 0.1, h: 0.04, y: 0.78 },
          { z: 2.4, w: 0.2, h: 0.16, y: 0.76 },
          { z: 3.4, w: 0.2, h: 0.16, y: 0.68 },
          { z: 3.7, w: 0.16, h: 0.12, y: 0.62 },
        ],
        14
      ),
      PAINT,
    ],
    canopy.smooth,
    ...wing([
      [0, 1.55, 3.3, -0.46, 0.17],
      [2.2, 1.5, 3.15, -0.44, 0.165],
      [4.6, 0.95, 2.3, -0.2, 0.14],
      [6.4, 0.5, 1.6, -0.02, 0.12],
      [7.05, 0.2, 1.05, 0.05, 0.1],
      [7.3, -0.15, 0.4, 0.07, 0.07],
    ]),
    ...wing([
      [0, -4.75, 1.35, 0.5, 0.09],
      [1.6, -4.95, 1.05, 0.5, 0.08],
      [2.35, -5.2, 0.6, 0.5, 0.06],
    ]),
    fin([
      [0.4, -4.4, 1.9],
      [1.1, -4.75, 1.5],
      [1.75, -5.15, 1.05],
      [2.0, -5.5, 0.5],
    ]),
    [new SphereGeometry(0.16, 12, 9).translate(0, 1.0, -1.25), 0x2a221c],
    [new SphereGeometry(0.15, 12, 9).translate(0, 1.0, 0.25), 0x2a221c],
  ];
  const hard: Part[] = [
    ...canopy.hard,
    tube(0.026, 0.02, 1.1, DARK, { y: 1.02, z: -2.3, rx: 0.12 }, 7),
    rod(0.02, 0.7, DARK, { y: 1.35, z: 1.5 }, 5),
    part(new CylinderGeometry(0.16, 0.16, 0.1, 12), DARK, {
      rz: Math.PI / 2,
      y: 0.02,
      z: -5.4,
    }),
  ];
  for (const side of [-1, 1]) {
    smooth.push([
      loft(
        [
          { z: -1.2, w: 0.05, h: 0.05, y: -0.7 },
          { z: -0.3, w: 0.26, h: 0.24, y: -0.78 },
          { z: 0.9, w: 0.32, h: 0.34, y: -0.78 },
          { z: 1.9, w: 0.26, h: 0.28, y: -0.72 },
          { z: 2.35, w: 0.08, h: 0.08, y: -0.68 },
        ],
        16
      ).translate(side * 1.75, 0, 0),
      PAINT,
    ]);
    hard.push(
      tube(0.045, 0.036, 1.5, DARK, { x: side * 2.5, y: -0.4, z: 2.0 }, 8),
      tube(0.022, 0.022, 0.5, DARK, { x: side * 2.85, y: -0.38, z: 1.6 }, 6)
    );
    for (let i = 0; i < 6; i++)
      hard.push(
        box(0.1, 0.08, 0.17, DARK, {
          x: side * 0.53,
          y: 0.34,
          z: 2.2 + i * 0.27,
        })
      );
    for (let i = 0; i < 4; i++)
      hard.push(
        tube(
          0.035,
          0.035,
          0.62,
          0x3b4032,
          {
            x: side * (3.5 + i * 0.42),
            y: -0.5 + i * 0.03,
            z: 0.35,
          },
          7
        )
      );
  }
  return {
    key: "il2",
    body: fuse(smooth, hard),
    props: [[0, 0.08, 5.0, 1.7]],
    top: 0x59633f,
    second: 0x2f3829,
    under: 0x8fa9b8,
    mark: "red",
    matte: 0.5,
    wing: [4.6, 0.05, 0.62],
    side: [-3.4, 0.24, 0.4],
  };
}
