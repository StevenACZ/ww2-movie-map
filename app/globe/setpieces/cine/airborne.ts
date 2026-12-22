import { SphereGeometry } from "three";
import { box, type Part, rod } from "../../arsenal/parts";
import { fin, hood, loft, type PlaneSpec, radial, wing } from "./planes";
import { blade, fuse, type Smooth, spindle } from "./superfort";

const PAINT = 0xffffff;
const GLASS = 0x22333c;
const DARK = 0x1c1e1f;
const TYRE = 0x141414;

function engine(x: number, y: number, z: number, r: number, tail: number) {
  const cowl: Smooth[] = [
    [
      loft(
        [
          { z: z - tail, w: r * 0.22, h: r * 0.3 },
          { z: z - tail * 0.55, w: r * 0.72, h: r * 0.82 },
          { z: z - 1.5, w: r * 0.92, h: r * 0.96 },
          { z: z - 0.35, w: r, h: r },
          { z, w: r * 0.84, h: r * 0.84 },
          { z: z - 0.08, w: r * 0.7, h: r * 0.7 },
        ],
        20
      ),
      PAINT,
    ],
    ...radial(z, r * 0.84, 0.17),
  ];
  for (const [geometry] of cowl) geometry.translate(x, y, 0);
  return cowl;
}

export function dakota(): PlaneSpec {
  const top = hood(
    [
      { z: 4.1, w: 0.72, h: 0.1, y: 0.95 },
      { z: 4.7, w: 0.8, h: 0.62, y: 0.82 },
      { z: 5.5, w: 0.76, h: 0.56, y: 0.7 },
      { z: 6.1, w: 0.62, h: 0.1, y: 0.55 },
    ],
    [4.7, 5.15, 5.6]
  );
  const parts: Smooth[] = [
    [
      loft([
        { z: -11.7, w: 0.08, h: 0.16, y: 0.72 },
        { z: -10, w: 0.42, h: 0.62, y: 0.55 },
        { z: -7, w: 0.88, h: 1.02, y: 0.3 },
        { z: -3.5, w: 1.2, h: 1.27, y: 0.08 },
        { z: 0, w: 1.28, h: 1.32 },
        { z: 4, w: 1.24, h: 1.28 },
        { z: 5.6, w: 1.02, h: 1.06, y: -0.08 },
        { z: 6.9, w: 0.66, h: 0.68, y: -0.24 },
        { z: 7.6, w: 0.24, h: 0.24, y: -0.32 },
        { z: 7.7, w: 0.04, h: 0.04, y: -0.33 },
      ]),
      PAINT,
    ],
    ...wing([
      [0, 2.9, 4.5, -0.98, 0.15],
      [3.2, 2.8, 4.3, -0.92, 0.15],
      [8.5, 1.65, 2.95, -0.38, 0.13],
      [12.6, 0.75, 1.9, 0.02, 0.11],
      [14.1, 0.25, 1.1, 0.17, 0.09],
      [14.5, -0.2, 0.36, 0.21, 0.06],
    ]),
    ...wing([
      [0, -8.2, 2.7, 0.66, 0.1],
      [2.6, -8.75, 1.9, 0.67, 0.09],
      [3.8, -9.25, 1.15, 0.68, 0.08],
      [4.1, -9.7, 0.4, 0.68, 0.06],
    ]),
    fin([
      [0.6, -6.1, 5.2],
      [1.5, -7.9, 3.6],
      [2.9, -9, 2.4],
      [3.6, -9.5, 1.6],
      [3.86, -10.1, 0.6],
    ]),
    ...engine(-2.86, -0.72, 4.9, 0.74, 4.6),
    ...engine(2.86, -0.72, 4.9, 0.74, 4.6),
    top.smooth,
  ];
  const hard: Part[] = [
    ...top.hard,
    rod(0.03, 1.3, DARK, { y: 1.7, z: 2.6 }, 5),
    ...[-1, 1].flatMap((side) =>
      Array.from({ length: 7 }, (_, i) =>
        box(0.03, 0.32, 0.36, GLASS, {
          x: side * 1.245,
          y: 0.36,
          z: 2.7 - i * 1.05,
        })
      )
    ),
    box(0.05, 1.5, 1.7, DARK, { x: 1.08, y: 0.1, z: -5.2, ry: -0.09 }),
  ];
  return {
    key: "c47",
    body: fuse(parts, hard),
    props: [
      [-2.86, -0.72, 5.16, 1.77],
      [2.86, -0.72, 5.16, 1.77],
    ],
    top: 0x4b4d37,
    under: 0x868d90,
    mark: "stripes",
    stripes: [4.4, 0.61, 6.1, 0.61],
    matte: 0.45,
    wing: [10.6, 0.1, 0.95],
    side: [-4.1, 0.18, 0.62],
  };
}

