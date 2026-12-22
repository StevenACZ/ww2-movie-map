import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  TorusGeometry,
} from "three";
import {
  box,
  type Part,
  part,
  plan,
  profile,
  rod,
  tube,
  wheel,
} from "../../arsenal/parts";
import { bag, limb } from "./men";
import { noise } from "./shots";
import { fuse, type Smooth } from "./superfort";

const TIMBER = 0x5a452e;
const RUST = 0x3b2a20;
const DRAB = 0x5b5638;

type Point = readonly [s: number, n: number];

export const LINE: Point[] = [
  [-44, 0],
  [-31, 0],
  [-31, -4.2],
  [-27, -4.2],
  [-27, 0],
  [-10, 0],
  [-10, -4.2],
  [-6, -4.2],
  [-6, 0],
  [13, 0],
  [13, -4.2],
  [17, -4.2],
  [17, 0],
  [33, 0],
  [33, -4.2],
  [37, -4.2],
  [37, 0],
  [50, 0],
];

export const STEP = -1.32;
export const DUCK = -1.86;

const SECTION: [n: number, y: number, hex: number][] = [
  [3.4, -0.5, 0x84755d],
  [2.5, 0.28, 0x7f6f57],
  [1.7, 0.46, 0x84745c],
  [1.02, 0.3, 0x7d6d55],
  [0.98, -0.3, 0x3f3122],
  [0.92, STEP, 0x37291c],
  [0.42, STEP, 0x5a4631],
  [0.38, -1.95, 0x33261a],
  [-0.52, -1.95, 0x3a2d1f],
  [-0.66, -0.4, 0x46371f],
  [-0.74, 0.3, 0x7d6d55],
  [-1.5, 0.5, 0x84745c],
  [-2.6, 0.2, 0x7f6f57],
  [-3.6, -0.5, 0x84755d],
];

function offsets(line: readonly Point[]) {
  return line.map((point, i) => {
    const a = line[Math.max(0, i - 1)]!;
    const b = line[Math.min(line.length - 1, i + 1)]!;
    const one = i ? Math.atan2(point[1] - a[1], point[0] - a[0]) : null;
    const two =
      i < line.length - 1 ? Math.atan2(b[1] - point[1], b[0] - point[0]) : null;
    const p = one ?? two!;
    const q = two ?? one!;
    const x = -Math.sin(p) - Math.sin(q);
    const y = Math.cos(p) + Math.cos(q);
    const l = Math.hypot(x, y);
    const half = Math.cos((p - q) / 2);
    return [x / l / half, y / l / half] as const;
  });
}

export function inTrench(s: number, n: number, margin = 1.35) {
  for (let i = 0; i < LINE.length - 1; i++) {
    const [ax, ay] = LINE[i]!;
    const [bx, by] = LINE[i + 1]!;
    const dx = bx - ax;
    const dy = by - ay;
    const u = Math.max(
      0,
      Math.min(1, ((s - ax) * dx + (n - ay) * dy) / (dx * dx + dy * dy))
    );
    if (Math.hypot(s - ax - dx * u, n - ay - dy * u) < margin) return true;
  }
  return false;
}

