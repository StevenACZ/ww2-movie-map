import { type BufferGeometry, CylinderGeometry, SphereGeometry } from "three";
import { box, type Part, part, rod } from "../../arsenal/parts";
import { still } from "./convoy";
import { fin, hood, loft, type PlaneSpec, radial, wing } from "./planes";
import { blade, fuse, type Smooth, spindle } from "./superfort";

const PAINT = 0xffffff;
const GLASS = 0x22333c;
const DARK = 0x17181a;
const TYRE = 0x141414;
const STEEL = 0x8f948f;
const FRAME = 0x2e362f;

export const HUB = { y: 0.02, z: 3.2, r: 1.68 };
export const STANCE = { y: 1.98, pitch: 0.19 };

export function hurricane({ gear = false, turning = true } = {}): PlaneSpec {
  const top = hood(
    [
      { z: -1.62, w: 0.24, h: 0.08, y: 0.76 },
      { z: -1.2, w: 0.33, h: 0.36, y: 0.74 },
      { z: -0.5, w: 0.35, h: 0.46, y: 0.72 },
      { z: 0.1, w: 0.34, h: 0.46, y: 0.7 },
      { z: 0.62, w: 0.26, h: 0.06, y: 0.7 },
    ],
    [-1.25, -0.95, -0.62, -0.28, 0.08]
  );
  const parts: Smooth[] = [
    [
      loft([
        { z: -5.8, w: 0.04, h: 0.16, y: 0.36 },
        { z: -4.8, w: 0.16, h: 0.38, y: 0.28 },
        { z: -3.2, w: 0.3, h: 0.59, y: 0.2, square: 2.3 },
        { z: -1.7, w: 0.42, h: 0.76, y: 0.1, square: 2.4 },
        { z: -0.4, w: 0.47, h: 0.82, y: 0.02, square: 2.4 },
        { z: 0.7, w: 0.47, h: 0.76, y: -0.02, square: 2.3 },
        { z: 1.8, w: 0.44, h: 0.62, y: -0.02 },
        { z: 2.5, w: 0.4, h: 0.5, y: 0 },
        { z: 2.98, w: 0.34, h: 0.38, y: 0.02 },
      ]),
      PAINT,
    ],
    [
      spindle(
        [
          [3, 0.33],
          [3.24, 0.28],
          [3.5, 0.17],
          [3.68, 0],
        ],
        18
      ).translate(0, 0.02, 0),
      DARK,
    ],
    [
      loft(
        [
          { z: -1.25, w: 0.24, h: 0.08, y: -0.86, square: 3 },
          { z: -0.7, w: 0.42, h: 0.27, y: -0.92, square: 3 },
          { z: 0.05, w: 0.44, h: 0.31, y: -0.92, square: 3 },
          { z: 0.3, w: 0.42, h: 0.28, y: -0.9, square: 3 },
        ],
        18
      ),
      PAINT,
    ],
    [
      loft(
        [
          { z: 0.26, w: 0.36, h: 0.22, y: -0.9, square: 3 },
          { z: 0.32, w: 0.36, h: 0.22, y: -0.9, square: 3 },
        ],
        18
      ),
      0x0c0d0e,
    ],
    ...wing([
      [0, 1.32, 2.52, -0.6, 0.16],
      [1.35, 1.28, 2.46, -0.6, 0.16],
      [2.9, 1.1, 2.12, -0.49, 0.14],
      [4.7, 0.88, 1.68, -0.36, 0.12],
      [5.6, 0.66, 1.3, -0.3, 0.1],
      [5.98, 0.36, 0.8, -0.27, 0.08],
      [6.1, 0.05, 0.3, -0.26, 0.05],
    ]),
    ...wing([
      [0, -4.15, 1.4, 0.42, 0.11],
      [1.05, -4.28, 1.18, 0.42, 0.1],
      [1.52, -4.46, 0.8, 0.42, 0.08],
      [1.7, -4.68, 0.34, 0.42, 0.06],
    ]),
    fin([
      [0.3, -3.95, 1.95],
      [0.8, -4.32, 1.68],
      [1.3, -4.58, 1.36],
      [1.62, -4.8, 1],
      [1.8, -5.04, 0.6],
      [1.88, -5.28, 0.2],
    ]),
    top.smooth,
  ];
  const hard: Part[] = [
    ...top.hard,
    box(0.08, 0.14, 0.05, DARK, { y: 0.92, z: 0.72 }),
    rod(0.028, 0.72, 0x3a3d3a, { y: 1.22, z: -2.1 }, 5),
    box(0.26, 0.16, 0.5, STEEL, { y: -0.68, z: 1.35 }),
  ];
  for (const side of [-1, 1]) {
    for (const [x, y, z] of [
      [2.02, -0.55, 1.19],
      [2.2, -0.54, 1.17],
      [2.38, -0.525, 1.15],
      [2.56, -0.51, 1.13],
    ] as const)
      hard.push(box(0.1, 0.07, 0.06, 0x7d2a20, { x: side * x, y, z }));
    for (let i = 0; i < 3; i++)
      hard.push(
        box(0.09, 0.13, 0.26, 0x33291f, {
          x: side * 0.45,
          y: 0.2,
          z: 1.42 + i * 0.36,
        })
      );
    if (!gear) continue;
    hard.push(
      rod(0.07, 1.42, STEEL, { x: side * 1.16, y: -1.2, z: 1.12 }, 8),
      rod(0.04, 1.1, STEEL, { x: side * 1.16, y: -1.05, z: 0.72, rx: 0.6 }, 6),
      box(0.05, 0.86, 0.46, 0xa9b8b0, { x: side * 1.27, y: -1.12, z: 1.12 }),
      part(new CylinderGeometry(0.4, 0.4, 0.22, 18), TYRE, {
        rz: Math.PI / 2,
        x: side * 1.16,
        y: -1.86,
        z: 1.12,
      }),
      part(new CylinderGeometry(0.2, 0.2, 0.24, 12), 0x8d9290, {
        rz: Math.PI / 2,
        x: side * 1.16,
        y: -1.86,
        z: 1.12,
      })
    );
  }
  if (gear)
    hard.push(
      rod(0.05, 0.5, STEEL, { y: -0.12, z: -5.2 }, 6),
      part(new CylinderGeometry(0.15, 0.15, 0.1, 12), TYRE, {
        rz: Math.PI / 2,
        y: -0.42,
        z: -5.25,
      })
    );
  return {
    key: `hurricane-${gear}-${turning}`,
    body: fuse(parts, hard),
    props: [[0, HUB.y, HUB.z, turning ? HUB.r : 0.001]],
    top: 0x4e4a33,
    second: 0x35412e,
    under: 0xa9b8b0,
    mark: "raf",
    wing: [4.35, 0.02, 0.62],
    side: [-2.5, 0.22, 0.46],
    early: true,
    matte: 0.42,
  };
}

