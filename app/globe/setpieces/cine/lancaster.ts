import { type BufferGeometry, CylinderGeometry, SphereGeometry } from "three";
import { box, type Part, part, rod } from "../../arsenal/parts";
import { still } from "./convoy";
import { fin, hood, loft, type PlaneSpec, wing } from "./planes";
import { fuse, type Smooth, spindle } from "./superfort";

const PAINT = 0xffffff;
const GLASS = 0x22333c;
const DARK = 0x141516;
const GUN = 0x1b1c1e;

function merlin(x: number, y: number): Smooth[] {
  return [
    [
      loft(
        [
          { z: -2.4, w: 0.08, h: 0.12, y: 0.05 },
          { z: -0.8, w: 0.4, h: 0.5 },
          { z: 1.4, w: 0.5, h: 0.68, y: -0.05, square: 2.6 },
          { z: 3.4, w: 0.47, h: 0.64, y: -0.05, square: 2.6 },
          { z: 4.35, w: 0.4, h: 0.5, y: -0.03 },
          { z: 4.5, w: 0.36, h: 0.4 },
        ],
        18
      ).translate(x, y, 0),
      PAINT,
    ],
    [
      loft(
        [
          { z: 1.6, w: 0.24, h: 0.1, square: 3 },
          { z: 2.8, w: 0.42, h: 0.3, square: 3 },
          { z: 3.9, w: 0.42, h: 0.32, square: 3 },
        ],
        14
      ).translate(x, y - 0.66, 0),
      PAINT,
    ],
    [
      loft(
        [
          { z: 3.86, w: 0.34, h: 0.24, square: 3 },
          { z: 3.94, w: 0.34, h: 0.24, square: 3 },
        ],
        14
      ).translate(x, y - 0.66, 0),
      DARK,
    ],
    [
      spindle(
        [
          [4.46, 0.36],
          [4.7, 0.32],
          [5, 0.2],
          [5.16, 0],
        ],
        16
      ).translate(x, y, 0),
      DARK,
    ],
  ];
}

function turret(y: number, z: number, r: number, face: number): Smooth[] {
  return [
    [
      new SphereGeometry(r, 18, 12).scale(1, 0.92, 1.06).translate(0, y, z),
      GLASS,
    ],
    ...[-0.22, 0.22].map((x): Smooth => [
      new CylinderGeometry(0.035, 0.035, 1.1, 6)
        .rotateX(Math.PI / 2)
        .translate(x, y + 0.05, z + face * (r + 0.42)),
      GUN,
    ]),
  ];
}

