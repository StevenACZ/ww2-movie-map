import type { BufferGeometry } from "three";
import { HALF_PI } from "../../arsenal/parts";
import { Mason, type P3 } from "./mason";
import { bone } from "./monuments";
import { loft } from "./planes";
import { horse } from "./reichstag";
import { noise } from "./shots";
import { fuse, type Smooth } from "./superfort";

const SAND = 0xa39678;
const PALE = 0xb4a888;
const GREEN = 0x53665a;

export function brandenburg(): BufferGeometry {
  const stone = new Mason();
  const slab = (
    [x0, x1]: [number, number],
    [y0, y1]: [number, number],
    [z0, z1]: [number, number],
    hex: number
  ) => {
    const p = (x: number, y: number, z: number): P3 => [x, y, z];
    stone.hex(
      [
        p(x0, y0, z0),
        p(x1, y0, z0),
        p(x1, y0, z1),
        p(x0, y0, z1),
        p(x0, y1, z0),
        p(x1, y1, z0),
        p(x1, y1, z1),
        p(x0, y1, z1),
      ],
      hex
    );
  };
  const doric = (x: number, z: number, y0: number, y1: number, r: number) => {
    const sides = 20;
    const ring = (y: number, k: number) =>
      Array.from({ length: sides }, (_, i): P3 => {
        const a = (i / sides) * Math.PI * 2;
        const f = k * r * (i % 2 ? 1 : 0.955);
        return [x + Math.cos(a) * f, y, z + Math.sin(a) * f];
      });
    const levels = [
      ring(y0, 1.16),
      ring(y0 + 0.35, 1.16),
      ring(y0 + 0.45, 1),
      ring(y0 + (y1 - y0) * 0.45, 0.97),
      ring(y1 - 0.9, 0.82),
      ring(y1 - 0.45, 1.12),
    ];
    for (let k = 0; k < levels.length - 1; k++)
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        stone.quad(
          levels[k]![j]!,
          levels[k]![i]!,
          levels[k + 1]![i]!,
          levels[k + 1]![j]!,
          PALE
        );
      }
    slab(
      [x - r * 1.22, x + r * 1.22],
      [y1 - 0.45, y1],
      [z - r * 1.22, z + r * 1.22],
      PALE
    );
  };
  const axes = [-13.4, -8.4, -3.05, 3.05, 8.4, 13.4];
  for (const x of axes) {
    doric(x, 4.6, 0, 13.6, 0.88);
    doric(x, -4.6, 0, 13.6, 0.88);
    slab([x - 0.62, x + 0.62], [0, 13.6], [-3.4, 3.4], SAND);
  }
  slab([-14.9, 14.9], [13.6, 15.1], [-5.9, 5.9], PALE);
  slab([-14.9, 14.9], [15.1, 16.5], [-5.7, 5.7], SAND);
  for (let i = 0; i < 23; i++) {
    const x = -14.3 + i * 1.3;
    for (const s of [-1, 1])
      slab([x - 0.28, x + 0.28], [15.15, 16.45], [s * 5.7, s * 5.9], PALE);
  }
  slab([-15.6, 15.6], [16.5, 17.2], [-6.6, 6.6], PALE);
  slab([-13.6, 13.6], [17.2, 18.4], [-5.2, 5.2], SAND);
  slab([-10.5, 10.5], [18.4, 19.6], [-4.4, 4.4], SAND);
  slab([-6.2, 6.2], [19.6, 21], [-3.4, 3.4], SAND);
  slab([-6.6, 6.6], [21, 21.5], [-3.8, 3.8], PALE);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      for (const z of [-3.6, 3.6, 10.4])
        doric(s * (18.6 + i * 3.7), z, 0, 7.4, 0.52);
    slab([s * 16.6, s * 31.4], [7.4, 9.4], [-4.4, 11.2], SAND);
    slab([s * 16.2, s * 31.8], [9.4, 9.9], [-4.9, 11.7], PALE);
    slab([s * 19, s * 29.4], [0, 7.4], [-2.6, 9.4], SAND);
    const [a, b] = [s * 16.4, s * 31.6];
    stone.hex(
      [
        [a, 9.9, -4.8],
        [b, 9.9, -4.8],
        [b, 9.9, 11.6],
        [a, 9.9, 11.6],
        [(a + b) / 2 - 0.1, 12.6, -4.8],
        [(a + b) / 2 + 0.1, 12.6, -4.8],
        [(a + b) / 2 + 0.1, 12.6, 11.6],
        [(a + b) / 2 - 0.1, 12.6, 11.6],
      ],
      SAND
    );
  }
  const team: Smooth[] = [];
  for (const [i, x] of [-2.7, -0.9, 0.9, 2.7].entries())
    for (const [geometry, hex] of horse(GREEN, i % 2 ? 0.6 : 1))
      team.push([
        geometry
          .scale(1.55, 1.55, 1.55)
          .rotateZ(i === 3 ? 0.35 : 0)
          .rotateY((noise(i) - 0.5) * 0.24)
          .translate(x, 21.5, 1.4),
        hex,
      ]);
  team.push(
    [
      loft(
        [
          { z: 0, w: 0.5, h: 0.42, y: 0 },
          { z: 1.6, w: 0.34, h: 0.28 },
          { z: 2.4, w: 0.42, h: 0.26 },
          { z: 2.7, w: 0.12, h: 0.12 },
          { z: 2.9, w: 0.2, h: 0.21 },
          { z: 3.3, w: 0.08, h: 0.1 },
        ],
        12
      )
        .rotateX(-HALF_PI)
        .scale(1.45, 1.45, 1.45)
        .translate(0, 22.4, -2),
      GREEN,
    ],
    [
      bone(
        [
          [0.5, 25.7, -2, 0.16],
          [1.1, 25.6, -1.7, 0.12],
          [1.5, 26.4, -1.6, 0.09],
        ],
        8,
        3
      ),
      GREEN,
    ],
    [
      bone(
        [
          [1.5, 23.2, -1.6, 0.07],
          [1.5, 26, -1.6, 0.07],
          [1.5, 28.6, -1.6, 0.06],
        ],
        8,
        3,
        [1, 0, 0]
      ),
      GREEN,
    ]
  );
  slab([-1, 1], [21.5, 22.6], [-3, -1], GREEN);
  return fuse([[stone.build(), SAND], ...team]);
}