export function airscrew(): BufferGeometry {
  const parts: Smooth[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    parts.push(
      [
        blade([
          { at: [0.2, 0, 0.08], chord: 0.16, thick: 0.4 },
          { at: [0.7, 0, 0.13], chord: 0.27, thick: 0.16 },
          { at: [1.25, 0, 0.11], chord: 0.24, thick: 0.1 },
          { at: [1.52, 0, 0.08], chord: 0.16, thick: 0.08 },
          { at: [1.68, 0, 0.02], chord: 0.05, thick: 0.08 },
        ])
          .rotateX(0.9)
          .rotateZ(a),
        0x1b1c1d,
      ],
      [
        blade([
          { at: [1.5, 0, 0.085], chord: 0.17, thick: 0.12 },
          { at: [1.6, 0, 0.055], chord: 0.12, thick: 0.12 },
        ])
          .rotateX(0.9)
          .rotateZ(a),
        0xa8862a,
      ]
    );
  }
  return still(parts, []);
}

type Bar = [r0: number, z0: number, r1: number, z1: number, a: number];

function strut([r0, z0, r1, z1, a]: Bar, y: number, tall: number): Part {
  const x0 = Math.cos(a) * r0;
  const y0 = y + Math.sin(a) * r0 * tall;
  const x1 = Math.cos(a) * r1;
  const y1 = y + Math.sin(a) * r1 * tall;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const long = Math.hypot(dx, dy, dz);
  return part(
    new CylinderGeometry(0.025, 0.025, long, 5)
      .rotateX(Math.PI / 2)
      .rotateX(-Math.asin(dy / long))
      .rotateY(Math.atan2(dx, dz)),
    FRAME,
    { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2 }
  );
}