export function lancaster({ open = false, gear = false } = {}): PlaneSpec {
  const roof = hood(
    [
      { z: 1.7, w: 0.3, h: 0.1, y: 1.1 },
      { z: 2.4, w: 0.58, h: 0.5, y: 1.06, square: 2.6 },
      { z: 4.1, w: 0.6, h: 0.62, y: 1, square: 2.6 },
      { z: 5, w: 0.5, h: 0.42, y: 0.86 },
      { z: 5.5, w: 0.34, h: 0.08, y: 0.72 },
    ],
    [2.5, 3, 3.5, 4, 4.5]
  );
  const parts: Smooth[] = [
    [
      loft(
        [
          { z: -13.3, w: 0.4, h: 0.5, y: 0.5 },
          { z: -12, w: 0.5, h: 0.66, y: 0.42, square: 2.4 },
          { z: -8, w: 0.72, h: 0.94, y: 0.2, square: 3 },
          { z: -3, w: 0.87, h: 1.2, y: 0, square: 3.4 },
          { z: 2, w: 0.88, h: 1.24, y: 0, square: 3.4 },
          { z: 4.8, w: 0.86, h: 1.16, y: 0, square: 3 },
          { z: 6.1, w: 0.74, h: 0.98, y: -0.04, square: 2.4 },
          { z: 6.8, w: 0.56, h: 0.76, y: -0.12 },
          { z: 7.1, w: 0.42, h: 0.54, y: -0.2 },
        ],
        28
      ),
      PAINT,
    ],
    [
      new SphereGeometry(0.52, 18, 12)
        .scale(1, 0.94, 1)
        .translate(0, -0.42, 6.86),
      GLASS,
    ],
    ...turret(0.42, 6.75, 0.52, 1),
    ...turret(1.32, -4.3, 0.56, -1),
    ...turret(0.52, -13.6, 0.58, -1),
    roof.smooth,
    ...wing([
      [0, 2.7, 5, -0.12, 0.17],
      [3.8, 2.6, 4.8, -0.12, 0.17],
      [8, 1.95, 3.8, 0.38, 0.15],
      [13.2, 1.15, 2.4, 1, 0.13],
      [14.9, 0.75, 1.6, 1.2, 0.1],
      [15.5, 0.1, 0.6, 1.27, 0.07],
    ]),
    ...wing([
      [0, -10.9, 2.3, 0.86, 0.12],
      [3.4, -11.05, 2, 0.94, 0.11],
      [5.05, -11.2, 1.7, 0.98, 0.1],
    ]),
    ...merlin(-3.55, -0.42),
    ...merlin(3.55, -0.42),
    ...merlin(-7.35, 0.12),
    ...merlin(7.35, 0.12),
  ];
  for (const side of [-1, 1]) {
    const [oval, hex] = fin([
      [-0.78, -11.6, 0.8],
      [-0.4, -11.1, 1.8],
      [0.5, -10.85, 2.35],
      [1.7, -10.95, 2.3],
      [2.6, -11.3, 1.7],
      [3, -11.75, 0.8],
    ]);
    parts.push([oval.translate(side * 5.08, 0, 0), hex]);
  }
  const hard: Part[] = [
    ...roof.hard,
    rod(0.02, 0.9, DARK, { y: 1.7, z: 0.6 }, 5),
  ];
  if (open) {
    hard.push(box(1.24, 0.06, 9.6, 0x0b0b0b, { y: -1.22, z: -0.2 }));
    for (const side of [-1, 1])
      hard.push(
        box(0.05, 0.92, 9.6, 0x1f2021, {
          x: side * 0.84,
          y: -1.5,
          z: -0.2,
          rz: side * 0.24,
        })
      );
  }
  if (gear)
    for (const side of [-1, 1])
      hard.push(
        part(new CylinderGeometry(0.82, 0.82, 0.5, 22), DARK, {
          rz: Math.PI / 2,
          x: side * 3.55,
          y: -3.1,
          z: 1.4,
        }),
        ...[-0.36, 0.36].map((dx) =>
          rod(0.08, 2.1, 0x55585a, { x: side * 3.55 + dx, y: -2, z: 1.5 }, 8)
        )
      );
  return {
    key: "lancaster",
    body: fuse(parts, hard),
    props: [
      [-3.55, -0.42, 4.72, 1.98],
      [3.55, -0.42, 4.72, 1.98],
      [-7.35, 0.12, 4.72, 1.98],
      [7.35, 0.12, 4.72, 1.98],
    ],
    top: 0x3f4433,
    second: 0x4b4032,
    under: 0x17181a,
    mark: "raf",
    matte: 0.45,
    wing: [11.2, -0.5, 0],
    side: [-7.2, 0.3, 0.62],
  };
}

export function cookie(): BufferGeometry {
  return still(
    [
      [
        new CylinderGeometry(0.38, 0.38, 2.6, 20).rotateX(Math.PI / 2),
        0x34392d,
      ],
      [
        new CylinderGeometry(0.386, 0.386, 0.12, 20)
          .rotateX(Math.PI / 2)
          .translate(0, 0, 0.9),
        0x7a2018,
      ],
      [
        new CylinderGeometry(0.3, 0.38, 0.14, 20)
          .rotateX(Math.PI / 2)
          .translate(0, 0, 1.36),
        0x26281f,
      ],
    ],
    []
  );
}

export function firestick(): BufferGeometry {
  return still(
    [[new CylinderGeometry(0.09, 0.09, 1.1, 6).rotateX(Math.PI / 2), 0x6c7068]],
    []
  );
}
