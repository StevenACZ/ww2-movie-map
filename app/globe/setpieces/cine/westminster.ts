import {
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  SphereGeometry,
} from "three";
import { box, type Part, part, rod } from "../../arsenal/parts";
import { still } from "./convoy";
import { Mason, type P3 } from "./mason";
import { noise } from "./shots";

const STONE = 0x84755b;
const PALE = 0x978868;
const SOOT = 0x574c3d;
const ROOF = 0x32383a;
const PANE = 0x1a2023;

const spike = (
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  hex = STONE
): Part[] => [
  box(r * 1.3, h * 0.5, r * 1.3, hex, { x, y: y + h * 0.25, z }),
  part(new ConeGeometry(r, h * 0.55, 4), hex, {
    x,
    y: y + h * 0.77,
    z,
    ry: Math.PI / 4,
  }),
];

function face(
  wide: number,
  low: number,
  high: number,
  out: number,
  bays: number,
  tiers: number
): Part[] {
  const parts: Part[] = [];
  const step = wide / bays;
  const tall = (high - low) / tiers;
  for (let i = 0; i <= bays; i++)
    parts.push(
      box(0.5, high - low, 0.5, PALE, {
        x: -wide / 2 + i * step,
        y: (low + high) / 2,
        z: out + 0.1,
      })
    );
  for (let j = 0; j < tiers; j++) {
    parts.push(
      box(wide, 0.55, 0.5, PALE, { y: low + (j + 1) * tall, z: out + 0.12 })
    );
    for (let i = 0; i < bays; i++)
      parts.push(
        box(step * 0.56, tall * 0.66, 0.2, PANE, {
          x: -wide / 2 + (i + 0.5) * step,
          y: low + (j + 0.5) * tall,
          z: out,
        })
      );
  }
  return parts;
}

function around(list: Part[], x: number, z: number): Part[] {
  const parts: Part[] = [];
  for (let k = 0; k < 4; k++)
    for (const [geometry, hex] of list)
      parts.push([
        geometry
          .clone()
          .rotateY((k * Math.PI) / 2)
          .translate(x, 0, z),
        hex,
      ]);
  return parts;
}

export function clockTower(): BufferGeometry {
  const half = 6;
  const side: Part[] = [
    ...face(10.6, 6, 52, half, 6, 7),
    box(12.6, 0.8, 0.8, PALE, { y: 53, z: half + 0.2 }),
    part(new CylinderGeometry(3.75, 3.75, 0.3, 40), 0x6b5a2c, {
      rx: Math.PI / 2,
      y: 58.6,
      z: half + 0.72,
    }),
    part(new CylinderGeometry(3.42, 3.42, 0.34, 40), 0xd8d2bd, {
      rx: Math.PI / 2,
      y: 58.6,
      z: half + 0.76,
    }),
    box(0.34, 2, 0.12, 0x15181c, {
      x: 0.08,
      y: 59.5,
      z: half + 0.98,
      rz: -0.06,
    }),
    box(0.24, 3, 0.12, 0x15181c, {
      x: 0.75,
      y: 59.9,
      z: half + 1,
      rz: -0.52,
    }),
    ...Array.from({ length: 7 }, (_, i) =>
      box(0.9, 4.6, 0.3, PANE, { x: -4.5 + i * 1.5, y: 66.4, z: half + 0.35 })
    ),
    box(13.6, 0.7, 0.9, PALE, { y: 63.4, z: half + 0.5 }),
    box(13.6, 0.8, 0.9, PALE, { y: 69.3, z: half + 0.5 }),
  ];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    side.push(
      box(0.16, 0.6, 0.1, 0x24241f, {
        x: Math.sin(a) * 2.95,
        y: 58.6 + Math.cos(a) * 2.95,
        z: half + 0.95,
        rz: -a,
      })
    );
  }
  const parts: Part[] = [
    box(12, 53, 12, STONE, { y: 26.5 }),
    box(13.2, 10.4, 13.2, STONE, { y: 58.6 }),
    box(12.4, 6, 12.4, SOOT, { y: 66.4 }),
    ...around(side, 0, 0),
    part(new CylinderGeometry(4.3, 9.4, 9.5, 4), ROOF, {
      ry: Math.PI / 4,
      y: 74.4,
    }),
    box(6.6, 3.6, 6.6, 0x4a4632, { y: 80.8 }),
    ...around(
      Array.from({ length: 5 }, (_, i) =>
        box(0.7, 2.8, 0.2, PANE, { x: -2.4 + i * 1.2, y: 80.8, z: 3.32 })
      ),
      0,
      0
    ),
    part(new CylinderGeometry(0.15, 5, 12, 4), ROOF, {
      ry: Math.PI / 4,
      y: 88.5,
    }),
    rod(0.12, 4, 0x8d7a3c, { y: 95 }, 6),
  ];
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      parts.push(
        ...spike(x * 6.2, 69, z * 6.2, 0.9, 7),
        ...spike(x * 6.1, 52, z * 6.1, 0.7, 4.5)
      );
  return still([], parts);
}