export function trenchWalls(): BufferGeometry {
  const side = offsets(LINE);
  const position: number[] = [];
  const colour: number[] = [];
  const index: number[] = [];
  const tint = new Color();
  const wide = SECTION.length;
  let rows = 0;
  const along: [number, number, number, number][] = [];
  for (let i = 0; i < LINE.length - 1; i++) {
    const [ax, ay] = LINE[i]!;
    const [bx, by] = LINE[i + 1]!;
    const steps = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 0.45));
    for (let k = i ? 1 : 0; k <= steps; k++) {
      const u = k / steps;
      const [ox, oy] = side[i]!;
      const [px, py] = side[i + 1]!;
      along.push([
        ax + (bx - ax) * u,
        ay + (by - ay) * u,
        k === 0
          ? ox
          : k === steps
            ? px
            : -(by - ay) / Math.hypot(bx - ax, by - ay),
        k === 0
          ? oy
          : k === steps
            ? py
            : (bx - ax) / Math.hypot(bx - ax, by - ay),
      ]);
    }
  }
  for (const [s, n, ox, oy] of along) {
    SECTION.forEach(([out, y, hex], j) => {
      const wild = noise(s * 7.3 + n * 3.1 + j * 11.7) - 0.5;
      const wall = j > 3 && j < 10;
      const reach = out + wild * (wall ? 0.05 : 0.3);
      position.push(
        s + ox * reach,
        y + wild * (wall ? 0.02 : 0.22),
        -(n + oy * reach)
      );
      const deep = 0.55 + 0.45 * Math.max(0, Math.min(1, (y + 2) / 2.2));
      tint
        .set(hex)
        .multiplyScalar(deep * (0.8 + 0.4 * noise(s * 3.7 + j * 5.3)));
      colour.push(tint.r, tint.g, tint.b);
    });
    rows++;
  }
  for (let i = 0; i < rows - 1; i++)
    for (let j = 0; j < wide - 1; j++) {
      const a = i * wide + j;
      index.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setAttribute(
    "color",
    new BufferAttribute(new Float32Array(colour), 3)
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function* sacks(): Generator<
  [s: number, y: number, n: number, yaw: number, size: number]
> {
  for (let i = 0; i < LINE.length - 1; i++) {
    const [ax, ay] = LINE[i]!;
    const [bx, by] = LINE[i + 1]!;
    const l = Math.hypot(bx - ax, by - ay);
    const dx = (bx - ax) / l;
    const dy = (by - ay) / l;
    const yaw = Math.atan2(dx, -dy);
    for (const [out, low, courses] of [
      [1.04, -0.06, 3],
      [-0.82, 0.1, 2],
    ] as const)
      for (let c = 0; c < courses; c++)
        for (let u = 0.26 + (c % 2) * 0.27; u < l; u += 0.54) {
          const wild = noise(u * 3.1 + i * 17 + c * 5) - 0.5;
          const back = out + Math.sign(out) * (c * 0.07 + wild * 0.08);
          yield [
            ax + dx * u - dy * back,
            low + c * 0.17 + wild * 0.03,
            ay + dy * u + dx * back,
            yaw + wild * 0.22,
            0.94 + wild * 0.2,
          ];
        }
  }
}

export function sack(): BufferGeometry {
  const body = bag(0.26, 0.17, 0.52, 0, 0, 0, 10);
  const at = body.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const z = at.getZ(i);
    const k = 1 - 0.5 * (Math.abs(z) / 0.27) ** 4;
    at.setY(i, at.getY(i) * k);
    at.setX(i, at.getX(i) * (1 - 0.18 * (Math.abs(z) / 0.27) ** 4));
  }
  body.computeVertexNormals();
  return fuse([[body, 0x7b6b4c]]);
}

export function duckboard(): BufferGeometry {
  const parts: Part[] = [-0.2, 0.2].map((x) =>
    box(0.06, 0.07, 1.94, TIMBER, { x })
  );
  for (let i = 0; i < 13; i++)
    parts.push(
      box(0.52, 0.025, 0.09, i % 3 ? 0x67502f : 0x5b452c, {
        y: 0.045,
        z: -0.9 + i * 0.15,
        ry: (noise(i * 3) - 0.5) * 0.06,
      })
    );
  return fuse([], parts);
}

export function wire(seed: number): BufferGeometry {
  const parts: Part[] = [];
  const smooth: Smooth[] = [];
  for (let i = 0; i < 3; i++)
    parts.push(
      rod(
        0.016,
        1.35,
        RUST,
        {
          x: (noise(seed + i) - 0.5) * 0.9,
          y: 0.6,
          z: i * 1.6 - 1.6,
          rz: (noise(seed * 3 + i) - 0.5) * 0.5,
        },
        4
      )
    );
  for (let c = 0; c < 3; c++) {
    const path: [number, number, number, number][] = [];
    const turns = 5.5;
    for (let k = 0; k <= 60; k++) {
      const u = k / 60;
      const a = u * turns * Math.PI * 2 + c * 2.1;
      const r = 0.42 + 0.1 * Math.sin(u * 17 + seed + c);
      path.push([
        Math.cos(a) * r + (c - 1) * 0.5,
        0.46 + Math.sin(a) * r * 0.9,
        (u - 0.5) * 4.4 + Math.sin(a * 0.5) * 0.12,
        0.012,
      ]);
    }
    smooth.push([limb(path, 3), RUST]);
  }
  return fuse(smooth, parts);
}

export function stump(seed: number): BufferGeometry {
  const tall = 2.2 + 5.2 * noise(seed * 3.3);
  const lean = (noise(seed * 5.1) - 0.5) * 0.9;
  const r = 0.17 + 0.1 * noise(seed * 7.7);
  const trunk: Smooth[] = [
    [
      limb(
        [
          [0, -0.4, 0, r * 1.7],
          [0, 0.3, 0, r * 1.15],
          [lean * 0.3, tall * 0.45, 0, r * 0.95],
          [lean * 0.8, tall * 0.85, 0.05, r * 0.8],
          [lean, tall, 0.08, r * 0.45],
        ],
        8
      ),
      0x3a3026,
    ],
  ];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + seed;
    trunk.push([
      limb(
        [
          [
            lean + Math.cos(a) * r * 0.4,
            tall - 0.15,
            Math.sin(a) * r * 0.4,
            r * 0.26,
          ],
          [
            lean + Math.cos(a) * r * 0.8,
            tall + 0.15 + 0.6 * noise(seed * 9 + i),
            Math.sin(a) * r * 0.8,
            0.008,
          ],
        ],
        4
      ),
      0x6b5638,
    ]);
  }
  for (let i = 0; i < 3; i++) {
    const a = seed * 2 + i * 2.2;
    const y = tall * (0.45 + 0.17 * i);
    const l = 0.5 + 1.1 * noise(seed + i * 3);
    trunk.push([
      limb(
        [
          [lean * 0.6, y, 0, r * 0.4],
          [
            lean * 0.6 + Math.cos(a) * l,
            y + 0.35 * l,
            Math.sin(a) * l,
            r * 0.16,
          ],
        ],
        5
      ),
      0x332a21,
    ]);
  }
  return fuse(trunk);
}