function nose(): { smooth: Smooth[]; hard: Part[] } {
  const rings: [z: number, r: number][] = [
    [4.95, 0.06],
    [4.82, 0.3],
    [4.5, 0.52],
    [4.02, 0.66],
    [3.42, 0.72],
  ];
  const tall = 1.12;
  const y = -0.12;
  const hard: Part[] = [];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    for (let i = 0; i < rings.length - 1; i++)
      hard.push(
        strut(
          [
            rings[i]![1] * 1.01,
            rings[i]![0],
            rings[i + 1]![1] * 1.01,
            rings[i + 1]![0],
            a,
          ],
          y,
          tall
        )
      );
    for (const [z, r] of rings.slice(1))
      hard.push(
        box((r * Math.PI) / 5.8, 0.045, 0.05, FRAME, {
          x: Math.cos(a) * r * 1.005,
          y: y + Math.sin(a) * r * tall * 1.005,
          z,
          rz: Math.atan2(Math.cos(a) * tall, -Math.sin(a)),
        })
      );
  }
  return {
    smooth: [
      [
        loft(
          rings.map(([z, r]) => ({ z, w: r, h: r * tall, y })),
          24
        ),
        GLASS,
      ],
    ],
    hard,
  };
}

const BREAK = -5.4;

function tailplane(): Smooth[] {
  const parts: Smooth[] = wing([
    [0, -8.75, 2, 0.72, 0.12],
    [1.8, -8.85, 1.8, 0.74, 0.11],
    [3.15, -8.98, 1.55, 0.76, 0.1],
  ]);
  for (const side of [-1, 1]) {
    const [oval, hex] = fin([
      [-0.36, -9.4, 0.6],
      [-0.12, -9.1, 1.32],
      [0.5, -8.86, 1.86],
      [1.2, -8.95, 1.82],
      [1.72, -9.22, 1.36],
      [1.98, -9.55, 0.6],
    ]);
    parts.push([oval.translate(side * 3.12, 0, 0), hex]);
  }
  return parts;
}

function boom(): Smooth {
  return [
    loft(
      [
        { z: -10.95, w: 0.05, h: 0.1, y: 0.5 },
        { z: -10.2, w: 0.2, h: 0.26, y: 0.44 },
        { z: -8, w: 0.36, h: 0.46, y: 0.28 },
        { z: BREAK, w: 0.5, h: 0.6, y: 0.16 },
      ],
      24
    ),
    PAINT,
  ];
}

function rags(z: number, r: number, face: number): Part[] {
  return Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * Math.PI * 2;
    const long = 0.35 + 0.5 * Math.abs(Math.sin(i * 7.3));
    return box(0.2, 0.03, long, i % 3 ? 0x5e655c : 0x3c423b, {
      x: Math.cos(a) * r,
      y: 0.16 + Math.sin(a) * r * 1.2,
      z: z + face * long * 0.4,
      rz: a + Math.PI / 2,
      rx: 0.3 * Math.sin(i * 3.1),
    });
  });
}