export function victoriaTower(): BufferGeometry {
  const half = 11.5;
  const side = [
    ...face(18, 20, 92, half, 3, 5),
    box(23.6, 1.2, 1, PALE, { y: 94, z: half + 0.2 }),
    box(9, 15, 0.4, PANE, { y: 8, z: half + 0.1 }),
  ];
  const parts: Part[] = [
    box(23, 96, 23, STONE, { y: 48 }),
    ...around(side, 0, 0),
    part(new CylinderGeometry(3, 13, 6, 4), ROOF, {
      ry: Math.PI / 4,
      y: 98.5,
    }),
    rod(0.22, 22, 0xb9b3a2, { y: 112 }, 6),
  ];
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      parts.push(
        part(new CylinderGeometry(2.5, 2.6, 100, 8), PALE, {
          x: x * half,
          y: 50,
          z: z * half,
        }),
        part(new ConeGeometry(2.4, 7.5, 8), PALE, {
          x: x * half,
          y: 103.6,
          z: z * half,
        })
      );
  return still([], parts);
}

export function palace(): BufferGeometry {
  const parts: Part[] = [
    box(262, 5, 8, 0x6d6454, { y: 0.5, z: 11 }),
    box(258, 20, 20, STONE, { y: 12, z: -4 }),
    part(new CylinderGeometry(0.4, 14.4, 8, 4).rotateY(Math.PI / 4), ROOF, {
      y: 26,
      z: -4,
      sx: 12.6,
    }),
    box(180, 17, 44, SOOT, { y: 9, z: -36 }),
    ...face(258, 4, 22, 6, 62, 3),
  ];
  for (const [x, w, h] of [
    [-118, 24, 32],
    [-34, 17, 31],
    [34, 17, 31],
    [118, 24, 32],
  ] as const) {
    parts.push(
      box(w, h, 24, STONE, { x, y: h / 2 + 1, z: -4 }),
      ...face(w - 2, 4, h - 1, 8.1, 5, 4).map(([geometry, hex]): Part => [
        geometry.translate(x, 0, 0),
        hex,
      ]),
      part(new CylinderGeometry(2.2, w * 0.66, 9, 4), ROOF, {
        ry: Math.PI / 4,
        x,
        y: h + 5.4,
        z: -4,
      })
    );
    for (const s of [-1, 1])
      for (const z of [-16, 8.2])
        parts.push(...spike(x + (s * w) / 2, h - 2, z, 1.25, 11));
  }
  for (let i = 0; i < 32; i++)
    parts.push(...spike(-129 + i * 8.32, 21.5, 6.2, 0.62, 5));
  parts.push(
    part(new CylinderGeometry(5.5, 8, 32, 8), STONE, { y: 42, z: -44 }),
    part(new ConeGeometry(5.8, 32, 8), SOOT, { y: 74, z: -44 }),
    box(4.6, 14, 4.6, STONE, { x: 74, y: 33, z: -22 }),
    part(new ConeGeometry(3.2, 9, 4), SOOT, {
      x: 74,
      y: 44.5,
      z: -22,
      ry: Math.PI / 4,
    }),
    box(4.6, 14, 4.6, STONE, { x: -72, y: 33, z: -22 }),
    part(new ConeGeometry(3.2, 9, 4), SOOT, {
      x: -72,
      y: 44.5,
      z: -22,
      ry: Math.PI / 4,
    })
  );
  return still([], parts);
}