const LOOP: [z: number, y: number][] = [
  [-3.95, 1.02],
  [-3.5, 0.32],
  [-2.3, 0.02],
  [1.2, 0.02],
  [2.5, 0.3],
  [3.75, 1.35],
  [4.02, 1.95],
  [3.75, 2.36],
  [2.7, 2.42],
  [-1.2, 2.3],
  [-3.55, 1.66],
  [-3.98, 1.36],
];

const lengths = LOOP.map(([z, y], i) => {
  const [a, b] = LOOP[(i + 1) % LOOP.length]!;
  return Math.hypot(a - z, b - y);
});
const AROUND = lengths.reduce((a, b) => a + b);
export const SHOES = 90;

export function* shoes(
  run: number
): Generator<[x: number, y: number, z: number, pitch: number]> {
  for (let i = 0; i < SHOES; i++) {
    let s = ((((i / SHOES) * AROUND - run) % AROUND) + AROUND) % AROUND;
    let k = 0;
    while (s > lengths[k]!) s -= lengths[k++]!;
    const [z, y] = LOOP[k]!;
    const [a, b] = LOOP[(k + 1) % LOOP.length]!;
    const u = s / lengths[k]!;
    for (const x of [-1.34, 1.34])
      yield [x, y + (b - y) * u, z + (a - z) * u, Math.atan2(-(b - y), a - z)];
  }
}

export function shoe(): BufferGeometry {
  return fuse(
    [],
    [
      box(0.54, 0.035, 0.25, 0x4d4334),
      box(0.54, 0.05, 0.03, 0x5b4f3c, { y: -0.03, z: 0.1 }),
    ]
  );
}

export function markFour(): BufferGeometry {
  const paint = 0x5d5438;
  const dark = 0x4c4530;
  const inner = LOOP.map(([z, y]): [number, number] => [
    z * 0.985,
    1.2 + (y - 1.2) * 0.965,
  ]);
  const parts: Part[] = [
    profile(
      [
        [-3, 0.55],
        [2.2, 0.55],
        [3, 1.15],
        [2.75, 1.95],
        [1.95, 2.12],
        [-1.4, 2.05],
        [-3.3, 1.5],
      ],
      2.1,
      paint
    ),
    box(1.36, 0.55, 0.95, paint, { y: 2.32, z: 1.55 }),
    box(1.24, 0.05, 0.95, dark, { y: 2.61, z: 1.55 }),
    box(0.4, 0.1, 0.03, 0x15130f, { x: 0.36, y: 2.4, z: 2.04 }),
    box(0.4, 0.1, 0.03, 0x15130f, { x: -0.36, y: 2.4, z: 2.04 }),
    box(1.1, 0.34, 0.7, paint, { y: 2.26, z: -0.55 }),
    rod(0.07, 0.75, 0x241d17, { x: 0.25, y: 2.45, z: 0.35, rx: 1.35 }, 7),
    box(1.5, 0.7, 0.5, dark, { y: 1.35, z: -3.35 }),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      profile(inner, 0.5, paint, { x: side * 1.34 }),
      profile(
        [
          [-1.5, 0.62],
          [1.05, 0.62],
          [1.5, 0.9],
          [1.5, 1.72],
          [1.05, 1.86],
          [-1.5, 1.86],
        ],
        0.62,
        dark,
        { x: side * 1.86 }
      ),
      box(0.06, 0.95, 1.05, paint, {
        x: side * 2.12,
        y: 1.24,
        z: 1.42,
        ry: side * -0.62,
      }),
      part(new CylinderGeometry(0.34, 0.34, 0.9, 14), dark, {
        x: side * 1.92,
        y: 1.24,
        z: 1.38,
      }),
      tube(0.075, 0.06, 1.35, 0x2a251d, { x: side * 1.98, y: 1.28, z: 2.2 }, 9),
      tube(0.035, 0.03, 0.55, 0x2a251d, {
        x: side * 2.2,
        y: 1.35,
        z: -1.55,
        ry: side * 2.2,
      }),
      box(0.08, 0.04, 6.2, dark, {
        x: side * 1.62,
        y: 2.36,
        z: -0.2,
        rx: -0.05,
      })
    );
    for (let i = 0; i < 9; i++)
      parts.push(
        wheel(0.035, 0.02, 0x3e3826, {
          x: side * 1.6,
          y: 0.55,
          z: -2.6 + i * 0.62,
        }),
        wheel(0.035, 0.02, 0x3e3826, {
          x: side * 1.6,
          y: 2.02,
          z: -1.9 + i * 0.55,
        })
      );
  }
  return fuse([], parts);
}