export function dornier(
  state: "whole" | "front" | "tail" = "whole"
): PlaneSpec {
  const front = state !== "tail";
  const rear = state !== "front";
  const parts: Smooth[] = [];
  const hard: Part[] = [];
  if (rear) {
    parts.push(boom(), ...tailplane());
    if (!front)
      parts.push([
        new CylinderGeometry(0.44, 0.44, 0.05, 18)
          .rotateX(Math.PI / 2)
          .translate(0, 0.16, BREAK - 0.1),
        0x0c0d0d,
      ]);
  }
  if (front) {
    const glazed = nose();
    const roof = hood(
      [
        { z: 0.7, w: 0.3, h: 0.1, y: 0.84 },
        { z: 1.1, w: 0.5, h: 0.42, y: 0.8 },
        { z: 2.2, w: 0.55, h: 0.55, y: 0.74 },
        { z: 3, w: 0.52, h: 0.42, y: 0.68 },
        { z: 3.7, w: 0.42, h: 0.06, y: 0.6 },
      ],
      [1.1, 1.55, 2, 2.45, 2.9, 3.3]
    );
    parts.push(
      [
        loft(
          [
            { z: BREAK, w: 0.5, h: 0.6, y: 0.16 },
            { z: -2.8, w: 0.62, h: 0.74, y: 0.1 },
            { z: -0.6, w: 0.7, h: 0.86, y: 0.06 },
            { z: 1.2, w: 0.74, h: 0.92, y: 0.02, square: 2.3 },
            { z: 2.6, w: 0.76, h: 0.92, y: -0.06, square: 2.3 },
            { z: 3.45, w: 0.72, h: 0.81, y: -0.12 },
          ],
          28
        ),
        PAINT,
      ],
      [
        loft(
          [
            { z: -0.5, w: 0.34, h: 0.1, y: -0.8 },
            { z: 0.1, w: 0.56, h: 0.42, y: -0.84, square: 2.4 },
            { z: 1.6, w: 0.62, h: 0.52, y: -0.86, square: 2.4 },
            { z: 2.8, w: 0.6, h: 0.44, y: -0.78, square: 2.4 },
            { z: 3.6, w: 0.46, h: 0.2, y: -0.62 },
          ],
          22
        ),
        PAINT,
      ],
      ...glazed.smooth,
      roof.smooth,
      ...wing([
        [0, 1.62, 4.1, 0.52, 0.16],
        [2.7, 1.5, 3.8, 0.56, 0.155],
        [5.4, 1.02, 2.95, 0.72, 0.14],
        [7.6, 0.55, 2.05, 0.86, 0.12],
        [8.6, 0.2, 1.35, 0.92, 0.1],
        [9, -0.25, 0.4, 0.95, 0.06],
      ])
    );
    hard.push(...glazed.hard, ...roof.hard);
    for (const side of [-1, 1]) {
      const x = side * 2.62;
      const y = 0.2;
      parts.push(
        [
          loft(
            [
              { z: -2.7, w: 0.06, h: 0.12, y: 0.24 },
              { z: -1.6, w: 0.38, h: 0.46, y: 0.12 },
              { z: 0.2, w: 0.6, h: 0.7, y: 0.02 },
              { z: 2.2, w: 0.64, h: 0.7, y: 0 },
            ],
            22
          ).translate(x, y, 0),
          PAINT,
        ],
        [
          loft(
            [
              { z: 2.1, w: 0.68, h: 0.72 },
              { z: 2.5, w: 0.77, h: 0.79 },
              { z: 3, w: 0.76, h: 0.78 },
              { z: 3.26, w: 0.66, h: 0.68 },
              { z: 3.2, w: 0.55, h: 0.57 },
            ],
            24
          ).translate(x, y, 0),
          PAINT,
        ],
        ...radial(3.3, 0.64, 0.24).map(([shape, hex]): Smooth => [
          shape.translate(x, y, 0),
          hex,
        ])
      );
    }
    for (const [x, y, z, rx] of [
      [0, 0.98, 0.7, -0.25],
      [0, -1.05, -0.5, 0.35],
      [0.3, 0.2, 4.75, 0],
    ] as const)
      hard.push(rod(0.028, 1, DARK, { x, y, z, rx: Math.PI / 2 + rx }, 6));
    hard.push(rod(0.03, 0.8, 0x3a3d3a, { y: 1.45, z: 0.1 }, 5));
    if (!rear) {
      parts.push([
        new CylinderGeometry(0.46, 0.46, 0.05, 18)
          .rotateX(Math.PI / 2)
          .translate(0, 0.16, BREAK + 0.1),
        0x0c0d0d,
      ]);
      hard.push(...rags(BREAK, 0.48, -1));
    }
  }
  if (!front) hard.push(...rags(BREAK, 0.46, 1));
  return {
    key: `dornier-${state}`,
    body: fuse(parts, hard),
    props: front
      ? [
          [-2.62, 0.2, 3.5, 1.75],
          [2.62, 0.2, 3.5, 1.75],
        ]
      : [[0, 0.16, BREAK, 0.001]],
    top: 0x3b463a,
    second: 0x2c3631,
    under: 0x93a5ad,
    mark: "cross",
    wing: [6.9, -0.35, 0.72],
    side: [-4.1, 0.16, 0.42],
    matte: 0.45,
  };
}

export function jumper(): BufferGeometry {
  return still(
    [
      [new SphereGeometry(0.16, 10, 8).translate(0, 1.55, 0), 0x3a2f24],
      [new CylinderGeometry(0.22, 0.2, 0.7, 10).translate(0, 1.1, 0), 0x4a5160],
    ],
    []
  );
}