export function bridge(): BufferGeometry {
  const parts: Part[] = [];
  const IRON = 0x49594a;
  for (let k = 0; k < 7; k++) {
    const z = 18 + k * 34;
    parts.push(
      box(24, 9, 3.4, 0x6e675a, { y: 3, z: z - 17 }),
      ...Array.from({ length: 10 }, (_, i) => {
        const u = (i + 0.5) / 10;
        const drop = 5.2 * (2 * u - 1) ** 2;
        return box(23, 0.8 + drop, 3.3, IRON, {
          y: 8.6 - drop / 2,
          z: z - 17 + u * 34,
        });
      })
    );
  }
  parts.push(
    box(25, 0.9, 240, 0x565a50, { y: 9.3, z: 120 }),
    box(0.4, 1.3, 240, IRON, { x: -12.2, y: 10.2, z: 120 }),
    box(0.4, 1.3, 240, IRON, { x: 12.2, y: 10.2, z: 120 })
  );
  for (let k = 0; k < 14; k++)
    for (const x of [-12, 12])
      parts.push(
        rod(0.12, 4.4, 0x2f3a30, { x, y: 12.2, z: 10 + k * 17 }, 6),
        box(0.7, 0.7, 0.7, 0xb8b39c, { x, y: 14.6, z: 10 + k * 17 })
      );
  return still([], parts);
}

export function bus(): BufferGeometry {
  const parts: Part[] = [
    box(2.25, 3.4, 7.6, 0x8e2018, { y: 2.45 }),
    box(2.3, 0.72, 7.2, PANE, { y: 1.95 }),
    box(2.3, 0.72, 7.2, PANE, { y: 3.45 }),
    box(2.32, 0.18, 7.64, 0xd8d0b8, { y: 2.65 }),
    box(2.1, 0.12, 7.4, 0xa9a596, { y: 4.2 }),
    box(1.2, 1.4, 1.3, 0x7d1c15, { x: -0.4, y: 1.35, z: 4.3 }),
  ];
  for (const x of [-1, 1])
    for (const z of [-2.3, 3.6])
      parts.push(
        part(new CylinderGeometry(0.5, 0.5, 0.3, 14), 0x141414, {
          rz: Math.PI / 2,
          x,
          y: 0.5,
          z,
        })
      );
  return still([], parts);
}

export const PAVEMENT = 4.6;

export function embankment(): BufferGeometry {
  const parts: Part[] = [
    box(620, 5.6, 5, 0x6b6456, { y: 1.75, z: 0 }),
    box(620, 0.12, 90, 0x67645b, { y: PAVEMENT - 0.06, z: 45 }),
    box(620, 0.95, 0.55, 0x7d766a, { y: PAVEMENT + 0.42, z: -1.9 }),
    box(620, 0.14, 0.8, 0x8a8375, { y: PAVEMENT + 0.96, z: -1.9 }),
  ];
  for (let k = -9; k <= 9; k++) {
    const x = k * 24 + 6;
    parts.push(
      box(0.95, 1.35, 0.95, 0x7d766a, { x, y: PAVEMENT + 0.62, z: -1.9 }),
      rod(0.09, 3.4, 0x23282a, { x, y: PAVEMENT + 3, z: -1.9 }, 8, 0.06),
      part(new CylinderGeometry(0.24, 0.16, 0.5, 8), 0x2f3436, {
        x,
        y: PAVEMENT + 4.9,
        z: -1.9,
      }),
      box(0.5, 0.05, 0.2, 0xd8d4c4, { x, y: PAVEMENT + 0.35, z: -1.4 })
    );
  }
  return still([], parts);
}

export function sandbags(): BufferGeometry {
  const parts: Part[] = [];
  for (let j = 0; j < 5; j++)
    for (let k = 0; k < 9 - (j % 2); k++)
      parts.push(
        part(
          new SphereGeometry(1, 10, 7).scale(
            0.35 + 0.03 * noise(k * 3 + j),
            0.14,
            0.22
          ),
          noise(k * 7 + j * 3) > 0.5 ? 0x857a60 : 0x776d56,
          {
            x: -2.6 + k * 0.63 + (j % 2) * 0.3,
            y: 0.12 + j * 0.225,
            z: 0.06 * noise(k + j * 7),
            rz: 0.12 * (noise(k + j * 5) - 0.5),
          }
        )
      );
  return still([], parts);
}

const BRICKS = [0x5b4232, 0x66503c, 0x4d3c30, 0x6f5f49];
const TILES = [0x3a3634, 0x4a3831, 0x33373a];
const SUNLIT = [0x6c655c, 0x75624f, 0x66686a];

