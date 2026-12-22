import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LatheGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { box, type Part, star, rod } from "../../arsenal/parts";

export type Smooth = [BufferGeometry, number];

export function fuse(parts: Smooth[], hard: Part[] = []): BufferGeometry {
  const all = [
    ...parts.map(([geometry, hex]) => [geometry, new Color(hex)] as const),
    ...hard,
  ].map(([geometry, color]) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    flat.deleteAttribute("uv");
    if (!flat.getAttribute("normal")) flat.computeVertexNormals();
    const count = flat.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    if (!flat.getAttribute("color"))
      flat.setAttribute("color", new BufferAttribute(colors, 3));
    return flat;
  });
  const merged = mergeGeometries(all, false)!;
  for (const piece of all) piece.dispose();
  return merged;
}

export function spindle(
  points: [z: number, r: number][],
  segments = 28
): BufferGeometry {
  return new LatheGeometry(
    points.map(([z, r]) => new Vector2(r, z)),
    segments
  ).rotateX(Math.PI / 2);
}

interface Section {
  at: [number, number, number];
  chord: number;
  thick: number;
}

export function blade(sections: Section[], upright = false): BufferGeometry {
  const profile: [number, number][] = [];
  const steps = 9;
  const depth = (u: number) =>
    5 *
    (0.2969 * Math.sqrt(u) -
      0.126 * u -
      0.3516 * u * u +
      0.2843 * u ** 3 -
      0.1036 * u ** 4);
  for (let i = steps; i >= 0; i--) {
    const u = (1 - Math.cos((i / steps) * Math.PI)) / 2;
    profile.push([u, depth(u)]);
  }
  for (let i = 1; i <= steps; i++) {
    const u = (1 - Math.cos((i / steps) * Math.PI)) / 2;
    profile.push([u, -depth(u) * 0.8]);
  }
  const n = profile.length;
  const position: number[] = [];
  const index: number[] = [];
  for (const { at, chord, thick } of sections)
    for (const [u, v] of profile) {
      const lift = v * thick * chord;
      position.push(
        at[0] + (upright ? lift : 0),
        at[1] + (upright ? 0 : lift),
        at[2] - u * chord
      );
    }
  for (let s = 0; s < sections.length - 1; s++)
    for (let i = 0; i < n - 1; i++) {
      const a = s * n + i;
      index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  const last = (sections.length - 1) * n;
  for (let i = 1; i < n - 1; i++) index.push(last, last + i, last + i + 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const probe = geometry.getAttribute("normal");
  const mid = Math.floor(n * 0.25);
  const wrong = upright ? probe.getX(mid) < 0 : probe.getY(mid) < 0;
  if (wrong) {
    for (let i = 0; i < index.length; i += 3) {
      const swap = index[i + 1]!;
      index[i + 1] = index[i + 2]!;
      index[i + 2] = swap;
    }
    geometry.setIndex(index);
    geometry.computeVertexNormals();
  }
  return geometry;
}

const SILVER = 0xb9bec2;
const GLASS = 0x1c2f45;
const DARK = 0x24282b;

function roundel(at: {
  x: number;
  y: number;
  z: number;
  size: number;
  side?: number;
  under?: boolean;
}): Part[] {
  const { x, y, z, size, side, under } = at;
  const flat = side === undefined;
  const lay = flat
    ? { rx: under ? Math.PI / 2 : -Math.PI / 2 }
    : { ry: (Math.PI / 2) * side };
  const out = flat ? (under ? -1 : 1) : side!;
  const push = (k: number) =>
    flat ? { x, y: y + out * k, z } : { x: x + out * k, y, z };
  const disc = rod(size, size * 0.012, 0x1d2f55, {}, 28);
  if (flat) disc[0].translate(x, y, z);
  else disc[0].rotateZ(Math.PI / 2).translate(x, y, z);
  const bar = box(size * 3.9, size * 0.62, size * 0.01, 0xe4e2da, {
    ...lay,
    ...push(0),
  });
  return [
    bar,
    disc,
    star(size * 0.96, 0xf0eee6, { ...lay, ...push(size * 0.01) }),
  ];
}

type Stroke = readonly [y: number, z: number, h: number, l: number, r: number];

const CIRCLE_R: readonly Stroke[] = [
  [0.125, 0.0105, 0.034, 0.0055, 0],
  [0.14, 0.0015, 0.0052, 0.015, 0],
  [0.1255, 0.0015, 0.0052, 0.015, 0],
  [0.133, -0.0065, 0.013, 0.0052, 0],
  [0.1165, -0.005, 0.02, 0.0052, 0.5],
];

const TRIANGLE_N: readonly Stroke[] = [
  [0.094, 0, 0.0046, 0.078, 0],
  [0.1265, 0.0188, 0.0754, 0.0046, -0.524],
  [0.1265, -0.0188, 0.0754, 0.0046, 0.524],
  [0.1155, 0.0088, 0.026, 0.0046, 0],
  [0.1155, -0.0088, 0.026, 0.0046, 0],
  [0.1155, 0, 0.0305, 0.0046, 0.56],
];

export type Tail = "circle-r" | "triangle-n";

export function superfort(tail: Tail = "circle-r"): BufferGeometry {
  const parts: Smooth[] = [
    [
      spindle(
        [
          [-0.5, 0.004],
          [-0.492, 0.013],
          [-0.45, 0.0185],
          [-0.36, 0.027],
          [-0.24, 0.038],
          [-0.12, 0.0455],
          [0, 0.048],
          [0.26, 0.048],
          [0.392, 0.0478],
        ],
        36
      ),
      SILVER,
    ],
    [
      spindle(
        [
          [0.392, 0.0478],
          [0.425, 0.0455],
          [0.452, 0.0398],
          [0.474, 0.031],
          [0.489, 0.0196],
          [0.497, 0.009],
          [0.4995, 0],
        ],
        36
      ),
      GLASS,
    ],
    [
      blade(
        [
          { at: [0, 0.018, -0.25], chord: 0.235, thick: 0.05 },
          { at: [0, 0.046, -0.3], chord: 0.185, thick: 0.07 },
          { at: [0, 0.085, -0.335], chord: 0.145, thick: 0.09 },
          { at: [0, 0.18, -0.381], chord: 0.094, thick: 0.09 },
          { at: [0, 0.212, -0.402], chord: 0.062, thick: 0.07 },
          { at: [0, 0.22, -0.42], chord: 0.028, thick: 0.05 },
        ],
        true
      ),
      SILVER,
    ],
  ];
  const hard: Part[] = [];
  for (const side of [-1, 1]) {
    parts.push(
      [
        blade([
          { at: [0, -0.004, 0.17], chord: 0.182, thick: 0.19 },
          { at: [side * 0.1, 0.002, 0.163], chord: 0.166, thick: 0.18 },
          { at: [side * 0.35, 0.019, 0.137], chord: 0.129, thick: 0.15 },
          { at: [side * 0.62, 0.038, 0.105], chord: 0.09, thick: 0.12 },
          { at: [side * 0.69, 0.043, 0.09], chord: 0.066, thick: 0.1 },
          { at: [side * 0.712, 0.045, 0.074], chord: 0.034, thick: 0.08 },
        ]),
        SILVER,
      ],
      [
        blade([
          { at: [0, 0.012, -0.362], chord: 0.115, thick: 0.11 },
          { at: [side * 0.12, 0.013, -0.383], chord: 0.082, thick: 0.1 },
          { at: [side * 0.195, 0.013, -0.398], chord: 0.055, thick: 0.09 },
          { at: [side * 0.216, 0.013, -0.408], chord: 0.028, thick: 0.08 },
        ]),
        SILVER,
      ]
    );
    for (const [x, y, z] of [
      [0.234, 0.0, 0.236],
      [0.455, 0.016, 0.205],
    ] as const) {
      parts.push(
        [
          spindle(
            [
              [-0.17, 0.003],
              [-0.13, 0.015],
              [-0.07, 0.026],
              [0, 0.0325],
              [0.04, 0.0335],
              [0.056, 0.031],
              [0.06, 0.0268],
            ],
            24
          )
            .scale(1, 1.16, 1)
            .translate(side * x, y - 0.006, z),
          SILVER,
        ],
        [
          spindle(
            [
              [0.05, 0.029],
              [0.051, 0.0],
            ],
            20
          )
            .scale(1, 1.16, 1)
            .translate(side * x, y - 0.006, z),
          DARK,
        ],
        [
          spindle(
            [
              [0.05, 0.011],
              [0.07, 0.0095],
              [0.084, 0.0055],
              [0.089, 0],
            ],
            16
          ).translate(side * x, y - 0.002, z),
          0x8d9398,
        ]
      );
    }
    hard.push(
      ...roundel({ x: side * 0.0445, y: 0.004, z: -0.14, size: 0.019, side })
    );
  }
  hard.push(
    ...roundel({ x: -0.56, y: 0.0415, z: 0.062, size: 0.027 }),
    ...roundel({ x: 0.56, y: 0.026, z: 0.062, size: 0.027, under: true })
  );
  const x = 0.0068;
  for (const side of [-1, 1]) {
    const circled = tail === "circle-r";
    for (let i = 0; circled && i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      hard.push(
        box(0.0012, 0.0084, 0.0036, DARK, {
          x: side * x,
          y: 0.125 + Math.cos(a) * 0.03,
          z: -0.42 + Math.sin(a) * 0.03,
          rx: Math.PI / 2 - a,
        })
      );
    }
    for (const [y, z, h, l, r] of circled ? CIRCLE_R : TRIANGLE_N)
      hard.push(
        box(0.0012, h, l, DARK, {
          x: side * x,
          y,
          z: -0.42 + z * side,
          rx: r * side,
        })
      );
  }
  return fuse(parts, hard);
}