export function horsa(): PlaneSpec {
  const parts: Smooth[] = [
    [
      loft([
        { z: -12.1, w: 0.2, h: 0.3, y: 0.5 },
        { z: -9, w: 0.62, h: 0.72, y: 0.34 },
        { z: -5, w: 1.02, h: 1.08, y: 0.1 },
        { z: -1, w: 1.16, h: 1.18 },
        { z: 4.6, w: 1.16, h: 1.18 },
        { z: 6, w: 1.06, h: 1.08, y: -0.06 },
      ]),
      PAINT,
    ],
    [
      loft([
        { z: 5.98, w: 1.05, h: 1.07, y: -0.06 },
        { z: 6.9, w: 0.88, h: 0.86, y: -0.16 },
        { z: 7.6, w: 0.58, h: 0.54, y: -0.28 },
        { z: 7.95, w: 0.2, h: 0.18, y: -0.36 },
        { z: 8, w: 0.03, h: 0.03, y: -0.36 },
      ]),
      GLASS,
    ],
    ...wing([
      [0, 2.5, 3.9, 1.16, 0.17],
      [4.4, 2.45, 3.7, 1.24, 0.17],
      [9.5, 1.75, 2.6, 1.55, 0.14],
      [12.6, 1.25, 1.7, 1.74, 0.11],
      [13.2, 0.9, 1, 1.78, 0.09],
      [13.4, 0.5, 0.3, 1.79, 0.06],
    ]),
    ...wing([
      [0, -9.3, 2.1, 1.5, 0.1],
      [3.4, -9.65, 1.5, 1.52, 0.09],
      [4.6, -10.05, 0.8, 1.53, 0.07],
      [4.8, -10.4, 0.3, 1.53, 0.06],
    ]),
    fin([
      [0.4, -7.6, 4.4],
      [1.6, -9.3, 2.9],
      [3.6, -9.8, 2.2],
      [4.3, -10.2, 1.4],
      [4.5, -10.7, 0.5],
    ]),
  ];
  const hard: Part[] = [
    box(0.24, 0.16, 7.2, DARK, { y: -1.24, z: 0.6 }),
    ...[-0.5, 0, 0.5].map((x) =>
      box(0.04, 0.9, 0.05, 0x4f5344, { x, y: 0.16, z: 7.02, rx: -0.5 })
    ),
    ...[-1, 1].flatMap((side) => [
      rod(0.09, 2.6, 0x4a4d42, {
        x: side * 1.9,
        y: -0.55,
        z: 0.7,
        rz: side * 0.62,
      }),
      rod(0.07, 1.9, 0x4a4d42, {
        x: side * 2.35,
        y: 0.12,
        z: 0.7,
        rz: side * -0.32,
      }),
      rod(0.52, 0.3, TYRE, { x: side * 2.72, y: -1.42, z: 0.7, rz: 1.571 }, 16),
      ...Array.from({ length: 5 }, (_, i) =>
        rod(0.19, 0.03, GLASS, {
          x: side * 1.17,
          y: 0.32,
          z: 3.6 - i * 1.4,
          rz: 1.571,
        })
      ),
    ]),
    rod(0.34, 0.22, TYRE, { y: -1.36, z: 5.2, rz: 1.571 }, 14),
    rod(0.07, 0.6, 0x4a4d42, { y: -1, z: 5.2 }),
  ];
  return {
    key: "horsa",
    body: fuse(parts, hard),
    props: [[0, -40, 0, 0.001]],
    top: 0x3f4433,
    second: 0x4d4735,
    under: 0x191a1b,
    mark: "raf",
    stripes: [4.6, 0.61, 5.2, 0.61],
    matte: 0.35,
    wing: [9.8, 0.4, 0.8],
    side: [-3.4, 0.1, 0.72],
  };
}

