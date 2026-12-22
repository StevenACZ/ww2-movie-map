import type { BufferGeometry } from "three";
import {
  box,
  cone,
  type Part,
  part,
  profile,
  rod,
  wheel,
} from "../../arsenal/parts";
import { CylinderGeometry } from "three";
import { noise } from "./shots";
import { fuse, spindle } from "./superfort";

const STONE = [0xa89c84, 0xb4a88f, 0x9a8c76, 0xbbb3a2, 0xa57f63];
const SLATE = [0x3d4348, 0x474d52, 0x6a4334, 0x3a4045];
const PANE = 0x1d2529;
const TRIM = 0xc9c2b2;

function gable(
  w: number,
  h: number,
  l: number,
  pitch: number,
  hex: number,
  at: { x?: number; y?: number; z?: number; ry?: number } = {}
): Part {
  return profile(
    [
      [-l / 2 - 0.45, h - 0.35],
      [0, h + l * pitch],
      [l / 2 + 0.45, h - 0.35],
    ],
    w,
    hex,
    at
  );
}

export function villa(seed: number): BufferGeometry {
  const pick = (k: number) => noise(seed * 7.3 + k);
  const wall = STONE[Math.floor(pick(1) * STONE.length)]!;
  const roof = SLATE[Math.floor(pick(2) * SLATE.length)]!;
  const w = 9 + pick(3) * 5;
  const l = 7.5 + pick(4) * 2;
  const floors = pick(5) > 0.35 ? 2 : 3;
  const h = floors * 2.9 + 0.5;
  const parts: Part[] = [
    box(w, h, l, wall, { y: h / 2 }),
    gable(w + 0.7, h, l, 0.52, roof),
    box(w + 0.16, 0.24, l + 0.16, TRIM, { y: 3.1 }),
    box(1, 0.16, l * 0.2, TRIM, { y: h + 0.1 }),
  ];
  for (const x of [-w / 2 + 0.8, w / 2 - 0.8])
    parts.push(
      box(0.9, 3.4, 1.2, 0x8a5b45, { x, y: h + l * 0.52 - 0.2, z: 0.2 }),
      box(1.05, 0.25, 1.35, 0x6f685c, { x, y: h + l * 0.52 + 1.5, z: 0.2 })
    );
  const bays = Math.max(3, Math.round(w / 3));
  for (let f = 0; f < floors; f++)
    for (let i = 0; i < bays; i++) {
      const x = ((i + 0.5) / bays - 0.5) * (w - 1);
      const y = 1.75 + f * 2.9;
      const door = f === 0 && i === Math.floor(bays / 2);
      for (const side of [-1, 1]) {
        parts.push(
          box(door ? 1.1 : 0.95, door ? 2.3 : 1.55, 0.12, PANE, {
            x,
            y: door ? 1.2 : y,
            z: side * (l / 2 + 0.02),
          })
        );
        if (!door)
          for (const s of [-1, 1])
            parts.push(
              box(0.42, 1.6, 0.1, pick(6) > 0.5 ? 0x5c7480 : 0x8d8874, {
                x: x + s * 0.72,
                y,
                z: side * (l / 2 + 0.05),
              })
            );
      }
    }
  for (const side of [-1, 1])
    for (let f = 0; f < floors; f++)
      parts.push(
        box(0.12, 1.4, 0.9, PANE, {
          x: side * (w / 2 + 0.02),
          y: 1.8 + f * 2.9,
          z: 0.6,
        })
      );
  if (pick(7) > 0.45) {
    const x = (pick(8) - 0.5) * (w - 5);
    parts.push(
      box(3.4, h + 2.4, 1.6, wall, { x, y: (h + 2.4) / 2, z: l / 2 + 0.4 }),
      part(new CylinderGeometry(0.02, 2.9, 2.6, 4, 1), roof, {
        x,
        y: h + 3.6,
        z: l / 2 - 0.2,
        ry: Math.PI / 4,
      }),
      box(1.4, 1.5, 0.12, PANE, { x, y: h + 0.9, z: l / 2 + 1.24 }),
      box(1.4, 1.6, 0.12, PANE, { x, y: 4.7, z: l / 2 + 1.24 })
    );
  } else
    for (const x of [-w * 0.22, w * 0.22])
      parts.push(
        box(1.5, 1.7, 1.8, wall, { x, y: h + 1.2, z: l * 0.28 }),
        box(1.9, 0.18, 2.2, roof, { x, y: h + 2.1, z: l * 0.28, rx: 0.12 }),
        box(0.9, 1.05, 0.1, PANE, { x, y: h + 1.3, z: l * 0.28 + 0.93 })
      );
  return fuse([], parts);
}