function spoked(r: number): Smooth[] {
  const list: Smooth[] = [
    [new TorusGeometry(r, 0.045, 6, 22).rotateY(Math.PI / 2), 0x4a4129],
    [new CylinderGeometry(0.13, 0.13, 0.3, 10).rotateZ(Math.PI / 2), 0x4a4129],
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    list.push([
      new CylinderGeometry(0.02, 0.028, r - 0.1, 5)
        .translate(0, r / 2, 0)
        .rotateX(a),
      0x5d5233,
    ]);
  }
  return list;
}

export function carriage(): BufferGeometry {
  const smooth: Smooth[] = [];
  for (const side of [-1, 1])
    for (const [geometry, hex] of spoked(0.7))
      smooth.push([geometry.translate(side * 0.78, 0.7, 0), hex]);
  const parts: Part[] = [
    rod(0.05, 1.6, 0x4a4129, { y: 0.7, rz: Math.PI / 2 }, 8),
    box(1.5, 0.92, 0.03, DRAB, { y: 1.05, z: 0.3, rx: -0.16 }),
    box(1.1, 0.34, 0.03, DRAB, { y: 1.63, z: 0.16, rx: -0.4 }),
    box(1.4, 0.4, 0.03, DRAB, { y: 0.42, z: 0.34, rx: 0.1 }),
    tube(0.075, 0.09, 2.7, DRAB, { y: 0.5, z: -1.25, rx: -0.2 }, 9),
    box(0.55, 0.24, 0.08, DRAB, { y: 0.16, z: -2.55, rx: 0.4 }),
    box(0.3, 0.26, 0.7, DRAB, { y: 0.86, z: -0.1 }),
  ];
  return fuse(smooth, parts);
}

export function barrel(): BufferGeometry {
  return fuse(
    [],
    [
      tube(0.085, 0.062, 2.45, 0x45402b, { z: 0.75 }, 12),
      tube(0.07, 0.07, 1.6, 0x4d472e, { y: 0.15, z: 0.35 }, 10),
      box(0.2, 0.22, 0.3, 0x3a3524, { z: -0.52 }),
      tube(0.075, 0.075, 0.12, 0x3a3524, { z: 1.95 }, 12),
    ]
  );
}

export function shells(): BufferGeometry {
  const parts: Part[] = [];
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 9 - j; i++)
      parts.push(
        tube(
          0.045,
          0.045,
          0.3,
          0xa07a35,
          {
            x: (i - (8 - j) / 2) * 0.095,
            y: 0.05 + j * 0.082,
          },
          8
        ),
        tube(
          0.042,
          0.012,
          0.22,
          0x6d6a52,
          {
            x: (i - (8 - j) / 2) * 0.095,
            y: 0.05 + j * 0.082,
            z: 0.26,
          },
          8
        )
      );
  return fuse([], parts);
}

export function pond(radius: number): BufferGeometry {
  return plan(
    Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2;
      return [Math.cos(a) * radius, Math.sin(a) * radius] as [number, number];
    }),
    0.01,
    0xffffff
  )[0];
}