export function liberator(): PlaneSpec {
  const oval = (x: number): Smooth => [
    new SphereGeometry(1, 20, 12)
      .scale(0.1, 1.95, 1.3)
      .translate(x, 0.95, -10.3),
    PAINT,
  ];
  const parts: Smooth[] = [
    [
      loft([
        { z: -11.4, w: 0.34, h: 0.5, y: 0.5, square: 2.6 },
        { z: -9, w: 0.74, h: 0.96, y: 0.42, square: 3 },
        { z: -5, w: 1, h: 1.42, y: 0.12, square: 3.4 },
        { z: 0, w: 1.12, h: 1.62, square: 3.6 },
        { z: 4.6, w: 1.1, h: 1.6, square: 3.4 },
        { z: 6.7, w: 0.92, h: 1.3, y: -0.12, square: 2.8 },
        { z: 7.9, w: 0.6, h: 0.86, y: -0.24, square: 2.3 },
        { z: 8.3, w: 0.2, h: 0.3, y: -0.28 },
      ]),
      PAINT,
    ],
    [
      loft([
        { z: 7.2, w: 0.72, h: 0.62, y: 0.12 },
        { z: 8.2, w: 0.64, h: 0.58, y: 0.1 },
        { z: 8.7, w: 0.36, h: 0.34, y: 0.08 },
        { z: 8.8, w: 0.03, h: 0.03, y: 0.08 },
      ]),
      GLASS,
    ],
    [
      loft([
        { z: 4.3, w: 0.62, h: 0.06, y: 1.5 },
        { z: 5, w: 0.76, h: 0.5, y: 1.38 },
        { z: 5.8, w: 0.7, h: 0.4, y: 1.24 },
        { z: 6.4, w: 0.5, h: 0.06, y: 1.05 },
      ]),
      GLASS,
    ],
    [
      loft([
        { z: -12.3, w: 0.04, h: 0.04, y: 0.55 },
        { z: -12.1, w: 0.5, h: 0.5, y: 0.55 },
        { z: -11.3, w: 0.58, h: 0.6, y: 0.55 },
      ]),
      GLASS,
    ],
    [new SphereGeometry(0.62, 16, 10).translate(0, 1.62, 3.1), GLASS],
    ...wing([
      [0, 2.55, 4.3, 0.92, 0.19],
      [4, 2.35, 3.9, 1.02, 0.18],
      [10, 1.6, 2.8, 1.28, 0.15],
      [15.4, 0.95, 1.85, 1.5, 0.12],
      [16.5, 0.6, 1.1, 1.55, 0.09],
      [16.8, 0.2, 0.3, 1.56, 0.06],
    ]),
    ...wing([
      [0, -9.1, 2.6, 0.98, 0.12],
      [3.9, -9.2, 2.3, 0.98, 0.12],
    ]),
    oval(-3.95),
    oval(3.95),
    ...[-8.1, -3.9, 3.9, 8.1].flatMap((x) =>
      engine(x, 0.82 + Math.abs(x) * 0.035, 4.1, 0.76, 4.2)
    ),
  ];
  const hard: Part[] = [
    rod(0.04, 1.2, DARK, { x: 0.16, y: 2, z: 3.9, rx: 1.4 }, 5),
    rod(0.04, 1.2, DARK, { x: -0.16, y: 2, z: 3.9, rx: 1.4 }, 5),
    box(1.5, 0.05, 5.4, DARK, { y: -1.6, z: -0.2 }),
  ];
  return {
    key: "b24",
    body: fuse(parts, hard),
    props: [-8.1, -3.9, 3.9, 8.1].map((x) => [
      x,
      0.82 + Math.abs(x) * 0.035,
      4.4,
      1.77,
    ]),
    top: 0x4e4f3a,
    under: 0x858d92,
    mark: "stripes",
    matte: 0.6,
    wing: [12.4, 0.35, 1.05],
    side: [-5.6, 0.2, 0.72],
  };
}

export function chute() {
  const gores = 24;
  const canopy = new SphereGeometry(4.1, gores, 7, 0, Math.PI * 2, 0, 1.5);
  const at = canopy.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i);
    const y = at.getY(i);
    const z = at.getZ(i);
    const a = Math.atan2(z, x);
    const low = 1 - y / 4.1;
    const pinch = 1 - 0.085 * low * Math.abs(Math.sin((a * gores) / 4));
    at.setXYZ(i, x * pinch, y * 0.82 + 7.2, z * pinch);
  }
  canopy.computeVertexNormals();
  const cords: Part[] = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const reach = Math.hypot(3.9, 5.6);
    return rod(
      0.022,
      reach,
      0xb9b8a8,
      {
        x: Math.cos(a) * 1.95,
        y: 4.5,
        z: Math.sin(a) * 1.95,
        rx: Math.sin(a) * 0.608,
        rz: -Math.cos(a) * 0.608,
      },
      3
    );
  });
  return fuse(
    [
      [canopy, 0xaeb19c],
      [new SphereGeometry(0.17, 8, 6).translate(0, 1.55, 0), 0x3b3e2f],
    ],
    [
      ...cords,
      box(0.5, 0.68, 0.42, 0x4a4b38, { y: 1.05 }),
      box(0.44, 0.34, 0.3, 0x55543e, { y: 0.86, z: 0.3 }),
      box(0.17, 0.85, 0.2, 0x44452f, { x: -0.13, y: 0.36, rx: 0.12 }),
      box(0.17, 0.85, 0.2, 0x44452f, { x: 0.13, y: 0.36, rx: -0.08 }),
    ]
  );
}

export function barrage() {
  return fuse(
    [
      [
        spindle(
          [
            [-5.6, 0.1],
            [-4.4, 1.3],
            [-2, 2.3],
            [1, 2.7],
            [3.4, 2.2],
            [4.9, 1.1],
            [5.4, 0.05],
          ],
          20
        ),
        0x9aa0a0,
      ],
      [
        blade(
          [
            { at: [0, -0.4, -3], chord: 3.4, thick: 0.4 },
            { at: [0, -3.4, -4.4], chord: 2.4, thick: 0.5 },
          ],
          true
        ),
        0x8f9596,
      ],
      ...[-1, 1].map((side): Smooth => [
        blade([
          { at: [side * 0.6, 0.4, -3], chord: 3.4, thick: 0.4 },
          { at: [side * 3.6, 1.7, -4.4], chord: 2.4, thick: 0.5 },
        ]),
        0x8f9596,
      ]),
    ],
    [rod(0.07, 190, 0x3b3f41, { y: -97.5 }, 4)]
  );
}