export function terrace(seed: number, far = false): BufferGeometry {
  const mason = new Mason();
  const wide = 5.4;
  const deep = 9.5;
  const lot = (cx: number, cz: number, k: number, flip: number) => {
    const n = noise(seed * 7.7 + k * 3.1 + flip);
    const h = 9.6 + Math.floor(n * 2.3) * 3.1;
    const wall = BRICKS[Math.floor(noise(seed + k * 5.3) * 4)]!;
    const tile = (far ? SUNLIT : TILES)[
      Math.floor(noise(seed * 3 + k * 1.9) * 3)
    ]!;
    const at = (x: number, y: number, z: number): P3 => [
      cx + x * wide * 0.5,
      y,
      cz + (z * deep * flip) / 2,
    ];
    const a = [at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1)] as const;
    const b = [at(-1, h, -1), at(1, h, -1), at(1, h, 1), at(-1, h, 1)] as const;
    mason.hex([...a, ...b], SOOT, wall);
    const r = h + 2.6;
    const L = at(-1, r, 0);
    const R = at(1, r, 0);
    const slope = (p: P3, q: P3, u: P3, v: P3) => {
      if (flip > 0) mason.quad(p, q, u, v, tile);
      else mason.quad(q, p, v, u, tile);
    };
    slope(b[3], b[2], R, L);
    slope(b[1], b[0], L, R);
    mason.quad(b[0], b[3], L, L, wall);
    mason.quad(b[3], b[0], L, L, wall);
    mason.quad(b[1], b[2], R, R, wall);
    mason.quad(b[2], b[1], R, R, wall);
    const stack = (x: number) => {
      const s = 0.55;
      const lo = [
        [cx + x - s, r - 1.4, cz - 1.1],
        [cx + x + s, r - 1.4, cz - 1.1],
        [cx + x + s, r - 1.4, cz + 1.1],
        [cx + x - s, r - 1.4, cz + 1.1],
      ] as [P3, P3, P3, P3];
      const hi = lo.map(([px, , pz]): P3 => [px, r + 1.7, pz]) as [
        P3,
        P3,
        P3,
        P3,
      ];
      mason.hex([...lo, ...hi], 0x4b372b, 0x7a4a34);
    };
    stack(wide / 2 - 0.2);
    if (far) return;
    for (let f = 0; f < Math.floor(h / 3.1); f++)
      for (const x of [-0.46, 0.46]) {
        const y = 1.3 + f * 3.1;
        const z = 1.005;
        const p = at(x - 0.2, y, z);
        const q = at(x + 0.2, y, z);
        const u = at(x + 0.2, y + 1.6, z);
        const v = at(x - 0.2, y + 1.6, z);
        if (flip > 0) mason.quad(p, q, u, v, PANE);
        else mason.quad(q, p, v, u, PANE);
      }
  };
  for (let k = 0; k < 7; k++) {
    lot(-16.2 + k * wide, 6.4, k, 1);
    lot(-16.2 + k * wide, -6.4, k + 20, -1);
  }
  return still([[mason.build(), 0xffffff]], []);
}

export function trainshed(): BufferGeometry {
  const parts: Part[] = [
    box(100, 20, 26, 0x7a6a52, { y: 10, z: 128 }),
    box(104, 1.4, 27, PALE, { y: 20.4, z: 128 }),
    box(3, 13, 230, 0x5b4a3a, { x: -50, y: 6.5 }),
    box(3, 13, 230, 0x5b4a3a, { x: 0, y: 6.5 }),
    box(3, 13, 230, 0x5b4a3a, { x: 50, y: 6.5 }),
  ];
  for (const cx of [-25, 25])
    for (let k = 0; k < 9; k++) {
      const a = ((k - 4) / 9) * 2.5;
      parts.push(
        box(8.2, 0.5, 230, k === 4 ? 0x3a4144 : k % 2 ? 0x56605f : 0x434b4c, {
          x: cx + Math.sin(a) * 26,
          y: 1 + Math.cos(a) * 21,
          rz: -a * 0.82,
        })
      );
    }
  for (let k = 0; k < 11; k++)
    parts.push(
      box(100, 0.7, 1, 0x2c3132, { y: 21.6, z: -110 + k * 22, sy: 0.6 })
    );
  return still([], parts);
}