export function church(): BufferGeometry {
  const wall = 0xa59c88;
  const parts: Part[] = [
    box(10, 9, 24, wall, { y: 4.5 }),
    profile(
      [
        [-5.6, 8.6],
        [0, 14.2],
        [5.6, 8.6],
      ],
      24.6,
      0x454a4e,
      { ry: Math.PI / 2 }
    ),
    box(6.4, 26, 6.4, wall, { y: 13, z: 14.6 }),
    box(6.9, 0.5, 6.9, 0xbab19d, { y: 18.2, z: 14.6 }),
    box(6.9, 0.6, 6.9, 0xbab19d, { y: 26, z: 14.6 }),
    part(new CylinderGeometry(0.05, 4, 23, 8), 0x7f786a, { y: 37.6, z: 14.6 }),
  ];
  for (const [x, z] of [
    [-2.7, 11.9],
    [2.7, 11.9],
    [-2.7, 17.3],
    [2.7, 17.3],
  ] as const)
    parts.push(cone(0.8, 5.5, 0x8c8576, { x, y: 29, z }, 6));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      parts.push(
        box(0.12, 4.2, 1.2, PANE, { x: side * 5.02, y: 5, z: -9 + i * 4.4 }),
        box(1, 7, 0.8, 0x968d7a, { x: side * 5.3, y: 3.5, z: -11.2 + i * 4.4 })
      );
    parts.push(
      box(0.12, 4.6, 1.1, PANE, { x: side * 3.24, y: 22, z: 13.4 }),
      box(0.12, 4.6, 1.1, PANE, { x: side * 3.24, y: 22, z: 15.8 }),
      box(1.1, 4.6, 0.12, PANE, { x: side * 1.2, y: 22, z: 17.84 }),
      box(1.1, 4.6, 0.12, PANE, { x: side * 1.2, y: 22, z: 11.36 })
    );
  }
  return fuse([], parts);
}

export function seaWall(): BufferGeometry {
  const parts: Part[] = [
    profile(
      [
        [-1, -2],
        [-1, 1.1],
        [-0.3, 1.1],
        [1.1, -2],
      ],
      40,
      0x908a7c
    ),
    box(40, 0.22, 1.1, 0xa9a293, { y: 1.2, z: -0.6 }),
  ];
  for (let i = 0; i < 8; i++)
    parts.push(
      box(0.3, 3, 0.3, 0x7b7568, {
        x: -17.5 + i * 5,
        y: -0.3,
        z: 0.4,
        rx: 0.42,
      })
    );
  return fuse([], parts);
}

export function truck(): BufferGeometry {
  const olive = 0x4a4b35;
  const parts: Part[] = [
    box(2.1, 0.3, 6.2, 0x2c2d24, { y: 0.95 }),
    box(1.9, 1, 1.5, olive, { y: 1.55, z: 2.4 }),
    box(2.1, 1.15, 1.5, 0x5f5d44, { y: 2.05, z: 1 }),
    box(1.7, 0.5, 0.06, PANE, { y: 2.25, z: 1.77 }),
    box(2.2, 0.8, 3.6, olive, { y: 1.5, z: -1.5 }),
    part(
      new CylinderGeometry(1.1, 1.1, 3.6, 12, 1, false, 0, Math.PI),
      0x6d694e,
      { rx: Math.PI / 2, rz: Math.PI / 2, y: 1.9, z: -1.5, sy: 1 }
    ),
  ];
  for (const side of [-1, 1])
    for (const z of [2.2, -1, -2.2])
      parts.push(wheel(0.48, 0.34, 0x191917, { x: side * 0.95, y: 0.48, z }));
  return fuse([], parts);
}

export function stick(): BufferGeometry {
  return fuse([
    [
      spindle(
        [
          [-0.62, 0.16],
          [-0.42, 0.06],
          [-0.1, 0.17],
          [0.35, 0.18],
          [0.6, 0.02],
        ],
        8
      ),
      0x3f4231,
    ],
  ]);
}

export function approach(): BufferGeometry {
  const parts: Part[] = [];
  for (const side of [-1, 1])
    parts.push(
      profile(
        side > 0
          ? [
              [27, -0.6],
              [27, 1.76],
              [30, 1.76],
              [64, 0.03],
              [64, -0.6],
            ]
          : [
              [-27, -0.6],
              [-64, -0.6],
              [-64, 0.03],
              [-30, 1.76],
              [-27, 1.76],
            ],
        6.4,
        0x6b6557
      ),
      box(0.12, 0.9, 30, 0x8a8778, {
        x: 3,
        y: 2.1,
        z: side * 44,
        rx: side * 0.05,
      }),
      box(0.12, 0.9, 30, 0x8a8778, {
        x: -3,
        y: 2.1,
        z: side * 44,
        rx: side * 0.05,
      })
    );
  return fuse([], parts);
}

export function mastPole(): BufferGeometry {
  return fuse(
    [],
    [
      rod(0.2, 22, 0xd9d8d2, { y: 11 }, 10, 0.09),
      rod(0.5, 0.5, 0xb7b1a2, { y: 0.25 }, 14),
    ]
  );
}
